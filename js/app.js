/* =========================================================
   Klassenpegel – application controller
   ========================================================= */
(function () {
  "use strict";

  const KP = window.KP;
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  const PRESETS = {
    sanft: { key: "sanft", label: "Sanft", slider: 20, demo: 0.64, hint: "Verzeiht eine lebhafte Klasse und leises Flüstern." },
    ausgewogen: { key: "ausgewogen", label: "Ausgewogen", slider: 55, demo: 0.51, hint: "Guter Start für die meisten Klassen." },
    streng: { key: "streng", label: "Streng", slider: 85, demo: 0.39, hint: "Reagiert schon auf leises Schwätzen." },
  };

  const PRESET_MINUTES = [15, 30, 45, 60];
  const DATIVE = {
    traffic: "Autos",
    jungle: "Tieren",
    ocean: "Fischen",
    space: "Planeten",
    safari: "Tieren",
    focus: "Lichtern",
  };

  const REWARDS = {
    "work-easier": {
      label: "Arbeit wird leichter",
      detail: "Fünf Minuten weniger Hausaufgaben – oder eine Aufgabe weniger. Ihr entscheidet.",
    },
    "homework-pass": {
      label: "Hausaufgaben-Gutschein",
      detail: "Eine Aufgabe darf heute übersprungen werden.",
    },
    "extra-break": {
      label: "Extra-Pause",
      detail: "Fünf Minuten länger Pause für die ganze Klasse.",
    },
    "wish-song": {
      label: "Wunschlied",
      detail: "Die Klasse wählt das nächste Lied oder den nächsten Energizer.",
    },
    "seat-free": {
      label: "Freie Sitzplatzwahl",
      detail: "Für die nächste Stunde darf jede Person ihren Platz frei wählen.",
    },
  };

  const app = {
    store: null,
    themeId: "traffic",
    minutes: 30,
    customMinutes: 20,
    customActive: false,
    sensitivity: "ausgewogen",
    sensValue: 55,
    itemCounts: {},
    rewardType: "work-easier",
    rewardCustom: "",
    micDeviceId: "",
    sharkAppetite: 1,
    intervalMode: "auto",
    intervalValue: 0,
    sfxVolume: 80,
    sfxPack: "soft",
    warnSound: true,
    countdownSound: true,
    noiseDelay: 0.3,
    protect: true,
    sound: true,
    reduceMotion: false,
    lastDemo: false,
    confirm: null,
    drawerWasRunning: false,
    autoPaused: false,
    statusTimer: 0,
    idleTimer: 0,
    leaving: false,
    thumbnailToken: 0,
  };

  let audio = null;
  let sound = null;
  let session = null;
  let refs = {};
  let hero = { scene: null, raf: 0, last: 0, time: 0, count: -1, theme: null };
  let wakeLock = null;
  let modal = { open: null, lastFocus: null };
  let preview = { threshold: 0.55 };
  let micToken = 0;
  let micDevices = [];
  let micRefreshBusy = false;

  /* ---------------- helpers ---------------- */

  const clamp = KP.clamp;

  function marginFromSlider(v) {
    return 24 - (clamp(Number(v) || 0, 0, 100) * 0.2);
  }

  function presetFromSlider(v) {
    let best = null;
    let dist = 9;
    for (const key of Object.keys(PRESETS)) {
      const d = Math.abs(PRESETS[key].slider - Number(v));
      if (d < dist) {
        dist = d;
        best = PRESETS[key];
      }
    }
    return best;
  }

  function demoThreshold(v) {
    return 0.72 - (clamp(Number(v) || 0, 0, 100) / 100) * 0.38;
  }

  function theme() {
    return KP.themeById(app.themeId) || KP.themes[0];
  }

  function themeBounds(t) {
    const fallback = (t && t.items) || 9;
    return {
      min: Math.max(1, Number(t && t.minItems) || 3),
      max: Math.max(Number(t && t.minItems) || 3, Number(t && t.maxItems) || fallback),
      fallback: fallback,
    };
  }

  function currentGoal(t) {
    const def = t || theme();
    const bounds = themeBounds(def);
    const stored = app.itemCounts && app.itemCounts[def.id];
    return clamp(Math.round(Number(stored) || bounds.fallback), bounds.min, bounds.max);
  }

  function autoIntervalSeconds(count, minutes) {
    return clamp(Math.round(((Number(minutes) || 30) * 60 * 0.78) / Math.max(1, Number(count) || 1)), 10, 900);
  }

  function effectiveInterval(t, count, minutes) {
    if (app.intervalMode === "manual" && app.intervalValue > 0) {
      return clamp(Math.round(app.intervalValue), 10, 900);
    }
    return autoIntervalSeconds(count, minutes);
  }

  function formatSpan(seconds) {
    const s = Math.max(0, Math.round(seconds));
    if (s < 60) return s + " Sek";
    const m = Math.floor(s / 60);
    const r = s % 60;
    return m + ":" + String(r).padStart(2, "0") + " Min";
  }

  function rewardInfo() {
    if (app.rewardType === "custom") {
      const custom = (app.rewardCustom || "").trim();
      return {
        type: "custom",
        label: custom || "Eigene Belohnung",
        detail: custom ? "Von euch festgelegt – am Ende der Stunde einlösbar." : "Trag oben eine eigene Belohnung ein.",
        custom: custom,
      };
    }
    const r = REWARDS[app.rewardType] || REWARDS["work-easier"];
    return { type: app.rewardType, label: r.label, detail: r.detail, custom: "" };
  }

  function dative(themeDef) {
    return DATIVE[themeDef.id] || themeDef.itemNoun;
  }

  function minuteWord(n) {
    return n === 1 ? "Minute" : "Minuten";
  }

  function previewState(progress, level, threshold) {
    return {
      progress: progress,
      quiet: true,
      loudness: 0,
      level: level,
      threshold: threshold,
      elapsed: 0,
      remaining: 0,
      paused: false,
      celebrating: false,
      reduceMotion: false,
    };
  }

  function saveSettings(patch) {
    if (!app.store) return;
    app.store.updateSettings(
      Object.assign(
        {
          theme: app.themeId,
          minutes: app.minutes,
          sensitivity: app.sensitivity,
          sensValue: app.sensValue,
          customActive: app.customActive,
          itemCounts: app.itemCounts,
          rewardType: app.rewardType,
          rewardCustom: app.rewardCustom,
          micDeviceId: app.micDeviceId,
          sharkAppetite: app.sharkAppetite,
          intervalMode: app.intervalMode,
          intervalValue: app.intervalValue,
          sfxVolume: app.sfxVolume,
          sfxPack: app.sfxPack,
          warnSound: app.warnSound,
          countdownSound: app.countdownSound,
          noiseDelay: app.noiseDelay,
          protect: app.protect,
          sound: app.sound,
          reduceMotion: app.reduceMotion,
        },
        patch || {}
      )
    );
  }

  /* ---------------- init ---------------- */

  function init() {
    app.store = new KP.Store();
    audio = new KP.AudioEngine();
    sound = new KP.SoundKit();
    loadSettings();
    cacheRefs();
    buildThemeCards();
    bindEvents();
    syncAllUI();
    renderStats();
    refs.year.textContent = String(new Date().getFullYear());
    sound.setEnabled(app.sound);
    sound.setVolume(app.sfxVolume / 100);
    sound.setPack(app.sfxPack);
    registerServiceWorker();
    refreshMicDevices(false);

    const startVisuals = () => {
      renderThumbnails();
      restartHero();
      const params = new URLSearchParams(window.location.search);
      if (params.has("demo")) {
        setTimeout(() => {
          if (!session) startSession({ demo: true });
        }, 450);
      }
    };
    if (document.fonts && document.fonts.ready) {
      Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 900))]).then(startVisuals);
    } else {
      startVisuals();
    }
    updateTopbar();
  }

  function loadSettings() {
    const s = app.store.settings;
    const knownTheme = s.theme && KP.themeById(s.theme) ? s.theme : "traffic";
    app.themeId = knownTheme;
    app.minutes = Number(s.minutes) >= 1 && Number(s.minutes) <= 180 ? Math.round(Number(s.minutes)) : 30;
    app.customMinutes = Math.min(180, Math.max(1, app.minutes || 20));
    app.customActive = !!s.customActive || PRESET_MINUTES.indexOf(app.minutes) === -1;
    const p = PRESETS[s.sensitivity];
    app.sensValue =
      typeof s.sensValue === "number" && isFinite(s.sensValue)
        ? clamp(s.sensValue, 0, 100)
        : p
        ? p.slider
        : 55;
    const nearest = presetFromSlider(app.sensValue);
    app.sensitivity = s.sensitivity || (nearest ? nearest.key : "individuell");
    app.itemCounts = {};
    if (s.itemCounts && typeof s.itemCounts === "object") {
      for (const key of Object.keys(s.itemCounts)) {
        const t = KP.themeById(key);
        if (!t) continue;
        const b = themeBounds(t);
        const v = Math.round(Number(s.itemCounts[key]));
        if (isFinite(v)) app.itemCounts[key] = clamp(v, b.min, b.max);
      }
    }
    app.rewardType = s.rewardType === "custom" || REWARDS[s.rewardType] ? s.rewardType : "work-easier";
    app.rewardCustom = typeof s.rewardCustom === "string" ? s.rewardCustom.slice(0, 70) : "";
    app.micDeviceId = typeof s.micDeviceId === "string" ? s.micDeviceId : "";
    app.sharkAppetite = clamp(Math.round(Number(s.sharkAppetite) || 1), 1, 5);
    app.intervalMode = s.intervalMode === "manual" ? "manual" : "auto";
    app.intervalValue = isFinite(Number(s.intervalValue)) ? clamp(Math.round(Number(s.intervalValue)), 10, 900) : 0;
    app.sfxVolume = isFinite(Number(s.sfxVolume)) ? clamp(Math.round(Number(s.sfxVolume)), 0, 100) : 80;
    app.sfxPack = s.sfxPack === "retro" || s.sfxPack === "clear" ? s.sfxPack : "soft";
    app.warnSound = s.warnSound !== false;
    app.countdownSound = s.countdownSound !== false;
    app.noiseDelay = isFinite(Number(s.noiseDelay)) ? clamp(Number(s.noiseDelay), 0.2, 2) : 0.3;
    app.protect = s.protect !== false;
    app.sound = s.sound !== false;
    app.reduceMotion = !!s.reduceMotion;

    /* shareable setup via URL: ?theme=ocean&minutes=20&goal=12&reward=extra-break */
    const params = new URLSearchParams(window.location.search);
    const urlTheme = params.get("theme");
    if (urlTheme && KP.themeById(urlTheme)) app.themeId = urlTheme;
    const urlMinutes = parseInt(params.get("minutes"), 10);
    if (isFinite(urlMinutes) && urlMinutes >= 1 && urlMinutes <= 180) {
      app.minutes = urlMinutes;
      app.customMinutes = urlMinutes;
      app.customActive = PRESET_MINUTES.indexOf(urlMinutes) === -1;
    }
    const urlGoal = parseInt(params.get("goal"), 10);
    if (isFinite(urlGoal)) {
      const bt = KP.themeById(app.themeId);
      if (bt) {
        const b = themeBounds(bt);
        app.itemCounts[bt.id] = clamp(urlGoal, b.min, b.max);
      }
    }
    const urlReward = params.get("reward");
    if (urlReward === "custom" || REWARDS[urlReward]) app.rewardType = urlReward;
    const urlShark = parseInt(params.get("shark"), 10);
    if (isFinite(urlShark)) app.sharkAppetite = clamp(urlShark, 1, 5);
    const urlInterval = parseInt(params.get("interval"), 10);
    if (isFinite(urlInterval)) {
      app.intervalMode = "manual";
      app.intervalValue = clamp(urlInterval, 10, 900);
    }
    const urlSfx = params.get("sfx");
    if (urlSfx === "soft" || urlSfx === "clear" || urlSfx === "retro") app.sfxPack = urlSfx;
    const urlVolume = parseInt(params.get("volume"), 10);
    if (isFinite(urlVolume)) app.sfxVolume = clamp(urlVolume, 0, 100);
    const urlTolerance = parseFloat(params.get("tolerance"));
    if (isFinite(urlTolerance)) app.noiseDelay = clamp(urlTolerance, 0.2, 2);
  }

  function cacheRefs() {
    refs = {
      topbar: $("#topbar"),
      year: $("#year"),
      themeGrid: $("#themeGrid"),
      heroCanvas: $("#heroCanvas"),
      previewTheme: $("#previewTheme"),
      previewCount: $("#previewCount"),
      previewCountLabel: $(".preview-count span"),
      previewDuration: $("#previewDuration"),
      previewMeterFill: $("#previewMeterFill"),
      previewThresholdMark: $("#previewThresholdMark"),
      durationPicker: $("#durationPicker"),
      customWrap: $("#customMinutesWrap"),
      customMinutes: $("#customMinutes"),
      sensitivityPicker: $("#sensitivityPicker"),
      sensitivityHint: $("#sensitivityHint"),
      dashSensRange: $("#dashSensRange"),
      dashSensFill: $("#dashSensFill"),
      dashSensMark: $("#dashSensMark"),
      dashSensValue: $("#dashSensValue"),
      goalRange: $("#goalRange"),
      goalNoun: $("#goalNoun"),
      goalValue: $("#goalValue"),
      goalHint: $("#goalHint"),
      rewardSelect: $("#rewardSelect"),
      rewardCustom: $("#rewardCustom"),
      rewardHint: $("#rewardHint"),
      themeExtraNote: $("#themeExtraNote"),
      protectToggle: $("#protectToggle"),
      setupSummary: $("#setupSummary"),
      setupExtras: $("#setupExtras"),
      micSelect: $("#micSelect"),
      micRefresh: $("#micRefresh"),
      micHint: $("#micHint"),
      micSelectDrawer: $("#micSelectDrawer"),
      micRefreshDrawer: $("#micRefreshDrawer"),
      drawerMicHint: $("#drawerMicHint"),
      drawerMicState: $("#drawerMicState"),
      sharkControls: $("#sharkControls"),
      sharkRange: $("#sharkRange"),
      sharkValue: $("#sharkValue"),
      sharkHint: $("#sharkHint"),
      intervalRange: $("#intervalRange"),
      intervalValue: $("#intervalValue"),
      roundTotal: $("#roundTotal"),
      roundFit: $("#roundFit"),
      intervalAuto: $("#intervalAuto"),
      drawerGoalRange: $("#drawerGoalRange"),
      drawerRoundGoalValue: $("#drawerRoundGoalValue"),
      drawerIntervalRange: $("#drawerIntervalRange"),
      drawerRoundIntervalValue: $("#drawerRoundIntervalValue"),
      drawerRoundTotal: $("#drawerRoundTotal"),
      drawerRoundFit: $("#drawerRoundFit"),
      drawerRoundHint: $("#drawerRoundHint"),
      drawerIntervalAuto: $("#drawerIntervalAuto"),
      drawerSharkControls: $("#drawerSharkControls"),
      drawerSharkRange: $("#drawerSharkRange"),
      drawerSharkValue: $("#drawerSharkValue"),
      calDeviceName: $("#calDeviceName"),
      calDevice: $("#calDevice"),
      calMicSelect: $("#calMicSelect"),
      statSessions: $("#statSessions"),
      statQuiet: $("#statQuiet"),
      statRatio: $("#statRatio"),
      statStreak: $("#statStreak"),
      barChart: $("#barChart"),
      chartBadge: $("#chartBadge"),
      recentList: $("#recentList"),
      clearHistory: $("#clearHistory"),
      session: $("#session"),
      sceneCanvas: $("#sceneCanvas"),
      hudThemeName: $("#hudThemeName"),
      hudGoal: $("#hudGoal"),
      hudThemeDot: $("#hudThemeDot"),
      hudTimer: $("#hudTimer"),
      noiseFill: $("#noiseFill"),
      noiseThreshold: $("#noiseThreshold"),
      noisePill: $("#noisePill"),
      noiseLabel: $("#noiseLabel"),
      noiseValue: $("#noiseValue"),
      progressFill: $("#progressFill"),
      progressTicks: $("#progressTicks"),
      progressText: $("#progressText"),
      quietText: $("#quietText"),
      nextGoalPill: $("#nextGoalPill"),
      nextGoalLabel: $("#nextGoalLabel"),
      nextGoalTime: $("#nextGoalTime"),
      nextGoalState: $("#nextGoalState"),
      nextGoalFill: $("#nextGoalFill"),
      statusChip: $("#statusChip"),
      statusText: $("#statusText"),
      sessionControls: $("#sessionControls"),
      demoDock: $("#demoDock"),
      demoRange: $("#demoRange"),
      demoReadout: $("#demoReadout"),
      pauseOverlay: $("#pauseOverlay"),
      calibration: $("#calibration"),
      calTitle: $("#calTitle"),
      calText: $("#calText"),
      calProgressFill: $("#calProgressFill"),
      calCount: $("#calCount"),
      calActions: $(".cal-actions"),
      soundBtn: $('[data-act="sound"]'),
      fullscreenBtn: $('[data-act="fullscreen"]'),
      modalLayer: $("#modalLayer"),
      infoModal: $('[data-modal="info"]'),
      shortcutsModal: $('[data-modal="shortcuts"]'),
      summaryModal: $('[data-modal="summary"]'),
      confirmModal: $('[data-modal="confirm"]'),
      summaryImage: $("#summaryImage"),
      summaryStars: $("#summaryStars"),
      summaryKicker: $("#summaryKicker"),
      summaryTitle: $("#summaryTitle"),
      summarySub: $("#summarySub"),
      sumQuietTime: $("#sumQuietTime"),
      sumQuietPct: $("#sumQuietPct"),
      sumEvents: $("#sumEvents"),
      sumStreak: $("#sumStreak"),
      summaryMessage: $("#summaryMessage"),
      rewardTicket: $("#rewardTicket"),
      rewardTitle: $("#rewardTitle"),
      rewardDetail: $("#rewardDetail"),
      rewardStatus: $("#rewardStatus"),
      confirmTitle: $("#confirmTitle"),
      confirmText: $("#confirmText"),
      confirmYes: $('[data-confirm="yes"]'),
      confirmNo: $('[data-confirm="no"]'),
      drawerLayer: $("#drawerLayer"),
      drawer: $(".drawer"),
      sensRange: $("#sensRange"),
      sensPresets: $("#sensPresets"),
      sensReadout: $("#sensReadout"),
      thresholdHint: $("#thresholdHint"),
      liveMeterFill: $("#liveMeterFill"),
      liveMeterMark: $("#liveMeterMark"),
      soundToggle: $("#soundToggle"),
      setupSoundToggle: $("#setupSoundToggle"),
      setupSfxPack: $("#setupSfxPack"),
      setupSfxVolume: $("#setupSfxVolume"),
      setupSfxVolumeValue: $("#setupSfxVolumeValue"),
      setupSfxTest: $("#setupSfxTest"),
      setupWarnSound: $("#setupWarnSound"),
      setupCountdownSound: $("#setupCountdownSound"),
      setupNoiseDelay: $("#setupNoiseDelay"),
      setupNoiseDelayValue: $("#setupNoiseDelayValue"),
      drawerSfxPack: $("#drawerSfxPack"),
      drawerSfxVolume: $("#drawerSfxVolume"),
      drawerSfxVolumeValue: $("#drawerSfxVolumeValue"),
      drawerSfxTest: $("#drawerSfxTest"),
      drawerWarnSound: $("#drawerWarnSound"),
      drawerCountdownSound: $("#drawerCountdownSound"),
      drawerNoiseDelay: $("#drawerNoiseDelay"),
      drawerNoiseDelayValue: $("#drawerNoiseDelayValue"),
      protectToggleDrawer: $("#protectToggleDrawer"),
      reduceMotionToggle: $("#reduceMotionToggle"),
      drawerTheme: $("#drawerTheme"),
      drawerGoal: $("#drawerGoal"),
      drawerDuration: $("#drawerDuration"),
      drawerReward: $("#drawerReward"),
      drawerMode: $("#drawerMode"),
      fxCanvas: $("#fxCanvas"),
      toastStack: $("#toastStack"),
    };
  }

  /* ---------------- dashboard UI ---------------- */

  function buildThemeCards() {
    refs.themeGrid.innerHTML = "";
    KP.themes.forEach((t, idx) => {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "theme-card";
      card.dataset.theme = t.id;
      card.setAttribute("role", "radio");
      card.setAttribute("aria-checked", "false");
      card.setAttribute("aria-label", t.name + " – " + t.tagline);
      card.innerHTML =
        '<span class="theme-thumb">' +
        '<canvas aria-hidden="true"></canvas>' +
        '<span class="theme-check"><svg><use href="#i-check"/></svg></span>' +
        '<span class="theme-items">' +
        currentGoal(t) +
        " " +
        t.itemNoun +
        "</span>" +
        "</span>" +
        '<span class="theme-info">' +
        '<span class="theme-info-text"><span class="theme-name">' +
        t.name +
        '</span><span class="theme-tagline">' +
        t.tagline +
        "</span></span>" +
        (t.badge ? '<span class="theme-badge ' + (t.badgeClass || "") + '">' + t.badge + "</span>" : "") +
        "</span>";
      card.addEventListener("click", () => {
        if (session && session.active) return;
        selectTheme(t.id);
      });
      refs.themeGrid.appendChild(card);
    });
  }

  function renderThumbnails() {
    const token = ++app.thumbnailToken;
    const cards = $$(".theme-card", refs.themeGrid);
    requestAnimationFrame(() => {
      if (token !== app.thumbnailToken) return;
      cards.forEach((card) => {
        const canvas = $("canvas", card);
        const t = KP.themeById(card.dataset.theme);
        if (!canvas || !t) return;
        try {
          const scene = t.create(canvas);
          const st = previewState(0.62, 0.24, 0.55);
          for (let f = 0; f < 72; f++) {
            st.elapsed += 1 / 60;
            scene.render(1 / 60, st);
          }
        } catch (err) {
          console.error("Thumbnail " + t.id + " fehlgeschlagen:", err);
        }
      });
    });
  }

  function selectTheme(id) {
    if (!KP.themeById(id)) return;
    app.themeId = id;
    saveSettings({ theme: id });
    syncThemeUI();
    syncGoalUI();
    syncSharkUI();
    syncRoundUI();
    syncSetupSummary();
    restartHero();
  }

  function syncAllUI() {
    syncThemeUI();
    syncDurationUI();
    syncSensitivityUI();
    syncGoalUI();
    syncSharkUI();
    syncRewardUI();
    syncMicUI();
    syncRoundUI();
    syncToggleUI();
    syncAudioSettings();
    syncSetupSummary();
    updateSoundIcon();
    updateFullscreenIcon();
    refs.customMinutes.value = String(app.customMinutes);
    if (session && session.active) updateDrawerMeta();
  }

  function syncThemeUI() {
    const t = theme();
    $$(".theme-card", refs.themeGrid).forEach((card) => {
      const active = card.dataset.theme === t.id;
      card.classList.toggle("is-active", active);
      card.setAttribute("aria-checked", active ? "true" : "false");
    });
    refs.previewTheme.textContent = t.name;
    refs.previewCountLabel.textContent = "von " + currentGoal(t) + " " + dative(t);
    if (refs.drawerTheme) refs.drawerTheme.textContent = t.name;
    if (refs.drawerGoal) refs.drawerGoal.textContent = currentGoal(t) + " " + t.itemNoun;
  }

  function syncDurationUI() {
    const isPreset = !app.customActive && PRESET_MINUTES.indexOf(app.minutes) !== -1;
    $$("button", refs.durationPicker).forEach((btn) => {
      const raw = btn.dataset.minutes;
      if (raw === "custom") {
        btn.classList.toggle("is-active", !isPreset);
      } else {
        btn.classList.toggle("is-active", isPreset && Number(raw) === app.minutes);
      }
    });
    refs.customWrap.hidden = isPreset;
    refs.customMinutes.value = String(app.customMinutes);
    refs.previewDuration.textContent = KP.formatClock(app.minutes * 60);
    syncSetupSummary();
    syncRoundUI();
  }

  function syncSensitivityUI() {
    const preset = presetFromSlider(app.sensValue);
    const key = preset ? preset.key : null;
    $$("button", refs.sensitivityPicker).forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.sens === key);
    });
    $$("button", refs.sensPresets).forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.sens === key);
    });
    refs.sensRange.value = String(Math.round(app.sensValue));
    refs.dashSensRange.value = String(Math.round(app.sensValue));
    refs.sensReadout.textContent = preset ? preset.label : "Individuell";
    refs.dashSensValue.textContent = preset ? preset.label : "Individuell";
    refs.sensitivityHint.textContent = preset ? preset.hint : "Individuell justiert – du kannst das jederzeit live ändern.";
    const margin = marginFromSlider(app.sensValue);
    refs.thresholdHint.textContent = "Die Schwelle liegt " + margin.toFixed(0) + " dB über dem gemessenen Raumpegel.";
    const threshold = session && session.active ? session.threshold : demoThreshold(app.sensValue);
    const pct = clamp(threshold, 0.08, 0.92) * 100;
    refs.liveMeterMark.style.left = pct + "%";
    refs.dashSensMark.style.left = pct + "%";
    refs.dashSensFill.style.clipPath = "inset(0 " + Math.round(100 - pct) + "% 0 0)";
    if (refs.previewThresholdMark) refs.previewThresholdMark.style.left = pct + "%";
  }

  function syncGoalUI() {
    const t = theme();
    const b = themeBounds(t);
    const goal = currentGoal(t);
    refs.goalRange.min = String(b.min);
    refs.goalRange.max = String(b.max);
    refs.goalRange.value = String(goal);
    refs.goalValue.textContent = String(goal);
    refs.goalNoun.textContent = t.itemNoun;
    refs.goalHint.textContent =
      "So viele " + t.itemNoun + " warten – jedes Ziel braucht ein Stück ruhige Zeit. Maximal " + b.max + ".";
    refs.themeExtraNote.hidden = true;
    refs.themeExtraNote.textContent = "";
    $$(".theme-card", refs.themeGrid).forEach((card) => {
      const ct = KP.themeById(card.dataset.theme);
      const badge = $(".theme-items", card);
      if (ct && badge) badge.textContent = currentGoal(ct) + " " + ct.itemNoun;
    });
  }

  function syncRewardUI() {
    const isCustom = app.rewardType === "custom";
    refs.rewardSelect.value = isCustom ? "custom" : app.rewardType;
    refs.rewardCustom.hidden = !isCustom;
    if (isCustom) refs.rewardCustom.value = app.rewardCustom;
    const info = rewardInfo();
    refs.rewardHint.textContent =
      isCustom && !app.rewardCustom.trim()
        ? "Trag eine eigene Belohnung ein – sie wird am Ende enthüllt."
        : "Wird bei ★★ oder mehr am Ende der Stunde enthüllt: " + info.detail;
    if (refs.drawerReward) refs.drawerReward.textContent = info.label;
  }

  function syncSharkUI() {
    const ocean = theme().id === "ocean";
    refs.sharkControls.hidden = !ocean;
    refs.setupExtras.classList.toggle("has-shark", ocean);
    refs.sharkRange.value = String(app.sharkAppetite);
    refs.sharkValue.textContent = String(app.sharkAppetite);
    refs.drawerSharkControls.hidden = !ocean;
    refs.drawerSharkRange.value = String(app.sharkAppetite);
    refs.drawerSharkValue.textContent = sharkWord(app.sharkAppetite);
    refs.sharkHint.textContent =
      app.sharkAppetite === 1
        ? "Der Hai schnappt sich pro Angriff einen Fisch. Mit Fortschrittsschutz taucht er danach wieder auf."
        : "Der Hai schnappt sich pro Angriff " + app.sharkAppetite + " Fische. Mit Fortschrittsschutz tauchen sie danach wieder auf.";
  }

  function syncRoundUI() {
    const t = theme();
    const bounds = themeBounds(t);
    const count = currentGoal(t);
    const interval = effectiveInterval(t, count, app.minutes);
    const total = interval * count;
    refs.intervalRange.value = String(interval);
    refs.intervalValue.textContent = formatSpan(interval);
    refs.roundTotal.textContent = formatSpan(total);
    refs.intervalAuto.classList.toggle("is-active", app.intervalMode === "auto");
    const fits = total <= app.minutes * 60;
    refs.roundFit.textContent = fits ? "Passt in die Stunde" : "Dauert länger als die Stunde";
    refs.roundFit.className = "round-fit " + (fits ? "ok" : "warn");

    const sessionCount = session && session.active ? session.itemTotal : count;
    const sessionInterval = session && session.active ? session.interval : interval;
    const sessionTotal = session && session.active ? session.goalSeconds : total;
    refs.drawerGoalRange.min = String(bounds.min);
    refs.drawerGoalRange.max = String(bounds.max);
    refs.drawerGoalRange.value = String(sessionCount);
    refs.drawerRoundGoalValue.textContent = String(sessionCount);
    refs.drawerIntervalRange.value = String(sessionInterval);
    refs.drawerRoundIntervalValue.textContent = formatSpan(sessionInterval);
    refs.drawerRoundTotal.textContent = formatSpan(sessionTotal);
    refs.drawerIntervalAuto.classList.toggle("is-active", app.intervalMode === "auto");
    let sessionFits = sessionTotal <= (session && session.active ? session.duration : app.minutes * 60);
    let remaining = 0;
    let required = sessionTotal;
    if (session && session.active) {
      required = Math.max(0, session.goalSeconds - session.progressBase);
      remaining = Math.max(0, session.duration - session.elapsed);
      sessionFits = required <= remaining + 0.5;
    }
    refs.drawerRoundFit.textContent = sessionFits ? "Passt" : "Zu lang";
    refs.drawerRoundFit.style.color = sessionFits ? "var(--mint)" : "var(--amber)";
    refs.drawerRoundHint.textContent =
      session && session.active
        ? sessionFits
          ? "Noch " + formatSpan(required) + " ruhige Zeit bis zur vollen Szene. Änderungen gelten sofort."
          : "Es fehlen " + formatSpan(required) + " ruhige Zeit, aber nur noch " + formatSpan(remaining) + " übrig. Verkürze die Zeit pro Ziel oder die Ziele."
        : "Änderungen gelten sofort für diese Runde. Die Stunde pausiert dabei.";
  }

  function buildProgressTicks(n) {
    const count = Math.max(1, Math.round(Number(n) || 1));
    refs.progressTicks.innerHTML = "";
    for (let i = 1; i < count; i++) {
      const tick = document.createElement("i");
      refs.progressTicks.appendChild(tick);
    }
    refs.progressTicks.style.gridTemplateColumns = "repeat(" + count + ", 1fr)";
  }

  function applySessionRound() {
    if (!session || !session.active) {
      syncRoundUI();
      return;
    }
    const t = theme();
    const count = currentGoal(t);
    const interval = effectiveInterval(t, count, session.minutes);
    const goalSeconds = Math.max(1, interval * count);
    session.itemTotal = count;
    session.interval = interval;
    session.goalSeconds = goalSeconds;
    session.progress = clamp(session.progressBase / goalSeconds);
    session.items = Math.floor(session.progress * count + 1e-6);
    if (session.scene) session.scene.setItemCount(count);
    buildProgressTicks(count);
    refs.hudGoal.textContent = count + " " + t.itemNoun;
    refs.progressFill.style.width = Math.round(session.progress * 1000) / 10 + "%";
    refs.progressText.textContent = session.items + " von " + count + " " + dative(t);
    updateDrawerMeta();
    syncRoundUI();
  }

  function setIntervalManual(value) {
    app.intervalMode = "manual";
    app.intervalValue = clamp(Math.round(Number(value) || 10), 10, 900);
    saveSettings();
    if (session && session.active) applySessionRound();
    else syncRoundUI();
  }

  function setIntervalAuto() {
    app.intervalMode = "auto";
    saveSettings();
    if (session && session.active) applySessionRound();
    else syncRoundUI();
  }

  function sharkWord(n) {
    return n + (n === 1 ? " Fisch" : " Fische");
  }

  function setSharkAppetite(n) {
    app.sharkAppetite = clamp(Math.round(Number(n) || 1), 1, 5);
    saveSettings();
    syncSharkUI();
  }

  function selectedMicLabel() {
    if (audio && audio.active && audio.deviceLabel) return audio.deviceLabel;
    const d = micDevices.find((device) => device.deviceId === app.micDeviceId);
    if (d) return d.label || "Mikrofon";
    if (app.micDeviceId) return "Gespeichertes Mikrofon";
    return "Automatisch";
  }

  function fillMicSelect(select) {
    if (!select) return;
    const selected = app.micDeviceId || "";
    select.innerHTML = "";
    const auto = document.createElement("option");
    auto.value = "";
    auto.textContent = "Automatisch (Standard)";
    select.appendChild(auto);
    const seen = new Set();
    let found = false;
    micDevices.forEach((device, index) => {
      if (!device.deviceId || seen.has(device.deviceId)) return;
      seen.add(device.deviceId);
      const opt = document.createElement("option");
      opt.value = device.deviceId;
      opt.textContent = device.label || "Mikrofon " + (index + 1);
      select.appendChild(opt);
      if (device.deviceId === selected) found = true;
    });
    if (selected && !found) {
      const missing = document.createElement("option");
      missing.value = selected;
      missing.textContent = "Gespeichertes Mikrofon (nicht verfügbar)";
      select.appendChild(missing);
    }
    select.value = selected;
    if (select.value !== selected) select.value = "";
  }

  function syncMicUI() {
    fillMicSelect(refs.micSelect);
    fillMicSelect(refs.micSelectDrawer);
    fillMicSelect(refs.calMicSelect);
    const label = selectedMicLabel();
    refs.drawerMicState.textContent = label;
    const count = micDevices.length;
    let hint;
    if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) {
      hint = "Dieser Browser unterstützt die Mikrofonauswahl nicht.";
    } else if (count === 0) {
      hint = "Noch kein Mikrofon gefunden – beim Start fragt der Browser nach dem Zugriff.";
    } else {
      hint = count + (count === 1 ? " Eingang gefunden" : " Eingänge gefunden") + " · Auswahl wird gespeichert.";
    }
    refs.micHint.textContent = hint;
    refs.micHint.classList.remove("is-error", "is-ok");
    if (session && session.demo) {
      refs.drawerMicHint.textContent = "Demo-Modus: kein Mikrofon aktiv. Die Auswahl gilt für die nächste Stunde.";
    } else if (audio && audio.usedFallback) {
      refs.drawerMicHint.textContent = "Ausgewähltes Mikrofon nicht verfügbar – das Standardgerät wird verwendet.";
      refs.drawerMicHint.classList.add("is-error");
    } else {
      refs.drawerMicHint.textContent = "Beim Wechsel wird der Raum neu eingemessen.";
      refs.drawerMicHint.classList.remove("is-error");
    }
  }

  async function refreshMicDevices(requestPermission) {
    if (micRefreshBusy) return;
    if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) {
      refs.micHint.textContent = "Dieser Browser unterstützt die Mikrofonauswahl nicht.";
      refs.micHint.classList.add("is-error");
      return;
    }
    micRefreshBusy = true;
    refs.micHint.classList.remove("is-error", "is-ok");
    try {
      const canRequest = requestPermission && !(audio && audio.active) && !(session && session.demo);
      if (canRequest) {
        refs.micHint.textContent = "Mikrofonzugriff wird angefragt …";
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
        stream.getTracks().forEach((t) => t.stop());
      }
      const devices = await navigator.mediaDevices.enumerateDevices();
      micDevices = devices.filter((d) => d.kind === "audioinput");
      syncMicUI();
      if (requestPermission && canRequest) {
        refs.micHint.classList.add("is-ok");
        toast("Mikrofone geladen. Du kannst jetzt das gewünschte Gerät auswählen.", "", "#i-mic");
      }
      updateCalDeviceName();
    } catch (err) {
      refs.micHint.textContent = KP.describeMicError(err);
      refs.micHint.classList.add("is-error");
      toast(KP.describeMicError(err), "warn", "#i-mic");
    } finally {
      micRefreshBusy = false;
    }
  }

  function onMicSelected(deviceId) {
    app.micDeviceId = deviceId || "";
    saveSettings();
    syncMicUI();
    updateCalDeviceName();
    if (session && session.active && !session.demo) {
      if (session.phase === "finishing" || session.phase === "done") return;
      if (session.phase === "boot" && session.micStarting && !(audio && audio.active)) {
        toast("Mikrofon gespeichert. Bitte die aktuelle Freigabe abwarten – danach wird es verwendet.", "", "#i-mic");
        return;
      }
      micToken++;
      session.micStarting = false;
      audio.stop();
      closeDrawer({ skipResume: true });
      if (session.phase === "running") pauseSession();
      toast("Mikrofon gewechselt – der Raum wird neu eingemessen.", "", "#i-mic");
      startMicAndCalibrate({});
    } else if (session && session.demo) {
      toast("Im Demo-Modus bleibt das Mikrofon aus. Die Auswahl gilt für die nächste Stunde.", "", "#i-info");
    }
  }

  function updateCalDeviceName() {
    if (!refs.calDeviceName) return;
    let label;
    let show = false;
    if (session && session.demo) {
      label = "Demo-Modus – kein Mikrofon";
      show = true;
    } else if (audio && audio.active && audio.deviceLabel) {
      label = audio.deviceLabel + (audio.usedFallback ? " (Standard, Auswahl nicht verfügbar)" : "");
      show = !!audio.usedFallback;
    } else if (app.micDeviceId) {
      const d = micDevices.find((device) => device.deviceId === app.micDeviceId);
      label = d ? d.label || "Ausgewähltes Mikrofon" : "Ausgewähltes Mikrofon";
      show = false;
    } else {
      label = "Automatisch";
      show = false;
    }
    refs.calDeviceName.textContent = "Mikrofon: " + label;
    refs.calDevice.hidden = !show;
  }

  function setGoal(n) {
    const t = theme();
    const b = themeBounds(t);
    const value = clamp(Math.round(Number(n) || b.fallback), b.min, b.max);
    app.itemCounts[t.id] = value;
    saveSettings();
    syncGoalUI();
    syncSetupSummary();
    syncThemeUI();
    if (session && session.active) applySessionRound();
    else syncRoundUI();
  }

  function syncToggleUI() {
    refs.protectToggle.checked = app.protect;
    refs.protectToggleDrawer.checked = app.protect;
    refs.soundToggle.checked = app.sound;
    refs.reduceMotionToggle.checked = app.reduceMotion;
  }

  function syncAudioSettings() {
    refs.setupSoundToggle.checked = app.sound;
    refs.soundToggle.checked = app.sound;
    refs.setupSfxPack.value = app.sfxPack;
    refs.drawerSfxPack.value = app.sfxPack;
    refs.setupSfxVolume.value = String(app.sfxVolume);
    refs.drawerSfxVolume.value = String(app.sfxVolume);
    refs.setupSfxVolumeValue.textContent = app.sfxVolume + " %";
    refs.drawerSfxVolumeValue.textContent = app.sfxVolume + " %";
    refs.setupWarnSound.checked = app.warnSound;
    refs.drawerWarnSound.checked = app.warnSound;
    refs.setupCountdownSound.checked = app.countdownSound;
    refs.drawerCountdownSound.checked = app.countdownSound;
    refs.setupNoiseDelay.value = String(app.noiseDelay);
    refs.drawerNoiseDelay.value = String(app.noiseDelay);
    refs.setupNoiseDelayValue.textContent = app.noiseDelay.toFixed(1).replace(".", ",") + " s";
    refs.drawerNoiseDelayValue.textContent = app.noiseDelay.toFixed(1).replace(".", ",") + " s";
  }

  function setSfxVolume(value) {
    app.sfxVolume = clamp(Math.round(Number(value) || 0), 0, 100);
    sound.setVolume(app.sfxVolume / 100);
    saveSettings();
    syncAudioSettings();
  }

  function setSfxPack(pack) {
    app.sfxPack = pack === "retro" || pack === "clear" ? pack : "soft";
    sound.setPack(app.sfxPack);
    saveSettings();
    syncAudioSettings();
    if (app.sound) sound.test();
  }

  function setWarnSound(enabled) {
    app.warnSound = !!enabled;
    saveSettings();
    syncAudioSettings();
  }

  function setCountdownSound(enabled) {
    app.countdownSound = !!enabled;
    saveSettings();
    syncAudioSettings();
  }

  function setNoiseDelay(value) {
    app.noiseDelay = clamp(Number(value) || 0.3, 0.2, 2);
    saveSettings();
    syncAudioSettings();
  }

  function syncSetupSummary() {
    const t = theme();
    refs.setupSummary.textContent =
      t.name +
      " · " +
      app.minutes +
      " " +
      minuteWord(app.minutes) +
      " · " +
      currentGoal(t) +
      " " +
      t.itemNoun;
  }

  function updateSoundIcon() {
    if (!refs.soundBtn) return;
    const use = $("use", refs.soundBtn);
    if (use) use.setAttribute("href", app.sound ? "#i-volume" : "#i-volume-off");
    refs.soundBtn.title = app.sound ? "Töne ausschalten (M)" : "Töne einschalten (M)";
  }

  function updateFullscreenIcon() {
    if (!refs.fullscreenBtn) return;
    const use = $("use", refs.fullscreenBtn);
    const active = !!document.fullscreenElement;
    if (use) use.setAttribute("href", active ? "#i-shrink" : "#i-expand");
    refs.fullscreenBtn.title = active ? "Vollbild verlassen (F)" : "Vollbild (F)";
  }

  function updateDrawerMeta() {
    if (!session) return;
    const t = theme();
    refs.drawerTheme.textContent = t.name;
    refs.drawerGoal.textContent = session.itemTotal + " " + t.itemNoun;
    refs.drawerDuration.textContent = session.minutes + " " + minuteWord(session.minutes);
    refs.drawerReward.textContent = session.reward ? session.reward.label : rewardInfo().label;
    refs.drawerMode.textContent = session.demo ? "Demo-Modus" : "Mikrofon";
  }

  /* ---------------- hero preview ---------------- */

  function stopHero() {
    if (hero.raf) cancelAnimationFrame(hero.raf);
    hero.raf = 0;
  }

  function restartHero() {
    stopHero();
    const t = theme();
    if (!t) return;
    hero.scene = t.create(refs.heroCanvas);
    hero.theme = t.id;
    hero.time = 0;
    hero.count = -1;
    startHero();
  }

  function startHero() {
    if (!hero.scene) return;
    stopHero();
    hero.last = performance.now();
    const loop = (ts) => {
      if (!hero.scene || (session && session.active)) {
        hero.raf = 0;
        return;
      }
      const dt = Math.min(0.05, Math.max(0.001, (ts - hero.last) / 1000 || 0.016));
      hero.last = ts;
      hero.time += dt;
      const progress = 0.6 + Math.sin(hero.time * 0.35) * 0.035;
      const level = 0.21 + Math.sin(hero.time * 0.72) * 0.035 + Math.sin(hero.time * 2.4) * 0.012;
      const st = previewState(progress, level, preview.threshold);
      st.elapsed = hero.time;
      st.reduceMotion = app.reduceMotion;
      st.itemCount = currentGoal(theme());
      hero.scene.render(dt, st);
      refs.previewMeterFill.style.clipPath = "inset(0 " + Math.round((1 - level) * 100) + "% 0 0)";
      const count = Math.floor(progress * st.itemCount + 0.001);
      if (count !== hero.count) {
        hero.count = count;
        refs.previewCount.textContent = String(count);
      }
      hero.raf = requestAnimationFrame(loop);
    };
    hero.raf = requestAnimationFrame(loop);
  }

  /* ---------------- stats ---------------- */

  function renderStats() {
    const stats = app.store.stats();
    refs.statSessions.textContent = String(stats.sessions);
    refs.statQuiet.innerHTML = Math.round(stats.quietSeconds / 60) + "<em> Min</em>";
    refs.statRatio.textContent = stats.ratio == null ? "–" : Math.round(stats.ratio * 100) + " %";
    refs.statStreak.innerHTML =
      stats.bestStreak == null ? "–" : KP.formatDurationShort(stats.bestStreak) + "<em> Min</em>";

    const days = app.store.last7();
    const max = Math.max(60, ...days.map((d) => d.quietSeconds));
    let weekTotal = 0;
    refs.barChart.innerHTML = "";
    days.forEach((d) => {
      weekTotal += d.quietSeconds;
      const col = document.createElement("div");
      col.className = "bar-col" + (d.quietSeconds <= 0 ? " is-empty" : "") + (d.isToday ? " is-today" : "");
      const h = d.quietSeconds <= 0 ? 3 : 5 + (d.quietSeconds / max) * 90;
      col.innerHTML =
        '<div class="bar" style="--h:' +
        Math.round(h) +
        'px" title="' +
        d.label +
        ", " +
        d.dayNumber +
        ": " +
        Math.round(d.quietSeconds / 60) +
        ' ruhige Minuten"></div><span>' +
        d.label +
        "</span>";
      refs.barChart.appendChild(col);
    });
    refs.chartBadge.textContent = weekTotal > 0 ? Math.round(weekTotal / 60) + " Min diese Woche" : "Noch keine Daten";

    const recent = app.store.recent(4);
    if (!recent.length) {
      refs.recentList.innerHTML = '<li class="empty">Sobald du die erste Stunde beendest, erscheint sie hier.</li>';
      refs.clearHistory.hidden = true;
    } else {
      refs.recentList.innerHTML = "";
      recent.forEach((h) => {
        const t = KP.themeById(h.themeId) || theme();
        const li = document.createElement("li");
        const ratio = Math.round((h.quietRatio || 0) * 100);
        li.innerHTML =
          '<span class="recent-dot" style="background:' +
          t.accent +
          '"></span><strong>' +
          (h.themeName || t.name) +
          '</strong><span class="recent-meta">' +
          KP.formatSessionDate(h.at) +
          " · " +
          ratio +
          " % ruhig</span>";
        refs.recentList.appendChild(li);
      });
      refs.clearHistory.hidden = false;
    }
  }

  /* ---------------- event binding ---------------- */

  function bindEvents() {
    $$("[data-start]").forEach((btn) =>
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        startSession({ demo: false });
      })
    );
    $$("[data-demo]").forEach((btn) =>
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        startSession({ demo: true });
      })
    );

    $$("[data-open]").forEach((btn) =>
      btn.addEventListener("click", () => {
        const which = btn.dataset.open;
        openModal(which === "shortcuts" ? "shortcuts" : "info");
      })
    );

    $$("[data-close]").forEach((btn) => btn.addEventListener("click", handleCloseRequest));

    refs.durationPicker.addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-minutes]");
      if (!btn) return;
      if (btn.dataset.minutes === "custom") {
        app.customActive = true;
        app.minutes = clamp(parseInt(refs.customMinutes.value, 10) || app.customMinutes || 20, 1, 180);
        app.customMinutes = app.minutes;
        refs.customWrap.hidden = false;
        refs.customMinutes.focus();
        refs.customMinutes.select();
      } else {
        app.customActive = false;
        app.minutes = Number(btn.dataset.minutes);
        app.customMinutes = app.minutes;
      }
      saveSettings();
      syncDurationUI();
    });

    refs.customMinutes.addEventListener("input", () => {
      const v = parseInt(refs.customMinutes.value, 10);
      if (isFinite(v) && v >= 1 && v <= 180) {
        app.customActive = true;
        app.minutes = v;
        app.customMinutes = v;
        saveSettings();
        syncDurationUI();
      }
    });
    refs.customMinutes.addEventListener("blur", () => {
      const v = parseInt(refs.customMinutes.value, 10);
      if (!isFinite(v) || v < 1 || v > 180) {
        refs.customMinutes.value = String(app.customMinutes);
      }
    });

    refs.sensitivityPicker.addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-sens]");
      if (!btn) return;
      const p = PRESETS[btn.dataset.sens];
      if (!p) return;
      app.sensValue = p.slider;
      app.sensitivity = p.key;
      saveSettings();
      syncSensitivityUI();
      applySensitivityLive();
    });

    refs.protectToggle.addEventListener("change", () => {
      app.protect = refs.protectToggle.checked;
      saveSettings();
      syncToggleUI();
    });
    refs.protectToggleDrawer.addEventListener("change", () => {
      app.protect = refs.protectToggleDrawer.checked;
      saveSettings();
      syncToggleUI();
    });
    refs.soundToggle.addEventListener("change", () => {
      setSound(refs.soundToggle.checked);
    });
    refs.setupSoundToggle.addEventListener("change", () => {
      setSound(refs.setupSoundToggle.checked);
    });
    refs.setupSfxPack.addEventListener("change", () => {
      setSfxPack(refs.setupSfxPack.value);
    });
    refs.drawerSfxPack.addEventListener("change", () => {
      setSfxPack(refs.drawerSfxPack.value);
    });
    refs.setupSfxVolume.addEventListener("input", () => {
      setSfxVolume(Number(refs.setupSfxVolume.value));
    });
    refs.drawerSfxVolume.addEventListener("input", () => {
      setSfxVolume(Number(refs.drawerSfxVolume.value));
    });
    refs.setupSfxTest.addEventListener("click", () => {
      if (!app.sound) setSound(true);
      sound.test();
    });
    refs.drawerSfxTest.addEventListener("click", () => {
      if (!app.sound) setSound(true);
      sound.test();
    });
    refs.setupWarnSound.addEventListener("change", () => {
      setWarnSound(refs.setupWarnSound.checked);
    });
    refs.drawerWarnSound.addEventListener("change", () => {
      setWarnSound(refs.drawerWarnSound.checked);
    });
    refs.setupCountdownSound.addEventListener("change", () => {
      setCountdownSound(refs.setupCountdownSound.checked);
    });
    refs.drawerCountdownSound.addEventListener("change", () => {
      setCountdownSound(refs.drawerCountdownSound.checked);
    });
    refs.setupNoiseDelay.addEventListener("input", () => {
      setNoiseDelay(Number(refs.setupNoiseDelay.value));
    });
    refs.drawerNoiseDelay.addEventListener("input", () => {
      setNoiseDelay(Number(refs.drawerNoiseDelay.value));
    });
    refs.reduceMotionToggle.addEventListener("change", () => {
      app.reduceMotion = refs.reduceMotionToggle.checked;
      saveSettings();
      syncToggleUI();
    });

    refs.sensRange.addEventListener("input", () => {
      setSensitivityValue(Number(refs.sensRange.value));
    });
    refs.dashSensRange.addEventListener("input", () => {
      setSensitivityValue(Number(refs.dashSensRange.value));
    });
    refs.sensPresets.addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-sens]");
      if (!btn) return;
      const p = PRESETS[btn.dataset.sens];
      if (!p) return;
      app.sensValue = p.slider;
      app.sensitivity = p.key;
      saveSettings();
      syncSensitivityUI();
      applySensitivityLive();
    });

    refs.goalRange.addEventListener("input", () => {
      setGoal(Number(refs.goalRange.value));
    });
    $$("[data-goal-delta]").forEach((btn) =>
      btn.addEventListener("click", () => {
        setGoal(currentGoal(theme()) + Number(btn.dataset.goalDelta));
      })
    );
    refs.rewardSelect.addEventListener("change", () => {
      app.rewardType = refs.rewardSelect.value;
      saveSettings();
      syncRewardUI();
      if (app.rewardType === "custom") {
        refs.rewardCustom.hidden = false;
        refs.rewardCustom.focus();
      }
    });
    refs.rewardCustom.addEventListener("input", () => {
      app.rewardCustom = refs.rewardCustom.value.slice(0, 70);
      saveSettings();
      refs.rewardHint.textContent =
        app.rewardCustom.trim()
          ? "Eigene Belohnung: " + app.rewardCustom.trim()
          : "Trag eine eigene Belohnung ein – sie wird am Ende enthüllt.";
      if (refs.drawerReward) refs.drawerReward.textContent = rewardInfo().label;
    });

    refs.sharkRange.addEventListener("input", () => {
      setSharkAppetite(Number(refs.sharkRange.value));
    });
    $$("[data-shark-delta]").forEach((btn) =>
      btn.addEventListener("click", () => {
        setSharkAppetite(app.sharkAppetite + Number(btn.dataset.sharkDelta));
      })
    );

    refs.intervalRange.addEventListener("input", () => {
      setIntervalManual(Number(refs.intervalRange.value));
    });
    refs.drawerIntervalRange.addEventListener("input", () => {
      setIntervalManual(Number(refs.drawerIntervalRange.value));
    });
    refs.intervalAuto.addEventListener("click", setIntervalAuto);
    refs.drawerIntervalAuto.addEventListener("click", setIntervalAuto);
    refs.drawerGoalRange.addEventListener("input", () => {
      setGoal(Number(refs.drawerGoalRange.value));
    });
    refs.drawerSharkRange.addEventListener("input", () => {
      setSharkAppetite(Number(refs.drawerSharkRange.value));
    });

    refs.micSelect.addEventListener("change", () => {
      onMicSelected(refs.micSelect.value);
    });
    refs.micSelectDrawer.addEventListener("change", () => {
      onMicSelected(refs.micSelectDrawer.value);
    });
    refs.calMicSelect.addEventListener("change", () => {
      onMicSelected(refs.calMicSelect.value);
    });
    refs.micRefresh.addEventListener("click", () => {
      refreshMicDevices(true);
    });
    refs.micRefreshDrawer.addEventListener("click", () => {
      refreshMicDevices(true);
    });
    if (navigator.mediaDevices && navigator.mediaDevices.addEventListener) {
      navigator.mediaDevices.addEventListener(
        "devicechange",
        KP.debounce(() => {
          refreshMicDevices(false);
        }, 350)
      );
    }

    $("#clearHistory").addEventListener("click", () => {
      openConfirm({
        title: "Verlauf wirklich löschen?",
        text: "Alle gespeicherten Stunden und ruhigen Minuten auf diesem Gerät werden entfernt. Das lässt sich nicht rückgängig machen.",
        yesLabel: "Alles löschen",
        onYes: () => {
          app.store.clearHistory();
          renderStats();
          toast("Verlauf gelöscht. Frischer Start!", "", "#i-reset");
        },
      });
    });

    refs.session.addEventListener("click", onSessionClick);
    refs.session.addEventListener("mousemove", markActivity, { passive: true });
    refs.session.addEventListener("pointerdown", markActivity, { passive: true });
    refs.session.addEventListener("touchstart", markActivity, { passive: true });

    refs.demoRange.addEventListener("input", () => {
      if (!session) return;
      session.demoLevel = clamp(Number(refs.demoRange.value) / 100, 0, 1);
      updateDemoReadout();
    });

    refs.modalLayer.addEventListener("click", (e) => {
      if (e.target.classList.contains("modal-backdrop")) {
        if (modal.open === "info" || modal.open === "shortcuts") closeModals();
      }
    });
    refs.modalLayer.addEventListener("click", (e) => {
      const yes = e.target.closest("[data-confirm='yes']");
      const no = e.target.closest("[data-confirm='no']");
      if (yes) {
        const cb = app.confirm;
        app.confirm = null;
        closeModals();
        if (cb && cb.onYes) cb.onYes();
      } else if (no) {
        cancelConfirm();
      }
      const action = e.target.closest("[data-summary-action]");
      if (action) handleSummaryAction(action.dataset.summaryAction);
    });

    refs.drawerLayer.addEventListener("click", (e) => {
      if (e.target.closest("[data-close-drawer]")) {
        closeDrawer();
      }
      if (e.target.closest("[data-recalibrate]")) {
        recalibrateFromDrawer();
      }
    });
    refs.drawerLayer.addEventListener("click", onSessionClick);

    document.addEventListener("keydown", onKeydown);
    document.addEventListener("fullscreenchange", updateFullscreenIcon);
    window.addEventListener("scroll", updateTopbar, { passive: true });
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("resize", KP.debounce(onWindowResize, 420));
    window.addEventListener("beforeunload", () => {
      if (session && session.active) audio.stop();
    });
  }

  function updateTopbar() {
    if (!refs.topbar) return;
    refs.topbar.classList.toggle("is-scrolled", window.scrollY > 12);
  }

  function onWindowResize() {
    if (session && session.active) return;
    if (refs.heroCanvas && refs.heroCanvas.getBoundingClientRect().width > 4) {
      restartHero();
      renderThumbnails();
    }
  }

  function setSound(enabled) {
    app.sound = !!enabled;
    sound.setEnabled(app.sound);
    sound.setVolume(app.sfxVolume / 100);
    sound.setPack(app.sfxPack);
    saveSettings();
    syncToggleUI();
    syncAudioSettings();
    updateSoundIcon();
    if (app.sound) sound.tone(660, 0, 0.18, "sine", 0.035);
  }

  function setSensitivityValue(value) {
    app.sensValue = clamp(Number(value) || 0, 0, 100);
    const p = presetFromSlider(app.sensValue);
    app.sensitivity = p ? p.key : "individuell";
    saveSettings();
    syncSensitivityUI();
    applySensitivityLive();
  }

  function applySensitivityLive() {
    audio.setMargin(marginFromSlider(app.sensValue));
    if (session && session.demo) {
      session.threshold = demoThreshold(app.sensValue);
    }
    if (session && session.active) {
      refs.liveMeterMark.style.left = clamp(session.threshold, 0.08, 0.92) * 100 + "%";
    }
  }

  /* ---------------- modal helpers ---------------- */

  function openModal(name) {
    modal.lastFocus = document.activeElement;
    modal.open = name;
    refs.modalLayer.hidden = false;
    document.body.classList.add("modal-open");
    $$(".modal-backdrop", refs.modalLayer).forEach((b) => {
      b.hidden = b.dataset.modal !== name;
    });
    const backdrop = $('[data-modal="' + name + '"]', refs.modalLayer);
    if (backdrop) {
      const focusTarget = backdrop.querySelector(".modal-close, button, [tabindex]");
      if (focusTarget) setTimeout(() => focusTarget.focus({ preventScroll: true }), 50);
    }
  }

  function closeModals() {
    refs.modalLayer.hidden = true;
    document.body.classList.remove("modal-open");
    $$(".modal-backdrop", refs.modalLayer).forEach((b) => (b.hidden = true));
    modal.open = null;
    if (modal.lastFocus && document.contains(modal.lastFocus)) {
      try {
        modal.lastFocus.focus({ preventScroll: true });
      } catch (e) {
        /* ignore */
      }
    }
    modal.lastFocus = null;
  }

  function handleCloseRequest() {
    const name = modal.open;
    if (name === "summary") {
      closeModals();
      leaveSession();
      return;
    }
    if (name === "confirm") {
      cancelConfirm();
      return;
    }
    closeModals();
  }

  function openConfirm(opts) {
    app.confirm = { onYes: opts.onYes, resume: !!opts.resume };
    refs.confirmTitle.textContent = opts.title || "Sicher?";
    refs.confirmText.textContent = opts.text || "";
    refs.confirmYes.textContent = opts.yesLabel || "Beenden";
    openModal("confirm");
  }

  function cancelConfirm() {
    const cb = app.confirm;
    app.confirm = null;
    closeModals();
    if (cb && cb.resume && session && session.phase === "paused") resumeSession();
  }

  function openEndConfirm() {
    if (!session || !session.active || session.phase === "finishing" || session.phase === "done") return;
    let resume = false;
    if (session.phase === "running") {
      pauseSession();
      resume = true;
    }
    openConfirm({
      title: "Stunde beenden?",
      text: "Der Fortschritt dieser Runde wird gespeichert. Du siehst danach die Zusammenfassung.",
      yesLabel: "Beenden",
      resume: resume,
      onYes: () => endSession("manual"),
    });
  }

  function showSummary(data) {
    refs.summaryKicker.textContent = data.completed ? "Szene vollendet" : "Stunde beendet";
    refs.summaryTitle.textContent = data.title;
    refs.summarySub.textContent = data.subtitle;
    refs.summaryStars.innerHTML = "";
    for (let i = 0; i < 3; i++) {
      const span = document.createElement("span");
      span.className = "star" + (i < data.stars ? " on" : "");
      span.textContent = "★";
      refs.summaryStars.appendChild(span);
    }
    if (data.image) {
      refs.summaryImage.src = data.image;
      refs.summaryImage.style.display = "block";
    } else {
      refs.summaryImage.removeAttribute("src");
      refs.summaryImage.style.display = "none";
    }
    refs.sumQuietTime.textContent = KP.formatMinutes(data.quietSeconds);
    refs.sumQuietPct.textContent = Math.round(data.quietRatio * 100) + " %";
    refs.sumEvents.textContent = String(data.events);
    refs.sumStreak.textContent = data.bestStreak >= 60 ? KP.formatMinutes(data.bestStreak) : Math.round(data.bestStreak) + " Sek";
    const reward = data.reward || rewardInfo();
    refs.rewardTitle.textContent = reward.label;
    refs.rewardDetail.textContent = reward.detail;
    refs.rewardStatus.textContent = data.rewardUnlocked ? "Freigeschaltet" : "Noch gesperrt";
    refs.rewardTicket.classList.toggle("is-locked", !data.rewardUnlocked);
    refs.summaryMessage.textContent = data.message;
    if (app.sound && data.rewardUnlocked) sound.reward();
    openModal("summary");
  }

  function handleSummaryAction(action) {
    const wasDemo = app.lastDemo;
    if (action === "again") {
      closeModals();
      leaveSession({ keepScroll: true });
      startSession({ demo: wasDemo });
    } else if (action === "themes") {
      closeModals();
      leaveSession({ scrollTo: "#themes" });
    }
  }

  /* ---------------- settings drawer ---------------- */

  function openDrawer() {
    if (!session || !session.active) return;
    app.drawerWasRunning = session.phase === "running";
    if (app.drawerWasRunning) pauseSession();
    refs.drawerLayer.hidden = false;
    updateDrawerMeta();
    syncSensitivityUI();
    syncMicUI();
    syncRoundUI();
    syncAudioSettings();
    refreshMicDevices(false);
    updateDrawerMeter();
    setTimeout(() => refs.sensRange.focus({ preventScroll: true }), 120);
  }

  function closeDrawer(opts) {
    if (refs.drawerLayer.hidden) return;
    refs.drawerLayer.hidden = true;
    if (!(opts && opts.skipResume) && app.drawerWasRunning && session && session.phase === "paused") {
      resumeSession();
    }
    app.drawerWasRunning = false;
  }

  function updateDrawerMeter() {
    if (!session) return;
    const level = session.level;
    refs.liveMeterFill.style.clipPath = "inset(0 " + Math.round((1 - level) * 100) + "% 0 0)";
    refs.liveMeterMark.style.left = clamp(session.threshold, 0.06, 0.94) * 100 + "%";
  }

  async function recalibrateFromDrawer() {
    if (!session || !session.active) return;
    if (session.demo) {
      toast("Im Demo-Modus wird kein Mikrofon verwendet. Der Regler unten links simuliert den Pegel.", "warn", "#i-info");
      return;
    }
    closeDrawer({ skipResume: true });
    app.drawerWasRunning = false;
    const wasRunning = session.phase === "running";
    if (wasRunning) pauseSession();
    await startMicAndCalibrate({ recalibration: true });
  }

  /* ---------------- session lifecycle ---------------- */

  function startSession(opts) {
    if (session && session.active) return;
    const demo = !!(opts && opts.demo);
    app.lastDemo = demo;
    closeModals();
    closeDrawer({ skipResume: true });
    stopHero();
    clearTimeout(app.statusTimer);
    clearTimeout(app.idleTimer);
    micToken++;

    const t = theme();
    const minutes = clamp(Math.round(app.minutes) || 30, 1, 180);
    const duration = minutes * 60;
    const itemTotal = currentGoal(t);
    const interval = effectiveInterval(t, itemTotal, minutes);
    const goalSeconds = Math.max(1, interval * itemTotal);
    const reward = rewardInfo();
    session = {
      active: true,
      phase: "boot",
      demo: demo,
      minutes: minutes,
      duration: duration,
      remaining: duration,
      elapsed: 0,
      itemTotal: itemTotal,
      interval: interval,
      goalSeconds: goalSeconds,
      reward: reward,
      quietTime: 0,
      loudTime: 0,
      progress: 0,
      progressBase: 0,
      items: 0,
      events: 0,
      streak: 0,
      bestStreak: 0,
      quiet: true,
      near: false,
      level: demo ? 0.22 : 0,
      loudness: 0,
      loudTimer: 0,
      quietTimer: 0,
      loudStart: null,
      loudDuration: 0,
      sharkArmed: true,
      sharkSerial: 0,
      sharkTarget: -1,
      sharkTargets: [],
      pendingSharkEat: null,
      demoLevel: 0.22,
      threshold: demo ? demoThreshold(app.sensValue) : 0.55,
      startedAt: Date.now(),
      lastTs: 0,
      lastTickSec: 0,
      raf: 0,
      scene: null,
      summary: null,
      summaryTimer: 0,
      micStarting: false,
      finaleT: 0,
      finaleStarted: false,
    };

    document.body.classList.add("is-session");
    refs.session.hidden = false;
    refs.session.setAttribute("aria-hidden", "false");
    refs.session.classList.remove("is-loud", "is-idle", "is-celebrating");
    refs.session.classList.toggle("is-demo", demo);
    refs.pauseOverlay.hidden = true;
    refs.calibration.hidden = true;
    refs.demoDock.hidden = !demo;
    refs.demoDock.style.display = demo ? "" : "none";
    refs.demoRange.value = String(Math.round(session.demoLevel * 100));
    refs.demoReadout.textContent = "leise";
    setCalActionsDefault();
    updateCalDeviceName();
    syncMicUI();
    setCalStage("permission");

    refs.hudThemeName.textContent = t.name;
    refs.hudGoal.textContent = itemTotal + " " + t.itemNoun;
    refs.hudThemeDot.style.background = t.accent;
    refs.hudThemeDot.style.boxShadow = "0 0 0 4px " + KP.rgba(t.accent, 0.16) + ", 0 0 18px " + KP.rgba(t.accent, 0.55);
    refs.hudTimer.textContent = KP.formatClock(duration);
    refs.hudTimer.classList.remove("is-low");
    refs.progressFill.style.width = "0%";
    refs.progressText.textContent = "0 von " + itemTotal + " " + dative(t);
    refs.quietText.textContent = "Noch keine ruhige Zeit";
    buildProgressTicks(itemTotal);
    refs.nextGoalLabel.textContent = (t.nextLabel || "Nächstes " + (t.itemNounSingular || "Ziel")) + " in";
    refs.nextGoalTime.textContent = KP.formatClock(interval);
    refs.nextGoalFill.style.width = "0%";
    refs.nextGoalState.textContent = "";
    refs.nextGoalPill.classList.remove("is-waiting", "is-done");
    refs.noiseFill.style.clipPath = "inset(0 78% 0 0)";
    refs.noiseThreshold.style.left = session.threshold * 100 + "%";
    refs.noiseLabel.textContent = "Ruhig";
    refs.noiseValue.textContent = "0";
    refs.noisePill.classList.remove("is-loud", "is-warn");
    refs.statusChip.classList.remove("is-visible", "warn", "loud");
    refs.statusText.textContent = "Alles ruhig – weiter so!";
    refs.summaryImage.removeAttribute("src");
    updateSoundIcon();
    updateFullscreenIcon();
    updateDrawerMeta();
    syncRoundUI();

    session.scene = t.create(refs.sceneCanvas);
    session.scene.setItemCount(itemTotal);
    session.previewThreshold = preview.threshold;
    markActivity();

    if (demo) {
      beginRunning();
      toast("Demo-Modus: Mit dem Regler unten links kannst du Lärm simulieren.", "", "#i-info");
    } else {
      startMicAndCalibrate({});
    }
  }

  function setCalActionsDefault() {
    refs.calActions.innerHTML =
      '<button class="btn btn-glass" type="button" data-cal="cancel">Abbrechen</button>' +
      '<button class="btn btn-primary" type="button" data-cal="demo">Ohne Mikrofon testen</button>';
  }

  function setCalStage(stage, err) {
    refs.calibration.hidden = false;
    refs.calCount.classList.remove("is-done");
    if (stage === "permission") {
      refs.calTitle.textContent = "Bitte Mikrofon erlauben";
      refs.calText.textContent =
        "Dein Browser fragt gleich nach dem Zugriff. Der Ton wird nur live ausgewertet und niemals gespeichert.";
      refs.calProgressFill.style.width = "0%";
      refs.calCount.textContent = "3";
    } else if (stage === "measuring") {
      refs.calTitle.textContent = "Raum wird eingemessen";
      refs.calText.textContent = "Bitte sei kurz leise – wir lernen den normalen Geräuschpegel eures Raums.";
      refs.calCount.textContent = "3";
      refs.calProgressFill.style.width = "0%";
    } else if (stage === "error") {
      refs.calTitle.textContent = "Mikrofon nicht verfügbar";
      refs.calText.textContent = err || "Bitte prüfe die Browser-Berechtigungen und versuche es erneut.";
      refs.calProgressFill.style.width = "0%";
      refs.calCount.textContent = "!";
      refs.calCount.classList.add("is-done");
      refs.calActions.innerHTML =
        '<button class="btn btn-quiet" type="button" data-cal="cancel">Zurück</button>' +
        '<button class="btn btn-glass" type="button" data-cal="retry">Erneut versuchen</button>' +
        '<button class="btn btn-primary" type="button" data-cal="demo">Demo-Modus</button>';
    }
  }

  async function startMicAndCalibrate(opts) {
    if (!session || !session.active || session.micStarting) return;
    if (session.demo) return;
    session.micStarting = true;
    const token = ++micToken;
    setCalActionsDefault();
    setCalStage("permission");
    try {
      audio.stop();
      await audio.start(app.micDeviceId || undefined);
      if (token !== micToken) return;
      if (!session || !session.active || session.demo) {
        audio.stop();
        return;
      }
      if (audio.usedFallback) {
        toast("Das ausgewählte Mikrofon ist nicht verfügbar – das Standardmikrofon wird verwendet.", "warn", "#i-mic");
      }
      await refreshMicDevices(false);
      updateCalDeviceName();
      setCalStage("measuring");
      const floor = await audio.calibrate(3200, (p) => {
        if (!session || token !== micToken) return;
        refs.calProgressFill.style.width = Math.round(p * 100) + "%";
        const count = Math.max(1, Math.ceil(3 * (1 - p)));
        refs.calCount.textContent = p >= 1 ? "✓" : String(count);
      });
      if (token !== micToken) return;
      if (floor == null || !session || !session.active || session.demo) {
        audio.stop();
        return;
      }
      audio.setMargin(marginFromSlider(app.sensValue));
      session.threshold = audio.thresholdNorm;
      refs.calProgressFill.style.width = "100%";
      refs.calCount.textContent = "✓";
      refs.calCount.classList.add("is-done");
      await delay(420);
      if (token !== micToken || !session || !session.active || session.demo) return;
      session.micStarting = false;
      session.phase = "running";
      refs.calibration.hidden = true;
      beginRunning({ fromCalibration: true });
    } catch (err) {
      if (token !== micToken) return;
      session.micStarting = false;
      if (!session || !session.active) {
        audio.stop();
        return;
      }
      setCalStage("error", KP.describeMicError(err));
    }
  }

  function beginRunning(opts) {
    if (!session) return;
    session.phase = "running";
    session.lastTs = performance.now();
    refs.calibration.hidden = true;
    refs.pauseOverlay.hidden = true;
    refs.session.classList.remove("is-idle", "is-loud");
    setStatus("Alles ruhig – die Szene wächst.", "", 2800);
    refs.noiseLabel.textContent = "Ruhig";
    acquireWakeLock();
    if (!session.raf) session.raf = requestAnimationFrame(sessionLoop);
    if (app.sound) sound.ready();
    markActivity();
    updateDrawerMeta();
  }

  function pauseSession() {
    if (!session || session.phase !== "running") return;
    session.phase = "paused";
    refs.pauseOverlay.hidden = false;
    refs.session.classList.remove("is-idle");
    releaseWakeLock();
    clearTimeout(app.idleTimer);
    setStatus("Pause – die Szene wartet auf euch.", "warn", 3000);
  }

  function resumeSession() {
    if (!session || session.phase !== "paused") return;
    session.phase = "running";
    session.lastTs = performance.now();
    refs.pauseOverlay.hidden = true;
    refs.session.classList.remove("is-idle");
    acquireWakeLock();
    setStatus("Weiter geht's!", "", 2000);
    markActivity();
  }

  function setQuiet(quiet) {
    if (!session) return;
    session.quiet = quiet;
    if (quiet) {
      session.quietTimer = 0;
      session.loudDuration = 0;
      session.sharkArmed = true;
      refs.session.classList.remove("is-loud");
      refs.noisePill.classList.remove("is-loud");
      if (session.phase === "running" && session.loudStart != null) {
        const loudFor = session.elapsed - session.loudStart;
        if (loudFor > 1.3 && app.sound) sound.backToQuiet();
        session.loudStart = null;
        setStatus("Weiter geht's – die Szene läuft weiter.", "", 2300);
      }
    } else {
      session.loudTimer = 0;
      session.loudDuration = 0;
      refs.session.classList.add("is-loud");
      refs.noisePill.classList.add("is-loud");
      if (session.phase === "running") {
        session.events += 1;
        session.loudStart = session.elapsed;
        setStatus("Zu laut – bitte etwas leiser.", "loud", 60000);
        if (app.warnSound && app.sound) sound.warn();
      }
    }
  }

  function maybeTriggerShark() {
    if (!session || session.phase !== "running") return;
    if (theme().id !== "ocean") return;
    if (!session.sharkArmed || session.quiet || session.items < 1) return;
    if (session.loudDuration < 1.35) return;
    const appetite = clamp(Math.round(Number(app.sharkAppetite) || 1), 1, 5);
    const count = Math.min(appetite, session.items);
    if (count < 1) return;
    session.sharkArmed = false;
    session.sharkSerial += 1;
    session.sharkTargets = [];
    for (let k = 0; k < count; k++) {
      const idx = session.items - 1 - k;
      if (idx >= 0) session.sharkTargets.push(idx);
    }
    session.sharkTarget = session.sharkTargets[0] != null ? session.sharkTargets[0] : -1;
    if (!app.protect) {
      const lastChomp = 1.05 + Math.max(0, count - 1) * 1.2 + 0.15;
      session.pendingSharkEat = { at: session.elapsed + lastChomp, count: count };
    }
    if (app.sound) sound.shark();
    setStatus(
      count > 1 ? "Zu laut – der Hai hat Hunger auf " + count + " Fische!" : "Zu laut – der Hai kommt!",
      "loud",
      60000
    );
  }

  function updateNoiseState(dt, level, threshold) {
    if (!session) return;
    session.near = level > threshold - 0.055;
    if (session.phase === "paused" || session.phase === "done" || session.phase === "error" || session.phase === "finishing") {
      session.loudness += (0 - session.loudness) * Math.min(1, dt * 2.5);
      return;
    }
    if (session.quiet) {
      if (level > threshold + 0.018) {
        session.loudTimer += dt;
        if (session.loudTimer >= app.noiseDelay) setQuiet(false);
      } else {
        session.loudTimer = Math.max(0, session.loudTimer - dt * 2.2);
      }
    } else {
      session.loudDuration += dt;
      if (level < threshold - 0.022) {
        session.quietTimer += dt;
        if (session.quietTimer >= 0.5) setQuiet(true);
      } else {
        session.quietTimer = Math.max(0, session.quietTimer - dt * 2.2);
      }
      maybeTriggerShark();
    }
    const target = session.quiet ? 0 : clamp((level - threshold) / 0.18, 0.35, 1);
    session.loudness += (target - session.loudness) * Math.min(1, dt * 6.5);
  }

  function updateProgress(dt) {
    if (!session || session.phase !== "running") return;
    session.elapsed += dt;
    session.remaining = Math.max(0, session.duration - session.elapsed);

    if (app.countdownSound && session.remaining > 0 && session.remaining <= 10) {
      const sec = Math.ceil(session.remaining);
      if (session.lastTickSec !== sec) {
        session.lastTickSec = sec;
        if (app.sound) sound.tick();
      }
    } else if (session.remaining > 10) {
      session.lastTickSec = 0;
    }

    if (session.quiet) {
      session.quietTime += dt;
      session.streak += dt;
      if (session.streak > session.bestStreak) session.bestStreak = session.streak;
      session.progressBase += dt;
    } else {
      session.loudTime += dt;
      session.streak = 0;
      if (!app.protect) {
        session.progressBase = Math.max(0, session.progressBase - dt * 0.3);
      }
    }

    const goal = Math.max(1, session.goalSeconds || session.duration * 0.78);
    session.progress = clamp(session.progressBase / goal);

    if (session.pendingSharkEat && session.elapsed >= session.pendingSharkEat.at) {
      if (session.items > 0) {
        const wanted = Math.max(1, Number(session.pendingSharkEat.count) || 1);
        const remove = Math.min(wanted, session.items);
        const targetItems = session.items - remove;
        const itemCost = goal / session.itemTotal;
        session.progressBase = Math.max(0, Math.min(session.progressBase, targetItems * itemCost + itemCost * 0.01));
        session.progress = clamp(session.progressBase / goal);
        session.items = Math.floor(session.progress * session.itemTotal + 1e-6);
        setStatus(
          remove === 1
            ? "Der Hai hat einen Fisch gefressen – jetzt wieder leise sein!"
            : "Der Hai hat " + remove + " Fische gefressen – jetzt wieder leise sein!",
          "warn",
          3600
        );
      }
      session.pendingSharkEat = null;
    }

    const items = Math.floor(session.progress * session.itemTotal + 1e-6);
    if (items > session.items) {
      session.items = items;
      onMilestone(items);
    }

    if (session.progress >= 0.9999) {
      session.progress = 1;
      session.progressBase = goal;
      session.items = session.itemTotal;
      session.phase = "finishing";
      session.finaleT = 0;
      session.finaleStarted = true;
      refs.progressFill.style.width = "100%";
      refs.progressText.textContent = session.itemTotal + " von " + session.itemTotal + " " + dative(theme());
      setStatus("Geschafft! Die Szene ist vollständig.", "", 60000);
      if (app.sound) sound.complete();
      celebrate(true);
      return;
    }
    if (session.remaining <= 0) {
      endSession("time");
    }
  }

  function onMilestone(items) {
    const t = theme();
    setStatus(items + " von " + session.itemTotal + " " + dative(t) + (items === 1 ? " ist da!" : " sind da!"), "", 2600);
    if (app.sound) sound.unlock(items);
  }

  function sessionLoop(ts) {
    if (!session || !session.active) {
      if (session) session.raf = 0;
      return;
    }
    const dt = Math.min(0.06, Math.max(0.001, (ts - session.lastTs) / 1000 || 0.016));
    session.lastTs = ts;

    let level;
    let threshold;
    if (session.demo) {
      const target = session.demoLevel;
      const tau = target > session.level ? 0.09 : 0.3;
      session.level += (target - session.level) * (1 - Math.exp(-dt / tau));
      level = session.level;
      threshold = session.threshold;
    } else {
      level = audio.active ? audio.level : session.level;
      threshold = audio.active ? audio.thresholdNorm : session.threshold;
      session.level = level;
      session.threshold = threshold;
    }

    updateNoiseState(dt, level, threshold);
    if (session.phase === "running") {
      updateProgress(dt);
      if (!session || !session.active) return;
    }

    const state = {
      progress: session.progress,
      quiet: session.quiet,
      loudness: session.loudness,
      level: level,
      threshold: threshold,
      elapsed: session.elapsed,
      remaining: session.remaining,
      paused: session.phase === "paused",
      celebrating: (session.phase === "finishing" || session.phase === "done") && session.progress >= 0.9999,
      reduceMotion: app.reduceMotion,
      demo: session.demo,
      itemCount: session.itemTotal,
      sharkSerial: session.sharkSerial,
      sharkTarget: session.sharkTarget,
      sharkTargets: session.sharkTargets,
      sharkEats: !app.protect,
    };
    if (session.scene) session.scene.render(dt, state);

    updateHUD(level, threshold, ts);

    if (session.phase === "finishing") {
      session.finaleT += dt;
      if (session.finaleT >= 0.95) {
        endSession("complete");
        return;
      }
    }

    if (session && session.active && session.phase !== "done" && session.phase !== "error") {
      session.raf = requestAnimationFrame(sessionLoop);
    } else if (session) {
      session.raf = 0;
    }
  }

  function updateHUD(level, threshold, ts) {
    if (!session) return;
    const constrain = clamp(level, 0, 1);
    refs.noiseFill.style.clipPath = "inset(0 " + Math.round((1 - constrain) * 100) + "% 0 0)";
    refs.noiseThreshold.style.left = clamp(threshold, 0.05, 0.95) * 100 + "%";
    refs.noisePill.classList.toggle("is-loud", !session.quiet);
    refs.noisePill.classList.toggle("is-warn", session.quiet && session.near);
    refs.noiseLabel.textContent = !session.quiet ? "Zu laut" : session.near ? "Achtung" : "Ruhig";
    if (!refs.drawerLayer.hidden) updateDrawerMeter();
    if (!session.quiet) refs.statusChip.classList.add("is-visible");

    if (!session._lastHud || ts - session._lastHud > 90) {
      session._lastHud = ts;
      refs.hudTimer.textContent = KP.formatClock(session.remaining);
      refs.hudTimer.classList.toggle("is-low", session.remaining <= 60 && session.remaining > 0);
      refs.noiseValue.textContent = String(Math.round(constrain * 100));
      const pct = Math.round(session.progress * 1000) / 10;
      refs.progressFill.style.width = pct + "%";
      const t = theme();
      refs.progressText.textContent = session.items + " von " + session.itemTotal + " " + dative(t);
      const ratio = session.elapsed > 0 ? Math.round((session.quietTime / Math.max(1, session.quietTime + session.loudTime)) * 100) : 100;
      refs.quietText.textContent = session.elapsed > 0.5 ? ratio + " % ruhig" : "Noch keine ruhige Zeit";
      const done = session.items >= session.itemTotal || session.progress >= 0.9999;
      refs.nextGoalPill.classList.toggle("is-done", done);
      if (done) {
        refs.nextGoalLabel.textContent = "Alle " + t.itemNoun + " sind da";
        refs.nextGoalTime.textContent = "✓";
        refs.nextGoalFill.style.width = "100%";
        refs.nextGoalState.textContent = "";
        refs.nextGoalPill.classList.remove("is-waiting");
      } else {
        const nextIn = Math.max(0, (session.items + 1) * session.interval - session.progressBase);
        const frac = session.interval > 0 ? KP.clamp(1 - nextIn / session.interval) : 0;
        refs.nextGoalLabel.textContent = (t.nextLabel || "Nächstes " + (t.itemNounSingular || "Ziel")) + " in";
        refs.nextGoalTime.textContent = KP.formatClock(nextIn);
        refs.nextGoalFill.style.width = Math.round(frac * 1000) / 10 + "%";
        const waiting = !session.quiet || session.phase === "paused";
        refs.nextGoalPill.classList.toggle("is-waiting", waiting);
        refs.nextGoalState.textContent = session.phase === "paused" ? "Pause" : !session.quiet ? "wartet" : "";
      }
      if (session.demo) updateDemoReadout();
    }
  }

  function updateDemoReadout() {
    if (!session || !session.demo) return;
    refs.demoReadout.textContent = session.quiet ? "leise" : "zu laut";
    refs.demoReadout.style.color = session.quiet ? "var(--mint)" : "var(--coral)";
  }

  function setStatus(text, kind, hold) {
    refs.statusText.textContent = text;
    refs.statusChip.className = "status-chip is-visible" + (kind ? " " + kind : "");
    clearTimeout(app.statusTimer);
    if (hold && hold < 10000) {
      app.statusTimer = setTimeout(() => {
        if (session && session.quiet && session.phase !== "done") refs.statusChip.classList.remove("is-visible");
        if (session && session.phase === "done") refs.statusChip.classList.remove("is-visible");
      }, hold);
    }
  }

  function endSession(reason) {
    if (!session || (session.phase === "done" || session.phase === "ending")) return;
    session.phase = "done";
    session.active = false;
    const wasRunning = true;
    if (session.raf) cancelAnimationFrame(session.raf);
    session.raf = 0;
    audio.stop();
    releaseWakeLock();
    clearTimeout(app.idleTimer);
    refs.session.classList.remove("is-idle", "is-loud");
    refs.pauseOverlay.hidden = true;
    refs.calibration.hidden = true;
    refs.session.classList.add("is-celebrating");
    refs.noisePill.classList.remove("is-loud", "is-warn");
    refs.noiseFill.style.clipPath = "inset(0 100% 0 0)";
    refs.noiseLabel.textContent = "Fertig";

    const totalActive = session.quietTime + session.loudTime;
    const ratio = totalActive > 0 ? session.quietTime / totalActive : 0;
    const completed = reason === "complete" || session.progress >= 0.9999;
    const t = theme();
    const items = completed ? session.itemTotal : Math.floor(session.progress * session.itemTotal + 1e-6);
    let stars = 1;
    if (ratio >= 0.68) stars = 2;
    if (ratio >= 0.88) stars = 3;
    if (completed && ratio >= 0.78) stars = 3;
    if (!completed && ratio < 0.68) stars = 1;
    if (!completed && ratio < 0.9) stars = Math.min(stars, 2);
    const rewardUnlocked = stars >= 2 && (completed || session.elapsed >= session.duration * 0.6);
    if (completed) {
      refs.progressFill.style.width = "100%";
      refs.progressText.textContent = session.itemTotal + " von " + session.itemTotal + " " + dative(t);
    }

    let title = "Gute Runde!";
    let message = "";
    if (completed) {
      title = stars === 3 ? "Perfekt gemacht!" : "Geschafft!";
      message =
        stars === 3
          ? "Die ganze Szene ist erwacht – und das mit bemerkenswert viel Ruhe. Genau so klingt ein guter Klassenraum."
          : "Die Szene ist vollständig! " + Math.round(session.quietTime / 60) + " ruhige Minuten liegen hinter euch.";
    } else {
      title = reason === "manual" ? "Stunde beendet!" : "Zeit ist um!";
      message =
        "Ihr habt " +
        items +
        " von " +
        session.itemTotal +
        " " +
        dative(t) +
        " geschafft und dabei " +
        Math.round(session.quietTime / 60) +
        " ruhige Minuten gesammelt. Beim nächsten Mal geht vielleicht noch mehr.";
    }
    if (rewardUnlocked) {
      message += " Die Belohnung ist freigeschaltet – zeigt sie stolz herum!";
    } else {
      message += " Für die Belohnung braucht ihr mindestens zwei Sterne – nächstes Mal klappt's.";
    }

    const image = captureScene();
    const entry = {
      at: Date.now(),
      themeId: t.id,
      themeName: t.name,
      minutes: session.minutes,
      quietSeconds: session.quietTime,
      loudSeconds: session.loudTime,
      quietRatio: ratio,
      events: session.events,
      bestStreak: session.bestStreak,
      completed: completed,
      items: items,
      totalItems: session.itemTotal,
      interval: session.interval,
      goalSeconds: session.goalSeconds,
      stars: stars,
      reward: session.reward ? session.reward.label : rewardInfo().label,
      rewardUnlocked: rewardUnlocked,
      demo: session.demo,
    };
    if (session.elapsed >= 10 || session.demo) {
      app.store.addSession(entry);
      renderStats();
    }
    session.rewardUnlocked = rewardUnlocked;

    const delayMs = completed ? 1350 : 750;
    session.summary = {
      completed: completed,
      stars: stars,
      title: title,
      subtitle:
        t.name +
        " · " +
        session.minutes +
        " " +
        minuteWord(session.minutes) +
        " · " +
        items +
        " von " +
        session.itemTotal +
        " " +
        dative(t),
      quietSeconds: session.quietTime,
      quietRatio: ratio,
      events: session.events,
      bestStreak: session.bestStreak,
      message: message,
      image: image,
      entry: entry,
      reward: session.reward || rewardInfo(),
      rewardUnlocked: rewardUnlocked,
    };

    setStatus(completed ? "Geschafft! Die Szene ist vollständig." : "Zeit ist um – gut gemacht!", completed ? "" : "warn", 60000);
    if (completed) {
      if (!session.finaleStarted) {
        if (app.sound) sound.complete();
        celebrate(completed);
      }
    }
    session.summaryTimer = setTimeout(() => {
      if (session && session.summary) showSummary(session.summary);
    }, delayMs);
    updateDrawerMeta();
  }

  function captureScene() {
    try {
      const c = refs.sceneCanvas;
      if (!c || !c.width || !c.height) return null;
      const maxW = 1040;
      const scale = Math.min(1, maxW / c.width);
      const out = document.createElement("canvas");
      out.width = Math.max(1, Math.round(c.width * scale));
      out.height = Math.max(1, Math.round(c.height * scale));
      const ctx = out.getContext("2d");
      ctx.drawImage(c, 0, 0, out.width, out.height);
      return out.toDataURL("image/jpeg", 0.86);
    } catch (e) {
      return null;
    }
  }

  function leaveSession(opts) {
    if (app.leaving) return;
    app.leaving = true;
    micToken++;
    clearTimeout(app.statusTimer);
    clearTimeout(app.idleTimer);
    if (session) {
      clearTimeout(session.summaryTimer);
      if (session.raf) cancelAnimationFrame(session.raf);
    }
    audio.stop();
    releaseWakeLock();
    closeDrawer({ skipResume: true });
    closeModals();
    refs.session.hidden = true;
    refs.session.setAttribute("aria-hidden", "true");
    refs.session.classList.remove("is-loud", "is-idle", "is-celebrating", "is-demo");
    refs.pauseOverlay.hidden = true;
    refs.calibration.hidden = true;
    refs.fxCanvas.hidden = true;
    document.body.classList.remove("is-session");
    session = null;
    app.confirm = null;
    app.autoPaused = false;
    renderStats();
    restartHero();
    app.leaving = false;
    if (opts && opts.scrollTo) {
      const target = $(opts.scrollTo);
      if (target) setTimeout(() => target.scrollIntoView({ behavior: "smooth", block: "start" }), 40);
    }
  }

  /* ---------------- session controls ---------------- */

  function onSessionClick(e) {
    const act = e.target.closest("[data-act]");
    if (act) {
      const action = act.dataset.act;
      if (action === "pause") {
        if (!session) return;
        if (session.phase === "running") pauseSession();
        else if (session.phase === "paused") resumeSession();
      } else if (action === "sound") {
        setSound(!app.sound);
      } else if (action === "fullscreen") {
        toggleFullscreen();
      } else if (action === "settings") {
        if (session && session.active) openDrawer();
      } else if (action === "end") {
        if (e.target.closest("#drawerLayer")) closeDrawer();
        openEndConfirm();
      }
      return;
    }
    const cal = e.target.closest("[data-cal]");
    if (cal) {
      const action = cal.dataset.cal;
      if (action === "cancel") {
        micToken++;
        if (session) session.micStarting = false;
        audio.stop();
        leaveSession();
      } else if (action === "retry") {
        if (session) session.micStarting = false;
        startMicAndCalibrate({});
      } else if (action === "demo") {
        switchToDemo();
      }
    }
  }

  function switchToDemo() {
    if (!session) return;
    micToken++;
    audio.stop();
    session.demo = true;
    app.lastDemo = true;
    session.micStarting = false;
    updateCalDeviceName();
    session.phase = "running";
    session.level = 0.22;
    session.demoLevel = 0.22;
    session.threshold = demoThreshold(app.sensValue);
    refs.demoDock.hidden = false;
    refs.demoDock.style.display = "";
    refs.demoRange.value = "22";
    refs.demoReadout.textContent = "leise";
    refs.session.classList.add("is-demo");
    refs.calibration.hidden = true;
    updateDrawerMeta();
    beginRunning({ fromDemo: true });
    toast("Demo-Modus: Der Regler unten links simuliert den Lärmpegel.", "", "#i-info");
  }

  function toggleFullscreen() {
    try {
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      } else if (document.documentElement.requestFullscreen) {
        document.documentElement.requestFullscreen().catch(() => {});
      }
    } catch (e) {
      /* ignore */
    }
    setTimeout(updateFullscreenIcon, 200);
  }

  function markActivity() {
    if (!session || refs.session.hidden) return;
    refs.session.classList.remove("is-idle");
    clearTimeout(app.idleTimer);
    if (session.phase === "running" && !modal.open && refs.drawerLayer.hidden) {
      app.idleTimer = setTimeout(() => {
        if (session && session.phase === "running" && !modal.open && refs.drawerLayer.hidden) {
          refs.session.classList.add("is-idle");
        }
      }, 3600);
    }
  }

  async function acquireWakeLock() {
    if (!("wakeLock" in navigator) || !session) return;
    try {
      if (wakeLock) await wakeLock.release();
    } catch (e) {
      /* ignore */
    }
    try {
      wakeLock = await navigator.wakeLock.request("screen");
      wakeLock.addEventListener("release", () => {
        wakeLock = null;
      });
    } catch (e) {
      wakeLock = null;
    }
  }

  function releaseWakeLock() {
    if (wakeLock) {
      try {
        wakeLock.release();
      } catch (e) {
        /* ignore */
      }
      wakeLock = null;
    }
  }

  function onVisibilityChange() {
    if (document.hidden) {
      if (session && session.phase === "running") {
        app.autoPaused = true;
        pauseSession();
      }
      releaseWakeLock();
    } else if (session) {
      if (session.phase === "running") acquireWakeLock();
      if (app.autoPaused) {
        app.autoPaused = false;
        toast("Die Stunde wurde automatisch pausiert, während der Tab verborgen war.", "warn", "#i-pause");
      }
    }
  }

  /* ---------------- keyboard ---------------- */

  function onKeydown(e) {
    const target = e.target;
    const interactive = target && target.closest && target.closest("button, a, input, select, textarea, summary, [contenteditable]");

    if (e.key === "Escape") {
      if (!refs.drawerLayer.hidden) {
        closeDrawer();
        return;
      }
      if (modal.open) {
        if (modal.open === "summary") {
          closeModals();
          leaveSession();
        } else if (modal.open === "confirm") {
          cancelConfirm();
        } else {
          closeModals();
        }
        return;
      }
    }

    if (refs.session.hidden) {
      if (modal.open) return;
      if (interactive) return;
      if (/^[1-6]$/.test(e.key)) {
        const t = KP.themes[Number(e.key) - 1];
        if (t) selectTheme(t.id);
      }
      return;
    }

    if (modal.open) return;

    if (e.code === "Space" && !interactive) {
      e.preventDefault();
      if (!session) return;
      if (session.phase === "running") pauseSession();
      else if (session.phase === "paused") resumeSession();
    } else if (e.key === "f" || e.key === "F") {
      if (!interactive) {
        e.preventDefault();
        toggleFullscreen();
      }
    } else if (e.key === "m" || e.key === "M") {
      if (!interactive) {
        e.preventDefault();
        setSound(!app.sound);
      }
    }
  }

  /* ---------------- confetti ---------------- */

  function celebrate(big) {
    const canvas = refs.fxCanvas;
    if (!canvas) return;
    canvas.hidden = false;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(window.innerWidth * dpr);
    canvas.height = Math.round(window.innerHeight * dpr);
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const W = window.innerWidth;
    const H = window.innerHeight;
    const count = app.reduceMotion ? 40 : big ? 170 : 100;
    const t = theme();
    const colors = [t.accent, "#63e6be", "#ffc65c", "#ff9fce", "#6dc8ff", "#ffffff"];
    const pieces = [];
    for (let i = 0; i < count; i++) {
      pieces.push({
        x: W * (0.2 + Math.random() * 0.6),
        y: H * (0.35 + Math.random() * 0.25),
        vx: (Math.random() - 0.5) * 560,
        vy: -180 - Math.random() * 420,
        w: 4 + Math.random() * 7,
        h: 6 + Math.random() * 10,
        rot: Math.random() * KP.TAU,
        vr: (Math.random() - 0.5) * 9,
        color: colors[i % colors.length],
        life: 0,
        max: 2.4 + Math.random() * 2.1,
      });
    }
    const start = performance.now();
    let last = start;
    const loop = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
      last = now;
      ctx.clearRect(0, 0, W, H);
      let alive = 0;
      for (const p of pieces) {
        if (p.life > p.max) continue;
        alive++;
        p.life += dt;
        p.vy += 760 * dt;
        p.vx *= 0.992;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vr * dt;
        const a = Math.max(0, 1 - Math.max(0, p.life - p.max * 0.6) / (p.max * 0.4));
        ctx.save();
        ctx.globalAlpha = a;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }
      if (alive > 0 && now - start < 5200) {
        requestAnimationFrame(loop);
      } else {
        ctx.clearRect(0, 0, W, H);
        canvas.hidden = true;
      }
    };
    requestAnimationFrame(loop);
  }

  /* ---------------- toast ---------------- */

  function toast(text, kind, icon) {
    if (!refs.toastStack) return;
    const el = document.createElement("div");
    el.className = "toast" + (kind ? " " + kind : "");
    el.innerHTML =
      '<span class="toast-icon"><svg><use href="' +
      (icon || "#i-sparkle") +
      '"/></svg></span><span>' +
      text +
      "</span>";
    refs.toastStack.appendChild(el);
    setTimeout(() => {
      el.classList.add("is-out");
      setTimeout(() => el.remove(), 320);
    }, 3800);
  }

  function delay(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /* ---------------- service worker ---------------- */

  function registerServiceWorker() {
    if (!("serviceWorker" in navigator)) return;
    if (!/^https?:$/.test(window.location.protocol)) return;
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js").catch(() => {
        /* offline support is nice-to-have */
      });
    });
  }

  /* ---------------- start ---------------- */

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
