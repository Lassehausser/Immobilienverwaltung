---
id: 0338
titel: Die Personenzahl wird nicht beim Einrichten gefragt, sondern bei jeder Abrechnung, die nach Personen verteilt, einmal für alle Mietverhältnisse; eine alte Abrechnung belegt sie für genau ihren Zeitraum
status: entschieden
datum: 2026-10-10
bereich: fachlogik
betrifft:
  - lib/personen-aus-abrechnung.ts
  - lib/server/personenzahl.ts
  - lib/server/eigene-abrechnung.ts
  - lib/server/vertragsvorschlag.ts
  - lib/server/abrechnung.ts
  - lib/server/stammdaten.ts
grundlage:
verwandt: [0183, 0219, 0223, 0288, 0318, 0327, 0335]
ersetzt: 0323
geprueft: entfaellt
---

## Kontext

Beim Prüfen eines Mietvertrags fragt die Software nach „Personen bei Einzug“.
Steht im Vertrag keine Zahl, schlägt sie die Zahl der Mieter vor
(ADR 0223, Punkt 7). Daraus entsteht eine Stufe ab Mietbeginn ohne Ende; sie
gilt für jedes spätere Jahr. Die Abrechnung hält nach ADR 0288 nur an, wenn
für einen Tag der Mietzeit **keine** Zahl da ist, nicht, wenn die Zahl
veraltet ist. Im Lauf vom 2026-10-08 entstanden so 10 von 11 Personenzahlen,
ohne dass eine auf einem Blatt stand (Issue #915).

Lasse (Notiz 33): „Was machen wir mit Kindern die im Laufe der Jahre
dazugekommen sind […] ganz grundsätzlich frgae ich mich ob das überhaupt sinn
macht in diesem schritt personen bei einzug abzufragen.“ Dasselbe Argument
stand schon in ADR 0183 (2026-09-23): wer 2013 zu zweit einzog, wohnt nach
einer Trennung heute allein, und der heutige Stand steht in der letzten
Abrechnung. Damals entfiel die Pflicht, Feld und Stufe blieben.

Die bessere Quelle, die alte Abrechnung, griff im Lauf nie. ADR 0323 trug ihre
Zahl nur ein, wenn sie ganz war, für das ganze Jahr galt und genau ein
Mietverhältnis das ganze Jahr lief. Die Abweichungen im Lauf lagen genau
außerhalb: „Ihre Personen 3 (99 Tage)“ bei einem Einzug im Jahr, „2,58 Pers.“
bei einer Zahl, die sich im Jahr geändert hat. Dazu trugen 18 von 20
Abrechnungen keine Wohnung (dazu ADR 0335).

Lasse hat am 2026-10-09 entschieden (Frage F, „Ja“): „‚Personen bei Einzug‘
aus der Vertragsprüfung nehmen; bei der Abrechnung je Mietverhältnis heutige
Personen und seit wann, Vorschlag aus letzter BKA.“ Am 2026-10-10 hat er die
Einzelheiten entschieden (Fragen 4, 14, 15 und 16 der Runde zu Bündel B),
darunter: „kommazahlen sollten auch übernommen werden“, und zum Vorschlag
ohne alte Abrechnung: „wird die Anzahl der personen die im Mietvertrag stehen
vorgeschlagen“.

## Entscheidung

**1. Die Einrichtung fragt nicht nach der Personenzahl**, weder auf der
Prüfseite des Vertrags noch im Schritt „Mieter“ noch am Abschluss. Aus einem
Vertrag entsteht keine Stufe der Personenzahl mehr, auch nicht aus der Zahl
der Mieter. Eine Zahl, die der Vertrag ausdrücklich nennt, wird weiter gelesen
(ADR 0219, Punkt 4) und bleibt an der Lesung des Vertrags. Am Mietverhältnis
in der Anwendung bleiben die Stufen sichtbar und änderbar.

**2. Eine alte eigene Abrechnung belegt die Personenzahl für genau ihren
Zeitraum, ohne Rückfrage.** Der Server trägt eine Stufe vom ersten bis zum
letzten Tag der Nutzung ein, wenn alles zugleich gilt:

- **Die Zahl steht auf dem Blatt.** Entweder im Kopf als Personen der
  Wohnung („Ihre Personen 3 (99 Tage)“), dann gilt sie für den
  Nutzungszeitraum. Oder in jeder Zeile, die nach Personen verteilt ist,
  dieselbe Zahl, auch mit Nachkommastellen („2,58 Pers.“), dann nur, wenn die
  Nutzung den ganzen Abrechnungszeitraum umfasst. Bei kürzerer Nutzung ist die
  Zahl der Zeilen aufs Jahr gerechnet (3 Personen für 99 Tage stehen dort als
  0,81) und wird nicht übernommen.
- **Die Wohnung ist bekannt**, und genau ein Mietverhältnis der Wohnung
  umfasst den Nutzungszeitraum.
- **Der Zeitraum ist in der Anwendung nicht abgerechnet.** Berührt eine
  Abrechnung des Hauses ihn, gleich in welchem Zustand, wird nichts
  eingetragen.
- **Im Nutzungszeitraum beginnt keine andere Stufe**, außer einer mit
  derselben Zahl.

Die Stufe endet mit der Nutzung. Sie gilt nicht für die Jahre danach. Sie
trägt ihre Herkunft und steht im Protokoll, wie bisher.

**3. Bei jeder Abrechnung, die nach Personen verteilt, hält die Abrechnung
einmal an und fragt nach allen Mietverhältnissen des Zeitraums zusammen.**
Gefragt wird, wie viele Personen heute in der Wohnung leben und seit wann. Die
Frage steht als eine Liste mit einem Vorschlag je Mietverhältnis und einer
Antwort für alle („alle stimmen noch“); einzelne Zahlen ändert der Vermieter
mit dem Tag, ab dem sie gelten. Der Vorschlag kommt, in dieser Reihenfolge:

1. aus der jüngsten eigenen Abrechnung der Wohnung, mit ihrem Zeitraum;
2. aus einer Zahl, die der Vertrag ausdrücklich nennt, mit dem Stand „bei
   Einzug“;
3. aus der Zahl der Mieter im Vertrag, wenn keines von beiden da ist.

Ausgenommen sind Mietverhältnisse, deren Zahl für den ganzen Zeitraum belegt
ist: durch eine eigene Abrechnung desselben Zeitraums (Punkt 2) oder durch
eine Antwort des Vermieters für diesen Zeitraum. Die Antwort wird eine Stufe
ab dem genannten Tag und als Antwort für diesen Zeitraum festgehalten.

Damit hält die Abrechnung nicht nur bei einer fehlenden Zahl an (ADR 0288,
Punkt „Zweitens“), sondern auch bei einer, die für den Zeitraum niemand
bestätigt hat. Der Hausdurchschnitt bleibt für den Leerstand.

## Begründung

Die Personenzahl bei Einzug ist für eine Abrechnung Jahre später fast nie die
richtige, und der Vertrag ist ihr ältester Stand. Wo sie gebraucht wird, in
der Abrechnung, kennt der Vermieter den heutigen Stand, und die letzte
Abrechnung kennt den vom Vorjahr. Dort zu fragen, folgt ADR 0318 und ADR 0327:
angehalten wird, wo etwas zum Abrechnen fehlt, und die Einrichtung fragt
nicht, was erst die Abrechnung braucht.

Eine alte Abrechnung belegt ihre Zahl für ihren eigenen Zeitraum. Das ist ein
gelesener Wert für eine vergangene Zeit, keine Annahme; deshalb ohne
Rückfrage (AGENTS.md, Regel 9). Für die Zeit danach ist er nur ein Vorschlag,
weil sich die Zahl seither geändert haben kann. Die Stufe endet deshalb mit
der Nutzung, statt wie in ADR 0323 bis zur nächsten Angabe weiterzugelten.

Eine Zahl mit Nachkommastellen ist bei ganzjähriger Nutzung der Durchschnitt
über das Jahr. Für eine Verteilung nach Personen und Tagen ergibt er denselben
Anteil wie die Köpfe Tag für Tag. Bei kürzerer Nutzung ist dieselbe Spalte
aufs ganze Jahr gerechnet und für den Nutzungszeitraum zu klein; dort zählt
nur die Kopfzahl.

Eine Liste für alle statt einer Frage je Mietverhältnis (Lasse zu Frage 16):
bei dreizehn Mietverhältnissen sind dreizehn gleiche Fragen das, was
Issue #928 an anderer Stelle abgeschafft hat.

## Verworfene Alternativen

**Das Feld behalten und einen Hinweis darunter setzen** (Notiz 33 als erste
Idee). Der Vermieter würde weiter eine Zahl eintragen, die die Abrechnung
später doch nicht nehmen darf.

**Die Zahl der Mieter weiter beim Vertrag vorschlagen** (ADR 0223, Punkt 7).
Mieter im Vertrag sind nicht die Bewohner; im Lauf stammten 10 von 11 Zahlen
daher. Als letzter Vorschlag in der Abrechnungsfrage bleibt sie, weil der
Vermieter sie dort ausdrücklich bestätigt.

**Nur bei fehlender Zahl anhalten** (ADR 0288 bisher). Eine Stufe ab
Mietbeginn deckt jeden Tag, und die Abrechnung rechnet mit einer Zahl weiter,
die seit Jahren nicht mehr stimmen kann.

**Die Stufe aus einer alten Abrechnung weitergelten lassen** (ADR 0323). Dann
gälte die Zahl des Vorjahres still für das abzurechnende Jahr, also derselbe
Fehler wie mit der Zahl vom Einzug, nur jünger.

**Kommazahlen nicht übernehmen** (ADR 0323, und so am 2026-10-10 empfohlen).
Lasse: „kommazahlen sollten auch übernommen werden“. Übernommen werden sie
dort, wo sie den Durchschnitt über die Nutzung bedeuten.

## Folgen

- Der Vorschlag aus der Zahl der Mieter beim Vertrag (`rechnerisch`) entfällt
  dort und kommt in die Abrechnungsfrage.
- Die Abrechnung braucht eine festgehaltene Antwort je Mietverhältnis und
  Zeitraum, damit eine bestätigte Zahl nicht in jedem Lauf neu gefragt wird.
- Prüfseite, Schritt „Mieter“ und Abschluss verlieren die Personenzahl, die
  Abrechnung bekommt die Liste. Das ist Aufgabe der Oberfläche; neue Sätze
  sind Platzhalter, ihr Wortlaut ist offen.
- Bestehende Stufen bleiben stehen. Sie gelten als Vorschlag, bis eine
  Abrechnung sie für ihren Zeitraum bestätigt.
- 2026-10-10: Gebaut mit Migration 0109 (`personenzahl_zeitraum.bestaetigt_bis`,
  der letzte Tag, für den eine Zahl bestätigt ist). Belegt durch eine eigene
  Abrechnung heißt: bestätigt bis zu ihrem Ende. Der Fragebogen der eigenen
  Abrechnung liest die Kopfzahl als `personen_wohnung`.
- 2026-10-10: Die Frage ist das Hindernis `personenzahl_bestaetigen`, eines
  für alle Mietverhältnisse, beantwortet über
  `POST /api/objekte/[id]/personenzahlen-bestaetigen`. Ein Tag ohne jede Zahl
  bleibt das Hindernis `keine_personenzahl` aus ADR 0288, jetzt mit Vorschlag;
  eine Antwort darauf gilt als bestätigt bis zum Ende der Stufe, sonst bis zum
  Ende des Zeitraums, den die Abrechnung mitschickt. Im laufenden Zeitraum
  wird nicht gefragt, wie bei der geleisteten Vorauszahlung (Issue #928).
- 2026-10-10: Der Vorschlag ist die jüngste eingetragene Zahl, gleich ob aus
  einer Abrechnung oder vom Vermieter; erst ohne jede Stufe die Zahl im
  Vertrag, dann die Zahl der Mieter. Die Reihenfolge in Punkt 3 nennt die
  Abrechnung vor der eingetragenen Zahl; eine jüngere bestätigte Zahl geht
  beim Bau aber vor einer älteren aus einer Abrechnung (Durchsicht vom
  2026-10-10). „Alle stimmen noch“ bestätigt jede Stufe mit ihrer eigenen
  Zahl, auch bei einem Wechsel im Zeitraum.
- 2026-10-10: Eine Zahl, die im Schritt „Mieter“ oder am Mietverhältnis
  eingetragen wird, gilt noch nicht als bestätigt; die Abrechnung fragt sie
  einmal. Die Zahl im Vertrag nimmt der Vorschlag nur mit Fundstelle aus der
  jüngsten Lesung.
- 2026-10-28: Punkt 2 gilt in umgekehrter Reihenfolge: zuerst die Zeilen nach
  Personen, die Kopfzahl nur, wenn sich aus den Zeilen keine Zahl ergibt
  (ADR 0430, Lasse am 2026-10-27, #919).

## Offene Punkte

- 2026-10-10: Welche weiteren Fragen der Abrechnung sich für mehrere
  Wohnungen zu einer zusammenlegen lassen (Lasse zu Frage 16). Als eigener
  Wunsch angelegt, Issue #976.
- 2026-10-10: Ob die Personenzahl aus einer Messdienstabrechnung denselben
  Weg geht (aus ADR 0323 übernommen).
- 2026-10-10: Wird die Übernahme einer Abrechnung zurückgenommen oder einer
  anderen Wohnung zugeordnet, bleibt eine aus ihr eingetragene Stufe stehen
  (aus ADR 0323 übernommen).
- 2026-10-10: `bestaetigt_bis` ist ein einzelnes Datum und gilt für alle Tage
  der Stufe davor. Wird nach einer Bestätigung für 2025 eine Abrechnung für
  2019 erstellt, fragt sie nicht noch einmal. Ob das reicht, zeigt sich, wenn
  Abrechnungen nicht in ihrer Reihenfolge erstellt werden.
