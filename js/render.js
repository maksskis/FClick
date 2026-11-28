// Отрисовка мира: местность, туман, здания, жители, эффекты
(function () {
  const G = (window.G = window.G || {});
  const T = G.T, TS = 16;

  const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  // Суша минимальная и бесцветная, вода синяя — это граница острова; цвет ещё только у ресурсов
  const C = {
    land: hex('#272725'), land2: hex('#2a2a28'), dot: hex('#353532'), coast: hex('#55534e'),
    flower: hex('#9a9893'), flower2: hex('#45443f'),
    deep: hex('#0a1020'), deep2: hex('#0f1830'), deep3: hex('#080d1a'),
    sh: hex('#11213b'), sh2: hex('#162a4a'), sh3: hex('#1d3659'), foam: hex('#5d7a99'),
    road: hex('#4a4945'), road2: hex('#3a3936'), road3: hex('#5a5955'),
    // горы: светлый склон, тёмный склон, снег
    rock: hex('#3b3a37'), rockL: hex('#58564f'), rockD: hex('#2a2927'), snow: hex('#d6d4ce'), snow2: hex('#a9a7a1'),
    cliff: hex('#1f1e1c'), rim: hex('#141412'), rockTop: hex('#6e6c67'),
  };
  // туман: обычный и «изучаемый» (соседний)
  const FOG = [hex('#030303'), hex('#060606'), hex('#0a0a0a')];
  const FOGX = [hex('#0d0d0d'), hex('#111111'), hex('#171717')];
  // плотность тумана видна по цвету: редкий — светлый и прозрачный, густой — тёмный и плотный
  const FOGX_THIN = [hex('#181818'), hex('#202020'), hex('#2a2a2a')];
  const FOGX_THICK = [hex('#050505'), hex('#070707'), hex('#0a0a0a')];
  const FOG_THIN = [hex('#060606'), hex('#0a0a0a'), hex('#0f0f0f')];
  const FOG_THICK = [hex('#020202'), hex('#040404'), hex('#060606')];
  const lerpPal = (a, b, t) => a.map((c, i) => c.map((v, j) => Math.round(v + (b[i][j] - v) * t)));
  const FOG_BORDER = hex('#3d3d3b');
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);

  const R = (G.R = {
    canvas: null, ctx: null, dpr: 1,
    cam: { x: 0, y: 0, zoom: 3 },
    staticC: null, worldC: null, fogC: null,
    hover: null, // {x, y}
    tool: 'hand',
    roadStart: -1, // клетка начала дороги
    roadPreview: null, // {route, pave} до клетки под курсором
    roadPending: null, // путь, ожидающий подтверждения
    label: null, // подпись у курсора: {x, y, parts:[{icon,text,bad}]}
    floats: [], sparks: [], mists: [], smokes: [], revealAnims: [],
    time: 0,

    init(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.resize();
    },

    resize() {
      const c = this.canvas;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      const r = c.getBoundingClientRect();
      c.width = Math.max(1, Math.round(r.width * this.dpr));
      c.height = Math.max(1, Math.round(r.height * this.dpr));
      this.cssW = r.width; this.cssH = r.height;
      this.clampCam();
    },

    // ---------- построение слоёв
    setWorld() {
      const w = G.Game.w;
      this.staticC = G.makeCanvas(w.W * TS, w.H * TS);
      this.worldC = G.makeCanvas(w.W * TS, w.H * TS);
      this.fogC = G.makeCanvas(w.W * TS, w.H * TS);
      this.buildStatic();
      this.redrawAll();
      this.buildCloud();
      this.buildFog();
      this.floats = []; this.sparks = []; this.smokes = []; this.revealAnims = [];
      this.mists = [];
      for (let k = 0; k < 70; k++) this.mists.push(this.newMist(true));
    },

    buildStatic() {
      if (!this.staticC) return;
      const w = G.Game.w, W = w.W, H = w.H, seed = w.seed;
      const ctx = this.staticC.getContext('2d');
      const img = ctx.createImageData(W * TS, H * TS);
      const d = img.data, PW = W * TS;
      const isLand = (x, y) => x >= 0 && y >= 0 && x < W && y < H && w.land[y * W + x];
      // горы — сплошной массив: глубина клетки внутри гряды (для снега) и края (для обводки и обрыва)
      const isM = (x, y) => x >= 0 && y >= 0 && x < W && y < H && !!(w.mount && w.mount[y * W + x]);
      const depth = new Int16Array(W * H);
      if (w.mount) {
        const q = [];
        for (let i = 0; i < W * H; i++) {
          if (!w.mount[i]) continue;
          const x = i % W, y = (i / W) | 0;
          if (!isM(x - 1, y) || !isM(x + 1, y) || !isM(x, y - 1) || !isM(x, y + 1)) { depth[i] = 1; q.push(i); }
        }
        for (let k = 0; k < q.length; k++) {
          const c = q[k], x = c % W, y = (c / W) | 0;
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const j = (y + dy) * W + x + dx;
            if (isM(x + dx, y + dy) && !depth[j]) { depth[j] = depth[c] + 1; q.push(j); }
          }
        }
      }
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          const land = w.land[y * W + x];
          const mnt = w.mount && w.mount[y * W + x];
          const ml = isM(x - 1, y), mr = isM(x + 1, y), mu = isM(x, y - 1), md = isM(x, y + 1);
          const dep = depth[y * W + x];
          // цветочек: редкая бесцветная точка с лепестками
          const fl = land && G.hash(x, y, seed + 17) < 0.07;
          const fx = 3 + Math.floor(G.hash(x, y, seed + 18) * 10), fy = 3 + Math.floor(G.hash(x, y, seed + 19) * 10);
          const nl = isLand(x - 1, y), nr = isLand(x + 1, y), nu = isLand(x, y - 1), nd = isLand(x, y + 1);
          for (let py = 0; py < TS; py++) {
            for (let px = 0; px < TS; px++) {
              const gx = x * TS + px, gy = y * TS + py;
              const n = G.hash(gx, gy, seed);
              let c;
              if (land && mnt) {
                // основание гряды: тёмный камень одним массивом, обводка по бокам и обрыв снизу.
                // Поверх рисуются острые пики (ниже), сверху их силуэт выступает над краем
                const f = G.noise2(gx / 4, gy / 4, seed + 71);
                c = f > 0.55 ? C.rock : C.rockD;
                if (!md && py > 12) c = py === 15 ? C.rim : C.cliff;
                if ((!ml && px === 0) || (!mr && px === 15)) c = C.rim;
              } else if (land) {
                c = G.noise2(gx / 9, gy / 9, seed + 11) > 0.6 ? C.land2 : C.land;
                if (n > 0.992) c = C.dot;
                if (fl) {
                  const dx = Math.abs(px - fx), dy = Math.abs(py - fy);
                  if (dx === 0 && dy === 0) c = C.flower;
                  else if (dx + dy === 1) c = C.flower2;
                }
                // тонкая береговая линия
                if ((!nl && px === 0) || (!nr && px === 15) || (!nu && py === 0) || (!nd && py === 15)) c = C.coast;
              } else if (w.tiles[y * W + x] === G.T.DEEP) {
                c = C.deep;
                const wave = (gx + ((gy / 4) | 0) * 7) % 29 < 3 && gy % 4 === 0 && G.hash(gx >> 4, gy >> 2, seed + 3) < 0.35;
                if (wave) c = C.deep2; else if (n < 0.02) c = C.deep3;
              } else {
                c = C.sh;
                const wave = (gx + ((gy / 3) | 0) * 5) % 19 < 3 && gy % 3 === 0 && G.hash(gx >> 3, gy >> 2, seed + 5) < 0.45;
                if (wave) c = C.sh2;
                // пена у берега
                let e = 99;
                if (nl) e = Math.min(e, px); if (nr) e = Math.min(e, 15 - px);
                if (nu) e = Math.min(e, py); if (nd) e = Math.min(e, 15 - py);
                if (e === 0) c = (px + py) % 2 === 0 ? C.foam : C.sh3;
                else if (e === 1) c = n < 0.5 ? C.sh3 : C.sh2;
                else if (e === 2 && n < 0.3) c = C.sh2;
              }
              const o = (gy * PW + gx) * 4;
              d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255;
            }
          }
        }
      }
      if (w.mount) this.drawPeaks(d, PW, W, H, seed, depth, isM);
      ctx.putImageData(img, 0, 0);
      // ресурсные точки и находки — единственное цветное на карте
      for (let k = 0; k < w.nodes.length; k++) {
        const spr = this.nodeSprite(k);
        if (spr) ctx.drawImage(G.SPR[spr], w.nodes[k].x * TS, w.nodes[k].y * TS);
      }
    },
    // острые пики поверх основания гряды: 1–2 на клетку, в глубине выше, дальние рисуются первыми.
    // Пиксель рисуется только над горой (и чуть выше её верхнего края) — на соседнюю землю пики не лезут
    drawPeaks(d, PW, W, H, seed, depth, isM) {
      const peaks = [];
      for (let i = 0; i < W * H; i++) {
        if (!isM(i % W, (i / W) | 0)) continue;
        const x = i % W, y = (i / W) | 0, dep = depth[i];
        const n = G.hash(x, y, seed + 81) < 0.4 ? 2 : 1;
        for (let k = 0; k < n; k++) {
          const hx = G.hash(x * 3 + k, y, seed + 82), hy = G.hash(x, y * 3 + k, seed + 83), hh = G.hash(x + k * 7, y, seed + 84);
          const cx = x * TS + 2 + Math.round(hx * 12), by = y * TS + 11 + Math.round(hy * 4);
          // у края гряды пик ниже и уже — целиком помещается на горе, без обрезанных боков
          let l = x, r = x;
          while (isM(l - 1, y)) l--;
          while (isM(r + 1, y)) r++;
          const room = Math.min(cx - l * TS, (r + 1) * TS - 1 - cx);
          const h = Math.min(Math.round(8 + Math.min(dep, 4) * 4 + hh * 7), Math.floor(room / 0.6));
          if (h >= 4) peaks.push({ cx, by, h });
        }
      }
      peaks.sort((a, b) => a.by - b.by || a.cx - b.cx);
      const put = (px, py, c) => {
        if (px < 0 || py < 0 || px >= PW || py >= H * TS) return;
        const tx = (px / TS) | 0, ty = (py / TS) | 0;
        // над горой — можно; на клетке выше горы — только нижние 7 пикселей (силуэт гребня)
        if (!isM(tx, ty) && !(isM(tx, ty + 1) && py % TS >= 9)) return;
        const o = (py * PW + px) * 4;
        d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2];
      };
      for (const p of peaks) {
        const snowRows = Math.max(2, Math.round(p.h * 0.3));
        for (let r = 0; r <= p.h; r++) {
          const y = p.by - p.h + r, half = Math.round(r * 0.6);
          // рваный край снега
          const snowEdge = snowRows + (G.hash(p.cx, r, seed + 85) < 0.5 ? 0 : 1);
          for (let xx = -half; xx <= half; xx++) {
            let c;
            if (Math.abs(xx) === half) c = C.rim;
            else if (r < snowEdge) c = xx < 0 ? C.snow : C.snow2;
            else if (xx === 0) c = C.rock;
            else c = xx < 0 ? C.rockL : C.rockD;
            put(p.cx + xx, y, c);
          }
        }
      }
    },
    nodeSprite(k) {
      const g = G.Game, n = g.w.nodes[k];
      if (g.caveGone(k)) return 'node_ruins';
      if (g.findUsed && g.findUsed(k)) return n.type === 'chest' ? 'node_chest_open' : n.type === 'camp' ? 'node_camp_done' : null;
      return 'node_' + n.type;
    },

    // катакомбы обрушились: перерисовать слой и поднять пыль
    collapseFx(k) {
      if (!this.staticC) return;
      const n = G.Game.w.nodes[k];
      this.buildStatic();
      this.redrawAll();
      for (let j = 0; j < 30; j++) {
        this.sparks.push({ x: n.x * TS + Math.random() * TS, y: n.y * TS + 4 + Math.random() * 12, t: 0, life: 0.6 + Math.random() * 0.8, vy: -3 - Math.random() * 10, c: '#8d98a6' });
      }
    },

    redrawAll() {
      if (!this.worldC) return;
      const ctx = this.worldC.getContext('2d');
      ctx.clearRect(0, 0, this.worldC.width, this.worldC.height);
      ctx.drawImage(this.staticC, 0, 0);
      const g = G.Game;
      for (let i = 0; i < g.roads.length; i++) if (g.roads[i]) this.drawRoad(ctx, i);
      for (const [i, b] of g.bldAt) this.drawBuilding(ctx, i, b);
    },

    redrawTile(i) {
      if (!this.worldC) return;
      const g = G.Game, w = g.w;
      const ctx = this.worldC.getContext('2d');
      const x = i % w.W, y = (i / w.W) | 0;
      const set = new Set();
      for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w.W || ny >= w.H) continue;
        set.add(ny * w.W + nx);
      }
      // постройки 2×2 (главное здание, обелиск) перерисовываем целиком, иначе останется «дыра»
      const bigs = new Set();
      for (const j of [...set]) {
        const a = g.anchorOf(j), b = g.bldAt.get(a);
        if (b && (b.t === 'hall' || G.BUILDINGS[b.t].size === 2)) { bigs.add(a); for (const t of g.tilesOf(a, b)) set.add(t); }
      }
      for (const j of set) {
        const jx = (j % w.W) * TS, jy = ((j / w.W) | 0) * TS;
        ctx.clearRect(jx, jy, TS, TS);
        ctx.drawImage(this.staticC, jx, jy, TS, TS, jx, jy, TS, TS);
        if (g.roads[j]) this.drawRoad(ctx, j);
        const b = g.bldAt.get(j);
        if (b && !bigs.has(j)) this.drawBuilding(ctx, j, b);
      }
      for (const a of bigs) this.drawBuilding(ctx, a, g.bldAt.get(a));
    },

    centerOnHall() {
      const w = G.Game.w;
      this.cam.x = (w.hallX + 1) * TS; this.cam.y = (w.hallY + 1) * TS;
      this.clampCam();
    },

    drawRoad(ctx, i) {
      const g = G.Game, w = g.w, x = i % w.W, y = (i / w.W) | 0;
      if (g.isBridge(i)) return this.drawBridge(ctx, i);
      const link = (nx, ny) => {
        if (nx < 0 || ny < 0 || nx >= w.W || ny >= w.H) return false;
        const j = ny * w.W + nx;
        if (g.roads[j]) return true;
        return g.isBldTile(j) && g.isEntrance(i, j);
      };
      const L = link(x - 1, y), Rr = link(x + 1, y), U = link(x, y - 1), D = link(x, y + 1);
      const inside = (px, py) => {
        if (px >= 3 && px <= 12 && py >= 3 && py <= 12) return true;
        if (L && px < 3 && py >= 3 && py <= 12) return true;
        if (Rr && px > 12 && py >= 3 && py <= 12) return true;
        if (U && py < 3 && px >= 3 && px <= 12) return true;
        if (D && py > 12 && px >= 3 && px <= 12) return true;
        return false;
      };
      for (let py = 0; py < TS; py++) {
        for (let px = 0; px < TS; px++) {
          if (!inside(px, py)) continue;
          const edge = !inside(px - 1, py) || !inside(px + 1, py) || !inside(px, py - 1) || !inside(px, py + 1);
          const n = G.hash(x * TS + px, y * TS + py, 991);
          const c = edge ? C.road2 : n < 0.15 ? C.road3 : n > 0.9 ? C.road2 : C.road;
          ctx.fillStyle = `rgb(${c[0]},${c[1]},${c[2]})`;
          ctx.fillRect(x * TS + px, y * TS + py, 1, 1);
        }
      }
    },

    // мост через реку: деревянный настил с перилами вдоль направления дороги
    drawBridge(ctx, i) {
      const g = G.Game, w = g.w, x = i % w.W, y = (i / w.W) | 0, X = x * TS, Y = y * TS;
      const r = (nx, ny) => nx >= 0 && ny >= 0 && nx < w.W && ny < w.H && (g.roads[ny * w.W + nx] || g.isBldTile(ny * w.W + nx));
      const vert = (r(x, y - 1) || r(x, y + 1)) && !(r(x - 1, y) || r(x + 1, y));
      ctx.fillStyle = '#6a4528';
      if (vert) ctx.fillRect(X + 3, Y, 10, TS); else ctx.fillRect(X, Y + 3, TS, 10);
      ctx.fillStyle = '#9a6a44';
      for (let k = 0; k < 16; k += 3) { if (vert) ctx.fillRect(X + 4, Y + k, 8, 2); else ctx.fillRect(X + k, Y + 4, 2, 8); }
      ctx.fillStyle = '#3a2616';
      if (vert) { ctx.fillRect(X + 3, Y, 1, TS); ctx.fillRect(X + 12, Y, 1, TS); } else { ctx.fillRect(X, Y + 3, TS, 1); ctx.fillRect(X, Y + 12, TS, 1); }
    },

    drawBuilding(ctx, i, b) {
      const w = G.Game.w, x = i % w.W, y = (i / w.W) | 0;
      ctx.drawImage(G.SPR[b.t === 'hall' ? 'hall' + G.Game.s.hallLvl : b.t], x * TS, y * TS);
    },

    // облака тумана в низком разрешении (клетки 4×4 px)
    buildCloud() {
      const w = G.Game.w, CW = w.W * 4, CH = w.H * 4;
      this.cloud = new Float32Array(CW * CH);
      for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) {
        this.cloud[y * CW + x] = G.fbm(x / 9, y / 9, w.seed + 999, 3);
      }
      this.cloudW = CW;
    },

    buildFog() {
      if (!this.fogC) return; // карта ещё не создана
      const g = G.Game, w = g.w, W = w.W, H = w.H;
      const ctx = this.fogC.getContext('2d');
      const img = ctx.createImageData(W * TS, H * TS);
      const d = img.data, PW = W * TS;
      const rev = (x, y) => x >= 0 && y >= 0 && x < W && y < H && g.s.revealed[w.region[y * W + x]];
      const explor = w.regions.map((r) => g.explorable(r.id));
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          const i = y * W + x, rid = w.region[i];
          if (g.s.revealed[rid]) continue;
          const dens = rid >= 0 ? G.clamp((w.regions[rid].dens - 0.75) / 0.7, 0, 1) : 1;
          const pal = explor[rid] ? lerpPal(FOGX_THIN, FOGX_THICK, dens) : lerpPal(FOG_THIN, FOG_THICK, dens);
          const rl = rev(x - 1, y), rr = rev(x + 1, y), ru = rev(x, y - 1), rd = rev(x, y + 1);
          const rul = rev(x - 1, y - 1), rur = rev(x + 1, y - 1), rdl = rev(x - 1, y + 1), rdr = rev(x + 1, y + 1);
          const near = rl || rr || ru || rd || rul || rur || rdl || rdr;
          // граница области среди тумана
          const other = (nx, ny) => nx >= 0 && ny >= 0 && nx < W && ny < H && w.region[ny * W + nx] !== rid && !g.s.revealed[w.region[ny * W + nx]];
          const bl = explor[rid] && other(x - 1, y), br = explor[rid] && other(x + 1, y);
          const bu = explor[rid] && other(x, y - 1), bd = explor[rid] && other(x, y + 1);
          for (let py = 0; py < TS; py++) {
            for (let px = 0; px < TS; px++) {
              const bay = BAYER[(py & 3) * 4 + (px & 3)];
              if (near) {
                let e = 99;
                if (rl) e = Math.min(e, px); if (rr) e = Math.min(e, 15 - px);
                if (ru) e = Math.min(e, py); if (rd) e = Math.min(e, 15 - py);
                if (rul) e = Math.min(e, Math.max(px, py)); if (rur) e = Math.min(e, Math.max(15 - px, py));
                if (rdl) e = Math.min(e, Math.max(px, 15 - py)); if (rdr) e = Math.min(e, Math.max(15 - px, 15 - py));
                if (e < 5 && bay > e / 5) continue; // рваный пиксельный край
              }
              const gx = x * TS + px, gy = y * TS + py;
              const cv = this.cloud[(gy >> 2) * this.cloudW + (gx >> 2)];
              const v = cv * 2.2 - 0.55 + (bay - 0.5) * 0.5 - (dens - 0.5) * 0.5;
              let c = v < 0.35 ? pal[0] : v < 0.75 ? pal[1] : pal[2];
              if ((bl && px === 0) || (br && px === 15) || (bu && py === 0) || (bd && py === 15)) {
                if ((gx + gy) % 3 !== 0) c = FOG_BORDER;
              }
              const o = (gy * PW + gx) * 4;
              d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255;
            }
          }
        }
      }
      ctx.putImageData(img, 0, 0);
    },

    // ---------- камера
    clampCam() {
      if (!G.Game.w) return;
      const w = G.Game.w;
      this.cam.x = G.clamp(this.cam.x, 0, w.W * TS);
      this.cam.y = G.clamp(this.cam.y, 0, w.H * TS);
    },
    centerOnTile(x, y) { this.cam.x = x * TS + 8; this.cam.y = y * TS + 8; this.clampCam(); },
    scale() { return this.cam.zoom * this.dpr; },
    origin() {
      const s = this.scale();
      return [Math.round(this.canvas.width / 2 - this.cam.x * s), Math.round(this.canvas.height / 2 - this.cam.y * s)];
    },
    screenToWorld(cx, cy) {
      const s = this.scale(), [ox, oy] = this.origin();
      return [(cx * this.dpr - ox) / s, (cy * this.dpr - oy) / s];
    },
    worldToScreen(wx, wy) {
      const s = this.scale(), [ox, oy] = this.origin();
      return [(wx * s + ox) / this.dpr, (wy * s + oy) / this.dpr];
    },
    screenToTile(cx, cy) {
      const [wx, wy] = this.screenToWorld(cx, cy);
      return [Math.floor(wx / TS), Math.floor(wy / TS)];
    },
    zoomAt(cx, cy, factor) {
      const [wx, wy] = this.screenToWorld(cx, cy);
      const z = G.clamp(this.cam.zoom * factor, 1.5, 8);
      this.cam.zoom = z;
      const [wx2, wy2] = this.screenToWorld(cx, cy);
      this.cam.x += wx - wx2; this.cam.y += wy - wy2;
      this.clampCam();
    },

    // ---------- эффекты
    addFloat(wx, wy, text, opts) {
      opts = opts || {};
      this.floats.push({ x: wx, y: wy, text, parts: opts.parts, t: 0, life: opts.life || 1.1, color: opts.color || '#f2f0ea', size: opts.size || 14, vy: opts.vy || -22 });
      if (this.floats.length > 60) this.floats.shift();
    },
    // «−15 [дерево] −5 [камень]» над местом постройки
    addCostFloat(wx, wy, cost) {
      const parts = Object.keys(cost).map((r) => ({ icon: 'ic_' + r, text: '−' + cost[r] }));
      this.addFloat(wx, wy, '', { parts, life: 1.6, size: 15, vy: -18, color: '#ee9a92' });
    },
    newMist(init) {
      const w = G.Game.w;
      return {
        x: init ? Math.random() * w.W * TS : -30, y: Math.random() * w.H * TS,
        len: 6 + Math.random() * 22, v: 2 + Math.random() * 5, a: 0.08 + Math.random() * 0.14,
      };
    },
    revealFx(rid) {
      const w = G.Game.w, r = w.regions[rid];
      this.revealAnims.push({ rid, t: 0 });
      for (let k = 0; k < 40; k++) {
        const i = r.tiles[Math.floor(Math.random() * r.tiles.length)];
        this.sparks.push({ x: (i % w.W) * TS + Math.random() * TS, y: ((i / w.W) | 0) * TS + Math.random() * TS, t: 0, life: 0.6 + Math.random() * 0.8, vy: -6 - Math.random() * 10, c: '#f2efe6' });
      }
    },

    // ---------- главный кадр
    draw(dt) {
      this.time += dt;
      const g = G.Game, w = g.w, ctx = this.ctx;
      if (!w) return;
      const cw = this.canvas.width, ch = this.canvas.height;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#04050a';
      ctx.fillRect(0, 0, cw, ch);
      const s = this.scale(), [ox, oy] = this.origin();
      ctx.setTransform(s, 0, 0, s, ox, oy);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(this.worldC, 0, 0);

      // видимая область в клетках
      const [vx0, vy0] = this.screenToWorld(0, 0), [vx1, vy1] = this.screenToWorld(this.cssW, this.cssH);
      const tx0 = Math.max(0, Math.floor(vx0 / TS)), ty0 = Math.max(0, Math.floor(vy0 / TS));
      const tx1 = Math.min(w.W - 1, Math.floor(vx1 / TS)), ty1 = Math.min(w.H - 1, Math.floor(vy1 / TS));

      this.drawWater(ctx, dt, tx0, ty0, tx1, ty1);
      this.drawWorkFx(ctx, dt);
      this.drawShips(ctx);
      this.drawPeople(ctx);
      this.drawKing(ctx);
      this.drawMonster(ctx, dt);
      this.drawBeasts(ctx, dt);

      ctx.drawImage(this.fogC, 0, 0);
      this.drawRevealAnims(ctx, dt);
      this.drawSight(ctx);
      this.drawMist(ctx, dt);
      this.drawSparks(ctx, dt);
      this.drawHover(ctx);

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      this.drawRegionMarkers(ctx);
      this.drawKingMarker(ctx);
      this.drawLabel(ctx);
      this.drawFloats(ctx, dt);
    },

    drawWater(ctx, dt, tx0, ty0, tx1, ty1) {
      const g = G.Game, w = g.w;
      const area = (tx1 - tx0 + 1) * (ty1 - ty0 + 1);
      const spawn = area * 0.004 * dt * 60;
      for (let k = 0; k < spawn; k++) {
        const x = tx0 + Math.floor(Math.random() * (tx1 - tx0 + 1)), y = ty0 + Math.floor(Math.random() * (ty1 - ty0 + 1));
        const i = y * w.W + x;
        if (w.land[i] || !g.s.revealed[w.region[i]]) continue;
        this.sparks.push({ x: x * TS + Math.floor(Math.random() * TS), y: y * TS + Math.floor(Math.random() * TS), t: 0, life: 0.7, vy: 0, c: '#4d6f96', water: true });
      }
    },

    // маленькая золотая искра синергии (3×3), слегка мерцает
    synSpark(ctx, px, py, seed) {
      ctx.fillStyle = '#0b0b0b'; ctx.fillRect(px - 2, py - 1, 5, 3); ctx.fillRect(px - 1, py - 2, 3, 5);
      ctx.fillStyle = '#f2d16b'; ctx.fillRect(px - 1, py, 3, 1); ctx.fillRect(px, py - 1, 1, 3);
      ctx.fillStyle = Math.sin(this.time * 3 + seed) > 0.3 ? '#ffffff' : '#ffcf6e'; ctx.fillRect(px, py, 1, 1);
    },
    drawWorkFx(ctx, dt) {
      const g = G.Game, w = g.w;
      const face = (x, y) => ctx.drawImage(G.SPR.mk_face, x + 10, y - 2);
      // точки с жителем; без дороги — тусклые и с красным крестиком: добычи нет
      // синергия точки: её заняла работающая мастерская
      for (let k = 0; k < w.nodes.length; k++) {
        if (g.nodeSyn(k) && g.isRevealedTile(w.nodes[k].i)) this.synSpark(ctx, w.nodes[k].x * TS + 13, w.nodes[k].y * TS + 13, k);
      }
      for (let k = 0; k < g.nodeW.length; k++) {
        if (!g.nodeW[k]) continue;
        const n = w.nodes[k];
        if (!g.connected(n.i)) {
          ctx.fillStyle = 'rgba(0,0,0,0.45)';
          ctx.fillRect(n.x * TS, n.y * TS, TS, TS);
          ctx.drawImage(G.SPR.mk_noroad, n.x * TS - 1, n.y * TS - 2);
        }
        face(n.x * TS, n.y * TS);
      }
      // король обыскивает заброшенный лагерь или зачищает логово (полоска растёт, только когда он на месте)
      for (const [job, full, col] of [[g.s.camp, 12, '#ffd04a'], [g.s.lair, G.BAL.lairClear, '#ee5a52']]) {
        if (!job) continue;
        const n = w.nodes[job.k], x = n.x * TS, y = n.y * TS;
        ctx.fillStyle = '#0b0b0b';
        ctx.fillRect(x + 1, y + 15, 14, 3);
        ctx.fillStyle = col;
        ctx.fillRect(x + 2, y + 16, Math.round(12 * (1 - job.t / full)), 1);
      }
      // катакомбы: житель внутри + сколько ему осталось
      for (const e of g.s.exp) {
        const n = w.nodes[e.k], x = n.x * TS, y = n.y * TS;
        face(x, y);
        ctx.fillStyle = '#0b0b0b';
        ctx.fillRect(x + 1, y + 15, 14, 3);
        ctx.fillStyle = '#a98ae6';
        ctx.fillRect(x + 2, y + 16, Math.round(12 * (1 - e.t / e.dur)), 1);
      }
      for (const [i, b] of g.bldAt) {
        const x = (i % w.W) * TS, y = ((i / w.W) | 0) * TS;
        const sz = G.BUILDINGS[b.t].size === 2 ? 2 * TS : TS;
        if (!b.on) {
          // нет дороги к главному зданию — постройка не работает
          ctx.fillStyle = 'rgba(0,0,0,0.5)';
          ctx.fillRect(x, y, sz, sz);
          ctx.drawImage(G.SPR.mk_noroad, x - 1, y - 2);
        }
        if (b.t === 'pier') {
          const sh = g.shipAt(i);
          if (sh) {
            ctx.fillStyle = '#0b0b0b';
            ctx.fillRect(x + 1, y + 15, 14, 3);
            ctx.fillStyle = '#6fb0ee';
            ctx.fillRect(x + 2, y + 16, Math.round(12 * (1 - sh.t / sh.dur)), 1);
          }
        }
        if (b.w) face(x, y);
        // ручная работа в мастерской: золотая полоска цикла
        if (b.hand > 0) {
          ctx.fillStyle = '#0b0b0b';
          ctx.fillRect(x + 1, y + 15, 14, 3);
          ctx.fillStyle = '#f2d16b';
          ctx.fillRect(x + 2, y + 16, Math.max(1, Math.round(12 * Math.min(1, b.hand))), 1);
        }
        // синергия: золотые точки в правом нижнем углу — сколько синергий работает (не больше двух)
        if (b.on && b.syn) this.synSpark(ctx, x + sz - 3, y + sz - 3, i);
        if (b.w && b.on && !b.stalled && (b.t === 'kitchen' || b.t === 'mine' || b.t === 'sawmill' || b.t === 'mason')) {
          if (Math.random() < dt * 2.5) {
            const sx = b.t === 'kitchen' ? x + 11 : x + 8, sy = b.t === 'kitchen' ? y + 2 : y + 4;
            this.smokes.push({ x: sx, y: sy, t: 0, life: 1.6, c: b.t === 'mine' ? '#ffd04a' : '#8a8883' });
          }
        }
        if (b.w && b.on && b.stalled) {
          const bob = Math.sin(this.time * 5) > 0 ? 0 : 1;
          ctx.drawImage(G.SPR.ic_alert, x - 1, y - 3 + bob);
        }
      }
      for (let k = this.smokes.length - 1; k >= 0; k--) {
        const p = this.smokes[k];
        p.t += dt;
        if (p.t > p.life) { this.smokes.splice(k, 1); continue; }
        const a = 1 - p.t / p.life;
        ctx.globalAlpha = a * 0.7;
        ctx.fillStyle = p.c;
        const sz = p.t < 0.5 ? 1 : 2;
        ctx.fillRect(Math.round(p.x + Math.sin(p.t * 3) * 1.5), Math.round(p.y - p.t * 7), sz, sz);
      }
      ctx.globalAlpha = 1;
    },

    drawPeople(ctx) {
      const g = G.Game, w = g.w;
      const sorted = g.people.slice().sort((a, b) => a.y - b.y);
      for (const p of sorted) {
        if (p.inside) continue;
        const ti = Math.floor(p.y / TS) * w.W + Math.floor(p.x / TS);
        if (ti < 0 || ti >= w.region.length || !g.s.revealed[w.region[ti]]) continue;
        const ps = this.poseOf(p);
        const x = Math.round(p.x), y = Math.round(p.y);
        // удар инструментом — щепки, крошка или искры
        if (ps.chip && ps.f === 1 && p.pf === 0 && this.sparks.length < 400) {
          const sx = x + (p.flip ? -5 : 5), sy = y + 5;
          for (let k = 0; k < 3; k++) this.sparks.push({ x: sx + Math.random() * 3 - 1, y: sy - Math.random() * 2, t: 0, life: 0.35, vy: -10 - Math.random() * 8, c: ps.chip });
        }
        p.pf = ps.f;
        G.drawWorker(ctx, x, y, ps.id, ps.f, p.flip, ps.c);
      }
    },
    // поза жителя: идёт, работает на ресурсе или у постройки (у каждой профессии свой инструмент)
    poseOf(p) {
      const g = G.Game, w = g.w, P = G.PAL;
      const ph = (rate) => Math.abs(Math.floor(p.t * rate)) % 2;
      const walkF = ph(6);
      const job = p.job;
      const b = job && job.kind === 'bld' ? g.bldAt.get(job.i) : null;
      if (p.moving) {
        if (p.act === 'patrol') return { id: 'bow', f: walkF };
        if (p.act === 'shuttle') return { id: 'carry', f: walkF, c: b && b.t === 'smokehouse' ? P.o : P.P };
        return { id: 'walk', f: walkF };
      }
      if (!job) return { id: 'idle', f: 0 };
      if (job.kind === 'node') {
        const type = w.nodes[job.k].type;
        if (type === 'tree') return { id: 'axe', f: ph(3), chip: P.b };
        if (type === 'stone') return { id: 'pick', f: ph(3), chip: P.W };
        if (type === 'gold') return { id: 'pick', f: ph(3), c: P.y, chip: P.y };
        if (type === 'platinum') return { id: 'pick', f: ph(3), c: P.c, chip: P.c };
        if (type === 'crab') return { id: 'basket', f: ph(1.6) };
        if (type === 'berry') return { id: 'basket', f: ph(2) };
        if (type === 'fish') return { id: 'rod', f: ph(0.8) };
        return { id: 'idle', f: 0 };
      }
      if (!b || !b.on || (b.w && b.stalled)) return { id: 'idle', f: 0 };
      switch (b.t) {
        case 'guard': return { id: 'aim', f: ph(0.7) };
        case 'sawmill': return { id: 'saw', f: ph(5) };
        case 'mason': return { id: 'hammer', f: ph(3), chip: P.W };
        case 'forge': return { id: 'hammer', f: ph(3.5), chip: P.o };
        case 'mine': return { id: 'pick', f: ph(3), c: P.y, chip: P.y };
        case 'kitchen': return { id: 'stir', f: ph(2) };
        case 'joinery': return { id: 'saw', f: ph(4) };
        case 'carver': return { id: 'hammer', f: ph(3), chip: P.W };
        case 'jeweler': return { id: 'hammer', f: ph(5), chip: P.c };
        case 'smokehouse': return { id: 'carry', f: 2, c: P.o };
        case 'market': return { id: 'carry', f: 2, c: P.P };
      }
      return { id: 'idle', f: 0 };
    },

    // король за краем экрана: стрелка с короной у края, клик по ней — к королю
    drawKingMarker(ctx) {
      const k = G.Game.king;
      this.kingMark = null;
      if (!k) return;
      const [sx, sy] = this.worldToScreen(k.x, k.y + 2);
      const W = this.cssW, H = this.cssH, top = 70, bottom = H - 110, m = 26;
      if (sx >= 0 && sx <= W && sy >= top - 20 && sy <= bottom + 40) return;
      const cx = W / 2, cy = (top + bottom) / 2;
      let dx = sx - cx, dy = sy - cy;
      const s = Math.min((W / 2 - m) / Math.max(1e-3, Math.abs(dx)), ((bottom - top) / 2 - 6) / Math.max(1e-3, Math.abs(dy)));
      const px = cx + dx * s, py = cy + dy * s, dpr = this.dpr, a = Math.atan2(dy, dx);
      ctx.save();
      ctx.translate(px * dpr, py * dpr);
      ctx.fillStyle = 'rgba(10,10,10,0.88)';
      ctx.fillRect(-15 * dpr, -15 * dpr, 30 * dpr, 30 * dpr);
      ctx.strokeStyle = '#ffd04a'; ctx.lineWidth = dpr;
      ctx.strokeRect(-14.5 * dpr, -14.5 * dpr, 29 * dpr, 29 * dpr);
      // корона
      ctx.fillStyle = '#ffd04a';
      ctx.fillRect(-6 * dpr, -1 * dpr, 12 * dpr, 4 * dpr);
      ctx.fillRect(-6 * dpr, -5 * dpr, 2 * dpr, 4 * dpr); ctx.fillRect(-1 * dpr, -6 * dpr, 2 * dpr, 5 * dpr); ctx.fillRect(4 * dpr, -5 * dpr, 2 * dpr, 4 * dpr);
      // стрелка в сторону короля
      ctx.rotate(a);
      ctx.fillStyle = '#f2f0ea';
      ctx.beginPath(); ctx.moveTo(19 * dpr, 0); ctx.lineTo(13 * dpr, -5 * dpr); ctx.lineTo(13 * dpr, 5 * dpr); ctx.closePath(); ctx.fill();
      ctx.restore();
      this.kingMark = { x: px, y: py, r: 18 };
    },
    drawKing(ctx) {
      const k = G.Game.king;
      if (!k) return;
      // метка цели, пока король идёт
      if (k.mode === 'goto' && k.dest && Math.sin(this.time * 8) > -0.3) {
        const x = Math.round(k.dest.x), y = Math.round(k.dest.y);
        ctx.fillStyle = '#f2f0ea';
        ctx.fillRect(x - 3, y, 2, 1); ctx.fillRect(x + 2, y, 2, 1);
        ctx.fillRect(x, y - 2, 1, 1); ctx.fillRect(x, y + 2, 1, 1);
      }
      let frame = 0;
      if (k.moving) frame = Math.abs(Math.floor(k.t * 7)) % 2;
      else if (k.mode === 'scout') frame = 2 + (Math.abs(Math.floor(k.t * 1.6)) % 2);
      G.drawKing(ctx, Math.round(k.x), Math.round(k.y), frame, k.flip);
    },

    // корабль у причала: стоит рядом, в плавании уходит за край карты и возвращается
    shipRoute(i) {
      const w = G.Game.w, W = w.W, x = i % W, y = (i / W) | 0;
      let sx = x, sy = y, dir = [0, 1];
      for (const [dx, dy] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (nx >= 0 && ny >= 0 && nx < W && ny < w.H && !w.land[ny * W + nx]) { sx = nx; sy = ny; dir = [dx, dy]; break; }
      }
      // мостки уходят в воду на 1–2 клетки, корабль стоит у края
      const walk = [];
      for (let n = 1; n <= 3; n++) {
        const nx = x + dir[0] * n, ny = y + dir[1] * n;
        if (nx < 0 || ny < 0 || nx >= W || ny >= w.H || w.land[ny * W + nx]) break;
        walk.push(ny * W + nx);
      }
      const planks = walk.slice(0, Math.max(1, Math.min(2, walk.length - 1)));
      const dock = walk[planks.length] !== undefined ? walk[planks.length] : walk[walk.length - 1];
      if (dock !== undefined) { sx = dock % W; sy = (dock / W) | 0; }
      this.pierWalk = this.pierWalk || {};
      this.pierWalk[i] = { planks, dir };
      let dx = sx - x, dy = sy - y;
      if (!dx && !dy) dy = 1;
      const len = Math.hypot(dx, dy);
      dx /= len; dy /= len;
      let ex = sx, ey = sy;
      for (let k = 0; k < 200 && ex > -2 && ey > -2 && ex < W + 1 && ey < w.H + 1; k++) { ex += dx; ey += dy; }
      return { sx: sx * TS, sy: sy * TS, ex: ex * TS, ey: ey * TS, flip: dx < 0 };
    },
    drawShips(ctx) {
      const g = G.Game;
      const lerp = (a, b, t) => a + (b - a) * G.clamp(t, 0, 1);
      for (const [i, b] of g.bldAt) {
        if (b.t !== 'pier') continue;
        const sh = g.s.ships.find((v) => v.i === i);
        const r = this.shipRoute(i);
        const bob = Math.sin(this.time * 2 + i) > 0 ? 0 : 1;
        this.drawPierWalk(ctx, i);
        if (!sh || sh.board) { this.drawShip(ctx, 'ship', r.sx, r.sy + bob, !r.flip); continue; }
        let f, spr = 'ship', x, y, flip = r.flip;
        if (sh.t > 0) {
          f = 1 - sh.t / sh.dur;
          if (f < 0.15) { x = lerp(r.sx, r.ex, f / 0.15); y = lerp(r.sy, r.ey, f / 0.15); }
          else if (f > 0.85 && sh.fate !== 'lost') {
            if (sh.fate === 'pirates') spr = 'ship_pirate';
            x = lerp(r.ex, r.sx, (f - 0.85) / 0.15); y = lerp(r.ey, r.sy, (f - 0.85) / 0.15); flip = !flip;
          } else continue;
        } else {
          // пираты постояли у причала и уходят
          spr = 'ship_pirate';
          const t = (sh.leave || 0) - 2;
          x = lerp(r.sx, r.ex, t / 6); y = lerp(r.sy, r.ey, t / 6);
        }
        this.drawShip(ctx, spr, x, y + bob, flip);
      }
    },
    // мостки причала: доски над водой и сваи
    drawPierWalk(ctx, i) {
      const pw = this.pierWalk && this.pierWalk[i], W = G.Game.w.W;
      if (!pw) return;
      const horiz = pw.dir[0] !== 0;
      for (const t of pw.planks) {
        const x = (t % W) * TS, y = ((t / W) | 0) * TS;
        if (horiz) {
          ctx.fillStyle = '#0b0b0b'; ctx.fillRect(x, y + 5, TS, 7);
          ctx.fillStyle = '#9a6a44'; ctx.fillRect(x, y + 6, TS, 5);
          ctx.fillStyle = '#6a4528'; for (let k = 3; k < TS; k += 4) ctx.fillRect(x + k, y + 6, 1, 5);
          ctx.fillStyle = '#3a2616'; ctx.fillRect(x + 2, y + 11, 2, 3); ctx.fillRect(x + 11, y + 11, 2, 3);
        } else {
          ctx.fillStyle = '#0b0b0b'; ctx.fillRect(x + 4, y, 8, TS);
          ctx.fillStyle = '#9a6a44'; ctx.fillRect(x + 5, y, 6, TS);
          ctx.fillStyle = '#6a4528'; for (let k = 3; k < TS; k += 4) ctx.fillRect(x + 5, y + k, 6, 1);
          ctx.fillStyle = '#3a2616'; ctx.fillRect(x + 3, y + 12, 2, 3); ctx.fillRect(x + 11, y + 12, 2, 3);
        }
      }
    },
    drawShip(ctx, spr, x, y, flip) {
      const img = G.SPR[spr];
      if (flip) { ctx.save(); ctx.translate(Math.round(x) + 16, Math.round(y)); ctx.scale(-1, 1); ctx.drawImage(img, 0, 0); ctx.restore(); }
      else ctx.drawImage(img, Math.round(x), Math.round(y));
    },

    // звери из логова и лагеря; стрелы сторожевых башен
    drawBeasts(ctx, dt) {
      const g = G.Game;
      for (const b of g.beasts) {
        const spr = (b.wolf ? 'wolf' : 'beast') + (Math.floor(this.time * (b.wolf ? 11 : 9)) % 2 ? '2' : '');
        if (b.flip) { ctx.save(); ctx.translate(Math.round(b.x) + 8, Math.round(b.y) - 10); ctx.scale(-1, 1); ctx.drawImage(G.SPR[spr], 0, 0); ctx.restore(); }
        else ctx.drawImage(G.SPR[spr], Math.round(b.x) - 8, Math.round(b.y) - 10);
      }
      // король бежит к зверю — над зверем мигает метка
      const k0 = g.king;
      if (k0 && k0.mode === 'attack' && k0.prey && Math.sin(this.time * 10) > -0.2) {
        const x = Math.round(k0.prey.x), y = Math.round(k0.prey.y) - 15;
        ctx.fillStyle = '#0b0b0b'; ctx.fillRect(x - 3, y - 1, 7, 4);
        ctx.fillStyle = '#ee5a52'; ctx.fillRect(x - 2, y, 5, 1); ctx.fillRect(x - 1, y + 1, 3, 1); ctx.fillRect(x, y + 2, 1, 1);
      }
      // удар короля: белая дуга
      this.slashes = this.slashes || [];
      for (let k = this.slashes.length - 1; k >= 0; k--) {
        const s = this.slashes[k];
        s.t += dt;
        if (s.t > 0.3) { this.slashes.splice(k, 1); continue; }
        const p = s.t / 0.3, dir = s.flip ? -1 : 1;
        ctx.fillStyle = p < 0.5 ? '#ffffff' : '#f2d16b';
        for (let a = 0; a <= 8; a++) {
          const ang = -1.2 + (a / 8) * 2.4 * Math.min(1, p * 2);
          ctx.fillRect(Math.round(s.x + dir * Math.cos(ang) * 7), Math.round(s.y + Math.sin(ang) * 7), 1, 1);
        }
      }
      this.shots = this.shots || [];
      for (let k = this.shots.length - 1; k >= 0; k--) {
        const s = this.shots[k];
        s.t += dt;
        if (s.t > 0.35) { this.shots.splice(k, 1); continue; }
        const p = Math.min(1, s.t / 0.15);
        ctx.fillStyle = '#f2f0ea';
        const n = 6;
        for (let j = 0; j <= n; j++) {
          const q = p - (j / n) * 0.3;
          if (q < 0) continue;
          ctx.fillRect(Math.round(s.x1 + (s.x2 - s.x1) * q), Math.round(s.y1 + (s.y2 - s.y1) * q), 1, 1);
        }
      }
    },
    // зона защиты сторожевой башни (радиус в клетках)
    guardZone(ctx, i, strong, R) {
      const w = G.Game.w, x = i % w.W, y = (i / w.W) | 0;
      R = R || G.BUILDINGS.guard.guard;
      ctx.fillStyle = strong ? 'rgba(242,240,234,0.08)' : 'rgba(242,240,234,0.04)';
      ctx.fillRect((x - R) * TS, (y - R) * TS, (2 * R + 1) * TS, (2 * R + 1) * TS);
      ctx.strokeStyle = strong ? 'rgba(242,240,234,0.6)' : 'rgba(242,240,234,0.25)';
      ctx.lineWidth = 1;
      ctx.strokeRect((x - R) * TS + 0.5, (y - R) * TS + 0.5, (2 * R + 1) * TS - 1, (2 * R + 1) * TS - 1);
    },

    // чудовище бежит по пути от руин к морю
    drawMonster(ctx, dt) {
      const m = G.Game.s.monster;
      if (!m) return;
      const w = G.Game.w, W = w.W;
      const k = Math.min(m.path.length - 1, Math.floor(m.pos)), f = m.pos - k;
      const a = m.path[k], b = m.path[Math.min(m.path.length - 1, k + 1)];
      const x = ((a % W) + ((b % W) - (a % W)) * f) * TS, y = (((a / W) | 0) + (((b / W) | 0) - ((a / W) | 0)) * f) * TS;
      const flip = (b % W) < (a % W);
      const spr = Math.floor(this.time * 8) % 2 ? 'monster2' : 'monster';
      if (Math.random() < dt * 20) this.sparks.push({ x: x + 4 + Math.random() * 8, y: y + 14, t: 0, life: 0.5, vy: -6, c: '#5e5c58' });
      const shake = Math.sin(this.time * 40) > 0 ? 1 : 0;
      if (flip) { ctx.save(); ctx.translate(Math.round(x) + 16, Math.round(y) - shake); ctx.scale(-1, 1); ctx.drawImage(G.SPR[spr], 0, 0); ctx.restore(); }
      else ctx.drawImage(G.SPR[spr], Math.round(x), Math.round(y) - shake);
    },

    drawRevealAnims(ctx, dt) {
      const w = G.Game.w;
      for (let k = this.revealAnims.length - 1; k >= 0; k--) {
        const a = this.revealAnims[k];
        a.t += dt;
        if (a.t > 0.9) { this.revealAnims.splice(k, 1); continue; }
        const r = w.regions[a.rid];
        const p = a.t / 0.9;
        ctx.fillStyle = '#0d0d0d';
        for (const i of r.tiles) {
          const x = i % w.W, y = (i / w.W) | 0;
          // клетки исчезают волной от центра области
          const dd = Math.hypot(x - r.cx, y - r.cy) / 8;
          const local = G.clamp(p * 1.8 - dd * 0.6 + G.hash(x, y, 5) * 0.2, 0, 1);
          if (local >= 1) continue;
          ctx.globalAlpha = 1 - local;
          ctx.fillRect(x * TS, y * TS, TS, TS);
        }
      }
      ctx.globalAlpha = 1;
    },

    drawSight(ctx) {
      const g = G.Game, w = g.w;
      if (!g.skill('sight')) return;
      ctx.globalAlpha = 0.33 + Math.sin(this.time * 2) * 0.07;
      for (const r of w.regions) {
        if (!g.nextToOpen(r.id)) continue;
        for (const k of w.regionNodes[r.id]) {
          const spr = this.nodeSprite(k);
          if (!spr) continue;
          const n = w.nodes[k];
          ctx.drawImage(G.SPR[spr], n.x * TS, n.y * TS);
        }
      }
      ctx.globalAlpha = 1;
    },

    drawMist(ctx, dt) {
      const g = G.Game, w = g.w;
      ctx.fillStyle = '#2c2c2b';
      for (let k = 0; k < this.mists.length; k++) {
        const m = this.mists[k];
        m.x += m.v * dt;
        if (m.x > w.W * TS + 30) { this.mists[k] = this.newMist(false); continue; }
        const tx = Math.floor((m.x + m.len / 2) / TS), ty = Math.floor(m.y / TS);
        if (tx < 0 || ty < 0 || tx >= w.W || ty >= w.H) continue;
        if (g.s.revealed[w.region[ty * w.W + tx]]) continue;
        ctx.globalAlpha = m.a;
        ctx.fillRect(Math.round(m.x), Math.round(m.y), Math.round(m.len), 1);
      }
      ctx.globalAlpha = 1;
    },

    drawSparks(ctx, dt) {
      for (let k = this.sparks.length - 1; k >= 0; k--) {
        const p = this.sparks[k];
        p.t += dt;
        if (p.t > p.life) { this.sparks.splice(k, 1); continue; }
        p.y += p.vy * dt;
        const a = p.water ? Math.sin((p.t / p.life) * Math.PI) : 1 - p.t / p.life;
        ctx.globalAlpha = a;
        ctx.fillStyle = p.c;
        ctx.fillRect(Math.round(p.x), Math.round(p.y), p.water ? 2 : 1, 1);
      }
      ctx.globalAlpha = 1;
    },

    drawHover(ctx) {
      const g = G.Game, w = g.w, h = this.hover;
      const tool = this.tool;
      this.label = null;
      // подсказка зон для производственных зданий
      const def = G.BUILDINGS[tool];
      if (def && def.near) {
        for (let k = 0; k < w.nodes.length; k++) {
          const n = w.nodes[k];
          if (!def.near.includes(n.type) || !g.isRevealedTile(n.i)) continue;
          const taken = g.claimedBy(k) >= 0;
          if (!taken) {
            ctx.fillStyle = 'rgba(242,240,234,0.06)';
            ctx.fillRect((n.x - 2) * TS, (n.y - 2) * TS, TS * 5, TS * 5);
          }
          ctx.strokeStyle = taken ? 'rgba(238,90,82,0.7)' : 'rgba(242,240,234,0.5)';
          ctx.lineWidth = 1;
          ctx.strokeRect(n.x * TS + 0.5, n.y * TS + 0.5, TS - 1, TS - 1);
        }
      }
      if (tool === 'road') { this.drawRoadTool(ctx); return; }
      // постройки здесь откроют разведку дальних областей — мягкая золотая подсветка
      if (def && tool !== 'road') {
        const m = g.nearBuildMask();
        ctx.fillStyle = 'rgba(242,209,107,0.07)';
        for (let i = 0; i < m.length; i++) if (m[i]) ctx.fillRect((i % w.W) * TS, ((i / w.W) | 0) * TS, TS, TS);
      }
      // сторожевая башня: видно, где жители под защитой
      if (tool === 'guard') for (const gi of g.guards()) this.guardZone(ctx, gi, false, g.guardRadius(g.bldAt.get(gi)));
      if (tool === 'guard' && h && h.x >= 0 && h.y >= 0 && h.x < w.W && h.y < w.H) {
        const hi = h.y * w.W + h.x;
        this.guardZone(ctx, hi, true, g.guardRadius({ syn: g.synPartners('guard', [hi], -1).length }));
      }
      if (!h) return;
      const { x, y } = h;
      if (x < 0 || y < 0 || x >= w.W || y >= w.H) return;
      const i = y * w.W + x, rid = w.region[i];
      if (rid < 0) return;
      if (!g.s.revealed[rid]) {
        if (g.explorable(rid)) {
          ctx.fillStyle = 'rgba(242,240,234,0.07)';
          for (const t of w.regions[rid].tiles) ctx.fillRect((t % w.W) * TS, ((t / w.W) | 0) * TS, TS, TS);
        }
        return;
      }
      if (g.isHallTile(i)) {
        this.outline(ctx, w.hallX, w.hallY, tool === 'demolish' ? 'rgba(238,90,82,0.35)' : 'rgba(242,240,234,0.6)', 2);
        return;
      }
      if (g.big.has(i) && (tool === 'hand' || tool === 'demolish')) {
        const a = g.big.get(i);
        this.outline(ctx, a % w.W, (a / w.W) | 0, tool === 'demolish' ? '#ee5a52' : 'rgba(242,240,234,0.6)', 2);
        if (tool === 'demolish') this.label = { x: a % w.W, y: (a / w.W) | 0, parts: [{ text: G.L('Снести', 'Demolish'), bad: true }] };
        return;
      }
      if (tool === 'hand') {
        const k = w.nodeAt[i], b = g.bldAt.get(i);
        let pair = -1;
        if (b && b.t === 'pier') { this.outline(ctx, x, y, '#f2f0ea'); return; }
        if (b && b.t === 'guard') {
          this.guardZone(ctx, i, !!b.w, g.guardRadius(b));
          this.synOutline(ctx, g.synPartners(b.t, [i], i));
          this.outline(ctx, x, y, '#f2f0ea');
          return;
        }
        if (k >= 0 && w.nodes[k].type === 'lair') {
          const R = 9;
          ctx.strokeStyle = 'rgba(238,90,82,0.35)';
          ctx.strokeRect((x - R) * TS + 0.5, (y - R) * TS + 0.5, (2 * R + 1) * TS - 1, (2 * R + 1) * TS - 1);
        }
        if (b && b.node >= 0) pair = w.nodes[b.node].i;
        else if (k >= 0) pair = g.claimedBy(k);
        if (pair >= 0) this.dashLine(ctx, i, pair);
        if (b) this.synOutline(ctx, g.synPartners(b.t, g.tilesOf(i, b), i));
        if (k >= 0 || (b && G.BUILDINGS[b.t].worker)) this.outline(ctx, x, y, '#f2f0ea');
        else this.outline(ctx, x, y, 'rgba(242,240,234,0.35)');
      } else if (tool === 'demolish') {
        const bb = g.bldAtTile(i), can = g.roads[i] || (bb && bb.t !== 'hall');
        this.outline(ctx, x, y, can ? '#ee5a52' : 'rgba(238,90,82,0.35)');
        if (can) this.label = { x, y, parts: [{ text: G.L('Снести', 'Demolish'), bad: true }] };
      } else if (def) {
        const chk = g.canBuild(tool, i);
        const sz = def.size === 2 ? 2 : 1;
        ctx.globalAlpha = 0.65;
        ctx.drawImage(G.SPR[tool], x * TS, y * TS);
        ctx.globalAlpha = 1;
        if (!chk.ok) {
          ctx.fillStyle = 'rgba(238,90,82,0.3)';
          ctx.fillRect(x * TS, y * TS, TS * sz, TS * sz);
        }
        this.outline(ctx, x, y, chk.ok ? '#f2f0ea' : '#ee5a52', sz);
        // цена прямо у курсора; если мешает не цена — короткая причина
        this.label = { x, y, parts: chk.ok || chk.cost ? this.costParts(g.costOf(tool)) : [{ text: chk.reason, bad: true }] };
        // синергия: золотом — с кем эта постройка сработается
        if (chk.ok || chk.cost) {
          const tiles = g.placeTiles(tool, i);
          const own = g.synPartners(tool, tiles, -1), boosts = g.synBoosts(tool, tiles);
          this.synOutline(ctx, own.concat(boosts.filter((a) => !own.includes(a))));
          if (own.length) this.label.parts.push({ icon: 'ic_syn', text: G.L('Синергия', 'Synergy'), good: true });
          else if (boosts.length) this.label.parts.push({ icon: 'ic_syn', text: G.L('Синергия соседу', 'Synergy for a neighbour'), good: true });
        }
      }
    },

    costParts(cost) {
      const g = G.Game;
      return Object.keys(cost).map((r) => ({ icon: 'ic_' + r, text: String(cost[r]), bad: g.have(r) < cost[r] }));
    },

    drawRoadTool(ctx) {
      const g = G.Game, w = g.w, h = this.hover;
      const path = this.roadPending || this.roadPreview;
      if (path) {
        const pave = new Set(path.pave);
        for (const i of path.route) {
          const x = i % w.W, y = (i / w.W) | 0;
          if (pave.has(i)) {
            ctx.globalAlpha = 0.75;
            ctx.fillStyle = '#8a8883';
            ctx.fillRect(x * TS + 3, y * TS + 3, 10, 10);
            ctx.globalAlpha = 1;
          } else if (g.isHallTile(i)) this.outline(ctx, w.hallX, w.hallY, 'rgba(242,240,234,0.45)', 2);
          else this.outline(ctx, x, y, 'rgba(242,240,234,0.45)');
        }
      }
      if (this.roadStart >= 0) {
        const blink = Math.sin(this.time * 8) > 0 ? '#f2f0ea' : '#9a9893';
        if (g.isHallTile(this.roadStart)) this.outline(ctx, w.hallX, w.hallY, blink, 2);
        else this.outline(ctx, this.roadStart % w.W, (this.roadStart / w.W) | 0, blink);
      }
      if (this.roadPending || !h || h.x < 0 || h.y < 0 || h.x >= w.W || h.y >= w.H) return;
      const i = h.y * w.W + h.x;
      if (w.region[i] < 0 || !g.s.revealed[w.region[i]]) return;
      if (this.roadStart < 0) {
        const ok = g.roadEndOk(i);
        this.outline(ctx, h.x, h.y, ok ? '#f2f0ea' : 'rgba(238,90,82,0.6)');
        this.label = { x: h.x, y: h.y, parts: [{ text: ok ? G.L('Откуда?', 'From where?') : G.L('Отсюда нельзя', 'Not from here'), bad: !ok }] };
        return;
      }
      if (!this.roadPreview) {
        this.outline(ctx, h.x, h.y, 'rgba(238,90,82,0.6)');
        this.label = { x: h.x, y: h.y, parts: [{ text: G.L('Сюда не проложить', 'Cannot reach here'), bad: true }] };
        return;
      }
      this.outline(ctx, h.x, h.y, '#f2f0ea');
      const n = this.roadPreview.pave.length;
      this.label = { x: h.x, y: h.y, parts: n ? [{ text: n + G.L(' кл.', ' tiles') }].concat(this.costParts(g.roadCostPave(this.roadPreview.pave))) : [{ text: G.L('Дорога уже есть', 'The road is already here') }] };
    },

    // пунктир между мастерской и её ресурсом
    dashLine(ctx, a, b) {
      const W = G.Game.w.W;
      const ax = (a % W) * TS + 8, ay = ((a / W) | 0) * TS + 8, bx = (b % W) * TS + 8, by = ((b / W) | 0) * TS + 8;
      const n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / 3));
      ctx.fillStyle = 'rgba(242,240,234,0.8)';
      for (let j = 0; j <= n; j += 2) ctx.fillRect(Math.round(ax + ((bx - ax) * j) / n), Math.round(ay + ((by - ay) * j) / n), 1, 1);
      this.outline(ctx, b % W, (b / W) | 0, 'rgba(242,240,234,0.7)');
    },

    synOutline(ctx, anchors) {
      const g = G.Game, W = g.w.W;
      for (const a of anchors) {
        const b = g.bldAt.get(a);
        this.outline(ctx, a % W, (a / W) | 0, '#f2d16b', b && G.BUILDINGS[b.t].size === 2 ? 2 : 1);
      }
    },
    outline(ctx, x, y, col, size) {
      ctx.fillStyle = col;
      const X = x * TS, Y = y * TS, S = (size || 1) * TS;
      // уголки в пиксельном стиле
      const L = 4 * (size || 1);
      ctx.fillRect(X, Y, L, 1); ctx.fillRect(X, Y, 1, L);
      ctx.fillRect(X + S - L, Y, L, 1); ctx.fillRect(X + S - 1, Y, 1, L);
      ctx.fillRect(X, Y + S - 1, L, 1); ctx.fillRect(X, Y + S - L, 1, L);
      ctx.fillRect(X + S - L, Y + S - 1, L, 1); ctx.fillRect(X + S - 1, Y + S - L, 1, L);
    },

    // метки «?» и прогресс разведки — в экранных координатах
    drawRegionMarkers(ctx) {
      const g = G.Game, w = g.w, dpr = this.dpr;
      const hoverRid = this.hover && this.hover.x >= 0 && this.hover.y >= 0 && this.hover.x < w.W && this.hover.y < w.H
        ? w.region[this.hover.y * w.W + this.hover.x] : -2;
      const z = Math.max(2, Math.round(this.cam.zoom * 0.7));
      // область, которую сейчас сам разведывает король: глаз вместо «?» и прогресс всегда на виду
      const kingT = g.s.phase === 'play' ? g.autoTarget() : -1;
      const font = (px) => `600 ${Math.round(px * dpr)}px "Rubik", system-ui, sans-serif`;
      const text = (t, x, y, col) => { ctx.textAlign = 'center'; ctx.fillStyle = '#000'; ctx.fillText(t, x + dpr, y + dpr); ctx.fillStyle = col; ctx.fillText(t, x, y); };
      for (const r of w.regions) {
        const ex = g.explorable(r.id), blocked = !ex && g.beyondLimit(r.id), build = !ex && !blocked && g.needsBuild(r.id);
        if (!ex && !blocked && !build) continue;
        let [sx, sy] = this.worldToScreen(r.labelX * TS + 8, r.labelY * TS + 8);
        sx *= dpr; sy *= dpr;
        if (sx < -80 || sy < -80 || sx > this.canvas.width + 80 || sy > this.canvas.height + 80) continue;
        const k = z * dpr;
        ctx.imageSmoothingEnabled = false;
        // рядом мало построек: домик и «есть / нужно»
        if (build) {
          ctx.globalAlpha = hoverRid === r.id ? 1 : 0.6;
          ctx.drawImage(G.SPR.ic_house, Math.round(sx - 4 * k), Math.round(sy - 9 * k), 8 * k, 8 * k);
          ctx.font = font(12);
          text(`${g.nearCount(r.id)}/${g.nearNeed(r.id)}`, sx, sy + 12 * dpr, '#ee7a72');
          continue;
        }
        // за границей разведки: какой уровень главного здания нужен
        if (blocked) {
          ctx.globalAlpha = hoverRid === r.id ? 0.9 : 0.45;
          ctx.font = font(13);
          text(G.roman(g.limitLevelFor(r.id)), sx, sy, '#9a9893');
          continue;
        }
        const bob = Math.round(Math.sin(this.time * 2 + r.id) * 1.5 * dpr);
        const king = kingT === r.id, paid = g.isPaid(r.id);
        const hot = hoverRid === r.id || g.s.target === r.id || king;
        // «!» — в области что-то есть (сундук, реликвия, лагерь, логово)
        const find = w.regionNodes[r.id].some((n) => G.NODES[w.nodes[n].type].find && !g.findUsed(n));
        ctx.globalAlpha = hot ? 1 : paid ? 0.85 : 0.6;
        ctx.drawImage(G.SPR[king ? 'ic_eye' : find ? 'ic_excl' : 'ic_question'], Math.round(sx - 4 * k), Math.round(sy - 9 * k) + bob, 8 * k, 8 * k);
        if (!paid) {
          // ещё не снаряжена: при наведении — чем снарядить
          if (hoverRid === r.id) {
            ctx.globalAlpha = 1;
            this.drawParts(ctx, [{ text: G.L('Снарядить:', 'Supplies:') }].concat(this.costParts(g.supplyOf(r.id))), sx, sy + 20 * dpr, 13, '#f2f0ea', true);
          }
          continue;
        }
        const prog = g.s.progress[r.id], cost = g.exploreCost(r.id);
        const bw = 22 * k, bh = 3 * k;
        const bx = Math.round(sx - bw / 2), by = Math.round(sy + 2 * k);
        ctx.fillStyle = '#000';
        ctx.fillRect(bx - dpr * 2, by - dpr * 2, bw + dpr * 4, bh + dpr * 4);
        ctx.fillStyle = '#3d3d3b';
        ctx.fillRect(bx, by, bw, bh);
        ctx.fillStyle = '#f2f0ea';
        ctx.fillRect(bx, by, Math.round(bw * Math.min(1, prog / cost)), bh);
        if (hot) {
          ctx.font = font(14);
          text(Math.floor(prog) + ' / ' + cost + G.L(' с', ' s'), sx, by + bh + 17 * dpr, '#f2f0ea');
        }
      }
      ctx.globalAlpha = 1;
    },

    // ряд «иконка + текст» в экранных координатах (cx — центр, cy — базовая линия)
    drawParts(ctx, parts, cx, cy, size, color, bg) {
      const dpr = this.dpr, fs = Math.round(size * dpr), is = Math.round(size * dpr * 1.15), gap = Math.round(4 * dpr);
      ctx.font = `600 ${fs}px "Rubik", system-ui, sans-serif`;
      ctx.textAlign = 'left';
      let total = 0;
      const ws = parts.map((p) => {
        const tw = p.text ? ctx.measureText(p.text).width : 0;
        const wdt = (p.icon ? is + (p.text ? 2 * dpr : 0) : 0) + tw;
        total += wdt;
        return wdt;
      });
      total += gap * (parts.length - 1);
      let x = Math.round(cx - total / 2);
      if (bg) {
        const pad = 6 * dpr;
        ctx.fillStyle = 'rgba(10,10,10,0.9)';
        ctx.fillRect(x - pad, cy - fs - pad * 0.6, total + pad * 2, fs + pad * 1.6);
        ctx.fillStyle = '#3a3a38';
        ctx.fillRect(x - pad, cy + pad, total + pad * 2, dpr);
      }
      parts.forEach((p, k) => {
        // синергия — золотая плашка с тёмным текстом, чтобы её было видно сразу
        if (p.good && bg) {
          const pad = 3 * dpr;
          ctx.fillStyle = '#f2d16b';
          ctx.fillRect(x - pad, cy - fs - pad * 0.3, ws[k] + pad * 2, fs + pad * 1.6);
          ctx.fillStyle = '#0b0b0b';
          ctx.fillRect(x - pad, cy + pad * 1.3 - dpr, ws[k] + pad * 2, dpr);
        }
        if (p.icon) {
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(G.SPR[p.icon], x, Math.round(cy - is + 2 * dpr), is, is);
        }
        if (p.text) {
          const tx = x + (p.icon ? is + 2 * dpr : 0);
          if (!bg) { ctx.fillStyle = '#000'; ctx.fillText(p.text, tx + dpr * 1.5, cy + dpr * 1.5); }
          ctx.fillStyle = p.bad ? '#ee7a72' : p.good ? (bg ? '#1a1406' : '#f2d16b') : color;
          ctx.fillText(p.text, tx, cy);
        }
        x += ws[k] + gap;
      });
    },

    drawLabel(ctx) {
      const L = this.label;
      if (!L) return;
      const [sx, sy] = this.worldToScreen((L.x + 0.5) * TS, (L.y + 1) * TS);
      this.drawParts(ctx, L.parts, sx * this.dpr, sy * this.dpr + 22 * this.dpr, 14, '#f2f0ea', true);
    },

    drawFloats(ctx, dt) {
      const dpr = this.dpr;
      for (let k = this.floats.length - 1; k >= 0; k--) {
        const f = this.floats[k];
        f.t += dt;
        if (f.t > f.life) { this.floats.splice(k, 1); continue; }
        let [sx, sy] = this.worldToScreen(f.x, f.y);
        sy += f.vy * f.t;
        ctx.globalAlpha = Math.min(1, 2 * (1 - f.t / f.life));
        if (f.parts) { this.drawParts(ctx, f.parts, sx * dpr, sy * dpr, f.size, f.color, false); continue; }
        ctx.textAlign = 'center';
        ctx.font = `600 ${Math.round(f.size * dpr)}px "Rubik", system-ui, sans-serif`;
        ctx.fillStyle = '#04050a';
        ctx.fillText(f.text, sx * dpr + dpr * 1.5, sy * dpr + dpr * 1.5);
        ctx.fillStyle = f.color;
        ctx.fillText(f.text, sx * dpr, sy * dpr);
      }
      ctx.globalAlpha = 1;
    },

  });
})();
