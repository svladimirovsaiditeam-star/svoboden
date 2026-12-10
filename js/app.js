/* Interface for «Свободен». Classic script, no build. */
(function () {
  var L = window.SvobodenLogic;
  var C = window.CONTENT;
  var Store = window.SvobodenStore;
  var app = document.getElementById("app");

  var state = Store.load();
  var toast = "";
  var toastTimer = null;
  var saveTimer = null;
  var sos = null;
  var formError = "";
  var preserveScroll = false;
  var disclaimerChecked = false;
  var ritualForm = { c1: false, c2: false, c3: false, when: "" };
  var relapseForm = { note: "", ok: false };
  var checkDraft = null;
  var profileForm = null;
  var resetArmed = false;
  var resetText = "";
  var dailyNote = "";
  var dailyNoteDay = "";
  var lastRoute = "";

  var MOODS = [
    { v: 1, label: "Тяжело" },
    { v: 2, label: "Так себе" },
    { v: 3, label: "Ровно" },
    { v: 4, label: "Спокойно" },
    { v: 5, label: "Легко" }
  ];

  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  function parseNum(value) {
    var raw = String(value == null ? "" : value).trim().replace(",", ".");
    if (!raw) return NaN;
    return Number(raw);
  }

  function go(path) {
    var next = "#" + path;
    if (location.hash === next) render();
    else location.hash = next;
  }

  function parseRoute() {
    var raw = (location.hash || "#/today").replace(/^#/, "");
    if (raw.charAt(0) === "/") raw = raw.slice(1);
    var parts = raw.split("/").filter(Boolean);
    return { name: parts[0] || "today", rest: parts.slice(1) };
  }

  function persist() {
    state.badges = L.mergeBadges(state.badges, L.earnedBadgeIds(state, Date.now()));
    Store.save(state);
  }

  function scheduleSave() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(persist, 280);
  }

  function grant(id, amount) {
    if (state.xpAwards[id]) return false;
    state.xpAwards[id] = amount;
    state.xp += amount;
    return true;
  }

  function flash(message) {
    toast = message;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toast = "";
      var node = document.getElementById("toast");
      if (node) node.remove();
    }, 3400);
  }

  function isStandalone() {
    return window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
  }

  function todayIso() { return L.localDate(new Date()); }

  function lessonRecord(id) {
    var key = String(id);
    if (!state.prep.lessons) state.prep.lessons = {};
    if (!state.prep.lessons[key]) {
      state.prep.lessons[key] = {
        journal: "",
        picked: [null, null, null],
        solved: [false, false, false],
        wrong: 0,
        completedAt: null
      };
    }
    var rec = state.prep.lessons[key];
    if (!rec.picked || rec.picked.length !== 3) rec.picked = [null, null, null];
    if (!rec.solved || rec.solved.length !== 3) rec.solved = [false, false, false];
    return rec;
  }

  function lessonDone(id) {
    var rec = state.prep.lessons && state.prep.lessons[String(id)];
    return !!(rec && rec.completedAt);
  }

  function doneCount() {
    var n = 0;
    for (var i = 1; i <= 7; i++) if (lessonDone(i)) n += 1;
    return n;
  }

  function nextLesson() {
    var today = todayIso();
    for (var i = 1; i <= 7; i++) {
      if (!lessonDone(i)) return { id: i, available: L.lessonAvailable(state, i, today) };
    }
    return null;
  }

  function upsertJournal(source, text) {
    var clean = String(text || "").trim().slice(0, 2000);
    if (clean.length < 8) return;
    for (var i = state.journal.length - 1; i >= 0; i--) {
      if (state.journal[i].source === source) {
        state.journal[i].text = clean;
        return;
      }
    }
    var now = new Date();
    state.journal.push({
      id: uid(),
      at: now.toISOString(),
      date: L.localDate(now),
      source: source,
      text: clean
    });
  }

  function humanDate(iso) {
    try {
      return new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long" }).format(L.parseLocalDate(iso));
    } catch (e) { return iso || ""; }
  }

  function humanDateTime(iso) {
    try {
      return new Intl.DateTimeFormat("ru-RU", {
        day: "numeric", month: "long", hour: "2-digit", minute: "2-digit"
      }).format(new Date(iso));
    } catch (e) { return iso || ""; }
  }

  function localInputValue(date) {
    var p = function (n) { return String(n).padStart(2, "0"); };
    return date.getFullYear() + "-" + p(date.getMonth() + 1) + "-" + p(date.getDate()) +
      "T" + p(date.getHours()) + ":" + p(date.getMinutes());
  }

  function icon(name) {
    var paths = {
      today: '<circle cx="12" cy="12" r="3.2"></circle><path d="M12 3v1.6M12 19.4V21M3 12h1.6M19.4 12H21M5.4 5.4l1.1 1.1M17.5 17.5l1.1 1.1M18.6 5.4l-1.1 1.1M6.5 17.5l-1.1 1.1"></path>',
      path: '<path d="M5 17l4-4 3 3 7-8"></path><path d="M14 8h5v5"></path>',
      progress: '<circle cx="12" cy="12" r="8"></circle><path d="M12 8v4.5l3 1.5"></path>',
      more: '<circle cx="6" cy="12" r="1.3" fill="currentColor" stroke="none"></circle><circle cx="12" cy="12" r="1.3" fill="currentColor" stroke="none"></circle><circle cx="18" cy="12" r="1.3" fill="currentColor" stroke="none"></circle>'
    };
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + paths[name] + "</svg>";
  }

  function prepBanner() {
    if (state.ritual && state.ritual.quitAt) return "";
    return '<aside class="banner"><strong>Пока идёт подготовка, вейпи как обычно.</strong><p>Не сокращай затяжки и не проверяй силу воли. Эти дни нужны, чтобы увидеть ловушку, а не чтобы терпеть.</p></aside>';
  }

  function toastHtml() {
    if (!toast) return "";
    return '<div id="toast" role="status">' + esc(toast) + "</div>";
  }

  function headerHtml() {
    var quitAt = state.ritual && state.ritual.quitAt;
    var right = quitAt
      ? '<span class="mini-clock" data-live="mini"></span>'
      : '<span class="mini-clock">' + doneCount() + " / 7</span>";
    return '<header class="top"><a class="brand" href="#/today"><span class="mark" aria-hidden="true"></span>Свободен</a>' + right + "</header>";
  }

  function tabbar(route) {
    function tab(href, name, label, svg) {
      var active = route.name === name ? " active" : "";
      var current = route.name === name ? ' aria-current="page"' : "";
      return '<a class="tab' + active + '" href="' + href + '"' + current + ">" + icon(svg) + "<span>" + label + "</span></a>";
    }
    var sosActive = route.name === "sos" ? " active" : "";
    return '<nav class="tabbar" aria-label="Разделы">' +
      tab("#/today", "today", "Сегодня", "today") +
      tab("#/journey", "journey", "Путь", "path") +
      '<a class="tab-sos' + sosActive + '" href="#/sos" aria-label="Помощь при тяге">SOS</a>' +
      tab("#/progress", "progress", "Прогресс", "progress") +
      tab("#/more", "more", "Ещё", "more") +
      "</nav>";
  }

  function frame(inner, route) {
    var tabs = !!route;
    var shellClass = tabs ? "shell" : "shell no-tabs";
    return '<div class="' + shellClass + '"><div class="view">' +
      (tabs ? headerHtml() : "") +
      '<div class="view-inner" data-screen="' + esc(route ? route.name : "gate") + '">' +
      toastHtml() + inner + "</div></div>" +
      (tabs ? tabbar(route) : "") + "</div>";
  }

  function notifySlots() {
    var reminders = state.settings.reminders;
    var prep = !(state.ritual && state.ritual.quitAt);
    var slots = [
      {
        id: "morning",
        time: reminders.morning,
        title: prep ? "Утренний урок" : "Утренняя отметка",
        body: prep
          ? "Открой «Свободен»: сегодняшний шаг подготовки."
          : "Отметь настроение и тягу. Это занимает полминуты."
      },
      {
        id: "evening",
        time: reminders.evening,
        title: "Вечерняя отметка",
        body: "Как прошёл день? Коротко запиши настроение и тягу."
      }
    ];
    (reminders.triggers || []).forEach(function (item) {
      if (!item.time) return;
      slots.push({
        id: "t-" + item.id,
        time: item.time,
        title: "Частое место: " + L.triggerLabel(item.id),
        body: "Если тянет — это волна, не приказ. Открой SOS."
      });
    });
    return slots;
  }

  function reminderBanner() {
    if (!state.profile) return "";
    var now = new Date();
    var hit = null;
    notifySlots().forEach(function (slot) {
      if (!hit && L.withinMinutes(now, slot.time, 30)) hit = slot;
    });
    if (!hit) return "";
    return '<aside class="banner soft"><strong>' + esc(hit.title) + "</strong><p>" + esc(hit.body) + "</p></aside>";
  }

  function chips(items, selected, action) {
    return '<div class="chips" role="group">' + items.map(function (item) {
      var on = selected.indexOf(item.id) >= 0;
      return '<button type="button" class="chip' + (on ? " on" : "") + '" data-action="' + action + '" data-id="' + esc(item.id) + '" aria-pressed="' + (on ? "true" : "false") + '">' + esc(item.label) + "</button>";
    }).join("") + "</div>";
  }

  function field(label, control) {
    return '<label class="field"><span>' + label + "</span>" + control + "</label>";
  }

  function textInput(name, value, opts) {
    opts = opts || {};
    return '<input data-field="' + name + '" type="text" value="' + esc(value) + '" inputmode="' + esc(opts.mode || "text") + '" placeholder="' + esc(opts.placeholder || "") + '" maxlength="' + (opts.max || 80) + '" autocomplete="' + esc(opts.auto || "off") + '" autocapitalize="' + esc(opts.cap || "off") + '">';
  }

  function refreshWeekHint() {
    var node = document.getElementById("week-hint");
    if (!node || !state.draft) return;
    var pods = parseNum(state.draft.podsPerWeek);
    var cost = parseNum(state.draft.costPerUnit);
    var week = (isFinite(pods) ? pods : 0) * (isFinite(cost) ? cost : 0);
    node.textContent = "Около " + L.formatMoney(week, state.draft.currency || "BYN") + " в неделю. Если цену не ведёшь — поставь 0.";
  }

  function ensureDraft() {
    if (!state.draft) {
      state.draft = {
        step: 1, name: "", age: "", gender: "", years: "", dependency: "vape",
        puffsPerDay: "", podsPerWeek: "", mlPerWeek: "", unitsPerMonth: "", mlPerUnit: "", costPerUnit: "", currency: "BYN",
        triggers: [], attempts: "", attemptsNote: "", reason: ""
      };
    }
    if (!Array.isArray(state.draft.triggers)) state.draft.triggers = [];
    return state.draft;
  }

  function validateStep(draft, step) {
    if (step === 1) {
      if (!String(draft.name || "").trim()) return "Как к тебе обращаться?";
    }
    if (step === 2) {
      var age = parseNum(draft.age);
      if (!isFinite(age) || age < 10 || age > 99) return "Укажи возраст числом.";
      if (!draft.gender) return "Выбери вариант. «Не указывать» тоже подходит.";
    }
    if (step === 3) {
      var years = parseNum(draft.years);
      if (draft.years === "" || !isFinite(years) || years < 0 || years > 70) return "Сколько лет с никотином? Можно 1.5.";
    }
    if (step === 4 && draft.dependency !== "cigarettes") {
      var upm = parseNum(draft.unitsPerMonth);
      var mpu = draft.mlPerUnit === "" || draft.mlPerUnit == null ? 0 : parseNum(draft.mlPerUnit);
      if (!isFinite(upm) || upm <= 0) return "Сколько флаконов или подов уходит в месяц? Хотя бы примерно.";
      if (!isFinite(mpu) || mpu < 0) return "Объём — число в мл или оставь пустым.";
    }
    if (step === 4 && draft.dependency === "cigarettes") {
      var puffs = parseNum(draft.puffsPerDay);
      var pods = parseNum(draft.podsPerWeek);
      var ml = draft.mlPerWeek === "" ? 0 : parseNum(draft.mlPerWeek);
      if (!isFinite(puffs) || puffs < 0) return "Затяжки — число, хотя бы примерно.";
      if (!isFinite(pods) || pods < 0) return "Сколько подов, флаконов или пачек в неделю?";
      if (!isFinite(ml) || ml < 0) return "Миллилитры — число или оставь пустым.";
      if (puffs <= 0 && pods <= 0) return "Нужна хотя бы одна цифра больше нуля: затяжки или расход в неделю.";
    }
    if (step === 5) {
      var cost = parseNum(draft.costPerUnit);
      if (!isFinite(cost) || cost < 0) return "Укажи цену. Если деньги не считаешь — поставь 0.";
      if (!L.CURRENCIES[draft.currency]) return "Выбери валюту.";
    }
    if (step === 6 && (!draft.triggers || !draft.triggers.length)) {
      return "Отметь хотя бы одно место, где рука тянется сама.";
    }
    if (step === 7) {
      if (draft.attempts !== "") {
        var attempts = parseNum(draft.attempts);
        if (!isFinite(attempts) || attempts < 0) return "Сколько попыток? Ноль тоже честный ответ.";
      }
    }
    if (step === 8 && String(draft.reason || "").trim().length < 8) {
      return "Напиши хотя бы пару слов, почему ты хочешь бросить.";
    }
    return "";
  }

  function profileFromDraft(draft) {
    return {
      name: String(draft.name).trim().slice(0, 40),
      age: Math.round(parseNum(draft.age)),
      gender: draft.gender || "skip",
      years: parseNum(draft.years) || 0,
      dependency: draft.dependency || "vape",
      puffsPerDay: parseNum(draft.puffsPerDay) || 0,
      podsPerWeek: parseNum(draft.podsPerWeek) || 0,
      mlPerWeek: draft.mlPerWeek === "" ? 0 : (parseNum(draft.mlPerWeek) || 0),
      costPerUnit: parseNum(draft.costPerUnit) || 0,
      currency: draft.currency || "BYN",
      triggers: draft.triggers.slice(),
      attempts: draft.attempts === "" ? 0 : Math.round(parseNum(draft.attempts) || 0),
      attemptsNote: String(draft.attemptsNote || "").slice(0, 1000),
      reason: String(draft.reason || "").trim().slice(0, 1000)
    };
  }

  function syncTriggerReminders(triggerIds) {
    var prev = {};
    (state.settings.reminders.triggers || []).forEach(function (item) { prev[item.id] = item.time; });
    state.settings.reminders.triggers = triggerIds.map(function (id) {
      var time = Object.prototype.hasOwnProperty.call(prev, id) ? prev[id] : (L.TRIGGER_DEFAULT_TIME[id] || "12:00");
      return { id: id, time: time };
    });
  }

  function disclaimerHtml() {
    var paras = C.disclaimer.paragraphs.map(function (p) { return "<p>" + esc(p) + "</p>"; }).join("");
    return '<div class="center"><div class="mark-lg" aria-hidden="true"></div></div>' +
      '<p class="kicker center">Личное приложение</p><h1 class="center">Свободен</h1>' +
      '<article class="card">' + paras + "</article>" +
      '<label class="check"><input type="checkbox" data-field="disclaimer" ' + (disclaimerChecked ? "checked" : "") + '><span>' + esc(C.disclaimer.checkbox) + "</span></label>" +
      '<button type="button" class="btn" data-action="accept-disclaimer"' + (disclaimerChecked ? "" : " disabled") + ">" + esc(C.disclaimer.button) + "</button>";
  }

  function onboardHtml() {
    var draft = ensureDraft();
    var step = draft.step;
    var titles = ["", "Как тебя зовут", "Возраст и пол", "Стаж", "Сколько уходит", "Деньги", "Где тянет", "Прошлые попытки", "Твоя причина", "Начинаем сегодня"];
    var body = "";
    var copy = L.usageCopy(draft.dependency || "vape");
    if (step === 1) {
      body = field("Имя", textInput("name", draft.name, { placeholder: "Например, Стас", auto: "given-name", cap: "words", max: 40 }));
    }
    if (step === 2) {
      body = field("Возраст", textInput("age", draft.age, { mode: "numeric", placeholder: "Например, 28", max: 3 })) +
        '<p class="label">Пол — только чтобы анкета была полной. Тексты одинаковые.</p>' +
        chips(L.GENDERS, draft.gender ? [draft.gender] : [], "set-gender");
    }
    if (step === 3) {
      body = field("Сколько лет вейпишь или куришь", textInput("years", draft.years, { mode: "decimal", placeholder: "Например, 4 или 1.5", max: 6 })) +
        '<p class="label">Что это сейчас</p>' +
        chips(L.DEPS, [draft.dependency || "vape"], "set-dep");
    }
    if (step === 4 && draft.dependency !== "cigarettes") {
      body = field("Сколько флаконов или подов уходит в месяц", textInput("unitsPerMonth", draft.unitsPerMonth, { mode: "decimal", placeholder: "Например, 6", max: 6 })) +
        field("Сколько мл в одном флаконе или поде", textInput("mlPerUnit", draft.mlPerUnit, { mode: "decimal", placeholder: "Можно пусто, например 30", max: 6 }));
    } else if (step === 4) {
      body = field(copy.puffs, textInput("puffsPerDay", draft.puffsPerDay, { mode: "decimal", placeholder: "Например, 150", max: 6 })) +
        field(copy.pods, textInput("podsPerWeek", draft.podsPerWeek, { mode: "decimal", placeholder: "Например, 2", max: 6 }));
      if (!copy.hideMl) {
        body += field(copy.ml, textInput("mlPerWeek", draft.mlPerWeek, { mode: "decimal", placeholder: "Можно пусто", max: 6 }));
      }
    }
    if (step === 5) {
      var pods = parseNum(draft.podsPerWeek);
      var cost = parseNum(draft.costPerUnit);
      var week = (isFinite(pods) ? pods : 0) * (isFinite(cost) ? cost : 0);
      body = field(copy.cost, textInput("costPerUnit", draft.costPerUnit, { mode: "decimal", placeholder: "Например, 15", max: 10 })) +
        '<p class="label">Валюта</p>' +
        chips(Object.keys(L.CURRENCIES).map(function (id) { return { id: id, label: L.CURRENCIES[id].label }; }), [draft.currency || "BYN"], "set-currency") +
        '<p class="hint" id="week-hint">Около ' + esc(L.formatMoney(week, draft.currency || "BYN")) + " в неделю. Если цену не ведёшь — поставь 0.</p>";
    }
    if (step === 6) {
      body = "<p>Отметь всё, где рука тянется сама. Потом из этого соберём напоминания.</p>" +
        chips(L.TRIGGERS, draft.triggers, "toggle-trigger");
    }
    if (step === 7) {
      body = field("Сколько раз уже пытался остановиться", textInput("attempts", draft.attempts, { mode: "numeric", placeholder: "0, если ни разу", max: 4 })) +
        field("Что тогда происходило — по желанию", '<textarea data-field="attemptsNote" maxlength="1000">' + esc(draft.attemptsNote) + "</textarea>");
    }
    if (step === 8) {
      body = "<p>Напиши своими словами, почему ты хочешь бросить вейп. Приложение будет показывать эту причину, когда захочется затянуться.</p>" +
        '<p class="hint">Например: «Хочу нормально дышать на тренировке», «Не хочу, чтобы сын видел меня с вейпом», «Надоело тратить деньги и зависеть от зарядки и подов».</p>' +
        field("Почему ты хочешь бросить", '<textarea data-field="reason" maxlength="1000">' + esc(draft.reason) + "</textarea>");
    }
    if (step === 9) {
      var profile = profileFromDraft(draft);
      var triggers = profile.triggers.map(L.triggerLabel).join(", ");
      body = '<article class="card"><p><b>' + esc(profile.name) + "</b>, " + esc(String(profile.age)) + "</p>" +
        "<p>" + esc(L.DEPS.filter(function (d) { return d.id === profile.dependency; })[0].label) +
        ", около " + esc(String(profile.years)) + " лет</p>" +
        (profile.dependency !== "cigarettes"
          ? "<p>Около " + esc(String(draft.unitsPerMonth)) + " флаконов или подов в месяц" + (draft.mlPerUnit ? " по " + esc(String(draft.mlPerUnit)) + " мл" : "") + "</p>"
          : "<p>" + esc(L.formatCount(profile.puffsPerDay)) + " " + esc(L.puffWord(profile.dependency, profile.puffsPerDay)) +
        " в день · " + esc(L.formatCount(profile.podsPerWeek)) + " " + esc(L.unitWord(profile.dependency, profile.podsPerWeek)) + " в неделю</p>") +
        "<p>Около " + esc(L.formatMoney(L.weeklyCost(profile), profile.currency)) + " в неделю</p>" +
        "<p>" + esc(triggers) + "</p>" +
        '<p class="quote">' + esc(profile.reason) + "</p></article>" +
        "<p>С сегодняшнего дня начнётся подготовка: 7 уроков, по одному в календарный день. В эти дни вейпи как обычно. Сокращать затяжки и терпеть не нужно. Ритуал последней затяжки будет после седьмого урока.</p>";
    }
    var back = step > 1 ? '<button type="button" class="btn secondary" data-action="onboard-back">Назад</button>' : "";
    var nextLabel = step === 9 ? "Начать подготовку сегодня" : "Дальше";
    return '<p class="kicker">Шаг ' + step + " из 9</p><h1>" + esc(titles[step]) + "</h1>" +
      '<div class="progress-top" aria-hidden="true"><span style="width:' + Math.round(step / 9 * 100) + '%"></span></div>' +
      '<form data-form="onboard">' + body +
      '<p class="form-error" role="alert">' + esc(formError) + "</p>" +
      '<button type="submit" class="btn">' + nextLabel + "</button>" + back + "</form>";
  }

  function installLine() {
    if (isStandalone()) return "";
    return '<p class="hint"><a href="#/about">Как поставить на экран «Домой»</a> — в Safari, без магазина приложений.</p>';
  }

  function reasonCard() {
    if (!state.profile || !state.profile.reason) return "";
    return '<article class="card"><p class="kicker">Твоя причина</p><p class="quote">' + esc(state.profile.reason) + "</p></article>";
  }

  function todayHtml() {
    var profile = state.profile;
    var quitAt = state.ritual && state.ritual.quitAt;
    var html = '<p class="hello">Привет, ' + esc(profile.name) + "</p>" + prepBanner() + reminderBanner() + installLine();
    if (!quitAt) html += prepToday();
    else html += postToday();
    html += reasonCard();
    return html;
  }

  function prepToday() {
    var next = nextLesson();
    var html = '<p class="kicker">Подготовка · ' + doneCount() + " из 7</p>";
    if (!next) {
      html += "<h1>Пора поставить границу</h1><p>Семь уроков отмечены. Ритуал — спокойное «я свободен», не экзамен.</p>" +
        '<a class="btn" href="#/ritual">Ритуал последней затяжки</a>';
      return html;
    }
    var lesson = C.lessons[next.id - 1];
    if (next.available) {
      var rec = lessonRecord(next.id);
      var started = !!(rec.journal || rec.picked.some(function (x) { return x !== null; }));
      html += "<h1>Сегодняшний урок</h1>" +
        '<article class="card hero"><p class="kicker">Урок ' + next.id + " открыт</p><h2>" + esc(lesson.title) + "</h2><p>" + esc(lesson.paragraphs[0]) + "</p>" +
        '<a class="btn" href="#/lesson/' + next.id + '">' + (started ? "Продолжить урок" : "Открыть урок") + "</a></article>";
    } else {
      var when = L.lessonUnlockDate(state.prep.startedOn, next.id);
      html += "<h1>На сегодня достаточно</h1>" +
        '<article class="card"><p class="kicker">Следующий урок</p><h2>' + esc(lesson.title) + "</h2>" +
        "<p>Откроется " + esc(humanDate(when)) + ", после полуночи. Спешить не нужно: вейпи как обычно и замечай.</p>" +
        '<p class="clock-sub" data-live="countdown"></p></article>' +
        '<p class="hint">Если проверяешь приложение, уроки можно открыть раньше в разделе «Ещё».</p>';
    }
    html += '<a class="btn secondary" href="#/journey">Весь путь</a>';
    return html;
  }

  function syncDailyNote() {
    var today = todayIso();
    if (dailyNoteDay !== today) {
      dailyNoteDay = today;
      var task = state.dailyTasks[today];
      dailyNote = task && task.note ? task.note : "";
    }
  }

  function checkinLine(slot) {
    var today = todayIso();
    var found = (state.checkins || []).filter(function (item) { return item.date === today && item.slot === slot; })[0];
    var label = slot === "morning" ? "Утро" : "Вечер";
    if (!found) {
      return '<a class="btn" href="#/checkin/' + slot + '">Отметить: ' + label.toLowerCase() + "</a>";
    }
    var mood = MOODS.filter(function (m) { return m.v === found.mood; })[0];
    return '<p>' + label + ": " + esc(mood ? mood.label.toLowerCase() : "") + ", тяга " + esc(String(found.craving)) + "/10. " +
      '<a href="#/checkin/' + slot + '">Изменить</a></p>';
  }

  function postToday() {
    syncDailyNote();
    var now = Date.now();
    var day = L.calendarDayNumber(state.ritual.quitAt, now);
    var phaseId = L.phaseForDay(day);
    var phase = L.PHASES[phaseId];
    var tip = L.tipForDay(C.tips, day);
    var today = todayIso();
    var task = state.dailyTasks[today];
    var split = L.splitDuration(L.quitElapsed(state, now));
    var places = state.profile.triggers.map(L.triggerLabel).join(", ");
    var html = '<p class="kicker">' + esc(phase.title) + " · день " + day + "</p><h1>" + esc(phase.subtitle) + "</h1>" +
      '<div class="clock-hero"><div class="clock-num" data-live="days">' + split.days + '</div><div class="clock-unit" data-live="days-word">' +
      esc(L.plural(split.days, "день", "дня", "дней")) + '</div><div class="clock-sub" data-live="hms">' + esc(L.formatHms(L.quitElapsed(state, now))) + "</div></div>";
    if (state.ritual.disposed === "soon") {
      html += '<article class="card"><h2>Убери крючок сегодня</h2><p>Устройство и запасы ещё не отмечены как убранные. Свободному человеку нечего доставать вечером.</p>' +
        '<button type="button" class="btn" data-action="disposed" data-kind="done">Готово: я убрал</button></article>';
    }
    html += '<article class="card hero"><p class="kicker">Практика дня</p><h2>' + esc(tip.title) + "</h2><p>" + esc(tip.text) + "</p><p class=\"prompt\">" + esc(tip.task) + "</p>" +
      '<label class="field"><span>Заметка, если хочется</span><textarea id="daily-note" data-field="daily-note" maxlength="2000">' + esc(dailyNote) + "</textarea></label>" +
      (task ? '<p class="done-note">На сегодня отмечено.</p>' : '<button type="button" class="btn" data-action="daily-done">Сделал практику дня</button>') +
      "</article>";
    html += '<section class="card"><h2>Отметки</h2>' + checkinLine("morning") + checkinLine("evening") + "</section>";
    if (places) html += '<p class="hint">Твои частые места: ' + esc(places) + ". Если накроет — кнопка SOS внизу.</p>";
    html += '<a class="btn quiet" href="#/relapse">Был срыв</a>';
    return html;
  }

  function journeyHtml() {
    var today = todayIso();
    var html = prepBanner() + "<h1>Семь дней подготовки</h1>" +
      "<p>Урок открывается раз в календарный день, начиная с сегодня. Если пропустишь день, ничего не сгорает — можно наверстать.</p>";
    if (state.settings.earlyUnlock) html += '<p class="hint">Сейчас включено раннее открытие уроков.</p>';
    html += '<ol class="path">';
    C.lessons.forEach(function (lesson) {
      var open = L.lessonAvailable(state, lesson.id, today);
      var done = lessonDone(lesson.id);
      var cls = done ? "done" : (open ? "now" : "locked");
      var status = done ? "Отмечен" : (open ? "Открыт" : "Откроется " + humanDate(L.lessonUnlockDate(state.prep.startedOn, lesson.id)));
      html += '<li class="' + cls + '"><span class="dot" aria-hidden="true"></span>';
      if (open || done) {
        html += '<a href="#/lesson/' + lesson.id + '"><b>Урок ' + lesson.id + ". " + esc(lesson.title) + "</b><br><span class=\"muted\">" + esc(status) + "</span></a>";
      } else {
        html += '<div class="node"><b>Урок ' + lesson.id + ". " + esc(lesson.title) + '</b><br><span class="muted">' + esc(status) + "</span></div>";
      }
      html += "</li>";
    });
    var ritualOpen = lessonDone(7);
    var ritualDone = !!(state.ritual && state.ritual.quitAt);
    html += '<li class="' + (ritualDone ? "done" : (ritualOpen ? "now" : "locked")) + '"><span class="dot"></span>';
    if (ritualOpen) {
      html += '<a href="#/ritual"><b>Ритуал последней затяжки</b><br><span class="muted">' + (ritualDone ? "Состоялся" : "Открыт") + "</span></a>";
    } else {
      html += '<div class="node"><b>Ритуал последней затяжки</b><br><span class="muted">После седьмого урока</span></div>';
    }
    html += "</li></ol>";
    return html;
  }

  function lessonHtml(id) {
    var lesson = C.lessons.filter(function (item) { return item.id === id; })[0];
    if (!lesson) return "<h1>Такого урока нет</h1>";
    var today = todayIso();
    var open = L.lessonAvailable(state, id, today);
    var html = '<a class="back" href="#/journey">К пути</a>' + prepBanner();
    if (!open) {
      var when = L.lessonUnlockDate(state.prep.startedOn, id);
      return html + '<p class="kicker">Урок ' + id + "</p><h1>" + esc(lesson.title) + "</h1>" +
        "<p>Этот урок откроется " + esc(humanDate(when)) + ".</p>" +
        "<p>Пока можно жить и вейпить как обычно. Раннее открытие есть в «Ещё» — только если проверяешь приложение.</p>";
    }
    var rec = lessonRecord(id);
    var done = !!rec.completedAt;
    html += '<p class="kicker">Урок ' + id + " из 7</p><h1>" + esc(lesson.title) + "</h1>";
    lesson.paragraphs.forEach(function (paragraph) { html += "<p>" + esc(paragraph) + "</p>"; });
    html += '<section class="card task"><h2>' + esc(lesson.task.title) + "</h2><p>" + esc(lesson.task.text) + '</p><p class="prompt">' + esc(lesson.task.prompt) + "</p>" +
      '<textarea data-field="lesson-journal" data-lesson="' + id + '" maxlength="2000">' + esc(rec.journal) + "</textarea></section>";
    html += '<section class="quiz"><h2>Три вопроса</h2><p class="muted">Это не экзамен. Ошибиться можно.</p>';
    lesson.quiz.forEach(function (question, qi) {
      var solved = !!rec.solved[qi];
      var picked = rec.picked[qi];
      html += '<article class="card q"><p class="q-title">' + (qi + 1) + ". " + esc(question.q) + "</p>";
      question.options.forEach(function (option, oi) {
        var cls = "option";
        if ((solved || done) && oi === question.correct) cls += " right";
        else if (picked === oi && !solved) cls += " wrong";
        var disabled = (solved || done) ? " disabled" : "";
        html += '<button type="button" class="' + cls + '" data-action="quiz" data-lesson="' + id + '" data-q="' + qi + '" data-i="' + oi + '"' + disabled + ">" + esc(option) + "</button>";
      });
      if (picked !== null && picked !== undefined) html += '<p class="explain">' + esc(question.explain) + "</p>";
      html += "</article>";
    });
    html += "</section>";
    if (!done) {
      html += '<p class="form-error" role="alert">' + esc(formError) + "</p>" +
        '<button type="button" class="btn" data-action="complete-lesson" data-id="' + id + '">Завершить урок</button>';
    } else {
      html += '<p class="done-note">Урок отмечен. Можно перечитать в любой день.</p>';
      if (id === 7 && !(state.ritual && state.ritual.quitAt)) html += '<a class="btn" href="#/ritual">Перейти к ритуалу</a>';
      else html += '<a class="btn secondary" href="#/today">На сегодня</a>';
    }
    return html;
  }

  function ritualHtml() {
    var html = '<a class="back" href="#/journey">К пути</a>';
    if (!lessonDone(7)) {
      return html + "<h1>Сначала седьмой урок</h1><p>Ритуал открывается после него. До тех пор вейпи как обычно.</p>";
    }
    if (state.ritual.quitAt && state.ritual.disposed) {
      return html + "<h1>Граница уже стоит</h1><p>Последняя затяжка: " + esc(humanDateTime(state.ritual.quitAt)) + ".</p>" +
        '<a class="btn" href="#/today">На сегодня</a>';
    }
    if (state.ritual.quitAt && !state.ritual.disposed) {
      return html + "<h1>Убери крючок</h1>" +
        C.ritual.paragraphs.slice(3).map(function (p) { return "<p>" + esc(p) + "</p>"; }).join("") +
        '<button type="button" class="btn" data-action="disposed" data-kind="done">Я убрал устройство и запасы</button>' +
        '<button type="button" class="btn secondary" data-action="disposed" data-kind="soon">Уберу в ближайший час</button>';
    }
    if (!ritualForm.when) ritualForm.when = localInputValue(new Date());
    html += '<p class="kicker">После подготовки</p><h1>' + esc(C.ritual.title) + "</h1>";
    C.ritual.paragraphs.forEach(function (p) { html += "<p>" + esc(p) + "</p>"; });
    html += '<form data-form="ritual">';
    C.ritual.checks.forEach(function (item) {
      html += '<label class="check"><input type="checkbox" data-action="ritual-check" data-key="' + item.id + '"' + (ritualForm[item.id] ? " checked" : "") + "><span>" + esc(item.text) + "</span></label>";
    });
    html += field("Время последней затяжки", '<input data-field="ritual-when" type="datetime-local" value="' + esc(ritualForm.when) + '" max="' + esc(localInputValue(new Date())) + '">');
    html += '<p class="hint">Если она уже была раньше сегодня — поставь то время, не будущее.</p>';
    html += '<p class="form-error" role="alert">' + esc(formError) + "</p>";
    html += '<button type="submit" class="btn">Это была последняя затяжка</button></form>';
    return html;
  }

  function levelCard() {
    var level = L.levelForXp(state.xp || 0);
    var next = level.next
      ? "<p>Ещё " + esc(String(level.next.min - (state.xp || 0))) + " XP до «" + esc(level.next.name) + "».</p>"
      : "<p>Верхний уровень. Дальше идут только дни и значки срока.</p>";
    return '<article class="card"><p class="kicker">Уровень ' + level.index + " из " + level.total + "</p><h2>" + esc(level.current.name) + "</h2>" +
      '<div class="bar" aria-hidden="true"><span style="width:' + Math.round(level.ratio * 100) + '%"></span></div>' +
      "<p>" + esc(String(state.xp || 0)) + " XP. Уровень — про участие. Значки срока — про время.</p>" + next + "</article>";
  }

  function badgesHtml() {
    var have = {};
    (state.badges || []).forEach(function (id) { have[id] = true; });
    return L.BADGES.map(function (badge) {
      var on = !!have[badge.id];
      return '<li class="badge' + (on ? " on" : "") + '"><b>' + (on ? "✓ " : "") + esc(badge.name) + "</b><span>" + esc(badge.desc) + "</span></li>";
    }).join("");
  }

  function progressHtml() {
    var profile = state.profile;
    var quitAt = state.ritual && state.ritual.quitAt;
    var now = Date.now();
    var html = "<h1>Свобода</h1>";
    if (!quitAt) {
      html += '<div class="clock-hero"><div class="clock-num">' + doneCount() + '</div><div class="clock-unit">уроков из 7</div></div>' +
        "<p>Таймер начнётся в момент ритуала. Сейчас неделя стоит около " + esc(L.formatMoney(L.weeklyCost(profile), profile.currency)) + ".</p>";
    } else {
      var ms = L.quitElapsed(state, now);
      var split = L.splitDuration(ms);
      html += '<div class="clock-hero"><div class="clock-num" data-live="days">' + split.days + '</div>' +
        '<div class="clock-unit" data-live="days-word">' + esc(L.plural(split.days, "день", "дня", "дней")) + "</div>" +
        '<div class="clock-sub" data-live="hms">' + esc(L.formatHms(ms)) + "</div>" +
        '<p class="hint">С ' + esc(humanDateTime(quitAt)) + "</p></div>";
      var puffs = L.puffsAvoided(profile, quitAt, now);
      var pods = L.podsAvoided(profile, quitAt, now);
      html += '<div class="stats">' +
        '<div class="stat"><b data-live="money">' + esc(L.formatMoney(L.moneySaved(profile, quitAt, now), profile.currency)) + "</b><small>не потрачено</small></div>" +
        '<div class="stat"><b><span data-live="pods">' + esc(L.formatCount(pods)) + "</span></b><small>" + esc(L.unitWord(profile.dependency, pods)) + " не куплено</small></div>" +
        (profile.puffsPerDay > 0 ? '<div class="stat"><b><span data-live="puffs">' + esc(L.formatCount(puffs)) + "</span></b><small>" + esc(L.puffWord(profile.dependency, puffs)) + " не сделано</small></div>" : "") +
        (profile.mlPerWeek > 0
          ? '<div class="stat"><b><span data-live="ml">' + esc(L.formatCount(L.mlAvoided(profile, quitAt, now))) + "</span></b><small>мл не ушло</small></div>"
          : "") +
        "</div>";
    }
    html += levelCard();
    var checkStreak = L.checkinStreak(state, now);
    var noteStreak = L.journalStreak(state, now);
    html += "<p>Серия отметок: <b>" + checkStreak + "</b> " + esc(L.plural(checkStreak, "день", "дня", "дней")) +
      ". Серия дневника: <b>" + noteStreak + "</b> " + esc(L.plural(noteStreak, "день", "дня", "дней")) + ".</p>";
    if ((state.relapses || []).length) {
      html += "<p class=\"hint\">Срывов отмечено: " + state.relapses.length + ". Значки и опыт на месте. Таймер считает текущую свободу.</p>";
    }
    html += "<h2>Значки</h2><ul class=\"badge-grid\" id=\"badge-grid\">" + badgesHtml() + "</ul>";
    if (quitAt) {
      html += "<h2>Ориентиры самочувствия</h2><p class=\"hint\">" + esc(C.milestonesNote) + "</p><ol class=\"miles\">";
      var nextMarked = false;
      C.milestones.forEach(function (item) {
        var reached = ms >= item.hours * 3600000;
        var cls = reached ? "reached" : (!nextMarked ? "next" : "");
        if (!reached && !nextMarked) nextMarked = true;
        html += '<li class="' + cls + '"><strong>' + esc(item.title) + "</strong><p>" + esc(item.text) + "</p></li>";
      });
      html += "</ol>";
      html += '<a class="btn quiet" href="#/relapse">Был срыв</a>';
    } else {
      html += '<p class="hint">Ориентиры самочувствия появятся после ритуала. До него тело ещё на привычной дозе.</p>';
    }
    return html;
  }

  function freshSos() {
    var first = (state.profile.triggers && state.profile.triggers[0]) || "other";
    return {
      mode: "breath",
      endsAt: Date.now() + 60000,
      breathDone: false,
      card: 0,
      trigger: first,
      craving: 6,
      note: ""
    };
  }

  function ensureSos() {
    if (!sos) sos = freshSos();
    if (sos.mode === "breath" && sos.endsAt <= Date.now()) {
      sos.mode = "cards";
      sos.breathDone = true;
    }
    return sos;
  }

  function sosHtml() {
    var session = ensureSos();
    var html = "<h1>Волна тяги</h1>";
    if (session.mode === "breath") {
      html += '<div class="orb-wrap"><div class="orb in" id="orb"><span id="sos-left">60</span></div><p id="breath-label">Вдох</p></div>' +
        "<p>Минута. Вдох на четыре, пауза на четыре, выдох на шесть. Волна — ощущение, не приказ.</p>" +
        '<button type="button" class="btn quiet" data-action="sos-skip">Слова сразу</button>';
    } else if (session.mode === "cards") {
      var card = C.sosCards[session.card] || C.sosCards[0];
      html += '<article class="card sos-card"><p>' + esc(card) + "</p></article>";
      html += '<div class="dots">' + C.sosCards.map(function (_, index) {
        return '<span class="' + (index === session.card ? "on" : "") + '"></span>';
      }).join("") + "</div>";
      html += '<div class="row-2"><button type="button" class="btn secondary" data-action="sos-prev">Назад</button>' +
        '<button type="button" class="btn secondary" data-action="sos-next">Дальше</button></div>' +
        '<button type="button" class="btn" data-action="sos-log">Записать волну</button>';
    } else if (session.mode === "log") {
      var triggers = state.profile.triggers.map(function (id) {
        return { id: id, label: L.triggerLabel(id) };
      }).concat([{ id: "other", label: "Другое" }]);
      html += "<p>Где накрыло и насколько громко. Это данные, не отчёт об ошибке.</p>" +
        '<p class="label">Место</p>' + chips(triggers, [session.trigger], "sos-trigger") +
        '<div class="range-row"><input data-field="sos-craving" type="range" min="0" max="10" step="1" value="' + esc(String(session.craving)) + '">' +
        '<b class="craving-val" id="craving-val">' + esc(String(session.craving)) + "</b></div>" +
        '<p class="hint">Тяга от 0 до 10</p>' +
        '<label class="field"><span>Что за мысль пришла — по желанию</span><textarea data-field="sos-note" maxlength="2000">' + esc(session.note) + "</textarea></label>" +
        '<button type="button" class="btn" data-action="save-sos">Сохранить и отпустить</button>';
    } else {
      html += '<article class="card"><h2>Ты не покормил ловушку</h2><p>Маленький монстр стал слабее. Волна записана.</p></article>' +
        '<a class="btn" href="#/today">На сегодня</a>';
    }
    return html;
  }

  function openCheckin(slot) {
    var today = todayIso();
    var existing = (state.checkins || []).filter(function (item) { return item.date === today && item.slot === slot; })[0];
    if (!checkDraft || checkDraft.slot !== slot) {
      checkDraft = {
        slot: slot,
        mood: existing ? existing.mood : 3,
        craving: existing ? existing.craving : 5,
        notes: existing && existing.notes ? existing.notes : ""
      };
    }
  }

  function checkinHtml(slot) {
    if (slot !== "morning" && slot !== "evening") slot = "morning";
    openCheckin(slot);
    var title = slot === "morning" ? "Утро" : "Вечер";
    var html = '<a class="back" href="#/today">На сегодня</a><p class="kicker">' + title + '</p><h1>Как ты сейчас</h1><p class="label">Настроение</p><div class="chips">';
    MOODS.forEach(function (mood) {
      var on = checkDraft.mood === mood.v;
      html += '<button type="button" class="chip' + (on ? " on" : "") + '" data-action="set-mood" data-mood="' + mood.v + '">' + esc(mood.label) + "</button>";
    });
    html += '</div><p class="label">Тяга</p><div class="range-row"><input data-field="check-craving" type="range" min="0" max="10" step="1" value="' + checkDraft.craving + '">' +
      '<b class="craving-val" id="craving-val">' + checkDraft.craving + "</b></div>" +
      '<form data-form="checkin"><label class="field"><span>Заметка</span><textarea data-field="check-notes" maxlength="2000">' + esc(checkDraft.notes) + "</textarea></label>" +
      '<button type="submit" class="btn">Сохранить</button></form>';
    return html;
  }

  function saveCheckin() {
    var today = todayIso();
    var slot = checkDraft.slot;
    var index = state.checkins.findIndex(function (item) { return item.date === today && item.slot === slot; });
    var entry = {
      date: today,
      slot: slot,
      mood: checkDraft.mood,
      craving: Number(checkDraft.craving) || 0,
      notes: String(checkDraft.notes || "").slice(0, 2000),
      at: new Date().toISOString()
    };
    if (index >= 0) state.checkins[index] = entry;
    else {
      state.checkins.push(entry);
      grant("checkin:" + today + ":" + slot, 5);
    }
    if (entry.notes.trim().length >= 8) upsertJournal("checkin-" + slot + "-" + today, entry.notes);
    checkDraft = null;
    persist();
    flash(slot === "morning" ? "Утро записано." : "Вечер записан.");
    go("/today");
  }

  function relapseHtml() {
    var html = '<a class="back" href="#/progress">К прогрессу</a><h1>' + esc(C.relapse.title) + "</h1>";
    if (!(state.ritual && state.ritual.quitAt)) {
      return html + "<p>Во время подготовки затяжка — не срыв. Ты ещё смотришь на ловушку и вейпишь как обычно. Кнопка нужна после ритуала.</p>";
    }
    C.relapse.paragraphs.forEach(function (p) { html += "<p>" + esc(p) + "</p>"; });
    html += '<form data-form="relapse"><label class="field"><span>Какая мысль открыла дверцу</span><textarea data-field="relapse-note" maxlength="2000">' + esc(relapseForm.note) + "</textarea></label>" +
      '<label class="check"><input type="checkbox" data-field="relapse-ok"' + (relapseForm.ok ? " checked" : "") + "><span>Таймер чистого времени начнётся заново. Опыт и значки останутся.</span></label>" +
      '<p class="form-error" role="alert">' + esc(formError) + "</p>" +
      '<button type="submit" class="btn">Обнулить таймер и идти дальше</button></form>';
    return html;
  }

  function remindersHtml() {
    var reminders = state.settings.reminders;
    var html = '<a class="back" href="#/more">Назад</a><h1>Напоминания</h1>' +
      "<p>Сайт на iPhone не умеет сам звонить будильником без сервера push. Сервера здесь нет. Поставь время и скачай календарь: iPhone будет будить через «Календарь».</p>" +
      "<p>Если браузер умеет обычные уведомления, при открытии приложения в эти минуты появится сообщение. Пока иконка закрыта, разбудит только календарь.</p>" +
      '<form data-form="reminders">' +
      field("Утро: урок или отметка", '<input data-field="rem-morning" type="time" value="' + esc(reminders.morning) + '">') +
      field("Вечер: отметка", '<input data-field="rem-evening" type="time" value="' + esc(reminders.evening) + '">');
    html += "<h2>Частые места</h2><p class=\"hint\">Пустое время не попадёт в календарь.</p>";
    (reminders.triggers || []).forEach(function (item) {
      html += field(L.triggerLabel(item.id), '<input data-field="rem-trigger" data-id="' + esc(item.id) + '" type="time" value="' + esc(item.time || "") + '">');
    });
    if (!(reminders.triggers || []).length) html += "<p>Триггеры не выбраны. Их можно добавить в профиле.</p>";
    html += '<button type="button" class="btn" data-action="download-ics">Скачать календарь .ics</button>';
    html += "</form>";
    var notifyState = "В этом браузере уведомлений нет.";
    if (typeof Notification !== "undefined") {
      if (Notification.permission === "granted") notifyState = "Уведомления браузера разрешены. Они придут, если открыть приложение около выбранного времени.";
      else if (Notification.permission === "denied") notifyState = "Браузер запретил уведомления. Календарь всё равно работает.";
      else notifyState = "Можно разрешить уведомление, когда приложение открыто. Это не замена календарю.";
      html += '<button type="button" class="btn secondary" data-action="ask-notify">Разрешить уведомления браузера</button>';
    }
    html += '<p class="hint">' + esc(notifyState) + "</p>";
    html += "<p class=\"hint\">Если меняешь время, удали старые события «Свободен» в календаре и добавь файл заново — иначе останутся прежние будильники.</p>";
    return html;
  }

  function editForm() {
    if (profileForm) return profileForm;
    var profile = state.profile;
    profileForm = {
      name: profile.name,
      age: String(profile.age),
      gender: profile.gender,
      years: String(profile.years),
      dependency: profile.dependency,
      puffsPerDay: String(profile.puffsPerDay),
      podsPerWeek: String(profile.podsPerWeek),
      mlPerWeek: profile.mlPerWeek ? String(profile.mlPerWeek) : "",
      costPerUnit: String(profile.costPerUnit),
      currency: profile.currency,
      triggers: profile.triggers.slice(),
      attempts: String(profile.attempts),
      attemptsNote: profile.attemptsNote || "",
      reason: profile.reason
    };
    return profileForm;
  }

  function profileHtml() {
    var draft = editForm();
    var copy = L.usageCopy(draft.dependency);
    return '<a class="back" href="#/more">Назад</a><h1>Профиль</h1><form data-form="profile">' +
      field("Имя", textInput("p-name", draft.name, { cap: "words", max: 40 })) +
      field("Возраст", textInput("p-age", draft.age, { mode: "numeric", max: 3 })) +
      '<p class="label">Пол</p>' + chips(L.GENDERS, draft.gender ? [draft.gender] : [], "set-gender-edit") +
      field("Лет с никотином", textInput("p-years", draft.years, { mode: "decimal", max: 6 })) +
      '<p class="label">Тип</p>' + chips(L.DEPS, [draft.dependency], "set-dep-edit") +
      field(copy.puffs, textInput("p-puffs", draft.puffsPerDay, { mode: "decimal", max: 6 })) +
      field(copy.pods, textInput("p-pods", draft.podsPerWeek, { mode: "decimal", max: 6 })) +
      (copy.hideMl ? "" : field(copy.ml, textInput("p-ml", draft.mlPerWeek, { mode: "decimal", max: 6 }))) +
      field(copy.cost, textInput("p-cost", draft.costPerUnit, { mode: "decimal", max: 10 })) +
      '<p class="label">Валюта</p>' + chips(Object.keys(L.CURRENCIES).map(function (id) { return { id: id, label: L.CURRENCIES[id].label }; }), [draft.currency], "set-currency-edit") +
      '<p class="label">Триггеры</p>' + chips(L.TRIGGERS, draft.triggers, "toggle-trigger-edit") +
      field("Попыток раньше", textInput("p-attempts", draft.attempts, { mode: "numeric", max: 4 })) +
      field("Как проходили попытки", '<textarea data-field="p-attemptsNote" maxlength="1000">' + esc(draft.attemptsNote) + "</textarea>") +
      field("Причина", '<textarea data-field="p-reason" maxlength="1000">' + esc(draft.reason) + "</textarea>") +
      '<p class="form-error" role="alert">' + esc(formError) + "</p>" +
      '<button type="submit" class="btn">Сохранить</button></form>';
  }

  function moreHtml() {
    var early = state.settings.earlyUnlock;
    var html = "<h1>Ещё</h1>" +
      '<a class="btn secondary" href="#/reminders">Напоминания и календарь</a>' +
      '<a class="btn secondary" href="#/profile">Профиль и цифры</a>' +
      '<a class="btn secondary" href="#/about">Об приложении и установка</a>' +
      '<button type="button" class="btn secondary" data-action="toggle-early" aria-pressed="' + (early ? "true" : "false") + '">' +
      (early ? "Уроки открыты раньше — выключить" : "Открыть все уроки раньше") + "</button>" +
      '<p class="hint">На обычном пути урок открывается раз в день. Раннее открытие нужно, чтобы проверить приложение.</p>' +
      '<button type="button" class="btn secondary" data-action="export">Скачать данные JSON</button>' +
      '<button type="button" class="btn secondary" data-action="pick-import">Загрузить JSON</button>' +
      '<input id="import-file" type="file" accept="application/json,.json" hidden>' +
      "<p class=\"hint\">Файл личный: имя, причина, заметки. Храни его у себя. На новом телефоне открой приложение и загрузи этот JSON — память браузера сама не переезжает.</p>";
    if (!resetArmed) {
      html += '<button type="button" class="btn quiet" data-action="reset-ask">Стереть все данные</button>';
    } else {
      html += '<article class="card"><p>Чтобы стереть всё на этом телефоне, введи слово СБРОС. Это не лечится экспортом задним числом, если ты его не скачал.</p>' +
        field("Подтверждение", textInput("reset-text", resetText, { max: 20 })) +
        '<p class="form-error" role="alert">' + esc(formError) + "</p>" +
        '<button type="button" class="btn" data-action="reset-confirm">Стереть</button>' +
        '<button type="button" class="btn secondary" data-action="reset-cancel">Отмена</button></article>';
    }
    return html;
  }

  function aboutHtml() {
    return '<a class="back" href="#/more">Назад</a><h1>Об приложении</h1>' +
      C.disclaimer.paragraphs.map(function (p) { return "<p>" + esc(p) + "</p>"; }).join("") +
      "<h2>На экран «Домой»</h2><ol>" +
      "<li>Открой эту страницу в Safari, не во встроенном браузере другой программы.</li>" +
      "<li>Нажми «Поделиться» — квадрат со стрелкой вверх.</li>" +
      '<li>Выбери «На экран "Домой"».</li>' +
      "<li>Имя оставь «Свободен» и нажми «Добавить».</li>" +
      "<li>Дальше открывай с иконки. После первого открытия оболочка живёт и без сети.</li>" +
      "</ol>" +
      "<p>Нужен адрес с https. Ссылка с обычного http по домашнему интернету откроется, но iPhone не даст ей работать как установленному приложению офлайн.</p>" +
      "<h2>Что считается</h2>" +
      "<p>Уровни растут от уроков, ритуала, отметок, практики дня и записанных волн SOS. Значки срока — от текущего таймера. После срыва значок, который уже получен, остаётся, таймер начинается заново.</p>";
  }

  function viewHtml(route) {
    if (route.name === "journey") return journeyHtml();
    if (route.name === "lesson") return lessonHtml(Number(route.rest[0]));
    if (route.name === "ritual") return ritualHtml();
    if (route.name === "progress") return progressHtml();
    if (route.name === "sos") return sosHtml();
    if (route.name === "checkin") return checkinHtml(route.rest[0] || "morning");
    if (route.name === "relapse") return relapseHtml();
    if (route.name === "reminders") return remindersHtml();
    if (route.name === "profile") return profileHtml();
    if (route.name === "more") return moreHtml();
    if (route.name === "about") return aboutHtml();
    return todayHtml();
  }

  function paint(inner, route) {
    var old = document.querySelector(".view");
    var prev = old && preserveScroll ? old.scrollTop : 0;
    app.innerHTML = frame(inner, route);
    app.dataset.booted = "1";
    var view = document.querySelector(".view");
    if (view) view.scrollTop = preserveScroll ? prev : 0;
    preserveScroll = false;
  }

  function render() {
    if (!state.disclaimerAcceptedAt) {
      state.disclaimerAcceptedAt = new Date().toISOString();
      persist();
    }
    if (!state.profile) {
      paint(onboardHtml(), null);
      return;
    }
    var route = parseRoute();
    var key = route.name + "/" + route.rest.join("/");
    if (key !== lastRoute) {
      formError = "";
      lastRoute = key;
      if (route.name !== "checkin") checkDraft = null;
      if (route.name !== "profile") {
        /* keep profile form while editing */
      }
    }
    if (route.name !== "sos" && sos && sos.mode === "done") sos = null;
    paint(viewHtml(route), route);
    tickClocks();
  }

  function onboardNext() {
    var draft = ensureDraft();
    var error = validateStep(draft, draft.step);
    if (error) { formError = error; render(); return; }
    formError = "";
    if (draft.step >= 9) {
      var profile = profileFromDraft(draft);
      state.profile = profile;
      state.prep.startedOn = state.prep.startedOn || todayIso();
      syncTriggerReminders(profile.triggers);
      state.draft = null;
      persist();
      flash("Подготовка началась. Сегодня можно вейпить как обычно.");
      go("/today");
      return;
    }
    draft.step += 1;
    persist();
    render();
  }

  function saveProfile() {
    var draft = editForm();
    var error = validateStep({
      name: draft.name,
      age: draft.age,
      gender: draft.gender,
      years: draft.years,
      dependency: draft.dependency,
      puffsPerDay: draft.puffsPerDay,
      podsPerWeek: draft.podsPerWeek,
      mlPerWeek: draft.mlPerWeek,
      costPerUnit: draft.costPerUnit,
      currency: draft.currency,
      triggers: draft.triggers,
      attempts: draft.attempts,
      attemptsNote: draft.attemptsNote,
      reason: draft.reason
    }, 1) || validateStep(draft, 2) || validateStep(draft, 3) || validateStep(draft, 4) || validateStep(draft, 5) || validateStep(draft, 6) || validateStep(draft, 7) || validateStep(draft, 8);
    if (error) { formError = error; render(); return; }
    state.profile = profileFromDraft(draft);
    syncTriggerReminders(state.profile.triggers);
    profileForm = null;
    persist();
    flash("Профиль обновлён. Путь и таймер не сброшены.");
    go("/more");
  }

  function completeLesson(id) {
    if (!L.lessonAvailable(state, id, todayIso())) return;
    var rec = lessonRecord(id);
    if (rec.completedAt) return;
    if (String(rec.journal || "").trim().length < 8) {
      formError = "Запиши хотя бы пару слов — это и есть практика урока.";
      render();
      return;
    }
    if (!rec.solved.every(Boolean)) {
      formError = "Ответь на три вопроса. Ошибаться можно: после подсказки выбери подходящий ответ.";
      render();
      return;
    }
    rec.completedAt = new Date().toISOString();
    upsertJournal("lesson-" + id, rec.journal);
    grant("lesson:" + id, 60);
    if ((rec.wrong || 0) === 0) grant("lesson-perfect:" + id, 20);
    formError = "";
    persist();
    if (id === 7) {
      flash("Седьмой урок готов. Можно переходить к ритуалу, когда внутри спокойно.");
      go("/ritual");
    } else {
      flash("Урок отмечен. До ритуала вейпи как обычно.");
      go("/today");
    }
  }

  function confirmRitual() {
    if (!lessonDone(7)) return;
    if (state.ritual.quitAt) return;
    if (!ritualForm.c1 || !ritualForm.c2 || !ritualForm.c3) {
      formError = "Отметь все три согласия. Это и есть решение.";
      render();
      return;
    }
    var when = ritualForm.when ? new Date(ritualForm.when) : new Date();
    if (!isFinite(when.getTime())) {
      formError = "Поставь время последней затяжки.";
      render();
      return;
    }
    if (when.getTime() > Date.now() + 60000) {
      formError = "Время не может быть в будущем.";
      render();
      return;
    }
    state.ritual.quitAt = when.toISOString();
    state.ritual.disposed = null;
    grant("ritual", 150);
    formError = "";
    persist();
    render();
  }

  function confirmRelapse() {
    if (!(state.ritual && state.ritual.quitAt)) return;
    if (!relapseForm.ok) {
      formError = "Отметь согласие: таймер начнётся заново, опыт останется.";
      render();
      return;
    }
    var previous = state.ritual.quitAt;
    var note = relapseForm.note;
    state.relapses.push({
      at: new Date().toISOString(),
      previousQuitAt: previous,
      note: String(note || "").slice(0, 2000)
    });
    state.ritual.quitAt = new Date().toISOString();
    if (String(note || "").trim().length >= 8) upsertJournal("relapse-" + Date.now(), note);
    relapseForm = { note: "", ok: false };
    persist();
    flash("Таймер начат заново. Ты не обнулился как человек.");
    go("/today");
  }

  function download(filename, text, type) {
    var blob = new Blob([text], { type: type });
    var url = URL.createObjectURL(blob);
    var link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 2500);
  }

  function downloadIcs() {
    var events = notifySlots().filter(function (slot) { return L.validTime(slot.time); }).map(function (slot) {
      return { id: slot.id, time: slot.time, summary: "Свободен — " + slot.title, description: slot.body };
    });
    if (!events.length) {
      flash("Нет ни одного времени. Поставь утро или вечер.");
      render();
      return;
    }
    download("svoboden-reminders.ics", L.buildIcs(events, new Date()), "text/calendar;charset=utf-8");
    flash("Файл календаря скачан. Открой его и добавь все события.");
  }

  function exportData() {
    var copy = JSON.parse(JSON.stringify(state));
    copy.exportedAt = new Date().toISOString();
    download("svoboden-backup-" + todayIso() + ".json", JSON.stringify(copy, null, 2), "application/json");
    flash("Файл с данными скачан. Храни его у себя.");
  }

  function importFile(file) {
    if (!file) return;
    file.text().then(function (text) {
      var raw = JSON.parse(text);
      if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("shape");
      if (raw.version !== 1 && !raw.profile && !raw.prep) throw new Error("shape");
      state = Store.normalize(raw);
      profileForm = null;
      sos = null;
      checkDraft = null;
      persist();
      flash("Данные загружены.");
      go("/today");
    }).catch(function () {
      flash("Не получилось прочитать файл. Нужен JSON из «Свободен».");
      render();
    });
  }

  function maybeNotify() {
    if (typeof Notification === "undefined") return;
    if (Notification.permission !== "granted") return;
    if (!state.profile) return;
    var now = new Date();
    var today = L.localDate(now);
    var changed = false;
    notifySlots().forEach(function (slot) {
      if (!L.withinMinutes(now, slot.time, 20)) return;
      var key = today + "|" + slot.id;
      if (state.settings.notified[key]) return;
      try {
        var iconUrl = new URL("icons/icon-192.png", location.href).href;
        new Notification(slot.title, { body: slot.body, icon: iconUrl, lang: "ru" });
        state.settings.notified[key] = new Date().toISOString();
        changed = true;
      } catch (e) { /* ignore unsupported constructors */ }
    });
    if (changed) persist();
  }

  function askNotify() {
    if (typeof Notification === "undefined") {
      flash("В этом браузере нет уведомлений без сервера. Скачай календарь.");
      render();
      return;
    }
    Notification.requestPermission().then(function () {
      maybeNotify();
      render();
    }).catch(function () {
      flash("Разрешение не дали. Календарь всё равно сработает.");
      render();
    });
  }

  function setText(selector, text) {
    document.querySelectorAll(selector).forEach(function (node) { node.textContent = text; });
  }

  function breathPhase(elapsed) {
    var pos = ((elapsed % 14) + 14) % 14;
    if (pos < 4) return { cls: "in", label: "Вдох" };
    if (pos < 8) return { cls: "hold", label: "Задержи" };
    return { cls: "out", label: "Выдох" };
  }

  function tickSos() {
    if (!sos || sos.mode !== "breath") return;
    var left = Math.ceil((sos.endsAt - Date.now()) / 1000);
    if (left <= 0) {
      sos.mode = "cards";
      sos.breathDone = true;
      render();
      return;
    }
    setText("#sos-left", String(left));
    var phase = breathPhase(60 - left);
    var orb = document.getElementById("orb");
    if (orb) orb.className = "orb " + phase.cls;
    setText("#breath-label", phase.label);
  }

  function tickClocks() {
    if (!state.profile) return;
    var now = Date.now();
    var quitAt = state.ritual && state.ritual.quitAt;
    var ms = quitAt ? L.quitElapsed(state, now) : 0;
    var split = L.splitDuration(ms);
    setText("[data-live='days']", String(split.days));
    setText("[data-live='days-word']", L.plural(split.days, "день", "дня", "дней"));
    setText("[data-live='hms']", L.formatHms(ms));
    if (quitAt) {
      setText("[data-live='mini']", split.days > 0 ? split.days + " д " + L.formatHms(ms) : L.formatHms(ms));
      setText("[data-live='money']", L.formatMoney(L.moneySaved(state.profile, quitAt, now), state.profile.currency));
      setText("[data-live='puffs']", L.formatCount(L.puffsAvoided(state.profile, quitAt, now)));
      setText("[data-live='pods']", L.formatCount(L.podsAvoided(state.profile, quitAt, now)));
      setText("[data-live='ml']", L.formatCount(L.mlAvoided(state.profile, quitAt, now)));
    }
    var countdown = document.querySelector("[data-live='countdown']");
    if (countdown) countdown.textContent = "До полуночи " + L.formatCountdown(L.msUntilNextDay(new Date()));
    tickSos();
  }

  function onField(el) {
    var name = el.dataset.field;
    var value = el.type === "checkbox" ? el.checked : el.value;
    if (!state.profile && state.disclaimerAcceptedAt) {
      var draft = ensureDraft();
      var map = {
        name: "name", age: "age", years: "years", puffsPerDay: "puffsPerDay", podsPerWeek: "podsPerWeek",
        mlPerWeek: "mlPerWeek", unitsPerMonth: "unitsPerMonth", mlPerUnit: "mlPerUnit", costPerUnit: "costPerUnit", attempts: "attempts", attemptsNote: "attemptsNote", reason: "reason"
      };
      if (map[name]) {
        draft[map[name]] = value;
        if (name === "unitsPerMonth" || name === "mlPerUnit") {
          var u = parseNum(draft.unitsPerMonth), v = parseNum(draft.mlPerUnit);
          var perWeek = isFinite(u) && u > 0 ? u * 7 / 30.44 : 0;
          draft.podsPerWeek = perWeek ? String(Math.round(perWeek * 100) / 100) : "";
          draft.mlPerWeek = perWeek && isFinite(v) && v > 0 ? String(Math.round(perWeek * v * 10) / 10) : "";
          draft.puffsPerDay = "0";
        }
        scheduleSave();
        if (name === "podsPerWeek" || name === "costPerUnit") refreshWeekHint();
        return;
      }
    }
    if (name === "disclaimer") {
      disclaimerChecked = !!value;
      render();
      return;
    }
    if (name === "lesson-journal") {
      var rec = lessonRecord(Number(el.dataset.lesson));
      rec.journal = String(value).slice(0, 2000);
      if (rec.completedAt) upsertJournal("lesson-" + el.dataset.lesson, rec.journal);
      scheduleSave();
      return;
    }
    if (name === "ritual-when") { ritualForm.when = value; return; }
    if (name === "daily-note") {
      dailyNote = String(value).slice(0, 2000);
      var todayNote = todayIso();
      if (state.dailyTasks[todayNote]) {
        state.dailyTasks[todayNote].note = dailyNote;
        if (dailyNote.trim().length >= 8) upsertJournal("day-" + todayNote, dailyNote);
        scheduleSave();
      }
      return;
    }
    if (name === "check-craving") {
      if (checkDraft) checkDraft.craving = Number(value);
      setText("#craving-val", String(value));
      return;
    }
    if (name === "check-notes") { if (checkDraft) checkDraft.notes = value; return; }
    if (name === "sos-craving") {
      if (sos) sos.craving = Number(value);
      setText("#craving-val", String(value));
      return;
    }
    if (name === "sos-note") { if (sos) sos.note = value; return; }
    if (name === "relapse-note") { relapseForm.note = value; return; }
    if (name === "relapse-ok") { relapseForm.ok = !!value; return; }
    if (name === "reset-text") { resetText = value; return; }
    if (name === "rem-morning") { state.settings.reminders.morning = value; scheduleSave(); return; }
    if (name === "rem-evening") { state.settings.reminders.evening = value; scheduleSave(); return; }
    if (name === "rem-trigger") {
      (state.settings.reminders.triggers || []).forEach(function (item) {
        if (item.id === el.dataset.id) item.time = value;
      });
      scheduleSave();
      return;
    }
    if (profileForm && name.indexOf("p-") === 0) {
      var key = {
        "p-name": "name", "p-age": "age", "p-years": "years", "p-puffs": "puffsPerDay", "p-pods": "podsPerWeek",
        "p-ml": "mlPerWeek", "p-cost": "costPerUnit", "p-attempts": "attempts", "p-attemptsNote": "attemptsNote", "p-reason": "reason"
      }[name];
      if (key) profileForm[key] = value;
    }
  }

  function toggleIn(list, id) {
    var index = list.indexOf(id);
    if (index >= 0) list.splice(index, 1);
    else list.push(id);
  }

  function onClick(event) {
    var button = event.target.closest("[data-action]");
    if (!button || button.disabled) return;
    var action = button.dataset.action;
    if (action === "accept-disclaimer") {
      if (!disclaimerChecked) return;
      state.disclaimerAcceptedAt = new Date().toISOString();
      persist();
      render();
      return;
    }
    if (action === "onboard-back") {
      var draft = ensureDraft();
      if (draft.step > 1) draft.step -= 1;
      formError = "";
      persist();
      render();
      return;
    }
    if (action === "set-gender") { ensureDraft().gender = button.dataset.id; persist(); render(); return; }
    if (action === "set-dep") { ensureDraft().dependency = button.dataset.id; persist(); render(); return; }
    if (action === "set-currency") { ensureDraft().currency = button.dataset.id; persist(); render(); return; }
    if (action === "toggle-trigger") {
      toggleIn(ensureDraft().triggers, button.dataset.id);
      persist();
      render();
      return;
    }
    if (action === "set-gender-edit") { editForm().gender = button.dataset.id; render(); return; }
    if (action === "set-dep-edit") { editForm().dependency = button.dataset.id; render(); return; }
    if (action === "set-currency-edit") { editForm().currency = button.dataset.id; render(); return; }
    if (action === "toggle-trigger-edit") { toggleIn(editForm().triggers, button.dataset.id); render(); return; }
    if (action === "quiz") {
      var id = Number(button.dataset.lesson);
      var q = Number(button.dataset.q);
      var i = Number(button.dataset.i);
      var rec = lessonRecord(id);
      if (rec.completedAt || rec.solved[q]) return;
      var question = C.lessons[id - 1].quiz[q];
      rec.picked[q] = i;
      if (i === question.correct) rec.solved[q] = true;
      else rec.wrong = (rec.wrong || 0) + 1;
      preserveScroll = true;
      persist();
      render();
      return;
    }
    if (action === "complete-lesson") { completeLesson(Number(button.dataset.id)); return; }
    if (action === "ritual-check") {
      ritualForm[button.dataset.key] = !ritualForm[button.dataset.key];
      render();
      return;
    }
    if (action === "disposed") {
      state.ritual.disposed = button.dataset.kind === "soon" ? "soon" : "done";
      state.ritual.disposedAt = new Date().toISOString();
      persist();
      flash(state.ritual.disposed === "done" ? "Крючок убран. Таймер уже идёт." : "Хорошо. На сегодня останется напоминание убрать запасы.");
      go("/today");
      return;
    }
    if (action === "daily-done") {
      var today = todayIso();
      if (!state.dailyTasks[today]) {
        state.dailyTasks[today] = { doneAt: new Date().toISOString(), note: dailyNote.slice(0, 2000) };
        grant("dailytask:" + today, 10);
      } else {
        state.dailyTasks[today].note = dailyNote.slice(0, 2000);
      }
      if (dailyNote.trim().length >= 8) upsertJournal("day-" + today, dailyNote);
      persist();
      flash("Практика дня отмечена.");
      render();
      return;
    }
    if (action === "set-mood") {
      if (checkDraft) checkDraft.mood = Number(button.dataset.mood);
      preserveScroll = true;
      render();
      return;
    }
    if (action === "sos-skip") {
      ensureSos();
      sos.mode = "cards";
      sos.breathDone = false;
      render();
      return;
    }
    if (action === "sos-next") {
      ensureSos();
      sos.card = (sos.card + 1) % C.sosCards.length;
      render();
      return;
    }
    if (action === "sos-prev") {
      ensureSos();
      sos.card = (sos.card - 1 + C.sosCards.length) % C.sosCards.length;
      render();
      return;
    }
    if (action === "sos-log") { ensureSos(); sos.mode = "log"; render(); return; }
    if (action === "sos-trigger") { ensureSos(); sos.trigger = button.dataset.id; render(); return; }
    if (action === "save-sos") {
      ensureSos();
      var item = {
        id: uid(),
        at: new Date().toISOString(),
        trigger: sos.trigger || "other",
        craving: Number(sos.craving) || 0,
        note: String(sos.note || "").slice(0, 2000),
        breathDone: !!sos.breathDone
      };
      state.sos.push(item);
      grant("sos:" + item.id, 8);
      if (item.note.trim().length >= 8) upsertJournal("sos-" + item.id, item.note);
      sos.mode = "done";
      persist();
      render();
      return;
    }
    if (action === "toggle-early") {
      state.settings.earlyUnlock = !state.settings.earlyUnlock;
      persist();
      flash(state.settings.earlyUnlock ? "Все уроки открыты. Для обычного пути выключи это." : "Снова один урок в календарный день.");
      render();
      return;
    }
    if (action === "export") { exportData(); return; }
    if (action === "pick-import") {
      var input = document.getElementById("import-file");
      if (input) input.click();
      return;
    }
    if (action === "download-ics") { downloadIcs(); return; }
    if (action === "ask-notify") { askNotify(); return; }
    if (action === "reset-ask") { resetArmed = true; formError = ""; render(); return; }
    if (action === "reset-cancel") { resetArmed = false; resetText = ""; formError = ""; render(); return; }
    if (action === "reset-confirm") {
      if (String(resetText).trim().toUpperCase() !== "СБРОС") {
        formError = "Чтобы стереть всё, введи слово СБРОС.";
        render();
        return;
      }
      state = Store.empty();
      profileForm = null;
      sos = null;
      resetArmed = false;
      resetText = "";
      disclaimerChecked = false;
      persist();
      location.hash = "#/today";
      render();
    }
  }

  function onSubmit(event) {
    var form = event.target.closest("[data-form]");
    if (!form) return;
    event.preventDefault();
    var kind = form.dataset.form;
    if (kind === "onboard") onboardNext();
    if (kind === "checkin") saveCheckin();
    if (kind === "profile") saveProfile();
    if (kind === "ritual") confirmRitual();
    if (kind === "relapse") confirmRelapse();
  }

  function registerSW() {
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("./sw.js").catch(function () {});
  }

  document.addEventListener("visibilitychange", function () {
    if (document.hidden) persist();
    else {
      maybeNotify();
      if (state.profile) render();
    }
  });
  window.addEventListener("pagehide", function () { persist(); });
  window.addEventListener("hashchange", render);
  app.addEventListener("click", onClick);
  app.addEventListener("input", function (event) {
    if (event.target && event.target.dataset && event.target.dataset.field) onField(event.target);
  });
  app.addEventListener("change", function (event) {
    var target = event.target;
    if (target && target.id === "import-file") {
      importFile(target.files && target.files[0]);
      target.value = "";
      return;
    }
    if (target && target.dataset && target.dataset.field) onField(target);
  });
  app.addEventListener("submit", onSubmit);

  var merged = L.mergeBadges(state.badges, L.earnedBadgeIds(state, Date.now()));
  if (merged.join(",") !== (state.badges || []).join(",")) {
    state.badges = merged;
    Store.save(state);
  }
  setInterval(tickClocks, 1000);
  setInterval(function () {
    var before = (state.badges || []).join(",");
    var next = L.mergeBadges(state.badges, L.earnedBadgeIds(state, Date.now()));
    if (next.join(",") !== before) {
      state.badges = next;
      Store.save(state);
      var host = document.getElementById("badge-grid");
      if (host) host.innerHTML = badgesHtml();
    }
    maybeNotify();
  }, 30000);
  registerSW();
  if (!location.hash) location.hash = "#/today";
  render();
  maybeNotify();
})();
