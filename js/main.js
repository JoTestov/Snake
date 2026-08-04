/* ════════════════════════════════════════════
   MAIN — инициализация, игровой цикл
════════════════════════════════════════════ */
const grid = new SpatialGrid(CFG.gridCellSize);
const canvas = document.getElementById('canvas');
const ctx    = canvas.getContext('2d');
const DPR    = window.devicePixelRatio || 1;

// Инициализация спрайтов
Sprites.init();
// Асинхронная загрузка SVG-спрайтов для бафов (заменяет canvas-спрайты)
Sprites.loadSvgSprites();

const game = new Game();
let rafId;
let selectedLevel = 0;
let selectedArena = 'open';

function loop(now) { game.update(now); game.draw(now); rafId = requestAnimationFrame(loop); }

// Window resize listener
window.addEventListener('resize', () => game.resize(), { passive: true });
game.resize();
renderLB(JSON.parse(localStorage.getItem('snake-lb-v3') || '[]'));
showOverlay('start', game);
requestAnimationFrame(loop);