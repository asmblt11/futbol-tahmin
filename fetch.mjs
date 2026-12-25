// Maç sonuçlarını internetten çekip siteye "içe aktarılabilir" dosyalar yazar: veri\<lig>.json
// Kullanım:  node fetch.mjs            (tüm ligler)
//            node fetch.mjs premier-league super-lig
// Kaynaklar: football-data.org (İlk yarı skorlu; Süper Lig yok), TheSportsDB (Süper Lig, İY skoru yok)
// Anahtar: ..\futbol-analiz\.env içindeki FOOTBALL_DATA_KEY (ekrana yazılmaz)
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const envText = await readFile(join(here, '..', 'futbol-analiz', '.env'), 'utf8').catch(() => '');
const env = Object.fromEntries(envText.split(/\r?\n/).map((l) => l.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/)).filter(Boolean).map((m) => [m[1], m[2].replace(/^["']|["']$/g, '')]));
const FD_KEY = process.env.FOOTBALL_DATA_KEY || env.FOOTBALL_DATA_KEY;

const LEAGUES = [
  { id: 'super-lig', name: 'Trendyol Süper Lig', src: 'sdb', sdbId: 4339 },
  { id: 'premier-league', name: 'Premier League', src: 'fd', code: 'PL' },
  { id: 'la-liga', name: 'La Liga', src: 'fd', code: 'PD' },
  { id: 'serie-a', name: 'Serie A', src: 'fd', code: 'SA' },
  { id: 'bundesliga', name: 'Bundesliga', src: 'fd', code: 'BL1' },
  { id: 'eredivisie', name: 'Eredivisie', src: 'fd', code: 'DED' },
  { id: 'champions-league', name: 'Şampiyonlar Ligi', src: 'fd', code: 'CL' },
  { id: 'portekiz-premier', name: 'Portekiz Primeira Liga', src: 'fd', code: 'PPL' },
  { id: 'ingiltere-championship', name: 'İngiltere Championship (2. seviye)', src: 'fd', code: 'ELC' },
  { id: 'tff-1-lig', name: 'Türkiye TFF 1. Lig', src: 'sdb', sdbId: 4676 },
  { id: 'ingiltere-league-one', name: 'İngiltere League One (3. seviye)', src: 'sdb', sdbId: 4396 },
  { id: 'ispanya-segunda', name: 'İspanya Segunda División', src: 'sdb', sdbId: 4400 },
  { id: 'belcika-pro-lig', name: 'Belçika Pro Lig', src: 'sdb', sdbId: 4338 },
];
const args = process.argv.slice(2);
const incr = args.includes('--guncel'); // sadece güncel sezonu çek, mevcut dosyayla birleştir (günlük çalışma için hızlı)
const only = args.filter((a) => !a.startsWith('--'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const now = new Date();
const curStart = now.getUTCMonth() >= 6 ? now.getUTCFullYear() : now.getUTCFullYear() - 1;
const seasons = incr ? [curStart] : [curStart, curStart - 1]; // güncel (+ önceki) sezon
const FINISHED = ['FINISHED', 'FT', 'AET', 'PEN', 'Match Finished'];

async function getJson(url, headers = {}, tries = 3) {
  for (let i = 0; i < tries; i++) {
    const r = await fetch(url, { headers });
    if (r.status === 429) { console.log('  limit (429), 65 sn bekleniyor...'); await sleep(65000); continue; }
    const t = await r.text();
    try { return { status: r.status, json: JSON.parse(t) }; } catch { return { status: r.status, json: null }; }
  }
  return { status: 429, json: null };
}

async function fromFD(lg, season) {
  const { status, json } = await getJson(`https://api.football-data.org/v4/competitions/${lg.code}/matches?season=${season}`, { 'X-Auth-Token': FD_KEY });
  if (status !== 200 || !json?.matches) { console.log(`  ${season}: atlandı (HTTP ${status}${json?.message ? ' - ' + json.message : ''})`); return []; }
  return json.matches.filter((m) => FINISHED.includes(m.status) && m.score?.fullTime?.home != null).map((m) => {
    const o = { date: m.utcDate.slice(0, 10), home: m.homeTeam.shortName || m.homeTeam.name, away: m.awayTeam.shortName || m.awayTeam.name, hg: m.score.fullTime.home, ag: m.score.fullTime.away };
    const ht = m.score.halfTime;
    if (ht?.home != null && ht?.away != null && ht.home <= o.hg && ht.away <= o.ag) { o.hh = ht.home; o.ha = ht.away; }
    return o;
  });
}

async function fromSDB(lg, season) {
  const out = [], label = `${season}-${season + 1}`;
  for (let round = 1; round <= 50; round++) {
    const { json } = await getJson(`https://www.thesportsdb.com/api/v1/json/123/eventsround.php?id=${lg.sdbId}&r=${round}&s=${label}`);
    const ev = json?.events;
    if (!ev?.length) { if (round > 1) break; continue; }
    for (const e of ev) {
      if (!FINISHED.includes(e.strStatus) || e.intHomeScore == null || e.intHomeScore === '' || e.intAwayScore == null || e.intAwayScore === '') continue;
      out.push({ date: e.dateEvent, home: e.strHomeTeam, away: e.strAwayTeam, hg: +e.intHomeScore, ag: +e.intAwayScore });
    }
    await sleep(2200);
  }
  return out;
}

if (!FD_KEY) console.log('Uyarı: FOOTBALL_DATA_KEY bulunamadı; football-data.org ligleri atlanacak.');
await mkdir(join(here, 'veri'), { recursive: true });
for (const lg of LEAGUES) {
  if (only.length && !only.includes(lg.id)) continue;
  if (lg.src === 'fd' && !FD_KEY) continue;
  console.log(`\n${lg.name}`);
  let matches = [];
  for (const s of seasons) {
    const part = lg.src === 'fd' ? await fromFD(lg, s) : await fromSDB(lg, s);
    console.log(`  ${s}/${s + 1}: ${part.length} oynanmış maç`);
    matches.push(...part);
    if (lg.src === 'fd') await sleep(7000); // 10 istek/dk sınırı
  }
  if (incr) { // eski dosyadaki maçları koru, yeni çekilenle birleştir (aynı maçta yenisi geçerli)
    const old = JSON.parse(await readFile(join(here, 'veri', `${lg.id}.json`), 'utf8').catch(() => '{"matches":[]}')).matches;
    const k = (m) => [m.date, m.home, m.away].join('|');
    const map = new Map(old.map((m) => [k(m), m]));
    for (const m of matches) map.set(k(m), m);
    matches = [...map.values()];
  }
  matches.sort((a, b) => a.date.localeCompare(b.date));
  await writeFile(join(here, 'veri', `${lg.id}.json`), JSON.stringify({ lig: lg.name, cekildi: now.toISOString().slice(0, 10), matches }, null, 1));
  console.log(`  -> veri\\${lg.id}.json (${matches.length} maç, ${matches.filter((m) => m.hh != null).length} tanesi İY skorlu)`);
}
await import('./bundle.mjs');
console.log('\nBitti.');
