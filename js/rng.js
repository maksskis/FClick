// Детерминированный ГСЧ, шум и мелкие утилиты
(function () {
  const G = (window.G = window.G || {});

  G.mulberry32 = function (a) {
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  G.hash = function (x, y, s) {
    let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1442695041)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h = h ^ (h >>> 16);
    return (h >>> 0) / 4294967296;
  };

  G.noise2 = function (x, y, s) {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = G.hash(xi, yi, s), b = G.hash(xi + 1, yi, s);
    const c = G.hash(xi, yi + 1, s), d = G.hash(xi + 1, yi + 1, s);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };

  G.fbm = function (x, y, s, oct) {
    oct = oct || 4;
    let sum = 0, amp = 1, f = 1, norm = 0;
    for (let i = 0; i < oct; i++) {
      sum += amp * G.noise2(x * f, y * f, s + i * 131);
      norm += amp;
      amp *= 0.5;
      f *= 2;
    }
    return sum / norm;
  };

  // Минимальная бинарная куча для Дейкстры
  G.Heap = class {
    constructor() { this.k = []; this.v = []; }
    get size() { return this.k.length; }
    // без временных массивов при перестановках — поиск пути не нагружает сборщик мусора
    push(key, val) {
      const k = this.k, v = this.v;
      let i = k.length;
      k.push(key); v.push(val);
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (k[p] <= key) break;
        k[i] = k[p]; v[i] = v[p];
        i = p;
      }
      k[i] = key; v[i] = val;
    }
    pop() {
      const k = this.k, v = this.v;
      const topK = k[0], topV = v[0];
      const lk = k.pop(), lv = v.pop();
      const n = k.length;
      if (n) {
        let i = 0;
        for (;;) {
          const l = i * 2 + 1, r = l + 1;
          let m = -1, mk = lk;
          if (l < n && k[l] < mk) { m = l; mk = k[l]; }
          if (r < n && k[r] < mk) { m = r; mk = k[r]; }
          if (m < 0) break;
          k[i] = k[m]; v[i] = v[m];
          i = m;
        }
        k[i] = lk; v[i] = lv;
      }
      this.lastKey = topK;
      return topV;
    }
  };

  G.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

  G.fmt = function (n) {
    if (n === undefined || n === null || isNaN(n)) return '0';
    const a = Math.abs(n);
    if (a < 1000) return String(Math.floor(n));
    const units = ['', 'K', 'M', 'B', 'T'];
    let u = 0, x = a;
    while (x >= 1000 && u < units.length - 1) { x /= 1000; u++; }
    return (n < 0 ? '-' : '') + (x >= 100 ? x.toFixed(0) : x >= 10 ? x.toFixed(1) : x.toFixed(2)) + units[u];
  };

  // коротко, не длиннее 4 знаков: 950, 1.2K, 35K, 120K, 1.5M, 42M
  G.fmtShort = function (n) {
    if (n < 1000) return String(Math.floor(n));
    const units = ['K', 'M', 'B', 'T'];
    let u = 0, x = n / 1000;
    while (x >= 1000 && u < units.length - 1) { x /= 1000; u++; }
    if (x >= 999.5 && u < units.length - 1) { x /= 1000; u++; }
    return (x >= 9.95 ? Math.round(x) : Math.round(x * 10) / 10) + units[u];
  };

  G.fmtRate = function (r) {
    const a = Math.abs(r);
    const s = a >= 100 ? a.toFixed(0) : a >= 10 ? a.toFixed(1) : a.toFixed(2);
    return (r >= 0 ? '+' : '−') + s;
  };
})();
