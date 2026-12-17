---
id: 0348
titel: Das Abrechnungsprinzip hat keine Vorwahl und wird beim Anlegen gewählt
status: entschieden
datum: 2026-10-13
bereich: oberflaeche
betrifft:
  - components/objektformular.tsx
  - components/aenderungskarte.tsx
  - app/(anwendung)/objekte/[id]/page.tsx
  - app/einrichtung/objekt/page.tsx
  - app/einrichtung/upload/objekte/page.tsx
  - docs/oberflaeche/onboarding-texte.md
  - docs/oberflaeche/designsystem.md
grundlage: []
verwandt: [0128, 0149, 0166, 0184, 0253, 0290, 0337]
ersetzt:
geprueft: entfaellt
---

## Kontext

Am Haus fragt die Oberfläche „Was zählt für das Abrechnungsjahr?“ mit zwei
Antworten: „Wann bezahlt wurde“ (Abflussprinzip) und „Wann die Leistung
erbracht wurde“ (Leistungsprinzip). Bis zum 2026-10-13 war bei einem neuen Haus
die erste Antwort vorgewählt, und ihr Untertitel lautete „Abflussprinzip, der
häufigste Fall“. Der Satz steht seit dem 2026-09-05 im Code, ohne Entscheidung
und ohne Beleg; die eigene Recherche nennt die Häufigkeit ausdrücklich
unbelegt (Issue #1044).

Im Testlauf vom 2026-10-12 wusste Lasse nicht, nach welchem Prinzip sein Haus
abgerechnet wird, und die alten Abrechnungen nennen es nicht (#1044, Notizen
12 und 27). Die Vorwahl hatte ihm die Frage abgenommen, und der Untertitel las
sich wie eine Empfehlung.

Dieselbe Abwägung ist schon dreimal getroffen worden, bei anderen Feldern: der
Verbrauchsanteil (ADR 0128), die Heizungsart (ADR 0149) und die
Eigentümergemeinschaft (ADR 0337). Jedes Mal: eine Vorbelegung sieht aus wie
eine getroffene Entscheidung.

## Entscheidung

1. **Keine Vorwahl.** Ein neues Haus beginnt im Objektformular ohne gewähltes
   Prinzip. Lasse am 2026-10-13 (Frage 32 der Auswertung): „Ja zu Teil 2“.
2. **Gewählt wird beim Anlegen.** Ohne Wahl lässt sich das Haus nicht
   speichern, mit dem Satz „Wählen Sie, was für das Abrechnungsjahr zählt.“ an
   der Auswahl. Das gilt in der Einrichtung und auf der Objektseite. Nico am
   2026-10-13.
3. **Keine Untertitel, keine Wertung.** Die beiden Antworten stehen ohne
   Untertitel. Was sie bedeuten, steht hinter dem Info-Knopf der Auswahl,
   neutral. Nico am 2026-10-13.

Die Pflicht ist eine der Oberfläche. Die Pflichtfelder des Servers bleiben die
Anschrift (ADR 0123); die Datenbank hat für das Prinzip weiter den Vorgabewert
`abfluss`.

## Begründung

Welches Prinzip gilt, bestimmt, in welches Jahr eine Rechnung fällt. Eine
Vorwahl ist hier keine Bequemlichkeit, sondern eine Aussage über die
Abrechnung, die niemand getroffen hat. Wer es nicht weiß, soll das merken und
nachfragen, statt eine Vorgabe der Software zu übernehmen.

Beim Anlegen und nicht erst bei der Abrechnung: „noch offen“ wie bei der
Eigentümergemeinschaft bräuchte am Server einen leeren Wert, und heute lesen
fünf Stellen das Prinzip und behandeln einen fehlenden Wert verschieden (drei
als Leistung, zwei als Abfluss; #1044). Die Pflicht beim Anlegen kommt ohne
Änderung am Server aus.

## Verworfene Alternativen

- **„Noch offen“ bis zur Abrechnung.** Braucht eine Migration und eine
  gemeinsame Regel für „leer“ am Server. Nicht ausgeschlossen, aber eine
  eigene Entscheidung.
- **Neutrale Untertitel** („Die ganze Rechnung zählt in dem Jahr, in dem sie
  bezahlt wurde“). Verworfen von Nico: die Erklärung gehört hinter den
  Info-Knopf, die Antworten bleiben kurz.
- **Nur den Satz streichen und die Vorwahl lassen.** Dann bliebe die Aussage,
  nur ohne Begründung.

## Folgen

- 2026-10-13: Gebaut mit der Einreichung zu #1044 (`fehlendeEinrichtungspflicht`
  und `einrichtungspflichtFehler` in `components/objektformular.tsx`,
  `PRINZIP_INFO`).
- Ein Haus, das aus einem Mietvertrag entsteht, bekommt weiter `abfluss`
  (`components/pruefbildschirm.tsx`, `uebernahmeeingabe`); die Prüfseite fragt
  das Prinzip nicht. Wer das ändern will, braucht „noch offen“ am Server.
- Der Halbsatz „Der häufigste Fall.“ am Schlüssel Wohnfläche in
  `lib/katalog.ts` liegt bei Lasse.

## Offene Punkte

- Ob das Prinzip beim Haus aus einem Vertrag „noch offen“ entstehen und die
  Abrechnung danach fragen soll, mit einer Regel für „leer“ an allen Stellen,
  die es lesen (#1044).
- Dieselbe Frage beim Abrechnungsjahr, das mit dem Kalenderjahr vorbelegt ist
  (ADR 0166). Lasse hat sie nicht gestellt.
