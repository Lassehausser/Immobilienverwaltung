---
id: 0143
titel: Der Wiedereinstieg fragt nach der Umlagepraxis des jüngsten übernommenen Abrechnungsjahres
status: entschieden
datum: 2026-09-20
bereich: produkt
betrifft:
  - lib/vertrag.ts
  - lib/server/profil.ts
grundlage: []
verwandt: [0066, 0094, 0097, 0099, 0112, 0117, 0124]
ersetzt:
geprueft: entfaellt
---

## Kontext

ADR 0124 gibt `Einrichtungsschritt` drei Ziele dazu, damit der Wiedereinstieg
nicht über das Prüfen hinwegspringt. Zwei davon sind eindeutig: ein gelesener
Mietvertrag ohne Übernahme, ein gelesenes Blatt der eigenen Abrechnung ohne
Übernahme.

Das dritte ist es nicht. Es lautet dort: „`upload/abrechnung/umlage`, solange
die Umlagepraxis des Hauses nicht bestätigt ist." Die Praxis hängt aber nicht
am Haus allein, sondern an **Haus und Jahr** — `umlagepraxis` trägt
`gilt_ab_jahr` und ist über `(objekt_id, kostenart_id, gilt_ab_jahr)`
eindeutig (Migration 0039). Und sie kennt keinen Zustand „unbestätigt": die
Zeile entsteht ausschließlich durch eine Bestätigungshandlung, `bestaetigt_am`
ist `not null` mit Vorgabewert. **Die Existenz einer Zeile ist die
Bestätigung.**

Damit ist „nicht bestätigt" ohne ein Jahr keine Frage, die sich beantworten
lässt. Heute umgeht die Oberfläche das, indem sie beim Praxis-Bildschirm die
letzten vier Jahre durchprobiert (`JAHRE_ZURUECK = 4`).

ADR 0124 nennt die drei Ziele ausdrücklich „Lasses Seite" und lässt das Jahr
offen. Entscheidung des Projektinhabers vom 2026-09-20.

## Entscheidung

**Der Wiedereinstieg fragt nach dem jüngsten Abrechnungsjahr, für das ein
Blatt übernommen ist.** Fehlt für dieses Jahr die bestätigte Praxis, ist
`upload/abrechnung/umlage` der nächste Schritt; ist sie da, gilt der Schritt
als erledigt.

Ältere Jahre werden **nicht** geprüft. Ist für 2023 nie bestätigt worden und
für 2024 schon, fragt die Einrichtung nicht nach 2023.

Gibt es kein übernommenes Blatt, gibt es auch kein Jahr — dann entfällt das
Ziel, statt auf ein geratenes Jahr auszuweichen.

## Begründung

**Weil die alte Gewohnheit überholt sein kann.** Eine Betriebskostenabrechnung
von vor drei Jahren kann nach einem Maßstab verteilt haben, der heute nicht
mehr gilt. Dass ein Wechsel von Fläche auf Verbrauch zulässig ist, steht als
Fachaussage in `docs/fachwissen/verteilerschluessel.md`, Abschnitt 9, mit
Prüfstatus `belegt`; hier wird sie nur benutzt und nicht neu behauptet —
deshalb trägt diese Entscheidung keine eigene `grundlage`. Den Vermieter
etwas bestätigen zu lassen,
das nicht mehr seine Praxis ist, wäre schlechter als gar nicht zu fragen: er
bestätigt es, und die Software belegt danach mit einem falschen Schlüssel vor.

Das ist die Begründung des Projektinhabers, und sie trägt die Entscheidung.

**Weil das jüngste Blatt dasjenige ist, das er gerade hochgeladen hat.** Die
Einrichtung fragt nach dem, was heute gilt. Wer seine letzte Abrechnung
hochlädt, beantwortet damit die Frage nach seiner heutigen Gewohnheit — und
genau die wird für den kommenden Lauf gebraucht.

**Weil das Jahr auf dem Blatt steht und nicht geraten werden muss.** Die
übernommene Abrechnung führt ihren Zeitraum; das Jahr daraus ist eine Lesung
und keine Annahme. Vier Jahre durchzuprobieren wäre das Gegenteil, und es
kostet vier Abfragen vor der ersten gezeigten Seite — an einer Stelle, die vor
jedem Seitenaufruf der Startseite steht.

**Warum ältere Jahre trotzdem nicht verloren sind.** `geltendePraxis(jahr)`
wählt weiterhin je Jahr. Rechnet der Vermieter später für 2023 ab, gilt dort
die Praxis von 2023, und fehlt sie, meldet das der Abrechnungslauf. Diese
Entscheidung ändert allein, wonach die **Einrichtung** fragt — nicht, was die
Abrechnung benutzt.

## Verworfene Alternativen

**Das älteste unbestätigte Jahr.** Der erste Vorschlag im Gespräch, und er war
falsch herum begründet. Er führte den Vermieter an die älteste Abrechnung —
also an genau die, deren Angaben am ehesten überholt sind.

**Irgendeine bestätigte Praxis genügt.** Am billigsten zu bauen: eine Zeile
für das Haus, egal welches Jahr, und der Schritt ist erledigt. Dann wird aber
nie wieder gefragt, wenn später ein Blatt für ein neues Jahr dazukommt — und
gerade das ist der Fall, in dem sich die Gewohnheit geändert haben könnte.

**Die vier Jahre wie in der Oberfläche.** Beide Seiten liefen gleich, und das
hat Gewicht. Es bleibt aber Raten, und es verlegt vier Abfragen an eine
Stelle, an der heute fünf nebeneinander laufen, damit die Startseite nicht
wartet. Die Oberfläche probiert, weil sie das Jahr nicht kennt; der Server
kennt es.

**Das Ziel ganz weglassen.** Dann bleibt der Fall offen, für den ADR 0124 es
eingeführt hat: übernommene Blätter ohne bestätigte Praxis. Der Vermieter
käme zurück und würde an den Rechnungen weitergeführt, obwohl der Schritt
davor unfertig ist.

## Folgen

`Einrichtungsbestand` bekommt ein Merkmal für das jüngste übernommene
Abrechnungsjahr und eines dafür, ob für dieses Jahr eine Praxis steht. Beides
ist abgeleitet und wird nicht gemerkt — dieselbe Begründung wie in ADR 0112
und ADR 0066: ein Bestand kann nicht veralten, ein Merker könnte es.

`ladeEinrichtungsstand` liest dafür zwei Dinge mehr. Die Abfragen laufen
neben den bestehenden und nicht nacheinander; sie stehen vor der ersten
gezeigten Seite.

Der offene Punkt aus ADR 0124 vom 2026-09-19 — „bis die drei Ziele am Server
sind, überspringt der Wiedereinstieg das Prüfen" — ist damit erledigt. Der
Hinweis „Weiter, wo Sie aufgehört haben" stimmt ab dann auch in diesem Fall.

Die Oberfläche zieht `app/anbindung/typen.ts` und ihren Mock nach, sobald der
Vertrag die drei Werte führt. Das braucht keinen eigenen Wunsch (ADR 0124).

2026-10-04: Dass ältere Jahre nicht geprüft werden, galt im Code nur für die
Praxis. Ein ungeprüft übernommenes älteres Blatt führte trotzdem bei jedem
Wiedereinstieg in die Umlage (Issue #633). ADR 0271 legt fest, dass eine
abgelöste Abrechnung nichts aufhält, und zwar je Einheit.

## Offene Punkte

Ob der Praxis-Bildschirm sein Durchprobieren der vier Jahre ablegen kann,
sobald der Server das Jahr nennt. Das ist Sache der Oberfläche und hier nicht
entschieden.

Was gilt, wenn Blätter **mehrerer** Häuser übernommen sind und die Praxis nur
für eines steht. Heute führt der Schritt zur Umlage-Seite, die ihr Haus selbst
wählt; ob sie dabei auf das unbestätigte Haus zeigen sollte, ist eine Frage an
die Oberfläche.
