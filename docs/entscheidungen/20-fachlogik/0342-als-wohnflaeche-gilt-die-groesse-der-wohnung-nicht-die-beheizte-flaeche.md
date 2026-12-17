---
id: 0342
titel: Nennt ein Mietvertrag mehrere Flächen, ist die Wohnfläche die als Wohnfläche oder als Größe der Wohnung bezeichnete, nie die beheizte; passt keine Bezeichnung, ist sie nicht klar gelesen, und eine abweichende Fläche in einer eigenen Abrechnung wird gemeldet
status: entschieden
datum: 2026-10-10
bereich: fachlogik
betrifft:
  - lib/beleg/mietvertrag-schema.json
  - lib/beleg/pruefung.ts
  - lib/server/vertragsvorschlag.ts
  - lib/server/eigene-abrechnung.ts
grundlage:
  - "§ 556a Abs. 1 BGB"
  - "BGH, Urteil vom 30.05.2018, VIII ZR 220/17"
verwandt: [0083, 0090, 0103, 0183, 0281]
ersetzt:
geprueft: nein
---

## Kontext

In sechzehn der 21 Verträge aus Nicos Lauf vom 2026-10-08 (Issue #938) stehen
zwei Flächen untereinander: „Die Größe der Wohnung beträgt ca. 52,34 m²“ und
„Die beheizte Fläche beträgt 50,15 m²“. Der Vordruck sagt selbst, dass die
erste Angabe „wegen möglicher Messfehler nicht zur Festlegung des
Mietgegenstandes“ dient. Gelesen wurde vierzehnmal die Größe und zweimal die
beheizte Fläche, bei derselben Vorlage. Zwei Wohnungen mit denselben Zahlen
bekamen verschiedene Flächen. Beide Lesarten galten als klar gelesen
(Sicherheit 1,000), und beide Verträge gingen ohne Blick durch. Der Unterschied
beträgt je Wohnung 0,88 bis 13,6 m². Er verschiebt die Anteile nach Wohnfläche
zwischen den Mietern, ohne dass es jemand sieht.

Der Fragebogen sagt: „nimm die, die als Wohnflaeche bezeichnet ist“. In dieser
Vorlage heißt keine der beiden Zeilen so. Die Verankerung (ADR 0083) prüft, ob
die Zahl auf dem Blatt steht, nicht welche Fläche sie ist.

Lasse hat am 2026-10-10 entschieden:
- Es gilt die Größe der Wohnung.
- Sie wird mit der Fläche in der Betriebskostenabrechnung abgeglichen.
- Einen Hinweis gibt es nur, wenn keine Bezeichnung passt, die die Regel
  kennt.

## Entscheidung

1. **Welche Fläche.** Nennt ein Mietvertrag mehrere Flächen, ist die
   Wohnfläche die als „Wohnfläche“ bezeichnete. Gibt es die nicht, ist es die
   als Größe oder Fläche **der Wohnung** bezeichnete („Die Größe der Wohnung
   beträgt ca. …“). Eine beheizte Fläche, eine Nutzfläche, eine Fläche von
   Keller, Garage, Balkon oder Grundstück ist nie die Wohnfläche. Sie steht in
   der Anmerkung.

2. **Nicht klar ohne passende Bezeichnung.** Stehen zwei oder mehr
   verschiedene Flächen auf dem Blatt und passt keine Bezeichnung aus Punkt 1,
   ist die Wohnfläche nicht klar gelesen, auch wenn ihre Zahl verankert ist.
   Ein leichter Hinweis nennt die Flächen. Ist die Regel eindeutig, gibt es
   keinen Hinweis: dieselbe Vorlage wird dann immer gleich gelesen, und ein
   Hinweis bei jedem dieser Verträge wäre eine Prüfung ohne Anlass (ADR 0306).

3. **Abgleich mit einer eigenen Abrechnung.** Nennt eine eigene Abrechnung im
   Kopf die Fläche dieser Wohnung, und hat ihr Mieter die Wohnung den ganzen
   Abrechnungszeitraum genutzt, wird diese Fläche mit der Wohnfläche der
   Einheit verglichen. Weichen sie ab, sagt ein leichter Hinweis beide Werte
   mit ihrer Herkunft. Überschrieben wird nichts. Bei unterjähriger Nutzung
   wird nicht verglichen, weil die Fläche dort anteilig stehen kann
   (ADR 0103).

## Begründung

**Die Größe der Wohnung, weil sie die Fläche ist, die der Vertrag der Wohnung
gibt.** Die beheizte Fläche ist eine Angabe für die Heizkosten, und deren
Grundanteil darf nach ihr verteilt werden (`docs/fachwissen/heizkosten.md`,
hier nicht geprüft). Vierzehn von sechzehn Lesungen haben schon so gewählt.
Wichtiger als die Wahl ist, dass sie immer gleich ausfällt.

**Der Abgleich, weil die Vertragsfläche nicht die maßgebliche sein muss.**
Nach `docs/fachwissen/verteilerschluessel.md` ist für die Umlage seit dem
Urteil vom 30.05.2018 (VIII ZR 220/17) die tatsächliche Fläche maßgeblich,
nicht die vereinbarte. Das ist dort belegt, aber nicht anwaltlich geprüft. Der
Vertrag nennt nur die vereinbarte Fläche, und dieser Vordruck schließt sie
sogar ausdrücklich aus. Die Fläche in einer Abrechnung ist die, nach der
bisher verteilt wurde. Weichen beide ab, muss der Vermieter das wissen. Die
Software kann es nicht entscheiden.

**Nur bei ganzjähriger Nutzung**, weil die Abrechnung bei einem Wechsel im
Jahr die Fläche anteilig ausweisen kann. Ein Vergleich dort meldete eine
Abweichung, die keine ist.

## Verworfene Alternativen

**Die beheizte Fläche.** Kleiner und für die Heizkosten gebraucht. Verworfen,
siehe Begründung. Für die Heizkosten wäre sie eine eigene Angabe.

**Beide Flächen an der Einheit führen.** Erst, wenn eine Verteilung die
beheizte Fläche braucht. Heute hätte sie keinen Leser.

**Den Vermieter bei jedem solchen Vertrag wählen lassen.** Das war der
Vorschlag im Wunsch. Eine Frage bei sechzehn Verträgen derselben Vorlage, auf
die die Antwort immer dieselbe ist, wird mechanisch beantwortet.

**Die Fläche aus der Abrechnung übernehmen**, wenn sie abweicht. Sie kann
falsch gelesen, anteilig oder veraltet sein. Ein Hinweis lässt die
Entscheidung beim Vermieter.

## Folgen

- Fragebogen: die Regel aus Punkt 1 in der Beschreibung von `wohnflaeche_m2`,
  mit beiden Bezeichnungen.
- Eine Probe ohne Modell prüft, ob die Fundstelle der Wohnfläche eine
  beheizte Fläche ist und ob eine Größe der Wohnung auf dem Blatt steht. Dann
  gilt die Größe. Das fängt das Modell, wenn es trotz der Regel anders wählt.
- Der Abgleich aus Punkt 3 gehört an die Übernahme der eigenen Abrechnung.
  Die Datei bearbeitet zur Zeit eine andere Sitzung, mit der abgestimmt wird,
  wer den Abgleich einbaut.
- Die beiden falsch gelesenen Flächen im Bestand werden nicht berichtigt (der
  Bestand wird geleert).
- 2026-10-16: Nennt ein Vertrag nur **eine** Fläche und heißt sie beheizt,
  ist sie die Wohnfläche (Lasse, Nachprüfung #938, #1150). Punkt 1 gilt für
  mehrere Flächen; bei einer gibt es keine andere, die gelten könnte. Ein
  Keller, eine Nutzfläche und die übrigen aus Punkt 1 bleiben ausgeschlossen,
  auch wenn sie beheizt sind. Nennt eine Zeile die Größe und die beheizte
  Fläche mit zwei Zahlen, bleibt es wie bisher: keine Regel, die Lesung gilt.
  `wohnflaecheNachRegel` in `lib/wohnflaeche.ts`.

- 2026-10-16: Wo der Hinweis aus Punkt 3 steht und wie er erledigt wird,
  legt ADR 0385 fest: beim Erstellen der Abrechnung, mit den Antworten
  „übernehmen“ oder „behalten“, gemerkt bis sich eine der beiden Zahlen
  ändert. Der offene Punkt auf der Objektseite entfällt.

## Offene Punkte

- 2026-10-10: Welche Fläche für die Umlage nach Wohnfläche maßgeblich ist
  (vereinbart, tatsächlich, beheizt), ist eine Rechtsfrage, nicht anwaltlich
  geprüft.
- 2026-10-10: Gemessen ist die Regel an einer einzigen Vorlage (sechzehn
  Verträge). Andere Vordrucke mit mehreren Flächen sind nicht ausgewertet.
