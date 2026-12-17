---
id: 0191
titel: Was Geld oder Geschichte trägt, wird nicht mitgelöscht, und gespeicherte Zeilen werden geändert statt neu angelegt
status: entschieden
datum: 2026-09-23
bereich: datenmodell
betrifft:
  - supabase/migrations/0058_geschichte_bleibt.sql
  - lib/server/stammdaten.ts
  - lib/server/mietanpassung.ts
  - lib/server/reihe.ts
  - lib/mietanpassung.ts
  - lib/vertrag.ts
  - tests/geschichte.test.ts
  - tests/stammdaten.test.ts
  - tests/mietanpassung.test.ts
grundlage: []
verwandt: [0010, 0054, 0119, 0121, 0126, 0142, 0181]
ersetzt:
geprueft: entfaellt
---

## Kontext

Die Durchsicht der Datenbank vom 2026-09-23 hat drei Stellen gefunden, an denen
erfasste Daten still verloren gingen. Keine davon war getestet, und bei keiner
wäre es aufgefallen, bevor ein Vermieter die Lücke selbst bemerkt.

**Speichern der Mietverhältnisse einer Wohnung.** `ersetzeMietverhaeltnisse`
löschte alle Mietverhältnisse der Wohnung und legte sie neu an. 71 von 88
Fremdschlüsseln im Schema stehen auf `on delete cascade`, darunter
`zahlung.mietverhaeltnis_id` und `mietanpassung.mietverhaeltnis_id`. Jedes
Speichern der Erfassungsmaske nahm damit die erfassten Zahlungen und
Mietanpassungen mit und legte sie nicht wieder an. Dazu die mitvermieteten
Sachen: die Maske schickt die sonstige Miete je Stufe in `kaltmieten`, der
Notbehelf aus ADR 0181 las nur das Feld am Mietverhältnis und sah sie nicht.
Garage und Keller waren nach dem ersten Speichern weg.

**Jede Mietanpassung.** `schreibeReihe` räumte die Kaltmietenstufen und schrieb
sie neu. Seit Migration 0056 hängen die Beträge für Garage und Keller an der
Stufe (`mietsache_betrag.stufe_id`, ebenfalls mit Kaskade). Jede Erhöhung setzte
sie auf nichts, und die neue Stufe erbte sie nicht, obwohl ADR 0181 das
ausdrücklich zusagt.

**Eine freigegebene Abrechnung ließ sich löschen.** Migration 0015 sperrt das
Ändern ab `geprueft`, nicht das Löschen. Die Regel `abrechnung_eigene` gilt für
alle Vorgänge. Über das Löschen des Objekts ging sie ohnehin mit.

Nebenbei ist beim Nachbauen aufgefallen, dass jedes Speichern eine neue Zeile in
`mieter` anlegt und die alte stehen lässt, mit Name und IBAN und ohne Bezug.

## Entscheidung

**Erstens: was Geld oder eine Aussage über die Vergangenheit festhält, wird
nicht mitgelöscht.** Das sind die erfasste Zahlung, die Mietanpassung, der
Betrag einer mitvermieteten Sache je Stufe und die Abrechnung ab `geprueft`. Die
Datenbank verweigert es selbst: die drei Fremdschlüssel verlieren ihre Kaskade
und werden am Ende der Transaktion geprüft, die Abrechnung bekommt einen
Auslöser gegen das Löschen. Ausgenommen ist das Löschen des ganzen Kontos und
der Dienstschlüssel, der nie im Server steht.

**Zweitens: eine gespeicherte Zeile wird geändert, nicht gelöscht und neu
angelegt.** Ein Mietverhältnis bleibt dieselbe Zeile, erkannt an seiner Kennung
oder, wenn die Eingabe keine trägt, an seinem Beginn. Eine Stufenreihe wird
abgeglichen, erkannt am Stichtag: derselbe Stichtag ist dieselbe Zeile.

**Drittens: bevor etwas gelöscht wird, das die Datenbank verweigern würde, sieht
der Server selbst nach.** Er schreibt dann gar nichts und sagt, was daran hängt.
Dasselbe Muster wie ADR 0121 für die Wohnung, jetzt für das Mietverhältnis und
das Objekt.

**Viertens: eine neue Kaltmietenstufe erbt die Beträge der mitvermieteten Sachen
aus der Stufe, die an ihrem Stichtag galt.** Das ist die vierte Festlegung aus
ADR 0181, jetzt umgesetzt.

## Begründung

ADR 0010 legt die Mandantentrennung in die Datenbank, weil der Anwendungscode
nicht gegengelesen wird. Dasselbe Argument trägt hier: die drei Verluste sind
entstanden, weil ein Schreibweg eine Folge der Kaskade nicht kannte, und der
nächste Schreibweg wird wieder einer sein, an den niemand gedacht hat. Mit der
Sperre in der Datenbank wird aus einem stillen Verlust ein lauter Fehler.

Die Sperre allein wäre aber eine schlechte Nachricht für den Vermieter: er
bekäme beim Speichern eine Fehlermeldung der Datenbank. Deshalb gehört das
Ändern an Ort und Stelle dazu. Es macht die Sperre im Normalfall unsichtbar und
lässt sie nur dort greifen, wo wirklich etwas gelöscht werden soll, an dem Geld
hängt.

**Warum am Ende der Transaktion geprüft und nicht sofort.** Wird ein Konto
gelöscht, gehen Mietverhältnis, Zahlung und Stufe in derselben Transaktion, über
verschiedene Kaskaden und in einer Reihenfolge, die niemand festlegt. Eine
sofortige Prüfung schlägt an, wenn die Stufe vor dem Betrag an der Reihe ist,
obwohl am Ende nichts übrig bleibt. Die aufgeschobene Prüfung sieht nur das
Ende: fällt nur das Mietverhältnis, steht die Zahlung noch da, und die
Transaktion scheitert.

**Warum der Beginn als Kennzeichen taugt.** Zwei Mietverhältnisse derselben
Wohnung dürfen sich nicht überschneiden (Migration 0001), beginnen also nie am
selben Tag. Der Merkzettel für `erstellt_am`, den `ersetzeMietverhaeltnisse` bis
dahin führte, hat dieselbe Annahme schon getroffen. Die Folge ist gewollt und
steht in der Absage: ein geänderter Beginn ohne Kennung ist ein neues
Mietverhältnis, und das alte fiele weg.

**Warum der Dienstschlüssel darf.** Er steht nach ADR 0045 nie im Server,
sondern in Tests und Skripten, die aufräumen. Eine Kaskade läuft dagegen als
Eigentümer der Tabelle und nicht als `service_role`: das Löschen eines Objekts
mit freigegebener Abrechnung scheitert auch dann.

## Verworfene Alternativen

**Nur den Code berichtigen und die Kaskaden lassen.** Behebt die drei Fälle und
lässt den vierten offen, der noch nicht geschrieben ist. ADR 0054 hat die
Unveränderlichkeit aus genau diesem Grund in die Datenbank gelegt.

**`on delete restrict`.** Prüft sofort und scheitert damit beim Löschen des
ganzen Kontos und des ganzen Mietverhältnisses an der Reihenfolge der Kaskaden,
siehe Begründung.

**Weiches Löschen, also eine Spalte `geloescht_am` statt Löschen.** Behält alles
und verlangt von jeder Abfrage, die Spalte zu kennen. Eine vergessene Bedingung
zeigt dann Gelöschtes an, still. Das ist dieselbe Art Fehler, die hier behoben
wird.

**Zahlungen und Anpassungen beim Neuanlegen auf das neue Mietverhältnis
umhängen.** Das neue lässt sich nicht anlegen, solange das alte steht, weil sich
beide überschneiden. Umgehängt werden müsste also nach dem Löschen, und dann ist
nichts mehr da.

**Ein Objekt mit Geschichte weiterhin löschen lassen, als bewusste
Gesamtlöschung.** Widerspricht ADR 0054: ein zugegangenes Dokument wird ersetzt,
nicht entfernt. Für das Ende eines Objekts in der Verwaltung ist Stilllegen der
Weg, den ADR 0121 schon offen hält.

## Folgen

Migration 0058: `zahlung`, `mietanpassung` und `mietsache_betrag` ohne Kaskade
auf ihr Mietverhältnis beziehungsweise ihre Stufe, der Auslöser
`abrechnung_loeschen_verweigert` und das Schema `intern`, in dem er liegt.

`lib/server/reihe.ts` gleicht eine Stufenreihe ab; `gleicheReiheAb`,
`geerbteBetraege` und `sonstigeMieteJeStichtag` in `lib/mietanpassung.ts`
rechnen, was zu tun ist, rein und ohne Datenbank geprüft.
`ersetzeMietverhaeltnisse` ändert wiedererkannte Mietverhältnisse und löscht nur
solche ohne Geschichte; `loescheObjekt` fragt vorher.

Zwei neue Absagen im Vertrag, beide 409: `mietverhaeltnis_hat_anhang` und
`objekt_hat_anhang`. `Mietverhaeltniseingabe` bekommt eine freiwillige Kennung
`id`. Die Erfassungsmaske schickt sie heute nicht; bis sie es tut, lässt sich
der Beginn eines Mietverhältnisses mit Zahlungen dort nicht ändern.

Beim Speichern fällt ein Mieter, an dem kein Mietverhältnis mehr hängt.

Die sonstige Miete aus der Maske landet wieder in `mietsache_betrag`, solange
das Mietverhältnis höchstens eine Sache der Art `sonstiges` führt. Mehrere
Sachen, die über die Liste gekommen sind, fasst der Notbehelf nicht an.

`tests/geschichte.test.ts` löscht direkt über die Schnittstelle, am Server
vorbei. Gegen eine Datenbank ohne Migration 0058 sind vier seiner sieben Fälle
rot, am 2026-09-23 gegen die Übungsdatenbank so gemessen.

2026-10-04: Punkt 2 erkennt ein Mietverhältnis seit ADR 0270 auch am
Hauptmieter, wenn weder Kennung noch Beginn passen (Issue #631).

2026-10-09: Was in der Liste der Mietverhältnisse einer Einheit fehlt, wird
nicht mehr gelöscht. Gelöscht wird nur, was ausdrücklich zum Entfernen
genannt ist (ADR 0331, Issue #933). Der Schutz aus Drittens gilt für diese
Einträge weiter.

## Offene Punkte

Die Erfassungsmaske schickt keine Kennung (`id`) mit. Mit ihr ließe sich auch
der Beginn eines Mietverhältnisses mit Geschichte ändern.

Ein Objekt mit Geschichte lässt sich nicht mehr löschen, und einen Weg, es
stillzulegen, gibt es noch nicht. ADR 0121 führt denselben Punkt für die
Wohnung.

Ob beim Löschen des ganzen Kontos Aufbewahrungspflichten entgegenstehen, ist
nicht geprüft. Heute geht alles mit.
