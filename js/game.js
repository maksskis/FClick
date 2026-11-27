// Состояние игры, экономика, действия игрока, жители, сохранение
(function () {
  const G = (window.G = window.G || {});
  const B = G.BAL;
  const SAVE_KEY = 'fclick_save_v1';
  const SAVE_V = 2; // v2: мелкие области и редкие ресурсы — старый остров не совместим

  // --- простая шина событий
  const handlers = {};
  G.on = (n, f) => (handlers[n] = handlers[n] || []).push(f);
  G.emit = (n, d) => (handlers[n] || []).forEach((f) => f(d));

  const RES_SKILL = { wood: 'lumber', stone: 'quarry', gold: 'prospector', food: 'fishing' };

  const Game = (G.Game = {
    w: null, // мир (генерируется из seed)
    s: null, // сохраняемое состояние
    roads: null, roadConn: null, bldAt: new Map(), nodeW: null,
    cap: 0, workers: 0, towers: 0, obelisks: 0,
    rates: {}, acc: {}, accT: 0, fed: 0, fedNow: false,
    people: [],

    // ---------- навыки и множители
    skill(id) { return (this.s && this.s.prestige.skills[id]) || 0; },
    clickPower() { return 1 + this.s.pick + this.skill('click') + this.skill('start'); },
    critChance() { return 0.04 * this.skill('crit'); },
    critMult() { return B.critMult + 3 * this.skill('temper'); },
    autoRate() { return this.towers * G.BUILDINGS.tower.autoclick + 0.5 * this.skill('tireless'); },
    prodMult(res) { return (1 + 0.1 * this.skill('prod')) * (1 + 0.25 * this.skill(RES_SKILL[res])); },
    processMult() { return 1 + 0.2 * this.skill('masters'); },
    roadBonus() { return B.roadBonus + 0.1 * this.skill('roads'); },
    fedMult() { return this.fedNow ? 1 + B.fedBonus : 1; },
    capOf(t) {
      if (t === 'hall') return G.BUILDINGS.hall.cap;
      if (t === 'house') return G.BUILDINGS.house.cap + this.skill('spacious');
      if (t === 'manor') return G.BUILDINGS.manor.cap + 2 * this.skill('spacious');
      return 0;
    },
    costOf(type) {
      const c = G.BUILDINGS[type].cost || {};
      if (type === 'road') return Object.assign({}, c);
      const k = 1 - 0.08 * this.skill('carpenter');
      const out = {};
      for (const r in c) out[r] = Math.max(1, Math.ceil(c[r] * k));
      return out;
    },
    callCost() {
      const k = 1 - 0.08 * this.skill('settle');
      return Math.ceil(B.callBase * Math.pow(B.callGrowth, Math.max(0, this.s.pop - B.startPop)) * k);
    },
    pickCost() { return Math.ceil(B.pickBase * Math.pow(B.pickGrowth, this.s.pick)); },
    get idle() { return this.s.pop - this.workers; },
    revealedCount() { return this.s.revealed.reduce((a, b) => a + (b ? 1 : 0), 0); },
    exploreCost(rid) {
      const r = this.w.regions[rid];
      const base = B.exploreBase + r.land * B.exploreLand + r.water * B.exploreWater;
      const k = (1 + B.exploreGrowth * (this.revealedCount() - 1)) * (1 - 0.08 * this.skill('explore')) * this.fogDensity();
      return Math.max(3, Math.ceil(base * k));
    },
    fogDensity() { return 1 + B.islandGrowth * this.s.prestige.islands; },
    explorable(rid) {
      if (rid < 0 || this.s.revealed[rid]) return false;
      for (const n of this.w.regions[rid].neighbors) if (this.s.revealed[n]) return true;
      return false;
    },
    isRevealedTile(i) { const r = this.w.region[i]; return r >= 0 && !!this.s.revealed[r]; },
    prestigeGain() {
      const mult = 1 + 0.1 * this.skill('legacy') + G.BUILDINGS.obelisk.prestige * this.obelisks;
      return Math.max(1, Math.floor((Math.pow(this.s.pop, 1.5) / 10) * mult));
    },

    canAfford(cost) {
      for (const r in cost) if ((this.s.res[r] || 0) < cost[r]) return false;
      return true;
    },
    missing(cost) {
      const out = [];
      for (const r in cost) {
        const have = Math.floor(this.s.res[r] || 0);
        if (have < cost[r]) out.push(cost[r] - have + ' ' + G.RES[r].name.toLowerCase());
      }
      return out.join(', ');
    },
    pay(cost) {
      for (const r in cost) this.s.res[r] -= cost[r];
      G.emit('spent', cost);
    },

    // ---------- новый остров / загрузка
    freshState() {
      return {
        v: SAVE_V, seed: 0, phase: 'play', nextSeed: 0,
        res: { wood: 0, stone: 0, gold: 0, food: 0, planks: 0, blocks: 0, meals: 0, ingots: 0 },
        pop: B.startPop, revealed: [], progress: [], bld: [], roads: [], nodeW: [],
        pick: 0, target: -1, colonized: false,
        stats: { clicks: 0, crits: 0, built: 0, called: 0, time: 0 },
        prestige: { points: 0, earned: 0, islands: 0, skills: {} },
        opts: { muted: false },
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
      s.res = { wood: 0, stone: 0, gold: 0, food: 0, planks: 0, blocks: 0, meals: 0, ingots: 0 };
      for (const r in B.startRes) s.res[r] = B.startRes[r] * stock;
      s.pop = B.startPop + this.skill('pioneers');
      s.revealed = w.regions.map((r) => r.id === w.startRegion);
      s.progress = w.regions.map(() => 0);
      s.bld = [[w.hall, 'hall', 0]];
      s.roads = [];
      s.nodeW = w.nodes.map(() => 0);
      s.pick = 0;
      s.target = -1;
      s.colonized = false;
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
      this.rates = {}; this.acc = {}; this.accT = 0; this.fed = 0; this.fedNow = false;
      this.roads = new Uint8Array(N);
      for (const i of s.roads) this.roads[i] = 1;
      this.bldAt = new Map();
      for (const [i, t, wk] of s.bld) this.bldAt.set(i, { t, w: wk ? 1 : 0, stalled: false });
      this.nodeW = Uint8Array.from(s.nodeW.length === w.nodes.length ? s.nodeW : w.nodes.map(() => 0));
      this.recalc();
    },

    serialize() {
      const s = this.s;
      s.roads = [];
      for (let i = 0; i < this.roads.length; i++) if (this.roads[i]) s.roads.push(i);
      s.bld = [];
      for (const [i, b] of this.bldAt) s.bld.push([i, b.t, b.w]);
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
      let cap = 0, workers = 0, towers = 0, obelisks = 0;
      for (const [, b] of this.bldAt) {
        cap += this.capOf(b.t);
        if (b.w) workers++;
        if (b.t === 'tower') towers++;
        if (b.t === 'obelisk') obelisks++;
      }
      for (let k = 0; k < this.nodeW.length; k++) if (this.nodeW[k]) workers++;
      this.cap = cap; this.workers = workers; this.towers = towers; this.obelisks = obelisks;

      // связность дорог с ратушей
      const N = w.W * w.H;
      this.roadConn = new Uint8Array(N);
      const q = [];
      const hx = w.hallX, hy = w.hallY;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const x = hx + dx, y = hy + dy;
        if (x < 0 || y < 0 || x >= w.W || y >= w.H) continue;
        const j = y * w.W + x;
        if (this.roads[j]) { this.roadConn[j] = 1; q.push(j); }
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
    },

    connected(i) {
      const w = this.w, x = i % w.W, y = (i / w.W) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w.W || ny >= w.H) continue;
        const j = ny * w.W + nx;
        if (this.roadConn[j] || j === w.hall) return true;
      }
      return false;
    },

    nodeRate(k) {
      const n = this.w.nodes[k], def = G.NODES[n.type];
      return def.rate * this.prodMult(def.res) * (this.connected(n.i) ? 1 + this.roadBonus() : 1) * this.fedMult();
    },

    bldSpeed(i) {
      return this.processMult() * (this.connected(i) ? 1 + this.roadBonus() : 1) * this.fedMult();
    },

    // ---------- экономика
    update(dt) {
      const s = this.s;
      if (s.phase !== 'play') return;
      s.stats.time += dt;
      const before = {};
      for (const r of G.RES_ORDER) before[r] = s.res[r];

      // обеды: если хватает — все рабочие сыты
      const need = this.workers * B.mealPerWorker * dt;
      this.fedNow = false;
      if (this.workers > 0 && s.res.meals >= need) { s.res.meals -= need; this.fedNow = true; }
      const kf = 1 - Math.exp(-dt / 4);
      this.fed += ((this.fedNow ? 1 : 0) - this.fed) * kf;

      // добыча
      const w = this.w;
      for (let k = 0; k < this.nodeW.length; k++) {
        if (!this.nodeW[k]) continue;
        s.res[G.NODES[w.nodes[k].type].res] += this.nodeRate(k) * dt;
      }
      // переработка
      for (const [i, b] of this.bldAt) {
        const def = G.BUILDINGS[b.t];
        if (!def.input) continue;
        if (!b.w) { b.stalled = false; continue; }
        const want = (dt / def.time) * this.bldSpeed(i);
        let can = want;
        for (const r in def.input) can = Math.min(can, s.res[r] / def.input[r]);
        can = Math.max(0, can);
        for (const r in def.input) s.res[r] -= def.input[r] * can;
        for (const r in def.output) s.res[r] += def.output[r] * can;
        b.stalled = can < want * 0.95;
      }
      // автоматическая разведка
      const ar = this.autoRate();
      if (ar > 0) {
        const t = this.autoTarget();
        if (t >= 0) this.addExplore(t, ar * dt, true);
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
        }
        this.accT = 0;
      }
    },

    autoTarget() {
      const s = this.s;
      if (s.target >= 0 && this.explorable(s.target)) return s.target;
      let best = -1, bc = Infinity;
      for (const r of this.w.regions) {
        if (!this.explorable(r.id)) continue;
        const left = this.exploreCost(r.id) - s.progress[r.id];
        if (left < bc) { bc = left; best = r.id; }
      }
      return best;
    },

    // ---------- разведка
    exploreClick(rid) {
      if (!this.explorable(rid)) return { ok: false, reason: 'far' };
      let amt = this.clickPower();
      let crit = false;
      if (Math.random() < this.critChance()) { amt *= this.critMult(); crit = true; this.s.stats.crits++; }
      this.s.stats.clicks++;
      this.s.target = rid;
      const revealed = this.addExplore(rid, amt);
      return { ok: true, amt, crit, revealed };
    },

    addExplore(rid, amt, auto) {
      const s = this.s;
      s.progress[rid] += amt;
      if (s.progress[rid] >= this.exploreCost(rid)) {
        this.reveal(rid, false, auto);
        return true;
      }
      return false;
    },

    reveal(rid, silent, auto) {
      const s = this.s;
      if (s.revealed[rid]) return;
      s.revealed[rid] = true;
      s.progress[rid] = 0;
      if (s.target === rid) s.target = -1;
      G.emit('reveal', { rid, silent, auto });
      if (!silent && this.revealedCount() === this.w.regions.length && !s.colonized) {
        s.colonized = true;
        G.emit('colonized');
      }
    },

    // ---------- жители на точках и в зданиях
    toggleNode(k) {
      if (this.nodeW[k]) {
        this.nodeW[k] = 0;
        this.recalc();
        this.releasePerson({ kind: 'node', k });
        return { ok: true, on: false };
      }
      if (this.idle <= 0) return { ok: false, reason: 'Нет свободных жителей' };
      this.nodeW[k] = 1;
      this.recalc();
      this.assignPerson({ kind: 'node', k });
      return { ok: true, on: true };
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
      if (this.idle <= 0) return { ok: false, reason: 'Нет свободных жителей' };
      b.w = 1;
      this.recalc();
      this.assignPerson({ kind: 'bld', i });
      return { ok: true, on: true };
    },

    callResident() {
      const cost = this.callCost();
      if (this.s.pop >= this.cap) return { ok: false, reason: 'Нет свободных мест — постройте дом' };
      if (this.s.res.food < cost) return { ok: false, reason: 'Не хватает еды: нужно ' + cost };
      this.pay({ food: cost });
      this.s.pop++;
      this.s.stats.called++;
      this.addPerson();
      return { ok: true };
    },

    buyPick() {
      const c = this.pickCost();
      if (this.s.res.gold < c) return { ok: false, reason: 'Не хватает золота: нужно ' + c };
      this.pay({ gold: c });
      this.s.pick++;
      return { ok: true };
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

    canBuild(type, i) {
      const w = this.w;
      if (!this.isRevealedTile(i)) return { ok: false, reason: 'Сначала разведайте эту область' };
      const terr = G.TERRAIN[w.tiles[i]];
      if (!terr.build) return { ok: false, reason: 'Здесь нельзя строить: ' + terr.name.toLowerCase() };
      if (w.nodeAt[i] >= 0) return { ok: false, reason: 'Здесь ресурс' };
      if (this.bldAt.has(i)) return { ok: false, reason: 'Место занято' };
      if (this.roads[i]) return { ok: false, reason: type === 'road' ? 'Здесь уже дорога' : 'Здесь дорога — сначала снесите её' };
      if (!this.nearOk(type, i)) {
        const need = G.BUILDINGS[type].near.map((t) => G.NODES[t].name.toLowerCase()).join(' или ');
        return { ok: false, reason: 'Нужно рядом (2 клетки): ' + need };
      }
      const cost = this.costOf(type);
      if (!this.canAfford(cost)) return { ok: false, reason: 'Не хватает: ' + this.missing(cost), cost: true };
      return { ok: true };
    },

    build(type, i) {
      const chk = this.canBuild(type, i);
      if (!chk.ok) return chk;
      this.pay(this.costOf(type));
      if (type === 'road') this.roads[i] = 1;
      else this.bldAt.set(i, { t: type, w: 0, stalled: false });
      this.s.stats.built++;
      this.recalc();
      G.emit('tile', i);
      return { ok: true };
    },

    // ---------- дороги: от точки до точки по кратчайшему пути
    roadPassable(i) {
      const w = this.w;
      return this.isRevealedTile(i) && !!w.land[i] && w.nodeAt[i] < 0 && !this.bldAt.has(i);
    },
    roadEndOk(i) { return this.roadPassable(i) || (this.bldAt.has(i) && this.isRevealedTile(i)); },
    roadCost(n) {
      const c = this.costOf('road'), out = {};
      for (const r in c) out[r] = c[r] * n;
      return out;
    },

    // Дейкстра по (клетка, направление): готовая дорога чуть дешевле, поворот чуть дороже —
    // путь выходит кратчайшим и без лишних зигзагов. Здания — только начало и конец.
    findRoad(a, b) {
      const w = this.w, W = w.W, H = w.H, N = W * H;
      if (!this.roadEndOk(a) || !this.roadEndOk(b)) return null;
      const finish = (route) => ({ route, pave: route.filter((i) => !this.roads[i] && !this.bldAt.has(i)) });
      if (a === b) return this.roadPassable(a) ? finish([a]) : null;
      const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      const dist = new Float64Array(N * 5).fill(Infinity);
      const prev = new Int32Array(N * 5).fill(-1);
      const heap = new G.Heap();
      const s0 = a * 5 + 4;
      dist[s0] = 0;
      heap.push(0, s0);
      let end = -1;
      while (heap.size) {
        const st = heap.pop(), d = heap.lastKey;
        if (d > dist[st]) continue;
        const i = (st / 5) | 0, dir = st % 5;
        if (i === b) { end = st; break; }
        if (i !== a && !this.roadPassable(i)) continue;
        const x = i % W, y = (i / W) | 0;
        for (let nd = 0; nd < 4; nd++) {
          const nx = x + DIRS[nd][0], ny = y + DIRS[nd][1];
          if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
          const j = ny * W + nx;
          if (j !== b && !this.roadPassable(j)) continue;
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
      const cost = this.roadCost(pave.length);
      if (!pave.length) return { ok: false, reason: 'Дорога здесь уже есть' };
      if (!this.canAfford(cost)) return { ok: false, reason: 'Не хватает: ' + this.missing(cost) };
      for (const i of pave) if (!this.roadPassable(i) || this.roads[i]) return { ok: false, reason: 'Путь изменился — проложите заново' };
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
      const b = this.bldAt.get(i);
      if (!b) return { ok: false, reason: 'Здесь нечего сносить' };
      if (b.t === 'hall') return { ok: false, reason: 'Ратушу снести нельзя' };
      const cap = this.capOf(b.t);
      if (cap && this.cap - cap < this.s.pop) return { ok: false, reason: 'Здесь живут жители — им некуда уйти' };
      if (b.w) this.releasePerson({ kind: 'bld', i });
      this.bldAt.delete(i);
      const cost = this.costOf(b.t);
      for (const r in cost) this.s.res[r] += Math.floor(cost[r] * B.refund);
      this.recalc();
      G.emit('tile', i);
      return { ok: true };
    },

    // ---------- престиж
    startVoyage() {
      const s = this.s;
      const gain = this.prestigeGain();
      s.prestige.points += gain;
      s.prestige.earned += gain;
      s.prestige.islands++;
      s.phase = 'voyage';
      s.nextSeed = this.randomSeed();
      this.save();
      return gain;
    },

    skillState(id) {
      const lvl = this.skill(id), def = G.SKILLS[id];
      if (lvl >= def.max) return 'max';
      if (id === 'start') return 'available';
      if (!this.skill('start')) return 'hidden';
      for (const n of G.SKILL_NEIGHBORS[id]) if (this.skill(n) > 0) return 'available';
      return 'locked';
    },

    buySkill(id) {
      const st = this.skillState(id);
      if (st !== 'available') return { ok: false };
      const cost = G.skillCost(id, this.skill(id));
      const p = this.s.prestige;
      if (p.points < cost) return { ok: false, reason: 'Не хватает очков престижа' };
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
        if (n.type === 'fish' && n.standX !== undefined) {
          return { x: n.standX * T + 8, y: n.standY * T + 7, flip: n.standX > n.x };
        }
        return { x: n.x * T + 2, y: n.y * T + 8, flip: false };
      }
      const x = job.i % w.W, y = (job.i / w.W) | 0;
      return { x: x * T + 2, y: y * T + 8, flip: false };
    },

    homePos() {
      const w = this.w, T = G.TILE;
      return { x: w.hallX * T + 8, y: w.hallY * T + 12 };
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
      for (let k = 0; k < this.nodeW.length; k++) if (this.nodeW[k]) this.people.push(this.makePerson({ kind: 'node', k }));
      for (const [i, b] of this.bldAt) if (b.w) this.people.push(this.makePerson({ kind: 'bld', i }));
      while (this.people.length < this.s.pop) this.people.push(this.makePerson(null));
    },

    addPerson() { this.people.push(this.makePerson(null)); },

    assignPerson(job) {
      const jp = this.jobPos(job);
      let best = null, bd = Infinity;
      for (const p of this.people) {
        if (p.job) continue;
        const d = (p.x - jp.x) ** 2 + (p.y - jp.y) ** 2;
        if (d < bd) { bd = d; best = p; }
      }
      if (!best) { best = this.makePerson(null); this.people.push(best); }
      best.job = job; best.tx = jp.x; best.ty = jp.y; best.wait = 0;
    },

    releasePerson(job) {
      for (const p of this.people) {
        if (!p.job || p.job.kind !== job.kind) continue;
        if ((job.kind === 'node' && p.job.k === job.k) || (job.kind === 'bld' && p.job.i === job.i)) {
          p.job = null; p.wait = 0.5;
          return;
        }
      }
    },

    wanderTarget() {
      const w = this.w, T = G.TILE;
      // бродят вокруг ратуши и домов
      const homes = [w.hall];
      for (const [i, b] of this.bldAt) if (b.t === 'house' || b.t === 'manor') homes.push(i);
      const h = homes[Math.floor(Math.random() * homes.length)];
      const hx = h % w.W, hy = (h / w.W) | 0;
      for (let t = 0; t < 8; t++) {
        const x = hx + Math.floor(Math.random() * 7) - 3, y = hy + Math.floor(Math.random() * 5) - 2;
        if (x < 0 || y < 0 || x >= w.W || y >= w.H) continue;
        const i = y * w.W + x;
        if (!w.land[i] || !this.isRevealedTile(i) || w.tiles[i] === G.T.MOUNTAIN) continue;
        return { x: x * T + 3 + Math.random() * 10, y: y * T + 6 + Math.random() * 4 };
      }
      return this.homePos();
    },

    updatePeople(dt) {
      for (const p of this.people) {
        p.t += dt;
        const dx = p.tx - p.x, dy = p.ty - p.y;
        const d = Math.sqrt(dx * dx + dy * dy);
        const speed = p.job ? 26 : 9;
        if (d > 0.5) {
          const st = Math.min(d, speed * dt);
          p.x += (dx / d) * st; p.y += (dy / d) * st;
          if (Math.abs(dx) > 0.3) p.flip = dx < 0;
          p.moving = true;
        } else {
          p.moving = false;
          if (p.job) {
            const jp = this.jobPos(p.job);
            p.flip = jp.flip;
          } else {
            p.wait -= dt;
            if (p.wait <= 0) {
              const t = this.wanderTarget();
              p.tx = t.x; p.ty = t.y; p.wait = 1.5 + Math.random() * 4;
            }
          }
        }
      }
    },
  });
})();
