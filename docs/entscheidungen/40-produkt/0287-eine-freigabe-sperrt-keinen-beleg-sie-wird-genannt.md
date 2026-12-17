---
id: 0287
titel: Eine freigegebene Abrechnung sperrt keinen Beleg mehr; wer ihn ändert, erfährt, welche Fassung ihn noch trägt
status: entschieden
datum: 2026-10-05
bereich: produkt
betrifft:
  - lib/server/getroffene-fassungen.ts
  - lib/server/bestaetigen.ts
  - lib/server/belegzahlung.ts
  - lib/vertrag.ts
grundlage: []
verwandt: [0054, 0205, 0231, 0243, 0246, 0253, 0254, 0282, 0283]
ersetzt:
geprueft: entfaellt
---

## Kontext

Ein bestätigtes Dokument lässt sich nur entfernen, nachdem seine Bestätigung
zurückgenommen ist. Das Zurücknehmen lehnt der Server ab, sobald es für das
Haus irgendeine Abrechnung gibt, deren Zustand nicht mehr `entwurf` ist
(Issue #674). Das trifft jedes Dokument des Hauses, auch einen Mietvertrag
ohne Kostenzeilen und eine Rechnung aus einem anderen Jahr. Die Absage rät,
„den Stand auf ersetzt“ zu setzen; dafür gibt es in der Oberfläche keinen Weg.

Dieselbe Sperre steht an drei weiteren Schreibwegen an einem bestätigten
Beleg: beim Ändern des Verteilerschlüssels einer Kostenzeile, beim Ändern der
Zahlungsangabe (ADR 0253, dort je Jahr statt je Haus) und beim Durchsehen der
Schlüssel aus der alten Abrechnung (ADR 0254). Ihr Grund stammt aus ADR 0054:
der festgehaltene Stand war das Dokument beim Mieter, und ein Beleg, der
darunter wegwandert, ließe beide auseinanderlaufen.

Am Code nachgesehen, am 2026-10-05:

- **Die Sperre greift bei neuen Abrechnungen nicht mehr.** Seit ADR 0243
  geht die Freigabe je Mietverhältnis an eine Fassung des Dokuments. Den
  Zustand der Abrechnung setzt die Oberfläche nirgends weiter (ADR 0283,
  Kontext). In der Übungsdatenbank steht keine Abrechnung eines echten
  Kontos auf etwas anderem als `entwurf`. Die Sperre schlägt also nur bei
  Altständen an.
- **Was der Mieter hat, liegt seit ADR 0246 als eigenes PDF ab**, mit dem
  Inhalt, aus dem es erzeugt ist. Es ändert sich nicht, wenn danach ein Beleg
  entfernt oder berichtigt wird.
- **Berichtigen heißt, einen Beleg zu ändern** (ADR 0282): zurück in den
  Lauf, dort ändern, beim Mieter eine neue Fassung erzeugen. Eine Sperre an
  den Belegen einer freigegebenen Abrechnung sperrte genau diesen Weg.

Abgestimmt war zunächst eine engere Sperre: gesperrt bleibt nur ein Dokument,
dessen Beträge tatsächlich in einer freigegebenen Abrechnung stehen. Auf den
Widerspruch zu ADR 0282 hin hat Lasse am 2026-10-05 anders entschieden: „nie
sperren mit Hinweis. Die freigegebene Abrechnung wird dadurch nicht wieder
geöffnet, und es wird keine neue Fassung nötig. Es gibt aber einen Hinweis,
dass jetzt eine Kostenzeile in der Abrechnung keine Datengrundlage mehr im
System hat und dass man deshalb gegebenenfalls eine neue Abrechnung erstellen
müsste. Grundsätzlich ist das ja okay, wenn der Vermieter das löscht. Es ist
dann sein Problem, wenn der Mieter dann Belegeinsicht anfordert.“ Für den
Schlüssel und die Zahlungsangabe hat er dasselbe gewählt.

## Entscheidung

**Eine freigegebene Abrechnung sperrt keinen Schreibweg an einem Beleg. Steht
der Beleg in einer freigegebenen Fassung an einen Mieter, sagt die Antwort,
in welcher. Die Fassung bleibt freigegeben, und ob eine neue entsteht,
entscheidet der Vermieter.**

1. **Nie gesperrt** sind: die Bestätigung zurücknehmen (und damit das
   Entfernen), den Verteilerschlüssel einer Kostenzeile ändern, die
   Zahlungsangabe ändern, die Schlüssel durchsehen. Das gilt auch für
   Altstände, deren Zustand noch `geprueft` oder `versendet` ist.
2. **Getroffen ist eine Fassung**, wenn sie freigegeben ist (`geprueft` oder
   `versendet`, wie in ADR 0283), aus dem geltenden Rechenstand des Hauses
   stammt und dessen Ergebnis für ihr Mietverhältnis eine Kostenzeile des
   Belegs enthält. Gefragt wird am festgehaltenen Ergebnis (ADR 0231), nicht
   am Zeitraum: eine Rechnung eines anderen Jahres trifft nichts, ein
   Mietvertrag ohne Kostenzeilen nie.
3. **Bei der Zahlungsangabe** zählt nur ein Wechsel des Abrechnungsjahrs, und
   nur beim Abflussprinzip. Wandert der Beleg aus dem Jahr einer
   freigegebenen Fassung heraus, ist sie nach Punkt 2 getroffen. Wandert ein
   bestätigter Beleg in dieses Jahr hinein, ist jede freigegebene Fassung des
   geltenden Stands dieses Jahres getroffen: ihr fehlen seine Kosten.
4. **Die Antwort nennt je getroffener Fassung** das Jahr, das Mietverhältnis
   und die Nummer der Fassung, und ob der Beleg in ihr steht oder ihr fehlt.
   Leer ist der Normalfall. Den Satz dazu schreibt die Oberfläche, wie bei
   den anderen Hinweisen am Beleg (ADR 0130).
5. **Nichts öffnet sich von selbst.** Der Schreibweg rührt weder den Stand
   noch die Fassungen an. Die Abrechnung bleibt abgeschlossen (ADR 0283), bis
   der Vermieter in ihr selbst wieder etwas tut. Erst dann rechnet sie mit
   dem neuen Bestand, wie es ADR 0205 und ADR 0283 schon beschreiben.

## Begründung

Die Sperre hatte einen Grund, solange der festgehaltene Stand selbst das
Dokument beim Mieter war. Das ist er seit ADR 0246 nicht mehr: das Dokument
ist abgelegt und unveränderlich, gleich was mit den Belegen geschieht. Was die
Sperre heute noch schützt, ist die Übereinstimmung zwischen dem Dokument und
dem Bestand im System. Die zu halten, ist Sache des Vermieters. Er verantwortet
auch, ob er dem Mieter eine Belegeinsicht gewähren kann. Ein Hinweis zeigt ihm,
dass die Übereinstimmung gerade bricht. Eine Absage nähme ihm dagegen den Weg,
einen Fehler zu berichtigen.

Alle vier Wege gleich, weil sie dasselbe tun: sie ändern den Bestand unter
einer freigegebenen Fassung. Bliebe einer gesperrt, ließe sich eine Rechnung
löschen, ihr Schlüssel aber nicht berichtigen.

Am festgehaltenen Ergebnis und nicht am Zeitraum, weil nur das Ergebnis weiß,
was tatsächlich in der Fassung steht. Eine Rechnung, die der Vermieter nicht
umgelegt hat, steht dort nicht, auch wenn sie im Zeitraum liegt.

Daten und kein Satz, weil die Oberfläche die Texte am Beleg führt und die
Antwort dieselbe Form haben soll wie `doppelverdacht` und `zeilenluecke`.

## Verworfene Alternativen

**Nur ablehnen, wenn eine Kostenzeile des Belegs in einer freigegebenen
Fassung steht.** Das war der Vorschlag aus #674 und so zunächst abgestimmt. Es
sperrt die Berichtigung nach ADR 0282 für genau die Belege, um die es beim
Berichtigen geht.

**Sperren, bis beim betroffenen Mieter eine neue Fassung angefangen ist.** Das
gibt der Absage einen Ausweg, der in der Oberfläche existiert, aber einen
Schritt mehr, der nichts schützt: das Dokument beim Mieter ändert sich so oder
so nicht. Lasse hat den Weg ohne Sperre gewählt.

**Die bisherige Sperre auf die Fassungen umstellen, ohne sie zu lockern.**
Dann sperrte sie wieder wirksam, und zwar an jedem bestätigten Beleg eines
Hauses mit einer freigegebenen Abrechnung. Das ist der Zustand, den #674
beschreibt.

**Die Abrechnung beim Ändern eines Belegs wieder öffnen.** Lasse hat es
ausdrücklich verworfen. Ob eine neue Fassung nötig ist, entscheidet der
Vermieter, nicht der Server.

## Folgen

Die Absage `bereits_freigegeben` kommt von diesen vier Wegen nicht mehr. Sie
bleibt an der Fassung selbst (eine freigegebene Fassung wird nicht neu
erzeugt) und am Rechenstand, der nicht überschrieben wird.

Die Antworten auf Zurücknehmen, Schlüssel ändern und Zahlung ändern tragen
eine Liste der getroffenen Fassungen. Die Oberfläche zeigt sie an. Der
Entfernen-Knopf nimmt heute die Bestätigung zurück und entfernt gleich
danach. Den Hinweis sieht der Vermieter dort nur, wenn die Oberfläche ihn
zwischen beiden Schritten zeigt.

Wortvorschlag aus der Sitzung vom 2026-10-05, unverbindlich: „Dieses Dokument
steht in der freigegebenen Abrechnung 2025 für [Mieter]. Die Abrechnung
bleibt, wie sie ist, aber ihre Kostenzeile hat jetzt kein Dokument mehr im
System. Soll sie ohne diese Kosten gelten, erstellen Sie dort eine neue
Fassung.“ Beim Schlüssel: „Die freigegebene Abrechnung 2025 für [Mieter] ist
noch mit dem bisherigen Schlüssel gerechnet. Soll die Änderung gelten,
erstellen Sie dort eine neue Fassung.“

ADR 0253 legt in Punkt 5 eine Sperre der Zahlungsangabe fest. Sie gilt nicht
mehr. Das steht dort unter Folgen.

2026-10-05: Zwei Schärfungen aus der Durchsicht des Codes. Erstens zählt ein
Beleg nur dann als „fehlt“, wenn er mindestens eine umgelegte Kostenzeile
hat. Eine Rechnung, deren Kosten alle beim Vermieter bleiben, fehlt keinem
Mieter. Zweitens gilt „fehlt“ auch beim Schlüssel: Wird eine Zeile, die
bisher nicht umgelegt war, jetzt umgelegt, stand sie in keinem Ergebnis eines
Mieters. Getroffen sind dann die freigegebenen Fassungen der Jahre, in die sie
nach der Regel der Abrechnung fällt.

## Offene Punkte

- Eine Fassung, deren Stand schon durch einen neuen ersetzt ist, verliert
  ihren Verweis auf ihn (Migration 0072). Ob ein Beleg in ihr stand, lässt
  sich dann nicht mehr nachsehen, und sie wird nicht genannt. Die Abrechnung
  ist in diesem Fall ohnehin wieder offen (ADR 0283).
- Ob das Dokument vor dem Entfernen sagen soll, dass es in einer
  freigegebenen Fassung steht, statt erst danach, entscheidet die
  Oberfläche.
