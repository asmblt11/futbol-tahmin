// Sitenin maç maç şut / korner / kart listesi (analiz.mjs'in topladığı veriden) + hakem adı (football-data.org).
// Kullanım: node istatistik.mjs   (önce analiz.mjs çalışmış olmalı)  -> veri\istatistik.js
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const veri = (f) => join(here, 'veri', f);
const envText = await readFile(join(here, '..', 'futbol-analiz', '.env'), 'utf8').catch(() => '');
const FD_KEY = process.env.FOOTBALL_DATA_KEY || (envText.match(/^\s*FOOTBALL_DATA_KEY\s*=\s*["']?([^"'\r\n]+)/m) || [])[1];

// site lig kimliği -> [ESPN kodu, football-data kodu (hakem için)]
const LIGLER = {
  'super-lig': ['tur.1'], 'premier-league': ['eng.1', 'PL'], 'la-liga': ['esp.1', 'PD'], 'serie-a': ['ita.1', 'SA'],
  'bundesliga': ['ger.1', 'BL1'], 'eredivisie': ['ned.1', 'DED'], 'champions-league': ['uefa.champions'],
  'portekiz-premier': ['por.1', 'PPL'], 'ingiltere-championship': ['eng.2', 'ELC'], 'tff-1-lig': ['tur.2'],
  'ingiltere-league-one': ['eng.3'], 'ispanya-segunda': ['esp.2'], 'belcika-pro-lig': ['bel.1'],
  'italya-serie-b': ['ita.2'],
};
await import('./ligler.js');
for (const l of globalThis.EK_LIGLER) LIGLER[l.id] = [l.kod];
LIGLER['fransa-1'].push('FL1');
LIGLER['brezilya-a'].push('BSA');
const now = new Date();
const sezon = now.getUTCMonth() >= 6 ? now.getUTCFullYear() : now.getUTCFullYear() - 1;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const gun = (t) => new Date(t).toISOString().slice(0, 10);

async function getJson(url, headers = { 'User-Agent': 'futbol-tahmin' }, tries = 3) {
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url, { headers, signal: AbortSignal.timeout(20000) });
      if (r.status === 429) { await sleep(65000); continue; }
      if (!r.ok) return null;
      return await r.json();
    } catch { await sleep(1500); }
  }
  return null;
}
// ---------- takım adı eşleştirme ----------
const AT = new Set(['fc', 'cf', 'afc', 'sc', 'ac', 'sk', 'as', 'fk', 'cd', 'ud', 'sv', 'club', 'de', 'the', 'fbk', 'jk']);
const sade = (s) => s.toLowerCase().replace(/ı/g, 'i').replace(/ø/g, 'o').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const parcalar = (s) => sade(s).split(/[^a-z0-9]+/).filter((x) => x.length > 1 && !AT.has(x));
function benzer(a, b) {
  const A = parcalar(a), B = parcalar(b);
  if (A.join('') === B.join('')) return 3;
  let p = 0;
  for (const x of A) for (const y of B) {
    if (x === y) p += 1;
    else if (x.length >= 3 && y.length >= 3 && (x.startsWith(y) || y.startsWith(x))) p += 0.6;
  }
  return Math.min(p, 2.5);
}
// aynı gün(±1) ve aynı skorlu adaylar içinden adı en çok benzeyen
function eslestir(m, adaylar) {
  const t = +new Date(m.d);
  let iyi = null, puan = 0;
  for (const c of adaylar) {
    if (c.hg !== m.hg || c.ag !== m.ag || Math.abs(+new Date(c.d) - t) > 864e5) continue;
    const h = benzer(m.h, c.h), a = benzer(m.a, c.a), p = h + a;
    if (p > puan && (h > 0 || a > 0)) { iyi = c; puan = p; }
  }
  return iyi;
}

// ---------- maçlar ----------
const HAM = JSON.parse(await readFile(veri('analiz.json'), 'utf8'));
const onbellek = { maclar: Object.fromEntries(Object.keys(LIGLER).map((l) => [l, []])) };
for (const m of Object.values(HAM.maclar)) {
  const { h, a } = m;
  if (h.k == null || a.k == null || h.sk == null || a.sk == null) continue;
  onbellek.maclar[m.lig]?.push({ d: gun(m.t), h: h.ad, a: a.ad, hg: h.g, ag: a.g, ch: h.k, ca: a.k, yh: h.sk, ya: a.sk, rh: h.kk || 0, ra: a.kk || 0, sh: h.s, sa: a.s, ih: h.si, ia: a.si });
}

// ---------- hakemler (football-data.org) ----------
const atama = [];
if (FD_KEY) {
  for (const [lig, [, fd]] of Object.entries(LIGLER)) {
    if (!fd) continue;
    const j = await getJson(`https://api.football-data.org/v4/competitions/${fd}/matches?season=${sezon}`, { 'X-Auth-Token': FD_KEY });
    const liste = onbellek.maclar[lig];
    let n = 0;
    for (const f of j?.matches || []) {
      const hakem = f.referees?.find((r) => r.type === 'REFEREE')?.name || f.referees?.[0]?.name;
      if (!hakem) continue;
      const m = { d: gun(f.utcDate), h: f.homeTeam.shortName || f.homeTeam.name, a: f.awayTeam.shortName || f.awayTeam.name, hg: f.score?.fullTime?.home, ag: f.score?.fullTime?.away };
      if (f.status === 'FINISHED') { const e = eslestir(m, liste); if (e) { e.ref = hakem; n++; } }
      else atama.push({ lig, d: m.d, h: m.h, a: m.a, ref: hakem });
    }
    console.log(`${lig}: ${n} maça hakem eşlendi`);
    await sleep(6500);
  }
} else console.log('FOOTBALL_DATA_KEY yok: hakem adları atlandı.');

// ---------- ESPN adı -> sitedeki takım adı ----------
const cikti = { guncel: now.toISOString(), ligler: {}, atama: [] };
for (const [lig, [kod]] of Object.entries(LIGLER)) {
  const site = await readFile(veri(`${lig}.json`), 'utf8').then(JSON.parse).catch(() => ({ matches: [] }));
  const adaylar = site.matches.map((m) => ({ d: m.date, h: m.home, a: m.away, hg: m.hg, ag: m.ag }));
  const oy = {};
  const liste = onbellek.maclar[lig];
  for (const m of liste) {
    const s = eslestir(m, adaylar);
    if (!s) continue;
    for (const [e, t] of [[m.h, s.h], [m.a, s.a]]) { (oy[e] ||= {})[t] = (oy[e]?.[t] || 0) + 1; }
  }
  const takim = Object.fromEntries(Object.entries(oy).map(([e, o]) => [e, Object.entries(o).sort((a, b) => b[1] - a[1])[0][0]]));
  const ad = (e) => takim[e] || e;
  cikti.ligler[lig] = { espn: kod, takim, maclar: liste.sort((a, b) => a.d.localeCompare(b.d)).map((m) => [m.d, ad(m.h), ad(m.a), m.ch, m.ca, m.yh, m.ya, m.rh, m.ra, m.ref || '', m.sh, m.sa, m.ih, m.ia]) };
  // hakem atamalarını da sitedeki adlara çevir
  const siteAdlari = [...new Set(site.matches.flatMap((m) => [m.home, m.away]))];
  const yakin = (x) => siteAdlari.map((s) => [benzer(x, s), s]).sort((a, b) => b[0] - a[0])[0];
  for (const a of atama.filter((x) => x.lig === lig)) {
    const h = yakin(a.h), d = yakin(a.a);
    cikti.atama.push({ lig, d: a.d, h: h?.[0] ? h[1] : a.h, a: d?.[0] ? d[1] : a.a, ref: a.ref });
  }
}
await writeFile(veri('istatistik.js'), `window.ISTATISTIK=${JSON.stringify(cikti)};\n`);
console.log('yazıldı: veri/istatistik.js');
