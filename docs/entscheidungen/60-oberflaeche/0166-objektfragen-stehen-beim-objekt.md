---
id: 0166
titel: Objektfragen stehen beim Objekt
status: entschieden
datum: 2026-09-22
bereich: oberflaeche
betrifft:
  - components/pruefbildschirm.tsx
  - components/objektformular.tsx
verwandt: [0123, 0149, 0162, 0165]
ersetzt:
geprueft: nein
---

## Kontext

Die Vertragsprüfung hat, sobald „Ein neues Objekt" gewählt war, vier Fragen
gestellt, die nichts mit dem Mietvertrag zu tun haben: Heizungsart,
Verbrauchsanteil Heizung und Warmwasser, Beginn des Wirtschaftsjahres und
Eigentümergemeinschaft.

Dieselben vier Fragen stellt `components/objektformular.tsx` im Schritt
„Objekte", zwei Teilschritte später. Wer vier Mietverträge desselben Hauses
hochlädt, sieht sie beim ersten Vertrag — und beim zweiten, dritten und
vierten steht dort „Ein vorhandenes Objekt", also gar nicht mehr. Die Antwort
hängt damit daran, welcher Vertrag zuerst geprüft wird.

Zwei der Fragen sind außerdem schwer zu beantworten, wenn man sie zum ersten
Mal sieht. „Verbrauchsanteil Heizung" ist kein Wort der Alltagssprache; die
Erklärung dazu stand nur hinter dem Info-Knopf. Und das Wirtschaftsjahr beginnt
in aller Regel am 1. Januar — zwei Felder dafür standen trotzdem bei jedem
Objekt offen da.

Rückmeldung des Projektinhabers vom 2026-09-22: „Objekt-Fragen raus aus der
Vertragsprüfung. Heizungsart, Verbrauchsanteil und Wirtschaftsjahr gehören zum
Objekt und werden einmal pro Objekt gefragt."

## Entscheidung

**Heizungsart, Verbrauchsanteil und Wirtschaftsjahr entfallen in der
Vertragsprüfung.** Ein dort neu angelegtes Objekt entsteht mit der Anschrift
aus dem Vertrag; die Heizungsart bleibt leer, die Verbrauchsanteile stehen auf
dem gesetzlichen Regelfall, das Wirtschaftsjahr auf dem Kalenderjahr. Ein Satz
unter der Objektwahl sagt, wo die Fragen kommen.

**Die Eigentümergemeinschaft bleibt stehen.** Sie ist die einzige der vier, bei
der der Vorgabewert eine Behauptung wäre.

**Im Objektformular bekommen die beiden schweren Fragen eine Alltagszeile.**
Unter dem Feld steht „Wie viel der Heizkosten nach Verbrauch verteilt wird.
Üblich sind 70 %."; die ausführliche Erklärung bleibt hinter dem Info-Knopf.

**Das Wirtschaftsjahr steht hinter der Frage „Das Abrechnungsjahr weicht vom
Kalenderjahr ab".** Ohne Haken keine Felder. Trägt ein Objekt bereits ein
abweichendes Datum, ist der Haken von selbst gesetzt.

## Begründung

**Eine Frage je Sache, an einer Stelle.** Dieselbe Frage an zwei Stellen hat
zwei Antworten, und welche gilt, hängt an der Reihenfolge der Bildschirme. Das
ist kein Komfortproblem, sondern eine Quelle falscher Daten.

**Ein Objekt wird einmal beschrieben, ein Vertrag oft.** Die Zahl der
Mietverträge wächst mit den Einheiten, die Zahl der Objekte nicht. Fragen, die
zum Objekt gehören, in den Vertragsablauf zu legen heißt, sie zu vervielfachen.

**Ein Vorgabewert ist zulässig, wo er nichts behauptet.** Die Heizungsart bleibt
leer und wird später als offener Punkt am Objekt gemeldet — so ist es seit
ADR 0149 gewollt. Die Verbrauchsanteile stehen auf dem Regelfall der
HeizkostenV, und das Kalenderjahr ist der Normalfall; beide sind im Schritt
„Objekte" änderbar und dort sichtbar.

**Bei der Eigentümergemeinschaft gilt das nicht.** ADR 0149 hat sie
aufgenommen, weil die Nutzlast vorher stillschweigend `ist_weg: false`
geschickt hat. Bei einer vermieteten Eigentumswohnung ist das falsch — dort
rechnet die Gemeinschaft ab. Die Frage jetzt zu streichen hieße, denselben
Fehler ein zweites Mal einzubauen, diesmal mit einer ADR als Begründung.

**Eine Erklärung hinter einem Knopf ist für den da, der nachfragen will.** Wer
das Wort „Verbrauchsanteil" nicht kennt, weiß nicht, dass er nachfragen muss.
Der Satz unter dem Feld kostet eine Zeile und erspart das Suchen.

## Verworfene Alternativen

**Alle vier streichen, wie wörtlich gewünscht.** Die Eigentümergemeinschaft
hätte dann einen stillschweigenden Vorgabewert bekommen, den ADR 0149
ausdrücklich abgeschafft hat. Widerspruch vor Ausführung, wie in `AGENTS.md`
vorgesehen.

**Die Fragen in der Vertragsprüfung lassen und im Objektformular streichen.**
Falsche Richtung: das Objektformular ist der Ort, an dem ein Objekt beschrieben
wird, und es wird auch ohne Vertrag erreicht.

**Das Wirtschaftsjahr ganz entfernen und immer das Kalenderjahr nehmen.** Ein
abweichendes Wirtschaftsjahr gibt es wirklich. Eine Frage zu verstecken ist
etwas anderes, als eine Möglichkeit zu streichen.

## Folgen

- `components/pruefbildschirm.tsx`: sechs Zustände, `mitHeizung`, die Listen
  `HEIZUNGSARTEN` und `MONATE`, der Typ `Heizungsart`, `anteilFehler` und die
  drei Info-Texte sind entfallen. Die Nutzlast trägt die Vorgabewerte jetzt
  sichtbar im Code statt über eine Zustandsvariable, die nie ein anderer Wert
  wurde.
- `components/objektformular.tsx`: ein Zustand `jahrGewaehlt` dazu. Er ist
  bewusst mit dem abgeleiteten Wert verodert — ein reiner Zustand spränge beim
  Anhaken zurück, ein rein abgeleiteter ließe sich nie anhaken.
- Die Vertragsprüfung legt kein Objekt mehr an, dessen Heizungsart gesetzt ist.
  Der offene Punkt am Objekt aus ADR 0149 wird damit häufiger auftreten — das
  ist die Absicht: er ist sichtbar, der stille Vorgabewert war es nicht.
- 2026-10-10: Der Absatz „Die Eigentümergemeinschaft bleibt stehen“ gilt
  nicht mehr: sie wird in der Vertragsprüfung nicht mehr gefragt (ADR 0337,
  Issue #914). Das Wirtschaftsjahr entsteht weiter mit dem Kalenderjahr, aber
  nur als Vorgabe: eine eigene Abrechnung des Hauses trägt den Beginn ein,
  solange er nicht von Hand gesetzt ist (ADR 0335, Issue #919).

## Offene Punkte

- **2026-09-22:** Der Satz „Heizung und Abrechnungsjahr fragen wir im Schritt
  „Objekte"" verweist auf einen Schritt, ohne dorthin zu führen. Ein Verweis
  wäre besser, würde aber den halb ausgefüllten Vertrag verlassen.
