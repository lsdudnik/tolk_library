(() => {
  const library = window.TOLK_INFORMATICS_LIBRARY || {};
  const formatClasses = {
    "Разбор": "book-review",
    "Инструмент": "book-tool",
    "Тренажёр": "book-trainer",
    "Квест": "book-quest",
    "Справочник": "book-reference"
  };
  document.querySelectorAll("[data-library-key]").forEach((item) => {
    const entry = library[item.dataset.libraryKey];
    if (!entry) return;

    const title = item.querySelector(".book-title");
    const format = item.querySelector(".book-top");
    if (format && entry.format) format.textContent = entry.format;
    const cover = item.querySelector(".book-cover");
    const formatClass = formatClasses[entry.format];
    if (cover && formatClass) {
      cover.classList.remove(...Object.values(formatClasses));
      cover.classList.add(formatClass);
    }
    const link = item.querySelector(".book-open");
    if (link && entry.href) {
      const inCatalog = window.location.pathname.includes("/shelves/informatics/");
      link.href = inCatalog ? entry.href : `shelves/informatics/${entry.href}`;
    }
    title.replaceChildren();
    entry.coverLines.forEach((line, index) => {
      if (index) title.append(document.createElement("br"));
      title.append(document.createTextNode(line));
    });
    item.querySelector(".book-detail p").textContent = entry.description;
    cover.setAttribute("aria-label", `Показать описание: ${entry.title}`);
  });

  document.querySelectorAll("[data-library-count]").forEach((count) => {
    count.textContent = `${Object.keys(library).length} всего`;
  });

  document.querySelectorAll("[data-exam-shelf]").forEach((wrap) => {
    const shelf = wrap.querySelector(".bookshelf--exam");
    const buttons = Array.from(wrap.querySelectorAll("[data-scroll-direction]"));
    const updateArrows = () => {
      const maxScroll = shelf.scrollWidth - shelf.clientWidth;
      const isScrollable = maxScroll > 1;
      wrap.classList.toggle("is-scrollable", isScrollable);
      buttons.forEach((button) => {
        const direction = Number(button.dataset.scrollDirection);
        button.disabled = !isScrollable
          || (direction < 0 && shelf.scrollLeft <= 1)
          || (direction > 0 && shelf.scrollLeft >= maxScroll - 1);
      });
    };
    buttons.forEach((button) => button.addEventListener("click", () => {
      shelf.scrollBy({ left: Number(button.dataset.scrollDirection) * shelf.clientWidth * .72, behavior: "smooth" });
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
    const close = item.querySelector(".book-close");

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
      requestAnimationFrame(() => item.querySelector(".book-open").focus());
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

    close.addEventListener("click", () => closeItem(item, true));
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
      item.classList.contains("is-open") && item.contains(document.activeElement)
    ) || items.find((item) => item.classList.contains("is-open"));
    if (activeItem) {
      event.preventDefault();
      closeItem(activeItem, true);
    }
  });

  const channelDialog = document.querySelector("#channel-dialog");
  const channelTrigger = document.querySelector("[data-social-dialog]");
  if (channelDialog && channelTrigger) {
    channelTrigger.addEventListener("click", (event) => {
      if (typeof channelDialog.showModal !== "function") return;
      event.preventDefault();
      channelDialog.showModal();
    });
    channelDialog.querySelector("[data-dialog-close]")?.addEventListener("click", () => channelDialog.close());
    channelDialog.addEventListener("click", (event) => {
      if (event.target === channelDialog) channelDialog.close();
    });
  }
})();
