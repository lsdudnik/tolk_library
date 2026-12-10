(() => {
  const button = document.querySelector("[data-home-like]");
  if (!button) return;

  const status = document.querySelector("[data-home-like-status]");
  const count = button.querySelector("[data-home-like-count]");
  const buttonLabel = button.textContent.trim();
  const exactCount = new Intl.NumberFormat("ru");
  const compactCount = new Intl.NumberFormat("ru", { notation: "compact", maximumFractionDigits: 0 });
  const storageKey = "tolk_homepage_like_visitor";
  const countCacheKey = "tolk_homepage_like_count";
  const countCacheMaxAge = 5 * 60 * 1000;
  const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  const errorMessage = "Не удалось сохранить лайк. Попробуйте ещё раз.";
  const { supabaseUrl, supabaseKey } = button.dataset;
  let submitting = false;
  let liked = false;
  let messageTimer;
  let countRequest = 0;

  function showMessage(message) {
    clearTimeout(messageTimer);
    status.textContent = message;
    messageTimer = setTimeout(() => {
      status.textContent = "";
    }, 6000);
  }

  function getVisitorId() {
    let id = localStorage.getItem(storageKey);
    if (!uuidPattern.test(id ?? "")) {
      const bytes = crypto.getRandomValues(new Uint8Array(16));
      bytes[6] = (bytes[6] & 0x0f) | 0x40;
      bytes[8] = (bytes[8] & 0x3f) | 0x80;
      const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
      id = [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join("-");
      localStorage.setItem(storageKey, id);
    }
    return id;
  }

  async function request(functionName, visitorId) {
    if (!supabaseUrl || !supabaseKey?.startsWith("sb_publishable_")) {
      throw new Error("Likes backend is not configured");
    }

    const url = new URL(`/rest/v1/rpc/${functionName}`, supabaseUrl);
    const readCount = visitorId === undefined;
    const headers = { apikey: supabaseKey };
    const controller = new AbortController();
    const options = { headers, signal: controller.signal };
    if (readCount) {
      options.cache = "no-store";
    } else {
      options.method = "POST";
      options.body = JSON.stringify({ p_visitor_id: visitorId });
      headers["Content-Type"] = "application/json";
    }
    const timer = setTimeout(() => controller.abort(), readCount ? 8000 : 15000);
    try {
      const response = await fetch(url, options);
      if (!response.ok) throw new Error("Likes request failed");
      return await response.json();
    } finally {
      clearTimeout(timer);
    }
  }

  function showCount(total) {
    count.textContent = (total < 100000 ? exactCount : compactCount).format(total);
    count.title = exactCount.format(total);
    count.hidden = false;
    button.setAttribute("aria-label", `${buttonLabel}. Всего лайков: ${count.title}`);
  }

  function restoreCount() {
    try {
      const cached = JSON.parse(localStorage.getItem(countCacheKey));
      const age = Date.now() - cached?.savedAt;
      if (age >= 0 && age < countCacheMaxAge && Number.isSafeInteger(cached.total) && cached.total >= 0) {
        showCount(cached.total);
      }
    } catch {
      // A blocked or invalid cache does not prevent a server request.
    }
  }

  async function refreshCount() {
    const currentRequest = ++countRequest;
    try {
      const total = await request("tolk_homepage_like_count");
      if (currentRequest !== countRequest || !Number.isSafeInteger(total) || total < 0) return;
      showCount(total);
      localStorage.setItem(countCacheKey, JSON.stringify({ total, savedAt: Date.now() }));
    } catch {
      // Keep the last confirmed value, if available.
    }
  }

  function showLiked(animate = false) {
    if (liked) return;
    liked = true;
    button.classList.add("is-liked");
    button.classList.toggle("like-pop", animate);
  }

  async function restoreLike() {
    try {
      if (await request("tolk_has_homepage_like", getVisitorId()) === true) showLiked();
    } catch {
      // A failed lookup does not establish whether a like exists.
    }
  }

  button.addEventListener("click", async () => {
    if (submitting) return;
    if (liked) {
      showMessage("Вы уже оставили лайк. Спасибо за поддержку!");
      return;
    }

    submitting = true;
    button.setAttribute("aria-busy", "true");
    clearTimeout(messageTimer);
    status.textContent = "";
    try {
      const created = await request("tolk_add_homepage_like", getVisitorId());
      if (typeof created !== "boolean") throw new Error("Unexpected likes response");
      showLiked(created);
      refreshCount();
      showMessage(created
        ? "Спасибо! Ваша поддержка очень важна"
        : "Вы уже оставили лайк. Спасибо за поддержку!");
    } catch {
      showMessage(errorMessage);
    } finally {
      submitting = false;
      button.removeAttribute("aria-busy");
    }
  });

  restoreCount();
  refreshCount();
  restoreLike();
})();
