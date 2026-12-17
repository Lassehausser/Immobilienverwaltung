---
id: 0497
titel: Eine Rechnung, die ohne jeden Betrag zurückkommt, obwohl ihr Text Geld nennt, wird bis zu zweimal neu gelesen; die erste Lesung mit Betrag gilt
status: entschieden
datum: 2026-11-13
bereich: betrieb
betrifft:
  - lib/server/modell.ts
  - lib/beleg/ohne-betrag.ts
grundlage: []
verwandt: [0036, 0037, 0265, 0361, 0489]
ersetzt:
geprueft: entfaellt
---

## Kontext

Bei der Nachprüfung vom 2026-11-13 wurden 13 Fotos aus dem Lauf vom
2026-11-10 noch einmal hochgeladen (#1642, #1643). Eine Elektrikerrechnung und
eine Messdienstrechnung kamen ohne jeden Betrag zurück. Der Lesedienst nannte
dabei selbst die Fundstelle „Gesamtsumme 414,12“ und liess den Betrag daneben
leer. Am 2026-11-10 hatte dieselbe Datei 414,12 € ergeben.

Dieselbe Elektrikerrechnung, am 2026-11-13 wiederholt gelesen, Fragebogen
`rechnung`:

| Fassung | mit Betrag |
|---|---|
| HEIC, wie die Anwendung sie schickt | 3 von 12 |
| JPEG von `sips`, wie die Messstrecke | 7 von 10 |
| JPEG aufgerichtet (libheif, sharp) | 2 von 7 |
| JPEG quer, ohne Drehangabe | 3 von 3 |

Mit dem Fragebogen vom 2026-11-10 kam als HEIC 0 von 3. Datei, Modellname
(`mistral-ocr-4-1`) und Fragebogen waren dieselben; der Fragebogen ist nicht
die Ursache. Dieselbe Lesung schwankt beim Anbieter. Welche Bildfassung ihm
hilft, ist mit so wenigen Lesungen nicht zu sagen.

Die erste Seite der Messdienstrechnung kam in keiner Fassung mit Beträgen.

## Entscheidung

Kommt eine Lesung mit dem Fragebogen `rechnung` für eine Art, die einen
Betrag trägt (rechnung, abschlagsrechnung, gebuehrenbescheid,
versicherungsbeitrag, mahnung), ohne einen einzigen Betrag zurück, und
nennt der erkannte Text des Blattes einen Geldbetrag, wird das Blatt neu
gelesen, höchstens zweimal (`NOCHMAL_OHNE_BETRAG`). Ein Geldbetrag ist eine
Zahl mit zwei Nachkommastellen, nicht null und kein Prozentsatz, in einer
Zeile mit einem Geldwort wie Summe, Betrag, Gesamt, Netto, Brutto, € oder
EUR. "Menge 6,00 Std" und "MwSt 19,00 %" zählen nicht. Ohne
Betrag heisst: Brutto, Netto, Zahlbetrag, jede Position und jede
Zwischensumme leer.

Die erste Lesung mit Betrag gilt. Bleiben alle leer, gilt die letzte, wie
bisher die einzige. Scheitert eine neue Lesung, gilt die vorige.

Eine neue Lesung beginnt nur, solange die bisherigen zusammen kürzer als
60 Sekunden waren (`NOCHMAL_NUR_BIS_MS`). Die Routen enden nach 300
Sekunden, und das Nachlesen liest drei Blätter nacheinander; ein Abbruch
nähme auch die erste Lesung mit.

Jede Lesung ist ein eigener Aufruf mit eigenem Eintrag in `aufrufe`
(ADR 0265) und geht durch den Takt (ADR 0489).

Ein Folgeblatt ohne Geld im Text wird nicht neu gelesen; dort fehlt der
Betrag zu Recht.

## Begründung

Der Fehler liegt beim Anbieter und ist nicht von hier aus zu beheben. Eine
neue Lesung kostet nur dort, wo sonst ein Blatt ohne Betrag beim Vermieter
landet, der ihn dann von Hand abtippen muss.

Die Bedingung prüft nur, ob Felder leer sind und ob im Text eine Zahl der Form
414,12 steht. Gerechnet wird nichts (Regel 3), und den Betrag liest weiter
allein der Lesedienst.

## Verworfene Alternativen

**HEIC als JPEG schicken.** Die Messstrecke wandelt um, die Anwendung nicht
(ADR 0037). Gemessen half die aufgerichtete JPEG-Fassung, die der Server
bilden könnte, nicht (2 von 7). Bleibt offen.

**Den Betrag aus der Fundstelle nehmen.** Hilft nur, wo die Fundstelle eine
Zahl trägt; bei der Messdienstrechnung trug sie keine. Und es wäre eine
zweite Lesart neben dem Lesedienst.

**Öfter als zweimal neu lesen.** Jede Lesung kostet; zwei sind gesetzt, nicht
gemessen.

## Folgen

Ein Blatt, das leer bleibt, braucht bis zu dreimal so lange und kostet bis
zu dreimal so viel.

Am 2026-11-13 gegen den echten Lesedienst: die Wasserrechnung und der
Messbescheid kamen beim ersten Mal mit Betrag, die Elektrikerrechnung blieb
zweimal nach drei Lesungen leer, die Messdienstrechnung einmal. Die neue
Lesung hilft, wo der Dienst nur gelegentlich ausfällt; gegen den Ausfall von
diesem Tag reicht sie nicht.

2026-11-16: Berichtigung zum Kontext. Mit dem heutigen Fragebogen und
unverändert als HEIC geschickt kam die Elektrikerrechnung am 2026-11-13 in
3 von 14 Lesungen mit Betrag, nicht in 3 von 12 (Nachzählung aus der
Mitschrift der Messung). Die übrigen Zahlen der Tabelle stimmen.

2026-11-16: Der Fehler war ein Zeitfenster beim Anbieter, keine Eigenschaft
des Fragebogens. Alle leeren Lesungen fielen auf den 2026-11-13 zwischen etwa
17:30 und 18:30 Uhr, auch eine Lesung über die Anwendung selbst. Am
2026-11-14 kam dieselbe Datei mit demselben Fragebogen (Prüfsumme
`bda102e2fc0c`) in 110 von 110 Lesungen mit 414,12: 100 in fünf Fassungen
(heute, kleiner Fragebogen, Fundstelle vor dem Betrag,
`documentAnnotationPrompt`, Abtippen und Ausfüllen getrennt), dazu 10 mit
dem Messaufbau vom 13.11. In den 75 Rechnungslesungen der Anwendung vom
2026-11-10 kam „Betrag leer, Fundstelle da“ nicht vor. Die Form der
Zwischensummen derselben Datei wechselte von Tag zu Tag (10.11.
„Nettosumme 348,00“, 13.11. „348,00 | 66,12“, 14.11. meist leer), am 13. und
14.11. bei gleichem Fragebogen. Eine Störung meldet Mistral für den Tag nicht.

2026-11-16: Im Fenster scheitern die Lesungen gemeinsam, nicht einzeln. Am
2026-11-13 um 18:23 blieb dieselbe Rechnung mit Neulesung zweimal nach je
drei Aufrufen leer. Die Neulesung hilft gegen einzelne Aussetzer, nicht gegen
ein solches Fenster. Wie oft sie greift, steht seit dieser Entscheidung je
Aufruf in `aufrufe` (ADR 0265). Ob ein eigener Durchgang für die Beträge
mehr bringt, fragt #1707.

## Offene Punkte

- [ ] Beim Anbieter nachfragen, ob sich `mistral-ocr-4-1` seit dem 2026-11-10
  geändert hat.
- [ ] Mit mehr Lesungen messen, ob eine Bildfassung (JPEG, Lage) den Betrag
  verlässlicher bringt, und dann entscheiden, ob die Anwendung umwandelt wie
  die Messstrecke.
- [ ] Die erste Seite der Messdienstrechnung aus #1642 kommt in keiner Fassung
  mit Beträgen.
