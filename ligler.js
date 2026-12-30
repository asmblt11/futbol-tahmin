// Şut istatistiği olduğu için ESPN'den eklenen ligler. fetch / bulten / analiz (Node) ve site (tarayıcı) aynı listeyi kullanır.
// Yeni lig eklemek için buraya bir satır yazmak yeter: [site kimliği, ESPN kodu, görünen ad]
(function (g) {
  const LISTE = [
    ['almanya-2', 'ger.2', 'Almanya 2. Bundesliga'], ['arjantin', 'arg.1', 'Arjantin Liga Profesional'], ['avustralya', 'aus.1', 'Avustralya A-League'],
    ['bolivya', 'bol.1', 'Bolivya Liga Profesional'], ['brezilya-a', 'bra.1', 'Brezilya Serie A'], ['brezilya-b', 'bra.2', 'Brezilya Serie B'],
    ['cin', 'chn.1', 'Çin Süper Ligi'], ['danimarka', 'den.1', 'Danimarka Superliga'], ['ekvador', 'ecu.1', 'Ekvador LigaPro'],
    ['fransa-1', 'fra.1', 'Fransa Ligue 1'], ['fransa-2', 'fra.2', 'Fransa Ligue 2'], ['guney-afrika', 'rsa.1', 'Güney Afrika Premiership'],
    ['hindistan', 'ind.1', 'Hindistan Süper Ligi'], ['hollanda-2', 'ned.2', 'Hollanda 2. Lig'], ['ingiltere-league-two', 'eng.4', 'İngiltere League Two'],
    ['iskocya-premiership', 'sco.1', 'İskoçya Premiership'], ['iskocya-championship', 'sco.2', 'İskoçya Championship'], ['isvec', 'swe.1', 'İsveç Allsvenskan'],
    ['japonya', 'jpn.1', 'Japonya J1 Ligi'], ['kolombiya', 'col.1', 'Kolombiya Primera A'], ['meksika', 'mex.1', 'Meksika Liga MX'], ['meksika-2', 'mex.2', 'Meksika Expansión'],
    ['norvec', 'nor.1', 'Norveç Eliteserien'], ['paraguay', 'par.1', 'Paraguay Primera'], ['peru', 'per.1', 'Peru Liga 1'], ['rusya', 'rus.1', 'Rusya Premier Lig'],
    ['sili', 'chi.1', 'Şili Primera'], ['suudi', 'ksa.1', 'Suudi Pro Lig'], ['venezuela', 'ven.1', 'Venezuela Primera'], ['yunanistan', 'gre.1', 'Yunanistan Süper Ligi'],
    ['abd-mls', 'usa.1', 'ABD MLS'], ['abd-usl', 'usa.usl.1', 'ABD USL Championship'], ['abd-usl-1', 'usa.usl.l1', 'ABD USL League One'],
  ];
  // başka ülkede aynı adı taşıyan kulüp: adının sonuna ülkesi yazılır (ESPN kodu -> { ad: ülke })
  const CAKISAN = { 'mex.1': { Santos: 'Meksika' }, 'bra.2': { Athletic: 'Brezilya' } };
  g.EK_LIGLER = LISTE.map(([id, kod, ad]) => ({ id, kod, ad }));
  g.takimAdi = (kod, ad) => (CAKISAN[kod]?.[ad] ? `${ad} (${CAKISAN[kod][ad]})` : ad);
})(globalThis);
