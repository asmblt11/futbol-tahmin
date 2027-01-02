// Günlük tahminler, en güvenilen seçim, Günün Kuponu ve tutma karnesi -> veri\tahmin.js
// Kullanım: node tahmin.mjs   (önce fetch / istatistik / bulten / analiz çalışmış olmalı)
import { readFile, writeFile } from 'node:fs/promises';

const oku = (f) => readFile(new URL(f, import.meta.url), 'utf8');
globalThis.window = globalThis;
for (const f of ['./veri/veri.js', './veri/istatistik.js', './veri/bulten.js', './veri/analiz.js']) new Function(await oku(f))();
await import('./analiz-model.js');
await oku('./veri/hakem.js').then((x) => new Function(x)()).catch(() => {}); // atanan hakemler (hakem.mjs)
const HAM = JSON.parse(await oku('./veri/analiz.json'));
// istatistiği henüz gelmemiş bitmiş maçların skoru bültenden (gol ve KG seçimleri beklemeden sonuçlanır)
const bultenSkor = new Map();
for (const [lig, L] of Object.entries(window.BULTEN.ligler)) for (const e of L) {
  if (!e.status.type.completed || HAM.maclar[e.id]) continue;
  const taraf = (x) => { const t = e.competitions[0].competitors.find((y) => y.homeAway === x); return { ad: t.team.displayName, g: +t.score }; };
  bultenSkor.set(e.id, { id: e.id, lig, t: e.date, h: taraf('home'), a: taraf('away') });
}
// bir önceki çalışmanın çıktısı: başlamış maçlar maç öncesi hâliyle buradan taşınır
const onceki = await oku('./veri/tahmin.js').then((x) => JSON.parse(x.slice(x.indexOf('=') + 1).trim().replace(/;$/, ''))).catch(() => null);
const oncekiMac = new Map([...(onceki?.biten || []), ...(onceki?.maclar || [])].map((m) => [String(m.id), m]));
const EKSIK = await oku('./veri/eksik.json').then(JSON.parse).catch(() => ({ mac: {} }));
const karne = await oku('./veri/karne.json').then(JSON.parse).catch(() => ({ kayit: {}, kupon: {} }));
if (karne.surKural !== 3) Object.assign(karne, { sur: {}, surKural: 3 }); // sürpriz kuralı değişti: eski kayıtlar karışmasın
if (karne.skuponKural !== 4) Object.assign(karne, { skupon: {}, skuponKural: 4 });

// Ayarlar Ağustos–Ekim 2026 maçlarında seçildi, Kasım–Aralık maçlarında sınandı
const AYAR = {
  hl: 150, K: 4, pencere: 540, xg: 0.35, // gol gücü: yarı ömür, büzülme, xG ağırlığı
  piyasa: 0.85,                          // beklenen golde piyasanın payı
  korner: { hl: 60, K: 30, sabit: 5 }, kart: { hl: 60, K: 14, sabit: 5 }, hakemK: 8,
  sut: { hl: 120, K: 4, sabit: 12 }, isabet: { hl: 250, K: 8, sabit: 4.3 },
  sutSacilim: 1.25, // toplam şut Poisson'dan dağınık: varyans / ortalama
  // ev sahibinin bu sezon evindeki, deplasmanın dışarıdaki oyunu (v), son 5 maçın formu (f), isabetli şutu gole çevirme (c)
  v: 0.1, f: 0.1, c: 0.2, // geçmiş maçlarda ölçüldü: büyütmek tahmini kötüleştiriyor
  ...JSON.parse(process.env.AYAR || '{}'),
};
const GUN = 86400000, simdi = Date.now();
const trGun = (t) => new Date(t).toLocaleDateString('sv-SE', { timeZone: 'Europe/Istanbul' });
const site = (lig, ad) => window.ISTATISTIK.ligler[lig]?.takim?.[ad] || ad;
const yuv = (x, n = 3) => (x == null ? null : Math.round(x * 10 ** n) / 10 ** n);
const ham = Object.entries(HAM.maclar).map(([id, m]) => ({ id, ...m, gun: m.t.slice(0, 10) })).sort((a, b) => a.t.localeCompare(b.t));

// ---------- geçmiş goller + xG ----------
const sutXg = (t) => { const k = t.bf != null ? HAM.katsayi.buyuk : HAM.katsayi.sade;
  const x = t.bf != null ? [t.si, t.s - t.si, t.bf + t.bk, t.pen || 0] : [t.si, t.s - t.si, t.pen || 0];
  return x.reduce((p, v, i) => p + v * k[i], 0); };
const xgMap = new Map();
for (const m of ham) {
  if (m.h.s == null || m.a.s == null) continue;
  const olcum = m.h.xg != null && m.h.xg + m.a.xg > 0;
  const k = `${m.lig}|${site(m.lig, m.h.ad)}|${site(m.lig, m.a.ad)}`;
  (xgMap.get(k) || xgMap.set(k, []).get(k)).push({ t: +new Date(m.gun), h: olcum ? m.h.xg : sutXg(m.h), a: olcum ? m.a.xg : sutXg(m.a) });
}
const iyMap = new Map();
for (const m of ham) if (m.o?.iy) {
  const k = `${m.lig}|${site(m.lig, m.h.ad)}|${site(m.lig, m.a.ad)}`;
  (iyMap.get(k) || iyMap.set(k, []).get(k)).push({ t: +new Date(m.gun), iy: m.o.iy });
}
// ESPN'de olmayan alt liglerin ilk yarı skorları (eksik.mjs her gün biriktirir)
HAM.sdbIy = { ...HAM.sdbIy, ...(await oku('./veri/iy-ek.json').then(JSON.parse).catch(() => ({}))) };
const gecmis = window.LIG_VERISI.flatMap((l) => l.matches.map((x) => {
  const t = +new Date(x.date);
  const e = (xgMap.get(`${l.id}|${x.home}|${x.away}`) || []).find((m) => Math.abs(m.t - t) <= GUN);
  const iy = x.hh != null ? [x.hh, x.ha] : (iyMap.get(`${l.id}|${x.home}|${x.away}`) || []).find((m) => Math.abs(m.t - t) <= GUN)?.iy || HAM.sdbIy?.[`${l.id}|${x.date}|${x.home}`] || null;
  return { lig: l.id, t, h: x.home, a: x.away, hg: x.hg, ag: x.ag, hx: e?.h ?? null, ax: e?.a ?? null, iy };
}));

// ---------- takım gücü (gol, korner, kart için aynı yöntem) ----------
function uydur(rows, K, sabit, tur) {
  const ort = {}, tak = new Map();
  const al = (t) => tak.get(t) || tak.set(t, { att: 1, def: 1, n: 0, gecmis: [] }).get(t);
  for (const r of rows) {
    r.H = al(r.h); r.A = al(r.a); r.H.n++; r.A.n++;
    const L = (ort[r.lig] ||= { w: 0, h: 0, a: 0, n: 0 }); L.w += r.w; L.h += r.w * r.gh; L.a += r.w * r.ga; L.n++;
  }
  for (const L of Object.values(ort)) { L.h /= L.w; L.a /= L.w; }
  for (let it = 0; it < tur; it++) {
    for (const s of tak.values()) { s.num = 0; s.den = 0; s.dn = 0; s.dd = 0; }
    for (const r of rows) {
      const L = ort[r.lig], { H, A } = r;
      H.num += r.w * r.gh; H.den += r.w * L.h * A.def; A.num += r.w * r.ga; A.den += r.w * L.a * H.def;
      H.dn += r.w * r.ga; H.dd += r.w * L.a * A.att; A.dn += r.w * r.gh; A.dd += r.w * L.h * H.att;
    }
    for (const s of tak.values()) { s.att = (s.num + K * sabit) / (s.den + K * sabit); s.def = (s.dn + K * sabit) / (s.dd + K * sabit); }
    if (sabit === 1) { // gol modelinde ortalama takım 1,00 kalsın
      let sa = 0, sd = 0; for (const s of tak.values()) { sa += s.att; sd += s.def; }
      for (const s of tak.values()) { s.att /= sa / tak.size; s.def /= sd / tak.size; }
    }
  }
  // [zaman, evde mi, yaptığı, beklenen, yediği, beklenen]
  for (const r of rows) {
    const L = ort[r.lig], eh = L.h * r.H.att * r.A.def, ea = L.a * r.A.att * r.H.def;
    r.H.gecmis.push([r.t, 1, r.gh, eh, r.ga, ea]); r.A.gecmis.push([r.t, 0, r.ga, ea, r.gh, eh]);
  }
  for (const s of tak.values()) s.gecmis.sort((a, b) => a[0] - b[0]);
  return { ort, tak };
}
const sezonBasi = (t) => { const d = new Date(t); return Date.UTC(d.getUTCMonth() >= 6 ? d.getUTCFullYear() : d.getUTCFullYear() - 1, 6, 1); };
// gerçekleşen / beklenen oranı; az maçta 1'e büzülür
function oran(satir, i, j, K = 3) {
  if (satir.length < 3) return 1;
  let g = 0, b = 0; for (const x of satir) { g += x[i]; b += x[j]; }
  const o = b / satir.length;
  return Math.min(1.5, Math.max(0.65, (g + K * o) / (b + K * o || 1)));
}
function etki(s, ev, t0) {
  const saha = s.gecmis.filter((x) => x[1] === ev && x[0] >= sezonBasi(t0)), son = s.gecmis.slice(-5);
  return { va: oran(saha, 2, 3), vd: oran(saha, 4, 5), fa: oran(son, 2, 3), fd: oran(son, 4, 5) };
}
// iki takımın beklenen değerine saha ve form etkisi
function etkili(model, mac, h, a, l, t0) {
  const H = etki(h, 1, t0), A = etki(a, 0, t0);
  return [l.h * h.att * a.def * (H.va * A.vd) ** AYAR.v * (H.fa * A.fd) ** AYAR.f,
    l.a * a.att * h.def * (A.va * H.vd) ** AYAR.v * (A.fa * H.fd) ** AYAR.f];
}
const onbellek = new Map();
const bir = (k, f) => { if (!onbellek.has(k)) onbellek.set(k, f()); return onbellek.get(k); };
const golModeli = (gun) => bir('gol' + gun, () => {
  const t0 = +new Date(gun), rows = [];
  for (const m of gecmis) {
    const yas = (t0 - m.t) / GUN; if (yas <= 0 || yas > AYAR.pencere) continue;
    rows.push({ h: m.h, a: m.a, lig: m.lig, t: m.t, w: 0.5 ** (yas / AYAR.hl),
      gh: m.hx == null ? m.hg : (1 - AYAR.xg) * m.hg + AYAR.xg * m.hx, ga: m.ax == null ? m.ag : (1 - AYAR.xg) * m.ag + AYAR.xg * m.ax });
  }
  return uydur(rows, AYAR.K, 1, 15);
});
const hakemKaydi = new Map();
for (const [lig, L] of Object.entries(window.ISTATISTIK.ligler)) for (const m of L.maclar) if (m[9]) hakemKaydi.set(`${lig}|${m[0]}|${m[1]}`, m[9]);
const sayimlar = ham.filter((m) => m.h.k != null && m.h.s != null).map((m) => ({ lig: m.lig, gun: m.gun, t: +new Date(m.gun), h: m.h.ad, a: m.a.ad,
  gol: [m.h.g, m.a.g], korner: [m.h.k, m.a.k], sut: [m.h.s, m.a.s], isabet: [m.h.si, m.a.si], kart: [m.h.sk + m.h.kk, m.a.sk + m.a.kk], ref: hakemKaydi.get(`${m.lig}|${m.gun}|${site(m.lig, m.h.ad)}`) || null }));
const sayimModeli = (gun, alan) => bir(alan + gun, () => {
  const t0 = +new Date(gun), o = AYAR[alan], once = sayimlar.filter((m) => m.t < t0);
  const model = uydur(once.map((m) => ({ h: m.h, a: m.a, lig: m.lig, t: m.t, ref: m.ref, w: 0.5 ** ((t0 - m.t) / GUN / o.hl), gh: m[alan][0], ga: m[alan][1] })), o.K, o.sabit, 8);
  model.hakem = new Map();
  for (const m of once) if (m.ref && model.ort[m.lig]) {
    const h = model.hakem.get(m.ref) || { n: 0, v: 0, b: 0 }; h.n++; h.v += m[alan][0] + m[alan][1]; h.b += model.ort[m.lig].h + model.ort[m.lig].a; model.hakem.set(m.ref, h);
  }
  return model;
});

const cevirme = (gun) => bir('cevirme' + gun, () => {
  const t0 = +new Date(gun), bas = sezonBasi(t0), lig = {}, tak = new Map();
  for (const m of sayimlar) {
    if (m.t >= t0 || m.t < bas || m.isabet[0] == null) continue;
    for (const i of [0, 1]) {
      const L = (lig[m.lig] ||= [0, 0]); L[0] += m.gol[i]; L[1] += m.isabet[i];
      const k = (i ? m.a : m.h) + '|' + i, x = tak.get(k) || tak.set(k, [0, 0]).get(k); x[0] += m.gol[i]; x[1] += m.isabet[i];
    }
  }
  return (ligId, ad, i) => { const L = lig[ligId]; if (!L?.[1]) return null; const o = L[0] / L[1], x = tak.get(ad + '|' + i) || [0, 0]; return (x[0] + 15 * o) / (x[1] + 15); };
});

// ---------- olasılıklar ----------
const pois = (l, n = 10) => { const d = [Math.exp(-l)]; for (let k = 1; k <= n; k++) d.push(d[k - 1] * l / k); return d; };
const ustu = (l, c) => 1 - pois(l, Math.floor(c)).reduce((p, x) => p + x, 0);
// ortalamasından dağınık sayımlar (şut) için negatif binom
function ustuNB(l, c, sacilim) {
  const r = l / (sacilim - 1); let p = sacilim ** -r, top = p;
  for (let k = 1; k <= Math.floor(c); k++) { p *= ((k - 1 + r) / k) * (1 - 1 / sacilim); top += p; }
  return 1 - top;
}
function golOlasiliklari(lh, la, cizgi = 2.5) {
  const a = pois(lh), b = pois(la), rho = -0.06, r = { p1: 0, pX: 0, p2: 0, o15: 0, o25: 0, o35: 0, o55: 0, kg: 0, ust: 0, esit: 0 }, sk = [];
  let t = 0;
  for (let i = 0; i <= 10; i++) for (let j = 0; j <= 10; j++) {
    let p = a[i] * b[j];
    if (!i && !j) p *= 1 - lh * la * rho; else if (!i && j === 1) p *= 1 + lh * rho; else if (i === 1 && !j) p *= 1 + la * rho; else if (i === 1 && j === 1) p *= 1 - rho;
    t += p; const g = i + j;
    if (i > j) r.p1 += p; else if (i === j) r.pX += p; else r.p2 += p;
    if (g > 1) r.o15 += p; if (g > 2) r.o25 += p; if (g > 3) r.o35 += p; if (g > 5) r.o55 += p; if (i && j) r.kg += p;
    if (g > cizgi) r.ust += p; else if (g === cizgi) r.esit += p;
    sk.push({ s: `${i}-${j}`, p });
  }
  for (const k in r) r[k] /= t;
  r.ust /= 1 - r.esit;
  r.skorlar = sk.sort((x, y) => y.p - x.p).slice(0, 3).map((x) => [x.s, yuv(x.p / t)]);
  return r;
}
// piyasa oranlarının ima ettiği beklenen goller
function piyasaGol(o) {
  if (!o?.h || !o.d || !o.a) return null;
  const s = 1 / o.h + 1 / o.d + 1 / o.a, fark = (1 / o.h - 1 / o.a) / s;
  const ou = o.cizgi && o.ust && o.alt, hedef = ou ? (1 / o.ust) / (1 / o.ust + 1 / o.alt) : null;
  const coz = (alt, ust, f) => { for (let i = 0; i < 20; i++) { const x = (alt + ust) / 2; if (f(x) > 0) ust = x; else alt = x; } return (alt + ust) / 2; };
  let T = 2.7, pay = 0.5;
  for (let i = 0; i < 3; i++) {
    pay = coz(0.05, 0.95, (x) => { const r = golOlasiliklari(T * x, T * (1 - x)); return r.p1 - r.p2 - fark; });
    T = ou ? coz(0.6, 7, (x) => golOlasiliklari(x * pay, x * (1 - pay), o.cizgi).ust - hedef)
      : coz(0.6, 7, (x) => 1 / o.d / s - golOlasiliklari(x * pay, x * (1 - pay)).pX);
  }
  return [T * pay, T * (1 - pay)];
}

// ---------- tek maç ----------
// mac: {lig, gun, h, a (ESPN adları), oran, hakem}
export function tahminEt(mac) {
  const g = golModeli(mac.gun), H = g.tak.get(site(mac.lig, mac.h)), A = g.tak.get(site(mac.lig, mac.a));
  const L = g.ort[mac.lig];
  if (!H || !A || !L || H.n < 5 || A.n < 5) return null;
  const t0 = +new Date(mac.gun), say = {};
  for (const alan of ['korner', 'kart', 'sut', 'isabet']) {
    const m = sayimModeli(mac.gun, alan), h = m.tak.get(mac.h), a = m.tak.get(mac.a), l = m.ort[mac.lig];
    if (!h || !a || !l || h.n < 5 || a.n < 5) continue;
    let [ev, dep] = etkili(m, mac, h, a, l, t0);
    if (alan === 'kart' && mac.hakem) {
      const x = m.hakem.get(mac.hakem);
      if (x) { const c = (x.v + AYAR.hakemK * (x.b / x.n)) / (x.b + AYAR.hakemK * (x.b / x.n)); ev *= c; dep *= c; }
    }
    const top = ev + dep, cizgiler = { korner: [8.5, 9.5], kart: [3.5, 4.5], sut: [22.5, 25.5], isabet: [7.5, 8.5] }[alan];
    say[alan] = { ev, dep, top, ust: Object.fromEntries(cizgiler.map((c) => [c, alan === 'sut' ? ustuNB(top, c, AYAR.sutSacilim) : ustu(top, c)])) };
  }
  let [lh, la] = etkili(g, mac, H, A, L, t0);
  if (say.isabet && AYAR.c) {
    const cv = cevirme(mac.gun), ch = cv(mac.lig, mac.h, 0), ca = cv(mac.lig, mac.a, 1);
    if (ch && ca) { lh = (1 - AYAR.c) * lh + AYAR.c * say.isabet.ev * ch; la = (1 - AYAR.c) * la + AYAR.c * say.isabet.dep * ca; }
  }
  // eksik oyuncular (yalnız modelin kendi tahminine; piyasa oranı bunları zaten içerir)
  if (mac.eksik) { lh *= mac.eksik[0]; la *= mac.eksik[1]; }
  const model = [lh, la];
  const pz = piyasaGol(mac.oran), w = AYAR.piyasa;
  if (pz) { lh = w * pz[0] + (1 - w) * lh; la = w * pz[1] + (1 - w) * la; }
  const r = golOlasiliklari(lh, la);
  return { lh, la, model, piyasa: !!pz, p1: r.p1, pX: r.pX, p2: r.p2, o15: r.o15, o25: r.o25, o35: r.o35, o55: r.o55, kg: r.kg, skorlar: r.skorlar, ...say };
}

// ---------- ilk yarı, İY/MS ve sürpriz ----------
// İY/MS sırası: ilk yarı (1, 0, 2) x maç sonu (1, 0, 2); 0 = beraberlik
export const IYMS = ['1/1', '1/0', '1/2', '0/1', '0/0', '0/2', '2/1', '2/0', '2/2'];
const sonucNo = (a, b) => (a > b ? 0 : a < b ? 2 : 1);
export const iymsNo = (iy, h, a) => sonucNo(iy[0], iy[1]) * 3 + sonucNo(h, a);
// takımların gollerinin ne kadarını ilk yarıda attığı / yediği (son 540 gün), lig ortalamasına büzülür
const yariModeli = (gun) => bir('yari' + gun, () => {
  const t0 = +new Date(gun), tak = new Map(), lig = {}, tum = [0, 0];
  const al = (k) => tak.get(k) || tak.set(k, { at: [0, 0], ye: [0, 0] }).get(k);
  for (const m of gecmis) {
    if (!m.iy || m.t >= t0 || t0 - m.t > 540 * GUN) continue;
    const L = (lig[m.lig] ||= { g: [0, 0], n: 0, s: Array(9).fill(0) });
    L.g[0] += m.iy[0] + m.iy[1]; L.g[1] += m.hg + m.ag; tum[0] += m.iy[0] + m.iy[1]; tum[1] += m.hg + m.ag; L.n++; L.s[iymsNo(m.iy, m.hg, m.ag)]++;
    const H = al(m.h), A = al(m.a);
    H.at[0] += m.iy[0]; H.at[1] += m.hg; H.ye[0] += m.iy[1]; H.ye[1] += m.ag;
    A.at[0] += m.iy[1]; A.at[1] += m.ag; A.ye[0] += m.iy[0]; A.ye[1] += m.hg;
  }
  const genel = tum[1] ? tum[0] / tum[1] : 0.44;
  const genelS = IYMS.map((_, i) => { let s = 0, n = 0; for (const L of Object.values(lig)) { s += L.s[i]; n += L.n; } return n ? s / n : 1 / 9; });
  const pay = (x, o) => (x[0] + 12 * o) / (x[1] + 12);
  return (ligId, h, a) => {
    const L = lig[ligId], o = L && L.n >= 60 ? L.g[0] / L.g[1] : genel, H = tak.get(h), A = tak.get(a);
    const kis = (x) => Math.min(0.65, Math.max(0.25, x));
    return {
      ev: H && A ? kis(pay(H.at, o) + pay(A.ye, o) - o) : o, dep: H && A ? kis(pay(A.at, o) + pay(H.ye, o) - o) : o,
      taban: L && L.n >= 100 ? L.s.map((x) => x / L.n) : genelS, yarisiz: !L || L.n < 20,
    };
  };
});
// sürpriz (kart ve kupon): ilk yarıyı önde kapatanın maçı kazanamadığı dört sonuçtan olasılığı en yüksek olan
const TERS = ['1/0', '2/0', '2/1', '1/2'].map((k) => IYMS.indexOf(k));
const surBul = (M, taban) => { const i = TERS.reduce((a, b) => (M[b] > M[a] ? b : a)); return { k: IYMS[i], p: yuv(M[i]), taban: yuv(taban[i]) }; };
// yarılar ayrı Poisson; maç sonu toplamları maç tahminiyle (1-X-2) aynı olacak şekilde ölçeklenir
function yariSonuc(t, mac) {
  const y = yariModeli(mac.gun)(mac.lig, site(mac.lig, mac.h), site(mac.lig, mac.a));
  const h1 = pois(t.lh * y.ev, 7), a1 = pois(t.la * y.dep, 7), h2 = pois(t.lh * (1 - y.ev), 7), a2 = pois(t.la * (1 - y.dep), 7);
  const M = Array(9).fill(0);
  for (let i = 0; i <= 7; i++) for (let j = 0; j <= 7; j++) for (let k = 0; k <= 7; k++) for (let l = 0; l <= 7; l++)
    M[sonucNo(i, j) * 3 + sonucNo(i + k, j + l)] += h1[i] * a1[j] * h2[k] * a2[l];
  const ms = [t.p1, t.pX, t.p2];
  for (let c = 0; c < 3; c++) { const s = M[c] + M[3 + c] + M[6 + c]; for (let r = 0; r < 3; r++) M[r * 3 + c] *= s ? ms[c] / s : 0; }
  return {
    iy: [M[0] + M[1] + M[2], M[3] + M[4] + M[5], M[6] + M[7] + M[8]], iyms: M,
    sur: surBul(M, y.taban), yarisiz: y.yarisiz, pay: [yuv(y.ev), yuv(y.dep)],
  };
}
// Sürpriz kupon: ilk yarı verisi olan (sonucu denetlenebilen) farklı maçlardan, sürpriz olasılığı en yüksek 3 maç
export const surprizSec = (maclar) => maclar.filter((m) => m.sur && !m.yarisiz).sort((a, b) => b.sur.p - a.sur.p).slice(0, 3);

// ---------- maç kartındaki döküm: evinde / deplasmanda bu sezon ve son 5 maç ----------
const dokum = (gun) => bir('dokum' + gun, () => {
  const t0 = +new Date(gun), bas = sezonBasi(t0), tak = new Map();
  const ekle = (k, x) => (tak.get(k) || tak.set(k, []).get(k)).push(x);
  for (const m of ham) {
    const t = +new Date(m.gun); if (t >= t0 || t < bas) continue;
    for (const [i, x, y] of [[1, m.h, m.a], [0, m.a, m.h]]) ekle(`${m.lig}|${x.ad}`, { t, ev: i, g: x.g, ye: y.g, k: x.k, kart: x.sk == null ? null : x.sk + x.kk, s: x.s, si: x.si });
  }
  const yedek = new Map(); // istatistik kaynağında olmayan ligler: yalnız goller
  for (const m of gecmis) {
    if (m.t >= t0 || m.t < bas) continue;
    for (const [i, ad, g, ye] of [[1, m.h, m.hg, m.ag], [0, m.a, m.ag, m.hg]]) { const k = `${m.lig}|${ad}`; (yedek.get(k) || yedek.set(k, []).get(k)).push({ t: m.t, ev: i, g, ye }); }
  }
  const ozet = (l) => {
    if (!l.length) return null;
    const o = (a) => { const v = l.map((x) => x[a]).filter((x) => x != null); return v.length ? yuv(v.reduce((p, x) => p + x, 0) / v.length, 2) : null; };
    const ist = l.filter((x) => x.si != null), isabet = ist.reduce((p, x) => p + x.si, 0);
    return { n: l.length, g: o('g'), ye: o('ye'), k: o('k'), kart: o('kart'), s: o('s'), si: o('si'), don: isabet ? yuv(ist.reduce((p, x) => p + x.g, 0) / isabet) : null };
  };
  return (lig, ad, ev) => {
    const l = (tak.get(`${lig}|${ad}`) || yedek.get(`${lig}|${site(lig, ad)}`) || []).slice().sort((a, b) => a.t - b.t);
    if (!l.length) return null;
    const saha = ozet(l.filter((x) => x.ev === ev)), tum = ozet(l), son = ozet(l.slice(-5));
    // form düşüşü: son 5 maç ortalaması sezon ortalamasının belirgin altında
    const dusus = l.length < 10 ? [] : [['g', 'gol', 0.65, 1], ['k', 'korner', 0.7, 3], ['s', 'şut', 0.72, 8], ['si', 'isabetli şut', 0.65, 3]]
      .filter(([a, , oranSinir, enAz]) => tum[a] >= enAz && son[a] != null && son[a] < oranSinir * tum[a]).map(([, ad2]) => ad2);
    return { saha, tum, son, dusus };
  };
});

// ---------- seçenekler, lig ortalaması, en güvenilen ----------
const gol = (m) => m.h.g + m.a.g;
const SECENEK = [
  ['o15', 'Gol', '1,5 Üst', (t) => t.o15, (m) => gol(m) > 1], ['o25', 'Gol', '2,5 Üst', (t) => t.o25, (m) => gol(m) > 2],
  ['o35', 'Gol', '3,5 Üst', (t) => t.o35, (m) => gol(m) > 3], ['kg', 'KG', 'Karşılıklı Gol Var', (t) => t.kg, (m) => m.h.g > 0 && m.a.g > 0],
  ['k85', 'Korner', 'Korner 8,5 Üst', (t) => t.korner?.ust[8.5], (m) => (m.h.k == null ? null : m.h.k + m.a.k > 8.5)],
  ['k95', 'Korner', 'Korner 9,5 Üst', (t) => t.korner?.ust[9.5], (m) => (m.h.k == null ? null : m.h.k + m.a.k > 9.5)],
  ['c35', 'Kart', 'Kart 3,5 Üst', (t) => t.kart?.ust[3.5], (m) => (m.h.sk == null ? null : m.h.sk + m.h.kk + m.a.sk + m.a.kk > 3.5)],
  ['c45', 'Kart', 'Kart 4,5 Üst', (t) => t.kart?.ust[4.5], (m) => (m.h.sk == null ? null : m.h.sk + m.h.kk + m.a.sk + m.a.kk > 4.5)],
];
const ALT_AD = { o15: '1,5 Alt', o25: '2,5 Alt', o35: '3,5 Alt', kg: 'Karşılıklı Gol Yok', k85: 'Korner 8,5 Alt', k95: 'Korner 9,5 Alt', c35: 'Kart 3,5 Alt', c45: 'Kart 4,5 Alt' };
const tabanlar = (gun, lig) => bir('taban' + gun + lig, () => {
  let once = ham.filter((m) => m.lig === lig && m.gun < gun);
  // istatistik kaynağında olmayan ligler: gol ve KG ortalaması sonuç verisinden
  if (once.length < 30) once = gecmis.filter((m) => m.lig === lig && m.t < +new Date(gun)).map((m) => ({ h: { g: m.hg }, a: { g: m.ag } }));
  return Object.fromEntries(SECENEK.map(([k, , , , f]) => { const v = once.map(f).filter((x) => x != null); return [k, v.length >= 30 ? v.filter(Boolean).length / v.length : null]; }));
});
// Lig ortalamasından en çok ayrışan, olasılığı en az %60 olan seçenek.
// 1,5 Üst ve 3,5 Alt kolay seçim olduğu için önerilmez (kullanıcı isteği, 2 Ocak 2027)
const ONERILMEZ = new Set(['o15', '!o35']);
export function enGuvenli(t, gun, lig) {
  const tb = tabanlar(gun, lig), adaylar = [];
  for (const [k, grup, ad, p] of SECENEK) {
    const v = p(t); if (v == null || tb[k] == null) continue;
    adaylar.push({ k, grup, ad, p: v, taban: tb[k] }, { k: '!' + k, grup, ad: ALT_AD[k], p: 1 - v, taban: 1 - tb[k] });
  }
  const s = adaylar.filter((x) => x.p >= 0.6 && !ONERILMEZ.has(x.k)).sort((a, b) => b.p - b.taban - (a.p - a.taban))[0];
  return s ? { k: s.k, grup: s.grup, ad: s.ad, p: yuv(s.p), taban: yuv(s.taban) } : null;
}
const tuttu = (k, m) => { const s = SECENEK.find((x) => x[0] === k.replace('!', '')), v = s[4](m); return v == null ? null : k.startsWith('!') ? !v : v; };
// Günün Kuponu'na yalnız KG Var, 2,5 Üst ve korner (üst/alt) girer; 1,5 Üst, 3,5 Alt ve kart girmez (kullanıcı isteği, 2 Ocak 2027)
const KUPONLUK = new Set(['o25', 'kg', 'k85', '!k85', 'k95', '!k95']);
export function kuponAdayi(t) {
  const adaylar = [];
  for (const [k, grup, ad, p] of SECENEK) {
    const v = p(t); if (v == null) continue;
    adaylar.push({ k, grup, ad, p: v }, { k: '!' + k, grup, ad: ALT_AD[k], p: 1 - v });
  }
  const s = adaylar.filter((x) => KUPONLUK.has(x.k)).sort((a, b) => b.p - a.p)[0];
  return s ? { k: s.k, grup: s.grup, ad: s.ad, p: yuv(s.p) } : null;
}
// farklı maçlardan en yüksek olasılıklı 3 seçim (%85 üstü oran getirmediği için alınmaz)
export const kuponSec = (maclar) => maclar.filter((m) => m.ksec && m.ksec.p >= 0.65 && m.ksec.p <= 0.85).sort((a, b) => b.ksec.p - a.ksec.p).slice(0, 3);

// ---------- 1) yaklaşan maçlar ----------
const ondalik = (a) => { if (a == null) return null; const t = String(a).toUpperCase(); if (t === 'EVEN') return 2; const n = Number(t); return !Number.isFinite(n) || !n ? null : yuv(n > 0 ? 1 + n / 100 : 1 + 100 / -n, 2); };
const formAl = (ad) => {
  const t = window.ANALIZ.takimlar[ad]; if (!t) return null;
  const f = window.AnalizModel.form(t.mac);
  return { n: f.n, puan: f.puan, xpts: yuv(f.xpts, 1), xg: yuv(f.xg, 2), xga: yuv(f.xga, 2), xgd: yuv(f.xgd, 2), top: yuv(f.top, 1), s: yuv(f.s, 1), si: yuv(f.si, 1), k: yuv(f.k, 1), kart: yuv(f.kart, 1), tac: yuv(f.tac, 1),
    tahminiXg: t.mac.some((x) => x.tah), seri: t.mac.map((x) => [x.g > x.ga ? 'G' : x.g === x.ga ? 'B' : 'M', x.rakip, `${x.g}-${x.ga}`, x.xg, x.xga]).reverse() };
};
const olasilikAlanlari = (t) => ({
  lh: yuv(t.lh, 2), la: yuv(t.la, 2), p1: yuv(t.p1), pX: yuv(t.pX), p2: yuv(t.p2), o15: yuv(t.o15), o25: yuv(t.o25), o35: yuv(t.o35), o55: yuv(t.o55), kg: yuv(t.kg), skorlar: t.skorlar,
  korner: t.korner && { ev: yuv(t.korner.ev, 1), dep: yuv(t.korner.dep, 1), top: yuv(t.korner.top, 1), u85: yuv(t.korner.ust[8.5]), u95: yuv(t.korner.ust[9.5]) },
  kart: t.kart && { ev: yuv(t.kart.ev, 1), dep: yuv(t.kart.dep, 1), top: yuv(t.kart.top, 1), u35: yuv(t.kart.ust[3.5]), u45: yuv(t.kart.ust[4.5]) },
  sut: t.sut && { ev: yuv(t.sut.ev, 1), dep: yuv(t.sut.dep, 1), top: yuv(t.sut.top, 1), u225: yuv(t.sut.ust[22.5]), u255: yuv(t.sut.ust[25.5]) },
  isabet: t.isabet && { ev: yuv(t.isabet.ev, 1), dep: yuv(t.isabet.dep, 1), top: yuv(t.isabet.top, 1), u75: yuv(t.isabet.ust[7.5]), u85: yuv(t.isabet.ust[8.5]) },
});
const maclar = [];
for (const [lig, L] of Object.entries(window.BULTEN.ligler)) for (const e of L) {
  const c = e.competitions[0], ev = c.competitors.find((x) => x.homeAway === 'home'), dep = c.competitors.find((x) => x.homeAway === 'away');
  const zaman = +new Date(e.date);
  if (e.status.type.state !== 'pre' || zaman <= simdi) continue;
  const h = ev.team.displayName, a = dep.team.displayName, o = c.odds?.[0], ml = o?.moneyline, tt = o?.total;
  const oran = ml ? { h: ondalik(ml.home?.close?.odds), d: ondalik(ml.draw?.close?.odds), a: ondalik(ml.away?.close?.odds),
    cizgi: Number(String(tt?.over?.close?.line || '').replace(/^[ou]/, '')) || null, ust: ondalik(tt?.over?.close?.odds), alt: ondalik(tt?.under?.close?.odds) } : null;
  const gun = new Date(zaman).toISOString().slice(0, 10);
  const hakem = window.ISTATISTIK.atama.find((x) => x.lig === lig && x.d === gun && x.h === site(lig, h))?.ref || window.HAKEM?.[e.id] || null;
  const eksik = EKSIK.mac[e.id] || null;
  const t = tahminEt({ lig, gun, h, a, oran, hakem, eksik: eksik?.c });
  if (!t) continue;
  const y = yariSonuc(t, { lig, gun, h, a }), d = dokum(gun);
  const fh = formAl(h), fa = formAl(a);
  maclar.push({ id: e.id || `${lig}|${gun}|${h}`, lig, t: e.date, gun: trGun(zaman), h, a, hakem, piyasa: t.piyasa,
    ...olasilikAlanlari(t),
    fh, fa, sec: enGuvenli(t, gun, lig), ksec: kuponAdayi(t),
    iy: y.iy.map((x) => yuv(x)), iyms: y.iyms.map((x) => yuv(x)), sur: y.sur, yarisiz: y.yarisiz, pay: y.pay,
    an: { h: d(lig, h, 1), a: d(lig, a, 0) }, eksik: eksik && { h: eksik.h, a: eksik.a } });
}
maclar.sort((a, b) => a.t.localeCompare(b.t));

// ---------- 2) canlı karne: maç başlayana kadar güncellenir, sonra kilitlenir ----------
for (const m of maclar) { if (m.sec) karne.kayit[m.id] = { t: m.t, gun: m.gun, lig: m.lig, h: m.h, a: m.a, sec: m.sec }; else delete karne.kayit[m.id]; }
const basladi = (id) => karne.kayit[id] && +new Date(karne.kayit[id].t) <= simdi;
for (const gun of [...new Set(maclar.map((m) => m.gun))]) {
  if (karne.kupon[gun]?.some((x) => basladi(x.id))) continue;
  // kupona yalnız tutma oranı geçmiş maçlarda ölçülebilen ligler girer (sdb… = istatistiği olmayan alt ligler)
  const k = kuponSec(maclar.filter((m) => m.gun === gun && !String(m.id).startsWith('sdb')));
  if (k.length === 3) karne.kupon[gun] = k.map((m) => ({ id: m.id, t: m.t, lig: m.lig, h: m.h, a: m.a, sec: m.ksec }));
  else if (karne.kupon[gun]?.some((x) => !KUPONLUK.has(x.sec.k))) delete karne.kupon[gun]; // eski kuralla kalan kupon
}
// sürpriz seçimleri: maç başlayana kadar güncellenir; kupon bir bacağı başlayınca kilitlenir
karne.sur ||= {}; karne.skupon ||= {};
for (const m of maclar) { if (m.sur && !m.yarisiz) karne.sur[m.id] = { t: m.t, gun: m.gun, lig: m.lig, h: m.h, a: m.a, sur: m.sur }; else delete karne.sur[m.id]; }
for (const gun of [...new Set(maclar.map((m) => m.gun))]) {
  if (karne.skupon[gun]?.some((x) => +new Date(x.t) <= simdi)) continue;
  const k = surprizSec(maclar.filter((m) => m.gun === gun));
  if (k.length === 3) karne.skupon[gun] = k.map((m) => ({ id: m.id, t: m.t, lig: m.lig, h: m.h, a: m.a, sur: m.sur }));
  else delete karne.skupon[gun];
}
const sonuclandirSur = (x, id) => {
  const m = HAM.maclar[id], e = m?.o?.iy ? { iy: m.o.iy, hg: m.h.g, ag: m.a.g }
    : gecmis.find((g) => g.iy && g.lig === x.lig && g.h === site(x.lig, x.h) && g.a === site(x.lig, x.a) && Math.abs(g.t - +new Date(x.t.slice(0, 10))) <= GUN);
  if (!e) return;
  x.sonuc = IYMS[iymsNo(e.iy, e.hg, e.ag)]; x.tuttu = x.sonuc === x.sur.k; x.skor = `${e.iy[0]}-${e.iy[1]} / ${e.hg}-${e.ag}`;
};
for (const [id, x] of Object.entries(karne.sur)) if (x.tuttu == null && +new Date(x.t) < simdi) sonuclandirSur(x, id);
for (const l of Object.values(karne.skupon)) for (const x of l) if (x.tuttu == null && +new Date(x.t) < simdi) sonuclandirSur(x, x.id);
const sonuctan = (x) => { const e = gecmis.find((m) => m.lig === x.lig && m.h === x.h && m.a === x.a && Math.abs(m.t - +new Date(x.t.slice(0, 10))) <= GUN);
  return e && { h: { g: e.hg }, a: { g: e.ag } }; };
const sonuclandir = (x, id) => { const m = HAM.maclar[id] || bultenSkor.get(id) || (String(id).startsWith('sdb') && sonuctan(x)); if (!m) return; const v = tuttu(x.sec.k, m); if (v != null) { x.tuttu = v; x.skor = `${m.h.g}-${m.a.g}`; } };
for (const [id, x] of Object.entries(karne.kayit)) if (x.tuttu == null) sonuclandir(x, id);
for (const l of Object.values(karne.kupon)) for (const x of l) if (x.tuttu == null) sonuclandir(x, x.id);
await writeFile(new URL('./veri/karne.json', import.meta.url), JSON.stringify(karne));

// ---------- son 3 günün biten maçları: tahmin yalnız maçtan önceki veriyle, yanında gerçek sonuç ----------
const ilkGun = trGun(simdi - 3 * GUN);
const kaynak = [...ham.filter((m) => m.h.s != null), ...[...bultenSkor.values()].map((m) => ({ ...m, gun: m.t.slice(0, 10) }))].filter((m) => trGun(m.t) >= ilkGun).map((m) => ({ ...m, utc: m.gun, gun: trGun(m.t) }));
const kelimeler = (x) => x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z0-9]+/).filter((w) => w.length > 2);
const benzerAd = (a, b) => kelimeler(a).some((w) => kelimeler(b).includes(w));
const istatistikli = [...kaynak];
for (const x of gecmis) { // istatistik kaynağında olmayan maçlar sonuç verisinden
  if (x.t < +new Date(ilkGun)) continue;
  if (istatistikli.some((m) => m.lig === x.lig && Math.abs(+new Date(m.utc) - x.t) <= GUN && m.h.g === x.hg && m.a.g === x.ag && (benzerAd(site(x.lig, m.h.ad), x.h) || benzerAd(site(x.lig, m.a.ad), x.a)))) continue;
  const d = new Date(x.t).toISOString().slice(0, 10);
  kaynak.push({ id: `sdb:${x.lig}|${d}|${x.h}`, lig: x.lig, t: null, utc: d, gun: d, h: { ad: x.h, g: x.hg }, a: { ad: x.a, g: x.ag }, oran: null });
}
const yayinlanan = (m) => karne.kayit[m.id] || Object.values(karne.kayit).find((x) => x.lig === m.lig && x.h === m.h.ad && x.a === m.a.ad && Math.abs(+new Date(x.t) - +new Date(m.utc)) <= 2 * GUN);
const biten = [];
for (const m of kaynak) {
  const hakem = hakemKaydi.get(`${m.lig}|${m.utc}|${site(m.lig, m.h.ad)}`) || null;
  const t = tahminEt({ lig: m.lig, gun: m.utc, h: m.h.ad, a: m.a.ad, oran: m.oran, hakem });
  if (!t) continue;
  const y = yayinlanan(m), sec = y?.sec || enGuvenli(t, m.utc, m.lig);
  // skoru bültenden gelen maçta oran yok: maçtan önce gösterilen sayılar korunur
  const eski = bultenSkor.has(m.id) ? oncekiMac.get(String(m.id)) : null;
  const ksec = kuponAdayi(t), y2 = yariSonuc(t, { lig: m.lig, gun: m.utc, h: m.h.ad, a: m.a.ad });
  const iySkor = m.o?.iy || gecmis.find((g) => g.iy && g.lig === m.lig && g.h === site(m.lig, m.h.ad) && g.a === site(m.lig, m.a.ad) && Math.abs(g.t - +new Date(m.utc)) <= GUN)?.iy || null;
  const sur = karne.sur[m.id]?.sur || y2.sur;
  biten.push({ ...(eski || { piyasa: t.piyasa, ...olasilikAlanlari(t) }), id: m.id, lig: m.lig, t: m.t, gun: m.gun, h: m.h.ad, a: m.a.ad, hakem,
    sec, yayinlandi: !!y, tuttu: sec ? tuttu(sec.k, m) : null, ksec, ktuttu: ksec ? tuttu(ksec.k, m) : null,
    iy: y2.iy.map((x) => yuv(x)), iyms: y2.iyms.map((x) => yuv(x)), sur, yarisiz: y2.yarisiz, pay: y2.pay, surTuttu: sur && iySkor ? IYMS[iymsNo(iySkor, m.h.g, m.a.g)] === sur.k : null,
    sonuc: { iy: iySkor, h: m.h.g, a: m.a.g, korner: m.h.k != null ? m.h.k + m.a.k : null, kart: m.h.sk != null ? m.h.sk + m.h.kk + m.a.sk + m.a.kk : null,
      sut: m.h.s != null ? [m.h.s, m.a.s] : null, isabet: m.h.si != null ? [m.h.si, m.a.si] : null } });
}
biten.sort((a, b) => (a.gun + (a.t || '')).localeCompare(b.gun + (b.t || '')));
// başlamış, sonucu henüz gelmemiş maçlar listeden düşmesin: maç öncesi hâliyle kalır
const ayniMac = (x, m) => String(x.id) === String(m.id) || (x.lig === m.lig && x.h === m.h && x.a === m.a && x.gun === m.gun);
for (const m of onceki?.maclar || []) {
  const gecen = simdi - +new Date(m.t);
  if (gecen >= 0 && gecen < 36 * 3600000 && !maclar.some((x) => ayniMac(x, m)) && !biten.some((x) => ayniMac(x, m))) {
    if (m.iyms) m.sur = surBul(m.iyms, yariModeli(m.gun)(m.lig, site(m.lig, m.h), site(m.lig, m.a)).taban);
    maclar.push(m);
  }
}
maclar.sort((a, b) => a.t.localeCompare(b.t));
// yayınlanmış kuponu olmayan geçmiş günler için aynı kuralla sonradan hesaplanan kupon
const gecmisKupon = {};
for (const gun of [...new Set(biten.map((m) => m.gun))]) {
  if (karne.kupon[gun]) continue;
  const k = kuponSec(biten.filter((m) => m.gun === gun && !String(m.id).startsWith('sdb') && m.ktuttu != null));
  if (k.length === 3) gecmisKupon[gun] = k.map((m) => ({ id: m.id, t: m.t, lig: m.lig, h: m.h, a: m.a, sec: m.ksec, tuttu: m.ktuttu, skor: `${m.sonuc.h}-${m.sonuc.a}` }));
}
// sürpriz kuponu kaydı olmayan geçmiş günler için de aynısı
const gecmisSurKupon = {};
for (const gun of [...new Set(biten.map((m) => m.gun))]) {
  if (karne.skupon[gun]) continue;
  const k = surprizSec(biten.filter((m) => m.gun === gun && !String(m.id).startsWith('sdb') && m.surTuttu != null));
  if (k.length === 3) gecmisSurKupon[gun] = k.map((m) => ({ id: m.id, t: m.t, lig: m.lig, h: m.h, a: m.a, sur: m.sur, tuttu: m.surTuttu, skor: `${m.sonuc.iy[0]}-${m.sonuc.iy[1]} / ${m.sonuc.h}-${m.sonuc.a}` }));
}

// ---------- 3) karne özetleri ----------
function ozet(secimler, kuponlar) {
  const say = (l) => ({ n: l.length, tutan: l.filter((x) => x.tuttu).length, beklenen: l.length ? yuv(l.reduce((p, x) => p + x.sec.p, 0) / l.length) : null });
  const gruplar = Object.fromEntries(['Gol', 'KG', 'Korner', 'Kart'].map((g) => [g, say(secimler.filter((x) => x.sec.grup === g))]));
  const bitmis = kuponlar.filter((k) => k.every((x) => x.tuttu != null));
  return { toplam: say(secimler), gruplar, kupon: { n: bitmis.length, tutan: bitmis.filter((k) => k.every((x) => x.tuttu)).length, bacak: say(bitmis.flat()) } };
}
// geçmiş sınama: son 60 gün, her maç yalnız ondan önceki verilerle
const sinir = new Date(simdi - 60 * GUN).toISOString().slice(0, 10), gecmisSecim = [], gecmisAday = [], gecmisSur = [];
for (const m of ham) {
  if (m.gun < sinir || m.h.s == null) continue;
  const hakem = hakemKaydi.get(`${m.lig}|${m.gun}|${site(m.lig, m.h.ad)}`) || null;
  const t = tahminEt({ lig: m.lig, gun: m.gun, h: m.h.ad, a: m.a.ad, oran: m.oran, hakem });
  if (!t) continue;
  if (m.o?.iy) { const ys = yariSonuc(t, { lig: m.lig, gun: m.gun, h: m.h.ad, a: m.a.ad });
    if (ys.sur && !ys.yarisiz) gecmisSur.push({ gun: trGun(m.t), sur: ys.sur, sec: ys.sur, yarisiz: false, tuttu: IYMS[iymsNo(m.o.iy, m.h.g, m.a.g)] === ys.sur.k }); }
  const ks = kuponAdayi(t), kv = ks ? tuttu(ks.k, m) : null;
  if (kv != null) gecmisAday.push({ gun: trGun(m.t), sec: ks, ksec: ks, tuttu: kv });
  const sec = enGuvenli(t, m.gun, m.lig); if (!sec) continue;
  const v = tuttu(sec.k, m); if (v != null) gecmisSecim.push({ gun: trGun(m.t), sec, tuttu: v });
}
const gunluk = Object.values(Object.groupBy(gecmisAday, (x) => x.gun)).map(kuponSec).filter((k) => k.length === 3);
const canli = Object.values(karne.kayit).filter((x) => x.tuttu != null).sort((a, b) => b.t.localeCompare(a.t));
const kuponlar = Object.fromEntries(Object.entries(karne.kupon).filter(([g]) => g >= trGun(simdi - 7 * GUN)));
// sürpriz karnesi
const surOzet = (secim, kuponlar) => {
  const say = (l) => ({ n: l.length, tutan: l.filter((x) => x.tuttu).length, beklenen: l.length ? yuv(l.reduce((p, x) => p + x.sur.p, 0) / l.length) : null });
  const bitmis = kuponlar.filter((k) => k.every((x) => x.tuttu != null));
  return { tek: say(secim), kupon: { n: bitmis.length, tutan: bitmis.filter((k) => k.every((x) => x.tuttu)).length } };
};
const surpriz = {
  gecmis: gecmisSurKupon,
  kuponlar: Object.fromEntries(Object.entries(karne.skupon).filter(([g]) => g >= trGun(simdi - 7 * GUN))),
  sinama: surOzet(gecmisSur, Object.values(Object.groupBy(gecmisSur, (x) => x.gun)).map(surprizSec).filter((k) => k.length === 3)),
  canli: surOzet(Object.values(karne.sur).filter((x) => x.tuttu != null), Object.values(karne.skupon)),
};
await writeFile(new URL('./veri/karne.json', import.meta.url), JSON.stringify(karne));
const cikti = {
  guncel: new Date().toISOString(), maclar, kuponlar, biten, gecmisKupon, surpriz,
  karne: { sinama: { gun: 60, ...ozet(gecmisSecim, gunluk) }, canli: { ...ozet(canli, Object.values(karne.kupon)), son: canli.slice(0, 20) } },
};
await writeFile(new URL('./veri/tahmin.js', import.meta.url), `window.TAHMIN=${JSON.stringify(cikti)};\n`);
console.log(`yaklaşan ${maclar.length} maç (${maclar.filter((m) => m.piyasa).length} oranlı), kupon günü ${Object.keys(kuponlar).length}`);
console.log('geçmiş sınama:', JSON.stringify(cikti.karne.sinama));
console.log('sürpriz sınama:', JSON.stringify(cikti.surpriz.sinama));
