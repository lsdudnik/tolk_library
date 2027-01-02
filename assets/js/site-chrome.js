(() => {
  const scriptEl = document.currentScript;
  const siteRoot = scriptEl ? new URL('../../', scriptEl.src) : new URL('/', location.href);
  const rootIndexPath = new URL('index.html', siteRoot).pathname;
  const cookieHref = new URL('cookie-consent.html', siteRoot).pathname;
  const privacyHref = new URL('privacy.html', siteRoot).pathname;
  const currentPath = location.pathname.endsWith('/')
    ? location.pathname + 'index.html'
    : location.pathname;
  if (currentPath === rootIndexPath) return;
  // The independent detective game already fits explicit embed mode. In a real
  // frame use the same shell-free game; do not add the board bar or restyle it.
  if (window.self !== window.top && currentPath === new URL('shelves/tolkovoe-buro/3112/Buro-Game.html', siteRoot).pathname
      && new URLSearchParams(location.search).get('embed') !== '1') {
    const url = new URL(location.href);
    url.searchParams.set('embed', '1');
    try { history.replaceState(history.state, '', url); } catch (_) {}
    return;
  }
  // Opted-in board pages use an independent compact layout, not the legacy scroll alignment.
  if (document.documentElement.classList.contains('site-board')) return;
  if (new URLSearchParams(location.search).get('embed') === '1') {
    const workspace = document.querySelector('[data-embed-workspace]');
    let anchor = null;
    if (location.hash) {
      try {
        anchor = document.getElementById(decodeURIComponent(location.hash.slice(1)));
      } catch {
        anchor = null;
      }
    }
    if (workspace && !anchor) {
      // Wait for the material's deferred scripts and web fonts: both change layout.
      const align = () => {
        const root = document.documentElement;
        const top = Math.max(0, Math.round(workspace.getBoundingClientRect().top + window.scrollY));
        if (top > 0) {
          // Leave enough document height to align even a short workspace.
          root.style.setProperty('--embed-workspace-top', top + 'px');
          root.classList.add('site-embed-aligned');
        }
        window.scrollTo({ top, behavior: 'instant' });
        requestAnimationFrame(() => {
          const delta = Math.round(workspace.getBoundingClientRect().top);
          if (delta !== 0) window.scrollTo({ top: window.scrollY + delta, behavior: 'instant' });
        });
      };
      const waitForAnimations = () => {
        const animations = typeof document.getAnimations === 'function'
          ? document.getAnimations().filter((animation) => {
            const timing = animation.effect && animation.effect.getComputedTiming
              ? animation.effect.getComputedTiming()
              : null;
            return timing && timing.endTime !== Infinity;
          })
          : [];
        if (!animations.length) return Promise.resolve();
        return Promise.race([
          Promise.allSettled(animations.map((animation) => animation.finished)),
          new Promise((resolve) => setTimeout(resolve, 1000)),
        ]);
      };
      const alignAfterFonts = () => {
        const waitForFonts = document.fonts && document.fonts.ready
          ? document.fonts.ready.then(() => {}, () => {})
          : Promise.resolve();
        waitForFonts.then(waitForAnimations).then(align);
      };
      document.addEventListener('DOMContentLoaded', () => {
        // Force layout so pending fonts start loading before waiting for them.
        void workspace.offsetHeight;
        requestAnimationFrame(alignAfterFonts);
      }, { once: true });
    }
    return;
  }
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
  const pathParts = location.pathname.split('/').filter(Boolean);
  const subjectId = pathParts[0] === 'shelves' ? pathParts[1] : '';
  const isScoreScalesPage = subjectId === 'score-scales';
  const isInformaticsPage = subjectId === 'informatics';
  const isLanguagesPage = subjectId === 'foreign-languages';
  const isMathPage = subjectId === 'mathematics';
  const isRussianPage = subjectId === 'russian';
  const isBiologyPage = subjectId === 'biology';
  const isPhysicsPage = subjectId === 'physics';
  const isChemistryPage = subjectId === 'chemistry';
  const isHistoryPage = subjectId === 'history';
  const previousPage = document.referrer ? new URL(document.referrer) : null;
  const cameFromHome = previousPage?.origin === location.origin
    && [rootIndexPath, siteRoot.pathname].includes(previousPage.pathname);
  const backHref = isScoreScalesPage
    ? `${rootIndexPath}#scores`
    : isInformaticsPage
      ? (cameFromHome
        ? `${rootIndexPath}#informatics`
        : new URL('shelves/informatics/index.html', siteRoot).pathname)
      : isLanguagesPage
        ? `${rootIndexPath}#languages`
        : isMathPage
          ? (cameFromHome
            ? `${rootIndexPath}#math`
            : new URL('shelves/mathematics/index.html', siteRoot).pathname)
          : isRussianPage
            ? `${rootIndexPath}#russian`
            : isBiologyPage
              ? `${rootIndexPath}#biology`
              : isPhysicsPage || isChemistryPage
                ? (cameFromHome
                  ? `${rootIndexPath}#${subjectId}`
                  : new URL(`shelves/${subjectId}/index.html`, siteRoot).pathname)
                : isHistoryPage
                  ? `${rootIndexPath}#history`
                  : rootIndexPath;
  const backLabel = isScoreScalesPage
    ? 'К шкалам'
    : isInformaticsPage
      ? (cameFromHome ? 'К информатике' : 'На полку')
      : isLanguagesPage
        ? 'К языкам'
        : isMathPage
          ? (cameFromHome ? 'К математике' : 'На полку')
          : isRussianPage
            ? 'К русскому языку'
            : isBiologyPage
              ? 'К биологии'
              : isPhysicsPage
                ? (cameFromHome ? 'К физике' : 'На полку')
                : isChemistryPage
                  ? (cameFromHome ? 'К химии' : 'На полку')
                  : isHistoryPage
                    ? 'К истории'
                    : 'На главную';
  header.innerHTML = `
    <a class="site-back" href="${backHref}"><span aria-hidden="true">←</span> ${backLabel}</a>
    <div class="site-header-right">
      <button class="site-copy-link" type="button">Скопировать ссылку</button>
      <a class="site-brand" href="${rootIndexPath}" aria-label="Толковая методичка — на главную">
        <img class="site-brand-mark" src="${new URL('assets/images/favicon.svg', siteRoot).pathname}" width="43" height="43" alt="" aria-hidden="true">
        <span class="site-brand-name">Толковая<br>методичка</span>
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
    <div class="site-footer-feedback"><span class="site-footer-legal"><a href="${cookieHref}">Согласие на использование cookie</a> · <a href="${privacyHref}">Политика обработки персональных данных</a> · <button type="button" data-cookie-settings>Настроить cookie</button></span></div>`;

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
  if (!document.querySelector('script[data-site-chrome-page]')) body.prepend(header);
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
  for (const control of [copyBtn, ...channelDialog.querySelectorAll('.site-channel-options a, .site-channel-dialog-close')]) {
    control.addEventListener('pointerdown', (event) => {
      if (event.pointerType !== 'touch' || !event.isPrimary) return;
      control.classList.add('is-touch-pressed');
      event.target.addEventListener('lostpointercapture', () => control.classList.remove('is-touch-pressed'), { once: true });
    }, { passive: true });
  }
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

  if (!document.querySelector('link[href$="site-chrome.css"]')) {
    const stylesheet = document.createElement('link');
    stylesheet.rel = 'stylesheet';
    stylesheet.href = new URL('../css/site-chrome.css', scriptEl.src).href;
    stylesheet.setAttribute('data-site-chrome', '');
    document.head.append(stylesheet);
  }

  if (scriptEl && !document.querySelector('script[data-tolk-cookie-consent]')) {
    const consentScript = document.createElement('script');
    consentScript.src = new URL('cookie-consent.js', scriptEl.src).href;
    consentScript.defer = true;
    consentScript.setAttribute('data-tolk-cookie-consent', '');
    document.head.append(consentScript);
  }
})();
