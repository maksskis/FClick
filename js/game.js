// Состояние игры, экономика, действия игрока, жители, сохранение
(function () {
  const G = (window.G = window.G || {});
  const B = G.BAL;
  // кто из работников ходит у своей постройки: стражник обходит башню, коптильщик и торговец носят товар
  const WORK_MOVE = { guard: 'patrol', smokehouse: 'shuttle', market: 'shuttle' };
  const SAVE_KEY = 'fclick_save_v2'; // v2: сброс всех сохранений (старое лежит под fclick_save_v1 и больше не читается)
  const SAVE_V = 7; // v7: крабы, платина, новые рецепты и ресурсы — остров из старой версии не совместим (престиж сохраняется)

  // --- простая шина событий
  const handlers = {};
  G.on = (n, f) => (handlers[n] = handlers[n] || []).push(f);
  G.emit = (n, d) => (handlers[n] || []).forEach((f) => f(d));

  const RES_SKILL = { wood: 'lumber', stone: 'quarry', gold: 'prospector', platinum: 'refiner', berries: 'fishing', fish: 'fishing', crabs: 'fishing' };
  const RES_UP = { wood: 'axes', stone: 'picks', gold: 'sieve', platinum: 'drills', berries: 'baskets', fish: 'nets', crabs: 'traps' };
  const emptyRes = () => { const r = {}; for (const k of G.RES_ORDER) r[k] = 0; return r; };
  // в каком порядке жители едят: сначала обеды (они бодрят), потом простую еду — ягоды, рыбу, крабов,
  // и только когда её нет — варенье, копчёную рыбу и палочки (они нужны для стройки, снаряжения и корабля)
  const EAT_ORDER = ['meals', 'berries', 'fish', 'crabs', 'jam', 'smoked', 'sticks'];
  // чем платят за жителя: сначала простой едой, обеды — в последнюю очередь
  const PAY_ORDER = ['berries', 'fish', 'crabs', 'jam', 'smoked', 'sticks', 'meals'];
  // скидка округляется вниз — иначе на дешёвых вещах (10 → 9,2 → 10) её не видно
  const discount = (v, k) => (k < 1 ? Math.max(1, Math.floor(v * k)) : Math.ceil(v));

  const Game = (G.Game = {
    w: null, // мир (генерируется из seed)
    s: null, // сохраняемое состояние
    roads: null, roadConn: null, bldAt: new Map(), nodeW: null, hallSet: new Set(),
    cap: 0, workers: 0, towers: 0, obelisks: 0, big: new Map(), clickTokens: 6,
    rates: {}, acc: {}, accT: 0, fed: 0, mealShare: 0, hungry: false,
    flows: {}, flowAcc: {}, // разбивка доходов и расходов по источникам
    people: [], beasts: [],

    // ---------- навыки и множители
    skill(id) { return (this.s && this.s.prestige.skills[id]) || 0; },
    // клик по туману сокращает разведку на столько секунд
    clickPower() { return 1 + this.s.pick + this.skill('click') + this.skill('start'); },
    critChance() { return 0.03 * this.skill('crit'); },
    critMult() { return B.critMult + 2 * this.skill('temper'); },
    // король разведывает сам: секунд разведки в секунду (+ башни и «Неутомимость»)
    autoRate() { return B.kingRate + (this.towerScout || 0) + 0.5 * this.skill('tireless') + G.UPGRADES.spyglass.step * this.up('spyglass') + (this.skill('conqueror') ? 2 : 0); },
    up(id) { return (this.s && this.s.up && this.s.up[id]) || 0; },
    upPct(id) { const d = G.UPGRADES[id]; return d ? (d.pct / 100) * this.up(id) : 0; },
    // каждый уровень главного здания выше первого ускоряет добычу и мастерские
    hallGather() { return 1 + G.HALL_BONUS.gather * ((this.s.hallLvl || 1) - 1); },
    hallWork() { return 1 + G.HALL_BONUS.work * ((this.s.hallLvl || 1) - 1); },
    prodMult(res) { return (1 + 0.1 * this.skill('prod')) * (1 + 0.25 * this.skill(RES_SKILL[res])) * (1 + this.upPct(RES_UP[res])) * this.hallGather() * (this.skill('abundance') ? 1.5 : 1); },
    processMult(type) {
      const hot = type === 'mine' || type === 'forge' ? 1 + this.upPct('bellows') : 1;
      const fine = G.BUILDINGS[type] && G.BUILDINGS[type].lvl === 4 ? 1 + this.upPct('whetstone') : 1;
      const cook = type === 'kitchen' || type === 'smokehouse' ? (1 + this.upPct('cookware')) * (1 + 0.15 * this.skill('feast')) : 1;
      const smith = type === 'forge' || type === 'joinery' || type === 'carver' || type === 'jeweler' ? 1 + 0.15 * this.skill('toolsmith') : 1;
      return (1 + 0.2 * this.skill('masters')) * (1 + this.upPct('carts')) * hot * fine * cook * smith * this.hallWork() * (this.skill('artisans') ? 1.5 : 1);
    },
    roadBonus() { return B.roadBonus + 0.1 * this.skill('roads') + this.upPct('pavement'); },
    foodPerResident() { return B.foodPerResident * (1 + this.upPct('cellars')) * Math.pow(0.95, this.skill('thrift')); },
    marketFee() { return Math.max(0, B.marketFee + this.upPct('fair') - 0.01 * this.skill('trade')); },
    // сытость — доля обедов в еде жителей: все обеды → +50% (и больше с «Поварами»)
    fedBonus() { return B.fedBonus + 0.1 * this.skill('cook'); },
    // пока по острову бегают волки, жители прячутся — вся работа вдвое медленнее
    fedMult() { return (1 + this.fedBonus() * this.fed) * (this.hungry ? B.hungerMult : 1) * (this.wolvesOut ? 0.5 : 1); },
    foodTotal() { let v = 0; for (const r of G.FOOD) v += (this.s.res[r] || 0) * G.FOOD_VALUE[r]; return v; },
    foodRate() { let v = 0; for (const r of G.FOOD) v += (this.rates[r] || 0) * G.FOOD_VALUE[r]; return v; },
    have(r) { return r === 'food' ? this.foodTotal() : this.s.res[r] || 0; },
    hallDef(lvl) { return G.HALL[(lvl || this.s.hallLvl) - 1]; },
    hallName() { return this.hallDef().name; },
    // жители приходят сами раз в минуту (быстрее с «Быстрыми лодками» и маяком)
    autoInterval() { return 2 * this.arrivalTime(); },
    arrivalTime() { return Math.max(5, B.arrivalTime * Math.pow(0.9, this.skill('boats')) * (1 - this.upPct('lighthouse')) * (1 - (this.arriveSyn || 0)) * (this.skill('founder') ? 0.7 : 1)); },
    capOf(t) {
      if (t === 'hall') return this.hallDef().cap + this.skill('pioneers');
      if (t === 'house') return G.BUILDINGS.house.cap + this.skill('spacious') + (this.skill('metropolis') ? 2 : 0);
      if (t === 'manor') return G.BUILDINGS.manor.cap + 2 * this.skill('spacious') + (this.skill('metropolis') ? 2 : 0);
      return 0;
    },
    costOf(type) {
      const c = G.BUILDINGS[type].cost || {};
      if (type === 'road') return { stone: Math.max(1, c.stone - this.skill('pavers')) };
      // Зодчий: постройки IV–V уровня дешевле
      const k = (1 - 0.05 * this.skill('carpenter')) * ((G.BUILDINGS[type].lvl || 1) >= 4 ? 1 - 0.05 * this.skill('architect') : 1);
      const out = {};
      for (const r in c) out[r] = discount(c[r], k);
      return out;
    },
    // цена жителя в еде: растёт плавно (10 + 0.3·n²), платится любой едой
    callCost() {
      const k = (1 - 0.06 * this.skill('settle')) * (this.skill('founder') ? 0.7 : 1);
      const n = Math.max(0, this.s.pop + this.s.queue.length - B.startPop);
      return discount(B.callBase + B.callQuad * n * n, k);
    },
    pickCost() { return Math.ceil(B.pickBase * Math.pow(B.pickGrowth, this.s.pick)); },
    get idle() { return this.s.pop - this.workers; },
    revealedCount() { return this.s.revealed.reduce((a, b) => a + (b ? 1 : 0), 0); },
    // цена разведки в секундах: король тратит её сам, клики сокращают
    exploreCost(rid) {
      const r = this.w.regions[rid], n = this.w.regions.length;
      const base = (B.exploreBase + r.land * B.exploreLand + r.water * B.exploreWater) * (1 + B.exploreHop * r.hops) * r.dens;
      const k = (1 + (B.exploreGrowth * (this.revealedCount() - 1)) / Math.max(1, n - 1)) * Math.pow(0.95, this.skill('explore')) * this.fogDensity() * (this.skill('conqueror') ? 0.7 : 1);
      return Math.max(3, Math.ceil(base * k));
    },
    fogDensity() { return 1 + B.islandGrowth * this.s.prestige.islands; },
    // граница разведки: шагов от стартовой области, зависит от уровня главного здания
    exploreLimit(lvl) {
      const L = G.EXPLORE_LIMIT[Math.min(G.EXPLORE_LIMIT.length, lvl || this.s.hallLvl) - 1];
      if (L >= 1) return L === 1 ? 99 : L;
      const maxH = this.w.maxHops || (this.w.maxHops = Math.max(...this.w.regions.map((r) => r.hops)));
      return Math.max(G.EXPLORE_LIMIT[0] + (L > 0.5 ? 2 : 1), Math.round(maxH * L) + 1);
    },
    // разведать можно область, к которой ведёт открытая суша (или мост) от главного здания:
    // сквозь горы и через воду король не ходит и не разведывает
    nextToOpen(rid) {
      if (rid < 0 || this.s.revealed[rid]) return false;
      return this.frontier().has(rid);
    },
    frontier() {
      if (this._front) return this._front;
      const w = this.w, W = w.W, H = w.H, N = W * H, front = new Set();
      const seen = new Uint8Array(N), q = [];
      const ok = (i) => this.isRevealedTile(i) && (this.walkable(i) || this.roads[i]);
      for (const t of w.hallTiles) { seen[t] = 1; q.push(t); }
      for (let k = 0; k < q.length; k++) {
        const c = q[k], cx = c % W, cy = (c / W) | 0;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const x = cx + dx, y = cy + dy;
          if (x < 0 || y < 0 || x >= W || y >= H) continue;
          const j = y * W + x;
          if (seen[j]) continue;
          if (ok(j)) { seen[j] = 1; q.push(j); continue; }
          const r = w.region[j];
          if (r >= 0 && !this.s.revealed[r] && this.walkable(j)) front.add(r);
        }
      }
      // запасной путь: если пешком больше некуда, а туман остался — по любой границе (чтобы не застрять)
      if (!front.size) {
        for (const r of w.regions) if (!this.s.revealed[r.id] && [...r.neighbors].some((n) => this.s.revealed[n])) front.add(r.id);
      }
      return (this._front = front);
    },
    explorable(rid) { return this.nextToOpen(rid) && this.w.regions[rid].hops <= this.exploreLimit() && this.nearCount(rid) >= this.nearNeed(rid); },
    // разведка вглубь: рядом с областью должны стоять постройки (кроме дорог), чем дальше — тем больше
    nearNeed(rid) { return G.exploreNeed(this.w.regions[rid].hops); },
    nearCount(rid) {
      if (!this._nearCnt) {
        const w = this.w, W = w.W, H = w.H, R = G.EXPLORE_NEAR, cnt = new Int16Array(w.regions.length);
        for (const [i, b] of this.bldAt) {
          const seen = new Set();
          for (const t of this.tilesOf(i, b)) {
            const x = t % W, y = (t / W) | 0;
            for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
              const nx = x + dx, ny = y + dy;
              if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
              const r = w.region[ny * W + nx];
              if (r >= 0 && !seen.has(r)) { seen.add(r); cnt[r]++; }
            }
          }
        }
        this._nearCnt = cnt;
      }
      return this._nearCnt[rid];
    },
    // клетки, где постройка засчитается для разведки областей, которым не хватает построек рядом
    nearBuildMask() {
      if (this._nbMask && this._nbKey === this._nearCnt && this._nbFront === this._front) return this._nbMask;
      const w = this.w, W = w.W, H = w.H, R = G.EXPLORE_NEAR, m = new Uint8Array(W * H);
      for (const r of w.regions) {
        if (!this.needsBuild(r.id)) continue;
        for (const t of r.tiles) {
          const x = t % W, y = (t / W) | 0;
          for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
            const nx = x + dx, ny = y + dy;
            if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
            const i = ny * W + nx;
            if (!m[i] && this.isRevealedTile(i) && this.walkable(i)) m[i] = 1;
          }
        }
      }
      this._nbKey = this._nearCnt; this._nbFront = this._front;
      return (this._nbMask = m);
    },
    // соседняя область в пределах границы, но рядом мало построек
    needsBuild(rid) { return this.nextToOpen(rid) && this.w.regions[rid].hops <= this.exploreLimit() && this.nearCount(rid) < this.nearNeed(rid); },
    // соседняя область, но за границей — нужен уровень главного здания
    beyondLimit(rid) { return this.nextToOpen(rid) && this.w.regions[rid].hops > this.exploreLimit(); },
    limitLevelFor(rid) {
      const h = this.w.regions[rid].hops;
      for (let l = 1; l <= G.EXPLORE_LIMIT.length; l++) if (this.exploreLimit(l) >= h) return l;
      return G.EXPLORE_LIMIT.length;
    },
    // снаряжение разведки: оплачивается один раз, когда игрок выбирает область
    supplyOf(rid) {
      const sup = this.w.regions[rid].supply || {}, k = this.fogDensity() * Math.pow(0.95, this.skill('explore')), out = {};
      for (const r in sup) out[r] = Math.max(1, Math.round(sup[r] * k));
      return out;
    },
    isPaid(rid) { return !!(this.s.paid && this.s.paid[rid]); },
    startExplore(rid) {
      if (!this.explorable(rid)) return { ok: false, reason: 'far' };
      if (this.isPaid(rid)) return { ok: true };
      const cost = this.supplyOf(rid);
      if (!this.canAfford(cost)) return { ok: false, reason: G.L('Для разведки не хватает: ', 'Scouting needs: ') + this.missing(cost) };
      this.pay(cost);
      this.s.paid[rid] = true;
      return { ok: true, paid: cost };
    },
    isHallTile(i) { return this.hallSet.has(i); },
    isBldTile(i) { return this.bldAt.has(i) || this.hallSet.has(i) || this.big.has(i); },
    // клетка → «якорь» постройки (у главного здания и обелиска 2×2 — левая верхняя клетка)
    anchorOf(i) { return this.hallSet.has(i) ? this.w.hall : this.big.has(i) ? this.big.get(i) : i; },
    bldAtTile(i) { return this.bldAt.get(this.anchorOf(i)); },
    tilesOf(i, b) {
      const W = this.w.W;
      if (b && b.t === 'hall') return this.w.hallTiles;
      if (b && G.BUILDINGS[b.t].size === 2) return [i, i + 1, i + W, i + W + 1];
      return [i];
    },
    countOf(t) { let n = 0; for (const [, b] of this.bldAt) if (b.t === t) n++; return n; },
    // синергия: партнёры рядом с постройкой — вплотную или через одну клетку; для стройки — какие будут у клетки i
    synPartners(type, tiles, self) {
      const sy = G.BUILDINGS[type] && G.BUILDINGS[type].syn, out = [];
      if (!sy) return out;
      const w = this.w, W = w.W, seen = new Set(), R = G.SYN_RANGE;
      for (const t of tiles) {
        const x = t % W, y = (t / W) | 0;
        for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= W || ny >= w.H) continue;
          const t2 = ny * W + nx, a = this.anchorOf(t2);
          if (a === self || seen.has(a)) continue;
          // ресурс рядом (роща, камень, ягоды, рыба, золото) — для мастерских
          const k = w.nodeAt[t2];
          if (k >= 0 && sy.with.includes(w.nodes[k].type) && this.isRevealedTile(t2)) { seen.add(a); out.push(t2); continue; }
          const b = this.bldAt.get(a);
          if (!b || !b.on || !sy.with.includes(b.t)) continue;
          seen.add(a); out.push(a);
        }
      }
      return out.slice(0, G.SYN_MAX);
    },
    synCount(i, b) { return this.synPartners(b.t, this.tilesOf(i, b), i).length; },
    // постройки рядом, которые новая постройка type на клетках tiles усилит (у них ещё есть место для бонуса)
    synBoosts(type, tiles) {
      const w = this.w, W = w.W, out = [], seen = new Set(), R = G.SYN_RANGE;
      for (const t of tiles) {
        const x = t % W, y = (t / W) | 0;
        for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= W || ny >= w.H) continue;
          const a = this.anchorOf(ny * W + nx);
          if (seen.has(a) || tiles.includes(a)) continue;
          seen.add(a);
          const b = this.bldAt.get(a), sy = b && G.BUILDINGS[b.t].syn;
          if (sy && b.on && sy.with.includes(type) && (b.syn || 0) < G.SYN_MAX) out.push(a);
        }
      }
      return out;
    },
    placeTiles(type, i) { const W = this.w.W; return G.BUILDINGS[type].size === 2 ? [i, i + 1, i + W, i + W + 1] : [i]; },
    synMult(b) { const sy = G.BUILDINGS[b.t].syn; return sy && sy.kind === 'speed' ? 1 + sy.per * (b.syn || 0) : 1; },
    isRevealedTile(i) { const r = this.w.region[i]; return r >= 0 && !!this.s.revealed[r]; },
    obeliskBonus() { return G.BUILDINGS.obelisk.prestige + 0.1 * this.skill('monument'); },
    prestigeGain() {
      const mult = 1 + 0.1 * this.skill('legacy') + this.obeliskBonus() * Math.min(1, this.obelisks) + (this.skill('chronicle') ? Math.min(0.5, 0.05 * this.s.prestige.islands) : 0);
      return Math.max(1, Math.floor((Math.pow(this.s.pop, 1.5) / 6) * mult));
    },

    // в цене может стоять «food» — любая еда по сытности
    canAfford(cost) {
      for (const r in cost) if (this.have(r) < cost[r] - 1e-9) return false;
      return true;
    },
    missing(cost) {
      const out = [];
      for (const r in cost) {
        const have = Math.floor(this.have(r));
        if (have < cost[r]) out.push(cost[r] - have + ' ' + G.RES[r].name.toLowerCase());
      }
      return out.join(', ');
    },
    pay(cost) {
      const spent = {};
      for (const r in cost) {
        if (r === 'food') Object.assign(spent, this.payFood(cost[r]));
        else { this.s.res[r] -= cost[r]; spent[r] = cost[r]; }
      }
      G.emit('spent', Object.assign({ food: cost.food }, spent));
    },
    payFood(units) {
      const used = {};
      for (const r of PAY_ORDER) {
        if (units <= 1e-9) break;
        const v = G.FOOD_VALUE[r], take = Math.min(this.s.res[r], units / v);
        if (take <= 0) continue;
        this.s.res[r] -= take; units -= take * v; used[r] = take;
      }
      return used;
    },

    // ---------- новый остров / загрузка
    freshState() {
      return {
        v: SAVE_V, seed: 0, phase: 'play', nextSeed: 0,
        res: emptyRes(),
        pop: B.startPop, revealed: [], progress: [], bld: [], roads: [], nodeW: [],
        pick: 0, target: -1, colonized: false,
        hallLvl: 1, queue: [], exp: [], caveDepth: {}, autoT: 0, ships: [], monster: null,
        paid: [], used: {}, lairT: {}, camp: null, lair: null, lairCD: {}, tips: {}, intro: false,
        market: { from: 'wood', to: 'stone', keep: 50, auto: false },
        up: {},
        stats: { clicks: 0, crits: 0, built: 0, called: 0, time: 0 },
        prestige: { points: 0, earned: 0, islands: 0, skills: {} },
        opts: { muted: false, tips: true },
        savedAt: Date.now(),
      };
    },

    randomSeed() { return (Math.random() * 2147483647) | 0; },

    newIsland(seed) {
      const s = this.s;
      s.seed = seed;
      s.phase = 'play';
      s.nextSeed = 0;
      this.w = G.generateWorld(seed);
      const w = this.w;
      const stock = 1 + this.skill('stock');
      s.res = emptyRes();
      for (const r in B.startRes) s.res[r] = B.startRes[r] * stock;
      // Родословная: остров начинается с запасом
      if (this.skill('ancestry')) { s.res.wood += 300; s.res.stone += 300; s.res.berries += 300; s.res.platinum += 10; }
      s.pop = B.startPop + this.skill('pioneers');
      s.revealed = w.regions.map((r) => r.id === w.startRegion);
      for (const t of w.hallTiles) s.revealed[w.region[t]] = true;
      s.progress = w.regions.map(() => 0);
      s.bld = [[w.hall, 'hall', 0]];
      s.mk = {};
      s.roads = [];
      s.nodeW = w.nodes.map(() => 0);
      s.pick = 0;
      s.target = -1;
      s.colonized = false;
      s.hallLvl = 1 + this.skill('found');
      s.up = {};
      s.queue = [];
      s.autoT = 0;
      s.exp = [];
      s.caveDepth = {};
      s.ships = [];
      s.monster = null;
      s.paid = w.regions.map(() => false);
      s.used = {};
      s.lairT = {};
      s.lair = null; s.lairCD = {};
      s.camp = null;
      this.beasts = [];
      s.savedAt = Date.now(); // новый остров: досчитывать время отсутствия не нужно
      this.buildRuntime();
      // Попутный ветер: сразу открыть самые дешёвые соседние области
      for (let n = 0; n < this.skill('wind'); n++) {
        let best = -1, bc = Infinity;
        w.regions.forEach((r) => {
          if (!this.explorable(r.id)) return;
          const c = this.exploreCost(r.id);
          if (c < bc) { bc = c; best = r.id; }
        });
        if (best >= 0) this.reveal(best, true);
      }
      this.spawnPeople();
      G.emit('world');
    },

    buildRuntime() {
      const s = this.s, w = this.w, N = w.W * w.H;
      this.rates = {}; this.acc = {}; this.accT = 0; this.fed = 0; this.mealShare = 0; this.hungry = false;
      this.entKey = undefined;
      this.flows = {}; this.flowAcc = {};
      this.hallSet = new Set(w.hallTiles);
      this.roads = new Uint8Array(N);
      for (const i of s.roads) if (!this.hallSet.has(i)) this.roads[i] = 1;
      this.bldAt = new Map();
      this.big = new Map();
      for (const [i, t, wk, node] of s.bld) {
        if (!G.BUILDINGS[t]) continue;
        const b = { t, w: wk ? 1 : 0, stalled: false, node: node === undefined ? -1 : node };
        this.bldAt.set(i, b);
        if (t !== 'hall' && G.BUILDINGS[t].size === 2) for (const j of this.tilesOf(i, b)) this.big.set(j, i);
      }
      s.ships = (s.ships || []).filter((sh) => this.bldAt.has(sh.i) || sh.fate === 'pirates');
      this.nodeW = Uint8Array.from(w.nodes.map((n, k) => (n.type !== 'cave' && s.nodeW[k]) ? 1 : 0));
      this.bindWorkshops();
      s.exp = (s.exp || []).filter((e) => w.nodes[e.k] && w.nodes[e.k].type === 'cave' && (s.caveDepth[e.k] || 0) < (w.nodes[e.k].maxDepth || 3));
      this.recalc();
    },

    serialize() {
      const s = this.s;
      s.roads = [];
      for (let i = 0; i < this.roads.length; i++) if (this.roads[i]) s.roads.push(i);
      s.bld = [];
      for (const [i, b] of this.bldAt) s.bld.push([i, b.t, b.w, b.node === undefined ? -1 : b.node]);
      s.nodeW = Array.from(this.nodeW);
      s.savedAt = Date.now();
      return JSON.stringify(s);
    },

    save() {
      if (!this.s) return;
      try { localStorage.setItem(SAVE_KEY, this.serialize()); } catch (e) { /* хранилище недоступно */ }
    },

    load() {
      let raw = null;
      try { raw = localStorage.getItem(SAVE_KEY); } catch (e) { raw = null; }
      if (!raw) return false;
      try {
        const data = JSON.parse(raw);
        const s = Object.assign(this.freshState(), data);
        s.res = Object.assign(this.freshState().res, data.res || {});
        s.stats = Object.assign(this.freshState().stats, data.stats || {});
        s.prestige = Object.assign(this.freshState().prestige, data.prestige || {});
        s.opts = Object.assign(this.freshState().opts, data.opts || {});
        s.market = Object.assign(this.freshState().market, data.market || {});
        // у каждого рынка свои настройки
        s.mk = {};
        for (const i in data.mk || {}) {
          const c = Object.assign({ from: 'wood', to: 'stone', keep: 50, auto: false }, data.mk[i]);
          if (!G.RES_ORDER.includes(c.from)) c.from = 'wood';
          if (!G.RES_ORDER.includes(c.to)) c.to = 'stone';
          s.mk[i] = c;
        }
        s.up = Object.assign({}, data.up || {});
        this.s = s;
        const fresh = () => {
          // остров из старой версии не подходит — престиж и навыки сохраняем, остров новый
          s.v = SAVE_V;
          this.newIsland(this.randomSeed());
          return true;
        };
        if (data.v !== SAVE_V) return fresh();
        this.w = G.generateWorld(s.seed);
        if (s.revealed.length !== this.w.regions.length) return fresh();
        if (!Array.isArray(s.paid) || s.paid.length !== this.w.regions.length) s.paid = this.w.regions.map(() => false);
        s.used = s.used || {}; s.lairT = s.lairT || {}; s.tips = s.tips || {}; s.lairCD = s.lairCD || {};
        this.buildRuntime();
        this.spawnPeople();
        return true;
      } catch (e) {
        console.warn('Сохранение повреждено, начинаем заново', e);
        return false;
      }
    },

    resetAll() {
      try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* ignore */ }
      this.s = this.freshState();
      this.newIsland(this.randomSeed());
    },

    // ---------- пересчёт производных величин
    recalc() {
      const w = this.w;
      // связность дорог с главным зданием
      const N = w.W * w.H;
      this.roadConn = new Uint8Array(N);
      const q = [];
      for (const h of w.hallTiles) {
        const hx = h % w.W, hy = (h / w.W) | 0;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const x = hx + dx, y = hy + dy;
          if (x < 0 || y < 0 || x >= w.W || y >= w.H) continue;
          const j = y * w.W + x;
          if (this.roads[j] && !this.roadConn[j]) { this.roadConn[j] = 1; q.push(j); }
        }
      }
      for (let k = 0; k < q.length; k++) {
        const c = q[k], cx = c % w.W, cy = (c / w.W) | 0;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const x = cx + dx, y = cy + dy;
          if (x < 0 || y < 0 || x >= w.W || y >= w.H) continue;
          const j = y * w.W + x;
          if (this.roads[j] && !this.roadConn[j]) { this.roadConn[j] = 1; q.push(j); }
        }
      }
      // постройки работают, только если к ним ведёт дорога от главного здания
      let cap = 0, workers = 0, towers = 0, obelisks = 0;
      this._front = null; this._reach = null; this._nearCnt = null; // дороги и постройки могли открыть путь к новым областям
      // какая мастерская заняла какую точку; откуда кузница берёт сырьё; какой у мастерской рецепт
      this.nodeClaim = new Map();
      for (const [i, b] of this.bldAt) {
        if (b.node >= 0) this.nodeClaim.set(b.node, i);
        b.src = this.srcOf(i, b);
        b.rec = this.recipeOf(b);
      }
      for (const [i, b] of this.bldAt) b.on = b.t === 'hall' || this.tilesOf(i, b).some((t) => this.connected(t));
      // синергия: сколько подходящих работающих построек рядом (не больше SYN_MAX)
      let arrive = 0, scout = 0;
      for (const [i, b] of this.bldAt) {
        b.syn = this.synCount(i, b);
        const sy = G.BUILDINGS[b.t].syn;
        if (b.w) workers++;
        if (!b.on) continue;
        cap += this.capOf(b.t) + (sy && sy.kind === 'cap' ? b.syn * sy.per : 0);
        if (sy && sy.kind === 'arrive') arrive += b.syn * sy.per;
        if (b.t === 'tower') { towers++; scout += G.BUILDINGS.tower.autoclick + (sy ? b.syn * sy.per : 0); }
        if (b.t === 'obelisk') obelisks++;
      }
      this.arriveSyn = Math.min(0.5, arrive);
      this.towerScout = scout;
      for (let k = 0; k < this.nodeW.length; k++) if (this.nodeW[k]) workers++;
      workers += this.s.exp.length;
      for (const sh of this.s.ships) if (sh.t > 0) workers += sh.crew;
      this.computeEntrances();
      this.cap = cap; this.workers = workers; this.towers = towers; this.obelisks = obelisks;
    },

    // У постройки один вход: дорога снизу (там дверь), иначе сбоку, иначе сверху.
    // Рисуется только этот подход — остальные соседние дороги здание не «трогают».
    computeEntrances() {
      const w = this.w, W = w.W, H = w.H;
      const ent = new Map();
      for (const [i, b] of this.bldAt) {
        const tiles = this.tilesOf(i, b);
        const own = new Set(tiles);
        let best = -1, bs = -Infinity;
        for (const t of tiles) {
          const x = t % W, y = (t / W) | 0;
          for (const [dx, dy, pri] of [[0, 1, 4], [-1, 0, 2], [1, 0, 2], [0, -1, 1]]) {
            const nx = x + dx, ny = y + dy;
            if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
            const j = ny * W + nx;
            if (own.has(j) || !this.roads[j]) continue;
            const sc = (this.roadConn[j] ? 100 : 0) + pri * 10 - nx * 0.01;
            if (sc > bs) { bs = sc; best = j; }
          }
        }
        if (best >= 0) ent.set(i, best);
      }
      const key = [...ent].join(';');
      const changed = this.entKey !== undefined && this.entKey !== key;
      this.entrance = ent;
      this.entKey = key;
      if (changed) G.emit('roadsVisual');
    },
    // ведёт ли дорога road в здание на клетке j (для отрисовки)
    isEntrance(road, j) {
      return !!this.entrance && this.entrance.get(this.anchorOf(j)) === road;
    },

    connected(i) {
      const w = this.w, x = i % w.W, y = (i / w.W) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w.W || ny >= w.H) continue;
        const j = ny * w.W + nx;
        if (this.roadConn[j] || this.hallSet.has(j)) return true;
      }
      return false;
    },

    // без дороги к главному зданию житель на ресурсе ничего не добывает; с дорогой — ещё и бонус дорог
    nodeRate(k) {
      const n = this.w.nodes[k], def = G.NODES[n.type];
      if (!this.connected(n.i)) return 0;
      return def.rate * this.prodMult(def.res) * (1 + this.roadBonus()) * this.nodeSynMult(k) * this.fedMult();
    },
    // точку заняла работающая мастерская — добыча больше
    nodeSyn(k) { const i = this.nodeClaim ? this.nodeClaim.get(k) : undefined; const b = i !== undefined && this.bldAt.get(i); return !!(b && b.on); },
    nodeSynMult(k) { return this.nodeSyn(k) ? 1 + G.NODE_SYN : 1; },
    // рецепт мастерской: по точке, которую она заняла, или по постройке рядом
    recipeOf(b) {
      const def = G.BUILDINGS[b.t];
      if (!def || !def.recipes) return null;
      if (def.near) return b.node >= 0 && this.w.nodes[b.node] ? G.recipeAt(b.t, this.w.nodes[b.node].type) : null;
      if (def.nearB) return b.src ? G.recipeAt(b.t, b.src) : null;
      return def.recipes[0];
    },
    // постройка-источник рядом для кузницы, столярни, камнерезни (по порядку рецептов)
    srcOf(i, b) {
      const def = G.BUILDINGS[b.t];
      if (!def.nearB) return null;
      const near = new Set();
      const w = this.w, W = w.W, R = G.SYN_RANGE;
      for (const t of this.tilesOf(i, b)) {
        const x = t % W, y = (t / W) | 0;
        for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= W || ny >= w.H) continue;
          const a = this.anchorOf(ny * W + nx), bb = a !== i && this.bldAt.get(a);
          if (bb) near.add(bb.t);
        }
      }
      for (const rc of def.recipes) if (near.has(rc.at)) return rc.at;
      return null;
    },
    nearBOk(type, i) {
      const def = G.BUILDINGS[type];
      if (!def.nearB) return true;
      const w = this.w, W = w.W, R = G.SYN_RANGE;
      for (const t of this.placeTiles(type, i)) {
        const x = t % W, y = (t / W) | 0;
        for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= W || ny >= w.H) continue;
          const bb = this.bldAtTile(ny * W + nx);
          if (bb && def.nearB.includes(bb.t)) return true;
        }
      }
      return false;
    },
    nearHallOk(type, i) {
      const def = G.BUILDINGS[type], w = this.w, W = w.W;
      if (!def.nearHall) return true;
      for (const t of this.placeTiles(type, i)) for (const h of w.hallTiles) {
        if (Math.max(Math.abs((t % W) - (h % W)), Math.abs(((t / W) | 0) - ((h / W) | 0))) <= def.nearHall) return true;
      }
      return false;
    },

    bldSpeed(i) {
      const b = this.bldAt.get(i);
      return this.processMult(b && b.t) * (b ? this.synMult(b) : 1) * this.fedMult();
    },

    // учёт потока ресурса по источнику (для подсказок сверху)
    flow(r, label, amt, n) {
      const fa = (this.flowAcc[r] = this.flowAcc[r] || {});
      const e = (fa[label] = fa[label] || { amt: 0, n: 0 });
      e.amt += amt;
      e.n = n;
    },

    // ---------- экономика
    update(dt) {
      const s = this.s;
      if (s.phase !== 'play') return;
      s.stats.time += dt;
      const before = {};
      for (const r of G.RES_ORDER) before[r] = s.res[r];

      // жители едят: сначала обеды, потом копчёную рыбу, рыбу и ягоды (по сытности).
      // После колонизации по 100 каждой еды — запас для корабля: его едят, только если другой еды нет
      const total = s.pop * this.foodPerResident() * dt;
      let need = total, mealUnits = 0;
      const keep = this.shipKeep();
      for (const pass of [keep, 0]) {
        for (const r of EAT_ORDER) {
          if (need <= 1e-12) break;
          const v = G.FOOD_VALUE[r], take = Math.min(Math.max(0, s.res[r] - (pass ? G.VOYAGE_NEED[r] || 0 : 0)), need / v);
          if (take <= 0) continue;
          s.res[r] -= take; need -= take * v;
          if (r === 'meals') mealUnits += take * v;
          this.flow(r, G.L('Жители едят', 'Settlers eat'), -take, s.pop);
        }
        if (need <= 1e-12 || !keep) break;
      }
      const wasHungry = this.hungry;
      this.hungry = need > 1e-9;
      if (this.hungry && !wasHungry) G.emit('hunger', true);
      if (!this.hungry && wasHungry) G.emit('hunger', false);
      // сытость: какая доля еды пришлась на обеды (плавно)
      this.mealShare = total > 0 ? mealUnits / total : 0;
      const kf = 1 - Math.exp(-dt / 4);
      this.fed += (this.mealShare - this.fed) * kf;
      // клики по туману копятся не быстрее B.clickRate в секунду
      this.clickTokens = Math.min(B.clickRate, (this.clickTokens || 0) + B.clickRate * dt);

      // добыча
      const w = this.w;
      const nodeCnt = {};
      for (let k = 0; k < this.nodeW.length; k++) if (this.nodeW[k]) nodeCnt[w.nodes[k].type] = (nodeCnt[w.nodes[k].type] || 0) + 1;
      for (let k = 0; k < this.nodeW.length; k++) {
        if (!this.nodeW[k]) continue;
        const t = w.nodes[k].type, r = G.NODES[t].res, a = this.nodeRate(k) * dt;
        s.res[r] += a;
        this.flow(r, G.NODES[t].name, a, nodeCnt[t]);
      }
      // переработка: только у построек с рабочим и дорогой
      const bCnt = {};
      for (const [, b] of this.bldAt) if (b.w && b.on && b.rec) bCnt[b.t] = (bCnt[b.t] || 0) + 1;
      for (const [, b] of this.bldAt) {
        const def = G.BUILDINGS[b.t], rc = b.rec;
        if (!rc) { b.stalled = false; continue; }
        if (!b.w || !b.on) { b.stalled = false; continue; }
        const want = (dt / rc.time) * this.processMult(b.t) * this.synMult(b) * this.fedMult();
        let can = want;
        for (const r in rc.input) can = Math.min(can, s.res[r] / rc.input[r]);
        can = Math.max(0, can);
        for (const r in rc.input) { s.res[r] -= rc.input[r] * can; this.flow(r, def.name, -rc.input[r] * can, bCnt[b.t]); }
        for (const r in rc.output) { s.res[r] += rc.output[r] * can; this.flow(r, def.name, rc.output[r] * can, bCnt[b.t]); }
        b.stalled = can < want * 0.95;
      }
      // авто-обмен: каждый рынок с торговцем меняет по своим настройкам излишки сверх порога
      for (const { i } of this.markets()) {
        const mk = this.mkOf(i);
        if (!mk.auto || mk.from === mk.to) continue;
        const sp = this.autoTradeSpeed(i);
        const give = Math.min(sp * dt, Math.max(0, s.res[mk.from] - mk.keep));
        if (give <= 0) continue;
        const get = give * this.tradeRate(mk.from, mk.to, i);
        s.res[mk.from] -= give;
        s.res[mk.to] += get;
        this.flow(mk.from, G.L('Рынок', 'Market'), -give, 1);
        this.flow(mk.to, G.L('Рынок', 'Market'), get, 1);
      }
      // очередь прибывающих жителей: по одному
      if (s.queue.length) {
        s.queue[0].t -= dt;
        if (s.queue[0].t <= 0) {
          s.queue.shift();
          s.pop++;
          this.addPerson(true);
          G.emit('arrived');
        }
      }
      // жители приходят сами, если есть место и нет голода (иначе таймер ждёт)
      if (s.pop + s.queue.length < this.cap && !this.hungry) {
        s.autoT = (s.autoT || 0) + dt;
        if (s.autoT >= this.autoInterval()) {
          s.autoT = 0;
          s.pop++;
          this.addPerson(true);
          G.emit('arrived', { auto: true });
        }
      }
      // экспедиции в катакомбы
      for (let k = s.exp.length - 1; k >= 0; k--) {
        const e = s.exp[k];
        e.t -= dt;
        if (e.t <= 0) { s.exp.splice(k, 1); this.finishExpedition(e); }
      }
      // корабли с причала
      for (let k = s.ships.length - 1; k >= 0; k--) {
        const sh = s.ships[k];
        if (sh.board) {
          sh.boardT += dt;
          if (G.offline || sh.boardT > 90 || this.crewAboard(sh) >= sh.crew) { sh.board = false; G.emit('shipOut', sh.i); }
        } else if (sh.t > 0) {
          sh.t -= dt;
          if (sh.t <= 0) this.finishShip(sh);
        } else {
          sh.leave = (sh.leave || 0) + dt; // пираты уплывают
          if (sh.leave > 8) s.ships.splice(k, 1);
        }
      }
      // чудовище из руин бежит к морю
      if (s.monster) this.updateMonster(dt);
      // король обыскивает заброшенный лагерь
      if (s.camp && this.kingNearNode(s.camp.k)) { s.camp.t -= dt; if (s.camp.t <= 0) this.finishCamp(); }
      if (s.lair && this.kingNearNode(s.lair.k)) { s.lair.t -= dt; if (s.lair.t <= 0) this.finishLair(); }
      // логова зверей: раз в пару минут выпускают зверя, если рядом нет сторожевой башни
      for (let k = 0; k < this.w.nodes.length; k++) {
        const n = this.w.nodes[k];
        if (n.type !== 'lair' || s.used[k] || !this.isRevealedTile(n.i) || this.guardedTile(n.i) !== null) continue;
        if (s.lairT[k] === undefined) s.lairT[k] = B.lairEvery * (0.6 + Math.random() * 0.6);
        s.lairT[k] -= dt;
        if (s.lairT[k] <= 0) {
          s.lairT[k] = B.lairEvery * (1 + 0.15 * this.skill('tamer')) * (0.7 + Math.random() * 0.6);
          this.spawnBeast(n.x * G.TILE + 8, n.y * G.TILE + 8, 1);
        }
      }
      // автоматическая разведка
      const ar = this.autoRate();
      if (ar > 0) {
        const t = this.autoTarget();
        if (t >= 0 && this.kingAt(t)) this.addExplore(t, ar * dt, true);
      }

      for (const r of G.RES_ORDER) {
        if (s.res[r] < 0) s.res[r] = 0;
        this.acc[r] = (this.acc[r] || 0) + (s.res[r] - before[r]);
      }
      this.accT += dt;
      if (this.accT >= 1) {
        for (const r of G.RES_ORDER) {
          const v = this.acc[r] / this.accT;
          this.rates[r] = this.rates[r] === undefined ? v : this.rates[r] * 0.5 + v * 0.5;
          this.acc[r] = 0;
          const fa = this.flowAcc[r] || {};
          const out = {};
          for (const label in fa) if (Math.abs(fa[label].amt) > 1e-9) out[label] = { rate: fa[label].amt / this.accT, n: fa[label].n };
          this.flows[r] = out;
        }
        this.flowAcc = {};
        this.accT = 0;
      }
    },

    // король разведывает только снаряжённые области
    autoTarget() {
      const s = this.s;
      if (s.target >= 0 && this.explorable(s.target) && this.isPaid(s.target)) return s.target;
      let best = -1, bc = Infinity;
      for (const r of this.w.regions) {
        if (!this.explorable(r.id) || !this.isPaid(r.id)) continue;
        const left = this.exploreCost(r.id) - s.progress[r.id];
        if (left < bc) { bc = left; best = r.id; }
      }
      return best;
    },

    // ---------- разведка
    exploreClick(rid) {
      if (!this.explorable(rid)) return { ok: false, reason: this.beyondLimit(rid) ? 'limit' : this.needsBuild(rid) ? 'build' : 'far' };
      // первый клик снаряжает разведку
      let paid = null;
      if (!this.isPaid(rid)) {
        const st = this.startExplore(rid);
        if (!st.ok) return { ok: false, reason: 'supply', text: st.reason, cost: this.supplyOf(rid) };
        paid = st.paid;
        this.s.target = rid;
        return { ok: true, paid, amt: 0, crit: false, revealed: false };
      }
      // король сначала должен дойти до области — издалека он не разведывает
      if (!this.kingAt(rid)) { this.s.target = rid; return { ok: false, reason: 'walking' }; }
      // король не успевает за слишком частыми кликами
      if (this.clickTokens < 1) { this.s.target = rid; return { ok: false, reason: 'fast' }; }
      this.clickTokens -= 1;
      let amt = this.clickPower();
      let crit = false;
      if (Math.random() < this.critChance()) { amt *= this.critMult(); crit = true; this.s.stats.crits++; }
      this.s.stats.clicks++;
      this.s.target = rid;
      const revealed = this.addExplore(rid, amt);
      return { ok: true, amt, crit, revealed };
    },

    // король стоит у области и разведывает её (пока игры не было — считаем, что дошёл)
    kingAt(rid) {
      const k = this.king;
      return !!G.offline || !!(k && k.mode === 'scout' && k.rid === rid);
    },
    // король на месте находки: стоит рядом (не идёт)
    kingNearNode(kk) {
      const k = this.king, n = this.w.nodes[kk];
      if (G.offline) return true;
      if (!k || !n || k.moving || k.path.length) return false;
      return Math.hypot(k.x - (n.x * G.TILE + 8), k.y + 6 - (n.y * G.TILE + 10)) < 26;
    },
    addExplore(rid, amt, auto) {
      const s = this.s;
      if (!this.isPaid(rid)) return false;
      s.progress[rid] += amt;
      if (s.progress[rid] >= this.exploreCost(rid)) {
        this.reveal(rid, false, auto);
        return true;
      }
      return false;
    },

    reveal(rid, silent, auto) {
      const s = this.s;
      if (rid < 0 || rid === undefined || s.revealed[rid]) return;
      s.revealed[rid] = true;
      this._front = null;
      s.progress[rid] = 0;
      if (s.target === rid) s.target = -1;
      let finds = 0;
      if (!silent && this.skill('finds')) {
        finds = 5 * this.skill('finds');
        s.res.wood += finds; s.res.stone += finds; s.res.berries += finds;
      }
      G.emit('reveal', { rid, silent, auto, finds });
      if (!silent && this.revealedCount() === this.w.regions.length && !s.colonized) {
        s.colonized = true;
        G.emit('colonized');
      }
    },

    // ---------- жители на точках и в зданиях
    toggleNode(k) {
      if (this.w.nodes[k].type === 'cave') return this.sendExpedition(k);
      if (G.NODES[this.w.nodes[k].type].find) return this.openFind(k);
      if (this.nodeW[k]) {
        this.nodeW[k] = 0;
        this.recalc();
        this.releasePerson({ kind: 'node', k });
        return { ok: true, on: false };
      }
      if (this.idle <= 0) return { ok: false, reason: G.L('Нет свободных жителей', 'No free settlers') };
      this.nodeW[k] = 1;
      this.recalc();
      this.assignPerson({ kind: 'node', k });
      return { ok: true, on: true };
    },

    // ---------- сам: левый клик по ресурсу — собрать, по мастерской — поработать (общий лимит кликов с разведкой)
    handMult() { return 1 + 0.25 * (this.clickPower() - 1); },
    gatherAmt(k) {
      const def = G.NODES[this.w.nodes[k].type];
      return def.rate * B.gatherSec * this.prodMult(def.res) * this.nodeSynMult(k) * this.handMult();
    },
    gatherClick(k) {
      const n = this.w.nodes[k], def = G.NODES[n.type];
      if (!def.res || def.find || n.type === 'cave') return { ok: false, reason: '' };
      if (this.clickTokens < 1) return { ok: false, reason: 'fast' };
      this.clickTokens -= 1;
      const amt = this.gatherAmt(k);
      this.s.res[def.res] += amt;
      this.s.stats.gathered = (this.s.stats.gathered || 0) + 1;
      return { ok: true, res: def.res, amt };
    },
    workClick(i) {
      const b = this.bldAt.get(i), def = b && G.BUILDINGS[b.t], rc = b && b.rec;
      if (!def || !def.recipes) return { ok: false, reason: '' };
      if (!rc) return { ok: false, reason: G.L('Рядом нет нужного ресурса или мастерской', 'Nothing nearby to work with') };
      // для нового цикла нужно сырьё на весь цикл — его берут, когда цикл готов
      for (const r in rc.input) {
        if (this.s.res[r] < rc.input[r]) return { ok: false, reason: G.L('Не хватает: ', 'Missing: ') + this.missing(rc.input) };
      }
      if (this.clickTokens < 1) return { ok: false, reason: 'fast' };
      this.clickTokens -= 1;
      b.hand = (b.hand || 0) + B.workStep * this.processMult(b.t) * this.synMult(b) * this.handMult();
      this.s.stats.gathered = (this.s.stats.gathered || 0) + 1;
      let done = 0;
      while (b.hand >= 1 && Object.keys(rc.input).every((r) => this.s.res[r] >= rc.input[r])) {
        b.hand -= 1; done++;
        for (const r in rc.input) this.s.res[r] -= rc.input[r];
        for (const r in rc.output) this.s.res[r] += rc.output[r];
      }
      if (b.hand >= 1) b.hand = 0.999;
      return { ok: true, done, out: rc.output, prog: b.hand };
    },
    toggleBuilding(i) {
      const b = this.bldAt.get(i);
      if (!b || !G.BUILDINGS[b.t].worker) return { ok: false, reason: '' };
      if (b.w) {
        b.w = 0;
        this.recalc();
        this.releasePerson({ kind: 'bld', i });
        return { ok: true, on: false };
      }
      if (this.idle <= 0) return { ok: false, reason: G.L('Нет свободных жителей', 'No free settlers') };
      b.w = 1;
      this.recalc();
      this.assignPerson({ kind: 'bld', i });
      return { ok: true, on: true };
    },

    callResident() {
      const cost = this.callCost();
      if (this.s.pop + this.s.queue.length >= this.cap) return { ok: false, reason: G.L('Нет свободных мест — постройте дом и проведите к нему дорогу', 'No free places: build a house and lead a road to it') };
      if (this.foodTotal() < cost) return { ok: false, reason: G.L('Не хватает еды: нужно ', 'Not enough food: need ') + cost };
      this.pay({ food: cost });
      this.s.queue.push({ t: this.arrivalTime() });
      this.s.stats.called++;
      return { ok: true };
    },

    buyPick() {
      const c = this.pickCost();
      if (this.s.res.gold < c) return { ok: false, reason: G.L('Не хватает золота: нужно ', 'Not enough gold: need ') + c };
      this.pay({ gold: c });
      this.s.pick++;
      return { ok: true };
    },

    // ---------- улучшения города
    upCost(id) {
      const d = G.UPGRADES[id], k = Math.pow(d.grow, this.up(id)), out = {};
      for (const r in d.cost) out[r] = Math.ceil(d.cost[r] * k);
      return out;
    },
    // ветка паутины открывается, когда у родителя есть хотя бы один уровень
    upLocked(id) { const p = G.UPGRADES[id].parent; return !!p && this.up(p) < 1; },
    buyUp(id) {
      const d = G.UPGRADES[id];
      if (this.upLocked(id)) return { ok: false, reason: G.L('Сначала улучшите: ', 'Upgrade first: ') + G.UPGRADES[d.parent].name };
      if (this.up(id) >= d.max) return { ok: false, reason: G.L('Улучшено до предела', 'Fully upgraded') };
      const cost = this.upCost(id);
      if (!this.canAfford(cost)) return { ok: false, reason: G.L('Не хватает: ', 'Missing: ') + this.missing(cost) };
      this.pay(cost);
      this.s.up[id] = this.up(id) + 1;
      this.recalc();
      return { ok: true, cost };
    },
    upsAffordable() {
      let n = 0;
      for (const id in G.UPGRADES) if (!this.upLocked(id) && this.up(id) < G.UPGRADES[id].max && this.canAfford(this.upCost(id))) n++;
      return n;
    },

    // ---------- главное здание
    upgradeHall() {
      const s = this.s, next = G.HALL[s.hallLvl];
      if (!next) return { ok: false, reason: G.L('Главное здание уже на высшем уровне', 'The main building is at its top level') };
      const cost = this.costOfHall();
      if (!this.canAfford(cost)) return { ok: false, reason: G.L('Не хватает: ', 'Missing: ') + this.missing(cost) };
      this.pay(cost);
      s.hallLvl++;
      this.recalc();
      G.emit('tile', this.w.hall);
      G.emit('hallUp', s.hallLvl);
      return { ok: true, cost };
    },
    costOfHall() {
      const next = G.HALL[this.s.hallLvl];
      if (!next) return null;
      const k = (1 - 0.05 * this.skill('carpenter')) * (1 - 0.05 * this.skill('architect')), out = {};
      for (const r in next.cost) out[r] = discount(next.cost[r], k);
      return out;
    },
    unlocksAt(lvl) { return G.BUILD_ORDER.filter((t) => G.BUILDINGS[t].lvl === lvl); },

    // ---------- катакомбы: у каждых 2–10 ярусов, после последнего своды рушатся
    caveDepth(k) { return this.s.caveDepth[k] || 0; },
    caveMax(k) { return this.w.nodes[k].maxDepth || 3; },
    caveGone(k) { return this.w.nodes[k].type === 'cave' && this.caveDepth(k) >= this.caveMax(k); },
    caveTime(k) { return 40 + 12 * this.caveDepth(k); },
    expeditionAt(k) { return this.s.exp.find((e) => e.k === k); },
    sendExpedition(k) {
      if (this.caveGone(k)) return { ok: false, reason: G.L('Катакомбы обрушились', 'The catacombs have collapsed') };
      if (this.expeditionAt(k)) return { ok: false, reason: G.L('Житель уже внутри', 'A settler is already inside') };
      if (this.idle <= 0) return { ok: false, reason: G.L('Нет свободных жителей', 'No free settlers') };
      const dur = this.caveTime(k), d = this.caveDepth(k);
      // опасность у каждого похода своя и заранее неизвестна
      const risk = Math.min(0.8, 0.08 + Math.random() * 0.42 + 0.04 * d) * (1 + this.upPct('torches')) * Math.pow(0.95, this.skill('spelunk'));
      this.s.exp.push({ k, t: dur, dur, risk });
      this.s.stats.caves = (this.s.stats.caves || 0) + 1;
      this.recalc();
      this.assignPerson({ kind: 'cave', k });
      return { ok: true, on: true };
    },
    finishExpedition(e) {
      const s = this.s, d = this.caveDepth(e.k), max = this.caveMax(e.k);
      const risk = e.risk === undefined ? 0.3 : e.risk;
      // в катакомбах с чудовищем житель может встретить его (редко)
      const monster = !!this.w.nodes[e.k].monster && Math.random() < 0.15;
      if (monster || Math.random() < risk) {
        s.pop = Math.max(0, s.pop - 1);
        this.killPerson({ kind: 'cave', k: e.k });
        this.recalc();
        G.emit('expedition', { ok: false, k: e.k, depth: d + 1, max, monster });
        return;
      }
      const final = d + 1 >= max;
      const m = (1 + 0.7 * d) * (final ? 2 : 1) * (1 + 0.15 * this.skill('spelunk'));
      const table = [['wood', 30, 70], ['stone', 25, 60], ['berries', 25, 60], ['fish', 20, 50], ['gold', 8, 20], ['planks', 6, 16], ['blocks', 6, 16]];
      if (d >= 1) table.push(['ingots', 2, 6], ['smoked', 5, 14]);
      if (d >= 2) table.push(['crabs', 15, 40], ['jam', 4, 10]);
      if (d >= 3) table.push(['tools', 1, 4], ['sticks', 3, 8], ['platinum', 2, 5]);
      const loot = {};
      for (let n = 0; n < (final ? 3 : 2); n++) {
        const [r, a, b] = table.splice(Math.floor(Math.random() * table.length), 1)[0];
        loot[r] = Math.round((a + Math.random() * (b - a)) * m);
        s.res[r] += loot[r];
      }
      let relic = false;
      if ((final && Math.random() < 0.5) || (d >= 2 && Math.random() < 0.1)) { s.prestige.points++; relic = true; }
      s.caveDepth[e.k] = d + 1;
      this.releasePerson({ kind: 'cave', k: e.k });
      this.recalc();
      // чудовище подаёт голос: глухой рёв из глубины
      const roar = !!this.w.nodes[e.k].monster && !final && Math.random() < 0.35;
      G.emit('expedition', { ok: true, k: e.k, loot, relic, final, depth: d + 1, max, roar });
      if (final) {
        G.emit('caveGone', e.k);
        if (this.w.nodes[e.k].monster) this.spawnMonster(e.k);
      }
    },

    // ---------- находки: сундук, реликвия, заброшенный лагерь, логово зверей
    findUsed(k) { return !!this.s.used[k]; },
    nodeHops(k) { return Math.max(1, this.w.regions[this.w.nodes[k].region].hops); },
    lootFor(k, big) {
      const h = this.nodeHops(k), m = (1 + 0.45 * h) * (1 + 0.25 * this.s.prestige.islands) * (big ? 2.5 : 1);
      const table = [['wood', 25, 50], ['stone', 20, 40], ['berries', 20, 40], ['fish', 15, 35], ['gold', 6, 14], ['planks', 6, 14], ['blocks', 5, 12]];
      if (h >= 3) table.push(['ingots', 2, 5], ['smoked', 5, 12], ['jam', 4, 10], ['crabs', 12, 30]);
      if (h >= 4) table.push(['tools', 1, 3], ['platinum', 1, 4], ['sticks', 2, 6]);
      const loot = {};
      for (let n = 0; n < (big ? 4 : 3); n++) {
        const [r, a, b] = table.splice(Math.floor(Math.random() * table.length), 1)[0];
        loot[r] = Math.round((a + Math.random() * (b - a)) * m);
        this.s.res[r] += loot[r];
      }
      return loot;
    },
    relicPoints(k) { return 3 + this.nodeHops(k); },
    openFind(k) {
      const s = this.s, t = this.w.nodes[k].type;
      if (this.findUsed(k)) return { ok: false, reason: G.L('Здесь уже пусто', 'Nothing left here') };
      if (t === 'lair') {
        if (s.camp || s.lair) return { ok: false, reason: G.L('Король уже занят', 'The king is busy') };
        const cd = (s.lairCD[k] || 0) - s.stats.time;
        if (cd > 0) return { ok: false, reason: G.L(`Звери ещё в ярости — король соберётся снова через ${Math.ceil(cd)} с`, `The beasts are still raging: the king will be ready in ${Math.ceil(cd)} s`) };
        const n = this.w.nodes[k];
        s.lair = { k, t: B.lairClear };
        this.kingGoto(n.x * G.TILE + 8, n.y * G.TILE + 15);
        G.emit('find', { k, kind: 'lairStart' });
        return { ok: true, find: true };
      }
      if (t === 'chest') {
        s.used[k] = true;
        const loot = this.lootFor(k, false);
        G.emit('find', { k, kind: 'chest', loot });
      } else if (t === 'relic') {
        s.used[k] = true;
        const pts = this.relicPoints(k);
        s.prestige.points += pts; s.prestige.earned += pts;
        G.emit('find', { k, kind: 'relic', pts });
      } else if (t === 'camp') {
        if (s.camp || s.lair) return { ok: false, reason: G.L('Король уже занят', 'The king is busy') };
        const n = this.w.nodes[k];
        s.camp = { k, t: 12 };
        this.kingGoto(n.x * G.TILE + 8, n.y * G.TILE + 15);
        G.emit('find', { k, kind: 'campStart' });
      }
      return { ok: true, find: true };
    },
    finishCamp() {
      const s = this.s, k = s.camp.k, n = this.w.nodes[k];
      s.camp = null;
      s.used[k] = true;
      const r = Math.random();
      if (r < 0.45) G.emit('find', { k, kind: 'camp', loot: this.lootFor(k, true), big: true });
      else if (r < 0.75) G.emit('find', { k, kind: 'camp', loot: this.lootFor(k, false) });
      else {
        // разбудили зверя: он нападает на жителей, пока его не подстрелит башня
        this.spawnBeast(n.x * G.TILE + 8, n.y * G.TILE + 8, 2 + Math.floor(Math.random() * 2));
        G.emit('find', { k, kind: 'campBeast' });
      }
    },

    // ---------- сторожевые башни и звери. Зверь погибает от одного выстрела
    // башня защищает, только если к ней ведёт дорога и в ней стоит житель; дома рядом расширяют радиус
    guardRadius(b) { return G.BUILDINGS.guard.guard + (b ? b.syn || 0 : 0) * G.BUILDINGS.guard.syn.per + this.skill('archers') + this.up('bows'); },
    guards() {
      const out = [];
      for (const [i, b] of this.bldAt) if (b.t === 'guard' && b.on && b.w) out.push(i);
      return out;
    },
    guardedTile(i) {
      const W = this.w.W, x = i % W, y = (i / W) | 0;
      for (const g of this.guards()) {
        const R = this.guardRadius(this.bldAt.get(g));
        if (Math.abs((g % W) - x) <= R && Math.abs(((g / W) | 0) - y) <= R) return g;
      }
      return null;
    },
    guardAt(px, py) {
      const T = G.TILE, i = Math.floor(py / T) * this.w.W + Math.floor(px / T);
      return this.guardedTile(i);
    },
    spawnBeast(x, y, max, wolf) {
      if (G.offline) return;
      this.beasts.push({ x, y, hx: x, hy: y, kills: 0, max, t: 0, flip: false, wolf: !!wolf, idle: 0 });
      if (!wolf) G.emit('beast', { x, y });
    },
    lairChance() { return Math.min(0.95, B.lairWin + 0.05 * this.skill('hunter') + (this.skill('champion') ? 0.3 : 0)); },
    kingSpeed() { return B.kingSpeed * (1 + this.upPct('boots')) * (1 + 0.1 * this.skill('stride')); },
    // зачистка логова: удача — добыча и логово пустеет, неудача — стая волков
    finishLair() {
      const s = this.s, k = s.lair.k, n = this.w.nodes[k];
      s.lair = null;
      if (Math.random() < this.lairChance()) {
        s.used[k] = true;
        const loot = this.lootFor(k, true);
        for (const r in loot) { const add = Math.round(loot[r] * 0.5); s.res[r] += add; loot[r] += add; }
        s.stats.lairs = (s.stats.lairs || 0) + 1;
        G.emit('find', { k, kind: 'lairWin', loot });
      } else {
        s.lairCD[k] = s.stats.time + B.lairRetry;
        const pack = this.skill('champion') ? Math.ceil(B.wolves / 2) : B.wolves;
        for (let m = 0; m < pack; m++) {
          const a = (m / pack) * Math.PI * 2;
          this.spawnBeast(n.x * G.TILE + 8 + Math.cos(a) * 6, n.y * G.TILE + 10 + Math.sin(a) * 4, 1e9, true);
        }
        G.emit('find', { k, kind: 'lairLose' });
      }
    },
    killPersonObj(p) {
      const s = this.s;
      if (p.job && p.job.kind === 'node') this.nodeW[p.job.k] = 0;
      if (p.job && p.job.kind === 'bld') { const b = this.bldAt.get(p.job.i); if (b) b.w = 0; }
      const n = this.people.indexOf(p);
      if (n >= 0) this.people.splice(n, 1);
      s.pop = Math.max(0, s.pop - 1);
      this.recalc();
    },
    // «поле погони» для волков: от всех доступных жителей сразу (одна волна на всю стаю раз в полсекунды)
    buildPreyField() {
      const w = this.w, W = w.W, H = w.H, N = W * H, T = G.TILE;
      const g = new Float64Array(N).fill(Infinity), next = new Int32Array(N).fill(-1), who = new Map(), heap = new G.Heap();
      for (const p of this.people) {
        if (p.inside || p.arriving || this.guardAt(p.x, p.y) !== null) continue;
        const t = Math.floor((p.y + 5) / T) * W + Math.floor(p.x / T);
        if (t < 0 || t >= N || who.has(t)) continue;
        who.set(t, p); g[t] = 0; heap.push(0, t);
      }
      while (heap.size) {
        const c = heap.pop(), d = heap.lastKey;
        if (d > g[c]) continue;
        const cx = c % W, cy = (c / W) | 0;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const x = cx + dx, y = cy + dy;
          if (x < 0 || y < 0 || x >= W || y >= H) continue;
          const j = y * W + x, s2 = this.stepCost(j, -1, -1, false);
          if (!s2) continue;
          if (d + s2 < g[j]) { g[j] = d + s2; next[j] = c; heap.push(g[j], j); }
        }
      }
      return { g, next, who };
    },
    updateBeasts(dt) {
      if (this.s.phase !== 'play') { this.beasts = []; return; }
      this.wolvesOut = this.beasts.filter((b) => b.wolf).length;
      if (this.wolvesOut) {
        this.fieldT = (this.fieldT || 0) - dt;
        if (this.fieldT <= 0 || !this.preyField) { this.fieldT = 0.5; this.preyField = this.buildPreyField(); }
      } else this.preyField = null;
      for (let n = this.beasts.length - 1; n >= 0; n--) {
        const b = this.beasts[n];
        b.t += dt;
        const g = this.guardAt(b.x, b.y);
        if (g !== null) {
          this.beasts.splice(n, 1);
          const W = this.w.W;
          const gp = this.guardPerson(g);
          G.emit('beastShot', { x: b.x, y: b.y, tx: gp ? gp.x + (gp.flip ? -4 : 4) : (g % W) * G.TILE + 8, ty: gp ? gp.y + 2 : ((g / W) | 0) * G.TILE });
          if (gp) gp.flip = b.x < gp.x;
          continue;
        }
        const T = G.TILE, W = this.w.W;
        const tileOf = (x, y) => Math.floor(y / T) * W + Math.floor(x / T);
        // волки из логова не уходят: бегают и кусают, пока живы (уходят, только если добежать не до кого)
        const home = !b.wolf && (b.kills >= b.max || b.t > 40);
        // зверь бежит по суше в обход гор и воды: раз в полсекунды ищет ближайшего жителя, до которого можно добежать
        b.repath = (b.repath || 0) - dt;
        // волк после укуса несколько секунд грызёт добычу
        if (b.rest > 0) { b.rest -= dt; continue; }
        if (b.wolf) {
          // волки: путь по общему «полю погони» — к ближайшему жителю, до которого можно добежать
          if (b.repath <= 0 || (b.prey && !this.people.includes(b.prey))) {
            b.repath = 0.5;
            const f = this.preyField;
            let c = tileOf(b.x, b.y);
            const tiles = [];
            if (f && isFinite(f.g[c])) {
              for (let s2 = 0; s2 < 400 && !f.who.has(c) && f.next[c] >= 0; s2++) { c = f.next[c]; tiles.push(c); }
            }
            b.prey = f && f.who.has(c) ? f.who.get(c) : null;
            if (!b.prey) { b.idle += 0.5; if (b.idle > 90) { this.beasts.splice(n, 1); } continue; }
            b.idle = 0;
            b.path = tiles.slice(0, -1).map((t) => ({ x: (t % W) * T + 8, y: ((t / W) | 0) * T + 10 }));
          }
          if (!b.prey) continue;
        } else if (b.repath <= 0 || (!home && (!b.prey || !this.people.includes(b.prey)))) {
          b.repath = 0.5;
          const from = tileOf(b.x, b.y), fl = this.flood(from, false);
          let goal = -1;
          if (home) {
            goal = tileOf(b.hx, b.hy);
            b.prey = null;
            if (!isFinite(fl.g[goal])) { this.beasts.splice(n, 1); continue; } // домой не добежать — уходит в чащу
          } else {
            let best = null, bd = Infinity;
            for (const p of this.people) {
              if (p.inside || p.arriving) continue;
              if (this.guardAt(p.x, p.y) !== null) continue;
              if (!b.wolf && Math.hypot(p.x - b.hx, p.y - b.hy) > 14 * T) continue;
              const c = fl.g[tileOf(p.x, p.y + 5)];
              if (c < bd) { bd = c; best = p; }
            }
            if (!best) { b.max = b.kills; b.repath = 0; continue; }
            b.prey = best;
            goal = tileOf(best.x, best.y + 5);
          }
          const tiles = [];
          for (let c = goal; c !== -1; c = fl.prev[c]) { tiles.push(c); if (c === from) break; }
          tiles.reverse();
          b.path = tiles.slice(1, -1).map((c) => ({ x: (c % W) * T + 8, y: ((c / W) | 0) * T + 10 }));
        }
        let tx, ty;
        if (home) {
          tx = b.hx; ty = b.hy;
          if (Math.hypot(tx - b.x, ty - b.y) < 4 || b.t > 60) { this.beasts.splice(n, 1); continue; }
        } else {
          const p = b.prey;
          tx = p.x; ty = p.y + 5;
          if (Math.hypot(p.x - b.x, p.y - b.y) < 6) {
            this.killPersonObj(p);
            b.kills++; b.prey = null; b.repath = 0;
            if (b.wolf) b.rest = 4;
            G.emit('beastKill', { x: p.x, y: p.y });
            continue;
          }
        }
        // по точкам пути; последний отрезок — прямо к жертве (она в соседней клетке)
        if (b.path && b.path.length) {
          const q = b.path[0];
          if (Math.hypot(q.x - b.x, q.y - b.y) < 2) b.path.shift();
          if (b.path.length) { tx = b.path[0].x; ty = b.path[0].y; }
        }
        const dx = tx - b.x, dy = ty - b.y, d = Math.hypot(dx, dy) || 1, st = Math.min(d, (b.wolf ? 40 : 34) * dt);
        b.x += (dx / d) * st; b.y += (dy / d) * st;
        if (Math.abs(dx) > 0.5) b.flip = dx < 0;
      }
    },

    // ---------- чудовище: после обрушения бежит из руин к морю дальним путём и крушит всё на пути
    monsterPath(k) {
      const w = this.w, W = w.W, H = w.H, N = W * H, from = w.nodes[k].i;
      const prev = new Int32Array(N).fill(-2), dist = new Int32Array(N).fill(-1);
      prev[from] = -1; dist[from] = 0;
      const q = [from];
      let best = -1, bd = -1, far = -1, fd = -1;
      const MAX = 46;
      for (let h = 0; h < q.length; h++) {
        const c = q[h], x = c % W, y = (c / W) | 0;
        let coast = false;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
          const j = ny * W + nx;
          if (!w.land[j]) { coast = true; continue; }
          if (prev[j] !== -2 || this.hallSet.has(j) || w.mount[j]) continue;
          prev[j] = c; dist[j] = dist[c] + 1; q.push(j);
        }
        if (coast && c !== from) {
          if (dist[c] <= MAX && dist[c] > bd) { bd = dist[c]; best = c; }
          if (dist[c] > fd) { fd = dist[c]; far = c; }
        }
      }
      const end = best >= 0 ? best : far;
      if (end < 0) return null;
      const path = [];
      for (let c = end; c !== -1; c = prev[c]) path.push(c);
      path.reverse();
      // последний шаг — в воду
      const ex = end % W, ey = (end / W) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = ex + dx, ny = ey + dy;
        if (nx >= 0 && ny >= 0 && nx < W && ny < H && !w.land[ny * W + nx]) { path.push(ny * W + nx); break; }
      }
      return path;
    },
    spawnMonster(k) {
      const path = this.monsterPath(k);
      if (!path || path.length < 2) return;
      this.s.monster = { k, path, pos: 0, done: 0, kills: 0, wrecked: 0 };
      G.emit('monster', { k });
    },
    updateMonster(dt) {
      const m = this.s.monster;
      m.pos = Math.min(m.path.length - 1, m.pos + 2.4 * dt);
      while (m.done <= Math.floor(m.pos) && m.done < m.path.length) { this.wreck(m.path[m.done]); m.done++; }
      if (m.pos >= m.path.length - 1) {
        this.s.monster = null;
        G.emit('monsterGone', { kills: m.kills, wrecked: m.wrecked });
      }
    },
    // всё в квадрате 3×3 вокруг шага: постройки (кроме главного здания), рабочие, дорога под ногами
    wreck(tile) {
      const w = this.w, W = w.W, s = this.s, m = s.monster;
      if (!w.land[tile]) return;
      const x0 = tile % W, y0 = (tile / W) | 0;
      let kills = 0, wrecked = 0;
      const killJob = (job) => { if (s.pop > 0) { s.pop--; kills++; } this.killPerson(job); };
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const x = x0 + dx, y = y0 + dy;
        if (x < 0 || y < 0 || x >= W || y >= w.H) continue;
        const j = y * W + x;
        const k = w.nodeAt[j];
        if (k >= 0 && this.nodeW[k]) { this.nodeW[k] = 0; killJob({ kind: 'node', k }); }
        if (this.hallSet.has(j)) continue;
        const a = this.anchorOf(j), b = this.bldAt.get(a);
        if (b && b.t !== 'hall') {
          if (b.w) killJob({ kind: 'bld', i: a });
          for (const t of this.tilesOf(a, b)) { this.big.delete(t); G.emit('tile', t); }
          this.bldAt.delete(a);
          wrecked++;
        }
      }
      if (this.roads[tile]) { this.roads[tile] = 0; G.emit('tile', tile); }
      this.recalc();
      // жители из разрушенных домов и прохожие рядом
      const cx = x0 * G.TILE + 8, cy = y0 * G.TILE + 8;
      for (let n = this.people.length - 1; n >= 0; n--) {
        const p = this.people[n];
        if (p.job || p.inside || Math.hypot(p.x - cx, p.y - cy) > 20) continue;
        if (s.pop > 0 && s.pop > this.workers) { this.people.splice(n, 1); s.pop--; kills++; }
      }
      while (s.pop > this.cap && s.pop > this.workers) {
        const n = this.people.findIndex((p) => !p.job);
        if (n >= 0) this.people.splice(n, 1);
        s.pop--; kills++;
      }
      this.recalc();
      if (m) { m.kills += kills; m.wrecked += wrecked; }
      if (kills || wrecked) G.emit('monsterHit', { tile, kills, wrecked });
    },

    // ---------- причал: плавание до 10 жителей. Исход решается при отплытии и скрыт от игрока
    shipAt(i) { return this.s.ships.find((sh) => sh.i === i && sh.t > 0); },
    // сколько из команды уже на борту (дошли до причала)
    crewAboard(sh) {
      let n = 0;
      for (const p of this.people) if (p.inside && p.job && p.job.kind === 'pier' && p.job.i === sh.i && p.job.n < sh.crew) n++;
      return n;
    },
    shipTime(crew) { return Math.round((100 + 8 * crew) * Math.pow(0.9, this.skill('navigator'))); },
    sendShip(i, crew) {
      const b = this.bldAt.get(i);
      if (!b || b.t !== 'pier') return { ok: false, reason: '' };
      if (!b.on) return { ok: false, reason: G.L('Нет дороги к главному зданию', 'No road to the main building') };
      if (this.shipAt(i)) return { ok: false, reason: G.L('Корабль уже в плавании', 'The ship is already at sea') };
      crew = Math.max(1, Math.min(B.pierMax, Math.floor(crew)));
      if (this.idle < crew) return { ok: false, reason: G.L(`Нужно свободных жителей: ${crew}`, `Free settlers needed: ${crew}`) };
      const r = Math.random(), lost = 0.1 * Math.pow(0.95, this.skill('mariners'));
      const fate = r < B.pirates ? 'pirates' : r < B.pirates + lost ? 'lost' : 'ok';
      const dur = this.shipTime(crew);
      // корабль ждёт, пока вся команда дойдёт до причала и сядет
      this.s.ships.push({ i, crew, t: dur, dur, fate, board: true, boardT: 0 });
      this.s.stats.ships = (this.s.stats.ships || 0) + 1;
      for (let n = 0; n < crew; n++) this.assignPerson({ kind: 'pier', i, n });
      this.recalc();
      return { ok: true };
    },
    finishShip(sh) {
      const s = this.s;
      sh.t = 0;
      const crewJobs = []; for (let n = 0; n < sh.crew; n++) crewJobs.push({ kind: 'pier', i: sh.i, n });
      const lose = (job) => { s.pop = Math.max(0, s.pop - 1); this.killPerson(job); };
      if (sh.fate === 'pirates') {
        // вернулись не ваши — пираты забирают половину всех запасов
        const stolen = {};
        for (const r of G.RES_ORDER) { const v = Math.floor(s.res[r] * 0.5); if (v > 0) { stolen[r] = v; s.res[r] -= v; } }
        for (const j of crewJobs) lose(j);
        this.recalc();
        G.emit('ship', { kind: 'pirates', i: sh.i, crew: sh.crew, stolen });
        return;
      }
      s.ships.splice(s.ships.indexOf(sh), 1);
      if (sh.fate === 'lost') {
        for (const j of crewJobs) lose(j);
        this.recalc();
        G.emit('ship', { kind: 'lost', i: sh.i, crew: sh.crew });
        return;
      }
      let dead = 0;
      const die = 0.08 * Math.pow(0.95, this.skill('mariners'));
      for (const j of crewJobs) { if (Math.random() < die) { lose(j); dead++; } else this.releasePerson(j); }
      const per = { wood: 15, stone: 12, gold: 5, platinum: 0.8, berries: 15, fish: 15, crabs: 12, jam: 5, smoked: 5, sticks: 3, meals: 2, planks: 6, blocks: 5, ingots: 2, tools: 1.5, beams: 0.5, columns: 0.5, jewels: 0.2 };
      const pool = G.RES_ORDER.slice(), loot = {};
      const pb = this.bldAt.get(sh.i);
      const m = sh.crew * (1 + 0.15 * this.skill('mariners')) * (1 + 0.25 * s.prestige.islands) * (1 + G.BUILDINGS.pier.syn.per * ((pb && pb.syn) || 0));
      for (let n = 0; n < 4; n++) {
        const r = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
        loot[r] = Math.max(1, Math.round(per[r] * m * (0.6 + Math.random() * 0.8)));
        s.res[r] += loot[r];
      }
      this.recalc();
      G.emit('ship', { kind: 'ok', i: sh.i, crew: sh.crew, dead, loot });
    },

    // ---------- рынок: бартер по трудозатратам (сколько секунд работы стоит единица у вас)
    valueOf(r) {
      const raw = { wood: 'tree', stone: 'stone', gold: 'gold', platinum: 'platinum', berries: 'berry', fish: 'fish', crabs: 'crab' };
      if (raw[r]) return 1 / (G.NODES[raw[r]].rate * this.prodMult(r));
      // первый рецепт, который делает этот ресурс
      for (const t of G.BUILD_ORDER) {
        const rc = (G.BUILDINGS[t].recipes || []).find((x) => x.output[r]);
        if (!rc) continue;
        let v = rc.time / this.processMult(t);
        for (const x in rc.input) v += rc.input[x] * this.valueOf(x);
        return v / rc.output[r];
      }
      return 1;
    },
    // настройки рынка i (у каждого свои)
    mkOf(i) {
      const s = this.s;
      s.mk = s.mk || {};
      return s.mk[i] || (s.mk[i] = { from: 'wood', to: 'stone', keep: 50, auto: false });
    },
    // специализация рынка: ресурс точки рядом — его обмен без комиссии и выгоднее
    marketSpec(i) {
      const b = this.bldAt.get(i);
      if (!b || b.t !== 'market') return null;
      const t = this.synPartners('market', this.tilesOf(i, b), i)[0];
      const k = t === undefined ? -1 : this.w.nodeAt[t];
      return k >= 0 ? G.NODES[this.w.nodes[k].type].res : null;
    },
    tradeRate(from, to, i) {
      const base = this.valueOf(from) / this.valueOf(to);
      const sp = i === undefined ? null : this.marketSpec(i);
      if (sp && (sp === from || sp === to)) return base * (1 + G.BUILDINGS.market.syn.per + 0.1 * this.skill('merchant'));
      return base * (1 - this.marketFee());
    },
    markets() {
      const list = [];
      for (const [i, b] of this.bldAt) if (b.t === 'market') list.push({ i, b });
      return list;
    },
    marketOpen() { return this.markets().some((m) => m.b.on); },
    trade(from, to, give, i) {
      give = Math.floor(give);
      if (from === to) return { ok: false, reason: G.L('Выберите разные ресурсы', 'Pick two different resources') };
      const mb = i === undefined ? null : this.bldAt.get(i);
      if (i === undefined ? !this.marketOpen() : !(mb && mb.on)) return { ok: false, reason: G.L('Нет дороги к главному зданию — рынок закрыт', 'No road to the main building: the market is closed') };
      if (give <= 0 || this.s.res[from] < give) return { ok: false, reason: G.L('Не хватает: ', 'Missing: ') + G.RES[from].name.toLowerCase() };
      const get = Math.floor(give * this.tradeRate(from, to, i));
      if (get < 1) return { ok: false, reason: G.L('Слишком мало для обмена', 'Too little to trade') };
      this.pay({ [from]: give });
      this.s.res[to] += get;
      return { ok: true, give, get };
    },
    autoTradeSpeed(i) {
      const b = this.bldAt.get(i);
      if (!b || !b.on || !b.w) return 0;
      return (B.marketSpeed * (1 + this.upPct('scales')) * this.fedMult()) / this.valueOf(this.mkOf(i).from);
    },

    // ---------- мастерская ↔ ресурс: у каждого ресурса не больше одной мастерской
    claimedBy(k) {
      for (const [i, b] of this.bldAt) if (b.node === k) return i;
      return -1;
    },
    freeNodeFor(type, i) {
      const def = G.BUILDINGS[type], w = this.w;
      if (!def.near) return -1;
      const x = i % w.W, y = (i / w.W) | 0;
      let best = -1, bd = Infinity;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w.W || ny >= w.H) continue;
        const j = ny * w.W + nx, k = w.nodeAt[j];
        if (k < 0 || !def.near.includes(w.nodes[k].type) || !this.isRevealedTile(j)) continue;
        const owner = this.claimedBy(k);
        if (owner >= 0 && owner !== i) continue;
        const d = dx * dx + dy * dy;
        if (d < bd) { bd = d; best = k; }
      }
      return best;
    },
    // старые сохранения и снос: раздать свободные ресурсы мастерским без привязки
    bindWorkshops() {
      const used = new Set();
      for (const [, b] of this.bldAt) {
        if (b.node >= 0 && !used.has(b.node) && this.w.nodes[b.node]) used.add(b.node);
        else b.node = -1;
      }
      for (const [i, b] of this.bldAt) {
        if (!G.BUILDINGS[b.t].near || b.node >= 0) continue;
        b.node = this.freeNodeFor(b.t, i);
      }
    },

    // ---------- строительство
    nearOk(type, i) {
      const def = G.BUILDINGS[type];
      if (!def.near) return true;
      const w = this.w, x = i % w.W, y = (i / w.W) | 0;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w.W || ny >= w.H) continue;
        const j = ny * w.W + nx;
        const k = w.nodeAt[j];
        if (k >= 0 && def.near.includes(w.nodes[k].type) && this.isRevealedTile(j)) return true;
      }
      return false;
    },

    // sea — только море (причалу нужен выход за горизонт), иначе подойдут и реки с прудами
    // причал — вплотную к морю по стороне клетки (мостки уходят в воду), остальным годится и угол
    nearWater(i, sea) {
      const w = this.w, x = i % w.W, y = (i / w.W) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (sea && dx && dy) continue;
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w.W || ny >= w.H) continue;
        const j = ny * w.W + nx;
        if (!w.land[j] && (!sea || !w.inland[j])) return true;
      }
      return false;
    },

    // одна клетка годится под стройку?
    tileFree(type, i) {
      const w = this.w;
      if (i < 0 || i >= w.land.length) return { ok: false, reason: G.L('Здесь нельзя строить', 'Cannot build here') };
      if (!this.isRevealedTile(i)) return { ok: false, reason: G.L('Сначала разведайте эту область', 'Scout this area first') };
      const terr = G.TERRAIN[w.tiles[i]];
      if (!terr.build) return { ok: false, reason: G.L('Здесь нельзя строить: ', 'Cannot build here: ') + terr.name.toLowerCase() };
      if (w.nodeAt[i] >= 0) return { ok: false, reason: this.caveGone(w.nodeAt[i]) ? G.L('Здесь развалины', 'Ruins here') : G.NODES[w.nodes[w.nodeAt[i]].type].find ? G.L('Здесь находка', 'A find is here') : G.L('Здесь ресурс', 'A resource is here') };
      if (w.mount[i]) return { ok: false, reason: G.L('Здесь горы', 'Mountains here') };
      if (this.isBldTile(i)) return { ok: false, reason: G.L('Место занято', 'The place is taken') };
      if (this.roads[i]) return { ok: false, reason: type === 'road' ? G.L('Здесь уже дорога', 'There is a road here already') : G.L('Здесь дорога — сначала снесите её', 'A road is here: demolish it first') };
      return { ok: true };
    },
    canBuild(type, i) {
      const w = this.w, def = G.BUILDINGS[type];
      if (def.size === 2) {
        const x = i % w.W, y = (i / w.W) | 0;
        if (x + 1 >= w.W || y + 1 >= w.H) return { ok: false, reason: G.L('Нужно место 2×2', 'Needs a 2×2 spot') };
        for (const t of [i, i + 1, i + w.W, i + w.W + 1]) {
          const c = this.tileFree(type, t);
          if (!c.ok) return t === i ? c : { ok: false, reason: G.L('Нужно свободное место 2×2', 'Needs a free 2×2 spot') };
        }
      } else {
        const c = this.tileFree(type, i);
        if (!c.ok) return c;
      }
      if (def.unique && this.countOf(type) > 0) return { ok: false, reason: G.L(`${def.name} уже построен — он один на остров`, `${def.name} is already built: only one per island`) };
      if (def.water && !this.nearWater(i, def.pier)) return { ok: false, reason: def.pier ? G.L('Нужно ставить у моря', 'Must be placed by the sea') : G.L('Нужно ставить у воды', 'Must be placed by the water') };
      const need = G.BUILDINGS[type].lvl || 1;
      if (need > this.s.hallLvl) return { ok: false, reason: G.L(`Нужно главное здание ${G.roman(need)}: ${G.HALL[need - 1].name}`, `Needs main building ${G.roman(need)}: ${G.HALL[need - 1].name}`) };
      if (def.nearB && !this.nearBOk(type, i)) {
        const need = def.nearB.map((t) => G.BUILDINGS[t].name.toLowerCase()).join(G.L(' или ', ' or '));
        return { ok: false, reason: G.L('Нужно рядом (2 клетки): ', 'Needs nearby (2 tiles): ') + need };
      }
      if (def.nearHall && !this.nearHallOk(type, i)) return { ok: false, reason: G.L('Ставится рядом с главным зданием', 'Must stand next to the main building') };
      if (G.BUILDINGS[type].near && this.freeNodeFor(type, i) < 0) {
        const def = G.BUILDINGS[type];
        if (this.nearOk(type, i)) {
          const gen = def.near.map((t) => G.NODES[t].gen).join(G.L(' или ', ' or '));
          return { ok: false, reason: G.L(`У ${gen} рядом уже есть ${def.name.toLowerCase()} — нужен другой`, `That ${gen} already has a ${def.name.toLowerCase()}: find another one`) };
        }
        const need = def.near.map((t) => G.NODES[t].name.toLowerCase()).join(G.L(' или ', ' or '));
        return { ok: false, reason: G.L('Нужно рядом (2 клетки): ', 'Needs nearby (2 tiles): ') + need };
      }
      const cost = this.costOf(type);
      if (!this.canAfford(cost)) return { ok: false, reason: G.L('Не хватает: ', 'Missing: ') + this.missing(cost), cost: true };
      return { ok: true };
    },

    build(type, i) {
      const chk = this.canBuild(type, i);
      if (!chk.ok) return chk;
      this.pay(this.costOf(type));
      if (type === 'road') this.roads[i] = 1;
      else {
        const b = { t: type, w: 0, stalled: false, node: G.BUILDINGS[type].near ? this.freeNodeFor(type, i) : -1 };
        this.bldAt.set(i, b);
        if (G.BUILDINGS[type].size === 2) for (const t of this.tilesOf(i, b)) this.big.set(t, i);
      }
      this.s.stats.built++;
      this.recalc();
      G.emit('tile', i);
      return { ok: true };
    },

    // ---------- дороги: от точки до точки по кратчайшему пути
    // дорога идёт по суше (не через горы); через реки и пруды — мостом
    walkable(i) { const w = this.w; return !!w.land[i] && !w.mount[i]; },
    isBridge(i) { return !!this.w.inland[i]; },
    roadPassable(i) {
      const w = this.w;
      return this.isRevealedTile(i) && (this.walkable(i) || this.isBridge(i)) && w.nodeAt[i] < 0 && !this.isBldTile(i);
    },
    roadEndOk(i) { return this.roadPassable(i) || (this.isBldTile(i) && this.isRevealedTile(i)); },
    roadCost(n) {
      const c = this.costOf('road'), out = {};
      for (const r in c) out[r] = c[r] * n;
      return out;
    },
    // цена прокладки: камень за клетки суши, дерево за мосты
    roadCostPave(pave) {
      let bridges = 0;
      for (const i of pave) if (this.isBridge(i)) bridges++;
      const out = this.roadCost(pave.length - bridges);
      if (!out.stone) delete out.stone;
      if (bridges) out.wood = B.bridgeWood * bridges;
      return out;
    },

    // Дейкстра по (клетка, направление): готовая дорога чуть дешевле, поворот чуть дороже —
    // путь выходит кратчайшим и без лишних зигзагов. Здания — только начало и конец.
    findRoad(a, b) {
      const w = this.w, W = w.W, H = w.H, N = W * H;
      if (!this.roadEndOk(a) || !this.roadEndOk(b)) return null;
      const finish = (route) => ({ route, pave: route.filter((i) => !this.roads[i] && !this.isBldTile(i)) });
      // большие постройки (главное здание, обелиск) — одно целое: путь выходит из любой их клетки
      const group = (i) => { const bb = this.bldAtTile(i); return bb ? this.tilesOf(this.anchorOf(i), bb) : [i]; };
      const srcs = group(a);
      const dst = new Set(group(b));
      if (dst.has(a)) return this.roadPassable(a) ? finish([a]) : null;
      const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      const dist = new Float64Array(N * 5).fill(Infinity);
      const prev = new Int32Array(N * 5).fill(-1);
      const heap = new G.Heap();
      for (const src of srcs) { dist[src * 5 + 4] = 0; heap.push(0, src * 5 + 4); }
      const isSrc = new Set(srcs);
      let end = -1;
      while (heap.size) {
        const st = heap.pop(), d = heap.lastKey;
        if (d > dist[st]) continue;
        const i = (st / 5) | 0, dir = st % 5;
        if (dst.has(i)) { end = st; break; }
        if (!isSrc.has(i) && !this.roadPassable(i)) continue;
        const x = i % W, y = (i / W) | 0;
        for (let nd = 0; nd < 4; nd++) {
          const nx = x + DIRS[nd][0], ny = y + DIRS[nd][1];
          if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
          const j = ny * W + nx;
          if (!dst.has(j) && !this.roadPassable(j)) continue;
          let step = this.roads[j] ? 0.9 : 1;
          if (dir !== 4 && dir !== nd) step += 0.05;
          const ns = j * 5 + nd;
          if (d + step < dist[ns]) { dist[ns] = d + step; prev[ns] = st; heap.push(d + step, ns); }
        }
      }
      if (end < 0) return null;
      const route = [];
      for (let st = end; st >= 0; st = prev[st]) route.push((st / 5) | 0);
      return finish(route.reverse());
    },

    buildRoad(pave) {
      const cost = this.roadCostPave(pave);
      if (!pave.length) return { ok: false, reason: G.L('Дорога здесь уже есть', 'The road is already here') };
      if (!this.canAfford(cost)) return { ok: false, reason: G.L('Не хватает: ', 'Missing: ') + this.missing(cost) };
      for (const i of pave) if (!this.roadPassable(i) || this.roads[i]) return { ok: false, reason: G.L('Путь изменился — проложите заново', 'The path changed: lay it again') };
      this.pay(cost);
      for (const i of pave) this.roads[i] = 1;
      this.s.stats.built += pave.length;
      this.recalc();
      for (const i of pave) G.emit('tile', i);
      return { ok: true, cost };
    },

    demolish(i) {
      const w = this.w;
      if (this.roads[i]) {
        this.roads[i] = 0;
        this.recalc();
        G.emit('tile', i);
        return { ok: true };
      }
      const b = this.bldAtTile(i);
      if (!b) return { ok: false, reason: G.L('Здесь нечего сносить', 'Nothing to demolish here') };
      if (b.t === 'hall') return { ok: false, reason: G.L('Главное здание снести нельзя', 'The main building cannot be demolished') };
      i = this.anchorOf(i);
      const cap = b.on ? this.capOf(b.t) : 0;
      if (cap && this.cap - cap < this.s.pop) return { ok: false, reason: G.L('Здесь живут жители — им некуда уйти', 'Settlers live here and have nowhere to go') };
      if (b.t === 'pier' && this.shipAt(i)) return { ok: false, reason: G.L('Корабль в плавании — дождитесь его', 'The ship is at sea: wait for it') };
      if (b.w) this.releasePerson({ kind: 'bld', i });
      if (this.s.mk) delete this.s.mk[i];
      const tiles = this.tilesOf(i, b);
      for (const t of tiles) this.big.delete(t);
      this.bldAt.delete(i);
      const cost = this.costOf(b.t);
      for (const r in cost) this.s.res[r] += Math.floor(cost[r] * B.refund);
      this.recalc();
      for (const t of tiles) G.emit('tile', t);
      return { ok: true };
    },

    // ---------- престиж
    startVoyage() {
      const s = this.s;
      if (!this.voyageCheck().ok) return { ok: false };
      const gain = this.prestigeGain();
      s.prestige.points += gain;
      s.prestige.earned += gain;
      s.prestige.islands++;
      s.phase = 'voyage';
      s.nextSeed = this.randomSeed();
      this.save();
      return { ok: true, gain };
    },

    skillState(id) {
      const lvl = this.skill(id), def = G.SKILLS[id];
      if (lvl >= def.max) return 'max';
      if (id === 'start') return 'available';
      if (!this.skill('start')) return 'hidden';
      // из пары ключевых навыков можно взять только один
      if (def.excl && this.skill(def.excl) > 0) return 'excluded';
      let near = false;
      for (const n of G.SKILL_NEIGHBORS[id]) if (this.skill(n) > 0) near = true;
      if (!near) return 'locked';
      // дальние кольца открываются после колонизации нескольких островов
      if (this.s.prestige.islands < G.SKILL_ISLANDS(id)) return 'gated';
      return 'available';
    },

    // текущий итог навыка в понятных числах
    skillNow(id) {
      const l = this.skill(id), pct = (v) => Math.round(v * 100) + '%';
      switch (id) {
        case 'start': return G.L('+1 с разведки за клик', '+1 s of scouting per click');
        case 'click': return G.L(`клик сокращает разведку на ${this.clickPower()} с`, `a click saves ${this.clickPower()} s of scouting`);
        case 'crit': return G.L(`шанс крита ${pct(this.critChance())}`, `crit chance ${pct(this.critChance())}`);
        case 'temper': return G.L(`крит ×${this.critMult()}`, `crit ×${this.critMult()}`);
        case 'tireless': return G.L(`король разведывает ${this.autoRate()} с в секунду`, `the king scouts ${this.autoRate()} s per second`);
        case 'prod': return G.L(`+${10 * l}% ко всей добыче`, `+${10 * l}% to all gathering`);
        case 'lumber': return G.L(`+${25 * l}% к добыче дерева`, `+${25 * l}% to wood gathering`);
        case 'quarry': return G.L(`+${25 * l}% к добыче камня`, `+${25 * l}% to stone gathering`);
        case 'prospector': return G.L(`+${25 * l}% к добыче золота`, `+${25 * l}% to gold gathering`);
        case 'fishing': return G.L(`+${25 * l}% к ягодам и рыбе`, `+${25 * l}% to berries and fish`);
        case 'masters': return G.L(`мастерские быстрее на ${20 * l}%`, `workshops ${20 * l}% faster`);
        case 'settle': return G.L(`житель дешевле на ${6 * l}% (сейчас ${this.callCost()} еды)`, `settlers ${6 * l}% cheaper (now ${this.callCost()} food)`);
        case 'spacious': return G.L(`дом — ${this.capOf('house')} мест, усадьба — ${this.capOf('manor')}`, `house: ${this.capOf('house')} places, manor: ${this.capOf('manor')}`);
        case 'carpenter': {
          const house = Object.entries(this.costOf('house')).map(([r, v]) => v + ' ' + G.RES[r].name.toLowerCase()).join(', ');
          return G.L(`постройки дешевле на ${5 * l}% (дом: ${house})`, `buildings ${5 * l}% cheaper (house: ${house})`);
        }
        case 'roads': return G.L(`у дорог добыча +${pct(this.roadBonus())}`, `gathering by roads +${pct(this.roadBonus())}`);
        case 'boats': return G.L(`житель плывёт ${Math.round(this.arrivalTime())} с`, `a settler sails for ${Math.round(this.arrivalTime())} s`);
        case 'mariners': return G.L(`плавания: опасность −${Math.round((1 - Math.pow(0.95, l)) * 100)}%, добыча +${15 * l}%`, `voyages: danger −${Math.round((1 - Math.pow(0.95, l)) * 100)}%, loot +${15 * l}%`);
        case 'pioneers': return G.L(`+${l} к жителям и местам на старте`, `+${l} settlers and places at the start`);
        case 'explore': return G.L(`разведка дешевле на ${Math.round((1 - Math.pow(0.95, l)) * 100)}%`, `scouting ${Math.round((1 - Math.pow(0.95, l)) * 100)}% cheaper`);
        case 'stock': return G.L(`стартовые ресурсы ×${1 + l}`, `starting resources ×${1 + l}`);
        case 'wind': return G.L(`+${l} открытых областей на старте`, `+${l} open areas at the start`);
        case 'sight': return G.L('ресурсы видны сквозь туман', 'resources show through the fog');
        case 'legacy': return G.L(`+${10 * l}% очков престижа`, `+${10 * l}% prestige points`);
        case 'monument': return G.L(`обелиск даёт +${pct(this.obeliskBonus())} престижа`, `the obelisk gives +${pct(this.obeliskBonus())} prestige`);
        case 'finds': return G.L(`+${5 * l} дерева, камня и ягод за каждую область`, `+${5 * l} wood, stone and berries per area`);
        case 'spelunk': return G.L(`опасность −${Math.round((1 - Math.pow(0.95, l)) * 100)}%, добыча +${15 * l}%`, `danger −${Math.round((1 - Math.pow(0.95, l)) * 100)}%, loot +${15 * l}%`);
        case 'trade': return G.L(`комиссия рынка ${Math.round(this.marketFee() * 100)}%`, `market fee ${Math.round(this.marketFee() * 100)}%`);
        case 'cook': return G.L(`сытые жители +${Math.round(this.fedBonus() * 100)}%`, `fed settlers +${Math.round(this.fedBonus() * 100)}%`);
        case 'thrift': return G.L(`житель ест ${(this.foodPerResident() * 60).toFixed(1)} еды в минуту`, `a settler eats ${(this.foodPerResident() * 60).toFixed(1)} food per minute`);
        case 'found': return G.L(`остров начинается с уровня ${G.roman(1 + l)}: ${G.HALL[l].name}`, `the island starts at level ${G.roman(1 + l)}: ${G.HALL[l].name}`);
        case 'pavers': return G.L(`дорога — ${this.costOf('road').stone} камень за клетку`, `road: ${this.costOf('road').stone} stone per tile`);
        case 'stride': return G.L(`король ходит на ${10 * l}% быстрее`, `the king walks ${10 * l}% faster`);
        case 'hunter': case 'champion': return G.L(`удача зачистки логова ${Math.round(this.lairChance() * 100)}%`, `lair clearing success ${Math.round(this.lairChance() * 100)}%`);
        case 'conqueror': return G.L('разведка −30%, король +2 с/с', 'scouting −30%, king +2 s/s');
        case 'refiner': return G.L(`+${25 * l}% к добыче платины`, `+${25 * l}% to platinum`);
        case 'abundance': return G.L('добыча +50%', 'gathering +50%');
        case 'artisans': return G.L('мастерские +50%', 'workshops +50%');
        case 'toolsmith': return G.L(`мастерские IV уровня и кузница +${15 * l}%`, `forge and level IV workshops +${15 * l}%`);
        case 'merchant': return G.L(`специализация рынка +${10 * l}%`, `market specialty +${10 * l}%`);
        case 'feast': return G.L(`кухни и коптильни +${15 * l}%`, `kitchens and smokehouses +${15 * l}%`);
        case 'navigator': return G.L(`плавание ${this.shipTime(5)} с (5 чел.)`, `voyage ${this.shipTime(5)} s (5 crew)`);
        case 'archers': return G.L(`радиус башен +${l}`, `tower radius +${l}`);
        case 'tamer': return G.L(`звери выходят на ${15 * l}% реже`, `beasts come out ${15 * l}% less often`);
        case 'founder': return G.L('жители −30% к цене, приплывают на 30% быстрее', 'settlers 30% cheaper and 30% faster');
        case 'metropolis': return G.L('+2 места в доме и усадьбе', '+2 places per house and manor');
        case 'architect': return G.L(`постройки IV–V и главное здание −${5 * l}%`, `level IV–V buildings and main building −${5 * l}%`);
        case 'chronicle': return G.L(`+${Math.round(Math.min(0.5, 0.05 * this.s.prestige.islands) * 100)}% престижа`, `+${Math.round(Math.min(0.5, 0.05 * this.s.prestige.islands) * 100)}% prestige`);
        case 'ancestry': return G.L('+300 дерева, камня, ягод и 10 платины на старте', '+300 wood, stone, berries and 10 platinum at the start');
        default: return '';
      }
    },

    // запас для корабля: после колонизации по столько каждой еды не едят, пока есть другая
    shipKeep() { return this.s.colonized && this.s.phase === 'play' ? 1 : 0; },

    // отплыть можно, когда весь остров открыт и есть по 100 каждого ресурса
    voyageCheck() {
      const need = G.VOYAGE_NEED;
      const missing = G.RES_ORDER.filter((r) => (this.s.res[r] || 0) < (need[r] || 0));
      return { ok: !!this.s.colonized && !missing.length, colonized: !!this.s.colonized, missing, need };
    },

    // престиж тратится только когда остров колонизирован (или уже в путешествии)
    canSpendSkills() { return this.s.phase === 'voyage' || !!this.s.colonized; },

    buySkill(id) {
      if (!this.canSpendSkills()) return { ok: false, reason: G.L('Навыки изучаются после колонизации острова — откройте все области', 'Skills are learned after the island is colonized: reveal every area') };
      const st = this.skillState(id);
      if (st === 'gated') return { ok: false, reason: G.L(`Откроется после ${G.SKILL_ISLANDS(id)} колонизированных островов`, `Unlocks after ${G.SKILL_ISLANDS(id)} colonized islands`) };
      if (st === 'excluded') return { ok: false, reason: G.L('Из этой пары уже выбран другой навык', 'The other skill of this pair is already chosen') };
      if (st !== 'available') return { ok: false };
      const cost = G.skillCost(id, this.skill(id));
      const p = this.s.prestige;
      if (p.points < cost) return { ok: false, reason: G.L('Не хватает очков престижа', 'Not enough prestige points') };
      p.points -= cost;
      p.skills[id] = (p.skills[id] || 0) + 1;
      this.recalc();
      this.save();
      return { ok: true };
    },

    sail() {
      const seed = this.s.nextSeed || this.randomSeed();
      this.newIsland(seed);
      this.save();
    },

    // ---------- жители (белые человечки)
    jobPos(job) {
      const w = this.w, T = G.TILE;
      if (job.kind === 'node') {
        const n = w.nodes[job.k];
        if ((n.type === 'fish' || n.type === 'crab') && n.standX !== undefined) {
          return { x: n.standX * T + 8, y: n.standY * T + 7, flip: n.standX > n.x };
        }
        return { x: n.x * T + 2, y: n.y * T + 8, flip: false };
      }
      if (job.kind === 'cave') {
        const n = w.nodes[job.k];
        return { x: n.x * T + 8, y: n.y * T + 7, flip: false };
      }
      if (job.kind === 'pier') {
        const x = job.i % w.W, y = (job.i / w.W) | 0;
        return { x: x * T + 4 + (job.n % 5) * 2, y: y * T + 9, flip: false };
      }
      const x = job.i % w.W, y = (job.i / w.W) | 0;
      return { x: x * T + 2, y: y * T + 8, flip: false };
    },

    // место у главного здания, откуда выходят жители: перед входом, а если там вода — на ближайшей суше рядом
    homePos() {
      const w = this.w, T = G.TILE, W = w.W;
      if (w._home) return w._home;
      const def = { x: (w.hallX + 1) * T, y: (w.hallY + 2) * T + 4 };
      const ok = (x, y) => x >= 0 && y >= 0 && x < W && y < w.H && this.walkable(y * W + x) && !w.hallTiles.includes(y * W + x);
      const hx = w.hallX, hy = w.hallY;
      if (ok(hx, hy + 2) && ok(hx + 1, hy + 2)) return (w._home = def);
      const cand = [[hx, hy + 2], [hx + 1, hy + 2], [hx - 1, hy + 1], [hx + 2, hy + 1], [hx - 1, hy], [hx + 2, hy], [hx - 1, hy + 2], [hx + 2, hy + 2], [hx, hy - 1], [hx + 1, hy - 1]];
      for (const [x, y] of cand) if (ok(x, y)) return (w._home = { x: x * T + 8, y: y * T + 4 });
      return (w._home = def);
    },

    makePerson(job) {
      const h = this.homePos();
      const p = { x: h.x + (Math.random() * 8 - 4), y: h.y + (Math.random() * 4), tx: h.x, ty: h.y, job: null, wait: Math.random() * 2, flip: false, t: Math.random() * 10 };
      if (job) {
        p.job = job;
        const jp = this.jobPos(job);
        p.x = p.tx = jp.x; p.y = p.ty = jp.y; p.flip = jp.flip;
      }
      return p;
    },

    spawnPeople() {
      this.people = [];
      const h = this.homePos(), T = G.TILE, W = this.w.W;
      // король встаёт рядом с местом выхода жителей — на суше
      const kx = this.walkable(Math.floor((h.y + 6) / T) * W + Math.floor((h.x - 12) / T)) ? h.x - 12 : h.x;
      this.king = { x: kx, y: h.y, path: [], t: 0, flip: false, mode: 'idle', idleT: 0, rid: -1, stand: -1, dir: [0, 0] };
      for (let k = 0; k < this.nodeW.length; k++) if (this.nodeW[k]) this.people.push(this.makePerson({ kind: 'node', k }));
      for (const [i, b] of this.bldAt) if (b.w) this.people.push(this.makePerson({ kind: 'bld', i }));
      for (const e of this.s.exp) { const p = this.makePerson({ kind: 'cave', k: e.k }); p.inside = true; this.people.push(p); }
      for (const sh of this.s.ships) if (sh.t > 0) for (let n = 0; n < sh.crew; n++) { const p = this.makePerson({ kind: 'pier', i: sh.i, n }); p.inside = true; this.people.push(p); }
      while (this.people.length < this.s.pop) this.people.push(this.makePerson(null));
    },

    // новый житель приплывает: появляется на ближайшем открытом берегу и идёт к главному зданию
    addPerson(arrive) {
      const p = this.makePerson(null);
      if (arrive) {
        const w = this.w, T = G.TILE;
        let best = -1, bd = Infinity;
        for (let i = 0; i < w.land.length; i++) {
          if (!this.walkable(i) || !this.isRevealedTile(i)) continue;
          const x = i % w.W, y = (i / w.W) | 0;
          let coast = false;
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const j = (y + dy) * w.W + x + dx;
            if (x + dx >= 0 && x + dx < w.W && y + dy >= 0 && y + dy < w.H && !w.land[j] && !w.inland[j]) coast = true;
          }
          if (!coast) continue;
          const d = (x - w.hallX) ** 2 + (y - w.hallY) ** 2;
          if (d < bd) { bd = d; best = i; }
        }
        if (best >= 0) {
          p.x = (best % w.W) * T + 8; p.y = ((best / w.W) | 0) * T + 7;
          const h = this.homePos();
          this.goTo(p, h.x + (Math.random() * 8 - 4), h.y);
          p.arriving = true; p.wait = 1;
        }
      }
      this.people.push(p);
    },

    assignPerson(job) {
      const jp = this.jobPos(job);
      let best = null, bd = Infinity;
      for (const p of this.people) {
        if (p.job) continue;
        const d = (p.x - jp.x) ** 2 + (p.y - jp.y) ** 2;
        if (d < bd) { bd = d; best = p; }
      }
      if (!best) { best = this.makePerson(null); this.people.push(best); }
      best.job = job; best.wait = 0; best.act = null; best.pause = 0;
      this.goTo(best, jp.x, jp.y);
    },

    findPerson(job) {
      return this.people.findIndex((p) => p.job && p.job.kind === job.kind &&
        ((job.kind === 'bld' && p.job.i === job.i) || (job.kind === 'pier' && p.job.i === job.i && p.job.n === job.n) ||
          (job.kind !== 'bld' && job.kind !== 'pier' && p.job.k === job.k)));
    },
    releasePerson(job) {
      const idx = this.findPerson(job);
      if (idx < 0) return;
      const p = this.people[idx];
      p.job = null; p.wait = 0.5; p.inside = false; p.act = null;
    },
    // житель на месте работы. Стражник обходит башню с луком и останавливается прицелиться,
    // коптильщик и торговец носят товар вдоль постройки, остальные работают на месте
    workIdle(p, dt) {
      const job = p.job;
      if (job.kind !== 'bld') {
        p.flip = this.jobPos(job).flip;
        if (job.kind === 'cave' || job.kind === 'pier') p.inside = true;
        return;
      }
      const b = this.bldAt.get(job.i), mode = b && b.on && !b.stalled ? WORK_MOVE[b.t] : null;
      if (!mode) {
        p.act = null;
        const jp = this.jobPos(job);
        if (Math.hypot(jp.x - p.x, jp.y - p.y) > 1) { p.tx = jp.x; p.ty = jp.y; p.path = []; }
        else p.flip = jp.flip;
        return;
      }
      p.act = mode;
      p.pause = (p.pause || 0) - dt;
      if (p.pause > 0) return;
      const pts = this.workPoints(job.i, mode);
      if (pts.length < 2) { p.pause = 2; return; }
      // идём к соседней точке обхода, у краёв — разворот
      let k = p.pi === undefined || p.pi >= pts.length ? 0 : p.pi;
      p.dir = p.dir || 1;
      if (k + p.dir < 0 || k + p.dir >= pts.length) p.dir = -p.dir;
      k += p.dir;
      p.pi = k;
      p.tx = pts[k].x; p.ty = pts[k].y; p.path = [];
      p.pause = mode === 'patrol' ? 1.6 + Math.random() * 2.4 : 0.6 + Math.random() * 0.8;
    },
    // точки обхода вокруг постройки: подковой спереди, только по свободной суше или дороге
    workPoints(i, mode) {
      const w = this.w, W = w.W, T = G.TILE, x = i % W, y = (i / W) | 0;
      const ok = (px, py) => {
        const tx = Math.floor(px / T), ty = Math.floor((py + 5) / T);
        if (tx < 0 || ty < 0 || tx >= W || ty >= w.H) return false;
        const t = ty * W + tx;
        if (t === i) return true;
        return (this.walkable(t) || this.roads[t]) && !this.isBldTile(t) && w.nodeAt[t] < 0 && this.isRevealedTile(t);
      };
      const ring = mode === 'patrol'
        ? [[-4, 6], [-3, 15], [8, 17], [19, 15], [20, 6]]
        : [[2, 8], [8, 11], [14, 8]];
      return ring.map(([dx, dy]) => ({ x: x * T + dx, y: y * T + dy })).filter((q) => ok(q.x, q.y));
    },
    // стражник на посту: из его лука и летит стрела
    guardPerson(i) { return this.people.find((p) => p.job && p.job.kind === 'bld' && p.job.i === i && !p.inside); },
    killPerson(job) {
      const idx = this.findPerson(job);
      if (idx >= 0) this.people.splice(idx, 1);
      else {
        const j = this.people.findIndex((p) => !p.job);
        if (j >= 0) this.people.splice(j, 1);
      }
    },

    // клетки, до которых жители дойдут пешком от главного здания (пересчёт, когда меняются дороги и мосты)
    walkReach() {
      if (this._reach) return this._reach;
      const h = this.homePos(), T = G.TILE, w = this.w, W = w.W, H = w.H;
      const a = Math.floor(h.y / T) * W + Math.floor(h.x / T), r = new Uint8Array(W * H), q = [a];
      r[a] = 1;
      for (let k = 0; k < q.length; k++) {
        const c = q[k], cx = c % W, cy = (c / W) | 0;
        if (cx > 0 && !r[c - 1] && this.stepCost(c - 1, a, -1, false)) { r[c - 1] = 1; q.push(c - 1); }
        if (cx < W - 1 && !r[c + 1] && this.stepCost(c + 1, a, -1, false)) { r[c + 1] = 1; q.push(c + 1); }
        if (cy > 0 && !r[c - W] && this.stepCost(c - W, a, -1, false)) { r[c - W] = 1; q.push(c - W); }
        if (cy < H - 1 && !r[c + W] && this.stepCost(c + W, a, -1, false)) { r[c + W] = 1; q.push(c + W); }
      }
      return (this._reach = r);
    },
    wanderTarget() {
      const w = this.w, T = G.TILE;
      // бродят вокруг ратуши и домов, а чаще всего — гуляют по дорогам
      const homes = [w.hall];
      for (const [i, b] of this.bldAt) if (b.t === 'house' || b.t === 'manor') homes.push(i);
      const h = homes[Math.floor(Math.random() * homes.length)];
      const hx = h % w.W, hy = (h / w.W) | 0;
      // гуляют только там, куда можно дойти пешком от главного здания (не за рекой без моста)
      const reach = this.walkReach();
      if (Math.random() < 0.65) {
        for (let t = 0; t < 10; t++) {
          const x = hx + Math.floor(Math.random() * 15) - 7, y = hy + Math.floor(Math.random() * 11) - 5;
          if (x < 0 || y < 0 || x >= w.W || y >= w.H) continue;
          const i = y * w.W + x;
          if (this.roads[i] && !this.isBridge(i) && reach[i]) return { x: x * T + 4 + Math.random() * 8, y: y * T + 6 + Math.random() * 4 };
        }
      }
      for (let t = 0; t < 8; t++) {
        const x = hx + Math.floor(Math.random() * 7) - 3, y = hy + Math.floor(Math.random() * 5) - 2;
        if (x < 0 || y < 0 || x >= w.W || y >= w.H) continue;
        const i = y * w.W + x;
        if (!this.walkable(i) || !this.isRevealedTile(i) || this.isBldTile(i) || !reach[i]) continue;
        // клетки прямо над главным зданием визуально «на крыше» — туда не встаём
        if (y === w.hallY - 1 && x >= w.hallX && x <= w.hallX + 1) continue;
        return { x: x * T + 3 + Math.random() * 10, y: y * T + 6 + Math.random() * 4 };
      }
      return this.homePos();
    },

    // ---------- король: подходит к краю области, по которой кликают, и разведывает её, не заходя в туман
    kingTile() {
      const T = G.TILE, w = this.w, k = this.king;
      return Math.floor((k.y + 6) / T) * w.W + Math.floor(k.x / T);
    },
    // путь по клеткам (A*): по дороге шаг дешевле, чем по траве, — люди и король сами выбирают дороги.
    // Горы непроходимы, реки и пруды переходят вброд (дорого), постройки обходят
    // цена шага на клетку i (0 — нельзя): горы непроходимы, по воде не ходят — реку переходят только по мосту
    stepCost(i, a, b, revealedOnly) {
      const w = this.w;
      if (w.mount[i]) return 0;
      if (i !== b && i !== a) {
        if (revealedOnly && !this.isRevealedTile(i)) return 0;
        // главное здание и обелиск обходят, но если это единственный проход (перешеек) — идут через площадь
        if (this.hallSet.has(i) || this.big.has(i)) return 12;
      }
      if (this.roads[i]) return 1;
      if (w.land[i]) return this.bldAt.has(i) ? 4 : w.nodeAt[i] >= 0 ? 3.5 : 2.6;
      return i === a || i === b ? 6 : 0;
    },
    tilePath(a, b, revealedOnly) {
      const w = this.w, W = w.W, H = w.H, N = W * H;
      if (a === b) return [b];
      if (a < 0 || b < 0 || a >= N || b >= N) return null;
      const cost = (i) => this.stepCost(i, a, b, revealedOnly);
      const bx = b % W, by = (b / W) | 0;
      const g = new Float64Array(N).fill(Infinity), prev = new Int32Array(N).fill(-1);
      const heap = new G.Heap();
      g[a] = 0; heap.push(0, a);
      let n = 0, found = false;
      while (heap.size && n++ < N * 4) {
        const c = heap.pop(), f = heap.lastKey;
        if (c === b) { found = true; break; }
        const cx = c % W, cy = (c / W) | 0;
        if (f > g[c] + Math.abs(cx - bx) + Math.abs(cy - by) + 1e-6) continue;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const x = cx + dx, y = cy + dy;
          if (x < 0 || y < 0 || x >= W || y >= H) continue;
          const j = y * W + x, s = cost(j);
          if (!s) continue;
          const ng = g[c] + s;
          if (ng < g[j]) { g[j] = ng; prev[j] = c; heap.push(ng + Math.abs(x - bx) + Math.abs(y - by), j); }
        }
      }
      if (!found) return null;
      const out = [];
      for (let c = b; c !== -1; c = prev[c]) { out.push(c); if (c === a) break; }
      return out.reverse();
    },
    // все кратчайшие пути от клетки a по открытой земле (по тем же правилам, что tilePath)
    flood(a, revealedOnly) {
      const w = this.w, W = w.W, H = w.H, N = W * H;
      const g = new Float64Array(N).fill(Infinity), prev = new Int32Array(N).fill(-1);
      if (a < 0 || a >= N) return { a, g, prev };
      const heap = new G.Heap();
      g[a] = 0; heap.push(0, a);
      while (heap.size) {
        const c = heap.pop(), f = heap.lastKey;
        if (f > g[c] + 1e-6) continue;
        const cx = c % W, cy = (c / W) | 0;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const x = cx + dx, y = cy + dy;
          if (x < 0 || y < 0 || x >= W || y >= H) continue;
          const j = y * W + x, s = this.stepCost(j, a, -1, revealedOnly);
          if (!s) continue;
          const ng = g[c] + s;
          if (ng < g[j]) { g[j] = ng; prev[j] = c; heap.push(ng, j); }
        }
      }
      return { a, g, prev };
    },
    // куда король может встать: открытая проходимая клетка, до которой есть путь
    kingCanStand(fl, i) {
      return isFinite(fl.g[i]) && (this.walkable(i) || this.roads[i]) && this.isRevealedTile(i) && !this.hallSet.has(i) && !this.big.has(i);
    },
    // путь короля по найденным путям; дойти нельзя — null (сквозь горы и туман не идёт)
    kingPath(fl, to, endX, endY) {
      const W = this.w.W, T = G.TILE;
      if (!isFinite(fl.g[to])) return null;
      const tiles = [];
      for (let c = to; c !== -1; c = fl.prev[c]) { tiles.push(c); if (c === fl.a) break; }
      tiles.reverse();
      const pts = [];
      for (const c of tiles.slice(1, -1)) pts.push({ x: (c % W) * T + 8, y: ((c / W) | 0) * T + 6 });
      pts.push({ x: endX, y: endY });
      return pts;
    },
    // ближайшая к точке (в клетках) клетка, куда король может дойти
    kingNearest(fl, x, y) {
      const w = this.w, W = w.W;
      let best = -1, bd = Infinity;
      for (let i = 0; i < w.land.length; i++) {
        if (!this.kingCanStand(fl, i)) continue;
        const d = ((i % W) - x) ** 2 + (((i / W) | 0) - y) ** 2 + fl.g[i] * 0.001;
        if (d < bd) { bd = d; best = i; }
      }
      return best;
    },
    // житель идёт к точке по дорогам (если они есть по пути)
    goTo(p, x, y) {
      const W = this.w.W, T = G.TILE;
      p.tx = x; p.ty = y;
      const a = Math.floor(p.y / T) * W + Math.floor(p.x / T), b = Math.floor(y / T) * W + Math.floor(x / T);
      let tiles = Math.abs(p.x - x) + Math.abs(p.y - y) > T ? this.tilePath(a, b, false) : null;
      if (!tiles && Math.abs(p.x - x) + Math.abs(p.y - y) > T) {
        // туда пешком не дойти (за рекой без моста, за горами) — идёт как можно ближе
        const fl = this.flood(a, false), w = this.w;
        let best = -1, bd = Infinity;
        const bx = b % W, by = (b / W) | 0;
        for (let i = 0; i < w.land.length; i++) {
          if (!isFinite(fl.g[i]) || !(this.walkable(i) || this.roads[i]) || this.hallSet.has(i) || this.big.has(i)) continue;
          const d = ((i % W) - bx) ** 2 + (((i / W) | 0) - by) ** 2;
          if (d < bd) { bd = d; best = i; }
        }
        if (best >= 0) {
          p.tx = (best % W) * T + 4 + Math.random() * 8; p.ty = (best / W | 0) * T + 6 + Math.random() * 3;
          tiles = [];
          for (let c = best; c !== -1; c = fl.prev[c]) { tiles.push(c); if (c === a) break; }
          tiles.reverse(); tiles.push(best);
        } else { p.tx = p.x; p.ty = p.y; }
      }
      p.path = tiles ? tiles.slice(1, -1).map((c) => ({ x: (c % W) * T + 4 + Math.random() * 8, y: ((c / W) | 0) * T + 6 + Math.random() * 4 })) : [];
    },
    // byPath — выбирать край, до которого ближе идти (сам), иначе — ближайший к месту клика
    kingScout(rid, cx, cy, byPath) {
      const w = this.w, W = w.W, k = this.king, T = G.TILE;
      if (!k) return;
      const fl = this.flood(this.kingTile(), true);
      let best = -1, bd = Infinity, dir = [0, 0];
      const reg = w.regions[rid];
      for (const i of reg.tiles) {
        if (!this.walkable(i)) continue; // смотрит в область через проходимую клетку, а не через горы
        const x = i % W, y = (i / W) | 0;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= W || ny >= w.H) continue;
          const j = ny * W + nx;
          if (!this.kingCanStand(fl, j)) continue;
          const d = byPath ? fl.g[j] : (nx - cx) ** 2 + (ny - cy) ** 2 + fl.g[j] * 0.001;
          if (d < bd) { bd = d; best = j; dir = [-dx, -dy]; }
        }
      }
      if (best < 0) {
        // к краю области не подойти (за горами или морем) — встаёт как можно ближе к ней
        best = this.kingNearest(fl, reg.cx, reg.cy);
        if (best < 0) return;
        const ddx = reg.cx - (best % W), ddy = reg.cy - ((best / W) | 0);
        dir = Math.abs(ddx) >= Math.abs(ddy) ? [Math.sign(ddx), 0] : [0, Math.sign(ddy)];
      }
      // тот же край той же области — не дёргаемся
      if (k.rid === rid && k.stand >= 0) {
        const ddx = Math.abs((best % W) - (k.stand % W)), ddy = Math.abs(((best / W) | 0) - ((k.stand / W) | 0));
        if (ddx <= 1 && ddy <= 1) return;
      }
      const ex = (best % W) * T + 8 + dir[0] * 4, ey = ((best / W) | 0) * T + 6 + dir[1] * 3;
      const path = this.kingPath(fl, best, ex, ey);
      if (!path) return;
      k.rid = rid; k.stand = best; k.dir = dir; k.mode = 'walk'; k.idleT = 0; k.dest = null;
      k.path = path;
    },
    // клик по пустому месту: король идёт туда по открытой суше и остаётся там
    kingGoto(wx, wy) {
      const w = this.w, W = w.W, T = G.TILE, k = this.king;
      if (!k) return false;
      const fl = this.flood(this.kingTile(), true);
      let tile = Math.floor(wy / T) * W + Math.floor(wx / T);
      if (!this.kingCanStand(fl, tile)) {
        // вода, горы или не дойти — к ближайшей клетке, куда можно дойти
        tile = this.kingNearest(fl, wx / T - 0.5, wy / T - 0.5);
        if (tile < 0) return false;
        wx = (tile % W) * T + 8; wy = ((tile / W) | 0) * T + 12;
      }
      // точка внутри клетки, ноги — там, куда кликнули
      const tx = (tile % W) * T, ty = ((tile / W) | 0) * T;
      const ex = G.clamp(wx, tx + 3, tx + 13), ey = G.clamp(wy, ty + 8, ty + 15) - 6;
      k.path = this.kingPath(fl, tile, ex, ey) || [];
      k.mode = 'goto'; k.rid = -1; k.stand = -1; k.idleT = 0; k.stayT = 0;
      k.dest = { x: ex, y: ey + 6 };
      return true;
    },

    // ---------- король защищает жителей: клик по зверю — бежит к нему и сражает одним ударом
    beastAt(wx, wy) {
      let best = null, bd = 12;
      const T = G.TILE, W = this.w.W;
      for (const b of this.beasts) {
        if (!this.isRevealedTile(Math.floor(b.y / T) * W + Math.floor(b.x / T))) continue; // в тумане зверя не видно
        const d = Math.hypot(b.x - wx, b.y - 4 - wy);
        if (d < bd) { bd = d; best = b; }
      }
      return best;
    },
    kingAttack(beast) {
      const k = this.king;
      if (!k || !beast || !this.beasts.includes(beast)) return false;
      k.mode = 'attack'; k.prey = beast; k.path = []; k.repath = 0; k.atkT = 0;
      k.rid = -1; k.stand = -1; k.dest = null; k.idleT = 0;
      return true;
    },
    updateKingAttack(dt) {
      const k = this.king, b = k.prey, T = G.TILE, W = this.w.W;
      k.atkT += dt;
      if (!b || !this.beasts.includes(b) || k.atkT > 30) {
        k.prey = null; k.path = []; k.moving = false; k.mode = 'stay'; k.stayT = 4;
        return;
      }
      const d0 = Math.hypot(b.x - k.x, b.y - (k.y + 6));
      if (d0 < 8) {
        this.beasts.splice(this.beasts.indexOf(b), 1);
        k.flip = b.x < k.x;
        k.prey = null; k.path = []; k.moving = false; k.mode = 'stay'; k.stayT = 3;
        this.s.stats.beasts = (this.s.stats.beasts || 0) + 1;
        G.emit('beastSlain', { x: b.x, y: b.y, kx: k.x, ky: k.y });
        return;
      }
      k.repath -= dt;
      if (d0 < T * 1.3) k.path = [{ x: b.x, y: b.y - 6 }];
      else if (k.repath <= 0 || !k.path.length) {
        // зверь бежит — путь пересчитываем, сквозь горы король не ходит
        k.repath = 0.4;
        const a = this.kingTile(), bt = Math.floor(b.y / T) * W + Math.floor(b.x / T);
        const tiles = this.tilePath(a, bt, true);
        if (tiles) {
          k.path = tiles.slice(1, -1).map((c) => ({ x: (c % W) * T + 8, y: ((c / W) | 0) * T + 6 }));
          k.path.push({ x: b.x, y: b.y - 6 });
        } else {
          const fl = this.flood(a, true), n = this.kingNearest(fl, b.x / T - 0.5, b.y / T - 0.5);
          k.path = (n >= 0 && this.kingPath(fl, n, (n % W) * T + 8, ((n / W) | 0) * T + 6)) || [];
        }
      }
      k.moving = false;
      if (!k.path.length) return;
      const p = k.path[0], dx = p.x - k.x, dy = p.y - k.y, d = Math.hypot(dx, dy);
      const st = Math.min(d, 84 * dt);
      if (d > 0.5) { k.x += (dx / d) * st; k.y += (dy / d) * st; if (Math.abs(dx) > 0.3) k.flip = dx < 0; }
      if (d <= 0.6) k.path.shift();
      k.moving = true;
    },

    updateKing(dt) {
      const k = this.king;
      if (!k) return;
      k.t += dt;
      if (k.mode === 'attack') { this.updateKingAttack(dt); return; }
      if (k.path.length) {
        const p = k.path[0], dx = p.x - k.x, dy = p.y - k.y, d = Math.hypot(dx, dy);
        const st = Math.min(d, this.kingSpeed() * dt);
        if (d > 0.5) { k.x += (dx / d) * st; k.y += (dy / d) * st; if (Math.abs(dx) > 0.3) k.flip = dx < 0; }
        if (d <= 0.6) k.path.shift();
        k.moving = true;
        if (!k.path.length) {
          k.moving = false;
          if (k.mode === 'walk') { k.mode = 'scout'; if (k.dir[0]) k.flip = k.dir[0] < 0; }
          else if (k.mode === 'goto') { k.mode = 'stay'; k.dest = null; }
          else k.mode = 'idle';
        }
        return;
      }
      k.moving = false;
      // отправили кликом на пустое место — стоит там немного, потом снова в разведку
      if (k.mode === 'goto') return;
      if (k.mode === 'stay') {
        k.stayT = (k.stayT || 0) + dt;
        if (k.stayT < 8 || this.s.camp || this.s.lair) return; // пока обыскивает лагерь или зачищает логово — стоит там
        k.mode = 'idle'; k.stayT = 0;
      }
      // король сам разведывает: идёт к краю следующей области и изучает её
      const t = this.s.phase === 'play' ? this.autoTarget() : -1;
      if (t >= 0) {
        if (k.rid === t && (k.mode === 'scout' || k.mode === 'walk')) return;
        k.retry = (k.retry || 0) - dt;
        if (k.fail === t && k.retry > 0) return;
        const kt = this.kingTile();
        k.rid = -1;
        this.kingScout(t, kt % this.w.W, (kt / this.w.W) | 0, true);
        if (k.rid !== t) { k.fail = t; k.retry = 1.5; }
        return;
      }
      // всё открыто — король возвращается к главному зданию
      if (k.mode !== 'home' && k.mode !== 'idle') {
        const h = this.homePos(), T = G.TILE, w = this.w, W = w.W;
        const fl = this.flood(this.kingTile(), true);
        let tile = Math.floor(h.y / T) * W + Math.floor((h.x - 12) / T), ex = h.x - 12, ey = h.y;
        if (!this.kingCanStand(fl, tile)) {
          tile = this.kingNearest(fl, (h.x - 12) / T, h.y / T);
          ex = (tile % W) * T + 8; ey = ((tile / W) | 0) * T + 6;
        }
        k.path = (tile >= 0 && this.kingPath(fl, tile, ex, ey)) || [];
        k.mode = 'home'; k.rid = -1; k.stand = -1;
      }
    },

    // жители рядом с волками бегут в ближайший дом или главное здание и прячутся, пока волки живы
    hideFromWolves() {
      const T = G.TILE, W = this.w.W, wolves = this.beasts.filter((b) => b.wolf);
      if (!wolves.length) {
        for (const p of this.people) {
          if (!p.hidden && !p.hiding) continue;
          if (p.hidden) p.inside = false;
          p.hidden = false; p.hiding = false;
          if (p.job) { const jp = this.jobPos(p.job); this.goTo(p, jp.x, jp.y); } else p.wait = 0.5;
        }
        return;
      }
      for (const p of this.people) {
        if (p.inside || p.hiding || p.arriving) continue;
        if (!wolves.some((b) => Math.hypot(b.x - p.x, b.y - p.y) < 5 * T)) continue;
        let best = null, bd = Infinity;
        const shelters = this.w.hallTiles.slice(0, 1);
        for (const [i, b] of this.bldAt) if (b.on && (b.t === 'house' || b.t === 'manor')) shelters.push(i);
        for (const s2 of shelters) {
          const sx = (s2 % W) * T + 8, sy = ((s2 / W) | 0) * T + 10, d = Math.hypot(sx - p.x, sy - p.y);
          if (d < bd) { bd = d; best = { x: sx, y: sy }; }
        }
        if (!best) continue;
        p.hiding = true;
        this.goTo(p, best.x, best.y);
      }
    },
    updatePeople(dt) {
      this.updateKing(dt);
      this.updateBeasts(dt);
      this.hideFromWolves();
      const W = this.w.W, T = G.TILE;
      for (const p of this.people) {
        p.t += dt;
        if (p.hidden) continue;
        // по дороге идут быстрее
        const wp = p.path && p.path.length ? p.path[0] : null;
        const tx = wp ? wp.x : p.tx, ty = wp ? wp.y : p.ty;
        const dx = tx - p.x, dy = ty - p.y;
        const d = Math.sqrt(dx * dx + dy * dy);
        const onRoad = this.roads[Math.floor(p.y / T) * W + Math.floor(p.x / T)];
        const speed = (p.hiding ? 30 : p.act ? 11 : p.job ? 26 : p.arriving ? 18 : 9) * (onRoad ? 1.7 : 1);
        if (d > 0.5) {
          const st = Math.min(d, speed * dt);
          p.x += (dx / d) * st; p.y += (dy / d) * st;
          if (Math.abs(dx) > 0.3) p.flip = dx < 0;
          p.moving = true;
        } else if (wp) {
          p.path.shift();
          p.moving = true;
        } else {
          p.moving = false;
          p.arriving = false;
          if (p.hiding) { p.hidden = true; p.inside = true; continue; }
          if (p.job) this.workIdle(p, dt);
          else {
            p.wait -= dt;
            if (p.wait <= 0) {
              const t = this.wanderTarget();
              this.goTo(p, t.x, t.y); p.wait = 1.5 + Math.random() * 4;
            }
          }
        }
      }
    },
  });
})();
