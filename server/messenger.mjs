import fs from "node:fs/promises";
import path from "node:path";

/**
 * سرویس ارسال موازی و امن اطلاعات به ربات تلگرام و ربات بله + ثبت لاگ پشتیبان
 */

function escapeHtml(text = "") {
  return String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

export function formatJalaliNow() {
  try {
    const now = new Date();
    const datePart = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      timeZone: "Asia/Tehran",
    }).format(now);
    const timePart = new Intl.DateTimeFormat("fa-IR", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      timeZone: "Asia/Tehran",
    }).format(now);
    return `${datePart} - ${timePart}`;
  } catch {
    return new Date().toISOString();
  }
}

export function buildFormattedMessage(service, lead, referenceId, timestamp) {
  const detailsLines = [];
  for (const q of service.questions) {
    const val = lead.answers?.[q.name];
    if (Array.isArray(val) && val.length > 0) {
      detailsLines.push(`• <b>${escapeHtml(q.label)}:</b> ${escapeHtml(val.join("، "))}`);
    } else if (typeof val === "string" && val.trim().length > 0) {
      detailsLines.push(`• <b>${escapeHtml(q.label)}:</b> ${escapeHtml(val.trim())}`);
    }
  }

  const notesBlock = lead.notes
    ? `\n📝 <b>توضیحات متقاضی:</b>\n«${escapeHtml(lead.notes)}»`
    : `\n📝 <b>توضیحات متقاضی:</b> —`;

  const htmlMessage = [
    `📌 <b>درخواست جدید از وب‌سایت ویزاکام</b>`,
    `━━━━━━━━━━━━━━━━━━━━━━`,
    `🆔 <b>کد پیگیری:</b> <code>${escapeHtml(referenceId)}</code>`,
    `📂 <b>بخش انتخاب‌شده:</b> ${escapeHtml(service.title)}`,
    `👤 <b>نام و نام خانوادگی:</b> ${escapeHtml(lead.fullName)}`,
    `📞 <b>شماره تماس:</b> <code>${escapeHtml(lead.phone)}</code>`,
    `🕒 <b>زمان ثبت:</b> ${escapeHtml(timestamp)}`,
    ``,
    `📋 <b>جزئیات ارزیابی:</b>`,
    ...detailsLines,
    notesBlock,
    `━━━━━━━━━━━━━━━━━━━━━━`,
    `✨ <i>آینده‌ای بکام با ویزاکام</i>`,
  ].join("\n");

  const plainMessage = htmlMessage
    .replace(/<\/?(?:b|i|code)>/g, "")
    .replaceAll("&amp;", "&")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">");

  return { htmlMessage, plainMessage };
}

async function sendToTelegram(htmlMessage, referenceId) {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const chatId = process.env.TELEGRAM_CHAT_ID?.trim();
  if (!token || !chatId) {
    return { status: "not_configured" };
  }

  const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId,
      text: htmlMessage,
      parse_mode: "HTML",
      reply_markup: {
        inline_keyboard: [
          [
            {
              text: "✅ پیگیری شد توسط من",
              callback_data: `claimed:${referenceId}`,
            },
          ],
        ],
      },
    }),
    signal: AbortSignal.timeout(12000),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Telegram API ${res.status}: ${errText}`);
  }
  return { status: "sent" };
}

async function sendToBale(plainMessage) {
  const token = process.env.BALE_BOT_TOKEN?.trim();
  const chatId = process.env.BALE_CHAT_ID?.trim();
  if (!token || !chatId) {
    return { status: "not_configured" };
  }

  const res = await fetch(`https://tapi.bale.ai/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId,
      text: plainMessage,
    }),
    signal: AbortSignal.timeout(12000),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Bale API ${res.status}: ${errText}`);
  }
  return { status: "sent" };
}

export async function dispatchLead({ service, lead, referenceId, dataDir }) {
  const timestamp = formatJalaliNow();
  const { htmlMessage, plainMessage } = buildFormattedMessage(
    service,
    lead,
    referenceId,
    timestamp
  );

  // ارسال موازی به تلگرام و بله با تاب‌آوری خطا (Promise.allSettled)
  const [tgResult, baleResult] = await Promise.allSettled([
    sendToTelegram(htmlMessage, referenceId),
    sendToBale(plainMessage),
  ]);

  const delivery = {
    telegram:
      tgResult.status === "fulfilled"
        ? tgResult.value.status
        : `failed: ${tgResult.reason?.message || "unknown"}`,
    bale:
      baleResult.status === "fulfilled"
        ? baleResult.value.status
        : `failed: ${baleResult.reason?.message || "unknown"}`,
  };

  // ثبت پشتیبان امن در فایل لاگ محلی تا هیچ سرنخی از دست نرود
  await fs.mkdir(dataDir, { recursive: true });
  const logEntry = {
    referenceId,
    timestamp,
    createdAt: new Date().toISOString(),
    serviceId: service.id,
    serviceTitle: service.title,
    fullName: lead.fullName,
    phone: lead.phone,
    answers: lead.answers,
    notes: lead.notes,
    delivery,
    formattedMessage: plainMessage,
  };

  await fs.appendFile(
    path.join(dataDir, "leads.jsonl"),
    JSON.stringify(logEntry) + "\n",
    "utf8"
  );

  const anyConfigured =
    Boolean(process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID) ||
    Boolean(process.env.BALE_BOT_TOKEN && process.env.BALE_CHAT_ID);

  const anySent = delivery.telegram === "sent" || delivery.bale === "sent";

  return {
    ok: !anyConfigured || anySent,
    delivery,
    timestamp,
  };
}
