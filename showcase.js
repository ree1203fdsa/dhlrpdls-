/* =========================================================
   학예회 발표 도구 + 사진 찍기
   - 단축키 안내 카드 (학예외 계정 전용)
   - 소개 화면 / 마무리 화면 (문구 고치기)
   - 관객 참여 큰 퀴즈
   - 사진 찍기: 지금 외계인을 엽서 이미지로 저장 (모든 계정)
   ========================================================= */

/* ---------------- 단축키 안내 카드 ---------------- */
const KEY_GUIDE = [
  ['1', '🛍️', '상인 부르기'], ['2', '🌗', '시간 바꾸기'], ['3', '☄️', '유성우'], ['4', '🌞', '태양 폭풍'],
  ['5', '📈', '레벨 1·10·20'], ['6', '🧬', '진화 바꾸기'], ['7', '🛸', '다음 행성'], ['8', '🏗️', '기지+수확'],
  ['9', '🥚', '알 낳기'], ['0', '✦', '코인·상태 채우기'], ['M', '❓', '관객 퀴즈·다음 문제'],
];
function renderPresenterCard() {
  const card = $('#presenterCard');
  if (!isPresenter() || !G.state) { card.classList.remove('show'); return; }
  const folded = localStorage.getItem('ag_pc_fold') === '1';
  card.className = 'presenter-card glass show' + (folded ? ' folded' : '');
  card.innerHTML = `
    <div class="pc-head">
      <b>🎤 발표 도구</b>
      <button class="pc-fold" id="pcFold" title="${folded ? '펼치기' : '접기'}">${folded ? '▲' : '▼'}</button>
    </div>
    <div class="pc-body">
      <div class="pc-keys">${KEY_GUIDE.map(([k, ic, t]) => `<button class="pc-key" data-key="${k}"><kbd>${k}</kbd><span>${ic}</span>${t}</button>`).join('')}</div>
      <div class="pc-btns">
        <button class="pc-btn" id="pcIntro">🎬 소개 화면</button>
        <button class="pc-btn" id="pcOutro">🙌 마무리 화면</button>
        <button class="pc-btn" id="pcQuiz">❓ 관객 퀴즈</button>
        <button class="pc-btn" id="pcPhoto">📸 사진 찍기</button>
      </div>
    </div>`;
  $('#pcFold').onclick = () => { localStorage.setItem('ag_pc_fold', folded ? '0' : '1'); renderPresenterCard(); };
  $$('#presenterCard [data-key]').forEach(b => b.onclick = () => b.dataset.key === 'M' ? openBigQuiz() : PRESENTER_KEYS[b.dataset.key]());   // 키 대신 눌러도 됨
  $('#pcIntro').onclick = () => openStage('intro');
  $('#pcOutro').onclick = () => openStage('outro');
  $('#pcQuiz').onclick = openBigQuiz;
  $('#pcPhoto').onclick = takePhoto;
}

/* ---------------- 소개 / 마무리 화면 ---------------- */
const STAGE_DEFAULT = {
  title: '외계인 키우기',
  maker: '',
  line: '나만의 외계인을 그리고, 행성을 여행하며 함께 자라는 게임',
  why: '우주와 행성을 게임으로 재미있게 배울 수 있으면 좋겠다고 생각해서 만들었어요.',
  thanks: '들어주셔서 감사합니다!',
};
const stageText = () => Object.assign({}, STAGE_DEFAULT, JSON.parse(localStorage.getItem('ag_stage') || '{}'));

function openStage(kind) {
  const t = stageText(), s = G.state, el = $('#stageScreen');
  const visited = Object.keys(s.visited || {}).length, codex = Object.keys(s.codex || {}).length;
  const facts = ['🧑‍🚀 그리기로 만드는 나만의 외계인', '🛸 11곳을 여행하며 바뀌는 중력과 날씨', '📚 행성마다 진짜 과학 사실과 퀴즈', '🧬 키운 방식에 따라 달라지는 진화'];
  el.innerHTML = kind === 'intro' ? `
    <div class="stage-inner">
      <img class="stage-alien" src="${G.image}" alt="">
      <p class="stage-eyebrow">학예회 발표</p>
      <h1 class="stage-title">${esc(t.title)}</h1>
      <p class="stage-line">${esc(t.line)}</p>
      ${t.maker ? `<p class="stage-maker">만든 사람 · <b>${esc(t.maker)}</b></p>` : ''}
      <div class="stage-why">💡 ${esc(t.why)}</div>
      <div class="stage-feats">${facts.map(f => `<span>${f}</span>`).join('')}</div>
      <div class="stage-actions"><button class="btn primary" data-stage-close>▶ 게임 보여주기</button><button class="btn ghost" id="stageEdit">✏️ 문구 고치기</button></div>
    </div>` : `
    <div class="stage-inner">
      <img class="stage-alien wave" src="${G.image}" alt="">
      <h1 class="stage-title">${esc(t.thanks)}</h1>
      ${t.maker ? `<p class="stage-maker">${esc(t.maker)}</p>` : ''}
      <div class="stage-stats">
        <div><b>Lv.${s.level}</b><small>${esc(s.name)}</small></div>
        <div><b>${visited}/11</b><small>여행한 곳</small></div>
        <div><b>${codex}</b><small>도감 수집</small></div>
        <div><b>${Object.keys(s.achievements || {}).length}</b><small>업적</small></div>
      </div>
      <p class="stage-line">질문 있으신가요? 🙋</p>
      <div class="stage-actions"><button class="btn primary" data-stage-close>게임으로 돌아가기</button><button class="btn ghost" id="stageEdit">✏️ 문구 고치기</button></div>
    </div>`;
  el.className = 'stage-screen show ' + kind;
  el.querySelector('[data-stage-close]').onclick = closeStage;
  $('#stageEdit').onclick = () => editStage(kind);
  if (kind === 'outro') { confetti(); sfx.level(); } else sfx.chirp();
}
function closeStage() { $('#stageScreen').className = 'stage-screen'; }
function editStage(kind) {
  const t = stageText();
  const f = (k, label, ph, area) => `<label class="field"><span>${label}</span>${area
    ? `<textarea id="st_${k}" rows="2" placeholder="${ph}">${esc(t[k])}</textarea>`
    : `<input id="st_${k}" value="${esc(t[k])}" placeholder="${ph}" maxlength="60" />`}</label>`;
  openModal(`<h3>✏️ 발표 화면 문구</h3>
    <div class="stage-form">
      ${f('title', '제목', '외계인 키우기')}
      ${f('maker', '만든 사람', '예: 3학년 2반 홍길동')}
      ${f('line', '한 줄 소개', '어떤 게임인지 한 줄로')}
      ${f('why', '만든 이유', '왜 만들었는지', true)}
      ${f('thanks', '마무리 인사', '들어주셔서 감사합니다!')}
    </div>
    <p class="muted" style="font-size:12px;margin:6px 0 12px">이 컴퓨터에만 저장돼요.</p>
    <button class="btn primary block" id="stSave">저장</button>
    <button class="btn ghost block" data-close style="margin-top:8px">취소</button>`);
  $('#stSave').onclick = () => {
    const o = {}; Object.keys(STAGE_DEFAULT).forEach(k => { o[k] = $('#st_' + k).value.trim() || STAGE_DEFAULT[k]; });
    if (!$('#st_maker').value.trim()) o.maker = '';
    localStorage.setItem('ag_stage', JSON.stringify(o));
    closeModal(); openStage(kind); toast('문구를 저장했어요', 'good');
  };
}

/* ---------------- 관객 참여 큰 퀴즈 ---------------- */
const BQ = { pool: [], i: 0 };
function openBigQuiz() {
  const here = G.state.location;
  const mk = k => (PLANET_FACTS[k]?.quiz || []).map(([q, opts]) => ({ planet: k, q, ans: opts[0], opts: [...opts].sort(() => Math.random() - 0.5) }));
  const others = Object.keys(PLANET_FACTS).filter(k => k !== here).sort(() => Math.random() - 0.5).flatMap(mk);
  BQ.pool = [...mk(here).sort(() => Math.random() - 0.5), ...others]; BQ.i = 0;
  showBigQ();
}
function showBigQ() {
  const z = BQ.pool[BQ.i], el = $('#stageScreen'), tag = z.tag || PLANETS[z.planet]?.name || '';
  el.innerHTML = `
    <div class="stage-inner bq">
      <p class="stage-eyebrow">관객 퀴즈 ${BQ.i + 1} · ${tag}</p>
      <h2 class="bq-q">${esc(z.q)}</h2>
      <div class="bq-opts">${z.opts.map((o, i) => `<div class="bq-opt" data-o="${esc(o)}"><b>${'ABC'[i]}</b>${esc(o)}</div>`).join('')}</div>
      <p class="bq-hint">정답이라고 생각하는 쪽에 손을 들어 주세요! 🙋</p>
      <div class="stage-actions">
        <button class="btn primary" id="bqReveal">정답 보기</button>
        <button class="btn ghost" id="bqNext">다음 문제 ▶</button>
        <button class="btn ghost" data-stage-close>닫기</button>
      </div>
    </div>`;
  el.className = 'stage-screen show quiz';
  el.querySelector('[data-stage-close]').onclick = closeStage;
  $('#bqReveal').onclick = () => {
    $$('#stageScreen .bq-opt').forEach(o => o.classList.add(o.dataset.o === z.ans ? 'right' : 'dim'));
    $('#bqReveal').disabled = true;
    confetti(); sfx.level();
    say(G.state.level < 5 ? '뀨! 뀨! (정답!)' : `정답은 "${z.ans}"!`, 3000);
  };
  $('#bqNext').onclick = () => { BQ.i = (BQ.i + 1) % BQ.pool.length; showBigQ(); };
}

/* ---------------- 사진 찍기 (엽서) ---------------- */
const loadImg = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
async function takePhoto() {
  const s = G.state; if (!s) return;
  const W = 1200, H = 800, M = 28;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d'), p = PLANETS[s.location], ph = dayPhase();

  // 셔터 효과
  const fl = $('#shutter'); fl.classList.remove('on'); void fl.offsetWidth; fl.classList.add('on');
  tone({ f: 2400, f2: 900, d: 0.06, type: 'square', v: 0.03 }); tone({ f: 1200, f2: 500, d: 0.08, type: 'square', v: 0.02, delay: 0.07 });

  // 폴라로이드 테두리
  c.fillStyle = '#f8f7ff'; c.fillRect(0, 0, W, H);
  const iw = W - M * 2, ih = H - M - 140;
  c.save(); c.beginPath(); c.roundRect ? c.roundRect(M, M, iw, ih, 18) : c.rect(M, M, iw, ih); c.clip();

  // 우주 배경
  const sky = c.createLinearGradient(0, M, 0, M + ih);
  sky.addColorStop(0, '#05061a'); sky.addColorStop(1, ph.k === 'dusk' ? '#3b1d3f' : ph.k === 'dawn' ? '#2a2347' : '#0d1033');
  c.fillStyle = sky; c.fillRect(M, M, iw, ih);
  for (let i = 0; i < 220; i++) { c.fillStyle = `rgba(255,255,255,${Math.random() * 0.8 + 0.1})`; c.beginPath(); c.arc(M + Math.random() * iw, M + Math.random() * ih * 0.75, Math.random() * 1.6 + 0.2, 0, 6.28); c.fill(); }
  const neb = c.createRadialGradient(M + iw * 0.25, M + ih * 0.25, 0, M + iw * 0.25, M + ih * 0.25, 380);
  neb.addColorStop(0, 'rgba(139,92,246,.28)'); neb.addColorStop(1, 'rgba(139,92,246,0)'); c.fillStyle = neb; c.fillRect(M, M, iw, ih);

  // 행성 지면 (큰 원의 윗부분)
  const R = iw * 0.95, pcx = M + iw / 2, pcy = M + ih * 0.66 + R;
  c.save(); c.shadowColor = p.glow; c.shadowBlur = 60;
  c.beginPath(); c.arc(pcx, pcy, R, 0, 6.28);
  if (p.texture) {
    c.fillStyle = '#888'; c.fill(); c.shadowBlur = 0; c.clip();
    try { const tex = await loadImg(p.texture), d = p.disc; c.drawImage(tex, d.cx - d.d / 2, d.cy - d.d / 2, d.d, d.d, pcx - R, pcy - R, R * 2, R * 2); } catch (e) {}
  } else {
    const g = c.createRadialGradient(pcx - R * 0.3, pcy - R * 0.9, R * 0.1, pcx, pcy, R);
    g.addColorStop(0, p.c1); g.addColorStop(1, p.c2); c.fillStyle = g; c.fill(); c.shadowBlur = 0; c.clip();
    if (p.bands) p.bands.forEach((col, i) => { c.fillStyle = col; c.globalAlpha = .45; c.fillRect(pcx - R, pcy - R + i * 26, R * 2, 13); c.globalAlpha = 1; });
  }
  const shade = c.createLinearGradient(0, pcy - R, 0, pcy - R + 260);
  shade.addColorStop(0, 'rgba(255,255,255,.12)'); shade.addColorStop(1, 'rgba(0,0,0,.35)');
  c.fillStyle = shade; c.fillRect(pcx - R, pcy - R, R * 2, 300);
  c.restore();
  if (ph.k === 'night') { c.fillStyle = 'rgba(2,6,30,.32)'; c.fillRect(M, M, iw, ih); }

  // 외계인
  try {
    const al = await loadImg(G.image);
    const h = 150 + s.level * 9, w = al.naturalWidth * h / al.naturalHeight;
    const gx = pcx, gy = pcy - R + 14;
    c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(gx, gy, w * 0.38, 12, 0, 0, 6.28); c.fill();
    c.drawImage(al, gx - w / 2, gy - h, w, h);
    if (s.evo && EVOS[s.evo]) { c.font = '44px serif'; c.fillText(EVOS[s.evo].icon, gx + w * 0.22, gy - h * 0.72); }
  } catch (e) {}
  c.restore();

  // 아래 글씨
  const st = stageOf(s.level);
  c.fillStyle = '#1e1b4b'; c.font = '800 40px Pretendard, sans-serif'; c.textBaseline = 'alphabetic';
  c.fillText(`${s.name}`, M + 8, H - 84);
  c.fillStyle = '#5b5f86'; c.font = '600 22px Pretendard, sans-serif';
  c.fillText(`Lv.${s.level} ${st.icon} ${st.name}${s.evo ? ' · ' + EVOS[s.evo].name : ''}  ·  ${p.name} (중력 ${p.gravity})  ·  ${ph.icon} ${ph.name}`, M + 8, H - 46);
  c.textAlign = 'right'; c.fillStyle = '#8b8fb5'; c.font = '600 20px Pretendard, sans-serif';
  c.fillText(new Date().toLocaleDateString('ko-KR'), W - M - 8, H - 84);
  c.fillStyle = '#7c3aed'; c.font = '800 22px Pretendard, sans-serif';
  c.fillText('👽 외계인 키우기', W - M - 8, H - 46);

  const url = cv.toDataURL('image/png');
  const fname = `외계인_${s.name}_${new Date().toISOString().slice(0, 10)}.png`;
  openModal(`<h3>📸 찰칵!</h3>
    <img class="photo-preview" src="${url}" alt="${esc(s.name)} 사진">
    <a class="btn primary block" href="${url}" download="${esc(fname)}" style="margin-top:12px">💾 사진 저장하기</a>
    <button class="btn ghost block" data-close style="margin-top:8px">닫기</button>`);
  $('#modalCard').classList.add('wide');
  say(s.level < 5 ? '뀨! (브이)' : pick(['김치~! ✌️', '잘 나왔어?', '내 사진 예쁘게 찍어줘!']), 2400);
  if (typeof logDiary === 'function') logDiary(`${p.name}에서 사진을 찍었다. 잘 나왔으면 좋겠다!`);
}
$('#photoBtn').onclick = takePhoto;

/* ---------------- 연결 ---------------- */
const _startGame5 = startGame;
startGame = function (...args) { _startGame5(...args); closeStage(); renderPresenterCard(); };
const _stopGame5 = stopGame;
stopGame = function () { _stopGame5(); closeStage(); $('#presenterCard')?.classList.remove('show'); };
document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('#stageScreen').classList.contains('show')) closeStage(); });
