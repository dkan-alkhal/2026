/*
 * الإعدادات الافتراضية. أغلبها يمكن تغييره من لوحة الإدارة (تبويب الإعدادات)
 * والقيمة المحفوظة من اللوحة لها الأولوية على هذا الملف.
 */
window.DK = window.DK || {};

DK.config = Object.freeze({
  storeName: 'دكان الخال',
  area: 'مخيم مأدبا',
  timeZone: 'Asia/Amman',
  hours: { open: '09:00', close: '24:00' },

  // المبالغ بالفلس (أعداد صحيحة): 250 فلساً = 25 قرشاً
  deliveryFeeFils: 250,
  preorderEnabled: true,
  acceptingOrders: true,
  announcement: '',

  whatsappNumber: '',                         // مثل 0791234567 أو 962791234567
  cliq: { alias: 'KW1984', holderName: 'Khawla Mohammed Nassar', bank: 'بنك الاتحاد' },
  shopAddress: '',
  mapUrl: '',                                 // رابط موقع المحل على خرائط جوجل (اختياري)
  minOrderFils: 0,                            // الحد الأدنى لمجموع المنتجات، 0 = بدون حد
  deliveryZone: { lat: null, lng: null, radiusM: 800 }, // يُضبط من اللوحة
  siteUrl: '',                                // رابط الموقع بعد النشر
  // خوادم إضافية للمكالمات الصوتية (TURN) إن فشلت المكالمات على بعض شبكات الجوال. مثال: [{ urls: 'turn:...', username: '...', credential: '...' }]
  iceServers: [],
});
