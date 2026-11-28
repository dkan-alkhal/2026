/*
 * شات الزبون مع الإدارة (صفحة #/chat).
 * يتطلب حساب الزبون (نفس حساب الطلب) لأن الرسائل تُربط بحسابه: chats/{uid} و chats/{uid}/messages.
 * الاسم يُسأل مرة واحدة مع أول رسالة، ويرى المدير الاسم مع الهاتف أو البريد.
 * الاشتراك بالرسائل يعمل فقط وأنت داخل صفحة الشات؛ أما مستند المحادثة (علامة «رد جديد») فيُتابَع دائماً بقراءة واحدة.
 */
(function (DK) {
  'use strict';

  const U = DK.utils;
  const esc = U.escapeHtml;
  const PROFILE = 'dk.customer.v1';
  const TITLE = 'شات مع الإدارة';
  const cur = {
    uid: '', chat: null, chatLoaded: false, msgs: [], msgsLoaded: false, msgsError: false,
    offChat: null, offMsgs: null, route: '', painted: '', first: true, reading: false,
  };

  function mode() {
    if (!DK.store) return 'loading';
    if (!DK.store.chat || !DK.account.enabled()) return 'unavailable';
    if (!DK.account.ready()) return 'loading';
    return DK.account.user() ? 'chat' : 'auth';
  }

  const page = (body) => `<section class="section wrap page narrow"><h1 tabindex="-1">${TITLE}</h1>${body}</section>`;

  function teardown() {
    if (cur.offChat) cur.offChat();
    if (cur.offMsgs) cur.offMsgs();
    Object.assign(cur, { uid: '', chat: null, chatLoaded: false, msgs: [], msgsLoaded: false, msgsError: false, offChat: null, offMsgs: null, first: true });
  }

  function markRead() {
    if (cur.reading || !cur.uid) return;
    cur.reading = true;
    Promise.resolve(DK.store.chat.markRead(cur.uid, 'user'))
      .catch((err) => console.error(err))
      .finally(() => { cur.reading = false; });
  }

  function paintMessages(forceEnd) {
    const box = document.getElementById('chat-msgs');
    if (!box) return;
    const nearEnd = forceEnd || window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 140;
    if (cur.msgsError) box.innerHTML = '<p class="chat__empty">تعذّر تحميل الرسائل. تأكد من الإنترنت وحدّث الصفحة.</p>';
    else if (!cur.msgsLoaded) box.innerHTML = '<p class="chat__empty">جارٍ التحميل…</p>';
    else if (!cur.msgs.length) box.innerHTML = '<p class="chat__empty">اكتب سؤالك أو ملاحظتك وسنرد عليك هنا.</p>';
    else box.innerHTML = DK.chatUi.bubbles(cur.msgs, 'user');
    const nameBox = document.querySelector('[data-chat-name]');
    if (nameBox) nameBox.hidden = !(cur.chatLoaded && !cur.chat);
    if (nearEnd) DK.chat.scrollEnd();
  }

  DK.chat = {
    /* تُضبط من app.js */
    onChange: null,
    onIncoming: null,

    unread: () => !!(cur.chat && cur.chat.userUnread),

    scrollEnd() {
      requestAnimationFrame(() => window.scrollTo(0, document.documentElement.scrollHeight));
    },

    /* يُستدعى عند تغيّر الصفحة أو حالة الدخول: يضبط الاشتراكات */
    sync(routeName) {
      cur.route = routeName;
      const store = DK.store;
      const user = DK.account.user();
      const uid = store && store.chat && user ? user.uid : '';
      if (uid !== cur.uid) teardown();
      if (!uid) return;
      cur.uid = uid;
      if (!cur.offChat) {
        cur.offChat = store.chat.watchMine(uid, (chat) => {
          const prev = cur.chat;
          cur.chat = chat;
          cur.chatLoaded = true;
          if (chat && chat.userUnread) {
            if (cur.route === 'chat' && !document.hidden) markRead();
            else if (!cur.first && (!prev || !prev.userUnread || prev.lastAt !== chat.lastAt) && DK.chat.onIncoming) DK.chat.onIncoming(chat);
          }
          cur.first = false;
          if (DK.chat.onChange) DK.chat.onChange();
        }, () => { cur.chatLoaded = true; });
      }
      if (routeName === 'chat' && !cur.offMsgs) {
        cur.msgsError = false;
        cur.offMsgs = store.chat.watchMessages(uid, (list) => {
          cur.msgs = list;
          cur.msgsLoaded = true;
          if (cur.route === 'chat') DK.chat.update();
        }, () => { cur.msgsError = true; if (cur.route === 'chat') DK.chat.update(); });
      } else if (routeName !== 'chat' && cur.offMsgs) {
        cur.offMsgs();
        Object.assign(cur, { offMsgs: null, msgs: [], msgsLoaded: false });
      }
      // دخل صفحة الشات وفيها رد لم يُقرأ بعد
      if (routeName === 'chat' && cur.chat && cur.chat.userUnread && !document.hidden) markRead();
    },

    render() {
      const m = mode();
      cur.painted = m;
      if (m === 'loading') return page('<p class="loading">جارٍ التحميل…</p>');
      if (m === 'unavailable') return page('<p class="notice">الشات غير متاح الآن. اتصل بالدكان أو راسلنا على واتساب.</p>');
      if (m === 'auth') {
        return DK.account.view({
          title: TITLE,
          note: (signup) => `${signup ? 'أنشئ حساباً مرة واحدة' : 'ادخل إلى حسابك'} لتبدأ المحادثة مع صاحب الدكان، وبعدها يبقى حسابك مفتوحاً على هذا الجهاز.`,
          up: 'أنشئ الحساب وابدأ الشات',
          in: 'ادخل وابدأ الشات',
          back: ['#/', 'رجوع للرئيسية'],
        });
      }
      return `
        <section class="chat wrap narrow">
          <header class="chat__head">
            <span class="chat__avatar" aria-hidden="true">${DK.icons.shop}</span>
            <div>
              <h1 tabindex="-1">${TITLE}</h1>
              <p class="muted">رسالتك تصل مباشرة لصاحب الدكان، والرد يظهر هنا.</p>
            </div>
          </header>
          <div class="chat__msgs" id="chat-msgs" role="log" aria-live="polite" aria-label="الرسائل"></div>
          <form class="chat__form" id="chat-form" novalidate>
            <div class="chat__name" data-chat-name hidden>
              <label for="chat-name">اسمك (ليعرفك صاحب الدكان)</label>
              <input id="chat-name" name="name" maxlength="60" autocomplete="name" placeholder="مثال: أبو أحمد">
            </div>
            <p class="error" data-error="chat" role="alert"></p>
            <div class="chat__row">
              <textarea id="chat-text" name="text" rows="1" maxlength="${DK.chatUi.MAX}" placeholder="اكتب رسالتك…" aria-label="رسالتك"></textarea>
              <button type="submit" class="btn btn--accent chat__send">إرسال</button>
            </div>
          </form>
        </section>`;
    },

    /* بعد وضع render() في الصفحة */
    mount() {
      const form = document.getElementById('chat-form');
      if (!form) return;
      const text = form.elements.text;
      const name = form.elements.name;
      name.value = String(U.local.get(PROFILE, {}).name || '').slice(0, 60);
      const fit = () => { text.style.height = 'auto'; text.style.height = `${Math.min(text.scrollHeight, 140)}px`; };
      text.addEventListener('input', () => { fit(); form.querySelector('[data-error]').textContent = ''; });
      // على الكمبيوتر: Enter يرسل وShift+Enter سطر جديد. على الهاتف Enter سطر جديد.
      text.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && window.matchMedia('(pointer: fine)').matches) {
          e.preventDefault();
          form.requestSubmit();
        }
      });
      form.addEventListener('submit', (e) => { e.preventDefault(); DK.chat.submit(form, fit); });
      paintMessages(true);
    },

    /* وصلت بيانات جديدة: نحدّث الرسائل فقط دون المساس بما يكتبه الزبون */
    update() {
      if (cur.route !== 'chat') return;
      if (mode() !== cur.painted) {
        document.getElementById('main').innerHTML = DK.chat.render();
        document.body.classList.add('is-chat');
        DK.chat.mount();
        return;
      }
      if (cur.painted === 'chat') paintMessages(false);
    },

    submit(form, fit) {
      const error = form.querySelector('[data-error]');
      const text = DK.chatUi.clean(form.elements.text.value);
      if (!text) return;
      if (navigator.onLine === false) { error.textContent = 'لا يوجد اتصال بالإنترنت.'; return; }
      const name = form.elements.name.value.trim().slice(0, 60);
      error.textContent = '';
      form.elements.text.value = '';
      if (fit) fit();
      form.elements.text.focus();
      // الرسالة تظهر فوراً من ذاكرة الجهاز، وإن فشل الإرسال نعيد النص لصاحبه
      Promise.resolve(DK.store.chat.sendAsUser(cur.uid, {
        text, name, identifier: DK.account.label(), exists: cur.chatLoaded ? !!cur.chat : undefined,
      })).catch((err) => {
        console.error(err);
        error.textContent = 'تعذّر إرسال الرسالة. تأكد من الإنترنت وحاول مرة أخرى.';
        if (!form.elements.text.value) { form.elements.text.value = text; if (fit) fit(); }
      });
    },
  };

  // رجع الزبون للتبويب والرسالة الجديدة غير مقروءة
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && cur.route === 'chat' && cur.chat && cur.chat.userUnread) markRead();
  });
})(window.DK);
