// Andijon Poygasi — egri yo‘l, kun/tun, vaqt cheklovi va sovrinlar bilan
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const W = canvas.width, H = canvas.height;

const ROAD_W = 340, LANES = 4, LANE_W = ROAD_W / LANES;
const PX_PER_KMH = 3.1;
const TIME_LIMIT = 90;

const THEMES = {
  day: {
    grass1: '#2e7d32', grass2: '#388e3c', road: '#334155', roadEdge: '#1e293b',
    tree1: '#1b5e20', tree2: '#2e7d32', trunk: '#5d4037',
    signBg: '#14532d', signText: '#f8fafc', dash: '#f8fafc',
    curbA: '#f8fafc', curbB: '#ef4444', mult: 1, tag: '☀️ KUN',
  },
  night: {
    grass1: '#10241a', grass2: '#163324', road: '#1b2436', roadEdge: '#0b1120',
    tree1: '#0b2b16', tree2: '#12401f', trunk: '#3e2723',
    signBg: '#0c4a6e', signText: '#7dd3fc', dash: '#94a3b8',
    curbA: '#94a3b8', curbB: '#991b1b', mult: 1.5, tag: '🌙 TUN ×1,5',
  },
};

const DIFFICULTY = {
  easy:   { label: 'OSON',     spawn: 1.30, speedMul: 0.75, curveMul: 0.55, scoreMul: 0.85 },
  normal: { label: 'O‘RTACHA', spawn: 1.00, speedMul: 1.00, curveMul: 1.00, scoreMul: 1.00 },
  hard:   { label: 'QIYIN',    spawn: 0.72, speedMul: 1.25, curveMul: 1.35, scoreMul: 1.35 },
};

const SIGNS = ['POYTUG‘', 'ANDIJON', 'CHOYXONA', 'NONVOY', 'BOZOR', 'BENZIN',
  'Poytug‘ →', '← Andijon', 'MASHINA YUVISH', 'SOG‘LOM HAVO'];
const SHOPS = ['CHOYXONA', 'NONVOY', 'DO‘KON', 'SALON'];
const CAR_COLORS = ['#ef4444', '#f59e0b', '#a855f7', '#14b8a6', '#e2e8f0', '#f43f5e'];

const el = {
  score: document.getElementById('score'),
  speed: document.getElementById('speed'),
  timer: document.getElementById('timer'),
  best: document.getElementById('best'),
  lives: document.getElementById('lives'),
  nitro: document.getElementById('nitroBar'),
  modeTag: document.getElementById('modeTag'),
  menu: document.getElementById('menu'),
  over: document.getElementById('over'),
  pause: document.getElementById('pause'),
  overEmoji: document.getElementById('overEmoji'),
  overTitle: document.getElementById('overTitle'),
  overMsg: document.getElementById('overMsg'),
  finalScore: document.getElementById('finalScore'),
  finalCoins: document.getElementById('finalCoins'),
  finalBest: document.getElementById('finalBest'),
  activeBoosts: document.getElementById('activeBoosts'),
  soundBtn: document.getElementById('soundBtn'),
  themeBtn: document.getElementById('themeBtn'),
  musicBtn: document.getElementById('musicBtn'),
};

let state = 'menu', keys = {}, theme = 'day', difficulty = 'normal';
let roadScroll = 0, sceneDist = 0, score = 0, raceCoins = 0;
let activeBoost = { extraLife: false, doubleNitro: false, magnet: false };
let lives = 3, nitro = 100, invuln = 0, shake = 0, flash = 0;
let timeLeft = TIME_LIMIT, nextMilestone = 1000, lastBeepSec = 99;
let traffic = [], pickups = [], props = [], particles = [], floats = [];
let spawnTimer = 0.5, pickupTimer = 1.8, propTimer = 0, lastFrame = 0;
let soundOn = true, musicOn = true, audio = null;
let musicTimer = null, musicStep = 0, engineOsc = null, engineGain = null;

function refreshTag() { el.modeTag.textContent = `${THEMES[theme].tag} · ${DIFFICULTY[difficulty].label}`; }
refreshTag();

// --- Ovoz ---
function initAudio() {
  if (!audio) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) audio = new AC();
  }
  if (audio && audio.state === 'suspended') audio.resume();
}
function beep(freq, dur = 0.12, type = 'square', vol = 0.06) {
  if (!soundOn || !audio) return;
  const o = audio.createOscillator(), g = audio.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, audio.currentTime);
  g.gain.setValueAtTime(vol, audio.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + dur);
  o.connect(g); g.connect(audio.destination);
  o.start(); o.stop(audio.currentTime + dur);
}
el.soundBtn.addEventListener('click', () => {
  soundOn = !soundOn;
  el.soundBtn.textContent = soundOn ? '🔊' : '🔇';
  if (soundOn) { initAudio(); beep(660, 0.08); }
});
el.musicBtn.addEventListener('click', () => {
  musicOn = !musicOn;
  el.musicBtn.textContent = musicOn ? '🎵' : '🔕';
  initAudio();
  if (musicOn && state === 'playing') startMusic();
  else stopMusic();
});
el.themeBtn.addEventListener('click', () => {
  theme = theme === 'day' ? 'night' : 'day';
  document.body.classList.toggle('night', theme === 'night');
  el.themeBtn.textContent = theme === 'day' ? '🌞' : '🌙';
  refreshTag();
  initAudio(); beep(theme === 'night' ? 440 : 720, 0.12, 'triangle');
});

// --- Musiqa va dvigatel ovozi (Web Audio, tashqi faylsiz) ---
const BASS = [110, 110, 130.81, 146.83, 110, 110, 164.81, 146.83];
const LEAD = [440, 523.25, 659.25, 523.25, 587.33, 659.25, 783.99, 659.25];
function tone(freq, dur, type, vol, endFreq = null) {
  if (!audio) return;
  const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime;
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(audio.destination);
  o.start(); o.stop(t + dur);
}
function musicTick() {
  if (!musicOn || state !== 'playing' || !audio) return;
  const i = musicStep % 8;
  tone(BASS[i], 0.14, 'triangle', 0.045);
  if (i % 2 === 0) tone(LEAD[i], 0.11, 'square', 0.018);
  if (i === 0 || i === 4) tone(95, 0.12, 'sine', 0.07, 42);
  if (i % 2 === 1) tone(5200, 0.03, 'square', 0.008);
  musicStep++;
  musicTimer = setTimeout(musicTick, Math.max(105, 165 - player.speed * 0.28));
}
function startMusic() {
  stopMusic();
  if (!musicOn || !audio || state !== 'playing') return;
  try {
    engineOsc = audio.createOscillator();
    engineGain = audio.createGain();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 55;
    engineGain.gain.value = 0.012;
    engineOsc.connect(engineGain); engineGain.connect(audio.destination);
    engineOsc.start();
  } catch (e) { engineOsc = null; }
  musicTick();
}
function stopMusic() {
  if (musicTimer) { clearTimeout(musicTimer); musicTimer = null; }
  if (engineOsc) { try { engineOsc.stop(); engineOsc.disconnect(); } catch (e) {} engineOsc = null; engineGain = null; }
}

// --- Boshqaruv ---
const MAP = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', Space: 'nitro',
};
addEventListener('keydown', e => {
  if (e.code === 'KeyN') el.themeBtn.click();
  if (currentView !== 'race') return;
  const k = MAP[e.code];
  if (k) { keys[k] = true; e.preventDefault(); }
  if (e.code === 'KeyP' || e.code === 'Escape') togglePause();
  if (e.code === 'Enter' && state !== 'playing') start();
});
addEventListener('keyup', e => { const k = MAP[e.code]; if (k) keys[k] = false; });
document.querySelectorAll('.tbtn[data-key]').forEach(btn => {
  const k = btn.dataset.key;
  const on = e => { e.preventDefault(); keys[k] = true; btn.classList.add('pressed'); initAudio(); };
  const off = e => { e.preventDefault(); keys[k] = false; btn.classList.remove('pressed'); };
  if (window.PointerEvent) {
    btn.addEventListener('pointerdown', on);
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => btn.addEventListener(ev, off));
  } else {
    btn.addEventListener('touchstart', on, { passive: false });
    ['touchend', 'touchcancel'].forEach(ev => btn.addEventListener(ev, off, { passive: false }));
    btn.addEventListener('mousedown', on); btn.addEventListener('mouseup', off);
  }
});
document.getElementById('startBtn').addEventListener('click', start);
document.getElementById('restartBtn').addEventListener('click', start);
document.getElementById('resumeBtn').addEventListener('click', togglePause);
document.querySelectorAll('.diff-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    difficulty = btn.dataset.diff;
    document.querySelectorAll('.diff-btn').forEach(b => b.classList.toggle('active', b === btn));
    refreshTag(); initAudio(); beep(620, 0.07, 'triangle');
  });
});

function togglePause() {
  if (state === 'playing') { state = 'paused'; el.pause.classList.remove('hidden'); stopMusic(); }
  else if (state === 'paused') { state = 'playing'; el.pause.classList.add('hidden'); lastFrame = performance.now(); startMusic(); }
  if (typeof wake === 'function') wake();
}
function pauseRace() {
  if (state === 'playing') { state = 'paused'; stopMusic(); }
}
function renderActiveBoosts() {
  const list = [];
  if (wallet.boosts.extraLife > 0) list.push('❤️ +1 umr');
  if (wallet.boosts.doubleNitro > 0) list.push('⚡ Nitro ×2');
  if (wallet.boosts.magnet > 0) list.push('🧲 Magnit');
  el.activeBoosts.textContent = list.length ? 'Faol: ' + list.join('  •  ') : '';
}
function start() {
  if (currentView !== 'race') return;
  initAudio(); beep(520, 0.1, 'triangle');
  state = 'playing';
  activeBoost = {
    extraLife: wallet.boosts.extraLife > 0,
    doubleNitro: wallet.boosts.doubleNitro > 0,
    magnet: wallet.boosts.magnet > 0,
  };
  if (activeBoost.extraLife) wallet.boosts.extraLife--;
  if (activeBoost.doubleNitro) wallet.boosts.doubleNitro--;
  if (activeBoost.magnet) wallet.boosts.magnet--;
  saveWallet(); renderActiveBoosts();
  score = 0; raceCoins = 0; lives = 3 + (activeBoost.extraLife ? 1 : 0);
  nitro = 100; invuln = 0; shake = 0; flash = 0;
  timeLeft = TIME_LIMIT; nextMilestone = 1000; lastBeepSec = 99;
  traffic = []; pickups = []; particles = []; floats = [];
  spawnTimer = 0.5; pickupTimer = 1.2; propTimer = 0;
  props = Array.from({ length: 9 }, (_, i) => makeProp(-i * 95));
  player.px = ROAD_W / 2; player.speed = 90; player.tilt = 0; player.color = carColor();
  el.menu.classList.add('hidden'); el.over.classList.add('hidden'); el.pause.classList.add('hidden');
  startMusic();
  lastFrame = performance.now();
  if (typeof wake === 'function') wake();
}
function endGame(reason) {
  state = 'over';
  stopMusic();
  if (reason === 'time') {
    score += 500 * THEMES[theme].mult;
    floats.push({ x: W / 2, y: H / 2, text: '+500 VAQT BONUSI!', color: '#fde047', life: 1.6 });
    beep(880, 0.2, 'triangle'); setTimeout(() => beep(1174, 0.3, 'triangle'), 160);
    el.overEmoji.textContent = '🏆';
    el.overTitle.textContent = 'VAQT TUGADI!';
    el.overMsg.textContent = '90 soniyani muvaffaqiyatli bosib o‘tdingiz! +500 bonus';
  } else {
    beep(140, 0.45, 'sawtooth', 0.09);
    el.overEmoji.textContent = '💥';
    el.overTitle.textContent = 'O‘YIN TUGADI';
    el.overMsg.textContent = 'Umr tugadi. Yana bir urinib ko‘ring!';
  }
  const earned = Math.floor(score / 250);
  addCoins(earned); raceCoins += earned;
  if (Math.floor(score) > wallet.best.race) {
    wallet.best.race = Math.floor(score); saveWallet();
    document.querySelectorAll('.best-race').forEach(e => e.textContent = wallet.best.race);
  }
  el.finalScore.textContent = Math.floor(score);
  el.finalCoins.textContent = raceCoins;
  el.finalBest.textContent = wallet.best.race;
  el.best.textContent = wallet.best.race;
  el.over.classList.remove('hidden');
  if (typeof wake === 'function') wake();
}

const player = { px: ROAD_W / 2, y: H - 135, w: 44, h: 80, speed: 0, tilt: 0 };

// Egri yo‘l: uzoqlikka qarab markaz siljiydi, o‘yinchi yonida esa markazda qoladi
function curveAt(d) { return (0.8 * Math.sin(d * 0.0014) + 0.35 * Math.sin(d * 0.0037 + 1.4)) * DIFFICULTY[difficulty].curveMul; }
function roadCenter(y) {
  const t = Math.max(0, (H - y) / H);
  return W / 2 + curveAt(sceneDist) * 115 * Math.pow(t, 1.65);
}
function screenX(y, relX) { return roadCenter(y) + (relX - ROAD_W / 2); }
function laneRelX(lane) { return lane * LANE_W + LANE_W / 2; }

function makeProp(y) {
  const side = Math.random() < 0.5 ? -1 : 1;
  const r = Math.random();
  const type = r < 0.52 ? 'tree' : r < 0.78 ? 'sign' : 'shop';
  return {
    y, side, type,
    offset: 38 + Math.random() * 48,
    text: type === 'sign' ? SIGNS[Math.floor(Math.random() * SIGNS.length)]
      : type === 'shop' ? SHOPS[Math.floor(Math.random() * SHOPS.length)] : '',
    color: ['#dc2626', '#d97706', '#0ea5e9', '#7c3aed'][Math.floor(Math.random() * 4)],
  };
}
function spawnCar() {
  const lane = Math.floor(Math.random() * LANES);
  const x = laneRelX(lane);
  if (traffic.some(c => Math.abs(c.x - x) < 30 && c.y < 230)) return;
  traffic.push({ x, y: -120, w: 42, h: 78, speed: (55 + Math.random() * 65) * DIFFICULTY[difficulty].speedMul,
    color: CAR_COLORS[Math.floor(Math.random() * CAR_COLORS.length)], passed: false });
}
function spawnPickup() {
  const x = laneRelX(Math.floor(Math.random() * LANES));
  if (traffic.some(c => Math.abs(c.x - x) < 40 && c.y < 80)) return;
  pickups.push({ x, y: -60, type: Math.random() < 0.68 ? 'coin' : 'star', spin: Math.random() * 6 });
}
function burst(x, y, color, n = 16) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, s = 40 + Math.random() * 170;
    particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
      life: 0.4 + Math.random() * 0.4, color });
  }
}
function floatText(x, y, text, color = '#fde047') { floats.push({ x, y, text, color, life: 1.1 }); }

// --- Yangilash ---
function update(dt) {
  const D = DIFFICULTY[difficulty];
  const mult = THEMES[theme].mult;
  const boost = keys.nitro && nitro > 1;
  if (boost) { nitro = Math.max(0, nitro - 42 * dt / (activeBoost.doubleNitro ? 2 : 1)); if (Math.random() < 0.5) burst(player.px, player.y + 42, '#38bdf8', 1); }
  else nitro = Math.min(100, nitro + 9 * dt);

  if (keys.up) player.speed += 150 * dt;
  else if (keys.down) player.speed -= 200 * dt;
  else player.speed += (95 - player.speed) * 1.1 * dt;
  if (boost) player.speed += 90 * dt;
  player.speed = Math.max(25, Math.min(boost ? 260 : 215, player.speed));
  if (engineOsc && audio) engineOsc.frequency.setTargetAtTime(55 + player.speed * 0.55, audio.currentTime, 0.08);

  const steer = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  player.px += steer * (230 + player.speed * 0.55) * dt;
  player.px -= curveAt(sceneDist) * (player.speed / 150) * 34 * dt; // egrida markazdan itarish
  player.tilt += (steer * 0.14 - player.tilt) * 10 * dt;
  player.px = Math.max(player.w / 2 + 4, Math.min(ROAD_W - player.w / 2 - 4, player.px));

  const scroll = player.speed * PX_PER_KMH * dt;
  roadScroll += scroll;
  sceneDist += scroll;
  timeLeft -= dt;
  const sec = Math.ceil(timeLeft);
  if (sec <= 10 && sec >= 0 && sec !== lastBeepSec) { lastBeepSec = sec; beep(660, 0.07, 'triangle'); }
  if (timeLeft <= 0) { timeLeft = 0; updateHUD(); endGame('time'); return; }

  score += (player.speed / 100) * 14 * dt * mult * D.scoreMul;
  if (score >= nextMilestone) {
    score += 200 * mult;
    floatText(screenX(player.y, player.px), player.y - 70, `+${Math.round(200 * mult)} BONUS!`, '#4ade80');
    beep(1046, 0.16, 'triangle'); beep(1318, 0.18, 'triangle');
    nextMilestone += 1000;
  }

  spawnTimer -= dt;
  if (spawnTimer <= 0) {
    spawnCar();
    spawnTimer = (Math.max(0.32, 1.05 - player.speed / 380) + Math.random() * 0.35) * D.spawn;
  }
  pickupTimer -= dt;
  if (pickupTimer <= 0) { spawnPickup(); pickupTimer = 1.4 + Math.random() * 1.6; }
  propTimer -= dt;
  if (propTimer <= 0) { props.push(makeProp(-40)); propTimer = 0.32; }

  invuln = Math.max(0, invuln - dt);
  shake = Math.max(0, shake - dt * 28);
  flash = Math.max(0, flash - dt * 2.5);

  const pScreenX = screenX(player.y, player.px);

  for (let i = traffic.length - 1; i >= 0; i--) {
    const c = traffic[i];
    c.y += (player.speed - c.speed) * PX_PER_KMH * dt;
    const dx = Math.abs(c.x - player.px), dy = Math.abs(c.y - player.y);
    if (dx < (c.w + player.w) / 2 - 8 && dy < (c.h + player.h) / 2 - 10 && invuln <= 0) {
      lives--; invuln = 1.7; shake = 12; flash = 1;
      player.speed = Math.max(40, player.speed * 0.45);
      burst(screenX(c.y, c.x), c.y, '#fbbf24', 26);
      floatText(pScreenX, player.y - 55, 'URILDI!', '#f87171');
      beep(120, 0.28, 'sawtooth', 0.1);
      if (lives <= 0) { updateHUD(); endGame('crash'); return; }
    } else if (!c.passed && c.y > player.y + 70) {
      c.passed = true;
      if (dx < 85) {
        score += 60 * mult; nitro = Math.min(100, nitro + 14);
        floatText(pScreenX, player.y - 55, 'YAQIN! +60', '#38bdf8');
        beep(880, 0.07, 'triangle');
      }
    }
    if (c.y > H + 160 || c.y < -260) traffic.splice(i, 1);
  }

  for (let i = pickups.length - 1; i >= 0; i--) {
    const p = pickups[i];
    p.y += player.speed * PX_PER_KMH * dt * 0.55;
    p.spin += dt * 5;
    const dx = Math.abs(p.x - player.px), dy = Math.abs(p.y - player.y);
    const grab = activeBoost.magnet ? 95 : 42;
    if (dx < grab && dy < (activeBoost.magnet ? 85 : 55)) {
      if (p.type === 'coin') {
        score += 100 * mult; nitro = Math.min(100, nitro + 20);
        addCoins(2); raceCoins += 2;
        floatText(screenX(p.y, p.x), p.y - 25, `🪙 +2 HAMYON`, '#fde047');
        beep(990, 0.1, 'triangle');
      } else {
        score += 250 * mult;
        addCoins(4); raceCoins += 4;
        if (lives < 3) { lives++; floatText(screenX(p.y, p.x), p.y - 25, '⭐ +1 UMR!', '#4ade80'); }
        else { score += 150 * mult; floatText(screenX(p.y, p.x), p.y - 25, '⭐ +4 HAMYON!', '#38bdf8'); }
        beep(1174, 0.16, 'triangle');
      }
      burst(screenX(p.y, p.x), p.y, p.type === 'coin' ? '#fde047' : '#38bdf8', 10);
      pickups.splice(i, 1); continue;
    }
    if (p.y > H + 80) pickups.splice(i, 1);
  }

  for (const pr of props) pr.y += scroll;
  props = props.filter(pr => pr.y < H + 260);

  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
    if (p.life <= 0) particles.splice(i, 1);
  }
  for (let i = floats.length - 1; i >= 0; i--) {
    const f = floats[i]; f.y -= 42 * dt; f.life -= dt;
    if (f.life <= 0) floats.splice(i, 1);
  }
  updateHUD();
}
function updateHUD() {
  el.score.textContent = Math.floor(score);
  el.speed.innerHTML = `${Math.round(player.speed)} <small>km/h</small>`;
  const m = Math.floor(Math.max(0, timeLeft) / 60), s = Math.floor(Math.max(0, timeLeft) % 60);
  el.timer.textContent = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  el.timer.parentElement.classList.toggle('urgent', timeLeft <= 10 && state === 'playing');
  el.best.textContent = Math.max(best, Math.floor(score));
  el.lives.textContent = '❤️'.repeat(lives) + '🖤'.repeat(Math.max(0, 3 - lives));
  el.nitro.style.width = nitro + '%';
}

// --- Chizish ---
// Eski Android brauzerlarida ham ishlaydigan yumaloq to‘g‘ri to‘rtburchak
function roundRect(x, y, w, h, r) {
  r = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
  ctx.fill();
}
function drawCar(x, y, w, h, color, tilt = 0, isPlayer = false) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(tilt);
  ctx.fillStyle = 'rgba(0,0,0,.28)'; roundRect(-w / 2 + 5, -h / 2 + 7, w, h, 10);
  ctx.fillStyle = '#0f172a';
  roundRect(-w / 2 - 4, -h / 2 + 10, 7, 18, 3); roundRect(w / 2 - 3, -h / 2 + 10, 7, 18, 3);
  roundRect(-w / 2 - 4, h / 2 - 28, 7, 18, 3); roundRect(w / 2 - 3, h / 2 - 28, 7, 18, 3);
  ctx.fillStyle = color; roundRect(-w / 2, -h / 2, w, h, 9);
  if (isPlayer) { ctx.fillStyle = '#f8fafc'; ctx.fillRect(-4, -h / 2 + 3, 8, h - 6); }
  ctx.fillStyle = '#0ea5e9'; roundRect(-w / 2 + 6, -h / 2 + 20, w - 12, 20, 4);
  ctx.fillStyle = '#38bdf8'; roundRect(-w / 2 + 7, -h / 2 + 42, w - 14, 14, 3);
  ctx.fillStyle = '#fef08a'; roundRect(-w / 2 + 5, -h / 2 + 2, 9, 5, 2); roundRect(w / 2 - 14, -h / 2 + 2, 9, 5, 2);
  ctx.fillStyle = '#ef4444'; roundRect(-w / 2 + 5, h / 2 - 7, 9, 5, 2); roundRect(w / 2 - 14, h / 2 - 7, 9, 5, 2);
  ctx.restore();
}
function drawProp(pr, T) {
  const x = screenX(pr.y, pr.side < 0 ? -pr.offset : ROAD_W + pr.offset);
  const y = pr.y;
  if (x < -90 || x > W + 90) return;
  if (pr.type === 'tree') {
    ctx.fillStyle = T.trunk; ctx.fillRect(x - 4, y + 16, 8, 22);
    ctx.fillStyle = T.tree1; ctx.beginPath(); ctx.arc(x, y + 10, 21, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = T.tree2; ctx.beginPath(); ctx.arc(x - 6, y + 4, 12, 0, Math.PI * 2); ctx.fill();
  } else if (pr.type === 'sign') {
    ctx.fillStyle = '#64748b'; ctx.fillRect(x - 3, y + 10, 6, 26);
    ctx.fillStyle = T.signBg; roundRect(x - 42, y - 12, 84, 28, 5);
    ctx.fillStyle = T.signText; ctx.font = 'bold 10px Arial'; ctx.textAlign = 'center';
    ctx.fillText(pr.text, x, y + 6);
  } else {
    ctx.fillStyle = '#475569'; roundRect(x - 38, y - 20, 76, 52, 4);
    ctx.fillStyle = pr.color; ctx.fillRect(x - 40, y - 22, 80, 12);
    ctx.fillStyle = '#f8fafc';
    for (let i = 0; i < 6; i++) ctx.fillRect(x - 40 + i * 14, y - 22, 7, 12);
    ctx.fillStyle = theme === 'night' ? '#fde68a' : '#e2e8f0';
    ctx.fillRect(x - 24, y - 4, 48, 20);
    ctx.fillStyle = '#0f172a'; ctx.font = 'bold 9px Arial'; ctx.textAlign = 'center';
    ctx.fillText(pr.text, x, y + 10);
  }
}
function draw() {
  const T = THEMES[theme];
  ctx.save();
  if (shake > 0) ctx.translate((Math.random() - .5) * shake, (Math.random() - .5) * shake);

  // Yo‘l bo‘laklari (egri)
  for (let y = 0; y < H; y += 6) {
    const c = roadCenter(y + 3);
    const L = c - ROAD_W / 2, R = c + ROAD_W / 2;
    const stripe = Math.floor((y - roadScroll * 0.7) / 110) % 2 === 0;
    ctx.fillStyle = stripe ? T.grass1 : T.grass2;
    ctx.fillRect(0, y, Math.max(0, L), 7);
    ctx.fillRect(R, y, Math.max(0, W - R), 7);
    ctx.fillStyle = T.road;
    ctx.fillRect(L, y, ROAD_W, 7);
    ctx.fillStyle = T.roadEdge;
    ctx.fillRect(L, y, 5, 7); ctx.fillRect(R - 5, y, 5, 7);
    // chet chiziqlar
    const curb = Math.floor((y - roadScroll) / 44) % 2 === 0 ? T.curbA : T.curbB;
    ctx.fillStyle = curb;
    ctx.fillRect(L - 8, y, 6, 7); ctx.fillRect(R + 2, y, 6, 7);
    // bo‘lak chiziqlari
    const dash = ((y - roadScroll) % 90 + 90) % 90;
    if (dash < 46) {
      ctx.fillStyle = T.dash;
      for (let l = 1; l < LANES; l++) ctx.fillRect(L + l * LANE_W - 2, y, 4, 7);
    }
  }

  // Yo‘l bo‘yidagi narsalar
  for (const pr of props) drawProp(pr, T);

  // Sovrinlar
  for (const p of pickups) {
    const x = screenX(p.y, p.x), y = p.y;
    if (p.type === 'coin') {
      ctx.save(); ctx.translate(x, y); ctx.scale(Math.max(0.35, Math.abs(Math.cos(p.spin))), 1);
      ctx.fillStyle = '#f59e0b'; ctx.beginPath(); ctx.arc(0, 0, 14, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#b45309'; ctx.font = 'bold 12px Arial'; ctx.textAlign = 'center'; ctx.fillText('$', 0, 4);
      ctx.restore();
    } else {
      ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(p.spin) * 0.2);
      ctx.shadowColor = '#38bdf8'; ctx.shadowBlur = 14;
      ctx.fillStyle = '#38bdf8'; ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 7 : 15;
        i ? ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r) : ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath(); ctx.fill(); ctx.restore();
    }
  }

  // Dushman mashinalar
  for (const c of traffic) drawCar(screenX(c.y, c.x), c.y, c.w, c.h, c.color);

  // Faralar (tun)
  if (theme === 'night') {
    const sx = screenX(player.y, player.px);
    const g = ctx.createRadialGradient(sx, player.y - 30, 8, sx, player.y - 130, 190);
    g.addColorStop(0, 'rgba(254,240,138,.42)'); g.addColorStop(1, 'rgba(254,240,138,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(sx - 16, player.y - 30);
    ctx.lineTo(sx - 115, player.y - 250); ctx.lineTo(sx + 115, player.y - 250);
    ctx.lineTo(sx + 16, player.y - 30); ctx.closePath(); ctx.fill();
  }

  // Zarralar
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life * 1.8); ctx.fillStyle = p.color;
    ctx.fillRect(p.x - 3, p.y - 3, 6, 6);
  }
  ctx.globalAlpha = 1;

  // O‘yinchi
  const psx = screenX(player.y, player.px);
  if (invuln <= 0 || Math.floor(invuln * 12) % 2 === 0) {
    drawCar(psx, player.y, player.w, player.h, player.color || carColor(), player.tilt, true);
  }
  if (keys.nitro && nitro > 1 && state === 'playing') {
    ctx.fillStyle = '#38bdf8'; ctx.beginPath();
    ctx.moveTo(psx - 10, player.y + 40); ctx.lineTo(psx + 10, player.y + 40);
    ctx.lineTo(psx, player.y + 62 + Math.random() * 18); ctx.closePath(); ctx.fill();
  }

  // Suvoralar / ball yozuvlari
  for (const f of floats) {
    ctx.globalAlpha = Math.max(0, Math.min(1, f.life * 1.5));
    ctx.font = 'bold 17px Arial'; ctx.textAlign = 'center';
    ctx.strokeStyle = 'rgba(0,0,0,.7)'; ctx.lineWidth = 3;
    ctx.strokeText(f.text, f.x, f.y); ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;

  if (flash > 0) { ctx.fillStyle = `rgba(239,68,68,${flash * 0.35})`; ctx.fillRect(0, 0, W, H); }
  ctx.restore();
}

// Asosiy animatsiya sikli games.js dagi tick() da chaqiriladi
