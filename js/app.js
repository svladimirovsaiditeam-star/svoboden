/* «Свободен» v6 — интерфейс. Обычный скрипт, без сборки. */
(function () {
  var L = window.SvobodenLogic;
  var C = window.CONTENT;
  var Store = window.SvobodenStore;
  var app = document.getElementById("app");
  var state = Store.load();
  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var ui = {
    lastKey: "", lastName: "", err: "", modal: null, lesson: null, ritual: null, sos: null,
    profileForm: null, lookIdx: 1, aboutTab: /android/i.test(navigator.userAgent) ? "android" : "ios",
    resetArmed: false, speaking: false, timers: [], breathTimers: [], noteText: ""
  };
  var FLOWS = ["lesson", "ritual", "sos", "profile", "reminders", "relapse", "about", "practice"];
  var TABS = ["today", "path", "progress", "more"];
  var Pr = window.SvobodenPractices({
    state: function () { return state; }, save: function () { Store.save(state); },
    esc: function (v) { return esc(v); }, tpl: function (v) { return tpl(v); }, isFemale: function () { return isFemale(); },
    mascot: function (m, w, c) { return mascot(m, w, c); }, celebrate: function (m, gn) { celebrate(m, gn); }, toast: function (m, k) { toast(m, k); },
    grant: function (k, n) { return grant(k, n); }, persist: function () { return persist(); }, badgeById: function (id) { return badgeById(id); },
    buzz: function (p) { buzz(p); }, reduceMotion: reduceMotion, get ICONS() { return ICONS; }, todayIso: function () { return todayIso(); },
    plural: function (n, a, b, c) { return plural(n, a, b, c); }, freeMode: function () { return freeMode(); }, lessonDone: function (id) { return lessonDone(id); },
    elapsed: function () { return elapsed(); }, tabbar: function (n) { return tabbar(n); },
    go: function (dir) { ui.lastKey = ""; ui.dir = dir || "fade"; render(); }
  });

  /* ---------------- helpers ---------------- */
  function esc(v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }
  function isFemale() {
    if (state.profile) return state.profile.gender === "female";
    return !!(state.draft && state.draft.gender === "female");
  }
  function g(m, f) { return isFemale() ? f : m; }
  function tpl(s) {
    var name = state.profile ? state.profile.name : (state.draft && state.draft.name) || "";
    return String(s == null ? "" : s)
      .replace(/\{([^{}|]*)\|([^{}]*)\}/g, function (_, m, f) { return g(m, f); })
      .replace(/\{name\}/g, name);
  }
  function t(s) { return esc(tpl(s)); }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function parseNum(v) {
    var raw = String(v == null ? "" : v).trim().replace(",", ".").replace(/\s/g, "");
    if (!raw) return NaN;
    return Number(raw);
  }
  function todayIso() { return L.localDate(new Date()); }
  function plural(n, a, b, c) { return L.plural(n, a, b, c); }
  function rand(list) { return list[Math.floor(Math.random() * list.length)]; }
  function shuffle(a) {
    var arr = a.slice();
    for (var i = arr.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var x = arr[i]; arr[i] = arr[j]; arr[j] = x; }
    return arr;
  }
  function isStandalone() {
    return (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) || window.navigator.standalone === true;
  }
  function buzz(p) {
    try {
      if (!navigator.vibrate) return;
      if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
      navigator.vibrate(p);
    } catch (e) {}
  }

  function persist() {
    var before = (state.badges || []).slice();
    state.badges = L.mergeBadges(state.badges, L.earnedBadgeIds(state, Date.now()));
    Store.save(state);
    var fresh = state.badges.filter(function (id) { return before.indexOf(id) === -1; });
    return fresh;
  }
  function badgeById(id) { return L.BADGES.filter(function (b) { return b.id === id; })[0]; }
  function announceBadges(ids, delay) {
    (ids || []).forEach(function (id, i) {
      var b = badgeById(id);
      if (!b) return;
      setTimeout(function () { toast(b.icon + " Новый значок: " + tpl(b.name)); }, (delay || 1800) + i * 2200);
    });
  }
  function grant(key, amount) {
    if (state.xpAwards[key] != null) return false;
    state.xpAwards[key] = amount;
    state.xp = (state.xp || 0) + amount;
    return true;
  }

  var toastTimer = null;
  function toast(msg, kind) {
    var old = document.querySelector(".toast");
    if (old) old.remove();
    var el = document.createElement("div");
    el.className = "toast" + (kind ? " " + kind : "");
    el.setAttribute("role", "status");
    el.textContent = msg;
    document.body.appendChild(el);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.classList.add("out");
      setTimeout(function () { el.remove(); }, 320);
    }, 2400);
  }

  /* lightweight confetti */
  function confetti(gentle) {
    if (reduceMotion) return;
    var cv = document.createElement("canvas");
    cv.id = "confetti";
    document.body.appendChild(cv);
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    var W = window.innerWidth, H = window.innerHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    var ctx = cv.getContext("2d");
    ctx.scale(dpr, dpr);
    var colors = ["#7A5CD1", "#8B6FE0", "#F58FB0", "#FFD27A", "#A98BEE", "#7FD8B4"];
    var parts = [];
    for (var i = 0; i < (gentle ? 60 : 130); i++) {
      var a = -Math.PI / 2 + (Math.random() - 0.5) * 1.6;
      var sp = gentle ? 5 + Math.random() * 6 : 7 + Math.random() * 9;
      parts.push({
        x: W / 2 + (Math.random() - 0.5) * 80, y: H * 0.42, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        w: 6 + Math.random() * 6, h: 8 + Math.random() * 8, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4,
        c: colors[i % colors.length], round: Math.random() < 0.3
      });
    }
    var start = performance.now();
    function frame(now) {
      var el = now - start;
      ctx.clearRect(0, 0, W, H);
      parts.forEach(function (p) {
        p.vy += 0.28; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.r += p.vr;
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - Math.max(0, el - 2000) / 800);
        ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c;
        if (p.round) { ctx.beginPath(); ctx.arc(0, 0, p.w / 2, 0, 6.3); ctx.fill(); }
        else ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      });
      if (el < 2800) requestAnimationFrame(frame);
      else cv.remove();
    }
    requestAnimationFrame(frame);
  }
  function celebrate(msg, gentle) {
    confetti(gentle);
    buzz(gentle ? [20, 40, 30] : [30, 60, 30, 60, 80]);
    if (msg) toast(msg, "xp");
  }

  /* audio: real MP3 files (see /audio), HTML5 Audio, started from a tap */
  var AU = window.AUDIO || { lessons: {}, clips: {} };
  var canPlay = typeof window.Audio === "function";
  var SILENT = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=";
  var narr = null, voiceEl = null;
  function lessonAudio(id) {
    if (!canPlay) return null;
    var l = AU.lessons && AU.lessons[String(id)];
    return l ? (isFemale() ? l.f : l.m) : null;
  }
  function clipAudio(key) { return canPlay && AU.clips && AU.clips[key] ? AU.clips[key] : null; }
  function lessonMinutes(id) {
    var a = lessonAudio(id);
    if (a) return Math.max(1, Math.round(a.dur / 60)) + 1; /* audio + the quiz */
    var les = lessonById(id), words = 0;
    if (les) les.cards.forEach(function (c) { words += c.t.split(/\s+/).length; });
    return Math.max(1, Math.round(words / 130 + 1));
  }
  function minutesLabel(n) { return n + " " + plural(n, "минута", "минуты", "минут"); }
  function getNarr() {
    if (narr) return narr;
    narr = new Audio();
    narr.preload = "auto";
    narr.addEventListener("timeupdate", onNarrTime);
    narr.addEventListener("ended", onNarrEnded);
    narr.addEventListener("error", function () {
      if (!narr.getAttribute("src")) return;
      ui.speaking = false; updateListenBtn();
      toast("Аудио не загрузилось. Нужен интернет один раз");
    });
    return narr;
  }
  function getVoiceEl() { if (!voiceEl) { voiceEl = new Audio(); voiceEl.preload = "auto"; } return voiceEl; }
  function unlockVoice() {
    if (!canPlay) return;
    try { var v = getVoiceEl(); v.src = SILENT; var pr = v.play(); if (pr && pr.catch) pr.catch(function () {}); } catch (e) {}
  }
  function playClip(key) {
    var c = clipAudio(key);
    if (!c) return;
    try { var v = getVoiceEl(); v.src = c.file; var pr = v.play(); if (pr && pr.catch) pr.catch(function () {}); } catch (e) {}
  }
  function stopSpeech() {
    ui.speaking = false;
    if (narr) { try { narr.pause(); } catch (e) {} }
    if (voiceEl) { try { voiceEl.pause(); } catch (e) {} }
    ui.pausedIdx = null;
  }
  function stopAudio() { stopSpeech(); }
  function narrKind() { var d = document.querySelector(".deck"); return d ? d.dataset.deck : ""; }
  function cardIdxAt(cues, t) {
    var i = 0;
    for (var k = 0; k < cues.length; k++) if (t + 0.15 >= cues[k]) i = k;
    return i;
  }
  function fmtTime(sec) { sec = Math.max(0, Math.round(sec)); return Math.floor(sec / 60) + ":" + String(sec % 60).padStart(2, "0"); }
  function onNarrTime() {
    if (narrKind() !== "lesson" || !ui.lesson) return;
    var a = lessonAudio(ui.lesson.id);
    if (!a || !narr.duration) return;
    var bar = document.querySelector("[data-aprog] i");
    if (bar) bar.style.width = Math.min(100, narr.currentTime / narr.duration * 100).toFixed(1) + "%";
    var tm = document.querySelector("[data-atime]");
    if (tm) tm.textContent = fmtTime(narr.currentTime) + " / " + fmtTime(narr.duration);
    if (!ui.speaking) return;
    var idx = cardIdxAt(a.cues, narr.currentTime);
    if (idx !== ui.lesson.idx) setDeckIdx(idx);
  }
  function onNarrEnded() {
    if (narrKind() === "sos" && ui.sos) {
      if (ui.sos.pIdx < 2) { setDeckIdx(ui.sos.pIdx + 1); playSosPhrase(); return; }
      ui.speaking = false; updateListenBtn(); return;
    }
    ui.speaking = false; ui.pausedIdx = null; updateListenBtn();
    var bar = document.querySelector("[data-aprog] i");
    if (bar) bar.style.width = "100%";
  }
  function playPromise(el) {
    var pr;
    try { pr = el.play(); } catch (e) { pr = null; }
    if (pr && pr.catch) pr.catch(function (err) {
      ui.speaking = false; updateListenBtn();
      if (err && err.name !== "AbortError") toast("Не получилось включить звук");
    });
  }
  function playSosPhrase() {
    var txt = ui.sos.phrases[ui.sos.pIdx];
    var n = C.sosPhrases.indexOf(txt) + 1;
    var c = clipAudio("sos-phrase" + n);
    if (!c) { ui.speaking = false; updateListenBtn(); return; }
    var el = getNarr();
    ui.speaking = true; ui.narrSrc = c.file;
    el.src = c.file;
    playPromise(el);
    updateListenBtn();
  }
  function playLesson() {
    var a = lessonAudio(ui.lesson.id);
    if (!a) return;
    var el = getNarr();
    var cue = a.cues[ui.lesson.idx] || 0;
    ui.speaking = true;
    if (ui.narrSrc !== a.file) {
      ui.narrSrc = a.file;
      el.src = a.file;
      var seek = function () { el.removeEventListener("loadedmetadata", seek); try { el.currentTime = cue; } catch (e) {} };
      if (cue > 0) el.addEventListener("loadedmetadata", seek);
    } else if (!(ui.pausedIdx === ui.lesson.idx && !el.ended)) {
      try { el.currentTime = cue; } catch (e) {}
    }
    ui.pausedIdx = null;
    playPromise(el);
    ui.audioStarted = true;
    updateListenBtn();
  }
  /* the card was changed by the user (button or swipe) */
  function cardChangedByUser() {
    if (narrKind() === "sos") { if (ui.speaking) playSosPhrase(); return; }
    if (!ui.lesson) return;
    var a = lessonAudio(ui.lesson.id);
    if (!a || !narr || ui.narrSrc !== a.file) return;
    if (ui.speaking) { try { narr.currentTime = a.cues[ui.lesson.idx] || 0; } catch (e) {} }
    else ui.pausedIdx = null;
  }
  function toggleListen() {
    if (ui.speaking) {
      var el = getNarr();
      try { el.pause(); } catch (e) {}
      ui.speaking = false;
      ui.pausedIdx = ui.lesson ? ui.lesson.idx : null;
      updateListenBtn();
      return;
    }
    if (narrKind() === "sos") playSosPhrase(); else playLesson();
  }
  function updateListenBtn() {
    var b = document.querySelector('[data-action="listen"]');
    if (!b) return;
    b.classList.toggle("on", ui.speaking);
    b.innerHTML = ui.speaking ? '<span class="eq"><i></i><i></i><i></i></span>Пауза' : (ui.audioStarted && narrKind() === "lesson" ? "▶ Продолжить" : "🎧 Слушать");
  }
  function prefetchAudio() {
    if (!canPlay || !navigator.onLine || !state.profile) return;
    var urls = {};
    Object.keys(AU.lessons || {}).forEach(function (k) { var l = AU.lessons[k]; urls[(isFemale() ? l.f : l.m).file] = 1; });
    Object.keys(AU.clips || {}).forEach(function (k) { urls[AU.clips[k].file] = 1; });
    var list = Object.keys(urls);
    (function next() {
      var u = list.shift();
      if (!u) return;
      fetch(u).then(function (r) { return r.arrayBuffer(); }).catch(function () {}).then(function () { setTimeout(next, 300); });
    })();
  }

  /* ---------------- art ---------------- */
  function mascot(mood, w, cls) {
    mood = mood || "happy";
    var h = Math.round(w * 270 / 340);
    var ink = "#3B2E3A";
    var eyes, mouth, extra = "";
    if (mood === "joy") {
      eyes = '<path d="M216 286 q12 -18 24 0 M294 286 q12 -18 24 0" stroke="' + ink + '" stroke-width="8" fill="none" stroke-linecap="round"/>';
      mouth = '<path d="M246 300 Q267 336 288 300 Z" fill="' + ink + '" stroke="' + ink + '" stroke-width="5" stroke-linejoin="round"/><ellipse cx="267" cy="318" rx="9" ry="5" fill="#FF8FA3"/>';
    } else {
      eyes = '<g class="m-eyes"><g fill="' + ink + '"><ellipse cx="228" cy="282" rx="11" ry="15"/><ellipse cx="306" cy="282" rx="11" ry="15"/></g><g fill="#fff"><circle cx="232" cy="277" r="4"/><circle cx="310" cy="277" r="4"/></g></g>';
      if (mood === "concern") {
        mouth = '<path d="M254 316 q13 -9 26 0" stroke="' + ink + '" stroke-width="7" fill="none" stroke-linecap="round"/>';
        extra = '<path d="M212 258 L238 250 M322 258 L296 250" stroke="' + ink + '" stroke-width="6" stroke-linecap="round"/><path d="M412 230 q10 16 0 24 q-10 -8 0 -24z" fill="#A8CCF5"/>';
      } else if (mood === "calm") {
        mouth = '<path d="M254 306 q13 9 26 0" stroke="' + ink + '" stroke-width="7" fill="none" stroke-linecap="round"/>';
      } else {
        mouth = '<path d="M250 306 q17 18 34 0" stroke="' + ink + '" stroke-width="8" fill="none" stroke-linecap="round"/>';
      }
    }
    return '<svg class="mascot ' + (cls || "") + '" viewBox="96 100 340 270" width="' + w + '" height="' + h + '" aria-hidden="true">' +
      '<circle cx="372" cy="170" r="54" fill="' + (mood === "concern" ? "#FFE3A6" : "#FFD27A") + '"/>' +
      '<path d="M166 354 H374 A48 48 0 0 0 422 306 V262 A74 74 0 0 0 369.4 191.1 A100 100 0 0 0 175.8 186.7 A78 78 0 0 0 131.6 306 H118 A48 48 0 0 0 166 354 Z" fill="#FFFFFF" stroke="#DDD2F0" stroke-width="5" stroke-linejoin="round"/>' +
      eyes + mouth + extra +
      '<ellipse cx="204" cy="308" rx="15" ry="9" fill="#FF9E8A" opacity="0.75"/><ellipse cx="330" cy="308" rx="15" ry="9" fill="#FF9E8A" opacity="0.75"/>' +
      "</svg>";
  }
  function typed(text) {
    return '<span class="type" data-type><span class="ghost">' + esc(text) + '</span><span class="live" aria-hidden="true"></span></span>';
  }
  function bubbleRow(text, mood, size, cls) {
    return '<div class="mascot-row ' + (cls || "") + '">' + mascot(mood || "happy", size || 130, mood === "joy" ? "bounce" : (mood === "concern" ? "concern" : "float")) +
      '<div class="bubble">' + typed(tpl(text)) + "</div></div>";
  }
  function ring(size, stroke, ratio, inner, cls) {
    var r = (size - stroke) / 2;
    var full = 2 * Math.PI * r;
    var off = full * (1 - Math.max(0, Math.min(1, ratio)));
    return '<div class="ring ' + (cls || "") + '" style="width:' + size + "px;height:" + size + 'px">' +
      '<svg width="' + size + '" height="' + size + '" viewBox="0 0 ' + size + " " + size + '">' +
      '<circle class="track" cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" fill="none" stroke-width="' + stroke + '"/>' +
      '<circle class="bar" data-ring-full="' + full.toFixed(2) + '" cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" fill="none" stroke-width="' + stroke + '" stroke-dasharray="' + full.toFixed(2) + '" stroke-dashoffset="' + off.toFixed(2) + '" style="--full:' + full.toFixed(2) + '"/>' +
      '</svg><div class="rt">' + inner + "</div></div>";
  }
  var ICONS = {
    today: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
    path: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 19c4 0 4-6 8-6s4-6 8-6"/><circle cx="4" cy="19" r="1.6" fill="currentColor"/><circle cx="20" cy="7" r="1.6" fill="currentColor"/></svg>',
    progress: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 20V12M10 20V6M16 20v-9M22 20H2"/></svg>',
    more: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>',
    play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13l10-6.5z"/></svg>',
    heart: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 21s-7.5-4.6-9.6-9.2C1 8.6 3 5 6.5 5c2 0 3.4 1 4.5 2.4C12.1 6 13.5 5 15.5 5 19 5 21 8.6 19.6 11.8 17.5 16.4 12 21 12 21z"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
    share: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M8 7l4-4 4 4"/><path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1"/></svg>',
    plusSq: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8v8M8 12h8"/></svg>',
    compass: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/></svg>',
    dots3: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7"/></svg>',
    chrome: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3.5"/><path d="M12 8.5h8M9 14l-4 6.5M15 14l-4.5 7"/></svg>'
  };
  function listenBtn(on, has) {
    if (!has) return "";
    return '<button class="listen press' + (on ? " on" : "") + '" data-action="listen">' + (on ? '<span class="eq"><i></i><i></i><i></i></span>Пауза' : (ui.audioStarted && ui.lesson && narrKind() === "lesson" ? "▶ Продолжить" : "🎧 Слушать")) + "</button>";
  }
  function dotsHtml(n, idx, attr) {
    var s = '<div class="dots" ' + (attr || "") + ">";
    for (var i = 0; i < n; i++) s += '<i class="' + (i === idx ? "on" : i < idx ? "done" : "") + '"></i>';
    return s + "</div>";
  }
  function money(n, cur, d) { return L.formatMoney(n, cur || (state.profile && state.profile.currency) || "BYN", d); }

  /* ---------------- lessons state ---------------- */
  function lessonRecord(id) {
    var key = String(id);
    if (!state.prep.lessons[key]) {
      state.prep.lessons[key] = { journal: "", picked: [null, null, null], solved: [false, false, false], wrong: 0, completedAt: null };
    }
    return state.prep.lessons[key];
  }
  function lessonDone(id) { var r = state.prep.lessons[String(id)]; return !!(r && r.completedAt); }
  function doneCount() { var n = 0; for (var i = 1; i <= 7; i++) if (lessonDone(i)) n++; return n; }
  function lessonAvail(id) { return L.lessonAvailable(state, id, todayIso()); }
  function nextLessonId() { for (var i = 1; i <= 7; i++) if (!lessonDone(i)) return i; return null; }
  function prepDay() {
    if (!state.prep.startedOn) return 1;
    return Math.max(1, Math.min(7, L.dayDiff(state.prep.startedOn, todayIso()) + 1));
  }
  function lessonById(id) { return C.lessons.filter(function (l) { return l.id === id; })[0]; }
  function relDays(iso) {
    var d = L.dayDiff(todayIso(), iso);
    if (d <= 0) return "Сегодня";
    if (d === 1) return "Завтра";
    return "Через " + d + " " + plural(d, "день", "дня", "дней");
  }
  function freeMode() { return !!(state.ritual && state.ritual.quitAt); }
  function elapsed() { return L.quitElapsed(state, Date.now()); }

  /* ---------------- onboarding ---------------- */
  function ensureDraft() {
    if (!state.draft) {
      state.draft = { v: 2, step: 1, name: "", age: "", gender: "", vapeType: "", yearsRange: "", units: 0, unitsRange: "", ml: "",
        price: "", priceUnknown: false, currency: L.detectCurrency(), triggers: [], customTrigger: "", reason: "" };
    }
    if (!state.draft.currency) state.draft.currency = L.detectCurrency();
    if (state.draft.step < 1) state.draft.step = 1;
    return state.draft;
  }
  function stepError(d, step) {
    if (step === 1) {
      if (!String(d.name).trim()) return "Напиши имя";
      var age = parseNum(d.age);
      if (!isFinite(age) || age < 1) return "Укажи возраст";
      if (age < 18) return "Приложение только для взрослых 18+";
      if (age > 100) return "Проверь возраст";
      if (!d.gender) return "Выбери: мужчина или женщина";
    }
    if (step === 2) {
      if (!d.vapeType) return "Выбери, чем вейпишь";
      if (!d.yearsRange) return "Выбери, как давно";
      if (!(d.units > 0)) return "Выбери, сколько в месяц";
      if (d.ml === "") return "Выбери объём или «Не знаю»";
      var p = parseNum(d.price);
      if (!d.priceUnknown && !(p > 0)) return "Впиши цену или нажми «Не знаю цену»";
    }
    if (step === 3) {
      if (!d.triggers.length) return "Отметь хотя бы один момент";
      if (d.triggers.indexOf("custom") >= 0 && !String(d.customTrigger).trim()) return "Впиши свой вариант";
    }
    if (step === 4) {
      if (String(d.reason).trim().length < 2) return "Напиши свою причину";
    }
    return "";
  }
  function draftProfile(d) {
    var p = parseNum(d.price);
    return {
      name: String(d.name).trim(), age: Math.round(parseNum(d.age)) || 0, gender: d.gender === "female" ? "female" : "male",
      vapeType: d.vapeType || "pod", yearsRange: d.yearsRange || "1-3",
      years: (L.YEARS.filter(function (y) { return y.id === d.yearsRange; })[0] || { years: 2 }).years,
      unitsPerMonth: d.units || 0, mlPerUnit: d.ml === "unknown" ? 0 : (Number(d.ml) || 0),
      costPerUnit: d.priceUnknown || !(p > 0) ? 0 : p, priceUnknown: !!d.priceUnknown || !(p > 0), currency: d.currency || "BYN",
      triggers: d.triggers.slice(), customTrigger: String(d.customTrigger || "").trim(), reason: String(d.reason).trim()
    };
  }
  function usageHint(p) {
    var parts = [];
    var cost = L.monthlyCost(p);
    if (cost > 0) parts.push(money(cost, p.currency, 0) + "/мес · " + money(cost * 12, p.currency, 0) + "/год");
    var ml = L.monthlyMl(p);
    if (ml > 0) parts.push(L.formatCount(ml, 0) + " мл в месяц");
    return parts.join("<br>");
  }

  function obTop(step) {
    return '<div class="topbar">' +
      (step > 1 ? '<button class="icon-btn" data-action="ob-back" aria-label="Назад">' + ICONS.back + "</button>" : '<span style="width:44px"></span>') +
      dotsHtml(5, step - 1) + '<span style="width:44px"></span></div>';
  }
  function choice(action, value, on, icon, label, cls) {
    return '<button type="button" class="choice ' + (cls || "") + (on ? " on" : "") + '" data-action="' + action + '" data-value="' + esc(value) + '" aria-pressed="' + (on ? "true" : "false") + '">' +
      (icon ? '<span class="ic">' + icon + "</span>" : "") + "<span>" + esc(label) + "</span></button>";
  }
  function chip(action, value, on, label) {
    return '<button type="button" class="chip' + (on ? " on" : "") + '" data-action="' + action + '" data-value="' + esc(value) + '" aria-pressed="' + (on ? "true" : "false") + '">' + esc(label) + "</button>";
  }
  function currencySelect(cur, field) {
    return '<select class="input" style="width:auto;min-width:96px" data-field="' + field + '" aria-label="Валюта">' +
      Object.keys(L.CURRENCIES).map(function (id) { return '<option value="' + id + '"' + (id === cur ? " selected" : "") + ">" + esc(L.CURRENCIES[id].label) + "</option>"; }).join("") + "</select>";
  }

  function onboardHtml() {
    var d = ensureDraft();
    var s = d.step;
    function r() { return " rise"; }
    var body = "";
    var btn = "Дальше";
    if (s === 1) {
      body = bubbleRow("Привет! Давай знакомиться", "happy", 120, "rise") +
        '<div class="field' + r() + '"><label class="label" for="f-name">Как тебя зовут?</label><input id="f-name" class="input" data-field="ob.name" value="' + esc(d.name) + '" placeholder="Имя" autocomplete="given-name" maxlength="40"></div>' +
        '<div class="field' + r() + '"><label class="label" for="f-age">Сколько тебе лет?</label><input id="f-age" class="input" style="max-width:140px" data-field="ob.age" value="' + esc(d.age) + '" placeholder="Возраст" inputmode="numeric" maxlength="3"></div>' +
        '<div class="field' + r() + '"><span class="label">Ты</span><div class="choice-grid">' +
        choice("ob-gender", "male", d.gender === "male", "🙋‍♂️", "Мужчина", "big") + choice("ob-gender", "female", d.gender === "female", "🙋‍♀️", "Женщина", "big") + "</div></div>";
    } else if (s === 2) {
      var vt = L.vapeType(d.vapeType || "pod");
      body = '<h1 class="h1' + r() + '">Твой вейп</h1>' +
        '<div class="field' + r() + '"><span class="label">Чем вейпишь?</span><div class="choice-grid three">' +
        L.VAPE_TYPES.map(function (v) { return choice("ob-type", v.id, d.vapeType === v.id, v.icon, v.label); }).join("") + "</div></div>" +
        '<div class="field' + r() + '"><span class="label">Как давно?</span><div class="chips grid4">' +
        L.YEARS.map(function (y) { return chip("ob-years", y.id, d.yearsRange === y.id, y.id === "5+" ? "5+ лет" : y.label); }).join("") + "</div></div>" +
        '<div class="field' + r() + '"><span class="label">' + esc(vt.ask) + '</span><div class="chips grid4">' +
        L.UNIT_RANGES.map(function (u) { return chip("ob-units", u.id, d.unitsRange === u.id, u.id === "10+" ? "10+" : u.label); }).join("") + "</div>" +
        (d.units > 0 ? '<div class="stepper"><span class="muted small">Точнее:</span><button type="button" data-action="ob-units-step" data-value="-1" aria-label="Меньше">−</button><span class="val">' + d.units + '</span><button type="button" data-action="ob-units-step" data-value="1" aria-label="Больше">+</button></div>' : "") + "</div>" +
        '<div class="field' + r() + '"><span class="label">' + esc(vt.mlAsk) + '</span><div class="chips">' +
        L.ML_OPTIONS.map(function (m) { return chip("ob-ml", m, Number(d.ml) === m, m + " мл"); }).join("") + chip("ob-ml", "unknown", d.ml === "unknown", "Не знаю") + "</div></div>" +
        '<div class="field' + r() + '"><span class="label">Цена за ' + esc(vt.unit[0]) + '</span>' +
        (d.priceUnknown ? "" : '<div class="row"><input class="input" data-field="ob.price" value="' + esc(d.price) + '" placeholder="Например, 15" inputmode="decimal" maxlength="9">' + currencySelect(d.currency, "ob.currency") + "</div>") +
        '<div class="chips" style="margin-top:10px">' + chip("ob-price-unknown", "1", d.priceUnknown, "Не знаю цену") + "</div>" +
        '<div class="hint" id="usage-hint">' + usageHint(draftProfile(d)) + "</div></div>";
    } else if (s === 3) {
      body = '<h1 class="h1' + r() + '">Когда ты обычно берёшь вейп?</h1>' +
        '<p class="sub' + r() + '">Выбери моменты, в которые ты чаще всего затягиваешься. Можно отметить несколько.</p>' +
        '<div class="choice-grid' + r() + '" style="margin-top:18px">' +
        L.TRIGGERS.map(function (tr) { return choice("ob-trigger", tr.id, d.triggers.indexOf(tr.id) >= 0, tr.icon, tr.label); }).join("") +
        choice("ob-trigger", "custom", d.triggers.indexOf("custom") >= 0, "✍️", "Свой вариант", "wide") + "</div>" +
        (d.triggers.indexOf("custom") >= 0 ? '<div class="field"><input class="input" data-field="ob.customTrigger" value="' + esc(d.customTrigger) + '" placeholder="Например, в дороге" maxlength="60"></div>' : "");
    } else if (s === 4) {
      var ex = ["Дышать свободно", "Здоровье", "Деньги", "Семья и дети", "Не зависеть от вейпа", "Спорт"];
      body = '<h1 class="h1' + r() + '">Почему ты хочешь бросить вейп?</h1>' +
        '<p class="sub' + r() + '">Напиши своими словами</p>' +
        '<div class="field' + r() + '"><textarea class="textarea" data-field="ob.reason" placeholder="Моя причина…" maxlength="300">' + esc(d.reason) + "</textarea></div>" +
        '<div class="chips' + r() + '" style="margin-top:14px">' + ex.map(function (e) { return chip("ob-reason", e, d.reason === e, e); }).join("") + "</div>";
    } else {
      var p = draftProfile(d);
      var u = L.vapeType(p.vapeType);
      var path = "";
      for (var k = 1; k <= 7; k++) path += '<i style="--i:' + k + '">' + k + "</i>";
      path += '<span class="arrow">›</span><i class="big" style="--i:8">🕊️</i><span class="arrow">›</span><i class="fin" style="--i:9">' + esc(g("Свободен", "Свободна")) + "</i>";
      var cost = L.monthlyCost(p);
      body = bubbleRow("Всё готово, " + p.name + "! Начнём?", "joy", 120, "rise") +
        '<div class="card' + r() + '"><div class="card-title">Твой путь</div><div class="mini-path">' + path + '</div>' +
        '<p class="h3 center" style="margin-top:16px">7 дней вейпишь как обычно.<br>Терпеть не нужно.</p></div>' +
        '<div class="stats' + r() + '" style="grid-template-columns:1fr 1fr">' +
        '<div class="stat"><div class="se">' + u.icon + '</div><div class="sv">' + L.formatCount(p.unitsPerMonth) + '</div><div class="sl">' + esc(L.unitWord(p.vapeType, p.unitsPerMonth)) + " в месяц" + (p.mlPerUnit ? " · " + L.formatCount(L.monthlyMl(p), 0) + " мл" : "") + "</div></div>" +
        '<div class="stat"><div class="se">💸</div><div class="sv">' + (cost > 0 ? money(cost * 12, p.currency, 0) : "—") + '</div><div class="sl">' + (cost > 0 ? "в год · " + money(cost, p.currency, 0) + " в месяц" : "цена не указана") + "</div></div></div>";
      btn = "Начать путь";
    }
    return '<div class="screen flow" data-ob-step="' + s + '">' + obTop(s) + body + '<div class="grow"></div>' +
      '<div class="err" id="ob-err" role="alert">' + esc(ui.err) + "</div>" +
      '<div class="btns"><button class="btn" data-action="ob-next">' + esc(btn) + "</button></div></div>";
  }

  function onboardNext() {
    var d = ensureDraft();
    var err = stepError(d, d.step);
    if (err) { showErr(err); buzz(40); return; }
    ui.err = "";
    if (d.step < 5) { d.step++; Store.save(state); ui.dir = "fwd"; ui.lastKey = ""; render(); return; }
    state.profile = draftProfile(d);
    state.draft = null;
    if (!state.prep.startedOn) state.prep.startedOn = todayIso();
    persist();
    ui.lastKey = ""; ui.dir = "fwd";
    if (location.hash !== "#/today") location.hash = "#/today"; else render();
    setTimeout(function () { toast("Путь начат! 🌱"); }, 400);
  }
  function showErr(msg) {
    ui.err = msg;
    var el = document.getElementById("ob-err") || document.querySelector(".err");
    if (el) { el.textContent = ""; void el.offsetWidth; el.textContent = msg; }
  }

  /* ---------------- shell ---------------- */
  function tabbar(name) {
    function tab(id, label) {
      return '<a class="tab' + (name === id ? " on" : "") + '" href="#/' + id + '">' + ICONS[id] + "<span>" + label + "</span></a>";
    }
    return '<nav class="tabbar" aria-label="Разделы"><div class="tabbar-inner">' + tab("today", "Сегодня") + tab("path", "Путь") +
      '<div class="sos-tab"><a class="sos-btn" href="#/sos" aria-label="SOS: накрыло">SOS</a></div>' +
      tab("progress", "Прогресс") + tab("more", "Ещё") + "</div></nav>";
  }
  function installLine() {
    if (isStandalone()) return "";
    return '<p class="install-line rise">Добавь на экран «Домой» — так удобнее · <a href="#/about">Как?</a></p>';
  }
  function reasonCard() {
    var reason = state.profile && state.profile.reason;
    if (!reason) return "";
    return '<div class="card reason-card rise"><div class="ricon heartbeat">' + ICONS.heart + '</div><div><div class="rl">Моя причина</div><div class="rv">' + esc(reason) + "</div></div></div>";
  }
  function noteCard() {
    var rec = state.dailyTasks[todayIso()];
    var note = rec && rec.note;
    return '<button class="card reason-card note-btn rise press" data-action="note-open"><div class="ricon">✏️</div><div style="min-width:0"><div class="rl">Заметка на сегодня</div><div class="rv" style="font-size:16px;font-weight:700;' + (note ? "" : "color:#B3ABC6") + '">' +
      esc(note ? (note.length > 60 ? note.slice(0, 60) + "…" : note) : "Записать мысль") + "</div></div></button>";
  }
  function hello(sub, right) {
    return '<div class="hello rise"><div><h1 class="h1">Привет, ' + esc(state.profile.name) + ' 👋</h1><div class="sub" style="margin-top:2px">' + sub + "</div></div>" + (right || "") + "</div>";
  }

  /* ---------------- today: before ritual ---------------- */
  function todayPrep() {
    var day = prepDay();
    var done = doneCount();
    var next = nextLessonId();
    var phrase = done === 7 ? C.readyPhrase : C.prepPhrases[Math.min(6, day - 1)];
    var main;
    if (!next) {
      main = '<div class="card lesson-card rise"><span class="kicker">Финал</span><h2 class="ltitle">Ритуал свободы</h2><div class="meta">5 шагов · 3 минуты</div>' +
        '<a class="btn party" href="#/ritual">' + esc(g("Я готов", "Я готова")) + "</a></div>";
    } else if (lessonAvail(next)) {
      var les = lessonById(next);
      main = '<div class="card lesson-card rise"><span class="kicker">Урок ' + next + '</span><h2 class="ltitle">' + t(les.title) + "</h2>" +
        '<div class="meta">' + minutesLabel(lessonMinutes(next)) + (lessonAudio(next) ? " · можно слушать 🎧" : "") + "</div>" +
        Pr.teaserHtml(next) + '<a class="btn" href="#/lesson/' + next + '">' + ICONS.play + "Начать</a>" + dotsHtml(7, next - 1) + "</div>";
    } else {
      var when = relDays(L.lessonUnlockDate(state.prep.startedOn, next));
      main = '<div class="card locked-card rise"><div class="lk">' + (done ? "✅" : "🔒") + '</div><div><div class="h3">' + (done ? "Урок " + done + " пройден" : "Урок " + next) + '</div><div class="meta">Урок ' + next + " — " + esc(when.toLowerCase()) + "</div></div></div>";
    }
    return '<div class="screen">' +
      hello("День " + day + " из 7", ring(64, 7, day / 7, "<b>" + day + "</b>/7", "ring-sm")) +
      '<div class="rise">' + bubbleRow(phrase, done === 7 ? "joy" : "happy", 140) + "</div>" +
      main + prepExtras(next) + reasonCard() + noteCard() + installLine() + "</div>" + tabbar("today");
  }

  function prepExtras(next) {
    var h = "";
    if (next && !lessonAvail(next)) h += Pr.teaserHtml(next).replace('class="pr-teaser"', 'class="pr-teaser solo rise"');
    if (!next || !lessonAvail(next)) h += Pr.homeCardHtml();
    return h;
  }

  /* ---------------- today: after ritual ---------------- */
  function timerParts() {
    var el = elapsed();
    var sp = L.splitDuration(el);
    var nm = L.nextMilestone(el);
    var left = "";
    if (nm) {
      var ms = nm.item.hours * L.HOUR - el;
      var d = Math.floor(ms / L.DAY);
      var h = Math.floor((ms % L.DAY) / L.HOUR);
      var m = Math.floor((ms % L.HOUR) / 60000);
      var rest = d >= 1 ? d + " " + plural(d, "день", "дня", "дней") + (d < 3 && h ? " " + h + " ч" : "") : (h >= 1 ? h + " ч " + m + " мин" : Math.max(1, m) + " мин");
      left = "До " + (nm.item.short === "неделя" ? "недели" : nm.item.short === "месяц" ? "месяца" : nm.item.short === "полгода" ? "полугода" : nm.item.short === "год" ? "года" : nm.item.short) + " осталось " + rest;
    } else {
      left = "Больше года свободы 🎉";
    }
    return { el: el, sp: sp, ratio: nm ? nm.ratio : 1, left: left };
  }
  function statsHtml(cls) {
    var p = state.profile;
    var q = state.ritual.quitAt;
    var now = Date.now();
    var saved = L.moneySaved(p, q, now);
    var units = L.unitsAvoided(p, q, now);
    var ml = L.mlAvoided(p, q, now);
    var days = Math.floor(elapsed() / L.DAY);
    var cells = [
      p.priceUnknown ? ['<a href="#/profile" style="color:inherit;text-decoration:none">—</a>', "цена не указана", "💸"] : [money(saved, p.currency), "сэкономлено", "💸"],
      [L.formatCount(units, 1), L.unitWord(p.vapeType, units) + " не куплено", L.vapeType(p.vapeType).icon],
      p.mlPerUnit > 0 ? [L.formatCount(ml, 0), "мл не вдохнуто", "🫁"] : [String(days), plural(days, "день", "дня", "дней") + " свободы", "🗓️"]
    ];
    return '<div class="stats ' + (cls || "") + ' rise" data-stats>' + cells.map(function (c) {
      return '<div class="stat"><div class="se">' + c[2] + '</div><div class="sv">' + c[0] + '</div><div class="sl">' + esc(c[1]) + "</div></div>";
    }).join("") + "</div>";
  }
  function todayFree() {
    var tp = timerParts();
    var dayIdx = Math.floor(tp.el / L.DAY);
    var phrase = C.freePhrases[dayIdx % C.freePhrases.length];
    var today = todayIso();
    var mood = (state.checkins || []).filter(function (c) { return c.date === today && c.slot === "day"; })[0];
    var moods = ["😣", "😕", "😐", "🙂", "😄"];
    var disposal = state.ritual.disposed === "soon"
      ? '<div class="card todo-card rise"><div style="font-size:30px">🗑️</div><div class="grow"><div class="h3">Убери вейп и запасы</div><div class="row" style="margin-top:8px;gap:8px"><button class="btn sm" data-action="disposed">' + esc(g("Убрал", "Убрала")) + ' ✅</button><button class="btn sm ghost" data-action="dispose-ics">📅</button></div></div></div>'
      : "";
    return '<div class="screen">' +
      hello('<span class="free-pill">Ты ' + esc(g("свободен", "свободна")) + "</span>") +
      '<div class="card timer-card rise">' +
      ring(224, 16, tp.ratio, '<div class="big" data-clock="days">' + tp.sp.days + '</div><div class="unit" data-clock="dunit">' + plural(tp.sp.days, "день", "дня", "дней") + '</div><div class="hms" data-clock="hms">' + L.formatHms(tp.el) + "</div>", "ring-timer") +
      '<div class="next" data-clock="left">' + esc(tp.left) + "</div></div>" +
      statsHtml() +
      '<div class="rise">' + bubbleRow(phrase, "happy", 120) + "</div>" +
      disposal + Pr.homeCardHtml() +
      '<div class="card rise"><div class="h3">Как ты сегодня?</div><div class="moods' + (mood ? " picked" : "") + '" style="margin-top:12px">' +
      moods.map(function (m, i) { return '<button class="mood' + (mood && mood.mood === i + 1 ? " on" : "") + '" data-action="mood" data-value="' + (i + 1) + '" aria-label="Настроение ' + (i + 1) + ' из 5">' + m + "</button>"; }).join("") +
      "</div></div>" +
      reasonCard() + noteCard() + installLine() + "</div>" + tabbar("today");
  }
  function checkMilestones() {
    if (!freeMode() || ui.modal) return;
    var reached = L.reachedMilestones(elapsed());
    var fresh = reached.filter(function (m) { return state.celebrated.indexOf(m.id) === -1; });
    if (!fresh.length) return;
    reached.forEach(function (m) { if (state.celebrated.indexOf(m.id) === -1) state.celebrated.push(m.id); });
    var top = fresh[fresh.length - 1];
    persist();
    ui.modal = { type: "milestone", id: top.id };
    renderModal();
    celebrate();
  }

  /* ---------------- path ---------------- */
  function pathHtml() {
    var nodes = [];
    var firstNow = null;
    for (var i = 1; i <= 7; i++) {
      var les = lessonById(i);
      var st, label;
      if (lessonDone(i)) { st = "done"; label = "Пройден"; }
      else if (lessonAvail(i)) { st = firstNow ? "open" : "now"; label = firstNow ? "Доступен" : "Сейчас"; if (!firstNow) firstNow = i; }
      else { st = "lock"; label = relDays(L.lessonUnlockDate(state.prep.startedOn || todayIso(), i)); }
      nodes.push({ href: st === "lock" ? null : "#/lesson/" + i, st: st, dot: st === "done" ? "✓" : st === "lock" ? "🔒" : String(i), title: tpl(les.title), label: label, lock: st === "lock" ? label : "" });
      var pm = Pr.meta(i);
      if (pm) {
        var op = Pr.unlocked(i), fresh = op && Pr.isNew(i);
        nodes.push({ gift: true, href: op ? "#/practice/" + i : null, st: "gift " + (op ? "open" + (fresh ? " fresh" : "") : "lock"), dot: op ? pm.icon : "🎁",
          title: pm.name, label: op ? (fresh ? "🎁 Новая практика" : "Практика · " + Pr.minutes(i)) : "После урока " + i, lock: op ? "" : "Откроется после урока " + i });
      }
    }
    var rst = freeMode() ? "done" : doneCount() === 7 ? "now" : "lock";
    nodes.push({ href: rst === "now" ? "#/ritual" : null, st: rst + " ritual", dot: "🕊️", title: "Ритуал", label: rst === "done" ? "Пройден" : rst === "now" ? "Сейчас" : "После 7 урока", lock: rst === "lock" ? "После 7 урока" : "" });
    nodes.push({ href: null, st: "finish", dot: "🏁", title: g("Свободен", "Свободна"), label: freeMode() ? "Ты здесь!" : "Финиш", lock: "" });
    var offs = [0, 50, 100, 130, 100, 50, 0, 50, 100];
    var li = 0, cx = [], cy = [];
    nodes.forEach(function (n, k) { cx[k] = n.gift ? null : offs[li++ % offs.length] + 33; });
    nodes.forEach(function (n, k) { if (n.gift) cx[k] = Math.round((cx[k - 1] + (cx[k + 1] != null ? cx[k + 1] : cx[k - 1])) / 2) + 6; });
    var y = 33;
    nodes.forEach(function (n, k) {
      if (k > 0) y += (n.gift || nodes[k - 1].gift) ? 78 : 92;
      cy[k] = y;
    });
    var H = y + 33 + 10;
    var d = "M" + cx[0] + " " + cy[0];
    for (var k = 1; k < nodes.length; k++) {
      var h = (cy[k] - cy[k - 1]) / 2;
      d += " C" + cx[k - 1] + " " + (cy[k - 1] + h) + " " + cx[k] + " " + (cy[k] - h) + " " + cx[k] + " " + cy[k];
    }
    var open = Pr.unlockedCount();
    var html = '<div class="screen"><h1 class="h1 rise">Путь</h1><p class="sub rise">Один урок в день. Пропустил — не страшно</p>' +
      '<a class="card path-pr rise press" href="#/practices"><span class="pr-ic"><span class="gift-ic">🎁</span></span><div class="grow"><div class="h3">Практики</div><div class="meta">Открыто ' + open + " из " + Pr.count + '</div></div><span class="chev" style="color:#B3ABC6;font-size:22px">›</span></a>' +
      '<div class="map rise" style="height:' + H + 'px">' +
      '<svg class="road" viewBox="0 0 350 ' + H + '" preserveAspectRatio="xMinYMin meet"><path d="' + d + '" fill="none" stroke="#E4DBF5" stroke-width="8" stroke-linecap="round" stroke-dasharray="2 16"/></svg>';
    nodes.forEach(function (n, k) {
      var tag = n.href ? "a" : "button";
      var half = n.gift ? 23 : 33;
      var attrs = n.href ? ' href="' + n.href + '"' : (n.lock ? ' type="button" data-action="locked" data-value="' + esc(n.lock) + '"' : ' type="button"');
      html += "<" + tag + ' class="node ' + n.st + '"' + attrs + ' style="position:absolute;left:' + (cx[k] - half) + "px;top:" + (cy[k] - half) + 'px;right:0;margin:0;background:none;text-align:left">' +
        '<span class="dot">' + n.dot + '</span><span class="info"><b>' + esc(n.title) + "</b><span>" + esc(n.label) + "</span></span></" + tag + ">";
    });
    html += "</div></div>" + tabbar("path");
    return html;
  }

  /* ---------------- lesson ---------------- */
  function lessonSlides(les) {
    var s = les.cards.map(function (c) { return { e: c.e, t: tpl(c.t), task: false }; });
    s.push({ e: "✍️", t: tpl(les.task), task: true });
    return s;
  }
  function ensureLessonUi(id) {
    if (!ui.lesson || ui.lesson.id !== id) {
      ui.lesson = { id: id, phase: "cards", idx: 0, q: 0, orders: [shuffle([0, 1, 2]), shuffle([0, 1, 2]), shuffle([0, 1, 2])], wrong: [], answered: false, xpNow: false };
    }
    return ui.lesson;
  }
  function slideHtml(s, i, active) {
    return '<div class="slide' + (active ? " active" : "") + '" data-slide="' + i + '"><div class="card' + (s.task ? " task" : "") + '">' +
      (s.task ? '<span class="kicker" style="margin-bottom:14px">Задание</span>' : "") +
      '<div class="emoji">' + s.e + '</div><p class="say">' + esc(s.t) + "</p></div></div>";
  }
  function lessonHtml(id) {
    var les = lessonById(id);
    if (!les) return null;
    if (!lessonAvail(id) && !lessonDone(id)) return null;
    var lu = ensureLessonUi(id);
    var rec = lessonRecord(id);
    var top = '<div class="topbar"><a class="icon-btn" href="#/today" data-action="leave-lesson" aria-label="Закрыть">' + ICONS.close + "</a>";
    if (lu.phase === "cards") {
      var slides = lessonSlides(les);
      var au = lessonAudio(id);
      top += dotsHtml(slides.length, lu.idx, 'data-deck-dots') + (au ? listenBtn(ui.speaking, true) : '<span style="width:44px"></span>') + "</div>";
      var last = lu.idx === slides.length - 1;
      return '<div class="screen flow">' + top +
        '<div class="rise" style="margin-top:14px"><span class="kicker">Урок ' + id + '</span><h1 class="h2" style="margin-top:8px">' + t(les.title) + "</h1>" +
        (au ? '<div class="aprog-wrap"><div class="aprog" data-aprog><i></i></div><span class="small muted" data-atime>0:00 / ' + fmtTime(au.dur) + "</span></div>" : "") + "</div>" +
        '<div class="deck rise" data-deck="lesson"><div class="track" style="transform:translateX(' + (-lu.idx * 100) + '%)">' +
        slides.map(function (s, i) { return slideHtml(s, i, i === lu.idx); }).join("") + "</div></div>" +
        '<div class="deck-nav"><button class="icon-btn" data-action="deck-prev" aria-label="Назад"' + (lu.idx === 0 ? ' style="visibility:hidden"' : "") + ">" + ICONS.back + '</button>' +
        '<button class="btn" data-action="deck-next" data-deck-next>' + (last ? (rec.completedAt ? "Готово" : "К вопросам") : "Дальше") + "</button></div></div>";
    }
    if (lu.phase === "quiz") {
      var qi = lu.q;
      var qq = les.quiz[qi];
      var order = lu.orders[qi];
      var solved = rec.solved[qi];
      top += dotsHtml(3, qi) + '<span style="width:44px"></span></div>';
      var react = solved ? bubbleRow(rand(C.reactions.right), "joy", 90) :
        (lu.wrong.length ? bubbleRow(rand(C.reactions.wrong), "calm", 90) : "");
      return '<div class="screen flow">' + top +
        '<div class="qnum rise">Вопрос ' + (qi + 1) + " из 3</div>" +
        '<h1 class="question rise">' + t(qq.q) + "</h1>" +
        '<div class="options rise">' + order.map(function (oi, n) {
          var cls = solved ? (oi === qq.correct ? "right" : "dim") : (lu.wrong.indexOf(oi) >= 0 ? "wrong" : "");
          return '<button class="opt ' + cls + '" data-action="answer" data-value="' + oi + '"' + (solved ? " disabled" : "") + '><span class="mk">' +
            (cls === "right" ? "✓" : cls === "wrong" ? "✕" : "ABC".charAt(n)) + "</span><span>" + t(qq.options[oi]) + "</span></button>";
        }).join("") + "</div>" +
        '<div class="react">' + react + "</div>" +
        (solved ? '<p class="explain">' + t(qq.explain) + "</p>" : "") +
        '<div class="grow"></div>' +
        (solved ? '<div class="btns"><button class="btn" data-action="quiz-next">' + (qi < 2 ? "Дальше" : "Завершить") + "</button></div>" : "") + "</div>";
    }
    if (lu.phase === "gift") return Pr.giftHtml(id, "#/today");
    /* done */
    var isLast = id === 7;
    return '<div class="screen flow"><div class="celebrate">' + mascot("joy", 190, "bounce") +
      '<h1 class="h1">Урок ' + id + " пройден!</h1>" +
      (lu.xpNow ? '<div class="xp-pill">+50 XP</div>' : '<p class="sub">Повторение — тоже шаг</p>') +
      '<div class="card" style="width:100%;text-align:left"><div class="card-title">Задание на сегодня</div><p class="h3">' + t(les.task) + "</p></div>" +
      "</div>" +
      '<div class="btns">' + (lu.gift ? '<button class="btn party" data-action="open-gift"><span class="gift-ic">🎁</span> Забрать подарок</button>' : isLast && !freeMode() ? '<a class="btn party" href="#/ritual">К ритуалу</a><a class="link center" href="#/today">Позже</a>' : '<a class="btn" href="#/today">На главную</a>') + "</div></div>";
  }
  function deckSlidesCount() { var tr = document.querySelector(".deck .track"); return tr ? tr.children.length : 0; }
  function setDeckIdx(i) {
    var n = deckSlidesCount();
    if (!n) return;
    i = Math.max(0, Math.min(n - 1, i));
    var kind = (document.querySelector(".deck") || {}).dataset ? document.querySelector(".deck").dataset.deck : "";
    if (kind === "lesson") ui.lesson.idx = i;
    if (kind === "sos") ui.sos.pIdx = i;
    var tr = document.querySelector(".deck .track");
    tr.classList.remove("drag");
    tr.style.transform = "translateX(" + (-i * 100) + "%)";
    Array.prototype.forEach.call(tr.children, function (s, k) { s.classList.toggle("active", k === i); });
    var dots = document.querySelectorAll("[data-deck-dots] i");
    Array.prototype.forEach.call(dots, function (d, k) { d.className = k === i ? "on" : k < i ? "done" : ""; });
    var prev = document.querySelector('[data-action="deck-prev"]');
    if (prev) prev.style.visibility = i === 0 ? "hidden" : "visible";
    var nx = document.querySelector("[data-deck-next]");
    if (nx && kind === "lesson") {
      var rec = lessonRecord(ui.lesson.id);
      nx.textContent = i === n - 1 ? (rec.completedAt ? "Готово" : "К вопросам") : "Дальше";
    }
    if (nx && kind === "sos") nx.textContent = i === n - 1 ? "Дальше" : "Ещё";
    buzz(8);
  }
  function deckNext() {
    var n = deckSlidesCount();
    var kind = document.querySelector(".deck").dataset.deck;
    var idx = kind === "lesson" ? ui.lesson.idx : ui.sos.pIdx;
    if (idx < n - 1) { setDeckIdx(idx + 1); cardChangedByUser(); return; }
    stopSpeech();
    if (kind === "lesson") {
      var rec = lessonRecord(ui.lesson.id);
      if (rec.completedAt && rec.solved.every(Boolean)) { ui.lesson.phase = "done"; ui.lesson.xpNow = false; }
      else { ui.lesson.phase = "quiz"; ui.lesson.q = firstUnsolved(rec); ui.lesson.wrong = []; }
      ui.lastKey = ""; ui.dir = "fwd"; render();
    } else {
      ui.sos.step = 4; ui.lastKey = ""; ui.dir = "fwd"; render();
    }
  }
  function firstUnsolved(rec) { for (var k = 0; k < 3; k++) if (!rec.solved[k]) return k; return 0; }
  function answer(oi) {
    var lu = ui.lesson;
    var les = lessonById(lu.id);
    var rec = lessonRecord(lu.id);
    var qi = lu.q;
    if (rec.solved[qi]) return;
    rec.picked[qi] = oi;
    if (oi === les.quiz[qi].correct) {
      rec.solved[qi] = true;
      var got = grant("quiz:" + lu.id + ":" + qi, lu.wrong.length ? 0 : 10);
      persist();
      buzz(25);
      render();
      if (got && !lu.wrong.length) toast("+10 XP", "xp");
    } else {
      rec.wrong = (rec.wrong || 0) + 1;
      if (lu.wrong.indexOf(oi) === -1) lu.wrong.push(oi);
      Store.save(state);
      buzz([20, 40, 20]);
      render();
    }
  }
  function quizNext() {
    var lu = ui.lesson;
    var rec = lessonRecord(lu.id);
    lu.wrong = [];
    if (lu.q < 2 && !rec.solved.every(Boolean)) { lu.q = firstUnsolved(rec); ui.lastKey = ""; ui.dir = "fwd"; render(); return; }
    if (!rec.solved.every(Boolean)) { lu.q = firstUnsolved(rec); ui.lastKey = ""; render(); return; }
    completeLesson(lu.id);
  }
  function completeLesson(id) {
    var rec = lessonRecord(id);
    var lu = ui.lesson;
    var first = !rec.completedAt;
    var giftNow = first && !!Pr.meta(id) && !Pr.unlocked(id);
    if (first) rec.completedAt = new Date().toISOString();
    lu.xpNow = first && grant("lesson:" + id, 50);
    var fresh = persist();
    lu.phase = "done";
    lu.gift = giftNow;
    ui.lastKey = ""; ui.dir = "fwd";
    render();
    if (first) {
      celebrate(lu.xpNow ? "Урок " + id + " пройден! +50 XP" : "Урок " + id + " пройден!");
      announceBadges(fresh, 2600);
    }
  }

  /* ---------------- ritual ---------------- */
  function localInputValue(date) {
    var p = function (n) { return String(n).padStart(2, "0"); };
    return date.getFullYear() + "-" + p(date.getMonth() + 1) + "-" + p(date.getDate()) + "T" + p(date.getHours()) + ":" + p(date.getMinutes());
  }
  function ritualHtml() {
    if (!lessonDone(7) && !freeMode()) return null;
    if (!ui.ritual) ui.ritual = { step: freeMode() ? 5 : 1, puffAt: null, editing: false };
    var r = ui.ritual;
    var close = '<div class="topbar" style="position:relative;z-index:2"><a class="icon-btn" href="#/today" aria-label="Закрыть">' + ICONS.close + "</a>" +
      (r.step < 5 ? dotsHtml(4, r.step - 1) : "<span></span>") + '<span style="width:44px"></span></div>';
    var body;
    if (r.step === 1) {
      body = mascot("happy", 190, "float") + '<h1 class="h1 rise">Ты ' + esc(g("готов", "готова")) + '</h1><p class="sub rise">Пять коротких шагов</p>' +
        '<div class="btns" style="width:100%"><button class="btn rise" data-action="rit-next">Начать</button><a class="link muted" href="#/today">Не сейчас</a></div>';
    } else if (r.step === 2) {
      body = '<h1 class="h1 rise">Последняя затяжка</h1><p class="sub rise">Медленно. Почувствуй вкус.</p>' +
        '<div class="breath small rise"><div class="halo"></div><div class="orb"></div></div>' +
        '<div class="btns" style="width:100%"><button class="btn rise" data-action="rit-puff">' + esc(g("Сделал", "Сделала")) + "</button></div>";
    } else if (r.step === 3) {
      body = mascot("calm", 150, "float") + '<h1 class="h1 rise">Скажи вслух:</h1><div class="say-big rise">«Я ' + esc(g("свободен", "свободна")) + "»</div>" +
        '<div class="btns" style="width:100%"><button class="btn rise" data-action="rit-next">' + esc(g("Сказал", "Сказала")) + "</button></div>";
    } else if (r.step === 4) {
      body = '<div style="font-size:84px" class="rise">🗑️</div><h1 class="h1 rise">Убери вейп и запасы</h1><p class="sub rise">Всё, что осталось. Сразу.</p>' +
        '<div class="btns" style="width:100%"><button class="btn rise" data-action="rit-dispose" data-value="done">' + esc(g("Убрал", "Убрала")) + ' ✅</button>' +
        '<button class="btn white rise" data-action="rit-dispose" data-value="soon">Уберу в течение часа</button></div>';
    } else {
      var q = new Date(state.ritual.quitAt);
      var hh = String(q.getHours()).padStart(2, "0") + ":" + String(q.getMinutes()).padStart(2, "0");
      body = mascot("joy", 170, "bounce") + '<h1 class="h1">Ты ' + esc(g("свободен", "свободна")) + " 🎉</h1>" +
        '<div class="timer-big" data-clock="ritual">' + L.formatHms(elapsed()) + "</div>" +
        (r.xpNow ? '<div class="xp-pill">+100 XP</div>' : "") +
        '<div class="badge-pop"><span class="bi">🕊️</span>Значок «Первый день»</div>' +
        (r.editing
          ? '<div class="row" style="margin-top:18px;width:100%"><input class="input" type="datetime-local" id="quit-time" value="' + localInputValue(q) + '" max="' + localInputValue(new Date()) + '"><button class="btn sm" data-action="rit-time-save">OK</button></div>'
          : '<p class="small muted" style="margin-top:16px">Старт в ' + hh + ' · <button class="link" style="padding:4px" data-action="rit-time-edit">Изменить время</button></p>') +
        (state.ritual.disposed === "soon" ? '<p class="small muted">Напомню убрать вейп · <button class="link" style="padding:4px" data-action="dispose-ics">📅 В календарь</button></p>' : "") +
        '<div class="btns" style="width:100%"><a class="btn" href="#/today">На главную</a></div>';
    }
    return '<div class="screen flow ritual-bg">' + close + '<div class="ritual-step">' + body + "</div></div>";
  }
  function ritualFinish(disposed) {
    var r = ui.ritual;
    state.ritual.quitAt = (r.puffAt || new Date()).toISOString();
    state.ritual.disposed = disposed;
    state.ritual.disposedAt = disposed === "done" ? new Date().toISOString() : null;
    state.celebrated = [];
    r.xpNow = grant("ritual", 100);
    var fresh = persist();
    r.step = 5;
    ui.lastKey = ""; ui.dir = "fwd";
    render();
    celebrate(r.xpNow ? "Ты " + g("свободен", "свободна") + "! +100 XP" : null);
    announceBadges(fresh.filter(function (id) { return id !== "ritual"; }), 2600);
  }
  function disposeIcs() {
    var start = new Date(Date.now() + 60 * 60000);
    var text = L.buildOnceIcs("dispose-" + Date.now(), start, "Свободен: убери вейп и запасы", "Убери всё, что осталось. Сразу и полностью.");
    download("svoboden-ubrat.ics", text, "text/calendar;charset=utf-8");
  }

  /* ---------------- SOS ---------------- */
  function freshSos() {
    var pool = C.sosPhrases;
    var start = (state.sos.length * 3) % pool.length;
    var picks = [pool[start], pool[(start + 1) % pool.length], pool[(start + 2) % pool.length]];
    return { id: uid(), step: 1, startedAt: new Date().toISOString(), phrases: picks, pIdx: 0, trigger: "", craving: 0, note: "", breathDone: false, xpNow: false };
  }
  function sosHtml() {
    if (!ui.sos) ui.sos = freshSos();
    var s = ui.sos;
    var top = '<div class="topbar"><a class="icon-btn" href="#/today" aria-label="Закрыть">' + ICONS.close + "</a>" +
      (s.step < 5 ? dotsHtml(4, s.step - 1, s.step === 3 ? "" : "") : "<span></span>") + '<span style="width:44px"></span></div>';
    var reason = state.profile && state.profile.reason;
    if (s.step === 1) {
      return '<div class="screen flow">' + top +
        '<div class="center rise" style="margin-top:18px">' + mascot("concern", 150, "concern").replace('class="mascot', 'style="margin:0 auto" class="mascot') + "</div>" +
        '<div class="want rise"><div class="lbl">Ты хочешь:</div><div class="txt">' + esc(reason ? reason : g("Быть свободным", "Быть свободной")) + "</div></div>" +
        '<p class="sub center rise" style="margin-top:16px;font-size:18px">Волна пройдёт.<br>Подыши со мной минуту.</p>' +
        '<div class="grow"></div><div class="btns"><button class="btn rise" data-action="sos-breathe">Дышать</button></div></div>';
    }
    if (s.step === 2) {
      return '<div class="screen flow">' + top +
        '<h1 class="h2 center rise" style="margin-top:14px">Дыши за кругом</h1>' +
        '<div class="breath rise"><div class="halo"></div><div class="orb" id="orb"></div><div class="label"><b id="b-label">Вдох</b><span id="b-count">4</span></div></div>' +
        '<div class="bprog"><i id="b-prog"></i></div>' +
        '<div class="center" style="margin-top:14px">' + (clipAudio("breath-in") ? '<button class="listen press' + (state.settings.voice ? " on" : "") + '" data-action="sos-voice">' + (state.settings.voice ? "🔊 Голос включён" : "🔈 Голос") + "</button>" : "") + "</div>" +
        '<div class="grow"></div><div class="center"><button class="link muted" data-action="sos-skip">Пропустить</button></div></div>';
    }
    if (s.step === 3) {
      var icons = ["🌊", "🍃", "✨"];
      return '<div class="screen flow">' + top.replace('<span style="width:44px"></span></div>', (clipAudio("sos-phrase1") ? listenBtn(ui.speaking, true) : '<span style="width:44px"></span>') + "</div>") +
        '<div class="deck rise" data-deck="sos" style="margin-top:24px"><div class="track" style="transform:translateX(' + (-s.pIdx * 100) + '%)">' +
        s.phrases.map(function (p, i) { return slideHtml({ e: icons[i], t: p }, i, i === s.pIdx); }).join("") + "</div></div>" +
        dotsHtml(3, s.pIdx, "data-deck-dots") +
        '<div class="deck-nav"><button class="icon-btn" data-action="deck-prev" aria-label="Назад"' + (s.pIdx === 0 ? ' style="visibility:hidden"' : "") + ">" + ICONS.back + '</button><button class="btn" data-action="deck-next" data-deck-next>' + (s.pIdx === 2 ? "Дальше" : "Ещё") + "</button></div></div>";
    }
    if (s.step === 4) {
      var p = state.profile;
      var mine = (p && p.triggers) || [];
      var ids = mine.concat(L.TRIGGERS.map(function (x) { return x.id; }).filter(function (id) { return mine.indexOf(id) === -1; }));
      var scale = "";
      for (var n = 1; n <= 10; n++) scale += '<button type="button" class="' + (s.craving === n ? "on" : s.craving > n ? "fill" : "") + '" data-action="sos-level" data-value="' + n + '">' + n + "</button>";
      return '<div class="screen flow">' + top +
        '<h1 class="h2 rise" style="margin-top:14px">Где накрыло?</h1>' +
        '<div class="chips rise" style="margin-top:12px">' + ids.map(function (id) {
          return chip("sos-trigger", id, s.trigger === id, L.triggerIcon(id) + " " + (id === "custom" ? (p.customTrigger || "Свой вариант") : L.triggerLabel(id)));
        }).join("") + "</div>" +
        '<h2 class="h3 rise" style="margin-top:22px">Насколько сильно?</h2><div class="scale rise" style="margin-top:10px">' + scale + "</div>" +
        '<details class="details rise"' + (s.note ? " open" : "") + '><summary>+ Добавить мысль</summary><textarea class="textarea" data-field="sos.note" placeholder="Что крутилось в голове?" maxlength="300">' + esc(s.note) + "</textarea></details>" +
        '<div class="grow"></div><div class="btns"><button class="btn" data-action="sos-save">Сохранить</button><button class="link muted center" data-action="sos-skiplog">Пропустить</button></div></div>';
    }
    return '<div class="screen flow"><div class="celebrate">' + mascot("joy", 190, "bounce") +
      '<h1 class="h1">Волна прошла 🌊✨</h1><p class="sub" style="font-size:20px">Ты ' + esc(g("справился", "справилась")) + "</p>" +
      (s.xpNow ? '<div class="xp-pill">+20 XP</div>' : "") + "</div>" +
      '<div class="btns"><a class="btn" href="#/today">Готово</a></div></div>';
  }
  function sosFinish(logged) {
    var s = ui.sos;
    state.sos.push({ id: s.id, at: new Date().toISOString(), trigger: logged ? s.trigger : "", craving: logged ? s.craving : 0, note: logged ? String(s.note || "").trim() : "", breathDone: s.breathDone, logged: !!(logged && (s.trigger || s.craving)) });
    s.xpNow = grant("sos:" + s.id, 20);
    var fresh = persist();
    s.step = 5;
    stopBreath();
    ui.lastKey = ""; ui.dir = "fwd";
    render();
    celebrate(s.xpNow ? "Волна прошла! +20 XP" : null);
    announceBadges(fresh, 2600);
  }

  /* breathing engine: in 4 / hold 4 / out 6, 4 cycles ≈ 1 minute */
  function stopBreath() {
    ui.breathTimers.forEach(function (id) { clearTimeout(id); clearInterval(id); });
    ui.breathTimers = [];
  }
  function startBreath() {
    stopBreath();
    var phases = [["in", "Вдох", 4], ["hold", "Пауза", 4], ["out", "Выдох", 6]];
    var cycles = 4;
    var total = cycles * 14;
    var t0 = Date.now();
    var orb = document.getElementById("orb");
    var lab = document.getElementById("b-label");
    var cnt = document.getElementById("b-count");
    var prog = document.getElementById("b-prog");
    if (!orb) return;
    var lastPhase = -1;
    function tick() {
      var sec = (Date.now() - t0) / 1000;
      if (sec >= total) {
        stopBreath();
        ui.sos.breathDone = true;
        if (prog) prog.style.width = "100%";
        buzz([30, 50, 30]);
        if (location.hash.indexOf("sos") >= 0 && ui.sos && ui.sos.step === 2) {
          ui.sos.step = 3; ui.lastKey = ""; ui.dir = "fwd"; render();
        }
        return;
      }
      var inCycle = sec % 14;
      var idx = inCycle < 4 ? 0 : inCycle < 8 ? 1 : 2;
      var phaseStart = idx === 0 ? 0 : idx === 1 ? 4 : 8;
      var left = Math.ceil(phases[idx][2] - (inCycle - phaseStart));
      if (idx !== lastPhase) {
        lastPhase = idx;
        orb.className = "orb " + phases[idx][0];
        lab.textContent = phases[idx][1];
        buzz(idx === 1 ? 15 : 30);
        if (state.settings.voice) playClip(idx === 0 ? "breath-in" : idx === 1 ? "breath-hold" : "breath-out");
      }
      cnt.textContent = String(Math.max(1, left));
      if (prog) prog.style.width = Math.min(100, (sec / total) * 100) + "%";
    }
    orb.className = "orb";
    void orb.offsetWidth;
    tick();
    ui.breathTimers.push(setInterval(tick, 250));
  }

  /* ---------------- progress ---------------- */
  function hexToRgb(h) { var n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  function mix(a, b, k) {
    var x = hexToRgb(a), y = hexToRgb(b);
    k = Math.max(0, Math.min(1, k));
    return "rgb(" + x.map(function (v, i) { return Math.round(v + (y[i] - v) * k); }).join(",") + ")";
  }
  function avatar(female, p) {
    var skin = mix("#F4CBA8", "#CDBBAE", p.dull);
    var skinDark = mix("#E3AE8A", "#B49F92", p.dull);
    var hair = mix(female ? "#5B3A29" : "#3E2C23", "#BDB8B4", p.grey);
    var shirt = p.good ? "#8B6FE0" : "#9D97AC";
    var bg = p.good ? "#E6DBFB" : "#E1DEE6";
    var dr = p.droop, tl = p.tilt;
    var sm = p.smile;
    var s = '<svg viewBox="0 0 200 220" aria-hidden="true">';
    s += '<circle cx="100" cy="112" r="92" fill="' + bg + '"/>';
    if (p.good) s += '<circle cx="100" cy="112" r="92" fill="none" stroke="#fff" stroke-width="3" opacity=".7"/>';
    s += '<g transform="translate(0 ' + (dr * 0.6).toFixed(1) + ')">';
    s += '<path d="M' + (28 + dr) + " 220 C" + (30 + dr) + " " + (182 + dr) + " " + (60 + dr * 0.5) + " 168 100 168 C" + (140 - dr * 0.5) + " 168 " + (170 - dr) + " " + (182 + dr) + " " + (172 - dr) + ' 220 Z" fill="' + shirt + '"/>';
    s += '<rect x="88" y="140" width="24" height="34" rx="8" fill="' + skinDark + '"/>';
    s += "</g>";
    s += '<g transform="translate(0 ' + dr.toFixed(1) + ") rotate(" + tl.toFixed(1) + ' 100 150)">';
    if (female) s += '<path d="M50 112 C44 46 156 46 150 112 L156 178 C132 190 68 190 44 178 Z" fill="' + hair + '"/>';
    s += '<ellipse cx="56" cy="112" rx="8" ry="11" fill="' + skinDark + '"/><ellipse cx="144" cy="112" rx="8" ry="11" fill="' + skinDark + '"/>';
    s += '<ellipse cx="100" cy="106" rx="44" ry="52" fill="' + skin + '"/>';
    if (female) {
      s += '<path d="M56 104 C54 60 84 48 104 50 C132 52 150 72 144 106 C130 84 106 76 84 80 C70 84 60 94 56 104 Z" fill="' + hair + '"/>';
    } else {
      s += '<path d="M56 100 C52 70 60 54 74 50 L72 78 C64 84 58 92 56 100 Z M144 100 C148 70 140 54 126 50 L128 78 C136 84 142 92 144 100 Z" fill="' + hair + '"/>';
      var th = p.thin * 22;
      s += '<path d="M58 92 C54 56 82 44 102 44 C128 44 150 58 142 92 C134 ' + (76 - th * 0.8).toFixed(1) + " 118 " + (70 - th).toFixed(1) + " 100 " + (72 - th).toFixed(1) + " C84 " + (72 - th).toFixed(1) + " 66 " + (78 - th * 0.8).toFixed(1) + ' 58 92 Z" fill="' + hair + '"/>';
    }
    s += '<path d="M76 ' + (92 + p.worry * 2) + " L90 " + (90 - p.worry * 2) + " M124 " + (92 + p.worry * 2) + " L110 " + (90 - p.worry * 2) + '" stroke="' + hair + '" stroke-width="3.5" stroke-linecap="round"/>';
    s += '<ellipse cx="83" cy="119" rx="10" ry="4.5" fill="#7E5F78" opacity="' + p.shadow.toFixed(2) + '"/><ellipse cx="117" cy="119" rx="10" ry="4.5" fill="#7E5F78" opacity="' + p.shadow.toFixed(2) + '"/>';
    s += '<circle cx="83" cy="109" r="4.6" fill="#2A2340"/><circle cx="117" cy="109" r="4.6" fill="#2A2340"/><circle cx="84.5" cy="107.5" r="1.4" fill="#fff"/><circle cx="118.5" cy="107.5" r="1.4" fill="#fff"/>';
    s += '<ellipse cx="72" cy="128" rx="8" ry="5" fill="#F58FB0" opacity="' + p.blush.toFixed(2) + '"/><ellipse cx="128" cy="128" rx="8" ry="5" fill="#F58FB0" opacity="' + p.blush.toFixed(2) + '"/>';
    s += '<path d="M100 112 q-4 11 2 13" stroke="' + skinDark + '" stroke-width="2.5" fill="none" stroke-linecap="round"/>';
    s += '<path d="M86 ' + (139 - sm * 2).toFixed(1) + " Q100 " + (139 + sm * 9).toFixed(1) + " 114 " + (139 - sm * 2).toFixed(1) + '" stroke="#A0525E" stroke-width="3.2" fill="none" stroke-linecap="round"/>';
    s += '<g stroke="' + skinDark + '" stroke-width="1.8" fill="none" stroke-linecap="round" opacity="' + p.wrinkle.toFixed(2) + '"><path d="M84 76 q16 -4 32 0"/><path d="M88 83 q12 -3 24 0"/><path d="M80 126 q-4 8 1 15"/><path d="M120 126 q4 8 -1 15"/></g>';
    s += "</g></svg>";
    return s;
  }
  var LOOK_YEARS = [0, 5, 10, 20];
  function lookHtml() {
    var p = state.profile;
    var female = p.gender === "female";
    var idx = ui.lookIdx;
    var kBad = [0, 0.4, 0.7, 1][idx];
    var kAge = [0, 0.15, 0.3, 0.55][idx];
    var bad = { good: false, dull: 0.85 * kBad, shadow: 0.06 + 0.5 * kBad, droop: 8 * kBad, tilt: 4 * kBad, grey: Math.min(1, 0.35 * kBad + 0.45 * kAge), thin: female ? 0 : 0.65 * kBad, smile: 1 - 1.5 * kBad, worry: kBad, wrinkle: Math.min(1, 0.5 * kBad + 0.4 * kAge), blush: 0.55 - 0.5 * kBad };
    var good = { good: true, dull: 0, shadow: 0.05, droop: 0, tilt: 0, grey: 0.45 * kAge, thin: female ? 0 : 0.2 * kAge, smile: 1, worry: 0, wrinkle: 0.45 * kAge, blush: 0.55, };
    var capsBad = ["Двигай ползунок", "Тусклая кожа, усталый вид", "Тени под глазами, меньше сил", "Выглядишь старше своих лет"];
    var capsGood = ["и смотри разницу", "Свежий цвет лица, больше сил", "Бодрый вид, лёгкое дыхание", "Возраст тебе к лицу"];
    var age = (p.age || 0) + LOOK_YEARS[idx];
    var ageTxt = p.age ? age + " " + plural(age, "год", "года", "лет") : (LOOK_YEARS[idx] ? "+" + LOOK_YEARS[idx] + " лет" : "Сейчас");
    return '<div class="look">' +
      '<div class="side bad"><div class="tag">Если продолжать</div>' + avatar(female, bad) + '<div class="age">' + ageTxt + '</div><div class="cap">' + esc(capsBad[idx]) + "</div></div>" +
      '<div class="side good"><div class="tag">Без вейпа</div>' + avatar(female, good) + '<div class="age">' + ageTxt + '</div><div class="cap">' + esc(capsGood[idx]) + "</div></div></div>" +
      '<div class="yr-slider"><input type="range" min="0" max="3" step="1" value="' + idx + '" data-field="look" aria-label="Через сколько лет"><div class="yr-ticks">' +
      ["Сейчас", "+5 лет", "+10 лет", "+20 лет"].map(function (l, i) { return '<span class="' + (i === idx ? "on" : "") + '">' + l + "</span>"; }).join("") + "</div></div>";
  }
  function journalHtml() {
    var logs = (state.sos || []).filter(function (x) { return x.logged; });
    if (!logs.length) {
      return '<p class="muted">Пока пусто. Когда потянет — жми SOS.</p>';
    }
    var counts = {};
    logs.forEach(function (x) { if (x.trigger) counts[x.trigger] = (counts[x.trigger] || 0) + 1; });
    var keys = Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a]; }).slice(0, 5);
    var max = Math.max.apply(null, keys.map(function (k) { return counts[k]; }).concat([1]));
    var p = state.profile;
    var bars = keys.map(function (k) {
      return '<div class="barrow"><span>' + L.triggerIcon(k) + '</span><div class="bt"><i style="--w:' + Math.round(counts[k] / max * 100) + '%"></i></div><span>' + counts[k] + "</span></div>" +
        '<div class="barlabel">' + esc(k === "custom" ? (p.customTrigger || "Свой вариант") : L.triggerLabel(k)) + "</div>";
    }).join("");
    var tod = [0, 0, 0, 0];
    logs.forEach(function (x) {
      if (!x.at) return;
      var h = new Date(x.at).getHours();
      tod[h >= 5 && h < 12 ? 0 : h >= 12 && h < 17 ? 1 : h >= 17 && h < 23 ? 2 : 3]++;
    });
    var tmax = Math.max.apply(null, tod.concat([1]));
    var todHtml = '<div class="tod">' + ["Утро", "День", "Вечер", "Ночь"].map(function (l, i) {
      return '<div class="col"><span>' + tod[i] + '</span><i style="--h:' + Math.round(tod[i] / tmax * 80) + 'px;height:' + Math.round(tod[i] / tmax * 80) + 'px"></i><span>' + l + "</span></div>";
    }).join("") + "</div>";
    var last = logs.slice(-4).reverse().map(function (x) {
      var d = x.at ? new Date(x.at) : null;
      var when = d ? d.toLocaleDateString("ru-RU", { day: "numeric", month: "short" }) + ", " + String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0") : "";
      return '<div class="li"><span class="ic">' + L.triggerIcon(x.trigger) + "</span><span>" + esc(when) + (x.note ? " · " + esc(x.note.slice(0, 40)) : "") + "</span>" + (x.craving ? '<span class="lv">' + x.craving + "/10</span>" : "") + "</div>";
    }).join("");
    return (bars ? '<div class="bars">' + bars + "</div>" : "") + '<div class="card-title" style="margin-top:18px">По времени</div>' + todHtml + '<div class="log">' + last + "</div>";
  }
  function progressHtml() {
    var lv = L.levelForXp(state.xp);
    var stats;
    if (freeMode()) {
      stats = statsHtml("");
    } else {
      var waves = state.sos.length;
      stats = '<div class="stats rise">' +
        '<div class="stat"><div class="se">📚</div><div class="sv">' + doneCount() + '/7</div><div class="sl">уроков</div></div>' +
        '<div class="stat"><div class="se">🌊</div><div class="sv">' + waves + '</div><div class="sl">' + plural(waves, "волна", "волны", "волн") + ' пройдено</div></div>' +
        '<div class="stat"><div class="se">🗓️</div><div class="sv">' + prepDay() + '</div><div class="sl">день пути</div></div></div>';
    }
    var have = {};
    (state.badges || []).forEach(function (id) { have[id] = 1; });
    var badges = L.BADGES.map(function (b) {
      return '<div class="badge ' + (have[b.id] ? "on" : "off") + '"><div class="bi">' + b.icon + "</div><b>" + t(b.name) + "</b><span>" + esc(b.desc) + "</span></div>";
    }).join("");
    return '<div class="screen"><h1 class="h1 rise">Прогресс</h1>' +
      '<div class="card level-card rise"><div class="lvl"><div class="num">' + lv.index + '</div><div><div class="h3">' + esc(lv.current.name) + '</div><div class="meta">' + state.xp + " XP" +
      (lv.next ? " · до «" + esc(lv.next.name) + "» " + (lv.next.min - state.xp) + " XP" : " · максимум!") + '</div></div></div><div class="xpbar"><i style="--w:' + Math.round(lv.ratio * 100) + '%"></i></div></div>' +
      stats + Pr.progressCardHtml() +
      '<div class="card rise"><div class="h3">Твоя внешность</div><div id="look">' + lookHtml() + "</div></div>" +
      '<div class="card rise"><div class="h3" style="margin-bottom:12px">Значки</div><div class="badges">' + badges + "</div></div>" +
      '<div class="card rise"><div class="h3" style="margin-bottom:12px">Журнал тяги</div>' + journalHtml() + "</div>" +
      "</div>" + tabbar("progress");
  }

  /* ---------------- more & co ---------------- */
  function backTop(title) {
    return '<div class="topbar"><a class="icon-btn" href="#/more" aria-label="Назад">' + ICONS.back + '</a><span class="title">' + esc(title || "") + '</span><span style="width:44px"></span></div>';
  }
  function moreHtml() {
    var items = [
      ["#/practices", "🧘", "Практики"],
      ["#/reminders", "🔔", "Напоминания"],
      ["#/profile", "👤", "Профиль"]
    ];
    if (freeMode()) items.push(["#/relapse", "💜", "Был срыв"]);
    items.push(["#/about", "ℹ️", "О приложении"]);
    var html = '<div class="screen"><h1 class="h1 rise">Ещё</h1><div class="menu rise">' +
      items.map(function (it) { return '<a href="' + it[0] + '"><span class="mi">' + it[1] + "</span>" + esc(it[2]) + '<span class="chev">›</span></a>'; }).join("") + "</div>" +
      '<div class="card-title rise" style="margin-top:26px">Данные</div><div class="menu rise" style="margin-top:0">' +
      '<button data-action="export"><span class="mi">💾</span>Сохранить копию</button>' +
      '<button data-action="pick-import"><span class="mi">📂</span>Загрузить копию</button>' +
      '<button data-action="reset-ask" class="danger"><span class="mi">🗑️</span>Стереть всё</button></div>' +
      '<input type="file" id="import-file" accept="application/json,.json" hidden>';
    if (ui.resetArmed) {
      html += '<div class="card rise"><div class="h3">Стереть все данные?</div><p class="muted" style="margin-top:6px">Путь, таймер и значки исчезнут.</p>' +
        '<div class="btns"><button class="btn sos" data-action="reset-confirm">Да, стереть</button><button class="btn ghost" data-action="reset-cancel">Отмена</button></div></div>';
    }
    return html + "</div>" + tabbar("more");
  }
  function remindersHtml() {
    var r = state.settings.reminders;
    return '<div class="screen">' + backTop("Напоминания") +
      '<h1 class="h1 rise" style="margin-top:12px">Напоминания</h1><p class="sub rise">Добавим их в календарь телефона</p>' +
      '<div class="card rise"><div class="row between"><div><div class="h3">' + (freeMode() ? "☀️ Утро" : "📚 Урок дня") + '</div><div class="meta">каждый день</div></div><input class="input" style="width:120px" type="time" data-field="rem.morning" value="' + esc(r.morning) + '"></div></div>' +
      '<div class="card rise"><div class="row between"><div><div class="h3">🌙 Вечер</div><div class="meta">как прошёл день</div></div><input class="input" style="width:120px" type="time" data-field="rem.evening" value="' + esc(r.evening) + '"></div></div>' +
      '<div class="btns rise"><button class="btn" data-action="download-ics">📅 Добавить в календарь</button></div>' +
      '<p class="small muted center rise" style="margin-top:12px">Откроется календарь — нажми «Добавить все»</p></div>';
  }
  function editForm() {
    var p = state.profile;
    if (!ui.profileForm) {
      ui.profileForm = {
        name: p.name, age: String(p.age || ""), gender: p.gender, vapeType: p.vapeType, units: p.unitsPerMonth || 1,
        ml: p.mlPerUnit > 0 ? p.mlPerUnit : "unknown", price: p.priceUnknown ? "" : String(p.costPerUnit), priceUnknown: p.priceUnknown,
        currency: p.currency, reason: p.reason
      };
    }
    return ui.profileForm;
  }
  function profileHtml() {
    var f = editForm();
    var vt = L.vapeType(f.vapeType);
    var mlKnown = L.ML_OPTIONS.indexOf(Number(f.ml)) >= 0;
    return '<div class="screen">' + backTop("Профиль") +
      '<h1 class="h1 rise" style="margin-top:12px">Профиль</h1>' +
      '<div class="field rise"><label class="label" for="p-name">Имя</label><input id="p-name" class="input" data-field="pf.name" value="' + esc(f.name) + '" maxlength="40"></div>' +
      '<div class="field rise"><label class="label" for="p-age">Возраст</label><input id="p-age" class="input" style="max-width:140px" data-field="pf.age" value="' + esc(f.age) + '" inputmode="numeric" maxlength="3"></div>' +
      '<div class="field rise"><span class="label">Ты</span><div class="choice-grid">' + choice("pf-gender", "male", f.gender === "male", "🙋‍♂️", "Мужчина") + choice("pf-gender", "female", f.gender === "female", "🙋‍♀️", "Женщина") + "</div></div>" +
      '<div class="field rise"><span class="label">Чем вейпишь</span><div class="chips">' + L.VAPE_TYPES.map(function (v) { return chip("pf-type", v.id, f.vapeType === v.id, v.icon + " " + v.label); }).join("") + "</div></div>" +
      '<div class="field rise"><span class="label">' + esc(vt.ask) + '</span><div class="stepper" style="margin-top:0"><button type="button" data-action="pf-units" data-value="-1" aria-label="Меньше">−</button><span class="val">' + f.units + '</span><button type="button" data-action="pf-units" data-value="1" aria-label="Больше">+</button></div></div>' +
      '<div class="field rise"><span class="label">' + esc(vt.mlAsk) + '</span><div class="chips">' + L.ML_OPTIONS.map(function (m) { return chip("pf-ml", m, Number(f.ml) === m, m + " мл"); }).join("") +
      (!mlKnown && f.ml !== "unknown" ? chip("pf-ml", f.ml, true, f.ml + " мл") : "") + chip("pf-ml", "unknown", f.ml === "unknown", "Не знаю") + "</div></div>" +
      '<div class="field rise"><span class="label">Цена за ' + esc(vt.unit[0]) + "</span>" +
      (f.priceUnknown ? "" : '<div class="row"><input class="input" data-field="pf.price" value="' + esc(f.price) + '" inputmode="decimal" maxlength="9" placeholder="Например, 15">' + currencySelect(f.currency, "pf.currency") + "</div>") +
      '<div class="chips" style="margin-top:10px">' + chip("pf-price-unknown", "1", f.priceUnknown, "Не знаю цену") + "</div></div>" +
      '<div class="field rise"><label class="label" for="p-reason">Моя причина</label><textarea id="p-reason" class="textarea" data-field="pf.reason" maxlength="300">' + esc(f.reason) + "</textarea></div>" +
      '<div class="err" role="alert">' + esc(ui.err) + "</div>" +
      '<div class="btns"><button class="btn" data-action="pf-save">Сохранить</button></div></div>';
  }
  function saveProfile() {
    var f = editForm();
    var age = parseNum(f.age);
    var price = parseNum(f.price);
    if (!String(f.name).trim()) { showErr("Напиши имя"); return; }
    if (!(age >= 18 && age <= 100)) { showErr("Проверь возраст (18+)"); return; }
    if (!f.priceUnknown && !(price > 0)) { showErr("Впиши цену или нажми «Не знаю цену»"); return; }
    if (String(f.reason).trim().length < 2) { showErr("Напиши свою причину"); return; }
    var p = state.profile;
    p.name = String(f.name).trim(); p.age = Math.round(age); p.gender = f.gender; p.vapeType = f.vapeType;
    p.unitsPerMonth = f.units; p.mlPerUnit = f.ml === "unknown" ? 0 : Number(f.ml) || 0;
    p.priceUnknown = !!f.priceUnknown; p.costPerUnit = f.priceUnknown ? 0 : price; p.currency = f.currency; p.reason = String(f.reason).trim();
    ui.profileForm = null; ui.err = "";
    persist();
    toast("Сохранено ✓");
    location.hash = "#/more";
  }
  function relapseHtml() {
    if (!freeMode()) return null;
    return '<div class="screen flow">' + backTop("") +
      '<div class="center rise" style="margin-top:10px">' + mascot("calm", 150, "float").replace('class="mascot', 'style="margin:0 auto" class="mascot') + "</div>" +
      '<h1 class="h1 center rise" style="margin-top:14px">Бывает.</h1>' +
      '<p class="sub center rise" style="font-size:18px">Ты не начинаешь с нуля.<br>Всё, что ты ' + esc(g("понял", "поняла")) + ", с тобой.</p>" +
      '<div class="menu rise" style="margin-top:24px">' +
      '<button data-action="relapse" data-value="restart"><span class="mi">⏱️</span>Начать таймер заново</button>' +
      '<button data-action="relapse" data-value="keep"><span class="mi">🌱</span>Одна затяжка — оставить таймер</button>' +
      '<button data-action="relapse" data-value="lessons"><span class="mi">📚</span>Пройти уроки ещё раз</button></div></div>';
  }
  function doRelapse(kind) {
    var prev = state.ritual.quitAt;
    state.relapses.push({ at: new Date().toISOString(), previousQuitAt: prev, note: "", kept: kind === "keep" });
    if (kind === "restart") {
      state.ritual.quitAt = new Date().toISOString();
      state.celebrated = [];
      toast("Таймер запущен заново 💜");
    } else if (kind === "keep") {
      toast("Таймер идёт дальше 💜");
    } else {
      state.ritual.quitAt = null; state.ritual.disposed = null; state.ritual.disposedAt = null;
      state.prep.startedOn = todayIso();
      Object.keys(state.prep.lessons).forEach(function (k) { state.prep.lessons[k].completedAt = null; });
      state.celebrated = [];
      ui.ritual = null;
      toast("Путь начат заново 🌱");
    }
    persist();
    location.hash = "#/today";
  }
  function aboutHtml() {
    var ios = ui.aboutTab === "ios";
    var steps = ios
      ? [["Открой сайт в Safari", ICONS.compass], ["Нажми «Поделиться»", ICONS.share], ["Выбери «На экран „Домой“»", ICONS.plusSq], ["Нажми «Добавить»", ICONS.check]]
      : [["Открой сайт в Chrome", ICONS.chrome], ["Нажми ⋮ в углу", ICONS.dots3], ["«Добавить на главный экран»", ICONS.plusSq], ["Нажми «Установить»", ICONS.check]];
    return '<div class="screen">' + backTop("") +
      '<div class="center rise" style="margin-top:6px">' + mascot("happy", 150, "float").replace('class="mascot', 'style="margin:0 auto" class="mascot') + "</div>" +
      '<h1 class="h1 center rise" style="margin-top:10px">О приложении</h1>' +
      '<p class="sub center rise">Спокойный путь без вейпа.<br>Без силы воли и страха.</p>' +
      '<div class="card rise"><div class="h3" style="margin-bottom:12px">Как установить</div><div class="seg"><button class="' + (ios ? "on" : "") + '" data-action="about-tab" data-value="ios">iPhone</button><button class="' + (ios ? "" : "on") + '" data-action="about-tab" data-value="android">Android</button></div>' +
      '<div class="steps">' + steps.map(function (s, i) { return '<div class="istep"><span class="n">' + (i + 1) + "</span><span>" + esc(s[0]) + '</span><span class="pic">' + s[1] + "</span></div>"; }).join("") + "</div></div>" +
      '<div class="card rise"><div class="row"><span style="font-size:24px">🔒</span><span>Данные хранятся только на этом телефоне</span></div><div class="row" style="margin-top:12px"><span style="font-size:24px">📶</span><span>Работает без интернета</span></div></div>' +
      '<p class="install-line rise">Свободен · версия 6</p></div>';
  }

  /* ---------------- modals ---------------- */
  function modalHtml() {
    var m = ui.modal;
    if (!m) return "";
    if (m.type === "note") {
      return '<div class="overlay" data-action="modal-bg"><div class="sheet" role="dialog" aria-label="Заметка"><div class="h2">✏️ Заметка на сегодня</div>' +
        '<textarea class="textarea" id="note-text" style="margin-top:14px" placeholder="Что заметил' + esc(g("", "а")) + ' сегодня?" maxlength="1000">' + esc(ui.noteText) + "</textarea>" +
        '<div class="btns"><button class="btn" data-action="note-save">Сохранить</button><button class="link muted center" data-action="modal-close">Закрыть</button></div></div></div>';
    }
    if (m.type === "milestone") {
      var ms = C.milestones.filter(function (x) { return x.id === m.id; })[0];
      var b = badgeById(m.id);
      return '<div class="overlay center" data-action="modal-bg"><div class="pop-card" role="dialog">' + mascot("joy", 150, "bounce") +
        '<h2 class="h1" style="margin-top:12px">' + esc(ms.title) + '</h2><p class="sub" style="font-size:18px">' + t(ms.text) + "</p>" +
        (b ? '<div class="badge-pop"><span class="bi">' + b.icon + "</span>Значок «" + t(b.name) + "»</div>" : "") +
        '<div class="btns"><button class="btn party" data-action="modal-close">Ура!</button></div></div></div>';
    }
    return "";
  }
  function renderModal() {
    var host = document.getElementById("modal-host");
    if (!host) { host = document.createElement("div"); host.id = "modal-host"; document.body.appendChild(host); }
    host.innerHTML = modalHtml();
    var ta = document.getElementById("note-text");
    if (ta) setTimeout(function () { ta.focus(); }, 300);
  }

  /* ---------------- router ---------------- */
  function parseRoute() {
    var raw = (location.hash || "#/today").replace(/^#\/?/, "");
    var parts = raw.split("/").filter(Boolean);
    return { name: parts[0] || "today", rest: parts.slice(1) };
  }
  function currentKey() { var r = parseRoute(); return state.profile ? r.name + "/" + r.rest.join("/") : "onboard/" + (state.draft ? state.draft.step : 1); }
  function viewHtml(r) {
    if (!state.profile) return onboardHtml();
    var n = r.name;
    if (n === "today") return freeMode() ? todayFree() : todayPrep();
    if (n === "path") return pathHtml();
    if (n === "practices") return Pr.collectionHtml();
    if (n === "practice") return Pr.practiceHtml(Number(r.rest[0]));
    if (n === "lesson") return lessonHtml(Number(r.rest[0]));
    if (n === "ritual") return ritualHtml();
    if (n === "sos") return sosHtml();
    if (n === "progress") return progressHtml();
    if (n === "more") return moreHtml();
    if (n === "reminders") return remindersHtml();
    if (n === "profile") return profileHtml();
    if (n === "relapse") return relapseHtml();
    if (n === "about") return aboutHtml();
    return null;
  }
  function clearTyping() { ui.timers.forEach(function (id) { clearTimeout(id); clearInterval(id); }); ui.timers = []; }
  function render() {
    var r = parseRoute();
    var key = currentKey();
    var same = key === ui.lastKey;
    if (!same) {
      if (ui.lastName !== r.name) Pr.enter(r.name, ui.lastName);
      /* leaving a route */
      if (ui.lastName && ui.lastName !== r.name) {
        stopSpeech(); stopBreath();
        if (ui.lastName === "lesson") { ui.lesson = null; ui.audioStarted = false; ui.narrSrc = ""; }
        if (ui.lastName === "practice") Pr.leave();
        if (ui.lastName === "sos") ui.sos = null;
        if (ui.lastName === "ritual") ui.ritual = null;
        if (ui.lastName === "profile") ui.profileForm = null;
        if (ui.lastName === "more") ui.resetArmed = false;
        ui.err = "";
      }
      if (r.name === "lesson" && ui.lesson && ui.lesson.id !== Number(r.rest[0])) { stopSpeech(); ui.lesson = null; ui.audioStarted = false; ui.narrSrc = ""; }
    }
    var html = viewHtml(r);
    if (html == null) { location.replace("#/today"); return; }
    var dir = ui.dir;
    if (!dir) {
      var fromFlow = FLOWS.indexOf(ui.lastName) >= 0, toFlow = FLOWS.indexOf(r.name) >= 0;
      dir = toFlow && !fromFlow ? "fwd" : fromFlow && !toFlow ? "back" : "fade";
    }
    ui.dir = null;
    var y = window.scrollY;
    clearTyping();
    app.className = same ? "static" : "";
    app.innerHTML = html;
    var scr = app.querySelector(".screen");
    if (scr && !same) scr.classList.add("enter-" + dir);
    if (same) window.scrollTo(0, y); else window.scrollTo(0, 0);
    ui.lastKey = key;
    ui.lastName = state.profile ? r.name : "onboard";
    afterRender(r, same);
  }
  function afterRender(r, same) {
    var rises = app.querySelectorAll(".rise");
    Array.prototype.forEach.call(rises, function (el, i) { if (!el.style.getPropertyValue("--i")) el.style.setProperty("--i", Math.min(i, 10)); });
    Array.prototype.forEach.call(app.querySelectorAll("[data-type]"), function (el) {
      var full = el.querySelector(".ghost").textContent;
      var live = el.querySelector(".live");
      if (same || reduceMotion) { live.textContent = full; return; }
      var i = 0;
      live.classList.add("caret");
      var start = setTimeout(function () {
        var iv = setInterval(function () {
          i++;
          live.textContent = full.slice(0, i);
          if (i >= full.length) { clearInterval(iv); setTimeout(function () { live.classList.remove("caret"); }, 900); }
        }, 34);
        ui.timers.push(iv);
      }, 450);
      ui.timers.push(start);
    });
    var deck = app.querySelector(".deck");
    if (deck) bindDeck(deck);
    if (r.name === "practice") Pr.mounted();
    if (r.name === "lesson" && ui.lesson && ui.lesson.phase === "gift" && !same) Pr.giftMounted();
    if (r.name === "sos" && ui.sos && ui.sos.step === 2 && !same) setTimeout(startBreath, 350);
    if (r.name === "today" && freeMode()) setTimeout(checkMilestones, same ? 0 : 900);
  }
  function bindDeck(deck) {
    var track = deck.querySelector(".track");
    var x0 = 0, y0 = 0, dx = 0, active = false, horiz = null, w = 1;
    function idx() { return deck.dataset.deck === "lesson" ? ui.lesson.idx : ui.sos.pIdx; }
    deck.addEventListener("pointerdown", function (e) {
      active = true; horiz = null; dx = 0; x0 = e.clientX; y0 = e.clientY; w = deck.clientWidth || 1;
    });
    deck.addEventListener("pointermove", function (e) {
      if (!active) return;
      var mx = e.clientX - x0, my = e.clientY - y0;
      if (horiz === null && (Math.abs(mx) > 8 || Math.abs(my) > 8)) horiz = Math.abs(mx) > Math.abs(my);
      if (!horiz) return;
      dx = mx;
      var n = track.children.length, i = idx();
      var resist = (i === 0 && dx > 0) || (i === n - 1 && dx < 0) ? 0.35 : 1;
      track.classList.add("drag");
      track.style.transform = "translateX(calc(" + (-i * 100) + "% + " + dx * resist + "px))";
    });
    function end() {
      if (!active) return;
      active = false;
      track.classList.remove("drag");
      if (horiz && Math.abs(dx) > Math.min(60, w * 0.18)) {
        if (dx < 0) { if (idx() < track.children.length - 1) { setDeckIdx(idx() + 1); cardChangedByUser(); } else setDeckIdx(idx()); }
        else { setDeckIdx(idx() - 1); cardChangedByUser(); }
      } else {
        setDeckIdx(idx());
      }
    }
    deck.addEventListener("pointerup", end);
    deck.addEventListener("pointercancel", end);
    deck.addEventListener("pointerleave", end);
  }

  /* ---------------- clock ---------------- */
  function tick() {
    if (!freeMode()) return;
    var hms = document.querySelector('[data-clock="hms"]');
    var rit = document.querySelector('[data-clock="ritual"]');
    if (!hms && !rit) return;
    var tp = timerParts();
    if (rit) rit.textContent = L.formatHms(tp.el);
    if (hms) {
      hms.textContent = L.formatHms(tp.el);
      var dd = document.querySelector('[data-clock="days"]');
      if (dd && dd.textContent !== String(tp.sp.days)) { dd.textContent = tp.sp.days; document.querySelector('[data-clock="dunit"]').textContent = plural(tp.sp.days, "день", "дня", "дней"); }
      var left = document.querySelector('[data-clock="left"]');
      if (left) left.textContent = tp.left;
      var bar = document.querySelector(".ring-timer .bar");
      if (bar) { var full = Number(bar.dataset.ringFull); bar.style.animation = "none"; bar.setAttribute("stroke-dashoffset", (full * (1 - Math.min(1, tp.ratio))).toFixed(2)); }
      if (tp.sp.secs === 0) {
        var st = document.querySelector("[data-stats]");
        if (st) { var tmp = document.createElement("div"); tmp.innerHTML = statsHtml(); st.innerHTML = tmp.firstChild.innerHTML; }
        checkMilestones();
      }
    }
  }

  /* ---------------- files ---------------- */
  function download(filename, text, type) {
    var blob = new Blob([text], { type: type });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 3000);
  }
  function downloadIcs() {
    var r = state.settings.reminders;
    var events = [
      { id: "morning", time: r.morning, summary: freeMode() ? "Свободен: доброе утро" : "Свободен: урок дня", description: freeMode() ? "Загляни в приложение на минуту." : "3 минуты — и урок пройден." },
      { id: "evening", time: r.evening, summary: "Свободен: как прошёл день?", description: "Отметь настроение в приложении." }
    ];
    download("svoboden-napominaniya.ics", L.buildIcs(events, new Date()), "text/calendar;charset=utf-8");
    toast("Файл календаря готов 📅");
  }
  function exportData() {
    download("svoboden-" + todayIso() + ".json", JSON.stringify(state, null, 2), "application/json");
    toast("Копия сохранена 💾");
  }
  function importFile(file) {
    if (!file) return;
    file.text().then(function (text) {
      var data = Store.normalize(JSON.parse(text));
      if (!data.profile) throw new Error("no profile");
      state = data;
      persist();
      toast("Копия загружена ✓");
      ui.lastKey = "";
      location.hash = "#/today";
      render();
    }).catch(function () { toast("Не получилось прочитать файл"); });
  }

  /* ---------------- events ---------------- */
  function rerender() { render(); }
  function onClick(e) {
    var el = e.target.closest("[data-action]");
    if (!el) return;
    var a = el.dataset.action;
    var v = el.dataset.value;
    var d = state.draft;
    if (a === "modal-bg") { if (e.target === el) { ui.modal = null; renderModal(); } return; }
    if (a === "modal-close") { ui.modal = null; renderModal(); return; }
    if (a.indexOf("pr-") === 0) { if (Pr.onAction(a, v, el)) e.preventDefault(); return; }
    if (a === "leave-lesson") { stopSpeech(); return; }
    e.preventDefault();
    /* onboarding */
    if (a === "ob-next") { onboardNext(); return; }
    if (a === "ob-back") { if (d && d.step > 1) { d.step--; ui.err = ""; Store.save(state); ui.dir = "back"; render(); } return; }
    if (a === "ob-gender") { d.gender = v; Store.save(state); buzz(10); rerender(); return; }
    if (a === "ob-type") { d.vapeType = v; Store.save(state); buzz(10); rerender(); return; }
    if (a === "ob-years") { d.yearsRange = v; Store.save(state); buzz(10); rerender(); return; }
    if (a === "ob-units") { d.unitsRange = v; d.units = L.UNIT_RANGES.filter(function (u) { return u.id === v; })[0].value; Store.save(state); buzz(10); rerender(); return; }
    if (a === "ob-units-step") {
      d.units = Math.max(1, Math.min(60, (d.units || 1) + Number(v)));
      d.unitsRange = d.units <= 2 ? "1-2" : d.units <= 5 ? "3-5" : d.units <= 10 ? "6-10" : "10+";
      Store.save(state); buzz(8); rerender(); return;
    }
    if (a === "ob-ml") { d.ml = v === "unknown" ? "unknown" : Number(v); Store.save(state); buzz(10); rerender(); return; }
    if (a === "ob-price-unknown") { d.priceUnknown = !d.priceUnknown; Store.save(state); buzz(10); rerender(); return; }
    if (a === "ob-trigger") {
      var i = d.triggers.indexOf(v);
      if (i >= 0) d.triggers.splice(i, 1); else d.triggers.push(v);
      Store.save(state); buzz(10); rerender();
      if (v === "custom" && i < 0) { var ci = app.querySelector('[data-field="ob.customTrigger"]'); if (ci) ci.focus(); }
      return;
    }
    if (a === "ob-reason") { d.reason = v; Store.save(state); buzz(10); rerender(); return; }
    /* home */
    if (a === "note-open") {
      var rec = state.dailyTasks[todayIso()];
      ui.noteText = rec ? rec.note : "";
      ui.modal = { type: "note" }; renderModal(); return;
    }
    if (a === "note-save") {
      var txt = String((document.getElementById("note-text") || {}).value || "").trim();
      var day = todayIso();
      state.dailyTasks[day] = { doneAt: state.dailyTasks[day] ? state.dailyTasks[day].doneAt : null, note: txt };
      state.journal = state.journal.filter(function (j) { return !(j.date === day && j.source === "note"); });
      if (txt) state.journal.push({ id: uid(), at: new Date().toISOString(), date: day, source: "note", text: txt });
      persist();
      ui.modal = null; renderModal(); render();
      toast(txt ? "Заметка сохранена ✏️" : "Заметка удалена");
      return;
    }
    if (a === "mood") {
      var today = todayIso();
      var ex = state.checkins.filter(function (c) { return c.date === today && c.slot === "day"; })[0];
      if (ex) { ex.mood = Number(v); ex.at = new Date().toISOString(); }
      else state.checkins.push({ date: today, slot: "day", mood: Number(v), craving: 0, notes: "", at: new Date().toISOString() });
      var got = grant("mood:" + today, 5);
      var fresh = persist();
      buzz(15);
      render();
      var face = app.querySelector(".mood.on");
      if (face && !reduceMotion) { face.style.animation = "none"; void face.offsetWidth; face.style.animation = ""; }
      toast(got ? "Отмечено! +5 XP" : "Отмечено ✓", got ? "xp" : "");
      announceBadges(fresh);
      return;
    }
    if (a === "disposed") {
      state.ritual.disposed = "done"; state.ritual.disposedAt = new Date().toISOString();
      persist(); celebrate("Отлично! Путь назад закрыт ✨"); render(); return;
    }
    if (a === "dispose-ics") { disposeIcs(); return; }
    if (a === "locked") { toast("🔒 " + v); buzz(20); return; }
    /* lesson */
    if (a === "deck-next") { deckNext(); return; }
    if (a === "deck-prev") {
      var kind = app.querySelector(".deck").dataset.deck;
      setDeckIdx((kind === "lesson" ? ui.lesson.idx : ui.sos.pIdx) - 1);
      cardChangedByUser();
      return;
    }
    if (a === "listen") { toggleListen(); return; }
    if (a === "answer") { answer(Number(v)); return; }
    if (a === "quiz-next") { quizNext(); return; }
    if (a === "open-gift") { ui.lesson.phase = "gift"; ui.lastKey = ""; ui.dir = "fwd"; render(); return; }
    /* ritual */
    if (a === "rit-next") { ui.ritual.step++; ui.lastKey = ""; ui.dir = "fwd"; buzz(15); render(); return; }
    if (a === "rit-puff") { ui.ritual.puffAt = new Date(); ui.ritual.step = 3; ui.lastKey = ""; ui.dir = "fwd"; buzz(20); render(); return; }
    if (a === "rit-dispose") { ritualFinish(v); return; }
    if (a === "rit-time-edit") { ui.ritual.editing = true; render(); return; }
    if (a === "rit-time-save") {
      var inp = document.getElementById("quit-time");
      var dt = inp && inp.value ? new Date(inp.value) : null;
      if (!dt || !isFinite(dt.getTime()) || dt.getTime() > Date.now() + 60000) { toast("Время не может быть в будущем"); return; }
      state.ritual.quitAt = dt.toISOString();
      var reached = L.reachedMilestones(elapsed()).map(function (m) { return m.id; });
      state.celebrated = state.celebrated.filter(function (id) { return reached.indexOf(id) >= 0; });
      persist();
      ui.ritual.editing = false; render(); toast("Время обновлено ✓");
      return;
    }
    /* sos */
    if (a === "sos-breathe") { if (state.settings.voice) unlockVoice(); ui.sos.step = 2; ui.lastKey = ""; ui.dir = "fwd"; render(); return; }
    if (a === "sos-skip") { stopBreath(); stopSpeech(); ui.sos.step = 3; ui.lastKey = ""; ui.dir = "fwd"; render(); return; }
    if (a === "sos-voice") {
      state.settings.voice = !state.settings.voice; Store.save(state);
      el.classList.toggle("on", state.settings.voice);
      el.textContent = state.settings.voice ? "🔊 Голос включён" : "🔈 Голос";
      if (state.settings.voice) { unlockVoice(); setTimeout(function () { playClip("breath-in"); }, 150); }
      else if (voiceEl) { try { voiceEl.pause(); } catch (x) {} }
      return;
    }
    if (a === "sos-trigger") { ui.sos.trigger = ui.sos.trigger === v ? "" : v; buzz(10); render(); return; }
    if (a === "sos-level") { ui.sos.craving = Number(v); buzz(10); render(); return; }
    if (a === "sos-save") { sosFinish(true); return; }
    if (a === "sos-skiplog") { sosFinish(false); return; }
    /* profile */
    if (a === "pf-gender") { ui.profileForm.gender = v; render(); return; }
    if (a === "pf-type") { ui.profileForm.vapeType = v; render(); return; }
    if (a === "pf-units") { ui.profileForm.units = Math.max(1, Math.min(60, Math.round(ui.profileForm.units) + Number(v))); render(); return; }
    if (a === "pf-ml") { ui.profileForm.ml = v === "unknown" ? "unknown" : Number(v); render(); return; }
    if (a === "pf-price-unknown") { ui.profileForm.priceUnknown = !ui.profileForm.priceUnknown; render(); return; }
    if (a === "pf-save") { saveProfile(); return; }
    /* other */
    if (a === "relapse") { doRelapse(v); return; }
    if (a === "about-tab") { ui.aboutTab = v; render(); return; }
    if (a === "download-ics") { downloadIcs(); return; }
    if (a === "export") { exportData(); return; }
    if (a === "pick-import") { var f = document.getElementById("import-file"); if (f) f.click(); return; }
    if (a === "reset-ask") { ui.resetArmed = true; render(); return; }
    if (a === "reset-cancel") { ui.resetArmed = false; render(); return; }
    if (a === "reset-confirm") {
      state = Store.empty(); ui.resetArmed = false; Store.save(state);
      ui.lastKey = ""; location.hash = "#/today"; render(); return;
    }
  }
  function onField(el) {
    var f = el.dataset.field;
    var v = el.value;
    if (f.indexOf("ob.") === 0) {
      var key = f.slice(3);
      state.draft[key] = v;
      Store.save(state);
      if (key === "price" || key === "currency") {
        var h = document.getElementById("usage-hint");
        if (h) h.innerHTML = usageHint(draftProfile(state.draft));
      }
      if (ui.err) { ui.err = ""; var er = document.getElementById("ob-err"); if (er) er.textContent = ""; }
      return;
    }
    if (f.indexOf("pf.") === 0) { editForm()[f.slice(3)] = v; return; }
    if (f === "sos.note") { ui.sos.note = v; return; }
    if (f.indexOf("rem.") === 0) { if (L.validTime(v)) { state.settings.reminders[f.slice(4)] = v; Store.save(state); } return; }
    if (f === "look") {
      ui.lookIdx = Math.max(0, Math.min(3, Number(v) || 0));
      var host = document.getElementById("look");
      if (host) {
        host.innerHTML = lookHtml();
        var rg = host.querySelector("input[type=range]");
        if (rg && el.type === "range" && document.activeElement !== rg) { try { rg.focus({ preventScroll: true }); } catch (x) {} }
      }
      buzz(8);
    }
  }

  document.addEventListener("click", onClick);
  app.addEventListener("input", function (e) {
    var tg = e.target;
    if (tg && tg.dataset && tg.dataset.field && tg.dataset.field !== "look") onField(tg);
  });
  app.addEventListener("change", function (e) {
    var tg = e.target;
    if (tg && tg.id === "import-file") { importFile(tg.files && tg.files[0]); tg.value = ""; return; }
    if (tg && tg.dataset && tg.dataset.field) onField(tg);
  });
  app.addEventListener("keydown", function (e) {
    if (e.key === "Enter" && e.target && e.target.tagName === "INPUT" && e.target.dataset.field && e.target.dataset.field.indexOf("ob.") === 0) {
      e.preventDefault(); onboardNext();
    }
  });
  window.addEventListener("hashchange", render);
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) { Pr.onHide(); Store.save(state); stopSpeech(); }
    else if (state.profile && !document.querySelector("input:focus, textarea:focus")) { ui.lastKey = ui.lastKey; render(); }
  });
  window.addEventListener("pagehide", function () { Store.save(state); });

  /* init */
  var fresh0 = L.mergeBadges(state.badges, L.earnedBadgeIds(state, Date.now()));
  if (fresh0.join(",") !== (state.badges || []).join(",")) { state.badges = fresh0; }
  Store.save(state);
  setInterval(tick, 1000);
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("./sw.js").catch(function () {});
  if (!location.hash) history.replaceState(null, "", "#/today");
  render();
  setTimeout(prefetchAudio, 4000);
})();
