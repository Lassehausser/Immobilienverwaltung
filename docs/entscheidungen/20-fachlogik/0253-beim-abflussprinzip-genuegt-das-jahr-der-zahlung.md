---
id: 0253
titel: Beim Abflussprinzip genügt das Jahr der Zahlung, das genaue Datum ist freiwillig, und ohne jede Angabe hält die Abrechnung an
status: ersetzt
datum: 2026-10-02
bereich: fachlogik
betrifft:
  - lib/abfluss.ts
  - lib/server/abrechnung.ts
  - lib/server/pruefung.ts
  - lib/server/finanzen.ts
  - lib/server/belegzahlung.ts
  - lib/server/bestaetigen.ts
  - lib/server/belege.ts
  - lib/rechnen.ts
  - lib/modell.ts
  - lib/vertrag.ts
  - app/api/belege/[id]/zahlung/route.ts
  - supabase/migrations/0077_bezahlt_im_jahr.sql
grundlage:
  - "BGH VIII ZR 49/07 und VIII ZR 27/07: Abflussprinzip zulässig (laut Zweitquellen, Volltext nicht gelesen)"
verwandt: [0045, 0070, 0122, 0259, 0260]
ersetzt:
geprueft: nein
---

## Kontext

Am 2026-10-02 hat Lasse den Belegupload mit den echten Unterlagen einer
Eigentumswohnung durchlaufen (Issue #582). Beide Objekte rechnen nach dem
Abflussprinzip ab: eine Rechnung fällt in das Abrechnungsjahr, in dem sie
bezahlt wurde.

Auf der Seite eines Belegs stand „Bezahlt am“ mit dem Satz „Pflicht bei diesem
Objekt.“. Lasse dazu, Notiz 7: Den Tag wisse er beim Hochladen nicht, und für
das Abflussprinzip sei nur wichtig, dass innerhalb der Abrechnungsperiode
bezahlt wurde. Das Feld solle auf keinen Fall Pflicht sein. Nachtrag: liegt
eine Rechnung in den letzten 45 Tagen der Periode, solle eine Warnung kommen,
dass gesondert zu prüfen ist, wann gezahlt wurde.

Die Durchsicht des Codes ergab drei Dinge.

**Die Pflicht gab es nirgends.** Der Satz stammte aus der alten
Erfassungsmaske (`offenePunkte` in `lib/modell.ts`). Weder die Liste der
offenen Punkte der Oberfläche noch der Server beim Bestätigen verlangten das
Datum.

**Die Regel stand an fünf Stellen in zwei Fassungen.** Die Berechnung
(`ladeUndRechne`) und die Finanzen nahmen ersatzweise das Rechnungsdatum; die
Liste der Entwürfe (`ladeEntwuerfe`) und die alte Maske nur das Zahlungsdatum.
Eine bestätigte Rechnung ohne Zahlungsdatum steckte damit in der Berechnung,
ohne dass die Liste sie einem Jahr zuordnete (Befund B-pruef-4). Der Rückfall
auf das Rechnungsdatum war in ADR 0122 als offener Punkt vermerkt: übernommen
und nicht entschieden.

**Der Haken in der Rechnungsliste speicherte nichts.** ADR 0070 hat ihn
vorgesehen, mit dem heutigen Tag als Vorbelegung. Er ging über das Bestätigen,
das bei einem ungeprüften Beleg nichts schrieb und einen geprüften mit
`bereits_bestaetigt` abwies (B8). Lasse am Bildschirm: der Haken ist nach ein
paar Millisekunden von selbst wieder weg.

ADR 0070 hat eine reine Ja/Nein-Angabe ohne Datum verworfen, weil sie die
Jahreszuordnung verlöre. Lasses Vorschlag ist keine solche: er nennt das Jahr.

## Entscheidung

**1. Gespeichert wird das Abrechnungsjahr der Zahlung, das Datum ist
freiwillig.** Der Vermieter sagt „bezahlt im Abrechnungsjahr …“
(`beleg.bezahlt_im_jahr`, Migration 0077). Das genaue Zahlungsdatum kann er
weiter angeben. Keines von beiden ist Pflicht, auch nicht beim
Abflussprinzip. Das Abrechnungsjahr heißt nach dem Jahr, in dem das
Wirtschaftsjahr des Objekts beginnt, wie überall im Projekt.

**2. Eine Regel an einer Stelle.** Beim Abflussprinzip fällt eine Rechnung in
das Abrechnungsjahr

1. ihres genauen Zahlungsdatums, wenn es da ist,
2. sonst in das angegebene Jahr,
3. sonst, bei einer **Hausgeld- oder Messdienstabrechnung**, in das
   Abrechnungsjahr ihres Leistungszeitraums,
4. sonst in das Jahr, in das ihr Rechnungsdatum fällt.

Der Leistungszeitraum ist bei einem bestätigten Beleg der seiner
Kostenzeilen, von der frühesten bis zur spätesten, und vorher der seiner
Lesung. **Reicht er über zwei Abrechnungsjahre, zählt das Jahr, in dem die
meisten seiner Tage liegen, bei Gleichstand das spätere.** Eine Heizperiode
vom 01.07.2024 bis 30.06.2025 hat 184 Tage in 2024 und 181 in 2025 und fällt
in 2024.

Die Regel steht rein in `lib/abfluss.ts`. Berechnung, Abrechnungsprüfung,
Liste der Entwürfe, Finanzen und die alte Maske fragen dort und nirgends sonst.

**3. Ohne jede Angabe hält die Abrechnung an.** Hat ein bestätigter
Kostenbeleg weder Zahlungsdatum noch Jahr noch Rechnungsdatum (und, bei
Hausgeld und Messdienst, keinen Leistungszeitraum), wird beim
Abflussprinzip nicht gerechnet. Die Prüfung nennt ihn
(`zahlungsangabe_fehlt`), nach dem Muster des ungeprüften Belegs aus ADR 0122.
Eine Unterlage über 0,00 € (ADR 0260) zählt nicht mit; sie trägt keine
Kostenzeile.

**4. Ein Hinweis in den letzten 45 Tagen.** Liegt beim Abflussprinzip das
Rechnungsdatum in den letzten 45 Tagen eines Abrechnungszeitraums und fehlt
das genaue Zahlungsdatum, nennt die Abrechnungsprüfung die Rechnung: genau
prüfen, wann bezahlt wurde. Ein Hinweis, keine Sperre. Er steht in der
Abrechnung, nicht auf der Rechnung. Gezählt wird einschließlich des letzten
Tages: bei einem Kalenderjahr sind es die 45 Tage vom 17.11. bis 31.12.

**5. Der Haken schreibt.** Jahr und Datum lassen sich setzen oder leeren, an
einem ungeprüften wie an einem bestätigten Beleg, ohne die Bestätigung zu
berühren (`POST /api/belege/[id]/zahlung`). Stehen Datum und Jahr da, muss
das Datum im Jahr liegen.

**Eine festgehaltene Abrechnung hält dagegen.** Gibt es für das Objekt eine
Abrechnung, die nicht mehr Entwurf ist, und betrifft ihr Zeitraum das
Abrechnungsjahr, in das der Beleg bisher fällt, oder das, in das er danach
fiele, wird nichts geschrieben (`bereits_freigegeben`). Für alle anderen
Jahre bleibt die Angabe änderbar.

**Angenommen wird ein Jahr von 2000 bis zum laufenden Jahr plus eins**,
ebenso das Kalenderjahr eines Zahlungsdatums. Das laufende Jahr bestimmt der
Server zur Laufzeit. Die Datenbank hält nur eine grobe Spanne (1900 bis 2100).

**6. Bei 0,00 € entfällt die Frage** (ADR 0260, unverändert).

## Begründung

Beim Abflussprinzip entscheidet allein, in welches Abrechnungsjahr die Zahlung
fällt. Der Tag ist dafür nur nahe der Grenze nötig, und genau dort setzt der
Hinweis aus Punkt 4 an. Wer den Tag verlangt, wo das Jahr genügt, bekommt
entweder ein erfundenes Datum oder ein leeres Feld. Ein erfundenes ist
schlechter als keines, weil ihm niemand ansieht, dass es geraten ist. Die
Vorbelegung mit dem heutigen Tag aus ADR 0070 war ein solches Datum.

Das Jahr behält, was ADR 0070 an der Ja/Nein-Angabe vermisst hat: die
Zuordnung zum Jahr. Eine im Februar bezahlte Dezemberrechnung bekommt
„bezahlt 2026“, und das ist dieselbe Auskunft wie das Datum, soweit das
Abflussprinzip sie braucht.

Der Rückfall auf das Rechnungsdatum (Punkt 2.4) ist Lasses Wahl vom
2026-10-02 („a, deine Empfehlung“). Die meisten Rechnungen werden in dem Jahr
bezahlt, in dem sie gestellt sind.

Hausgeld- und Messdienstabrechnungen sind die Ausnahme (Punkt 2.3, Lasse am
selben Tag: „ja, Empfehlung“). Sie werden nach dem Zeitraum gestellt, den sie
abrechnen: die Hausgeldabrechnung 2025 des Testlaufs am 20.06.2026, die
Messdienstabrechnung trägt gar kein Rechnungsdatum. Bezahlt sind die
Vorschüsse dafür im Zeitraum selbst. Nach dem Rechnungsdatum fiele die
Hausgeldabrechnung in 2026 und die Messdienstabrechnung in kein Jahr.

Über zwei Jahre zählen die meisten Tage, weil die Vorschüsse über den
Zeitraum verteilt gezahlt werden, die meisten also dort, wo die meisten Tage
liegen. Das Ende des Zeitraums wäre das Jahr, in dem die Abrechnung entsteht,
und damit fast wieder das Rechnungsdatum, das hier gerade nicht gelten soll.
Bei Gleichstand das spätere Jahr, in dem auch die Nachzahlung fällig wird. Die Berechnung hat ohnehin so gerechnet,
nur ohne Entscheidung und nicht an allen Stellen. Sie an allen Stellen gleich
zu machen ist der eigentliche Gewinn: eine Regel, die an zwei Stellen
verschieden steht, ist an einer falsch.

Ohne jedes Datum anzuhalten (Punkt 3) folgt aus derselben Linie wie ADR 0122:
unbekannt ist nicht null. Eine Rechnung, deren Jahr niemand kennt, kann in
dieses Jahr gehören. Lasse hat das Anhalten gewählt („3 Empfehlung“). Der
Ausweg ist kurz: das Jahr angeben.

Die Sperre nach der Freigabe folgt ADR 0054 und den beiden anderen
Schreibwegen an einem bestätigten Beleg (Bestätigung zurücknehmen, Position
ändern): Der Mieter hat das Dokument, und eine Rechnung, die danach still in
ein anderes Jahr wandert, ließe Dokument und Bestand auseinanderlaufen, ohne
dass es jemand merkt. Sie gilt je Jahr und nicht je Objekt, denn eine
freigegebene Abrechnung 2024 hat mit einer Rechnung von 2025 nichts zu tun,
und eine Sperre je Objekt hielte nach der ersten Freigabe jeden Haken an.
Durchsicht der Einreichung, Befund 1.

Die enge Spanne am Server fängt den Tippfehler ab, der sonst nirgends
auffiele: „2052“ statt „2025“ ist ein Jahr, also kein Hindernis, und die
Rechnung fiele still aus jeder Abrechnung (Durchsicht, Befund 2). Plus eins,
weil im Dezember schon Rechnungen für Januar bezahlt werden. Ab 2000, weil
das Produkt keine älteren Abrechnungen führt. Die Datenbank bleibt grob, weil
eine Grenze, die mit dem laufenden Jahr wächst, in einer Bedingung jedes Jahr
eine neue Migration bräuchte und bis dahin richtige Angaben abwiese.

## Verworfene Alternativen

**Das Datum als Pflicht beim Abflussprinzip**, wie es die alte Maske hielt.
Verworfen aus dem Grund oben: es erzwingt eine Angabe, die der Vermieter nicht
hat, und belohnt das Raten.

**Ohne Angabe gilt die Rechnung als nicht im Zeitraum**, wie die Liste der
Entwürfe es tat. Dann fällt eine Rechnung still aus jeder Abrechnung heraus,
und niemand sieht es. Das ist der Fall, den ADR 0122 für den ungeprüften
Beleg ausgeschlossen hat.

**Ohne Angabe immer anhalten, auch mit Rechnungsdatum.** Strenger, und bei
jedem Beleg ohne Haken eine Sperre. Lasse hat den Rückfall auf das
Rechnungsdatum gewählt; angehalten wird nur, wenn auch das fehlt.

**Ein Zeitraum „bezahlt vom … bis …“ statt eines Jahres.** So hatte Lasse es
in Notiz 7 zuerst beschrieben. Das Abrechnungsjahr ist derselbe Zeitraum mit
einer Zahl statt zwei Daten, und es bleibt richtig, wenn sich der Zeitraum
ändert.

**Bei Hausgeld und Messdienst das Ende des Leistungszeitraums.** Einfacher,
aber bei einer Heizperiode bis zum 30.06. fiele das ganze Jahr in das Jahr
mit dem kleineren Teil der Vorschüsse. Siehe Begründung.

**Die Warnung auf der Rechnung statt in der Abrechnung.** Beim Hochladen weiß
der Vermieter es nicht besser als vorher. Beim Erstellen der Abrechnung prüft
er ohnehin, und dort kommt später auch der Abgleich mit der Bank hin.

## Folgen

- `lib/abfluss.ts` trägt die Regel (`abflussstelle`, `abflussjahr`,
  `faelltInDenZeitraum`, für Hausgeld und Messdienst `jahrDesZeitraums`,
  `leistungszeitraumDerZeilen`, `leistungszeitraumDerLesung`), den Hinweis
  (`zahlungNaheZeitraumende`, 45 Tage einschließlich des letzten Tages, bei
  einem Kalenderjahr also ab dem 17. November) und das Schreiben (`neueZahlungsangabe`: fehlt ein Feld,
  bleibt das gespeicherte, null leert es, ein Datum muss im Jahr liegen).
- `ladeUndRechne` nimmt die Regel für bestätigte und für ungeprüfte Belege,
  meldet `zahlungsangabe_fehlt` und nennt den Hinweis unter
  `hinweise_abrechnung` (Art `zahlung_nahe_zeitraumende`, mit Satz), auch
  wenn nicht gerechnet wird. Für ungeprüfte Hausgeld- und
  Messdienstabrechnungen liest es dafür die jüngste Lesung. `ladePruefung`
  reicht beides durch, `ladeEntwuerfe`
  ordnet Jahre und Zeilen nach derselben Regel; ein Beleg ohne Kostenzeile
  bringt dort kein Jahr mehr mit. Die Finanzen zählen nach derselben Regel.
- `lib/rechnen.ts` (alte Maske) nimmt dieselbe Regel ohne Jahr, und
  `offenePunkte` in `lib/modell.ts` verlangt das Zahlungsdatum nicht mehr.
- `bestaetigeBeleg` nimmt `bezahlt_im_jahr` an. Ein fehlendes Feld lässt den
  gespeicherten Wert stehen, statt ihn zu leeren; ein Datum außerhalb des
  Jahres ist ein Mangel.
- Die Belegliste liefert `bezahlt_im_jahr` und `abflussjahr`, das Jahr nach
  der Regel. Ohne eigene Angabe ist das das Jahr des Leistungszeitraums
  (Hausgeld, Messdienst) oder des Rechnungsdatums, also die Vorbelegung für
  „bezahlt im Abrechnungsjahr …“, ohne dass die Oberfläche rechnet.
- Was die Oberfläche anbinden muss (der Haken mit Jahr, der Satz „Pflicht bei
  diesem Objekt.“, der Haken unter „Alle“, Sätze für Hindernis und Hinweis),
  steht in der Einreichung unter „Für Nico“ und in #582.
- ADR 0070 bleibt `entschieden`: ihre Entscheidung, dass der Zahlungsstand
  eine Angabe des Vermieters ist und Bankdaten ihn füllen und nicht ersetzen,
  gilt unverändert. Ersetzt sind dort die Vorbelegung des heutigen Tages und
  die Lesart, die Angabe sei ein Datum; das steht dort unter Folgen. Eine ADR
  gilt ganz oder ist ersetzt, und ein „teilweise ersetzt“ gibt es nicht
  (ADR 0097).
- `setzeBelegzahlung` liest dafür die Stände des Objekts, die nicht mehr
  Entwurf sind; wie die anderen Schreibwege zählt dabei auch ein Stand mit
  `ersetzt`. `neueZahlungsangabe` bekommt das laufende Jahr vom Aufrufer
  (`laufendesJahrJetzt()`), damit `lib/abfluss.ts` keine Uhr liest.
- Entscheidung und Code stehen in derselben Einreichung, als Ausnahme von
  `ABLAUF.md` („Eine Einreichung mit einer Entscheidung enthält keinen
  Code“), die Lasse am 2026-10-02 für diese Runde festgelegt hat.
- 2026-10-05: Die Sperre nach der Freigabe aus Punkt 5 („Eine festgehaltene
  Abrechnung hält dagegen“) gilt nicht mehr. Die Zahlungsangabe lässt sich
  immer ändern, und die Antwort nennt die freigegebenen Fassungen, die der
  Wechsel des Jahres trifft. Ersetzt durch ADR 0287, Issue #674. Der Rest von
  Punkt 5 und diese Entscheidung im Übrigen gelten unverändert.

## Offene Punkte

- **Abschläge über zwei Jahre** (#583): die Wasserrechnung des Testlaufs
  rechnet Abschläge aus 2025 und 2026 ab. In welches Jahr sie gehört, ist
  Rechtsfrage und ungeprüft; ohne Angabe fällt sie nach ihrem Rechnungsdatum
  in 2026. Dafür ist nichts gebaut.
- **Weitere Arten, die nach ihrem Zeitraum gestellt werden**, etwa eine
  Endabrechnung des Versorgers, fallen ohne Angabe weiter nach ihrem
  Rechnungsdatum. Ob die Liste aus Punkt 2.3 wächst, ist nicht entschieden.
- **Der Abgleich mit der Bank** (ADR 0070, P4) kommt später, einmal beim
  Erstellen der Abrechnung. Die Bankanbindung ist nicht gebaut.
- **Ein Hinweis auf ein ausdrücklich angegebenes Datum außerhalb des
  Zeitraums** (ADR 0070, Offene Punkte) ist nicht gebaut. Der 45-Tage-Hinweis
  misst am Rechnungsdatum, nicht am Zahlungsdatum.
- **Ein Stand mit `ersetzt` sperrt weiter**, wie beim Zurücknehmen einer
  Bestätigung und beim Ändern einer Position. Ob er nach dem Ersetzen
  freigeben soll, ist für alle drei Wege gemeinsam zu entscheiden.
- **Die Finanzen** zählen eine Rechnung ohne jede Angabe nirgends, ohne
  Hinweis. Angehalten wird nur die Abrechnung.
- Ob die Abfluss-Einordnung einzelner Kostenarten richtig ist, etwa der
  Heizkosten nach Verbrauch statt nach Zahlung, ist Rechtsfrage und
  ungeprüft (#583).
- [x] 2026-10-05: Ob ein Stand mit `ersetzt` weiter sperrt, ist mit ADR 0287
  entschieden: es sperrt keiner mehr, an keinem der Schreibwege.
