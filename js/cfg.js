/* ════════════════════════════════════════════
   CONFIG — игровые константы
════════════════════════════════════════════ */
const CFG = {
  playerR: 7, foodR: 6, enemyR: 8, obstacleSize: 22,
  baseEnemySpeed: 1.8, enemySpeedInc: 0.4, maxEnemySpeed: 5,
  levelUpInterval: 5, bombRadius: 28,
  berserkDuration: 4000, freezeDuration: 3000, slowDuration: 3000,
  particleCount: 14, gridCellSize: 160, trailMaxAge: 40, trailSpacing: 5,
  growPopDuration: 200, comboWindow: 2500, comboMax: 6,
  arenaFadeIn: 200, arenaHold: 250, arenaFadeOut: 250,
  arenaSlowDuration: 3000, arenaSlowFactor: 0.45,
  safeSpawnRadius: 60,
  // ═══ Параметры бафов (SVG-спрайты) — можно настраивать ═══
  buffs: {
    // Множитель размера спрайта еды от bombRadius (0.48 = 48%)
    foodSpriteFactor: 0.30,
    // Множитель размера спрайта powerup от bombRadius (0.55 = 55%)
    puSpriteFactor: 0.30,
    // Скорость пульсации (приращение фазы за кадр)
    foodPulseSpeed: 0.03,
    puPulseSpeed: 0.03,
    // Амплитуда пульсации (0 = нет пульсации, 0.18 = ±18%)
    foodPulseScale: 0.11,
    puPulseScale: 0.11,
    // Смещение подписи по вертикали от центра иконки в px
    //  0 = текст по центру ПОВЕРХ картинки
    //  ~20 = текст под картинкой
    labelOffsetY: 0,
    // Размер шрифта подписи (px)
    labelFontSize: 11,
    // Толщина обводки подписи (для читаемости поверх картинки)
    labelOutlineWidth: 3,
  },
  // Шанс появления случайного препятствия за кадр во время игры
  // ↑ Увеличьте = чаще препятствия, ↓ уменьшите = реже
  obstacleSpawnChance: 0.0060,
  // 3D Obstacles
  obstacleSpawnDuration: 1500,   // мс — полная анимация появления
  obstacleChurnDuration: 500,   // мс — фаза бурления (без столкновений)
  obstacleGrowDuration: 1000,    // мс — фаза роста
  // Space background
  spaceBg: {
    starLayers: [
      { count: 120, sizeMin: 0.4, sizeMax: 1.0, speed: 0.04, brightness: 0.35 },
      { count: 60,  sizeMin: 0.8, sizeMax: 1.8, speed: 0.12, brightness: 0.6 },
      { count: 25,  sizeMin: 1.2, sizeMax: 2.5, speed: 0.25, brightness: 0.9 }
    ],
    nebulaCount: 3,
    nebulaColors: ['rgba(40,30,90,0.35)', 'rgba(70,20,60,0.3)', 'rgba(20,50,80,0.3)'],
    nebulaRadius: 0.35,
    shadowAlpha: 0.22,
    twinkleSpeed: 0.003,
  },
};
