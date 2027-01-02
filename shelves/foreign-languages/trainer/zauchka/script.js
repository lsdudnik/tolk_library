(() => {
  "use strict";
  const $ = (s) => document.querySelector(s);
  // Pointer interactions must not paint a keyboard focus ring after a scripted focus.
  const inputRoot = $("#top");
  document.addEventListener("pointerdown", () => { inputRoot.dataset.inputMethod = "pointer"; }, true);
  document.addEventListener("keydown", event => {
    if (!event.altKey && !event.ctrlKey && !event.metaKey) inputRoot.dataset.inputMethod = "keyboard";
  }, true);
  const storage = window.tolkBoardStorage || window.localStorage;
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
  let flashFaceFrame = 0;
  let studyResize = null;
  let studyFade = null;
  const customSelects = new Map();
  let activeSelect = null;

  const safeParse = (value, fallback) => { try { return JSON.parse(value) ?? fallback; } catch { return fallback; } };
  const loadStore = () => safeParse(storage.getItem(STORAGE_KEY), { sets: [] });
  const saveStore = (store) => storage.setItem(STORAGE_KEY, JSON.stringify(store));
  const normalize = (s) => String(s || "").trim().replace(/\s+/g, " ");
  const escapeHtml = (s) => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  function stripListMarkers(text) {
    return normalize(text).replace(/^(?:(?:[•●▪◦‣·>]+|[*+\p{Pd}−](?=\s|$)|\d+[.)](?=\s|$)|\[[ xX]\])\s*)+/u, "");
  }

  function cleanEntry(text) {
    let value = stripListMarkers(text);
    let previous;
    do {
      previous = value;
      value = value
        .replace(/[\s,，、:：•●▪◦‣·|\u200B\uFEFF]+$/u, "")
        .replace(/(?:\s+[\p{Pd}−]+|(?<!\.)\.|。)$/u, match =>
          match === "." && /(?:\p{L}\.){2,}$/u.test(value) ? match : "")
        .replace(/^(_{1,3}|\*{1,3}|\x60+)(.+?)\1$/u, "$2")
        .replace(/[*_\x60]+$/u, "")
        .trimEnd();
    } while (value !== previous);
    return value;
  }

  function parseEntries(text, pairs) {
    const entries = new Map();
    for (const line of text.split(/[\n;]+/)) {
      const entry = stripListMarkers(line);
      if (!entry) continue;
      // Сначала ищем отдельное тире, чтобы сохранить дефисы внутри слов.
      const dash = pairs && (/\s[\p{Pd}−]+|[\p{Pd}−]+\s/u.exec(entry)
        || /[–—―−]/u.exec(entry) || /[\p{Pd}]/u.exec(entry));
      const term = dash ? cleanEntry(entry.slice(0, dash.index)) : cleanEntry(entry);
      const meaning = dash ? cleanEntry(entry.slice(dash.index + dash[0].length)) : "";
      if (term || meaning) entries.set(JSON.stringify([term, meaning]), { term, meaning });
    }
    return [...entries.values()];
  }

  const readEntries = () => parseEntries($("#word-input").value, $("#pairs-format").checked);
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
      if (stepNum === n) el.setAttribute("aria-current", "step");
      else el.removeAttribute("aria-current");
    });
  }

  const embedWorkspace = new URLSearchParams(location.search).get("embed") === "1"
    ? $("[data-embed-workspace]") : null;

  function showScreen(id) {
    if (!$("#" + id).hidden) return;
    cancelStudyTransition();
    activeSelect?.();
    cancelAnimationFrame(flashFaceFrame);
    stopSpeech();
    screens.forEach(s => $("#" + s).hidden = s !== id);
    const stepMap = { "lang-screen": 0, "entry-screen": 1, "review-screen": 2, "study-screen": 3 };
    setStep(stepMap[id] ?? 0);
    if (embedWorkspace && !document.fullscreenElement && !document.documentElement.classList.contains("site-board")) {
      history.replaceState(history.state, "", `#s${stepMap[id] + 1}`);
      const top = Math.round(window.scrollY + embedWorkspace.getBoundingClientRect().top);
      document.documentElement.style.setProperty("--embed-workspace-top", top + "px");
      document.documentElement.classList.add("site-embed-aligned");
      window.scrollTo({ top, behavior: "instant" });
    } else {
      history.replaceState(history.state, "", `#s${stepMap[id] + 1}`);
      const heading = id === "study-screen" ? $("#study-title") : $("#" + id + " h2");
      heading.tabIndex = -1;
      heading.focus({preventScroll:true});
      const board = heading.closest(".site-board-scroll");
      if (document.fullscreenElement) document.fullscreenElement.scrollTo({top:0,behavior:"instant"});
      else if (board) board.scrollTo({top:0,behavior:"instant"});
      else if (id === "lang-screen") window.scrollTo({top:0,behavior:"instant"});
      else if (heading.getBoundingClientRect().top < 8 || heading.getBoundingClientRect().bottom > innerHeight - 8)
        window.scrollTo({top:Math.max(0,$(".workspace").getBoundingClientRect().top+scrollY-12),behavior:"instant"});
    }
  }

  function countLabel(n) {
    return `${n} ${n === 1 ? "элемент" : n >= 2 && n <= 4 ? "элемента" : "элементов"}`;
  }

  // --- Шаг 00: Выбор языка ---
  function initLanguages() {
    const savedPref = safeParse(storage.getItem(LANG_PREF_KEY), null);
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
    storage.setItem(LANG_PREF_KEY, JSON.stringify({ sourceLang, targetLang }));

    document.querySelectorAll(".lang-card").forEach(card => {
      const selected = card.dataset.code === sourceLang && targetLang === "ru";
      card.classList.toggle("selected", selected);
      card.setAttribute("aria-pressed", String(selected));
    });

    const srcObj = getLang(sourceLang);
    const tgtObj = getLang(targetLang);

    $("#active-pair-label").textContent = `${srcObj.name} → ${tgtObj.name}`;
    updateEntryFormat();
    $("#th-term").textContent = `Слово / фраза (${srcObj.name})`;
    $("#th-meaning").textContent = `Перевод (${tgtObj.name})`;
    $("#dir-term-opt").textContent = `${srcObj.name} → ${tgtObj.name}`;
    $("#dir-meaning-opt").textContent = `${tgtObj.name} → ${srcObj.name}`;
    customSelects.forEach(sync => sync());
  }

  // --- Сохранённые наборы ---
  function renderSavedList(areaId, listId) {
    const store = loadStore();
    const area = $(areaId), list = $(listId);
    if (!area || !list) return;
    area.hidden = !store.sets.length;
    if (!store.sets.length) area.open = false;
    if (storage.persistent === false) area.querySelector(".saved-title").textContent = "Наборы до закрытия доски";
    area.querySelector(".saved-count").textContent = String(store.sets.length);
    list.innerHTML = "";
    store.sets.forEach(set => {
      const langBadge = set.sourceLang && set.targetLang
        ? `${getLang(set.sourceLang).short}→${getLang(set.targetLang).short} · `
        : "";
      const row = document.createElement("div");
      row.className = "saved-item";
      row.innerHTML = `<div><strong>${escapeHtml(set.name || "Мой список")}</strong><small>${langBadge}${countLabel(set.words.length)} · ${new Date(set.updated).toLocaleDateString("ru-RU")}</small></div>
        <div class="saved-item-actions"><button type="button" class="text-button" data-open="${set.id}">Открыть</button><button type="button" class="text-button" data-delete="${set.id}" aria-label="Удалить список"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5m4-5v5"/></svg></button></div>`;
      list.append(row);
    });

    list.querySelectorAll("[data-open]").forEach(b => b.addEventListener("click", () => {
      const set = loadStore().sets.find(x => x.id === b.dataset.open);
      if (set) {
        words = structuredClone(set.words);
        $("#translation-status").textContent = "";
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
      const focusTarget = store.sets.length
        ? area.querySelector("summary")
        : area.closest(".panel").querySelector(".entry-actions .button-primary");
      focusTarget?.focus({ preventScroll: true });
    }));
  }

  function renderSaved() {
    renderSavedList("#saved-area", "#saved-list");
    renderSavedList("#saved-area-step0", "#saved-list-step0");
  }

  function updateEntryFormat() {
    const pairs = $("#pairs-format").checked;
    $("#input-label").textContent = pairs ? "Вставьте пары через тире" : "Вставьте слова или фразы";
    $("#word-input").placeholder = pairs ? "Слово — перевод" : getLang(sourceLang).placeholder;
    $("#translate-btn").textContent = pairs ? "Проверить пары" : "Найти переводы";
    $("#manual-btn").hidden = pairs;
    updateInputCount();
  }

  function updateInputCount() {
    $("#input-count").textContent = countLabel(readEntries().length);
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
      showSuggestion(tr, w);
    });
    $("#review-count").textContent = countLabel(words.length);
    body.querySelectorAll("input").forEach(input => input.addEventListener("input", () => {
      const w = words[Number(input.dataset.index)];
      w[input.dataset.field] = input.value;
      w.edited = true;
      delete w.suggestion;
      showSuggestion(input.closest("tr"), w);
    }));
    body.querySelectorAll("[data-remove]").forEach(btn => btn.addEventListener("click", () => {
      words.splice(Number(btn.dataset.remove), 1);
      renderReview();
    }));
  }

  function showSuggestion(row, word) {
    const cell = row.cells[1];
    cell.querySelector("button")?.remove();
    cell.classList.toggle("has-suggestion", Boolean(word.suggestion));
    if (!word.suggestion) return;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "text-button translation-suggestion";
    button.textContent = "Заменить на «" + word.suggestion + "» (Google)";
    button.addEventListener("click", () => {
      word.meaning = word.suggestion;
      const input = cell.querySelector("input");
      input.value = word.meaning;
      delete word.suggestion;
      showSuggestion(row, word);
      input.focus();
    });
    cell.append(button);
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

  async function fetchGoogleTranslate(query, alternatives, from = sourceLang, to = targetLang) {
    try {
      const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${encodeURIComponent(from)}&tl=${encodeURIComponent(to)}&dt=t&dt=bd&q=${encodeURIComponent(query)}`;
      const res = await fetch(url);
      if (!res.ok) return "";
      const data = await res.json();

      const main = Array.isArray(data?.[0]) ? data[0].map(chunk => chunk?.[0] || "").join("") : "";
      if (alternatives) {
        const dictionary = Array.isArray(data?.[1]) ? data[1] : [];
        alternatives.push(...[main, ...dictionary.flatMap(group => group?.[1] || [])]
          .filter(value => typeof value === "string" && value.trim()));
      }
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

  function differsClearly(meaning, alternatives) {
    const tokens = text => text.toLowerCase().normalize("NFKD").replace(/\p{M}/gu, "")
      .match(/[\p{L}\p{N}]+/gu) || [];
    const given = tokens(meaning);
    const known = alternatives.flatMap(tokens);
    // Общие слова и близкие формы не требуют подсказки.
    return given.length > 0 && known.length > 0 && !given.some(a => known.some(b =>
      a === b || (Math.min(a.length, b.length) >= 4 && a.slice(0, 3) === b.slice(0, 3))));
  }

  async function checkPair(term, meaning) {
    const forward = [];
    await fetchGoogleTranslate(term, forward);
    if (!forward.length) return null;
    if (!differsClearly(meaning, forward)) return "";
    // Обратная проверка помогает распознать синоним, пропущенный в прямом переводе.
    const reverse = [];
    await fetchGoogleTranslate(meaning, reverse, targetLang, sourceLang);
    if (!reverse.length) return null;
    return differsClearly(term, reverse) ? forward[0] : "";
  }

  async function translateList() {
    const pairs = $("#pairs-format").checked;
    const batch = readEntries();
    if (!batch.length) { alert("Сначала добавьте хотя бы одно слово или фразу."); return; }
    currentSetId = null;
    words = batch;
    $("#translation-status").textContent = pairs ? "Сверяем переводы с Google…" : "Подбираем переводы…";
    showScreen("review-screen");
    renderReview();

    const active = () => words === batch && !$("#review-screen").hidden;
    let unavailable = 0;
    for (const word of [...batch]) {
      if (!active()) return;
      if (!batch.includes(word) || word.edited || !word.term || (pairs && !word.meaning)) continue;
      const result = pairs
        ? await checkPair(word.term, word.meaning)
        : await lookupTranslation(word.term);
      if (!active()) return;
      const rowIndex = batch.indexOf(word);
      if (rowIndex < 0 || word.edited) continue;
      const row = $("#word-rows").children[rowIndex];
      if (pairs) {
        if (result === null) unavailable++;
        else if (result) {
          word.suggestion = result;
          showSuggestion(row, word);
        }
      } else {
        word.meaning = result;
        row.querySelector('[data-field="meaning"]').value = result;
      }
    }

    const missing = batch.filter(word => !word.term || !word.meaning).length;
    const status = pairs
      ? (unavailable ? "Часть переводов не удалось сверить с Google." : "Проверка завершена.")
      : "Поиск переводов завершён.";
    $("#translation-status").textContent = status + (missing ? " Заполните пустые поля вручную." : "");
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
    if (!selectedWords.length) return;
    cancelStudyTransition();
    mode = selectedMode || "mixed";
    $("#study-screen").dataset.studyMode = mode;
    direction = $('input[name="language-direction"]:checked').value || "term";
    queue = [...selectedWords].sort(() => Math.random() - .5);
    index = 0; correct = 0; errors = []; matchState = null;
    $("#result-mode").hidden = true;
    showScreen("study-screen");
    nextExercise();
  }

  function activeMode() {
    const exercise = mode === "mixed" ? ["flash", "quiz", "match"][index % 3] : mode;
    return exercise === "match" && queue.length - index === 1 ? "flash" : exercise;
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

  function cancelStudyTransition() {
    studyResize?.cancel();
    studyFade?.cancel();
    studyResize = studyFade = null;
    $("#study-screen").removeAttribute("data-resizing");
  }

  function nextExercise() {
    cancelAnimationFrame(flashFaceFrame);
    stopSpeech();
    const panel = $("#study-screen");
    const previous = panel.querySelector(".exercise:not([hidden])");
    const oldHeight = panel.getBoundingClientRect().height;
    cancelStudyTransition();
    if (index >= queue.length) { showResult(); return; }
    hideExercises();
    updateProgress();
    const current = activeMode();
    $("#study-title").textContent = current === "flash" ? "Карточки" : current === "quiz" ? "Выбрать вариант" : "Сопоставление";
    if (current === "flash") renderFlash();
    if (current === "quiz") renderQuiz();
    if (current === "match") renderMatch();

    // Mixed exercises have different natural heights. Move the panel boundary
    // rather than padding every short task to the tallest one.
    const exercise = $("#" + current + "-mode");
    if (mode !== "mixed" || !previous || previous === exercise ||
        document.documentElement.classList.contains("site-board") ||
        matchMedia("(prefers-reduced-motion: reduce)").matches ||
        typeof panel.animate !== "function") return;
    const newHeight = panel.getBoundingClientRect().height;
    if (Math.abs(newHeight - oldHeight) > 2) {
      panel.setAttribute("data-resizing", "");
      const resize = panel.animate([{height: oldHeight + "px"}, {height: newHeight + "px"}],
        {duration: 180, easing: "cubic-bezier(.2,.75,.25,1)"});
      studyResize = resize;
      resize.onfinish = () => {
        if (studyResize === resize) {
          studyResize = null;
          panel.removeAttribute("data-resizing");
        }
      };
    }
    studyFade = exercise.animate([{opacity:.8}, {opacity:1}], {duration:140, easing:"ease-out"});
  }

  function renderFlash() {
    $("#flash-mode").hidden = false;
    flashRevealed = false;
    const item = queue[index];
    const card = $("#flash-card");
    const isMeaningFront = direction === "meaning";
    const srcName = getLang(sourceLang).name;
    const tgtName = getLang(targetLang).name;

    const studyFace = card.querySelector(isMeaningFront ? ".flash-back" : ".flash-front");
    studyFace.append($("#speak-flash-btn"));
    card.classList.add("resetting");
    setFlashSide(false, true);
    void card.offsetWidth;
    card.classList.remove("resetting");
    $("#flash-front-tag").textContent = isMeaningFront ? tgtName : srcName;
    $("#flash-back-tag").textContent = isMeaningFront ? srcName : tgtName;
    $("#flash-word").textContent = getPrompt(item);
    $("#flash-answer").textContent = getAnswer(item);
    $("#reveal-btn").hidden = false;
    $("#flash-rating").hidden = true;
  }

  function setFlashSide(back, reset = false) {
    const card = $("#flash-card");
    const frontFace = card.querySelector(".flash-front");
    const backFace = card.querySelector(".flash-back");
    const moveFocus = card.contains(document.activeElement) || document.activeElement === $("#reveal-btn");
    card.classList.toggle("is-flipped", back);
    cancelAnimationFrame(flashFaceFrame);
    const started = performance.now();
    function paint() {
      const transform = getComputedStyle(card).transform;
      const cosine = transform === "none" ? 1 : Number(transform.slice(transform.indexOf("(")+1).split(",")[0]);
      const visibleBack = reset ? back : cosine < 0;
      frontFace.style.opacity = visibleBack ? "0" : "1";
      backFace.style.opacity = visibleBack ? "1" : "0";
      if (!reset && performance.now()-started < 900 && (visibleBack !== back || Math.abs(cosine)<.999))
        flashFaceFrame = requestAnimationFrame(paint);
      else {frontFace.style.opacity = back ? "0" : "1";backFace.style.opacity = back ? "1" : "0";}
    }
    paint();
    frontFace.inert = back;
    backFace.inert = !back;
    if (moveFocus) (back ? backFace : frontFace).querySelector(".flash-flip").focus({ preventScroll: true });
    if ($("#speak-flash-btn").parentElement.inert) stopSpeech();
  }

  function speakFlash() {
    const button = $("#speak-flash-btn");
    if (!$("#flash-mode").hidden && !button.parentElement.inert && queue[index]) {
      speakStudyTerm(queue[index].term, button);
    }
  }

  function revealFlash() {
    if (flashRevealed) return;
    flashRevealed = true;
    setFlashSide(true);
    $("#reveal-btn").hidden = true;
    $("#flash-rating").hidden = false;
  }

  function toggleFlash() {
    if (!flashRevealed) revealFlash();
    else setFlashSide(!$("#flash-card").classList.contains("is-flipped"));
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

    const answer = getAnswer(current);
    const textKey = text => normalize(text).normalize("NFC").toLowerCase();
    const prompt = textKey(getPrompt(current));
    const validAnswers = new Set(words.filter(w => textKey(getPrompt(w)) === prompt)
      .map(w => textKey(getAnswer(w))));
    const distractors = new Map();
    for (const word of words) {
      const candidate = getAnswer(word);
      const key = textKey(candidate);
      if (!validAnswers.has(key)) distractors.set(key, candidate);
    }
    const otherOptions = [...distractors.values()].sort(() => Math.random() - .5).slice(0, 3);
    const options = [answer, ...otherOptions].sort(() => Math.random() - .5);
    const wrap = $("#quiz-options");
    wrap.innerHTML = "";

    options.forEach(option => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "option";
      btn.textContent = option;
      btn.addEventListener("click", () => {
        if (quizLocked) return;
        quizLocked = true;
        const right = option === answer;
        btn.classList.add(right ? "correct" : "wrong");
        if (right) {
          correct++;
          $("#quiz-feedback").textContent = "Верно.";
          $("#quiz-feedback").classList.add("good");
        } else {
          errors.push(current);
          $("#quiz-feedback").textContent = `Неверно. Правильный ответ: ${getAnswer(current)}`;
          $("#quiz-feedback").classList.add("bad");
          [...wrap.children].forEach((el, i) => { if (options[i] === answer) el.classList.add("correct"); });
        }
        [...wrap.children].forEach(el => el.disabled = true);
        $("#score-label").textContent = `Верно: ${correct}`;
        $("#next-quiz-btn").hidden = false;
        $("#next-quiz-btn").focus({ preventScroll: true });
      });
      wrap.append(btn);
    });
  }

  function renderMatch() {
    $("#match-mode").hidden = false;
    const chunk = queue.slice(index, index + Math.min(5, queue.length - index));
    matchState = { chunk, selected: null, remaining: new Set(chunk), mistakes: new Set() };
    $("#match-feedback").textContent = "";
    $("#next-match-btn").hidden = true;

    const left = [...chunk].sort(() => Math.random() - .5);
    const right = [...chunk].sort(() => Math.random() - .5);
    const board = $("#match-board");
    board.innerHTML = "";
    board.style.setProperty("--match-rows", String(chunk.length));

    [left, right].forEach((list, col) => {
      const column = document.createElement("div");
      column.className = "match-column";
      list.forEach(w => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "match-card";
        btn.textContent = col === 0 ? getPrompt(w) : getAnswer(w);
        btn.dataset.col = col;
        btn.setAttribute("aria-pressed", "false");
        btn.addEventListener("click", () => selectMatch(btn));
        column.append(btn);
      });
      board.append(column);
    });
  }

  function selectMatch(btn) {
    if (!matchState || btn.disabled) return;
    $("#match-board").querySelectorAll(".mismatch").forEach(el=>el.classList.remove("mismatch"));
    if (!matchState.selected) {
      matchState.selected = btn;
      btn.classList.add("selected");
      btn.setAttribute("aria-pressed", "true");
      return;
    }
    const first = matchState.selected;
    if (first === btn || first.dataset.col === btn.dataset.col) {
      first.classList.remove("selected");
      first.setAttribute("aria-pressed", "false");
      matchState.selected = btn;
      btn.classList.add("selected");
      btn.setAttribute("aria-pressed", "true");
      return;
    }
    const prompt = first.dataset.col === "0" ? first.textContent : btn.textContent;
    const answer = first.dataset.col === "1" ? first.textContent : btn.textContent;
    const candidates = [...matchState.remaining].filter(w => getPrompt(w) === prompt);
    const pair = candidates.find(w => getAnswer(w) === answer);
    first.classList.remove("selected");
    first.setAttribute("aria-pressed", "false");
    matchState.selected = null;

    if (pair) {
      matchState.remaining.delete(pair);
      [first, btn].forEach(el => { el.classList.add("matched"); el.disabled = true; });
      correct++;
      $("#match-feedback").textContent = "Пара найдена.";
      $("#match-feedback").className = "feedback good";
      if (!matchState.remaining.size) {
        $("#next-match-btn").hidden = false;
        $("#match-feedback").textContent = "Все пары найдены.";
        $("#next-match-btn").focus({ preventScroll: true });
      }
    } else {
      matchState.mistakes.add(candidates[0]);
      [first, btn].forEach(el => {
        el.classList.add("mismatch");

      });
      $("#match-feedback").textContent = "Не совпало. Попробуйте ещё раз.";
      $("#match-feedback").className = "feedback bad";
    }
    $("#score-label").textContent = `Верно: ${correct}`;
  }

  function nextMatch() {
    const chunk = matchState.chunk;
    chunk.forEach(w => { if (matchState.mistakes.has(w)) errors.push(w); });
    index += chunk.length;
    nextExercise();
  }

  function showResult() {
    hideExercises();
    $("#result-mode").hidden = false;
    $("#study-title").textContent = "Результаты";
    $("#restart-btn").classList.toggle("button-primary", !errors.length);
    $("#restart-btn").classList.toggle("button-quiet", Boolean(errors.length));
    $("#progress-label").textContent = `${queue.length} / ${queue.length}`;
    $("#progress-bar").style.width = "100%";
    $("#score-label").textContent = `Верно: ${correct}`;
    $("#result-score").textContent = `${correct} из ${queue.length}`;
    $("#result-title").textContent = errors.length ? "Есть что повторить" : "Без ошибок";
    $("#result-copy").textContent = errors.length
      ? `В список ошибок попало ${errors.length} ${countLabel(errors.length).replace(/^\d+\s/, "")}. Можно повторить только эти карточки.`
      : "Можно вернуться к списку или пройти тренировку ещё раз.";
    $("#repeat-errors-btn").hidden = !errors.length;
    $("#result-title").tabIndex = -1;
    $("#result-title").focus({ preventScroll: true });
  }

  function exitStudy() {
    stopSpeech();
    showScreen("entry-screen");
    renderSaved();
  }

  // --- События навигации, озвучки и клавиатуры ---
  $("#confirm-lang-btn").addEventListener("click", () => showScreen("entry-screen"));
  $("#change-lang-btn").addEventListener("click", () => showScreen("lang-screen"));
  document.querySelectorAll('[name="entry-format"]').forEach(radio => radio.addEventListener("change", updateEntryFormat));
  $("#word-input").addEventListener("input", updateInputCount);
  $("#translate-btn").addEventListener("click", translateList);
  $("#manual-btn").addEventListener("click", () => {
    const entries = readEntries();
    if (!entries.length) { alert("Сначала добавьте слова или фразы."); return; }
    words = entries;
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
    startStudy($('input[name="language-mode"]:checked').value);
  });

  $("#reveal-btn").addEventListener("click", revealFlash);
  document.querySelectorAll(".flash-flip").forEach(button => button.addEventListener("click", toggleFlash));
  $("#speak-flash-btn").addEventListener("click", speakFlash);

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
    startStudy("mixed", [...new Set(errors)]);
  });
  $("#restart-btn").addEventListener("click", () => startStudy(mode, words));
  $("#finish-btn").addEventListener("click", exitStudy);

  document.addEventListener("keydown", (e) => {
    if ($("#study-screen").hidden) return;
    if (["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName)) return;

    if (!$("#flash-mode").hidden) {
      if (e.key === " " && !e.target.closest("button")) {
        e.preventDefault();
        toggleFlash();
      } else if (e.key === "a" || e.key === "A" || e.key === "ф" || e.key === "Ф") {
        speakFlash();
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

  if (document.fullscreenEnabled && window.top === window.self) {
    const trainer = $("#top");
    const workspace = $(".workspace");
    const hideTitle = $("#hide-title-btn");
    let workspaceWidth;

    function resizeFullscreenWorkspace() {
      if (document.fullscreenElement !== trainer) return;
      const style = getComputedStyle(trainer);
      const availableWidth = trainer.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      const scale = Math.min(1.12, availableWidth / workspaceWidth);
      trainer.style.setProperty("--fullscreen-workspace-scale", scale);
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
    $(".close-fullscreen").addEventListener("click", exitFullscreen);
    document.addEventListener("fullscreenchange", () => {
      const fullscreen = document.fullscreenElement === trainer;
      const label = fullscreen ? "Выйти из полноэкранного режима" : "Полноэкранный режим";
      hideTitle.setAttribute("aria-label",label);
      hideTitle.title=label;
      resizeFullscreenWorkspace();
    });
    window.addEventListener("resize", resizeFullscreenWorkspace);
  }

  function mountSelect(select) {
    const wrap = select.parentElement;
    const label = wrap.querySelector("label");
    label.id = select.id + "-label";
    const trigger = document.createElement("button");
    const list = document.createElement("div");
    trigger.type = "button";
    trigger.className = "language-select-trigger";
    trigger.id = select.id + "-trigger";
    trigger.setAttribute("aria-labelledby", label.id+" "+trigger.id);
    trigger.setAttribute("aria-haspopup","listbox");
    trigger.setAttribute("aria-expanded","false");
    list.id = select.id+"-options";
    list.className = "language-select-options";
    list.setAttribute("role","listbox");
    list.setAttribute("aria-labelledby",label.id);
    trigger.setAttribute("aria-controls",list.id);
    list.hidden = true;
    const popover = typeof list.showPopover === "function";
    if (popover) list.setAttribute("popover","manual");
    select.hidden = true;
    label.htmlFor = trigger.id;
    wrap.append(trigger,list);
    function close(restore=false) {
      if (list.hidden) return;
      if (popover && list.matches(":popover-open")) list.hidePopover();
      list.hidden=true;trigger.setAttribute("aria-expanded","false");
      if (activeSelect===close) activeSelect=null;
      if (restore) trigger.focus({preventScroll:true});
    }
    function focusOption(i) {
      const item=list.children[i];if (!item) return;
      item.focus({preventScroll:true});
      const r=item.getBoundingClientRect(), l=list.getBoundingClientRect();
      if (r.top<l.top) list.scrollTop+=r.top-l.top;
      else if (r.bottom>l.bottom) list.scrollTop+=r.bottom-l.bottom;
    }
    function position() {
      if(list.hidden)return;
      const r=trigger.getBoundingClientRect(), below=innerHeight-r.bottom-8, above=r.top-8;
      const up=below<Math.min(list.scrollHeight,180)&&above>below;
      list.style.maxHeight=Math.max(44,Math.min(320,up?above:below))+"px";
      if(popover){
        list.style.width=r.width+"px";list.style.left=r.left+"px";
        list.style.top=up?"auto":r.bottom+4+"px";
        list.style.bottom=up?innerHeight-r.top+4+"px":"auto";
      }else list.toggleAttribute("data-up",up);
    }
    function sync() {
      close();
      trigger.textContent=select.selectedOptions[0]?.label || "Выберите вариант";
      trigger.disabled=select.disabled;
      list.replaceChildren();
      for(const option of select.options){
        const item=document.createElement("button");item.type="button";item.tabIndex=-1;
        item.textContent=option.label;item.disabled=option.disabled;item.setAttribute("role","option");
        item.setAttribute("aria-selected",String(option.selected));
        item.onclick=()=>{select.value=option.value;close(true);select.dispatchEvent(new Event("change",{bubbles:true}));};
        list.append(item);
      }
    }
    function open(){
      if(trigger.disabled||!list.children.length)return;
      activeSelect?.();activeSelect=close;
      list.hidden=false;trigger.setAttribute("aria-expanded","true");
      if(popover)list.showPopover();
      position();focusOption(Math.max(0,select.selectedIndex));
    }
    trigger.onclick=()=>list.hidden?open():close(true);
    wrap.addEventListener("keydown",e=>{
      if(e.key==="Escape"&&!list.hidden){e.preventDefault();e.stopPropagation();close(true);return}
      if(e.key==="Tab"&&!list.hidden){close(true);return}
      if(!["ArrowDown","ArrowUp","Home","End"].includes(e.key))return;
      e.preventDefault();if(list.hidden){open();return}
      const i=Array.from(list.children).indexOf(document.activeElement),last=list.children.length-1;
      focusOption(Math.max(0,Math.min(last,{ArrowDown:i+1,ArrowUp:i-1,Home:0,End:last}[e.key])));
    });
    wrap.addEventListener("focusout",e=>{if(e.relatedTarget&&!wrap.contains(e.relatedTarget))close()});
    document.addEventListener("pointerdown",e=>{if(!wrap.contains(e.target))close()});
    window.addEventListener("resize",()=>close());
    document.addEventListener("scroll",e=>{if(e.target!==list&&!list.contains(e.target))position()},true);
    select.addEventListener("change",sync);
    customSelects.set(select.id,sync);sync();
  }

  initLanguages();
  ["source-lang","target-lang"].forEach(id=>mountSelect(document.getElementById(id)));
  // Проверка и учёба доступны только после заполнения списка.
  if (location.hash && !embedWorkspace) {
    const initial = sceneNavigation.initial(screens.length);
    if (initial === 1) {
      $("#lang-screen").hidden = true;
      $("#entry-screen").hidden = false;
      setStep(1);
    } else history.replaceState(history.state, "", "#s1");
  }
  renderSaved();
  updateInputCount();
})();
