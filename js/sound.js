/* ════════════════════════════════════════════
   SOUND ENGINE — многослойный синтез, реверб, эмбиент
   API: Sound.init(), Sound.play(type), Sound.toggle()
════════════════════════════════════════════ */
const Sound = {
  ctx: null,
  master: null,
  reverb: null,
  reverbGain: null,
  filter: null,
  enabled: true,
  _lastPlay: {},
  _ambientNodes: [],
  _comboStep: 0,

  init() {
    if (!this.ctx) {
      try {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        this._buildChain();
      } catch (e) { console.warn('AudioContext unavailable:', e); return; }
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  },

  _buildChain() {
    // Master gain
    this.master = this.ctx.createGain();
    this.master.gain.value = this.enabled ? 0.5 : 0;
    this.master.connect(this.ctx.destination);

    // Lowpass filter for warmth
    this.filter = this.ctx.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.frequency.value = 12000;
    this.filter.Q.value = 0.5;
    this.filter.connect(this.master);

    // Reverb (convolver with generated impulse)
    this.reverb = this.ctx.createConvolver();
    this.reverb.buffer = this._makeImpulse(1.8, 2.5);
    this.reverbGain = this.ctx.createGain();
    this.reverbGain.gain.value = 0.18;
    this.reverb.connect(this.reverbGain);
    this.reverbGain.connect(this.master);
  },

  _makeImpulse(duration, decay) {
    const rate = this.ctx.sampleRate;
    const len = Math.floor(rate * duration);
    const buf = this.ctx.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
      }
    }
    return buf;
  },

  // ── Базовые примитивы синтеза ──────────────────

  _tone(freq, dur, type = 'sine', vol = 0.1, attack = 0.005, release = null) {
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(0, now);
    g.gain.linearRampToValueAtTime(vol, now + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g);
    g.connect(this.filter);
    g.connect(this.reverb);
    osc.start(now);
    osc.stop(now + dur + 0.05);
  },

  _noise(dur, filterFreq, vol = 0.1) {
    const now = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(filterFreq, now);
    filt.frequency.exponentialRampToValueAtTime(Math.max(100, filterFreq * 0.1), now + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    src.connect(filt); filt.connect(g);
    g.connect(this.filter);
    g.connect(this.reverb);
    src.start(now);
    src.stop(now + dur + 0.05);
  },

  _arpeggio(notes, noteDur, type = 'sine', vol = 0.08) {
    const now = this.ctx.currentTime;
    notes.forEach((freq, i) => {
      const start = now + i * noteDur;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      g.gain.setValueAtTime(0, start);
      g.gain.linearRampToValueAtTime(vol, start + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, start + noteDur);
      osc.connect(g);
      g.connect(this.filter);
      g.connect(this.reverb);
      osc.start(start);
      osc.stop(start + noteDur + 0.05);
    });
  },

  // ── Анти-спам: снижение громкости при частом повторе ──

  _throttle(type, interval = 80) {
    const now = performance.now();
    const last = this._lastPlay[type] || 0;
    const elapsed = now - last;
    this._lastPlay[type] = now;
    if (elapsed < interval) return 0.3;
    if (elapsed < interval * 3) return 0.6;
    return 1.0;
  },

  _pitchVar(base, pct = 0.05) {
    return base * (1 + (Math.random() - 0.5) * 2 * pct);
  },

  // ── Главная функция воспроизведения ────────────

  play(type) {
    this.init();
    if (!this.ctx || !this.enabled) return;
    try {
      const volMod = this._throttle(type, type === 'eat' ? 100 : 60);

      if (type === 'eat') {
        // Мягкий "поп" — два тона (sine + triangle)
        const f = this._pitchVar(440, 0.04);
        this._tone(f, 0.12, 'sine', 0.06 * volMod, 0.003);
        this._tone(f * 1.5, 0.10, 'triangle', 0.03 * volMod, 0.003);
      } else if (type === 'combo') {
        // Восходящее арпеджио, растущее с комбо
        const baseNotes = [523, 659, 784, 1047];
        const step = Math.min(this._comboStep, 3);
        this._comboStep = Math.min(this._comboStep + 1, 6);
        const notes = baseNotes.slice(0, step + 2);
        this._arpeggio(notes, 0.05, 'triangle', 0.05 * volMod);
        clearTimeout(this._comboReset);
        this._comboReset = setTimeout(() => { this._comboStep = 0; }, 2500);
      } else if (type === 'bomb') {
        // Низкий гул + шумовой взрыв
        this._tone(80, 0.4, 'sawtooth', 0.08 * volMod, 0.01);
        this._tone(50, 0.5, 'sine', 0.06 * volMod, 0.01);
        this._noise(0.35, 800, 0.06 * volMod);
      } else if (type === 'killall') {
        // Мощный взрыв с эхом
        this._tone(60, 0.6, 'sawtooth', 0.1 * volMod, 0.005);
        this._tone(90, 0.5, 'square', 0.04 * volMod, 0.005);
        this._noise(0.5, 1200, 0.08 * volMod);
        setTimeout(() => {
          if (this.ctx && this.enabled) this._noise(0.2, 400, 0.03);
        }, 150);
      } else if (type === 'freeze') {
        // Ледяной звон — высокие гармоники
        const f = this._pitchVar(1200, 0.03);
        this._tone(f, 0.4, 'sine', 0.05 * volMod, 0.01);
        this._tone(f * 2, 0.35, 'sine', 0.02 * volMod, 0.01);
        this._tone(f * 3, 0.25, 'triangle', 0.01 * volMod, 0.01);
      } else if (type === 'slow') {
        // Плавное нисходящее глиссандо
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(800, now);
        osc.frequency.exponentialRampToValueAtTime(300, now + 0.4);
        g.gain.setValueAtTime(0, now);
        g.gain.linearRampToValueAtTime(0.05 * volMod, now + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
        osc.connect(g); g.connect(this.filter); g.connect(this.reverb);
        osc.start(now); osc.stop(now + 0.5);
      } else if (type === 'berserk') {
        // Агрессивный нарастающий звук
        const now = this.ctx.currentTime;
        const osc1 = this.ctx.createOscillator();
        const osc2 = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc1.type = 'sawtooth'; osc2.type = 'square';
        osc1.frequency.setValueAtTime(150, now);
        osc1.frequency.exponentialRampToValueAtTime(500, now + 0.3);
        osc2.frequency.setValueAtTime(75, now);
        osc2.frequency.exponentialRampToValueAtTime(250, now + 0.3);
        g.gain.setValueAtTime(0, now);
        g.gain.linearRampToValueAtTime(0.06 * volMod, now + 0.05);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.4);
        osc1.connect(g); osc2.connect(g);
        g.connect(this.filter); g.connect(this.reverb);
        osc1.start(now); osc2.start(now);
        osc1.stop(now + 0.45); osc2.stop(now + 0.45);
      } else if (type === 'death') {
        // Грустный нисходящий звук с затуханием
        const notes = [440, 370, 311, 247];
        this._arpeggio(notes, 0.15, 'sine', 0.07);
        this._tone(110, 0.8, 'sawtooth', 0.04, 0.02);
      } else if (type === 'levelup') {
        // Короткие фанфары
        const notes = [523, 659, 784, 1047, 1319];
        this._arpeggio(notes, 0.06, 'triangle', 0.06);
      } else if (type === 'boss') {
        // Угрожающий низкий гул
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(55, now);
        osc.frequency.linearRampToValueAtTime(80, now + 0.8);
        g.gain.setValueAtTime(0, now);
        g.gain.linearRampToValueAtTime(0.08, now + 0.1);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 1.2);
        osc.connect(g); g.connect(this.filter); g.connect(this.reverb);
        osc.start(now); osc.stop(now + 1.3);
        this._noise(0.8, 200, 0.03);
      } else if (type === 'hit') {
        // Короткий "твок" при ударе по боссу
        const f = this._pitchVar(300, 0.08);
        this._tone(f, 0.08, 'square', 0.05 * volMod, 0.001);
        this._tone(f * 0.5, 0.1, 'sine', 0.03 * volMod, 0.001);
      }
    } catch (e) {
      console.warn('Audio playback error:', e);
    }
  },

  // ── Фоновая эмбиент-музыка ─────────────────────

  startAmbient() {
    this.init();
    if (!this.ctx || this._ambientNodes.length > 0) return;
    try {
      const droneFreqs = [55, 82.5, 110];
      droneFreqs.forEach((freq, i) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        const lfo = this.ctx.createOscillator();
        const lfoGain = this.ctx.createGain();
        lfo.frequency.value = 0.08 + i * 0.03;
        lfoGain.gain.value = 0.008;
        lfo.connect(lfoGain);
        lfoGain.connect(g.gain);
        g.gain.value = 0.012;
        osc.connect(g);
        g.connect(this.filter);
        osc.start(); lfo.start();
        this._ambientNodes.push(osc, lfo);
      });
    } catch (e) { console.warn('Ambient error:', e); }
  },

  stopAmbient() {
    this._ambientNodes.forEach(n => { try { n.stop(); } catch(e){} });
    this._ambientNodes = [];
  },

  // ── Вкл/выкл звук ──────────────────────────────

  toggle() {
    this.enabled = !this.enabled;
    if (this.master) {
      this.master.gain.value = this.enabled ? 0.5 : 0;
    }
    if (!this.enabled) this.stopAmbient();
    else this.startAmbient();
    localStorage.setItem('snake-sound', this.enabled ? '1' : '0');
    return this.enabled;
  },

  loadPref() {
    const pref = localStorage.getItem('snake-sound');
    if (pref !== null) this.enabled = pref === '1';
  }
};

Sound.loadPref();