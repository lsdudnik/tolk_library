(() => {
  const homeCover = document.querySelector(".home-cover");
  const mascot = homeCover?.querySelector(".home-cover-image[data-animated-src]");
  if (mascot) {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const connection = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    const shouldAnimate = () => {
      if (reducedMotion.matches) return false;
      if (connection?.saveData) return false;
      return !/(^|-)2g$/.test(connection?.effectiveType || "");
    };
    const loadAnimatedMascot = () => {
      if (!shouldAnimate() || mascot.dataset.animatedLoaded) return;
      const src = mascot.dataset.animatedSrc;
      if (!src || mascot.getAttribute("src") === src) return;
      const preloaded = new Image();
      preloaded.decoding = "async";
      preloaded.onload = () => {
        if (!shouldAnimate() || !mascot.isConnected) return;
        mascot.src = src;
        mascot.dataset.animatedLoaded = "true";
      };
      preloaded.src = src;
    };
    const schedule = () => {
      if (!shouldAnimate()) return;
      if ("requestIdleCallback" in window) {
        window.requestIdleCallback(loadAnimatedMascot, { timeout: 1500 });
      } else {
        window.setTimeout(loadAnimatedMascot, 300);
      }
    };
    if (document.readyState === "complete") schedule();
    else window.addEventListener("load", schedule, { once: true });
  }

  const initializeInteractions = () => {
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const homeHeader = homeCover && document.querySelector(".page-header");
  if (homeHeader && "onscrollend" in document) {
    const scenes = document.querySelectorAll(".home-cover, .home-contents, #shelves, #author");
    const approachDistance = 32;
    let previousTop = window.scrollY;
    let correctionTarget = null;

    document.addEventListener("scrollend", () => {
      const currentTop = window.scrollY;
      const direction = Math.sign(currentTop - previousTop);
      previousTop = currentTop;
      const completedCorrection = correctionTarget !== null && Math.abs(currentTop - correctionTarget) <= 1;
      correctionTarget = null;
      if (!direction || reducedMotion.matches || completedCorrection) return;

      const root = document.documentElement;
      const maxScroll = root.scrollHeight - root.clientHeight;
      const headerOffset = homeHeader.classList.contains("is-hidden") ? 0 : homeHeader.offsetHeight;
      let nearest = null;

      for (const scene of scenes) {
        const margin = parseFloat(getComputedStyle(scene).scrollMarginTop) || 0;
        const top = currentTop + scene.getBoundingClientRect().top - headerOffset - margin;
        const distance = Math.min(maxScroll, Math.max(0, top)) - currentTop;
        if (Math.sign(distance) === direction && Math.abs(distance) < Math.abs(nearest ?? approachDistance)) {
          nearest = distance;
        }
      }

      if (nearest !== null && Math.abs(nearest) > 1) {
        correctionTarget = currentTop + nearest;
        window.scrollBy({ top: nearest, behavior: "smooth" });
      }
    });
  }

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

  const items = Array.from(document.querySelectorAll("[data-book-item]"));
  const canHover = window.matchMedia("(hover: hover) and (pointer: fine)");

  function sync(item) {
    const toggle = item.querySelector(".book-cover");
    const detail = item.querySelector(".book-detail");
    const expanded = item.classList.contains("is-open")
      || item.classList.contains("is-peeked")
      || item.classList.contains("is-focused");
    toggle.setAttribute("aria-expanded", String(expanded));
    detail.setAttribute("aria-hidden", String(!expanded));
    detail.inert = !expanded;
  }

  function resetPreview(item) {
    item.classList.remove("is-peeked", "is-focused");
    sync(item);
  }

  function closeItem(item, restoreFocus = false) {
    item.classList.remove("is-open", "is-peeked", "is-focused");
    item.dataset.suppressFocusPreview = restoreFocus ? "true" : "false";
    sync(item);
    if (restoreFocus) item.querySelector(".book-cover").focus();
  }

  items.forEach((item) => {
    const toggle = item.querySelector(".book-cover");
    const detail = item.querySelector(".book-detail");

    toggle.addEventListener("click", () => {
      if (item.classList.contains("is-open")) {
        closeItem(item, true);
        return;
      }

      items.forEach((other) => {
        if (other !== item && other.classList.contains("is-open")) {
          closeItem(other, other.contains(document.activeElement));
        }
      });

      item.classList.remove("is-peeked");
      item.classList.add("is-open");
      sync(item);
      requestAnimationFrame(() => detail.focus());
    });

    item.addEventListener("pointerenter", (event) => {
      if (canHover.matches && event.pointerType !== "touch") {
        item.classList.add("is-peeked");
        sync(item);
      }
    });

    item.addEventListener("pointerleave", () => {
      if (!item.classList.contains("is-open")) resetPreview(item);
    });

    item.addEventListener("focusin", () => {
      if (item.dataset.suppressFocusPreview !== "true") {
        item.classList.add("is-focused");
        sync(item);
      }
    });

    item.addEventListener("focusout", (event) => {
      if (!item.contains(event.relatedTarget)) {
        item.classList.remove("is-focused");
        item.dataset.suppressFocusPreview = "false";
        if (!item.classList.contains("is-open")) resetPreview(item);
        else sync(item);
      }
    });

    sync(item);
  });

  document.addEventListener("click", (event) => {
    if (!event.target.closest("[data-book-item]")) {
      items.forEach((item) => {
        if (item.classList.contains("is-open")) {
          closeItem(item, item.contains(document.activeElement));
        } else {
          resetPreview(item);
        }
      });
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    const activeItem = items.find((item) =>
      item.contains(document.activeElement)
      && item.querySelector('.book-cover[aria-expanded="true"]')
    ) || items.find((item) => item.classList.contains("is-open"));
    if (activeItem) {
      event.preventDefault();
      closeItem(activeItem, true);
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
