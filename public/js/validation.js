/**
 * تبدیل خودکار اعداد فارسی و عربی به انگلیسی و اعتبارسنجی فیلدهای فرم
 */

const PERSIAN_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";

export function normalizeDigits(input = "") {
  return String(input)
    .replace(/[۰-۹]/g, (d) => String(PERSIAN_DIGITS.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String(ARABIC_DIGITS.indexOf(d)));
}

export function cleanPhone(raw = "") {
  const normalized = normalizeDigits(raw).trim();
  // حذف فاصله، خط تیره و پرانتز
  return normalized.replace(/[\s\-().]/g, "");
}

export function isValidPhone(raw = "") {
  const phone = cleanPhone(raw);
  // موبایل ایران: 09xxxxxxxxx یا +989xxxxxxxxx یا 00989xxxxxxxxx
  const iranMobile = /^(?:09\d{9}|(?:\+98|0098)9\d{9})$/;
  // تلفن بین‌المللی معتبر: + و ۸ تا ۱۵ رقم
  const intlPhone = /^\+[1-9]\d{7,14}$/;
  // تلفن ثابت ایران (اختیاری برای شرکت‌های بازرگانی): 021xxxxxxxx
  const iranLandline = /^0\d{10}$/;

  return iranMobile.test(phone) || intlPhone.test(phone) || iranLandline.test(phone);
}

export function validateLeadSubmission(service, payload) {
  const errors = {};

  const fullName = String(payload.fullName || "").trim();
  if (fullName.length < 3) {
    errors.fullName = "لطفاً نام و نام خانوادگی خود را کامل وارد کنید (حداقل ۳ کاراکتر).";
  }

  const phone = cleanPhone(payload.phone || "");
  if (!phone || !isValidPhone(phone)) {
    errors.phone = "شماره تماس معتبر نیست (مثال: 09123456789 یا شماره بین‌المللی با +).";
  }

  const notes = String(payload.notes || "").trim();
  if (notes.length > 1000) {
    errors.notes = "متن توضیحات نمی‌تواند بیشتر از ۱۰۰۰ کاراکتر باشد.";
  }

  const answers = payload.answers || {};
  for (const question of service.questions) {
    const val = answers[question.name];
    if (question.required) {
      if (question.type === "checkbox") {
        if (!Array.isArray(val) || val.length === 0) {
          errors[question.name] = `لطفاً حداقل یک گزینه برای «${question.label}» انتخاب کنید.`;
        }
      } else if (!val || String(val).trim().length === 0) {
        errors[question.name] = `لطفاً یکی از گزینه‌های «${question.label}» را انتخاب کنید.`;
      }
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    cleanedPhone: phone,
  };
}
