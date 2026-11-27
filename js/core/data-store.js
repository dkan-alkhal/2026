/*
 * نقطة الدخول الوحيدة للبيانات. تختار Firebase إن وُجدت إعداداته،
 * وإلا فالوضع التجريبي. الواجهات لا تتعامل مع المصدر مباشرة.
 */
(function (DK) {
  'use strict';

  DK.connectStore = async (options) => {
    DK.store = DK.firebaseConfig
      ? await DK.createFirebaseStore(DK.firebaseConfig, options)
      : DK.createLocalStore();
    return DK.store;
  };

  /* دمج الإعدادات المحفوظة من اللوحة فوق الافتراضية */
  DK.mergeSettings = (saved = {}) => ({
    ...DK.config,
    ...saved,
    hours: { ...DK.config.hours, ...saved.hours },
    cliq: { ...DK.config.cliq, ...Object.fromEntries(Object.entries(saved.cliq || {}).filter(([, v]) => v)) },
    deliveryZone: { ...DK.config.deliveryZone, ...saved.deliveryZone },
  });
})(window.DK);
