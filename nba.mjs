// NBA tahminleri -> veri\nba.js (site), veri\nba-karne.json (maçtan önce yayınlanan tahminler)
// Kullanım: node nba.mjs
import { readFile, writeFile } from 'node:fs/promises';
import { nbaVerisi } from './nba-veri.mjs';
import { AYAR, sirala, guc, beklenti, periyotlar, periyotOgren, sinama } from './nba-model.mjs';

const { maclar, gelecek } = await nbaVerisi();
const L = sirala(maclar), simdi = Date.now();
const y = (x, n = 1) => Math.round(x * 10 ** n) / 10 ** n;
const trGun = (t) => new Date(t).toLocaleDateString('sv-SE', { timeZone: 'Europe/Istanbul' });

// ---------- geriye sınama: periyot payları ve sapmalar buradan ----------
const tum = sinama(L, +new Date('2026-01-01'));
const P = periyotOgren(tum);
const rms = (l, f) => Math.sqrt(l.reduce((p, x) => p + f(x) ** 2, 0) / l.length);
const sd = {
  fark: y(rms(tum, (x) => x.fark - (x.m.s - x.m.sa)), 2), toplam: y(rms(tum, (x) => x.toplam - (x.m.s + x.m.sa)), 2),
  qf: [0, 1, 2, 3].map((k) => y(rms(tum, (x) => periyotlar(x, P)[k].fark - (x.m.q[k] - x.m.qa[k])), 2)),
  qt: [0, 1, 2, 3].map((k) => y(rms(tum, (x) => periyotlar(x, P)[k].top - (x.m.q[k] + x.m.qa[k])), 2)),
  iyf: y(rms(tum, (x) => { const q = periyotlar(x, P); return q[0].fark + q[1].fark - (x.m.q[0] + x.m.q[1] - x.m.qa[0] - x.m.qa[1]); }), 2),
  iyt: y(rms(tum, (x) => { const q = periyotlar(x, P); return q[0].top + q[1].top - (x.m.q[0] + x.m.q[1] + x.m.qa[0] + x.m.qa[1]); }), 2),
};
const son60 = tum.filter((x) => x.m.z > simdi - 60 * 864e5);
const say = (l, f) => { const v = l.map(f).filter((x) => x != null); return { n: v.length, tutan: v.filter(Boolean).length }; };
const ort = (l, f) => y(l.reduce((p, x) => p + f(x), 0) / l.length);
const saf = sinama(L, simdi - 60 * 864e5, { ...AYAR, piyasa: 0 }); // barem karışmadan modelin barem tercihi
const sinamaOzeti = {
  gun: 60, mac: son60.length,
  kazanan: say(son60, (x) => (x.fark > 0) === (x.m.s > x.m.sa)),
  periyot: say(son60.flatMap((x) => periyotlar(x, P).map((q, k) => ({ f: q.fark, g: x.m.q[k] - x.m.qa[k] }))), (x) => (x.g === 0 ? null : (x.f > 0) === (x.g > 0))),
  farkHata: ort(son60, (x) => Math.abs(x.fark - (x.m.s - x.m.sa))), toplamHata: ort(son60, (x) => Math.abs(x.toplam - (x.m.s + x.m.sa))),
  altUst: say(saf, (x) => { const b = x.m.barem; if (!b) return null; const g = x.m.s + x.m.sa; return g === b.toplam ? null : (x.toplam > b.toplam) === (g > b.toplam); }),
  handikap: say(saf, (x) => { const b = x.m.barem; if (!b) return null; const g = x.m.s - x.m.sa; return g === b.fark ? null : (x.fark > b.fark) === (g > b.fark); }),
};

// ---------- takım özeti: son 10 maç istatistikleri, form, en skorer oyuncular ----------
function takim(ad, once) {
  const son = L.filter((m) => m.z < once && (m.h === ad || m.a === ad)).slice(-10);
  if (!son.length) return null;
  const k = son.map((m) => { const ev = m.h === ad; return { i: m.ist?.[ev ? 'h' : 'a'], r: m.ist?.[ev ? 'a' : 'h'], s: ev ? m.s : m.sa, ys: ev ? m.sa : m.s, o: m.oyuncu?.[ev ? 'h' : 'a'], rakip: ev ? m.a : m.h }; });
  const ist = k.filter((x) => x.i);
  const o = (f) => y(ist.reduce((p, x) => p + f(x), 0) / ist.length);
  const yuzde = (a, b) => y(100 * ist.reduce((p, x) => p + x.i[a], 0) / ist.reduce((p, x) => p + x.i[b], 0));
  const oyuncu = {};
  for (const x of k) for (const [n, dk, sayi, rib, ast, uc] of x.o || []) { const t = (oyuncu[n] ||= { n: 0, dk: 0, s: 0, r: 0, a: 0, u: 0 }); t.n++; t.dk += dk; t.s += sayi; t.r += rib; t.a += ast; t.u += uc; }
  return {
    n: son.length,
    ist: ist.length ? {
      'Attığı sayı': ort(k, (x) => x.s), 'Yediği sayı': ort(k, (x) => x.ys),
      'Şut %': yuzde('fieldGoalsMade', 'fieldGoalsAttempted'), 'Üçlük %': yuzde('threePointFieldGoalsMade', 'threePointFieldGoalsAttempted'), 'Üçlük isabeti': o((x) => x.i.threePointFieldGoalsMade),
      'Serbest atış %': yuzde('freeThrowsMade', 'freeThrowsAttempted'), 'Ribaunt': o((x) => x.i.totalRebounds), 'Hücum ribaundu': o((x) => x.i.offensiveRebounds), 'Asist': o((x) => x.i.assists),
      'Top çalma': o((x) => x.i.steals), 'Blok': o((x) => x.i.blocks), 'Top kaybı': o((x) => x.i.totalTurnovers ?? x.i.turnovers), 'Faul': o((x) => x.i.fouls),
      'Boyalı alan sayısı': o((x) => x.i.pointsInPaint), 'Hızlı hücum sayısı': o((x) => x.i.fastBreakPoints), 'En büyük fark': o((x) => x.i.largestLead),
    } : null,
    seri: k.slice(-5).map((x) => [x.s > x.ys ? 'G' : 'M', x.rakip, `${x.s}-${x.ys}`]),
    oyuncu: Object.entries(oyuncu).filter(([, t]) => t.n >= 3).sort((a, b) => b[1].s / b[1].n - a[1].s / a[1].n).slice(0, 6)
      .map(([n, t]) => [n, y(t.dk / t.n), y(t.s / t.n), y(t.r / t.n), y(t.a / t.n), y(t.u / t.n)]),
  };
}

// ---------- yaklaşan maçlar ----------
const karne = await readFile(new URL('./veri/nba-karne.json', import.meta.url), 'utf8').then(JSON.parse).catch(() => ({ kayit: {} }));
const g = guc(L, simdi);
const tahmin = (b) => ({ eh: y(b.eh), ea: y(b.ea), fark: y(b.fark), toplam: y(b.toplam), b2b: b.b2b, q: periyotlar(b, P).map((q) => ({ eh: y(q.eh), ea: y(q.ea), top: y(q.top), fark: y(q.fark, 2) })) });
const oncekiler = [...L, ...gelecek.map((m) => ({ ...m, z: +new Date(m.t) }))].sort((a, b) => a.z - b.z); // arka arkaya maç için program
const yaklasan = [];
for (const m of gelecek.map((x) => ({ ...x, z: +new Date(x.t) })).sort((a, b) => a.z - b.z)) {
  const b = beklenti(g, oncekiler, m);
  if (!b) continue;
  const t = tahmin(b);
  karne.kayit[m.id] = { t: m.t, ...t };
  yaklasan.push({ id: m.id, t: m.t, gun: trGun(m.t), h: m.h, a: m.a, hk: m.hk, ak: m.ak, po: m.po, ...t, takim: { h: takim(m.h, m.z), a: takim(m.a, m.z) }, sakat: m.sakat || { h: [], a: [] } });
}

// ---------- son 3 günün sonuçları: maçtan önce yayınlanan tahmin varsa o, yoksa sonradan hesap ----------
const ilk = trGun(simdi - 3 * 864e5);
const biten = [];
for (const x of tum.filter((x) => trGun(x.m.t) >= ilk)) {
  const m = x.m, k = karne.kayit[m.id];
  const t = k || tahmin(x);
  biten.push({ id: m.id, t: m.t, gun: trGun(m.t), h: m.h, a: m.a, hk: m.hk, ak: m.ak, po: m.po, ...t, takim: { h: takim(m.h, m.z), a: takim(m.a, m.z) }, yayinlandi: !!k,
    sonuc: { s: m.s, sa: m.sa, q: m.q, qa: m.qa, uz: m.uz } });
}
// başlamış, henüz bitmemiş maçlar maç öncesi hâliyle kalır
const onceki = await readFile(new URL('./veri/nba.js', import.meta.url), 'utf8').then((x) => JSON.parse(x.slice(x.indexOf('=') + 1).trim().replace(/;$/, ''))).catch(() => null);
for (const m of onceki?.maclar || []) {
  const gecen = simdi - +new Date(m.t);
  if (gecen >= 0 && gecen < 12 * 3600000 && !yaklasan.some((x) => x.id === m.id) && !biten.some((x) => x.id === m.id)) yaklasan.push(m);
}
yaklasan.sort((a, b) => a.t.localeCompare(b.t));
for (const [id, k] of Object.entries(karne.kayit)) if (+new Date(k.t) < simdi - 10 * 864e5) delete karne.kayit[id];

await writeFile(new URL('./veri/nba-karne.json', import.meta.url), JSON.stringify(karne));
await writeFile(new URL('./veri/nba.js', import.meta.url), `window.NBA=${JSON.stringify({ guncel: new Date().toISOString(), sd, sinama: sinamaOzeti, maclar: yaklasan, biten })};\n`);
console.log(`NBA: yaklaşan ${yaklasan.length}, biten ${biten.length}`);
console.log('sapma', JSON.stringify(sd));
console.log('sınama', JSON.stringify(sinamaOzeti));
