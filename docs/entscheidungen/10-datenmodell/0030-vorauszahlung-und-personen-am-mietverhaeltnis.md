---
id: 0030
titel: Vorauszahlung und Personenzahl haengen am Mietverhaeltnis und tragen ein Gueltigkeitsdatum
status: entschieden
datum: 2026-08-31
bereich: datenmodell
betrifft:
  - lib/modell.ts
  - app/erfassung.tsx
  - supabase/migrations/0010_vorauszahlung_und_personen_als_zeitreihe.sql
grundlage: []
verwandt: [0016, 0019, 0026, 0029]
ersetzt:
geprueft: entfaellt
---

## Kontext

Die Erfassungsoberflaeche kannte Haeuser, Wohnungen und Rechnungen, aber keine
Mietverhaeltnisse. Die beiden Angaben, die eigentlich an einem Mietverhaeltnis
haengen, standen ersatzweise an der Einheit: `vorauszahlung_betriebskosten_euro`
und `personen`.

Das ist an zwei Stellen falsch.

**Erstens am Ort.** Eine Wohnung ueberlebt ihre Mieter. Zieht jemand aus und
ein anderer ein, bleibt der Betrag des Vorgaengers an der Wohnung stehen und
wird stillschweigend dem Nachfolger zugerechnet. Nichts an der Oberflaeche
weist darauf hin; die Abrechnung des neuen Mieters ist einfach falsch.

**Zweitens an der Zeit.** Beide Angaben aendern sich waehrend eines laufenden
Mietverhaeltnisses. Die Vorauszahlung wird nach einer Abrechnung angepasst, das
ist der Normalfall und nicht die Ausnahme. Die Personenzahl aendert sich bei
Geburt, Zuzug oder Auszug. Ein einzelnes Feld wendet den neuen Wert
rueckwirkend auf das ganze Jahr an.

Das Schema hatte den zweiten Punkt fuer die Personenzahl bereits erkannt und
`personenzahl_zeitraum` als Zeitreihe angelegt, mit genau dieser Begruendung im
Kommentar. Fuer die Vorauszahlung fehlte dieselbe Ueberlegung; sie stand als
einzelne Spalte am Mietverhaeltnis.

Dazu kam eine dritte Abweichung: `personenzahl_zeitraum.anzahl_personen` war
`integer`. Der Rechenkern rechnet seit dem 2026-08-24 in Hundertsteln, damit
anteilige Personen abbildbar sind. Die Datenbank haette 2,23 auf 2 gerundet.

## Entscheidung

Vorauszahlung und Personenzahl gehoeren an das Mietverhaeltnis, nicht an die
Einheit, und beide sind Zeitreihen mit einem `gilt ab`-Datum.

Die Oberflaeche laesst je Mietverhaeltnis beliebig viele Stufen zu. Eine Stufe
gilt ab ihrem Datum bis zum Tag vor der naechsten. Die frueheste Stufe muss den
Beginn des Mietverhaeltnisses abdecken; tut sie es nicht, ist das ein offener
Punkt und das Mietverhaeltnis nicht vollstaendig.

`bezeichnung` traegt bis Stufe B aus ADR 0016 keinen Namen, sondern die
Bezeichnung der Einheit.

## Begruendung

**Warum nicht ein einzelner Betrag.** Er waere weniger Eingabe und ist der
haeufigere Fall. Er ist aber nicht erkennbar falsch, wenn er falsch ist: eine
Anpassung mitten im Jahr fuehrt zu einem zu hohen oder zu niedrigen
Gesamtbetrag, und das Ergebnis sieht in jeder Hinsicht plausibel aus. Fehler,
die sich selbst verstecken, sind teurer als eine Zeile mehr Eingabe.

**Warum nicht nur die Jahressumme.** Sie waere immer korrekt und am wenigsten
Aufwand. Dann kann aber niemand mehr pruefen, ob die Summe zu Monatsbetrag und
Mietdauer passt. Ein Zahlendreher faellt niemandem auf, weil es keine zweite
Quelle gibt, gegen die sich vergleichen liesse.

**Warum die frueheste Stufe den Beginn abdecken muss.** Sonst gaebe es Miettage,
fuer die kein Betrag bekannt ist. Der naheliegende Ausweg waere, dort mit null
zu rechnen. Das ist derselbe Fehler wie der, der am 2026-08-24 im Rechenkern
behoben wurde: unbekannt und null sind verschieden, und wer sie gleichsetzt,
bekommt ein Ergebnis statt einer Rueckfrage.

**Warum die Personenzahl in Hundertsteln in der Datenbank.** Aus demselben
Grund wie die Geldbetraege nach Regel 1: kein Fliesskomma in der Fachlogik. Der
Spaltenname sagt die Einheit dazu, weil eine Spalte `anzahl_personen` mit dem
Wert 223 eine Falle waere.

## Verworfene Alternativen

**Die Felder an der Einheit lassen und beim Mieterwechsel ueberschreiben.**
Braucht keine Aenderung und verliert die Vergangenheit. Eine Abrechnung fuer
ein zurueckliegendes Jahr waere danach nicht mehr reproduzierbar, und genau das
ist der Zweck einer Belegsammlung.

**Ein Gueltigkeitsdatum nur bei der Vorauszahlung, die Personenzahl als
Einzelwert.** Inkonsequent: dieselbe Ueberlegung gilt fuer beide, und das
Schema hatte sie fuer die Personenzahl bereits gezogen.

**Zeitraum mit Von und Bis statt "gilt ab".** Zwei Datumsfelder je Stufe, die
zueinander passen muessen. Bei "gilt ab" kann keine Luecke und keine
Ueberschneidung zwischen zwei Stufen entstehen, weil es nur eine Grenze gibt.

## Folgen

Beim Loeschen einer Wohnung wird das Mietverhaeltnis nicht mitgeloescht,
sondern verliert seine Zuordnung und meldet sie als offenen Punkt. Loeschen
waere bequemer und naehme Vorauszahlungen und Personenzeitraeume
stillschweigend mit.

Die Sicherungsdatei steigt auf Fassung 2. Eine Datei der Fassung 1 wird weiter
gelesen; die Angaben an der Einheit werden dabei zu einem Mietverhaeltnis, dem
nur der Beginn fehlt. Dieser wird nicht geraten, sondern als offener Punkt
gemeldet, weil er in Fassung 1 nirgends stand.

Migration 0010 uebernimmt vorhandene Betraege aus `mietverhaeltnis` in die neue
Tabelle, bevor die beiden Spalten entfallen. Zwei Orte fuer dieselbe Tatsache
waeren schlimmer als der Umbau.

## Offene Punkte

2026-08-31: Die Oberflaeche schreibt weiter in den Browserspeicher, nicht in
die Datenbank (ADR 0019). Migration 0010 ist damit vorerst nur eine Zusage an
das Schema und nicht der Ort, an dem die Daten liegen.

2026-08-31: Ob eine Vorauszahlungsstufe ausserhalb des Mietverhaeltnisses, also
nach dessen Ende, abgewiesen werden soll. Derzeit wird nur die untere Grenze
geprueft.
