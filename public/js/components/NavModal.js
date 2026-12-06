import { ICONS } from "../data.js";

/**
 * کامپوننت لایه هم‌پوشان بخش‌های ناوبری هدر و فوتر
 * (وبلاگ، درباره ما، تماس با ما، حساب کاربری) — یکپارچه با معماری تک‌صفحه‌ای ویزاکام
 */

const NAV_PAGES = {
  blog: {
    kicker: "مجله تخصصی ویزاکام",
    title: "وبلاگ و تحلیل‌های بین‌المللی",
    icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/><path d="M8 7h8"/><path d="M8 11h6"/></svg>`,
    bodyHtml: `
      <div class="nav-cards-grid">
        <article class="nav-article-card">
          <span class="nav-article-tag">ویزا و اقامت</span>
          <h4>راهنمای جامع اقامت خودحمایتی اروپا در سال ۲۰۲۶</h4>
          <p>بررسی دقیق حداقل تمکن مالی، مدارک مورد نیاز سفارت‌ها و مقایسه شرایط اقامت در اسپانیا، فرانسه و اتریش.</p>
          <span class="nav-article-meta">زمان مطالعه: ۵ دقیقه</span>
        </article>
        <article class="nav-article-card">
          <span class="nav-article-tag">بازرگانی و تجارت</span>
          <h4>نکات کلیدی اعتبارسنجی تأمین‌کنندگان در چین و امارات</h4>
          <p>چگونه ریسک حواله‌های تجاری و کیفیت محموله را پیش از بارگیری با بازرسی و قراردادهای امن به صفر برسانیم؟</p>
          <span class="nav-article-meta">زمان مطالعه: ۴ دقیقه</span>
        </article>
        <article class="nav-article-card">
          <span class="nav-article-tag">جذب سرمایه‌گذاری</span>
          <h4>ساختاردهی حرفه‌ای طرح توجیهی برای جذب سرمایه ارزی</h4>
          <p>معیارهایی که سرمایه‌گذاران بین‌المللی پیش از مشارکت در پروژه‌های تولیدی، دانش‌بنیان و ملکی بررسی می‌کنند.</p>
          <span class="nav-article-meta">زمان مطالعه: ۶ دقیقه</span>
        </article>
      </div>
    `,
  },
  about: {
    kicker: "هویت و پیشینه برند",
    title: "درباره مجموعه ویزاکام (از ۲۰۱۲)",
    icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>`,
    bodyHtml: `
      <div class="nav-rich-block">
        <p>مجموعه بین‌المللی <strong>ویزاکام (VisaCam)</strong> از سال <strong>۲۰۱۲</strong> با شعار <em>«آینده‌ای بکام با ویزاکام»</em> فعالیت خود را در سه محور استراتژیک <strong>ویزا و اقامت</strong>، <strong>بازرگانی و تجارت فرامرزی</strong> و <strong>جذب سرمایه‌گذاری داخلی و خارجی</strong> آغاز کرده است.</p>
        <div class="nav-stats-row">
          <div class="nav-stat-box"><strong>+۱۲ سال</strong><span>سابقه فعالیت تخصصی</span></div>
          <div class="nav-stat-box"><strong>۳ دپارتمان</strong><span>مهاجرت، بازرگانی و سرمایه</span></div>
          <div class="nav-stat-box"><strong>پاسخگویی سریع</strong><span>اتصال آنی به کارشناسان</span></div>
        </div>
        <p>رویکرد ما شفافیت حقوقی، ارزیابی دقیق پیش از اقدام و همراهی گام‌به‌گام با متقاضیان، بازرگانان و سرمایه‌گذاران تا دستیابی به نتیجه قطعی است.</p>
      </div>
    `,
  },
  contact: {
    kicker: "راه‌های ارتباطی مستقیم",
    title: "تماس با کارشناسان ویزاکام",
    icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/></svg>`,
    bodyHtml: `
      <div class="nav-rich-block">
        <p>سریع‌ترین مسیر دریافت مشاوره اختصاصی، انتخاب یکی از سه باکس خدمات در صفحه اصلی و ثبت اطلاعات در فرم ارزیابی است تا پرونده شما بلافاصله در <strong>تلگرام و بله</strong> به کارشناس مربوطه ارجاع شود.</p>
        <div class="nav-contact-list">
          <div class="nav-contact-item">
            <span class="nav-contact-label">کانال‌های ارتباطی آنلاین</span>
            <strong>ربات رسمی تلگرام و بله ویزاکام</strong>
          </div>
          <div class="nav-contact-item">
            <span class="nav-contact-label">ساعات پاسخگویی کارشناسان</span>
            <strong>شنبه تا چهارشنبه ۹ تا ۱۸ | پنج‌شنبه ۹ تا ۱۴</strong>
          </div>
          <div class="nav-contact-item">
            <span class="nav-contact-label">حوزه پوشش خدمات</span>
            <strong>ایران، اروپا (شنگن)، کانادا، امارات، ترکیه و بازارهای بین‌المللی</strong>
          </div>
        </div>
      </div>
    `,
  },
  account: {
    kicker: "پنل اختصاصی مشتریان",
    title: "ورود به حساب کاربری ویزاکام",
    icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`,
    bodyHtml: `
      <form class="account-login-form" id="account-login-form" novalidate>
        <p class="account-desc">برای پیگیری وضعیت پرونده مهاجرتی، محموله‌های بازرگانی یا طرح‌های سرمایه‌گذاری، شماره موبایل خود را وارد کنید.</p>
        <div class="field-group">
          <label class="field-label" for="account-phone">شماره موبایل <span class="req-star">*</span></label>
          <input id="account-phone" type="tel" inputmode="tel" class="text-input ltr-input" placeholder="09123456789" maxlength="15" required />
        </div>
        <div class="account-feedback" id="account-feedback" role="status"></div>
        <button type="submit" class="submit-btn" style="width: 100%;">دریافت کد تأیید یک‌بارمصرف</button>
      </form>
    `,
  },
};

export function createNavModal(overlayRoot) {
  function close() {
    overlayRoot.classList.remove("is-open");
    overlayRoot.setAttribute("aria-hidden", "true");
    document.body.classList.remove("overlay-open");
    window.setTimeout(() => {
      if (!overlayRoot.classList.contains("is-open")) {
        overlayRoot.innerHTML = "";
      }
    }, 300);
  }

  function open(pageKey) {
    const page = NAV_PAGES[pageKey];
    if (!page) return;

    overlayRoot.innerHTML = `
      <div class="overlay-panel overlay-panel--compact" role="document">
        <div class="overlay-header">
          <div class="overlay-title-group">
            <div class="overlay-emblem">${page.icon}</div>
            <div>
              <div class="overlay-kicker">${page.kicker}</div>
              <h2 class="overlay-title">${page.title}</h2>
            </div>
          </div>
          <button type="button" class="overlay-close" data-close-nav aria-label="بستن پنجره">
            ${ICONS.close}
          </button>
        </div>
        <div class="overlay-body">
          ${page.bodyHtml}
        </div>
      </div>
    `;

    const closeBtn = overlayRoot.querySelector("[data-close-nav]");
    if (closeBtn) closeBtn.addEventListener("click", close);

    const loginForm = overlayRoot.querySelector("#account-login-form");
    if (loginForm) {
      loginForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const phoneEl = loginForm.querySelector("#account-phone");
        const feedback = loginForm.querySelector("#account-feedback");
        const val = (phoneEl?.value || "").trim();
        if (!/^09\d{9}$/.test(val)) {
          feedback.className = "account-feedback is-error";
          feedback.textContent = "لطفاً شماره موبایل معتبر با فرمت 09123456789 وارد کنید.";
          return;
        }
        feedback.className = "account-feedback is-success";
        feedback.textContent =
          "سرویس پنل مشتریان ویزاکام به زودی به پیامک متصل می‌شود. هم‌اکنون می‌توانید از فرم‌های صفحه اصلی اقدام کنید.";
      });
    }

    requestAnimationFrame(() => {
      overlayRoot.classList.add("is-open");
      overlayRoot.setAttribute("aria-hidden", "false");
      document.body.classList.add("overlay-open");
    });
  }

  return { open, close };
}
