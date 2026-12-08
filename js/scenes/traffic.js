/* =========================================================
   Theme: Ampel – traffic light city
   ========================================================= */
(function () {
  "use strict";

  const KP = window.KP;
  const COLORS = ["#ff8a80", "#ffd166", "#7ef0c8", "#7cc8ff", "#b9a6ff", "#ff9fce", "#ffb26b", "#6fe3d8", "#f59bff"];

  class TrafficScene extends KP.BaseScene {
    constructor(canvas, theme) {
      super(canvas, theme);
      this.dashOffset = 0;
      this.ambientX = -200;
      this.ambientSpeed = 120;
      this.lampMix = { r: 0, a: 0, g: 1 };
      this.lightX = 0;
      this.lightY = 0;
      this.lightScale = 1;
      this.slots = [];
      this.buildings = [];
      this.stars = [];
      this.clouds = [];
      this.birds = [];
      this.carColors = COLORS;
    }

    onResize() {
      const W = this.w;
      const H = this.h;
      const rand = KP.seeded(Math.floor(W * 7.3 + H * 13.1));
      this.horizon = H * 0.605;
      this.roadTop = H * 0.685;
      this.roadBottom = H * 0.925;
      this.parkY = H * 0.835;
      this.lightX = W * 0.095;
      this.lightBase = H * 0.687;
      this.lightScale = KP.clamp(H / 900, 0.65, 1.18);
      this.lightTop = H * 0.32;

      this.buildings = [];
      let x = -W * 0.02;
      while (x < W * 1.03) {
        const bw = W * (0.038 + rand() * 0.075);
        const bh = H * (0.06 + rand() * 0.19);
        const windows = [];
        const cols = Math.max(2, Math.floor(bw / (W * 0.018)));
        const rows = Math.max(2, Math.floor(bh / (H * 0.028)));
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            if (rand() > 0.55) {
              windows.push({
                x: x + bw * 0.12 + (c * bw * 0.76) / cols,
                y: this.horizon - bh + bh * 0.1 + (r * bh * 0.74) / rows,
                w: Math.max(1.5, (bw * 0.76) / cols - 2.4),
                h: Math.max(1.6, (bh * 0.74) / rows - 3),
                warm: rand() > 0.28,
                flicker: 0.65 + rand() * 0.35,
              });
            }
          }
        }
        this.buildings.push({
          x,
          w: bw,
          h: bh,
          color: rand() > 0.5 ? "#171d3a" : "#1b2242",
          accent: rand() > 0.8,
          windows,
        });
        x += bw + W * 0.006;
      }

      this.slots = [];
      const slotStart = W * 0.225;
      const slotEnd = W * 0.975;
      const slotW = (slotEnd - slotStart) / this.itemCount;
      for (let i = 0; i < this.itemCount; i++) {
        this.slots.push({
          x: slotStart + slotW * (i + 0.5),
          y: this.parkY,
          w: slotW,
        });
      }

      this.stars = [];
      for (let i = 0; i < 46; i++) {
        this.stars.push({
          x: rand() * W,
          y: rand() * H * 0.34,
          r: 0.6 + rand() * 1.4,
          phase: rand() * KP.TAU,
        });
      }

      this.clouds = [];
      for (let i = 0; i < 4; i++) {
        this.clouds.push({
          x: rand() * W,
          y: H * (0.12 + rand() * 0.2),
          w: W * (0.14 + rand() * 0.2),
          h: H * (0.018 + rand() * 0.03),
          speed: 2 + rand() * 5,
          alpha: 0.04 + rand() * 0.05,
        });
      }

      this.birds = [];
      for (let i = 0; i < 3; i++) {
        this.birds.push({ offset: rand() * W, y: H * (0.14 + rand() * 0.12), speed: 4 + rand() * 5, size: 5 + rand() * 5 });
      }

      this.ambientX = -W * 0.15;
    }

    update(dt, state) {
      const speed = state.quiet ? 1 : 0.08;
      this.dashOffset += dt * this.w * 0.018 * speed;
      this.ambientSpeed += (state.quiet ? 130 : 10 - this.ambientSpeed) * Math.min(1, dt * 3);
      this.ambientX += this.ambientSpeed * dt * (this.w / 1400);
      if (this.ambientX > this.w + 160) this.ambientX = -160;
      for (const c of this.clouds) {
        c.x += c.speed * dt * (state.quiet ? 1 : 0.3);
        if (c.x - c.w > this.w) c.x = -c.w;
      }

      const redTarget = !state.quiet || state.loudness > 0.5 ? 1 : 0;
      const amberTarget = !redTarget && state.level > state.threshold - 0.075 ? 1 : 0;
      const greenTarget = !redTarget && !amberTarget ? 1 : 0;
      const k = Math.min(1, dt * 7);
      this.lampMix.r += (redTarget - this.lampMix.r) * k;
      this.lampMix.a += (amberTarget - this.lampMix.a) * k;
      this.lampMix.g += (greenTarget - this.lampMix.g) * k;
    }

    onItemUnlock(i) {
      const slot = this.slots[i];
      if (!slot) return;
      this.sparkle(slot.x, this.parkY - this.w * 0.028, this.carColors[i % this.carColors.length], 16);
    }

    draw(state) {
      const ctx = this.ctx;
      const W = this.w;
      const H = this.h;
      const horizon = this.horizon;

      /* sky */
      const sky = ctx.createLinearGradient(0, 0, 0, horizon * 1.08);
      sky.addColorStop(0, "#10162f");
      sky.addColorStop(0.38, "#28335f");
      sky.addColorStop(0.68, "#6d4b78");
      sky.addColorStop(0.88, "#d87968");
      sky.addColorStop(1, "#f6a35f");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, horizon + 2);

      /* stars */
      for (const s of this.stars) {
        const a = 0.2 + 0.55 * (0.5 + 0.5 * Math.sin(this.t * 1.2 + s.phase));
        KP.circle(ctx, s.x, s.y, s.r, "rgba(255,255,255," + a.toFixed(3) + ")");
      }

      /* sun */
      const sunX = W * 0.78;
      const sunY = horizon - H * 0.075;
      KP.glow(ctx, sunX, sunY, H * 0.24, "#ffb26b", 0.34);
      const sunG = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, H * 0.062);
      sunG.addColorStop(0, "rgba(255,244,214,0.98)");
      sunG.addColorStop(0.7, "rgba(255,205,133,0.95)");
      sunG.addColorStop(1, "rgba(255,170,105,0.9)");
      ctx.fillStyle = sunG;
      ctx.beginPath();
      ctx.arc(sunX, sunY, H * 0.055, 0, KP.TAU);
      ctx.fill();

      /* clouds */
      for (const c of this.clouds) {
        const g = ctx.createLinearGradient(c.x, c.y, c.x, c.y + c.h * 3.5);
        g.addColorStop(0, "rgba(255,220,210," + c.alpha + ")");
        g.addColorStop(1, "rgba(255,200,190,0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(c.x, c.y, c.w * 0.5, c.h, 0, 0, KP.TAU);
        ctx.ellipse(c.x + c.w * 0.22, c.y - c.h * 0.5, c.w * 0.3, c.h * 0.9, 0, 0, KP.TAU);
        ctx.ellipse(c.x - c.w * 0.24, c.y + c.h * 0.15, c.w * 0.32, c.h * 0.75, 0, 0, KP.TAU);
        ctx.fill();
      }

      /* birds */
      ctx.save();
      ctx.strokeStyle = "rgba(20,24,45,0.5)";
      ctx.lineWidth = 1.4;
      for (const b of this.birds) {
        const x = ((this.t * b.speed + b.offset) % (W + 140)) - 70;
        const y = b.y + Math.sin(this.t * 0.5 + b.offset) * 4;
        const flap = 0.4 + 0.6 * Math.abs(Math.sin(this.t * 2.4 + b.offset));
        ctx.beginPath();
        ctx.moveTo(x - b.size, y);
        ctx.quadraticCurveTo(x - b.size * 0.5, y - b.size * 0.55 * flap, x, y);
        ctx.quadraticCurveTo(x + b.size * 0.5, y - b.size * 0.55 * flap, x + b.size, y);
        ctx.stroke();
      }
      ctx.restore();

      /* skyline */
      for (const b of this.buildings) {
        ctx.fillStyle = b.color;
        ctx.fillRect(b.x, horizon - b.h, b.w, b.h);
        if (b.accent) {
          ctx.fillStyle = "rgba(255,180,120,0.16)";
          ctx.fillRect(b.x, horizon - b.h, b.w, 1.5);
        }
        for (const w of b.windows) {
          const flick = 0.55 + 0.45 * Math.sin(this.t * 0.4 + w.flicker * 9);
          ctx.fillStyle = w.warm ? "rgba(255,199,120," + (0.28 * w.flicker + 0.28 * flick) + ")" : "rgba(135,215,255," + (0.16 + 0.22 * flick) + ")";
          ctx.fillRect(w.x, w.y, w.w, w.h);
        }
      }

      /* horizon haze */
      const haze = ctx.createLinearGradient(0, horizon - H * 0.08, 0, horizon + H * 0.04);
      haze.addColorStop(0, "rgba(255,170,120,0)");
      haze.addColorStop(0.55, "rgba(255,170,120,0.16)");
      haze.addColorStop(1, "rgba(255,170,120,0)");
      ctx.fillStyle = haze;
      ctx.fillRect(0, horizon - H * 0.08, W, H * 0.12);

      /* sidewalk */
      const walk = ctx.createLinearGradient(0, horizon, 0, this.roadTop);
      walk.addColorStop(0, "#232848");
      walk.addColorStop(1, "#171c36");
      ctx.fillStyle = walk;
      ctx.fillRect(0, horizon, W, this.roadTop - horizon);
      ctx.fillStyle = "rgba(255,190,140,0.16)";
      ctx.fillRect(0, horizon, W, 1.5);

      /* road */
      const road = ctx.createLinearGradient(0, this.roadTop, 0, this.roadBottom);
      road.addColorStop(0, "#1e2237");
      road.addColorStop(0.5, "#171a2b");
      road.addColorStop(1, "#1d2136");
      ctx.fillStyle = road;
      ctx.fillRect(0, this.roadTop, W, this.roadBottom - this.roadTop);

      /* warm reflections */
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      const refl = ctx.createLinearGradient(sunX, this.roadTop, sunX - W * 0.12, this.roadBottom);
      refl.addColorStop(0, "rgba(255,160,100,0.12)");
      refl.addColorStop(1, "rgba(255,160,100,0)");
      ctx.fillStyle = refl;
      ctx.fillRect(0, this.roadTop, W, this.roadBottom - this.roadTop);
      ctx.restore();

      /* curb */
      ctx.fillStyle = "#2a3050";
      ctx.fillRect(0, this.roadTop - 3, W, 3);
      ctx.fillStyle = "rgba(255,255,255,0.06)";
      ctx.fillRect(0, this.roadTop - 3, W, 1);

      /* lane dashes */
      const dashW = W * 0.026;
      const gap = W * 0.024;
      const laneY = H * 0.735;
      ctx.fillStyle = "rgba(255,224,180,0.34)";
      for (let x = -((this.dashOffset % (dashW + gap)) + dashW + gap); x < W + dashW; x += dashW + gap) {
        KP.fillRoundRect(ctx, x, laneY, dashW, Math.max(2, H * 0.004), 2, "rgba(255,224,180,0.3)");
      }

      /* foreground road edge */
      const fg = ctx.createLinearGradient(0, this.roadBottom, 0, H);
      fg.addColorStop(0, "#141727");
      fg.addColorStop(1, "#0d1020");
      ctx.fillStyle = fg;
      ctx.fillRect(0, this.roadBottom, W, H - this.roadBottom);
      ctx.fillStyle = "rgba(255,255,255,0.05)";
      ctx.fillRect(0, this.roadBottom, W, 1);

      /* parking bays */
      const carW = Math.min(this.slots[0] ? this.slots[0].w * 0.8 : W * 0.06, W * 0.078, 108);
      const carH = carW * 0.52;
      for (let i = 0; i < this.slots.length; i++) {
        const s = this.slots[i];
        const a = this.item(i);
        const bayW = Math.min(s.w * 0.82, carW * 1.24);
        const bayH = carH * 1.55;
        const bx = s.x - bayW / 2;
        const by = this.parkY - bayH * 0.72;
        ctx.save();
        ctx.strokeStyle = a > 0.5 ? "rgba(99,230,190," + (0.14 + 0.12 * a) + ")" : "rgba(255,255,255,0.09)";
        ctx.lineWidth = 1.2;
        ctx.setLineDash(a > 0.5 ? [] : [4, 5]);
        KP.roundRectPath(ctx, bx, by, bayW, bayH, 6);
        ctx.stroke();
        if (a < 0.5) {
          KP.circle(ctx, s.x, by + bayH * 0.5, Math.max(2, carW * 0.025), "rgba(255,255,255,0.16)");
        }
        ctx.restore();
      }

      /* street lamps */
      this.drawStreetLamp(ctx, W * 0.175, H * 0.545, this.lightScale * 0.85);
      this.drawStreetLamp(ctx, W * 0.985, H * 0.52, this.lightScale * 0.9);

      /* ambient car */
      this.drawAmbientCar(ctx, state);

      /* parked cars */
      for (let i = 0; i < this.slots.length; i++) {
        const a = this.item(i);
        if (a <= 0.002) continue;
        const s = this.slots[i];
        const eased = KP.easeOutCubic(KP.clamp(a));
        const x = KP.lerp(-carW * 2.2, s.x, eased);
        const bob = a < 0.97 ? Math.sin(this.t * 16 + i) * 0.6 * (1 - a) : 0;
        this.drawCar(ctx, x, this.parkY + bob, carW, COLORS[i % COLORS.length], a);
      }

      /* traffic light */
      this.drawTrafficLight(ctx, state);

      /* bottom fog */
      const fog = ctx.createLinearGradient(0, H * 0.9, 0, H);
      fog.addColorStop(0, "rgba(8,11,24,0)");
      fog.addColorStop(1, "rgba(8,11,24,0.5)");
      ctx.fillStyle = fog;
      ctx.fillRect(0, H * 0.9, W, H * 0.1);
    }

    drawStreetLamp(ctx, x, y, scale) {
      ctx.save();
      const poleW = Math.max(2, 4 * scale);
      KP.fillRoundRect(ctx, x - poleW / 2, y, poleW, this.lightBase - y, poleW / 2, "#2b3150");
      KP.fillRoundRect(ctx, x - 12 * scale, y - 3 * scale, 24 * scale, 3 * scale, 1.5, "#343b5e");
      const headY = y - 6 * scale;
      KP.fillRoundRect(ctx, x - 10 * scale, headY, 20 * scale, 5 * scale, 2.5, "#3b4369");
      KP.circle(ctx, x, headY + 7 * scale, 4 * scale, "rgba(255,205,140,0.95)");
      KP.glow(ctx, x, headY + 7 * scale, 30 * scale, "#ffc88a", 0.4);
      ctx.restore();
    }

    drawTrafficLight(ctx, state) {
      const x = this.lightX;
      const scale = this.lightScale;
      const baseY = this.lightBase;
      const housingW = 44 * scale;
      const housingH = 118 * scale;
      const top = baseY - 176 * scale;
      const poleW = 7 * scale;

      KP.fillRoundRect(ctx, x - poleW / 2, top + housingH - 4, poleW, baseY - (top + housingH) + 4, poleW / 2, "#262c49");
      ctx.fillStyle = "rgba(255,255,255,0.08)";
      ctx.fillRect(x - poleW / 2, top + housingH, 2 * scale, baseY - top - housingH);

      KP.fillRoundRect(ctx, x - housingW / 2 - 4 * scale, top - 4 * scale, housingW + 8 * scale, housingH + 8 * scale, 13 * scale, "#111527");
      KP.fillRoundRect(ctx, x - housingW / 2, top, housingW, housingH, 10 * scale, "#232a44");
      KP.fillRoundRect(ctx, x - housingW / 2 + 1.5, top + 1.5, housingW - 3, housingH - 3, 9 * scale, "rgba(255,255,255,0.06)");

      const lamps = [
        { color: "#ff6b6b", glow: "#ff5c5c", value: this.lampMix.r, y: top + housingH * 0.19 },
        { color: "#ffd166", glow: "#ffc94d", value: this.lampMix.a, y: top + housingH * 0.5 },
        { color: "#63e6be", glow: "#4dffcf", value: this.lampMix.g, y: top + housingH * 0.81 },
      ];
      for (const lamp of lamps) {
        const r = housingW * 0.29;
        const bright = lamp.value;
        KP.circle(ctx, x, lamp.y, r, bright > 0.05 ? KP.rgba(lamp.color, 0.22 + 0.7 * bright) : "#171b2f");
        if (bright > 0.05) {
          KP.glow(ctx, x, lamp.y, r * 4.8, lamp.glow, 0.42 * bright);
          KP.circle(ctx, x, lamp.y, r * 0.5, "rgba(255,255,255," + 0.65 * bright + ")");
        }
        const sg = ctx.createLinearGradient(x, lamp.y - r, x, lamp.y + r);
        sg.addColorStop(0, "rgba(255,255,255,0.12)");
        sg.addColorStop(1, "rgba(0,0,0,0.18)");
        KP.circle(ctx, x, lamp.y, r, sg);
        ctx.strokeStyle = "rgba(0,0,0,0.25)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(x, lamp.y, r, 0, KP.TAU);
        ctx.stroke();
      }

      /* little visors */
      ctx.fillStyle = "#1b2138";
      for (const lamp of lamps) {
        const r = housingW * 0.34;
        ctx.beginPath();
        ctx.arc(x, lamp.y, r + 2 * scale, Math.PI * 1.12, Math.PI * 1.88);
        ctx.lineTo(x + r + 2 * scale, lamp.y - r * 0.1);
        ctx.lineTo(x - r - 2 * scale, lamp.y - r * 0.1);
        ctx.closePath();
        ctx.fill();
      }

      if (!state.quiet) {
        const pulse = 0.5 + 0.5 * Math.sin(this.t * 5);
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        KP.glow(ctx, x, top + housingH * 0.19, 110 * scale * (0.85 + pulse * 0.15), "#ff5c5c", 0.18);
        ctx.restore();
      }
    }

    drawAmbientCar(ctx, state) {
      const W = this.w;
      const carW = Math.min(W * 0.055, 90);
      const x = this.ambientX;
      const y = this.h * 0.748;
      this.drawCar(ctx, x, y, carW, "#5a6b9a", 1, 0.55, true);
    }

    drawCar(ctx, x, groundY, carW, color, alpha = 1, opacity = 1, ambient = false) {
      const H = this.h;
      const carH = carW * 0.5;
      ctx.save();
      ctx.globalAlpha = alpha * opacity;

      /* shadow */
      ctx.fillStyle = "rgba(0,0,0,0.28)";
      ctx.beginPath();
      ctx.ellipse(x, groundY + 1, carW * 0.52, carH * 0.09, 0, 0, KP.TAU);
      ctx.fill();

      /* wheels */
      const wheelR = carW * 0.092;
      const wheelY = groundY - wheelR;
      for (const wx of [x - carW * 0.27, x + carW * 0.27]) {
        KP.circle(ctx, wx, wheelY, wheelR, "#0f1220");
        KP.circle(ctx, wx, wheelY, wheelR * 0.52, "#4a5478");
        KP.circle(ctx, wx, wheelY, wheelR * 0.2, "#151a2d");
      }

      /* body */
      const bodyY = groundY - carH * 0.62;
      const bodyH = carH * 0.42;
      const bodyG = ctx.createLinearGradient(0, bodyY, 0, bodyY + bodyH);
      bodyG.addColorStop(0, color);
      bodyG.addColorStop(1, KP.mix(color, "#0b1020", 0.38));
      KP.fillRoundRect(ctx, x - carW * 0.5, bodyY, carW, bodyH, carH * 0.16, bodyG);
      ctx.strokeStyle = "rgba(255,255,255,0.22)";
      ctx.lineWidth = 1;
      KP.roundRectPath(ctx, x - carW * 0.5, bodyY, carW, bodyH, carH * 0.16);
      ctx.stroke();

      /* cabin */
      const cabW = carW * 0.48;
      const cabH = carH * 0.52;
      const cabX = x - cabW * 0.46;
      const cabY = bodyY - cabH + 1;
      const cabG = ctx.createLinearGradient(0, cabY, 0, cabY + cabH);
      cabG.addColorStop(0, KP.mix(color, "#ffffff", 0.18));
      cabG.addColorStop(1, KP.mix(color, "#0b1020", 0.22));
      KP.fillRoundRect(ctx, cabX, cabY, cabW, cabH, carH * 0.16, cabG);
      KP.fillRoundRect(ctx, cabX + cabW * 0.12, cabY + cabH * 0.17, cabW * 0.34, cabH * 0.58, 2.5, "rgba(160,220,255,0.55)");
      KP.fillRoundRect(ctx, cabX + cabW * 0.53, cabY + cabH * 0.17, cabW * 0.34, cabH * 0.58, 2.5, "rgba(160,220,255,0.44)");

      /* headlight & tail light */
      KP.circle(ctx, x + carW * 0.47, bodyY + bodyH * 0.34, Math.max(1.4, carW * 0.026), "rgba(255,240,180,0.95)");
      KP.circle(ctx, x - carW * 0.47, bodyY + bodyH * 0.36, Math.max(1.2, carW * 0.02), "rgba(255,120,120,0.9)");
      if (!ambient) {
        KP.glow(ctx, x + carW * 0.5, bodyY + bodyH * 0.34, carW * 0.16, "#ffe8a8", 0.25);
      }

      /* door line */
      ctx.strokeStyle = "rgba(0,0,0,0.18)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x - carW * 0.06, bodyY + bodyH * 0.16);
      ctx.lineTo(x - carW * 0.06, bodyY + bodyH * 0.9);
      ctx.stroke();

      ctx.restore();
    }
  }

  KP.registerTheme({
    id: "traffic",
    name: "Ampel",
    tagline: "Grüne Welle für eine ruhige Klasse.",
    itemNoun: "Autos",
    itemNounSingular: "Auto",
    nextLabel: "Nächstes Auto",
    items: 9,
    minItems: 3,
    maxItems: 18,
    badge: "Klassiker",
    badgeClass: "hot",
    accent: "#ffc65c",
    unit: "Autos",
    create: (canvas) => new TrafficScene(canvas, KP.themeById("traffic")),
  });
})();
