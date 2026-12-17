---
id: 0188
titel: Der Abschluss verlangt nur noch drei Angaben
status: entschieden
datum: 2026-09-23
bereich: oberflaeche
betrifft:
  - app/einrichtung/abschluss/vollstaendigkeit.ts
  - app/einrichtung/abschluss/__tests__/vollstaendigkeit.test.ts
  - components/mietverhaeltnisse-erfassung.tsx
verwandt: [0090, 0169, 0183, 0184]
ersetzt:
geprueft: nein
---

## Kontext

ADR 0169 hat den Abschluss der Einrichtung zu einem Erfolgszustand gemacht,
der nur erscheint, wenn er einer ist. Ihr erster Absatz nennt die Bedingung:

> „`vollstaendigkeit.ts` prüft **sechs** Angaben, ohne die keine Abrechnung
> entstehen kann: je Objekt die vollständige Anschrift und die Heizungsart, je
> Einheit die Wohnfläche, je Mietverhältnis Vor- und Nachname des
> Hauptmieters, den Mietbeginn und die Personenzahl."

Drei davon sind seither aus der Einrichtung herausgenommen worden, jede mit
einem eigenen, besseren Grund:

- Die **Wohnfläche** steht im verbreiteten Mietvertrags-Vordruck gar nicht; sie
  aufzuhalten hieße, eine Angabe zu erzwingen, die erst Monate später gebraucht
  wird (ADR 0183, Issue #337).
- Die **Heizungsart** kommt von der Heizkostenabrechnung, die der Vermieter
  ohnehin hochlädt, und hat seit ADR 0179 einen eigenen Prüfbildschirm
  (ADR 0184, Issue #353).
- Die **Personenzahl bei Einzug** sagt nichts darüber, wer heute dort wohnt —
  wer 2013 zu zweit eingezogen ist, kann heute allein dort leben. Sie ist eine
  Zeitreihe; gebraucht wird die Stufe, die im Abrechnungszeitraum gilt
  (Durchsicht von #362).

**`vollstaendigkeit.ts` ist die letzte Stelle geblieben, die alle sechs
verlangte.** Der Vermieter kam damit durch die Einrichtung — und stand am Ende
trotzdem vor der Lückenliste statt vor dem Haus. Dieselbe Sackgasse wie am
Vormittag desselben Tages, nur eine Ebene höher.

Festgestellt beim Nachsehen auf die Frage des Projektinhabers „hier passt jetzt
alles oder?".

## Entscheidung

**Der Abschluss verlangt drei Angaben statt sechs:** die vollständige Anschrift
des Objekts, den Namen des Hauptmieters und den Mietbeginn.

**Der erste Absatz der Entscheidung in ADR 0169 gilt damit nicht mehr.** Alles
Übrige an ihr steht unverändert: der Erfolgszustand selbst, das Haus, die
zugeklappten Details, der Knopf „Zum Start" und die Fristrechnung.

**Der Hinweis im Schritt „Mieter" bleibt, wird aber ehrlicher.** Statt „ohne
sie entsteht keine Abrechnung" heißt er „Sie wird gebraucht, sobald nach Köpfen
verteilt wird — spätestens bei der ersten Abrechnung." Er hält niemanden auf;
er spart dem Vermieter einen zweiten Weg, wenn er die Zahl gerade zur Hand hat.

## Begründung

**Die drei sind die, ohne die es die Abrechnung nicht gibt** — gleich, nach
welchem Schlüssel verteilt wird. Die Anschrift steht in ihrem Kopf, der Name
ist der Empfänger, der Mietbeginn der Zeitanteil. Wohnfläche und Personenzahl
sind Schlüssel: sie werden gebraucht, wenn nach ihnen verteilt wird, und sonst
nicht. Die Heizungsart entscheidet, ob es überhaupt Heizkosten gibt — auch das
eine Frage des Rechnens, nicht des Einrichtens.

**Das ist die Linie von ADR 0090:** die Pflicht wandert dorthin, wo sie wirkt.
Der Abschluss war die Stelle, die sie zurückgeholt hat.

**Ein Versprechen, das die Schritte davor nicht einlösen können, ist keins.**
Wenn die Einrichtung eine Angabe nicht mehr verlangt, darf der letzte Schritt
sie nicht zur Bedingung machen — sonst steht der Vermieter vor einer Liste, die
er auf dem Weg dorthin gar nicht hätte füllen können.

## Verworfene Alternativen

**ADR 0169 auf `ersetzt` setzen.** Sie trägt fünf Festlegungen, von denen vier
weiter gelten. Sie als Ganzes abzulösen hieße, das Haus, den Knopf und die
Fristrechnung als überholt zu kennzeichnen, obwohl sie es nicht sind. Der
erste Absatz ihrer Entscheidung wird deshalb hier fortgeschrieben, und in
ihren Folgen steht eine datierte Zeile, die darauf zeigt.

**Auch die Anschrift freigeben.** Sie steht im Kopf jeder Abrechnung, und ohne
sie ist das Dokument fehlerhaft, nicht nur unvollständig.

**Die Lückenliste ganz abschaffen.** Dann verspräche „Alles eingerichtet."
wieder etwas, das niemand geprüft hat — genau der Zustand vor ADR 0169.

## Folgen

- `vollstaendigkeit.ts` kennt `heizungsart`, `wohnflaeche_m2` und
  `personenzahlen` nicht mehr. Damit fallen auch die Sprungverweise zu diesen
  Feldern weg; die übrigen drei bleiben.
- Der Test zählt jetzt 13 Fälle. Drei davon sind von Beanstandungen zu
  **Zusicherungen** geworden: dass die drei Angaben **nicht** mehr beanstandet
  werden. Fiele eine zurück in die Liste, wäre der Test rot.
- `offenePunkteObjekt` und seine Geschwister in `lib/modell.ts` melden die drei
  weiterhin. Das ist richtig so: sie sind die vollständige Buchführung und
  halten niemanden auf (ADR 0149).
- 2026-10-10: Der Mieterschritt der Einrichtung ist nicht mehr an diese Liste
  gebunden (ADR 0328, Punkt 8). Er erscheint nicht mehr wegen einer fehlenden
  Vorauszahlung, sondern nur, wenn eine Karte wirklich offen stünde. Die
  Sackgasse, gegen die diese Entscheidung stand, gibt es dort nicht mehr: der
  Abschluss schliesst auch mit offenen Punkten ab (ADR 0273) und nennt sie
  nicht mehr (#916). Die Vorauszahlung ist in beiden ein Hinweis, keine Sperre.

## Offene Punkte

- **2026-09-23:** Damit ist keine der drei Angaben irgendwo in der Einrichtung
  mehr Pflicht. Ob der Abrechnungslauf sie verlangt, wenn sein Schlüssel sie
  braucht, steht in `lib/` und ist nicht geprüft worden.
