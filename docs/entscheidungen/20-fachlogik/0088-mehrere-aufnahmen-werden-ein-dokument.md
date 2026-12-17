---
id: 0088
titel: Mehrere Aufnahmen werden beim Lesen Blatt für Blatt zu einem Dokument verbunden, und was dabei entsteht, wird gezählt statt geschätzt
status: entschieden
datum: 2026-09-11
bereich: fachlogik
betrifft:
  - lib/beleg/gruppierung.ts
  - lib/beleg/seiten.ts
  - lib/beleg/verarbeitung.ts
  - lib/server/dokument.ts
  - lib/server/belege.ts
  - lib/vertrag.ts
  - supabase/migrations/0034_beleg_seiten.sql
  - supabase/migrations/0035_beleg_policy_ohne_rekursion.sql
grundlage: []
verwandt: [0005, 0035, 0037, 0040, 0051, 0058, 0072, 0073, 0079, 0083, 0085]
ersetzt:
geprueft: entfaellt
---

## Kontext

Am 2026-09-11 liefen zum ersten Mal alle zwölf Aufnahmen eines Vertragsordners
durch den Belegweg. Das Ergebnis war für jedes Blatt einzeln richtig und als
Ganzes unbrauchbar:

- Die Seiten 4 bis 9 des Mietvertrags bekamen je „Auf dem Vertrag ist kein
  Mieter mit Nachnamen zu lesen“ als **schweren** Befund und Konfidenz 0. Auf
  einer Seite mit Schönheitsreparaturen steht kein Mietername, und das ist
  richtig so.
- Die Kaltmiete stand auf Seite 3, die Wohnfläche auf Seite 1, die Kaution auf
  Seite 8. Kein einziges Blatt trug, was ein Mietverhältnis braucht.
- Die zweite Seite des Erhöhungsschreibens, die unterschriebene Zustimmung vom
  23.05.2025, wurde als `informationsblatt` eingeordnet und mit dem
  Rechnungsschema gelesen. Das Datum der Zustimmung, das über die Wirksamkeit
  der Erhöhung entscheidet, kam nirgends an.

`lib/beleg/gruppierung.ts` beantwortet diese Frage seit ADR 0058 — aber für
einen ganzen Stapel auf einmal, und aufgerufen wird sie nur von den
Messskripten. Der Server hat den Stapel nie: er liest ein Blatt je Anfrage
(ADR 0079), und der Text, an dem sich alles entscheidet, entsteht erst beim
Lesen.

**Es gibt keinen Sollwert dafür, welche Blätter zusammengehören.** ADR 0058
sagt das selbst: die 60 Dokumente aus 124 Aufnahmen sind eine Schätzung aus
denselben Modellantworten, keine Zählung am Papier. Lasse hat am 2026-09-11
entschieden, trotzdem zu bauen und stattdessen **zu zählen**: was das System
verbindet, wird mit Seitenzahl und Anschlussgrund festgehalten, und daraus
lässt sich später je Dokumentart nachmessen.

## Entscheidung

**Verbunden wird beim Lesen, Blatt für Blatt.** `verarbeiteBeleg` zerfällt in
`ordneEin` (Durchgang 1: was für ein Blatt ist das, und was steht darauf) und
`leseMit` (Durchgang 2 mit einem genannten Fragebogen). Zwischen beiden fragt
der Server, ob dieses Blatt an das Dokument davor gehört. `verarbeiteBeleg`
bleibt als Hintereinanderschaltung unverändert bestehen.

Bis dahin wurde die Rohantwort des ersten Durchgangs **weggeworfen**. Sie
trägt den Seitentext, und der ist das Einzige, woran sich ein Blatt einem
Dokument zuordnen lässt.

**`gehoertDazu()` urteilt an sechs Merkmalen**, rein und ohne Modell:

| Merkmal | Was es erkennt |
|---|---|
| `seitenangabe` | „Seite 3 von 11“, und drei ist die nächste erwartete |
| `kennung` | dieselbe Rechnungs- oder Belegnummer |
| `fusszeile` | dieselbe Fußzeile, wörtlich, mindestens zwanzig Buchstaben |
| `gliederung` | die Paragraphenfolge läuft über die Blattgrenze weiter |
| `satzabbruch` | der Satz bricht unten ab und läuft oben weiter |
| `briefschluss` | Grußformel ohne eigene Anrede nach einem Brief mit Anrede |

Drei Widersprüche schlagen **jedes** Merkmal: eine andere Kennung, eine
Seitenangabe, die sich selbst Seite 1 nennt, und ein fast gleicher Text
(`duplikat`). Steht kein Widerspruch dagegen, genügt ein Merkmal.

**Im Zweifel wird getrennt**, schärfer als bei `gruppiere()`: dort liegt der
ganze Stapel vor und eine zu große Gruppe fällt beim Durchsehen auf, hier
entscheidet ein Blatt allein und niemand sieht es nach.

**Ein angeschlossenes Blatt wird mit dem Fragebogen des Kopfes gelesen**, nicht
mit dem, den seine eigene Einordnung nennen würde. Seite 7 eines Mietvertrags
trägt nichts, was sie als Mietvertrag ausweist.

**Vereinigt werden die Lesungen, nicht die Bilder.** `verschmelzeSeiten()`
nimmt je Feld den ersten nicht-leeren Wert in Seitenreihenfolge und hängt
Listen aneinander. Die frühere Seite gewinnt: die Anschrift steht im Kopf, und
was auf Seite 9 danebensteht, ist die des Bürgen. Was zwei Seiten verschieden
nennen, wird als **Seitenwiderspruch** gemeldet — neben der Gegenrechnung und
nie in ihr, denn die Konfidenz entsteht nach ADR 0037 aus den eigenen
Prüfungen.

**Gezählt wird in der Datenbank** (Migration 0034): `teil_von`, `seite`,
`seitenzahl`, `seiten_erwartet`, `anschluss_grund`, `aufgenommen_am`. Die
Extraktion des Kopfes bekommt die vereinigte Lesung mit der neuen Herkunft
`zusammengefuehrt` und ohne Rohantwort; jedes Blatt behält daneben seine
eigene.

**Die Belegliste führt nur Köpfe.** Ein elfseitiger Mietvertrag ist ein Eintrag
und nicht elf; die Folgeseiten stehen als `seiten` daran.

## Begründung

**Warum beim Lesen und nicht beim Abschicken einer Station.** Die Station weiß,
welche Dateien dazugehören, aber keine davon ist gelesen, und ohne Text ist
nichts zu beurteilen. Alle Blätter auf einmal zu lesen hieße, einen Aufruf je
Blatt in eine Anfrage zu legen — bei elf Seiten zweiundzwanzig Modellaufrufe in
einer Vercel-Funktion. Blatt für Blatt bleibt jede Anfrage so teuer wie heute.

**Warum Lesungen und nicht Bilder.** Ein PDF aus elf Fotos zu bauen bräuchte
eine Bildbibliothek, und die kommt nach ADR 0005 nicht dazu. Das Modell nimmt
ohnehin ein Dokument je Aufruf.

**Warum die sechs Merkmale und kein Modell.** ADR 0058 hat das gemessen: ein
nicht nachtrainiertes Modell trennt Stapel zu 9,4 Prozent vollständig richtig,
ein nachtrainiertes zu 80. Wir haben keines zum Nachtrainieren. Die vier neuen
Merkmale sind an dem Vertrag vom 2026-09-11 abgelesen und kosten nichts.

**Warum die frühere Seite gewinnt.** Ein Vertrag nennt seine Anschrift einmal,
im Kopf. Eine Rechnung nennt ihren Lieferanten im Briefkopf, und was im Fuß von
Seite 3 steht, ist die Bankverbindung. Die Reihenfolge der Blätter ist die
Reihenfolge der Wichtigkeit.

**Warum Seitenwidersprüche kein Befund sind.** Die Konfidenz aus ADR 0037 ist
aus nachrechenbaren Prüfungen gebildet; eine nachträglich eingeschobene Zahl
könnte niemand nachrechnen. Der Widerspruch sagt etwas über die Blätter, nicht
über ihren Inhalt — und er ist das Sicherheitsnetz gegen falsch
zusammengeklebte Dokumente.

**Warum `anschluss_grund` eine Spalte ist und nicht nur ein Zwischenwert.** Er
ist der eigentliche Ertrag dieser Entscheidung. Ohne Sollwert lässt sich nicht
sagen, ob eine Gruppierung richtig war — aber mit ihm lässt sich nach ein paar
Wochen fragen: welches Merkmal trägt wie oft, bei welcher Dokumentart, und wie
oft weicht die erfasste Seitenzahl von der angekündigten ab. Das ist die
Messung, die ADR 0058 fehlt.

## Verworfene Alternativen

**Auf einen Sollwert warten.** Er entsteht nur, wenn jemand 124 Aufnahmen von
Hand den richtigen Dokumenten zuordnet, und das steht seit dem 2026-09-02 als
offener Punkt in ADR 0058. Solange bleibt jedes Blatt ein halbes Dokument. Die
Zählung in der Datenbank ist der Weg, den Sollwert nebenbei entstehen zu
lassen.

**Beim Abschicken der Station gruppieren.** Siehe Begründung: kein Text, und
alle Aufrufe in einer Anfrage.

**Den Abstand zwischen zwei Aufnahmen als Merkmal.** Gemessen wertlos: Median
fünf Sekunden, neunzig Prozent unter neun, und zwischen „nächste Seite“ und
„nächstes Dokument“ liegt keine Lücke (ADR 0058). Die Aufnahmezeit wird
trotzdem festgehalten — als **Reihenfolge**, nicht als Trennung.

**Eine eigene Spalte für die Lesung je Seite.** Sie steht schon in
`beleg_extraktion.rohantwort` unter `documentAnnotation`; `gelesenAus()` holt
sie von dort. Eine zweite Spalte wäre dieselbe Auskunft an einem zweiten Ort.

**Im Zweifel zusammenlassen.** Der Kommentar an `gruppiere()` sagt das bis
heute, und er widerspricht der Entscheidung in ADR 0058. Ein falsch
angeklebtes Blatt verschmilzt seine Werte mit einem fremden Dokument, und die
Gegenrechnung addiert dann Beträge, die nichts miteinander zu tun haben. Für
`gehoertDazu()` gilt ausdrücklich: trennen.

## Folgen

2026-09-11: Migration 0034 gibt `beleg` sechs Spalten und vier Prüfregeln, dazu
einen Index auf `teil_von`. Die Zugriffsregel wächst um die Elternprüfung nach
ADR 0035.

2026-09-11: **Migration 0035 berichtigt 0034.** Die Elternprüfung dort war eine
Unterabfrage auf `beleg` selbst, und Postgres wendet die Regel auch darauf an:
`infinite recursion detected in policy for relation "beleg"`. Gefunden beim
ersten Testlauf, an einem Insert, der gar kein `teil_von` setzte — die Regel
bricht ab, bevor sie zum Vergleich kommt. **Die Annahme, `using` sei einfach
und deshalb sei die Unterabfrage unbedenklich, war falsch.** Der Weg heraus ist
eine Funktion mit `security definer`, die nur einen Wahrheitswert zurückgibt
und selbst gegen `auth.uid()` prüft. Zwischen dem Anwenden von 0034 und 0035
war auf der Übungsdatenbank jeder Insert auf `beleg` gesperrt, auch für andere
Sitzungen.

2026-09-11: Eine neue Herkunft `zusammengefuehrt`, in `lib/beleg/verarbeitung.ts`
und in `lib/vertrag.ts`. Sie steht nur am Kopf.

2026-09-11: `BelegGelesen` und `Beleg` tragen `teil_von`, `seite`,
`seitenzahl`, `seiten_erwartet`, `anschluss_grund`; `BelegGelesen` dazu
`seitenwidersprueche`, `Beleg` dazu `seiten`. Unter `app/` ist nichts geändert.

2026-09-11: Zwei neue Dateien im Kern, `lib/beleg/seiten.ts` und
`lib/server/dokument.ts`, dazu die neue Testdatei
`lib/beleg/__tests__/seiten.test.ts`.

2026-09-11: **An den zwölf Aufnahmen gemessen, aus denen diese Entscheidung
entstanden ist.** Ohne Datenbank, mit echtem Modellaufruf, in der Reihenfolge
der Aufnahmezeit:

| | Ergebnis |
|---|---|
| Zwölf Aufnahmen ergeben | zwei Dokumente |
| Erhöhungsschreiben | zwei Blätter, verbunden über `briefschluss` |
| Mietvertrag | zehn Blätter, neunmal `seitenangabe`, einmal `gliederung` |
| Trennung dazwischen | `eigener_anfang`, weil das Blatt sich Seite 1 nennt |
| Angekündigt gegen erfasst | elf gegen zehn, gemeldet |

Der Vertrag trägt danach Mieter, Kaltmiete 900,00, Vorauszahlung 160,00 und
Mietbeginn 01.06.2010 — vorher stand jede dieser Angaben auf einem anderen
Blatt, und sechs Blätter hatten Konfidenz 0. Das Erhöhungsschreiben trägt die
neue Miete, den Stichtag und das Datum der Zustimmung von Seite 2.

Die `gliederung` hat genau einmal getragen, an dem Blatt, dessen Seitenangabe
nicht zu lesen war. Ohne sie wäre der Vertrag dort in zwei Dokumente
zerfallen.

2026-09-11: **Listen werden ohne Wiederholung angehängt.** Beim ersten Lauf
zählte das Erhöhungsschreiben **vier** Mieter: beide Blätter nennen Beate Frey
und Uwe Fleischer, im Anschriftenfeld und über den Unterschriften. Verglichen
wird über alle Felder eines Eintrags **außer der Fundstelle** — die ist der
wörtliche Ausschnitt von genau diesem Blatt und deshalb auf jeder Seite eine
andere. Gefunden nur durch die Messung; kein Test hätte darauf gezeigt.

2026-09-11: **Die Widersprüche zeigen sofort etwas Echtes.** Auf dem Vertrag
liest das Modell die Fußzeile des Vordrucks als Vermieter — „Verlag für
Hausbesitzer GmbH“ auf drei Blättern gegen „Erika u. Max Mustermann GbR“ auf
Seite 1. Die frühere Seite gewinnt, und das ist hier richtig. Auf dem
Erhöhungsschreiben steht die Unterzeichnerin gegen die absendende GbR, ebenso.
Beides wäre ohne die Meldung unsichtbar geblieben.

2026-09-11: **Zwei Lesefehler des Modells, beide von der Gegenrechnung
gefangen.** Das handschriftliche Zustimmungsdatum wurde als 23.05.**2015**
gelesen; die Probe aus ADR 0085 meldet, dass die Zustimmung vor dem Schreiben
liegt. Und die Kaution über 1.800,00 kam unlesbar zurück, was einen schweren
Befund auslöst. Keiner der beiden hat mit dem Verbinden zu tun — sie fallen
nur jetzt auf, weil das Dokument als Ganzes geprüft wird.

2026-09-23: `beleg_kopf_gehoert_mir` liegt seit Migration 0059 im Schema
`intern`. In `public` war sie über `/rest/v1/rpc` auch ohne Anmeldung
aufrufbar; `revoke ... from public` aus Migration 0035 traf das Recht nicht,
das Supabase `anon` einzeln vergibt. → ADR 0192

2026-09-29: **Am echten Bestand haben drei Merkmale fremde Dokumente
verbunden** (Issue #460): `briefschluss` über das „einverstanden“ eines
Vertragsvordrucks, `satzabbruch` über eine Unterschrift und einen Randaufdruck.
Dazu kommt ein vierter Widerspruch, `andere_art`: zwei verschiedene erkannte
Arten werden nicht verbunden, außer sie sind verwandt oder die gedruckte
Seitenangabe oder dieselbe Kennung setzt das Dokument fort. Die
Zustimmungsseite eines Schreibens ist seither ein eigenes Merkmal,
`zustimmung`. Und gelesen und angehängt wird seither ganz oder gar nicht; die
vereinigte Lesung entsteht nur am Kopf, den das Umhängen hinterlässt
(Issue #461), und nie an einem bestätigten. → ADR 0218

2026-10-05: **Hinter diesem Verbinden liegt eine zweite Stufe → ADR 0278.**
Ist jedes Blatt einer Station gelesen, spielt `regelvorschlag()` dieses
Verbinden über den ganzen Stapel nach, und ein Sprachmodell entscheidet mit
diesem Vorschlag als Zeichen für das Zusammengehören, welche Blätter ein
Dokument bilden. Das Verbinden beim Lesen bleibt, wie es hier steht: es ist die
erste Stufe, es bestimmt, mit welchem Fragebogen ein Blatt zuerst gelesen wird,
und für Blätter ohne Station ist es das einzige. Neuer Anschlussgrund
`sprachmodell`.

2026-10-05: **Eine Uhr gilt nur noch für einen Stapel, der nicht gemischt ist
→ ADR 0278.** Festlegung von Lasse: in einem Stapel aus Fotos und PDF kommen
die Fotos nach ihrer einen Uhr und dahinter die PDF nach ihrer Ablagezeit, und
jede PDF steht zunächst für sich — sie sucht keinen Anschluss und ist für kein
Blatt ein Kandidat (`ordneStapel`, `ordneBlaetter`). Eine PDF erkennt die
Software an der Endung; ein Foto ohne Aufnahmezeit in einem Fotostapel lässt
wie bisher alle nach der Ablagezeit ordnen. Der
Abschnitt „Zwei Uhren im Vergleich“ unter Offene Punkte bleibt richtig: zwei
Uhren werden weiterhin nie verglichen. Ein Kopf mit dem Vermerk
`zusammengefuegt` ist beim Lesen kein Kandidat mehr.

2026-10-14: Beim Lesen schließt kein Blatt mehr an, auch keines ohne Station
(ADR 0362). Das Verbinden dieser Entscheidung lebt nur noch im Vorschlag der
Regeln beim Zusammenfügen (ADR 0278, Punkt 4, fortgeführt in ADR 0362).

## Offene Punkte

2026-09-11: **Die Reihenfolge hängt am Upload.** Der Vorgänger ist das Blatt
mit der nächstkleineren Aufnahmezeit, ersatzweise Ablagezeit. Lädt jemand Seite
7 vor Seite 3 hoch, ist die Reihenfolge falsch und der Anschluss misslingt. Das
ist beobachtbar, sobald ein Vermieter einen Ordner in einem Zug auswählt, und
nicht gemessen.

2026-09-18: **Beobachtet, und jetzt gemessen.** Vier Dokumente in einem Zug
hochgeladen, die Dateien dabei von unten nach oben markiert — in der Liste
standen zwölf. `tests/dokumentreihenfolge.test.ts` hält den Fehler als Zahl
fest: ein Vertrag mit elf Blättern ergibt umgekehrt zehn Dokumente statt eines,
vier Dokumente zu je drei Blatt ergeben acht. Der Grund liegt an dem Punkt, an
dem diese Entscheidung die Seitenangabe zum stärksten Merkmal erklärt: sie wird
nur als Bestätigung der nächsten erwarteten Seite benutzt, nie als Platzangabe,
und eine Seitenangabe, die nicht passt, gilt als Widerspruch. Rückwärts ist das
jedes Blatt.

2026-09-18: **Entschieden und behoben → ADR 0115.** Die gedruckte Seitenangabe
bestimmt jetzt den Platz, statt ihn nur zu bestätigen, und ein Dokument wird
nachträglich umgehängt, wenn Seite 1 zuletzt ankommt. Der Satz dieser
Entscheidung, „im Zweifel wird getrennt", gilt dadurch **nicht mehr
uneingeschränkt**: für `mietvertrag` und `eigene_abrechnung` ist er gelockert,
weil beides Sperrfächer sind und ein zu groß geratenes Dokument dort keine
Kostenzeile erzeugen kann. Für alle übrigen Arten bleibt er unverändert. Die
Zahlen nach dem Umbau: elf Blätter rückwärts ergeben wieder ein Dokument, vier
Dokumente zu je drei Blatt wieder vier; bei `rechnung` bleibt es bei zehn.

2026-09-18: **Zwei Uhren im Vergleich, berichtigt.** `reihenfolge()` bildete
`aufgenommen_am ?? erstellt_am` je Zeile und hielt damit EXIF-Aufnahmezeiten
gegen Ablagezeiten. In einem Stapel, in dem ein einziges Blatt keine
EXIF-Angabe trägt — ein PDF, ein Bildschirmfoto, ein umgewandeltes HEIC —,
rutschte genau dieses Blatt an das Ende, gleichgültig wo es hingelegt worden
war. `ordneBlaetter()` nimmt jetzt eine Uhr für den ganzen Stapel: die
Aufnahmezeit nur, wenn jedes Blatt eine trägt, sonst für alle die Ablagezeit.
Verglichen wird als Zeitpunkt und nicht mehr mit `localeCompare`. Der offene
Punkt darüber bleibt davon unberührt.

2026-09-11: **Ein nachgereichtes Blatt kommt nicht mehr hinein.** Wer Seite 5
vergisst und später nachlädt, bekommt einen eigenen Kopf. `verschmelzeSeiten`
sortiert nach Seitenzahl und wäre darauf vorbereitet; was fehlt, ist ein Weg,
zwei Dokumente von Hand zu verbinden.

2026-09-29: Die Gegenrichtung gibt es seit ADR 0218: ein Dokument aus
mehreren Dateien lässt sich von Hand aufteilen
(`POST /api/belege/[id]/aufteilen`), eine zu Unrecht angehängte Datei als
eigenes Dokument abspalten. Verbinden weiterhin nicht.

2026-09-11: **Wird der Kopf neu gelesen, entsteht seine vereinigte Lesung nicht
neu.** Sie hängt am Anschluss eines Blattes. Ein erneutes Lesen des Kopfes legt
seine eigene Lesung daneben, und die jüngste gewinnt in der Liste — damit stünde
dort wieder das halbe Dokument. Zu lösen, sobald es eine Stelle gibt, an der ein
Kopf erneut gelesen wird.

2026-09-11: **Löschen und Umhängen kennen die Seiten noch nicht.**
`entferneBeleg` an einem Kopf lässt seine Folgeseiten stehen, und
`ordneBelegZu` zieht nur die Datei des Kopfes um. Beides ist zu ergänzen, bevor
ein Vermieter die Oberfläche dafür bekommt.

2026-09-29: **Das Löschen ist erledigt → ADR 0218.** Der Satz oben stimmte nur
für die Dateien; die Zeilen der Folgeseiten gingen über die Kaskade mit, samt
ihren Lesungen (Issue #462). `entferneBeleg` entfernt jetzt genau die eine
Datei und löst vorher, was an ihr hängt: jede wird ein eigenes Dokument,
ungelesen, sofern sie nicht bestätigt ist, und behält ihre Datei. Wird ein
angehängtes Blatt entfernt, entsteht sein Kopf ohne es neu. `ordneBelegZu`
zieht weiterhin nur die Datei des Kopfes um; das bleibt offen.

2026-09-11: **Die Oberfläche zeigt nichts davon.** Seitenzahl, Anschlussgrund
und Widersprüche stehen im Vertrag und werden nirgends angezeigt. Das gehört zu
Issue #40, dem Prüfbildschirm.

2026-09-11: **`gruppiere()` und `gehoertDazu()` stehen nebeneinander.** Die eine
zerlegt einen Stapel, die andere beurteilt ein Blatt; sie teilen die Merkmale
`seitenangabe` und `kennung`, aber nicht die vier neuen. Wer die Messskripte
das nächste Mal laufen lässt, misst mit weniger Merkmalen als das Produkt
benutzt. Zusammenzulegen wäre richtig und ist hier nicht gemacht.

2026-09-11: **`EURO` gilt nicht als bloße Beschriftung.** Auf dem Vertrag steht
in jeder leeren Betragszeile „EURO“; gibt das Modell das als Wert zurück,
verdrängt es beim Verschmelzen einen echten Wert von einer späteren Seite. Die
Liste in `feldverzeichnis.ts` kennt das Wort nicht. Nicht gemessen, deshalb
nicht ergänzt.

2026-09-11: **Die vereinigte Rohfassung hat jetzt einen Ort.** Der offene Punkt
"eine eigene Spalte fuer die Lesung" stand hier als verworfene Alternative, und
fuer ein einzelnes Blatt gilt das weiter. Fuer den Kopf eines mehrseitigen
Dokuments nicht: seine Lesung kommt von keinem Aufruf, und `rohantwort` ist
dort null. Beim Bauen des Vertragsvorschlags waere deshalb jeder mehrseitige
Vertrag ohne Anschrift geblieben. Migration 0036 gibt `beleg_extraktion` die
Spalte `gelesen`; siehe ADR 0089.
