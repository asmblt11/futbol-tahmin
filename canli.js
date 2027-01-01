// Canlı skorlar: her ziyaretçinin tarayıcısı ESPN'in açık uçlarından doğrudan alır (anahtar ve sunucu yok).
// Sekme açıkken 30 saniyede bir yenilenir. Resmi bir servis değildir; cevap gelmezse sayfanın geri kalanı etkilenmez.
(function () {
  const bolum = document.getElementById('canli'), kok = document.getElementById('canliKok');
  const ESPN = 'https://site.api.espn.com/apis/site/v2/sports/';
  const ARALIK = 30000;

  // ESPN kodu -> ESPN lig numarası ("tüm ligler" cevabındaki maçları ayırmak için)
  const NO = { 'tur.1': 3946, 'eng.1': 700, 'esp.1': 740, 'ita.1': 730, 'ger.1': 720, 'ned.1': 725, 'uefa.champions': 775, 'por.1': 715, 'eng.2': 3914, 'tur.2': null,
    'eng.3': 3915, 'esp.2': 3921, 'bel.1': 3901, 'ita.2': 3931, 'eng.5': 3917, 'eng.4': 3916, 'ecu.1': 660, 'den.1': 3913, 'usa.usl.1': 4002, 'usa.1': 770, 'bra.2': 4007,
    'aus.1': 3906, 'nor.1': 3960, 'gre.1': 3955, 'swe.1': 3945, 'rus.1': 3939, 'ksa.1': 21231, 'mex.1': 760, 'bra.1': 630, 'fra.1': 710, 'arg.1': 745, 'jpn.1': 750,
    'fra.2': 3926, 'par.1': 3934, 'ind.1': 8316, 'mex.2': 3932, 'rsa.1': 3937, 'bol.1': 620, 'chn.1': 8376, 'sco.2': 3940, 'per.1': 670, 'ned.2': 3933, 'ven.1': 3949,
    'sco.1': 735, 'chi.1': 640, 'usa.usl.l1': 19915, 'col.1': 650, 'ger.2': 3927 };
  const ANA_LIGLER = { 'super-lig': 'tur.1', 'premier-league': 'eng.1', 'la-liga': 'esp.1', 'serie-a': 'ita.1', 'bundesliga': 'ger.1', 'eredivisie': 'ned.1',
    'champions-league': 'uefa.champions', 'portekiz-premier': 'por.1', 'ingiltere-championship': 'eng.2', 'tff-1-lig': 'tur.2', 'ingiltere-league-one': 'eng.3',
    'ispanya-segunda': 'esp.2', 'belcika-pro-lig': 'bel.1', 'italya-serie-b': 'ita.2', 'ingiltere-national': 'eng.5' };
  const ONCE = ['super-lig', 'premier-league', 'champions-league', 'la-liga', 'serie-a', 'bundesliga', 'fransa-1', 'eredivisie', 'portekiz-premier', 'ingiltere-championship', 'tff-1-lig'];

  const LIG = window.mkLIG || {};
  const ligNo = new Map(); // ESPN lig numarası -> { id, kod }
  const ekle = (id, kod) => { if (NO[kod]) ligNo.set(String(NO[kod]), { id, kod }); };
  Object.entries(ANA_LIGLER).forEach(([id, kod]) => ekle(id, kod));
  (window.EK_LIGLER || []).forEach((l) => ekle(l.id, l.kod));
  const onem = (id) => { const i = ONCE.indexOf(id); return i < 0 ? 99 : i; };

  const saat = (t) => new Date(t).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Istanbul' });
  const yz = (p) => '%' + Math.round(p * 100);
  const tahminler = new Map([...(window.TAHMIN?.biten || []), ...(window.TAHMIN?.maclar || [])].map((m) => [String(m.id), m]));
  const nbaTahmin = new Map((window.NBA?.maclar || []).map((m) => [String(m.id), m]));

  let spor = 'futbol', suzgec = null, son = 0, suruyor = false, hata = false;
  const veri = { futbol: null, nba: null };
  const acik = new Set();

  // ---------- ESPN cevabını sadeleştir ----------
  function durum(e, nba) {
    const s = e.status || {}, t = s.type || {}, ad = t.name || '';
    if (/POSTPONED/.test(ad)) return { d: 'bitti', yazi: 'Ertelendi', oynanmadi: true };
    if (/CANCELED|ABANDONED|SUSPENDED|FORFEIT/.test(ad)) return { d: 'bitti', yazi: 'Yarıda / iptal', oynanmadi: /CANCELED/.test(ad) };
    if (t.state === 'pre') return { d: 'once', yazi: saat(e.date), oynanmadi: true };
    if (t.state === 'post') return { d: 'bitti', yazi: /PEN/.test(ad) ? 'Bitti (pen.)' : /AET/.test(ad) || (nba && s.period > 4) ? 'Bitti (uz.)' : 'Bitti' };
    if (/HALFTIME/.test(ad)) return { d: 'canli', yazi: 'Devre arası' };
    if (/SHOOTOUT/.test(ad)) return { d: 'canli', yazi: 'Penaltılar' };
    if (!nba) return { d: 'canli', yazi: s.displayClock || 'Canlı' };
    const p = s.period > 4 ? 'Uzatma' : `${s.period}. çeyrek`;
    return { d: 'canli', yazi: /END_PERIOD/.test(ad) ? `${p} bitti` : `${p} ${s.displayClock || ''}` };
  }
  const taraf = (c, y) => c.competitors.find((x) => x.homeAway === y) || c.competitors[y === 'home' ? 0 : 1];

  function futbolCevir(j) {
    const liste = [];
    for (const e of j.events || []) {
      const l = ligNo.get(/~l:(\d+)/.exec(e.uid || '')?.[1]);
      if (!l) continue;
      const c = e.competitions[0], olaylar = (c.details || []).filter((x) => !x.shootout);
      const takim = (y) => {
        const x = taraf(c, y), ad = x.team.displayName, ist = Object.fromEntries((x.statistics || []).map((s) => [s.name, s.displayValue]));
        const onun = olaylar.filter((o) => o.team?.id === x.team.id);
        return { ad: window.takimAdi ? window.takimAdi(l.kod, ad) : ad, skor: x.score, ist,
          sari: onun.filter((o) => o.yellowCard).length, kirmizi: onun.filter((o) => o.redCard).length,
          olay: onun.filter((o) => o.scoringPlay || o.redCard).map((o) => ({ dk: o.clock?.displayValue || '', kim: o.athletesInvolved?.[0]?.shortName || '',
            im: o.scoringPlay ? '⚽' : '🟥', ek: o.ownGoal ? ' (k.k.)' : o.penaltyKick && o.scoringPlay ? ' (pen.)' : '' })) };
      };
      liste.push({ id: String(e.id), lig: l.id, t: e.date, ...durum(e), ev: takim('home'), dep: takim('away') });
    }
    return liste;
  }

  function nbaCevir(j) {
    return (j.events || []).map((e) => {
      const c = e.competitions[0];
      const takim = (y) => {
        const x = taraf(c, y), ist = Object.fromEntries((x.statistics || []).map((s) => [s.name, s.displayValue]));
        const sayi = (x.leaders || []).find((l) => l.name === 'points')?.leaders?.[0];
        return { ad: x.team.displayName, skor: x.score, ist, ceyrek: (x.linescores || []).map((q) => q.value),
          yildiz: sayi ? `${sayi.athlete?.shortName || sayi.athlete?.displayName} · ${sayi.displayValue} sayı` : '' };
      };
      return { id: String(e.id), lig: 'nba', t: e.date, ...durum(e, true), ev: takim('home'), dep: takim('away') };
    });
  }

  // ---------- görünüm ----------
  const satir = (ad, e, d) => {
    const a = parseFloat(e), b = parseFloat(d);
    if (!Number.isFinite(a) || !Number.isFinite(b)) return '';
    const p = a + b ? (a / (a + b)) * 100 : 50;
    return `<div class="cl-ist"><b>${esc(e)}</b><span>${ad}</span><b>${esc(d)}</b><div class="cl-cub"><i style="width:${p.toFixed(0)}%"></i></div></div>`;
  };

  function futbolKart(m) {
    const gol = (t) => t.olay.map((o) => `<div>${o.im} ${esc(o.dk)} ${esc(o.kim)}${o.ek}</div>`).join('');
    const t = tahminler.get(m.id), s = t?.sec;
    const ist = m.d === 'once' ? '' : satir('Topla oynama %', m.ev.ist.possessionPct, m.dep.ist.possessionPct)
      + satir('Şut', m.ev.ist.totalShots, m.dep.ist.totalShots) + satir('İsabetli şut', m.ev.ist.shotsOnTarget, m.dep.ist.shotsOnTarget)
      + satir('Korner', m.ev.ist.wonCorners, m.dep.ist.wonCorners) + satir('Faul', m.ev.ist.foulsCommitted, m.dep.ist.foulsCommitted)
      + satir('Sarı kart', m.ev.sari, m.dep.sari) + satir('Kırmızı kart', m.ev.kirmizi, m.dep.kirmizi);
    const takim = (x) => `<div class="cl-takim">${rozet(x.ad)}<span>${esc(x.ad)}</span>${x.kirmizi ? '<i class="cl-kk"></i>'.repeat(x.kirmizi) : ''}<strong>${m.oynanmadi ? '' : esc(x.skor)}</strong></div>`;
    return `<article class="cl-kart ${m.d}">
      <button type="button" class="cl-bas" data-mac="${esc(m.id)}" aria-expanded="${acik.has(m.id)}">
        <span class="cl-sure">${esc(m.yazi)}</span><div>${takim(m.ev)}${takim(m.dep)}</div></button>
      ${m.ev.olay.length || m.dep.olay.length ? `<div class="cl-olay"><div>${gol(m.ev)}</div><div>${gol(m.dep)}</div></div>` : ''}
      ${s ? `<div class="cl-tahmin"><span>Maç öncesi tahminimiz</span><b>${s.ad} · ${yz(s.p)}</b></div>` : ''}
      ${acik.has(m.id) ? `<div class="cl-ayrinti">${ist || '<p class="mut">İstatistik maç başlayınca görünür.</p>'}</div>` : ''}
    </article>`;
  }

  const phi = (z) => { const t = 1 / (1 + 0.2316419 * Math.abs(z)); const k = 0.3989423 * Math.exp(-z * z / 2) * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return z > 0 ? 1 - k : k; };
  function nbaKart(m) {
    const n = Math.max(4, m.ev.ceyrek.length, m.dep.ceyrek.length), sutun = Array.from({ length: n }, (_, i) => i);
    const sira = (x) => `<tr><td>${rozet(x.ad)}<span>${esc(x.ad)}</span></td>${sutun.map((i) => `<td>${x.ceyrek[i] ?? ''}</td>`).join('')}<td class="t">${m.oynanmadi ? '' : esc(x.skor)}</td></tr>`;
    const t = nbaTahmin.get(m.id);
    let tahmin = '';
    if (t && window.NBA?.sd) {
      const u = 1 - phi((0.5 - t.fark) / window.NBA.sd.fark), a = phi((-0.5 - t.fark) / window.NBA.sd.fark), p = u / (u + a);
      tahmin = `<div class="cl-tahmin"><span>Maç öncesi: ${esc(p >= 0.5 ? m.ev.ad : m.dep.ad)} ${yz(Math.max(p, 1 - p))}</span><b>beklenen ${t.toplam.toFixed(0)} sayı</b></div>`;
    }
    const ist = m.d === 'once' ? '' : satir('Saha içi %', m.ev.ist.fieldGoalPct, m.dep.ist.fieldGoalPct) + satir('Üç sayı %', m.ev.ist.threePointPct, m.dep.ist.threePointPct)
      + satir('Serbest atış %', m.ev.ist.freeThrowPct, m.dep.ist.freeThrowPct) + satir('Ribaund', m.ev.ist.rebounds, m.dep.ist.rebounds) + satir('Asist', m.ev.ist.assists, m.dep.ist.assists);
    const yildiz = m.d !== 'once' && (m.ev.yildiz || m.dep.yildiz) ? `<div class="cl-olay"><div>${esc(m.ev.yildiz)}</div><div>${esc(m.dep.yildiz)}</div></div>` : '';
    return `<article class="cl-kart ${m.d}">
      <button type="button" class="cl-bas" data-mac="${esc(m.id)}" aria-expanded="${acik.has(m.id)}">
        <span class="cl-sure">${esc(m.yazi)}</span>
        <div><table class="cl-ceyrek"><tr><th></th>${sutun.map((i) => `<th>${i < 4 ? i + 1 : 'U'}</th>`).join('')}<th>T</th></tr>${sira(m.ev)}${sira(m.dep)}</table></div></button>
      ${yildiz}${tahmin}
      ${acik.has(m.id) ? `<div class="cl-ayrinti">${ist || '<p class="mut">İstatistik maç başlayınca görünür.</p>'}</div>` : ''}
    </article>`;
  }

  function ciz() {
    const liste = veri[spor];
    const sporDugme = (k, ad) => `<button type="button" data-spor="${k}" class="${spor === k ? 'on' : ''}">${ad}</button>`;
    let ust = `<div class="cl-ust"><h2>Canlı</h2><small class="mut">${son && !hata ? 'Son güncelleme ' + new Date(son).toLocaleTimeString('tr-TR', { timeZone: 'Europe/Istanbul' }) : ''}</small></div>
      <div class="cipler">${sporDugme('futbol', '⚽ Futbol')}${sporDugme('nba', '🏀 NBA')}</div>`;
    if (!liste) {
      kok.innerHTML = ust + (hata ? '<div class="warn">Canlı veri alınamadı. Birazdan tekrar denenecek.</div>' : '<p class="mut">Yükleniyor…</p>');
      return;
    }
    const say = (d) => liste.filter((m) => m.d === d).length;
    const s = suzgec || (say('canli') ? 'canli' : 'hepsi');
    const secim = (k, ad, n) => `<button type="button" data-suz="${k}" class="${s === k ? 'on' : ''}">${ad} ${n}</button>`;
    ust += `<div class="cipler">${secim('canli', 'Oynanan', say('canli'))}${secim('once', 'Başlayacak', say('once'))}${secim('bitti', 'Biten', say('bitti'))}${secim('hepsi', 'Tümü', liste.length)}</div>`;
    if (hata) ust += '<div class="warn">Yenilenemedi; aşağıdaki skorlar eski olabilir.</div>';
    const secili = liste.filter((m) => s === 'hepsi' || m.d === s);
    const sirali = (d) => (d === 'canli' ? 0 : d === 'once' ? 1 : 2);
    secili.sort((a, b) => onem(a.lig) - onem(b.lig) || String(LIG[a.lig] || a.lig).localeCompare(String(LIG[b.lig] || b.lig), 'tr') || sirali(a.d) - sirali(b.d) || a.t.localeCompare(b.t));
    let govde = '';
    if (spor === 'nba') govde = `<div class="cl-grid">${secili.map(nbaKart).join('')}</div>`;
    else {
      const gruplar = new Map();
      for (const m of secili) (gruplar.get(m.lig) || gruplar.set(m.lig, []).get(m.lig)).push(m);
      for (const [lig, maclar] of gruplar) govde += `<h3 class="cl-lig">${esc(LIG[lig] || lig)}</h3><div class="cl-grid">${maclar.map(futbolKart).join('')}</div>`;
    }
    kok.innerHTML = ust + (secili.length ? govde : `<p class="mut">${s === 'canli' ? 'Şu an oynanan maç yok.' : 'Gösterilecek maç yok.'}</p>`)
      + '<p class="cl-not">Skorlar ESPN\'den alınır, 30 saniyede bir yenilenir; gecikme olabilir. Maça dokununca istatistikler açılır.</p>';
  }

  // ---------- veri çekme ----------
  async function getir() {
    if (suruyor) return;
    suruyor = true;
    const istenen = spor;
    try {
      const url = ESPN + (istenen === 'nba' ? 'basketball/nba/scoreboard' : 'soccer/all/scoreboard?limit=1000');
      const r = await fetch(url, { signal: AbortSignal.timeout?.(20000) });
      if (!r.ok) throw new Error(r.status);
      veri[istenen] = (istenen === 'nba' ? nbaCevir : futbolCevir)(await r.json());
      hata = false;
    } catch { hata = true; }
    son = Date.now(); suruyor = false;
    if (istenen === spor) ciz(); else tik(true);
  }
  function tik(hemen) {
    if (!bolum.classList.contains('on') || document.hidden) return;
    if (hemen === true || Date.now() - son >= ARALIK) getir();
  }

  kok.addEventListener('click', (e) => {
    const sp = e.target.closest('[data-spor]');
    if (sp) { spor = sp.dataset.spor; suzgec = null; hata = false; ciz(); tik(true); return; }
    const su = e.target.closest('[data-suz]');
    if (su) { suzgec = su.dataset.suz; ciz(); return; }
    const m = e.target.closest('[data-mac]');
    if (m) { acik.has(m.dataset.mac) ? acik.delete(m.dataset.mac) : acik.add(m.dataset.mac); ciz(); }
  });
  document.querySelector('#tabs [data-t=canli]').addEventListener('click', () => { ciz(); tik(true); });
  document.addEventListener('visibilitychange', () => tik());
  setInterval(tik, 3000);
  // skorxtr.com/#canli doğrudan bu sekmeyi açar
  if (location.hash === '#canli') document.querySelector('#tabs [data-t=canli]').click();
})();
