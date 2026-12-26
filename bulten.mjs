// Önümüzdeki 10 günün fikstürü ve oranları (ESPN açık uçları) -> veri\bulten.js
// Site böylece tarayıcıdan ESPN'e ulaşamasa da günün maçlarını gösterebilir.
// Kullanım: node bulten.mjs
import { writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const LIGLER = {
  'super-lig': 'tur.1', 'premier-league': 'eng.1', 'la-liga': 'esp.1', 'serie-a': 'ita.1', 'bundesliga': 'ger.1',
  'eredivisie': 'ned.1', 'champions-league': 'uefa.champions', 'portekiz-premier': 'por.1', 'ingiltere-championship': 'eng.2',
  'tff-1-lig': 'tur.2', 'ingiltere-league-one': 'eng.3', 'ispanya-segunda': 'esp.2', 'belcika-pro-lig': 'bel.1',
};
const ESPN = 'https://site.api.espn.com/apis/site/v2/sports/soccer';
const gun = (t) => new Date(t).toISOString().slice(0, 10).replaceAll('-', '');
const bas = Date.now() - 864e5, son = Date.now() + 10 * 864e5;
// ESPN gün aralığını kabul etmiyor; ay sorgusu (YYYYMM) çalışıyor
const aylar = [...new Set([gun(bas).slice(0, 6), gun(son).slice(0, 6)])];

// Sitedeki macOku()'nun okuduğu alanlar dışındakileri at
const oran = (k) => k && { open: k.open && { odds: k.open.odds, line: k.open.line }, close: k.close && { odds: k.close.odds, line: k.close.line } };
function kirp(e) {
  const c = e.competitions[0], o = c.odds?.[0];
  return {
    id: e.id,
    date: e.date,
    status: { type: { state: e.status.type.state } },
    competitions: [{
      competitors: c.competitors.map((x) => ({ homeAway: x.homeAway, score: x.score, team: { displayName: x.team.displayName } })),
      odds: o ? [{
        moneyline: o.moneyline && { home: oran(o.moneyline.home), draw: oran(o.moneyline.draw), away: oran(o.moneyline.away) },
        total: o.total && { over: oran(o.total.over), under: oran(o.total.under) },
      }] : [],
    }],
  };
}

const ligler = {};
let hata = 0;
for (const [lig, kod] of Object.entries(LIGLER)) {
  try {
    const hepsi = [];
    for (const ay of aylar) {
      const r = await fetch(`${ESPN}/${kod}/scoreboard?dates=${ay}&limit=500`, { signal: AbortSignal.timeout(20000) });
      if (!r.ok) throw new Error(r.status);
      hepsi.push(...((await r.json()).events || []));
    }
    ligler[lig] = hepsi.filter((e) => +new Date(e.date) >= bas && +new Date(e.date) <= son + 864e5).map(kirp);
    console.log(`${lig}: ${ligler[lig].length} maç`);
  } catch (e) {
    hata++;
    console.log(`${lig}: alınamadı (${e.message})`);
  }
}
// Hiçbiri alınamadıysa eldeki bülteni bozma
if (hata === Object.keys(LIGLER).length) process.exit(1);
await writeFile(join(here, 'veri', 'bulten.js'), `window.BULTEN=${JSON.stringify({ guncel: new Date().toISOString(), bas: gun(bas), son: gun(son), ligler })};\n`);
console.log('yazıldı: veri/bulten.js');
