/* =========================================================
   Local persistence – settings & session history
   ========================================================= */
(function () {
  "use strict";

  const KP = window.KP;
  const KEY = "klassenpegel.v1";
  const WEEKDAYS = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];

  const DEFAULTS = () => ({
    settings: {
      theme: "traffic",
      minutes: 30,
      sensitivity: "ausgewogen",
      protect: true,
      sound: true,
      reduceMotion: false,
    },
    history: [],
  });

  class Store {
    constructor() {
      this.data = this._load();
    }

    _load() {
      const base = DEFAULTS();
      try {
        const raw = localStorage.getItem(KEY);
        if (!raw) return base;
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== "object") return base;
        const settings = Object.assign({}, base.settings, parsed.settings || {});
        const history = Array.isArray(parsed.history) ? parsed.history.filter((h) => h && typeof h === "object") : [];
        return { settings, history: history.slice(0, 200) };
      } catch (e) {
        return base;
      }
    }

    _save() {
      try {
        localStorage.setItem(KEY, JSON.stringify(this.data));
      } catch (e) {
        /* storage may be disabled – the app still works for this session */
      }
    }

    get settings() {
      return this.data.settings;
    }

    updateSettings(patch) {
      this.data.settings = Object.assign({}, this.data.settings, patch || {});
      this._save();
      return this.data.settings;
    }

    addSession(entry) {
      if (!entry || !isFinite(entry.quietSeconds)) return;
      this.data.history.unshift(entry);
      if (this.data.history.length > 200) this.data.history.length = 200;
      this._save();
    }

    clearHistory() {
      this.data.history = [];
      this._save();
    }

    stats() {
      const history = this.data.history;
      const sessions = history.length;
      let quiet = 0;
      let total = 0;
      let best = 0;
      for (const h of history) {
        quiet += Math.max(0, h.quietSeconds || 0);
        total += Math.max(0, (h.quietSeconds || 0) + (h.loudSeconds || 0));
        if ((h.bestStreak || 0) > best) best = h.bestStreak;
      }
      return {
        sessions,
        quietSeconds: quiet,
        totalSeconds: total,
        ratio: total > 0 ? quiet / total : null,
        bestStreak: sessions ? best : null,
      };
    }

    last7() {
      const out = [];
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      for (let i = 6; i >= 0; i--) {
        const day = new Date(today);
        day.setDate(day.getDate() - i);
        const next = new Date(day);
        next.setDate(next.getDate() + 1);
        let quiet = 0;
        let count = 0;
        for (const h of this.data.history) {
          const at = new Date(h.at || h.date || 0);
          if (at >= day && at < next) {
            quiet += Math.max(0, h.quietSeconds || 0);
            count++;
          }
        }
        out.push({
          date: day,
          label: WEEKDAYS[day.getDay()],
          dayNumber: day.getDate(),
          isToday: i === 0,
          quietSeconds: quiet,
          count,
        });
      }
      return out;
    }

    recent(limit = 4) {
      return this.data.history.slice(0, limit);
    }
  }

  KP.Store = Store;
  KP.formatSessionDate = (ts) => {
    const d = new Date(ts);
    if (isNaN(d.getTime())) return "Unbekannt";
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const then = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    const diff = Math.round((today - then) / 86400000);
    if (diff === 0) return "Heute";
    if (diff === 1) return "Gestern";
    return new Intl.DateTimeFormat("de-DE", { day: "2-digit", month: "short" }).format(d);
  };
})();
