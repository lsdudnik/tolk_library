(() => {
  if (document.querySelector("script[data-site-chrome-page]") &&
      new URLSearchParams(location.search).get("embed") === "1") return;

  const home = location.pathname === "/" || location.pathname === "/index.html";
  const homePath = home ? "" : "/";
  const header = document.createElement("header");
  header.className = "page-header";
  header.innerHTML = `
    <div class="page-header-inner">
      <a class="brand" href="${home ? "#top" : "/"}" aria-label="ТОЛКовая методичка — на главную">
        <img class="brand-mark" src="/assets/images/favicon.svg" width="43" height="43" alt="" aria-hidden="true">
        <span class="brand-name">ТОЛКовая<br>методичка</span>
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
