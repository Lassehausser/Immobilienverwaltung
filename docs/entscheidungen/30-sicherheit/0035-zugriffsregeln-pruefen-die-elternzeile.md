---
id: 0035
titel: Zugriffsregeln pruefen beim Schreiben auch die Elternzeile
status: entschieden
datum: 2026-09-01
bereich: sicherheit
betrifft:
  - supabase/migrations/0011_belegablage.sql
  - tests/isolation.test.ts
grundlage:
  - "Art. 32 DSGVO"
verwandt: [0007, 0010, 0020, 0024, 0030]
ersetzt:
geprueft: nein
---

## Kontext

Alle Zugriffsregeln im Schema folgen bis heute einem Muster, das ADR 0010
begruendet: jede fachliche Tabelle fuehrt `benutzer_id` direkt mit, damit die
Regel ohne Join auskommt.

```sql
create policy objekt_eigene on objekt
  for all
  using (benutzer_id = auth.uid())
  with check (benutzer_id = auth.uid());
```

Fuer das Lesen ist das vollstaendig. Fuer das Schreiben nicht, und das ist beim
Bau der Belegablage aufgefallen.

Der Isolationstest zu Migration 0011 pruefte einen Fall, den es vorher nicht
gab: Nutzer B legt einen Beleg an, traegt die **eigene** `benutzer_id` ein und
daneben die `objekt_id` von Nutzer A. Der Einfuegeversuch ging durch. Dasselbe
mit einer Kostenposition am Beleg von Nutzer A.

Die Regel sieht nur `benutzer_id` an, und die Spalte war korrekt gefuellt.

Die bis dahin geltende Annahme, der Fremdschluessel fange den Fall ab, weil die
fremde Zeile fuer B gar nicht sichtbar ist, ist falsch. Postgres prueft
Fremdschluessel intern mit umgangener Zugriffsregel; Sichtbarkeit spielt dabei
keine Rolle. Genau dieser irrige Satz stand seit dem 2026-08-24 als Kommentar am
Test zu `kostenposition_einheit`.

Jener Test ist gruen, aber nicht deshalb. Er trifft die `unique`-Bedingung auf
`(kostenposition_id, einheit_id)`, weil Nutzer A dieselbe Kombination bereits
angelegt hat. Er waere auch bei `with check (true)` gruen und konnte nie rot
werden. Dieselbe Art von Fehler, die `docs/STAND.md` schon einmal an diesem
Test beschreibt.

## Entscheidung

Eine Zugriffsregel prueft beim Schreiben zusaetzlich zur eigenen `benutzer_id`,
dass jede Zeile, auf die sie zeigt, dem selben Nutzer gehoert.

Die Pruefung steht in `with check` und laeuft ueber `exists` auf die
Elterntabelle. Sie gilt nicht fuer Verweise auf gemeinsamen Bestand: der
Systemkatalog `kostenart` traegt `benutzer_id is null` und gehoert niemandem.

`using` bleibt unveraendert bei `benutzer_id = auth.uid()`.

Ein Verweis, dessen Elterntabelle heute Row Level Security ohne Regel hat, wird
nicht geprueft, sondern mit Datum als Luecke vermerkt. Eine Unterabfrage auf
eine Tabelle ohne Regel liefert immer null Zeilen und wuerde auch den eigenen
Schreibzugriff blockieren.

## Begruendung

Ohne diese Pruefung kann ein Vermieter in den Objektbestand eines anderen
hineinschreiben. Lesen kann er dort weiterhin nichts, und der Betroffene sieht
die fremde Zeile ebenfalls nicht, weil beide Richtungen gefiltert bleiben. Der
Schaden ist damit begrenzt, aber die Grenze ist ein Zufall der Leseregel und
keine Zusage.

Tragend ist die einfachere Ueberlegung: ADR 0010 sagt, die Mandantentrennung
liegt in der Datenbank und nicht in der Anwendung, weil der Anwendungscode nicht
gegengelesen wird. Eine Trennung, die das Schreiben nicht abdeckt, ist keine
Trennung, sondern eine halbe.

Die Unterabfrage laeuft selbst unter Row Level Security. Sie sieht damit genau
das, was der Nutzer sehen darf, und braucht keine eigene Rechteverwaltung. Der
Preis ist ein Lesezugriff je Einfuegung auf eine Tabelle, die ueber ihren
Primaerschluessel getroffen wird.

Der Anlass war ein Test, der rot wurde. Das ist der Grund, warum ADR 0024 den
Isolationstest "den wichtigsten Test im Projekt" nennt: die Luecke war seit dem
2026-08-06 im Muster angelegt und ist in dreieinhalb Wochen niemandem
aufgefallen, weil nichts abgestuerzt ist.

## Verworfene Alternativen

**Den Test an das Verhalten anpassen.** Also festhalten, dass ein Fremdverweis
beim Schreiben moeglich ist, und das als hinnehmbar erklaeren. ADR 0007 sagt
dazu unter "Falle" das Gegenteil, und zwar fuer genau diese Versuchung: die
richtige Antwort auf eine Abfrage, die nicht laeuft, ist eine Regel. Hier liegt
der Fall umgekehrt, aber die Ueberlegung ist dieselbe.

**Die Pruefung in der Anwendung.** Vor jeder Einfuegung selbst nachsehen, ob das
Objekt dem Nutzer gehoert. Faellt aus demselben Grund aus, aus dem ADR 0010 die
Trennung ueberhaupt in die Datenbank gelegt hat: eine vergessene Pruefung im
Anwendungscode faellt niemandem auf.

**Getrennte Regeln je Operation statt `for all`.** Waere sauberer und ist als
Punkt 2 in ADR 0007 auch vorgesehen, loest aber ein anderes Problem. Der Fall
hier tritt bei `insert` und bei `update` gleichermassen auf, und `with check`
deckt beide ab. Die Aufteilung bleibt offen, wo sie ist.

**Auf die Datenbank verzichten und mit `security definer`-Funktionen schreiben.**
Verschiebt die Regel in Funktionscode, den wieder niemand gegenliest, und
verliert die Zusage aus ADR 0010.

## Folgen

Migration 0011 setzt das Muster fuer `beleg` und `kostenposition` um.
`tests/isolation.test.ts` prueft beide Faelle ausdruecklich; sie waren vor der
Berichtigung rot und sind es mit demselben Testcode nicht mehr.

Jede kuenftige Regel auf einer Tabelle mit Fremdschluessel traegt die Pruefung
mit. Das ist ab hier Teil dessen, was AGENTS.md Regel 6 mit "Policy und
Isolationstest im selben Commit" meint.

Ein Isolationstest, der einen Schreibversuch prueft, muss so gebaut sein, dass
er auch fehlschlagen kann. Trifft er eine `unique`-Bedingung oder einen
Fremdschluessel, bevor er die Regel erreicht, beweist er nichts.

2026-09-23: **Sechs Verweise waren seither ohne diese Prüfung entstanden:**
`kostenposition.kostenart_id`, `mietverhaeltnis_kostenart.kostenart_id`,
`mietanpassung.beleg_id`, `mietanpassung.ersetzt_durch`,
`feldabgleich.extraktion_id` und `abrechnung.ersetzt_id`. Migration 0059 trägt
sie nach. ADR 0192 macht die Form zur Regel, und `scripts/schema.mjs --pruefe`
prüft seit ADR 0193 an der eingespielten Datenbank, dass jeder Verweis auf
eigenen Bestand in der Regel vorkommt.

## Offene Punkte

**Zwei bestehende Tabellen tragen die Luecke weiter.**
`kostenposition_einheit` aus Migration 0008 und `vorauszahlung_zeitraum` aus
Migration 0010 pruefen beim Schreiben nur `benutzer_id`. Ein Nutzer kann dort
eine eigene Zeile an fremden Bestand haengen. Nicht in dieser Entscheidung
berichtigt, weil Migrationen unveraenderlich sind und der Nachtrag eine eigene
Migration mit eigenen Isolationstests braucht. Zu entscheiden, ob das sofort
nachgezogen wird oder zusammen mit Punkt 2 aus ADR 0007.

**Der Verweis auf `einheit` bleibt ungeprueft**, solange `einheit` Row Level
Security ohne Regel hat. Nachzutragen, sobald ADR 0007 Punkt 1 diese Tabelle
erreicht.

**Der irrefuehrende Kommentar am Test zu `kostenposition_einheit`** ist mit
dieser Entscheidung erklaert, aber der Test selbst prueft weiterhin nicht, was
sein Name behauptet. Er gehoert zusammen mit dem Nachtrag oben umgebaut.

2026-09-01: **Alle drei erledigt, im selben Commit.** Migration 0012 setzt die
Elternpruefung fuer `kostenposition_einheit` und `vorauszahlung_zeitraum`. Sie
zieht dafuer `einheit` und `mietverhaeltnis` mit, weil `vorauszahlung_zeitraum`
ohne sie nicht zu berichtigen war: eine Unterabfrage auf eine Tabelle ohne Regel
ist immer leer und haette auch den eigenen Schreibzugriff blockiert. Damit ist
auch der Verweis `kostenposition.einheit_id` nachgetragen, den 0011 offen
gelassen hatte.

Die beiden irrefuehrenden Tests sind umgebaut. Sie zielen jetzt auf eine zweite
Wohnung und ein zweites Mietverhaeltnis ohne Folgezeilen, treffen also weder die
unique- noch die Exclusion-Bedingung, und verlangen ausdruecklich den
Postgres-Code 42501 statt irgendeines Fehlers.

Nachgewiesen in beide Richtungen: mit den umgebauten Tests und ohne Migration
0012 waren fuenf Faelle rot, darunter einer, der die Folge zeigt. Weil B seine
Zeile unterschieben konnte, lag sie danach unter derselben Kostenposition neben
der von A und liess den anschliessenden Aenderungstest scheitern. Mit der
Migration sind alle 36 gruen.

Offen bleibt nichts aus dieser Entscheidung. Was weiterhin offen ist, gehoert zu
ADR 0007: sieben Tabellen ohne Regel, und Punkt 2, 3 und 5.
