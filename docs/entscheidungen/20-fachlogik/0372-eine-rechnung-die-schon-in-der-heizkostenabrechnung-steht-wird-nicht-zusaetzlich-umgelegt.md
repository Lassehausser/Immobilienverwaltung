---
id: 0372
titel: Steht eine Rechnung schon als Posten in der Heizkostenabrechnung des Messdienstes, geht sie nicht zusätzlich in die Betriebskostenabrechnung ein; der Vermieter sieht es und kann sie doch umlegen
status: ersetzt
datum: 2026-10-15
bereich: fachlogik
betrifft:
  - lib/heizkostenvorrang.ts
  - lib/beleg/messdienst-schema.json
  - lib/beleg/zuordnung-worte.json
  - lib/server/abrechnung.ts
  - lib/server/pruefung.ts
  - lib/server/belege.ts
  - lib/vertrag.ts
grundlage: []
verwandt: [0130, 0259, 0290, 0301, 0334, 0360, 0365]
ersetzt:
geprueft: entfaellt
---

## Kontext

In der Abrechnung 01.08.2025–31.07.2026 des Testhauses (Lauf vom 2026-10-12)
war die Rechnung des Schornsteinfegers über 140,25 € als eigene Rechnung
übernommen und nach Wohnfläche umgelegt. Dieselben 140,25 € standen schon in
der Heizkostenabrechnung des Messdienstes, Seite 3, unter den Heiznebenkosten
(„Kaminfeger … 16.04.26 140,25 €“), und waren dort in die Heizkosten je
Wohnung eingerechnet. Die Mieter hätten den Schornsteinfeger zweimal bezahlt.
Gefunden hat es Claude beim Abgleich mit der Objego-Abrechnung, nicht das
System (Issues #1066 und #1099, dieses als Doppel geschlossen). Mit dem
Schornsteinfeger heraus stimmte die ganze Abrechnung auf den Cent
(Nachprüfung vom 2026-10-14).

Dieselbe Art Doppelung ist für zwei andere Wege schon entschieden: die
Heizkostenzeile einer Hausgeldabrechnung neben dem Messdienst (ADR 0259: der
Messdienst hat Vorrang, die Zeile wird mit Hinweis ausgelassen) und der
Abrechnungsdienst im Hausgeld (ADR 0360: ein Vorschlag „Nicht umlegen“, die
Antwort gibt der Vermieter).

Lasse hat am 2026-10-15 entschieden:

- Frage 15, ob ausgelassen oder vorgeschlagen wird: „weg A“, also wie ADR 0259.
- Frage 16, woran erkannt wird: „Am Betrag und an dem Namen der Kosten …
  Das Datum kann abweichen, die Abrechnung des Messdienstes kann später kommen
  als die des Schornsteinfegers.“
- Frage 21, ein Knopf „Doch umlegen“ für den Fall, dass das System sich irrt:
  „ja der Knopf darf nur so heißen, wenn er zum Hinweistext passt“.
- Frage 22, auch die Summe mehrerer Rechnungen derselben Kostenart
  vergleichen, wenn der Messdienst sie zu einem Posten zusammenfasst: „ja“.
- Frage 17, ob auch alte Abrechnungen auf dieselbe Doppelung geprüft werden:
  „Nein“.

## Entscheidung

**Steht eine übernommene Rechnung desselben Hauses schon als Posten in einer
Messdienstabrechnung, die in dieser Abrechnung zählt, geht sie nicht
zusätzlich in die Betriebskostenabrechnung ein. Erkannt wird sie an der
Kostenart und am Betrag auf den Cent. Der Vermieter sieht es, an der Rechnung
und in der Abrechnung, und kann sie doch umlegen.**

1. **Die Posten der Messdienstabrechnung.** Das Lesen der
   Messdienstabrechnung führt die Posten ihrer Kostenaufstellung einzeln, mit
   Bezeichnung und Betrag für die ganze Liegenschaft, auch die Heiznebenkosten
   (Schornsteinfeger, Wartung, Betriebsstrom) und die gesondert verteilten
   Ausgaben. Aus einem Posten entsteht nie eine Kostenzeile; die Kostenzeilen
   der Messdienstabrechnung bleiben, wie ADR 0301 sie festlegt.
2. **Die Kostenart eines Postens** bestimmt dieselbe Wortliste, die Zeilen
   einer Rechnung einer Kostenart zuordnet. Was der Messdienst anders nennt,
   kommt dort dazu. Ein Posten ohne erkannte Kostenart vergleicht mit nichts.
3. **Wann es dieselben Kosten sind.** Eine bestätigte Kostenzeile einer
   Rechnung desselben Hauses, die in dieser Abrechnung zählt, gilt als im
   Messdienst enthalten, wenn sie dieselbe Kostenart trägt wie ein Posten und

   - ihr Betrag dem Posten auf den Cent gleicht, oder
   - die Summe aller solchen Kostenzeilen dieser Kostenart dem Posten auf den
     Cent gleicht; dann gelten alle als enthalten.

   Das Datum zählt nicht: der Messdienst rechnet oft Monate nach der Rechnung
   ab. Verglichen werden nur Kostenzeilen von Belegen, die keine
   Messdienstabrechnung sind.
4. **Welche Messdienstabrechnung.** Eine bestätigte Messdienstabrechnung am
   selben Objekt, die in dieser Abrechnung selbst zählt, nach derselben Regel
   wie jeder Beleg (wie ADR 0259, Punkt 4).
5. **Ausgelassen wird in der Abrechnung, nicht beim Bestätigen.** Die
   Kostenzeile bleibt gespeichert. Fällt die Messdienstabrechnung weg oder
   ändert sich ihr Posten, geht sie wieder ein. Die Reihenfolge des Hochladens
   spielt keine Rolle.
6. **Gesagt wird es an zwei Stellen.** Die Abrechnungsprüfung nennt die
   ausgelassene Kostenzeile mit Betrag, Rechnung und der Messdienstabrechnung,
   die dieselben Kosten trägt, als Hinweis, nicht als Sperre. Die Rechnung
   selbst sagt es auch, wenn der Vermieter sie öffnet.
7. **Der Vermieter kann sie doch umlegen.** Am Hinweis steht ein Knopf, der
   die Kostenzeile trotzdem in die Abrechnung nimmt. Seine Antwort wird an der
   Kostenzeile gespeichert, mit Zeitpunkt, und gilt, bis er sie zurücknimmt.
   Satz und Knopf werden zusammen geschrieben: der Knopf heißt nach seiner
   Wirkung und nur dann „Doch umlegen“, wenn der Satz darüber dazu passt. Der
   Wortlaut geht über die Meldungsdurchsicht (ADR 0334).
8. **Alte Abrechnungen werden darauf nicht geprüft.** Eine eigene Abrechnung
   aus der Zeit vor dem Produkt bleibt, wie sie ist.

## Begründung

**Auslassen statt fragen, weil der Fall eindeutig ist.** Derselbe Betrag auf
den Cent bei derselben Kostenart im selben Haus und Jahr ist so gut wie nie
Zufall. Wie bei der Heizkostenzeile im Hausgeld (ADR 0259) hat der Messdienst
die Kosten schon verteilt, und eine zweite Umlage wäre sicher falsch. Lasse
wählt hier Weg A und nicht den Vorschlag aus ADR 0360.

**Der Knopf, weil „so gut wie nie“ nicht „nie“ ist.** Zwei Rechnungen über
denselben Betrag bei derselben Kostenart kommen vor. Ohne Knopf ließe sich eine
zu Unrecht ausgelassene Rechnung nicht zurückholen.

**Kostenart statt Bezeichnung**, weil der Messdienst „Kaminfeger“ schreibt und
die Rechnung „Bezirksschornsteinfegermeister“. Die Wortliste kennt beides
schon für die Zuordnung der Zeilen; eine zweite Liste wäre eine zweite Stelle
für dieselbe Regel.

**Die Summe**, weil der Messdienst zwei Besuche desselben Handwerkers zu einem
Posten zusammenfassen kann. Dann gleicht keine einzelne Rechnung, aber beide
zusammen.

**Das Datum zählt nicht**, weil es auf beiden Blättern verschiedenes meint:
auf der Rechnung das der Leistung oder der Rechnung, auf dem Messdienst das,
an dem er den Posten führt.

**Keine Prüfung alter Abrechnungen** (Lasse): sie sind abgeschlossen, und die
Doppelung wird spätestens erkannt, wenn die Rechnung im nächsten Jahr wieder
hochgeladen wird.

## Verworfene Alternativen

**Ein Vorschlag „Nicht umlegen“, die Antwort gibt der Vermieter** (Weg B, wie
ADR 0360). Von Lasse nicht gewählt.

**Auch am Datum erkennen.** Verworfen von Lasse: die Abrechnung des
Messdienstes kommt später.

**Eine eigene Synonymliste für die Posten des Messdienstes.** Lasse hatte sie
erwogen; die bestehende Wortliste der Zuordnung trägt dasselbe.

**Beim Bestätigen der Rechnung die Kostenzeile gar nicht erst anlegen.** Dann
ließe sich nichts zurückholen, wenn die Messdienstabrechnung wegfällt, und die
Reihenfolge des Hochladens entschiede.

## Folgen

- 2026-10-15: Die Beschreibung von `gesamtkosten_posten` im Fragebogen der
  Messdienstabrechnung nennt die Heiznebenkosten und die gesondert verteilten
  Ausgaben ausdrücklich. Wirksam erst mit dem nächsten Lesen eines
  Messdienstblatts.
- 2026-10-15: Die Antwort „doch umlegen“ braucht eine Spalte an der
  Kostenzeile (Migration).
- 2026-10-15: Oberfläche (Nico): Hinweis in Schritt 1 und an der Rechnung,
  Knopf mit Satz als Platzhalter.

## Offene Punkte

- 2026-10-15: Welche Heiznebenkosten nach der Heizkostenverordnung in die
  Heizkosten gehören, ist eine Rechtsfrage und ungeprüft. Diese Entscheidung
  sagt nur, dass dieselben Kosten nicht zweimal umgelegt werden.
- 2026-10-15: Eine Rechnung, die nur teilweise im Posten steckt (Posten
  kleiner als die Rechnung), wird nicht erkannt.
