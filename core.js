// Umumiy hamyon, do‘kon ma’lumotlari va sahifalar almashinuvi
const CARS = [
  { id: 'blue',    name: 'Ko‘k klassik',   color: '#2563eb', price: 0 },
  { id: 'red',     name: 'Qizil sport',    color: '#ef4444', price: 120 },
  { id: 'emerald', name: 'Zumrad',         color: '#10b981', price: 220 },
  { id: 'gold',    name: 'Oltin mashina',  color: '#eab308', price: 300 },
  { id: 'purple',  name: 'Tun farishtasi', color: '#a855f7', price: 380 },
];
const BOOSTS = [
  { id: 'extraLife',   icon: '❤️', name: '+1 qo‘shimcha umr', desc: 'Poygada 4 ta umr bilan boshlaysiz', price: 150 },
  { id: 'doubleNitro', icon: '⚡', name: 'Nitro ×2',           desc: 'Nitro ikki barobar sekin sarflanadi', price: 120 },
  { id: 'magnet',      icon: '🧲', name: 'Tanga magniti',      desc: 'Tangalarni uzoqdan tortib oladi',   price: 180 },
];

const WALLET_KEY = 'andijon_oyinlar_wallet_v1';
const wallet = {
  coins: 0,
  ownedCars: ['blue'],
  selectedCar: 'blue',
  boosts: { extraLife: 0, doubleNitro: 0, magnet: 0 },
  best: { race: 0, catch: 0, memory: 0 },
};
try {
  const saved = JSON.parse(localStorage.getItem(WALLET_KEY) || 'null');
  if (saved) Object.assign(wallet, saved);
} catch (e) {}

function saveWallet() {
  try { localStorage.setItem(WALLET_KEY, JSON.stringify(wallet)); } catch (e) {}
}
function addCoins(n) {
  if (n <= 0) return;
  wallet.coins += Math.floor(n);
  saveWallet(); renderWallet();
}
function spendCoins(n) {
  if (wallet.coins < n) return false;
  wallet.coins -= n;
  saveWallet(); renderWallet();
  return true;
}
function carColor() {
  return (CARS.find(c => c.id === wallet.selectedCar) || CARS[0]).color;
}
function renderWallet() {
  document.querySelectorAll('.wallet-val').forEach(e => e.textContent = wallet.coins);
}
function showView(name) {
  document.querySelectorAll('.view').forEach(v => v.classList.toggle('active', v.id === 'view-' + name));
  currentView = name;
  document.querySelectorAll('.portal-card').forEach(c => c.classList.toggle('active', c.dataset.view === name));
  if (name !== 'race' && typeof stopMusic === 'function') stopMusic();
  if (name !== 'race' && typeof pauseRace === 'function') pauseRace();
  if (name === 'shop' && typeof renderShop === 'function') renderShop();
  if (name === 'memory' && typeof initMemory === 'function') initMemory();
  if (name === 'catch' && typeof resetCatch === 'function') resetCatch();
  if (name === 'portal' && typeof renderPortal === 'function') renderPortal();
  if (typeof wake === 'function') wake();
}
let currentView = 'portal';

document.addEventListener('DOMContentLoaded', () => {
  renderWallet();
  showView('portal');
});
