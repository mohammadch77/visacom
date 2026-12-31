import { ICONS } from "./data.js";

const FALLBACK_ARTICLES = [
  {
    id: "startup-visa-2026",
    featured: true,
    category: "visa",
    categoryLabel: "ویزا و اقامت",
    title: "راهنمای جامع ویزای استارتاپ و اقامت خودحمایتی اروپا و کانادا در سال ۲۰۲۶",
    excerpt:
      "مقایسه دقیق شرایط ویزای استارتاپ، اقامت تمکن مالی (خودحمایتی) و گلدن ویزا؛ چه مدارکی شانس تأیید پرونده شما را در سفارت‌ها چند برابر می‌کند؟",
    date: "آذر ۱۴۰۵",
    readTime: "۶ دقیقه مطالعه",
    quote: "انتخاب مسیر اقامتی متناسب با سن، تمکن مالی و ساختار خانواده، مهم‌ترین عامل قبولی سریع پرونده است.",
    serviceCtaLabel: "ارزیابی رایگان پرونده ویزا و اقامت",
    body: [
      "در سال ۲۰۲۶ کشورهای اروپایی (از جمله اسپانیا، فرانسه، پرتغال و هلند) و همچنین کانادا، تمرکز ویژه‌ای بر جذب کارآفرینان، متخصصان و متقاضیان دارای درآمد غیرفعال (تمکن مالی) قرار داده‌اند.",
      "برخلاف تصور رایج، برای اخذ ویزای استارتاپ الزاماً نیازی به داشتن شرکت بزرگ یا سرمایه چند میلیون دلاری نیست؛ بلکه ارائه یک ایده نوآورانه، طرح کسب‌وکار (Business Plan) استاندارد و دریافت نامه حمایتی (Letter of Support) از انکوباتورهای معتبر، هسته اصلی پرونده را تشکیل می‌دهد.",
    ],
    bulletsHeading: "نکات کلیدی پیش از اقدام برای اقامت:",
    bullets: [
      "تطابق دقیق نامه تمکن مالی بانکی با حداقل استاندارد کشور مقصد و تعداد اعضای خانواده (همسر و فرزندان).",
      "شفاف‌سازی وضعیت نظام وظیفه و سابقه سفر جهت جلوگیری از طولانی شدن بررسی امنیتی.",
      "بررسی امکان تبدیل اقامت موقت به اقامت دائم و پاسپورت دوم در بازه ۳ تا ۵ ساله.",
    ],
  },
  {
    id: "digital-nomad-golden-visa",
    featured: false,
    category: "visa",
    categoryLabel: "ویزا و اقامت",
    title: "تفاوت ویزای دیجیتال نومد با اقامت طلایی (Golden Visa)؛ کدام برای شما مناسب‌تر است؟",
    excerpt:
      "اگر درآمد دلاری از دورکاری دارید یا قصد سرمایه‌گذاری ملکی در اروپا و امارات را دارید، مزایا و الزامات مالی هر دو روش را اینجا مقایسه کنید.",
    date: "آذر ۱۴۰۵",
    readTime: "۵ دقیقه مطالعه",
    serviceCtaLabel: "تکمیل فرم ارزیابی ویزا و اقامت",
    body: [
      "ویزای دیجیتال نومد (Digital Nomad) طی دو سال اخیر به یکی از سریع‌ترین مسیرهای اخذ اقامت در اسپانیا، ایتالیا، پرتغال و دبی تبدیل شده است. در این روش، متقاضی با اثبات قرارداد کاری یا درآمد ماهانه ثابت از خارج کشور مقصد می‌تواند اقامت خود و خانواده‌اش را دریافت کند.",
      "در مقابل، اقامت طلایی (Golden Visa) مناسب سرمایه‌گذارانی است که محدودیت حضور فیزیکی در کشور مقصد دارند و می‌خواهند از طریق خرید ملک یا سرمایه‌گذاری در صندوق‌های مجاز، اقامت بلندمدت دریافت کنند.",
    ],
    bulletsHeading: "معیارهای مقایسه دو مسیر:",
    bullets: [
      "میزان سرمایه اولیه: دیجیتال نومد بدون نیاز به خرید ملک، گلدن ویزا نیازمند سرمایه‌گذاری هدفمند.",
      "شرط حضور در کشور مقصد: در بسیاری از برنامه‌های گلدن ویزا شرط حضور سالانه بسیار کوتاه است.",
      "امکان همراهی خانواده: در هر دو مسیر، همسر و فرزندان وابسته در پرونده اصلی قرار می‌گیرند.",
    ],
  },
  {
    id: "sourcing-china-uae",
    featured: false,
    category: "commerce",
    categoryLabel: "بازرگانی و تجارت",
    title: "اصول حرفه‌ای منبع‌یابی (Sourcing) و اعتبارسنجی تأمین‌کنندگان در چین و دبی",
    excerpt:
      "چگونه پیش از پرداخت حواله ارزی یا گشایش اعتبار اسنادی (LC)، اصالت کارخانه، کیفیت کالا و سلامت قرارداد بین‌المللی را تضمین کنیم؟",
    date: "آبان ۱۴۰۵",
    readTime: "۵ دقیقه مطالعه",
    serviceCtaLabel: "ثبت درخواست مشاوره بازرگانی",
    body: [
      "بخش قابل‌توجهی از زیان‌های تجاری در واردات کالا نه در مرحله ترخیص گمرکی، بلکه در مرحله انتخاب نادرست تأمین‌کننده و تنظیم ناقص پیش‌فاکتور (Proforma Invoice) رخ می‌دهد.",
      "در تیم بازرگانی ویزاکام، پیش از هرگونه پرداخت، اعتبار حقوقی تولیدکننده، سوابق صادراتی، نمونه فنی کالا و شرایط دقیق اینکوترمز (FOB / CIF / EXW) به صورت مکتوب بررسی و تایید می‌شود.",
    ],
    bulletsHeading: "چک‌لیست کاهش ریسک خرید خارجی:",
    bullets: [
      "دریافت نمونه کالا (Sample) و انجام بازرسی پیش از حمل (Pre-Shipment Inspection).",
      "تطبیق کد تعرفه گمرکی (HS Code) و مجوزهای ثبت سفارش پیش از خرید قطعی.",
      "استفاده از مسیرهای امن نقل‌وانتقال ارزی و بیمه کامل حمل‌ونقل بین‌المللی.",
    ],
  },
  {
    id: "customs-clearance-guide",
    featured: false,
    category: "commerce",
    categoryLabel: "بازرگانی و تجارت",
    title: "مراحل ثبت سفارش، ترخیص کالا و کاهش هزینه‌های دموراژ در گمرکات کشور",
    excerpt:
      "آشنایی با مدارک ضروری ترخیص، نحوه مدیریت زمان‌بندی حمل دریایی و هوایی و جلوگیری از توقف طولانی محموله در بندر و گمرک.",
    date: "آبان ۱۴۰۵",
    readTime: "۴ دقیقه مطالعه",
    serviceCtaLabel: "استعلام خدمات ترخیص و حمل",
    body: [
      "توقف بی‌برنامه کانتینر در بندر به دلیل نقص اسناد (پکینگ لیست، گواهی مبدأ، بارنامه یا ثبت سفارش ناقص) می‌تواند بخش بزرگی از حاشیه سود یک معامله بازرگانی را از بین ببرد.",
      "برنامه‌ریزی همزمان تیم بازرگانی و ترخیص‌کار پیش از رسیدن کشتی به بندر مقصد، باعث می‌شود فرآیند ارزیابی، اخذ مجوز استاندارد و خروج کالا در حداقل زمان انجام شود.",
    ],
    bulletsHeading: "اسناد کلیدی که باید پیش از ورود کالا آماده باشد:",
    bullets: [
      "ثبت سفارش تاییدشده و تخصیص ارز متناسب با ردیف تعرفه کالا.",
      "بارنامه (Bill of Lading)، فاکتور تجاری (Commercial Invoice) و فهرست عدل‌بندی بدون مغایرت.",
      "گواهی مبدأ (Certificate of Origin) و مجوزهای فنی یا بهداشتی مورد نیاز ردیف کالایی.",
    ],
  },
  {
    id: "investment-pitch-structure",
    featured: false,
    category: "investment",
    categoryLabel: "جذب سرمایه‌گذاری",
    title: "چگونه طرح کسب‌وکار خود را برای جذب سرمایه‌گذار داخلی و خارجی آماده کنیم؟",
    excerpt:
      "سرمایه‌گذاران حرفه‌ای پیش از امضای قرارداد مشارکت به دنبال چه شاخص‌های مالی، ضمانت‌های حقوقی و مدل بازگشت سرمایه هستند؟",
    date: "آبان ۱۴۰۵",
    readTime: "۶ دقیقه مطالعه",
    serviceCtaLabel: "ثبت طرح یا درخواست سرمایه‌گذاری",
    body: [
      "داشتن یک ایده عالی یا خط تولید فعال برای جذب سرمایه کافی نیست؛ سرمایه‌گذار داخلی و خارجی نیازمند یک تصویر شفاف و قابل راستی‌آزمایی از جریان نقدینگی، نقطه سر‌به‌سر، نرخ بازده داخلی (IRR) و ساختار خروج (Exit Strategy) است.",
      "دپارتمان جذب سرمایه ویزاکام با استانداردسازی طرح توجیهی و طراحی ساختار حقوقی مشارکت (سهام‌داری، مشارکت در سود یا تضمین دارایی)، اعتماد دوطرفه میان سرمایه‌پذیر و سرمایه‌گذار را ایجاد می‌کند.",
    ],
    bulletsHeading: "ارکان یک پرونده آماده جذب سرمایه:",
    bullets: [
      "صورت‌های مالی شفاف یا برآورد دقیق هزینه‌های سرمایه‌ای (CAPEX) و عملیاتی (OPEX).",
      "شفافیت کامل در ساختار مالکیت، مجوزها و تضامین قابل ارائه به سرمایه‌گذار.",
      "تنظیم قرارداد مشارکت حقوقی با مکانیزم گزارش‌دهی دوره‌ای و داوری مشخص.",
    ],
  },
  {
    id: "export-oriented-investment",
    featured: false,
    category: "investment",
    categoryLabel: "جذب سرمایه‌گذاری",
    title: "فرصت‌های سرمایه‌گذاری ارزی در پروژه‌های صادرات‌محور و دانش‌بنیان",
    excerpt:
      "چرا پروژه‌های با درآمد ارزی و بازار هدف منطقه‌ای (امارات، عمان، اروپا و CIS) بیشترین جذابیت را برای سرمایه‌گذاران دارند؟",
    date: "مهر ۱۴۰۵",
    readTime: "۴ دقیقه مطالعه",
    serviceCtaLabel: "مشاوره تخصصی سرمایه‌گذاری",
    body: [
      "در شرایط نوسانات ارزی، سرمایه‌گذارانی که در پروژه‌های صادرات‌محور (صنایع غذایی، مصالح، تجهیزات صنعتی یا فناوری اطلاعات) مشارکت می‌کنند، عملاً اصل سرمایه و سود خود را در برابر تورم محافظت می‌نمایند.",
      "پیوند میان دو دپارتمان «بازرگانی بین‌المللی» و «جذب سرمایه‌گذاری» در ویزاکام این مزیت را فراهم می‌کند که بازار فروش صادراتی محصول همزمان با تأمین سرمایه پروژه برنامه‌ریزی شود.",
    ],
    bulletsHeading: "مزایای مشارکت در طرح‌های صادرات‌محور:",
    bullets: [
      "ایجاد جریان درآمدی ارزی پایدار و کاهش ریسک کاهش ارزش پول ملی.",
      "امکان بهره‌گیری از شبکه توزیع و خریداران خارجی در کشورهای همسایه و اروپا.",
      "مقیاس‌پذیری سریع‌تر تولید و افزایش ارزش برند در بازارهای منطقه‌ای.",
    ],
  },
];

let ARTICLES = [];
let activeCategory = "all";
let searchQuery = "";

async function loadLiveArticles() {
  try {
    const res = await fetch("/api/public/blog", { cache: "no-store" });
    if (!res.ok) throw new Error("HTTP " + res.status);
    const data = await res.json();
    if (data.ok && Array.isArray(data.articles)) {
      ARTICLES = data.articles;
      return;
    }
  } catch {
    // keep fallback
  }
  ARTICLES = FALLBACK_ARTICLES;
}

function escapeHtml(str = "") {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function openArticleReader(article) {
  const overlayRoot = document.getElementById("overlay-root");
  if (!overlayRoot) return;

  const paragraphsHtml = article.body.map((p) => `<p>${escapeHtml(p)}</p>`).join("");
  const bulletsHtml = article.bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join("");

  overlayRoot.innerHTML = `
    <div class="overlay-panel" role="document">
      <div class="overlay-header">
        <div class="overlay-title-group">
          <div class="overlay-emblem">${ICONS[article.category]}</div>
          <div>
            <div class="overlay-kicker">${escapeHtml(article.categoryLabel)} • ${escapeHtml(article.date)} • ${escapeHtml(article.readTime)}</div>
            <h2 class="overlay-title">${escapeHtml(article.title)}</h2>
          </div>
        </div>
        <button type="button" class="overlay-close" data-close-article aria-label="بستن مقاله">
          ${ICONS.close}
        </button>
      </div>
      <div class="overlay-body">
        <article class="article-reader">
          ${paragraphsHtml}
          <h4>${escapeHtml(article.bulletsHeading)}</h4>
          <ul>${bulletsHtml}</ul>
          <div class="article-cta-box">
            <strong>نیاز به بررسی اختصاصی شرایط خود دارید؟</strong>
            <a href="/?service=${article.category}" class="gold-link-btn">${escapeHtml(article.serviceCtaLabel)}</a>
          </div>
        </article>
      </div>
    </div>
  `;

  function close() {
    overlayRoot.classList.remove("is-open");
    overlayRoot.setAttribute("aria-hidden", "true");
    document.body.classList.remove("overlay-open");
    window.setTimeout(() => {
      if (!overlayRoot.classList.contains("is-open")) overlayRoot.innerHTML = "";
    }, 300);
  }

  overlayRoot.querySelector("[data-close-article]")?.addEventListener("click", close);
  overlayRoot.onclick = (e) => {
    if (e.target === overlayRoot) close();
  };

  requestAnimationFrame(() => {
    overlayRoot.classList.add("is-open");
    overlayRoot.setAttribute("aria-hidden", "false");
    document.body.classList.add("overlay-open");
  });
}

function renderBlog() {
  const featuredEl = document.getElementById("blog-featured");
  const gridEl = document.getElementById("blog-grid");
  if (!featuredEl || !gridEl) return;

  const q = searchQuery.trim().toLowerCase();
  const filtered = ARTICLES.filter((art) => {
    const matchCat = activeCategory === "all" || art.category === activeCategory;
    const matchText =
      !q ||
      art.title.toLowerCase().includes(q) ||
      art.excerpt.toLowerCase().includes(q) ||
      art.categoryLabel.toLowerCase().includes(q);
    return matchCat && matchText;
  });

  const featured = ARTICLES.find((a) => a.featured);
  const showFeatured = activeCategory === "all" && !q && featured;

  if (showFeatured) {
    featuredEl.style.display = "grid";
    featuredEl.innerHTML = `
      <div>
        <div class="blog-meta-row">
          <span class="blog-cat-badge">مقاله ویژه • ${escapeHtml(featured.categoryLabel)}</span>
          <span>${escapeHtml(featured.date)}</span>
          <span>•</span>
          <span>${escapeHtml(featured.readTime)}</span>
        </div>
        <h2>${escapeHtml(featured.title)}</h2>
        <p>${escapeHtml(featured.excerpt)}</p>
        <button type="button" class="gold-link-btn" data-read-id="${featured.id}">مطالعه کامل مقاله</button>
      </div>
      <div class="featured-visual">
        <div class="featured-emblem">${ICONS[featured.category]}</div>
        <div class="featured-quote">«${escapeHtml(featured.quote)}»</div>
      </div>
    `;
    featuredEl.querySelector("[data-read-id]")?.addEventListener("click", () => openArticleReader(featured));
  } else {
    featuredEl.style.display = "none";
  }

  const listItems = showFeatured ? filtered.filter((a) => !a.featured) : filtered;

  if (listItems.length === 0) {
    gridEl.innerHTML = `<div class="luxury-card blog-empty">مقاله‌ای مطابق جستجوی شما یافت نشد. عبارت دیگری را امتحان کنید.</div>`;
    return;
  }

  gridEl.innerHTML = listItems
    .map(
      (art) => `
      <article class="luxury-card luxury-card--interactive blog-card" data-card-id="${art.id}" tabindex="0">
        <div>
          <div class="blog-meta-row">
            <span class="blog-cat-badge">${escapeHtml(art.categoryLabel)}</span>
            <span>${escapeHtml(art.date)}</span>
          </div>
          <h3>${escapeHtml(art.title)}</h3>
          <p>${escapeHtml(art.excerpt)}</p>
        </div>
        <div class="blog-card-footer">
          <span style="font-size: 0.78rem; color: var(--text-muted);">${escapeHtml(art.readTime)}</span>
          <button type="button" class="read-more-btn" data-read-id="${art.id}">مطالعه مقاله</button>
        </div>
      </article>
    `
    )
    .join("");

  gridEl.querySelectorAll("[data-card-id]").forEach((card) => {
    const art = ARTICLES.find((a) => a.id === card.dataset.cardId);
    if (!art) return;
    card.addEventListener("click", () => openArticleReader(art));
    card.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openArticleReader(art);
      }
    });
  });
}

document.addEventListener("DOMContentLoaded", async () => {
  const filters = document.getElementById("blog-filters");
  const searchInput = document.getElementById("blog-search");

  await loadLiveArticles();

  filters?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-category]");
    if (!btn) return;
    activeCategory = btn.dataset.category;
    filters.querySelectorAll(".filter-pill").forEach((el) => {
      el.classList.toggle("is-active", el === btn);
    });
    renderBlog();
  });

  searchInput?.addEventListener("input", () => {
    searchQuery = searchInput.value;
    renderBlog();
  });

  document.addEventListener("keydown", (e) => {
    const overlayRoot = document.getElementById("overlay-root");
    if (e.key === "Escape" && overlayRoot?.classList.contains("is-open")) {
      overlayRoot.classList.remove("is-open");
      overlayRoot.setAttribute("aria-hidden", "true");
      document.body.classList.remove("overlay-open");
    }
  });

  renderBlog();
});
