---
id: 0164
titel: Ein bestätigter Beleg ist aus der Einrichtung heraus
status: entschieden
datum: 2026-09-22
bereich: oberflaeche
betrifft:
  - components/upload.tsx
  - components/__tests__/upload-ablauf.test.ts
verwandt: [0079, 0080, 0091, 0137]
ersetzt:
geprueft: nein
---

## Kontext

Die vier Stationen des geführten Uploads zeigen, was in ihnen liegt, und neben
jeder Zeile steht ein Kreuz zum Entfernen. Welche Belege eine Station zeigt,
kommt aus dem Uploadstand und wird in `useUpload().mit()` auf die geladenen
Belege abgebildet.

Dieser Weg kannte bis zum 2026-09-22 keinen Unterschied zwischen einem eben
abgelegten Blatt und einem, das der Vermieter längst geprüft und bestätigt hat.
Ein bestätigter Beleg stand deshalb weiter in seiner Station — mit demselben
Kreuz daneben.

Drückt jemand darauf, ruft die Oberfläche `belegEntfernen`, und der Server
antwortet, was er antworten muss:

> Dieser Beleg ist bestätigt und trägt Kostenpositionen. Nehmen Sie die
> Bestätigung zurück, bevor Sie ihn entfernen.

Die Meldung ist richtig. Der Weg dorthin ist es nicht: Die Oberfläche hat eine
Handlung angeboten, die es nicht gibt, und den Vermieter erst nach dem Drücken
erfahren lassen, dass er sie nicht hat. Rückmeldung des Projektinhabers, mit
Bildschirmfoto.

## Entscheidung

**Ein bestätigter Beleg erscheint im geführten Upload nicht mehr.** Er ist in
der Anwendung angekommen; die Einrichtung hat mit ihm nichts mehr zu tun.

Die Regel heißt `imAblauf(b)` und steht in `components/upload.tsx`. Sie greift
an genau einer Stelle — in `mit()`, durch das alle vier Stationen, die Zähler
der Teilschrittzeile und die Bestätigen-Seite gehen — und zusätzlich vor dem
Hinweis auf umgelegte Dateien.

## Begründung

**Eine Sperre, die man nur durch Anstoßen findet, ist keine Sperre, sondern
eine Falle.** Der übliche Weg wäre gewesen, das Kreuz an bestätigten Zeilen
abzuschalten und einen Satz danebenzustellen. Das erklärt dem Vermieter dann
etwas über einen Beleg, mit dem er in diesem Schritt ohnehin nichts vorhat.
Ihn gar nicht erst zu zeigen, nimmt die Frage weg, statt sie zu beantworten.

**Die Stelle ist mit Absicht eine einzige.** Vier Stationen, eine Schrittzeile
und eine Zusammenfassung holen ihre Dateien durch `mit()`. Ein Filter je
Station wäre viermal derselbe Satz und beim nächsten Schritt einmal vergessen.

**`vom_nutzer_geprueft` und nicht `status === 'geprueft'`.** Der Status ist aus
dem Feld abgeleitet (`lib/server/belege.ts`: `if (beleg.vom_nutzer_geprueft)
return 'geprueft'`). Die Quelle zu lesen ist eine Abhängigkeit weniger.

**Die Regel sperrt nichts.** Wer die Bestätigung zurücknimmt, sieht den Beleg
im Ablauf wieder. Ausgeblendet ist, was fertig ist, nicht was geschützt wäre.

## Verworfene Alternativen

**Das Kreuz an bestätigten Zeilen abschalten.** Lässt die Zeile stehen und
erklärt eine Einschränkung, die im Einrichtungsschritt niemanden angeht.

**Die Meldung des Servers freundlicher fassen.** Behandelt den Satz und nicht
den Grund. Der Satz ist richtig; er sollte den Vermieter nur nie erreichen.

**Den Filter in den vier Stationen setzen.** Vier gleiche Zeilen, und die
fünfte Station, die einmal dazukommt, hat ihn nicht.

**Den Server die bestätigten Belege gar nicht erst nennen lassen.** Der
Uploadstand liegt in `lib/server/` und gehört dem Gründer; außerdem braucht
die Anwendung dieselben Belege weiterhin. Eine Frage der Anzeige gehört in die
Anzeige.

## Folgen

2026-09-22 `imAblauf(b)` in `components/upload.tsx`, angewandt in `mit()` und
in `Umgelegt`. Vier Fälle in `components/__tests__/upload-ablauf.test.ts`
halten fest, dass der Filter an der gemeinsamen Stelle steht — und dass keine
weitere Stelle eine Belegliste ungefiltert in den Ablauf lässt.

2026-09-22 Die Zähler der Teilschrittzeile zählen damit nur noch, was im
Ablauf offen ist. Eine Station, in der alles bestätigt ist, steht auf null und
nicht auf der Zahl der abgelegten Dateien. Das ist gewollt: die Zeile sagt, was
noch zu tun ist.

## Offene Punkte

2026-09-22 **Die Meldung selbst bleibt, wie sie ist.** Sie ist weiterhin
erreichbar — über die Belegseite in der Anwendung, wo das Entfernen richtig
angeboten wird. Ob sie dort gut steht, ist nicht geprüft.
