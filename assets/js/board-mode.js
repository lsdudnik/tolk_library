/* Board-only bootstrap. The ordinary page keeps its original DOM and styles. */
(() => {
  const script = document.currentScript;
  const url = new URL(location.href);
  if (url.searchParams.get('embed') !== '1' && window.self === window.top) return;
  const root = document.documentElement;
  root.classList.add('site-board');
  root.dataset.boardLayout = script.dataset.boardLayout || 'material';
  // Some board browsers block third-party storage. Keep the active exercise
  // usable without promising persistence beyond the current frame.
  const memory = new Map();
  let storage = null;
  try { storage = window.localStorage; storage.getItem('tolk-board-storage-probe'); } catch (_) { storage = null; }
  window.tolkBoardStorage = {
    get persistent() { return storage !== null; },
    getItem(key) {
      if (storage) { try { const value=storage.getItem(key); if(value!==null)memory.set(key,value);return value; } catch (_) { storage=null; } }
      return memory.has(key) ? memory.get(key) : null;
    },
    setItem(key,value) {
      memory.set(key,String(value));
      if (storage) { try { storage.setItem(key,value); } catch (_) { storage=null; } }
    },
    removeItem(key) {
      memory.delete(key);
      if(storage) { try { storage.removeItem(key); } catch (_) { storage=null; } }
    }
  };
  if (url.searchParams.get('embed') !== '1') {
    url.searchParams.set('embed', '1');
    try { history.replaceState(history.state, '', url); } catch (_) {}
  }
  const style = document.createElement('link');
  style.rel = 'stylesheet';
  style.href = new URL('../css/board-mode.css', script.src);
  document.head.append(style);
  document.addEventListener('DOMContentLoaded', () => {
    const title = script.dataset.boardTitle || document.title;
    const bar = document.createElement('div');
    bar.className = 'site-board-bar';
    const label = document.createElement('span');
    label.textContent = title;
    const link = document.createElement('a');
    url.searchParams.delete('embed');
    url.hash = '';
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = 'Методичка';
    const arrow = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    arrow.setAttribute('viewBox', '0 0 16 16');
    arrow.setAttribute('width', '14');
    arrow.setAttribute('height', '14');
    arrow.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(arrow.namespaceURI, 'path');
    path.setAttribute('d', 'M4 12 12 4M5 4h7v7');
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', 'currentColor');
    path.setAttribute('stroke-width', '1.5');
    path.setAttribute('stroke-linecap', 'round');
    path.setAttribute('stroke-linejoin', 'round');
    arrow.append(path);
    link.append(arrow);
    link.setAttribute('aria-label', 'Открыть обычную страницу: ' + title);
    bar.append(label, link);
    document.body.prepend(bar);
    const workspace = document.querySelector('[data-embed-workspace]');
    if (root.dataset.boardLayout === 'scenes' && workspace?.classList.contains('tm')) {
      const host = workspace.parentElement === document.body ? workspace : workspace.parentElement;
      if (host.parentElement === document.body && workspace.querySelector(':scope > .main')) {
        host.classList.add('site-board-host');
        workspace.querySelector(':scope > .main').classList.add('site-board-scroll');
        root.classList.add('site-board-ready');
      }
    } else if (root.dataset.boardLayout === 'prepositions' && workspace?.parentElement?.parentElement === document.body) {
      const host = workspace.parentElement;
      const section = workspace.querySelector(':scope > section');
      if (section) {
        host.classList.add('site-board-host');
        section.classList.add('site-board-scroll');
        root.classList.add('site-board-ready');
      }
    } else if (['trainer', 'prepositions', 'material', 'review', 'quest'].includes(root.dataset.boardLayout)) {
      let host = script.dataset.boardHost && document.querySelector(script.dataset.boardHost);
      if (script.dataset.boardGroup) {
        const group = [...document.querySelectorAll(script.dataset.boardGroup)];
        if (group.length && group.every(el => el.parentElement === document.body)) {
          host = document.createElement('div');
          host.className = 'site-board-group';
          group[0].before(host);
          host.append(...group);
        }
      }
      if (host?.parentElement === document.body) {
        host.classList.add('site-board-host', 'site-board-scroll');
        root.classList.add('site-board-ready');
      }
    }
    // Only explicitly audited, non-interactive introduction elements are omitted.
    if (script.dataset.boardHide) {
      document.querySelectorAll(script.dataset.boardHide).forEach(el => {
        el.classList.add('site-board-intro');
      });
    }
  }, { once: true });
})();
