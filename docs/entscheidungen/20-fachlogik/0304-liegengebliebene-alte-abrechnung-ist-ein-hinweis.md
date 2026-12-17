---
id: 0304
titel: Eine alte Abrechnung, die nicht übernommen ist, ist im Schritt Prüfen ein Hinweis und keine Pflicht
status: entschieden
datum: 2026-10-06
bereich: fachlogik
betrifft:
  - lib/server/abrechnung.ts
  - lib/vertrag.ts
grundlage: []
verwandt: [0097, 0099, 0206, 0254]
ersetzt:
geprueft: entfaellt
---

## Kontext

Im ersten Jahr in der App liegt die alte Betriebskostenabrechnung des
Vermieters oft nur in den Dokumenten, gelesen, aber nicht übernommen. Dann
gibt es für das Objekt weder eine bestätigte Umlagepraxis (ADR 0097, 0099)
noch ein Vorjahr mit Kostenzeilen.

Die Abrechnung lässt sich trotzdem rechnen. Die Frage nach einem
Schlüsselwechsel gegenüber dem Vorjahr (`vorlagen()` in `lib/umlagepraxis.ts`,
`schluessel_gewechselt` in `lib/umlagepruefung.ts`) vergleicht aber nur mit
einem bekannten bisherigen Schlüssel. Ohne übernommene alte Abrechnung gibt es
keinen, und die App schlägt Standardschlüssel aus dem Katalog vor. Weicht der
Vermieter damit unbemerkt von der Verteilung ab, die seine Mieter im Vorjahr
bekommen haben, fällt das niemandem auf (Issue #683).

Ob ein solcher Wechsel ohne Vereinbarung die Abrechnung angreifbar macht, ist
nicht geprüft. In `lib/umlagepruefung.ts` steht dafür eine Grundlage als
ungeprüft, und sie betrifft enger den Wechsel wegen Leerstands.

Nico hat am 2026-10-05 Variante B gewählt (Issue #720), Lasse am 2026-10-06
bestätigt: Hinweis statt Pflicht.

## Entscheidung

**Im Schritt Prüfen und vor der Freigabe steht ein Hinweis, keine Sperre**,
wenn alle drei Bedingungen zutreffen:

1. Für das Objekt gibt es weder eine bestätigte Umlagepraxis noch ein Vorjahr
   mit Kostenzeilen.
2. Es liegt ein Blatt mit der Art „eigene Abrechnung“, das weder bestätigt
   noch ohne Prüfbildschirm übernommen ist.
3. Das Blatt gehört zu diesem Objekt oder noch zu keinem.

Der Hinweis sagt, dass die alte Abrechnung nicht übernommen ist und die
Verteilerschlüssel deshalb nicht mit dem Vorjahr verglichen werden. Er
behauptet nicht, dass ein Wechsel unzulässig ist.

Wer keine alte Abrechnung hochgeladen hat, sieht nichts.

## Begründung

**Ein Hinweis, weil die Daten für das Rechnen nicht nötig sind.** Sie sind
nur der Vergleich, an dem ein Wechsel auffällt. Ob sie rechtlich nötig sind,
weiß niemand im Projekt; eine Sperre auf eine ungeprüfte Annahme hielte
Vermieter auf, die bewusst neu anfangen.

**Nur wenn ein Blatt daliegt**, weil der Hinweis dann einen Weg hat: das Blatt
übernehmen. Ohne Blatt gäbe es nichts zu tun, und ein Hinweis ohne Handlung
wird nach dem zweiten Mal überlesen.

**Auch ein Blatt ohne Objekt**, weil eine alte Abrechnung im ersten Jahr oft
noch keinem Haus zugeordnet ist. Bei mehreren Häusern kann derselbe Hinweis
dann an mehreren stehen; das ist der kleinere Fehler.

## Verworfene Alternativen

**A. Nichts ändern.** Der Wechsel bliebe unbemerkt. Verworfen von Nico am
2026-10-05.

**C. Die erste Abrechnung eines Objekts hält an, bis die alte übernommen ist.**
Zu streng für Vermieter, die bewusst neu anfangen, und gestützt auf eine
ungeprüfte Annahme. Verworfen von Nico am 2026-10-05.

## Folgen

Der Server liefert den Hinweis unter `hinweise_abrechnung`. Die Oberfläche
zeigt diese Hinweise schon im Schritt Prüfen und vor der Freigabe. Ob sie die
alte Abrechnung in der Dokumentliste als „zu prüfen“ markiert, entscheidet
Nico (#720, Punkt 2).

2026-10-06: **Gebaut** mit der Einreichung „Rechenweg“. Als bestätigte
Umlagepraxis zählt eine, die für das Abrechnungsjahr schon gilt (`gilt_ab_jahr`
bis zum Jahr, in dem der Zeitraum endet, wie bei `geltendePraxis`). Eine
Praxis, die erst später beginnt, verhindert den Hinweis nicht.

## Offene Punkte

**Die Rechtsfrage selbst**, ob ein Schlüsselwechsel ohne Vereinbarung die
Abrechnung angreifbar macht, bleibt ungeprüft.
