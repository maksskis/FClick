// Экран престижа: паутина навыков на тёмном фоне, где из тумана проступает новый остров
(function () {
  const G = (window.G = window.G || {});
  const $ = (s) => document.querySelector(s);
  const T = G.T;

  const NODE_COLORS = { tree: '#4fa055', stone: '#8d98a6', gold: '#ffd04a', berry: '#ee5a52', fish: '#6fb0ee' };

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
        const dt = Math.max(0, Math.min(0.1, (now - last) / 1000));
        last = Math.max(last, now);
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
        G.UI.toast(`${'<img class="ic" src="' + G.ICON_URL.ic_ship + '">'} ${G.L('Новый остров на горизонте! Остров №', 'A new island on the horizon! Island #')}${G.Game.s.prestige.islands + 1}`);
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
      if (st === 'max') state = `<div class="row">${G.L('Изучено полностью', 'Fully learned')}</div>`;
      else if (st === 'locked') state = `<div class="row dim">${G.L('Изучите соседний навык, чтобы открыть', 'Learn a neighbouring skill to unlock')}</div>`
        + (G.SKILL_ISLANDS(id) ? `<div class="row dim">${G.L(`И нужно колонизировать островов: ${G.SKILL_ISLANDS(id)}`, `Also needs colonized islands: ${G.SKILL_ISLANDS(id)}`)}</div>` : '');
      else if (st === 'gated') state = `<div class="row bad">${G.L(`Откроется после ${G.SKILL_ISLANDS(id)} колонизированных островов (сейчас ${g.s.prestige.islands})`, `Unlocks after ${G.SKILL_ISLANDS(id)} colonized islands (now ${g.s.prestige.islands})`)}</div>`;
      else if (st === 'excluded') state = `<div class="row bad">${G.L(`Выбран другой путь: ${G.SKILLS[s.excl].name}`, `Another path is chosen: ${G.SKILLS[s.excl].name}`)}</div>`;
      else state = `<div class="row ${g.s.prestige.points >= cost ? '' : 'bad'}">${G.L('Стоимость', 'Cost')}: <b>${cost}</b> ${'<img class="ic" src="' + G.ICON_URL.ic_star + '">'}</div>`
        + (g.canSpendSkills() ? '' : `<div class="row dim">${G.L('Изучить можно после колонизации острова', 'Can be learned once the island is colonized')}</div>`);
      const now = lvl > 0 ? `<div class="row">${G.L('Сейчас', 'Now')}: <b>${g.skillNow(id)}</b></div>` : '';
      const ring = G.SKILL_RING[id], mult = G.RING_MULT[ring];
      const isl = G.SKILL_ISLANDS(id);
      const ringTxt = ring ? `<div class="region">${G.L('Кольцо', 'Ring')} ${ring}${mult > 1 && !s.key ? ` · ${G.L('цена', 'cost')} ×${mult}` : ''}${isl ? ` · ${G.L('с острова', 'from island')} ${isl + 1}` : ''}</div>` : '';
      const keyTxt = s.key ? `<div class="row syn"><b>${G.L('Ключевой навык', 'Keystone')}</b> — ${G.L('из пары можно взять только один', 'only one of the pair can be taken')}: ${G.SKILLS[s.excl].name}</div>` : '';
      return `<h4>${s.name}</h4>${ringTxt}<p>${s.desc}</p>${keyTxt}<div class="row">${G.L('Уровень', 'Level')}: <b>${lvl} / ${s.max}</b></div>${now}${state}`;
    },

    layout() {
      const W = window.innerWidth, H = window.innerHeight;
      // паутина размещается по своим реальным границам — между шапкой и кнопкой
      const head = document.querySelector('.p-head').getBoundingClientRect();
      const top = Math.max(110, head.bottom + 18), bottom = 96;
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      for (const id in G.SKILLS) {
        const [x, y] = G.SKILLS[id].pos;
        minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y);
      }
      const unit = Math.min((W - 24) / (maxX - minX + 1), (H - top - bottom) / (maxY - minY + 1.2), 120);
      const size = Math.round(G.clamp(unit * 0.62, 28, 52));
      const icon = size >= 46 ? 32 : size >= 34 ? 24 : 16;
      this.root.style.setProperty('--sk', size + 'px');
      this.root.style.setProperty('--ski', icon + 'px');
      const cx = W / 2 - ((minX + maxX) / 2) * unit;
      const cy = top + (H - top - bottom) / 2 - ((minY + maxY) / 2) * unit - 8;
      this.pos = {};
      for (const id in G.SKILLS) {
        const [x, y] = G.SKILLS[id].pos;
        this.pos[id] = [cx + x * unit, cy + y * unit];
        const b = this.nodes[id];
        b.style.left = this.pos[id][0] + 'px';
        b.style.top = this.pos[id][1] + 'px';
      }
      this.svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.bg.width = Math.round(W * dpr); this.bg.height = Math.round(H * dpr);
      if (this.pw) {
        const w = this.pw.w;
        const ts = Math.max(2, Math.floor(Math.min((W * 0.96) / w.W, (H - top - bottom + 60) / w.H) * dpr));
        if (ts !== this.ts) { this.ts = ts; this.islandC = null; }
        this.ox = Math.round((W * dpr - w.W * ts) / 2);
        this.oy = Math.round((top - 30 + (H - top - bottom + 60) / 2) * dpr - (w.H * ts) / 2);
      }
      this.dirty = true;
      this.update();
    },

    update() {
      const g = G.Game, p = g.s.prestige;
      const can = g.canSpendSkills();
      this.root.classList.toggle('readonly', !can);
      $('#plock').textContent = can ? '' : `${G.L('Навыки изучаются после колонизации острова — откройте все области', 'Skills are learned after the island is colonized: reveal every area')} (${g.revealedCount()} / ${g.w.regions.length})`;
      $('#ppoints').textContent = p.points;
      $('#pislands').textContent = p.islands;
      $('#psail').textContent = this.mode === 'voyage' ? G.L('Отплыть к новому острову', 'Sail to a new island') : G.L('Вернуться на остров', 'Back to the island');
      $('#ptitle').textContent = this.mode === 'voyage' ? G.L('Путешествие', 'Voyage') : G.L('Паутина навыков', 'Skill web');
      $('#ppoints-l').textContent = G.L('очков престижа', 'prestige points');
      $('#pislands-l').textContent = G.L('Колонизировано островов:', 'Islands colonized:');
      const nt = G.islandType(g.s.nextSeed || g.s.seed);
      $('#pnext').textContent = this.mode === 'voyage' ? ' · ' + G.L('следующий остров: ', 'next island: ') + nt.name : '';
      let lines = '';
      const done = new Set();
      for (const id in G.SKILLS) {
        const st = g.skillState(id), lvl = g.skill(id), s = G.SKILLS[id];
        const b = this.nodes[id];
        b.className = 'skill ' + st + (s.key ? ' key' : '') + (lvl > 0 ? ' owned' : '') + (can && st === 'available' && p.points >= G.skillCost(id, lvl) ? ' afford' : '');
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
      this.revealTarget = 0.3 + 0.7 * (have / total);
    },

    // остров на фоне: чёткий силуэт, туман расходится кругом от места высадки
    preview(seed) {
      if (this.pw && this.pw.seed === seed) return;
      this.pw = { seed, w: G.generateWorld(seed) };
      this.islandC = null;
    },

    renderIsland() {
      const w = this.pw.w, ts = this.ts;
      const c = G.makeCanvas(w.W * ts, w.H * ts), ctx = c.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      const land = (x, y) => x >= 0 && y >= 0 && x < w.W && y < w.H && w.land[y * w.W + x];
      const line = Math.max(1, Math.round(ts / 6));
      for (let y = 0; y < w.H; y++) for (let x = 0; x < w.W; x++) {
        const i = y * w.W + x, X = x * ts, Y = y * ts;
        if (!w.land[i]) {
          if (w.distLand[i] <= 2) { ctx.fillStyle = w.distLand[i] === 1 ? '#13243f' : '#0d182c'; ctx.fillRect(X, Y, ts, ts); }
          continue;
        }
        ctx.fillStyle = '#2e2e2b';
        ctx.fillRect(X, Y, ts, ts);
        // кромка берега
        ctx.fillStyle = '#6f8fb5';
        if (!land(x - 1, y)) ctx.fillRect(X, Y, line, ts);
        if (!land(x + 1, y)) ctx.fillRect(X + ts - line, Y, line, ts);
        if (!land(x, y - 1)) ctx.fillRect(X, Y, ts, line);
        if (!land(x, y + 1)) ctx.fillRect(X, Y + ts - line, ts, line);
      }
      // ресурсы — цветные точки, место высадки — палатка
      const dot = Math.max(3, Math.round(ts * 0.45));
      for (const n of w.nodes) {
        ctx.fillStyle = NODE_COLORS[n.type] || '#a98ae6';
        ctx.fillRect(n.x * ts + ((ts - dot) >> 1), n.y * ts + ((ts - dot) >> 1), dot, dot);
      }
      ctx.drawImage(G.SPR.hall1, w.hallX * ts, w.hallY * ts, ts * 2, ts * 2);
      this.islandC = c;
    },

    drawBg(dt) {
      this.t += dt;
      const target = this.revealTarget || 0.2;
      const moving = Math.abs(target - this.reveal) > 0.0005;
      if (!moving && !this.dirty) return; // картинка неподвижна — не перерисовываем
      this.dirty = false;
      this.reveal += (target - this.reveal) * Math.min(1, dt * 2.5);
      if (!this.islandC) this.renderIsland();
      const cvs = this.bg, ctx = cvs.getContext('2d'), W = cvs.width, H = cvs.height;
      const w = this.pw.w, ts = this.ts;
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = '#050505';
      ctx.fillRect(0, 0, W, H);
      // весь остров — приглушённый силуэт с кромкой берега
      ctx.globalAlpha = 0.3;
      ctx.drawImage(this.islandC, this.ox, this.oy);
      ctx.globalAlpha = 1;
      // открытая часть — ярко, внутри круга с мягким краем вокруг места высадки
      const iw = this.islandC.width, ih = this.islandC.height;
      if (!this.maskC || this.maskC.width !== iw || this.maskC.height !== ih) this.maskC = G.makeCanvas(iw, ih);
      const m = this.maskC.getContext('2d');
      m.globalCompositeOperation = 'source-over';
      m.clearRect(0, 0, iw, ih);
      m.drawImage(this.islandC, 0, 0);
      const cx = (w.hallX + 1) * ts, cy = (w.hallY + 1) * ts;
      const maxR = Math.hypot(iw, ih) * 0.62;
      const r = Math.max(2, this.reveal * maxR);
      const g = m.createRadialGradient(cx, cy, r * 0.7, cx, cy, r);
      g.addColorStop(0, 'rgba(0,0,0,1)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      m.globalCompositeOperation = 'destination-in';
      m.fillStyle = g;
      m.fillRect(0, 0, iw, ih);
      ctx.drawImage(this.maskC, this.ox, this.oy);
      // лёгкое затемнение к краям, чтобы паутина читалась
      const veil = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.15, W / 2, H / 2, Math.max(W, H) * 0.65);
      veil.addColorStop(0, 'rgba(5,5,5,0.25)');
      veil.addColorStop(1, 'rgba(5,5,5,0.7)');
      ctx.fillStyle = veil;
      ctx.fillRect(0, 0, W, H);
    },
  });
})();
