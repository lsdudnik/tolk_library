(() => {
  const scriptEl = document.currentScript;
  const rootIndexPath = scriptEl ? new URL('index.html', scriptEl.src).pathname : '/index.html';
  const cookieHref = scriptEl ? new URL('cookie-consent.html', scriptEl.src).pathname : '/cookie-consent.html';
  const privacyHref = scriptEl ? new URL('privacy.html', scriptEl.src).pathname : '/privacy.html';
  const currentPath = location.pathname.endsWith('/')
    ? location.pathname + 'index.html'
    : location.pathname;
  if (currentPath === rootIndexPath) return;
  if (new URLSearchParams(location.search).get('embed') === '1') return;
  if (document.body.classList.contains('has-site-chrome')) return;

  const body = document.body;
  const previousBodyStyle = getComputedStyle(body);
  const page = document.createElement('div');
  page.id = 'site-page-content';
  page.style.display = 'flex';
  page.style.flexDirection = 'column';
  page.style.flex = '1 0 auto';
  page.style.minWidth = '0';
  page.style.gap = previousBodyStyle.gap;
  page.style.justifyContent = previousBodyStyle.justifyContent;
  page.style.alignItems = previousBodyStyle.alignItems;
  page.style.padding = previousBodyStyle.padding;
  page.style.maxWidth = previousBodyStyle.maxWidth;

  while (body.firstChild) page.append(body.firstChild);

  const header = document.createElement('header');
  header.id = 'site-header';
  header.className = 'site-header';
  const path = location.pathname;
  const isInformaticsPage = path.includes('/shelves/informatics/');
  const isLanguagesPage = path.includes('/shelves/languages/');
  const isMathPage = path.includes('/shelves/math/');
  const isRussianPage = path.includes('/shelves/russian/');
  const isBiologyPage = path.includes('/shelves/biology/');
  const isExamPage = path.includes('/shelves/exams/');
  const backHref = isInformaticsPage
    ? 'index.html'
    : isLanguagesPage
      ? `${rootIndexPath}#spanish`
      : isMathPage
        ? `${rootIndexPath}#math`
        : isRussianPage
          ? `${rootIndexPath}#russian`
          : isBiologyPage
            ? `${rootIndexPath}#biology`
            : isExamPage
              ? `${rootIndexPath}#scores`
              : rootIndexPath;
  const backLabel = isInformaticsPage
    ? 'На полку'
    : isLanguagesPage
      ? 'К языкам'
      : isMathPage
        ? 'К математике'
        : isRussianPage
          ? 'К русскому языку'
          : isBiologyPage
            ? 'К биологии'
            : isExamPage
              ? 'К шкалам'
              : 'На главную';
  header.innerHTML = `
    <a class="site-back" href="${backHref}"><span aria-hidden="true">←</span> ${backLabel}</a>
    <div class="site-header-right">
      <button class="site-copy-link" type="button">Скопировать ссылку</button>
      <a class="site-brand" href="${rootIndexPath}" aria-label="ТОЛКовая методичка — на главную">
        <span class="site-brand-mark" aria-hidden="true">Т</span>
        <span class="site-brand-name">ТОЛКовая<br>методичка</span>
      </a>
    </div>`;

  const footer = document.createElement('footer');
  footer.id = 'site-footer';
  footer.className = 'site-footer';
  footer.innerHTML = `
    <span class="site-footer-greeting">С теплом к знаниям &lt;3</span>
    <div class="site-footer-right">
      <span class="site-footer-mark"><span aria-hidden="true">✳</span> ТОЛК <span aria-hidden="true">✳</span></span>
      <nav class="site-footer-links" aria-label="Канал ТОЛК">
        <a href="https://t.me/tolk_inf" data-social-dialog target="_blank" rel="noopener noreferrer" aria-haspopup="dialog" aria-controls="site-channel-dialog">Подписаться на канал <span aria-hidden="true">↗</span></a>
      </nav>
    </div>
    <p class="site-footer-feedback"><span class="site-footer-note">Нашли ошибку или хотите предложить материал? <a href="https://t.me/ms_Dudnik" target="_blank" rel="noopener noreferrer">Напишите автору <span aria-hidden="true">↗</span></a></span><span class="site-footer-legal"><a href="${cookieHref}">Согласие на использование cookie</a> · <a href="${privacyHref}">Политика обработки персональных данных</a> · <button type="button" data-cookie-settings>Настроить cookie</button></span></p>`;

  const copyHint = document.createElement('div');
  copyHint.className = 'site-copy-hint';
  copyHint.setAttribute('role', 'status');
  copyHint.setAttribute('aria-live', 'polite');
  copyHint.hidden = true;

  const channelDialog = document.createElement('dialog');
  channelDialog.className = 'site-channel-dialog';
  channelDialog.id = 'site-channel-dialog';
  channelDialog.setAttribute('aria-labelledby', 'site-channel-dialog-title');
  channelDialog.innerHTML = `
    <div class="site-channel-dialog-inner">
      <div class="site-channel-dialog-heading">
        <div>
          <p class="site-channel-dialog-eyebrow">Подписывайтесь</p>
          <h2 id="site-channel-dialog-title">Канал «ТОЛК»</h2>
        </div>
        <button class="site-channel-dialog-close" type="button" data-dialog-close aria-label="Закрыть окно">×</button>
      </div>
      <p class="site-channel-dialog-copy">Выберите площадку, на которой вам удобно читать канал.</p>
      <nav class="site-channel-options" aria-label="Площадки канала ТОЛК">
        <a href="https://vk.com/tolk_inf" target="_blank" rel="noopener noreferrer">ВКонтакте <span aria-hidden="true">↗</span></a>
        <a href="https://www.tiktok.com/@tolk_inf" target="_blank" rel="noopener noreferrer">TikTok <span aria-hidden="true">↗</span></a>
        <a href="https://max.ru/join/_gVQJP6U0ZWoKEZnPuKGLLc2lOEzl1t6G4oqEDFwImY" target="_blank" rel="noopener noreferrer">MAX <span aria-hidden="true">↗</span></a>
        <a href="https://dzen.ru/tolk_inf" target="_blank" rel="noopener noreferrer">Дзен <span aria-hidden="true">↗</span></a>
        <a href="https://t.me/tolk_inf" target="_blank" rel="noopener noreferrer">Telegram <span aria-hidden="true">↗</span></a>
      </nav>
    </div>`;

  body.classList.add('has-site-chrome');
  body.style.padding = '0';
  body.style.margin = '0';
  body.style.maxWidth = 'none';
  body.prepend(header);
  body.append(page, footer, copyHint, channelDialog);

  footer.querySelector('[data-social-dialog]')?.addEventListener('click', (event) => {
    if (typeof channelDialog.showModal !== 'function') return;
    event.preventDefault();
    channelDialog.showModal();
  });
  channelDialog.querySelector('[data-dialog-close]')?.addEventListener('click', () => channelDialog.close());
  channelDialog.addEventListener('click', (event) => {
    if (event.target === channelDialog) channelDialog.close();
  });

  const copyBtn = header.querySelector('.site-copy-link');
  let copyTimer = null;
  const showCopyHint = (text) => {
    copyHint.textContent = text;
    copyHint.hidden = false;
    clearTimeout(copyTimer);
    copyTimer = setTimeout(() => {
      copyHint.hidden = true;
      copyBtn.textContent = 'Скопировать ссылку';
    }, 6000);
  };
  copyBtn?.addEventListener('click', async () => {
    const shareUrl = new URL(location.href);
    shareUrl.searchParams.set('embed', '1');
    const url = shareUrl.toString();
    let copied = false;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(url);
        copied = true;
      }
    } catch {}
    if (!copied) {
      const input = document.createElement('input');
      input.value = url;
      input.setAttribute('readonly', '');
      input.style.position = 'fixed';
      input.style.opacity = '0';
      document.body.append(input);
      input.select();
      try {
        copied = document.execCommand('copy');
      } catch {}
      input.remove();
    }
    if (copied) {
      copyBtn.textContent = 'Ссылка скопирована';
      showCopyHint('Ссылка скопирована. Чтобы встроить материал на интерактивную доску, выберите инструмент iframe и вставьте ссылку.');
    } else {
      showCopyHint('Не удалось скопировать автоматически — скопируйте ссылку из адресной строки.');
    }
  });

  const stylesheet = document.createElement('link');
  stylesheet.rel = 'stylesheet';
  stylesheet.href = new URL('site-chrome.css', scriptEl.src).href;
  document.head.append(stylesheet);

  if (scriptEl && !document.querySelector('script[data-tolk-cookie-consent]')) {
    const consentScript = document.createElement('script');
    consentScript.src = new URL('cookie-consent.js', scriptEl.src).href;
    consentScript.defer = true;
    consentScript.setAttribute('data-tolk-cookie-consent', '');
    document.head.append(consentScript);
  }
})();
