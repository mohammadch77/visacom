/**
 * رندر سمت سرور (SSR) صفحه اختصاصی هر مقاله وبلاگ (/blog/<slug>)
 * بهینه برای سئوی گوگل (BlogPosting + FAQPage Schema, Canonical, OG Tags)
 * هم‌راستا با دیزاین سیستم سبز زمردی و طلایی ویزاکام
 */

function esc(str = "") {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function sanitizeArticleHtml(html = "") {
  // حذف اسکریپت‌ها و رویدادهای خطرناک در حالی که تگ‌های محتوایی سالم می‌مانند
  return String(html)
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "")
    .replace(/<iframe[\s\S]*?>[\s\S]*?<\/iframe>/gi, "")
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/javascript:/gi, "");
}

function buildContentAndToc(article) {
  let rawHtml = (article.contentHtml || "").trim();
  if (!rawHtml && Array.isArray(article.body) && article.body.length > 0) {
    rawHtml = article.body.map((p) => `<p>${esc(p)}</p>`).join("\n");
  }
  const safeHtml = sanitizeArticleHtml(rawHtml);

  const toc = [];
  let headingCounter = 0;
  const htmlWithIds = safeHtml.replace(/<(h[23])([^>]*)>([\s\S]*?)<\/\1>/gi, (match, tag, attrs, inner) => {
    headingCounter += 1;
    const id = `sec-${headingCounter}`;
    const plainText = inner.replace(/<[^>]+>/g, "").trim();
    if (plainText) {
      toc.push({ id, level: tag.toLowerCase(), text: plainText });
    }
    if (/id\s*=/.test(attrs)) return match;
    return `<${tag} id="${id}"${attrs}>${inner}</${tag}>`;
  });

  return { contentHtml: htmlWithIds, toc };
}

export function renderArticlePage(article, allArticles = []) {
  const slug = encodeURIComponent(article.slug || article.id);
  const canonicalUrl = `https://www.visaleaks.ir/blog/${slug}`;
  const seoTitle = (article.seoTitle || "").trim() || `${article.title} | وبلاگ ویزاکام`;
  const seoDesc = (article.seoDescription || "").trim() || article.excerpt || article.title;
  const ogImage = article.coverImage
    ? article.coverImage.startsWith("http")
      ? article.coverImage
      : `https://www.visaleaks.ir${article.coverImage}`
    : "https://www.visaleaks.ir/images/visacam-logo.jpg";
  const author = (article.author || "").trim() || "تحریریه تخصصی ویزاکام";
  const tags = Array.isArray(article.tags) ? article.tags.filter(Boolean) : [];
  const faqs = Array.isArray(article.faqs) ? article.faqs.filter((f) => f.q && f.a) : [];
  const bullets = Array.isArray(article.bullets) ? article.bullets.filter(Boolean) : [];

  const { contentHtml, toc } = buildContentAndToc(article);

  const related = allArticles
    .filter((a) => a.published !== false && (a.slug || a.id) !== (article.slug || article.id))
    .sort((a, b) => (b.category === article.category ? 1 : 0) - (a.category === article.category ? 1 : 0))
    .slice(0, 3);

  const blogSchema = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: article.title,
    description: seoDesc,
    image: ogImage,
    author: { "@type": "Organization", name: author },
    publisher: {
      "@type": "Organization",
      name: "ویزاکام (VisaCam)",
      logo: { "@type": "ImageObject", url: "https://www.visaleaks.ir/images/visacam-logo.jpg" },
    },
    mainEntityOfPage: { "@type": "WebPage", "@id": canonicalUrl },
    keywords: [article.focusKeyword, ...tags].filter(Boolean).join(", "),
  };

  const faqSchema = faqs.length
    ? {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: faqs.map((f) => ({
          "@type": "Question",
          name: f.q,
          acceptedAnswer: { "@type": "Answer", text: f.a },
        })),
      }
    : null;

  const tocHtml = toc.length
    ? `
      <div class="luxury-card article-toc-card">
        <h3>فهرست مطالب مقاله</h3>
        <ul class="article-toc-list">
          ${toc
            .map(
              (item) =>
                `<li class="toc-${item.level}"><a href="#${item.id}">${esc(item.text)}</a></li>`
            )
            .join("")}
        </ul>
      </div>
    `
    : "";

  const coverHtml = article.coverImage
    ? `
      <figure class="article-cover-frame">
        <img src="${esc(article.coverImage)}" alt="${esc(article.coverAlt || article.title)}" loading="eager" />
      </figure>
    `
    : "";

  const bulletsHtml = bullets.length
    ? `
      <div class="article-takeaways">
        <h3>${esc(article.bulletsHeading || "نکات کلیدی این مقاله:")}</h3>
        <ul>
          ${bullets.map((b) => `<li>${esc(b)}</li>`).join("")}
        </ul>
      </div>
    `
    : "";

  const faqsHtml = faqs.length
    ? `
      <section class="article-faq-section" aria-label="پرسش‌های متداول">
        <h3>پرسش‌های متداول</h3>
        <div class="faq-list">
          ${faqs
            .map(
              (f) => `
              <details class="faq-item">
                <summary>${esc(f.q)}</summary>
                <p>${esc(f.a)}</p>
              </details>
            `
            )
            .join("")}
        </div>
      </section>
    `
    : "";

  const tagsHtml = tags.length
    ? `
      <div class="article-tags-row">
        <span class="tags-label">برچسب‌ها:</span>
        ${tags.map((t) => `<span class="article-tag-pill">#${esc(t)}</span>`).join("")}
      </div>
    `
    : "";

  const relatedHtml = related.length
    ? `
      <section class="related-section" aria-label="مقالات مرتبط">
        <div class="related-head">
          <h2>مقالات مرتبط در مجله ویزاکام</h2>
          <a href="/blog" class="nav-link-btn">مشاهده همه مقالات</a>
        </div>
        <div class="blog-grid">
          ${related
            .map((rel) => {
              const relSlug = encodeURIComponent(rel.slug || rel.id);
              const thumb = rel.coverImage
                ? `<div class="blog-card-thumb"><img src="${esc(rel.coverImage)}" alt="${esc(rel.coverAlt || rel.title)}" loading="lazy" /></div>`
                : "";
              return `
                <a href="/blog/${relSlug}" class="luxury-card luxury-card--interactive blog-card blog-card--link">
                  <div>
                    ${thumb}
                    <div class="blog-meta-row">
                      <span class="blog-cat-badge">${esc(rel.categoryLabel)}</span>
                      <span>${esc(rel.date)}</span>
                    </div>
                    <h3>${esc(rel.title)}</h3>
                    <p>${esc(rel.excerpt)}</p>
                  </div>
                  <div class="blog-card-footer">
                    <span style="font-size:0.78rem;color:var(--text-muted);">${esc(rel.readTime)}</span>
                    <span class="read-more-btn">مطالعه مقاله</span>
                  </div>
                </a>
              `;
            })
            .join("")}
        </div>
      </section>
    `
    : "";

  const shareText = encodeURIComponent(article.title);
  const shareUrl = encodeURIComponent(canonicalUrl);

  return `<!DOCTYPE html>
<html lang="fa" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${esc(seoTitle)}</title>
  <meta name="description" content="${esc(seoDesc)}" />
  ${
    article.focusKeyword || tags.length
      ? `<meta name="keywords" content="${esc([article.focusKeyword, ...tags].filter(Boolean).join(", "))}" />`
      : ""
  }
  <link rel="canonical" href="${esc(canonicalUrl)}" />
  <meta property="og:type" content="article" />
  <meta property="og:title" content="${esc(seoTitle)}" />
  <meta property="og:description" content="${esc(seoDesc)}" />
  <meta property="og:url" content="${esc(canonicalUrl)}" />
  <meta property="og:image" content="${esc(ogImage)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${esc(seoTitle)}" />
  <meta name="twitter:description" content="${esc(seoDesc)}" />
  <meta name="twitter:image" content="${esc(ogImage)}" />
  <meta name="theme-color" content="#05140C" />
  <link rel="icon" type="image/jpeg" href="/images/visacam-logo.jpg" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Vazirmatn:wght@300;400;500;600;700;800;900&display=swap" rel="stylesheet" media="print" onload="this.media='all'" />
  <noscript><link href="https://fonts.googleapis.com/css2?family=Vazirmatn:wght@300;400;500;600;700;800;900&display=swap" rel="stylesheet" /></noscript>
  <link rel="stylesheet" href="/css/styles.css" />
  <link rel="stylesheet" href="/css/subpages.css" />
  <script type="application/ld+json">${JSON.stringify(blogSchema)}</script>
  ${faqSchema ? `<script type="application/ld+json">${JSON.stringify(faqSchema)}</script>` : ""}
</head>
<body>
  <div class="ambient-stage" aria-hidden="true">
    <div class="ambient-orb ambient-orb--top"></div>
    <div class="ambient-orb ambient-orb--right"></div>
    <div class="ambient-orb ambient-orb--left"></div>
    <div class="ambient-grid"></div>
  </div>

  <nav class="top-navbar" aria-label="منوی اصلی ویزاکام">
    <div class="top-navbar-inner">
      <a href="/" class="nav-brand-link" aria-label="صفحه اصلی ویزاکام">
        <span class="nav-logo-frame">
          <img src="/images/visacam-logo.jpg" alt="لوگوی ویزاکام" width="42" height="42" />
        </span>
        <span class="nav-brand-text">
          <strong>ویزاکام</strong>
          <small>آینده‌ای بکام با ویزاکام</small>
        </span>
      </a>
      <div class="nav-actions">
        <ul class="nav-links" role="menubar">
          <li role="none"><a href="/blog" class="nav-link-btn is-active" aria-current="page" role="menuitem">وبلاگ</a></li>
          <li role="none"><a href="/about" class="nav-link-btn" role="menuitem">درباره ما</a></li>
          <li role="none"><a href="/contact" class="nav-link-btn" role="menuitem">تماس با ما</a></li>
        </ul>
        <button type="button" class="nav-burger-btn" id="mobile-menu-toggle" aria-label="باز کردن منوی موبایل" aria-expanded="false" aria-controls="mobile-drawer">
          <span></span><span></span><span></span>
        </button>
      </div>
    </div>
    <div class="mobile-drawer" id="mobile-drawer" aria-hidden="true">
      <div class="mobile-drawer-inner">
        <a href="/" class="mobile-nav-item">صفحه اصلی</a>
        <a href="/blog" class="mobile-nav-item is-active">وبلاگ</a>
        <a href="/about" class="mobile-nav-item">درباره ما</a>
        <a href="/contact" class="mobile-nav-item">تماس با ما</a>
      </div>
    </div>
  </nav>

  <main class="subpage-shell article-page-shell">
    <header class="article-hero-header">
      <nav class="subpage-breadcrumb" aria-label="مسیر مقاله">
        <a href="/">صفحه اصلی</a>
        <span>/</span>
        <a href="/blog">وبلاگ</a>
        <span>/</span>
        <span>${esc(article.categoryLabel)}</span>
      </nav>
      <div class="article-hero-meta">
        <span class="blog-cat-badge">${esc(article.categoryLabel)}</span>
        <span>نویسنده: ${esc(author)}</span>
        <span>•</span>
        <span>${esc(article.date)}</span>
        <span>•</span>
        <span>${esc(article.readTime)}</span>
      </div>
      <h1 class="article-main-title">${esc(article.title)}</h1>
      ${article.excerpt ? `<p class="article-main-excerpt">${esc(article.excerpt)}</p>` : ""}
    </header>

    <div class="article-layout-grid">
      <article class="luxury-card article-main-card">
        ${coverHtml}
        <div class="article-rich-content">
          ${contentHtml}
        </div>
        ${bulletsHtml}
        ${faqsHtml}
        ${tagsHtml}

        <div class="article-share-bar">
          <span>اشتراک‌گذاری این مقاله:</span>
          <div class="share-actions">
            <a href="https://t.me/share/url?url=${shareUrl}&text=${shareText}" target="_blank" rel="noopener noreferrer" class="share-btn">تلگرام</a>
            <a href="https://wa.me/?text=${shareText}%20${shareUrl}" target="_blank" rel="noopener noreferrer" class="share-btn">واتساپ</a>
            <button type="button" id="copy-article-link" class="share-btn">کپی لینک</button>
          </div>
        </div>
      </article>

      <aside class="article-sidebar">
        ${tocHtml}
        <div class="luxury-card article-side-cta">
          <span class="section-kicker">مشاوره تخصصی ویزاکام</span>
          <h3>نیاز به بررسی اختصاصی شرایط خود دارید؟</h3>
          <p>فرم ارزیابی سریع بخش «${esc(article.categoryLabel)}» را در کمتر از یک دقیقه پر کنید تا کارشناسان ما با شما تماس بگیرند.</p>
          <a href="/?service=${esc(article.category || "visa")}" class="gold-link-btn" style="width:100%;">
            ${esc(article.serviceCtaLabel || "شروع ارزیابی تخصصی")}
          </a>
        </div>
        <div class="luxury-card article-author-card">
          <span class="section-kicker">نویسنده و بررسی تخصصی</span>
          <strong>${esc(author)}</strong>
          <p>مجموعه بین‌المللی ویزاکام (تأسیس ۲۰۱۲) — مرجع تخصصی ویزا و اقامت، بازرگانی بین‌المللی و جذب سرمایه‌گذاری.</p>
        </div>
      </aside>
    </div>

    ${relatedHtml}
  </main>

  <footer class="luxury-footer">
    <div class="luxury-footer-inner">
      <div class="footer-grid">
        <div class="footer-col footer-col--brand">
          <div class="footer-logo-row">
            <span class="footer-logo-box">
              <img src="/images/visacam-logo.jpg" alt="ویزاکام" width="46" height="46" />
            </span>
            <div>
              <div class="footer-brand-title">ویزاکام <span>(VisaCam)</span></div>
              <div class="footer-brand-slogan">آینده‌ای بکام با ویزاکام</div>
            </div>
          </div>
          <p class="footer-about-text">
            مجموعه تخصصی ویزا و اقامت، بازرگانی بین‌المللی و جذب سرمایه‌گذاری داخلی و خارجی؛ همراه مطمئن شما در مسیرهای فرامرزی از سال ۲۰۱۲.
          </p>
        </div>
        <div class="footer-col">
          <h3 class="footer-heading">خدمات تخصصی</h3>
          <ul class="footer-list">
            <li><a href="/?service=visa" class="footer-link-btn">ویزا و اقامت</a></li>
            <li><a href="/?service=commerce" class="footer-link-btn">بازرگانی و تجارت</a></li>
            <li><a href="/?service=investment" class="footer-link-btn">جذب سرمایه‌گذاری داخلی و خارجی</a></li>
          </ul>
        </div>
        <div class="footer-col">
          <h3 class="footer-heading">دسترسی سریع</h3>
          <ul class="footer-list">
            <li><a href="/" class="footer-link-btn">صفحه اصلی</a></li>
            <li><a href="/blog" class="footer-link-btn">وبلاگ و مقالات</a></li>
            <li><a href="/about" class="footer-link-btn">درباره ما</a></li>
            <li><a href="/contact" class="footer-link-btn">تماس با ما</a></li>
          </ul>
        </div>
        <div class="footer-col">
          <h3 class="footer-heading">ارتباط سریع کارشناسان</h3>
          <div class="footer-channel-cards">
            <div class="footer-channel-pill"><span class="channel-dot"></span><span>پشتیبانی آنی ربات تلگرام و بله</span></div>
            <div class="footer-channel-pill"><span class="channel-dot"></span><span>شنبه تا چهارشنبه ۹ تا ۱۸ | پنج‌شنبه ۹ تا ۱۴</span></div>
          </div>
        </div>
      </div>
      <div class="footer-bottom-bar">
        <span class="footer-copy">© ۲۰۱۲ – ۲۰۲۶ ویزاکام (VisaCam) — تمامی حقوق محفوظ است.</span>
        <span class="footer-credit">
          طراحی شده با 💚 توسط:
          <a href="https://www.scenestudio.ir" target="_blank" rel="noopener noreferrer" class="credit-link">سن استودیو</a>
        </span>
      </div>
    </div>
  </footer>

  <script type="module" src="/js/navbar.js"></script>
  <script>
    document.getElementById("copy-article-link")?.addEventListener("click", async (e) => {
      try {
        await navigator.clipboard.writeText(window.location.href);
        e.currentTarget.textContent = "لینک کپی شد ✓";
        setTimeout(() => (e.currentTarget.textContent = "کپی لینک"), 2200);
      } catch {}
    });
  </script>
</body>
</html>`;
}

export function renderDynamicSitemap(articles = []) {
  const staticUrls = [
    { loc: "https://www.visaleaks.ir/", freq: "weekly", prio: "1.0" },
    { loc: "https://www.visaleaks.ir/blog", freq: "daily", prio: "0.9" },
    { loc: "https://www.visaleaks.ir/about", freq: "monthly", prio: "0.8" },
    { loc: "https://www.visaleaks.ir/contact", freq: "monthly", prio: "0.8" },
  ];
  const postUrls = articles
    .filter((a) => a.published !== false)
    .map((a) => ({
      loc: `https://www.visaleaks.ir/blog/${encodeURIComponent(a.slug || a.id)}`,
      freq: "weekly",
      prio: "0.85",
    }));

  const entries = [...staticUrls, ...postUrls]
    .map(
      (u) => `  <url>
    <loc>${esc(u.loc)}</loc>
    <changefreq>${u.freq}</changefreq>
    <priority>${u.prio}</priority>
  </url>`
    )
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</urlset>\n`;
}
