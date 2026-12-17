---
id: 0170
titel: Die Einrichtung endet vollständig — Wohnfläche und Personenzahl werden in ihrem Schritt verlangt
status: ersetzt
datum: 2026-09-22
bereich: oberflaeche
betrifft:
  - components/objektformular.tsx
  - components/mietverhaeltnisse-erfassung.tsx
  - components/pruefbildschirm.tsx
verwandt: [0090, 0128, 0149, 0169]
ersetzt:
geprueft: nein
---

## Kontext

Seit ADR 0169 zeigt der Abschluss der Einrichtung einen Erfolgszustand nur,
wenn sechs Angaben dastehen. Beim ersten Durchgang mit echten Daten fehlten
zwei: die Wohnfläche einer Einheit und die Personenzahl eines
Mietverhältnisses.

Die Frage des Projektinhabers dazu war die richtige: „aber es sollte ja
eigentlich gar nicht möglich sein, dass wir nicht alle Daten haben bei
Abschluss."

Nachgesehen, warum es möglich war:

- **Die Wohnfläche** ist an der Einheit kein Pflichtfeld
  (`fehlendeEinheitspflicht` kannte nur die Bezeichnung). Das geht auf ADR 0090
  zurück, und der Grund dort ist gut: ein Mietvertrag nennt die Fläche oft
  nicht, und ein Pflichtfeld mitten im Ablauf hätte den Vermieter zum
  Nachschlagen gezwungen.
- **Die Personenzahl** stand in der Prüfung des Schritts „Mieter" überhaupt
  nicht. Das war keine Entscheidung, sondern eine Lücke.
- **Und beide Formulare waren gar nicht im Spiel.** Die Daten kamen aus der
  Vertragsübernahme, die Objekt, Einheit und Mietverhältnis direkt aus dem
  Dokument anlegt. Nennt der Vertrag die Fläche nicht, entsteht die Einheit
  ohne sie — an beiden Masken vorbei.

## Entscheidung

**Beide Angaben werden in dem Schritt verlangt, in dem sie entstehen.**

- **Wohnfläche:** Pflichtfeld an der Einheit im Objektformular, und Bedingung
  für „Übernehmen und anlegen" auf dem Prüfbildschirm, wenn dort eine neue
  Einheit entsteht.
- **Personenzahl:** mindestens eine Stufe mit einem Wert im Schritt „Mieter",
  und Bedingung für die Übernahme eines Vertrags.

**Das Datenmodell und der Rechenkern bleiben unberührt.** ADR 0090 gilt
weiter: an der Wohnung darf die Fläche fehlen, und verlangt wird sie dort, wo
nach ihr verteilt wird. Verschärft ist allein der **geführte Ablauf**.

**Die Liste am Abschluss bleibt.** Sie ist jetzt ein Netz und kein Tor.

## Begründung

**Der Abschluss verspricht etwas.** Er sagt „Alles eingerichtet." und hakt fünf
Schritte grün ab. Dieses Versprechen über einer Einheit ohne Fläche wäre
unwahr, und die Liste davor ist der Beleg, dass es vorher schiefgegangen ist.

**Das ist kein Widerspruch zu ADR 0090, sondern eine andere Ebene.** Jene
Entscheidung handelt vom Datenmodell und vom Rechnen: eine Wohnung im Bestand
darf ohne Fläche existieren, etwa weil sie über die Stammdaten angelegt wurde.
Diese hier handelt vom **geführten Ablauf**, der mit einer Zusage endet. Wer
später über die Stammdaten eine Einheit ohne Fläche anlegt, wird davon nicht
gehindert.

**Weit vorne fragen ist billiger als weit hinten.** Die Fläche an der Einheit
einzutragen, während man sie ohnehin beschreibt, kostet eine Zeile. Vier
Schritte später dorthin zurückzuspringen kostet den Weg und den Faden.

**Auf dem Prüfbildschirm, weil dort der Umweg liegt.** Beide Formulare zu
verschärfen und die Vertragsübernahme auszulassen hieße, das Loch offen zu
lassen, durch das die Daten tatsächlich gekommen sind.

## Verworfene Alternativen

**ADR 0090 ablösen.** Sie liegt in `docs/entscheidungen/20-fachlogik/` und
gehört nach `.github/CODEOWNERS` einem anderen Eigentümer; ihren Status zu
ändern wäre ein Eingriff in fremdes Gebiet. Und sie hat in ihrer Sache recht:
das Modell soll die Fläche nicht erzwingen.

**Nur den Abschluss streng machen und die Schritte lassen.** Das war der
Zustand von ADR 0169, und er hat sich am ersten echten Durchgang als zu spät
erwiesen.

**Die Angaben beim Übernehmen stillschweigend vorbelegen.** Eine geratene
Fläche sieht aus wie eine gelesene. Derselbe Fehler wie die vorbelegte
Gasheizung vor ADR 0149.

## Folgen

- `Einheitspflichtfeld` trägt jetzt zwei Werte. Wer eine dritte Pflicht
  aufnimmt, ergänzt Typ, Fehlertext und `fehlendeEinheitspflicht` zusammen —
  der Typ erzwingt es.
- Ein Vertrag, der Fläche oder Personenzahl nicht nennt, lässt sich nicht mehr
  übernehmen, ohne dass der Vermieter sie einträgt. Das ist die gewollte
  Verschärfung und zugleich die einzige Stelle, an der sie ihn aufhält.
- Die Vollständigkeitsprüfung am Abschluss (`vollstaendigkeit.ts`) bleibt
  unverändert. Sie sollte ab jetzt selten etwas finden.
- **2026-09-23:** Ersetzt durch ADR 0183. Wohnfläche und Personenzahl sind
  beim Anlegen keine Pflicht mehr (Issue #337, Durchsicht von #362); verlangt
  werden sie dort, wo nach ihnen verteilt wird. Die Liste am Abschluss nennt
  beide weiter.

## Offene Punkte

- **2026-09-22:** Ein Bestand, der vor dieser Entscheidung entstanden ist,
  kann weiterhin Einheiten ohne Fläche enthalten. Die Liste am Abschluss zeigt
  sie; die Stammdaten verlangen sie nicht nach.
- **2026-09-22:** Die Heizungsart bleibt ausdrücklich **keine** Pflicht — ADR
  0149 hat sie bewusst freigegeben, und sie steht in keinem Mietvertrag. Der
  Abschluss beanstandet sie trotzdem. Ob das dieselbe Verschärfung verdient,
  ist nicht entschieden.
- **2026-09-23:** Die Frage nach der Heizungsart hat ADR 0174 zuerst mit einer
  Pflicht beantwortet, ADR 0184 hat sie wieder aufgehoben: sie kommt von der
  Heizkostenabrechnung.
