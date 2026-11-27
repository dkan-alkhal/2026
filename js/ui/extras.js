/* تفضيلات العرض (خط كبير، تقليل الحركة) وتثبيت التطبيق على الهاتف. */
(function (DK) {
  'use strict';

  const KEY = 'dk.prefs.v1';
  const DEFAULTS = { large: false, noMotion: false };

  const prefs = {
    get: () => ({ ...DEFAULTS, ...(DK.utils.local.get(KEY, {}) || {}) }),
    set(patch) {
      const next = { ...prefs.get(), ...patch };
      DK.utils.local.set(KEY, next);
      prefs.apply(next);
      return next;
    },
    apply(p = prefs.get()) {
      document.documentElement.classList.toggle('text-large', !!p.large);
      document.documentElement.classList.toggle('no-motion', !!p.noMotion);
    },
  };

  /* تثبيت التطبيق: أندرويد/كروم يعطي حدثاً، وآيفون يحتاج خطوات يدوية */
  let deferred = null;
  const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent) && !window.MSStream;

  const install = {
    available: () => !isStandalone() && (!!deferred || isIos()),
    hint: () => (isIos() && !deferred ? 'في سفاري: اضغط زر المشاركة ثم «إضافة إلى الشاشة الرئيسية».' : ''),
    async prompt() {
      if (!deferred) return false;
      deferred.prompt();
      const { outcome } = await deferred.userChoice;
      deferred = null;
      return outcome === 'accepted';
    },
    listen(onChange) {
      window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; onChange(); });
      window.addEventListener('appinstalled', () => { deferred = null; onChange(); });
      onChange();
    },
  };

  /* خدمة العمل: تُسرّع الفتح وتعرض الواجهة دون إنترنت. البيانات والطلبات دائماً من الشبكة */
  function registerWorker() {
    if (!('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) return;
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').catch((err) => console.warn('sw', err));
    });
  }

  DK.prefs = prefs;
  DK.install = install;
  DK.registerWorker = registerWorker;
})(window.DK);
