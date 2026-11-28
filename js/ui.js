// DOM-интерфейс: ресурсы сверху, панель построек, подсказки, тосты, модальные окна
(function () {
  const G = (window.G = window.G || {});
  const $ = (s) => document.querySelector(s);
  const el = (tag, cls, html) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html !== undefined) e.innerHTML = html;
    return e;
  };
  const icon = (name, cls) => `<img class="ic ${cls || ''}" src="${G.ICON_URL[name]}" alt="">`;
  const resIcon = (r) => icon('ic_' + r);

  const TOOLS = [
    { id: 'hand', key: '1', icon: 'tool_hand', name: G.L('Взаимодействие', 'Interact'), desc: G.L('Клик по ресурсу или мастерской — поставить или снять жителя. Клик по туману — разведка.', 'Click a resource or workshop to place or remove a settler. Click the fog to scout.') },
    { id: 'road', key: '2', icon: 'tool_road' },
    { id: 'house', key: '3', icon: 'house' },
    // 4–7: выпадающие окна построек по уровню главного здания
    { tier: 2, key: '4' },
    { tier: 3, key: '5' },
    { tier: 4, key: '6' },
    { tier: 5, key: '7' },
    { id: 'demolish', key: 'X', icon: 'tool_demolish', name: G.L('Снос', 'Demolish'), desc: G.L('Снести постройку или дорогу. Возвращается половина стоимости.', 'Demolish a building or road. Half the cost comes back.') },
  ];

  // быстрые клавиши-буквы для частых построек
  const LETTERS = { smokehouse: 'K', forge: 'F', market: 'M', pier: 'P', guard: 'G' };
  const TIER_KEY = { 2: '4', 3: '5', 4: '6', 5: '7' };
  const tierList = (lvl) => G.BUILD_ORDER.filter((t) => t !== 'road' && t !== 'house' && (G.BUILDINGS[t].lvl || 1) === lvl);
  const tierOf = (id) => (G.BUILDINGS[id] && id !== 'road' && id !== 'house' ? G.BUILDINGS[id].lvl || 1 : 0);
  G.TOOL_LETTERS = LETTERS;

  // обучающие подсказки: показываются по ситуации, по одной, пока игрок не сделает дело или не закроет
  const nodeOf = (g, type, test) => g.w.nodes.some((n, k) => n.type === type && g.isRevealedTile(n.i) && (!test || test(k)));
  const worked = (g, type) => g.w.nodes.some((n, k) => n.type === type && g.nodeW[k]);
  const offRoad = (g) => [...g.bldAt.values()].some((b) => b.t !== 'hall' && !b.on);
  const WORKSHOPS = ['sawmill', 'mason', 'kitchen', 'smokehouse', 'mine', 'forge'];
  const anySyn = (g) => [...g.bldAt.values()].some((b) => b.on && b.syn > 0);
  // синергия: итог бонуса для n построек рядом
  const synEffect = (sy, n) => {
    const v = Math.round(sy.per * n * 100);
    switch (sy.kind) {
      case 'speed': return G.L(`быстрее на ${v}%`, `${v}% faster`);
      case 'arrive': return G.L(`жители приходят быстрее на ${v}%`, `settlers arrive ${v}% faster`);
      case 'trade': return G.L(`авто-обмен быстрее на ${v}%`, `auto-trade ${v}% faster`);
      case 'loot': return G.L(`добыча плаваний больше на ${v}%`, `${v}% more voyage loot`);
      case 'radius': return G.L(`+${sy.per * n} к радиусу защиты`, `+${sy.per * n} to the guard radius`);
      case 'cap': return G.L(`+${sy.per * n} ${G.plural(sy.per * n, 'место', 'места', 'мест')}`, `+${sy.per * n} ${G.plural(sy.per * n, 'place', 'places')}`);
      case 'scout': return G.L(`+${sy.per * n} с разведки в секунду`, `+${sy.per * n} s of scouting per second`);
    }
    return '';
  };
  G.synEffect = synEffect;
  // партнёр синергии — постройка или ресурс
  const synName = (n) => (G.BUILDINGS[n] ? G.BUILDINGS[n].name : G.NODES[n] ? G.NODES[n].name : n);
  const cap1 = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  // управление: левый клик — сам, правый (на телефоне — удержание) — жители
  const touchUI = () => G.UI && G.UI.lastPointer === 'touch';
  const LMB = () => (touchUI() ? G.L('Тап', 'Tap') : G.L('Клик', 'Click'));
  const RMB = () => (touchUI() ? G.L('Удерживайте', 'Hold') : G.L('Правый клик', 'Right-click'));
  const fmtHand = (a) => (a >= 10 ? String(Math.round(a)) : String(Math.round(a * 10) / 10));
  // плашка синергии: partner === null — описание постройки, строка — синергия работает (с кем), false — нет синергии
  const synBox = (sy, partner) => {
    const names = sy.with.map((n) => `<b>${synName(n)}</b>`).join(G.L(' или ', ' or '));
    const eff = cap1(G.L(sy.ru, sy.en));
    const ic = icon('ic_syn');
    if (partner === null) {
      return `<div class="syn-box"><div class="syn-head">${ic}${G.L('Синергия', 'Synergy')}</div><div class="syn-eff">${eff}</div>
        <div class="syn-how">${G.L('если рядом (вплотную или через клетку)', 'when nearby (adjacent or one tile away)')}: ${names}</div></div>`;
    }
    if (partner) {
      return `<div class="syn-box"><div class="syn-head">${ic}${G.L('Синергия работает', 'Synergy active')}</div><div class="syn-eff">${eff}</div>
        <div class="syn-how">${G.L('рядом', 'next to')}: <b>${partner}</b></div></div>`;
    }
    return `<div class="syn-box off"><div class="syn-head">${ic}${G.L('Синергии нет', 'No synergy')}</div>
      <div class="syn-how">${G.L('Поставьте рядом', 'Place nearby')} ${names}: ${eff.charAt(0).toLowerCase() + eff.slice(1)}</div></div>`;
  };
  const TIPS = [
    { id: 'scout', when: (g) => !g.s.paid.some(Boolean) && g.revealedCount() <= 1, done: (g) => g.s.paid.some(Boolean),
      ru: 'Кликните по туману со знаком «?» рядом с лагерем — король снарядит разведку. Она стоит еды.', en: 'Click the fog with a «?» next to the camp: the king will set out to scout. It costs food.' },
    { id: 'berry', when: (g) => nodeOf(g, 'berry') && !worked(g, 'berry'), done: (g) => worked(g, 'berry'),
      ru: 'Поставьте жителя на ягодный куст — кликните по нему правой кнопкой (на телефоне — удерживайте палец). Левый клик — собрать ягоды самому.', en: 'Put a settler on a berry bush: right-click it (on a phone, hold your finger). A left click gathers berries yourself.' },
    { id: 'tree', when: (g) => g.s.tips.berry && nodeOf(g, 'tree') && !worked(g, 'tree'), done: (g) => worked(g, 'tree'),
      ru: 'Дерево нужно для домов и разведки: поставьте жителя на рощу.', en: 'Wood is needed for houses and scouting: put a settler on a grove.' },
    { id: 'gather', when: (g) => g.s.tips.berry && !(g.s.stats.gathered > 0), done: (g) => g.s.stats.gathered > 0,
      ru: 'Работайте и сами: левый клик по ресурсу собирает его, по мастерской — ускоряет её работу. Правый клик ставит жителей.', en: 'Work yourself too: a left click on a resource gathers it, on a workshop it speeds up the work. A right click places settlers.' },
    { id: 'noderoad', when: (g) => g.w.nodes.some((n, k) => g.nodeW[k] && !g.connected(n.i)), done: (g) => g.w.nodes.some((n, k) => g.nodeW[k] && g.connected(n.i)),
      ru: 'Житель стоит, но ничего не добывает: проведите дорогу от главного здания к ресурсу (клавиша 2).', en: 'The settler gathers nothing: lead a road from the main building to the resource (key 2).' },
    { id: 'house', when: (g) => g.s.pop + g.s.queue.length >= g.cap && !g.countOf('house'), done: (g) => g.countOf('house') > 0,
      ru: 'Мест больше нет. Постройте дом (клавиша 3) — в нём поселятся новые жители.', en: 'No free places. Build a house (key 3) for new settlers.' },
    { id: 'road', when: offRoad, done: (g) => g.countOf('house') > 0 && !offRoad(g),
      ru: 'Проведите дорогу от главного здания к постройке (клавиша 2) — без дороги она не работает.', en: 'Lead a road from the main building to the building (key 2): without a road it does not work.' },
    { id: 'kingwalk', when: (g) => g.s.target >= 0 && g.isPaid(g.s.target) && !g.kingAt(g.s.target), done: (g) => g.revealedCount() >= 4,
      ru: 'Король разведывает, только когда стоит у области — издалека он не видит. Пока он идёт, клики не помогают. Стрелка у края экрана покажет короля (клавиша C).', en: 'The king scouts only while standing next to the area: he can\'t see from afar. While he walks, clicks don\'t help. An arrow at the screen edge shows the king (key C).' },
    { id: 'nearbuild', when: (g) => g.w.regions.some((r) => g.needsBuild(r.id)), done: (g) => g.w.regions.some((r) => r.hops >= 2 && g.s.revealed[r.id]),
      ru: 'Дальние области открываются, только если рядом с ними стоят постройки (дома, мастерские, башни). Домик на туманной области показывает: сколько есть / сколько нужно.', en: 'Farther areas open only when buildings (houses, workshops, towers) stand near them. The house sign on a fogged area shows how many there are / are needed.' },
    { id: 'border', when: (g) => g.s.hallLvl === 1 && !g.w.regions.some((r) => g.explorable(r.id)) && g.w.regions.some((r) => g.beyondLimit(r.id)), done: (g) => g.s.hallLvl >= 2,
      ru: 'Дальше разведчики не пойдут: граница — 2 шага от лагеря. Улучшите главное здание кнопкой слева внизу.', en: 'The scouts go no further: the border is 2 steps from the camp. Upgrade the main building (bottom left).' },
    { id: 'hall', when: (g) => g.s.hallLvl === 1 && g.canAfford(g.costOfHall()), done: (g) => g.s.hallLvl >= 2,
      ru: 'Можно улучшить главное здание (кнопка слева внизу): откроются мастерские и дальние области.', en: 'You can upgrade the main building (bottom left): it unlocks workshops and farther areas.' },
    { id: 'chest', when: (g) => nodeOf(g, 'chest', (k) => !g.findUsed(k)), done: (g) => nodeOf(g, 'chest', (k) => g.findUsed(k)),
      ru: 'Найден сундук! Кликните по нему рукой, чтобы открыть.', en: 'A chest! Click it with the hand to open it.' },
    { id: 'relic', when: (g) => nodeOf(g, 'relic', (k) => !g.findUsed(k)), done: (g) => nodeOf(g, 'relic', (k) => g.findUsed(k)),
      ru: 'На острове лежит реликвия — подберите её кликом: она даёт очки престижа.', en: 'A relic lies on the island: pick it up with a click, it gives prestige points.' },
    { id: 'camp', when: (g) => nodeOf(g, 'camp', (k) => !g.findUsed(k)), done: (g) => nodeOf(g, 'camp', (k) => g.findUsed(k)),
      ru: 'Заброшенный лагерь: кликните — король обыщет его. Там бывает сокровище… или зверь.', en: 'An abandoned camp: click it and the king will search it. There may be treasure… or a beast.' },
    { id: 'lair', when: (g) => nodeOf(g, 'lair', (k) => g.guardedTile(g.w.nodes[k].i) === null), done: (g) => nodeOf(g, 'lair', (k) => g.guardedTile(g.w.nodes[k].i) !== null),
      ru: 'Логово зверей! Король может зачистить его — кликните по логову: удача — богатая добыча, неудача — стая из 10 волков. Или поставьте рядом сторожевую башню с жителем.', en: 'A beast lair! The king can clear it: click the lair. Success brings rich loot, failure releases a pack of 10 wolves. Or build a watchtower with a settler next to it.' },
    { id: 'wolves', when: (g) => g.beasts.some((b) => b.wolf), done: (g) => (g.s.stats.beasts || 0) >= 3,
      ru: 'Волки! Жители рядом прячутся в домах, и пока волки живы, работа идёт вдвое медленнее. Кликайте по волкам — король сразит каждого с одного удара, башни тоже стреляют.', en: 'Wolves! Settlers nearby hide in houses, and while wolves live all work is half as fast. Click the wolves: the king slays each with one blow, towers shoot too.' },
    { id: 'beast', when: (g) => g.beasts.length > 0, done: (g) => (g.s.stats.beasts || 0) > 0,
      ru: 'Зверь напал на жителей! Кликните по нему — король прибежит и сразит его одним ударом.', en: 'A beast attacks your settlers! Click it and the king will run over and slay it with one blow.' },
    { id: 'guardw', when: (g) => [...g.bldAt.values()].some((b) => b.t === 'guard' && b.on && !b.w), done: (g) => g.guards().length > 0,
      ru: 'Башня пустует: кликните по ней правой кнопкой (на телефоне — удерживайте), чтобы поставить стражника. Без жителя она не защищает.', en: 'The tower is empty: right-click it (on a phone, hold) to place a guard. Without a settler it protects nobody.' },
    { id: 'syn', when: (g) => g.countOf('house') >= 1 && g.s.pop >= 6, done: anySyn,
      ru: 'Синергия: мастерская рядом со своим ресурсом работает быстрее — лесопилка у рощи, каменотёс у глыбы, кухня у ягодника. Дом рядом с домом ускоряет приход жителей. Золотая искра на постройке — синергия работает.', en: 'Synergy: a workshop next to its resource works faster: a sawmill by a grove, a stonecutter by a boulder, a kitchen by a berry bush. A house next to a house speeds up arrivals. A gold sparkle on a building means its synergy works.' },
    { id: 'workshop', when: (g) => g.s.hallLvl >= 2 && !WORKSHOPS.some((t) => g.countOf(t)), done: (g) => WORKSHOPS.some((t) => g.countOf(t)),
      ru: 'Мастерские — в меню 4: лесопилка делает доски из дерева, кухня у ягодника — варенье. Ставьте их рядом с ресурсом.', en: 'Workshops are in menu 4: the sawmill makes planks, the kitchen by a berry bush makes jam. Place them next to a resource.' },
    { id: 'recipe', when: (g) => g.countOf('kitchen') + g.countOf('smokehouse') >= 1, done: (g) => g.countOf('kitchen') + g.countOf('smokehouse') >= 3,
      ru: 'Мастерская делает то, рядом с чем стоит: кухня у ягодника — варенье, у рыбного места — обеды; коптильня у рыбы — копчёную рыбу, у крабовой отмели — крабовые палочки.', en: 'A workshop makes what it stands by: a kitchen by berries makes jam, by fish — meals; a smokehouse by fish smokes fish, by a crab shoal — crab sticks.' },
    { id: 'crab', when: (g) => g.s.hallLvl >= 2 && nodeOf(g, 'crab') && !worked(g, 'crab'), done: (g) => worked(g, 'crab'),
      ru: 'Крабовая отмель: коптильня рядом делает из крабов палочки (5 еды), а кухня у рыбного места — обеды из рыбы и палочек (9 еды, жители от них работают быстрее).', en: 'A crab shoal: a smokehouse next to it makes crab sticks (5 food), and a kitchen by fish cooks meals from fish and sticks (9 food, they make settlers work faster).' },
    { id: 'market', when: (g) => g.countOf('market') > 0, done: () => false,
      ru: 'Кликните по рынку — откроется обмен. У каждого рынка свои настройки, а рядом с ресурсом рынок обменивает его выгоднее и без комиссии.', en: 'Click the market to open trading. Every market has its own settings, and next to a resource it trades that resource better and fee-free.' },
    { id: 'platinum', when: (g) => g.s.hallLvl >= 3 && nodeOf(g, 'platinum') && !worked(g, 'platinum'), done: (g) => worked(g, 'platinum'),
      ru: 'Платина — у гор. Без неё не построить Ратушу, Цитадель и кузницу: поставьте жителя на платиновую жилу и проведите к ней дорогу.', en: 'Platinum lies by the mountains. Without it there is no Town hall, Citadel or forge: put a settler on a platinum vein and lead a road to it.' },
    { id: 'forge', when: (g) => g.s.hallLvl >= 3 && !g.countOf('forge'), done: (g) => g.countOf('forge') > 0,
      ru: 'Кузница (меню 5) ставится рядом с шахтой, лесопилкой или каменотёсом и делает инструменты из их товара. Инструменты нужны для Ратуши.', en: 'The forge (menu 5) stands next to a mine, sawmill or stonecutter and makes tools from their goods. Tools are needed for the Town hall.' },
    { id: 'caves', when: (g) => g.s.hallLvl >= 2 && nodeOf(g, 'cave', (k) => !g.caveGone(k)), done: (g) => (g.s.exp || []).length > 0 || g.s.stats.caves > 0,
      ru: 'Катакомбы: правый клик отправляет жителя вниз за добычей. Чем глубже, тем богаче — но житель может не вернуться.', en: 'Catacombs: a right click sends a settler down for loot. The deeper, the richer, but the settler may not come back.' },
    { id: 'pier', when: (g) => g.countOf('pier') > 0, done: (g) => (g.s.stats.ships || 0) > 0,
      ru: 'Причал: кликните по нему и выберите команду. Корабль дождётся, пока все сядут, уйдёт за горизонт и вернётся с добычей — или не вернётся.', en: 'The pier: click it and choose a crew. The ship waits until everyone is aboard, sails beyond the horizon and returns with loot, or never returns.' },
    { id: 'tier4', when: (g) => g.s.hallLvl >= 4 && !['joinery', 'carver', 'jeweler'].some((t) => g.countOf(t)), done: (g) => ['joinery', 'carver', 'jeweler'].some((t) => g.countOf(t)),
      ru: 'Ратуша открыла мастерские IV уровня (меню 6): столярня у лесопилки делает балки, камнерезня у каменотёса — колонны, ювелир у платины — украшения. Они нужны для Цитадели и обелиска.', en: 'The Town hall unlocked level IV workshops (menu 6): a joinery by a sawmill makes beams, a carver by a stonecutter — columns, a jeweler by platinum — jewels. They are needed for the Citadel and the obelisk.' },
    { id: 'obelisk', when: (g) => g.s.hallLvl >= 5 && !g.countOf('obelisk'), done: (g) => g.countOf('obelisk') > 0,
      ru: 'Обелиск (меню 7) ставится рядом с главным зданием и даёт +30% престижа при отплытии.', en: 'The obelisk (menu 7) stands next to the main building and gives +30% prestige when you sail.' },
    { id: 'voyage', when: (g) => !!g.s.colonized, done: (g) => g.s.prestige.islands > 0,
      ru: 'Остров открыт! Соберите запас для корабля (кнопка «Путешествие» сверху покажет, чего не хватает) и отплывайте — престиж откроет навыки.', en: 'The island is revealed! Gather the ship stores (the Voyage button at the top shows what is missing) and sail: prestige unlocks skills.' },
    { id: 'skills', when: (g) => g.s.prestige.islands > 0 && g.s.prestige.points > 0 && Object.keys(g.s.prestige.skills).length <= 1, done: (g) => Object.keys(g.s.prestige.skills).length > 1,
      ru: 'Паутина навыков (звезда сверху): дальние кольца открываются после 2, 4 и 6 островов, а на концах веток — пары ключевых навыков: можно взять только один из двух.', en: 'The skill web (the star at the top): far rings unlock after 2, 4 and 6 islands, and the branch tips hold keystone pairs: only one of each pair can be taken.' },
    { id: 'ups', when: (g) => g.s.hallLvl >= 2 && g.upsAffordable() > 0 && !Object.keys(g.s.up).length, done: (g) => Object.keys(g.s.up).length > 0,
      ru: 'Улучшения города (шестерёнка справа внизу) ускоряют добычу, мастерские и разведку короля.', en: 'Town upgrades (the gear, bottom right) speed up gathering, workshops and the king.' },
  ];

  const UI = (G.UI = {
    tipFn: null, tipEl: null, tipTimer: 0,
    chips: {},

    init() {
      this.tipEl = $('#tooltip');
      this.hintEl = el('div', '');
      this.hintEl.id = 'hint';
      document.body.appendChild(this.hintEl);
      this.hintEl.addEventListener('click', (e) => {
        if (!e.target.closest('.hint-x')) return;
        const id = this.hintEl.dataset.id;
        if (id) G.Game.s.tips[id] = true;
        this.showHint(null);
      });
      this.buildTop();
      this.buildToolbar();
      this.setTool('hand');
      this.bindMarket();
      setInterval(() => this.refreshTip(), 250);
      G.on('spent', (cost) => {
        for (const r in cost) {
          const c = this.chips[r] && this.chips[r].chip;
          if (!c) continue;
          c.classList.remove('spent');
          void c.offsetWidth;
          c.classList.add('spent');
        }
      });
    },

    // ---------- подсказки
    bindTip(node, fn) {
      node.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'touch') this.showTip(fn, e.clientX, e.clientY); });
      node.addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch') this.moveTip(e.clientX, e.clientY); });
      node.addEventListener('pointerleave', () => this.hideTip());
      node.addEventListener('contextmenu', (e) => e.preventDefault());
      // долгое нажатие на телефоне
      let timer = 0;
      node.addEventListener('touchstart', (e) => {
        const t = e.touches[0];
        timer = setTimeout(() => this.showTip(fn, t.clientX, t.clientY, 2500), 380);
      }, { passive: true });
      node.addEventListener('touchend', () => clearTimeout(timer));
      node.addEventListener('touchmove', () => clearTimeout(timer), { passive: true });
    },
    showTip(fn, x, y, autoHide) {
      this.tipFn = fn;
      const html = fn();
      if (!html) { this.hideTip(); return; }
      this.tipEl.innerHTML = html;
      this.tipEl.classList.add('show');
      this.moveTip(x, y);
      clearTimeout(this.tipTimer);
      if (autoHide) this.tipTimer = setTimeout(() => this.hideTip(), autoHide);
    },
    moveTip(x, y) {
      if (x === undefined) return;
      this.tipX = x; this.tipY = y;
      const t = this.tipEl, r = t.getBoundingClientRect();
      let left = x + 16, top = y + 18;
      if (left + r.width > window.innerWidth - 6) left = x - r.width - 12;
      if (top + r.height > window.innerHeight - 6) top = y - r.height - 12;
      t.style.left = Math.max(6, left) + 'px';
      t.style.top = Math.max(6, top) + 'px';
    },
    hideTip() { this.tipFn = null; if (this.tipEl) this.tipEl.classList.remove('show'); },
    refreshTip() {
      if (!this.tipFn) return;
      const html = this.tipFn();
      if (!html) { this.hideTip(); return; }
      if (this.tipEl.innerHTML !== html) { this.tipEl.innerHTML = html; this.moveTip(this.tipX, this.tipY); }
    },

    costHtml(cost, short) {
      const g = G.Game;
      return Object.keys(cost).map((r) => {
        const ok = g.have(r) >= cost[r];
        return `<span class="cost ${ok ? '' : 'bad'}">${resIcon(r)}${short ? G.fmtShort(cost[r]) : cost[r]}</span>`;
      }).join(' ');
    },

    // ---------- верхняя панель
    buildTop() {
      const wrap = $('#resources');
      wrap.innerHTML = '';
      for (const r of G.TOP_ORDER) {
        const chip = el('div', 'chip res' + (G.RES[r].raw ? '' : ' product'));
        chip.innerHTML = `${resIcon(r)}<span class="v">0</span><span class="rate"></span>`;
        wrap.appendChild(chip);
        this.chips[r] = { chip, v: chip.querySelector('.v'), rate: chip.querySelector('.rate') };
        this.bindTip(chip, () => this.resTip(r));
      }
      const pop = $('#pop');
      pop.innerHTML = `${icon('ic_person')}<span class="v"></span><span class="sub"></span>`;
      pop.classList.add('pop');
      this.bindTip(pop, () => this.popTip());
      const isl = $('#island');
      isl.innerHTML = `${icon('ic_map')}<span class="v"></span>`;
      this.bindTip(isl, () => this.islandTip());

      $('#btn-voyage').innerHTML = icon('ic_ship') + `<span>${G.L('Путешествие', 'Voyage')}</span><span class="n"></span>`;
      $('#btn-voyage').onclick = () => this.askVoyage();
      this.bindTip($('#btn-voyage'), () => this.voyageTip());

      $('#btn-prestige').innerHTML = icon('ic_star') + '<span class="v"></span>';
      $('#btn-prestige').onclick = () => G.Prestige.open('view');
      this.bindTip($('#btn-prestige'), () => G.L(`<h4>Паутина навыков</h4><p>Очки престижа: <b>${G.Game.s.prestige.points}</b>. Навыки действуют на всех островах.</p>`,
        `<h4>Skill web</h4><p>Prestige points: <b>${G.Game.s.prestige.points}</b>. Skills work on every island.</p>`)
        + (G.Game.canSpendSkills() ? '' : `<div class="row dim">${G.L('Изучать можно после колонизации острова. Сейчас — только посмотреть.', 'Skills can be learned once the island is colonized. For now you can only look.')}</div>`));

      $('#btn-sound').onclick = () => {
        G.Game.s.opts.muted = !G.Game.s.opts.muted;
        this.updateSoundBtn();
      };
      this.bindTip($('#btn-sound'), () => G.L(`<h4>Звук</h4><p>${G.Game.s.opts.muted ? 'Выключен' : 'Включён'}. Клик — переключить.</p>`, `<h4>Sound</h4><p>${G.Game.s.opts.muted ? 'Off' : 'On'}. Click to toggle.</p>`));
      $('#btn-help').innerHTML = icon('ic_question');
      this.bindTip($('#btn-help'), () => this.helpTip());
      $('#btn-help').onclick = (e) => this.showTip(() => this.helpTip(), e.clientX, e.clientY, 9000);
      $('#btn-menu').onclick = () => this.openMenu();
      this.bindTip($('#btn-menu'), () => G.L('<h4>Меню</h4><p>Сохранение, язык и новая игра.</p>', '<h4>Menu</h4><p>Saving, language and a new game.</p>'));
    },

    updateSoundBtn() {
      $('#btn-sound').textContent = '♪';
      $('#btn-sound').classList.toggle('off', G.Game.s.opts.muted);
    },

    // еда: общий запас по сытности и разбивка по видам
    foodTip() {
      const g = G.Game, U = G.L('/с', '/s');
      const rows = G.FOOD.map((r) => {
        const rate = g.rates[r] || 0;
        return `<div class="flow ${rate < -0.0005 ? 'out' : 'in'}"><span>${resIcon(r)} ${G.RES[r].name} <span class="dim">×${G.FOOD_VALUE[r]}</span></span><b>${G.fmt(g.s.res[r])}${Math.abs(rate) >= 0.005 ? ` · ${G.fmtRate(rate)}${U}` : ''}</b></div>`;
      }).join('');
      const eat = g.s.pop * g.foodPerResident();
      let extra = `<div class="row">${G.L('Жители едят', 'Settlers eat')}: <b>${eat.toFixed(2)}</b> ${G.L('еды', 'food')}${U}</div>`;
      extra += `<div class="row dim">${G.L('Сначала обеды (они бодрят), потом простую еду — ягоды, рыбу, крабов, — и только когда её нет, варенье, копчёную рыбу и палочки: они нужны для стройки и снаряжения. За жителя платят простой едой, обедами — в последнюю очередь.', 'Meals first (they energize), then simple food (berries, fish, crabs), and only when it runs out jam, smoked fish and sticks: they are needed for building and supplies. Settlers are paid for with simple food first, meals last.')}</div>`;
      extra += `<div class="row ${g.fed > 0.05 ? '' : 'dim'}">${G.L('Сытость (доля обедов)', 'Fed (share of meals)')}: <b>${Math.round(g.fed * 100)}%</b> → ${G.L('работа', 'work')} +${Math.round(g.fedBonus() * g.fed * 100)}%</div>`;
      if (g.shipKeep()) extra += `<div class="row dim">${G.L('Запас для корабля: нужное для отплытия количество каждой еды не едят, пока есть другая', 'Ship stores: the amount of each food needed to sail is kept while there is other food')}</div>`;
      if (g.hungry) extra += `<div class="row bad">${G.L('Голод: еды нет, все работают вдвое медленнее', 'Hunger: no food, everyone works at half speed')}</div>`;
      return `<h4>${resIcon('food')} ${G.RES.food.name}</h4><p>${G.RES.food.desc}</p>
        <div class="row">${G.L('Всего', 'Total')}: <b>${Math.floor(g.foodTotal())}</b> ${G.L('еды', 'food')} · ${G.L('итого', 'total')} <b>${G.fmtRate(g.foodRate())}${U}</b></div>
        <div class="flows"><div class="ft">${G.L('Виды еды · сытность', 'Kinds of food · value')}</div>${rows}</div>${extra}`;
    },
    // изделия: балки, колонны, украшения — одной плашкой
    goodsTip() {
      const g = G.Game, U = G.L('/с', '/s');
      const rows = G.GOODS.map((r) => {
        const rate = g.rates[r] || 0;
        return `<div class="flow ${rate < -0.0005 ? 'out' : 'in'}"><span>${resIcon(r)} ${G.RES[r].name}</span><b>${G.fmt(g.s.res[r])}${Math.abs(rate) >= 0.005 ? ` · ${G.fmtRate(rate)}${U}` : ''}</b></div>`;
      }).join('');
      return `<h4>${resIcon('goods')} ${G.RES.goods.name}</h4><p>${G.RES.goods.desc}</p><div class="flows">${rows}</div>`;
    },
    resTip(r) {
      if (r === 'food') return this.foodTip();
      if (r === 'goods') return this.goodsTip();
      const g = G.Game, def = G.RES[r];
      const rate = g.rates[r] || 0;
      const fl = g.flows[r] || {};
      const rows = Object.keys(fl).map((label) => ({ label, ...fl[label] })).sort((a, b) => b.rate - a.rate);
      const line = (e) => `<div class="flow ${e.rate < 0 ? 'out' : 'in'}"><span>${e.label}${e.n > 1 ? ' ×' + e.n : ''}</span><b>${G.fmtRate(e.rate)}${G.L('/с', '/s')}</b></div>`;
      const inc = rows.filter((e) => e.rate > 0), out = rows.filter((e) => e.rate < 0);
      let extra = '';
      if (G.FOOD.includes(r)) extra = `<div class="row dim">${G.L('Сытность', 'Food value')}: ${G.FOOD_VALUE[r]}</div>`;
      return `<h4>${resIcon(r)} ${def.name}</h4><p>${def.desc}</p>
        <div class="row">${G.L('Запас', 'Stock')}: <b>${Math.floor(g.s.res[r])}</b> · ${G.L('итого', 'total')} <b>${G.fmtRate(rate)}${G.L('/с', '/s')}</b></div>
        ${inc.length ? `<div class="flows"><div class="ft">${G.L('Приход', 'Income')}</div>${inc.map(line).join('')}</div>` : ''}
        ${out.length ? `<div class="flows"><div class="ft">${G.L('Расход', 'Spending')}</div>${out.map(line).join('')}</div>` : ''}
        ${extra}`;
    },
    popTip() {
      const g = G.Game, q = g.s.queue;
      if (G.lang === 'en') return `<h4>${icon('ic_person')} Settlers</h4>
        <div class="row">Total: <b>${g.s.pop}</b> of ${g.cap} places${q.length ? ` · on the way ${q.length}` : ''}</div>
        <div class="row">Working: <b>${g.workers}</b>, free: <b>${g.idle}</b>${g.s.exp.length ? ` · in catacombs ${g.s.exp.length}` : ''}</div>
        <div class="row">Eating: <b>${(g.s.pop * g.foodPerResident()).toFixed(2)}</b> ${resIcon('food')}/s${g.hungry ? ' · <span class="bad">hunger</span>' : ''}</div>
        <div class="row dim">Places come from the main building and houses with a road. If there is a place, a new settler arrives on their own every ${Math.round(g.autoInterval())} s.</div>
        <p class="dim">More settlers means more prestige when you sail (now ${g.prestigeGain()}).</p>`;
      return `<h4>${icon('ic_person')} Жители</h4>
        <div class="row">Всего: <b>${g.s.pop}</b> из ${g.cap} мест${q.length ? ` · в пути ${q.length}` : ''}</div>
        <div class="row">Работают: <b>${g.workers}</b>, свободны: <b>${g.idle}</b>${g.s.exp.length ? ` · в катакомбах ${g.s.exp.length}` : ''}</div>
        <div class="row">Едят: <b>${(g.s.pop * g.foodPerResident()).toFixed(2)}</b> ${resIcon('food')}/с${g.hungry ? ' · <span class="bad">голод</span>' : ''}</div>
        <div class="row dim">Места дают главное здание и дома с дорогой. Если место есть, новый житель приходит сам раз в ${Math.round(g.autoInterval())} с.</div>
        <p class="dim">Чем больше жителей, тем больше престижа при отплытии (сейчас ${g.prestigeGain()}).</p>`;
    },
    islandTip() {
      const g = G.Game, w = g.w;
      const crit = g.critChance();
      return `<h4>${icon('ic_map')} ${G.L('Остров №', 'Island #')}${g.s.prestige.islands + 1} · ${w.type.name}</h4>
        <div class="row">${G.L('Разведано областей', 'Areas scouted')}: <b>${g.revealedCount()} / ${w.regions.length}</b></div>
        <div class="row">${G.L('Король разведывает сам', 'The king scouts by himself')}: <b>${g.autoRate()}</b> ${G.L('с в секунду', 's per second')}</div>
        <div class="row">${G.L('Клик сокращает разведку на', 'A click saves')} <b>${g.clickPower()} ${G.L('с', 's')}</b>${crit > 0 ? ` · ${G.L('крит', 'crit')} ${Math.round(crit * 100)}% ×${g.critMult()}` : ''}</div>
        <div class="row dim">${G.L(`Не чаще ${G.BAL.clickRate} кликов в секунду — король не успевает.`, `No more than ${G.BAL.clickRate} clicks per second: the king can't keep up.`)}</div>
        ${g.fogDensity() > 1 ? `<div class="row">${G.L('Плотность тумана', 'Fog density')}: <b>×${g.fogDensity().toFixed(1)}</b></div>` : ''}
        <p class="dim">${G.L('Откройте все области, чтобы колонизировать остров.', 'Reveal every area to colonize the island.')}</p>`;
    },
    helpTip() {
      if (G.lang === 'en') return `<h4>How to play</h4>
        <p>• The king scouts the fog by himself. Click the fog to help: each click saves seconds (up to ${G.BAL.clickRate} clicks per second).</p>
        <p>• The “hand” tool: clicking a resource places or removes a settler.</p>
        <p>• Lead roads to resources and buildings: without a road neither a settler on a resource nor a building works. Settlers walk faster on roads.</p>
        <p>• Food is berries, fish, smoked fish and meals (1, 1, 3 and 5). Settlers eat it and come for it.</p>
        <p>• Upgrade the main building with the button at the bottom left: it unlocks new buildings.</p>
        <p>• Catacombs: send a settler inside. They bring loot or die. The danger is different every time.</p>
        <p>• The market by the water: barter resources. The pier: send up to 10 settlers to sea for loot.</p>
        <p>• Workshops go next to a resource and process raw goods. The forge goes anywhere.</p>
        <p>• Road: drag or click a start and an end, and the path lays itself.</p>
        <p>• To sail to a new island, reveal the whole island and gather 100 of every resource.</p>
        <p class="dim">Mouse: drag to move the map, wheel to zoom, RMB / Esc to cancel. Keys 1–0, K, F, M, P, X, WASD. On a phone: two fingers to move and zoom, long press a button for a hint.</p>`;
      return `<h4>Как играть</h4>
        <p>• Король сам разведывает туман. Кликайте по туману, чтобы помочь: клик сокращает время (не чаще ${G.BAL.clickRate} раз в секунду).</p>
        <p>• Инструмент «рука»: клик по ресурсу ставит или снимает жителя.</p>
        <p>• Ведите дороги к ресурсам и постройкам — без дороги не работает ни житель на ресурсе, ни постройка. По дорогам жители ходят быстрее.</p>
        <p>• Еда — это ягоды, рыба, копчёная рыба и обеды (сытность 1, 1, 3 и 5). Жители её едят, за еду их и зовут.</p>
        <p>• Улучшайте главное здание кнопкой слева внизу: оно открывает новые постройки.</p>
        <p>• Катакомбы: отправьте жителя внутрь — он принесёт добычу или погибнет. Опасность каждый раз своя.</p>
        <p>• Рынок у воды — бартер. Причал — отправьте до 10 жителей в плавание за добычей.</p>
        <p>• ${G.L('Мастерские ставятся рядом с ресурсом, и что они делают, зависит от того, у чего стоят. Кузница, столярня и камнерезня — рядом с другими мастерскими.', 'Workshops stand next to a resource, and what they make depends on what they stand by. The forge, joinery and carver stand next to other workshops.')}</p>
        <p>• ${G.L('Дорога: протяните или кликните начало и конец — путь проложится сам.', 'Road: drag, or click the start and the end: the path lays itself.')}</p>
        <p>• ${G.L('Чтобы отплыть к новому острову, откройте весь остров и соберите запас для корабля (наведите на кнопку отплытия).', 'To sail to a new island, reveal the whole island and gather the ship stores (hover the sail button).')}</p>
        <p class="dim">${G.L('Мышь: левый клик — разведка и работа самому, правый — жители, перетаскивание — сдвиг карты, колесо — масштаб, Esc — отмена. Клавиши 1–7, K, F, M, P, G, X, C (к королю), WASD.', 'Mouse: left click scouts and works yourself, right click places settlers, drag moves the map, the wheel zooms, Esc cancels. Keys 1–7, K, F, M, P, G, X, C (to the king), WASD.')}</p>`;
    },

    updateTop() {
      const g = G.Game, s = g.s;
      for (const r of G.TOP_ORDER) {
        const c = this.chips[r];
        const v = r === 'food' ? g.foodTotal() : r === 'goods' ? G.GOODS.reduce((a, x) => a + s.res[x], 0) : s.res[r];
        const vs = G.fmt(v);
        if (c.v.textContent !== vs) c.v.textContent = vs;
        const rate = r === 'food' ? g.foodRate() : r === 'goods' ? G.GOODS.reduce((a, x) => a + (g.rates[x] || 0), 0) : g.rates[r] || 0;
        const rs = Math.abs(rate) >= 0.005 ? G.fmtRate(rate) : '';
        if (c.rate.textContent !== rs) { c.rate.textContent = rs; c.rate.classList.toggle('neg', rate < 0); }
        if (!G.RES[r].raw || r === 'platinum') {
          const show = v >= 0.01 || (r === 'platinum' && s.hallLvl >= 3) || (r === 'goods' ? G.GOODS.some((x) => this.hasProducer(x)) : this.hasProducer(r)) || Math.abs(rate) > 0.001;
          c.chip.classList.toggle('hidden', !show);
        }
      }
      const pv = `${s.pop}/${g.cap}` + (s.queue.length ? ` +${s.queue.length}` : '');
      const pe = $('#pop .v');
      if (pe.textContent !== pv) pe.textContent = pv;
      const ps = g.idle > 0 ? `${g.idle} ${G.L('своб.', 'free')}` : '';
      const pse = $('#pop .sub');
      if (pse.textContent !== ps) pse.textContent = ps;
      const iv = `${g.revealedCount()}/${g.w.regions.length}`;
      const ie = $('#island .v');
      if (ie.textContent !== iv) ie.textContent = iv;
      $('#btn-voyage').classList.toggle('hidden', !(s.colonized && s.phase === 'play'));
      if (s.colonized && s.phase === 'play') {
        const chk = g.voyageCheck(), vb = $('#btn-voyage');
        const vt = chk.ok ? '' : `${G.RES_ORDER.length - chk.missing.length}/${G.RES_ORDER.length}`;
        const ve = vb.querySelector('.n');
        if (ve.textContent !== vt) ve.textContent = vt;
        vb.classList.toggle('primary', chk.ok);
        vb.classList.toggle('wait', !chk.ok);
      }
      const showP = s.prestige.islands > 0 || s.prestige.points > 0;
      $('#btn-prestige').classList.toggle('hidden', !showP);
      $('#btn-prestige .v').textContent = s.prestige.points;
    },
    hasProducer(r) {
      for (const [, b] of G.Game.bldAt) {
        const rc = b.rec;
        if (rc && rc.output[r]) return true;
      }
      return false;
    },

    // ---------- панель инструментов
    buildToolbar() {
      const bar = $('#tools');
      bar.innerHTML = '';
      this.toolBtns = {};
      this.tierBtns = {};
      this.tierPick = {};
      for (const t of TOOLS) {
        if (t.tier) {
          const lvl = t.tier, b = el('button', 'tool tier');
          b.innerHTML = `<img src="${G.ICON_URL[tierList(lvl)[0]]}" alt=""><span class="key">${t.key}</span><span class="req">${G.roman(lvl)}</span><span class="caret">▾</span>`;
          b.onclick = (e) => { e.stopPropagation(); this.toggleTier(lvl); G.Audio.tick(); };
          this.bindTip(b, () => this.tierTip(lvl));
          bar.appendChild(b);
          this.tierBtns[lvl] = b;
          continue;
        }
        const b = el('button', 'tool');
        b.innerHTML = `<img src="${G.ICON_URL[t.icon]}" alt=""><span class="key">${t.key}</span><span class="req"></span>`;
        b.onclick = () => { this.setTool(t.id); G.Audio.tick(); };
        this.bindTip(b, () => this.toolTip(t));
        bar.appendChild(b);
        this.toolBtns[t.id] = b;
        if (t.id === 'road' || t.id === 'demolish' || t.id === 'hand') b.classList.add('special');
      }
      // окно построек уровня (в стиле окна улучшений города)
      const bm = el('div', '');
      bm.id = 'bmenu';
      document.body.appendChild(bm);
      bm.addEventListener('click', (e) => this.onTierClick(e));
      document.addEventListener('pointerdown', (e) => {
        if (!this.tierOpen || e.target.closest('#bmenu') || e.target.closest('.tool.tier')) return;
        this.closeTier();
      });
      const up = $('#btn-upgrade');
      up.onclick = () => this.doUpgrade();
      this.bindTip(up, () => this.upgradeTip());
      const call = $('#btn-call');
      call.innerHTML = `${icon('ic_person')}<span class="lbl">${G.L('Позвать', 'Call')}</span><span class="c"></span><span class="q"></span><span class="bar"><i></i></span>`;
      call.onclick = () => this.doCall();
      this.bindTip(call, () => this.callTip());
      const pick = $('#btn-pick');
      pick.innerHTML = `${icon('ic_hand')}<span class="lbl">${G.L('Клик +1', 'Click +1')}</span><span class="c"></span><span class="q"></span>`;
      pick.onclick = () => this.doPick();
      this.bindTip(pick, () => this.pickTip());
      const ups = $('#btn-ups');
      ups.innerHTML = `<img src="${G.ICON_URL.ic_gear}" alt=""><span class="lbl">${G.L('Улучшения', 'Upgrades')}</span><span class="badge"></span>`;
      ups.onclick = (e) => { e.stopPropagation(); this.toggleUps(); };
      this.bindTip(ups, () => G.L('<h4>Улучшения города</h4><p>Баффы для поселения: добыча, мастерские, дороги, еда, рынок, катакомбы. Действуют до конца острова.</p>', '<h4>Town upgrades</h4><p>Buffs for the settlement: gathering, workshops, roads, food, market, catacombs. They last until you leave the island.</p>')
        + (G.Game.upsAffordable() ? `<div class="row">${G.L('Можно купить сейчас', 'Affordable now')}: <b>${G.Game.upsAffordable()}</b></div>` : ''));
      $('#ups').addEventListener('click', (e) => this.onUpsClick(e));
      $('#ups').addEventListener('pointerdown', (e) => { this.lastPointer = e.pointerType; });
      document.addEventListener('pointerdown', (e) => {
        if (!$('#ups').classList.contains('show')) return;
        if (e.target.closest('#ups') || e.target.closest('#btn-ups')) return;
        this.closeUps();
      });
    },

    toolTip(t) {
      const g = G.Game;
      if (!G.BUILDINGS[t.id]) return `<h4>${t.name}</h4><p>${t.desc}</p><div class="row dim">${G.L('Клавиша', 'Key')}: ${t.key}</div>`;
      const d = G.BUILDINGS[t.id];
      let html = `<h4>${d.name}</h4><p>${d.desc}</p><div class="row">${G.L('Стоимость', 'Cost')}: ${this.costHtml(g.costOf(t.id))}</div>`;
      if (d.near) html += `<div class="row">${G.L('Ставить рядом с', 'Place next to')}: <b>${d.near.map((n) => G.NODES[n].name.toLowerCase()).join(G.L(' или ', ' or '))}</b></div><div class="row dim">${G.L('На один ресурс — одна такая постройка.', 'One such building per resource.')}</div>`;
      if (d.nearB) html += `<div class="row">${G.L('Ставить рядом с', 'Place next to')}: <b>${d.nearB.map((n) => G.BUILDINGS[n].name.toLowerCase()).join(G.L(' или ', ' or '))}</b></div>`;
      if (d.nearHall) html += `<div class="row">${G.L('Ставить: <b>рядом с главным зданием</b>', 'Place: <b>next to the main building</b>')}</div>`;
      if (d.water) html += `<div class="row">${G.L('Ставить: <b>у моря</b>', 'Place: <b>by the sea</b>')}</div>`;
      if (t.id === 'road') html += G.L(`<div class="row">Бонус дорог сейчас: <b>+${Math.round(g.roadBonus() * 100)}%</b> к добыче ресурсов рядом с дорогой</div>`, `<div class="row">Road bonus now: <b>+${Math.round(g.roadBonus() * 100)}%</b> to resources next to a road</div>`);
      if (d.recipes) {
        const io = (o) => Object.keys(o).map((r) => `${o[r]} ${resIcon(r)}`).join(' ');
        const atName = (a) => (G.NODES[a] ? G.NODES[a].name : G.BUILDINGS[a].name).toLowerCase();
        html += `<div class="row">${G.L('Переработка', 'Processing')}:</div>` + d.recipes.map((rc) => `<div class="row recipe">${d.recipes.length > 1 ? `${G.L('у', 'by')} ${atName(rc.at)}: ` : ''}${io(rc.input)} → ${io(rc.output)} ${G.L('за', 'in')} ${rc.time} ${G.L('с', 's')}</div>`).join('')
          + `<div class="row dim">${G.L('Нужен 1 рабочий.', 'Needs 1 worker.')}</div>`;
      }
      if (d.cap) html += G.L(`<div class="row">Жильё: <b>+${g.capOf(t.id)}</b> мест, когда проведена дорога</div>`, `<div class="row">Housing: <b>+${g.capOf(t.id)}</b> places once a road leads here</div>`);
      if (d.syn) html += synBox(d.syn, null);
      if (d.size === 2) html += `<div class="row">${G.L('Занимает 2×2 клетки', 'Takes 2×2 tiles')}${d.unique ? G.L(' · один на остров', ' · one per island') : ''}</div>`;
      if (d.unique && g.countOf(t.id)) html += `<div class="row">${G.L('Уже построен на этом острове', 'Already built on this island')}</div>`;
      if (t.id === 'obelisk') html += `<div class="row">${G.L('Бонус престижа', 'Prestige bonus')}: <b>+${Math.round(g.obeliskBonus() * 100)}%</b></div>`;
      if ((d.lvl || 1) > g.s.hallLvl) html += `<div class="row bad">${G.L('Нужно главное здание', 'Needs main building')} ${G.roman(d.lvl)}: ${G.HALL[d.lvl - 1].name}</div>`;
      html += `<div class="row dim">${G.L('Клавиша', 'Key')}: ${this.keyOf(t.id)}</div>`;
      return html;
    },
    // клавиша постройки: «4, затем 2» и буква, если есть
    keyOf(id) {
      const lvl = tierOf(id);
      const tool = TOOLS.find((x) => x.id === id);
      if (!lvl) return tool ? tool.key : '';
      const n = tierList(lvl).indexOf(id) + 1;
      return `${TIER_KEY[lvl]} → ${n}` + (LETTERS[id] ? ` ${G.L('или', 'or')} ${LETTERS[id]}` : '');
    },
    tierTip(lvl) {
      const g = G.Game, names = tierList(lvl).map((t) => G.BUILDINGS[t].name).join(', ');
      return `<h4>${G.L('Постройки', 'Buildings')} ${G.roman(lvl)}</h4><p>${names}</p>`
        + (g.s.hallLvl < lvl ? `<div class="row bad">${G.L('Нужно главное здание', 'Needs main building')} ${G.roman(lvl)}: ${G.HALL[lvl - 1].name}</div>` : '')
        + `<div class="row dim">${G.L('Клавиша', 'Key')}: ${TIER_KEY[lvl]}</div>`;
    },
    toggleTier(lvl) {
      if (this.tierOpen === lvl) { this.closeTier(); return; }
      this.closeUps();
      this.hideTip();
      this.tierOpen = lvl;
      const bm = $('#bmenu'), list = tierList(lvl), g = G.Game;
      bm.innerHTML = `<div class="up-head"><div><b>${G.L('Постройки', 'Buildings')} ${G.roman(lvl)} · ${G.HALL[lvl - 1].name}</b><div class="dim">${this.noHover() ? G.L('Удерживайте значок — описание', 'Hold an icon for details') : G.L('Наведите на значок — описание, клик — выбрать', 'Hover an icon for details, click to pick')}</div></div><button class="btn icon-only small bm-x" aria-label="${G.L('Закрыть', 'Close')}">×</button></div>
        <div class="bm-grid"></div>`;
      const grid = bm.querySelector('.bm-grid');
      this.tierNodes = {};
      list.forEach((id, k) => {
        const b = el('button', 'uw-node bm-node');
        b.dataset.id = id;
        b.innerHTML = `<img src="${G.ICON_URL[id]}" alt=""><span class="lvl">${k + 1}${LETTERS[id] ? ' · ' + LETTERS[id] : ''}</span>`;
        this.bindTip(b, () => this.toolTip({ id }));
        grid.appendChild(b);
        this.tierNodes[id] = b;
      });
      bm.classList.add('show');
      const btn = this.tierBtns[lvl].getBoundingClientRect();
      const w = Math.min(420, window.innerWidth - 20);
      bm.style.width = w + 'px';
      bm.style.left = Math.max(10, Math.min(window.innerWidth - w - 10, btn.left + btn.width / 2 - w / 2)) + 'px';
      bm.style.bottom = (window.innerHeight - btn.top + 12) + 'px';
      this.updateTier();
      if (g.s.hallLvl < lvl) this.toast(G.L(`Постройки ${G.roman(lvl)} откроются с главным зданием ${G.roman(lvl)}: ${G.HALL[lvl - 1].name}`, `Buildings ${G.roman(lvl)} unlock with main building ${G.roman(lvl)}: ${G.HALL[lvl - 1].name}`));
    },
    closeTier() { this.tierOpen = 0; $('#bmenu').classList.remove('show'); this.hideTip(); },
    updateTier() {
      if (!this.tierOpen) return;
      const g = G.Game;
      for (const id in this.tierNodes) {
        const d = G.BUILDINGS[id], b = this.tierNodes[id];
        const locked = (d.lvl || 1) > g.s.hallLvl || (!!d.unique && g.countOf(id) > 0);
        const cls = 'uw-node bm-node' + (locked ? ' locked' : g.canAfford(g.costOf(id)) ? ' available' : ' poor') + (G.R.tool === id ? ' owned' : '');
        if (b.className !== cls) b.className = cls;
      }
    },
    pickTier(n) {
      const id = tierList(this.tierOpen)[n - 1];
      if (id) { this.setTool(id); this.closeTier(); G.Audio.tick(); }
    },
    onTierClick(e) {
      const t = e.target.closest('button');
      if (!t) return;
      if (t.classList.contains('bm-x')) { this.closeTier(); return; }
      const id = t.dataset.id;
      if (!id) return;
      const d = G.BUILDINGS[id];
      if ((d.lvl || 1) > G.Game.s.hallLvl) { G.Audio.error(); this.toast(G.L('Нужно главное здание ', 'Needs main building ') + G.roman(d.lvl), 'bad'); return; }
      this.setTool(id);
      this.closeTier();
      G.Audio.tick();
    },
    callTip() {
      const g = G.Game, c = g.callCost(), q = g.s.queue;
      const full = g.s.pop + q.length >= g.cap;
      if (G.lang === 'en') return `<h4>Call a settler</h4><p>Settlers come on their own every ${Math.round(g.autoInterval())} s if there is a place. Calling is faster: a settler arrives in ${Math.round(g.arrivalTime())} s, several wait in a queue.</p>
        <div class="row">Cost: ${this.costHtml({ food: c })}</div>
        <div class="row ${full ? 'bad' : ''}">Places: <b>${g.s.pop}${q.length ? ' + ' + q.length : ''} / ${g.cap}</b>${full ? ': needs a house with a road' : ''}</div>
        ${q.length ? `<div class="row">On the way: <b>${q.length}</b>, next in ${Math.ceil(q[0].t)} s</div>` : ''}`;
      return `<h4>Позвать жителя</h4><p>Жители и так приходят сами раз в ${Math.round(g.autoInterval())} с, если есть место. Позвать — быстрее: житель приплывёт за ${Math.round(g.arrivalTime())} с, несколько встанут в очередь.</p>
        <div class="row">Стоимость: ${this.costHtml({ food: c })}</div>
        <div class="row ${full ? 'bad' : ''}">Места: <b>${g.s.pop}${q.length ? ' + ' + q.length : ''} / ${g.cap}</b>${full ? ' — нужен дом с дорогой' : ''}</div>
        ${q.length ? `<div class="row">В пути: <b>${q.length}</b>, следующий через ${Math.ceil(q[0].t)} с</div>` : ''}`;
    },

    upgradeTip() {
      const g = G.Game, lvl = g.s.hallLvl, cur = g.hallDef(), next = G.HALL[lvl];
      if (!next) return `<h4>${G.roman(lvl)} · ${cur.name}</h4><p>${G.L('Главное здание на высшем уровне.', 'The main building is at its top level.')}</p><div class="row">${G.L('Мест', 'Places')}: <b>${g.capOf('hall')}</b></div><div class="row">${G.L('Добыча', 'Gathering')} <b>+${Math.round(G.HALL_BONUS.gather * (lvl - 1) * 100)}%</b> · ${G.L('мастерские', 'workshops')} <b>+${Math.round(G.HALL_BONUS.work * (lvl - 1) * 100)}%</b></div>`;
      const un = g.unlocksAt(lvl + 1).map((t) => G.BUILDINGS[t].name).join(', ');
      return `<h4>${icon('hall' + (lvl + 1), 'big')} ${G.roman(lvl + 1)} · ${next.name}</h4>
        <p>${G.L('Улучшить главное здание', 'Upgrade the main building')}: ${cur.name} → ${next.name}.</p>
        <div class="row">${G.L('Мест', 'Places')}: <b>${cur.cap} → ${next.cap}</b></div>
        <div class="row">${G.L('Добыча', 'Gathering')}: <b>+${Math.round(G.HALL_BONUS.gather * (lvl - 1) * 100)}% → +${Math.round(G.HALL_BONUS.gather * lvl * 100)}%</b> · ${G.L('мастерские', 'workshops')}: <b>+${Math.round(G.HALL_BONUS.work * (lvl - 1) * 100)}% → +${Math.round(G.HALL_BONUS.work * lvl * 100)}%</b></div>
        ${un ? `<div class="row">${G.L('Откроет', 'Unlocks')}: <b>${un}</b></div>` : ''}
        <div class="row">${G.L('Стоимость', 'Cost')}: ${this.costHtml(g.costOfHall())}</div>`;
    },
    doUpgrade() {
      const r = G.Game.upgradeHall();
      if (!r.ok) { G.Audio.error(); this.toast(r.reason, 'bad'); }
    },
    updateUpgrade() {
      const g = G.Game, lvl = g.s.hallLvl, next = G.HALL[lvl];
      const key = lvl + ':' + (next ? JSON.stringify(g.costOfHall()) : 'max') + ':' + (next ? g.canAfford(g.costOfHall()) : 0)
        + ':' + (next ? Object.keys(g.costOfHall()).map((r) => g.s.res[r] >= g.costOfHall()[r]).join() : '');
      const up = $('#btn-upgrade');
      if (up.dataset.key === key) return;
      up.dataset.key = key;
      if (!next) {
        up.innerHTML = `<span class="rn">${G.roman(lvl)}</span><img class="hs" src="${G.ICON_URL['hall' + lvl]}" alt=""><span class="nm">${g.hallDef().name}</span><span class="ds">${G.L('Высший уровень', 'Top level')}</span>`;
        up.classList.add('poor');
        return;
      }
      const cost = g.costOfHall(), many = Object.keys(cost).length > 2;
      up.innerHTML = `<span class="rn">${G.roman(lvl + 1)}</span><img class="hs" src="${G.ICON_URL['hall' + (lvl + 1)]}" alt="">
        <span class="nm">${next.name}</span>${many ? '' : `<span class="ds">${G.L('Следующий уровень', 'Next level')}</span>`}
        <span class="cs${many ? ' grid' : ''}">${this.costHtml(cost, true)}</span>`;
      up.classList.toggle('poor', !g.canAfford(g.costOfHall()));
    },
    pickTip() {
      const g = G.Game;
      return G.L(`<h4>Клик разведчика</h4><p>Каждый клик по туману сокращает разведку ещё на 1 секунду.</p>
        <div class="row">Сейчас: клик — <b>${g.clickPower()} с</b></div>`, `<h4>Scout's click</h4><p>Every click on the fog saves one more second of scouting.</p>
        <div class="row">Now: a click saves <b>${g.clickPower()} s</b></div>`)
        + `<div class="row">${G.L('Стоимость', 'Cost')}: ${this.costHtml({ gold: g.pickCost() })}</div>`;
    },

    setTool(id) {
      if (G.cancelRoad) G.cancelRoad();
      G.R.tool = id;
      for (const k in this.toolBtns) this.toolBtns[k].classList.toggle('active', k === id);
      // кнопка уровня показывает выбранную постройку
      const lvl = tierOf(id);
      if (lvl && this.tierBtns[lvl]) { this.tierPick[lvl] = id; this.tierBtns[lvl].querySelector('img').src = G.ICON_URL[id]; }
      for (const l in this.tierBtns) this.tierBtns[l].classList.toggle('active', +l === lvl);
      document.body.dataset.tool = id;
    },

    updateToolbar() {
      const g = G.Game;
      for (const l in this.tierBtns) {
        const btn = this.tierBtns[l], pick = this.tierPick[l] || tierList(+l)[0];
        btn.classList.toggle('locked', g.s.hallLvl < +l);
        btn.classList.toggle('poor', !tierList(+l).some((t) => g.canAfford(g.costOf(t))));
        const img = btn.querySelector('img');
        if (img.getAttribute('src') !== G.ICON_URL[pick]) img.src = G.ICON_URL[pick];
      }
      this.updateTier();
      for (const t of TOOLS) {
        const d = G.BUILDINGS[t.id];
        if (!d || !this.toolBtns[t.id]) continue;
        const btn = this.toolBtns[t.id], locked = (d.lvl || 1) > g.s.hallLvl;
        btn.classList.toggle('poor', !g.canAfford(g.costOf(t.id)));
        // второй аргумент toggle — строго true/false, иначе класс переключается каждый тик (мигание)
        const done = !!d.unique && g.countOf(t.id) > 0;
        btn.classList.toggle('locked', locked || done);
        btn.querySelector('.req').textContent = locked ? G.roman(d.lvl) : done ? '✓' : '';
      }
      const c = g.callCost(), q = g.s.queue;
      $('#btn-call .c').innerHTML = `${resIcon('food')}${c}`;
      const space = g.s.pop + q.length < g.cap;
      let qt = '', bar = 0;
      if (q.length) { qt = G.L(`в пути ${q.length} · ${Math.ceil(q[0].t)} с`, `coming ${q.length} · ${Math.ceil(q[0].t)} s`); bar = 1 - q[0].t / g.arrivalTime(); }
      else if (!space) qt = G.L('нет мест', 'no places');
      else if (g.hungry) qt = G.L('голод — не идут', 'hunger: nobody comes');
      else { qt = G.L(`сам через ${Math.ceil(g.autoInterval() - (g.s.autoT || 0))} с`, `auto in ${Math.ceil(g.autoInterval() - (g.s.autoT || 0))} s`); bar = (g.s.autoT || 0) / g.autoInterval(); }
      if ($('#btn-call .q').textContent !== qt) $('#btn-call .q').textContent = qt;
      $('#btn-call .bar i').style.width = Math.round(100 * bar) + '%';
      $('#btn-call').classList.add('queue');
      $('#btn-call').classList.toggle('poor', g.foodTotal() < c || g.s.pop + q.length >= g.cap);
      this.updateUpgrade();
      const na = g.upsAffordable();
      const badge = $('#btn-ups .badge');
      if (badge.textContent !== (na ? String(na) : '')) badge.textContent = na ? String(na) : '';
      if ($('#ups').classList.contains('show')) this.renderUps();
      const pc = g.pickCost();
      $('#btn-pick .c').innerHTML = `${resIcon('gold')}${G.fmtShort(pc)}`;
      const pq = G.L(`клик: −${g.clickPower()} с`, `click: −${g.clickPower()} s`);
      if ($('#btn-pick .q').textContent !== pq) $('#btn-pick .q').textContent = pq;
      $('#btn-pick').classList.toggle('poor', g.s.res.gold < pc);
      $('#btn-pick').classList.toggle('hidden', g.s.res.gold < 1 && g.s.pick === 0 && !g.w.nodes.some((n) => n.type === 'gold' && g.isRevealedTile(n.i)));
    },

    doCall() {
      const r = G.Game.callResident();
      if (r.ok) { G.Audio.coin(); this.toast(`${icon('ic_person')} ${G.L('Житель плывёт к острову', 'A settler is sailing to the island')}: ${Math.round(G.Game.arrivalTime())} ${G.L('с', 's')}`); }
      else { G.Audio.error(); this.toast(r.reason, 'bad'); }
    },
    doPick() {
      const r = G.Game.buyPick();
      if (r.ok) { G.Audio.coin(); this.toast(`${icon('ic_hand')} ${G.L('Кирка улучшена: сила клика', 'Pickaxe upgraded: click power')} ${G.Game.clickPower()}`); }
      else { G.Audio.error(); this.toast(r.reason, 'bad'); }
    },

    // ---------- подсказка по клетке карты
    tileTip(x, y) {
      const g = G.Game, w = g.w;
      if (x < 0 || y < 0 || x >= w.W || y >= w.H) return '';
      const i = y * w.W + x, rid = w.region[i], reg = w.regions[rid];
      if (rid < 0) return '';
      if (!g.s.revealed[rid]) {
        if (g.beyondLimit(rid)) {
          const L = g.limitLevelFor(rid);
          return `<h4>${G.L('За границей разведки', 'Beyond the scouting border')}</h4>
            <div class="row">${G.L(`Область в ${w.regions[rid].hops} шагах от лагеря. Сейчас разведчики ходят на ${g.exploreLimit()}.`, `This area is ${w.regions[rid].hops} steps from the camp. Scouts now go ${g.exploreLimit()} steps.`)}</div>
            <div class="row bad">${G.L('Нужно главное здание', 'Needs main building')} ${G.roman(L)}: ${G.HALL[L - 1].name}</div>`;
        }
        if (g.needsBuild(rid)) {
          const have = g.nearCount(rid), need = g.nearNeed(rid);
          return `<h4>${G.L('Нужны постройки рядом', 'Needs buildings nearby')}</h4>
            <div class="row">${G.L(`Область в ${w.regions[rid].hops} шагах от лагеря. Чтобы разведывать так далеко, рядом с ней (до ${G.EXPLORE_NEAR} клеток) должны стоять постройки — дома, мастерские, башни.`, `This area is ${w.regions[rid].hops} steps from the camp. To scout this far, buildings (houses, workshops, towers) must stand near it (within ${G.EXPLORE_NEAR} tiles).`)}</div>
            <div class="row bad">${G.L('Построек рядом', 'Buildings nearby')}: <b>${have} / ${need}</b></div>
            <div class="row dim">${G.L('Дороги не считаются, а самим постройкам дорога для этого не нужна. Чем дальше от лагеря, тем больше построек нужно. Когда выбрана постройка, подходящие клетки подсвечены золотом.', 'Roads do not count, and the buildings do not need a road for this. The farther from the camp, the more buildings are needed. With a building selected, the right tiles glow gold.')}</div>`;
        }
        if (!g.explorable(rid)) return `<div class="row dim">${G.L('Туман. Сначала разведайте соседние области.', 'Fog. Scout the neighbouring areas first.')}</div>`;
        const cost = g.exploreCost(rid), prog = g.s.progress[rid];
        const finds = w.regionNodes[rid].some((n) => G.NODES[w.nodes[n].type].find && !g.findUsed(n));
        if (!g.isPaid(rid)) {
          return `<h4>${G.L('Неизведанная область', 'Unexplored area')}</h4>
            <div class="row">${G.L('Снаряжение', 'Supplies')}: ${this.costHtml(g.supplyOf(rid))}</div>
            <div class="row dim">${G.L(`Разведка: ${cost} с, ${w.regions[rid].hops} ${G.plural(w.regions[rid].hops, 'шаг', 'шага', 'шагов')} от лагеря`, `Scouting: ${cost} s, ${w.regions[rid].hops} ${G.plural(w.regions[rid].hops, 'step', 'steps')} from the camp`)}</div>
            ${finds ? `<div class="row">${G.L('«!» — здесь что-то есть', '«!» — something is here')}</div>` : ''}
            <div class="hint">${g.canAfford(g.supplyOf(rid)) ? G.L('Клик — снарядить разведку', 'Click to supply the scouts') : G.L('Не хватает снаряжения', 'Not enough supplies')}</div>`;
        }
        let sight = '';
        if (g.skill('sight')) {
          const cnt = {};
          for (const k of w.regionNodes[rid]) { const t = w.nodes[k].type; cnt[t] = (cnt[t] || 0) + 1; }
          const list = Object.keys(cnt).map((t) => `${G.NODES[t].name} ×${cnt[t]}`).join(', ');
          sight = `<div class="row dim">${list || G.L('Ресурсов нет', 'No resources')}</div>`;
        }
        const left = Math.max(0, cost - prog), target = g.autoTarget() === rid;
        return `<h4>${G.L('Неизведанная область', 'Unexplored area')}</h4>
          <div class="row">${G.L('Разведано', 'Scouted')}: <b>${Math.floor(prog)} / ${cost} ${G.L('с', 's')}</b></div>
          <div class="row">${target && g.kingAt(rid) ? G.L(`Король изучает её: ещё ≈ ${Math.ceil(left / g.autoRate())} с`, `The king is scouting it: ≈ ${Math.ceil(left / g.autoRate())} s left`) : target ? G.L('Король идёт к области — разведка начнётся, когда он дойдёт', 'The king is walking there: scouting starts when he arrives') : G.L('Клик — король займётся этой областью', 'Click to send the king here')}</div>
          <div class="row dim">${G.L(`Клик сокращает на ${g.clickPower()} с`, `A click saves ${g.clickPower()} s`)}</div>${sight}`;
      }
      // при стройке подсказки не нужны: цена и причина видны прямо у курсора
      if (G.R.tool !== 'hand') return '';
      const head = `<div class="region">${reg.name}</div>`;
      const k = w.nodeAt[i];
      const b = g.bldAtTile(i);
      if (w.mount[i]) return head + `<h4>${G.L('Горы', 'Mountains')}</h4><p>${G.L('Непроходимая гряда: ни строить, ни проложить дорогу. Области за горами открываются в обход.', 'An impassable ridge: no buildings, no roads. Areas behind it are reached by going around.')}</p>`;
      if (w.inland[i] && !g.roads[i]) return head + `<h4>${G.L('Река', 'River')}</h4><p>${G.L(`Дорогу через воду можно проложить мостом: ${G.BAL.bridgeWood} дерева за клетку.`, `A road can cross the water as a bridge: ${G.BAL.bridgeWood} wood per tile.`)}</p>`;
      if (k >= 0 && G.NODES[w.nodes[k].type].find) {
        const n = w.nodes[k], def = G.NODES[n.type], used = g.findUsed(k);
        let body = `<h4>${icon(this.findIcon(k), 'big')} ${def.name}</h4><p>${def.desc}</p>`;
        if (n.type === 'relic' && !used) body += `<div class="row">${G.L('Даст', 'Gives')}: <b>+${g.relicPoints(k)}</b> ${icon('ic_star')}</div>`;
        if (n.type === 'camp' && g.s.camp && g.s.camp.k === k) body += `<div class="row">${g.kingNearNode(k) ? G.L(`Король обыскивает: ещё ${Math.ceil(g.s.camp.t)} с`, `The king is searching: ${Math.ceil(g.s.camp.t)} s left`) : G.L('Король идёт к лагерю — обыск начнётся на месте', 'The king is walking to the camp: the search starts on site')}</div>`;
        if (n.type === 'lair' && used) body += `<div class="row">${G.L('Логово зачищено — звери отсюда больше не выходят', 'The lair is cleared: no more beasts come out')}</div>`;
        else if (n.type === 'lair') {
          const guarded = g.guardedTile(n.i) !== null, cd = (g.s.lairCD[k] || 0) - g.s.stats.time, busy = g.s.lair && g.s.lair.k === k;
          body += `<div class="row ${guarded ? '' : 'bad'}">${guarded ? G.L('Под охраной сторожевой башни — звери не выходят', 'Guarded by a watchtower: no beasts come out') : G.L('Звери выходят примерно раз в 2 минуты', 'Beasts come out about every 2 minutes')}</div>`;
          body += `<div class="row">${G.L(`Зачистка: ${G.BAL.lairClear} с на месте · удача ${Math.round((G.BAL.lairWin + 0.05 * g.skill('hunter')) * 100)}% — богатая добыча, иначе выбегут ${G.BAL.wolves} волков`, `Clearing: ${G.BAL.lairClear} s on site · ${Math.round((G.BAL.lairWin + 0.05 * g.skill('hunter')) * 100)}% success: rich loot, otherwise ${G.BAL.wolves} wolves burst out`)}</div>`;
          body += `<div class="hint">${busy ? (g.kingNearNode(k) ? G.L(`Король зачищает: ещё ${Math.ceil(g.s.lair.t)} с`, `The king is clearing: ${Math.ceil(g.s.lair.t)} s left`) : G.L('Король идёт к логову', 'The king is walking to the lair')) : cd > 0 ? G.L(`Звери в ярости: снова через ${Math.ceil(cd)} с`, `The beasts are raging: again in ${Math.ceil(cd)} s`) : G.L('Клик — король зачистит логово', 'Click: the king clears the lair')}</div>`;
        } else body += `<div class="hint">${used ? G.L('Здесь уже пусто', 'Nothing left here') : n.type === 'camp' ? G.L('Клик — король обыщет лагерь', 'Click: the king searches the camp') : G.L('Клик — забрать', 'Click to take it')}</div>`;
        return head + body;
      }
      if (k >= 0 && g.caveGone(k)) {
        return head + G.L(`<h4>${icon('node_ruins', 'big')} Развалины</h4><p>Здесь были катакомбы. Своды рухнули, ходов больше нет.</p>`, `<h4>${icon('node_ruins', 'big')} Ruins</h4><p>Catacombs were here. The vaults collapsed and the passages are gone.</p>`);
      }
      if (k >= 0 && w.nodes[k].type === 'cave') {
        const def = G.NODES.cave, e = g.expeditionAt(k);
        const max = g.caveMax(k), d = g.caveDepth(k);
        const word = G.plural(max, G.L('ярус', 'level'), G.L('яруса', 'levels'), 'ярусов');
        const pips = Array.from({ length: max }, (_, j) => `<i class="${j < d ? 'done' : ''}"></i>`).join('');
        return head + `<h4>${icon('node_cave', 'big')} ${def.name}</h4>
          <div class="row depth">${G.L('Максимум', 'Up to')} <b>${max} ${word}</b> <span class="pips">${pips}</span></div>
          <div class="row">${G.L(`Пройдено ${d} из ${max}. После ${max}-го яруса своды рухнут.`, `Done ${d} of ${max}. After level ${max} the vaults collapse.`)}</div>
          <p>${def.desc}</p>
          <div class="row">${G.L('Опасность: <b>неизвестна</b> — каждый спуск как повезёт', 'Danger: <b>unknown</b>, every descent is a gamble')}</div>
          <div class="row">${G.L(`Поход: ${g.caveTime(k)} с. Чем глубже, тем богаче добыча.`, `Trip: ${g.caveTime(k)} s. The deeper, the richer the loot.`)}</div>
          <div class="hint">${e ? G.L(`Житель внутри: ещё ${Math.ceil(e.t)} с`, `A settler is inside: ${Math.ceil(e.t)} s left`) : g.idle > 0 ? `${RMB()} — ${G.L('отправить жителя', 'send a settler')}` : G.L('Нет свободных жителей', 'No free settlers')}</div>`;
      }
      if (k >= 0) {
        const n = w.nodes[k], def = G.NODES[n.type];
        const on = g.nodeW[k];
        const conn = g.connected(i);
        return head + `<h4>${icon('node_' + n.type, 'big')} ${def.name}</h4>
          <div class="row">${G.L('Добыча', 'Gathering')}: ${resIcon(def.res)} <b>${(on ? g.nodeRate(k) : conn ? def.rate * g.prodMult(def.res) * (1 + g.roadBonus()) : 0).toFixed(2)}${G.L('/с', '/s')}</b></div>
          <div class="row">${G.L('Житель', 'Settler')}: <b>${on ? G.L('работает', 'working') : G.L('нет', 'none')}</b></div>
          ${(() => {
            const owner = g.claimedBy(k), bts = Object.keys(G.BUILDINGS).filter((t) => (G.BUILDINGS[t].near || []).includes(n.type));
            if (!bts.length) return '';
            const names = bts.map((t) => `<b>${G.BUILDINGS[t].name.toLowerCase()}</b>`).join(G.L(' или ', ' or '));
            const ic = icon('ic_syn'), eff = G.L(`Добыча больше на ${Math.round(G.NODE_SYN * 100)}%`, `Gathering ${Math.round(G.NODE_SYN * 100)}% higher`);
            if (owner >= 0 && g.nodeSyn(k)) return `<div class="syn-box"><div class="syn-head">${ic}${G.L('Синергия работает', 'Synergy active')}</div><div class="syn-eff">${eff}</div><div class="syn-how">${G.L('рядом', 'next to')}: <b>${G.BUILDINGS[g.bldAt.get(owner).t].name}</b></div></div>`;
            return `<div class="syn-box off"><div class="syn-head">${ic}${G.L('Синергии нет', 'No synergy')}</div><div class="syn-how">${owner >= 0 ? G.L('Мастерской рядом нужна дорога', 'The workshop nearby needs a road') : `${G.L('Поставьте рядом', 'Place nearby')} ${names}: ${eff.charAt(0).toLowerCase() + eff.slice(1)}`}</div></div>`;
          })()}
          <div class="row ${conn ? '' : 'dim'}">${conn ? G.L(`Дорога: <b>+${Math.round(g.roadBonus() * 100)}%</b> к добыче`, `Road: <b>+${Math.round(g.roadBonus() * 100)}%</b> to gathering`) : `<span class="bad">${G.L('Нет дороги — без неё житель ничего не добудет. Проведите дорогу от главного здания.', 'No road: without it the settler gathers nothing. Lead a road from the main building.')}</span>`}</div>
          <div class="hint">${LMB()} — ${G.L('собрать самому', 'gather yourself')}: <b>+${fmtHand(g.gatherAmt(k))}</b> ${resIcon(def.res)}<br>${on ? `${RMB()} — ${G.L('снять жителя', 'remove the settler')}` : g.idle > 0 ? `${RMB()} — ${G.L('поставить жителя', 'place a settler')}` : G.L('Нет свободных жителей', 'No free settlers')}</div>`;
      }
      if (b) {
        const def = G.BUILDINGS[b.t];
        if (b.t === 'hall') {
          return head + `<h4>${icon('hall' + g.s.hallLvl, 'big')} ${g.hallName()} · ${G.roman(g.s.hallLvl)}</h4>
            <div class="row">${G.L('Мест', 'Places')}: <b>${g.capOf('hall')}</b></div>
            <div class="row">${G.L('Бонус уровня', 'Level bonus')}: ${G.L('добыча', 'gathering')} <b>+${Math.round(G.HALL_BONUS.gather * (g.s.hallLvl - 1) * 100)}%</b>, ${G.L('мастерские', 'workshops')} <b>+${Math.round(G.HALL_BONUS.work * (g.s.hallLvl - 1) * 100)}%</b></div>
            <div class="row dim">${G.L('Улучшается кнопкой слева внизу.', 'Upgrade it with the button at the bottom left.')}</div>`;
        }
        let body = `<h4>${icon(b.t, 'big')} ${def.name}</h4>`;
        if (!b.on) body += `<div class="row bad">${G.L('Нет дороги к главному зданию — не работает', 'No road to the main building: not working')}</div>`;
        const capSyn = def.syn && def.syn.kind === 'cap' ? (b.syn || 0) * def.syn.per : 0;
        if (def.cap) body += `<div class="row">${G.L('Жильё', 'Housing')}: <b>${b.on ? g.capOf(b.t) + capSyn : 0}</b> ${G.L('мест', 'places')}</div>`;
        if (def.syn) {
          let partner = null;
          if (b.on && b.syn) {
            const ai = g.anchorOf(i), a = g.synPartners(b.t, g.tilesOf(ai, b), ai)[0], k = a === undefined ? -1 : w.nodeAt[a];
            partner = k >= 0 ? G.NODES[w.nodes[k].type].name : a !== undefined && g.bldAt.get(a) ? G.BUILDINGS[g.bldAt.get(a).t].name : '';
          }
          body += synBox(def.syn, b.on && b.syn ? partner : false);
        }
        if (def.recipes) {
          const io = (o) => Object.keys(o).map((r) => `${o[r]} ${resIcon(r)}`).join(' ');
          const sp = g.bldSpeed(g.anchorOf(i)), rc = b.rec;
          body += rc ? `<div class="row">${io(rc.input)} → ${io(rc.output)} ${G.L('за', 'in')} ${(rc.time / sp).toFixed(1)} ${G.L('с', 's')}</div>`
            : `<div class="row bad">${G.L('Рядом нет ничего, из чего делать', 'Nothing nearby to work with')}</div>`;
          body += `
            <div class="row">${G.L('Состояние', 'State')}: <b class="${(b.w && b.stalled) || !b.on || !rc ? 'bad' : ''}">${!b.on ? G.L('нет дороги', 'no road') : !rc ? G.L('нет сырья рядом', 'no source nearby') : !b.w ? G.L('нет рабочего', 'no worker') : b.stalled ? G.L('не хватает сырья', 'out of materials') : G.L('работает', 'working')}</b></div>
            <div class="hint">${LMB()} — ${G.L('поработать самому', 'work yourself')}${b.hand > 0 ? ` (${Math.round(b.hand * 100)}%)` : ''}<br>${b.w ? `${RMB()} — ${G.L('снять рабочего', 'remove the worker')}` : g.idle > 0 ? `${RMB()} — ${G.L('поставить рабочего', 'place a worker')}` : G.L('Нет свободных жителей', 'No free settlers')}</div>`;
        }
        if (b.t === 'market') {
          const ai = g.anchorOf(i), m = g.mkOf(ai), spec = g.marketSpec(ai);
          if (spec) body += `<div class="row">${G.L('Специализация', 'Specialty')}: ${resIcon(spec)} <b>${G.RES[spec].name}</b></div>`;
          body += `<div class="row">${G.L('Торговец', 'Trader')}: <b>${b.w ? G.L('есть', 'yes') : G.L('нет', 'no')}</b>${m.auto ? ` · ${G.L('авто', 'auto')}: ${resIcon(m.from)} → ${resIcon(m.to)}` : ''}</div>
            <div class="hint">${LMB()} — ${G.L('открыть рынок', 'open the market')}<br>${RMB()} — ${b.w ? G.L('снять торговца', 'remove the trader') : G.L('поставить торговца', 'place a trader')}</div>`;
        }
        if (b.t === 'pier') {
          const sh = g.shipAt(i);
          body += sh ? `<div class="row">${G.L(`Корабль в плавании: ${sh.crew} чел., вернётся через ${Math.ceil(sh.t)} с`, `The ship is at sea: ${sh.crew} crew, back in ${Math.ceil(sh.t)} s`)}</div>`
            : `<div class="row dim">${G.L('Корабль у причала', 'The ship is at the pier')}</div>`;
          body += `<div class="hint">${G.L('Клик — открыть причал', 'Click to open the pier')}</div>`;
        }
        if (b.t === 'guard') {
          const R = g.guardRadius(b);
          body += b.w ? `<div class="row">${G.L(`Стражник на посту: защищает жителей в радиусе ${R} ${G.plural(R, 'клетки', 'клеток', 'клеток')}`, `A guard is on duty: protects settlers within ${R} tiles`)}</div>`
            : `<div class="row bad">${G.L('Нет стражника — башня не защищает', 'No guard: the tower protects nobody')}</div>`;
          body += `<div class="hint">${b.w ? `${RMB()} — ${G.L('снять стражника', 'remove the guard')}` : g.idle > 0 ? `${RMB()} — ${G.L('поставить жителя', 'place a settler')}` : G.L('Нет свободных жителей', 'No free settlers')}</div>`;
        }
        if (b.t === 'tower') body += `<div class="row">${G.L('Помогает королю', 'Helps the king')}: +${def.autoclick + (b.on ? (b.syn || 0) * def.syn.per : 0)} ${G.L('с разведки в секунду', 's of scouting per second')}</div>`;
        if (b.t === 'obelisk') body += `<div class="row">+${Math.round(g.obeliskBonus() * 100)}% ${G.L('престижа при отплытии', 'prestige when you sail')}</div>`;
        return head + body;
      }
      if (g.roads[i]) return `<div class="row">${G.BUILDINGS.road.name}${g.roadConn[i] ? ' · ' + G.L('соединена с главным зданием', 'connected to the main building') : ` · <span class="bad">${G.L('не соединена с главным зданием', 'not connected to the main building')}</span>`}</div>`;
      return '';
    },



    // ---------- улучшения города: окно открывается вверх над кнопкой
    // эффект улучшения в едином формате: «+20%», «−10%», у подзорной трубы — «+1.5 с/с»
    upEffect(id, lvl) {
      const d = G.UPGRADES[id];
      if (d.step && d.unit) return '+' + d.step * lvl + ' ' + G.L(d.unit[0], d.unit[1]);
      if (d.step) return '+' + Math.round(d.step * lvl * 10) / 10 + G.L(' с/с', ' s/s');
      const v = d.pct * lvl;
      return (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v) + '%';
    },
    toggleUps() {
      if ($('#ups').classList.contains('show')) { this.closeUps(); return; }
      if (this.tierOpen) this.closeTier();
      this.hideTip();
      $('#ups').classList.add('show');
      this.placeUps();
      this.renderUps();
      G.Audio.tick();
    },
    closeUps() { $('#ups').classList.remove('show'); this.hideTip(); },
    placeUps() {
      const btn = $('#btn-ups').getBoundingClientRect(), box = $('#ups');
      const w = Math.min(420, window.innerWidth - 20);
      box.style.width = w + 'px';
      box.style.left = Math.max(10, Math.min(window.innerWidth - w - 10, btn.right - w)) + 'px';
      box.style.bottom = (window.innerHeight - btn.top + 12) + 'px';
      box.style.maxHeight = Math.max(200, btn.top - 80) + 'px';
      if (this.upNodes) this.layoutUps();
    },
    // паутина улучшений: строится один раз, дальше меняются только классы и цифры (без мигания)
    noHover() { return !!(window.matchMedia && window.matchMedia('(hover: none)').matches); },
    buildUps() {
      const box = $('#ups');
      box.innerHTML = `<div class="up-head"><div><b>${G.L('Улучшения города', 'Town upgrades')}</b><div class="dim">${this.noHover() ? G.L('Нажмите на значок — описание, ещё раз — улучшить', 'Tap an icon for details, tap again to upgrade') : G.L('Наведите на значок — описание, клик — улучшить', 'Hover an icon for details, click to upgrade')}</div></div><button class="btn icon-only small up-x" aria-label="${G.L('Закрыть', 'Close')}">×</button></div>
        <div class="uw"><svg class="uw-lines"></svg></div>`;
      const wrap = box.querySelector('.uw');
      this.upNodes = {};
      for (const id in G.UPGRADES) {
        const d = G.UPGRADES[id];
        const b = el('button', 'uw-node');
        b.dataset.id = id;
        b.innerHTML = `<img src="${G.ICON_URL[d.icon]}" alt=""><span class="lvl"></span>`;
        this.bindTip(b, () => this.upTip(id));
        wrap.appendChild(b);
        this.upNodes[id] = b;
      }
    },
    layoutUps() {
      const box = $('#ups'), wrap = box.querySelector('.uw');
      const W = wrap.clientWidth || 380;
      let rows = 0, cols = 0;
      for (const id in G.UPGRADES) { const [x, y] = G.UPGRADES[id].pos; rows = Math.max(rows, y); cols = Math.max(cols, Math.abs(x)); }
      const colW = Math.min(70, (W - 52) / (2 * cols)), rowH = 74, top = 30;
      wrap.style.height = Math.round(top + rows * rowH + 46) + 'px';
      this.upPos = {};
      for (const id in G.UPGRADES) {
        const [x, y] = G.UPGRADES[id].pos;
        const px = W / 2 + x * colW, py = top + y * rowH;
        this.upPos[id] = [px, py];
        this.upNodes[id].style.left = px + 'px';
        this.upNodes[id].style.top = py + 'px';
      }
      wrap.querySelector('svg').setAttribute('viewBox', `0 0 ${W} ${wrap.clientHeight}`);
      this.upKey = '';
    },
    renderUps() {
      const g = G.Game;
      if (!this.upNodes) { this.buildUps(); this.layoutUps(); }
      let key = '', lines = '';
      for (const id in G.UPGRADES) {
        const d = G.UPGRADES[id], lvl = g.up(id), b = this.upNodes[id];
        const locked = g.upLocked(id), max = lvl >= d.max;
        const ok = !locked && !max && g.canAfford(g.upCost(id));
        const cls = 'uw-node' + (locked ? ' locked' : max ? ' max' : ok ? ' afford' : ' available') + (lvl > 0 ? ' owned' : '');
        if (b.className !== cls) b.className = cls;
        const lt = `${lvl}/${d.max}`;
        const le = b.querySelector('.lvl');
        if (le.textContent !== lt) le.textContent = lt;
        key += cls + lt;
        if (d.parent && this.upPos) {
          const [x1, y1] = this.upPos[d.parent], [x2, y2] = this.upPos[id];
          lines += `<line class="${lvl > 0 ? 'on' : locked ? 'off' : 'half'}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
        }
      }
      if (key !== this.upKey) { this.upKey = key; $('#ups .uw-lines').innerHTML = lines; }
    },
    upTip(id) {
      const g = G.Game, d = G.UPGRADES[id], lvl = g.up(id), max = lvl >= d.max;
      let html = `<h4>${icon(d.icon)} ${d.name}</h4><p>${this.upEffect(id, 1)} ${d.desc} ${G.L('за уровень', 'per level')}</p>${d.note ? `<div class="row dim">${d.note}</div>` : ''}
        <div class="row">${G.L('Уровень', 'Level')}: <b>${lvl} / ${d.max}</b>${lvl ? ` · ${G.L('сейчас', 'now')} <b>${this.upEffect(id, lvl)}</b>` : ''}</div>`;
      if (g.upLocked(id)) html += `<div class="row bad">${G.L('Сначала улучшите', 'Upgrade first')}: ${G.UPGRADES[d.parent].name}</div>`;
      else if (max) html += `<div class="row dim">${G.L('Улучшено до предела', 'Fully upgraded')}</div>`;
      else html += `<div class="row">${G.L('Стоимость', 'Cost')}: ${this.costHtml(g.upCost(id), true)}</div><div class="hint">${this.lastPointer === 'touch' ? G.L('Нажмите ещё раз — улучшить', 'Tap again to upgrade') : G.L('Клик — улучшить', 'Click to upgrade')}</div>`;
      return html;
    },
    onUpsClick(e) {
      const t = e.target.closest('button');
      if (!t) return;
      if (t.classList.contains('up-x')) { this.closeUps(); return; }
      const id = t.dataset.id;
      if (!id) return;
      // на телефоне наведения нет: первый тап — описание, второй по тому же значку — покупка
      if (this.lastPointer === 'touch' && this.upSel !== id) {
        this.upSel = id;
        const q = t.getBoundingClientRect();
        this.showTip(() => this.upTip(id), q.left, q.top - 8, 4000);
        G.Audio.tick();
        return;
      }
      this.upSel = null;
      const r = G.Game.buyUp(id);
      if (r.ok) {
        G.Audio.coin();
        const n = this.upNodes[id];
        n.classList.remove('bump'); void n.offsetWidth; n.classList.add('bump');
        this.toast(`${G.UPGRADES[id].name}: ${G.L('уровень', 'level')} ${G.Game.up(id)} · ${this.upEffect(id, G.Game.up(id))} ${G.UPGRADES[id].desc}`);
      } else { G.Audio.error(); this.toast(r.reason, 'bad'); }
      this.renderUps();
      this.refreshTip();
    },

    // ---------- рынок: бартер и авто-обмен
    openMarket(i) {
      G.Game.s.tips.market = true;
      this.marketI = i;
      this.mkKind = 'market';
      this.mkAmt = this.mkAmt || 10;
      $('#market').classList.add('show');
      this.renderMarket();
      clearInterval(this.mkTimer);
      this.mkTimer = setInterval(() => this.renderMarket(true), 500);
    },
    closeMarket() {
      $('#market').classList.remove('show');
      clearInterval(this.mkTimer);
    },
    // ---------- причал: сколько жителей отправить в плавание
    openPier(i) {
      this.marketI = i;
      this.mkKind = 'pier';
      this.crew = G.clamp(this.crew || 3, 1, G.BAL.pierMax);
      $('#market').classList.add('show');
      this.renderMarket();
      clearInterval(this.mkTimer);
      this.mkTimer = setInterval(() => this.renderMarket(true), 500);
    },
    renderPier(soft) {
      const g = G.Game, box = $('#market .mk-box');
      const b = g.bldAt.get(this.marketI);
      if (!b || b.t !== 'pier') { this.closeMarket(); return; }
      const sh = g.shipAt(this.marketI);
      const row = (label, body) => `<div class="mk-row"><div class="mk-lab">${label}</div><div class="mk-val">${body}</div></div>`;
      let body;
      if (sh && sh.board) {
        const on = g.crewAboard(sh);
        body = `<div class="mk-sec">${row(G.L('Корабль', 'Ship'), `<span class="mk-note">${G.L(`посадка: ${on} из ${sh.crew} чел.`, `boarding: ${on} of ${sh.crew} crew`)}</span>`)}
          ${row('', `<div class="pr-bar"><i style="width:${Math.round((on / sh.crew) * 100)}%"></i></div>`)}</div>
          <div class="mk-sec"><div class="dim">${G.L('Корабль ждёт, пока вся команда дойдёт до причала, и только потом отплывает.', 'The ship waits until the whole crew reaches the pier, and only then sails.')}</div></div>`;
      } else if (sh) {
        const p = 1 - sh.t / sh.dur;
        body = `<div class="mk-sec">${row(G.L('Корабль', 'Ship'), `<span class="mk-note">${G.L(`в плавании: ${sh.crew} чел.`, `at sea: ${sh.crew} crew`)}</span>`)}
          ${row(G.L('Вернётся', 'Back in'), `<span class="mk-note">${G.L(`через ${Math.ceil(sh.t)} с`, `${Math.ceil(sh.t)} s`)}</span>`)}
          ${row('', `<div class="pr-bar"><i style="width:${Math.round(p * 100)}%"></i></div>`)}</div>
          <div class="mk-sec"><div class="dim">${G.L('Что привезут — неизвестно. Корабль может и не вернуться.', 'Nobody knows what they will bring back. The ship may not return at all.')}</div></div>`;
      } else {
        const n = this.crew, free = g.idle;
        body = `<div class="mk-sec">
          ${row(G.L('Команда', 'Crew'), `<button class="btn small" data-crew="-">−</button><b class="mk-keep">${n}</b><button class="btn small" data-crew="+">+</button><span class="mk-note">${G.L(`из ${G.BAL.pierMax} · свободно ${free}`, `of ${G.BAL.pierMax} · free ${free}`)}</span>`)}
          ${row(G.L('Плавание', 'Voyage'), `<span class="mk-note">${g.shipTime(n)} ${G.L('с', 's')}</span>`)}
          ${row('', `<button class="btn small primary pr-go" ${b.on && free >= n ? '' : 'disabled'}>${G.L(`Отправить ${n} чел.`, `Send ${n} crew`)}</button>`)}
          </div>
          <div class="mk-sec"><div class="dim">${G.L('Чем больше команда, тем богаче добыча: дерево, камень, еда, слитки — что угодно. Но море опасно: часть команды может погибнуть, а корабль — не вернуться.', 'The bigger the crew, the richer the loot: wood, stone, food, ingots, anything. But the sea is dangerous: some crew may die, and the ship may never return.')}</div></div>`;
      }
      const html = `<div class="up-head"><div><b>${icon('pier')} ${G.BUILDINGS.pier.name}</b><div class="dim">${G.L('Плавание за горизонт', 'A voyage beyond the horizon')}</div></div><button class="btn icon-only small mk-x" aria-label="${G.L('Закрыть', 'Close')}">×</button></div>
        ${b.on ? '' : `<div class="mk-sec"><div class="bad">${G.L('Нет дороги к главному зданию — причал закрыт', 'No road to the main building: the pier is closed')}</div></div>`}${body}`;
      if (soft && box.dataset.html === html) return;
      box.dataset.html = html;
      box.innerHTML = html;
    },
    renderMarket(soft) {
      if (this.mkKind === 'pier') return this.renderPier(soft);
      const g = G.Game, box = $('#market .mk-box');
      const b = g.bldAt.get(this.marketI);
      if (!b) { this.closeMarket(); return; }
      const m = g.mkOf(this.marketI), spec = g.marketSpec(this.marketI);
      const amtOf = (a) => (a === 'half' ? Math.floor(g.s.res[m.from] / 2) : a === 'all' ? Math.floor(g.s.res[m.from]) : a);
      const give = Math.min(amtOf(this.mkAmt), Math.floor(g.s.res[m.from]));
      const rate = g.tradeRate(m.from, m.to, this.marketI);
      const get = Math.floor(give * rate);
      const resBtns = (side) => G.RES_ORDER.map((r) => `<button class="btn small mk-r ${m[side] === r ? 'sel' : ''} ${spec === r ? 'spec' : ''}" data-side="${side}" data-r="${r}" title="${G.RES[r].name}">${resIcon(r)}<span>${G.fmtShort(g.s.res[r])}</span></button>`).join('');
      const per = rate >= 1 ? `1 ${resIcon(m.from)} → ${rate.toFixed(2)} ${resIcon(m.to)}` : `${(1 / rate).toFixed(1)} ${resIcon(m.from)} → 1 ${resIcon(m.to)}`;
      const sp = g.autoTradeSpeed(this.marketI);
      const rateTxt = m.from === m.to ? `<span class="bad">${G.L('Выберите разные ресурсы', 'Pick two different resources')}</span>` : per;
      const row = (label, body) => `<div class="mk-row"><div class="mk-lab">${label}</div><div class="mk-val">${body}</div></div>`;
      const html = `
        <div class="up-head"><div><b>${icon('market')} ${G.BUILDINGS.market.name}</b><div class="dim">${G.L('Бартер по курсу добычи · комиссия', 'Barter at the gathering rate · fee')} ${Math.round(g.marketFee() * 100)}%</div></div><button class="btn icon-only small mk-x" aria-label="${G.L('Закрыть', 'Close')}">×</button></div>
        ${spec ? `<div class="syn-box mk-spec"><div class="syn-head">${icon('ic_syn')}${G.L('Специализация', 'Specialty')}: ${resIcon(spec)} ${G.RES[spec].name}</div><div class="syn-how">${G.L(`Обмен, где есть ${G.RES[spec].name.toLowerCase()}, — без комиссии и на ${Math.round(G.BUILDINGS.market.syn.per * 100)}% выгоднее.`, `Trades with ${G.RES[spec].name.toLowerCase()} are fee-free and ${Math.round(G.BUILDINGS.market.syn.per * 100)}% better.`)}</div></div>`
          : `<div class="syn-box off"><div class="syn-head">${icon('ic_syn')}${G.L('Без специализации', 'No specialty')}</div><div class="syn-how">${G.L('Поставьте рынок рядом с ресурсом — обмен этого ресурса будет без комиссии и выгоднее.', 'Place the market next to a resource: trading it becomes fee-free and better.')}</div></div>`}
        ${b.on ? '' : `<div class="mk-sec"><div class="bad">${G.L('Нет дороги к главному зданию — рынок закрыт', 'No road to the main building: the market is closed')}</div></div>`}
        <div class="mk-sec">
          ${row(G.L('Отдаю', 'Give'), `<div class="mk-res">${resBtns('from')}</div>`)}
          ${row(G.L('Получаю', 'Get'), `<div class="mk-res">${resBtns('to')}</div>`)}
        </div>
        <div class="mk-sec">
          ${row(G.L('Курс', 'Rate'), rateTxt)}
          ${row(G.L('Сколько', 'Amount'), `<div class="mk-amt">${[10, 50, 100, 500, 'half', 'all'].map((a) => `<button class="btn small ${this.mkAmt === a ? 'sel' : ''}" data-amt="${a}">${a === 'half' ? '½' : a === 'all' ? G.L('всё', 'all') : a}</button>`).join('')}</div>`)}
          ${row('', `<button class="btn small primary mk-go" ${give > 0 && get > 0 && b.on && m.from !== m.to ? '' : 'disabled'}>${G.L('Обменять', 'Trade')} ${give} ${resIcon(m.from)} → ${get} ${resIcon(m.to)}</button>`)}
        </div>
        <div class="mk-sec">
          ${row(G.L('Авто-обмен', 'Auto-trade'), `<button class="btn small mk-auto ${m.auto ? 'sel' : ''}">${m.auto ? G.L('Включён', 'On') : G.L('Выключен', 'Off')}</button><span class="mk-note">${resIcon(m.from)} → ${resIcon(m.to)}</span>`)}
          ${row(G.L('Оставлять', 'Keep'), `<button class="btn small" data-keep="-">−</button><b class="mk-keep">${m.keep}</b><button class="btn small" data-keep="+">+</button><span class="mk-note">${resIcon(m.from)} ${G.L('не трогать', 'untouched')}</span>`)}
          ${row(G.L('Торговец', 'Trader'), `<button class="btn small mk-worker">${b.w ? G.L('Снять', 'Remove') : G.L('Поставить', 'Place')}</button><span class="mk-note">${b.w ? G.L('на месте', 'in place') : G.L('нет', 'none')}</span>`)}
          ${row(G.L('Скорость', 'Speed'), `<span class="mk-note">${sp > 0 ? `${sp.toFixed(2)} ${resIcon(m.from)} ${G.L('в секунду', 'per second')}` : G.L('нужен торговец на рынке с дорогой', 'needs a trader at a market with a road')}</span>`)}
        </div>`;
      if (soft && box.dataset.html === html) return;
      box.dataset.html = html;
      box.innerHTML = html;
    },
    bindMarket() {
      const root = $('#market');
      root.addEventListener('click', (e) => {
        if (e.target === root) { this.closeMarket(); return; }
        const g = G.Game, m = g.mkOf(this.marketI);
        const t = e.target.closest('button');
        if (!t) return;
        if (t.classList.contains('mk-x')) { this.closeMarket(); return; }
        if (t.dataset.crew) { this.crew = G.clamp(this.crew + (t.dataset.crew === '+' ? 1 : -1), 1, G.BAL.pierMax); G.Audio.tick(); }
        else if (t.classList.contains('pr-go')) {
          const r = g.sendShip(this.marketI, this.crew);
          if (r.ok) { G.Audio.coin(); this.toast(`${icon('ic_ship')} ${G.L(`Команда идёт на корабль: ${this.crew} чел.`, `The crew is boarding: ${this.crew}`)}`); }
          else { G.Audio.error(); if (r.reason) this.toast(r.reason, 'bad'); }
        } else if (t.dataset.side) { m[t.dataset.side] = t.dataset.r; G.Audio.tick(); }
        else if (t.dataset.amt) { this.mkAmt = isNaN(+t.dataset.amt) ? t.dataset.amt : +t.dataset.amt; G.Audio.tick(); }
        else if (t.dataset.keep) {
          const steps = [0, 10, 25, 50, 100, 200, 500, 1000, 2000, 5000];
          let idx = steps.indexOf(m.keep); if (idx < 0) idx = 3;
          m.keep = steps[G.clamp(idx + (t.dataset.keep === '+' ? 1 : -1), 0, steps.length - 1)];
          G.Audio.tick();
        } else if (t.classList.contains('mk-go')) {
          const amt = this.mkAmt === 'half' ? Math.floor(g.s.res[m.from] / 2) : this.mkAmt === 'all' ? Math.floor(g.s.res[m.from]) : this.mkAmt;
          const r = g.trade(m.from, m.to, Math.min(amt, Math.floor(g.s.res[m.from])), this.marketI);
          if (r.ok) { G.Audio.coin(); this.toast(`${G.L('Обмен', 'Trade')}: −${r.give} ${resIcon(m.from)} +${r.get} ${resIcon(m.to)}`); }
          else { G.Audio.error(); this.toast(r.reason, 'bad'); }
        } else if (t.classList.contains('mk-worker')) {
          const r = g.toggleBuilding(this.marketI);
          if (!r.ok) { G.Audio.error(); this.toast(r.reason, 'bad'); } else r.on ? G.Audio.assign() : G.Audio.unassign();
        } else if (t.classList.contains('mk-auto')) { m.auto = !m.auto; G.Audio.tick(); }
        this.renderMarket();
      });
    },

    // карточка события (катакомбы): не останавливает игру, закрывается кнопкой
    event(opts) {
      const card = el('div', 'event ' + (opts.kind || ''));
      card.innerHTML = `<div class="ev-title">${opts.title}</div><p>${opts.text}</p><div class="ev-foot">${opts.loot ? `<div class="ev-loot">${opts.loot}</div>` : '<div></div>'}<button class="btn small">${G.L('Понятно', 'OK')}</button></div>`;
      card.querySelector('button').onclick = () => card.remove();
      $('#events').appendChild(card);
      const all = $('#events').children;
      if (all.length > 3) all[0].remove();
    },

    // ---------- тосты и модальные окна
    toast(html, kind) {
      const t = el('div', 'toast ' + (kind || ''), html);
      $('#toasts').appendChild(t);
      setTimeout(() => t.classList.add('out'), 2600);
      setTimeout(() => t.remove(), 3100);
      const all = $('#toasts').children;
      if (all.length > 4) all[0].remove();
    },

    modal(opts) {
      const m = $('#modal');
      if (this.modalClose) { const f = this.modalClose; this.modalClose = null; f(); }
      m.innerHTML = '';
      m.className = opts.light ? 'light' : '';
      const box = el('div', 'modal-box');
      box.innerHTML = `<div class="up-head"><div><b>${opts.title}</b>${opts.sub ? `<div class="dim">${opts.sub}</div>` : ''}</div></div><div class="modal-body">${opts.html}</div>`;
      const btns = el('div', 'modal-btns');
      for (const b of opts.buttons) {
        const bt = el('button', 'btn small' + (b.primary ? ' primary' : ''), b.label);
        bt.onclick = () => { this.closeModal(); G.Audio.tick(); b.onClick && b.onClick(); };
        btns.appendChild(bt);
      }
      box.appendChild(btns);
      m.appendChild(box);
      m.classList.add('show');
      this.modalClose = opts.onClose || null;
      const primary = btns.querySelector('.primary');
      if (primary) primary.focus({ preventScroll: true });
    },
    closeModal() {
      $('#modal').classList.remove('show');
      const f = this.modalClose;
      this.modalClose = null;
      if (f) f();
    },

    // условия отплытия: весь остров открыт и по 100 каждого ресурса
    voyageReqHtml(chk) {
      const g = G.Game;
      const cells = G.RES_ORDER.map((r) => {
        const need = chk.need[r] || 0, have = Math.floor(g.s.res[r] || 0), ok = have >= need;
        // готовый ресурс — галочка, недостающий — «30/100»
        return `<span class="${ok ? 'ok' : 'bad'}" title="${G.RES[r].name}">${resIcon(r)}${ok ? '✓' : `<em><b>${have}</b>/${need}</em>`}</span>`;
      }).join('');
      return `<div class="vreq">${cells}</div>`;
    },
    voyageTip() {
      const g = G.Game, chk = g.voyageCheck();
      const left = chk.missing.length;
      return `<h4>${G.L('Путешествие', 'Voyage')}</h4>
        <p>${chk.ok
          ? G.L(`Всё готово. Отплыть в поисках нового острова и получить <b>${g.prestigeGain()}</b> ${icon('ic_star')} престижа.`, `All set. Sail off to find a new island and get <b>${g.prestigeGain()}</b> ${icon('ic_star')} prestige.`)
          : G.L(`Для отплытия нужен запас каждого ресурса. Не хватает: ${left}.`, `To sail you need stores of every resource. Missing: ${left}.`)}</p>
        ${this.voyageReqHtml(chk)}`;
    },
    askVoyage(first) {
      const g = G.Game;
      const gain = g.prestigeGain(), chk = g.voyageCheck();
      const intro = first ? G.L('Туман рассеялся — весь остров ваш.', 'The fog has lifted: the whole island is yours.') : G.L('Весь остров открыт.', 'The whole island is revealed.');
      const later = () => { if (first) this.toast(G.L('Можно отплыть позже — кнопка «Путешествие» наверху', 'You can sail later: use the Voyage button at the top')); };
      if (!chk.ok) {
        this.modal({
          title: first ? G.L('Остров колонизирован!', 'Island colonized!') : G.L('Путешествие', 'Voyage'),
          sub: G.L('Для отплытия нужен запас каждого ресурса', 'To sail you need stores of every resource'),
          html: `<p>${intro} ${G.L('Корабль снаряжают в дорогу: соберите недостающие запасы, и можно отплывать.', 'The ship is being fitted out: gather the missing supplies, then you can sail.')}</p>
            ${this.voyageReqHtml(chk)}
            <p class="dim">${G.L(`Не хватает ресурсов: ${chk.missing.length}. Нужная для корабля еда теперь откладывается — жители едят её, только если другой еды нет. Кнопка «Путешествие» наверху покажет, сколько осталось.`, `Resources missing: ${chk.missing.length}. The food the ship needs is now kept aside: settlers eat it only when there is no other food. The Voyage button at the top shows what is left.`)}</p>`,
          buttons: [{ label: G.L('Понятно', 'OK'), primary: true, onClick: later }],
        });
        return;
      }
      this.modal({
        title: first ? G.L('Остров колонизирован!', 'Island colonized!') : G.L('Путешествие', 'Voyage'),
        sub: G.L('Все области открыты, запасы собраны', 'Every area is revealed, supplies are ready'),
        html: G.L(`<p>${intro} Отправиться в путешествие в поисках нового острова?</p>
          <p>Вы получите <b>${gain}</b> ${icon('ic_star')} ${G.plural(gain, 'очко', 'очка', 'очков')} престижа. Их число растёт от количества жителей (сейчас ${g.s.pop}).</p>
          <p class="dim">Остров, постройки и ресурсы останутся позади. Навыки престижа сохраняются навсегда.</p>`,
          `<p>${intro} Set off on a voyage to find a new island?</p>
          <p>You will get <b>${gain}</b> ${icon('ic_star')} prestige ${G.plural(gain, 'point', 'points')}. The number grows with your settlers (now ${g.s.pop}).</p>
          <p class="dim">The island, buildings and resources stay behind. Prestige skills are kept forever.</p>`),
        buttons: [
          { label: G.L('Да', 'Yes'), primary: true, onClick: () => { if (g.startVoyage().ok) G.Prestige.open('voyage'); else { G.Audio.error(); this.toast(G.L('Не хватает запасов для отплытия', 'Not enough supplies to sail'), 'bad'); } } },
          { label: G.L('Нет', 'No'), onClick: later },
        ],
      });
    },

    openMenu() {
      const s = G.Game.s;
      this.modal({
        title: G.L('Меню', 'Menu'),
        sub: G.L('Сохранение, язык и новая игра', 'Saving, language and a new game'),
        html: G.L(`<p>Игра сохраняется автоматически каждые 15 секунд и при закрытии вкладки.</p>
          <p class="dim">Остров №${s.prestige.islands + 1} · кликов по туману: ${s.stats.clicks} · построек: ${s.stats.built}</p>`,
          `<p>The game saves itself every 15 seconds and when the tab closes.</p>
          <p class="dim">Island #${s.prestige.islands + 1} · fog clicks: ${s.stats.clicks} · buildings: ${s.stats.built}</p>`)
          + `<div class="lang-row"><span>${G.L('Язык', 'Language')}</span>
            <button class="btn small lang ${G.lang === 'ru' ? 'sel' : ''}" data-lang="ru">Русский</button>
            <button class="btn small lang ${G.lang === 'en' ? 'sel' : ''}" data-lang="en">English</button></div>
          <div class="lang-row"><span>${G.L('Подсказки', 'Tips')}</span>
            <button class="btn small tips-tg ${s.opts.tips !== false ? 'sel' : ''}" data-v="1">${G.L('Вкл', 'On')}</button>
            <button class="btn small tips-tg ${s.opts.tips === false ? 'sel' : ''}" data-v="0">${G.L('Выкл', 'Off')}</button></div>`,
        buttons: [
          { label: G.L('Сохранить', 'Save'), primary: true, onClick: () => { G.Game.save(); this.toast(G.L('Игра сохранена', 'Game saved')); } },
          { label: G.L('Новая игра', 'New game'), onClick: () => this.confirmReset() },
          { label: G.L('Закрыть', 'Close') },
        ],
      });
      for (const b of document.querySelectorAll('#modal .lang')) {
        b.onclick = () => { if (b.dataset.lang !== G.lang) G.setLang(b.dataset.lang); };
      }
      for (const b of document.querySelectorAll('#modal .tips-tg')) {
        b.onclick = () => {
          s.opts.tips = b.dataset.v === '1';
          for (const x of document.querySelectorAll('#modal .tips-tg')) x.classList.toggle('sel', x === b);
          this.checkTips();
        };
      }
    },
    confirmReset() {
      this.modal({
        title: G.L('Начать заново?', 'Start over?'),
        sub: G.L('Это нельзя отменить', 'This cannot be undone'),
        html: G.L('<p>Весь прогресс, включая престиж и навыки, будет удалён.</p>', '<p>All progress, including prestige and skills, will be deleted.</p>'),
        buttons: [
          { label: G.L('Удалить всё', 'Delete everything'), onClick: () => { G.Game.resetAll(); this.showIntro(); } },
          { label: G.L('Отмена', 'Cancel'), primary: true },
        ],
      });
    },

    tick() {
      this.updateTop();
      this.updateToolbar();
      const now = performance.now();
      if (now - (this.tipCheckAt || 0) > 1000) { this.tipCheckAt = now; this.checkTips(); }
    },

    // ---------- обучающие подсказки
    checkTips() {
      const g = G.Game, s = g.s;
      if (!s || s.phase !== 'play' || s.opts.tips === false || G.Prestige.mode) { this.showHint(null); return; }
      for (const t of TIPS) if (!s.tips[t.id] && t.done(g)) s.tips[t.id] = true;
      const tip = TIPS.find((t) => !s.tips[t.id] && t.when(g));
      this.showHint(tip || null);
    },
    showHint(tip) {
      const h = this.hintEl;
      if (!h) return;
      const id = tip ? tip.id : '';
      if (h.dataset.id === id) return;
      h.dataset.id = id;
      if (!tip) { h.classList.remove('show'); return; }
      h.innerHTML = `<div class="hint-card"><b>${G.L('Подсказка', 'Tip')}</b><p></p><button class="btn icon-only small hint-x" aria-label="${G.L('Скрыть', 'Hide')}">×</button></div>`;
      h.querySelector('p').textContent = G.L(tip.ru, tip.en);
      // на телефоне — прямо над панелью внизу, чтобы не закрывать карту у лагеря
      if (window.innerWidth <= 760) h.style.bottom = Math.round(window.innerHeight - $('#toolbar').getBoundingClientRect().top + 6) + 'px';
      else h.style.bottom = '';
      h.classList.remove('show'); void h.offsetWidth; h.classList.add('show');
    },

    findIcon(k) { const t = G.R.nodeSprite(k); return t || 'node_' + G.Game.w.nodes[k].type; },

    // вступление для нового игрока: кто вы и в чём цель — две фразы
    showIntro() {
      this.modal({
        title: G.L('Туманный остров', 'Fog Island'),
        html: G.L('<p>Вы — король-исследователь: ваш корабль пристал к острову, скрытому туманом.</p><p>Разведайте земли, постройте поселение и соберите запасы, чтобы отплыть к новым островам.</p>',
          '<p>You are an explorer king: your ship has landed on an island hidden in fog.</p><p>Scout the land, build a settlement and gather supplies to sail on to new islands.</p>'),
        buttons: [{ label: G.L('Начать', 'Start'), primary: true, onClick: () => { G.Game.s.intro = true; G.Game.save(); } }],
      });
      $('#modal').classList.add('intro');
    },
  });
})();
