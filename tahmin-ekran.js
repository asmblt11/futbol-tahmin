// Tahmin sekmesi: lig ve gün seçilir, o ligin maçları listelenir; bir maça basınca ayrıntılı analiz açılır.
// Sayılar maç kartlarıyla aynıdır (tahmin.js); ayrıntı için index.html'deki ayrintiGoster kullanılır.
(function () {
  const T = window.TAHMIN, liste = document.getElementById('pOut'), detay = document.getElementById('pDetay');
  const secim = document.getElementById('tLig'), gunKutu = document.getElementById('tGunler'), ust = document.getElementById('tUst');
  if (!T) { liste.innerHTML = '<div class="warn">Tahmin verisi yüklenemedi. Sayfayı yenilemeyi dene.</div>'; return; }
  const LIG = window.mkLIG || {};
  const yz = (p) => '%' + Math.round(p * 100);
  const s1 = (x) => (x == null ? '–' : x.toFixed(1).replace('.', ','));
  const trGun = (t) => new Date(t).toLocaleDateString('sv-SE', { timeZone: 'Europe/Istanbul' });
  const saat = (t) => (t ? new Date(t).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Istanbul' }) : '');
  const gunAdi = (g) => new Date(g + 'T12:00:00').toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', weekday: 'short' });
  const bugun = trGun(Date.now());
  const basladi = (m) => !!m.sonuc || (!!m.t && new Date(m.t) <= Date.now());

  // bugünden itibaren bütün maçlar (bugün bitenler dahil), aynı maç bir kez
  const bitenId = new Set((T.biten || []).map((m) => String(m.id)));
  const maclar = [...(T.biten || []), ...T.maclar.filter((m) => !bitenId.has(String(m.id)))]
    .filter((m) => m.gun >= bugun).sort((a, b) => (a.t || a.gun).localeCompare(b.t || b.gun));
  const ligler = [...new Set(maclar.map((m) => m.lig))].sort((a, b) => (LIG[a] || a).localeCompare(LIG[b] || b, 'tr'));
  if (!ligler.length) { liste.innerHTML = '<div class="warn">Yaklaşan maç bulunamadı.</div>'; return; }

  const ONCE = ['super-lig', 'premier-league', 'champions-league', 'la-liga', 'serie-a', 'bundesliga', 'fransa-1', 'eredivisie', 'portekiz-premier', 'ingiltere-championship'];
  const bugunku = new Set(maclar.filter((m) => m.gun === bugun).map((m) => m.lig));
  let kayitli = null;
  try { kayitli = localStorage.getItem('skorx-lig'); } catch { /* depo kapalı olabilir */ }
  let lig = ligler.includes(kayitli) ? kayitli : ONCE.find((l) => bugunku.has(l)) || [...bugunku][0] || ONCE.find((l) => ligler.includes(l)) || ligler[0];
  let gun = null;

  secim.innerHTML = ligler.map((l) => {
    const n = maclar.filter((m) => m.lig === l && m.gun === bugun).length;
    return `<option value="${l}">${esc(LIG[l] || l)}${n ? ` · bugün ${n} maç` : ''}</option>`;
  }).join('');

  const kutu = (b, ad) => `<div><b>${b}</b><span>${ad}</span></div>`;
  const takim = (ad, p, gol) => `<div class="tsat">${rozet(ad)}<span class="ad">${esc(ad)}</span>${gol != null ? `<strong>${gol}</strong>` : ''}<em>${yz(p)}</em></div>`;
  function kart(m) {
    const r = m.sonuc, h = window.hakemBilgisi?.(m);
    return `<article class="kutu tm">
      <div class="u"><span>${saat(m.t)}</span><span>${r ? 'bitti' : basladi(m) ? 'başladı' : ''}</span></div>
      ${takim(m.h, m.p1, r?.h)}${takim(m.a, m.p2, r?.a)}
      <div class="tm-x">Beraberlik ${yz(m.pX)}</div>
      <div class="tm-pano">${kutu(m.skorlar[0][0], 'en olası skor')}${kutu(yz(m.o25), '2,5 üst')}${kutu(yz(m.kg), 'KG var')}${kutu(s1(m.korner?.top), 'korner')}${kutu(s1(m.kart?.top), 'kart')}${kutu(s1(m.sut?.top), 'şut')}</div>
      ${m.sec ? `<div class="sec"><span>⭐ ${m.sec.ad}${m.tuttu === true ? ' ✓' : m.tuttu === false ? ' ✗' : ''}</span><b>${yz(m.sec.p)}</b></div>` : ''}
      ${m.sur ? `<div class="sec surp"><span>⚡ Sürpriz İY/MS ${m.sur.k}</span><b>${yz(m.sur.p)}</b></div>` : ''}
      ${h ? `<div class="hakem-satir">${h}</div>` : ''}
      <button type="button" class="b sec tm-ac" data-ac="${esc(m.id)}">Ayrıntılı analiz →</button>
    </article>`;
  }

  function ciz() {
    const ligMac = maclar.filter((m) => m.lig === lig), gunler = [...new Set(ligMac.map((m) => m.gun))].slice(0, 7);
    if (!gunler.includes(gun)) gun = gunler[0];
    secim.value = lig;
    gunKutu.innerHTML = gunler.map((g) => `<button type="button" data-g="${g}" class="${g === gun ? 'on' : ''}">${g === bugun ? 'Bugün' : gunAdi(g)}</button>`).join('');
    const sec = ligMac.filter((m) => m.gun === gun);
    liste.innerHTML = (gunler[0] !== bugun ? '<p class="mut">Bu ligde bugün maç yok; ilk maç günü gösteriliyor.</p>' : '')
      + `<div class="mgrid tm-grid">${sec.map(kart).join('')}</div>`;
    kapat();
  }
  function kapat() { detay.innerHTML = ''; liste.hidden = false; ust.hidden = false; }
  function ac(id) {
    const m = maclar.find((x) => String(x.id) === id); if (!m) return;
    // sonuç verisindeki takım adları ESPN adlarından farklı olabilir
    const ad = (x) => window.ISTATISTIK?.ligler?.[m.lig]?.takim?.[x] || x;
    liste.hidden = true; ust.hidden = true;
    detay.innerHTML = '<button type="button" class="b sec tm-geri">← Maç listesine dön</button><div id="pAna"></div>';
    window.ayrintiGoster(ad(m.h), ad(m.a), { lh: m.lh, la: m.la, pay: m.pay, iy: m.iy, iyms: m.iyms, hakem: m.hakem || window.HAKEM?.[m.id] });
    window.scrollTo(0, 0);
  }

  secim.addEventListener('change', () => { lig = secim.value; gun = null; try { localStorage.setItem('skorx-lig', lig); } catch { /* önemli değil */ } ciz(); });
  gunKutu.addEventListener('click', (e) => { const b = e.target.closest('[data-g]'); if (b) { gun = b.dataset.g; ciz(); } });
  liste.addEventListener('click', (e) => { const b = e.target.closest('[data-ac]'); if (b) ac(b.dataset.ac); });
  detay.addEventListener('click', (e) => { if (e.target.closest('.tm-geri')) { kapat(); window.scrollTo(0, 0); } });
  ciz();
})();
