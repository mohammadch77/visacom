import http from "node:http";
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

import { getServiceById } from "./public/js/data.js";
import { validateLeadSubmission } from "./public/js/validation.js";
import { dispatchLead } from "./server/messenger.mjs";
import { checkRateLimit, recordSubmission } from "./server/rate-limiter.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PUBLIC_DIR = path.join(__dirname, "public");
const DATA_DIR = path.join(__dirname, "data");

// بارگذاری خودکار فایل .env در صورت وجود (بدون نیاز به پکیج خارجی)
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

function sendJson(res, statusCode, body) {
  const json = JSON.stringify(body);
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(json),
    "X-Content-Type-Options": "nosniff",
  });
  res.end(json);
}

async function readJsonBody(req, maxBytes = 64 * 1024) {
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

async function handleSubmitLead(req, res) {
  const clientIp =
    req.headers["x-forwarded-for"]?.toString().split(",")[0].trim() ||
    req.socket.remoteAddress ||
    "unknown";

  const rate = checkRateLimit(clientIp);
  if (!rate.allowed) {
    return sendJson(res, 429, {
      ok: false,
      error: `تعداد درخواست‌های شما به حد مجاز رسیده است. لطفاً پس از چند دقیقه دوباره تلاش کنید.`,
      retryAfterSec: rate.retryAfterSec,
    });
  }

  let body;
  try {
    body = await readJsonBody(req);
  } catch (err) {
    return sendJson(res, 400, { ok: false, error: err.message });
  }

  // بررسی فیلد مخفی Honeypot ضداسپم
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
        questions: [
          {
            name: "subject",
            label: "موضوع پیام",
            type: "radio",
            required: true,
          },
        ],
      }
    : getServiceById(body.serviceId);

  if (!service) {
    return sendJson(res, 400, {
      ok: false,
      error: "خدمت انتخاب‌شده معتبر نیست.",
    });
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

  try {
    const result = await dispatchLead({
      service,
      lead: {
        fullName: String(body.fullName).trim(),
        phone: validation.cleanedPhone,
        notes: String(body.notes || "").trim(),
        answers: body.answers || {},
      },
      referenceId,
      dataDir: DATA_DIR,
    });

    if (!result.ok) {
      return sendJson(res, 502, {
        ok: false,
        error: "ارسال به پیام‌رسان‌ها موقتاً با اختلال مواجه شد، اما درخواست شما ثبت گردید. لطفاً لحظاتی بعد تلاش کنید.",
        referenceId,
      });
    }

    recordSubmission(clientIp);

    return sendJson(res, 200, {
      ok: true,
      referenceId,
      timestamp: result.timestamp,
      delivery: result.delivery,
    });
  } catch (err) {
    console.error("[VisaCam API Error]", err);
    return sendJson(res, 500, {
      ok: false,
      error: "خطای داخلی سرور هنگام ثبت درخواست رخ داد.",
    });
  }
}

const CLEAN_ROUTES = {
  "/": "/index.html",
  "/blog": "/blog.html",
  "/about": "/about.html",
  "/contact": "/contact.html",
};

async function handleStatic(req, res) {
  const urlObj = new URL(req.url, `http://${req.headers.host || "localhost"}`);
  let reqPath = decodeURIComponent(urlObj.pathname);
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
  if (req.method === "POST" && req.url?.startsWith("/api/submit-lead")) {
    return handleSubmitLead(req, res);
  }
  if (req.method === "GET" || req.method === "HEAD") {
    return handleStatic(req, res);
  }
  res.writeHead(405);
  res.end("Method Not Allowed");
});

server.listen(PORT, HOST, () => {
  console.log(`VisaCam (ویزاکام) running at http://${HOST === "0.0.0.0" ? "localhost" : HOST}:${PORT}`);
});
