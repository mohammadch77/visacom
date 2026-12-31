import http from "node:http";
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

import { validateLeadSubmission } from "./public/js/validation.js";
import { createStore, LEAD_STATUSES } from "./server/store.mjs";
import {
  verifyPassword,
  createSessionToken,
  getAdminSession,
  buildSessionCookie,
  buildClearSessionCookie,
  checkLoginRateLimit,
  recordLoginFailure,
  clearLoginFailures,
} from "./server/auth.mjs";
import { dispatchLead, testBotConnections, formatJalaliNow } from "./server/messenger.mjs";
import { createTelegramBotEngine } from "./server/telegram-bot.mjs";
import { renderArticlePage, renderDynamicSitemap } from "./server/blog-renderer.mjs";
import { checkRateLimit, recordSubmission } from "./server/rate-limiter.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PUBLIC_DIR = path.join(__dirname, "public");
const DATA_DIR = path.join(__dirname, "data");

// بارگذاری خودکار فایل .env در صورت وجود
function loadEnvFile() {
  const envPath = path.join(__dirname, ".env");
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIdx = line.indexOf("=");
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim();
    const val = line.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, "");
    if (key && !(key in process.env)) {
      process.env[key] = val;
    }
  }
}

loadEnvFile();

const store = createStore(DATA_DIR);
await store.init();

const tgEngine = createTelegramBotEngine(store);
tgEngine.startOrReload();

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
};

const CLEAN_ROUTES = {
  "/": "/index.html",
  "/blog": "/blog.html",
  "/about": "/about.html",
  "/contact": "/contact.html",
  "/admin": "/admin.html",
};

function getClientIp(req) {
  return (
    req.headers["x-forwarded-for"]?.toString().split(",")[0].trim() ||
    req.socket.remoteAddress ||
    "unknown"
  );
}

function sendJson(res, statusCode, body, extraHeaders = {}) {
  const json = JSON.stringify(body);
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(json),
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    ...extraHeaders,
  });
  res.end(json);
}

async function readJsonBody(req, maxBytes = 512 * 1024) {
  return new Promise((resolve, reject) => {
    let total = 0;
    const chunks = [];
    req.on("data", (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error("حجم درخواست بیش از حد مجاز است."));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      try {
        const text = Buffer.concat(chunks).toString("utf8");
        resolve(JSON.parse(text || "{}"));
      } catch {
        reject(new Error("ساختار JSON ارسالی معتبر نیست."));
      }
    });
    req.on("error", reject);
  });
}

function requireAdmin(req, res) {
  const { admin } = store.getSettings();
  const session = getAdminSession(req, admin.sessionSecret);
  if (!session || session.u !== admin.username) {
    sendJson(res, 401, { ok: false, error: "دسترسی غیرمجاز — لطفاً وارد پنل مدیریت شوید." });
    return null;
  }
  return session;
}

// ============================================================================
// Public Lead Submission (/api/submit-lead)
// ============================================================================
async function handleSubmitLead(req, res) {
  const clientIp = getClientIp(req);
  const rate = checkRateLimit(clientIp);
  if (!rate.allowed) {
    return sendJson(res, 429, {
      ok: false,
      error: "تعداد درخواست‌های شما به حد مجاز رسیده است. لطفاً پس از چند دقیقه دوباره تلاش کنید.",
      retryAfterSec: rate.retryAfterSec,
    });
  }

  let body;
  try {
    body = await readJsonBody(req, 64 * 1024);
  } catch (err) {
    return sendJson(res, 400, { ok: false, error: err.message });
  }

  if (body.website && String(body.website).trim().length > 0) {
    return sendJson(res, 200, {
      ok: true,
      referenceId: "VC-SPAM-FILTERED",
      delivery: { telegram: "filtered", bale: "filtered" },
    });
  }

  const isContact = body.serviceId === "contact";
  const service = isContact
    ? {
        id: "contact",
        title: "پیام تماس با ما",
        questions: [{ name: "subject", label: "موضوع پیام", type: "radio", required: true }],
      }
    : store.getServiceById(body.serviceId);

  if (!service) {
    return sendJson(res, 400, { ok: false, error: "خدمت انتخاب‌شده معتبر نیست." });
  }

  const validation = validateLeadSubmission(service, body);
  if (!validation.valid) {
    return sendJson(res, 422, {
      ok: false,
      error: "لطفاً فیلدهای اجباری را به درستی تکمیل نمایید.",
      errors: validation.errors,
    });
  }

  const referenceId = `VC-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
  const timestamp = formatJalaliNow();

  const leadPayload = {
    fullName: String(body.fullName).trim(),
    phone: validation.cleanedPhone,
    notes: String(body.notes || "").trim(),
    answers: body.answers || {},
    status: "new",
  };

  try {
    const dispatch = await dispatchLead({
      service,
      lead: leadPayload,
      referenceId,
      timestamp,
      botConfig: store.getBotConfig(),
    });

    await store.addLead({
      id: referenceId,
      referenceId,
      timestamp,
      createdAt: new Date().toISOString(),
      serviceId: service.id,
      serviceTitle: service.title,
      fullName: leadPayload.fullName,
      phone: leadPayload.phone,
      answers: leadPayload.answers,
      notes: leadPayload.notes,
      status: "new",
      claimedBy: "",
      adminNote: "",
      delivery: dispatch.delivery,
    });

    recordSubmission(clientIp);

    return sendJson(res, 200, {
      ok: true,
      referenceId,
      timestamp,
      delivery: dispatch.delivery,
    });
  } catch (err) {
    console.error("[VisaCam API Error]", err);
    return sendJson(res, 500, { ok: false, error: "خطای داخلی سرور هنگام ثبت درخواست رخ داد." });
  }
}

// ============================================================================
// Admin API Router (/api/admin/*)
// ============================================================================
async function handleAdminApi(req, res, pathname) {
  const ip = getClientIp(req);

  // Login
  if (pathname === "/api/admin/login" && req.method === "POST") {
    const rl = checkLoginRateLimit(ip);
    if (!rl.allowed) {
      return sendJson(res, 429, {
        ok: false,
        error: "تعداد تلاش‌های ناموفق زیاد بوده است. لطفاً دقایقی دیگر تلاش کنید.",
      });
    }

    let body;
    try {
      body = await readJsonBody(req, 16 * 1024);
    } catch (err) {
      return sendJson(res, 400, { ok: false, error: err.message });
    }

    const { admin } = store.getSettings();
    const userOk = String(body.username || "").trim() === admin.username;
    const passOk = verifyPassword(body.password || "", admin.passwordHash);

    if (!userOk || !passOk) {
      recordLoginFailure(ip);
      return sendJson(res, 401, { ok: false, error: "نام کاربری یا رمز عبور نادرست است." });
    }

    clearLoginFailures(ip);
    const token = createSessionToken(admin.username, admin.sessionSecret);
    const isHttps = req.headers["x-forwarded-proto"] === "https";
    return sendJson(
      res,
      200,
      { ok: true, username: admin.username },
      { "Set-Cookie": buildSessionCookie(token, isHttps) }
    );
  }

  // Logout
  if (pathname === "/api/admin/logout" && req.method === "POST") {
    return sendJson(res, 200, { ok: true }, { "Set-Cookie": buildClearSessionCookie() });
  }

  // Auth Check
  if (pathname === "/api/admin/me" && req.method === "GET") {
    const { admin } = store.getSettings();
    const session = getAdminSession(req, admin.sessionSecret);
    if (!session || session.u !== admin.username) {
      return sendJson(res, 200, { authenticated: false });
    }
    return sendJson(res, 200, { authenticated: true, username: admin.username });
  }

  // Protected routes below
  const session = requireAdmin(req, res);
  if (!session) return;

  // Overview stats + bot status
  if (pathname === "/api/admin/overview" && req.method === "GET") {
    return sendJson(res, 200, {
      ok: true,
      stats: store.getStats(),
      botRuntime: tgEngine.getStatus(),
      recentLeads: store.getLeads().slice(0, 8),
      statuses: LEAD_STATUSES,
    });
  }

  // Leads list
  if (pathname === "/api/admin/leads" && req.method === "GET") {
    return sendJson(res, 200, {
      ok: true,
      leads: store.getLeads(),
      statuses: LEAD_STATUSES,
    });
  }

  // Export Leads CSV (UTF-8 BOM for Persian Excel)
  if (pathname === "/api/admin/leads/export" && req.method === "GET") {
    const leads = store.getLeads();
    const csvEscape = (v) => `"${String(v ?? "").replaceAll('"', '""')}"`;
    const header = [
      "کد پیگیری",
      "تاریخ ثبت",
      "بخش",
      "نام و نام خانوادگی",
      "شماره تماس",
      "وضعیت",
      "مسئول پیگیری",
      "پاسخ‌های فرم",
      "توضیحات متقاضی",
      "یادداشت کارشناس",
    ];
    const rows = leads.map((l) => {
      const answersStr = Object.entries(l.answers || {})
        .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join("، ") : v}`)
        .join(" | ");
      return [
        l.referenceId,
        l.timestamp,
        l.serviceTitle,
        l.fullName,
        l.phone,
        l.status,
        l.claimedBy || "",
        answersStr,
        l.notes || "",
        l.adminNote || "",
      ]
        .map(csvEscape)
        .join(",");
    });
    const csv = "\uFEFF" + [header.map(csvEscape).join(","), ...rows].join("\r\n");
    const buf = Buffer.from(csv, "utf8");
    res.writeHead(200, {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="visacam-leads.csv"',
      "Content-Length": buf.length,
    });
    res.end(buf);
    return;
  }

  // Single lead actions: PATCH /api/admin/leads/:id, DELETE /api/admin/leads/:id, POST /api/admin/leads/:id/resend
  if (pathname.startsWith("/api/admin/leads/")) {
    const parts = pathname.replace("/api/admin/leads/", "").split("/");
    const leadId = decodeURIComponent(parts[0] || "");
    const action = parts[1] || "";

    if (action === "resend" && req.method === "POST") {
      const lead = store.getLeadById(leadId);
      if (!lead) return sendJson(res, 404, { ok: false, error: "درخواست یافت نشد." });
      const service =
        store.getServiceById(lead.serviceId) || {
          id: lead.serviceId,
          title: lead.serviceTitle,
          questions: [],
        };
      const dispatch = await dispatchLead({
        service,
        lead,
        referenceId: lead.referenceId,
        timestamp: lead.timestamp,
        botConfig: store.getBotConfig(),
      });
      const updated = await store.updateLead(lead.referenceId, { delivery: dispatch.delivery });
      return sendJson(res, 200, { ok: true, lead: updated, delivery: dispatch.delivery });
    }

    if (req.method === "PATCH") {
      const body = await readJsonBody(req, 32 * 1024);
      const updated = await store.updateLead(leadId, body);
      if (!updated) return sendJson(res, 404, { ok: false, error: "درخواست یافت نشد." });
      return sendJson(res, 200, { ok: true, lead: updated });
    }

    if (req.method === "DELETE") {
      const deleted = await store.deleteLead(leadId);
      if (!deleted) return sendJson(res, 404, { ok: false, error: "درخواست یافت نشد." });
      return sendJson(res, 200, { ok: true });
    }
  }

  // Services & Form Builder
  if (pathname === "/api/admin/services") {
    if (req.method === "GET") {
      return sendJson(res, 200, { ok: true, services: store.getServices() });
    }
    if (req.method === "PUT") {
      const body = await readJsonBody(req);
      if (!Array.isArray(body.services) || body.services.length === 0) {
        return sendJson(res, 400, { ok: false, error: "ساختار خدمات معتبر نیست." });
      }
      const saved = await store.saveServices(body.services);
      return sendJson(res, 200, { ok: true, services: saved });
    }
  }

  // Blog CMS
  if (pathname === "/api/admin/blog") {
    if (req.method === "GET") {
      return sendJson(res, 200, { ok: true, articles: store.getArticles() });
    }
    if (req.method === "PUT") {
      const body = await readJsonBody(req);
      if (!Array.isArray(body.articles)) {
        return sendJson(res, 400, { ok: false, error: "ساختار مقالات معتبر نیست." });
      }
      const saved = await store.saveArticles(body.articles);
      return sendJson(res, 200, { ok: true, articles: saved });
    }
  }

  // Bot settings & recipients
  if (pathname === "/api/admin/bot") {
    if (req.method === "GET") {
      return sendJson(res, 200, {
        ok: true,
        bot: store.getBotConfig(),
        runtime: tgEngine.getStatus(),
      });
    }
    if (req.method === "PUT") {
      const body = await readJsonBody(req);
      const saved = await store.saveBotConfig({
        telegramToken: String(body.telegramToken ?? "").trim(),
        telegramProxyUrl: String(body.telegramProxyUrl ?? "").trim().replace(/\/+$/, ""),
        telegramProxySecret: String(body.telegramProxySecret ?? "").trim(),
        telegramPollingEnabled: body.telegramPollingEnabled !== false,
        baleToken: String(body.baleToken ?? "").trim(),
        welcomeMessage: String(body.welcomeMessage ?? "").slice(0, 1000),
        telegramRecipients: Array.isArray(body.telegramRecipients) ? body.telegramRecipients : [],
        baleRecipients: Array.isArray(body.baleRecipients) ? body.baleRecipients : [],
      });
      tgEngine.startOrReload();
      return sendJson(res, 200, { ok: true, bot: saved, runtime: tgEngine.getStatus() });
    }
  }

  // Image Upload for Blog Cover & Rich Content (up to 5MB base64 dataUrl)
  if (pathname === "/api/admin/upload" && req.method === "POST") {
    let body;
    try {
      body = await readJsonBody(req, 7 * 1024 * 1024);
    } catch (err) {
      return sendJson(res, 400, { ok: false, error: err.message });
    }
    const dataUrl = String(body.dataUrl || "");
    const match = dataUrl.match(/^data:image\/(png|jpeg|jpg|webp|gif);base64,([A-Za-z0-9+/=]+)$/);
    if (!match) {
      return sendJson(res, 400, { ok: false, error: "فرمت تصویر مجاز نیست (فقط JPG, PNG, WebP, GIF)." });
    }
    const ext = match[1] === "jpeg" ? "jpg" : match[1];
    const buf = Buffer.from(match[2], "base64");
    if (buf.length > 5 * 1024 * 1024) {
      return sendJson(res, 400, { ok: false, error: "حداکثر حجم تصویر ۵ مگابایت است." });
    }
    const uploadsDir = path.join(DATA_DIR, "uploads");
    await fsp.mkdir(uploadsDir, { recursive: true });
    const fileName = `img-${Date.now().toString(36)}-${crypto.randomBytes(4).toString("hex")}.${ext}`;
    await fsp.writeFile(path.join(uploadsDir, fileName), buf);
    return sendJson(res, 200, { ok: true, url: `/uploads/${fileName}` });
  }

  // Test Bot Connection
  if (pathname === "/api/admin/bot/test" && req.method === "POST") {
    const testResult = await testBotConnections(store.getBotConfig());
    return sendJson(res, 200, { ok: true, result: testResult });
  }

  // Security / Change Admin Password
  if (pathname === "/api/admin/security" && req.method === "PUT") {
    const body = await readJsonBody(req, 16 * 1024);
    const { admin } = store.getSettings();
    if (!verifyPassword(body.currentPassword || "", admin.passwordHash)) {
      return sendJson(res, 400, { ok: false, error: "رمز عبور فعلی صحیح نیست." });
    }
    if (body.newPassword && String(body.newPassword).length < 6) {
      return sendJson(res, 400, { ok: false, error: "رمز عبور جدید باید حداقل ۶ کاراکتر باشد." });
    }
    const updated = await store.updateAdminCredentials({
      username: body.username,
      newPassword: body.newPassword,
    });
    const newSecret = store.getSettings().admin.sessionSecret;
    const token = createSessionToken(updated.username, newSecret);
    const isHttps = req.headers["x-forwarded-proto"] === "https";
    return sendJson(
      res,
      200,
      { ok: true, username: updated.username },
      { "Set-Cookie": buildSessionCookie(token, isHttps) }
    );
  }

  return sendJson(res, 404, { ok: false, error: "مسیر API یافت نشد." });
}

// ============================================================================
// Static File Handler
// ============================================================================
async function handleStatic(req, res, pathname) {
  let reqPath = decodeURIComponent(pathname);
  if (reqPath.length > 1 && reqPath.endsWith("/")) {
    reqPath = reqPath.slice(0, -1);
  }
  if (CLEAN_ROUTES[reqPath]) {
    reqPath = CLEAN_ROUTES[reqPath];
  }

  const resolvedPath = path.normalize(path.join(PUBLIC_DIR, reqPath));
  if (!resolvedPath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }

  try {
    const stat = await fsp.stat(resolvedPath);
    if (!stat.isFile()) throw new Error("Not a file");
    const ext = path.extname(resolvedPath).toLowerCase();
    const content = await fsp.readFile(resolvedPath);
    res.writeHead(200, {
      "Content-Type": MIME_TYPES[ext] || "application/octet-stream",
      "Content-Length": content.length,
      "X-Content-Type-Options": "nosniff",
    });
    res.end(content);
  } catch {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not Found");
  }
}

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || "0.0.0.0";

const server = http.createServer(async (req, res) => {
  const urlObj = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
  const { pathname } = urlObj;

  try {
    // Dynamic SEO Sitemap including all published blog articles
    if (pathname === "/sitemap.xml" && (req.method === "GET" || req.method === "HEAD")) {
      const xml = renderDynamicSitemap(store.getArticles({ publishedOnly: true }));
      res.writeHead(200, {
        "Content-Type": "application/xml; charset=utf-8",
        "Content-Length": Buffer.byteLength(xml),
      });
      return res.end(req.method === "HEAD" ? undefined : xml);
    }

    // Uploaded blog media (/uploads/<filename>)
    if (pathname.startsWith("/uploads/") && (req.method === "GET" || req.method === "HEAD")) {
      const rawName = path.basename(decodeURIComponent(pathname.slice("/uploads/".length)));
      const filePath = path.join(DATA_DIR, "uploads", rawName);
      try {
        const stat = await fsp.stat(filePath);
        if (!stat.isFile()) throw new Error("not file");
        const ext = path.extname(filePath).toLowerCase();
        const content = await fsp.readFile(filePath);
        res.writeHead(200, {
          "Content-Type": MIME_TYPES[ext] || "application/octet-stream",
          "Content-Length": content.length,
          "Cache-Control": "public, max-age=31536000, immutable",
        });
        return res.end(req.method === "HEAD" ? undefined : content);
      } catch {
        res.writeHead(404);
        return res.end("Not Found");
      }
    }

    // Dedicated SSR Blog Article Page (/blog/<slug>)
    if (pathname.startsWith("/blog/") && pathname.length > "/blog/".length && (req.method === "GET" || req.method === "HEAD")) {
      const slug = pathname.slice("/blog/".length).replace(/\/+$/, "");
      const article = store.getArticleBySlug(slug);
      if (!article || article.published === false) {
        res.writeHead(404, { "Content-Type": "text/html; charset=utf-8" });
        return res.end(
          `<!DOCTYPE html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><title>مقاله یافت نشد | ویزاکام</title><link rel="stylesheet" href="/css/styles.css"></head><body style="display:grid;place-items:center;min-height:100vh;text-align:center;padding:24px;"><div><h1 style="color:#f3e5ab;">مقاله مورد نظر یافت نشد</h1><p style="color:#a7bdb0;">احتمالاً آدرس مقاله تغییر کرده یا حذف شده است.</p><a href="/blog" class="cta-button" style="display:inline-flex;width:auto;padding:10px 22px;text-decoration:none;">بازگشت به وبلاگ ویزاکام</a></div></body></html>`
        );
      }
      const html = renderArticlePage(article, store.getArticles({ publishedOnly: true }));
      res.writeHead(200, {
        "Content-Type": "text/html; charset=utf-8",
        "Content-Length": Buffer.byteLength(html),
        "X-Content-Type-Options": "nosniff",
      });
      return res.end(req.method === "HEAD" ? undefined : html);
    }

    // Public dynamic CMS APIs
    if (pathname === "/api/public/services" && req.method === "GET") {
      return sendJson(res, 200, { ok: true, services: store.getServices() });
    }
    if (pathname === "/api/public/blog" && req.method === "GET") {
      return sendJson(res, 200, { ok: true, articles: store.getArticles({ publishedOnly: true }) });
    }
    if (pathname === "/api/submit-lead" && req.method === "POST") {
      return await handleSubmitLead(req, res);
    }
    if (pathname.startsWith("/api/admin/")) {
      return await handleAdminApi(req, res, pathname);
    }
    if (req.method === "GET" || req.method === "HEAD") {
      return await handleStatic(req, res, pathname);
    }
    res.writeHead(405);
    res.end("Method Not Allowed");
  } catch (err) {
    console.error("[Server Unhandled Error]", err);
    sendJson(res, 500, { ok: false, error: "خطای غیرمنتظره سرور." });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`VisaCam (ویزاکام) running at http://${HOST === "0.0.0.0" ? "localhost" : HOST}:${PORT}`);
});
