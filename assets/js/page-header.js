(() => {
  if (document.querySelector("script[data-site-chrome-page]") &&
      new URLSearchParams(location.search).get("embed") === "1") return;

  document.addEventListener("pointerdown", (event) => {
    if (event.pointerType !== "touch" || !event.isPrimary) return;
    const control = event.target.closest(".scroll-cue, .home-like, .shelf-more a, .intro-block-more, .author-more, .catalog-library-link, .arrival-open, .channel-options a, .channel-dialog-close, .page-header .main-nav a, .page-header-toggle, .book-cover, .exam-spine:not(.is-pending)");
    if (!control || control.matches(":disabled")) return;
    control.classList.add("is-touch-pressed");
    // Touch pointers have implicit capture until release or scroll cancellation.
    event.target.addEventListener("lostpointercapture", () => control.classList.remove("is-touch-pressed"), { once: true });
  }, { passive: true });

  const home = location.pathname === "/" || location.pathname === "/index.html";
  const homePath = home ? "" : "/";
  const header = document.createElement("header");
  header.className = "page-header";
  header.innerHTML = `
    <div class="page-header-inner">
      <a class="brand" href="${home ? "#top" : "/"}" aria-label="Толковая методичка — на главную">
        <img class="brand-mark" src="/assets/images/favicon.svg" width="43" height="43" alt="" aria-hidden="true">
        <span class="brand-name">Толковая<br>методичка</span>
      </a>
      <button class="page-header-toggle" type="button" aria-label="Основная навигация" aria-expanded="false" aria-controls="page-header-nav">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
          <path d="M4 6h16M4 12h16M4 18h16"/>
        </svg>
      </button>
      <nav id="page-header-nav" class="main-nav" aria-label="Основная навигация">
        <a href="${homePath}#shelves">Полки</a>
        <a href="/about.html">О проекте</a>
        <a href="${homePath}#formats">Форматы</a>
        <a href="${homePath}#author">Об авторе</a>
      </nav>
    </div>`;
  document.body.prepend(header);

  const toggle = header.querySelector(".page-header-toggle");
  const nav = header.querySelector(".main-nav");
  const mobile = window.matchMedia("(max-width: 680px)");
  const menuIsOpen = () => toggle.getAttribute("aria-expanded") === "true";
  const closeMenu = () => toggle.setAttribute("aria-expanded", "false");

  toggle.addEventListener("click", () => {
    toggle.setAttribute("aria-expanded", String(!menuIsOpen()));
    updateHeader();
  });
  nav.addEventListener("click", (event) => {
    if (menuIsOpen() && event.target.closest("a")) closeMenu();
  });
  header.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || !menuIsOpen()) return;
    event.preventDefault();
    closeMenu();
    toggle.focus();
  });
  header.addEventListener("focusout", (event) => {
    if (event.relatedTarget && !header.contains(event.relatedTarget)) closeMenu();
  });
  document.addEventListener("click", (event) => {
    if (menuIsOpen() && !header.contains(event.target)) closeMenu();
  });
  mobile.addEventListener("change", closeMenu);

  const root = document.documentElement;
  const scrollThreshold = 12;
  const getScrollTop = () => Math.max(0, Math.min(window.scrollY, root.scrollHeight - root.clientHeight));
  let scrollAnchor = getScrollTop();

  function updateHeader() {
    const top = getScrollTop();
    header.classList.toggle("is-scrolled", top > 0);

    if (top <= 2 || menuIsOpen() || header.contains(document.activeElement)) {
      header.classList.remove("is-hidden");
      scrollAnchor = top;
      return;
    }

    const hidden = header.classList.contains("is-hidden");
    scrollAnchor = hidden ? Math.max(scrollAnchor, top) : Math.min(scrollAnchor, top);
    const distance = hidden ? scrollAnchor - top : top - scrollAnchor;
    if (distance >= scrollThreshold) {
      header.classList.toggle("is-hidden", !hidden);
      scrollAnchor = top;
    }
  }

  header.addEventListener("focusin", updateHeader);
  window.addEventListener("scroll", updateHeader, { passive: true });
  updateHeader();

  new ResizeObserver(() => {
    root.style.setProperty("--page-header-height", `${header.offsetHeight}px`);
  }).observe(header);
})();

(() => {
  if (new URLSearchParams(location.search).get("embed") === "1") return;
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const snow = document.createElement("div");
  snow.setAttribute("aria-hidden", "true");
  snow.style.cssText = "position:fixed;inset:0;overflow:clip;pointer-events:none;z-index:1000";

  const arms = Array.from({ length: 6 }, (_, i) =>
    `<path transform="rotate(${i * 60})" d="M0 0V-11 M-3-10L0-7L3-10 M-2.5-6L0-4L2.5-6"/>`
  ).join("");
  const crystal = `<svg viewBox="-12 -12 24 24" fill="none" stroke="white" stroke-width="1.5" stroke-linecap="round">${arms}</svg>`;

  function updateSnow() {
    snow.replaceChildren();
    if (reducedMotion.matches) {
      snow.remove();
      return;
    }
    const count = Math.min(85, Math.ceil(innerWidth / 17));
    for (let i = 0; i < count; i++) {
      const flake = document.createElement("span");
      const size = 11 + Math.random() * 9;
      flake.innerHTML = crystal;
      const drift = Math.random() * 80 - 40;
      const duration = 13000 + Math.random() * 13000;
      flake.style.cssText = `position:absolute;left:${Math.random() * 100}%;width:${size}px;height:${size}px;
        opacity:${size / 24};rotate:${Math.random() * 60}deg`;
      snow.append(flake);
      flake.animate([
        { transform: "translateY(-24px)" },
        { transform: `translate(${drift}px, 50vh)` },
        { transform: "translateY(calc(100vh + 10px))" }
      ], { duration, delay: -Math.random() * duration, iterations: Infinity });
    }
    document.body.append(snow);
  }

  reducedMotion.addEventListener("change", updateSnow);
  updateSnow();
})();
