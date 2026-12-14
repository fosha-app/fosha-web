/* فُسحة — نسخة الويب: لودر البنك المجزّأ + بدائل الجسر الأصلي.
   تحمّل فهرس الأسئلة أولًا (حقول التوجيه فقط)، ثم تُحمّل أسئلة القسم المختار عند الحاجة. */
(function () {
  'use strict';

  var INDEX_URL = 'bank-index.json';
  var IDX = Object.create(null);      // id -> position in the questions array
  var CAT_FILE = Object.create(null); // category -> chunk file
  var loaded = Object.create(null);   // category -> true
  var loading = Object.create(null);  // category -> Promise
  var overlay = null;
  var overlayText = null;

  function showOverlay(msg) {
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.setAttribute('dir', 'rtl');
      overlay.style.cssText = 'position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;background:#F5EFE3;color:#1F4A3F;font-family:"Kufi","Naskh",sans-serif;font-size:17px;padding:24px;text-align:center;';
      overlayText = document.createElement('div');
      overlayText.style.cssText = 'max-width:320px;line-height:1.9';
      overlay.appendChild(overlayText);
      (document.body || document.documentElement).appendChild(overlay);
    }
    overlayText.textContent = msg;
    overlay.style.display = 'flex';
  }

  function hideOverlay() {
    if (overlay) overlay.style.display = 'none';
  }

  function mergeChunk(cat, data) {
    var arr = window.__FOSHA_ARR;
    if (!arr) return;
    var list = (data && data.questions) || [];
    for (var i = 0; i < list.length; i++) {
      var q = list[i];
      var pos = IDX[q.id];
      if (pos !== undefined) arr[pos] = q;
    }
    loaded[cat] = true;
  }

  function loadChunk(cat) {
    if (loaded[cat]) return Promise.resolve();
    if (loading[cat]) return loading[cat];
    var file = CAT_FILE[cat];
    if (!file) return Promise.resolve();
    loading[cat] = fetch(file, { cache: 'force-cache' })
      .then(function (r) {
        if (!r.ok) throw new Error('chunk ' + cat + ' ' + r.status);
        return r.json();
      })
      .then(function (data) {
        mergeChunk(cat, data);
        delete loading[cat];
      })
      .catch(function (err) {
        delete loading[cat];
        throw err;
      });
    return loading[cat];
  }

  // يُنادى من app.js قبل بدء الجولة: يضمن وجود أسئلة القسم (أو كل الأقسام لو الاختيار مفتوح)
  window.__ensureCat = function (cat) {
    var keys;
    if (cat) keys = [cat];
    else keys = Object.keys(CAT_FILE);
    var todo = keys.filter(function (k) { return !loaded[k]; });
    if (!todo.length) return Promise.resolve();
    showOverlay(cat ? 'جارٍ تحميل أسئلة القسم…' : 'جارٍ تحميل أسئلة كل الأقسام…');
    return Promise.all(todo.map(loadChunk)).then(hideOverlay, function (err) {
      showOverlay('تعذّر تحميل الأسئلة. تأكّد من الاتصال ثم أعد المحاولة.');
      throw err;
    });
  };

  /* ---------- بدائل الجسر الأصلي ---------- */

  var audio = null;
  var audioTried = false;

  function makeAudio() {
    if (audio || audioTried) return;
    audioTried = true;
    try {
      audio = new Audio('countdown.mp3');
      audio.preload = 'auto';
      audio.setAttribute('playsinline', '');
    } catch (e) { audio = null; }
  }

  function unlockAudio() {
    makeAudio();
    if (!audio) return;
    try {
      var p = audio.play();
      if (p && p.catch) p.catch(function () {});
      setTimeout(function () { try { audio.pause(); audio.currentTime = 0; } catch (e) {} }, 60);
    } catch (e) {}
  }

  document.addEventListener('touchstart', unlockAudio, { once: true, passive: true });
  document.addEventListener('click', unlockAudio, { once: true });

  var avatarPending = null;

  window.FoshaNative = {
    playCountdown: function () {
      makeAudio();
      if (!audio) return;
      try {
        audio.currentTime = 0;
        var p = audio.play();
        if (p && p.catch) p.catch(function () {});
      } catch (e) {}
    },
    stopCountdown: function () {
      if (!audio) return;
      try { audio.pause(); audio.currentTime = 0; } catch (e) {}
    },
    share: function (text) {
      try {
        if (navigator.share) { navigator.share({ text: String(text) }).catch(function () {}); return; }
      } catch (e) {}
      try {
        if (navigator.clipboard) navigator.clipboard.writeText(String(text));
      } catch (e) {}
    },
    shareApk: function () {
      var url = 'https://fosha-app.blogspot.com/';
      try {
        if (navigator.share) { navigator.share({ url: url, title: 'فُسحة' }).catch(function () {}); return; }
      } catch (e) {}
      try { if (navigator.clipboard) navigator.clipboard.writeText(url); } catch (e) {}
    },
    openUrl: function (u) {
      try {
        var w = window.open(String(u), '_blank', 'noopener');
        return w ? 'ok' : 'no';
      } catch (e) { return 'no'; }
    },
    pickAvatar: function () {
      var input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/*';
      input.style.display = 'none';
      input.addEventListener('change', function () {
        var f = input.files && input.files[0];
        if (!f) return;
        var reader = new FileReader();
        reader.onload = function () {
          var img = new Image();
          img.onload = function () {
            try {
              var size = 160;
              var c = document.createElement('canvas');
              c.width = size; c.height = size;
              var ctx = c.getContext('2d');
              var s = Math.min(img.width, img.height);
              ctx.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, size, size);
              avatarPending = { data: c.toDataURL('image/jpeg', 0.82) };
            } catch (e) {
              avatarPending = { data: String(reader.result || '') };
            }
          };
          img.onerror = function () { avatarPending = { data: String(reader.result || '') }; };
          img.src = String(reader.result || '');
        };
        reader.readAsDataURL(f);
      });
      document.body.appendChild(input);
      input.click();
      setTimeout(function () { try { input.remove(); } catch (e) {} }, 0);
    },
    avatarPoll: function () {
      var out = avatarPending;
      avatarPending = null;
      return out ? JSON.stringify(out) : '';
    },
    maybeAskNotify: function () {}
  };

  /* ---------- الإقلاع: الفهرس ثم app.js ---------- */

  function boot() {
    showOverlay('جارٍ تحميل فُسحة…');
    fetch(INDEX_URL, { cache: 'force-cache' })
      .then(function (r) {
        if (!r.ok) throw new Error('index ' + r.status);
        return r.json();
      })
      .then(function (bank) {
        window.FOSHA_BANK = bank;
        var qs = bank.questions || [];
        for (var i = 0; i < qs.length; i++) {
          IDX[qs[i].id] = i;
          if (!CAT_FILE[qs[i].category]) {
            CAT_FILE[qs[i].category] = (bank.chunkMap && bank.chunkMap[qs[i].category]) || '';
          }
        }
        var s = document.createElement('script');
        s.src = 'app.js';
        s.onload = function () { hideOverlay(); };
        s.onerror = function () { showOverlay('تعذّر تحميل اللعبة. أعد تحميل الصفحة.'); };
        document.body.appendChild(s);
      })
      .catch(function () {
        showOverlay('تعذّر تحميل بيانات اللعبة. تأكّد من الاتصال ثم أعد تحميل الصفحة.');
      });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
