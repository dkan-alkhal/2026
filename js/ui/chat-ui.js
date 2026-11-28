/* أدوات رسائل الشات المشتركة بين موقع الزوار ولوحة الإدارة: تنظيف النص ورسم فقاعات الرسائل. */
(function (DK) {
  'use strict';

  const esc = DK.utils.escapeHtml;
  const MAX = 1000; // يجب أن يطابق حد النص في firestore.rules
  const zone = 'Asia/Amman';
  const fmtTime = new Intl.DateTimeFormat('ar-JO-u-nu-latn', { timeZone: zone, hour: 'numeric', minute: '2-digit' });
  const fmtShort = new Intl.DateTimeFormat('ar-JO-u-nu-latn', { timeZone: zone, day: 'numeric', month: 'numeric' });
  const fmtKey = new Intl.DateTimeFormat('en-CA', { timeZone: zone });

  function dayLabel(ms) {
    if (fmtKey.format(ms) === fmtKey.format(Date.now())) return 'اليوم';
    if (fmtKey.format(ms) === fmtKey.format(Date.now() - 86400000)) return 'أمس';
    return fmtShort.format(ms);
  }

  DK.chatUi = {
    MAX,

    /* يوحّد الأسطر ويحذف الفراغات الزائدة ويقصّ النص على الحد المسموح */
    clean(text) {
      return String(text || '').replace(/\r\n?/g, '\n').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, MAX);
    },

    dayLabel,

    /* own: قيمة from التي تُعرض كرسالتي (user في موقع الزوار، admin في الإدارة) */
    bubbles(messages, own) {
      let lastDay = '';
      return messages.map((m) => {
        const day = fmtKey.format(m.createdAt);
        const sep = day === lastDay ? '' : `<p class="chat__day">${esc(dayLabel(m.createdAt))}</p>`;
        lastDay = day;
        return `${sep}<div class="msg ${m.from === own ? 'msg--mine' : 'msg--theirs'}"><p dir="auto">${esc(m.text)}</p><time>${esc(fmtTime.format(m.createdAt))}</time></div>`;
      }).join('');
    },
  };
})(window.DK);
