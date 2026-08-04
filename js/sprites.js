/* ════════════════════════════════════════════
   SPRITES — оффскрин-рендер для производительности
   Пред-рендерим спрайты с shadowBlur один раз,
   затем каждый кадр рисуем через drawImage()
════════════════════════════════════════════ */
const Sprites = {
  bg: null,           // кэш фона-сетки
  enemies: {},        // {type_frozen: canvas}
  food: {},           // {type: canvas}
  powerups: {},       // {type: canvas}
  obstacle: null,     // шестиугольник
  _makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  },
  _spriteSize(R, blur) {
    const pad = Math.ceil(R + blur + 4);
    return pad * 2;
  },
  // Загружает SVG-силуэт, перекрашивает в нужный цвет и добавляет свечение
  _loadSvgSprite(src, color, size, blur) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        // Временный canvas для силуэта
        const tmp = this._makeCanvas(size, size);
        const tx = tmp.getContext('2d');
        // Масштабируем SVG, сохраняя пропорции (0.8 — чтобы не занимать весь canvas)
        const scale = Math.min(size / img.width, size / img.height) * 0.8;
        const w = img.width * scale;
        const h = img.height * scale;
        const x = (size - w) / 2;
        const y = (size - h) / 2;
        tx.drawImage(img, x, y, w, h);
        // Перекрашиваем чёрный силуэт в нужный цвет
        tx.globalCompositeOperation = 'source-in';
        tx.fillStyle = color;
        tx.fillRect(0, 0, size, size);
        tx.globalCompositeOperation = 'source-over';
        // Финальный canvas (без тени/свечения)
        const c = this._makeCanvas(size, size);
        c.getContext('2d').drawImage(tmp, 0, 0);
        resolve(c);
      };
      img.onerror = () => resolve(null);
      img.src = src;
    });
  },
  // Асинхронно загружает SVG-спрайты для бафов (заменяет canvas-спрайты)
  async loadSvgSprites() {
    const b = CFG.buffs;
    const foodSize = this._spriteSize(CFG.bombRadius * b.foodSpriteFactor, 22);
    const puSize   = this._spriteSize(CFG.bombRadius * b.puSpriteFactor, 24);
    const tasks = [
      { file: 'berserk.svg', color: '#f39c12', size: foodSize, blur: 22, target: 'food',     key: 'berserk' },
      { file: 'slow.svg',    color: '#5dade2', size: foodSize, blur: 22, target: 'food',     key: 'slow'    },
      { file: 'snow.svg',    color: '#a569bd', size: foodSize, blur: 22, target: 'food',     key: 'freeze'  },
      { file: 'bomb.svg',    color: '#e74c3c', size: puSize,   blur: 24, target: 'powerups', key: 'bomb'    },
      { file: 'vzriv.svg',   color: '#2ecc71', size: puSize,   blur: 24, target: 'powerups', key: 'killall' },
    ];
    // Пробуем оба пути: img/ (для snake/index.html) и snake/img/ (для snake-final-20.html)
    const basePaths = ['img/', 'snake/img/'];
    await Promise.all(tasks.map(async (t) => {
      for (const base of basePaths) {
        const sprite = await this._loadSvgSprite(base + t.file, t.color, t.size, t.blur);
        if (sprite) { this[t.target][t.key] = sprite; break; }
      }
    }));
  },
  _enemyColor(type) {
    return { normal:'#e74c3c', fast:'#ff6b9d', heavy:'#8e44ad', bomber:'#e67e22' }[type];
  },
  buildEnemy(type, frozen) {
    const r = CFG.enemyR * ({ normal:1.0, fast:0.55, heavy:2.0, bomber:1.1 }[type] || 1);
    const blur = frozen ? 12 : (type==='heavy' ? 16 : type==='fast' ? 10 : 6);
    const pad = Math.ceil(r + blur + 4);
    const size = pad * 2;
    const c = this._makeCanvas(size, size);
    const cx = c.getContext('2d');
    cx.translate(pad, pad);
    const color = frozen ? '#5dade2' : this._enemyColor(type);
    cx.fillStyle = color;
    cx.shadowColor = color;
    cx.shadowBlur = blur;
    cx.beginPath();
    if (type==='normal'||type==='bomber') {
      cx.moveTo(0,-r); cx.lineTo(r*.87,r*.5); cx.lineTo(-r*.87,r*.5); cx.closePath();
    } else if (type==='fast') {
      cx.arc(0, 0, r, 0, Math.PI*2);
    } else {
      for (let k=0;k<6;k++) { const a=Math.PI/3*k-Math.PI/6; k===0?cx.moveTo(Math.cos(a)*r,Math.sin(a)*r):cx.lineTo(Math.cos(a)*r,Math.sin(a)*r); }
      cx.closePath();
    }
    cx.fill();
    if (!frozen) {
      if (type==='heavy')  { cx.strokeStyle='rgba(200,100,255,.6)'; cx.lineWidth=2.5; cx.stroke(); }
      if (type==='bomber') { cx.strokeStyle='rgba(255,200,0,.5)';   cx.lineWidth=2;   cx.stroke(); }
    }
    return c;
  },
  buildFood(type, color) {
    if (type === 'normal') {
      const r = CFG.foodR, blur = 6, pad = Math.ceil(r + blur + 4);
      const size = pad * 2;
      const c = this._makeCanvas(size, size);
      const cx = c.getContext('2d');
      cx.translate(pad, pad);
      cx.fillStyle = '#fff';
      cx.shadowColor = '#fff';
      cx.shadowBlur = blur;
      cx.beginPath(); cx.arc(0,0,r,0,Math.PI*2); cx.fill();
      return c;
    }
    // Спец-еда: уникальная иконка по типу
    const R = CFG.bombRadius*.48, blur = 22, pad = Math.ceil(R + blur + 4);
    const size = pad * 2;
    const c = this._makeCanvas(size, size);
    const cx = c.getContext('2d');
    cx.translate(pad, pad);
    cx.fillStyle = color;
    cx.shadowColor = color;
    cx.shadowBlur = blur;

    if (type === 'slow') {
      // 🐌 Слизень — спираль + глаз
      cx.beginPath();
      for (let i = 0; i <= 80; i++) {
        const t = i / 80;
        const a = t * 2.5 * Math.PI * 2;
        const rad = t * R;
        if (i === 0) cx.moveTo(Math.cos(a)*rad, Math.sin(a)*rad);
        else cx.lineTo(Math.cos(a)*rad, Math.sin(a)*rad);
      }
      cx.closePath(); cx.fill();
      // Глаз
      cx.fillStyle = '#000'; cx.shadowBlur = 0;
      cx.beginPath(); cx.arc(R*.25, -R*.1, R*.1, 0, Math.PI*2); cx.fill();
    } else if (type === 'freeze') {
      // ❄️ Красивая снежинка — 6 лучей с боковыми ветвями
      const pts = 6;
      cx.shadowBlur = 0;
      cx.strokeStyle = color;
      cx.lineCap = 'round';
      cx.lineJoin = 'round';

      // Внешнее свечение
      cx.shadowColor = color;
      cx.shadowBlur = blur * 0.8;

      // Основные лучи (толстые)
      cx.lineWidth = R * 0.16;
      cx.beginPath();
      for (let k = 0; k < pts; k++) {
        const a = Math.PI/pts*k - Math.PI/2;
        cx.moveTo(0, 0);
        cx.lineTo(Math.cos(a)*R, Math.sin(a)*R);
      }
      cx.stroke();

      // Боковые ветви (2 пары на каждом луче)
      cx.lineWidth = R * 0.10;
      cx.beginPath();
      for (let k = 0; k < pts; k++) {
        const a = Math.PI/pts*k - Math.PI/2;
        const dirX = Math.cos(a), dirY = Math.sin(a);
        // Внешняя пара ветвей
        const p1 = R * 0.72, p2 = R * 0.95;
        const b1 = a + Math.PI/6, b2 = a - Math.PI/6;
        cx.moveTo(dirX*p1, dirY*p1);
        cx.lineTo(Math.cos(b1)*p2, Math.sin(b1)*p2);
        cx.moveTo(dirX*p1, dirY*p1);
        cx.lineTo(Math.cos(b2)*p2, Math.sin(b2)*p2);
        // Внутренняя пара ветвей
        const p3 = R * 0.38, p4 = R * 0.62;
        cx.moveTo(dirX*p3, dirY*p3);
        cx.lineTo(Math.cos(b1)*p4, Math.sin(b1)*p4);
        cx.moveTo(dirX*p3, dirY*p3);
        cx.lineTo(Math.cos(b2)*p4, Math.sin(b2)*p4);
      }
      cx.stroke();

      // Тонкие внутренние линии для детализации
      cx.lineWidth = R * 0.05;
      cx.strokeStyle = 'rgba(255,255,255,0.5)';
      cx.beginPath();
      for (let k = 0; k < pts; k++) {
        const a = Math.PI/pts*k - Math.PI/2;
        cx.moveTo(0, 0);
        cx.lineTo(Math.cos(a)*R*0.9, Math.sin(a)*R*0.9);
      }
      cx.stroke();

      // Центр — светящееся ядро
      cx.shadowBlur = blur;
      cx.fillStyle = color;
      cx.beginPath(); cx.arc(0, 0, R*0.18, 0, Math.PI*2); cx.fill();
      cx.fillStyle = 'rgba(255,255,255,0.6)';
      cx.shadowBlur = 0;
      cx.beginPath(); cx.arc(0, 0, R*0.08, 0, Math.PI*2); cx.fill();
    } else if (type === 'berserk') {
      // 🦷 Клык + капля крови
      cx.beginPath();
      cx.moveTo(-R*.45, R*.2); cx.lineTo(0, -R*.75); cx.lineTo(R*.45, R*.2); cx.lineTo(0, R*.1);
      cx.closePath(); cx.fill();
      // Капля крови
      cx.fillStyle = '#e74c3c'; cx.shadowColor = '#e74c3c';
      cx.beginPath();
      cx.moveTo(0, R*.1);
      cx.bezierCurveTo(R*.12, R*.25, R*.12, R*.45, 0, R*.55);
      cx.bezierCurveTo(-R*.12, R*.45, -R*.12, R*.25, 0, R*.1);
      cx.closePath(); cx.fill();
    } else {
      // fallback: звезда
      const pts = 5, r = R*.45;
      cx.beginPath();
      for(let k=0;k<pts*2;k++){const a=Math.PI/pts*k-Math.PI/2,rad=k%2===0?R:r;k===0?cx.moveTo(Math.cos(a)*rad,Math.sin(a)*rad):cx.lineTo(Math.cos(a)*rad,Math.sin(a)*rad);}
      cx.closePath(); cx.fill();
    }

    cx.strokeStyle='rgba(255,255,255,.3)'; cx.lineWidth=1; cx.shadowBlur=0; cx.stroke();
    return c;
  },
  buildPowerUp(type, color) {
    const R = CFG.bombRadius*.55, blur = 24, pad = Math.ceil(R + blur + 4);
    const size = pad * 2;
    const c = this._makeCanvas(size, size);
    const cx = c.getContext('2d');
    cx.translate(pad, pad);
    cx.fillStyle = color;
    cx.shadowColor = color;
    cx.shadowBlur = blur;

    if (type === 'bomb') {
      // 💣 Бомба — круг + фитиль с пламенем
      cx.beginPath(); cx.arc(0, 0, R*.7, 0, Math.PI*2); cx.fill();
      // Фитиль
      cx.strokeStyle = '#d4a72c'; cx.shadowColor = '#d4a72c';
      cx.lineWidth = R*.18;
      cx.beginPath(); cx.moveTo(0, -R*.7); cx.lineTo(0, -R*.95); cx.stroke();
      // Пламя на фитиле
      cx.fillStyle = '#f39c12'; cx.shadowColor = '#f39c12';
      cx.beginPath(); cx.arc(0, -R*1.05, R*.15, 0, Math.PI*2); cx.fill();
    } else if (type === 'killall') {
      // ☄️ Комета — 4-лучевая звезда + хвост
      const pts = 4;
      cx.beginPath();
      for(let k=0;k<pts*2;k++){const a=Math.PI/pts*k-Math.PI/2,rad=k%2===0?R*.8:R*.4;k===0?cx.moveTo(Math.cos(a)*rad,Math.sin(a)*rad):cx.lineTo(Math.cos(a)*rad,Math.sin(a)*rad);}
      cx.closePath(); cx.fill();
      // Хвост
      cx.strokeStyle = color; cx.shadowColor = color;
      cx.lineWidth = R*.2;
      cx.beginPath();
      cx.moveTo(-R*.3, R*.3); cx.lineTo(-R*.8, R*.8); cx.lineTo(-R*.5, R*.9); cx.lineTo(-R*.9, R*1.0);
      cx.stroke();
    } else {
      // fallback: звезда
      const pts = 5, r2 = R*.4;
      cx.beginPath();
      for(let k=0;k<pts*2;k++){const a=Math.PI/pts*k-Math.PI/2,rad=k%2===0?R:r2;k===0?cx.moveTo(Math.cos(a)*rad,Math.sin(a)*rad):cx.lineTo(Math.cos(a)*rad,Math.sin(a)*rad);}
      cx.closePath(); cx.fill();
    }

    cx.strokeStyle='rgba(255,255,255,.3)'; cx.lineWidth=1; cx.shadowBlur=0; cx.stroke();
    return c;
  },
  buildObstacle() {
    const r = CFG.obstacleSize/2, pad = Math.ceil(r + 10);
    const size = pad * 2;
    const c = this._makeCanvas(size, size);
    const cx = c.getContext('2d');
    cx.translate(pad, pad);

    // Тень под камнем — тёмная
    const shadowGrad = cx.createRadialGradient(0, r*0.35, 0, 0, r*0.35, r*1.4);
    shadowGrad.addColorStop(0, 'rgba(20,10,0,0.55)');
    shadowGrad.addColorStop(1, 'rgba(20,10,0,0)');
    cx.fillStyle = shadowGrad;
    cx.beginPath();
    cx.ellipse(0, r*0.35, r*1.25, r*0.5, 0, 0, Math.PI*2);
    cx.fill();

    // 3D-кристалл с градиентом
    const yOff = -r * 0.18;

    // Нижняя (тёмная) грань — градиент от #1a0f05 к #2a1a0a
    const botGrad = cx.createLinearGradient(0, yOff, 0, yOff + r*0.3);
    botGrad.addColorStop(0, '#2a1a0a');
    botGrad.addColorStop(1, '#1a0f05');
    cx.fillStyle = botGrad;
    cx.beginPath();
    for(let k=0;k<6;k++){
      const a=Math.PI/180*(60*k-30);
      const px=r*Math.cos(a), py=r*Math.sin(a)+yOff+r*0.18;
      k===0?cx.moveTo(px,py):cx.lineTo(px,py);
    }
    cx.closePath(); cx.fill();

    // Боковые грани — градиент от #412919 к #2a1a0a
    const sideGrad = cx.createLinearGradient(0, yOff-r*0.1, 0, yOff+r*0.15);
    sideGrad.addColorStop(0, '#412919');
    sideGrad.addColorStop(1, '#2a1a0a');
    cx.fillStyle = sideGrad;
    cx.beginPath();
    for(let k=0;k<6;k++){
      const a=Math.PI/180*(60*k-30);
      const px=r*Math.cos(a), py=r*Math.sin(a)+yOff;
      k===0?cx.moveTo(px,py):cx.lineTo(px,py);
    }
    cx.closePath(); cx.fill();

    // Верхняя грань — градиент от #5a3a1a к #412919
    const topGrad = cx.createRadialGradient(-r*0.15, yOff-r*0.15, 0, 0, yOff-r*0.05, r*0.9);
    topGrad.addColorStop(0, '#5a3a1a');
    topGrad.addColorStop(0.6, '#412919');
    topGrad.addColorStop(1, '#3a2410');
    cx.fillStyle = topGrad;
    cx.beginPath();
    for(let k=0;k<6;k++){
      const a=Math.PI/180*(60*k-30);
      const px=r*0.82*Math.cos(a), py=r*0.82*Math.sin(a)+yOff-r*0.12;
      k===0?cx.moveTo(px,py):cx.lineTo(px,py);
    }
    cx.closePath(); cx.fill();

    // Световой блик — мягкий, нейтральный (не оранжевый!)
    const highlightGrad = cx.createRadialGradient(-r*0.25, yOff-r*0.25, 0, -r*0.25, yOff-r*0.25, r*0.55);
    highlightGrad.addColorStop(0, 'rgba(180,150,120,0.35)');
    highlightGrad.addColorStop(1, 'rgba(180,150,120,0)');
    cx.fillStyle = highlightGrad;
    cx.beginPath();
    for(let k=0;k<6;k++){
      const a=Math.PI/180*(60*k-30);
      const px=r*0.82*Math.cos(a), py=r*0.82*Math.sin(a)+yOff-r*0.12;
      k===0?cx.moveTo(px,py):cx.lineTo(px,py);
    }
    cx.closePath(); cx.fill();

    // Внутренние линии граней для 3D-эффекта
    cx.strokeStyle = 'rgba(0,0,0,0.4)';
    cx.lineWidth = 1;
    cx.beginPath();
    for(let k=0;k<6;k++){
      const a=Math.PI/180*(60*k-30);
      const px=r*Math.cos(a), py=r*Math.sin(a)+yOff;
      cx.moveTo(0, yOff-r*0.12);
      cx.lineTo(px, py);
    }
    cx.stroke();

    // Обводка — тёмная, без яркого свечения
    cx.strokeStyle = '#6b4226';
    cx.lineWidth = 1.5;
    cx.shadowColor = 'rgba(80,50,20,0.6)';
    cx.shadowBlur = 4;
    cx.beginPath();
    for(let k=0;k<6;k++){
      const a=Math.PI/180*(60*k-30);
      const px=r*0.82*Math.cos(a), py=r*0.82*Math.sin(a)+yOff-r*0.12;
      k===0?cx.moveTo(px,py):cx.lineTo(px,py);
    }
    cx.closePath(); cx.stroke();
    cx.shadowBlur = 0;

    return c;
  },
  buildBg(w, h) {
    const c = this._makeCanvas(w, h);
    const cx = c.getContext('2d');
    cx.strokeStyle='rgba(255,255,255,.025)'; cx.lineWidth=1;
    for(let x=0;x<w;x+=40){cx.beginPath();cx.moveTo(x,0);cx.lineTo(x,h);cx.stroke();}
    for(let y=0;y<h;y+=40){cx.beginPath();cx.moveTo(0,y);cx.lineTo(w,y);cx.stroke();}
    return c;
  },
  init() {
    ['normal','fast','heavy','bomber'].forEach(t => {
      this.enemies[t] = this.buildEnemy(t, false);
      this.enemies[t+'_frozen'] = this.buildEnemy(t, true);
    });
    const foodColors = { slow:'#5dade2', freeze:'#a569bd', berserk:'#f39c12' };
    ['slow','freeze','berserk'].forEach(t => { this.food[t] = this.buildFood(t, foodColors[t]); });
    const puColors = { bomb:'#e74c3c', killall:'#2ecc71' };
    ['bomb','killall'].forEach(t => { this.powerups[t] = this.buildPowerUp(t, puColors[t]); });
    this.obstacle = this.buildObstacle();
  },
  rebuildBg(w, h) { this.bg = this.buildBg(w, h); }
};