/* ════════════════════════════════════════════
   SPACE BACKGROUND — анимированный космический фон
   с параллакс-звёздами, туманностями и тенями
════════════════════════════════════════════ */
class SpaceBackground {
  constructor() {
    this.stars = [];
    this.nebulae = [];
    this.w = 0; this.h = 0;
    this.time = 0;
    this._nebulaSprites = [];
  }

  _makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }

  _generateStars() {
    this.stars = [];
    const layers = CFG.spaceBg.starLayers;
    for (let li = 0; li < layers.length; li++) {
      const layer = layers[li];
      for (let i = 0; i < layer.count; i++) {
        this.stars.push({
          x: Math.random() * this.w,
          y: Math.random() * this.h,
          size: layer.sizeMin + Math.random() * (layer.sizeMax - layer.sizeMin),
          speed: layer.speed,
          brightness: layer.brightness,
          twinkle: Math.random() * Math.PI * 2,
          twinkleSpeed: CFG.spaceBg.twinkleSpeed * (0.5 + Math.random()),
          layer: li,
        });
      }
    }
  }

  _buildNebulaSprites() {
    this._nebulaSprites = [];
    const colors = CFG.spaceBg.nebulaColors;
    const minDim = Math.min(this.w, this.h);
    const radius = Math.max(80, minDim * CFG.spaceBg.nebulaRadius);

    for (let i = 0; i < colors.length; i++) {
      const pad = radius;
      const size = pad * 2;
      const c = this._makeCanvas(size, size);
      const cx = c.getContext('2d');
      cx.translate(pad, pad);

      const grad = cx.createRadialGradient(0, 0, 0, 0, 0, radius);
      grad.addColorStop(0, colors[i]);
      grad.addColorStop(0.4, colors[i].replace(/[\d.]+\)$/, '0.15)'));
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      cx.fillStyle = grad;
      cx.fillRect(-pad, -pad, size, size);

      const grad2 = cx.createRadialGradient(radius * 0.2, -radius * 0.15, 0, radius * 0.2, -radius * 0.15, radius * 0.7);
      grad2.addColorStop(0, colors[i].replace(/[\d.]+\)$/, '0.2)'));
      grad2.addColorStop(1, 'rgba(0,0,0,0)');
      cx.fillStyle = grad2;
      cx.fillRect(-pad, -pad, size, size);

      this._nebulaSprites.push(c);
    }
  }

  _spawnNebulae() {
    this.nebulae = [];
    const count = CFG.spaceBg.nebulaCount;
    for (let i = 0; i < count; i++) {
      const spriteIdx = i % this._nebulaSprites.length;
      this.nebulae.push({
        x: Math.random() * this.w,
        y: Math.random() * this.h,
        sprite: this._nebulaSprites[spriteIdx],
        vx: (Math.random() - 0.5) * 0.08,
        vy: (Math.random() - 0.5) * 0.05,
      });
    }
  }

  init(w, h) {
    this.w = w; this.h = h;
    this._buildNebulaSprites();
    this._generateStars();
    this._spawnNebulae();
  }

  update(dt) {
    this.time += dt;

    for (let i = 0; i < this.stars.length; i++) {
      const s = this.stars[i];
      s.y += s.speed;
      s.twinkle += s.twinkleSpeed;
      if (s.y > this.h + 5) {
        s.y = -5;
        s.x = Math.random() * this.w;
      }
    }

    for (let i = 0; i < this.nebulae.length; i++) {
      const n = this.nebulae[i];
      n.x += n.vx;
      n.y += n.vy;
      const half = n.sprite.width / 2;
      if (n.x < -half) n.x = this.w + half;
      if (n.x > this.w + half) n.x = -half;
      if (n.y < -half) n.y = this.h + half;
      if (n.y > this.h + half) n.y = -half;
    }
  }

  draw(ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, this.h);
    grad.addColorStop(0, '#05050f');
    grad.addColorStop(0.5, '#0a0a1a');
    grad.addColorStop(1, '#020208');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.w, this.h);

    for (let i = 0; i < this.nebulae.length; i++) {
      const n = this.nebulae[i];
      const half = n.sprite.width / 2;
      ctx.drawImage(n.sprite, n.x - half, n.y - half);
    }

    for (let i = 0; i < this.stars.length; i++) {
      const s = this.stars[i];
      const twinkle = 0.7 + 0.3 * Math.sin(s.twinkle);
      const alpha = s.brightness * twinkle;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = s.layer === 2 ? '#c8d8ff' : s.layer === 1 ? '#aabbff' : '#8899bb';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
      ctx.fill();
      if (s.size > 1.8) {
        ctx.globalAlpha = alpha * 0.4;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size * 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  drawShadows(ctx, objects) {
    const alpha = CFG.spaceBg.shadowAlpha;
    ctx.save();
    for (let i = 0; i < objects.length; i++) {
      const o = objects[i];
      if (!o || o.x == null || o.y == null || o.r == null) continue;
      const sx = o.x;
      const sy = o.y + o.r * 0.3;
      const sr = o.r * 1.1;
      const grad = ctx.createRadialGradient(sx, sy, 0, sx, sy, sr);
      grad.addColorStop(0, 'rgba(0,0,0,' + alpha + ')');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(sx, sy, sr, sr * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

const spaceBg = new SpaceBackground();