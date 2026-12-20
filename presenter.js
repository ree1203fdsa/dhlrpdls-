/* =========================================================
   발표(학예회)용 숫자 단축키 1 ~ 0
   1 상인 · 2 시간 · 3 유성우 · 4 태양 폭풍 · 5 레벨 · 6 진화
   7 다음 행성 · 8 기지+수확 · 9 알 낳기 · 0 코인·상태 채우기
   ========================================================= */

/* 2번: 시간을 강제로 바꿀 수 있게 dayPhase를 감쌈 */
const PHASES = {
  day:   { k: 'day',   name: '낮',   icon: '☀️' },
  dusk:  { k: 'dusk',  name: '저녁', icon: '🌇' },
  night: { k: 'night', name: '밤',   icon: '🌙' },
  dawn:  { k: 'dawn',  name: '새벽', icon: '🌅' },
};
/* 발표 단축키를 쓸 수 있는 계정 */
const PRESENTER_ACCOUNTS = ['학예외'];
const isPresenter = () => PRESENTER_ACCOUNTS.includes(session.id);

const PHASE_ORDER = ['day', 'dusk', 'night', 'dawn'];
G.forcedPhase = null;
const _dayPhase = dayPhase;
dayPhase = function (h) {
  if (h === undefined && G.forcedPhase) return PHASES[G.forcedPhase];
  return _dayPhase(h);
};

function presenterNote(icon, text) { toast(`${icon} ${text}`, 'good'); }
function presenterReady() {
  if (!G.state) return false;
  if (G.traveling) { toast('UFO가 이동 중이에요. 잠시만요!', 'bad'); return false; }
  return true;
}

const PRESENTER_KEYS = {
  /* 1 · 떠돌이 상인 */
  '1'() {
    if (!presenterReady()) return;
    if (G.merchant) return toast('상인이 이미 와 있어요. UFO를 눌러 보세요!');
    merchantArrive();
  },

  /* 2 · 시간 바꾸기 (낮 → 저녁 → 밤 → 새벽) */
  '2'() {
    const cur = dayPhase().k;
    const next = PHASE_ORDER[(PHASE_ORDER.indexOf(cur) + 1) % PHASE_ORDER.length];
    G.forcedPhase = next;
    updateDaylight();
    const p = PHASES[next];
    presenterNote(p.icon, `${p.name}으로 바꿨어요`);
    if (next === 'night') say(G.state.level < 5 ? '뀨~ (별 구경)' : '와, 별이 엄청 많아!');
    else if (next === 'dawn') say(G.state.level < 5 ? '뀨아암~' : '하아암~ 벌써 아침이야?');
  },

  /* 3 · 유성우, 4 · 태양 폭풍 */
  '3'() { if (!presenterReady()) return; if (G.event) return toast('이미 재난이 진행 중이에요', 'bad'); startDisaster('meteor'); },
  '4'() { if (!presenterReady()) return; if (G.event) return toast('이미 재난이 진행 중이에요', 'bad'); startDisaster('solar'); },

  /* 5 · 레벨 바꾸기 (1 → 10 → 20 → 1) */
  '5'() {
    const s = G.state, steps = [1, 10, 20];
    const next = steps.find(l => l > s.level) || 1;
    s.level = next; s.xp = 0;
    if (next >= 10 && !s.evo) s.evo = G.savedEvo || decideEvo(s);
    if (next < 10 && s.evo) { G.savedEvo = s.evo; s.evo = null; }
    applyAlienLevel(); renderAll();
    sfx.level(); confetti();
    presenterNote('📈', `Lv.${next} · ${stageOf(next).name} (키 ${sizeCm(next)}cm)`);
    say(next === 1 ? '뀨?' : next === 10 ? '나 이만큼 컸어!' : '은하 최강 외계인 등장!', 2600);
  },

  /* 6 · 진화 바꾸기 (장난꾸러기 → 탐험가 → 통통) */
  '6'() {
    const s = G.state, order = Object.keys(EVOS);
    if (s.level < 10) { s.level = 10; s.xp = 0; }
    s.evo = order[(order.indexOf(s.evo) + 1) % order.length];
    G.savedEvo = s.evo;
    applyAlienLevel(); renderAll();
    const E = EVOS[s.evo];
    confetti(); sfx.level();
    presenterNote(E.icon, `${E.name} — ${E.desc}`);
    say(pick(E.lines), 3000);
  },

  /* 7 · 다음 행성으로 UFO 여행 (비용은 발표용으로 대신 내줌) */
  async '7'() {
    if (!presenterReady()) return;
    const s = G.state;
    if (G.event) return toast('재난이 끝난 뒤 여행할 수 있어요', 'bad');
    if (G.alien.busy || G.alien.held) return toast('지금은 출발할 수 없어요', 'bad');
    const list = Object.keys(PLANETS).filter(k => isUnlocked(k));
    const dest = list[(list.indexOf(s.location) + 1) % list.length];
    if (dest !== s.planet) {
      s.coins += travelCost(dest);
      s.stats.energy = Math.max(s.stats.energy, TRAVEL_ENERGY + 20);
      G.coinShown = s.coins;                         // 대신 낸 여행비는 코인 애니메이션 없이
    }
    presenterNote('🛸', `${jo(PLANETS[dest].name, '으로', '로')} 출발! 중력 ${PLANETS[dest].gravity}`);
    await travelTo(dest);
  },

  /* 8 · 기지 다 짓기 + 텃밭 바로 수확 */
  '8'() {
    if (!presenterReady()) return;
    const s = G.state;
    let built = 0;
    Object.keys(BUILDINGS).forEach(id => { if (!s.buildings[id]) { s.buildings[id] = Date.now(); built++; } });
    const seeds = ['star_seed', 'meteor_seed', 'plasma_seed'];
    s.garden = [0, 1, 2].map(i => ({ seed: seeds[i], at: Date.now() - ITEM_MAP[seeds[i]].grow * 60000 }));
    if (hereIsHome()) placeBase();
    updatePlots(); renderAll();
    confetti();
    presenterNote('🏗️', built ? `기지 ${built}개 완공! 텃밭도 다 자랐어요` : '텃밭이 다 자랐어요');
    if (!hereIsHome()) toast(`기지는 고향 ${PLANETS[s.planet].name}에 있어요 (7번으로 돌아가요)`);
    else say(s.level < 5 ? '뀨우~! (반짝)' : '우리 기지 완성이다!');
    setTimeout(() => { if (G.state === s) [0, 1, 2].forEach((i, n) => setTimeout(() => harvest(i), n * 450)); }, 1500);
  },

  /* 9 · 알 낳기 장면 */
  '9'() {
    if (!presenterReady()) return;
    const s = G.state;
    if (s.level < MAX_LV) { s.level = MAX_LV; s.xp = 0; if (!s.evo) s.evo = G.savedEvo || decideEvo(s); applyAlienLevel(); renderAll(); }
    openEggModal();
    setTimeout(() => $('#babyName')?.focus(), 100);
  },

  /* 0 · 코인과 상태가 점점 차오름 */
  '0'() {
    if (G.filling) return;
    const s = G.state, start = { coins: s.coins, ...s.stats };
    const dur = 2600, t0 = performance.now();
    G.filling = true;
    presenterNote('✦', '코인과 상태를 채우는 중…');
    say(s.level < 5 ? '뀨뀨뀨~!' : '힘이 솟아난다~!', 2600);
    const step = () => {
      if (G.state !== s) { G.filling = false; return; }
      const k = Math.min((performance.now() - t0) / dur, 1), e = k * k * (3 - 2 * k);   // 천천히 시작해 천천히 끝남
      s.coins = Math.round(start.coins + 1000 * e);
      ['full', 'happy', 'energy', 'clean'].forEach(st => { s.stats[st] = start[st] + (100 - start[st]) * e; });
      G.coinShown = s.coins;                        // 숫자를 직접 한 칸씩 올림
      renderHud();
      $('#hudCoins').textContent = fmt(s.coins);
      if (k < 1) requestAnimationFrame(step);
      else { G.filling = false; G.prevStats = null; sfx.coin(); popFx('✨', 4); renderAll(); saveGame(); }
    };
    requestAnimationFrame(step);
  },
};

document.addEventListener('keydown', e => {
  if (e.ctrlKey || e.altKey || e.metaKey || e.repeat) return;
  const fn = PRESENTER_KEYS[e.key];
  if (!fn) return;
  const t = e.target;
  if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;   // 글자 입력 중에는 무시
  if (!$('#screen-game').classList.contains('active') || !G.state) return;
  if (!isPresenter()) return;                                    // 학예외 계정에서만 작동
  e.preventDefault();
  fn();
});

/* 게임을 새로 시작하면 강제 시간은 풀림 */
const _startGame4 = startGame;
startGame = function (...args) { G.forcedPhase = null; G.savedEvo = null; G.filling = false; _startGame4(...args); };

/* 학예외 계정은 소리 없음: 모든 효과음이 지나가는 tone()을 막음 */
const _tone = tone;
tone = function (opts) { if (isPresenter()) return; _tone(opts); };
const _soundBtnUpdate = soundBtnUpdate;
soundBtnUpdate = function () {
  _soundBtnUpdate();
  const b = $('#soundBtn'); if (!b) return;
  b.disabled = isPresenter();
  if (isPresenter()) { b.textContent = '🔇'; b.title = '이 계정은 소리가 꺼져 있어요'; }
};
const _startGame6 = startGame;
startGame = function (...args) { _startGame6(...args); soundBtnUpdate(); };
