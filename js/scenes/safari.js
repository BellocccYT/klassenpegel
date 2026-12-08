/* =========================================================
   Theme: Safari – shy animals at golden hour
   ========================================================= */
(function () {
  "use strict";

  const KP = window.KP;

  class SafariScene extends KP.BaseScene {
    constructor(canvas, theme) {
      super(canvas, theme);
      this.dust = [];
      this.animals = [];
      this.grass = [];
    }

    onResize() {
      const W = this.w;
      const H = this.h;
      const rand = KP.seeded(Math.floor(W * 6.9 + H * 21.7));
      this.horizon = H * 0.685;
      this.groundLine = H * 0.775;

      this.animals = [];
      const baseSizes = [0.115, 0.14, 0.105, 0.1, 0.115, 0.105, 0.08, 0.13, 0.062];
      const count = this.itemCount;
      for (let i = 0; i < count; i++) {
        const x = count === 1 ? 0.55 : 0.15 + (i / (count - 1)) * 0.8;
        this.animals.push({
          x,
          size: baseSizes[i % baseSizes.length] * (count > 10 ? 0.92 : 1),
          type: i % 9,
          phase: i * 1.37,
        });
      }

      this.dust = [];
      for (let i = 0; i < 80; i++) {
        this.dust.push({
          x: rand() * W,
          y: H * (0.66 + rand() * 0.34),
          r: 0.6 + rand() * 2.6,
          speed: 8 + rand() * 28,
          phase: rand() * KP.TAU,
          alpha: 0.08 + rand() * 0.2,
        });
      }

      this.grass = [];
      for (let i = 0; i < 90; i++) {
        this.grass.push({
          x: rand() * W,
          y: H * (0.8 + rand() * 0.19),
          h: H * (0.012 + rand() * 0.04),
          phase: rand() * KP.TAU,
          lean: (rand() - 0.5) * 6,
          color: rand() > 0.5 ? "rgba(42,23,38,0.85)" : "rgba(60,32,44,0.8)",
        });
      }

      this.birds = [];
      for (let i = 0; i < 5; i++) {
        this.birds.push({ x: rand() * W, y: H * (0.14 + rand() * 0.18), size: 4 + rand() * 6, speed: 5 + rand() * 8, phase: rand() * KP.TAU });
      }
    }

    update(dt, state) {
      const fear = state.quiet ? 0 : KP.clamp(state.loudness * 1.4);
      for (const d of this.dust) {
        d.x -= (d.speed * (1 + fear * 3)) * dt;
        d.y += Math.sin(this.t * 1.2 + d.phase) * 12 * dt - fear * 8 * dt;
        if (d.x < -10) {
          d.x = this.w + 10;
          d.y = this.h * (0.66 + Math.random() * 0.34);
        }
        if (d.y < this.h * 0.6) d.y = this.h * 0.9;
      }
      for (const b of this.birds) {
        b.x += b.speed * dt * (state.quiet ? 1 : 0.3);
        if (b.x > this.w + 30) b.x = -30;
      }
    }

    onItemUnlock(i) {
      const a = this.animals && this.animals[i];
      if (!a) return;
      this.sparkle(a.x * this.w, this.groundLine - this.h * 0.04, "#ffcf8a", 16);
    }

    draw(state) {
      const ctx = this.ctx;
      const W = this.w;
      const H = this.h;
      const progress = KP.clamp(state.progress);
      const fear = state.quiet ? 0 : KP.clamp(state.loudness * 1.4);
      const sunX = W * 0.66;
      const sunY = H * 0.55;

      /* sky */
      const sky = ctx.createLinearGradient(0, 0, 0, this.horizon);
      sky.addColorStop(0, "#241a45");
      sky.addColorStop(0.32, "#5b2a63");
      sky.addColorStop(0.58, "#b3456b");
      sky.addColorStop(0.8, "#ef8a4f");
      sky.addColorStop(1, "#ffcf87");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      /* stars in upper sky */
      for (let i = 0; i < 34; i++) {
        const sx = KP.hash(i + 2) * W;
        const sy = KP.hash(i + 9) * H * 0.25;
        const tw = 0.2 + 0.5 * (0.5 + 0.5 * Math.sin(this.t * 0.8 + i));
        KP.circle(ctx, sx, sy, 0.7 + KP.hash(i) * 1.1, "rgba(255,240,230," + tw * (1 - fear * 0.5) + ")");
      }

      /* sun */
      const sunAlpha = 0.5 * (1 - fear * 0.5);
      KP.glow(ctx, sunX, sunY, H * 0.36, "#ffb36b", sunAlpha);
      const sunG = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, H * 0.09);
      sunG.addColorStop(0, "rgba(255,247,214," + (0.95 - fear * 0.4) + ")");
      sunG.addColorStop(0.6, "rgba(255,205,130," + (0.9 - fear * 0.35) + ")");
      sunG.addColorStop(1, "rgba(255,160,90,0)");
      ctx.fillStyle = sunG;
      ctx.beginPath();
      ctx.arc(sunX, sunY, H * 0.085, 0, KP.TAU);
      ctx.fill();

      /* cloud bands */
      ctx.save();
      for (let i = 0; i < 4; i++) {
        const cy = H * (0.19 + i * 0.07);
        const cw = W * (0.28 + i * 0.09);
        const cx = ((this.t * (3 + i) + i * 260) % (W + cw * 2)) - cw;
        const cg = ctx.createLinearGradient(0, cy, 0, cy + H * 0.02);
        cg.addColorStop(0, "rgba(255,180,150,0.14)");
        cg.addColorStop(1, "rgba(255,160,140,0)");
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.ellipse(cx, cy, cw * 0.5, H * 0.011, 0, 0, KP.TAU);
        ctx.fill();
      }
      ctx.restore();

      /* birds */
      ctx.save();
      ctx.strokeStyle = "rgba(38,20,40,0.55)";
      ctx.lineWidth = 1.5;
      for (const b of this.birds) {
        const flap = 0.35 + 0.65 * Math.abs(Math.sin(this.t * 2.2 + b.phase));
        const y = b.y + Math.sin(this.t * 0.4 + b.phase) * 5;
        ctx.beginPath();
        ctx.moveTo(b.x - b.size, y);
        ctx.quadraticCurveTo(b.x - b.size * 0.4, y - b.size * 0.7 * flap, b.x, y);
        ctx.quadraticCurveTo(b.x + b.size * 0.4, y - b.size * 0.7 * flap, b.x + b.size, y);
        ctx.stroke();
      }
      ctx.restore();

      /* distant mountains */
      ctx.fillStyle = "rgba(70,35,72,0.72)";
      ctx.beginPath();
      ctx.moveTo(0, this.horizon);
      ctx.lineTo(W * 0.12, this.horizon - H * 0.06);
      ctx.lineTo(W * 0.24, this.horizon - H * 0.02);
      ctx.lineTo(W * 0.37, this.horizon - H * 0.09);
      ctx.lineTo(W * 0.5, this.horizon - H * 0.025);
      ctx.lineTo(W * 0.63, this.horizon - H * 0.07);
      ctx.lineTo(W * 0.78, this.horizon - H * 0.02);
      ctx.lineTo(W * 0.9, this.horizon - H * 0.065);
      ctx.lineTo(W, this.horizon - H * 0.03);
      ctx.lineTo(W, H);
      ctx.lineTo(0, H);
      ctx.closePath();
      ctx.fill();

      /* ground */
      const ground = ctx.createLinearGradient(0, this.horizon, 0, H);
      ground.addColorStop(0, "#4a233e");
      ground.addColorStop(0.25, "#341a30");
      ground.addColorStop(0.7, "#221225");
      ground.addColorStop(1, "#170c1c");
      ctx.fillStyle = ground;
      ctx.beginPath();
      ctx.moveTo(0, this.horizon + H * 0.01);
      ctx.bezierCurveTo(W * 0.25, this.horizon - H * 0.015, W * 0.55, this.horizon + H * 0.025, W, this.horizon);
      ctx.lineTo(W, H);
      ctx.lineTo(0, H);
      ctx.closePath();
      ctx.fill();

      /* warm ground glow */
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      const gg = ctx.createLinearGradient(sunX, this.horizon, sunX, H);
      gg.addColorStop(0, "rgba(255,150,90,0.14)");
      gg.addColorStop(1, "rgba(255,120,70,0)");
      ctx.fillStyle = gg;
      ctx.fillRect(0, this.horizon, W, H - this.horizon);
      ctx.restore();

      /* acacia tree */
      this.drawAcacia(ctx, W * 0.115, this.horizon + H * 0.015, H * 0.27, fear);

      /* second tree far right */
      this.drawAcacia(ctx, W * 0.865, this.horizon + H * 0.005, H * 0.13, fear);

      /* animals */
      for (let i = 0; i < this.animals.length; i++) {
        const a = this.item(i);
        if (a <= 0.003) continue;
        const animal = this.animals[i];
        const anim = KP.easeOutCubic(KP.clamp(a));
        const walk = Math.sin(this.t * 3.4 + animal.phase) * 0.5;
        const x = W * animal.x + (1 - anim) * -W * 0.32;
        const y = this.groundLine + (i % 3) * H * 0.006 + (1 - anim) * H * 0.01;
        const size = H * animal.size * (0.6 + 0.4 * anim);
        const alpha = KP.clamp(a * 1.8) * (1 - fear * 0.55);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(x + (fear ? Math.sin(this.t * 18 + i) * 2 * fear : 0), y + walk * size * 0.012 + fear * size * 0.05);
        if (i === 8) {
          /* meerkat looks around */
          ctx.rotate(Math.sin(this.t * 0.8 + animal.phase) * 0.05);
        }
        const g = ctx.createLinearGradient(0, -size * 1.25, 0, 0);
        g.addColorStop(0, "#3b2033");
        g.addColorStop(0.5, "#2a1628");
        g.addColorStop(1, "#170c1b");
        this.drawAnimal(ctx, animal.type, size, g, walk);
        ctx.restore();
      }

      /* dust storm */
      const dustAlpha = 0.1 + fear * 0.6;
      ctx.save();
      for (const d of this.dust) {
        const a = d.alpha * dustAlpha;
        KP.circle(ctx, d.x, d.y, d.r, "rgba(255,190,140," + a + ")");
      }
      if (fear > 0.05) {
        const dustG = ctx.createLinearGradient(0, this.horizon, 0, H);
        dustG.addColorStop(0, "rgba(220,140,90," + 0.16 * fear + ")");
        dustG.addColorStop(1, "rgba(180,100,70," + 0.06 * fear + ")");
        ctx.fillStyle = dustG;
        ctx.fillRect(0, this.horizon, W, H - this.horizon);
      }
      ctx.restore();

      /* foreground grass */
      for (const g of this.grass) {
        const sway = Math.sin(this.t * 1.1 + g.phase) * 3 + fear * 7;
        ctx.strokeStyle = g.color;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(g.x, g.y);
        ctx.quadraticCurveTo(g.x + g.lean + sway * 0.4, g.y - g.h * 0.6, g.x + g.lean + sway, g.y - g.h);
        ctx.stroke();
      }

      /* close grass silhouette */
      ctx.fillStyle = "rgba(11,6,15,0.9)";
      ctx.beginPath();
      ctx.moveTo(0, H);
      ctx.lineTo(0, H * 0.92);
      for (let i = 0; i <= 30; i++) {
        const x = (i / 30) * W;
        const h = H * (0.02 + KP.hash(i) * 0.05) * (i % 2 ? 1 : 0.6);
        ctx.lineTo(x, H * 0.94 - h);
        ctx.lineTo(x + W / 60, H * 0.95);
      }
      ctx.lineTo(W, H);
      ctx.closePath();
      ctx.fill();

      /* top/bottom tint */
      if (fear > 0.02) {
        ctx.fillStyle = "rgba(90,30,20," + 0.07 * fear + ")";
        ctx.fillRect(0, 0, W, H);
      }
      const vig = ctx.createLinearGradient(0, 0, 0, H);
      vig.addColorStop(0, "rgba(12,5,20,0.28)");
      vig.addColorStop(0.4, "rgba(12,5,20,0)");
      vig.addColorStop(1, "rgba(9,4,14,0.3)");
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, W, H);
    }

    drawAcacia(ctx, x, ground, height, fear) {
      ctx.save();
      ctx.strokeStyle = "#1c0d22";
      ctx.fillStyle = "#1c0d22";
      ctx.lineCap = "round";
      const sway = Math.sin(this.t * 0.6) * 1.5 + fear * Math.sin(this.t * 20) * 2;
      /* trunk */
      ctx.lineWidth = Math.max(3, height * 0.055);
      ctx.beginPath();
      ctx.moveTo(x, ground);
      ctx.quadraticCurveTo(x - height * 0.03, ground - height * 0.45, x + sway, ground - height * 0.72);
      ctx.stroke();
      /* branches */
      ctx.lineWidth = Math.max(2, height * 0.032);
      const branches = [
        [x + sway, ground - height * 0.7, x - height * 0.34, ground - height * 0.96],
        [x + sway, ground - height * 0.7, x + height * 0.36, ground - height * 0.98],
        [x + sway, ground - height * 0.76, x - height * 0.1, ground - height * 1.12],
        [x + sway, ground - height * 0.74, x + height * 0.15, ground - height * 1.08],
      ];
      for (const b of branches) {
        ctx.beginPath();
        ctx.moveTo(b[0], b[1]);
        ctx.quadraticCurveTo((b[0] + b[2]) / 2, b[1] - height * 0.1, b[2], b[3]);
        ctx.stroke();
      }
      /* flat canopy */
      for (let i = 0; i < 7; i++) {
        const cx = x + sway + (i - 3) * height * 0.105;
        const cy = ground - height * (0.97 + (i % 2) * 0.05) - Math.abs(i - 3) * height * 0.012;
        const rw = height * (0.14 + (1 - Math.abs(i - 3) / 4) * 0.1);
        const rh = height * 0.06;
        ctx.beginPath();
        ctx.ellipse(cx, cy, rw, rh, 0, 0, KP.TAU);
        ctx.fill();
      }
      ctx.restore();
    }

    drawAnimal(ctx, type, S, fill, walk) {
      ctx.fillStyle = fill;
      switch (type) {
        case 0: this.drawElephant(ctx, S, walk); break;
        case 1: this.drawGiraffe(ctx, S, walk); break;
        case 2: this.drawZebra(ctx, S, walk); break;
        case 3: this.drawLion(ctx, S, walk); break;
        case 4: this.drawRhino(ctx, S, walk); break;
        case 5: this.drawBuffalo(ctx, S, walk); break;
        case 6: this.drawCheetah(ctx, S, walk); break;
        case 7: this.drawOstrich(ctx, S, walk); break;
        case 8: this.drawMeerkat(ctx, S, walk); break;
      }
    }

    legs(ctx, S, positions, top, swing, width) {
      for (let i = 0; i < positions.length; i++) {
        const x = positions[i];
        const off = Math.sin(this.t * 3.2 + i * 2) * swing * S;
        KP.fillRoundRect(ctx, x - width * S * 0.5 + off, top, width * S, -top, width * S * 0.45, ctx.fillStyle);
        KP.fillRoundRect(ctx, x - width * S * 0.58 + off, -S * 0.035, width * S * 1.16, S * 0.04, S * 0.015, ctx.fillStyle);
      }
    }

    drawElephant(ctx, S, walk) {
      this.legs(ctx, S, [-0.3, -0.12, 0.13, 0.3], -S * 0.38, walk * 0.012, 0.11);
      /* body */
      ctx.beginPath();
      ctx.ellipse(0, -S * 0.53, S * 0.42, S * 0.27, 0, 0, KP.TAU);
      ctx.fill();
      /* head */
      KP.circle(ctx, S * 0.42, -S * 0.55, S * 0.2, ctx.fillStyle);
      /* ears */
      ctx.beginPath();
      ctx.ellipse(S * 0.33, -S * 0.58, S * 0.17, S * 0.2, 0.2, 0, KP.TAU);
      ctx.fill();
      /* trunk */
      ctx.strokeStyle = ctx.fillStyle;
      ctx.lineWidth = S * 0.075;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(S * 0.55, -S * 0.5);
      ctx.quadraticCurveTo(S * 0.7, -S * 0.35, S * 0.6, -S * 0.13);
      ctx.quadraticCurveTo(S * 0.57, -S * 0.06, S * 0.62, -S * 0.04);
      ctx.stroke();
      /* tusk */
      ctx.strokeStyle = "rgba(255,225,195,0.55)";
      ctx.lineWidth = S * 0.018;
      ctx.beginPath();
      ctx.moveTo(S * 0.53, -S * 0.42);
      ctx.quadraticCurveTo(S * 0.6, -S * 0.33, S * 0.58, -S * 0.26);
      ctx.stroke();
      /* tail */
      ctx.strokeStyle = ctx.fillStyle;
      ctx.lineWidth = S * 0.025;
      ctx.beginPath();
      ctx.moveTo(-S * 0.42, -S * 0.52);
      ctx.quadraticCurveTo(-S * 0.52, -S * 0.4, -S * 0.48, -S * 0.28);
      ctx.stroke();
      /* eye */
      KP.circle(ctx, S * 0.46, -S * 0.6, S * 0.014, "rgba(255,220,180,0.5)");
    }

    drawGiraffe(ctx, S, walk) {
      this.legs(ctx, S, [-0.24, -0.1, 0.1, 0.23], -S * 0.42, walk * 0.016, 0.065);
      /* body */
      ctx.beginPath();
      ctx.ellipse(-S * 0.06, -S * 0.62, S * 0.29, S * 0.18, -0.12, 0, KP.TAU);
      ctx.fill();
      /* neck */
      ctx.strokeStyle = ctx.fillStyle;
      ctx.lineWidth = S * 0.14;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(S * 0.13, -S * 0.68);
      ctx.quadraticCurveTo(S * 0.3, -S * 0.95, S * 0.3, -S * 1.12);
      ctx.stroke();
      /* head */
      ctx.save();
      ctx.translate(S * 0.33, -S * 1.14);
      ctx.rotate(0.35);
      ctx.beginPath();
      ctx.ellipse(0, 0, S * 0.11, S * 0.055, 0, 0, KP.TAU);
      ctx.fill();
      ctx.restore();
      /* ossicones */
      ctx.lineWidth = S * 0.018;
      ctx.beginPath();
      ctx.moveTo(S * 0.29, -S * 1.18);
      ctx.lineTo(S * 0.27, -S * 1.26);
      ctx.moveTo(S * 0.34, -S * 1.18);
      ctx.lineTo(S * 0.33, -S * 1.26);
      ctx.stroke();
      /* spots */
      ctx.fillStyle = "rgba(255,190,130,0.18)";
      for (let i = 0; i < 5; i++) {
        KP.circle(ctx, -S * 0.18 + i * S * 0.08, -S * 0.64 + (i % 2) * S * 0.04, S * 0.025, "rgba(255,190,130,0.18)");
      }
      /* tail */
      ctx.strokeStyle = ctx.fillStyle;
      ctx.lineWidth = S * 0.018;
      ctx.beginPath();
      ctx.moveTo(-S * 0.33, -S * 0.66);
      ctx.quadraticCurveTo(-S * 0.42, -S * 0.5, -S * 0.4, -S * 0.36);
      ctx.stroke();
      /* eye */
      KP.circle(ctx, S * 0.37, -S * 1.15, S * 0.011, "rgba(255,220,180,0.5)");
    }

    drawZebra(ctx, S, walk) {
      this.legs(ctx, S, [-0.22, -0.09, 0.1, 0.22], -S * 0.38, walk * 0.014, 0.06);
      /* body */
      ctx.beginPath();
      ctx.ellipse(0, -S * 0.56, S * 0.3, S * 0.18, -0.06, 0, KP.TAU);
      ctx.fill();
      /* neck */
      ctx.strokeStyle = ctx.fillStyle;
      ctx.lineWidth = S * 0.13;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(S * 0.18, -S * 0.62);
      ctx.quadraticCurveTo(S * 0.3, -S * 0.82, S * 0.33, -S * 0.9);
      ctx.stroke();
      /* head */
      ctx.save();
      ctx.translate(S * 0.39, -S * 0.92);
      ctx.rotate(0.4);
      ctx.beginPath();
      ctx.ellipse(0, 0, S * 0.1, S * 0.05, 0, 0, KP.TAU);
      ctx.fill();
      ctx.restore();
      /* mane */
      ctx.strokeStyle = ctx.fillStyle;
      ctx.lineWidth = S * 0.025;
      for (let i = 0; i < 5; i++) {
        ctx.beginPath();
        ctx.moveTo(S * 0.21 + i * S * 0.025, -S * 0.68 - i * S * 0.045);
        ctx.lineTo(S * 0.19 + i * S * 0.025, -S * 0.74 - i * S * 0.045);
        ctx.stroke();
      }
      /* stripes */
      ctx.strokeStyle = "rgba(255,220,190,0.24)";
      ctx.lineWidth = S * 0.018;
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(-S * 0.18 + i * S * 0.1, -S * 0.71);
        ctx.quadraticCurveTo(-S * 0.15 + i * S * 0.1, -S * 0.56, -S * 0.17 + i * S * 0.1, -S * 0.42);
        ctx.stroke();
      }
      /* tail */
      ctx.strokeStyle = ctx.fillStyle;
      ctx.lineWidth = S * 0.02;
      ctx.beginPath();
      ctx.moveTo(-S * 0.29, -S * 0.6);
      ctx.quadraticCurveTo(-S * 0.4, -S * 0.45, -S * 0.37, -S * 0.3);
      ctx.stroke();
    }

    drawLion(ctx, S, walk) {
      this.legs(ctx, S, [-0.2, -0.07, 0.09, 0.22], -S * 0.36, walk * 0.012, 0.07);
      /* body */
      ctx.beginPath();
      ctx.ellipse(-S * 0.02, -S * 0.54, S * 0.3, S * 0.18, 0, 0, KP.TAU);
      ctx.fill();
      /* mane */
      KP.circle(ctx, S * 0.31, -S * 0.6, S * 0.22, ctx.fillStyle);
      /* head */
      KP.circle(ctx, S * 0.35, -S * 0.62, S * 0.14, ctx.fillStyle);
      /* tail */
      ctx.strokeStyle = ctx.fillStyle;
      ctx.lineWidth = S * 0.028;
      ctx.beginPath();
      ctx.moveTo(-S * 0.31, -S * 0.58);
      ctx.bezierCurveTo(-S * 0.48, -S * 0.55, -S * 0.46, -S * 0.38, -S * 0.38, -S * 0.33);
      ctx.stroke();
      KP.circle(ctx, -S * 0.37, -S * 0.32, S * 0.035, ctx.fillStyle);
      /* ears */
      KP.circle(ctx, S * 0.26, -S * 0.76, S * 0.045, ctx.fillStyle);
      KP.circle(ctx, S * 0.45, -S * 0.76, S * 0.045, ctx.fillStyle);
      /* muzzle */
      ctx.fillStyle = "rgba(255,190,130,0.22)";
      KP.circle(ctx, S * 0.4, -S * 0.58, S * 0.06, "rgba(255,190,130,0.18)");
      /* eye */
      KP.circle(ctx, S * 0.39, -S * 0.65, S * 0.012, "rgba(255,220,170,0.55)");
    }

    drawRhino(ctx, S, walk) {
      this.legs(ctx, S, [-0.27, -0.11, 0.12, 0.28], -S * 0.34, walk * 0.012, 0.1);
      /* body */
      ctx.beginPath();
      ctx.ellipse(0, -S * 0.5, S * 0.4, S * 0.24, 0, 0, KP.TAU);
      ctx.fill();
      /* head */
      ctx.beginPath();
      ctx.ellipse(S * 0.45, -S * 0.48, S * 0.22, S * 0.16, -0.1, 0, KP.TAU);
      ctx.fill();
      /* horn */
      ctx.beginPath();
      ctx.moveTo(S * 0.6, -S * 0.56);
      ctx.quadraticCurveTo(S * 0.66, -S * 0.7, S * 0.62, -S * 0.72);
      ctx.quadraticCurveTo(S * 0.59, -S * 0.62, S * 0.55, -S * 0.58);
      ctx.closePath();
      ctx.fill();
      /* ear */
      ctx.beginPath();
      ctx.ellipse(S * 0.4, -S * 0.64, S * 0.04, S * 0.06, 0.3, 0, KP.TAU);
      ctx.fill();
      /* tail */
      ctx.strokeStyle = ctx.fillStyle;
      ctx.lineWidth = S * 0.022;
      ctx.beginPath();
      ctx.moveTo(-S * 0.4, -S * 0.52);
      ctx.quadraticCurveTo(-S * 0.5, -S * 0.42, -S * 0.47, -S * 0.32);
      ctx.stroke();
      /* eye */
      KP.circle(ctx, S * 0.52, -S * 0.5, S * 0.012, "rgba(255,220,170,0.5)");
    }

    drawBuffalo(ctx, S, walk) {
      this.legs(ctx, S, [-0.26, -0.1, 0.1, 0.25], -S * 0.33, walk * 0.012, 0.095);
      /* body with hump */
      ctx.beginPath();
      ctx.moveTo(-S * 0.4, -S * 0.42);
      ctx.bezierCurveTo(-S * 0.4, -S * 0.72, -S * 0.05, -S * 0.82, S * 0.12, -S * 0.72);
      ctx.bezierCurveTo(S * 0.32, -S * 0.66, S * 0.38, -S * 0.48, S * 0.34, -S * 0.32);
      ctx.lineTo(-S * 0.36, -S * 0.32);
      ctx.closePath();
      ctx.fill();
      /* head */
      ctx.beginPath();
      ctx.ellipse(S * 0.45, -S * 0.5, S * 0.18, S * 0.14, -0.1, 0, KP.TAU);
      ctx.fill();
      /* horns */
      ctx.strokeStyle = ctx.fillStyle;
      ctx.lineWidth = S * 0.045;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(S * 0.38, -S * 0.6);
      ctx.quadraticCurveTo(S * 0.3, -S * 0.75, S * 0.42, -S * 0.74);
      ctx.moveTo(S * 0.5, -S * 0.6);
      ctx.quadraticCurveTo(S * 0.58, -S * 0.75, S * 0.48, -S * 0.74);
      ctx.stroke();
      /* tail */
      ctx.lineWidth = S * 0.02;
      ctx.beginPath();
      ctx.moveTo(-S * 0.39, -S * 0.55);
      ctx.quadraticCurveTo(-S * 0.48, -S * 0.42, -S * 0.45, -S * 0.3);
      ctx.stroke();
    }

    drawCheetah(ctx, S, walk) {
      this.legs(ctx, S, [-0.22, -0.08, 0.08, 0.2], -S * 0.34, walk * 0.018, 0.055);
      /* body */
      ctx.beginPath();
      ctx.ellipse(0, -S * 0.48, S * 0.28, S * 0.14, -0.06, 0, KP.TAU);
      ctx.fill();
      /* neck + head */
      ctx.strokeStyle = ctx.fillStyle;
      ctx.lineWidth = S * 0.1;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(S * 0.2, -S * 0.5);
      ctx.quadraticCurveTo(S * 0.3, -S * 0.64, S * 0.32, -S * 0.7);
      ctx.stroke();
      KP.circle(ctx, S * 0.37, -S * 0.72, S * 0.09, ctx.fillStyle);
      /* ears */
      KP.circle(ctx, S * 0.31, -S * 0.79, S * 0.028, ctx.fillStyle);
      KP.circle(ctx, S * 0.42, -S * 0.79, S * 0.028, ctx.fillStyle);
      /* long tail */
      ctx.lineWidth = S * 0.032;
      ctx.beginPath();
      ctx.moveTo(-S * 0.28, -S * 0.5);
      ctx.bezierCurveTo(-S * 0.5, -S * 0.6, -S * 0.56, -S * 0.3, -S * 0.46, -S * 0.18);
      ctx.stroke();
      /* eye */
      KP.circle(ctx, S * 0.4, -S * 0.74, S * 0.012, "rgba(255,220,170,0.5)");
    }

    drawOstrich(ctx, S, walk) {
      /* legs */
      ctx.strokeStyle = ctx.fillStyle;
      ctx.lineWidth = S * 0.035;
      ctx.lineCap = "round";
      for (let i = 0; i < 2; i++) {
        const off = Math.sin(this.t * 4 + i * Math.PI) * S * 0.03;
        ctx.beginPath();
        ctx.moveTo(-S * 0.04 + i * S * 0.1, -S * 0.34);
        ctx.lineTo(-S * 0.04 + i * S * 0.1 + off, -S * 0.02);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-S * 0.04 + i * S * 0.1 + off, 0);
        ctx.lineTo(-S * 0.01 + i * S * 0.1 + off, 0);
        ctx.stroke();
      }
      /* body */
      ctx.beginPath();
      ctx.ellipse(0, -S * 0.47, S * 0.24, S * 0.19, -0.15, 0, KP.TAU);
      ctx.fill();
      /* tail feathers */
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.ellipse(-S * 0.2, -S * 0.53 + i * S * 0.05, S * 0.1, S * 0.03, -0.4, 0, KP.TAU);
        ctx.fill();
      }
      /* neck */
      ctx.strokeStyle = ctx.fillStyle;
      ctx.lineWidth = S * 0.055;
      ctx.beginPath();
      ctx.moveTo(S * 0.16, -S * 0.55);
      ctx.bezierCurveTo(S * 0.3, -S * 0.72, S * 0.2, -S * 0.9, S * 0.26, -S * 1.02);
      ctx.stroke();
      /* head */
      KP.circle(ctx, S * 0.28, -S * 1.06, S * 0.075, ctx.fillStyle);
      /* beak */
      ctx.beginPath();
      ctx.moveTo(S * 0.34, -S * 1.07);
      ctx.lineTo(S * 0.43, -S * 1.04);
      ctx.lineTo(S * 0.34, -S * 1.02);
      ctx.closePath();
      ctx.fill();
      /* eye */
      KP.circle(ctx, S * 0.3, -S * 1.08, S * 0.012, "rgba(255,220,170,0.5)");
    }

    drawMeerkat(ctx, S, walk) {
      /* tail */
      ctx.strokeStyle = ctx.fillStyle;
      ctx.lineWidth = S * 0.05;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-S * 0.13, -S * 0.16);
      ctx.quadraticCurveTo(-S * 0.34, -S * 0.12, -S * 0.3, -S * 0.01);
      ctx.stroke();
      /* body */
      ctx.beginPath();
      ctx.ellipse(0, -S * 0.32, S * 0.15, S * 0.3, -0.06, 0, KP.TAU);
      ctx.fill();
      /* head */
      KP.circle(ctx, S * 0.05, -S * 0.68, S * 0.15, ctx.fillStyle);
      /* ears */
      KP.circle(ctx, -S * 0.05, -S * 0.81, S * 0.04, ctx.fillStyle);
      KP.circle(ctx, S * 0.16, -S * 0.81, S * 0.04, ctx.fillStyle);
      /* muzzle */
      ctx.fillStyle = "rgba(255,190,130,0.2)";
      ctx.beginPath();
      ctx.ellipse(S * 0.12, -S * 0.65, S * 0.07, S * 0.055, 0, 0, KP.TAU);
      ctx.fill();
      /* arms */
      ctx.strokeStyle = ctx.fillStyle;
      ctx.lineWidth = S * 0.045;
      ctx.beginPath();
      ctx.moveTo(S * 0.08, -S * 0.36);
      ctx.lineTo(S * 0.16, -S * 0.22);
      ctx.moveTo(-S * 0.08, -S * 0.36);
      ctx.lineTo(-S * 0.05, -S * 0.22);
      ctx.stroke();
      /* eye */
      KP.circle(ctx, S * 0.11, -S * 0.7, S * 0.012, "rgba(255,220,170,0.6)");
    }
  }

  KP.registerTheme({
    id: "safari",
    name: "Safari",
    tagline: "Scheue Tiere kommen nur bei Ruhe.",
    itemNoun: "Tiere",
    itemNounSingular: "Tier",
    nextLabel: "Nächstes Tier",
    items: 9,
    minItems: 3,
    maxItems: 12,
    badge: "Tierfans",
    badgeClass: "",
    accent: "#ff9f6b",
    create: (canvas) => new SafariScene(canvas, KP.themeById("safari")),
  });
})();
