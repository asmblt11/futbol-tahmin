// Günün Maçları sekmesi: maç kartları, Günün Kuponu, tutma karnesi ve en olası 10 listeleri.
// Tüm hesaplar tahmin.mjs'te yapılır; burası yalnızca veri\tahmin.js'i çizer. (index.html'deki rozet, esc, toast kullanılır)
(function () {
  const T = window.TAHMIN, kok = document.getElementById('mk');
  if (!T) { kok.innerHTML = '<div class="warn">Tahmin verisi yüklenemedi. Sayfayı yenilemeyi dene.</div>'; return; }
  const LIG = { 'super-lig': 'Süper Lig', 'premier-league': 'Premier League', 'la-liga': 'La Liga', 'serie-a': 'Serie A', 'bundesliga': 'Bundesliga', 'eredivisie': 'Eredivisie',
    'champions-league': 'Şampiyonlar Ligi', 'portekiz-premier': 'Portekiz', 'ingiltere-championship': 'Championship', 'tff-1-lig': 'TFF 1. Lig', 'ingiltere-league-one': 'League One', 'ispanya-segunda': 'La Liga 2', 'belcika-pro-lig': 'Belçika',
    'ingiltere-national': 'National League', 'ingiltere-national-north': 'National North', 'ingiltere-national-south': 'National South', 'ingiltere-isthmian': 'Isthmian',
    'italya-serie-b': 'Serie B', 'italya-serie-c-a': 'Serie C · A', 'italya-serie-c-b': 'Serie C · B', 'italya-serie-c-c': 'Serie C · C' };
  for (const l of window.EK_LIGLER || []) LIG[l.id] = l.ad;
  const yz = (p) => Math.round(p * 100) + '%';
  const s1 = (x) => (x == null ? '–' : x.toFixed(1)), s2 = (x) => (x == null ? '–' : x.toFixed(2));
  const saat = (m) => !m.t ? '' : new Date(m.t).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Istanbul' });
  const gunAdi = (g) => new Date(g + 'T12:00:00').toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', weekday: 'short' });
  const bugun = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Istanbul' });
  const basladi = (m) => !!m.sonuc || new Date(m.t) <= Date.now();
  // biten maçlar (son 3 gün) + yaklaşanlar; aynı maç iki kez görünmesin
  const bitenId = new Set((T.biten || []).map((m) => String(m.id)));
  const hepsi = [...(T.biten || []), ...T.maclar.filter((m) => !bitenId.has(String(m.id)))];
  const eskiGunler = [3, 2, 1].map((n) => new Date(Date.now() - n * 864e5).toLocaleDateString('sv-SE', { timeZone: 'Europe/Istanbul' }));
  const gunler = [...new Set([...eskiGunler, ...hepsi.map((m) => m.gun)])].filter((g) => g >= eskiGunler[0]).sort();
  let gun = gunler.find((g) => hepsi.some((m) => m.gun === g && !basladi(m))) || (gunler.includes(bugun) ? bugun : gunler[gunler.length - 1]);
  const isareti = (v) => (v == null ? '' : v ? '<i class="ok">✓</i>' : '<i class="yok">✗</i>');
  let lig = '', sinir = 40, liste = null; // liste: null | 'kg' | 'korner' | 'ust' | 'alti'
  const sekme = {};

  // ---------- ilk yarı / maç sonucu (İY/MS) ve sürpriz ----------
  const IYMS = ['1/1', '1/0', '1/2', '0/1', '0/0', '0/2', '2/1', '2/0', '2/2'];
  const IY_AD = { 1: 'İlk yarı ev sahibi önde', 0: 'İlk yarı berabere', 2: 'İlk yarı deplasman önde' };
  const MS_AD = { 1: 'maçı ev sahibi kazanır', 0: 'maç berabere biter', 2: 'maçı deplasman kazanır' };
  const surAcik = (k) => `${IY_AD[k[0]]}, ${MS_AD[k[2]]}`;
  window.surAcik = surAcik;
  const kucukYz = (p) => (p < 0.1 ? (p * 100).toFixed(1) + '%' : yz(p));
  const YARISIZ = 'Bu ligde ilk yarı verisi yok; genel ortalamayla hesaplandı.';
  function surSatiri(m) {
    if (!m.sur) return '';
    const d = m.sonuc ? m.surTuttu : null;
    return `<div class="mk-sur${d === true ? ' tuttu' : d === false ? ' yatti' : ''}"><small>⚡ Sürpriz İY/MS${d === true ? ' · ✓ TUTTU' : d === false ? ' · ✗ TUTMADI' : ''}</small><b>${m.sur.k}</b><span>${yz(m.sur.p)} <em>lig ort. ${yz(m.sur.taban)}</em></span><p>${surAcik(m.sur.k)}</p>${m.yarisiz ? `<p>${YARISIZ}</p>` : ''}</div>`;
  }
  // form düşüşü ve eksik kilit oyuncu uyarıları
  function uyari(m) {
    if (m.sonuc) return '';
    const s = [];
    for (const [t, d] of [[m.h, m.an?.h], [m.a, m.an?.a]]) if (d?.dusus.length) s.push(`📉 <b>${esc(t)}</b> <span>formu düşüşte: ${d.dusus.join(', ')}</span>`);
    for (const [t, l] of [[m.h, m.eksik?.h], [m.a, m.eksik?.a]]) {
      const k = (l || []).filter((x) => x.kilit);
      if (k.length) s.push(`🚑 <b>${esc(t)}</b> <span>eksik:</span> ${k.slice(0, 3).map((x) => `${esc(x.ad)} <span>(${x.kilit}${x.supheli ? ', şüpheli' : ''})</span>`).join(', ')}${k.length > 3 ? ` +${k.length - 3}` : ''}`);
    }
    return s.length ? `<div class="mk-uyari">${s.map((x) => `<p>${x}</p>`).join('')}</div>` : '';
  }
  function iyPano(m) {
    if (!m.iyms) return '<p class="mk-not">İlk yarı tahmini yok.</p>';
    const en = Math.max(...m.iyms);
    return `<div class="mk-pano">${kutu(yz(m.iy[0]), 'İlk yarı 1')}${kutu(yz(m.iy[1]), 'İlk yarı X')}${kutu(yz(m.iy[2]), 'İlk yarı 2')}</div>
      <div class="mk-pano mk-iyms">${IYMS.map((k, i) => `<div class="${m.iyms[i] === en ? 'en' : ''}${m.sur?.k === k ? ' sur' : ''}"><b>${yz(m.iyms[i])}</b><span>İY/MS ${k}</span></div>`).join('')}</div>
      ${m.pay ? `<p class="mk-not">Gollerin ilk yarıya düşen payı: ev sahibi ${yz(m.pay[0])}, deplasman ${yz(m.pay[1])}.</p>` : ''}${m.yarisiz ? `<p class="mk-not">${YARISIZ}</p>` : ''}`;
  }
  const SATIR = [['Maç', 'n'], ['Gol', 'g'], ['Yediği gol', 'ye'], ['Korner', 'k'], ['Şut', 's'], ['İsabetli şut', 'si'], ['İsabetliden gol', 'don'], ['Kart', 'kart']];
  const deger = (x, a) => (x?.[a] == null ? '–' : a === 'n' ? x[a] : a === 'don' ? yz(x[a]) : s1(x[a]));
  function analizPano(m) {
    const d = m.an;
    const tablo = (baslik, a, b) => (a || b ? `<h4>${baslik}</h4><table class="mk-tablo mk-sut"><tr><th>${esc(m.h)}</th><th></th><th>${esc(m.a)}</th></tr>${SATIR.filter(([, k]) => a?.[k] != null || b?.[k] != null).map(([ad, k]) => `<tr><td>${deger(a, k)}</td><th>${ad}</th><td>${deger(b, k)}</td></tr>`).join('')}</table>` : '');
    const eksikler = [[m.h, m.eksik?.h], [m.a, m.eksik?.a]].filter(([, l]) => l?.length).map(([t, l]) => `<h4><span>Eksikler:</span> ${esc(t)}</h4>${l.map((x) => `<div class="mk-son"><span>${esc(x.ad)} <small>${x.neden}${x.supheli ? ' · şüpheli' : ''}</small></span><span><small>${x.mac} maç · ${x.gol} gol · ${x.asist} asist${x.kilit ? ` · ${x.kilit}` : ''}</small></span></div>`).join('')}`).join('');
    const ist = d?.h || d?.a ? tablo('Evinde / deplasmanında (bu sezon)', d.h?.saha, d.a?.saha) + tablo('Son 5 maç', d.h?.son, d.a?.son) + tablo('Bu sezon tüm maçlar', d.h?.tum, d.a?.tum) : '<p class="mk-not">Bu sezon için maç istatistiği yok.</p>';
    return `${ist}${eksikler}<p class="mk-not">Sakat ve cezalı bilgisi yalnız bazı liglerde, bugün ve yarınki maçlar için var.</p>`;
  }
  function kartNotu(m) {
    const h = m.an?.h?.saha?.kart, a = m.an?.a?.saha?.kart, hk = window.hakemBilgisi?.(m);
    return `${h != null && a != null ? `<p class="mk-not">Bu sezon maç başına kart: ev sahibi evinde ${s1(h)}, deplasman dışarıda ${s1(a)}.</p>` : ''}<p class="mk-not">${hk || 'Bu maç için hakem bilgisi yok.'}</p>`;
  }

  // ---------- kupon ----------
  const kuponSecimi = (m, sec) => ({ mac: `${m.h} – ${m.a}`, pazar: sec.grup, secim: sec.ad, p: sec.p });
  const isaret = (x) => (x.tuttu == null ? '' : x.tuttu ? '<i class="ok">✓ tuttu</i>' : '<i class="yok">✗ tutmadı</i>');
  function gununKuponu() {
    const k = T.kuponlar[gun] || T.gecmisKupon?.[gun], sonradan = !T.kuponlar[gun] && !!k;
    if (!k) return `<div class="mk-kutu"><h3>🎟️ Günün Kuponu</h3><p class="mk-not">Bu gün için kupona girecek kadar güçlü 3 seçim yok.</p></div>`;
    const p = k.reduce((a, x) => a * x.sec.p, 1);
    const bitti = k.every((x) => x.tuttu != null), eklenebilir = k.some((x) => !basladi(hepsi.find((m) => m.id === x.id) || x));
    return `<div class="mk-kutu mk-kupon"><h3>🎟️ Günün Kuponu · ${gunAdi(gun)}${bitti ? (k.every((x) => x.tuttu) ? ' <i class="ok">✓ tuttu</i>' : ' <i class="yok">✗ tutmadı</i>') : ''}</h3>
      ${sonradan ? '<p class="mk-not">Bu gün kupon yayınlanmamıştı; aynı kuralla sonradan hesaplandı.</p>' : ''}
      ${k.map((x) => `<div class="mk-bacak"><div><small>${saat(x)} · ${LIG[x.lig]}</small><b>${esc(x.h)} – ${esc(x.a)}${x.skor ? ` <em>${x.skor}</em>` : ''}</b></div><div class="mk-sag"><span class="mk-cip">${x.sec.ad}</span><small>${yz(x.sec.p)} ${isaret(x)}</small></div></div>`).join('')}
      <div class="mk-toplam"><span>Üçünün birden tutma olasılığı <b>${yz(p)}</b></span></div>
      ${eklenebilir ? '<button class="b" id="mkKuponEkle">Kuponuma ekle</button>' : ''}</div>`;
  }
  function surprizKuponu() {
    const k = T.surpriz?.kuponlar?.[gun], s = T.surpriz?.sinama;
    if (!k) return '<div class="mk-kutu"><h3>⚡ Sürpriz Kupon</h3><p class="mk-not">Bu gün için 3 sürprizlik kupon yok.</p></div>';
    const p = k.reduce((a, x) => a * x.sur.p, 1), bitti = k.every((x) => x.tuttu != null), eklenebilir = k.some((x) => !basladi(hepsi.find((m) => m.id === x.id) || x));
    return `<div class="mk-kutu mk-kupon mk-skupon"><h3>⚡ Sürpriz Kupon · ${gunAdi(gun)}${bitti ? (k.every((x) => x.tuttu) ? ' <i class="ok">✓ tuttu</i>' : ' <i class="yok">✗ tutmadı</i>') : ''}</h3>
      ${k.map((x) => `<div class="mk-bacak"><div><small>${saat(x)} · ${LIG[x.lig]}</small><b>${esc(x.h)} – ${esc(x.a)}${x.skor ? ` <em>${x.skor}</em>` : ''}</b><small>${surAcik(x.sur.k)}</small></div><div class="mk-sag"><span class="mk-cip">İY/MS ${x.sur.k}</span><small>${yz(x.sur.p)} ${isaret(x)}</small></div></div>`).join('')}
      <div class="mk-toplam"><span>Üçünün birden tutma olasılığı <b>${kucukYz(p)}</b></span></div>
      ${s?.kupon.n ? `<p class="mk-not">Sürpriz kupon zor tutar: geçmiş sınamada ${s.kupon.n} kuponun ${s.kupon.tutan} tanesi tam tuttu.</p>` : ''}
      ${eklenebilir ? '<button class="b" id="mkSurEkle">Kuponuma ekle</button>' : ''}</div>`;
  }
  const surKarne = () => {
    const s = T.surpriz; if (!s) return '';
    const blok = (ad, x) => (x.tek.n ? oranSatiri(ad, x.tek) : '');
    return `<h4>Sürpriz İY/MS karnesi</h4>${blok('Canlı', s.canli)}${blok('Sınama', s.sinama)}`;
  };
  const favori = (m) => { const p = [m.p1, m.pX, m.p2]; return p.indexOf(Math.max(...p)); };
  const sonucu = (m) => (m.sonuc.h > m.sonuc.a ? 0 : m.sonuc.h === m.sonuc.a ? 1 : 2);
  function gunOzeti(maclar) {
    const b = maclar.filter((m) => m.sonuc);
    if (!b.length) return '';
    const say = (l, f) => { const v = l.map(f).filter((x) => x != null); return v.length ? [v.filter(Boolean).length, v.length] : null; };
    const kutu2 = (ad, x) => x ? `<div><b>${x[0]}/${x[1]}</b><span>${ad} · ${yz(x[0] / x[1])}</span></div>` : '';
    const yayin = b.filter((m) => m.yayinlandi).length;
    return `<div class="mk-kutu mk-ozet"><h3>🧾 ${gunAdi(gun)} · tahminler tuttu mu?</h3><div class="mk-pano">
      ${kutu2('En güvendiğim', say(b, (m) => m.tuttu))}${kutu2('Maç sonucu (1-X-2)', say(b, (m) => favori(m) === sonucu(m)))}${kutu2('2,5 Alt/Üst', say(b, (m) => (m.o25 >= 0.5) === (m.sonuc.h + m.sonuc.a > 2)))}
      ${kutu2('Karşılıklı gol', say(b, (m) => (m.kg >= 0.5) === (m.sonuc.h > 0 && m.sonuc.a > 0)))}${kutu2('Korner 9,5', say(b, (m) => m.korner && m.sonuc.korner != null ? (m.korner.u95 >= 0.5) === (m.sonuc.korner > 9.5) : null))}${kutu2('Skor birebir', say(b, (m) => m.skorlar[0][0] === `${m.sonuc.h}-${m.sonuc.a}`))}</div>
      <p class="mk-not">${yayin === b.length ? 'Tahminlerin hepsi maçtan önce yayınlanmıştı.' : `${b.length - yayin} maçın tahmini maçtan önce yayınlanmamıştı: aynı yöntemle, yalnız o maçtan önceki verilerle sonradan hesaplandı.${yayin ? ` ${yayin} maçınki maçtan önce yayınlanmıştı.` : ''}`}</p></div>`;
  }

  // ---------- karne ----------
  const oranSatiri = (ad, x) => x.n ? `<div class="mk-karne"><span>${ad}</span><div class="mk-cubuk"><i style="width:${(x.tutan / x.n * 100).toFixed(0)}%"></i></div><b>${yz(x.tutan / x.n)}</b><small>${x.tutan}/${x.n}${x.beklenen ? ` · beklenen ${yz(x.beklenen)}` : ''}</small></div>` : '';
  function karne() {
    const c = T.karne.canli, s = T.karne.sinama;
    const blok = (k) => oranSatiri('Tümü', k.toplam) + Object.entries(k.gruplar).map(([ad, x]) => oranSatiri(ad, x)).join('');
    const kupon = (k) => k.kupon.n ? `<p class="mk-not">Günün Kuponu: <b>${k.kupon.n}</b> kuponun <b>${k.kupon.tutan}</b> tanesi tam tuttu (${yz(k.kupon.tutan / k.kupon.n)}).</p>` : '';
    return `<details class="mk-kutu" ${c.toplam.n ? 'open' : ''}><summary>📈 Tutma karnesi ${c.toplam.n ? `· canlı <b>${yz(c.toplam.tutan / c.toplam.n)}</b>` : `· geçmiş sınama <b>${s.toplam.n ? yz(s.toplam.tutan / s.toplam.n) : '–'}</b>`}</summary>
      <h4>Canlı karne (maçtan önce yayınlanan seçimler)</h4>
      ${c.toplam.n ? blok(c) + kupon(c) + c.son.map((x) => `<div class="mk-son"><span>${esc(x.h)} – ${esc(x.a)} <small>${x.skor}</small></span><span>${x.sec.ad} ${isaret(x)}</span></div>`).join('')
        : '<p class="mk-not">Henüz sonuçlanan tahmin yok. Maçlar bittikçe her gün dolacak.</p>'}
      <h4>Geçmiş sınama (son ${s.gun} gün)</h4>${blok(s)}${kupon(s)}
      ${surKarne()}
      <p class="mk-not">Geçmiş sınama gerçek yayın kaydı değildir: aynı yöntem, her maç için yalnız o maçtan önceki verilerle sonradan çalıştırıldı.</p></details>`;
  }

  // ---------- kart ----------
  function radar(m) {
    if (!m.fh || !m.fa) return '';
    const eksen = [['xG', (f) => f.xg / 2.5], ['Savunma', (f) => 1 - f.xga / 3], ['xPts', (f) => f.xpts / 17], ['İsabet', (f) => f.si / f.s / 0.55], ['Korner', (f) => f.k / 8], ['Sahiplik', (f) => f.top / 70]];
    const nok = (i, v) => { const a = (i / eksen.length) * 2 * Math.PI - Math.PI / 2; return [130 + Math.cos(a) * 80 * v, 105 + Math.sin(a) * 80 * v].map((x) => x.toFixed(1)); };
    const alan = (f, c) => `<polygon points="${eksen.map(([, g], i) => nok(i, Math.max(0.05, Math.min(1, g(f) || 0))).join(',')).join(' ')}" fill="${c}33" stroke="${c}" stroke-width="2"/>`;
    return `<svg class="mk-radar" viewBox="0 0 260 212" role="img" aria-label="Son 7 maç karşılaştırması">${[0.33, 0.66, 1].map((v) => `<polygon points="${eksen.map((_, i) => nok(i, v).join(',')).join(' ')}" fill="none" stroke="#ffffff22"/>`).join('')}${alan(m.fh, '#c9ff2f')}${alan(m.fa, '#5b7bff')}${eksen.map(([ad], i) => { const [x, y] = nok(i, 1.2); return `<text x="${x}" y="${+y + 3}" text-anchor="middle">${ad}</text>`; }).join('')}</svg>`;
  }
  const kutu = (b, ad) => `<div><b>${b}</b><span>${ad}</span></div>`;
  // takım başına toplam ve isabetli şut: beklenen (ve maç bittiyse gerçekleşen)
  function sutPanosu(m) {
    const s = m.sut, i = m.isabet, r = m.sonuc;
    if (!s || !i) return '<p class="mk-not">Şut verisi yok.</p>';
    const satir = (ad, a, b, c) => `<tr><th>${ad}</th><td>${a}</td><td>${b}</td><td><b>${c}</b></td></tr>`;
    return `<table class="mk-tablo mk-sut"><tr><th></th><th>${esc(m.h)}</th><th>${esc(m.a)}</th><th>Toplam</th></tr>
      ${satir('Beklenen şut', s1(s.ev), s1(s.dep), s1(s.top))}${satir('İsabetli', s1(i.ev), s1(i.dep), s1(i.top))}${satir('İsabet %', yz(i.ev / s.ev), yz(i.dep / s.dep), yz(i.top / s.top))}
      ${r?.sut ? satir('Gerçek şut', r.sut[0], r.sut[1], r.sut[0] + r.sut[1]) + satir('Gerçek isabetli', r.isabet[0], r.isabet[1], r.isabet[0] + r.isabet[1]) : ''}</table>
      <div class="mk-pano mk-dort">${kutu(yz(s.u225), '22,5 Üst şut')}${kutu(yz(s.u255), '25,5 Üst şut')}${kutu(yz(i.u75), '7,5 Üst isabetli')}${kutu(yz(i.u85), '8,5 Üst isabetli')}</div>`;
  }
  function pano(m, k) {
    if (k === 'iy') return iyPano(m);
    if (k === 'analiz') return analizPano(m);
    if (k === 'skor') return `<div class="mk-pano">${m.skorlar.map(([s, p]) => kutu(s, yz(p))).join('')}</div>`;
    if (k === 'gol') return `<div class="mk-pano">${kutu(yz(m.o15), '1,5 Üst')}${kutu(yz(m.o25), '2,5 Üst')}${kutu(yz(m.o35), '3,5 Üst')}</div>`;
    if (k === 'kg') return `<div class="mk-pano">${kutu(yz(m.kg), 'KG Var')}${kutu(yz(1 - m.kg), 'KG Yok')}${kutu(s2(m.lh + m.la), 'beklenen gol')}</div>`;
    if (k === 'korner') return m.korner ? `<div class="mk-pano">${kutu(s1(m.korner.top), `beklenen (${s1(m.korner.ev)}–${s1(m.korner.dep)})`)}${kutu(yz(m.korner.u85), '8,5 Üst')}${kutu(yz(m.korner.u95), '9,5 Üst')}</div>` : '<p class="mk-not">Korner verisi yok.</p>';
    if (k === 'kart') return m.kart ? `<div class="mk-pano">${kutu(s1(m.kart.top), m.hakem ? 'beklenen (hakem dahil)' : 'beklenen')}${kutu(yz(m.kart.u35), '3,5 Üst')}${kutu(yz(m.kart.u45), '4,5 Üst')}</div>${kartNotu(m)}` : '<p class="mk-not">Kart verisi yok.</p>';
    if (k === 'sut') return sutPanosu(m);
    if (!m.fh || !m.fa) return '<p class="mk-not">Son maç istatistiği yok.</p>';
    const seri = (f) => `<span class="mk-form">${f.seri.map(([r, rakip, skor, xg, xga]) => `<i class="${r}" title="${esc(rakip)} ${skor} · xG ${xg}-${xga}">${r}</i>`).join('')}</span>`;
    const satir = [['xG', 'xg', s2], ['xGA', 'xga', s2], ['xGD', 'xgd', s2], ['xPts', 'xpts', s1], ['Gerçek puan', 'puan', (x) => x], ['Topla oynama %', 'top', s1], ['Şut', 's', s1], ['İsabetli şut', 'si', s1], ['Korner', 'k', s1], ['Kart', 'kart', s1], ['Taç', 'tac', s1]];
    return `<table class="mk-tablo"><tr><td>${seri(m.fh)}</td><th>Son ${m.fh.n}</th><td>${seri(m.fa)}</td></tr>${satir.map(([ad, k2, yaz]) => `<tr><td>${yaz(m.fh[k2])}</td><th>${ad}</th><td>${yaz(m.fa[k2])}</td></tr>`).join('')}</table>
      <p class="mk-not">Maç başı ortalama (xPts ve puan toplam).${m.fh.tahminiXg || m.fa.tahminiXg ? ' Bu ligde kaynak xG vermiyor; xG şutlardan tahmin edildi.' : ''}</p>`;
  }
  function gerceklesen(m) {
    const r = m.sonuc; if (!r) return '';
    const g = r.h + r.a;
    return `<p class="mk-gercek">Gerçekleşen: <b>${g} gol</b> · KG ${r.h && r.a ? 'var' : 'yok'}${r.korner != null ? ` · <b>${r.korner}</b> korner` : ''}${r.kart != null ? ` · <b>${r.kart}</b> kart` : ''}${r.sut ? ` · <b>${r.sut[0] + r.sut[1]}</b> şut (${r.isabet[0] + r.isabet[1]} isabetli)` : ''}</p>`;
  }
  function kart(m, i) {
    const k = sekme[m.id] || 'skor', r = m.sonuc;
    const sekmeler = [['skor', 'Skor'], ['iy', 'İY'], ['gol', 'Gol'], ['kg', 'KG'], ['korner', 'Korner'], ['kart', 'Kart'], ['sut', 'Şut'], ...(r ? [] : [['son', 'Son 7'], ['analiz', 'Analiz']])];
    return `<article class="mk-kart${r ? ' mk-bitti' : ''}" style="animation-delay:${Math.min(i, 8) * 0.05}s">
      <div class="mk-ust"><span>${LIG[m.lig]}</span><span>${r ? '<b>bitti</b>' : basladi(m) ? '<b>başladı</b>' : ''}${m.t ? (basladi(m) ? ' · ' : '') + saat(m) : ''}</span></div>
      ${window.hakemBilgisi?.(m) ? `<div class="hakem-satir">${window.hakemBilgisi(m)}</div>` : ''}
      <div class="mk-takim"><div>${rozet(m.h)}<b>${esc(m.h)}</b></div><div class="mk-skor">${r ? `${r.h}-${r.a}<small>beklenen ${m.skorlar[0][0]}</small>` : `${m.skorlar[0][0]}<small>skor beklentisi</small>`}</div><div>${rozet(m.a)}<b>${esc(m.a)}</b></div></div>
      <div class="mk-serit"><i style="width:${m.p1 * 100}%"></i><i style="width:${m.pX * 100}%"></i><i style="width:${m.p2 * 100}%"></i></div>
      <div class="mk-yuz">${['1', 'X', '2'].map((ad, j) => `<span class="${r && sonucu(m) === j ? 'mk-oldu' : ''}">${ad} · ${yz([m.p1, m.pX, m.p2][j])}${r && favori(m) === j ? ' ' + isareti(sonucu(m) === j) : ''}</span>`).join('')}</div>
      ${m.sec ? `<div class="mk-guven${m.tuttu === true ? ' tuttu' : m.tuttu === false ? ' yatti' : ''}"><small>⭐ En güvendiğim${r ? (m.tuttu ? ' · ✓ TUTTU' : m.tuttu === false ? ' · ✗ TUTMADI' : '') : ''}</small><b>${m.sec.ad}</b><span>${yz(m.sec.p)} <em>lig ort. ${yz(m.sec.taban)}</em></span></div>` : ''}
      ${surSatiri(m)}${uyari(m)}
      ${!r && m.sut && m.isabet ? `<p class="mk-gercek">🎯 Beklenen şut <b>${s1(m.sut.top)}</b> · isabetli <b>${s1(m.isabet.top)}</b></p>` : ''}
      ${gerceklesen(m)}${r ? '' : radar(m)}
      <div class="mk-cipler">${sekmeler.map(([id, ad]) => `<button data-mk="${esc(m.id)}" data-s="${id}" class="${k === id ? 'on' : ''}">${ad}</button>`).join('')}</div>
      <div class="mk-icerik">${pano(m, k)}</div></article>`;
  }

  // ---------- en olası 10 ----------
  const LISTE = { kg: ['Karşılıklı Gol Var', (m) => m.kg, (r) => r.h > 0 && r.a > 0], korner: ['Korner 9,5 Üst', (m) => m.korner?.u95, (r) => (r.korner == null ? null : r.korner > 9.5)],
    ust: ['2,5 Üst', (m) => m.o25, (r) => r.h + r.a > 2], alti: ['6+ Gol', (m) => m.o55, (r) => r.h + r.a > 5] };
  function ilkOn(maclar) {
    const [ad, f, oldu] = LISTE[liste];
    const s = maclar.filter((m) => (m.sonuc || !basladi(m)) && f(m) != null).sort((a, b) => f(b) - f(a)).slice(0, 10);
    if (!s.length) return '<div class="warn">Bu tarihte başlamamış maç yok. Başka bir gün seç.</div>';
    return `<h3 class="ilkbas">${ad} · en yüksek ${s.length} olasılık</h3>${s.map((m, i) => `<button class="ilk" data-git="${esc(m.id)}"><span class="sira">${i + 1}</span>
      <span class="kim"><small>${saat(m)} · ${LIG[m.lig]}</small><b>${esc(m.h)} – ${esc(m.a)}</b><small>beklenen ${liste === 'korner' ? 'korner ' + s1(m.korner.top) : 'gol ' + s2(m.lh) + ' – ' + s2(m.la)}</small></span>
      <span class="yuzde">${m.sonuc ? `${isareti(oldu(m.sonuc))} <small>${m.sonuc.h}-${m.sonuc.a}</small> ` : ''}${yz(f(m))}<i style="width:${(f(m) * 100).toFixed(0)}%"></i></span></button>`).join('')}
      <p class="mk-not">Bir satıra tıklayınca maç kartı açılır. Seçili butona tekrar basınca tüm kartlar görünür.</p>`;
  }

  function ciz() {
    const gunMac = hepsi.filter((m) => m.gun === gun), ligler = [...new Set(gunMac.map((m) => m.lig))].sort((a, b) => LIG[a].localeCompare(LIG[b], 'tr'));
    if (lig && !ligler.includes(lig)) lig = '';
    const maclar = gunMac.filter((m) => !lig || m.lig === lig);
    kok.innerHTML = `<div class="mk-gunler">${gunler.map((g) => `<button data-gun="${g}" class="${g === gun ? 'on' : ''}${g < bugun ? ' eski' : ''}">${g === bugun ? 'Bugün' : gunAdi(g)}</button>`).join('')}</div>
      ${gunOzeti(maclar)}
      <div class="mk-ikili">${gununKuponu()}${surprizKuponu()}${karne()}</div>
      <div id="gSecim">${[['kg', '⚽ Karşılıklı Gol Var'], ['korner', '🚩 Korner'], ['ust', '🥅 2,5 Üst'], ['alti', '🔥 6+ Gol']].map(([id, ad]) => `<button type="button" data-liste="${id}" class="${liste === id ? 'on' : ''}">${ad}</button>`).join('')}</div>
      <div class="row mk-filtre"><label>Lig <select id="mkLig"><option value="">Tüm ligler (${gunMac.length} maç)</option>${ligler.map((l) => `<option value="${l}" ${l === lig ? 'selected' : ''}>${LIG[l]}</option>`).join('')}</select></label></div>
      ${liste ? ilkOn(maclar) : `<div class="mk-izgara">${maclar.slice(0, sinir).map(kart).join('') || '<p class="mk-not">Bu tarihte takip ettiğimiz liglerde maç yok.</p>'}</div>
        ${maclar.length > sinir ? `<button type="button" class="b" id="mkDaha">Daha fazla maç göster (${maclar.length - sinir} maç daha)</button>` : ''}`}
      <p class="mk-not">Güncelleme: ${new Date(T.guncel).toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Istanbul' })}. Olasılıklar tahmindir, garanti değildir.</p>`;
    window.ekIsaretle?.();
  }

  kok.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.gun) { gun = b.dataset.gun; sinir = 40; ciz(); }
    else if (b.id === 'mkDaha') { sinir += 40; ciz(); }
    else if (b.dataset.liste) { liste = liste === b.dataset.liste ? null : b.dataset.liste; ciz(); }
    else if (b.dataset.git) { liste = null; sinir = Infinity; ciz(); const k = kok.querySelector(`[data-mk="${CSS.escape(b.dataset.git)}"]`)?.closest('.mk-kart'); if (k) { k.scrollIntoView({ behavior: 'smooth', block: 'center' }); k.classList.add('mk-vurgu'); } }
    else if (b.dataset.mk) {
      sekme[b.dataset.mk] = b.dataset.s;
      const m = hepsi.find((x) => String(x.id) === b.dataset.mk && x.gun === gun), k = b.closest('.mk-kart');
      k.querySelector('.mk-icerik').innerHTML = pano(m, b.dataset.s);
      b.parentNode.querySelectorAll('button').forEach((y) => y.classList.toggle('on', y === b));
    } else if (b.id === 'mkSurEkle') window.ekKuponEkle?.(T.surpriz.kuponlar[gun].filter((x) => !basladi(hepsi.find((m) => m.id === x.id) || x)).map((x) => ({ mac: `${x.h} – ${x.a}`, pazar: 'İY/MS', secim: x.sur.k, p: x.sur.p })));
    else if (b.id === 'mkKuponEkle') window.ekKuponEkle?.(T.kuponlar[gun].filter((x) => !basladi(x)).map((x) => kuponSecimi(hepsi.find((m) => m.id === x.id) || x, x.sec)));
  });
  kok.addEventListener('change', (e) => { if (e.target.id === 'mkLig') { lig = e.target.value; sinir = 40; ciz(); } });

  document.head.insertAdjacentHTML('beforeend', `<style>
    :is(#mk,#nk) .mk-gunler { display:flex; gap:8px; overflow-x:auto; padding-bottom:6px; margin-bottom:12px; }
    :is(#mk,#nk) .mk-gunler button, :is(#mk,#nk) .mk-cipler button { font:inherit; color:var(--txt); border:0; border-radius:12px; cursor:pointer; background:#ffffff14; }
    :is(#mk,#nk) .mk-gunler button { flex:none; padding:8px 14px; font-size:13px; }
    :is(#mk,#nk) .mk-gunler button.on, :is(#mk,#nk) .mk-cipler button.on { background:linear-gradient(90deg,#c9ff2f,#c9ff2f); color:#0a1000; font-weight:800; }
    :is(#mk,#nk) .mk-ikili { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(330px,100%),1fr)); gap:12px; align-items:start; }
    :is(#mk,#nk) .mk-kutu { background:linear-gradient(165deg,#151b27,#0f131b); border:1px solid #ffffff24; border-radius:20px; padding:14px 16px; }
    :is(#mk,#nk) h3 { margin:0 0 10px; font-size:16px; } :is(#mk,#nk) h4 { margin:14px 0 8px; font-size:13px; color:#aab4c5; }
    :is(#mk,#nk) summary { cursor:pointer; font-weight:700; }
    :is(#mk,#nk) .mk-not { color:#8b96a8; font-size:12px; margin:8px 0; }
    :is(#mk,#nk) .mk-bacak { display:flex; justify-content:space-between; gap:10px; padding:8px 0; border-bottom:1px dashed #ffffff26; }
    :is(#mk,#nk) .mk-bacak small, :is(#mk,#nk) .mk-son small { display:block; color:#8b96a8; font-size:11.5px; } :is(#mk,#nk) .mk-sag { text-align:right; flex:none; }
    :is(#mk,#nk) .mk-cip { display:inline-block; background:#c9ff2f; color:#0a1000; font-weight:800; font-size:12px; border-radius:8px; padding:3px 8px; }
    :is(#mk,#nk) .ok { color:#c9ff2f; font-style:normal; font-weight:700; } :is(#mk,#nk) .yok { color:#ff6b6b; font-style:normal; font-weight:700; }
    :is(#mk,#nk) .mk-toplam { display:flex; justify-content:space-between; flex-wrap:wrap; gap:6px; margin:10px 0; font-size:13px; } :is(#mk,#nk) .mk-toplam b { color:#c9ff2f; font-size:17px; }
    :is(#mk,#nk) .mk-karne { display:grid; grid-template-columns:56px minmax(0,1fr) 40px; gap:2px 8px; align-items:center; margin-bottom:6px; font-size:13px; } :is(#mk,#nk) .mk-karne small { grid-column:2/4; color:#8b96a8; font-size:11px; }
    :is(#mk,#nk) .mk-cubuk { height:9px; border-radius:9px; background:#ffffff17; overflow:hidden; } :is(#mk,#nk) .mk-cubuk i { display:block; height:100%; background:linear-gradient(90deg,#5b7bff,#c9ff2f); }
    :is(#mk,#nk) .mk-son { display:flex; justify-content:space-between; gap:10px; font-size:12.5px; padding:5px 0; border-top:1px solid #ffffff14; }
    :is(#mk,#nk) .mk-filtre { margin:8px 0 12px; }
    :is(#mk,#nk) .mk-izgara { display:grid; grid-template-columns:repeat(auto-fill,minmax(min(310px,100%),1fr)); gap:16px; align-items:start; }
    :is(#mk,#nk) .mk-kart { border-radius:26px; padding:16px; background:linear-gradient(170deg,#161d2b,#10141c 55%,#0b0f17); border:1px solid #ffffff2b; box-shadow:0 18px 40px #0006; animation:mkGel .45s ease both; min-width:0; }
    @keyframes mkGel { from { opacity:0; transform:translateY(20px) scale(.98); } }
    :is(#mk,#nk) .mk-gunler button.eski { opacity:.65; border:1px dashed #ffffff40; } :is(#mk,#nk) .mk-gunler button.eski.on { opacity:1; }
    :is(#mk,#nk) .mk-ozet { margin-bottom:12px; } :is(#mk,#nk) .mk-ozet .mk-pano span { display:block; }
    :is(#mk,#nk) .mk-kupon em { font-style:normal; color:#c9ff2f; }
    :is(#mk,#nk) .mk-yuz .mk-oldu { font-weight:800; text-decoration:underline; text-underline-offset:3px; }
    :is(#mk,#nk) .mk-guven.tuttu { background:#c9ff2f1f; border-color:#c9ff2faa; } :is(#mk,#nk) .mk-guven.yatti { background:#ff6b6b1f; border-color:#ff6b6baa; }
    :is(#mk,#nk) .mk-gercek { text-align:center; font-size:12.5px; color:#aab4c5; margin:10px 0 0; }
    :is(#mk,#nk) .mk-vurgu { box-shadow:0 0 0 2px #c9ff2f,0 0 30px #c9ff2f66; }
    :is(#mk,#nk) .mk-ust { display:flex; justify-content:space-between; font-size:12px; color:#aab4c5; }
    :is(#mk,#nk) .mk-takim { display:grid; grid-template-columns:minmax(0,1fr) auto minmax(0,1fr); gap:8px; align-items:center; text-align:center; margin:12px 0; }
    :is(#mk,#nk) .mk-takim .rozet { --b:52px; margin:0 auto; } :is(#mk,#nk) .mk-takim b { display:block; font-size:13.5px; margin-top:6px; line-height:1.2; }
    :is(#mk,#nk) .mk-skor { font-size:30px; font-weight:900; color:#c9ff2f; line-height:1; } :is(#mk,#nk) .mk-skor small { display:block; font-size:10px; font-weight:400; color:#8b96a8; margin-top:4px; }
    :is(#mk,#nk) .mk-serit { display:flex; height:10px; border-radius:9px; overflow:hidden; } :is(#mk,#nk) .mk-serit i:nth-child(1) { background:#c9ff2f; } :is(#mk,#nk) .mk-serit i:nth-child(2) { background:#3d4a61; } :is(#mk,#nk) .mk-serit i:nth-child(3) { background:#5b7bff; }
    :is(#mk,#nk) .mk-yuz { display:flex; justify-content:space-between; font-size:12px; margin-top:4px; }
    :is(#mk,#nk) .mk-guven { display:grid; grid-template-columns:minmax(0,1fr) auto; margin-top:12px; padding:9px 12px; border-radius:14px; background:#c9ff2f1f; border:1px solid #c9ff2f66; }
    :is(#mk,#nk) .mk-guven small { grid-column:1/3; color:#c9ff2f; font-size:11px; } :is(#mk,#nk) .mk-guven span { font-weight:800; font-size:18px; text-align:right; } :is(#mk,#nk) .mk-guven em { display:block; font-style:normal; font-weight:400; font-size:10.5px; color:#aab4c5; }
    :is(#mk,#nk) .mk-radar { display:block; width:100%; max-width:250px; margin:8px auto 0; } :is(#mk,#nk) .mk-radar text { fill:#aab4c5; font-size:10px; }
    :is(#mk,#nk) .mk-cipler { display:flex; flex-wrap:wrap; gap:5px; margin:10px 0; } :is(#mk,#nk) .mk-cipler button { flex:1 0 17%; padding:7px 0; font-size:11.5px; min-width:0; }
    :is(#mk,#nk) .mk-sur { display:grid; grid-template-columns:minmax(0,1fr) auto; column-gap:10px; align-items:center; margin-top:8px; padding:9px 12px; border-radius:14px; background:#ffb0201c; border:1px solid #ffb02070; }
    :is(#mk,#nk) .mk-sur small { grid-column:1/3; color:#ffb020; font-size:11px; } :is(#mk,#nk) .mk-sur b { font-size:18px; } :is(#mk,#nk) .mk-sur span { font-weight:800; font-size:18px; text-align:right; } :is(#mk,#nk) .mk-sur em { display:block; font-style:normal; font-weight:400; font-size:10.5px; color:#aab4c5; } :is(#mk,#nk) .mk-sur p { grid-column:1/3; margin:3px 0 0; font-size:11.5px; color:#aab4c5; }
    :is(#mk,#nk) .mk-sur.tuttu { border-color:#c9ff2faa; } :is(#mk,#nk) .mk-sur.yatti { border-color:#ff6b6baa; }
    :is(#mk,#nk) .mk-uyari p { margin:7px 0 0; font-size:12px; color:#ffd9a0; }
    :is(#mk,#nk) .mk-skupon .mk-cip { background:#ffb020; } :is(#mk,#nk) .mk-skupon .mk-toplam b { color:#ffb020; }
    :is(#mk,#nk) .mk-iyms { margin-top:8px; } :is(#mk,#nk) .mk-pano.mk-iyms b { font-size:16px; } :is(#mk,#nk) .mk-pano div.en { outline:1px solid #c9ff2f; } :is(#mk,#nk) .mk-pano div.sur { outline:1px solid #ffb020; }
    :is(#mk,#nk) .mk-pano { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:8px; text-align:center; }
    :is(#mk,#nk) .mk-pano div { background:#00000040; border-radius:14px; padding:10px 4px; } :is(#mk,#nk) .mk-pano b { display:block; font-size:19px; } :is(#mk,#nk) .mk-pano span { font-size:11px; color:#aab4c5; }
    :is(#mk,#nk) .mk-tablo { width:100%; font-size:12.5px; border-collapse:collapse; } :is(#mk,#nk) .mk-tablo td, :is(#mk,#nk) .mk-tablo th { padding:3px 2px; text-align:center; border-bottom:1px solid #ffffff12; } :is(#mk,#nk) .mk-tablo th { color:#8b96a8; font-weight:400; font-size:11.5px; text-transform:none; letter-spacing:0; }
    :is(#mk,#nk) .mk-sut { margin-bottom:8px; table-layout:fixed; } :is(#mk,#nk) .mk-sut th { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
    :is(#mk,#nk) .mk-pano.mk-dort { grid-template-columns:repeat(2,minmax(0,1fr)); }
    :is(#mk,#nk) .mk-form i { display:inline-block; width:11px; height:13px; margin:0 1px; border-radius:3px; font:700 8px/13px system-ui; font-style:normal; color:#fff; } :is(#mk,#nk) .mk-form .G { background:#6f9a00; } :is(#mk,#nk) .mk-form .B { background:#8a8f9c; } :is(#mk,#nk) .mk-form .M { background:#e0475b; }
  </style>`);
  ciz();
  // ana sayfa için: lig adları ve bir maçın kartına gitme
  window.mkLIG = LIG;
  window.mkGit = (id) => {
    const m = hepsi.find((x) => String(x.id) === String(id)); if (!m) return;
    gun = m.gun; lig = ''; liste = null; sinir = Infinity; ciz();
    const k = kok.querySelector(`[data-mk="${CSS.escape(String(id))}"]`)?.closest('.mk-kart');
    if (k) { k.scrollIntoView({ block: 'center' }); k.classList.add('mk-vurgu'); }
  };
})();
