// Maç maç xG, şut, korner, kart, taç toplar; her takımın son 7 maçını veri\analiz.js'e yazar.
// Kullanım: node analiz.mjs   (ham veri veri\analiz.json'da birikir, çekilen maç tekrar istenmez)
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const veri = (f) => join(here, 'veri', f);
export const LIGLER = {
  'super-lig': 'tur.1', 'premier-league': 'eng.1', 'la-liga': 'esp.1', 'serie-a': 'ita.1', 'bundesliga': 'ger.1',
  'eredivisie': 'ned.1', 'champions-league': 'uefa.champions', 'portekiz-premier': 'por.1', 'ingiltere-championship': 'eng.2',
  'tff-1-lig': 'tur.2', 'ingiltere-league-one': 'eng.3', 'ispanya-segunda': 'esp.2', 'belcika-pro-lig': 'bel.1',
  'italya-serie-b': 'ita.2',
};
await import('./ligler.js');
for (const l of globalThis.EK_LIGLER) LIGLER[l.id] = l.kod;
export const SON = 7;
const ESPN = 'https://site.api.espn.com/apis/site/v2/sports/soccer';
const CORE = 'https://sports.core.api.espn.com/v2/sports/soccer/leagues';
const now = new Date();
const sezon = now.getUTCMonth() >= 6 ? now.getUTCFullYear() : now.getUTCFullYear() - 1;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getJson(url, tries = 3) {
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(25000) });
      if (r.status === 429) { await sleep(30000); continue; }
      if (r.status === 404) return {};
      if (!r.ok) throw new Error(r.status);
      return await r.json();
    } catch { await sleep(1500 * (i + 1)); }
  }
  return null;
}
async function havuz(liste, n, is) {
  let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < liste.length) await is(liste[i++]); }));
}

const onbellek = await readFile(veri('analiz.json'), 'utf8').then(JSON.parse).catch(() => ({ sezon, maclar: {} }));
if (onbellek.sezon !== sezon) Object.assign(onbellek, { sezon, maclar: {} });

// 1) bitmiş maçlar
const aylar = [];
for (let y = sezon, m = 7; y < now.getUTCFullYear() || (y === now.getUTCFullYear() && m <= now.getUTCMonth() + 1); m === 12 ? (y++, m = 1) : m++)
  aylar.push(`${y}${String(m).padStart(2, '0')}`);
// --son: 2 saatlik güncellemede bütün sezon değil, yalnız son üç günün ayı taranır
const taranacak = process.argv.includes('--son')
  ? [...new Set([+now - 3 * 864e5, +now].map((t) => new Date(t).toISOString().slice(0, 7).replace('-', '')))] : aylar;
export function olaylar(e) {
  const c = e.competitions[0], ev = c.competitors.find((x) => x.homeAway === 'home'), dep = c.competitors.find((x) => x.homeAway === 'away');
  const det = (c.details || []).filter((d) => !d.shootout), taraf = (d) => (String(d.team?.id) === String(ev.team.id) ? 0 : 1);
  const dk = (d) => parseInt(d.clock?.displayValue, 10), kisi = (d) => d.athletesInvolved?.[0];
  const goller = det.filter((d) => d.scoringPlay);
  const say = (cevir) => { const t = [0, 0], iy = [0, 0]; for (const d of goller) { const s = cevir && d.ownGoal ? 1 - taraf(d) : taraf(d); t[s]++; if (dk(d) <= 45) iy[s]++; } return t[0] === +ev.score && t[1] === +dep.score ? iy : null; };
  const iy = say(false) || say(true); // kendi kalesine golde takım bilgisi ters gelebiliyor
  return {
    iy,
    gol: goller.filter((d) => !d.ownGoal && kisi(d)).map((d) => [kisi(d).id, kisi(d).displayName, taraf(d)]),
    kirmizi: det.filter((d) => d.redCard && kisi(d)).map((d) => [kisi(d).id, kisi(d).displayName, taraf(d)]),
  };
}
const olayMap = new Map();
const eksik = [];
for (const [lig, kod] of Object.entries(LIGLER)) {
  await havuz(taranacak, 3, async (ay) => {
    const j = await getJson(`${ESPN}/${kod}/scoreboard?dates=${ay}&limit=500`);
    for (const e of j?.events || []) {
      if (!e.status?.type?.completed) continue;
      olayMap.set(e.id, olaylar(e));
      if (onbellek.maclar[e.id]) continue;
      const c = e.competitions[0].competitors;
      const taraf = (x) => { const t = c.find((y) => y.homeAway === x); return { id: t.team.id, ad: takimAdi(kod, t.team.displayName), g: +t.score }; };
      eksik.push({ id: e.id, lig, kod, t: e.date, h: taraf('home'), a: taraf('away') });
    }
  });
}
console.log(`yeni maç: ${eksik.length}`);

// 2) takım istatistikleri
const ALAN = { xg: 'expectedGoals', s: 'totalShots', si: 'shotsOnTarget', top: 'possessionPct', k: 'wonCorners', sk: 'yellowCards', kk: 'redCards', tac: 'totalThrows', bf: 'bigChanceCreated', bk: 'bigChanceMissed', pen: 'penaltyKickShots' };
let n = 0, bos = 0;
await havuz(eksik, 8, async (m) => {
  const oku = async (t) => {
    const j = await getJson(`${CORE}/${m.kod}/events/${m.id}/competitions/${m.id}/competitors/${t.id}/statistics`);
    if (!j) return null;
    const v = Object.fromEntries((j.splits?.categories || []).flatMap((c) => c.stats).map((a) => [a.name, a.value]));
    return Object.fromEntries(Object.entries(ALAN).map(([k, ad]) => [k, Number.isFinite(v[ad]) ? Math.round(v[ad] * 1000) / 1000 : null]));
  };
  const [h, a] = [await oku(m.h), await oku(m.a)];
  if (!h || !a) return; // bağlantı hatası: sonraki çalışmada tekrar denenir
  const dolu = h.s != null && a.s != null && h.s + a.s > 0;
  if (!dolu) { bos++; if (now - new Date(m.t) < 3 * 864e5) return; }
  onbellek.maclar[m.id] = { lig: m.lig, t: m.t, h: { ...m.h, ...(dolu ? h : {}) }, a: { ...m.a, ...(dolu ? a : {}) } };
  if (++n % 250 === 0) console.log(`  ${n}/${eksik.length}`);
});
for (const [id, o] of olayMap) if (onbellek.maclar[id]) onbellek.maclar[id].o = o;

// ESPN'de istatistiği olmayan ama olayları olan alt lig (National League): yalnız ilk yarı skoru, adlar sonuç verisiyle eşleştirilir
const sadeAd = (x) => x.toLowerCase().replace(/&/g, 'and').replace(/\b(a?fc)\b/g, '').replace(/[^a-z]/g, '');
const benzer = (a, b) => sadeAd(a).startsWith(sadeAd(b)) || sadeAd(b).startsWith(sadeAd(a));
onbellek.sdbIy ||= {};
for (const [lig, kod] of [['ingiltere-national', 'eng.5']]) {
  const d = await readFile(veri(`${lig}.json`), 'utf8').then(JSON.parse).catch(() => null);
  if (!d) continue;
  await havuz(taranacak, 3, async (ay) => {
    const j = await getJson(`${ESPN}/${kod}/scoreboard?dates=${ay}&limit=500`);
    for (const e of j?.events || []) {
      if (!e.status?.type?.completed) continue;
      const o = olaylar(e), c = e.competitions[0].competitors, ev = c.find((x) => x.homeAway === 'home'), dep = c.find((x) => x.homeAway === 'away');
      const m = o.iy && d.matches.find((x) => Math.abs(new Date(x.date) - new Date(e.date.slice(0, 10))) <= 864e5 && x.hg === +ev.score && x.ag === +dep.score && benzer(ev.team.displayName, x.home) && benzer(dep.team.displayName, x.away));
      if (m) onbellek.sdbIy[`${lig}|${m.date}|${m.home}`] = o.iy;
    }
  });
}
await writeFile(veri('analiz.json'), JSON.stringify(onbellek));
console.log(`ilk yarı: ${Object.values(onbellek.maclar).filter((m) => m.o?.iy).length} maç + ${Object.keys(onbellek.sdbIy).length} alt lig`);
console.log(`kaydedildi: ${Object.keys(onbellek.maclar).length} maç (${bos} maçta istatistik yok)`);

// ---------- 2b) kapanış oranları (piyasanın maç öncesi son tahmini) ----------
export const ondalik = (a) => { if (a == null) return null; const t = String(a).toUpperCase(); if (t === 'EVEN') return 2; const n = Number(t);
  return !Number.isFinite(n) || !n ? null : Math.round((n > 0 ? 1 + n / 100 : 1 + 100 / -n) * 1000) / 1000; };
const oransiz = Object.entries(onbellek.maclar).filter(([, m]) => m.oran === undefined);
if (oransiz.length) console.log(`oranı çekilecek maç: ${oransiz.length}`);
await havuz(oransiz, 8, async ([id, m]) => {
  const j = await getJson(`${CORE}/${LIGLER[m.lig]}/events/${id}/competitions/${id}/odds`);
  if (!j) return;
  const o = (j.items || []).find((x) => !/live/i.test(x.provider?.name) && x.homeTeamOdds?.moneyLine != null && x.drawOdds?.moneyLine != null);
  m.oran = o ? { h: ondalik(o.homeTeamOdds.moneyLine), d: ondalik(o.drawOdds.moneyLine), a: ondalik(o.awayTeamOdds?.moneyLine),
    cizgi: o.overUnder ?? null, ust: ondalik(o.overOdds), alt: ondalik(o.underOdds) } : null;
});
if (oransiz.length) await writeFile(veri('analiz.json'), JSON.stringify(onbellek));

// ---------- 3) site çıktısı: xG (yoksa şuttan tahmin), xPts, her takımın son 7 maçı ----------
await import('./analiz-model.js');
const { AnalizModel } = globalThis;
const tum = Object.values(onbellek.maclar).filter((m) => m.h.s != null && m.a.s != null && m.h.s + m.a.s > 0);
const gercekXg = (m) => m.h.xg != null && m.a.xg != null && m.h.xg + m.a.xg > 0;

// xG vermeyen ligler için: gerçek xG'li maçlardan en küçük karelerle şut katsayıları
function enKucukKareler(X, y) {
  const n = X[0].length, A = Array.from({ length: n }, () => Array(n).fill(0)), b = Array(n).fill(0);
  X.forEach((x, r) => { for (let i = 0; i < n; i++) { b[i] += x[i] * y[r]; for (let j = 0; j < n; j++) A[i][j] += x[i] * x[j]; } });
  for (let i = 0; i < n; i++) for (let k = i + 1; k < n; k++) { const f = A[k][i] / A[i][i]; for (let j = i; j < n; j++) A[k][j] -= f * A[i][j]; b[k] -= f * b[i]; }
  const c = Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) c[i] = (b[i] - A[i].slice(i + 1).reduce((p, v, j) => p + v * c[i + 1 + j], 0)) / A[i][i];
  return c;
}
const buyukVar = (t) => t.bf != null && t.bk != null;
const oz = {
  buyuk: (t) => [t.si, t.s - t.si, t.bf + t.bk, t.pen || 0],
  sade: (t) => [t.si, t.s - t.si, t.pen || 0],
};
const egitim = tum.filter(gercekXg).flatMap((m) => [m.h, m.a]);
const katsayi = Object.fromEntries(Object.entries(oz).map(([ad, f]) => {
  const d = egitim.filter((t) => ad === 'sade' || buyukVar(t));
  return [ad, enKucukKareler(d.map(f), d.map((t) => t.xg))];
}));
// tahmin.mjs aynı katsayıları kullanır
onbellek.katsayi = katsayi;
await writeFile(veri('analiz.json'), JSON.stringify(onbellek));
const tahminXg = (t) => { const ad = buyukVar(t) ? 'buyuk' : 'sade'; return Math.max(0.05, oz[ad](t).reduce((p, v, i) => p + v * katsayi[ad][i], 0)); };

const yuvarla = (x) => (x == null ? null : Math.round(x * 100) / 100);
export function takimKayitlari(maclar) {
  const takim = {};
  for (const m of [...maclar].sort((a, b) => b.t.localeCompare(a.t))) {
    const olcum = gercekXg(m);
    const xg = { h: olcum ? m.h.xg : tahminXg(m.h), a: olcum ? m.a.xg : tahminXg(m.a) };
    const tacVar = m.h.tac + m.a.tac > 0;
    for (const [x, y] of [['h', 'a'], ['a', 'h']]) {
      const t = m[x], r = m[y];
      (takim[t.ad] ||= []).push({
        t: m.t, lig: m.lig, rakip: r.ad, ev: x === 'h' ? 1 : 0, g: t.g, ga: r.g,
        xg: yuvarla(xg[x]), xga: yuvarla(xg[y]), xpts: yuvarla(AnalizModel.xPuan(xg[x], xg[y])), tah: olcum ? 0 : 1,
        s: t.s, si: t.si, rs: r.s, rsi: r.si, top: t.top, k: t.k, rk: r.k,
        sk: t.sk, kk: t.kk, kart: t.sk + t.kk, rkart: r.sk + r.kk, tac: tacVar ? t.tac : null, rtac: tacVar ? r.tac : null,
      });
    }
  }
  return takim;
}
export function ligOrtalamalari(maclar) {
  const o = (a) => (a.length ? a.reduce((p, x) => p + x, 0) / a.length : null);
  const cikti = {};
  for (const lig of Object.keys(LIGLER)) {
    const L = maclar.filter((m) => m.lig === lig);
    if (!L.length) continue;
    const xg = (m, x) => (gercekXg(m) ? m[x].xg : tahminXg(m[x]));
    const iki = (f) => o(L.flatMap((m) => [f(m.h), f(m.a)]));
    cikti[lig] = {
      n: L.length, ev: o(L.map((m) => xg(m, 'h'))), dep: o(L.map((m) => xg(m, 'a'))),
      korner: iki((t) => t.k), kart: iki((t) => t.sk + t.kk),
      tac: o(L.filter((m) => m.h.tac + m.a.tac > 0).flatMap((m) => [m.h.tac, m.a.tac])), xgOlcum: L.filter(gercekXg).length > L.length / 2,
    };
  }
  return cikti;
}
export { tum };

const takimlar = {};
for (const [ad, liste] of Object.entries(takimKayitlari(tum))) {
  const say = {};
  liste.forEach((m) => { if (m.lig !== 'champions-league') say[m.lig] = (say[m.lig] || 0) + 1; });
  takimlar[ad] = { lig: Object.keys(say).sort((a, b) => say[b] - say[a])[0] || liste[0].lig, mac: liste.slice(0, SON) };
}
await writeFile(veri('analiz.js'), `window.ANALIZ=${JSON.stringify({ guncel: now.toISOString(), ligler: ligOrtalamalari(tum), takimlar })};\n`);
console.log('xG tahmin katsayıları:', JSON.stringify(katsayi, (k, v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v)));
console.log(`yazıldı: veri/analiz.js (${Object.keys(takimlar).length} takım)`);
