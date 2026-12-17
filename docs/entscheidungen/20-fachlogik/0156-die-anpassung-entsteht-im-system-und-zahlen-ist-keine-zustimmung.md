---
id: 0156
titel: Eine Mietanpassung entsteht auch ohne Schreiben — und Zahlen ist keine Zustimmung, sondern höchstens das Ausbleiben einer Frage
status: entschieden
datum: 2026-09-21
bereich: fachlogik
betrifft:
  - lib/server/mietanpassung.ts
  - lib/mietabgleich.ts
  - supabase/migrations/0054_anpassung_ohne_schreiben.sql
  - docs/fachwissen/mietanpassung.md
grundlage:
  - "§ 558 BGB, § 558b BGB"
  - "§ 557a BGB"
  - "§ 557b BGB"
  - "§ 560 Abs. 4 BGB"
verwandt: [0084, 0111, 0132]
ersetzt:
geprueft: nein
---

## Kontext

Eine Mietanpassung kann heute **nur aus einem hochgeladenen Schreiben**
entstehen. Der einzige `insert` in `mietanpassung` steht in `wendeAnpassungAn()`
und ist über die Belegseite erreichbar; davor steht eine Sperre, die ein
Mietverhältnis nur durchlässt, wenn es unter den Kandidaten **zu diesem
Schreiben** steht. Ohne Schreiben gibt es keine Kandidaten.

Will der Vermieter die Miete im laufenden Betrieb anpassen, bleibt ihm nur, am
Mietverhältnis eine weitere Kaltmietstufe von Hand einzutragen (ADR 0132). Das
schreibt die Stufe und sonst nichts: kein Anlass, kein Zusammenhang über die
drei Beträge hinweg, kein Zustimmungsstand.

Das Datenmodell sieht den Fall ausdrücklich vor. `mietanpassung.beleg_id` ist
nullable, und Migration 0042 sagt wörtlich: „Null heisst: von Hand
eingetragen." **Diesen Zustand kann heute nichts herstellen.** → Issue #209

Am 2026-09-21 ist der Wunsch zerlegt worden. Drei Teile, nicht zwei: der Weg
ohne Schreiben (hier), der Bildschirm dazu (#288, Oberfläche) und das Erzeugen
des Schreibens an den Mieter — letzteres ein eigener Bereich, der nach ADR 0111
eine eigene Entscheidung braucht und hier **nicht** mitentschieden wird.

## Was an Zahlungen heute vorhanden ist

Gemessen am 2026-09-21, weil die Entscheidung unten daran hängt:

| | Zustand |
|---|---|
| `zahlung` (Mietverhältnis, Datum, Betrag, Art) | vorhanden und benutzt |
| Soll-gegen-Ist als Muster | vorhanden, in der Vorauszahlungsprüfung |
| `kontoumsatz`, `bankkonto` (Migration 0023) | Tabellen vorhanden, **kein Codeweg schreibt je hinein** |
| `zahlung.kontoumsatz_id` | Spalte vorhanden, nie gefüllt |

Die Kontoanbindung ist also **nicht gebaut**. Was heute in `zahlung` landet, ist
überwiegend eine vom Vermieter bestätigte Summe zum Abrechnungsende
(`art = 'vermieter_bestaetigt'`), keine einzelne Überweisung.

## Entscheidung

**1. Eine Mietanpassung entsteht auch ohne Schreiben.** Ein zweiter Weg in
dieselbe Tabelle mit `beleg_id = null`, mit Anlass, Stichtag und den neuen
Beträgen. Die von Hand eingetragene Kaltmietstufe bleibt möglich, erzeugt aber
künftig die Anpassung mit.

**2. Der Abgleich mit den Zahlungen ist eine Meldung an den Vermieter und nie
eine Feststellung über die Zustimmung.** Das System schreibt aus eigenem
Antrieb **weder** `erteilt` **noch** `verweigert`. Es sagt: „Ab März waren
1.040 € fällig, angekommen sind 980 €." Was das bedeutet, entscheidet der
Vermieter.

**3. Der Abgleich trifft den exakten Gesamtbetrag, nicht „mehr" oder
„weniger".** Kaltmiete und Vorauszahlungen kommen als ein Betrag; beide stehen
im System, also ist der Sollbetrag je Monat ausrechenbar. Ein Vergleich auf
„mehr Geld" wäre falsch: eine Nachzahlung aus der Betriebskostenabrechnung
sieht genauso aus.

**4. Der Abgleich läuft je Anlass verschieden.** Fünf der sechs Anlässe brauchen
keine Zustimmung (`docs/fachwissen/mietanpassung.md`). Bei einer Staffelmiete
steht die nächste Stufe im Vertrag; dort ist die Frage nicht „hat er
zugestimmt", sondern „ist die fällige Stufe angekommen". Eine Regel für alle
sechs meldete dem Vermieter fehlende Zustimmungen zu Erhöhungen, die niemand
zu genehmigen hatte.

**5. Es wird nichts gelöscht.** Eine Anpassung, die nicht zustande kam, bleibt
stehen und wechselt ihren Zustand. `verweigert` genügt dafür nicht — es
beschreibt nur einen der Ausgänge. Die Liste wächst um zwei Werte:

| Wert | Wann |
|---|---|
| `zurueckgenommen` | Der Vermieter zieht die Anpassung zurück. Ersetzt das Löschen. |
| `ersetzt` | Man hat sich auf einen anderen Betrag geeinigt; die Nachfolgerin trägt ihn. |

Die Kaltmietstufe einer zurückgenommenen oder ersetzten Anpassung tritt nicht
in Kraft.

**6. Die Regel kennt die Herkunft der Zahlen nicht.** `lib/mietabgleich.ts`
bekommt zwei Dinge — was ab wann fällig war und was ankam — und gibt Befunde
zurück. Sie fragt nie, ob die Zahlungen aus der Bank, aus einem Kontoauszug
oder aus einer Bestätigung des Vermieters stammen. Am Tag, an dem der
Kontoimport steht, ändert sich an ihr keine Zeile.

**7. Sie wird sofort angeschlossen, nicht danebengelegt.** Der Serverweg ruft
sie vom ersten Commit an mit den Zeilen aus `zahlung` auf. Sie wird dabei
zunächst fast nichts melden, weil dort Jahressummen stehen und keine
Überweisungen. **Angeschlossen und still ist etwas anderes als nicht
angeschlossen** — und der Unterschied ist an genau diesem Tag teuer geworden:
`doppelteKostenpositionen()` war gebaut, durch acht Testfälle belegt und von
keiner Stelle aufgerufen. Grüne Tests sehen in beiden Fällen gleich aus.

## Begründung

**Der Vermieter soll die Anpassung durchführen, nicht nachtragen.** Heute setzt
er das Schreiben außerhalb auf, schickt es ab und lädt es danach bei sich
selbst hoch, damit die Software liest, was er zehn Minuten vorher getippt hat.
Oder er trägt nur die Zahl ein und verliert den Anlass. Punkt 1 nimmt diesen
Umweg, ohne dass das System ein Schreiben erzeugen muss.

**Zahlen ist juristisch nicht dasselbe wie zustimmen, und das ist hier nicht
entschieden.** § 558 BGB gibt einen Anspruch *auf Zustimmung*, nicht das Recht
zur Erhöhung; der Mieter hat bis zum Ablauf des zweiten Kalendermonats Zeit.
Ob die Zahlung des erhöhten Betrags als Zustimmung gilt, ist eine Frage, die
`docs/fachwissen/mietanpassung.md` **nicht** beantwortet, und sie wird hier
nicht aus dem Gedächtnis beantwortet. Punkt 2 macht diese Frage unnötig: eine
Software, die nur Abweichungen meldet, trifft die Rechtsfrage nie. Der
Vermieter entscheidet — er darf das, sie nicht.

**Die Meldung ist auch ohne Rechtsfrage wertvoll.** „Seit vier Monaten kommt
weniger an als vereinbart" ist unabhängig vom Anlass nützlich, und zwar
sofort: es fällt sonst erst bei der Abrechnung auf, oder gar nicht.

**Nicht löschen, weil Löschen die Geschichte verliert.** Wer eine gescheiterte
Erhöhung entfernt, kann später nicht mehr nachlesen, dass er es versucht hat,
wann, mit welchem Betrag und woran es lag. Ein Zustand ist umkehrbar, ein
gelöschter Satz nicht.

**Die Regel rein und ohne Herkunft, weil das Vorbauen sonst teuer wird.**
AGENTS.md sagt: die Abstraktion für spätere Bereiche noch nicht bauen, aber
auch nicht verbauen. Eine Regel, die Beträge und Termine vergleicht und nichts
über Bankkonten weiß, ist keine Abstraktion auf Vorrat — sie ist die Grenze,
die der Rechenkern ohnehin überall zieht.

## Verworfene Alternativen

**Das System setzt `zustimmung` selbst auf `erteilt`, wenn der Betrag
stimmt.** Bequem und die gefährlichste Variante: es wäre eine Rechtsauskunft,
verkleidet als Datensatz. Steht später „erteilt am 3. März" im System und
stimmt das nicht, hat die Software die Behauptung erzeugt, nicht der Vermieter.

**Auf „mehr Geld" prüfen statt auf den genauen Betrag.** Verworfen: eine
Nachzahlung, eine geänderte Vorauszahlung und eine ohnehin fällige Staffel
sehen alle aus wie „mehr".

**Den Wächter erst bauen, wenn die Kontoanbindung steht.** Verworfen, aber
knapp. Dafür spräche, dass er bis dahin nichts meldet. Dagegen spricht, dass
die Regel dieselbe bleibt und die Fachfragen — je Anlass, exakter Betrag,
Wartezeit — heute beantwortet werden, solange sie besprochen sind. Wer sie
vertagt, beantwortet sie später noch einmal und anders.

**Die Anpassung löschen, wenn sie nicht zustande kam.** Siehe Begründung. Der
Wunsch #209 schlug es vor; verworfen zugunsten der Zustände aus Punkt 5.

**Eine Regel für alle sechs Anlässe.** Verworfen, siehe Punkt 4.

## Folgen

- 2026-09-21: Der Vermieter kann eine Mietanpassung anlegen, ohne ein Schreiben
  hochzuladen. Anlass, Stichtag und Zustimmungsstand gehen nicht mehr verloren.
- 2026-09-21: `lib/mietabgleich.ts` ist rein und ohne Datenbank. Der
  Kontoimport, wenn er kommt, füllt `zahlung` — und die Regel bemerkt es, ohne
  geändert zu werden.
- 2026-09-21: Der Abgleich bleibt zunächst weitgehend still, weil in `zahlung`
  Jahressummen stehen. Das ist der gemessene Zustand und kein Fehler.

## Offene Punkte

- 2026-09-21: ~~**Wie lange gewartet wird, bevor eine Abweichung gemeldet
  wird.**~~ **Erledigt am 2026-09-22:** ab dem ersten Monat, in dem der neue
  Betrag fällig war und nicht ankam. Entscheidung des Projektinhabers, gegen
  den Rat des Verfassers; beide Seiten stehen in ADR 0172 unter den
  verworfenen Alternativen.
- 2026-09-22: **Punkt 2 dieser Entscheidung gilt nur noch zur Hälfte.**
  „Weder `erteilt` noch `verweigert`" war mehr, als entschieden worden war.
  Richtig ist: zahlt der Mieter genau den neuen Betrag, trägt das System
  `erteilt` ein; bleibt die Zahlung aus, wird gemeldet und nie `verweigert`
  geschrieben. → ADR 0172. Diese Entscheidung wird deshalb **nicht** ersetzt,
  dasselbe Verhältnis wie zu ADR 0158.
- 2026-09-21: **Ob die Zahlung des erhöhten Betrags rechtlich als Zustimmung
  gilt.** Nicht beantwortet, nicht anwaltlich geprüft, und für Punkt 2 auch
  nicht nötig. Gehört nach `docs/fachwissen/mietanpassung.md`, sobald es jemand
  belegt.
- 2026-09-21: **Die Fristen aus § 558b Abs. 2 BGB** — zwei Monate für den
  Mieter, danach drei für die Klage auf Zustimmung — sind im System nicht
  abgebildet. Ob daraus ein eigener Zustand wird, ist offen.
- 2026-09-21: **Das Schreiben an den Mieter** bleibt außerhalb. → ADR 0111,
  Issue #209.
