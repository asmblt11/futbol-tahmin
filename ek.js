// Ek bölümler: hakem / kart / korner, kupon. (Günün Maçları: kartlar.js)
// index.html'deki ana betiğin (teamNames, esc, pct, toast) ardından yüklenir.
(function () {
const IST = window.ISTATISTIK || { ligler: {}, atama: [] };
const LIG_AD = { 'super-lig':'Süper Lig', 'premier-league':'Premier League', 'la-liga':'La Liga', 'serie-a':'Serie A', 'bundesliga':'Bundesliga',
  'eredivisie':'Eredivisie', 'champions-league':'Şampiyonlar Ligi', 'portekiz-premier':'Portekiz', 'ingiltere-championship':'Championship',
  'tff-1-lig':'TFF 1. Lig', 'ingiltere-league-one':'League One', 'ispanya-segunda':'La Liga 2', 'belcika-pro-lig':'Belçika Pro Lig',
  'ingiltere-national':'National League', 'ingiltere-national-north':'National League North', 'ingiltere-national-south':'National League South', 'ingiltere-isthmian':'Isthmian Premier',
  'italya-serie-b':'Serie B', 'italya-serie-c-a':'Serie C Grup A', 'italya-serie-c-b':'Serie C Grup B', 'italya-serie-c-c':'Serie C Grup C' };
for (const l of window.EK_LIGLER || []) LIG_AD[l.id] = l.ad;
const el = id => document.getElementById(id);
const ort = (a) => a.length ? a.reduce((p, c) => p + c, 0) / a.length : null;
const f1 = x => x == null ? '–' : x.toFixed(1);
const f2 = x => x == null ? '–' : x.toFixed(2);

// ---------- istatistik ----------
// maç dizisi: [tarih, ev, dep, korner ev, korner dep, sarı ev, sarı dep, kırmızı ev, kırmızı dep, hakem, şut ev, şut dep, isabetli ev, isabetli dep]
function takimIst(t) {
  const rows = [];
  for (const [lig, L] of Object.entries(IST.ligler)) for (const m of L.maclar) {
    if (m[1] === t) rows.push({ lig, ev: true, k: m[3], kr: m[4], s: m[5], r: m[7], su: m[10], sur: m[11], is: m[12], isr: m[13] });
    else if (m[2] === t) rows.push({ lig, ev: false, k: m[4], kr: m[3], s: m[6], r: m[8], su: m[11], sur: m[10], is: m[13], isr: m[12] });
  }
  const var_ = (rs, k) => ort(rs.map(x => x[k]).filter(x => x != null));
  const oz = rs => ({ n: rs.length, su: var_(rs, 'su'), sur: var_(rs, 'sur'), is: var_(rs, 'is'), isr: var_(rs, 'isr'), k: ort(rs.map(x => x.k)), kr: ort(rs.map(x => x.kr)), s: ort(rs.map(x => x.s)), r: ort(rs.map(x => x.r)) });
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
// şut beklentisi: takımın attığı ile rakibin yediğinin ortalaması (korner ile aynı yöntem)
function sutBolumu(home, away, H, A) {
  if (H.tum.su == null && A.tum.su == null) return '';
  const bek = (kendi, rakip) => kendi != null && rakip != null ? (kendi + rakip) / 2 : kendi ?? rakip;
  const sh = bek(H.ev.su ?? H.tum.su, A.dep.sur ?? A.tum.sur), sa = bek(A.dep.su ?? A.tum.su, H.ev.sur ?? H.tum.sur);
  const ih = bek(H.ev.is ?? H.tum.is, A.dep.isr ?? A.tum.isr), ia = bek(A.dep.is ?? A.tum.is, H.ev.isr ?? H.tum.isr);
  const satir = (t, X) => `<tr><td><b>${esc(t)}</b></td><td>${f1(X.tum.su)} <span class="mut">/ ${f1(X.tum.sur)}</span></td><td>${f1(X.tum.is)} <span class="mut">/ ${f1(X.tum.isr)}</span></td><td>${X.tum.su ? pct(X.tum.is / X.tum.su) : '–'}</td></tr>`;
  return `<div class="kaydir"><table><thead><tr><th>Takım</th><th>Şut atan / yediren</th><th>İsabetli atan / yediren</th><th>İsabet %</th></tr></thead><tbody>${satir(home, H)}${satir(away, A)}</tbody></table></div>
    <div class="mut" style="margin:4px 0 8px">Maç başına ortalama (bu sezon).</div>
    ${sh != null && sa != null && ih != null && ia != null ? `<div class="grid2">
      <div class="tile"><b>${f1(sh)} – ${f1(sa)}</b><span>Beklenen şut (ev – dep)</span></div>
      <div class="tile"><b>${f1(ih)} – ${f1(ia)}</b><span>Beklenen isabetli şut (ev – dep)</span></div>
      <div class="tile"><b>${f1(sh + sa)} / ${f1(ih + ia)}</b><span>Maçta toplam şut / isabetli</span></div>
    </div>` : ''}`;
}
function kornerBek(H, A) {
  const bek = (kendi, rakip) => kendi != null && rakip != null ? (kendi + rakip) / 2 : kendi ?? rakip;
  const kh = bek(H.ev.k ?? H.tum.k, A.dep.kr ?? A.tum.kr), ka = bek(A.dep.k ?? A.tum.k, H.ev.kr ?? H.tum.kr);
  return { kh, ka, top: kh != null && ka != null ? kh + ka : null };
}

function istBolumu(home, away, hakem) {
  const H = takimIst(home), A = takimIst(away);
  if (!H.tum.n && !A.tum.n) return `<h2 style="margin-top:20px">Şut, korner, kart ve hakem</h2><div class="mut">Bu takımlar için şut / korner / kart verisi yok (bu ligde kaynak yok).</div>`;
  const satir = (t, X) => `<tr><td><b>${esc(t)}</b></td><td>${X.tum.n}</td><td>${f1(X.tum.k)} <span class="mut">/ ${f1(X.tum.kr)}</span></td><td>${f1(X.ev.k)}</td><td>${f1(X.dep.k)}</td><td>${f2(X.tum.s)}</td><td>${f2(X.tum.r)}</td></tr>`;
  const { kh, ka, top } = kornerBek(H, A);
  const lig = H.lig || A.lig, liste = hakemler(lig);
  const atanan = hakem || IST.atama.find(a => a.h === home && a.a === away)?.ref;
  const hakemKismi = !liste.length
    ? `<div class="mut">${esc(LIG_AD[lig] || '')} için hakem adı veren ücretsiz kaynak yok.</div>`
    : `${atanan && !liste.some(h => h.ad === atanan) ? `<div class="mut">Atanan hakem: <b>${esc(atanan)}</b> (bu sezon kart kaydı yok)</div>` : ''}<div class="row" style="margin-bottom:8px"><label>Maçın hakemi${atanan ? ' (atanan)' : ' (açıklanınca seç)'}
        <select id="hakemSec" data-lig="${lig}"><option value="">Hakem seç…</option>${liste.map(h => `<option${h.ad === atanan ? ' selected' : ''}>${esc(h.ad)}</option>`).join('')}</select></label></div>
       <div id="hakemBilgi"></div>`;
  return `<h2 style="margin-top:20px">Şut, korner, kart ve hakem</h2>
    ${sutBolumu(home, away, H, A)}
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

// ---------- kupon ----------
const KKEY = 'futbol-kupon-v1';
let kupon = []; try { kupon = JSON.parse(localStorage.getItem(KKEY)) || []; } catch {}
const ayni = (a, b) => a.mac === b.mac && a.pazar === b.pazar && a.secim === b.secim;
function kuponCiz() {
  localStorage.setItem(KKEY, JSON.stringify(kupon));
  el('kDugme').dataset.n = kupon.length;
  el('kAdet').textContent = kupon.length;
  const olasiliklar = kupon.map(x => x.p).filter(Boolean);
  el('kListe').innerHTML = kupon.length ? kupon.map((x, i) => `<div class="ksatir"><button data-sil="${i}" title="Çıkar">✕</button>
      <b>${esc(x.mac)}</b><span>${esc(x.pazar)} · <u>${esc(x.secim)}</u></span>${x.p ? `<span class="koran">${pct(x.p)}</span>` : ''}</div>`).join('')
    : '<div class="mut">Tahmin ekranında bir yüzde kutusuna tıkla, kupona eklensin.</div>';
  el('kToplam').innerHTML = olasiliklar.length && olasiliklar.length === kupon.length ? `Hepsinin birden tutma olasılığı <b>${pct(olasiliklar.reduce((p, x) => p * x, 1))}</b>` : '';
  kuponIsaretle();
}
function kuponIsaretle() {
  document.querySelectorAll('.pv[data-p]').forEach(k => k.classList.toggle('secili', kupon.some(x => ayni(x, k.dataset))));
}
function kuponaEkle(d) {
  const yeni = { mac: d.mac, pazar: d.pazar, secim: d.secim, p: Number(d.p) };
  if (kupon.some(x => ayni(x, yeni))) kupon = kupon.filter(x => !ayni(x, yeni));
  else { kupon = kupon.filter(x => x.mac !== yeni.mac); kupon.push(yeni); toast('Kupona eklendi'); }
  kuponCiz();
}

// ---------- bağlantılar ----------
document.addEventListener('click', (e) => {
  const kutu = e.target.closest('.pv[data-p]');
  if (kutu) return kuponaEkle(kutu.dataset);
  const sil = e.target.closest('[data-sil]');
  if (sil) { kupon.splice(+sil.dataset.sil, 1); return kuponCiz(); }
});
document.addEventListener('change', (e) => { if (e.target.id === 'hakemSec') hakemGoster(); });
el('kDugme').onclick = () => el('kupon').classList.toggle('acik');
el('kKapat').onclick = () => el('kupon').classList.remove('acik');
el('kTemizle').onclick = () => { kupon = []; kuponCiz(); };
el('hLig').innerHTML = Object.keys(IST.ligler).filter(l => hakemler(l).length).map(l => `<option value="${l}">${LIG_AD[l]}</option>`).join('');
el('hLig').onchange = hakemTablosu;
document.querySelector('#tabs [data-t=hakem]').addEventListener('click', hakemTablosu);
kuponCiz();

window.hakemBilgisi = (m) => {
  const ad = m.hakem || window.HAKEM?.[m.id];
  if (!ad) return '';
  const h = hakemler(m.lig).find(x => x.ad === ad);
  return `Hakem: <b>${esc(ad)}</b>${h && h.n >= 5 ? ` · ${h.n} maçta ortalama ${f1(h.s).replace('.', ',')} sarı` : ''}`;
};

// kartlar.js için: kuponu toplu ekle, seçili kutuları işaretle
window.ekIsaretle = kuponIsaretle;
window.ekKuponEkle = (liste) => {
  if (!liste.length) return toast('Kupondaki maçlar başladı');
  for (const x of liste) { kupon = kupon.filter(y => y.mac !== x.mac); kupon.push(x); }
  kuponCiz(); el('kupon').classList.add('acik');
};

window.ekTahmin = (home, away, hakem) => {
  el('ekIst').innerHTML = istBolumu(home, away, hakem); hakemGoster();
  kuponIsaretle();
};
})();
