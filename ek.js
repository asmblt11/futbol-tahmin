// Ek bölümler: hakem / kart / korner, günün maçları (bülten ve en olası 10), kupon.
// index.html'deki ana betiğin (teamNames, esc, pct, toast) ardından yüklenir.
(function () {
const IST = window.ISTATISTIK || { ligler: {}, atama: [] };
const BUL = window.BULTEN || null; // bulten.mjs'in kaydettiği fikstür
const ESPN = 'https://site.api.espn.com/apis/site/v2/sports/soccer';
const LIG_AD = { 'super-lig':'Süper Lig', 'premier-league':'Premier League', 'la-liga':'La Liga', 'serie-a':'Serie A', 'bundesliga':'Bundesliga',
  'eredivisie':'Eredivisie', 'champions-league':'Şampiyonlar Ligi', 'portekiz-premier':'Portekiz', 'ingiltere-championship':'Championship',
  'tff-1-lig':'TFF 1. Lig', 'ingiltere-league-one':'League One', 'ispanya-segunda':'La Liga 2', 'belcika-pro-lig':'Belçika Pro Lig' };
const ESPN_KOD = { 'super-lig':'tur.1', 'premier-league':'eng.1', 'la-liga':'esp.1', 'serie-a':'ita.1', 'bundesliga':'ger.1', 'eredivisie':'ned.1',
  'champions-league':'uefa.champions', 'portekiz-premier':'por.1', 'ingiltere-championship':'eng.2', 'tff-1-lig':'tur.2', 'ingiltere-league-one':'eng.3', 'ispanya-segunda':'esp.2', 'belcika-pro-lig':'bel.1' };
const el = id => document.getElementById(id);
const ort = (a) => a.length ? a.reduce((p, c) => p + c, 0) / a.length : null;
const f1 = x => x == null ? '–' : x.toFixed(1);
const f2 = x => x == null ? '–' : x.toFixed(2);

// ---------- istatistik ----------
// maç dizisi: [tarih, ev, dep, korner ev, korner dep, sarı ev, sarı dep, kırmızı ev, kırmızı dep, hakem]
function takimIst(t) {
  const rows = [];
  for (const [lig, L] of Object.entries(IST.ligler)) for (const m of L.maclar) {
    if (m[1] === t) rows.push({ lig, ev: true, k: m[3], kr: m[4], s: m[5], r: m[7] });
    else if (m[2] === t) rows.push({ lig, ev: false, k: m[4], kr: m[3], s: m[6], r: m[8] });
  }
  const oz = rs => ({ n: rs.length, k: ort(rs.map(x => x.k)), kr: ort(rs.map(x => x.kr)), s: ort(rs.map(x => x.s)), r: ort(rs.map(x => x.r)) });
  const ligSay = {}; rows.forEach(x => { if (x.lig !== 'champions-league') ligSay[x.lig] = (ligSay[x.lig] || 0) + 1; });
  return { lig: Object.keys(ligSay).sort((a, b) => ligSay[b] - ligSay[a])[0] || rows[0]?.lig, tum: oz(rows), ev: oz(rows.filter(x => x.ev)), dep: oz(rows.filter(x => !x.ev)) };
}
function hakemler(lig) {
  const L = IST.ligler[lig]; if (!L) return [];
  const m = new Map();
  for (const x of L.maclar) { if (!x[9]) continue; const h = m.get(x[9]) || { ad: x[9], n: 0, s: 0, r: 0 }; h.n++; h.s += x[5] + x[6]; h.r += x[7] + x[8]; m.set(x[9], h); }
  return [...m.values()].map(h => ({ ...h, s: h.s / h.n, r: h.r / h.n })).sort((a, b) => b.n - a.n || a.ad.localeCompare(b.ad, 'tr'));
}
function ligKart(lig) {
  const rs = IST.ligler[lig]?.maclar || [];
  return { s: ort(rs.map(x => x[5] + x[6])), r: ort(rs.map(x => x[7] + x[8])), k: ort(rs.map(x => x[3] + x[4])) };
}
const pUst = (l, cizgi) => { let p = 0, t = Math.exp(-l); for (let k = 0; k <= cizgi; k++) { p += t; t *= l / (k + 1); } return 1 - p; };
function kornerBek(H, A) {
  const bek = (kendi, rakip) => kendi != null && rakip != null ? (kendi + rakip) / 2 : kendi ?? rakip;
  const kh = bek(H.ev.k ?? H.tum.k, A.dep.kr ?? A.tum.kr), ka = bek(A.dep.k ?? A.tum.k, H.ev.kr ?? H.tum.kr);
  return { kh, ka, top: kh != null && ka != null ? kh + ka : null };
}

function istBolumu(home, away) {
  const H = takimIst(home), A = takimIst(away);
  if (!H.tum.n && !A.tum.n) return `<h2 style="margin-top:20px">Korner, kart ve hakem</h2><div class="mut">Bu takımlar için korner / kart verisi yok (TFF 1. Lig'de kaynak yok).</div>`;
  const satir = (t, X) => `<tr><td><b>${esc(t)}</b></td><td>${X.tum.n}</td><td>${f1(X.tum.k)} <span class="mut">/ ${f1(X.tum.kr)}</span></td><td>${f1(X.ev.k)}</td><td>${f1(X.dep.k)}</td><td>${f2(X.tum.s)}</td><td>${f2(X.tum.r)}</td></tr>`;
  const { kh, ka, top } = kornerBek(H, A);
  const lig = H.lig || A.lig, liste = hakemler(lig);
  const atanan = IST.atama.find(a => a.h === home && a.a === away)?.ref;
  const hakemKismi = !liste.length
    ? `<div class="mut">${esc(LIG_AD[lig] || '')} için hakem adı veren ücretsiz kaynak yok.</div>`
    : `<div class="row" style="margin-bottom:8px"><label>Maçın hakemi${atanan ? ' (atanan)' : ' (açıklanınca seç)'}
        <select id="hakemSec" data-lig="${lig}"><option value="">Hakem seç…</option>${liste.map(h => `<option${h.ad === atanan ? ' selected' : ''}>${esc(h.ad)}</option>`).join('')}</select></label></div>
       <div id="hakemBilgi"></div>`;
  return `<h2 style="margin-top:20px">Korner, kart ve hakem</h2>
    <div class="kaydir"><table><thead><tr><th>Takım</th><th>Maç</th><th>Korner kullanan / yediren</th><th>Evde</th><th>Dep.</th><th>Sarı</th><th>Kırmızı</th></tr></thead>
      <tbody>${satir(home, H)}${satir(away, A)}</tbody></table></div>
    <div class="mut" style="margin:4px 0 8px">Tüm sayılar maç başına ortalama (bu sezon).</div>
    ${top != null ? `<div class="grid2">
      <div class="tile"><b>${f1(kh)} – ${f1(ka)}</b><span>Beklenen korner (ev – dep)</span></div>
      <div class="tile"><b>${f1(top)}</b><span>Beklenen toplam korner</span></div>
      <div class="tile"><b>${pct(pUst(top, 8))} · ${pct(pUst(top, 9))} · ${pct(pUst(top, 10))}</b><span>Korner üst 8,5 · 9,5 · 10,5 (yaklaşık)</span></div>
    </div>` : ''}
    ${hakemKismi}`;
}
function hakemGoster() {
  const s = el('hakemSec'); if (!s) return;
  const h = hakemler(s.dataset.lig).find(x => x.ad === s.value), L = ligKart(s.dataset.lig);
  el('hakemBilgi').innerHTML = !h ? '' : `<div class="grid2">
    <div class="tile"><b>${f2(h.s)}</b><span>Sarı kart / maç (lig ort. ${f2(L.s)})</span></div>
    <div class="tile"><b>${f2(h.r)}</b><span>Kırmızı kart / maç (lig ort. ${f2(L.r)})</span></div>
    <div class="tile"><b>${h.n}</b><span>Bu sezon yönettiği maç</span></div></div>`;
}

// Hakemler sekmesi
function hakemTablosu() {
  const lig = el('hLig').value, liste = hakemler(lig), L = ligKart(lig);
  el('hOzet').textContent = liste.length ? `Lig ortalaması: maç başına ${f2(L.s)} sarı, ${f2(L.r)} kırmızı kart.` : 'Bu lig için hakem verisi yok.';
  el('hBody').innerHTML = liste.map(h => `<tr><td>${esc(h.ad)}</td><td>${h.n}</td><td style="${h.s > L.s ? 'color:var(--acc2)' : ''}">${f2(h.s)}</td><td style="${h.r > L.r ? 'color:var(--bad)' : ''}">${f2(h.r)}</td></tr>`).join('');
}

// ---------- maçlar ve güncel oranlar (ESPN / DraftKings) ----------
const ondalik = s => { if (s == null) return null; const t = String(s).toUpperCase(); if (t === 'EVEN') return 2; const n = Number(t);
  return !Number.isFinite(n) || !n ? null : n > 0 ? 1 + n / 100 : 1 + 100 / -n; };
const AT = new Set(['fc','cf','afc','sc','ac','sk','as','fk','cd','ud','sv','club','de','the','jk']);
const parcalar = s => s.toLowerCase().replace(/ı/g,'i').normalize('NFD').replace(/[\u0300-\u036f]/g,'').split(/[^a-z0-9]+/).filter(x => x.length > 1 && !AT.has(x));
function siteAdi(lig, espnAd) {
  const harita = IST.ligler[lig]?.takim?.[espnAd]; if (harita) return harita;
  const A = parcalar(espnAd); let iyi = espnAd, puan = 0;
  for (const t of teamNames()) { const B = parcalar(t); const p = A.filter(x => B.some(y => x === y || (x.length > 2 && y.length > 2 && (x.startsWith(y) || y.startsWith(x))))).length; if (p > puan) { puan = p; iyi = t; } }
  return iyi;
}
function macOku(lig, e) {
  const c = e.competitions[0], ev = c.competitors.find(x => x.homeAway === 'home'), dep = c.competitors.find(x => x.homeAway === 'away');
  const o = c.odds?.[0], ml = o?.moneyline, t = o?.total;
  const sec = (k) => ({ son: ondalik(k?.close?.odds) });
  const gol = (k) => ({ ...sec(k), cizgi: (k?.close?.line || '').replace(/^[ou]/, '') });
  const t0 = new Date(e.date), durum = e.status.type.state;
  // kayıtlı bültende saati geçmiş maç hâlâ "başlamadı" görünür
  return { lig, t: t0, durum: durum === 'pre' && t0 < Date.now() ? 'gec' : durum, skor: `${ev.score}-${dep.score}`,
    h: siteAdi(lig, ev.team.displayName), a: siteAdi(lig, dep.team.displayName),
    ms: ml ? [sec(ml.home), sec(ml.draw), sec(ml.away)] : null,
    au: t ? [gol(t.over), gol(t.under)] : null };
}
const onbellek = new Map(); // "lig|gün" -> {zaman, maçlar}
async function gunMaclari(lig, gun, taze) {
  const k = lig + '|' + gun, c = onbellek.get(k);
  if (c && !taze && Date.now() - c.zaman < 240000) return c.maclar;
  const j = await fetch(`${ESPN}/${ESPN_KOD[lig]}/scoreboard?dates=${gun.replaceAll('-', '')}`, { cache: 'no-store', signal: AbortSignal.timeout(8000) }).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });
  const maclar = (j.events || []).map(e => macOku(lig, e));
  onbellek.set(k, { zaman: Date.now(), maclar });
  return maclar;
}
const ISIM_MS = ['1', 'X', '2'];
function oranKutu(m, pazar, secim, x) {
  if (!x || !x.son) return `<div class="pv"><b>-</b><span>${secim}</span></div>`;
  const sec = m.durum === 'pre' ? ` data-mac="${esc(m.h + ' – ' + m.a)}" data-pazar="${pazar}" data-secim="${secim}" data-oran="${x.son.toFixed(2)}" data-kaynak="piyasa"` : '';
  return `<div class="pv"${sec}><span>${secim}</span><b>${x.son.toFixed(2)}</b></div>`;
}
function oranSatiri(m) {
  return `<div class="oranlar">${[0,1,2].map(i => oranKutu(m, 'Maç Sonucu', 'MS ' + ISIM_MS[i], m.ms?.[i])).join('')}
    ${[0,1].map(i => { const x = m.au?.[i]; const ad = (i ? 'Alt ' : 'Üst ') + (x?.cizgi || '2.5'); return oranKutu(m, 'Alt/Üst', ad, x); }).join('')}</div>`;
}
const yerelGun = (t = new Date()) => `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
const saat = t => t.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });

// Sunucuda kaydedilmiş bültenden o günün maçları; gün ya da lig bültende yoksa null
function kayitli(lig, gun) {
  const g = gun.replaceAll('-', '');
  if (!BUL || !BUL.ligler[lig] || g < BUL.bas || g > BUL.son) return null;
  return BUL.ligler[lig].map(e => macOku(lig, e)).filter(m => yerelGun(m.t) === gun);
}

let gunListe = [], secili = null; // secili: null (tüm maçlar) | 'kg' | 'korner' | 'ust' | 'alti'
const SECIM = { kg: 'Karşılıklı Gol Var', korner: 'Korner 9,5 Üst', ust: '2,5 Üst', alti: '6+ Gol' };

function macKarti(m) {
  const durum = m.durum === 'pre' ? '' : `<span class="mut">(${m.durum === 'gec' ? 'başladı' : m.durum === 'in' ? 'oynanıyor ' + m.skor : 'bitti ' + m.skor})</span>`;
  return `<div class="mac">
    <div class="macbas"><span><b>${saat(m.t)}</b> <span class="mut">${LIG_AD[m.lig]}</span> · ${rozet(m.h)} ${esc(m.h)} – ${rozet(m.a)} ${esc(m.a)} ${durum}</span>
      <button class="b sec kucuk" data-tahmin="${esc(m.h)}|${esc(m.a)}">Tahmin et</button></div>
    ${m.ms || m.au ? oranSatiri(m) : '<div class="mut" style="padding:6px 10px">Oran henüz açılmadı.</div>'}
  </div>`;
}

// Başlamamış maçları seçilen pazarın olasılığına göre sıralar; verisi az maçlar dışarıda kalır
function enOlasi(tur) {
  const md = tur === 'korner' ? null : model();
  const rows = [], oynanacak = gunListe.filter(m => m.durum === 'pre');
  for (const m of oynanacak) {
    if (tur === 'korner') {
      const H = takimIst(m.h), A = takimIst(m.a);
      if (H.tum.n < 3 || A.tum.n < 3) continue;
      const { kh, ka, top } = kornerBek(H, A);
      if (top == null) continue;
      rows.push({ m, p: pUst(top, 9), not: `beklenen korner ${f1(top)} (${f1(kh)} – ${f1(ka)}) · 8,5 üst ${pct(pUst(top, 8))}` });
    } else {
      if ((md.teams.get(m.h)?.n || 0) < 5 || (md.teams.get(m.a)?.n || 0) < 5) continue;
      const r = predict(md, m.h, m.a), p = tur === 'kg' ? r.btts : tur === 'alti' ? r.o55 : r.o25;
      const u = m.au?.[0], piyasa = tur === 'ust' && u?.son && u.cizgi === '2.5' ? ` · piyasa oranı ${u.son.toFixed(2)}` : '';
      rows.push({ m, p, not: `beklenen gol ${r.lh.toFixed(2)} – ${r.la.toFixed(2)} · adil oran ${(1 / p).toFixed(2)}${piyasa}` });
    }
  }
  rows.sort((a, b) => b.p - a.p);
  return { ilk: rows.slice(0, 10), aday: rows.length, atlanan: oynanacak.length - rows.length, oynanacak: oynanacak.length };
}

function gunCiz() {
  document.querySelectorAll('#gSecim button').forEach(b => { b.classList.toggle('on', b.dataset.s === secili); b.setAttribute('aria-pressed', b.dataset.s === secili); });
  if (!secili) {
    el('gListe').innerHTML = gunListe.length ? gunListe.map(macKarti).join('') : '<div class="mut">Bu tarihte takip edilen liglerde maç bulunamadı.</div>';
    return kuponIsaretle();
  }
  const s = enOlasi(secili);
  if (!s.oynanacak) { el('gListe').innerHTML = '<div class="warn">Bu tarihte başlamamış maç yok. Yukarıdan başka bir tarih seç.</div>'; return; }
  el('gListe').innerHTML = `<h3 class="ilkbas">${SECIM[secili]} · en yüksek ${s.ilk.length} olasılık</h3>
    ${s.ilk.map((x, i) => `<button class="ilk" data-tahmin="${esc(x.m.h)}|${esc(x.m.a)}">
      <span class="sira">${i + 1}</span>
      <span class="kim"><small>${saat(x.m.t)} · ${LIG_AD[x.m.lig]}</small><b>${esc(x.m.h)} – ${esc(x.m.a)}</b><small>${x.not}</small></span>
      <span class="yuzde">${pct(x.p)}<i style="width:${(x.p * 100).toFixed(0)}%"></i></span></button>`).join('')}
    <div class="mut">${s.aday} maç sıralandı${s.atlanan ? `, ${s.atlanan} maç yeterli veri olmadığı için alınmadı` : ''}. Bir satıra tıklayınca ayrıntılı tahmin açılır. Seçili butona tekrar basınca tüm maçlar görünür. Olasılıklar modelin tahminidir, garanti değildir.</div>`;
}

let yukleniyor = false;
async function gunYukle(taze) {
  if (yukleniyor) return; yukleniyor = true;
  const gun = el('gTarih').value, ligler = Object.keys(ESPN_KOD);
  const sirala = l => l.sort((a, b) => a.t - b.t);
  // önce kayıtlı bülten hemen görünsün, sonra canlısı denensin
  const hazir = sirala(ligler.flatMap(l => kayitli(l, gun) || []));
  if (hazir.length) { gunListe = hazir; el('gDurum').textContent = `${hazir.length} maç · güncelleniyor…`; gunCiz(); }
  else if (!el('gListe').innerHTML) el('gDurum').textContent = 'Yükleniyor…';
  const sonuc = await Promise.allSettled(ligler.map(l => gunMaclari(l, gun, taze)));
  yukleniyor = false;
  if (gun !== el('gTarih').value) return gunYukle(taze);
  let eski = 0, yok = 0;
  gunListe = sirala(sonuc.flatMap((s, i) => {
    if (s.status === 'fulfilled') return s.value.filter(m => yerelGun(m.t) === gun);
    const k = kayitli(ligler[i], gun);
    if (k) { eski++; return k; }
    yok++; return [];
  }));
  const kayitZamani = BUL ? new Date(BUL.guncel).toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
  el('gDurum').textContent = `${gunListe.length} maç · ${eski ? `kayıtlı bülten (${kayitZamani})` : `son güncelleme ${saat(new Date())}`}${yok ? ` · ${yok} lig alınamadı` : ''}`;
  if (yok === ligler.length) { el('gListe').innerHTML = '<div class="warn">Maç kaynağına şu anda ulaşılamıyor. Biraz sonra “Yenile” ile tekrar dene.</div>'; return; }
  gunCiz();
}

// Tahmin ekranında: bu eşleşmenin önümüzdeki 10 gündeki maçı ve oranları
async function macOrani(home, away, r) {
  const kutu = el('ekOran'); if (!kutu) return;
  const lig = takimIst(home).lig || takimIst(away).lig;
  if (!lig) return;
  kutu.innerHTML = '<div class="mut">Piyasa oranı aranıyor…</div>';
  const gunler = Array.from({ length: 11 }, (_, i) => yerelGun(new Date(Date.now() + i * 864e5)));
  const ligler = [...new Set([lig, 'champions-league'])];
  const sonuc = await Promise.allSettled(ligler.flatMap(l => gunler.map(g => gunMaclari(l, g))));
  if (el('ekOran') !== kutu) return;
  if (sonuc.every(s => s.status === 'rejected')) throw new Error('oran kaynağı');
  const m = sonuc.flatMap(s => s.value || []).find(x => x.h === home && x.a === away && x.durum === 'pre');
  if (!m || !m.ms) { kutu.innerHTML = `<div class="mut">Önümüzdeki 10 günde bu eşleşme için açılmış piyasa oranı bulunamadı.</div>`; return; }
  const p = [r.p1, r.pX, r.p2];
  const deger = m.ms.map((x, i) => x.son && x.son > 1 / p[i] ? 'MS ' + ISIM_MS[i] : null).filter(Boolean);
  kutu.innerHTML = `<div class="tile" style="margin-bottom:12px"><span>Piyasa oranı · ${m.t.toLocaleDateString('tr-TR')} ${saat(m.t)} (DraftKings; iddaa/Nesine oranı değildir)</span>
    ${oranSatiri(m)}
    <span>Modelin adil oranı 1 · X · 2: ${p.map(v => (1 / v).toFixed(2)).join(' · ')}${deger.length ? ` — piyasa adil orandan yüksek: <b style="display:inline;font-size:12px;color:var(--acc)">${deger.join(', ')}</b>` : ''}</span></div>`;
  kuponIsaretle();
}

// ---------- kupon ----------
const KKEY = 'futbol-kupon-v1';
let kupon = []; try { kupon = JSON.parse(localStorage.getItem(KKEY)) || []; } catch {}
const ayni = (a, b) => a.mac === b.mac && a.pazar === b.pazar && a.secim === b.secim && a.kaynak === b.kaynak;
function kuponCiz() {
  localStorage.setItem(KKEY, JSON.stringify(kupon));
  el('kAdet').textContent = kupon.length;
  const toplam = kupon.reduce((p, x) => p * x.oran, 1);
  el('kListe').innerHTML = kupon.length ? kupon.map((x, i) => `<div class="ksatir"><button data-sil="${i}" title="Çıkar">✕</button>
      <b>${esc(x.mac)}</b><span>${esc(x.pazar)} · <u>${esc(x.secim)}</u></span><span class="koran">${x.oran.toFixed(2)} <i>${x.kaynak === 'piyasa' ? 'piyasa' : 'model'}</i></span></div>`).join('')
    : '<div class="mut">Bir oran kutusuna tıkla, kupona eklensin.</div>';
  el('kToplam').innerHTML = kupon.length ? `Toplam oran <b>${toplam.toFixed(2)}</b>` : '';
  kuponIsaretle();
}
function kuponIsaretle() {
  document.querySelectorAll('.pv[data-oran]').forEach(k => k.classList.toggle('secili', kupon.some(x => ayni(x, k.dataset))));
}
function kuponaEkle(d) {
  const yeni = { mac: d.mac, pazar: d.pazar, secim: d.secim, oran: Number(d.oran), kaynak: d.kaynak };
  if (kupon.some(x => ayni(x, yeni))) kupon = kupon.filter(x => !ayni(x, yeni));
  else { kupon = kupon.filter(x => x.mac !== yeni.mac); kupon.push(yeni); toast('Kupona eklendi'); }
  kuponCiz();
}

// ---------- bağlantılar ----------
document.addEventListener('click', (e) => {
  const kutu = e.target.closest('.pv[data-oran]');
  if (kutu) return kuponaEkle(kutu.dataset);
  const sil = e.target.closest('[data-sil]');
  if (sil) { kupon.splice(+sil.dataset.sil, 1); return kuponCiz(); }
  const t = e.target.closest('[data-tahmin]');
  if (t) {
    const [h, a] = t.dataset.tahmin.split('|');
    el('pHome').value = h; el('pAway').value = a;
    document.querySelector('#tabs [data-t=tahmin]').click(); el('pGo').click(); window.scrollTo(0, 0);
  }
});
document.addEventListener('change', (e) => { if (e.target.id === 'hakemSec') hakemGoster(); });
el('kDugme').onclick = () => el('kupon').classList.toggle('acik');
el('kKapat').onclick = () => el('kupon').classList.remove('acik');
el('kTemizle').onclick = () => { kupon = []; kuponCiz(); };
el('gTarih').value = yerelGun();
el('gTarih').onchange = () => { el('gListe').innerHTML = ''; gunListe = []; gunYukle(); };
el('gSecim').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; secili = secili === b.dataset.s ? null : b.dataset.s; gunCiz(); };
el('gYenile').onclick = () => gunYukle(true);
el('hLig').innerHTML = Object.keys(IST.ligler).filter(l => hakemler(l).length).map(l => `<option value="${l}">${LIG_AD[l]}</option>`).join('');
el('hLig').onchange = hakemTablosu;
document.querySelector('#tabs [data-t=gunluk]').addEventListener('click', () => gunYukle());
document.querySelector('#tabs [data-t=hakem]').addEventListener('click', hakemTablosu);
// Günün maçları açıkken 5 dakikada bir yenile
setInterval(() => { if (el('gunluk').classList.contains('on') && !document.hidden) gunYukle(true); }, 300000);
kuponCiz();

window.ekTahmin = (home, away, r) => {
  el('ekIst').innerHTML = istBolumu(home, away); hakemGoster();
  macOrani(home, away, r).catch(() => { const k = el('ekOran'); if (k) k.innerHTML = '<div class="mut">Piyasa oranı alınamadı.</div>'; });
  kuponIsaretle();
};
})();
