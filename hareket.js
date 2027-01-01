// Sayfa hareketleri: projektör ışıkları, imleci (telefonda kaydırmayı) izleyen hale, kaydırma çizgisi,
// satır üstü ışık ve kaydırdıkça belirme. Sürekli çalışan döngü yok; yalnız kaydırma ve fare hareketinde güncellenir.
(function () {
  let gizlendi = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) gizlendi = Date.now();
    else if (gizlendi && Date.now() - gizlendi > 10 * 60 * 1000 && navigator.onLine) location.reload();
  });

  const kok = document.documentElement;
  const az = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const yap = (sinif) => { const e = document.createElement('div'); e.className = sinif; e.setAttribute('aria-hidden', 'true'); return e; };
  const isiklar = yap('isiklar'), sol = yap('isik s'), sag = yap('isik d'), hale = yap('hale'), cizgi = yap('cizgi');
  isiklar.append(sol, sag);
  document.body.prepend(isiklar, hale, cizgi);

  let fare = null, bekliyor = false;
  function ciz() {
    bekliyor = false;
    const oran = Math.min(1, scrollY / Math.max(1, kok.scrollHeight - innerHeight));
    cizgi.style.setProperty('--oran', oran);
    if (az) return;
    const aci = Math.sin(scrollY / 420) * 26;
    sol.style.setProperty('--aci', `${-22 + aci}deg`);
    sag.style.setProperty('--aci', `${22 - aci}deg`);
    const [x, y] = fare || [innerWidth * (0.5 + 0.38 * Math.sin(scrollY / 520)), innerHeight * (0.3 + 0.35 * oran)];
    hale.style.setProperty('--x', `${x}px`);
    hale.style.setProperty('--y', `${y}px`);
  }
  const iste = () => { if (!bekliyor) { bekliyor = true; requestAnimationFrame(ciz); } };
  addEventListener('scroll', iste, { passive: true });
  addEventListener('resize', iste);
  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    fare = [e.clientX, e.clientY]; iste();
    const s = e.target.closest?.('.sat');
    if (s) { const r = s.getBoundingClientRect(); s.style.setProperty('--ix', `${e.clientX - r.left}px`); s.style.setProperty('--iy', `${e.clientY - r.top}px`); }
  }, { passive: true });
  ciz();

  // "Daha" menüsü dışarı tıklanınca kapansın
  document.addEventListener('click', (e) => { if (!e.target.closest('#tabs')) document.getElementById('tabs').classList.remove('acik'); });

  // .acilir öğeler ekrana girince belirir
  if (!az && 'IntersectionObserver' in window) {
    const goz = new IntersectionObserver((l) => l.forEach((g) => { if (g.isIntersecting) { g.target.classList.remove('gizli'); goz.unobserve(g.target); } }), { threshold: 0.08 });
    window.belirt = (alan) => alan.querySelectorAll('.acilir').forEach((e) => { e.classList.add('gizli'); goz.observe(e); });
  }
})();
