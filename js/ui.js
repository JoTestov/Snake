/* ════════════════════════════════════════════
   UI — кэш DOM, HUD, оверлеи, лидерборд
════════════════════════════════════════════ */
const ui = {};
['h-score','h-level','h-timer','h-phase','h-testmode',
 'berserk-bar-wrap','berserk-bar','freeze-bar-wrap','freeze-bar','slow-bar-wrap','slow-bar',
 'overlay','overlay-title','stats-row','start-btn','boss-btn','overlay-hint',
 'level-select','arena-select','f-score','f-time','f-level','f-combo',
 'game-container','lb-body','joystick-base','joystick-stick','sound-toggle'].forEach(id => {
  ui[id] = document.getElementById(id);
});

function fmt(s) { return `${Math.floor(s/60)}:${(s%60).toString().padStart(2,'0')}`; }

function saveResult(score, level, time, maxCombo) {
  const lb = JSON.parse(localStorage.getItem('snake-lb-v3')||'[]');
  lb.push({score,level,time,maxCombo});
  lb.sort((a,b)=>b.score-a.score||a.time-b.time);
  if (lb.length > 10) lb.length = 10;
  localStorage.setItem('snake-lb-v3', JSON.stringify(lb));
  renderLB(lb);
}

function renderLB(lb) {
  ui['lb-body'].innerHTML = lb.map((e,i)=>`<tr><td>${i+1}</td><td>${e.score}</td><td>${fmt(e.time)}</td></tr>`).join('');
}

function showOverlay(mode, game, isVictory = false) {
  ui['overlay'].style.display = 'flex';
  const lvlSel = ui['level-select'];
  const arenaSel = ui['arena-select'];
  const bossBtn = ui['boss-btn'];
  
  if (mode === 'start') {
    ui['overlay-title'].textContent = 'Змейка';
    ui['overlay-title'].style.color = '#fff';
    ui['stats-row'].style.display   = 'none';
    ui['start-btn'].textContent     = 'Начать';
    if (bossBtn) bossBtn.style.display = 'block';
    ui['overlay-hint'].textContent  = 'Мышь / Тач / WASD · P / Пробел — пауза';
    if (lvlSel) lvlSel.style.display = 'flex';
    if (arenaSel) arenaSel.style.display = 'flex';
  } else if (mode === 'dead') {
    const sec = Math.floor((performance.now()-game.startTime)/1000);
    if (isVictory) {
      ui['overlay-title'].textContent = '🏆 Босс побежден!';
      ui['overlay-title'].style.color = '#2ecc71';
    } else {
      ui['overlay-title'].textContent = 'Игра окончена';
      ui['overlay-title'].style.color = '#fff';
    }
    ui['f-score'].textContent  = game.score;
    ui['f-time'].textContent   = fmt(sec);
    ui['f-level'].textContent  = game.level;
    ui['f-combo'].textContent  = game.maxCombo>=2?`×${game.maxCombo}`:'—';
    ui['stats-row'].style.display  = 'flex';
    ui['start-btn'].textContent    = 'Играть снова';
    if (bossBtn) bossBtn.style.display = 'block';
    ui['overlay-hint'].textContent = 'Enter — играть снова';
    if (lvlSel) lvlSel.style.display = 'flex';
    if (arenaSel) arenaSel.style.display = 'flex';
  } else if (mode === 'pause') {
    ui['overlay-title'].textContent = '⏸ Пауза';
    ui['overlay-title'].style.color = '#fff';
    ui['stats-row'].style.display  = 'none';
    ui['start-btn'].textContent    = 'Продолжить';
    if (bossBtn) bossBtn.style.display = 'none';
    ui['overlay-hint'].textContent = 'P / ESC / Пробел — продолжить';
    if (lvlSel) lvlSel.style.display = 'none';
    if (arenaSel) arenaSel.style.display = 'none';
  }
}

function hideOverlay() { ui['overlay'].style.display = 'none'; }