/* =========================================================
   디테일: 소리 · 말풍선 타이핑 · 생각 풍선 · 그림자/먼지
          · 스스로 하는 행동 · 낮/밤 · 행성 날씨 · HUD 반응 · 아이템 설명
   ========================================================= */

/* ---------------- 소리 (파일 없이 Web Audio로 합성) ---------------- */
const SFX = { ctx: null, on: localStorage.getItem('ag_sound') !== 'off', last: {} };
function audioCtx() {
  if (!SFX.ctx) { try { SFX.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } }
  if (SFX.ctx.state === 'suspended') SFX.ctx.resume();
  return SFX.ctx;
}
document.addEventListener('pointerdown', () => { if (SFX.on) audioCtx(); }, { once: true });
function tone({ f = 600, f2, d = 0.12, type = 'sine', v = 0.05, delay = 0 }) {
  if (!SFX.on) return;
  const c = audioCtx(); if (!c) return;
  const t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(v, t + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(g).connect(c.destination); o.start(t); o.stop(t + d + 0.03);
}
function throttle(key, ms) { const now = performance.now(); if (now - (SFX.last[key] || 0) < ms) return false; SFX.last[key] = now; return true; }
const sfx = {
  chirp() {                                       // 외계인 울음: 어릴수록 높은 소리
    if (!throttle('chirp', 250)) return;
    const b = 950 - (G.state?.level || 1) * 22;
    tone({ f: b, f2: b * 1.5, d: 0.09, type: 'triangle', v: 0.045 });
    tone({ f: b * 1.35, f2: b * 1.05, d: 0.09, type: 'triangle', v: 0.035, delay: 0.09 });
  },
  pop()   { if (throttle('pop', 120)) tone({ f: 480, f2: 900, d: 0.07, v: 0.035 }); },
  coin()  { if (!throttle('coin', 300)) return; tone({ f: 988, d: 0.07, type: 'square', v: 0.02 }); tone({ f: 1319, d: 0.12, type: 'square', v: 0.02, delay: 0.07 }); },
  level() { [523, 659, 784, 1047].forEach((f, i) => tone({ f, d: 0.2, type: 'triangle', v: 0.05, delay: i * 0.09 })); },
  buy()   { tone({ f: 700, d: 0.06, v: 0.04 }); tone({ f: 1050, d: 0.1, v: 0.04, delay: 0.06 }); },
  beam()  { if (throttle('beam', 800)) tone({ f: 180, f2: 1100, d: 1.1, type: 'sawtooth', v: 0.018 }); },
  thud()  { tone({ f: 150, f2: 55, d: 0.18, v: 0.09 }); },
  alarm() { [0, 0.3, 0.6].forEach(dl => tone({ f: 880, f2: 660, d: 0.22, type: 'square', v: 0.025, delay: dl })); },
};
function soundBtnUpdate() { const b = $('#soundBtn'); if (b) { b.textContent = SFX.on ? '🔊' : '🔇'; b.title = SFX.on ? '소리 끄기' : '소리 켜기'; } }
$('#soundBtn').onclick = () => {
  SFX.on = !SFX.on; localStorage.setItem('ag_sound', SFX.on ? 'on' : 'off'); soundBtnUpdate();
  if (SFX.on) { audioCtx(); sfx.chirp(); }
};
soundBtnUpdate();

/* ---------------- 말풍선: 한 글자씩 + 울음소리 ---------------- */
let typeTimer;
const _say = say;
say = function (text, ms = 2600) {
  _say(text, ms + text.length * 25);
  const b = $('#bubble'), chars = [...String(text)];
  clearInterval(typeTimer);
  let i = 0;
  const draw = () => { b.innerHTML = `<span>${esc(chars.slice(0, i).join(''))}</span><span class="ghost">${esc(chars.slice(i).join(''))}</span>`; };
  draw();
  typeTimer = setInterval(() => { i++; draw(); if (i >= chars.length) clearInterval(typeTimer); }, 28);
  sfx.chirp();
};

/* ---------------- 효과음 연결 ---------------- */
const _popFx = popFx;      popFx = function (e, n) { _popFx(e, n); sfx.pop(); };
const _levelUp2 = levelUp; levelUp = function () { _levelUp2(); sfx.level(); };
const _buyItem = buyItem;  buyItem = function (id) { const c = G.state.coins; _buyItem(id); if (G.state.coins < c) sfx.buy(); };
const _beam = beam;        beam = function (on, x, y) { _beam(on, x, y); if (on) sfx.beam(); };
const _startDisaster = startDisaster; startDisaster = function (t) { _startDisaster(t); sfx.alarm(); };

/* ---------------- 생각 풍선 (상태가 나쁘면 머리 위에) ---------------- */
function showThought() {
  const s = G.state, st = s.stats, el = $('#thought');
  if (!el || s.sleeping || G.alien.busy || $('#bubble').classList.contains('show')) return;
  const needs = [];
  if (st.full < 30) needs.push('🍽️');
  if (st.energy < 25) needs.push('💤');
  if (st.clean < 30) needs.push('🫧');
  if (st.happy < 30) needs.push('🥺');
  if (!needs.length) return;
  el.textContent = pick(needs);
  el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
}

/* ---------------- 그림자 · 먼지 ---------------- */
let lastDust = 0;
function dust(x, y, n = 2, big = false) {
  const p = PLANETS[G.state.location], g = gravG();
  for (let i = 0; i < n; i++) {
    const d = document.createElement('div'); d.className = 'dust';
    const sz = (big ? rand(10, 18) : rand(5, 10));
    Object.assign(d.style, { left: x + rand(-14, 14) + 'px', top: y - sz / 2 + 'px', width: sz + 'px', height: sz + 'px', background: p.c1 });
    d.style.setProperty('--dx', rand(-28, 28) * (big ? 1.6 : 1) + 'px');
    d.style.setProperty('--dy', -rand(6, 22) / Math.max(g, 0.3) + 'px');              // 저중력이면 높이, 오래 떠 있음
    d.style.setProperty('--dur', clamp(1.4 / Math.sqrt(Math.max(g, 0.05)), 0.5, 3.5) + 's');
    $('#fx').appendChild(d); setTimeout(() => d.remove(), 3600);
  }
}
const _updateAlien = updateAlien;
updateAlien = function (t, dt) {
  _updateAlien(t, dt);
  const a = G.alien, el = $('#alien'), sh = el.querySelector('.alien-shadow');
  // 그림자는 땅에 남고, 높이 뜰수록 작고 흐려짐
  const k = clamp(1 - a.jump / 320, 0.25, 1);
  sh.style.transform = `translateY(${a.jump}px) scale(${k})`;
  sh.style.opacity = $('#alien').classList.contains('away') ? 0 : k;
  // 걸을 때 발밑 먼지
  if (el.classList.contains('walking') && t - lastDust > 300) {
    lastDust = t;
    dust(a.x, groundY(a.x) + 6, 1);
  }
  // 혼자 장난감으로 가서 놀기
  if (G.selfToy) {
    if (a.held || a.busy) G.selfToy = null;
    else if (a.target == null) selfPlayArrive();
  }
};
const _onLand = onLand;
onLand = function () {
  const a = G.alien;
  if (a.thrown && a.maxFall > 900) sfx.thud();
  dust(a.x, groundY(a.x) + 6, a.thrown ? 6 : 3, a.thrown);
  _onLand();
};

/* ---------------- 스스로 하는 행동 ---------------- */
G.nextIdle = 0;
function idleBehavior() {
  const s = G.state, a = G.alien;
  if (!s || s.sleeping || a.busy || a.held || a.target != null || a.jump > 0 || G.event || G.traveling || G.selfToy) return;
  const now = performance.now();
  if (now < G.nextIdle) return;
  G.nextIdle = now + rand(14000, 26000);
  const opts = [];
  const toys = hereIsHome() ? $$('#toys .toy') : [];
  if (toys.length) opts.push('toy', 'toy');
  opts.push('ufo', 'look');
  if (s.stats.energy < 35) opts.push('yawn', 'yawn');
  if (isNight()) opts.push('night', 'night');
  if (s.level >= 5) opts.push('hum');
  const act = pick(opts), baby = s.level < 5;
  if (act === 'toy') {
    const el = pick(toys), tx = +el.dataset.x, w = sizePx(s.level);
    G.selfToy = el.dataset.toy;
    a.target = clamp(tx + (a.x < tx ? -(w / 2 + 16) : (w / 2 + 16)), w / 2, G.geo.W - w / 2);
  } else if (act === 'ufo') {
    a.flip = +ufoEl.dataset.x < a.x;
    say(baby ? '뀨? (UFO 빤히)' : pick(['UFO 타고 또 여행 가고 싶다~', '저 UFO, 오늘도 반짝반짝하네', '다음엔 어디 가 볼까?']));
  } else if (act === 'look') {
    a.flip = !a.flip;
    say(baby ? pick(['뀨?', '(두리번두리번)']) : pick([`${PLANETS[s.location].name} 바람 냄새가 좋아`, '저기 뭐가 반짝였어!', '(두리번두리번)']));
  } else if (act === 'yawn') {
    flash('sit', 1400);
    say(baby ? '뀨아암~' : pick(['하아암~ 졸려…', '눈꺼풀이 무거워…']));
  } else if (act === 'night') {
    a.flip = false;
    say(baby ? '뀨~ (별 구경)' : pick(['별이 정말 예쁘다…', '밤하늘은 언제 봐도 좋아', '쉿, 별들이 속삭이고 있어']));
  } else {
    say(pick(['♪ 뀨뀨~ 뀨루루~ ♪', '♫ 우주를 여행하는 노래 ♫', '♪ 랄랄라~ ♪']));
    popFx('🎵', 2);
  }
}
function selfPlayArrive() {
  const id = G.selfToy; G.selfToy = null;
  const el = $(`#toys [data-toy="${id}"]`), s = G.state, info = TOY_INFO[id];
  if (!el || !info) return;
  G.alien.flip = +el.dataset.x < G.alien.x;
  el.classList.add('playing'); setTimeout(() => el.classList.remove('playing'), 2200);
  doJump(Math.max(s.level, 3), 0.75);
  say(pick(s.level < 5 ? info.baby : info.line));
  if (info.friend) setTimeout(() => toySay(id, pick(info.friend)), 700);
  G.alien.idleUntil = performance.now() + 3000;
}

/* ---------------- 낮 / 밤 (실제 시간) ---------------- */
function dayPhase(h = new Date().getHours()) {
  if (h >= 5 && h < 7) return { k: 'dawn', name: '새벽', icon: '🌅' };
  if (h >= 7 && h < 17) return { k: 'day', name: '낮', icon: '☀️' };
  if (h >= 17 && h < 20) return { k: 'dusk', name: '저녁', icon: '🌇' };
  return { k: 'night', name: '밤', icon: '🌙' };
}
const isNight = () => dayPhase().k === 'night';
function updateDaylight() {
  const ph = dayPhase(), el = $('#daylight'), c = $('#clock');
  if (el) el.className = 'daylight ' + ph.k;
  if (c) c.innerHTML = `${ph.icon} <b>${ph.name}</b> ${new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit', hour12: false })}${G.state && WEATHER[G.state.location] ? ` <span class="wx-name">· ${WEATHER[G.state.location].label}</span>` : ''}`;
}

/* ---------------- 행성 날씨 ---------------- */
const wx = { cv: null, ctx: null, W: 0, H: 0, parts: [], loc: null, raf: 0 };
const WEATHER = {
  moon:      { n: 10, label: '고요함',            make: () => ({ k: 'spark', x: rand(0, wx.W), y: rand(wx.H * .62, wx.H), vx: 0, vy: 0, r: rand(.8, 1.6), life: rand(1, 3), c: '230,235,255' }) },
  mercury:   { n: 40, label: '태양 불씨',          make: () => ({ k: 'dot', x: rand(0, wx.W), y: rand(wx.H * .6, wx.H), vx: rand(-6, 6), vy: rand(-30, -12), r: rand(1, 2.4), life: rand(2, 5), c: '255,170,80', glow: 1 }) },
  venus:     { n: 12, label: '황금빛 안개',        make: () => ({ k: 'blob', x: rand(0, wx.W * 1.2), y: rand(wx.H * .1, wx.H * .8), vx: rand(-14, -5), vy: 0, r: rand(70, 160), life: 99, c: '255,205,110', a: .07 }) },
  mars:      { n: 110, label: '모래폭풍',          gust: 1, make: () => ({ k: 'streak', x: rand(-wx.W * .3, wx.W), y: rand(wx.H * .15, wx.H), vx: rand(180, 380), vy: rand(-8, 8), r: rand(8, 26), life: 99, c: '232,140,90', a: rand(.15, .4) }) },
  jupiter:   { n: 9,  label: '소용돌이 구름',      make: () => ({ k: 'blob', x: rand(0, wx.W * 1.2), y: rand(wx.H * .05, wx.H * .55), vx: rand(-22, -8), vy: 0, r: rand(50, 120), life: 99, c: pick(['233,200,160', '200,150,110']), a: .06, flat: 1 }) },
  saturn:    { n: 55, label: '고리 얼음 결정',     make: () => ({ k: 'spark', x: rand(0, wx.W), y: rand(-20, wx.H * .5), vx: rand(-6, 6), vy: rand(14, 34), r: rand(.8, 2), life: rand(6, 12), c: '255,240,200' }) },
  uranus:    { n: 80, label: '얼음 바람',          make: () => ({ k: 'streak', x: rand(-wx.W * .2, wx.W), y: rand(-20, wx.H), vx: rand(110, 170), vy: rand(50, 80), r: rand(6, 14), life: 99, c: '170,240,250', a: rand(.15, .35) }) },
  neptune:   { n: 45, label: '다이아몬드 비',      make: () => ({ k: 'diamond', x: rand(0, wx.W), y: rand(-40, wx.H * .6), vx: rand(-10, 0), vy: rand(110, 190), r: rand(2, 3.6), life: 99, c: '225,238,255' }) },
  asteroid:  { n: 16, label: '떠다니는 자갈',      make: () => ({ k: 'rock', x: rand(0, wx.W), y: rand(0, wx.H * .7), vx: rand(-12, 12), vy: rand(-6, 6), r: rand(2, 5), life: 99, rot: rand(0, 6), c: '170,150,130' }) },
  blackhole: { n: 90, label: '빨려드는 빛',        make: () => ({ k: 'orbit', ang: rand(0, 6.28), rad: rand(60, Math.max(wx.W, wx.H) * .7), r: rand(.8, 2), life: 99, c: pick(['253,230,138', '249,115,22', '216,180,254']) }) },
  andromeda: { n: 45, label: '떠오르는 별빛',      make: () => ({ k: 'dot', x: rand(0, wx.W), y: rand(wx.H * .3, wx.H), vx: rand(-5, 5), vy: rand(-22, -8), r: rand(1.2, 3), life: rand(4, 8), c: pick(['142,240,220', '244,170,220', '200,200,255']), glow: 1 }) },
};
function wxInit() {
  wx.cv = $('#weather'); wx.ctx = wx.cv.getContext('2d');
  const resize = () => {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    wx.W = wx.cv.clientWidth; wx.H = wx.cv.clientHeight;
    wx.cv.width = wx.W * dpr; wx.cv.height = wx.H * dpr; wx.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    wx.loc = null;                                    // 크기가 바뀌면 입자를 다시 뿌림
  };
  resize(); new ResizeObserver(resize).observe(wx.cv);
  let lt = performance.now();
  const loop = t => {
    const dt = Math.min((t - lt) / 1000, 0.05); lt = t;
    wxFrame(t, dt);
    wx.raf = requestAnimationFrame(loop);
  };
  wx.raf = requestAnimationFrame(loop);
}
function wxFrame(t, dt) {
  const ctx = wx.ctx; if (!ctx) return;
  ctx.clearRect(0, 0, wx.W, wx.H);
  const s = G.state; if (!s || !wx.W) return;
  const cfg = WEATHER[s.location]; if (!cfg) return;
  if (wx.loc !== s.location) { wx.loc = s.location; wx.parts = Array.from({ length: cfg.n }, () => cfg.make()); }
  const gust = cfg.gust ? 0.55 + 0.45 * Math.sin(t / 3500) : 1;
  const bh = { x: wx.W * 0.8, y: wx.H * 0.25 };
  for (let i = 0; i < wx.parts.length; i++) {
    let p = wx.parts[i];
    p.age = (p.age || 0) + dt;
    if (p.k === 'orbit') {
      p.ang += dt * (40 / Math.max(p.rad, 20)); p.rad -= dt * (18 + 2400 / Math.max(p.rad, 20));
      p.x = bh.x + Math.cos(p.ang) * p.rad; p.y = bh.y + Math.sin(p.ang) * p.rad * 0.45;
      if (p.rad < 28) { wx.parts[i] = cfg.make(); continue; }
    } else {
      p.x += p.vx * dt * gust; p.y += p.vy * dt;
    }
    const out = p.x < -200 || p.x > wx.W + 200 || p.y < -60 || p.y > wx.H + 40;
    if (out || p.age > p.life) {
      wx.parts[i] = cfg.make();
      if (p.k === 'streak' || p.k === 'blob') wx.parts[i].x = p.vx > 0 ? rand(-200, -20) : wx.W + rand(20, 200);
      continue;
    }
    const fade = p.life < 99 ? Math.sin(Math.min(p.age / p.life, 1) * Math.PI) : 1;
    if (p.k === 'dot' || p.k === 'spark') {
      const tw = p.k === 'spark' ? 0.5 + 0.5 * Math.sin(t / 180 + i) : 1;
      ctx.fillStyle = `rgba(${p.c},${0.85 * fade * tw})`;
      if (p.glow) { ctx.shadowColor = `rgba(${p.c},.9)`; ctx.shadowBlur = 8; }
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.28); ctx.fill(); ctx.shadowBlur = 0;
    } else if (p.k === 'streak') {
      const len = p.r * (cfg.gust ? gust * 1.4 : 1), sp = Math.hypot(p.vx, p.vy);
      ctx.strokeStyle = `rgba(${p.c},${p.a * gust})`; ctx.lineWidth = 1.4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx / sp * len, p.y - p.vy / sp * len); ctx.stroke();
    } else if (p.k === 'blob') {
      const gr = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
      gr.addColorStop(0, `rgba(${p.c},${p.a})`); gr.addColorStop(1, `rgba(${p.c},0)`);
      ctx.fillStyle = gr;
      ctx.save(); if (p.flat) { ctx.translate(p.x, p.y); ctx.scale(2.2, 0.5); ctx.translate(-p.x, -p.y); }
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.28); ctx.fill(); ctx.restore();
    } else if (p.k === 'diamond') {
      ctx.fillStyle = `rgba(${p.c},.9)`; ctx.shadowColor = 'rgba(200,225,255,.9)'; ctx.shadowBlur = 6;
      ctx.beginPath(); ctx.moveTo(p.x, p.y - p.r * 1.6); ctx.lineTo(p.x + p.r, p.y); ctx.lineTo(p.x, p.y + p.r * 1.6); ctx.lineTo(p.x - p.r, p.y); ctx.closePath(); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(225,238,255,.18)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(p.x, p.y - p.r * 1.6); ctx.lineTo(p.x - p.vx * .08, p.y - p.vy * .08); ctx.stroke();
    } else if (p.k === 'rock') {
      p.rot += dt * 0.6;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.fillStyle = `rgba(${p.c},.85)`; ctx.fillRect(-p.r, -p.r * .7, p.r * 2, p.r * 1.4); ctx.restore();
    } else if (p.k === 'orbit') {
      ctx.fillStyle = `rgba(${p.c},${clamp(p.rad / 200, .2, .9)})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.28); ctx.fill();
    }
  }
}

/* ---------------- HUD 반응: 코인 숫자 · 상태 바 ---------------- */
G.coinShown = null; G.prevStats = null;
function animateCoins(from, to) {
  const t0 = performance.now(), el = $('#hudCoins');
  const step = t => {
    const k = Math.min((t - t0) / 600, 1), e = 1 - Math.pow(1 - k, 3);
    el.textContent = fmt(from + (to - from) * e);
    if (k < 1 && G.coinShown === to) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
const _renderHud2 = renderHud;
renderHud = function () {
  _renderHud2();
  const s = G.state; if (!s) return;
  if (G.coinShown == null) G.coinShown = s.coins;
  if (s.coins !== G.coinShown) {
    const from = G.coinShown; G.coinShown = s.coins;
    animateCoins(from, s.coins);
    if (s.coins > from) {
      sfx.coin();
      const c = $('.hud-coin'); c.classList.remove('bump'); void c.offsetWidth; c.classList.add('bump');
    }
  } else $('#hudCoins').textContent = fmt(s.coins);
  const prev = G.prevStats;
  STAT_DEF.forEach(d => {
    const el = $(`[data-stat="${d.k}"]`); if (!el || !prev) return;
    const diff = s.stats[d.k] - prev[d.k];
    if (diff >= 3 || diff <= -5) { const c = diff > 0 ? 'up' : 'down'; el.classList.remove('up', 'down'); void el.offsetWidth; el.classList.add(c); }
  });
  G.prevStats = { ...s.stats };
  $('#hudStats') && ($('#hudStats').title = '포만감·청결도는 시간이 지나면 줄고, 에너지는 놀거나 탐사하면 줄어요. 행복도가 70 이상이면 경험치 +20%');
};

/* ---------------- 아이템 설명 (마우스를 올리면) ---------------- */
function effText(it) {
  const map = { full: '포만', happy: '행복', energy: '에너지', clean: '청결', xp: 'XP' };
  const e = Object.entries(it.eff || {}).map(([k, v]) => `${map[k]} ${v > 0 ? '+' : ''}${v}`).join(' · ');
  return `${it.name}\n${it.desc}${e ? `\n효과: ${e}` : ''}`;
}
const _renderQuick = renderQuick;
renderQuick = function () {
  _renderQuick();
  $$('#quickItems [data-use], #quickItems [data-play]').forEach(b => {
    const it = ITEM_MAP[b.dataset.use || b.dataset.play];
    if (it) b.title = effText(it) + (b.dataset.play ? '\n(클릭하면 같이 놀아요)' : '\n(클릭해서 사용)');
  });
};

/* ---------------- 매초 ---------------- */
const _tick2 = tick;
tick = function () {
  _tick2();
  if (!G.state) return;
  if (extraTick % 7 === 0) showThought();
  if (extraTick % 15 === 0 || extraTick === 1) updateDaylight();
  idleBehavior();
};
const _startGame2 = startGame;
startGame = function (state, image, isNew) {
  G.coinShown = null; G.prevStats = null; G.selfToy = null; G.nextIdle = performance.now() + 12000; wx.loc = null;
  _startGame2(state, image, isNew);
  updateDaylight();
};
const _buildScene3 = buildScene;
buildScene = function () { _buildScene3(); updateDaylight(); };       // 여행하면 날씨 이름도 바뀜
wxInit();
