---
id: 0329
titel: Ein Mietvertrag, den die Software ohne Blick übernimmt, gilt mit der Übernahme als geprüft; der Vermerk der automatischen Übernahme und der Abgleich ohne Blick bleiben, ein zweiter Abgleich entsteht nicht
status: entschieden
datum: 2026-10-09
bereich: datenmodell
betrifft:
  - lib/server/uebernahme.ts
  - lib/server/abschluss.ts
  - tests/uebernahme.test.ts
grundlage:
verwandt: [0203, 0206, 0297, 0306, 0327]
ersetzt:
geprueft: entfaellt
---

## Kontext

Nach ADR 0206 bleibt ein Mietvertrag, den die Software ohne Prüfbildschirm
übernimmt, ungeprüft, bis ein Mensch ihn bestätigt. Das gilt für den Vertrag,
dessen Pflichtfelder alle klar gelesen sind (ADR 0203), und seit ADR 0297,
Punkt 8, auch für den Vertrag, dessen offene Punkte über kurze Rückfragen
beantwortet sind. Bestätigt wird beim Wiedereinstieg auf dem Prüfbildschirm
oder am Abschluss der Einrichtung, der jeden noch ungeprüften Vertrag mit
bestätigt. Bis dahin hält die Abrechnung an (`mietverhaeltnis_ungeprueft`), und
die Freigabe eines Entwurfs ist gesperrt.

Im Lauf vom 2026-10-08 (Nico, Issue #934, Notiz 26) blieben zwei so
übernommene Verträge ungeprüft. Die Einrichtung des Kontos war schon einmal
abgeschlossen, und `schliesseAbUndBestaetige` bestätigt dann nichts mehr: der
Abschluss geschieht einmal. Bis PR #929 zeigte der Abschluss diese Verträge
noch als Punkt „Ein Mietvertrag … ist noch nicht von Ihnen bestätigt“. Seit
ADR 0327 zeigt er keine Liste mehr, und die Startseite führt diese Art nicht.
Ein solcher Vertrag bliebe unbemerkt, bis die Abrechnung anhält.

Nico hat für die Anzeige entschieden (Antwort 12 in #934): „Im Abschluss sollte
man nicht Verträge bestätigen müssen das habe ich ja im Prüfbildschirm nach dem
Upload also User gemacht.“ Wie das am Server gilt, stand als Frage an Lasse
(#934, Punkt 7): (a) die Übernahme gilt als geprüft, wenn alle Pflichtangaben
klar gelesen oder beantwortet sind, oder (b) das Abschließen bestätigt immer,
auch beim zweiten Mal.

Lasse hat am 2026-10-09 (a) gewählt, nach dem Widerspruch mit den beiden
Gründen aus ADR 0206 und der Beschreibung, wie es sich für den Vermieter
anfühlt: „ja, bleibt bei a“. Zum Bestand: „Nein, bleiben ungeprüft“.

## Entscheidung

**1. Nimmt der Server einen Mietvertrag ohne Blick an, setzt er den Haken
`vom_nutzer_geprueft` im selben Schreibvorgang.** Die Bedingungen dafür bleiben
die aus ADR 0206, Punkt 4, und ADR 0297, Punkt 8: jedes Pflichtfeld der
gespeicherten Lesung ist klar, oder die Anfrage trägt genau die Werte der
Antworten. Was er nicht annimmt, legt weiter nichts an.

**2. Der Vermerk `automatisch_uebernommen_am` wird trotzdem gesetzt, und der
Feldabgleich behält `angesehen` falsch.** Am Blatt bleibt damit ablesbar, dass
die Software übernommen hat, ohne dass ein Mensch die Werte gesehen hat. Ein
zweiter Abgleich mit `angesehen` wahr entsteht dabei nicht: niemand hat
hingesehen.

**3. Der Bestand bleibt, wie er ist.** Ein Vertrag, der vor dieser Entscheidung
ohne Blick übernommen wurde und noch ungeprüft ist, wird nicht nachträglich
abgehakt. Er wird wie bisher einzeln bestätigt (ADR 0206, Punkt 6), und bis
dahin hält die Abrechnung an. Der Abschluss bestätigt ihn weiter mit, wenn die
Einrichtung noch nicht abgeschlossen ist.

**4. Nur der Mietvertrag.** Die eigene Abrechnung (ADR 0216, ADR 0313) und die
ohne Karte übernommene Rechnung (ADR 0315) bleiben, wie sie sind.

Damit gilt ADR 0206 für den Mietvertrag in drei Punkten nicht mehr: Punkt 1
(„`vom_nutzer_geprueft` bleibt dabei falsch“), Punkt 6 (bestätigt wird später)
und Punkt 7 (die Abrechnung hält für einen so übernommenen Vertrag an). Punkt 2
bis 5 gelten weiter. Ebenso ADR 0297, Punkt 8, für den Mietvertrag: nach der
letzten Antwort wird übernommen, und zwar geprüft.

## Begründung

**Ein Blick war auch bisher nicht gesichert.** Der Ort der Bestätigung war
fast immer der Abschluss, und der bestätigte alle Verträge mit einem Druck. Er
zeigt die Werte, mit denen gerechnet wird (ADR 0217), und tut das weiter. Ob
der Vermieter sie angesehen hat, kann der Server nicht feststellen; das hält
die Folge in ADR 0206 vom 2026-09-24 schon fest. Der zweite Abgleich mit
`angesehen` wahr behauptete damit einen Blick, den niemand belegen kann, und
genau das wollte ADR 0206 verhindern (Issue #390). Was der Abschluss zeigt,
ändert sich durch diese Entscheidung nicht. Es wechselt nur kein Haken mehr.

**Klar gelesen ist fertig.** ADR 0306 sagt es für jeden Bildschirm, der ein
gelesenes Dokument zeigt: „bestätigt wird mit dem Übernehmen“. Der Vertrag, den
die Karte mit grünem Haken zuklappt, ist für den Vermieter erledigt. Bleibt er
am Server ungeprüft, wird er ihm Monate später als Hindernis der Abrechnung
noch einmal vorgelegt, ohne dass er weiß, warum.

**Die Sicherung gegen einen falsch, aber sicher gelesenen Wert ist die
Freigabe der Abrechnung** (Regel 8). Den Lesefehler, den ADR 0206 als Grund
nennt, zum Beispiel einen verschobenen Mietbeginn, findet der Vermieter dort an
der Zeitanteilsrechnung, bevor etwas den Mieter erreicht. Das ist später als
bisher und wurde bewusst in Kauf genommen.

**Die Messbarkeit bleibt.** ADR 0206 begründete den zweiten Abgleich damit,
dass sich sonst nicht feststellen lässt, ob `klar` die Einstufung verdient.
Ein Abgleich, der beim Abschluss blind entsteht, liefert dieses Urteil nicht.
Was es liefert, ist eine spätere Berichtigung am Mietverhältnis eines Vertrags
mit Vermerk und Abgleich ohne Blick. Beides bleibt nach Punkt 2 stehen.

**Der Bestand bleibt ungeprüft, weil Lasse das so entschieden hat.** Diese
Verträge sind unter der alten Regel entstanden, und für sie war eine
Bestätigung zugesagt.

## Verworfene Alternativen

**(b) Das Abschließen bestätigt immer, auch beim zweiten Mal.** Es bliebe eine
blinde Bestätigung an einem Ort, der die Werte nicht mehr zeigt. Ein Vertrag,
der nach dem Abschluss hinzukommt, bliebe trotzdem ungeprüft.

**Die Abrechnung hält bei einem Vertrag mit Vermerk nicht mehr an, der Haken
bleibt aber falsch.** Dann hieße „ungeprüft“ an der Belegliste, am
Wiedereinstieg und an der Freigabe dreierlei. Jede Stelle, die heute
`vom_nutzer_geprueft` liest, müsste den Vermerk mitlesen, und die Oberfläche
zeigte weiter „Noch nicht bestätigt“, was Nico in #934 streichen will.

**Den zweiten Abgleich weiter schreiben, nur jetzt bei der Übernahme.** Er
hätte dieselben Werte wie der erste, nur mit `angesehen` wahr, und sagte damit
etwas Falsches.

**Den Bestand per Migration nachziehen.** Von Lasse abgelehnt.

## Folgen

- 2026-10-09: In ADR 0206 und ADR 0297 je eine datierte Folge mit Verweis auf
  diese Entscheidung.
- 2026-10-09: `schliesseAbUndBestaetige` (ADR 0206, Punkt 6) findet nach dieser
  Entscheidung nur noch Verträge aus dem Bestand. Es bleibt deshalb stehen.
- 2026-10-09: Die Anzeige liest den Zustand vom Server (`uebernahme`). Ein so
  übernommener Vertrag erscheint dort als geprüft, ohne Änderung an der
  Oberfläche. Wie die zugeklappte Karte ihn zeigt, ist #934, Punkt 4 (Nico).

## Offene Punkte

- [ ] 2026-10-09: Ob die Startseite einen Vertrag aus dem Bestand anzeigt, der
  noch ungeprüft ist, hängt am zweiten offenen Punkt aus ADR 0327.
