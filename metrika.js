(function () {
  var CONSENT_KEY = 'tolk_cookie_consent_v1';
  var COUNTER_ID = 114836613;
  var loaded = false;

  function hasConsent() {
    try {
      var raw = localStorage.getItem(CONSENT_KEY);
      if (!raw) return false;
      var data;
      try {
        data = JSON.parse(raw);
      } catch (error) {
        data = { value: raw };
      }
      if (!data || data.value !== 'accepted') return false;
      if (data.expires && Date.now() > data.expires) return false;
      return true;
    } catch (error) {
      return false;
    }
  }

  function loadMetrika() {
    if (loaded) return;
    loaded = true;

    (function (m, e, t, r, i, k, a) {
      m[i] = m[i] || function () { (m[i].a = m[i].a || []).push(arguments); };
      m[i].l = 1 * new Date();
      for (var j = 0; j < document.scripts.length; j++) {
        if (document.scripts[j].src === r) return;
      }
      k = e.createElement(t);
      a = e.getElementsByTagName(t)[0];
      k.async = 1;
      k.src = r;
      a.parentNode.insertBefore(k, a);
    })(window, document, 'script', 'https://mc.yandex.ru/metrika/tag.js?id=' + COUNTER_ID, 'ym');

    ym(COUNTER_ID, 'init', {
      ssr: true,
      webvisor: true,
      clickmap: true,
      ecommerce: 'dataLayer',
      referrer: document.referrer,
      url: location.href,
      accurateTrackBounce: true,
      trackLinks: true
    });
  }

  window.tolkMetrikaLoad = loadMetrika;

  if (hasConsent()) loadMetrika();
})();
