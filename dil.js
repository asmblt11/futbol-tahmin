// Dil seçeneği (TR / EN / ES / IT / DE). Sayfa Türkçe çizilir; başka dil seçiliyse ekrandaki yazılar burada çevrilir.
// Dış servis yok. Anahtarlarda sayılar # ile yazılır; çeviride # sırayla, {1} {2} ise yerine göre doldurulur.
(function () {
  const DILLER = { tr: 'Türkçe', en: 'English', es: 'Español', it: 'Italiano', de: 'Deutsch' };
  let dil = 'tr';
  try { dil = localStorage.getItem('skorx-dil') || 'tr'; } catch { /* depo kapalı olabilir */ }
  if (!DILLER[dil]) dil = 'tr';

  // ---------- seçici: sağ üst (bilgisayarda menüde, telefonda üst çubukta) ----------
  for (const yer of ['#tabs', '.ustbar']) {
    const s = document.createElement('select');
    s.className = 'dil-sec'; s.setAttribute('aria-label', 'Dil / Language');
    s.innerHTML = Object.entries(DILLER).map(([k, v]) => `<option value="${k}"${k === dil ? ' selected' : ''}>${v}</option>`).join('');
    s.addEventListener('change', () => { try { localStorage.setItem('skorx-dil', s.value); } catch { /* önemli değil */ } location.reload(); });
    document.querySelector(yer)?.appendChild(s);
  }
  if (dil === 'tr') return;

  const I = { en: 0, es: 1, it: 2, de: 3 }[dil];
  const YER = { en: 'en-GB', es: 'es-ES', it: 'it-IT', de: 'de-DE' }[dil];
  document.documentElement.lang = dil;
  // tarih ve sayı biçimi seçilen dile göre
  for (const [P, adlar] of [[Date.prototype, ['toLocaleDateString', 'toLocaleTimeString', 'toLocaleString']], [Number.prototype, ['toLocaleString']]]) {
    for (const f of adlar) { const a = P[f]; P[f] = function (l, o) { return a.call(this, l === 'tr-TR' ? YER : l, o); }; }
  }

  const S = {}, sayiRe = /\d+(?:[.,]\d+)*/g;
  const ekle = (blok) => { for (const satir of blok.trim().split('\n')) { const [tr, ...c] = satir.split('|').map((x) => x.trim()); S[tr.replace(sayiRe, '#')] = c; } };

  ekle(`
Futbol ve NBA tahminleri|Football and NBA predictions|Pronósticos de fútbol y NBA|Pronostici calcio e NBA|Fußball- und NBA-Prognosen
Ana sayfa|Home|Inicio|Home|Start
Maçlar|Matches|Partidos|Partite|Spiele
Tahmin|Prediction|Pronóstico|Pronostico|Prognose
Daha|More|Más|Altro|Mehr
Hakemler|Referees|Árbitros|Arbitri|Schiedsrichter
Takım güçleri|Team ratings|Fuerza de equipos|Forza squadre|Teamstärken
Maç verileri|Match data|Datos de partidos|Dati partite|Spieldaten
Ayarlar|Settings|Ajustes|Impostazioni|Einstellungen
Tahminler istatistiksel hesaplamadır, sonuç garantisi vermez.|Predictions are statistical estimates and guarantee nothing.|Los pronósticos son cálculos estadísticos y no garantizan nada.|I pronostici sono calcoli statistici e non garantiscono nulla.|Prognosen sind statistische Berechnungen ohne Garantie.
ziyaret|visits|visitas|visite|Besuche
Bugünün tahminleri|Today's predictions|Pronósticos de hoy|Pronostici di oggi|Prognosen für heute
Günün tahminleri|Predictions of the day|Pronósticos del día|Pronostici del giorno|Prognosen des Tages
Günün maçı|Match of the day|Partido del día|Partita del giorno|Spiel des Tages
Hakem|Referee|Árbitro|Arbitro|Schiedsrichter
Hakem:|Referee:|Árbitro:|Arbitro:|Schiedsrichter:
Kazanma olasılığı|Win probability|Probabilidad de victoria|Probabilità di vittoria|Siegwahrscheinlichkeit
En olası skor|Most likely score|Marcador más probable|Risultato più probabile|Wahrscheinlichstes Ergebnis
en olası skor|most likely score|marcador más probable|risultato più probabile|wahrscheinlichstes Ergebnis
Beraberlik|Draw|Empate|Pareggio|Unentschieden
Berabere|Draw|Empate|Pareggio|Unentschieden
# üst|over #|más de #|over #|über #
# Üst|Over #|Más de #|Over #|Über #
# Alt|Under #|Menos de #|Under #|Unter #
# Alt/Üst|Over/Under #|Más/Menos #|Over/Under #|Über/Unter #
Karşılıklı gol|Both teams to score|Ambos marcan|Gol/Gol|Beide treffen
Karşılıklı Gol Var|Both teams to score|Ambos marcan|Entrambe segnano|Beide Teams treffen
KG Var|BTTS Yes|Ambos marcan: Sí|Gol|Beide treffen: Ja
KG Yok|BTTS No|Ambos marcan: No|No Gol|Beide treffen: Nein
KG var|BTTS yes|ambos marcan|gol|beide treffen
KG|BTTS|AM|GG|BT
· KG var ·|· BTTS yes ·|· ambos marcan ·|· gol ·|· beide trafen ·
· KG yok ·|· BTTS no ·|· no marcan ambos ·|· no gol ·|· nicht beide ·
Korner|Corners|Córners|Calci d'angolo|Ecken
korner|corners|córners|angoli|Ecken
korner ·|corners ·|córners ·|angoli ·|Ecken ·
Korner # Üst|Corners over #|Córners más de #|Angoli over #|Ecken über #
Korner # Alt|Corners under #|Córners menos de #|Angoli under #|Ecken unter #
Korner #|Corners #|Córners #|Angoli #|Ecken #
Kart|Cards|Tarjetas|Cartellini|Karten
kart|cards|tarjetas|cartellini|Karten
kart ·|cards ·|tarjetas ·|cartellini ·|Karten ·
Kart # Üst|Cards over #|Tarjetas más de #|Cartellini over #|Karten über #
Kart # Alt|Cards under #|Tarjetas menos de #|Cartellini under #|Karten unter #
Gol|Goals|Goles|Gol|Tore
gol|goals|goles|gol|Tore
# gol|# goals|# goles|# gol|# Tore
Şut|Shots|Tiros|Tiri|Schüsse
şut|shots|tiros|tiri|Schüsse
şut (# isabetli)|shots (# on target)|tiros (# a puerta)|tiri (# in porta)|Schüsse (# aufs Tor)
İsabetli|On target|A puerta|In porta|Aufs Tor
İsabetli şut|Shots on target|Tiros a puerta|Tiri in porta|Schüsse aufs Tor
isabetli şut|shots on target|tiros a puerta|tiri in porta|Schüsse aufs Tor
isabetli|on target|a puerta|in porta|aufs Tor
Skor|Score|Marcador|Risultato|Ergebnis
skor beklentisi|expected score|marcador previsto|risultato previsto|erwartetes Ergebnis
En güçlü|Strongest|Las mejores|Le scelte|Die stärksten
seçimler|picks|selecciones|più forti|Tipps
başlamamış maçlar|matches not started|partidos sin empezar|partite non iniziate|noch nicht begonnene Spiele
günün maçları|matches of the day|partidos del día|partite del giorno|Spiele des Tages
lig ortalaması %#|league average #%|media de la liga #%|media campionato #%|Ligaschnitt #%
lig ort. #%|league avg. #%|media liga #%|media camp. #%|Ligaschnitt #%
Günün|Today's|Cupón|Schedina|Tipp-
kuponu|coupon|del día|del giorno|schein des Tages
Sürpriz|Surprise|Cupón|Schedina|Über-
kupon|coupon|sorpresa|sorpresa|raschungsschein
Üçünün birden tutma olasılığı|Chance all three win|Probabilidad de acertar las tres|Probabilità di prenderle tutte e tre|Chance, dass alle drei treffen
Kuponuma ekle|Add to my coupon|Añadir a mi cupón|Aggiungi alla mia schedina|Zu meinem Schein
Günün maçları|Matches of the day|Partidos del día|Partite del giorno|Spiele des Tages
Arama sonuçları (#)|Search results (#)|Resultados (#)|Risultati (#)|Suchergebnisse (#)
Eşleşen maç yok.|No matching matches.|No hay partidos.|Nessuna partita.|Keine passenden Spiele.
Tümü|All|Todos|Tutte|Alle
İngiltere|England|Inglaterra|Inghilterra|England
İspanya|Spain|España|Spagna|Spanien
İtalya|Italy|Italia|Italia|Italien
Almanya|Germany|Alemania|Germania|Deutschland
Türkiye|Turkey|Turquía|Turchia|Türkei
Tüm maçları ve ayrıntıları gör|See all matches and details|Ver todos los partidos y detalles|Vedi tutte le partite e i dettagli|Alle Spiele und Details ansehen
NBA|NBA|NBA|NBA|NBA
gecesi|night|noche|notte|Nacht
beklenen # sayı|expected # points|# puntos previstos|# punti previsti|# Punkte erwartet
Tutma karnesi|Track record|Historial de aciertos|Storico dei risultati|Trefferbilanz
canlı: # / # seçim tuttu|live: # / # picks won|en vivo: # / # aciertos|live: # / # prese|live: # / # Tipps richtig
geçmiş sınama: # / # seçim tuttu|back-test: # / # picks won|prueba histórica: # / # aciertos|test storico: # / # prese|Rücktest: # / # Tipps richtig
Kutular: son # günlük geçmiş sınama (sonradan hesaplandı)|Boxes: #-day back-test (computed afterwards)|Casillas: prueba de los últimos # días (calculada después)|Riquadri: test sugli ultimi # giorni (calcolato dopo)|Felder: Rücktest der letzten # Tage (nachträglich berechnet)
maç|matches|partidos|partite|Spiele
Maç|Matches|Partidos|Partite|Spiele
takım|teams|equipos|squadre|Teams
lig|leagues|ligas|campionati|Ligen
son veri|last data|último dato|ultimi dati|Datenstand
# maç|# matches|# partidos|# partite|# Spiele
# lig|# leagues|# ligas|# campionati|# Ligen
bugün # maç|# matches today|# partidos hoy|# partite oggi|heute # Spiele
Bugün|Today|Hoy|Oggi|Heute
Maç Tahmini|Match prediction|Pronóstico del partido|Pronostico partita|Spielprognose
Lig|League|Liga|Campionato|Liga
kart|cards|tarjetas|cartellini|Karten
Ayrıntılı analiz|Detailed analysis|Análisis detallado|Analisi dettagliata|Detailanalyse
Maç listesine dön|Back to match list|Volver a la lista|Torna all'elenco|Zurück zur Liste
Bu ligde bugün maç yok; ilk maç günü gösteriliyor.|No matches in this league today; showing the next match day.|Hoy no hay partidos en esta liga; se muestra el próximo día.|Oggi non ci sono partite; viene mostrata la prossima giornata.|Heute kein Spiel in dieser Liga; nächster Spieltag wird angezeigt.
Yaklaşan maç bulunamadı.|No upcoming matches.|No hay próximos partidos.|Nessuna partita in programma.|Keine anstehenden Spiele.
bitti|finished|finalizado|finita|beendet
başladı|started|empezado|iniziata|läuft
Daha fazla maç göster (# maç daha)|Show more (# more matches)|Ver más (# partidos más)|Mostra altre (# partite)|Mehr anzeigen (# weitere Spiele)
Bu tarihte takip ettiğimiz liglerde maç yok.|No matches in our leagues on this date.|No hay partidos en nuestras ligas en esta fecha.|Nessuna partita nei nostri campionati in questa data.|An diesem Tag keine Spiele in unseren Ligen.
Tüm ligler (# maç)|All leagues (# matches)|Todas las ligas (# partidos)|Tutti i campionati (# partite)|Alle Ligen (# Spiele)
Güncelleme: #/# #:#. Olasılıklar tahmindir, garanti değildir.|Updated #/# #:#. Probabilities are estimates, not guarantees.|Actualizado #/# #:#. Las probabilidades son estimaciones, no garantías.|Aggiornato #/# #:#. Le probabilità sono stime, non garanzie.|Stand #.#. #:#. Wahrscheinlichkeiten sind Schätzungen, keine Garantie.
Güncelleme: #.# #:#. Olasılıklar tahmindir, garanti değildir.|Updated #.# #:#. Probabilities are estimates, not guarantees.|Actualizado #.# #:#. Las probabilidades son estimaciones, no garantías.|Aggiornato #.# #:#. Le probabilità sono stime, non garanzie.|Stand #.# #:#. Wahrscheinlichkeiten sind Schätzungen, keine Garantie.
Günün Kuponu|Coupon of the day|Cupón del día|Schedina del giorno|Tippschein des Tages
Günün Kuponu:|Coupon of the day:|Cupón del día:|Schedina del giorno:|Tippschein des Tages:
Bu gün için kupona girecek kadar güçlü 3 seçim yok.|Not enough strong picks for a 3-match coupon today.|Hoy no hay 3 selecciones suficientemente fuertes.|Oggi non ci sono 3 scelte abbastanza forti.|Heute keine 3 ausreichend starken Tipps.
Bu gün kupon yayınlanmamıştı; aynı kuralla sonradan hesaplandı.|No coupon was published that day; computed afterwards with the same rule.|Ese día no se publicó cupón; calculado después con la misma regla.|Quel giorno non fu pubblicata; calcolata dopo con la stessa regola.|An dem Tag wurde kein Schein veröffentlicht; nachträglich berechnet.
Sürpriz Kupon|Surprise coupon|Cupón sorpresa|Schedina sorpresa|Überraschungsschein
Bu gün için 3 sürprizlik kupon yok.|No 3-match surprise coupon for this day.|No hay cupón sorpresa para este día.|Nessuna schedina sorpresa per questo giorno.|Für diesen Tag kein Überraschungsschein.
Sürpriz kupon zor tutar: geçmiş sınamada # kuponun # tanesi tam tuttu.|Surprise coupons rarely win: in the back-test {2} of {1} coupons hit.|El cupón sorpresa rara vez acierta: en la prueba acertaron {2} de {1}.|La schedina sorpresa vince di rado: nel test {2} su {1}.|Überraschungsscheine treffen selten: im Rücktest {2} von {1}.
Sürpriz İY/MS|Surprise HT/FT|Sorpresa 1T/Final|Sorpresa 1°T/Finale|Überraschung HZ/Endstand
Sürpriz İY/MS karnesi|Surprise HT/FT record|Historial sorpresa 1T/Final|Storico sorpresa 1°T/Finale|Bilanz Überraschung HZ/Endstand
Sürpriz İY/MS #/#|Surprise HT/FT #/#|Sorpresa 1T/Final #/#|Sorpresa 1°T/Finale #/#|Überraschung HZ/Endstand #/#
İY/MS #/#|HT/FT #/#|1T/Final #/#|1°T/Fin. #/#|HZ/End #/#
İY/MS|HT/FT|1T/Final|1°T/Finale|HZ/Endstand
İY|HT|1T|1°T|HZ
Analiz|Analysis|Análisis|Analisi|Analyse
İlk yarı #|1st half #|1.ª parte #|1° tempo #|1. Halbzeit #
İlk yarı X|1st half X|1.ª parte X|1° tempo X|1. Halbzeit X
İlk yarı ev sahibi önde, maçı ev sahibi kazanır|Home leads at half-time and wins|El local gana al descanso y el partido|Casa in vantaggio all'intervallo e vince|Heimteam führt zur Pause und gewinnt
İlk yarı ev sahibi önde, maç berabere biter|Home leads at half-time, match ends level|El local gana al descanso, acaba en empate|Casa in vantaggio all'intervallo, finisce pari|Heimteam führt zur Pause, Endstand unentschieden
İlk yarı ev sahibi önde, maçı deplasman kazanır|Home leads at half-time, away wins|El local gana al descanso, vence el visitante|Casa in vantaggio all'intervallo, vince la trasferta|Heimteam führt zur Pause, Auswärtsteam gewinnt
İlk yarı berabere, maçı ev sahibi kazanır|Level at half-time, home wins|Empate al descanso, gana el local|Pari all'intervallo, vince la squadra di casa|Pause unentschieden, Heimsieg
İlk yarı berabere, maç berabere biter|Level at half-time and at full time|Empate al descanso y al final|Pari all'intervallo e alla fine|Unentschieden zur Pause und am Ende
İlk yarı berabere, maçı deplasman kazanır|Level at half-time, away wins|Empate al descanso, gana el visitante|Pari all'intervallo, vince la trasferta|Pause unentschieden, Auswärtssieg
İlk yarı deplasman önde, maçı ev sahibi kazanır|Away leads at half-time, home wins|El visitante gana al descanso, remonta el local|Ospiti avanti all'intervallo, vince la casa|Gast führt zur Pause, Heimteam gewinnt
İlk yarı deplasman önde, maç berabere biter|Away leads at half-time, match ends level|El visitante gana al descanso, acaba en empate|Ospiti avanti all'intervallo, finisce pari|Gast führt zur Pause, Endstand unentschieden
İlk yarı deplasman önde, maçı deplasman kazanır|Away leads at half-time and wins|El visitante gana al descanso y el partido|Ospiti avanti all'intervallo e vincono|Gast führt zur Pause und gewinnt
Bu ligde ilk yarı verisi yok; genel ortalamayla hesaplandı.|No half-time data for this league; based on the overall average.|Sin datos del descanso en esta liga; calculado con la media general.|Nessun dato sul primo tempo; calcolato con la media generale.|Keine Halbzeitdaten für diese Liga; mit Gesamtschnitt berechnet.
İlk yarı tahmini yok.|No first-half prediction.|Sin pronóstico del primer tiempo.|Nessun pronostico sul primo tempo.|Keine Halbzeitprognose.
Gollerin ilk yarıya düşen payı: ev sahibi #%, deplasman #%.|Share of goals in the first half: home #%, away #%.|Goles en la primera parte: local #%, visitante #%.|Quota di gol nel primo tempo: casa #%, trasferta #%.|Anteil der Tore in Halbzeit 1: Heim #%, Gast #%.
Evinde / deplasmanında (bu sezon)|Home side at home / away side away (this season)|Local en casa / visitante fuera (esta temporada)|Casa in casa / ospiti fuori (stagione)|Heim zu Hause / Gast auswärts (diese Saison)
Son 5 maç|Last 5 matches|Últimos 5 partidos|Ultime 5 partite|Letzte 5 Spiele
Son # maç|Last # matches|Últimos # partidos|Ultime # partite|Letzte # Spiele
Bu sezon tüm maçlar|All matches this season|Todos los partidos de la temporada|Tutte le partite stagionali|Alle Saisonspiele
Yediği gol|Goals conceded|Goles encajados|Gol subiti|Gegentore
İsabetliden gol|Conversion of shots on target|Goles por tiro a puerta|Gol per tiro in porta|Tore je Schuss aufs Tor
Bu sezon için maç istatistiği yok.|No match statistics this season.|Sin estadísticas esta temporada.|Nessuna statistica stagionale.|Keine Statistiken für diese Saison.
Eksikler:|Absentees:|Bajas:|Assenti:|Ausfälle:
eksik:|missing:|baja:|assente:|fehlt:
Sakat ve cezalı bilgisi yalnız bazı liglerde, bugün ve yarınki maçlar için var.|Injury and suspension data exists only for some leagues, for today's and tomorrow's matches.|Las lesiones y sanciones solo están disponibles en algunas ligas, para hoy y mañana.|Infortuni e squalifiche solo per alcuni campionati, per oggi e domani.|Verletzte und Gesperrte nur für einige Ligen, für heute und morgen.
Sakat|Injured|Lesionado|Infortunato|Verletzt
Hasta|Ill|Enfermo|Malato|Krank
Cezalı|Suspended|Sancionado|Squalificato|Gesperrt
Kırmızı kart cezalısı|Suspended (red card)|Sancionado (roja)|Squalificato (rosso)|Gesperrt (Rote Karte)
Sarı kart cezalısı|Suspended (yellow cards)|Sancionado (amarillas)|Squalificato (ammonizioni)|Gesperrt (Gelbe Karten)
Kadroda yok|Not in squad|No convocado|Non convocato|Nicht im Kader
şüpheli|doubtful|duda|in dubbio|fraglich
golcü|top scorer|goleador|bomber|Torjäger
asist|assists|asistencias|assist|Vorlagen
as oyuncu|regular starter|titular|titolare|Stammspieler
# asist|# assists|# asistencias|# assist|# Vorlagen
(golcü)|(top scorer)|(goleador)|(bomber)|(Torjäger)
(asist)|(assists)|(asistente)|(uomo assist)|(Vorlagengeber)
(as oyuncu)|(regular starter)|(titular)|(titolare)|(Stammspieler)
(golcü, şüpheli)|(top scorer, doubtful)|(goleador, duda)|(bomber, in dubbio)|(Torjäger, fraglich)
(asist, şüpheli)|(assists, doubtful)|(asistente, duda)|(uomo assist, in dubbio)|(Vorlagengeber, fraglich)
(as oyuncu, şüpheli)|(regular starter, doubtful)|(titular, duda)|(titolare, in dubbio)|(Stammspieler, fraglich)
Bu sezon maç başına kart: ev sahibi evinde #, deplasman dışarıda #.|Cards per match this season: home side at home #, away side away #.|Tarjetas por partido: local en casa #, visitante fuera #.|Cartellini a partita: casa in casa #, ospiti fuori #.|Karten pro Spiel: Heim zu Hause #, Gast auswärts #.
Bu maç için hakem bilgisi yok.|No referee information for this match.|Sin información del árbitro.|Nessuna informazione sull'arbitro.|Keine Schiedsrichterangabe.
# maçta ortalama # sarı|# yellows on average over {1} matches|media de {2} amarillas en {1} partidos|media di {2} gialli in {1} partite|im Schnitt {2} Gelbe in {1} Spielen
En güvendiğim|My most confident pick|Mi favorita|La mia scelta più sicura|Mein sicherster Tipp
En güvendiğim · #%|Most confident pick · #%|Mi favorita · #%|Scelta più sicura · #%|Sicherster Tipp · #%
TUTTU|WON|ACERTADO|PRESA|TREFFER
TUTMADI|LOST|FALLADO|PERSA|DANEBEN
tuttu|won|acertado|presa|Treffer
tutmadı|lost|fallado|persa|daneben
Beklenen şut|Expected shots|Tiros previstos|Tiri previsti|Erwartete Schüsse
İsabet %|Accuracy %|Precisión %|Precisione %|Genauigkeit %
Gerçek şut|Actual shots|Tiros reales|Tiri effettivi|Tatsächliche Schüsse
Gerçek isabetli|Actual on target|A puerta reales|In porta effettivi|Tatsächlich aufs Tor
# Üst şut|Over # shots|Más de # tiros|Over # tiri|Über # Schüsse
# Üst isabetli|Over # on target|Más de # a puerta|Over # in porta|Über # aufs Tor
Şut verisi yok.|No shot data.|Sin datos de tiros.|Nessun dato sui tiri.|Keine Schussdaten.
Korner verisi yok.|No corner data.|Sin datos de córners.|Nessun dato sugli angoli.|Keine Eckendaten.
Kart verisi yok.|No card data.|Sin datos de tarjetas.|Nessun dato sui cartellini.|Keine Kartendaten.
Son maç istatistiği yok.|No recent statistics.|Sin estadísticas recientes.|Nessuna statistica recente.|Keine aktuellen Statistiken.
beklenen gol|expected goals|goles previstos|gol previsti|erwartete Tore
beklenen|expected|previsto|previsto|erwartet
beklenen #-#|expected #-#|previsto #-#|previsto #-#|erwartet #-#
beklenen (#–#)|expected (#–#)|previsto (#–#)|previsto (#–#)|erwartet (#–#)
beklenen (hakem dahil)|expected (with referee)|previsto (con árbitro)|previsto (con arbitro)|erwartet (mit Schiri)
Son 7|Last 7|Últimos 7|Ultime 7|Letzte 7
xG|xG|xG|xG|xG
Savunma|Defence|Defensa|Difesa|Abwehr
İsabet|Accuracy|Precisión|Precisione|Genauigkeit
Sahiplik|Possession|Posesión|Possesso|Ballbesitz
Topla oynama %|Possession %|Posesión %|Possesso %|Ballbesitz %
Gerçek puan|Actual points|Puntos reales|Punti reali|Echte Punkte
Taç|Throw-ins|Saques de banda|Rimesse laterali|Einwürfe
Maç başı ortalama (xPts ve puan toplam).|Per-match average (xPts and points are totals).|Media por partido (xPts y puntos son totales).|Media a partita (xPts e punti sono totali).|Schnitt pro Spiel (xPts und Punkte als Summe).
Bu ligde kaynak xG vermiyor; xG şutlardan tahmin edildi.|This source gives no xG for the league; estimated from shots.|La fuente no da xG; estimado a partir de los tiros.|La fonte non fornisce xG; stimato dai tiri.|Die Quelle liefert kein xG; aus Schüssen geschätzt.
Son 7 maç karşılaştırması|Last 7 matches compared|Comparación de los últimos 7|Confronto ultime 7|Vergleich der letzten 7 Spiele
Son # maç karşılaştırması|Last # matches compared|Comparación de los últimos #|Confronto ultime #|Vergleich der letzten # Spiele
Gerçekleşen:|Result:|Resultado:|Risultato:|Ergebnis:
Canlı karne (maçtan önce yayınlanan seçimler)|Live record (picks published before kick-off)|Historial en vivo (publicado antes del partido)|Storico live (pubblicato prima della partita)|Live-Bilanz (vor Anpfiff veröffentlicht)
Henüz sonuçlanan tahmin yok. Maçlar bittikçe her gün dolacak.|No settled predictions yet.|Aún no hay pronósticos resueltos.|Nessun pronostico concluso.|Noch keine abgerechneten Prognosen.
Geçmiş sınama (son # gün)|Back-test (last # days)|Prueba histórica (últimos # días)|Test storico (ultimi # giorni)|Rücktest (letzte # Tage)
Geçmiş sınama gerçek yayın kaydı değildir: aynı yöntem, her maç için yalnız o maçtan önceki verilerle sonradan çalıştırıldı.|The back-test is not a publication record: the same method was run afterwards using only earlier data for each match.|La prueba no es un registro de publicaciones: el mismo método se ejecutó después solo con datos previos.|Il test non è un registro di pubblicazioni: stesso metodo eseguito dopo con soli dati precedenti.|Der Rücktest ist kein Veröffentlichungsprotokoll: gleiche Methode, nachträglich nur mit früheren Daten.
Canlı|Live|En vivo|Live|Live
Sınama|Back-test|Prueba|Test|Rücktest
canlı|live|en vivo|live|live
geçmiş sınama|back-test|prueba histórica|test storico|Rücktest
kuponun|coupons:|cupones:|schedine:|Scheine:
tanesi tam tuttu (#%).|fully won (#%).|acertados por completo (#%).|vinte (#%).|komplett richtig (#%).
#/# · beklenen #%|#/# · expected #%|#/# · previsto #%|#/# · atteso #%|#/# · erwartet #%
Tümü|All|Todos|Tutte|Alle
tahminler tuttu mu?|did the predictions hit?|¿se acertaron los pronósticos?|i pronostici sono usciti?|haben die Prognosen getroffen?
Maç sonucu (#-X-#) · #%|Match result (1-X-2) · {3}%|Resultado (1-X-2) · {3}%|Esito (1-X-2) · {3}%|Endergebnis (1-X-2) · {3}%
Karşılıklı gol · #%|Both teams to score · #%|Ambos marcan · #%|Gol/Gol · #%|Beide treffen · #%
Skor birebir · #%|Exact score · #%|Marcador exacto · #%|Risultato esatto · #%|Genaues Ergebnis · #%
Tahminlerin hepsi maçtan önce yayınlanmıştı.|All predictions were published before kick-off.|Todos se publicaron antes del partido.|Tutti pubblicati prima della partita.|Alle Prognosen waren vor Anpfiff veröffentlicht.
# maçın tahmini maçtan önce yayınlanmamıştı: aynı yöntemle, yalnız o maçtan önceki verilerle sonradan hesaplandı.|# predictions were not published before kick-off: computed afterwards with earlier data only.|# pronósticos no se publicaron antes: calculados después solo con datos previos.|# pronostici non pubblicati prima: calcolati dopo con soli dati precedenti.|# Prognosen waren nicht vorab veröffentlicht: nachträglich mit früheren Daten berechnet.
# maçın tahmini maçtan önce yayınlanmamıştı: aynı yöntemle, yalnız o maçtan önceki verilerle sonradan hesaplandı. # maçınki maçtan önce yayınlanmıştı.|{1} predictions were computed afterwards with earlier data only; {2} were published before kick-off.|{1} pronósticos se calcularon después; {2} se publicaron antes del partido.|{1} pronostici calcolati dopo; {2} pubblicati prima della partita.|{1} Prognosen nachträglich berechnet; {2} waren vorab veröffentlicht.
Bu tarihte başlamamış maç yok. Başka bir gün seç.|No unstarted matches on this date. Pick another day.|No hay partidos sin empezar. Elige otro día.|Nessuna partita da iniziare. Scegli un altro giorno.|Keine offenen Spiele. Wähle einen anderen Tag.
en yüksek # olasılık|# highest probabilities|# mayores probabilidades|# probabilità più alte|# höchste Wahrscheinlichkeiten
beklenen korner #|expected corners #|córners previstos #|angoli previsti #|erwartete Ecken #
beklenen gol # – #|expected goals # – #|goles previstos # – #|gol previsti # – #|erwartete Tore # – #
Bir satıra tıklayınca maç kartı açılır. Seçili butona tekrar basınca tüm kartlar görünür.|Tap a row to open the match card. Tap the selected button again to see all cards.|Toca una fila para abrir la tarjeta. Pulsa de nuevo el botón para ver todas.|Tocca una riga per aprire la scheda. Premi di nuovo il pulsante per vederle tutte.|Zeile antippen öffnet die Karte. Nochmals auf den Knopf zeigt alle Karten.
Tahmin verisi yüklenemedi. Sayfayı yenilemeyi dene.|Prediction data could not be loaded. Try refreshing.|No se pudieron cargar los datos. Recarga la página.|Impossibile caricare i dati. Ricarica la pagina.|Daten konnten nicht geladen werden. Seite neu laden.
Kupon|Coupon|Cupón|Schedina|Schein
Kuponum|My coupon|Mi cupón|La mia schedina|Mein Schein
Kuponu aç|Open coupon|Abrir cupón|Apri schedina|Schein öffnen
Kapat|Close|Cerrar|Chiudi|Schließen
Çıkar|Remove|Quitar|Rimuovi|Entfernen
Tahmin ekranında bir yüzde kutusuna tıkla, kupona eklensin.|Tap a percentage box on the prediction screen to add it.|Toca una casilla de porcentaje para añadirla.|Tocca una casella percentuale per aggiungerla.|Prozentfeld antippen, um es hinzuzufügen.
Kuponu temizle|Clear coupon|Vaciar cupón|Svuota schedina|Schein leeren
Takip amaçlıdır; bu site bahis oynatmaz. Her maçtan bir seçim tutulur.|For tracking only; this site does not take bets. One pick per match.|Solo para seguimiento; este sitio no admite apuestas. Una selección por partido.|Solo per promemoria; il sito non accetta scommesse. Una scelta per partita.|Nur zur Übersicht; keine Wettannahme. Ein Tipp pro Spiel.
Hepsinin birden tutma olasılığı|Chance that all win|Probabilidad de acertar todo|Probabilità di prenderle tutte|Chance, dass alles trifft
Kupona eklendi|Added to coupon|Añadido al cupón|Aggiunto alla schedina|Zum Schein hinzugefügt
Kupondaki maçlar başladı|The matches on the coupon have started|Los partidos del cupón ya han empezado|Le partite della schedina sono iniziate|Die Spiele des Scheins laufen bereits
Takım ya da lig ara|Search team or league|Buscar equipo o liga|Cerca squadra o campionato|Team oder Liga suchen
`);

  ekle(`
Maç sonucu olasılığı|Match result probability|Probabilidad del resultado|Probabilità esito finale|Ergebniswahrscheinlichkeit
ev sahibi|home|local|casa|Heim
deplasman|away|visitante|trasferta|Gast
beraberlik|draw|empate|pareggio|Remis
Beraberlik (X)|Draw (X)|Empate (X)|Pareggio (X)|Unentschieden (X)
Gol beklentisi|Goal expectation|Expectativa de goles|Aspettativa gol|Torerwartung
# Alt: #% · Diğer olası skorlar:|Under #: #% · Other likely scores:|Menos de #: #% · Otros marcadores probables:|Under #: #% · Altri risultati probabili:|Unter #: #% · Weitere Ergebnisse:
Takım karşılaştırması|Team comparison|Comparación de equipos|Confronto squadre|Teamvergleich
Skor ısı haritası|Score heat map|Mapa de marcadores|Mappa dei risultati|Ergebnis-Heatmap
Beklenen gol|Expected goals|Goles previstos|Gol previsti|Erwartete Tore
Hücum gücü|Attack strength|Fuerza ofensiva|Forza d'attacco|Angriffsstärke
Savunma sağlamlığı|Defensive solidity|Solidez defensiva|Solidità difensiva|Abwehrstärke
Attığı gol (son #)|Goals scored (last #)|Goles marcados (últimos #)|Gol fatti (ultime #)|Erzielte Tore (letzte #)
Puan / maç (son #)|Points / match (last #)|Puntos / partido (últimos #)|Punti / partita (ultime #)|Punkte / Spiel (letzte #)
İlk yarı / Maç sonucu|Half-time / Full-time|Descanso / Final|Primo tempo / Finale|Halbzeit / Endstand
İlk Yarı / Maç Sonucu|Half-time / Full-time|Descanso / Final|Primo tempo / Finale|Halbzeit / Endstand
Maç Sonucu|Match result|Resultado final|Esito finale|Endergebnis
Çifte Şans|Double chance|Doble oportunidad|Doppia chance|Doppelte Chance
Handikaplı Maç Sonucu (#:#)|Handicap result (#:#)|Resultado con hándicap (#:#)|Esito con handicap (#:#)|Handicap-Ergebnis (#:#)
Maç Sonucu ve # Alt/Üst|Result and Over/Under #|Resultado y Más/Menos #|Esito e Over/Under #|Ergebnis und Über/Unter #
#. Yarı Sonucu|Half # result|Resultado parte #|Esito tempo #|Halbzeit # Ergebnis
#. Yarı Çifte Şans|Half # double chance|Doble oportunidad parte #|Doppia chance tempo #|Halbzeit # doppelte Chance
#.Y Sonucu ve #.Y # Alt/Üst|1st half result and Over/Under {3}|Resultado 1.ª parte y Más/Menos {3}|Esito 1°T e Over/Under {3}|1. Halbzeit Ergebnis und Über/Unter {3}
#. Yarı Sonucu ve #. Yarı Karşılıklı Gol|1st half result and both to score|Resultado 1.ª parte y ambos marcan|Esito 1°T e Gol/Gol|1. Halbzeit Ergebnis und beide treffen
Ev Sahibi Herhangi Bir Yarıyı Kazanır|Home to win either half|El local gana alguna parte|La casa vince almeno un tempo|Heim gewinnt eine Halbzeit
Deplasman Herhangi Bir Yarıyı Kazanır|Away to win either half|El visitante gana alguna parte|La trasferta vince almeno un tempo|Gast gewinnt eine Halbzeit
Ev Sahibi Her İki Yarıyı da Kazanır|Home to win both halves|El local gana ambas partes|La casa vince entrambi i tempi|Heim gewinnt beide Halbzeiten
Deplasman Her İki Yarıyı da Kazanır|Away to win both halves|El visitante gana ambas partes|La trasferta vince entrambi i tempi|Gast gewinnt beide Halbzeiten
#. Yarı # Alt/Üst|Half {1} Over/Under {2}|Parte {1} Más/Menos {2}|Tempo {1} Over/Under {2}|Halbzeit {1} Über/Unter {2}
#. Yarı Karşılıklı Gol|Half # both to score|Ambos marcan parte #|Gol/Gol tempo #|Halbzeit # beide treffen
Her İki Yarıda Karşılıklı Gol|Both to score in both halves|Ambos marcan en ambas partes|Gol/Gol in entrambi i tempi|Beide treffen in beiden Halbzeiten
Alt|Under|Menos|Under|Unter
Üst|Over|Más|Over|Über
Var|Yes|Sí|Sì|Ja
Yok|No|No|No|Nein
Evet|Yes|Sí|Sì|Ja
Hayır|No|No|No|Nein
MS #|FT #|Final #|Finale #|End #
MS X|FT X|Final X|Finale X|End X
ÇŞ #-X|DC #-X|DO #-X|DC #-X|DC #-X
ÇŞ #-#|DC #-#|DO #-#|DC #-#|DC #-#
ÇŞ X-#|DC X-#|DO X-#|DC X-#|DC X-#
HMS #|HC #|HC #|HC #|HC #
HMS X|HC X|HC X|HC X|HC X
MS# & Alt|FT# & Under|Final # y Menos|Finale # e Under|End # & Unter
MSX & Alt|FT X & Under|Final X y Menos|Finale X e Under|End X & Unter
MS# & Üst|FT# & Over|Final # y Más|Finale # e Over|End # & Über
MSX & Üst|FT X & Over|Final X y Más|Finale X e Over|End X & Über
#.Y #|HT #|1T #|1°T #|HZ #
#.Y X|HT X|1T X|1°T X|HZ X
#.Y #-X|HT #-X|1T #-X|1°T #-X|HZ #-X
#.Y #-#|HT #-#|1T #-#|1°T #-#|HZ #-#
#.Y X-#|HT X-#|1T X-#|1°T X-#|HZ X-#
#.Y # & Alt|HT # & Under|1T # y Menos|1°T # e Under|HZ # & Unter
#.Y X & Alt|HT X & Under|1T X y Menos|1°T X e Under|HZ X & Unter
#.Y # & Üst|HT # & Over|1T # y Más|1°T # e Over|HZ # & Über
#.Y X & Üst|HT X & Over|1T X y Más|1°T X e Over|HZ X & Über
#.Y # & Var|HT # & Yes|1T # y Sí|1°T # e Gol|HZ # & Ja
#.Y X & Var|HT X & Yes|1T X y Sí|1°T X e Gol|HZ X & Ja
#.Y # & Yok|HT # & No|1T # y No|1°T # e No Gol|HZ # & Nein
#.Y X & Yok|HT X & No|1T X y No|1°T X e No Gol|HZ X & Nein
Sayılar modele göre gerçekleşme olasılığıdır. Yeşil: o bahiste en olası seçenek. Handikap (#:#) = ev sahibi #-# önde başlar.|Numbers are model probabilities. Green: the likeliest option. Handicap (1:0) = home starts 1-0 ahead.|Las cifras son probabilidades del modelo. Verde: la opción más probable. Hándicap (1:0) = el local empieza 1-0.|I numeri sono probabilità del modello. Verde: l'opzione più probabile. Handicap (1:0) = la casa parte 1-0.|Zahlen sind Modellwahrscheinlichkeiten. Grün: wahrscheinlichste Option. Handicap (1:0) = Heim startet 1-0.
İlk yarıya düşen gol payı (takımların kendi maçlarından): ev sahibi %#, deplasman %#.|First-half goal share (from each team's matches): home #%, away #%.|Goles en la 1.ª parte (según cada equipo): local #%, visitante #%.|Quota gol nel 1° tempo (dalle partite delle squadre): casa #%, trasferta #%.|Torquote in Halbzeit 1 (aus den Teamspielen): Heim #%, Gast #%.
Takımların kendi fikstürleri|Each team's own fixtures|Partidos de cada equipo|Le partite di ciascuna squadra|Spiele der beiden Teams
AI analiz istemini kopyala|Copy AI analysis prompt|Copiar consulta para IA|Copia prompt per IA|KI-Prompt kopieren
Kopyala, Claude'a yapıştır; sakatlık/form gibi bağlamı o yorumlasın.|Copy and paste into Claude to discuss injuries and form.|Copia y pega en Claude para comentar lesiones y forma.|Copia e incolla in Claude per commentare infortuni e forma.|In Claude einfügen, um Verletzungen und Form zu besprechen.
Kopyalandı|Copied|Copiado|Copiato|Kopiert
Kopyalanamadı|Could not copy|No se pudo copiar|Copia non riuscita|Kopieren fehlgeschlagen
Önce maç verisi ekle|Add match data first|Añade datos primero|Aggiungi prima i dati|Erst Spieldaten hinzufügen
Tarih|Date|Fecha|Data|Datum
Rakip (güç)|Opponent (rating)|Rival (fuerza)|Avversario (forza)|Gegner (Stärke)
Hücum|Attack|Ataque|Attacco|Angriff
Güç — hücum|Rating — attack|Fuerza — ataque|Forza — attacco|Stärke — Angriff
· savunma zayıflığı|· defensive weakness|· debilidad defensiva|· debolezza difensiva|· Abwehrschwäche
(düşük = iyi) · # maç|(lower = better) · # matches|(menor = mejor) · # partidos|(più basso = meglio) · # partite|(niedriger = besser) · # Spiele
Toplam:|Total:|Total:|Totale:|Gesamt:
Evde:|Home:|En casa:|In casa:|Heim:
Deplasmanda:|Away:|Fuera:|Fuori:|Auswärts:
Son # maç (eskiden yeniye): yeşil attığı, kırmızı yediği gol|Last # matches (oldest first): green scored, red conceded|Últimos # partidos: verde marcados, rojo encajados|Ultime # partite: verde fatti, rosso subiti|Letzte # Spiele: grün erzielt, rot kassiert
Satır:|Row:|Fila:|Riga:|Zeile:
golü · Sütun:|goals · Column:|goles · Columna:|gol · Colonna:|Tore · Spalte:
golü · hücreler % olasılık|goals · cells are % probability|goles · celdas en % de probabilidad|gol · celle in % di probabilità|Tore · Felder in %
`);

  ekle(`
Hakemlerin maç başına kart ortalaması|Referees' cards per match|Tarjetas por partido de los árbitros|Cartellini a partita per arbitro|Karten pro Spiel je Schiedsrichter
Sarı / maç|Yellow / match|Amarillas / partido|Gialli / partita|Gelb / Spiel
Kırmızı / maç|Red / match|Rojas / partido|Rossi / partita|Rot / Spiel
Lig ortalaması: maç başına # sarı, # kırmızı kart.|League average: # yellow, # red cards per match.|Media de la liga: # amarillas y # rojas por partido.|Media campionato: # gialli, # rossi a partita.|Ligaschnitt: # Gelbe, # Rote pro Spiel.
Bu lig için hakem verisi yok.|No referee data for this league.|Sin datos de árbitros.|Nessun dato sugli arbitri.|Keine Schiedsrichterdaten.
Bu sezon. Sarı/kırmızı sayıları iki takımın toplamıdır. Süper Lig'de hakem adı veren ücretsiz kaynak yok.|This season. Card counts cover both teams. No free source names referees in the Süper Lig.|Esta temporada. Tarjetas de ambos equipos. No hay fuente gratuita de árbitros en la Süper Lig.|Stagione in corso. Cartellini di entrambe le squadre. Per la Süper Lig non c'è fonte gratuita.|Diese Saison. Karten beider Teams. Für die Süper Lig keine freie Quelle.
Oynanmış maç sonucu ekle|Add a played match|Añadir resultado|Aggiungi risultato|Ergebnis hinzufügen
Ev sahibi|Home team|Local|Squadra di casa|Heimteam
Deplasman|Away team|Visitante|Ospiti|Gastteam
Ev|Home|Local|Casa|Heim
Dep|Away|Visitante|Fuori|Gast
İY skor (isteğe bağlı)|Half-time score (optional)|Marcador al descanso (opcional)|Risultato primo tempo (facoltativo)|Halbzeitstand (optional)
Ekle|Add|Añadir|Aggiungi|Hinzufügen
Toplu ekle (yapıştır)|Bulk add (paste)|Añadir en bloque (pegar)|Inserimento multiplo (incolla)|Mehrfach hinzufügen (einfügen)
Toplu ekle|Bulk add|Añadir en bloque|Inserisci tutto|Alle hinzufügen
Her satıra bir maç:|One match per line:|Un partido por línea:|Una partita per riga:|Ein Spiel pro Zeile:
(tarih; ev; deplasman; maç sonu skoru; ilk yarı skoru). Son alan (ilk yarı) isteğe bağlı.|(date; home; away; full-time; half-time). The last field is optional.|(fecha; local; visitante; final; descanso). El último campo es opcional.|(data; casa; ospiti; finale; primo tempo). L'ultimo campo è facoltativo.|(Datum; Heim; Gast; Endstand; Halbzeit). Letztes Feld optional.
# maç kayıtlı|# matches saved|# partidos guardados|# partite salvate|# Spiele gespeichert
# = lig ortalaması. Hücum yüksek = iyi. Savunma|1.00 = league average. High attack = good. Defence|1.00 = media de la liga. Ataque alto = bueno. Defensa|1.00 = media del campionato. Attacco alto = bene. Difesa|1.00 = Ligaschnitt. Hoher Angriff = gut. Abwehr
düşük|low|baja|bassa|niedrig
= iyi (az gol yer).|= good (concedes few).|= bueno (encaja poco).|= bene (subisce poco).|= gut (wenig Gegentore).
Takım|Team|Equipo|Squadra|Team
Genel|Overall|General|Totale|Gesamt
Bir takıma tıkla, kendi maç listesini ve performansını gör.|Tap a team to see its matches and performance.|Toca un equipo para ver sus partidos.|Tocca una squadra per vederne le partite.|Team antippen für Spiele und Leistung.
Fikstürünü göster|Show fixtures|Ver partidos|Mostra partite|Spiele anzeigen
Model ayarı|Model settings|Ajustes del modelo|Impostazioni modello|Modelleinstellungen
Yarı ömür (gün) — eski maçların ağırlığı bu sürede yarıya düşer|Half-life (days): weight of old matches halves|Vida media (días): el peso de partidos antiguos se reduce a la mitad|Emivita (giorni): il peso delle vecchie partite si dimezza|Halbwertszeit (Tage): Gewicht alter Spiele halbiert sich
Pencere (gün)|Window (days)|Ventana (días)|Finestra (giorni)|Fenster (Tage)
Kaydet|Save|Guardar|Salva|Speichern
Kaydedildi|Saved|Guardado|Salvato|Gespeichert
İnternetten çekilen lig verisi|League data from the internet|Datos de ligas de internet|Dati dei campionati da internet|Ligadaten aus dem Internet
Verileri çekmek için bana "verileri güncelle" de ya da bilgisayarda|To fetch the data, run on the computer|Para descargar los datos, ejecuta en el ordenador|Per scaricare i dati, esegui sul computer|Zum Laden der Daten am Computer ausführen:
çalıştır;|;|;|;|;
veri|data|data|data|data
klasörüne lig dosyaları yazılır. Aşağıdan yükle — maçlar mevcutlara|files are written to this folder. Load below: matches are|se guardan en esta carpeta. Carga abajo: los partidos se|vengono salvati in questa cartella. Carica sotto: le partite vengono|landen in diesem Ordner. Unten laden: Spiele werden
eklenir|added|añaden|aggiunte|hinzugefügt
(aynı maç iki kez eklenmez).|(no duplicates).|(sin duplicados).|(senza doppioni).|(keine Dubletten).
Son çekim: #-#-# · # maç|Last fetch: #-#-# · # matches|Última descarga: #-#-# · # partidos|Ultimo scaricamento: #-#-# · # partite|Letzter Abruf: #-#-# · # Spiele
Hepsini yükle|Load all|Cargar todo|Carica tutto|Alle laden
Ya da dosyadan seç|Or choose a file|O elige un archivo|Oppure scegli un file|Oder Datei wählen
Lig dosyaları (.json)|League files (.json)|Archivos de liga (.json)|File dei campionati (.json)|Ligadateien (.json)
Yedek|Backup|Copia de seguridad|Backup|Sicherung
JSON olarak indir|Download as JSON|Descargar JSON|Scarica JSON|Als JSON laden
Yedeği geri yükle (mevcudun yerine geçer)|Restore backup (replaces current data)|Restaurar copia (sustituye los datos)|Ripristina backup (sostituisce i dati)|Sicherung einspielen (ersetzt Daten)
Tüm verileri sil|Delete all data|Borrar todos los datos|Elimina tutti i dati|Alle Daten löschen
Tüm maç verileri silinecek. Emin misin?|All match data will be deleted. Are you sure?|Se borrarán todos los partidos. ¿Seguro?|Tutti i dati verranno eliminati. Confermi?|Alle Spieldaten werden gelöscht. Sicher?
Veriler bu tarayıcıda (localStorage) saklanır. Başka bilgisayara geçmeden önce JSON indir.|Data is stored in this browser. Download the JSON before switching computers.|Los datos se guardan en este navegador. Descarga el JSON antes de cambiar de equipo.|I dati restano in questo browser. Scarica il JSON prima di cambiare computer.|Daten liegen in diesem Browser. Vor Gerätewechsel JSON laden.
Bu araç istatistiksel bir tahmindir, kesinlik taşımaz; bahis tavsiyesi değildir. Sakat ve cezalı bilgisi yalnız bazı liglerde vardır; kadro seçimi, motivasyon gibi şeyleri bilmez.|This is a statistical estimate, not a certainty or betting advice. Injury data covers only some leagues; line-ups and motivation are unknown.|Es una estimación estadística, no una certeza ni consejo de apuestas. Las bajas solo cubren algunas ligas; no conoce alineaciones ni motivación.|È una stima statistica, non una certezza né un consiglio di scommessa. Gli infortuni coprono solo alcuni campionati; non conosce formazioni e motivazioni.|Statistische Schätzung, keine Gewissheit und kein Wetttipp. Ausfälle nur für einige Ligen; Aufstellungen und Motivation sind unbekannt.
Takımlar aynı olamaz|Teams cannot be the same|Los equipos no pueden ser iguales|Le squadre non possono coincidere|Teams dürfen nicht gleich sein
Tüm alanları doldur|Fill in all fields|Rellena todos los campos|Compila tutti i campi|Alle Felder ausfüllen
Eklendi|Added|Añadido|Aggiunto|Hinzugefügt
İçe aktarıldı|Imported|Importado|Importato|Importiert
Geçersiz dosya|Invalid file|Archivo no válido|File non valido|Ungültige Datei
`);

  // ---------- NBA ----------
  ekle(`
NBA verisi yüklenemedi. Sayfayı yenilemeyi dene.|NBA data could not be loaded. Try refreshing.|No se pudieron cargar los datos NBA.|Impossibile caricare i dati NBA.|NBA-Daten nicht geladen.
Fark|Margin|Diferencia|Scarto|Abstand
Alt/Üst|Over/Under|Más/Menos|Over/Under|Über/Unter
Handikap|Handicap|Hándicap|Handicap|Handicap
Periyot|Quarters|Cuartos|Quarti|Viertel
İstatistik|Statistics|Estadísticas|Statistiche|Statistik
Oyuncular|Players|Jugadores|Giocatori|Spieler
Kazanma farkı|Winning margin|Margen de victoria|Scarto di vittoria|Siegabstand
#–# sayı|#–# points|#–# puntos|#–# punti|#–# Punkte
# ve üzeri|# or more|# o más|# o più|# oder mehr
Toplam|Total|Total|Totale|Gesamt
Beklenen toplam|Expected total|Total previsto|Totale previsto|Erwartete Summe
sayı. Bahis sitendeki baremi yaz, olasılığı hesaplansın:|points. Enter your bookmaker's line to get the probability:|puntos. Escribe la línea para calcular la probabilidad:|punti. Inserisci la linea per calcolare la probabilità:|Punkte. Linie eingeben, Wahrscheinlichkeit wird berechnet:
Barem|Line|Línea|Linea|Linie
Ev sahibine (|Enter the handicap for the home team (|Escribe el hándicap del local (|Inserisci l'handicap per la casa (|Handicap für das Heimteam (
) verilen handikabı yaz. Favoriyse eksi (ör. -#,#), değilse artı (ör. #,#).|). Minus if favourite (e.g. -4.5), plus otherwise (e.g. 4.5).|). Negativo si es favorito (p. ej. -4,5), positivo si no (4,5).|). Negativo se favorita (es. -4,5), altrimenti positivo (4,5).|). Favorit Minus (z. B. -4,5), sonst Plus (4,5).
Ev handikabı|Home handicap|Hándicap local|Handicap casa|Heim-Handicap
#. periyot|Quarter #|Cuarto #|Quarto #|Viertel #
İlk yarı|First half|Primera parte|Primo tempo|Erste Halbzeit
beklenen # – #|expected # – #|previsto # – #|previsto # – #|erwartet # – #
üst ·|over ·|más ·|over ·|über ·
alt|under|menos|under|unter
Takım istatistiği yok.|No team statistics.|Sin estadísticas de equipo.|Nessuna statistica di squadra.|Keine Teamstatistik.
Sol|Left|Izquierda|Sinistra|Links
, sağ|, right|, derecha|, destra|, rechts
· son # maçın ortalaması.|· average of last # matches.|· media de los últimos # partidos.|· media ultime # partite.|· Schnitt der letzten # Spiele.
oynamayacak|out|no jugará|non gioca|fällt aus
belirsiz|uncertain|duda|incerto|unklar
büyük olasılıkla oynar|likely to play|probablemente juegue|probabile|spielt wahrscheinlich
Oyuncu|Player|Jugador|Giocatore|Spieler
Dk|Min|Min|Min|Min
Sayı|Pts|Pts|Punti|Pkt
Rib|Reb|Reb|Rimb|Reb
Ast|Ast|Ast|Ass|Ast
#lük|3PT|Triples|Triple|Dreier
Sakat listesi:|Injury list:|Lesionados:|Infortunati:|Verletztenliste:
Maç başı ortalama (son # maç). Sakatlıklar tahmine katılmaz; eksik varsa sen de hesaba kat.|Per-match average (last # games). Injuries are not in this prediction; take absences into account.|Media por partido (últimos # juegos). Las lesiones no se incluyen en el pronóstico.|Media a partita (ultime #). Gli infortuni non sono inclusi nel pronostico.|Schnitt pro Spiel (letzte #). Verletzungen sind nicht eingerechnet.
Ev · #%|Home · #%|Local · #%|Casa · #%|Heim · #%
Dep · #%|Away · #%|Visitante · #%|Fuori · #%|Gast · #%
Kim, kaç farkla?|Who wins, by how much?|¿Quién gana y por cuánto?|Chi vince e di quanto?|Wer gewinnt, wie hoch?
yaklaşık # sayı farkla|by about # points|por unos # puntos|di circa # punti|mit etwa # Punkten
sayı|points|puntos|punti|Punkte
# sayı|# points|# puntos|# punti|# Punkte
fark|margin|diferencia|scarto|Abstand
uzatmalı|overtime|con prórroga|ai supplementari|nach Verlängerung
Gerçekleşen|Result|Resultado|Risultato|Ergebnis
Kazanan|Winner|Ganador|Vincente|Sieger
Periyot kazananı|Quarter winner|Ganador del cuarto|Vincente del quarto|Viertelsieger
Farkta ortalama yanılma (sayı)|Average margin error (points)|Error medio de diferencia (puntos)|Errore medio scarto (punti)|Mittlerer Abstandsfehler (Punkte)
Toplamda ortalama yanılma (sayı)|Average total error (points)|Error medio del total (puntos)|Errore medio totale (punti)|Mittlerer Summenfehler (Punkte)
Ne kadar isabetli? · kazananda|How accurate? · winner|¿Qué acierto? · ganador|Quanto preciso? · vincente|Wie genau? · Sieger
Son # günün # maçı, her biri yalnız kendinden önceki verilerle yeniden tahmin edildi:|# matches of the last # days, each re-predicted using earlier data only:|{2} partidos de los últimos {1} días, cada uno con datos previos:|{2} partite degli ultimi {1} giorni, ognuna con dati precedenti:|{2} Spiele der letzten {1} Tage, jeweils nur mit früheren Daten:
Maçın kazananı:|Match winner:|Ganador del partido:|Vincente:|Spielsieger:
Periyot kazananı:|Quarter winner:|Ganador del cuarto:|Vincente del quarto:|Viertelsieger:
Farkta ortalama yanılma:|Average margin error:|Error medio de diferencia:|Errore medio scarto:|Mittlerer Abstandsfehler:
sayı · toplamda:|points · total:|puntos · total:|punti · totale:|Punkte · Summe:
Bahis sitelerinin baremine karşı (modelin kendi görüşü): alt/üst|Against bookmaker lines (model's own view): over/under|Frente a las líneas (visión del modelo): más/menos|Contro le linee (parere del modello): over/under|Gegen Buchmacherlinien (Modellsicht): Über/Unter
(#%), handikap|(#%), handicap|(#%), hándicap|(#%), handicap|(#%), Handicap
(#%). Yani alt/üst ve handikapta model baremden daha isabetli değil; yazı tura düzeyinde.|(#%). So on over/under and handicap the model is no better than the line: a coin toss.|(#%). En más/menos y hándicap el modelo no supera a la línea: como cara o cruz.|(#%). Su over/under e handicap il modello non batte la linea: come testa o croce.|(#%). Bei Über/Unter und Handicap nicht besser als die Linie: Münzwurf.
Güncelleme: #/# #:#. Saatler Türkiye saati. Maç sonucu ve toplam sayılara uzatma dahildir. Olasılıklar tahmindir, garanti değildir.|Updated #/# #:#. Times are Turkey time. Results and totals include overtime. Probabilities are estimates.|Actualizado #/# #:#. Hora de Turquía. Incluye prórroga. Las probabilidades son estimaciones.|Aggiornato #/# #:#. Ora turca. Include i supplementari. Le probabilità sono stime.|Stand #.#. #:#. Türkische Zeit. Inklusive Verlängerung. Schätzwerte.
Güncelleme: #.# #:#. Saatler Türkiye saati. Maç sonucu ve toplam sayılara uzatma dahildir. Olasılıklar tahmindir, garanti değildir.|Updated #.# #:#. Times are Turkey time. Results and totals include overtime. Probabilities are estimates.|Actualizado #.# #:#. Hora de Turquía. Incluye prórroga. Las probabilidades son estimaciones.|Aggiornato #.# #:#. Ora turca. Include i supplementari. Le probabilità sono stime.|Stand #.# #:#. Türkische Zeit. Inklusive Verlängerung. Schätzwerte.
Bu tarihte NBA maçı yok.|No NBA games on this date.|No hay partidos NBA en esta fecha.|Nessuna partita NBA in questa data.|Keine NBA-Spiele an diesem Tag.
Attığı sayı|Points scored|Puntos anotados|Punti segnati|Erzielte Punkte
Yediği sayı|Points allowed|Puntos recibidos|Punti subiti|Kassierte Punkte
Şut %|Field goal %|Tiros de campo %|Tiro dal campo %|Wurfquote %
Üçlük %|Three-point %|Triples %|Tiro da tre %|Dreierquote %
Üçlük isabeti|Threes made|Triples anotados|Triple segnate|Getroffene Dreier
Serbest atış %|Free throw %|Tiros libres %|Tiri liberi %|Freiwurfquote %
Ribaunt|Rebounds|Rebotes|Rimbalzi|Rebounds
Hücum ribaundu|Offensive rebounds|Rebotes ofensivos|Rimbalzi offensivi|Offensivrebounds
Asist|Assists|Asistencias|Assist|Assists
Top çalma|Steals|Robos|Palle rubate|Steals
Blok|Blocks|Tapones|Stoppate|Blocks
Top kaybı|Turnovers|Pérdidas|Palle perse|Ballverluste
Faul|Fouls|Faltas|Falli|Fouls
Boyalı alan sayısı|Points in the paint|Puntos en la zona|Punti in area|Punkte in der Zone
Hızlı hücum sayısı|Fast-break points|Puntos al contragolpe|Punti in contropiede|Fastbreak-Punkte
En büyük fark|Biggest lead|Máxima ventaja|Massimo vantaggio|Größte Führung
`);

  ekle(`
) verilen handikabı yaz. Favoriyse eksi (ör. -#), değilse artı (ör. #).|). Minus if favourite (e.g. -{1}), plus otherwise (e.g. {2}).|). Negativo si es favorito (p. ej. -{1}), positivo si no ({2}).|). Negativo se favorita (es. -{1}), altrimenti positivo ({2}).|). Favorit Minus (z. B. -{1}), sonst Plus ({2}).
#% alt|#% under|#% menos|#% under|#% unter
üst|over|más|over|über
G|W|G|V|S
B|D|E|N|U
M|L|P|P|N
E|H|L|C|H
D|A|V|T|A
Karşılıklı Gol Yok|Both teams not to score|No marcan ambos|No Gol|Nicht beide treffen
#+ Gol|#+ goals|#+ goles|#+ gol|#+ Tore
Son #|Last #|Últimos #|Ultime #|Letzte #
# Alt: #%|Under #: #%|Menos de #: #%|Under #: #%|Unter #: #%
Şut, korner, kart ve hakem|Shots, corners, cards and referee|Tiros, córners, tarjetas y árbitro|Tiri, angoli, cartellini e arbitro|Schüsse, Ecken, Karten und Schiedsrichter
Maç başına ortalama (bu sezon).|Per-match average (this season).|Media por partido (esta temporada).|Media a partita (stagione).|Schnitt pro Spiel (diese Saison).
Tüm sayılar maç başına ortalama (bu sezon).|All figures are per-match averages (this season).|Todas las cifras son medias por partido.|Tutti i valori sono medie a partita.|Alle Werte sind Schnitte pro Spiel.
Beklenen şut (ev – dep)|Expected shots (home – away)|Tiros previstos (local – visitante)|Tiri previsti (casa – ospiti)|Erwartete Schüsse (Heim – Gast)
Beklenen isabetli şut (ev – dep)|Expected on target (home – away)|A puerta previstos (local – visitante)|In porta previsti (casa – ospiti)|Aufs Tor erwartet (Heim – Gast)
Maçta toplam şut / isabetli|Total shots / on target|Tiros totales / a puerta|Tiri totali / in porta|Schüsse gesamt / aufs Tor
Beklenen korner (ev – dep)|Expected corners (home – away)|Córners previstos (local – visitante)|Angoli previsti (casa – ospiti)|Erwartete Ecken (Heim – Gast)
Beklenen toplam korner|Expected total corners|Córners totales previstos|Angoli totali previsti|Erwartete Ecken gesamt
Korner üst # · # · # (yaklaşık)|Corners over {1} · {2} · {3} (approx.)|Córners más de {1} · {2} · {3} (aprox.)|Angoli over {1} · {2} · {3} (circa)|Ecken über {1} · {2} · {3} (ca.)
Maçın hakemi (atanan)|Match referee (appointed)|Árbitro (designado)|Arbitro (designato)|Schiedsrichter (angesetzt)
Maçın hakemi (açıklanınca seç)|Match referee (pick when announced)|Árbitro (elige al anunciarse)|Arbitro (scegli all'annuncio)|Schiedsrichter (nach Bekanntgabe wählen)
Hakem seç…|Choose referee…|Elige árbitro…|Scegli arbitro…|Schiedsrichter wählen…
Sarı kart / maç (lig ort. #)|Yellow / match (league avg. #)|Amarillas / partido (media #)|Gialli / partita (media #)|Gelb / Spiel (Ligaschnitt #)
Kırmızı kart / maç (lig ort. #)|Red / match (league avg. #)|Rojas / partido (media #)|Rossi / partita (media #)|Rot / Spiel (Ligaschnitt #)
Bu sezon yönettiği maç|Matches refereed this season|Partidos arbitrados|Partite arbitrate|Geleitete Spiele
Atanan hakem:|Appointed referee:|Árbitro designado:|Arbitro designato:|Angesetzter Schiedsrichter:
(bu sezon kart kaydı yok)|(no card record this season)|(sin registro de tarjetas)|(nessun dato sui cartellini)|(keine Kartendaten)
Şut atan / yediren|Shots for / against|Tiros a favor / en contra|Tiri fatti / subiti|Schüsse für / gegen
İsabetli atan / yediren|On target for / against|A puerta a favor / en contra|In porta fatti / subiti|Aufs Tor für / gegen
Korner kullanan / yediren|Corners for / against|Córners a favor / en contra|Angoli a favore / contro|Ecken für / gegen
Evde|Home|En casa|In casa|Heim
Dep.|Away|Fuera|Fuori|Ausw.
Sarı|Yellow|Amarillas|Gialli|Gelb
Kırmızı|Red|Rojas|Rossi|Rot
Bu takımlar için şut / korner / kart verisi yok (bu ligde kaynak yok).|No shot, corner or card data for these teams.|Sin datos de tiros, córners o tarjetas.|Nessun dato su tiri, angoli o cartellini.|Keine Schuss-, Ecken- oder Kartendaten.
Hücum/Savunma sütunu: o maçta takımın, rakibin gücüne göre|Attack/Defence columns: how many times|Columnas Ataque/Defensa: cuántas veces|Colonne Attacco/Difesa: quante volte|Spalten Angriff/Abwehr: wie viel mal
beklenenin kaç katı|the expected number|lo previsto|il previsto|so viele wie erwartet
gol attığı/yediği. Hücum >1 iyi, savunma <1 iyi. E = ev, D = deplasman; rakip yanındaki sayı onun genel gücü.|of goals were scored/conceded. Attack >1 good, defence <1 good. H = home, A = away.|se marcó/encajó. Ataque >1 bueno, defensa <1 bueno.|di gol segnati/subiti. Attacco >1 bene, difesa <1 bene.|Tore erzielt/kassiert. Angriff >1 gut, Abwehr <1 gut.
Maç verisi yok — tahmin lig ortalamasına dayanır.|No match data: prediction uses the league average.|Sin datos: se usa la media de la liga.|Nessun dato: si usa la media del campionato.|Keine Daten: Ligaschnitt.
`);

  // ülke adıyla başlayan lig adları
  const ULKE = { 'ABD': ['USA', 'EE. UU.', 'USA', 'USA'], 'Almanya': ['Germany', 'Alemania', 'Germania', 'Deutschland'], 'Arjantin': ['Argentina', 'Argentina', 'Argentina', 'Argentinien'], 'Avustralya': ['Australia', 'Australia', 'Australia', 'Australien'],
    'Belçika': ['Belgium', 'Bélgica', 'Belgio', 'Belgien'], 'Bolivya': ['Bolivia', 'Bolivia', 'Bolivia', 'Bolivien'], 'Brezilya': ['Brazil', 'Brasil', 'Brasile', 'Brasilien'], 'Çin': ['China', 'China', 'Cina', 'China'], 'Danimarka': ['Denmark', 'Dinamarca', 'Danimarca', 'Dänemark'],
    'Ekvador': ['Ecuador', 'Ecuador', 'Ecuador', 'Ecuador'], 'Fransa': ['France', 'Francia', 'Francia', 'Frankreich'], 'Güney Afrika': ['South Africa', 'Sudáfrica', 'Sudafrica', 'Südafrika'], 'Hindistan': ['India', 'India', 'India', 'Indien'], 'Hollanda': ['Netherlands', 'Países Bajos', 'Olanda', 'Niederlande'],
    'İngiltere': ['England', 'Inglaterra', 'Inghilterra', 'England'], 'İskoçya': ['Scotland', 'Escocia', 'Scozia', 'Schottland'], 'İspanya': ['Spain', 'España', 'Spagna', 'Spanien'], 'İsveç': ['Sweden', 'Suecia', 'Svezia', 'Schweden'], 'İtalya': ['Italy', 'Italia', 'Italia', 'Italien'],
    'Japonya': ['Japan', 'Japón', 'Giappone', 'Japan'], 'Kolombiya': ['Colombia', 'Colombia', 'Colombia', 'Kolumbien'], 'Meksika': ['Mexico', 'México', 'Messico', 'Mexiko'], 'Norveç': ['Norway', 'Noruega', 'Norvegia', 'Norwegen'], 'Paraguay': ['Paraguay', 'Paraguay', 'Paraguay', 'Paraguay'],
    'Peru': ['Peru', 'Perú', 'Perù', 'Peru'], 'Portekiz': ['Portugal', 'Portugal', 'Portogallo', 'Portugal'], 'Rusya': ['Russia', 'Rusia', 'Russia', 'Russland'], 'Şili': ['Chile', 'Chile', 'Cile', 'Chile'], 'Suudi': ['Saudi', 'Arabia Saudí', 'Arabia Saudita', 'Saudi'],
    'Türkiye': ['Turkey', 'Turquía', 'Turchia', 'Türkei'], 'Venezuela': ['Venezuela', 'Venezuela', 'Venezuela', 'Venezuela'], 'Yunanistan': ['Greece', 'Grecia', 'Grecia', 'Griechenland'] };
  const ulkeRe = new RegExp(`^(${Object.keys(ULKE).join('|')})(?: (.+))?$`);

  // içinde takım ya da kişi adı geçen cümleler; $1 olduğu gibi kalır, «1» çevrilir
  const KALIP = [
    [/^(.+) Süper Ligi?$/, ['«1» Super League', 'Superliga de «1»', 'Super League «1»', '«1» Super League']],
    [/^Güncelleme: (.+)\. Saatler Türkiye saati\. .+$/, ['Updated $1. Turkey time. Results and totals include overtime. Probabilities are estimates.', 'Actualizado $1. Hora de Turquía. Incluye prórroga. Las probabilidades son estimaciones.', 'Aggiornato $1. Ora turca. Include i supplementari. Le probabilità sono stime.', 'Stand $1. Türkische Zeit. Inklusive Verlängerung. Schätzwerte.']],
    [/^Güncelleme: (.+)\. Olasılıklar tahmindir, garanti değildir\.$/, ['Updated $1. Probabilities are estimates, not guarantees.', 'Actualizado $1. Las probabilidades son estimaciones, no garantías.', 'Aggiornato $1. Le probabilità sono stime, non garanzie.', 'Stand $1. Schätzwerte, keine Garantie.']],
    [/^Diğer olası skorlar: (.+)$/, ['Other likely scores: $1', 'Otros marcadores probables: $1', 'Altri risultati probabili: $1', 'Weitere Ergebnisse: $1']],
    [/^Satır: (.+) golü · Sütun: (.+) golü · hücreler % olasılık$/, ['Row: $1 goals · Column: $2 goals · cells are % probability', 'Fila: goles de $1 · Columna: goles de $2 · celdas en %', 'Riga: gol $1 · Colonna: gol $2 · celle in %', 'Zeile: Tore $1 · Spalte: Tore $2 · Felder in %']],
    [/^Beklenen goller maç kartlarındaki analizden alınır: .+ değerlendirilir\. (.+)$/, ['Expected goals come from the match-card analysis, combining recent goals and xG. $1', 'Los goles previstos salen del análisis de la tarjeta, con goles y xG recientes. $1', 'I gol previsti vengono dall\'analisi della scheda, con gol e xG recenti. $1', 'Erwartete Tore aus der Kartenanalyse mit aktuellen Toren und xG. $1']],
    [/^(\d+)G (\d+)B (\d+)M$/, ['$1W $2D $3L', '$1G $2E $3P', '$1V $2N $3P', '$1S $2U $3N']],
    [/^formu düşüşte: (.+)$/, ['form dropping: «1»', 'en baja forma: «1»', 'in calo: «1»', 'Formtief: «1»']],
    [/^Şampiyonlar Ligi(.*)$/, ['Champions League$1', 'Liga de Campeones$1', 'Champions League$1', 'Champions League$1']],
    [/^(.+) \((\d+)\. seviye\)$/, ['«1» (tier $2)', '«1» (nivel $2)', '«1» (livello $2)', '«1» (Liga $2)']],
    [/^(.+) için hakem adı veren ücretsiz kaynak yok\.$/, ['No free source names referees for $1.', 'No hay fuente gratuita de árbitros para $1.', 'Nessuna fonte gratuita di arbitri per $1.', 'Keine freie Schiedsrichterquelle für $1.']],
    [/^sayı · arka arkaya maç: (.+)$/, ['points · back-to-back: $1', 'puntos · partidos seguidos: $1', 'punti · back-to-back: $1', 'Punkte · Back-to-back: $1']],
    [/^Sol (.+), sağ (.+) · son (\d+) maçın ortalaması\.$/, ['Left $1, right $2 · average of last $3 games.', 'Izquierda $1, derecha $2 · media de los últimos $3.', 'Sinistra $1, destra $2 · media ultime $3.', 'Links $1, rechts $2 · Schnitt letzte $3.']],
    [/^Kırmızı kart cezalısı$/, ['Suspended (red card)', 'Sancionado (roja)', 'Squalificato (rosso)', 'Gesperrt (Rot)']],
  ];

  const bicim = (t) => {
    t = t.replace(/%\s?(\d+(?:[.,]\d+)?)/g, '$1%');
    return I === 0 ? t.replace(/(\d),(\d{1,2})(?!\d)/g, '$1.$2') : t;
  };
  const sozluk = (m) => {
    const sayilar = m.match(sayiRe) || [], c = S[m.replace(sayiRe, '#')];
    if (!c || c[I] == null) return null;
    let s = 0;
    return c[I].includes('{') ? c[I].replace(/\{(\d)\}/g, (_, n) => sayilar[n - 1]) : c[I].replace(/#/g, (x) => sayilar[s++] ?? x);
  };
  // m: kırpılmış metin; çevrilemezse aynen döner
  function cevir(m) {
    let y = sozluk(m);
    if (y != null) return y;
    // baştaki simge ve sondaki işaretler ayrılır
    const bas = m.match(/^(?:(?:\p{Extended_Pictographic}|[←·✓✗️\u20e3])\s*)+/u)?.[0] || '';
    const son = m.slice(bas.length).match(/(?:\s*(?:→|✓|✗|·))+$/u)?.[0] || '';
    if (bas || son) { const govde = m.slice(bas.length, m.length - son.length); return govde ? bas + cevir(govde) + son : m; }
    for (const [re, c] of KALIP) {
      const e = m.match(re);
      if (e) return c[I].replace(/«(\d)»/g, (_, n) => cevir(e[n])).replace(/\$(\d)/g, (_, n) => e[n]);
    }
    if (m.includes(' · ')) return m.split(' · ').map(cevir).join(' · ');
    const p = m.match(/^(.*\S) \((\d+)\)$/);
    if (p) return `${cevir(p[1])} (${p[2]})`;
    const u = m.match(ulkeRe);
    if (u) return ULKE[u[1]][I] + (u[2] ? ' ' + u[2] : '');
    if (m.includes(', ')) { const b = m.split(', '), c = b.map(cevir); if (c.some((x, i) => x !== b[i])) return c.join(', '); }
    const cumle = m.split(/(?<=\.) /);
    if (cumle.length > 1) return cumle.map(cevir).join(' ');
    return m;
  }
  window.skorxCevir = (t) => bicim(cevir(t));

  // ---------- ekrandaki yazılar ----------
  const islenen = new WeakMap(), ATLA = /^(SCRIPT|STYLE|TEXTAREA)$/;
  function metin(n) {
    const t = n.nodeValue;
    if (islenen.get(n) === t || ATLA.test(n.parentNode?.nodeName) || n.parentNode?.closest?.('.dil-sec, .logo')) return; // site adı çevrilmez
    const m = t.trim();
    const yeni = m ? t.replace(m, () => window.skorxCevir(m.replace(/\s+/g, ' '))) : t;
    islenen.set(n, yeni);
    if (yeni !== t) n.nodeValue = yeni;
  }
  const OZ = ['placeholder', 'title', 'aria-label'];
  function ozellik(el) {
    for (const a of OZ) {
      const v = el.getAttribute(a);
      if (!v) continue;
      const y = window.skorxCevir(v.trim());
      if (y !== v) el.setAttribute(a, y);
    }
  }
  function gez(kok) {
    if (kok.nodeType === 3) return metin(kok);
    if (kok.nodeType !== 1 || ATLA.test(kok.nodeName) || kok.classList.contains('dil-sec')) return;
    ozellik(kok);
    const w = document.createTreeWalker(kok, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    let n;
    while ((n = w.nextNode())) { if (n.nodeType === 3) metin(n); else ozellik(n); }
  }
  new MutationObserver((liste) => {
    for (const m of liste) {
      if (m.type === 'characterData') metin(m.target);
      else if (m.type === 'attributes') ozellik(m.target);
      else m.addedNodes.forEach(gez);
    }
  }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: OZ });
  gez(document.body);
  const sor = window.confirm.bind(window);
  window.confirm = (t) => sor(window.skorxCevir(t));
})();
