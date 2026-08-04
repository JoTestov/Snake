/* ════════════════════════════════════════════
   ENEMY — класс врага
════════════════════════════════════════════ */
class Enemy {
  constructor(cw, ch, level) {
    this.cw = cw; this.ch = ch; this.level = level;
    const roll = Math.random();
    if      (level < 3)  this.type = 'normal';
    else if (level < 6)  this.type = roll < 0.15 ? 'fast' : 'normal';
    else if (level < 10) this.type = roll < 0.20 ? 'fast' : roll < 0.35 ? 'heavy' : 'normal';
    else                 this.type = roll < 0.20 ? 'fast' : roll < 0.35 ? 'heavy' : roll < 0.50 ? 'bomber' : 'normal';

    const stats = { normal:{sm:1.0,rm:1.0}, fast:{sm:1.3,rm:0.55}, heavy:{sm:0.55,rm:2.0}, bomber:{sm:1.2,rm:1.1} };
    const st = stats[this.type];
    this.baseSpeed = Math.min(CFG.baseEnemySpeed + level * CFG.enemySpeedInc, CFG.maxEnemySpeed) * st.sm;
    this.radius    = CFG.enemyR * st.rm;

    const a = Math.random() * Math.PI * 2;
    const d = Math.min(cw, ch) * 0.42;
    this.x = Math.max(this.radius, Math.min(cw - this.radius, cw/2 + Math.cos(a)*d));
    this.y = Math.max(this.radius, Math.min(ch - this.radius, ch/2 + Math.sin(a)*d));
    this.vx = 0; this.vy = 0; this.angle = 0;
    this.flankDir = Math.random() < 0.5 ? 1 : -1;
  }

  update(target, level, slowUntil, now) {
    const arenaSlowed = this._postArenaSlowUntil && this._postArenaSlowUntil > now;
    const spd = (slowUntil > now || arenaSlowed) ? this.baseSpeed * CFG.arenaSlowFactor : this.baseSpeed;
    const phase = level < 4 ? 'direct' : level < 8 ? 'predict' : 'flank';
    let tx = target.x, ty = target.y;

    if (phase === 'predict' && this.type !== 'heavy') {
      const lead = this.type === 'bomber' ? 12 : 18;
      tx = target.x + (target.vx || 0) * lead;
      ty = target.y + (target.vy || 0) * lead;
    } else if (phase === 'flank' && this.type === 'normal') {
      const dx0 = target.x-this.x, dy0 = target.y-this.y, d0 = Math.sqrt(dx0*dx0+dy0*dy0)||1;
      const fs = Math.min(1, (level-8)/4);
      tx = target.x + (-dy0/d0)*80*this.flankDir*fs;
      ty = target.y + ( dx0/d0)*80*this.flankDir*fs;
    }

    const dx = tx-this.x, dy = ty-this.y, d = Math.sqrt(dx*dx+dy*dy)||1;
    const steer = this.type==='fast'?0.18 : this.type==='heavy'?0.04 : 0.12;
    this.vx = this.vx*(1-steer) + (dx/d*spd)*steer;
    this.vy = this.vy*(1-steer) + (dy/d*spd)*steer;
    const vm = Math.sqrt(this.vx*this.vx+this.vy*this.vy)||1;
    if (vm > spd) { this.vx = this.vx/vm*spd; this.vy = this.vy/vm*spd; }
    this.x += this.vx; this.y += this.vy;
    this.x = ((this.x%this.cw)+this.cw)%this.cw;
    this.y = ((this.y%this.ch)+this.ch)%this.ch;
    this.angle += this.type === 'fast' ? 0.12 : 0.05;
  }

  onDeath(game) {
    if (this.type === 'bomber') {
      game.dangerZones.push({ x:this.x, y:this.y, r:CFG.enemyR*5, born:performance.now(), duration:2200 });
      for (let i = 0; i < 30; i++) {
        const a = Math.random()*Math.PI*2, s = 2+Math.random()*5;
        game.particles.push({x:this.x,y:this.y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,life:1,color:'#e67e22'});
      }
    }
  }

  draw(ctx, frozen, level) {
    const s = 1 + Math.sin(Date.now()/200)*0.08;
    const key = frozen ? this.type+'_frozen' : this.type;
    const sprite = Sprites.enemies[key];
    const half = sprite.width / 2;
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);
    ctx.scale(s, s);
    ctx.drawImage(sprite, -half, -half);
    ctx.restore();
  }
}