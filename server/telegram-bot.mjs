import {
  escapeHtml,
  getStatusLabel,
  buildLeadInlineKeyboard,
  getTelegramApiBase,
  getTelegramHeaders,
} from "./messenger.mjs";

/**
 * موتور کامل و تعاملی ربات تلگرام ویزاکام (Long-Polling + منوی مدیریت + تغییر وضعیت زنده)
 */

export function createTelegramBotEngine(store) {
  let running = false;
  let activeToken = "";
  let offset = 0;
  let abortController = null;
  let retryTimer = null;
  let botInfo = null;
  let lastError = null;
  let lastPollAt = null;

  function isAuthorizedAdmin(chatId) {
    const idStr = String(chatId);
    const recipients = store.getBotConfig().telegramRecipients || [];
    return recipients.find((r) => String(r.chatId).trim() === idStr && r.active && r.isAdmin !== false);
  }

  async function tgCall(token, method, payload = {}) {
    const cfg = store.getBotConfig();
    const base = getTelegramApiBase(cfg);
    const res = await fetch(`${base}/bot${token}/${method}`, {
      method: "POST",
      headers: getTelegramHeaders(cfg),
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(35000),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok) {
      throw new Error(data.description || `Telegram ${method} HTTP ${res.status}`);
    }
    return data.result;
  }

  function mainMenuKeyboard() {
    return {
      inline_keyboard: [
        [
          { text: "🆕 درخواست‌های جدید", callback_data: "menu:new" },
          { text: "📋 آخرین درخواست‌ها", callback_data: "menu:recent" },
        ],
        [
          { text: "📊 آمار کلی سیستم", callback_data: "menu:stats" },
          { text: "🌐 ورود به پنل ادمین", url: "https://www.visaleaks.ir/admin" },
        ],
      ],
    };
  }

  function formatStatsText() {
    const s = store.getStats();
    return [
      `📊 <b>گزارش لحظه‌ای پنل ویزاکام</b>`,
      `━━━━━━━━━━━━━━━━━━`,
      `📥 <b>کل درخواست‌ها:</b> ${s.totalLeads}`,
      `🆕 جدید: ${s.byStatus.new} | ⏳ پیگیری: ${s.byStatus.in_progress}`,
      `📞 تماس: ${s.byStatus.contacted} | ✅ تکمیل: ${s.byStatus.done}`,
      ``,
      `📂 <b>تفکیک خدمات:</b>`,
      `• ویزا و اقامت: ${s.byService.visa}`,
      `• بازرگانی و تجارت: ${s.byService.commerce}`,
      `• جذب سرمایه‌گذاری: ${s.byService.investment}`,
      `• تماس با ما: ${s.byService.contact}`,
      ``,
      `📰 مقالات منتشرشده وبلاگ: ${s.publishedArticles}`,
      `👥 مدیران فعال تلگرام: ${s.activeTelegramRecipients}`,
      `━━━━━━━━━━━━━━━━━━`,
      `✨ <i>آینده‌ای بکام با ویزاکام</i>`,
    ].join("\n");
  }

  function formatLeadsList(leads, title) {
    if (!leads.length) {
      return `${title}\n\nفعلاً درخواستی در این بخش ثبت نشده است.`;
    }
    const lines = [title, `━━━━━━━━━━━━━━━━━━`];
    for (const l of leads.slice(0, 8)) {
      lines.push(
        `🆔 <code>${escapeHtml(l.referenceId)}</code> | <b>${escapeHtml(l.serviceTitle)}</b>`,
        `👤 ${escapeHtml(l.fullName)} — 📞 <code>${escapeHtml(l.phone)}</code>`,
        `🏷 ${escapeHtml(getStatusLabel(l.status))}${l.claimedBy ? ` (${escapeHtml(l.claimedBy)})` : ""}`,
        `──────────────`
      );
    }
    return lines.join("\n");
  }

  async function handleMessage(token, msg) {
    const chatId = msg.chat?.id;
    const text = (msg.text || "").trim();
    if (!chatId) return;

    const admin = isAuthorizedAdmin(chatId);
    if (!admin) {
      await tgCall(token, "sendMessage", {
        chat_id: chatId,
        text: [
          `سلام به ربات رسمی <b>ویزاکام (VisaCam)</b> خوش آمدید ✨`,
          `آینده‌ای بکام با ویزاکام`,
          ``,
          `برای ثبت درخواست ویزا و اقامت، بازرگانی یا سرمایه‌گذاری وارد وب‌سایت رسمی ما شوید:`,
        ].join("\n"),
        parse_mode: "HTML",
        reply_markup: {
          inline_keyboard: [[{ text: "🌐 ورود به وب‌سایت ویزاکام", url: "https://www.visaleaks.ir" }]],
        },
      });
      return;
    }

    if (text === "/start" || text === "/menu" || text === "منو") {
      const welcome =
        store.getBotConfig().welcomeMessage ||
        `👋 سلام <b>${escapeHtml(admin.name)}</b> عزیز، به ربات مدیریت ویزاکام خوش آمدید.`;
      await tgCall(token, "sendMessage", {
        chat_id: chatId,
        text: `${escapeHtml(welcome)}\n\n👤 مدیر شناسایی‌شده: <b>${escapeHtml(admin.name)}</b>`,
        parse_mode: "HTML",
        reply_markup: mainMenuKeyboard(),
      });
      return;
    }

    if (text === "/stats" || text === "آمار") {
      await tgCall(token, "sendMessage", {
        chat_id: chatId,
        text: formatStatsText(),
        parse_mode: "HTML",
        reply_markup: mainMenuKeyboard(),
      });
      return;
    }

    if (text === "/leads" || text === "درخواست‌ها") {
      const leads = store.getLeads();
      await tgCall(token, "sendMessage", {
        chat_id: chatId,
        text: formatLeadsList(leads, "📋 <b>آخرین درخواست‌های ثبت‌شده</b>"),
        parse_mode: "HTML",
        reply_markup: mainMenuKeyboard(),
      });
      return;
    }

    if (text === "/id") {
      await tgCall(token, "sendMessage", {
        chat_id: chatId,
        text: `🆔 شناسه عددی شما: <code>${chatId}</code>`,
        parse_mode: "HTML",
      });
      return;
    }

    await tgCall(token, "sendMessage", {
      chat_id: chatId,
      text: `دستورات سریع:\n/start — منوی اصلی مدیریت\n/stats — آمار لحظه‌ای\n/leads — آخرین درخواست‌ها\n/id — دریافت شناسه عددی`,
      reply_markup: mainMenuKeyboard(),
    });
  }

  async function handleCallback(token, cb) {
    const chatId = cb.message?.chat?.id;
    const msgId = cb.message?.message_id;
    const data = cb.data || "";
    const admin = isAuthorizedAdmin(chatId);

    if (!admin) {
      await tgCall(token, "answerCallbackQuery", {
        callback_query_id: cb.id,
        text: "دسترسی مدیریت برای این حساب فعال نیست.",
        show_alert: true,
      });
      return;
    }

    if (data === "menu:stats") {
      await tgCall(token, "answerCallbackQuery", { callback_query_id: cb.id });
      await tgCall(token, "sendMessage", {
        chat_id: chatId,
        text: formatStatsText(),
        parse_mode: "HTML",
        reply_markup: mainMenuKeyboard(),
      });
      return;
    }

    if (data === "menu:recent" || data === "menu:new") {
      await tgCall(token, "answerCallbackQuery", { callback_query_id: cb.id });
      const leads =
        data === "menu:new"
          ? store.getLeads().filter((l) => l.status === "new")
          : store.getLeads();
      const title =
        data === "menu:new"
          ? "🆕 <b>درخواست‌های جدید (پیگیری‌نشده)</b>"
          : "📋 <b>آخرین درخواست‌های ویزاکام</b>";
      await tgCall(token, "sendMessage", {
        chat_id: chatId,
        text: formatLeadsList(leads, title),
        parse_mode: "HTML",
        reply_markup: mainMenuKeyboard(),
      });
      return;
    }

    // تغییر وضعیت درخواست: status:<newStatus>:<referenceId>
    if (data.startsWith("status:")) {
      const [, nextStatus, refId] = data.split(":");
      const actor = admin.name || cb.from?.first_name || "مدیر";
      const updated = await store.updateLead(refId, {
        status: nextStatus,
        claimedBy: actor,
      });

      if (!updated) {
        await tgCall(token, "answerCallbackQuery", {
          callback_query_id: cb.id,
          text: "درخواست مورد نظر یافت نشد.",
          show_alert: true,
        });
        return;
      }

      await tgCall(token, "answerCallbackQuery", {
        callback_query_id: cb.id,
        text: `وضعیت ${refId} به «${getStatusLabel(nextStatus)}» تغییر کرد ✅`,
      });

      if (msgId && cb.message?.text) {
        const cleanedBase = cb.message.text.replace(/\n🏷 وضعیت فعلی:.*$/m, "");
        const updatedText = `${escapeHtml(cleanedBase)}\n\n🏷 <b>وضعیت فعلی:</b> ${escapeHtml(
          getStatusLabel(nextStatus)
        )} توسط <b>${escapeHtml(actor)}</b>`;
        try {
          await tgCall(token, "editMessageText", {
            chat_id: chatId,
            message_id: msgId,
            text: updatedText,
            parse_mode: "HTML",
            reply_markup: buildLeadInlineKeyboard(refId),
          });
        } catch {
          // ignore if text unchanged
        }
      }
    }
  }

  async function pollLoop(token) {
    try {
      const me = await tgCall(token, "getMe");
      botInfo = { id: me.id, username: me.username, firstName: me.first_name };
      lastError = null;
      // ثبت دستورات در منوی تلگرام
      tgCall(token, "setMyCommands", {
        commands: [
          { command: "start", description: "منوی مدیریت ویزاکام" },
          { command: "stats", description: "آمار لحظه‌ای درخواست‌ها" },
          { command: "leads", description: "آخرین درخواست‌های ثبت‌شده" },
          { command: "id", description: "دریافت شناسه عددی تلگرام" },
        ],
      }).catch(() => {});
    } catch (err) {
      lastError = err.message;
      botInfo = null;
      if (running && activeToken === token) {
        retryTimer = setTimeout(() => pollLoop(token), 15000);
      }
      return;
    }

    while (running && activeToken === token) {
      try {
        abortController = new AbortController();
        const cfg = store.getBotConfig();
        const base = getTelegramApiBase(cfg);
        const url = `${base}/bot${token}/getUpdates?timeout=25&offset=${offset}`;
        const res = await fetch(url, {
          headers: getTelegramHeaders(cfg),
          signal: abortController.signal,
        });
        const data = await res.json();
        lastPollAt = new Date().toISOString();

        if (!res.ok || !data.ok) {
          throw new Error(data.description || `HTTP ${res.status}`);
        }
        lastError = null;

        for (const update of data.result || []) {
          offset = Math.max(offset, update.update_id + 1);
          if (update.message) {
            handleMessage(token, update.message).catch((e) =>
              console.error("[TG Message Error]", e.message)
            );
          } else if (update.callback_query) {
            handleCallback(token, update.callback_query).catch((e) =>
              console.error("[TG Callback Error]", e.message)
            );
          }
        }
      } catch (err) {
        if (err.name === "AbortError") break;
        lastError = err.message;
        await new Promise((r) => setTimeout(r, 8000));
      }
    }
  }

  function stop() {
    running = false;
    activeToken = "";
    if (retryTimer) clearTimeout(retryTimer);
    if (abortController) {
      try {
        abortController.abort();
      } catch {
        // ignore
      }
    }
  }

  function startOrReload() {
    stop();
    const cfg = store.getBotConfig();
    const token = (cfg.telegramToken || "").trim();
    if (!token || cfg.telegramPollingEnabled === false) {
      botInfo = null;
      lastError = null;
      return;
    }
    running = true;
    activeToken = token;
    pollLoop(token);
  }

  function getStatus() {
    const cfg = store.getBotConfig();
    return {
      running,
      configured: Boolean((cfg.telegramToken || "").trim()),
      pollingEnabled: cfg.telegramPollingEnabled !== false,
      proxyUrl: (cfg.telegramProxyUrl || "").trim(),
      botInfo,
      lastError,
      lastPollAt,
    };
  }

  return { startOrReload, stop, getStatus };
}
