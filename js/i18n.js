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
      platinum: ['Platinum', 'A rare vein by the mountains. Without platinum there is no Town hall or Citadel, forge or level IV workshops; the jeweler makes jewels from it.'],
      food: ['Food', 'Berries, fish, crabs, jam, smoked fish, crab sticks and meals together. Settlers eat food, and food calls new settlers.'],
      goods: ['Goods', 'Beams, columns and jewels: for the monument, the Citadel and expensive buildings.'],
      berries: ['Berries', 'Gathered at berry bushes. Food: 1 berry = 1. A kitchen by a berry bush makes jam from them.'],
      fish: ['Fish', 'Caught at fishing spots. Food: 1 fish = 1. The smokehouse smokes it, a kitchen by fish cooks meals.'],
      crabs: ['Crabs', 'Caught at crab shoals. Food: 1 crab = 1. A smokehouse by a shoal makes crab sticks from them.'],
      jam: ['Jam', 'A kitchen by a berry bush makes it from berries. Food: 1 jam = 3.'],
      smoked: ['Smoked fish', 'A smokehouse by a fishing spot makes it from fish. Food: 1 smoked fish = 3.'],
      sticks: ['Crab sticks', 'A smokehouse by a crab shoal makes them from crabs. Food: 1 stick = 5.'],
      meals: ['Meals', 'A kitchen by a fishing spot cooks them from fish and crab sticks. The most filling food: 1 meal = 9. Settlers eat meals first, and while they do, everyone works faster.'],
      planks: ['Planks', 'The sawmill cuts them from wood.'],
      blocks: ['Blocks', 'The stonecutter carves them from stone.'],
      ingots: ['Ingots', 'The mine smelts gold into ingots.'],
      tools: ['Tools', 'The forge makes them from what is nearby: by a mine from ingots and planks, by a sawmill from planks, by a stonecutter from blocks. Needed for level IV buildings, the Town hall and the Citadel.'],
      beams: ['Beams', 'A joinery by a sawmill makes them from planks and tools. For the monument and the Citadel.'],
      columns: ['Columns', 'A carver by a stonecutter cuts them from blocks. For the monument and the Citadel.'],
      jewels: ['Jewels', 'A jeweler by a platinum vein makes them from platinum and ingots. The most precious good: for the monument.'],
    },
    NODES: {
      tree: ['Grove', 'grove', 'Old trees. A settler chops wood.'],
      stone: ['Stone boulder', 'boulder', 'A settler breaks off stone.'],
      gold: ['Gold vein', 'vein', 'A glinting vein in the rock. A settler mines gold.'],
      platinum: ['Platinum vein', 'platinum vein', 'A rare vein by the mountains. Platinum goes into the Town hall, the Citadel, the forge and level IV workshops.'],
      berry: ['Berry bush', 'berry bush', 'Bushes full of berries. A settler gathers berries.'],
      fish: ['Fishing spot', 'fishing spot', 'Fish live here. A settler fishes from the shore.'],
      crab: ['Crab shoal', 'crab shoal', 'Crabs live on the shoal. A settler catches them from the shore.'],
      cave: ['Catacombs', 'catacombs', 'A dark passage into the rock. Send a settler to explore: they come back with loot or not at all. When the levels run out, the vaults collapse.'],
      chest: ['Chest', 'chest', 'An old chest. Click to open it: there are various resources inside.'],
      relic: ['Relic', 'relic', 'An ancient thing of the first seafarers. Pick it up: it gives prestige points.'],
      camp: ['Abandoned camp', 'camp', 'Someone lived here before you. The king can search the camp: there may be treasure, or a beast.'],
      lair: ['Beast lair', 'lair', 'Beasts come out of here. The king can clear the lair: success brings rich loot and empties it, failure releases a pack of 10 wolves. A watchtower next to it keeps the beasts in.'],
    },
    HALL: ['Tent', 'Hut', "Elder's house", 'Town hall', 'Citadel'],
    BUILDINGS: {
      hall: ['Main building', 'Everything starts here. Upgrade it with the button at the bottom left: every level speeds up gathering and workshops. Roads lead from it to other buildings.'],
      road: ['Road', 'Drag or click a start and an end, and the road follows the shortest path. Without a road to the main building neither buildings nor settlers on resources work. With a road gathering is 25% faster, and settlers walk faster on it.'],
      house: ['House', 'Housing for new settlers. Its places count once a road leads to it. Buildings near the fog are needed to scout farther.'],
      sawmill: ['Sawmill', 'Turns wood into planks. Place it next to a grove.'],
      mason: ['Stonecutter', 'Carves stone into blocks. Place it next to a stone boulder.'],
      kitchen: ['Kitchen', 'By a berry bush makes jam: 2 berries → 1 jam (3 food). By a fishing spot cooks meals: 1 fish + 1 crab stick → 1 meal (9 food).'],
      smokehouse: ['Smokehouse', 'By a fishing spot smokes fish: 1 fish → 1 smoked fish (3 food). By a crab shoal makes crab sticks: 2 crabs → 1 stick (5 food).'],
      mine: ['Mine', 'Smelts gold into ingots: 3 gold → 1 ingot. Place it next to a gold vein.'],
      forge: ['Forge', 'Makes tools from what is nearby: by a mine from ingots and planks, by a sawmill from planks, by a stonecutter from blocks.'],
      guard: ['Watchtower', 'Put a settler in the tower as an archer: he protects settlers within 3 tiles, a beast dies from one shot. Next to a lair it keeps the beasts in. Does not work against the catacomb monster. Needs a road.'],
      market: ['Market', 'Barter resources at a labour-cost rate; every market has its own settings. Next to a resource the market specialises in it: trading it is better and fee-free. With a trader it trades on its own.'],
      pier: ['Pier', 'Placed by the sea. Send up to 10 settlers to sea: the ship waits for the crew, sails beyond the horizon and comes back with loot, or does not come back.'],
      manor: ['Manor', 'A large stone house. Needs a road.'],
      tower: ['Scout tower', 'Lookouts help the king: +1 second of scouting per second while the king is on site. Needs a road.'],
      joinery: ['Joinery', 'Makes beams from planks and tools: 4 planks + 1 tool → 2 beams. Place it next to a sawmill.'],
      carver: ['Carver', 'Cuts columns from blocks: 4 blocks + 1 tool → 2 columns. Place it next to a stonecutter.'],
      jeweler: ['Jeweler', 'Makes jewels from platinum and ingots: 2 platinum + 1 ingot → 1 jewel. Place it next to a platinum vein.'],
      obelisk: ['Obelisk', 'The monument of the colony next to the main building: +30% prestige points when you sail. One per island, 2×2 tiles, stands next to the main building.'],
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
      cookware: ['Copper pots', 'to kitchen and smokehouse speed'],
      boots: ["King's boots", "to the king's speed", 'The king reaches the fog, camps and lairs faster.'],
      bows: ['Yew bows', 'to the watchtower radius'],
      scales: ['Precise scales', 'to market auto-trade speed'],
      drills: ['Drills', 'to platinum gathering'],
      traps: ['Crab traps', 'to the crab catch'],
      whetstone: ['Whetstone', 'to level IV workshop speed'],
    },
    SKILLS: {
      start: ['First step', "The captain's first step. +1 second of scouting per click and opens the skill web."],
      click: ["King's haste", 'Every click on the fog saves one more second of scouting per level.'],
      crit: ["Smith's strike", '+3% chance of a critical click (×5) per level.'],
      temper: ['Tempering', '+2 to the critical click multiplier per level.'],
      tireless: ['Tireless', 'The king scouts faster on his own: +0.5 seconds of scouting per second per level.'],
      stride: ['Swift walker', 'The king walks 10% faster per level: he reaches the fog, camps and lairs sooner.'],
      hunter: ['Hunter', 'Clearing a lair succeeds 5% more often per level.'],
      conqueror: ['Conqueror', 'Keystone (instead of Defender): scouting is 30% cheaper, the king scouts 2 s/s faster.'],
      champion: ['Defender', 'Keystone (instead of Conqueror): +30% to lair clearing success, and a failure releases half as many wolves.'],
      prod: ['Diligence', '+10% to all gathering per level.'],
      lumber: ['Lumberjack', '+25% to wood gathering per level.'],
      quarry: ['Quarryman', '+25% to stone gathering per level.'],
      prospector: ['Prospector', '+25% to gold gathering per level.'],
      refiner: ['Platinum miner', '+25% to platinum gathering per level.'],
      abundance: ['Abundance', 'Keystone (instead of Artisans): all gathering at resources +50%.'],
      artisans: ['Artisans', 'Keystone (instead of Abundance): all workshops work 50% faster.'],
      fishing: ['Provider', '+25% to berries, fish and crabs per level.'],
      masters: ['Masters', '+20% to processing speed per level.'],
      toolsmith: ['Toolsmith', 'The forge, joinery, carver and jeweler work 15% faster per level.'],
      merchant: ['Merchant', 'Trades in the market specialty are another 10% better per level.'],
      feast: ['Feast', 'Kitchens and smokehouses work 15% faster per level.'],
      settle: ['Hospitality', '−6% to the cost of settlers per level.'],
      spacious: ['Spacious houses', '+1 place in every house (+2 in a manor) per level.'],
      carpenter: ['Carpenter', '−5% to building costs per level.'],
      roads: ['Road builder', 'Resources next to a road from the main building are gathered faster (base +25%). +10% to that bonus per level.'],
      boats: ['Fast boats', 'New settlers arrive 10% faster per level.'],
      mariners: ['Mariners', 'Pier voyages: 5% less danger and 15% more loot per level.'],
      navigator: ['Navigator', 'Pier voyages are 10% shorter per level.'],
      pioneers: ['Pioneers', '+1 settler at the start of every new island per level.'],
      archers: ['Archers', '+1 to the watchtower radius per level.'],
      tamer: ['Tamer', 'Beasts come out of lairs 15% less often per level.'],
      founder: ['Founder', 'Keystone (instead of Capital): settlers are 30% cheaper and arrive 30% faster.'],
      metropolis: ['Capital', 'Keystone (instead of Founder): +2 places in every house and manor.'],
      architect: ['Architect', 'Level IV and V buildings and main building upgrades are 5% cheaper per level.'],
      explore: ['Cartographer', '−5% to scouting cost per level.'],
      stock: ['Thrifty supplies', '+100% starting resources on a new island per level.'],
      wind: ['Fair wind', 'On a new island one more neighbouring area is open from the start per level.'],
      finds: ['Finds', 'Every revealed area brings +5 wood, stone and berries per level.'],
      sight: ['Keen sight', 'Hidden resources are visible through the fog of neighbouring areas.'],
      chronicle: ['Chronicler', 'Keystone (instead of Ancestry): +5% prestige points for every colonized island (up to +50%).'],
      ancestry: ['Ancestry', 'Keystone (instead of Chronicler): every island starts with +300 wood, stone and berries and 10 platinum.'],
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
