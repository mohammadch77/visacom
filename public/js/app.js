import { SERVICES, getServiceById } from "./data.js";
import { mountServiceBoxes } from "./components/ServiceBox.js";
import { createServiceOverlay } from "./components/ServiceOverlay.js";
import { createNavModal } from "./components/NavModal.js";

/**
 * نقطه ورود تک‌صفحه‌ای وب‌سایت ویزاکام (VisaCam)
 */
document.addEventListener("DOMContentLoaded", () => {
  const gridEl = document.getElementById("services-grid");
  const overlayRoot = document.getElementById("overlay-root");
  const mobileToggle = document.getElementById("mobile-menu-toggle");
  const mobileDrawer = document.getElementById("mobile-drawer");

  if (!gridEl || !overlayRoot) return;

  const serviceOverlay = createServiceOverlay(overlayRoot);
  const navModal = createNavModal(overlayRoot);
  let activeModalKind = null; // "service" | "nav" | null

  function closeMobileMenu() {
    if (!mobileToggle || !mobileDrawer) return;
    mobileToggle.classList.remove("is-active");
    mobileToggle.setAttribute("aria-expanded", "false");
    mobileDrawer.classList.remove("is-open");
    mobileDrawer.setAttribute("aria-hidden", "true");
  }

  function openService(serviceId) {
    const service = getServiceById(serviceId);
    if (!service) return;
    closeMobileMenu();
    activeModalKind = "service";
    serviceOverlay.open(service);
  }

  function openNavPage(pageKey) {
    closeMobileMenu();
    activeModalKind = "nav";
    navModal.open(pageKey);
  }

  // ساخت ۳ باکس اصلی خدمات
  mountServiceBoxes(gridEl, SERVICES, openService);

  // اتصال دکمه‌های هدر و فوتر (وبلاگ، درباره ما، تماس با ما، حساب کاربری)
  document.querySelectorAll("[data-nav-modal]").forEach((btn) => {
    btn.addEventListener("click", () => {
      openNavPage(btn.dataset.navModal);
    });
  });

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

  // بستن NavModal با کلید Escape یا کلیک روی پس‌زمینه تیره
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeMobileMenu();
      if (activeModalKind === "nav" && overlayRoot.classList.contains("is-open")) {
        navModal.close();
        activeModalKind = null;
      }
    }
  });

  overlayRoot.addEventListener("click", (e) => {
    if (e.target === overlayRoot && activeModalKind === "nav") {
      navModal.close();
      activeModalKind = null;
    }
  });
});
