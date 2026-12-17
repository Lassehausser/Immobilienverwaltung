---
id: 0068
titel: Handlungen werden in der Anwendung vermerkt, nicht in der Datenbank ausgelöst
status: entschieden
datum: 2026-09-08
bereich: betrieb
betrifft:
  - supabase/migrations/0026_protokoll.sql
  - lib/server/protokoll.ts
  - app/api/
  - tests/isolation.test.ts
grundlage: []
verwandt: [0010, 0024, 0046, 0054, 0067]
ersetzt:
geprueft: entfaellt
---

## Kontext

Keine der zwanzig Tabellen führte eine Änderungsgeschichte. `erstellt_am` sagt,
wann eine Zeile entstand, und `benutzer_id`, wem sie gehört. Dass jemand sie
geändert, bestätigt oder freigegeben hat, stand nirgends, und eine gelöschte
Zeile hinterließ gar nichts.

Solange es die Testbestände aus ADR 0046 gab, wäre ein Protokoll auch wenig wert
gewesen. Die Folgen jener Entscheidung sagen es: es zeigt den Bestand, nicht die
Person, weil `benutzer_id` bei gemeinsamer Arbeit für beide dieselbe ist. Mit
ADR 0067 hat jede Person ihre eigene Kennung, und derselbe Vermerk wird
auswertbar.

Anlass ist die Bitte des Gründers am 2026-09-08, festzuhalten, was er und der
zweite Mitarbeiter tun.

## Entscheidung

Eine Tabelle `protokoll`, geschrieben aus den Routen unter `app/api/` über
`lib/server/protokoll.ts`. Eine Zeile je **Handlung**, nicht je Zeilenänderung:
`objekt.angelegt`, `beleg.bestaetigt`, `abrechnung.freigegeben`.

Die Zugriffsregel erlaubt `select` und `insert` auf die eigenen Zeilen und
sonst nichts. Es gibt kein `update` und kein `delete` — für niemanden, auch
nicht für den Eigentümer der Zeile.

Ein gescheiterter Vermerk kippt die Handlung nicht. `vermerke()` wirft nie; ein
Fehler geht auf die Serverkonsole.

## Begründung

**Handlung statt Zeilenänderung**, weil das Protokoll gelesen werden soll. Ein
Trigger je Tabelle fängt mehr — auch, was an der Anwendung vorbeigeht — und sagt
weniger: aus zwanzig `update`-Zeilen geht nicht hervor, dass der Vermieter eine
Abrechnung freigegeben hat. Regel 8 nennt die Freigabe eine Nutzerhandlung; ein
Protokoll, das sie nicht als solche kennt, verfehlt das Wesentliche.

**Kein `update` und kein `delete`**, weil ein Protokoll, das sich aufräumen
lässt, keines ist. Was das nicht leistet, steht unten unter Folgen.

**Der Vermerk ist die Nebensache.** Wenn das Schreiben scheitert, ist die
Abrechnung trotzdem freigegeben, und der Vermieter darf davon nichts merken. Die
strengere Auslegung — die Handlung scheitern lassen — gehört zu einer
aufbewahrungspflichtigen Aufzeichnung. Dieses Protokoll ist ein Arbeitsmittel
für zwei Leute.

**Die Wortliste steht im Typ und nicht in der Datenbank.** Ein Check mit
erlaubten Werten wäre die zweite Hälfte der Absicherung und hier falsch: jede
neue Route bräuchte eine Migration, bevor sie etwas vermerken darf, und die
naheliegende Abkürzung wäre, das Vermerken wegzulassen. Ein Tippfehler fängt
damit der Übersetzer und nicht die Datenbank. Das ist schwächer, und es steht
so in der Migration.

## Verworfene Alternativen

**Trigger je Tabelle.** Der vollständigere Weg, und er fängt auch Eingriffe über
das Dashboard. Verworfen, weil er die Handlung nicht kennt: er sieht Spalten,
nicht Absichten. Wer beides will, baut beides — später, und dann als zweite
Tabelle neben dieser, nicht als Ersatz.

**Supabase-Audit oder `pgaudit`.** Protokolliert Anweisungen an der Datenbank.
Löst dieselbe Aufgabe wie der Trigger, auf einer noch tieferen Ebene, mit
demselben Einwand — und käme nach Regel 7 zusätzlich als Abhängigkeit.

**Das Protokoll in eine Datei statt in die Datenbank.** Kein Schema, keine
Migration, keine Zugriffsregel. Und keine Mandantentrennung: eine Datei auf dem
Server kennt die Grenze zwischen zwei Vermietern nicht, die die ganze Anwendung
trägt. Ein Protokoll, das man nicht nach `benutzer_id` filtern kann, ist beim
ersten fremden Nutzer ein Datenleck.

**Auch die fehlgeschlagene Anmeldung vermerken.** Wäre das Wertvollste an einem
Zugangsprotokoll und geht nicht ohne einen Schreibweg an den Zugriffsregeln
vorbei: ohne Sitzung gibt es kein `auth.uid()`, und die Regel weist jede Zeile
ab. Ein Dienstschlüssel dafür widerspräche ADR 0045. Steht unter Offene Punkte.

## Folgen

**Was nicht durch `app/api/` läuft, steht nicht im Protokoll.** Ein Eingriff
über das Supabase-Dashboard bleibt unsichtbar. Das ist der Preis der
Entscheidung gegen den Trigger und steht als Kommentar an der Tabelle.

**Gegen den eigenen Nutzer schützt es nicht.** Wer angemeldet ist, kann unter
eigener Kennung eine unzutreffende Zeile einfügen. Er kann keine entfernen. Es
ist eine Aufzeichnung dessen, was die Anwendung getan hat, und keine
Beweisurkunde gegen den, dem sie gehört.

**Es wird nirgends angezeigt.** Diese Änderung schreibt das Protokoll und liest
es nicht. Eine Seite dafür ist Sache der Oberfläche und noch nicht entschieden.

Sechs Fälle in `tests/isolation.test.ts` nach Regel 6, darunter die beiden
ungewöhnlichen: der eigene Vermerk lässt sich weder ändern noch löschen.

2026-09-08: **Die Migration trägt die Nummer 0026 und nicht 0022.** Sie war
zuerst als `0022_protokoll.sql` gebaut und auf die Übungsdatenbank angewendet.
Dieselbe Nummer gehört seit derselben Woche zur Bankanbindung aus PR #19, die
noch offen ist — und Supabase zählt nach Nummer: die fremde `0022` wäre beim
nächsten `db push` stillschweigend übersprungen worden, ohne Fehlermeldung, und
ihre Tabellen wären nie entstanden. Genau davor warnt der zweite Teil von
Issue #21.

Umgezogen ist die jüngere, weil die Nummern 0022 bis 0025 am selben Tag
abgestimmt worden waren. Nicht durch Ändern der Datei: die Zweighistorie ist neu
geschrieben, sodass die Migration ihre Nummer von der ersten Zeile an trägt.
Regel 4 bleibt unberührt — es gab diese Datei in keinem zusammengeführten Stand
unter `0022`. Der Eintrag in der Datenbank ist mit `supabase migration repair`
berichtigt worden; die Tabelle selbst blieb dabei stehen.

Das Protokoll trägt Bezeichnungen von Häusern und Dateinamen von Belegen. Es
beschreibt damit denselben Kreis von Angaben wie die Tabellen, aus denen es
stammt, und fällt unter dieselben Stufen aus ADR 0016. Passwörter und Token
stehen nie darin — siehe `lib/server/anmeldung.ts`.

## Offene Punkte

**Fehlgeschlagene Anmeldungen fehlen.** Siehe Verworfene Alternativen. Zu
entscheiden wäre es zusammen mit der Frage, ob es überhaupt einen Schreibweg
geben soll, der ohne Sitzung auskommt.

**Es wird nichts gelöscht und nichts verdichtet.** Die Tabelle wächst
unbegrenzt. Bei zwei Personen ist das jahrelang gleichgültig; mit dem
Löschkonzept aus ADR 0016 Stufe C wird es eine Frage, und zwar eine unbequeme:
ein Protokoll, das man löschen kann, war eines, das man löschen konnte.

**Ob das Protokoll dem Vermieter gezeigt wird**, ist offen. Für zwei
Entwickler ist es ein Werkzeug; für einen Vermieter wäre es ein Versprechen,
das die Lücke oben — Eingriffe am System vorbei — nicht einlöst.
