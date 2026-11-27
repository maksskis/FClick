// Генерация острова: рельеф, области (регионы), ресурсные точки, место ратуши
(function () {
  const G = (window.G = window.G || {});
  const T = G.T;

  const D4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];

  function percentile(arr, p) {
    const a = Array.from(arr).sort((x, y) => x - y);
    return a[Math.min(a.length - 1, Math.floor(a.length * p))];
  }

  // форма острова: «расстояние до сердцевины» в нормированных координатах (−1…1);
  // около 1 — берег, больше — море
  const SHAPES = {
    round: (nx, ny) => Math.hypot(nx, ny),
    // круг, из которого «откусан» соседний круг
    crescent: (nx, ny) => {
      const r = Math.hypot(nx, ny), inner = Math.hypot(nx - 0.42, ny) / 0.6;
      return r + Math.max(0, 1 - inner) * 1.5;
    },
    // два острова с перешейком
    twin: (nx, ny) => {
      const a = Math.hypot((nx + 0.48) / 0.56, ny / 0.85), b = Math.hypot((nx - 0.48) / 0.56, ny / 0.85);
      const bridge = Math.abs(ny) / 0.3 + 0.25;
      return Math.min(a, b, Math.abs(nx) < 0.5 ? bridge : 9) * 0.85;
    },
    // кольцо суши вокруг лагуны
    atoll: (nx, ny) => Math.abs(Math.hypot(nx, ny) - 0.6) / 0.3,
    // берег в глубоких заливах
    fjord: (nx, ny, x, y, sF) => Math.hypot(nx, ny) + (G.fbm(x / 4.5, y / 4.5, sF, 3) - 0.5) * 1.1,
    // лучи-полуострова
    star: (nx, ny, x, y, sF, rot) => {
      const r = Math.hypot(nx, ny), a = Math.atan2(ny, nx);
      return r * (1 - 0.34 * Math.cos(5 * a + rot));
    },
  };

  G.generateWorld = function (seed) {
    const type = G.islandType(seed);
    const W = type.W, H = type.H, N = W * H;
    const rnd = G.mulberry32(seed);
    const sE = Math.floor(rnd() * 1e9), sM = Math.floor(rnd() * 1e9), sR = Math.floor(rnd() * 1e9);
    const idx = (x, y) => y * W + x;
    const inb = (x, y) => x >= 0 && y >= 0 && x < W && y < H;

    // --- рельеф
    const elev = new Float32Array(N), moist = new Float32Array(N);
    const ox = rnd() * 0.3 - 0.15, oy = rnd() * 0.3 - 0.15;
    // поворот формы (полумесяц, двойной, звезда смотрят в разные стороны)
    const rot = rnd() * Math.PI * 2, cr = Math.cos(rot), sr = Math.sin(rot);
    const flip = rnd() < 0.5 ? -1 : 1;
    const sF = Math.floor(rnd() * 1e9);
    const shape = SHAPES[type.shape] || SHAPES.round;
    const turn = type.shape === 'crescent' || type.shape === 'star';
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        let nx = (x + 0.5) / W * 2 - 1 + ox, ny = (y + 0.5) / H * 2 - 1 + oy;
        if (turn) { const tx = nx * cr - ny * sr, ty = nx * sr + ny * cr; nx = tx; ny = ty; }
        else if (type.shape === 'twin') ny *= flip;
        const d = shape(nx, ny, x, y, sF, rot);
        const n = G.fbm(x / 13, y / 13, sE, 4);
        const edge = Math.max(Math.abs((x + 0.5) / W * 2 - 1), Math.abs((y + 0.5) / H * 2 - 1));
        let e = n * 0.85 * (type.rough || 1) + 0.3 - d * d * 0.75;
        if (edge > 0.86) e -= (edge - 0.86) * 4; // никакой суши у края карты
        elev[idx(x, y)] = e;
        moist[idx(x, y)] = G.fbm(x / 8 + 50, y / 8 + 50, sM, 3);
      }
    }

    const landThr = percentile(elev, 1 - type.land);
    let land = new Uint8Array(N);
    for (let i = 0; i < N; i++) land[i] = elev[i] > landThr ? 1 : 0;

    // оставить только крупнейший массив суши
    const comp = new Int32Array(N).fill(-1);
    let best = -1, bestSize = 0, cid = 0;
    for (let i = 0; i < N; i++) {
      if (!land[i] || comp[i] >= 0) continue;
      const st = [i]; comp[i] = cid; let sz = 0;
      while (st.length) {
        const c = st.pop(); sz++;
        const cx = c % W, cy = (c / W) | 0;
        for (const [dx, dy] of D4) {
          const x = cx + dx, y = cy + dy;
          if (!inb(x, y)) continue;
          const j = idx(x, y);
          if (land[j] && comp[j] < 0) { comp[j] = cid; st.push(j); }
        }
      }
      if (sz > bestSize) { bestSize = sz; best = cid; }
      cid++;
    }
    for (let i = 0; i < N; i++) if (land[i] && comp[i] !== best) land[i] = 0;

    // залить крошечные озёра (меньше 5 клеток), не связанные с морем
    const sea = new Uint8Array(N);
    {
      const st = [];
      for (let x = 0; x < W; x++) { st.push(idx(x, 0), idx(x, H - 1)); }
      for (let y = 0; y < H; y++) { st.push(idx(0, y), idx(W - 1, y)); }
      for (const i of st) sea[i] = 1;
      while (st.length) {
        const c = st.pop();
        const cx = c % W, cy = (c / W) | 0;
        for (const [dx, dy] of D4) {
          const x = cx + dx, y = cy + dy;
          if (!inb(x, y)) continue;
          const j = idx(x, y);
          if (!land[j] && !sea[j]) { sea[j] = 1; st.push(j); }
        }
      }
      const seen = new Uint8Array(N);
      for (let i = 0; i < N; i++) {
        if (land[i] || sea[i] || seen[i]) continue;
        const lake = [i]; seen[i] = 1;
        for (let k = 0; k < lake.length; k++) {
          const c = lake[k], cx = c % W, cy = (c / W) | 0;
          for (const [dx, dy] of D4) {
            const x = cx + dx, y = cy + dy;
            if (!inb(x, y)) continue;
            const j = idx(x, y);
            if (!land[j] && !sea[j] && !seen[j]) { seen[j] = 1; lake.push(j); }
          }
        }
        if (lake.length < 5) for (const j of lake) land[j] = 1;
      }
    }

    // расстояние до суши (для мелководья) и до воды (для пляжей)
    const distLand = new Int16Array(N).fill(999), distWater = new Int16Array(N).fill(999);
    {
      let q = [];
      for (let i = 0; i < N; i++) if (land[i]) { distLand[i] = 0; q.push(i); }
      for (let k = 0; k < q.length; k++) {
        const c = q[k], cx = c % W, cy = (c / W) | 0;
        for (const [dx, dy] of D4) {
          const x = cx + dx, y = cy + dy;
          if (!inb(x, y)) continue;
          const j = idx(x, y);
          if (distLand[j] > distLand[c] + 1) { distLand[j] = distLand[c] + 1; q.push(j); }
        }
      }
      q = [];
      for (let i = 0; i < N; i++) if (!land[i]) { distWater[i] = 0; q.push(i); }
      for (let k = 0; k < q.length; k++) {
        const c = q[k], cx = c % W, cy = (c / W) | 0;
        for (const [dx, dy] of D4) {
          const x = cx + dx, y = cy + dy;
          if (!inb(x, y)) continue;
          const j = idx(x, y);
          if (distWater[j] > distWater[c] + 1) { distWater[j] = distWater[c] + 1; q.push(j); }
        }
      }
    }

    // --- типы клеток
    const landE = [], landM = [];
    for (let i = 0; i < N; i++) if (land[i]) { landE.push(elev[i]); landM.push(moist[i]); }
    const mountThr = percentile(landE, type.mountains ? 0.82 : 0.93), hillThr = percentile(landE, type.mountains ? 0.6 : 0.8), forestThr = percentile(landM, 0.62);
    const tiles = new Uint8Array(N);
    for (let i = 0; i < N; i++) {
      if (!land[i]) { tiles[i] = distLand[i] <= 2 ? T.SHALLOW : T.DEEP; continue; }
      const e = elev[i];
      if (e >= mountThr && distWater[i] > 2) tiles[i] = T.MOUNTAIN;
      else if (e >= hillThr && distWater[i] > 1) tiles[i] = T.HILL;
      else if (distWater[i] === 1) tiles[i] = T.SAND;
      else if (moist[i] >= forestThr) tiles[i] = T.FOREST;
      else tiles[i] = T.GRASS;
    }
    let landCount = 0;
    for (let i = 0; i < N; i++) if (land[i]) landCount++;

    // --- области: посев точек + многоисточниковая Дейкстра.
    // Области покрывают сушу и прибрежную полосу (до 3 клеток от берега); открытое море — ничьё.
    const inZone = (i) => land[i] || distLand[i] <= 3;
    const R = G.clamp(Math.round(landCount / 20), 30, 100);
    let minD = Math.sqrt(landCount / R) * 0.95;
    let seeds = [];
    const landTiles = [];
    for (let i = 0; i < N; i++) if (land[i]) landTiles.push(i);
    for (let attempt = 0; attempt < 8 && seeds.length < R; attempt++) {
      seeds = [];
      for (let t = 0; t < 6000 && seeds.length < R; t++) {
        const c = landTiles[Math.floor(rnd() * landTiles.length)];
        const cx = c % W, cy = (c / W) | 0;
        let ok = true;
        for (const s of seeds) {
          const dx = (s % W) - cx, dy = ((s / W) | 0) - cy;
          if (dx * dx + dy * dy < minD * minD) { ok = false; break; }
        }
        if (ok) seeds.push(c);
      }
      minD *= 0.9;
    }

    const RM = 128; // упаковка (клетка, область) в одно число для кучи
    const region = new Int16Array(N).fill(-1);
    const dist = new Float32Array(N).fill(Infinity);
    const heap = new G.Heap();
    seeds.forEach((s, r) => { dist[s] = 0; heap.push(0, s * RM + r); });
    while (heap.size) {
      const val = heap.pop(), d = heap.lastKey;
      const c = Math.floor(val / RM), r = val % RM;
      if (region[c] >= 0) continue;
      region[c] = r;
      const cx = c % W, cy = (c / W) | 0;
      for (const [dx, dy] of D4) {
        const x = cx + dx, y = cy + dy;
        if (!inb(x, y)) continue;
        const j = idx(x, y);
        if (region[j] >= 0 || !inZone(j)) continue;
        const step = land[j] ? 1 + G.noise2(x / 2.5, y / 2.5, sR) * 1.4 : 2.2;
        const nd = d + step;
        if (nd < dist[j]) { dist[j] = nd; heap.push(nd, j * RM + r); }
      }
    }

    const regions = seeds.map((s, r) => ({
      id: r, seed: s, tiles: [], land: 0, water: 0, neighbors: new Set(),
      cx: 0, cy: 0, counts: [0, 0, 0, 0, 0, 0, 0], name: '',
    }));
    for (let i = 0; i < N; i++) {
      if (region[i] < 0) continue;
      const r = regions[region[i]];
      r.tiles.push(i);
      r.counts[tiles[i]]++;
      if (land[i]) { r.land++; r.cx += i % W; r.cy += (i / W) | 0; } else r.water++;
      const x = i % W, y = (i / W) | 0;
      if (x + 1 < W && region[i + 1] >= 0 && region[i + 1] !== region[i]) { r.neighbors.add(region[i + 1]); regions[region[i + 1]].neighbors.add(r.id); }
      if (y + 1 < H && region[i + W] >= 0 && region[i + W] !== region[i]) { r.neighbors.add(region[i + W]); regions[region[i + W]].neighbors.add(r.id); }
    }
    for (const r of regions) {
      r.cx = r.land ? r.cx / r.land : r.seed % W;
      r.cy = r.land ? r.cy / r.land : (r.seed / W) | 0;
      // метка области — ближайшая к центру масс клетка суши этой области
      let bi = r.seed, bd = Infinity;
      for (const i of r.tiles) {
        if (!land[i]) continue;
        const dx = (i % W) - r.cx, dy = ((i / W) | 0) - r.cy;
        const dd = dx * dx + dy * dy;
        if (dd < bd) { bd = dd; bi = i; }
      }
      r.labelX = bi % W; r.labelY = (bi / W) | 0;
    }

    // --- имена областей
    const usedNames = new Set();
    for (const r of regions) {
      const c = r.counts;
      let kind = 'grass';
      if (c[T.MOUNTAIN] >= 3) kind = 'mountain';
      else if (c[T.FOREST] > r.land * 0.4) kind = 'forest';
      else if (c[T.HILL] > r.land * 0.35) kind = 'hill';
      else if (c[T.SAND] > r.land * 0.35 || r.water > r.land) kind = 'coast';
      const nouns = G.REGION_NOUNS[kind];
      // уникальность проверяется по русскому имени при любом языке:
      // так ГСЧ расходуется одинаково и остров из сохранения не меняется
      let name = '', ni = 0, ai = 0;
      for (let t = 0; t < 40; t++) {
        ni = Math.floor(rnd() * nouns.length); ai = Math.floor(rnd() * G.REGION_ADJ.length);
        const [noun, g] = nouns[ni];
        name = G.REGION_ADJ[ai][{ m: 0, f: 1, n: 2, p: 3 }[g]] + ' ' + noun.toLowerCase();
        if (!usedNames.has(name)) break;
      }
      usedNames.add(name);
      if (G.lang === 'en' && G.REGION_NOUNS_EN) name = G.REGION_ADJ_EN[ai] + ' ' + G.REGION_NOUNS_EN[kind][ni];
      r.name = name;
      r.kind = kind;
    }

    // --- стартовая область (ближе к центру острова) и ратуша
    const cxm = W / 2, cym = H / 2;
    let startRegion = 0, sd = Infinity;
    for (const r of regions) {
      if (r.land < 14) continue;
      const dx = r.cx - cxm, dy = r.cy - cym;
      const d = dx * dx + dy * dy - r.land * 0.3;
      if (d < sd) { sd = d; startRegion = r.id; }
    }
    // главное здание занимает квадрат 2×2: ищем блок суши в стартовой области
    let hall = -1, hb = -Infinity;
    const scoreBlock = (i, strict) => {
      const x = i % W, y = (i / W) | 0;
      if (x + 1 >= W || y + 1 >= H) return -Infinity;
      const block = [i, i + 1, i + W, i + W + 1];
      if (!block.every((j) => land[j])) return -Infinity;
      const inStart = block.filter((j) => region[j] === startRegion).length;
      if (strict && inStart < 4) return -Infinity;
      let score = inStart * 10;
      for (let dy = -2; dy <= 3; dy++) for (let dx = -2; dx <= 3; dx++) {
        if (!inb(x + dx, y + dy)) continue;
        const j = idx(x + dx, y + dy);
        if (land[j] && region[j] === startRegion) score += 1;
      }
      const r = regions[startRegion];
      score -= Math.hypot(x + 0.5 - r.cx, y + 0.5 - r.cy) * 0.8;
      return score;
    };
    for (const strict of [true, false]) {
      for (const i of strict ? regions[startRegion].tiles : landTiles) {
        const sc = scoreBlock(i, strict);
        if (sc > hb) { hb = sc; hall = i; }
      }
      if (hall >= 0) break;
    }
    const hallTiles = [hall, hall + 1, hall + W, hall + W + 1];

    // --- ресурсные точки: редкие, разнесённые друг от друга
    const nodeAt = new Int16Array(N).fill(-1);
    const nodes = [];
    const hx = hall % W, hy = (hall / W) | 0;
    const cheb = (i, x, y) => Math.max(Math.abs((i % W) - x), Math.abs(((i / W) | 0) - y));
    // расстояние до квадрата главного здания (соседняя клетка — 1)
    const chebH = (i) => {
      const x = i % W, y = (i / W) | 0;
      const dx = x < hx ? hx - x : x > hx + 1 ? x - hx - 1 : 0;
      const dy = y < hy ? hy - y : y > hy + 1 ? y - hy - 1 : 0;
      return Math.max(dx, dy);
    };
    function addNode(i, type) {
      if (nodeAt[i] >= 0 || hallTiles.includes(i)) return false;
      nodeAt[i] = nodes.length;
      nodes.push({ i, x: i % W, y: (i / W) | 0, type, region: region[i] });
      return true;
    }
    function farFromNodes(i, d) {
      for (const n of nodes) if (cheb(i, n.x, n.y) <= d) return false;
      return true;
    }
    const adjacentTo = (i, t) => {
      const x = i % W, y = (i / W) | 0;
      for (const [dx, dy] of D4) if (inb(x + dx, y + dy) && tiles[idx(x + dx, y + dy)] === t) return true;
      return false;
    };
    const adjacentLand = (i) => {
      const x = i % W, y = (i / W) | 0;
      for (const [dx, dy] of D4) if (inb(x + dx, y + dy) && land[idx(x + dx, y + dy)]) return true;
      return false;
    };
    function shuffle(a) {
      for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
      return a;
    }
    function place(cands, type, n, spacing) {
      let placed = 0;
      for (const i of shuffle(cands.slice())) {
        if (placed >= n) break;
        if (hallTiles.includes(i) || region[i] < 0 || !farFromNodes(i, spacing)) continue;
        if (addNode(i, type)) placed++;
      }
      return placed;
    }
    // сначала по 1 роще, ягоднику и глыбе рядом с ратушей (2–4 клетки)
    const startC = (rad, minD) => regions[startRegion].tiles.filter((i) => land[i] && chebH(i) >= minD && chebH(i) <= rad);
    for (const type of ['tree', 'berry', 'stone']) {
      let ok = false;
      for (const rad of [3, 4, 6]) if ((ok = place(startC(rad, 2), type, 1, 1))) break;
      if (!ok) for (const rad of [4, 6, 9]) if ((ok = place(startC(rad, 2), type, 1, 0))) break;
      // тесная стартовая область — можно и вплотную к главному зданию
      if (!ok) for (const rad of [3, 6, 9]) if (place(startC(rad, 1), type, 1, 0)) break;
    }

    // остальное — по всему острову, вдали от старта
    const away = (i) => chebH(i) > 5;
    const allOf = (pred) => { const a = []; for (let i = 0; i < N; i++) if (region[i] >= 0 && away(i) && pred(i)) a.push(i); return a; };
    // число точек растёт с размером суши; ископаемых у каждого острова своя доля
    const mineral = type.mineral * (0.75 + rnd() * 0.5);
    const want = {
      gold: Math.max(2, Math.round((landCount / 330) * mineral)),
      tree: Math.max(5, Math.round(landCount / 150)),
      stone: Math.max(3, Math.round((landCount / 220) * mineral)),
      berry: Math.max(4, Math.round(landCount / 220)),
      fish: Math.max(3, Math.round(landCount / 300)),
    };
    const prefer = {
      gold: [(i) => tiles[i] === T.HILL && adjacentTo(i, T.MOUNTAIN), (i) => tiles[i] === T.MOUNTAIN || tiles[i] === T.HILL, (i) => land[i]],
      tree: [(i) => tiles[i] === T.FOREST, (i) => land[i]],
      stone: [(i) => tiles[i] === T.HILL, (i) => tiles[i] === T.SAND || tiles[i] === T.MOUNTAIN, (i) => land[i]],
      berry: [(i) => tiles[i] === T.GRASS, (i) => land[i]],
      fish: [(i) => tiles[i] === T.SHALLOW && adjacentLand(i)],
    };
    for (const type of ['gold', 'tree', 'stone', 'berry', 'fish']) {
      let left = want[type];
      for (const spacing of [5, 3, 1]) {
        for (const pred of prefer[type]) {
          if (left <= 0) break;
          left -= place(allOf(pred), type, left, spacing);
        }
      }
    }

    // катакомбы: входы в скалах, далеко от старта; чем больше остров, тем их больше
    // (последними — индексы прочих точек не меняются)
    {
      let left = Math.max(2, Math.round((landCount / 280) * type.caves * (0.8 + rnd() * 0.4)));
      const far = (i) => chebH(i) > 7;
      for (const spacing of [5, 3, 1]) {
        for (const pred of [(i) => tiles[i] === T.MOUNTAIN || tiles[i] === T.HILL, (i) => land[i]]) {
          if (left <= 0) break;
          left -= place(allOf((i) => far(i) && pred(i)), 'cave', left, spacing);
        }
      }
    }

    // глубина 2–10 ярусов; в некоторых катакомбах спит чудовище
    for (const n of nodes) {
      if (n.type !== 'cave') continue;
      n.maxDepth = 2 + Math.floor(rnd() * 9);
      n.monster = rnd() < G.BAL.caveMonster;
    }

    // место для работника у рыбного места — соседняя клетка суши
    for (const n of nodes) {
      if (n.type !== 'fish') continue;
      for (const [dx, dy] of D4) {
        const x = n.x + dx, y = n.y + dy;
        if (inb(x, y) && land[idx(x, y)]) { n.standX = x; n.standY = y; break; }
      }
    }

    // шаги от стартовой области и плотность тумана области (0.75 — редкий … 1.45 — очень густой)
    for (const r of regions) r.hops = -1;
    regions[startRegion].hops = 0;
    {
      const q = [startRegion];
      for (let k = 0; k < q.length; k++) {
        for (const n of regions[q[k]].neighbors) if (regions[n].hops < 0) { regions[n].hops = regions[q[k]].hops + 1; q.push(n); }
      }
    }
    for (const r of regions) r.dens = 0.75 + G.hash(r.seed, 7, seed) * 0.7;

    const regionNodes = regions.map(() => []);
    for (let k = 0; k < nodes.length; k++) regionNodes[nodes[k].region].push(k);

    return {
      seed, W, H, type, mineral, landCount, tiles, land, elev, region, regions, nodes, nodeAt, regionNodes,
      hall, hallTiles, hallX: hall % W, hallY: (hall / W) | 0, startRegion, distLand,
    };
  };
})();
