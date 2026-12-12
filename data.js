/* ===== 게임 데이터 ===== */

const PLANETS = {
  moon:    { name:'달',    short:'지구의 위성',  c1:'#e6e7ee', c2:'#7d7f8c', glow:'rgba(200,210,255,.45)', gravity:'0.17G', temp:'-173 ~ 127°C', day:'29.5일', rocky:true,
             texture:'assets/moon.webp', disc:{ w:1000, h:950, cx:501, cy:482, d:827 },
             desc:'고요한 회색 먼지와 크레이터의 세계. 하늘에 푸른 지구가 떠 있어요.',
             sky:{ type:'earth', size:.11, x:.78, y:.2 } },
  mercury: { name:'수성',  short:'태양과 가장 가까움', c1:'#c9b49a', c2:'#5e5045', glow:'rgba(255,190,120,.4)', gravity:'0.38G', temp:'-180 ~ 430°C', day:'176일', rocky:true,
             desc:'거대한 태양이 하늘을 가득 채우는 뜨거운 바위 행성.',
             sky:{ type:'sun', size:.3, x:.82, y:.16 } },
  venus:   { name:'금성',  short:'황금빛 구름', c1:'#f7dc96', c2:'#b97a32', glow:'rgba(255,200,90,.5)', gravity:'0.9G', temp:'약 465°C', day:'243일', rocky:true, haze:'rgba(255,190,80,.16)',
             desc:'두꺼운 황금빛 구름에 둘러싸인 신비로운 행성.',
             sky:{ type:'sun', size:.16, x:.2, y:.2, dim:true } },
  mars:    { name:'화성',  short:'붉은 사막', c1:'#e8825a', c2:'#7c321b', glow:'rgba(255,120,80,.45)', gravity:'0.38G', temp:'-140 ~ 20°C', day:'24.6시간', rocky:true, haze:'rgba(230,110,70,.08)',
             desc:'붉은 모래폭풍과 거대한 협곡이 있는 사막 행성.',
             sky:{ type:'moonlet', size:.045, x:.72, y:.22, color:'#9c8a7a' } },
  jupiter: { name:'목성',  short:'거대 가스 행성', c1:'#ecd2a8', c2:'#9b6a3d', glow:'rgba(240,190,130,.4)', gravity:'2.5G', temp:'약 -110°C', day:'9.9시간', bands:['#e9cfa4','#c99a6a','#f1dcb8','#b9825a','#e4c294'],
             desc:'소용돌이치는 구름 띠 위에 떠 있는 부유섬에서 살아요.',
             sky:{ type:'moonlet', size:.06, x:.25, y:.2, color:'#e8d36a' } },
  saturn:  { name:'토성',  short:'아름다운 고리', c1:'#f2e0a8', c2:'#b0925a', glow:'rgba(240,220,150,.45)', gravity:'1.07G', temp:'약 -140°C', day:'10.7시간', ring:true, bands:['#f1dfaa','#d9bd82','#f5e7bf','#c9a86c'],
             desc:'하늘을 가로지르는 거대한 얼음 고리가 반짝이는 곳.',
             sky:{ type:'ring' } },
  uranus:  { name:'천왕성', short:'옆으로 누운 얼음별', c1:'#b6eef4', c2:'#4b97a8', glow:'rgba(120,230,240,.45)', gravity:'0.89G', temp:'약 -224°C', day:'17.2시간', bands:['#b2ebf2','#9fdfe8','#c5f3f7'],
             desc:'청록빛 얼음 바람이 부는, 옆으로 누워 도는 행성.',
             sky:{ type:'sun', size:.03, x:.8, y:.18, far:true } },
  neptune: { name:'해왕성', short:'푸른 폭풍', c1:'#6f98ff', c2:'#1a2f8a', glow:'rgba(90,130,255,.55)', gravity:'1.14G', temp:'약 -214°C', day:'16.1시간', bands:['#6f98ff','#4f77e6','#88aaff'],
             desc:'초음속 바람과 다이아몬드 비가 내리는 깊고 푸른 행성.',
             sky:{ type:'moonlet', size:.05, x:.24, y:.22, color:'#d9c9c0' } },
};

/* 상점 아이템: 사람용이 아닌 '외계인 전용' 물품 */
const CATEGORIES = { food:'외계 식량', toy:'놀이 장비', care:'관리 용품', special:'특수 물품', relic:'탐사 유물' };

const ITEMS = [
  // ---- 외계 식량 ----
  { id:'nebula_jelly',   cat:'food', icon:'🫧', name:'성운 젤리',        price:10,  eff:{full:18, happy:2, xp:3},  h:'rgba(236,72,153,.45)', desc:'성운 가스를 굳혀 만든 말랑한 젤리. 유생 외계인의 기본 식사.' },
  { id:'stardust_candy', cat:'food', icon:'✨', name:'별가루 사탕',      price:8,   eff:{full:8, happy:8, xp:2},   h:'rgba(250,204,21,.45)', desc:'갓 태어난 별에서 긁어모은 반짝 가루를 뭉쳤어요.' },
  { id:'meteor_crunch',  cat:'food', icon:'☄️', name:'운석 크런치',      price:18,  eff:{full:32, xp:5},          h:'rgba(249,115,22,.45)', desc:'철·니켈이 풍부한 운석을 바삭하게 부순 간식. 이가 튼튼해져요.' },
  { id:'comet_sorbet',   cat:'food', icon:'🧊', name:'혜성 꼬리 셔벗',   price:16,  eff:{full:20, clean:6, xp:4},  h:'rgba(103,232,249,.45)', desc:'혜성 꼬리의 얼음 먼지로 만든 시원한 셔벗.' },
  { id:'plasma_soup',    cat:'food', icon:'🔥', name:'플라즈마 수프',    price:26,  eff:{full:42, energy:8, xp:7},h:'rgba(239,68,68,.45)', desc:'태양 플레어로 끓인 뜨끈한 에너지 수프.' },
  { id:'solar_cotton',   cat:'food', icon:'🌬️', name:'태양풍 솜사탕',    price:22,  eff:{full:14, happy:14, xp:5},h:'rgba(253,224,71,.45)', desc:'태양풍에 실려 온 입자를 돌돌 감은 솜사탕.' },
  { id:'neutron_nectar', cat:'food', icon:'🧪', name:'중성자 꿀',        price:34,  eff:{full:55, xp:9},          h:'rgba(132,204,22,.45)', desc:'중성자별의 초고밀도 꿀. 한 방울로도 배가 든든!' },
  { id:'darkmatter_cookie',cat:'food',icon:'🌑', name:'암흑물질 쿠키',   price:48,  eff:{full:75, happy:6, xp:14},h:'rgba(99,102,241,.5)', desc:'보이지 않지만 확실히 배부른, 성체용 고급 식량.' },
  { id:'quasar_steak',   cat:'food', icon:'🌟', name:'퀘이사 스테이크',  price:80,  eff:{full:100, energy:15, xp:24},h:'rgba(250,204,21,.55)', desc:'은하 중심의 퀘이사 에너지를 숙성시킨 최고급 요리.' },

  // ---- 놀이 장비 ----
  { id:'gravity_ball',   cat:'toy', icon:'🔮', name:'무중력 공',         price:30,  eff:{happy:18, energy:-5, xp:6}, h:'rgba(168,85,247,.45)', desc:'던지면 천천히 둥둥 떠다니는 공. 더듬이로 튕겨요.' },
  { id:'blackhole_yoyo', cat:'toy', icon:'🌀', name:'블랙홀 요요',       price:55,  eff:{happy:30, energy:-8, xp:10},h:'rgba(79,70,229,.5)', desc:'미니 사건의 지평선이 들어있는 요요. 절대 놓치지 마세요!' },
  { id:'signal_radio',   cat:'toy', icon:'📡', name:'은하 신호 라디오',   price:70,  eff:{happy:36, xp:12},           h:'rgba(14,165,233,.45)', desc:'수십억 광년 밖 펄서의 박자를 들려주는 라디오.' },
  { id:'holo_friend',    cat:'toy', icon:'👾', name:'홀로그램 친구',      price:95,  eff:{happy:50, energy:-6, xp:16},h:'rgba(34,197,94,.45)', desc:'함께 춤추는 홀로그램 외계 친구. 외로움을 없애줘요.' },
  { id:'orbit_hoop',     cat:'toy', icon:'💫', name:'궤도 훌라후프',      price:42,  eff:{happy:22, energy:-10, full:-5, xp:12},h:'rgba(244,114,182,.45)', desc:'몸 주위를 위성처럼 도는 링. 좋은 운동이 돼요.' },

  // ---- 관리 용품 ----
  { id:'ion_shower',     cat:'care', icon:'💠', name:'이온 샤워 캡슐',    price:20,  eff:{clean:40, happy:3, xp:3},  h:'rgba(34,211,238,.45)', desc:'대전된 입자로 우주 먼지를 말끔히 씻어내요.' },
  { id:'antenna_polish', cat:'care', icon:'✴️', name:'더듬이 광택제',     price:24,  eff:{clean:18, happy:10, xp:4}, h:'rgba(251,146,60,.45)', desc:'더듬이를 반짝반짝 윤기 나게! 텔레파시 감도 UP.' },
  { id:'sleep_crystal',  cat:'care', icon:'💎', name:'수면 크리스탈',     price:45,  eff:{energy:45, xp:5},          h:'rgba(96,165,250,.5)', desc:'머리맡에 두면 우주 자장가가 흘러나오는 크리스탈.' },
  { id:'cosmic_vitamin', cat:'care', icon:'💊', name:'우주선 비타민',     price:38,  eff:{energy:25, full:8, happy:4, xp:6}, h:'rgba(250,204,21,.4)', desc:'은하 우주선(cosmic ray)을 압축한 영양 캡슐.' },
  { id:'slime_mask',     cat:'care', icon:'🟢', name:'점액 보습 팩',      price:32,  eff:{clean:28, happy:8, xp:5},  h:'rgba(74,222,128,.45)', desc:'외계 피부를 촉촉하게 지켜주는 행성 점액 팩.' },

  // ---- 특수 물품 ----
  { id:'growth_capsule', cat:'special', icon:'🧬', name:'성장 촉진 캡슐', price:160, eff:{xp:90},                  h:'rgba(168,85,247,.55)', desc:'외계 DNA를 활성화해 경험치를 크게 올려줘요.' },
  { id:'warp_battery',   cat:'special', icon:'🔋', name:'워프 배터리',    price:120, eff:{energy:100},             h:'rgba(34,211,238,.5)', desc:'에너지를 즉시 가득 채워주는 워프 엔진용 배터리.' },
  { id:'telepathy_amp',  cat:'special', icon:'🧠', name:'텔레파시 증폭기',price:140, eff:{happy:100, xp:20},       h:'rgba(236,72,153,.5)', desc:'외계인과 마음이 완벽히 통하게 해주는 장치.' },
];

/* 탐사로만 발견되는 유물 (planet:null = 모든 행성) */
const RELICS = [
  { id:'galaxy_map',   cat:'relic', icon:'🗺️', name:'은하 지도 조각',   rarity:1, reward:15, planet:null, desc:'고대 외계 문명이 남긴 은하 지도의 일부.' },
  { id:'alien_fossil', cat:'relic', icon:'🦴', name:'외계 화석',        rarity:1, reward:18, planet:null, desc:'수억 년 전 우주를 떠돌던 생명체의 흔적.' },
  { id:'shooting_feather',cat:'relic',icon:'🪶', name:'별똥별 깃털',    rarity:2, reward:30, planet:null, desc:'유성이 지나간 자리에 떨어진 빛나는 깃털.' },
  { id:'ancient_beacon',cat:'relic', icon:'🛰️', name:'고대 신호기',     rarity:2, reward:40, planet:null, desc:'아직도 희미하게 신호를 보내는 낡은 신호기.' },
  { id:'wormhole_key', cat:'relic', icon:'🗝️', name:'웜홀 열쇠',        rarity:3, reward:120, planet:null, desc:'어딘가의 웜홀을 여는 전설의 열쇠. 매우 희귀!' },
  { id:'moon_crystal', cat:'relic', icon:'🌙', name:'월석 결정',        rarity:2, reward:35, planet:'moon',    desc:'달의 크레이터 깊은 곳에서 자란 투명한 결정.' },
  { id:'sun_ember',    cat:'relic', icon:'🔆', name:'태양 불씨',        rarity:2, reward:35, planet:'mercury', desc:'수성 표면에 내려앉은 꺼지지 않는 태양의 불씨.' },
  { id:'acid_pearl',   cat:'relic', icon:'🟡', name:'황산 진주',        rarity:2, reward:35, planet:'venus',   desc:'금성 구름 속에서 만들어진 노란 진주.' },
  { id:'red_hourglass',cat:'relic', icon:'⏳', name:'붉은 모래시계',    rarity:2, reward:35, planet:'mars',    desc:'화성 모래폭풍이 담긴 신비한 모래시계.' },
  { id:'storm_bottle', cat:'relic', icon:'🌪️', name:'대적점 폭풍 병',   rarity:2, reward:35, planet:'jupiter', desc:'목성 대적점의 작은 소용돌이를 담은 병.' },
  { id:'ring_shard',   cat:'relic', icon:'💍', name:'고리 얼음 조각',   rarity:2, reward:35, planet:'saturn',  desc:'토성 고리에서 떨어져 나온 반짝이는 얼음.' },
  { id:'tilted_top',   cat:'relic', icon:'🪀', name:'누운 팽이',        rarity:2, reward:35, planet:'uranus',  desc:'천왕성처럼 옆으로 누운 채 영원히 도는 팽이.' },
  { id:'diamond_rain', cat:'relic', icon:'💎', name:'다이아몬드 빗방울', rarity:2, reward:35, planet:'neptune', desc:'해왕성 하늘에서 떨어진 다이아몬드 빗방울.' },
];


/* ===== 숨은 장소 (조건을 채우면 UFO로 갈 수 있음) ===== */
Object.assign(PLANETS, {
  asteroid:  { name:'소행성대', short:'화성과 목성 사이', c1:'#a8988a', c2:'#4a3f38', glow:'rgba(200,180,160,.35)', gravity:'0.03G', temp:'약 -100°C', day:'제각각', rocky:true, hidden:true,
               unlockText:'Lv.8 이상', unlock: s => s.level >= 8,
               desc:'떠다니는 바위들 사이의 작은 소행성. 중력이 거의 없어요!', sky:{ type:'asteroids' } },
  blackhole: { name:'블랙홀 근처', short:'사건의 지평선 바깥', c1:'#5b3f8a', c2:'#12081f', glow:'rgba(168,85,247,.55)', gravity:'3.2G', temp:'약 -270°C', day:'시간이 느려요', rocky:true, hidden:true,
               unlockText:'Lv.15 이상 또는 웜홀 열쇠 발견', unlock: s => s.level >= 15 || !!s.codex.wormhole_key,
               desc:'거대한 블랙홀이 보이는 위험한 행성. 중력이 엄청 강해요.', sky:{ type:'blackhole' } },
  andromeda: { name:'안드로메다', short:'이웃 은하', c1:'#8ef0dc', c2:'#1b4c57', glow:'rgba(110,240,220,.45)', gravity:'0.7G', temp:'약 10°C', day:'31시간', hidden:true,
               unlockText:'태양계 8곳 모두 방문 또는 Lv.20', unlock: s => s.level >= 20 || ['moon','mercury','venus','mars','jupiter','saturn','uranus','neptune'].every(k => s.visited && s.visited[k]),
               desc:'250만 광년 떨어진 이웃 은하의 수정 행성.', sky:{ type:'galaxy' } },
});

/* 새 탐사 유물 */
RELICS.push(
  { id:'asteroid_ore',   cat:'relic', icon:'🪨', name:'반짝 소행성 광석', rarity:2, reward:50, planet:'asteroid',  desc:'소행성대에서만 나는 반짝이는 광석.' },
  { id:'horizon_shard',  cat:'relic', icon:'🕳️', name:'사건의 지평선 조각', rarity:3, reward:150, planet:'blackhole', desc:'블랙홀 경계에서 떨어져 나온, 빛을 삼키는 조각.' },
  { id:'andromeda_candy',cat:'relic', icon:'🍬', name:'안드로메다 별사탕', rarity:2, reward:60, planet:'andromeda', desc:'이웃 은하의 별빛이 굳어서 생긴 사탕.' },
);

/* 우주 씨앗 (기지의 텃밭에 심어요) */
CATEGORIES.seed = '우주 씨앗';
ITEMS.push(
  { id:'star_seed',    cat:'seed', icon:'🌰', name:'별가루 씨앗',   price:12, eff:{}, h:'rgba(250,204,21,.4)',  grow:3,  yield:{ id:'nebula_jelly', n:2 },     desc:'3분 뒤 성운 젤리 2개를 수확해요.' },
  { id:'meteor_seed',  cat:'seed', icon:'🫘', name:'운석 열매 씨앗', price:22, eff:{}, h:'rgba(249,115,22,.4)',  grow:6,  yield:{ id:'meteor_crunch', n:2 },    desc:'6분 뒤 운석 크런치 2개를 수확해요.' },
  { id:'plasma_seed',  cat:'seed', icon:'🔴', name:'플라즈마 씨앗',  price:30, eff:{}, h:'rgba(239,68,68,.4)',   grow:10, yield:{ id:'plasma_soup', n:2 },      desc:'10분 뒤 플라즈마 수프 2개를 수확해요.' },
  { id:'dark_seed',    cat:'seed', icon:'⚫', name:'암흑 씨앗',      price:50, eff:{}, h:'rgba(99,102,241,.45)', grow:20, yield:{ id:'darkmatter_cookie', n:2 },desc:'20분 뒤 암흑물질 쿠키 2개를 수확해요.' },
  // ---- 떠돌이 상인 전용 ----
  { id:'golden_seed',  cat:'seed', icon:'🌟', name:'황금 씨앗',      price:200, merchant:true, eff:{}, h:'rgba(250,204,21,.6)', grow:15, yield:{ id:'quasar_steak', n:3 }, desc:'상인 전용! 15분 뒤 퀘이사 스테이크 3개.' },
  { id:'lucky_charm',  cat:'special', icon:'🍀', name:'행운의 부적',  price:120, merchant:true, eff:{}, h:'rgba(74,222,128,.5)', desc:'상인 전용! 다음 탐사에서 희귀 유물을 꼭 찾아요.' },
);

/* ===== 행성 학습: 실제 과학 사실과 퀴즈 ===== */
const PLANET_FACTS = {
  moon: {
    facts: ['지구의 유일한 자연 위성이에요. 지구에서 약 38만 km 떨어져 있어요.',
            '중력이 지구의 약 6분의 1이라서, 같은 힘으로 훨씬 높이 뛸 수 있어요.',
            '공기가 거의 없어서 소리가 전달되지 않고, 낮에도 하늘이 검게 보여요.',
            '자전과 공전 주기가 같아서 지구에서는 항상 달의 같은 면만 보여요.',
            '1969년 아폴로 11호를 타고 간 사람이 처음으로 달에 발을 디뎠어요.'],
    quiz: [['달의 중력은 지구의 약 몇 분의 1일까요?', ['6분의 1', '2분의 1', '10분의 1']],
           ['지구에서 보이는 달의 면은?', ['항상 같은 면', '매일 다른 면', '뒷면만']],
           ['달의 하늘이 낮에도 검은 이유는?', ['공기가 거의 없어서', '해가 뜨지 않아서', '땅이 검은색이라서']]] },
  mercury: {
    facts: ['태양에서 가장 가까운 행성이에요.',
            '태양계 행성 중에서 가장 작아요.',
            '대기가 거의 없어서 낮에는 약 430°C, 밤에는 약 -180°C까지 내려가요.',
            '태양 주위를 88일 만에 한 바퀴 돌아요. 행성 중 가장 빨라요.',
            '위성(달)이 하나도 없어요.'],
    quiz: [['태양에서 가장 가까운 행성은?', ['수성', '금성', '화성']],
           ['수성이 태양을 한 바퀴 도는 데 걸리는 시간은?', ['88일', '365일', '12년']],
           ['수성의 위성은 몇 개일까요?', ['0개', '1개', '2개']]] },
  venus: {
    facts: ['태양계에서 가장 뜨거운 행성이에요. 표면 온도가 약 465°C예요.',
            '두꺼운 이산화탄소 대기 때문에 온실 효과가 아주 강해요.',
            '다른 행성들과 반대 방향으로 자전해서, 해가 서쪽에서 떠요.',
            '하루(자전 약 243일)가 1년(공전 약 225일)보다 길어요.',
            '크기가 지구와 비슷해서 "지구의 쌍둥이"라고도 불려요. 밤하늘에서 달 다음으로 밝아요.'],
    quiz: [['태양계에서 가장 뜨거운 행성은?', ['금성', '수성', '화성']],
           ['금성에서는 해가 어느 쪽에서 뜰까요?', ['서쪽', '동쪽', '북쪽']],
           ['금성이 이렇게 뜨거운 가장 큰 이유는?', ['두꺼운 대기의 온실 효과', '태양과 가장 가까워서', '땅속이 불로 차 있어서']]] },
  mars: {
    facts: ['흙 속의 산화철(녹슨 철) 때문에 붉게 보여서 "붉은 행성"이라고 불려요.',
            '태양계에서 가장 높은 화산인 올림푸스 산이 있어요. 높이가 약 22km로 에베레스트 산의 2.5배예요.',
            '하루 길이가 약 24시간 37분으로 지구와 비슷해요.',
            '포보스와 데이모스라는 작은 위성 2개가 있어요.',
            '극지방에는 얼음이 있고, 여러 탐사 로버가 화성을 조사하고 있어요.'],
    quiz: [['화성이 붉게 보이는 이유는?', ['녹슨 철 성분 때문에', '불이 나고 있어서', '빨간 식물이 많아서']],
           ['화성의 위성은 몇 개일까요?', ['2개', '0개', '1개']],
           ['태양계에서 가장 높은 화산은?', ['올림푸스 산', '에베레스트 산', '한라산']]] },
  jupiter: {
    facts: ['태양계에서 가장 큰 행성이에요. 지구가 1,300개 넘게 들어갈 수 있어요.',
            '주로 수소와 헬륨으로 된 가스 행성이라 단단한 땅이 없어요.',
            '대적점은 지구보다 큰 거대한 폭풍으로, 수백 년 동안 계속되고 있어요.',
            '자전 주기가 약 10시간으로, 태양계 행성 중 하루가 가장 짧아요.',
            '위성이 90개가 넘어요. 그중 가니메데는 태양계에서 가장 큰 위성이에요.'],
    quiz: [['태양계에서 가장 큰 행성은?', ['목성', '토성', '지구']],
           ['목성의 대적점은 무엇일까요?', ['거대한 폭풍', '거대한 화산', '거대한 바다']],
           ['태양계에서 가장 큰 위성은?', ['가니메데', '달', '포보스']]] },
  saturn: {
    facts: ['얼음과 바위 조각으로 이루어진 크고 아름다운 고리가 있어요.',
            '밀도가 물보다 낮아요. 아주 큰 욕조가 있다면 물에 뜰 정도예요.',
            '태양계에서 두 번째로 큰 행성이에요.',
            '위성이 100개가 넘어요. 가장 큰 위성 타이탄은 두꺼운 대기를 가지고 있어요.',
            '하루가 약 10.7시간으로 아주 짧아요.'],
    quiz: [['토성의 고리는 무엇으로 이루어져 있을까요?', ['얼음과 바위 조각', '금속판', '솜사탕 구름']],
           ['물보다 밀도가 낮은 행성은?', ['토성', '지구', '화성']],
           ['토성의 가장 큰 위성은?', ['타이탄', '포보스', '가니메데']]] },
  uranus: {
    facts: ['자전축이 약 98도 기울어져 있어서 옆으로 누운 채로 돌아요.',
            '대기 속 메테인 가스 때문에 청록색으로 보여요.',
            '1781년 윌리엄 허셜이 망원경으로 처음 발견했어요.',
            '태양 주위를 한 바퀴 도는 데 약 84년이 걸려요.',
            '얼음 거인이라고 불리며, 희미한 고리도 가지고 있어요.'],
    quiz: [['천왕성의 가장 큰 특징은?', ['옆으로 누워서 돈다', '태양계에서 가장 크다', '가장 뜨겁다']],
           ['천왕성이 청록색인 이유는?', ['메테인 가스 때문에', '바닷물 때문에', '나무가 많아서']],
           ['천왕성이 태양을 한 바퀴 도는 데 걸리는 시간은?', ['약 84년', '약 1년', '약 12년']]] },
  neptune: {
    facts: ['태양에서 가장 먼 행성이에요.',
            '태양계에서 바람이 가장 강한 곳이에요. 시속 2,000km가 넘는 바람이 불어요.',
            '수학 계산으로 위치를 먼저 예측한 뒤, 1846년에 망원경으로 발견됐어요.',
            '태양 주위를 한 바퀴 도는 데 약 165년이 걸려요.',
            '가장 큰 위성 트리톤은 해왕성이 도는 방향과 반대로 공전해요.'],
    quiz: [['태양에서 가장 먼 행성은?', ['해왕성', '천왕성', '토성']],
           ['해왕성은 어떻게 발견되었을까요?', ['수학 계산으로 먼저 예측했다', '맨눈으로 우연히 봤다', '우주선이 처음 찍었다']],
           ['태양계에서 바람이 가장 강한 행성은?', ['해왕성', '지구', '수성']]] },
  asteroid: {
    facts: ['소행성대는 화성과 목성 사이에 수많은 소행성이 모여 있는 띠예요.',
            '소행성들은 행성이 되지 못한 태양계 초기의 조각들이에요.',
            '소행성대에서 가장 큰 천체 세레스는 왜소행성으로 분류돼요.',
            '소행성 사이의 거리는 아주 멀어서, 탐사선이 부딪히지 않고 지나갈 수 있어요.',
            '작은 소행성은 중력이 아주 약해서 살짝만 뛰어도 멀리 날아가요.'],
    quiz: [['소행성대는 어디에 있을까요?', ['화성과 목성 사이', '지구와 달 사이', '해왕성 바깥']],
           ['소행성대에서 가장 큰 천체는?', ['세레스', '달', '명왕성']],
           ['소행성대 속 소행성들은 얼마나 붙어 있을까요?', ['서로 아주 멀리 떨어져 있다', '꽉 붙어 있다', '물속에 떠 있다']]] },
  blackhole: {
    facts: ['블랙홀은 중력이 너무 강해서 빛조차 빠져나올 수 없는 곳이에요.',
            '빛이 빠져나올 수 없는 경계를 "사건의 지평선"이라고 해요.',
            '아주 무거운 별이 일생을 마치고 무너지면서 만들어질 수 있어요.',
            '우리 은하 중심에는 "궁수자리 A*"라는 거대한 블랙홀이 있어요.',
            '2019년, 사람들은 처음으로 블랙홀(M87)의 그림자를 사진으로 찍었어요.'],
    quiz: [['블랙홀에서 빠져나올 수 없는 것은?', ['빛까지 모두', '소리만', '아무것도 없다']],
           ['빛이 빠져나올 수 없는 블랙홀의 경계는?', ['사건의 지평선', '오존층', '대기권']],
           ['우리 은하 중심에 있는 블랙홀의 이름은?', ['궁수자리 A*', '북극성', '시리우스']]] },
  andromeda: {
    facts: ['안드로메다 은하는 우리 은하에서 가장 가까운 큰 나선 은하예요.',
            '약 250만 광년 떨어져 있어요. 지금 보는 빛은 250만 년 전에 출발한 빛이에요.',
            '약 1조 개의 별이 있다고 추정돼요.',
            '맨눈으로 볼 수 있는 가장 먼 천체 중 하나예요.',
            '약 40~50억 년 뒤에는 우리 은하와 합쳐질 것으로 예상돼요.'],
    quiz: [['안드로메다 은하까지의 거리는?', ['약 250만 광년', '약 1광년', '약 38만 km']],
           ['안드로메다는 어떤 모양의 은하일까요?', ['나선 은하', '네모 은하', '고리 은하']],
           ['먼 미래에 안드로메다와 우리 은하는?', ['서로 합쳐진다', '사라진다', '서로 멀어져 영영 못 만난다']]] },
};

const ALL_ITEMS = [...ITEMS, ...RELICS];
const ITEM_MAP = Object.fromEntries(ALL_ITEMS.map(i => [i.id, i]));

const STAGES = [
  { lv:1,  name:'우주 알 유생',  icon:'🥚' },
  { lv:4,  name:'꼬마 외계인',   icon:'🐣' },
  { lv:8,  name:'소년 외계인',   icon:'👽' },
  { lv:12, name:'청년 외계인',   icon:'🛸' },
  { lv:16, name:'성체 외계인',   icon:'🌌' },
  { lv:20, name:'은하 수호자',   icon:'👑' },
];

const LEVEL_UNLOCKS = {
  1:'처음 태어남. 거의 움직이지 않아요',
  2:'조금씩 꼼지락거려요',
  3:'새로운 울음소리',
  4:'꼬마 외계인으로 성장',
  5:'단어로 말하기 시작',
  6:'점프를 할 수 있어요',
  7:'걷는 속도 증가',
  8:'문장으로 대화해요',
  9:'더 멀리 돌아다녀요',
  10:'탐사 보상 증가',
  11:'더 자주 움직여요',
  12:'빙글빙글 회전 묘기',
  13:'고향 이야기를 해요',
  14:'활동 범위 최대',
  15:'희귀 유물 발견 확률 UP',
  16:'성체 외계인으로 성장',
  17:'깊은 대화가 가능해요',
  18:'아주 활발하게 뛰어다녀요',
  19:'전설의 기운이 느껴져요',
  20:'은하 수호자! 황금 오라',
};

/* 상호작용 대사: 레벨이 높을수록 풀이 늘어남 */
const LINES = [
  { lv:1,  t:['뀨?','뀨우…','(꼼지락)','삐릿?','…뀨!'] },
  { lv:3,  t:['뀨! 뀨!','쿠루루…','(더듬이를 흔든다)','삐리리~','(눈을 깜빡깜빡)'] },
  { lv:5,  t:['안녕! 나 {name}!','{planet} 좋아!','같이 놀자!','반짝반짝… 좋아','너… 친구?'] },
  { lv:8,  t:['{planet}의 하늘엔 별이 정말 많아.','너는 어느 별에서 왔어?','나 조금 컸지? 그치?','운석 크런치 또 먹고 싶다!','오늘은 더듬이 컨디션이 최고야.'] },
  { lv:12, t:['우리 종족은 노래를 빛으로 불러.','저 멀리 반짝이는 별, 내 고향 같아.','너랑 있으면 중력이 가벼워지는 기분이야.','더듬이로 네 마음이 느껴져. 따뜻해.','탐사하다가 이상한 신호를 들었어!'] },
  { lv:16, t:['언젠가 너를 태우고 은하 끝까지 날아가고 싶어.','이제 작은 혜성 정도는 번쩍 들 수 있다구!','{planet}에 내 이름으로 된 크레이터를 만들까?','시간은 별빛처럼 흘러가네. 키워줘서 고마워.','블랙홀 근처에 가면 시간이 느려진대. 너랑 오래 있고 싶어.'] },
  { lv:20, t:['나는 이제 은하의 수호자야. 그래도 넌 영원히 내 최고 친구!','처음 알에서 나왔을 때 기억나? 뀨? 했었지.','오늘따라 우주의 모든 별이 너를 향해 빛나.','어떤 초신성보다 네가 더 눈부셔.'] },
];
const MOOD_LINES = {
  hungry: ['배고파…','꼬르륵… 성운 젤리…','밥… 밥 줘…'],
  dirty:  ['몸이 끈적끈적해…','우주 먼지가 잔뜩 묻었어','씻고 싶어…'],
  tired:  ['졸려…','눈이 감겨…','하암~'],
  sad:    ['심심해…','놀아줘…','(시무룩)'],
};
