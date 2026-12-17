---
id: 0210
titel: Objekt anlegen in der Anwendung behält den einen Kasten und liest danach, und ein Mietvertrag kommt auf den Prüfbildschirm der Einrichtung
status: entschieden
datum: 2026-09-24
bereich: oberflaeche
betrifft:
  - components/objekt-aus-unterlagen.tsx
  - app/(anwendung)/objekte/[id]/page.tsx
  - app/anbindung/mock.ts
verwandt: [0080, 0094, 0117, 0140, 0198, 0204]
ersetzt:
geprueft: nein
---

## Kontext

„Objekt anlegen" in der Anwendung (`/objekte/neu`) zeigt eine Ablagefläche
für alle Unterlagen, über die Uploadstufe `stammdaten`. Die Einrichtung
zerlegt denselben Vorgang in Stufen, erst Mietverträge, dann die Abrechnung,
je mit eigener Prüfseite (ADR 0140, ADR 0198).

Zwei Meldungen vom Testen am 2026-09-22:

- **Issue #331:** Zwei Antworten auf dieselbe Frage — ein Kasten hier,
  Stufen dort —, und der Vermieter weiß nicht, welche gilt.
- **Issue #333:** Der Kasten liest nicht. Die Dateien werden abgelegt, und
  nach „Weiter zu den Angaben" steht ein leeres Formular da.

Der Kern trennt die Dokumentarten selbst: die Stufe `stammdaten` ist in
`lib/beleg/weiche.ts` ausdrücklich „keine Eingrenzung", und die Übernahme
eines Vertrags prüft die erkannte Art, nicht die Stufe.

## Entscheidung

**Der eine Kasten bleibt, und nach „Unterlagen lesen lassen" wird gelesen.**
Entscheidung des Projektinhabers vom 2026-09-24.

- Die Station `stammdaten` wird abgeschickt, und jedes Dokument wird der
  Reihe nach gelesen. Der Knopf wartet und zählt mit.
- Jeder gelesene **Mietvertrag** kommt auf den Prüfbildschirm der Einrichtung
  (`Vertragspruefung`). Die Übernahme legt Objekt, Einheit und
  Mietverhältnis an, genau wie dort.
- **Alle anderen Dokumente** werden genannt, mit ihrer erkannten Art. Sie
  liegen unter „Dokumente"; ein Objekt entsteht aus ihnen nicht.
- Nach einer Übernahme führt ein Knopf zum angelegten Objekt, wo ergänzt
  wird, was der Vertrag nicht nennt.
- **Ohne Mietvertrag** bleibt der Weg ins Formular: ein Hinweis und
  „Angaben selbst eintragen". Wer lieber selbst einträgt, kann es auch mit
  Vertrag.

## Begründung

**Die Erkennung trennt, nicht der Vermieter.** Wer ein zweites Haus anlegt,
hat einen Stapel Unterlagen vor sich und nicht eine Reihenfolge im Kopf. Ihn
vorher sortieren zu lassen, hieße eine Arbeit zu verlangen, die der Kern schon
tut. Dieselbe Richtung hat ADR 0204 für die Abrechnungen in der Einrichtung
eingeschlagen.

**Ein Prüfbildschirm, nicht zwei.** Aus einem Vertrag wird erst nach
Ansehen und Bestätigen ein Mietverhältnis (ADR 0094, ADR 0117). Den
Bildschirm der Einrichtung wiederzuverwenden heißt, dass der Vermieter an
beiden Orten dasselbe sieht und dieselben Regeln gelten.

**Nur aus dem Vertrag entsteht ein Objekt**, weil nur er Anschrift, Einheit
und Mieter zusammen nennt. Eine Abrechnung oder ein Energieausweis ergänzt ein
Objekt, begründet aber keines.

## Verworfene Alternativen

**Stufen wie in der Einrichtung.** Zwei Schritte mit je eigener Seite für
einen Vorgang, den der Vermieter außerhalb der Einrichtung selten macht.
Vom Projektinhaber abgewählt.

**Das Formular aus den gelesenen Werten vorbelegen, ohne Prüfbildschirm.**
Hätte gelesene Werte in ein Formular geschrieben, das wie eine eigene Eingabe
aussieht, ohne das Blatt daneben. Der Prüfbildschirm zeigt beides nebeneinander
(ADR 0094), und das ist der Zweck des Schritts.

**Im Hintergrund lesen und die Seite verlassen lassen.** Das braucht einen
Auftragsstand am Server, den es nicht gibt (Issue #311).

## Folgen

2026-09-24: `components/objekt-aus-unterlagen.tsx` ist neu; die Seite
`/objekte/neu` ruft ihn nach „Unterlagen lesen lassen" auf. Der Mock liest in
der Station `stammdaten` eine Datei mit „vertrag" im Namen als Mietvertrag,
damit der Prüfbildschirm dort etwas zu zeigen hat.

## Offene Punkte

2026-09-24: **Eine gelesene Abrechnung** unter den Unterlagen wird nur
genannt. Ihr Prüfschritt (Übernahme der Umlagepraxis) ist an die Einrichtung
gebunden; ob er auch hier angeboten wird, ist nicht entschieden.

2026-09-24: **Mehrere Verträge für dasselbe Haus** gehen wie in der
Einrichtung: der zweite wählt das Haus, das der erste angelegt hat. Ob die
Seite das von selbst vorschlägt, ist nicht entschieden.
