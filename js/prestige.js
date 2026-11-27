// Экран престижа: паутина навыков на тёмном фоне, где из тумана проступает новый остров
(function () {
  const G = (window.G = window.G || {});
  const $ = (s) => document.querySelector(s);
  const T = G.T;

  const NODE_COLORS = { tree: '#4fa055', stone: '#8d98a6', gold: '#ffd04a', berry: '#ee5a52', fish: '#6fb0ee' };
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);

  const P = (G.Prestige = {
    mode: null, raf: 0, nodes: {}, reveal: 0, t: 0,

    init() {
      this.root = $('#prestige');
      this.bg = $('#pbg');
      this.svg = $('#plines');
      this.nodeWrap = $('#pnodes');
      $('#psail').onclick = () => this.onMain();
      window.addEventListener('resize', () => { if (this.mode) this.layout(); });
      for (const id in G.SKILLS) {
        const s = G.SKILLS[id];
        const b = document.createElement('button');
        b.className = 'skill';
        b.innerHTML = `<img src="${G.ICON_URL['ic_' + s.icon]}" alt=""><span class="lvl"></span>`;
        b.onclick = () => this.buy(id);
        G.UI.bindTip(b, () => this.tip(id));
        this.nodeWrap.appendChild(b);
        this.nodes[id] = b;
      }
    },

    open(mode) {
      this.mode = mode;
      this.root.classList.add('show');
      G.UI.hideTip();
      const g = G.Game;
      this.preview(g.s.nextSeed || g.s.seed);
      this.reveal = 0;
      this.layout();
      this.update();
      cancelAnimationFrame(this.raf);
      let last = performance.now();
      const loop = (now) => {
        const dt = Math.min(0.1, (now - last) / 1000);
        last = now;
        this.drawBg(dt);
        if (this.mode) this.raf = requestAnimationFrame(loop);
      };
      this.raf = requestAnimationFrame(loop);
    },

    close() {
      this.mode = null;
      this.root.classList.remove('show');
      cancelAnimationFrame(this.raf);
      G.UI.hideTip();
    },

    onMain() {
      if (this.mode === 'voyage') {
        G.Audio.reveal();
        G.Game.sail();
        this.close();
        G.UI.toast(`${'<img class="ic" src="' + G.ICON_URL.ic_ship + '">'} Новый остров на горизонте! Остров №${G.Game.s.prestige.islands + 1}`);
      } else this.close();
    },

    buy(id) {
      const r = G.Game.buySkill(id);
      if (r.ok) { G.Audio.coin(); this.update(); }
      else { G.Audio.error(); if (r.reason) G.UI.toast(r.reason, 'bad'); }
      G.UI.refreshTip();
    },

    tip(id) {
      const g = G.Game, s = G.SKILLS[id], lvl = g.skill(id), st = g.skillState(id);
      const cost = lvl < s.max ? G.skillCost(id, lvl) : null;
      let state = '';
      if (st === 'max') state = '<div class="row">Изучено полностью</div>';
      else if (st === 'locked') state = '<div class="row dim">Изучите соседний навык, чтобы открыть</div>';
      else state = `<div class="row ${g.s.prestige.points >= cost ? '' : 'bad'}">Стоимость: <b>${cost}</b> ${'<img class="ic" src="' + G.ICON_URL.ic_star + '">'}</div>`;
      return `<h4>${s.name}</h4><p>${s.desc}</p><div class="row">Уровень: <b>${lvl} / ${s.max}</b></div>${state}`;
    },

    layout() {
      const W = window.innerWidth, H = window.innerHeight;
      const top = 110, bottom = 90;
      const cx = W / 2, cy = top + (H - top - bottom) / 2;
      const unit = Math.min((W - 60) / 7.4, (H - top - bottom) / 6.6, 120);
      this.pos = {};
      for (const id in G.SKILLS) {
        const [x, y] = G.SKILLS[id].pos;
        this.pos[id] = [cx + x * unit, cy + y * unit];
        const b = this.nodes[id];
        b.style.left = this.pos[id][0] + 'px';
        b.style.top = this.pos[id][1] + 'px';
      }
      this.svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
      this.bg.width = Math.round(W / 3); this.bg.height = Math.round(H / 3);
      this.update();
    },

    update() {
      const g = G.Game, p = g.s.prestige;
      $('#ppoints').textContent = p.points;
      $('#pislands').textContent = p.islands;
      $('#psail').textContent = this.mode === 'voyage' ? 'Отплыть к новому острову' : 'Вернуться на остров';
      $('#ptitle').textContent = this.mode === 'voyage' ? 'Путешествие' : 'Паутина навыков';
      let lines = '';
      const done = new Set();
      for (const id in G.SKILLS) {
        const st = g.skillState(id), lvl = g.skill(id), s = G.SKILLS[id];
        const b = this.nodes[id];
        b.className = 'skill ' + st + (lvl > 0 ? ' owned' : '') + (st === 'available' && p.points >= G.skillCost(id, lvl) ? ' afford' : '');
        b.querySelector('.lvl').textContent = st === 'hidden' ? '' : `${lvl}/${s.max}`;
        for (const n of G.SKILL_NEIGHBORS[id]) {
          const key = id < n ? id + '|' + n : n + '|' + id;
          if (done.has(key)) continue;
          done.add(key);
          const sa = g.skillState(id), sb = g.skillState(n);
          if (sa === 'hidden' || sb === 'hidden') continue;
          const la = g.skill(id), lb = g.skill(n);
          const cls = la > 0 && lb > 0 ? 'on' : la > 0 || lb > 0 ? 'half' : 'off';
          const [x1, y1] = this.pos[id], [x2, y2] = this.pos[n];
          lines += `<line class="${cls}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
        }
      }
      this.svg.innerHTML = lines;
      // цель раскрытия острова на фоне зависит от изученных навыков
      let have = 0, total = 0;
      for (const id in G.SKILLS) { have += g.skill(id); total += G.SKILLS[id].max; }
      this.revealTarget = 0.22 + 0.78 * (have / total);
    },

    // остров на фоне
    preview(seed) {
      if (this.pw && this.pw.seed === seed) return;
      const w = G.generateWorld(seed);
      const c = G.makeCanvas(w.W * 4, w.H * 4), ctx = c.getContext('2d');
      for (let y = 0; y < w.H * 4; y++) for (let x = 0; x < w.W * 4; x++) {
        const i = (y >> 2) * w.W + (x >> 2);
        const n = G.hash(x, y, seed);
        if (w.land[i]) ctx.fillStyle = n < 0.03 ? '#45443f' : '#272725';
        else if (w.tiles[i] === G.T.SHALLOW) ctx.fillStyle = n < 0.04 ? '#1d3659' : '#11213b';
        else ctx.fillStyle = n < 0.02 ? '#0f1830' : '#0a1020';
        ctx.fillRect(x, y, 1, 1);
      }
      for (const n of w.nodes) {
        ctx.fillStyle = NODE_COLORS[n.type];
        ctx.fillRect(n.x * 4 + 1, n.y * 4 + 1, 2, 2);
      }
      this.pw = { seed, w, c };
      this.fogC = G.makeCanvas(w.W * 4, w.H * 4);
      // расстояние от ратуши (+ шум) для каждого пикселя — считаем один раз
      const FW = w.W * 4, FH = w.H * 4;
      const cx = w.hallX * 4 + 2, cy = w.hallY * 4 + 2, maxD = Math.hypot(FW, FH) * 0.55;
      this.fogD = new Float32Array(FW * FH);
      for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) {
        this.fogD[y * FW + x] = Math.hypot(x - cx, y - cy) / maxD + (G.noise2(x / 10, y / 10, 7) - 0.5) * 0.35;
      }
    },

    drawBg(dt) {
      this.t += dt;
      const cvs = this.bg, ctx = cvs.getContext('2d');
      const { c } = this.pw;
      this.reveal += ((this.revealTarget || 0.2) - this.reveal) * Math.min(1, dt * 0.7);
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = '#050505';
      ctx.fillRect(0, 0, cvs.width, cvs.height);
      const sc = Math.max(cvs.width / c.width, cvs.height / c.height) * 1.12;
      const dx = (cvs.width - c.width * sc) / 2 + Math.sin(this.t * 0.07) * 6;
      const dy = (cvs.height - c.height * sc) / 2 + Math.cos(this.t * 0.05) * 4;
      ctx.globalAlpha = 0.9;
      ctx.drawImage(c, dx, dy, c.width * sc, c.height * sc);
      ctx.globalAlpha = 1;
      // туман: рваный пиксельный круг, расширяющийся от центра острова
      const fc = this.fogC, fctx = fc.getContext('2d');
      const FW = fc.width, FH = fc.height;
      const img = fctx.createImageData(FW, FH), d = img.data;
      const r = this.reveal + Math.sin(this.t * 0.8) * 0.01;
      const fd = this.fogD;
      for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) {
        const edge = (fd[y * FW + x] - r) / 0.08;
        const o = (y * FW + x) * 4;
        if (edge <= 0) continue;
        const bay = BAYER[(y & 3) * 4 + (x & 3)];
        if (edge < 1 && bay > edge) continue;
        d[o] = 5; d[o + 1] = 5; d[o + 2] = 5; d[o + 3] = 255;
      }
      fctx.putImageData(img, 0, 0);
      ctx.drawImage(fc, dx, dy, c.width * sc, c.height * sc);
      // виньетка
      const grd = ctx.createRadialGradient(cvs.width / 2, cvs.height / 2, cvs.height * 0.2, cvs.width / 2, cvs.height / 2, cvs.width * 0.7);
      grd.addColorStop(0, 'rgba(5,5,5,0.1)');
      grd.addColorStop(1, 'rgba(5,5,5,0.85)');
      ctx.fillStyle = grd;
      ctx.fillRect(0, 0, cvs.width, cvs.height);
    },
  });
})();
