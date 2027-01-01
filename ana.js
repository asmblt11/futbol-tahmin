// Ana sayfa: günün maçı, kupon, karne, en yüksek olasılıklar, günün maçları ve NBA özeti.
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
  const vitrinSira = [...havuz].sort((a, b) => onem(a) - onem(b) || b.sec.p - a.sec.p);
  const one = [...havuz].filter((m) => m.fh).sort((a, b) => onem(a) - onem(b) || Math.max(b.p1, b.p2) - Math.max(a.p1, a.p2))[0] || vitrinSira[0];
  const kupon = T.kuponlar[gun] || [];

  // ---------- kutular ----------
  const daire = (ad, p, renk) => `<div><div class="daire" style="--v:${(p * 100).toFixed(0)};--r:${renk}"><b>${yz(p)}</b></div><span>${ad}</span></div>`;
  const vitrin = () => `<article class="kutu vitrin genisV" data-git="${esc(one.id)}">
    <span class="etiket">⭐ Günün maçı</span> <small class="mut">${lig(one.lig)} · ${saat(one.t)}</small>
    <div class="karsi"><div>${rozet(one.h)}<b>${esc(one.h)}</b></div><div class="skor"><small>EN OLASI SKOR</small>${one.skorlar[0][0].replace('-', ' - ')}</div><div>${rozet(one.a)}<b>${esc(one.a)}</b></div></div>
    <div class="olcer">${daire('Ev', one.p1, 'var(--acc)')}${daire('Beraberlik', one.pX, '#aab4c5')}${daire('Deplasman', one.p2, 'var(--acc3)')}${daire('2,5 üst', one.o25, 'var(--acc2)')}${daire('KG var', one.kg, '#ff7ac8')}</div></article>`;

  function kuponKutusu() {
    const ic = kupon.map((x) => `<div class="bacak"><div class="y">${yz(x.sec.p)}</div><div><b>${esc(x.h)} – ${esc(x.a)}</b><small>${saat(x.t)} · <strong>${x.sec.ad}</strong></small></div></div>`).join('');
    const p = kupon.reduce((a, x) => a * x.sec.p, 1), eklenir = kupon.some((x) => !basladi(x));
    return `<div class="kutu bkupon"><h3>🎟️ Günün Kuponu <small>${kupon.length ? kupon.length + ' maç' : ''}</small></h3>
      ${kupon.length ? ic + `<div class="alt"><p>Üçünün birden tutma olasılığı <b>${yz(p)}</b></p>${eklenir ? '<button type="button" class="b" id="anaKupon">Kuponuma ekle</button>' : ''}</div>` : '<p class="mut">Bu gün için kupona girecek kadar güçlü 3 seçim yok.</p>'}</div>`;
  }

  function karneKutusu() {
    const c = T.karne.canli.toplam, s = T.karne.sinama;
    const ana = c.n ? c : s.toplam, y = ana.n ? Math.round((ana.tutan / ana.n) * 100) : 0;
    return `<div class="kutu bkarne"><h3>📈 Tutma karnesi <small>${c.n ? 'canlı' : 'geçmiş sınama'}</small></h3>
      <div class="gosterge" style="--v:${y}"><b>%${y}</b></div><p>${ana.tutan} / ${ana.n} seçim tuttu</p>
      <div class="dortlu">${Object.entries(s.gruplar).map(([ad, x]) => `<div><b>%${x.n ? Math.round((x.tutan / x.n) * 100) : 0}</b><span>${ad}</span></div>`).join('')}</div>
      <p class="not">Kutular: son ${s.gun} günlük geçmiş sınama (sonradan hesaplandı)</p></div>`;
  }

  const enKutusu = () => `<div class="kutu enk"><h3>🔥 En yüksek olasılıklar <small>${acik.length ? 'başlamamış maçlar' : 'günün maçları'}</small></h3>
    ${[...havuz].sort((a, b) => b.sec.p - a.sec.p).slice(0, 6).map((m) => `<button type="button" class="sira" data-git="${esc(m.id)}"><span><b>${esc(m.h)} – ${esc(m.a)}</b><small>${saat(m.t)} · ${m.sec.ad}</small></span><span class="cub"><i style="width:${(m.sec.p * 100).toFixed(0)}%"></i></span><strong>${yz(m.sec.p)}</strong></button>`).join('')}</div>`;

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
    document.getElementById('anaListe').innerHTML = kaynak.slice(0, 12).map((m) => `<button type="button" class="mkart" data-git="${esc(m.id)}"><div class="u"><span>${lig(m.lig)}</span><span>${q && m.gun !== gun ? m.gun.slice(8) + '.' + m.gun.slice(5, 7) + ' ' : ''}${saat(m.t)}${basladi(m) ? ' · başladı' : ''}</span></div>${tsat(m.h, m.p1)}${tsat(m.a, m.p2)}<div class="sec"><span>${m.sec.ad}</span><b>${yz(m.sec.p)}</b></div></button>`).join('')
      || '<p class="mut">Eşleşen maç yok.</p>';
  }

  // ---------- NBA ----------
  const phi = (z) => { const t = 1 / (1 + 0.2316419 * Math.abs(z)); const k = 0.3989423 * Math.exp(-z * z / 2) * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return z > 0 ? 1 - k : k; };
  function nbaKutusu() {
    const gelecek = N ? N.maclar.filter((m) => new Date(m.t) > Date.now()) : [];
    if (!gelecek.length) return '';
    const sd = N.sd.fark;
    return `<div class="genis"><h3>🏀 NBA</h3><div class="nbas">${gelecek.slice(0, 6).map((m) => {
      const u = 1 - phi((0.5 - m.fark) / sd), a = phi((-0.5 - m.fark) / sd), p = u / (u + a);
      return `<button type="button" class="nbk" data-sekme="nba"><small>${saat(m.t)} · beklenen ${m.toplam.toFixed(0)} sayı</small><div class="${p >= 0.5 ? 'g' : ''}"><span>${esc(m.h)}</span><b>${yz(p)}</b></div><div class="${p < 0.5 ? 'g' : ''}"><span>${esc(m.a)}</span><b>${yz(1 - p)}</b></div></button>`;
    }).join('')}</div></div>`;
  }

  const sayac = document.getElementById('sayac');
  kok.innerHTML = `<div class="bas"><div><h1>${gun === trGun(Date.now()) ? 'Bugünün tahminleri' : 'Günün tahminleri'}</h1><p>${uzunGun(gun)} · ${maclar.length} maç · ${new Set(maclar.map((m) => m.lig)).size} lig</p></div>
      <input class="ara" id="anaAra" type="search" placeholder="🔍 Takım ya da lig ara" aria-label="Takım ya da lig ara"></div>
    <div class="bento">${vitrin()}${kuponKutusu()}${karneKutusu()}${enKutusu()}
      <div class="genis"><h3 id="anaBaslik">Günün maçları</h3>
        <div class="cipler"><button type="button" class="on" data-grup="">Tümü</button>${gruplar.map(([ad]) => `<button type="button" data-grup="${ad}">${ad}</button>`).join('')}</div>
        <div class="mgrid" id="anaListe"></div><button type="button" class="b sec tumbtn" data-sekme="gunluk">Tüm maçları ve ayrıntıları gör →</button></div>
      ${nbaKutusu()}</div>`;
  kok.appendChild(sayac);
  listeCiz();

  const sekmeAc = (id) => document.querySelector(`#tabs [data-t=${id}]`).click();
  kok.addEventListener('input', (e) => { if (e.target.id === 'anaAra') { ara = e.target.value; listeCiz(); } });
  kok.addEventListener('click', (e) => {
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
