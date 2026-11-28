/*
 * شات الزبون مع الإدارة (صفحة #/chat).
 * يتطلب حساب الزبون (نفس حساب الطلب) لأن الرسائل تُربط بحسابه: chats/{uid} و chats/{uid}/messages.
 * الاسم يُسأل مرة واحدة مع أول رسالة، ويرى المدير الاسم مع الهاتف أو البريد.
 * الاشتراك بالرسائل يعمل فقط وأنت داخل صفحة الشات؛ أما مستند المحادثة (علامة «رد جديد») فيُتابَع دائماً بقراءة واحدة.
 * الشكل على نمط واتساب: رأس، فقاعات، علامات قراءة، ورسائل صوتية (الأدوات المشتركة في js/ui/chat-ui.js).
 */
(function (DK) {
  'use strict';

  const U = DK.utils;
  const esc = U.escapeHtml;
  const PROFILE = 'dk.customer.v1';
  const TITLE = 'شات مع الإدارة';
  const QUICK = ['وين وصل طلبي؟', 'بدي أعدّل على طلبي', 'هل متوفر عندكم…؟', 'أبغى أسأل عن سعر'];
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
    DK.chatUi.stopAudio();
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
    const nearEnd = forceEnd || box.scrollHeight - box.scrollTop - box.clientHeight < 140;
    if (cur.msgsError) box.innerHTML = '<p class="chat__empty">تعذّر تحميل الرسائل. تأكد من الإنترنت وحدّث الصفحة.</p>';
    else if (!cur.msgsLoaded) box.innerHTML = '<p class="chat__empty">جارٍ التحميل…</p>';
    else if (!cur.msgs.length) {
      box.innerHTML = `<div class="chat__hello"><strong>أهلاً فيك 👋</strong><p>اكتب سؤالك أو سجّل رسالة صوتية وسنرد عليك هنا.</p>
        <div class="chat__chips">${QUICK.map((q) => `<button type="button" class="chat__chip" data-quick="${esc(q)}">${esc(q)}</button>`).join('')}</div></div>`;
    } else box.innerHTML = DK.chatUi.bubbles(cur.msgs, 'user', { otherUnread: !!(cur.chat && cur.chat.adminUnread) });
    DK.chatUi.restore();
    const nameBox = document.querySelector('[data-chat-name]');
    if (nameBox) nameBox.hidden = !(cur.chatLoaded && !cur.chat);
    if (nearEnd) DK.chat.scrollEnd();
  }

  function statusLine() {
    if (!DK.hours) return 'نرد عليك بأقرب وقت';
    const st = DK.hours.status();
    return st.isOpen ? 'مفتوح الآن · نرد عليك بأقرب وقت' : `مغلق الآن · ${st.detail}`;
  }

  DK.chat = {
    /* تُضبط من app.js */
    onChange: null,
    onIncoming: null,

    unread: () => !!(cur.chat && cur.chat.userUnread),

    scrollEnd() {
      requestAnimationFrame(() => {
        const box = document.getElementById('chat-msgs');
        if (box) box.scrollTop = box.scrollHeight;
      });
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
        DK.chatUi.stopAudio();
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
        <section class="chat">
          <header class="chat__head">
            <a class="chat__back" href="#/" aria-label="رجوع للمتجر">${DK.chatUi.icons.back}</a>
            <span class="chat__avatar" aria-hidden="true">${DK.icons.shop}</span>
            <div class="chat__who">
              <h1 tabindex="-1">${TITLE}</h1>
              <p data-chat-status>${esc(statusLine())}</p>
            </div>
          </header>
          <div class="chat__msgs" id="chat-msgs" role="log" aria-live="polite" aria-label="الرسائل"></div>
          <div class="chat__foot">
            ${DK.chatUi.composer({
              id: 'chat-form',
              placeholder: 'اكتب رسالتك…',
              label: 'رسالتك',
              before: `<div class="chat__name" data-chat-name hidden>
                <input id="chat-name" name="name" maxlength="60" autocomplete="name" aria-label="اسمك (ليعرفك صاحب الدكان)" placeholder="اسمك ليعرفك صاحب الدكان (مثال: أبو أحمد)">
              </div>`,
            })}
          </div>
        </section>`;
    },

    /* بعد وضع render() في الصفحة */
    mount() {
      const form = document.getElementById('chat-form');
      if (!form) return;
      const name = form.elements.name;
      name.value = String(U.local.get(PROFILE, {}).name || '').slice(0, 60);
      DK.chatUi.source = (mid) => DK.store.chat.getAudio(cur.uid, mid);
      DK.chatUi.bindComposer(form, {
        sendText: (text) => DK.chat.send(form, { text }),
        sendVoice: (voice) => DK.chat.send(form, { voice }),
      });
      // الاقتراحات السريعة تملأ خانة الكتابة فقط، والزبون يضغط إرسال
      document.getElementById('chat-msgs').addEventListener('click', (e) => {
        const chip = e.target.closest('[data-quick]');
        if (!chip) return;
        const text = form.elements.text;
        text.value = chip.dataset.quick;
        text.dispatchEvent(new Event('input'));
        text.focus();
      });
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

    /* يرسل نصاً أو صوتاً؛ يعيد Promise يُرفض عند الفشل ليعيد الشريط النص لصاحبه */
    send(form, { text, voice }) {
      const name = form.elements.name.value.trim().slice(0, 60);
      return Promise.resolve(DK.store.chat.sendAsUser(cur.uid, {
        text, voice, name, identifier: DK.account.label(), exists: cur.chatLoaded ? !!cur.chat : undefined,
      })).then(() => DK.chat.scrollEnd());
    },
  };

  // رجع الزبون للتبويب والرسالة الجديدة غير مقروءة
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && cur.route === 'chat' && cur.chat && cur.chat.userUnread) markRead();
  });
})(window.DK);
