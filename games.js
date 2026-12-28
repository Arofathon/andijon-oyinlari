// Portal tugmalari, tanga do‘koni, «Non ushlash» va «Xotira» o‘yinlari
document.querySelectorAll('[data-go]').forEach(b => {
  b.addEventListener('click', () => { initAudio(); beep(650, 0.08, 'triangle'); showView(b.dataset.go); });
});

// --- DO‘KON ---
function renderShop() {
  const carList = document.getElementById('carList');
  const boostList = document.getElementById('boostList');
  carList.innerHTML = '';
  for (const c of CARS) {
    const owned = wallet.ownedCars.includes(c.id);
    const selected = wallet.selectedCar === c.id;
    const div = document.createElement('div');
    div.className = 'shop-item' + (selected ? ' selected' : '');
    div.innerHTML = `<div class="swatch" style="background:${c.color}">🚗</div>
      <div class="si-body"><h4>${c.name}</h4><p>${selected ? 'Tanlangan' : owned ? 'Sizniki' : 'Poyga mashinasi'}</p></div>`;
    const btn = document.createElement('button');
    btn.className = 'si-btn' + (owned && !selected ? ' owned' : '');
    btn.textContent = selected ? '✅ TANLANGAN' : owned ? 'TANLASH' : `🪙 ${c.price}`;
    btn.disabled = selected || (!owned && wallet.coins < c.price);
    btn.addEventListener('click', () => {
      if (!owned) { if (!spendCoins(c.price)) return; wallet.ownedCars.push(c.id); beep(880, 0.12, 'triangle'); }
      wallet.selectedCar = c.id; saveWallet(); renderShop();
    });
    div.appendChild(btn); carList.appendChild(div);
  }
  boostList.innerHTML = '';
  for (const b of BOOSTS) {
    const div = document.createElement('div');
    div.className = 'shop-item';
    div.innerHTML = `<div class="swatch" style="background:#1e293b">${b.icon}</div>
      <div class="si-body"><h4>${b.name}</h4><p>${b.desc} • omborda: ${wallet.boosts[b.id] || 0}</p></div>`;
    const btn = document.createElement('button');
    btn.className = 'si-btn';
    btn.textContent = `🪙 ${b.price}`;
    btn.disabled = wallet.coins < b.price;
    btn.addEventListener('click', () => {
      if (!spendCoins(b.price)) return;
      wallet.boosts[b.id] = (wallet.boosts[b.id] || 0) + 1;
      saveWallet(); beep(990, 0.12, 'triangle'); renderShop();
    });
    div.appendChild(btn); boostList.appendChild(div);
  }
}

// --- NON USHLASH ---
const cc = document.getElementById('catchCanvas'), cx = cc.getContext('2d');
const CW = cc.width, CH = cc.height;
const cEl = {
  score: document.getElementById('cScore'), timer: document.getElementById('cTimer'),
  coins: document.getElementById('cCoins'), lives: document.getElementById('cLives'),
  menu: document.getElementById('catchMenu'), over: document.getElementById('catchOver'),
  overTitle: document.getElementById('cOverTitle'),
  final: document.getElementById('cFinal'), finalCoins: document.getElementById('cFinalCoins'),
};
let cState = 'menu', cScore = 0, cCoins = 0, cLives = 3, cTime = 60, cFall = 0;
let basket = { x: CW / 2, y: CH - 70, w: 96, h: 26 };
let items = [], cKeys = {};

const CATCH_ITEMS = [
  { icon: '🫓', pts: 10, coin: 1, bad: false, color: '#fde68a' },
  { icon: '☕', pts: 20, coin: 2, bad: false, color: '#fb923c' },
  { icon: '🍉', pts: 15, coin: 1, bad: false, color: '#f87171' },
  { icon: '🪨', pts: 0, coin: 0, bad: true, color: '#94a3b8' },
];
document.querySelectorAll('[data-catch]').forEach(b => {
  const k = b.dataset.catch;
  const on = e => { e.preventDefault(); cKeys[k] = true; b.classList.add('pressed'); initAudio(); };
  const off = e => { e.preventDefault(); cKeys[k] = false; b.classList.remove('pressed'); };
  if (window.PointerEvent) {
    b.addEventListener('pointerdown', on);
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => b.addEventListener(ev, off));
  } else {
    b.addEventListener('touchstart', on, { passive: false });
    ['touchend', 'touchcancel'].forEach(ev => b.addEventListener(ev, off, { passive: false }));
    b.addEventListener('mousedown', on); b.addEventListener('mouseup', off);
  }
});
addEventListener('keydown', e => {
  if (currentView !== 'catch') return;
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') { cKeys.left = true; e.preventDefault(); }
  if (e.code === 'ArrowRight' || e.code === 'KeyD') { cKeys.right = true; e.preventDefault(); }
});
addEventListener('keyup', e => {
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') cKeys.left = false;
  if (e.code === 'ArrowRight' || e.code === 'KeyD') cKeys.right = false;
});
document.getElementById('cStart').addEventListener('click', startCatch);
document.getElementById('cRestart').addEventListener('click', startCatch);

function updateCatchHUD() {
  cEl.score.textContent = cScore;
  const m = Math.floor(Math.max(0, cTime) / 60), s = Math.floor(Math.max(0, cTime) % 60);
  cEl.timer.textContent = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  cEl.timer.parentElement.classList.toggle('urgent', cTime <= 10 && cState === 'playing');
  cEl.coins.textContent = '🪙 ' + cCoins;
  cEl.lives.textContent = '❤️'.repeat(cLives) + '🖤'.repeat(Math.max(0, 3 - cLives));
}
function startCatch() {
  initAudio(); beep(520, 0.1, 'triangle');
  cState = 'playing'; cScore = 0; cCoins = 0; cLives = 3; cTime = 60; cFall = 0;
  basket.x = CW / 2; items = [];
  cEl.menu.classList.add('hidden'); cEl.over.classList.add('hidden');
  updateCatchHUD(); wake();
}
function endCatch(timeUp) {
  cState = 'over';
  if (timeUp) { const bonus = 25; addCoins(bonus); cCoins += bonus; beep(880, 0.2, 'triangle'); }
  else beep(140, 0.4, 'sawtooth', 0.08);
  if (cScore > wallet.best.catch) { wallet.best.catch = cScore; saveWallet(); }
  document.querySelectorAll('.best-catch').forEach(e => e.textContent = wallet.best.catch);
  cEl.overTitle.textContent = timeUp ? 'VAQT TUGADI! 🏆' : 'O‘YIN TUGADI';
  cEl.final.textContent = cScore;
  cEl.finalCoins.textContent = cCoins;
  updateCatchHUD(); cEl.over.classList.remove('hidden'); wake();
}
function resetCatch() { cState = 'menu'; cEl.menu.classList.remove('hidden'); cEl.over.classList.add('hidden'); wake(); }
function updateCatch(dt) {
  cTime -= dt;
  if (cTime <= 0) { cTime = 0; endCatch(true); return; }
  const dir = (cKeys.right ? 1 : 0) - (cKeys.left ? 1 : 0);
  basket.x = Math.max(basket.w / 2 + 6, Math.min(CW - basket.w / 2 - 6, basket.x + dir * 380 * dt));
  cFall = Math.min(1.9, cFall + dt * 0.14);
  if (Math.random() < dt * (1.7 + cFall * 0.9)) {
    const it = CATCH_ITEMS[Math.floor(Math.random() * CATCH_ITEMS.length)];
    items.push({ ...it, x: 40 + Math.random() * (CW - 80), y: -40, speed: 170 + cFall * 120 + Math.random() * 40, spin: 0 });
  }
  for (let i = items.length - 1; i >= 0; i--) {
    const it = items[i];
    it.y += it.speed * dt; it.spin += dt * 2;
    const hit = Math.abs(it.x - basket.x) < basket.w / 2 + 10 && it.y > basket.y - 22 && it.y < basket.y + 22;
    if (hit) {
      if (it.bad) {
        cLives--; beep(120, 0.25, 'sawtooth', 0.09);
        if (cLives <= 0) { items.splice(i, 1); updateCatchHUD(); endCatch(false); return; }
      } else {
        cScore += it.pts; addCoins(it.coin); cCoins += it.coin;
        beep(it.pts >= 20 ? 1046 : 880, 0.09, 'triangle');
      }
      items.splice(i, 1); continue;
    }
    if (it.y > CH + 50) items.splice(i, 1);
  }
  updateCatchHUD();
}
function drawCatch() {
  const T = THEMES[theme];
  cx.fillStyle = T.grass1; cx.fillRect(0, 0, CW, CH);
  cx.fillStyle = T.grass2;
  for (let y = 0; y < CH; y += 120) cx.fillRect(0, y, CW, 60);
  // dasturxon
  cx.fillStyle = '#78350f'; cx.fillRect(0, CH - 100, CW, 100);
  cx.fillStyle = '#92400e'; cx.fillRect(0, CH - 100, CW, 10);
  for (const it of items) {
    cx.save(); cx.translate(it.x, it.y); cx.rotate(Math.sin(it.spin) * 0.15);
    cx.font = '38px Arial'; cx.textAlign = 'center'; cx.textBaseline = 'middle';
    cx.fillText(it.icon, 0, 0); cx.restore();
  }
  // savat
  cx.fillStyle = '#b45309';
  cx.beginPath();
  cx.moveTo(basket.x - basket.w / 2, basket.y - 12);
  cx.lineTo(basket.x + basket.w / 2, basket.y - 12);
  cx.lineTo(basket.x + basket.w / 2 - 12, basket.y + basket.h);
  cx.lineTo(basket.x - basket.w / 2 + 12, basket.y + basket.h);
  cx.closePath(); cx.fill();
  cx.strokeStyle = '#fbbf24'; cx.lineWidth = 4; cx.stroke();
  cx.font = 'bold 15px Arial'; cx.fillStyle = '#fef3c7'; cx.textAlign = 'center';
  cx.fillText('SAVAT', basket.x, basket.y + 10);
}

// --- XOTIRA ---
const MEM = ['🫓', '☕', '🍉', '🏎️', '🪙', '⭐', '🌙', '☀️'];
let mOpen = [], mDone = 0, mTries = 0, mLock = false;
const mGrid = document.getElementById('memGrid');
const mTriesEl = document.getElementById('mTries');
const mPairsEl = document.getElementById('mPairs');
const mMsg = document.getElementById('memMsg');
function updateMemHUD() {
  mTriesEl.textContent = mTries;
  mPairsEl.textContent = `${mDone} / 8`;
}
function initMemory() {
  if (mGrid.children.length && mDone === 0 && mTries === 0) return;
  const deck = [...MEM, ...MEM].sort(() => Math.random() - 0.5);
  mGrid.innerHTML = ''; mOpen = []; mDone = 0; mTries = 0; mLock = false;
  mMsg.textContent = 'Juftlarni toping — tanga oling! 🪙';
  deck.forEach((sym, idx) => {
    const b = document.createElement('button');
    b.className = 'mem-card'; b.dataset.sym = sym; b.dataset.idx = idx; b.textContent = '❔';
    b.addEventListener('click', () => flipMem(b));
    mGrid.appendChild(b);
  });
  updateMemHUD(); wake();
}
function flipMem(b) {
  if (mLock || b.classList.contains('open') || b.classList.contains('done')) return;
  initAudio(); beep(620, 0.06, 'triangle');
  b.classList.add('open'); b.textContent = b.dataset.sym;
  mOpen.push(b);
  if (mOpen.length < 2) return;
  mTries++; mLock = true; updateMemHUD();
  const [a, c] = mOpen;
  if (a.dataset.sym === c.dataset.sym) {
    mDone++; addCoins(3);
    a.classList.add('done'); c.classList.add('done');
    mMsg.textContent = 'Juft topildi! 🪙 +3';
    beep(980, 0.12, 'triangle');
    mOpen = []; mLock = false; updateMemHUD();
    if (mDone === 8) {
      const bonus = Math.max(5, 30 - mTries);
      addCoins(bonus);
      mMsg.textContent = `🎉 BARIBIT TEPILDI! +${bonus} tanga bonus`;
      wallet.best.memory = 8;
      saveWallet(); document.querySelectorAll('.best-memory').forEach(e => e.textContent = '8/8');
      beep(1174, 0.2, 'triangle');
    }
  } else {
    mMsg.textContent = 'Mos emas, yana urinib ko‘ring';
    setTimeout(() => {
      a.classList.remove('open'); c.classList.remove('open');
      a.textContent = '❔'; c.textContent = '❔';
      mOpen = []; mLock = false; wake();
    }, 650);
  }
}
document.getElementById('mRestart').addEventListener('click', () => { initAudio(); initMemory(); });

// --- ASOSIY SIKL (faqat o‘yin yurganida ishlaydi, noutbuk qizimaydi) ---
let lastTick = performance.now(), rafId = null;
function wake() {
  if (rafId === null && !document.hidden) rafId = requestAnimationFrame(tick);
}
function tick(now) {
  rafId = null;
  const dt = Math.min(0.05, (now - lastTick) / 1000 || 0);
  lastTick = now;
  if (currentView === 'race') {
    if (state === 'playing') update(dt);
    draw();
  }
  if (currentView === 'catch') {
    if (cState === 'playing') updateCatch(dt);
    drawCatch();
  }
  const active = (currentView === 'race' && state === 'playing') ||
                 (currentView === 'catch' && cState === 'playing');
  if (active && !document.hidden) wake();
}
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) { lastTick = performance.now(); wake(); }
});
wake();
