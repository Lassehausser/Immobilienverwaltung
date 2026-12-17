---
id: 0081
titel: Eine XML-Datei wird im Schritt Mietverträge abgewiesen, nicht als Widerspruch gemeldet
status: entschieden
datum: 2026-09-10
bereich: fachlogik
betrifft:
  - lib/server/belege.ts
  - tests/belegroute.test.ts
grundlage: []
verwandt: [0040, 0050, 0072, 0074, 0079, 0080]
ersetzt:
geprueft: entfaellt
---

## Kontext

Der geführte Upload nimmt in jedem Schritt an, was der Vermieter hineinlegt, und
prüft erst danach, ob es dorthin passt. Weicht die gelesene Art von der Station
ab, entsteht ein **Befund**: „Ist das wirklich ein Mietvertrag?" Der Vermieter
entscheidet, nicht der Server. So steht es in ADR 0074, und so ist es richtig
— eine Stufe ist eine Angabe über einen Stapel, die Einordnung eine über ein
einzelnes Blatt, und keine von beiden ist verlässlicher als die andere.

Ein Fall fällt aus diesem Muster heraus.

XML ist in dieser Anwendung ausschließlich ein Rechnungsformat: ZUGFeRD,
Factur-X und die beiden Ausprägungen der XRechnung. Der Bucket nimmt XML aus
genau diesem Grund an. Ein Mietvertrag liegt nie als XML vor — nicht selten,
sondern nie, weil es kein Austauschformat dafür gibt, das dieses System kennt.

Eine solche Datei durchzulassen und später als Befund zu melden hätte drei
Nachteile. Sie kostet einen Modellaufruf für eine Auskunft, die vorher feststeht.
Sie kostet ihn sogar zweimal nicht — eine reine XRechnung geht nach ADR 0050 gar
nicht ans Modell, es gäbe also nicht einmal eine Einordnung, aus der ein
Widerspruch entstehen könnte. Und sie stellt dem Vermieter eine Frage, auf die
es nur eine Antwort gibt.

## Entscheidung

Eine XML-Datei wird im Schritt „Mietverträge" beim Annehmen abgewiesen, mit
`passt_nicht_zur_stufe` und einer Meldung, die sagt, wohin sie stattdessen
gehört.

Ein **ZUGFeRD fällt ausdrücklich nicht darunter.** Es ist ein PDF und trägt sein
Blatt bei sich; dort abgelegt ist es ein Widerspruch, über den der Vermieter
entscheidet, und keine Unmöglichkeit.

Die Sperre gilt nur für diese eine Paarung. Die übrigen Stationen weisen nichts
ab.

## Begründung

**Ein Widerspruch ist eine Frage, eine Unmöglichkeit ist keine.** Den
Unterschied nicht zu machen heißt, den Vermieter zu etwas zu befragen, das
feststeht — und ihn damit zu gewöhnen, Rückfragen wegzuklicken. Genau das würde
den Befund entwerten, auf den es in den echten Fällen ankommt.

**Die Absage kostet nichts und kommt sofort.** Sie steht vor dem Bucket, also
bevor irgendetwas entsteht. Der Vermieter erfährt es, während er noch bei der
Datei ist, und nicht drei Schritte später auf einem Prüfbildschirm.

**Sie sagt, wohin damit.** „Als Rechnung ist die Datei willkommen, im Schritt
Rechnungen." Eine Absage ohne Weg ist eine halbe Auskunft.

**Nur diese eine Paarung, weil nur sie sicher ist.** Die Station
`betriebskostenabrechnung` kann eine Verwalterabrechnung meinen, und die kann
als E-Rechnung kommen. `stammdaten` sagt von sich selbst, dass dort die
Erkennung entscheidet und nicht der Nutzer. Bei beiden wäre eine Sperre eine
Vermutung; hier ist sie eine Eigenschaft des Formats.

## Verworfene Alternativen

**Durchlassen und als Befund melden,** wie bei jedem anderen Widerspruch.
Verworfen aus den drei Gründen oben; der schwerste ist, dass eine reine
XRechnung gar nicht ans Modell geht und deshalb überhaupt keinen Befund erzeugen
würde. Die Datei läge stumm im Schritt Mietverträge.

**XML in allen Stationen außer `rechnung` abweisen.** Wäre folgerichtiger
aussehend und ist es nicht: eine Verwalterabrechnung als E-Rechnung ist ein
plausibler Fall, und `stammdaten` grenzt bewusst nichts ein.

**Die Datei annehmen und in die Station `rechnung` umhängen.** Verworfen, weil
es die Angabe des Vermieters überschreibt. ADR 0074 hält fest, dass nichts still
aufgelöst wird, in keine Richtung — auch nicht in die richtige.

**Erst beim Lesen abweisen.** Verworfen, weil die Datei dann schon liegt und
eine Zeile trägt: der Vermieter müsste etwas wegräumen, das er gerade erst
abgelegt hat.

## Folgen

2026-09-10: Ein neuer Fehlercode `passt_nicht_zur_stufe` mit Status 422 — nicht
415, denn der Dateityp ist erlaubt, nur nicht hier. Wer 415 liest, sucht den
Fehler an der Datei statt an der Station.

2026-09-10: Die Oberfläche muss diese Absage am Feld des Schritts anzeigen und
nicht als allgemeine Störung. Die Antwort trägt dafür `feld: 'datei'`.

2026-09-10: Kommt später ein weiteres Format hinzu, das nur für einen Zweck
taugt, gehört die Regel an dieselbe Stelle. Sie ist bewusst eine kurze Liste von
Paarungen und keine Ableitung aus dem Feldverzeichnis: dort steht, was ein
Dokument **ist**, und nicht, in welchem Behälter es ankommen kann.

## Offene Punkte

2026-09-10: Ob ein ZUGFeRD im Schritt „Mietverträge" überhaupt auffällt. Es
steigt nach ADR 0050 vor der Einordnung aus, wenn die Zeilen im XML stehen, und
trägt dann keine Dokumentart — der Widerspruch entsteht also nicht. Das ist der
offene Punkt aus ADR 0079 und gehört dem, wem `lib/beleg/` gehört.
