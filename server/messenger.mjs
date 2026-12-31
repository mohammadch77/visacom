/**
 * سرویس ارسال موازی و چندگیرنده به ربات تلگرام و ربات بله
 * پشتیبانی از روتینگ بر اساس نوع خدمت و دکمه‌های شیشه‌ای تعاملی در تلگرام
 */

export function escapeHtml(text = "") {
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

export function getStatusLabel(status) {
  const map = {
    new: "🆕 جدید",
    in_progress: "⏳ در حال پیگیری",
    contacted: "📞 تماس گرفته شد",
    done: "✅ تکمیل / مختومه",
    archived: "📦 بایگانی",
  };
  return map[status] || status;
}

export function buildFormattedMessage(service, lead, referenceId, timestamp) {
  const detailsLines = [];
  const questions = Array.isArray(service?.questions) ? service.questions : [];
  for (const q of questions) {
    const val = lead.answers?.[q.name];
    if (Array.isArray(val) && val.length > 0) {
      detailsLines.push(`• <b>${escapeHtml(q.label)}:</b> ${escapeHtml(val.join("، "))}`);
    } else if (typeof val === "string" && val.trim().length > 0) {
      detailsLines.push(`• <b>${escapeHtml(q.label)}:</b> ${escapeHtml(val.trim())}`);
    }
  }

  // اگر فیلدی خارج از لیست سؤالات فعلی بود هم نمایش داده شود
  if (detailsLines.length === 0 && lead.answers && typeof lead.answers === "object") {
    for (const [k, v] of Object.entries(lead.answers)) {
      const str = Array.isArray(v) ? v.join("، ") : String(v || "").trim();
      if (str) detailsLines.push(`• <b>${escapeHtml(k)}:</b> ${escapeHtml(str)}`);
    }
  }

  const notesBlock = lead.notes
    ? `\n📝 <b>توضیحات متقاضی:</b>\n«${escapeHtml(lead.notes)}»`
    : `\n📝 <b>توضیحات متقاضی:</b> —`;

  const statusLine = lead.status
    ? `\n🏷 <b>وضعیت فعلی:</b> ${escapeHtml(getStatusLabel(lead.status))}${
        lead.claimedBy ? ` (${escapeHtml(lead.claimedBy)})` : ""
      }`
    : "";

  const htmlMessage = [
    `📌 <b>درخواست جدید از وب‌سایت ویزاکام</b>`,
    `━━━━━━━━━━━━━━━━━━━━━━`,
    `🆔 <b>کد پیگیری:</b> <code>${escapeHtml(referenceId)}</code>`,
    `📂 <b>بخش انتخاب‌شده:</b> ${escapeHtml(service?.title || lead.serviceTitle || "درخواست")}`,
    `👤 <b>نام و نام خانوادگی:</b> ${escapeHtml(lead.fullName)}`,
    `📞 <b>شماره تماس:</b> <code>${escapeHtml(lead.phone)}</code>`,
    `🕒 <b>زمان ثبت:</b> ${escapeHtml(timestamp)}${statusLine}`,
    ``,
    `📋 <b>جزئیات ارزیابی:</b>`,
    ...(detailsLines.length ? detailsLines : ["• —"]),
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

export function buildLeadInlineKeyboard(referenceId) {
  return {
    inline_keyboard: [
      [
        { text: "⏳ در حال پیگیری", callback_data: `status:in_progress:${referenceId}` },
        { text: "📞 تماس گرفته شد", callback_data: `status:contacted:${referenceId}` },
      ],
      [
        { text: "✅ تکمیل / مختومه", callback_data: `status:done:${referenceId}` },
        { text: "📊 پنل ادمین", url: "https://www.visaleaks.ir/admin" },
      ],
    ],
  };
}

export function getTelegramApiBase(botConfig) {
  const custom = (botConfig?.telegramProxyUrl || "").trim().replace(/\/+$/, "");
  return custom || "https://api.telegram.org";
}

export function getTelegramHeaders(botConfig, extra = {}) {
  const headers = { "Content-Type": "application/json", ...extra };
  const secret = (botConfig?.telegramProxySecret || "").trim();
  if (secret) {
    headers["X-Proxy-Secret"] = secret;
  }
  return headers;
}

async function sendTelegramOne(botConfig, token, chatId, htmlMessage, replyMarkup) {
  const base = getTelegramApiBase(botConfig);
  const res = await fetch(`${base}/bot${token}/sendMessage`, {
    method: "POST",
    headers: getTelegramHeaders(botConfig),
    body: JSON.stringify({
      chat_id: chatId,
      text: htmlMessage,
      parse_mode: "HTML",
      ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
    }),
    signal: AbortSignal.timeout(15000),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) {
    throw new Error(data.description || `HTTP ${res.status}`);
  }
  return data.result;
}

async function sendBaleOne(token, chatId, plainMessage) {
  const res = await fetch(`https://tapi.bale.ai/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId,
      text: plainMessage,
    }),
    signal: AbortSignal.timeout(12000),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.ok === false) {
    throw new Error(data.description || `HTTP ${res.status}`);
  }
  return data.result;
}

function recipientMatchesService(recipient, serviceId) {
  if (!recipient.active || !recipient.chatId) return false;
  if (!Array.isArray(recipient.services) || recipient.services.length === 0) return true;
  return recipient.services.includes(serviceId);
}

export async function dispatchLead({ service, lead, referenceId, timestamp, botConfig }) {
  const ts = timestamp || formatJalaliNow();
  const { htmlMessage, plainMessage } = buildFormattedMessage(service, lead, referenceId, ts);
  const replyMarkup = buildLeadInlineKeyboard(referenceId);

  const tgToken = (botConfig?.telegramToken || "").trim();
  const baleToken = (botConfig?.baleToken || "").trim();

  const tgTargets = tgToken
    ? (botConfig.telegramRecipients || []).filter((r) => recipientMatchesService(r, service.id))
    : [];
  const baleTargets = baleToken
    ? (botConfig.baleRecipients || []).filter((r) => recipientMatchesService(r, service.id))
    : [];

  const tgPromises = tgTargets.map(async (r) => {
    try {
      await sendTelegramOne(botConfig, tgToken, r.chatId, htmlMessage, replyMarkup);
      return { name: r.name, chatId: r.chatId, status: "sent" };
    } catch (err) {
      return { name: r.name, chatId: r.chatId, status: `failed: ${err.message}` };
    }
  });

  const balePromises = baleTargets.map(async (r) => {
    try {
      await sendBaleOne(baleToken, r.chatId, plainMessage);
      return { name: r.name, chatId: r.chatId, status: "sent" };
    } catch (err) {
      return { name: r.name, chatId: r.chatId, status: `failed: ${err.message}` };
    }
  });

  const [tgResults, baleResults] = await Promise.all([
    Promise.all(tgPromises),
    Promise.all(balePromises),
  ]);

  const tgSentCount = tgResults.filter((x) => x.status === "sent").length;
  const baleSentCount = baleResults.filter((x) => x.status === "sent").length;

  const delivery = {
    telegram: !tgToken
      ? "not_configured"
      : tgTargets.length === 0
      ? "no_active_recipients"
      : tgSentCount > 0
      ? "sent"
      : "failed",
    bale: !baleToken
      ? "not_configured"
      : baleTargets.length === 0
      ? "no_active_recipients"
      : baleSentCount > 0
      ? "sent"
      : "failed",
    telegramDetails: tgResults,
    baleDetails: baleResults,
  };

  return {
    ok: true, // درخواست همیشه در دیتابیس/CRM ذخیره می‌شود
    delivery,
    timestamp: ts,
    plainMessage,
  };
}

export async function testBotConnections(botConfig) {
  const result = {
    telegram: { configured: false, botInfo: null, recipients: [], error: null },
    bale: { configured: false, recipients: [], error: null },
  };

  const tgToken = (botConfig?.telegramToken || "").trim();
  if (tgToken) {
    result.telegram.configured = true;
    const base = getTelegramApiBase(botConfig);
    result.telegram.endpoint = base;
    try {
      const meRes = await fetch(`${base}/bot${tgToken}/getMe`, {
        headers: getTelegramHeaders(botConfig),
        signal: AbortSignal.timeout(12000),
      });
      const meData = await meRes.json();
      if (!meRes.ok || !meData.ok) {
        throw new Error(meData.description || `HTTP ${meRes.status}`);
      }
      result.telegram.botInfo = {
        id: meData.result.id,
        username: meData.result.username,
        firstName: meData.result.first_name,
      };

      const testText = [
        `✅ <b>تست اتصال ربات ویزاکام موفقیت‌آمیز بود!</b>`,
        `🤖 ربات: @${escapeHtml(meData.result.username)}`,
        `🌐 مسیر اتصال: <code>${escapeHtml(base)}</code>`,
        `🕒 زمان: ${escapeHtml(formatJalaliNow())}`,
        `✨ <i>آینده‌ای بکام با ویزاکام</i>`,
      ].join("\n");

      const activeRecipients = (botConfig.telegramRecipients || []).filter((r) => r.active && r.chatId);
      result.telegram.recipients = await Promise.all(
        activeRecipients.map(async (r) => {
          try {
            await sendTelegramOne(botConfig, tgToken, r.chatId, testText);
            return { name: r.name, chatId: r.chatId, ok: true };
          } catch (err) {
            return { name: r.name, chatId: r.chatId, ok: false, error: err.message };
          }
        })
      );
    } catch (err) {
      result.telegram.error = err.message;
    }
  }

  const baleToken = (botConfig?.baleToken || "").trim();
  if (baleToken) {
    result.bale.configured = true;
    const testPlain = `✅ تست اتصال ربات بله ویزاکام موفقیت‌آمیز بود!\n🕒 زمان: ${formatJalaliNow()}\n✨ آینده‌ای بکام با ویزاکام`;
    const activeBale = (botConfig.baleRecipients || []).filter((r) => r.active && r.chatId);
    result.bale.recipients = await Promise.all(
      activeBale.map(async (r) => {
        try {
          await sendBaleOne(baleToken, r.chatId, testPlain);
          return { name: r.name, chatId: r.chatId, ok: true };
        } catch (err) {
          return { name: r.name, chatId: r.chatId, ok: false, error: err.message };
        }
      })
    );
  }

  return result;
}
