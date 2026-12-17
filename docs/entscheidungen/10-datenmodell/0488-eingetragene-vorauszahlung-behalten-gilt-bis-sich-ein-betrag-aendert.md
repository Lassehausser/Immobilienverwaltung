---
id: 0488
titel: Die Antwort „Eingetragene behalten“ steht je Abrechnung und Mietverhältnis in abrechnung_pruefung, mit beiden verglichenen Beträgen im Schlüssel, und gilt, bis sich einer der beiden ändert
status: entschieden
datum: 2026-11-11
bereich: datenmodell
betrifft:
  - supabase/migrations/0157_vorauszahlung_behalten.sql
  - lib/vorauszahlungsvergleich.ts
  - lib/server/pruefung.ts
  - lib/vertrag.ts
  - app/api/objekte/[id]/pruefung/[jahr]/route.ts
grundlage: []
verwandt: [0066, 0335, 0356, 0369]
ersetzt:
geprueft: entfaellt
---

## Kontext

Issue #1626, Test am localhost vom 2026-11-10 (Nico). Im Schritt „Kosten“
der Abrechnung fragt der Durchgang bei jedem Mietverhältnis, dessen
eingetragene Vorauszahlung von der eigenen alten Abrechnung abweicht:
„Stimmt die eingetragene Vorauszahlung?“. Den Vergleich bildet der Server
bei jedem Laden der Prüfung neu (`vorauszahlung_vergleich`, ADR 0335 Punkt 3
und ADR 0356 Punkt 3). Die Antwort „Ändern“ führt zum Mietverhältnis. Die
Antwort „Eingetragene behalten“ konnte der Server nicht speichern; die
Oberfläche merkte sie sich nur für den Besuch, und nach dem Neuladen stand
dieselbe Frage wieder da. „Alle Fragen zu den Kosten beantwortet“ erschien
für diesen Vermieter nie dauerhaft, auch wenn er die Abweichung bewusst so
ließ, etwa weil die Vorauszahlung im Jahr angepasst wurde.

Lasse am 2026-11-11 („ja“) zum Vorschlag im Issue: die Antwort je Abrechnung
und Mietverhältnis speichern, mit den verglichenen Beträgen. Solange sich
keiner der beiden ändert, ist `vorauszahlung_vergleich` für dieses
Mietverhältnis null; ändert sich einer, kommt die Frage wieder. Abgelegt in
der bestehenden Tabelle `abrechnung_pruefung` mit einer neuen Art, der
Schlüssel am Server gebildet.

Die Einzelheiten in den Punkten 3 bis 6 hat Claude beim Bauen getroffen.
**Von Claude getroffen, zur Bestätigung durch Lasse.**

## Entscheidung

1. **Wo.** Die Antwort steht in `abrechnung_pruefung` (Migration 0020), die
   wie der Abrechnungslauf an Objekt und Jahr hängt, mit der Art
   `vorauszahlung_behalten`. Migration 0157 erweitert nur die Bedingung an
   `art`; die alten Arten bleiben erlaubt. Keine neue Tabelle, keine neue
   Spalte, keine neue Zugriffsregel.

2. **Was sie bedeutet.** Solange die Antwort zu genau diesen beiden Beträgen
   steht, liefert die Prüfung für dieses Mietverhältnis keinen Vergleich.
   Ändert sich die eingetragene Summe oder die der alten Abrechnung, passt
   die Antwort nicht mehr, und die Frage kommt wieder. Die Antwort ändert
   keinen Betrag und keine Rechnung: die Abrechnung rechnet weiter mit der
   eingetragenen Vorauszahlung.

3. **Der Schlüssel** ist `<Mietverhältnis>|<eingetragen in Cent>|<alte
   Abrechnung in Cent>` und wird **am Server** aus dem Vergleich gebildet,
   den die Prüfung in diesem Augenblick zeigt. Der Browser nennt nur das
   Mietverhältnis.

4. **Eine je Mietverhältnis.** Beim Behalten fällt eine Antwort desselben
   Mietverhältnisses zu anderen Beträgen weg. Ein Zurück auf frühere Beträge
   fragt deshalb neu.

5. **Der Weg.** Dieselbe Anfrage wie die bestätigte Lücke:
   `PUT /api/objekte/[id]/pruefung/[jahr]` mit `art: 'vorauszahlung_behalten'`,
   `schluessel` gleich der Kennung des Mietverhältnisses und `bestaetigt`.
   Mit `bestaetigt: false` fällt jede Antwort zu diesem Mietverhältnis weg.
   Ohne offenen Vergleich gibt es nichts zu behalten; die Anfrage gelingt und
   speichert nichts. Ein Mietverhältnis, das in dieser Prüfung nicht vorkommt,
   ist ein Fehler der Anfrage (`anfrage_ungeformt`).

6. **Die Antwort trägt den neuen Stand.** Nach dem Behalten schickt der
   Server die Prüfung zurück, wie ein neues Laden sie zeigte, ohne den Lauf
   ein zweites Mal zu rechnen.

## Begründung

**Die bestehende Tabelle**, weil sie genau diese Sorte Aussage hält: eine
Antwort des Vermieters im Schritt Prüfen, an Objekt und Jahr, ohne dass es
die Abrechnung schon gibt (ADR 0066). Die Zugriffsregel gilt für jede Art,
und eine neue Tabelle bräuchte Regel und Isolationstest für dieselbe Form.

**Die Beträge im Schlüssel**, weil Lasses Regel genau an ihnen hängt: die
Antwort gilt, bis sich einer ändert. Eine Spalte je Betrag sagte dasselbe mit
einer Migration mehr, und gelesen wird nur, ob der Schlüssel passt.

**Am Server gebildet**, weil sonst der Browser bestimmte, wozu die Antwort
gilt: ein veralteter Stand auf der Seite speicherte Beträge, die die Prüfung
nicht mehr zeigt, und die Frage käme nie wieder.

**Ohne Vergleich kein Fehler**, weil ein doppelter Klick oder eine Seite von
vorhin sonst eine Absage zeigte, wo es nichts mehr zu fragen gibt.

## Verworfene Alternativen

**Eine eigene Tabelle je Mietverhältnis und Jahr** mit beiden Beträgen als
Spalten. Mehr Schema für dieselbe Aussage, mit eigener Regel und eigenem
Isolationstest.

**Die Antwort am Mietverhältnis statt an der Abrechnung.** Dann gälte sie für
jedes Jahr; die Frage stellt aber die Abrechnung eines Jahres, und im
nächsten Jahr steht eine andere alte Abrechnung daneben.

**Den Schlüssel vom Browser schicken lassen.** Siehe Begründung.

**Nur das Mietverhältnis im Schlüssel**, ohne Beträge. Dann käme die Frage
nach einer Änderung nie wieder, gegen Lasses Regel.

## Folgen

- `ladePruefung` liest die Antworten mit den bestätigten Lücken in einer
  Abfrage und setzt `vorauszahlung_vergleich` nach ihnen
  (`nachBehaltenen`); `setzePruefbestaetigung` nimmt die neue Art an.
- Das Protokoll vermerkt `abrechnung.vorauszahlung_behalten`.
- Die Oberfläche ruft die neue Art über `api()` auf, statt sich die Antwort
  nur für den Besuch zu merken. Das ist Nicos Hälfte.

## Offene Punkte

- 2026-11-11: Den Vergleich zeigt auch die Seite der Mietverhältnisse
  (`vorauszahlung_vergleich` in `lib/server/stammdaten.ts`, ADR 0335). Er ist
  nicht an eine Abrechnung gebunden und bleibt dort, wie er ist.
