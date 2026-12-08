/**
 * کنترل مشترک منوی موبایل در صفحات فرعی (وبلاگ، درباره ما، تماس با ما)
 */
export function initMobileMenu() {
  const mobileToggle = document.getElementById("mobile-menu-toggle");
  const mobileDrawer = document.getElementById("mobile-drawer");
  if (!mobileToggle || !mobileDrawer) return;

  function close() {
    mobileToggle.classList.remove("is-active");
    mobileToggle.setAttribute("aria-expanded", "false");
    mobileDrawer.classList.remove("is-open");
    mobileDrawer.setAttribute("aria-hidden", "true");
  }

  mobileToggle.addEventListener("click", () => {
    const next = !mobileDrawer.classList.contains("is-open");
    mobileToggle.classList.toggle("is-active", next);
    mobileToggle.setAttribute("aria-expanded", String(next));
    mobileDrawer.classList.toggle("is-open", next);
    mobileDrawer.setAttribute("aria-hidden", String(!next));
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") close();
  });
}

document.addEventListener("DOMContentLoaded", initMobileMenu);
