import { SERVICES as FALLBACK_SERVICES } from "./data.js";
import { mountServiceBoxes } from "./components/ServiceBox.js";
import { createServiceOverlay } from "./components/ServiceOverlay.js";

/**
 * نقطه ورود صفحه اصلی وب‌سایت ویزاکام (VisaCam)
 * بارگذاری زنده باکس‌ها و فرم‌ها از CMS پنل مدیریت (/api/public/services)
 */
async function loadLiveServices() {
  try {
    const res = await fetch("/api/public/services", { cache: "no-store" });
    if (!res.ok) throw new Error("HTTP " + res.status);
    const data = await res.json();
    if (data.ok && Array.isArray(data.services) && data.services.length > 0) {
      return data.services;
    }
  } catch {
    // fallback silently to static defaults
  }
  return FALLBACK_SERVICES;
}

document.addEventListener("DOMContentLoaded", async () => {
  const gridEl = document.getElementById("services-grid");
  const overlayRoot = document.getElementById("overlay-root");
  const mobileToggle = document.getElementById("mobile-menu-toggle");
  const mobileDrawer = document.getElementById("mobile-drawer");

  if (!gridEl || !overlayRoot) return;

  const liveServices = await loadLiveServices();
  const serviceOverlay = createServiceOverlay(overlayRoot);

  function findService(serviceId) {
    return liveServices.find((item) => item.id === serviceId) || null;
  }

  function closeMobileMenu() {
    if (!mobileToggle || !mobileDrawer) return;
    mobileToggle.classList.remove("is-active");
    mobileToggle.setAttribute("aria-expanded", "false");
    mobileDrawer.classList.remove("is-open");
    mobileDrawer.setAttribute("aria-hidden", "true");
  }

  function openService(serviceId) {
    const service = findService(serviceId);
    if (!service) return;
    closeMobileMenu();
    serviceOverlay.open(service);
  }

  // ساخت ۳ باکس اصلی خدمات
  mountServiceBoxes(gridEl, liveServices, openService);

  // اتصال لینک خدمات در فوتر به همان Overlay صفحه اصلی
  document.querySelectorAll("[data-footer-service]").forEach((btn) => {
    btn.addEventListener("click", () => {
      openService(btn.dataset.footerService);
    });
  });

  // منوی همبرگری موبایل
  if (mobileToggle && mobileDrawer) {
    mobileToggle.addEventListener("click", () => {
      const next = !mobileDrawer.classList.contains("is-open");
      mobileToggle.classList.toggle("is-active", next);
      mobileToggle.setAttribute("aria-expanded", String(next));
      mobileDrawer.classList.toggle("is-open", next);
      mobileDrawer.setAttribute("aria-hidden", String(!next));
    });
  }

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeMobileMenu();
  });

  // پشتیبانی از باز شدن مستقیم فرم از صفحات وبلاگ، درباره ما و تماس با ما (مثلاً /?service=visa)
  const params = new URLSearchParams(window.location.search);
  const requestedService = params.get("service");
  if (requestedService && findService(requestedService)) {
    window.setTimeout(() => openService(requestedService), 420);
    window.history.replaceState({}, "", "/");
  }
});
