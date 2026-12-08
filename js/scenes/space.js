/* =========================================================
   Theme: Weltraum – a voyage to nine worlds
   ========================================================= */
(function () {
  "use strict";

  const KP = window.KP;
  const NAMES = ["Merkur", "Venus", "Erde", "Mars", "Jupiter", "Saturn", "Uranus", "Neptun", "Pluto"];
  const RADII = [0.023, 0.032, 0.039, 0.028, 0.064, 0.053, 0.04, 0.034, 0.027];
  const COLORS = ["#c9b5a2", "#f4c66f", "#58a6ff", "#e37a55", "#dfa06f", "#e7ce97", "#8fe3df", "#5f7dff", "#b9a9d6"];
  const TS = [0.075, 0.18, 0.285, 0.39, 0.5, 0.615, 0.73, 0.845, 0.965];

  class SpaceScene extends KP.BaseScene {
    constructor(canvas, theme) {
      super(canvas, theme);
      this.stars = [];
      this.path = [];
      this.planets = [];
      this.trail = [];
      this.shooting = [];
      this.asteroids = [];
    }

    onResize() {
      const W = this.w;
      const H = this.h;
      const rand = KP.seeded(Math.floor(W * 3.1 + H * 17.9));

      this.stars = [];
      for (let i = 0; i < 190; i++) {
        this.stars.push({
          x: rand() * W,
          y: rand() * H,
          r: 0.4 + rand() * 1.7,
          phase: rand() * KP.TAU,
          speed: 0.3 + rand() * 1.2,
          tint: rand() > 0.8 ? "rgba(180,210,255," : rand() > 0.6 ? "rgba(255,235,210," : "rgba(255,255,255,",
        });
      }

      /* route */
      const p0 = { x: W * 0.055, y: H * 0.83 };
      const p1 = { x: W * 0.3, y: H * 0.98 };
      const p2 = { x: W * 0.55, y: H * 0.13 };
      const p3 = { x: W * 0.94, y: H * 0.22 };
      this.path = [];
      const steps = 320;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const mt = 1 - t;
        const x = mt * mt * mt * p0.x + 3 * mt * mt * t * p1.x + 3 * mt * t * t * p2.x + t * t * t * p3.x;
        const y = mt * mt * mt * p0.y + 3 * mt * mt * t * p1.y + 3 * mt * t * t * p2.y + t * t * t * p3.y;
        const dx = 3 * mt * mt * (p1.x - p0.x) + 6 * mt * t * (p2.x - p1.x) + 3 * t * t * (p3.x - p2.x);
        const dy = 3 * mt * mt * (p1.y - p0.y) + 6 * mt * t * (p2.y - p1.y) + 3 * t * t * (p3.y - p2.y);
        this.path.push({ x, y, angle: Math.atan2(dy, dx) });
      }

      this.planets = [];
      const count = Math.max(1, Math.min(9, this.itemCount));
      for (let i = 0; i < count; i++) {
        const t = count === 1 ? 0.52 : 0.08 + (i / (count - 1)) * 0.88;
        const idx = Math.min(this.path.length - 1, Math.round(t * (this.path.length - 1)));
        const p = this.path[idx];
        const normal = p.angle + Math.PI / 2;
        const offset = H * (0.085 + (i % 3) * 0.018) * (i % 2 === 0 ? -1 : 1);
        const x = KP.clamp(p.x + Math.cos(normal) * offset, W * 0.055, W * 0.945);
        const y = KP.clamp(p.y + Math.sin(normal) * offset, H * 0.1, H * 0.9);
        this.planets.push({
          x,
          y,
          r: H * RADII[i % RADII.length],
          color: COLORS[i % COLORS.length],
          name: NAMES[i % NAMES.length],
          index: i,
        });
      }

      this.trail = [];
      this.shooting = [];
      for (let i = 0; i < 3; i++) {
        this.shooting.push({
          x: rand() * W,
          y: rand() * H * 0.5,
          len: 60 + rand() * 90,
          speed: 220 + rand() * 260,
          delay: rand() * 9,
          life: 0,
          cycle: 8 + rand() * 8,
        });
      }

      this.asteroids = [];
      for (let i = 0; i < 26; i++) {
        this.asteroids.push({
          x: rand() * W,
          y: rand() * H,
          r: 0.8 + rand() * 3.4,
          speed: 2 + rand() * 8,
          phase: rand() * KP.TAU,
          alpha: 0.12 + rand() * 0.3,
        });
      }
    }

    update(dt, state) {
      const progress = KP.clamp(state.progress);
      const idx = Math.floor((0.04 + progress * 0.92) * (this.path.length - 1));
      const p = this.path[Math.max(0, Math.min(idx, this.path.length - 1))];
      if (p && !this.reducedFx) {
        if (this.trail.length < 70) {
          const back = p.angle + Math.PI;
          this.trail.push({
            x: p.x + Math.cos(back) * 8,
            y: p.y + Math.sin(back) * 8,
            life: 0,
            max: 0.55 + Math.random() * 0.4,
            r: 1 + Math.random() * 2.4,
          });
        }
        for (let i = this.trail.length - 1; i >= 0; i--) {
          const tr = this.trail[i];
          tr.life += dt;
          if (tr.life > tr.max) this.trail.splice(i, 1);
        }
      }
      for (const s of this.shooting) {
        s.life += dt;
        if (s.life > s.cycle) s.life = 0;
      }
      for (const a of this.asteroids) {
        a.x += a.speed * dt;
        a.y += Math.sin(this.t * 0.4 + a.phase) * 1.5 * dt;
        if (a.x > this.w + 12) a.x = -12;
      }
    }

    onItemUnlock(i) {
      const p = this.planets[i];
      if (!p) return;
      this.sparkle(p.x, p.y, p.color, 22);
    }

    draw(state) {
      const ctx = this.ctx;
      const W = this.w;
      const H = this.h;
      const progress = KP.clamp(state.progress);
      const fear = state.quiet ? 0 : KP.clamp(state.loudness * 1.4);

      /* deep space */
      const bg = ctx.createRadialGradient(W * 0.5, H * 0.45, 0, W * 0.5, H * 0.45, Math.max(W, H) * 0.85);
      bg.addColorStop(0, "#101a3d");
      bg.addColorStop(0.5, "#0a1029");
      bg.addColorStop(1, "#04060f");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      /* nebula */
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      const nebulas = [
        [0.18, 0.72, 0.3, "#5b3fa8", 0.2],
        [0.72, 0.24, 0.28, "#2a7f9e", 0.16],
        [0.55, 0.6, 0.2, "#9a4b84", 0.1],
      ];
      for (let i = 0; i < nebulas.length; i++) {
        const n = nebulas[i];
        const drift = Math.sin(this.t * 0.03 + i * 2) * W * 0.01;
        const g = ctx.createRadialGradient(W * n[0] + drift, H * n[1], 0, W * n[0] + drift, H * n[1], H * n[2]);
        g.addColorStop(0, KP.rgba(n[3], n[4]));
        g.addColorStop(0.55, KP.rgba(n[3], n[4] * 0.35));
        g.addColorStop(1, KP.rgba(n[3], 0));
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
      }
      ctx.restore();

      /* milky way band */
      ctx.save();
      ctx.translate(W * 0.5, H * 0.48);
      ctx.rotate(-0.38);
      const band = ctx.createLinearGradient(0, -H * 0.22, 0, H * 0.22);
      band.addColorStop(0, "rgba(120,140,220,0)");
      band.addColorStop(0.45, "rgba(150,170,250,0.055)");
      band.addColorStop(0.55, "rgba(170,190,255,0.07)");
      band.addColorStop(1, "rgba(120,140,220,0)");
      ctx.fillStyle = band;
      ctx.fillRect(-W * 0.8, -H * 0.24, W * 1.6, H * 0.48);
      ctx.restore();

      /* stars */
      for (const s of this.stars) {
        const a = 0.25 + 0.7 * (0.5 + 0.5 * Math.sin(this.t * s.speed + s.phase));
        const alpha = (s.tint + a + ")").replace("rgba(255,255,255,", "rgba(255,255,255,");
        KP.circle(ctx, s.x, s.y, s.r, alpha);
        if (s.r > 1.45) {
          ctx.strokeStyle = (s.tint + a * 0.35 + ")");
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(s.x - s.r * 3, s.y);
          ctx.lineTo(s.x + s.r * 3, s.y);
          ctx.moveTo(s.x, s.y - s.r * 3);
          ctx.lineTo(s.x, s.y + s.r * 3);
          ctx.stroke();
        }
      }

      /* drifting asteroids */
      for (const a of this.asteroids) {
        KP.circle(ctx, a.x, a.y, a.r, "rgba(190,200,225," + a.alpha + ")");
        if (a.r > 2.6) {
          KP.circle(ctx, a.x - a.r * 0.25, a.y - a.r * 0.22, a.r * 0.28, "rgba(255,255,255,0.22)");
        }
      }

      /* shooting stars */
      for (const s of this.shooting) {
        const t = s.life;
        if (t < 0.25) {
          const p = t / 0.25;
          const x = s.x + p * 160;
          const y = s.y + p * 80;
          const alpha = Math.sin(p * Math.PI) * 0.55;
          const g = ctx.createLinearGradient(x, y, x - s.len, y - s.len * 0.45);
          g.addColorStop(0, "rgba(200,240,255," + alpha + ")");
          g.addColorStop(1, "rgba(200,240,255,0)");
          ctx.strokeStyle = g;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x - s.len, y - s.len * 0.45);
          ctx.stroke();
        }
      }

      /* route glow */
      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      const routeLen = Math.floor(0.04 + progress * 0.92) * (this.path.length - 1);
      ctx.strokeStyle = "rgba(160,200,255,0.18)";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 9]);
      ctx.beginPath();
      for (let i = 0; i < this.path.length; i += 2) {
        const p = this.path[i];
        if (i === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      }
      ctx.stroke();
      ctx.setLineDash([]);
      const routeGrad = ctx.createLinearGradient(this.path[0].x, this.path[0].y, W, 0);
      routeGrad.addColorStop(0, "rgba(99,230,190,0.6)");
      routeGrad.addColorStop(1, "rgba(109,200,255,0.9)");
      ctx.strokeStyle = routeGrad;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      const end = Math.max(1, Math.floor(routeLen));
      for (let i = 0; i <= end; i++) {
        const p = this.path[i];
        if (i === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      }
      ctx.stroke();
      ctx.restore();

      /* background gas giant */
      ctx.save();
      ctx.globalAlpha = 0.16;
      ctx.fillStyle = "#c89bff";
      KP.circle(ctx, W * 0.9, H * 0.89, H * 0.17, "#b58cff");
      ctx.strokeStyle = "rgba(210,190,255,0.4)";
      ctx.lineWidth = H * 0.008;
      ctx.beginPath();
      ctx.ellipse(W * 0.9, H * 0.89, H * 0.28, H * 0.07, -0.25, 0, KP.TAU);
      ctx.stroke();
      ctx.restore();

      /* planets */
      for (let i = 0; i < this.planets.length; i++) {
        this.drawPlanet(ctx, this.planets[i], this.item(i), fear);
      }

      /* rocket trail */
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      for (const tr of this.trail) {
        const a = 1 - tr.life / tr.max;
        KP.circle(ctx, tr.x, tr.y, tr.r * (0.4 + a), "rgba(120,220,255," + 0.3 * a + ")");
      }
      ctx.restore();

      /* rocket */
      this.drawRocket(ctx, progress, fear);

      /* final alien */
      if (progress > 0.985 && this.planets.length) {
        const last = this.planets[this.planets.length - 1];
        this.drawAlien(ctx, last.x + last.r * 1.6, last.y - last.r * 1.15, H * 0.065, state, fear);
      }

      /* bottom vignette */
      const vig = ctx.createRadialGradient(W * 0.5, H * 0.45, H * 0.2, W * 0.5, H * 0.45, H * 1.1);
      vig.addColorStop(0, "rgba(2,4,12,0)");
      vig.addColorStop(1, "rgba(2,4,12,0.5)");
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, W, H);

      if (fear > 0.02) {
        ctx.fillStyle = "rgba(255,80,80," + 0.05 * fear + ")";
        ctx.fillRect(0, 0, W, H);
      }
    }

    drawPlanet(ctx, p, a, fear) {
      const dim = 0.38 + 0.62 * a;
      const color = KP.mix("#3a4363", p.color, 0.42 + 0.58 * a);
      const r = p.r * (0.78 + 0.22 * a);
      const wobble = Math.sin(this.t * 0.7 + p.index) * (1 + fear * 2);

      ctx.save();
      ctx.globalAlpha = dim;
      if (a > 0.2) {
        KP.glow(ctx, p.x, p.y, r * 3.1, p.color, 0.16 * (0.4 + a));
      }

      /* rings for Saturn / Uranus */
      if (p.index === 5) {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(-0.28);
        ctx.strokeStyle = KP.rgba(p.color, 0.45 * dim);
        ctx.lineWidth = Math.max(1.4, r * 0.16);
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 1.9, r * 0.52, 0, 0, KP.TAU);
        ctx.stroke();
        ctx.strokeStyle = KP.rgba(p.color, 0.24 * dim);
        ctx.lineWidth = Math.max(1, r * 0.07);
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 2.25, r * 0.65, 0, 0, KP.TAU);
        ctx.stroke();
        ctx.restore();
      }
      if (p.index === 6) {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(0.5);
        ctx.strokeStyle = KP.rgba(p.color, 0.18 * dim);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 1.5, r * 0.38, 0, 0, KP.TAU);
        ctx.stroke();
        ctx.restore();
      }

      /* planet body */
      const g = ctx.createRadialGradient(p.x - r * 0.35, p.y - r * 0.35, r * 0.1, p.x, p.y, r);
      g.addColorStop(0, KP.mix(color, "#ffffff", 0.28));
      g.addColorStop(0.7, color);
      g.addColorStop(1, KP.mix(color, "#05070f", 0.5));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p.x, p.y + wobble, r, 0, KP.TAU);
      ctx.fill();

      /* details */
      ctx.save();
      ctx.beginPath();
      ctx.arc(p.x, p.y + wobble, r, 0, KP.TAU);
      ctx.clip();
      if (p.index === 2) {
        ctx.fillStyle = "rgba(88,196,120,0.75)";
        ctx.beginPath();
        ctx.ellipse(p.x - r * 0.2, p.y - r * 0.1, r * 0.36, r * 0.22, 0.5, 0, KP.TAU);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(p.x + r * 0.3, p.y + r * 0.25, r * 0.24, r * 0.15, -0.4, 0, KP.TAU);
        ctx.fill();
        KP.circle(ctx, p.x + r * 0.42, p.y - r * 0.45, r * 0.13, "rgba(255,255,255,0.55)");
      } else if (p.index === 4) {
        ctx.strokeStyle = "rgba(120,70,40,0.4)";
        ctx.lineWidth = Math.max(1, r * 0.08);
        for (let k = -2; k <= 2; k++) {
          ctx.beginPath();
          ctx.ellipse(p.x, p.y + wobble + k * r * 0.24, r * 1.02, r * 0.12, 0.04, 0, KP.TAU);
          ctx.stroke();
        }
        KP.circle(ctx, p.x + r * 0.35, p.y + r * 0.25, r * 0.16, "rgba(210,120,90,0.5)");
      } else if (p.index === 3) {
        KP.circle(ctx, p.x - r * 0.15, p.y - r * 0.5, r * 0.32, "rgba(255,240,235,0.4)");
        KP.circle(ctx, p.x + r * 0.3, p.y + r * 0.1, r * 0.18, "rgba(130,45,30,0.45)");
      } else if (p.index === 0) {
        KP.circle(ctx, p.x - r * 0.25, p.y - r * 0.1, r * 0.16, "rgba(100,85,75,0.4)");
        KP.circle(ctx, p.x + r * 0.3, p.y + r * 0.28, r * 0.1, "rgba(100,85,75,0.35)");
      } else if (p.index === 8) {
        KP.circle(ctx, p.x - r * 0.2, p.y + r * 0.2, r * 0.14, "rgba(60,40,80,0.35)");
      }
      ctx.restore();

      /* rim light */
      ctx.strokeStyle = KP.rgba("#cfe8ff", 0.22 * dim);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(p.x, p.y + wobble, r - 0.5, Math.PI * 0.9, Math.PI * 1.9);
      ctx.stroke();

      /* label */
      if (r > 8) {
        ctx.fillStyle = "rgba(215,230,255," + 0.36 * dim + ")";
        ctx.font = "600 " + Math.max(9, this.h * 0.014) + "px Fredoka, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(p.name.toUpperCase(), p.x, p.y + r + this.h * 0.035);
      }

      ctx.restore();
    }

    rocketPoint(progress) {
      const t = KP.clamp(0.04 + progress * 0.92);
      const idx = Math.min(this.path.length - 1, Math.round(t * (this.path.length - 1)));
      return this.path[idx];
    }

    drawRocket(ctx, progress, fear) {
      const p = this.rocketPoint(progress);
      if (!p) return;
      const H = this.h;
      const s = KP.clamp(H / 900, 0.65, 1.15);
      const jitter = fear > 0.05 ? Math.sin(this.t * 38) * 2.4 * fear : 0;
      const bob = Math.sin(this.t * 1.8) * 2 * (progress < 0.01 ? 1 : 0.35);
      ctx.save();
      ctx.translate(p.x + jitter, p.y + bob);
      ctx.rotate(p.angle + Math.PI / 2);
      ctx.scale(s, s);

      /* flame */
      const flick = 0.65 + 0.35 * Math.sin(this.t * 26) + fear * Math.sin(this.t * 60) * 0.4;
      const flameLen = 34 * flick;
      const fg = ctx.createLinearGradient(0, 18, 0, 18 + flameLen);
      fg.addColorStop(0, "rgba(255,255,230,0.95)");
      fg.addColorStop(0.35, "rgba(255,190,90,0.9)");
      fg.addColorStop(1, "rgba(255,90,80,0)");
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.moveTo(-7, 16);
      ctx.quadraticCurveTo(-4, 24 + flameLen * 0.5, 0, 18 + flameLen);
      ctx.quadraticCurveTo(4, 24 + flameLen * 0.5, 7, 16);
      ctx.closePath();
      ctx.fill();
      KP.glow(ctx, 0, 22, 24, "#ffb45c", 0.28);

      /* fins */
      ctx.fillStyle = "#5d7ba8";
      ctx.beginPath();
      ctx.moveTo(-9, 2);
      ctx.lineTo(-19, 19);
      ctx.lineTo(-9, 16);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(9, 2);
      ctx.lineTo(19, 19);
      ctx.lineTo(9, 16);
      ctx.closePath();
      ctx.fill();

      /* body */
      const bodyG = ctx.createLinearGradient(-10, 0, 10, 0);
      bodyG.addColorStop(0, "#8aa2c4");
      bodyG.addColorStop(0.35, "#f5f8ff");
      bodyG.addColorStop(0.7, "#dbe5f5");
      bodyG.addColorStop(1, "#7f94b8");
      ctx.fillStyle = bodyG;
      ctx.beginPath();
      ctx.moveTo(0, -30);
      ctx.quadraticCurveTo(9, -18, 9, 2);
      ctx.quadraticCurveTo(9, 17, 6, 18);
      ctx.lineTo(-6, 18);
      ctx.quadraticCurveTo(-9, 17, -9, 2);
      ctx.quadraticCurveTo(-9, -18, 0, -30);
      ctx.fill();

      /* nose */
      ctx.fillStyle = "#ff7d7d";
      ctx.beginPath();
      ctx.moveTo(0, -30);
      ctx.quadraticCurveTo(5, -22, 5, -16);
      ctx.lineTo(-5, -16);
      ctx.quadraticCurveTo(-5, -22, 0, -30);
      ctx.fill();

      /* window */
      KP.circle(ctx, 0, -9, 4.6, "#3b6d9e");
      KP.circle(ctx, 0, -9, 3.2, "#9fe6ff");
      ctx.strokeStyle = "rgba(255,255,255,0.6)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(0, -9, 4.6, 0, KP.TAU);
      ctx.stroke();

      /* stripe */
      ctx.fillStyle = "rgba(109,200,255,0.5)";
      ctx.fillRect(-6, 4, 12, 2.2);

      /* rivets */
      KP.circle(ctx, -5.5, -16.5, 1, "rgba(60,80,110,0.5)");
      KP.circle(ctx, 5.5, -16.5, 1, "rgba(60,80,110,0.5)");

      ctx.restore();
    }

    drawAlien(ctx, x, y, size, state, fear) {
      const s = size / 50;
      const wave = Math.sin(this.t * 4) * 0.5 + 0.5;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(s, s);
      KP.glow(ctx, 0, 0, 70, "#7dffcb", 0.25);
      /* body */
      ctx.fillStyle = "#7de6a8";
      ctx.beginPath();
      ctx.ellipse(0, 9, 15, 19, 0, 0, KP.TAU);
      ctx.fill();
      /* head */
      KP.circle(ctx, 0, -13, 15, "#7de6a8");
      /* eyes */
      ctx.fillStyle = "#122a28";
      ctx.beginPath();
      ctx.ellipse(-5.5, -15, 3.3, 5, 0.15, 0, KP.TAU);
      ctx.ellipse(5.5, -15, 3.3, 5, -0.15, 0, KP.TAU);
      ctx.fill();
      KP.circle(ctx, -6.5, -16.5, 1.1, "rgba(255,255,255,0.9)");
      KP.circle(ctx, 4.5, -16.5, 1.1, "rgba(255,255,255,0.9)");
      /* smile */
      ctx.strokeStyle = "#1c4038";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, -7, 5.5, 0.25, Math.PI - 0.25);
      ctx.stroke();
      /* antennae */
      ctx.strokeStyle = "#7de6a8";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-6, -26);
      ctx.quadraticCurveTo(-12, -36, -15, -34);
      ctx.moveTo(6, -26);
      ctx.quadraticCurveTo(12, -36, 15, -34);
      ctx.stroke();
      KP.circle(ctx, -15, -34, 2.6, "#ffe07a");
      KP.circle(ctx, 15, -34, 2.6, "#ffe07a");
      /* waving arm */
      ctx.strokeStyle = "#7de6a8";
      ctx.lineWidth = 4;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(12, 2);
      ctx.lineTo(22, -6 - wave * 12);
      ctx.stroke();
      KP.circle(ctx, 22, -6 - wave * 12, 3, "#7de6a8");
      /* legs */
      ctx.beginPath();
      ctx.moveTo(-6, 26);
      ctx.lineTo(-8, 34);
      ctx.moveTo(6, 26);
      ctx.lineTo(8, 34);
      ctx.stroke();
      ctx.restore();
    }
  }

  KP.registerTheme({
    id: "space",
    name: "Weltraum",
    tagline: "Eine Reise zu neun fremden Welten.",
    itemNoun: "Planeten",
    itemNounSingular: "Planet",
    nextLabel: "Nächster Planet",
    items: 9,
    minItems: 3,
    maxItems: 9,
    badge: "Neu",
    badgeClass: "new",
    accent: "#8fa8ff",
    create: (canvas) => new SpaceScene(canvas, KP.themeById("space")),
  });
})();
