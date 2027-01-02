"use strict";

const byId = id => document.getElementById(id);
const mobileLayout = matchMedia("(max-width: 600px)");
const narrowLayout = matchMedia("(max-width: 360px)");
const titles = { flash: "Карточки", quiz: "Выбрать вариант", match: "Найти пары" };
let periods = [];
let pool = [];
let queue = [];
let missed = new Set();
let total = 0;
let completed = 0;
let round = 0;
let direction = "event";
let mode = "mixed";
let flashFaceFrame = 0;

function shuffled(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// The dictionary keeps display dates separate from signed chronological years.
function overlaps(a, b) {
  const [start, end] = a.yearSpan;
  const [otherStart, otherEnd] = b.yearSpan;
  return start <= otherEnd && otherStart <= end;
}

function button(parent, label, style, action) {
  const el = document.createElement("button");
  el.type = "button";
  el.className = style;
  el.textContent = label;
  el.onclick = action;
  parent.append(el);
  return el;
}

// Без активной тренировки ссылка на задание или отчёт открывает настройки.
if (/^#s\d+$/.test(location.hash)) history.replaceState(history.state, "", "#s1");

function show(screen, heading) {
  closeHint();
  for (const id of ["setup", "study", "result"]) byId(id).hidden = id !== screen;
  for (const step of document.querySelectorAll(".step-line [data-screen]")) {
    const active = step.dataset.screen === screen;
    step.classList.toggle("active", active);
    if (active) step.setAttribute("aria-current", "step");
    else step.removeAttribute("aria-current");
  }
  // Keep the title visible on ordinary pages; only reposition if the new task
  // would otherwise be off-screen. Do not manufacture extra page height.
  const hash = "#s" + (["setup", "study", "result"].indexOf(screen) + 1);
  if (location.hash !== hash) history.replaceState(history.state, "", hash);
  const title = byId(heading || "mode-title");
  title.tabIndex = -1;
  title.focus({preventScroll: true});
  const scroller = title.closest(".site-board-scroll");
  if (document.fullscreenElement) {
    document.fullscreenElement.scrollTo({top: 0, behavior: "instant"});
  } else if (scroller) {
    scroller.scrollTo({top: 0, behavior: "instant"});
  } else if (screen === "setup") {
    window.scrollTo({top: 0, behavior: "instant"});
  } else if (screen === "result") {
    revealStudyStart(title);
  }
}

function revealStudyStart(title, fitActions = false, entering = false) {
  if (document.fullscreenElement || document.documentElement.classList.contains("site-board")) return;
  const r = title.getBoundingClientRect();
  const app = byId("app");
  const dock = byId("study-dock").getBoundingClientRect();
  const appTop = app.getBoundingClientRect().top;
  if (entering) {
    const top = dock.bottom + window.scrollY <= innerHeight - 8 ? 0 : Math.max(0, appTop + window.scrollY - 12);
    window.scrollTo({top, behavior: "instant"});
    return;
  }
  // Preserve the page position if the question and primary action fit.
  if (appTop >= 0 && r.top >= 8 && r.bottom <= innerHeight - 8 &&
      (!fitActions || dock.bottom <= innerHeight || appTop <= 12)) return;
  const top = app.getBoundingClientRect().top + window.scrollY - 12;
  window.scrollTo({top: Math.max(0, top), behavior: "instant"});
}

function setup() {
  byId("status").textContent = "";
  show("setup", "setup-title");
}

function selectedPeriod() {
  return periods.find(period => period.id === byId("period").value);
}

// The native select stays the source of truth, including existing training logic.
const periodSelect = byId("period");
const periodControl = periodSelect.parentElement;
const periodTrigger = document.createElement("button");
const periodList = document.createElement("div");
periodTrigger.type = "button";
periodTrigger.className = "filter-trigger";
periodTrigger.id = "period-trigger";
periodTrigger.setAttribute("aria-labelledby", "period-label period-trigger");
periodTrigger.setAttribute("aria-haspopup", "listbox");
periodTrigger.setAttribute("aria-expanded", "false");
periodTrigger.setAttribute("aria-controls", "period-options");
periodTrigger.disabled = true;
periodTrigger.textContent = "Загрузка периодов…";
periodList.className = "filter-options";
periodList.id = "period-options";
periodList.setAttribute("role", "listbox");
periodList.setAttribute("aria-labelledby", "period-label");
periodList.hidden = true;
periodControl.append(periodTrigger, periodList);
periodControl.classList.add("custom-period");
periodSelect.hidden = true;
byId("period-label").htmlFor = periodTrigger.id;
const usePopover = typeof periodList.showPopover === "function";
if (usePopover) periodList.setAttribute("popover", "manual");

function closePeriod(restore = false) {
  if (periodList.hidden) return;
  if (usePopover && periodList.matches(":popover-open")) periodList.hidePopover();
  periodList.hidden = true;
  periodTrigger.setAttribute("aria-expanded", "false");
  if (restore) periodTrigger.focus({preventScroll: true});
}
function focusPeriod(index) {
  const item = periodList.children[index];
  if (!item) return;
  item.focus({preventScroll: true});
  const r = item.getBoundingClientRect(), l = periodList.getBoundingClientRect();
  if (r.top < l.top) periodList.scrollTop += r.top - l.top;
  else if (r.bottom > l.bottom) periodList.scrollTop += r.bottom - l.bottom;
}
function positionPeriod() {
  if (periodList.hidden) return;
  const r = periodTrigger.getBoundingClientRect();
  const below = innerHeight - r.bottom - 8, above = r.top - 8;
  const up = below < Math.min(periodList.scrollHeight, 180) && above > below;
  const height = Math.max(44, Math.min(320, up ? above : below));
  periodList.style.maxHeight = height + "px";
  if (usePopover) {
    periodList.style.width = r.width + "px";
    periodList.style.left = r.left + "px";
    periodList.style.top = up ? "auto" : r.bottom + 4 + "px";
    periodList.style.bottom = up ? innerHeight - r.top + 4 + "px" : "auto";
  } else periodList.toggleAttribute("data-up", up);
}
function openPeriod() {
  if (periodTrigger.disabled || !periodList.children.length) return;
  periodList.hidden = false;
  periodTrigger.setAttribute("aria-expanded", "true");
  if (usePopover) periodList.showPopover();
  positionPeriod();
  focusPeriod(Math.max(0, periodSelect.selectedIndex));
}
function syncPeriod() {
  const selected = periodSelect.selectedOptions[0];
  periodTrigger.textContent = selected?.label || "Выберите период";
  periodTrigger.disabled = !selected;
  periodList.replaceChildren();
  for (const option of periodSelect.options) {
    const item = document.createElement("button");
    item.type = "button";
    item.tabIndex = -1;
    item.textContent = option.label;
    item.setAttribute("role", "option");
    item.setAttribute("aria-selected", String(option.selected));
    item.addEventListener("click", () => {
      periodSelect.value = option.value;
      closePeriod(true);
      periodSelect.dispatchEvent(new Event("change", {bubbles: true}));
    });
    periodList.append(item);
  }
}
periodTrigger.addEventListener("click", () => periodList.hidden ? openPeriod() : closePeriod(true));
periodControl.addEventListener("keydown", event => {
  if (event.key === "Escape" && !periodList.hidden) {
    event.preventDefault(); event.stopPropagation(); closePeriod(true); return;
  }
  if (event.key === "Tab" && !periodList.hidden) { closePeriod(true); return; }
  if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
  event.preventDefault();
  if (periodList.hidden) { openPeriod(); return; }
  const i = Array.from(periodList.children).indexOf(document.activeElement);
  const last = periodList.children.length - 1;
  focusPeriod(Math.max(0, Math.min(last, {ArrowDown:i+1, ArrowUp:i-1, Home:0, End:last}[event.key])));
});
periodControl.addEventListener("focusout", event => {
  if (event.relatedTarget && !periodControl.contains(event.relatedTarget)) closePeriod();
});
document.addEventListener("pointerdown", event => {
  if (!periodControl.contains(event.target)) closePeriod();
});
window.addEventListener("resize", () => closePeriod());
document.addEventListener("scroll", event => {
  if (event.target !== periodList && !periodList.contains(event.target)) positionPeriod();
}, true);

function updatePeriodCount() {
  const count = selectedPeriod().cards.length;
  byId("all-cards").textContent = `Все (${count})`;
  byId("all-cards").previousElementSibling.setAttribute("aria-label", `Все карточки периода (${count})`);
  for (const option of document.querySelectorAll('#limit-options input[name="limit"]')) {
    option.disabled = option.value !== "all" && Number(option.value) > count;
    if (option.disabled && option.checked) byId("all-cards").previousElementSibling.checked = true;
  }
  syncPeriod();
}

async function load() {
  byId("reload").hidden = true;
  byId("status").textContent = "Загружаем периоды…";
  try {
    const response = await fetch("dates.json");
    if (!response.ok) throw new Error("dictionary");
    const bank = await response.json();
    if (!Array.isArray(bank.periods) || !bank.periods.length || bank.periods.some(period =>
      !Array.isArray(period.cards) || !period.cards.length || period.cards.some(card => {
        const span = card.yearSpan;
        return !Array.isArray(span) || span.length !== 2 ||
          span.some(y => !Number.isInteger(y) || y === 0) || span[0] > span[1];
      }))) throw new Error("dictionary chronology");
    periods = [{id:"all", title:"Все периоды", cards:bank.periods.flatMap(period => period.cards)}, ...bank.periods];
    byId("period").replaceChildren(...periods.map(p => new Option(p.title, p.id)));
    updatePeriodCount();
    byId("start").disabled = false;
    byId("status").textContent = "";
  } catch {
    byId("status").textContent = "Не удалось загрузить словарь.";
    byId("reload").hidden = false;
  }
}

function start(cards) {
  queue = shuffled(cards);
  total = queue.length;
  completed = round = 0;
  missed = new Set();
  show("study");
  nextRound();
}

function newSession() {
  const period = selectedPeriod();
  pool = period.cards;
  mode = byId("settings").elements.namedItem("mode").value;
  direction = byId("settings").elements.namedItem("direction").value;
  byId("context").textContent = period.title;
  const limit = byId("settings").elements.namedItem("limit").value;
  start(shuffled(pool).slice(0, limit === "all" ? pool.length : Number(limit)));
}

// A hint is anchored to its own control, never inserted into the scene flow.
const hintToggle = byId("hint-toggle");
const hintText = byId("hint-text");
const hintPopover = typeof hintText.showPopover === "function";
if (hintPopover) hintText.setAttribute("popover", "manual");

function positionHint() {
  if (hintText.hidden || !hintPopover) return;
  const r = hintToggle.getBoundingClientRect();
  const width = Math.min(560, innerWidth - 24, byId("study").clientWidth - 24);
  hintText.style.width = width + "px";
  hintText.style.left = Math.max(12, Math.min(r.right - width, innerWidth - width - 12)) + "px";
  hintText.style.maxHeight = "none";
  const height = hintText.scrollHeight + 2;
  const dockTop = byId("study-dock").getBoundingClientRect().top;
  // Leave the primary action unobstructed whenever there is room above.
  const lowerEdge = dockTop > r.bottom && dockTop < innerHeight ? dockTop - 8 : innerHeight - 12;
  const below = lowerEdge - r.bottom - 6;
  const above = r.top - 18;
  const up = below < height && above > below;
  const available = Math.max(44, up ? above : below);
  hintText.style.maxHeight = available + "px";
  hintText.style.top = up ? Math.max(12, r.top - Math.min(height, available) - 6) + "px" : r.bottom + 6 + "px";
}
function closeHint() {
  if (hintText.hidden) return;
  if (hintPopover && hintText.matches(":popover-open")) hintText.hidePopover();
  hintText.hidden = true;
  hintToggle.setAttribute("aria-expanded", "false");
}
function openHint() {
  hintText.hidden = false;
  hintToggle.setAttribute("aria-expanded", "true");
  if (hintPopover) hintText.showPopover();
  positionHint();
}
hintToggle.addEventListener("click", () => hintText.hidden ? openHint() : closeHint());
document.addEventListener("pointerdown", event => {
  if (!byId("hint").contains(event.target) && !byId("board").contains(event.target)) closeHint();
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && !hintText.hidden) {
    event.preventDefault(); closeHint(); hintToggle.focus({preventScroll: true});
  }
});
window.addEventListener("resize", positionHint);
document.addEventListener("scroll", event => {
  if (event.target !== hintText) positionHint();
}, true);

function hint(card, field = direction) {
  return card.hints[field === "event" ? "eventToDate" : "dateToEvent"]
    .replace(/\s+(?=(?:раньше|позже):)/gi, "\n");
}
function solution(card) {
  return direction === "event" ? card.date : card.event;
}
function updateProgress() {
  byId("progress").textContent = "Пройдено: " + completed + " из " + total;
  byId("bar").style.width = (completed / total * 100) + "%";
}

function nextButton() {
  return button(nextActions(), completed === total ? "К результатам" : "Дальше →",
    "button button-primary next-action", nextRound);
}

function nextActions() {
  return byId("actions");
}

function placeStudyControls() {
  const stage = byId("date-flash-stage");
  const flashActions = byId("date-flash-actions");
  flashActions.hidden = stage.hidden;
  byId("actions").hidden = !stage.hidden;
  const support = byId("study").querySelector(".study-support");
  const normalFlash = !stage.hidden && !document.fullscreenElement &&
    !document.documentElement.classList.contains("site-board");
  if (normalFlash) byId("study-dock").after(support);
  else byId("board").before(support);

  const next = byId("study").querySelector(".next-action");
  if (next && next.parentElement !== nextActions()) nextActions().append(next);
}

mobileLayout.addEventListener("change", placeStudyControls);
document.addEventListener("fullscreenchange", placeStudyControls);

function focusAfterChoice(control) {
  control?.focus({ preventScroll: true });
}

function nextRound() {
  cancelAnimationFrame(flashFaceFrame);
  flashFaceFrame = 0;
  byId("feedback").textContent = "";
  if (!queue.length) {
    byId("result-score").textContent = (total - missed.size) + " из " + total;
    byId("retry").hidden = !missed.size;
    show("result", "result-title");
    return;
  }
  const type = mode === "mixed" ? ["flash", "quiz", "match"][round % 3] : mode;
  round++;
  byId("study").dataset.direction = direction;
  byId("study").dataset.mode = type;
  byId("mode-title").textContent = titles[type];
  updateProgress();
  byId("board").replaceChildren();
  byId("board").className = "";
  byId("actions").replaceChildren();
  byId("study-dock").querySelector(".next-action")?.remove();
  byId("question").hidden = type === "flash";
  byId("date-flash-stage").hidden = type !== "flash";
  placeStudyControls();
  closeHint();
  byId("hint").hidden = false;
  byId("note").textContent = "";
  const card = queue.shift();
  if (type === "match") pairs(card);
  else {
    byId("question").textContent = card[direction];
    byId("hint-text").textContent = hint(card);
    byId("note").textContent = card.matchNote;
    if (direction === "date" && card.matchType === "multiple") {
      byId("note").textContent = [card.matchNote, hint(card)].filter(Boolean).join("\n");
      byId("hint").hidden = true;
    }
    if (type === "flash") flash(card);
    else quiz(card);
  }
  byId(type === "flash" ? "date-flash-flip" : "question").focus({ preventScroll: true });
  byId("study").querySelector(".exercise").scrollTop = 0;
  revealStudyStart(byId("mode-title"), true, round === 1);
}

function flash(card) {
  const flipCard = byId("date-flash-card");
  const front = byId("date-flash-front");
  const back = byId("date-flash-back");
  const answer = byId("answer");
  const actions = byId("date-flash-actions");
  const showAnswer = byId("date-flash-flip");
  const showQuestion = byId("date-flash-return");
  flipCard.classList.add("resetting");
  flipCard.classList.remove("is-flipped");
  front.inert = false;
  back.inert = true;
  front.style.opacity = "1";
  back.style.opacity = "0";
  void flipCard.offsetWidth;
  flipCard.classList.remove("resetting");
  byId("date-flash-question").textContent = card[direction];
  answer.textContent = solution(card);
  if (direction === "event") {
    answer.replaceChildren(...solution(card).split(/(\d{3,4})/).map((part, i) => {
      if (i % 2 === 0) return document.createTextNode(part);
      const year = document.createElement("strong");
      year.className = "year";
      year.textContent = part;
      return year;
    }));
  }

  // WebKit can paint the back of a grid item even with backface-visibility.
  // Choose the actual visible plane from the current transform on each frame.
  // The animation remains interruptible because this follows its rendered value.
  function syncFaces(revealed) {
    cancelAnimationFrame(flashFaceFrame);
    const started = performance.now();
    function paint() {
      const transform = getComputedStyle(flipCard).transform;
      const cosine = transform === "none" ? 1 : Number(transform.slice(transform.indexOf("(") + 1).split(",")[0]);
      const backVisible = cosine < 0;
      front.style.opacity = backVisible ? "0" : "1";
      back.style.opacity = backVisible ? "1" : "0";
      if (performance.now() - started < 900 && (backVisible !== revealed || Math.abs(cosine) < .999)) {
        flashFaceFrame = requestAnimationFrame(paint);
      } else {
        front.style.opacity = revealed ? "0" : "1";
        back.style.opacity = revealed ? "1" : "0";
        flashFaceFrame = 0;
      }
    }
    paint();
  }

  function showFace(revealed, focus = true) {
    flipCard.classList.toggle("is-flipped", revealed);
    syncFaces(revealed);
    front.inert = revealed;
    back.inert = !revealed;
    actions.replaceChildren();
    if (revealed) {
      for (const [label, known, key] of [["Ещё повторить", false, "1"], ["Знаю", true, "2"]]) {
        const rating = button(actions, label, "button " + (known ? "button-primary" : "button-quiet"), () => {
          if (!known) missed.add(card);
          completed++;
          nextRound();
        });
        addShortcut(rating, key);
      }
    } else {
      const reveal = button(actions, "Показать ответ", "button button-primary", () => showFace(true));
      addShortcut(reveal, "Space");
    }
    if (focus) (revealed ? showQuestion : showAnswer).focus({ preventScroll: true });
  }

  showAnswer.onclick = () => showFace(true);
  showQuestion.onclick = () => showFace(false);
  showFace(false, false);
}

function addShortcut(control, key) {
  control.setAttribute("aria-keyshortcuts", key);
  const hint = document.createElement("kbd");
  hint.textContent = key;
  hint.setAttribute("aria-hidden", "true");
  control.append(" ", hint);
}

document.addEventListener("keydown", event => {
  if (byId("study").hidden || byId("date-flash-stage").hidden || event.repeat
    || event.ctrlKey || event.metaKey || event.altKey
    || event.target.closest("input, textarea, select, [contenteditable]")) return;

  const revealed = byId("date-flash-card").classList.contains("is-flipped");
  if (event.key === " " && !event.target.closest("button, summary")) {
    event.preventDefault();
    byId(revealed ? "date-flash-return" : "date-flash-flip").click();
  } else if (revealed && ["1", "2"].includes(event.key)) {
    event.preventDefault();
    byId("date-flash-actions").querySelector(`[aria-keyshortcuts="${event.key}"]`).click();
  } else if (["a", "ф"].includes(event.key.toLowerCase()) && "speechSynthesis" in window) {
    event.preventDefault();
    const utterance = new SpeechSynthesisUtterance(byId(revealed ? "answer" : "date-flash-question").textContent);
    utterance.lang = "ru-RU";
    speechSynthesis.cancel();
    speechSynthesis.speak(utterance);
  }
});

function quiz(card) {
  const board = byId("board");
  board.className = "options";
  const choices = [card];
  const choiceCount = narrowLayout.matches && direction === "date" ? 2 : 4;
  for (const candidate of shuffled(pool)) {
    if (choices.every(item => !overlaps(candidate, item))) choices.push(candidate);
    if (choices.length === choiceCount) break;
  }
  for (const candidate of shuffled(choices)) {
    button(board, solution(candidate), "option", () => {
      const correct = candidate === card;
      if (!correct) missed.add(card);
      for (const option of board.children) {
        option.disabled = true;
        if (option.textContent === solution(card)) option.classList.add("correct");
        else if (option.textContent === solution(candidate)) option.classList.add("wrong");
      }
      byId("feedback").textContent = correct ? "Верно." : "Правильный ответ: " + solution(card);
      completed++;
      updateProgress();
      focusAfterChoice(nextButton());
    });
  }
}

function pairs(first) {
  const cards = [first];
  const pairsPerRound = narrowLayout.matches ? 1 : mobileLayout.matches ? 2 : 3;
  for (let i = 0; i < queue.length && cards.length < pairsPerRound;) {
    if (cards.some(card => overlaps(card, queue[i]))) i++;
    else cards.push(queue.splice(i, 1)[0]);
  }
  byId("question").textContent = "Соедините даты и события";
  const leftLabel = direction === "event" ? "События" : "Даты";
  const rightLabel = direction === "event" ? "Даты" : "События";
  byId("note").textContent = "Выберите по одному элементу в каждом столбце.";
  byId("hint-text").textContent = "Выберите элемент, чтобы увидеть подсказку.";
  const board = byId("board");
  board.className = "match-board";
  let selected = [null, null];
  let solved = 0;
  const columns = [[...cards], [...cards]];
  // Keep the final one-card round meaningful.
  if (cards.length === 1) {
    const extra = shuffled(pool).find(other => !overlaps(other, first));
    if (extra) columns[mobileLayout.matches && direction === "date" ? 0 : 1].push(extra);
  }
  board.style.setProperty("--match-rows", Math.max(...columns.map(items => items.length)) + 1);
  for (const [side, items] of columns.entries()) {
    const column = document.createElement("div");
    column.className = "match-column";
    board.append(column);
    const label = document.createElement("strong");
    label.textContent = side === 0 ? leftLabel : rightLabel;
    column.append(label);
    for (const card of shuffled(items)) {
      const field = side === 0 ? direction : direction === "event" ? "date" : "event";
      const el = button(column, card[field], "match-card", () => {
        for (const previous of board.querySelectorAll(".mismatch")) previous.classList.remove("mismatch");
        if (selected[side]) mark(selected[side].el, false);
        selected[side] = { card, el };
        mark(el, true);
        byId("hint-text").textContent = hint(card, field);
        positionHint();
        if (!selected[0] || !selected[1]) return;
        const [a, b] = selected;
        const correct = a.card === b.card;
        if (!correct) missed.add(cards.includes(a.card) ? a.card : first);
        for (const item of selected) {
          mark(item.el, false);
          if (correct) {
            item.el.disabled = true;
            item.el.classList.add("matched");
          } else item.el.classList.add("mismatch");
        }
        selected = [null, null];
        byId("feedback").textContent = correct ? "Пара найдена." : "Попробуйте другую пару.";
        if (correct) {
          solved++;
          completed++;
          updateProgress();
        }
        if (solved === cards.length) {
          for (const item of board.querySelectorAll("button")) item.disabled = true;
          focusAfterChoice(nextButton());
        } else if (correct) focusAfterChoice(board.querySelector("button:not(:disabled)"));
      });
      el.setAttribute("aria-pressed", "false");
    }
  }
}

function mark(el, on) {
  el.classList.toggle("selected", on);
  el.setAttribute("aria-pressed", String(on));
}

byId("period").onchange = updatePeriodCount;
byId("settings").onsubmit = event => { event.preventDefault(); newSession(); };
byId("retry").onclick = () => start([...missed]);
byId("restart").onclick = newSession;
byId("choose").onclick = byId("back").onclick = setup;
byId("reload").onclick = load;

if (document.fullscreenEnabled && window.top === window.self) {
  const trainer = byId("top");
  const workspace = byId("app");
  const hideTitle = byId("hide-title-btn");
  let workspaceWidth;

  function resizeFullscreenWorkspace() {
    if (document.fullscreenElement !== trainer) return;
    const style = getComputedStyle(trainer);
    const availableWidth = trainer.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    trainer.style.setProperty("--fullscreen-workspace-scale", Math.min(1.12, availableWidth / workspaceWidth));
  }

  function exitFullscreen() {
    document.exitFullscreen().catch(error => console.warn("Could not exit fullscreen", error));
  }

  hideTitle.hidden = false;
  hideTitle.addEventListener("click", () => {
    if (document.fullscreenElement === trainer) {
      exitFullscreen();
      return;
    }
    workspaceWidth = workspace.getBoundingClientRect().width;
    trainer.style.setProperty("--fullscreen-workspace-width", `${workspaceWidth}px`);
    trainer.requestFullscreen().catch(error => console.warn("Fullscreen is unavailable", error));
  });
  document.querySelector(".close-fullscreen").addEventListener("click", exitFullscreen);
  document.addEventListener("fullscreenchange", () => {
    const active = document.fullscreenElement === trainer;
    const label = active ? "Выйти из полноэкранного режима" : "Полноэкранный режим";
    hideTitle.setAttribute("aria-label", label);
    hideTitle.title = label;
    resizeFullscreenWorkspace();
  });
  window.addEventListener("resize", resizeFullscreenWorkspace);
}

load();
