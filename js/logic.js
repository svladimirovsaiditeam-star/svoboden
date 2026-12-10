/* Rules: dates, money, levels, badges, calendar file. No DOM. */
(function () {
  var CURRENCIES = {
    BYN: { id: "BYN", label: "BYN", symbol: "Br", position: "after" },
    RUB: { id: "RUB", label: "₽", symbol: "₽", position: "after" },
    USD: { id: "USD", label: "$", symbol: "$", position: "before" },
    EUR: { id: "EUR", label: "€", symbol: "€", position: "before" },
    PLN: { id: "PLN", label: "zł", symbol: "zł", position: "after" },
    KZT: { id: "KZT", label: "₸", symbol: "₸", position: "after" }
  };

  var TRIGGERS = [
    { id: "morning", label: "Утро" },
    { id: "after_meal", label: "После еды" },
    { id: "stress", label: "Стресс" },
    { id: "boredom", label: "Скука" },
    { id: "coffee", label: "Кофе" },
    { id: "alcohol", label: "Алкоголь" },
    { id: "work", label: "Работа / фокус" },
    { id: "driving", label: "За рулём" },
    { id: "company", label: "Компания" }
  ];

  var TRIGGER_DEFAULT_TIME = {
    morning: "08:00",
    after_meal: "13:30",
    stress: "16:30",
    boredom: "19:30",
    coffee: "09:30",
    alcohol: "20:30",
    work: "11:00",
    driving: "18:00",
    company: "20:00"
  };

  var GENDERS = [
    { id: "male", label: "Мужской" },
    { id: "female", label: "Женский" },
    { id: "other", label: "Другой" },
    { id: "skip", label: "Не указывать" }
  ];

  var DEPS = [
    { id: "vape", label: "Вейп" },
    { id: "cigarettes", label: "Сигареты" },
    { id: "both", label: "И то и другое" }
  ];

  var PHASES = {
    early: { title: "Дни 1–3", subtitle: "Маленький монстр без корма" },
    middle: { title: "Дни 4–21", subtitle: "Новая колея" },
    late: { title: "Дни 22–90", subtitle: "Свобода становится обычной" },
    free: { title: "После 90 дней", subtitle: "Просто жизнь" }
  };

  var HOUR = 3600000;

  var BADGES = [
    {
      id: "lesson-1",
      name: "Первый урок",
      desc: "Ты начал смотреть на ловушку",
      when: function (s) { return !!(lessonRec(s, 1) && lessonRec(s, 1).completedAt); }
    },
    {
      id: "lessons-all",
      name: "Все семь",
      desc: "Подготовка пройдена",
      when: function (s) {
        for (var i = 1; i <= 7; i++) {
          if (!lessonRec(s, i) || !lessonRec(s, i).completedAt) return false;
        }
        return true;
      }
    },
    {
      id: "ritual",
      name: "Последняя затяжка",
      desc: "Ритуал состоялся",
      when: function (s) { return !!(s.ritual && s.ritual.quitAt); }
    },
    {
      id: "h24",
      name: "24 часа",
      desc: "Сутки текущей свободы",
      when: function (s, now) { return quitElapsed(s, now) >= 24 * HOUR; }
    },
    {
      id: "d3",
      name: "3 дня",
      desc: "Трое суток без корма",
      when: function (s, now) { return quitElapsed(s, now) >= 72 * HOUR; }
    },
    {
      id: "w1",
      name: "Неделя",
      desc: "Семь суток текущей свободы",
      when: function (s, now) { return quitElapsed(s, now) >= 7 * 24 * HOUR; }
    },
    {
      id: "w3",
      name: "3 недели",
      desc: "Двадцать один день",
      when: function (s, now) { return quitElapsed(s, now) >= 21 * 24 * HOUR; }
    },
    {
      id: "m1",
      name: "Месяц",
      desc: "Около тридцати суток",
      when: function (s, now) { return quitElapsed(s, now) >= 30 * 24 * HOUR; }
    },
    {
      id: "m3",
      name: "3 месяца",
      desc: "Около девяноста суток",
      when: function (s, now) { return quitElapsed(s, now) >= 90 * 24 * HOUR; }
    },
    {
      id: "sos10",
      name: "10 волн",
      desc: "Десять тяг встречены и записаны",
      when: function (s) { return (s.sos || []).length >= 10; }
    },
    {
      id: "journal3",
      name: "Дневник: 3 дня",
      desc: "Три дня заметок подряд",
      when: function (s, now) { return journalStreak(s, now) >= 3; }
    },
    {
      id: "journal7",
      name: "Дневник: 7 дней",
      desc: "Неделя заметок подряд",
      when: function (s, now) { return journalStreak(s, now) >= 7; }
    }
  ];

  function lessonRec(state, id) {
    var lessons = state.prep && state.prep.lessons;
    if (!lessons) return null;
    return lessons[String(id)] || null;
  }

  function quitElapsed(state, now) {
    var quitAt = state.ritual && state.ritual.quitAt;
    if (!quitAt) return 0;
    var t = new Date(quitAt).getTime();
    if (!isFinite(t)) return 0;
    return Math.max(0, now - t);
  }

  function localDate(date) {
    var y = date.getFullYear();
    var m = String(date.getMonth() + 1).padStart(2, "0");
    var d = String(date.getDate()).padStart(2, "0");
    return y + "-" + m + "-" + d;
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
    var a = parseLocalDate(fromIso).getTime();
    var b = parseLocalDate(toIso).getTime();
    return Math.round((b - a) / 86400000);
  }

  function lessonUnlockDate(startedOn, n) {
    if (!startedOn) return null;
    return addDays(startedOn, n - 1);
  }

  function lessonAvailable(state, n, todayIso) {
    if (state.settings && state.settings.earlyUnlock) return true;
    var started = state.prep && state.prep.startedOn;
    if (!started) return false;
    var unlock = lessonUnlockDate(started, n);
    return todayIso >= unlock;
  }

  function weeklyCost(profile) {
    if (!profile) return 0;
    return (Number(profile.podsPerWeek) || 0) * (Number(profile.costPerUnit) || 0);
  }

  function moneySaved(profile, quitAt, now) {
    if (!quitAt || !profile) return 0;
    var ms = Math.max(0, now - new Date(quitAt).getTime());
    if (!isFinite(ms)) return 0;
    return weeklyCost(profile) * (ms / (7 * 86400000));
  }

  function puffsAvoided(profile, quitAt, now) {
    if (!quitAt || !profile) return 0;
    var ms = Math.max(0, now - new Date(quitAt).getTime());
    return (Number(profile.puffsPerDay) || 0) * (ms / 86400000);
  }

  function podsAvoided(profile, quitAt, now) {
    if (!quitAt || !profile) return 0;
    var ms = Math.max(0, now - new Date(quitAt).getTime());
    return (Number(profile.podsPerWeek) || 0) * (ms / (7 * 86400000));
  }

  function mlAvoided(profile, quitAt, now) {
    if (!quitAt || !profile) return 0;
    var ms = Math.max(0, now - new Date(quitAt).getTime());
    return (Number(profile.mlPerWeek) || 0) * (ms / (7 * 86400000));
  }

  function calendarDayNumber(quitAt, now) {
    if (!quitAt) return 0;
    var q = localDate(new Date(quitAt));
    var n = localDate(new Date(now));
    return dayDiff(q, n) + 1;
  }

  function phaseForDay(day) {
    if (day <= 3) return "early";
    if (day <= 21) return "middle";
    if (day <= 90) return "late";
    return "free";
  }

  function tipForDay(tips, day) {
    var d = Math.max(1, day || 1);
    var tip;
    var phase;
    if (d <= 3) {
      tip = tips.early[d - 1];
      phase = "early";
    } else if (d <= 21) {
      tip = tips.middle[d - 4];
      phase = "middle";
    } else {
      tip = tips.late[(d - 22) % tips.late.length];
      phase = d <= 90 ? "late" : "free";
    }
    return {
      title: tip.title,
      text: tip.text,
      task: tip.task,
      day: d,
      phase: phase
    };
  }

  function levelForXp(xp) {
    var levels = (window.CONTENT && window.CONTENT.levels) || [];
    var index = 0;
    var value = Number(xp) || 0;
    for (var i = 0; i < levels.length; i++) {
      if (value >= levels[i].min) index = i;
    }
    var current = levels[index] || { name: "Искатель", min: 0 };
    var next = levels[index + 1] || null;
    var ratio = 1;
    if (next) {
      var span = Math.max(1, next.min - current.min);
      ratio = Math.max(0, Math.min(1, (value - current.min) / span));
    }
    return {
      index: index + 1,
      total: levels.length || 7,
      current: current,
      next: next,
      ratio: ratio
    };
  }

  function plural(n, one, few, many) {
    var abs = Math.abs(Math.trunc(n)) % 100;
    var n1 = abs % 10;
    if (abs > 10 && abs < 20) return many;
    if (n1 > 1 && n1 < 5) return few;
    if (n1 === 1) return one;
    return many;
  }

  function formatMoney(amount, currency) {
    var cur = CURRENCIES[currency] || CURRENCIES.BYN;
    var num = new Intl.NumberFormat("ru-RU", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(Number(amount) || 0);
    if (cur.position === "before") return cur.symbol + num;
    return num + "\u00a0" + cur.symbol;
  }

  function formatCount(n) {
    return new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 1 }).format(Number(n) || 0);
  }

  function splitDuration(ms) {
    var s = Math.floor(Math.max(0, ms) / 1000);
    return {
      days: Math.floor(s / 86400),
      hours: Math.floor((s % 86400) / 3600),
      mins: Math.floor((s % 3600) / 60),
      secs: s % 60
    };
  }

  function pad(n) { return String(n).padStart(2, "0"); }

  function formatHms(ms) {
    var t = splitDuration(ms);
    return pad(t.hours) + ":" + pad(t.mins) + ":" + pad(t.secs);
  }

  function consecutiveStreak(dateSet, todayIso) {
    var cursor = todayIso;
    if (!dateSet.has(cursor)) {
      cursor = addDays(cursor, -1);
      if (!dateSet.has(cursor)) return 0;
    }
    var n = 0;
    while (dateSet.has(cursor)) {
      n += 1;
      cursor = addDays(cursor, -1);
    }
    return n;
  }

  function collectJournalDates(state) {
    var set = new Set();
    (state.journal || []).forEach(function (entry) {
      if (entry && entry.date && entry.text && String(entry.text).trim().length >= 8) {
        set.add(entry.date);
      }
    });
    return set;
  }

  function collectCheckinDates(state) {
    var set = new Set();
    (state.checkins || []).forEach(function (entry) {
      if (entry && entry.date) set.add(entry.date);
    });
    return set;
  }

  function journalStreak(state, now) {
    return consecutiveStreak(collectJournalDates(state), localDate(new Date(now)));
  }

  function checkinStreak(state, now) {
    return consecutiveStreak(collectCheckinDates(state), localDate(new Date(now)));
  }

  function earnedBadgeIds(state, now) {
    return BADGES.filter(function (badge) {
      try { return !!badge.when(state, now); }
      catch (e) { return false; }
    }).map(function (badge) { return badge.id; });
  }

  function mergeBadges(existing, earned) {
    var have = new Set();
    (existing || []).forEach(function (id) { have.add(id); });
    (earned || []).forEach(function (id) { have.add(id); });
    return BADGES.map(function (b) { return b.id; }).filter(function (id) { return have.has(id); });
  }

  function validTime(hhmm) {
    return /^([01]\d|2[0-3]):[0-5]\d$/.test(String(hhmm || ""));
  }

  function withinMinutes(now, hhmm, windowMin) {
    if (!validTime(hhmm)) return false;
    var parts = hhmm.split(":").map(Number);
    var target = new Date(now.getTime());
    target.setHours(parts[0], parts[1], 0, 0);
    return Math.abs(now.getTime() - target.getTime()) <= windowMin * 60000;
  }

  function triggerLabel(id) {
    for (var i = 0; i < TRIGGERS.length; i++) {
      if (TRIGGERS[i].id === id) return TRIGGERS[i].label;
    }
    if (id === "other") return "Другое";
    return id;
  }

  function defaultTriggerReminders(ids) {
    return (ids || []).map(function (id) {
      return { id: id, time: TRIGGER_DEFAULT_TIME[id] || "12:00" };
    });
  }

  function usageCopy(dep) {
    if (dep === "cigarettes") {
      return {
        puffs: "Сигарет в день, примерно",
        pods: "Пачек в неделю",
        ml: "Можно оставить пустым",
        cost: "Цена одной пачки",
        hideMl: true
      };
    }
    if (dep === "both") {
      return {
        puffs: "Затяжек и сигарет в день, примерно вместе",
        pods: "Подов или пачек в неделю",
        ml: "Мл жидкости в неделю, если есть вейп",
        cost: "Цена одной такой единицы",
        hideMl: false
      };
    }
    return {
      puffs: "Затяжек в день, примерно",
      pods: "Подов или флаконов в неделю",
      ml: "Мл жидкости в неделю, если считаешь так",
      cost: "Цена одного пода или флакона",
      hideMl: false
    };
  }

  function unitWord(dep, n) {
    var value = Math.abs(Number(n) || 0);
    var integer = Math.abs(value - Math.round(value)) < 0.05;
    if (!integer) {
      if (dep === "cigarettes") return "пачки";
      if (dep === "both") return "единицы";
      return "пода";
    }
    var k = Math.round(value);
    if (dep === "cigarettes") return plural(k, "пачка", "пачки", "пачек");
    if (dep === "both") return plural(k, "единица", "единицы", "единиц");
    return plural(k, "под", "пода", "подов");
  }

  function puffWord(dep, n) {
    var k = Math.round(Math.abs(Number(n) || 0));
    if (dep === "cigarettes") return plural(k, "сигарета", "сигареты", "сигарет");
    return plural(k, "затяжка", "затяжки", "затяжек");
  }

  function icsEscape(value) {
    return String(value || "")
      .replace(/\\/g, "\\\\")
      .replace(/\r\n|\n|\r/g, "\\n")
      .replace(/;/g, "\\;")
      .replace(/,/g, "\\,");
  }

  function foldLine(line) {
    var enc = new TextEncoder();
    var parts = [];
    var buf = "";
    var bytes = 0;
    var max = 73;
    for (var i = 0; i < line.length; i++) {
      var ch = line.charAt(i);
      var b = enc.encode(ch).length;
      if (buf && bytes + b > max) {
        parts.push(buf);
        buf = ch;
        bytes = b;
      } else {
        buf += ch;
        bytes += b;
      }
    }
    if (buf) parts.push(buf);
    return parts.map(function (part, index) {
      return index === 0 ? part : " " + part;
    }).join("\r\n");
  }

  function icsLocal(date) {
    return (
      date.getFullYear() +
      pad(date.getMonth() + 1) +
      pad(date.getDate()) +
      "T" +
      pad(date.getHours()) +
      pad(date.getMinutes()) +
      "00"
    );
  }

  function icsStamp(date) {
    return (
      date.getUTCFullYear() +
      pad(date.getUTCMonth() + 1) +
      pad(date.getUTCDate()) +
      "T" +
      pad(date.getUTCHours()) +
      pad(date.getUTCMinutes()) +
      pad(date.getUTCSeconds()) +
      "Z"
    );
  }

  function buildIcs(events, now) {
    var stamp = icsStamp(now || new Date());
    var lines = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Svoboden//RU",
      "CALSCALE:GREGORIAN",
      "METHOD:PUBLISH",
      "X-WR-CALNAME:Свободен"
    ];
    (events || []).forEach(function (event) {
      if (!validTime(event.time)) return;
      var parts = event.time.split(":").map(Number);
      var start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), parts[0], parts[1], 0);
      var end = new Date(start.getTime() + 15 * 60000);
      var block = [
        "BEGIN:VEVENT",
        "UID:svoboden-" + event.id + "@svoboden.local",
        "DTSTAMP:" + stamp,
        "DTSTART:" + icsLocal(start),
        "DTEND:" + icsLocal(end),
        "RRULE:FREQ=DAILY",
        "SUMMARY:" + icsEscape(event.summary),
        "DESCRIPTION:" + icsEscape(event.description),
        "BEGIN:VALARM",
        "TRIGGER:PT0S",
        "ACTION:DISPLAY",
        "DESCRIPTION:" + icsEscape(event.summary),
        "END:VALARM",
        "END:VEVENT"
      ];
      block.forEach(function (line) { lines.push(line); });
    });
    lines.push("END:VCALENDAR");
    return lines.map(foldLine).join("\r\n") + "\r\n";
  }

  function msUntilNextDay(now) {
    var next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    return Math.max(0, next.getTime() - now.getTime());
  }

  function formatCountdown(ms) {
    var s = Math.floor(Math.max(0, ms) / 1000);
    var h = Math.floor(s / 3600);
    var m = Math.floor((s % 3600) / 60);
    var sec = s % 60;
    return h + " ч " + pad(m) + " мин " + pad(sec) + " с";
  }

  window.SvobodenLogic = {
    CURRENCIES: CURRENCIES,
    TRIGGERS: TRIGGERS,
    TRIGGER_DEFAULT_TIME: TRIGGER_DEFAULT_TIME,
    GENDERS: GENDERS,
    DEPS: DEPS,
    PHASES: PHASES,
    BADGES: BADGES.map(function (b) { return { id: b.id, name: b.name, desc: b.desc }; }),
    localDate: localDate,
    parseLocalDate: parseLocalDate,
    addDays: addDays,
    dayDiff: dayDiff,
    lessonUnlockDate: lessonUnlockDate,
    lessonAvailable: lessonAvailable,
    weeklyCost: weeklyCost,
    moneySaved: moneySaved,
    puffsAvoided: puffsAvoided,
    podsAvoided: podsAvoided,
    mlAvoided: mlAvoided,
    calendarDayNumber: calendarDayNumber,
    phaseForDay: phaseForDay,
    tipForDay: tipForDay,
    levelForXp: levelForXp,
    plural: plural,
    formatMoney: formatMoney,
    formatCount: formatCount,
    splitDuration: splitDuration,
    formatHms: formatHms,
    quitElapsed: quitElapsed,
    consecutiveStreak: consecutiveStreak,
    collectJournalDates: collectJournalDates,
    collectCheckinDates: collectCheckinDates,
    journalStreak: journalStreak,
    checkinStreak: checkinStreak,
    earnedBadgeIds: earnedBadgeIds,
    mergeBadges: mergeBadges,
    validTime: validTime,
    withinMinutes: withinMinutes,
    triggerLabel: triggerLabel,
    defaultTriggerReminders: defaultTriggerReminders,
    usageCopy: usageCopy,
    unitWord: unitWord,
    puffWord: puffWord,
    buildIcs: buildIcs,
    msUntilNextDay: msUntilNextDay,
    formatCountdown: formatCountdown,
    icsEscape: icsEscape
  };
})();
