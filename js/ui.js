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
    { id: 'hand', key: '1', icon: 'tool_hand', name: 'Взаимодействие', desc: 'Клик по ресурсу или мастерской — поставить или снять жителя. Клик по туману — разведка.' },
    { id: 'road', key: '2', icon: 'tool_road' },
    { id: 'house', key: '3', icon: 'house' },
    { id: 'sawmill', key: '4', icon: 'sawmill' },
    { id: 'mason', key: '5', icon: 'mason' },
    { id: 'kitchen', key: '6', icon: 'kitchen' },
    { id: 'smokehouse', key: 'K', icon: 'smokehouse' },
    { id: 'mine', key: '7', icon: 'mine' },
    { id: 'market', key: 'M', icon: 'market' },
    { id: 'manor', key: '8', icon: 'manor' },
    { id: 'tower', key: '9', icon: 'tower' },
    { id: 'obelisk', key: '0', icon: 'obelisk' },
    { id: 'demolish', key: 'X', icon: 'tool_demolish', name: 'Снос', desc: 'Снести постройку или дорогу. Возвращается половина стоимости.' },
  ];

  const UI = (G.UI = {
    tipFn: null, tipEl: null, tipTimer: 0,
    chips: {},

    init() {
      this.tipEl = $('#tooltip');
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
        const ok = (g.s.res[r] || 0) >= cost[r];
        return `<span class="cost ${ok ? '' : 'bad'}">${resIcon(r)}${short ? G.fmtShort(cost[r]) : cost[r]}</span>`;
      }).join(' ');
    },

    // ---------- верхняя панель
    buildTop() {
      const wrap = $('#resources');
      wrap.innerHTML = '';
      for (const r of G.RES_ORDER) {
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

      $('#btn-voyage').innerHTML = icon('ic_ship') + '<span>Путешествие</span>';
      $('#btn-voyage').onclick = () => this.askVoyage();
      this.bindTip($('#btn-voyage'), () => `<h4>Путешествие</h4><p>Остров колонизирован. Отплыть в поисках нового острова и получить <b>${G.Game.prestigeGain()}</b> ${icon('ic_star')} престижа.</p>`);

      $('#btn-prestige').innerHTML = icon('ic_star') + '<span class="v"></span>';
      $('#btn-prestige').onclick = () => G.Prestige.open('view');
      this.bindTip($('#btn-prestige'), () => `<h4>Паутина навыков</h4><p>Очки престижа: <b>${G.Game.s.prestige.points}</b>. Навыки действуют на всех островах.</p>
        ${G.Game.canSpendSkills() ? '' : '<div class="row dim">Изучать можно после колонизации острова. Сейчас — только посмотреть.</div>'}`);

      $('#btn-sound').onclick = () => {
        G.Game.s.opts.muted = !G.Game.s.opts.muted;
        this.updateSoundBtn();
      };
      this.bindTip($('#btn-sound'), () => `<h4>Звук</h4><p>${G.Game.s.opts.muted ? 'Выключен' : 'Включён'}. Клик — переключить.</p>`);
      $('#btn-help').innerHTML = icon('ic_question');
      this.bindTip($('#btn-help'), () => this.helpTip());
      $('#btn-help').onclick = (e) => this.showTip(() => this.helpTip(), e.clientX, e.clientY, 9000);
      $('#btn-menu').onclick = () => this.openMenu();
      this.bindTip($('#btn-menu'), () => '<h4>Меню</h4><p>Сохранение и новая игра.</p>');
    },

    updateSoundBtn() {
      $('#btn-sound').textContent = '♪';
      $('#btn-sound').classList.toggle('off', G.Game.s.opts.muted);
    },

    resTip(r) {
      const g = G.Game, def = G.RES[r];
      const rate = g.rates[r] || 0;
      const fl = g.flows[r] || {};
      const rows = Object.keys(fl).map((label) => ({ label, ...fl[label] })).sort((a, b) => b.rate - a.rate);
      const line = (e) => `<div class="flow ${e.rate < 0 ? 'out' : 'in'}"><span>${e.label}${e.n > 1 ? ' ×' + e.n : ''}</span><b>${G.fmtRate(e.rate)}/с</b></div>`;
      const inc = rows.filter((e) => e.rate > 0), out = rows.filter((e) => e.rate < 0);
      let extra = '';
      if (r === 'meals') extra = `<div class="row dim">Сытые рабочие трудятся на 50% быстрее. Сытость: ${Math.round(g.fed * 100)}%</div>`;
      if (r === 'food' && g.hungry) extra = `<div class="row bad">Голод: еды нет, все работают вдвое медленнее</div>`;
      return `<h4>${resIcon(r)} ${def.name}</h4><p>${def.desc}</p>
        <div class="row">Запас: <b>${Math.floor(g.s.res[r])}</b> · итого <b>${G.fmtRate(rate)}/с</b></div>
        ${inc.length ? `<div class="flows"><div class="ft">Приход</div>${inc.map(line).join('')}</div>` : ''}
        ${out.length ? `<div class="flows"><div class="ft">Расход</div>${out.map(line).join('')}</div>` : ''}
        ${extra}`;
    },
    popTip() {
      const g = G.Game, q = g.s.queue;
      return `<h4>${icon('ic_person')} Жители</h4>
        <div class="row">Всего: <b>${g.s.pop}</b> из ${g.cap} мест${q.length ? ` · в пути ${q.length}` : ''}</div>
        <div class="row">Работают: <b>${g.workers}</b>, свободны: <b>${g.idle}</b>${g.s.exp.length ? ` · в катакомбах ${g.s.exp.length}` : ''}</div>
        <div class="row">Едят: <b>${(g.s.pop * g.foodPerResident()).toFixed(2)}</b> ${resIcon('food')}/с${g.hungry ? ' · <span class="bad">голод</span>' : ''}</div>
        <div class="row dim">Места дают главное здание и дома с дорогой.</div>
        <p class="dim">Чем больше жителей, тем больше престижа при отплытии (сейчас ${g.prestigeGain()}).</p>`;
    },
    islandTip() {
      const g = G.Game, w = g.w;
      const crit = g.critChance();
      return `<h4>${icon('ic_map')} Остров №${g.s.prestige.islands + 1}</h4>
        <div class="row">Разведано областей: <b>${g.revealedCount()} / ${w.regions.length}</b></div>
        <div class="row">Сила клика: <b>${g.clickPower()}</b>${crit > 0 ? ` · крит ${Math.round(crit * 100)}% ×${g.critMult()}` : ''}</div>
        ${g.autoRate() > 0 ? `<div class="row">Авторазведка: <b>${g.autoRate()}</b> клик/с</div>` : ''}
        ${g.fogDensity() > 1 ? `<div class="row">Плотность тумана: <b>×${g.fogDensity().toFixed(1)}</b></div>` : ''}
        <p class="dim">Откройте все области, чтобы колонизировать остров.</p>`;
    },
    helpTip() {
      return `<h4>Как играть</h4>
        <p>• Кликайте по туману рядом с открытыми землями — так открываются новые области.</p>
        <p>• Инструмент «рука»: клик по ресурсу ставит или снимает жителя.</p>
        <p>• Стройте дома и ведите к ним дороги — без дороги постройки не работают.</p>
        <p>• Зовите жителей за еду: они приплывают по одному. Жители едят — следите за едой.</p>
        <p>• Улучшайте главное здание кнопкой слева внизу: оно открывает новые постройки.</p>
        <p>• Катакомбы: отправьте жителя внутрь — он принесёт добычу или погибнет. Опасность каждый раз своя.</p>
        <p>• Рынок у воды: меняйте ресурсы бартером, торговец может менять сам.</p>
        <p>• Мастерские ставятся рядом с ресурсом и перерабатывают сырьё.</p>
        <p>• Дорога: протяните или кликните начало и конец — путь проложится сам.</p>
        <p class="dim">Мышь: перетаскивание — сдвиг карты, колесо — масштаб, ПКМ / Esc — отмена. Enter — подтвердить. Клавиши 1–0, X, WASD. На телефоне: двумя пальцами — сдвиг и масштаб, долгое нажатие на кнопку — подсказка.</p>`;
    },

    updateTop() {
      const g = G.Game, s = g.s;
      for (const r of G.RES_ORDER) {
        const c = this.chips[r];
        const v = s.res[r];
        const vs = G.fmt(v);
        if (c.v.textContent !== vs) c.v.textContent = vs;
        const rate = g.rates[r] || 0;
        const rs = Math.abs(rate) >= 0.005 ? G.fmtRate(rate) : '';
        if (c.rate.textContent !== rs) { c.rate.textContent = rs; c.rate.classList.toggle('neg', rate < 0); }
        if (!G.RES[r].raw) {
          const show = v >= 0.01 || this.hasProducer(r) || Math.abs(rate) > 0.001;
          c.chip.classList.toggle('hidden', !show);
        }
      }
      const pv = `${s.pop}/${g.cap}` + (s.queue.length ? ` +${s.queue.length}` : '');
      const pe = $('#pop .v');
      if (pe.textContent !== pv) pe.textContent = pv;
      const ps = g.idle > 0 ? `${g.idle} своб.` : '';
      const pse = $('#pop .sub');
      if (pse.textContent !== ps) pse.textContent = ps;
      const iv = `${g.revealedCount()}/${g.w.regions.length}`;
      const ie = $('#island .v');
      if (ie.textContent !== iv) ie.textContent = iv;
      $('#btn-voyage').classList.toggle('hidden', !(s.colonized && s.phase === 'play'));
      const showP = s.prestige.islands > 0 || s.prestige.points > 0;
      $('#btn-prestige').classList.toggle('hidden', !showP);
      $('#btn-prestige .v').textContent = s.prestige.points;
    },
    hasProducer(r) {
      for (const [, b] of G.Game.bldAt) {
        const d = G.BUILDINGS[b.t];
        if (d.output && d.output[r]) return true;
      }
      return false;
    },

    // ---------- панель инструментов
    buildToolbar() {
      const bar = $('#tools');
      bar.innerHTML = '';
      this.toolBtns = {};
      for (const t of TOOLS) {
        const b = el('button', 'tool');
        b.innerHTML = `<img src="${G.ICON_URL[t.icon]}" alt=""><span class="key">${t.key}</span><span class="req"></span>`;
        b.onclick = () => { this.setTool(t.id); G.Audio.tick(); };
        this.bindTip(b, () => this.toolTip(t));
        bar.appendChild(b);
        this.toolBtns[t.id] = b;
        if (t.id === 'road' || t.id === 'demolish' || t.id === 'hand') b.classList.add('special');
      }
      const up = $('#btn-upgrade');
      up.onclick = () => this.doUpgrade();
      this.bindTip(up, () => this.upgradeTip());
      const call = $('#btn-call');
      call.innerHTML = `${icon('ic_person')}<span class="lbl">Позвать</span><span class="c"></span><span class="q"></span><span class="bar"><i></i></span>`;
      call.onclick = () => this.doCall();
      this.bindTip(call, () => this.callTip());
      const pick = $('#btn-pick');
      pick.innerHTML = `${icon('ic_hand')}<span class="lbl">Разведка +1</span><span class="c"></span>`;
      pick.onclick = () => this.doPick();
      this.bindTip(pick, () => this.pickTip());
      const ups = $('#btn-ups');
      ups.innerHTML = `<img src="${G.ICON_URL.ic_gear}" alt=""><span class="lbl">Улучшения</span><span class="badge"></span>`;
      ups.onclick = (e) => { e.stopPropagation(); this.toggleUps(); };
      this.bindTip(ups, () => `<h4>Улучшения города</h4><p>Баффы для поселения: добыча, мастерские, дороги, еда, рынок, катакомбы. Действуют до конца острова.</p>${G.Game.upsAffordable() ? `<div class="row">Можно купить сейчас: <b>${G.Game.upsAffordable()}</b></div>` : ''}`);
      $('#ups').addEventListener('click', (e) => this.onUpsClick(e));
      document.addEventListener('pointerdown', (e) => {
        if (!$('#ups').classList.contains('show')) return;
        if (e.target.closest('#ups') || e.target.closest('#btn-ups')) return;
        this.closeUps();
      });
    },

    toolTip(t) {
      const g = G.Game;
      if (!G.BUILDINGS[t.id]) return `<h4>${t.name}</h4><p>${t.desc}</p><div class="row dim">Клавиша: ${t.key}</div>`;
      const d = G.BUILDINGS[t.id];
      let html = `<h4>${d.name}</h4><p>${d.desc}</p><div class="row">Стоимость: ${this.costHtml(g.costOf(t.id))}</div>`;
      if (d.near) html += `<div class="row">Ставить рядом с: <b>${d.near.map((n) => G.NODES[n].name.toLowerCase()).join(' или ')}</b></div><div class="row dim">На один ресурс — одна такая постройка.</div>`;
      if (d.water) html += `<div class="row">Ставить: <b>у воды</b></div>`;
      if (t.id === 'road') html += `<div class="row">Бонус дорог сейчас: <b>+${Math.round(g.roadBonus() * 100)}%</b> к добыче ресурсов рядом с дорогой</div>`;
      if (d.input) {
        const io = (o) => Object.keys(o).map((r) => `${o[r]} ${resIcon(r)}`).join(' ');
        html += `<div class="row">Переработка: ${io(d.input)} → ${io(d.output)} за ${d.time} с</div><div class="row dim">Нужен 1 рабочий.</div>`;
      }
      if (d.cap) html += `<div class="row">Жильё: <b>+${g.capOf(t.id)}</b> мест, когда проведена дорога</div>`;
      if ((d.lvl || 1) > g.s.hallLvl) html += `<div class="row bad">Нужно главное здание ${G.roman(d.lvl)}: ${G.HALL[d.lvl - 1].name}</div>`;
      html += `<div class="row dim">Клавиша: ${t.key}</div>`;
      return html;
    },
    callTip() {
      const g = G.Game, c = g.callCost(), q = g.s.queue;
      const full = g.s.pop + q.length >= g.cap;
      return `<h4>Позвать жителя</h4><p>Житель приплывёт за ${Math.round(g.arrivalTime())} с. Если позвать нескольких, они встанут в очередь и приплывут по одному.</p>
        <div class="row">Стоимость: ${this.costHtml({ food: c })}</div>
        <div class="row ${full ? 'bad' : ''}">Места: <b>${g.s.pop}${q.length ? ' + ' + q.length : ''} / ${g.cap}</b>${full ? ' — нужен дом с дорогой' : ''}</div>
        ${q.length ? `<div class="row">В пути: <b>${q.length}</b>, следующий через ${Math.ceil(q[0].t)} с</div>` : ''}`;
    },

    upgradeTip() {
      const g = G.Game, lvl = g.s.hallLvl, cur = g.hallDef(), next = G.HALL[lvl];
      if (!next) return `<h4>${G.roman(lvl)} · ${cur.name}</h4><p>Главное здание на высшем уровне.</p><div class="row">Мест: <b>${g.capOf('hall')}</b></div>`;
      const un = g.unlocksAt(lvl + 1).map((t) => G.BUILDINGS[t].name).join(', ');
      return `<h4>${icon('hall' + (lvl + 1), 'big')} ${G.roman(lvl + 1)} · ${next.name}</h4>
        <p>Улучшить главное здание: ${cur.name} → ${next.name}.</p>
        <div class="row">Мест: <b>${cur.cap} → ${next.cap}</b></div>
        ${un ? `<div class="row">Откроет: <b>${un}</b></div>` : ''}
        <div class="row">Стоимость: ${this.costHtml(g.costOfHall())}</div>`;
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
        up.innerHTML = `<span class="rn">${G.roman(lvl)}</span><img class="hs" src="${G.ICON_URL['hall' + lvl]}" alt=""><span class="nm">${g.hallDef().name}</span><span class="ds">Высший уровень</span>`;
        up.classList.add('poor');
        return;
      }
      const cost = g.costOfHall(), many = Object.keys(cost).length > 2;
      up.innerHTML = `<span class="rn">${G.roman(lvl + 1)}</span><img class="hs" src="${G.ICON_URL['hall' + (lvl + 1)]}" alt="">
        <span class="nm">${next.name}</span>${many ? '' : '<span class="ds">Следующий уровень</span>'}
        <span class="cs${many ? ' grid' : ''}">${this.costHtml(cost, true)}</span>`;
      up.classList.toggle('poor', !g.canAfford(g.costOfHall()));
    },
    pickTip() {
      const g = G.Game;
      return `<h4>Кирка разведчика</h4><p>Улучшить снаряжение разведчиков: +1 к силе клика по туману.</p>
        <div class="row">Сейчас: сила клика <b>${g.clickPower()}</b></div>
        <div class="row">Стоимость: ${this.costHtml({ gold: g.pickCost() })}</div>`;
    },

    setTool(id) {
      if (G.cancelRoad) G.cancelRoad();
      G.R.tool = id;
      for (const k in this.toolBtns) this.toolBtns[k].classList.toggle('active', k === id);
      document.body.dataset.tool = id;
    },

    updateToolbar() {
      const g = G.Game;
      for (const t of TOOLS) {
        const d = G.BUILDINGS[t.id];
        if (!d) continue;
        const btn = this.toolBtns[t.id], locked = (d.lvl || 1) > g.s.hallLvl;
        btn.classList.toggle('poor', !g.canAfford(g.costOf(t.id)));
        btn.classList.toggle('locked', locked);
        btn.querySelector('.req').textContent = locked ? G.roman(d.lvl) : '';
      }
      const c = g.callCost(), q = g.s.queue;
      $('#btn-call .c').innerHTML = `${resIcon('food')}${c}`;
      $('#btn-call .q').textContent = q.length ? `в пути ${q.length} · ${Math.ceil(q[0].t)} с` : '';
      $('#btn-call .bar i').style.width = q.length ? Math.round(100 * (1 - q[0].t / g.arrivalTime())) + '%' : '0';
      $('#btn-call').classList.toggle('queue', q.length > 0);
      $('#btn-call').classList.toggle('poor', g.s.res.food < c || g.s.pop + q.length >= g.cap);
      this.updateUpgrade();
      const na = g.upsAffordable();
      const badge = $('#btn-ups .badge');
      if (badge.textContent !== (na ? String(na) : '')) badge.textContent = na ? String(na) : '';
      if ($('#ups').classList.contains('show')) this.renderUps(true);
      const pc = g.pickCost();
      $('#btn-pick .c').innerHTML = `${resIcon('gold')}${pc} · сила ${g.clickPower()}`;
      $('#btn-pick').classList.toggle('poor', g.s.res.gold < pc);
      $('#btn-pick').classList.toggle('hidden', g.s.res.gold < 1 && g.s.pick === 0 && !g.w.nodes.some((n) => n.type === 'gold' && g.isRevealedTile(n.i)));
    },

    doCall() {
      const r = G.Game.callResident();
      if (r.ok) { G.Audio.coin(); this.toast(`${icon('ic_person')} Житель плывёт к острову: ${Math.round(G.Game.arrivalTime())} с`); }
      else { G.Audio.error(); this.toast(r.reason, 'bad'); }
    },
    doPick() {
      const r = G.Game.buyPick();
      if (r.ok) { G.Audio.coin(); this.toast(`${icon('ic_hand')} Кирка улучшена: сила клика ${G.Game.clickPower()}`); }
      else { G.Audio.error(); this.toast(r.reason, 'bad'); }
    },

    // ---------- подсказка по клетке карты
    tileTip(x, y) {
      const g = G.Game, w = g.w;
      if (x < 0 || y < 0 || x >= w.W || y >= w.H) return '';
      const i = y * w.W + x, rid = w.region[i], reg = w.regions[rid];
      if (rid < 0) return '';
      if (!g.s.revealed[rid]) {
        if (!g.explorable(rid)) return `<div class="row dim">Туман. Сначала разведайте соседние области.</div>`;
        const cost = g.exploreCost(rid), prog = g.s.progress[rid];
        let sight = '';
        if (g.skill('sight')) {
          const cnt = {};
          for (const k of w.regionNodes[rid]) { const t = w.nodes[k].type; cnt[t] = (cnt[t] || 0) + 1; }
          const list = Object.keys(cnt).map((t) => `${G.NODES[t].name} ×${cnt[t]}`).join(', ');
          sight = `<div class="row dim">${list || 'Ресурсов нет'}</div>`;
        }
        const dw = reg.dens < 0.9 ? 'редкий' : reg.dens < 1.1 ? 'обычный' : reg.dens < 1.3 ? 'густой' : 'очень густой';
        const hw = reg.hops === 1 ? 'шаг' : reg.hops < 5 ? 'шага' : 'шагов';
        return `<h4>Неизведанная область</h4><div class="region">Туман ${dw} · ${reg.hops} ${hw} от старта</div><div class="row">Разведано: <b>${Math.floor(prog)} / ${cost}</b></div>${sight}`;
      }
      // при стройке подсказки не нужны: цена и причина видны прямо у курсора
      if (G.R.tool !== 'hand') return '';
      const head = `<div class="region">${reg.name}</div>`;
      const k = w.nodeAt[i];
      const b = g.bldAtTile(i);
      if (k >= 0 && g.caveGone(k)) {
        return head + `<h4>${icon('node_ruins', 'big')} Развалины</h4><p>Здесь были катакомбы. Своды рухнули, ходов больше нет.</p>`;
      }
      if (k >= 0 && w.nodes[k].type === 'cave') {
        const def = G.NODES.cave, e = g.expeditionAt(k);
        const max = g.caveMax(k), d = g.caveDepth(k);
        const word = max === 1 ? 'ярус' : max < 5 ? 'яруса' : 'ярусов';
        const pips = Array.from({ length: max }, (_, j) => `<i class="${j < d ? 'done' : ''}"></i>`).join('');
        return head + `<h4>${icon('node_cave', 'big')} ${def.name}</h4>
          <div class="row depth">Максимум <b>${max} ${word}</b> <span class="pips">${pips}</span></div>
          <div class="row">Пройдено ${d} из ${max}. После ${max}-го яруса своды рухнут.</div>
          <p>${def.desc}</p>
          <div class="row">Опасность: <b>неизвестна</b> — каждый спуск как повезёт</div>
          <div class="row">Поход: ${g.caveTime(k)} с. Чем глубже, тем богаче добыча.</div>
          <div class="hint">${e ? `Житель внутри: ещё ${Math.ceil(e.t)} с` : g.idle > 0 ? 'Клик — отправить жителя' : 'Нет свободных жителей'}</div>`;
      }
      if (k >= 0) {
        const n = w.nodes[k], def = G.NODES[n.type];
        const on = g.nodeW[k];
        const conn = g.connected(i);
        return head + `<h4>${icon('node_' + n.type, 'big')} ${def.name}</h4>
          <div class="row">Добыча: ${resIcon(def.res)} <b>${(on ? g.nodeRate(k) : def.rate * g.prodMult(def.res) * (conn ? 1 + g.roadBonus() : 1)).toFixed(2)}/с</b></div>
          <div class="row">Житель: <b>${on ? 'работает' : 'нет'}</b></div>
          ${(() => { const owner = g.claimedBy(k); const bt = Object.keys(G.BUILDINGS).find((t) => (G.BUILDINGS[t].near || []).includes(n.type)); if (!bt) return ''; return owner >= 0 ? `<div class="row">Мастерская: <b>${G.BUILDINGS[g.bldAt.get(owner).t].name.toLowerCase()}</b></div>` : `<div class="row dim">Можно поставить: ${G.BUILDINGS[bt].name.toLowerCase()}</div>`; })()}
          <div class="row ${conn ? '' : 'dim'}">${conn ? `Дорога: <b>+${Math.round(g.roadBonus() * 100)}%</b> к добыче` : `Без дороги. Проведите её от главного здания: +${Math.round(g.roadBonus() * 100)}% к добыче`}</div>
          <div class="hint">${on ? 'Клик — снять жителя' : g.idle > 0 ? 'Клик — поставить жителя' : 'Нет свободных жителей'}</div>`;
      }
      if (b) {
        const def = G.BUILDINGS[b.t];
        if (b.t === 'hall') {
          return head + `<h4>${icon('hall' + g.s.hallLvl, 'big')} ${g.hallName()} · ${G.roman(g.s.hallLvl)}</h4>
            <div class="row">Мест: <b>${g.capOf('hall')}</b></div><div class="row dim">Улучшается кнопкой слева внизу.</div>`;
        }
        let body = `<h4>${icon(b.t, 'big')} ${def.name}</h4>`;
        if (!b.on) body += `<div class="row bad">Нет дороги к главному зданию — не работает</div>`;
        if (def.cap) body += `<div class="row">Жильё: <b>${b.on ? g.capOf(b.t) : 0}</b> мест</div>`;
        if (def.input) {
          const io = (o) => Object.keys(o).map((r) => `${o[r]} ${resIcon(r)}`).join(' ');
          const sp = g.bldSpeed(i);
          body += `<div class="row">${io(def.input)} → ${io(def.output)} за ${(def.time / sp).toFixed(1)} с</div>
            <div class="row">Состояние: <b class="${(b.w && b.stalled) || !b.on ? 'bad' : ''}">${!b.on ? 'нет дороги' : !b.w ? 'нет рабочего' : b.stalled ? 'не хватает сырья' : 'работает'}</b></div>
            <div class="hint">${b.w ? 'Клик — снять рабочего' : g.idle > 0 ? 'Клик — поставить рабочего' : 'Нет свободных жителей'}</div>`;
        }
        if (b.t === 'market') {
          const m = g.s.market;
          body += `<div class="row">Торговец: <b>${b.w ? 'есть' : 'нет'}</b>${m.auto ? ` · авто: ${resIcon(m.from)} → ${resIcon(m.to)}` : ''}</div>
            <div class="hint">Клик — открыть рынок</div>`;
        }
        if (b.t === 'tower') body += `<div class="row">Авторазведка: +${def.autoclick} клик/с</div>`;
        if (b.t === 'obelisk') body += `<div class="row">+${Math.round(def.prestige * 100)}% престижа при отплытии</div>`;
        return head + body;
      }
      if (g.roads[i]) return `<div class="row">Дорога${g.roadConn[i] ? ' · соединена с главным зданием' : ' · <span class="bad">не соединена с главным зданием</span>'}</div>`;
      return '';
    },

    confirmRoad(res, onBuild, onCancel) {
      const g = G.Game, n = res.pave.length;
      const cost = g.roadCost(n);
      const ok = g.canAfford(cost);
      const reuse = res.route.filter((i) => g.roads[i]).length;
      this.modal({
        title: 'Проложить дорогу?',
        sub: 'Путь подсвечен на карте',
        light: true,
        html: `<p>Новых клеток: <b>${n}</b>${reuse ? `, ещё ${reuse} по готовой дороге` : ''}.</p>
          <p>Стоимость: ${this.costHtml(cost)}</p>
          ${ok ? '' : `<p class="bad">Не хватает: ${g.missing(cost)}</p>`}`,
        buttons: ok
          ? [{ label: 'Строить', primary: true, onClick: onBuild }, { label: 'Отмена' }]
          : [{ label: 'Понятно', primary: true }],
        onClose: onCancel,
      });
    },

    // ---------- улучшения города: окно открывается вверх над кнопкой
    // эффект улучшения в едином формате: «+20%», «−10%»
    upEffect(id, lvl) {
      const v = G.UPGRADES[id].pct * lvl;
      return (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v) + '%';
    },
    toggleUps() {
      if ($('#ups').classList.contains('show')) { this.closeUps(); return; }
      this.hideTip();
      $('#ups').classList.add('show');
      this.renderUps();
      this.placeUps();
      G.Audio.tick();
    },
    closeUps() { $('#ups').classList.remove('show'); },
    placeUps() {
      const btn = $('#btn-ups').getBoundingClientRect(), box = $('#ups');
      const w = Math.min(420, window.innerWidth - 20);
      box.style.width = w + 'px';
      box.style.left = Math.max(10, Math.min(window.innerWidth - w - 10, btn.right - w)) + 'px';
      box.style.bottom = (window.innerHeight - btn.top + 12) + 'px';
      box.style.maxHeight = Math.max(200, btn.top - 80) + 'px';
    },
    renderUps(soft) {
      const g = G.Game, box = $('#ups');
      const rows = Object.keys(G.UPGRADES).map((id) => {
        const d = G.UPGRADES[id], lvl = g.up(id), max = lvl >= d.max;
        const cost = max ? null : g.upCost(id), ok = !max && g.canAfford(cost);
        // каждая карточка — четыре строки друг за другом, одинаковой высоты
        return `<div class="up-row ${max ? 'max' : ''}">
          <img class="up-ic" src="${G.ICON_URL[d.icon]}" alt="">
          <div class="up-main">
            <div class="up-name"><span class="up-title">${d.name}</span><span class="up-lvl">${lvl}/${d.max}</span></div>
            <div class="up-line">${this.upEffect(id, 1)} ${d.desc}</div>
            <div class="up-line dim">Сейчас: ${lvl ? this.upEffect(id, lvl) : 'нет'}</div>
            <div class="up-cost">${max ? '<span class="dim">Улучшено до предела</span>' : this.costHtml(cost, true)}</div>
          </div>
          ${max ? '<span class="up-buy up-max">Макс.</span>' : `<button class="btn small up-buy ${ok ? 'primary' : ''}" data-id="${id}" ${ok ? '' : 'disabled'}>Улучшить</button>`}
        </div>`;
      }).join('');
      const html = `<div class="up-head"><div><b>Улучшения города</b><div class="dim">Действуют до конца острова</div></div><button class="btn icon-only small up-x" aria-label="Закрыть">×</button></div>${rows}`;
      if (soft && box.dataset.html === html) return;
      box.dataset.html = html;
      const scroll = box.scrollTop;
      box.innerHTML = html;
      box.scrollTop = scroll;
    },
    onUpsClick(e) {
      const t = e.target.closest('button');
      if (!t) return;
      if (t.classList.contains('up-x')) { this.closeUps(); return; }
      const id = t.dataset.id;
      if (!id) return;
      const r = G.Game.buyUp(id);
      if (r.ok) { G.Audio.coin(); this.toast(`${G.UPGRADES[id].name}: уровень ${G.Game.up(id)} · ${this.upEffect(id, G.Game.up(id))} ${G.UPGRADES[id].desc}`); }
      else { G.Audio.error(); this.toast(r.reason, 'bad'); }
      this.renderUps();
    },

    // ---------- рынок: бартер и авто-обмен
    openMarket(i) {
      this.marketI = i;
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
    renderMarket(soft) {
      const g = G.Game, m = g.s.market, box = $('#market .mk-box');
      const b = g.bldAt.get(this.marketI);
      if (!b) { this.closeMarket(); return; }
      const amtOf = (a) => (a === 'half' ? Math.floor(g.s.res[m.from] / 2) : a === 'all' ? Math.floor(g.s.res[m.from]) : a);
      const give = Math.min(amtOf(this.mkAmt), Math.floor(g.s.res[m.from]));
      const rate = g.tradeRate(m.from, m.to);
      const get = Math.floor(give * rate);
      const resBtns = (side) => G.RES_ORDER.map((r) => `<button class="btn small mk-r ${m[side] === r ? 'sel' : ''}" data-side="${side}" data-r="${r}" title="${G.RES[r].name}">${resIcon(r)}<span>${G.fmt(g.s.res[r])}</span></button>`).join('');
      const per = rate >= 1 ? `1 ${resIcon(m.from)} → ${rate.toFixed(2)} ${resIcon(m.to)}` : `${(1 / rate).toFixed(1)} ${resIcon(m.from)} → 1 ${resIcon(m.to)}`;
      const sp = g.autoTradeSpeed();
      const rateTxt = m.from === m.to ? '<span class="bad">Выберите разные ресурсы</span>' : per;
      const row = (label, body) => `<div class="mk-row"><div class="mk-lab">${label}</div><div class="mk-val">${body}</div></div>`;
      const html = `
        <div class="up-head"><div><b>${icon('market')} Рынок</b><div class="dim">Бартер по курсу добычи · комиссия ${Math.round(g.marketFee() * 100)}%</div></div><button class="btn icon-only small mk-x" aria-label="Закрыть">×</button></div>
        ${b.on ? '' : '<div class="mk-sec"><div class="bad">Нет дороги к главному зданию — рынок закрыт</div></div>'}
        <div class="mk-sec">
          ${row('Отдаю', `<div class="mk-res">${resBtns('from')}</div>`)}
          ${row('Получаю', `<div class="mk-res">${resBtns('to')}</div>`)}
        </div>
        <div class="mk-sec">
          ${row('Курс', rateTxt)}
          ${row('Сколько', `<div class="mk-amt">${[10, 50, 100, 500, 'half', 'all'].map((a) => `<button class="btn small ${this.mkAmt === a ? 'sel' : ''}" data-amt="${a}">${a === 'half' ? '½' : a === 'all' ? 'всё' : a}</button>`).join('')}</div>`)}
          ${row('', `<button class="btn small primary mk-go" ${give > 0 && get > 0 && b.on && m.from !== m.to ? '' : 'disabled'}>Обменять ${give} ${resIcon(m.from)} → ${get} ${resIcon(m.to)}</button>`)}
        </div>
        <div class="mk-sec">
          ${row('Авто-обмен', `<button class="btn small mk-auto ${m.auto ? 'sel' : ''}">${m.auto ? 'Включён' : 'Выключен'}</button><span class="mk-note">${resIcon(m.from)} → ${resIcon(m.to)}</span>`)}
          ${row('Оставлять', `<button class="btn small" data-keep="-">−</button><b class="mk-keep">${m.keep}</b><button class="btn small" data-keep="+">+</button><span class="mk-note">${resIcon(m.from)} не трогать</span>`)}
          ${row('Торговец', `<button class="btn small mk-worker">${b.w ? 'Снять' : 'Поставить'}</button><span class="mk-note">${b.w ? 'на месте' : 'нет'}</span>`)}
          ${row('Скорость', `<span class="mk-note">${sp > 0 ? `${sp.toFixed(2)} ${resIcon(m.from)} в секунду` : 'нужен торговец на рынке с дорогой'}</span>`)}
        </div>`;
      if (soft && box.dataset.html === html) return;
      box.dataset.html = html;
      box.innerHTML = html;
    },
    bindMarket() {
      const root = $('#market');
      root.addEventListener('click', (e) => {
        if (e.target === root) { this.closeMarket(); return; }
        const g = G.Game, m = g.s.market;
        const t = e.target.closest('button');
        if (!t) return;
        if (t.classList.contains('mk-x')) { this.closeMarket(); return; }
        if (t.dataset.side) { m[t.dataset.side] = t.dataset.r; G.Audio.tick(); }
        else if (t.dataset.amt) { this.mkAmt = isNaN(+t.dataset.amt) ? t.dataset.amt : +t.dataset.amt; G.Audio.tick(); }
        else if (t.dataset.keep) {
          const steps = [0, 10, 25, 50, 100, 200, 500, 1000, 2000, 5000];
          let idx = steps.indexOf(m.keep); if (idx < 0) idx = 3;
          m.keep = steps[G.clamp(idx + (t.dataset.keep === '+' ? 1 : -1), 0, steps.length - 1)];
          G.Audio.tick();
        } else if (t.classList.contains('mk-go')) {
          const amt = this.mkAmt === 'half' ? Math.floor(g.s.res[m.from] / 2) : this.mkAmt === 'all' ? Math.floor(g.s.res[m.from]) : this.mkAmt;
          const r = g.trade(m.from, m.to, Math.min(amt, Math.floor(g.s.res[m.from])));
          if (r.ok) { G.Audio.coin(); this.toast(`Обмен: −${r.give} ${resIcon(m.from)} +${r.get} ${resIcon(m.to)}`); }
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
      card.innerHTML = `<div class="ev-title">${opts.title}</div><p>${opts.text}</p><div class="ev-foot">${opts.loot ? `<div class="ev-loot">${opts.loot}</div>` : '<div></div>'}<button class="btn small">Понятно</button></div>`;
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

    askVoyage(first) {
      const g = G.Game;
      const gain = g.prestigeGain();
      this.modal({
        title: first ? 'Остров колонизирован!' : 'Путешествие',
        sub: 'Все области открыты',
        html: `<p>${first ? 'Туман рассеялся — весь остров ваш.' : 'Весь остров открыт.'} Отправиться в путешествие в поисках нового острова?</p>
          <p>Вы получите <b>${gain}</b> ${icon('ic_star')} очков престижа. Их число растёт от количества жителей (сейчас ${g.s.pop}).</p>
          <p class="dim">Остров, постройки и ресурсы останутся позади. Навыки престижа сохраняются навсегда.</p>`,
        buttons: [
          { label: 'Да', primary: true, onClick: () => { g.startVoyage(); G.Prestige.open('voyage'); } },
          { label: 'Нет', onClick: () => { if (first) this.toast('Можно отплыть позже — кнопка «Путешествие» наверху'); } },
        ],
      });
    },

    openMenu() {
      this.modal({
        title: 'Меню',
        sub: 'Сохранение и новая игра',
        html: `<p>Игра сохраняется автоматически каждые 15 секунд и при закрытии вкладки.</p>
          <p class="dim">Остров №${G.Game.s.prestige.islands + 1} · кликов по туману: ${G.Game.s.stats.clicks} · построек: ${G.Game.s.stats.built}</p>`,
        buttons: [
          { label: 'Сохранить', primary: true, onClick: () => { G.Game.save(); this.toast('Игра сохранена'); } },
          { label: 'Новая игра', onClick: () => this.confirmReset() },
          { label: 'Закрыть' },
        ],
      });
    },
    confirmReset() {
      this.modal({
        title: 'Начать заново?',
        sub: 'Это нельзя отменить',
        html: '<p>Весь прогресс, включая престиж и навыки, будет удалён.</p>',
        buttons: [
          { label: 'Удалить всё', onClick: () => { G.Game.resetAll(); this.toast('Новая игра'); } },
          { label: 'Отмена', primary: true },
        ],
      });
    },

    tick() {
      this.updateTop();
      this.updateToolbar();
    },
  });
})();
