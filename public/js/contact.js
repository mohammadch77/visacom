import { ICONS } from "./data.js";
import { normalizeDigits, isValidPhone, cleanPhone } from "./validation.js";

document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("contact-direct-form");
  const card = document.getElementById("contact-card");
  if (!form || !card) return;

  const phoneInput = form.querySelector("#contact-phone");
  const fullNameInput = form.querySelector("#contact-fullName");
  const notesInput = form.querySelector("#contact-notes");
  const alertEl = form.querySelector("#contact-alert");
  const submitBtn = form.querySelector("#contact-submit-btn");

  phoneInput.addEventListener("input", () => {
    const normalized = normalizeDigits(phoneInput.value);
    if (phoneInput.value !== normalized) phoneInput.value = normalized;
    clearErr("phone");
  });

  fullNameInput.addEventListener("input", () => clearErr("fullName"));
  notesInput.addEventListener("input", () => clearErr("notes"));

  form.addEventListener("change", (e) => {
    if (!e.target.matches('input[name="subject"]')) return;
    form.querySelectorAll('input[name="subject"]').forEach((inp) => {
      inp.closest(".choice-pill")?.classList.toggle("is-selected", inp.checked);
    });
    clearErr("subject");
  });

  function clearErr(name) {
    form.querySelector(`[data-field="${name}"]`)?.classList.remove("has-error");
  }

  function setErr(name, msg) {
    const group = form.querySelector(`[data-field="${name}"]`);
    const errEl = form.querySelector(`[data-error-for="${name}"]`);
    if (group) group.classList.add("has-error");
    if (errEl) errEl.textContent = msg;
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    alertEl.className = "form-alert";
    alertEl.textContent = "";
    form.querySelectorAll(".field-group.has-error").forEach((el) => el.classList.remove("has-error"));

    const fullName = fullNameInput.value.trim();
    const phone = cleanPhone(phoneInput.value);
    const notes = notesInput.value.trim();
    const subject = form.querySelector('input[name="subject"]:checked')?.value || "";
    const website = form.querySelector("#contact_website_hp").value;

    let hasError = false;
    if (fullName.length < 3) {
      setErr("fullName", "لطفاً نام و نام خانوادگی خود را کامل وارد کنید.");
      hasError = true;
    }
    if (!phone || !isValidPhone(phone)) {
      setErr("phone", "شماره تماس معتبر نیست (مثال: 09123456789).");
      hasError = true;
    }
    if (!subject) {
      setErr("subject", "لطفاً موضوع پیام خود را انتخاب کنید.");
      hasError = true;
    }
    if (notes.length < 5) {
      setErr("notes", "لطفاً متن پیام خود را وارد کنید (حداقل ۵ کاراکتر).");
      hasError = true;
    }

    if (hasError) {
      alertEl.className = "form-alert is-error";
      alertEl.textContent = "لطفاً فیلدهای مشخص‌شده را بررسی و تکمیل نمایید.";
      return;
    }

    submitBtn.disabled = true;
    submitBtn.innerHTML = `<span class="spinner" aria-hidden="true"></span><span>در حال ارسال پیام...</span>`;

    try {
      const res = await fetch("/api/submit-lead", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          serviceId: "contact",
          fullName,
          phone,
          notes,
          website,
          answers: { subject },
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "خطایی هنگام ارسال پیام رخ داد.");
      }

      card.innerHTML = `
        <div class="success-view">
          <div class="success-ring">${ICONS.check}</div>
          <h3 class="success-title">پیام شما با موفقیت ارسال شد</h3>
          <p class="success-text">
            سپاس از تماس شما با <strong>ویزاکام</strong>. پیام شما برای کارشناسان بخش مربوطه ثبت شد و در کوتاه‌ترین زمان با شما تماس خواهیم گرفت.
          </p>
          <div class="success-ref">کد پیگیری پیام: <strong>${data.referenceId || "VC-OK"}</strong></div>
          <a href="/" class="gold-link-btn">بازگشت به صفحه اصلی ویزاکام</a>
        </div>
      `;
    } catch (err) {
      alertEl.className = "form-alert is-error";
      alertEl.textContent = err.message || "ارتباط با سرور برقرار نشد.";
      submitBtn.disabled = false;
      submitBtn.innerHTML = `<span>ارسال پیام به ویزاکام</span>`;
    }
  });
});
