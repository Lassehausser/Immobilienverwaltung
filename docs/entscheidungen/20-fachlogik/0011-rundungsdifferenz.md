---
id: 0011
titel: Zuweisung der Rundungsdifferenz bei der Umlage
status: ersetzt
datum: 2026-08-05
bereich: fachlogik
betrifft:
  - lib/abrechnung/geld.ts
grundlage: []
verwandt: [0004]
ersetzt:
geprueft: nein
---

## Kontext

Werden 2.419,20 Euro nach Miteigentumsanteilen auf mehrere Einheiten verteilt und
jeder Anteil auf Cent gerundet, weicht die Summe der Anteile vom Gesamtbetrag ab.
Die Differenz liegt typischerweise bei ein bis fünf Cent.

Die Differenz muss jemandem zugewiesen werden. Wird sie ignoriert, stimmt die
Abrechnung nicht in sich, und das ist ein formeller Angriffspunkt.

## Kandidaten

1. **Größte Einheit trägt.** Einfach, deterministisch, aber systematisch immer
   dieselbe Einheit.
2. **Vermieter trägt.** Differenz wird nicht umgelegt. Rechtlich am sichersten,
   kostet den Vermieter Cent-Beträge.
3. **Largest-Remainder-Verfahren.** Die Einheiten mit dem größten abgeschnittenen
   Rest bekommen je einen Cent, bis die Summe stimmt. Mathematisch fair, in der
   Abrechnung schwerer zu erläutern.
4. **Rotierend über Jahre.** Fair über die Zeit, braucht Zustand über
   Abrechnungsperioden hinweg.

## Warum offen

Die Frage hat eine rechtliche Seite, die noch nicht geklärt ist: ob eine
Rundungsdifferenz überhaupt umgelegt werden darf und ob sie in der Abrechnung
ausgewiesen werden muss. Zu klären mit einem Fachanwalt für Mietrecht oder über
Haus und Grund.

## Nächster Schritt

Anfrage bei Haus und Grund. Verantwortlich: Gründer. Kein Termin gesetzt.

2026-08-24: **Erledigt durch ADR 0025.** Eine Recherche fand nichts
Verbindliches zu der Frage, wer die Restcent trägt. Der Gründer hat daraufhin
Variante 2 gewählt: der Vermieter trägt die Differenz.

2026-09-01: **Abschnitt "Blockiert" entfernt.** Dort stand, Variante 3 sei
vorläufig implementiert und im Code mit `// PRUEFEN: ADR 0011` markiert. Beides
traf nie zu: `lib/abrechnung/geld.ts` entstand erst am 2026-08-27 und setzt
Variante 2 um, und einen solchen Marker gibt es im Repository nicht. Bemerkt als
Befund 4.2 in `docs/STAND.md` am 2026-08-19, berichtigt bei der
Gedächtnisprüfung am 2026-09-01. Die alte Fassung steht in Git.
