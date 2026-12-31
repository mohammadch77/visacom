/**
 * کنترلر کامل پنل مدیریت جامع ویزاکام (VisaCam Admin SPA)
 * - داشبورد و آمار زنده
 * - مدیریت درخواست‌ها (CRM) + یادداشت + ارسال مجدد به ربات + خروجی اکسل
 * - فرم‌ساز بصری برای هر ۳ باکس خدمات
 * - مدیریت کامل مقالات وبلاگ (CMS)
 * - مرکز کنترل ربات تلگرام (با ۳ مدیر از پیش ثبت‌شده) و ربات بله + تست زنده
 * - تغییر نام کاربری و رمز عبور ادمین
 */

const TAB_TITLES = {
  overview: "داشبورد و آمار لحظه‌ای",
  leads: "مدیریت درخواست‌ها (CRM)",
  forms: "فرم‌ساز و مدیریت ۳ باکس خدمات",
  blog: "مدیریت مقالات وبلاگ",
  bot: "مرکز کنترل ربات تلگرام و بله",
  security: "تنظیمات امنیت و حساب ادمین",
};

const STATUS_LABELS = {
  new: "جدید",
  in_progress: "در حال پیگیری",
  contacted: "تماس گرفته شد",
  done: "تکمیل / مختومه",
  archived: "بایگانی",
};

const SERVICE_LABELS = {
  visa: "ویزا و اقامت",
  commerce: "بازرگانی و تجارت",
  investment: "جذب سرمایه‌گذاری",
  contact: "تماس با ما",
};

const state = {
  username: "",
  activeTab: "overview",
  stats: null,
  botRuntime: null,
  leads: [],
  services: [],
  activeServiceIndex: 0,
  articles: [],
  botConfig: null,
};

let toastTimer = null;

function toast(msg, isError = false) {
  const el = document.getElementById("admin-toast");
  if (!el) return;
  el.textContent = msg;
  el.className = `admin-toast is-visible ${isError ? "is-error" : ""}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("is-visible"), 3400);
}

function esc(v = "") {
  return String(v)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

async function api(url, options = {}) {
  const res = await fetch(url, {
    credentials: "same-origin",
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && url !== "/api/admin/login") {
    showLogin();
    throw new Error("نشست شما منقضی شده است.");
  }
  if (!res.ok || data.ok === false) {
    throw new Error(data.error || `خطای سرور (${res.status})`);
  }
  return data;
}

function showLogin() {
  document.getElementById("login-view").classList.remove("is-hidden");
  document.getElementById("dashboard-view").classList.add("is-hidden");
}

function showDashboard(username) {
  state.username = username;
  document.getElementById("login-view").classList.add("is-hidden");
  document.getElementById("dashboard-view").classList.remove("is-hidden");
  document.getElementById("topbar-user").textContent = `مدیر واردشده: ${username}`;
  document.getElementById("sec-user").value = username;
}

function switchTab(tab) {
  state.activeTab = tab;
  document.getElementById("topbar-title").textContent = TAB_TITLES[tab] || "مدیریت";
  document.querySelectorAll(".sidebar-link").forEach((btn) => {
    btn.classList.toggle("is-active", btn.dataset.tab === tab);
  });
  document.querySelectorAll(".admin-tab").forEach((panel) => {
    panel.classList.toggle("is-active", panel.dataset.panel === tab);
  });
  closeMobileSidebar();
}

function closeMobileSidebar() {
  document.getElementById("admin-sidebar")?.classList.remove("is-open");
  document.getElementById("sidebar-scrim")?.classList.remove("is-open");
}

function closeModal() {
  const modal = document.getElementById("admin-modal");
  modal.classList.remove("is-open");
  modal.setAttribute("aria-hidden", "true");
  document.body.classList.remove("overlay-open");
  setTimeout(() => {
    if (!modal.classList.contains("is-open")) modal.innerHTML = "";
  }, 260);
}

function openModal(html) {
  const modal = document.getElementById("admin-modal");
  modal.innerHTML = html;
  modal.onclick = (e) => {
    if (e.target === modal) closeModal();
  };
  modal.querySelectorAll("[data-close-modal]").forEach((btn) => {
    btn.addEventListener("click", closeModal);
  });
  requestAnimationFrame(() => {
    modal.classList.add("is-open");
    modal.setAttribute("aria-hidden", "false");
    document.body.classList.add("overlay-open");
  });
}

// ============================================================================
// Data Loading
// ============================================================================
async function loadAllData() {
  const [ov, leadsRes, srvRes, blogRes, botRes] = await Promise.all([
    api("/api/admin/overview"),
    api("/api/admin/leads"),
    api("/api/admin/services"),
    api("/api/admin/blog"),
    api("/api/admin/bot"),
  ]);

  state.stats = ov.stats;
  state.botRuntime = ov.botRuntime;
  state.leads = leadsRes.leads || [];
  state.services = srvRes.services || [];
  state.articles = blogRes.articles || [];
  state.botConfig = botRes.bot;

  renderTopBotPill();
  renderOverview();
  renderLeadsTable();
  renderFormBuilder();
  renderBlogAdmin();
  renderBotCenter();
}

function renderTopBotPill() {
  const pill = document.getElementById("bot-status-pill");
  const badge = document.getElementById("new-leads-badge");
  if (badge) badge.textContent = String(state.stats?.byStatus?.new ?? 0);

  const rt = state.botRuntime;
  if (!pill || !rt) return;
  if (rt.botInfo?.username) {
    pill.className = "status-pill status-pill--ok";
    pill.textContent = `ربات متصل: @${rt.botInfo.username}`;
  } else if (rt.configured && rt.lastError) {
    pill.className = "status-pill status-pill--err";
    pill.textContent = "خطای اتصال ربات تلگرام";
  } else {
    pill.className = "status-pill status-pill--warn";
    pill.textContent = "ربات در انتظار توکن";
  }
}

// ============================================================================
// Tab 1: Overview
// ============================================================================
function renderOverview() {
  const s = state.stats;
  if (!s) return;

  document.getElementById("kpi-grid").innerHTML = `
    <div class="kpi-card">
      <div class="kpi-label">کل درخواست‌ها و پیام‌ها</div>
      <div class="kpi-val">${s.totalLeads}</div>
      <div class="kpi-sub">ذخیره‌شده در CRM و پشتیبان</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">درخواست‌های جدید</div>
      <div class="kpi-val">${s.byStatus.new}</div>
      <div class="kpi-sub">در انتظار بررسی کارشناس</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">در حال پیگیری / تماس</div>
      <div class="kpi-val">${s.byStatus.in_progress + s.byStatus.contacted}</div>
      <div class="kpi-sub">تکمیل‌شده: ${s.byStatus.done}</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">مقالات وبلاگ / مدیران ربات</div>
      <div class="kpi-val">${s.publishedArticles} / ${s.activeTelegramRecipients}</div>
      <div class="kpi-sub">مقاله فعال • مدیر فعال تلگرام</div>
    </div>
  `;

  const maxVal = Math.max(1, ...Object.values(s.byService));
  document.getElementById("service-bars").innerHTML = Object.entries(SERVICE_LABELS)
    .map(([key, label]) => {
      const count = s.byService[key] || 0;
      const pct = Math.round((count / maxVal) * 100);
      return `
        <div class="bar-row">
          <div class="bar-row-head"><span>${label}</span><strong>${count} مورد</strong></div>
          <div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div>
        </div>
      `;
    })
    .join("");

  const rt = state.botRuntime;
  document.getElementById("overview-bot-box").innerHTML = `
    <div>🤖 <strong>وضعیت تلگرام:</strong> ${
      rt?.botInfo?.username
        ? `<span style="color:#86efac;">آنلاین (@${esc(rt.botInfo.username)})</span>`
        : rt?.configured
        ? `<span style="color:#fecaca;">خطا: ${esc(rt.lastError || "در حال اتصال...")}</span>`
        : `<span style="color:#fde68a;">توکن ثبت نشده (از بخش ربات وارد کنید)</span>`
    }</div>
    <div>👥 <strong>مدیران فعال تلگرام:</strong> ${s.activeTelegramRecipients} نفر (از جمله دکتر ذوقی و پارسا رادان‌فر)</div>
    <div>💬 <strong>ربات بله:</strong> ${s.baleConfigured ? `تنظیم‌شده (${s.activeBaleRecipients} گیرنده)` : "اختیاری — ثبت نشده"}</div>
    <div>⚡ <strong>امکانات فعال ربات:</strong> ارسال فوری فرم، دکمه‌های تغییر وضعیت در تلگرام، دستورات <code>/start</code> و <code>/stats</code></div>
  `;

  const recentTbody = document.getElementById("recent-leads-tbody");
  const recent = state.leads.slice(0, 6);
  if (!recent.length) {
    recentTbody.innerHTML = `<tr><td colspan="6" style="text-align:center;color:var(--text-muted);">هنوز درخواستی ثبت نشده است.</td></tr>`;
    return;
  }
  recentTbody.innerHTML = recent
    .map(
      (l) => `
      <tr data-open-lead="${esc(l.referenceId)}">
        <td><code>${esc(l.referenceId)}</code></td>
        <td><strong>${esc(l.fullName)}</strong></td>
        <td style="direction:ltr;text-align:right;">${esc(l.phone)}</td>
        <td>${esc(l.serviceTitle)}</td>
        <td><span class="st-badge st-${esc(l.status)}">${esc(STATUS_LABELS[l.status] || l.status)}</span></td>
        <td>${esc(l.timestamp)}</td>
      </tr>
    `
    )
    .join("");
  recentTbody.querySelectorAll("[data-open-lead]").forEach((row) => {
    row.addEventListener("click", () => openLeadDetail(row.dataset.openLead));
  });
}

// ============================================================================
// Tab 2: Leads CRM
// ============================================================================
function renderLeadsTable() {
  const q = (document.getElementById("leads-search")?.value || "").trim().toLowerCase();
  const srv = document.getElementById("leads-service-filter")?.value || "all";
  const st = document.getElementById("leads-status-filter")?.value || "all";

  const filtered = state.leads.filter((l) => {
    const matchSrv = srv === "all" || l.serviceId === srv;
    const matchSt = st === "all" || l.status === st;
    const matchQ =
      !q ||
      (l.fullName || "").toLowerCase().includes(q) ||
      (l.phone || "").toLowerCase().includes(q) ||
      (l.referenceId || "").toLowerCase().includes(q);
    return matchSrv && matchSt && matchQ;
  });

  const tbody = document.getElementById("all-leads-tbody");
  if (!filtered.length) {
    tbody.innerHTML = `<tr><td colspan="8" style="text-align:center;color:var(--text-muted);padding:24px;">موردی با این فیلتر یافت نشد.</td></tr>`;
    return;
  }

  tbody.innerHTML = filtered
    .map(
      (l) => `
      <tr data-open-lead="${esc(l.referenceId)}">
        <td><code>${esc(l.referenceId)}</code></td>
        <td><strong>${esc(l.fullName)}</strong></td>
        <td style="direction:ltr;text-align:right;">${esc(l.phone)}</td>
        <td>${esc(l.serviceTitle)}</td>
        <td><span class="st-badge st-${esc(l.status)}">${esc(STATUS_LABELS[l.status] || l.status)}</span></td>
        <td>${esc(l.claimedBy || "—")}</td>
        <td>${esc(l.timestamp)}</td>
        <td><button type="button" class="admin-ghost-btn" data-open-lead="${esc(l.referenceId)}">جزئیات</button></td>
      </tr>
    `
    )
    .join("");

  tbody.querySelectorAll("tr[data-open-lead]").forEach((row) => {
    row.addEventListener("click", () => openLeadDetail(row.dataset.openLead));
  });
}

function openLeadDetail(refId) {
  const lead = state.leads.find((l) => l.referenceId === refId || l.id === refId);
  if (!lead) return;

  const service = state.services.find((s) => s.id === lead.serviceId);
  const answerRows = Object.entries(lead.answers || {})
    .map(([k, v]) => {
      const qDef = service?.questions?.find((q) => q.name === k);
      const label = qDef?.label || (k === "subject" ? "موضوع پیام" : k);
      const valStr = Array.isArray(v) ? v.join("، ") : String(v || "—");
      return `<div class="detail-kv"><small>${esc(label)}</small><strong>${esc(valStr)}</strong></div>`;
    })
    .join("");

  const statusOptions = Object.entries(STATUS_LABELS)
    .map(([k, label]) => `<option value="${k}" ${lead.status === k ? "selected" : ""}>${label}</option>`)
    .join("");

  openModal(`
    <div class="overlay-panel" role="document">
      <div class="overlay-header">
        <div class="overlay-title-group">
          <div>
            <div class="overlay-kicker">${esc(lead.serviceTitle)} • کد ${esc(lead.referenceId)}</div>
            <h2 class="overlay-title">${esc(lead.fullName)}</h2>
          </div>
        </div>
        <button type="button" class="overlay-close" data-close-modal aria-label="بستن">✕</button>
      </div>
      <div class="overlay-body">
        <div class="detail-kv-grid">
          <div class="detail-kv"><small>شماره تماس</small><strong><a href="tel:${esc(lead.phone)}" style="color:var(--accent-gold-light);direction:ltr;display:inline-block;">${esc(lead.phone)}</a></strong></div>
          <div class="detail-kv"><small>زمان ثبت</small><strong>${esc(lead.timestamp)}</strong></div>
          <div class="detail-kv"><small>وضعیت ارسال تلگرام / بله</small><strong>تلگرام: ${esc(lead.delivery?.telegram || "—")} | بله: ${esc(lead.delivery?.bale || "—")}</strong></div>
          <div class="detail-kv"><small>مسئول پیگیری</small><strong>${esc(lead.claimedBy || "ثبت نشده")}</strong></div>
        </div>

        <h4 style="color:var(--accent-gold-light);margin:6px 0 10px;">پاسخ‌های تخصصی فرم</h4>
        <div class="detail-kv-grid">${answerRows || '<div class="detail-kv">پاسخی ثبت نشده</div>'}</div>

        <div class="detail-kv" style="margin-bottom:14px;">
          <small>توضیحات متقاضی</small>
          <strong>${esc(lead.notes || "—")}</strong>
        </div>

        <div class="admin-form-stack">
          <div class="field-grid-2">
            <div class="field-group">
              <label class="field-label" for="dl-status">وضعیت پرونده</label>
              <select id="dl-status" class="select-input">${statusOptions}</select>
            </div>
            <div class="field-group">
              <label class="field-label" for="dl-claimed">مسئول پیگیری</label>
              <input id="dl-claimed" type="text" class="text-input" value="${esc(lead.claimedBy || "")}" placeholder="نام کارشناس..." />
            </div>
          </div>
          <div class="field-group">
            <label class="field-label" for="dl-note">یادداشت داخلی کارشناس</label>
            <textarea id="dl-note" class="text-area" placeholder="نتیجه تماس یا پیگیری...">${esc(lead.adminNote || "")}</textarea>
          </div>
        </div>
      </div>
      <div class="overlay-footer" style="flex-wrap:wrap;">
        <div style="display:flex;gap:8px;">
          <button type="button" id="dl-resend" class="admin-ghost-btn">ارسال مجدد به ربات</button>
          <button type="button" id="dl-delete" class="danger-btn-sm">حذف</button>
        </div>
        <button type="button" id="dl-save" class="gold-btn-sm">ذخیره تغییرات</button>
      </div>
    </div>
  `);

  document.getElementById("dl-save").addEventListener("click", async () => {
    try {
      await api(`/api/admin/leads/${encodeURIComponent(lead.referenceId)}`, {
        method: "PATCH",
        body: JSON.stringify({
          status: document.getElementById("dl-status").value,
          claimedBy: document.getElementById("dl-claimed").value.trim(),
          adminNote: document.getElementById("dl-note").value.trim(),
        }),
      });
      toast("وضعیت و یادداشت ذخیره شد ✅");
      closeModal();
      await loadAllData();
    } catch (err) {
      toast(err.message, true);
    }
  });

  document.getElementById("dl-resend").addEventListener("click", async () => {
    try {
      const r = await api(`/api/admin/leads/${encodeURIComponent(lead.referenceId)}/resend`, {
        method: "POST",
      });
      toast(`ارسال مجدد انجام شد (تلگرام: ${r.delivery?.telegram || "—"})`);
      await loadAllData();
    } catch (err) {
      toast(err.message, true);
    }
  });

  document.getElementById("dl-delete").addEventListener("click", async () => {
    if (!confirm(`آیا از حذف درخواست ${lead.referenceId} مطمئن هستید؟`)) return;
    try {
      await api(`/api/admin/leads/${encodeURIComponent(lead.referenceId)}`, { method: "DELETE" });
      toast("درخواست حذف شد.");
      closeModal();
      await loadAllData();
    } catch (err) {
      toast(err.message, true);
    }
  });
}

// ============================================================================
// Tab 3: Dynamic Form & 3-Box Builder
// ============================================================================
function renderFormBuilder() {
  const tabsEl = document.getElementById("form-service-tabs");
  const rootEl = document.getElementById("form-builder-root");
  if (!tabsEl || !rootEl || !state.services.length) return;

  if (state.activeServiceIndex >= state.services.length) state.activeServiceIndex = 0;

  tabsEl.innerHTML = state.services
    .map(
      (srv, idx) =>
        `<button type="button" class="service-tab-btn ${idx === state.activeServiceIndex ? "is-active" : ""}" data-srv-idx="${idx}">${esc(srv.positionBadge)} — ${esc(srv.title)}</button>`
    )
    .join("");

  tabsEl.querySelectorAll("[data-srv-idx]").forEach((btn) => {
    btn.addEventListener("click", () => {
      syncCurrentServiceFromDom();
      state.activeServiceIndex = Number(btn.dataset.srvIdx);
      renderFormBuilder();
    });
  });

  const srv = state.services[state.activeServiceIndex];
  const questionsHtml = (srv.questions || [])
    .map(
      (q, qIdx) => `
      <div class="q-editor-card" data-q-idx="${qIdx}">
        <div class="q-editor-head">
          <strong style="color:var(--accent-gold-light);">سؤال ${qIdx + 1}: ${esc(q.label || "سؤال جدید")}</strong>
          <div class="q-editor-actions">
            <button type="button" class="admin-ghost-btn" data-q-up="${qIdx}" ${qIdx === 0 ? "disabled" : ""}>▲</button>
            <button type="button" class="admin-ghost-btn" data-q-down="${qIdx}" ${qIdx === srv.questions.length - 1 ? "disabled" : ""}>▼</button>
            <button type="button" class="danger-btn-sm" data-q-del="${qIdx}">حذف</button>
          </div>
        </div>
        <div class="field-grid-2">
          <div class="field-group">
            <label class="field-label">عنوان سؤال</label>
            <input type="text" class="text-input" data-q-field="label" value="${esc(q.label)}" />
          </div>
          <div class="field-group">
            <label class="field-label">متن راهنمای کوتاه (اختیاری)</label>
            <input type="text" class="text-input" data-q-field="hint" value="${esc(q.hint || "")}" />
          </div>
        </div>
        <div class="field-grid-2">
          <div class="field-group">
            <label class="field-label">نوع انتخاب</label>
            <select class="select-input" data-q-field="type">
              <option value="radio" ${q.type === "radio" ? "selected" : ""}>تک‌انتخابی (Radio)</option>
              <option value="checkbox" ${q.type === "checkbox" ? "selected" : ""}>چندانتخابی (Checkbox)</option>
            </select>
          </div>
          <div class="field-group" style="justify-content:flex-end;">
            <label class="toggle-row" style="padding:10px 0;">
              <input type="checkbox" data-q-field="required" ${q.required ? "checked" : ""} />
              <span>پاسخ به این سؤال اجباری باشد</span>
            </label>
          </div>
        </div>
        <div class="field-group">
          <label class="field-label">گزینه‌ها (هر گزینه در یک خط جدید)</label>
          <textarea class="text-area" style="min-height:95px;" data-q-field="options">${esc((q.options || []).join("\n"))}</textarea>
        </div>
        <div class="field-grid-2">
          <div class="field-group">
            <label class="field-label">گزینه بازکننده فیلد متنی (مثلاً: متأهل دارای فرزند یا سایر)</label>
            <input type="text" class="text-input" data-q-field="otherOption" value="${esc(q.otherOption || "")}" placeholder="در صورت نیاز نام دقیق یکی از گزینه‌ها..." />
          </div>
          <div class="field-group">
            <label class="field-label">برچسب فیلد متنی شرطی</label>
            <input type="text" class="text-input" data-q-field="otherLabel" value="${esc(q.otherLabel || "")}" placeholder="مثلاً: تعداد فرزندان:" />
          </div>
        </div>
        <div class="field-group">
          <label class="field-label">متن راهنمای داخل فیلد شرطی (Placeholder)</label>
          <input type="text" class="text-input" data-q-field="otherPlaceholder" value="${esc(q.otherPlaceholder || "")}" />
        </div>
      </div>
    `
    )
    .join("");

  rootEl.innerHTML = `
    <div class="admin-card">
      <h3 style="margin-top:0;color:var(--accent-gold-light);">مشخصات کارت «${esc(srv.title)}» در صفحه اصلی</h3>
      <div class="admin-form-stack">
        <div class="field-grid-2">
          <div class="field-group">
            <label class="field-label">عنوان باکس</label>
            <input type="text" id="fb-title" class="text-input" value="${esc(srv.title)}" />
          </div>
          <div class="field-group">
            <label class="field-label">برچسب شماره باکس</label>
            <input type="text" id="fb-badge" class="text-input" value="${esc(srv.positionBadge)}" />
          </div>
        </div>
        <div class="field-grid-2">
          <div class="field-group">
            <label class="field-label">زیرعنوان طلایی</label>
            <input type="text" id="fb-subtitle" class="text-input" value="${esc(srv.subtitle)}" />
          </div>
          <div class="field-group">
            <label class="field-label">متن دکمه باکس</label>
            <input type="text" id="fb-cta" class="text-input" value="${esc(srv.ctaLabel)}" />
          </div>
        </div>
        <div class="field-group">
          <label class="field-label">توضیحات داخل باکس</label>
          <textarea id="fb-desc" class="text-area">${esc(srv.description)}</textarea>
        </div>
        <div class="field-group">
          <label class="field-label">بولت‌های کلیدی باکس (هر مورد در یک خط)</label>
          <textarea id="fb-highlights" class="text-area" style="min-height:78px;">${esc((srv.highlights || []).join("\n"))}</textarea>
        </div>
      </div>
    </div>

    <div class="admin-card">
      <div class="card-head-row">
        <h3>سؤالات فرم Overlay «${esc(srv.title)}» (${srv.questions.length} سؤال)</h3>
        <button type="button" id="add-question-btn" class="admin-ghost-btn">+ افزودن سؤال جدید</button>
      </div>
      <div class="builder-stack">${questionsHtml}</div>
    </div>
  `;

  document.getElementById("add-question-btn").addEventListener("click", () => {
    syncCurrentServiceFromDom();
    state.services[state.activeServiceIndex].questions.push({
      name: `custom_${Date.now().toString(36)}`,
      label: "سؤال جدید",
      hint: "",
      type: "radio",
      required: false,
      options: ["گزینه اول", "گزینه دوم"],
    });
    renderFormBuilder();
  });

  rootEl.querySelectorAll("[data-q-up]").forEach((btn) => {
    btn.addEventListener("click", () => {
      syncCurrentServiceFromDom();
      const idx = Number(btn.dataset.qUp);
      const list = state.services[state.activeServiceIndex].questions;
      if (idx > 0) [list[idx - 1], list[idx]] = [list[idx], list[idx - 1]];
      renderFormBuilder();
    });
  });

  rootEl.querySelectorAll("[data-q-down]").forEach((btn) => {
    btn.addEventListener("click", () => {
      syncCurrentServiceFromDom();
      const idx = Number(btn.dataset.qDown);
      const list = state.services[state.activeServiceIndex].questions;
      if (idx < list.length - 1) [list[idx + 1], list[idx]] = [list[idx], list[idx + 1]];
      renderFormBuilder();
    });
  });

  rootEl.querySelectorAll("[data-q-del]").forEach((btn) => {
    btn.addEventListener("click", () => {
      syncCurrentServiceFromDom();
      const idx = Number(btn.dataset.qDel);
      state.services[state.activeServiceIndex].questions.splice(idx, 1);
      renderFormBuilder();
    });
  });
}

function syncCurrentServiceFromDom() {
  const srv = state.services[state.activeServiceIndex];
  if (!srv || !document.getElementById("fb-title")) return;

  srv.title = document.getElementById("fb-title").value.trim() || srv.title;
  srv.positionBadge = document.getElementById("fb-badge").value.trim() || srv.positionBadge;
  srv.subtitle = document.getElementById("fb-subtitle").value.trim();
  srv.ctaLabel = document.getElementById("fb-cta").value.trim() || "تکمیل اطلاعات";
  srv.description = document.getElementById("fb-desc").value.trim();
  srv.highlights = document
    .getElementById("fb-highlights")
    .value.split(/\r?\n/)
    .map((x) => x.trim())
    .filter(Boolean);

  document.querySelectorAll(".q-editor-card[data-q-idx]").forEach((card) => {
    const idx = Number(card.dataset.qIdx);
    const q = srv.questions[idx];
    if (!q) return;
    q.label = card.querySelector('[data-q-field="label"]').value.trim();
    q.hint = card.querySelector('[data-q-field="hint"]').value.trim();
    q.type = card.querySelector('[data-q-field="type"]').value;
    q.required = card.querySelector('[data-q-field="required"]').checked;
    q.options = card
      .querySelector('[data-q-field="options"]')
      .value.split(/\r?\n/)
      .map((x) => x.trim())
      .filter(Boolean);
    const otherOpt = card.querySelector('[data-q-field="otherOption"]').value.trim();
    if (otherOpt) {
      q.otherOption = otherOpt;
      q.otherLabel = card.querySelector('[data-q-field="otherLabel"]').value.trim();
      q.otherPlaceholder = card.querySelector('[data-q-field="otherPlaceholder"]').value.trim();
    } else {
      delete q.otherOption;
      delete q.otherLabel;
      delete q.otherPlaceholder;
    }
  });
}

// ============================================================================
// Tab 4: Blog CMS
// ============================================================================
function renderBlogAdmin() {
  const listEl = document.getElementById("blog-admin-list");
  if (!listEl) return;

  if (!state.articles.length) {
    listEl.innerHTML = `<div class="admin-card" style="grid-column:1/-1;text-align:center;">هنوز مقاله‌ای ثبت نشده است.</div>`;
    return;
  }

  listEl.innerHTML = state.articles
    .map(
      (art, idx) => `
      <div class="admin-card blog-admin-card">
        <div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            <span class="st-badge ${art.published !== false ? "st-done" : "st-archived"}">${art.published !== false ? "منتشرشده" : "پیش‌نویس"}</span>
            <span class="muted-tag">${esc(art.categoryLabel)}</span>
            ${art.featured ? `<span class="st-badge st-in_progress">★ مقاله ویژه</span>` : ""}
          </div>
          <h4>${esc(art.title)}</h4>
          <p>${esc(art.excerpt)}</p>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;border-top:1px solid rgba(212,175,55,0.12);padding-top:10px;">
          <small style="color:var(--text-muted);">${esc(art.date)} • ${esc(art.readTime)}</small>
          <div style="display:flex;gap:8px;">
            <button type="button" class="admin-ghost-btn" data-edit-art="${idx}">ویرایش</button>
            <button type="button" class="danger-btn-sm" data-del-art="${idx}">حذف</button>
          </div>
        </div>
      </div>
    `
    )
    .join("");

  listEl.querySelectorAll("[data-edit-art]").forEach((btn) => {
    btn.addEventListener("click", () => openArticleEditor(Number(btn.dataset.editArt)));
  });

  listEl.querySelectorAll("[data-del-art]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const idx = Number(btn.dataset.delArt);
      if (!confirm("این مقاله حذف شود؟")) return;
      state.articles.splice(idx, 1);
      renderBlogAdmin();
      toast("حذف شد — برای اعمال نهایی روی «ذخیره کل تغییرات وبلاگ» کلیک کنید.");
    });
  });
}

function openArticleEditor(index = -1) {
  const isNew = index === -1;
  const art = isNew
    ? {
        id: `post-${Date.now().toString(36)}`,
        featured: false,
        published: true,
        category: "visa",
        categoryLabel: "ویزا و اقامت",
        title: "",
        excerpt: "",
        date: "دی ۱۴۰۵",
        readTime: "۵ دقیقه مطالعه",
        quote: "",
        serviceCtaLabel: "ارزیابی رایگان پرونده ویزا و اقامت",
        body: [""],
        bulletsHeading: "نکات کلیدی:",
        bullets: [],
      }
    : structuredClone(state.articles[index]);

  openModal(`
    <div class="overlay-panel" role="document">
      <div class="overlay-header">
        <div class="overlay-title-group">
          <div>
            <div class="overlay-kicker">مدیریت محتوای مجله ویزاکام</div>
            <h2 class="overlay-title">${isNew ? "افزودن مقاله جدید" : "ویرایش مقاله"}</h2>
          </div>
        </div>
        <button type="button" class="overlay-close" data-close-modal>✕</button>
      </div>
      <div class="overlay-body">
        <div class="admin-form-stack">
          <div class="field-group">
            <label class="field-label">عنوان مقاله</label>
            <input id="art-title" type="text" class="text-input" value="${esc(art.title)}" />
          </div>
          <div class="field-grid-2">
            <div class="field-group">
              <label class="field-label">دسته‌بندی</label>
              <select id="art-cat" class="select-input">
                <option value="visa" ${art.category === "visa" ? "selected" : ""}>ویزا و اقامت</option>
                <option value="commerce" ${art.category === "commerce" ? "selected" : ""}>بازرگانی و تجارت</option>
                <option value="investment" ${art.category === "investment" ? "selected" : ""}>جذب سرمایه‌گذاری</option>
              </select>
            </div>
            <div class="field-group">
              <label class="field-label">تاریخ و زمان مطالعه</label>
              <div style="display:flex;gap:8px;">
                <input id="art-date" type="text" class="text-input" value="${esc(art.date)}" placeholder="دی ۱۴۰۵" />
                <input id="art-read" type="text" class="text-input" value="${esc(art.readTime)}" placeholder="۵ دقیقه" />
              </div>
            </div>
          </div>
          <div style="display:flex;gap:18px;flex-wrap:wrap;">
            <label class="toggle-row"><input type="checkbox" id="art-pub" ${art.published !== false ? "checked" : ""} /><span>منتشر شده روی سایت</span></label>
            <label class="toggle-row"><input type="checkbox" id="art-feat" ${art.featured ? "checked" : ""} /><span>نمایش به عنوان مقاله ویژه بالای وبلاگ</span></label>
          </div>
          <div class="field-group">
            <label class="field-label">خلاصه مقاله (نمایش در کارت وبلاگ)</label>
            <textarea id="art-excerpt" class="text-area" style="min-height:68px;">${esc(art.excerpt)}</textarea>
          </div>
          <div class="field-group">
            <label class="field-label">متن کامل مقاله (هر پاراگراف در یک خط جدید)</label>
            <textarea id="art-body" class="text-area" style="min-height:130px;">${esc((art.body || []).join("\n"))}</textarea>
          </div>
          <div class="field-group">
            <label class="field-label">تیتر لیست نکات کلیدی</label>
            <input id="art-bhead" type="text" class="text-input" value="${esc(art.bulletsHeading || "")}" />
          </div>
          <div class="field-group">
            <label class="field-label">نکات کلیدی (هر مورد در یک خط)</label>
            <textarea id="art-bullets" class="text-area" style="min-height:80px;">${esc((art.bullets || []).join("\n"))}</textarea>
          </div>
          <div class="field-grid-2">
            <div class="field-group">
              <label class="field-label">نقل‌قول برجسته (برای مقاله ویژه)</label>
              <input id="art-quote" type="text" class="text-input" value="${esc(art.quote || "")}" />
            </div>
            <div class="field-group">
              <label class="field-label">متن دکمه ارزیابی انتهای مقاله</label>
              <input id="art-cta" type="text" class="text-input" value="${esc(art.serviceCtaLabel || "ارزیابی تخصصی")}" />
            </div>
          </div>
        </div>
      </div>
      <div class="overlay-footer">
        <button type="button" class="admin-ghost-btn" data-close-modal>انصراف</button>
        <button type="button" id="art-apply-btn" class="gold-btn-sm">اعمال و انتشار در وبلاگ</button>
      </div>
    </div>
  `);

  document.getElementById("art-apply-btn").addEventListener("click", async () => {
    const title = document.getElementById("art-title").value.trim();
    if (!title) return toast("عنوان مقاله الزامی است.", true);

    const cat = document.getElementById("art-cat").value;
    const catMap = { visa: "ویزا و اقامت", commerce: "بازرگانی و تجارت", investment: "جذب سرمایه‌گذاری" };
    const isFeatured = document.getElementById("art-feat").checked;

    const nextArt = {
      id: art.id,
      featured: isFeatured,
      published: document.getElementById("art-pub").checked,
      category: cat,
      categoryLabel: catMap[cat] || "ویزا و اقامت",
      title,
      excerpt: document.getElementById("art-excerpt").value.trim(),
      date: document.getElementById("art-date").value.trim() || "دی ۱۴۰۵",
      readTime: document.getElementById("art-read").value.trim() || "۵ دقیقه مطالعه",
      quote: document.getElementById("art-quote").value.trim(),
      serviceCtaLabel: document.getElementById("art-cta").value.trim() || "ارزیابی تخصصی",
      body: document.getElementById("art-body").value.split(/\r?\n/).map((x) => x.trim()).filter(Boolean),
      bulletsHeading: document.getElementById("art-bhead").value.trim(),
      bullets: document.getElementById("art-bullets").value.split(/\r?\n/).map((x) => x.trim()).filter(Boolean),
    };

    if (isFeatured) {
      state.articles.forEach((a) => (a.featured = false));
    }
    if (isNew) {
      state.articles.unshift(nextArt);
    } else {
      state.articles[index] = nextArt;
    }

    try {
      await api("/api/admin/blog", {
        method: "PUT",
        body: JSON.stringify({ articles: state.articles }),
      });
      toast("مقاله با موفقیت ذخیره و روی /blog منتشر شد ✅");
      closeModal();
      await loadAllData();
    } catch (err) {
      toast(err.message, true);
    }
  });
}

// ============================================================================
// Tab 5: Telegram & Bale Bot Control Center
// ============================================================================
function renderBotCenter() {
  const cfg = state.botConfig;
  const rt = state.botRuntime;
  if (!cfg) return;

  const banner = document.getElementById("bot-runtime-banner");
  banner.innerHTML = `
    <div>
      <strong style="color:var(--accent-gold-light);font-size:1rem;">وضعیت لحظه‌ای موتور ربات ویزاکام</strong>
      <div style="font-size:0.84rem;color:var(--text-secondary);margin-top:4px;">
        ${
          rt?.botInfo?.username
            ? `✅ ربات تلگرام <strong>@${esc(rt.botInfo.username)}</strong> متصل و آماده دریافت دستورات و ارسال آنی درخواست‌ها به مدیران است.`
            : rt?.configured
            ? `⚠️ توکن ثبت شده اما اتصال با خطا مواجه شد: <strong>${esc(rt.lastError || "در حال بررسی...")}</strong>`
            : `ℹ️ برای فعال‌سازی ارسال خودکار به <strong>۳ مدیر ثبت‌شده</strong>، توکن ربات تلگرام (از @BotFather) را پایین وارد کرده و «ذخیره و راه‌اندازی ربات» را بزنید. مدیران باید یک بار ربات را <code>/start</code> کنند.`
        }
      </div>
    </div>
    <span class="status-pill ${rt?.botInfo ? "status-pill--ok" : "status-pill--warn"}">${
      rt?.botInfo ? "متصل (Polling Active)" : "در انتظار توکن"
    }</span>
  `;

  document.getElementById("bot-tg-token").value = cfg.telegramToken || "";
  document.getElementById("bot-tg-polling").checked = cfg.telegramPollingEnabled !== false;
  document.getElementById("bot-bale-token").value = cfg.baleToken || "";
  document.getElementById("bot-welcome").value = cfg.welcomeMessage || "";

  renderRecipientCards("tg-recipients-list", cfg.telegramRecipients || [], "telegram");
  renderRecipientCards("bale-recipients-list", cfg.baleRecipients || [], "bale");
}

function renderRecipientCards(containerId, list, platform) {
  const el = document.getElementById(containerId);
  if (!el) return;

  if (!list.length) {
    el.innerHTML = `<div style="color:var(--text-muted);font-size:0.84rem;">گیرنده‌ای ثبت نشده است. از فرم بالا اضافه کنید.</div>`;
    return;
  }

  el.innerHTML = list
    .map(
      (r, idx) => `
      <div class="recipient-card">
        <div class="recipient-head">
          <div>
            <div class="recipient-name">${esc(r.name)}</div>
            <div class="recipient-meta">ID: ${esc(r.chatId)} ${r.username ? `• ${esc(r.username)}` : ""}</div>
          </div>
          <div style="display:flex;gap:8px;align-items:center;">
            <label class="toggle-row" style="font-size:0.78rem;">
              <input type="checkbox" data-rec-active="${platform}:${idx}" ${r.active ? "checked" : ""} />
              <span>فعال</span>
            </label>
            <button type="button" class="danger-btn-sm" data-rec-del="${platform}:${idx}">حذف</button>
          </div>
        </div>
        <div class="recipient-services">
          ${Object.entries(SERVICE_LABELS)
            .map(
              ([srvKey, srvLabel]) => `
              <label>
                <input type="checkbox" data-rec-srv="${platform}:${idx}:${srvKey}" ${
                  !r.services || r.services.includes(srvKey) ? "checked" : ""
                } />
                <span>${srvLabel}</span>
              </label>
            `
            )
            .join("")}
        </div>
      </div>
    `
    )
    .join("");

  el.querySelectorAll("[data-rec-active]").forEach((cb) => {
    cb.addEventListener("change", () => {
      const [plat, idxStr] = cb.dataset.recActive.split(":");
      const arr = plat === "telegram" ? state.botConfig.telegramRecipients : state.botConfig.baleRecipients;
      arr[Number(idxStr)].active = cb.checked;
    });
  });

  el.querySelectorAll("[data-rec-srv]").forEach((cb) => {
    cb.addEventListener("change", () => {
      const [plat, idxStr, srvKey] = cb.dataset.recSrv.split(":");
      const arr = plat === "telegram" ? state.botConfig.telegramRecipients : state.botConfig.baleRecipients;
      const item = arr[Number(idxStr)];
      const set = new Set(item.services || Object.keys(SERVICE_LABELS));
      if (cb.checked) set.add(srvKey);
      else set.delete(srvKey);
      item.services = Array.from(set);
    });
  });

  el.querySelectorAll("[data-rec-del]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const [plat, idxStr] = btn.dataset.recDel.split(":");
      const arr = plat === "telegram" ? state.botConfig.telegramRecipients : state.botConfig.baleRecipients;
      arr.splice(Number(idxStr), 1);
      renderBotCenter();
    });
  });
}

// ============================================================================
// Bootstrap & Event Wiring
// ============================================================================
document.addEventListener("DOMContentLoaded", async () => {
  // Login Form
  document.getElementById("admin-login-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const errEl = document.getElementById("login-error");
    errEl.className = "form-alert";
    const username = document.getElementById("login-user").value.trim();
    const password = document.getElementById("login-pass").value;

    try {
      const res = await api("/api/admin/login", {
        method: "POST",
        body: JSON.stringify({ username, password }),
      });
      showDashboard(res.username);
      await loadAllData();
      toast("ورود موفق به پنل مدیریت ویزاکام ✅");
    } catch (err) {
      errEl.className = "form-alert is-error";
      errEl.textContent = err.message;
    }
  });

  // Logout
  document.getElementById("logout-btn").addEventListener("click", async () => {
    await api("/api/admin/logout", { method: "POST" }).catch(() => {});
    showLogin();
    toast("از پنل مدیریت خارج شدید.");
  });

  // Sidebar Navigation
  document.getElementById("sidebar-nav").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-tab]");
    if (btn) switchTab(btn.dataset.tab);
  });

  document.querySelectorAll("[data-jump-tab]").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.jumpTab));
  });

  document.getElementById("sidebar-toggle").addEventListener("click", () => {
    document.getElementById("admin-sidebar").classList.toggle("is-open");
    document.getElementById("sidebar-scrim").classList.toggle("is-open");
  });
  document.getElementById("sidebar-scrim").addEventListener("click", closeMobileSidebar);

  document.getElementById("refresh-btn").addEventListener("click", async () => {
    await loadAllData();
    toast("اطلاعات بروزرسانی شد.");
  });

  // Leads filters
  ["leads-search", "leads-service-filter", "leads-status-filter"].forEach((id) => {
    document.getElementById(id)?.addEventListener("input", renderLeadsTable);
    document.getElementById(id)?.addEventListener("change", renderLeadsTable);
  });

  // Save Services / Form Builder
  document.getElementById("save-services-btn").addEventListener("click", async () => {
    syncCurrentServiceFromDom();
    try {
      await api("/api/admin/services", {
        method: "PUT",
        body: JSON.stringify({ services: state.services }),
      });
      toast("فرم‌ها و باکس‌های صفحه اصلی ذخیره و منتشر شدند ✅");
      await loadAllData();
    } catch (err) {
      toast(err.message, true);
    }
  });

  // Blog Actions
  document.getElementById("add-article-btn").addEventListener("click", () => openArticleEditor(-1));
  document.getElementById("save-blog-btn").addEventListener("click", async () => {
    try {
      await api("/api/admin/blog", {
        method: "PUT",
        body: JSON.stringify({ articles: state.articles }),
      });
      toast("تغییرات وبلاگ ذخیره و منتشر شد ✅");
      await loadAllData();
    } catch (err) {
      toast(err.message, true);
    }
  });

  // Toggle secret visibility
  document.querySelectorAll("[data-toggle-pass]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const inp = document.getElementById(btn.dataset.togglePass);
      if (!inp) return;
      const showing = inp.type === "text";
      inp.type = showing ? "password" : "text";
      btn.textContent = showing ? "نمایش" : "مخفی";
    });
  });

  // Add recipient
  document.getElementById("add-recipient-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const plat = document.getElementById("rec-platform").value;
    const name = document.getElementById("rec-name").value.trim();
    const username = document.getElementById("rec-username").value.trim();
    const chatId = document.getElementById("rec-chatid").value.trim();
    if (!name || !chatId) return;

    const entry = {
      id: `rec-${Date.now().toString(36)}`,
      name,
      username,
      chatId,
      active: true,
      isAdmin: true,
      services: ["visa", "commerce", "investment", "contact"],
    };
    if (plat === "telegram") state.botConfig.telegramRecipients.push(entry);
    else state.botConfig.baleRecipients.push(entry);

    e.target.reset();
    renderBotCenter();
    toast("گیرنده اضافه شد — برای اعمال نهایی روی «ذخیره و راه‌اندازی ربات» کلیک کنید.");
  });

  // Save Bot Config
  document.getElementById("save-bot-btn").addEventListener("click", async () => {
    try {
      const payload = {
        ...state.botConfig,
        telegramToken: document.getElementById("bot-tg-token").value.trim(),
        telegramPollingEnabled: document.getElementById("bot-tg-polling").checked,
        baleToken: document.getElementById("bot-bale-token").value.trim(),
        welcomeMessage: document.getElementById("bot-welcome").value.trim(),
      };
      await api("/api/admin/bot", { method: "PUT", body: JSON.stringify(payload) });
      toast("تنظیمات ربات ذخیره و موتور ربات ری‌استارت شد ✅");
      await loadAllData();
    } catch (err) {
      toast(err.message, true);
    }
  });

  // Test Bot Connection
  document.getElementById("test-bot-btn").addEventListener("click", async () => {
    const outEl = document.getElementById("bot-test-output");
    outEl.classList.remove("is-hidden");
    outEl.textContent = "در حال تست اتصال به سرور تلگرام و بله و ارسال پیام آزمایشی...";
    try {
      const { result } = await api("/api/admin/bot/test", { method: "POST" });
      const lines = [];
      if (result.telegram.configured) {
        if (result.telegram.error) {
          lines.push(`❌ خطای تلگرام: ${result.telegram.error}`);
        } else {
          lines.push(`✅ ربات تلگرام متصل: @${result.telegram.botInfo.username}`);
          for (const r of result.telegram.recipients) {
            lines.push(`   ${r.ok ? "✅" : "❌"} ${r.name} (${r.chatId})${r.error ? ` — ${r.error}` : ""}`);
          }
        }
      } else {
        lines.push("ℹ️ توکن تلگرام هنوز ثبت نشده است.");
      }

      if (result.bale.configured) {
        lines.push("💬 نتایج بله:");
        for (const r of result.bale.recipients) {
          lines.push(`   ${r.ok ? "✅" : "❌"} ${r.name} (${r.chatId})${r.error ? ` — ${r.error}` : ""}`);
        }
      }
      outEl.textContent = lines.join("\n");
    } catch (err) {
      outEl.textContent = `❌ خطا: ${err.message}`;
    }
  });

  // Security Form
  document.getElementById("security-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      const res = await api("/api/admin/security", {
        method: "PUT",
        body: JSON.stringify({
          username: document.getElementById("sec-user").value.trim(),
          currentPassword: document.getElementById("sec-curr").value,
          newPassword: document.getElementById("sec-new").value,
        }),
      });
      document.getElementById("sec-curr").value = "";
      document.getElementById("sec-new").value = "";
      showDashboard(res.username);
      toast("اطلاعات امنیتی با موفقیت بروزرسانی شد ✅");
    } catch (err) {
      toast(err.message, true);
    }
  });

  // Escape closes modal
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeModal();
  });

  // Initial session check
  try {
    const me = await api("/api/admin/me");
    if (me.authenticated) {
      showDashboard(me.username);
      await loadAllData();
    } else {
      showLogin();
    }
  } catch {
    showLogin();
  }
});
