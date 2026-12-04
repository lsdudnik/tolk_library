(() => {
  "use strict";
  const $ = (s) => document.querySelector(s);
  const STORAGE_KEY = "tolk-zauchka-v1";
  const LANG_PREF_KEY = "tolk-zauchka-lang-v1";
  const screens = ["lang-screen", "entry-screen", "review-screen", "study-screen"];

  const LANGUAGES = [
    { code: "es", tts: "es-ES", name: "Испанский", short: "ES", sample: "empezar, tener ganas", placeholder: "empezar\nterminar\nacabar\ntener ganas\ndarse cuenta", stripArticles: /^(el|la|los|las|un|una|unos|unas)\s+/i },
    { code: "en", tts: "en-US", name: "Английский", short: "EN", sample: "achieve, look forward to", placeholder: "achieve\nsubtle\nlook forward to\ntake place\nfigure out", stripArticles: /^(the|a|an|to)\s+/i },
    { code: "de", tts: "de-DE", name: "Немецкий", short: "DE", sample: "anfangen, Bescheid geben", placeholder: "anfangen\nerreichen\ndas Ziel\nBescheid geben\nverstehen", stripArticles: /^(der|die|das|ein|eine)\s+/i },
    { code: "fr", tts: "fr-FR", name: "Французский", short: "FR", sample: "commencer, avoir besoin de", placeholder: "commencer\nréussir\navoir besoin de\nfaire attention\noublier", stripArticles: /^(le|la|les|un|une|des)\s+/i },
    { code: "it", tts: "it-IT", name: "Итальянский", short: "IT", sample: "iniziare, aver voglia di", placeholder: "iniziare\ncapire\naver voglia di\nfarcela\ndimenticare", stripArticles: /^(il|lo|la|i|gli|le|un|una)\s+/i },
    { code: "pt", tts: "pt-PT", name: "Португальский", short: "PT", sample: "começar, dar conta de", placeholder: "começar\nentender\ndar conta de\nesquecer\nconseguir", stripArticles: /^(o|a|os|as|um|uma)\s+/i },
    { code: "tr", tts: "tr-TR", name: "Турецкий", short: "TR", sample: "başlamak, fark etmek", placeholder: "başlamak\nanlamak\nfark etmek\nunutmak\nbaşarmak" },
    { code: "zh-CN", tts: "zh-CN", name: "Китайский", short: "ZH", sample: "开始, 没关系", placeholder: "开始\n理解\n没关系\n忘记\n成功" },
    { code: "ja", tts: "ja-JP", name: "Японский", short: "JA", sample: "始める, 気をつける", placeholder: "始める\n理解する\n気をつける\n忘れる\n成功する" },
    { code: "ko", tts: "ko-KR", name: "Корейский", short: "KO", sample: "시작하다, 신경 쓰다", placeholder: "시작하다\n이해하다\n신경 쓰다\n잊다\n성공하다" },
    { code: "ru", tts: "ru-RU", name: "Русский", short: "RU", sample: "термин, крылатое выражение", placeholder: "термин\nпонятие\nкрылатое выражение" }
  ];

  let sourceLang = "es";
  let targetLang = "ru";
  let words = [];
  let currentSetId = null;
  let mode = "flash";
  let direction = "term"; // "term" | "meaning"
  let queue = [];
  let index = 0;
  let correct = 0;
  let errors = [];
  let flashRevealed = false;
  let quizLocked = false;
  let matchState = null;

  const safeParse = (value, fallback) => { try { return JSON.parse(value) ?? fallback; } catch { return fallback; } };
  const loadStore = () => safeParse(localStorage.getItem(STORAGE_KEY), { sets: [] });
  const saveStore = (store) => localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  const normalize = (s) => String(s || "").trim().replace(/\s+/g, " ");
  const escapeHtml = (s) => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  // Режем только по переводу строки и точке с запятой, чтобы фразы с запятыми не дробились
  const splitWords = (text) => [...new Set(text.split(/[\n;]+/).map(normalize).filter(Boolean))];
  const getLang = (code) => LANGUAGES.find(l => l.code === code) || { code, tts: code, name: code.toUpperCase(), short: code.toUpperCase() };

  function stopSpeech() {
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    document.querySelectorAll(".is-speaking").forEach(el => el.classList.remove("is-speaking"));
  }

  function speakStudyTerm(text, btnEl) {
    const cleanText = normalize(text);
    if (!cleanText || !("speechSynthesis" in window)) return;

    stopSpeech();
    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.lang = getLang(sourceLang).tts || sourceLang;
    utterance.rate = 0.95;

    if (btnEl) btnEl.classList.add("is-speaking");
    utterance.onend = () => btnEl?.classList.remove("is-speaking");
    utterance.onerror = () => btnEl?.classList.remove("is-speaking");

    window.speechSynthesis.speak(utterance);
  }

  function setStep(n) {
    document.querySelectorAll(".step").forEach(el => {
      const stepNum = Number(el.dataset.step);
      el.classList.toggle("active", stepNum === n);
      el.classList.toggle("done", stepNum < n);
    });
  }

  function showScreen(id) {
    stopSpeech();
    screens.forEach(s => $("#" + s).hidden = s !== id);
    const stepMap = { "lang-screen": 0, "entry-screen": 1, "review-screen": 2, "study-screen": 3 };
    setStep(stepMap[id] ?? 0);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function countLabel(n) {
    return `${n} ${n === 1 ? "элемент" : n >= 2 && n <= 4 ? "элемента" : "элементов"}`;
  }

  // --- Шаг 00: Выбор языка ---
  function initLanguages() {
    const savedPref = safeParse(localStorage.getItem(LANG_PREF_KEY), null);
    if (savedPref?.sourceLang && savedPref?.targetLang) {
      sourceLang = savedPref.sourceLang;
      targetLang = savedPref.targetLang;
    }

    const srcSelect = $("#source-lang");
    const tgtSelect = $("#target-lang");
    srcSelect.innerHTML = "";
    tgtSelect.innerHTML = "";

    LANGUAGES.forEach(lang => {
      srcSelect.add(new Option(lang.name, lang.code));
      tgtSelect.add(new Option(lang.name, lang.code));
    });

    const presetsWrap = $("#lang-presets");
    presetsWrap.innerHTML = "";
    LANGUAGES.filter(l => l.code !== "ru").forEach(lang => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "lang-card";
      btn.dataset.code = lang.code;
      btn.innerHTML = `<span class="lang-card-code">${lang.short} → RU</span>
        <span class="lang-card-name">${lang.name}</span>
        <span class="lang-card-sample">${escapeHtml(lang.sample)}</span>`;
      btn.addEventListener("click", () => {
        sourceLang = lang.code;
        targetLang = "ru";
        syncLanguageUI();
      });
      presetsWrap.append(btn);
    });

    srcSelect.addEventListener("change", () => {
      sourceLang = srcSelect.value;
      if (sourceLang === targetLang) targetLang = sourceLang === "ru" ? "en" : "ru";
      syncLanguageUI();
    });

    tgtSelect.addEventListener("change", () => {
      targetLang = tgtSelect.value;
      if (sourceLang === targetLang) sourceLang = targetLang === "ru" ? "en" : "ru";
      syncLanguageUI();
    });

    $("#swap-langs-btn").addEventListener("click", () => {
      [sourceLang, targetLang] = [targetLang, sourceLang];
      syncLanguageUI();
    });

    syncLanguageUI();
  }

  function syncLanguageUI() {
    $("#source-lang").value = sourceLang;
    $("#target-lang").value = targetLang;
    localStorage.setItem(LANG_PREF_KEY, JSON.stringify({ sourceLang, targetLang }));

    document.querySelectorAll(".lang-card").forEach(card => {
      card.classList.toggle("selected", card.dataset.code === sourceLang && targetLang === "ru");
    });

    const srcObj = getLang(sourceLang);
    const tgtObj = getLang(targetLang);

    $("#active-pair-label").textContent = `${srcObj.name} → ${tgtObj.name}`;
    $("#word-input").placeholder = srcObj.placeholder || "Введите слова или фразы построчно";
    $("#th-term").textContent = `Слово / фраза (${srcObj.name})`;
    $("#th-meaning").textContent = `Перевод (${tgtObj.name})`;
    $("#dir-term-opt").textContent = `${srcObj.name} → ${tgtObj.name}`;
    $("#dir-meaning-opt").textContent = `${tgtObj.name} → ${srcObj.name}`;
  }

  // --- Сохранённые наборы ---
  function renderSavedList(areaId, listId) {
    const store = loadStore();
    const area = $(areaId), list = $(listId);
    if (!area || !list) return;
    area.hidden = !store.sets.length;
    list.innerHTML = "";
    store.sets.forEach(set => {
      const langBadge = set.sourceLang && set.targetLang
        ? `${getLang(set.sourceLang).short}→${getLang(set.targetLang).short} · `
        : "";
      const row = document.createElement("div");
      row.className = "saved-item";
      row.innerHTML = `<div><strong>${escapeHtml(set.name || "Мой список")}</strong><small>${langBadge}${countLabel(set.words.length)} · ${new Date(set.updated).toLocaleDateString("ru-RU")}</small></div>
        <div class="saved-item-actions"><button type="button" class="text-button" data-open="${set.id}">Открыть</button><button type="button" class="text-button" data-delete="${set.id}" aria-label="Удалить список">×</button></div>`;
      list.append(row);
    });

    list.querySelectorAll("[data-open]").forEach(b => b.addEventListener("click", () => {
      const set = loadStore().sets.find(x => x.id === b.dataset.open);
      if (set) {
        words = structuredClone(set.words);
        currentSetId = set.id;
        if (set.sourceLang && set.targetLang) {
          sourceLang = set.sourceLang;
          targetLang = set.targetLang;
          syncLanguageUI();
        }
        renderReview();
        showScreen("review-screen");
      }
    }));

    list.querySelectorAll("[data-delete]").forEach(b => b.addEventListener("click", () => {
      if (!confirm("Удалить этот список?")) return;
      const store = loadStore();
      store.sets = store.sets.filter(x => x.id !== b.dataset.delete);
      saveStore(store);
      renderSaved();
    }));
  }

  function renderSaved() {
    renderSavedList("#saved-area", "#saved-list");
    renderSavedList("#saved-area-step0", "#saved-list-step0");
  }

  function updateInputCount() {
    $("#input-count").textContent = countLabel(splitWords($("#word-input").value).length);
  }

  // --- Шаг 02: Проверка и редактирование ---
  function renderReview() {
    const body = $("#word-rows");
    body.innerHTML = "";
    words.forEach((w, i) => {
      const tr = document.createElement("tr");
      tr.innerHTML = `<td><input aria-label="Слово или фраза" data-field="term" data-index="${i}" value="${escapeHtml(w.term)}"></td>
        <td><input aria-label="Перевод" data-field="meaning" data-index="${i}" value="${escapeHtml(w.meaning || "")}" placeholder="Добавьте перевод"></td>
        <td><button type="button" class="remove-row" data-remove="${i}" aria-label="Удалить строку">×</button></td>`;
      body.append(tr);
    });
    $("#review-count").textContent = countLabel(words.length);
    body.querySelectorAll("input").forEach(input => input.addEventListener("input", () => {
      const w = words[Number(input.dataset.index)];
      w[input.dataset.field] = input.value;
    }));
    body.querySelectorAll("[data-remove]").forEach(btn => btn.addEventListener("click", () => {
      words.splice(Number(btn.dataset.remove), 1);
      renderReview();
    }));
  }

  function addRow() {
    words.push({ term: "", meaning: "" });
    renderReview();
    const inputs = $("#word-rows").querySelectorAll("tr:last-child input");
    inputs[0]?.focus();
  }

  // --- Перевод: Google (основной) + Lingva / MyMemory (запасные) ---
  function prepareQueryTerm(term) {
    let cleaned = normalize(term);
    const langCfg = getLang(sourceLang);
    // Убираем артикль/частицу только если это отдельное слово (ровно 2 токена), не трогая устойчивые фразы
    if (langCfg.stripArticles && cleaned.split(/\s+/).length === 2) {
      cleaned = cleaned.replace(langCfg.stripArticles, "");
    }
    return cleaned;
  }

  function decodeEntities(str) {
    return String(str || "")
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&amp;/g, "&")
      .trim();
  }

  function isGarbageTranslation(original, candidate) {
    if (!candidate) return true;
    const origNorm = original.toLowerCase().replace(/[.,!?¡¿]/g, "").trim();
    const candNorm = candidate.toLowerCase().replace(/[.,!?¡¿]/g, "").trim();
    if (!candNorm || origNorm === candNorm) return true;
    if (/MYMEMORY WARNING|QUERY LENGTH LIMIT/i.test(candidate)) return true;
    return false;
  }

  async function fetchGoogleTranslate(query) {
    try {
      const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${encodeURIComponent(sourceLang)}&tl=${encodeURIComponent(targetLang)}&dt=t&dt=bd&q=${encodeURIComponent(query)}`;
      const res = await fetch(url);
      if (!res.ok) return "";
      const data = await res.json();

      const wordCount = query.split(/\s+/).length;

      // Для одиночных слов берём до 3 словарных значений, для фраз и сочетаний — цельный перевод
      if (wordCount === 1 && Array.isArray(data?.[1])) {
        const variants = [];
        for (const posGroup of data[1]) {
          if (Array.isArray(posGroup?.[1])) {
            for (const word of posGroup[1].slice(0, 2)) {
              const clean = normalize(word).toLowerCase();
              if (clean && !variants.includes(clean)) variants.push(clean);
              if (variants.length >= 3) break;
            }
          }
          if (variants.length >= 3) break;
        }
        if (variants.length) return variants.join(", ");
      }

      const main = Array.isArray(data?.[0]) ? data[0].map(chunk => chunk?.[0] || "").join("") : "";
      return isGarbageTranslation(query, main) ? "" : normalize(main).toLowerCase();
    } catch {
      return "";
    }
  }

  async function fetchBackupTranslate(query) {
    const isSingleWord = query.split(/\s+/).length === 1;

    // 1. Запасной источник №1: Lingva
    try {
      const sl = sourceLang === "zh-CN" ? "zh" : sourceLang;
      const tl = targetLang === "zh-CN" ? "zh" : targetLang;
      const res = await fetch(`https://lingva.ml/api/v1/${encodeURIComponent(sl)}/${encodeURIComponent(tl)}/${encodeURIComponent(query)}`);
      if (res.ok) {
        const data = await res.json();
        let clean = normalize(decodeEntities(data?.translation || ""));
        if (isSingleWord) clean = clean.toLowerCase().replace(/[.]+$/, "");
        if (!isGarbageTranslation(query, clean)) return clean;
      }
    } catch { /* переходим к следующему запасному */ }

    // 2. Запасной источник №2: MyMemory
    try {
      const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(query)}&langpair=${encodeURIComponent(sourceLang)}|${encodeURIComponent(targetLang)}`;
      const res = await fetch(url);
      if (!res.ok) return "";
      const data = await res.json();
      if (data.responseStatus !== 200) return "";

      const candidates = [];
      const seen = new Set();
      const addCandidate = (text) => {
        let clean = decodeEntities(text);
        if (isSingleWord) clean = clean.toLowerCase().replace(/[.]+$/, "");
        clean = normalize(clean);
        if (isGarbageTranslation(query, clean)) return;
        if (!seen.has(clean.toLowerCase())) {
          seen.add(clean.toLowerCase());
          candidates.push(clean);
        }
      };

      if (Array.isArray(data.matches)) {
        const sortedMatches = [...data.matches]
          .filter(m => Number(m.match) >= 0.7 && Number(m.quality) >= 50)
          .sort((a, b) => (Number(b.match) * Number(b.quality)) - (Number(a.match) * Number(a.quality)));

        for (const m of sortedMatches) {
          addCandidate(m.translation);
          if (candidates.length >= (isSingleWord ? 2 : 1)) break;
        }
      }

      if (!candidates.length && data?.responseData?.translatedText) {
        addCandidate(data.responseData.translatedText);
      }

      return candidates.join(", ");
    } catch {
      return "";
    }
  }

  async function lookupTranslation(rawTerm) {
    const query = prepareQueryTerm(rawTerm);
    const primary = await fetchGoogleTranslate(query);
    if (primary) return primary;
    return await fetchBackupTranslate(query);
  }

  async function translateList() {
    const terms = splitWords($("#word-input").value);
    if (!terms.length) { alert("Сначала добавьте хотя бы одно слово или фразу."); return; }
    currentSetId = null;
    words = terms.map(term => ({ term, meaning: "" }));
    $("#translate-btn").disabled = true;
    $("#translate-btn").textContent = "Ищу переводы…";
    $("#translation-status").textContent = "Подбираем точные значения…";
    showScreen("review-screen");
    renderReview();

    for (let i = 0; i < words.length; i++) {
      try {
        words[i].meaning = await lookupTranslation(words[i].term);
      } catch {
        words[i].meaning = "";
      }
      const row = $("#word-rows").children[i];
      const input = row?.querySelector('[data-field="meaning"]');
      if (input && document.activeElement !== input) input.value = words[i].meaning;
      $("#translation-status").textContent = `Обработано ${i + 1} из ${words.length}. Проверьте значения перед началом.`;
    }

    const missing = words.filter(w => !w.meaning).length;
    $("#translation-status").textContent = missing
      ? `Не удалось автоматически перевести ${missing} ${countLabel(missing)}. Заполните их вручную.`
      : "Переводы готовы. Проверьте, подходят ли они к Вашему уроку.";
    $("#translate-btn").disabled = false;
    $("#translate-btn").innerHTML = 'Найти переводы <span>↗</span>';
  }

  function saveCurrentSet() {
    const clean = words.map(w => ({ term: normalize(w.term), meaning: normalize(w.meaning) })).filter(w => w.term && w.meaning);
    if (clean.length < 2) { alert("Для тренировки нужно хотя бы две заполненные пары."); return false; }
    words = clean;
    const store = loadStore();
    const id = currentSetId || (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()));
    const existing = store.sets.findIndex(s => s.id === id);
    const set = {
      id,
      name: clean.slice(0, 3).map(w => w.term).join(", "),
      sourceLang,
      targetLang,
      words: clean,
      updated: Date.now()
    };
    if (existing >= 0) store.sets[existing] = set; else store.sets.unshift(set);
    store.sets = store.sets.slice(0, 30);
    saveStore(store);
    currentSetId = id;
    return true;
  }

  // --- Шаг 03: Тренировка ---
  function getPrompt(item) {
    return direction === "meaning" ? item.meaning : item.term;
  }

  function getAnswer(item) {
    return direction === "meaning" ? item.term : item.meaning;
  }

  function startStudy(selectedMode, selectedWords = words) {
    if (selectedWords.length < 2) { alert("Нужно хотя бы две пары."); return; }
    mode = selectedMode || "mixed";
    direction = $("#flash-direction").value || "term";
    queue = [...selectedWords].sort(() => Math.random() - .5);
    index = 0; correct = 0; errors = []; matchState = null;
    $("#result-mode").hidden = true;
    showScreen("study-screen");
    nextExercise();
  }

  function activeMode() {
    if (mode !== "mixed") return mode;
    return ["flash", "quiz", "match"][index % 3];
  }

  function updateProgress() {
    const total = queue.length;
    $("#progress-label").textContent = `${Math.min(index + 1, total)} / ${total}`;
    $("#score-label").textContent = `Верно: ${correct}`;
    $("#progress-bar").style.width = `${Math.min(index / total * 100, 100)}%`;
  }

  function hideExercises() {
    ["flash-mode", "quiz-mode", "match-mode", "result-mode"].forEach(id => $("#" + id).hidden = true);
  }

  function nextExercise() {
    stopSpeech();
    if (index >= queue.length) { showResult(); return; }
    hideExercises();
    updateProgress();
    const current = activeMode();
    $("#study-title").textContent = current === "flash" ? "Карточки" : current === "quiz" ? "Выбрать вариант" : "Сопоставление";
    if (current === "flash") renderFlash();
    if (current === "quiz") renderQuiz();
    if (current === "match") renderMatch();
  }

  function renderFlash() {
    $("#flash-mode").hidden = false;
    flashRevealed = false;
    const item = queue[index];
    const card = $("#flash-card");
    const isMeaningFront = direction === "meaning";
    const srcName = getLang(sourceLang).name;
    const tgtName = getLang(targetLang).name;

    card.classList.remove("is-flipped");
    $("#flash-front-tag").textContent = isMeaningFront ? tgtName : srcName;
    $("#flash-back-tag").textContent = isMeaningFront ? srcName : tgtName;
    $("#flash-word").textContent = getPrompt(item);
    $("#flash-answer").textContent = getAnswer(item);
    $("#reveal-btn").hidden = false;
    $("#flash-rating").hidden = true;
  }

  function revealFlash() {
    if (flashRevealed) return;
    flashRevealed = true;
    $("#flash-card").classList.add("is-flipped");
    $("#reveal-btn").hidden = true;
    $("#flash-rating").hidden = false;
  }

  function toggleFlash() {
    if (!flashRevealed) revealFlash();
    else $("#flash-card").classList.toggle("is-flipped");
  }

  function rateFlash(known) {
    if (known) correct++; else errors.push(queue[index]);
    index++;
    nextExercise();
  }

  function renderQuiz() {
    $("#quiz-mode").hidden = false;
    quizLocked = false;
    const current = queue[index];
    $("#quiz-word").textContent = getPrompt(current);
    $("#quiz-feedback").textContent = "";
    $("#quiz-feedback").className = "feedback";
    $("#next-quiz-btn").hidden = true;

    const distractors = words.filter(w => w.term !== current.term).sort(() => Math.random() - .5).slice(0, 3);
    const options = [current, ...distractors].sort(() => Math.random() - .5);
    const wrap = $("#quiz-options");
    wrap.innerHTML = "";

    options.forEach(option => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "option";
      btn.textContent = getAnswer(option);
      btn.addEventListener("click", () => {
        if (quizLocked) return;
        quizLocked = true;
        const right = option.term === current.term;
        btn.classList.add(right ? "correct" : "wrong");
        if (right) {
          correct++;
          $("#quiz-feedback").textContent = "Верно!";
          $("#quiz-feedback").classList.add("good");
        } else {
          errors.push(current);
          $("#quiz-feedback").textContent = `Не совсем. Правильный ответ: ${getAnswer(current)}`;
          $("#quiz-feedback").classList.add("bad");
          [...wrap.children].forEach((el, i) => { if (options[i].term === current.term) el.classList.add("correct"); });
        }
        [...wrap.children].forEach(el => el.disabled = true);
        $("#next-quiz-btn").hidden = false;
      });
      wrap.append(btn);
    });
  }

  function renderMatch() {
    $("#match-mode").hidden = false;
    const chunk = queue.slice(index, index + Math.min(5, queue.length - index));
    if (chunk.length < 2) { index = queue.length; nextExercise(); return; }
    matchState = { chunk, selected: null, matched: new Set(), mistakes: new Set() };
    $("#match-feedback").textContent = "";
    $("#next-match-btn").hidden = true;

    const left = [...chunk].sort(() => Math.random() - .5);
    const right = [...chunk].sort(() => Math.random() - .5);
    const board = $("#match-board");
    board.innerHTML = "";

    [left, right].forEach((list, col) => {
      const column = document.createElement("div");
      column.className = "match-column";
      list.forEach(w => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "match-card";
        btn.textContent = col === 0 ? getPrompt(w) : getAnswer(w);
        btn.dataset.term = w.term;
        btn.dataset.col = col;
        btn.addEventListener("click", () => selectMatch(btn));
        column.append(btn);
      });
      board.append(column);
    });
  }

  function selectMatch(btn) {
    if (!matchState || matchState.matched.has(btn.dataset.term) || btn.disabled) return;
    if (!matchState.selected) {
      matchState.selected = btn;
      btn.classList.add("selected");
      return;
    }
    const first = matchState.selected;
    if (first === btn || first.dataset.col === btn.dataset.col) {
      first.classList.remove("selected");
      matchState.selected = btn;
      btn.classList.add("selected");
      return;
    }
    const term = first.dataset.col === "0" ? first.dataset.term : btn.dataset.term;
    const answerText = first.dataset.col === "1" ? first.textContent : btn.textContent;
    const pair = matchState.chunk.find(w => w.term === term);
    first.classList.remove("selected");
    matchState.selected = null;

    if (pair && getAnswer(pair) === answerText) {
      matchState.matched.add(term);
      [first, btn].forEach(el => { el.classList.add("matched"); el.disabled = true; });
      correct++;
      $("#match-feedback").textContent = "Есть пара!";
      $("#match-feedback").className = "feedback good";
      if (matchState.matched.size === matchState.chunk.length) {
        $("#next-match-btn").hidden = false;
        $("#match-feedback").textContent = "Все пары найдены!";
      }
    } else {
      matchState.mistakes.add(term);
      [first, btn].forEach(el => {
        el.classList.add("mismatch");
        setTimeout(() => el.classList.remove("mismatch"), 360);
      });
      $("#match-feedback").textContent = "Не совпало. Попробуйте ещё раз.";
      $("#match-feedback").className = "feedback bad";
    }
    $("#score-label").textContent = `Верно: ${correct}`;
  }

  function nextMatch() {
    const chunk = matchState.chunk;
    chunk.forEach(w => { if (matchState.mistakes.has(w.term)) errors.push(w); });
    index += chunk.length;
    nextExercise();
  }

  function showResult() {
    hideExercises();
    $("#result-mode").hidden = false;
    $("#progress-label").textContent = `${queue.length} / ${queue.length}`;
    $("#progress-bar").style.width = "100%";
    $("#score-label").textContent = `Верно: ${correct}`;
    $("#result-score").textContent = `${correct} из ${queue.length}`;
    $("#result-title").textContent = errors.length ? "Есть что повторить" : "Отличная работа!";
    $("#result-copy").textContent = errors.length
      ? `В список ошибок попало ${errors.length} ${countLabel(errors.length).replace(/^\d+\s/, "")}. Повторите их ещё раз — и закрепим результат.`
      : "Все элементы пройдены без ошибок. Можно возвращаться к списку или пройти его ещё раз.";
    $("#repeat-errors-btn").hidden = !errors.length;
  }

  function exitStudy() {
    stopSpeech();
    showScreen("entry-screen");
    renderSaved();
  }

  // --- События навигации, озвучки и клавиатуры ---
  $("#confirm-lang-btn").addEventListener("click", () => showScreen("entry-screen"));
  $("#change-lang-btn").addEventListener("click", () => showScreen("lang-screen"));
  $("#word-input").addEventListener("input", updateInputCount);
  $("#translate-btn").addEventListener("click", translateList);
  $("#manual-btn").addEventListener("click", () => {
    const terms = splitWords($("#word-input").value);
    if (!terms.length) { alert("Сначала добавьте слова или фразы."); return; }
    words = terms.map(term => ({ term, meaning: "" }));
    currentSetId = null;
    $("#translation-status").textContent = "Заполните переводы вручную.";
    renderReview();
    showScreen("review-screen");
  });
  $("#add-row-btn").addEventListener("click", addRow);
  $("#back-edit-btn").addEventListener("click", () => showScreen("entry-screen"));
  $("#start-btn").addEventListener("click", () => {
    if (words.some(w => !normalize(w.term) || !normalize(w.meaning))) {
      alert("Заполните исходный текст и перевод в каждой строке или удалите пустые строки.");
      return;
    }
    if (!saveCurrentSet()) return;
    startStudy($("#mode-select").value);
  });

  $("#reveal-btn").addEventListener("click", revealFlash);
  $("#flash-card").addEventListener("click", toggleFlash);
  $("#flash-card").addEventListener("keydown", (e) => {
    if (e.key === " " || e.key === "Enter") {
      e.preventDefault();
      toggleFlash();
    }
  });

  $("#speak-flash-btn").addEventListener("click", (e) => {
    e.stopPropagation();
    const item = queue[index];
    if (item) speakStudyTerm(item.term, $("#speak-flash-btn"));
  });

  $("#speak-quiz-btn").addEventListener("click", () => {
    const item = queue[index];
    if (item) speakStudyTerm(item.term, $("#speak-quiz-btn"));
  });

  $("#again-btn").addEventListener("click", () => rateFlash(false));
  $("#know-btn").addEventListener("click", () => rateFlash(true));
  $("#next-quiz-btn").addEventListener("click", () => { index++; nextExercise(); });
  $("#next-match-btn").addEventListener("click", nextMatch);
  $("#exit-study-btn").addEventListener("click", exitStudy);
  $("#repeat-errors-btn").addEventListener("click", () => {
    const unique = [...new Map(errors.map(w => [w.term, w])).values()];
    startStudy("mixed", unique);
  });
  $("#restart-btn").addEventListener("click", () => startStudy(mode, words));
  $("#finish-btn").addEventListener("click", exitStudy);

  document.addEventListener("keydown", (e) => {
    if ($("#study-screen").hidden) return;
    if (["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName)) return;

    if (!$("#flash-mode").hidden) {
      if (e.key === " ") {
        e.preventDefault();
        toggleFlash();
      } else if (e.key === "a" || e.key === "A" || e.key === "ф" || e.key === "Ф") {
        const item = queue[index];
        if (item) speakStudyTerm(item.term, $("#speak-flash-btn"));
      } else if (flashRevealed && e.key === "1") {
        rateFlash(false);
      } else if (flashRevealed && e.key === "2") {
        rateFlash(true);
      }
    } else if (!$("#quiz-mode").hidden) {
      if (e.key === "a" || e.key === "A" || e.key === "ф" || e.key === "Ф") {
        const item = queue[index];
        if (item) speakStudyTerm(item.term, $("#speak-quiz-btn"));
      }
    }
  });

  initLanguages();
  renderSaved();
  updateInputCount();
})();