/* =========================================================
   Theme: Dschungel – a jungle that grows in the quiet
   ========================================================= */
(function () {
  "use strict";

  const KP = window.KP;

  class JungleScene extends KP.BaseScene {
    constructor(canvas, theme) {
      super(canvas, theme);
      this.groundY = 0.8;
      this.canopy = [];
      this.fireflies = [];
      this.leaves = [];
      this.clouds = [];
    }

    onResize() {
      const W = this.w;
      const H = this.h;
      const rand = KP.seeded(Math.floor(W * 9.7 + H * 5.3));
      this.treeX = W * 0.37;
      this.treeBase = H * 0.805;
      this.canopyCX = this.treeX;
      this.canopyCY = H * 0.385;
      this.canopyRX = W * 0.235;
      this.canopyRY = H * 0.175;

      this.canopy = [];
      for (let i = 0; i < 24; i++) {
        const a = rand() * KP.TAU;
        const d = Math.sqrt(rand());
        this.canopy.push({
          x: Math.cos(a) * this.canopyRX * d * 0.9,
          y: Math.sin(a) * this.canopyRY * d * 0.85,
          r: H * (0.038 + rand() * 0.045),
          sx: 1.1 + rand() * 0.35,
          sy: 0.68 + rand() * 0.22,
          rot: rand() * KP.TAU,
          color: ["#2f9e6e", "#39b37b", "#24885f", "#45c088", "#1f7a57"][i % 5],
          phase: rand() * KP.TAU,
        });
      }

      this.fireflies = [];
      const count = KP.prefersReducedMotion() ? 12 : 26;
      for (let i = 0; i < count; i++) {
        this.fireflies.push({
          x: rand() * W,
          y: H * (0.35 + rand() * 0.5),
          r: 1.2 + rand() * 2,
          phase: rand() * KP.TAU,
          speed: 0.25 + rand() * 0.5,
          amp: 8 + rand() * 26,
        });
      }

      this.leaves = [];
      for (let i = 0; i < 18; i++) {
        this.leaves.push({
          x: rand() * W,
          y: rand() * H * 0.8,
          r: 2 + rand() * 3.5,
          phase: rand() * KP.TAU,
          speed: 8 + rand() * 18,
          drift: 4 + rand() * 10,
          color: ["#4fbf83", "#83d99a", "#2f9e6e", "#c6e48a"][i % 4],
        });
      }

      this.clouds = [];
      for (let i = 0; i < 3; i++) {
        this.clouds.push({ x: rand() * W, y: H * (0.08 + rand() * 0.14), w: W * (0.15 + rand() * 0.14), h: H * (0.018 + rand() * 0.02), speed: 2 + rand() * 4 });
      }

      this.animalPositions = [];
      const baseAnimals = [
        { x: 0.255, y: 0.468, size: 0.12, species: 0 }, // parrot
        { x: 0.548, y: 0.402, size: 0.125, species: 1 }, // monkey
        { x: 0.715, y: 0.325, size: 0.068, species: 2 }, // butterfly
        { x: 0.495, y: 0.523, size: 0.11, species: 3 }, // toucan
        { x: 0.195, y: 0.818, size: 0.078, species: 4 }, // frog
        { x: 0.335, y: 0.655, size: 0.09, species: 5 }, // snake
        { x: 0.6, y: 0.475, size: 0.12, species: 6 }, // sloth
        { x: 0.705, y: 0.858, size: 0.07, species: 7 }, // turtle
        { x: 0.865, y: 0.828, size: 0.12, species: 8 }, // tiger
      ];
      const extraAnimals = [
        { x: 0.82, y: 0.255, size: 0.062, species: 2 },
        { x: 0.115, y: 0.845, size: 0.07, species: 4 },
        { x: 0.935, y: 0.858, size: 0.065, species: 7 },
      ];
      const pool = baseAnimals.concat(extraAnimals);
      for (let i = 0; i < this.itemCount; i++) {
        const tpl = pool[i % pool.length];
        const row = Math.floor(i / pool.length);
        this.animalPositions.push({
          x: W * (tpl.x + (row ? (row % 2 ? 0.045 : -0.045) : 0)),
          y: H * (tpl.y + row * 0.025),
          size: H * tpl.size * (row ? 0.92 : 1),
          species: tpl.species,
        });
      }
    }

    update(dt, state) {
      const fear = state.quiet ? 0 : KP.clamp(state.loudness * 1.4);
      for (const f of this.fireflies) {
        f.x += Math.cos(this.t * f.speed + f.phase) * f.amp * dt;
        f.y += Math.sin(this.t * f.speed * 1.3 + f.phase) * f.amp * 0.6 * dt;
        if (f.x < -20) f.x = this.w + 20;
        if (f.x > this.w + 20) f.x = -20;
      }
      for (const l of this.leaves) {
        l.x += Math.sin(this.t + l.phase) * l.drift * dt;
        l.y -= (l.speed + fear * 70) * dt;
        if (l.y < -10) {
          l.y = this.h + 10;
          l.x = Math.random() * this.w;
        }
        if (l.x < -10) l.x = this.w + 10;
        if (l.x > this.w + 10) l.x = -10;
      }
      for (const c of this.clouds) {
        c.x += c.speed * dt;
        if (c.x - c.w > this.w) c.x = -c.w;
      }
    }

    onItemUnlock(i) {
      const p = this.animalPositions && this.animalPositions[i];
      if (!p) return;
      this.sparkle(p.x, p.y, ["#ff9f6b", "#ffe07a", "#8af0c8", "#ff9fce"][i % 4], 16);
    }

    draw(state) {
      const ctx = this.ctx;
      const W = this.w;
      const H = this.h;
      const progress = KP.clamp(state.progress);
      const fear = state.quiet ? 0 : KP.clamp(state.loudness * 1.4);
      const sway = Math.sin(this.t * 0.8) * 3.2 + (state.quiet ? 0 : Math.sin(this.t * 24) * 2.2 * fear);
      const sunX = W * 0.78;
      const sunY = H * 0.2;

      /* sky */
      const sky = ctx.createLinearGradient(0, 0, 0, H * 0.84);
      sky.addColorStop(0, "#0c4d59");
      sky.addColorStop(0.38, "#2a8f7a");
      sky.addColorStop(0.74, "#9ed9a9");
      sky.addColorStop(1, "#f4e2a4");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      /* sun */
      KP.glow(ctx, sunX, sunY, H * 0.3, "#ffe6a3", 0.4);
      const sunG = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, H * 0.06);
      sunG.addColorStop(0, "rgba(255,251,225,1)");
      sunG.addColorStop(1, "rgba(255,230,160,0)");
      ctx.fillStyle = sunG;
      ctx.beginPath();
      ctx.arc(sunX, sunY, H * 0.06, 0, KP.TAU);
      ctx.fill();

      /* sun rays */
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      for (let i = 0; i < 5; i++) {
        const a = -0.35 + i * 0.19 + Math.sin(this.t * 0.2 + i) * 0.02;
        const len = H * 1.2;
        const g = ctx.createLinearGradient(sunX, sunY, sunX + Math.cos(a) * len, sunY + Math.sin(a) * len);
        g.addColorStop(0, "rgba(255,240,180,0.14)");
        g.addColorStop(1, "rgba(255,240,180,0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(sunX, sunY);
        ctx.lineTo(sunX + Math.cos(a - 0.035) * len, sunY + Math.sin(a - 0.035) * len);
        ctx.lineTo(sunX + Math.cos(a + 0.035) * len, sunY + Math.sin(a + 0.035) * len);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      /* clouds */
      for (const c of this.clouds) {
        ctx.fillStyle = "rgba(255,255,240,0.09)";
        ctx.beginPath();
        ctx.ellipse(c.x, c.y, c.w * 0.5, c.h, 0, 0, KP.TAU);
        ctx.ellipse(c.x + c.w * 0.25, c.y - c.h * 0.5, c.w * 0.28, c.h * 0.8, 0, 0, KP.TAU);
        ctx.ellipse(c.x - c.w * 0.22, c.y + c.h * 0.12, c.w * 0.3, c.h * 0.7, 0, 0, KP.TAU);
        ctx.fill();
      }

      /* birds */
      ctx.save();
      ctx.strokeStyle = "rgba(16,58,52,0.42)";
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 3; i++) {
        const bx = ((this.t * (7 + i * 2) + i * 130) % (W + 120)) - 60;
        const by = H * (0.16 + i * 0.035) + Math.sin(this.t * 0.6 + i) * 5;
        const s = 5 + i * 2;
        const flap = 0.4 + 0.6 * Math.abs(Math.sin(this.t * 2.1 + i));
        ctx.beginPath();
        ctx.moveTo(bx - s, by);
        ctx.quadraticCurveTo(bx - s * 0.4, by - s * 0.7 * flap, bx, by);
        ctx.quadraticCurveTo(bx + s * 0.4, by - s * 0.7 * flap, bx + s, by);
        ctx.stroke();
      }
      ctx.restore();

      /* distant hills */
      ctx.fillStyle = "rgba(31,111,93,0.55)";
      ctx.beginPath();
      ctx.moveTo(0, H * 0.7);
      ctx.bezierCurveTo(W * 0.18, H * 0.62, W * 0.34, H * 0.73, W * 0.55, H * 0.68);
      ctx.bezierCurveTo(W * 0.76, H * 0.63, W * 0.9, H * 0.71, W, H * 0.66);
      ctx.lineTo(W, H);
      ctx.lineTo(0, H);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = "#1c6b55";
      ctx.beginPath();
      ctx.moveTo(0, H * 0.76);
      ctx.bezierCurveTo(W * 0.2, H * 0.7, W * 0.4, H * 0.78, W * 0.62, H * 0.735);
      ctx.bezierCurveTo(W * 0.82, H * 0.7, W * 0.93, H * 0.77, W, H * 0.74);
      ctx.lineTo(W, H);
      ctx.lineTo(0, H);
      ctx.closePath();
      ctx.fill();

      /* ground */
      const ground = ctx.createLinearGradient(0, H * 0.78, 0, H);
      ground.addColorStop(0, "#14493f");
      ground.addColorStop(0.5, "#0f3b34");
      ground.addColorStop(1, "#0a2b27");
      ctx.fillStyle = ground;
      ctx.beginPath();
      ctx.moveTo(0, H * 0.785);
      ctx.bezierCurveTo(W * 0.22, H * 0.765, W * 0.45, H * 0.80, W * 0.66, H * 0.785);
      ctx.bezierCurveTo(W * 0.84, H * 0.77, W * 0.94, H * 0.795, W, H * 0.78);
      ctx.lineTo(W, H);
      ctx.lineTo(0, H);
      ctx.closePath();
      ctx.fill();

      /* background foliage */
      this.drawFoliage(ctx, 0, H * 0.8, W * 0.2, H * 0.32, "#15594a", 0.65, 11);
      this.drawFoliage(ctx, W * 0.82, H * 0.82, W * 0.22, H * 0.3, "#124e45", 0.6, 22);

      /* tree */
      this.drawTree(ctx, progress, sway, fear, state);

      /* hanging vines */
      ctx.save();
      ctx.strokeStyle = "rgba(42,120,84,0.85)";
      ctx.lineCap = "round";
      for (let i = 0; i < 5; i++) {
        const vx = W * (0.12 + i * 0.185);
        const len = H * (0.12 + (i % 3) * 0.05);
        const sw = Math.sin(this.t * 0.7 + i) * 6 + sway;
        ctx.lineWidth = 2.4 + (i % 2);
        ctx.beginPath();
        ctx.moveTo(vx, -2);
        ctx.bezierCurveTo(vx + 12, len * 0.35, vx + sw - 10, len * 0.8, vx + sw, len + H * 0.05);
        ctx.stroke();
        for (let j = 0; j < 3; j++) {
          const ly = len * (0.4 + j * 0.22);
          this.drawLeaf(ctx, vx + sw * 0.6 + (j % 2 ? 7 : -7), ly, H * 0.016, j % 2 ? 0.8 : -0.8, "rgba(67,160,107,0.75)");
        }
      }
      ctx.restore();

      /* branch for sloth */
      ctx.save();
      ctx.strokeStyle = "#3a2a22";
      ctx.lineWidth = H * 0.012;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(W * 0.43 + sway, H * 0.46);
      ctx.quadraticCurveTo(W * 0.52, H * 0.44, W * 0.64, H * 0.452);
      ctx.stroke();
      ctx.restore();

      /* animals */
      for (let i = 0; i < this.animalPositions.length; i++) {
        const p = this.animalPositions[i];
        const a = this.item(i);
        if (a <= 0.003) continue;
        this.drawAnimal(ctx, p.species != null ? p.species : i % 9, p.x + sway * 0.25, p.y, p.size, a, fear, state);
      }

      /* frog lily pad + ground details */
      this.drawGroundDetails(ctx, fear, sway);

      /* foreground leaves */
      this.drawBigLeaf(ctx, -W * 0.015, H * 1.01, H * 0.3, -0.5, "#0d3d3b", "#1e6f58");
      this.drawBigLeaf(ctx, W * 0.045, H * 1.04, H * 0.24, -0.95, "#0b3737", "#175f4d");
      this.drawBigLeaf(ctx, W * 1.01, H * 1.0, H * 0.3, 0.55, "#0d3d3b", "#1e6f58");
      this.drawBigLeaf(ctx, W * 0.955, H * 1.05, H * 0.23, 1.05, "#0b3737", "#175f4d");

      /* foreground grass */
      ctx.save();
      ctx.strokeStyle = "rgba(52,140,96,0.5)";
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 34; i++) {
        const gx = (i / 34) * W + (KP.hash(i) - 0.5) * 20;
        const gy = H * 0.94 + KP.hash(i + 4) * H * 0.05;
        const gh = H * (0.03 + KP.hash(i + 9) * 0.05);
        const lean = Math.sin(this.t * 1.2 + i) * 3 + sway;
        ctx.beginPath();
        ctx.moveTo(gx, gy);
        ctx.quadraticCurveTo(gx + lean, gy - gh * 0.7, gx + lean * 2 - 4, gy - gh);
        ctx.stroke();
      }
      ctx.restore();

      /* fireflies */
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      for (const f of this.fireflies) {
        const flick = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(this.t * 2 + f.phase));
        const alpha = flick * (1 - fear * 0.65);
        KP.glow(ctx, f.x, f.y, f.r * 7, "#ffe08a", 0.16 * alpha);
        KP.circle(ctx, f.x, f.y, f.r * (0.7 + flick * 0.3), "rgba(255,235,150," + alpha + ")");
      }
      ctx.restore();

      /* floating leaves */
      for (const l of this.leaves) {
        ctx.save();
        ctx.translate(l.x, l.y);
        ctx.rotate(Math.sin(this.t + l.phase) * 0.9);
        ctx.fillStyle = l.color;
        ctx.globalAlpha = 0.5;
        ctx.beginPath();
        ctx.ellipse(0, 0, l.r * 1.7, l.r * 0.7, 0, 0, KP.TAU);
        ctx.fill();
        ctx.restore();
      }

      /* quiet / loud tint */
      if (fear > 0.01) {
        ctx.fillStyle = "rgba(90,24,24," + 0.08 * fear + ")";
        ctx.fillRect(0, 0, W, H);
      }
    }

    drawTree(ctx, progress, sway, fear, state) {
      const W = this.w;
      const H = this.h;
      const x = this.treeX + sway;
      const base = this.treeBase;
      const grow = 0.72 + 0.28 * progress;
      const trunkH = H * (0.33 + 0.075 * progress);
      const topY = base - trunkH;
      const tw = W * 0.042;

      /* trunk */
      ctx.save();
      const trunkG = ctx.createLinearGradient(x - tw, 0, x + tw, 0);
      trunkG.addColorStop(0, "#4a3327");
      trunkG.addColorStop(0.5, "#6b4a33");
      trunkG.addColorStop(1, "#3b2a22");
      ctx.fillStyle = trunkG;
      ctx.beginPath();
      ctx.moveTo(x - tw * 0.7, base);
      ctx.bezierCurveTo(x - tw * 0.55, base - trunkH * 0.45, x - tw * 0.35, topY + trunkH * 0.22, x - tw * 0.28, topY);
      ctx.lineTo(x + tw * 0.26, topY);
      ctx.bezierCurveTo(x + tw * 0.4, topY + trunkH * 0.25, x + tw * 0.62, base - trunkH * 0.4, x + tw * 0.75, base);
      ctx.closePath();
      ctx.fill();

      /* bark strokes */
      ctx.strokeStyle = "rgba(30,20,16,0.35)";
      ctx.lineWidth = 1.6;
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo(x + i * tw * 0.18, base - tw * 0.2);
        ctx.bezierCurveTo(x + i * tw * 0.26, base - trunkH * 0.4, x + i * tw * 0.16, topY + trunkH * 0.3, x + i * tw * 0.12, topY + tw * 0.1);
        ctx.stroke();
      }
      ctx.restore();

      /* branches */
      ctx.save();
      ctx.strokeStyle = "#4a3327";
      ctx.lineCap = "round";
      const branches = [
        [x, base - trunkH * 0.58, x - W * 0.15, base - trunkH * 0.71, W * 0.014],
        [x, base - trunkH * 0.68, x + W * 0.19, base - trunkH * 0.83, W * 0.013],
        [x, base - trunkH * 0.82, x - W * 0.09, base - trunkH * 0.94, W * 0.009],
      ];
      for (const b of branches) {
        ctx.lineWidth = b[4];
        ctx.beginPath();
        ctx.moveTo(b[0], b[1]);
        ctx.quadraticCurveTo((b[0] + b[2]) / 2, b[1] - H * 0.02, b[2], b[3]);
        ctx.stroke();
      }
      ctx.restore();

      /* canopy */
      const cy = this.canopyCY + (1 - grow) * H * 0.05;
      const rx = this.canopyRX * grow;
      const ry = this.canopyRY * grow;
      ctx.save();
      /* shadowed base */
      ctx.fillStyle = "#1d624b";
      ctx.beginPath();
      ctx.ellipse(x, cy + ry * 0.12, rx * 1.02, ry * 0.9, 0, 0, KP.TAU);
      ctx.fill();

      for (const blob of this.canopy) {
        const bx = x + blob.x * grow;
        const by = cy + blob.y * grow + Math.sin(this.t * 0.9 + blob.phase) * 2.4 + fear * Math.sin(this.t * 22 + blob.phase) * 2.5;
        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(blob.rot + Math.sin(this.t * 0.45 + blob.phase) * 0.03);
        ctx.fillStyle = blob.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, blob.r * blob.sx * grow * 1.14, blob.r * blob.sy * grow * 1.1, 0, 0, KP.TAU);
        ctx.fill();
        /* soft highlight on the upper-left of each cluster */
        ctx.fillStyle = "rgba(165,235,160,0.13)";
        ctx.beginPath();
        ctx.ellipse(-blob.r * 0.22, -blob.r * 0.24, blob.r * 0.56 * grow, blob.r * 0.34 * grow, -0.4, 0, KP.TAU);
        ctx.fill();
        ctx.restore();
      }

      /* leaf fringe around the canopy edge */
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * KP.TAU + 0.15;
        const lx = x + Math.cos(a) * rx * (0.9 + (i % 3) * 0.04);
        const ly = cy + Math.sin(a) * ry * (0.9 + (i % 2) * 0.06) + Math.sin(this.t * 1.1 + i) * 1.8;
        const leafSize = H * (0.014 + (i % 4) * 0.003);
        this.drawLeaf(ctx, lx, ly, leafSize, a - Math.PI / 2 + (i % 2 ? 0.25 : -0.2), i % 2 ? "rgba(61,179,123,0.85)" : "rgba(36,136,95,0.9)");
      }

      /* canopy texture */
      ctx.strokeStyle = "rgba(150,230,150,0.16)";
      ctx.lineWidth = 1.2;
      for (let i = 0; i < 14; i++) {
        const bx = x + (KP.hash(i + 3) - 0.5) * rx * 1.5;
        const by = cy + (KP.hash(i + 8) - 0.5) * ry * 1.3;
        ctx.beginPath();
        ctx.arc(bx, by, H * (0.012 + KP.hash(i + 12) * 0.02), 0.3, 2.2);
        ctx.stroke();
      }
      ctx.restore();

      /* little flowers in canopy */
      for (let i = 0; i < 8; i++) {
        const fx = x + (KP.hash(i + 2) - 0.5) * W * 0.32 * grow;
        const fy = cy + (KP.hash(i + 7) - 0.5) * H * 0.2 * grow;
        KP.circle(ctx, fx, fy, H * 0.0055, "rgba(255,220,140,0.8)");
      }
    }

    drawFoliage(ctx, x, y, w, h, color, alpha, seed) {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = color;
      for (let i = 0; i < 9; i++) {
        const fx = x + (KP.hash(seed + i) - 0.5) * w;
        const fy = y - KP.hash(seed + i + 3) * h;
        const fr = w * (0.1 + KP.hash(seed + i + 7) * 0.16);
        ctx.beginPath();
        ctx.ellipse(fx, fy, fr, fr * 1.6, KP.hash(seed + i + 5) * 1.2 - 0.6, 0, KP.TAU);
        ctx.fill();
      }
      ctx.restore();
    }

    drawLeaf(ctx, x, y, size, angle, color) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(size, -size * 0.7, size * 1.3, size * 0.5, 0, size * 1.7);
      ctx.bezierCurveTo(-size * 1.3, size * 0.5, -size, -size * 0.7, 0, 0);
      ctx.fill();
      ctx.restore();
    }

    drawBigLeaf(ctx, x, y, size, angle, dark, light) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      const g = ctx.createLinearGradient(0, -size, 0, size);
      g.addColorStop(0, light);
      g.addColorStop(1, dark);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, -size);
      ctx.bezierCurveTo(size * 0.9, -size * 0.65, size * 0.75, size * 0.4, 0, size);
      ctx.bezierCurveTo(-size * 0.75, size * 0.4, -size * 0.9, -size * 0.65, 0, -size);
      ctx.fill();
      ctx.strokeStyle = "rgba(180,240,170,0.18)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, -size * 0.85);
      ctx.lineTo(0, size * 0.9);
      for (let i = 0; i < 5; i++) {
        const yy = -size * 0.55 + i * size * 0.28;
        ctx.moveTo(0, yy);
        ctx.lineTo(size * 0.55, yy - size * 0.18);
        ctx.moveTo(0, yy);
        ctx.lineTo(-size * 0.55, yy - size * 0.18);
      }
      ctx.stroke();
      ctx.restore();
    }

    drawGroundDetails(ctx, fear, sway) {
      const W = this.w;
      const H = this.h;
      /* lily pad under frog */
      ctx.fillStyle = "#2d8f63";
      ctx.beginPath();
      ctx.ellipse(W * 0.205, H * 0.833, H * 0.055, H * 0.018, -0.08, 0, KP.TAU);
      ctx.fill();
      ctx.fillStyle = "rgba(160,230,150,0.18)";
      ctx.beginPath();
      ctx.ellipse(W * 0.19, H * 0.83, H * 0.02, H * 0.006, -0.1, 0, KP.TAU);
      ctx.fill();

      /* flowers */
      for (let i = 0; i < 7; i++) {
        const fx = W * (0.1 + i * 0.13) + Math.sin(this.t * 0.7 + i) * 3;
        const fy = H * (0.9 + KP.hash(i) * 0.05);
        ctx.save();
        ctx.strokeStyle = "rgba(110,190,130,0.6)";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(fx, fy + H * 0.02);
        ctx.lineTo(fx, fy - H * 0.012);
        ctx.stroke();
        const petal = ["#ffcf6b", "#ff9fb5", "#c8b4ff", "#fff0b8"][i % 4];
        for (let p = 0; p < 5; p++) {
          const a = (p / 5) * KP.TAU;
          KP.circle(ctx, fx + Math.cos(a) * H * 0.006, fy - H * 0.012 + Math.sin(a) * H * 0.006, H * 0.005, petal);
        }
        KP.circle(ctx, fx, fy - H * 0.012, H * 0.0035, "#8a5a2b");
        ctx.restore();
      }
    }

    drawAnimal(ctx, i, x, y, size, a, fear, state) {
      const anim = KP.easeOutBack(KP.clamp(a, 0, 1));
      const alpha = KP.clamp(a * 2.2) * (1 - 0.42 * fear);
      const bob = Math.sin(this.t * 2.2 + i * 1.7) * size * 0.018;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(x + Math.sin(this.t * 1.4 + i) * size * 0.012, y + (1 - anim) * size * 0.45 + bob + fear * size * 0.12);
      ctx.scale(anim, anim);
      const S = size;
      switch (i) {
        case 0: this.drawParrot(ctx, S); break;
        case 1: this.drawMonkey(ctx, S); break;
        case 2: this.drawButterfly(ctx, S); break;
        case 3: this.drawToucan(ctx, S); break;
        case 4: this.drawFrog(ctx, S); break;
        case 5: this.drawSnake(ctx, S); break;
        case 6: this.drawSloth(ctx, S); break;
        case 7: this.drawTurtle(ctx, S); break;
        case 8: this.drawTiger(ctx, S); break;
      }
      ctx.restore();
    }

    drawParrot(ctx, S) {
      /* tail */
      ctx.save();
      ctx.strokeStyle = "#e2483d";
      ctx.lineWidth = S * 0.14;
      ctx.lineCap = "round";
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(S * 0.02, S * 0.12);
        ctx.quadraticCurveTo(S * 0.2, S * 0.32, S * 0.26 + i * S * 0.06, S * 0.48);
        ctx.stroke();
      }
      ctx.restore();
      /* body */
      ctx.fillStyle = "#e9554b";
      ctx.beginPath();
      ctx.ellipse(0, S * 0.05, S * 0.23, S * 0.33, -0.15, 0, KP.TAU);
      ctx.fill();
      /* wing */
      ctx.fillStyle = "#3fb7b0";
      ctx.beginPath();
      ctx.ellipse(-S * 0.06, S * 0.1, S * 0.14, S * 0.22, -0.25, 0, KP.TAU);
      ctx.fill();
      /* head */
      ctx.fillStyle = "#f36b5d";
      KP.circle(ctx, -S * 0.05, -S * 0.29, S * 0.19, "#f36b5d");
      /* eye patch */
      KP.circle(ctx, -S * 0.11, -S * 0.32, S * 0.075, "#f7f3e8");
      KP.circle(ctx, -S * 0.13, -S * 0.32, S * 0.034, "#22252e");
      /* beak */
      ctx.fillStyle = "#ffc65c";
      ctx.beginPath();
      ctx.moveTo(-S * 0.19, -S * 0.26);
      ctx.quadraticCurveTo(-S * 0.42, -S * 0.18, -S * 0.23, -S * 0.1);
      ctx.quadraticCurveTo(-S * 0.16, -S * 0.15, -S * 0.14, -S * 0.22);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#e09a39";
      ctx.beginPath();
      ctx.moveTo(-S * 0.21, -S * 0.2);
      ctx.quadraticCurveTo(-S * 0.3, -S * 0.16, -S * 0.22, -S * 0.12);
      ctx.closePath();
      ctx.fill();
      /* feet */
      ctx.strokeStyle = "#8a5a2b";
      ctx.lineWidth = S * 0.035;
      ctx.beginPath();
      ctx.moveTo(-S * 0.05, S * 0.33);
      ctx.lineTo(-S * 0.05, S * 0.42);
      ctx.moveTo(S * 0.01, S * 0.33);
      ctx.lineTo(S * 0.01, S * 0.42);
      ctx.stroke();
    }

    drawMonkey(ctx, S) {
      /* tail */
      ctx.strokeStyle = "#8a5a3a";
      ctx.lineWidth = S * 0.07;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(S * 0.16, S * 0.12);
      ctx.bezierCurveTo(S * 0.46, S * 0.02, S * 0.44, -S * 0.3, S * 0.28, -S * 0.28);
      ctx.stroke();
      /* body */
      ctx.fillStyle = "#9a6a45";
      ctx.beginPath();
      ctx.ellipse(0, S * 0.08, S * 0.24, S * 0.3, 0, 0, KP.TAU);
      ctx.fill();
      /* belly */
      ctx.fillStyle = "#d9b58a";
      ctx.beginPath();
      ctx.ellipse(0, S * 0.12, S * 0.14, S * 0.2, 0, 0, KP.TAU);
      ctx.fill();
      /* arms */
      ctx.strokeStyle = "#8a5a3a";
      ctx.lineWidth = S * 0.1;
      ctx.beginPath();
      ctx.moveTo(-S * 0.19, S * 0.0);
      ctx.quadraticCurveTo(-S * 0.3, S * 0.24, -S * 0.18, S * 0.34);
      ctx.moveTo(S * 0.19, S * 0.0);
      ctx.quadraticCurveTo(S * 0.3, S * 0.24, S * 0.18, S * 0.34);
      ctx.stroke();
      /* head */
      ctx.fillStyle = "#9a6a45";
      KP.circle(ctx, 0, -S * 0.3, S * 0.23, "#9a6a45");
      /* ears */
      KP.circle(ctx, -S * 0.23, -S * 0.31, S * 0.075, "#8a5a3a");
      KP.circle(ctx, S * 0.23, -S * 0.31, S * 0.075, "#8a5a3a");
      /* face */
      ctx.fillStyle = "#e8c79c";
      ctx.beginPath();
      ctx.ellipse(0, -S * 0.27, S * 0.16, S * 0.17, 0, 0, KP.TAU);
      ctx.fill();
      KP.circle(ctx, -S * 0.075, -S * 0.33, S * 0.028, "#2a2020");
      KP.circle(ctx, S * 0.075, -S * 0.33, S * 0.028, "#2a2020");
      ctx.strokeStyle = "#4a3020";
      ctx.lineWidth = S * 0.018;
      ctx.beginPath();
      ctx.arc(0, -S * 0.25, S * 0.06, 0.25, Math.PI - 0.25);
      ctx.stroke();
      /* forehead tuft */
      ctx.strokeStyle = "#7a4a30";
      ctx.lineWidth = S * 0.025;
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(i * S * 0.07, -S * 0.5);
        ctx.lineTo(i * S * 0.09, -S * 0.56);
        ctx.stroke();
      }
    }

    drawButterfly(ctx, S) {
      const flap = 0.55 + 0.45 * Math.abs(Math.sin(this.t * 9));
      ctx.save();
      ctx.translate(0, 0);
      /* left wings */
      ctx.fillStyle = "#ff9fce";
      ctx.beginPath();
      ctx.ellipse(-S * 0.28 * flap, -S * 0.12, S * 0.3 * flap, S * 0.4, -0.4, 0, KP.TAU);
      ctx.fill();
      ctx.fillStyle = "#ffc65c";
      ctx.beginPath();
      ctx.ellipse(-S * 0.22 * flap, S * 0.3, S * 0.22 * flap, S * 0.26, 0.3, 0, KP.TAU);
      ctx.fill();
      /* right wings */
      ctx.fillStyle = "#ff9fce";
      ctx.beginPath();
      ctx.ellipse(S * 0.28 * flap, -S * 0.12, S * 0.3 * flap, S * 0.4, 0.4, 0, KP.TAU);
      ctx.fill();
      ctx.fillStyle = "#ffc65c";
      ctx.beginPath();
      ctx.ellipse(S * 0.22 * flap, S * 0.3, S * 0.22 * flap, S * 0.26, -0.3, 0, KP.TAU);
      ctx.fill();
      /* wing dots */
      KP.circle(ctx, -S * 0.32 * flap, -S * 0.16, S * 0.07, "rgba(255,255,255,0.75)");
      KP.circle(ctx, S * 0.32 * flap, -S * 0.16, S * 0.07, "rgba(255,255,255,0.75)");
      /* body */
      ctx.fillStyle = "#4a3048";
      ctx.beginPath();
      ctx.ellipse(0, S * 0.02, S * 0.06, S * 0.36, 0, 0, KP.TAU);
      ctx.fill();
      KP.circle(ctx, 0, -S * 0.34, S * 0.085, "#4a3048");
      /* antennae */
      ctx.strokeStyle = "#4a3048";
      ctx.lineWidth = S * 0.025;
      ctx.beginPath();
      ctx.moveTo(-S * 0.02, -S * 0.4);
      ctx.quadraticCurveTo(-S * 0.18, -S * 0.58, -S * 0.24, -S * 0.5);
      ctx.moveTo(S * 0.02, -S * 0.4);
      ctx.quadraticCurveTo(S * 0.18, -S * 0.58, S * 0.24, -S * 0.5);
      ctx.stroke();
      ctx.restore();
    }

    drawToucan(ctx, S) {
      /* tail */
      ctx.fillStyle = "#22252f";
      KP.fillRoundRect(ctx, -S * 0.1, S * 0.2, S * 0.2, S * 0.34, S * 0.06, "#22252f");
      /* body */
      ctx.fillStyle = "#242631";
      ctx.beginPath();
      ctx.ellipse(0, S * 0.02, S * 0.26, S * 0.34, -0.1, 0, KP.TAU);
      ctx.fill();
      /* chest */
      ctx.fillStyle = "#f4eccd";
      ctx.beginPath();
      ctx.ellipse(-S * 0.09, S * 0.07, S * 0.14, S * 0.22, -0.15, 0, KP.TAU);
      ctx.fill();
      /* head */
      KP.circle(ctx, -S * 0.03, -S * 0.29, S * 0.21, "#242631");
      /* eye */
      KP.circle(ctx, -S * 0.1, -S * 0.33, S * 0.085, "#63c9e6");
      KP.circle(ctx, -S * 0.11, -S * 0.33, S * 0.04, "#1a1a22");
      /* beak */
      ctx.fillStyle = "#ffb347";
      ctx.beginPath();
      ctx.moveTo(-S * 0.18, -S * 0.31);
      ctx.quadraticCurveTo(-S * 0.55, -S * 0.3, -S * 0.44, -S * 0.14);
      ctx.quadraticCurveTo(-S * 0.3, -S * 0.16, -S * 0.17, -S * 0.23);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#e05a3a";
      ctx.beginPath();
      ctx.moveTo(-S * 0.44, -S * 0.14);
      ctx.quadraticCurveTo(-S * 0.34, -S * 0.12, -S * 0.24, -S * 0.2);
      ctx.lineTo(-S * 0.26, -S * 0.16);
      ctx.closePath();
      ctx.fill();
      /* feet */
      ctx.strokeStyle = "#6b8fa3";
      ctx.lineWidth = S * 0.035;
      ctx.beginPath();
      ctx.moveTo(-S * 0.04, S * 0.34);
      ctx.lineTo(-S * 0.04, S * 0.44);
      ctx.moveTo(S * 0.06, S * 0.34);
      ctx.lineTo(S * 0.06, S * 0.44);
      ctx.stroke();
    }

    drawFrog(ctx, S) {
      /* legs */
      ctx.fillStyle = "#5cb85b";
      ctx.beginPath();
      ctx.ellipse(-S * 0.32, S * 0.2, S * 0.18, S * 0.1, -0.3, 0, KP.TAU);
      ctx.ellipse(S * 0.32, S * 0.2, S * 0.18, S * 0.1, 0.3, 0, KP.TAU);
      ctx.fill();
      /* body */
      ctx.fillStyle = "#72cf61";
      ctx.beginPath();
      ctx.ellipse(0, S * 0.06, S * 0.34, S * 0.3, 0, 0, KP.TAU);
      ctx.fill();
      /* belly */
      ctx.fillStyle = "#c8ee9f";
      ctx.beginPath();
      ctx.ellipse(0, S * 0.13, S * 0.2, S * 0.16, 0, 0, KP.TAU);
      ctx.fill();
      /* eyes */
      KP.circle(ctx, -S * 0.2, -S * 0.22, S * 0.13, "#72cf61");
      KP.circle(ctx, S * 0.2, -S * 0.22, S * 0.13, "#72cf61");
      KP.circle(ctx, -S * 0.2, -S * 0.24, S * 0.09, "#f7f7e8");
      KP.circle(ctx, S * 0.2, -S * 0.24, S * 0.09, "#f7f7e8");
      KP.circle(ctx, -S * 0.19, -S * 0.24, S * 0.04, "#1f2a20");
      KP.circle(ctx, S * 0.21, -S * 0.24, S * 0.04, "#1f2a20");
      /* smile */
      ctx.strokeStyle = "#356b34";
      ctx.lineWidth = S * 0.03;
      ctx.beginPath();
      ctx.arc(0, -S * 0.02, S * 0.17, 0.25, Math.PI - 0.25);
      ctx.stroke();
      /* spots */
      KP.circle(ctx, -S * 0.14, S * 0.02, S * 0.035, "rgba(50,110,50,0.4)");
      KP.circle(ctx, S * 0.16, S * 0.05, S * 0.03, "rgba(50,110,50,0.4)");
    }

    drawSnake(ctx, S) {
      ctx.save();
      ctx.strokeStyle = "#4fbf6a";
      ctx.lineWidth = S * 0.18;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-S * 0.32, S * 0.35);
      ctx.bezierCurveTo(-S * 0.5, S * 0.05, S * 0.02, S * 0.1, S * 0.05, S * 0.3);
      ctx.bezierCurveTo(S * 0.08, S * 0.5, S * 0.4, S * 0.42, S * 0.32, S * 0.12);
      ctx.bezierCurveTo(S * 0.26, -S * 0.1, S * 0.02, -S * 0.16, -S * 0.08, -S * 0.28);
      ctx.stroke();
      /* head */
      ctx.fillStyle = "#57cb71";
      ctx.beginPath();
      ctx.ellipse(-S * 0.12, -S * 0.32, S * 0.14, S * 0.1, -0.5, 0, KP.TAU);
      ctx.fill();
      KP.circle(ctx, -S * 0.17, -S * 0.37, S * 0.025, "#1e2a1e");
      /* tongue */
      ctx.strokeStyle = "#ff6b6b";
      ctx.lineWidth = S * 0.018;
      ctx.beginPath();
      ctx.moveTo(-S * 0.24, -S * 0.33);
      ctx.lineTo(-S * 0.34, -S * 0.33);
      ctx.moveTo(-S * 0.34, -S * 0.33);
      ctx.lineTo(-S * 0.39, -S * 0.37);
      ctx.moveTo(-S * 0.34, -S * 0.33);
      ctx.lineTo(-S * 0.39, -S * 0.29);
      ctx.stroke();
      /* pattern */
      ctx.fillStyle = "rgba(25,80,40,0.5)";
      for (let i = 0; i < 4; i++) {
        KP.circle(ctx, -S * 0.2 + i * S * 0.15, S * (0.18 - (i % 2) * 0.12), S * 0.03, "rgba(25,80,40,0.45)");
      }
      ctx.restore();
    }

    drawSloth(ctx, S) {
      /* vine */
      ctx.strokeStyle = "#2f8a60";
      ctx.lineWidth = S * 0.035;
      ctx.beginPath();
      ctx.moveTo(0, -S * 0.78);
      ctx.quadraticCurveTo(-S * 0.04, -S * 0.55, 0, -S * 0.36);
      ctx.stroke();
      /* arms up */
      ctx.strokeStyle = "#8a7a68";
      ctx.lineWidth = S * 0.1;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-S * 0.14, -S * 0.05);
      ctx.lineTo(-S * 0.08, -S * 0.38);
      ctx.moveTo(S * 0.14, -S * 0.05);
      ctx.lineTo(S * 0.08, -S * 0.38);
      ctx.stroke();
      /* claws */
      ctx.strokeStyle = "#e8dcc4";
      ctx.lineWidth = S * 0.025;
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(-S * 0.1 + i * S * 0.03, -S * 0.38);
        ctx.lineTo(-S * 0.12 + i * S * 0.03, -S * 0.45);
        ctx.moveTo(S * 0.1 + i * S * 0.03, -S * 0.38);
        ctx.lineTo(S * 0.12 + i * S * 0.03, -S * 0.45);
        ctx.stroke();
      }
      /* body */
      ctx.fillStyle = "#9b8a75";
      ctx.beginPath();
      ctx.ellipse(0, S * 0.18, S * 0.25, S * 0.3, 0, 0, KP.TAU);
      ctx.fill();
      /* belly */
      ctx.fillStyle = "#c4b29a";
      ctx.beginPath();
      ctx.ellipse(0, S * 0.24, S * 0.16, S * 0.2, 0, 0, KP.TAU);
      ctx.fill();
      /* head */
      KP.circle(ctx, 0, -S * 0.13, S * 0.23, "#a79681");
      /* face mask */
      ctx.fillStyle = "#e6d6bf";
      ctx.beginPath();
      ctx.ellipse(0, -S * 0.1, S * 0.17, S * 0.15, 0, 0, KP.TAU);
      ctx.fill();
      /* sleepy eyes */
      ctx.strokeStyle = "#4a3a2c";
      ctx.lineWidth = S * 0.025;
      ctx.beginPath();
      ctx.arc(-S * 0.07, -S * 0.14, S * 0.065, 0.2, Math.PI - 0.2);
      ctx.arc(S * 0.08, -S * 0.14, S * 0.065, 0.2, Math.PI - 0.2);
      ctx.stroke();
      /* nose */
      KP.circle(ctx, 0, -S * 0.04, S * 0.035, "#4a3a2c");
      /* smile */
      ctx.strokeStyle = "#4a3a2c";
      ctx.lineWidth = S * 0.018;
      ctx.beginPath();
      ctx.arc(0, S * 0.02, S * 0.06, 0.2, Math.PI - 0.2);
      ctx.stroke();
    }

    drawTurtle(ctx, S) {
      /* legs */
      ctx.fillStyle = "#6fae5c";
      for (const lx of [-S * 0.34, S * 0.34]) {
        ctx.beginPath();
        ctx.ellipse(lx, S * 0.28, S * 0.13, S * 0.08, lx > 0 ? 0.2 : -0.2, 0, KP.TAU);
        ctx.fill();
      }
      /* tail */
      ctx.beginPath();
      ctx.moveTo(-S * 0.42, S * 0.18);
      ctx.lineTo(-S * 0.53, S * 0.24);
      ctx.lineTo(-S * 0.42, S * 0.28);
      ctx.fill();
      /* shell */
      const shellG = ctx.createLinearGradient(0, -S * 0.2, 0, S * 0.3);
      shellG.addColorStop(0, "#8dbb57");
      shellG.addColorStop(1, "#4f7f3c");
      ctx.fillStyle = shellG;
      ctx.beginPath();
      ctx.ellipse(0, S * 0.06, S * 0.46, S * 0.32, 0, Math.PI, KP.TAU);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "rgba(35,70,30,0.55)";
      ctx.lineWidth = S * 0.025;
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo(i * S * 0.14, -S * 0.2);
        ctx.lineTo(i * S * 0.16, S * 0.1);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(0, S * 0.06, S * 0.3, 0.2, Math.PI - 0.2);
      ctx.stroke();
      /* head */
      ctx.fillStyle = "#7cbf63";
      ctx.beginPath();
      ctx.ellipse(S * 0.5, S * 0.02, S * 0.17, S * 0.12, 0.08, 0, KP.TAU);
      ctx.fill();
      KP.circle(ctx, S * 0.56, -S * 0.02, S * 0.03, "#1e2a1e");
      /* smile */
      ctx.strokeStyle = "#3d6b32";
      ctx.lineWidth = S * 0.015;
      ctx.beginPath();
      ctx.arc(S * 0.52, S * 0.05, S * 0.06, 0.1, Math.PI - 0.3);
      ctx.stroke();
    }

    drawTiger(ctx, S) {
      /* tail */
      ctx.strokeStyle = "#e8873f";
      ctx.lineWidth = S * 0.07;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(S * 0.3, S * 0.2);
      ctx.bezierCurveTo(S * 0.48, S * 0.1, S * 0.46, -S * 0.15, S * 0.35, -S * 0.08);
      ctx.stroke();
      /* body */
      ctx.fillStyle = "#f09445";
      ctx.beginPath();
      ctx.ellipse(0, S * 0.1, S * 0.3, S * 0.28, 0, 0, KP.TAU);
      ctx.fill();
      /* legs */
      for (const lx of [-S * 0.17, S * 0.17]) {
        KP.fillRoundRect(ctx, lx - S * 0.05, S * 0.26, S * 0.1, S * 0.15, S * 0.04, "#d97d36");
      }
      /* head */
      KP.circle(ctx, 0, -S * 0.26, S * 0.26, "#f09445");
      /* ears */
      KP.circle(ctx, -S * 0.2, -S * 0.45, S * 0.08, "#e8873f");
      KP.circle(ctx, S * 0.2, -S * 0.45, S * 0.08, "#e8873f");
      KP.circle(ctx, -S * 0.2, -S * 0.45, S * 0.04, "#ffcf9e");
      KP.circle(ctx, S * 0.2, -S * 0.45, S * 0.04, "#ffcf9e");
      /* muzzle */
      ctx.fillStyle = "#ffe3c0";
      ctx.beginPath();
      ctx.ellipse(0, -S * 0.19, S * 0.15, S * 0.11, 0, 0, KP.TAU);
      ctx.fill();
      /* eyes */
      KP.circle(ctx, -S * 0.1, -S * 0.31, S * 0.045, "#2a2119");
      KP.circle(ctx, S * 0.1, -S * 0.31, S * 0.045, "#2a2119");
      KP.circle(ctx, -S * 0.1, -S * 0.315, S * 0.018, "rgba(255,255,255,0.8)");
      KP.circle(ctx, S * 0.1, -S * 0.315, S * 0.018, "rgba(255,255,255,0.8)");
      /* nose */
      ctx.fillStyle = "#4a2a1a";
      ctx.beginPath();
      ctx.moveTo(-S * 0.035, -S * 0.22);
      ctx.quadraticCurveTo(0, -S * 0.18, S * 0.035, -S * 0.22);
      ctx.quadraticCurveTo(0, -S * 0.17, -S * 0.035, -S * 0.22);
      ctx.fill();
      /* stripes */
      ctx.strokeStyle = "rgba(55,32,18,0.7)";
      ctx.lineWidth = S * 0.035;
      ctx.lineCap = "round";
      const stripes = [
        [-S * 0.16, -S * 0.4, -S * 0.2, -S * 0.32],
        [S * 0.16, -S * 0.4, S * 0.2, -S * 0.32],
        [-S * 0.24, -S * 0.28, -S * 0.27, -S * 0.18],
        [S * 0.24, -S * 0.28, S * 0.27, -S * 0.18],
        [-S * 0.28, S * 0.02, -S * 0.22, S * 0.04],
        [S * 0.28, S * 0.02, S * 0.22, S * 0.04],
        [-S * 0.26, S * 0.16, -S * 0.2, S * 0.17],
        [S * 0.26, S * 0.16, S * 0.2, S * 0.17],
      ];
      for (const s of stripes) {
        ctx.beginPath();
        ctx.moveTo(s[0], s[1]);
        ctx.lineTo(s[2], s[3]);
        ctx.stroke();
      }
      /* smile */
      ctx.strokeStyle = "#6b3d22";
      ctx.lineWidth = S * 0.018;
      ctx.beginPath();
      ctx.moveTo(-S * 0.05, -S * 0.16);
      ctx.quadraticCurveTo(0, -S * 0.12, S * 0.05, -S * 0.16);
      ctx.stroke();
    }
  }

  KP.registerTheme({
    id: "jungle",
    name: "Dschungel",
    tagline: "Eine Welt, die nur in der Stille wächst.",
    itemNoun: "Tiere",
    itemNounSingular: "Tier",
    nextLabel: "Nächstes Tier",
    items: 9,
    minItems: 3,
    maxItems: 12,
    badge: "Beliebt",
    badgeClass: "hot",
    accent: "#63e6be",
    create: (canvas) => new JungleScene(canvas, KP.themeById("jungle")),
  });
})();
