---
id: 0343
titel: In einem Vertrag in Mark bekommen Kaltmiete, Vorauszahlungen und die Beträge der Sachen die Umrechnung als Vorschlag am leeren Feld, wo das Markzeichen an der Zahl steht; ohne Eingabe bleibt das Feld leer
status: entschieden
datum: 2026-10-10
bereich: fachlogik
betrifft:
  - lib/beleg/pruefung.ts
  - lib/beleg/vertragsangaben.ts
  - lib/server/vertragsvorschlag.ts
  - lib/lesezustand.ts
  - lib/abrechnung/geld.ts
grundlage:
  - "Verordnung (EG) Nr. 2866/98, Artikel 1"
  - "Verordnung (EG) Nr. 1103/97, Artikel 4 und 5"
verwandt: [0004, 0084, 0219, 0281, 0318]
ersetzt:
geprueft: nein
---

## Kontext

ADR 0219, Punkt 7 (fortgeführt in ADR 0281) legt fest: steht ein Vertrag in
Mark, werden Kaltmiete, Vorauszahlungen, sonstige Miete und Gesamtmiete
„nicht in Cent umgerechnet und nicht übernommen“, und ein Hinweis bittet, sie
selbst einzutragen. Nur die Kaution bekommt die Umrechnung als Vorschlag am
leeren Feld (ADR 0084, Issue #315).

Im Lauf vom 2026-10-08 (Issue #907) standen drei Verträge in Mark. Lasse hat
die Mark-Zahlen unverändert ins Euro-Feld getippt, weil er sie nicht im Kopf
umrechnen konnte und ihm kein Vorschlag gemacht wurde. Danach standen
550 € statt 281,21 € und 1.050 € statt 536,86 € als Miete „aus dem Vertrag“
im Konto. Die Mietgeschichte sah danach aus, als sei die Miete später
gesenkt worden. Nichts hatte ihn gewarnt, dass das Feld Euro erwartet.

Lasse hat am 2026-10-09 entschieden: „Nie still als Euro übernehmen es sei
denn der user tippt die zahl ein. Gerne den umrechnen knopf anbieten.“ Leer
lassen ist erlaubt, der Hinweis „Vertrag in DM“ steht am Feld, und die
heutige Miete kommt aus den Erhöhungsschreiben.

## Entscheidung

1. **Die Umrechnung als Vorschlag.** Steht ein Vertrag in Mark, bekommen
   Kaltmiete, Vorauszahlung Betriebskosten, Vorauszahlung Heizkosten und die
   Beträge der angelegten Sachen (ADR 0339) jeweils die Umrechnung als
   Vorschlag am leeren Feld. Das ist derselbe Weg wie bei der Kaution: der
   gelesene Betrag in Pfennig und daneben der Eurobetrag. Das Feld selbst
   bleibt leer.

2. **Nur wo das Markzeichen an der Zahl steht.** Den Vorschlag gibt es nur für
   einen Betrag, an dem selbst oder in dessen Ausschnitt ein Markzeichen
   steht, in der Form aus ADR 0219, Punkt 7 („an einer Zahl“). Steht der
   Vertrag nur nach der Angabe des Fragebogens in Mark, ohne Zeichen an den
   Beträgen, gibt es keinen Vorschlag.

3. **Übernommen wird nur, was der Vermieter wählt.** Ohne Eingabe kommt aus
   einem Vertrag in Mark kein Betrag ins Konto. Eine fehlende Kaltmiete fehlt
   und ist nicht 0 (ADR 0318, Punkt 6). Übernommen wird der umgerechnete
   Betrag, wenn der Vermieter den Vorschlag übernimmt. Tippt er selbst eine
   Zahl, wird diese Zahl übernommen.

4. **Gerechnet wird mit dem amtlichen Kurs**, durch `dmZuEuroCent` in
   `lib/abrechnung/geld.ts`, nie durch ein Modell (Regel 1 und 3).

5. **Die umgerechnete Miete ist die bei Beginn.** Sie gilt ab dem Mietbeginn.
   Die heutige Miete ergibt sich aus den Erhöhungsschreiben. Das bleibt so,
   wie es ist.

## Begründung

**Ein Vorschlag ist keine stille Behauptung.** Das ist der Gedanke aus
ADR 0084, der bei der Kaution schon gilt. Der Vermieter sieht beide Zahlen und
übernimmt ausdrücklich. Ohne Vorschlag tippt er im Zweifel die Mark-Zahl, und
das ist genau der Fall, den ADR 0219 verhindern wollte. Ein leeres Feld mit
der Bitte, selbst einzutragen, hat ihn nicht verhindert.

**Nur am Zeichen, weil die Umrechnung sonst eine Vermutung umrechnet.** Steht
an den Beträgen keine Währung, kann die Angabe „Mark“ des Fragebogens falsch
sein. Ein Vorschlag würde dann einen Euro-Betrag halbieren.

**Leer bleibt erlaubt**, weil Lasse befürchtet, dass ein verlangter Betrag den
Vermieter aufhält. Seit ADR 0318 hält die Kaltmiete nirgends an.

## Verworfene Alternativen

**Bei Mark gar nichts vorschlagen**, wie bisher. Siehe Kontext.

**Den umgerechneten Betrag vorbelegen.** Das ist schneller, aber dann steht
eine Zahl im Feld, die nicht auf dem Blatt steht, und ein Haken davor sagt
„gelesen“. Bei der Kaution aus demselben Grund verworfen.

**Nach der heutigen Miete fragen**, statt umzurechnen. Das war Lasses
Überlegung am 2026-10-09: seit der Euro-Einführung kann kein Mieter ohne
Erhöhung ausgekommen sein. Die Frage gehört an die Erhöhungsschreiben (#905).
Die Miete bei Beginn bleibt die richtige Angabe für den Vertrag.

## Folgen

- Der Vorschlag trägt `rechnerisch` und `aus_dm_pfennig` an den Feldern aus
  Punkt 1, wie heute an der Kaution. Die Oberfläche zeigt den Knopf
  „umrechnen“ dort wie bei der Kaution. Das ist Nicos Hälfte.
- Der Hinweis zur Mark hängt an den Betragsfeldern, nicht nur oben am
  Vertrag. Sein Wortlaut bleibt, bis die Meldungsdurchsicht ihn neu fasst.
  Der Satz im Kasten der Prüfseite („bevor Sie übernehmen“) widerspricht
  ADR 0318. Das ist an die Meldungsdurchsicht gegeben.
- Test: Vertrag in Mark ohne Eingabe ergibt keinen Betrag; mit getippter Zahl
  diese Zahl; mit dem Vorschlag den umgerechneten Betrag.
- ADR 0281, Punkt 7 der dort fortgeführten Liste, gilt für den Vorschlag nicht
  mehr. Nicht übernommen ohne Eingabe bleibt. Die Folge steht dort.
- 2026-11-03: Der Hinweis zur Mark steht wieder nur an der Kaltmiete, und
  sein Wortlaut ist neu gefasst: „Der Vertrag steht in DM. Die heutige Miete
  steht meist in einer späteren Mietanpassung.“ An jeder Vorauszahlung
  wiederholt, hing er an jedem anderen Satz des Feldes (ADR 0455, Issue #1525).

## Offene Punkte

- 2026-10-10: Die Gesamtmiete eines Vertrags in Mark wird weiter nicht
  nachgerechnet. Eine Summenprobe in Pfennig gibt es nicht.
- 2026-10-10: Ein Vertrag aus der Umstellungszeit mit Mark und Euro
  nebeneinander ist weiterhin nicht gemessen (aus ADR 0219).
