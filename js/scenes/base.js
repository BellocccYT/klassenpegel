/* =========================================================
   Base scene – shared canvas lifecycle and particles
   ========================================================= */
(function () {
  "use strict";

  const KP = window.KP;

  class BaseScene {
    constructor(canvas, theme) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.theme = theme;
      this.itemCount = theme.items || 9;
      this.items = new Array(this.itemCount).fill(0);
      this.targets = new Array(this.itemCount).fill(0);
      this.w = 0;
      this.h = 0;
      this.dpr = 1;
      this.t = 0;
      this.sparkles = [];
      this.reducedFx = KP.prefersReducedMotion();
      this.layoutReady = false;
      this.state = {
        progress: 0,
        quiet: true,
        loudness: 0,
        level: 0.2,
        threshold: 0.55,
        elapsed: 0,
        remaining: 0,
        paused: false,
        celebrating: false,
      };
      this.resize(true);
    }

    resize(force = false) {
      const rect = this.canvas.getBoundingClientRect();
      const cw = Math.max(1, Math.round(rect.width || this.canvas.clientWidth || 800));
      const ch = Math.max(1, Math.round(rect.height || this.canvas.clientHeight || 450));
      let dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
      const maxPixels = 3.4e6;
      if (cw * ch * dpr * dpr > maxPixels) {
        dpr = Math.max(0.7, Math.sqrt(maxPixels / (cw * ch)));
      }
      if (!force && cw === this.w && ch === this.h && Math.abs(dpr - this.dpr) < 0.01) return false;
      this.w = cw;
      this.h = ch;
      this.dpr = dpr;
      this.canvas.width = Math.round(cw * dpr);
      this.canvas.height = Math.round(ch * dpr);
      if (this.layoutReady && typeof this.onResize === "function") this.onResize();
      return true;
    }

    item(i) {
      return this.items[i] || 0;
    }

    setItemCount(n) {
      const count = Math.max(1, Math.min(30, Math.round(Number(n) || this.itemCount)));
      if (count === this.itemCount) return;
      const old = this.items;
      const oldTargets = this.targets;
      this.itemCount = count;
      this.items = new Array(count).fill(0);
      this.targets = new Array(count).fill(0);
      for (let i = 0; i < Math.min(count, old.length); i++) {
        this.items[i] = old[i];
        this.targets[i] = oldTargets[i];
      }
      if (this.layoutReady && typeof this.onResize === "function") this.onResize();
    }

    onItemUnlock(i) {
      // scenes override
    }

    sparkle(x, y, color, count = 14) {
      if (this.reducedFx) count = Math.ceil(count * 0.4);
      for (let k = 0; k < count; k++) {
        const a = Math.random() * KP.TAU;
        const speed = 18 + Math.random() * 48;
        this.sparkles.push({
          x,
          y,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed - 10,
          life: 0,
          max: 0.7 + Math.random() * 0.7,
          size: 1.2 + Math.random() * 2.4,
          color,
        });
      }
    }

    updateSparkles(dt) {
      for (let i = this.sparkles.length - 1; i >= 0; i--) {
        const p = this.sparkles[i];
        p.life += dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 26 * dt;
        p.vx *= 0.99;
        if (p.life >= p.max) this.sparkles.splice(i, 1);
      }
    }

    drawSparkles() {
      const ctx = this.ctx;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      for (const p of this.sparkles) {
        const a = 1 - p.life / p.max;
        ctx.globalAlpha = Math.max(0, a) * 0.9;
        KP.circle(ctx, p.x, p.y, p.size * (0.6 + a * 0.8), p.color);
      }
      ctx.restore();
    }

    render(dt, state) {
      this.resize();
      if (!this.layoutReady) {
        this.layoutReady = true;
        if (typeof this.onResize === "function") this.onResize();
      }
      dt = KP.clamp(dt, 0, 0.06);
      this.t += dt;
      this.state = state;
      this.reducedFx = !!state.reduceMotion || KP.prefersReducedMotion();

      if (state.itemCount && state.itemCount !== this.itemCount) {
        this.setItemCount(state.itemCount);
      }
      const itemsFloat = KP.clamp(state.progress, 0, 1) * this.itemCount;
      for (let i = 0; i < this.itemCount; i++) {
        const target = Math.floor(itemsFloat + 1e-6) > i ? 1 : 0;
        if (target > 0.5 && this.targets[i] < 0.5) {
          this.onItemUnlock(i);
        }
        this.targets[i] = target;
        const rate = target > this.items[i] ? 5.8 : 3.2;
        this.items[i] += (target - this.items[i]) * (1 - Math.exp(-dt * rate));
        if (Math.abs(target - this.items[i]) < 0.002) this.items[i] = target;
      }

      this.updateSparkles(dt);

      const ctx = this.ctx;
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      ctx.clearRect(0, 0, this.w, this.h);

      this.update(dt, state);
      ctx.save();
      this.draw(state);
      ctx.restore();
      this.drawSparkles();
    }

    update() {}
    draw() {}
  }

  KP.BaseScene = BaseScene;
})();
