(() => {
  if (location.pathname === '/' || location.pathname.endsWith('/index.html')) return;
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
  const isSpanishPage = path.includes('/shelves/spanish/');
  const isExamPage = path.includes('/shelves/exams/');
  const backHref = isInformaticsPage
    ? 'index.html'
    : isSpanishPage
      ? '../../index.html#spanish'
      : isExamPage
        ? '../../index.html#scores'
        : '../../index.html';
  const backLabel = isInformaticsPage
    ? 'На полку'
    : isSpanishPage
      ? 'К испанскому'
      : isExamPage
        ? 'К шкалам'
        : 'На главную';
  header.innerHTML = `
    <a class="site-back" href="${backHref}"><span aria-hidden="true">←</span> ${backLabel}</a>
    <a class="site-brand" href="../../index.html" aria-label="ТОЛКовая методичка — на главную">
      <span class="site-brand-mark" aria-hidden="true">Т</span>
      <span class="site-brand-name">ТОЛКовая<br>методичка</span>
    </a>`;

  const footer = document.createElement('footer');
  footer.id = 'site-footer';
  footer.className = 'site-footer';
  footer.innerHTML = `
    <span class="site-footer-greeting">С теплом к знаниям</span>
    <div class="site-footer-right">
      <span class="site-footer-mark"><span aria-hidden="true">✳</span> ТОЛК <span aria-hidden="true">✳</span></span>
      <nav class="site-footer-links" aria-label="Социальные сети">
        <a href="https://t.me/tolk_inf" target="_blank" rel="noopener noreferrer">Telegram <span aria-hidden="true">↗</span></a>
        <a href="https://max.ru/join/_gVQJP6U0ZWoKEZnPuKGLLc2lOEzl1t6G4oqEDFwImY" target="_blank" rel="noopener noreferrer">MAX <span aria-hidden="true">↗</span></a>
      </nav>
    </div>
    <p class="site-footer-feedback">Нашли ошибку или хотите предложить материал? <a href="https://t.me/tolk_inf" target="_blank" rel="noopener noreferrer">Напишите в канал <span aria-hidden="true">↗</span></a></p>`;

  body.classList.add('has-site-chrome');
  body.style.padding = '0';
  body.style.margin = '0';
  body.style.maxWidth = 'none';
  body.prepend(header);
  body.append(page, footer);

  const stylesheet = document.createElement('link');
  stylesheet.rel = 'stylesheet';
  stylesheet.href = new URL('site-chrome.css', document.currentScript.src).href;
  document.head.append(stylesheet);

  const fonts = document.createElement('link');
  fonts.rel = 'stylesheet';
  fonts.href = 'https://fonts.googleapis.com/css2?family=Anonymous+Pro:wght@400;700&family=Unbounded:wght@400;500;600&display=swap';
  document.head.append(fonts);
})();
