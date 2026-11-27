// Пиксель-арт: палитра, спрайты из строк, иконки
(function () {
  const G = (window.G = window.G || {});

  const PAL = {
    k: '#06070c', w: '#f2efe6', W: '#bdbab2', g: '#7c7c88', d: '#4a4a56', D: '#2c2c36',
    b: '#6b4a33', B: '#432d1f', n: '#2a1b12', L: '#4f8a55', G: '#2f6238', H: '#1f4226', h: '#14291a',
    l: '#ffcf6e', y: '#e3b341', Y: '#9c7420', r: '#c0483f', R: '#7a2a24', s: '#74747f', S: '#45454f',
    t: '#a3a3ae', u: '#3d6a94', U: '#1e3a5c', o: '#e8833a', p: '#d9c9a3', P: '#8f7f5f', v: '#6d5a8c',
  };
  G.PAL = PAL;

  const S = {};

  S.node_tree = [
    '................',
    '.....hhhhhh.....',
    '...hhGGGGGGhh...',
    '..hGGLLGGGGGGh..',
    '.hGGLLGGGGLGGGh.',
    '.hGLLGGGGGLLGGh.',
    'hGGGGGGLGGGGGGGh',
    'hGGGGGLLGGGGGLGh',
    'hHGGGGGGGGGGLLGh',
    '.hHGGGGGGGGGGGh.',
    '.hHHGGGHGGGGHHh.',
    '..hhHHHbHHHHhh..',
    '....hhhbBhhh....',
    '.......bB.......',
    '......bbBB......',
    '.....nnnnnn.....',
  ];

  S.node_stone = [
    '................',
    '................',
    '................',
    '......kkkk......',
    '.....kttsSk.....',
    '....kttssSSk....',
    '...ktsssSSSk....',
    '...ktssSSSSkkk..',
    '..kkssSSSSktsSk.',
    '.ktskSSSSkttsSSk',
    '.ktssSkkkktssSSk',
    '.kssSSSk.kssSSSk',
    '..kSSSSk..kSSSk.',
    '...kkkk....kkk..',
    '................',
    '................',
  ];

  S.node_gold = [
    '................',
    '..........w.....',
    '.........wyw....',
    '......kkkkw.....',
    '.....ktsySk.....',
    '....kttyySSk....',
    '...ktssYSySk....',
    '...ktysSSSykkk..',
    '..kkssSyySktyk..',
    '.ktykSSSSkttsYk.',
    '.ktssYkkkktyssk.',
    '.kssSSyk.kssSSk.',
    '..kSSSSk..kSSk..',
    '...kkkk....kk...',
    '................',
    '................',
  ];

  S.node_berry = [
    '................',
    '................',
    '................',
    '................',
    '......hhhh......',
    '....hhGGGGhh....',
    '...hGGrGGLGGh...',
    '..hGLGGGGrGGGh..',
    '..hGGrGGLGGGrh..',
    '.hGGGGGrGGGGGGh.',
    '.hGrGGGGGGrGLGh.',
    '.hHGGLGrGGGGGHh.',
    '..hHHGGGGGrHHh..',
    '...hhHHHHHHhh...',
    '.....nnnnnn.....',
    '................',
  ];

  S.node_fish = [
    '................',
    '................',
    '....uuuu........',
    '..uu....uu......',
    '.u..........u...',
    '................',
    '......kk........',
    '....kkggk..k....',
    '..kgggggWkkgk...',
    '.kgwgggggggk....',
    '..kgggggWkkgk...',
    '....kkggk..k....',
    '......kk........',
    '...u.........u..',
    '....uu....uuu...',
    '......uuuu......',
  ];

  S.hall = [
    '..........w.....',
    '..........wwww..',
    '..........www...',
    '..........w.....',
    '....kkkkkkwkk...',
    '...kDDDDDDDDDk..',
    '..kDdDDdDDdDDDk.',
    '.kDDDDDDDDDDDDDk',
    'kkkkkkkkkkkkkkkk',
    '.kbbBbbbbbBbbbk.',
    '.kbllbbkkbbllbk.',
    '.kbllbbkDkbllbk.',
    '.kbbBbbkDkbbBbk.',
    '.kBBBBBkDkBBBBk.',
    '.kkkkkkkkkkkkkk.',
    '................',
  ];

  S.house = [
    '................',
    '................',
    '................',
    '................',
    '......kkkk......',
    '.....kddddk.....',
    '....kdDddDdk....',
    '...kdddddddDk...',
    '..kddDddddDddk..',
    '.kkkkkkkkkkkkkk.',
    '..kbbbbbbbbbbk..',
    '..kbllbbkkbbbk..',
    '..kbllbbkDkbbk..',
    '..kBBBBBkDkBBk..',
    '..kkkkkkkkkkkk..',
    '................',
  ];

  S.manor = [
    '................',
    '...........kk...',
    '......kkkkkkdk..',
    '.....kDDDDDDdk..',
    '....kDdDdDdDdDk.',
    '...kDdDdDdDdDdDk',
    '..kkkkkkkkkkkkkk',
    '..kbbbbbbbbbbbk.',
    '..kbllbbllbbllk.',
    '..kBBBBBBBBBBBk.',
    '..kkkkkkkkkkkkk.',
    '..ksssssssssSSk.',
    '..ksllsskksllSk.',
    '..ksllsskDksSSk.',
    '..kSSSSSkDkSSSk.',
    '..kkkkkkkkkkkkk.',
  ];

  S.sawmill = [
    '................',
    '................',
    '................',
    '....kkkkkkkkk...',
    '...kBBBBBBBBBk..',
    '..kBbbbbbbbbbBk.',
    '.kkkkkkkkkkkkkkk',
    '..kB...kk...kBk.',
    '..kB..kWgk..kBk.',
    '..kB.kWgkWk.kBk.',
    '..kB.kgkkgk.kBk.',
    '..kB.kWkgWk.kBk.',
    '..kBkpbbbbpkkBk.',
    '..kBkPbbbbPkkBk.',
    '..kkkkkkkkkkkkk.',
    '................',
  ];

  S.mason = [
    '................',
    '................',
    '................',
    '....kkkkkkk.....',
    '...kDDDDDDDk....',
    '..kDdDdDdDdDk...',
    '.kkkkkkkkkkkkk..',
    '..ksssssssssk...',
    '..ksllsskkssk...',
    '..ksllsskDssk...',
    '..kSSSSSkDSSkkkk',
    '..kkkkkkkkkkttsk',
    '...........ksSSk',
    '.........kkkkkkk',
    '.........kttskSk',
    '.........kkkkkkk',
  ];

  S.kitchen = [
    '................',
    '................',
    '..........kk....',
    '..........kdk...',
    '......kkkkkdk...',
    '.....kDDDDDdk...',
    '....kDdDdDdDDk..',
    '...kDdDdDdDdDDk.',
    '..kkkkkkkkkkkkkk',
    '...kbbbbbbbbbk..',
    '...kbllbbkkbbk..',
    '...kbllbbkDkbk..',
    '...kBBBBBkDkBk..',
    '...kkkkkkkkkkk..',
    '................',
    '................',
  ];

  S.mine = [
    '................',
    '................',
    '................',
    '.....kkkkkk.....',
    '...kksSSssSkk...',
    '..ksssSkkSssSk..',
    '.ksSsBbbbbbBsSk.',
    '.ksSkBkkkkkBkSk.',
    'ksSSkBkkkkkBkSSk',
    'kSsSkBkkkkkBkSSk',
    'kSSSkBkkkkkBkSSk',
    'kkkkkBkgkgkBkkkk',
    '....kbkgkgkbk...',
    '................',
    '................',
    '................',
  ];

  S.tower = [
    '.......kk.......',
    '......kllk......',
    '.....kkkkkk.....',
    '.....kDdDdk.....',
    '.....kkkkkk.....',
    '......ksSk......',
    '......kssk......',
    '......kslk......',
    '......kSsk......',
    '......kssk......',
    '......ksSk......',
    '......kssk......',
    '.....ksSssk.....',
    '.....kSSSSk.....',
    '.....kkkkkk.....',
    '................',
  ];

  S.obelisk = [
    '.......kk.......',
    '......kwWk......',
    '......kWgk......',
    '......kWgk......',
    '.....kWWggk.....',
    '.....kWggdk.....',
    '.....kWgydk.....',
    '.....kWggdk.....',
    '.....kWgydk.....',
    '.....kWggdk.....',
    '.....kWggdk.....',
    '....kWWggddk....',
    '...kkkkkkkkkk...',
    '...ksssssSSSk...',
    '...kkkkkkkkkk...',
    '................',
  ];

  // инструменты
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
    '..kddk..',
    '.kdddDk.',
    'kkkkkkkk',
    '.kbbbbk.',
    '.klbkbk.',
    '.kbbkbk.',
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

  // ель — штамп для декора леса
  const PINE = [
    '...h...',
    '..hGh..',
    '..hGh..',
    '.hGLGh.',
    '.hGGGh.',
    'hGLGGGh',
    'hGGGLGh',
    'hhGGGhh',
    '..hBh..',
    '...B...',
  ];
  const PINE_DARK = PINE.map((r) => r.replace(/L/g, 'G').replace(/G/g, 'H'));

  G.SPR = {};
  G.ICON_URL = {};

  G.initSprites = function () {
    for (const k in S) G.SPR[k] = fromRows(S[k], k.startsWith('ic_') ? 8 : 16);
    G.SPR.pine = fromRows(PINE, 7);
    G.SPR.pineDark = fromRows(PINE_DARK, 7);
    G.SPR.mountain = [makeMountain(0), makeMountain(1)];
    G.SPR.rocks = makeRocks();
    for (const k in G.SPR) {
      if (k.startsWith('ic_') || k.startsWith('tool_') || G.BUILDINGS[k] || k.startsWith('node_')) {
        G.ICON_URL[k] = G.SPR[k].toDataURL();
      }
    }
  };

  function makeMountain(v) {
    const c = makeCanvas(16, 16), ctx = c.getContext('2d');
    const px = (x, y, col) => { ctx.fillStyle = col; ctx.fillRect(x, y, 1, 1); };
    const peaks = v === 0 ? [[8, 2, 7], [3, 8, 3]] : [[6, 3, 6], [12, 7, 4]];
    // заливка
    for (const [cx, top, half] of peaks) {
      for (let y = top; y <= 14; y++) {
        const hw = Math.round(((y - top) / (14 - top)) * (half + 1)) ;
        for (let x = cx - hw; x <= cx + hw; x++) {
          if (x < 0 || x > 15) continue;
          let col = x < cx ? '#3a3a44' : '#25252d';
          if (x < cx && (x + y) % 5 === 0) col = '#474752';
          if (y - top < 3 && Math.abs(x - cx) <= (y - top)) col = x <= cx ? PAL.w : PAL.W;
          if (y - top === 3 && (x + v) % 2 === 0 && Math.abs(x - cx) <= 3) col = x <= cx ? PAL.W : PAL.g;
          px(x, y, col);
        }
      }
    }
    // контур
    const img = ctx.getImageData(0, 0, 16, 16).data;
    const solid = (x, y) => x >= 0 && y >= 0 && x < 16 && y < 16 && img[(y * 16 + x) * 4 + 3] > 0;
    const out = [];
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      if (solid(x, y)) continue;
      if (solid(x + 1, y) || solid(x - 1, y) || solid(x, y + 1) || solid(x, y - 1)) out.push([x, y]);
    }
    for (const [x, y] of out) px(x, y, PAL.k);
    return c;
  }

  function makeRocks() {
    const c = makeCanvas(16, 16), ctx = c.getContext('2d');
    const r = fromRows([
      '................',
      '................',
      '................',
      '................',
      '................',
      '................',
      '................',
      '................',
      '...........kk...',
      '..........ktSk..',
      '...kk.....kSSk..',
      '..ktSk.....kk...',
      '..kSSk..........',
      '...kk...........',
      '................',
      '................',
    ], 16);
    ctx.drawImage(r, 0, 0);
    return c;
  }

  // Человечек: белая фигурка 5×7, кадры: 0,1 — ходьба, 2,3 — работа
  G.drawPerson = function (ctx, x, y, frame, flip, tool) {
    const W = PAL.w, K = 'rgba(6,7,12,0.55)';
    ctx.fillStyle = K;
    ctx.fillRect(x - 2, y + 6, 5, 1); // тень
    ctx.fillStyle = W;
    const f = flip ? -1 : 1;
    const P = (dx, dy) => ctx.fillRect(x + dx * f, y + dy, 1, 1);
    // голова
    P(-1, 0); P(0, 0); P(1, 0);
    P(-1, 1); P(0, 1); P(1, 1);
    // тело
    P(0, 2); P(-1, 3); P(0, 3); P(1, 3); P(0, 4);
    if (frame === 0) { P(-2, 3); P(2, 3); P(-1, 5); P(1, 5); P(-1, 6); P(1, 6); }
    else if (frame === 1) { P(-2, 4); P(2, 4); P(0, 5); P(0, 6); P(-1, 6); }
    else if (frame === 2) { // руки вверх (замах)
      P(-1, 5); P(1, 5); P(-1, 6); P(1, 6);
      P(2, 2); P(2, 1);
      if (tool) { ctx.fillStyle = tool; P(2, 0); P(3, 0); P(3, -1); }
    } else { // удар
      P(-1, 5); P(1, 5); P(-1, 6); P(1, 6);
      P(2, 3); P(3, 4);
      if (tool) { ctx.fillStyle = tool; P(4, 4); P(4, 5); P(3, 5); }
    }
  };
})();
