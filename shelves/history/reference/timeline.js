(() => {
  const $ = id => document.getElementById(id);
  const { periods, regions, links, cards } = JSON.parse($("timeline").textContent);
  const kinds = { e: "События", p: "Люди", c: "Культура" };
  const compact = matchMedia("(max-width: 55rem)");
  const wide = matchMedia("(min-width: 90rem)");
  const entries = new Map(cards.map(card => [card.name, card]));
  const overlaps = ([start, end], [from, to]) => start <= to && end >= from;
  for (const card of cards) {
    card.related = [];
    card.period = periods.findIndex(([, from, to]) => overlaps([from, to], card.ranges[0]));
  }
  for (const [a, b, reason] of links) {
    entries.get(a).related.push([b, reason]);
    entries.get(b).related.push([a, reason]);
  }

  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function button(text, action, className) {
    const node = element("button", text, className);
    node.type = "button";
    node.onclick = action;
    return node;
  }

  const state = { region: "", kind: "", period: "", selected: "" };
  // On phones the initial period is a view preference, not a search filter.
  let autoPeriod = true;
  function currentPeriod() {
    return compact.matches && autoPeriod && !$("query").value.trim() ? periods[0][0] : state.period;
  }
  const filters = [
    ["region", "Регион", ["Все регионы", ...regions.map(r => r[0])]],
    ["kind", "Показать", ["Всё", ...Object.values(kinds)]],
    ["period", "Период", ["Все периоды", ...periods.map(p => p[0])]]
  ];
  const controls = [];
  function change(key, value) {
    if (key === "period") autoPeriod = false;
    state[key] = value;
    render();
  }
  for (const [key, label, options] of filters) {
    const group = element("div", null, "filter");
    group.setAttribute("role", "group");
    group.setAttribute("aria-label", label);
    const caption = element("label", label);
    const select = element("select");
    select.id = key;
    caption.htmlFor = key;
    select.onchange = () => change(key, select.value);
    group.append(caption, select);
    options.forEach((text, i) => {
      const value = i ? text : "";
      select.add(new Option(text, value));
      const chip = button(text, () => change(key, value));
      group.append(chip);
      controls.push(() => chip.setAttribute("aria-pressed", state[key] === value));
    });
    controls.push(() => { select.value = key === "period" ? currentPeriod() : state[key]; });
    $("filters").append(group);
  }

  const toggle = button("Фильтры", () => {
    toggle.setAttribute("aria-expanded", toggle.getAttribute("aria-expanded") !== "true");
  }, "filter-toggle");
  toggle.setAttribute("aria-controls", "filters");
  toggle.setAttribute("aria-expanded", "false");
  $("filters").before(toggle);
  controls.push(() => {
    const active = [state.region, state.kind, state.period].filter(Boolean);
    toggle.textContent = ["Фильтры", ...active].join(" · ");
  });

  const trail = [];
  let opener;
  const waters = [
    ["Чёрное море", 34, 43], ["Средиземное море", 18, 34], ["Балтийское море", 19, 57],
    ["Северное море", 3, 56], ["Каспийское море", 51, 42], ["Красное море", 38, 21],
    ["Аравийское море", 65, 16], ["Бенгальский залив", 88, 15], ["Южно-Китайское море", 114, 14],
    ["Жёлтое море", 123, 35], ["Карибское море", -78, 16], ["Тихий океан", -85, -13],
    ["Атлантический океан", -21, 19], ["Гвинейский залив", 1, 3],
    ["Нил", 32.7, 25], ["Евфрат", 40.2, 35.3], ["Тигр", 44.4, 33.3],
    ["Дон", 41, 49], ["Волга", 49, 54], ["Днепр", 32, 49], ["Дунай", 23, 44],
    ["Рейн", 7.6, 49], ["Сена", 2.35, 48.85], ["Инд", 68.4, 27], ["Ганг", 84, 25.7],
    ["Хуанхэ", 111, 40.6], ["Янцзы", 114, 30.6], ["Нигер", -3, 16.7],
    ["Онон", 113, 50], ["Тибр", 12.5, 42], ["По", 10, 45]
  ];
  // The local Natural Earth SVG uses spherical Mercator, ten units per degree.
  const northing = lat => Math.asinh(Math.tan(lat * Math.PI / 180)) * 1800 / Math.PI;
  function mapLocation({ lon, lat, place }) {
    const x = (lon + 180) * 10;
    const y = 1800 - northing(lat);
    $("terrain").setAttribute("transform", `translate(${200 - x} ${105 - y})`);
    $("place").textContent = place;
    const map = $("map");
    map.querySelectorAll("text").forEach(label => label.remove());
    const { width, height } = map.viewBox.baseVal;
    const occupied = [map.querySelector(".area").getBBox()];
    for (const [name, east, north] of waters) {
      const cx = 200 + (east - lon) * 10;
      const cy = 105 + northing(lat) - northing(north);
      if (cx < 0 || cx > width || cy < 0 || cy > height) continue;
      const label = document.createElementNS(map.namespaceURI, "text");
      label.setAttribute("x", cx);
      label.setAttribute("y", cy + 4);
      label.textContent = name;
      map.append(label);
      const box = label.getBBox();
      // Keep the anchor within the middle half of a label near the map edge.
      const dx = Math.max(6 - box.x, Math.min(0, width - 6 - box.x - box.width));
      if (Math.abs(dx) <= box.width / 4) {
        label.setAttribute("x", cx + dx);
        box.x += dx;
      }
      const outside = box.x < 6 || box.x + box.width > width - 6 ||
        box.y < 6 || box.y + box.height > height - 6;
      const overlaps = occupied.some(r => box.x < r.x + r.width + 4 && r.x < box.x + box.width + 4 &&
        box.y < r.y + r.height + 4 && r.y < box.y + box.height + 4);
      if (outside || overlaps) label.remove();
      else occupied.push(box);
    }
  }

  function contemporaries(entry) {
    const section = $("sameTime");
    section.replaceChildren(element("h3", "Что происходило в это время"));
    let approximate = entry.approx;
    regions.forEach(([region], index) => {
      if (index === entry.region) return;
      const candidates = cards.filter(other => other.region === index &&
        entry.ranges.some(span => other.ranges.some(otherSpan => overlaps(span, otherSpan))));
      if (!candidates.length) return;
      // Prefer a specific event over a long era, and avoid repeating a related card.
      function score(other) {
        const related = entry.related.some(([name]) => name === other.name);
        const duration = Math.min(...other.ranges.map(([a, b]) => b - a));
        return duration + (related ? 10000 : 0) + (other.kind === "p" ? 500 : 0);
      }
      const other = candidates.sort((a, b) => score(a) - score(b))[0];
      approximate ||= other.approx;
      const link = button(`${other.name} · ${other.date}`, () => {
        trail.push(entry.name);
        show(other.name);
      });
      const row = element("div", null, "parallel");
      row.append(element("span", region), link);
      section.append(row);
    });
    if (section.children.length === 1) {
      section.append(element("p", "В справочнике пока нет карточек других регионов с совпадающими датами.", "note"));
    } else if (approximate) {
      section.append(element("p", "Некоторые даты приблизительны. Совпадение периодов не означает, что события произошли в один год.", "note"));
    }
  }

  function show(name, trigger) {
    if (trigger) {
      opener = trigger;
      trail.length = 0;
    }
    state.selected = name;
    const entry = entries.get(name);
    const dialog = $("card");
    dialog.style.setProperty("--region", regions[entry.region][1]);
    $("back").hidden = !trail.length;
    $("date").textContent = entry.date;
    $("title").textContent = name;
    $("about").textContent = { e: "Что произошло", p: "Люди в истории", c: "О чём речь" }[entry.kind];
    $("description").textContent = entry.text;
    $("why").textContent = entry.why;
    contemporaries(entry);
    $("extra").replaceChildren();
    if (entry.fact) $("extra").append(element("h3", "Интересный факт"), element("p", entry.fact, "fact"));
    if (entry.scheme) {
      const [caption, style, items] = entry.scheme;
      const list = element("ul", null, "scheme " + style);
      items.forEach(text => list.append(element("li", text)));
      $("extra").append(element("h3", caption), list);
    }
    $("links").replaceChildren();
    if (entry.related.length) $("links").append(element("h3", "Связанные карточки"));
    for (const [other, reason] of entry.related) {
      $("links").append(element("p", reason + ".", "note"),
        button(`${other} · ${entries.get(other).date}`, () => {
          trail.push(name);
          show(other);
        }));
    }
    if (!dialog.open) dialog.showModal();
    mapLocation(entry);
    dialog.scrollTop = 0;
    $("title").focus({ preventScroll: true });
  }
  $("back").onclick = () => show(trail.pop());
  $("card").onclick = event => {
    if (event.target !== $("card")) return;
    const rect = $("card").getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right ||
        event.clientY < rect.top || event.clientY > rect.bottom) $("card").close();
  };
  $("card").onclose = () => {
    const index = opener.dataset.entry;
    const container = opener.closest("#results") ? $("results") : $("view");
    render();
    const target = [...container.querySelectorAll("[data-entry]")].find(b => b.dataset.entry === index);
    (target || $("query")).focus({ preventScroll: true });
  };

  function item(entry, result = false) {
    const { name, region, date, related } = entry;
    const label = result ? `${name} · ${regions[region][0]}` : name;
    const node = button("", () => show(name, node), "item");
    node.append(element("span", date, "item-date"), label);
    node.dataset.entry = name;
    const hints = [label, date];
    if (entry.fact) hints.push("есть интересный факт");
    if (related.length) hints.push("есть связи");
    const mark = element("span", (entry.fact ? " ★" : "") + (related.length ? " ↔" : ""), "mark");
    mark.setAttribute("aria-hidden", "true");
    node.append(mark);
    if (state.selected === name) {
      node.classList.add("selected");
      hints.push("выбрано");
    } else if (related.some(([target]) => target === state.selected)) {
      node.classList.add("related");
      hints.push("связано с выбранным");
    }
    node.setAttribute("aria-label", hints.join(", "));
    return node;
  }

  let expandedFrom = 0;
  function zoom(i) {
    if (!state.period && i >= 0) expandedFrom = i;
    change("period", periods[i]?.[0] || "");
    const target = i < 0 ? $("view").querySelector(`[data-period="${expandedFrom}"]`) : $("view");
    (target || $("query")).focus();
  }

  const normalize = text => text.toLowerCase().replaceAll("ё", "е").replace(/[’']/g, "").trim();
  function dateQuery(text) {
    const query = text.replace(/[.\s]/g, "").replaceAll("х", "x").replaceAll("і", "i");
    const bc = query.endsWith("донэ") || query.startsWith("-");
    const value = query.replace(/^-|(?:до)?нэ$/g, "");
    const century = value.match(/^(\d+|[ivxl]+)(?:век|в)$/);
    if (century) {
      const roman = ["", "i", "ii", "iii", "iv", "v", "vi", "vii", "viii", "ix", "x",
        "xi", "xii", "xiii", "xiv", "xv", "xvi", "xvii", "xviii", "xix", "xx"];
      const n = Number(century[1]) || roman.indexOf(century[1]);
      if (n < 1) return [];
      return bc ? [[-100 * n, -100 * n + 99]] : [[100 * n - 99, 100 * n]];
    }
    if (!/^\d+(?:г|год)?$/.test(value)) return null;
    const year = parseInt(value, 10);
    if (!year) return [];
    if (bc) return [[-year, -year]];
    return periods[0][1] < 0 && !query.endsWith("нэ") ? [[year, year], [-year, -year]] : [[year, year]];
  }
  function render() {
    controls.forEach(update => update());
    const query = normalize($("query").value);
    // In the overview each card occurs once. A period filter includes overlapping dates.
    const periodName = currentPeriod();
    const selected = periods.find(([label]) => label === periodName);
    const visible = cards.filter(e =>
      (!state.kind || state.kind === kinds[e.kind]) &&
      (!state.region || state.region === regions[e.region][0]) &&
      (!selected || e.ranges.some(span => overlaps(span, selected.slice(1)))));
    const dates = dateQuery(query);
    const inPeriod = dates?.filter(span => !selected || overlaps(span, selected.slice(1)));
    const matches = !query ? [] : visible.filter(e => dates
      ? inPeriod.some(span => e.ranges.some(range => overlaps(span, range) && (!selected || overlaps(range, selected.slice(1)))))
      : normalize(`${e.name} ${e.text} ${e.date} ${e.place} ${e.why}`).includes(query));
    const rank = e => dates ? Math.min(...e.ranges.map(([a, b]) => b - a))
      : normalize(e.name) === query ? 0 : normalize(e.name).includes(query) ? 1 : 2;
    matches.sort((a, b) => rank(a) - rank(b));
    $("results").replaceChildren(...matches.map(e => item(e, true)));
    $("clear").hidden = !state.selected;
    $("reset").hidden = !($("query").value || Object.values(state).some(Boolean) || (!autoPeriod && compact.matches));
    const status = [];
    if (query) status.push(matches.length ? `Найдено: ${matches.length}.` : "Ничего не найдено. Измените запрос или фильтры.");
    if (dates?.length === 2) status.push("Поиск по обеим эрам. Для уточнения добавьте «до н. э.» или «н. э.».");
    else if (state.kind || state.region || state.period) status.push(`Карточек: ${visible.length}.`);
    if (state.selected) {
      status.push(`Выбрано: «${state.selected}».`);
      if (visible.some(e => e.related.some(([name]) => name === state.selected))) {
        status.push("Пунктиром отмечены связанные карточки.");
      }
    }
    $("status").textContent = status.join(" ");
    const view = $("view");
    view.replaceChildren();
    const grid = wide.matches && !state.region && !periodName;
    if (periodName) {
      const i = periods.findIndex(p => p[0] === periodName);
      const bar = element("div", null, "bar");
      const prev = button("← Раньше", () => zoom(i - 1));
      const next = button("Позже →", () => zoom(i + 1));
      prev.disabled = i === 0;
      next.disabled = i === periods.length - 1;
      if (!compact.matches) bar.append(button("Все периоды", () => zoom(-1)));
      bar.append(prev, next);
      view.append(bar);
    }
    const layout = element("div", null, grid ? "grid" : "stack");
    const columns = regions.map((_, j) => j).filter(j => visible.some(e => e.region === j));
    if (grid) {
      layout.style.setProperty("--columns", columns.length || 1);
      layout.append(element("div"));
      for (const index of columns) {
        const [region, color] = regions[index];
        const head = element("div", region, "head");
        head.style.setProperty("--region", color);
        layout.append(head);
      }
    }
    periods.forEach(([period], i) => {
      if (periodName && period !== periodName) return;
      const rows = visible.filter(e => periodName || e.period === i);
      if (!rows.length) return;
      const heading = element("div", null, "when");
      heading.append(element("h2", period));
      if (!periodName && !compact.matches) {
        const expand = button("Открыть период", () => zoom(i), "zoom");
        expand.dataset.period = i;
        expand.setAttribute("aria-label", `Открыть период: ${period}`);
        heading.append(expand);
      }
      layout.append(heading);
      regions.forEach(([region, color], j) => {
        if (!columns.includes(j)) return;
        const list = rows.filter(e => e.region === j);
        if (!list.length && !grid) return;
        const cell = element("section", null, "cell");
        cell.style.setProperty("--region", color);
        cell.setAttribute("aria-label", `${period}, ${region}`);
        if (!grid) cell.append(element("h3", region));
        for (const entry of list) {
          const node = item(entry);
          if (matches.includes(entry)) node.classList.add("match");
          cell.append(node);
        }
        if (!list.length) cell.append(element("span", "—", "note"));
        layout.append(cell);
      });
    });
    view.append(layout);
  }
  $("query").oninput = render;
  $("query").onkeydown = event => {
    if (event.key !== "Enter" || event.isComposing) return;
    event.preventDefault();
    $("results").querySelector("button")?.click();
  };
  $("reset").onclick = () => {
    autoPeriod = true;
    for (const key of Object.keys(state)) state[key] = "";
    $("query").value = "";
    render();
    $("query").focus();
  };
  $("clear").onclick = () => {
    change("selected", "");
    $("query").focus();
  };
  wide.addEventListener("change", render);
  compact.addEventListener("change", render);
  render();
})();
