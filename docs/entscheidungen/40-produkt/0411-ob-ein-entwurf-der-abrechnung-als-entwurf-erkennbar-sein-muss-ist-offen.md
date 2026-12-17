---
id: 0411
titel: Ob ein Entwurf der Abrechnung im PDF selbst als Entwurf erkennbar sein muss und ob die Freigabe an der Datenbank vorbei gesperrt wird, ist offen; heute gilt ADR 0246, freigegeben wird genau die gesehene Datei
status: ersetzt
datum: 2026-10-22
bereich: produkt
betrifft:
  - lib/server/ausgang.ts
  - app/api/ausgang/[id]/route.ts
  - components/abrechnung-an-mieter.tsx
  - supabase/migrations/0072_ausgangsfassung.sql
grundlage: []
verwandt: [0111, 0243, 0246, 0397]
ersetzt:
geprueft: entfaellt
---

## Kontext

**Was ADR 0246 festgelegt hat.** Der Vermieter sieht das PDF an und setzt
den Haken; „der Haken trägt die Prüfsumme der Datei, die er gesehen hat.
Herunterladen geht erst danach, und heruntergeladen wird dieselbe Datei — sie
wird nicht neu erzeugt.“ Ein Entwurf hat keine Fassungsnummer und wird bei
jeder Änderung neu erzeugt.

**Was der Code heute tut**, am 2026-10-22 auf `main` nachgesehen:

- Die Oberfläche bietet „Herunterladen“ erst für eine freigegebene Fassung an
  (`components/abrechnung-an-mieter.tsx`, Kopf Punkt 4, und der Knopf an der
  geltenden Fassung). Den Entwurf zeigt sie nur in der Vorschau.
- Der Server liefert die Datei eines Entwurfs trotzdem aus, denn die Vorschau
  braucht sie: `GET /api/ausgang/[id]` mit `Content-Disposition: inline` und
  dem Dateinamen `Betriebskostenabrechnung-<Jahr>-Entwurf.pdf`
  (`ladeFassungsdatei` in `lib/server/ausgang.ts`).
- Im PDF selbst steht kein Vermerk. Die freigegebene Fassung ist Byte für
  Byte die Datei des Entwurfs; die Freigabe vergleicht die Prüfsumme der
  Zeile mit der gesehenen (`gibFassungFrei`).

**Was die Sicherheitsprüfungen dazu gefunden haben.**

- Befund M4 der ersten Prüfung (2026-10-20): Wer den Entwurf aus der
  Vorschau speichert, hat ein PDF, das von der freigegebenen Fassung nicht zu
  unterscheiden ist. Geht es an den Mieter, ging ein ungeprüftes Dokument
  hinaus, das wie ein geprüftes aussieht.
- Befund 6 der zweiten Prüfung (2026-10-22): Mit dem eigenen Token lässt sich
  über die Data API eine eigene Datei ablegen, an einem Entwurf Datei,
  Prüfsumme und Inhalt tauschen und `zustand` auf `geprueft` setzen; der
  Auslöser aus Migration 0072 erlaubt Änderungen, solange `entwurf` gilt.
  Damit gilt ein Dokument als freigegeben, das der Server nie erzeugt und
  dessen Rechenstand er nie geprüft hat. Nur im eigenen Konto. Migration 0143
  hat das bewusst nicht gesperrt: der Server gibt mit demselben Token frei,
  die Datenbank kann beide nicht unterscheiden.

## Warum offen

Nicht mehr offen. Lasse hat am 2026-10-28 einen Vermerk im Entwurf gewählt,
mit der Fassung ohne Vermerk im selben Schritt erzeugt. Es gilt ADR 0431.

## Kandidaten

**A. Bei ADR 0246 bleiben.** Verworfen.

**B. Vermerk im Entwurf, bei der Freigabe ohne Vermerk neu erzeugen.**
In abgewandelter Form gewählt: beide Dateien entstehen beim Erstellen, nichts
wird bei der Freigabe neu erzeugt. Ausgeführt in ADR 0431.

**C. Vermerk erst bei der Freigabe.** Verworfen.

**D. Vorschau als Bild statt als PDF.** Verworfen.

**E. Die Freigabe nur über eine Funktion der Datenbank.** Nicht entschieden,
steht als offener Punkt in ADR 0431.

## Nächster Schritt

Keiner hier. Was zu tun ist, steht in ADR 0431.

## Offene Punkte

- 2026-10-22: Ob die Prüfsumme der abgelegten Datei bei der Freigabe am
  Server nachgerechnet wird statt nur mit der Zeile verglichen (Befund N19 der
  ersten Prüfung). Unabhängig vom Ausgang hier.
- 2026-10-28: Zur Hälfte erledigt mit ADR 0431, siehe dort.
