// Язык интерфейса: русский по умолчанию, английский — по выбору в меню.
// G.L(ru, en) выбирает строку; данные игры (названия, описания) подменяются при загрузке.
(function () {
  const G = (window.G = window.G || {});
  let lang = 'ru';
  try { lang = localStorage.getItem('fclick_lang') || 'ru'; } catch (e) { lang = 'ru'; }
  G.lang = lang === 'en' ? 'en' : 'ru';
  G.L = (ru, en) => (G.lang === 'en' ? en : ru);
  // русские окончания: 1 житель, 2 жителя, 5 жителей
  G.plural = (n, one, few, many) => {
    if (G.lang === 'en') return n === 1 ? one : few;
    const a = Math.abs(n) % 100, b = a % 10;
    if (a > 10 && a < 20) return many;
    if (b > 1 && b < 5) return few;
    if (b === 1) return one;
    return many;
  };

  const EN = {
    TERRAIN: ['Sea', 'Shallows', 'Land', 'Land', 'Land', 'Land', 'Land'],
    RES: {
      wood: ['Wood', 'Settlers chop it at groves. Needed for almost every building.'],
      stone: ['Stone', 'Quarried at stone boulders. Roads and foundations.'],
      gold: ['Gold', 'Rare veins in the mountains. Buys better scouting and is smelted into ingots.'],
      food: ['Food', 'From berry bushes and fishing spots. Feeds settlers and calls new ones.'],
      planks: ['Planks', 'The sawmill cuts them from wood.'],
      blocks: ['Blocks', 'The mason carves them from stone.'],
      meals: ['Meals', 'Cooked in the kitchen. Fed workers work 50% faster.'],
      smoked: ['Smoked fish', 'The smokehouse makes it from food at a fishing spot. Settlers eat it first: one fish replaces 3 food. Sells well at the market.'],
      ingots: ['Ingots', 'The mine smelts gold into ingots.'],
      tools: ['Tools', 'The forge makes them from planks and ingots. Needed for the town hall, citadel, tower and obelisk.'],
    },
    NODES: {
      tree: ['Grove', 'grove', 'Old trees. A settler chops wood.'],
      stone: ['Stone boulder', 'boulder', 'A settler breaks off stone.'],
      gold: ['Gold vein', 'vein', 'A glinting vein in the rock. A settler mines gold.'],
      berry: ['Berry bush', 'berry bush', 'Bushes full of berries. A settler gathers food.'],
      fish: ['Fishing spot', 'fishing spot', 'Fish live here. A settler fishes from the shore.'],
      cave: ['Catacombs', 'catacombs', 'A dark passage into the rock. Send a settler to explore: they come back with loot or not at all. When the levels run out, the vaults collapse.'],
    },
    HALL: ['Tent', 'Hut', "Elder's house", 'Town hall', 'Citadel'],
    BUILDINGS: {
      hall: ['Main building', 'Everything starts here. Upgrade it with the button at the bottom left. Roads lead from it to other buildings.'],
      road: ['Road', 'Drag or click a start and an end, and the road follows the shortest path. Buildings without a road to the main building do not work; resources next to it are gathered faster.'],
      house: ['House', 'Housing for new settlers. Its places count once a road leads to it.'],
      sawmill: ['Sawmill', 'Turns wood into planks. Place it next to a grove.'],
      mason: ['Mason', 'Carves stone into blocks. Place it next to a stone boulder.'],
      kitchen: ['Kitchen', 'Cooks meals from food. Place it next to a berry bush.'],
      smokehouse: ['Smokehouse', 'Smokes fish: turns food into smoked fish. Place it at a fishing spot.'],
      mine: ['Mine', 'Smelts gold into ingots. Place it next to a gold vein.'],
      forge: ['Forge', 'Makes tools from planks and ingots. Can be placed anywhere.'],
      market: ['Market', 'Placed by the water. Barter resources at a labour-cost rate. With a trader it trades on its own.'],
      manor: ['Manor', 'A large stone house. Needs a road.'],
      tower: ['Scout tower', 'Lookouts scout the fog on their own: +1 click per second. Needs a road.'],
      obelisk: ['Obelisk', 'A memorial of the colony: +15% prestige points when you sail. Needs a road.'],
    },
    UPGRADES: {
      axes: ['Sharp axes', 'to wood gathering'],
      picks: ['Steel picks', 'to stone gathering'],
      nets: ['Fishing nets', 'to food gathering'],
      sieve: ['Gold pans', 'to gold gathering'],
      carts: ['Carts', 'to workshop speed'],
      pavement: ['Paved roads', 'to gathering by roads'],
      cellars: ['Cellars', 'to food per settler'],
      lighthouse: ['Lighthouse', 'to arrival speed'],
      torches: ['Torches', 'to catacomb danger'],
      fair: ['Fair', 'to market fee'],
    },
    SKILLS: {
      start: ['First step', "The captain's first step. +1 click power and opens the skill web."],
      click: ['Click power', '+1 click power per level.'],
      crit: ["Smith's strike", '+4% chance of a critical click (×5) per level.'],
      temper: ['Tempering', '+3 to the critical click multiplier per level.'],
      tireless: ['Tireless', '+0.5 auto-clicks per second per level.'],
      prod: ['Diligence', '+10% to all gathering per level.'],
      lumber: ['Lumberjack', '+25% to wood gathering per level.'],
      quarry: ['Quarryman', '+25% to stone gathering per level.'],
      prospector: ['Prospector', '+25% to gold gathering per level.'],
      fishing: ['Fisher', '+25% to food gathering per level.'],
      masters: ['Masters', '+20% to processing speed per level.'],
      settle: ['Hospitality', '−8% to the cost of settlers per level.'],
      spacious: ['Spacious houses', '+1 place in every house (+2 in a manor) per level.'],
      carpenter: ['Carpenter', '−8% to building costs per level.'],
      roads: ['Road builder', 'Resources next to a road from the main building are gathered faster (base +25%). +10% to that bonus per level.'],
      boats: ['Fast boats', 'New settlers arrive 15% faster per level.'],
      pioneers: ['Pioneers', '+1 settler at the start of every new island per level.'],
      explore: ['Cartographer', '−8% to scouting cost per level.'],
      stock: ['Thrifty supplies', '+100% starting resources on a new island per level.'],
      wind: ['Fair wind', 'On a new island one more neighbouring area is open from the start per level.'],
      finds: ['Finds', 'Every revealed area brings +5 wood, stone and food per level.'],
      sight: ['Keen sight', 'Hidden resources are visible through the fog of neighbouring areas.'],
      legacy: ['Legacy', '+10% prestige points per level.'],
      spelunk: ['Cave explorers', 'In the catacombs danger is 8% lower and loot 15% richer per level.'],
      trade: ['Trade ties', 'The market takes 3% less per level.'],
      cook: ['Cooks', 'Fed workers work another 10% faster per level.'],
      thrift: ['Frugality', 'Settlers eat 8% less per level.'],
      found: ['Foundation', 'A new island starts with the hut right away (main building II).'],
      pavers: ['Pavers', 'Roads cost 1 stone per tile instead of 2.'],
    },
  };

  // имена областей: те же индексы, что у русских списков
  G.REGION_NOUNS_EN = {
    forest: ['Forest', 'Thicket', 'Grove', 'Pinewood', 'Wilds'],
    mountain: ['Peak', 'Crags', 'Ridge', 'Cliff', 'Gorge'],
    hill: ['Hills', 'Highland', 'Barrow', 'Plateau'],
    coast: ['Shore', 'Bay', 'Cape', 'Shoal', 'Seaside', 'Gulf'],
    grass: ['Meadow', 'Valley', 'Glade', 'Heath', 'Field', 'Dale'],
  };
  G.REGION_ADJ_EN = ['Quiet', 'Dark', 'Hoary', 'Whispering', 'Ashen', 'Moonlit', 'Cold', 'Forgotten', 'Hazy', 'Far',
    'Old', 'Silent', 'Grey', 'Foggy', 'Northern', 'Southern', 'Windy', 'Lonely', 'White', 'Black', 'Sleeping', 'Gloomy'];

  // подменить названия и описания в данных игры (вызывается после data.js)
  G.applyLang = function () {
    if (G.lang !== 'en') return;
    document.documentElement.lang = 'en';
    document.title = 'Fog Island';
    G.TERRAIN.forEach((t, i) => { t.name = EN.TERRAIN[i]; });
    for (const k in EN.RES) if (G.RES[k]) { G.RES[k].name = EN.RES[k][0]; G.RES[k].desc = EN.RES[k][1]; }
    for (const k in EN.NODES) if (G.NODES[k]) { G.NODES[k].name = EN.NODES[k][0]; G.NODES[k].gen = EN.NODES[k][1]; G.NODES[k].desc = EN.NODES[k][2]; }
    G.HALL.forEach((h, i) => { h.name = EN.HALL[i]; });
    for (const k in EN.BUILDINGS) if (G.BUILDINGS[k]) { G.BUILDINGS[k].name = EN.BUILDINGS[k][0]; G.BUILDINGS[k].desc = EN.BUILDINGS[k][1]; }
    for (const k in EN.UPGRADES) if (G.UPGRADES[k]) { G.UPGRADES[k].name = EN.UPGRADES[k][0]; G.UPGRADES[k].desc = EN.UPGRADES[k][1]; }
    for (const k in EN.SKILLS) if (G.SKILLS[k]) { G.SKILLS[k].name = EN.SKILLS[k][0]; G.SKILLS[k].desc = EN.SKILLS[k][1]; }
  };

  // сменить язык: сохранить игру и перезапустить страницу
  G.setLang = function (l) {
    try { localStorage.setItem('fclick_lang', l); } catch (e) { /* ignore */ }
    if (G.Game && G.Game.s) G.Game.save();
    location.reload();
  };

  G.applyLang();
})();
