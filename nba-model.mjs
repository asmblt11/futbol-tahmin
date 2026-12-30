// NBA modeli: takımın hücum/savunma sayısı (yakın maçlar ağır), ev avantajı, arka arkaya maç yorgunluğu;
// piyasa baremi yalnız içeride harmanlanır. Periyotlar maç beklentisinden pay edilir.
export const AYAR = { hl: 25, K: 3, eski: 0.2, piyasa: 0.7, b2b: 1.5 };
const GUN = 864e5;

export const sirala = (maclar) => Object.entries(maclar).map(([id, m]) => ({ id, ...m, z: +new Date(m.t) })).sort((a, b) => a.z - b.z);
const sezonu = (z) => { const d = new Date(z); return d.getUTCMonth() >= 8 ? d.getUTCFullYear() : d.getUTCFullYear() - 1; };
// takım bir önceki gün de oynadı mı
export function yorgun(liste, takim, z) {
  for (let i = liste.length - 1; i >= 0; i--) {
    const m = liste[i];
    if (m.z >= z) continue;
    if (z - m.z > 1.3 * GUN) return false;
    if (m.h === takim || m.a === takim) return true;
  }
  return false;
}

export function guc(once, t0, ayar = AYAR) {
  const rows = once.map((m) => ({ m, w: 0.5 ** ((t0 - m.z) / GUN / ayar.hl) * (sezonu(m.z) === sezonu(t0) ? 1 : ayar.eski) })).filter((r) => r.w > 0.01);
  let W = 0, mu = 0, ev = 0;
  for (const { m, w } of rows) { W += w; mu += w * (m.s + m.sa) / 2; ev += w * (m.s - m.sa); }
  mu /= W; ev /= W;
  const T = new Map();
  const al = (ad) => T.get(ad) || T.set(ad, { o: 0, d: 0, n: 0 }).get(ad);
  for (const r of rows) { r.H = al(r.m.h); r.A = al(r.m.a); r.H.n++; r.A.n++; }
  for (let it = 0; it < 12; it++) {
    for (const s of T.values()) { s.on = 0; s.dn = 0; s.w = 0; }
    for (const { m, w, H, A } of rows) {
      H.on += w * (m.s - mu - ev / 2 - A.d); H.dn += w * (m.sa - mu + ev / 2 - A.o); H.w += w;
      A.on += w * (m.sa - mu + ev / 2 - H.d); A.dn += w * (m.s - mu - ev / 2 - H.o); A.w += w;
    }
    for (const s of T.values()) { s.o = s.on / (s.w + ayar.K); s.d = s.dn / (s.w + ayar.K); }
  }
  return { mu, ev, T };
}

// periyot payları ve periyot farkının maç farkına bağlılığı (geçmiş tahminlerden öğrenilir)
export function periyotOgren(ornek) {
  const pay = [0, 1, 2, 3].map((k) => ornek.reduce((p, o) => p + o.m.q[k] + o.m.qa[k], 0) / ornek.reduce((p, o) => p + o.m.s + o.m.sa, 0));
  const fark = [0, 1, 2, 3].map((k) => {
    let n = 0, sx = 0, sy = 0, sxx = 0, sxy = 0;
    for (const o of ornek) { const x = o.fark, y = o.m.q[k] - o.m.qa[k]; n++; sx += x; sy += y; sxx += x * x; sxy += x * y; }
    const b = (n * sxy - sx * sy) / (n * sxx - sx * sx);
    return { a: (sy - b * sx) / n, b };
  });
  return { pay, fark };
}

// maç beklentisi: {eh, ea, fark, toplam}
export function beklenti(g, liste, mac, ayar = AYAR) {
  const H = g.T.get(mac.h), A = g.T.get(mac.a);
  if (!H || !A || H.n < 5 || A.n < 5) return null;
  let eh = g.mu + g.ev / 2 + H.o + A.d, ea = g.mu - g.ev / 2 + A.o + H.d;
  const yh = yorgun(liste, mac.h, mac.z), ya = yorgun(liste, mac.a, mac.z);
  if (yh) { eh -= ayar.b2b / 2; ea += ayar.b2b / 2; }
  if (ya) { ea -= ayar.b2b / 2; eh += ayar.b2b / 2; }
  let fark = eh - ea, toplam = eh + ea;
  if (mac.barem && ayar.piyasa) { fark = ayar.piyasa * mac.barem.fark + (1 - ayar.piyasa) * fark; toplam = ayar.piyasa * mac.barem.toplam + (1 - ayar.piyasa) * toplam; }
  return { eh: (toplam + fark) / 2, ea: (toplam - fark) / 2, fark, toplam, b2b: [yh, ya] };
}

export function periyotlar(b, P) {
  return [0, 1, 2, 3].map((k) => {
    const top = b.toplam * P.pay[k], f = P.fark[k].a + P.fark[k].b * b.fark;
    return { eh: (top + f) / 2, ea: (top - f) / 2, top, fark: f };
  });
}

// yalnız önceki maçlarla, gün gün geriye sınama
export function sinama(liste, bas, ayar = AYAR) {
  const out = [];
  const gunler = [...new Set(liste.filter((m) => m.z >= bas).map((m) => m.t.slice(0, 10)))];
  for (const d of gunler) {
    const t0 = +new Date(d + 'T12:00:00Z');
    const bugunku = liste.filter((m) => m.t.slice(0, 10) === d);
    const g = guc(liste.filter((m) => m.z < Math.min(t0, bugunku[0].z)), t0, ayar);
    for (const m of bugunku) { const b = beklenti(g, liste, m, ayar); if (b) out.push({ m, ...b }); }
  }
  return out;
}
