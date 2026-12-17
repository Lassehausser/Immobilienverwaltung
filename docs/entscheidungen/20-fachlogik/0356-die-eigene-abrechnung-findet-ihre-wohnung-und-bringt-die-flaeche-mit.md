---
id: 0356
titel: Eine eigene Abrechnung findet ihre Wohnung über den Namen des Mieters, sonst über die Lage; fehlt der Wohnung die Fläche, wird die der Abrechnung bei hoher Sicherheit still übernommen und sonst vorgeschlagen, und die Vorauszahlung wird auch ohne eingetragene Wohnung verglichen
status: entschieden
datum: 2026-10-14
bereich: fachlogik
betrifft:
  - lib/eigene-abrechnung-zusammenfassung.ts
  - lib/mietername.ts
  - lib/beleg/wiedererkennung.ts
  - lib/wohnflaeche.ts
  - lib/vorauszahlungsvergleich.ts
  - lib/server/eigene-abrechnung.ts
  - lib/server/stammdaten.ts
  - lib/server/abrechnung.ts
  - lib/server/pruefung.ts
grundlage: []
verwandt: [0103, 0271, 0294, 0300, 0306, 0324, 0335, 0342]
ersetzt:
geprueft: entfaellt
---

## Kontext

Am 2026-10-12 hielt die Betriebskostenabrechnung 08/2025–07/2026 eines Hauses
mit drei Wohnungen an, weil nach Wohnfläche verteilt wird und an allen drei
Wohnungen die Fläche fehlte (Issue #1029). Die drei eigenen Abrechnungen des
Vorjahres lagen im Konto, gelesen, und nannten die Flächen: 181, 104 und
76 m², zusammen 361 m², wie auch auf dem Blatt als Gesamtfläche. Lasse: „Das
sollte auch aus den alten Betriebskostenabrechnungen ersichtlich sein, was die
Wohnfläche ist.“

Im selben Lauf stand im Erdgeschoss eine Vorauszahlung von 1.800 € im Jahr im
System, die alte Abrechnung nennt 6.200 €, und kein Hinweis kam (Issue #919,
Kommentar vom 2026-10-13). Der Vergleich aus ADR 0335, Punkt 3, schwieg.

Beides hat dieselbe Ursache. Die drei Abrechnungen tragen keine Wohnung: sie
sind ohne Karte übernommen (ADR 0271, Punkt 2). ADR 0335, Punkt 2, trägt eine
sicher erkannte Wohnung seither ein, aber nur aus der Lage auf dem Blatt und in
der strengen Lesart. Nachgestellt erkennt sie hier nur das Dachgeschoss:
„0. Erdgeschoss“ findet die Wohnung „EG“ nicht, und „1. Obergeschoss“ findet
„2 Geschoss“ nicht, weil das Haus die Geschosse vom Erdgeschoss an zählt. Der
Name des Mieters, den ADR 0324 auf der eigenen Abrechnung liest, wird bei der
Übernahme ohne Karte nicht befragt. Und die Abgleiche der Fläche
(ADR 0342, Punkt 3) und der Vorauszahlung suchen die Abrechnung einer Wohnung
über die eingetragene Wohnung. Für eine leere Fläche regelt keine
Entscheidung etwas; ADR 0342 vergleicht nur eine vorhandene.

Lasse hat am 2026-10-12 entschieden, dass die Fläche übernommen wird, und am
2026-10-13: „Still übernehmen bei hoher konfidenz“, sonst als Vorschlag mit
„prüfen“ (Ablauf D11). Am 2026-10-14, auf die Fragen dazu:

- Zuordnung über den Namen: „ja das sollte sogar der default weg sein und die
  lage die zweite option. Die Lagebezeichnungen sind oft unterschiedlich.“
- „1. Obergeschoss“ als „2. Geschoss“: „Nein wenn es sich über den
  Mieternamen lösen lässt ansonsten ja“.
- Hohe Sicherheit als Fläche klar gelesen, Wohnung eindeutig, ganzjährige
  Nutzung und Summenprobe: „Ja“, mit der Rückfrage, ob die ganzjährige Nutzung
  dazugehört. Auf den Befund, dass in den alten Abrechnungen eines anderen
  Hauses Flächen wie 0,99 m² und 9,86 m² stehen, offenbar anteilig für eine
  kurze Nutzung, und den Vorschlag, dann ein anderes Jahr derselben Wohnung zu
  nehmen: „ja“.
- Der Vorschlag mit „prüfen“ steht am Hindernis und wird dort übernommen:
  „ja“.
- Jede Abweichung der Vorauszahlung wird gemeldet, nicht erst ab einer
  Schwelle: „ja“. Der Hinweis hält nicht an: „nein aber es muss eine Flche
  gefunden sein wenn es einen Verteilschlüssel nach Fläche gibt“.

## Entscheidung

**1. Die Wohnung einer eigenen Abrechnung.** Der Server sucht sie in dieser
Reihenfolge:

1. **über den Namen des Mieters** vom Blatt, nach ADR 0324, Punkt 4: passt er
   zu den Mietverhältnissen genau einer Wohnung im Nutzungszeitraum,
2. **sonst über die Lage**, wenn die eine Regel für die Wohnung (ADR 0294) sie
   sicher erkennt,
3. **sonst über die Zählung der Geschosse**: „1. Obergeschoss“ ist das
   zweite Geschoss, wenn das Haus vom Erdgeschoss an zählt, und so fort. Nur
   wenn genau eine Wohnung des Hauses dazu passt.

Zeigen Name und sicher erkannte Lage auf verschiedene Wohnungen, ist keine
von beiden eindeutig (ADR 0324, Punkt 5, unverändert): die Wohnung bleibt
offen und ein Hinweis nennt beide.

Dieselbe Suche gilt bei der Übernahme ohne Karte, wo die gefundene Wohnung
eingetragen wird (ADR 0335, Punkt 2), und überall, wo der Server die
Abrechnung einer Wohnung braucht und an der Abrechnung keine eingetragen ist:
beim Abgleich der Fläche, bei der Fläche aus Punkt 2 und beim Vergleich der
Vorauszahlung aus Punkt 3. Eine Wohnung, die der Vermieter an der Karte
gewählt hat, gilt immer.

**2. Fehlt der Wohnung die Fläche, kommt sie aus der eigenen Abrechnung.**
Genommen wird die Fläche der Wohnung aus der jüngsten eigenen Abrechnung, in
der der Mieter die Wohnung den ganzen Abrechnungszeitraum genutzt hat. Ist die
jüngste nicht ganzjährig, gilt die nächstältere, die es ist.

- **Still eingetragen** wird sie, wenn alles gilt:
  - die Fläche ist klar gelesen,
  - die Wohnung ist nach Punkt 1 eindeutig gefunden,
  - die Nutzung umfasst den ganzen Abrechnungszeitraum,
  - und die Flächen aller Wohnungen des Hauses, vorhandene und übernommene,
    ergeben die Gesamtfläche, die das Blatt nennt.

  Die Wohnung hält fest, dass ihre Fläche aus einer eigenen Abrechnung stammt,
  und aus welcher; die Anzeige nennt die Herkunft. Einzeln bestätigt wird sie
  nicht (ADR 0306).
- **Sonst ist sie ein Vorschlag** mit „prüfen“. Hält die Abrechnung wegen der
  fehlenden Fläche an, steht der Vorschlag an diesem Hindernis, und mit dem
  Übernehmen ist es gelöst.
- **Eine vorhandene Fläche wird nie überschrieben.** Für sie gilt ADR 0342,
  Punkt 3: weicht die der Abrechnung ab, gibt es einen Hinweis.
- **Ohne Fläche hält die Abrechnung an wie bisher**, wenn nach Fläche verteilt
  wird und weder an der Wohnung noch in einer eigenen Abrechnung eine steht.

**3. Die Vorauszahlung wird auch ohne eingetragene Wohnung verglichen.** Der
Vergleich aus ADR 0335, Punkt 3, findet die Abrechnung der Wohnung nach
Punkt 1. Gemeldet wird jede Abweichung der beiden Summen über denselben
Zeitraum. Der Hinweis steht am Mietverhältnis und in Schritt 1 der
Abrechnung, mit beiden Summen und dem Zeitraum. Er hält nichts an und
verlangt nichts.

## Begründung

Der Name ist der Weg, auf den sich am meisten verlassen lässt. Lagen schreibt
jeder anders: dasselbe Geschoss heißt in einem Vertrag „2 Geschoss“, auf der
Abrechnung „1. Obergeschoss“, beim Messdienst „OG“. Wer im Zeitraum in der
Wohnung gewohnt hat, steht dagegen im Bestand, und ADR 0324 liest den Namen
genau zu diesem Zweck. Die Reihenfolge entscheidet nur, wenn ein Zeichen
fehlt; zeigen beide sicher auf verschiedene Wohnungen, wird gefragt, weil ein
Fehler hier still eine fremde Fläche oder einen fremden Vergleich setzt.

Die Zählung der Geschosse ist der schwächste Weg und deshalb der letzte, und
nur, wenn genau eine Wohnung passt. Lasse hat ihn ausdrücklich nur für den
Fall zugelassen, dass der Name nicht weiterhilft.

Still übernommen wird nur, was aus mehreren Richtungen bestätigt ist. Die
Summenprobe ist dabei die stärkste Sicherung: sie prüft Zuordnung und Lesung
zugleich, denn eine Fläche an der falschen Wohnung oder eine falsch gelesene
Zahl ergäbe eine andere Summe. Die ganzjährige Nutzung gehört dazu, weil eine
Abrechnung bei kurzer Nutzung die Fläche anteilig führen kann (ADR 0103); im
Bestand stehen solche Werte. Sonst zeigt der Vorschlag die Zahl, und der
Vermieter übernimmt sie mit einem Klick, statt sie aus seinen Unterlagen
abzutippen.

Jede Abweichung der Vorauszahlung wird gemeldet, weil beide Summen denselben
Zeitraum meinen; eine Schwelle hätte im Lauf nichts geändert und ließe eine
kleine, aber echte Abweichung unbemerkt. Der Hinweis gehört in die Abrechnung,
weil der Vermieter die Zahl dort prüft, bevor mit ihr gerechnet wird.

## Verworfene Alternativen

**Die Lage zuerst, der Name danach.** Die Reihenfolge von ADR 0324 für den
Fall, dass beide da sind. Lasse hat den Namen als Standardweg gewählt, weil
Lagen oft verschieden geschrieben sind. Im Ergebnis unterscheiden sich beide
Reihenfolgen nur, wo die Lage sicher ist und der Name fehlt oder dasselbe
sagt; der Widerspruch bleibt in beiden eine Frage.

**Die Fläche immer nur vorschlagen**, wie die Miteigentumsanteile
(ADR 0300). Lasse hat die stille Übernahme bei hoher Sicherheit gewählt. Ein
Vorschlag für eine Zahl, die vierfach bestätigt ist, wäre eine Prüfung ohne
Anlass (ADR 0306).

**Ohne die Bedingung der ganzjährigen Nutzung.** Dann käme eine anteilige
Fläche wie 0,99 m² still an die Wohnung, sobald die übrigen Bedingungen
stimmen; bei einem Haus mit einer einzigen Wohnung prüft die Summe sie nicht.

**Eine Schwelle für die Vorauszahlung, etwa ab 10 %.** Siehe Begründung.

**Den Vergleich der Vorauszahlung als Sperre.** Die Zahl im System kann
richtig und die alte Abrechnung falsch sein; entscheiden muss der Vermieter,
und dafür reicht der Hinweis.

## Folgen

- Eine Funktion findet die Wohnung einer eigenen Abrechnung nach Punkt 1, rein
  in `lib/`. Die Übernahme ohne Karte, die Abgleiche und die Fläche nehmen
  sie.
- Die eine Regel für die Wohnung (ADR 0294) erkennt „0. Erdgeschoss“ als
  Erdgeschoss. Das ist eine Berichtigung der Erkennung, keine neue Wahl.
- Die Herkunft der Fläche braucht ein Feld an der Wohnung (Migration), wie die
  Herkunft des Abrechnungsjahres am Haus (ADR 0335).
- Das Hindernis `keine_wohnflaeche` trägt den Vorschlag mit Zahl und Herkunft;
  die Prüfantwort trägt je Mietverhältnis den Vergleich der Vorauszahlung.
- Anzeige: Herkunft der Fläche, Vorschlag am Hindernis mit „Übernehmen“,
  Hinweis zur Vorauszahlung in Schritt 1 (Nico). Texte nur als Platzhalter.
- Nachgeprüft wird gegen die Abläufe D6 und D11 des lokalen Testfalls. In den
  gesicherten Daten des Laufs ist der Name in den drei Abrechnungen nicht
  gelesen; dort trägt die Lage mit der Zählung der Geschosse.

## Offene Punkte

- Ob der Name auch auf der **Messdienstabrechnung** vor der Lage gehen soll,
  ist nicht entschieden. Dort gilt ADR 0324 unverändert.
- Weitere Zählweisen der Geschosse (Hochparterre, Souterrain, „1. Etage“)
  sind nicht entschieden; Punkt 1.3 kennt nur die Zählung vom Erdgeschoss an.
- Ob die Fläche einer Messdienstabrechnung („Nutzfläche“) als weitere Quelle
  dienen soll, ist nicht entschieden.
