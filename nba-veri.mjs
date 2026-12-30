// NBA maçları (periyot skorları dahil) ESPN'den -> veri\nba.json. Biten maç bir kez istenir.
// Oran/barem yalnızca modelin içinde kullanılır, sitede gösterilmez.
import { readFile, writeFile } from 'node:fs/promises';
const DOSYA = new URL('./veri/nba.json', import.meta.url);
const ESPN = 'https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard';
const CORE = 'https://sports.core.api.espn.com/v2/sports/basketball/leagues/nba/events';
const OZET = 'https://site.api.espn.com/apis/site/v2/sports/basketball/nba/summary?event=';
// "35-75" gibi alanlar iki sayıya ayrılır: ...Made-...Attempted -> iki ayrı ad
function takimIst(t) {
  const o = {};
  for (const a of t?.statistics || []) {
    const adlar = a.name.split('-'), degerler = String(a.displayValue).split('-');
    adlar.forEach((ad, i) => { const n = Number(adlar.length > 1 ? degerler[i] : a.displayValue); if (Number.isFinite(n)) o[ad] = n; });
  }
  return o;
}
// oyuncu satırı: [ad, dakika, sayı, ribaunt, asist, üçlük, top çalma, blok, top kaybı]
function oyuncular(p) {
  const s = p?.statistics?.[0];
  if (!s) return [];
  const al = (x, ad) => { const v = String(x.stats[s.names.indexOf(ad)] ?? '').split('-')[0]; return Number(v) || 0; };
  return s.athletes.filter((x) => x.stats?.length && !x.didNotPlay).map((x) => [x.athlete.displayName, al(x, 'MIN'), al(x, 'PTS'), al(x, 'REB'), al(x, 'AST'), al(x, '3PT'), al(x, 'STL'), al(x, 'BLK'), al(x, 'TO')]);
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function getJson(url) {
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(30000) });
      if (r.status === 429) { await sleep(30000); continue; }
      if (r.status === 404) return {};
      if (!r.ok) throw new Error(r.status);
      return await r.json();
    } catch { await sleep(1500 * (i + 1)); }
  }
  return null;
}

export async function nbaVerisi() {
  const d = await readFile(DOSYA, 'utf8').then(JSON.parse).catch(() => ({ maclar: {} }));
  const now = new Date(), sezon = now.getUTCMonth() >= 8 ? now.getUTCFullYear() : now.getUTCFullYear() - 1; // sezon Ekim'de başlar
  const ilkKez = !Object.keys(d.maclar).length;
  const aylar = [];
  for (let t = Date.UTC(ilkKez ? sezon - 1 : sezon, 9, 1); t <= +now + 10 * 864e5; t = Date.UTC(new Date(t).getUTCFullYear(), new Date(t).getUTCMonth() + 1, 1)) {
    if (ilkKez || +now - t < 45 * 864e5) aylar.push(new Date(t).toISOString().slice(0, 7).replace('-', ''));
  }
  const gelecek = [];
  let alinan = 0;
  for (const ay of aylar) {
    const j = await getJson(`${ESPN}?dates=${ay}&limit=1000`);
    if (!j) continue;
    alinan++;
    for (const e of j.events || []) {
      if (!['regular-season', 'post-season', 'play-in-season'].includes(e.season?.slug)) continue; // hazırlık ve yıldızlar maçı yok
      const c = e.competitions[0], ev = c.competitors.find((x) => x.homeAway === 'home'), dep = c.competitors.find((x) => x.homeAway === 'away');
      const taban = { t: e.date, h: ev.team.displayName, a: dep.team.displayName, hk: ev.team.abbreviation, ak: dep.team.abbreviation, po: e.season.slug !== 'regular-season' };
      if (e.status.type.completed) {
        const q = ev.linescores?.map((x) => x.value), qa = dep.linescores?.map((x) => x.value);
        if (q?.length >= 4 && qa?.length >= 4) d.maclar[e.id] = { ...d.maclar[e.id], ...taban, s: +ev.score, sa: +dep.score, q: q.slice(0, 4), qa: qa.slice(0, 4), uz: q.length - 4 };
      } else if (e.status.type.state === 'pre' && e.status.type.name === 'STATUS_SCHEDULED' && +new Date(e.date) > +now && +new Date(e.date) < +now + 10 * 864e5) gelecek.push({ id: e.id, ...taban });
    }
  }
  if (!alinan) throw new Error('NBA kaynağına ulaşılamadı');
  // barem (maç öncesi son değer): biten maçta bir kez, yaklaşanda her seferinde
  const barem = async (id) => {
    const j = await getJson(`${CORE}/${id}/competitions/${id}/odds`);
    if (!j) return undefined;
    const o = (j.items || []).find((x) => !/live/i.test(x.provider?.name) && x.spread != null && x.overUnder != null);
    return o ? { fark: -o.spread, toplam: o.overUnder } : null; // fark: ev sahibi lehine beklenen sayı
  };
  const eksik = [...Object.entries(d.maclar).filter(([, m]) => m.barem === undefined), ...gelecek.map((g) => [g.id, g])];
  let i = 0;
  await Promise.all(Array.from({ length: 8 }, async () => { while (i < eksik.length) { const [id, m] = eksik[i++]; const b = await barem(id); if (b !== undefined) m.barem = b; } }));
  // maç özeti: takım istatistiklerinin tamamı ve oyuncu satırları (biten maç), sakat listesi (yaklaşan maç)
  const ozetsiz = [...Object.entries(d.maclar).filter(([, m]) => !m.ist), ...gelecek.map((g) => [g.id, g])];
  let k = 0;
  await Promise.all(Array.from({ length: 8 }, async () => { while (k < ozetsiz.length) {
    const [id, m] = ozetsiz[k++], j = await getJson(OZET + id);
    if (!j) continue;
    const bul = (liste, ad) => liste?.find((x) => x.team?.displayName === ad);
    if (m.s == null) m.sakat = Object.fromEntries([['h', m.h], ['a', m.a]].map(([x, ad]) => [x, (bul(j.injuries, ad)?.injuries || []).map((i) => [i.athlete?.displayName, i.status])]));
    else if (j.boxscore?.teams?.length === 2) {
      m.ist = { h: takimIst(bul(j.boxscore.teams, m.h)), a: takimIst(bul(j.boxscore.teams, m.a)) };
      m.oyuncu = { h: oyuncular(bul(j.boxscore.players, m.h)), a: oyuncular(bul(j.boxscore.players, m.a)) };
    }
  } }));
  await writeFile(DOSYA, JSON.stringify(d));
  for (const m of Object.values(d.maclar)) if (m.t < `${sezon}-09`) delete m.oyuncu; // oyuncu satırları yalnız bu sezon
  await writeFile(DOSYA, JSON.stringify(d));
  console.log(`NBA: ${Object.keys(d.maclar).length} biten maç, ${gelecek.length} yaklaşan`);
  return { maclar: d.maclar, gelecek };
}
