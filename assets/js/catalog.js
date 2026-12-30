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

  const pythonAlias = /^(?:python3|п(?:и|ай)тон(?:а|у|ом|е)?)$/u;
  const searchWords = (value) => ((value || "").toLowerCase()
    .normalize("NFD").replace(/(\p{Script=Latin})\p{M}+/gu, "$1").normalize("NFC")
    .replaceAll("ё", "е")
    .replace(/(егэ|огэ)(?=\d)/gu, "$1 ")
    .match(/[\p{L}\p{N}]+/gu) || [])
    .map((word) => pythonAlias.test(word) ? "python" : word);
  const queryTerms = (value) => {
    const words = searchWords(value);
    return words.includes("python") ? words.filter((word) => word !== "на" && word !== "в") : words;
  };

  function mountSearchFilter(select) {
    const label = select.parentElement;
    const wrapper = document.createElement("div");
    wrapper.className = "library-search-filter";
    const name = document.createElement("span");
    name.id = `${select.id}-label`;
    name.textContent = label.firstChild.textContent.trim();
    const trigger = document.createElement("button");
    trigger.type = "button";
    trigger.id = `${select.id}-trigger`;
    trigger.className = "library-search-filter-trigger";
    trigger.setAttribute("aria-labelledby", `${name.id} ${trigger.id}`);
    trigger.setAttribute("aria-haspopup", "listbox");
    trigger.setAttribute("aria-expanded", "false");
    const list = document.createElement("div");
    list.id = `${select.id}-options`;
    list.className = "library-search-filter-options";
    list.setAttribute("role", "listbox");
    list.setAttribute("aria-labelledby", name.id);
    list.hidden = true;
    trigger.setAttribute("aria-controls", list.id);
    select.hidden = true;
    label.replaceWith(wrapper);
    wrapper.append(name, select, trigger, list);

    const options = Array.from(select.options, (option) => {
      const button = document.createElement("button");
      button.type = "button";
      button.tabIndex = -1;
      button.textContent = option.label;
      button.setAttribute("role", "option");
      button.addEventListener("click", () => {
        select.value = option.value;
        sync();
        close(true);
        select.dispatchEvent(new Event("change", { bubbles: true }));
      });
      list.append(button);
      return button;
    });

    function sync() {
      trigger.textContent = select.selectedOptions[0].label;
      options.forEach((button, index) => button.setAttribute("aria-selected", String(index === select.selectedIndex)));
    }

    function close(restoreFocus = false) {
      list.hidden = true;
      trigger.setAttribute("aria-expanded", "false");
      if (restoreFocus) trigger.focus({ preventScroll: true });
    }

    function open() {
      list.hidden = false;
      trigger.setAttribute("aria-expanded", "true");
      options[select.selectedIndex].focus({ preventScroll: true });
      options[select.selectedIndex].scrollIntoView({ block: "nearest" });
    }

    trigger.addEventListener("click", () => list.hidden ? open() : close());
    wrapper.addEventListener("keydown", (event) => {
      const { key } = event;
      if (key === "Escape" && !list.hidden) {
        event.preventDefault();
        event.stopPropagation();
        close(true);
      } else if (["ArrowDown", "ArrowUp", "Home", "End"].includes(key)) {
        event.preventDefault();
        if (list.hidden) {
          open();
          return;
        }
        const index = options.indexOf(document.activeElement);
        const next = { ArrowDown: index + 1, ArrowUp: index - 1, Home: 0, End: options.length - 1 }[key];
        options[Math.max(0, Math.min(next, options.length - 1))].focus();
      }
    });
    wrapper.addEventListener("focusout", (event) => {
      if (event.relatedTarget && !wrapper.contains(event.relatedTarget)) close();
    });
    document.addEventListener("pointerdown", (event) => {
      if (!wrapper.contains(event.target)) close();
    });
    sync();
    return sync;
  }

  function initLibrarySearch(catalog) {
    const search = document.querySelector("[data-library-search]");
    if (!search) return;

    const form = search.querySelector("form");
    const input = search.querySelector("input");
    const clear = search.querySelector('[type="reset"]');
    const panel = search.querySelector(".library-search-panel");
    const allResults = search.querySelector("[data-search-all-results]");
    const fullPage = search.hasAttribute("data-library-search-page");
    const filters = search.querySelector(".library-search-filters");
    const subjectFilter = search.querySelector("#library-subject");
    const formatFilter = search.querySelector("#library-format");
    const status = search.querySelector("[role='status']");
    const results = search.querySelector("ul");
    const previewCount = 5;
    const names = (entries) => new Map(entries.map(({ id, name }) => [id, name]));
    const subjects = names(catalog.subjects);
    const exams = names(catalog.exams);
    const formats = new Map(catalog.formats.map((format) => [format.id, format]));
    const materials = activeMaterials(catalog).map((material) => {
      const subject = subjects.get(material.subjectId);
      const format = formats.get(material.formatId);
      const title = searchWords(material.title);
      const metadata = searchWords([
        ...(material.keywords || []), subject, format.name, material.language,
        material.coverNote, exams.get(material.examId),
        material.formatId === "score-scale" ? "конвертер баллов перевести баллы" : "",
      ].join(" "));
      return { material, subject, format, title, metadata, description: searchWords(material.description) };
    });
    const total = document.querySelector("[data-library-search-count]");
    if (total) {
      const count = materials.length;
      const noun = getMaterialForm(count);
      if (fullPage) {
        const number = document.createElement("span");
        number.className = "library-search-count-number";
        number.textContent = count;
        total.replaceChildren("Сейчас в библиотеке ", number, ` ${noun}.`);
      } else {
        total.textContent = ` (${count} ${noun})`;
      }
    }

    const fillFilter = (select, options) => {
      for (const [id, name] of options.sort(([, a], [, b]) => a.localeCompare(b, "ru"))) {
        select.add(new Option(name, id));
      }
    };
    fillFilter(subjectFilter, [...new Map(materials.map(({ material, subject }) => [material.subjectId, subject]))]);
    fillFilter(formatFilter, [...new Map(materials.map(({ format }) => [format.id, format.name]))]);
    if (fullPage) {
      const params = new URLSearchParams(location.search);
      input.value = params.get("q") || "";
      subjectFilter.value = params.get("subject") || "";
      formatFilter.value = params.get("format") || "";
      for (const select of [subjectFilter, formatFilter]) {
        if (select.selectedIndex < 0) select.selectedIndex = 0;
      }
      document.querySelector("[data-search-load]").hidden = true;
    }
    const syncSubject = mountSearchFilter(subjectFilter);
    const syncFormat = mountSearchFilter(formatFilter);

    function resultsUrl() {
      const url = new URL("search.html", siteRoot);
      for (const [name, value] of new FormData(form)) {
        if (value.trim()) url.searchParams.set(name, value.trim());
      }
      return url;
    }

    const hasPrefix = (words, term) => words.some((word) => word.startsWith(term)
      || (word === "python" && term.length >= 2
        && ["питон", "пайтон", "python3"].some((alias) => alias.startsWith(term))));
    const rank = (entry, terms) => {
      let score = 0;
      for (const term of terms) {
        if (entry.title.includes(term)) score += 12;
        else if (hasPrefix(entry.title, term)) score += 10;
        else if (entry.metadata.includes(term)) score += 8;
        else if (hasPrefix(entry.metadata, term)) score += 5;
        else if (entry.description.includes(term)) score += 3;
        else if (term.length >= 3 && /^\p{L}+$/u.test(term) && hasPrefix(entry.description, term)) score += 1;
        else return 0;
      }
      return score;
    };

    function createResult({ material, subject, format }) {
      const item = document.createElement("li");
      const link = document.createElement("a");
      link.className = "library-search-result";
      link.href = materialLink(material);
      const label = document.createElement("span");
      label.className = "library-search-label";
      const svgNS = "http://www.w3.org/2000/svg";
      const icon = document.createElementNS(svgNS, "svg");
      icon.setAttribute("class", `library-search-icon ${format.cardClass}`);
      icon.setAttribute("aria-hidden", "true");
      icon.setAttribute("focusable", "false");
      const use = document.createElementNS(svgNS, "use");
      use.setAttribute("href", "#format-book-icon");
      icon.append(use);
      const title = document.createElement("span");
      title.className = "library-search-title";
      title.id = `search-title-${material.id}`;
      title.textContent = material.title;
      const meta = document.createElement("span");
      meta.className = "library-search-meta";
      meta.id = `search-meta-${material.id}`;
      meta.textContent = [subject, format.name, material.coverNote || material.language].filter(Boolean).join(" · ");
      const description = document.createElement("span");
      description.className = "library-search-description";
      description.id = `search-description-${material.id}`;
      description.textContent = material.description;
      link.setAttribute("aria-labelledby", `${title.id} ${meta.id}`);
      link.setAttribute("aria-describedby", description.id);
      label.append(icon, title, meta);
      link.append(label, description);
      item.append(link);
      return item;
    }

    function render() {
      const terms = queryTerms(input.value);
      const active = terms.length > 0;
      panel.hidden = !fullPage && !active;
      filters.hidden = !active;
      clear.hidden = !input.value;
      if (!active) {
        subjectFilter.value = formatFilter.value = "";
        syncSubject();
        syncFormat();
        results.replaceChildren();
        status.textContent = fullPage ? "Введите название, тему или номер задания." : "";
        if (allResults) allResults.hidden = true;
        if (fullPage) history.replaceState(null, "", resultsUrl());
        return;
      }

      const hits = materials
        .filter(({ material }) => (!subjectFilter.value || material.subjectId === subjectFilter.value)
          && (!formatFilter.value || material.formatId === formatFilter.value))
        .map((entry) => ({ entry, score: rank(entry, terms) }))
        .filter(({ score }) => score > 0)
        .sort((a, b) => b.score - a.score || a.entry.material.title.localeCompare(b.entry.material.title, "ru"));
      if (allResults) {
        allResults.hidden = hits.length === 0;
        allResults.href = resultsUrl();
      }
      if (fullPage) history.replaceState(null, "", resultsUrl());
      const visibleHits = fullPage ? hits : hits.slice(0, previewCount);
      results.replaceChildren(...visibleHits.map(({ entry }) => createResult(entry)));
      results.scrollTop = 0;
      status.textContent = hits.length ? `Найдено: ${hits.length} ${getMaterialForm(hits.length)}.`
        : "Ничего не найдено. Попробуйте другой запрос или измените фильтры.";
    }

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      if (!fullPage && queryTerms(input.value).length) location.assign(resultsUrl());
    });
    form.addEventListener("reset", (event) => {
      event.preventDefault();
      input.value = "";
      render();
      input.focus();
    });
    input.addEventListener("input", render);
    if (!fullPage) {
      for (const event of ["focus", "click"]) {
        input.addEventListener(event, () => {
          if (panel.hidden) render();
        });
      }
      const dismissPreview = (target) => {
        if (target && !search.contains(target)) panel.hidden = true;
      };
      document.addEventListener("pointerdown", (event) => dismissPreview(event.target));
      search.addEventListener("focusout", (event) => dismissPreview(event.relatedTarget));
      search.addEventListener("keydown", (event) => {
        if (event.key !== "Escape" || panel.hidden) return;
        event.preventDefault();
        input.focus({ preventScroll: true });
        panel.hidden = true;
      });
    }
    filters.addEventListener("change", render);
    search.hidden = false;
    render();
  }

  // Мягкие переносы только для обложек, включая браузеры без русского словаря.
  const coverWords = new Map([
    "мно-жители", "Квад-ратные", "Обыкно-венные", "сокра-щённого", "умно-жения",
    "Умно-жение", "Матема-тический", "Перио-дическая", "Хими-ческий", "Наследо-вание",
    "Эко-системы", "Морфоло-гический", "Prep-ositions", "Preposi-ciones", "exclama-ciones",
    "Pronom-bres", "Лога-рифмы", "приве-дения", "Пропор-ции", "урав-нения",
    "Сколь-зящее", "Логи-ческие", "выра-жения", "Логи-ческий", "Стро-ковый", "наклон-ная"
  ].map(word => [word.replace("-", ""), word.replace("-", "\u00ad")]));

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

    const displayTitle = material.coverTitle || material.title;
    const title = document.createElement("span");
    title.className = "book-title";
    if (displayTitle.length > 22) title.classList.add("book-title--long");
    displayTitle.split("\n").forEach((line, i) => {
      if (i) title.append(document.createElement("br"));
      title.append(line.replace(/\p{L}+/gu, word => coverWords.get(word) || word));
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

  function appendArrivalText(element, text) {
    for (const part of text.split(/(№\s*\d+(?:\/\d+)?)/)) {
      if (/^№\s*\d/.test(part)) {
        const number = document.createElement("span");
        number.className = "case-number";
        number.textContent = part;
        element.append(number);
      } else {
        element.append(part);
      }
    }
  }

  function createArrivalBook(material, catalog) {
    const item = document.createElement("div");
    item.className = "book-item arrival-book";

    const volume = document.createElement("div");
    volume.className = "book-volume";

    const cover = document.createElement("a");
    cover.className = "book book--arrival book-cover";
    cover.href = materialLink(material);
    cover.setAttribute("aria-label", `Открыть материал: ${material.title}`);

    const inner = document.createElement("span");
    inner.className = "arrival-cover-inner";
    const series = document.createElement("span");
    series.className = "arrival-cover-series";
    series.textContent = material.coverSeries
      || catalog.subjects.find((entry) => entry.id === material.subjectId)?.name
      || "";
    const title = document.createElement("span");
    title.className = "arrival-cover-title";
    appendArrivalText(title, material.coverTitle || material.title);

    const evidence = document.createElement("span");
    evidence.className = "arrival-cover-evidence";
    (material.coverArt || []).forEach((src) => {
      const image = document.createElement("img");
      image.src = new URL(src, siteRoot).href;
      image.alt = "";
      evidence.append(image);
    });

    const marks = document.createElement("span");
    marks.className = "arrival-cover-marks";
    (material.coverMarks || []).forEach((text) => {
      const mark = document.createElement("span");
      appendArrivalText(mark, text);
      marks.append(mark);
    });

    const lead = document.createElement("span");
    lead.className = "arrival-cover-lead";
    lead.textContent = material.coverLead || "";
    inner.append(series, title, evidence, marks, lead);
    cover.append(inner);
    volume.append(cover);
    item.append(volume);
    return item;
  }

  function createArrivalCard(material, catalog) {
    const card = document.createElement("article");
    card.className = "arrival-feature";
    card.setAttribute("aria-label", material.title);
    card.append(createArrivalBook(material, catalog));

    const copy = document.createElement("div");
    copy.className = "arrival-copy";
    const eyebrow = document.createElement("p");
    eyebrow.className = "eyebrow";
    eyebrow.textContent = material.coverSeries
      || catalog.subjects.find((entry) => entry.id === material.subjectId)?.name
      || "";
    const title = document.createElement("h4");
    title.className = "arrival-copy-title";
    appendArrivalText(title, material.title);
    copy.append(eyebrow, title);
    (material.description || "").split(/\n\s*\n/).filter(Boolean).forEach((text) => {
      const paragraph = document.createElement("p");
      paragraph.className = "arrival-copy-description";
      appendArrivalText(paragraph, text);
      copy.append(paragraph);
    });
    const link = document.createElement("a");
    link.className = "arrival-open";
    link.href = materialLink(material);
    link.append(document.createTextNode("Начать расследование "));
    const arrow = document.createElement("span");
    arrow.setAttribute("aria-hidden", "true");
    arrow.textContent = "↗";
    link.append(arrow);
    copy.append(link);
    card.append(copy);
    return card;
  }

  function renderFeaturedArrival(catalog, host, observer) {
    const arrival = catalog.featuredArrival;
    if (!arrival?.enabled || !Array.isArray(arrival.materialIds)) return;
    const byId = new Map(catalog.materials.map((material) => [material.id, material]));
    const materials = arrival.materialIds.map((id) => byId.get(id)).filter(Boolean);
    if (!materials.length) return;

    const wrapper = document.createElement("section");
    wrapper.className = "shelf-section shelf-section--arrival";
    wrapper.id = "special-arrival";
    wrapper.setAttribute("aria-labelledby", "section-title-special-arrival");

    const heading = document.createElement("div");
    heading.className = "shelf-heading";
    const snowflake = document.createElement("span");
    snowflake.className = "shelf-index shelf-index--snowflake";
    snowflake.setAttribute("aria-hidden", "true");
    snowflake.innerHTML = `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" focusable="false">
      <path d="M16 2v28M3.9 9l24.2 14M3.9 23l24.2-14"/>
      <path d="m16 6-3 3m3-3 3 3M16 26l-3-3m3 3 3-3M6.6 11.5l.4-4.2m-.4 4.2 4.1-.8M25.4 20.5l-.4 4.2m.4-4.2-4.1.8M6.6 20.5l4.1.8m-4.1-.8.4 4.2M25.4 11.5l-4.1-.8m4.1.8-.4-4.2"/>
    </svg>`;
    const headingCopy = document.createElement("div");
    const eyebrow = document.createElement("p");
    eyebrow.className = "eyebrow";
    eyebrow.textContent = arrival.eyebrow || "Новое";
    const title = document.createElement("h3");
    title.id = "section-title-special-arrival";
    title.textContent = arrival.label || "Специальное поступление";
    headingCopy.append(eyebrow, title);
    const count = document.createElement("span");
    count.className = "shelf-caption";
    count.textContent = `${materials.length} ${getMaterialForm(materials.length)}`;
    heading.append(snowflake, headingCopy, count);
    wrapper.append(heading);

    materials.forEach((material) => wrapper.append(createArrivalCard(material, catalog)));
    if (observer) wrapper.classList.add("shelf-awaiting-view");
    host.append(wrapper);
    observer?.observe(wrapper);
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
    const visibleSections = catalog.sections.filter((section) => section.showOnHome !== false);
    const sectionCount = document.querySelector("[data-section-count]");
    if (sectionCount) sectionCount.textContent = `${visibleSections.length} разделов`;

    renderFeaturedArrival(catalog, host, shelfObserver);

    visibleSections.slice().sort((a, b) => a.order - b.order).forEach((section) => {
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

      if (section.catalogUrl && section.id !== "chemistry") {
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

    document.title = `${section.name} — Толковая методичка`;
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
      initLibrarySearch(catalog);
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
      const searchStatus = document.querySelector("[data-search-load]");
      if (searchStatus) {
        searchStatus.hidden = false;
        searchStatus.textContent = "Не удалось загрузить каталог. Обновите страницу.";
      }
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
