// Yaklaşan maçlara atanan hakemler -> veri\hakem.js
// Kaynaklar: football-data.org (birkaç lig, ilerisi) ve API-Football (çok lig, ücretsiz planda yalnız dün-bugün-yarın).
// Kullanım: node hakem.mjs   (önce bulten.mjs ve istatistik.mjs çalışmış olmalı)
import { readFile, writeFile } from 'node:fs/promises';

const oku = (f) => readFile(new URL(f, import.meta.url), 'utf8');
const env = await oku('../futbol-analiz/.env').catch(() => '');
const anahtar = (ad) => process.env[ad] || (env.match(new RegExp(`^\\s*${ad}\\s*=\\s*["']?([^"'\\r\\n]+)`, 'm')) || [])[1];

globalThis.window = globalThis;
for (const f of ['./veri/istatistik.js', './veri/bulten.js']) new Function(await oku(f))();
await oku('./veri/hakem.js').then((s) => new Function(s)()).catch(() => {});
const HAKEM = window.HAKEM || {}, ZAMAN = window.HAKEM_T || {};

const GUN = 86400000, simdi = Date.now();
const gun = (t) => new Date(t).toISOString().slice(0, 10);
const sade = (x) => x.toLowerCase().replace(/ø/g, 'o').replace(/ł/g, 'l').replace(/ı/g, 'i').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const GENEL = new Set(['united', 'city', 'club', 'sporting', 'real', 'athletic', 'atletico', 'town', 'calcio']);
const kokler = (x) => sade(x).split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !GENEL.has(w)).map((w) => w.slice(0, 4));
const benzer = (a, b) => { const B = kokler(b); return sade(a) === sade(b) || kokler(a).some((k) => B.includes(k)); };

// bültendeki maçlar
const maclar = Object.entries(window.BULTEN.ligler).flatMap(([lig, L]) => L.map((e) => {
  const c = e.competitions[0].competitors, ad = (y) => c.find((x) => x.homeAway === y).team.displayName;
  return { id: e.id, lig, t: +new Date(e.date), h: ad('home'), a: ad('away') };
})).filter((m) => m.id);

// aynı hakem iki kaynakta farklı yazılabiliyor: istatistikte tanınan adı kullan (soyadı + adın baş harfi)
const parca = (ad) => { const p = sade(ad).split(/[\s.]+/).filter(Boolean); return `${p[0]?.[0]}|${p[p.length - 1]}`; };
const tanidik = {};
for (const [lig, L] of Object.entries(window.ISTATISTIK.ligler)) for (const m of L.maclar) if (m[9]) (tanidik[lig] ||= new Map()).set(parca(m[9]), m[9]);
const duzelt = (lig, ad) => tanidik[lig]?.get(parca(ad)) || ad;

let yeni = 0;
function isle(kaynak, liste) { // liste: [{t, h, a, ref}]
  let n = 0;
  for (const x of liste) {
    const aday = maclar.filter((m) => Math.abs(m.t - x.t) <= 15 * 60000 && benzer(m.h, x.h) && benzer(m.a, x.a));
    if (aday.length !== 1) continue;
    const m = aday[0], ad = duzelt(m.lig, x.ref);
    if (HAKEM[m.id] !== ad) yeni++;
    HAKEM[m.id] = ad; ZAMAN[m.id] = m.t; n++;
  }
  console.log(`${kaynak}: ${liste.length} hakemli maç, ${n} tanesi sitedeki maçlarla eşleşti`);
}

// API-Football: kadın ve alt yaş takımları hariç
const apiKey = anahtar('API_FOOTBALL_KEY');
if (!apiKey) console.log('API_FOOTBALL_KEY yok: API-Football atlandı');
else {
  const liste = [];
  for (const n of [0, 1]) {
    const g = gun(simdi + n * GUN);
    const d = await fetch(`https://v3.football.api-sports.io/fixtures?date=${g}`, { headers: { 'x-apisports-key': apiKey } }).then((r) => r.json()).catch((e) => ({ errors: e.message }));
    if (!d.response?.length) { console.log('API-Football', g, JSON.stringify(d.errors)); continue; }
    for (const f of d.response) {
      const h = f.teams.home.name, a = f.teams.away.name, ref = f.fixture.referee?.split(',')[0].replace(/·/g, ' ').trim();
      if (ref && !/\s(W|U\d{2}|II)$/.test(h) && !/\s(W|U\d{2}|II)$/.test(a)) liste.push({ t: +new Date(f.fixture.date), h, a, ref });
    }
  }
  isle('API-Football', liste);
}

// football-data.org (aynı maçta son söz onun: adları istatistiklerle aynı)
const fdKey = anahtar('FOOTBALL_DATA_KEY');
if (!fdKey) console.log('FOOTBALL_DATA_KEY yok: football-data atlandı');
else {
  const d = await fetch(`https://api.football-data.org/v4/matches?dateFrom=${gun(simdi)}&dateTo=${gun(simdi + 9 * GUN)}`, { headers: { 'X-Auth-Token': fdKey } }).then((r) => r.json()).catch((e) => ({ message: e.message }));
  if (!d.matches) console.log('football-data', d.message);
  else isle('football-data', d.matches.flatMap((f) => {
    const ref = f.referees?.find((r) => r.type === 'REFEREE')?.name;
    return ref ? [{ t: +new Date(f.utcDate), h: f.homeTeam.shortName || f.homeTeam.name, a: f.awayTeam.shortName || f.awayTeam.name, ref }] : [];
  }));
}

// beş günden eski kayıtlar silinir
for (const id of Object.keys(HAKEM)) if (!(ZAMAN[id] > simdi - 5 * GUN)) { delete HAKEM[id]; delete ZAMAN[id]; }
await writeFile(new URL('./veri/hakem.js', import.meta.url), `window.HAKEM=${JSON.stringify(HAKEM)};\nwindow.HAKEM_T=${JSON.stringify(ZAMAN)};\n`);
console.log(`veri/hakem.js: ${Object.keys(HAKEM).length} maçın hakemi (${yeni} yeni)`);
