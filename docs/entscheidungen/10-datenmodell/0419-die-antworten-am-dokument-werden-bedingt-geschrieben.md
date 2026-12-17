---
id: 0419
titel: Die Antworten am Dokument werden bedingt geschrieben, nach einer Fassung, und eine Rückfrage lässt sich speichern, ohne den Vorschlag neu zu rechnen
status: entschieden
datum: 2026-10-26
bereich: datenmodell
betrifft:
  - supabase/migrations/0146_fassung_der_antworten.sql
  - lib/server/antwortspalte.ts
  - lib/server/rueckfragen.ts
  - lib/server/hinweisantworten.ts
  - lib/server/eigene-abrechnung.ts
  - lib/server/mietanpassung.ts
  - lib/server/archiv.ts
  - lib/vertrag.ts
grundlage: []
verwandt: [0005, 0256, 0297, 0299, 0351]
ersetzt:
geprueft: nein
---

## Kontext

Issue #1318, Testlauf vom 2026-10-22, Notiz 6. Am Vertrag der Wohnung 15
beantwortete Lasse drei Rückfragen kurz nacheinander. Jede Antwort dauerte 28
bis 33 Sekunden, weil der Server vor dem Speichern den ganzen
Vertragsvorschlag baute (26 Runden zur Datenbank), und danach holte die Karte
den Vorschlag noch einmal (21 Runden). Gespeichert wurde als Lesen, Ändern,
Schreiben der ganzen Spalte `beleg.hinweis_antworten` (ADR 0256). Zwei
Antworten 0,1 s auseinander lasen beide den Stand davor, und die zweite schrieb
die erste weg: der Vorname war verloren. Die Karte zeigte danach beantwortete
Fragen wieder offen.

Lasse am 2026-10-22: Rückfragen schnell, keine verlorene und keine wieder
offene Antwort. Am 2026-10-26 (Wunschrunde): jede Antwort einzeln speichern,
ohne Wettlauf; den bestehenden Speicherort mit bedingtem Schreiben absichern,
keine neue Tabelle. Dazu: die Oberfläche schickt ab und arbeitet weiter;
kommt die nächste Speicherung, bevor die vorige fertig ist, wird sie am Server
eingereiht. Ist diese Einreihung ein größerer Umbau, ein eigenes Issue.

Die Einzelheiten unten hat Claude getroffen. **Von Claude getroffen, zur
Bestätigung durch Lasse.**

## Entscheidung

**Jedes Schreiben der Antworten am Dokument ist bedingt.**

1. **Eine Fassung.** `beleg.hinweis_antworten_fassung` zählt jedes Schreiben
   der Spalte (Migration 0146). Eine Spalte, keine Tabelle.
2. **Bedingt geschrieben.** Der Server liest Spalte und Fassung, ändert und
   schreibt nur, wenn die Fassung noch die gelesene ist; dabei zählt er sie
   hoch. Trifft das Schreiben keine Zeile, hat ein anderer Weg dazwischen
   geschrieben: der Server liest neu und wendet dieselbe Änderung auf den
   neuen Stand an, bis zu acht Mal, danach eine Absage. Jeder Weg, der die
   Spalte schreibt, geht durch `schreibeAntworten`: Rückfragen, Hinweise,
   erledigte Briefe, der Vermerk des Archivs und sein Zurückholen.
3. **Nur speichern.** Schickt die Oberfläche `ohne_stand`, prüft der Server
   eine Antwort beim Mietvertrag an ihrem Schlüssel (`schnellePruefung`),
   speichert sie und antwortet ohne Stand, ohne den Vorschlag zu bauen. Das
   gilt für Wertfragen und für Ja und Nein; die Fragen nach Objekt, Wohnung und
   früherem Vertrag und die eigene Abrechnung gehen den bisherigen Weg, weil
   ihre Antwort an einer Auswahl hängt oder mehr auslöst als das Speichern.
4. **Die Fassung geht mit der Antwort zurück.** Die Oberfläche erkennt daran,
   welcher Stand der neuere ist, und nimmt keinen älteren an.
5. **Der vorgerechnete Stand gilt nur ohne Zwischenschreiben.** Musste der
   Server neu lesen, liest er den Stand nach dem Speichern neu, statt den
   vorgerechneten zu schicken.
6. **Die Einreihung** ist das bedingte Schreiben: eine zweite Speicherung
   wartet beim Schreiben hinter der ersten, und beide bleiben. Eine echte Reihe
   in der Reihenfolge der Klicks ist nicht gebaut (#1367).

## Begründung

Eine Spalte mit einer Zählung ist die kleinste Änderung, die den Verlust
ausschließt: die Antworten bleiben, wo alle Wege sie lesen, und die Bedingung
steht im Filter des Schreibens, ohne Datenbankfunktion (ADR 0005).

Die Fassung statt eines Vergleichs der ganzen Spalte, weil die Spalte im
Filter der Anfrage stünde, also in ihrer Adresse, und eine Spalte mit vielen
Antworten die Länge einer Adresse sprengen kann.

Nur speichern, weil Lesung und Bestand sich durch eine Antwort nicht ändern
und eine Antwort, die nicht mehr passt, ohnehin nicht gilt: jede Frage nimmt
eine gespeicherte Antwort nur, wenn sie zu ihr passt (`gueltigeAntwort`). Den
Stand holt die Oberfläche einmal, wenn sie ihn braucht.

Eine echte Reihe bräuchte einen Dienst im Hintergrund oder eine Sperre in der
Datenbank (beides ADR 0005), oder eine Reihe im Speicher des Servers, die nur
hält, solange alle Anfragen beim selben Prozess ankommen; wo die Anwendung
läuft, ist offen (ADR 0299). Das ist der größere Umbau aus dem Auftrag.

## Verworfene Alternativen

**Jede Antwort als eigene Zeile** (Lösungsvorschlag b in #1318). Eine neue
Tabelle mit Zugriffsregel und Isolationstest, und alle Leser der Spalte müssten
umziehen. Lasse am 2026-10-26: keine neue Tabelle.

**Die ganze Spalte als Bedingung.** Siehe Begründung: zu lang für die Adresse
einer Anfrage.

**Nur die Rückfragen bedingt schreiben.** Ein Weg daneben, der die Fassung
nicht zählt, schriebe eine Antwort wieder weg.

**Den Stand weiter mit jeder Antwort schicken, nur schneller.** Der Stand
braucht den Vorschlag; schneller als einmal bauen geht das nicht.

## Folgen

- Migration 0146 muss eingespielt sein, bevor dieser Code läuft: er liest und
  schreibt die neue Spalte.
- Die Oberfläche (Nico, #1318): `ohne_stand` schicken, absenden und
  weiterarbeiten wie bei #1312, den Stand der Karte nach `fassung` ordnen und
  einmal holen, wenn sie ihn braucht.
- `GET /vertragsvorschlag` nennt die Fassung noch nicht.
- Datenbanktest TF9 in `tests/uebernahme.test.ts`, nur in der CI.

## Offene Punkte

- Die echte Reihe in der Reihenfolge der Klicks: #1367.
- Acht Versuche sind gesetzt, nicht gemessen.
- Ob Lasse die Punkte 3 bis 6 so will: von Claude getroffen, zur Bestätigung
  durch Lasse.
