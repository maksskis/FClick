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

  S.forge = [
    '................',
    '................',
    '..kk............',
    '..kdk...........',
    '..kdkkkkkkk.....',
    '.kgggggggggk....',
    'kgggggggggggk...',
    'kkkkkkkkkkkkkk..',
    '.kwwwwwwwwwk....',
    '.kwkkkkwwwwk....',
    '.kwkookwkkwk....',
    '.kwkoykwkDwkkkkk',
    '.kwkkkkwkDwkkggk',
    '.kWWWWWWkDWk.kk.',
    '.kkkkkkkkkkk.kk.',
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

  S.smokehouse = [
    '................',
    '................',
    '.........kk.....',
    '.........kdk....',
    '....kkkkkkdk....',
    '...kgggggggk....',
    '..kgggggggggk...',
    '.kkkkkkkkkkkkk..',
    '..kwwwwwwwwwk...',
    '..kwkkwwwkkwkddd',
    '..kwkowwwkDwkdod',
    '..kwkkwwwkDwkdod',
    '..kWWWWWWkDWkd.d',
    '..kkkkkkkkkkkd.d',
    '................',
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

  S.pier = [
    '................',
    '.......kk.......',
    '......kbbk......',
    '.....kbbbbk.....',
    '....kbbbbbbk....',
    '...kbbbbbbbbk...',
    '..kkkkkkkkkkkk..',
    '...kppppppppk...',
    '...kpkkpppppk...',
    '...kpkukpkkpk...',
    '...kpkkkpkbpk...',
    '...kppppkkbpk...',
    'kkkkkkkkkkkkkkkk',
    'kbbbbbbbbbbbbbbk',
    'kBkBkBkBkBkBkBkk',
    '................',
  ];
  // находки
  S.node_chest = [
    '................',
    '................',
    '................',
    '................',
    '...kkkkkkkkkk...',
    '..kbbbbbbbbbbk..',
    '..kBBBByyBBBBk..',
    '..kkkkkyykkkkk..',
    '..kbbbbyybbbbk..',
    '..kbbbbkkbbbbk..',
    '..kbbbbbbbbbbk..',
    '..kBBBBBBBBBBk..',
    '..kkkkkkkkkkkk..',
    '................',
    '................',
    '................',
  ];
  S.node_chest_open = [
    '................',
    '................',
    '...kkkkkkkkkk...',
    '..kbbbbbbbbbbk..',
    '..kBBBBBBBBBBk..',
    '..kkkkkkkkkkkk..',
    '..kDDDDDDDDDDk..',
    '..kkkkkkkkkkkk..',
    '..kbbbbbbbbbbk..',
    '..kbbbbbbbbbbk..',
    '..kbbbbbbbbbbk..',
    '..kBBBBBBBBBBk..',
    '..kkkkkkkkkkkk..',
    '................',
    '................',
    '................',
  ];
  S.node_relic = [
    '................',
    '.......k........',
    '......kvk.......',
    '.....kvwvk......',
    '....kvvwvvk.....',
    '.....kvvvk......',
    '......kvk.......',
    '.......k........',
    '......kgk.......',
    '.....kgggk......',
    '....kkkkkkk.....',
    '....kWWWWWk.....',
    '....kkkkkkk.....',
    '................',
    '................',
    '................',
  ];
  S.node_camp = [
    '................',
    '.......k........',
    '......kWk.......',
    '.....kWgWk......',
    '....kWWgWWk.....',
    '...kWWWgWWWk....',
    '..kWWWkkkWWWk...',
    '..kkkkkDkkkkk...',
    '................',
    '...........kk...',
    '..........kddk..',
    '.........kdoodk.',
    '..........kkkk..',
    '................',
    '................',
    '................',
  ];
  S.node_camp_done = [
    '................',
    '................',
    '................',
    '................',
    '.......kk.......',
    '......kddk......',
    '.....kdgddk.....',
    '...kkdddgddkk...',
    '..kddddkkdddk...',
    '..kkkkkDkkkkk...',
    '...........kk...',
    '..........kddk..',
    '.........kdddk..',
    '..........kkk...',
    '................',
    '................',
  ];
  S.node_lair = [
    '................',
    '................',
    '.....kkkkkk.....',
    '....kddddddk....',
    '...kdDDDDDDdk...',
    '..kdDkkkkkkDdk..',
    '..kdkkrkkrkkdk..',
    '..kdkkkkkkkkdk..',
    '.kddkkkkkkkkddk.',
    '.kkkkkkkkkkkkkk.',
    '..w.w....w..w...',
    '.wkw....wkw.....',
    '................',
    '................',
    '................',
    '................',
  ];
  S.guard = [
    '................',
    '.....kkkkkk.....',
    '....kbbbbbbk....',
    '....kBkwkkBk....',
    '....kbbbbbbk....',
    '.....kbkkbk.....',
    '.....kbkkbk.....',
    '.....kbBBbk.....',
    '.....kbkkbk.....',
    '.....kbBBbk.....',
    '.....kbkkbk.....',
    '....kbbkkbbk....',
    '...kkkkkkkkkk...',
    '................',
    '................',
    '................',
  ];
  S.beast = [
    '................',
    '................',
    '................',
    '..........k.k...',
    '.........kdkdk..',
    '.........kdddrk.',
    '..kkkkkkkkddddkk',
    '.kddddddddddddk.',
    'kdddddddddddk...',
    '.kddddddddddk...',
    '..kdkkkkkdkdk...',
    '..kdk...kdkdk...',
    '..kk....kk.kk...',
    '................',
    '................',
    '................',
  ];
  S.beast2 = [
    '................',
    '................',
    '................',
    '..........k.k...',
    '.........kdkdk..',
    '.........kdddrk.',
    '..kkkkkkkkddddkk',
    '.kddddddddddddk.',
    'kdddddddddddk...',
    '.kddddddddddk...',
    '...kdkkkdkkdk...',
    '...kdk..kdkdk...',
    '...kk...kk.kk...',
    '................',
    '................',
    '................',
  ];
  S.ic_excl = [
    '...ww...',
    '...ww...',
    '...ww...',
    '...ww...',
    '...ww...',
    '........',
    '...ww...',
    '...ww...',
  ];
  S.ship = [
    '................',
    '.......k........',
    '......kwk.......',
    '......kwwk......',
    '......kwwwk.....',
    '......kwwwwk....',
    '......kwwwwwk...',
    '......kWWWWWk...',
    '......kd........',
    '.kkkkkkdkkkkkkk.',
    '.kbbbbbbbbbbbbk.',
    '..kBBBBBBBBBBk..',
    '...kkkkkkkkkk...',
    '................',
    '................',
    '................',
  ];
  S.ship_pirate = [
    '................',
    '.......k........',
    '......kDk.......',
    '......kDDk......',
    '......kDwDk.....',
    '......kwDwDk....',
    '......kDwDDDk...',
    '......kDDDDDk...',
    '......kd...r....',
    '.kkkkkkdkkkkkkk.',
    '.knnnnnnnnnnnnk.',
    '..kDDDDDDDDDDk..',
    '...kkkkkkkkkk...',
    '................',
    '................',
    '................',
  ];
  S.monster = [
    '................',
    '..k.........k...',
    '..kk.......kk...',
    '...kkkkkkkkk....',
    '..kDDDDDDDDDk...',
    '.kDDryDDDryDDk..',
    '.kDDDDDDDDDDDk..',
    '.kDwkwkwkwkDDk..',
    '.kDDDDDDDDDDvDk.',
    '.kvDDDDDDDDvDDk.',
    '..kDDvDDDvDDDk..',
    '..kDDDDDDDDDk...',
    '..kDk.kDk.kDk...',
    '..kDk.kDk..kk...',
    '..kkk.kkk.......',
    '................',
  ];
  S.monster2 = [
    '................',
    '..k.........k...',
    '..kk.......kk...',
    '...kkkkkkkkk....',
    '..kDDDDDDDDDk...',
    '.kDDyrDDDyrDDk..',
    '.kDDDDDDDDDDDk..',
    '.kDwkwkwkwkDDk..',
    '.kDDDDDDDDDDvDk.',
    '.kvDDDDDDDDvDDk.',
    '..kDDvDDDvDDDk..',
    '..kDDDDDDDDDk...',
    '...kDk.kDk.kDk..',
    '...kk..kDk.kDk..',
    '.......kkk.kkk..',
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
  S.ic_smoked = [
    '........',
    '..kkk..k',
    '.kooobkb',
    'kwoooobk',
    'kooooobk',
    '.kbbbbkb',
    '..kkk..k',
    '........',
  ];
  S.ic_berries = [
    '....GG..',
    '...G....',
    '.kk.kk..',
    'krrkrrk.',
    'krwkrwk.',
    '.kkrkk..',
    '.krrrk..',
    '..kkk...',
  ];
  S.ic_fish = [
    '........',
    '..kkk..k',
    '.kcccuku',
    'kwcccuuk',
    'kcccccuk',
    '.kUUUUku',
    '..kkk..k',
    '........',
  ];
  S.ic_tools = [
    '.kkkkkk.',
    'ktssssSk',
    '.kk.bkk.',
    '....bk..',
    '...bk...',
    '..bk....',
    '.bk.....',
    '.k......',
  ];
  S.ic_torch = [
    '...o....',
    '..oyo...',
    '..oyo...',
    '...k....',
    '...b....',
    '...b....',
    '...B....',
    '........',
  ];
  // ---------- новые ресурсы: платина, крабы, варенье, палочки, балки, колонны, украшения
  S.ic_platinum = [
    '..kkkk..',
    '.kccwck.',
    'kcwcctsk',
    'kcctcstk',
    'kccccsSk',
    'ktcsctSk',
    '.kSSSSk.',
    '..kkkk..',
  ];
  S.ic_crabs = [
    'k.k..k.k',
    'krk..krk',
    '.krkkrk.',
    '.krrrrk.',
    'krowwork',
    '.krrrrk.',
    'k.kRRk.k',
    '..k..k..',
  ];
  S.ic_jam = [
    '..kkkk..',
    '.kbbbbk.',
    '.kkkkkk.',
    'kcvvvvck',
    'kcvwvvck',
    'kcvvvvck',
    'kcvvvvck',
    '.kkkkkk.',
  ];
  S.ic_sticks = [
    '........',
    'kkkkkkk.',
    'krrwwwwk',
    'kkkkkkkk',
    '.kwwwrrk',
    'kkkkkkkk',
    'krrwwwwk',
    'kkkkkkk.',
  ];
  S.ic_beams = [
    '........',
    '....kkkk',
    '..kkbbpk',
    'kkbbbbBk',
    'kbbbbBBk',
    'kBBBBBk.',
    'kkkkkk..',
    '........',
  ];
  S.ic_columns = [
    'kkkkkkk.',
    'kwwwwWk.',
    '.kwWWk..',
    '.kwWWk..',
    '.kwWWk..',
    '.kwWWk..',
    'kwwwwWk.',
    'kkkkkkk.',
  ];
  S.ic_jewels = [
    '...kk...',
    '..kvck..',
    '.kvvvck.',
    '..kvvk..',
    '.kykkyk.',
    'kyk..kyk',
    'kyk..kyk',
    '.kyyyyk.',
  ];
  S.ic_goods = [
    'kkkkkkkk',
    'kbbbbbbk',
    'kbkyykbk',
    'kbyllybk',
    'kbkyykbk',
    'kbbbbbbk',
    'kBBBBBBk',
    'kkkkkkkk',
  ];
  S.node_platinum = [
    '...........w....',
    '..........wcw...',
    '.....kkkkk.w....',
    '....kddddgk.....',
    '...kdccddddkk...',
    '..kddcwcdddgk...',
    '..kdddcddccdk...',
    '.kddddddcwcDkkk.',
    '.kdccddDDDDkdcDk',
    '.kdcwcDDccDkccDk',
    '.kDdcDDDccDkdDDk',
    '..kDDDDDDDkdDDDk',
    '...kkkkkkkkkkkk.',
    '................',
    '................',
    '................',
  ];
  S.node_crab = [
    '................',
    '................',
    '.....uuuuuu.....',
    '...uu......uu...',
    '..u..k....k..u..',
    '....krk..krk....',
    '.....krkkrk.....',
    '....kkrrrrkk....',
    '...krkrwwrkrk...',
    '....krrrrrrk....',
    '...kk.kRRk.kk...',
    '......k..k......',
    '................',
    '..u..........u..',
    '...uu......uu...',
    '.....uuuuuu.....',
  ];
  // ---------- постройки IV уровня
  S.joinery = [
    '................',
    '................',
    '......kkkk......',
    '....kkbbbbkk....',
    '..kkbbbbbbbbkk..',
    '.kbbbbbbbbbbbbk.',
    'kkkkkkkkkkkkkkkk',
    '.kppkppppppkppk.',
    '.kpPkpkkkkpkpPk.',
    '.kppkpkbbkpkppk.',
    '.kpPkpkbbkpkpPk.',
    '.kppkpkbbkpkppk.',
    '.kkkkkkkkkkkkkk.',
    'kbbbbbpkbbbbbbpk',
    'kkkkkkkkkkkkkkkk',
    '................',
  ];
  S.carver = [
    '................',
    '................',
    '.....kkkkkk.....',
    '...kkttttttkk...',
    '..kttssssssttk..',
    '.ktsssssssssstk.',
    'kkkkkkkkkkkkkkkk',
    '.kwwwwwwwwwwwwk.',
    '.kwkSSSSSSSSkwk.',
    '.kwkSkkkkkkSkwk.',
    '.kwkSkddddkSkwk.',
    '.kwkSkddddkSkwk.',
    '.kwkSkddddkSkwk.',
    'kwwwkkkkkkkkwwwk',
    'kkkkkkkkkkkkkkkk',
    '................',
  ];
  S.jeweler = [
    '................',
    '................',
    '.......kk.......',
    '......kvck......',
    '.....kvvvck.....',
    '......kvvk......',
    '...kkkkkkkkkk...',
    '..kggggggggggk..',
    '.kggggggggggggk.',
    'kkkkkkkkkkkkkkkk',
    '.kwwwwwwwwwwwwk.',
    '.kwkkkkwwkkkkwk.',
    '.kwkcckwwkyykwk.',
    '.kwkkkkwwkkkkwk.',
    '.kkkkkkkkkkkkkk.',
    '................',
  ];
  // иконки новых навыков
  S.ic_boot = [
    '..kkk...',
    '..kbk...',
    '..kbk...',
    '..kbkkk.',
    '.kbbbbbk',
    'kbbbbbbk',
    'kBBBBBBk',
    'kkkkkkkk',
  ];
  S.ic_lair = [
    '..kkkk..',
    '.kddddk.',
    'kddkkddk',
    'kdkrkrdk',
    'kdkkkkdk',
    'kdkkkkdk',
    'kddddddk',
    'kkkkkkkk',
  ];
  S.ic_guard = [
    '.kk.....',
    'kbbk..k.',
    'kb.k.kwk',
    'kb..kwk.',
    'kb.kwk..',
    'kbkwk...',
    'kbbk....',
    '.kk.....',
  ];
  S.ic_market = [
    'kkkkkkkk',
    'krwrwrwk',
    'kkkkkkkk',
    '.kbkkbk.',
    '.kb..bk.',
    '.kbyybk.',
    '.kbbbbk.',
    '.kkkkkk.',
  ];
  S.ic_hall = [
    '....kw..',
    '...kk...',
    '..kggk..',
    '.kggggk.',
    'kggggggk',
    'kwwkkwwk',
    'kwwkkwwk',
    'kkkkkkkk',
  ];
  // синергия: золотая искра
  S.ic_syn = [
    '...kk...',
    '..kyyk..',
    '.kkyykk.',
    'kyyllyyk',
    'kyyllyyk',
    '.kkyykk.',
    '..kyyk..',
    '...kk...',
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

  // Главное здание 32×32 (квадрат 2×2 клетки), рисуется из простых фигур — по уровню
  function makeHall(lvl) {
    const c = makeCanvas(32, 32), ctx = c.getContext('2d');
    const R = (x, y, w, h, col) => { ctx.fillStyle = PAL[col] || col; ctx.fillRect(x, y, w, h); };
    const box = (x, y, w, h, fill) => { R(x, y, w, h, 'k'); R(x + 1, y + 1, w - 2, h - 2, fill); };
    // двускатная крыша: вершина (cx, top), основание на строке base шириной 2·half+3
    const roof = (cx, top, base, half, fill, shade) => {
      for (let y = top; y <= base; y++) {
        const h = Math.round(((y - top) / (base - top)) * half);
        R(cx - h - 1, y, 2 * h + 3, 1, 'k');
        if (y < base) { R(cx - h, y, h + 1, 1, fill); if (h > 0) R(cx + 1, y, h, 1, shade); }
      }
    };
    // вальмовая крыша: трапеция от (xl..xr) на base до сужения на top
    const hip = (xl, xr, top, base, fill, shade) => {
      for (let y = top; y <= base; y++) {
        const ins = base - y, l = xl + ins, r = xr - ins, mid = (l + r) >> 1;
        R(l, y, r - l + 1, 1, 'k');
        if (y > top && y < base) { R(l + 1, y, mid - l, 1, fill); R(mid + 1, y, r - mid - 1, 1, shade); }
      }
    };
    const win = (x, y, w, h) => { R(x - 1, y - 1, w + 2, h + 2, 'k'); R(x, y, w, h, 'D'); R(x, y, w, 1, 'd'); };
    const door = (x, y, w, h) => { R(x - 1, y - 1, w + 2, h + 1, 'k'); R(x, y, w, h, 'D'); R(x + w - 1, y, 1, h, 'k'); };
    const flag = (x, y) => { R(x, y, 1, 8, 'd'); R(x + 1, y, 6, 3, 'w'); R(x + 1, y + 3, 4, 1, 'W'); R(x + 7, y, 1, 3, 'k'); };
    if (lvl === 1) { // палатка
      R(15, 1, 1, 6, 'd'); R(16, 1, 4, 2, 'w');
      roof(15, 6, 28, 14, 'w', 'W');
      R(15, 8, 1, 9, 'g');
      for (let y = 17; y < 28; y++) { const h = Math.round(((y - 17) / 10) * 5); R(15 - h, y, 2 * h + 1, 1, 'k'); }
      R(1, 28, 2, 1, 'd'); R(29, 28, 2, 1, 'd');
    } else if (lvl === 2) { // хижина
      box(22, 6, 4, 8, 'd');
      roof(15, 4, 16, 14, 'g', 'd');
      box(3, 16, 25, 13, 'W');
      for (let x = 6; x < 27; x += 3) R(x, 17, 1, 11, 'g');
      win(7, 20, 3, 3); win(21, 20, 3, 3);
      door(13, 21, 5, 7);
    } else if (lvl === 3) { // дом старосты
      box(6, 4, 4, 8, 'd');
      hip(1, 30, 5, 15, 'g', 'd');
      box(2, 15, 28, 14, 'w');
      win(5, 19, 3, 4); win(10, 19, 3, 4); win(20, 19, 3, 4); win(25, 19, 3, 4);
      door(14, 20, 4, 8);
      flag(15, 0);
    } else if (lvl === 4) { // ратуша с часовой башней
      hip(0, 31, 11, 17, 'g', 'd');
      box(1, 17, 30, 12, 'w');
      box(10, 5, 12, 14, 'W');
      roof(15, 0, 5, 6, 'g', 'd');
      R(13, 8, 6, 6, 'k'); R(14, 9, 4, 4, 'w'); R(15, 10, 1, 2, 'k'); R(16, 11, 1, 1, 'k');
      win(4, 20, 3, 4); win(8, 20, 2, 4); win(22, 20, 2, 4); win(25, 20, 3, 4);
      door(13, 20, 6, 8);
      R(12, 19, 1, 9, 'W'); R(19, 19, 1, 9, 'W');
    } else { // цитадель
      box(8, 12, 16, 17, 'W');
      for (const x of [8, 12, 16, 20]) box(x, 9, 4, 4, 'W');
      box(0, 7, 10, 22, 'w'); box(22, 7, 10, 22, 'w');
      for (const x of [0, 3, 6]) box(x, 4, 4, 4, 'w');
      for (const x of [22, 25, 28]) box(x, 4, 4, 4, 'w');
      R(4, 12, 2, 4, 'k'); R(4, 20, 2, 4, 'k'); R(26, 12, 2, 4, 'k'); R(26, 20, 2, 4, 'k');
      win(15, 14, 2, 3);
      R(12, 19, 8, 10, 'k'); R(13, 21, 6, 8, 'D'); R(13, 20, 6, 1, 'k'); R(12, 19, 1, 1, 'W'); R(19, 19, 1, 1, 'W');
      flag(15, 1);
    }
    return c;
  }

  // Обелиск 32×32 (2×2 клетки): каменная игла на ступенях, золотые руны
  function makeObelisk() {
    const c = makeCanvas(32, 32), ctx = c.getContext('2d');
    const R = (x, y, w, h, col) => { ctx.fillStyle = PAL[col] || col; ctx.fillRect(x, y, w, h); };
    const box = (x, y, w, h, fill) => { R(x, y, w, h, 'k'); R(x + 1, y + 1, w - 2, h - 2, fill); };
    box(2, 27, 28, 5, 'g'); R(3, 28, 26, 1, 'W');
    box(6, 23, 20, 5, 'W'); R(7, 24, 18, 1, 'w');
    for (let y = 4; y < 24; y++) {
      const half = 2 + Math.round(((y - 4) / 19) * 3);
      R(16 - half - 1, y, 2 * half + 2, 1, 'k');
      R(16 - half, y, half, 1, 'w');
      R(16, y, half, 1, 'W');
    }
    R(15, 1, 2, 1, 'k'); R(14, 2, 4, 2, 'k'); R(15, 2, 2, 2, 'y'); R(15, 2, 1, 1, 'l');
    for (const y of [8, 12, 16, 20]) { R(15, y, 2, 1, 'y'); R(14, y + 1, 1, 1, 'Y'); R(17, y + 1, 1, 1, 'Y'); }
    return c;
  }

  // волки из логова — светло-серые
  S.wolf = S.beast.map((r) => r.replace(/d/g, 'g'));
  S.wolf2 = S.beast2.map((r) => r.replace(/d/g, 'g'));

  G.initSprites = function () {
    for (const k in S) G.SPR[k] = fromRows(S[k], k.startsWith('ic_') ? 8 : k.startsWith('mk_') ? 7 : 16);
    for (let l = 1; l <= 5; l++) G.SPR['hall' + l] = makeHall(l);
    G.SPR.obelisk = makeObelisk();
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

  // Король (это вы): та же фигурка, плюс золотая корона и красный плащ за спиной.
  // Кадры: 0,1 — ходьба, 2,3 — разведка с подзорной трубой
  const KING = [0, 1, 2, 3].map((frame) => {
    const body = [[-1, 0], [0, 0], [1, 0], [-1, 1], [0, 1], [1, 1], [0, 2], [-1, 3], [0, 3], [1, 3], [0, 4]];
    const crown = [[-1, -2], [1, -2], [-1, -1], [0, -1], [1, -1]];
    const cloak = [[-1, 2], [-2, 3], [-2, 4], [-1, 4], [-2, 5], [-3, 5], [-3, 6], [-2, 6]];
    const tool = [];
    if (frame === 0) body.push([2, 3], [-1, 5], [1, 5], [-1, 6], [1, 6]);
    else if (frame === 1) body.push([2, 4], [0, 5], [0, 6], [1, 6]);
    else {
      body.push([-1, 5], [1, 5], [-1, 6], [1, 6], [2, 2], [2, 1]);
      if (frame === 2) tool.push([2, 0], [3, 0], [4, 0]);
      else tool.push([2, 0], [3, -1], [4, -1]);
    }
    if (frame === 3) crown.push([0, -2]);
    return { body, crown, cloak, tool };
  });
  G.drawKing = function (ctx, x, y, frame, flip) {
    const f = flip ? -1 : 1, K = KING[frame];
    const all = K.body.concat(K.crown, K.cloak, K.tool);
    ctx.fillStyle = 'rgba(6,7,12,0.55)';
    ctx.fillRect(x - 3, y + 7, 7, 1);
    ctx.fillStyle = PAL.k;
    for (const [dx, dy] of all) {
      const X = x + dx * f, Y = y + dy;
      ctx.fillRect(X - 1, Y, 1, 1); ctx.fillRect(X + 1, Y, 1, 1);
      ctx.fillRect(X, Y - 1, 1, 1); ctx.fillRect(X, Y + 1, 1, 1);
    }
    const put = (list, col) => { ctx.fillStyle = col; for (const [dx, dy] of list) ctx.fillRect(x + dx * f, y + dy, 1, 1); };
    put(K.cloak, PAL.r);
    put(K.body, PAL.w);
    put(K.crown, PAL.y);
    put(K.tool, PAL.g);
  };

  // ---------- позы жителей по профессиям. Тело — та же белая фигурка, у каждой профессии свой инструмент.
  // px — белые точки (руки, ноги), it — [цвет, точки] инструмента. Кадры 0/1 — движение работы, у ходьбы — шаги
  const BODY = [[-1, 0], [0, 0], [1, 0], [-1, 1], [0, 1], [1, 1], [0, 2], [-1, 3], [0, 3], [1, 3], [0, 4]];
  const LEG0 = [[-1, 5], [1, 5], [-1, 6], [1, 6]], LEG1 = [[0, 5], [0, 6], [-1, 6]];
  const HELM = [[-1, -1], [0, -1], [1, -1]];
  const POSE = {
    idle: () => ({ px: [[-2, 3], [2, 3], ...LEG0], it: [] }),
    walk: (f) => ({ px: f ? [[-2, 4], [2, 4], ...LEG1] : [[-2, 3], [2, 3], ...LEG0], it: [] }),
    // стражник: шлем, лук за спиной на обходе; на месте — целится
    bow: (f) => ({ px: f ? [[2, 4], ...LEG1] : [[2, 3], ...LEG0], it: [[PAL.s, HELM], [PAL.b, [[-2, 1], [-3, 2], [-3, 3], [-3, 4], [-2, 5]]]] }),
    aim: (f) => ({ px: [[2, 2], [3, 2], [-2, 3], ...LEG0],
      it: [[PAL.s, HELM], [PAL.b, [[4, 0], [5, 1], [5, 2], [5, 3], [4, 4]]], [PAL.t, f ? [[3, 1], [3, 3], [4, 2], [6, 2]] : [[4, 1], [4, 2], [4, 3]]]] }),
    // дровосек: топор
    axe: (f) => (f ? { px: [[2, 3], [3, 3], [-2, 3], ...LEG0], it: [[PAL.b, [[4, 3], [5, 4]]], [PAL.t, [[5, 5], [6, 4], [6, 5]]]] }
      : { px: [[2, 2], [2, 1], [-2, 3], ...LEG0], it: [[PAL.b, [[2, 0], [3, -1]]], [PAL.t, [[3, -2], [4, -2], [4, -1]]]] }),
    // кирка: камень, золото, шахта (цвет наконечника — c)
    pick: (f, c) => (f ? { px: [[2, 3], [3, 4], [-2, 3], ...LEG0], it: [[PAL.b, [[4, 5]]], [c || PAL.s, [[3, 6], [4, 6], [5, 6], [5, 4]]]] }
      : { px: [[2, 2], [2, 1], [-2, 3], ...LEG0], it: [[PAL.b, [[2, 0], [2, -1]]], [c || PAL.s, [[0, -2], [1, -2], [2, -2], [3, -2], [4, -1]]]] }),
    // молот: каменотёс и кузнец
    hammer: (f) => (f ? { px: [[2, 3], [3, 3], [-2, 3], ...LEG0], it: [[PAL.b, [[4, 3]]], [PAL.s, [[5, 2], [5, 3], [5, 4]]]] }
      : { px: [[2, 2], [2, 1], [-2, 3], ...LEG0], it: [[PAL.b, [[2, 0]]], [PAL.s, [[1, -1], [2, -1], [3, -1]]]] }),
    // пила по бревну
    saw: (f) => ({ px: f ? [[2, 3], [-2, 3], ...LEG0] : [[2, 3], [3, 3], [-2, 3], ...LEG0],
      it: [[PAL.B, [[4, 5], [5, 5], [6, 5], [7, 5]]], [PAL.b, [[f ? 3 : 4, 3]]], [PAL.t, f ? [[3, 4], [4, 4], [5, 4], [6, 4]] : [[4, 4], [5, 4], [6, 4], [7, 4]]]] }),
    // повар мешает в котле
    stir: (f) => ({ px: [[2, 3], [3, 3], [-2, 3], ...LEG0],
      it: [[PAL.g, [[3, 5], [4, 5], [5, 5], [6, 5], [4, 6], [5, 6]]], [PAL.b, f ? [[5, 2], [5, 3], [5, 4]] : [[4, 2], [4, 3], [4, 4]]]] }),
    // сборщик ягод с корзинкой
    basket: (f) => ({ px: f ? [[2, 4], [3, 5], [-2, 4], ...LEG0] : [[2, 3], [3, 3], [-2, 4], ...LEG0],
      it: [[PAL.P, [[-4, 4], [-3, 4], [-4, 5], [-3, 5]]], [PAL.r, f ? [[-4, 3], [4, 5]] : [[-4, 3], [-3, 3], [4, 3]]]] }),
    // рыбак с удочкой
    rod: (f) => ({ px: [[2, 2], [3, 2], [-2, 3], ...LEG0],
      it: [[PAL.b, f ? [[4, 2], [5, 1], [6, 1]] : [[4, 1], [5, 0], [6, -1]]], [PAL.t, f ? [[7, 2], [7, 3], [7, 4], [7, 5], [7, 6]] : [[7, 0], [7, 1], [7, 2], [7, 3], [7, 4], [7, 5]]]] }),
    // носильщик: несёт рыбу или мешок перед собой (f 2 — стоит)
    carry: (f, c) => ({ px: f === 1 ? [[-2, 4], ...LEG1] : [[-2, 3], ...LEG0], it: [[c || PAL.P, [[2, 2], [3, 2], [2, 3], [3, 3]]]] }),
  };
  G.POSES = Object.keys(POSE);
  G.drawWorker = function (ctx, x, y, id, frame, flip, c) {
    const f = flip ? -1 : 1, P = (POSE[id] || POSE.idle)(frame, c);
    ctx.fillStyle = PAL.k;
    const ring = (list) => {
      for (const [dx, dy] of list) {
        const X = x + dx * f, Y = y + dy;
        ctx.fillRect(X - 1, Y, 1, 1); ctx.fillRect(X + 1, Y, 1, 1);
        ctx.fillRect(X, Y - 1, 1, 1); ctx.fillRect(X, Y + 1, 1, 1);
      }
    };
    ring(BODY); ring(P.px);
    for (const [, l] of P.it) ring(l);
    ctx.fillStyle = PAL.w;
    for (const [dx, dy] of BODY) ctx.fillRect(x + dx * f, y + dy, 1, 1);
    for (const [dx, dy] of P.px) ctx.fillRect(x + dx * f, y + dy, 1, 1);
    for (const [col, l] of P.it) { ctx.fillStyle = col; for (const [dx, dy] of l) ctx.fillRect(x + dx * f, y + dy, 1, 1); }
  };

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
