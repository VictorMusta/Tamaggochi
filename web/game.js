'use strict';
// Tamaggochi — jeu de compagnon virtuel original. Graphismes dessinés en canvas, sons synthétisés (Web Audio).
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a = 0, b = 100) => Math.max(a, Math.min(b, v));

/* ---------- Catalogue boutique ---------- */
const SHOP = {
  food: [
    { id: 'apple', icon: '🍎', name: 'Pomme', price: 5, hunger: 20, joy: 2 },
    { id: 'cake', icon: '🍰', name: 'Gâteau', price: 15, hunger: 25, joy: 15 },
    { id: 'soup', icon: '🍲', name: 'Soupe', price: 25, hunger: 50, joy: 5 },
    { id: 'candy', icon: '🍭', name: 'Bonbon', price: 8, hunger: 5, joy: 25 },
  ],
  hats: [
    { id: 'none', icon: '🚫', name: 'Aucun', price: 0 },
    { id: 'crown', icon: '👑', name: 'Couronne', price: 60 },
    { id: 'cap', icon: '🧢', name: 'Casquette', price: 30 },
    { id: 'party', icon: '🎉', name: 'Chapeau fête', price: 40 },
    { id: 'wizard', icon: '🧙', name: 'Chapeau magique', price: 80 },
  ],
  rooms: [
    { id: 'day', icon: '🌤️', name: 'Jour', price: 0, sky: ['#9fe3ff', '#e8f9ff'], floor: '#8fd36b' },
    { id: 'night', icon: '🌙', name: 'Nuit', price: 50, sky: ['#1b1f4d', '#4b3b8f'], floor: '#3c6b55' },
    { id: 'candy', icon: '🍬', name: 'Bonbon', price: 70, sky: ['#ffb3de', '#fff0f8'], floor: '#ff8cc6' },
    { id: 'beach', icon: '🏖️', name: 'Plage', price: 90, sky: ['#6fd0ff', '#d5f3ff'], floor: '#f3dc9a' },
  ],
  colors: [
    { id: '#7be07b', icon: '🟢', name: 'Vert', price: 0 },
    { id: '#ff7a9c', icon: '🩷', name: 'Rose', price: 20 },
    { id: '#ffcf4d', icon: '🟡', name: 'Jaune', price: 20 },
    { id: '#6fb7ff', icon: '🔵', name: 'Bleu', price: 20 },
    { id: '#c58bff', icon: '🟣', name: 'Violet', price: 20 },
  ],
};
const TAB_NAMES = { food: 'Nourriture', hats: 'Chapeaux', rooms: 'Décors', colors: 'Couleurs' };

/* ---------- Sauvegarde ---------- */
const KEY = 'tamaggochi-save-v1';
let S = null;
function newSave(name) {
  return { name, hunger: 70, joy: 70, energy: 90, coins: 30, inv: { apple: 2 }, own: { hats: ['none'], rooms: ['day'], colors: ['#7be07b'] },
    hat: 'none', room: 'day', color: '#7be07b', sleeping: false, muted: false, t: Date.now() };
}
function load() { try { return JSON.parse(localStorage.getItem(KEY)); } catch (e) { return null; } }
function save() { try { S.t = Date.now(); localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }

/* ---------- Audio synthétisé ---------- */
const Audio_ = (() => {
  let ctx, musicGain, sfxGain, timer, step = 0;
  const scale = [0, 3, 5, 7, 10, 12, 15, 17]; // pentatonique mineure
  function init() {
    if (ctx) return;
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    musicGain = ctx.createGain(); musicGain.gain.value = 0.08; musicGain.connect(ctx.destination);
    sfxGain = ctx.createGain(); sfxGain.gain.value = 0.25; sfxGain.connect(ctx.destination);
  }
  function tone(freq, dur, type, gain, dest, when = 0) {
    const t = ctx.currentTime + when, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.05);
  }
  const hz = n => 220 * Math.pow(2, n / 12);
  function startMusic() {
    if (!ctx || timer || (S && S.muted)) return;
    timer = setInterval(() => {
      const bar = Math.floor(step / 8) % 4, root = [0, 5, 3, 7][bar];
      if (step % 2 === 0) tone(hz(root + scale[(step * 3 + bar) % 5] - 12 + 12), 0.4, 'triangle', 0.6, musicGain);
      if (step % 8 === 0) tone(hz(root - 12), 0.9, 'sine', 0.9, musicGain);
      step++;
    }, 220);
  }
  function stopMusic() { clearInterval(timer); timer = null; }
  const sfx = {
    tap: () => tone(660, 0.08, 'square', 0.4, sfxGain),
    eat: () => [0, 1, 2].forEach(i => tone(300 + i * 60, 0.1, 'square', 0.4, sfxGain, i * 0.09)),
    coin: () => { tone(988, 0.08, 'square', 0.4, sfxGain); tone(1319, 0.2, 'square', 0.4, sfxGain, 0.08); },
    win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.18, 'triangle', 0.6, sfxGain, i * 0.12)),
    lose: () => [400, 330, 260].forEach((f, i) => tone(f, 0.2, 'sawtooth', 0.3, sfxGain, i * 0.15)),
    buy: () => { tone(784, 0.1, 'triangle', 0.6, sfxGain); tone(1175, 0.2, 'triangle', 0.6, sfxGain, 0.1); },
    nope: () => tone(150, 0.25, 'sawtooth', 0.4, sfxGain),
  };
  return { init, startMusic, stopMusic, play: n => { if (ctx && !(S && S.muted)) sfx[n](); } };
})();

/* ---------- Dessin du compagnon ---------- */
function drawPet(c, x, y, size, o = {}) {
  const t = performance.now() / 1000, mood = o.mood || 'ok', color = o.color || '#7be07b';
  const bounce = o.sleeping ? 0 : Math.sin(t * 3) * size * 0.03, r = size / 2;
  c.save(); c.translate(x, y + bounce);
  c.fillStyle = '#0002'; c.beginPath(); c.ellipse(0, r * 0.95, r * 0.8, r * 0.14, 0, 0, 7); c.fill();
  c.fillStyle = color; c.strokeStyle = '#0003'; c.lineWidth = 3;
  c.beginPath(); c.ellipse(0, 0, r * 0.9, r * 0.85 + (o.sleeping ? -r * 0.1 : 0), 0, 0, 7); c.fill(); c.stroke();
  // oreilles
  [-1, 1].forEach(s => { c.beginPath(); c.moveTo(s * r * 0.35, -r * 0.7); c.lineTo(s * r * 0.75, -r * 1.15); c.lineTo(s * r * 0.8, -r * 0.5); c.closePath(); c.fill(); c.stroke(); });
  // yeux
  const blink = Math.sin(t * 0.9) > 0.97;
  [-1, 1].forEach(s => {
    const ex = s * r * 0.35, ey = -r * 0.1;
    if (o.sleeping || blink) { c.strokeStyle = '#222'; c.lineWidth = 3; c.beginPath(); c.arc(ex, ey, r * 0.1, 0.1, Math.PI - 0.1); c.stroke(); }
    else { c.fillStyle = '#fff'; c.beginPath(); c.arc(ex, ey, r * 0.18, 0, 7); c.fill(); c.fillStyle = '#222'; c.beginPath(); c.arc(ex, ey + (mood === 'sad' ? r * 0.04 : 0), r * 0.09, 0, 7); c.fill(); }
  });
  // bouche
  c.strokeStyle = '#222'; c.lineWidth = 3; c.beginPath();
  if (mood === 'happy') c.arc(0, r * 0.12, r * 0.22, 0.1, Math.PI - 0.1);
  else if (mood === 'sad') c.arc(0, r * 0.4, r * 0.18, Math.PI + 0.2, -0.2);
  else { c.moveTo(-r * 0.12, r * 0.3); c.lineTo(r * 0.12, r * 0.3); }
  c.stroke();
  if (o.sleeping) { c.fillStyle = '#fff'; c.font = `${r * 0.4}px sans-serif`; c.fillText('z z Z', r * 0.5, -r * 0.8 - Math.sin(t * 2) * 4); }
  // chapeau
  const hat = o.hat;
  if (hat && hat !== 'none') {
    c.font = `${r * 0.9}px sans-serif`; c.textAlign = 'center';
    c.fillText({ crown: '👑', cap: '🧢', party: '🎉', wizard: '🧙' }[hat] || '', 0, -r * 0.75);
  }
  c.restore();
}
function drawRoom(c, w, h) {
  const rm = SHOP.rooms.find(r => r.id === S.room) || SHOP.rooms[0];
  const g = c.createLinearGradient(0, 0, 0, h * 0.7); g.addColorStop(0, rm.sky[0]); g.addColorStop(1, rm.sky[1]);
  c.fillStyle = g; c.fillRect(0, 0, w, h); c.fillStyle = rm.floor; c.fillRect(0, h * 0.7, w, h * 0.3);
  c.font = '40px sans-serif'; c.fillText(rm.id === 'night' ? '🌙' : '☀️', w * 0.8, h * 0.18);
}

/* ---------- Navigation ---------- */
function show(id) { $$('.screen').forEach(s => s.classList.toggle('active', s.id === id)); }
let speechT;
function say(msg) { $('#speech').textContent = msg; clearTimeout(speechT); speechT = setTimeout(() => $('#speech').textContent = '', 3000); }

/* ---------- Maison ---------- */
const mood = () => (S.hunger < 25 || S.joy < 25 || S.energy < 15) ? 'sad' : (S.hunger > 60 && S.joy > 60 ? 'happy' : 'ok');
let particles = [];
function updateHUD() {
  $('#petName').textContent = S.name; $('#coins').textContent = '🪙 ' + S.coins; $('#coins2').textContent = '🪙 ' + S.coins;
  $('#sHunger').style.width = S.hunger + '%'; $('#sJoy').style.width = S.joy + '%'; $('#sEnergy').style.width = S.energy + '%';
  $('#muteBtn').textContent = S.muted ? '🔇' : '🔊';
}
function tick(dtSec) {
  const k = S.sleeping ? 0.3 : 1;
  S.hunger = clamp(S.hunger - 0.25 * dtSec * k);
  S.joy = clamp(S.joy - 0.15 * dtSec * k);
  S.energy = clamp(S.energy + (S.sleeping ? 1.5 : -0.12) * dtSec);
  if (S.sleeping && S.energy >= 100) { S.sleeping = false; say('Bien dormi !'); }
}
function homeLoop() {
  const cv = $('#room'), c = cv.getContext('2d');
  drawRoom(c, cv.width, cv.height);
  drawPet(c, cv.width / 2, cv.height * 0.58, 170, { mood: mood(), color: S.color, hat: S.hat, sleeping: S.sleeping });
  particles = particles.filter(p => (p.life -= 0.02) > 0);
  c.font = '28px sans-serif'; particles.forEach(p => { p.y -= 1; c.globalAlpha = p.life; c.fillText(p.e, p.x, p.y); }); c.globalAlpha = 1;
}
function burst(e) { for (let i = 0; i < 5; i++) particles.push({ e, x: 140 + rnd(0, 80), y: 220, life: 1 }); }
function openFeed() {
  const have = SHOP.food.filter(f => S.inv[f.id] > 0);
  if (!have.length) { say("Plus de nourriture ! Va à la boutique."); Audio_.play('nope'); return; }
  eat(have[(S._feedIdx = (S._feedIdx || 0) + 1) % have.length]); // alterne entre les aliments possédés
}
function eat(f) {
  S.inv[f.id]--; S.hunger = clamp(S.hunger + f.hunger); S.joy = clamp(S.joy + f.joy);
  burst(f.icon); Audio_.play('eat'); say('Miam ! ' + f.name); updateHUD(); save();
}
function petTap() {
  if (S.sleeping) return; S.joy = clamp(S.joy + 2); burst('❤️'); Audio_.play('tap'); say(['Hihi !', 'Encore !', 'Tu es gentil·le !'][Math.floor(rnd(0, 3))]); updateHUD();
}

/* ---------- Boutique ---------- */
let tab = 'food';
function renderShop() {
  $('#shopTabs').innerHTML = Object.keys(TAB_NAMES).map(k => `<button data-tab="${k}" class="${k === tab ? 'on' : ''}">${TAB_NAMES[k]}</button>`).join('');
  $('#shopList').innerHTML = SHOP[tab].map(it => {
    let label, dis = false;
    if (tab === 'food') label = `🪙 ${it.price} (x${S.inv[it.id] || 0})`;
    else if (S.own[tab].includes(it.id)) { const cur = { hats: S.hat, rooms: S.room, colors: S.color }[tab]; label = cur === it.id ? 'Équipé' : 'Équiper'; dis = cur === it.id; }
    else label = `🪙 ${it.price}`;
    return `<div class="item"><b>${it.icon}</b>${it.name}<button data-id="${it.id}" ${dis ? 'disabled' : ''}>${label}</button></div>`;
  }).join('');
  updateHUD();
}
function shopClick(id) {
  const it = SHOP[tab].find(i => i.id === id);
  const owned = tab !== 'food' && S.own[tab].includes(id);
  if (!owned) {
    if (S.coins < it.price) { Audio_.play('nope'); return; }
    S.coins -= it.price; Audio_.play('buy');
    if (tab === 'food') S.inv[id] = (S.inv[id] || 0) + 1; else S.own[tab].push(id);
  }
  if (tab === 'hats') S.hat = id; if (tab === 'rooms') S.room = id; if (tab === 'colors') S.color = id;
  save(); renderShop();
}

/* ---------- Mini-jeux ---------- */
let G = null; // jeu en cours
function startGame(name) {
  const cv = $('#gameCanvas'); const w = cv.width, h = cv.height;
  G = { name, score: 0, over: false, t0: performance.now(), ...games[name].init(w, h) };
  $('#gameTitle').textContent = games[name].title; $('#gameScore').textContent = '0';
  show('game');
}
function endGame(win) {
  if (G.over) return; G.over = true;
  const coins = Math.round(G.score * games[G.name].rate);
  S.coins += coins; S.joy = clamp(S.joy + 10 + Math.min(30, G.score)); S.energy = clamp(S.energy - 8); save();
  Audio_.play(win ? 'win' : 'lose'); updateHUD();
  $('#resTitle').textContent = win ? 'Bravo !' : 'Terminé !'; $('#resText').textContent = `Score : ${G.score} — +${coins} 🪙`;
  show('result');
}
const games = {
  catch: {
    title: 'Attrape-fruits', rate: 1,
    init: (w, h) => ({ x: w / 2, items: [], spawn: 0, time: 30, lives: 3, tx: w / 2 }),
    update(g, dt, w, h) {
      g.x += (g.tx - g.x) * Math.min(1, dt * 12); g.time -= dt; g.spawn -= dt;
      if (g.spawn <= 0) { g.spawn = rnd(0.35, 0.8); const bad = Math.random() < 0.2; g.items.push({ x: rnd(30, w - 30), y: -20, bad, e: bad ? '💣' : ['🍎', '🍌', '🍇', '🍓'][Math.floor(rnd(0, 4))], v: rnd(150, 260) + (30 - g.time) * 4 }); }
      g.items.forEach(i => i.y += i.v * dt);
      g.items = g.items.filter(i => {
        if (i.y > h - 90 && i.y < h - 40 && Math.abs(i.x - g.x) < 45) {
          if (i.bad) { g.lives--; Audio_.play('lose'); } else { g.score++; Audio_.play('coin'); } return false;
        }
        return i.y < h + 20;
      });
      if (g.time <= 0 || g.lives <= 0) endGame(g.lives > 0);
    },
    draw(c, g, w, h) {
      c.fillStyle = '#bfe9ff'; c.fillRect(0, 0, w, h); c.fillStyle = '#8fd36b'; c.fillRect(0, h - 40, w, 40);
      c.font = '34px sans-serif'; c.textAlign = 'center'; g.items.forEach(i => c.fillText(i.e, i.x, i.y));
      drawPet(c, g.x, h - 70, 70, { mood: 'happy', color: S.color, hat: S.hat });
      c.fillStyle = '#222'; c.font = '18px sans-serif'; c.textAlign = 'left'; c.fillText(`⏱ ${Math.ceil(g.time)}   ❤️ ${g.lives}`, 10, 24);
    },
    pointer: (g, x) => g.tx = x,
  },
  memory: {
    title: 'Mémoire', rate: 3,
    init: (w, h) => {
      const em = ['🍎', '🍌', '🍇', '🍓', '🥕', '🍒'], deck = [...em, ...em].sort(() => Math.random() - 0.5);
      return { cards: deck.map((e, i) => ({ e, i, up: false, done: false })), first: null, lock: 0, moves: 0, pairs: 0 };
    },
    update(g, dt) {
      if (g.lock > 0 && (g.lock -= dt) <= 0) { g.cards.forEach(c => { if (!c.done) c.up = false; }); g.first = null; }
      if (g.pairs === 6 && !G.over) { G.score = Math.max(1, 12 - Math.floor(g.moves / 2)); $('#gameScore').textContent = G.score; endGame(true); }
    },
    draw(c, g, w, h) {
      c.fillStyle = '#ffe9a8'; c.fillRect(0, 0, w, h); c.font = '40px sans-serif'; c.textAlign = 'center';
      g.cards.forEach((k, i) => {
        const cx = 20 + (i % 3) * 112, cy = 40 + Math.floor(i / 3) * 106;
        c.fillStyle = k.up || k.done ? '#fff' : '#7c5cff'; c.fillRect(cx, cy, 100, 94); c.fillStyle = '#222';
        if (k.up || k.done) c.fillText(k.e, cx + 50, cy + 62); else c.fillText('?', cx + 50, cy + 62);
      });
      c.fillStyle = '#222'; c.font = '18px sans-serif'; c.textAlign = 'left'; c.fillText('Coups : ' + g.moves, 10, 24);
    },
    pointer(g, x, y) {
      if (g.lock > 0) return;
      const col = Math.floor((x - 20) / 112), row = Math.floor((y - 40) / 106);
      if (col < 0 || col > 2 || row < 0 || row > 3) return;
      const k = g.cards[row * 3 + col]; if (k.up || k.done) return;
      k.up = true; Audio_.play('tap');
      if (!g.first) g.first = k;
      else { g.moves++; if (g.first.e === k.e) { g.first.done = k.done = true; g.pairs++; g.first = null; Audio_.play('coin'); } else g.lock = 0.8; }
    },
  },
  reflex: {
    title: 'Réflexes', rate: 2,
    init: () => ({ state: 'wait', at: performance.now() + rnd(1000, 3000), round: 0, total: 0, msg: 'Touche quand l\'écran devient vert !' }),
    update(g) { if (g.state === 'wait' && performance.now() >= g.at) { g.state = 'go'; g.go = performance.now(); } },
    draw(c, g, w, h) {
      c.fillStyle = g.state === 'go' ? '#4cd964' : g.state === 'early' ? '#ff6b6b' : '#ffb84d'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#fff'; c.font = '22px sans-serif'; c.textAlign = 'center'; c.fillText(g.msg, w / 2, h / 2); c.fillText(`Manche ${Math.min(g.round + 1, 5)}/5`, w / 2, 40);
    },
    pointer(g) {
      if (g.state === 'wait') { g.state = 'early'; g.msg = 'Trop tôt ! Touche pour réessayer'; Audio_.play('nope'); return; }
      if (g.state === 'early') { g.state = 'wait'; g.at = performance.now() + rnd(1000, 3000); g.msg = 'Attends le vert…'; return; }
      const ms = performance.now() - g.go; g.round++; g.total += ms;
      G.score += ms < 300 ? 4 : ms < 500 ? 2 : 1; $('#gameScore').textContent = G.score; Audio_.play('coin');
      if (g.round >= 5) { endGame(true); return; }
      g.state = 'wait'; g.at = performance.now() + rnd(1000, 3000); g.msg = Math.round(ms) + ' ms — attends le vert…';
    },
  },
};

/* ---------- Boucle principale ---------- */
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  const active = document.querySelector('.screen.active').id;
  if (S) {
    if (active === 'home' || active === 'shop' || active === 'games') { tick(dt); }
    if (active === 'home') { homeLoop(); updateHUD(); }
  }
  if (active === 'game' && G && !G.over) {
    const cv = $('#gameCanvas'), c = cv.getContext('2d'), gm = games[G.name];
    gm.update(G, dt, cv.width, cv.height); gm.draw(c, G, cv.width, cv.height);
    if (G.name === 'catch') $('#gameScore').textContent = G.score;
  }
  if (active === 'title') { const c = $('#titlePet').getContext('2d'); c.clearRect(0, 0, 200, 200); drawPet(c, 100, 100, 150, { mood: 'happy' }); }
  if (active === 'loading') { const c = $('#loadPet').getContext('2d'); c.clearRect(0, 0, 160, 160); drawPet(c, 80, 80, 110, { mood: 'ok' }); }
  requestAnimationFrame(frame);
}

/* ---------- Événements ---------- */
function pointerPos(e, cv) {
  const r = cv.getBoundingClientRect(), p = e.touches ? e.touches[0] : e;
  return [(p.clientX - r.left) * cv.width / r.width, (p.clientY - r.top) * cv.height / r.height];
}
function bind() {
  document.addEventListener('pointerdown', () => { Audio_.init(); Audio_.startMusic(); }, { once: true });
  $('#startBtn').onclick = () => {
    const name = $('#nameInput').value.trim() || 'Mimi'; S = newSave(name); S._feedIdx = 0; save(); enterHome();
  };
  $$('nav button').forEach(b => b.onclick = () => {
    const a = b.dataset.act; Audio_.play('tap');
    if (a === 'feed') openFeed();
    if (a === 'play') { if (S.sleeping || S.energy < 10) say('Trop fatigué…'); else show('games'); }
    if (a === 'sleep') { S.sleeping = !S.sleeping; say(S.sleeping ? 'Bonne nuit…' : 'Réveil !'); save(); }
    if (a === 'shop') { renderShop(); show('shop'); }
  });
  $('#room').addEventListener('pointerdown', petTap);
  $$('.back').forEach(b => b.onclick = () => { Audio_.play('tap'); show(b.closest('section').id === 'games' || b.closest('section').id === 'shop' ? 'home' : 'home'); });
  $('#muteBtn').onclick = () => { S.muted = !S.muted; if (S.muted) Audio_.stopMusic(); else Audio_.startMusic(); updateHUD(); save(); };
  $('#shopTabs').onclick = e => { if (e.target.dataset.tab) { tab = e.target.dataset.tab; renderShop(); } };
  $('#shopList').onclick = e => { if (e.target.dataset.id) shopClick(e.target.dataset.id); };
  $$('[data-game]').forEach(b => b.onclick = () => startGame(b.dataset.game));
  $('#quitGame').onclick = () => { if (G) G.over = true; show('games'); };
  $('#resOk').onclick = () => show('home');
  const gc = $('#gameCanvas');
  const ptr = e => { if (!G || G.over) return; const [x, y] = pointerPos(e, gc); games[G.name].pointer(G, x, y); };
  gc.addEventListener('pointerdown', ptr);
  gc.addEventListener('pointermove', e => { if (G && G.name === 'catch') ptr(e); });
  window.addEventListener('keydown', e => { if (G && G.name === 'catch' && !G.over) { if (e.key === 'ArrowLeft') G.tx -= 50; if (e.key === 'ArrowRight') G.tx += 50; } });
  document.addEventListener('visibilitychange', () => { if (S) save(); });
}
function enterHome() {
  updateHUD(); show('home');
  if (!S.muted) Audio_.startMusic();
}

/* ---------- Chargement ---------- */
function boot() {
  bind();
  const steps = ['Préparation du décor…', 'Réveil du compagnon…', 'Accordage des sons…', 'Remplissage de la boutique…', 'Prêt !'];
  let i = 0;
  const run = () => {
    $('#loadBar').style.width = ((i + 1) / steps.length * 100) + '%'; $('#loadText').textContent = steps[i]; i++;
    if (i < steps.length) return setTimeout(run, 500);
    setTimeout(() => {
      const sv = load();
      if (sv) {
        S = Object.assign(newSave(sv.name), sv); S._feedIdx = 0;
        const away = Math.min(8 * 3600, (Date.now() - S.t) / 1000); tick(away * 0.1); // décroissance hors-ligne atténuée
        enterHome();
      } else show('title');
    }, 400);
  };
  run(); requestAnimationFrame(frame);
}
boot();
