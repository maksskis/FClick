// Генерация острова: рельеф, области (регионы), ресурсные точки, место ратуши
(function () {
  const G = (window.G = window.G || {});
  const T = G.T;

  const D4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];

  function percentile(arr, p) {
    const a = Array.from(arr).sort((x, y) => x - y);
    return a[Math.min(a.length - 1, Math.floor(a.length * p))];
  }

  G.generateWorld = function (seed) {
    const W = G.MAP_W, H = G.MAP_H, N = W * H;
    const rnd = G.mulberry32(seed);
    const sE = Math.floor(rnd() * 1e9), sM = Math.floor(rnd() * 1e9), sR = Math.floor(rnd() * 1e9);
    const idx = (x, y) => y * W + x;
    const inb = (x, y) => x >= 0 && y >= 0 && x < W && y < H;

    // --- рельеф
    const elev = new Float32Array(N), moist = new Float32Array(N);
    const ox = rnd() * 0.3 - 0.15, oy = rnd() * 0.3 - 0.15;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const nx = (x + 0.5) / W * 2 - 1 + ox, ny = (y + 0.5) / H * 2 - 1 + oy;
        const d = Math.sqrt(nx * nx + ny * ny);
        const n = G.fbm(x / 13, y / 13, sE, 4);
        const edge = Math.max(Math.abs((x + 0.5) / W * 2 - 1), Math.abs((y + 0.5) / H * 2 - 1));
        let e = n * 0.85 + 0.3 - d * d * 0.75;
        if (edge > 0.86) e -= (edge - 0.86) * 4; // никакой суши у края карты
        elev[idx(x, y)] = e;
        moist[idx(x, y)] = G.fbm(x / 8 + 50, y / 8 + 50, sM, 3);
      }
    }

    const landThr = percentile(elev, 0.56);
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
    const mountThr = percentile(landE, 0.93), hillThr = percentile(landE, 0.8), forestThr = percentile(landM, 0.62);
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

    // --- области: посев точек + многоисточниковая Дейкстра
    const R = G.clamp(Math.round(landCount / 55), 12, 30);
    let minD = Math.sqrt(landCount / R) * 0.95;
    let seeds = [];
    const landTiles = [];
    for (let i = 0; i < N; i++) if (land[i] && tiles[i] !== T.MOUNTAIN) landTiles.push(i);
    for (let attempt = 0; attempt < 6 && seeds.length < R; attempt++) {
      seeds = [];
      for (let t = 0; t < 4000 && seeds.length < R; t++) {
        const c = landTiles[Math.floor(rnd() * landTiles.length)];
        const cx = c % W, cy = (c / W) | 0;
        let ok = true;
        for (const s of seeds) {
          const dx = (s % W) - cx, dy = ((s / W) | 0) - cy;
          if (dx * dx + dy * dy < minD * minD) { ok = false; break; }
        }
        if (ok) seeds.push(c);
      }
      minD *= 0.88;
    }

    const region = new Int16Array(N).fill(-1);
    const dist = new Float32Array(N).fill(Infinity);
    const heap = new G.Heap();
    seeds.forEach((s, r) => { dist[s] = 0; heap.push(0, s * 64 + r); });
    while (heap.size) {
      const val = heap.pop(), d = heap.lastKey;
      const c = Math.floor(val / 64), r = val % 64;
      if (region[c] >= 0) continue;
      region[c] = r;
      const cx = c % W, cy = (c / W) | 0;
      for (const [dx, dy] of D4) {
        const x = cx + dx, y = cy + dy;
        if (!inb(x, y)) continue;
        const j = idx(x, y);
        if (region[j] >= 0) continue;
        const step = land[j] ? 1 + G.noise2(x / 3, y / 3, sR) * 1.6 : 2.6;
        const nd = d + step;
        if (nd < dist[j]) { dist[j] = nd; heap.push(nd, j * 64 + r); }
      }
    }

    const regions = seeds.map((s, r) => ({
      id: r, seed: s, tiles: [], land: 0, water: 0, neighbors: new Set(),
      cx: 0, cy: 0, counts: [0, 0, 0, 0, 0, 0, 0], name: '',
    }));
    for (let i = 0; i < N; i++) {
      const r = regions[region[i]];
      r.tiles.push(i);
      r.counts[tiles[i]]++;
      if (land[i]) { r.land++; r.cx += i % W; r.cy += (i / W) | 0; } else r.water++;
      const x = i % W, y = (i / W) | 0;
      if (x + 1 < W && region[i + 1] !== region[i]) { r.neighbors.add(region[i + 1]); regions[region[i + 1]].neighbors.add(r.id); }
      if (y + 1 < H && region[i + W] !== region[i]) { r.neighbors.add(region[i + W]); regions[region[i + W]].neighbors.add(r.id); }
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
      if (c[T.MOUNTAIN] >= 4) kind = 'mountain';
      else if (c[T.FOREST] > r.land * 0.35) kind = 'forest';
      else if (c[T.HILL] > r.land * 0.3) kind = 'hill';
      else if (c[T.SAND] > r.land * 0.3 || r.water > r.land * 1.5) kind = 'coast';
      const nouns = G.REGION_NOUNS[kind];
      let name = '';
      for (let t = 0; t < 30; t++) {
        const [noun, g] = nouns[Math.floor(rnd() * nouns.length)];
        const adj = G.REGION_ADJ[Math.floor(rnd() * G.REGION_ADJ.length)];
        const a = adj[{ m: 0, f: 1, n: 2, p: 3 }[g]];
        name = a + ' ' + noun.toLowerCase();
        if (!usedNames.has(name)) break;
      }
      usedNames.add(name);
      r.name = name;
      r.kind = kind;
    }

    // --- стартовая область и ратуша
    const cxm = W / 2, cym = H / 2;
    let startRegion = 0, sd = Infinity;
    for (let pass = 0; pass < 2 && sd === Infinity; pass++) {
      for (const r of regions) {
        const open = r.counts[T.GRASS] + r.counts[T.SAND];
        if (pass === 0 && (open < 18 || r.counts[T.MOUNTAIN] > 2)) continue;
        if (pass === 1 && open < 8) continue;
        const dx = r.cx - cxm, dy = r.cy - cym;
        const d = dx * dx + dy * dy - open * 0.5;
        if (d < sd) { sd = d; startRegion = r.id; }
      }
    }
    const buildableAt = (i) => G.TERRAIN[tiles[i]].build;
    let hall = -1, hb = -Infinity;
    {
      const r = regions[startRegion];
      for (const i of r.tiles) {
        if (tiles[i] !== T.GRASS && tiles[i] !== T.SAND) continue;
        const x = i % W, y = (i / W) | 0;
        let score = 0;
        for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
          if (!inb(x + dx, y + dy)) continue;
          const j = idx(x + dx, y + dy);
          if (buildableAt(j) && region[j] === startRegion) score += 1;
        }
        const ddx = x - r.cx, ddy = y - r.cy;
        score -= Math.sqrt(ddx * ddx + ddy * ddy) * 0.6;
        if (score > hb) { hb = score; hall = i; }
      }
    }

    // --- ресурсные точки
    const nodeAt = new Int16Array(N).fill(-1);
    const nodes = [];
    const hx = hall % W, hy = (hall / W) | 0;
    const nearHall = (i, rad) => Math.max(Math.abs((i % W) - hx), Math.abs(((i / W) | 0) - hy)) <= rad;
    function addNode(i, type) {
      if (nodeAt[i] >= 0 || i === hall) return false;
      nodeAt[i] = nodes.length;
      nodes.push({ i, x: i % W, y: (i / W) | 0, type, region: region[i] });
      return true;
    }
    function farFromNodes(i, d) {
      const x = i % W, y = (i / W) | 0;
      for (let dy = -d; dy <= d; dy++) for (let dx = -d; dx <= d; dx++) {
        if (!inb(x + dx, y + dy)) continue;
        if (nodeAt[idx(x + dx, y + dy)] >= 0) return false;
      }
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
      for (const i of shuffle(cands)) {
        if (placed >= n) break;
        if (i === hall || nearHall(i, 0)) continue;
        if (!farFromNodes(i, spacing)) continue;
        if (addNode(i, type)) placed++;
      }
      return placed;
    }

    for (const r of regions) {
      const forest = [], hill = [], goldC = [], grass = [], fish = [];
      for (const i of r.tiles) {
        const t = tiles[i];
        if (t === T.FOREST) forest.push(i);
        else if (t === T.HILL) { hill.push(i); if (adjacentTo(i, T.MOUNTAIN)) goldC.push(i); }
        else if (t === T.GRASS) grass.push(i);
        else if (t === T.SHALLOW && adjacentLand(i)) fish.push(i);
      }
      place(forest, 'tree', Math.min(4, Math.round(forest.length / 9 + rnd() * 0.6)), 1);
      place(goldC, 'gold', Math.min(2, Math.round(goldC.length / 10 + rnd() * 0.7)), 1);
      place(hill, 'stone', Math.min(3, Math.round(hill.length / 9 + rnd() * 0.6)), 1);
      place(grass, 'berry', Math.min(3, Math.round(grass.length / 26 + rnd() * 0.5)), 1);
      if (fish.length > 4) place(fish, 'fish', rnd() < 0.55 ? 1 : 0, 3);
    }

    // гарантии по всему острову
    const countType = (t) => nodes.filter((n) => n.type === t).length;
    const allOf = (pred) => { const a = []; for (let i = 0; i < N; i++) if (pred(i)) a.push(i); return a; };
    if (countType('gold') < 3) place(allOf((i) => tiles[i] === T.HILL && region[i] !== startRegion), 'gold', 3 - countType('gold'), 1);
    if (countType('gold') < 3) place(allOf((i) => tiles[i] === T.GRASS && region[i] !== startRegion), 'gold', 3 - countType('gold'), 1);
    if (countType('tree') < 8) place(allOf((i) => tiles[i] === T.FOREST), 'tree', 8 - countType('tree'), 1);
    if (countType('stone') < 6) place(allOf((i) => tiles[i] === T.HILL || tiles[i] === T.SAND), 'stone', 6 - countType('stone'), 1);
    if (countType('fish') < 3) place(allOf((i) => tiles[i] === T.SHALLOW && adjacentLand(i)), 'fish', 3 - countType('fish'), 3);

    // гарантии в стартовой области: роща, глыба, ягодник рядом с ратушей
    const startTiles = regions[startRegion].tiles;
    // клетки стартовой области в радиусе 2..rad от ратуши (не вплотную, чтобы было где строить)
    const startNear = (rad) => startTiles.filter((i) => nearHall(i, rad) && !nearHall(i, 1) && nodeAt[i] < 0);
    const hasStart = (t) => nodes.some((n) => n.type === t && n.region === startRegion && nearHall(n.i, 6));
    const ensureStart = (type, terr, convertTo) => {
      if (hasStart(type)) return;
      for (const rad of [3, 4, 5, 6]) {
        let c = startNear(rad).filter((i) => terr.includes(tiles[i]));
        if (place(c, type, 1, 1) || place(c, type, 1, 0)) return;
      }
      // в крайнем случае превратить любую клетку суши рядом
      for (const rad of [3, 4, 6]) {
        const c = startNear(rad).filter((i) => land[i] && tiles[i] !== T.MOUNTAIN);
        if (c.length) {
          const i = c[Math.floor(rnd() * c.length)];
          if (convertTo !== undefined) tiles[i] = convertTo;
          if (addNode(i, type)) return;
        }
      }
    };
    ensureStart('tree', [T.FOREST], T.FOREST);
    ensureStart('berry', [T.GRASS, T.SAND], T.GRASS);
    ensureStart('stone', [T.HILL, T.GRASS, T.SAND]);

    // место для работника у рыбного места — соседняя клетка суши
    for (const n of nodes) {
      if (n.type !== 'fish') continue;
      for (const [dx, dy] of D4) {
        const x = n.x + dx, y = n.y + dy;
        if (inb(x, y) && land[idx(x, y)]) { n.standX = x; n.standY = y; break; }
      }
    }

    const regionNodes = regions.map(() => []);
    for (let k = 0; k < nodes.length; k++) regionNodes[nodes[k].region].push(k);

    return {
      seed, W, H, tiles, land, elev, region, regions, nodes, nodeAt, regionNodes,
      hall, hallX: hall % W, hallY: (hall / W) | 0, startRegion, distLand,
    };
  };
})();
