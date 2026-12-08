/* =========================================================
   Theme: Fokus – a calm breathing light
   ========================================================= */
(function () {
  "use strict";

  const KP = window.KP;

  class FocusScene extends KP.BaseScene {
    constructor(canvas, theme) {
      super(canvas, theme);
      this.particles = [];
      this.motes = [];
    }

    onResize() {
      const W = this.w;
      const H = this.h;
      const rand = KP.seeded(Math.floor(W * 2.3 + H * 8.1));
      this.cx = W * 0.5;
      this.cy = H * 0.5;
      this.radius = Math.min(W, H) * 0.165;
      this.particles = [];
      const count = KP.prefersReducedMotion() ? 30 : 70;
      for (let i = 0; i < count; i++) {
        this.particles.push({
          angle: rand() * KP.TAU,
          dist: 1.35 + rand() * 1.6,
          speed: 0.05 + rand() * 0.2,
          size: 0.6 + rand() * 2,
          phase: rand() * KP.TAU,
        });
      }
      this.motes = [];
      for (let i = 0; i < 50; i++) {
        this.motes.push({
          x: rand() * W,
          y: rand() * H,
          r: 0.4 + rand() * 1.5,
          phase: rand() * KP.TAU,
          speed: 0.2 + rand() * 0.6,
        });
      }
    }

    update(dt, state) {
      /* particles drift through the animation loop */
    }

    onItemUnlock(i) {
      const count = this.itemCount || 9;
      const a = -Math.PI / 2 + (i / count) * KP.TAU;
      const x = this.cx + Math.cos(a) * this.radius * 1.72;
      const y = this.cy + Math.sin(a) * this.radius * 1.72;
      this.sparkle(x, y, "#ffe08a", 15);
    }

    draw(state) {
      const ctx = this.ctx;
      const W = this.w;
      const H = this.h;
      const progress = KP.clamp(state.progress);
      const level = KP.clamp(state.level);
      const threshold = KP.clamp(state.threshold, 0.1, 0.95);
      const fear = state.quiet ? 0 : KP.clamp(state.loudness * 1.4);
      const R = this.radius;
      const cx = this.cx;
      const cy = this.cy;

      const heat = KP.clamp((level - threshold * 0.65) / (threshold * 0.55));
      const calm = 1 - fear;

      /* background */
      const bg = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(W, H) * 0.78);
      const bgInner = KP.mix("#121a38", "#2a1420", fear * 0.5);
      bg.addColorStop(0, bgInner);
      bg.addColorStop(0.45, "#0b1023");
      bg.addColorStop(1, "#04060e");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      /* faint stars */
      for (const m of this.motes) {
        const a = 0.12 + 0.25 * (0.5 + 0.5 * Math.sin(this.t * m.speed + m.phase));
        KP.circle(ctx, m.x, m.y, m.r, "rgba(210,225,255," + a * (1 - fear * 0.4) + ")");
      }

      /* breathing waves */
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      for (let i = 0; i < 4; i++) {
        const phase = (this.t * 0.09 + i * 0.25) % 1;
        const rr = R * (1.6 + phase * 1.2);
        const alpha = (1 - phase) * 0.07 * calm;
        ctx.strokeStyle = KP.rgba("#63e6be", alpha);
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(cx, cy, rr, 0, KP.TAU);
        ctx.stroke();
      }
      ctx.restore();

      /* ambient orbit particles */
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      for (const p of this.particles) {
        const ang = p.angle + this.t * p.speed;
        const scatter = 1 + fear * 0.35 + Math.sin(this.t * 2 + p.phase) * 0.02;
        const dist = R * p.dist * scatter;
        const x = cx + Math.cos(ang) * dist;
        const y = cy + Math.sin(ang) * dist * 0.72;
        const tw = 0.2 + 0.6 * (0.5 + 0.5 * Math.sin(this.t * 1.4 + p.phase));
        const col = fear > 0.2 ? KP.mix("#9ff5dd", "#ffb27a", fear) : "#9ff5dd";
        KP.circle(ctx, x, y, p.size * (0.8 + tw * 0.5), KP.rgba(col, 0.25 + tw * 0.45));
      }
      ctx.restore();

      /* progress ring track */
      const ringR = R * 1.72;
      ctx.save();
      ctx.strokeStyle = "rgba(255,255,255,0.1)";
      ctx.lineWidth = Math.max(2, R * 0.035);
      ctx.beginPath();
      ctx.arc(cx, cy, ringR, 0, KP.TAU);
      ctx.stroke();

      /* progress arc */
      const arcGrad = ctx.createLinearGradient(cx - ringR, cy - ringR, cx + ringR, cy + ringR);
      arcGrad.addColorStop(0, "#8af5dc");
      arcGrad.addColorStop(0.6, "#63e6be");
      arcGrad.addColorStop(1, "#6dc8ff");
      ctx.strokeStyle = arcGrad;
      ctx.lineWidth = Math.max(2.4, R * 0.045);
      ctx.lineCap = "round";
      ctx.shadowColor = "rgba(99,230,190,0.6)";
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.arc(cx, cy, ringR, -Math.PI / 2, -Math.PI / 2 + progress * KP.TAU);
      ctx.stroke();
      ctx.restore();

      /* milestone dots */
      const dotCount = this.itemCount;
      for (let i = 0; i < dotCount; i++) {
        const a = -Math.PI / 2 + (i / dotCount) * KP.TAU;
        const x = cx + Math.cos(a) * ringR;
        const y = cy + Math.sin(a) * ringR;
        const on = this.item(i);
        const r = Math.max(2.4, R * (0.022 + on * 0.035));
        if (on > 0.5) {
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          KP.glow(ctx, x, y, R * 0.12, "#ffe08a", 0.5 * on);
          ctx.restore();
          KP.drawStar(ctx, x, y, r * 1.6, r * 0.65, "rgba(255,224,138," + (0.6 + 0.4 * on) + ")", 5);
        } else {
          KP.circle(ctx, x, y, r * 0.7, "rgba(255,255,255,0.18)");
        }
      }

      /* orb */
      const breath = 1 + Math.sin(this.t * 1.05) * 0.045 * calm;
      const orbR = R * (breath - fear * 0.08) * (0.96 + progress * 0.06);
      const jitterX = fear ? Math.sin(this.t * 34) * R * 0.02 * fear : 0;
      const jitterY = fear ? Math.cos(this.t * 41) * R * 0.02 * fear : 0;
      const ox = cx + jitterX;
      const oy = cy + jitterY;

      const col = KP.mix("#63e6be", "#ff8f7a", KP.clamp(heat * 0.85 + fear * 0.15));
      const col2 = KP.mix("#6dc8ff", "#ffc65c", KP.clamp(heat));

      KP.glow(ctx, ox, oy, orbR * 3.4, col, 0.16 + 0.08 * calm);
      KP.glow(ctx, ox, oy, orbR * 1.7, col2, 0.22 + 0.1 * calm);

      const orbGrad = ctx.createRadialGradient(ox - orbR * 0.3, oy - orbR * 0.3, orbR * 0.05, ox, oy, orbR);
      orbGrad.addColorStop(0, "rgba(255,255,255,0.97)");
      orbGrad.addColorStop(0.28, KP.rgba(col2, 0.9));
      orbGrad.addColorStop(0.72, KP.rgba(col, 0.72));
      orbGrad.addColorStop(1, KP.rgba(col, 0));
      ctx.fillStyle = orbGrad;
      ctx.beginPath();
      ctx.arc(ox, oy, orbR, 0, KP.TAU);
      ctx.fill();

      /* inner swirl */
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.strokeStyle = "rgba(255,255,255,0.22)";
      ctx.lineWidth = Math.max(1, R * 0.012);
      for (let i = 0; i < 3; i++) {
        const a = this.t * 0.35 + (i / 3) * KP.TAU;
        const rr = orbR * (0.36 + i * 0.16);
        ctx.beginPath();
        ctx.arc(ox, oy, rr, a, a + 1.5);
        ctx.stroke();
      }
      ctx.restore();

      /* core */
      KP.circle(ctx, ox, oy, orbR * 0.085, "rgba(255,255,255,0.95)");

      /* completion bloom */
      if (progress > 0.995) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        for (let i = 0; i < 18; i++) {
          const a = (i / 18) * KP.TAU + this.t * 0.15;
          const rr = orbR * (1.2 + 0.25 * Math.sin(this.t + i));
          const x = ox + Math.cos(a) * rr;
          const y = oy + Math.sin(a) * rr;
          KP.circle(ctx, x, y, R * 0.018, "rgba(255,235,160," + (0.5 + 0.5 * Math.sin(this.t * 2 + i)) + ")");
        }
        ctx.restore();
      }

      /* subtle floor glow */
      const floor = ctx.createLinearGradient(0, H * 0.7, 0, H);
      floor.addColorStop(0, "rgba(99,230,190,0)");
      floor.addColorStop(1, "rgba(99,230,190,0.035)");
      ctx.fillStyle = floor;
      ctx.fillRect(0, H * 0.7, W, H * 0.3);

      /* loud tint */
      if (fear > 0.02) {
        ctx.fillStyle = "rgba(255,110,90," + 0.055 * fear + ")";
        ctx.fillRect(0, 0, W, H);
      }
    }
  }

  KP.registerTheme({
    id: "focus",
    name: "Fokus",
    tagline: "Ein ruhiger Ort zum Durchatmen.",
    itemNoun: "Lichter",
    itemNounSingular: "Licht",
    nextLabel: "Nächstes Licht",
    items: 9,
    minItems: 3,
    maxItems: 18,
    badge: "Ab Klasse 7",
    badgeClass: "",
    accent: "#b09bff",
    create: (canvas) => new FocusScene(canvas, KP.themeById("focus")),
  });
})();
