/* localStorage for one person. Export and import are plain JSON. */
(function () {
  var KEY = "svoboden.v1";
  var CURRENCY_IDS = ["BYN", "RUB", "USD", "EUR", "PLN", "KZT"];
  var TRIGGER_IDS = ["morning", "after_meal", "stress", "boredom", "coffee", "alcohol", "work", "driving", "company"];
  var GENDERS = ["male", "female", "other", "skip"];
  var DEPS = ["vape", "cigarettes", "both"];

  function num(value, fallback) {
    var n = Number(value);
    return isFinite(n) ? n : fallback;
  }

  function clamp(n, min, max) {
    return Math.min(max, Math.max(min, n));
  }

  function empty() {
    return {
      version: 1,
      createdAt: new Date().toISOString(),
      updatedAt: null,
      disclaimerAcceptedAt: null,
      profile: null,
      draft: null,
      settings: {
        earlyUnlock: false,
        reminders: {
          morning: "08:30",
          evening: "21:30",
          triggers: []
        },
        notified: {}
      },
      prep: { startedOn: null, lessons: {} },
      ritual: { quitAt: null, disposed: null, disposedAt: null },
      checkins: [],
      sos: [],
      journal: [],
      relapses: [],
      dailyTasks: {},
      xp: 0,
      xpAwards: {},
      badges: []
    };
  }

  function cleanTriggers(list) {
    if (!Array.isArray(list)) return [];
    var seen = {};
    var out = [];
    list.forEach(function (id) {
      if (TRIGGER_IDS.indexOf(id) === -1 || seen[id]) return;
      seen[id] = true;
      out.push(id);
    });
    return out;
  }

  function normalizeProfile(raw) {
    if (!raw || typeof raw !== "object") return null;
    var name = String(raw.name || "").trim().slice(0, 40);
    if (!name) return null;
    return {
      name: name,
      age: clamp(Math.round(num(raw.age, 0)), 0, 120),
      gender: GENDERS.indexOf(raw.gender) >= 0 ? raw.gender : "skip",
      years: clamp(num(raw.years, 0), 0, 80),
      dependency: DEPS.indexOf(raw.dependency) >= 0 ? raw.dependency : "vape",
      puffsPerDay: clamp(num(raw.puffsPerDay, 0), 0, 5000),
      podsPerWeek: clamp(num(raw.podsPerWeek, 0), 0, 200),
      mlPerWeek: clamp(num(raw.mlPerWeek, 0), 0, 500),
      costPerUnit: clamp(num(raw.costPerUnit, 0), 0, 1000000),
      currency: CURRENCY_IDS.indexOf(raw.currency) >= 0 ? raw.currency : "BYN",
      triggers: cleanTriggers(raw.triggers),
      attempts: clamp(Math.round(num(raw.attempts, 0)), 0, 500),
      attemptsNote: String(raw.attemptsNote || "").slice(0, 1000),
      reason: String(raw.reason || "").slice(0, 1000)
    };
  }

  function normalizeDraft(raw) {
    if (!raw || typeof raw !== "object") return null;
    return {
      step: clamp(Math.round(num(raw.step, 1)), 1, 9),
      name: String(raw.name || "").slice(0, 40),
      age: String(raw.age || "").slice(0, 8),
      gender: String(raw.gender || ""),
      years: String(raw.years || "").slice(0, 8),
      dependency: DEPS.indexOf(raw.dependency) >= 0 ? raw.dependency : "vape",
      puffsPerDay: String(raw.puffsPerDay || "").slice(0, 8),
      podsPerWeek: String(raw.podsPerWeek || "").slice(0, 8),
      mlPerWeek: String(raw.mlPerWeek || "").slice(0, 8),
      unitsPerMonth: String(raw.unitsPerMonth || "").slice(0, 8),
      mlPerUnit: String(raw.mlPerUnit || "").slice(0, 8),
      costPerUnit: String(raw.costPerUnit || "").slice(0, 12),
      currency: CURRENCY_IDS.indexOf(raw.currency) >= 0 ? raw.currency : "BYN",
      triggers: cleanTriggers(raw.triggers),
      attempts: String(raw.attempts || "").slice(0, 8),
      attemptsNote: String(raw.attemptsNote || "").slice(0, 1000),
      reason: String(raw.reason || "").slice(0, 1000)
    };
  }

  function normalizeLessons(raw) {
    var out = {};
    if (!raw || typeof raw !== "object") return out;
    for (var i = 1; i <= 7; i++) {
      var item = raw[String(i)] || raw[i];
      if (!item || typeof item !== "object") continue;
      var picked = [0, 1, 2].map(function (k) {
        var value = item.picked && item.picked[k];
        return (value === 0 || value === 1 || value === 2) ? value : null;
      });
      var solved = [0, 1, 2].map(function (k) {
        return !!(item.solved && item.solved[k]);
      });
      out[String(i)] = {
        journal: String(item.journal || "").slice(0, 2000),
        picked: picked,
        solved: solved,
        wrong: clamp(Math.round(num(item.wrong, 0)), 0, 99),
        completedAt: typeof item.completedAt === "string" ? item.completedAt : null
      };
    }
    return out;
  }

  function normalizeCheckins(raw) {
    if (!Array.isArray(raw)) return [];
    return raw.slice(0, 2000).filter(function (item) {
      return item && typeof item === "object" && /^\d{4}-\d{2}-\d{2}$/.test(item.date) && (item.slot === "morning" || item.slot === "evening");
    }).map(function (item) {
      return {
        date: item.date,
        slot: item.slot,
        mood: clamp(Math.round(num(item.mood, 3)), 1, 5),
        craving: clamp(Math.round(num(item.craving, 0)), 0, 10),
        notes: String(item.notes || "").slice(0, 2000),
        at: typeof item.at === "string" ? item.at : null
      };
    });
  }

  function normalizeSos(raw) {
    if (!Array.isArray(raw)) return [];
    return raw.slice(0, 2000).filter(function (item) { return item && typeof item === "object"; }).map(function (item) {
      return {
        id: String(item.id || ""),
        at: typeof item.at === "string" ? item.at : null,
        trigger: String(item.trigger || "other").slice(0, 40),
        craving: clamp(Math.round(num(item.craving, 0)), 0, 10),
        note: String(item.note || "").slice(0, 2000),
        breathDone: !!item.breathDone
      };
    });
  }

  function normalizeJournal(raw) {
    if (!Array.isArray(raw)) return [];
    return raw.slice(0, 2000).filter(function (item) {
      return item && typeof item === "object" && item.date && item.text;
    }).map(function (item) {
      return {
        id: String(item.id || ""),
        at: typeof item.at === "string" ? item.at : null,
        date: String(item.date),
        source: String(item.source || "").slice(0, 40),
        text: String(item.text || "").slice(0, 2000)
      };
    });
  }

  function normalizeRelapses(raw) {
    if (!Array.isArray(raw)) return [];
    return raw.slice(0, 500).filter(function (item) { return item && typeof item === "object"; }).map(function (item) {
      return {
        at: typeof item.at === "string" ? item.at : null,
        previousQuitAt: typeof item.previousQuitAt === "string" ? item.previousQuitAt : null,
        note: String(item.note || "").slice(0, 2000)
      };
    });
  }

  function normalizeDaily(raw) {
    var out = {};
    if (!raw || typeof raw !== "object") return out;
    Object.keys(raw).slice(0, 2000).forEach(function (key) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return;
      var value = raw[key];
      if (!value || typeof value !== "object") return;
      out[key] = {
        doneAt: typeof value.doneAt === "string" ? value.doneAt : null,
        note: String(value.note || "").slice(0, 2000)
      };
    });
    return out;
  }

  function normalizeAwards(raw) {
    var out = {};
    if (!raw || typeof raw !== "object") return out;
    Object.keys(raw).slice(0, 5000).forEach(function (key) {
      var value = Number(raw[key]);
      if (!isFinite(value)) return;
      out[String(key).slice(0, 80)] = value;
    });
    return out;
  }

  function normalizeReminders(raw) {
    var base = { morning: "08:30", evening: "21:30", triggers: [] };
    if (!raw || typeof raw !== "object") return base;
    if (/^([01]\d|2[0-3]):[0-5]\d$/.test(raw.morning)) base.morning = raw.morning;
    if (/^([01]\d|2[0-3]):[0-5]\d$/.test(raw.evening)) base.evening = raw.evening;
    if (Array.isArray(raw.triggers)) {
      base.triggers = raw.triggers.slice(0, 20).filter(function (item) {
        return item && TRIGGER_IDS.indexOf(item.id) >= 0;
      }).map(function (item) {
        var time = typeof item.time === "string" ? item.time : "";
        if (time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) time = "";
        return { id: item.id, time: time };
      });
    }
    return base;
  }

  function normalize(raw) {
    var base = empty();
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return base;
    base.createdAt = typeof raw.createdAt === "string" ? raw.createdAt : base.createdAt;
    base.updatedAt = typeof raw.updatedAt === "string" ? raw.updatedAt : null;
    base.disclaimerAcceptedAt = typeof raw.disclaimerAcceptedAt === "string" ? raw.disclaimerAcceptedAt : null;
    base.profile = normalizeProfile(raw.profile);
    base.draft = normalizeDraft(raw.draft);
    var settings = raw.settings && typeof raw.settings === "object" ? raw.settings : {};
    base.settings.earlyUnlock = !!settings.earlyUnlock;
    base.settings.reminders = normalizeReminders(settings.reminders);
    base.settings.notified = {};
    if (settings.notified && typeof settings.notified === "object") {
      Object.keys(settings.notified).slice(0, 200).forEach(function (key) {
        base.settings.notified[String(key).slice(0, 40)] = String(settings.notified[key]).slice(0, 40);
      });
    }
    var prep = raw.prep && typeof raw.prep === "object" ? raw.prep : {};
    base.prep.startedOn = /^\d{4}-\d{2}-\d{2}$/.test(prep.startedOn || "") ? prep.startedOn : null;
    base.prep.lessons = normalizeLessons(prep.lessons);
    var ritual = raw.ritual && typeof raw.ritual === "object" ? raw.ritual : {};
    base.ritual.quitAt = typeof ritual.quitAt === "string" ? ritual.quitAt : null;
    base.ritual.disposed = ritual.disposed === "done" || ritual.disposed === "soon" ? ritual.disposed : null;
    base.ritual.disposedAt = typeof ritual.disposedAt === "string" ? ritual.disposedAt : null;
    base.checkins = normalizeCheckins(raw.checkins);
    base.sos = normalizeSos(raw.sos);
    base.journal = normalizeJournal(raw.journal);
    base.relapses = normalizeRelapses(raw.relapses);
    base.dailyTasks = normalizeDaily(raw.dailyTasks);
    base.xp = clamp(Math.round(num(raw.xp, 0)), 0, 1000000);
    base.xpAwards = normalizeAwards(raw.xpAwards);
    base.badges = Array.isArray(raw.badges) ? raw.badges.filter(function (id) { return typeof id === "string"; }).slice(0, 50) : [];
    base.version = 1;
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
    state.version = 1;
    localStorage.setItem(KEY, JSON.stringify(state));
    return state;
  }

  window.SvobodenStore = {
    KEY: KEY,
    empty: empty,
    load: load,
    save: save,
    normalize: normalize
  };
})();
