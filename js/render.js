// Отрисовка мира: местность, туман, здания, жители, эффекты
(function () {
  const G = (window.G = window.G || {});
  const T = G.T, TS = 16;

  const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const C = {
    deep: hex('#0a1020'), deep2: hex('#0f1830'), deep3: hex('#080d1a'),
    sh: hex('#11213b'), sh2: hex('#162a4a'), sh3: hex('#1d3659'), foam: hex('#5d7a99'),
    sand: hex('#4b4232'), sand2: hex('#554b39'), sand3: hex('#3f3729'), wet: hex('#353025'),
    grass: hex('#1b281b'), grass2: hex('#213121'), grass3: hex('#172217'), blade: hex('#2c4229'), flower: hex('#d8d4c8'),
    forest: hex('#141f15'), forest2: hex('#18251a'), forest3: hex('#0f1810'),
    hill: hex('#2a2a2f'), hill2: hex('#323238'), hill3: hex('#202025'), pebble: hex('#3d3d45'),
    mount: hex('#202026'), mount2: hex('#27272e'),
    road: hex('#3b352d'), road2: hex('#2c2722'), road3: hex('#4a443b'),
  };
  // туман: обычный и «изучаемый» (соседний)
  const FOG = [hex('#04050a'), hex('#07080f'), hex('#0b0c16')];
  const FOGX = [hex('#0b0d17'), hex('#10131f'), hex('#161a2b')];
  const FOG_BORDER = hex('#2a3050');
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);

  const R = (G.R = {
    canvas: null, ctx: null, dpr: 1,
    cam: { x: 0, y: 0, zoom: 3 },
    staticC: null, worldC: null, fogC: null,
    hover: null, // {x, y}
    tool: 'hand',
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
      const w = G.Game.w, W = w.W, H = w.H, seed = w.seed;
      const ctx = this.staticC.getContext('2d');
      const img = ctx.createImageData(W * TS, H * TS);
      const d = img.data, PW = W * TS;
      const tileAt = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? T.DEEP : w.tiles[y * W + x]);
      const isWater = (t) => t === T.DEEP || t === T.SHALLOW;
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          const t = w.tiles[y * W + x];
          const wl = isWater(tileAt(x - 1, y)), wr = isWater(tileAt(x + 1, y));
          const wu = isWater(tileAt(x, y - 1)), wd = isWater(tileAt(x, y + 1));
          const ll = !isWater(tileAt(x - 1, y)), lr = !isWater(tileAt(x + 1, y));
          const lu = !isWater(tileAt(x, y - 1)), ld = !isWater(tileAt(x, y + 1));
          for (let py = 0; py < TS; py++) {
            for (let px = 0; px < TS; px++) {
              const gx = x * TS + px, gy = y * TS + py;
              const n = G.hash(gx, gy, seed);
              let c;
              switch (t) {
                case T.DEEP: {
                  c = C.deep;
                  const wave = (gx + ((gy / 4) | 0) * 7) % 29 < 3 && gy % 4 === 0 && G.hash(gx >> 4, gy >> 2, seed + 3) < 0.35;
                  if (wave) c = C.deep2; else if (n < 0.02) c = C.deep3;
                  break;
                }
                case T.SHALLOW: {
                  c = C.sh;
                  const wave = (gx + ((gy / 3) | 0) * 5) % 19 < 3 && gy % 3 === 0 && G.hash(gx >> 3, gy >> 2, seed + 5) < 0.45;
                  if (wave) c = C.sh2;
                  // пена у берега
                  let e = 99;
                  if (ll) e = Math.min(e, px); if (lr) e = Math.min(e, 15 - px);
                  if (lu) e = Math.min(e, py); if (ld) e = Math.min(e, 15 - py);
                  if (e === 0) c = (px + py) % 2 === 0 ? C.foam : C.sh3;
                  else if (e === 1) c = n < 0.5 ? C.sh3 : C.sh2;
                  else if (e === 2 && n < 0.3) c = C.sh2;
                  break;
                }
                case T.SAND: {
                  c = n < 0.18 ? C.sand2 : n > 0.88 ? C.sand3 : C.sand;
                  let e = 99;
                  if (wl) e = Math.min(e, px); if (wr) e = Math.min(e, 15 - px);
                  if (wu) e = Math.min(e, py); if (wd) e = Math.min(e, 15 - py);
                  if (e === 0) c = C.wet;
                  else if (e === 1 && n < 0.5) c = C.wet;
                  break;
                }
                case T.GRASS: {
                  const patch = G.noise2(gx / 7, gy / 7, seed + 11);
                  c = patch > 0.62 ? C.grass2 : patch < 0.3 ? C.grass3 : C.grass;
                  const nb = G.hash(gx, gy + 1, seed);
                  if (n > 0.965 || nb > 0.965) c = C.blade;
                  if (n > 0.9975) c = C.flower;
                  break;
                }
                case T.FOREST:
                  c = n < 0.2 ? C.forest2 : n > 0.85 ? C.forest3 : C.forest;
                  break;
                case T.HILL:
                  c = n < 0.14 ? C.hill2 : n > 0.9 ? C.hill3 : C.hill;
                  if (n > 0.985) c = C.pebble;
                  break;
                default:
                  c = n < 0.3 ? C.mount2 : C.mount;
              }
              const o = (gy * PW + gx) * 4;
              d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255;
            }
          }
        }
      }
      ctx.putImageData(img, 0, 0);
      // «чистая» земля без декора — под дороги и постройки (вырубка леса)
      this.groundC = G.makeCanvas(W * TS, H * TS);
      this.groundC.getContext('2d').drawImage(this.staticC, 0, 0);

      // декор
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          const i = y * W + x, t = w.tiles[i];
          const hh = G.hash(x, y, seed + 77);
          if (w.nodeAt[i] >= 0) continue;
          if (t === T.FOREST) {
            const spots = hh < 0.5 ? [[0, 1], [8, 3], [3, 6]] : [[5, 0], [0, 5], [9, 6]];
            spots.sort((a, b) => a[1] - b[1]);
            for (const [sx, sy] of spots) ctx.drawImage(G.hash(x + sx, y, seed) < 0.5 ? G.SPR.pine : G.SPR.pineDark, x * TS + sx, y * TS + sy);
          } else if (t === T.MOUNTAIN) {
            ctx.drawImage(G.SPR.mountain[hh < 0.5 ? 0 : 1], x * TS, y * TS);
          } else if (t === T.HILL && hh < 0.3) {
            ctx.drawImage(G.SPR.rocks, x * TS, y * TS);
          }
        }
      }
      // ресурсные точки
      for (const n of w.nodes) ctx.drawImage(G.SPR['node_' + n.type], n.x * TS, n.y * TS);
    },

    redrawAll() {
      const ctx = this.worldC.getContext('2d');
      ctx.clearRect(0, 0, this.worldC.width, this.worldC.height);
      ctx.drawImage(this.staticC, 0, 0);
      const g = G.Game, W = g.w.W;
      const clear = (i) => {
        const x = (i % W) * TS, y = ((i / W) | 0) * TS;
        ctx.clearRect(x, y, TS, TS);
        ctx.drawImage(this.groundC, x, y, TS, TS, x, y, TS, TS);
      };
      for (let i = 0; i < g.roads.length; i++) if (g.roads[i]) { clear(i); this.drawRoad(ctx, i); }
      for (const [i, b] of g.bldAt) { clear(i); this.drawBuilding(ctx, i, b); }
    },

    redrawTile(i) {
      const g = G.Game, w = g.w;
      const ctx = this.worldC.getContext('2d');
      const x = i % w.W, y = (i / w.W) | 0;
      for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w.W || ny >= w.H) continue;
        const j = ny * w.W + nx;
        const b = g.bldAt.get(j);
        const src = g.roads[j] || b ? this.groundC : this.staticC;
        ctx.clearRect(nx * TS, ny * TS, TS, TS);
        ctx.drawImage(src, nx * TS, ny * TS, TS, TS, nx * TS, ny * TS, TS, TS);
        if (g.roads[j]) this.drawRoad(ctx, j);
        if (b) this.drawBuilding(ctx, j, b);
      }
    },

    drawRoad(ctx, i) {
      const g = G.Game, w = g.w, x = i % w.W, y = (i / w.W) | 0;
      const link = (nx, ny) => {
        if (nx < 0 || ny < 0 || nx >= w.W || ny >= w.H) return false;
        const j = ny * w.W + nx;
        return g.roads[j] || g.bldAt.has(j);
      };
      const L = link(x - 1, y), Rr = link(x + 1, y), U = link(x, y - 1), D = link(x, y + 1);
      const inside = (px, py) => {
        if (px >= 4 && px <= 11 && py >= 4 && py <= 11) return true;
        if (L && px < 4 && py >= 4 && py <= 11) return true;
        if (Rr && px > 11 && py >= 4 && py <= 11) return true;
        if (U && py < 4 && px >= 4 && px <= 11) return true;
        if (D && py > 11 && px >= 4 && px <= 11) return true;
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

    drawBuilding(ctx, i, b) {
      const w = G.Game.w, x = i % w.W, y = (i / w.W) | 0;
      ctx.drawImage(G.SPR[b.t], x * TS, y * TS);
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
          const pal = explor[rid] ? FOGX : FOG;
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
              const v = cv * 2.2 - 0.55 + (bay - 0.5) * 0.5;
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
      const z = G.clamp(this.cam.zoom * factor, 1, 6);
      this.cam.zoom = z;
      const [wx2, wy2] = this.screenToWorld(cx, cy);
      this.cam.x += wx - wx2; this.cam.y += wy - wy2;
      this.clampCam();
    },

    // ---------- эффекты
    addFloat(wx, wy, text, opts) {
      opts = opts || {};
      this.floats.push({ x: wx, y: wy, text, t: 0, life: opts.life || 1.1, color: opts.color || '#f2efe6', size: opts.size || 14, vy: opts.vy || -22 });
      if (this.floats.length > 60) this.floats.shift();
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
      this.drawPeople(ctx);

      ctx.drawImage(this.fogC, 0, 0);
      this.drawRevealAnims(ctx, dt);
      this.drawSight(ctx);
      this.drawMist(ctx, dt);
      this.drawSparks(ctx, dt);
      this.drawHover(ctx);

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      this.drawRegionMarkers(ctx);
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

    drawWorkFx(ctx, dt) {
      const g = G.Game, w = g.w;
      // дым из кухни и искры шахты, «!» если нет сырья
      for (const [i, b] of g.bldAt) {
        const x = (i % w.W) * TS, y = ((i / w.W) | 0) * TS;
        if (b.w && !b.stalled && (b.t === 'kitchen' || b.t === 'mine' || b.t === 'sawmill' || b.t === 'mason')) {
          if (Math.random() < dt * 2.5) {
            const sx = b.t === 'kitchen' ? x + 11 : x + 8, sy = b.t === 'kitchen' ? y + 2 : y + 4;
            this.smokes.push({ x: sx, y: sy, t: 0, life: 1.6, c: b.t === 'mine' ? '#e3b341' : '#6b6b78' });
          }
        }
        if (b.w && b.stalled) {
          const bob = Math.sin(this.time * 5) > 0 ? 0 : 1;
          ctx.drawImage(G.SPR.ic_alert, x + 11, y - 3 + bob);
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
        const ti = Math.floor(p.y / TS) * w.W + Math.floor(p.x / TS);
        if (ti < 0 || ti >= w.region.length || !g.s.revealed[w.region[ti]]) continue;
        let frame, tool = null;
        if (p.moving) frame = Math.floor(p.t * 6) % 2;
        else if (p.job) {
          frame = 2 + (Math.floor(p.t * 3.2) % 2);
          if (p.job.kind === 'node') {
            const type = w.nodes[p.job.k].type;
            tool = type === 'tree' ? '#a3a3ae' : type === 'berry' ? '#c0483f' : type === 'fish' ? '#6b4a33' : '#7c7c88';
          } else tool = '#7c7c88';
        } else frame = 0;
        G.drawPerson(ctx, Math.round(p.x), Math.round(p.y), frame, p.flip, tool);
      }
    },

    drawRevealAnims(ctx, dt) {
      const w = G.Game.w;
      for (let k = this.revealAnims.length - 1; k >= 0; k--) {
        const a = this.revealAnims[k];
        a.t += dt;
        if (a.t > 0.9) { this.revealAnims.splice(k, 1); continue; }
        const r = w.regions[a.rid];
        const p = a.t / 0.9;
        ctx.fillStyle = '#0b0d17';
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
        if (!g.explorable(r.id)) continue;
        for (const k of w.regionNodes[r.id]) {
          const n = w.nodes[k];
          ctx.drawImage(G.SPR['node_' + n.type], n.x * TS, n.y * TS);
        }
      }
      ctx.globalAlpha = 1;
    },

    drawMist(ctx, dt) {
      const g = G.Game, w = g.w;
      ctx.fillStyle = '#2a3050';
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
      // подсказка зон для производственных зданий
      const def = G.BUILDINGS[tool];
      if (def && def.near) {
        ctx.fillStyle = 'rgba(242,239,230,0.06)';
        for (const n of w.nodes) {
          if (!def.near.includes(n.type) || !g.isRevealedTile(n.i)) continue;
          ctx.fillRect((n.x - 2) * TS, (n.y - 2) * TS, TS * 5, TS * 5);
          ctx.strokeStyle = 'rgba(242,239,230,0.5)';
          ctx.lineWidth = 1;
          ctx.strokeRect(n.x * TS + 0.5, n.y * TS + 0.5, TS - 1, TS - 1);
        }
      }
      if (!h) return;
      const { x, y } = h;
      if (x < 0 || y < 0 || x >= w.W || y >= w.H) return;
      const i = y * w.W + x, rid = w.region[i];
      if (!g.s.revealed[rid]) {
        if (g.explorable(rid)) {
          ctx.fillStyle = 'rgba(242,239,230,0.07)';
          for (const t of w.regions[rid].tiles) ctx.fillRect((t % w.W) * TS, ((t / w.W) | 0) * TS, TS, TS);
        }
        return;
      }
      if (tool === 'hand') {
        const k = w.nodeAt[i], b = g.bldAt.get(i);
        if (k >= 0 || (b && G.BUILDINGS[b.t].worker)) this.outline(ctx, x, y, '#f2efe6');
        else this.outline(ctx, x, y, 'rgba(242,239,230,0.35)');
      } else if (tool === 'demolish') {
        const can = g.roads[i] || (g.bldAt.has(i) && g.bldAt.get(i).t !== 'hall');
        this.outline(ctx, x, y, can ? '#c0483f' : 'rgba(192,72,63,0.35)');
      } else if (def) {
        const chk = g.canBuild(tool, i);
        ctx.globalAlpha = 0.65;
        if (tool === 'road') {
          ctx.fillStyle = '#3b352d';
          ctx.fillRect(x * TS + 4, y * TS + 4, 8, 8);
        } else ctx.drawImage(G.SPR[tool], x * TS, y * TS);
        ctx.globalAlpha = 1;
        if (!chk.ok) {
          ctx.fillStyle = 'rgba(192,72,63,0.35)';
          ctx.fillRect(x * TS, y * TS, TS, TS);
        }
        this.outline(ctx, x, y, chk.ok ? '#f2efe6' : '#c0483f');
      }
    },

    outline(ctx, x, y, col) {
      ctx.fillStyle = col;
      const X = x * TS, Y = y * TS;
      // уголки в пиксельном стиле
      const L = 4;
      ctx.fillRect(X, Y, L, 1); ctx.fillRect(X, Y, 1, L);
      ctx.fillRect(X + TS - L, Y, L, 1); ctx.fillRect(X + TS - 1, Y, 1, L);
      ctx.fillRect(X, Y + TS - 1, L, 1); ctx.fillRect(X, Y + TS - L, 1, L);
      ctx.fillRect(X + TS - L, Y + TS - 1, L, 1); ctx.fillRect(X + TS - 1, Y + TS - L, 1, L);
    },

    // метки «?» и прогресс разведки — в экранных координатах
    drawRegionMarkers(ctx) {
      const g = G.Game, w = g.w, dpr = this.dpr;
      const hoverRid = this.hover && this.hover.x >= 0 && this.hover.y >= 0 && this.hover.x < w.W && this.hover.y < w.H
        ? w.region[this.hover.y * w.W + this.hover.x] : -1;
      const z = Math.max(1, Math.round(Math.min(this.cam.zoom, 3)));
      for (const r of w.regions) {
        if (!g.explorable(r.id)) continue;
        let [sx, sy] = this.worldToScreen(r.labelX * TS + 8, r.labelY * TS + 8);
        sx *= dpr; sy *= dpr;
        if (sx < -60 || sy < -60 || sx > this.canvas.width + 60 || sy > this.canvas.height + 60) continue;
        const k = z * dpr;
        const bob = Math.round(Math.sin(this.time * 2 + r.id) * 1.5 * dpr);
        const hot = hoverRid === r.id || g.s.target === r.id;
        ctx.globalAlpha = hot ? 1 : 0.55;
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(G.SPR.ic_question, Math.round(sx - 4 * k), Math.round(sy - 10 * k) + bob, 8 * k, 8 * k);
        const prog = g.s.progress[r.id], cost = g.exploreCost(r.id);
        if (prog > 0 || hot) {
          const bw = 30 * k, bh = 4 * k;
          const bx = Math.round(sx - bw / 2), by = Math.round(sy + 2 * k);
          ctx.fillStyle = '#04050a';
          ctx.fillRect(bx - k, by - k, bw + 2 * k, bh + 2 * k);
          ctx.fillStyle = '#2a3050';
          ctx.fillRect(bx, by, bw, bh);
          ctx.fillStyle = '#f2efe6';
          ctx.fillRect(bx, by, Math.round(bw * Math.min(1, prog / cost)), bh);
          if (hot) {
            ctx.font = `${Math.round(11 * dpr)}px "Pixelify Sans", monospace`;
            ctx.textAlign = 'center';
            ctx.fillStyle = '#bdbab2';
            ctx.fillText(Math.floor(prog) + ' / ' + cost, sx, by + bh + 13 * dpr);
          }
        }
      }
      ctx.globalAlpha = 1;
    },

    drawFloats(ctx, dt) {
      const dpr = this.dpr;
      ctx.textAlign = 'center';
      for (let k = this.floats.length - 1; k >= 0; k--) {
        const f = this.floats[k];
        f.t += dt;
        if (f.t > f.life) { this.floats.splice(k, 1); continue; }
        let [sx, sy] = this.worldToScreen(f.x, f.y);
        sy += f.vy * f.t;
        ctx.globalAlpha = Math.min(1, 2 * (1 - f.t / f.life));
        ctx.font = `600 ${Math.round(f.size * dpr)}px "Pixelify Sans", monospace`;
        ctx.fillStyle = '#04050a';
        ctx.fillText(f.text, sx * dpr + dpr * 1.5, sy * dpr + dpr * 1.5);
        ctx.fillStyle = f.color;
        ctx.fillText(f.text, sx * dpr, sy * dpr);
      }
      ctx.globalAlpha = 1;
    },
  });
})();
