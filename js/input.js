/* ════════════════════════════════════════════
   INPUT — обработка мыши, тача, джойстика, клавиатуры
════════════════════════════════════════════ */

// Mouse Events
canvas.addEventListener('mousemove', e => {
  if (game.phase !== 'playing' && game.phase !== 'arenaTransition') return;
  game.controlMode = 'mouse';
  const rect = canvas.getBoundingClientRect();
  const nx = e.clientX - rect.left, ny = e.clientY - rect.top;
  game.mouse.vx = nx - game.mouse.x; game.mouse.vy = ny - game.mouse.y;
  game.mouse.x = nx; game.mouse.y = ny;
}, { passive: true });

// Touch Events
let touchId = null;
canvas.addEventListener('touchstart', e => { 
  e.preventDefault(); 
  touchId = e.changedTouches[0].identifier; 
  game.controlMode = 'mouse';
  Sound.init();
}, { passive: false });

canvas.addEventListener('touchmove', e => {
  e.preventDefault();
  if (game.phase !== 'playing' && game.phase !== 'arenaTransition') return;
  const rect = canvas.getBoundingClientRect();
  const t = Array.from(e.touches).find(t => t.identifier === touchId);
  if (t) { 
    game.controlMode = 'mouse';
    game.mouse.x = t.clientX - rect.left;
    game.mouse.y = t.clientY - rect.top - 50;
  }
}, { passive: false });

// Virtual Joystick (mobile)
const joystickBase = ui['joystick-base'];
const joystickStick = ui['joystick-stick'];
let joystickActive = false;
let joystickCenter = { x: 0, y: 0 };
const joystickMaxDist = 38;

function joystickStart(e) {
  e.preventDefault();
  joystickActive = true;
  const rect = joystickBase.getBoundingClientRect();
  joystickCenter = { x: rect.left + rect.width/2, y: rect.top + rect.height/2 };
  game.controlMode = 'joystick';
  Sound.init();
}

function joystickMove(e) {
  e.preventDefault();
  if (!joystickActive) return;
  const touch = e.changedTouches[0];
  const dx = touch.clientX - joystickCenter.x;
  const dy = touch.clientY - joystickCenter.y;
  const dist = Math.hypot(dx, dy) || 1;
  const clamped = Math.min(dist, joystickMaxDist);
  const angle = Math.atan2(dy, dx);
  const sx = Math.cos(angle) * clamped;
  const sy = Math.sin(angle) * clamped;
  joystickStick.style.transform = `translate(calc(-50% + ${sx}px), calc(-50% + ${sy}px))`;
  if (dist > 8) {
    game.keyDir.x = dx / dist;
    game.keyDir.y = dy / dist;
  } else {
    game.keyDir.x = 0;
    game.keyDir.y = 0;
  }
}

function joystickEnd(e) {
  e.preventDefault();
  joystickActive = false;
  joystickStick.style.transform = 'translate(-50%, -50%)';
  game.keyDir.x = 0;
  game.keyDir.y = 0;
}

joystickBase.addEventListener('touchstart', joystickStart, { passive: false });
joystickBase.addEventListener('touchmove', joystickMove, { passive: false });
joystickBase.addEventListener('touchend', joystickEnd, { passive: false });
joystickBase.addEventListener('touchcancel', joystickEnd, { passive: false });

// Keyboard Handling
const keysPressed = {};
function updateKeyDirection() {
  let dx = 0, dy = 0;
  if (keysPressed['arrowup'] || keysPressed['w']) dy -= 1;
  if (keysPressed['arrowdown'] || keysPressed['s']) dy += 1;
  if (keysPressed['arrowleft'] || keysPressed['a']) dx -= 1;
  if (keysPressed['arrowright'] || keysPressed['d']) dx += 1;
  
  const len = Math.hypot(dx, dy);
  if (len > 0) {
    game.keyDir.x = dx / len;
    game.keyDir.y = dy / len;
  } else {
    game.keyDir.x = 0;
    game.keyDir.y = 0;
  }
}

document.addEventListener('keydown', e => {
  Sound.init();
  const key = e.key.toLowerCase();
  
  if (['arrowup', 'w', 'arrowdown', 's', 'arrowleft', 'a', 'arrowright', 'd'].includes(key)) {
    keysPressed[key] = true;
    game.controlMode = 'keyboard';
    updateKeyDirection();
  }

  if (e.key === 'p' || e.key === 'P' || e.key === 'Escape' || e.key === ' ') {
    if (e.key === ' ') e.preventDefault();
    if      (game.phase === 'playing') { game.phase = 'paused'; showOverlay('pause', game); }
    else if (game.phase === 'paused')  { game.phase = 'playing'; hideOverlay(); }
  }
  if (e.key === 'Enter' && (game.phase === 'dead' || game.phase === 'idle')) {
    Sound.startAmbient();
    game.start(selectedLevel, selectedArena); hideOverlay();
  }
});

document.addEventListener('keyup', e => {
  const key = e.key.toLowerCase();
  if (['arrowup', 'w', 'arrowdown', 's', 'arrowleft', 'a', 'arrowright', 'd'].includes(key)) {
    keysPressed[key] = false;
    updateKeyDirection();
  }
});

// Start button
ui['start-btn'].addEventListener('click', () => {
  Sound.init();
  Sound.startAmbient();
  if (game.phase === 'paused') { game.phase = 'playing'; hideOverlay(); }
  else { game.start(selectedLevel, selectedArena); hideOverlay(); }
});

// Sound toggle button
if (ui['sound-toggle']) {
  ui['sound-toggle'].textContent = Sound.enabled ? '🔊' : '🔇';
  ui['sound-toggle'].addEventListener('click', () => {
    Sound.init();
    const enabled = Sound.toggle();
    ui['sound-toggle'].textContent = enabled ? '🔊' : '🔇';
  });
}

// Boss Battle Training button
ui['boss-btn'].addEventListener('click', () => {
  Sound.init();
  Sound.startAmbient();
  game.start(selectedLevel, selectedArena);
  game._startBossBattle(true); // true = isTraining
  hideOverlay();
});

// Setup selectors
document.querySelectorAll('.level-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.level-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    selectedLevel = parseInt(btn.dataset.level, 10);
  });
});

document.querySelectorAll('.arena-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.arena-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    selectedArena = btn.dataset.arena;
  });
});