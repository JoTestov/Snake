/* ════════════════════════════════════════════
   BOSS — класс босса
════════════════════════════════════════════ */
class Boss {
  constructor(cw, ch, level, isTraining = false) {
    this.cw = cw; this.ch = ch; this.level = level;
    this.isTraining = isTraining;
    this.x = cw / 2;
    this.y = ch / 2;
    this.radius = 42;
    this.maxHp = 6 + Math.floor(level / 5) * 2;
    this.hp = this.maxHp;
    this.angle = 0;
    this.lastShoot = 0;
    this.lastRadialShoot = 0;
    this.lastSpawn = 0;
    this.lastDamageTime = 0;
    this.hoverTime = 0;
  }

  damage(amount, game, ignoreCooldown = false) {
    const now = performance.now();
    if (!ignoreCooldown && now - this.lastDamageTime < 500) return;
    this.hp -= amount;
    this.lastDamageTime = now;
    game.shake = 12;
    Sound.play('hit');
    
    for (let i = 0; i < 20; i++) {
      const a = Math.random() * Math.PI * 2, s = 2 + Math.random() * 4;
      game.particles.push({x:this.x, y:this.y, vx:Math.cos(a)*s, vy:Math.sin(a)*s, life:1, color:'#e74c3c'});
    }

    if (this.hp <= 0) {
      this.onDefeat(game);
    }
  }

  onDefeat(game) {
    Sound.play('bomb');
    game.shake = 25;
    for (let i = 0; i < 80; i++) {
      const a = Math.random() * Math.PI * 2, s = 3 + Math.random() * 8;
      game.particles.push({
        x: this.x, y: this.y,
        vx: Math.cos(a) * s, vy: Math.sin(a) * s,
        life: 1.5,
        color: Math.random() < 0.5 ? '#f39c12' : '#e74c3c'
      });
    }
    game.score += 50;
    game.boss = null;
    game.bossCoreFood = null;
    game.bossProjectiles = [];

    if (this.isTraining) {
      game.phase = 'dead';
      saveResult(game.score, game.level, Math.floor((performance.now() - game.startTime) / 1000), game.maxCombo);
      showOverlay('dead', game, true);
    } else {
      game.level++;
      game._triggerArenaTransition();
    }
  }

  update(game, now) {
    this.angle += 0.02;
    this.hoverTime += 0.05;
    
    this.x = this.cw / 2 + Math.sin(this.hoverTime * 0.5) * 60;
    this.y = this.ch / 2 + Math.cos(this.hoverTime * 0.3) * 40;

    // Targeted shot (every 1.8 seconds)
    if (now - this.lastShoot > 1800) {
      this.lastShoot = now;
      const head = game.player[0];
      const dx = head.x - this.x, dy = head.y - this.y;
      const dist = Math.hypot(dx, dy) || 1;
      const speed = 3.5 + Math.min(this.level * 0.1, 2);
      game.bossProjectiles.push({
        x: this.x, y: this.y,
        vx: (dx / dist) * speed, vy: (dy / dist) * speed,
        r: 6
      });
      Sound.play('eat');
    }

    // Radial ring of bullets (every 4.5s)
    if (now - this.lastRadialShoot > 4500) {
      this.lastRadialShoot = now;
      const count = 8;
      const speed = 2.5;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2;
        game.bossProjectiles.push({
          x: this.x, y: this.y,
          vx: Math.cos(a) * speed, vy: Math.sin(a) * speed,
          r: 6
        });
      }
      Sound.play('slow');
    }

    // Spawn minions (every 6s, limit of 5 on screen)
    if (now - this.lastSpawn > 6000 && game.enemies.length < 5) {
      this.lastSpawn = now;
      game.enemies.push(new Enemy(this.cw, this.ch, game.level));
    }
  }

  draw(ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);

    const pulse = 1 + Math.sin(performance.now() / 150) * 0.06;
    const r = this.radius * pulse;

    // Outer rotating spikes
    ctx.fillStyle = '#c0392b';
    ctx.shadowColor = '#e74c3c';
    ctx.shadowBlur = 24;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      ctx.lineTo(Math.cos(a + 0.2) * (r + 14), Math.sin(a + 0.2) * (r + 14));
      ctx.lineTo(Math.cos(a + 0.4) * r, Math.sin(a + 0.4) * r);
      ctx.closePath();
      ctx.fill();
    }

    // Inner core
    ctx.beginPath();
    ctx.arc(0, 0, this.radius - 8, 0, Math.PI * 2);
    const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, this.radius - 8);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.4, '#e74c3c');
    grad.addColorStop(1, '#962d22');
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.restore();

    // Draw Health Bar
    ctx.save();
    const barW = 90;
    const barH = 6;
    const bx = this.x - barW / 2;
    const by = this.y - this.radius - 20;

    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(bx, by, barW, barH);

    const hpPct = Math.max(0, this.hp / this.maxHp);
    ctx.fillStyle = '#e74c3c';
    ctx.shadowColor = '#e74c3c';
    ctx.shadowBlur = 8;
    ctx.fillRect(bx, by, barW * hpPct, barH);
    
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1;
    ctx.strokeRect(bx, by, barW, barH);

    ctx.fillStyle = '#fff';
    ctx.font = 'bold 9px system-ui, Arial';
    ctx.textAlign = 'center';
    ctx.shadowBlur = 0;
    ctx.fillText(`БОСС: ${this.hp}/${this.maxHp} HP`, this.x, by - 5);
    ctx.restore();
  }
}