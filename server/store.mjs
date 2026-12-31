import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import {
  DEFAULT_SERVICES,
  DEFAULT_ARTICLES,
  DEFAULT_TELEGRAM_RECIPIENTS,
} from "./defaults.mjs";
import { hashPassword } from "./auth.mjs";

/**
 * لایه ذخیره‌سازی اتمی JSON برای کل سیستم (CMS، درخواست‌ها/CRM، تنظیمات ربات و امنیت)
 */

export const LEAD_STATUSES = [
  { key: "new", label: "جدید" },
  { key: "in_progress", label: "در حال پیگیری" },
  { key: "contacted", label: "تماس گرفته شد" },
  { key: "done", label: "تکمیل / مختومه" },
  { key: "archived", label: "بایگانی" },
];

export function createStore(dataDir) {
  const cmsPath = path.join(dataDir, "cms.json");
  const leadsPath = path.join(dataDir, "leads.json");
  const legacyJsonlPath = path.join(dataDir, "leads.jsonl");
  const settingsPath = path.join(dataDir, "settings.json");

  let cmsCache = null;
  let leadsCache = null;
  let settingsCache = null;

  async function writeJsonAtomic(filePath, data) {
    await fsp.mkdir(dataDir, { recursive: true });
    const tmpPath = `${filePath}.${crypto.randomBytes(4).toString("hex")}.tmp`;
    await fsp.writeFile(tmpPath, JSON.stringify(data, null, 2), "utf8");
    await fsp.rename(tmpPath, filePath);
  }

  function readJsonSafe(filePath) {
    if (!fs.existsSync(filePath)) return null;
    try {
      return JSON.parse(fs.readFileSync(filePath, "utf8"));
    } catch {
      return null;
    }
  }

  function normalizeArticle(art) {
    const slug = (art.slug || art.id || `post-${Date.now().toString(36)}`)
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9\u0600-\u06FF-]+/g, "-")
      .replace(/^-+|-+$/g, "");
    const contentHtml =
      (art.contentHtml || "").trim() ||
      (Array.isArray(art.body) && art.body.length
        ? art.body.map((p) => `<p>${String(p).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")}</p>`).join("\n")
        : "");
    return {
      ...art,
      slug: slug || art.id,
      coverImage: art.coverImage || "",
      coverAlt: art.coverAlt || "",
      author: art.author || "تحریریه تخصصی ویزاکام",
      tags: Array.isArray(art.tags) ? art.tags : [],
      faqs: Array.isArray(art.faqs) ? art.faqs : [],
      seoTitle: art.seoTitle || "",
      seoDescription: art.seoDescription || "",
      focusKeyword: art.focusKeyword || "",
      contentHtml,
    };
  }

  async function init() {
    await fsp.mkdir(dataDir, { recursive: true });
    await fsp.mkdir(path.join(dataDir, "uploads"), { recursive: true });

    // ۱. بارگذاری یا ایجاد اولیه CMS (خدمات + وبلاگ)
    const existingCms = readJsonSafe(cmsPath);
    if (existingCms && Array.isArray(existingCms.services) && Array.isArray(existingCms.articles)) {
      cmsCache = {
        ...existingCms,
        articles: existingCms.articles.map(normalizeArticle),
      };
    } else {
      cmsCache = {
        updatedAt: new Date().toISOString(),
        services: structuredClone(DEFAULT_SERVICES),
        articles: structuredClone(DEFAULT_ARTICLES).map(normalizeArticle),
      };
      await writeJsonAtomic(cmsPath, cmsCache);
    }

    // ۲. بارگذاری یا مهاجرت درخواست‌ها از leads.jsonl
    const existingLeads = readJsonSafe(leadsPath);
    if (Array.isArray(existingLeads)) {
      leadsCache = existingLeads;
    } else {
      leadsCache = [];
      if (fs.existsSync(legacyJsonlPath)) {
        const lines = fs
          .readFileSync(legacyJsonlPath, "utf8")
          .split(/\r?\n/)
          .filter(Boolean);
        for (const line of lines) {
          try {
            const parsed = JSON.parse(line);
            leadsCache.push({
              id: parsed.referenceId || `VC-${crypto.randomBytes(3).toString("hex").toUpperCase()}`,
              referenceId: parsed.referenceId || "VC-LEGACY",
              timestamp: parsed.timestamp || "",
              createdAt: parsed.createdAt || new Date().toISOString(),
              serviceId: parsed.serviceId || "visa",
              serviceTitle: parsed.serviceTitle || "ویزا و اقامت",
              fullName: parsed.fullName || "",
              phone: parsed.phone || "",
              answers: parsed.answers || {},
              notes: parsed.notes || "",
              status: "new",
              claimedBy: "",
              adminNote: "",
              delivery: parsed.delivery || {},
            });
          } catch {
            // ignore malformed line
          }
        }
      }
      leadsCache.reverse(); // جدیدترین‌ها اول
      await writeJsonAtomic(leadsPath, leadsCache);
    }

    // ۳. بارگذاری یا ایجاد تنظیمات ادمین و ربات‌ها (شامل ۳ مدیر تلگرام)
    const existingSettings = readJsonSafe(settingsPath);
    if (existingSettings && existingSettings.admin && existingSettings.bot) {
      settingsCache = existingSettings;
      // اطمینان از وجود فیلدها در نسخه‌های جدید
      if (!Array.isArray(settingsCache.bot.telegramRecipients)) {
        settingsCache.bot.telegramRecipients = structuredClone(DEFAULT_TELEGRAM_RECIPIENTS);
      }
      if (!Array.isArray(settingsCache.bot.baleRecipients)) {
        settingsCache.bot.baleRecipients = [];
      }
      if (typeof settingsCache.bot.telegramProxyUrl !== "string") {
        settingsCache.bot.telegramProxyUrl = process.env.TELEGRAM_PROXY_URL?.trim() || "";
      }
      if (typeof settingsCache.bot.telegramProxySecret !== "string") {
        settingsCache.bot.telegramProxySecret = process.env.TELEGRAM_PROXY_SECRET?.trim() || "";
      }
    } else {
      const defaultUser = process.env.ADMIN_USER || "admin";
      const defaultPass = process.env.ADMIN_PASS || "Visacam@2026";
      const initialTgRecipients = structuredClone(DEFAULT_TELEGRAM_RECIPIENTS);
      if (
        process.env.TELEGRAM_CHAT_ID &&
        !initialTgRecipients.some((r) => r.chatId === process.env.TELEGRAM_CHAT_ID.trim())
      ) {
        initialTgRecipients.push({
          id: "env-tg-chat",
          name: "کانال/گروه پیش‌فرض تلگرام",
          username: "",
          chatId: process.env.TELEGRAM_CHAT_ID.trim(),
          active: true,
          isAdmin: true,
          services: ["visa", "commerce", "investment", "contact"],
          note: "تنظیم‌شده از env",
        });
      }

      const initialBaleRecipients = [];
      if (process.env.BALE_CHAT_ID?.trim()) {
        initialBaleRecipients.push({
          id: "env-bale-chat",
          name: "کانال/گروه بله",
          chatId: process.env.BALE_CHAT_ID.trim(),
          active: true,
          services: ["visa", "commerce", "investment", "contact"],
          note: "تنظیم‌شده از env",
        });
      }

      settingsCache = {
        admin: {
          username: defaultUser,
          passwordHash: hashPassword(defaultPass),
          sessionSecret: crypto.randomBytes(32).toString("hex"),
        },
        bot: {
          telegramToken: process.env.TELEGRAM_BOT_TOKEN?.trim() || "",
          telegramProxyUrl: process.env.TELEGRAM_PROXY_URL?.trim() || "",
          telegramProxySecret: process.env.TELEGRAM_PROXY_SECRET?.trim() || "",
          telegramPollingEnabled: true,
          baleToken: process.env.BALE_BOT_TOKEN?.trim() || "",
          welcomeMessage:
            "👋 به ربات مدیریت هوشمند **ویزاکام (VisaCam)** خوش آمدید!\n\n✨ آینده‌ای بکام با ویزاکام\nاز منوی زیر برای مشاهده درخواست‌ها، آمار لحظه‌ای و پیگیری پرونده‌ها استفاده کنید.",
          telegramRecipients: initialTgRecipients,
          baleRecipients: initialBaleRecipients,
        },
      };
      await writeJsonAtomic(settingsPath, settingsCache);
    }
  }

  // --- Services & Forms ---
  function getServices() {
    return cmsCache.services;
  }

  function getServiceById(serviceId) {
    return cmsCache.services.find((s) => s.id === serviceId) || null;
  }

  async function saveServices(services) {
    cmsCache.services = services;
    cmsCache.updatedAt = new Date().toISOString();
    await writeJsonAtomic(cmsPath, cmsCache);
    return cmsCache.services;
  }

  // --- Blog Articles ---
  function getArticles({ publishedOnly = false } = {}) {
    if (publishedOnly) {
      return cmsCache.articles.filter((a) => a.published !== false);
    }
    return cmsCache.articles;
  }

  function getArticleBySlug(slug) {
    const clean = decodeURIComponent(String(slug || "")).trim().toLowerCase();
    return (
      cmsCache.articles.find(
        (a) =>
          (a.slug || "").toLowerCase() === clean ||
          (a.id || "").toLowerCase() === clean
      ) || null
    );
  }

  async function saveArticles(articles) {
    cmsCache.articles = articles.map(normalizeArticle);
    cmsCache.updatedAt = new Date().toISOString();
    await writeJsonAtomic(cmsPath, cmsCache);
    return cmsCache.articles;
  }

  // --- Leads CRM ---
  function getLeads() {
    return leadsCache;
  }

  function getLeadById(id) {
    return leadsCache.find((l) => l.id === id || l.referenceId === id) || null;
  }

  async function addLead(leadRecord) {
    leadsCache.unshift(leadRecord);
    await writeJsonAtomic(leadsPath, leadsCache);
    // همچنین ثبت پشتیبان append-only در leads.jsonl
    await fsp.appendFile(legacyJsonlPath, JSON.stringify(leadRecord) + "\n", "utf8");
    return leadRecord;
  }

  async function updateLead(id, patch) {
    const idx = leadsCache.findIndex((l) => l.id === id || l.referenceId === id);
    if (idx === -1) return null;
    const allowed = {};
    if (typeof patch.status === "string" && LEAD_STATUSES.some((s) => s.key === patch.status)) {
      allowed.status = patch.status;
    }
    if (typeof patch.adminNote === "string") {
      allowed.adminNote = patch.adminNote.slice(0, 2000);
    }
    if (typeof patch.claimedBy === "string") {
      allowed.claimedBy = patch.claimedBy.slice(0, 120);
    }
    if (patch.delivery && typeof patch.delivery === "object") {
      allowed.delivery = patch.delivery;
    }
    leadsCache[idx] = {
      ...leadsCache[idx],
      ...allowed,
      updatedAt: new Date().toISOString(),
    };
    await writeJsonAtomic(leadsPath, leadsCache);
    return leadsCache[idx];
  }

  async function deleteLead(id) {
    const before = leadsCache.length;
    leadsCache = leadsCache.filter((l) => l.id !== id && l.referenceId !== id);
    if (leadsCache.length === before) return false;
    await writeJsonAtomic(leadsPath, leadsCache);
    return true;
  }

  // --- Settings & Bot ---
  function getSettings() {
    return settingsCache;
  }

  function getBotConfig() {
    return settingsCache.bot;
  }

  async function saveBotConfig(nextBot) {
    settingsCache.bot = {
      ...settingsCache.bot,
      ...nextBot,
    };
    await writeJsonAtomic(settingsPath, settingsCache);
    return settingsCache.bot;
  }

  async function updateAdminCredentials({ username, newPassword }) {
    if (username && username.trim().length >= 3) {
      settingsCache.admin.username = username.trim();
    }
    if (newPassword && newPassword.length >= 6) {
      settingsCache.admin.passwordHash = hashPassword(newPassword);
      // چرخش کلید نشست برای امنیت بیشتر
      settingsCache.admin.sessionSecret = crypto.randomBytes(32).toString("hex");
    }
    await writeJsonAtomic(settingsPath, settingsCache);
    return { username: settingsCache.admin.username };
  }

  function getStats() {
    const leads = leadsCache;
    const byStatus = { new: 0, in_progress: 0, contacted: 0, done: 0, archived: 0 };
    const byService = { visa: 0, commerce: 0, investment: 0, contact: 0 };
    for (const l of leads) {
      if (l.status in byStatus) byStatus[l.status] += 1;
      if (l.serviceId in byService) byService[l.serviceId] += 1;
    }
    return {
      totalLeads: leads.length,
      byStatus,
      byService,
      totalArticles: cmsCache.articles.length,
      publishedArticles: cmsCache.articles.filter((a) => a.published !== false).length,
      activeTelegramRecipients: settingsCache.bot.telegramRecipients.filter((r) => r.active).length,
      activeBaleRecipients: settingsCache.bot.baleRecipients.filter((r) => r.active).length,
      telegramConfigured: Boolean(settingsCache.bot.telegramToken),
      baleConfigured: Boolean(settingsCache.bot.baleToken),
    };
  }

  return {
    init,
    getServices,
    getServiceById,
    saveServices,
    getArticles,
    getArticleBySlug,
    saveArticles,
    getLeads,
    getLeadById,
    addLead,
    updateLead,
    deleteLead,
    getSettings,
    getBotConfig,
    saveBotConfig,
    updateAdminCredentials,
    getStats,
  };
}
