---
id: 0437
titel: Ein Betrag, der nicht im Text steht und genau aus anderen gelesenen folgt, gilt als gerechnet und nie als gelesen; die Erhöhung eines Schreibens rechnet das System selbst
status: entschieden
datum: 2026-10-29
bereich: fachlogik
betrifft:
  - lib/beleg/gerechnet.ts
  - lib/beleg/vertragsangaben.ts
  - lib/beleg/pruefung.ts
  - lib/beleg/verarbeitung.ts
  - lib/server/belege.ts
  - lib/server/mietanpassung.ts
  - lib/server/vertragsanpassungen.ts
  - lib/beleg/mietvertrag-schema.json
  - scripts/positionen.mjs
grundlage: []
verwandt: [0155, 0219, 0226, 0281, 0402, 0434]
ersetzt:
geprueft: entfaellt
---

## Kontext

ADR 0434 hat gezählt, wie oft ein gelesener Betrag seine Stelle auf dem
Blatt nicht findet. Beim Nachsehen der übrigen Fälle am 2026-10-28 zeigte
sich: das Lesemodell rechnet. Regel 3 sagt „Kein LLM rechnet“, und die
Fragebögen sagen es an der Gesamtmiete (seit 2026-09-09) und am
Erhöhungsbetrag (seit 2026-09-30) ausdrücklich.

Gemessen an allen 176 Lesungen von Mietvertrag und Mietanpassung in der
Übungsdatenbank und den gesicherten Läufen, mit dem Code von ADR 0434: 17
gelesene Beträge stehen nicht im erkannten Text. 16 davon sind genau eine
Summe oder Differenz anderer gelesener Beträge desselben Blattes:

| Feld | Beträge | nicht im Text | davon genau Summe oder Differenz |
|---|---|---|---|
| Erhöhungsbetrag der Mietanpassung | 10 | 8 | 8 (neue minus alte Kaltmiete) |
| Gesamtmiete des Vertrags | 89 | 7 | 6 (Summe der Teile, aus 2 Dokumenten) |
| Kaltmiete des Vertrags | 92 | 1 | 1 (Wohnung plus Garage) |
| Vorauszahlung Betriebskosten des Vertrags | 90 | 1 | 1 (Gesamtmiete minus Kaltmiete) |
| alle übrigen Beträge beider Fragebögen | 137 | 0 | 0 |

Der eine übrige ist eine handschriftlich berichtigte Zahl ohne Komma, die
nur wegen ihrer Schreibweise nicht als Betrag zählt. Alle 16 Fälle sind vom
2026-10-04 oder später, also nach der Anweisung im Fragebogen. Beim
Erhöhungsbetrag hat das Modell sie acht von acht Mal übergangen, wo der
Betrag fehlte.

Was daraus wurde, bevor diese Entscheidung galt:

- Die Vorauszahlung von 90 € wurde nicht vorgeschlagen. ADR 0281, Regel 1
  leert einen Mietbetrag, der nicht im Text steht, und der Satz sagte
  „nicht gefunden“. Die Kaltmiete von 560 € ebenso; der Server rechnete
  500 € als Vorschlag.
- Eine gerechnete Gesamtmiete bestand beim Lesen die Summenprobe gegen sich
  selbst und hob die Konfidenz. In einem Fall war der Ausschnitt „zusammen“
  gefunden, und der Vorschlag meldete schwer einen Widerspruch zwischen den
  Zeilen und einer Summe, die auf dem Blatt nicht steht.
- Der Erhöhungsbetrag stand am Prüfbildschirm des Schreibens und in der
  Liste am Vertrag als „Erhöhung um …“, als hätte das Schreiben ihn genannt.
  Gespeichert wird er nicht, gerechnet wird mit ihm nichts.

Lasse am 2026-10-29: im Code erkennen und benennen. Nie als gelesen, Satz am
Feld, Erhöhung als eigene Differenz des Systems, Zählung in
`positionen.mjs`, ein Satz im Fragebogen.

## Entscheidung

1. **Gerechnet ist ein Betrag, der nicht auf dem Blatt steht und genau aus
   Beträgen folgt, die dort stehen.** Beides zusammen; die Gleichung allein
   ist kein Zeichen. Je Seite der Miete (beim Schreiben: alt und neu):
   - die Gesamtmiete, wenn sie die Summe von mindestens zwei Zeilen ist;
   - eine Zeile, wenn sie die Gesamtmiete minus eine oder mehrere andere
     Zeilen ist;
   - beim Schreiben dazu der Erhöhungsbetrag, wenn er die neue minus die
     alte Kaltmiete ist, oder die neue minus die alte Gesamtmiete.

   Zeilen sind Kaltmiete, Vorauszahlungen und mitvermietete Sachen, ohne
   Einmalzahlung (ADR 0257) und ohne Kaution. Jeder Betrag, aus dem
   gerechnet wird, steht selbst auf dem Blatt. Nur Beträge über null.
   (`lib/beleg/gerechnet.ts`)
2. **Ob ein Betrag auf dem Blatt steht,** sagt der Text der Seiten in jeder
   Schreibweise (`betragImText`, ADR 0281). Ohne Text sagt es die mit der
   Lesung abgelegte Verankerung: gesucht und nicht gefunden heißt nicht da.
   Weiß keines von beiden etwas, gilt er als da, und es bleibt beim
   Bisherigen. (`blattprobe`)
3. **Ein gerechneter Betrag gilt nie als gelesen.** Er wird nicht vorbelegt,
   zählt in keiner Probe und trägt weder Rahmen noch „Position nicht
   erkannt“. Beim Vertrag gilt das auch, wenn sein Ausschnitt gefunden ist.
   Eine Summenprobe, die mit einem gerechneten Betrag besteht, zählt nicht
   zur Konfidenz; scheitert sie, zählt das Scheitern.
4. **Am Feld steht die Rechnung,** leicht und als `nicht_gelesen` (ADR
   0155): „Gelesen wurde Vorauszahlung Betriebskosten mit 90,00 Euro, aber
   dieser Betrag steht nicht im gelesenen Text und ist genau Gesamtmiete
   (740,00 Euro) minus Kaltmiete (650,00 Euro). Er ist deshalb nicht
   vorbelegt.“ Beim Vertrag `vertrag_betrag_gerechnet` statt
   `vertrag_betrag_unverankert`, beim Schreiben `anpassung_betrag_gerechnet`.
   Der Satz sagt, was zu sehen ist, und nicht, dass das Modell gerechnet hat:
   ein Betrag, den die Texterkennung verloren hat, sähe genauso aus. Eine
   gerechnete Gesamtmiete des Vertrags bekommt keinen Satz; sie ist kein
   Feld des Vorschlags.
5. **Die Erhöhung eines Schreibens rechnet das System.** Der Vorschlag trägt
   `erhoehung_cent` nur noch, wenn der Betrag im Text steht, und daneben
   `erhoehung_gerechnet_cent`: die neue minus die alte Kaltmiete, wo kein
   Erhöhungsbetrag dasteht und die Kaltmiete steigt. Die Oberfläche zeigt
   ihn als gerechnet. Einen Satz am Erhöhungsbetrag gibt es nicht; die
   Oberfläche zeigt ihn nur im Satz zum Schreiben.
6. **`scripts/positionen.mjs` zählt** je Feld die gelesenen Beträge, wie
   viele davon nicht im Text stehen und wie viele davon gerechnet sind.
7. **Der Fragebogen des Mietvertrags** sagt bei Kaltmiete und beiden
   Vorauszahlungen, was er bei der Gesamtmiete schon sagt: nur eintragen,
   was als Betrag dasteht, nie aus anderen ausrechnen.

Punkte 1, 2 und 4 im Einzelnen und die Konfidenz in Punkt 3 hat Claude
festgelegt, zur Bestätigung.

## Begründung

**Warum beide Bedingungen.** 316 Beträge, die im Text stehen, erfüllen
ebenfalls eine solche Gleichung: eine gedruckte Gesamtmiete ist die Summe
ihrer Teile, eine gedruckte Erhöhung die Differenz. Die Gleichung sagt
auch nicht, welcher ihrer Beträge gerechnet ist. Das sagt erst „nicht im
Text“. Umgekehrt deckt „nicht im Text“ allein ADR 0281 schon ab; die
Gleichung fügt hinzu, warum er fehlt.

**Warum nur aus Beträgen, die dastehen.** Sonst erklären sich zwei
gerechnete Beträge gegenseitig, und der Satz nennte eine Rechnung, deren
Glieder selbst nicht auf dem Blatt stehen.

**Warum im Code und nicht im Fragebogen.** Die Anweisung stand da und hielt
nicht. Ein Satz mehr im Fragebogen kann die Zahl senken; eine Sicherung ist
er nicht. Er kommt trotzdem dazu, weil er nichts kostet.

**Warum die Erhöhung vom System.** Sie ist eine Angabe, keine Grundlage
einer Stufe (ADR 0226). Gerechnet aus alter und neuer Kaltmiete ist sie
richtig und nützlich, solange sie nicht als Angabe des Schreibens dasteht.
Rechnen darf das System; das Modell nicht (Regel 3), und die Oberfläche
nicht (ADR 0045, Issue #1178). Deshalb kommt die Zahl vom Server.

**Warum kein Satz am Erhöhungsbetrag.** Die Oberfläche zeigt kein Feld
dafür. Neben der Differenz des Systems sagte ein Satz nur, dass eine Zahl,
die nicht mehr dasteht, nicht dastand.

**Warum eine gescheiterte Probe weiter zählt.** Gemessen an der Kaltmiete
von 560 €: die Probe scheiterte, weil der gerechnete Betrag falsch war.
Sie nicht zu zählen hätte die Konfidenz von 0,92 auf 1 gehoben.

## Verworfene Alternativen

**Nur den Erhöhungsbetrag verwerfen, wenn er nicht dasteht.** Schließt die
eine Lücke, die angezeigt wurde. Die Felder des Vertrags behielten den
ungenaueren Satz, und eine gerechnete Gesamtmiete bestünde weiter jede
Probe. Lasse hat am 2026-10-29 die volle Fassung gewählt.

**Nur die Fragebögen nachschärfen.** Gemessen wirkungslos, siehe Kontext.

**Jede Gleichung als Zeichen nehmen.** Träfe 316 gedruckte Beträge.

**Das Modell fragen, ob es gerechnet hat.** Es liefert eine Antwort, die es
nicht prüfen kann; das ist die Lage, aus der diese Entscheidung kommt.

## Folgen

- 2026-10-29: Nachgerechnet an denselben 176 Lesungen. Beim Vertrag ändern
  sich von 161 Vorschlägen drei: die 90 € und die 560 € tragen den Satz mit
  der Rechnung statt „nicht gefunden“, und beim Vertrag mit dem gefundenen
  Ausschnitt „zusammen“ entfällt der schwere Widerspruch zur Gesamtmiete.
  Bei der Mietanpassung gilt in acht von 15 Lesungen der Erhöhungsbetrag
  nicht mehr, und das System nennt die Differenz; sonst ändert sich nichts.
  `positionen.mjs` zählt dieselben 8, 6, 1 und 1.
- 2026-10-29: Die Anzeige von `erhoehung_gerechnet_cent` als gerechnet ist
  Nicos Hälfte. Bis sie steht, zeigen Prüfbildschirm und Liste am Vertrag
  bei einem gerechneten Erhöhungsbetrag keinen mehr.
- 2026-10-29: Eine Lesung von vor ADR 0434 kann einen Betrag als nicht
  gefunden führen, der als `730.00` dasteht. Wo der Text nicht zur Hand
  ist (Liste der Schreiben), könnte er mit einer passenden Gleichung als
  gerechnet gelten. Der Bestand der Testkonten wird vor jedem Lauf geleert.

## Offene Punkte

- [ ] Rechnung und eigene Abrechnung tragen ebenfalls Summen. Ob das Modell
      dort rechnet, ist nicht gemessen; ADR 0402 kennt einen Fall.
