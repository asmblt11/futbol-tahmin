// Geriye test: her maçı yalnızca ondan ÖNCEKİ maçlarla tahmin edip eski ve yeni yöntemi karşılaştırır.
// Kullanım: node geriye-test.mjs
import { readFile } from 'node:fs/promises';
import { takimKayitlari, ligOrtalamalari, tum } from './analiz.mjs';

const oku = (f) => readFile(new URL(f, import.meta.url), 'utf8');
globalThis.window = globalThis;
new Function(await oku('./veri/veri.js'))();
new Function(await oku('./veri/istatistik.js'))();
const M = globalThis.AnalizModel;

// eski model: index.html içindeki kodun aynısı
const html = await oku('./index.html');
const kod = html.slice(html.indexOf('const DAY = 86400000;'), html.indexOf('// ---------- Veri ----------'));
const eski = new Function(kod + '\nreturn { fitModel, predict };')();
const gecmis = window.LIG_VERISI.flatMap((l) => l.matches);
const siteAdi = (lig, ad) => window.ISTATISTIK.ligler[lig]?.takim?.[ad] || ad;
const eskiOnbellek = new Map();
function eskiModel(gun) {
  if (!eskiOnbellek.has(gun)) {
    const m = eski.fitModel(gecmis.filter((x) => x.date < gun), gun, { halfLife: 75, windowDays: 400, shrink: 4 });
    m.share = 0.45; eskiOnbellek.set(gun, m);
  }
  return eskiOnbellek.get(gun);
}

const kayit = takimKayitlari(tum);
const sirali = [...tum].sort((a, b) => a.t.localeCompare(b.t));
const rows = [];
let ligGun = '', lig = null;
for (const m of sirali) {
  const gun = m.t.slice(0, 10);
  const once = (ad) => kayit[ad].filter((x) => x.t.slice(0, 10) < gun);
  const E = once(m.h.ad), D = once(m.a.ad);
  if (E.length < 7 || D.length < 7) continue; // her pencere aynı maçlarda sınansın
  if (gun !== ligGun) { ligGun = gun; lig = ligOrtalamalari(sirali.filter((x) => x.t.slice(0, 10) < gun)); }
  if (!lig[m.lig]) continue;
  const yeni = M.tahmin(E, D, lig[m.lig]);
  const em = eskiModel(gun), h = siteAdi(m.lig, m.h.ad), a = siteAdi(m.lig, m.a.ad);
  if ((em.teams.get(h)?.n || 0) < 5 || (em.teams.get(a)?.n || 0) < 5) continue;
  const e = eski.predict(em, h, a);
  const onceki = sirali.filter((x) => x.lig === m.lig && x.t.slice(0, 10) < gun);
  const oran = (f) => onceki.filter(f).length / onceki.length;
  const pencere = {};
  for (const n of [5, 10, 20]) { M.AYAR.son = n; pencere[n] = M.tahmin(E, D, lig[m.lig]); }
  M.AYAR.son = 7;
  rows.push({
    m, yeni, e, pencere, olcum: lig[m.lig].xgOlcum,
    taban: {
      p1: oran((x) => x.h.g > x.a.g), pX: oran((x) => x.h.g === x.a.g), p2: oran((x) => x.h.g < x.a.g),
      o15: oran((x) => x.h.g + x.a.g > 1), o25: oran((x) => x.h.g + x.a.g > 2), o35: oran((x) => x.h.g + x.a.g > 3),
      btts: oran((x) => x.h.g && x.a.g), k95: oran((x) => x.h.k + x.a.k > 9.5), kart45: oran((x) => x.h.sk + x.h.kk + x.a.sk + x.a.kk > 4.5),
    },
  });
}

const kirp = (p) => Math.min(0.99, Math.max(0.01, p));
const sonuc = (m) => (m.h.g > m.a.g ? 0 : m.h.g === m.a.g ? 1 : 2);
const olaylar = {
  o15: (m) => m.h.g + m.a.g > 1, o25: (m) => m.h.g + m.a.g > 2, o35: (m) => m.h.g + m.a.g > 3,
  btts: (m) => m.h.g > 0 && m.a.g > 0,
};
const ms = (r, m) => -Math.log(kirp([r.p1, r.pX, r.p2][sonuc(m)]));
const ikili = (p, y) => (p - (y ? 1 : 0)) ** 2;
const ort = (a) => a.reduce((p, x) => p + x, 0) / a.length;
const harman = (x, k) => (x.yeni[k] + x.e[k]) / 2;
const kaynak = {
  'sabit lig oranı': (x, k) => x.taban[k], 'eski yöntem': (x, k) => x.e[k], 'yeni (son 7 xG)': (x, k) => x.yeni[k], 'ikisinin ortalaması': harman,
};
console.log(`\nSınanan maç: ${rows.length}  (${rows[0].m.t.slice(0, 10)} – ${rows.at(-1).m.t.slice(0, 10)})`);
console.log('Hata puanları: DÜŞÜK olan daha iyi\n');
const tablo = {};
for (const [ad, f] of Object.entries(kaynak)) {
  const s = { 'maç sonucu': ort(rows.map((x) => ms({ p1: f(x, 'p1'), pX: f(x, 'pX'), p2: f(x, 'p2') }, x.m))) };
  s['MS isabet %'] = 100 * ort(rows.map((x) => { const p = [f(x, 'p1'), f(x, 'pX'), f(x, 'p2')]; return p.indexOf(Math.max(...p)) === sonuc(x.m) ? 1 : 0; }));
  for (const [k, y] of Object.entries(olaylar)) s[k] = ort(rows.map((x) => ikili(f(x, k), y(x.m))));
  tablo[ad] = Object.fromEntries(Object.entries(s).map(([k, v]) => [k, +v.toFixed(4)]));
}
console.table(tablo);

// farkın rastlantıdan büyük olup olmadığı: maç bazında eşli fark / standart hata
const t = (d) => { const o = ort(d), s = Math.sqrt(ort(d.map((x) => (x - o) ** 2)) / d.length); return +(o / s).toFixed(2); };
console.log('yeni − eski fark (t değeri; |t|<2 ise anlamlı değil, eksi = yeni daha iyi):', {
  'maç sonucu': t(rows.map((x) => ms(x.yeni, x.m) - ms(x.e, x.m))),
  'o2.5': t(rows.map((x) => ikili(x.yeni.o25, olaylar.o25(x.m)) - ikili(x.e.o25, olaylar.o25(x.m)))),
  'KG': t(rows.map((x) => ikili(x.yeni.btts, olaylar.btts(x.m)) - ikili(x.e.btts, olaylar.btts(x.m)))),
});
const k = rows.filter((x) => x.yeni.korner), c = rows.filter((x) => x.yeni.kart);
console.log('korner 9,5 üst  — sabit oran:', ort(k.map((x) => ikili(x.taban.k95, x.m.h.k + x.m.a.k > 9.5))).toFixed(4), ' son 7:', ort(k.map((x) => ikili(x.yeni.korner['u9.5'], x.m.h.k + x.m.a.k > 9.5))).toFixed(4));
console.log('kart 4,5 üst    — sabit oran:', ort(c.map((x) => ikili(x.taban.kart45, x.m.h.sk + x.m.h.kk + x.m.a.sk + x.m.a.kk > 4.5))).toFixed(4), ' son 7:', ort(c.map((x) => ikili(x.yeni.kart['u4.5'], x.m.h.sk + x.m.h.kk + x.m.a.sk + x.m.a.kk > 4.5))).toFixed(4));

// pencere uzunluğu ve gerçek xG'li ligler
const puan = (liste, f) => ({
  'maç sayısı': liste.length,
  'maç sonucu': +ort(liste.map((x) => ms({ p1: f(x, 'p1'), pX: f(x, 'pX'), p2: f(x, 'p2') }, x.m))).toFixed(4),
  o25: +ort(liste.map((x) => ikili(f(x, 'o25'), olaylar.o25(x.m)))).toFixed(4),
  btts: +ort(liste.map((x) => ikili(f(x, 'btts'), olaylar.btts(x.m)))).toFixed(4),
});
console.log('\nPencere uzunluğu (yalnız yeni yöntem):');
console.table(Object.fromEntries([5, 7, 10, 20].map((n) => ['son ' + n, puan(rows, (x, k) => (n === 7 ? x.yeni[k] : x.pencere[n][k]))])));
for (const [ad, sec] of [['gerçek xG veren ligler', true], ['xG şuttan tahmin edilen ligler', false]]) {
  console.log('\n' + ad + ':');
  console.table(Object.fromEntries(Object.entries(kaynak).slice(1).map(([k, f]) => [k, puan(rows.filter((x) => x.olcum === sec), f)])));
}
