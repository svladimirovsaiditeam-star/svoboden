/* «Свободен» — раздел «Практики»: коллекция, подарок за урок, проигрыватель практик.
   Подключается из app.js: window.SvobodenPractices(api). Данные — js/practices-data.js. */
window.SvobodenPractices = function (api) {
  var DATA = (window.PRACTICES && window.PRACTICES.practices) || [];
  var N = DATA.length;
  var XP = 15;
  var ui = { id: 0, phase: "intro", from: "#/today", colFrom: "#/path", run: null, warmed: {} };
  var TABS = ["today", "path", "progress", "more"];

  function S() { return api.state(); }
  function esc(s) { return api.esc(s); }
  function t(s) { return api.esc(api.tpl(s)); }
  function meta(id) { return DATA[id - 1] || null; }
  function rec() {
    var st = S();
    if (!st.practices) st.practices = { done: {}, seen: [] };
    return st.practices;
  }
  function unlocked(id) { return !!meta(id) && (api.freeMode() || api.lessonDone(id)); }
  function unlockedCount() { var n = 0; for (var i = 1; i <= N; i++) if (unlocked(i)) n++; return n; }
  function doneDistinct() { return Object.keys(rec().done).filter(function (k) { return rec().done[k] && rec().done[k].count > 0; }).length; }
  function doneTotal() { var n = 0; Object.keys(rec().done).forEach(function (k) { n += (rec().done[k].count || 0); }); return n; }
  function isNew(id) { return unlocked(id) && rec().seen.indexOf(id) === -1 && !(rec().done[String(id)]); }
  function markSeen(id) { var r = rec(); if (r.seen.indexOf(id) === -1) { r.seen.push(id); api.save(); } }
  function doneToday(id) { var d = rec().done[String(id)]; return !!(d && d.last === api.todayIso()); }
  function track(id) {
    var m = meta(id);
    if (!m) return null;
    var a = m.audio || {};
    return api.isFemale() ? (a.f || a.n || a.m) : (a.m || a.n || a.f);
  }
  function minutes(id) { var tr = track(id); var n = tr ? Math.max(1, Math.round(tr.dur / 60)) : 2; return n + " " + api.plural(n, "минута", "минуты", "минут"); }
  function warm(id) {
    var tr = track(id);
    if (!tr || ui.warmed[tr.src] || !("fetch" in window)) return;
    if (!(navigator.serviceWorker && navigator.serviceWorker.controller)) return;
    ui.warmed[tr.src] = 1;
    setTimeout(function () { fetch(tr.src).catch(function () { ui.warmed[tr.src] = 0; }); }, 1500);
  }
  function dayPick() {
    if (api.freeMode()) {
      var d = Math.floor(api.elapsed() / 86400000);
      return (d % N) + 1;
    }
    var top = 0;
    for (var i = 1; i <= N; i++) if (unlocked(i)) top = i;
    return top || null;
  }

  /* ---------- small pieces for other screens ---------- */
  function teaserHtml(lessonId) {
    var m = meta(lessonId);
    if (!m || unlocked(lessonId)) return "";
    return '<div class="pr-teaser"><span class="gift-ic">🎁</span><span>Пройди урок ' + lessonId + " → откроется <b>" + esc(m.name) + "</b></span></div>";
  }
  function homeCardHtml() {
    var id = dayPick();
    if (!id || !unlocked(id)) return "";
    var m = meta(id);
    var done = doneToday(id);
    return '<a class="card pr-day rise press" href="#/practice/' + id + '">' +
      '<span class="pr-ic breathe">' + m.icon + "</span>" +
      '<span class="pr-day-txt"><span class="kicker">Практика дня</span><b>' + esc(m.name) + "</b>" +
      '<span class="meta' + (done ? " ok" : "") + '">' + (done ? "✓ Сегодня пройдена" : "⏱ " + esc(minutes(id))) + "</span></span>" +
      '<span class="pr-go">' + api.ICONS.play + "</span></a>";
  }
  function progressCardHtml() {
    var icons = DATA.map(function (m) { return '<i class="' + (unlocked(m.id) ? "on" : "") + '">' + (unlocked(m.id) ? m.icon : "🔒") + "</i>"; }).join("");
    var dd = doneDistinct(), tot = doneTotal();
    return '<a class="card pr-prog rise press" href="#/practices"><div class="row between"><div class="h3">Практики</div><span class="chev">›</span></div>' +
      '<div class="pr-row">' + icons + "</div>" +
      '<div class="meta">Пройдено ' + dd + " из " + N + (tot > dd ? " · всего " + tot + " " + api.plural(tot, "раз", "раза", "раз") : "") + "</div></a>";
  }

  /* ---------- gift (after a lesson) ---------- */
  function giftHtml(lessonId, laterHref) {
    var m = meta(lessonId);
    if (!m) return "";
    markSeen(lessonId);
    warm(lessonId);
    var sparks = "";
    for (var i = 0; i < 12; i++) sparks += '<i style="--a:' + (i * 30) + "deg;--d:" + (70 + (i % 3) * 22) + 'px"></i>';
    return '<div class="screen flow gift-screen">' +
      '<div class="gift-stage" aria-hidden="true"><div class="gift-rays"></div><div class="gift-sparks">' + sparks + "</div>" +
      '<div class="gift-prize">' + m.icon + "</div>" +
      '<div class="gift-box"><div class="gift-lid"><span class="bow"></span></div><div class="gift-body"></div></div>' +
      '<div class="gift-mascot">' + api.mascot("joy", 96, "") + "</div></div>" +
      '<div class="gift-text"><span class="kicker">Подарок за урок ' + lessonId + "</span>" +
      '<h1 class="h1">Новая практика открыта!</h1>' +
      '<div class="gift-card"><span class="pr-ic">' + m.icon + '</span><span><b>' + esc(m.name) + '</b><span class="meta">' + esc(minutes(lessonId)) + " · " + esc(m.sub) + "</span></span></div></div>" +
      '<div class="grow"></div><div class="btns gift-btns"><a class="btn party" href="#/practice/' + lessonId + '">Попробовать сейчас</a>' +
      '<a class="link muted center" href="' + esc(laterHref) + '">Позже</a></div></div>';
  }
  function giftMounted() {
    function here() { return !!document.querySelector(".gift-screen"); }
    if (api.reduceMotion) { api.celebrate(null, true); return; }
    setTimeout(function () { if (here()) api.buzz([20, 40, 20, 40, 20]); }, 700);
    setTimeout(function () { if (here()) { api.celebrate(null, true); api.buzz([40, 60, 80]); } }, 1750);
  }

  /* ---------- collection ---------- */
  function collectionHtml() {
    var open = unlockedCount();
    var nextLocked = 0;
    for (var i = 1; i <= N; i++) if (!unlocked(i)) { nextLocked = i; break; }
    var seg = "";
    for (var k = 1; k <= N; k++) seg += '<i class="' + (unlocked(k) ? "on" : "") + '" style="--k:' + k + '"></i>';
    var cards = DATA.map(function (m) {
      if (unlocked(m.id)) {
        warm(m.id);
        var d = rec().done[String(m.id)];
        return '<a class="pr-card open press" href="#/practice/' + m.id + '">' +
          (isNew(m.id) ? '<span class="pr-new">Новое</span>' : "") +
          '<span class="pr-ic">' + m.icon + "</span><b>" + esc(m.name) + '</b><span class="meta">' + esc(minutes(m.id)) + "</span>" +
          (d && d.count ? '<span class="pr-done">✓ ' + d.count + "</span>" : "") + "</a>";
      }
      return '<button type="button" class="pr-card locked' + (m.id === nextLocked ? " next" : "") + '" data-action="locked" data-value="Откроется после урока ' + m.id + '">' +
        '<span class="pr-ic"><span class="sil">' + m.icon + '</span><span class="lock">🔒</span></span><b>' + esc(m.name) + '</b><span class="meta">Откроется после урока ' + m.id + "</span></button>";
    }).join("");
    return '<div class="screen"><div class="topbar"><a class="icon-btn" href="' + esc(ui.colFrom) + '" aria-label="Назад">' + api.ICONS.back + '</a><span class="title"></span><span style="width:44px"></span></div>' +
      '<h1 class="h1 rise" style="margin-top:10px">Практики</h1>' +
      '<div class="card pr-count rise"><div class="row between"><b class="h3">Открыто ' + open + " из " + N + '</b><span class="gift-ic">🎁</span></div><div class="pr-seg">' + seg + "</div>" +
      (nextLocked && !api.freeMode() ? '<div class="meta" style="margin-top:10px">Следующая — после урока ' + nextLocked + "</div>" : "") + "</div>" +
      '<div class="pr-grid rise">' + cards + "</div></div>" + api.tabbar("path");
  }

  /* ---------- practice screen ---------- */
  function practiceHtml(id) {
    var m = meta(id);
    if (!m) return null;
    if (!unlocked(id)) { setTimeout(function () { api.toast("🔒 Откроется после урока " + id); }, 50); return null; }
    if (ui.id !== id) { stop(); ui.id = id; ui.phase = "intro"; ui.result = null; }
    markSeen(id);
    if (ui.phase === "intro") return introHtml(m);
    if (ui.phase === "run") return runHtml(m);
    return doneHtml(m);
  }
  function topbar(m, run) {
    return '<div class="topbar"><a class="icon-btn" href="' + esc(ui.from || "#/practices") + '" data-action="pr-close" aria-label="Закрыть">' + api.ICONS.close + '</a><span class="title">' + (run ? esc(m.name) : "") + '</span><span style="width:44px"></span></div>';
  }
  function introHtml(m) {
    return '<div class="screen flow pr-screen anim-' + m.anim + '">' + topbar(m) +
      '<div class="pr-intro"><div class="pr-hero rise"><span class="pr-ic big breathe">' + m.icon + "</span></div>" +
      '<span class="kicker rise">Практика ' + m.id + "</span>" +
      '<h1 class="h1 rise">' + esc(m.name) + "</h1>" +
      '<p class="sub rise">' + esc(m.sub) + "</p>" +
      '<div class="pr-meta rise"><span>⏱ ' + esc(minutes(m.id)) + "</span><span>🎧 С голосом</span></div>" +
      (m.safety ? '<p class="pr-safety rise">⚕️ ' + esc(m.safety) + "</p>" : "") + "</div>" +
      '<div class="grow"></div><div class="btns"><button class="btn rise" data-action="pr-start">' + api.ICONS.play + "Начать</button></div></div>";
  }

  var PHASE_WORD = {
    breath: { "in": "Вдох", hold: "Пауза", out: "Выдох", rest: "Пауза" },
    square: { "in": "Вдох", hold: "Задержка", out: "Выдох", rest: "Пауза" },
    lips: { "in": "Носом", out: "Губами" },
    belly: { "in": "Живот вверх", out: "Живот вниз" }
  };

  function stageHtml(m) {
    if (m.anim === "breath") {
      return '<div class="pr-stage"><div class="pr-orbwrap"><div class="pr-halo"></div><div class="pr-orb" data-orb></div><div class="pr-lbl"><b data-word></b><span data-count></span></div></div></div>';
    }
    if (m.anim === "square") {
      return '<div class="pr-stage"><div class="pr-square"><svg viewBox="0 0 240 240"><rect x="20" y="20" width="200" height="200" rx="18" class="sq-track"/>' +
        '<path d="M20 220 L20 20 L220 20 L220 220 Z" class="sq-trail" data-trail pathLength="400"/>' +
        '</svg>' +
        '<i class="sq-dot" data-dot></i><div class="pr-lbl dark"><b data-word></b><span data-count></span></div></div></div>';
    }
    if (m.anim === "lungs") {
      return '<div class="pr-stage"><div class="pr-lips" data-mode="lips"><div class="pr-orbwrap sm"><div class="pr-halo"></div><div class="pr-orb" data-orb></div><div class="pr-lbl"><b data-word></b><span data-count></span></div></div>' +
        '<svg class="candle" viewBox="0 0 80 120"><g class="flame" data-flame><path d="M40 8 C52 26 54 40 40 52 C26 40 28 26 40 8Z" fill="#FFB547"/><path d="M40 24 C46 34 46 42 40 48 C34 42 34 34 40 24Z" fill="#FFE08A"/></g>' +
        '<rect x="30" y="54" width="20" height="58" rx="5" fill="#EBE3FA" stroke="#DDD2F0" stroke-width="3"/></svg>' +
        '<div class="air" data-air><i></i><i></i><i></i></div></div>' +
        '<div class="pr-belly" data-mode="belly"><svg viewBox="0 0 200 240"><circle cx="100" cy="34" r="24" fill="#fff" stroke="#DDD2F0" stroke-width="4"/>' +
        '<path d="M50 96 Q100 62 150 96 L158 214 Q100 228 42 214 Z" fill="#EBE3FA" stroke="#DDD2F0" stroke-width="4"/>' +
        '<ellipse cx="100" cy="168" rx="42" ry="32" fill="#D9CCF6" class="bl" data-belly/></svg>' +
        '<span class="hand" data-hand>✋</span><div class="pr-lbl dark low"><b data-word></b><span data-count></span></div></div></div>';
    }
    if (m.anim === "body") {
      return '<div class="pr-stage"><svg class="pr-body" viewBox="0 0 200 300">' +
        '<defs><radialGradient id="bglow"><stop offset="0" stop-color="#FFD27A"/><stop offset="1" stop-color="#F58FB0"/></radialGradient></defs>' +
        '<circle class="bp" data-part="head" cx="100" cy="38" r="26"/>' +
        '<path class="bp" data-part="shoulders" d="M88 62 h24 v12 q26 2 36 16 l2 10 H50 l2 -10 q10 -14 36 -16z"/>' +
        '<rect class="bp" data-part="arms" x="34" y="102" width="18" height="96" rx="9"/><rect class="bp" data-part="arms" x="148" y="102" width="18" height="96" rx="9"/>' +
        '<rect class="bp" data-part="chest" x="56" y="102" width="88" height="46" rx="10"/>' +
        '<rect class="bp" data-part="belly" x="58" y="150" width="84" height="42" rx="12"/>' +
        '<rect class="bp" data-part="legs" x="62" y="194" width="34" height="80" rx="14"/><rect class="bp" data-part="legs" x="104" y="194" width="34" height="80" rx="14"/>' +
        '<ellipse class="bp" data-part="feet" cx="76" cy="284" rx="20" ry="9"/><ellipse class="bp" data-part="feet" cx="124" cy="284" rx="20" ry="9"/></svg></div>';
    }
    if (m.anim === "ground") {
      return '<div class="pr-stage"><div class="pr-ground"><div class="g-emoji" data-gemoji></div><div class="g-taps" data-taps></div><div class="g-hint" data-ghint></div></div></div>';
    }
    if (m.anim === "stretch") {
      return '<div class="pr-stage"><div class="pr-stretch"><svg class="fig" viewBox="0 0 200 230" data-fig>' +
        '<g class="sh"><line class="arm l" x1="62" y1="96" x2="48" y2="170"/><line class="arm r" x1="138" y1="96" x2="152" y2="170"/>' +
        '<path class="torso" d="M62 92 Q100 82 138 92 L132 200 H68 Z"/></g>' +
        '<g class="head"><rect x="92" y="64" width="16" height="20" rx="6" class="neck"/><circle cx="100" cy="46" r="26" class="face"/>' +
        '<circle cx="91" cy="44" r="3"/><circle cx="109" cy="44" r="3"/><path d="M92 56 q8 6 16 0" class="smile"/></g></svg>' +
        '<div class="mv-timer" data-mvt><svg viewBox="0 0 60 60"><circle cx="30" cy="30" r="26" class="tr"/><circle cx="30" cy="30" r="26" class="br" data-mvbar pathLength="100"/></svg><b data-mvsec></b></div></div></div>';
    }
    if (m.anim === "dawn") {
      return '<div class="pr-stage dawn-stage"><div class="cl c1"></div><div class="cl c2"></div></div>';
    }
    return '<div class="pr-stage"></div>';
  }
  function runHtml(m) {
    var r = ui.run;
    var dawn = m.anim === "dawn";
    return '<div class="screen flow pr-screen pr-run anim-' + m.anim + (dawn ? " dawn-bg" : "") + '" data-pr-run>' + (dawn ? '<div class="dawn-sky" data-sky></div><div class="stars"></div><div class="dawn-sun" data-sun></div>' : "") +
      topbar(m, true) + stageHtml(m) +
      '<p class="pr-say" data-say></p>' +
      '<div class="grow"></div>' +
      '<div class="pr-bar"><i data-bar></i></div><div class="pr-time"><span data-tnow>0:00</span><span>' + fmt(r ? r.total : 0) + "</span></div>" +
      '<div class="pr-ctrl"><span style="width:52px"></span><button class="pr-play press" data-action="pr-toggle" aria-label="Пауза" data-play>' + pauseIcon() + '</button>' +
      '<button class="pr-skip press" data-action="pr-skip" aria-label="Дальше">' + SKIP + "</button></div>" +
      (m.safety ? '<p class="pr-safety small">' + esc(m.safety) + "</p>" : "") + "</div>";
  }
  var SKIP = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M5 6.5v11l8-5.5zM13 6.5v11l8-5.5z"/></svg>';
  function pauseIcon() { return '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4.2" height="14" rx="1.5"/><rect x="13.8" y="5" width="4.2" height="14" rx="1.5"/></svg>'; }
  function fmt(s) { s = Math.max(0, Math.round(s || 0)); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); }

  function doneHtml(m) {
    var r = ui.result || {};
    var lines = ["Возвращайся к ней в любой момент", "Ты {нашёл|нашла} время для себя", "Спокойствие — это навык. Он растёт"];
    return '<div class="screen flow"><div class="celebrate">' + api.mascot("joy", 180, "bounce") +
      '<h1 class="h1">Практика пройдена</h1><p class="sub" style="font-size:18px">' + t(lines[(m.id + doneTotal()) % lines.length]) + "</p>" +
      (r.xp ? '<div class="xp-pill">+' + XP + " XP</div>" : "") +
      (r.badges || []).map(function (b) { return '<div class="badge-pop"><span class="bi">' + b.icon + "</span>Значок «" + t(b.name) + "»</div>"; }).join("") + "</div>" +
      '<div class="btns"><a class="btn" href="' + esc(ui.from) + '">Готово</a>' +
      (ui.from !== "#/practices" ? '<a class="link center" href="#/practices">Все практики</a>' : "") + "</div></div>";
  }

  /* ---------- engine ---------- */
  var SILENT = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=";
  function start() {
    var m = meta(ui.id), tr = track(ui.id);
    if (!m || !tr) return;
    stop();
    var r = ui.run = { segs: tr.segs, total: tr.dur, base: 0, t0: performance.now(), playing: true, audio: null, url: null, useAudio: false, loading: true,
      taps: {}, waiting: false, last: -1, lastShow: "", raf: 0, done: false };
    var a = null;
    if (typeof window.Audio === "function") {
      try {
        /* unlock the element inside the tap (iOS), then load the whole MP3 as a blob: seeking always works, offline too */
        a = new Audio(); a.preload = "auto"; a.src = SILENT;
        var p0 = a.play(); if (p0 && p0.catch) p0.catch(function () {});
        r.audio = a;
        a.addEventListener("ended", function () { if (ui.run === r && r.useAudio && !r.waiting) finish(); });
      } catch (e) { a = null; }
    }
    function noAudio(msg) {
      if (ui.run !== r || !r.loading) return;
      r.loading = false; r.t0 = performance.now();
      if (msg) api.toast(msg);
    }
    if (a && "fetch" in window) {
      fetch(tr.src).then(function (res) { if (!res.ok) throw new Error("http " + res.status); return res.blob(); }).then(function (blob) {
        if (ui.run !== r) return;
        r.url = URL.createObjectURL(blob);
        a.src = r.url;
        var at = now(r);
        var join = function () {
          if (ui.run !== r) return;
          try { a.currentTime = at; } catch (e) {}
          var go = function () { if (ui.run !== r) return; r.useAudio = true; r.loading = false; };
          if (r.playing && !r.waiting) {
            var p = a.play();
            if (p && p.then) p.then(go).catch(function () { noAudio("Звук недоступен — продолжаем без него"); });
            else go();
          } else { r.useAudio = true; r.loading = false; r.base = at; }
        };
        if (a.readyState >= 1) join(); else a.addEventListener("loadedmetadata", join, { once: true });
      }).catch(function () { noAudio("Звук не загрузился — продолжаем без него"); });
      setTimeout(function () { noAudio(null); }, 5000);
    } else {
      r.loading = false;
    }
    ui.phase = "run";
    api.go();
  }
  function fallback(r, msg) {
    if (!r.useAudio) return;
    var cur = r.audio ? (r.audio.currentTime || 0) : 0;
    r.useAudio = false;
    try { r.audio.pause(); } catch (e) {}
    r.base = cur; r.t0 = performance.now();
    if (msg) api.toast(msg);
  }
  function now(r) {
    if (r.useAudio && r.audio) return r.audio.currentTime || 0;
    if (r.loading) return r.base;
    return r.playing ? r.base + (performance.now() - r.t0) / 1000 : r.base;
  }
  function seek(r, sec) {
    sec = Math.max(0, Math.min(r.total, sec));
    if (r.useAudio && r.audio) { try { r.audio.currentTime = sec; } catch (e) {} }
    r.base = sec; r.t0 = performance.now();
  }
  function setPlaying(r, on) {
    if (r.playing === on) return;
    r.base = now(r); r.t0 = performance.now();
    r.playing = on;
    if (r.loading) { updatePlayBtn(on); return; }
    if (r.useAudio && r.audio) {
      if (on) { var p = r.audio.play(); if (p && p.catch) p.catch(function () { fallback(r, null); }); }
      else r.audio.pause();
    }
    updatePlayBtn(on);
  }
  function updatePlayBtn(on) {
    var b = document.querySelector("[data-play]");
    if (b) { b.innerHTML = on ? pauseIcon() : api.ICONS.play; b.setAttribute("aria-label", on ? "Пауза" : "Продолжить"); b.classList.toggle("paused", !on); }
  }
  function stop() {
    var r = ui.run;
    if (!r) return;
    cancelAnimationFrame(r.raf);
    if (r.audio) { try { r.audio.pause(); r.audio.removeAttribute("src"); r.audio.load(); } catch (e) {} }
    if (r.url) { try { URL.revokeObjectURL(r.url); } catch (e) {} }
    ui.run = null;
  }
  function segAt(r, sec) {
    for (var i = 0; i < r.segs.length; i++) if (sec < r.segs[i][1]) return i;
    return r.segs.length - 1;
  }
  function skip() {
    var r = ui.run;
    if (!r) return;
    var i = segAt(r, now(r));
    var m = meta(ui.id);
    /* jump to the next segment with new content (skip a whole breathing block) */
    var j = i + 1;
    if (m.segs[i] && m.segs[i].kind === "breath") { while (j < m.segs.length && m.segs[j].kind === "breath") j++; }
    r.waiting = false;
    if (j >= r.segs.length) { finish(); return; }
    seek(r, r.segs[j][0]);
    if (!r.playing) setPlaying(r, true);
    api.buzz(10);
  }
  function finish() {
    var r = ui.run;
    if (!r || r.done) return;
    r.done = true;
    stop();
    var st = S(), id = ui.id, key = String(id), today = api.todayIso();
    var d = rec().done[key] || { count: 0, last: null, firstAt: new Date().toISOString() };
    d.count++; d.last = today;
    rec().done[key] = d;
    var got = api.grant("practice:" + id + ":" + today, XP);
    var fresh = api.persist();
    ui.result = { xp: got, badges: fresh.map(api.badgeById).filter(Boolean) };
    ui.phase = "done";
    api.go("fwd");
    api.celebrate(got ? "Практика пройдена! +" + XP + " XP" : null, true);
    void st;
  }
  function mounted() {
    var r = ui.run;
    if (ui.phase !== "run" || !r) return;
    cancelAnimationFrame(r.raf);
    r.last = -1; r.lastShow = "";
    var root = document.querySelector("[data-pr-run]");
    if (!root) return;
    var el = {
      say: root.querySelector("[data-say]"), bar: root.querySelector("[data-bar]"), tnow: root.querySelector("[data-tnow]"),
      orb: root.querySelector("[data-orb]"), word: root.querySelectorAll("[data-word]"), count: root.querySelectorAll("[data-count]"),
      dot: root.querySelector("[data-dot]"), trail: root.querySelector("[data-trail]"), flame: root.querySelector("[data-flame]"), air: root.querySelector("[data-air]"),
      belly: root.querySelector("[data-belly]"), hand: root.querySelector("[data-hand]"), modes: root.querySelectorAll("[data-mode]"),
      parts: root.querySelectorAll("[data-part]"), gemoji: root.querySelector("[data-gemoji]"), taps: root.querySelector("[data-taps]"), ghint: root.querySelector("[data-ghint]"),
      fig: root.querySelector("[data-fig]"), mvbar: root.querySelector("[data-mvbar]"), mvsec: root.querySelector("[data-mvsec]"), mvt: root.querySelector("[data-mvt]"),
      sun: root.querySelector("[data-sun]"), sky: root.querySelector("[data-sky]"), root: root
    };
    if (!r.playing) { var b = root.querySelector("[data-play]"); if (b) { b.innerHTML = api.ICONS.play; b.classList.add("paused"); } }
    function frame() {
      if (ui.run !== r || !document.body.contains(root)) return;
      draw(r, el);
      r.raf = requestAnimationFrame(frame);
    }
    frame();
  }
  function ease(k) { return (1 - Math.cos(Math.PI * Math.max(0, Math.min(1, k)))) / 2; }
  function setText(nodes, v) { Array.prototype.forEach.call(nodes || [], function (n) { if (n.textContent !== v) n.textContent = v; }); }

  function draw(r, el) {
    var m = meta(ui.id);
    var sec = now(r);
    if (sec >= r.total - 0.05 && !r.waiting) { finish(); return; }
    var i = segAt(r, sec);
    var sg = m.segs[i], tm = r.segs[i];
    var segDur = tm[1] - tm[0], k = (sec - tm[0]) / segDur, left = Math.ceil(tm[1] - sec - 0.01);

    /* tap gate */
    if (sg.kind === "tap") {
      var have = r.taps[i] || 0;
      if (have < sg.tap && sec >= tm[1] - 0.2 && !r.waiting) {
        r.waiting = true; setPlaying(r, false); seek(r, tm[1] - 0.2);
        if (el.ghint) { el.ghint.textContent = "Отметь, когда найдёшь"; el.ghint.classList.add("on"); }
      }
      if (have >= sg.tap && sec >= tm[2] + 0.6 && i + 1 < r.segs.length) { seek(r, r.segs[i + 1][0]); return; }
    }

    /* text */
    var show = sg.show;
    if (sg.reason) { var rs = S().profile && S().profile.reason; show = rs ? "«" + rs + "»" : "Твоя причина"; }
    if (show && show !== r.lastShow) {
      r.lastShow = show;
      el.say.textContent = api.tpl(show);
      el.say.classList.remove("swap"); void el.say.offsetWidth; el.say.classList.add("swap");
    }
    el.bar.style.width = Math.min(100, sec / r.total * 100) + "%";
    var tn = r.loading ? "…" : fmt(sec); if (el.tnow.textContent !== tn) el.tnow.textContent = tn;
    var changed = i !== r.last;
    r.last = i;

    var mode = sg.mode || "";
    if (el.modes.length && changed) Array.prototype.forEach.call(el.modes, function (n) { n.classList.toggle("on", n.dataset.mode === (mode || "lips")); });
    if (sg.kind === "breath") {
      var words = PHASE_WORD[mode || m.anim] || PHASE_WORD.breath;
      setText(el.word, words[sg.phase] || "");
      setText(el.count, String(Math.max(1, left)));
      if (changed && sg.phase) api.buzz(sg.phase === "hold" || sg.phase === "rest" ? 12 : 25);
    } else if (changed) {
      setText(el.word, ""); setText(el.count, "");
    }
    var scale = 0.55;
    if (sg.kind === "breath") {
      if (sg.phase === "in") scale = 0.45 + 0.55 * ease(k);
      else if (sg.phase === "out") scale = 1 - 0.55 * ease(k);
      else if (sg.phase === "hold") scale = 1;
      else scale = 0.45;
    } else {
      scale = 0.55 + 0.05 * Math.sin(sec * 1.3);
    }
    if (el.orb) el.orb.style.transform = "scale(" + scale.toFixed(3) + ")";
    if (el.dot && el.trail) {
      /* square: up the left, across the top, down the right, back along the bottom */
      var side = { "in": 0, hold: 1, out: 2, rest: 3 }[sg.phase];
      var pos = sg.kind === "breath" ? (side + ease(k)) / 4 : 0;
      var x, y, s4 = pos * 4, f = s4 - Math.floor(s4), sd = Math.floor(s4) % 4;
      if (sd === 0) { x = 0; y = 1 - f; } else if (sd === 1) { x = f; y = 0; } else if (sd === 2) { x = 1; y = f; } else { x = 1 - f; y = 1; }
      el.dot.style.left = (20 + x * 200) / 240 * 100 + "%"; el.dot.style.top = (20 + y * 200) / 240 * 100 + "%";
      el.trail.style.strokeDashoffset = String(400 - pos * 400);
      el.trail.style.strokeDasharray = "400";
    }
    if (el.flame) {
      var blow = sg.kind === "breath" && sg.phase === "out" ? Math.sin(Math.PI * Math.min(1, k * 1.2)) : 0;
      el.flame.style.transform = "rotate(" + (blow * 28).toFixed(1) + "deg) scaleY(" + (1 - blow * 0.25).toFixed(3) + ")";
      if (el.air) el.air.classList.toggle("on", blow > 0.05);
    }
    if (el.belly) {
      var bs = sg.kind === "breath" ? (sg.phase === "in" ? ease(k) : sg.phase === "out" ? 1 - ease(k) : 0) : 0;
      el.belly.style.transform = "scale(" + (1 + bs * 0.18).toFixed(3) + ")";
      if (el.hand) el.hand.style.transform = "translate(-50%," + (-bs * 16).toFixed(1) + "px)";
    }
    if (el.parts.length && changed) {
      var order = ["head", "shoulders", "arms", "chest", "belly", "legs", "feet"];
      var cur = sg.part || "none", ci = order.indexOf(cur);
      Array.prototype.forEach.call(el.parts, function (p) {
        var pi = order.indexOf(p.dataset.part);
        p.classList.toggle("on", cur === "all" || p.dataset.part === cur);
        p.classList.toggle("lit", cur !== "all" && ci > -1 && pi > -1 && pi < ci);
      });
    }
    if (el.taps && changed) {
      var n = sg.kind === "tap" ? sg.tap : 0, h = "";
      for (var q = 0; q < n; q++) h += '<button type="button" class="g-tap' + (q < (r.taps[i] || 0) ? " on" : "") + '" data-action="pr-tap" data-value="' + i + '" aria-label="Отметить">' + (q < (r.taps[i] || 0) ? "✓" : q + 1) + "</button>";
      el.taps.innerHTML = h;
      el.gemoji.textContent = sg.e || "";
      el.gemoji.classList.remove("pop"); void el.gemoji.offsetWidth; el.gemoji.classList.add("pop");
      el.ghint.textContent = ""; el.ghint.classList.remove("on");
    }
    if (el.fig) {
      if (changed) el.fig.setAttribute("class", "fig mv-" + (sg.move || "idle"));
      var isMove = sg.kind === "move";
      el.mvt.classList.toggle("on", isMove);
      if (isMove) {
        el.mvbar.style.strokeDashoffset = String((k * 100).toFixed(1));
        var ls = String(Math.max(0, left)); if (el.mvsec.textContent !== ls) el.mvsec.textContent = ls;
      }
    }
    if (el.sky) {
      var p = Math.min(1, sec / r.total);
      el.sky.style.opacity = String(1 - p);
      el.root.classList.toggle("light", p > 0.5);
      if (el.sun) el.sun.style.transform = "translate(-50%," + ((1 - p) * 560).toFixed(1) + "px)";
    }
  }
  function tap(i) {
    var r = ui.run;
    if (!r) return;
    var m = meta(ui.id), sg = m.segs[i];
    if (!sg || sg.kind !== "tap") return;
    var have = r.taps[i] || 0;
    if (have >= sg.tap) return;
    r.taps[i] = have + 1;
    api.buzz(15);
    var btns = document.querySelectorAll('.g-tap');
    var b = btns[have];
    if (b) { b.classList.add("on"); b.textContent = "✓"; }
    if (r.taps[i] >= sg.tap) {
      var hint = document.querySelector("[data-ghint]");
      if (hint) { hint.textContent = "Отлично ✨"; hint.classList.add("on"); }
      if (r.waiting) {
        r.waiting = false;
        setTimeout(function () { if (ui.run === r && i + 1 < r.segs.length) { seek(r, r.segs[i + 1][0]); setPlaying(r, true); } }, 600);
      }
    }
  }

  /* ---------- events ---------- */
  function onAction(a, v, el) {
    if (a === "pr-start") { start(); return true; }
    if (a === "pr-toggle") { if (ui.run) { if (ui.run.waiting) return true; setPlaying(ui.run, !ui.run.playing); api.buzz(10); } return true; }
    if (a === "pr-skip") { skip(); return true; }
    if (a === "pr-tap") { tap(Number(v)); return true; }
    if (a === "pr-close") { stop(); ui.phase = "intro"; return false; }
    return false;
  }
  function leave() { stop(); ui.phase = "intro"; ui.id = 0; }
  function enter(name, last) {
    if (name === "practices" && last !== "practice" && last !== "practices") ui.colFrom = TABS.indexOf(last) >= 0 ? "#/" + last : "#/path";
    if (name === "practice" && last !== "practice") ui.from = last === "practices" ? "#/practices" : TABS.indexOf(last) >= 0 ? "#/" + last : "#/today";
  }
  function onHide() { if (ui.run && ui.run.playing && !ui.run.useAudio) setPlaying(ui.run, false); }

  /* diagnostics for tests */
  window.__svPractice = function () { var r = ui.run; return r ? { useAudio: r.useAudio, loading: r.loading, t: now(r), playing: r.playing } : null; };

  return {
    count: N, meta: meta, unlocked: unlocked, unlockedCount: unlockedCount, isNew: isNew, doneDistinct: doneDistinct, doneTotal: doneTotal,
    minutes: minutes, teaserHtml: teaserHtml, homeCardHtml: homeCardHtml, progressCardHtml: progressCardHtml,
    giftHtml: giftHtml, giftMounted: giftMounted, collectionHtml: collectionHtml, practiceHtml: practiceHtml,
    mounted: mounted, onAction: onAction, leave: leave, enter: enter, onHide: onHide, warm: warm
  };
};
