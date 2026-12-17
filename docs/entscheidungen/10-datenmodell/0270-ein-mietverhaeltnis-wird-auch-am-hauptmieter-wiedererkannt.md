---
id: 0270
titel: Ein Mietverhältnis wird beim Speichern an Kennung, Beginn oder Hauptmieter wiedererkannt
status: entschieden
datum: 2026-10-04
bereich: datenmodell
betrifft:
  - lib/server/stammdaten.ts
  - lib/vertrag.ts
  - components/mietverhaeltnisse-erfassung.tsx
  - components/lueckenkarten.tsx
grundlage:
verwandt: [0191, 0142, 0206]
ersetzt:
geprueft: nein
---

## Kontext

Die Oberfläche speichert die Mietverhältnisse einer Einheit als ganze Liste
(`PUT /api/einheiten/[id]/mietverhaeltnisse`). Der Server muss dabei
entscheiden, welcher Eintrag der Liste welches gespeicherte Mietverhältnis ist.
ADR 0191, Punkt 2, legt dafür fest: an der Kennung, und ohne Kennung am Beginn.

Die Oberfläche schickt keine Kennung. Damit gilt allein der Beginn, und ein
berichtigter Beginn ist für den Server ein neues Mietverhältnis: das alte fällt
weg, ein neues entsteht (Issue #631).

- **Mit Anhang:** Hängt eine Mieterhöhung, eine Zahlung oder eine Abrechnung
  daran, lehnt der Server ab (`mietverhaeltnis_hat_anhang`). Der Vermieter kann
  einen falsch gelesenen Mietbeginn dann gar nicht berichtigen.
- **Ohne Anhang:** Das neue Mietverhältnis trägt keine `beleg_id` mehr.
  Herkunft und Feldabgleich zum Vertrag sind weg, und ein ungeprüft
  übernommener Vertrag hält die Einrichtung danach dauerhaft offen
  (ADR 0206).

Ein falsch gelesenes Datum ist der häufigste Lesefehler an einem Vertrag.

Festlegung des Projektinhabers am 2026-10-04: wiedererkannt wird am Beginn und
am Namen des Mieters; die Kennung schickt die Oberfläche künftig mit.

## Entscheidung

**Ein Eintrag der Liste ist ein gespeichertes Mietverhältnis derselben
Einheit, wenn eines der drei Merkmale passt, in dieser Reihenfolge:**

1. **die Kennung**, wenn die Eingabe eine trägt;
2. **der Beginn**, wie bisher;
3. **der Hauptmieter**: Vor- und Nachname, ohne Rücksicht auf Groß- und
   Kleinschreibung und Leerzeichen, und nur, wenn genau ein noch nicht
   zugeordnetes gespeichertes Mietverhältnis ihn trägt.

Was danach auf keiner Seite ein Gegenstück hat, ist neu oder fällt weg, wie
bisher.

**Die Oberfläche schickt die Kennung mit**, sobald es sie gibt. Sie ist der
sichere Weg; die beiden anderen sind der Rückfall.

## Begründung

**Warum der Hauptmieter.** Wer einen Beginn berichtigt, ändert den Namen nicht.
Ein gleicher Name an einem anderen Beginn ist in derselben Einheit fast immer
dasselbe Mietverhältnis — ein zweites Mietverhältnis desselben Mieters in
derselben Einheit kommt vor, ist aber selten und würde dann nicht zufällig
zugeordnet, weil der Beginn vorher greift.

**Warum nur bei genau einem Treffer.** Tragen zwei gespeicherte
Mietverhältnisse denselben Hauptmieter, wäre die Zuordnung geraten. Dann gilt
der bisherige Weg, und die Absage nennt, was daran hängt.

**Warum Anschrift und Lage nicht.** Alle Einträge der Liste gehören zu derselben
Einheit. Anschrift und Lage sind bei allen gleich und unterscheiden nichts. Sie
sind das Merkmal, wenn ein hochgeladener Vertrag einer Einheit zugeordnet wird
(ADR 0228), nicht beim Speichern einer Einheit.

**Warum die Kennung trotzdem.** Werden Beginn und Name zugleich berichtigt,
greift keiner der Rückfälle. Die Kennung kennt diesen Fall nicht.

## Verworfene Alternativen

**Nur die Kennung, die Oberfläche muss sie schicken.** Richtig, aber bis die
Oberfläche nachzieht, bleibt der Fehler. Der Rückfall hilft ab sofort und
schadet danach nicht.

**Ein geänderter Beginn wird immer als Berichtigung gelesen**, solange die
Einheit nur ein Mietverhältnis hat. Ausgefallen: wer den Vormieter löscht und
den Nachmieter einträgt, ändert auch nur einen Eintrag, und dann ginge die
Geschichte des Vormieters auf den Nachmieter über.

## Folgen

- `ordneZuBestand` bekommt den dritten Schritt; der bestehende Test „aendert mit
  Kennung auch den Beginn, ohne etwas zu verlieren“ bleibt und bekommt die
  Fälle ohne Kennung mit gleichem Hauptmieter.
- Die Oberfläche (`alsEingabe` in `components/mietverhaeltnisse-erfassung.tsx`,
  die Lückenkarten am Abschluss) schickt `id` mit.
- ADR 0191 bekommt unter Folgen einen Verweis hierher.

## Offene Punkte
