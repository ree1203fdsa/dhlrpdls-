/* =========================================================
   외계인 키우기 - main
   ========================================================= */
const DB_URL = 'https://dhlrpdls-default-rtdb.asia-southeast1.firebasedatabase.app';
const MAX_LV = 20;

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rand = (a, b) => a + Math.random() * (b - a);
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const fmt = n => Math.floor(n).toLocaleString('ko-KR');
/* 받침에 맞는 조사 붙이기: jo('젤리','을','를') → '젤리를' */
function jo(word, withBatchim, without) {
  const w = String(word), c = w.charCodeAt(w.length - 1);
  if (c < 0xac00 || c > 0xd7a3) return w + without;
  const b = (c - 0xac00) % 28;
  if (withBatchim === '으로' && b === 8) return w + without;      // ㄹ 받침 + 로
  return w + (b ? withBatchim : without);
}

/* ---------------- Firebase Realtime DB (REST) ---------------- */
const db = {
  url: p => `${DB_URL}/${p.split('/').map(encodeURIComponent).join('/')}.json`,
  async get(p) {
    const r = await fetch(this.url(p));
    if (!r.ok) throw new Error(`DB 읽기 실패 (${r.status})`);
    return r.json();
  },
  async put(p, data, keepalive = false) {
    const r = await fetch(this.url(p), { method: 'PUT', body: JSON.stringify(data), keepalive, headers: { 'Content-Type': 'application/json' } });
    if (!r.ok) throw new Error(`DB 저장 실패 (${r.status})`);
    return r.json();
  },
};

/* ---------------- SHA-256 (비밀번호 해시) ---------------- */
const sha256 = (() => {
  const K = [], H0 = [];
  const frac = x => ((x - Math.floor(x)) * 0x100000000) | 0;
  for (let n = 2, c = 0; c < 64; n++) {
    let prime = true;
    for (let d = 2; d * d <= n; d++) if (n % d === 0) { prime = false; break; }
    if (prime) { if (c < 8) H0[c] = frac(Math.pow(n, 1 / 2)); K[c] = frac(Math.pow(n, 1 / 3)); c++; }
  }
  const rotr = (x, n) => (x >>> n) | (x << (32 - n));
  return str => {
    const bytes = new TextEncoder().encode(str);
    const len = bytes.length, total = Math.ceil((len + 9) / 64) * 64;
    const m = new Uint8Array(total); m.set(bytes); m[len] = 0x80;
    const dv = new DataView(m.buffer);
    dv.setUint32(total - 4, (len * 8) >>> 0);
    dv.setUint32(total - 8, Math.floor((len * 8) / 0x100000000));
    const h = H0.slice(), w = new Int32Array(64);
    for (let i = 0; i < total; i += 64) {
      for (let t = 0; t < 16; t++) w[t] = dv.getInt32(i + t * 4);
      for (let t = 16; t < 64; t++) {
        const a = w[t - 15], b = w[t - 2];
        const s0 = rotr(a, 7) ^ rotr(a, 18) ^ (a >>> 3);
        const s1 = rotr(b, 17) ^ rotr(b, 19) ^ (b >>> 10);
        w[t] = (w[t - 16] + s0 + w[t - 7] + s1) | 0;
      }
      let [A, B, C, D, E, F, G, Hh] = h;
      for (let t = 0; t < 64; t++) {
        const t1 = (Hh + (rotr(E, 6) ^ rotr(E, 11) ^ rotr(E, 25)) + ((E & F) ^ (~E & G)) + K[t] + w[t]) | 0;
        const t2 = ((rotr(A, 2) ^ rotr(A, 13) ^ rotr(A, 22)) + ((A & B) ^ (A & C) ^ (B & C))) | 0;
        Hh = G; G = F; F = E; E = (D + t1) | 0; D = C; C = B; B = A; A = (t1 + t2) | 0;
      }
      h[0] = (h[0] + A) | 0; h[1] = (h[1] + B) | 0; h[2] = (h[2] + C) | 0; h[3] = (h[3] + D) | 0;
      h[4] = (h[4] + E) | 0; h[5] = (h[5] + F) | 0; h[6] = (h[6] + G) | 0; h[7] = (h[7] + Hh) | 0;
    }
    return h.map(x => (x >>> 0).toString(16).padStart(8, '0')).join('');
  };
})();

/* ---------------- 공통 UI ---------------- */
function showScreen(id) {
  $$('.screen').forEach(s => s.classList.toggle('active', s.id === id));
}
function toast(msg, type = '') {
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = msg;
  $('#toasts').appendChild(el);
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 300); }, 2400);
}
function loading(on, text = '불러오는 중…') {
  $('#loadingText').textContent = text;
  $('#loading').classList.toggle('show', on);
}
function openModal(html) {
  $('#modalCard').innerHTML = html;
  $('#modal').classList.add('show');
  const btn = $('#modalCard [data-close]');
  if (btn) btn.onclick = closeModal;
}
function closeModal() { $('#modal').classList.remove('show'); }
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal') closeModal(); });

/* ---------------- 배경 별 ---------------- */
function starfield(canvas, { density = 0.00018, shooting = true } = {}) {
  const ctx = canvas.getContext('2d');
  let stars = [], W = 0, H = 0, shoot = null;
  const resize = () => {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    W = canvas.clientWidth; H = canvas.clientHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = Math.floor(W * H * density) + 60;
    stars = Array.from({ length: n }, () => ({
      x: Math.random() * W, y: Math.random() * H, r: Math.random() < .92 ? rand(.3, 1.1) : rand(1.2, 1.9),
      a: rand(.3, 1), s: rand(.4, 2), p: Math.random() * 6.28,
      c: pick(['255,255,255', '255,255,255', '200,210,255', '255,230,200', '180,240,255']),
    }));
  };
  const draw = t => {
    ctx.clearRect(0, 0, W, H);
    for (const s of stars) {
      const a = s.a * (0.55 + 0.45 * Math.sin(t / 1000 * s.s + s.p));
      ctx.fillStyle = `rgba(${s.c},${a})`;
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 6.28); ctx.fill();
    }
    if (shooting) {
      if (!shoot && Math.random() < 0.003) shoot = { x: rand(0, W), y: rand(0, H * .4), vx: rand(6, 10), vy: rand(2, 4), life: 1 };
      if (shoot) {
        const g = ctx.createLinearGradient(shoot.x, shoot.y, shoot.x - shoot.vx * 12, shoot.y - shoot.vy * 12);
        g.addColorStop(0, `rgba(255,255,255,${shoot.life})`); g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.strokeStyle = g; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(shoot.x, shoot.y); ctx.lineTo(shoot.x - shoot.vx * 12, shoot.y - shoot.vy * 12); ctx.stroke();
        shoot.x += shoot.vx; shoot.y += shoot.vy; shoot.life -= 0.015;
        if (shoot.life <= 0 || shoot.x > W + 100) shoot = null;
      }
    }
    requestAnimationFrame(draw);
  };
  resize();
  new ResizeObserver(resize).observe(canvas);
  requestAnimationFrame(draw);
}
starfield($('#bgStars'));

/* =========================================================
   1. 로그인 / 회원가입
   ========================================================= */
const ID_RE = /^[A-Za-z0-9_가-힣]{3,16}$/;
let session = { id: null };

$$('[data-auth-tab]').forEach(btn => btn.addEventListener('click', () => {
  const tab = btn.dataset.authTab;
  $$('[data-auth-tab]').forEach(b => b.classList.toggle('active', b === btn));
  $('.seg').classList.toggle('right', tab === 'signup');
  $('#loginForm').classList.toggle('active', tab === 'login');
  $('#signupForm').classList.toggle('active', tab === 'signup');
  $('#loginMsg').textContent = ''; $('#signupMsg').textContent = '';
}));

function bindEnable(inputs, button) {
  const check = () => { button.disabled = !inputs.every(i => i.value.trim().length > 0); };
  inputs.forEach(i => i.addEventListener('input', check));
  check();
}
bindEnable([$('#loginId'), $('#loginPw')], $('#loginBtn'));
bindEnable([$('#signupId'), $('#signupPw')], $('#signupBtn'));

$('#signupForm').addEventListener('submit', async e => {
  e.preventDefault();
  const id = $('#signupId').value.trim(), pw = $('#signupPw').value;
  const msg = $('#signupMsg'); msg.className = 'form-msg';
  if (!ID_RE.test(id)) return (msg.textContent = '아이디는 영문·숫자·한글·_ 로 3~16자여야 해요.');
  if (pw.length < 4) return (msg.textContent = '비밀번호는 4자 이상이어야 해요.');
  loading(true, '회원가입 중…');
  try {
    if (await db.get(`users/${id}/auth`)) { msg.textContent = '이미 사용 중인 아이디예요.'; return; }
    const salt = crypto.getRandomValues ? [...crypto.getRandomValues(new Uint8Array(8))].map(b => b.toString(16).padStart(2, '0')).join('') : String(Math.random()).slice(2);
    await db.put(`users/${id}/auth`, { salt, hash: sha256(salt + pw), createdAt: Date.now() });
    toast('회원가입 완료! 외계인을 만들어 볼까요? 🛸', 'good');
    login(id, null);
  } catch (err) { msg.textContent = err.message; }
  finally { loading(false); }
});

$('#loginForm').addEventListener('submit', async e => {
  e.preventDefault();
  const id = $('#loginId').value.trim(), pw = $('#loginPw').value;
  const msg = $('#loginMsg'); msg.className = 'form-msg';
  loading(true, '로그인 중…');
  try {
    const auth = ID_RE.test(id) ? await db.get(`users/${id}/auth`) : null;
    if (!auth || auth.hash !== sha256(auth.salt + pw)) { msg.textContent = '아이디 또는 비밀번호가 올바르지 않아요.'; return; }
    const game = await db.get(`users/${id}/game`);
    login(id, game);
  } catch (err) { msg.textContent = err.message; }
  finally { loading(false); }
});

async function login(id, game) {
  session.id = id;
  localStorage.setItem('ag_session', id);
  if (game) {
    loading(true, '외계인을 깨우는 중…');
    try {
      const alien = await db.get(`users/${id}/alien`);
      if (!alien || !alien.image) { showSetup(); return; }
      startGame(game, alien.image);
    } finally { loading(false); }
  } else {
    showSetup();
  }
}

function logout() {
  if (G.state) saveGame(true);
  stopGame();
  session.id = null;
  localStorage.removeItem('ag_session');
  $('#loginPw').value = ''; $('#loginPw').dispatchEvent(new Event('input'));
  showScreen('screen-auth');
}
$('#setupLogout').onclick = logout;
$('#logoutBtn').onclick = logout;

/* =========================================================
   2. 외계인 설정 (그리기 / 이름 / 행성)
   ========================================================= */
const setup = { drawn: false, planet: null, tool: 'pen', color: '#7CFC9A', size: 10, undo: [] };
const cv = $('#drawCanvas'), cx = cv.getContext('2d', { willReadFrequently: true });

const PALETTE = ['#7CFC9A', '#34d399', '#22d3ee', '#60a5fa', '#8b5cf6', '#c084fc', '#f472b6', '#fb7185', '#f97316', '#facc15', '#ffffff', '#cbd5e1', '#64748b', '#1f2937', '#000000'];
function buildPalette() {
  const p = $('#palette'); p.innerHTML = '';
  PALETTE.forEach(c => {
    const b = document.createElement('button');
    b.className = 'swatch' + (c === setup.color ? ' active' : '');
    b.style.background = c; b.title = c;
    b.onclick = () => setColor(c);
    p.appendChild(b);
  });
  const ci = document.createElement('input');
  ci.type = 'color'; ci.className = 'color-pick'; ci.value = setup.color; ci.title = '직접 고르기';
  ci.oninput = () => setColor(ci.value);
  p.appendChild(ci);
}
function setColor(c) {
  setup.color = c;
  if (setup.tool === 'eraser') setTool('pen');
  $$('.swatch').forEach(s => s.classList.toggle('active', s.title === c));
  updateSizeDot();
}
function setTool(t) {
  setup.tool = t;
  $$('#toolBtns .tool').forEach(b => b.classList.toggle('active', b.dataset.tool === t));
}
function updateSizeDot() {
  $('#sizeDot').style.setProperty('--s', setup.size + 'px');
  $('#sizeDot').style.setProperty('--c', setup.tool === 'eraser' ? '#64748b' : setup.color);
}
$$('#toolBtns .tool').forEach(b => b.onclick = () => { setTool(b.dataset.tool); updateSizeDot(); });
$('#brushSize').oninput = e => { setup.size = +e.target.value; updateSizeDot(); };

function pushUndo() {
  setup.undo.push(cx.getImageData(0, 0, cv.width, cv.height));
  if (setup.undo.length > 25) setup.undo.shift();
}
$('#undoBtn').onclick = () => {
  if (!setup.undo.length) return;
  cx.putImageData(setup.undo.pop(), 0, 0);
  refreshDrawn();
};
$('#clearBtn').onclick = () => { pushUndo(); cx.clearRect(0, 0, cv.width, cv.height); refreshDrawn(); };

function refreshDrawn() {
  const d = cx.getImageData(0, 0, cv.width, cv.height).data;
  let any = false;
  for (let i = 3; i < d.length; i += 16) if (d[i] > 10) { any = true; break; }
  setup.drawn = any;
  $('#canvasHint').classList.toggle('hide', any);
  updateSetupState();
}

function canvasPos(e) {
  const r = cv.getBoundingClientRect();
  return { x: (e.clientX - r.left) * cv.width / r.width, y: (e.clientY - r.top) * cv.height / r.height };
}
let drawing = false, last = null;
cv.addEventListener('pointerdown', e => {
  const p = canvasPos(e);
  pushUndo();
  if (setup.tool === 'fill') { floodFill(Math.floor(p.x), Math.floor(p.y), setup.color); refreshDrawn(); return; }
  drawing = true; last = p; cv.setPointerCapture(e.pointerId);
  stroke(p, p);
});
cv.addEventListener('pointermove', e => {
  if (!drawing) return;
  const p = canvasPos(e); stroke(last, p); last = p;
});
const endDraw = () => { if (drawing) { drawing = false; refreshDrawn(); } };
cv.addEventListener('pointerup', endDraw);
cv.addEventListener('pointercancel', endDraw);

function stroke(a, b) {
  cx.save();
  cx.globalCompositeOperation = setup.tool === 'eraser' ? 'destination-out' : 'source-over';
  cx.strokeStyle = setup.color; cx.lineWidth = setup.size; cx.lineCap = 'round'; cx.lineJoin = 'round';
  cx.beginPath(); cx.moveTo(a.x, a.y); cx.lineTo(b.x + 0.01, b.y); cx.stroke();
  cx.restore();
}

function floodFill(x, y, hex) {
  const W = cv.width, H = cv.height;
  const img = cx.getImageData(0, 0, W, H), d = img.data;
  const idx = (x, y) => (y * W + x) * 4;
  const i0 = idx(x, y);
  const t = [d[i0], d[i0 + 1], d[i0 + 2], d[i0 + 3]];
  const n = parseInt(hex.slice(1), 16);
  const f = [(n >> 16) & 255, (n >> 8) & 255, n & 255, 255];
  if (t.every((v, k) => Math.abs(v - f[k]) < 4)) return;
  const match = i => Math.abs(d[i] - t[0]) < 40 && Math.abs(d[i + 1] - t[1]) < 40 && Math.abs(d[i + 2] - t[2]) < 40 && Math.abs(d[i + 3] - t[3]) < 60;
  const stack = [[x, y]];
  const seen = new Uint8Array(W * H);
  while (stack.length) {
    const [px, py] = stack.pop();
    if (px < 0 || py < 0 || px >= W || py >= H) continue;
    const k = py * W + px;
    if (seen[k]) continue; seen[k] = 1;
    const i = k * 4;
    if (!match(i)) continue;
    d[i] = f[0]; d[i + 1] = f[1]; d[i + 2] = f[2]; d[i + 3] = 255;
    stack.push([px + 1, py], [px - 1, py], [px, py + 1], [px, py - 1]);
  }
  cx.putImageData(img, 0, 0);
}

/* 기본 외계인 프리셋 */
const alienArtImg = new Image();
alienArtImg.src = ALIEN_ART;
const anbigutiImg = new Image();
anbigutiImg.src = ANBIGUTI_ART;
/* 그림을 360x360 캔버스 안에 비율을 지켜 넣고 바닥에 맞춤 */
function drawArt(c, img) {
  if (!img.complete || !img.naturalWidth) return;
  const k = Math.min(340 / img.naturalWidth, 340 / img.naturalHeight);
  const w = img.naturalWidth * k, h = img.naturalHeight * k;
  c.drawImage(img, (360 - w) / 2, 350 - h, w, h);
}
const PRESETS = [
  { name: '그린이', draw: c => drawArt(c, alienArtImg) },
  { name: '안비구티', draw: c => drawArt(c, anbigutiImg) },
  { name: '뽀글이', draw: c => {
      c.fillStyle = '#7CFC9A'; c.strokeStyle = '#1e5b33'; c.lineWidth = 6;
      line(c, 140, 120, 110, 55); line(c, 220, 120, 250, 55);
      dot(c, 110, 55, 14, '#f472b6'); dot(c, 250, 55, 14, '#f472b6');
      c.beginPath(); c.ellipse(180, 200, 110, 115, 0, 0, 6.28); c.fill(); c.stroke();
      c.beginPath(); c.ellipse(130, 312, 28, 18, 0, 0, 6.28); c.ellipse(230, 312, 28, 18, 0, 0, 6.28); c.fill(); c.stroke();
      [[130, 180], [180, 160], [230, 180]].forEach(([x, y]) => { dot(c, x, y, 22, '#fff'); dot(c, x + 4, y + 3, 11, '#111'); dot(c, x + 8, y - 3, 4, '#fff'); });
      c.strokeStyle = '#1e5b33'; c.lineWidth = 6; c.beginPath(); c.arc(180, 235, 30, 0.2, Math.PI - 0.2); c.stroke();
      dot(c, 110, 230, 12, 'rgba(244,114,182,.6)'); dot(c, 250, 230, 12, 'rgba(244,114,182,.6)');
    } },
  { name: '문어별', draw: c => {
      c.fillStyle = '#c084fc'; c.strokeStyle = '#4c1d95'; c.lineWidth = 6;
      for (let k = 0; k < 5; k++) {
        const x = 95 + k * 42;
        c.beginPath(); c.moveTo(x - 14, 220); c.bezierCurveTo(x - 30, 280, x + 20, 290, x, 335); c.bezierCurveTo(x + 30, 300, x + 22, 260, x + 16, 220); c.closePath(); c.fill(); c.stroke();
      }
      c.beginPath(); c.arc(180, 170, 110, Math.PI, 0); c.lineTo(290, 230); c.quadraticCurveTo(180, 260, 70, 230); c.closePath(); c.fill(); c.stroke();
      [[140, 170], [220, 170]].forEach(([x, y]) => { dot(c, x, y, 30, '#fff'); dot(c, x + 6, y + 6, 16, '#1e1b4b'); dot(c, x + 12, y - 2, 6, '#fff'); });
      c.lineWidth = 5; c.beginPath(); c.arc(180, 215, 14, 0, Math.PI); c.stroke();
      dot(c, 135, 95, 8, '#e9d5ff'); dot(c, 230, 80, 6, '#e9d5ff');
    } },
  { name: '큐브봇', draw: c => {
      c.strokeStyle = '#0e4f5c'; c.lineWidth = 6;
      line(c, 180, 80, 180, 40); dot(c, 180, 36, 14, '#facc15');
      c.fillStyle = '#67e8f9'; rr(c, 80, 80, 200, 190, 40); c.fill(); c.stroke();
      c.fillStyle = '#0b2530'; rr(c, 105, 115, 150, 90, 26); c.fill();
      dot(c, 180, 160, 30, '#22d3ee'); dot(c, 180, 160, 14, '#ecfeff');
      c.fillStyle = '#67e8f9'; rr(c, 110, 270, 40, 55, 14); c.fill(); c.stroke(); rr(c, 210, 270, 40, 55, 14); c.fill(); c.stroke();
      c.lineWidth = 5; line(c, 145, 238, 215, 238);
      dot(c, 60, 180, 20, '#67e8f9'); dot(c, 300, 180, 20, '#67e8f9');
    } },
  { name: '유령별', draw: c => {
      c.fillStyle = '#fbcfe8'; c.strokeStyle = '#9d174d'; c.lineWidth = 6;
      c.beginPath(); c.moveTo(70, 320); c.lineTo(70, 170); c.arc(180, 170, 110, Math.PI, 0); c.lineTo(290, 320);
      for (let k = 0; k < 4; k++) { const x = 290 - k * 55; c.quadraticCurveTo(x - 14, 290, x - 27, 320); c.quadraticCurveTo(x - 41, 350, x - 55, 320); }
      c.closePath(); c.fill(); c.stroke();
      c.fillStyle = '#1f2937'; c.beginPath(); c.ellipse(140, 175, 14, 22, 0, 0, 6.28); c.ellipse(220, 175, 14, 22, 0, 0, 6.28); c.fill();
      dot(c, 144, 166, 5, '#fff'); dot(c, 224, 166, 5, '#fff');
      dot(c, 115, 215, 14, 'rgba(244,63,94,.45)'); dot(c, 245, 215, 14, 'rgba(244,63,94,.45)');
      c.lineWidth = 5; c.beginPath(); c.moveTo(165, 215); c.quadraticCurveTo(172, 226, 180, 215); c.quadraticCurveTo(188, 226, 195, 215); c.stroke();
      c.fillStyle = '#facc15'; star(c, 180, 50, 22);
    } },
];
function dot(c, x, y, r, col) { c.save(); c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 6.28); c.fill(); c.restore(); }
function line(c, a, b, x, y) { c.beginPath(); c.moveTo(a, b); c.lineTo(x, y); c.stroke(); }
function rr(c, x, y, w, h, r) { c.beginPath(); c.roundRect ? c.roundRect(x, y, w, h, r) : c.rect(x, y, w, h); }
function star(c, x, y, r) { c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr2 = i % 2 ? r * .45 : r; c.lineTo(x + Math.cos(a) * rr2, y + Math.sin(a) * rr2); } c.closePath(); c.fill(); }

function buildPresets() {
  [alienArtImg, anbigutiImg].forEach(img => {
    if (!img.complete) img.onload = () => { if ($('#screen-setup').classList.contains('active')) { buildPresets(); loadDefaultAlien(); } };
  });
  const box = $('#presets'); box.innerHTML = '';
  PRESETS.forEach(p => {
    const b = document.createElement('button'); b.className = 'preset';
    const mini = document.createElement('canvas'); mini.width = mini.height = 360;
    p.draw(mini.getContext('2d'));
    b.appendChild(mini); b.appendChild(document.createTextNode(p.name));
    b.onclick = () => { pushUndo(); cx.clearRect(0, 0, cv.width, cv.height); p.draw(cx); refreshDrawn(); };
    box.appendChild(b);
  });
}

/* 설정 화면에 처음 들어오면 기본 외계인을 미리 그려둠 (바꾸거나 덧그릴 수 있음) */
function loadDefaultAlien() {
  if (setup.drawn) return;
  PRESETS[0].draw(cx);
  refreshDrawn();
}

function planetBallStyle(p) {
  if (p.texture) return `background:url(${p.texture}) center/121% #222;--glow:${p.glow}`;
  const bg = p.bands
    ? `repeating-linear-gradient(170deg, ${p.bands.map((c, i) => `${c} ${i * 6}px ${(i + 1) * 6}px`).join(',')})`
    : `radial-gradient(circle at 35% 30%, ${p.c1}, ${p.c2})`;
  return `background:${bg};--glow:${p.glow}`;
}
function buildPlanets() {
  const g = $('#planetGrid'); g.innerHTML = '';
  Object.entries(PLANETS).filter(([, p]) => !p.hidden).forEach(([key, p]) => {
    const b = document.createElement('button'); b.className = 'planet-opt'; b.dataset.planet = key;
    b.innerHTML = `<div class="planet-ball ${p.ring ? 'ring' : ''}" style="${planetBallStyle(p)}"></div><b>${p.name}</b><small>${p.short}</small>`;
    b.onclick = () => {
      setup.planet = key;
      $$('.planet-opt').forEach(o => o.classList.toggle('active', o === b));
      let d = $('#planetDesc');
      if (!d) { d = document.createElement('div'); d.id = 'planetDesc'; d.className = 'planet-desc'; g.after(d); }
      d.innerHTML = `<b>${p.name}</b> · 중력 ${p.gravity} · ${p.temp}<br>${p.desc}`;
      updateSetupState();
    };
    g.appendChild(b);
  });
}
$('#alienName').addEventListener('input', updateSetupState);

function updateSetupState() {
  const checks = { draw: setup.drawn, name: $('#alienName').value.trim().length > 0, planet: !!setup.planet };
  Object.entries(checks).forEach(([k, v]) => $(`[data-check="${k}"]`).classList.toggle('ok', v));
  $('#startBtn').disabled = !Object.values(checks).every(Boolean);
}

/* 그림을 외계인 이미지로 잘라내기 (투명 여백 제거, 발이 아래로 오도록) */
function exportAlien() {
  const W = cv.width, H = cv.height, d = cx.getImageData(0, 0, W, H).data;
  let x0 = W, y0 = H, x1 = 0, y1 = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] > 8) {
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  const w = x1 - x0 + 1, h = y1 - y0 + 1, s = Math.max(w, h) + 8;
  const out = document.createElement('canvas'); out.width = out.height = Math.min(s, 360);
  const k = out.width / s;
  const oc = out.getContext('2d');
  oc.drawImage(cv, x0, y0, w, h, (out.width - w * k) / 2, out.height - h * k - 2, w * k, h * k);
  return out.toDataURL('image/png');
}

function showSetup() {
  setup.drawn = false; setup.planet = null; setup.undo = [];
  cx.clearRect(0, 0, cv.width, cv.height);
  $('#alienName').value = '';
  buildPalette(); buildPresets(); buildPlanets(); setTool('pen'); updateSizeDot(); refreshDrawn();
  loadDefaultAlien();
  $('#planetDesc')?.remove();
  showScreen('screen-setup');
}

$('#startBtn').onclick = async () => {
  const name = $('#alienName').value.trim();
  const image = exportAlien();
  const state = newGame(name, setup.planet);
  loading(true, '외계인을 행성으로 보내는 중…');
  try {
    await db.put(`users/${session.id}/alien`, { image, createdAt: Date.now() });
    await db.put(`users/${session.id}/game`, state);
    startGame(state, image, true);
  } catch (err) { toast(err.message, 'bad'); }
  finally { loading(false); }
};

/* =========================================================
   3. 게임
   ========================================================= */
function newGame(name, planet) {
  const now = Date.now();
  return {
    name, planet, level: 1, xp: 0, coins: 150,
    stats: { full: 80, happy: 80, energy: 90, clean: 90 },
    inventory: { nebula_jelly: 3, stardust_candy: 2, ion_shower: 1 },
    codex: { nebula_jelly: now, stardust_candy: now, ion_shower: now },
    found: {},
    born: now, lastSaved: now, sleeping: false, exploreReadyAt: 0,
    counts: { fed: 0, pets: 0, plays: 0, explores: 0 },
  };
}

const G = { state: null, image: null, dirty: false, timers: [], raf: 0, alien: null, shopCat: 'all' };

/* --- 레벨 관련 공식 --- */
const xpNeed = lv => 40 + lv * 25;
const sizePx = lv => 60 + (lv - 1) * 7;
const sizeCm = lv => 15 + (lv - 1) * 9;
const weightKg = lv => +(1.2 * Math.pow(sizeCm(lv) / 15, 2.3)).toFixed(1);
const appetite = lv => 1 + (lv - 1) * 0.1;              // 레벨이 높을수록 많이 먹음
const mealGram = lv => Math.round(120 * appetite(lv) * (sizeCm(lv) / 15) ** 0.6);
const stageOf = lv => [...STAGES].reverse().find(s => lv >= s.lv);
const activity = lv => Math.round((lv / MAX_LV) * 100);

function migrate(s) {
  s.stats = Object.assign({ full: 80, happy: 80, energy: 90, clean: 90 }, s.stats);
  s.inventory = s.inventory || {}; s.codex = s.codex || {}; s.found = s.found || {};
  s.counts = Object.assign({ fed: 0, pets: 0, plays: 0, explores: 0 }, s.counts);
  s.toys = s.toys || {};
  s.location = s.location || s.planet;          // 지금 있는 행성 (planet = 고향)
  s.visited = s.visited || {};
  s.visited[s.planet] = s.visited[s.planet] || s.born || Date.now();
  ITEMS.filter(i => i.cat === 'toy').forEach(i => {
    if (s.inventory[i.id]) { s.toys[i.id] = s.toys[i.id] || Date.now(); delete s.inventory[i.id]; }
  });
  return s;
}

function startGame(state, image, isNew = false) {
  stopGame();
  G.state = migrate(state); G.image = image;
  // 오프라인 동안 시간 경과 반영 (최대 8시간, 절반 속도)
  const away = clamp((Date.now() - (state.lastSaved || Date.now())) / 1000, 0, 8 * 3600);
  if (away > 60) { decay(away * 0.5); if (!isNew) setTimeout(() => toast(`${Math.round(away / 60)}분 동안 ${jo(state.name,'이','가')} 기다렸어요`), 600); }

  $('#userIdLabel').textContent = session.id;
  $('#userAvatar').textContent = session.id[0].toUpperCase();
  $('#alienImg').src = image;
  showScreen('screen-game');
  buildHudStats();
  requestAnimationFrame(() => {
    buildScene();
    initAlien();
    renderAll();
    if (isNew) setTimeout(() => say(`뀨? (${jo(state.name,'이','가')} ${PLANETS[state.planet].name}에 도착했어요!)`, 3500), 800);
  });

  G.timers.push(setInterval(tick, 1000));
  G.timers.push(setInterval(() => saveGame(), 15000));
}
function stopGame() {
  G.timers.forEach(clearInterval); G.timers = [];
  cancelAnimationFrame(G.raf);
  G.state = null; G.traveling = false;
  $('#warp')?.classList.remove('on'); $('#beam')?.classList.remove('on'); $('#alien')?.classList.remove('away');
}

/* --- 저장 --- */
async function saveGame(keepalive = false) {
  if (!G.state || !session.id) return;
  G.state.lastSaved = Date.now();
  const el = $('#saveState');
  el.className = 'save-state saving'; el.textContent = '저장 중…';
  try {
    await db.put(`users/${session.id}/game`, G.state, keepalive);
    G.dirty = false;
    el.className = 'save-state'; el.textContent = '저장됨';
  } catch (e) {
    el.className = 'save-state err'; el.textContent = '저장 실패';
  }
}
window.addEventListener('beforeunload', () => { if (G.state) saveGame(true); });
document.addEventListener('visibilitychange', () => { if (document.hidden && G.state) saveGame(true); });

/* --- 장면(행성 + 우주) --- */
let sceneStarsInit = false;
function buildScene() {
  const p = PLANETS[G.state.location];
  if (!sceneStarsInit) { starfield($('#sceneStars'), { density: 0.00035 }); sceneStarsInit = true; }

  const surf = $('#planetSurface');
  surf.innerHTML = '';
  surf.style.background = p.texture
    ? `radial-gradient(circle at 50% 0%, rgba(255,255,255,.10), transparent 25%), url(${p.texture}) no-repeat #1a1a1d`
    : p.bands
    ? `radial-gradient(circle at 50% 0%, rgba(255,255,255,.18), transparent 40%), repeating-linear-gradient(176deg, ${p.bands.map((c, i) => `${c} ${i * 40}px ${(i + 1) * 40}px`).join(',')})`
    : `radial-gradient(circle at 50% 0%, ${p.c1} 0%, ${p.c2} 22%, #0a0a12 48%)`;
  surf.style.boxShadow = `0 0 120px 30px ${p.glow}, inset 0 30px 60px rgba(255,255,255,.12), inset 0 -200px 200px rgba(0,0,0,.6)`;
  if (p.rocky && !p.texture) {
    for (let i = 0; i < 26; i++) {
      const c = document.createElement('div'); c.className = 'crater';
      const s = rand(20, 120);
      Object.assign(c.style, { width: s + 'px', height: s * 0.38 + 'px', left: rand(30, 70) + '%', top: rand(0.3, 7) + '%' });
      surf.appendChild(c);
    }
  }
  $('#haze').style.background = p.haze ? `linear-gradient(to bottom, transparent 30%, ${p.haze})` : 'none';

  const sky = $('#skyBody');
  sky.className = 'sky-body'; sky.removeAttribute('style'); sky.innerHTML = '';
  const sc = $('#scene');
  const W = sc.clientWidth, H = sc.clientHeight;
  const s = p.sky;
  if (s.type === 'ring') {
    Object.assign(sky.style, { left: '-10%', top: '8%', width: '120%', height: '26%', borderRadius: '50%',
      border: '10px solid rgba(240,220,160,.25)', borderTopColor: 'rgba(240,220,160,.05)', transform: 'rotate(-8deg)',
      boxShadow: '0 0 40px rgba(240,220,160,.15), inset 0 0 30px rgba(240,220,160,.15)' });
  } else {
    const size = Math.min(W, H) * s.size;
    let bg, shadow;
    if (s.type === 'earth') {
      bg = 'radial-gradient(circle at 35% 35%, #9fd3ff 0%, #2d6fd6 40%, #0b2a6b 75%), #2d6fd6';
      sky.innerHTML = `<div style="position:absolute;inset:0;border-radius:50%;background:radial-gradient(ellipse 30% 20% at 40% 40%,#4caf50 60%,transparent 62%),radial-gradient(ellipse 22% 30% at 65% 62%,#5fbf5f 60%,transparent 62%),radial-gradient(circle at 70% 70%,transparent 45%,rgba(0,0,0,.55) 72%)"></div>`;
      shadow = '0 0 40px rgba(110,170,255,.6)';
    } else if (s.type === 'sun') {
      bg = 'radial-gradient(circle, #fff8d6 0%, #ffd166 35%, #ff9f1c 70%)';
      shadow = s.far ? '0 0 20px 6px rgba(255,230,160,.8)' : `0 0 ${size * .6}px ${size * .25}px rgba(255,170,60,${s.dim ? .35 : .55})`;
    } else {
      bg = `radial-gradient(circle at 35% 30%, ${s.color}, #2b2520 85%)`;
      shadow = 'none';
    }
    Object.assign(sky.style, { width: size + 'px', height: size + 'px', left: (W * s.x - size / 2) + 'px', top: (H * s.y) + 'px', background: bg, boxShadow: shadow, opacity: s.dim ? .7 : 1 });
  }
  layoutSurface();
  placeToys();
  if (!G.traveling) parkUfo(true);
}
function layoutSurface() {
  const sc = $('#scene'), W = sc.clientWidth, H = sc.clientHeight;
  const R = Math.max(W * 1.4, 900);
  G.geo = { W, H, R, cx: W / 2, top: H * 0.68 };
  const surf = $('#planetSurface');
  Object.assign(surf.style, { width: R * 2 + 'px', height: R * 2 + 'px', left: (W / 2 - R) + 'px', top: G.geo.top + 'px' });
  const p = G.state && PLANETS[G.state.location];
  if (p && p.texture) {
    // 사진 속 원반이 표면 원과 정확히 겹치도록 크기/위치 계산
    const k = (2 * R) / p.disc.d;
    surf.style.backgroundSize = `100% 100%, ${p.disc.w * k}px ${p.disc.h * k}px`;
    surf.style.backgroundPosition = `0 0, ${R - p.disc.cx * k}px ${R - p.disc.cy * k}px`;
  } else {
    surf.style.backgroundSize = ''; surf.style.backgroundPosition = '';
  }
}
function groundY(x) {
  const { R, cx, top } = G.geo;
  const dx = x - cx;
  return top + (R - Math.sqrt(Math.max(R * R - dx * dx, 0)));
}
new ResizeObserver(() => { if (G.state) { layoutSurface(); buildScene(); } }).observe($('#scene'));

/* --- 외계인 움직임 --- */
function initAlien() {
  const a = { x: G.geo.W / 2, target: null, idleUntil: performance.now() + 1500, jump: 0, jumpV: 0, vx: 0, tilt: 0,
    flip: false, busy: false, held: false, thrown: false, maxFall: 0 };
  G.alien = a;
  applyAlienLevel();
  let lastT = performance.now();
  const loop = t => {
    const dt = Math.min((t - lastT) / 1000, 0.05); lastT = t;
    if (G.state) updateAlien(t, dt);
    G.raf = requestAnimationFrame(loop);
  };
  G.raf = requestAnimationFrame(loop);
}
function applyAlienLevel() {
  const lv = G.state.level, el = $('#alien');
  el.style.width = sizePx(lv) + 'px';
  el.style.setProperty('--breath', (3.4 - lv * 0.08) + 's');
  el.classList.toggle('legend', lv >= MAX_LV);
  el.classList.toggle('sleeping', !!G.state.sleeping);
}
function updateAlien(t, dt) {
  const a = G.alien, s = G.state, lv = s.level, el = $('#alien');
  const w = sizePx(lv), { W } = G.geo;
  if (a.held) {
    // 잡혀 있는 동안: 움직이는 방향 반대로 대롱대롱 흔들림
    a.tilt += (clamp(-a.pvx * 0.035, -40, 40) - a.tilt) * 0.18;
    a.pvx *= 0.9;
  } else if (!s.sleeping && !a.busy && a.jump === 0) {
    if (a.target == null && t > a.idleUntil) {
      // 레벨이 높을수록 더 멀리, 더 자주 움직임
      const range = W * (0.06 + lv * 0.022);
      a.target = clamp(a.x + rand(-range, range), w * 0.6 + 20, W - w * 0.6 - 20);
      if (lv >= 6 && Math.random() < (lv - 5) * 0.035) doJump(lv);
      else if (gravG() < 0.5 && Math.random() < 0.45) doJump(1, 0.55);   // 저중력: 깡충깡충
      if (lv >= 12 && Math.random() < 0.12) flash('spin', 800);
    }
    if (a.target != null) {
      const speed = (a.playing ? Math.max(110, 20 + lv * 12) : 10 + lv * 7) * walkMul();
      const dir = Math.sign(a.target - a.x);
      a.flip = dir < 0;
      a.x += dir * speed * dt;
      if ((dir > 0 && a.x >= a.target) || (dir < 0 && a.x <= a.target) || dir === 0) {
        a.target = null;
        const min = Math.max(0.4, 7 - lv * 0.34), max = min + Math.max(0.8, 5 - lv * 0.2);
        a.idleUntil = t + rand(min, max) * 1000;
        if (a.playing) { const id = a.playing; a.playing = null; a.idleUntil = t + 3000; doToyPlay(id); }
      }
    }
  }
  // UFO 빔
  if (a.beam != null) {
    a.jump += (a.beam - a.jump) * Math.min(1, dt * 2.2);
    a.jumpV = 0; a.vx = 0;
    a.tilt = Math.sin(t / 260) * 10;
  }
  // 점프 / 던지기 물리
  else if (!a.held) {
    if (a.jump > 0 || a.jumpV > 0) {
      a.jumpV -= planetGravity() * dt; a.jump += a.jumpV * dt;
      a.x += a.vx * dt;
      a.maxFall = Math.max(a.maxFall, -a.jumpV);
      if (a.jump <= 0) {
        if (a.jumpV < -520) {            // 세게 떨어지면 통통 튀어오름
          a.jumpV = -a.jumpV * 0.38; a.jump = 0.01; a.vx *= 0.6;
          flash('squish', 400);
        } else {
          a.jump = 0; a.jumpV = 0;
          onLand();
        }
      }
    } else if (a.vx) {
      a.x += a.vx * dt; a.vx *= 0.82;
      if (Math.abs(a.vx) < 5) a.vx = 0;
    }
    if (a.x <= w / 2 || a.x >= W - w / 2) a.vx = -a.vx * 0.5;   // 화면 끝에 부딪히면 튕김
    a.tilt += ((a.jump > 0 ? clamp(a.vx * 0.03, -25, 25) : 0) - a.tilt) * 0.15;
  }
  a.x = clamp(a.x, w / 2, W - w / 2);
  el.style.rotate = Math.abs(a.tilt) > 0.3 ? a.tilt.toFixed(1) + 'deg' : '';
  el.classList.toggle('airborne', a.jump > 8);
  const h = el.offsetHeight || w;
  const y = groundY(a.x) - h + 10 - a.jump;
  el.style.transform = `translate(${a.x - w / 2}px, ${y}px)`;
  el.classList.toggle('flip', a.flip);
  el.classList.toggle('walking', a.target != null && a.jump === 0 && !s.sleeping && !a.held);
}
/* ---- 행성별 중력 ----
   중력이 약하면: 높이·천천히 점프, 둥실둥실 떨어짐, 걸을 때 깡충깡충, 덜 지침
   중력이 강하면: 낮게 점프, 빨리 떨어짐, 느릿느릿 걷기, 더 빨리 지침 */
function gravG(planet) { return parseFloat(PLANETS[planet || G.state.location].gravity) || 1; }
function planetGravity() { return 1000 * Math.pow(gravG(), 0.6); }          // px/s²
function walkMul(g = gravG()) { return clamp(1.3 - 0.3 * g, 0.55, 1.25); }
function energyMul(g = gravG()) { return 0.6 + 0.4 * g; }
function jumpHeight(g = gravG()) { return (330 ** 2) / (2 * 1000 * Math.pow(g, 0.6)); }
function doJump(lv, mul = 1) { G.alien.jumpV = (260 + lv * 12) * mul; G.alien.jump = 0.01; }
function flash(cls, ms) {
  const el = $('#alien'); el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls);
  setTimeout(() => el.classList.remove(cls), ms);
}

/* --- 말풍선 / 이펙트 --- */
let bubbleTimer;
function say(text, ms = 2600) {
  const b = $('#bubble');
  b.textContent = text;
  b.classList.toggle('wrap', text.length > 18);
  b.classList.add('show');
  clearTimeout(bubbleTimer);
  bubbleTimer = setTimeout(() => b.classList.remove('show'), ms);
}
function alienCenter() {
  const r = $('#alien').getBoundingClientRect(), sr = $('#scene').getBoundingClientRect();
  return { x: r.left - sr.left + r.width / 2, y: r.top - sr.top + r.height * 0.3 };
}
function popFx(emoji, n = 4) {
  const c = alienCenter();
  for (let i = 0; i < n; i++) {
    const e = document.createElement('div'); e.className = 'fx-pop'; e.textContent = emoji;
    e.style.left = c.x + rand(-30, 30) + 'px'; e.style.top = c.y + rand(-10, 20) + 'px';
    e.style.setProperty('--dx', rand(-40, 40) + 'px'); e.style.animationDelay = i * 0.08 + 's';
    $('#fx').appendChild(e); setTimeout(() => e.remove(), 1600);
  }
}
function numFx(text, color) {
  const c = alienCenter();
  const e = document.createElement('div'); e.className = 'fx-num'; e.textContent = text;
  if (color) e.style.color = color;
  e.style.left = c.x + rand(-20, 20) + 'px'; e.style.top = c.y - 20 + 'px';
  $('#fx').appendChild(e); setTimeout(() => e.remove(), 1500);
}
function flyItem(emoji, from) {
  const sr = $('#scene').getBoundingClientRect(), c = alienCenter();
  const e = document.createElement('div'); e.className = 'fx-fly'; e.textContent = emoji;
  const sx = from ? from.left - sr.left : sr.width / 2, sy = from ? from.top - sr.top : sr.height - 80;
  e.style.left = sx + 'px'; e.style.top = sy + 'px';
  $('#fx').appendChild(e);
  requestAnimationFrame(() => requestAnimationFrame(() => {
    e.style.transform = `translate(${c.x - sx - 16}px, ${c.y - sy}px) scale(.6)`;
    e.style.opacity = '0.2';
  }));
  setTimeout(() => e.remove(), 750);
}
function confetti() {
  const cols = ['#a78bfa', '#22d3ee', '#f472b6', '#facc15', '#34d399'];
  const c = alienCenter();
  for (let i = 0; i < 60; i++) {
    const e = document.createElement('div'); e.className = 'confetti';
    e.style.background = pick(cols); e.style.left = c.x + 'px'; e.style.top = c.y + 'px';
    const a = rand(0, 6.28), d = rand(80, 260);
    e.style.setProperty('--dx', Math.cos(a) * d + 'px'); e.style.setProperty('--dy', Math.sin(a) * d - 80 + 'px');
    $('#fx').appendChild(e); setTimeout(() => e.remove(), 1900);
  }
}

/* --- 상태 변화 --- */
function decay(sec) {
  const s = G.state, st = s.stats, ap = appetite(s.level);
  st.full = clamp(st.full - 0.045 * ap * sec, 0, 100);
  st.clean = clamp(st.clean - 0.022 * sec, 0, 100);
  const sadBoost = (st.full < 20 ? 0.04 : 0) + (st.clean < 20 ? 0.02 : 0);
  st.happy = clamp(st.happy - (0.028 + sadBoost) * sec, 0, 100);
  if (s.sleeping) st.energy = clamp(st.energy + 0.45 * sec, 0, 100);
  else st.energy = clamp(st.energy - 0.02 * energyMul() * sec, 0, 100);
}
let tickN = 0;
function tick() {
  const s = G.state; if (!s) return;
  tickN++;
  decay(1);
  if (s.sleeping && s.stats.energy >= 100) { s.sleeping = false; applyAlienLevel(); say('잘 잤다! ✨'); toast(`${jo(s.name,'이','가')} 개운하게 일어났어요`, 'good'); }
  // 기분이 좋으면 스타코인을 조금씩 만들어 냄
  if (tickN % 8 === 0 && s.stats.happy > 40 && !s.sleeping) { s.coins += 1 + Math.floor(s.level / 5); }
  // 가끔 혼잣말
  if (tickN % 14 === 0 && !s.sleeping && Math.random() < 0.5) say(currentLine());
  if (tickN % 23 === 0 && s.toys.holo_friend && Math.random() < 0.6) {
    toySay('holo_friend', pick(TOY_INFO.holo_friend.friend));
    if (!s.sleeping) setTimeout(() => say(s.level < 5 ? pick(['뀨?', '뀨! 뀨!']) : pick(['응! 좋아!', '헤헤, 친구야~', '나도 반가워!'])), 1300);
  }
  G.dirty = true;
  renderHud();
  if (activeTab === 'info') renderInfo();
  if (activeTab === 'shop' && G.shopCoins !== s.coins) { G.shopCoins = s.coins; renderShop(); }
  updateActionButtons();
}

function gainXp(n) {
  const s = G.state;
  if (s.level >= MAX_LV) { s.xp = 0; return; }
  const bonus = s.stats.happy > 70 ? 1.2 : 1;
  s.xp += Math.round(n * bonus);
  while (s.level < MAX_LV && s.xp >= xpNeed(s.level)) {
    s.xp -= xpNeed(s.level); s.level++;
    levelUp();
  }
  if (s.level >= MAX_LV) s.xp = 0;
}
function levelUp() {
  const s = G.state, lv = s.level, reward = lv * 15;
  s.coins += reward;
  applyAlienLevel();
  confetti(); popFx('⭐', 6);
  const st = stageOf(lv), prev = stageOf(lv - 1);
  openModal(`
    <div class="glow-img"><img src="${G.image}"></div>
    <h3>레벨 업! Lv.${lv}</h3>
    <p>${st !== prev ? `<b>${st.icon} ${st.name}</b>${jo(st.name,'으로','로').slice(st.name.length)} 성장했어요!<br>` : ''}
      키 ${sizeCm(lv)}cm · 몸무게 ${weightKg(lv)}kg<br>
      새 능력: <b>${LEVEL_UNLOCKS[lv]}</b><br>
      보상 <b style="color:#fde68a">✦ ${reward}</b></p>
    <button class="btn primary block" data-close>좋아요!</button>`);
  saveGame();
  renderAll();
}

function currentLine() {
  const s = G.state, st = s.stats;
  const moods = [];
  if (st.full < 25) moods.push('hungry');
  if (st.clean < 25) moods.push('dirty');
  if (st.energy < 20) moods.push('tired');
  if (st.happy < 25) moods.push('sad');
  if (moods.length && Math.random() < 0.65) {
    let line = pick(MOOD_LINES[pick(moods)]);
    if (s.level < 5) line = pick(['뀨…', '뀨우…', '(시무룩)', '삐…']);
    return line;
  }
  const pool = LINES.filter(l => s.level >= l.lv).flatMap(l => l.t);
  return pick(pool).replaceAll('{name}', s.name).replaceAll('{planet}', PLANETS[s.location].name);
}

/* --- 상호작용 --- */
let lastPet = 0;
function pet() {
  const s = G.state; if (!s || G.alien.busy) return;
  if (s.sleeping) { say('zZ… (쉿, 자고 있어요)'); return; }
  flash('squish', 400);
  say(currentLine());
  const now = Date.now();
  if (now - lastPet > 1200) {
    lastPet = now;
    s.stats.happy = clamp(s.stats.happy + 3, 0, 100);
    s.coins += 1; s.counts.pets++;
    gainXp(2);
    popFx(pick(['💜', '💖', '✨', '💫']), 3);
    numFx('+1 ✦', '#fde68a');
    renderHud();
  }
}

/* --- 잡기 · 끌기 · 던지기 · 문질러 만지기 --- */
const alienEl = $('#alien');
let press = null;
function scenePoint(e) {
  const r = $('#scene').getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top, t: performance.now() };
}
alienEl.addEventListener('pointerdown', e => {
  const a = G.alien;
  if (!G.state || !a || a.busy || e.button > 0) return;
  e.preventDefault();
  alienEl.setPointerCapture(e.pointerId);
  const p = scenePoint(e), r = alienEl.getBoundingClientRect(), sr = $('#scene').getBoundingClientRect();
  press = { x0: p.x, y0: p.y, last: p, offX: p.x - a.x, offBottom: (r.bottom - sr.top) - p.y };
});
alienEl.addEventListener('pointermove', e => {
  const a = G.alien; if (!G.state || !a) return;
  if (!press) return rubCheck(e);
  const p = scenePoint(e);
  if (!a.held && Math.hypot(p.x - press.x0, p.y - press.y0) > 6) startHold();
  if (!a.held) return;
  const dt = Math.max((p.t - press.last.t) / 1000, 0.008);
  a.pvx = a.pvx * 0.5 + ((p.x - press.last.x) / dt) * 0.5;
  a.pvy = a.pvy * 0.5 + ((p.y - press.last.y) / dt) * 0.5;
  press.last = p;
  const h = alienEl.offsetHeight, w = sizePx(G.state.level);
  a.x = clamp(p.x - press.offX, w / 2, G.geo.W - w / 2);
  const bottom = p.y + press.offBottom;
  a.jump = clamp(groundY(a.x) + 10 - bottom, 0, groundY(a.x) + 10 - h);
});
function endPress(e) {
  const a = G.alien; if (!press || !a) return;
  const wasHeld = a.held;
  press = null;
  if (!wasHeld) return pet();
  a.held = false;
  alienEl.classList.remove('held');
  // 놓는 순간의 속도로 던져짐
  a.vx = clamp(a.pvx, -1600, 1600) * 0.9;
  a.jumpV = clamp(-a.pvy, -1600, 1600) * 0.9;
  a.thrown = true; a.maxFall = 0;
  if (Math.hypot(a.vx, a.jumpV) > 300) G.state.counts.throws = (G.state.counts.throws || 0) + 1;
  if (a.jump <= 0.5 && a.jumpV <= 0) { a.jump = 0; a.jumpV = 0; onLand(); }
  else {
    a.jump = Math.max(a.jump, 0.01);
    if (Math.hypot(a.vx, a.jumpV) > 900) say(G.state.level < 5 ? '뀨아아~!' : pick(['꺄아아~!', '우와아아!', '날아간다~!']), 1500);
  }
}
alienEl.addEventListener('pointerup', endPress);
alienEl.addEventListener('pointercancel', endPress);

function startHold() {
  const a = G.alien, s = G.state;
  a.held = true; a.target = null; a.playing = null; a.vx = 0; a.jumpV = 0; a.pvx = 0; a.pvy = 0;
  alienEl.classList.add('held');
  if (s.sleeping) {
    s.sleeping = false; applyAlienLevel(); updateActionButtons();
    say(s.level < 5 ? '뀨…?! (잠에서 깸)' : '으음… 누가 깨웠어?');
  } else {
    say(s.level < 5 ? pick(['뀨?! 뀨우!', '뀨뀨!']) : pick(['으앗! 높다!', '내려줘~', '와, 나 날고 있어!', '어디 가는 거야?']), 1800);
  }
  s.counts.holds = (s.counts.holds || 0) + 1;
}
function onLand() {
  const a = G.alien, s = G.state;
  a.tilt = 0;
  if (!a.thrown || !s) return;
  a.thrown = false;
  flash('squish', 400);
  if (a.maxFall > 900) {
    s.stats.happy = clamp(s.stats.happy - 2, 0, 100);
    say(s.level < 5 ? '뀨…@_@' : pick(['어지러워~ @_@', '아야! 살살 해줘…', '별이 빙글빙글…']));
    popFx('💫', 4);
  } else {
    s.stats.happy = clamp(s.stats.happy + 2, 0, 100);
    gainXp(1);
    say(s.level < 5 ? '뀨~♪' : pick(['휴~ 착지 성공!', '재밌었다! 한 번 더!', '하늘 산책 좋았어']));
    popFx(pick(['✨', '💜']), 2);
  }
  a.maxFall = 0;
  a.idleUntil = performance.now() + 1500;
  renderHud();
}

/* 마우스를 외계인 위에서 이리저리 문지르면 '만지기' */
const rub = { dist: 0, lastX: null, dir: 0, turns: 0, since: 0, cool: 0 };
function rubCheck(e) {
  const s = G.state, now = performance.now();
  if (e.pointerType !== 'mouse' || G.alien.busy || s.sleeping || now < rub.cool) return;
  if (now - rub.since > 1500) { rub.dist = 0; rub.turns = 0; rub.since = now; }
  if (rub.lastX != null) {
    const dx = e.clientX - rub.lastX, d = Math.sign(dx);
    rub.dist += Math.abs(dx);
    if (d && d !== rub.dir) { rub.turns++; rub.dir = d; }
  }
  rub.lastX = e.clientX;
  if (rub.dist > 260 && rub.turns >= 4) {
    rub.cool = now + 2500; rub.dist = 0; rub.turns = 0;
    s.stats.happy = clamp(s.stats.happy + 4, 0, 100);
    s.counts.pets++;
    gainXp(2);
    flash('squish', 400);
    say(s.level < 5 ? pick(['뀨르르~', '뀨우~♡']) : pick(['간지러워! 히히', '기분 좋아~', '더 만져줘!', '거기 좋아~']));
    popFx(pick(['💗', '💕', '✨']), 4);
    renderHud();
  }
}
alienEl.addEventListener('pointerleave', () => { rub.lastX = null; });

$('#actPlay').onclick = () => {
  const s = G.state;
  if (s.stats.energy < 12) { say(s.level < 5 ? '뀨…(지침)' : '너무 피곤해…'); return toast('에너지가 부족해요. 재워주세요!', 'bad'); }
  s.stats.energy = clamp(s.stats.energy - 12, 0, 100);
  s.stats.full = clamp(s.stats.full - 4, 0, 100);
  s.stats.happy = clamp(s.stats.happy + 15 * playMul(), 0, 100);
  s.counts.plays++;
  gainXp(8);
  doJump(Math.max(s.level, 6));
  if (s.level >= 12) flash('spin', 800);
  popFx(pick(['🎵', '⭐', '💫']), 5);
  say(s.level < 5 ? '뀨! 뀨!' : pick(['신난다!', '한 번 더!', '우주 최고로 재밌어!']));
  renderAll();
};

$('#actSleep').onclick = () => {
  const s = G.state;
  s.sleeping = !s.sleeping;
  G.alien.target = null;
  applyAlienLevel();
  if (!s.sleeping) say(s.level < 5 ? '뀨…?' : '으음… 벌써 아침이야?');
  renderAll();
};

$('#actExplore').onclick = () => {
  const s = G.state;
  if (Date.now() < s.exploreReadyAt || s.sleeping || G.alien.busy || G.alien.held) return;
  if (s.stats.energy < 10) return toast('탐사하기엔 너무 피곤해요', 'bad');
  s.stats.energy = clamp(s.stats.energy - 10, 0, 100);
  s.stats.full = clamp(s.stats.full - 5, 0, 100);
  s.exploreReadyAt = Date.now() + exploreCooldown();
  s.counts.explores++;
  G.alien.busy = true;
  say(s.level < 5 ? '뀨! (두리번)' : '탐사하러 다녀올게!', 1500);
  setTimeout(() => $('#alien').classList.add('away'), 900);
  setTimeout(() => {
    $('#alien').classList.remove('away');
    G.alien.busy = false;
    explorationResult();
  }, 4200);
  updateActionButtons();
};

function explorationResult() {
  const s = G.state, lv = s.level;
  const lucky = s.lucky > 0;
  let item, isRelic = lucky || Math.random() < 0.55 + lv * 0.01 + (s.evo === 'explorer' ? 0.15 : 0);
  if (isRelic) {
    const pool = RELICS.filter(r => !r.planet || r.planet === s.location);
    const rareBoost = (lv >= 15 ? 2 : 1) * (s.buildings.telescope ? 2 : 1) * (s.evo === 'explorer' ? 1.5 : 1);
    const weighted = pool.flatMap(r => Array(Math.round(r.rarity === 3 ? 1 * rareBoost : r.rarity === 2 ? 4 : 8)).fill(r));
    item = lucky ? pick(pool.filter(r => r.rarity === 3)) : pick(weighted);
    if (lucky) { s.lucky--; toast('🍀 행운의 부적이 빛났어요!', 'good'); }
  } else {
    item = pick(ITEMS.filter(i => i.cat === 'food' && i.price <= 30 + lv * 4));
  }
  const isNew = !s.codex[item.id];
  if (!s.codex[item.id]) s.codex[item.id] = Date.now();
  s.found[item.id] = (s.found[item.id] || 0) + 1;
  let coinTxt = '';
  if (item.cat === 'relic') {
    const c = Math.round(item.reward * (lv >= 10 ? 1.5 : 1) * (s.buildings.telescope ? 1.3 : 1));
    s.coins += c; coinTxt = `<br>유물을 연구소에 보고해 <b style="color:#fde68a">✦ ${c}</b>을 받았어요`;
  } else {
    s.inventory[item.id] = (s.inventory[item.id] || 0) + 1;
    coinTxt = '<br>가방에 넣어두었어요';
  }
  gainXp(10);
  popFx(item.icon, 3);
  logDiary(`${PLANETS[s.location].name}에서 ${jo(item.name,'을','를')} ${isNew ? '처음 ' : ''}찾았다!`);
  openModal(`
    <div class="big">${item.icon}</div>
    <h3>${isNew ? '새로운 발견!' : '탐사 완료'}</h3>
    <p><b>${item.name}</b>${isNew ? ' — 도감에 등록되었어요!' : ''}<br><span style="color:#8d93bd">${item.desc}</span>${coinTxt}</p>
    <button class="btn primary block" data-close>확인</button>`);
  renderAll(); saveGame();
}

function useItem(id, fromEl) {
  const s = G.state, it = ITEM_MAP[id];
  if (it && it.cat === 'toy') return playWithToy(id);
  if (!it || !s.inventory[id]) return;
  if (s.sleeping && id !== 'sleep_crystal') return toast(`${jo(s.name,'이','가')} 자는 중이에요`, 'bad');
  if (G.alien.busy) return toast('탐사 중이에요', 'bad');
  const e = it.eff;
  if (it.cat === 'food' && s.stats.full >= 97) { say(s.level < 5 ? '뀨웁…(배부름)' : '배불러! 더는 못 먹어'); return; }
  s.inventory[id]--; if (s.inventory[id] <= 0) delete s.inventory[id];
  const ap = appetite(s.level);
  if (e.full) s.stats.full = clamp(s.stats.full + (e.full > 0 ? e.full / ap : e.full), 0, 100);
  ['happy', 'energy', 'clean'].forEach(k => { if (e[k]) s.stats[k] = clamp(s.stats[k] + e[k], 0, 100); });
  if (e.xp) gainXp(e.xp);
  if (it.cat === 'food') s.counts.fed++;
  // 음식만 입으로 날아가고, 관리·특수 용품은 외계인 몸에 사용하는 연출
  if (it.cat === 'food') flyItem(it.icon, fromEl?.getBoundingClientRect());
  else applyFx(it);
  setTimeout(() => {
    flash('squish', 400);
    const lines = { food: ['냠냠!', '우물우물… 맛있어!', '꿀꺽! 별맛이야'], care: ['개운해~', '반짝반짝!', '상쾌하다!'], special: ['몸이 이상해… 좋은 쪽으로!', '힘이 솟아나!'] };
    const baby = { food: ['뀨!', '냠!', '뀨우~♪'], care: ['뀨르르~', '뀨~♪ (반짝)'], special: ['뀨?!', '뀨우!! (번쩍)'] };
    say(pick((s.level < 5 ? baby : lines)[it.cat] || ['고마워!']));
    popFx(it.cat === 'food' ? '😋' : it.cat === 'care' ? '🫧' : '✨', 3);
    if (e.xp) numFx(`+${e.xp} XP`, '#c4b5fd');
  }, 650);
  renderAll();
}

function buyItem(id) {
  const s = G.state, it = ITEM_MAP[id];
  if (it.cat === 'toy' && s.toys[id]) return toast('이미 가지고 있는 장난감이에요');
  if (s.coins < it.price) return toast('스타코인이 부족해요', 'bad');
  s.coins -= it.price;
  if (!s.codex[id]) s.codex[id] = Date.now();
  if (it.cat === 'toy') {
    // 장난감은 사라지지 않고 행성에 계속 놓여 있음
    s.toys[id] = Date.now();
    placeToys();
    toast(`🎁 ${jo(it.name,'이','가')} 행성에 놓였어요! 클릭해서 같이 놀아보세요`, 'good');
    if (!s.sleeping) say(s.level < 5 ? '뀨?! (새 장난감!)' : `우와, ${it.name}이다!`);
  } else {
    s.inventory[id] = (s.inventory[id] || 0) + 1;
    toast(`${it.icon} ${it.name} 구매 완료`, 'good');
  }
  renderAll(); saveGame();
}

/* ---------------- 장난감 (영구 소장, 행성에 놓임) ---------------- */
const TOY_INFO = {
  gravity_ball:   { x: .2,  anim: 'toy-float', baby: ['뀨! (공을 톡톡)', '뀨우~'], line: ['받아랏! 더듬이 헤딩!', '공이 둥둥 떠다녀!', '한 번 더 던져줘!'] },
  blackhole_yoyo: { x: .82, anim: 'toy-spin',  baby: ['뀨우~ (빙글빙글)'], line: ['슝~ 돌아와라!', '빨려 들어갈 것 같아!', '요요 묘기 봤어?'] },
  signal_radio:   { x: .08, anim: 'toy-pulse', baby: ['뀨뀨♪', '뀨~♪♪'], line: ['펄서 비트에 맞춰 춤추자!', '먼 은하의 노래가 들려', '이 노래 내 고향 노래야!'], friend: ['♪ 삐-삐-삐 ♪', '♫ 둥-칫 ♫'] },
  holo_friend:    { x: .66, anim: 'toy-holo',  baby: ['뀨? 뀨! (친구다!)', '뀨뀨! (같이 춤춤)'], line: ['친구야, 같이 춤추자!', '너랑 노는 게 제일 좋아!', '우리 둘이 은하 최고 댄서!'], friend: ['삐빅! 반가워!', '같이 춤추자!', '삐리리~ 놀자!', '오늘 기분 어때?'] },
  orbit_hoop:     { x: .34, anim: 'toy-orbit', baby: ['뀨뀨! (빙글)'], line: ['빙글빙글~ 운동 중!', '훌라후프 10바퀴 성공!', '나 위성처럼 돌 수 있어!'] },
};
G.toyCd = {};
function placeToys() {
  const box = $('#toys'); if (!box || !G.state) return;
  box.innerHTML = '';
  if (G.state.location !== G.state.planet) return;      // 장난감은 고향 행성에 놓여 있음
  Object.keys(G.state.toys).forEach(id => {
    const it = ITEM_MAP[id], info = TOY_INFO[id]; if (!it || !info) return;
    const el = document.createElement('div');
    el.className = `toy ${info.anim}`; el.dataset.toy = id; el.title = `${it.name} — 클릭해서 같이 놀기`;
    el.innerHTML = `<span class="toy-bubble"></span><div class="toy-ic">${it.icon}</div>`;
    el.onclick = () => playWithToy(id);
    box.appendChild(el);
  });
  layoutToys();
}
function layoutToys() {
  if (!G.geo) return;
  $$('#toys .toy').forEach(el => {
    const x = G.geo.W * TOY_INFO[el.dataset.toy].x;
    const h = el.offsetHeight || 50, w = el.offsetWidth || 50;
    el.style.transform = `translate(${x - w / 2}px, ${groundY(x) - h + 8}px)`;
    el.dataset.x = x;
  });
}
function toySay(id, text) {
  const b = $(`#toys [data-toy="${id}"] .toy-bubble`); if (!b) return;
  b.textContent = text; b.classList.add('show');
  clearTimeout(b._t); b._t = setTimeout(() => b.classList.remove('show'), 2200);
}
function playWithToy(id) {
  const s = G.state, a = G.alien, it = ITEM_MAP[id];
  if (!s.toys[id]) return;
  if (s.location !== s.planet) return toast(`장난감은 고향(${PLANETS[s.planet].name})에 있어요. 🛸 집에 돌아가서 놀아요!`, 'bad');
  if (s.sleeping) return toast(`${jo(s.name,'이','가')} 자는 중이에요`, 'bad');
  if (a.busy) return toast('탐사 중이에요', 'bad');
  if (a.held) return;
  if (s.stats.energy + (it.eff.energy || 0) < 0) { say(s.level < 5 ? '뀨…(지침)' : '너무 피곤해서 못 놀겠어…'); return toast('에너지가 부족해요', 'bad'); }
  if ((G.toyCd[id] || 0) > Date.now()) { say(s.level < 5 ? '뀨…(헥헥)' : '조금만 쉬었다 놀자!'); return; }
  const el = $(`#toys [data-toy="${id}"]`), tx = +el.dataset.x;
  const w = sizePx(s.level);
  a.playing = id;
  a.target = clamp(tx + (a.x < tx ? -(w / 2 + 18) : (w / 2 + 18)), w / 2, G.geo.W - w / 2);
  if (Math.abs(a.target - a.x) < 4) a.target = a.x + 0.001;   // 이미 옆이면 바로 놀기
}
function doToyPlay(id) {
  const s = G.state, a = G.alien, it = ITEM_MAP[id], info = TOY_INFO[id], e = it.eff;
  const el = $(`#toys [data-toy="${id}"]`); if (!el) return;
  a.flip = +el.dataset.x < a.x;
  if (e.full) s.stats.full = clamp(s.stats.full + e.full, 0, 100);
  ['happy', 'energy', 'clean'].forEach(k => { if (e[k]) s.stats[k] = clamp(s.stats[k] + e[k], 0, 100); });
  if (e.xp) gainXp(e.xp);
  s.counts.plays++;
  G.toyCd[id] = Date.now() + 15000;
  el.classList.add('playing');
  setTimeout(() => el.classList.remove('playing'), 2600);
  doJump(Math.max(s.level, 4));
  setTimeout(() => { if (!a.held) doJump(Math.max(s.level, 4)); }, 900);
  if (s.level >= 12) setTimeout(() => flash('spin', 800), 1700);
  say(pick(s.level < 5 ? info.baby : info.line));
  if (info.friend) setTimeout(() => toySay(id, pick(info.friend)), 700);
  popFx(pick(['🎵', '💖', '⭐']), 4);
  if (e.xp) numFx(`+${e.xp} XP`, '#c4b5fd');
  renderAll();
}
/* 관리·특수 용품: 머리 위에서 반짝이며 사용됨 (먹는 게 아님) */
function applyFx(it) {
  const c = alienCenter();
  const e = document.createElement('div'); e.className = 'fx-apply'; e.textContent = it.icon;
  e.style.left = c.x + 'px'; e.style.top = c.y - 70 + 'px';
  $('#fx').appendChild(e); setTimeout(() => e.remove(), 1300);
  setTimeout(() => popFx(it.cat === 'care' ? '🫧' : '✨', 6), 350);
}

/* =========================================================
   4. 렌더링
   ========================================================= */
const STAT_DEF = [
  { k: 'full', label: '포만감', icon: '🍽️', col: 'linear-gradient(90deg,#fb923c,#fdba74)' },
  { k: 'happy', label: '행복도', icon: '💖', col: 'linear-gradient(90deg,#ec4899,#f9a8d4)' },
  { k: 'energy', label: '에너지', icon: '⚡', col: 'linear-gradient(90deg,#eab308,#fde047)' },
  { k: 'clean', label: '청결도', icon: '🫧', col: 'linear-gradient(90deg,#06b6d4,#67e8f9)' },
];
function buildHudStats() {
  $('#hudStats').innerHTML = STAT_DEF.map(d => `
    <div class="stat" data-stat="${d.k}">
      <div class="stat-h"><span>${d.icon} ${d.label}</span><b>0</b></div>
      <div class="bar"><i style="background:${d.col}"></i></div>
    </div>`).join('');
}
function renderHud() {
  const s = G.state; if (!s) return;
  $('#hudLv').textContent = s.level;
  $('#hudLvRing').style.setProperty('--p', s.level >= MAX_LV ? 100 : (s.xp / xpNeed(s.level)) * 100);
  $('#hudName').textContent = s.name;
  const loc = PLANETS[s.location];
  $('#hudSub').textContent = `${stageOf(s.level).name} · ${loc.name}${s.location !== s.planet ? ' 여행 중' : ''} · 중력 ${loc.gravity}`;
  $('#hudCoins').textContent = fmt(s.coins);
  STAT_DEF.forEach(d => {
    const v = s.stats[d.k], el = $(`[data-stat="${d.k}"]`);
    if (!el) return;
    el.querySelector('b').textContent = Math.round(v);
    el.querySelector('i').style.width = v + '%';
    el.classList.toggle('low', v < 25);
  });
}
function updateActionButtons() {
  const s = G.state; if (!s) return;
  const left = Math.ceil((s.exploreReadyAt - Date.now()) / 1000);
  const cd = $('#exploreCd');
  cd.classList.toggle('show', left > 0 || G.alien?.busy);
  cd.textContent = G.traveling ? '여행 중' : G.event?.safe ? '대피 중' : G.alien?.busy ? '탐사 중' : left > 0 ? `${left}s` : '';
  $('#actExplore').disabled = left > 0 || s.sleeping || G.alien?.busy;
  $('#actPlay').disabled = s.sleeping || G.alien?.busy;
  $('#actTravel').disabled = !!G.alien?.busy || !!G.traveling;
  $('#actSleep').classList.toggle('on', s.sleeping);
  $('#actSleep').innerHTML = s.sleeping ? '<span>☀️</span>깨우기' : '<span>🌙</span>재우기';
}
function renderQuick() {
  const s = G.state, box = $('#quickItems');
  const toys = ITEMS.filter(i => i.cat === 'toy' && s.toys[i.id]);
  const owned = ITEMS.filter(i => i.cat !== 'toy' && i.cat !== 'seed' && s.inventory[i.id] > 0);
  box.innerHTML = (toys.length || owned.length)
    ? toys.map(i => `<button class="qb-item qb-toy" data-play="${i.id}" title="${i.name}과(와) 놀기">${i.icon}<b>놀기</b></button>`).join('')
      + (toys.length && owned.length ? '<span class="qb-sep"></span>' : '')
      + owned.map(i => `<button class="qb-item" data-use="${i.id}" title="${i.name}">${i.icon}<b>${s.inventory[i.id]}</b></button>`).join('')
    : '<div class="qb-empty">아이템이 없어요. 상점에서 구매하거나 탐사를 떠나보세요!</div>';
}
document.addEventListener('click', e => {
  const u = e.target.closest('[data-use]'); if (u) return useItem(u.dataset.use, u);
  const pl = e.target.closest('[data-play]'); if (pl) return playWithToy(pl.dataset.play);
  const b = e.target.closest('[data-buy]'); if (b) return buyItem(b.dataset.buy);
});

function renderAll() {
  if (!G.state) return;
  renderHud(); renderQuick(); updateActionButtons();
  renderInfo(); renderShop(); renderCodex(); renderGrowth(); renderHelp();
}

/* ---- 사이드바 탭 ---- */
let activeTab = 'info';
$$('.stab').forEach(b => b.onclick = () => {
  activeTab = b.dataset.tab;
  $$('.stab').forEach(x => x.classList.toggle('active', x === b));
  $$('.panel').forEach(p => p.classList.toggle('active', p.id === 'panel-' + activeTab));
});

function moodText(st) {
  const avg = (st.full + st.happy + st.energy + st.clean) / 4;
  if (st.full < 20) return ['😵', '너무 배고파요! 밥을 주세요'];
  if (st.energy < 15) return ['😪', '많이 지쳤어요. 재워주세요'];
  if (st.clean < 20) return ['🤢', '몸이 더러워요. 씻겨주세요'];
  if (avg > 80) return ['🤩', '최고의 기분이에요!'];
  if (avg > 60) return ['😊', '기분이 좋아요'];
  if (avg > 40) return ['🙂', '그럭저럭 괜찮아요'];
  return ['😟', '돌봄이 필요해요'];
}
function ageText(born) {
  const m = Math.floor((Date.now() - born) / 60000);
  if (m < 60) return `${m}분`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}시간 ${m % 60}분`;
  return `${Math.floor(h / 24)}일 ${h % 24}시간`;
}
function renderInfo() {
  const s = G.state, p = PLANETS[s.location], lv = s.level, st = stageOf(lv);
  const g = gravG(), home = PLANETS[s.planet];
  const need = xpNeed(lv), [mi, mt] = moodText(s.stats);
  const codexN = Object.keys(s.codex).length;
  $('#panel-info').innerHTML = `
    <div class="portrait">
      <div class="portrait-img"><img src="${G.image}" alt=""></div>
      <div>
        <h4>${esc(s.name)}</h4>
        <span class="tag v">${st.icon} ${st.name}</span><span class="tag c">🪐 ${p.name}</span><span class="tag y">Lv.${lv}</span>
      </div>
    </div>
    <div class="section">
      <h5>성장</h5>
      <div class="kv">
        <div class="wide"><small>레벨 ${lv} / ${MAX_LV} · 경험치</small><b>${lv >= MAX_LV ? 'MAX' : `${s.xp} / ${need} XP`}</b>
          <div class="xpbar"><i style="width:${lv >= MAX_LV ? 100 : s.xp / need * 100}%"></i></div></div>
      </div>
    </div>
    <div class="section">
      <h5>신체 정보</h5>
      <div class="kv">
        <div><small>키 (크기)</small><b>${sizeCm(lv)} cm</b></div>
        <div><small>몸무게</small><b>${weightKg(lv)} kg</b></div>
        <div><small>1회 식사량</small><b>${mealGram(lv)} g</b></div>
        <div><small>식욕 배율</small><b>× ${appetite(lv).toFixed(1)}</b></div>
        <div><small>활동량</small><b>${activity(lv)}%</b></div>
        <div><small>나이</small><b>${ageText(s.born)}</b></div>
      </div>
    </div>
    <div class="section">
      <h5>지금 상태</h5>
      <div class="mood"><span>${mi}</span><div><b>${mt}</b><div class="muted">${s.sleeping ? '💤 자는 중' : '깨어 있음'}</div></div></div>
      <div class="kv" style="margin-top:8px">
        ${STAT_DEF.map(d => `<div><small>${d.icon} ${d.label}</small><b>${Math.round(s.stats[d.k])}%</b><div class="xpbar" style="height:6px"><i style="width:${s.stats[d.k]}%;background:${d.col}"></i></div></div>`).join('')}
      </div>
    </div>
    <div class="section">
      <h5>현재 위치 · ${p.name}${s.location !== s.planet ? ' (여행 중)' : ' (고향)'}</h5>
      <div class="kv">
        <div><small>중력</small><b>${p.gravity}</b></div>
        <div><small>온도</small><b>${p.temp}</b></div>
        <div><small>점프 높이</small><b>${Math.round(jumpHeight(g) / jumpHeight(1) * 100)}%</b></div>
        <div><small>걷는 속도</small><b>${Math.round(walkMul(g) / walkMul(1) * 100)}%</b></div>
        <div><small>지치는 속도</small><b>${Math.round(energyMul(g) * 100)}%</b></div>
        <div><small>하루 길이</small><b>${p.day}</b></div>
        <div><small>고향</small><b>${home.name}</b></div>
        <div><small>방문한 행성</small><b>${Object.keys(s.visited).length} / ${Object.keys(PLANETS).length}</b></div>
        <div class="wide"><small>도감 수집</small><b>${codexN} / ${ALL_ITEMS.length}</b></div>
      </div>
    </div>
    <div class="section">
      <h5>기록</h5>
      <div class="kv">
        <div><small>밥 먹은 횟수</small><b>${s.counts.fed}회</b></div>
        <div><small>쓰다듬은 횟수</small><b>${s.counts.pets}회</b></div>
        <div><small>함께 논 횟수</small><b>${s.counts.plays}회</b></div>
        <div><small>탐사 횟수</small><b>${s.counts.explores}회</b></div>
      </div>
    </div>`;
}

function effTags(e, lv) {
  const map = { full: '포만', happy: '행복', energy: '에너지', clean: '청결', xp: 'XP' };
  return Object.entries(e).map(([k, v]) => {
    const val = k === 'full' && v > 0 ? Math.round(v / appetite(lv)) : v;
    return `<span class="eff ${k}">${map[k]} ${val > 0 ? '+' : ''}${val}</span>`;
  }).join('');
}
function renderShop() {
  const s = G.state, cat = G.shopCat;
  const cats = [['all', '전체'], ['food', '🍽️ 외계 식량'], ['toy', '🎮 놀이'], ['care', '🧴 관리'], ['seed', '🌱 씨앗'], ['special', '✨ 특수']];
  const list = ITEMS.filter(i => !i.merchant && (cat === 'all' || i.cat === cat));
  $('#panel-shop').innerHTML = `
    <div class="p-title">외계 상점</div>
    <div class="p-sub">은하 연방 공인 · 외계인 전용 물품만 취급해요 (보유 ✦ ${fmt(s.coins)})</div>
    <div class="chips">${cats.map(([k, n]) => `<button class="chip ${cat === k ? 'active' : ''}" data-cat="${k}">${n}</button>`).join('')}</div>
    <div class="shop-list">
      ${list.map(i => `
        <div class="item-card">
          <div class="item-ic" style="--h:${i.h}">${i.icon}</div>
          <div>
            <div class="item-name">${i.name}${i.cat === 'toy' ? ' <span class="tag c" style="margin:0 0 0 4px">영구 소장</span>' : ''}</div>
            <div class="item-desc">${i.desc}</div>
            <div class="effects">${effTags(i.eff, s.level)}</div>
          </div>
          <div class="item-side">
            <div class="price">✦ ${i.price}</div>
            ${i.cat === 'toy'
              ? (s.toys[i.id]
                  ? `<button class="btn-buy" disabled>보유 중</button><button class="btn-use" data-play="${i.id}">같이 놀기</button>`
                  : `<button class="btn-buy" data-buy="${i.id}" ${s.coins < i.price ? 'disabled' : ''}>구매</button><span class="owned">행성에 놓여요</span>`)
              : `<button class="btn-buy" data-buy="${i.id}" ${s.coins < i.price ? 'disabled' : ''}>구매</button>
                 ${s.inventory[i.id] ? `<button class="btn-use" data-use="${i.id}">사용 (${s.inventory[i.id]})</button>` : '<span class="owned">보유 0</span>'}`}
          </div>
        </div>`).join('')}
    </div>`;
  $$('#panel-shop [data-cat]').forEach(b => b.onclick = () => { G.shopCat = b.dataset.cat; renderShop(); });
}

function renderCodex() {
  const s = G.state;
  const total = ALL_ITEMS.length, got = ALL_ITEMS.filter(i => s.codex[i.id]).length;
  const rarCol = { 1: '#94a3b8', 2: '#60a5fa', 3: '#facc15' };
  const group = (title, items) => `
    <div class="section"><h5>${title} (${items.filter(i => s.codex[i.id]).length}/${items.length})</h5>
      <div class="codex-grid">${items.map(i => {
        const ok = !!s.codex[i.id];
        return `<div class="cx ${ok ? '' : 'locked'}" data-cx="${i.id}">
          ${i.rarity ? `<span class="rar" style="background:${rarCol[i.rarity]}"></span>` : ''}
          <div class="e">${i.icon}</div><b>${ok ? i.name : '???'}</b>
          <small>${ok ? new Date(s.codex[i.id]).toLocaleDateString('ko-KR', { month: 'short', day: 'numeric' }) + ' 발견' : (i.planet ? PLANETS[i.planet].name + '에서' : '미발견')}</small></div>`;
      }).join('')}</div></div>`;
  $('#panel-codex').innerHTML = `
    <div class="codex-head">
      <div class="ring" style="--p:${got / total * 100}"><span>${Math.round(got / total * 100)}%</span></div>
      <div><div class="p-title" style="margin:0">${esc(s.name)}의 도감</div>
        <div class="muted">${jo(esc(s.name),'이','가')} 발견한 물품 ${got} / ${total}<br>상점 구매·탐사로 새 물품을 발견해요</div></div>
    </div>
    <div class="cx-detail" id="cxDetail"></div>
    ${group('🍽️ 외계 식량', ITEMS.filter(i => i.cat === 'food'))}
    ${group('🎮 놀이 장비', ITEMS.filter(i => i.cat === 'toy'))}
    ${group('🧴 관리 용품', ITEMS.filter(i => i.cat === 'care'))}
    ${group('🌱 우주 씨앗', ITEMS.filter(i => i.cat === 'seed'))}
    ${group('✨ 특수 물품', ITEMS.filter(i => i.cat === 'special'))}
    ${group('🏺 탐사 유물', RELICS)}`;
  $$('#panel-codex [data-cx]').forEach(el => el.onclick = () => {
    const i = ITEM_MAP[el.dataset.cx], d = $('#cxDetail');
    if (!s.codex[i.id]) { d.innerHTML = `🔒 아직 발견하지 못한 물품이에요.${i.planet ? ` <b>${PLANETS[i.planet].name}</b>에서 탐사하면 찾을 수 있어요.` : ''}`; }
    else d.innerHTML = `<b>${i.icon} ${i.name}</b> · ${CATEGORIES[i.cat]}<br>${i.desc}${s.found[i.id] ? `<br><span class="muted">탐사로 ${s.found[i.id]}번 발견</span>` : ''}`;
    d.classList.add('show');
  });
}

function renderGrowth() {
  const s = G.state;
  const rows = [];
  for (let lv = 1; lv <= MAX_LV; lv++) {
    const cls = lv < s.level ? 'done' : lv === s.level ? 'cur' : 'lock';
    rows.push(`<div class="lv-row ${cls}">
      <div class="n">${lv}</div>
      <div><strong>${stageOf(lv).icon} ${stageOf(lv).name}</strong><span>${sizeCm(lv)}cm · ${weightKg(lv)}kg · 식사 ${mealGram(lv)}g</span></div>
      <em>${LEVEL_UNLOCKS[lv]}</em></div>`);
  }
  const need = xpNeed(s.level);
  $('#panel-growth').innerHTML = `
    <div class="p-title">성장 레벨</div>
    <div class="p-sub">Lv.1 ~ Lv.20 · 레벨이 오를수록 몸이 커지고, 더 많이 먹고, 더 많이 말하고, 더 활발하게 움직여요</div>
    <div class="kv" style="margin-bottom:14px">
      <div class="wide"><small>현재 Lv.${s.level} ${s.level >= MAX_LV ? '(최고 레벨!)' : `→ Lv.${s.level + 1}까지 ${need - s.xp} XP`}</small>
        <div class="xpbar"><i style="width:${s.level >= MAX_LV ? 100 : s.xp / need * 100}%"></i></div></div>
      <div><small>대사 종류</small><b>${LINES.filter(l => s.level >= l.lv).reduce((a, l) => a + l.t.length, 0)}개</b></div>
      <div><small>움직임 활발도</small><b>${activity(s.level)}%</b></div>
    </div>
    <div class="lv-list">${rows.join('')}</div>`;
}

function renderHelp() {
  if ($('#panel-help').dataset.done) return;
  $('#panel-help').dataset.done = 1;
  $('#panel-help').innerHTML = `<div class="help">
    <div class="p-title">키우는 방법</div>
    <div class="p-sub">외계인을 은하 수호자(Lv.20)까지 키워보세요!</div>
    <h6>📊 4가지 상태</h6>
    <ul>
      <li><b>포만감</b> — 시간이 지나면 줄어요. <b>레벨이 높을수록 더 빨리 배고파지고, 같은 음식으로 덜 배불러요.</b></li>
      <li><b>행복도</b> — 쓰다듬기·놀아주기·장난감으로 올려요. 배고프거나 더러우면 빨리 떨어져요.</li>
      <li><b>에너지</b> — 놀거나 탐사하면 줄어요. <b>재우기</b>로 회복해요.</li>
      <li><b>청결도</b> — 시간이 지나면 더러워져요. 이온 샤워 같은 관리 용품을 써주세요.</li>
    </ul>
    <h6>👆 상호작용</h6>
    <ul>
      <li><b>외계인 클릭</b> — 쓰다듬기. 대사를 하고, 행복도·경험치·스타코인을 조금 얻어요.</li>
      <li><b>🌀 놀아주기</b> — 에너지 12를 써서 행복도와 경험치를 크게 올려요.</li>
      <li><b>🌙 재우기</b> — 자는 동안 에너지가 빠르게 회복돼요. 가득 차면 스스로 일어나요.</li>
      <li><b>🔭 탐사</b> — 40초마다 행성을 탐사해 유물이나 식량을 찾아와요. 새 물품은 도감에 등록돼요.</li>
    </ul>
    <h6>✦ 스타코인</h6>
    <p>외계인의 기분이 좋으면 스타코인이 저절로 조금씩 쌓여요. 쓰다듬기, 유물 발견, 레벨 업으로도 얻을 수 있어요.</p>
    <h6>🛒 상점</h6>
    <p>외계 식량, 놀이 장비, 관리 용품, 특수 물품을 팔아요. 구매한 아이템은 화면 아래 <b>보유 아이템</b>을 클릭해 사용해요.</p>
    <h6>📖 도감</h6>
    <p>외계인이 처음 손에 넣은 물품이 기록돼요. 행성마다 그곳에서만 발견되는 유물이 있어요!</p>
    <h6>🛸 UFO 여행</h6>
    <p>하늘에 떠 있는 <b>UFO를 클릭</b>하거나 <b>여행</b> 버튼을 누르면 다른 행성으로 여행을 갈 수 있어요 (✦25 · 에너지 10, 집으로 돌아갈 때는 무료). 처음 가는 행성에선 보상을 받고, 그 행성에서만 나오는 유물을 탐사로 찾을 수 있어요. 장난감은 고향 행성에 놓여 있어요.</p>
    <h6>🌍 행성마다 다른 중력</h6>
    <p>중력이 약한 <b>달·수성·화성</b>에서는 높이 뛰고 둥실둥실 천천히 떨어지며 깡충깡충 걸어요. 중력이 강한 <b>목성</b>에서는 낮게 뛰고 쿵 떨어지며 느릿느릿 걷고 더 빨리 지쳐요. 외계인을 던져 보면 차이를 확실히 느낄 수 있어요!</p>
    <h6>📚 행성 학습</h6>
    <p>여행 간 곳에서 <b>학습</b> 탭을 열면 그곳의 실제 과학 사실 카드 5장을 읽을 수 있어요. 다 읽으면 퀴즈가 열리고, 3문제를 모두 맞히면 그곳의 <b>🎓 박사</b>가 돼요.</p>
    <h6>🧬 진화</h6>
    <p>Lv.10이 되면 키운 방식에 따라 진화해요. 많이 놀아주면 <b>🎈 장난꾸러기형</b>(놀이 행복도 1.5배), 탐사·여행을 많이 하면 <b>🧭 탐험가형</b>(탐사 25초·유물 UP), 잘 먹이면 <b>🍩 통통형</b>(음식 1.3배).</p>
    <h6>🥚 알 낳기</h6>
    <p>Lv.20이 되면 성장 탭에서 알을 낳아 다음 세대를 키울 수 있어요. 부모는 명예의 전당에 남고, 아기는 경험치 보너스를 받아요.</p>
    <h6>🎓 훈련</h6>
    <p><b>훈련</b> 버튼으로 앉아·점프·빙글·손 흔들기를 가르쳐요. 처음엔 자주 실패하지만, 반복하면 별이 늘고 점점 잘해요.</p>
    <h6>🏗️ 기지 · 🌱 텃밭</h6>
    <p>기지 탭에서 고향에 돔 집·텃밭·안테나·망원경을 지어요. 텃밭에 씨앗을 심으면 실제 시간이 지나 음식을 수확해요.</p>
    <h6>🌌 숨은 장소</h6>
    <p>Lv.8이면 <b>소행성대</b>, Lv.15나 웜홀 열쇠가 있으면 <b>블랙홀 근처</b>, 태양계 8곳을 다 가 보면 <b>안드로메다</b>에 갈 수 있어요.</p>
    <h6>🛍️ 떠돌이 상인 · ⚠️ 우주 재난</h6>
    <p>가끔 상인이 할인 물건과 전용 물건(황금 씨앗·행운의 부적)을 팔러 와요. 유성우나 태양 폭풍 경보가 뜨면 10초 안에 <b>대피하기</b>를 눌러 돔 집이나 UFO로 피신시켜요.</p>
    <h6>🏆 업적 · 칭호</h6>
    <p>업적을 달성하면 보상과 칭호를 받아요. 업적 탭에서 칭호를 달면 이름 옆에 표시돼요. 외계인이 쓴 하루 기록은 <b>일기</b> 탭에서 볼 수 있어요.</p>
    <h6>📈 성장</h6>
    <p>경험치가 차면 레벨이 올라요. 레벨이 오를수록 몸이 커지고, 먹는 양이 늘고, 하는 말이 다양해지고, 더 활발히 움직여요. Lv.6부터 점프, Lv.12부터 회전 묘기를 해요.</p>
    <div class="tip">💡 <b>팁</b> — 행복도가 70 이상이면 경험치를 20% 더 받아요. 접속하지 않는 동안에도 시간은 천천히 흘러요(최대 8시간).</div>
  </div>`;
}

function esc(t) { return String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

/* =========================================================
   5. UFO 여행
   ========================================================= */
const TRAVEL_COST = 25, TRAVEL_ENERGY = 10;
const ufoEl = $('#ufo'), beamEl = $('#beam');
const sleepMs = ms => new Promise(r => setTimeout(r, ms));
function ufoSize() { return { w: ufoEl.offsetWidth || 200, h: ufoEl.offsetHeight || 80 }; }
function moveUfo(x, y, ms = 1400) {
  const { w } = ufoSize();
  ufoEl.style.transition = ms ? `transform ${ms}ms cubic-bezier(.45,0,.25,1)` : 'none';
  ufoEl.style.transform = `translate(${x - w / 2}px, ${y}px)`;
  ufoEl.dataset.x = x; ufoEl.dataset.y = y;
  return sleepMs(ms);
}
function hudBottom() {
  const hud = $('.hud-top').getBoundingClientRect(), sc = $('#scene').getBoundingClientRect();
  return hud.bottom - sc.top;
}
function parkUfo(instant) {
  if (!G.geo) return Promise.resolve();
  ufoEl.classList.add('parked');
  // 위쪽 정보창(HUD) 아래 하늘에 세워둠
  const y = Math.max(G.geo.H * 0.16, hudBottom() + 14);
  return moveUfo(G.geo.W * 0.2, Math.min(y, G.geo.H * 0.4), instant ? 0 : 1400);
}
function beam(on, x, ufoY) {
  if (on) {
    const { h } = ufoSize();
    const top = ufoY + h * 0.72, bottom = groundY(x) + 6;
    Object.assign(beamEl.style, { left: x + 'px', top: top + 'px', height: Math.max(bottom - top, 10) + 'px' });
  }
  beamEl.classList.toggle('on', on);
}

ufoEl.addEventListener('click', () => { if (!G.traveling && !G.alien?.busy) openTravel(); });
$('#actTravel').onclick = () => openTravel();

function openTravel() {
  const s = G.state; if (!s || G.traveling) return;
  const cards = Object.entries(PLANETS).map(([k, p]) => {
    const here = k === s.location, home = k === s.planet, visited = !!s.visited[k];
    const locked = p.hidden && !p.unlock(s);
    const g = gravG(k);
    const feel = g < 0.5 ? '🪶 둥실둥실' : g > 1.5 ? '🪨 무거워요' : '🙂 보통';
    return `<button class="trip ${here ? 'here' : ''} ${locked ? 'locked' : ''} ${p.hidden ? 'hidden-loc' : ''}" data-trip="${k}" ${here || locked ? 'disabled' : ''}>
      <div class="planet-ball ${p.ring ? 'ring' : ''}" style="${planetBallStyle(p)}"></div>
      <b>${p.name}</b>
      <small>${locked ? `🔒 ${p.unlockText}` : `중력 ${p.gravity} · ${feel}`}</small>
      ${p.hidden && !locked ? `<small class="trip-cost">✦${travelCost(k)}</small>` : ''}
      <span class="trip-tags">${here ? '<i class="t-here">현재 위치</i>' : ''}${home ? '<i class="t-home">🏠 고향</i>' : ''}${!visited ? '<i class="t-new">NEW</i>' : ''}</span>
    </button>`;
  }).join('');
  openModal(`
    <div class="travel-head"><img src="assets/ufo.png" alt=""><div>
      <h3>UFO 여행</h3>
      <p>${jo(esc(s.name),'과','와')} 함께 갈 곳을 골라요<br><span class="muted">비용 ✦${TRAVEL_COST} (숨은 장소 ✦60) · 에너지 ${TRAVEL_ENERGY} · 고향으로 돌아갈 땐 무료</span></p>
    </div></div>
    <div class="trip-grid">${cards}</div>
    <button class="btn ghost block" data-close style="margin-top:14px">닫기</button>`);
  $('#modalCard').classList.add('wide');
  $$('#modalCard [data-trip]').forEach(b => b.onclick = () => travelTo(b.dataset.trip));
}
const _closeModal = closeModal;
closeModal = function () { $('#modalCard').classList.remove('wide'); _closeModal(); };

async function travelTo(dest) {
  const s = G.state, a = G.alien;
  if (!s || G.traveling || dest === s.location) return;
  if (a.busy || a.held) return toast('지금은 출발할 수 없어요', 'bad');
  const free = dest === s.planet;
  const cost = travelCost(dest);
  if (!free && s.coins < cost) return toast('스타코인이 부족해요', 'bad');
  if (!free && s.stats.energy < TRAVEL_ENERGY) return toast('너무 피곤해서 여행을 못 가요. 재워주세요!', 'bad');
  closeModal();
  if (!free) { s.coins -= cost; s.stats.energy -= TRAVEL_ENERGY; }
  G.traveling = true; a.busy = true; a.target = null; a.playing = null; a.vx = 0;
  if (s.sleeping) { s.sleeping = false; applyAlienLevel(); }
  updateActionButtons(); renderHud();
  const from = PLANETS[s.location], to = PLANETS[dest];
  const h = $('#alien').offsetHeight;
  const { h: uh } = ufoSize();

  // 1) UFO가 외계인 위로 날아와서 빔으로 태움
  ufoEl.classList.remove('parked');
  const ufoY = clamp(groundY(a.x) - h - uh - 120, hudBottom() + 8, G.geo.H * 0.45);
  await moveUfo(a.x, ufoY, 1300);
  beam(true, a.x, ufoY);
  say(s.level < 5 ? '뀨?! 뀨우우~!' : pick(['우와! 빨려 올라간다~', `${jo(to.name,'으로','로')} 출발!`, '같이 여행 가자!']), 1800);
  a.beam = groundY(a.x) + 10 - h - (ufoY + uh * 0.55);
  await sleepMs(1700);
  $('#alien').classList.add('away');
  beam(false);
  await sleepMs(350);

  // 2) 날아가서 워프
  await moveUfo(G.geo.W + 260, -160, 1100);
  $('#warp').classList.add('on');
  $('#warpText').innerHTML = `${from.name} <span>➜</span> ${to.name}`;
  await sleepMs(900);
  s.location = dest;
  buildScene();
  a.x = G.geo.W / 2;
  await sleepMs(900);
  $('#warp').classList.remove('on');

  // 3) 새 행성에 도착해서 빔으로 내려줌
  await moveUfo(-260, -160, 0);
  const ufoY2 = clamp(groundY(a.x) - h - uh - 120, hudBottom() + 8, G.geo.H * 0.45);
  await moveUfo(a.x, ufoY2, 1400);
  beam(true, a.x, ufoY2);
  a.jump = groundY(a.x) + 10 - h - (ufoY2 + uh * 0.55);
  a.beam = a.jump;
  $('#alien').classList.remove('away');
  await sleepMs(300);
  a.beam = 0;
  await sleepMs(1700);
  a.beam = null; a.jump = 0; a.tilt = 0;
  beam(false);
  flash('squish', 400);

  // 4) 도착 반응 + 중력 체감
  const g = gravG();
  const firstVisit = !s.visited[dest];
  s.visited[dest] = s.visited[dest] || Date.now();
  if (firstVisit) {
    s.coins += 30; gainXp(15);
    toast(`🛸 처음 온 행성! ${to.name} 여행 도장 +1 · ✦30`, 'good');
  } else toast(`🛸 ${to.name} 도착 · 중력 ${to.gravity}`, 'good');
  const lineByG = g < 0.5 ? ['몸이 둥실둥실 가벼워!', '와! 엄청 높이 뛸 수 있겠어!', '깡충깡충~ 중력이 약해!']
    : g > 1.5 ? ['으으… 몸이 너무 무거워!', '중력이 세서 걷기 힘들어…', '발이 땅에 붙은 것 같아!']
    : [`여기가 ${to.name}이구나!`, '공기(?)가 다르네!', '신기한 곳이다!'];
  if (dest === s.planet) say(s.level < 5 ? '뀨~♪ (집이다!)' : '역시 고향이 최고야!');
  else say(s.level < 5 ? (g < 0.5 ? '뀨우~ (둥실)' : g > 1.5 ? '뀨…(무거워)' : '뀨?! (신기)') : pick(lineByG), 3000);
  setTimeout(() => { if (!a.held && G.state) doJump(Math.max(s.level, 4)); }, 900);   // 중력 차이를 보여주는 점프
  popFx('✨', 4);

  await parkUfo();
  G.traveling = false; a.busy = false;
  a.idleUntil = performance.now() + 2500;
  renderAll(); saveGame();
}

/* =========================================================
   시작: 자동 로그인
   ========================================================= */
(async () => {
  const id = localStorage.getItem('ag_session');
  if (!id) return;
  loading(true, '자동 로그인 중…');
  try {
    const auth = await db.get(`users/${id}/auth`);
    if (!auth) { localStorage.removeItem('ag_session'); return; }
    const game = await db.get(`users/${id}/game`);
    await login(id, game);
  } catch (e) { toast(e.message, 'bad'); }
  finally { loading(false); }
})();
