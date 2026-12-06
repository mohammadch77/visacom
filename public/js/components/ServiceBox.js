import { ICONS } from "../data.js";

/**
 * کامپوننت ۳ باکس اصلی با انیمیشن‌های اختصاصی سند پروژه:
 * 1. Staggered Rise & Glow (ورود پلکانی راست -> وسط -> چپ)
 * 2. 3D Magnetic Tilt + Cursor Border Spotlight (در دسکتاپ)
 * 3. Sibling Dimming (تمرکز روی باکس فعال و کم‌نور شدن باکس‌های مجاور)
 * 4. Shimmer CTA & Floating Emblem
 * 5. Scroll Reveal روی دستگاه‌های لمسی و احترام به prefers-reduced-motion
 */

export function mountServiceBoxes(gridEl, services, onOpenService) {
  gridEl.innerHTML = "";
  const isTouchDevice =
    window.matchMedia("(hover: none), (pointer: coarse)").matches;
  const prefersReducedMotion =
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const boxElements = [];

  services.forEach((service, index) => {
    const article = document.createElement("article");
    article.className = "service-box";
    article.dataset.serviceId = service.id;
    article.style.setProperty("--beam-delay", `${260 + index * 150}ms`);
    article.setAttribute("tabindex", "0");
    article.setAttribute("role", "region");
    article.setAttribute("aria-label", service.title);

    const highlightsHtml = service.highlights
      .map(
        (point) => `
        <li>
          <span class="highlight-icon">${ICONS.check}</span>
          <span>${point}</span>
        </li>`
      )
      .join("");

    article.innerHTML = `
      <div class="service-box-inner">
        <div class="service-beam" aria-hidden="true"></div>
        <div class="service-top">
          <div class="service-head-row">
            <div class="service-emblem">${ICONS[service.id]}</div>
            <span class="service-index-badge">${service.positionBadge}</span>
          </div>
          <h2 class="service-title">${service.title}</h2>
          <p class="service-subtitle">${service.subtitle}</p>
          <p class="service-description">${service.description}</p>
          <ul class="service-highlights">${highlightsHtml}</ul>
        </div>
        <button type="button" class="cta-button" data-open-service="${service.id}">
          <span>${service.ctaLabel}</span>
        </button>
      </div>
    `;

    // کلیک روی کل باکس یا کلید «تکمیل اطلاعات» لایه Overlay را باز می‌کند
    const ctaBtn = article.querySelector("[data-open-service]");
    ctaBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      onOpenService(service.id);
    });
    article.addEventListener("click", () => onOpenService(service.id));
    article.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        onOpenService(service.id);
      }
    });

    // افکت 3D Magnetic Tilt + Cursor Spotlight + Sibling Dimming در دسکتاپ
    if (!isTouchDevice && !prefersReducedMotion) {
      let rafId = null;

      article.addEventListener("mouseenter", () => {
        gridEl.classList.add("has-hover");
        article.classList.add("is-hovered");
      });

      article.addEventListener("mousemove", (e) => {
        const rect = article.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        const px = x / rect.width; // 0..1
        const py = y / rect.height; // 0..1

        // زاویه سه‌بعدی بسیار ظریف حداکثر ±4 درجه مطابق سند
        const rotateY = (px - 0.5) * 8; // -4..+4
        const rotateX = (0.5 - py) * 8; // -4..+4

        if (rafId) cancelAnimationFrame(rafId);
        rafId = requestAnimationFrame(() => {
          article.style.setProperty("--mx", `${x.toFixed(1)}px`);
          article.style.setProperty("--my", `${y.toFixed(1)}px`);
          article.style.setProperty("--rx", `${rotateX.toFixed(2)}deg`);
          article.style.setProperty("--ry", `${rotateY.toFixed(2)}deg`);
        });
      });

      article.addEventListener("mouseleave", () => {
        if (rafId) cancelAnimationFrame(rafId);
        gridEl.classList.remove("has-hover");
        article.classList.remove("is-hovered");
        article.style.setProperty("--rx", "0deg");
        article.style.setProperty("--ry", "0deg");
      });
    }

    gridEl.appendChild(article);
    boxElements.push(article);
  });

  // انیمیشن ورود پلکانی (RTL: راست -> ۱۲۰ms وسط -> ۲۴۰ms چپ)
  if (prefersReducedMotion) {
    boxElements.forEach((el) => el.classList.add("is-visible"));
    return;
  }

  if (isTouchDevice && "IntersectionObserver" in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.14 }
    );
    boxElements.forEach((el) => observer.observe(el));
  } else {
    boxElements.forEach((el, index) => {
      window.setTimeout(() => {
        el.classList.add("is-visible");
      }, 90 + index * 120);
    });
  }
}
