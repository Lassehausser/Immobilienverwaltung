---
id: 0208
titel: Der Rahmen eines Feldes ist eine Ampel — grün, wenn es passt
status: entschieden
datum: 2026-09-24
bereich: oberflaeche
betrifft:
  - components/feld.tsx
  - components/seitenrahmen.tsx
  - app/(anwendung)/abrechnungen/[id]/(lauf)/layout.tsx
  - components/pruefbildschirm.tsx
  - components/abrechnungspruefung.tsx
  - docs/oberflaeche/designsystem.md
grundlage:
verwandt: [0144, 0160, 0169, 0202]
ersetzt:
geprueft: nein
---

## Kontext

Am 2026-09-24 standen drei Regeln für die Farbe eines Feldrahmens nebeneinander:

- **Rot** bei einem Fehler — in jedem Textfeld und jeder Auswahlliste, einheitlich.
- **Grün oder Taupe** bei einem Wert aus einem Mietvertrag — nur im
  Mieterschritt, seit ADR 0202.
- **Neutral** überall sonst.

Und der Prüfbildschirm machte es noch einmal anders: dort färbten sich nicht die
Eingabefelder, sondern die Kästen auf dem eingescannten Vertrag. Dieselbe
Auskunft — wie sicher ist dieser Wert — sah auf zwei Bildschirmen verschieden
aus.

Der Projektinhaber, nachdem er das am Bildschirm gesehen hatte: „mach das
überall einheitlich. Ich finde das auch gut als Belohnung für den user immer
wenn der user etwas eingetragen hat finde ich das man ein grünen rahmen bekommen
soll. Überall im Onboarding flow und auch dann später im abrechnungsflow. Wenn
es nicht passt rot. Wenn es zu prüfen ist gelb."

Das Designsystem sagte bis dahin das Gegenteil: die grüne Hilfetextzeile unter
dem Passwort sei „die einzige Stelle, an der ein Formular etwas Positives
meldet", und „ohne Hilfetext gibt es nichts zu bestätigen". Beides stammt aus
einem Wunsch desselben Projektinhabers vom 2026-09-22 und steht nur im
Designsystem, nicht in ADR 0160.

## Entscheidung

**Der Rahmen eines Eingabefeldes ist in der Einrichtung und im Abrechnungslauf
eine Ampel.**

| Rahmen | heißt | wann |
|---|---|---|
| **rot** | passt nicht | ein Fehler steht darunter — wie bisher |
| **taupe** | zu prüfen | aus einem Dokument gelesen, aber nicht klar (ADR 0202) |
| **grün** | passt | eingetragen und gültig, oder klar gelesen |
| neutral | noch nichts | leer, oder eingetragen, aber noch nicht gültig |

Rot gewinnt vor Taupe, Taupe vor Grün.

**Grün erst, wenn es stimmt.** Ein Feld, das grün wird, sobald ein Zeichen
drinsteht, und nach „Weiter" rot, belohnt und straft für dieselbe Eingabe. Wo ein
Feld eine Formregel hat — Postleitzahl, E-Mail-Adresse, Passwort —, wird es erst
grün, wenn die Regel erfüllt ist. Bis dahin bleibt es neutral, nicht rot: rot
wird es wie bisher erst, wenn der Vermieter weiter will.

**Ein Feld nur zum Lesen bleibt neutral.** Es zeigt, es wird nicht ausgefüllt,
und ein grüner Rahmen daran hieße „richtig eingetragen" über etwas, das niemand
eingetragen hat.

**Auf dem Prüfbildschirm trägt der Rahmen des Feldes den Lesezustand**, wie im
Mieterschritt: klar gelesen grün, schwach taupe. Die Marke neben dem Feld bleibt,
wie sie ist — sie führt dort zur Stelle auf dem Blatt —, und bekommt keine zweite
darunter.

**Außerhalb der beiden Abläufe bleibt es, wie es ist.** Die übrigen Seiten der
Anwendung — Belege, Objekte, Einstellungen, Finanzen — zeigen weiterhin nur rot
oder neutral. Das ist ein Schalter und kein Umbau; wer ihn umlegt, legt ihn für
alle.

## Begründung

**Die Ampel versteht jeder, ohne Erklärung.** Rot, gelb, grün ist die eine
Farbfolge, die niemand lernen muss, und sie deckt genau die drei Zustände ab, die
ein Feld haben kann, sobald etwas drinsteht.

**Die Belohnung ist Absicht, und sie ist klein.** Ein grüner Rahmen sagt nichts,
was man lesen muss, und hält nichts auf. Er sagt nach jeder Eingabe: das war
richtig. In einem Ablauf, bei dessen Ende der Vermieter aufhören könnte, ist das
der Unterschied zwischen einem Formular, das nur meldet, was fehlt, und einem,
das auch sieht, was geschafft ist.

**Warum Grün nicht vor der Prüfung.** Ein Signal, das nach einem Klick in sein
Gegenteil umschlägt, lehrt, dem Signal nicht zu trauen — und dann trägt auch Rot
nicht mehr.

**Warum Grün ohne Symbol auskommt**, obwohl das Designsystem Bedeutung nie an der
Farbe allein festmacht. Rot trägt einen Satz darunter, Taupe eine Marke. Grün
verlangt keine Handlung: wer die Farbe nicht unterscheiden kann, erkennt ein
passendes Feld daran, dass weder Satz noch Marke darunter steht, und verliert
nichts. Ein Haken in jedem ausgefüllten Feld wäre bei einer Maske mit zwanzig
Feldern zwanzigmal dasselbe Zeichen.

**Warum nur die beiden Abläufe.** Das sind die, die der Projektinhaber genannt
hat, und die, in denen etwas neu eingetragen wird. Auf der Stammdatenseite eines
Objekts steht alles schon da; grün würde dort jedes Feld auf einmal, und eine
Wand aus Grün ist keine Belohnung, sondern ein Muster.

## Verworfene Alternativen

**Grün, sobald etwas drinsteht.** Die einfachste Fassung und die, die dem
Wortlaut am nächsten ist. Sie macht aus einer dreistelligen Postleitzahl ein
grünes Feld, das nach „Weiter" rot wird.

**Grün überall in der Anwendung.** Einheitlicher, und mit einem Schalter zu
haben. Verworfen aus dem Grund oben: auf den Pflegeseiten wird selten etwas
eingetragen und viel angezeigt, und dort sagt Grün nichts.

**Ein Haken in jedem grünen Feld.** Siehe Begründung. Die Passwortregel behält
ihren Haken, weil dort eine Regel als Satz dasteht, die erfüllt wird.

**Nur die Marke unter dem Feld, den Rahmen neutral lassen.** So war es im
Mieterschritt bis zur Rückmeldung am 2026-09-24. Der Projektinhaber hat
ausdrücklich den Rahmen in derselben Farbe verlangt: ein Feld mit einer taupe
Marke darunter und einem beigen Rahmen sieht aus, als gehöre die Marke zum
nächsten.

## Folgen

- 2026-09-24: Der Absatz „Eine erfüllte Bedingung darf das sagen" im
  Designsystem wird berichtigt. „Die einzige Stelle, an der ein Formular etwas
  Positives meldet" stimmt nicht mehr.
- 2026-09-24: `Feld` und `Liste` lesen, ob sie in einem der beiden Abläufe
  stehen, aus einem Kontext, den `Seitenrahmen` und der Rahmen des
  Abrechnungslaufs setzen.
- 2026-09-24: Jedes Feld mit einer Formregel muss sagen, wann es gültig ist.
  Sonst gilt „nicht leer", und das ist genau der Fall, den diese Entscheidung
  ausschließt. Das ist die Stelle, an der ein neues Feld die Regel still brechen
  kann.

## Offene Punkte

- 2026-09-24: Ob ein grüner Rahmen bei einem vorbelegten Wert — etwa beim
  Wiedereinstieg in die Einrichtung — als Belohnung gelesen wird oder als
  Rauschen, ist nicht gemessen.
