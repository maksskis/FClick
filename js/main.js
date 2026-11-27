// Запуск, игровой цикл и управление мышью/касанием/клавиатурой
(function () {
  const G = (window.G = window.G || {});
  const R = G.R, TS = G.TILE;

  function boot() {
    G.initSprites();
    const canvas = document.getElementById('world');
    R.init(canvas);

    G.on('world', () => {
      R.setWorld();
      const w = G.Game.w;
      R.cam.zoom = window.innerWidth >= 1100 ? 4 : 3;
      R.centerOnTile(w.hallX, w.hallY + 1);
      G.UI.hideTip();
    });
    G.on('reveal', ({ rid, silent, auto }) => {
      R.buildFog();
      if (silent) return;
      R.revealFx(rid);
      G.Audio.reveal();
      const reg = G.Game.w.regions[rid];
      const nodes = G.Game.w.regionNodes[rid].map((k) => G.Game.w.nodes[k].type);
      const found = [...new Set(nodes)].map((t) => G.NODES[t].name.toLowerCase());
      G.UI.toast(`Открыта область «${reg.name}»${found.length ? ': ' + found.join(', ') : ''}${auto ? ' (дозорные)' : ''}`);
    });
    G.on('tile', (i) => R.redrawTile(i));
    G.on('colonized', () => setTimeout(() => G.UI.askVoyage(true), 900));

    G.Game.s = G.Game.freshState();
    const loaded = G.Game.load();
    if (loaded) {
      G.emit('world');
      offline();
    } else {
      G.Game.newIsland(G.Game.randomSeed());
    }
    G.UI.init();
    G.Prestige.init();
    G.UI.updateSoundBtn();
    G.UI.tick();
    if (G.Game.s.phase === 'voyage') G.Prestige.open('voyage');
    if (!loaded) setTimeout(() => G.UI.toast('Туман окутал остров. Кликайте по нему, чтобы разведать земли.'), 600);

    bindInput(canvas);
    window.addEventListener('resize', () => R.resize());
    window.addEventListener('beforeunload', () => G.Game.save());
    document.addEventListener('visibilitychange', () => { if (document.hidden) G.Game.save(); });
    setInterval(() => G.Game.save(), 15000);

    let last = performance.now(), uiT = 0, acc = 0;
    function frame(now) {
      let dt = (now - last) / 1000;
      last = now;
      if (dt > 0.25) dt = 0.25;
      acc += dt;
      while (acc >= 0.1) { G.Game.update(0.1); acc -= 0.1; }
      G.Game.updatePeople(dt);
      if (!G.Prestige.mode) R.draw(dt);
      uiT += dt;
      if (uiT > 0.2) { uiT = 0; G.UI.tick(); }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
    window.__fclickReady = true;
  }

  // прогресс за время отсутствия (до 2 часов)
  function offline() {
    const g = G.Game;
    if (g.s.phase !== 'play') return;
    const secs = Math.min(7200, Math.floor((Date.now() - (g.s.savedAt || Date.now())) / 1000));
    if (secs < 30) return;
    const before = Object.assign({}, g.s.res);
    for (let k = 0; k < secs; k++) g.update(1);
    const parts = [];
    for (const r of G.RES_ORDER) {
      const d = Math.floor(g.s.res[r] - before[r]);
      if (d > 0) parts.push(`<img class="ic" src="${G.ICON_URL['ic_' + r]}">+${G.fmt(d)}`);
    }
    if (parts.length) setTimeout(() => G.UI.toast(`Пока вас не было (${Math.round(secs / 60)} мин): ${parts.join(' ')}`), 400);
  }

  // ---------- действия по клику на карте
  function clickTile(x, y, cx, cy) {
    const g = G.Game, w = g.w;
    if (x < 0 || y < 0 || x >= w.W || y >= w.H) return;
    const i = y * w.W + x, rid = w.region[i];
    const [wx, wy] = R.screenToWorld(cx, cy);
    if (rid < 0) { R.addFloat(wx, wy, 'Открытое море', { color: '#9a9893', size: 13 }); return; }
    if (!g.s.revealed[rid]) {
      const r = g.exploreClick(rid);
      if (!r.ok) { R.addFloat(wx, wy, 'Слишком далеко', { color: '#9a9893', size: 14 }); G.Audio.error(); return; }
      if (r.crit) {
        R.addFloat(wx, wy - 4, 'КРИТ +' + r.amt, { size: 24, life: 1.3 });
        G.Audio.crit();
      } else {
        R.addFloat(wx, wy, '+' + r.amt, { size: 18 });
        G.Audio.click();
      }
      for (let k = 0; k < (r.crit ? 14 : 5); k++) {
        R.sparks.push({ x: wx + (Math.random() * 8 - 4), y: wy + (Math.random() * 8 - 4), t: 0, life: 0.4 + Math.random() * 0.4, vy: -10 - Math.random() * 20, c: '#f2f0ea' });
      }
      return;
    }
    const tool = R.tool;
    const err = (msg) => { R.addFloat(wx, wy, msg, { color: '#ee7a72', size: 14, life: 1.8 }); G.Audio.error(); };
    if (tool === 'hand') {
      const k = w.nodeAt[i];
      if (k >= 0) {
        const r = g.toggleNode(k);
        if (!r.ok) return err(r.reason + ' — позовите жителя или постройте дом');
        R.addFloat(x * TS + 8, y * TS, r.on ? 'житель за работой' : 'житель свободен', { size: 13, color: r.on ? '#f2f0ea' : '#9a9893' });
        r.on ? G.Audio.assign() : G.Audio.unassign();
        return;
      }
      const b = g.bldAt.get(i);
      if (b && G.BUILDINGS[b.t].worker) {
        const r = g.toggleBuilding(i);
        if (!r.ok) return err(r.reason);
        R.addFloat(x * TS + 8, y * TS, r.on ? 'рабочий на месте' : 'рабочий свободен', { size: 13, color: r.on ? '#f2f0ea' : '#9a9893' });
        r.on ? G.Audio.assign() : G.Audio.unassign();
      }
      return;
    }
    if (tool === 'demolish') {
      const r = g.demolish(i);
      if (!r.ok) return err(r.reason);
      G.Audio.build();
      puff(x, y);
      return;
    }
    if (G.BUILDINGS[tool]) {
      const r = g.build(tool, i);
      if (!r.ok) return err(r.reason);
      G.Audio.build();
      puff(x, y);
    }
  }

  function puff(x, y) {
    for (let k = 0; k < 10; k++) {
      R.sparks.push({ x: x * TS + Math.random() * TS, y: y * TS + 10 + Math.random() * 6, t: 0, life: 0.5 + Math.random() * 0.4, vy: -4 - Math.random() * 8, c: '#9a9893' });
    }
  }

  function paintRoad(x, y) {
    const g = G.Game, w = g.w;
    if (x < 0 || y < 0 || x >= w.W || y >= w.H) return;
    const i = y * w.W + x;
    if (g.roads[i]) return;
    const r = g.build('road', i);
    if (r.ok) { G.Audio.tick(); puff(x, y); }
    return r;
  }

  // ---------- ввод
  function bindInput(canvas) {
    const pointers = new Map();
    let drag = null, pinch = null, lastTile = null;

    canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    canvas.addEventListener('pointerdown', (e) => {
      canvas.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
        drag = null;
        return;
      }
      if (e.button === 2 && G.R.tool !== 'hand') { G.UI.setTool('hand'); drag = null; return; }
      const paint = G.R.tool === 'road' && e.button === 0;
      drag = { x: e.clientX, y: e.clientY, cx: R.cam.x, cy: R.cam.y, moved: false, paint, button: e.button, type: e.pointerType };
      if (paint) {
        const [tx, ty] = R.screenToTile(e.clientX, e.clientY);
        lastTile = tx + ',' + ty;
        drag.first = { tx, ty };
      }
    });

    canvas.addEventListener('pointermove', (e) => {
      if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pinch && pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
        R.zoomAt(mx, my, d / pinch.d);
        R.cam.x -= (mx - pinch.mx) / R.cam.zoom;
        R.cam.y -= (my - pinch.my) / R.cam.zoom;
        R.clampCam();
        pinch = { d, mx, my };
        return;
      }
      const [tx, ty] = R.screenToTile(e.clientX, e.clientY);
      R.hover = { x: tx, y: ty };
      if (drag) {
        const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
        if (!drag.moved && Math.hypot(dx, dy) > (drag.type === 'touch' ? 10 : 6)) {
          drag.moved = true;
          if (drag.paint && drag.first) { paintRoad(drag.first.tx, drag.first.ty); drag.first = null; }
        }
        if (drag.moved) {
          if (drag.paint) {
            const key = tx + ',' + ty;
            if (key !== lastTile) { lastTile = key; paintRoad(tx, ty); }
          } else {
            R.cam.x = drag.cx - dx / R.cam.zoom;
            R.cam.y = drag.cy - dy / R.cam.zoom;
            R.clampCam();
          }
        }
      }
      if (e.pointerType !== 'touch') {
        if (!drag || !drag.moved || drag.paint) G.UI.showTip(() => G.UI.tileTip(R.hover.x, R.hover.y), e.clientX, e.clientY);
        else G.UI.hideTip();
      }
    });

    const end = (e) => {
      pointers.delete(e.pointerId);
      if (pinch) { if (pointers.size < 2) pinch = null; drag = null; return; }
      if (drag && !drag.moved && e.type === 'pointerup' && drag.button === 0) {
        const [tx, ty] = R.screenToTile(e.clientX, e.clientY);
        clickTile(tx, ty, e.clientX, e.clientY);
        const w = G.Game.w;
        const fog = tx >= 0 && ty >= 0 && tx < w.W && ty < w.H && !G.Game.s.revealed[w.region[ty * w.W + tx]];
        if (e.pointerType === 'touch') {
          R.hover = { x: tx, y: ty };
          // при тапах по туману прогресс и так виден на карте — подсказку не показываем
          if (fog) G.UI.hideTip();
          else G.UI.showTip(() => G.UI.tileTip(tx, ty), e.clientX, e.clientY - 40, 1800);
        } else G.UI.showTip(() => G.UI.tileTip(tx, ty), e.clientX, e.clientY);
      }
      drag = null;
    };
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);
    canvas.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch') { R.hover = null; G.UI.hideTip(); } });

    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      R.zoomAt(e.clientX, e.clientY, e.deltaY < 0 ? 1.15 : 1 / 1.15);
    }, { passive: false });

    const keys = {};
    window.addEventListener('keydown', (e) => {
      if (G.Prestige.mode || document.getElementById('modal').classList.contains('show')) {
        if (e.key === 'Escape') G.UI.closeModal();
        return;
      }
      const map = { '1': 'hand', '2': 'road', '3': 'house', '4': 'sawmill', '5': 'mason', '6': 'kitchen', '7': 'mine', '8': 'manor', '9': 'tower', '0': 'obelisk', x: 'demolish', 'ч': 'demolish' };
      const k = e.key.toLowerCase();
      if (map[k]) { G.UI.setTool(map[k]); return; }
      if (e.key === 'Escape') { G.UI.setTool('hand'); return; }
      if (e.key === '+' || e.key === '=') R.zoomAt(R.cssW / 2, R.cssH / 2, 1.2);
      if (e.key === '-' || e.key === '_') R.zoomAt(R.cssW / 2, R.cssH / 2, 1 / 1.2);
      keys[e.code] = true;
    });
    window.addEventListener('keyup', (e) => { keys[e.code] = false; });
    setInterval(() => {
      const sp = 9 / R.cam.zoom;
      let mx = 0, my = 0;
      if (keys.KeyA || keys.ArrowLeft) mx -= sp;
      if (keys.KeyD || keys.ArrowRight) mx += sp;
      if (keys.KeyW || keys.ArrowUp) my -= sp;
      if (keys.KeyS || keys.ArrowDown) my += sp;
      if (mx || my) { R.cam.x += mx; R.cam.y += my; R.clampCam(); }
    }, 16);

    document.getElementById('btn-zoom-in').onclick = () => R.zoomAt(R.cssW / 2, R.cssH / 2, 1.25);
    document.getElementById('btn-zoom-out').onclick = () => R.zoomAt(R.cssW / 2, R.cssH / 2, 1 / 1.25);
    document.getElementById('btn-home').onclick = () => { const w = G.Game.w; R.centerOnTile(w.hallX, w.hallY); };
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
