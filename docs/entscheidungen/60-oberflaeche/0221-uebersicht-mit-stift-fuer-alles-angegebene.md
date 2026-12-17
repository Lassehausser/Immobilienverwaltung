---
id: 0221
titel: Die Übersicht mit Stift gilt für alles, was der Vermieter angegeben hat
status: entschieden
datum: 2026-09-29
bereich: oberflaeche
betrifft:
  - app/(anwendung)/einstellungen/konto/page.tsx
  - app/(anwendung)/einstellungen/abrechnung/page.tsx
  - app/(anwendung)/finanzen/[id]/page.tsx
  - components/finanzierungsformular.tsx
  - app/(anwendung)/belege/[id]/page.tsx
  - components/uebersicht.tsx
verwandt: [0132, 0134, 0220]
ersetzt:
geprueft: nein
---

## Kontext

ADR 0220 hat die Objektseite und die Mietverhältnisse zur Übersicht mit einem
Stift je Block gemacht. Am selben Tag hat der Projektinhaber mit einem
Bildschirmfoto von Einstellungen > Konto gefragt, ob das „für alle Sachen,
die man angegeben hat" geht, ausgenommen das Anlegen eines neuen Objekts.

Alle Seiten der Anwendung sind daraufhin durchgesehen worden. Gespeicherte
Angaben stehen außer auf Objektseite und Mietverhältnissen als offenes
Formular:

- unter Einstellungen > Konto: Name, Kontakt, Rechtsform, Anschrift;
- in der Finanzierung eines Objekts: Anschaffung und Darlehen;
- auf einer Rechnung, auch wenn sie schon als geprüft bestätigt ist.

Unter Einstellungen > Abrechnung stehen zwei Werte in grauen Eingabefeldern,
die sich dort nicht ändern lassen.

## Entscheidung

**Was ADR 0220 für Objekt und Mietverhältnisse festlegt, gilt für jede
Stelle der Anwendung, an der gespeicherte Angaben stehen:**

1. **Einstellungen > Konto:** die Angaben zur Person und die Anschrift als
   ein Block mit einem Stift.
2. **Finanzierung eines Objekts:** die Anschaffung als ein Block, jedes
   Darlehen als eigener Block, jeder mit Stift.
3. **Rechnung:** als Übersicht mit Stift, sobald sie als geprüft bestätigt
   ist. Eine neue oder noch nicht geprüfte bleibt ein Formular - dort ist
   noch etwas zu tun.
4. **Einstellungen > Abrechnung:** Zeilen ohne Stift statt gesperrter Felder,
   denn dort lässt sich nichts ändern.

**Nicht betroffen:** das Anlegen (Objekt, Einheit, Mietverhältnis, Darlehen,
Rechnung), Schalter, die sofort speichern (Einstellungen > Zuordnung), die
Wahl der Darstellung, die Liste der Bankverbindungen und der
Abrechnungslauf, der ein Arbeitsschritt ist und kein Bestand.

## Begründung

**Eine Sprache für dieselbe Sache.** Eine Anwendung, die die Anschrift des
Hauses als Übersicht zeigt und die eigene Anschrift als Formular, spricht
zweierlei. Wunsch des Projektinhabers.

**Eine Rechnung erst nach der Bestätigung.** Vorher ist sie Arbeit: gelesene
Werte, eine Kostenart, eine Zuordnung, die der Vermieter prüfen soll. Eine
Übersicht würde dort „fertig" sagen, bevor er es ist - derselbe Fehler, den
ADR 0217 am Abschluss behoben hat.

**Ein gesperrtes Feld ist kein Wert.** Es sieht aus wie etwas zum Ausfüllen
und verweigert es dann. Eine Zeile sagt, was gilt.

## Verworfene Alternativen

**Jede weitere Seite einzeln fragen und entscheiden.** Die Regel ist dieselbe;
eine Entscheidung je Seite wären fünf Texte für einen Gedanken.

**Rechnungen ausnehmen.** Vom Projektinhaber gegen die Übersicht nach der
Bestätigung abgewogen und verworfen.

## Folgen

- Zeile und Stift stehen einmal, in `components/uebersicht.tsx`, und jede
  der genannten Seiten nimmt sie von dort.

- 2026-09-29: Gebaut. Konto, Abrechnung, Finanzierung (`Finanzierungsformular`
  speichert je Block auf dem gespeicherten Stand) und geprüfte Rechnung
  (`Rechnungsuebersicht`, `felderAus` für „Abbrechen").

## Offene Punkte

- 2026-09-29: **Erledigt,** wie in ADR 0220: was nicht gespeichert ist, gilt
  als nicht gespeichert, ohne Nachfrage. Entscheidung des Projektinhabers.
- 2026-09-29: Der offene Punkt aus ADR 0220 gilt hier ebenso: ob ein
  geöffneter Block beim Verlassen der Seite nachfragt, ist nicht entschieden.
