---
id: 0241
titel: Der Verbrauchsanteil eines Objekts wird aus Messdienstabrechnung und eigener Abrechnung vorgeschlagen, und weicht der gespeicherte Wert ab, ist das ein offener Punkt am Objekt
status: entschieden
datum: 2026-10-01
bereich: fachlogik
betrifft:
  - lib/beleg/pruefung.ts
  - lib/beleg/messdienst-schema.json
  - lib/server/stammdaten.ts
  - lib/vertrag.ts
grundlage:
  - "§ 7 Abs. 1 HeizkostenV"
  - "§ 8 Abs. 1 HeizkostenV"
verwandt: [0089, 0097, 0128, 0149, 0166]
ersetzt:
geprueft: nein
---

## Kontext

Das Objekt trägt `verbrauchsanteil_heizung` und `verbrauchsanteil_warmwasser`:
wie viel der Heiz- und Warmwasserkosten nach Verbrauch verteilt wird, zulässig
0,50 bis 0,70. Nach ADR 0128 darf er fehlen, `null` heißt „noch nicht
gewählt", und die Vorbelegung mit 0,70 ist abgeschafft. Der Prüfbildschirm der
Mietverträge legt ein neues Objekt trotzdem mit 0,70 an (ADR 0166, die ADR 0128
nicht nennt). Issue #354: gelesen wird der Wert aus keinem Dokument, obwohl er
auf der Abrechnung steht. ADR 0128 hat genau das als offenen Punkt
festgehalten: den Wert aus einer früheren Abrechnung vorschlagen und einen
Hinweis geben, wenn der eingetragene ihm widerspricht.

Am 2026-10-01 am Code und an echten Unterlagen nachgesehen:

- **Gelesen wird er sehr wohl, er kommt nur nirgends an.** Der Fragebogen des
  Messdienstes liest je Kostenart den Grundanteil (`grundanteil_prozent`),
  `pruefeMessdienst` gibt ihn aber nicht weiter. Die eigene Abrechnung liest ihn
  je Position und legt ihn in die Umlagepraxis, dort wird er gegen die Spanne
  geprüft. Mit dem Objekt gleicht beides niemand ab.
- **Der Wert am Objekt geht heute in keine Rechnung ein.** Weder
  `lib/abrechnung/` noch `lib/server/abrechnung.ts` lesen ihn. Die Heizkosten
  je Wohnung kommen als Beträge vom Messdienst. Die Gefahr aus #354, eine
  falsche Aufteilung verschiebe jede Heizkostenabrechnung, besteht heute also
  nicht. Es steht aber dieselbe Angabe an zwei Orten, und keiner gleicht sie
  ab.
- **An einem echten Haus widersprechen sich beide.** Die Minol-Abrechnungen
  2024/2025 und 2025/2026 eines Mehrfamilienhauses im Bestand des
  Projektinhabers verteilen „50 % Grundkosten" und „50 % Verbrauchskosten".
  Ist das Objekt über den Prüfbildschirm der Verträge entstanden, stehen dort
  70 %. Die eigene
  Abrechnung dieses Hauses führt die Heizkosten als Direktzuordnung, ihr
  Grundanteil steht also nur beim Messdienst.

Lasse hat am 2026-10-01 entschieden: die Abrechnung schlägt vor, der Vermieter
bestätigt, und der Messdienst ist von Anfang an dabei.

## Entscheidung

**Der Server schlägt den Verbrauchsanteil eines Objekts aus den Abrechnungen
vor, die zu ihm vorliegen. Weicht der Wert am Objekt ab, ist das ein offener
Punkt am Objekt. Übernommen wird nur durch eine Handlung des Vermieters, und
die Zahl kommt dabei aus dem Dokument, nicht aus dem Browser.**

Im Einzelnen:

1. **Zwei Quellen.** Die Messdienstabrechnung, über ihren Verteilerschlüssel
   für Heizung und Warmwasser, und die übernommenen eigenen Abrechnungen, über
   ihre Positionen zu Heizung, Warmwasser und verbundener Anlage. Der
   Verbrauchsanteil ist jeweils 100 % weniger dem gelesenen Grundanteil.
2. **Es gilt die jüngste Quelle**, gemessen am Ende des Abrechnungszeitraums.
   Bei gleichem Zeitraum geht der Messdienst vor: er rechnet die Aufteilung,
   die eigene Abrechnung schreibt sie ab.
3. **Der Vorschlag nennt seine Herkunft**: das Dokument, den Zeitraum und den
   Wortlaut vom Blatt. Die übrigen Quellen stehen daneben, und widersprechen
   sie einander, sagt der Vorschlag das.
4. **Weicht der Wert am Objekt vom Vorschlag ab, ist das ein offener Punkt am
   Objekt**, mit beiden Zahlen im Satz. Er endet, sobald beide
   übereinstimmen. Es gibt kein Wegklicken: der Widerspruch ist echt, und eine
   der beiden Angaben ist falsch. Ist am Objekt noch nichts gewählt
   (ADR 0128), ist der Vorschlag ebenfalls ein offener Punkt, dann mit der
   einen Zahl.
5. **Übernehmen ist eine Handlung des Vermieters.** Sie nennt das Dokument, und
   der Server setzt den Wert, den er selbst daraus gelesen hat. Ändern geht
   weiter im Objektformular. Still geändert wird nichts.
6. **Ein Wert außerhalb von 50 bis 70 % wird nicht vorgeschlagen.** Er ist
   entweder verlesen oder kommt aus einer Abrechnung, die die Spanne nicht
   einhält. Beides ist eine Frage an den Vermieter und kein Vorschlag. Der
   offene Punkt nennt ihn trotzdem.

## Begründung

**Der Messdienst ist die bessere Quelle.** Er rechnet die Aufteilung
tatsächlich, die eigene Abrechnung übernimmt sie nur. Und an dem einen
gemessenen Haus steht sie nur beim Messdienst.

**Ein offener Punkt statt eines Hinweises, den man wegklickt.** Der Wert am
Objekt rechnet heute nichts, aber er ist eine Behauptung über das Haus, die der
Vermieter sieht und auf die sich spätere Bereiche stützen werden. Eine
Behauptung, der das eigene Dokument widerspricht, soll nicht unbemerkt stehen
bleiben.

**Die Zahl kommt vom Server.** Die Oberfläche rechnet nie (AGENTS.md). Schickte
sie beim Übernehmen die Zahl mit, könnte der Server sie nicht vom Gelesenen
unterscheiden.

**Bestätigen statt still übernehmen**, aus demselben Grund wie bei Heizungsart
und Verteilerschlüssel (ADR 0089, ADR 0149): ein gelesener Wert ist ein
Vorschlag, bis ein Mensch ihn gesehen hat.

## Verworfene Alternativen

**Den gelesenen Wert still ans Objekt schreiben.** Schnell, aber eine gelesene
Zahl würde ohne Blick eines Menschen zum Stammdatum. Widerspricht ADR 0089.

**Nur die eigene Abrechnung als Quelle.** Einfacher, weil ihr Grundanteil schon
gespeichert ist. Am gemessenen Haus fände sie nichts, weil die Heizkosten dort
direkt zugeordnet sind.

**Einen Hinweis, den der Vermieter wegklicken kann.** Bequemer bei einer
bewussten Abweichung. Eine bewusste Abweichung zwischen der eigenen
Messdienstabrechnung und dem eigenen Objekt gibt es aber nicht: eine der beiden
Angaben ist falsch.

**Die Vorgabe 70 % streichen.** Berührt ADR 0166 und eine andere Frage, nämlich
was ein Objekt ohne jede Abrechnung trägt. Nicht hier.

## Folgen

- `pruefeMessdienst` gibt den gelesenen Grundanteil je Kostenart als
  Verbrauchsanteil weiter, wie die Heizungsart (ADR 0149).
- Ein Weg am Server liefert je Objekt den Vorschlag mit seinen Quellen, und ein
  zweiter übernimmt ihn auf Handlung des Vermieters.
- Die offenen Punkte am Objekt kennen den Widerspruch beim Verbrauchsanteil.
- Der offene Punkt aus ADR 0128 zum Vorschlag vom Blatt wird mit dem Bau
  abgehakt.
- Anzeige und Knopf gehören der Oberfläche und folgen in einem Auftrag an sie.
- 2026-10-02: **Die Aufteilung kommt mit dem Beleg** (Issue #586, Lasse:
  „ja, aufnehmen“). `Beleg.aufteilung_grund_verbrauch` nennt je Art Grund-
  und Verbrauchsanteil, wie sie auf der Messdienstabrechnung stehen, aus der
  abgelegten Lesung gebildet, auch aus einer älteren ohne
  `verbrauchsanteile`. Nur Angabe: nachgerechnet wird nichts, und am Objekt
  ändert sich dadurch nichts. Ohne Migration.

## Offene Punkte

- Wozu der Wert am Objekt dient, solange keine Rechnung ihn liest. Gebraucht
  wird er erst für eine Heizkostenverteilung ohne Messdienst, und die gibt es
  heute nicht.
- ADR 0128 hat die Vorbelegung mit 70 % abgeschafft, der Prüfbildschirm der
  Verträge setzt sie seit ADR 0166 wieder. Die beiden widersprechen sich, und
  keine nennt die andere. Am gemessenen Haus war die 70 falsch. Das ist hier
  nicht entschieden.
