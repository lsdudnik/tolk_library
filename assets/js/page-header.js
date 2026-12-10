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

  const root = document.documentElement;
  const scrollThreshold = 12;
  const getScrollTop = () => Math.max(0, Math.min(window.scrollY, root.scrollHeight - root.clientHeight));
  let scrollAnchor = getScrollTop();

  function updateHeader() {
    const top = getScrollTop();
    header.classList.toggle("is-scrolled", top > 0);

    if (top <= 2 || header.contains(document.activeElement)) {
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
