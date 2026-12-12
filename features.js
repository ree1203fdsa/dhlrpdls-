/* =========================================================
   추가 기능
   진화 · 알/2세대 · 일기 · 훈련 · 기지/텃밭 · 숨은 장소 · 떠돌이 상인
   · 우주 재난 · 업적/칭호 · 행성 학습
   (app.js의 함수를 감싸서 기능을 덧붙여요)
   ========================================================= */
const wait = ms => new Promise(r => setTimeout(r, ms));
const todayKey = () => new Date().toLocaleDateString('sv-SE');
const hereIsHome = () => G.state && G.state.location === G.state.planet;
function openTab(t) { $(`.stab[data-tab="${t}"]`)?.click(); }

/* ---------------- 상태 준비 ---------------- */
const _migrate = migrate;
migrate = function (s) {
  _migrate(s);
  s.counts = Object.assign({ throws: 0, travels: 0, harvests: 0, tricks: 0, survived: 0, merchantBuys: 0, toyPlays: 0 }, s.counts);
  s.evo = s.evo || null;
  s.evoBase = s.evoBase || {};
  s.generation = s.generation || 1;
  s.hall = s.hall || [];
  s.diary = s.diary || {};
  const T = s.tricks || {};
  s.tricks = {};
  Object.keys(TRICKS).forEach(k => { s.tricks[k] = Object.assign({ lv: 0, xp: 0 }, T[k]); });
  s.buildings = s.buildings || {};
  const gd = s.garden || [];
  s.garden = [0, 1, 2].map(i => gd[i] || null);            // DB가 빈칸(null)을 지워도 3칸 유지
  s.achievements = s.achievements || {};
  s.title = s.title || null;
  s.study = s.study || {};
  s.lucky = s.lucky || 0;
  return s;
};

/* =========================================================
   1. 진화 갈래 (Lv.10)
   ========================================================= */
const EVOS = {
  playful:  { name: '장난꾸러기형', icon: '🎈', desc: '노는 걸 제일 좋아해요. 놀아줄 때 행복도 1.5배!',
              lines: ['심심해! 놀자 놀자!', '오늘은 뭐 하고 놀까?', '나 숨바꼭질 천재야!', '간질간질~ 장난치고 싶다!'] },
  explorer: { name: '탐험가형',     icon: '🧭', desc: '탐사 대기 시간이 25초로 줄고, 유물을 더 잘 찾아요.',
              lines: ['저 언덕 너머엔 뭐가 있을까?', '새로운 행성에 가 보고 싶어!', '내 더듬이 레이더가 반응해!', '지도에 없는 곳을 찾을 거야!'] },
  chubby:   { name: '통통형',       icon: '🍩', desc: '음식으로 배가 1.3배 더 불러요. 몸이 통통하고 귀여워요.',
              lines: ['배부르니까 행복해~', '간식 시간 아직이야?', '냄새가… 맛있는 냄새야!', '통통한 게 매력이라구!'] },
};
const evo = () => G.state?.evo;
const playMul = () => (evo() === 'playful' ? 1.5 : 1);
const foodMul = () => (evo() === 'chubby' ? 1.3 : 1);
const exploreCooldown = () => (evo() === 'explorer' ? 25000 : 40000);
function evoScores(s) {
  const c = s.counts, b = s.evoBase || {};
  const d = k => (c[k] || 0) - (b[k] || 0);
  return { playful: d('plays') + d('toyPlays') + d('pets') * 0.2, explorer: d('explores') * 2 + d('travels') * 3, chubby: d('fed') * 1.2 };
}
function decideEvo(s) { return Object.entries(evoScores(s)).sort((a, b) => b[1] - a[1])[0][0]; }
function applyEvoLook() {
  const el = $('#alien'); if (!el || !G.state) return;
  Object.keys(EVOS).forEach(k => el.classList.toggle('evo-' + k, evo() === k));
  $('#evoBadge').textContent = evo() ? EVOS[evo()].icon : '';
}
const _applyAlienLevel = applyAlienLevel;
applyAlienLevel = function () { _applyAlienLevel(); applyEvoLook(); };

const _currentLine = currentLine;
currentLine = function () {
  const s = G.state;
  if (s.evo && s.level >= 10 && Math.random() < 0.3) return pick(EVOS[s.evo].lines);
  return _currentLine();
};

/* =========================================================
   2. 알 낳기 & 2세대 (Lv.20)
   ========================================================= */
const xpBlessing = () => Math.min(1.5, 1 + 0.1 * ((G.state?.generation || 1) - 1));
const _gainXp = gainXp;
gainXp = function (n) { _gainXp(Math.round(n * xpBlessing())); };

function openEggModal() {
  const s = G.state; if (s.level < MAX_LV) return;
  openModal(`
    <div class="big egg-wobble">🥚</div>
    <h3>알을 낳을까요?</h3>
    <p><b>${esc(s.name)}</b>${jo(s.name,'은','는').slice(-1)} 명예의 전당에 기록되고, 새 아기 외계인이 태어나요.<br>
      아기는 부모를 닮은 모습으로 Lv.1부터 시작해요.<br>
      <span class="muted">가방·장난감·기지·도감·업적은 그대로! 부모의 축복으로 경험치 ×${(1 + 0.1 * s.generation).toFixed(1)}, ✦200 보너스</span></p>
    <label class="field"><input id="babyName" maxlength="12" placeholder="아기 외계인 이름" /></label>
    <button class="btn primary block" id="eggGo" disabled>🐣 알 낳기</button>
    <button class="btn ghost block" data-close style="margin-top:8px">아직 아니에요</button>`);
  const inp = $('#babyName'), go = $('#eggGo');
  inp.oninput = () => { go.disabled = !inp.value.trim(); };
  go.onclick = () => layEgg(inp.value.trim());
}
function layEgg(babyName) {
  const s = G.state;
  s.hall.push({ name: s.name, gen: s.generation, evo: s.evo, planet: s.planet, born: s.born, retired: Date.now(), title: s.title });
  logDiary(`나는 알을 낳았다. 아기 이름은 ${babyName}! 이제 나는 은하 어딘가에서 지켜볼게.`);
  const now = Date.now();
  Object.assign(s, {
    name: babyName, level: 1, xp: 0, evo: null, born: now, generation: s.generation + 1, sleeping: false,
    stats: { full: 90, happy: 95, energy: 95, clean: 95 }, evoBase: { ...s.counts },
  });
  Object.keys(s.tricks).forEach(k => { s.tricks[k] = { lv: 0, xp: 0 }; });
  s.coins += 200;
  applyAlienLevel();
  openModal(`<div class="big">🐣</div><h3>${esc(babyName)} 탄생!</h3>
    <p>${s.generation}세대 외계인이 태어났어요.<br>부모의 축복: 경험치 ×${xpBlessing().toFixed(1)}</p>
    <button class="btn primary block" data-close>반가워!</button>`);
  confetti(); say('뀨…? 뀨!', 3000);
  logDiary('알에서 깨어났다! 세상이 반짝반짝해.');
  renderAll(); saveGame();
}

/* =========================================================
   3. 외계인 일기
   ========================================================= */
function voice(t) { const lv = G.state?.level || 1; return lv < 5 ? `${t} 뀨!` : t; }
function logDiary(text) {
  const s = G.state; if (!s) return;
  const k = todayKey();
  const arr = s.diary[k] || (s.diary[k] = []);
  arr.push({ t: Date.now(), m: voice(text) });
  if (arr.length > 15) arr.shift();
  const keys = Object.keys(s.diary).sort();
  while (keys.length > 14) delete s.diary[keys.shift()];
  if (activeTab === 'diary') renderDiary();
}
function renderDiary() {
  const s = G.state, el = $('#panel-diary'); if (!el) return;
  const days = Object.keys(s.diary).sort().reverse();
  el.innerHTML = `
    <div class="p-title">${esc(s.name)}의 일기</div>
    <div class="p-sub">${jo(esc(s.name),'이','가')} 직접 쓴 하루 기록이에요 (최근 14일)</div>
    ${days.length ? days.map(d => `
      <div class="diary-day">
        <h5>📅 ${new Date(d + 'T00:00').toLocaleDateString('ko-KR', { month: 'long', day: 'numeric', weekday: 'short' })}</h5>
        ${s.diary[d].slice().reverse().map(e => `<div class="diary-line"><time>${new Date(e.t).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })}</time><p>${esc(e.m)}</p></div>`).join('')}
      </div>`).join('') : '<div class="empty">아직 일기가 없어요. 함께 지내다 보면 하루하루가 기록돼요 ✏️</div>'}`;
}

/* =========================================================
   4. 훈련 (앉아 · 점프 · 빙글 · 손 흔들기)
   ========================================================= */
const TRICKS = {
  sit:  { name: '앉아',     icon: '🧘', cls: 'sit',  ms: 1400 },
  jump: { name: '점프',     icon: '⬆️', cls: null,   ms: 0 },
  spin: { name: '빙글',     icon: '🌀', cls: 'spin', ms: 800 },
  wave: { name: '손 흔들기', icon: '👋', cls: 'wave', ms: 1300 },
};
function renderTrainBar() {
  const s = G.state, bar = $('#trainBar'); if (!bar || !s) return;
  bar.innerHTML = `<b class="tb-title">🎓 훈련</b>` + Object.entries(TRICKS).map(([k, t]) => {
    const tr = s.tricks[k];
    return `<button class="tb-btn" data-trick="${k}" title="성공 확률 ${Math.round(trickChance(k) * 100)}%">
      <span>${t.icon}</span>${t.name}<i>${'★'.repeat(Math.ceil(tr.lv / 2))}${'☆'.repeat(5 - Math.ceil(tr.lv / 2))}</i></button>`;
  }).join('') + `<button class="tb-close" id="tbClose">✕</button>`;
  $$('#trainBar [data-trick]').forEach(b => b.onclick = () => doTrick(b.dataset.trick));
  $('#tbClose').onclick = () => bar.classList.remove('show');
}
const trickChance = k => Math.min(1, 0.25 + G.state.tricks[k].lv * 0.075 + (G.state.level >= 5 ? 0.05 : 0));
function doTrick(k) {
  const s = G.state, a = G.alien, t = TRICKS[k], tr = s.tricks[k];
  if (s.sleeping) return toast(`${jo(s.name,'이','가')} 자는 중이에요`, 'bad');
  if (a.busy || a.held) return;
  if (s.stats.energy < 3) return toast('에너지가 부족해요', 'bad');
  s.stats.energy -= 3;
  a.target = null; a.idleUntil = performance.now() + 2500;
  numFx(`"${t.name}!"`, '#67e8f9');
  if (Math.random() < trickChance(k)) {
    if (k === 'jump') doJump(s.level, 1.3); else flash(t.cls, t.ms);
    tr.xp += 1; s.counts.tricks++;
    gainXp(3 + tr.lv);
    popFx('⭐', 3);
    say(s.level < 5 ? pick(['뀨!', '뀨뀨! (성공)']) : pick(['짜잔!', '나 잘했지?', '이 정도쯤이야!']));
    if (tr.xp >= 3 && tr.lv < 10) {
      tr.lv++; tr.xp = 0;
      toast(`🎓 '${t.name}' 훈련 레벨 ${tr.lv}!`, 'good');
      if (tr.lv === 10) logDiary(`「${t.name}」 훈련을 완벽하게 할 수 있게 됐다!`);
      else if (tr.lv === 1) logDiary(`「${t.name}」 훈련을 처음 배웠다.`);
    }
  } else {
    tr.xp += 0.34;
    flash('wobble', 700);
    say(s.level < 5 ? '뀨…? (갸웃)' : pick(['…뭐라고?', '그게 뭐였더라?', '다시 한 번만!']));
  }
  renderTrainBar(); renderHud();
}

/* =========================================================
   5·6. 행성 기지 & 우주 텃밭
   ========================================================= */
const BUILDINGS = {
  dome:      { name: '돔 집',      icon: '🏠', price: 250, x: .47, desc: '잠잘 때 에너지 회복 1.5배 · 우주 재난 때 안전한 대피소' },
  garden:    { name: '우주 텃밭',  icon: '🌱', price: 150, x: .585, desc: '씨앗을 심어 외계 식량을 길러요 (밭 3칸)' },
  antenna:   { name: '신호 안테나', icon: '📡', price: 180, x: .745, desc: '떠돌이 상인이 2배 더 자주 찾아와요' },
  telescope: { name: '우주 망원경', icon: '🔭', price: 200, x: .93, desc: '탐사 보상 코인 +30% · 희귀 유물 확률 UP' },
};
const _decay = decay;
decay = function (sec) {
  _decay(sec);
  const s = G.state;
  if (s.sleeping && s.buildings.dome) s.stats.energy = clamp(s.stats.energy + 0.225 * sec, 0, 100);
};
function build(id) {
  const s = G.state, b = BUILDINGS[id];
  if (s.buildings[id]) return;
  if (s.coins < b.price) return toast('스타코인이 부족해요', 'bad');
  s.coins -= b.price; s.buildings[id] = Date.now();
  toast(`🏗️ ${b.name} 완공!`, 'good');
  logDiary(`고향에 ${jo(b.name,'이','가')} 생겼다! 너무 멋져.`);
  if (hereIsHome()) { placeBase(); say(s.level < 5 ? '뀨우~! (반짝)' : `우와, ${b.name}이다!`); }
  else toast(`${jo(b.name,'은','는')} 고향 ${PLANETS[s.planet].name}에 지어졌어요`);
  confetti();
  renderAll(); saveGame();
}
function placeBase() {
  const box = $('#base'); if (!box || !G.state) return;
  box.innerHTML = '';
  if (!hereIsHome()) return;
  const s = G.state;
  Object.keys(BUILDINGS).forEach(id => {
    if (!s.buildings[id]) return;
    const el = document.createElement('div');
    el.className = `bld bld-${id}`; el.dataset.bld = id; el.title = BUILDINGS[id].name;
    if (id === 'dome') el.innerHTML = '<div class="dome-glass"></div><div class="dome-door"></div>';
    else if (id === 'garden') el.innerHTML = '<div class="plots">' + [0, 1, 2].map(i => `<div class="plot" data-plot="${i}"></div>`).join('') + '</div>';
    else el.innerHTML = `<div class="bld-ic">${BUILDINGS[id].icon}</div>`;
    el.onclick = () => openTab('base');
    box.appendChild(el);
  });
  layoutBase(); updatePlots();
}
function layoutBase() {
  if (!G.geo) return;
  $$('#base .bld').forEach(el => {
    const x = G.geo.W * BUILDINGS[el.dataset.bld].x;
    el.style.transform = `translate(${x - el.offsetWidth / 2}px, ${groundY(x) - el.offsetHeight + 10}px)`;
    el.dataset.x = x;
  });
}
function plotState(p) {
  if (!p) return { stage: 'empty' };
  const seed = ITEM_MAP[p.seed], total = seed.grow * 60000, el = Date.now() - p.at;
  const prog = clamp(el / total, 0, 1);
  return { stage: prog >= 1 ? 'ready' : prog > 0.5 ? 'grow' : 'sprout', prog, left: Math.max(0, total - el), seed };
}
function updatePlots() {
  if (!G.state) return;
  $$('#base .plot').forEach(el => {
    const st = plotState(G.state.garden[+el.dataset.plot]);
    el.className = 'plot ' + st.stage;
    el.textContent = st.stage === 'empty' ? '' : st.stage === 'sprout' ? '🌱' : st.stage === 'grow' ? '🌿' : ITEM_MAP[st.seed.yield.id].icon;
  });
}
function plant(i, seedId) {
  const s = G.state;
  if (!s.buildings.garden) return;
  if (!s.inventory[seedId]) return toast('씨앗이 없어요', 'bad');
  s.inventory[seedId]--; if (!s.inventory[seedId]) delete s.inventory[seedId];
  s.garden[i] = { seed: seedId, at: Date.now() };
  toast(`🌱 ${jo(ITEM_MAP[seedId].name,'을','를')} 심었어요`);
  updatePlots(); renderAll(); saveGame();
}
function harvest(i) {
  const s = G.state, st = plotState(s.garden[i]);
  if (st.stage !== 'ready') return;
  const y = st.seed.yield, it = ITEM_MAP[y.id];
  s.inventory[y.id] = (s.inventory[y.id] || 0) + y.n;
  if (!s.codex[y.id]) s.codex[y.id] = Date.now();
  s.garden[i] = null; s.counts.harvests++;
  gainXp(8);
  toast(`🧺 수확! ${it.icon} ${it.name} ×${y.n}`, 'good');
  if (hereIsHome()) { say(s.level < 5 ? '뀨! (냠냠 예정)' : '우리 텃밭 최고!'); popFx(it.icon, 3); }
  logDiary(`텃밭에서 ${jo(it.name,'을','를')} ${y.n}개 수확했다.`);
  updatePlots(); renderAll(); saveGame();
}
const fmtLeft = ms => { const m = Math.floor(ms / 60000), sec = Math.ceil((ms % 60000) / 1000); return m ? `${m}분 ${sec}초` : `${sec}초`; };
function renderBase() {
  const s = G.state, el = $('#panel-base'); if (!el) return;
  const seeds = ITEMS.filter(i => i.cat === 'seed' && s.inventory[i.id] > 0);
  el.innerHTML = `
    <div class="p-title">🏗️ 고향 기지 · ${PLANETS[s.planet].name}</div>
    <div class="p-sub">기지는 고향 행성에 지어져요. ${hereIsHome() ? '' : '<b style="color:#fbbf24">지금은 여행 중이라 기지가 보이지 않아요.</b>'}</div>
    <div class="shop-list">${Object.entries(BUILDINGS).map(([id, b]) => `
      <div class="item-card">
        <div class="item-ic" style="--h:rgba(139,92,246,.4)">${b.icon}</div>
        <div><div class="item-name">${b.name}</div><div class="item-desc">${b.desc}</div></div>
        <div class="item-side">${s.buildings[id] ? '<span class="tag c">✅ 완공</span>'
          : `<div class="price">✦ ${b.price}</div><button class="btn-buy" data-build="${id}" ${s.coins < b.price ? 'disabled' : ''}>짓기</button>`}</div>
      </div>`).join('')}</div>
    <div class="section" style="margin-top:18px">
      <h5>🌱 우주 텃밭</h5>
      ${!s.buildings.garden ? '<div class="empty">우주 텃밭을 지으면 씨앗을 심을 수 있어요.</div>' : `
      <div class="garden">${s.garden.map((p, i) => {
        const st = plotState(p);
        if (st.stage === 'empty') return `<div class="gplot"><div class="g-ic">🟫</div><b>빈 밭 ${i + 1}</b>
          ${seeds.length ? seeds.map(sd => `<button class="btn-use" data-plant="${i}:${sd.id}">${sd.icon} ${sd.name} (${s.inventory[sd.id]})</button>`).join('') : '<small>상점에서 씨앗을 사 오세요</small>'}</div>`;
        const y = ITEM_MAP[st.seed.yield.id];
        return `<div class="gplot ${st.stage}"><div class="g-ic">${st.stage === 'ready' ? y.icon : st.stage === 'grow' ? '🌿' : '🌱'}</div>
          <b>${st.seed.name}</b>
          ${st.stage === 'ready' ? `<button class="btn-buy" data-harvest="${i}">수확하기</button>`
            : `<div class="xpbar"><i style="width:${st.prog * 100}%"></i></div><small>${fmtLeft(st.left)} 남음 → ${y.name} ×${st.seed.yield.n}</small>`}</div>`;
      }).join('')}</div>`}
    </div>`;
  $$('#panel-base [data-build]').forEach(b => b.onclick = () => build(b.dataset.build));
  $$('#panel-base [data-plant]').forEach(b => b.onclick = () => { const [i, id] = b.dataset.plant.split(':'); plant(+i, id); });
  $$('#panel-base [data-harvest]').forEach(b => b.onclick = () => harvest(+b.dataset.harvest));
}

/* =========================================================
   7. 숨은 장소 – 하늘 꾸미기
   ========================================================= */
function decorateSky(p) {
  const sky = $('#skyBody'), t = p.sky.type;
  if (!['asteroids', 'blackhole', 'galaxy'].includes(t)) return;
  sky.removeAttribute('style'); sky.innerHTML = ''; sky.className = 'sky-body sky-' + t;
  if (t === 'asteroids') {
    sky.innerHTML = Array.from({ length: 12 }, () => {
      const s = rand(14, 60);
      return `<i style="left:${rand(2, 95)}%;top:${rand(4, 60)}%;width:${s}px;height:${s * rand(.6, .9)}px;animation-duration:${rand(6, 14)}s;animation-delay:-${rand(0, 10)}s;border-radius:${rand(30, 50)}% ${rand(40, 60)}% ${rand(30, 50)}% ${rand(45, 65)}%"></i>`;
    }).join('');
  } else if (t === 'blackhole') {
    sky.innerHTML = '<div class="bh-disk"></div><div class="bh-core"></div>';
  } else {
    sky.innerHTML = '<div class="gx-arm"></div><div class="gx-core"></div>';
  }
}
const _buildScene = buildScene;
buildScene = function () {
  _buildScene();
  decorateSky(PLANETS[G.state.location]);
  placeBase();
};
const isUnlocked = k => !PLANETS[k].hidden || PLANETS[k].unlock(G.state);
const travelCost = k => (PLANETS[k].hidden ? 60 : TRAVEL_COST);

/* =========================================================
   8. 떠돌이 상인
   ========================================================= */
G.merchant = null;
function merchantArrive() {
  const s = G.state;
  const pool = ITEMS.filter(i => !i.merchant && ['food', 'care', 'special', 'seed'].includes(i.cat));
  const deals = [];
  while (deals.length < 2) { const it = pick(pool); if (!deals.some(d => d.id === it.id)) deals.push({ id: it.id, price: Math.round(it.price * 0.7) }); }
  const ex = pick(ITEMS.filter(i => i.merchant));
  deals.push({ id: ex.id, price: ex.price, ex: true });
  G.merchant = { until: Date.now() + 60000, deals };
  const v = $('#visitor');
  v.style.transition = 'none'; v.style.transform = `translate(${G.geo.W + 120}px, ${hudBottom() + 30}px)`;
  v.classList.add('show');
  requestAnimationFrame(() => requestAnimationFrame(() => {
    v.style.transition = 'transform 1.6s cubic-bezier(.4,0,.2,1)';
    v.style.transform = `translate(${G.geo.W * 0.72}px, ${hudBottom() + 20}px)`;
  }));
  toast('🛍️ 떠돌이 상인이 찾아왔어요! (60초)', 'good');
  setTimeout(() => say(s.level < 5 ? '뀨?! (누구지?)' : '어? 상인 아저씨다!'), 1600);
  logDiary('떠돌이 상인이 UFO를 타고 놀러 왔다.');
}
function merchantLeave() {
  const v = $('#visitor');
  v.style.transition = 'transform 1.4s ease-in';
  v.style.transform = `translate(${G.geo.W + 200}px, -120px)`;
  setTimeout(() => v.classList.remove('show'), 1400);
  G.merchant = null;
  if ($('#modalCard [data-deal]')) closeModal();
}
function openMerchant() {
  const m = G.merchant, s = G.state; if (!m) return;
  openModal(`
    <div class="travel-head"><img src="assets/ufo.png" class="merchant-img" alt=""><div>
      <h3>떠돌이 상인</h3><p>"은하 곳곳에서 모은 물건이라네. 오늘만 특별가!"<br><span class="muted">${Math.ceil((m.until - Date.now()) / 1000)}초 뒤 떠나요 · 보유 ✦ ${fmt(s.coins)}</span></p>
    </div></div>
    <div class="shop-list">${m.deals.map((d, i) => {
      const it = ITEM_MAP[d.id];
      return `<div class="item-card">
        <div class="item-ic" style="--h:${it.h}">${it.icon}</div>
        <div><div class="item-name">${it.name} ${d.ex ? '<span class="tag y" style="margin:0">상인 전용</span>' : '<span class="tag c" style="margin:0">30% 할인</span>'}</div><div class="item-desc">${it.desc}</div></div>
        <div class="item-side"><div class="price">✦ ${d.price}</div>
          ${d.sold ? '<span class="tag">판매 완료</span>' : `<button class="btn-buy" data-deal="${i}" ${s.coins < d.price ? 'disabled' : ''}>구매</button>`}</div></div>`;
    }).join('')}</div>
    <button class="btn ghost block" data-close style="margin-top:12px">닫기</button>`);
  $('#modalCard').classList.add('wide');
  $$('#modalCard [data-deal]').forEach(b => b.onclick = () => {
    const d = m.deals[+b.dataset.deal];
    if (s.coins < d.price) return toast('스타코인이 부족해요', 'bad');
    s.coins -= d.price; d.sold = true;
    s.inventory[d.id] = (s.inventory[d.id] || 0) + 1;
    if (!s.codex[d.id]) { s.codex[d.id] = Date.now(); toast(`📖 도감 등록: ${ITEM_MAP[d.id].name}`, 'good'); }
    s.counts.merchantBuys++;
    logDiary(`상인에게서 ${jo(ITEM_MAP[d.id].name,'을','를')} 샀다.`);
    renderAll(); saveGame(); openMerchant();
  });
}

/* =========================================================
   9. 우주 재난 (유성우 · 태양 폭풍)
   ========================================================= */
G.event = null;
const DISASTERS = {
  meteor: { name: '유성우', icon: '☄️' },
  solar:  { name: '태양 폭풍', icon: '🌞' },
};
function startDisaster(type = pick(Object.keys(DISASTERS))) {
  const d = DISASTERS[type];
  G.event = { type, safe: false, phase: 'warn' };
  const al = $('#alert');
  al.innerHTML = `<span>⚠️ ${d.icon} <b>${d.name} 경보!</b> 10초 안에 ${jo(esc(G.state.name),'을','를')} 대피시키세요!</span><button class="btn primary sm" id="evacBtn">대피하기</button>`;
  al.className = 'alert show';
  $('#evacBtn').onclick = evacuate;
  say(G.state.level < 5 ? '뀨…?! (불안)' : '하늘이 이상해…!', 2500);
  setTimeout(disasterImpact, 10000);
}
function evacuate() {
  const s = G.state, a = G.alien, ev = G.event;
  if (!ev || ev.safe) return;
  if (a.held) return toast('외계인을 내려놓고 대피시켜요', 'bad');
  if (s.sleeping) { s.sleeping = false; applyAlienLevel(); }
  ev.safe = true; a.busy = true; a.target = null; a.playing = null;
  const dome = hereIsHome() && s.buildings.dome && $('#base .bld-dome');
  if (dome) {
    ev.hide = 'dome';
    a.x = clamp(+dome.dataset.x, sizePx(s.level) / 2, G.geo.W - sizePx(s.level) / 2);
    dome.classList.add('lit');
    $('#alert').innerHTML = '<span>🏠 돔 집으로 대피 완료! 재난이 지나갈 때까지 기다려요</span>';
  } else {
    ev.hide = 'ufo';
    beam(true, a.x, +ufoEl.dataset.y || 100);
    a.beam = 120;
    $('#alert').innerHTML = '<span>🛸 UFO 안으로 대피 완료! 재난이 지나갈 때까지 기다려요</span>';
  }
  say(s.level < 5 ? '뀨! (피신)' : '알았어, 숨을게!', 1200);
  setTimeout(() => { $('#alien').classList.add('away'); beam(false); }, 1100);
  updateActionButtons();
}
function disasterImpact() {
  const ev = G.event; if (!ev || !G.state) return;
  ev.phase = 'impact';
  if (!ev.safe) $('#alert').innerHTML = `<span>💥 ${jo(DISASTERS[ev.type].name,'이','가')} 몰아쳐요!</span><button class="btn primary sm" id="evacBtn">지금이라도 대피!</button>`;
  $('#evacBtn') && ($('#evacBtn').onclick = evacuate);
  const sc = $('#scene');
  if (ev.type === 'solar') sc.classList.add('solar');
  ev.timer = setInterval(() => {
    if (ev.type === 'meteor') spawnMeteor(); else if (Math.random() < 0.5) spawnSpark();
  }, 220);
  setTimeout(() => {
    if (!G.event || G.event !== ev || ev.safe || !G.state) return;
    const s = G.state;
    s.stats.happy = clamp(s.stats.happy - 15, 0, 100);
    s.stats.clean = clamp(s.stats.clean - 20, 0, 100);
    s.stats.energy = clamp(s.stats.energy - 10, 0, 100);
    flash('squish', 400); popFx('💥', 4);
    say(s.level < 5 ? '뀨아앙! (아야)' : '아야! 아파…', 2500);
    ev.hurt = true;
    renderHud();
  }, 2500);
  setTimeout(endDisaster, 12000);
}
function spawnMeteor() {
  const W = G.geo.W, x = rand(0, W * 1.1), e = document.createElement('div');
  e.className = 'meteor'; e.style.left = x + 'px'; e.style.setProperty('--fall', (groundY(clamp(x - 200, 0, W)) + 20) + 'px');
  $('#fx').appendChild(e);
  setTimeout(() => {
    e.remove();
    const b = document.createElement('div'); b.className = 'fx-pop'; b.textContent = '💥';
    b.style.left = clamp(x - 200, 0, W) + 'px'; b.style.top = groundY(clamp(x - 200, 0, W)) - 20 + 'px';
    $('#fx').appendChild(b); setTimeout(() => b.remove(), 1200);
  }, 900);
}
function spawnSpark() {
  const e = document.createElement('div'); e.className = 'fx-pop'; e.textContent = '⚡';
  e.style.left = rand(0, G.geo.W) + 'px'; e.style.top = rand(40, G.geo.H * 0.6) + 'px';
  $('#fx').appendChild(e); setTimeout(() => e.remove(), 1200);
}
function endDisaster() {
  const ev = G.event; if (!ev) return;
  clearInterval(ev.timer);
  $('#scene').classList.remove('solar');
  $('#alert').className = 'alert';
  $('#base .bld-dome')?.classList.remove('lit');
  G.event = null;
  const s = G.state, a = G.alien; if (!s) return;
  if (ev.safe) {
    $('#alien').classList.remove('away');
    a.beam = null; a.jump = 0; a.busy = false;
    s.counts.survived++; s.coins += 25; gainXp(10);
    toast(`🎉 ${jo(DISASTERS[ev.type].name,'을','를')} 무사히 피했어요! ✦25`, 'good');
    say(s.level < 5 ? '뀨~ (휴우)' : '휴, 무사히 피했다! 고마워!', 2600);
    logDiary(`${jo(DISASTERS[ev.type].name,'이','가')} 왔지만 ${ev.hide === 'dome' ? '돔 집' : 'UFO'}에 숨어서 무사했다.`);
  } else {
    logDiary(`${DISASTERS[ev.type].name} 때문에 혼났다… 다음엔 꼭 숨을 거야.`);
  }
  renderAll(); saveGame();
}

/* =========================================================
   10. 업적 & 칭호
   ========================================================= */
const MAIN8 = ['moon', 'mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune'];
const codexPct = s => ALL_ITEMS.filter(i => s.codex[i.id]).length / ALL_ITEMS.length * 100;
const mastered = s => Object.values(s.study).filter(x => x.mastered).length;
const ACHS = [
  { id: 'pet100',    icon: '🤲', name: '쓰다듬기 100번',     title: '다정한 손길',   goal: 100, val: s => s.counts.pets, reward: 50 },
  { id: 'fed50',     icon: '🍽️', name: '밥 주기 50번',       title: '우주 요리사',   goal: 50,  val: s => s.counts.fed, reward: 50 },
  { id: 'throw30',   icon: '🤾', name: '던지기 30번',        title: '중력 실험가',   goal: 30,  val: s => s.counts.throws, reward: 40 },
  { id: 'trip1',     icon: '🛸', name: '첫 UFO 여행',        title: '초보 우주인',   goal: 1,   val: s => s.counts.travels, reward: 30 },
  { id: 'all8',      icon: '🪐', name: '태양계 일주',        title: '은하 여행자',   goal: 8,   val: s => MAIN8.filter(k => s.visited[k]).length, reward: 150 },
  { id: 'hidden1',   icon: '🌌', name: '미지의 장소 도착',   title: '우주 개척자',   goal: 1,   val: s => ['asteroid', 'blackhole', 'andromeda'].filter(k => s.visited[k]).length, reward: 100 },
  { id: 'codex50',   icon: '📖', name: '도감 50% 수집',      title: '수집가',        goal: 50,  val: s => Math.floor(codexPct(s)), reward: 80 },
  { id: 'codex100',  icon: '📚', name: '도감 완성',          title: '우주 박물관장', goal: 100, val: s => Math.floor(codexPct(s)), reward: 300 },
  { id: 'lv10',      icon: '🌱', name: 'Lv.10 달성',         title: '든든한 보호자', goal: 10,  val: s => s.level, reward: 60 },
  { id: 'lv20',      icon: '👑', name: 'Lv.20 은하 수호자',  title: '전설의 사육사', goal: 20,  val: s => s.level, reward: 200 },
  { id: 'evo',       icon: '🧬', name: '첫 진화',            title: '진화 연구가',   goal: 1,   val: s => (s.evo || s.hall.length ? 1 : 0), reward: 60 },
  { id: 'gen2',      icon: '🥚', name: '2세대 탄생',         title: '우주 가문',     goal: 2,   val: s => s.generation, reward: 150 },
  { id: 'base4',     icon: '🏗️', name: '기지 완공',          title: '우주 건축가',   goal: 4,   val: s => Object.keys(s.buildings).length, reward: 120 },
  { id: 'harvest10', icon: '🧺', name: '수확 10번',          title: '우주 농부',     goal: 10,  val: s => s.counts.harvests, reward: 80 },
  { id: 'trick10',   icon: '🎓', name: '훈련 마스터 (★5)',   title: '조련의 달인',   goal: 10,  val: s => Math.max(...Object.values(s.tricks).map(t => t.lv)), reward: 100 },
  { id: 'survive3',  icon: '🛡️', name: '재난 3번 무사 대피', title: '위기 탈출 전문가', goal: 3, val: s => s.counts.survived, reward: 90 },
  { id: 'merchant3', icon: '🛍️', name: '상인과 거래 3번',    title: '거래의 달인',   goal: 3,   val: s => s.counts.merchantBuys, reward: 60 },
  { id: 'explore30', icon: '🔭', name: '탐사 30번',          title: '탐험 대장',     goal: 30,  val: s => s.counts.explores, reward: 80 },
  { id: 'study1',    icon: '🎓', name: '첫 행성 박사',       title: '꼬마 과학자',   goal: 1,   val: s => mastered(s), reward: 50 },
  { id: 'studyAll',  icon: '🔬', name: '모든 장소 박사',     title: '우주 박사',     goal: Object.keys(PLANET_FACTS).length, val: s => mastered(s), reward: 300 },
];
function checkAchievements() {
  const s = G.state;
  ACHS.forEach(a => {
    if (s.achievements[a.id] || a.val(s) < a.goal) return;
    s.achievements[a.id] = Date.now();
    s.coins += a.reward;
    toast(`🏆 업적 달성: ${a.name}! ✦${a.reward} · 칭호 '${a.title}'`, 'good');
    logDiary(`업적 「${a.name}」 달성! 칭호 「${a.title}」도 받았다.`);
    if (activeTab === 'ach') renderAch();
  });
}
function renderAch() {
  const s = G.state, el = $('#panel-ach'); if (!el) return;
  const got = ACHS.filter(a => s.achievements[a.id]).length;
  el.innerHTML = `
    <div class="codex-head">
      <div class="ring" style="--p:${got / ACHS.length * 100}"><span>${got}/${ACHS.length}</span></div>
      <div><div class="p-title" style="margin:0">업적 & 칭호</div>
        <div class="muted">업적을 달성하면 칭호를 받아요. 칭호를 달면 이름 옆에 표시돼요.<br>현재 칭호: <b>${s.title ? esc(ACHS.find(a => a.id === s.title)?.title || '') : '없음'}</b></div></div>
    </div>
    <div class="ach-list">${ACHS.map(a => {
      const ok = !!s.achievements[a.id], v = Math.min(a.val(s), a.goal);
      return `<div class="ach ${ok ? 'ok' : ''}">
        <div class="ach-ic">${a.icon}</div>
        <div class="ach-body"><b>${a.name}</b><small>칭호 「${a.title}」 · 보상 ✦${a.reward}</small>
          ${ok ? '' : `<div class="xpbar"><i style="width:${v / a.goal * 100}%"></i></div><small>${v} / ${a.goal}</small>`}</div>
        ${ok ? (s.title === a.id ? '<button class="btn-use" data-untitle>장착 중 ✓</button>' : `<button class="btn-use" data-title="${a.id}">칭호 달기</button>`) : ''}
      </div>`;
    }).join('')}</div>`;
  $$('#panel-ach [data-title]').forEach(b => b.onclick = () => { s.title = b.dataset.title; renderAch(); renderHud(); saveGame(); });
  $$('#panel-ach [data-untitle]').forEach(b => b.onclick = () => { s.title = null; renderAch(); renderHud(); saveGame(); });
}
const _renderHud = renderHud;
renderHud = function () {
  _renderHud();
  const s = G.state; if (!s) return;
  const t = s.title && ACHS.find(a => a.id === s.title);
  $('#hudName').innerHTML = esc(s.name) + (t ? ` <span class="title-chip">${t.icon} ${esc(t.title)}</span>` : '') + (s.generation > 1 ? ` <span class="gen-chip">${s.generation}세대</span>` : '');
};

/* =========================================================
   행성 학습 (여행 간 곳의 과학 사실 + 퀴즈)
   ========================================================= */
G.quiz = null;
function studyOf(k) { const s = G.state; return s.study[k] || (s.study[k] = { read: {}, best: 0, mastered: false }); }
function readFact(i) {
  const s = G.state, k = s.location, st = studyOf(k);
  if (st.read[i]) return;
  st.read[i] = true;
  gainXp(2);
  say(s.level < 5 ? pick(['뀨?! (신기)', '뀨우~ (끄덕끄덕)']) : pick(['우와, 몰랐어!', '신기하다!', '그래서 그랬구나!', '나중에 친구들한테 알려줘야지!']));
  if (Object.keys(st.read).length === PLANET_FACTS[k].facts.length) toast(`📚 ${PLANETS[k].name}의 사실을 모두 배웠어요! 퀴즈에 도전해 보세요`, 'good');
  renderStudy(); renderHud();
}
function startQuiz() {
  const k = G.state.location, Q = PLANET_FACTS[k].quiz;
  G.quiz = { k, i: 0, score: 0, answered: null, qs: Q.map(([q, opts]) => ({ q, ans: opts[0], opts: [...opts].sort(() => Math.random() - 0.5) })) };
  renderStudy();
}
function answer(opt) {
  const z = G.quiz; if (!z || z.answered) return;
  const q = z.qs[z.i];
  z.answered = opt;
  if (opt === q.ans) { z.score++; popFx('⭐', 2); say(G.state.level < 5 ? '뀨! (정답)' : pick(['정답! 역시!', '맞았다~!'])); }
  else say(G.state.level < 5 ? '뀨우… (아쉬워)' : '아깝다! 다음엔 맞힐 거야');
  renderStudy();
}
function nextQ() {
  const z = G.quiz; if (!z) return;
  if (z.i < z.qs.length - 1) { z.i++; z.answered = null; return renderStudy(); }
  // 퀴즈 끝
  const s = G.state, st = studyOf(z.k), name = PLANETS[z.k].name;
  const gain = Math.max(0, z.score - st.best);
  st.best = Math.max(st.best, z.score);
  if (gain) { s.coins += gain * 10; gainXp(gain * 5); }
  let msg = `${z.qs.length}문제 중 ${z.score}문제 정답!${gain ? ` 보상 ✦${gain * 10}` : ''}`;
  if (z.score === z.qs.length && !st.mastered) {
    st.mastered = Date.now(); s.coins += 50; confetti();
    msg += ` · 🎓 ${name} 박사 인증! ✦50`;
    logDiary(`${name}에 대해 공부해서 ${name} 박사가 됐다!`);
  }
  toast(msg, 'good');
  G.quiz = null;
  renderStudy(); renderAll(); saveGame();
}
function renderStudy() {
  const s = G.state, el = $('#panel-study'); if (!el) return;
  const k = s.location, P = PLANETS[k], F = PLANET_FACTS[k], st = studyOf(k);
  const readN = Object.keys(st.read).length;
  const z = G.quiz && G.quiz.k === k ? G.quiz : null;
  let quizHTML = '';
  if (z) {
    const q = z.qs[z.i];
    quizHTML = `<div class="quiz">
      <div class="quiz-h">퀴즈 ${z.i + 1} / ${z.qs.length}</div>
      <b class="quiz-q">${q.q}</b>
      ${q.opts.map(o => `<button class="quiz-opt ${z.answered ? (o === q.ans ? 'right' : o === z.answered ? 'wrong' : '') : ''}" data-ans="${esc(o)}" ${z.answered ? 'disabled' : ''}>${esc(o)}</button>`).join('')}
      ${z.answered ? `<p class="quiz-fb">${z.answered === q.ans ? '⭕ 정답이에요!' : `❌ 정답은 <b>${esc(q.ans)}</b>`}</p>
        <button class="btn primary block" id="quizNext">${z.i < z.qs.length - 1 ? '다음 문제' : '결과 보기'}</button>` : ''}
    </div>`;
  } else if (readN >= F.facts.length) {
    quizHTML = `<button class="btn primary block" id="quizStart">📝 ${P.name} 퀴즈 도전 ${st.best ? `(최고 ${st.best}/3)` : ''}</button>`;
  } else {
    quizHTML = `<div class="empty">사실 카드 ${F.facts.length}장을 모두 읽으면 퀴즈가 열려요 (${readN}/${F.facts.length})</div>`;
  }
  el.innerHTML = `
    <div class="study-head">
      <div class="planet-ball ${P.ring ? 'ring' : ''}" style="${planetBallStyle(P)}"></div>
      <div><div class="p-title" style="margin:0">📚 ${P.name} 학습 ${st.mastered ? '<span class="tag y">🎓 박사</span>' : ''}</div>
        <div class="muted">지금 와 있는 곳을 배워요 · 카드를 눌러 읽기 (+2 XP)</div></div>
    </div>
    <div class="facts">${F.facts.map((f, i) => `
      <button class="fact ${st.read[i] ? 'read' : ''}" data-fact="${i}">
        <span class="fact-n">${st.read[i] ? '✓' : i + 1}</span>
        <span class="fact-t">${st.read[i] ? f : '🔍 눌러서 알아보기'}</span>
      </button>`).join('')}</div>
    <div class="section" style="margin-top:14px">${quizHTML}</div>
    <div class="section">
      <h5>학습 현황 · 🎓 ${mastered(s)} / ${Object.keys(PLANET_FACTS).length}</h5>
      <div class="study-grid">${Object.keys(PLANET_FACTS).map(pk => {
        const sp = s.study[pk], p = PLANETS[pk];
        const status = sp?.mastered ? '🎓 박사' : !s.visited[pk] ? '🔒 미방문' : `${Object.keys(sp?.read || {}).length}/5 읽음`;
        return `<div class="sg ${pk === k ? 'cur' : ''} ${s.visited[pk] ? '' : 'locked'}"><div class="planet-ball sm ${p.ring ? 'ring' : ''}" style="${planetBallStyle(p)}"></div><b>${p.name}</b><small>${status}</small></div>`;
      }).join('')}</div>
      <p class="muted" style="margin-top:8px">🛸 UFO를 타고 다른 곳에 가면 그곳을 배울 수 있어요.</p>
    </div>`;
  $$('#panel-study [data-fact]').forEach(b => b.onclick = () => readFact(+b.dataset.fact));
  $$('#panel-study [data-ans]').forEach(b => b.onclick = () => answer(b.dataset.ans));
  $('#quizStart') && ($('#quizStart').onclick = startQuiz);
  $('#quizNext') && ($('#quizNext').onclick = nextQ);
}

/* =========================================================
   app.js 함수에 연결
   ========================================================= */
const _levelUp = levelUp;
levelUp = function () {
  _levelUp();
  const s = G.state;
  logDiary(`레벨 ${s.level}이 되었다! 키가 ${sizeCm(s.level)}cm로 컸다.`);
  if (s.level >= 10 && !s.evo) {
    s.evo = decideEvo(s);
    applyEvoLook();
    logDiary(`나는 ${jo(EVOS[s.evo].name,'으로','로')} 진화했다!`);
    G.evoJust = Date.now();
  }
  if (s.evo && Date.now() - (G.evoJust || 0) < 1500) {            // 한 번에 여러 레벨이 올라도 진화 안내 유지
    const E = EVOS[s.evo];
    $('#modalCard [data-close]')?.insertAdjacentHTML('beforebegin',
      `<div class="evo-box"><div class="evo-ic">${E.icon}</div><div><b>진화! ${E.name}</b><small>${E.desc}</small></div></div>`);
  }
  if (s.level >= MAX_LV) $('#modalCard [data-close]')?.insertAdjacentHTML('beforebegin', '<p class="muted">🥚 이제 성장 탭에서 알을 낳을 수 있어요!</p>');
};

const _useItem = useItem;
useItem = function (id, fromEl) {
  const s = G.state, it = ITEM_MAP[id];
  if (it && it.cat === 'seed') { openTab('base'); return toast(s.buildings.garden ? '🌱 기지 탭의 텃밭에 심어요' : '🌱 기지 탭에서 우주 텃밭을 먼저 지어요', 'bad'); }
  const before = s.inventory[id] || 0;
  _useItem(id, fromEl);
  if ((s.inventory[id] || 0) >= before) return;            // 사용되지 않음
  if (it.cat === 'food' && foodMul() > 1 && it.eff.full > 0) s.stats.full = clamp(s.stats.full + it.eff.full / appetite(s.level) * (foodMul() - 1), 0, 100);
  if (id === 'lucky_charm') { s.lucky++; toast('🍀 다음 탐사에서 희귀 유물을 꼭 찾아요!', 'good'); }
  if (!s.diary[todayKey()]?.some(e => e.m.includes(it.name))) logDiary(`오늘 ${jo(it.name,'을','를')} ${it.cat === 'food' ? '먹었다. 맛있었다!' : '썼다.'}`);
};

const _doToyPlay = doToyPlay;
doToyPlay = function (id) {
  _doToyPlay(id);
  const s = G.state, e = ITEM_MAP[id].eff;
  s.counts.toyPlays++;
  if (e.happy && playMul() > 1) s.stats.happy = clamp(s.stats.happy + e.happy * (playMul() - 1), 0, 100);
};

const _travelTo = travelTo;
travelTo = async function (dest) {
  const s = G.state;
  if (!isUnlocked(dest)) return toast(`🔒 ${PLANETS[dest].unlockText}이 필요해요`, 'bad');
  if (G.event) return toast('재난 중에는 여행할 수 없어요', 'bad');
  const before = s.location;
  await _travelTo(dest);
  if (G.state && G.state.location === dest && before !== dest) {
    const g = gravG(dest);
    s.counts.travels++;
    logDiary(`UFO를 타고 ${PLANETS[dest].name}에 갔다. ${g < 0.5 ? '몸이 둥실둥실 가벼웠다.' : g > 1.5 ? '몸이 엄청 무거웠다.' : '신기한 곳이었다.'}`);
    G.quiz = null;
    if (PLANET_FACTS[dest] && !studyOf(dest).mastered) setTimeout(() => toast(`📚 학습 탭에서 ${PLANETS[dest].name}에 대해 배워 볼까요?`), 2500);
    renderAll(); saveGame();
  }
};

const _renderGrowth = renderGrowth;
renderGrowth = function () {
  _renderGrowth();
  const s = G.state, el = $('#panel-growth'), sc = evoScores(s);
  const max = Math.max(1, ...Object.values(sc));
  const evoHTML = s.evo
    ? `<div class="evo-box"><div class="evo-ic">${EVOS[s.evo].icon}</div><div><b>${EVOS[s.evo].name}</b><small>${EVOS[s.evo].desc}</small></div></div>`
    : `<div class="section"><h5>🧬 진화 성향 (Lv.10에 진화)</h5>${Object.entries(EVOS).map(([k, E]) => `
        <div class="evo-row"><span>${E.icon} ${E.name}</span><div class="xpbar"><i style="width:${sc[k] / max * 100}%"></i></div></div>`).join('')}
        <p class="muted" style="margin-top:6px">많이 놀아주면 장난꾸러기형, 탐사·여행을 많이 하면 탐험가형, 잘 먹이면 통통형이 돼요.</p></div>`;
  const eggHTML = s.level >= MAX_LV
    ? `<button class="btn primary block" id="eggBtn" style="margin-bottom:14px">🥚 알 낳기 (다음 세대 키우기)</button>` : '';
  const hallHTML = s.hall.length ? `<div class="section"><h5>🏛️ 명예의 전당</h5><div class="hall">${s.hall.map(h => `
      <div class="hall-card"><img src="${G.image}" alt=""><div><b>${esc(h.name)}</b><small>${h.gen}세대 · ${h.evo ? EVOS[h.evo].icon + ' ' + EVOS[h.evo].name : ''} · ${PLANETS[h.planet]?.name || ''}</small>
        <small>${new Date(h.born).toLocaleDateString('ko-KR')} ~ ${new Date(h.retired).toLocaleDateString('ko-KR')}</small></div></div>`).join('')}</div></div>` : '';
  el.querySelector('.p-sub').insertAdjacentHTML('afterend',
    `${eggHTML}${evoHTML}<div class="kv" style="margin-bottom:12px"><div><small>세대</small><b>${s.generation}세대</b></div><div><small>부모의 축복</small><b>XP ×${xpBlessing().toFixed(1)}</b></div></div>${hallHTML}`);
  $('#eggBtn') && ($('#eggBtn').onclick = openEggModal);
};

const _renderInfo = renderInfo;
renderInfo = function () {
  _renderInfo();
  const s = G.state, tags = $('#panel-info .portrait > div:last-child');
  if (!tags) return;
  if (s.evo) tags.insertAdjacentHTML('beforeend', `<span class="tag v">${EVOS[s.evo].icon} ${EVOS[s.evo].name}</span>`);
  if (s.generation > 1) tags.insertAdjacentHTML('beforeend', `<span class="tag">${s.generation}세대</span>`);
};

const _renderAll = renderAll;
renderAll = function () {
  _renderAll();
  if (!G.state) return;
  renderBase(); renderDiary(); renderAch(); renderStudy(); renderTrainBar();
};

let extraTick = 0;
const _tick = tick;
tick = function () {
  _tick();
  const s = G.state; if (!s) return;
  extraTick++;
  if (extraTick % 3 === 0) checkAchievements();
  if (extraTick % 2 === 0) { updatePlots(); if (activeTab === 'base') renderBase(); }
  if (G.merchant && Date.now() > G.merchant.until) merchantLeave();
  if (!G.event && !G.merchant && !G.traveling && !G.alien?.busy && !G.alien?.held && extraTick > 90 && extraTick % 30 === 0) {
    const r = Math.random(), mc = s.buildings.antenna ? 0.22 : 0.11;
    if (r < mc) merchantArrive();
    else if (r < mc + 0.09) startDisaster();
  }
};

const _startGame = startGame;
startGame = function (state, image, isNew) {
  extraTick = 0; G.merchant = null; G.quiz = null;
  if (G.event) { clearInterval(G.event.timer); G.event = null; }
  $('#visitor')?.classList.remove('show'); $('#alert') && ($('#alert').className = 'alert'); $('#scene').classList.remove('solar');
  _startGame(state, image, isNew);
  const s = G.state, k = todayKey();
  if (!s.diary[k]) logDiary(isNew ? `${PLANETS[s.planet].name}에서 태어났다! 오늘부터 ${jo(session.id,'과','와')} 함께 살아.` : `오늘도 ${jo(session.id,'과','와')} 만났다.`);
};

/* UI 연결 */
$('#visitor').addEventListener('click', openMerchant);
$('#actTrain').onclick = () => { $('#trainBar').classList.toggle('show'); renderTrainBar(); };
