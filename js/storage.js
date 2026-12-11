/* localStorage for one person. Same key as v1; old data is migrated on load. */
(function () {
  var KEY = "svoboden.v1";
  var CURRENCY_IDS = ["BYN", "RUB", "UAH", "KZT", "PLN", "EUR", "USD"];
  var TRIGGER_IDS = ["wake", "coffee", "after_meal", "stress", "boredom", "work", "driving", "company", "alcohol", "before_sleep", "custom"];
  var TRIGGER_ALIAS = { morning: "wake" };
  var VAPE_IDS = ["pod", "cart", "disposable"];
  var YEAR_IDS = ["lt1", "1-3", "3-5", "5+"];
  var TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
  var DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

  function num(v, f) { var n = Number(v); return isFinite(n) ? n : f; }
  function clamp(n, a, b) { return Math.min(b, Math.max(a, n)); }
  function str(v, max) { return String(v == null ? "" : v).slice(0, max); }
  function isoOrNull(v) { return typeof v === "string" && v ? v : null; }

  function empty() {
    return {
      version: 2,
      createdAt: new Date().toISOString(),
      updatedAt: null,
      profile: null,
      draft: null,
      settings: { earlyUnlock: false, voice: false, reminders: { morning: "09:00", evening: "21:30" } },
      prep: { startedOn: null, lessons: {} },
      ritual: { quitAt: null, disposed: null, disposedAt: null },
      checkins: [],
      sos: [],
      journal: [],
      relapses: [],
      dailyTasks: {},
      xp: 0,
      xpAwards: {},
      badges: [],
      celebrated: [],
      practices: { done: {}, seen: [] }
    };
  }

  function cleanTriggers(list) {
    if (!Array.isArray(list)) return [];
    var seen = {}, out = [];
    list.forEach(function (id) {
      id = TRIGGER_ALIAS[id] || id;
      if (TRIGGER_IDS.indexOf(id) === -1 || seen[id]) return;
      seen[id] = 1; out.push(id);
    });
    return out;
  }

  function yearsToRange(y) {
    if (y < 1) return "lt1";
    if (y < 3) return "1-3";
    if (y < 5) return "3-5";
    return "5+";
  }

  function normalizeProfile(raw) {
    if (!raw || typeof raw !== "object") return null;
    var name = str(raw.name, 40).trim();
    if (!name) return null;
    var units = num(raw.unitsPerMonth, NaN);
    var ml = num(raw.mlPerUnit, NaN);
    if (!isFinite(units)) {
      /* v1 stored per week */
      var ppw = num(raw.podsPerWeek, 0);
      units = ppw > 0 ? Math.round(ppw * 30.44 / 7 * 2) / 2 : 0;
      var mpw = num(raw.mlPerWeek, 0);
      ml = ppw > 0 && mpw > 0 ? Math.round(mpw / ppw) : 0;
    }
    var cost = clamp(num(raw.costPerUnit, 0), 0, 1000000);
    var years = clamp(num(raw.years, 0), 0, 80);
    return {
      name: name,
      age: clamp(Math.round(num(raw.age, 0)), 0, 120),
      gender: raw.gender === "female" ? "female" : "male",
      vapeType: VAPE_IDS.indexOf(raw.vapeType) >= 0 ? raw.vapeType : "pod",
      yearsRange: YEAR_IDS.indexOf(raw.yearsRange) >= 0 ? raw.yearsRange : yearsToRange(years),
      years: years,
      unitsPerMonth: clamp(isFinite(units) ? units : 0, 0, 500),
      mlPerUnit: clamp(isFinite(ml) ? ml : 0, 0, 1000),
      costPerUnit: cost,
      priceUnknown: raw.priceUnknown === true || cost <= 0,
      currency: CURRENCY_IDS.indexOf(raw.currency) >= 0 ? raw.currency : "BYN",
      triggers: cleanTriggers(raw.triggers),
      customTrigger: str(raw.customTrigger, 60),
      reason: str(raw.reason, 300)
    };
  }

  function normalizeDraft(raw) {
    if (!raw || typeof raw !== "object" || raw.v !== 2) return null;
    return {
      v: 2,
      step: clamp(Math.round(num(raw.step, 0)), 0, 5),
      name: str(raw.name, 40),
      age: str(raw.age, 3),
      gender: raw.gender === "female" || raw.gender === "male" ? raw.gender : "",
      vapeType: VAPE_IDS.indexOf(raw.vapeType) >= 0 ? raw.vapeType : "",
      yearsRange: YEAR_IDS.indexOf(raw.yearsRange) >= 0 ? raw.yearsRange : "",
      units: clamp(num(raw.units, 0), 0, 500),
      unitsRange: str(raw.unitsRange, 8),
      ml: raw.ml === "unknown" ? "unknown" : (num(raw.ml, 0) > 0 ? num(raw.ml, 0) : ""),
      price: str(raw.price, 10),
      priceUnknown: !!raw.priceUnknown,
      currency: CURRENCY_IDS.indexOf(raw.currency) >= 0 ? raw.currency : "",
      triggers: cleanTriggers(raw.triggers),
      customTrigger: str(raw.customTrigger, 60),
      reason: str(raw.reason, 300)
    };
  }

  function normalizeLessons(raw) {
    var out = {};
    if (!raw || typeof raw !== "object") return out;
    for (var i = 1; i <= 7; i++) {
      var item = raw[String(i)] || raw[i];
      if (!item || typeof item !== "object") continue;
      out[String(i)] = {
        journal: str(item.journal, 2000),
        picked: [0, 1, 2].map(function (k) { var v = item.picked && item.picked[k]; return v === 0 || v === 1 || v === 2 ? v : null; }),
        solved: [0, 1, 2].map(function (k) { return !!(item.solved && item.solved[k]); }),
        wrong: clamp(Math.round(num(item.wrong, 0)), 0, 99),
        completedAt: isoOrNull(item.completedAt)
      };
    }
    return out;
  }

  function normalizeCheckins(raw) {
    if (!Array.isArray(raw)) return [];
    return raw.slice(-2000).filter(function (it) { return it && DATE_RE.test(it.date); }).map(function (it) {
      return {
        date: it.date,
        slot: it.slot === "morning" || it.slot === "evening" ? it.slot : "day",
        mood: clamp(Math.round(num(it.mood, 3)), 1, 5),
        craving: clamp(Math.round(num(it.craving, 0)), 0, 10),
        notes: str(it.notes, 2000),
        at: isoOrNull(it.at)
      };
    });
  }

  function normalizeSos(raw) {
    if (!Array.isArray(raw)) return [];
    return raw.slice(-2000).filter(function (it) { return it && typeof it === "object"; }).map(function (it) {
      var t = TRIGGER_ALIAS[it.trigger] || it.trigger;
      return {
        id: str(it.id, 40),
        at: isoOrNull(it.at),
        trigger: TRIGGER_IDS.indexOf(t) >= 0 ? t : (t ? "other" : ""),
        craving: clamp(Math.round(num(it.craving, 0)), 0, 10),
        note: str(it.note, 2000),
        breathDone: !!it.breathDone,
        logged: it.logged !== false && !!(it.trigger || it.craving)
      };
    });
  }

  function normalizeJournal(raw) {
    if (!Array.isArray(raw)) return [];
    return raw.slice(-2000).filter(function (it) { return it && it.date && it.text; }).map(function (it) {
      return { id: str(it.id, 40), at: isoOrNull(it.at), date: String(it.date), source: str(it.source, 40), text: str(it.text, 2000) };
    });
  }

  function normalizeRelapses(raw) {
    if (!Array.isArray(raw)) return [];
    return raw.slice(-500).filter(function (it) { return it && typeof it === "object"; }).map(function (it) {
      return { at: isoOrNull(it.at), previousQuitAt: isoOrNull(it.previousQuitAt), note: str(it.note, 2000), kept: !!it.kept };
    });
  }

  function normalizeDaily(raw) {
    var out = {};
    if (!raw || typeof raw !== "object") return out;
    Object.keys(raw).slice(-2000).forEach(function (k) {
      if (!DATE_RE.test(k) || !raw[k] || typeof raw[k] !== "object") return;
      out[k] = { doneAt: isoOrNull(raw[k].doneAt), note: str(raw[k].note, 2000) };
    });
    return out;
  }

  function normalizePractices(raw) {
    var out = { done: {}, seen: [] };
    if (!raw || typeof raw !== "object") return out;
    var d = raw.done && typeof raw.done === "object" ? raw.done : {};
    for (var i = 1; i <= 7; i++) {
      var it = d[String(i)];
      if (!it || typeof it !== "object") continue;
      out.done[String(i)] = { count: clamp(Math.round(num(it.count, 0)), 0, 100000), last: DATE_RE.test(it.last || "") ? it.last : null, firstAt: isoOrNull(it.firstAt) };
    }
    if (Array.isArray(raw.seen)) out.seen = raw.seen.map(Number).filter(function (n) { return n >= 1 && n <= 7; }).filter(function (n, k, a) { return a.indexOf(n) === k; });
    return out;
  }

  function normalize(raw) {
    var base = empty();
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return base;
    base.createdAt = isoOrNull(raw.createdAt) || base.createdAt;
    base.updatedAt = isoOrNull(raw.updatedAt);
    base.profile = normalizeProfile(raw.profile);
    base.draft = base.profile ? null : normalizeDraft(raw.draft);
    if (!base.profile && !base.draft && raw.draft && raw.draft.name) {
      base.draft = normalizeDraft({ v: 2, step: 1, name: raw.draft.name, age: raw.draft.age, gender: raw.draft.gender, reason: raw.draft.reason });
    }
    var s = raw.settings && typeof raw.settings === "object" ? raw.settings : {};
    base.settings.earlyUnlock = !!s.earlyUnlock;
    base.settings.voice = !!s.voice;
    var r = s.reminders && typeof s.reminders === "object" ? s.reminders : {};
    if (TIME_RE.test(r.morning)) base.settings.reminders.morning = r.morning;
    if (TIME_RE.test(r.evening)) base.settings.reminders.evening = r.evening;
    var prep = raw.prep && typeof raw.prep === "object" ? raw.prep : {};
    base.prep.startedOn = DATE_RE.test(prep.startedOn || "") ? prep.startedOn : null;
    base.prep.lessons = normalizeLessons(prep.lessons);
    var rit = raw.ritual && typeof raw.ritual === "object" ? raw.ritual : {};
    base.ritual.quitAt = isoOrNull(rit.quitAt);
    base.ritual.disposed = rit.disposed === "done" || rit.disposed === "soon" ? rit.disposed : null;
    base.ritual.disposedAt = isoOrNull(rit.disposedAt);
    base.checkins = normalizeCheckins(raw.checkins);
    base.sos = normalizeSos(raw.sos);
    base.journal = normalizeJournal(raw.journal);
    base.relapses = normalizeRelapses(raw.relapses);
    base.dailyTasks = normalizeDaily(raw.dailyTasks);
    base.xp = clamp(Math.round(num(raw.xp, 0)), 0, 1000000);
    base.xpAwards = {};
    if (raw.xpAwards && typeof raw.xpAwards === "object") {
      Object.keys(raw.xpAwards).slice(0, 5000).forEach(function (k) {
        var v = Number(raw.xpAwards[k]);
        if (isFinite(v)) base.xpAwards[str(k, 80)] = v;
      });
    }
    base.badges = Array.isArray(raw.badges) ? raw.badges.filter(function (id) { return typeof id === "string"; }).slice(0, 60) : [];
    if (Array.isArray(raw.celebrated)) {
      base.celebrated = raw.celebrated.filter(function (id) { return typeof id === "string"; }).slice(0, 60);
    } else if (base.ritual.quitAt) {
      /* v1 users: do not replay old milestone celebrations */
      var el = Date.now() - new Date(base.ritual.quitAt).getTime();
      var ms = (window.CONTENT && window.CONTENT.milestones) || [];
      base.celebrated = ms.filter(function (m) { return el >= m.hours * 3600000; }).map(function (m) { return m.id; });
    }
    base.practices = normalizePractices(raw.practices);
    base.version = 2;
    return base;
  }

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return empty();
      return normalize(JSON.parse(raw));
    } catch (e) {
      return empty();
    }
  }

  function save(state) {
    state.updatedAt = new Date().toISOString();
    state.version = 2;
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
    return state;
  }

  window.SvobodenStore = { KEY: KEY, empty: empty, load: load, save: save, normalize: normalize };
})();
