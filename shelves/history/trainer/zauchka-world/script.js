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
  for (const id of ["setup", "study", "result"]) byId(id).hidden = id !== screen;
  for (const step of document.querySelectorAll(".step-line [data-screen]")) {
    const active = step.dataset.screen === screen;
    step.classList.toggle("active", active);
    if (active) step.setAttribute("aria-current", "step");
    else step.removeAttribute("aria-current");
  }
  sceneNavigation.finish(["setup", "study", "result"].indexOf(screen), 'footer', {
    anchor: byId("app"), heading: byId(heading || "mode-title")
  });
}

function setup() {
  byId("status").textContent = "";
  show("setup", "setup-title");
}

function selectedPeriod() {
  return periods.find(period => period.id === byId("period").value);
}

function updatePeriodCount() {
  byId("all-cards").textContent = `Все карточки периода (${selectedPeriod().cards.length})`;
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
    periods = bank.periods;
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
  return byId(mobileLayout.matches ? "study-dock" : "actions");
}

function placeStudyControls() {
  const stage = byId("date-flash-stage");
  const flashActions = byId("date-flash-actions");
  const container = mobileLayout.matches ? byId("study-dock") : stage;
  if (flashActions.parentElement !== container) container.append(flashActions);
  flashActions.hidden = stage.hidden;

  const board = byId("board");
  const hintPanel = byId("hint");
  if (mobileLayout.matches) board.after(hintPanel);
  else board.before(hintPanel);

  const next = byId("study").querySelector(".next-action");
  if (next && next.parentElement !== nextActions()) nextActions().append(next);
}

mobileLayout.addEventListener("change", placeStudyControls);

function focusAfterChoice(control) {
  control?.focus({ preventScroll: mobileLayout.matches });
}

function nextRound() {
  byId("feedback").textContent = "";
  if (!queue.length) {
    byId("result-count").textContent = "С первого раза: " + (total - missed.size) + " из " + total + ".";
    byId("retry").hidden = !missed.size;
    show("result", "result-title");
    return;
  }
  const type = mode === "mixed" ? ["flash", "quiz", "match"][round % 3] : mode;
  round++;
  byId("mode-title").textContent = titles[type];
  updateProgress();
  byId("board").replaceChildren();
  byId("board").className = "";
  byId("actions").replaceChildren();
  byId("study-dock").querySelector(".next-action")?.remove();
  byId("question").hidden = type === "flash";
  byId("date-flash-stage").hidden = type !== "flash";
  placeStudyControls();
  byId("hint").open = false;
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

  function showFace(revealed, focus = true) {
    flipCard.classList.toggle("is-flipped", revealed);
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
        if (selected[side]) mark(selected[side].el, false);
        selected[side] = { card, el };
        mark(el, true);
        byId("hint-text").textContent = hint(card, field);
        if (!selected[0] || !selected[1]) return;
        const [a, b] = selected;
        const correct = a.card === b.card;
        if (!correct) missed.add(cards.includes(a.card) ? a.card : first);
        for (const item of selected) {
          mark(item.el, false);
          if (correct) {
            item.el.disabled = true;
            item.el.classList.add("matched");
          }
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
    hideTitle.textContent = document.fullscreenElement === trainer ? "Показать заголовок" : "Скрыть заголовок";
    resizeFullscreenWorkspace();
  });
  window.addEventListener("resize", resizeFullscreenWorkspace);
}

load();
