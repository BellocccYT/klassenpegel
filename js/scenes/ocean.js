/* =========================================================
   Theme: Ozean – an aquarium that fills with life
   ========================================================= */
(function () {
  "use strict";

  const KP = window.KP;
  const FISH_COLORS = ["#ff9a62", "#ffd166", "#66ccff", "#ff9fce", "#a9e34b", "#c3a6ff", "#ff7d7d", "#5ee6d0", "#ffe08a"];
  const HIDE_SPOTS = [
    [0.1, 0.72], [0.16, 0.76], [0.06, 0.66],
    [0.9, 0.72], [0.96, 0.75], [0.84, 0.68],
    [0.2, 0.8], [0.8, 0.8], [0.5, 0.82],
  ];

  class OceanScene extends KP.BaseScene {
    constructor(canvas, theme) {
      super(canvas, theme);
      this.fish = [];
      this.bubbles = [];
      this.seaweed = [];
      this.corals = [];
      this.sandDots = [];
      this.fishPositions = [];
      this.shark = {
        active: false,
        t: 0,
        targetIndex: -1,
        targets: [],
        eatenIndices: new Set(),
        segments: [],
        mouthOpen: false,
        fromRight: true,
        dir: 1,
        x: 0,
        y: 0,
      };
      this.sharkSeen = 0;
    }

    onResize() {
      const W = this.w;
      const H = this.h;
      const rand = KP.seeded(Math.floor(W * 4.3 + H * 11.7));
      this.sandY = H * 0.79;
      this.fish = [];
      const homes = [
        [0.26, 0.34], [0.47, 0.22], [0.68, 0.34], [0.82, 0.2],
        [0.58, 0.47], [0.3, 0.5], [0.52, 0.62], [0.75, 0.55], [0.4, 0.7],
        [0.15, 0.3], [0.36, 0.4], [0.88, 0.44], [0.66, 0.68],
        [0.24, 0.62], [0.9, 0.58], [0.12, 0.5], [0.78, 0.3], [0.5, 0.78],
        [0.06, 0.24], [0.34, 0.16], [0.55, 0.55], [0.72, 0.62],
        [0.93, 0.33], [0.47, 0.75], [0.27, 0.45], [0.6, 0.25],
        [0.83, 0.72], [0.16, 0.68], [0.67, 0.5], [0.38, 0.6],
      ];
      const densityScale = this.itemCount > 20 ? 0.82 : this.itemCount > 12 ? 0.92 : 1;
      for (let i = 0; i < this.itemCount; i++) {
        const home = homes[i % homes.length];
        this.fish.push({
          homeX: W * home[0],
          homeY: H * home[1],
          ampX: W * (0.028 + rand() * 0.05),
          ampY: H * (0.015 + rand() * 0.035),
          speed: 0.26 + rand() * 0.34,
          phase: rand() * KP.TAU,
          size: H * (0.055 + rand() * 0.032) * densityScale,
          color: FISH_COLORS[i % FISH_COLORS.length],
          index: i,
        });
      }
      this.hideSpots = [];
      for (let i = 0; i < this.itemCount; i++) {
        const base = HIDE_SPOTS[i % HIDE_SPOTS.length];
        const jitter = Math.floor(i / HIDE_SPOTS.length) * 0.035;
        this.hideSpots.push([KP.clamp(base[0] + (i % 2 ? jitter : -jitter), 0.04, 0.96), base[1]]);
      }

      this.bubbles = [];
      for (let i = 0; i < 36; i++) {
        this.bubbles.push({
          x: rand() * W,
          y: rand() * H,
          r: 1 + rand() * 3.4,
          speed: 12 + rand() * 26,
          phase: rand() * KP.TAU,
        });
      }

      this.seaweed = [];
      for (let i = 0; i < 14; i++) {
        this.seaweed.push({
          x: W * (0.04 + rand() * 0.92),
          h: H * (0.07 + rand() * 0.16),
          w: 3 + rand() * 6,
          phase: rand() * KP.TAU,
          color: rand() > 0.5 ? "rgba(46,150,112,0.65)" : "rgba(72,180,128,0.55)",
        });
      }

      this.corals = [];
      const coralSpots = [
        [0.075, 0.80, 0.14, "#ff8f70"],
        [0.18, 0.84, 0.1, "#ff9fce"],
        [0.32, 0.86, 0.08, "#ffc65c"],
        [0.9, 0.81, 0.14, "#ff8f70"],
        [0.8, 0.85, 0.1, "#c3a6ff"],
        [0.66, 0.87, 0.075, "#5ee6d0"],
        [0.5, 0.88, 0.06, "#ff9fce"],
        [0.4, 0.89, 0.055, "#ffc65c"],
        [0.6, 0.9, 0.05, "#ff8f70"],
        [0.24, 0.9, 0.045, "#c3a6ff"],
      ];
      for (const c of coralSpots) {
        this.corals.push({ x: W * c[0], y: H * c[1], h: H * c[2], color: c[3], seed: rand() * 10 });
      }

      this.sandDots = [];
      for (let i = 0; i < 70; i++) {
        this.sandDots.push({ x: rand() * W, y: this.sandY + rand() * (H - this.sandY), r: 0.6 + rand() * 1.6, a: 0.05 + rand() * 0.1 });
      }
      this.fishPositions = [];
      this.shark.active = false;
      this.sharkSeen = 0;
    }

    update(dt, state) {
      const fear = state.quiet ? 0 : KP.clamp(state.loudness * 1.4);
      for (const b of this.bubbles) {
        b.y -= b.speed * (1 + fear * 1.6) * dt;
        b.x += Math.sin(this.t * 1.4 + b.phase) * 9 * dt;
        if (b.y < -10) {
          b.y = this.h + 10;
          b.x = Math.random() * this.w;
        }
      }
      for (const s of this.seaweed) {
        s.phase += dt * (0.3 + fear * 0.8);
      }

      if (state.sharkSerial && state.sharkSerial !== this.sharkSeen) {
        const serial = state.sharkSerial;
        this.sharkSeen = serial;
        const H = this.h;
        const W = this.w;
        let targets = Array.isArray(state.sharkTargets) && state.sharkTargets.length
          ? state.sharkTargets.slice()
          : [Number.isFinite(state.sharkTarget) ? state.sharkTarget : -1];
        targets = targets
          .map((n) => Number(n))
          .filter((n, i, arr) => n >= 0 && n < this.fish.length && arr.indexOf(n) === i);
        if (!targets.length) {
          let last = this.fish.length - 1;
          for (let i = 0; i < this.fish.length; i++) {
            if (this.items[i] > 0.5) last = i;
          }
          targets = [Math.max(0, last)];
        }
        const points = targets.map((idx) => {
          const pos = this.fishPositions[idx] || {
            x: this.fish[idx] ? this.fish[idx].homeX : W * 0.5,
            y: this.fish[idx] ? this.fish[idx].homeY : H * 0.5,
          };
          return { idx, x: pos.x, y: pos.y };
        });
        const sh = this.shark;
        const fromRight = serial % 2 === 0;
        const startX = fromRight ? W + H * 0.18 : -H * 0.18;
        const startY = points[0].y + (fromRight ? -H * 0.06 : H * 0.06);
        const endX = fromRight ? -H * 0.2 : W + H * 0.2;
        const endY = points[points.length - 1].y + H * 0.08;
        const approach = 1.05;
        const hold = 0.45;
        const travel = 0.75;
        const exit = 1.1;
        sh.active = true;
        sh.t = 0;
        sh.targetIndex = points[0].idx;
        sh.targets = targets;
        sh.eatenIndices = new Set();
        sh.fromRight = fromRight;
        sh.dir = points[0].x >= startX ? 1 : -1;
        sh.x = startX;
        sh.y = startY;
        sh.segments = [
          { type: "move", dur: approach, x1: startX, y1: startY, x2: points[0].x, y2: points[0].y, ease: "out" },
        ];
        for (let i = 0; i < points.length; i++) {
          sh.segments.push({ type: "hold", dur: hold, x: points[i].x, y: points[i].y, idx: points[i].idx });
          if (i < points.length - 1) {
            sh.segments.push({
              type: "move",
              dur: travel,
              x1: points[i].x,
              y1: points[i].y,
              x2: points[i + 1].x,
              y2: points[i + 1].y,
              ease: "inout",
            });
          }
        }
        const last = points[points.length - 1];
        sh.segments.push({ type: "exit", dur: exit, x1: last.x, y1: last.y, x2: endX, y2: endY, ease: "in" });
      }

      const sh = this.shark;
      if (sh.active) {
        sh.t += dt;
        let time = sh.t;
        let seg = null;
        for (const s of sh.segments) {
          if (time <= s.dur) {
            seg = s;
            break;
          }
          time -= s.dur;
        }
        if (!seg) {
          sh.active = false;
          sh.mouthOpen = false;
        } else {
          sh.mouthOpen = seg.type === "hold";
          const p = KP.clamp(time / seg.dur);
          if (seg.type === "move" || seg.type === "exit") {
            const e = seg.type === "exit" ? KP.easeInCubic(p) : seg.ease === "out" ? KP.easeOutCubic(p) : KP.easeInOutCubic(p);
            sh.x = KP.lerp(seg.x1, seg.x2, e);
            sh.y = KP.lerp(seg.y1, seg.y2, e) + (seg.type === "move" ? Math.sin(sh.t * 12) * this.h * 0.004 : 0);
            sh.dir = seg.x2 >= seg.x1 ? 1 : -1;
          } else if (seg.type === "hold") {
            sh.x = seg.x + Math.sin(sh.t * 24) * this.h * 0.004;
            sh.y = seg.y;
            if (!sh.eatenIndices.has(seg.idx)) {
              sh.eatenIndices.add(seg.idx);
              this.sparkle(seg.x, seg.y, "#a8ecff", 20);
            }
          }
        }
      }
    }

    onItemUnlock(i) {
      const f = this.fish && this.fish[i];
      if (!f) return;
      this.sparkle(f.homeX, f.homeY, f.color, 16);
    }

    draw(state) {
      const ctx = this.ctx;
      const W = this.w;
      const H = this.h;
      const progress = KP.clamp(state.progress);
      const fear = state.quiet ? 0 : KP.clamp(state.loudness * 1.4);

      /* water */
      const water = ctx.createLinearGradient(0, 0, 0, H);
      water.addColorStop(0, "#0d5b7d");
      water.addColorStop(0.35, "#0a4868");
      water.addColorStop(0.7, "#07364f");
      water.addColorStop(1, "#052538");
      ctx.fillStyle = water;
      ctx.fillRect(0, 0, W, H);

      /* surface glow */
      const topGlow = ctx.createLinearGradient(0, 0, 0, H * 0.28);
      topGlow.addColorStop(0, "rgba(150,235,255,0.22)");
      topGlow.addColorStop(1, "rgba(150,235,255,0)");
      ctx.fillStyle = topGlow;
      ctx.fillRect(0, 0, W, H * 0.28);
      ctx.strokeStyle = "rgba(190,245,255,0.32)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let x = 0; x <= W; x += W / 60) {
        const y = H * 0.045 + Math.sin(x * 0.012 + this.t * 1.2) * H * 0.009;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      /* light shafts */
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      for (let i = 0; i < 6; i++) {
        const x = W * (0.12 + i * 0.16) + Math.sin(this.t * 0.18 + i) * W * 0.02;
        const width = W * (0.03 + (i % 3) * 0.02);
        const g = ctx.createLinearGradient(x, 0, x + width * 3, H * 0.8);
        g.addColorStop(0, "rgba(160,240,255,0.09)");
        g.addColorStop(0.6, "rgba(160,240,255,0.04)");
        g.addColorStop(1, "rgba(160,240,255,0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x + width, 0);
        ctx.lineTo(x + width + W * 0.14, H * 0.85);
        ctx.lineTo(x + W * 0.12, H * 0.85);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      /* caustics */
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      for (let i = 0; i < 7; i++) {
        ctx.strokeStyle = "rgba(170,240,255,0.055)";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        const yy = H * (0.12 + i * 0.055);
        for (let x = 0; x <= W; x += W / 48) {
          const y = yy + Math.sin(x * 0.02 + this.t * 0.8 + i) * H * 0.012;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      ctx.restore();

      /* distant silhouettes */
      ctx.fillStyle = "rgba(4,35,48,0.6)";
      ctx.beginPath();
      ctx.moveTo(0, H * 0.72);
      ctx.bezierCurveTo(W * 0.2, H * 0.66, W * 0.4, H * 0.75, W * 0.62, H * 0.7);
      ctx.bezierCurveTo(W * 0.8, H * 0.66, W * 0.94, H * 0.72, W, H * 0.68);
      ctx.lineTo(W, this.sandY);
      ctx.lineTo(0, this.sandY);
      ctx.closePath();
      ctx.fill();

      /* sand */
      const sand = ctx.createLinearGradient(0, this.sandY, 0, H);
      sand.addColorStop(0, "#d8c18b");
      sand.addColorStop(0.45, "#c2a873");
      sand.addColorStop(1, "#94794e");
      ctx.fillStyle = sand;
      ctx.beginPath();
      ctx.moveTo(0, this.sandY + H * 0.035);
      ctx.bezierCurveTo(W * 0.2, this.sandY - H * 0.01, W * 0.38, this.sandY + H * 0.03, W * 0.56, this.sandY + H * 0.005);
      ctx.bezierCurveTo(W * 0.74, this.sandY - H * 0.02, W * 0.88, this.sandY + H * 0.025, W, this.sandY);
      ctx.lineTo(W, H);
      ctx.lineTo(0, H);
      ctx.closePath();
      ctx.fill();
      for (const d of this.sandDots) {
        KP.circle(ctx, d.x, d.y, d.r, "rgba(255,245,215," + d.a + ")");
      }
      /* sand ripples */
      ctx.strokeStyle = "rgba(120,95,60,0.2)";
      ctx.lineWidth = 1.2;
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        const yy = this.sandY + H * (0.09 + i * 0.04);
        for (let x = 0; x <= W; x += W / 30) {
          const y = yy + Math.sin(x * 0.014 + i) * H * 0.006;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }

      /* seaweed + coral behind */
      this.drawCorals(ctx, progress * 0.5, false);
      this.drawSeaweed(ctx, fear);

      /* bubbles */
      ctx.save();
      for (const b of this.bubbles) {
        ctx.strokeStyle = "rgba(190,240,255,0.34)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, KP.TAU);
        ctx.stroke();
        KP.circle(ctx, b.x - b.r * 0.3, b.y - b.r * 0.3, b.r * 0.22, "rgba(255,255,255,0.45)");
      }
      ctx.restore();

      /* whale bonus */
      if (progress > 0.96) {
        this.drawWhale(ctx);
      }

      /* fish */
      for (let i = 0; i < this.fish.length; i++) {
        const f = this.fish[i];
        const a = this.item(i);
        if (a <= 0.003) continue;
        const anim = KP.easeOutBack(KP.clamp(a));
        let x = f.homeX + Math.sin(this.t * f.speed + f.phase) * f.ampX;
        let y = f.homeY + Math.cos(this.t * f.speed * 0.72 + f.phase) * f.ampY;
        const vx = Math.cos(this.t * f.speed + f.phase) * f.ampX;
        const dir = vx >= 0 ? 1 : -1;
        const hide = this.hideSpots[i] || HIDE_SPOTS[i % HIDE_SPOTS.length];
        x = KP.lerp(x, hide[0] * W, fear * 0.85);
        y = KP.lerp(y, hide[1] * H, fear * 0.85);
        const entry = (1 - KP.clamp(a)) * (f.homeX < W * 0.5 ? -W * 0.25 : W * 0.25);
        const alpha = KP.clamp(a * 2) * (1 - fear * 0.5);
        const wiggle = this.t * (4 + f.speed * 5) + f.phase;
        this.fishPositions[i] = { x: x + entry, y: y };
        const beingEaten = this.shark.active && this.shark.eatenIndices.has(i);
        if (!beingEaten) {
          this.drawFish(ctx, x + entry, y, f.size * anim, f.color, dir, wiggle, alpha, i);
        }
      }

      /* foreground coral */
      this.drawCorals(ctx, 1, true);

      /* shark */
      if (this.shark.active) this.drawShark(ctx);

      /* murk when loud */
      if (fear > 0.01) {
        ctx.fillStyle = "rgba(64,82,52," + 0.16 * fear + ")";
        ctx.fillRect(0, 0, W, H);
        const murk = ctx.createRadialGradient(W / 2, H / 2, H * 0.2, W / 2, H / 2, H * 0.9);
        murk.addColorStop(0, "rgba(16,52,40,0)");
        murk.addColorStop(1, "rgba(10,38,36," + 0.35 * fear + ")");
        ctx.fillStyle = murk;
        ctx.fillRect(0, 0, W, H);
      }

      /* vignette */
      const vig = ctx.createRadialGradient(W / 2, H * 0.45, H * 0.25, W / 2, H * 0.45, H * 0.9);
      vig.addColorStop(0, "rgba(3,14,22,0)");
      vig.addColorStop(1, "rgba(3,14,22,0.35)");
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, W, H);
    }

    drawFish(ctx, x, y, size, color, dir, wiggle, alpha, index) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(dir * size, size);
      ctx.globalAlpha = alpha;

      const wag = Math.sin(wiggle) * 0.16;

      /* tail */
      ctx.fillStyle = KP.mix(color, "#ffffff", 0.08);
      ctx.beginPath();
      ctx.moveTo(-0.48, 0);
      ctx.quadraticCurveTo(-0.72, -0.32 + wag, -0.86, -0.2 + wag);
      ctx.quadraticCurveTo(-0.76, 0, -0.86, 0.2 + wag);
      ctx.quadraticCurveTo(-0.72, 0.32 + wag, -0.48, 0);
      ctx.fill();

      /* top fin */
      ctx.fillStyle = KP.mix(color, "#0b2340", 0.12);
      ctx.beginPath();
      ctx.moveTo(-0.16, -0.28);
      ctx.quadraticCurveTo(0.02, -0.62 - wag * 0.3, 0.2, -0.28);
      ctx.closePath();
      ctx.fill();

      /* body */
      const bodyG = ctx.createLinearGradient(0, -0.34, 0, 0.34);
      bodyG.addColorStop(0, KP.mix(color, "#ffffff", 0.35));
      bodyG.addColorStop(0.55, color);
      bodyG.addColorStop(1, KP.mix(color, "#0b2340", 0.25));
      ctx.fillStyle = bodyG;
      ctx.beginPath();
      ctx.ellipse(0, 0, 0.56, 0.3, 0, 0, KP.TAU);
      ctx.fill();

      /* belly */
      ctx.fillStyle = "rgba(255,255,255,0.18)";
      ctx.beginPath();
      ctx.ellipse(0.05, 0.13, 0.34, 0.1, 0, 0, KP.TAU);
      ctx.fill();

      /* side fin */
      ctx.fillStyle = "rgba(255,255,255,0.24)";
      ctx.beginPath();
      ctx.ellipse(0.02, 0.06, 0.15, 0.06, 0.4, 0, KP.TAU);
      ctx.fill();

      /* eye */
      KP.circle(ctx, 0.34, -0.06, 0.08, "rgba(255,255,255,0.95)");
      KP.circle(ctx, 0.36, -0.06, 0.042, "#10131c");
      KP.circle(ctx, 0.375, -0.075, 0.014, "rgba(255,255,255,0.9)");

      /* mouth */
      ctx.strokeStyle = "rgba(20,30,40,0.4)";
      ctx.lineWidth = 0.02;
      ctx.beginPath();
      ctx.arc(0.46, 0.04, 0.06, -0.2, 0.8);
      ctx.stroke();

      /* stripes for some fish */
      if (index % 3 === 0) {
        ctx.strokeStyle = "rgba(255,255,255,0.25)";
        ctx.lineWidth = 0.035;
        for (let k = 0; k < 2; k++) {
          ctx.beginPath();
          ctx.moveTo(-0.1 + k * 0.18, -0.22);
          ctx.quadraticCurveTo(-0.05 + k * 0.18, 0, -0.1 + k * 0.18, 0.22);
          ctx.stroke();
        }
      }

      ctx.restore();
    }

    drawSeaweed(ctx, fear) {
      const H = this.h;
      ctx.save();
      for (const s of this.seaweed) {
        const sway = Math.sin(this.t * 1.1 + s.phase) * (this.w * 0.012 + fear * 12);
        ctx.strokeStyle = s.color;
        ctx.lineWidth = s.w;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(s.x, this.sandY + H * 0.03);
        ctx.bezierCurveTo(s.x + sway * 0.4, this.sandY - s.h * 0.35, s.x - sway, this.sandY - s.h * 0.7, s.x + sway, this.sandY - s.h);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(s.x, this.sandY + H * 0.03);
        ctx.bezierCurveTo(s.x - sway * 0.3, this.sandY - s.h * 0.3, s.x + sway * 0.8, this.sandY - s.h * 0.6, s.x - sway * 0.5, this.sandY - s.h * 0.82);
        ctx.stroke();
      }
      ctx.restore();
    }

    drawCoral(ctx, x, y, height, color, seed) {
      const rand = KP.seeded(Math.floor(seed * 1000));
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineCap = "round";
      const branches = [];
      const count = 5 + Math.floor(rand() * 4);
      for (let i = 0; i < count; i++) {
        branches.push({
          angle: -Math.PI / 2 + (rand() - 0.5) * 1.5,
          len: height * (0.45 + rand() * 0.55),
          width: Math.max(2, height * 0.07),
        });
      }
      for (const b of branches) {
        const ex = x + Math.cos(b.angle) * b.len;
        const ey = y + Math.sin(b.angle) * b.len;
        ctx.lineWidth = b.width;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + Math.cos(b.angle) * b.len * 0.4 + (rand() - 0.5) * height * 0.1, y + Math.sin(b.angle) * b.len * 0.5, ex, ey);
        ctx.stroke();
        if (rand() > 0.35) {
          ctx.lineWidth = Math.max(1.4, b.width * 0.55);
          ctx.beginPath();
          ctx.moveTo(ex, ey);
          ctx.quadraticCurveTo(ex + (rand() - 0.5) * height * 0.22, ey - height * 0.12, ex + (rand() - 0.5) * height * 0.3, ey - height * 0.24);
          ctx.stroke();
        }
        if (height > 20) {
          KP.circle(ctx, ex, ey, Math.max(1.2, b.width * 0.55), KP.mix(color, "#ffffff", 0.25));
        }
      }
      ctx.restore();
    }

    drawCorals(ctx, grow, foreground) {
      const H = this.h;
      const W = this.w;
      ctx.save();
      if (foreground) ctx.globalAlpha = 0.95;
      for (let i = 0; i < this.corals.length; i++) {
        const c = this.corals[i];
        if (foreground !== (i < 2 || i >= 5)) continue;
        const g = 0.55 + 0.45 * grow;
        this.drawCoral(ctx, c.x, c.y + H * 0.03 * (foreground ? 1.05 : 1), c.h * g, c.color, c.seed + this.t * 0.002);
      }
      /* little starfish */
      if (!foreground) {
        const sx = W * 0.62;
        const sy = this.sandY + H * 0.1;
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(0.3);
        ctx.fillStyle = "#ff9a62";
        KP.starPath(ctx, 0, 0, H * 0.018, H * 0.008, 5, -Math.PI / 2);
        ctx.fill();
        ctx.restore();
        /* shells */
        for (let i = 0; i < 3; i++) {
          const x = W * (0.28 + i * 0.18);
          const y = this.sandY + H * (0.06 + i * 0.015);
          ctx.fillStyle = "rgba(255,235,220,0.65)";
          ctx.beginPath();
          ctx.arc(x, y, H * 0.008, Math.PI, 0);
          ctx.closePath();
          ctx.fill();
        }
      }
      ctx.restore();
    }

    drawWhale(ctx) {
      const W = this.w;
      const H = this.h;
      const x = ((this.t * 14) % (W + 500)) - 260;
      const y = H * 0.62;
      ctx.save();
      ctx.globalAlpha = 0.16;
      ctx.fillStyle = "#d9f4ff";
      ctx.beginPath();
      ctx.ellipse(x, y, 170, 48, 0.06, 0, KP.TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(x - 150, y);
      ctx.quadraticCurveTo(x - 220, y - 55, x - 230, y + 10);
      ctx.quadraticCurveTo(x - 190, y + 12, x - 150, y + 18);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(x + 40, y - 10);
      ctx.quadraticCurveTo(x + 80, y - 60, x + 100, y - 10);
      ctx.fill();
      ctx.restore();
    }

    drawShark(ctx) {
      const sh = this.shark;
      const H = this.h;
      const len = H * 0.2;
      const eatPhase = !!sh.mouthOpen;
      ctx.save();
      ctx.translate(sh.x, sh.y);
      ctx.scale(sh.dir, 1);
      ctx.globalAlpha = 0.96;

      /* bubbles around the shark */
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < 8; i++) {
        const a = this.t * 2 + i * 1.7;
        const bx = -len * 0.5 + Math.cos(a) * len * 0.9;
        const by = Math.sin(a * 1.3) * len * 0.35;
        KP.circle(ctx, bx, by, H * (0.004 + (i % 3) * 0.002), "rgba(190,240,255,0.28)");
      }
      ctx.restore();

      /* tail */
      const tailWag = Math.sin(this.t * 8) * 0.18;
      ctx.fillStyle = "#3d5d79";
      ctx.beginPath();
      ctx.moveTo(-len * 0.52, 0);
      ctx.lineTo(-len * 0.82, -len * 0.28 + tailWag * len);
      ctx.quadraticCurveTo(-len * 0.7, 0, -len * 0.82, len * 0.26 + tailWag * len);
      ctx.closePath();
      ctx.fill();

      /* body */
      const body = ctx.createLinearGradient(0, -len * 0.42, 0, len * 0.4);
      body.addColorStop(0, "#5c7f9e");
      body.addColorStop(0.55, "#3d5d79");
      body.addColorStop(1, "#d4e8ee");
      ctx.fillStyle = body;
      ctx.beginPath();
      ctx.moveTo(len * 0.62, -len * 0.03);
      ctx.quadraticCurveTo(len * 0.32, -len * 0.34, -len * 0.18, -len * 0.28);
      ctx.quadraticCurveTo(-len * 0.6, -len * 0.2, -len * 0.58, 0);
      ctx.quadraticCurveTo(-len * 0.6, len * 0.2, -len * 0.2, len * 0.28);
      ctx.quadraticCurveTo(len * 0.28, len * 0.34, len * 0.62, len * 0.02);
      ctx.closePath();
      ctx.fill();

      /* belly highlight */
      ctx.fillStyle = "rgba(225,245,250,0.4)";
      ctx.beginPath();
      ctx.ellipse(len * 0.04, len * 0.15, len * 0.46, len * 0.12, 0.02, 0, KP.TAU);
      ctx.fill();

      /* dorsal fin */
      ctx.fillStyle = "#35536d";
      ctx.beginPath();
      ctx.moveTo(-len * 0.08, -len * 0.25);
      ctx.quadraticCurveTo(-len * 0.02, -len * 0.58, len * 0.14, -len * 0.28);
      ctx.closePath();
      ctx.fill();
      /* pectoral fin */
      ctx.beginPath();
      ctx.moveTo(len * 0.1, len * 0.12);
      ctx.quadraticCurveTo(len * 0.22, len * 0.5, len * 0.34, len * 0.13);
      ctx.closePath();
      ctx.fill();

      /* head details */
      KP.circle(ctx, len * 0.36, -len * 0.13, len * 0.025, "#12212c");
      KP.circle(ctx, len * 0.36, -len * 0.13, len * 0.012, "rgba(255,255,255,0.8)");
      /* gills */
      ctx.strokeStyle = "rgba(25,50,65,0.5)";
      ctx.lineWidth = Math.max(1, len * 0.012);
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.arc(len * (0.05 + i * 0.045), -len * 0.06, len * 0.09, -0.6, 0.6);
        ctx.stroke();
      }
      /* mouth + teeth */
      const open = eatPhase ? 0.16 : 0.04;
      ctx.fillStyle = "#2a1520";
      ctx.beginPath();
      ctx.moveTo(len * 0.62, len * 0.06);
      ctx.quadraticCurveTo(len * 0.44, len * (0.04 + open), len * 0.28, len * 0.05);
      ctx.quadraticCurveTo(len * 0.43, len * 0.16, len * 0.62, len * 0.06);
      ctx.fill();
      ctx.fillStyle = "#f7fbff";
      for (let i = 0; i < 4; i++) {
        const tx = len * (0.33 + i * 0.065);
        ctx.beginPath();
        ctx.moveTo(tx, len * 0.065);
        ctx.lineTo(tx + len * 0.018, len * (0.055 + open * 0.3));
        ctx.lineTo(tx + len * 0.036, len * 0.065);
        ctx.fill();
      }
      /* grin */
      ctx.strokeStyle = "rgba(20,40,55,0.5)";
      ctx.lineWidth = Math.max(1, len * 0.01);
      ctx.beginPath();
      ctx.arc(len * 0.5, len * 0.02, len * 0.2, 0.3, 1.2);
      ctx.stroke();
      ctx.restore();
    }
  }

  KP.registerTheme({
    id: "ocean",
    name: "Ozean",
    tagline: "Ein Hai kommt, wenn es zu laut wird.",
    itemNoun: "Fische",
    itemNounSingular: "Fisch",
    nextLabel: "Nächster Fisch",
    items: 9,
    minItems: 3,
    maxItems: 30,
    badge: "Neu",
    badgeClass: "new",
    accent: "#66ccff",
    create: (canvas) => new OceanScene(canvas, KP.themeById("ocean")),
  });
})();
