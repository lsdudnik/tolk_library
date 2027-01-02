// Переходы между сценами: docs/MATERIAL-RULES.md, раздел 6.
window.sceneNavigation = (() => {
  const gap = 12;
  let pageTop = 0;
  history.scrollRestoration = 'manual';

  // Запоминаем положение до запроса полноэкранного режима.
  document.addEventListener('click', () => {
    if (!document.fullscreenElement) pageTop = window.scrollY;
  }, true);
  document.addEventListener('fullscreenchange', () => {
    if (!document.fullscreenElement) {
      requestAnimationFrame(() => window.scrollTo({ top: pageTop, behavior: 'instant' }));
    }
  });

  function initial(count, fallback = 0) {
    const match = /^#s(\d+)$/.exec(location.hash);
    const index = match ? Number(match[1]) - 1 : -1;
    return index >= 0 && index < count ? index : fallback;
  }

  function finish(index, source, {
    anchor = document.querySelector('.main'),
    heading = anchor.querySelector('h1,h2'),
    nav = document.querySelector('#nav-list, #navList, #nl'),
    panel
  } = {}) {
    const hash = `#s${index + 1}`;
    if (location.hash !== hash) history.replaceState(history.state, '', hash);
    if (nav && nav.children[index]) {
      const active = nav.children[index];
      nav.querySelector('[aria-current]')?.removeAttribute('aria-current');
      active.setAttribute('aria-current', 'step');
      if (nav.scrollWidth > nav.clientWidth) {
        const item = active.getBoundingClientRect();
        const list = nav.getBoundingClientRect();
        if (item.left < list.left) nav.scrollLeft += item.left - list.left;
        else if (item.right > list.right) nav.scrollLeft += item.right - list.right;
      }
    }
    if (source === 'initial') return;
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
    const boardScroll = document.documentElement.classList.contains('site-board-ready')
      && !document.fullscreenElement && heading.closest('.site-board-scroll');
    if (boardScroll) {
      panel && (panel.scrollTop = 0);
      const top = anchor === boardScroll ? 0 : Math.max(0, anchor.getBoundingClientRect().top - boardScroll.getBoundingClientRect().top + boardScroll.scrollTop);
      boardScroll.scrollTo({ top, behavior: 'instant' });
      return;
    }
    const bounds = heading.getBoundingClientRect();
    const full = document.fullscreenElement;
    if (!full && source !== 'footer' && bounds.top >= 0 && bounds.bottom <= innerHeight &&
        (!panel || bounds.top >= panel.getBoundingClientRect().top)) return;
    if (panel) panel.scrollTop = 0;
    if (full) {
      full.scrollTo({ top: 0, behavior: 'instant' });
      return;
    }
    const top = anchor.getBoundingClientRect().top + window.scrollY - gap;
    // В двухколоночных разборах высота рабочей области ограничена экраном.
    if (panel) {
      document.body.style.setProperty('min-height', `calc(100dvh + ${Math.max(0, top)}px)`, 'important');
    } else {
      anchor.style.minHeight = `calc(100dvh - ${gap}px)`;
    }
    window.scrollTo({ top, behavior: 'instant' });
  }

  return { initial, finish };
})();
