// Maç sonuçlarını internetten çekip siteye "içe aktarılabilir" dosyalar yazar: veri\<lig>.json
// Kullanım:  node fetch.mjs            (tüm ligler)
//            node fetch.mjs premier-league super-lig
// Kaynaklar: football-data.org (İlk yarı skorlu; Süper Lig yok), TheSportsDB (İY skoru yok), ESPN (Serie B)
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
  { id: 'italya-serie-b', name: 'İtalya Serie B', src: 'espn', kod: 'ita.2' },
  { id: 'italya-serie-c-a', name: 'İtalya Serie C Grup A', src: 'sdb', sdbId: 5340, fikstur: true },
  { id: 'italya-serie-c-b', name: 'İtalya Serie C Grup B', src: 'sdb', sdbId: 5339, fikstur: true },
  { id: 'italya-serie-c-c', name: 'İtalya Serie C Grup C', src: 'sdb', sdbId: 4398, fikstur: true },
  // fikstur: true -> yaklaşan maçlar da kaydedilir (bülten ESPN yerine bunu kullanır)
  { id: 'ingiltere-national', name: 'İngiltere National League (5. seviye)', src: 'sdb', sdbId: 4590, fikstur: true },
  { id: 'ingiltere-national-north', name: 'İngiltere National League North', src: 'sdb', sdbId: 4681, fikstur: true },
  { id: 'ingiltere-national-south', name: 'İngiltere National League South', src: 'sdb', sdbId: 4682, fikstur: true },
  { id: 'ingiltere-isthmian', name: 'İngiltere Isthmian League Premier', src: 'sdb', sdbId: 4647, fikstur: true },
];
await import('./ligler.js');
LEAGUES.push(...globalThis.EK_LIGLER.map((l) => ({ id: l.id, name: l.ad, src: 'espn', kod: l.kod })));
const args = process.argv.slice(2);
const incr = args.includes('--guncel'); // sadece güncel sezonu çek, mevcut dosyayla birleştir (günlük çalışma için hızlı)
const only = args.filter((a) => !a.startsWith('--'));
// --bekleyen: 2 saatlik skor güncellemesi; yalnız yayınlanmış tahmini sonuç bekleyen alt ligler çekilir
if (args.includes('--bekleyen')) {
  const k = await readFile(join(here, 'veri', 'karne.json'), 'utf8').then(JSON.parse).catch(() => ({ kayit: {} }));
  const gecen = (x) => Date.now() - new Date(x.t);
  only.push(...new Set(Object.entries(k.kayit).filter(([id, x]) => id.startsWith('sdb') && x.tuttu == null && gecen(x) > 2 * 36e5 && gecen(x) < 3 * 864e5).map(([, x]) => x.lig)));
  if (!only.length) { console.log('Sonucu beklenen alt lig maçı yok.'); process.exit(0); }
}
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

// Günlük çalışmada sezonun tamamı değil: oynanmamış maçı kalan haftalar + son haftadan sonrakiler çekilir.
// tur = { sezon, son: oynanmış en ileri hafta, acik: skoru eksik kalan haftalar }
async function fromSDB(lg, season, gelecek, tur) {
  const out = [], label = `${season}-${season + 1}`, acik = new Set();
  let son = 0, uzak = 0, bos = 0;
  const hafta = async (round) => {
    const { json } = await getJson(`https://www.thesportsdb.com/api/v1/json/123/eventsround.php?id=${lg.sdbId}&r=${round}&s=${label}`, {}, 6);
    await sleep(2200);
    if (!json) { acik.add(round); bos++; return 'hata'; } // alınamadı: sonraki çalışmada tekrar dene
    const ev = json.events;
    if (!ev?.length) return 'bos';
    bos = 0;
    let hepsiUzak = true;
    for (const e of ev) {
      const zaman = e.strTimestamp && (/Z|[+-]\d\d:?\d\d$/.test(e.strTimestamp) ? e.strTimestamp : e.strTimestamp + 'Z');
      const t = +new Date(zaman || e.dateEvent);
      if (!(t > +now + 14 * 864e5)) hepsiUzak = false;
      const skorlu = FINISHED.includes(e.strStatus) && e.intHomeScore != null && e.intHomeScore !== '' && e.intAwayScore != null && e.intAwayScore !== '';
      if (skorlu) { out.push({ date: e.dateEvent, home: e.strHomeTeam, away: e.strAwayTeam, hg: +e.intHomeScore, ag: +e.intAwayScore }); son = Math.max(son, round); continue; }
      acik.add(round);
      if (lg.fikstur && zaman && e.strPostponed !== 'yes' && t > +now) gelecek.push({ id: e.idEvent, t: zaman, home: e.strHomeTeam, away: e.strAwayTeam });
    }
    uzak = hepsiUzak ? uzak + 1 : 0;
    return 'tamam';
  };
  const devam = tur?.sezon === season;
  const bas = devam ? tur.son + 1 : 1;
  if (devam) { son = tur.son; for (const r of tur.acik.filter((r) => r <= tur.son)) await hafta(r); }
  for (let round = bas; round <= 50; round++) {
    const d = await hafta(round);
    if (d === 'bos' && round > 1) break;
    if (bos >= 3) break;            // kaynak yanıt vermiyor
    if (devam && uzak >= 2) break;  // iki haftadan ileri fikstür yeter
  }
  return { out, tur: { sezon: season, son, acik: [...acik].filter((r) => r <= son + 3).sort((x, y) => x - y) } };
}

// ESPN: hızlı, istek sınırı yok; takım adları bülten ve istatistikle aynı
async function fromESPN(lg, season) {
  const out = [];
  for (let i = 0; i < 12; i++) {
    const ay = new Date(Date.UTC(season, 6 + i, 1));
    if (ay > now) break;
    if (incr && +now - +ay > 75 * 864e5) continue; // günlük çalışmada son aylar yeter
    const { json } = await getJson(`https://site.api.espn.com/apis/site/v2/sports/soccer/${lg.kod}/scoreboard?dates=${ay.toISOString().slice(0, 7).replace('-', '')}&limit=500`);
    for (const e of json?.events || []) {
      if (!e.status?.type?.completed) continue;
      const c = e.competitions[0].competitors, ev = c.find((x) => x.homeAway === 'home'), dep = c.find((x) => x.homeAway === 'away');
      out.push({ date: e.date.slice(0, 10), home: takimAdi(lg.kod, ev.team.displayName), away: takimAdi(lg.kod, dep.team.displayName), hg: +ev.score, ag: +dep.score });
    }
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
  const gelecek = [];
  const eski = JSON.parse(await readFile(join(here, 'veri', `${lg.id}.json`), 'utf8').catch(() => '{"matches":[]}'));
  let tur = eski.tur;
  for (const s of seasons) {
    let part;
    if (lg.src === 'sdb') {
      const x = await fromSDB(lg, s, gelecek, incr ? eski.tur : undefined);
      part = x.out;
      if (s === curStart && x.tur.son) tur = x.tur;
    } else part = lg.src === 'fd' ? await fromFD(lg, s) : await fromESPN(lg, s);
    console.log(`  ${s}/${s + 1}: ${part.length} oynanmış maç`);
    matches.push(...part);
    if (lg.src === 'fd') await sleep(7000); // 10 istek/dk sınırı
  }
  if (incr) { // eski dosyadaki maçları koru, yeni çekilenle birleştir (aynı maçta yenisi geçerli)
    const old = eski.matches;
    const k = (m) => [m.date, m.home, m.away].join('|');
    const map = new Map(old.map((m) => [k(m), m]));
    for (const m of matches) map.set(k(m), m);
    matches = [...map.values()];
  }
  matches.sort((a, b) => a.date.localeCompare(b.date));
  // fikstür çekilemediyse (limit vb.) eldekini koru
  const fikstur = lg.fikstur ? (gelecek.length ? gelecek : (eski.fikstur || []).filter((m) => +new Date(m.t) > +now)) : undefined;
  await writeFile(join(here, 'veri', `${lg.id}.json`), JSON.stringify({ lig: lg.name, cekildi: now.toISOString().slice(0, 10), matches, fikstur, tur }, null, 1));
  console.log(`  -> veri\\${lg.id}.json (${matches.length} maç, ${matches.filter((m) => m.hh != null).length} tanesi İY skorlu)`);
}
await import('./bundle.mjs');
console.log('\nBitti.');
