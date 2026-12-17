---
id: 0355
titel: Beim Abflussprinzip wird nach dem Monat der Zahlung gefragt und nicht nach dem Abrechnungsjahr, eine Rechnung, die nach ihrem Rechnungsdatum in ein anderes Jahr fällt, wird genannt, und die Vollständigkeitsprüfung zählt nach derselben Regel wie die Abrechnung
status: entschieden
datum: 2026-10-14
bereich: fachlogik
betrifft:
  - lib/abfluss.ts
  - lib/server/abrechnung.ts
  - lib/server/pruefung.ts
  - lib/server/finanzen.ts
  - lib/server/belegzahlung.ts
  - lib/server/bestaetigen.ts
  - lib/server/belege.ts
  - lib/vertrag.ts
  - app/api/belege/[id]/zahlung/route.ts
grundlage:
  - "BGH VIII ZR 49/07 und VIII ZR 27/07: Abflussprinzip zulässig (laut Zweitquellen, Volltext nicht gelesen)"
verwandt: [0070, 0122, 0260, 0287, 0290, 0352, 0353]
ersetzt: 0253
geprueft: nein
---

## Kontext

Am 2026-10-12 hat Lasse die Betriebskostenabrechnung 01.08.2025–31.07.2026
eines Hauses mit drei Wohnungen erstellt, das nach dem Abflussprinzip
abrechnet (Issue #1034). Drei Dinge passten nicht.

**Der Bescheid der Stadt fehlte, und nichts sagte es.** Der Jahresbescheid über
Grundsteuer, Niederschlagswasser und Abfall ist vom 08.01.2025 und lautet auf
1.850,67 €. Er wird in Raten gezahlt, die in zwei Abrechnungsjahre fallen. Ohne
Zahlungsangabe fiel er nach seinem Rechnungsdatum (ADR 0253, Punkt 2.4) in das
Abrechnungsjahr 2024/2025 und stand in keiner Zeile der Abrechnung. Schritt 1
zeigte dabei „Alle erwarteten Kostenarten sind belegt“: die
Vollständigkeitsprüfung fragte, ob der **Leistungszeitraum** einer Kostenzeile
das Jahr berührt, nicht, ob der Beleg nach der Regel der Abrechnung in das
Jahr zählt. Die Zeilen des Bescheids (Leistung 2025) berühren beide Jahre und
standen deshalb im Vergleich in beiden.

**Der Hinweis „letzte 45 Tage“ ließ sich nicht beantworten.** Die
Jahresrechnung des Stromversorgers vom 31.07.2026 nennt Verbrauch und
gezahlte Abschläge; einen Zahltag der Rechnung gibt es nicht. Der Hinweis
verschwindet nach ADR 0253, Punkt 4, nur mit einem genauen Zahlungsdatum, ein
angegebenes Jahr hebt ihn ausdrücklich nicht auf.

**Das Jahr in der Frage war ein Kalenderjahr.** Beim Schornsteinfeger
(Rechnung vom 16.04.2026) fragte die Seite „Bezahlt im Abrechnungsjahr 2026“.
Das Haus rechnet 08/2025 bis 07/2026, die Rechnung gehört in das
Abrechnungsjahr 2025. Der Server rechnet das vorbelegte Jahr mit dem
Kalenderjahr, solange der Beleg kein Haus hat.

Lasse hat am 2026-10-13 entschieden, dass das Haus beim Abflussprinzip bleibt
(„Abfluss dass muss möglich sein“). Für die Abschläge des Stroms gilt die
Jahresrechnung, 683,08 € („683,08 Jahresrechnung (Empfohlen)“).

Der Vorschlag im Issue war eine Liste der Zahlungen je Rechnung, mit Datum und
Betrag, und eine Aufteilung des Belegs nach dem Anteil der Zahlungen im Jahr.
Lasse am 2026-10-14 dazu: „Grundsätzlich macht das das Produkt ziemlich
komplex. Es ist wahrscheinlich regulatorisch die eichtige Praxis aber super
zeitaufwendig für den NUtzer.“ Auf die Einschätzung, dass der Schaden im Lauf
das stille Fehlen war und nicht die fehlende Rate, hat er die kleinere Fassung
angenommen („ok“).

Zum Jahr in der Frage, ebenfalls am 2026-10-14: „ich glaube wir müssen die
Monate dazunehmen der vermieter kennt die cutoff daten nicht“, und auf die
Rückfrage: „Ich habe sorge dass wenn man den nutzer fragt wurde die Rechnung
in 2025/2026 bezahlt dass er nicht weiß ob die Abrechnungszeitraum im Juni,
Juli oder August beginnt und er deshalb nicht einordenen kann was er
bestätigt.“ Dem Vorschlag „In welchem Monat bezahlt?“, das System ordnet zu
und schreibt den Zeitraum aus, hat er zugestimmt („ja“).

Diese Entscheidung ersetzt ADR 0253. Was dort galt und hier nicht geändert
wird, steht unten noch einmal, damit diese Entscheidung allein gilt; eine
Entscheidung gilt ganz oder ist ersetzt (ADR 0097).

## Entscheidung

**1. Gefragt wird der Monat der Zahlung, nicht das Abrechnungsjahr.** Der
Vermieter sagt „bezahlt im …“ und wählt einen Monat mit Jahr, etwa „August
2025“. Das genaue Zahlungsdatum kann er weiter angeben. Keines von beiden ist
Pflicht, auch nicht beim Abflussprinzip.

- **Der Server ordnet den Monat dem Abrechnungsjahr zu**, nach dem
  Abrechnungsjahr des Hauses. Die Oberfläche rechnet nicht (ADR 0045). Zur
  Frage liefert der Server die wählbaren Monate je mit dem
  Abrechnungszeitraum, in den sie fallen, und zur gegebenen Antwort diesen
  Zeitraum ausgeschrieben, mit beiden Daten („01.08.2025–31.07.2026“), nie das
  Jahr allein.
- **Kein Monat wird vorbelegt.** Gezeigt wird, wohin die Rechnung ohne Angabe
  fällt, nach der Regel aus Punkt 2, mit dem Zeitraum ausgeschrieben. Eine
  vorbelegte Antwort wäre eine geratene, und ihr sähe niemand an, dass sie
  geraten ist.
- **Der Grenzmonat.** Beginnt das Abrechnungsjahr eines Hauses nicht am
  Ersten eines Monats, liegt ein Monat in zwei Abrechnungsjahren. Für diesen
  einen Monat reicht der Monat nicht; der Server sagt das, und gefragt wird
  nach dem Tag.
- **Ein gespeichertes Jahr gilt weiter.** Das Abrechnungsjahr der Zahlung
  (`bezahlt_im_jahr`, ADR 0253) wird nicht mehr gefragt. Wo es gespeichert
  ist, zählt es wie bisher, und der Server nimmt es an, bis die Seite den Monat
  fragt.

**2. Eine Regel an einer Stelle.** Beim Abflussprinzip fällt eine Rechnung in
das Abrechnungsjahr

1. ihres genauen Zahlungsdatums, wenn es da ist,
2. sonst ihres Zahlungsmonats,
3. sonst des gespeicherten Jahres,
4. sonst, bei einer **Hausgeld- oder Messdienstabrechnung**, in das
   Abrechnungsjahr ihres Leistungszeitraums,
5. sonst in das Jahr, in das ihr Rechnungsdatum fällt.

Der Leistungszeitraum ist bei einem bestätigten Beleg der seiner
Kostenzeilen, von der frühesten bis zur spätesten, und vorher der seiner
Lesung. Reicht er über zwei Abrechnungsjahre, zählt das Jahr, in dem die
meisten seiner Tage liegen, bei Gleichstand das spätere (unverändert aus
ADR 0253).

Die Regel steht rein in `lib/abfluss.ts`. Berechnung, Abrechnungsprüfung,
Vollständigkeitsprüfung, Liste der Entwürfe, Belegliste und Finanzen fragen
dort und nirgends sonst.

**3. Ohne jede Angabe hält die Abrechnung an** (unverändert aus ADR 0253).
Hat ein bestätigter Kostenbeleg weder Zahlungsdatum noch Monat noch Jahr noch
Rechnungsdatum (und, bei Hausgeld und Messdienst, keinen Leistungszeitraum),
wird beim Abflussprinzip nicht gerechnet. Die Prüfung nennt ihn
(`zahlungsangabe_fehlt`). Eine Unterlage über 0,00 € zählt nicht mit.

**4. Der Hinweis in den letzten 45 Tagen geht auch mit dem Monat weg.** Liegt
beim Abflussprinzip das Rechnungsdatum in den letzten 45 Tagen eines
Abrechnungszeitraums, nennt die Abrechnungsprüfung die Rechnung, bis ein
Zahlungsdatum oder ein Zahlungsmonat angegeben ist. Der Grenzmonat aus
Punkt 1 hebt ihn nicht auf. Ein gespeichertes Jahr hebt ihn weiter nicht auf.
Ein Hinweis, keine Sperre, und er steht nur im Schritt Prüfen. Gezählt wird
einschließlich des letzten Tages.

**5. Neu: Eine Rechnung, die nach ihrem Rechnungsdatum in ein anderes Jahr
fällt, wird genannt.** Beim Abflussprinzip nennt die Abrechnungsprüfung einen
bestätigten Kostenbeleg, wenn

- er weder Zahlungsdatum noch Zahlungsmonat noch Jahr trägt, also nach
  seinem Rechnungsdatum eingeordnet ist (Punkt 2.5),
- er dadurch in ein anderes Abrechnungsjahr fällt als das der Abrechnung,
- und mindestens eine seiner Kostenzeilen einen Leistungszeitraum hat, der den
  Zeitraum der Abrechnung berührt.

Der Hinweis nennt Lieferant, Rechnungsbetrag und den Abrechnungszeitraum, in
den die Rechnung fällt, ausgeschrieben, und führt zur Rechnung, wo der Monat
der Zahlung einzutragen ist. Er hält nichts an. Hausgeld- und
Messdienstabrechnungen fallen nach ihrem Zeitraum (Punkt 2.4) und lösen ihn
nicht aus: dort ordnet die Regel schon nach dem Zeitraum, und der Hinweis
wiederholte sie nur.

**6. Neu: Die Vollständigkeitsprüfung zählt nach derselben Regel wie die
Abrechnung.** Eine Kostenart gilt im Vergleich mit dem Vorjahr nur dann als
belegt, wenn ein Beleg dieser Kostenart nach der Regel der Abrechnung in das
Jahr zählt: beim Abflussprinzip nach Punkt 2, beim Leistungsprinzip mit Tagen
seines Leistungszeitraums im Jahr (ADR 0290). Das gilt für das Jahr der
Abrechnung und für das Vorjahr, gegen das verglichen wird. Dass ein
Leistungszeitraum das Fenster berührt, reicht nicht mehr.

**7. Datum, Monat und Jahr lassen sich setzen und leeren,** an einem
ungeprüften wie an einem bestätigten Beleg, ohne die Bestätigung zu berühren
(`POST /api/belege/[id]/zahlung`). Steht ein Datum da, muss es im Monat und im
Jahr liegen, die daneben stehen. Eine freigegebene Abrechnung hält das nicht
auf; die Antwort nennt die freigegebenen Fassungen, die der Wechsel trifft
(ADR 0287). Angenommen wird ein Monat von Januar 2000 bis Dezember des
laufenden Jahres plus eins; das laufende Jahr bestimmt der Server zur
Laufzeit.

**8. Beim Leistungsprinzip wird nicht gefragt.** Die Zahlungsangabe wirkt dort
auf keine Abrechnung. Der Server liefert zum Beleg, ob die Frage gestellt
wird; ohne bekanntes Prinzip des Hauses (ADR 0353) wird gefragt.

**9. Bei 0,00 € entfällt die Frage** (ADR 0260, unverändert).

## Begründung

Der Monat ist eine Angabe, die der Vermieter hat: er weiß, wann er gezahlt hat,
oder sieht es auf dem Kontoauszug. Das Abrechnungsjahr ist eine Angabe über
sein Haus, die er beim Bezahlen einer Rechnung nicht im Kopf hat. Fragt die
Seite „bezahlt im Abrechnungsjahr 2025/2026“, muss er erst wissen, wann dieses
Jahr beginnt, um zu wissen, was er bestätigt. Fragt sie nach dem Monat, ordnet
das System zu, und der ausgeschriebene Zeitraum zeigt, was daraus folgt. Der
Monat hängt außerdem nicht am Haus: eine Antwort auf einer Rechnung, die noch
keinem Haus zugeordnet ist, bleibt richtig, wenn das Haus feststeht.

Der Monat genügt, wo das Jahr nach ADR 0253 genügt hat, und er genügt auch
dort, wo das Jahr nicht genügt hat: an der Grenze. Deshalb hebt er den
45-Tage-Hinweis auf, das Jahr aber nicht. Nur ein Abrechnungsjahr, das mitten
im Monat beginnt, braucht im Grenzmonat den Tag.

Der Hinweis aus Punkt 5 und die Prüfung aus Punkt 6 setzen am eigentlichen
Schaden des Laufs an: 1.850,67 € fehlten, und die Prüfung, auf die sich der
Vermieter verlässt, meldete das Gegenteil. Beide kosten den Vermieter keine
Eingabe. Sie warnen, wo die Einordnung nach dem Rechnungsdatum und der
Zeitraum der Leistung auseinanderlaufen, und lassen ihn dort nachtragen, wo es
darauf ankommt. Dieselbe Regel für Abrechnung und Prüfung folgt dem Grundsatz
aus ADR 0253: eine Regel, die an zwei Stellen verschieden steht, ist an einer
falsch.

Eine Rechnung in Raten über zwei Abrechnungsjahre fällt damit weiter ganz in
ein Jahr. Bei einem Bescheid, der jedes Jahr kommt, zählt so in jedem
Abrechnungsjahr ein Bescheid. Der Unterschied zur genauen Aufteilung nach Raten
ist die Abweichung zwischen zwei Bescheiden, nicht ein ganzer Bescheid.

## Verworfene Alternativen

**Eine Liste der Zahlungen je Rechnung, mit Datum und Betrag, und die
Aufteilung des Belegs nach dem Anteil der Zahlungen im Jahr.** Die genauere
Abbildung, und der Vorschlag im Issue. Verworfen von Lasse am 2026-10-14 als zu
zeitaufwendig: jedes Jahr vier Raten je Bescheid von Hand, für eine Genauigkeit
von wenigen Euro. Sie lohnt sich, wenn die Bankanbindung die Zahlungen selbst
liefert (ADR 0070); dann ist sie ein eigener Wunsch.

**Weiter nach dem Abrechnungsjahr fragen, mit „2025/2026“ statt „2025“.**
Besser als die Zahl allein, aber der Vermieter muss weiter wissen, wo das Jahr
beginnt. Das war Lasses Einwand.

**Den Monat aus dem Rechnungsdatum vorbelegen.** Das wäre die Antwort, die die
Regel ohnehin annimmt, nur als Antwort des Vermieters ausgegeben. Eine
vorbelegte, unbestätigte Angabe ist das, was ADR 0253 an der Vorbelegung mit
dem heutigen Tag verworfen hat.

**Monat und Jahr nebeneinander fragen.** Zwei Fragen für dieselbe Auskunft, die
sich widersprechen können.

**Den Hinweis aus Punkt 5 auch bei Hausgeld und Messdienst.** Bei einer
Heizperiode über zwei Jahre käme er in jedem Jahr, das sie berührt, obwohl die
Regel die Abrechnung schon nach dem Zeitraum einordnet.

**Den Hinweis aus Punkt 5 als Sperre.** Die meisten Rechnungen werden in dem
Jahr bezahlt, in dem sie gestellt sind (ADR 0253); eine Sperre hielte jede
Rechnung an, deren Leistung über die Jahresgrenze reicht.

## Folgen

- `lib/abfluss.ts` nimmt den Zahlungsmonat in die Regel und in den 45-Tage-
  Hinweis auf, liefert die wählbaren Monate mit ihrem Zeitraum und erkennt den
  Grenzmonat. Der Hinweis aus Punkt 5 steht unter `hinweise_abrechnung` mit
  eigener Art.
- Der Monat braucht eine Spalte am Beleg (Migration). Keine neue Tabelle.
- Die Vollständigkeitsprüfung (`vergleicheKostenarten`) bekommt je Beleg die
  Einordnung der Abrechnung statt der Leistungszeiträume.
- Die Belegliste liefert das Jahr der Regel mit dem Haus, das der Beleg hat
  oder für das er vorbelegt ist (ADR 0352), und nicht mehr mit dem
  Kalenderjahr, solange er keines hat.
- Die Frage, die Monatsauswahl und der ausgeschriebene Zeitraum sind
  Oberfläche (Nico, Issue #1034). Texte nur als Platzhalter, der Wortlaut geht
  über die Meldungsdurchsicht (ADR 0334).
- Im lokalen Testfall ändert sich der Ablauf C5: statt „Bezahlt im
  Abrechnungsjahr 2025/2026“ steht die Frage nach dem Monat, und unter der
  Antwort der Zeitraum ausgeschrieben (Lasse, 2026-10-14).
- ADR 0253 steht auf `ersetzt`.
- Entscheidung und Code kommen in getrennten Einreichungen (`ABLAUF.md`).
- 2026-10-14: „Berührt“ in Punkt 5 heißt: der Leistungszeitraum einer
  Kostenzeile liegt **mindestens 30 Tage** im Zeitraum der Abrechnung. Die
  Jahresrechnung des Stroms (31.07.2025 bis 30.07.2026) berührt das Jahr
  2024/2025 an einem Tag und hätte dort den Hinweis ausgelöst, für eine
  Rechnung, die dorthin nicht gehört; der Bescheid der Stadt liegt mit 153
  Tagen im Jahr 2025/2026 weit darüber. Beim Bau gefunden, Lasse auf den
  Vorschlag: „ja zu 30“.

## Offene Punkte

- **Raten und Abschläge über zwei Jahre** (#583): eine Rechnung fällt ganz in
  ein Jahr. Ob das beim Abflussprinzip so zulässig ist, ist Rechtsfrage und
  ungeprüft. Die Liste der Zahlungen kommt als eigener Wunsch mit der
  Bankanbindung.
- **Weitere Arten, die nach ihrem Zeitraum gestellt werden**, etwa eine
  Endabrechnung des Versorgers, fallen ohne Angabe weiter nach ihrem
  Rechnungsdatum (aus ADR 0253 übernommen).
- **Der Abgleich mit der Bank** (ADR 0070, P4) kommt später. Die Bankanbindung
  ist nicht gebaut.
- **Ein Hinweis auf ein ausdrücklich angegebenes Datum oder einen Monat
  außerhalb des Zeitraums** ist nicht gebaut.
- **Die Finanzen** zählen eine Rechnung ohne jede Angabe nirgends, ohne
  Hinweis. Angehalten wird nur die Abrechnung.
- Ob die Abfluss-Einordnung einzelner Kostenarten richtig ist, etwa der
  Heizkosten nach Verbrauch statt nach Zahlung, ist Rechtsfrage und
  ungeprüft (#583).
