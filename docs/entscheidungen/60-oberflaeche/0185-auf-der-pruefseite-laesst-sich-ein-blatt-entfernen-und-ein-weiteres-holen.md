---
id: 0185
titel: Auf der Prüfseite lässt sich ein Blatt vor der Übernahme entfernen, und nach der Übernahme ein weiteres holen
status: entschieden
datum: 2026-09-23
bereich: oberflaeche
betrifft:
  - components/blatt-entfernen.tsx
  - components/pruefbildschirm.tsx
  - components/abrechnungspruefung.tsx
  - app/einrichtung/upload/mietvertraege/pruefen/page.tsx
  - app/einrichtung/upload/abrechnung/pruefen/page.tsx
verwandt: [0094, 0117, 0140]
ersetzt:
geprueft: nein
---

## Kontext

Zwei Meldungen vom Testen am 2026-09-23 betreffen dieselben Seiten, die
Prüfseiten der Einrichtung, und denselben Mangel: ein Weg ist da, aber nicht an
der Stelle, an der der Vermieter ihn braucht.

**Issue #359.** Im Schritt „Betriebskostenabrechnung" lag das Anschreiben zur
Abrechnung statt der Abrechnung selbst. Es wurde zur Prüfung vorgelegt, und auf
dem Bildschirm, auf dem das auffiel, gab es nichts zu tun als weiterzugehen.
Entfernen ging nur eine Seite vorher, am Kreuz der Ablagefläche.

**Issue #352.** Nach der Übernahme eines Mietvertrags bot die Prüfseite
„Zurück" und „Weiter zu den Objekten". Wer einen zweiten Vertrag nachreichen
wollte, musste erraten, dass „Zurück" dorthin führt.

Die erste Meldung stellt eine Frage, die vor dem Knopf entschieden sein muss:
was mit dem geschieht, was aus einer Übernahme entstanden ist, wenn das Blatt
danach entfernt wird.

## Entscheidung

**Entfernen gibt es auf beiden Prüfseiten, an jeder Karte, solange das Blatt
nicht übernommen ist.** Nach der Übernahme gibt es den Weg dort nicht.

- Entfernt wird in zwei Schritten: „Diese Datei entfernen", danach ein Satz,
  was verloren geht, und „Wirklich entfernen" oder „Doch nicht". Das Muster der
  Objektseite.
- Der Weg steht auch an Karten ohne Vorschlag — gerade das Blatt, das nicht
  gelesen werden konnte oder etwas anderes ist, soll hier weg können.
- Danach lädt die Seite ihre Liste neu.

**Nach einer Übernahme führt die Erfolgsmeldung selbst zu weiteren
Mietverträgen**, als stiller Knopf „Weitere Mietverträge hochladen". „Zurück" im
Fuß bleibt.

## Begründung

**Übernommen ist übernommen.** Eine Übernahme lässt sich nicht zurücknehmen
(ADR 0094), und der Server weist das Entfernen eines bestätigten Blatts ab.
Entfernen danach hieße festzulegen, ob Objekt, Einheit und Mietverhältnis mit
dem Blatt gehen. Das ist eine Frage an den Kern und nicht an einen Knopf. Den
Knopf vorher zu verbergen spart die Absage nach dem Druck.

**Zwei Schritte, weil das Blatt Arbeit gekostet hat.** An der Ablagefläche
genügt ein Kreuz: die Zeile hat der Vermieter gerade selbst abgelegt. Auf der
Prüfseite ist das Blatt gelesen, und Entfernen holt nichts zurück.

**Der Weg zu weiteren Verträgen steht dort, wo der Vermieter steht.** Nach dem
Knopf „Übernehmen und anlegen" steht er bei der Erfolgsmeldung. Still, weil der
Hauptknopf der Ansicht „Weiter zu den Objekten" ist.

## Verworfene Alternativen

**Entfernen auch nach der Übernahme, mit allem, was daraus entstand.** Wäre ein
Eingriff in den Kern, und ein Mietverhältnis kann inzwischen weitere Angaben
tragen, die nicht aus dem Blatt kamen.

**Ein Browser-Dialog als Rückfrage.** Passt nicht ins Designsystem; die
Objektseite hat aus demselben Grund darauf verzichtet.

**„Zurück" im Fuß umbenennen.** Er führt auch zu den übrigen Dateien der
Station, nicht nur zum Nachreichen. Der neue Knopf nennt den einen Zweck; der
alte bleibt für den anderen.

## Folgen

2026-09-23 `components/blatt-entfernen.tsx` ist neu. `Vertragspruefung` und
`Abrechnungspruefung` tragen ihn am Fuß der Karte und nehmen dafür
`onEntfernt` entgegen; beide Prüfseiten geben ihr `laden` hinein.

2026-09-23 Die Prüfseite der Mietverträge führt „Weitere Mietverträge
hochladen" in beiden Erfolgsmeldungen, nach der ersten Übernahme und wenn alle
Verträge übernommen sind.

## Offene Punkte

2026-09-23 **In der Anwendung, nach der Einrichtung, fehlt derselbe Weg** zu
weiteren Verträgen (Issue #333). Er hängt an Issue #331 und ist hier nicht
gebaut.
