---
id: 0022
titel: Die Eingabemaske und die Auffindbarkeit sollen sich je Kostenart unterscheiden
status: offen
datum: 2026-08-21
bereich: fachlogik
betrifft:
  - lib/katalog.ts
  - app/erfassung.tsx
  - supabase/migrations/
grundlage: []
verwandt: [0015, 0021]
ersetzt:
geprueft: entfaellt
---

## Kontext

Beim Erfassen der ersten echten Belege sind unabhaengig voneinander zwei
Probleme aufgetreten, die dieselbe Ursache haben: der Katalog traegt zu wenig
Wissen je Position.

**Die Eingabemaske passt nicht zur Kostenart.** Der Zeitraum wird fuer jede
Position gleich abgefragt, obwohl sich die Faelle deutlich unterscheiden:

| Fall | Beispiel | Passende Eingabe |
|---|---|---|
| Punktuell | Schornsteinfeger, Wartung | ein einziges Datum |
| Kalenderjahr | Grundsteuer | Auswahl eines Jahres |
| Freier Zeitraum | Versicherung mit Policenjahr, Messdienstabrechnung | zwei Daten |
| Dauerhaft | Gartenpflege, Hausmeister | der ganze Abrechnungszeitraum |

Heute muss der Nutzer in allen vier Faellen dasselbe tun. Beim Schornsteinfeger
ist der Zeitraum die falsche Vorgabe, bei der Grundsteuer sind zwei freie Daten
unnoetig fehleranfaellig, weil sie immer vom 1. Januar bis zum 31. Dezember
laufen.

Die Grundsteuer zeigt zugleich, warum das nicht nur Bequemlichkeit ist. Sie
gilt fuer das Kalenderjahr, der Abrechnungszeitraum des Anlassobjekts laeuft
aber vom 1. August bis zum 31. Juli. Beide ueberlappen nur teilweise. Eine
Jahresauswahl macht diese Abgrenzung spaeter maschinell berechenbar; zwei frei
eingetippte Daten laden zum Verschreiben ein.

**Die Bezeichnungen sind nicht auffindbar.** Zweimal hat der Nutzer eine
vorhandene Kostenart nicht gefunden. "Allgemeinstrom" stand hinten in einem
zusammengesetzten Wort und am Zeilenende, in einer Liste mit inzwischen 36
Eintraegen. Bei der Feuerversicherung fehlte die Position tatsaechlich, aber
gesucht wurde nach einem Begriff, den der Katalog auch dann nicht getragen
haette: die Rechnung nennt "Wohngebaeudeversicherung", die Abrechnung
"Feuerversicherung", der Katalog "Sachversicherung Gebaeude".

Der Katalog spricht die Sprache der Betriebskostenverordnung. Die Belege
sprechen die Sprache der Versicherung, des Verwalters und des Messdienstes.
Beide Male wurde bisher einzeln nachgebessert, was das Muster nicht einholt:
mit jeder neuen Rechnung kann ein weiterer Begriff auftauchen.

## Warum offen

Beide Probleme lassen sich einzeln flicken, und genau das ist bisher geschehen.
Die Frage ist, welche Struktur sie gemeinsam loest, und diese Frage ist noch
nicht durchdacht. Eine voreilige Festlegung waere teurer als das Warten, weil
sie den Katalog um Felder erweitert, die vielleicht die falschen sind.

Erkennbare Kandidaten, keiner geprueft:

- Der Katalog traegt je Position eine **Zeitraumart** und die Eingabemaske
  richtet sich danach. Klein und deckt den ersten Teil ab.
- Der Katalog traegt je Position eine Liste von **Suchbegriffen**, getrennt von
  der angezeigten Bezeichnung. Die Anzeige bleibt amtlich, gefunden wird ueber
  die Alltagssprache.
- Die Auswahlliste wird **durchsuchbar** statt zum Scrollen. Ab etwa 40
  Eintraegen ohnehin faellig.
- Der Katalog traegt je Position eine eigene **Formulierung** fuer die
  Zeitraumfrage. "Wann wurde die Leistung erbracht" trifft bei einer Steuer
  nicht zu, weil eine Steuer keine Leistung ist.

## Blockiert

Nichts. Die Erfassung funktioniert, sie ist nur muehsamer und fehleranfaelliger
als noetig.

## Zwischenstand

Die Formulierung ist vorlaeufig neutral gefasst, sodass sie fuer Leistungen,
Steuern und Versicherungen zugleich stimmt: "Fuer welchen Zeitraum gilt diese
Position?" statt "Wann wurde die Leistung erbracht?". Das loest die Wortwahl,
nicht die Struktur.

## Naechster Schritt

Gemeinsam durchdenken, sobald das erste Objekt vollstaendig erfasst ist. Bis
dahin sammelt die Erfassung die Faelle, an denen sich zeigt, welche Muster
tatsaechlich vorkommen. Verantwortlich: Gruender und Werkzeug gemeinsam. Kein
Termin gesetzt.
