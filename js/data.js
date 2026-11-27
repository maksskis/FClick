// Игровые данные: ресурсы, местность, ресурсные точки, здания, навыки престижа
(function () {
  const G = (window.G = window.G || {});

  G.TILE = 16;
  G.MAP_W = 64;
  G.MAP_H = 42;

  G.T = { DEEP: 0, SHALLOW: 1, SAND: 2, GRASS: 3, FOREST: 4, HILL: 5, MOUNTAIN: 6 };
  // Местность нужна генератору для размещения ресурсов; на карте вся суша выглядит одинаково
  G.TERRAIN = [
    { name: 'Море', water: true, build: false },
    { name: 'Мелководье', water: true, build: false },
    { name: 'Земля', build: true },
    { name: 'Земля', build: true },
    { name: 'Земля', build: true },
    { name: 'Земля', build: true },
    { name: 'Земля', build: true },
  ];

  G.RES_ORDER = ['wood', 'stone', 'gold', 'food', 'planks', 'blocks', 'meals', 'smoked', 'ingots', 'tools'];
  G.RES = {
    wood: { name: 'Дерево', raw: true, desc: 'Добывают жители в рощах. Нужно почти для всех построек.' },
    stone: { name: 'Камень', raw: true, desc: 'Добывают у каменных глыб. Дороги и фундаменты.' },
    gold: { name: 'Золото', raw: true, desc: 'Редкие жилы в горах. Улучшает разведку, плавится в шахте в слитки.' },
    food: { name: 'Еда', raw: true, desc: 'Ягодники и рыбные места. Нужна, чтобы позвать новых жителей.' },
    planks: { name: 'Доски', desc: 'Лесопилка делает их из дерева.' },
    blocks: { name: 'Блоки', desc: 'Каменотёс тешет их из камня.' },
    meals: { name: 'Обеды', desc: 'Готовит кухня. Сытые рабочие трудятся на 50% быстрее.' },
    smoked: { name: 'Копчёная рыба', desc: 'Коптильня делает её из еды у рыбного места. Жители едят её первой: одна рыба заменяет 3 еды. Дорогой товар на рынке.' },
    ingots: { name: 'Слитки', desc: 'Шахта переплавляет золото в слитки.' },
    tools: { name: 'Инструменты', desc: 'Кузница выковывает их из досок и слитков. Нужны для Ратуши, Цитадели, Башни и Обелиска.' },
  };

  // Ресурсные точки (спрятаны в тумане)
  G.NODES = {
    tree: { name: 'Роща', gen: 'рощи', res: 'wood', rate: 0.5, desc: 'Старые деревья. Житель рубит дерево.' },
    stone: { name: 'Каменная глыба', gen: 'глыбы', res: 'stone', rate: 0.4, desc: 'Житель откалывает камень.' },
    gold: { name: 'Золотая жила', gen: 'жилы', res: 'gold', rate: 0.15, desc: 'Блестящая жила в скале. Житель добывает золото.' },
    berry: { name: 'Ягодник', gen: 'ягодника', res: 'food', rate: 0.6, desc: 'Кусты с ягодами. Житель собирает еду.' },
    fish: { name: 'Рыбное место', gen: 'рыбного места', res: 'food', rate: 0.75, desc: 'Здесь водится рыба. Житель рыбачит с берега.' },
    cave: { name: 'Катакомбы', cave: true, desc: 'Тёмный ход в скалу. Отправьте жителя на разведку: он вернётся с добычей или не вернётся вовсе. Когда ярусы кончатся, своды рухнут.' },
  };

  // Главное здание: улучшается кнопкой слева внизу. Каждый уровень даёт места и открывает постройки
  G.HALL = [
    { name: 'Палатка', cap: 3 },
    { name: 'Хижина', cap: 5, cost: { wood: 20, stone: 10 } },
    { name: 'Дом старосты', cap: 8, cost: { wood: 200, stone: 120, planks: 20 } },
    { name: 'Ратуша', cap: 12, cost: { wood: 1500, stone: 1000, planks: 200, tools: 20 } },
    { name: 'Цитадель', cap: 18, cost: { planks: 2000, blocks: 1500, ingots: 150, tools: 100 } },
  ];
  G.roman = (n) => ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII'][n] || String(n);

  // Здания. near — рядом (в радиусе 2 клеток) должна быть точка одного из типов
  G.BUILD_ORDER = ['road', 'house', 'sawmill', 'mason', 'kitchen', 'smokehouse', 'mine', 'forge', 'market', 'manor', 'tower', 'obelisk'];
  G.BUILDINGS = {
    hall: { name: 'Главное здание', desc: 'Отсюда всё начинается. Улучшайте его кнопкой слева внизу. Дороги ведут от него к постройкам.' },
    road: { name: 'Дорога', lvl: 1, cost: { stone: 2 }, desc: 'Протяните или кликните начало и конец — дорога проложится по кратчайшему пути. Без дороги к главному зданию постройки не работают, а ресурсы рядом с ней добываются быстрее.' },
    house: { name: 'Дом', lvl: 1, cost: { wood: 15, stone: 5 }, cap: 2, desc: 'Жильё для новых жителей. Места появятся, когда к дому проведут дорогу.' },
    sawmill: {
      name: 'Лесопилка', lvl: 2, cost: { wood: 20, stone: 10 }, near: ['tree'], worker: true,
      input: { wood: 2 }, output: { planks: 1 }, time: 2.5,
      desc: 'Перерабатывает дерево в доски. Ставится рядом с рощей.',
    },
    mason: {
      name: 'Каменотёс', lvl: 2, cost: { wood: 20, stone: 15 }, near: ['stone'], worker: true,
      input: { stone: 2 }, output: { blocks: 1 }, time: 3,
      desc: 'Тешет камень в блоки. Ставится рядом с каменной глыбой.',
    },
    kitchen: {
      name: 'Кухня', lvl: 2, cost: { wood: 25, stone: 10 }, near: ['berry'], worker: true,
      input: { food: 2 }, output: { meals: 1 }, time: 2.5,
      desc: 'Готовит обеды из еды. Ставится рядом с ягодником.',
    },
    smokehouse: {
      name: 'Коптильня', lvl: 2, cost: { wood: 25, stone: 10 }, near: ['fish'], worker: true,
      input: { food: 2 }, output: { smoked: 1 }, time: 3,
      desc: 'Коптит рыбу: из еды делает копчёную рыбу. Ставится у рыбного места.',
    },
    mine: {
      name: 'Шахта', lvl: 3, cost: { wood: 30, stone: 25 }, near: ['gold'], worker: true,
      input: { gold: 2 }, output: { ingots: 1 }, time: 4,
      desc: 'Переплавляет золото в слитки. Ставится рядом с золотой жилой.',
    },
    forge: {
      name: 'Кузница', lvl: 3, cost: { stone: 40, blocks: 10, ingots: 3 }, worker: true,
      input: { planks: 1, ingots: 1 }, output: { tools: 1 }, time: 5,
      desc: 'Выковывает инструменты из досок и слитков. Ставится где угодно.',
    },
    market: {
      name: 'Рынок', lvl: 2, cost: { wood: 40, stone: 20 }, water: true, worker: true,
      desc: 'Ставится у воды. Бартер ресурсов по курсу добычи. С торговцем может менять сам.',
    },
    manor: { name: 'Усадьба', lvl: 3, cost: { planks: 10, blocks: 8, meals: 5 }, cap: 5, desc: 'Большой каменный дом. Нужна дорога.' },
    tower: {
      name: 'Башня разведки', lvl: 4, cost: { planks: 15, blocks: 15, tools: 5 }, autoclick: 1,
      desc: 'Дозорные сами разведывают туман: +1 клик в секунду. Нужна дорога.',
    },
    obelisk: {
      name: 'Обелиск', lvl: 5, cost: { blocks: 25, tools: 10, gold: 20 }, prestige: 0.15,
      desc: 'Память о колонии: +15% очков престижа при отплытии. Нужна дорога.',
    },
  };

  // Улучшения города (выпадающее окно у кнопки «Разведка»): действуют до конца острова.
  // cost — цена первого уровня, каждый следующий дороже в grow раз
  G.UPGRADES = {
    axes: { name: 'Острые топоры', icon: 'ic_wood', max: 5, cost: { wood: 30, stone: 20 }, grow: 1.9, pct: 20, desc: 'к добыче дерева' },
    picks: { name: 'Стальные кирки', icon: 'ic_stone', max: 5, cost: { wood: 30, stone: 30 }, grow: 1.9, pct: 20, desc: 'к добыче камня' },
    nets: { name: 'Рыбацкие сети', icon: 'ic_food', max: 5, cost: { wood: 40, food: 20 }, grow: 1.9, pct: 20, desc: 'к добыче еды' },
    sieve: { name: 'Промывочные лотки', icon: 'ic_gold', max: 5, cost: { stone: 40, gold: 10 }, grow: 1.9, pct: 20, desc: 'к добыче золота' },
    carts: { name: 'Тележки', icon: 'ic_planks', max: 5, cost: { stone: 30, planks: 15 }, grow: 1.9, pct: 15, desc: 'к скорости мастерских' },
    pavement: { name: 'Мощёные дороги', icon: 'ic_road', max: 4, cost: { stone: 50, blocks: 10 }, grow: 2, pct: 10, desc: 'к добыче у дорог' },
    cellars: { name: 'Погреба', icon: 'ic_house', max: 4, cost: { wood: 60, stone: 40, planks: 10 }, grow: 2, pct: -10, desc: 'к еде на жителя' },
    lighthouse: { name: 'Маяк', icon: 'ic_ship', max: 4, cost: { planks: 20, blocks: 15 }, grow: 2, pct: 15, desc: 'к скорости прибытия' },
    torches: { name: 'Факелы', icon: 'ic_torch', max: 4, cost: { wood: 40, food: 30 }, grow: 2, pct: -10, desc: 'к опасности катакомб' },
    fair: { name: 'Ярмарка', icon: 'market', max: 4, cost: { gold: 30, planks: 20 }, grow: 2, pct: -4, desc: 'к комиссии рынка' },
  };

  // Баланс
  G.BAL = {
    startRes: { wood: 30, stone: 20, food: 30 },
    startPop: 2,
    callBase: 10,
    callGrowth: 1.13,
    exploreBase: 2,
    exploreLand: 0.3,
    exploreWater: 0.03,
    exploreGrowth: 0.025, // +2.5% за каждую уже открытую область
    exploreHop: 0.5, // +50% за каждый шаг от стартовой области
    islandGrowth: 0.6, // каждый следующий остров: туман гуще
    roadBonus: 0.25,
    fedBonus: 0.5,
    mealPerWorker: 0.025,
    foodPerResident: 0.04, // каждый житель ест еду
    hungerMult: 0.5, // без еды все работают вдвое медленнее
    arrivalTime: 30, // секунд на прибытие одного жителя
    marketFee: 0.2, // рынок забирает 20% при обмене
    marketSpeed: 3, // авто-обмен: «секунд труда» в секунду на один рынок с торговцем
    critMult: 5,
    pickBase: 8,
    pickGrowth: 2,
    refund: 0.5,
    voyageNeed: 100, // чтобы отплыть: по 100 каждого ресурса
  };

  // Паутина навыков престижа. pos — координаты в «узлах» относительно центра
  G.SKILLS = {
    start: { name: 'Начало пути', icon: 'star', max: 1, cost: [1], pos: [0, 0], links: ['click', 'prod', 'settle', 'explore'],
      desc: 'Первый шаг капитана. +1 к силе клика и открывает паутину навыков.' },

    click: { name: 'Сила клика', icon: 'hand', max: 10, base: 1, step: 1, pos: [0, -1.15], links: ['crit', 'tireless'],
      desc: '+1 к силе клика за уровень.' },
    crit: { name: 'Удар кузнеца', icon: 'hammer', max: 5, base: 2, step: 1, pos: [-0.85, -2], links: ['temper', 'legacy'],
      desc: '+4% шанс критического клика (×5) за уровень.' },
    temper: { name: 'Закалка', icon: 'hammer', max: 3, base: 3, step: 2, pos: [-1.1, -3], links: [],
      desc: '+3 к множителю критического клика за уровень.' },
    tireless: { name: 'Неутомимость', icon: 'eye', max: 10, base: 2, step: 1, pos: [0.85, -2], links: ['masters', 'spelunk'],
      desc: '+0.5 автоклика в секунду за уровень.' },

    prod: { name: 'Трудолюбие', icon: 'gear', max: 10, base: 1, step: 1, pos: [1.15, 0], links: ['lumber', 'quarry', 'fishing'],
      desc: '+10% ко всей добыче за уровень.' },
    lumber: { name: 'Лесоруб', icon: 'wood', max: 5, base: 2, step: 1, pos: [2, -0.85], links: ['masters'],
      desc: '+25% к добыче дерева за уровень.' },
    quarry: { name: 'Каменщик', icon: 'stone', max: 5, base: 2, step: 1, pos: [2.3, 0], links: ['prospector', 'trade'],
      desc: '+25% к добыче камня за уровень.' },
    prospector: { name: 'Старатель', icon: 'gold', max: 5, base: 3, step: 1, pos: [3.3, 0], links: [],
      desc: '+25% к добыче золота за уровень.' },
    fishing: { name: 'Рыболов', icon: 'food', max: 5, base: 2, step: 1, pos: [2, 0.85], links: ['carpenter', 'cook'],
      desc: '+25% к добыче еды за уровень.' },
    masters: { name: 'Мастера', icon: 'planks', max: 5, base: 3, step: 1, pos: [1.9, -1.9], links: ['trade'],
      desc: '+20% к скорости переработки за уровень.' },

    settle: { name: 'Гостеприимство', icon: 'person', max: 5, base: 1, step: 1, pos: [0, 1.15], links: ['spacious', 'carpenter', 'boats'],
      desc: '−8% к стоимости жителей за уровень.' },
    spacious: { name: 'Просторные дома', icon: 'house', max: 3, base: 2, step: 2, pos: [-0.85, 2], links: ['pioneers', 'stock'],
      desc: '+1 место в каждом доме (+2 в усадьбе) за уровень.' },
    carpenter: { name: 'Плотник', icon: 'planks', max: 5, base: 2, step: 1, pos: [0.85, 2], links: ['roads', 'found'],
      desc: '−8% к стоимости зданий за уровень.' },
    roads: { name: 'Дорожник', icon: 'road', max: 5, base: 2, step: 1, pos: [1.4, 2.9], links: ['pavers'],
      desc: 'Ресурсы рядом с дорогой от главного здания добываются быстрее (база +25%). +10% к этому бонусу за уровень.' },
    boats: { name: 'Быстрые лодки', icon: 'ship', max: 5, base: 1, step: 1, pos: [0, 2.45], links: ['thrift'],
      desc: 'Новые жители приплывают на 15% быстрее за уровень.' },
    pioneers: { name: 'Первопроходцы', icon: 'person', max: 3, base: 3, step: 2, pos: [-1.4, 2.9], links: [],
      desc: '+1 житель в начале каждого нового острова за уровень.' },

    explore: { name: 'Картограф', icon: 'map', max: 5, base: 1, step: 1, pos: [-1.15, 0], links: ['stock', 'finds'],
      desc: '−8% к стоимости разведки за уровень.' },
    stock: { name: 'Запасливость', icon: 'wood', max: 5, base: 1, step: 1, pos: [-2, 0.85], links: ['wind'],
      desc: '+100% стартовых ресурсов на новом острове за уровень.' },
    wind: { name: 'Попутный ветер', icon: 'map', max: 3, base: 3, step: 2, pos: [-3, 1.2], links: ['sight'],
      desc: 'На новом острове сразу открыта ещё одна соседняя область за уровень.' },
    finds: { name: 'Находки', icon: 'question', max: 5, base: 1, step: 1, pos: [-2, -0.85], links: ['legacy'],
      desc: 'Каждая открытая область приносит +5 дерева, камня и еды за уровень.' },
    // Зоркость — сильный навык, поэтому на самом краю паутины (кольцо 4)
    sight: { name: 'Зоркость', icon: 'eye', max: 1, cost: [4], pos: [-3.35, -0.5], links: [],
      desc: 'Сквозь туман соседних областей видны спрятанные ресурсы.' },
    legacy: { name: 'Наследие', icon: 'star', max: 5, base: 2, step: 2, pos: [-2.1, -1.95], links: ['sight'],
      desc: '+10% очков престижа за уровень.' },
    spelunk: { name: 'Спелеологи', icon: 'torch', max: 5, base: 2, step: 1, pos: [0.75, -3.05], links: [],
      desc: 'В катакомбах опасность ниже на 8%, а добыча больше на 15% за уровень.' },
    trade: { name: 'Торговые связи', icon: 'ingots', max: 3, base: 2, step: 2, pos: [3.15, -1], links: [],
      desc: 'Рынок берёт на 3% меньше за уровень.' },
    cook: { name: 'Повара', icon: 'meals', max: 5, base: 2, step: 1, pos: [3, 1.55], links: [],
      desc: 'Сытые рабочие трудятся ещё на 10% быстрее за уровень.' },
    thrift: { name: 'Бережливость', icon: 'smoked', max: 5, base: 2, step: 1, pos: [0, 3.5], links: [],
      desc: 'Жители едят на 8% меньше за уровень.' },
    found: { name: 'Фундамент', icon: 'house', max: 1, cost: [5], pos: [2.35, 2.25], links: [],
      desc: 'Новый остров начинается сразу с Хижины (главное здание II).' },
    pavers: { name: 'Мостовщики', icon: 'road', max: 1, cost: [2], pos: [2.5, 3.45], links: [],
      desc: 'Дорога стоит 1 камень за клетку вместо 2.' },
  };

  // Связи паутины в обе стороны
  G.SKILL_NEIGHBORS = {};
  for (const id in G.SKILLS) G.SKILL_NEIGHBORS[id] = new Set();
  for (const id in G.SKILLS) {
    for (const l of G.SKILLS[id].links) {
      G.SKILL_NEIGHBORS[id].add(l);
      G.SKILL_NEIGHBORS[l].add(id);
    }
  }

  // Кольцо навыка — сколько шагов от «Начала пути». Чем дальше от центра, тем дороже
  G.SKILL_RING = { start: 0 };
  {
    const q = ['start'];
    for (let k = 0; k < q.length; k++) {
      for (const n of G.SKILL_NEIGHBORS[q[k]]) {
        if (G.SKILL_RING[n] === undefined) { G.SKILL_RING[n] = G.SKILL_RING[q[k]] + 1; q.push(n); }
      }
    }
  }
  G.RING_MULT = [1, 1, 3, 6, 10];
  G.skillCost = function (id, lvl) {
    const s = G.SKILLS[id];
    const base = s.cost ? s.cost[Math.min(lvl, s.cost.length - 1)] : s.base + s.step * lvl;
    return Math.round(base * (G.RING_MULT[G.SKILL_RING[id]] || 10));
  };

  // Имена областей
  G.REGION_NOUNS = {
    forest: [['Лес', 'm'], ['Чаща', 'f'], ['Роща', 'f'], ['Бор', 'm'], ['Дебри', 'p']],
    mountain: [['Пик', 'm'], ['Скалы', 'p'], ['Хребет', 'm'], ['Утёс', 'm'], ['Ущелье', 'n']],
    hill: [['Холмы', 'p'], ['Взгорье', 'n'], ['Курган', 'm'], ['Плато', 'n']],
    coast: [['Берег', 'm'], ['Бухта', 'f'], ['Мыс', 'm'], ['Отмель', 'f'], ['Взморье', 'n'], ['Залив', 'm']],
    grass: [['Луг', 'm'], ['Долина', 'f'], ['Поляна', 'f'], ['Пустошь', 'f'], ['Поле', 'n'], ['Дол', 'm']],
  };
  G.REGION_ADJ = [
    ['Тихий', 'Тихая', 'Тихое', 'Тихие'],
    ['Тёмный', 'Тёмная', 'Тёмное', 'Тёмные'],
    ['Седой', 'Седая', 'Седое', 'Седые'],
    ['Шепчущий', 'Шепчущая', 'Шепчущее', 'Шепчущие'],
    ['Пепельный', 'Пепельная', 'Пепельное', 'Пепельные'],
    ['Лунный', 'Лунная', 'Лунное', 'Лунные'],
    ['Холодный', 'Холодная', 'Холодное', 'Холодные'],
    ['Забытый', 'Забытая', 'Забытое', 'Забытые'],
    ['Мглистый', 'Мглистая', 'Мглистое', 'Мглистые'],
    ['Дальний', 'Дальняя', 'Дальнее', 'Дальние'],
    ['Старый', 'Старая', 'Старое', 'Старые'],
    ['Безмолвный', 'Безмолвная', 'Безмолвное', 'Безмолвные'],
    ['Серый', 'Серая', 'Серое', 'Серые'],
    ['Туманный', 'Туманная', 'Туманное', 'Туманные'],
    ['Северный', 'Северная', 'Северное', 'Северные'],
    ['Южный', 'Южная', 'Южное', 'Южные'],
    ['Ветреный', 'Ветреная', 'Ветреное', 'Ветреные'],
    ['Глухой', 'Глухая', 'Глухое', 'Глухие'],
    ['Белый', 'Белая', 'Белое', 'Белые'],
    ['Чёрный', 'Чёрная', 'Чёрное', 'Чёрные'],
    ['Спящий', 'Спящая', 'Спящее', 'Спящие'],
    ['Сумрачный', 'Сумрачная', 'Сумрачное', 'Сумрачные'],
  ];
})();
