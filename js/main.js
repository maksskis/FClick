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
      R.centerOnHall();
      G.UI.hideTip();
    });
    G.on('reveal', ({ rid, silent, auto, finds }) => {
      // пока досчитывается время отсутствия, туман перерисуем один раз в конце
      if (G.offline) { G.offlineReveals = (G.offlineReveals || 0) + 1; return; }
      // «Попутный ветер» открывает области ещё до того, как нарисована карта — туман будет построен вместе с ней
      if (!R.fogC) return;
      R.buildFog();
      if (silent) return;
      R.revealFx(rid);
      G.Audio.reveal();
      const reg = G.Game.w.regions[rid];
      const nodes = G.Game.w.regionNodes[rid].map((k) => G.Game.w.nodes[k].type);
      const found = [...new Set(nodes)].map((t) => G.NODES[t].name.toLowerCase());
      const ic = (n) => `<img class="ic" src="${G.ICON_URL[n]}">`;
      const bonus = finds ? ` · ${G.L('находки', 'finds')}: ${ic('ic_wood')}+${finds} ${ic('ic_stone')}+${finds} ${ic('ic_berries')}+${finds}` : '';
      G.UI.toast(`${G.L('Открыта область', 'Area revealed:')} «${reg.name}»${found.length ? ': ' + found.join(', ') : ''}${bonus}`);
    });
    G.on('tile', (i) => R.redrawTile(i));
    G.on('roadsVisual', () => { if (R.worldC) R.redrawAll(); });
    const ic = (n) => `<img class="ic" src="${G.ICON_URL[n]}">`;
    G.on('arrived', (e) => {
      if (G.offline) return;
      G.Audio.coin();
      G.UI.toast(`${ic('ic_person')} ${e && e.auto ? G.L('Новый житель пришёл сам', 'A new settler came on their own') : G.L('Новый житель прибыл на остров', 'A new settler arrived on the island')}`);
    });
    let hungerToastAt = -1e9;
    G.on('hunger', (on) => {
      // не чаще раза в 30 секунд, даже если еда скачет около нуля
      if (!on || G.offline || performance.now() - hungerToastAt < 30000) return;
      hungerToastAt = performance.now();
      G.UI.toast(`${ic('ic_food')} ${G.L('Еда кончилась: жители голодают и работают вдвое медленнее', 'Out of food: settlers go hungry and work at half speed')}`, 'bad');
    });
    G.on('hallUp', (lvl) => {
      const g = G.Game, w = g.w, un = g.unlocksAt(lvl).map((t) => G.BUILDINGS[t].name.toLowerCase());
      G.Audio.reveal();
      for (const t of w.hallTiles) puff(t % w.W, (t / w.W) | 0);
      G.UI.toast(`${G.L('Главное здание', 'Main building')}: ${g.hallName()} ${G.roman(lvl)}${un.length ? G.L('. Открыто: ', '. Unlocked: ') + un.join(', ') : ''}`);
    });
    const WIN = G.L([
      'Житель спустился по скользким ступеням и нашёл забытую кладовую.',
      'За обвалом в нише лежал истлевший мешок с добром.',
      'Под треснувшей плитой оказался тайник древних поселенцев.',
      'Узкий ход вывел к подземному складу. Факел догорал, но он успел.',
      'В темноте блеснуло что-то. Житель вернулся с полными руками.',
    ], [
      'The settler went down the slippery steps and found a forgotten storeroom.',
      'Behind a rockfall, a rotten sack of goods lay in a niche.',
      'Under a cracked slab was a cache of the ancient settlers.',
      'A narrow passage led to an underground store. The torch was dying, but they made it.',
      'Something glinted in the dark. The settler came back with full hands.',
    ]);
    const LOSE = G.L([
      'Из темноты донёсся гул обвала. Житель не вернулся.',
      'Факел погас на нижнем ярусе. Больше его никто не видел.',
      'Внизу что-то шевельнулось. Утром у входа нашли лишь его шапку.',
      'Житель свернул не в тот коридор и заблудился навсегда.',
      'Вода хлынула из трещины и затопила ход.',
    ], [
      'A rumble of collapse came out of the dark. The settler did not return.',
      'The torch went out on the lower level. Nobody saw the settler again.',
      'Something stirred below. In the morning only a hat was found at the entrance.',
      'The settler took the wrong corridor and was lost forever.',
      'Water burst from a crack and flooded the passage.',
    ]);
    const pick = (a) => a[Math.floor(Math.random() * a.length)];
    G.on('expedition', (e) => {
      const n = G.Game.w.nodes[e.k];
      if (e.ok) {
        const parts = Object.keys(e.loot).map((r) => `<span class="cost">${ic('ic_' + r)}+${e.loot[r]}</span>`).join(' ');
        if (!G.offline) G.Audio.coin();
        G.UI.event({
          title: e.final ? G.L('Катакомбы: сокровищница!', 'Catacombs: the treasury!') : G.L(`Катакомбы · ярус ${e.depth} из ${e.max}`, `Catacombs · level ${e.depth} of ${e.max}`),
          text: e.final ? G.L('Житель дошёл до самого дна и нашёл сокровищницу. Едва он выбрался, своды рухнули — от катакомб остались развалины.', 'The settler reached the very bottom and found the treasury. As soon as they got out, the vaults collapsed, leaving only ruins.')
            : pick(WIN) + (e.roar ? ' ' + G.L('Из глубины донёсся тяжёлый рёв — там кто-то живёт.', 'A heavy roar came from the depths: something lives down there.') : ''),
          loot: parts + (e.relic ? ` <span class="cost">${ic('ic_star')}+1 ${G.L('реликвия', 'relic')}</span>` : ''),
        });
        R.addFloat(n.x * TS + 8, n.y * TS, '', { parts: Object.keys(e.loot).map((r) => ({ icon: 'ic_' + r, text: '+' + e.loot[r] })), size: 17, life: 2 });
      } else {
        if (!G.offline) G.Audio.error();
        const text = e.monster ? G.L('В темноте шевельнулось что-то огромное. Чудовище утащило жителя в глубину.', 'Something huge moved in the dark. The monster dragged the settler into the depths.') : pick(LOSE);
        G.UI.event({ title: G.L(`Катакомбы · ярус ${e.depth} из ${e.max}`, `Catacombs · level ${e.depth} of ${e.max}`), text, loot: `<span class="cost bad">${ic('ic_person')}−1 ${G.L('житель', 'settler')}</span>`, kind: 'bad' });
        R.addFloat(n.x * TS + 8, n.y * TS, G.L('не вернулся', 'lost'), { size: 17, color: '#ee7a72', life: 2 });
      }
    });
    // находки
    G.on('find', (e) => {
      const n = G.Game.w.nodes[e.k], x = n.x * TS + 8, y = n.y * TS;
      const lootParts = (o) => Object.keys(o).map((r) => ({ icon: 'ic_' + r, text: '+' + o[r] }));
      const lootHtml = (o) => Object.keys(o).map((r) => `<span class="cost">${ic('ic_' + r)}+${o[r]}</span>`).join(' ');
      if (e.kind !== 'campStart' && e.kind !== 'lairStart' && e.kind !== 'lairLose') { R.buildStatic(); R.redrawAll(); }
      if (G.offline) return;
      if (e.kind === 'chest') {
        G.Audio.coin(); puff(n.x, n.y);
        R.addFloat(x, y, '', { parts: lootParts(e.loot), size: 17, life: 2.2 });
      } else if (e.kind === 'relic') {
        G.Audio.reveal(); puff(n.x, n.y);
        R.addFloat(x, y, '', { parts: [{ icon: 'ic_star', text: '+' + e.pts }], size: 20, life: 2.4, color: '#ffd04a' });
        G.UI.toast(`${ic('ic_star')} ${G.L(`Реликвия! +${e.pts} очков престижа`, `A relic! +${e.pts} prestige points`)}`);
      } else if (e.kind === 'campStart') {
        G.Audio.tick();
        R.addFloat(x, y, G.L('Король обыскивает лагерь…', 'The king searches the camp…'), { size: 14, life: 1.8 });
      } else if (e.kind === 'camp') {
        G.Audio.coin();
        G.UI.event({ title: e.big ? G.L('Сокровище!', 'A treasure!') : G.L('Заброшенный лагерь', 'Abandoned camp'),
          text: e.big ? G.L('Под истлевшим полом палатки король нашёл тайник.', 'Under the rotten floor of the tent the king found a hidden cache.') : G.L('Король собрал всё полезное, что осталось после прежних хозяев.', 'The king gathered everything useful the old owners left behind.'),
          loot: lootHtml(e.loot) });
        R.addFloat(x, y, '', { parts: lootParts(e.loot), size: 17, life: 2.2 });
      } else if (e.kind === 'lairStart') {
        G.Audio.tick();
        R.addFloat(x, y, G.L('Король идёт зачищать логово…', 'The king goes to clear the lair…'), { size: 14, life: 1.8 });
      } else if (e.kind === 'lairWin') {
        G.Audio.coin(); puff(n.x, n.y);
        G.UI.event({ title: G.L('Логово зачищено!', 'The lair is cleared!'),
          text: G.L('Король выгнал зверей и забрал всё, что они натаскали в нору. Отсюда больше никто не выйдет.', 'The king drove the beasts out and took everything they had dragged into the den. Nothing will come out of here again.'),
          loot: lootHtml(e.loot) });
        R.addFloat(x, y, '', { parts: lootParts(e.loot), size: 17, life: 2.2 });
      } else if (e.kind === 'lairLose') {
        G.Audio.error();
        G.UI.event({ title: G.L('Стая вырвалась!', 'The pack broke out!'), kind: 'bad',
          text: G.L(`Король не справился — из логова выбежали ${G.BAL.wolves} волков. Они бегают и кусают жителей, пока живы. Сторожевые башни бьют их с одного выстрела, а король — с одного удара (клик по волку).`, `The king failed: ${G.BAL.wolves} wolves burst out of the lair. They run around biting settlers as long as they live. Watchtowers kill them with one shot, and so does the king with one blow (click a wolf).`) });
        R.addFloat(x, y - 6, G.L('Волки!', 'Wolves!'), { size: 18, color: '#ee7a72', life: 2 });
      } else if (e.kind === 'campBeast') {
        G.Audio.error();
        G.UI.event({ title: G.L('Зверь в лагере!', 'A beast in the camp!'), kind: 'bad',
          text: G.L('В лагере жил зверь — король его разбудил. Зверь нападёт на жителей поблизости, если рядом нет сторожевой башни.', 'A beast lived in the camp and the king woke it. It will attack settlers nearby unless a watchtower is close.') });
      }
    });
    G.on('shipOut', () => { if (!G.offline) { G.Audio.coin(); G.UI.toast(`${ic('ic_ship')} ${G.L('Вся команда на борту — корабль отплыл', 'The whole crew is aboard: the ship has sailed')}`); } });
    G.on('beast', ({ x, y }) => { if (!G.offline) R.addFloat(x, y - 10, G.L('Зверь!', 'A beast!'), { color: '#ee7a72', size: 15, life: 1.4 }); });
    G.on('beastKill', ({ x, y }) => {
      G.Audio.error();
      R.addFloat(x, y - 8, '', { parts: [{ icon: 'ic_person', text: '−1' }], color: '#ee7a72', size: 16, life: 1.6 });
      for (let k = 0; k < 10; k++) R.sparks.push({ x: x + Math.random() * 8 - 4, y: y + Math.random() * 6 - 3, t: 0, life: 0.5, vy: -8, c: '#ee5a52' });
    });
    G.on('beastShot', ({ x, y, tx, ty }) => {
      G.Audio.tick();
      (R.shots = R.shots || []).push({ x1: tx, y1: ty, x2: x, y2: y - 4, t: 0 });
      R.addFloat(x, y - 10, G.L('Зверь убит', 'Beast shot'), { size: 14, life: 1.4 });
      for (let k = 0; k < 8; k++) R.sparks.push({ x: x + Math.random() * 8 - 4, y: y - 4 + Math.random() * 6, t: 0, life: 0.5, vy: -6, c: '#9a9893' });
    });
    G.on('beastSlain', ({ x, y, kx, ky }) => {
      G.Audio.crit();
      (R.slashes = R.slashes || []).push({ x, y: y - 4, t: 0, flip: x < kx });
      R.addFloat(x, y - 12, G.L('Король сразил зверя!', 'The king slew the beast!'), { size: 15, life: 1.6 });
      for (let k = 0; k < 12; k++) R.sparks.push({ x: x + Math.random() * 10 - 5, y: y - 4 + Math.random() * 6, t: 0, life: 0.6, vy: -10, c: k % 3 ? '#f2d16b' : '#ffffff' });
    });
    G.on('caveGone', (k) => { if (G.offline) { R.buildStatic(); R.redrawAll(); return; } R.collapseFx(k); G.Audio.build(); });
    // чудовище из руин
    G.on('monster', ({ k }) => {
      if (G.offline) return;
      G.Audio.error();
      const n = G.Game.w.nodes[k];
      R.centerOnTile(n.x, n.y);
      G.UI.event({ title: G.L('Чудовище на свободе!', 'The monster is loose!'), kind: 'bad',
        text: G.L('Обрушение разбудило того, кто спал в глубине. Чудовище вырвалось из руин и бежит к морю, сметая всё на пути. Главное здание оно обходит.', 'The collapse woke whatever slept in the depths. The monster burst out of the ruins and runs to the sea, crushing everything in its way. It goes around the main building.') });
    });
    G.on('monsterHit', ({ tile, kills, wrecked }) => {
      const w = G.Game.w, x = tile % w.W, y = (tile / w.W) | 0;
      puff(x, y);
      if (G.offline) return;
      G.Audio.build();
      const parts = [];
      if (wrecked) parts.push({ text: G.L(`−${wrecked} пост.`, `−${wrecked} bld`) });
      if (kills) parts.push({ icon: 'ic_person', text: '−' + kills });
      R.addFloat(x * TS + 8, y * TS, '', { parts, size: 16, color: '#ee7a72', life: 1.8 });
    });
    G.on('monsterGone', ({ kills, wrecked }) => {
      if (G.offline) return;
      G.UI.event({ title: G.L('Чудовище ушло в море', 'The monster went into the sea'), kind: kills || wrecked ? 'bad' : '',
        text: G.L(`С плеском оно скрылось в волнах. Разрушено построек: ${wrecked}, погибло жителей: ${kills}.`, `It vanished into the waves with a splash. Buildings destroyed: ${wrecked}, settlers lost: ${kills}.`) });
    });
    // корабль с причала вернулся (или нет)
    G.on('ship', (e) => {
      const lootHtml = (o) => Object.keys(o).map((r) => `<span class="cost">${ic('ic_' + r)}+${G.fmt(o[r])}</span>`).join(' ');
      if (e.kind === 'pirates') {
        if (!G.offline) G.Audio.error();
        G.UI.event({ title: G.L('Пираты!', 'Pirates!'), kind: 'bad',
          text: G.L(`К причалу подошёл не ваш корабль, а пиратский. Команда (${e.crew} чел.) не вернулась, а пираты унесли половину всех запасов и ушли в море.`, `It was not your ship at the pier but a pirate one. The crew (${e.crew}) never returned, and the pirates took half of all your supplies and sailed away.`),
          loot: Object.keys(e.stolen).map((r) => `<span class="cost bad">${ic('ic_' + r)}−${G.fmt(e.stolen[r])}</span>`).join(' ') });
      } else if (e.kind === 'lost') {
        if (!G.offline) G.Audio.error();
        G.UI.event({ title: G.L('Корабль не вернулся', 'The ship did not return'), kind: 'bad',
          text: G.L('Прошли все сроки, но горизонт пуст. Шторм, рифы или морской змей — никто не узнает.', 'The time is long past, but the horizon is empty. A storm, a reef or a sea serpent: nobody will ever know.'),
          loot: `<span class="cost bad">${ic('ic_person')}−${e.crew}</span>` });
      } else {
        if (!G.offline) G.Audio.coin();
        G.UI.event({ title: G.L('Корабль вернулся!', 'The ship is back!'),
          text: e.dead ? G.L(`Трюм полон, но море взяло своё: не вернулись ${e.dead} из ${e.crew}.`, `The hold is full, but the sea took its toll: ${e.dead} of ${e.crew} did not return.`) : G.L('Вся команда дома, трюм полон добычи.', 'The whole crew is home, and the hold is full of loot.'),
          loot: lootHtml(e.loot) + (e.dead ? ` <span class="cost bad">${ic('ic_person')}−${e.dead}</span>` : '') });
      }
    });
    G.on('colonized', () => setTimeout(() => G.UI.askVoyage(true), 900));

    G.Game.s = G.Game.freshState();
    const loaded = G.Game.load();
    if (loaded) {
      G.emit('world');
      // сбой при досчёте не должен оставлять чёрный экран: игра продолжится без него
      try { offline(); } catch (e) { G.offline = false; console.error('offline', e); }
    } else {
      G.Game.newIsland(G.Game.randomSeed());
    }
    G.UI.init();
    G.Prestige.init();
    G.UI.updateSoundBtn();
    G.UI.tick();
    if (G.Game.s.phase === 'voyage') G.Prestige.open('voyage');
    // вступление — один раз для нового игрока (и после «Новой игры»)
    if (!G.Game.s.intro) setTimeout(() => G.UI.showIntro(), 300);

    bindInput(canvas);
    window.addEventListener('resize', () => { R.resize(); if (document.getElementById('ups').classList.contains('show')) G.UI.placeUps(); });
    window.addEventListener('beforeunload', () => G.Game.save());
    document.addEventListener('visibilitychange', () => { if (document.hidden) G.Game.save(); });
    setInterval(() => G.Game.save(), 15000);

    let last = performance.now(), uiT = 0, acc = 0;
    function frame(now) {
      // первый кадр rAF может прийти с меткой раньше старта — время не должно идти назад
      let dt = Math.max(0, (now - last) / 1000);
      last = Math.max(last, now);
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
    G.offline = true;
    G.offlineReveals = 0;
    try { for (let k = 0; k < secs; k++) g.update(1); } finally { G.offline = false; }
    if (G.offlineReveals) R.buildFog();
    const parts = [];
    if (G.offlineReveals) parts.push(`${G.L('открыто областей', 'areas revealed')}: ${G.offlineReveals}`);
    for (const r of G.RES_ORDER) {
      const d = Math.floor(g.s.res[r] - before[r]);
      if (d > 0) parts.push(`<img class="ic" src="${G.ICON_URL['ic_' + r]}">+${G.fmt(d)}`);
    }
    if (parts.length) setTimeout(() => G.UI.toast(`${G.L('Пока вас не было', 'While you were away')} (${Math.round(secs / 60)} ${G.L('мин', 'min')}): ${parts.join(' ')}`), 400);
  }

  // ---------- действия по клику на карте
  // всплывающие подсказки и числа ручной работы
  const NODE_CHIP = { tree: '#9a6a44', stone: '#cfcdc7', gold: '#ffd04a', platinum: '#d8e8f4', berry: '#ee5a52', fish: '#6fb0ee', crab: '#ee5a52' };
  const fmtHand = (a) => (a >= 10 ? String(Math.round(a)) : String(Math.round(a * 10) / 10));
  const handFloat = (x, y, parts) => R.addFloat(x, y, '', { parts, size: 17, color: '#f2f0ea', life: 1.1 });
  const handSparks = (x, y, c) => { for (let k = 0; k < 4; k++) R.sparks.push({ x: x + Math.random() * 8 - 4, y: y + Math.random() * 6 - 3, t: 0, life: 0.35 + Math.random() * 0.3, vy: -12 - Math.random() * 14, c }); };
  const touchMode = () => G.UI.lastPointer === 'touch';
  const hintFloat = (x, y, what) => {
    R.addFloat(x, y, (touchMode() ? G.L('Удерживайте — ', 'Hold to ') : G.L('Правый клик — ', 'Right-click to ')) + what, { color: '#bdbab2', size: 13, life: 1.6 });
    G.Audio.tick();
  };
  const slowFloat = (x, y) => {
    if (performance.now() - (clickTile.slowAt || 0) > 700) {
      clickTile.slowAt = performance.now();
      R.addFloat(x, y, G.L('Не так быстро!', 'Not so fast!'), { color: '#9a9893', size: 13, life: 0.8 });
    }
  };
  // правый клик рукой (на телефоне — долгое нажатие): поставить или снять жителя на ресурсе, в постройке, отправить в катакомбы
  function assignTile(x, y, cx, cy) {
    const g = G.Game, w = g.w;
    if (x < 0 || y < 0 || x >= w.W || y >= w.H) return false;
    const i = y * w.W + x;
    if (!g.isRevealedTile(i)) return false;
    const [wx, wy] = R.screenToWorld(cx, cy);
    const err = (msg) => { R.addFloat(wx, wy, msg, { color: '#ee7a72', size: 16, life: 1.8 }); G.Audio.error(); };
    const k = w.nodeAt[i];
    if (k >= 0) {
      if (G.NODES[w.nodes[k].type].find) { const r = g.toggleNode(k); if (!r.ok) err(r.reason); return true; }
      const r = g.toggleNode(k);
      if (!r.ok) { err(r.reason); return true; }
      const label = w.nodes[k].type === 'cave' ? G.L('ушёл в катакомбы', 'went into the catacombs') : r.on ? G.L('на работе', 'at work') : G.L('свободен', 'free');
      R.addFloat(x * TS + 8, y * TS - 2, '', { parts: [{ icon: 'ic_person', text: (r.on ? '+ ' : '− ') + label }], size: 18, color: r.on ? '#f2f0ea' : '#bdbab2', life: 1.4 });
      r.on ? G.Audio.assign() : G.Audio.unassign();
      return true;
    }
    const b = g.bldAtTile(i);
    if (b && G.BUILDINGS[b.t].worker) {
      const r = g.toggleBuilding(g.anchorOf(i));
      if (!r.ok) { err(r.reason); return true; }
      R.addFloat(x * TS + 8, y * TS - 2, '', { parts: [{ icon: 'ic_person', text: r.on ? G.L('+ на работе', '+ at work') : G.L('− свободен', '− free') }], size: 18, color: r.on ? '#f2f0ea' : '#bdbab2', life: 1.4 });
      r.on ? G.Audio.assign() : G.Audio.unassign();
      return true;
    }
    return false;
  }

  function clickTile(x, y, cx, cy) {
    const g = G.Game, w = g.w;
    if (x < 0 || y < 0 || x >= w.W || y >= w.H) return;
    const i = y * w.W + x, rid = w.region[i];
    const [wx, wy] = R.screenToWorld(cx, cy);
    // клик рукой по зверю: король бежит на помощь
    const beast = R.tool === 'hand' ? g.beastAt(wx, wy) : null;
    if (beast) {
      if (g.kingAttack(beast)) {
        R.addFloat(beast.x, beast.y - 14, G.L('Король спешит на помощь!', 'The king rushes to help!'), { size: 14, life: 1.4 });
        G.Audio.click();
      }
      return;
    }
    if (rid < 0) { R.addFloat(wx, wy, G.L('Открытое море', 'Open sea'), { color: '#9a9893', size: 13 }); return; }
    if (!g.s.revealed[rid]) {
      const r = g.exploreClick(rid);
      if (!r.ok && r.reason === 'limit') {
        R.addFloat(wx, wy, G.L(`Граница разведки: нужно главное здание ${G.roman(g.limitLevelFor(rid))}`, `Scouting border: needs main building ${G.roman(g.limitLevelFor(rid))}`), { color: '#9a9893', size: 14, life: 1.6 });
        G.Audio.error();
        return;
      }
      if (!r.ok && r.reason === 'build') {
        R.addFloat(wx, wy, G.L(`Нужны постройки рядом: ${g.nearCount(rid)} / ${g.nearNeed(rid)}`, `Needs buildings nearby: ${g.nearCount(rid)} / ${g.nearNeed(rid)}`), { color: '#ee7a72', size: 14, life: 1.8 });
        G.Audio.error();
        return;
      }
      if (!r.ok && r.reason === 'supply') { R.addFloat(wx, wy, r.text, { color: '#ee7a72', size: 15, life: 2 }); G.Audio.error(); return; }
      if (r.ok && r.paid) {
        // снарядили разведку: король идёт к области
        g.kingScout(rid, x, y);
        R.addCostFloat(wx, wy, r.paid);
        R.addFloat(wx, wy - 14, G.L('Разведка снаряжена', 'Scouting supplied'), { size: 15, life: 1.6 });
        G.Audio.coin();
        return;
      }
      if (!r.ok && r.reason === 'walking') {
        // король ещё не дошёл до области: идёт туда, разведка начнётся на месте
        g.kingScout(rid, x, y);
        if (performance.now() - (clickTile.walkAt || 0) > 900) {
          clickTile.walkAt = performance.now();
          R.addFloat(wx, wy, G.L('Король идёт сюда…', 'The king is on his way…'), { color: '#bdbab2', size: 13, life: 1 });
        }
        return;
      }
      if (!r.ok && r.reason === 'fast') {
        // король не успевает за слишком частыми кликами
        if (performance.now() - (clickTile.slowAt || 0) > 700) {
          clickTile.slowAt = performance.now();
          R.addFloat(wx, wy, G.L('Не так быстро!', 'Not so fast!'), { color: '#9a9893', size: 13, life: 0.8 });
        }
        return;
      }
      if (!r.ok) { R.addFloat(wx, wy, G.L('Слишком далеко', 'Too far'), { color: '#9a9893', size: 14 }); G.Audio.error(); return; }
      if (!r.revealed) g.kingScout(rid, x, y);
      if (r.crit) {
        R.addFloat(wx, wy - 4, G.L(`КРИТ −${r.amt} с`, `CRIT −${r.amt} s`), { size: 22, life: 1.3 });
        G.Audio.crit();
      } else {
        R.addFloat(wx, wy, G.L(`−${r.amt} с`, `−${r.amt} s`), { size: 17 });
        G.Audio.click();
      }
      for (let k = 0; k < (r.crit ? 14 : 5); k++) {
        R.sparks.push({ x: wx + (Math.random() * 8 - 4), y: wy + (Math.random() * 8 - 4), t: 0, life: 0.4 + Math.random() * 0.4, vy: -10 - Math.random() * 20, c: '#f2f0ea' });
      }
      return;
    }
    const tool = R.tool;
    const err = (msg) => { R.addFloat(wx, wy, msg, { color: '#ee7a72', size: 16, life: 1.8 }); G.Audio.error(); };
    if (tool === 'hand') {
      // левый клик: собрать ресурс самому, поработать в мастерской, открыть находку, рынок или причал
      const k = w.nodeAt[i];
      if (k >= 0) {
        const type = w.nodes[k].type;
        if (G.NODES[type].find) { const r = g.toggleNode(k); if (!r.ok) err(r.reason); return; }
        if (type === 'cave') return hintFloat(wx, wy, G.L('отправить жителя', 'send a settler'));
        const r = g.gatherClick(k);
        if (!r.ok) return r.reason === 'fast' ? slowFloat(wx, wy) : undefined;
        handFloat(x * TS + 8, y * TS - 2, [{ icon: 'ic_' + r.res, text: '+' + fmtHand(r.amt) }]);
        handSparks(wx, wy, NODE_CHIP[type] || '#f2f0ea');
        G.Audio.click();
        return;
      }
      const b = g.bldAtTile(i);
      if (b && b.t === 'market') { G.Audio.tick(); G.UI.openMarket(i); return; }
      if (b && b.t === 'pier') { G.Audio.tick(); G.UI.openPier(g.anchorOf(i)); return; }
      // пустая земля, дорога или вода — король идёт туда
      if (!b && g.kingGoto(wx, wy)) { G.Audio.tick(); return; }
      if (b && G.BUILDINGS[b.t].recipes) {
        const a = g.anchorOf(i), r = g.workClick(a);
        if (!r.ok) return r.reason === 'fast' ? slowFloat(wx, wy) : err(r.reason);
        if (r.done) {
          handFloat(x * TS + 8, y * TS - 2, Object.keys(r.out).map((res) => ({ icon: 'ic_' + res, text: '+' + r.out[res] * r.done })));
          G.Audio.coin();
        } else G.Audio.click();
        handSparks(wx, wy, b.t === 'forge' ? '#ff9a3c' : b.t === 'mine' ? '#ffd04a' : b.t === 'jeweler' ? '#d8e8f4' : '#f2f0ea');
        return;
      }
      if (b && G.BUILDINGS[b.t].worker) return hintFloat(wx, wy, b.w ? G.L('снять жителя', 'remove the settler') : G.L('поставить жителя', 'place a settler'));
      return;
    }
    if (tool === 'demolish') {
      const r = g.demolish(i);
      if (!r.ok) return err(r.reason);
      G.Audio.build();
      puff(x, y);
      return;
    }
    if (tool === 'road') return roadClick(i, err);
    if (G.BUILDINGS[tool]) {
      const cost = g.costOf(tool);
      const r = g.build(tool, i);
      if (!r.ok) return err(r.reason);
      G.Audio.build();
      puff(x, y);
      if (G.BUILDINGS[tool].size === 2) { puff(x + 1, y); puff(x, y + 1); puff(x + 1, y + 1); }
      R.addCostFloat(x * TS + 8, y * TS + 2, cost);
    }
  }

  // Дорога: клик по началу и концу или протянуть от начала до конца; путь прокладывается сам, потом вопрос «Строить?»
  function roadClick(i, err) {
    if (R.roadPending) return;
    if (R.roadStart < 0) return roadBegin(i, err);
    roadFinish(i, err);
  }

  function roadBegin(i, err) {
    if (!G.Game.roadEndOk(i)) { if (err) err(G.L('Отсюда дорогу не начать', 'A road cannot start here')); return false; }
    R.roadStart = i;
    R.roadPreview = null;
    R.roadPreviewKey = '';
    G.Audio.tick();
    return true;
  }

  // дорога строится сразу, без подтверждения: путь и цена уже видны у курсора
  function roadFinish(i, err) {
    const g = G.Game, w = g.w;
    const res = g.findRoad(R.roadStart, i);
    if (!res) { cancelRoad(); return err(G.L('Сюда дорогу не проложить', 'No road can reach this spot')); }
    if (!res.pave.length) { cancelRoad(); return err(G.L('Дорога здесь уже есть', 'The road is already here')); }
    const r = g.buildRoad(res.pave);
    cancelRoad();
    if (!r.ok) return err(r.reason);
    G.Audio.build();
    for (const t of res.pave) puff(t % w.W, (t / w.W) | 0);
    const last = res.pave[res.pave.length - 1];
    R.addCostFloat((last % w.W) * TS + 8, ((last / w.W) | 0) * TS + 2, r.cost);
  }

  function cancelRoad() {
    R.roadStart = -1;
    R.roadPreview = null;
    R.roadPending = null;
  }
  G.cancelRoad = cancelRoad;

  function updateRoadPreview() {
    if (R.tool !== 'road' || R.roadStart < 0 || R.roadPending || !R.hover) return;
    const w = G.Game.w, h = R.hover;
    if (h.x < 0 || h.y < 0 || h.x >= w.W || h.y >= w.H) { R.roadPreview = null; return; }
    const key = h.y * w.W + h.x;
    if (R.roadPreviewKey === key + ':' + R.roadStart) return;
    R.roadPreviewKey = key + ':' + R.roadStart;
    R.roadPreview = G.Game.findRoad(R.roadStart, key);
  }

  function puff(x, y) {
    for (let k = 0; k < 10; k++) {
      R.sparks.push({ x: x * TS + Math.random() * TS, y: y * TS + 10 + Math.random() * 6, t: 0, life: 0.5 + Math.random() * 0.4, vy: -4 - Math.random() * 8, c: '#9a9893' });
    }
  }

  // ---------- ввод
  function bindInput(canvas) {
    const pointers = new Map();
    let drag = null, pinch = null;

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
      drag = { x: e.clientX, y: e.clientY, cx: R.cam.x, cy: R.cam.y, moved: false, button: e.button, type: e.pointerType };
      G.UI.lastPointer = e.pointerType;
      // на телефоне правого клика нет: удержание пальца рукой ставит или снимает жителя
      if (e.pointerType === 'touch' && R.tool === 'hand') {
        const d0 = drag;
        setTimeout(() => {
          if (drag !== d0 || d0.moved || pinch) return;
          const [tx, ty] = R.screenToTile(d0.x, d0.y);
          if (assignTile(tx, ty, d0.x, d0.y)) {
            d0.long = true;
            try { navigator.vibrate && navigator.vibrate(15); } catch (er) { /* нет вибрации */ }
          }
        }, 450);
      }
      // инструмент «дорога»: зажали на подходящей клетке — тянем дорогу, иначе двигаем карту
      if (R.tool === 'road' && e.button === 0 && !R.roadPending) {
        const w = G.Game.w;
        const [tx, ty] = R.screenToTile(e.clientX, e.clientY);
        const i = ty * w.W + tx;
        if (tx >= 0 && ty >= 0 && tx < w.W && ty < w.H && G.Game.roadEndOk(i)) {
          drag.road = true;
          if (R.roadStart < 0) { roadBegin(i); drag.setStart = true; }
        }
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
        if (!drag.moved && Math.hypot(dx, dy) > (drag.type === 'touch' ? 10 : 6)) drag.moved = true;
        if (drag.moved && !drag.road) {
          R.cam.x = drag.cx - dx / R.cam.zoom;
          R.cam.y = drag.cy - dy / R.cam.zoom;
          R.clampCam();
        }
      }
      updateRoadPreview();
      if (e.pointerType !== 'touch') {
        if (!drag || !drag.moved) G.UI.showTip(() => G.UI.tileTip(R.hover.x, R.hover.y), e.clientX, e.clientY);
        else G.UI.hideTip();
      }
    });

    const end = (e) => {
      pointers.delete(e.pointerId);
      if (pinch) { if (pointers.size < 2) pinch = null; drag = null; return; }
      if (drag && !drag.moved && e.type === 'pointerup' && drag.button === 2) {
        if (R.roadStart >= 0 && !R.roadPending) cancelRoad();
        else if (R.tool !== 'hand') G.UI.setTool('hand');
        else {
          const [tx, ty] = R.screenToTile(e.clientX, e.clientY);
          if (assignTile(tx, ty, e.clientX, e.clientY)) G.UI.showTip(() => G.UI.tileTip(tx, ty), e.clientX, e.clientY);
        }
      }
      // долгое нажатие пальцем уже поставило жителя — обычный тап не нужен
      if (drag && drag.long) { drag = null; return; }
      if (drag && drag.road && drag.moved && e.type === 'pointerup') {
        // протянули дорогу: конец там, где отпустили
        const w = G.Game.w;
        const [tx, ty] = R.screenToTile(e.clientX, e.clientY);
        const [wx, wy] = R.screenToWorld(e.clientX, e.clientY);
        const i = ty * w.W + tx;
        const err = (msg) => { R.addFloat(wx, wy, msg, { color: '#ee7a72', size: 16, life: 1.8 }); G.Audio.error(); cancelRoad(); };
        if (tx < 0 || ty < 0 || tx >= w.W || ty >= w.H || i === R.roadStart) cancelRoad();
        else roadFinish(i, err);
        drag = null;
        return;
      }
      if (drag && drag.setStart && !drag.moved) { drag = null; return; } // начало выбрано — ждём второй клик
      if (drag && !drag.moved && e.type === 'pointerup' && drag.button === 0 && R.kingMark && Math.hypot(e.clientX - R.kingMark.x, e.clientY - R.kingMark.y) < R.kingMark.r) {
        // клик по стрелке у края — к королю
        const kg = G.Game.king; R.cam.x = kg.x; R.cam.y = kg.y; R.clampCam(); G.Audio.tick();
        drag = null;
        return;
      }
      if (drag && !drag.moved && e.type === 'pointerup' && drag.button === 0) {
        const [tx, ty] = R.screenToTile(e.clientX, e.clientY);
        clickTile(tx, ty, e.clientX, e.clientY);
        const w = G.Game.w;
        const fog = tx >= 0 && ty >= 0 && tx < w.W && ty < w.H && !G.Game.s.revealed[w.region[ty * w.W + tx]];
        if (e.pointerType === 'touch') {
          R.hover = { x: tx, y: ty };
          updateRoadPreview();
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
      if (document.getElementById('ups').classList.contains('show') && e.key === 'Escape') { G.UI.closeUps(); return; }
      // открыто окно построек уровня: цифра выбирает постройку, Esc закрывает
      if (G.UI.tierOpen) {
        if (e.key === 'Escape') { G.UI.closeTier(); return; }
        if (/^[1-9]$/.test(e.key)) { G.UI.pickTier(+e.key); return; }
      }
      if (document.getElementById('market').classList.contains('show')) {
        if (e.key === 'Escape') G.UI.closeMarket();
        return;
      }
      if (G.Prestige.mode || document.getElementById('modal').classList.contains('show')) {
        if (e.key === 'Escape') G.UI.closeModal();
        if (e.key === 'Enter') { const b = document.querySelector('#modal.show .btn.primary'); if (b) { e.preventDefault(); b.click(); } }
        return;
      }
      const map = { '1': 'hand', '2': 'road', '3': 'house', m: 'market', 'ь': 'market', k: 'smokehouse', 'л': 'smokehouse', f: 'forge', 'а': 'forge', p: 'pier', 'з': 'pier', g: 'guard', 'п': 'guard', x: 'demolish', 'ч': 'demolish' };
      const k = e.key.toLowerCase();
      const tiers = { '4': 2, '5': 3, '6': 4, '7': 5 };
      if (tiers[k]) { G.UI.toggleTier(tiers[k]); return; }
      // C (С) — к королю
      if (k === 'c' || k === 'с') { const kg = G.Game.king; if (kg) { R.cam.x = kg.x; R.cam.y = kg.y; R.clampCam(); } return; }
      if (map[k]) { G.UI.setTool(map[k]); return; }
      if (e.key === 'Escape') { if (R.roadStart >= 0) cancelRoad(); else G.UI.setTool('hand'); return; }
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
    document.getElementById('btn-home').onclick = () => R.centerOnHall();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
