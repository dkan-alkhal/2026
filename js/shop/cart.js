/* السلة: { productId: qty } محفوظة على جهاز الزبون. */
(function (DK) {
  'use strict';

  const KEY = 'dk.cart.v1';
  let items = {};
  const saved = DK.utils.local.get(KEY, {});
  Object.entries(saved || {}).forEach(([id, q]) => { if (Number.isInteger(q) && q > 0) items[id] = q; });

  const persist = () => DK.utils.local.set(KEY, items);

  DK.cart = {
    all: () => ({ ...items }),
    qty: (id) => items[id] || 0,
    set(id, qty) {
      const q = Math.max(0, Math.min(DK.order.MAX_QTY, qty));
      if (q) items[id] = q; else delete items[id];
      persist();
    },
    clear() { items = {}; persist(); },
    reload() { items = DK.utils.local.get(KEY, items) || {}; },
  };
})(window.DK);
