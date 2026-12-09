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
      <nav class="main-nav" aria-label="Основная навигация">
        <a href="${homePath}#shelves">Полки</a>
        <a href="/about.html">О проекте</a>
        <a href="${homePath}#formats">Форматы</a>
        <a href="${homePath}#author">Об авторе</a>
      </nav>
    </div>`;
  document.body.prepend(header);

  const updateBackground = () => header.classList.toggle("is-scrolled", window.scrollY > 0);
  window.addEventListener("scroll", updateBackground, { passive: true });
  updateBackground();

  const root = document.documentElement;
  new ResizeObserver(() => {
    root.style.setProperty("--page-header-height", `${header.offsetHeight}px`);
  }).observe(header);
})();
