---
id: 0232
titel: Miteigentumsanteile dürfen vier Nachkommastellen tragen und werden genau gerechnet; fehlt einer, wo nach ihnen verteilt wird, rechnet der Server nicht
status: entschieden
datum: 2026-09-30
bereich: fachlogik
betrifft:
  - lib/server/abrechnung.ts
  - lib/server/stammdaten.ts
  - lib/abrechnung/umlage.ts
  - lib/vertrag.ts
  - app/texte/serverhindernisse.ts
grundlage: []
verwandt: [0004, 0090, 0230]
ersetzt:
geprueft: entfaellt
---

## Kontext

Issue #482, am Code nachvollzogen auf `main` am 2026-09-29, an keinem echten
Objekt beobachtet. Eine Kostenzeile mit dem Schlüssel `miteigentumsanteile`
nahm die Gewichte ungeprüft aus `einheit.miteigentumsanteil` und gab sie
ungerundet an `verteile()`. Daraus folgten zwei Fälle:

- **Ein fehlender Anteil wurde still zu null.** Fehlte er einer Einheit,
  trugen die anderen ihren Teil mit. Fehlte er allen, blieb der ganze Betrag
  als Rest beim Vermieter. Eine Meldung gab es in keinem der beiden Fälle. Für
  die Wohnfläche gibt es genau dafür den Grund `keine_wohnflaeche` (ADR 0090),
  für die Miteigentumsanteile fehlte das Gegenstück.
- **Ein Anteil mit Nachkommastelle hielt die Rechnung an.** Die Spalte ist
  `numeric(12,4)`, die Eingabe nimmt „207,5“ an, aber `verteile()` verlangt
  ganze Gewichte. Die Rechnung brach mit „Gewicht 1 muss eine ganze Zahl
  sein“ ab, und der Vermieter erfuhr nicht, was er tun soll.

Teilungserklärungen führen Anteile mit Komma. Die Frage war also nicht, ob
solche Anteile vorkommen, sondern ob das System sie annimmt.

Entscheidung von Lasse am 2026-09-30: sie sind zulässig und werden genau
gerechnet. Nicht entschieden hat er, wodurch geteilt wird, siehe Offene Punkte.

## Entscheidung

**Ein Miteigentumsanteil darf bis zu vier Nachkommastellen tragen, so viele,
wie die Spalte hält, und wird ohne Rundung gerechnet.**

- **Beim Speichern** wird ein Anteil mit mehr als vier Nachkommastellen
  abgewiesen, mit einem Satz, der die Stelle nennt. Er wird nicht gerundet.
- **Beim Rechnen** geht jeder Anteil als ganze Zahl in Zehntausendsteln in die
  Verteilung, 207,5 also als 2.075.000. Vor der Verteilung werden die Gewichte
  aller Einheiten des Objekts durch ihren größten gemeinsamen Teiler gekürzt.
- **Fehlt ein Anteil oder ist er null**, und wird im Zeitraum mindestens eine
  Kostenzeile nach Miteigentumsanteilen verteilt, rechnet der Server nicht. Er
  gibt den Grund `keine_miteigentumsanteile` und nennt die Einheiten, bei
  denen der Anteil fehlt. Wird im Zeitraum nicht nach Miteigentumsanteilen
  verteilt, wird der Anteil nicht verlangt.

## Begründung

**Abweisen statt runden beim Speichern**, weil Postgres eine fünfte Stelle
still wegrunden würde. Dann stünde ein anderer Anteil in der Datenbank als der,
den der Vermieter aus der Teilungserklärung abgeschrieben hat, und niemand
sähe es.

**Zehntausendstel**, weil das die feinste Stufe ist, die die Spalte kennt. Die
Skala verliert also nichts, und weil alle Anteile mit demselben Faktor wachsen,
ändert sie kein Ergebnis: `verteile()` rechnet je Einheit Betrag mal Gewicht
durch die Summe der Gewichte, und der Faktor steht in Zähler und Nenner. Das ist
dasselbe Muster wie die Wohnfläche in Zehntel-Quadratmetern.

**Kürzen**, weil die Zehntausendstel die Gewichte groß machen. `anteil()` in
`geld.ts` bricht ab, sobald Betrag mal Gewicht die sichere Ganzzahlgrenze
übersteigt; bei Anteilen in Millionsteln wäre das ungekürzt schon bei rund
10.000 Euro je Kostenzeile der Fall. Gekürzt bleibt das Verhältnis dasselbe,
also jedes Ergebnis auf den Cent, und die Zahlen sind so klein, wie das
Verhältnis es zulässt: 207,5 zu 792,5 wird 83 zu 317. Die Kürzung teilt
Gewichte, keinen Geldbetrag; die Teilung von Geld bleibt in `geld.ts`
(ADR 0004, Regel 1).

**Anhalten statt null setzen** aus demselben Grund wie bei der Wohnfläche
(ADR 0090): ein stiller Rest ist schlimmer als eine Frage. Die Abrechnung sähe
richtig aus und belastete einzelne Mieter zu hoch, oder der Vermieter trüge
Kosten, die umlagefähig wären.

## Verworfene Alternativen

**Anteile mit Komma schon beim Speichern abweisen.** Hätte die Rechnung ohne
neue Skala heil gelassen, aber den Vermieter gezwungen, eine Zahl aus der
Teilungserklärung umzurechnen oder zu runden. Die Zahl in der Datenbank wäre
dann nicht mehr die, die im Dokument steht.

**Auf ganze Zahlen runden.** Ändert das Verhältnis und damit die Verteilung,
ohne dass es jemand sieht.

**Zehntausendstel ohne Kürzen.** Rechnet bei kleinen Beträgen richtig und
bricht bei großen Kostenzeilen an der Ganzzahlgrenze ab, also genau bei den
Zeilen, bei denen es am meisten auffällt.

**`verteile()` Kommazahlen annehmen lassen.** Hieße Fließkomma im Rechenkern,
gegen ADR 0004.

**Einen fehlenden Anteil als null weiterrechnen und nur warnen.** Eine Warnung
neben einem fertigen Ergebnis wird übersehen, und das Ergebnis ist falsch.

## Folgen

Der Rechenkern bleibt unverändert: er bekommt weiterhin ganze Gewichte in
einer Skala für alle Einheiten. Die Umrechnung und das Kürzen liegen im Server
(`lib/server/abrechnung.ts`), die Prüfung auf vier Stellen in
`lib/server/stammdaten.ts`.

Der neue Grund `keine_miteigentumsanteile` steht im Vertrag der Oberfläche
(`lib/vertrag.ts`) und hat einen eigenen Satz. Eine Oberfläche, die ihn nicht
kennt, zeigt, was sie bei einem unbekannten Grund zeigt.

## Offene Punkte

2026-09-30: **Wodurch geteilt wird, ist nicht entschieden.** Heute teilt die
Verteilung durch die Summe der Anteile der erfassten Einheiten, nicht durch
`miteigentumsanteile_gesamt` des Objekts. Das ist richtig, wenn die erfassten
Kosten schon nur der Anteil des Vermieters sind, etwa aus einer
Hausgeldabrechnung für seine Einheiten. Es ist falsch, wenn die Kosten des
ganzen Hauses erfasst sind und der Vermieter nur einen Teil der Einheiten
besitzt. Welcher Fall der übliche ist und ob beide vorkommen, wird an echten
Dokumenten geprüft; eine Entscheidung dazu liegt als ADR 0230 auf dem Zweig
`mea-lesart` und ist hier noch nicht angekommen. Bis dahin bleibt es beim
heutigen Weg, und diese Entscheidung setzt keinen von beiden fest.

- [x] 2026-09-30: Entschieden durch ADR 0230, inzwischen auf `main`: ein Betrag
  mit dem Schlüssel `miteigentumsanteile` ist der Anteil des Vermieters aus der
  Spalte „Ihr Anteil“ der Hausgeldabrechnung und wird nur zwischen seinen
  Einheiten verteilt. Der heutige Weg ist damit der entschiedene.
