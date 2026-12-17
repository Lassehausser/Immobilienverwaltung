---
id: 0101
titel: Eine fremde Verteilung wird uebernommen und nicht nachgerechnet, und das Enum bleibt bei acht Werten
status: entschieden
datum: 2026-09-14
bereich: fachlogik
betrifft:
  - lib/beleg/zuordnung.ts
  - lib/beleg/zuordnung-worte.json
  - lib/abrechnung/umlage.ts
  - supabase/migrations/0001_initial_schema.sql
grundlage:
  - "§ 7 HeizkostenV"
  - "§ 9 HeizkostenV"
verwandt: [0015, 0020, 0084, 0097, 0098, 0099, 0100, 0103]
ersetzt:
geprueft: nein
---

## Kontext

Auf einer Betriebskostenabrechnung steht neben einer Kostenart regelmäßig ein
Satz wie „30 % Grundkosten nach Fläche, 70 % nach Verbrauch". Das ist **eine**
Kostenart mit **zwei** Schlüsseln und einem Verhältnis dazwischen.

Das Enum `umlageschluessel` kennt acht Werte, und jeder von ihnen ist ein
einzelner Schlüssel. Einen geteilten gibt es nicht. Ihn beim Einlesen auf
`verbrauch` abzuflachen wäre ein stiller Rechenfehler in Höhe des Grundanteils,
im genannten Beispiel 30 % des Betrags — und er wäre still, weil das Ergebnis
für jede einzelne Wohnung plausibel bliebe.

Für **Heizung und Warmwasser** gibt es bereits ein Zuhause. `objekt` führt
`verbrauchsanteil_heizung` und `verbrauchsanteil_warmwasser` mit einer Bedingung
auf 0,50 bis 0,70 nach § 7 HeizkostenV, und ADR 0020 hat für diese beiden
ohnehin entschieden, dass der Messdienst verteilt und die Software nicht
nachrechnet. Dort ist die richtige Umsetzung deshalb nicht, einen Enumwert zu
deuten, sondern den Verbrauchsanteil vorzuschlagen.

Für jede andere Kostenart gibt es kein Zuhause.

## Entscheidung

**Das Enum `umlageschluessel` bleibt bei acht Werten.** Für „nach Zahl der
Messgeräte" kommt kein neunter dazu.

**Eine Verteilung nach der Zahl der Messgeräte trägt den Schlüssel
`externe_abrechnung`.** Sie ist immer die Rechnung eines Dienstleisters, nie
eine eigene: der Vermieter zählt keine Heizkostenverteiler. Das ist keine neue
Regel, sondern ADR 0020 auf einen weiteren Fall angewandt.

Für jedes andere Wort bleibt es bei seiner wörtlichen Bedeutung. „Verbrauch"
heißt `verbrauch`, „Fläche" heißt `wohnflaeche`. Ob eine fremde Verteilung
vorliegt, sagt nicht das Wort, sondern ob die Beträge je Wohnung auf dem Blatt
stehen — und das prüft die Bedingung unten.

**Vorbelegt wird dieser Schlüssel nur, wenn das Blatt für jede Wohnung einen
Betrag nennt.** Fehlen die Beträge, bleibt das Feld leer, und die Kostenart gilt
als auffällig. Der Vermieter wählt dann selbst einen Schlüssel, und die Software
verteilt.

**Ein geteilter Schlüssel wird nicht zusammengezogen.** Steht er auf dem Blatt
als zwei Zeilen — Grundkosten nach Fläche, Verbrauchskosten nach Verbrauch —,
bleiben es zwei Positionen mit je einem Schlüssel. Steht er ausnahmsweise doch
in einem Feld, gibt es keine Vorbelegung und die Kostenart ist auffällig.

## Begründung

**Die ursprüngliche Frage hat sich durch Messung erledigt.** Am 2026-09-14 sind
die neun eigenen Betriebskostenabrechnungen und die zwei Messdienstpakete des
Bestands durchgesehen worden. Kein einziges Blatt schreibt „30 % nach Fläche,
70 % nach Verbrauch" in eine Zelle. Der Messdienst macht daraus **zwei Zeilen**
— `Grundkosten Heizung | m² Nutzfläche` und `Verbrauchskosten Heizung |
Einheiten` —, und die eigenen Abrechnungen führen für Heizung und Warmwasser gar
keine eigene Zeile, weil dort das Messdienstpaket als Ganzes eingeht.

Das Blatt ist also bereits geteilt. Die Software muss es nur nicht wieder
zusammenziehen, und das tut sie nicht.

**Der neue Fall braucht keinen neuen Wert, weil der Katalog ihn schon
beantwortet.** Die Miete der Heizkostenverteiler wird nach der Zahl der Geräte
verteilt: 247,01 Euro auf 33 Geräte, davon 10 in einer Wohnung, macht 74,85
Euro. Alle drei Messgerätemieten stehen im Katalog bereits auf
`externe_abrechnung`, und das ist inhaltlich richtig — die Verteilung hat der
Messdienst vorgenommen, die Zahl steht auf dem Blatt, und die Software übernimmt
sie. Ein eigener Wert „je Messgerät" wollte eine Zahl nachrechnen, die längst
dasteht, und berührte dafür den Rechenkern und jede Stelle, die das Enum
auswertet — für eine Position von rund 74 Euro im Jahr.

**Die Bedingung an die Vorbelegung verhindert einen Fehler, den die Vorbelegung
selbst erzeugt hätte.** `externe_abrechnung` heißt „hier wird nichts
nachgerechnet", und `lib/server/bestaetigen.ts` verlangt deshalb, dass die
Beträge je Wohnung **exakt** den Gesamtbetrag ergeben. Hat der Dienstleister
nicht vorverteilt, fehlen sie, und der Beleg lässt sich nicht bestätigen. Wer
den Schlüssel trotzdem vorbelegte, stellte dem Vermieter ein gefülltes Feld hin,
das ihn beim Speichern abweist — die Vorbelegung wäre der Hinderungsgrund.

Es bricht dabei nichts und rechnet nichts still falsch: `bestaetigen.ts` sperrt,
und käme eine Position doch durch, wirft `verteileNachSchluessel`, was
`hindernisse()` als Befund meldet. Der Ausweg steht offen und gehört dem
Vermieter: der Umlageschlüssel hängt an der Kostenposition und nicht am
Katalogeintrag, also nimmt er einen anderen.

## Verworfene Alternativen

**Ein neunter Enumwert für „je Messgerät".** Die naheliegende Antwort auf den
gemessenen Fall, und sie löst ein Problem, das es nicht gibt: die Beträge je
Wohnung stehen bereits auf dem Blatt. Der Wert kostete eine Migration, eine
Änderung am Rechenkern und einen Zweig an jeder Stelle, die das Enum auswertet.

**Einen Grundanteil an die Kostenposition, mit zweitem Schlüssel.** Bildete den
Beleg eins zu eins ab — wenn der Beleg so aussähe. Er tut es nicht. Jede Rundung
liefe außerdem zweimal, und Regel 1 verlangt, dass jede Division durch
`lib/abrechnung/geld.ts` geht.

**Einen Enumwert `geteilt` mit Nebenfeldern.** Wirkt ordentlich und verlagert das
Problem: der Wert allein sagt nichts, ohne die Nebenfelder ist er unbrauchbar,
und jede auswertende Stelle muss den Sonderfall kennen.

**Einen geteilten Schlüssel auf `verbrauch` abflachen.** Der stille Rechenfehler
in Höhe des Grundanteils, im Beispiel 30 Prozent des Betrags. Er bliebe
unbemerkt, weil das Ergebnis für jede einzelne Wohnung plausibel aussieht.

**Die Kostenart in zwei Positionen teilen, wo sie auf dem Blatt eine ist.** Nach
der Messung der naheliegende Kandidat — aber er greift ins Leere: es gibt keinen
gemessenen Fall, in dem eine Zeile zu teilen wäre. Bliebe er stehen, stünde eine
Umsetzungsvorschrift für einen Fall im Repository, den niemand gesehen hat.

## Folgen

2026-09-14: `deuteSchluessel` in `lib/beleg/zuordnung.ts` gibt für „Messgeräte"
`externe_abrechnung` zurück statt keiner Deutung. Die Begründung steht in
`zuordnung-worte.json` neben dem Eintrag, mit den Aufnahmen, an denen sie
gemessen wurde.

2026-09-14: `vorlagen()` in `lib/umlagepraxis.ts` belegt `externe_abrechnung`
nur vor, wenn `betraegeVollstaendig` gilt — alle Blätter da, die Kostenart auf
allen, jeder Betrag gelesen. Sonst die Auffälligkeit
`externe_abrechnung_ohne_betraege`.

2026-09-14: Am Rechenkern ändert sich nichts. Das war die Bedingung, unter der
diese Entscheidung billig ist.

2026-10-18: Ein Schlüssel auf der eigenen Abrechnung, der keinem der acht
Werte entspricht (etwa „nach Garage“ für fünf von dreizehn Einheiten, Issue
#941), wird nicht vorbelegt und genannt (ADR 0400, Punkt 5). Das Enum bleibt
bei acht Werten; der Beleg aus echten Abrechnungen, den diese Entscheidung für
einen neuen Wert verlangt, liegt mit #941 vor, entschieden ist damit nichts.

## Offene Punkte

2026-09-14: **Was diese Entscheidung widerlegen würde:** ein Blatt, auf dem der
Vermieter selbst nach Gerätezahl verteilt, ohne dass ein Dienstleister die
Beträge geliefert hat. In den neun gemessenen Abrechnungen kommt das nicht vor.
Tritt es auf, ist der neunte Enumwert wieder zu erwägen — und dann mit einem
Beleg statt mit einer Vermutung.

2026-09-14: **Die Bezugsgröße auf dem Blatt ist zeitgewichtet.** Die Legende
sagt: „Eine unterjährige Nutzung führt zu einer Reduktion der Einheit des
jeweiligen Umlageschlüssels (Beispiel: halbjährige Nutzung bei 50 qm = 25 qm)."
Das berührt diese Entscheidung nicht, weil bei `externe_abrechnung` nichts
gerechnet wird — wohl aber jede Stelle, die eine solche Zahl als Stammdatum
nimmt. Siehe ADR 0103.
