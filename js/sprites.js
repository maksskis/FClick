// Пиксель-арт: палитра, спрайты из строк, иконки
(function () {
  const G = (window.G = window.G || {});

  // Монохромная палитра для построек + цветные краски только для ресурсов
  const PAL = {
    k: '#0b0b0b', w: '#f2f0ea', W: '#cfcdc7', g: '#9a9893', d: '#5e5c58', D: '#34332f',
    L: '#8fd18a', G: '#4fa055', H: '#2e6b37', h: '#1d4524',
    b: '#9a6a44', B: '#6a4528', n: '#3a2616', p: '#e8d8b0', P: '#b09a70',
    r: '#ee5a52', R: '#a8312c', y: '#ffd04a', Y: '#c08a1e',
    t: '#c9d3df', s: '#8d98a6', S: '#5a6472',
    u: '#6fb0ee', U: '#2f6aa8', c: '#d8e8f4', o: '#ff9a3c', l: '#ffcf6e', v: '#a98ae6',
  };
  G.PAL = PAL;

  const S = {};

  // ---------- ресурсные точки (цветные)
  S.node_tree = [
    '................',
    '....kkkkkkk.....',
    '...kLLGGGGGk....',
    '..kLLGGGGGGHk...',
    '.kLLGGGGGGGGHk..',
    '.kLGGGGLGGGGHk..',
    'kLGGGGLLGGGGGHk.',
    'kGGGGGGGGGGGHHk.',
    'kGGGGGGGGGGHHHk.',
    'kHGGGGGGGGHHHhk.',
    '.kHHGGGGHHHHhk..',
    '..kkHHHHHhhkk...',
    '....kkkbBkk.....',
    '......kbBk......',
    '.....kbbBBk.....',
    '.....kkkkkk.....',
  ];

  S.node_stone = [
    '................',
    '................',
    '.....kkkkk......',
    '....kttttsk.....',
    '...kttssssskk...',
    '..ktssssssSSk...',
    '..ktsssssSSSk...',
    '.ktssssSSSSSkkk.',
    '.ktsssSSSSSktssk',
    '.kssSSSSSSktsssk',
    '.kSSSSSSSSktsSSk',
    '..kSSSSSSSkssSSk',
    '...kkkkkkkkSSSk.',
    '..........kkkk..',
    '................',
    '................',
  ];

  S.node_gold = [
    '...........w....',
    '..........wyw...',
    '.....kkkkk.w....',
    '....kddddgk.....',
    '...kdyyddddkk...',
    '..kddyyydddgk...',
    '..kdddyddyydk...',
    '.kddddddyyyDkkk.',
    '.kdyyddDDDDkdyDk',
    '.kdyyyDDyyDkyyDk',
    '.kDdyDDDyyDkdDDk',
    '..kDDDDDDDkdDDDk',
    '...kkkkkkkkkkkk.',
    '................',
    '................',
    '................',
  ];

  S.node_berry = [
    '................',
    '................',
    '................',
    '.....kkkkkk.....',
    '...kkGGLLGGkk...',
    '..kGGrGGGGrGGk..',
    '.kGLrRGGLGRrGGk.',
    '.kGGGGGrGGGGLGk.',
    'kGGrGGrRGGrGGGHk',
    'kGLRGGGGGGRGGrHk',
    'kHGGGLGrGGGGGRHk',
    '.kHGGGGRGGrGHHk.',
    '..kHHHGGGGHHHk..',
    '...kkkHHHHkkk...',
    '......kkkk......',
    '................',
  ];

  S.node_fish = [
    '................',
    '................',
    '.....uuuuuu.....',
    '...uu......uu...',
    '..u..........u..',
    '................',
    '......kkkkk.....',
    '....kkcccccck.kk',
    '...kcckcccccckck',
    '...kccccccccccck',
    '....kkUUUUUUk.kk',
    '......kkkkkk....',
    '................',
    '..u..........u..',
    '...uu......uu...',
    '.....uuuuuu.....',
  ];

  // ---------- постройки (белые и серые)
  S.hall3 = [
    '..........d.....',
    '..........dwwwk.',
    '..........dwwwk.',
    '..........dkkk..',
    '...kkkkkkkdkk...',
    '..kWgggggggggk..',
    '.kWggggggggggDk.',
    'kWgggggggggggDDk',
    'kkkkkkkkkkkkkkkk',
    '.kwwwwwwwwwwwwk.',
    '.kwkkwwwwwwkkwk.',
    '.kwkkwwkkkwkkwk.',
    '.kwwwwwkDkwwwwk.',
    '.kWWWWWkDkWWWWk.',
    '.kkkkkkkkkkkkkk.',
    '................',
  ];

  // уровни главного здания: I палатка, II хижина, III дом старосты, IV ратуша, V цитадель
  S.hall1 = [
    '................',
    '................',
    '................',
    '.......dd.......',
    '.......kk.......',
    '......kwWk......',
    '.....kwwWWk.....',
    '....kwwwWWWk....',
    '...kwwwwWWWWk...',
    '..kwwwwkkWWWWk..',
    '.kwwwwkkkkWWWWk.',
    'kwwwwkkkkkkWWWWk',
    'kkkkkkkkkkkkkkkk',
    '................',
    '................',
    '................',
  ];

  S.hall2 = [
    '................',
    '................',
    '................',
    '................',
    '......kkkk......',
    '.....kggggk.....',
    '....kggggggk....',
    '...kggggggggk...',
    '..kkkkkkkkkkkk..',
    '...kWgWWgWWgk...',
    '...kWgkkgWWgk...',
    '...kWgkkgWdgk...',
    '...kWgWWgWdgk...',
    '...kkkkkkkkkk...',
    '................',
    '................',
  ];

  S.hall4 = [
    '.......d........',
    '.......dww......',
    '......kkkk......',
    '.....kwwwWk.....',
    '.....kwkkWk.....',
    '..kkkkwkkWkkkk..',
    '.kggggwwwWggggk.',
    'kggggkkkkkkggggk',
    'kkkkkkkkkkkkkkkk',
    '.kwwwwwwwwwwwwk.',
    '.kwkkwkkkkwkkwk.',
    '.kwkkwkDDkwkkwk.',
    '.kwwwwkDDkwwwwk.',
    '.kWWWWkDDkWWWWk.',
    '.kkkkkkkkkkkkkk.',
    '................',
  ];

  S.hall5 = [
    '................',
    '.......d........',
    '.......dww......',
    '.k.k.k.d.k.k.k..',
    '.kkkkkkkkkkkkk..',
    '.kwwwwwwwwwwWk..',
    '.kwkkwwwwwkkWk..',
    '.kwkkwwwwwkkWk..',
    '.kwwwwkkkwwwWk..',
    'kkkkkkkkkkkkkkk.',
    'kwWwWwkDkwWwWWk.',
    'kwWwWwkDkwWwWWk.',
    'kwwwwwkDkwwwwWk.',
    'kWWWWWkDkWWWWWk.',
    'kkkkkkkkkkkkkkk.',
    '................',
  ];

  S.node_cave = [
    '................',
    '................',
    '................',
    '......kkkk......',
    '....kkddddkk....',
    '...kdggddgddk...',
    '..kdggdddddgdk..',
    '..kgddkkkkddgk..',
    '.kgddkkkkkkddgk.',
    '.kgdkkkvvkkkdgk.',
    'kgddkkvkkvkkdddk',
    'kgddkkkkkkkkdgdk',
    'kddDkkkkkkkkDddk',
    'kkkkkkkkkkkkkkkk',
    '................',
    '................',
  ];

  S.market = [
    '................',
    '................',
    '................',
    '.kkkkkkkkkkkkkk.',
    'kwwggwwggwwggwwk',
    'kwwggwwggwwggwwk',
    '.kkkkkkkkkkkkkk.',
    '..kd........dk..',
    '..kd.kk..kk.dk..',
    '..kdkbbkkyykdk..',
    '.kkkkkkkkkkkkkk.',
    '.kWWWWWWWWWWWWk.',
    '.kWgWWgWWgWWgWk.',
    '.kWWWWWWWWWWWWk.',
    '.kkkkkkkkkkkkkk.',
    '................',
  ];

  // развалины обрушившихся катакомб — того же цвета, что каменная глыба
  S.node_ruins = [
    '................',
    '................',
    '................',
    '..kkkk.....kkk..',
    '..ktsk....ktsk..',
    '..ksSk....ksSk..',
    '..ksSk....kSSk..',
    '..kSSk.kkkkkkk..',
    '..kkkkktssSk....',
    '.kkts.ksSSSkkk..',
    'ktsSskSSSSktsSk.',
    'kSSSSkkkkkkSSSk.',
    '.kkkk......kkk..',
    '................',
    '................',
    '................',
  ];

  S.house = [
    '................',
    '................',
    '................',
    '.......kk.......',
    '......kggk......',
    '.....kgggDk.....',
    '....kgggggDk....',
    '...kgggggggDk...',
    '..kkkkkkkkkkkk..',
    '...kwwwwwwwwk...',
    '...kwkkwwwwwk...',
    '...kwkkwwkkwk...',
    '...kwwwwwDDwk...',
    '...kWWWWWDDWk...',
    '...kkkkkkkkkk...',
    '................',
  ];

  S.manor = [
    '................',
    '...........kk...',
    '......kkkkkkdk..',
    '.....kggggggdk..',
    '....kgggggggggk.',
    '...kgggggggggDDk',
    '..kkkkkkkkkkkkkk',
    '..kwwwwwwwwwwwk.',
    '..kwkkwwkkwwkkk.',
    '..kwkkwwkkwwkkk.',
    '..kkkkkkkkkkkkk.',
    '..kWWWWWWWWWWWk.',
    '..kWkkWWWkkkWWk.',
    '..kWkkWWWkDkWWk.',
    '..kWWWWWWkDkWWk.',
    '..kkkkkkkkkkkkk.',
  ];

  S.sawmill = [
    '................',
    '................',
    '................',
    '..kkkkkkkkkkkk..',
    '.kggggggggggggk.',
    'kggggggggggggggk',
    'kkkkkkkkkkkkkkkk',
    '.kw....kk....wk.',
    '.kw...kWWk...wk.',
    '.kw..kWkkWk..wk.',
    '.kw..kWkkWk..wk.',
    '.kw...kWWk...wk.',
    '.kwkkkkkkkkkkwk.',
    '.kwkbbbbbbbbkwk.',
    '.kwkBBBBBBBBkwk.',
    '.kkkkkkkkkkkkkk.',
  ];

  S.mason = [
    '................',
    '................',
    '................',
    '....kkkkk.......',
    '...kgggggk......',
    '..kgggggggk.....',
    '.kkkkkkkkkkk....',
    '..kwwwwwwwk.....',
    '..kwkkwwwwk.....',
    '..kwkkwwkwkkkkk.',
    '..kwwwwwDwktsSk.',
    '..kwwwwwDwktsSk.',
    '..kWWWWWDWkkkkkk',
    '..kkkkkkkkktssSk',
    '..........kSSSSk',
    '..........kkkkkk',
  ];

  S.kitchen = [
    '................',
    '................',
    '..........kk....',
    '..........kdk...',
    '......kkkkkdk...',
    '.....kgggggdk...',
    '....kgggggggDk..',
    '...kgggggggggDk.',
    '..kkkkkkkkkkkkkk',
    '...kwwwwwwwwwk..',
    '...kwkokwwkkwk..',
    '...kwkokwwDDwk..',
    '...kwkkkwwDDwk..',
    '...kWWWWWWDDWk..',
    '...kkkkkkkkkkk..',
    '................',
  ];

  S.mine = [
    '................',
    '................',
    '................',
    '.....kkkkkk.....',
    '...kkggggggkk...',
    '..kgggggggggdk..',
    '.kggggkkkkggddk.',
    '.kgggkbbbbkgddk.',
    'kgggkbkkkkbkgddk',
    'kggdkbkkkkbkdddk',
    'kgddkbkkykbkdddk',
    'kdddkbkkkkbkdDDk',
    'kkkkkbkkkkbkkkkk',
    '................',
    '................',
    '................',
  ];

  S.tower = [
    '................',
    '................',
    '......kkkk......',
    '.....kwwwwk.....',
    '....kkkkkkkk....',
    '....kgdgdgdk....',
    '....kkkkkkkk....',
    '.....kwwwWk.....',
    '.....kwwwWk.....',
    '.....kwkkWk.....',
    '.....kwkkWk.....',
    '.....kwwwWk.....',
    '.....kwwwWk.....',
    '....kwwwwWWk....',
    '....kwwwwWWk....',
    '...kkkkkkkkkk...',
  ];

  S.obelisk = [
    '................',
    '.......kk.......',
    '......kwWk......',
    '......kwWk......',
    '.....kwwWgk.....',
    '.....kwkWgk.....',
    '.....kwwWgk.....',
    '.....kwkWgk.....',
    '.....kwwWgk.....',
    '.....kwwWgk.....',
    '....kwwwWggk....',
    '....kwwwWggk....',
    '...kkkkkkkkkk...',
    '...kWWWWggggk...',
    '...kkkkkkkkkk...',
    '................',
  ];

  S.tool_hand = [
    '................',
    '......kk........',
    '.....kwwk.......',
    '.....kwwk.......',
    '.....kwwkkk.....',
    '.....kwwkwwkk...',
    '..kk.kwwkwwkwk..',
    '.kwwkkwwwwwkwwk.',
    '.kwwwkwwwwwwwwk.',
    '..kwwwwwwwwwwwk.',
    '...kwwwwwwwwwk..',
    '...kwwwwwwwwwk..',
    '....kwwwwwwwk...',
    '.....kwwwwwk....',
    '.....kkkkkkk....',
    '................',
  ];

  S.tool_demolish = [
    '................',
    '...kkkkkk.......',
    '..kssssssk......',
    '..ktttsSSk......',
    '..kkkbkkkk......',
    '.....bk.........',
    '.....bbk........',
    '......bk........',
    '......bbk..kk.kk',
    '.......bk.krrkrk',
    '.......bbkkrrrrk',
    '........bk.krrk.',
    '........bkkrrrrk',
    '.........kkrkkrk',
    '...........k..k.',
    '................',
  ];

  S.tool_road = [
    '................',
    '................',
    '......kddk......',
    '......kdgk......',
    '......kddk......',
    '......kgdk......',
    '......kddk......',
    '.kkkkkkdgkkkkkk.',
    '.kddgddddddgddk.',
    '.kdddgdddgdddgk.',
    '.kkkkkkddkkkkkk.',
    '......kdgk......',
    '......kddk......',
    '......kgdk......',
    '......kddk......',
    '................',
  ];

  // иконки ресурсов и прочего 8×8
  S.ic_wood = [
    '........',
    '.kkkkkk.',
    'kbbbbbpk',
    'kBBBBBPk',
    '.kkkkkkk',
    'kbbbbbpk',
    'kBBBBBPk',
    '.kkkkkk.',
  ];
  S.ic_stone = [
    '........',
    '...kkk..',
    '..ktssk.',
    '.ktsssSk',
    '.ksssSSk',
    'kssSSSSk',
    'kSSSSSk.',
    '.kkkkk..',
  ];
  S.ic_gold = [
    '..kkkk..',
    '.kyyyyk.',
    'kywyyyYk',
    'kyyYYyYk',
    'kyyyyyYk',
    'kyyYyYYk',
    '.kYYYYk.',
    '..kkkk..',
  ];
  S.ic_food = [
    '....h...',
    '...hG...',
    '..kkkk..',
    '.krrwrk.',
    'krrrrrRk',
    'krrrrRRk',
    '.kRRRRk.',
    '..kkkk..',
  ];
  S.ic_planks = [
    '........',
    'kkkkkkkk',
    'kbbbbbpk',
    'kkkkkkkk',
    'kbbbbbpk',
    'kkkkkkkk',
    'kBBBBBPk',
    'kkkkkkkk',
  ];
  S.ic_blocks = [
    '........',
    'kkkkkkk.',
    'kttstsk.',
    'kssSkSSk',
    'kkkkkkkk',
    'ktsskstk',
    'kSSSkSSk',
    'kkkkkkkk',
  ];
  S.ic_meals = [
    '..W..W..',
    '...W..W.',
    '..W..W..',
    'kkkkkkkk',
    'kooyoook',
    'kbbbbbbk',
    '.kBBBBk.',
    '..kkkk..',
  ];
  S.ic_ingots = [
    '........',
    '..kkkkk.',
    '.kywyyYk',
    'kkkkkkYk',
    'kywyyYkk',
    'kyyyyYk.',
    'kkkkkkk.',
    '........',
  ];
  S.ic_person = [
    '...ww...',
    '..wwww..',
    '...ww...',
    '.wwwwww.',
    'w.wwww.w',
    '..wwww..',
    '..w..w..',
    '.ww..ww.',
  ];
  S.ic_star = [
    '...ww...',
    '...ww...',
    'wwwwwwww',
    '.wwwwww.',
    '..wwww..',
    '.ww..ww.',
    '.w....w.',
    '........',
  ];
  S.ic_map = [
    'kkkkkkkk',
    'kppPppPk',
    'kpPrPpPk',
    'kppPrPpk',
    'kpPpPrPk',
    'kppPppPk',
    'kkkkkkkk',
    '........',
  ];
  S.ic_eye = [
    '........',
    '..wwww..',
    '.w....w.',
    'w..kk..w',
    'w..kk..w',
    '.w....w.',
    '..wwww..',
    '........',
  ];
  S.ic_gear = [
    '...ww...',
    '.w.ww.w.',
    '..wwww..',
    'www..www',
    'www..www',
    '..wwww..',
    '.w.ww.w.',
    '...ww...',
  ];
  S.ic_hammer = [
    '.kkkkk..',
    'kttsSSk.',
    '.kkbkk..',
    '...bk...',
    '...bk...',
    '...bk...',
    '...bk...',
    '...kk...',
  ];
  S.ic_hand = [
    '...ww...',
    '...ww...',
    '...wwww.',
    'w..wwwww',
    'ww.wwwww',
    '.wwwwwww',
    '..wwwww.',
    '...www..',
  ];
  S.ic_house = [
    '...kk...',
    '..kggk..',
    '.kgggDk.',
    'kkkkkkkk',
    '.kwwwwk.',
    '.kwkwwk.',
    '.kwwkwk.',
    '.kkkkkk.',
  ];
  S.ic_road = [
    '..kddk..',
    '..kdgk..',
    '..kddk..',
    'kkkddkkk',
    'kdgddgdk',
    'kkkddkkk',
    '..kgdk..',
    '..kddk..',
  ];
  S.ic_ship = [
    '...w....',
    '...ww...',
    '...www..',
    '...wwww.',
    '...w....',
    'kkkkkkkk',
    '.kbbbbk.',
    '..kkkk..',
  ];
  S.ic_question = [
    '..www...',
    '.w...w..',
    '.....w..',
    '....w...',
    '...w....',
    '...w....',
    '........',
    '...w....',
  ];
  // значок «здесь кто-то есть» — квадратное личико
  S.mk_face = [
    'kkkkkkk',
    'kwwwwwk',
    'kwkwkwk',
    'kwwwwwk',
    'kwkkkwk',
    'kwwwwwk',
    'kkkkkkk',
  ];
  // значок «нет дороги»
  S.mk_noroad = [
    'kkkkkkk',
    'krkkkrk',
    'kkrkrkk',
    'kkkrkkk',
    'kkrkrkk',
    'krkkkrk',
    'kkkkkkk',
  ];
  S.ic_alert = [
    '..kkk...',
    '..kok...',
    '..kok...',
    '..kok...',
    '..kkk...',
    '..kok...',
    '..kkk...',
    '........',
  ];

  G.SPRITE_SRC = S;

  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }
  G.makeCanvas = makeCanvas;

  function fromRows(rows, size) {
    const h = rows.length;
    const w = size || Math.max(...rows.map((r) => r.length));
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');
    for (let y = 0; y < h; y++) {
      const row = rows[y];
      for (let x = 0; x < w; x++) {
        const ch = row[x];
        if (!ch || ch === '.') continue;
        const col = PAL[ch];
        if (!col) continue;
        ctx.fillStyle = col;
        ctx.fillRect(x, y, 1, 1);
      }
    }
    return c;
  }

  G.SPR = {};
  G.ICON_URL = {};

  G.initSprites = function () {
    for (const k in S) G.SPR[k] = fromRows(S[k], k.startsWith('ic_') ? 8 : k.startsWith('mk_') ? 7 : 16);
    for (const k in G.SPR) {
      if (k.startsWith('ic_') || k.startsWith('tool_') || G.BUILDINGS[k] || k.startsWith('node_') || k.startsWith('hall')) {
        G.ICON_URL[k] = G.SPR[k].toDataURL();
      }
    }
  };

  // Человечек: белая фигурка 5×7 с тёмным контуром (видна и на белых постройках).
  // Кадры: 0,1 — ходьба, 2,3 — работа
  function personPixels(frame) {
    const px = [[-1, 0], [0, 0], [1, 0], [-1, 1], [0, 1], [1, 1], [0, 2], [-1, 3], [0, 3], [1, 3], [0, 4]];
    const tool = [];
    if (frame === 0) px.push([-2, 3], [2, 3], [-1, 5], [1, 5], [-1, 6], [1, 6]);
    else if (frame === 1) px.push([-2, 4], [2, 4], [0, 5], [0, 6], [-1, 6]);
    else if (frame === 2) { px.push([-1, 5], [1, 5], [-1, 6], [1, 6], [2, 2], [2, 1]); tool.push([2, 0], [3, 0], [3, -1]); }
    else { px.push([-1, 5], [1, 5], [-1, 6], [1, 6], [2, 3], [3, 4]); tool.push([4, 4], [4, 5], [3, 5]); }
    return { px, tool };
  }
  const PERSON = [0, 1, 2, 3].map(personPixels);

  G.drawPerson = function (ctx, x, y, frame, flip, tool) {
    const f = flip ? -1 : 1;
    const { px, tool: tp } = PERSON[frame];
    const all = tool ? px.concat(tp) : px;
    // контур
    ctx.fillStyle = PAL.k;
    for (const [dx, dy] of all) {
      const X = x + dx * f, Y = y + dy;
      ctx.fillRect(X - 1, Y, 1, 1); ctx.fillRect(X + 1, Y, 1, 1);
      ctx.fillRect(X, Y - 1, 1, 1); ctx.fillRect(X, Y + 1, 1, 1);
    }
    ctx.fillStyle = PAL.w;
    for (const [dx, dy] of px) ctx.fillRect(x + dx * f, y + dy, 1, 1);
    if (tool) {
      ctx.fillStyle = tool;
      for (const [dx, dy] of tp) ctx.fillRect(x + dx * f, y + dy, 1, 1);
    }
  };
})();
