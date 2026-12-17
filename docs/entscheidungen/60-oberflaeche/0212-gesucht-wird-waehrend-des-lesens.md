---
id: 0212
titel: Während des Lesens steht da, wonach gesucht wird
status: entschieden
datum: 2026-09-24
bereich: oberflaeche
betrifft:
  - components/leseleiste.tsx
  - components/gesucht-wird.tsx
  - components/objekt-aus-unterlagen.tsx
  - app/texte/gesucht.ts
verwandt: [0163, 0168]
ersetzt:
geprueft: nein
---

## Kontext

Der Projektinhaber hatte gewünscht, dass die Wartezeit nach dem Hochladen so
interaktiv wie möglich ist und alles live ausgelesen zu sehen ist. Am
2026-09-24 meldete er, davon nichts zu sehen.

Nachgesehen: Der Server liest ein Dokument in einem einzigen Aufruf und
antwortet erst am Ende (`app/api/belege/[id]/auslesen/route.ts`,
`lieseBeleg` in `lib/server/belege.ts`). Die Leseleiste zeigte deshalb nach
jedem fertigen Dokument genau eine Zeile mit dem jüngsten Fund, und
dazwischen - mehrere Sekunden je Dokument - nur „Wird gelesen — 1 von 3".
Der Weg „Objekt aus Unterlagen" zeigte gar keine Funde, nur den Zähler.

ADR 0163 hat Schrittnamen wie „Texterkennung läuft" verworfen, weil die
Oberfläche diese Schritte nicht mitbekommt und sie damit erfunden wären.

Der Projektinhaber schlug vor, im Ladebildschirm nacheinander zu schreiben,
wonach gesucht wird, „sucht nach Miete, Nebenkosten …", auch wenn es nicht
dem echten Ablauf folgt - damit keine Langeweile entsteht.

## Entscheidung

**Solange gelesen wird, steht unter dem Zähler „Gesucht wird: …" und nennt
nacheinander, alle 1,6 Sekunden, eine Angabe, die der Fragebogen der Station
wirklich abfragt.** Beim Mietvertrag etwa Vermieter, Mieter, Anschrift,
Wohnfläche, Mietbeginn, Kaltmiete, Vorauszahlungen.

- Die Liste steht in `app/texte/gesucht.ts`, je Station mit dem Feld im
  Fragebogen (`lib/beleg/*-schema.json`). Ein Test hält jeden Eintrag gegen
  den Fragebogen.
- Die Zeile sagt nie „gefunden". Ist ein Dokument gelesen, steht der echte
  Fund drei Sekunden lang mit Haken da, danach läuft die Liste weiter.
- Gilt in der Leseleiste der Einrichtung und auf „Objekt aus Unterlagen".

## Begründung

Der Vorschlag des Projektinhabers und ADR 0163 lassen sich vereinbaren: die
Zeile behauptet nicht, was gerade passiert, sondern wonach gefragt wird - und
das ist wahr, solange die Liste aus dem Fragebogen stammt. Die Wartezeit ist
damit nicht mehr leer, ohne dass ein Wert oder ein Schritt erfunden wird.

„Gesucht wird" und nicht „Sucht nach": die Software ist nicht der Handelnde
im Satz, und das Passiv legt nicht nahe, dass gerade in diesem Augenblick
genau diese Angabe gesucht wird.

## Verworfene Alternativen

- **„Sucht nach Miete, Nebenkosten …" frei formuliert.** Vom Projektinhaber
  vorgeschlagen und von ihm zugunsten der Liste aus dem Fragebogen
  zurückgestellt: eine Angabe, die das Lesen gar nicht abfragt, wäre die
  erfundene Meldung, die ADR 0163 vermeiden wollte.
- **Echte Zwischenstände vom Server** (Dokumentart erkannt, dann die Felder
  nach und nach). Das echteste Live-Gefühl, braucht aber einen Auftragsstand
  am Server (Issue #311) und ist Arbeit im Kern, nicht an der Oberfläche.
  Bleibt als nächster Schritt offen.
- **Das Dokument groß zeigen und Fundstellen aufleuchten lassen.** Im
  Gespräch vorgeschlagen, vom Projektinhaber für jetzt nicht gewählt.

## Folgen

- 2026-09-24: Leseleiste und „Objekt aus Unterlagen" zeigen die Zeile.
- 2026-11-16: Unter „Objekt anlegen“ gilt statt dieser Zeile ADR 0503 (Zähler
  mit laufendem Balken, #1715). Für die Leseleiste gilt diese Entscheidung
  weiter.

## Offene Punkte

- [ ] Echte Zwischenstände, sobald der Server einen Auftragsstand führt
      (Issue #311). Dann kann „Gesucht wird" dem wirklichen Stand folgen.
