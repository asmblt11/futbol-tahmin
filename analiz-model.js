// Son 7 maça dayalı xG modeli. Hem sitede (tarayıcı) hem Node'da (veri üretimi, geriye test) kullanılır.
(function (g) {
  const AYAR = { son: 7, xgAgirlik: 0.7, buzulme: 3, rho: -0.06 };
  const topla = (a, f) => a.reduce((p, x) => p + f(x), 0);
  const ort = (a, f) => { const v = a.map(f).filter((x) => x != null); return v.length ? v.reduce((p, x) => p + x, 0) / v.length : null; };
  const poisDizi = (l, n) => { const d = [Math.exp(-l)]; for (let k = 1; k <= n; k++) d.push(d[k - 1] * l / k); return d; };
  const ustu = (l, cizgi) => 1 - topla(poisDizi(l, Math.floor(cizgi)), (x) => x);

  // Bir maçın xG'sinden beklenen puan
  function xPuan(xg, xga) {
    const a = poisDizi(xg, 12), b = poisDizi(xga, 12);
    let w = 0, d = 0, t = 0;
    for (let i = 0; i <= 12; i++) for (let j = 0; j <= 12; j++) { const p = a[i] * b[j]; t += p; if (i > j) w += p; else if (i === j) d += p; }
    return (3 * w + d) / t;
  }

  // maçlar: [{g, ga, xg, xga, xpts, s, si, rs, rsi, top, k, rk, kart, rkart, tac, rtac}]
  function form(maclar) {
    const m = maclar.slice(0, AYAR.son);
    const o = (k) => ort(m, (x) => x[k]);
    const puan = topla(m, (x) => (x.g > x.ga ? 3 : x.g === x.ga ? 1 : 0));
    const f = { n: m.length, puan, xpts: topla(m, (x) => x.xpts ?? 0) };
    for (const k of ['g', 'ga', 'xg', 'xga', 's', 'si', 'rs', 'rsi', 'top', 'k', 'rk', 'kart', 'rkart', 'tac', 'rtac']) f[k] = o(k);
    f.xgd = f.xg != null ? f.xg - f.xga : null;
    f.isabet = f.s ? f.si / f.s : null;
    return f;
  }

  // lig: {ev, dep (takım başı ort. xG), korner, kart, tac (takım başı ort.)}
  function tahmin(evMac, depMac, lig) {
    const E = evMac.slice(0, AYAR.son), D = depMac.slice(0, AYAR.son);
    if (E.length < 3 || D.length < 3) return null;
    const L = (lig.ev + lig.dep) / 2, K = AYAR.buzulme, w = AYAR.xgAgirlik;
    const karma = (x, gol, xg) => (x[xg] == null ? x[gol] : w * x[xg] + (1 - w) * x[gol]);
    const guc = (m, gol, xg) => (topla(m, (x) => karma(x, gol, xg)) + K * L) / (m.length + K);
    const lh = guc(E, 'g', 'xg') * guc(D, 'ga', 'xga') / L * (lig.ev / L);
    const la = guc(D, 'g', 'xg') * guc(E, 'ga', 'xga') / L * (lig.dep / L);

    const G = 10, ph = poisDizi(lh, G), pa = poisDizi(la, G), mat = [];
    let t = 0;
    for (let i = 0; i <= G; i++) {
      mat[i] = [];
      for (let j = 0; j <= G; j++) {
        let p = ph[i] * pa[j];
        if (!i && !j) p *= 1 - lh * la * AYAR.rho; else if (!i && j === 1) p *= 1 + lh * AYAR.rho;
        else if (i === 1 && !j) p *= 1 + la * AYAR.rho; else if (i === 1 && j === 1) p *= 1 - AYAR.rho;
        mat[i][j] = p; t += p;
      }
    }
    const r = { lh, la, p1: 0, pX: 0, p2: 0, o15: 0, o25: 0, o35: 0, o55: 0, btts: 0 };
    const skorlar = [];
    for (let i = 0; i <= G; i++) for (let j = 0; j <= G; j++) {
      const p = (mat[i][j] /= t);
      if (i > j) r.p1 += p; else if (i === j) r.pX += p; else r.p2 += p;
      if (i + j > 1) r.o15 += p; if (i + j > 2) r.o25 += p; if (i + j > 3) r.o35 += p; if (i + j > 5) r.o55 += p;
      if (i && j) r.btts += p;
      skorlar.push({ s: `${i}-${j}`, p });
    }
    r.skorlar = skorlar.sort((a, b) => b.p - a.p).slice(0, 5);
    r.mat = mat.slice(0, 6).map((s) => s.slice(0, 6));

    // korner / kart / taç: takımın kendi ortalaması ile rakibin "yaptırdığı" ortalamanın ortası, lige doğru büzülmüş
    const beklenen = (kendi, rakip, k, rk, lort) => {
      const a = ort(kendi, (x) => x[k]), b = ort(rakip, (x) => x[rk]);
      if (a == null || b == null || lort == null) return null;
      return ((a + b) / 2 * kendi.length + lort * K) / (kendi.length + K);
    };
    for (const [ad, k, rk] of [['korner', 'k', 'rk'], ['kart', 'kart', 'rkart'], ['tac', 'tac', 'rtac']]) {
      const h = beklenen(E, D, k, rk, lig[ad]), a = beklenen(D, E, k, rk, lig[ad]);
      r[ad] = h == null || a == null ? null : { ev: h, dep: a, top: h + a };
    }
    if (r.korner) for (const c of [8.5, 9.5, 10.5]) r.korner['u' + c] = ustu(r.korner.top, c);
    if (r.kart) for (const c of [3.5, 4.5, 5.5]) r.kart['u' + c] = ustu(r.kart.top, c);
    return r;
  }

  g.AnalizModel = { AYAR, form, tahmin, xPuan, ustu };
})(typeof window !== 'undefined' ? window : globalThis);
