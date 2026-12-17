---
id: 0290
titel: Beim Leistungsprinzip zählt eine Rechnung nur mit dem Teil, der in das Abrechnungsjahr fällt, nach Tagen; Hausgeld und Messdienst fallen ungeteilt in das Jahr, in dem ihr Zeitraum endet
status: entschieden
datum: 2026-10-05
bereich: fachlogik
betrifft:
  - lib/abrechnung/zeit.ts
  - lib/server/abrechnung.ts
  - lib/server/pruefung.ts
  - lib/server/bestaetigen.ts
grundlage:
  - "BGH, Urteil vom 20.02.2008, VIII ZR 49/07 (Leistungs- und Abflussprinzip beide zulässig)"
  - "BGH, Urteil vom 30.04.2008, VIII ZR 240/07 (Heizkostenabrechnung mit abweichendem Zeitraum ganz in das Jahr, in dem sie endet)"
  - "§ 556 Abs. 3 BGB (Abrechnungszeitraum höchstens ein Jahr)"
verwandt: [0004, 0025, 0066, 0253, 0259]
ersetzt:
geprueft: nein
---

## Kontext

Beim Leistungsprinzip genügte es bisher, dass der Leistungszeitraum einer
Kostenzeile das Abrechnungsjahr berührt. Der Betrag ging dann voll ein. Eine
Gebäudeversicherung vom 01.07.2024 bis 30.06.2025 über 1.200 Euro stand
deshalb in der Abrechnung 2024 und in der Abrechnung 2025 mit je 1.200 Euro
(Issue #667, gemeldet aus Nicos Durchsicht vom 2026-10-05). Der Fall stand
seit ADR 0066 als offener Punkt dort, ohne Issue.

Dazu kam ein zweiter Fehler derselben Stelle: Berührte eine Zeile das Jahr,
zählte der ganze Beleg mit allen seinen Zeilen, auch denen aus einem anderen
Jahr.

Lasse am 2026-10-05: „das System sollte auf jeden Fall das Leistungsprinzip
können“, unabhängig davon, ob er es selbst benutzt; die doppelte Versicherung
„sollte gefixt werden“. Zu Messdienstabrechnungen: sie richten sich in der
Regel nach dem Wirtschaftsjahr des Objekts; als Rückfall das Jahr, in dem ihr
Zeitraum endet, wenn eine Recherche nichts anderes findet. Die Recherche
(`~/Documents/hausverwaltung-testlaeufe/2026-10-05-recherche-leistungsprinzip.md`,
nicht anwaltlich geprüft) stützt den Rückfall und hat die Annahme über das
Wirtschaftsjahr nicht belegt gefunden.

## Entscheidung

**Beim Leistungsprinzip zählt jede Kostenzeile nur mit dem Teil ihres
Betrags, der nach Tagen in das Abrechnungsjahr fällt.** Gezählt werden
Kalendertage, beide Enden eingeschlossen, der 29. Februar mit. Geteilt wird
über `anteil()` aus `geld.ts` und abgeschnitten; was dabei an Cent bleibt,
fällt in keine Abrechnung und trägt der Vermieter. Eine Zeile, deren
Leistungszeitraum das Jahr nicht berührt, zählt nicht, auch wenn eine andere
Zeile desselben Belegs es tut.

**Ausnahme: Hausgeld- und Messdienstabrechnungen werden nicht geteilt**, und
ebenso keine Zeile mit Beträgen je Einheit (`externe_abrechnung`). Sie fallen
ganz in **das Abrechnungsjahr, in dem ihr Zeitraum endet**.

Das Abflussprinzip bleibt unverändert.

## Begründung

**Warum nach Tagen.** Das Leistungsprinzip ordnet Kosten dem Zeitraum zu, in
dem die Leistung erbracht wurde. Eine Versicherung, ein Wartungsvertrag oder
eine Abgabe über zwölf Monate wird gleichmäßig über diese Zeit erbracht. Tage
sind dafür das feinste Maß, das ohne Annahme auskommt; der Rechenkern teilt
auch die Mietzeiten nach Tagen (ADR 0025).

**Warum abgeschnitten.** Wie bei jeder Teilung im System: aufgerundet könnten
die Teile zusammen mehr ergeben als die Rechnung, und dann zahlte ein Mieter
mehr als seinen Anteil (ADR 0004).

**Warum Hausgeld und Messdienst ungeteilt.** Ihre Beträge je Wohnung
stammen aus einer Ablesung oder Einzelabrechnung über ihren eigenen Zeitraum.
Nach Tagen geteilt passten sie nicht mehr zum Blatt, das der Mieter einsehen
kann, und eine Heizperiode trägt im Winter mehr als im Sommer — eine Teilung
nach Tagen verschöbe Kosten in die falsche Jahreszeit. Der BGH verlangt die
Umrechnung nicht (VIII ZR 240/07, Rn. 18) und hält abweichende Zeiträume für
zulässig.

**Warum das Jahr, in dem der Zeitraum endet.** So ist der vom BGH
entschiedene Fall gestellt: Heizperioden vom 01.08. bis 31.07. gingen ganz in
die Abrechnung des Kalenderjahrs, in dem sie endeten (VIII ZR 240/07, Rn. 5
und 16). Und das Jahr steht fest, sobald das Blatt vorliegt. Nach den meisten
Tagen fiele eine Heizperiode vom 01.07.2024 bis 30.06.2025 nach 2024 (184 zu
181 Tagen), und die Abrechnung 2024 könnte erst fertig werden, wenn das Blatt
im Sommer 2025 da ist.

## Verworfene Alternativen

**Nach Monaten teilen.** Lesbarer („6 von 12 Monaten“), aber ein
Leistungszeitraum beginnt nicht immer am Monatsersten, und dann braucht es
eine Regel für angefangene Monate. Tage brauchen keine.

**Den Rest der letzten Teilung zuschlagen, damit die Teile zusammen genau den
Rechnungsbetrag ergeben.** Dann trüge in einem Jahr ein Mieter einen Cent
mehr als seinen rechnerischen Anteil. Der Cent bleibt beim Vermieter, wie
überall.

**Auch Messdienstabrechnungen nach Tagen teilen.** Siehe oben: falsche
Jahreszeit, und die Beträge stimmten nicht mehr mit dem Beleg überein.

**Das Jahr mit den meisten Tagen, wie beim Abflussprinzip ohne
Zahlungsangabe (ADR 0253).** Eine Regel für beide Prinzipien wäre schöner.
Verworfen aus den beiden Gründen oben: der BGH-Fall nennt das Endjahr, und
die Mehrheitsregel kann eine Abrechnung bis in den Sommer des Folgejahrs
aufhalten. Ob ADR 0253 deshalb ebenfalls umgestellt werden soll, steht unter
Offene Punkte.

## Folgen

`anteilImZeitraum()` im Rechenkern (`lib/abrechnung/zeit.ts`) teilt einen
Betrag nach Tagen auf einen Zeitraum. `zeilenDerAbrechnung()` am Server gibt
beim Leistungsprinzip die geteilten Beträge zurück. Damit rechnen die
Abrechnung (`ladeUndRechne`) und die Summe der umlagefähigen Kosten in der
Entwurfsliste (`lib/server/pruefung.ts`, Issue #511) mit derselben Zahl.
`belegImAbrechnungszeitraum()` wendet die Ausnahme für Hausgeld und
Messdienst auch an, wo sie für die Sperre beim Bestätigen gebraucht wird.

Im Dokument an den Mieter steht der geteilte Betrag als Betrag der Zeile.
Der Abrechnungszeitraum steht im Kopf; Lasse am 2026-10-05: eine eigene
Angabe „anteilig x von y Tagen“ an der Zeile braucht es nicht.

Die alte Erfassung im Browser (`lib/rechnen.ts`) teilt nicht.

2026-10-18: Die Finanzen teilen beim Leistungsprinzip nach derselben Regel
(ADR 0398, Punkt 1), über dieselben Bausteine `belegImAbrechnungszeitraum` und
`zeilenNachLeistung`, nicht über `zeilenDerAbrechnung` (ADR 0259, ADR 0262).

2026-10-18: **Der abgeschnittene Cent geht in ein Jahr** (Lasse, Fragen 54
und 61; ADR 0398, Punkt 5). Wird eine Rechnung auf zwei Abrechnungsjahre
geteilt, geht der Cent, der nach dem Abschneiden beider Teile fehlt, in das
Jahr mit der niedrigeren Summe, bei Gleichstand in das frühere; bei mehr als
zwei Jahren je einer an die kleinsten Teile. Die Teile ergeben zusammen den
Rechnungsbetrag: die Versicherung über 1.200 € steht mit 604,93 € und
595,07 €. Gilt in Abrechnung und Finanzen, über `anteilImJahrOhneVerlust` in
`lib/abrechnung/zeit.ts`; `anteilImZeitraum` selbst schneidet weiter nur ab.
„Warum abgeschnitten“ gilt weiter für jeden Teil; der Satz der Begründung,
der eine Cent falle in keine Abrechnung, ist damit überholt. ADR 0025 bleibt
für die Verteilung innerhalb eines Jahres auf die Mieter. `RECHENSTAND`
2026-10-18.1.

## Offene Punkte

**Rechtlich ungeprüft.** Die Recherche hat drei BGH-Urteile im Volltext
gelesen. Dass beim Leistungsprinzip **nach Tagen** abgegrenzt wird, stützen
nur Praxisquellen (andere rechnen nach Monaten); eine Vorschrift dafür gibt es
nach der Recherche nicht. Nicht anwaltlich geprüft.

**ADR 0253 nimmt beim Abflussprinzip die meisten Tage.** Für dieselbe Art
Blatt gelten damit je nach Prinzip zwei Regeln. Ob sie angeglichen werden,
ist eine eigene Entscheidung.

**Wann das System beim Messdienst anhalten sollte, statt einzustellen.** Die
Recherche nennt vier Fälle: Zeitraum länger als zwölf Monate (VIII ZR 240/07
knüpft die Zulässigkeit daran, Rn. 15), getrennte Heizkostenvorauszahlungen im
Vertrag (Rn. 21 f.), Lücke oder Überschneidung zweier Messdienstzeiträume,
Mieterwechsel ohne Zwischenablesung. Nichts davon ist hier gebaut.

**Ein Mieter sieht 604,93 Euro, die Rechnung sagt 1.200 Euro.** Wer den Beleg
einsieht, muss die Teilung selbst nachvollziehen. Ob das reicht, zeigt der
erste Mieter, der nachfragt.

2026-10-05: **Heizkosten des Hausgelds neben einem Messdienst mit anderem
Zeitraum.** Läuft der Messdienst etwa von Mai bis April und das Hausgeld nach
Kalenderjahr, fällt in ein Jahr nur die Messdienstabrechnung, die dort endet.
Sie deckt die Heizzeile des Hausgelds nur zum Teil, die Heizzeile bleibt
stehen (ADR 0259), und Januar bis April zählen doppelt. Die Prüfung sagt das
mit dem Hinweis `heizkosten_teilweise_gedeckt`; gerechnet wird trotzdem. Vor
dieser Entscheidung zählten beim Leistungsprinzip beide Messdienstabrechnungen
voll im selben Jahr und die Heizzeile fiel weg, also zwei Heizperioden in
einer Abrechnung. Gefunden in der Durchsicht vom 2026-10-05.

2026-10-05: **Der Vergleich der Kostenarten mit dem Vorjahr**
(`vergleicheKostenarten` in `lib/server/pruefung.ts`) sucht weiter nach
Zeilen, die den Zeitraum berühren, auch bei Hausgeld und Messdienst. Er warnt
nur; eine Warnung zu viel ist möglich.
