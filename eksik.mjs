// Yaklaşan maçlarda sakat / cezalı oyuncular -> veri\eksik.json
// Kaynaklar: API-Football "injuries" (ücretsiz planda yalnız dün-bugün-yarın, az sayıda lig) + ESPN maç olaylarındaki
// kırmızı kartlar (son maçında kırmızı gören oyuncu sıradaki lig maçında cezalı) + ESPN kadro (gol, asist, maç, mevki).
// Kullanım: node eksik.mjs   (önce bulten.mjs ve analiz.mjs çalışmış olmalı)
import { readFile, writeFile } from 'node:fs/promises';

const oku = (f) => readFile(new URL(f, import.meta.url), 'utf8');
const env = await oku('../futbol-analiz/.env').catch(() => '');
const apiKey = process.env.API_FOOTBALL_KEY || (env.match(/^\s*API_FOOTBALL_KEY\s*=\s*["']?([^"'\r\n]+)/m) || [])[1];

globalThis.window = globalThis;
new Function(await oku('./veri/bulten.js'))();
const HAM = JSON.parse(await oku('./veri/analiz.json'));
const eski = await oku('./veri/eksik.json').then(JSON.parse).catch(() => ({ mac: {} }));
const KOD = {
  'super-lig': 'tur.1', 'premier-league': 'eng.1', 'la-liga': 'esp.1', 'serie-a': 'ita.1', 'bundesliga': 'ger.1',
  'eredivisie': 'ned.1', 'champions-league': 'uefa.champions', 'portekiz-premier': 'por.1', 'ingiltere-championship': 'eng.2',
  'tff-1-lig': 'tur.2', 'ingiltere-league-one': 'eng.3', 'ispanya-segunda': 'esp.2', 'belcika-pro-lig': 'bel.1', 'italya-serie-b': 'ita.2',
};
await import('./ligler.js');
for (const l of globalThis.EK_LIGLER) KOD[l.id] = l.kod;

const SAAT = 3600000, GUN = 24 * SAAT, simdi = Date.now();
const sade = (x) => x.toLowerCase().replace(/ø/g, 'o').replace(/ł/g, 'l').replace(/ı/g, 'i').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const GENEL = new Set(['united', 'city', 'club', 'sporting', 'real', 'athletic', 'atletico', 'town', 'calcio']);
const kokler = (x) => sade(x).split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !GENEL.has(w)).map((w) => w.slice(0, 4));
const benzer = (a, b) => { const B = kokler(b); return sade(a) === sade(b) || kokler(a).some((k) => B.includes(k)); };
// "F. Conchie" ile "Finley Conchie" aynı kişi: adın baş harfi + soyadı
const kisi = (ad) => { const p = sade(ad).replace(/&apos;/g, '').split(/[\s.]+/).filter(Boolean); return `${p[0]?.[0]}|${p[p.length - 1]}`; };

const maclar = Object.entries(window.BULTEN.ligler).flatMap(([lig, L]) => L.filter((e) => e.status.type.state === 'pre').map((e) => {
  const c = e.competitions[0].competitors, ad = (y) => c.find((x) => x.homeAway === y).team.displayName;
  return { id: e.id, lig, t: +new Date(e.date), h: ad('home'), a: ad('away') };
})).filter((m) => m.id && !String(m.id).startsWith('sdb') && m.t > simdi && m.t < simdi + 36 * SAAT);

const sezonBas = (() => { const d = new Date(); return Date.UTC(d.getUTCMonth() >= 6 ? d.getUTCFullYear() : d.getUTCFullYear() - 1, 6, 1); })();
const takimMac = new Map(); // "lig|ad" -> bu sezonun biten maçları (yeniden eskiye)
for (const m of Object.values(HAM.maclar).sort((a, b) => b.t.localeCompare(a.t))) {
  if (+new Date(m.t) < sezonBas) continue;
  for (const [i, x] of [m.h, m.a].entries()) (takimMac.get(`${m.lig}|${x.ad}`) || takimMac.set(`${m.lig}|${x.ad}`, []).get(`${m.lig}|${x.ad}`)).push({ m, i, x });
}

const bos = () => ({ h: new Map(), a: new Map() });
const eksik = new Map(maclar.map((m) => [m.id, bos()]));

// 1) API-Football sakat / cezalı listesi
let apiTamam = false;
if (!apiKey) console.log('API_FOOTBALL_KEY yok: sakat listesi atlandı');
else {
  for (const n of [0, 1]) {
    const g = new Date(simdi + n * GUN).toISOString().slice(0, 10);
    const d = await fetch(`https://v3.football.api-sports.io/injuries?date=${g}`, { headers: { 'x-apisports-key': apiKey } }).then((r) => r.json()).catch((e) => ({ errors: e.message }));
    if (!d.response?.length) { console.log('sakat listesi', g, JSON.stringify(d.errors)); continue; }
    apiTamam = true;
    let eslesen = 0;
    for (const x of d.response) {
      const t = (x.fixture.timestamp || 0) * 1000 || +new Date(x.fixture.date);
      const aday = maclar.filter((m) => Math.abs(m.t - t) <= 20 * 60000 && (benzer(m.h, x.team.name) || benzer(m.a, x.team.name)));
      if (aday.length !== 1) continue;
      const m = aday[0], taraf = benzer(m.h, x.team.name) ? 'h' : 'a', r = x.player.reason || '';
      const neden = /red card/i.test(r) ? 'Kırmızı kart cezalısı' : /yellow/i.test(r) ? 'Sarı kart cezalısı' : /suspen/i.test(r) ? 'Cezalı'
        : /injur|knock|surgery|fracture|broken|ligament/i.test(r) ? 'Sakat' : /ill|virus/i.test(r) ? 'Hasta' : 'Kadroda yok';
      eksik.get(m.id)[taraf].set(kisi(x.player.name), { ad: x.player.name, neden, supheli: x.player.type === 'Questionable' });
      eslesen++;
    }
    console.log(`sakat listesi ${g}: ${d.response.length} kayıt, ${eslesen} tanesi sitedeki maçlarla eşleşti`);
  }
}
// 2) son maçında kırmızı kart görenler
let kirmizi = 0;
for (const m of maclar) for (const [taraf, ad] of [['h', m.h], ['a', m.a]]) {
  const son = takimMac.get(`${m.lig}|${ad}`)?.[0];
  if (!son || m.t - +new Date(son.m.t) > 21 * GUN) continue;
  for (const [, oyuncu, s] of son.m.o?.kirmizi || []) if (s === son.i) { eksik.get(m.id)[taraf].set(kisi(oyuncu), { ad: oyuncu, neden: 'Kırmızı kart cezalısı', supheli: false }); kirmizi++; }
}
console.log(`kırmızı karttan cezalı: ${kirmizi}`);

// 3) oyuncuların takıma katkısı
const kadrolar = new Map();
async function kadro(lig, takimId) {
  const k = `${lig}|${takimId}`;
  if (!kadrolar.has(k)) kadrolar.set(k, fetch(`https://site.api.espn.com/apis/site/v2/sports/soccer/${KOD[lig]}/teams/${takimId}/roster`, { signal: AbortSignal.timeout(20000) })
    .then((r) => r.json()).then((j) => new Map((j.athletes || []).map((a) => {
      const s = Object.fromEntries((a.statistics?.splits?.categories || []).flatMap((c) => c.stats).map((x) => [x.name, x.value]));
      return [kisi(a.displayName), { ad: a.displayName, mevki: a.position?.abbreviation || '', mac: s.appearances || 0, gol: s.totalGoals || 0, asist: s.goalAssists || 0 }];
    }))).catch(() => new Map()));
  return kadrolar.get(k);
}
const cikti = {};
for (const m of maclar) {
  const liste = eksik.get(m.id), kayit = { t: new Date(m.t).toISOString(), h: [], a: [] }, etki = {};
  for (const [taraf, ad] of [['h', m.h], ['a', m.a]]) {
    etki[taraf] = { hucum: 0, savunma: 0 };
    const oynadigi = takimMac.get(`${m.lig}|${ad}`) || [];
    if (!liste[taraf].size || !oynadigi.length) continue;
    const kd = await kadro(m.lig, oynadigi[0].x.id), macSay = oynadigi.length, golSay = oynadigi.reduce((p, y) => p + y.x.g, 0);
    for (const [k, e] of liste[taraf]) {
      const o = kd.get(k);
      const golOlay = oynadigi.reduce((p, y) => p + (y.m.o?.gol || []).filter(([, n, s]) => s === y.i && kisi(n) === k).length, 0);
      const gol = Math.max(o?.gol || 0, golOlay), asist = o?.asist || 0, oynadi = o?.mac || 0, mevki = o?.mevki || '';
      if (!gol && !asist && !oynadi) continue; // bu sezon oynamamış oyuncunun eksikliği sonucu değiştirmez
      const golcu = gol >= 3 && gol >= 0.15 * golSay, asistci = asist >= 3 && asist >= 0.12 * golSay, duzenli = oynadi >= Math.max(5, 0.7 * macSay);
      const w = e.supheli ? 0.5 : 1;
      etki[taraf].hucum += w * (gol + 0.5 * asist) / Math.max(golSay, 10);
      if (duzenli && (mevki === 'D' || mevki === 'G')) etki[taraf].savunma += w;
      kayit[taraf].push({ ad: o?.ad || e.ad, neden: e.neden, supheli: e.supheli, mevki, gol, asist, mac: oynadi, kilit: golcu ? 'golcü' : asistci ? 'asist' : duzenli ? 'as oyuncu' : '' });
    }
    kayit[taraf].sort((a, b) => b.gol + b.asist / 2 - (a.gol + a.asist / 2) || b.mac - a.mac);
  }
  if (!kayit.h.length && !kayit.a.length) continue;
  // hücum kaybı kendi golünü azaltır (en çok %15), as savunmacı/kaleci eksikliği rakibin golünü artırır (en çok %10)
  const az = (t) => 1 - Math.min(0.15, 0.5 * etki[t].hucum), cok = (t) => 1 + Math.min(0.1, 0.04 * etki[t].savunma);
  kayit.c = [Math.round(az('h') * cok('a') * 1000) / 1000, Math.round(az('a') * cok('h') * 1000) / 1000];
  cikti[m.id] = kayit;
}
// liste bu kez alınamadıysa henüz oynanmamış maçların eski kaydı korunur
if (!apiTamam) for (const [id, k] of Object.entries(eski.mac)) if (+new Date(k.t) > simdi && !cikti[id]) cikti[id] = k;
await writeFile(new URL('./veri/eksik.json', import.meta.url), JSON.stringify({ guncel: new Date().toISOString(), mac: cikti }));
console.log(`veri/eksik.json: ${Object.keys(cikti).length} maçta eksik oyuncu bilgisi`);

// 4) ESPN'de olmayan alt liglerin ilk yarı skorları: API-Football'dan dün ve bugün bitenler (günde 2 istek), birikerek saklanır
const ALT = { 'italya-serie-c-a': 'Italy', 'italya-serie-c-b': 'Italy', 'italya-serie-c-c': 'Italy', 'ingiltere-national': 'England', 'ingiltere-national-north': 'England', 'ingiltere-national-south': 'England', 'ingiltere-isthmian': 'England' };
if (apiKey) {
  const iyEk = await oku('./veri/iy-ek.json').then(JSON.parse).catch(() => ({}));
  const sonuclar = {};
  for (const lig of Object.keys(ALT)) sonuclar[lig] = await oku(`./veri/${lig}.json`).then((x) => JSON.parse(x).matches).catch(() => []);
  let yeni = 0;
  for (const n of [-1, 0]) {
    const g = new Date(simdi + n * GUN).toISOString().slice(0, 10);
    const d = await fetch(`https://v3.football.api-sports.io/fixtures?date=${g}`, { headers: { 'x-apisports-key': apiKey } }).then((r) => r.json()).catch((e) => ({ errors: e.message }));
    for (const f of d.response || []) {
      const iy = f.score?.halftime;
      if (iy?.home == null || f.goals.home == null || !['FT', 'AET', 'PEN'].includes(f.fixture.status.short)) continue;
      for (const [lig, ulke] of Object.entries(ALT)) {
        if (f.league.country !== ulke) continue;
        const aday = sonuclar[lig].filter((m) => Math.abs(new Date(m.date) - new Date(g)) <= GUN && m.hg === f.goals.home && m.ag === f.goals.away && benzer(m.home, f.teams.home.name) && benzer(m.away, f.teams.away.name));
        if (aday.length !== 1) continue;
        const k = `${lig}|${aday[0].date}|${aday[0].home}`;
        if (!iyEk[k]) yeni++;
        iyEk[k] = [iy.home, iy.away];
      }
    }
  }
  await writeFile(new URL('./veri/iy-ek.json', import.meta.url), JSON.stringify(iyEk));
  console.log(`alt lig ilk yarı skoru: ${yeni} yeni, toplam ${Object.keys(iyEk).length}`);
}
