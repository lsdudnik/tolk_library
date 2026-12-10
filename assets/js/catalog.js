(() => {
  const scriptUrl = document.currentScript.src;
  const siteRoot = new URL("../../", scriptUrl);
  const catalogUrl = new URL("data/catalog.json", siteRoot);

  const getMaterialForm = (count) => {
    const lastTwo = count % 100;
    if (count % 10 === 1 && lastTwo !== 11) return "материал";
    if (count % 10 >= 2 && count % 10 <= 4 && (lastTwo < 12 || lastTwo > 14)) return "материала";
    return "материалов";
  };

  const activeMaterials = (catalog, sectionId) => {
    const discoverableStatuses = new Set(catalog.publicationStatuses
      .filter((status) => status.discoverable)
      .map((status) => status.id));
    return catalog.materials.filter((material) => discoverableStatuses.has(material.status)
      && (!sectionId || material.sectionId === sectionId));
  };

  const materialLink = (material) => new URL(material.url, siteRoot).href;

  function createBookCard(material, catalog, index) {
    const format = catalog.formats.find((entry) => entry.id === material.formatId);
    if (!format) return document.createComment(`Unknown format: ${material.formatId}`);

    const item = document.createElement("div");
    item.className = "book-item";
    item.dataset.bookItem = "";
    item.dataset.materialId = material.id;

    const cover = document.createElement("button");
    cover.type = "button";
    cover.className = `book ${format.cardClass} book-cover`;
    cover.setAttribute("aria-expanded", "false");
    cover.setAttribute("aria-controls", `material-detail-${material.id}`);
    cover.setAttribute("aria-label", `Показать описание: ${material.title}`);

    const top = document.createElement("span");
    top.className = "book-top";
    top.append(document.createTextNode(format.name));
    if (material.coverFormatNote) {
      top.append(document.createTextNode(` · ${material.coverFormatNote}`));
    }
    const coverNote = material.coverNote || material.language;
    if (coverNote) {
      const note = document.createElement("span");
      note.className = "book-lang";
      note.textContent = coverNote;
      top.append(note);
    }

    const title = document.createElement("span");
    title.className = "book-title";
    if (material.title.length > 22) title.classList.add("book-title--long");
    material.title.split("\n").forEach((line, i) => {
      if (i) title.append(document.createElement("br"));
      title.append(document.createTextNode(line));
    });

    const bottom = document.createElement("span");
    bottom.className = "book-bottom";
    bottom.append(document.createTextNode(String(index).padStart(2, "0")));
    const arrow = document.createElement("span");
    arrow.setAttribute("aria-hidden", "true");
    arrow.textContent = "↗";
    bottom.append(arrow);
    cover.append(top, title, bottom);

    const detail = document.createElement("a");
    detail.className = "book-detail book-open";
    detail.id = `material-detail-${material.id}`;
    detail.href = materialLink(material);
    detail.setAttribute("aria-hidden", "true");
    detail.setAttribute("aria-label", `Открыть материал: ${material.title}`);
    detail.inert = true;
    const description = document.createElement("p");
    description.id = `material-description-${material.id}`;
    description.textContent = material.description;
    detail.setAttribute("aria-describedby", description.id);
    const label = document.createElement("span");
    label.className = "book-open-label";
    label.textContent = "Открыть материал";
    detail.append(description, label);
    const volume = document.createElement("div");
    volume.className = "book-volume";
    volume.append(cover, detail);
    item.append(volume);
    return item;
  }

  function renderFormatLegend(catalog) {
    const list = document.querySelector("[data-format-list]");
    if (!list) return;
    list.replaceChildren();
    catalog.formats.filter((format) => format.showInLegend).forEach((format) => {
      const item = document.createElement("li");
      item.className = `format-book ${format.legendClass}`;
      const name = document.createElement("span");
      name.className = "format-book-spine";
      name.textContent = format.name;
      const description = document.createElement("span");
      description.className = "format-description";
      description.textContent = format.description;
      item.append(name, description);
      list.append(item);
    });
  }

  function renderHome(catalog) {
    const host = document.querySelector("[data-catalog-home]");
    if (!host) return;
    host.replaceChildren();
    const shelfObserver = "IntersectionObserver" in window
      && window.matchMedia("(prefers-reduced-motion: no-preference)").matches
      ? new IntersectionObserver((entries, observer) => {
        for (const { target, isIntersecting } of entries) {
          if (!isIntersecting) continue;
          target.classList.replace("shelf-awaiting-view", "shelf-first-view");
          observer.unobserve(target);
        }
      })
      : null;
    const sectionCount = document.querySelector("[data-section-count]");
    if (sectionCount) sectionCount.textContent = `${catalog.sections.length} разделов`;

    catalog.sections.slice().sort((a, b) => a.order - b.order).forEach((section) => {
      const published = activeMaterials(catalog, section.id);
      const featured = published.filter((material) => material.showOnHome)
        .sort((a, b) => a.homeOrder - b.homeOrder);
      const wrapper = document.createElement("section");
      wrapper.className = "shelf-section";
      wrapper.id = section.homeAnchor;
      wrapper.setAttribute("aria-labelledby", `section-title-${section.id}`);

      const heading = document.createElement("div");
      heading.className = "shelf-heading";
      const number = document.createElement("span");
      number.className = "shelf-index";
      number.textContent = String(section.order).padStart(2, "0");
      const headingCopy = document.createElement("div");
      const eyebrow = document.createElement("p");
      eyebrow.className = "eyebrow";
      eyebrow.textContent = section.eyebrow;
      const title = document.createElement("h3");
      title.id = `section-title-${section.id}`;
      title.textContent = section.name;
      headingCopy.append(eyebrow, title);
      const count = document.createElement("span");
      count.className = "shelf-caption";
      count.textContent = published.length
        ? (section.id === "scores" ? `${published.length} предметов` : `${published.length} ${getMaterialForm(published.length)}`)
        : "скоро";
      heading.append(number, headingCopy, count);
      wrapper.append(heading);

      if (section.displayMode === "exam-spines") {
        if (section.description) {
          const description = document.createElement("p");
          description.className = "shelf-description";
          description.textContent = section.description;
          wrapper.append(description);
        }
        const examWrap = document.createElement("div");
        examWrap.className = "exam-shelf-wrap";
        examWrap.dataset.examShelf = "";
        const left = document.createElement("button");
        left.className = "exam-shelf-arrow exam-shelf-arrow--left";
        left.type = "button";
        left.setAttribute("aria-label", "Прокрутить шкалы влево");
        left.dataset.scrollDirection = "-1";
        left.textContent = "‹";
        const bookshelf = document.createElement("div");
        bookshelf.className = "bookshelf bookshelf--exam";
        bookshelf.setAttribute("aria-label", `Шкалы перевода баллов по предметам ${catalog.exams[0]?.name || ""}`);
        bookshelf.setAttribute("role", "region");
        featured.forEach((material, index) => {
          const subject = catalog.subjects.find((entry) => entry.id === material.subjectId);
          const link = document.createElement("a");
          link.className = "exam-spine";
          link.href = materialLink(material);
          link.setAttribute("aria-label", material.title);
          const label = document.createElement("span");
          label.className = "exam-spine-label";
          label.textContent = material.scaleLabel || subject?.name || material.title;
          const position = document.createElement("span");
          position.className = "exam-spine-index";
          position.textContent = String(index + 1).padStart(2, "0");
          link.append(label, position);
          bookshelf.append(link);
        });
        const right = document.createElement("button");
        right.className = "exam-shelf-arrow exam-shelf-arrow--right";
        right.type = "button";
        right.setAttribute("aria-label", "Прокрутить шкалы вправо");
        right.dataset.scrollDirection = "1";
        right.textContent = "›";
        examWrap.append(left, bookshelf, right);
        wrapper.append(examWrap);
      } else {
        const bookshelf = document.createElement("div");
        bookshelf.className = `bookshelf${section.id === "informatics" ? " bookshelf--informatics" : ""}`;
        bookshelf.setAttribute("aria-label", `Материалы по разделу «${section.name}»`);
        if (featured.length) {
          featured.forEach((material, index) => {
            const card = createBookCard(material, catalog, index + 1);
            if (card instanceof HTMLElement) {
              card.style.setProperty("--shelf-book-delay", `${65 + Math.min(index, 5) * 30}ms`);
            }
            bookshelf.append(card);
          });
        } else {
          bookshelf.classList.add("bookshelf--empty");
          const empty = document.createElement("p");
          empty.className = "shelf-empty";
          empty.textContent = section.emptyMessage;
          bookshelf.append(empty);
        }
        wrapper.append(bookshelf);
      }

      if (section.catalogUrl) {
        const more = document.createElement("div");
        more.className = "shelf-more";
        const link = document.createElement("a");
        link.href = new URL(section.catalogUrl, siteRoot).href;
        link.append(document.createTextNode("Смотреть все материалы "));
        const arrow = document.createElement("span");
        arrow.setAttribute("aria-hidden", "true");
        arrow.textContent = "↗";
        link.append(arrow);
        more.append(link);
        wrapper.append(more);
      }
      if (shelfObserver) wrapper.classList.add("shelf-awaiting-view");
      host.append(wrapper);
      shelfObserver?.observe(wrapper);
    });
  }

  function renderSectionCatalog(catalog, host) {
    const sectionId = host.dataset.catalogSection;
    const section = catalog.sections.find((entry) => entry.id === sectionId);
    if (!section) return;

    document.title = `${section.name} — ТОЛКовая методичка`;
    host.setAttribute("aria-label", `Каталог материалов по разделу «${section.name}»`);

    const materials = activeMaterials(catalog, sectionId).sort((a, b) => a.order - b.order);
    const heading = document.querySelector(`[data-catalog-intro="${sectionId}"]`);
    if (heading) {
      heading.querySelector("[data-catalog-count]").textContent = `Полка ${String(section.order).padStart(2, "0")} · ${materials.length} ${getMaterialForm(materials.length)}`;
      heading.querySelector("[data-section-title]").textContent = section.name;
      heading.querySelector("[data-catalog-description]").textContent = section.catalogDescription || "";
      const backLink = heading.querySelector("[data-catalog-back]");
      if (backLink && section.homeAnchor) {
        backLink.href = new URL(`#${section.homeAnchor}`, siteRoot).href;
      }
    }

    host.replaceChildren();
    const formatOrder = section.catalogFormatOrder ?? [];
    const formats = [
      ...formatOrder.map((id) => catalog.formats.find((format) => format.id === id)).filter(Boolean),
      ...catalog.formats.filter((format) => !formatOrder.includes(format.id)),
    ];
    formats.forEach((format) => {
      const entries = materials.filter((material) => material.formatId === format.id);
      if (!entries.length) return;
      const group = document.createElement("section");
      group.className = "catalog-group";
      group.setAttribute("aria-labelledby", `catalog-group-${format.id}`);
      const title = document.createElement("h2");
      title.id = `catalog-group-${format.id}`;
      title.textContent = format.name;
      const bookshelf = document.createElement("div");
      bookshelf.className = "bookshelf";
      bookshelf.setAttribute("aria-label", `${format.name} по предмету ${section.name}`);
      entries.forEach((material) => bookshelf.append(createBookCard(material, catalog, material.order)));
      group.append(title, bookshelf);
      host.append(group);
    });
    heading?.classList.add("is-ready");
  }

  window.TOLK_CATALOG_READY = fetch(catalogUrl)
    .then((response) => {
      if (!response.ok) throw new Error(`Catalog request failed: ${response.status}`);
      return response.json();
    })
    .then((catalog) => {
      window.TOLK_CATALOG_DATA = catalog;
      renderHome(catalog);
      document.querySelectorAll("[data-catalog-section]").forEach((host) => renderSectionCatalog(catalog, host));
      renderFormatLegend(catalog);
      if (window.location.hash) {
        requestAnimationFrame(() => {
          document.getElementById(window.location.hash.slice(1))?.scrollIntoView();
        });
      }
      window.dispatchEvent(new CustomEvent("tolk:catalog-ready", { detail: catalog }));
      return catalog;
    })
    .catch((error) => {
      console.error("Unable to load the site catalog.", error);
      document.querySelectorAll("[data-catalog-home], [data-catalog-section]").forEach((host) => {
        const message = document.createElement("p");
        message.className = "shelf-empty";
        message.setAttribute("role", "alert");
        message.textContent = "Не удалось загрузить каталог. Обновите страницу.";
        host.append(message);
      });
      throw error;
    });
})();
