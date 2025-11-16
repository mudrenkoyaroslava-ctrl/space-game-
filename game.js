// Orb Collector — game.js
// Стисла, добре коментована реалізація міні-гри

// ==================== Налаштування / константи ====================
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const scoreEl = document.getElementById('score');
const livesEl = document.getElementById('lives');
const levelEl = document.getElementById('level');
const highscoreEl = document.getElementById('highscore');
const startBtn = document.getElementById('startBtn');
const pauseBtn = document.getElementById('pauseBtn');
const restartBtn = document.getElementById('restartBtn');
const volumeControl = document.getElementById('volume');
const overlay = document.getElementById('overlay');
const overlayTitle = document.getElementById('overlayTitle');
const overlayText = document.getElementById('overlayText');
const overlayBtn = document.getElementById('overlayBtn');

let W = canvas.width, H = canvas.height;
let keys = {};
let objects = [];        // усі елементи сцени (орби, астероїди, підсилення)
let player = null;
let score = 0, lives = 3, level = 1;
let running = false, paused = false;
let highscore = parseInt(localStorage.getItem('orb_highscore') || '0', 10);
highscoreEl.textContent = highscore;

// Звуки (опціонально): маленький звуковий ефект через WebAudio або аудіо-елементи.
// Для простоти використовуємо Audio, без додаткових файлів (можна додати свої).
const beep = new Audio();
beep.src = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA='; // пустий короткий звук
beep.volume = parseFloat(volumeControl.value);

// ==================== Класи гри ====================
class Player {
  constructor() {
    this.x = W / 2;
    this.y = H - 80;
    this.radius = 18;
    this.color = '#60a5fa';
    this.vx = 0;
    this.vy = 0;
    this.speed = 3.6;
    this.shield = 0; // таймер щита (кадри)
  }
  update() {
    // просте управління - клавіші WASD або стрілки
    if (keys['ArrowLeft'] || keys['a']) this.vx = -this.speed;
    else if (keys['ArrowRight'] || keys['d']) this.vx = this.speed;
    else this.vx = 0;

    if (keys['ArrowUp'] || keys['w']) this.vy = -this.speed;
    else if (keys['ArrowDown'] || keys['s']) this.vy = this.speed;
    else this.vy = 0;

    this.x += this.vx;
    this.y += this.vy;

    // межі екрану
    this.x = Math.max(this.radius, Math.min(W - this.radius, this.x));
    this.y = Math.max(this.radius, Math.min(H - this.radius, this.y));

    if (this.shield > 0) this.shield--;
  }
  draw() {
    // тіло
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
    ctx.fillStyle = this.color;
    ctx.fill();
    // невеликий "ніс" для напрямку
    ctx.beginPath();
    ctx.arc(this.x + 10, this.y - 6, 6, 0, Math.PI * 2);
    ctx.fillStyle = '#c7e7ff';
    ctx.fill();
    // щит
    if (this.shield > 0) {
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.radius + 6, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(96,165,250,0.6)';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  }
}

class Orb {
  constructor(x, y) {
    this.x = x; this.y = y; this.radius = 8;
    this.color = '#93c5fd'; // збирається
    this.vx = (Math.random() - 0.5) * 0.6;
    this.vy = (Math.random() - 0.5) * 0.6;
  }
  update() {
    this.x += this.vx; this.y += this.vy;
    // слабкий дрейф в межах
    if (this.x < 10 || this.x > W - 10) this.vx *= -1;
    if (this.y < 10 || this.y > H - 10) this.vy *= -1;
  }
  draw() {
    // ефект світіння
    const grd = ctx.createRadialGradient(this.x, this.y, 1, this.x, this.y, this.radius*3);
    grd.addColorStop(0, 'rgba(147,197,253,0.95)');
    grd.addColorStop(0.6, 'rgba(147,197,253,0.25)');
    grd.addColorStop(1, 'rgba(147,197,253,0)');
    ctx.fillStyle = grd;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius*2.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
    ctx.fillStyle = this.color;
    ctx.fill();
  }
}

class Asteroid {
  constructor(x, y, r = 20) {
    this.x = x; this.y = y; this.radius = r;
    this.vx = (Math.random() - 0.5) * (1 + level * 0.4);
    this.vy = (Math.random() - 0.5) * (1 + level * 0.4);
    this.color = '#9ca3af';
  }
  update() {
    this.x += this.vx; this.y += this.vy;
    // відбити від країв
    if (this.x < this.radius || this.x > W - this.radius) this.vx *= -1;
    if (this.y < this.radius || this.y > H - this.radius) this.vy *= -1;
  }
  draw() {
    ctx.beginPath();
    ctx.moveTo(this.x + this.radius, this.y);
    // спрощене "рване" коло
    for (let a = 0; a < Math.PI * 2; a += Math.PI / 4) {
      const rr = this.radius * (0.8 + Math.sin(a*3 + this.x) * 0.15);
      ctx.lineTo(this.x + Math.cos(a) * rr, this.y + Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fillStyle = this.color;
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.2)';
    ctx.stroke();
  }
}

class PowerUp {
  // тип: 'shield' або 'score' (надбавка балів)
  constructor(x, y, type = 'shield') {
    this.x = x; this.y = y; this.radius = 10; this.type = type;
    this.color = type === 'shield' ? '#fde68a' : '#34d399';
    this.timer = 600; // зникне через час
  }
  update() { this.timer--; }
  draw() {
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius, 0, Math.PI*2);
    ctx.fillStyle = this.color;
    ctx.fill();
    ctx.fillStyle = '#00000022';
    ctx.fillText(this.type[0].toUpperCase(), this.x-4, this.y+4);
  }
}

// ==================== Утиліти ====================
// відстань між центрами
function dist(a,b){ return Math.hypot(a.x - b.x, a.y - b.y); }

// зіткнення куля-кулька
function collide(a,b){ return dist(a,b) < (a.radius + b.radius); }

// оновлення HUD
function updateHUD(){
  scoreEl.textContent = score;
  livesEl.textContent = lives;
  levelEl.textContent = level;
  highscoreEl.textContent = highscore;
}

// випадкова позиція в межах полотна з відступом
function randPos(margin=30){ return { x: margin + Math.random()*(W-2*margin), y: margin + Math.random()*(H-2*margin) }; }

// ==================== Генерація рівня ====================
function spawnInitial(){
  objects = [];
  // кількість орбів залежить від рівня
  const orbCount = 6 + level*2;
  for (let i=0;i<orbCount;i++){
    const p = randPos(40);
    objects.push(new Orb(p.x, p.y));
  }
  // астероїдів
  const astCount = Math.min(6, Math.floor(level * 1.2));
  for (let i=0;i<astCount;i++){
    const p = randPos(40);
    objects.push(new Asteroid(p.x, p.y, 16 + Math.random()*18));
  }
  // декілька шансів для power-up
  if (Math.random() < 0.5) {
    const p = randPos(60);
    objects.push(new PowerUp(p.x, p.y, Math.random() < 0.6 ? 'shield' : 'score'));
  }
}

// ==================== Логіка гри ====================
function startGame(){
  score = 0; lives = 3; level = 1;
  player = new Player();
  spawnInitial();
  running = true; paused = false;
  overlay.classList.add('hidden');
  animate();
  updateHUD();
}

function nextLevel(){
  level++;
  player.x = W/2; player.y = H - 80;
  spawnInitial();
  updateHUD();
}

function gameOver(){
  running = false;
  overlayTitle.textContent = 'Гра завершена';
  overlayText.textContent = `Твій рахунок: ${score}`;
  overlayBtn.textContent = 'Рестарт';
  overlay.classList.remove('hidden');
  if (score > highscore) {
    highscore = score;
    localStorage.setItem('orb_highscore', String(highscore));
  }
  updateHUD();
}

// ==================== Основний цикл анімації ====================
let lastTime = 0;
function animate(ts){
  if (!running) return;
  if (paused) { requestAnimationFrame(animate); return; }

  const dt = (ts - lastTime) / 16.67 || 1; // нормалізовано (прибл. 60fps)
  lastTime = ts;

  // оновлення
  ctx.clearRect(0,0,W,H);

  // оновлення і відмальовка об'єктів
  for (let i = objects.length-1; i >= 0; i--){
    const obj = objects[i];
    obj.update();

    // якщо power-up закінчився по таймеру — видаляємо
    if (obj instanceof PowerUp && obj.timer <= 0) { objects.splice(i,1); continue; }

    obj.draw();
  }

  // оновлення гравця
  player.update();
  player.draw();

  // колізії: гравець + об'єкти
  for (let i = objects.length-1; i >= 0; i--){
    const o = objects[i];
    if (collide(player, o)){
      if (o instanceof Orb){
        // зібрано
        score += 10;
        objects.splice(i,1);
        beep.volume = parseFloat(volumeControl.value);
        beep.currentTime = 0; beep.play().catch(()=>{});
        // якщо зібрали всі орби — рівень пройдено
        const remainingOrbs = objects.filter(x => x instanceof Orb).length;
        if (remainingOrbs === 0) {
          setTimeout(nextLevel, 600);
        }
      } else if (o instanceof Asteroid){
        // зіткнення з астероїдом
        if (player.shield > 0) {
          // щит поглинув удар
          player.shield = 0;
          objects.splice(i,1);
        } else {
          lives--;
          objects.splice(i,1);
          if (lives <= 0) { gameOver(); return; }
        }
      } else if (o instanceof PowerUp){
        // підсилення
        if (o.type === 'shield') {
          player.shield = 600; // 600 кадрів (~10 сек)
        } else if (o.type === 'score') {
          score += 50;
        }
        objects.splice(i,1);
      }
      updateHUD();
    }
  }

  // поступова динаміка: іноді додаємо нові астероїди / powerups залежно від рівня
  if (Math.random() < 0.002 + level * 0.0008) {
    const p = randPos(40);
    objects.push(new Asteroid(p.x, p.y, 12 + Math.random()*20));
  }
  if (Math.random() < 0.0015) {
    const p = randPos(40);
    objects.push(new PowerUp(p.x, p.y, Math.random() < 0.6 ? 'shield' : 'score'));
  }

  // простий рендер UI елементів поверх сцени (наприклад, рамка)
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.02)';
  ctx.strokeRect(1,1,W-2,H-2);
  ctx.restore();

  requestAnimationFrame(animate);
}

// ==================== Події клавіатури / UI ====================
window.addEventListener('keydown', (e) => { keys[e.key] = true; if (e.key === ' '){ paused = !paused; }});
window.addEventListener('keyup', (e) => { keys[e.key] = false; });

startBtn.addEventListener('click', () => {
  if (!running) startGame();
});
pauseBtn.addEventListener('click', () => {
  paused = !paused;
  pauseBtn.textContent = paused ? '▶️ Продовжити' : 'Пауза';
});
restartBtn.addEventListener('click', () => {
  running = false; overlay.classList.remove('hidden');
  overlayTitle.textContent = 'Рестарт';
  overlayText.textContent = 'Натисніть ОК для початку';
  overlayBtn.textContent = 'OK';
});

overlayBtn.addEventListener('click', () => {
  overlay.classList.add('hidden');
  startGame();
});

volumeControl.addEventListener('input', () => { beep.volume = parseFloat(volumeControl.value); });

// адаптація розміру canvas при зміні розміру вікна (responsive)
function resizeCanvas(){
  // зберігаємо пропорцію або фіксований розмір; тут — масштаб від фізичного розміру
  const rect = canvas.getBoundingClientRect();
  // залишаємо внутрішню версію незмінною (960x560), але можна масштабувати для мобільних.
  W = canvas.width; H = canvas.height;
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

// ==================== Початкове повідомлення ====================
overlayTitle.textContent = 'Orb Collector';
overlayText.textContent = 'Натисніть OK або кнопку Старт для початку гри.';
overlayBtn.textContent = 'OK';
overlay.classList.remove('hidden');
