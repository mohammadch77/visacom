import { ICONS } from "../data.js";
import { normalizeDigits, validateLeadSubmission } from "../validation.js";

/**
 * کامپوننت لایه هم‌پوشان (Overlay) فرم‌های هوشمند ویزاکام
 * - باز شدن روی همان صفحه با افکت Backdrop Blur & Elastic Pop
 * - ورود پلکانی بخش‌های فرم
 * - تیک فنری چک‌باکس‌ها و گزینه‌های تک‌انتخابی + فیلد شرطی «سایر»
 * - نوار پیشرفت زنده تکمیل فرم
 * - اعتبارسنجی دقیق + فیلد مخفی Honeypot ضداسپم
 * - ارسال به API امن سمت سرور (تلگرام و بله) + نمایش وضعیت موفقیت
 */

export function createServiceOverlay(overlayRoot) {
  let activeService = null;
  let lastFocusedEl = null;

  function close() {
    if (!activeService) return;
    overlayRoot.classList.remove("is-open");
    overlayRoot.setAttribute("aria-hidden", "true");
    document.body.classList.remove("overlay-open");

    const restoreEl = lastFocusedEl;
    activeService = null;
    window.setTimeout(() => {
      if (!activeService) {
        overlayRoot.innerHTML = "";
      }
      if (restoreEl && typeof restoreEl.focus === "function") {
        restoreEl.focus();
      }
    }, 300);
  }

  function handleKeydown(e) {
    if (e.key === "Escape" && activeService) {
      close();
    }
  }

  document.addEventListener("keydown", handleKeydown);
  overlayRoot.addEventListener("click", (e) => {
    if (e.target === overlayRoot) {
      close();
    }
  });

  function renderQuestionHtml(question) {
    const reqMark = question.required
      ? `<span class="req-star" aria-hidden="true">*</span>`
      : "";
    const hintHtml = question.hint
      ? `<span class="field-hint">(${question.hint})</span>`
      : "";

    const choicesHtml = question.options
      .map((opt, idx) => {
        const inputId = `q-${question.name}-${idx}`;
        return `
          <label class="choice-pill" data-type="${question.type}" for="${inputId}">
            <input
              id="${inputId}"
              type="${question.type}"
              name="q_${question.name}"
              value="${escapeAttr(opt)}"
            />
            <span class="choice-indicator">${ICONS.check}</span>
            <span>${escapeHtml(opt)}</span>
          </label>
        `;
      })
      .join("");

    const otherLabelHtml = question.otherLabel
      ? `<label class="conditional-label" for="other-${question.name}">${escapeHtml(question.otherLabel)}</label>`
      : "";

    const otherHtml = question.otherOption
      ? `
        <div class="conditional-input-wrap" data-other-wrap="${question.name}">
          ${otherLabelHtml}
          <input
            id="other-${question.name}"
            type="text"
            class="text-input"
            name="other_${question.name}"
            placeholder="${escapeAttr(question.otherPlaceholder || "توضیح دهید...")}"
            maxlength="160"
          />
        </div>
      `
      : "";

    return `
      <div class="field-group" data-field="${question.name}">
        <span class="field-label">${escapeHtml(question.label)} ${reqMark} ${hintHtml}</span>
        <div class="choice-grid">${choicesHtml}</div>
        ${otherHtml}
        <span class="field-error" data-error-for="${question.name}"></span>
      </div>
    `;
  }

  function open(service) {
    activeService = service;
    lastFocusedEl = document.activeElement;

    const questionsHtml = service.questions.map(renderQuestionHtml).join("");

    overlayRoot.innerHTML = `
      <div class="overlay-panel" role="document">
        <div class="overlay-header">
          <div class="overlay-title-group">
            <div class="overlay-emblem">${ICONS[service.id]}</div>
            <div>
              <div class="overlay-kicker">${escapeHtml(service.overlayKicker)}</div>
              <h2 class="overlay-title">${escapeHtml(service.title)}</h2>
            </div>
          </div>
          <button type="button" class="overlay-close" data-close-overlay aria-label="بستن فرم">
            ${ICONS.close}
          </button>
        </div>

        <div class="overlay-progress-track" aria-hidden="true">
          <div class="overlay-progress-fill" id="overlay-progress"></div>
        </div>

        <div class="overlay-body" id="overlay-body">
          <form class="lead-form" id="visacam-lead-form" novalidate>
            <!-- فیلد مخفی Honeypot ضداسپم -->
            <div class="hp-field" aria-hidden="true">
              <label for="website_hp">Website</label>
              <input type="text" id="website_hp" name="website" tabindex="-1" autocomplete="off" />
            </div>

            <!-- بخش ۱: اطلاعات مشترک تماس -->
            <div class="form-section" style="--stagger: 40ms;">
              <div class="section-heading">
                <h3>اطلاعات تماس متقاضی</h3>
                <span class="section-tag">مشترک در تمام خدمات</span>
              </div>
              <div class="field-grid-2">
                <div class="field-group" data-field="fullName">
                  <label class="field-label" for="input-fullName">
                    نام و نام خانوادگی <span class="req-star">*</span>
                  </label>
                  <input
                    id="input-fullName"
                    name="fullName"
                    type="text"
                    class="text-input"
                    placeholder="مثال: علی رضایی"
                    autocomplete="name"
                    maxlength="100"
                    required
                  />
                  <span class="field-error" data-error-for="fullName"></span>
                </div>

                <div class="field-group" data-field="phone">
                  <label class="field-label" for="input-phone">
                    شماره تلفن تماس <span class="req-star">*</span>
                  </label>
                  <input
                    id="input-phone"
                    name="phone"
                    type="tel"
                    inputmode="tel"
                    class="text-input ltr-input"
                    placeholder="09123456789"
                    autocomplete="tel"
                    maxlength="20"
                    required
                  />
                  <span class="field-error" data-error-for="phone"></span>
                </div>
              </div>
            </div>

            <!-- بخش ۲: سؤالات تخصصی خدمت انتخاب‌شده -->
            <div class="form-section" style="--stagger: 100ms;">
              <div class="section-heading">
                <h3>سؤالات تخصصی ${escapeHtml(service.title)}</h3>
                <span class="section-tag">گزینه‌های مرتبط را انتخاب کنید</span>
              </div>
              ${questionsHtml}
            </div>

            <!-- بخش ۳: توضیحات تکمیلی -->
            <div class="form-section" style="--stagger: 160ms;">
              <div class="section-heading">
                <h3>توضیحات تکمیلی</h3>
                <span class="section-tag">اختیاری — حداکثر ۱۰۰۰ کاراکتر</span>
              </div>
              <div class="field-group" data-field="notes">
                <label class="field-label" for="input-notes">توضیحات اضافه یا زمان مناسب تماس</label>
                <textarea
                  id="input-notes"
                  name="notes"
                  class="text-area"
                  maxlength="1000"
                  placeholder="${escapeAttr(service.notesPlaceholder)}"
                ></textarea>
                <span class="field-error" data-error-for="notes"></span>
              </div>
            </div>

            <div class="form-alert" id="form-alert" role="alert"></div>
          </form>
        </div>

        <div class="overlay-footer" id="overlay-footer">
          <div class="dispatch-note">
            <span class="dispatch-dot" aria-hidden="true"></span>
            <span>ارسال امن و مستقیم به کارشناسان ویزاکام در تلگرام و بله</span>
          </div>
          <button type="submit" form="visacam-lead-form" class="submit-btn" id="submit-btn">
            ${ICONS.send}
            <span>ارسال اطلاعات</span>
          </button>
        </div>
      </div>
    `;

    bindFormEvents(service);

    // فعال‌سازی انیمیشن باز شدن پس از رندر فریم اول
    requestAnimationFrame(() => {
      overlayRoot.classList.add("is-open");
      overlayRoot.setAttribute("aria-hidden", "false");
      document.body.classList.add("overlay-open");
      const firstInput = overlayRoot.querySelector("#input-fullName");
      if (firstInput) firstInput.focus({ preventScroll: true });
    });
  }

  function bindFormEvents(service) {
    const closeBtn = overlayRoot.querySelector("[data-close-overlay]");
    closeBtn.addEventListener("click", close);

    const form = overlayRoot.querySelector("#visacam-lead-form");
    const phoneInput = form.querySelector("#input-phone");
    const progressFill = overlayRoot.querySelector("#overlay-progress");
    const submitBtn = overlayRoot.querySelector("#submit-btn");
    const formAlert = overlayRoot.querySelector("#form-alert");

    // تبدیل آنی اعداد فارسی/عربی شماره تماس به انگلیسی
    phoneInput.addEventListener("input", () => {
      const normalized = normalizeDigits(phoneInput.value);
      if (phoneInput.value !== normalized) {
        phoneInput.value = normalized;
      }
      clearFieldError(form, "phone");
      updateProgress();
    });

    form.querySelector("#input-fullName").addEventListener("input", () => {
      clearFieldError(form, "fullName");
      updateProgress();
    });

    // همگام‌سازی استایل گزینه‌های رادیویی/چک‌باکس و نمایش شرطی فیلد «سایر»
    form.addEventListener("change", (e) => {
      const input = e.target;
      if (!input.matches('input[type="radio"], input[type="checkbox"]')) return;

      const qName = input.name.replace(/^q_/, "");
      const groupInputs = form.querySelectorAll(`input[name="${input.name}"]`);
      groupInputs.forEach((inp) => {
        const pill = inp.closest(".choice-pill");
        if (pill) pill.classList.toggle("is-selected", inp.checked);
      });

      const question = service.questions.find((q) => q.name === qName);
      if (question && question.otherOption) {
        const otherWrap = form.querySelector(`[data-other-wrap="${qName}"]`);
        const isOtherChecked = Array.from(groupInputs).some(
          (inp) => inp.checked && inp.value === question.otherOption
        );
        if (otherWrap) {
          otherWrap.classList.toggle("is-visible", isOtherChecked);
          if (isOtherChecked) {
            const otherInput = otherWrap.querySelector("input");
            if (otherInput) otherInput.focus();
          }
        }
      }

      clearFieldError(form, qName);
      updateProgress();
    });

    function collectPayload() {
      const fullName = form.querySelector("#input-fullName").value.trim();
      const phone = form.querySelector("#input-phone").value.trim();
      const notes = form.querySelector("#input-notes").value.trim();
      const website = form.querySelector("#website_hp").value;

      const answers = {};
      for (const q of service.questions) {
        const checked = Array.from(
          form.querySelectorAll(`input[name="q_${q.name}"]:checked`)
        ).map((el) => el.value);

        const otherInput = form.querySelector(`input[name="other_${q.name}"]`);
        const otherText = otherInput ? otherInput.value.trim() : "";

        if (q.type === "checkbox") {
          answers[q.name] = checked.map((val) =>
            q.otherOption && val === q.otherOption && otherText
              ? `${val} (${otherText})`
              : val
          );
        } else {
          const val = checked[0] || "";
          answers[q.name] =
            q.otherOption && val === q.otherOption && otherText
              ? `${val} (${otherText})`
              : val;
        }
      }

      return {
        serviceId: service.id,
        fullName,
        phone,
        notes,
        website,
        answers,
      };
    }

    function updateProgress() {
      const payload = collectPayload();
      const requiredQuestions = service.questions.filter((q) => q.required);
      const totalRequired = 2 + requiredQuestions.length; // نام + شماره + سؤالات اجباری
      let done = 0;

      if (payload.fullName.length >= 3) done += 1;
      if (payload.phone.length >= 10) done += 1;
      for (const q of requiredQuestions) {
        const val = payload.answers[q.name];
        if (q.type === "checkbox" ? Array.isArray(val) && val.length > 0 : Boolean(val)) {
          done += 1;
        }
      }

      const pct = Math.min(100, Math.round((done / totalRequired) * 100));
      progressFill.style.width = `${pct}%`;
    }

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      formAlert.className = "form-alert";
      formAlert.textContent = "";

      const payload = collectPayload();
      const validation = validateLeadSubmission(service, payload);

      // پاکسازی خطاهای قبلی
      form.querySelectorAll(".field-group.has-error").forEach((el) => {
        el.classList.remove("has-error");
      });

      if (!validation.valid) {
        let firstErrorField = null;
        for (const [field, message] of Object.entries(validation.errors)) {
          const group = form.querySelector(`[data-field="${field}"]`);
          const errEl = form.querySelector(`[data-error-for="${field}"]`);
          if (group) {
            group.classList.add("has-error");
            if (!firstErrorField) firstErrorField = group;
          }
          if (errEl) errEl.textContent = message;
        }
        if (firstErrorField) {
          firstErrorField.scrollIntoView({ behavior: "smooth", block: "center" });
        }
        formAlert.className = "form-alert is-error";
        formAlert.textContent = "لطفاً فیلدهای اجباری مشخص‌شده را بررسی و تکمیل نمایید.";
        return;
      }

      // حالت لودینگ
      submitBtn.disabled = true;
      submitBtn.innerHTML = `<span class="spinner" aria-hidden="true"></span><span>در حال ارسال امن...</span>`;

      try {
        const res = await fetch("/api/submit-lead", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });

        const data = await res.json();
        if (!res.ok || !data.ok) {
          throw new Error(data.error || "خطایی هنگام ارسال رخ داد. لطفاً مجدداً تلاش کنید.");
        }

        renderSuccessView(service, data);
      } catch (err) {
        formAlert.className = "form-alert is-error";
        formAlert.textContent = err.message || "ارتباط با سرور برقرار نشد. لطفاً دوباره تلاش کنید.";
        submitBtn.disabled = false;
        submitBtn.innerHTML = `${ICONS.send}<span>ارسال اطلاعات</span>`;
      }
    });

    updateProgress();
  }

  function renderSuccessView(service, result) {
    const bodyEl = overlayRoot.querySelector("#overlay-body");
    const footerEl = overlayRoot.querySelector("#overlay-footer");
    const progressFill = overlayRoot.querySelector("#overlay-progress");
    if (progressFill) progressFill.style.width = "100%";

    const channels = [];
    if (result.delivery?.telegram === "sent") channels.push("ارسال موفق به ربات تلگرام");
    if (result.delivery?.bale === "sent") channels.push("ارسال موفق به ربات بله");
    if (channels.length === 0) {
      channels.push("ثبت امن در صف ارسال تلگرام و بله (حالت آزمایشی بدون توکن)");
    }

    const badgesHtml = channels
      .map((label) => `<span class="delivery-badge">✓ ${escapeHtml(label)}</span>`)
      .join("");

    bodyEl.innerHTML = `
      <div class="success-view">
        <div class="success-ring">${ICONS.check}</div>
        <h3 class="success-title">درخواست شما با موفقیت ثبت شد</h3>
        <p class="success-text">
          اطلاعات ارزیابی بخش <strong>«${escapeHtml(service.title)}»</strong> با موفقیت دریافت شد. کارشناسان تخصصی <strong>ویزاکام</strong> در کوتاه‌ترین زمان با شما تماس خواهند گرفت.
        </p>
        <div class="delivery-badges">${badgesHtml}</div>
        <div class="success-ref">کد پیگیری درخواست: <strong>${escapeHtml(result.referenceId || "VC-OK")}</strong></div>
        <button type="button" class="secondary-btn" data-finish-close>بازگشت به صفحه اصلی ویزاکام</button>
      </div>
    `;

    if (footerEl) footerEl.style.display = "none";

    const finishBtn = bodyEl.querySelector("[data-finish-close]");
    if (finishBtn) finishBtn.addEventListener("click", close);
  }

  function clearFieldError(form, fieldName) {
    const group = form.querySelector(`[data-field="${fieldName}"]`);
    if (group) group.classList.remove("has-error");
  }

  return { open, close };
}

function escapeHtml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function escapeAttr(str) {
  return escapeHtml(str).replaceAll("'", "&#39;");
}
