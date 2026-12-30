// NBA sekmesi: kazanan, fark, alt/üst, handikap, periyotlar. Beklentiler nba.mjs'te hesaplanır (veri\nba.js);
// burada yalnız istenen barem için olasılık çıkarılır. Stiller kartlar.js ile ortaktır (index.html'deki rozet, esc kullanılır).
(function () {
  const N = window.NBA, kok = document.getElementById('nk');
  if (!N) { kok.innerHTML = '<div class="warn">NBA verisi yüklenemedi. Sayfayı yenilemeyi dene.</div>'; return; }
  const yz = (p) => Math.round(p * 100) + '%';
  const s1 = (x) => (x == null ? '–' : x.toFixed(1));
  const saat = (m) => new Date(m.t).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Istanbul' });
  const gunAdi = (g) => new Date(g + 'T12:00:00').toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', weekday: 'short' });
  const trGun = (t) => new Date(t).toLocaleDateString('sv-SE', { timeZone: 'Europe/Istanbul' });
  const bugun = trGun(Date.now());
  const basladi = (m) => !!m.sonuc || new Date(m.t) <= Date.now();
  const bitenId = new Set(N.biten.map((m) => m.id));
  const hepsi = [...N.biten, ...N.maclar.filter((m) => !bitenId.has(m.id))];
  const eski = [3, 2, 1].map((n) => trGun(Date.now() - n * 864e5));
  const gunler = [...new Set([...eski, ...hepsi.map((m) => m.gun)])].filter((g) => g >= eski[0]).sort();
  let gun = gunler.find((g) => hepsi.some((m) => m.gun === g && !basladi(m))) || bugun;
  const sekme = {}, barem = {}; // barem: kullanıcının yazdığı değerler (maç|alan)

  // ---------- olasılık ----------
  const fi = (z) => { const t = 1 / (1 + 0.2316419 * Math.abs(z)); const k = 0.3989423 * Math.exp(-z * z / 2) * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return z > 0 ? 1 - k : k; };
  const alti = (x, mu, sd) => fi((x - mu) / sd);
  // toplam > barem (tam sayı baremde eşitlik iade sayılır)
  function ust(mu, sd, b) { const u = 1 - alti(Math.floor(b) + 0.5, mu, sd), a = alti(Math.ceil(b) - 0.5, mu, sd); return u / (u + a); }
  function kazanma(fark, sd) { const u = 1 - alti(0.5, fark, sd), a = alti(-0.5, fark, sd); return u / (u + a); }
  function periyotSonucu(fark, sd) { const p1 = 1 - alti(0.5, fark, sd), p2 = alti(-0.5, fark, sd); return [p1, 1 - p1 - p2, p2]; }
  // ev sahibine h handikap verilince (ör. -4,5) ev tarafının tutma olasılığı
  const handikap = (fark, sd, h) => ust(fark, sd, -h);
  const yarim = (x) => Math.floor(x) + 0.5;
  const imza = (x) => (x > 0 ? '+' : '') + x.toString().replace('.', ',');
  const sayi = (x) => x.toString().replace('.', ',');

  const kisa = (ad) => (ad.endsWith('Trail Blazers') ? 'Trail Blazers' : ad.split(' ').pop());
  const isareti = (v) => (v == null ? '' : v ? '<i class="ok">✓</i>' : '<i class="yok">✗</i>');

  // ---------- sekmeler ----------
  function farkPanosu(m) {
    const sd = N.sd.fark, orta = alti(0.5, m.fark, sd) - alti(-0.5, m.fark, sd);
    const dilim = [[1, 5], [6, 10], [11, 15], [16, 999]];
    const olas = (yon, [a, b]) => (alti(b + 0.5, yon * m.fark, sd) - alti(a - 0.5, yon * m.fark, sd)) / (1 - orta);
    const gercek = m.sonuc ? m.sonuc.s - m.sonuc.sa : null;
    const hucre = (yon, d) => `<td class="${gercek != null && yon * gercek >= d[0] && yon * gercek <= d[1] ? 'nk-oldu' : ''}">${yz(olas(yon, d))}</td>`;
    return `<table class="mk-tablo"><tr><th>Kazanma farkı</th><th>${esc(kisa(m.h))}</th><th>${esc(kisa(m.a))}</th></tr>
      ${dilim.map((d) => `<tr><th>${d[1] > 900 ? d[0] + ' ve üzeri' : d[0] + '–' + d[1] + ' sayı'}</th>${hucre(1, d)}${hucre(-1, d)}</tr>`).join('')}
      <tr><th>Toplam</th><td><b>${yz(kazanma(m.fark, sd))}</b></td><td><b>${yz(1 - kazanma(m.fark, sd))}</b></td></tr></table>`;
  }
  const giris = (m, alan, varsayilan, metin) => `<label class="nk-giris">${metin}<input type="number" step="0.5" inputmode="decimal" data-m="${m.id}" data-alan="${alan}" value="${barem[m.id + '|' + alan] ?? varsayilan}"></label>`;
  const deger = (m, alan, varsayilan) => { const v = parseFloat(barem[m.id + '|' + alan]); return Number.isFinite(v) ? v : varsayilan; };
  const ustKutu = (m, b) => { const u = ust(m.toplam, N.sd.toplam, b); return `<div><b>${yz(u)}</b><span>${sayi(b)} Üst</span></div><div><b>${yz(1 - u)}</b><span>${sayi(b)} Alt</span></div>`; };
  function toplamPanosu(m) {
    const v = yarim(m.toplam), g = m.sonuc ? m.sonuc.s + m.sonuc.sa : null;
    return `<p class="mk-not">Beklenen toplam <b>${s1(m.toplam)}</b> sayı. Bahis sitendeki baremi yaz, olasılığı hesaplansın:</p>
      ${giris(m, 'toplam', v, 'Barem')}<div class="mk-pano mk-dort" data-sonuc="toplam">${ustKutu(m, deger(m, 'toplam', v))}</div>
      <table class="mk-tablo"><tr><th>Barem</th><th>Üst</th><th>Alt</th></tr>${[-10, -5, 0, 5, 10].map((d) => { const b = v + d, u = ust(m.toplam, N.sd.toplam, b); return `<tr><th>${sayi(b)}${g != null ? ' ' + (g > b ? '↑' : '↓') : ''}</th><td>${yz(u)}</td><td>${yz(1 - u)}</td></tr>`; }).join('')}</table>`;
  }
  const hcKutu = (m, h) => { const p = handikap(m.fark, N.sd.fark, h); return `<div><b>${yz(p)}</b><span>${esc(kisa(m.h))} ${imza(h)}</span></div><div><b>${yz(1 - p)}</b><span>${esc(kisa(m.a))} ${imza(-h)}</span></div>`; };
  function handikapPanosu(m) {
    const v = -yarim(m.fark);
    return `<p class="mk-not">Ev sahibine (<b>${esc(m.h)}</b>) verilen handikabı yaz. Favoriyse eksi (ör. -4,5), değilse artı (ör. 4,5).</p>
      ${giris(m, 'hc', v, 'Ev handikabı')}<div class="mk-pano mk-dort" data-sonuc="hc">${hcKutu(m, deger(m, 'hc', v))}</div>
      <table class="mk-tablo"><tr><th>Handikap</th><th>${esc(kisa(m.h))}</th><th>${esc(kisa(m.a))}</th></tr>${[-6, -3, 0, 3, 6].map((d) => { const h = v + d, p = handikap(m.fark, N.sd.fark, h); return `<tr><th>${imza(h)} / ${imza(-h)}</th><td>${yz(p)}</td><td>${yz(1 - p)}</td></tr>`; }).join('')}</table>`;
  }
  // periyotlar + yarılar: [ad, beklenen ev, dep, toplam, fark, toplam sapması, fark sapması, gerçek ev, gerçek dep]
  function dilimler(m) {
    const r = m.sonuc, q = m.q.map((x, k) => [`${k + 1}. periyot`, x.eh, x.ea, x.top, x.fark, N.sd.qt[k], N.sd.qf[k], r?.q[k], r?.qa[k]]);
    const iy = (i) => m.q[0][i] + m.q[1][i];
    q.splice(2, 0, ['İlk yarı', iy('eh'), iy('ea'), iy('top'), iy('fark'), N.sd.iyt, N.sd.iyf, r ? r.q[0] + r.q[1] : undefined, r ? r.qa[0] + r.qa[1] : undefined]);
    return q;
  }
  const qUst = (d, b) => `<b>${yz(ust(d[3], d[5], b))}</b> üst · ${yz(1 - ust(d[3], d[5], b))} alt`;
  function periyotPanosu(m) {
    return dilimler(m).map((d, i) => {
      const [ad, eh, ea, top, fark, , sdf, gh, ga] = d, p = periyotSonucu(fark, sdf), v = yarim(top), b = deger(m, 'q' + i, v);
      const fav = p[0] >= p[2] ? 0 : 2, gercek = gh == null ? null : gh > ga ? 0 : gh === ga ? 1 : 2;
      return `<div class="nk-q"><div class="nk-qbas"><b>${ad}</b><span>beklenen ${s1(eh)} – ${s1(ea)}</span>${gh == null ? '' : `<span class="nk-gercek">${gh}-${ga} ${gercek === 1 ? '' : isareti(fav === gercek)}</span>`}</div>
        <div class="mk-yuz">${[esc(kisa(m.h)), 'Berabere', esc(kisa(m.a))].map((t, j) => `<span class="${gercek === j ? 'mk-oldu' : ''}">${t} ${yz(p[j])}</span>`).join('')}</div>
        <div class="nk-qalt">${giris(m, 'q' + i, v, 'Barem')}<span data-sonuc="q${i}">${qUst(d, b)}</span></div></div>`;
    }).join('');
  }
  function istPanosu(m) {
    const h = m.takim.h, a = m.takim.a;
    if (!h?.ist || !a?.ist) return '<p class="mk-not">Takım istatistiği yok.</p>';
    const seri = (t) => `<span class="mk-form">${t.seri.map(([r, rakip, skor]) => `<i class="${r}" title="${esc(rakip)} ${skor}">${r}</i>`).join('')}</span>`;
    return `<table class="mk-tablo"><tr><td>${seri(h)}</td><th>Son 5</th><td>${seri(a)}</td></tr>${Object.keys(h.ist).map((k) => `<tr><td>${s1(h.ist[k])}</td><th>${k}</th><td>${s1(a.ist[k])}</td></tr>`).join('')}</table>
      <p class="mk-not">Sol ${esc(m.h)}, sağ ${esc(m.a)} · son ${h.n} maçın ortalaması.</p>`;
  }
  const DURUM = { Out: 'oynamayacak', 'Day-To-Day': 'belirsiz', Doubtful: 'şüpheli', Questionable: 'belirsiz', Probable: 'büyük olasılıkla oynar' };
  function oyuncuPanosu(m) {
    const blok = (ad, t, sakat) => {
      const s = new Map(sakat || []);
      return `<h4>${esc(ad)}</h4><table class="mk-tablo nk-oyuncu"><tr><th>Oyuncu</th><th>Dk</th><th>Sayı</th><th>Rib</th><th>Ast</th><th>3lük</th></tr>
        ${(t?.oyuncu || []).map(([n, ...v]) => `<tr><td>${esc(n)}${s.has(n) ? ` <i class="yok">${DURUM[s.get(n)] || s.get(n)}</i>` : ''}</td>${v.map((x) => `<td>${s1(x)}</td>`).join('')}</tr>`).join('')}</table>
        ${sakat?.length ? `<p class="mk-not">Sakat listesi: ${sakat.map(([n, d]) => `${esc(n)} (${DURUM[d] || esc(d)})`).join(', ')}</p>` : ''}`;
    };
    return blok(m.h, m.takim.h, m.sakat?.h) + blok(m.a, m.takim.a, m.sakat?.a) + '<p class="mk-not">Maç başı ortalama (son 10 maç). Sakatlıklar tahmine katılmaz; eksik varsa sen de hesaba kat.</p>';
  }
  const PANO = { fark: ['Fark', farkPanosu], toplam: ['Alt/Üst', toplamPanosu], hc: ['Handikap', handikapPanosu], q: ['Periyot', periyotPanosu], ist: ['İstatistik', istPanosu], oyuncu: ['Oyuncular', oyuncuPanosu] };

  // ---------- kart ----------
  function kart(m, i) {
    const k = sekme[m.id] || 'fark', r = m.sonuc, p1 = kazanma(m.fark, N.sd.fark), evFav = m.fark >= 0, favori = evFav ? m.h : m.a;
    const yorgun = [m.b2b?.[0] ? m.h : null, m.b2b?.[1] ? m.a : null].filter(Boolean);
    return `<article class="mk-kart${r ? ' mk-bitti' : ''}" style="animation-delay:${Math.min(i, 8) * 0.05}s">
      <div class="mk-ust"><span>NBA${m.po ? ' · Playoff' : ''}</span><span>${r ? '<b>bitti</b> · ' : basladi(m) ? '<b>başladı</b> · ' : ''}${saat(m)}</span></div>
      <div class="mk-takim"><div>${rozet(m.h)}<b>${esc(m.h)}</b></div><div class="mk-skor">${r ? `${r.s}-${r.sa}<small>beklenen ${Math.round(m.eh)}-${Math.round(m.ea)}</small>` : `${Math.round(m.eh)}-${Math.round(m.ea)}<small>skor beklentisi</small>`}</div><div>${rozet(m.a)}<b>${esc(m.a)}</b></div></div>
      <div class="mk-serit nk-serit"><i style="width:${p1 * 100}%"></i><i style="width:${(1 - p1) * 100}%"></i></div>
      <div class="mk-yuz"><span>Ev · ${yz(p1)}</span><span>Dep · ${yz(1 - p1)}</span></div>
      <div class="mk-guven${r ? (evFav === r.s > r.sa ? ' tuttu' : ' yatti') : ''}"><small>🏆 Kim, kaç farkla?${r ? (evFav === r.s > r.sa ? ' · ✓ TUTTU' : ' · ✗ TUTMADI') : ''}</small><b>${esc(favori)}<br><em>yaklaşık ${s1(Math.abs(m.fark))} sayı farkla</em></b><span>${yz(evFav ? p1 : 1 - p1)}</span></div>
      <p class="mk-gercek">Beklenen toplam <b>${s1(m.toplam)}</b> sayı${yorgun.length ? ` · arka arkaya maç: ${yorgun.map((x) => esc(kisa(x))).join(', ')}` : ''}</p>
      ${r ? `<p class="mk-gercek">Gerçekleşen: <b>${r.s + r.sa} sayı</b> · fark <b>${Math.abs(r.s - r.sa)}</b>${r.uz ? ' · uzatmalı' : ''}</p>` : ''}
      <div class="mk-cipler nk-cipler">${Object.entries(PANO).map(([id, [ad]]) => `<button data-mk="${m.id}" data-s="${id}" class="${k === id ? 'on' : ''}">${ad}</button>`).join('')}</div>
      <div class="mk-icerik">${PANO[k][1](m)}</div></article>`;
  }

  // ---------- özetler ----------
  const oran = (x) => (x.n ? `<b>${x.tutan}/${x.n}</b> (${yz(x.tutan / x.n)})` : '–');
  function gunOzeti(maclar) {
    const b = maclar.filter((m) => m.sonuc);
    if (!b.length) return '';
    const say = (l, f) => { const v = l.map(f).filter((x) => x != null); return [v.filter(Boolean).length, v.length]; };
    const kazanan = say(b, (m) => (m.fark >= 0) === (m.sonuc.s > m.sonuc.sa));
    const per = say(b.flatMap((m) => m.q.map((q, k) => [q.fark, m.sonuc.q[k] - m.sonuc.qa[k]])), ([f, g]) => (g === 0 ? null : (f >= 0) === (g > 0)));
    const ort = (f) => b.reduce((p, m) => p + f(m), 0) / b.length;
    const kutu = (deger, ad) => `<div><b>${deger}</b><span>${ad}</span></div>`;
    const sonradan = b.filter((m) => !m.yayinlandi).length;
    return `<div class="mk-kutu mk-ozet"><h3>🧾 ${gunAdi(gun)} · tahminler tuttu mu?</h3><div class="mk-pano mk-dort">
      ${kutu(`${kazanan[0]}/${kazanan[1]}`, 'Kazanan')}${kutu(`${per[0]}/${per[1]}`, 'Periyot kazananı')}
      ${kutu(s1(ort((m) => Math.abs(m.fark - (m.sonuc.s - m.sonuc.sa)))), 'Farkta ortalama yanılma (sayı)')}${kutu(s1(ort((m) => Math.abs(m.toplam - (m.sonuc.s + m.sonuc.sa)))), 'Toplamda ortalama yanılma (sayı)')}</div>
      <p class="mk-not">${sonradan ? `${sonradan} maçın tahmini maçtan önce yayınlanmamıştı: aynı yöntemle, yalnız o maçtan önceki verilerle sonradan hesaplandı.` : 'Tahminlerin hepsi maçtan önce yayınlanmıştı.'}</p></div>`;
  }
  function karne() {
    const s = N.sinama;
    return `<details class="mk-kutu"><summary>📈 Ne kadar isabetli? · kazananda <b>${s.kazanan.n ? yz(s.kazanan.tutan / s.kazanan.n) : '–'}</b></summary>
      <p class="mk-not">Son ${s.gun} günün ${s.mac} maçı, her biri yalnız kendinden önceki verilerle yeniden tahmin edildi:</p>
      <p class="mk-not">Maçın kazananı: ${oran(s.kazanan)}<br>Periyot kazananı: ${oran(s.periyot)}<br>Farkta ortalama yanılma: <b>${s1(s.farkHata)}</b> sayı · toplamda: <b>${s1(s.toplamHata)}</b> sayı</p>
      <p class="mk-not">Bahis sitelerinin baremine karşı (modelin kendi görüşü): alt/üst ${oran(s.altUst)}, handikap ${oran(s.handikap)}. Yani alt/üst ve handikapta model baremden daha isabetli değil; yazı tura düzeyinde.</p></details>`;
  }

  function ciz() {
    const maclar = hepsi.filter((m) => m.gun === gun);
    kok.innerHTML = `<div class="mk-gunler">${gunler.map((g) => `<button data-gun="${g}" class="${g === gun ? 'on' : ''}${g < bugun ? ' eski' : ''}">${g === bugun ? 'Bugün' : gunAdi(g)}</button>`).join('')}</div>
      ${gunOzeti(maclar)}${karne()}
      <div class="mk-izgara" style="margin-top:12px">${maclar.map(kart).join('') || '<p class="mk-not">Bu tarihte NBA maçı yok.</p>'}</div>
      <p class="mk-not">Güncelleme: ${new Date(N.guncel).toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Istanbul' })}. Saatler Türkiye saati. Maç sonucu ve toplam sayılara uzatma dahildir. Olasılıklar tahmindir, garanti değildir.</p>`;
  }

  const bul = (id) => hepsi.find((m) => m.id === id && m.gun === gun);
  kok.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.gun) { gun = b.dataset.gun; ciz(); }
    else if (b.dataset.mk) {
      sekme[b.dataset.mk] = b.dataset.s;
      b.closest('.mk-kart').querySelector('.mk-icerik').innerHTML = PANO[b.dataset.s][1](bul(b.dataset.mk));
      b.parentNode.querySelectorAll('button').forEach((y) => y.classList.toggle('on', y === b));
    }
  });
  // barem yazıldıkça yalnız sonuç alanı yenilenir
  kok.addEventListener('input', (e) => {
    const g = e.target.closest('input[data-alan]'); if (!g) return;
    const { m: id, alan } = g.dataset, v = parseFloat(g.value), m = bul(id);
    barem[id + '|' + alan] = g.value;
    if (!Number.isFinite(v)) return;
    const hedef = g.closest('.mk-icerik').querySelector(`[data-sonuc="${alan}"]`);
    hedef.innerHTML = alan === 'toplam' ? ustKutu(m, v) : alan === 'hc' ? hcKutu(m, v) : qUst(dilimler(m)[+alan.slice(1)], v);
  });

  document.head.insertAdjacentHTML('beforeend', `<style>
    #nk .nk-serit i:nth-child(1) { background:#ffd76a; } #nk .nk-serit i:nth-child(2) { background:#46e0ff; }
    #nk .mk-guven em { display:inline; font-size:12px; } #nk .mk-guven small { grid-column:1/3; }
    #nk .nk-cipler { flex-wrap:wrap; } #nk .nk-cipler button { flex:1 0 30%; }
    #nk .nk-giris { flex-direction:row; align-items:center; gap:8px; justify-content:center; margin:6px 0 8px; }
    #nk .nk-giris input { width:84px; padding:6px 8px; text-align:center; font-weight:700; }
    #nk td.nk-oldu { background:#ffd76a33; border-radius:6px; font-weight:800; }
    #nk .nk-q { background:#00000033; border-radius:14px; padding:10px; margin-bottom:8px; }
    #nk .nk-qbas { display:flex; justify-content:space-between; gap:6px; font-size:12.5px; margin-bottom:4px; } #nk .nk-qbas span { color:#c9c2f5; }
    #nk .nk-qalt { display:flex; justify-content:space-between; align-items:center; font-size:12.5px; margin-top:6px; } #nk .nk-qalt .nk-giris { margin:0; }
    #nk .nk-oyuncu td:first-child, #nk .nk-oyuncu th:first-child { text-align:left; }
  </style>`);
  ciz();
})();
