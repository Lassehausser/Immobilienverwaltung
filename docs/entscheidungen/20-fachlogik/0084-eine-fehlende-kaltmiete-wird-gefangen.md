---
id: 0084
titel: Eine nicht gelesene Kaltmiete wird von der Summenprobe gefangen, und Synonyme sagen dem Modell, wie ein Feld auf dem Blatt heißt
status: entschieden
datum: 2026-09-11
bereich: fachlogik
betrifft:
  - lib/beleg/pruefung.ts
  - lib/beleg/summenprobe.ts
  - lib/beleg/synonyme.json
  - lib/beleg/schemata.ts
  - scripts/messe-extraktion.mjs
grundlage: []
verwandt: [0037, 0040, 0042, 0056, 0072, 0073, 0083]
ersetzt:
geprueft: entfaellt
---

## Kontext

Am 2026-09-11 lief zum ersten Mal ein echter Mietvertrag mit der Verankerung
aus ADR 0083 durch den Belegweg: ein Formular des Verlags für Hausbesitzer,
Fassung 07/2009, elf Seiten, je Seite ein Foto. Auf Seite 3 steht
handschriftlich:

    a) Wohnung                                        900,00 EURO
    e) sonstige Betriebskosten-Vorauszahlungen        160,00 EURO
    zusammen                                        1.060,00 EURO

Das Modell las die Vorauszahlung und die Gesamtmiete. **Die Kaltmiete las es
nicht** — in vier Läufen hintereinander nicht, mit demselben Bild und demselben
Fragebogen. Das war keine Streuung.

Die Texterkennung hatte den Betrag. In der Textebene steht das Wort `900,00`
mit einer Sicherheit von 0,989. Verloren ging er beim Zuordnen: die
Tabellenzeile kommt ohne ihre gedruckte Beschriftung an, als leere Zelle,
Betrag, EURO. Das Wort Kaltmiete kommt auf dem Blatt nirgends vor, und die
Feldbeschreibung im Fragebogen nannte „Grundmiete oder Nettokaltmiete“, nicht
„Wohnung“.

Und niemand hat es gemerkt. Die Verankerung kann es nicht: sie misst, wie klar
ein *gelesener* Wert zu lesen war, und über einen nicht gelesenen sagt sie
nichts — das ist richtig so und steht in ADR 0083. Die Summenprobe in
`pruefeMietvertrag` könnte es: 1.060,00 minus 160,00 sind 900,00, die Differenz
stand rechnerisch da. Aber die Probe lief nur, wenn die Kaltmiete gelesen war.
Sie setzte genau dann aus, wenn sie gebraucht wurde.

Die Konfidenz des Blattes lag bei 0,49, aber aus einem anderen Grund: auf einer
Mietseite steht kein Mietername, und das ist ein schwerer Befund. Die Zahl sah
schlecht aus und zeigte auf die falsche Stelle.

Was hier eingeführt wird, ist die Antwort auf diesen einen gemessenen Fall.
Was daneben noch möglich wäre, steht unter Offene Punkte, mit Empfehlung.

## Entscheidung

**Erstens: die Summenprobe läuft in beide Richtungen.** Steht eine Gesamtmiete
auf dem Blatt und wurde die Kaltmiete nicht gelesen, ist das ein **schwerer
Befund am Feld `kaltmiete`**. Wurde dabei mindestens eine Vorauszahlung
gelesen und ist die Differenz positiv, nennt der Befund sie im Klartext, und
`GepruefterMietvertrag.kaltmieteRechnerischCent` trägt sie als Zahl.

Das ist ein **Vorschlag und nie der Wert.** Er steht nicht in `kaltmieteCent`:
was gelesen und was gerechnet wurde, bleibt auseinander, und ob der Vorschlag
stimmt, entscheidet der Vermieter am Blatt (AGENTS.md Regel 8). Ohne gelesene
Vorauszahlung gibt es den Befund, aber keinen Vorschlag — die Differenz wäre
dann die ganze Gesamtmiete, und die kann eine Warmmiete sein. Ein falscher
Vorschlag ist schlimmer als keiner.

**Zweitens: eine Synonymliste neben den Fragebögen.** `lib/beleg/synonyme.json`
sagt je Fragebogen und je Feld, wie das Feld auf echten Blättern heißt (`auch`),
wo es auf einem verbreiteten Formular steht (`hinweis`), und an welchem Beleg
der Eintrag entstanden ist (`gesehen`). `schemata.ts` hängt beides an die
Feldbeschreibung, bevor der Fragebogen zum Modell geht. Die Schemadateien
bleiben unverändert; gearbeitet wird an einer Kopie.

**Ein Eintrag entsteht aus einer Messung, nicht aus einer Vermutung.** Erst
wenn das Modell ein Feld an einem echten Blatt ausgelassen oder verwechselt
hat, kommt eine Zeile dazu, und `gesehen` nennt das Blatt. Ein Test verlangt
das Feld: ein Eintrag ohne Beleg ist keiner. Die Liste soll in den kommenden
Wochen mit jedem Testlauf wachsen — sie ist der Ort, an dem festgehalten wird,
was Formulare anders nennen als der Fragebogen.

**Die Messskripte lesen dieselben Fragebögen wie das Produkt.**
`scripts/messe-extraktion.mjs` nahm die Schemadateien bisher roh; seit dieser
Entscheidung nimmt es `SCHEMATA` aus `schemata.ts`, also mit Synonymen. Sonst
misst die Messstrecke mit einem anderen Fragebogen, als das Produkt liest —
genau der Fall, den ADR 0037 verbietet.

## Begründung

**Warum die Probe zuerst und die Synonyme danach.** Die Probe ist Arithmetik:
kein Modell, kein Aufruf, keine Streuung, und sie fängt diesen Fall in jedem
Lauf. Die Synonyme wirken am Modell und lassen sich ohne Sollwerte nicht
messen. Nach dem Einbau las das Modell die 900,00 in drei von drei Läufen mit
Wortsicherheit 0,989 — das ist eine Beobachtung an einem Blatt und keine
Messung. Beides zusammen: die Synonyme senken die Häufigkeit des Fehlers, die
Probe fängt, was übrig bleibt.

**Warum der Vorschlag nicht in `kaltmieteCent` steht.** Zwei Quellen in einem
Feld heißen, dass später niemand mehr sagen kann, welche es war. Die Trennung
von gelesen und gerechnet ist dasselbe Argument, mit dem ADR 0037 und 0042 die
Konfidenz aus der Gegenrechnung und die Sicherheit aus der Verankerung
auseinanderhalten. Und Regel 8 gilt auch für einen Vertrag: ein Wert, den der
Vermieter nicht bestätigt hat, ist ein Entwurf.

**Warum ohne Vorauszahlung kein Vorschlag.** Auf einem Vertrag, der nur eine
Gesamtmiete nennt, ist nicht zu sagen, ob sie kalt oder warm ist. Die Differenz
wäre dann die Gesamtmiete selbst — und eine Warmmiete als Kaltmiete
vorzuschlagen wäre genau der Lesefehler, den diese Entscheidung verhindern
soll, nur aus der anderen Richtung.

**Warum eine eigene Datei und nicht die Schemadatei.** Die Schemadatei sagt,
**was** ein Feld ist; die Synonymliste, **wie es auf Blättern heißt**. Das
erste ändert sich mit dem Fachverständnis, das zweite mit jedem neuen
Formular. Wer beides in eine Datei schreibt, muss bei jedem gemessenen
Fehlgriff das Schema anfassen — und das Schema ist das, was die Messstrecke
über Läufe hinweg vergleichbar hält.

**Warum `gesehen` Pflicht ist.** Eine Synonymliste, die aus dem Gedächtnis
gefüllt wird, wächst schnell und trägt nichts. Jeder Eintrag, der ein Blatt
nennt, ist nachprüfbar, und ein Eintrag, der keines nennt, ist eine Vermutung
über das Modell. Die Liste soll die Fehler der Messungen sammeln, nicht die
Einfälle der Schreibenden.

## Verworfene Alternativen

**Den Vorschlag direkt in `kaltmieteCent` schreiben.** Bequem für die
Oberfläche, und genau deshalb falsch: das Feld hieße dann „gelesen oder
gerechnet“, und die Verankerung, die nur zu Gelesenem etwas sagt, stünde daneben
ohne Bezug.

**Die Probe als leichten Befund.** Die Kaltmiete geht in keine
Betriebskostenabrechnung ein, das Feldverzeichnis führt sie unter `kann`. Aber
sie geht in den Zahlungsabgleich und in jede Mieterhöhung (ADR 0077), und ein
Vertrag, dessen Miete fehlt, obwohl die Summe dasteht, ist ein Lesefehler und
keine Lücke im Blatt. Ein Lesefehler wiegt schwer.

**Die Synonyme in die Schemadatei schreiben.** Siehe Begründung. Dazu käme,
dass die Messstrecke jede Schemaänderung als Bruch in der Vergleichbarkeit
verbucht (ADR 0042, Folgen) — die Synonymliste soll aber wöchentlich wachsen.

**Die Synonyme aus dem Feldverzeichnis ableiten.** `VERZEICHNIS` sagt, welche
Felder eine Dokumentart hat und wozu; es weiß nichts über Formulare. Die
Auskunft „auf diesem Vordruck heißt es Wohnung“ hat dort keinen Platz.

**Nur die Synonyme, ohne die Probe.** Der Fehler wäre seltener, aber unbemerkt,
wenn er auftritt. Das Modell ist nicht die Stelle, an der ein Rechenfehler
sicher gefangen wird — Regel 3 sagt es für die Abrechnung, und der Grund gilt
hier genauso.

## Folgen

2026-09-11: `pruefeMietvertrag` erzeugt in diesem Fall einen schweren Befund
und deckelt die Konfidenz bei 0,49. Die Konfidenz eines solchen Blattes fällt
damit — zu Recht: sie war vorher zu hoch, nicht zu niedrig.

2026-09-11: `GepruefterMietvertrag` hat ein Feld mehr,
`kaltmieteRechnerischCent`. Wer den Vertrag anzeigt, kann es als Vorschlag ins
Feld schreiben, markiert, nie still.

2026-09-11: Vier Einträge in `synonyme.json`, alle vom Formular des Verlags
für Hausbesitzer: Kaltmiete, beide Vorauszahlungen, Gesamtmiete. Drei davon
beschreiben Felder, die gelesen *wurden* — sie stehen dort, damit das Modell
die ganze Zeilengruppe als eine erkennt, und `gesehen` sagt, dass sie gelesen
wurden.

2026-09-11: Eine neue Testdatei `lib/beleg/__tests__/schemata.test.ts`. Sie
hält die Synonymliste gegen die Schemadateien, verlangt `gesehen` und prüft,
dass der Anbau in `SCHEMATA` ankommt und die Datei unverändert lässt.

2026-09-11: Die Messstrecke misst ab jetzt mit Synonymen. Läufe von vor diesem
Tag sind für Mietverträge nicht unmittelbar vergleichbar; für Rechnungen und
Messdienstpakete ändert sich nichts, weil ihre Listen leer sind.
2026-09-29: Die Umrechnung der Kaution in Mark (Issue #315) versteht die
Schreibweise mit Strich („550,--DM“, „2.100,-- DM“) und erkennt die Mark auch
am Ausschnitt oder am ganzen Vertrag, wo das Modell sie beim Wert weggelassen
hat — auch an einer Lesung von vor ADR 0219 und an einem Vertrag, dessen Miete
in Euro steht. Die übrigen Mietbeträge eines Vertrags in Mark werden seit
ADR 0219 gar nicht umgerechnet: ein Vorschlag wäre dort die Miete von damals.
- 2026-10-26: War als Kaltmiete die Gesamtmiete gelesen und steht eine
  Vorauszahlung daneben, wird die Kaltmiete geleert, der Vorschlag gilt, und
  nach ihm wird gefragt (ADR 0423, Issue #1239).
- 2026-11-11: Die Summenprobe steht in `lib/beleg/summenprobe.ts`. Die Maske
  fragt sie über `gesamtmieteGehtAuf` in `lib/rechnen.ts` mit den
  eingetippten Beträgen, damit ein korrigierter Betrag ihren Hinweis nicht
  stehen lässt; geht sie auf, verwirft die Maske nur `vertrag_gesamtmiete`
  und `vertrag_kaltmiete_gerechnet`. Was die Probe am Server dafür braucht,
  liefert der Vorschlag in `pruefwerte` mit: die Gesamtmiete der Probe, zwei
  Beträge an ihrer Stelle (ADR 0427), die Mehrwertsteuer (ADR 0341) und die
  Sachen, die die Maske nicht zeigt, mit ihrer Stelle unter den leeren
  Kästchen (ADR 0401). #1649, Punkt 1, Weg a. Die
  Probe selbst ist unverändert.

## Offene Punkte

2026-09-11: **Unerklärte Beträge auf dem Blatt.** Der stärkste Fang, der hier
noch nicht gebaut ist. Die Verankerung sagt für jeden gelesenen Wert, wo er
steht; die Umkehrung fehlt: welche Beträge auf dem Blatt stehen, auf die *kein*
gelesener Wert zeigt. Auf Seite 3 wäre `900,00` mit `EURO` dahinter ein Betrag
ohne Feld gewesen — ohne Modell, ohne Formularwissen, allein aus Textebene und
Verankerung. Für Rechnungen mit vielen Zeilen wird das laut; für Verträge und
Pakete mit wenigen Beträgen ist es scharf. Braucht einen Ort neben der
Verankerung (eigene Spalte oder Ableitung beim Lesen) und ist deshalb eine
eigene Entscheidung. **Empfehlung: als Nächstes.**

2026-09-11: **Gezielte Nachfrage.** Fehlt ein Pflichtfeld und stehen
unerklärte Beträge da, könnte ein zweiter, enger Modellaufruf fragen: „Welcher
dieser Beträge ist die Kaltmiete?“ Kostet Geld je Blatt und hängt am Modell.
Erst, wenn die Probe und die unerklärten Beträge nicht reichen.

2026-09-11: **Ein Formularkatalog.** Das Formular des Verlags für Hausbesitzer
ist weit verbreitet und an seiner Fußzeile zu erkennen. Wer es erkennt, kennt
die Zeilenfolge unter „Die Miete beträgt monatlich für“ und kann die Beträge
nach Zeile zuordnen, ohne Beschriftung und ohne Modell. Das ist die
Synonymliste eine Ebene höher: nicht „wie heißt das Feld“, sondern „wo steht
es“. Sinnvoll, sobald zwei oder drei Vordrucke im Bestand mehrfach vorkommen.

2026-09-11: **Jedes Foto ist ein eigener Beleg.** Seite 3 bekommt „kein
Mieter“ als schweren Befund, weil auf einer Mietseite kein Name steht. Der
Befund ist richtig und die Konfidenz sagt trotzdem nichts über das Blatt.
`lib/beleg/gruppierung.ts` kann einen Stapel zu einem Dokument zusammenfassen,
hängt aber nicht im Serverweg. Das ist eine Frage an den Upload, nicht an die
Prüfung.

2026-09-11: **Die Konfidenz zeigt auf die falsche Stelle.** Vor dieser
Entscheidung stand das Blatt bei 0,49 wegen des fehlenden Mieters; nach ihr
steht es bei 0,49 wegen der fehlenden Kaltmiete *oder* des Mieters. Die Zahl
kann nicht sagen, welcher. Wer entscheidet, liest die Befunde — ADR 0037 sagt
das seit dem ersten Tag, und dieser Fall zeigt, warum.
