// Игровые данные: ресурсы, местность, ресурсные точки, здания, навыки престижа
(function () {
  const G = (window.G = window.G || {});

  G.TILE = 16;
  G.MAP_W = 64;
  G.MAP_H = 42;

  // 10 видов острова: форма, размер карты, доля суши, сколько ископаемых и катакомб
  G.ISLANDS = [
    { id: 'round', name: 'Круглый', W: 64, H: 42, land: 0.44, shape: 'round', mineral: 1, caves: 1 },
    { id: 'small', name: 'Малый', W: 50, H: 34, land: 0.44, shape: 'round', mineral: 0.8, caves: 0.8 },
    { id: 'big', name: 'Большой', W: 88, H: 58, land: 0.45, shape: 'round', mineral: 1.2, caves: 1.1 },
    { id: 'long', name: 'Длинный', W: 100, H: 36, land: 0.42, shape: 'round', mineral: 1, caves: 1 },
    { id: 'crescent', name: 'Полумесяц', W: 74, H: 50, land: 0.33, shape: 'crescent', mineral: 1, caves: 1 },
    { id: 'twin', name: 'Двойной', W: 92, H: 46, land: 0.36, shape: 'twin', mineral: 1.1, caves: 1, rough: 0.5 },
    { id: 'atoll', name: 'Атолл', W: 74, H: 54, land: 0.3, shape: 'atoll', mineral: 0.7, caves: 0.8, rough: 0.6 },
    { id: 'mount', name: 'Горный', W: 68, H: 48, land: 0.42, shape: 'round', mineral: 1.8, caves: 1.6, mountains: true },
    { id: 'fjord', name: 'Изрезанный', W: 76, H: 52, land: 0.38, shape: 'fjord', mineral: 1.1, caves: 1.2 },
    { id: 'star', name: 'Звёздный', W: 76, H: 54, land: 0.36, shape: 'star', mineral: 1.1, caves: 1 },
  ];
  G.islandType = (seed) => G.ISLANDS[Math.floor(G.hash(seed, 31, 77) * G.ISLANDS.length) % G.ISLANDS.length];

  G.T = { DEEP: 0, SHALLOW: 1, SAND: 2, GRASS: 3, FOREST: 4, HILL: 5, MOUNTAIN: 6 };
  // Местность нужна генератору для размещения ресурсов; на карте вся суша выглядит одинаково
  G.TERRAIN = [
    { name: 'Море', water: true, build: false },
    { name: 'Мелководье', water: true, build: false },
    { name: 'Земля', build: true },
    { name: 'Земля', build: true },
    { name: 'Земля', build: true },
    { name: 'Земля', build: true },
    { name: 'Горы', build: false },
  ];

  // Ресурсы. Еда — общая категория: у каждой еды своя сытность.
  // Платина — редкий ресурс у гор: без неё не построить Ратушу, Цитадель и мастерские высоких уровней
  G.RES_ORDER = ['wood', 'stone', 'gold', 'platinum', 'berries', 'fish', 'crabs', 'jam', 'smoked', 'sticks', 'meals', 'planks', 'blocks', 'ingots', 'tools', 'beams', 'columns', 'jewels'];
  G.FOOD = ['berries', 'fish', 'crabs', 'jam', 'smoked', 'sticks', 'meals'];
  G.FOOD_VALUE = { berries: 1, fish: 1, crabs: 1, jam: 3, smoked: 3, sticks: 5, meals: 9 };
  // изделия высоких уровней — для монумента и дорогих построек
  G.GOODS = ['beams', 'columns', 'jewels'];
  // плашки сверху: вся еда — одной плашкой «Еда», изделия — одной плашкой «Изделия»
  G.TOP_ORDER = ['wood', 'stone', 'gold', 'platinum', 'food', 'planks', 'blocks', 'ingots', 'tools', 'goods'];
  G.RES = {
    wood: { name: 'Дерево', raw: true, desc: 'Добывают жители в рощах. Нужно почти для всех построек.' },
    stone: { name: 'Камень', raw: true, desc: 'Добывают у каменных глыб. Дороги и фундаменты.' },
    gold: { name: 'Золото', raw: true, desc: 'Жилы в горах. Платят за «Клик разведчика», шахта плавит из него слитки.' },
    platinum: { name: 'Платина', raw: true, desc: 'Редкая жила у самых гор. Без платины не построить Ратушу и Цитадель, кузницу и мастерские IV уровня; ювелир делает из неё украшения.' },
    food: { name: 'Еда', raw: true, desc: 'Ягоды, рыба, крабы, варенье, копчёная рыба, крабовые палочки и обеды вместе. Жители едят еду, за еду зовут новых жителей.' },
    goods: { name: 'Изделия', desc: 'Балки, колонны и украшения — для монумента, Цитадели и дорогих построек.' },
    berries: { name: 'Ягоды', raw: true, food: true, desc: 'Собирают с ягодников. Еда: 1 ягода = 1. Кухня у ягодника варит из них варенье.' },
    fish: { name: 'Рыба', raw: true, food: true, desc: 'Ловят у рыбных мест. Еда: 1 рыба = 1. Коптильня делает из неё копчёную рыбу, кухня у рыбного места — обеды.' },
    crabs: { name: 'Крабы', raw: true, food: true, desc: 'Ловят на крабовых отмелях. Еда: 1 краб = 1. Коптильня у отмели делает из них крабовые палочки.' },
    jam: { name: 'Варенье', food: true, desc: 'Кухня у ягодника варит его из ягод. Еда: 1 варенье = 3.' },
    smoked: { name: 'Копчёная рыба', food: true, desc: 'Коптильня у рыбного места делает её из рыбы. Еда: 1 копчёная рыба = 3.' },
    sticks: { name: 'Крабовые палочки', food: true, desc: 'Коптильня у крабовой отмели делает их из крабов. Еда: 1 палочка = 5.' },
    meals: { name: 'Обеды', food: true, desc: 'Кухня у рыбного места готовит их из рыбы и крабовых палочек. Самая сытная еда: 1 обед = 9. Жители едят обеды первыми, и пока едят — все работают быстрее.' },
    planks: { name: 'Доски', desc: 'Лесопилка делает их из дерева.' },
    blocks: { name: 'Блоки', desc: 'Каменотёс тешет их из камня.' },
    ingots: { name: 'Слитки', desc: 'Шахта переплавляет золото в слитки.' },
    tools: { name: 'Инструменты', desc: 'Кузница делает их из того, что рядом: у шахты — из слитков и досок, у лесопилки — из досок, у каменотёса — из блоков. Нужны для построек IV уровня, Ратуши и Цитадели.' },
    beams: { name: 'Балки', desc: 'Столярня у лесопилки делает их из досок и инструментов. Для монумента и Цитадели.' },
    columns: { name: 'Колонны', desc: 'Камнерезня у каменотёса вытёсывает их из блоков. Для монумента и Цитадели.' },
    jewels: { name: 'Украшения', desc: 'Ювелир у платиновой жилы делает их из платины и слитков. Самый дорогой товар — для монумента.' },
  };

  // Ресурсные точки (спрятаны в тумане). Точка с жителем добывает больше, чем тратит её мастерская
  G.NODES = {
    tree: { name: 'Роща', gen: 'рощи', res: 'wood', rate: 0.5, desc: 'Старые деревья. Житель рубит дерево.' },
    stone: { name: 'Каменная глыба', gen: 'глыбы', res: 'stone', rate: 0.4, desc: 'Житель откалывает камень.' },
    gold: { name: 'Золотая жила', gen: 'жилы', res: 'gold', rate: 0.45, desc: 'Блестящая жила в скале. Житель добывает золото.' },
    platinum: { name: 'Платиновая жила', gen: 'платиновой жилы', res: 'platinum', rate: 0.15, desc: 'Редкая жила у самых гор. Платина идёт на Ратушу, Цитадель, кузницу и мастерские IV уровня.' },
    berry: { name: 'Ягодник', gen: 'ягодника', res: 'berries', rate: 0.6, desc: 'Кусты с ягодами. Житель собирает ягоды.' },
    fish: { name: 'Рыбное место', gen: 'рыбного места', res: 'fish', rate: 0.5, desc: 'Здесь водится рыба. Житель рыбачит с берега.' },
    crab: { name: 'Крабовая отмель', gen: 'крабовой отмели', res: 'crabs', rate: 0.4, desc: 'На отмели водятся крабы. Житель ловит их с берега.' },
    cave: { name: 'Катакомбы', cave: true, desc: 'Тёмный ход в скалу. Отправьте жителя на разведку: он вернётся с добычей или не вернётся вовсе. Когда ярусы кончатся, своды рухнут.' },
    // находки: лежат в открытых областях, открываются кликом рукой
    chest: { name: 'Сундук', find: true, desc: 'Старый сундук. Кликните, чтобы открыть: внутри разные ресурсы.' },
    relic: { name: 'Реликвия', find: true, desc: 'Древняя вещь первых мореходов. Подберите — она даёт очки престижа.' },
    camp: { name: 'Заброшенный лагерь', find: true, desc: 'Кто-то жил здесь до вас. Король может обыскать лагерь: там бывает сокровище — а бывает и зверь.' },
    lair: { name: 'Логово зверей', find: true, desc: 'Отсюда выходят звери. Король может зачистить логово: при удаче — богатая добыча и логово пустеет, при неудаче выбегает стая из 10 волков. Сторожевая башня рядом держит зверей в норе.' },
  };
  // точка, которую заняла работающая мастерская рядом, добывает больше
  G.NODE_SYN = 0.3;

  // Главное здание: улучшается кнопкой слева внизу. Каждый уровень даёт места, открывает постройки
  // и ускоряет добычу и мастерские (HALL_BONUS за уровень выше первого)
  G.HALL = [
    { name: 'Палатка', cap: 3 },
    { name: 'Хижина', cap: 5, cost: { wood: 20, stone: 10, berries: 10 } },
    { name: 'Дом старосты', cap: 8, cost: { wood: 200, stone: 120, planks: 20, berries: 40 } },
    { name: 'Ратуша', cap: 12, cost: { wood: 1500, stone: 1000, planks: 200, tools: 20, jam: 60, platinum: 20 } },
    { name: 'Цитадель', cap: 18, cost: { planks: 2000, blocks: 1500, ingots: 150, tools: 100, smoked: 200, platinum: 80, beams: 30, columns: 30 } },
  ];
  G.HALL_BONUS = { gather: 0.1, work: 0.1 };
  G.roman = (n) => ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII'][n] || String(n);

  // Здания. near — рядом (в радиусе 2 клеток) должна быть свободная точка одного из типов (мастерская её занимает),
  // nearB — рядом должна стоять одна из построек. recipes — что делает мастерская: рецепт выбирается по тому,
  // у чего она стоит (at — тип точки или постройки)
  G.BUILD_ORDER = ['road', 'house', 'sawmill', 'mason', 'kitchen', 'smokehouse', 'market', 'guard', 'mine', 'forge', 'manor', 'pier', 'tower', 'joinery', 'carver', 'jeweler', 'obelisk'];
  // синергия: мастерскую усиливает её ресурс рядом (лесопилку — роща, каменотёса — глыба…), дома, башни и
  // усадьбы — постройка рядом (вплотную или через клетку). У каждой постройки синергия одна: есть или нет
  G.SYN_MAX = 1;
  G.SYN_RANGE = 2; // синергия считается вплотную и через одну клетку
  // граница разведки: сколько шагов-областей от стартовой можно разведывать при каждом уровне главного здания.
  // I — 2 шага, II и III — доля самого дальнего шага острова, с Ратуши (IV) — весь остров
  G.EXPLORE_LIMIT = [2, 0.45, 0.72, 1, 1];
  // разведка вглубь: рядом с областью (6 клеток) должно стоять столько построек (кроме дорог), чем дальше — тем больше
  G.EXPLORE_NEAR = 6;
  G.exploreNeed = (hops) => (hops <= 1 ? 0 : Math.ceil((hops - 1) / 2));
  const RAW_NODES = ['tree', 'stone', 'gold', 'platinum', 'berry', 'fish', 'crab'];
  // мастерская тратит в 1,5 раза меньше, чем добывает её точка (обе с синергией +30%)
  G.BUILDINGS = {
    hall: { name: 'Главное здание', size: 2, desc: 'Отсюда всё начинается. Улучшайте его кнопкой слева внизу: каждый уровень ускоряет добычу и мастерские. Дороги ведут от него к постройкам.' },
    road: { name: 'Дорога', lvl: 1, cost: { stone: 2 }, desc: 'Протяните или кликните начало и конец — дорога проложится по кратчайшему пути. Без дороги к главному зданию не работают ни постройки, ни жители на ресурсах. С дорогой добыча ещё на 25% быстрее, а жители ходят по ней быстрее.' },
    house: { name: 'Дом', lvl: 1, cost: { wood: 15, stone: 5 }, cap: 2, desc: 'Жильё для новых жителей. Места появятся, когда к дому проведут дорогу. Постройки рядом с туманом нужны, чтобы разведывать дальше.',
      syn: { with: ['house'], per: 0.1, kind: 'arrive', ru: 'жители приходят быстрее на 10%', en: 'settlers arrive 10% faster' } },
    sawmill: {
      name: 'Лесопилка', lvl: 2, cost: { wood: 20, stone: 10 }, near: ['tree'], worker: true,
      recipes: [{ at: 'tree', input: { wood: 2 }, output: { planks: 1 }, time: 6 }],
      syn: { with: ['tree'], per: 0.3, kind: 'speed', ru: 'пилит быстрее на 30%', en: 'saws 30% faster' },
      desc: 'Перерабатывает дерево в доски. Ставится рядом с рощей.',
    },
    mason: {
      name: 'Каменотёс', lvl: 2, cost: { wood: 20, stone: 15 }, near: ['stone'], worker: true,
      recipes: [{ at: 'stone', input: { stone: 2 }, output: { blocks: 1 }, time: 7.5 }],
      syn: { with: ['stone'], per: 0.3, kind: 'speed', ru: 'тешет камень быстрее на 30%', en: 'cuts stone 30% faster' },
      desc: 'Тешет камень в блоки. Ставится рядом с каменной глыбой.',
    },
    kitchen: {
      name: 'Кухня', lvl: 2, cost: { wood: 25, stone: 10 }, near: ['berry', 'fish'], worker: true,
      recipes: [
        { at: 'berry', input: { berries: 2 }, output: { jam: 1 }, time: 5 },
        { at: 'fish', input: { fish: 1, sticks: 1 }, output: { meals: 1 }, time: 8 },
      ],
      syn: { with: ['berry', 'fish'], per: 0.3, kind: 'speed', ru: 'готовит быстрее на 30%', en: 'cooks 30% faster' },
      desc: 'У ягодника варит варенье: 2 ягоды → 1 варенье (3 еды). У рыбного места готовит обеды: 1 рыба + 1 крабовая палочка → 1 обед (9 еды).',
    },
    smokehouse: {
      name: 'Коптильня', lvl: 2, cost: { wood: 25, stone: 10 }, near: ['fish', 'crab'], worker: true,
      recipes: [
        { at: 'fish', input: { fish: 1 }, output: { smoked: 1 }, time: 3 },
        { at: 'crab', input: { crabs: 2 }, output: { sticks: 1 }, time: 7.5 },
      ],
      syn: { with: ['fish', 'crab'], per: 0.3, kind: 'speed', ru: 'коптит быстрее на 30%', en: 'smokes 30% faster' },
      desc: 'У рыбного места коптит рыбу: 1 рыба → 1 копчёная (3 еды). У крабовой отмели делает крабовые палочки: 2 краба → 1 палочка (5 еды).',
    },
    mine: {
      name: 'Шахта', lvl: 3, cost: { wood: 30, stone: 25 }, near: ['gold'], worker: true,
      recipes: [{ at: 'gold', input: { gold: 3 }, output: { ingots: 1 }, time: 10 }],
      syn: { with: ['gold'], per: 0.3, kind: 'speed', ru: 'плавит быстрее на 30%', en: 'smelts 30% faster' },
      desc: 'Переплавляет золото в слитки: 3 золота → 1 слиток. Ставится рядом с золотой жилой.',
    },
    forge: {
      name: 'Кузница', lvl: 3, cost: { stone: 40, blocks: 10, ingots: 3, platinum: 2 }, nearB: ['mine', 'sawmill', 'mason'], worker: true,
      recipes: [
        { at: 'mine', input: { ingots: 1, planks: 1 }, output: { tools: 1 }, time: 10 },
        { at: 'sawmill', input: { planks: 3 }, output: { tools: 1 }, time: 14 },
        { at: 'mason', input: { blocks: 3 }, output: { tools: 1 }, time: 14 },
      ],
      syn: { with: ['mine', 'sawmill', 'mason'], per: 0.3, kind: 'speed', ru: 'куёт быстрее на 30%', en: 'forges 30% faster' },
      desc: 'Делает инструменты из того, что рядом: у шахты — из слитков и досок, у лесопилки — из досок, у каменотёса — из блоков.',
    },
    guard: {
      name: 'Сторожевая башня', lvl: 2, cost: { wood: 30, stone: 25 }, guard: 3, worker: true,
      syn: { with: ['house'], per: 2, kind: 'radius', ru: '+2 к радиусу защиты', en: '+2 to the guard radius' },
      desc: 'Поставьте в башню жителя-лучника: он защищает жителей в радиусе 3 клеток, зверь погибает с одного выстрела. Рядом с логовом не выпускает зверей. На чудовище из катакомб не действует. Нужна дорога.',
    },
    market: {
      name: 'Рынок', lvl: 2, cost: { wood: 40, stone: 20 }, worker: true,
      desc: 'Бартер ресурсов по курсу добычи, у каждого рынка свои настройки. Рядом с ресурсом рынок специализируется на нём: обмен этого ресурса выгоднее и без комиссии. С торговцем меняет сам.',
      syn: { with: RAW_NODES, per: 0.25, kind: 'trade', ru: 'обмен ресурса этой точки выгоднее на 25% и без комиссии', en: 'trading this resource is 25% better and fee-free' },
    },
    pier: {
      name: 'Причал', lvl: 3, cost: { wood: 80, planks: 30, blocks: 10, smoked: 10 }, water: true, pier: true,
      syn: { with: ['fish', 'crab'], per: 0.4, kind: 'loot', ru: 'добыча плаваний больше на 40%', en: 'voyage loot 40% bigger' },
      desc: 'Ставится у моря. Отправьте до 10 жителей в плавание: корабль дождётся команду, уйдёт за горизонт и вернётся с добычей — или не вернётся.',
    },
    manor: { name: 'Усадьба', lvl: 3, cost: { planks: 10, blocks: 8, jam: 5 }, cap: 5, desc: 'Большой каменный дом. Нужна дорога.',
      syn: { with: ['house', 'manor'], per: 2, kind: 'cap', ru: '+2 места', en: '+2 places' } },
    tower: {
      name: 'Башня разведки', lvl: 4, cost: { planks: 15, blocks: 15, tools: 5, smoked: 10, platinum: 3 }, autoclick: 1,
      syn: { with: ['guard'], per: 1, kind: 'scout', ru: '+1 с разведки в секунду', en: '+1 s of scouting per second' },
      desc: 'Дозорные помогают королю: +1 секунда разведки в секунду, пока король на месте. Нужна дорога.',
    },
    joinery: {
      name: 'Столярня', lvl: 4, cost: { planks: 80, blocks: 40, tools: 15, ingots: 10, platinum: 5 }, nearB: ['sawmill'], worker: true,
      recipes: [{ at: 'sawmill', input: { planks: 4, tools: 1 }, output: { beams: 2 }, time: 12 }],
      syn: { with: ['sawmill'], per: 0.3, kind: 'speed', ru: 'работает быстрее на 30%', en: 'works 30% faster' },
      desc: 'Делает балки из досок и инструментов: 4 доски + 1 инструмент → 2 балки. Ставится рядом с лесопилкой.',
    },
    carver: {
      name: 'Камнерезня', lvl: 4, cost: { planks: 40, blocks: 80, tools: 15, ingots: 10, platinum: 5 }, nearB: ['mason'], worker: true,
      recipes: [{ at: 'mason', input: { blocks: 4, tools: 1 }, output: { columns: 2 }, time: 14 }],
      syn: { with: ['mason'], per: 0.3, kind: 'speed', ru: 'работает быстрее на 30%', en: 'works 30% faster' },
      desc: 'Вытёсывает колонны из блоков: 4 блока + 1 инструмент → 2 колонны. Ставится рядом с каменотёсом.',
    },
    jeweler: {
      name: 'Ювелир', lvl: 4, cost: { blocks: 60, ingots: 20, tools: 20, platinum: 10 }, near: ['platinum'], worker: true,
      recipes: [{ at: 'platinum', input: { platinum: 2, ingots: 1 }, output: { jewels: 1 }, time: 20 }],
      syn: { with: ['platinum'], per: 0.3, kind: 'speed', ru: 'работает быстрее на 30%', en: 'works 30% faster' },
      desc: 'Делает украшения из платины и слитков: 2 платины + 1 слиток → 1 украшение. Ставится рядом с платиновой жилой.',
    },
    obelisk: {
      name: 'Обелиск', lvl: 5, size: 2, unique: true, prestige: 0.3, nearHall: 2,
      cost: { wood: 400, stone: 400, gold: 150, smoked: 80, meals: 60, planks: 200, blocks: 200, ingots: 60, tools: 40, platinum: 40, beams: 40, columns: 40, jewels: 20 },
      desc: 'Монумент колонии у главного здания: +30% очков престижа при отплытии. Один на остров, 2×2 клетки, ставится рядом с главным зданием.',
    },
  };
  // какой рецепт у мастерской, стоящей у точки или постройки at
  G.recipeAt = (type, at) => {
    const d = G.BUILDINGS[type];
    return (d && d.recipes && d.recipes.find((r) => r.at === at)) || null;
  };
  // для отплытия: сколько каждого ресурса взять на корабль
  G.VOYAGE_NEED = { wood: 100, stone: 100, gold: 100, platinum: 20, berries: 100, fish: 100, crabs: 50, jam: 50, smoked: 50, sticks: 30, meals: 30, planks: 100, blocks: 100, ingots: 50, tools: 30, beams: 10, columns: 10, jewels: 5 };

  // Улучшения города (выпадающее окно у кнопки «Разведка»): действуют до конца острова.
  // cost — цена первого уровня, каждый следующий дороже в grow раз
  G.UPGRADES = {
    // паутина сверху вниз: pos — [колонка, ряд], ветка открывается, когда у parent есть хоть один уровень
    spyglass: { name: 'Подзорная труба', icon: 'ic_eye', max: 10, cost: { wood: 20, stone: 10 }, grow: 1.8, step: 0.5, pos: [0, 0],
      desc: 'к разведке короля', note: 'Король сам изучает туман быстрее, даже когда вы не кликаете.' },
    axes: { name: 'Острые топоры', icon: 'ic_wood', max: 10, cost: { wood: 30, stone: 20 }, grow: 1.7, pct: 20, pos: [-2, 1], parent: 'spyglass', desc: 'к добыче дерева' },
    carts: { name: 'Тележки', icon: 'ic_planks', max: 10, cost: { stone: 30, planks: 15 }, grow: 1.7, pct: 20, pos: [0, 1], parent: 'spyglass', desc: 'к скорости мастерских' },
    cellars: { name: 'Погреба', icon: 'ic_house', max: 5, cost: { wood: 60, stone: 40, planks: 10 }, grow: 2, pct: -8, pos: [2, 1], parent: 'spyglass', desc: 'к еде на жителя' },
    picks: { name: 'Стальные кирки', icon: 'ic_stone', max: 10, cost: { wood: 30, stone: 30 }, grow: 1.7, pct: 20, pos: [-2.5, 2], parent: 'axes', desc: 'к добыче камня' },
    baskets: { name: 'Плетёные корзины', icon: 'ic_berries', max: 10, cost: { wood: 40, berries: 20 }, grow: 1.7, pct: 20, pos: [-1.5, 2], parent: 'axes', desc: 'к сбору ягод' },
    bellows: { name: 'Кузнечные мехи', icon: 'ic_ingots', max: 10, cost: { stone: 60, planks: 20, gold: 15 }, grow: 1.75, pct: 25, pos: [-0.5, 2], parent: 'carts', desc: 'к скорости шахт и кузниц' },
    pavement: { name: 'Мощёные дороги', icon: 'ic_road', max: 5, cost: { stone: 50, blocks: 10 }, grow: 2, pct: 10, pos: [0.5, 2], parent: 'carts', desc: 'к добыче у дорог' },
    lighthouse: { name: 'Маяк', icon: 'ic_ship', max: 5, cost: { planks: 20, blocks: 15 }, grow: 2, pct: 12, pos: [1.5, 2], parent: 'cellars', desc: 'к скорости прибытия' },
    fair: { name: 'Ярмарка', icon: 'market', max: 4, cost: { gold: 30, planks: 20 }, grow: 2, pct: -4, pos: [2.5, 2], parent: 'cellars', desc: 'к комиссии рынка' },
    sieve: { name: 'Промывочные лотки', icon: 'ic_gold', max: 10, cost: { stone: 40, gold: 10 }, grow: 1.7, pct: 25, pos: [-2.5, 3], parent: 'picks', desc: 'к добыче золота' },
    nets: { name: 'Рыбацкие сети', icon: 'ic_fish', max: 10, cost: { wood: 40, fish: 20 }, grow: 1.7, pct: 20, pos: [-1.5, 3], parent: 'baskets', desc: 'к улову рыбы' },
    cookware: { name: 'Медные котлы', icon: 'ic_jam', max: 10, cost: { planks: 20, ingots: 4 }, grow: 1.7, pct: 20, pos: [-0.5, 3], parent: 'bellows', desc: 'к скорости кухонь и коптилен' },
    boots: { name: 'Сапоги короля', icon: 'ic_boot', max: 5, cost: { wood: 40, planks: 15 }, grow: 1.9, pct: 15, pos: [0.5, 3], parent: 'pavement', desc: 'к скорости короля', note: 'Король быстрее доходит до тумана, лагерей и логов.' },
    bows: { name: 'Тисовые луки', icon: 'ic_guard', max: 2, cost: { wood: 80, planks: 30, tools: 3 }, grow: 2.5, step: 1, unit: ['клетка', 'tile'], pos: [1.5, 3], parent: 'lighthouse', desc: 'к радиусу сторожевых башен' },
    scales: { name: 'Точные весы', icon: 'ic_market', max: 5, cost: { gold: 30, planks: 20 }, grow: 1.9, pct: 25, pos: [2.5, 3], parent: 'fair', desc: 'к скорости авто-обмена на рынке' },
    drills: { name: 'Буры', icon: 'ic_platinum', max: 10, cost: { stone: 80, ingots: 6, tools: 2 }, grow: 1.75, pct: 20, pos: [-2.5, 4], parent: 'sieve', desc: 'к добыче платины' },
    traps: { name: 'Крабовые ловушки', icon: 'ic_crabs', max: 10, cost: { wood: 40, crabs: 20 }, grow: 1.7, pct: 20, pos: [-1.5, 4], parent: 'nets', desc: 'к улову крабов' },
    whetstone: { name: 'Точильный камень', icon: 'ic_tools', max: 10, cost: { blocks: 40, tools: 4, platinum: 2 }, grow: 1.8, pct: 20, pos: [-0.5, 4], parent: 'cookware', desc: 'к скорости мастерских IV уровня' },
    torches: { name: 'Факелы', icon: 'ic_torch', max: 4, cost: { wood: 40, berries: 30 }, grow: 2, pct: -10, pos: [1.5, 4], parent: 'bows', desc: 'к опасности катакомб' },
  };

  // Баланс
  G.BAL = {
    startRes: { wood: 30, stone: 30, berries: 30 }, // камень — на первые дороги к ресурсам
    startPop: 2,
    callBase: 10,
    callQuad: 0.3, // цена жителя: 10 + 0.3·n² еды — растёт плавно, без миллионов
    exploreBase: 2,
    exploreLand: 0.3,
    exploreWater: 0.03,
    exploreGrowth: 1.5, // к последней области цена вырастает в 2,5 раза (на любом размере острова)
    exploreHop: 0.4, // +40% за каждый шаг от стартовой области
    islandGrowth: 0.6, // каждый следующий остров: туман гуще
    kingRate: 1, // король сам разведывает: секунд разведки в секунду
    clickRate: 6, // кликов в секунду, не больше — чаще король не успевает
    gatherSec: 2, // клик по ресурсу даёт столько секунд работы жителя на нём
    workStep: 0.2, // клик по мастерской — такая доля одного цикла переработки
    roadBonus: 0.25,
    fedBonus: 0.5,
    foodPerResident: 0.04, // каждый житель ест еду (единиц сытости в секунду)
    hungerMult: 0.5, // без еды все работают вдвое медленнее
    arrivalTime: 30, // секунд на прибытие одного жителя
    marketFee: 0.2, // рынок забирает 20% при обмене
    marketSpeed: 3, // авто-обмен: «секунд труда» в секунду на один рынок с торговцем
    critMult: 5,
    pickBase: 8,
    pickGrowth: 1.8,
    refund: 0.5,
    voyageNeed: 100, // чтобы отплыть: по 100 каждого ресурса
    caveMonster: 0.2, // доля катакомб, где спит чудовище
    pierMax: 10, // жителей в одном плавании
    lairEvery: 110, // логово выпускает зверя примерно раз в столько секунд
    lairClear: 15, // король зачищает логово столько секунд
    lairWin: 0.55, // шанс удачной зачистки
    wolves: 10, // при неудаче из логова выбегает стая
    lairRetry: 60, // после неудачи логово можно атаковать снова через столько секунд
    kingSpeed: 44, // скорость короля (пикселей в секунду)
    bridgeWood: 5, // мост через реку: дерева за клетку
    pirates: 0.08, // скрытый шанс, что вместо своих вернутся пираты
  };

  // Паутина навыков престижа. pos — координаты в «узлах» относительно центра.
  // Цена уровня: base · (кольцо) · grow^уровень. Дальние кольца открываются только после нескольких колонизированных
  // островов (isl), а на концах веток — пары ключевых навыков: можно взять только один из двух (excl).
  // Чтобы изучить всё, нужно около десяти островов
  G.SKILLS = {
    start: { name: 'Начало пути', icon: 'star', max: 1, cost: [1], pos: [0, 0], links: ['click', 'prod', 'settle', 'explore'],
      desc: 'Первый шаг капитана. +1 секунда разведки за клик и открывает паутину навыков.' },

    // — Король: разведка, скорость, охота
    click: { name: 'Ускорение Короля', icon: 'hand', max: 25, base: 1, grow: 1.2, pos: [0, -1.15], links: ['crit', 'tireless'],
      desc: 'Каждый клик по туману сокращает разведку ещё на 1 секунду за уровень.' },
    crit: { name: 'Удар кузнеца', icon: 'hammer', max: 10, base: 2, grow: 1.25, pos: [-0.85, -2], links: ['temper', 'legacy', 'stride'],
      desc: '+3% шанс критического клика (×5) за уровень.' },
    temper: { name: 'Закалка', icon: 'hammer', max: 10, base: 2, grow: 1.3, pos: [-1.2, -3], links: [],
      desc: '+2 к множителю критического клика за уровень.' },
    tireless: { name: 'Неутомимость', icon: 'eye', max: 20, base: 2, grow: 1.2, pos: [0.85, -2], links: ['masters', 'spelunk', 'stride'],
      desc: 'Король сам разведывает быстрее: +0.5 секунды разведки в секунду за уровень.' },
    stride: { name: 'Скороход', icon: 'boot', max: 10, base: 2, grow: 1.25, pos: [0, -2.85], links: ['hunter'],
      desc: 'Король ходит на 10% быстрее за уровень — быстрее добирается до тумана, лагерей и логов.' },
    hunter: { name: 'Охотник', icon: 'lair', max: 5, base: 3, grow: 1.4, pos: [0, -3.9], links: ['conqueror', 'champion'],
      desc: 'Зачистка логова удаётся на 5% чаще за уровень.' },
    conqueror: { name: 'Завоеватель', icon: 'map', max: 1, cost: [60], key: true, excl: 'champion', pos: [-0.62, -4.85], links: [],
      desc: 'Ключевой навык (вместо «Защитника»): разведка на 30% дешевле, король разведывает на 2 с/с быстрее.' },
    champion: { name: 'Защитник', icon: 'guard', max: 1, cost: [60], key: true, excl: 'conqueror', pos: [0.62, -4.85], links: [],
      desc: 'Ключевой навык (вместо «Завоевателя»): зачистка логова +30% к удаче, при неудаче выбегает вдвое меньше волков.' },
    spelunk: { name: 'Спелеологи', icon: 'torch', max: 10, base: 2, grow: 1.25, pos: [1.2, -3], links: [],
      desc: 'В катакомбах опасность ниже на 5%, а добыча больше на 15% за уровень.' },

    // — Добыча и мастерские
    prod: { name: 'Трудолюбие', icon: 'gear', max: 25, base: 1, grow: 1.2, pos: [1.15, 0], links: ['lumber', 'quarry', 'fishing'],
      desc: '+10% ко всей добыче за уровень.' },
    lumber: { name: 'Лесоруб', icon: 'wood', max: 20, base: 2, grow: 1.2, pos: [2, -0.85], links: ['masters'],
      desc: '+25% к добыче дерева за уровень.' },
    quarry: { name: 'Каменщик', icon: 'stone', max: 20, base: 2, grow: 1.2, pos: [2.3, 0], links: ['prospector', 'trade'],
      desc: '+25% к добыче камня за уровень.' },
    prospector: { name: 'Старатель', icon: 'gold', max: 20, base: 2, grow: 1.2, pos: [3.3, 0], links: ['refiner'],
      desc: '+25% к добыче золота за уровень.' },
    refiner: { name: 'Платинщик', icon: 'platinum', max: 10, base: 3, grow: 1.3, pos: [4.3, 0], links: ['abundance', 'artisans'],
      desc: '+25% к добыче платины за уровень.' },
    abundance: { name: 'Изобилие', icon: 'berries', max: 1, cost: [80], key: true, excl: 'artisans', pos: [5.2, -0.6], links: [],
      desc: 'Ключевой навык (вместо «Ремесленников»): вся добыча на ресурсах +50%.' },
    artisans: { name: 'Ремесленники', icon: 'planks', max: 1, cost: [80], key: true, excl: 'abundance', pos: [5.2, 0.6], links: [],
      desc: 'Ключевой навык (вместо «Изобилия»): все мастерские работают на 50% быстрее.' },
    fishing: { name: 'Кормилец', icon: 'food', max: 20, base: 2, grow: 1.2, pos: [2, 0.85], links: ['carpenter', 'cook'],
      desc: '+25% к сбору ягод, улову рыбы и крабов за уровень.' },
    masters: { name: 'Мастера', icon: 'planks', max: 20, base: 3, grow: 1.2, pos: [1.9, -1.9], links: ['trade', 'toolsmith'],
      desc: '+20% к скорости переработки за уровень.' },
    toolsmith: { name: 'Инструментальщик', icon: 'tools', max: 10, base: 3, grow: 1.25, pos: [2.95, -2.45], links: [],
      desc: 'Кузница, столярня, камнерезня и ювелир работают на 15% быстрее за уровень.' },
    trade: { name: 'Торговые связи', icon: 'ingots', max: 4, base: 2, grow: 1.5, pos: [3.15, -1], links: ['merchant'],
      desc: 'Рынок берёт на 1% меньше за уровень. Вместе с Ярмаркой комиссия доходит до 0%.' },
    merchant: { name: 'Купец', icon: 'market', max: 5, base: 3, grow: 1.35, pos: [4.15, -1.55], links: [],
      desc: 'Обмен по специализации рынка ещё на 10% выгоднее за уровень.' },
    cook: { name: 'Повара', icon: 'meals', max: 10, base: 2, grow: 1.25, pos: [3, 1.55], links: ['feast'],
      desc: 'Обеды бодрят сильнее: ещё +10% к скорости сытых жителей за уровень.' },
    feast: { name: 'Пиршество', icon: 'jam', max: 10, base: 3, grow: 1.25, pos: [4.05, 1.85], links: [],
      desc: 'Кухни и коптильни работают на 15% быстрее за уровень.' },

    // — Поселение: жители, дома, стройка, море
    settle: { name: 'Гостеприимство', icon: 'person', max: 10, base: 1, grow: 1.25, pos: [0, 1.15], links: ['spacious', 'carpenter', 'boats'],
      desc: '−6% к стоимости жителей за уровень.' },
    spacious: { name: 'Просторные дома', icon: 'house', max: 10, base: 2, grow: 1.3, pos: [-0.85, 2], links: ['pioneers', 'stock'],
      desc: '+1 место в каждом доме (+2 в усадьбе) за уровень.' },
    carpenter: { name: 'Плотник', icon: 'planks', max: 10, base: 2, grow: 1.25, pos: [0.85, 2], links: ['roads', 'found'],
      desc: '−5% к стоимости зданий за уровень.' },
    roads: { name: 'Дорожник', icon: 'road', max: 10, base: 2, grow: 1.25, pos: [1.4, 2.9], links: ['pavers'],
      desc: 'Ресурсы рядом с дорогой от главного здания добываются быстрее (база +25%). +10% к этому бонусу за уровень.' },
    boats: { name: 'Быстрые лодки', icon: 'ship', max: 10, base: 1, grow: 1.25, pos: [0, 2.45], links: ['thrift', 'mariners'],
      desc: 'Новые жители приплывают на 10% быстрее за уровень.' },
    mariners: { name: 'Мореходы', icon: 'ship', max: 10, base: 2, grow: 1.3, pos: [0.95, 3.85], links: ['navigator'],
      desc: 'Плавания с причала: опасность ниже на 5%, добыча больше на 15% за уровень.' },
    navigator: { name: 'Штурман', icon: 'map', max: 5, base: 3, grow: 1.35, pos: [1.9, 4.45], links: [],
      desc: 'Плавания с причала короче на 10% за уровень.' },
    pioneers: { name: 'Первопроходцы', icon: 'person', max: 10, base: 3, grow: 1.3, pos: [-1.4, 2.9], links: ['archers'],
      desc: '+1 житель в начале каждого нового острова за уровень.' },
    archers: { name: 'Лучники', icon: 'guard', max: 3, base: 4, grow: 1.5, pos: [-2.05, 3.75], links: ['tamer'],
      desc: '+1 к радиусу защиты сторожевых башен за уровень.' },
    tamer: { name: 'Укротитель', icon: 'lair', max: 5, base: 3, grow: 1.35, pos: [-2.75, 4.55], links: [],
      desc: 'Звери выходят из логов на 15% реже за уровень.' },
    thrift: { name: 'Бережливость', icon: 'smoked', max: 10, base: 2, grow: 1.25, pos: [0, 3.5], links: ['founder', 'metropolis'],
      desc: 'Жители едят на 5% меньше за уровень.' },
    founder: { name: 'Основатель', icon: 'person', max: 1, cost: [70], key: true, excl: 'metropolis', pos: [-0.6, 4.5], links: [],
      desc: 'Ключевой навык (вместо «Столицы»): жители дешевле на 30% и приплывают на 30% быстрее.' },
    metropolis: { name: 'Столица', icon: 'house', max: 1, cost: [70], key: true, excl: 'founder', pos: [0.6, 4.5], links: [],
      desc: 'Ключевой навык (вместо «Основателя»): +2 места в каждом доме и усадьбе.' },
    found: { name: 'Фундамент', icon: 'house', max: 2, cost: [5, 25], pos: [2.35, 2.25], links: ['architect'],
      desc: 'Новый остров начинается сразу с Хижины, на втором уровне — с Дома старосты.' },
    architect: { name: 'Зодчий', icon: 'columns', max: 6, base: 3, grow: 1.3, pos: [3.4, 2.75], links: [],
      desc: 'Постройки IV и V уровня и улучшения главного здания дешевле на 5% за уровень.' },
    pavers: { name: 'Мостовщики', icon: 'road', max: 1, cost: [2], pos: [2.5, 3.45], links: [],
      desc: 'Дорога стоит 1 камень за клетку вместо 2.' },

    // — Наследие: разведка, находки, престиж
    explore: { name: 'Картограф', icon: 'map', max: 15, base: 1, grow: 1.22, pos: [-1.15, 0], links: ['stock', 'finds'],
      desc: '−5% к стоимости разведки за уровень.' },
    stock: { name: 'Запасливость', icon: 'wood', max: 10, base: 1, grow: 1.3, pos: [-2, 0.85], links: ['wind'],
      desc: '+100% стартовых ресурсов на новом острове за уровень.' },
    wind: { name: 'Попутный ветер', icon: 'map', max: 5, base: 3, grow: 1.5, pos: [-3, 1.2], links: ['sight'],
      desc: 'На новом острове сразу открыта ещё одна соседняя область за уровень.' },
    finds: { name: 'Находки', icon: 'question', max: 20, base: 1, grow: 1.22, pos: [-2, -0.85], links: ['legacy'],
      desc: 'Каждая открытая область приносит +5 дерева, камня и ягод за уровень.' },
    sight: { name: 'Зоркость', icon: 'eye', max: 1, cost: [4], pos: [-3.35, -0.5], links: ['chronicle', 'ancestry'],
      desc: 'Сквозь туман соседних областей видны спрятанные ресурсы.' },
    chronicle: { name: 'Летописец', icon: 'star', max: 1, cost: [90], key: true, excl: 'ancestry', pos: [-4.35, -1.05], links: [],
      desc: 'Ключевой навык (вместо «Родословной»): +5% очков престижа за каждый колонизированный остров (до +50%).' },
    ancestry: { name: 'Родословная', icon: 'hall', max: 1, cost: [90], key: true, excl: 'chronicle', pos: [-4.35, 0.05], links: [],
      desc: 'Ключевой навык (вместо «Летописца»): каждый остров начинается с +300 дерева, камня и ягод и с 10 платины.' },
    legacy: { name: 'Наследие', icon: 'star', max: 20, base: 2, grow: 1.22, pos: [-2.1, -1.95], links: ['sight', 'monument'],
      desc: '+10% очков престижа за уровень.' },
    monument: { name: 'Величие обелиска', icon: 'star', max: 10, base: 1, grow: 1.3, pos: [-2.45, -3.05], links: [],
      desc: 'Обелиск даёт ещё +10% очков престижа за уровень.' },
  };
  // дальние кольца и ключевые навыки открываются после колонизации нескольких островов
  G.SKILL_ISLANDS = (id) => {
    const s = G.SKILLS[id], ring = G.SKILL_RING[id];
    if (s.key) return 6;
    return ring >= 4 ? 4 : ring >= 3 ? 2 : 0;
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
  G.RING_MULT = [1, 1, 2, 3, 5, 8];
  G.skillCost = function (id, lvl) {
    const s = G.SKILLS[id];
    const base = s.cost ? s.cost[Math.min(lvl, s.cost.length - 1)] : s.base * Math.pow(s.grow || 1.2, lvl);
    return Math.max(1, Math.round(base * (s.key ? 1 : G.RING_MULT[G.SKILL_RING[id]] || 24)));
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
