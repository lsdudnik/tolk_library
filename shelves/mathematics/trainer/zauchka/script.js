"use strict";

const byId = id => document.getElementById(id);
const mobileLayout = matchMedia("(max-width: 600px)");
const titles = { type: "Ввести ответ", flash: "Карточки", quiz: "Выбрать вариант", match: "Найти пары", mixed: "Разные задания" };
const factors = Array.from({ length: 10 }, (_, i) => i + 1);
const fact = (a, b) => ({ a, b, product: a * b });
// Full school table: every row from 1 to 10, with all ten examples in each row.
const allFacts = factors.flatMap(a => factors.map(b => fact(a, b)));
const maxProduct = factors[factors.length - 1] ** 2;
const periods = [
  { id: "all", title: "Все таблицы (1–10)", facts: allFacts },
  ...factors.map(a => ({ id: String(a), title: "Умножение на " + a, facts: factors.map(b => fact(a, b)) }))
];
let pool = [];
let queue = [];
let missed = new Set();
let total = 0;
let completed = 0;
let round = 0;
let mode = "type";
let isRetry = false;
let rewardCounted = false;
let goodAnswers = 0;
const stickerKey = "tolk.zauchka.multiplication.stickers.v1";
const stickerEventPrefix = "tolk.zauchka.multiplication.stickers.event.";
const pendingStickerEvents = new Map();
const stickers = [
  {
    id: "start", skin: "honey", title: "Первый шаг", reason: "За первую тренировку",
    art: '<path d="m32 9 6 13 14 2-10 10 2 14-12-7-12 7 2-14-10-10 14-2z" fill="var(--sticker-fill)" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"/><circle cx="28" cy="30" r="1.5" fill="currentColor"/><circle cx="36" cy="30" r="1.5" fill="currentColor"/><path d="M29 35q3 3 6 0" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>'
  },
  {
    id: "perfect", skin: "sky", title: "Без ошибок", reason: "За тренировку без ошибок",
    art: '<circle cx="32" cy="32" r="20" fill="var(--sticker-fill)"/><path d="m32 16 3.6 7.4 8.2 1.2-5.9 5.8 1.4 8.1-7.3-3.8-7.3 3.8 1.4-8.1-5.9-5.8 8.2-1.2z" fill="#fff7cc" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/><path d="M23 42c2.6 3 5.6 4.5 9 4.5s6.4-1.5 9-4.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>'
  },
  {
    id: "retry", skin: "mint", title: "Ещё раз", reason: "За повтор трудных примеров",
    art: '<circle cx="32" cy="32" r="20" fill="var(--sticker-fill)"/><path d="M45 25a14 14 0 0 0-24-6l-5 5m0-8v8h8m-5 15a14 14 0 0 0 24 6l5-5m0 8v-8h-8" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><path d="m27 32 3 3 7-7" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>'
  },
  {
    id: "three", skin: "peach", title: "Три подхода", reason: "За три тренировки",
    art: '<path d="M14 43h10v10H14zm13-11h10v21H27zm13-13h10v34H40z" fill="var(--sticker-fill)" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"/><path d="m18 29 4-4 4 4m-4-4v9m7-17 4-4 4 4m-4-4v9" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>'
  },
  {
    id: "five", skin: "sun", title: "Пять подходов", reason: "За пять тренировок",
    art: '<circle cx="32" cy="32" r="12" fill="#fff1a8" stroke="currentColor" stroke-width="2.5"/><circle cx="32" cy="32" r="20" fill="none" stroke="currentColor" stroke-width="2.5"/><path d="M32 8v5m0 38v5M8 32h5m38 0h5M15 15l4 4m26 26 4 4m0-34-4 4M19 45l-4 4" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/><path d="M29 36h6m-7-8a4 4 0 1 1 7 2c-1 1-2 2-2 4" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>'
  },
  {
    id: "table", skin: "lilac", title: "Вся таблица", reason: "За все 100 примеров в одном подходе",
    art: '<rect x="13" y="13" width="38" height="38" rx="7" fill="var(--sticker-fill)" stroke="currentColor" stroke-width="2.5"/><path d="M21 25h22M21 33h22M21 41h22M25 21v22m7-22v22m7-22v22" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><circle cx="45" cy="47" r="9" fill="white" stroke="currentColor" stroke-width="2.5"/><path d="m42 47 2 2 4-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>'
  }
];
let stickersSaved = true;
let stickerProgress = { completed: 0, earned: [] };

function addStickerEvent(progress, type) {
  if (type === "retry") progress.earned.push("retry");
  // A regular completed round (counts toward streak/progress stickers).
  if (type === "regular" || type === "table" || type === "perfect-round") {
    progress.completed = Math.min(progress.completed + 1, 5);
    progress.earned.push("start");
    if (progress.completed >= 3) progress.earned.push("three");
    if (progress.completed >= 5) progress.earned.push("five");
    if (type === "table") progress.earned.push("table");
    if (type === "perfect-round") progress.earned.push("perfect");
  }
}

function readStickers() {
  try {
    const storage = window.localStorage;
    const progress = { completed: 0, earned: [] };
    const raw = storage.getItem(stickerKey);
    if (raw) {
      let legacy;
      try { legacy = JSON.parse(raw); } catch { /* Ignore malformed legacy data. */ }
      if (Number.isSafeInteger(legacy?.completed)) {
        progress.completed = Math.min(5, Math.max(0, legacy.completed));
      }
      if (Array.isArray(legacy?.earned)) progress.earned = [...legacy.earned];
    }
    // A separate record per completion lets two tabs save without overwriting each other.
    const events = new Map(pendingStickerEvents);
    for (const key of Object.keys(storage)) {
      if (key.startsWith(stickerEventPrefix)) events.set(key, storage.getItem(key));
    }
    for (const type of events.values()) addStickerEvent(progress, type);
    progress.earned = stickers.map(sticker => sticker.id).filter(id => progress.earned.includes(id));
    stickersSaved = pendingStickerEvents.size === 0;
    return progress;
  } catch {
    stickersSaved = false;
    return stickerProgress;
  }
}

function saveStickerEvent(type) {
  const key = stickerEventPrefix + crypto.getRandomValues(new Uint32Array(4)).join("-");
  pendingStickerEvents.set(key, type);
  for (const [eventKey, eventType] of pendingStickerEvents) {
    try {
      localStorage.setItem(eventKey, eventType);
      pendingStickerEvents.delete(eventKey);
    } catch {
      break;
    }
  }
}

function stickerElement(sticker, earned = true) {
  const item = document.createElement("li");
  item.className = "sticker sticker--" + sticker.skin + (earned ? "" : " sticker--locked");
  item.dataset.sticker = sticker.id;
  const label = document.createElement("strong");
  label.textContent = sticker.title;
  const text = document.createElement("span");
  text.textContent = (earned ? "" : "Ещё не получен. ") + sticker.reason;
  const art = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  art.setAttribute("viewBox", "0 0 64 64");
  art.setAttribute("aria-hidden", "true");
  art.setAttribute("focusable", "false");
  art.innerHTML = sticker.art;
  item.append(art, label, text);
  return item;
}

function renderAlbum() {
  byId("sticker-list").replaceChildren(...stickers.map(sticker =>
    stickerElement(sticker, stickerProgress.earned.includes(sticker.id))));
  byId("sticker-count").textContent = stickerProgress.earned.length + " из " + stickers.length;
  byId("sticker-storage").textContent = stickersSaved
    ? "Стикеры сохраняются в этом браузере." : "Стикеры доступны до закрытия страницы.";
  byId("sticker-album").hidden = false;
}

function finishWithStickers() {
  if (rewardCounted) return;
  rewardCounted = true;
  stickerProgress = readStickers();
  const previous = stickerProgress;
  const perfect = missed.size === 0;
  let type;
  if (isRetry) type = "retry";
  else if (total === allFacts.length) type = "table";
  else type = perfect ? "perfect-round" : "regular";
  const updated = { completed: previous.completed, earned: [...previous.earned] };
  addStickerEvent(updated, type);
  const addsProgress = type === "retry"
    ? !previous.earned.includes("retry")
    : updated.earned.some(id => !previous.earned.includes(id)) || previous.completed < 5;
  if (addsProgress) {
    saveStickerEvent(type);
    stickerProgress = readStickers();
  } else {
    stickerProgress = previous;
  }
  const finalEarned = stickers.filter(sticker =>
    (stickerProgress.earned || []).includes(sticker.id) && !previous.earned.includes(sticker.id));
  const correctCount = total - missed.size;
  const ratio = total ? correctCount / total : 0;
  const stars = ratio === 1 ? 3 : ratio >= 0.7 ? 2 : ratio > 0 ? 1 : 0;
  const starText = "★".repeat(stars) + "☆".repeat(3 - stars);
  const mascotSrc = isRetry
    ? (missed.size ? "kubik-06-poprobui-snova.png" : "kubik-09-spasibo.png")
    : stars === 3 ? "kubik-02-otlichno.png"
      : stars === 2 ? "kubik-10-gotovo.png"
        : "kubik-06-poprobui-snova.png";
  byId("result-mascot").src = mascotSrc;
  byId("result-stars").textContent = starText;
  byId("result-stars").setAttribute("aria-label", "Звёзды: " + stars + " из 3");
  byId("result-cheer").textContent = isRetry
    ? (missed.size
      ? "Хорошая работа! Сложные примеры стали знакомее. Можно пройти их ещё раз."
      : "Отлично! Все трудные примеры получились.")
    : perfect
      ? (total === allFacts.length
        ? "Потрясающе! Вы прошли всю таблицу без ошибок."
        : "Отлично! Ни одной ошибки. Так держать!")
      : stars === 2
        ? "Очень хорошо! Осталось совсем немного — можно повторить трудные примеры."
        : "Вы молодец, что дошли до конца! Повторите трудные примеры, и в следующий раз получится ещё лучше.";
  byId("sticker-awards").hidden = finalEarned.length === 0;
  byId("sticker-awards-title").textContent = finalEarned.length === 1 ? "Новый стикер!" : "Новые стикеры!";
  byId("sticker-new").replaceChildren(...finalEarned.map(sticker => stickerElement(sticker)));
  renderAlbum();
}

function positiveFeedback(pair = false) {
  const base = pair ? "Пара найдена!" : "Верно!";
  if (goodAnswers === 1) return base + " Хорошее начало.";
  if (goodAnswers === 3) return base + " Уже три правильных ответа.";
  if (goodAnswers === 5) return base + " Пять ответов подряд получается!";
  if (goodAnswers === 10) return base + " Уже десять правильных ответов!";
  if (goodAnswers > 0 && goodAnswers % 5 === 0) return base + " Верных ответов: " + goodAnswers + ".";
  const cheers = pair
    ? ["Пара найдена!", "Так держать!", "Правильно!", "Отлично!"]
    : ["Верно!", "Правильно!", "Так держать!", "Отлично!", "Здорово!"];
  return cheers[(goodAnswers - 1) % cheers.length];
}

function shuffled(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function expression(card) {
  return card.a + " × " + card.b;
}

function solution(card) {
  return String(card.product);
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

function selectedValue(groupId) {
  return byId(groupId).querySelector('[aria-pressed="true"]')?.dataset.value;
}

function selectChoice(groupId, value) {
  const chosen = [...byId(groupId).querySelectorAll("button")].find(el => el.dataset.value === value);
  for (const el of byId(groupId).querySelectorAll("button")) {
    el.setAttribute("aria-pressed", String(el === chosen));
  }
}

function wireChoices(groupId, onChange) {
  for (const el of byId(groupId).querySelectorAll("button")) {
    el.onclick = () => {
      selectChoice(groupId, el.dataset.value);
      onChange?.();
    };
  }
}

function selectedPeriod() {
  return periods.find(period => period.id === selectedValue("period"));
}

let preferredLimit = selectedValue("limit");

function updatePeriodCount() {
  const count = selectedPeriod().facts.length;
  for (const el of byId("limit").querySelectorAll("button")) {
    const value = el.dataset.value;
    if (value === "all") el.textContent = "Все карточки (" + count + ")";
    else el.disabled = Number(value) > count;
  }
  selectChoice("limit", preferredLimit === "all" || Number(preferredLimit) <= count ? preferredLimit : "all");
}

function load() {
  byId("period").replaceChildren(...periods.map(p => {
    const el = document.createElement("button");
    el.type = "button";
    el.className = "choice-button";
    el.dataset.value = p.id;
    el.textContent = p.id === "all" ? "Все таблицы" : "× " + p.id;
    el.setAttribute("aria-label", p.title);
    el.setAttribute("aria-pressed", String(p.id === "all"));
    return el;
  }));
  wireChoices("period", updatePeriodCount);
  updatePeriodCount();
  byId("start").disabled = false;
}

function start(cards, retry = false) {
  isRetry = retry;
  rewardCounted = false;
  goodAnswers = 0;
  queue = shuffled(cards);
  total = queue.length;
  completed = round = 0;
  missed = new Set();
  show("study");
  nextRound();
}

function newSession() {
  const period = selectedPeriod();
  pool = period.facts;
  mode = selectedValue("mode");
  byId("context").textContent = period.title;
  if (mode === "mixed") {
    const modeLabel = document.createElement("span");
    modeLabel.className = "study-session-label";
    modeLabel.textContent = titles.mixed;
    byId("context").append(modeLabel);
  }
  const limit = selectedValue("limit");
  start(shuffled(pool).slice(0, limit === "all" ? pool.length : Number(limit)));
}

function updateProgress() {
  const streak = goodAnswers;
  const star = streak >= 10 ? " ✦✦✦" : streak >= 5 ? " ✦✦" : streak >= 3 ? " ✦" : "";
  byId("progress").textContent = "Пройдено: " + completed + " из " + total + star;
  byId("progress").setAttribute("aria-label", "Пройдено: " + completed + " из " + total + (streak ? ". Верных ответов подряд в этом подходе: " + streak : ""));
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
}

function focusAfterChoice(control) {
  control?.focus({ preventScroll: true });
}

function nextRound() {
  byId("feedback").className = "";
  byId("feedback").textContent = "";
  if (!queue.length) {
    const correct = total - missed.size;
    const label = mode === "flash" ? "Отмечено «Знаю»: " : mode === "mixed" ? "Верно или «Знаю»: " : "Без ошибок: ";
    byId("result-count-label").textContent = label;
    byId("result-score").textContent = correct + " из " + total;
    byId("review-list").hidden = !missed.size;
    byId("review-list").open = false;
    byId("review-facts").replaceChildren(...[...missed].map(card => {
      const item = document.createElement("li");
      item.textContent = expression(card) + " = " + solution(card);
      return item;
    }));
    byId("retry").hidden = !missed.size;
    finishWithStickers();
    show("result", "result-title");
    return;
  }
  let type = mode === "mixed" ? ["type", "flash", "quiz", "match"][round % 4] : mode;
  // A matching round needs at least two distinct answers, including on retry.
  if (type === "match" && !queue.some(card => card.product !== queue[0].product)) {
    type = "quiz";
  }
  round++;
  byId("study").dataset.mode = type;
  byId("study").dataset.sessionMode = mode;
  byId("mode-title").textContent = titles[type];
  updateProgress();
  byId("board").replaceChildren();
  byId("board").className = "";
  byId("actions").replaceChildren();
  byId("question").hidden = type === "flash";
  byId("date-flash-stage").hidden = type !== "flash";
  placeStudyControls();
  byId("note").textContent = "";
  const card = queue.shift();
  if (type === "match") pairs(card);
  else {
    byId("question").textContent = expression(card) + " = ?";
    if (type === "flash") flash(card);
    else if (type === "quiz") quiz(card);
    else typeAnswer(card);
  }
  const focusTarget = type === "flash" ? "date-flash-flip"
    : type === "type" && matchMedia("(pointer: fine)").matches ? "typed-answer" : "question";
  byId(focusTarget).focus({ preventScroll: true });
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
  byId("date-flash-question").textContent = expression(card) + " = ?";
  const value = document.createElement("strong");
  value.className = "year";
  value.textContent = solution(card);
  answer.replaceChildren(value);

  function showFace(revealed, focus = true) {
    flipCard.classList.toggle("is-flipped", revealed);
    front.inert = revealed;
    back.inert = !revealed;
    actions.replaceChildren();
    if (revealed) {
      for (const [label, known, key] of [["Ещё повторить", false, "1"], ["Знаю", true, "2"]]) {
        const rating = button(actions, label, "button " + (known ? "button-primary" : "button-quiet"), () => {
          if (known) goodAnswers += 1;
          else { goodAnswers = 0; missed.add(card); }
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
  }
});

function typeAnswer(card) {
  const board = byId("board");
  const form = document.createElement("form");
  form.className = "answer-form";
  const input = document.createElement("input");
  input.type = "text";
  input.inputMode = "numeric";
  input.id = "typed-answer";
  input.autocomplete = "off";
  input.enterKeyHint = "done";
  input.setAttribute("aria-describedby", "feedback");
  const label = document.createElement("label");
  label.htmlFor = input.id;
  label.textContent = "Ответ";
  const check = document.createElement("button");
  check.className = "button button-primary";
  check.type = "submit";
  check.textContent = "Проверить";
  form.append(label, input, check);
  board.append(form);
  input.addEventListener("input", () => {
    input.removeAttribute("aria-invalid");
    byId("feedback").textContent = "";
  });
  form.addEventListener("submit", event => {
    event.preventDefault();
    if (check.disabled) return;
    const raw = input.value.trim();
    if (!/^[0-9]{1,3}$/.test(raw)) {
      input.setAttribute("aria-invalid", "true");
      byId("feedback").className = "feedback bad";
      byId("feedback").textContent = raw ? "Введите от одной до трёх цифр." : "Введите ответ.";
      input.focus();
      return;
    }
    const correct = Number(raw) === card.product;
    if (correct) goodAnswers += 1;
    else { goodAnswers = 0; missed.add(card); }
    check.disabled = true;
    input.readOnly = true;
    byId("feedback").className = correct ? "feedback good" : "feedback bad";
    byId("feedback").textContent = correct ? positiveFeedback() : "Правильный ответ: " + expression(card) + " = " + solution(card) + ".";
    completed++;
    updateProgress();
    focusAfterChoice(nextButton());
  });
}

function quiz(card) {
  const board = byId("board");
  board.className = "options";
  const target = card.product;
  const candidates = [...new Set([target - card.a, target + card.a, target - card.b, target + card.b,
    ...shuffled(pool).map(item => item.product)])].filter(n => n > 0 && n <= maxProduct && n !== target);
  const near = shuffled(candidates.slice(0, 4)).slice(0, 3);
  if (near.length < 3) near.push(...candidates.filter(n => !near.includes(n)).slice(0, 3 - near.length));
  for (const candidate of shuffled([target, ...near])) {
    button(board, String(candidate), "option", () => {
      const correct = candidate === target;
      if (correct) goodAnswers += 1;
      else { goodAnswers = 0; missed.add(card); }
      for (const option of board.children) {
        option.disabled = true;
        if (Number(option.textContent) === target) option.classList.add("correct");
        else if (Number(option.textContent) === candidate) option.classList.add("wrong");
      }
      byId("feedback").className = correct ? "feedback good" : "feedback bad";
      byId("feedback").textContent = correct ? positiveFeedback() : "Правильный ответ: " + expression(card) + " = " + solution(card) + ".";
      completed++;
      updateProgress();
      focusAfterChoice(nextButton());
    });
  }
}

function pairs(first) {
  const cards = [first];
  // Split the last four examples into two rounds of two.
  const pairsPerRound = mobileLayout.matches || queue.length === 3 ? 2 : 3;
  for (let i = 0; i < queue.length && cards.length < pairsPerRound;) {
    if (cards.some(card => card.product === queue[i].product)) i++;
    else cards.push(queue.splice(i, 1)[0]);
  }
  byId("question").textContent = "Соедините примеры и ответы";
  const leftLabel = "Примеры";
  const rightLabel = "Ответы";
  byId("note").textContent = "Выберите по одному элементу в каждом столбце.";
  const board = byId("board");
  board.className = "match-board";
  let selected = [null, null];
  let solved = 0;
  const columns = [cards, cards];
  board.style.setProperty("--match-rows", cards.length + 1);
  for (const [side, items] of columns.entries()) {
    const column = document.createElement("div");
    column.className = "match-column";
    board.append(column);
    const label = document.createElement("strong");
    label.textContent = side === 0 ? leftLabel : rightLabel;
    column.append(label);
    for (const card of shuffled(items)) {
      const el = button(column, side === 0 ? expression(card) : solution(card), "match-card", () => {
        if (selected[side]) mark(selected[side].el, false);
        selected[side] = { card, el };
        mark(el, true);
        if (!selected[0] || !selected[1]) return;
        const [a, b] = selected;
        const correct = a.card.product === b.card.product;
        if (correct) goodAnswers += 1;
        else { goodAnswers = 0; missed.add(a.card); }
        for (const item of selected) {
          mark(item.el, false);
          if (correct) {
            item.el.disabled = true;
            item.el.classList.add("matched");
          }
        }
        selected = [null, null];
        byId("feedback").className = correct ? "feedback good" : "feedback bad";
        byId("feedback").textContent = correct ? positiveFeedback(true) : "Пока не пара. Попробуйте ещё раз.";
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

wireChoices("mode");
wireChoices("limit", () => { preferredLimit = selectedValue("limit"); });
byId("settings").onsubmit = event => { event.preventDefault(); newSession(); };
byId("retry").onclick = () => start([...missed], true);
byId("restart").onclick = newSession;
byId("choose").onclick = byId("back").onclick = setup;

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
stickerProgress = readStickers();
renderAlbum();
window.addEventListener("storage", event => {
  if (event.key === null || event.key === stickerKey || event.key.startsWith(stickerEventPrefix)) {
    stickerProgress = readStickers();
    renderAlbum();
  }
});

// Align a short embedded setup even if the shared shell ran before the fonts settled.
if (new URLSearchParams(location.search).get("embed") === "1" && !location.hash && !document.documentElement.classList.contains("site-board")) {
  const workspace = byId("app");
  let interacted = false;
  for (const event of ["pointerdown", "keydown", "wheel"]) {
    window.addEventListener(event, () => { interacted = true; }, { once: true, passive: true });
  }
  const align = () => {
    if (interacted || window.scrollY > 2) return;
    const top = Math.round(workspace.getBoundingClientRect().top);
    if (top < 3) return;
    document.documentElement.style.setProperty("--embed-workspace-top", top + "px");
    document.documentElement.classList.add("site-embed-aligned");
    requestAnimationFrame(() => { if (!interacted && window.scrollY < 3) window.scrollTo({ top, behavior: "instant" }); });
  };
  const afterFonts = () => (document.fonts?.ready || Promise.resolve()).then(align, align);
  if (document.readyState === "complete") afterFonts();
  else window.addEventListener("load", afterFonts, { once: true });
}
