/* Rules: dates, money (per month), levels, badges, calendar files. No DOM. */
(function () {
  var CURRENCIES = {
    BYN: { id: "BYN", label: "BYN", symbol: "Br", position: "after" },
    RUB: { id: "RUB", label: "₽ RUB", symbol: "₽", position: "after" },
    UAH: { id: "UAH", label: "₴ UAH", symbol: "₴", position: "after" },
    KZT: { id: "KZT", label: "₸ KZT", symbol: "₸", position: "after" },
    PLN: { id: "PLN", label: "zł PLN", symbol: "zł", position: "after" },
    EUR: { id: "EUR", label: "€ EUR", symbol: "€", position: "before" },
    USD: { id: "USD", label: "$ USD", symbol: "$", position: "before" }
  };

  var TRIGGERS = [
    { id: "wake", label: "Сразу после пробуждения", icon: "🌅" },
    { id: "coffee", label: "С кофе", icon: "☕" },
    { id: "after_meal", label: "После еды", icon: "🍽️" },
    { id: "stress", label: "Когда нервничаю", icon: "😬" },
    { id: "boredom", label: "Когда скучно", icon: "🥱" },
    { id: "work", label: "За работой", icon: "💻" },
    { id: "driving", label: "За рулём", icon: "🚗" },
    { id: "company", label: "С друзьями", icon: "🧑‍🤝‍🧑" },
    { id: "alcohol", label: "Когда выпиваю", icon: "🍷" },
    { id: "before_sleep", label: "Перед сном", icon: "🌙" }
  ];

  var VAPE_TYPES = [
    { id: "pod", label: "Под с жидкостью", icon: "💧", unit: ["флакон", "флакона", "флаконов"], ask: "Сколько флаконов жидкости в месяц?", mlAsk: "Сколько мл во флаконе?" },
    { id: "cart", label: "Под с картриджами", icon: "🔋", unit: ["картридж", "картриджа", "картриджей"], ask: "Сколько картриджей в месяц?", mlAsk: "Сколько мл в картридже?" },
    { id: "disposable", label: "Одноразки", icon: "🧃", unit: ["одноразка", "одноразки", "одноразок"], ask: "Сколько одноразок в месяц?", mlAsk: "Сколько мл в одноразке?" }
  ];

  var YEARS = [
    { id: "lt1", label: "До года", years: 0.5 },
    { id: "1-3", label: "1–3 года", years: 2 },
    { id: "3-5", label: "3–5 лет", years: 4 },
    { id: "5+", label: "Больше 5 лет", years: 6 }
  ];

  var UNIT_RANGES = [
    { id: "1-2", label: "1–2", value: 2 },
    { id: "3-5", label: "3–5", value: 4 },
    { id: "6-10", label: "6–10", value: 8 },
    { id: "10+", label: "Больше 10", value: 12 }
  ];

  var ML_OPTIONS = [2, 10, 30, 60];
  var MONTH_DAYS = 30.44;
  var HOUR = 3600000;
  var DAY = 86400000;

  var BADGES = [
    { id: "lesson-1", icon: "🌱", name: "Первый урок", desc: "Путь начат",
      when: function (s) { return lessonDone(s, 1); } },
    { id: "lessons-all", icon: "📚", name: "Все 7 уроков", desc: "Подготовка пройдена",
      when: function (s) { for (var i = 1; i <= 7; i++) { if (!lessonDone(s, i)) return false; } return true; } },
    { id: "practice-1", icon: "🧘", name: "Первая практика", desc: "Практика пройдена",
      when: function (s) { return practicesDone(s) >= 1; } },
    { id: "practices-all", icon: "🎁", name: "Все практики", desc: "7 из 7 пройдено",
      when: function (s) { return practicesDone(s) >= 7; } },
    { id: "ritual", icon: "🕊️", name: "Первый день", desc: "Ритуал пройден",
      when: function (s) { return !!(s.ritual && s.ritual.quitAt); } },
    { id: "sos1", icon: "🌊", name: "{Пережил|Пережила} первую волну", desc: "SOS пройден",
      when: function (s) { return (s.sos || []).length >= 1; } },
    { id: "h24", icon: "⏰", name: "24 часа", desc: "Сутки свободы",
      when: function (s, now) { return quitElapsed(s, now) >= 24 * HOUR; } },
    { id: "d3", icon: "🌤️", name: "3 дня", desc: "Никотин почти ушёл",
      when: function (s, now) { return quitElapsed(s, now) >= 72 * HOUR; } },
    { id: "w1", icon: "⭐", name: "Неделя", desc: "7 дней свободы",
      when: function (s, now) { return quitElapsed(s, now) >= 7 * DAY; } },
    { id: "w3", icon: "🌈", name: "3 недели", desc: "21 день свободы",
      when: function (s, now) { return quitElapsed(s, now) >= 21 * DAY; } },
    { id: "m1", icon: "🏅", name: "Месяц", desc: "30 дней свободы",
      when: function (s, now) { return quitElapsed(s, now) >= 30 * DAY; } },
    { id: "m3", icon: "🏆", name: "3 месяца", desc: "90 дней свободы",
      when: function (s, now) { return quitElapsed(s, now) >= 90 * DAY; } },
    { id: "sos10", icon: "🏄", name: "10 волн", desc: "10 раз SOS",
      when: function (s) { return (s.sos || []).length >= 10; } },
    { id: "mood7", icon: "😊", name: "7 отметок", desc: "Настроение 7 дней",
      when: function (s) { return moodDays(s) >= 7; } }
  ];

  function lessonDone(state, id) {
    var lessons = state.prep && state.prep.lessons;
    var rec = lessons && lessons[String(id)];
    return !!(rec && rec.completedAt);
  }

  function practicesDone(state) {
    var d = state.practices && state.practices.done;
    if (!d) return 0;
    return Object.keys(d).filter(function (k) { return d[k] && d[k].count > 0; }).length;
  }

  function moodDays(state) {
    var set = {};
    (state.checkins || []).forEach(function (c) { if (c && c.date) set[c.date] = 1; });
    return Object.keys(set).length;
  }

  function quitElapsed(state, now) {
    var quitAt = state.ritual && state.ritual.quitAt;
    if (!quitAt) return 0;
    var t = new Date(quitAt).getTime();
    if (!isFinite(t)) return 0;
    return Math.max(0, now - t);
  }

  function pad(n) { return String(n).padStart(2, "0"); }

  function localDate(date) {
    return date.getFullYear() + "-" + pad(date.getMonth() + 1) + "-" + pad(date.getDate());
  }
  function parseLocalDate(iso) {
    var parts = String(iso || "").split("-").map(Number);
    return new Date(parts[0], (parts[1] || 1) - 1, parts[2] || 1);
  }
  function addDays(iso, n) {
    var dt = parseLocalDate(iso);
    dt.setDate(dt.getDate() + n);
    return localDate(dt);
  }
  function dayDiff(fromIso, toIso) {
    return Math.round((parseLocalDate(toIso).getTime() - parseLocalDate(fromIso).getTime()) / DAY);
  }
  function lessonUnlockDate(startedOn, n) {
    if (!startedOn) return null;
    return addDays(startedOn, n - 1);
  }
  function lessonAvailable(state, n, todayIso) {
    if (state.settings && state.settings.earlyUnlock) return true;
    var started = state.prep && state.prep.startedOn;
    if (!started) return false;
    return todayIso >= lessonUnlockDate(started, n);
  }

  /* ---- usage per month ---- */
  function monthlyCost(p) {
    if (!p || p.priceUnknown) return 0;
    return (Number(p.unitsPerMonth) || 0) * (Number(p.costPerUnit) || 0);
  }
  function monthlyMl(p) {
    if (!p) return 0;
    return (Number(p.unitsPerMonth) || 0) * (Number(p.mlPerUnit) || 0);
  }
  function monthsSince(quitAt, now) {
    if (!quitAt) return 0;
    var ms = Math.max(0, now - new Date(quitAt).getTime());
    if (!isFinite(ms)) return 0;
    return ms / (MONTH_DAYS * DAY);
  }
  function moneySaved(p, quitAt, now) { return monthlyCost(p) * monthsSince(quitAt, now); }
  function unitsAvoided(p, quitAt, now) { return (Number(p && p.unitsPerMonth) || 0) * monthsSince(quitAt, now); }
  function mlAvoided(p, quitAt, now) { return monthlyMl(p) * monthsSince(quitAt, now); }

  function vapeType(id) {
    for (var i = 0; i < VAPE_TYPES.length; i++) if (VAPE_TYPES[i].id === id) return VAPE_TYPES[i];
    return VAPE_TYPES[0];
  }
  function unitWord(typeId, n) {
    var u = vapeType(typeId).unit;
    var v = Math.abs(Number(n) || 0);
    if (Math.abs(v - Math.round(v)) > 0.05) return u[1];
    return plural(Math.round(v), u[0], u[1], u[2]);
  }

  function detectCurrency() {
    var tz = "";
    var loc = "";
    try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (e) {}
    try { loc = (navigator.languages && navigator.languages[0]) || navigator.language || ""; } catch (e) {}
    if (/Minsk/.test(tz) || /-BY$/i.test(loc) || /^be/i.test(loc)) return "BYN";
    if (/Kiev|Kyiv|Zaporozhye|Uzhgorod/.test(tz) || /-UA$/i.test(loc) || /^uk/i.test(loc)) return "UAH";
    if (/Almaty|Astana|Aqtobe|Aqtau|Atyrau|Oral|Qyzylorda|Qostanay/.test(tz) || /-KZ$/i.test(loc) || /^kk/i.test(loc)) return "KZT";
    if (/Warsaw/.test(tz) || /-PL$/i.test(loc)) return "PLN";
    if (/Moscow|Kaliningrad|Samara|Volgograd|Saratov|Ulyanovsk|Astrakhan|Kirov|Yekaterinburg|Omsk|Novosibirsk|Barnaul|Tomsk|Novokuznetsk|Krasnoyarsk|Irkutsk|Chita|Yakutsk|Vladivostok|Magadan|Sakhalin|Kamchatka|Anadyr|Simferopol/.test(tz) || /-RU$/i.test(loc)) return "RUB";
    if (/^Europe\/(Berlin|Paris|Madrid|Rome|Vienna|Amsterdam|Brussels|Lisbon|Dublin|Helsinki|Athens|Vilnius|Riga|Tallinn|Bratislava|Ljubljana|Luxembourg|Malta|Zagreb|Monaco)/.test(tz)) return "EUR";
    if (/^ru/i.test(loc)) return "RUB";
    return "USD";
  }

  function levelForXp(xp) {
    var levels = (window.CONTENT && window.CONTENT.levels) || [{ name: "Росток", min: 0 }];
    var index = 0;
    var value = Number(xp) || 0;
    for (var i = 0; i < levels.length; i++) if (value >= levels[i].min) index = i;
    var current = levels[index];
    var next = levels[index + 1] || null;
    var ratio = 1;
    if (next) ratio = Math.max(0, Math.min(1, (value - current.min) / Math.max(1, next.min - current.min)));
    return { index: index + 1, total: levels.length, current: current, next: next, ratio: ratio };
  }

  function plural(n, one, few, many) {
    var abs = Math.abs(Math.trunc(n)) % 100;
    var n1 = abs % 10;
    if (abs > 10 && abs < 20) return many;
    if (n1 > 1 && n1 < 5) return few;
    if (n1 === 1) return one;
    return many;
  }

  function formatMoney(amount, currency, decimals) {
    var cur = CURRENCIES[currency] || CURRENCIES.BYN;
    var d = decimals == null ? (Math.abs(amount) >= 100 ? 0 : 2) : decimals;
    var num = new Intl.NumberFormat("ru-RU", { minimumFractionDigits: d, maximumFractionDigits: d }).format(Number(amount) || 0);
    if (cur.position === "before") return cur.symbol + num;
    return num + "\u00a0" + cur.symbol;
  }
  function formatCount(n, digits) {
    return new Intl.NumberFormat("ru-RU", { maximumFractionDigits: digits == null ? 1 : digits }).format(Number(n) || 0);
  }
  function splitDuration(ms) {
    var s = Math.floor(Math.max(0, ms) / 1000);
    return { days: Math.floor(s / 86400), hours: Math.floor((s % 86400) / 3600), mins: Math.floor((s % 3600) / 60), secs: s % 60 };
  }
  function formatHms(ms) {
    var t = splitDuration(ms);
    return pad(t.hours) + ":" + pad(t.mins) + ":" + pad(t.secs);
  }

  function nextMilestone(elapsedMs) {
    var list = (window.CONTENT && window.CONTENT.milestones) || [];
    var prevH = 0;
    for (var i = 0; i < list.length; i++) {
      if (elapsedMs < list[i].hours * HOUR) {
        return { item: list[i], prevHours: prevH, ratio: (elapsedMs - prevH * HOUR) / ((list[i].hours - prevH) * HOUR) };
      }
      prevH = list[i].hours;
    }
    return null;
  }
  function reachedMilestones(elapsedMs) {
    var list = (window.CONTENT && window.CONTENT.milestones) || [];
    return list.filter(function (m) { return elapsedMs >= m.hours * HOUR; });
  }

  function earnedBadgeIds(state, now) {
    return BADGES.filter(function (b) { try { return !!b.when(state, now); } catch (e) { return false; } }).map(function (b) { return b.id; });
  }
  function mergeBadges(existing, earned) {
    var have = {};
    (existing || []).forEach(function (id) { have[id] = 1; });
    (earned || []).forEach(function (id) { have[id] = 1; });
    return BADGES.map(function (b) { return b.id; }).filter(function (id) { return have[id]; });
  }

  function validTime(hhmm) { return /^([01]\d|2[0-3]):[0-5]\d$/.test(String(hhmm || "")); }
  function triggerLabel(id, custom) {
    for (var i = 0; i < TRIGGERS.length; i++) if (TRIGGERS[i].id === id) return TRIGGERS[i].label;
    if (id === "custom") return custom || "Свой вариант";
    return "Другое";
  }
  function triggerIcon(id) {
    for (var i = 0; i < TRIGGERS.length; i++) if (TRIGGERS[i].id === id) return TRIGGERS[i].icon;
    return id === "custom" ? "✍️" : "•";
  }

  /* ---- calendar ---- */
  function icsEscape(value) {
    return String(value || "").replace(/\\/g, "\\\\").replace(/\r\n|\n|\r/g, "\\n").replace(/;/g, "\\;").replace(/,/g, "\\,");
  }
  function foldLine(line) {
    var enc = new TextEncoder();
    var parts = [], buf = "", bytes = 0;
    for (var i = 0; i < line.length; i++) {
      var ch = line.charAt(i);
      var b = enc.encode(ch).length;
      if (buf && bytes + b > 73) { parts.push(buf); buf = ch; bytes = b; }
      else { buf += ch; bytes += b; }
    }
    if (buf) parts.push(buf);
    return parts.map(function (p, i) { return i === 0 ? p : " " + p; }).join("\r\n");
  }
  function icsLocal(d) { return d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + "T" + pad(d.getHours()) + pad(d.getMinutes()) + "00"; }
  function icsStamp(d) { return d.getUTCFullYear() + pad(d.getUTCMonth() + 1) + pad(d.getUTCDate()) + "T" + pad(d.getUTCHours()) + pad(d.getUTCMinutes()) + pad(d.getUTCSeconds()) + "Z"; }
  function icsWrap(blocks, now) {
    var lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Svoboden//RU", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "X-WR-CALNAME:Свободен"];
    blocks.forEach(function (b) { b.forEach(function (l) { lines.push(l); }); });
    lines.push("END:VCALENDAR");
    return lines.map(foldLine).join("\r\n") + "\r\n";
  }
  function eventBlock(id, start, summary, description, rrule, stamp) {
    var end = new Date(start.getTime() + 15 * 60000);
    var b = ["BEGIN:VEVENT", "UID:svoboden-" + id + "@svoboden.local", "DTSTAMP:" + stamp, "DTSTART:" + icsLocal(start), "DTEND:" + icsLocal(end)];
    if (rrule) b.push(rrule);
    b.push("SUMMARY:" + icsEscape(summary), "DESCRIPTION:" + icsEscape(description),
      "BEGIN:VALARM", "TRIGGER:PT0S", "ACTION:DISPLAY", "DESCRIPTION:" + icsEscape(summary), "END:VALARM", "END:VEVENT");
    return b;
  }
  function buildIcs(events, now) {
    now = now || new Date();
    var stamp = icsStamp(now);
    var blocks = [];
    (events || []).forEach(function (ev) {
      if (!validTime(ev.time)) return;
      var p = ev.time.split(":").map(Number);
      var start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), p[0], p[1], 0);
      blocks.push(eventBlock(ev.id, start, ev.summary, ev.description, "RRULE:FREQ=DAILY", stamp));
    });
    return icsWrap(blocks, now);
  }
  function buildOnceIcs(id, start, summary, description) {
    return icsWrap([eventBlock(id, start, summary, description, null, icsStamp(new Date()))]);
  }

  window.SvobodenLogic = {
    CURRENCIES: CURRENCIES, TRIGGERS: TRIGGERS, VAPE_TYPES: VAPE_TYPES, YEARS: YEARS, UNIT_RANGES: UNIT_RANGES,
    ML_OPTIONS: ML_OPTIONS, MONTH_DAYS: MONTH_DAYS, HOUR: HOUR, DAY: DAY,
    BADGES: BADGES.map(function (b) { return { id: b.id, icon: b.icon, name: b.name, desc: b.desc }; }),
    localDate: localDate, parseLocalDate: parseLocalDate, addDays: addDays, dayDiff: dayDiff,
    lessonUnlockDate: lessonUnlockDate, lessonAvailable: lessonAvailable,
    monthlyCost: monthlyCost, monthlyMl: monthlyMl, moneySaved: moneySaved, unitsAvoided: unitsAvoided, mlAvoided: mlAvoided,
    vapeType: vapeType, unitWord: unitWord, detectCurrency: detectCurrency,
    levelForXp: levelForXp, plural: plural, formatMoney: formatMoney, formatCount: formatCount,
    splitDuration: splitDuration, formatHms: formatHms, quitElapsed: quitElapsed,
    nextMilestone: nextMilestone, reachedMilestones: reachedMilestones,
    earnedBadgeIds: earnedBadgeIds, mergeBadges: mergeBadges, validTime: validTime,
    triggerLabel: triggerLabel, triggerIcon: triggerIcon, buildIcs: buildIcs, buildOnceIcs: buildOnceIcs, icsEscape: icsEscape
  };
})();
