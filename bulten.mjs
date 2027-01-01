// Önümüzdeki 10 günün fikstürü ve oranları (ESPN açık uçları) -> veri\bulten.js
// Site böylece tarayıcıdan ESPN'e ulaşamasa da günün maçlarını gösterebilir.
// Kullanım: node bulten.mjs
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const LIGLER = {
  'super-lig': 'tur.1', 'premier-league': 'eng.1', 'la-liga': 'esp.1', 'serie-a': 'ita.1', 'bundesliga': 'ger.1',
  'eredivisie': 'ned.1', 'champions-league': 'uefa.champions', 'portekiz-premier': 'por.1', 'ingiltere-championship': 'eng.2',
  'tff-1-lig': 'tur.2', 'ingiltere-league-one': 'eng.3', 'ispanya-segunda': 'esp.2', 'belcika-pro-lig': 'bel.1',
  'italya-serie-b': 'ita.2',
};
await import('./ligler.js');
for (const l of globalThis.EK_LIGLER) LIGLER[l.id] = l.kod;
const ESPN = 'https://site.api.espn.com/apis/site/v2/sports/soccer';
const gun = (t) => new Date(t).toISOString().slice(0, 10).replaceAll('-', '');
const bas = Date.now() - 3 * 864e5, son = Date.now() + 10 * 864e5;
// ESPN gün aralığını kabul etmiyor; ay sorgusu (YYYYMM) çalışıyor
const aylar = [...new Set([gun(bas).slice(0, 6), gun(son).slice(0, 6)])];

// Sitedeki macOku()'nun okuduğu alanlar dışındakileri at
const oran = (k) => k && { open: k.open && { odds: k.open.odds, line: k.open.line }, close: k.close && { odds: k.close.odds, line: k.close.line } };
function kirp(e, kod) {
  const c = e.competitions[0], o = c.odds?.[0];
  return {
    id: e.id,
    date: e.date,
    status: { type: { state: e.status.type.state, completed: !!e.status.type.completed } },
    competitions: [{
      competitors: c.competitors.map((x) => ({ homeAway: x.homeAway, score: x.score, team: { displayName: takimAdi(kod, x.team.displayName) } })),
      odds: o ? [{
        moneyline: o.moneyline && { home: oran(o.moneyline.home), draw: oran(o.moneyline.draw), away: oran(o.moneyline.away) },
        total: o.total && { over: oran(o.total.over), under: oran(o.total.under) },
      }] : [],
    }],
  };
}

const ligler = {};
const eskiBulten = await readFile(join(here, 'veri', 'bulten.js'), 'utf8').then((x) => JSON.parse(x.slice(x.indexOf('=') + 1).trim().replace(/;$/, ''))).catch(() => ({ ligler: {} }));
let hata = 0;
for (const [lig, kod] of Object.entries(LIGLER)) {
  try {
    const hepsi = [];
    for (const ay of aylar) {
      const r = await fetch(`${ESPN}/${kod}/scoreboard?dates=${ay}&limit=500`, { signal: AbortSignal.timeout(20000) });
      if (!r.ok) throw new Error(r.status);
      hepsi.push(...((await r.json()).events || []));
    }
    ligler[lig] = hepsi.filter((e) => +new Date(e.date) >= bas && +new Date(e.date) <= son + 864e5).map((e) => kirp(e, kod));
    console.log(`${lig}: ${ligler[lig].length} maç`);
  } catch (e) {
    hata++;
    if (eskiBulten.ligler[lig]) ligler[lig] = eskiBulten.ligler[lig];
    console.log(`${lig}: alınamadı (${e.message})`);
  }
}
// Hiçbiri alınamadıysa eldeki bülteni bozma
if (hata === Object.keys(LIGLER).length) process.exit(1);

// ESPN'de istatistiği olmayan alt ligler (İngiltere, İtalya Serie C): fikstür TheSportsDB'den (fetch.mjs kaydeder),
// takım adları sonuç verisiyle aynı kalır. National League oranı ESPN'den eklenir.
const ALT_LIGLER = { 'ingiltere-national': 'eng.5', 'ingiltere-national-north': null, 'ingiltere-national-south': null, 'ingiltere-isthmian': null,
  'italya-serie-c-a': null, 'italya-serie-c-b': null, 'italya-serie-c-c': null };
const sade = (s) => s.toLowerCase().replace(/&/g, 'and').replace(/\b(a?fc)\b/g, '').replace(/[^a-z]/g, '');
const ayni = (a, b) => sade(a).startsWith(sade(b)) || sade(b).startsWith(sade(a));
for (const [lig, kod] of Object.entries(ALT_LIGLER)) {
  const d = await readFile(join(here, 'veri', `${lig}.json`), 'utf8').then(JSON.parse).catch(() => null);
  const espn = [];
  if (kod) for (const ay of aylar) {
    try { espn.push(...((await (await fetch(`${ESPN}/${kod}/scoreboard?dates=${ay}&limit=500`, { signal: AbortSignal.timeout(20000) })).json()).events || [])); }
    catch (e) { console.log(`${lig}: oran alınamadı (${e.message})`); }
  }
  let oranli = 0;
  ligler[lig] = (d?.fikstur || []).filter((m) => +new Date(m.t) >= bas && +new Date(m.t) <= son + 864e5).map((m) => {
    const es = espn.find((e) => {
      const c = e.competitions[0].competitors, ev = c.find((x) => x.homeAway === 'home'), dep = c.find((x) => x.homeAway === 'away');
      return Math.abs(+new Date(e.date) - +new Date(m.t)) < 864e5 && ayni(ev.team.displayName, m.home) && ayni(dep.team.displayName, m.away);
    });
    const odds = es ? kirp(es, kod).competitions[0].odds : [];
    if (odds.length) oranli++;
    return { id: 'sdb' + m.id, date: m.t, status: { type: { state: 'pre' } },
      competitions: [{ competitors: [{ homeAway: 'home', team: { displayName: m.home } }, { homeAway: 'away', team: { displayName: m.away } }], odds }] };
  });
  console.log(`${lig}: ${ligler[lig].length} maç${kod ? ` (${oranli} oranlı)` : ''}`);
}
await writeFile(join(here, 'veri', 'bulten.js'), `window.BULTEN=${JSON.stringify({ guncel: new Date().toISOString(), bas: gun(bas), son: gun(son), ligler })};\n`);
console.log('yazıldı: veri/bulten.js');
