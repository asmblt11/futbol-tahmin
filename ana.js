// Ana sayfa: kayan şerit, günün maçı sahnesi, en güçlü seçimler, kupon, günün maçları, NBA ve tutma karnesi.
// Veriyi tahmin.js ve nba.js'ten okur (index.html'deki rozet, esc ve ek.js'teki kupon kullanılır).
(function () {
  const T = window.TAHMIN, N = window.NBA, kok = document.getElementById('anaKok');
  if (!T) { kok.innerHTML = '<div class="warn">Tahmin verisi yüklenemedi. Sayfayı yenilemeyi dene.</div>'; return; }
  const LIG = window.mkLIG || {};
  const lig = (id) => LIG[id] || id;
  const yz = (p) => '%' + Math.round(p * 100);
  const saat = (t) => (t ? new Date(t).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Istanbul' }) : '');
  const trGun = (t) => new Date(t).toLocaleDateString('sv-SE', { timeZone: 'Europe/Istanbul' });
  const uzunGun = (g) => new Date(g + 'T12:00:00').toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', weekday: 'long' });
  const basladi = (m) => !!m.t && new Date(m.t) <= Date.now();

  // bugün başlamamış maç varsa bugün, yoksa ilk sıradaki gün
  const sirali = [...T.maclar].sort((a, b) => (a.t || a.gun).localeCompare(b.t || b.gun));
  const ilk = sirali.find((m) => (m.t ? !basladi(m) : m.gun >= trGun(Date.now()))) || sirali[sirali.length - 1];
  if (!ilk) { kok.innerHTML = '<div class="warn">Yaklaşan maç bulunamadı.</div>'; return; }
  const gun = ilk.gun;
  const maclar = sirali.filter((m) => m.gun === gun);
  const acik = maclar.filter((m) => !basladi(m));
  const ONCE = ['super-lig', 'premier-league', 'champions-league', 'la-liga', 'serie-a', 'bundesliga', 'fransa-1', 'eredivisie', 'portekiz-premier', 'ingiltere-championship'];
  const onem = (m) => { const i = ONCE.indexOf(m.lig); return i < 0 ? 99 : i; };
  const havuz = acik.length ? acik : maclar;
  const vitrinSira = [...havuz].sort((a, b) => onem(a) - onem(b) || (b.sec?.p || 0) - (a.sec?.p || 0));
  const one = [...havuz].filter((m) => m.fh).sort((a, b) => onem(a) - onem(b) || Math.max(b.p1, b.p2) - Math.max(a.p1, a.p2))[0] || vitrinSira[0];
  const kupon = T.kuponlar[gun] || [];

  // ---------- bölümler ----------
  // büyük harfe çevrilen yabancı adlar Türkçe "İ" almasın
  const ad = (x) => `<span lang="${/[ışğİŞĞ]/.test(x) ? 'tr' : 'en'}">${esc(x)}</span>`;
  const kisa = (x) => x.replace(/^(AFC|AS|AC|CF|FC) /, '').replace(/ (FC|CF|AFC)$/, '').replace(/ & Hove Albion$/, '');
  const yuzde = (p) => (p * 100).toFixed(1);

  const seritHtml = () => {
    const ic = havuz.slice(0, 14).map((m) => `<span lang="en">${esc(kisa(m.h))} – ${esc(kisa(m.a))} ${saat(m.t)}</span><i>✦</i>`).join('');
    return `<div class="serit" aria-hidden="true"><div>${ic}${ic}</div></div>`;
  };

  const vitrin = () => {
    const h = window.HAKEM?.[one.id] || one.hakem;
    return `<article class="sahne" data-git="${esc(one.id)}"><div class="saha"></div>
    <div class="ust"><span><em>⭐ Günün maçı</em> · <span lang="en">${lig(one.lig)}</span></span><span>${uzunGun(gun)} · ${saat(one.t)}</span>${h ? `<span>Hakem <span lang="en">${esc(h)}</span></span>` : ''}</div>
    <div class="kz">Kazanma olasılığı</div>
    <div class="takim">${ad(kisa(one.h))}<small>${yz(one.p1)}</small></div>
    <div class="takim d">${ad(kisa(one.a))}<small>${yz(one.p2)}</small></div>
    <div class="cubuk"><i style="width:${yuzde(one.p1)}%"></i><i style="width:${yuzde(one.pX)}%"></i><i style="width:${yuzde(one.p2)}%"></i></div>
    <div class="olcu"><div><b>${one.skorlar[0][0].replace('-', '–')}</b><span>En olası skor</span></div><div><b>${yz(one.pX)}</b><span>Beraberlik</span></div><div><b>${yz(one.o25)}</b><span>2,5 üst</span></div><div><b>${yz(one.kg)}</b><span>Karşılıklı gol</span></div><div><b>${one.korner ? one.korner.top.toFixed(1).replace('.', ',') : '–'}</b><span>Korner</span></div></div></article>`;
  };

  const enKutusu = () => `<div class="blok"><div class="bb"><h2>En güçlü <em>seçimler</em></h2><span>${acik.length ? 'başlamamış maçlar' : 'günün maçları'}</span></div>
    ${havuz.filter((m) => m.sec).sort((a, b) => b.sec.p - a.sec.p).slice(0, 6).map((m) => `<button type="button" class="sat acilir" data-git="${esc(m.id)}"><span><span class="s">${saat(m.t)}</span><span class="lg" lang="en">${lig(m.lig)}</span></span>
      <span class="ad">${ad(kisa(m.h))}<br>${ad(kisa(m.a))}</span><span class="secim">⭐ ${m.sec.ad}<em>lig ortalaması ${yz(m.sec.taban)}</em></span><span class="yz">${yz(m.sec.p)}</span></button>`).join('')}</div>`;

  // sonuçlanan seçimler: tuttu / tutmadı
  const isaret = (x) => (x.tuttu == null ? '' : x.tuttu ? ' <i class="ok">✓ tuttu</i>' : ' <i class="yok">✗ tutmadı</i>');
  const genel = (k) => (k.some((x) => x.tuttu === false) ? isaret({ tuttu: false }) : k.length && k.every((x) => x.tuttu) ? isaret({ tuttu: true }) : '');
  function kuponKutusu() {
    const ic = kupon.map((x) => `<div class="bacak"><div><strong>${esc(x.h)} – ${esc(x.a)}</strong><br>${saat(x.t)} · ${x.sec.ad}${isaret(x)}</div><b>${yz(x.sec.p)}</b></div>`).join('');
    const eklenir = kupon.some((x) => !basladi(x));
    return `<div class="blok"><div class="akupon acilir"><h2>Günün<br>kuponu</h2><div>${genel(kupon)}${kupon.length ? ic + `<div class="alt">${eklenir ? '<button type="button" class="b" id="anaKupon">Kuponuma ekle</button>' : ''}</div>` : '<p>Bu gün için kupona girecek kadar güçlü 3 seçim yok.</p>'}</div></div></div>`;
  }

  const surKupon = T.surpriz?.kuponlar?.[gun] || [];
  function surprizKutusu() {
    if (!surKupon.length) return '';
    const eklenir = surKupon.some((x) => !basladi(x));
    return `<div class="blok"><div class="akupon surpriz acilir"><h2>Sürpriz<br>kupon</h2><div>${genel(surKupon)}${surKupon.map((x) => `<div class="bacak"><div><strong>${esc(x.h)} – ${esc(x.a)}</strong><br><span>${saat(x.t)} · İY/MS ${x.sur.k}</span>${isaret(x)}</div><b>${yz(x.sur.p)}</b></div>`).join('')}
      <div class="alt">${eklenir ? '<button type="button" class="b" id="anaSur">Kuponuma ekle</button>' : ''}</div></div></div></div>`;
  }

  function karneKutusu() {
    const c = T.karne.canli.toplam, s = T.karne.sinama;
    const ana = c.n ? c : s.toplam, y = ana.n ? Math.round((ana.tutan / ana.n) * 100) : 0;
    return `<div class="blok akarne acilir"><b class="dev">%${y}</b><p><strong>Tutma karnesi</strong> · ${c.n ? 'canlı' : 'geçmiş sınama'}: ${ana.tutan} / ${ana.n} seçim tuttu</p>
      <div class="dortlu">${Object.entries(s.gruplar).map(([ad2, x]) => `<div><b>%${x.n ? Math.round((x.tutan / x.n) * 100) : 0}</b><span>${ad2}</span></div>`).join('')}</div>
      <p class="not">Kutular: son ${s.gun} günlük geçmiş sınama (sonradan hesaplandı)</p></div>`;
  }

  // ---------- günün maçları (lig grubu + arama) ----------
  const GRUP = [['Türkiye', /^(super-lig|tff)/], ['İngiltere', /^(premier-league|ingiltere)/], ['İspanya', /^(la-liga|ispanya)/], ['İtalya', /^(serie-a|italya)/], ['Almanya', /^(bundesliga|almanya)/]];
  const gruplar = GRUP.filter(([, r]) => maclar.some((m) => r.test(m.lig)));
  let grup = '', ara = '';
  const kucuk = (s) => s.toLocaleLowerCase('tr-TR');
  const tsat = (ad, p) => `<div class="tsat">${rozet(ad)}<span class="ad">${esc(ad)}</span><em>${yz(p)}</em></div>`;
  function listeCiz() {
    const r = GRUP.find(([ad]) => ad === grup)?.[1];
    const q = kucuk(ara.trim());
    // arama yapılırken tüm yaklaşan günlere bakılır, yoksa yalnız seçili güne
    const kaynak = q ? sirali.filter((m) => !basladi(m) && m.gun >= gun && kucuk(`${m.h} ${m.a} ${lig(m.lig)}`).includes(q))
      : [...maclar].filter((m) => !r || r.test(m.lig)).sort((a, b) => basladi(a) - basladi(b) || onem(a) - onem(b) || (a.t || '').localeCompare(b.t || ''));
    document.getElementById('anaBaslik').textContent = q ? `Arama sonuçları (${kaynak.length})` : 'Günün maçları';
    document.getElementById('anaListe').innerHTML = kaynak.slice(0, 12).map((m) => `<button type="button" class="mkart" data-git="${esc(m.id)}"><div class="u"><span>${lig(m.lig)}</span><span>${q && m.gun !== gun ? m.gun.slice(8) + '.' + m.gun.slice(5, 7) + ' ' : ''}${saat(m.t)}${basladi(m) ? ' · başladı' : ''}</span></div>${tsat(m.h, m.p1)}${tsat(m.a, m.p2)}${m.sec ? `<div class="sec"><span>${m.sec.ad}</span><b>${yz(m.sec.p)}</b></div>` : ''}</button>`).join('')
      || '<p class="mut">Eşleşen maç yok.</p>';
  }

  // ---------- NBA ----------
  const phi = (z) => { const t = 1 / (1 + 0.2316419 * Math.abs(z)); const k = 0.3989423 * Math.exp(-z * z / 2) * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return z > 0 ? 1 - k : k; };
  function nbaKutusu() {
    const gelecek = N ? N.maclar.filter((m) => new Date(m.t) > Date.now()) : [];
    if (!gelecek.length) return '';
    const sd = N.sd.fark;
    return `<div class="blok"><div class="bb"><h2>NBA <em>gecesi</em></h2></div><div class="nbas">${gelecek.slice(0, 6).map((m) => {
      const u = 1 - phi((0.5 - m.fark) / sd), a = phi((-0.5 - m.fark) / sd), p = u / (u + a);
      return `<button type="button" class="nbk" data-sekme="nba"><small>${saat(m.t)} · beklenen ${m.toplam.toFixed(0)} sayı</small><div class="${p >= 0.5 ? 'g' : ''}"><span>${esc(m.h)}</span><b>${yz(p)}</b></div><div class="${p < 0.5 ? 'g' : ''}"><span>${esc(m.a)}</span><b>${yz(1 - p)}</b></div></button>`;
    }).join('')}</div></div>`;
  }

  const sayac = document.getElementById('sayac');
  kok.innerHTML = `${seritHtml()}<div class="bas"><div><h1>${gun === trGun(Date.now()) ? 'Bugünün tahminleri' : 'Günün tahminleri'}</h1><p>${uzunGun(gun)} · ${maclar.length} maç · ${new Set(maclar.map((m) => m.lig)).size} lig</p></div>
      <input class="ara" id="anaAra" type="search" placeholder="🔍 Takım ya da lig ara" aria-label="Takım ya da lig ara"></div>
    ${vitrin()}${enKutusu()}${kuponKutusu()}${surprizKutusu()}
    <div class="blok" id="anaMaclar"><div class="bb"><h2 id="anaBaslik">Günün maçları</h2></div>
      <div class="cipler"><button type="button" class="on" data-grup="">Tümü</button>${gruplar.map(([ad2]) => `<button type="button" data-grup="${ad2}">${ad2}</button>`).join('')}</div>
      <div class="mgrid" id="anaListe"></div><button type="button" class="b sec tumbtn" data-sekme="gunluk">Tüm maçları ve ayrıntıları gör →</button></div>
    ${nbaKutusu()}${karneKutusu()}`;
  kok.appendChild(sayac);
  window.belirt?.(kok);
  listeCiz();

  const sekmeAc = (id) => document.querySelector(`#tabs [data-t=${id}]`).click();
  kok.addEventListener('input', (e) => { if (e.target.id === 'anaAra') { ara = e.target.value; listeCiz(); } });
  kok.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.id === 'anaAra') document.getElementById('anaMaclar').scrollIntoView({ behavior: 'smooth' }); });
  kok.addEventListener('search', (e) => { if (e.target.value) document.getElementById('anaMaclar').scrollIntoView({ behavior: 'smooth' }); }, true);
  kok.addEventListener('click', (e) => {
    if (e.target.closest('#anaSur')) {
      window.ekKuponEkle?.(surKupon.filter((x) => !basladi(x)).map((x) => ({ mac: `${x.h} – ${x.a}`, pazar: 'İY/MS', secim: x.sur.k, p: x.sur.p })));
      return;
    }
    if (e.target.closest('#anaKupon')) {
      window.ekKuponEkle?.(kupon.filter((x) => !basladi(x)).map((x) => ({ mac: `${x.h} – ${x.a}`, pazar: x.sec.grup, secim: x.sec.ad, p: x.sec.p })));
      return;
    }
    const g = e.target.closest('[data-grup]');
    if (g) { grup = g.dataset.grup; g.parentNode.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b === g)); listeCiz(); return; }
    const s = e.target.closest('[data-sekme]');
    if (s) return sekmeAc(s.dataset.sekme);
    const m = e.target.closest('[data-git]');
    if (m) { sekmeAc('gunluk'); window.mkGit?.(m.dataset.git); }
  });
})();
