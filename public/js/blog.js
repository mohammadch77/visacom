import { ICONS } from "./data.js";

/**
 * صفحه فهرست وبلاگ ویزاکام (/blog)
 * هر مقاله دارای صفحه اختصاصی سئوشده در /blog/<slug> است
 */

let ARTICLES = [];
let activeCategory = "all";
let searchQuery = "";

function escapeHtml(str = "") {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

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
    ARTICLES = [];
  }
}

function getArticleUrl(art) {
  return `/blog/${encodeURIComponent(art.slug || art.id)}`;
}

function renderBlog() {
  const featuredEl = document.getElementById("blog-featured");
  const gridEl = document.getElementById("blog-grid");
  if (!featuredEl || !gridEl) return;

  const q = searchQuery.trim().toLowerCase();
  const filtered = ARTICLES.filter((art) => {
    const matchCat = activeCategory === "all" || art.category === activeCategory;
    const tagStr = Array.isArray(art.tags) ? art.tags.join(" ").toLowerCase() : "";
    const matchText =
      !q ||
      (art.title || "").toLowerCase().includes(q) ||
      (art.excerpt || "").toLowerCase().includes(q) ||
      (art.categoryLabel || "").toLowerCase().includes(q) ||
      tagStr.includes(q);
    return matchCat && matchText;
  });

  const featured = ARTICLES.find((a) => a.featured) || ARTICLES[0];
  const showFeatured = activeCategory === "all" && !q && featured;

  if (showFeatured) {
    const fUrl = getArticleUrl(featured);
    featuredEl.style.display = "grid";
    const visualBlock = featured.coverImage
      ? `<a href="${fUrl}" class="featured-cover-link"><img src="${escapeHtml(featured.coverImage)}" alt="${escapeHtml(featured.coverAlt || featured.title)}" loading="eager" /></a>`
      : `<div class="featured-visual">
          <div class="featured-emblem">${ICONS[featured.category] || ICONS.visa}</div>
          <div class="featured-quote">«${escapeHtml(featured.quote || featured.excerpt)}»</div>
        </div>`;

    featuredEl.innerHTML = `
      <div>
        <div class="blog-meta-row">
          <span class="blog-cat-badge">مقاله ویژه • ${escapeHtml(featured.categoryLabel)}</span>
          <span>${escapeHtml(featured.date)}</span>
          <span>•</span>
          <span>${escapeHtml(featured.readTime)}</span>
        </div>
        <h2><a href="${fUrl}" class="blog-title-link">${escapeHtml(featured.title)}</a></h2>
        <p>${escapeHtml(featured.excerpt)}</p>
        <a href="${fUrl}" class="gold-link-btn">مطالعه کامل مقاله</a>
      </div>
      ${visualBlock}
    `;
  } else {
    featuredEl.style.display = "none";
  }

  const listItems = showFeatured
    ? filtered.filter((a) => (a.slug || a.id) !== (featured.slug || featured.id))
    : filtered;

  if (listItems.length === 0) {
    gridEl.innerHTML = `<div class="luxury-card blog-empty">مقاله‌ای مطابق جستجوی شما یافت نشد. عبارت دیگری را امتحان کنید.</div>`;
    return;
  }

  gridEl.innerHTML = listItems
    .map((art) => {
      const url = getArticleUrl(art);
      const thumbHtml = art.coverImage
        ? `<div class="blog-card-thumb"><img src="${escapeHtml(art.coverImage)}" alt="${escapeHtml(art.coverAlt || art.title)}" loading="lazy" /></div>`
        : "";
      return `
        <a href="${url}" class="luxury-card luxury-card--interactive blog-card blog-card--link">
          <div>
            ${thumbHtml}
            <div class="blog-meta-row">
              <span class="blog-cat-badge">${escapeHtml(art.categoryLabel)}</span>
              <span>${escapeHtml(art.date)}</span>
            </div>
            <h3>${escapeHtml(art.title)}</h3>
            <p>${escapeHtml(art.excerpt)}</p>
          </div>
          <div class="blog-card-footer">
            <span style="font-size: 0.78rem; color: var(--text-muted);">${escapeHtml(art.readTime)}</span>
            <span class="read-more-btn">مطالعه مقاله</span>
          </div>
        </a>
      `;
    })
    .join("");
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

  renderBlog();
});
