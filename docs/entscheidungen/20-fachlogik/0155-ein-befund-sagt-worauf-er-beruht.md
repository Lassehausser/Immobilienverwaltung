---
id: 0155
titel: Ein Befund sagt, worauf er beruht — und die Skala hat fünf Werte, nicht drei
status: entschieden
datum: 2026-09-21
bereich: fachlogik
betrifft:
  - lib/beleg/pruefung.ts
  - lib/server/vertragsvorschlag.ts
grundlage: []
verwandt: [0084, 0089, 0091, 0114]
ersetzt:
geprueft: entfaellt
---

## Kontext

ADR 0114 entscheidet, **wann** ein Befund den Vermieter erreicht: maschinell
gelesene Werte erst beim Weiterdrücken, selbst eingetippte sofort beim
Verlassen des Feldes, und für ein leeres Feld steht ein errechneter Vorschlag
am Feld.

Das setzt voraus, dass jeder Befund sagen kann, **worauf er beruht**. Beim
Mietvertrag wurde das am 2026-09-18 durchgesehen, und die naheliegende
Zweiteilung „beweisend gegen plausibel" hat dabei nicht getragen. Issue #136
hält drei Sorten fest und vermerkt ausdrücklich, dass die vier übrigen
Prüffunktionen nicht durchgesehen sind: „dass die vier übrigen weitere Sorten
hergeben, ist eine begründete **Annahme** und keine Messung."

Am 2026-09-21 sind sie durchgesehen worden. Die Annahme war richtig, und das
Ergebnis geht in drei Punkten über sie hinaus.

## Die Messung

Fünfzig Aufrufstellen in `lib/beleg/pruefung.ts`, verteilt auf fünf Funktionen:

| Funktion | Aufrufstellen |
|---|---|
| `pruefe` (Rechnung) | 15 |
| `pruefeMietvertrag` | 11 |
| `pruefeMietanpassung` | 10 |
| `pruefeMessdienst` | 7 |
| `pruefeEigeneAbrechnung` | 7 |

## Entscheidung

**Ein Befund trägt neben `gewicht` eine zweite Achse: `herkunft`.** Sie sagt,
worauf er beruht, und hat **fünf** Werte:

| Wert | Bedeutung | Beispiel |
|---|---|---|
| `wert_widerlegt` | Der Beweis steckt im Wert selbst. Kein Sollwert nötig, das Feld ist eindeutig. | IBAN-Prüfziffer |
| `werte_widersprechen` | Zwei oder drei **getrennt gelesene** Werte widersprechen sich. Es steht fest, *dass* etwas nicht stimmt, nie *welcher* Wert es ist. | Summenprobe, „Zustimmung vor dem Schreiben" |
| `nicht_gelesen` | Eine Aussage über **unser** Lesen, nicht über den Vermieter. | „Der Stichtag steht da, ist aber kein Datum" |
| `blatt_unvollstaendig` | Betrifft das **Blatt**, nicht ein Feld. Es gibt kein Feld, das rot werden könnte. | die Vollständigkeitsprüfung |
| `nur_auffaellig` | Widerspricht nichts, ist aber erklärungsbedürftig. | „Alt und neu sind gleich" an einer Mietanpassung |

**Was den Befundweg nur benutzt, ist kein Befund.** Zwei Aufrufstellen
transportieren die Anmerkung des Modells, und die gerechnete Kaltmiete aus
ADR 0084 schlägt immer fehl, um einen Wert zu übergeben. Sie bekommen keinen
`herkunft`-Wert, sondern einen eigenen Weg.

## Begründung

**Die erste Sorte hat genau ein Mitglied.** Von fünfzig Aufrufstellen fällt
**eine** unter `wert_widerlegt`: die IBAN-Prüfziffer, und die steht in der
einen Funktion, die schon durchgesehen war. Eine Einteilung, deren erste
Klasse aus einem Fall besteht, sieht falsch aus — sie ist es nicht. Der Wert
bleibt, weil er die einzige Sorte ist, bei der die Oberfläche ein Feld ohne
Rückfrage rot färben darf.

**Die dritte Sorte ist die Mehrheit.** Rund zwanzig der neununddreißig neu
durchgesehenen Aufrufstellen sagen etwas über unser Lesen: „nichts gelesen",
„steht da, ist nicht als Betrag zu lesen", „keine Zeile je Einheit". Das ist
die wichtigste Zahl dieser Messung. **Der Vermieter bekommt heute
überwiegend unsere Leseschwäche als seinen Fehler vorgelegt**, und die Meldung,
die wirklich etwas heißt, steht daneben und sieht genauso aus.

**Zwei Sorten kamen dazu, die in #136 nicht stehen.**

- **`blatt_unvollstaendig`.** Die Vollständigkeitsprüfung in `pruefe` zeigt auf
  das Feld `vollstaendigkeit` — und das ist kein Feld, das der Vermieter
  ausfüllen kann. Nach ADR 0114 müsste ein Befund an sein Feld; hier gibt es
  keines. Ohne eigenen Wert landete er in der gesammelten Liste, die 0114
  gerade abschaffen wollte.
- **`nur_auffaellig`.** „Alt und neu sind gleich" an einer Mietanpassung
  widerlegt nichts: ein Schreiben darf denselben Betrag nennen. Es ist
  erklärungsbedürftig und kein Widerspruch. Genau die Sorte, für die die
  Zweiteilung „beweisend gegen plausibel" gedacht war — sie trägt als
  **einzelner Wert**, nicht als zweite Hälfte einer Zweiteilung.

**Es sind zwei Transporte, nicht einer.** #136 nennt die gerechnete Kaltmiete
aus ADR 0084. Dazu kommt die Anmerkung des Modells, an zwei Stellen
(`pruefe` und `pruefeMietanpassung`) als `pruefung(false, 'anmerkung', …)`
beziehungsweise über eine leere Prüfung. Beide benutzen den Befundweg als
Rohrpost. Wer die Achse einführt, ohne sie herauszunehmen, muss ihnen einen
Wert geben, der nicht passt.

**`gewicht` taugt nicht als diese Achse, und das ist nachgemessen.** Es liegt
quer: `bezugsgroesse_einheit` („Die Fläche dieser Wohnung ist größer als die
Gesamtfläche") ist `leicht` und ein bewiesener Widerspruch; der Betrag, der
„nicht als Betrag zu lesen" ist, ist `schwer` und sagt nichts über den
Vermieter. Beide Zuordnungen sind für sich vertretbar — sie beantworten nur
eine andere Frage.

## Verworfene Alternativen

**Die Zweiteilung „beweisend gegen plausibel".** Die naheliegende, und sie ist
schon am Mietvertrag gescheitert. Die Messung bestätigt warum: „nicht gelesen"
ist weder das eine noch das andere, und es ist die Mehrheit.

**Drei Sorten, wie in #136 vorgeschlagen.** Sie tragen die 39 neuen
Aufrufstellen nicht: die Vollständigkeitsprüfung hat kein Feld, und „alt und
neu sind gleich" widerlegt nichts. Beide müssten in eine Sorte gezwungen
werden, in die sie nicht gehören — und genau davor warnt #136 selbst: „Je
Prüffunktion einzeln vorgehen und nach jeder sagen, ob die Sorten noch
reichen."

**`gewicht` erweitern statt eine zweite Achse.** Verworfen, siehe Begründung:
die beiden Achsen beantworten verschiedene Fragen, und eine gemeinsame Skala
zwänge zu Entscheidungen wie „ist ein unlesbarer Betrag schwerer als ein
bewiesener Widerspruch".

**Den Transporten einen eigenen `herkunft`-Wert geben.** Bequem und falsch: sie
sind keine Befunde, und ein Wert dafür machte die Achse zu einer Liste dessen,
was zufällig durch dieselbe Röhre läuft.

## Folgen

- 2026-09-21: Die Einstufung liegt vor, **alle fünf Funktionen sind
  durchgesehen** — damit ist die Voraussetzung aus ADR 0114 erfüllt.
- 2026-09-21: Die Zahl, die das Produkt betrifft: rund zwanzig der
  neununddreißig neu durchgesehenen Aufrufstellen sind Aussagen über unser
  Lesen. Was die Oberfläche daraus macht, entscheidet ADR 0114 — aber erst mit
  dieser Achse kann sie es unterscheiden.
- 2026-09-21: `lib/beleg/pruefung.ts` ist rein und ohne Datenbank; die Achse
  ändert daran nichts.
- 2026-09-30: Eine Kennung mehr, `zuordnung_mehrere_objekte`, eingestuft als
  `nur_auffaellig` (Issue #86, Punkt 2): die gelesene Anschrift passt auf
  mehrere Objekte, und vorgeschlagen ist deshalb keines. Sie widerspricht
  nichts, sie erklärt das Schweigen der Zuordnung. Am Feld `objekt`, beim
  Vertragsvorschlag und beim Lesen eines Belegs ohne Objekt
  (`hinweisMehrereObjekte` in `lib/beleg/objektzuordnung.ts`). Die Tabelle
  `HERKUNFT` zählt damit 65 Kennungen, davon 11 `nur_auffaellig`.

- 2026-10-02: **Eine Kennung mehr, eingestuft**: `messdienst_co2_ueber_kosten`,
  `werte_widersprechen` (Issue #586). Zwei gelesene Werte, der CO2-Anteil und
  die Beträge der Einheit, passen nicht zusammen. `HERKUNFT` zählt damit
  68 Kennungen, davon 22 `werte_widersprechen`.

## Offene Punkte

- 2026-09-21: ~~**Die Achse ist entschieden und nicht gebaut.** Fünfzig
  Aufrufstellen bekommen ein Argument mehr.~~ **Zur Hälfte erledigt am
  2026-09-21.** Die Achse steht: fünfzig Kennungen, die Tabelle `HERKUNFT`
  daneben, und `tests/…/pruefung.test.ts` zählt sie je Sorte ab. Offen bleibt
  der zweite Teil, siehe nächster Punkt.
- 2026-09-21: **Die drei Transporte fahren weiter über den Befundweg.** Sie
  tragen `herkunft: null` — also keinen Wert, wie hier entschieden, aber auch
  noch nicht den eigenen Weg. Sie herauszunehmen ist **keine reine
  Kernänderung**: `befunde` ist eine `jsonb`-Spalte (Migration 0013), und
  `components/pruefbildschirm.tsx` zeigt über `Befundliste` **jeden** Befund
  an. Die Anmerkung des Modells verschwände damit aus der Anzeige. Das ist
  abzustimmen und nicht nebenbei zu machen.
- 2026-09-21: **Was die Oberfläche je Sorte tut, steht nicht hier.** ADR 0114
  regelt den Zeitpunkt, nicht die Darstellung. Ob `nicht_gelesen` überhaupt wie
  ein Befund aussehen soll oder eher wie ein leeres Feld mit Hinweis, gehört
  dem, der die Oberfläche baut.
- 2026-09-21: **`lib/beleg/bildguete.ts`, `weiche.ts` und `erechnung.ts`
  erzeugen ebenfalls Befunde** (sechs, drei und drei Stellen), und sie sind
  hier nicht durchgesehen. Sie laufen über andere Wege in die Anzeige; ob die
  Achse auch dort gilt, ist offen.
- 2026-09-21, beim Bauen nachgezählt: **die Zeile darüber stimmt nicht ganz.**
  `erechnung.ts` hat **zwei** Stellen, nicht drei. Und eine vierte Datei fehlt:
  `lib/beleg/vertragsangaben.ts` erzeugt **zwei** weitere Befunde
  (`plzAusObjektanschrift`, `lageOhneAuswahl`), die über
  `lib/server/vertragsvorschlag.ts` in dieselbe Liste wandern wie die
  eingestuften. Richtig sind also **dreizehn** nicht eingestufte Stellen in
  **vier** Dateien. Dass sie beim Zählen für die Entscheidung übersehen wurden,
  liegt daran, dass sie nicht in `lib/beleg/pruefung.ts` stehen — dort war die
  Messung. Die Zahl ist hier berichtigt und nicht im Kopf der Entscheidung: die
  Messung galt fünfzig Aufrufstellen in einer Datei, und das bleibt richtig.
- 2026-09-29: **Die zwei Gegenproben aus `lib/beleg/vertragsangaben.ts` sind
  eingestuft**, mit ADR 0219: `vertrag_plz_nicht_bei_anschrift` und
  `vertrag_lage_auswahl`, beide `nicht_gelesen`. Dazu kommen acht neue
  Kennungen derselben Entscheidung, darunter eine vierte Rohrpost
  (`vertrag_modellanmerkung`). Nicht eingestuft bleiben die elf Stellen in
  `bildguete.ts`, `weiche.ts` und `erechnung.ts`.
