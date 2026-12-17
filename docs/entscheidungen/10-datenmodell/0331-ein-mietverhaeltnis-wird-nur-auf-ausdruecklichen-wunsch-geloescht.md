---
id: 0331
titel: Ein Mietverhältnis wird nur gelöscht, wenn es ausdrücklich zum Entfernen genannt ist; was in der Liste fehlt, bleibt stehen
status: entschieden
datum: 2026-10-09
bereich: datenmodell
betrifft:
  - lib/server/stammdaten.ts
  - app/api/einheiten/[id]/mietverhaeltnisse/route.ts
grundlage: []
verwandt: [0064, 0142, 0191, 0265, 0270, 0330]
ersetzt:
geprueft: entfaellt
---

## Kontext

Im Einrichtungslauf vom 2026-10-08 hat Nico im Schritt Mieter auf „Weiter“
geklickt. Danach fehlten fünf Mietverhältnisse aus Verträgen, darunter ein
Gewerbe, ohne dass es eine Meldung gab (#933). Im Verlauf stehen nur ihre
Löschungen, alle innerhalb der Speicherfolge von „Weiter“. Das passt nur zu je
einer leeren Liste für ihre Einheiten. Auf „Entfernen“ hat Nico nicht
geklickt. Wie die Karten aus dem Formular verschwanden, ist ungeklärt.

Der Server hat getan, was festgelegt ist. Die Seite schickt je Einheit die
ganze Liste ihrer Mietverhältnisse. Der Server legt an, was neu ist, ändert,
was er wiedererkennt (ADR 0191, ADR 0270), und löscht, was fehlt. Einen eigenen
Weg zum Löschen eines Mietverhältnisses gibt es nicht. Vier Stellen schicken
diese Liste: der Schritt Mieter, die Mieterseite eines Objekts, die Karten für
fehlende Angaben und die Karte „Ändern“ auf der Abschlussseite. Auch wer nur ein
einziges Feld ändert, schickt die ganze Liste.

Geschützt ist heute nur ein Mietverhältnis mit Geschichte: Zahlungen, eine
Mieterhöhung, ein Platz in einer Abrechnung, ein versandtes Schreiben (ADR
0191, Drittens). Ungeschützt ist alles davor, also genau die Zeit der
Einrichtung.

Dabei hat sich ein zweiter Weg zum selben Verlust gezeigt. Ist eine dieser
Seiten in einem Fenster offen und wird in einem anderen ein weiterer Vertrag
für dieselbe Einheit übernommen, kennt das erste Fenster das neue
Mietverhältnis nicht. Speichert es, löscht der Server das neue still.

Nico hat die Seite mit #946 abgesichert: „Entfernen“ fragt auch in der
Einrichtung nach, und „Weiter“ nennt vorher, was gelöscht würde. Er hat dazu
gefragt, ob auch der Server eine leere Liste ablehnen oder nachfragen soll.
Lasse hat am 2026-10-09 entschieden.

## Entscheidung

**1. Speichern legt an und ändert. Gelöscht wird nur, was die Liste
ausdrücklich zum Entfernen nennt.** Ein solcher Eintrag trägt die Kennung des
Mietverhältnisses und die Markierung zum Entfernen und sonst nichts.

**2. Ein gespeichertes Mietverhältnis, das in der Liste einfach fehlt, bleibt
unverändert stehen.** Der Rest der Liste wird gespeichert wie sonst. Es gibt
keine Absage und keine Rückfrage.

**3. Der Schutz aus ADR 0191 bleibt.** Ein ausdrücklich genanntes
Mietverhältnis mit Geschichte wird weiterhin nicht gelöscht, und die Absage
nennt, was daran hängt.

**4. Das gilt für jede Stelle, die die Liste schickt**, und für jedes
Mietverhältnis, ob aus einem Vertrag übernommen oder von Hand angelegt.

## Begründung

**Löschen ist eine eigene Handlung und kein Nebeneffekt des Speicherns.** Am
2026-10-08 ist eine leere Liste ohne Absicht angekommen, und der Server konnte
sie nicht von einer gewollten unterscheiden. Mit einer ausdrücklichen
Markierung kann er es: Was fehlt, ist kein Wunsch.

**Diese Lösung hätte den Vorfall verhindert, eine Versionsmarke nicht.** Die
übliche Sicherung gegen verlorene Änderungen ist eine Marke für den geladenen
Stand, mit der der Server veraltete Speicherungen ablehnt. Sie fängt den Fall
mit zwei Fenstern. Am 2026-10-08 hatte die Seite aber den aktuellen Stand und
schickte trotzdem leere Listen; die Marke hätte gepasst, und der Server hätte
gelöscht.

**So machen es auch andere Formulare mit Unterlisten.** In Ruby on Rails etwa
wird eine Unterzeile nur gelöscht, wenn das Formular sie ausdrücklich
markiert. Was nicht vorkommt, bleibt unberührt. Recherche vom 2026-10-09 für
Lasse; der Drei-Wege-Vergleich in Kubernetes läuft auf dasselbe hinaus: Es
wird nur gelöscht, was der Schreibende selbst hatte und jetzt weglässt.

**Stehen lassen und nicht ablehnen.** Eine Absage hätte die Seite neu laden
lassen müssen, und beim Neuladen ist das in Gefahr, was der Vermieter gerade
eingetippt hat. Wer etwas stehen lässt, verliert nichts, und der Vermieter
merkt nichts.

## Verworfene Alternativen

**Bleiben wie bisher; die Absicherung der Seite in #946 reicht.** Verworfen:
Sie schließt den bekannten Weg über „Entfernen“. Den unbekannten Weg vom
2026-10-08 und den Fall mit zwei Fenstern schließt sie nicht. Die anderen drei
Stellen, die die Liste schicken, deckt sie auch nicht ab.

**Nur eine ganz leere Liste ablehnen.** Verworfen: Es fängt nicht den Fall, in
dem von zwei Mietverhältnissen einer Einheit eines fehlt, und auch nicht den
mit zwei Fenstern.

**Jedes fehlende, nicht markierte Mietverhältnis mit Absage ablehnen.** Das war
die erste Empfehlung. Verworfen aus dem Grund oben: Die Absage zwingt zum
Neuladen.

**Eine Versionsmarke je Einheit.** Sie fängt den Fall mit zwei Fenstern, aber
nicht den vom 2026-10-08. Sie schließt diese Entscheidung nicht aus und kann
später dazukommen, wenn zwei Fenster dasselbe Mietverhältnis ändern und dabei
ein Wert verloren geht.

**Ein eigener Aufruf zum Löschen eines Mietverhältnisses.** Möglich, aber dann
liefe ein Formular über zwei Aufrufe, und die Seite müsste die Reihenfolge
halten. Die Markierung in derselben Liste hält Speichern und Entfernen in einem
Aufruf, wie bisher.

## Folgen

- Die Seite muss zum Entfernen die Markierung schicken. Solange sie ein
  Mietverhältnis nur weglässt, wird es nicht mehr gelöscht. Nach dem
  Neuladen steht es wieder da. Die Oberfläche zieht deshalb mit, bevor die
  Serverhälfte auf `main` geht oder im selben Zug.
- Erkennt der Server eine Eingabe ohne Kennung nicht wieder (Beginn **und**
  Hauptmieter geändert, ADR 0270), legt er wie bisher ein neues
  Mietverhältnis an. Das alte bleibt jetzt stehen, statt still zu gehen. Der
  Vermieter sieht dann zwei und entfernt eines. Ein Doppel ist sichtbar, ein
  Verlust nicht.
- Zwei Fenster, die **dasselbe** Mietverhältnis ändern, überschreiben sich
  weiter gegenseitig. Der überschriebene Wert steht im Verlauf (ADR 0265).
- 2026-10-09, beim Bau: Das Doppel aus dem zweiten Punkt entsteht nur, wenn
  sich die beiden Zeiträume nicht überschneiden. Überschneiden sie sich, und
  das ist der Normalfall, nimmt die Datenbank das neue nicht an
  (`mv_keine_ueberlappung`), und der Server sagt `ueberschneidung`. Gespeichert
  ist dann, was vor dem neuen in der Liste stand. Eingabe in der Form
  `{ id, entfernen: true }` (`Mietverhaeltnisentfernung` in `lib/vertrag.ts`).
