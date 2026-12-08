/* =========================================================
   Klassenpegel – shared helpers, theme registry, sounds
   ========================================================= */
(function () {
  "use strict";

  const KP = (window.KP = window.KP || {});
  const TAU = Math.PI * 2;

  KP.TAU = TAU;
  KP.clamp = (v, min = 0, max = 1) => (v < min ? min : v > max ? max : v);
  KP.lerp = (a, b, t) => a + (b - a) * t;
  KP.invLerp = (a, b, v) => (b - a === 0 ? 0 : (v - a) / (b - a));
  KP.easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
  KP.easeInCubic = (t) => t * t * t;
  KP.easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  KP.easeOutBack = (t) => {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  };
  KP.easeOutElastic = (t) => {
    const c4 = (2 * Math.PI) / 3;
    return t === 0 ? 0 : t === 1 ? 1 : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * c4) + 1;
  };
  KP.smoothstep = (a, b, v) => {
    const t = KP.clamp((v - a) / (b - a));
    return t * t * (3 - 2 * t);
  };

  KP.seeded = (seed) => {
    let s = seed >>> 0;
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  KP.hash = (n) => {
    let x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  };

  KP.formatClock = (seconds) => {
    const s = Math.max(0, Math.ceil(seconds));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return m + ":" + String(r).padStart(2, "0");
  };

  KP.formatMinutes = (seconds) => {
    if (!isFinite(seconds) || seconds <= 0) return "0 Min";
    const s = Math.round(seconds);
    if (s < 60) return s + " Sek";
    const m = Math.floor(s / 60);
    const r = s % 60;
    return r === 0 ? m + " Min" : m + ":" + String(r).padStart(2, "0") + " Min";
  };

  KP.formatDurationShort = (seconds) => {
    const s = Math.max(0, Math.round(seconds));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return m + ":" + String(r).padStart(2, "0");
  };

  KP.hexToRgb = (hex) => {
    let h = String(hex || "#ffffff").replace("#", "");
    if (h.length === 3) h = h.split("").map((c) => c + c).join("");
    const n = parseInt(h, 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  };

  KP.rgba = (hex, alpha = 1) => {
    const c = KP.hexToRgb(hex);
    return "rgba(" + c.r + "," + c.g + "," + c.b + "," + alpha + ")";
  };

  KP.mix = (hexA, hexB, t) => {
    const a = KP.hexToRgb(hexA);
    const b = KP.hexToRgb(hexB);
    const r = Math.round(KP.lerp(a.r, b.r, t));
    const g = Math.round(KP.lerp(a.g, b.g, t));
    const bl = Math.round(KP.lerp(a.b, b.b, t));
    return "rgb(" + r + "," + g + "," + bl + ")";
  };

  KP.roundRectPath = (ctx, x, y, w, h, r) => {
    const rr = Math.min(typeof r === "number" ? r : 0, Math.abs(w) / 2, Math.abs(h) / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  };

  KP.fillRoundRect = (ctx, x, y, w, h, r, fill) => {
    KP.roundRectPath(ctx, x, y, w, h, r);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
  };

  KP.circle = (ctx, x, y, r, fill) => {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
  };

  KP.glow = (ctx, x, y, radius, color, alpha = 0.5) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
    g.addColorStop(0, KP.rgba(color, alpha));
    g.addColorStop(0.45, KP.rgba(color, alpha * 0.35));
    g.addColorStop(1, KP.rgba(color, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, TAU);
    ctx.fill();
  };

  KP.starPath = (ctx, cx, cy, outer, inner, points = 5, rotation = -Math.PI / 2) => {
    ctx.beginPath();
    for (let i = 0; i < points * 2; i++) {
      const r = i % 2 === 0 ? outer : inner;
      const a = rotation + (i * Math.PI) / points;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
  };

  KP.drawStar = (ctx, cx, cy, outer, inner, fill, points = 5) => {
    KP.starPath(ctx, cx, cy, outer, inner, points);
    ctx.fillStyle = fill;
    ctx.fill();
  };

  KP.debounce = (fn, wait = 180) => {
    let t = 0;
    return function (...args) {
      clearTimeout(t);
      t = setTimeout(() => fn.apply(this, args), wait);
    };
  };

  KP.prefersReducedMotion = () =>
    !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  /* ---------------- Theme registry ---------------- */
  const themes = [];
  KP.themes = themes;
  KP.registerTheme = (def) => {
    if (!def || !def.id) return def;
    themes.push(def);
    return def;
  };
  KP.themeById = (id) => themes.find((t) => t.id === id) || themes[0] || null;

  /* ---------------- Sound kit ---------------- */
  class SoundKit {
    constructor() {
      this.ctx = null;
      this.enabled = true;
      this.master = null;
      this.volume = 0.8;
      this.pack = "soft";
    }

    setEnabled(v) {
      this.enabled = !!v;
    }

    setVolume(v) {
      this.volume = KP.clamp(Number(v) || 0, 0, 1);
      if (this.master && this.ctx) {
        try {
          this.master.gain.setTargetAtTime(0.9 * this.volume, this.ctx.currentTime, 0.05);
        } catch (e) {
          this.master.gain.value = 0.9 * this.volume;
        }
      }
    }

    setPack(pack) {
      this.pack = pack === "retro" || pack === "clear" ? pack : "soft";
    }

    voice(base) {
      if (this.pack === "retro") return "square";
      if (this.pack === "clear") return base === "sine" ? "triangle" : base;
      return base;
    }

    ensure() {
      if (!this.enabled) return null;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      if (!this.ctx) {
        try {
          this.ctx = new AC();
          this.master = this.ctx.createGain();
          this.master.gain.value = 0.9 * this.volume;
          this.master.connect(this.ctx.destination);
        } catch (e) {
          return null;
        }
      }
      if (this.ctx.state === "suspended") this.ctx.resume().catch(() => {});
      return this.ctx;
    }

    tone(freq, delay = 0, duration = 0.34, type = "sine", volume = 0.055) {
      const ctx = this.ensure();
      if (!ctx) return;
      const t0 = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(volume, t0 + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(t0);
      osc.stop(t0 + duration + 0.03);
    }

    ready() {
      if (this.pack === "retro") {
        this.tone(392, 0, 0.14, "square", 0.04);
        this.tone(523.25, 0.1, 0.18, "square", 0.034);
      } else if (this.pack === "clear") {
        this.tone(659.25, 0, 0.24, "triangle", 0.045);
        this.tone(987.77, 0.1, 0.4, "sine", 0.034);
      } else {
        this.tone(523.25, 0, 0.32, "sine", 0.045);
        this.tone(783.99, 0.12, 0.5, "sine", 0.04);
      }
    }

    unlock(index = 0) {
      const scale = [523.25, 587.33, 659.25, 698.46, 783.99, 880, 987.77, 1046.5, 1174.66, 1318.51, 1396.91, 1567.98, 1760, 1975.53, 2093, 2349.32, 2637.02, 2793.83];
      const base = scale[Math.min(scale.length - 1, Math.max(0, index - 1))];
      if (this.pack === "retro") {
        this.tone(base, 0, 0.15, "square", 0.042);
        this.tone(base * 1.5, 0.08, 0.16, "square", 0.03);
        this.tone(base * 2, 0.16, 0.22, "square", 0.018);
      } else if (this.pack === "clear") {
        this.tone(base, 0, 0.3, "triangle", 0.05);
        this.tone(base * 1.5, 0.1, 0.4, "sine", 0.03);
      } else {
        this.tone(base, 0, 0.36, "sine", 0.05);
        this.tone(base * 1.5, 0.09, 0.42, "sine", 0.032);
        this.tone(base * 2, 0.18, 0.5, "triangle", 0.016);
      }
    }

    complete() {
      if (this.pack === "retro") {
        const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98];
        notes.forEach((f, i) => this.tone(f, i * 0.08, 0.22, "square", 0.042));
        this.tone(261.63, 0, 0.8, "square", 0.022);
      } else if (this.pack === "clear") {
        const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
        notes.forEach((f, i) => {
          this.tone(f, i * 0.1, 0.5, "triangle", 0.045);
          this.tone(f * 2, i * 0.1 + 0.02, 0.4, "sine", 0.012);
        });
        this.tone(1567.98, 0.58, 0.9, "sine", 0.026);
      } else {
        const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
        notes.forEach((f, i) => {
          this.tone(f, i * 0.11, 0.52, "sine", 0.05);
          this.tone(f * 2, i * 0.11 + 0.02, 0.4, "triangle", 0.012);
        });
        this.tone(1567.98, 0.6, 0.9, "sine", 0.028);
      }
    }

    backToQuiet() {
      if (this.pack === "retro") {
        this.tone(523.25, 0, 0.1, "square", 0.025);
        this.tone(783.99, 0.08, 0.16, "square", 0.02);
      } else {
        this.tone(659.25, 0, 0.28, this.voice("sine"), 0.028);
        this.tone(880, 0.08, 0.34, this.voice("sine"), 0.022);
      }
    }

    warn() {
      if (this.pack === "retro") {
        this.tone(311.13, 0, 0.12, "square", 0.025);
        this.tone(261.63, 0.14, 0.2, "square", 0.022);
      } else {
        this.tone(392, 0, 0.18, this.voice("triangle"), 0.03);
        this.tone(311.13, 0.12, 0.26, this.voice("triangle"), 0.026);
      }
    }

    pause() {
      this.tone(523.25, 0, 0.1, this.voice("sine"), 0.02);
      this.tone(392, 0.07, 0.16, this.voice("sine"), 0.016);
    }

    resume() {
      this.tone(392, 0, 0.1, this.voice("sine"), 0.016);
      this.tone(523.25, 0.07, 0.16, this.voice("sine"), 0.02);
    }

    tick() {
      this.tone(1046.5, 0, 0.06, this.voice("sine"), 0.018);
      if (this.pack === "retro") this.tone(1318.51, 0.045, 0.05, "square", 0.012);
    }

    reward() {
      const notes = [659.25, 783.99, 987.77, 1318.51, 1567.98];
      notes.forEach((f, i) => {
        this.tone(f, i * 0.075, 0.36, this.voice("triangle"), 0.045);
        this.tone(f * 2, i * 0.075 + 0.02, 0.26, "sine", 0.012);
      });
    }

    test() {
      this.tone(523.25, 0, 0.26, this.voice("sine"), 0.045);
      this.tone(659.25, 0.1, 0.3, this.voice("sine"), 0.04);
      this.tone(987.77, 0.2, 0.4, this.voice("triangle"), 0.03);
    }

    shark() {
      if (this.pack === "retro") {
        this.tone(130.81, 0, 0.22, "square", 0.03);
        this.tone(110, 0.24, 0.3, "square", 0.028);
        this.tone(98, 0.5, 0.4, "square", 0.024);
      } else {
        this.tone(110, 0, 0.5, "triangle", 0.045);
        this.tone(98, 0.26, 0.55, "triangle", 0.04);
        this.tone(87, 0.52, 0.6, "triangle", 0.032);
      }
    }
  }

  KP.SoundKit = SoundKit;
})();
