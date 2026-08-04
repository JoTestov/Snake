/* ════════════════════════════════════════════
   GAME — основной класс игры (update/draw)
════════════════════════════════════════════ */
class Game {
  constructor() {
    this.cw = 0; this.ch = 0; this.phase = 'idle';
    this.player = []; this.foods = []; this.enemies = [];
    this.obstacles = []; this.powerUps = []; this.particles = [];
    this.trail = []; this.dangerZones = []; this.comboPopups = [];
    this.score = 0; this.level = 0; this.startTime = 0;
    this.mouse = { x:0, y:0, vx:0, vy:0 };
    this.berserkMode = false; this.berserkEnd = 0;
    this.frozenUntil = 0; this.slowUntil = 0;
    this.nextPowerUpLevel = 5;
    this.lastTrailX = -999; this.lastTrailY = -999;
    this.growPop = 0; this.combo = 0; this.comboTime = 0; this.maxCombo = 0;
    this._arenaBanner = null;
    this._arenaTransition = null;
    this.arenaSlowUntil = 0;
    
    // Dynamic Screen Shake & Controls
    this.shake = 0;
    this.controlMode = 'mouse';
    this.keyDir = { x: 0, y: 0 };

    // Boss Battle variables
    this.boss = null;
    this.bossProjectiles = [];
    this.bossCoreFood = null;
    this.isMobile = false;
    this._hudDirty = false;
    this._lastScore = -1;
    this._lastLevel = -1;
    this._coreGraceUntil = 0;
  }

  resize() {
    const mob = window.innerWidth <= 600 || (window.innerHeight <= 480 && window.innerWidth > window.innerHeight);
    this.isMobile = mob;
    CFG.playerR = mob ? 5 : 7;
    CFG.obstacleSize = mob ? 16 : 22;
    this.cw = mob ? window.innerWidth : window.innerWidth - 200;
    this.ch = mob ? window.innerHeight - 64 : window.innerHeight;
    canvas.style.width  = this.cw + 'px'; canvas.style.height = this.ch + 'px';
    canvas.width  = this.cw * DPR;        canvas.height = this.ch * DPR;
    ctx.setTransform(1,0,0,1,0,0); ctx.scale(DPR, DPR);
    // Перестроить спрайты, зависящие от размера экрана
    Sprites.obstacle = Sprites.buildObstacle();
    Sprites.rebuildBg(this.cw, this.ch);
    spaceBg.init(this.cw, this.ch);
  }

  start(startLevel, startArena) {
    startLevel = startLevel || 0;
    this._startArena = startArena || 'open';
    this._arenaQueue = [];
    grid.clear();
    this.enemies    = [];
    this.obstacles  = []; this._buildArena();
    const _initSpawn = this._findSafeSpawn();
    this.player     = [{ x:_initSpawn.x, y:_initSpawn.y, r:CFG.playerR }];
    this.mouse      = { x:_initSpawn.x, y:_initSpawn.y, vx:0, vy:0 };
    this.foods      = Array.from({length:3}, () => this._spawnFood());
    this.powerUps   = []; this.particles = []; this.trail = [];
    this.dangerZones = []; this.comboPopups = [];
    this.score = 0; this.level = startLevel;
    this.berserkMode = false; this.berserkEnd = 0;
    this.frozenUntil = 0; this.slowUntil = 0;
    this.nextPowerUpLevel = Math.max(1, 5 - Math.floor(startLevel/2));
    this.lastTrailX = -999; this.lastTrailY = -999;
    this.growPop = 0; this.combo = 0; this.comboTime = 0; this.maxCombo = 0;
    this._arenaBanner = null;
    this._arenaTransition = null;
    this.arenaSlowUntil = 0;
    this.shake = 0;
    this.controlMode = 'mouse';
    this.keyDir = { x: 0, y: 0 };
    this.boss = null;
    this.bossProjectiles = [];
    this.bossCoreFood = null;
    this._coreGraceUntil = 0;
    this.startTime = performance.now();
    this.phase = 'playing';
    
    if (ui['h-testmode']) ui['h-testmode'].style.display = startLevel > 0 ? 'block' : 'none';
    this._updateHUD();
  }

  _startBossBattle(isTraining = false) {
    this.phase = 'playing';
    this.boss = new Boss(this.cw, this.ch, this.level, isTraining);
    this.bossProjectiles = [];
    this.bossCoreFood = null;
    this._coreGraceUntil = 0;
    this.obstacles = [];
    this.enemies = [];
    this.powerUps = [];
    this._arenaBanner = { text: isTraining ? '⚡ ТРЕНИРОВКА: БОСС' : '💀 БИТВА С БОССОМ!', life: 1 };
    Sound.play('boss');
    this.shake = 15;
  }

  _spawnNormalFood() {
    const color = `hsl(${Math.floor(Math.random()*360)},70%,60%)`;
    return { x:CFG.foodR+Math.random()*(this.cw-CFG.foodR*2), y:CFG.foodR+Math.random()*(this.ch-CFG.foodR*2), type:'normal', color, pulse:Math.random()*Math.PI*2, born:performance.now() };
  }

  _spawnFood() {
    const colors = { normal:`hsl(${Math.floor(Math.random()*360)},70%,60%)`, slow:'#5dade2', freeze:'#a569bd', berserk:'#f39c12' };
    const specialTypes = ['slow','slow','berserk','berserk','freeze'];
    const chance = Math.min(0.10 + this.level * 0.025, 0.40);
    const type = Math.random() < chance ? specialTypes[Math.floor(Math.random()*5)] : 'normal';
    return { x:CFG.foodR+Math.random()*(this.cw-CFG.foodR*2), y:CFG.foodR+Math.random()*(this.ch-CFG.foodR*2), type, color:colors[type], pulse:Math.random()*Math.PI*2, born:performance.now() };
  }

  _spawnObstacle() {
    return { x:Math.random()*(this.cw-CFG.obstacleSize), y:Math.random()*(this.ch-CFG.obstacleSize), spawnTime: performance.now() };
  }

  _arenaType(level) {
    if (level === 0 || (this._startArena && level < 10)) {
      const a = this._startArena || 'open';
      return a === 'random' ? this._randomArena() : a;
    }
    return this._nextRandomArena();
  }

  _randomArena() {
    const all = ['open','cross','maze','ring'];
    return all[Math.floor(Math.random() * all.length)];
  }

  _nextRandomArena() {
    if (!this._arenaQueue || this._arenaQueue.length === 0) {
      this._arenaQueue = ['open','cross','maze','ring'].sort(() => Math.random() - 0.5);
    }
    return this._arenaQueue.pop();
  }

  _findSafeSpawn() {
    const R = CFG.safeSpawnRadius;
    for (let attempt = 0; attempt < 200; attempt++) {
      const x = R + Math.random() * (this.cw - R * 2);
      const y = R + Math.random() * (this.ch - R * 2);
      const safe = this.obstacles.every(o => {
        const cx = o.x + CFG.obstacleSize / 2, cy = o.y + CFG.obstacleSize / 2;
        return Math.hypot(x - cx, y - cy) > R;
      });
      if (safe) return { x, y };
    }
    return { x: this.cw / 2, y: this.ch / 2 };
  }

  _triggerArenaTransition() {
    this._arenaTransition = {
      phase: 'fadeIn',
      alpha: 0,
      startTime: performance.now(),
      rebuilt: false,
    };
    this.phase = 'arenaTransition';
  }

  _buildArena() {
    this.obstacles = [];
    const s = CFG.obstacleSize, cw = this.cw, ch = this.ch;
    const mob = this.isMobile;
    const type = this._arenaType(this.level);
    const safe = mob ? 55 : 80;
    const minDim = Math.min(cw, ch);
    const cx = cw/2, cy = ch/2;

    const addRect = (x,y) => {
      const o = { x:x-s/2, y:y-s/2, spawnTime: performance.now() };
      const distToCenter = Math.hypot(o.x+s/2-cx, o.y+s/2-cy);
      if (distToCenter > safe) this.obstacles.push(o);
    };

    if (type === 'open') {
      const count = mob ? 3 : 5;
      for (let i=0;i<count;i++) this.obstacles.push(this._spawnObstacle());
    } else if (type === 'cross') {
      const arms = mob ? 4 : 6;
      const step = Math.max(42, minDim * (mob ? 0.14 : 0.11));
      for (let i=-arms;i<=arms;i++) {
        addRect(cx + i*step, cy);
        addRect(cx, cy + i*step);
      }
    } else if (type === 'maze') {
      const rows = mob ? [[0.3,'h'],[0.65,'v']] : [[0.25,'h'],[0.5,'v'],[0.75,'h']];
      const spacing = Math.max(48, minDim * (mob ? 0.16 : 0.14));
      rows.forEach(([frac, dir]) => {
        const count = dir==='h' ? Math.floor(cw/spacing) : Math.floor(ch/spacing);
        const gap = Math.floor(Math.random()*count);
        for (let i=0;i<count;i++) {
          if (i===gap || i===gap+1) continue;
          if (dir==='h') addRect(i*spacing+spacing/2, ch*frac);
          else           addRect(cw*frac, i*spacing+spacing/2);
        }
      });
    } else if (type === 'ring') {
      const R = minDim * (mob ? 0.32 : 0.28);
      const count = mob ? 10 : 16;
      for (let i=0;i<count;i++) {
        const a = (i/count)*Math.PI*2;
        addRect(cx+Math.cos(a)*R, cy+Math.sin(a)*R);
      }
      const extras = mob ? 2 : 4;
      for (let i=0;i<extras;i++) this.obstacles.push(this._spawnObstacle());
    }

    const names = { open:'🌿 Открытое поле', cross:'✚ Крест', maze:'🧩 Лабиринт', ring:'⭕ Кольцо' };
    this._arenaBanner = { text: names[type], life: 1 };
  }

  _spawnPowerUp(type) {
    if (this.powerUps.length >= 2) return;
    this.powerUps.push({ x:CFG.bombRadius+Math.random()*(this.cw-CFG.bombRadius*2), y:CFG.bombRadius+Math.random()*(this.ch-CFG.bombRadius*2), type, angle:0, pulse:Math.random()*Math.PI*2 });
  }

  _circleHit(ax,ay,ar,bx,by,br) { const dx=ax-bx,dy=ay-by; return dx*dx+dy*dy<(ar+br)*(ar+br); }
  _rectHit(px,py,pr,rx,ry,rw,rh) { const cx=Math.max(rx,Math.min(px,rx+rw)),cy=Math.max(ry,Math.min(py,ry+rh)),dx=px-cx,dy=py-cy; return dx*dx+dy*dy<pr*pr; }
  _wrap(x, y) { return { x:((x%this.cw)+this.cw)%this.cw, y:((y%this.ch)+this.ch)%this.ch }; }
  _addParticles(x,y,color) { for(let i=0;i<CFG.particleCount;i++){const a=Math.random()*Math.PI*2,s=1+Math.random()*3;this.particles.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,life:1,color});} }

  _enemyBaseScore(e) {
    return { normal:1, fast:2, bomber:3, heavy:5 }[e.type] || 1;
  }

  _killEnemy(e, method) {
    const base = this._enemyBaseScore(e);
    const mult = { berserk:2, freeze:1, bomb:1.5, killall:1 }[method] || 1;
    const pts  = Math.round(base * mult);
    const colors = { berserk:'#f39c12', freeze:'#5dade2', bomb:'#e74c3c', killall:'#2ecc71' };
    if (pts > 0) {
      this.score += pts;
      this.comboPopups.push({ x:e.x, y:e.y-14, text:`+${pts}`, color:colors[method], life:1, vy:-1.4 });
    }
    this._addParticles(e.x, e.y, colors[method]);
    e.onDeath(this);
    this._updateHUD();
  }

  _activateBomb(x, y) {
    Sound.play('bomb');
    this.shake = 12;
    const r = Math.min(this.cw, this.ch) * 0.28;
    let killed = 0;
    this.enemies = this.enemies.filter(e => {
      if (e.type === 'heavy') return true;
      const dx=e.x-x, dy=e.y-y;
      if (dx*dx+dy*dy <= r*r) { this._killEnemy(e, 'bomb'); killed++; return false; }
      return true;
    });
    if (killed > 1) {
      const bonus = (killed-1)*2;
      this.score += bonus;
      this.comboPopups.push({ x, y:y-30, text:`Комбо бомба! +${bonus}`, color:'#e74c3c', life:1.5, vy:-0.8 });
      this._updateHUD();
    }
    for (let i=0;i<50;i++){const a=Math.random()*Math.PI*2,s=2+Math.random()*6;this.particles.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,life:1,color:'#e74c3c'});}
  }

  _applyFood(food) {
    const now = performance.now();
    this.growPop = now;

    if (now - this.comboTime < CFG.comboWindow) this.combo = Math.min(this.combo+1, CFG.comboMax);
    else this.combo = 1;
    this.comboTime = now;
    if (this.combo > this.maxCombo) this.maxCombo = this.combo;

    const gained = this.combo;
    this.score += gained;

    const head = this.player[0];
    this.comboPopups.push({
      x:head.x, y:head.y - CFG.playerR - 10,
      text: this.combo >= 2 ? `×${this.combo} +${gained}` : `+${gained}`,
      color: this.combo>=4?'#f39c12':this.combo>=2?'#2ecc71':'#fff',
      life:1, vy:-1.2
    });

    if (food.type === 'normal') {
      Sound.play(this.combo >= 2 ? 'combo' : 'eat');
    } else {
      Sound.play(food.type);
      this.shake = 6;
    }

    if (food.type==='slow')   this.slowUntil = now + CFG.slowDuration;
    if (food.type==='freeze') this.frozenUntil = now + CFG.freezeDuration;
    if (food.type==='berserk') {
      this.berserkMode = true; this.berserkEnd = now + CFG.berserkDuration;
      ui['berserk-bar-wrap'].style.display = 'block';
    }

    if (this.score > 0 && this.score % CFG.levelUpInterval === 0) {
      this.level++;
      if (this.level % 10 === 0 && this.level > 0) {
        this._startBossBattle(false);
      } else {
        Sound.play('levelup');
        if (this.level === this.nextPowerUpLevel) {
          const step = Math.max(2, Math.floor(Math.random()*3) + Math.max(2, 5-Math.floor(this.level/3)));
          this.nextPowerUpLevel += step;
          if (this.powerUps.length < 2) this._spawnPowerUp(Math.random()<0.5?'bomb':'killall');
        }
      }
    }
    this._updateHUD();
  }

  _updateHUD() {
    // Батчинг: помечаем HUD «грязным» и обновляем DOM один раз в конце update()
    this._hudDirty = true;
  }

  _flushHUD() {
    if (!this._hudDirty) return;
    this._hudDirty = false;
    if (this._lastScore === this.score && this._lastLevel === this.level) return;
    this._lastScore = this.score;
    this._lastLevel = this.level;
    ui['h-score'].textContent = this.score;
    ui['h-level'].textContent = this.level;
    const phase = this.level<4?'🔴 простые':this.level<8?'🟠 умные':'🔺 охотники';
    if (ui['h-phase']) ui['h-phase'].textContent = phase;
  }

  _die() {
    Sound.play('death');
    Sound.stopAmbient();
    this.shake = 16;
    this.phase = 'dying';
    const c = ui['game-container'];
    c.classList.add('flash-death'); setTimeout(()=>c.classList.remove('flash-death'), 450);

    this.player.filter(seg => !seg._exploded).forEach((seg, i) => {
      const delay = i * 18;
      setTimeout(() => {
        if (!seg._exploded) {
          seg._exploded = true;
          const hue = (i * 14) % 360;
          const color = this.berserkMode ? 'gold' : `hsl(${hue},80%,55%)`;
          for (let k = 0; k < 8; k++) {
            const a = Math.random()*Math.PI*2, s = 1.5+Math.random()*4;
            this.particles.push({x:seg.x,y:seg.y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,life:1,color});
          }
        }
      }, delay);
    });

    const totalDelay = Math.min(this.player.length * 18 + 200, 800);
    setTimeout(() => {
      this.phase = 'dead';
      this.player = [];
      saveResult(this.score, this.level, Math.floor((performance.now()-this.startTime)/1000), this.maxCombo);
      showOverlay('dead', this);
    }, totalDelay);
  }

  update(now) {
    // Анимация космического фона (всегда)
    spaceBg.update(1);

    if (this.phase === 'dying') {
      this.particles = this.particles.filter(p=>{p.x+=p.vx;p.y+=p.vy;p.vy+=0.05;p.life-=0.022;return p.life>0;});
      return;
    }

    if (this.shake > 0) this.shake -= 0.8;
    if (this.shake < 0) this.shake = 0;

    // Alternative Keyboard & Joystick Steering
    if ((this.controlMode === 'keyboard' || this.controlMode === 'joystick') && (this.keyDir.x !== 0 || this.keyDir.y !== 0)) {
      const kSpd = 4.5 + Math.min(this.level * 0.15, 3.5);
      this.mouse.x += this.keyDir.x * kSpd;
      this.mouse.y += this.keyDir.y * kSpd;
      this.mouse.x = Math.max(0, Math.min(this.cw, this.mouse.x));
      this.mouse.y = Math.max(0, Math.min(this.ch, this.mouse.y));
    }

    if (this.phase === 'arenaTransition') {
      const tr = this._arenaTransition;
      const elapsed = now - tr.startTime;
      const { arenaFadeIn, arenaHold, arenaFadeOut } = CFG;
      const total = arenaFadeIn + arenaHold + arenaFadeOut;

      if (elapsed < arenaFadeIn) {
        tr.alpha = elapsed / arenaFadeIn;
        tr.phase = 'fadeIn';
      } else if (elapsed < arenaFadeIn + arenaHold) {
        tr.alpha = 1;
        tr.phase = 'hold';
        if (!tr.rebuilt) {
          tr.rebuilt = true;
          this._buildArena();
          const spawn = this._findSafeSpawn();
          this.player = this.player.map(() => ({ x: spawn.x, y: spawn.y, r: CFG.playerR }));
          this.mouse.x = spawn.x; this.mouse.y = spawn.y;
          this.arenaSlowUntil = now + CFG.arenaSlowDuration;
          this.enemies.forEach(e => { e._postArenaSlowUntil = now + CFG.arenaSlowDuration; });
        }
      } else if (elapsed < total) {
        tr.alpha = 1 - (elapsed - arenaFadeIn - arenaHold) / arenaFadeOut;
        tr.phase = 'fadeOut';
      } else {
        tr.alpha = 0;
        tr.phase = 'done';
        this._arenaTransition = null;
        this.phase = 'playing';
      }

      this.particles = this.particles.filter(p => { p.x+=p.vx; p.y+=p.vy; p.vy+=0.05; p.life-=0.022; return p.life>0; });
      this.comboPopups = this.comboPopups.filter(p => { p.y+=p.vy; p.life-=0.025; return p.life>0; });
      return;
    }

    if (this.phase !== 'playing') return;

    if (this.berserkMode && now > this.berserkEnd) {
      this.berserkMode = false;
      ui['berserk-bar-wrap'].style.display = 'none';
    }
    if (this.berserkMode) {
      const t = 1 - (now-(this.berserkEnd-CFG.berserkDuration))/CFG.berserkDuration;
      ui['berserk-bar'].style.transform = `scaleX(${Math.max(0,t)})`;
    }
    if (this.frozenUntil > now) {
      ui['freeze-bar-wrap'].style.display = 'block';
      ui['freeze-bar'].style.transform = `scaleX(${Math.max(0,(this.frozenUntil-now)/CFG.freezeDuration)})`;
    } else ui['freeze-bar-wrap'].style.display = 'none';

    if (this.slowUntil > now) {
      ui['slow-bar-wrap'].style.display = 'block';
      ui['slow-bar'].style.transform = `scaleX(${Math.max(0,(this.slowUntil-now)/CFG.slowDuration)})`;
    } else ui['slow-bar-wrap'].style.display = 'none';

    if (this.combo > 0 && now - this.comboTime > CFG.comboWindow) this.combo = 0;

    const pos  = this._wrap(this.mouse.x, this.mouse.y);
    const head = { x:pos.x, y:pos.y, r:CFG.playerR };
    if (now - this.growPop < CFG.growPopDuration) {
      const t = 1-(now-this.growPop)/CFG.growPopDuration;
      head.r = CFG.playerR*(1+0.6*Math.sin(t*Math.PI));
    }
    this.player.unshift(head);
    if (this.player.length > this.score + 1) this.player.pop();

    const dtx=this.mouse.x-this.lastTrailX, dty=this.mouse.y-this.lastTrailY;
    if (Math.sqrt(dtx*dtx+dty*dty) > CFG.trailSpacing) {
      this.trail.push({x:this.mouse.x,y:this.mouse.y,age:0});
      this.lastTrailX=this.mouse.x; this.lastTrailY=this.mouse.y;
    }
    for (let i=this.trail.length-1;i>=0;i--) { this.trail[i].age++; if(this.trail[i].age>=CFG.trailMaxAge)this.trail.splice(i,1); }

    const inBerserk = this.berserkMode;
    if (!inBerserk) {
      for (const o of this.obstacles) {
        if (now - (o.spawnTime || 0) < CFG.obstacleSpawnDuration) continue;
        if (this._rectHit(head.x,head.y,CFG.playerR,o.x,o.y,CFG.obstacleSize,CFG.obstacleSize)) { this._die(); return; }
      }
      const nowFrozen = now < this.frozenUntil;
      let died = false;
      this.enemies = this.enemies.filter(e => {
        if (!this._circleHit(head.x,head.y,CFG.playerR,e.x,e.y,e.radius)) return true;
        if (nowFrozen) {
          if (e.type !== 'heavy') { this._killEnemy(e, 'freeze'); return false; }
          return true;
        }
        died = true; return true;
      });
      if (died) { this._die(); return; }
    } else {
      this.enemies = this.enemies.filter(e => {
        if (!this._circleHit(head.x,head.y,CFG.playerR*1.2,e.x,e.y,e.radius)) return true;
        const isFrozen = now < this.frozenUntil;
        if (!isFrozen) { this._killEnemy(e, 'berserk'); }
        else { this._addParticles(e.x,e.y,'#5dade2'); e.onDeath(this); }
        return false;
      });
      this.obstacles = this.obstacles.filter(o => {
        if (now - (o.spawnTime || 0) < CFG.obstacleSpawnDuration) return true;
        if (!this._rectHit(head.x,head.y,CFG.playerR,o.x,o.y,CFG.obstacleSize,CFG.obstacleSize)) return true;
        this.score += 3;
        Sound.play('eat');
        this.shake = 5;
        this.comboPopups.push({x:o.x+CFG.obstacleSize/2,y:o.y-10,text:'+3',color:'#f39c12',life:1,vy:-1.2});
        this._addParticles(o.x+CFG.obstacleSize/2,o.y+CFG.obstacleSize/2,'#f39c12'); this._updateHUD(); return false;
      });
    }

    // Boss Core Spawning and Collision (проверяем ПЕРВЫМИ — ядро безопасно)
    let coreCollected = false;
    if (this.boss) {
      if (!this.bossCoreFood) {
        let spawnPos = this._findSafeSpawn();
        let attempts = 0;
        while (Math.hypot(spawnPos.x - this.boss.x, spawnPos.y - this.boss.y) < 180 && attempts < 50) {
          spawnPos = this._findSafeSpawn();
          attempts++;
        }
        this.bossCoreFood = { x: spawnPos.x, y: spawnPos.y, r: 8, pulse: Math.random() * Math.PI };
        // Очистить врагов и снаряды вокруг ядра при спавне
        const safeR = 120;
        this.enemies = this.enemies.filter(e => {
          if (Math.hypot(e.x - spawnPos.x, e.y - spawnPos.y) < safeR) {
            this._addParticles(e.x, e.y, '#5dade2');
            return false;
          }
          return true;
        });
        this.bossProjectiles = this.bossProjectiles.filter(p => Math.hypot(p.x - spawnPos.x, p.y - spawnPos.y) >= safeR);
      }

      // Постоянно держим зону вокруг ядра чистой от врагов и снарядов
      if (this.bossCoreFood) {
        const clearR = 80;
        this.enemies = this.enemies.filter(e => {
          if (Math.hypot(e.x - this.bossCoreFood.x, e.y - this.bossCoreFood.y) < clearR) {
            this._addParticles(e.x, e.y, '#5dade2');
            return false;
          }
          return true;
        });
        this.bossProjectiles = this.bossProjectiles.filter(p => Math.hypot(p.x - this.bossCoreFood.x, p.y - this.bossCoreFood.y) >= clearR);
      }

      if (this.bossCoreFood && this._circleHit(head.x, head.y, CFG.playerR, this.bossCoreFood.x, this.bossCoreFood.y, this.bossCoreFood.r)) {
        this._addParticles(this.bossCoreFood.x, this.bossCoreFood.y, '#00f0ff');
        this.boss.damage(1, this, true); // ignoreCooldown — каждое ядро гарантированно наносит урон
        this.bossCoreFood = null;
        this.score += 5;
        this._updateHUD();
        coreCollected = true;
        this._coreGraceUntil = now + 1000; // grace period после сбора ядра
      }
    }

    // Безопасная зона: рядом с ядром или сразу после его сбора — игрок неуязвим
    const nearCore = (this.bossCoreFood && Math.hypot(head.x - this.bossCoreFood.x, head.y - this.bossCoreFood.y) < 70) || (now < this._coreGraceUntil);
    const safeFromDeath = coreCollected || nearCore;

    // Boss damage checks (тело босса)
    if (this.boss) {
      if (this.berserkMode) {
        if (this._circleHit(head.x, head.y, CFG.playerR, this.boss.x, this.boss.y, this.boss.radius)) {
          this.boss.damage(1, this);
        }
      } else if (!safeFromDeath) {
        if (this._circleHit(head.x, head.y, CFG.playerR, this.boss.x, this.boss.y, this.boss.radius - 5)) {
          this._die();
          return;
        }
      }
    }

    this.dangerZones = this.dangerZones.filter(z => {
      if (now - z.born > z.duration) return false;
      if (!inBerserk && !safeFromDeath) {
        const dx=head.x-z.x,dy=head.y-z.y;
        if (dx*dx+dy*dy < z.r*z.r) { this._die(); return false; }
      }
      return true;
    });
    if (this.phase === 'dead') return;

    // Update Boss Projectiles
    if (this.bossProjectiles.length > 0) {
      this.bossProjectiles = this.bossProjectiles.filter(p => {
        p.x += p.vx; p.y += p.vy;
        if (p.x < 0 || p.x > this.cw || p.y < 0 || p.y > this.ch) return false;
        
        if (this._circleHit(head.x, head.y, CFG.playerR, p.x, p.y, p.r)) {
          if (this.berserkMode) {
            Sound.play('eat');
            this.score += 1;
            this._addParticles(p.x, p.y, '#e74c3c');
            return false;
          } else if (!safeFromDeath) {
            this._die();
            return false;
          }
        }
        return true;
      });
    }

    // General food checks (regular foods active alongside Boss core food)
    const spoilTime = Math.max(10000, 18000 - this.level*800);
    const maxSpecial = this.level<4?1:this.level<8?2:3;
    let sc = 0;
    this.foods = this.foods.map(food => {
      if (food.type !== 'normal') {
        if (now - food.born > spoilTime) return this._spawnNormalFood();
        sc++;
        if (sc > maxSpecial) return this._spawnNormalFood();
      }
      return food;
    });

    this.foods.forEach((food, i) => {
      food.pulse += CFG.buffs.foodPulseSpeed;
      if (this._circleHit(head.x,head.y,CFG.playerR,food.x,food.y,CFG.foodR)) {
        this._addParticles(food.x,food.y,food.color);
        this._applyFood(food);
        this.foods[i] = this._spawnFood();
      }
    });

    this.powerUps = this.powerUps.filter(pu => {
      pu.pulse = (pu.pulse||0) + CFG.buffs.puPulseSpeed;
      if (!this._circleHit(head.x,head.y,CFG.playerR,pu.x,pu.y,CFG.bombRadius/2)) return true;
      if (pu.type==='bomb') this._activateBomb(pu.x,pu.y);
      else if (pu.type==='killall') {
        Sound.play('killall');
        this.shake = 10;
        this._addParticles(head.x,head.y,'#2ecc71');
        let killed = 0;
        this.enemies = this.enemies.filter(e => {
          if (e.type==='heavy') return true;
          this._killEnemy(e, 'killall'); killed++; return false;
        });
        if (killed > 2) {
          const bonus = (killed-2)*3;
          this.score += bonus;
          this.comboPopups.push({ x:head.x, y:head.y-40, text:`Истребление! +${bonus}`, color:'#2ecc71', life:2, vy:-0.6 });
          this._updateHUD();
        }
      }
      return false;
    });

    this.comboPopups = this.comboPopups.filter(p => { p.y+=p.vy; p.life-=0.025; return p.life>0; });
    this.particles = this.particles.filter(p => { p.x+=p.vx; p.y+=p.vy; p.vy+=0.05; p.life-=0.022; return p.life>0; });

    // Update Boss or general enemies
    if (this.boss) {
      this.boss.update(this, now);
    } else {
      if (!(now < this.frozenUntil)) this.enemies.forEach(e => e.update(this.mouse, this.level, this.slowUntil, now));
    }

    const targetFood = Math.min(3 + Math.floor(this.level/3), 6);
    while (this.foods.length < targetFood) this.foods.push(this._spawnFood());
    
    // Disable random obstacles & enemy spawns during boss fights
    if (!this.boss) {
      const puChance = Math.min(0.003 + this.level*0.0003, 0.008);
      if (this.powerUps.length < 2 && Math.random() < puChance) this._spawnPowerUp(Math.random()<0.5?'bomb':'killall');
      if (Math.random() < CFG.obstacleSpawnChance) this.obstacles.push(this._spawnObstacle());
      if (Math.random() < 0.005) this.enemies.push(new Enemy(this.cw, this.ch, this.level));
    }

    ui['h-timer'].textContent = fmt(Math.floor((now-this.startTime)/1000));
    this._flushHUD();
  }

  draw(now) {
    ctx.save();
    ctx.clearRect(0,0,this.cw,this.ch);

    if (this.shake > 0) {
      const dx = (Math.random() - 0.5) * this.shake;
      const dy = (Math.random() - 0.5) * this.shake;
      ctx.translate(dx, dy);
    }

    // Космический фон
    spaceBg.draw(ctx);

    // Тени от игровых объектов
    const shadowObjects = [];
    if (this.player.length > 0) {
      shadowObjects.push({ x: this.player[0].x, y: this.player[0].y, r: this.player[0].r || CFG.playerR });
    }
    this.enemies.forEach(e => shadowObjects.push({ x: e.x, y: e.y, r: e.radius }));
    this.foods.forEach(f => shadowObjects.push({ x: f.x, y: f.y, r: CFG.foodR }));
    this.obstacles.forEach(o => shadowObjects.push({ x: o.x + CFG.obstacleSize/2, y: o.y + CFG.obstacleSize/2, r: CFG.obstacleSize/2 }));
    spaceBg.drawShadows(ctx, shadowObjects);

    // Trail
    this.trail.forEach(t => {
      const p=t.age/CFG.trailMaxAge, a=(1-p)*0.2, r=3.5*(1-p*.6);
      ctx.beginPath(); ctx.arc(t.x,t.y,r,0,Math.PI*2);
      ctx.fillStyle = this.berserkMode ? `rgba(243,156,18,${a})` : `rgba(100,220,120,${a})`;
      ctx.fill();
    });

    // Snake
    const frozen = now < this.frozenUntil;
    this.player.forEach((seg, i) => {
      const isHead = i===0, baseR = seg.r||CFG.playerR;
      const taperFactor = isHead ? 1 : Math.max(0.35, 1 - (i / this.player.length) * 0.55);
      const r = baseR * taperFactor;

      ctx.save();
      if (this.berserkMode) { ctx.fillStyle='gold'; ctx.shadowColor='gold'; ctx.shadowBlur=isHead?22:10; }
      else if (frozen && i>0) { ctx.fillStyle=`hsl(${(i*14)%360},60%,70%)`; ctx.shadowColor='#5dade2'; ctx.shadowBlur=4; }
      else { ctx.fillStyle=`hsl(${(i*14)%360},80%,55%)`; if(isHead){ctx.shadowColor=ctx.fillStyle;ctx.shadowBlur=12;} }
      
      ctx.beginPath(); ctx.arc(seg.x,seg.y,r,0,Math.PI*2); ctx.fill();
      if (isHead) {
        ctx.fillStyle='rgba(0,0,0,.6)';
        ctx.beginPath(); ctx.arc(seg.x+r*.35,seg.y-r*.3,r*.22,0,Math.PI*2); ctx.fill();
        ctx.beginPath(); ctx.arc(seg.x-r*.35,seg.y-r*.3,r*.22,0,Math.PI*2); ctx.fill();
        ctx.fillStyle='#fff';
        ctx.beginPath(); ctx.arc(seg.x+r*.38,seg.y-r*.32,r*.1,0,Math.PI*2); ctx.fill();
        ctx.beginPath(); ctx.arc(seg.x-r*.32,seg.y-r*.32,r*.1,0,Math.PI*2); ctx.fill();
      }
      ctx.restore();
    });

    // Combo badge
    if (this.combo >= 2 && this.player.length > 0) {
      const head = this.player[0];
      const alpha = Math.max(0.4, (CFG.comboWindow-(now-this.comboTime))/CFG.comboWindow);
      ctx.save(); ctx.globalAlpha=alpha;
      ctx.font = `bold ${12+this.combo*2}px system-ui, Arial`; ctx.textAlign='center';
      const cc = this.combo>=4?'#f39c12':this.combo>=3?'#e67e22':'#2ecc71';
      ctx.fillStyle=cc; ctx.shadowColor=cc; ctx.shadowBlur=14;
      ctx.fillText(`КОМБО ×${this.combo}`, head.x, head.y-CFG.playerR-18);
      ctx.restore();
    }

    // Combo popups
    this.comboPopups.forEach(p => {
      ctx.save(); ctx.globalAlpha=p.life;
      ctx.font=`bold ${p.text.length>3?14:18}px system-ui, Arial`; ctx.textAlign='center';
      ctx.fillStyle=p.color; ctx.shadowColor=p.color; ctx.shadowBlur=10;
      ctx.fillText(p.text, p.x, p.y); ctx.restore();
    });

    // Danger zones
    this.dangerZones.forEach(z => {
      const age=now-z.born, t=age/z.duration, alpha=(1-t)*0.35;
      const pR = z.r*(0.85+Math.sin(age/120)*0.15);
      ctx.save();
      ctx.beginPath(); ctx.arc(z.x,z.y,pR,0,Math.PI*2);
      const grad=ctx.createRadialGradient(z.x,z.y,0,z.x,z.y,pR);
      grad.addColorStop(0,`rgba(255,120,0,${alpha*.8})`); grad.addColorStop(1,`rgba(255,60,0,0)`);
      ctx.fillStyle=grad; ctx.fill();
      ctx.strokeStyle=`rgba(255,150,0,${alpha*1.5})`; ctx.lineWidth=2; ctx.setLineDash([8,6]); ctx.stroke(); ctx.setLineDash([]);
      ctx.restore();
    });

    // Enemies
    this.enemies.forEach(e => e.draw(ctx, now<this.frozenUntil, this.level));

    // Boss Core Food Drawing
    if (this.boss && this.bossCoreFood) {
      const food = this.bossCoreFood;
      food.pulse += 0.08;
      const pulse = 1 + Math.sin(food.pulse) * 0.25;
      ctx.save();
      ctx.translate(food.x, food.y);
      ctx.scale(pulse, pulse);
      ctx.fillStyle = '#00f0ff';
      ctx.shadowColor = '#00f0ff';
      ctx.shadowBlur = 24;

      ctx.rotate(food.pulse * 0.5);
      ctx.beginPath();
      ctx.moveTo(0, -8);
      ctx.lineTo(8, 0);
      ctx.lineTo(0, 8);
      ctx.lineTo(-8, 0);
      ctx.closePath();
      ctx.fill();
      
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();

      ctx.save();
      ctx.fillStyle = '#00f0ff';
      ctx.font = 'bold 10px system-ui, Arial';
      ctx.textAlign = 'center';
      ctx.shadowColor = '#00f0ff';
      ctx.shadowBlur = 8;
      ctx.fillText('ЯДРО БОССА', food.x, food.y + 18);
      ctx.restore();
    }

    // Boss Projectiles Drawing
    if (this.bossProjectiles.length > 0) {
      this.bossProjectiles.forEach(p => {
        ctx.save();
        ctx.fillStyle = '#ff3333';
        ctx.shadowColor = '#ff3333';
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });
    }

    // Boss Core Model Drawing
    if (this.boss) {
      this.boss.draw(ctx);
    }

    // Obstacles (3D-кристаллы с анимацией появления)
    const obsSprite = Sprites.obstacle;
    const obsHalf = obsSprite.width / 2;
    this.obstacles.forEach(o => {
      const age = now - (o.spawnTime || 0);
      const churnDur = CFG.obstacleChurnDuration;
      const spawnDur = CFG.obstacleSpawnDuration;
      const cx = o.x + CFG.obstacleSize/2;
      const cy = o.y + CFG.obstacleSize/2;

      if (age < churnDur) {
        // Фаза 1: Бурление — мерцающее облако
        const churnProgress = age / churnDur;
        const churnAlpha = 0.3 + 0.4 * Math.sin(age * 0.05);
        ctx.save();
        ctx.globalAlpha = churnAlpha;
        const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, CFG.obstacleSize);
        grad.addColorStop(0, 'rgba(150,160,220,0.6)');
        grad.addColorStop(0.5, 'rgba(100,110,180,0.3)');
        grad.addColorStop(1, 'rgba(100,110,180,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, cy, CFG.obstacleSize * (0.5 + churnProgress * 0.5), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Частицы бурления
        if (Math.random() < 0.3) {
          const a = Math.random() * Math.PI * 2;
          const r = Math.random() * CFG.obstacleSize * 0.5;
          this.particles.push({
            x: cx + Math.cos(a) * r,
            y: cy + Math.sin(a) * r,
            vx: Math.cos(a) * 0.5,
            vy: Math.sin(a) * 0.5 - 0.5,
            life: 0.5,
            color: '#aabbff'
          });
        }
      } else if (age < spawnDur) {
        // Фаза 2: Рост — масштаб 0→1
        const growProgress = (age - churnDur) / (spawnDur - churnDur);
        const scale = growProgress;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(scale, scale);
        ctx.drawImage(obsSprite, -obsHalf, -obsHalf);
        ctx.restore();
      } else {
        // Фаза 3: Готово
        ctx.drawImage(obsSprite, cx - obsHalf, cy - obsHalf);
      }
    });

    // Food
    const foodLabels = { slow:'Замедлить', freeze:'Заморозка', berserk:'Берсерк' };
    const b = CFG.buffs;
    this.foods.forEach(food => {
      const pulse = 1+Math.sin(food.pulse)*b.foodPulseScale;
      ctx.save(); ctx.translate(food.x,food.y); ctx.scale(pulse,pulse);
      ctx.fillStyle=food.color; ctx.shadowColor=food.color;
      if (food.type==='normal') {
        ctx.shadowBlur=6; ctx.beginPath(); ctx.arc(0,0,CFG.foodR,0,Math.PI*2); ctx.fill();
      } else {
        const sprite = Sprites.food[food.type];
        const half = sprite.width / 2;
        ctx.drawImage(sprite, -half, -half);
      }
      ctx.restore();
      if (food.type!=='normal' && foodLabels[food.type]) {
        // Подпись рисуется ПОВЕРХ иконки (labelOffsetY=0 → по центру), с обводкой для читаемости
        ctx.save();
        ctx.font=`bold ${b.labelFontSize}px system-ui, Arial`;
        ctx.textAlign='center'; ctx.textBaseline='middle';
        ctx.lineWidth=b.labelOutlineWidth; ctx.strokeStyle='rgba(0,0,0,0.85)';
        ctx.strokeText(foodLabels[food.type], food.x, food.y+b.labelOffsetY);
        ctx.fillStyle=food.color; ctx.shadowColor=food.color; ctx.shadowBlur=8;
        ctx.fillText(foodLabels[food.type], food.x, food.y+b.labelOffsetY);
        ctx.restore();
      }
      if (food.type!=='normal') {
        const age=now-food.born, spoil=Math.max(10000,18000-this.level*800), left=1-age/spoil;
        if (left < 0.5) {
          ctx.save(); ctx.strokeStyle=`rgba(255,255,255,${left*0.6})`; ctx.lineWidth=2;
          ctx.beginPath(); ctx.arc(food.x,food.y,CFG.bombRadius*.55,-(Math.PI/2),(Math.PI*2*left)-(Math.PI/2));
          ctx.stroke(); ctx.restore();
        }
      }
    });

    // Power-ups
    const puColors={bomb:'#e74c3c',killall:'#2ecc71'}, puLabels={bomb:'Бомба',killall:'Убить всех'};
    this.powerUps.forEach(pu => {
      pu.pulse=(pu.pulse||0)+b.puPulseSpeed;
      const scale=1+Math.sin(pu.pulse)*b.puPulseScale, c=puColors[pu.type]||'#fff';
      ctx.save(); ctx.translate(pu.x,pu.y); ctx.scale(scale,scale);
      const sprite = Sprites.powerups[pu.type];
      const half = sprite.width / 2;
      ctx.drawImage(sprite, -half, -half);
      ctx.restore();
      // Подпись рисуется ПОВЕРХ иконки (labelOffsetY=0 → по центру), с обводкой для читаемости
      ctx.save(); ctx.font=`bold ${b.labelFontSize}px system-ui, Arial`; ctx.textAlign='center'; ctx.textBaseline='middle';
      ctx.lineWidth=b.labelOutlineWidth; ctx.strokeStyle='rgba(0,0,0,0.85)';
      ctx.strokeText(puLabels[pu.type]||'', pu.x, pu.y+b.labelOffsetY);
      ctx.fillStyle=c; ctx.shadowColor=c; ctx.shadowBlur=8;
      ctx.fillText(puLabels[pu.type]||'', pu.x, pu.y+b.labelOffsetY); ctx.restore();
    });

    // Particles
    this.particles.forEach(p => { ctx.globalAlpha=p.life*.9; ctx.fillStyle=p.color; ctx.beginPath(); ctx.arc(p.x,p.y,2.5,0,Math.PI*2); ctx.fill(); });
    ctx.globalAlpha=1;

    // Arena transition overlay
    if (this._arenaTransition && this._arenaTransition.alpha > 0) {
      const tr = this._arenaTransition;
      ctx.save();
      ctx.globalAlpha = tr.alpha * 0.82;
      ctx.fillStyle = '#0a0a15';
      ctx.fillRect(0, 0, this.cw, this.ch);
      ctx.restore();

      if (tr.phase === 'hold' || tr.phase === 'fadeOut') {
        const bannerAlpha = tr.phase === 'hold' ? 1 : tr.alpha;
        ctx.save();
        ctx.globalAlpha = bannerAlpha;
        ctx.textAlign = 'center';
        ctx.font = 'bold 13px system-ui, Arial';
        ctx.fillStyle = '#7ecfff';
        ctx.shadowColor = '#7ecfff';
        ctx.shadowBlur = 24;
        ctx.fillText('НОВАЯ АРЕНА', this.cw / 2, this.ch / 2 - 32);
        ctx.font = 'bold 30px system-ui, Arial';
        ctx.fillStyle = '#ffffff';
        ctx.shadowColor = '#5dade2';
        ctx.shadowBlur = 40;
        ctx.fillText(this._arenaBanner ? this._arenaBanner.text : '', this.cw / 2, this.ch / 2 + 10);
        ctx.font = '12px system-ui, Arial';
        ctx.fillStyle = 'rgba(180,210,255,0.75)';
        ctx.shadowBlur = 0;
        ctx.fillText('Уровень ' + this.level, this.cw / 2, this.ch / 2 + 40);
        ctx.restore();
      } else if (tr.phase === 'fadeIn') {
        ctx.save();
        ctx.globalAlpha = tr.alpha;
        ctx.textAlign = 'center';
        ctx.font = 'bold 15px system-ui, Arial';
        ctx.fillStyle = '#aaddff';
        ctx.shadowColor = '#5dade2';
        ctx.shadowBlur = 18;
        ctx.fillText('Новая арена…', this.cw / 2, this.ch / 2);
        ctx.restore();
      }
    }

    if (this._arenaBanner && this._arenaBanner.life > 0 && !this._arenaTransition) {
      const b = this._arenaBanner;
      ctx.save(); ctx.globalAlpha = b.life;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = 'bold 28px system-ui, Arial';
      ctx.fillStyle = '#fff'; ctx.shadowColor = '#5dade2'; ctx.shadowBlur = 30;
      ctx.fillText(b.text, this.cw/2, this.ch/2);
      ctx.restore();
      b.life -= 0.012;
    }

    ctx.restore();
  }
}