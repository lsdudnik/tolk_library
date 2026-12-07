(() => {
  const initializeInteractions = () => {
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  document.querySelectorAll("[data-exam-shelf]").forEach((wrap) => {
    const shelf = wrap.querySelector(".bookshelf--exam");
    const buttons = Array.from(wrap.querySelectorAll("[data-scroll-direction]"));
    const updateArrows = () => {
      const maxScroll = shelf.scrollWidth - shelf.clientWidth;
      const isScrollable = maxScroll > 1;
      shelf.tabIndex = isScrollable ? 0 : -1;
      wrap.classList.toggle("is-scrollable", isScrollable);
      buttons.forEach((button) => {
        const direction = Number(button.dataset.scrollDirection);
        button.disabled = !isScrollable
          || (direction < 0 && shelf.scrollLeft <= 1)
          || (direction > 0 && shelf.scrollLeft >= maxScroll - 1);
      });
    };
    buttons.forEach((button) => button.addEventListener("click", () => {
      shelf.scrollBy({
        left: Number(button.dataset.scrollDirection) * shelf.clientWidth * .72,
        behavior: reducedMotion.matches ? "instant" : "smooth",
      });
    }));
    shelf.addEventListener("scroll", updateArrows, { passive: true });
    window.addEventListener("resize", updateArrows);
    updateArrows();
  });

  let openItem = null;

  function setExpanded(item, expanded) {
    item.querySelector(".book-cover").setAttribute("aria-expanded", String(expanded));
    item.querySelector(".book-detail").hidden = !expanded;
    openItem = expanded ? item : null;
  }

  function closeItem(item) {
    const detail = item.querySelector(".book-detail");
    if (detail.contains(document.activeElement)) {
      item.querySelector(".book-cover").focus();
    }
    setExpanded(item, false);
  }

  document.querySelectorAll("[data-book-item]").forEach((item) => {
    const toggle = item.querySelector(".book-cover");
    toggle.addEventListener("click", () => {
      if (openItem === item) {
        closeItem(item);
        return;
      }
      if (openItem) closeItem(openItem);
      setExpanded(item, true);
    });
    item.querySelector(".book-close").addEventListener("click", () => {
      toggle.focus();
      closeItem(item);
    });
  });

  document.addEventListener("click", (event) => {
    if (openItem && !event.target.closest("[data-book-item]")) closeItem(openItem);
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && openItem?.contains(document.activeElement)) {
      event.preventDefault();
      closeItem(openItem);
    }
  });

  const channelTriggers = document.querySelectorAll("[data-social-dialog]");
  let channelDialog = document.querySelector("#channel-dialog");
  if (!channelDialog && channelTriggers.length) {
    channelDialog = document.createElement("dialog");
    channelDialog.className = "channel-dialog";
    channelDialog.id = "channel-dialog";
    channelDialog.setAttribute("aria-labelledby", "channel-dialog-title");
    channelDialog.innerHTML = `
      <div class="channel-dialog-inner">
        <div class="channel-dialog-heading">
          <div>
            <p class="eyebrow">Подписывайтесь</p>
            <h2 id="channel-dialog-title">Канал «ТОЛК»</h2>
          </div>
          <button class="channel-dialog-close" type="button" data-dialog-close aria-label="Закрыть окно">×</button>
        </div>
        <p class="channel-dialog-copy">Выберите площадку, на которой вам удобно читать канал.</p>
        <nav class="channel-options" aria-label="Площадки канала ТОЛК">
          <a href="https://vk.com/tolk_inf" target="_blank" rel="noopener noreferrer">ВКонтакте <span aria-hidden="true">↗</span></a>
          <a href="https://www.tiktok.com/@tolk_inf" target="_blank" rel="noopener noreferrer">TikTok <span aria-hidden="true">↗</span></a>
          <a href="https://max.ru/join/_gVQJP6U0ZWoKEZnPuKGLLc2lOEzl1t6G4oqEDFwImY" target="_blank" rel="noopener noreferrer">MAX <span aria-hidden="true">↗</span></a>
          <a href="https://dzen.ru/tolk_inf" target="_blank" rel="noopener noreferrer">Дзен <span aria-hidden="true">↗</span></a>
          <a href="https://t.me/tolk_inf" target="_blank" rel="noopener noreferrer">Telegram <span aria-hidden="true">↗</span></a>
        </nav>
      </div>`;
    document.body.append(channelDialog);
  }
  if (channelDialog && channelTriggers.length) {
    channelTriggers.forEach((trigger) => {
      trigger.addEventListener("click", (event) => {
        if (typeof channelDialog.showModal !== "function") return;
        event.preventDefault();
        channelDialog.showModal();
      });
    });
    channelDialog.querySelector("[data-dialog-close]")?.addEventListener("click", () => channelDialog.close());
    channelDialog.addEventListener("click", (event) => {
      if (event.target === channelDialog) channelDialog.close();
    });
  }
  };

  if (window.TOLK_CATALOG_DATA) {
    initializeInteractions();
  } else if (window.TOLK_CATALOG_READY) {
    window.TOLK_CATALOG_READY.then(initializeInteractions).catch(() => {});
  }
})();
