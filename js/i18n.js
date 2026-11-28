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
    TERRAIN: ['Sea', 'Shallows', 'Land', 'Land', 'Land', 'Land', 'Mountains'],
    RES: {
      wood: ['Wood', 'Settlers chop it at groves. Needed for almost every building.'],
      stone: ['Stone', 'Quarried at stone boulders. Roads and foundations.'],
      gold: ['Gold', "Veins in the mountains. Pays for the Scout's click, the mine smelts it into ingots."],
      food: ['Food', 'Berries, fish, smoked fish and meals together. Settlers eat food, and food calls new settlers.'],
      berries: ['Berries', 'Gathered at berry bushes. Food: 1 berry = 1. The kitchen cooks meals from berries.'],
      fish: ['Fish', 'Caught at fishing spots. Food: 1 fish = 1. The smokehouse makes smoked fish from it.'],
      smoked: ['Smoked fish', 'The smokehouse makes it from fish. Food: 1 smoked fish = 3.'],
      meals: ['Meals', 'The kitchen cooks them from berries. The most filling food: 1 meal = 5. Settlers eat meals first, and while they do, everyone works faster.'],
      planks: ['Planks', 'The sawmill cuts them from wood.'],
      blocks: ['Blocks', 'The mason carves them from stone.'],
      ingots: ['Ingots', 'The mine smelts gold into ingots.'],
      tools: ['Tools', 'The forge makes them from planks and ingots. Needed for the town hall, citadel, tower, pier and obelisk.'],
    },
    NODES: {
      tree: ['Grove', 'grove', 'Old trees. A settler chops wood.'],
      stone: ['Stone boulder', 'boulder', 'A settler breaks off stone.'],
      gold: ['Gold vein', 'vein', 'A glinting vein in the rock. A settler mines gold.'],
      berry: ['Berry bush', 'berry bush', 'Bushes full of berries. A settler gathers berries.'],
      fish: ['Fishing spot', 'fishing spot', 'Fish live here. A settler fishes from the shore.'],
      cave: ['Catacombs', 'catacombs', 'A dark passage into the rock. Send a settler to explore: they come back with loot or not at all. When the levels run out, the vaults collapse.'],
      chest: ['Chest', 'chest', 'An old chest. Click to open it: there are various resources inside.'],
      relic: ['Relic', 'relic', 'An ancient thing of the first seafarers. Pick it up: it gives prestige points.'],
      camp: ['Abandoned camp', 'camp', 'Someone lived here before you. The king can search the camp: there may be treasure, or a beast.'],
      lair: ['Beast lair', 'lair', 'Beasts come out of here and attack settlers nearby. A watchtower next to it keeps them in.'],
    },
    HALL: ['Tent', 'Hut', "Elder's house", 'Town hall', 'Citadel'],
    BUILDINGS: {
      hall: ['Main building', 'Everything starts here. Upgrade it with the button at the bottom left. Roads lead from it to other buildings.'],
      road: ['Road', 'Drag or click a start and an end, and the road follows the shortest path. Without a road to the main building neither buildings nor settlers on resources work. With a road gathering is 25% faster, and settlers walk faster on it.'],
      house: ['House', 'Housing for new settlers. Its places count once a road leads to it.'],
      sawmill: ['Sawmill', 'Turns wood into planks. Place it next to a grove.'],
      mason: ['Mason', 'Carves stone into blocks. Place it next to a stone boulder.'],
      kitchen: ['Kitchen', 'Cooks meals from berries: 2 berries (2 food) → 1 meal (5 food). Place it next to a berry bush.'],
      smokehouse: ['Smokehouse', 'Smokes fish: 1 fish (1 food) → 1 smoked fish (3 food). Place it at a fishing spot.'],
      mine: ['Mine', 'Smelts gold into ingots. Place it next to a gold vein.'],
      forge: ['Forge', 'Makes tools from planks and ingots. Can be placed anywhere.'],
      guard: ['Watchtower', 'Put a settler in the tower as an archer: he protects settlers within 3 tiles, a beast dies from one shot. Next to a lair it keeps the beasts in. Does not work against the catacomb monster. Needs a road.'],
      market: ['Market', 'Placed by the water. Barter resources at a labour-cost rate. With a trader it trades on its own.'],
      pier: ['Pier', 'Placed by the water. Send up to 10 settlers to sea: the ship sails beyond the horizon and comes back with loot, or does not come back.'],
      manor: ['Manor', 'A large stone house. Needs a road.'],
      tower: ['Scout tower', 'Lookouts help the king: +1 second of scouting per second. Needs a road.'],
      obelisk: ['Obelisk', 'A memorial of the colony: +30% prestige points when you sail. One per island, takes 2×2 tiles. Needs a road.'],
    },
    UPGRADES: {
      spyglass: ['Spyglass', "to the king's scouting", "The king explores the fog faster on his own, even when you don't click."],
      axes: ['Sharp axes', 'to wood gathering'],
      picks: ['Steel picks', 'to stone gathering'],
      sieve: ['Gold pans', 'to gold gathering'],
      baskets: ['Wicker baskets', 'to berry gathering'],
      nets: ['Fishing nets', 'to the fish catch'],
      carts: ['Carts', 'to workshop speed'],
      bellows: ['Forge bellows', 'to mine and forge speed'],
      pavement: ['Paved roads', 'to gathering by roads'],
      cellars: ['Cellars', 'to food per settler'],
      lighthouse: ['Lighthouse', 'to arrival speed'],
      torches: ['Torches', 'to catacomb danger'],
      fair: ['Fair', 'to market fee'],
    },
    SKILLS: {
      start: ['First step', "The captain's first step. +1 second of scouting per click and opens the skill web."],
      click: ["King's haste", 'Every click on the fog saves one more second of scouting per level.'],
      crit: ["Smith's strike", '+3% chance of a critical click (×5) per level.'],
      temper: ['Tempering', '+2 to the critical click multiplier per level.'],
      tireless: ['Tireless', 'The king scouts faster on his own: +0.5 seconds of scouting per second per level.'],
      prod: ['Diligence', '+10% to all gathering per level.'],
      lumber: ['Lumberjack', '+25% to wood gathering per level.'],
      quarry: ['Quarryman', '+25% to stone gathering per level.'],
      prospector: ['Prospector', '+25% to gold gathering per level.'],
      fishing: ['Provider', '+25% to berries and fish per level.'],
      masters: ['Masters', '+20% to processing speed per level.'],
      settle: ['Hospitality', '−6% to the cost of settlers per level.'],
      spacious: ['Spacious houses', '+1 place in every house (+2 in a manor) per level.'],
      carpenter: ['Carpenter', '−5% to building costs per level.'],
      roads: ['Road builder', 'Resources next to a road from the main building are gathered faster (base +25%). +10% to that bonus per level.'],
      boats: ['Fast boats', 'New settlers arrive 10% faster per level.'],
      mariners: ['Mariners', 'Pier voyages: 5% less danger and 15% more loot per level.'],
      pioneers: ['Pioneers', '+1 settler at the start of every new island per level.'],
      explore: ['Cartographer', '−5% to scouting cost per level.'],
      stock: ['Thrifty supplies', '+100% starting resources on a new island per level.'],
      wind: ['Fair wind', 'On a new island one more neighbouring area is open from the start per level.'],
      finds: ['Finds', 'Every revealed area brings +5 wood, stone and berries per level.'],
      sight: ['Keen sight', 'Hidden resources are visible through the fog of neighbouring areas.'],
      legacy: ['Legacy', '+10% prestige points per level.'],
      monument: ['Grand obelisk', 'The obelisk gives another +10% prestige points per level.'],
      spelunk: ['Cave explorers', 'In the catacombs danger is 5% lower and loot 15% richer per level.'],
      trade: ['Trade ties', 'The market takes 1% less per level. Together with the Fair the fee goes down to 0%.'],
      cook: ['Cooks', 'Meals energize more: another +10% to the speed of fed settlers per level.'],
      thrift: ['Frugality', 'Settlers eat 5% less per level.'],
      found: ['Foundation', 'A new island starts with the hut right away, at level two with the elder\'s house.'],
      pavers: ['Pavers', 'Roads cost 1 stone per tile instead of 2.'],
    },
    ISLANDS: { round: 'Round', small: 'Small', big: 'Big', long: 'Long', crescent: 'Crescent', twin: 'Twin', atoll: 'Atoll', mount: 'Mountain', fjord: 'Fjord', star: 'Star' },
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
    for (const k in EN.UPGRADES) if (G.UPGRADES[k]) { const u = G.UPGRADES[k]; u.name = EN.UPGRADES[k][0]; u.desc = EN.UPGRADES[k][1]; if (EN.UPGRADES[k][2]) u.note = EN.UPGRADES[k][2]; }
    for (const k in EN.SKILLS) if (G.SKILLS[k]) { G.SKILLS[k].name = EN.SKILLS[k][0]; G.SKILLS[k].desc = EN.SKILLS[k][1]; }
    for (const t of G.ISLANDS) if (EN.ISLANDS[t.id]) t.name = EN.ISLANDS[t.id];
  };

  // сменить язык: сохранить игру и перезапустить страницу
  G.setLang = function (l) {
    try { localStorage.setItem('fclick_lang', l); } catch (e) { /* ignore */ }
    if (G.Game && G.Game.s) G.Game.save();
    location.reload();
  };

  G.applyLang();
})();
