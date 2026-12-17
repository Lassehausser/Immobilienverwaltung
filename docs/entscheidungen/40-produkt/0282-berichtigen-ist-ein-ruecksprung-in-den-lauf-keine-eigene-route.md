---
id: 0282
titel: Berichtigen ist ein Rücksprung in den Lauf und eine neue Fassung beim Mieter, keine eigene Route
status: entschieden
datum: 2026-10-05
bereich: produkt
betrifft:
  - app/(anwendung)/abrechnungen/[id]/(lauf)/abschluss/page.tsx
  - app/anbindung/http.ts
  - components/abrechnung-an-mieter.tsx
grundlage: []
verwandt: [0054, 0066, 0205, 0243, 0246]
ersetzt:
geprueft: entfaellt
---

## Kontext

Im letzten Schritt der Abrechnung, „Abschluss“, steht ganz unten ein Block
„Etwas ändern?“: eine Auswahl „Ab welchem Schritt“ und ein Knopf „Ab dort neu
laufen“. Der Text darüber verspricht, dass die Freigaben zurückgenommen werden
und eine korrigierte Abrechnung entsteht.

Der Knopf ruft `POST /api/abrechnungen/{id}/korrektur`. Diese Route gibt es
nicht (Issue #642, Durchsicht des Abrechnungsablaufs am 2026-10-04). Der
Vermieter bekommt eine Fehlermeldung und sonst nichts. Eine Route könnte den
Lauf auch gar nicht zurücksetzen: der erreichte Schritt liegt im Browser
(ADR 0066).

Der Weg, den der Knopf verspricht, existiert trotzdem schon, in zwei Teilen.
Über die Schrittleiste kommt der Vermieter zurück in „Prüfen“ oder „Kosten“
und berichtigt dort. Ändert sich das Ergebnis, ersetzt der nächste Rechenstand
den alten Entwurf (ADR 0205). Bei jedem Mieter erzeugt „Neue Fassung erzeugen“
dann ein neues Dokument, das die freigegebene Fassung ablöst, ohne sie zu
löschen (ADR 0243). Auf diesen Weg kommt der Vermieter nur nicht von selbst.

Lasse hat am 2026-10-05 entschieden: kein eigener Serverschritt, der Knopf
führt in den Lauf. Und: „Der Knopf ‚Ab dort neu laufen‘ ist schlecht
formuliert.“

## Entscheidung

**Eine freigegebene oder verschickte Abrechnung wird berichtigt, indem der
Vermieter in den Schritt zurückgeht, in dem er etwas ändern will, und danach
bei dem betroffenen Mieter eine neue Fassung erzeugt. Dafür gibt es keine
eigene Serverroute und keinen eigenen Zustand.**

1. **Der Block im Abschluss ist ein Wegweiser.** Er führt zu dem gewählten
   Schritt des Laufs und tut sonst nichts. Er nimmt keine Freigabe zurück und
   legt nichts an.
2. **Was freigegeben ist, bleibt freigegeben, bis die neue Fassung freigegeben
   ist.** So steht es in ADR 0243. Eine pauschale Rücknahme aller Freigaben
   gibt es nicht. Sie würde auch die Mieter treffen, deren Abrechnung sich
   nicht ändert.
3. **Der Text sagt, wohin der Knopf führt, und nicht, was im Hintergrund
   geschieht.** Er nennt den nächsten Schritt: dort ändern, dann beim Mieter
   eine neue Fassung erzeugen, und die bisherige bleibt im Bestand. Den
   Wortlaut legt die Oberfläche fest.

## Begründung

Der Weg funktioniert schon und hat die richtige Form. Eine Korrektur ist eine
neue Fassung je Mietverhältnis (ADR 0243), nicht eine neue Abrechnung des
ganzen Hauses. Eine Route `korrektur` hätte eine zweite Art eingeführt, eine
Abrechnung zu berichtigen, mit eigenem Zustand und eigenen Fehlerfällen, und
sie hätte den Schritt im Browser trotzdem nicht erreicht.

Dass der Knopf heute eine Rücknahme verspricht, war der eigentliche Fehler. Ein
Knopf, der ins Leere führt, ist schlechter als ein Knopf, der nur den Weg zeigt.

## Verworfene Alternativen

**Eine Route `korrektur`, die einen neuen Entwurf neben die geltende Fassung
legt und die Freigaben zurücknimmt.** Das war der Vorschlag aus dem Wunsch. Sie
verdoppelt, was „Neue Fassung erzeugen“ schon tut. Die Rücknahme aller
Freigaben widerspricht ADR 0243: was freigegeben ist, bleibt erhalten und gilt,
bis etwas Neues freigegeben ist.

**Den Block ersatzlos streichen.** Dann bleibt nur die Schrittleiste, und auf
den Gedanken, dort zurückzugehen, kommt der Vermieter nicht von selbst. Das war
genau der Befund.

## Folgen

Am Server ändert sich nichts.

In der Oberfläche wird der Knopf zu einem Sprung in den gewählten Schritt. Der
Aufruf `korrektur` fällt aus der Anbindung (`app/anbindung/http.ts`, dazu der
Übungsbestand), und der Erklärtext verspricht keine Rücknahme mehr.

Wortvorschlag aus der Sitzung vom 2026-10-05, unverbindlich: Überschrift
„Etwas berichtigen?“, Knopf „Zu diesem Schritt“, Erklärung „Wählen Sie den
Schritt, in dem Sie etwas berichtigen wollen. Danach erzeugen Sie hier beim
betroffenen Mieter eine neue Fassung. Die bisherige bleibt im Bestand.“

## Offene Punkte

- Ob eine Änderung nach der Freigabe am betroffenen Mieter sichtbar wird
  („Zahlen haben sich seit der Freigabe geändert“), regelt diese Entscheidung
  nicht.
