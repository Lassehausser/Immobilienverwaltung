---
id: 0295
titel: Ein ungeprüfter Beleg hält die Abrechnung an, beim Leistungsprinzip gemessen am gelesenen Leistungszeitraum, ohne ihn am Rechnungsdatum bis drei Monate nach dem Zeitraum
status: ersetzt
datum: 2026-10-06
bereich: betrieb
betrifft:
  - lib/server/abrechnung.ts
  - lib/vertrag.ts
  - lib/rechnen.ts
grundlage: []
verwandt: [0021, 0047, 0049, 0052, 0066, 0253, 0260, 0290]
ersetzt: 0122
geprueft: entfaellt
---

## Kontext

ADR 0122 hat am 2026-09-19 festgelegt, dass ein Kostenbeleg im
Abrechnungszeitraum, der nicht bestätigt ist, die Abrechnung anhält. Gemessen
wurde, ob er in den Zeitraum fällt, beim Leistungsprinzip am
**Rechnungsdatum**: ein unbestätigter Beleg hatte damals keinen
Leistungszeitraum.

Das stimmt seit ADR 0253 nicht mehr ganz. Die Lesung eines Belegs trägt einen
Leistungszeitraum, wo einer auf dem Blatt steht, und beim Abflussprinzip wird
er für Hausgeld- und Messdienstabrechnungen vor dem Bestätigen schon
herangezogen. Beim Leistungsprinzip nicht.

Die Gesamtprüfung vom 2026-10-05 (Issue #703, Punkt 1) hat die Folge
benannt: Die Wasserrechnung für 2025 kommt im Februar 2026 und ist noch nicht
bestätigt. Ihr Rechnungsdatum liegt außerhalb von 2025, also hält sie die
Abrechnung 2025 nicht an, und die läuft ohne diese Kosten durch. Beim
Leistungsprinzip ist das der Regelfall und keine Ausnahme: die Rechnung über
ein Jahr kommt nach dem Jahr.

ADR 0122 trifft drei Festlegungen. Nur die Messung beim Leistungsprinzip
ändert sich. Weil eine ADR gilt oder ersetzt ist (ADR 0097), führt diese die
beiden anderen unverändert mit.

## Entscheidung

**Ein ungeprüfter Kostenbeleg im Zeitraum hält die Abrechnung an.** Der Server
rechnet nicht und nennt den Beleg als Grund. Unverändert aus ADR 0122.

**Ob er in den Zeitraum fällt, wird an dem gemessen, was über ihn bekannt
ist.**

- Beim **Abflussprinzip** nach der Regel aus ADR 0253: Zahlungsdatum, sonst
  das angegebene Jahr, sonst bei Hausgeld und Messdienst der gelesene
  Leistungszeitraum, sonst das Rechnungsdatum. Unverändert.
- Beim **Leistungsprinzip** am **gelesenen Leistungszeitraum**, nach derselben
  Regel wie für einen bestätigten Beleg (ADR 0290): ein gewöhnlicher Beleg,
  wenn sein Zeitraum das Jahr berührt; Hausgeld und Messdienst, wenn ihr
  Zeitraum in diesem Jahr endet. **Neu.**
- Ist beim Leistungsprinzip **kein Leistungszeitraum gelesen**, zählt das
  Rechnungsdatum, wenn es im Abrechnungszeitraum liegt **oder in den drei
  Monaten danach**. **Neu.**
- Ist gar kein Datum bekannt, zählt er als im Zeitraum liegend. Unverändert.

**Blätter, die keine Kosten tragen** oder ein eigenes Schema haben
(Mietvertrag, Anpassungsschreiben, Informationsblatt), halten nichts an, ebenso
eine Unterlage über 0,00 € (ADR 0260). Unverändert.

## Begründung

**Der Zeitraum, den eine Rechnung abrechnet, ist beim Leistungsprinzip die
Frage selbst.** Das Rechnungsdatum war ein Ersatz, weil es nichts Besseres gab.
Liegt ein gelesener Zeitraum vor, ist er die bessere Auskunft, auch wenn er
noch nicht bestätigt ist: er entscheidet hier nur, ob angehalten wird, und
nicht, was gerechnet wird. Gerechnet wird erst mit dem bestätigten Beleg
(Regel 8).

**Drei Monate nach dem Zeitraum, weil Nachzügler kommen.** Eine
Handwerker- oder Versorgerrechnung ohne lesbaren Zeitraum kommt typischerweise
in den Wochen nach der Leistung. Lasse am 2026-10-06: zwölf Monate, also die
ganze Abrechnungsfrist, sind zu viel. Mit zwölf hielte jede Rechnung des
Folgejahrs die Abrechnung an, bis sie bestätigt ist.

**Im Zweifel anhalten, wie bisher.** Der Ausweg ist immer derselbe und kurz:
bestätigen oder löschen. Eine Abrechnung ohne die Wasserrechnung ist zu
niedrig, und ihr ist nicht anzusehen, dass etwas fehlt (ADR 0122).

## Verworfene Alternativen

**Ohne gelesenen Zeitraum immer anhalten.** Am sichersten, aber dann hielte
jede alte, nie bestätigte Rechnung jede künftige Abrechnung an. Lasse hat am
2026-10-06 die Frist nach dem Rechnungsdatum gewählt.

**Ohne gelesenen Zeitraum nur das Rechnungsdatum im Jahr, wie bisher.** Das
ist genau die Lücke aus #703.

**Zwölf Monate, bis zum Ende der Abrechnungsfrist.** Siehe Begründung.

**Rechnen und laut warnen** statt anhalten, und **nur im Schritt Prüfen
sperren**. Beide schon in ADR 0122 verworfen; die Gründe gelten weiter.

## Folgen

`ladeUndRechne` liest die Lesung beim Leistungsprinzip für jeden ungeprüften
Kostenbeleg, nicht mehr nur für die Kandidaten des Abflussprinzips. Die Regel,
ob ein Beleg in den Zeitraum fällt, ist dieselbe Funktion wie für bestätigte
Belege (`belegImAbrechnungszeitraum`), nur mit dem gelesenen statt dem
bestätigten Leistungszeitraum.

Eine Rechnung, die in den ersten drei Monaten nach dem Zeitraum ausgestellt
ist und keinen lesbaren Zeitraum trägt, hält die Abrechnung an, auch wenn sie
eine Leistung des Folgejahrs abrechnet. Bestätigt fällt sie in ihr Jahr, und
die Abrechnung läuft weiter.

Die alte Erfassung im Browser (`lib/rechnen.ts`) misst nicht neu.

## Offene Punkte

**Drei Monate sind gesetzt, nicht gemessen.** Am Bestand lässt sich zählen,
wie lange nach dem Leistungsende die Rechnungen ohne lesbaren Zeitraum
ausgestellt sind. Bis das gezählt ist, gilt die Zahl.

**Ein Beleg im Eingang ohne Haus hält nichts an.** Aus ADR 0122 übernommen und
weiter offen: gefragt wird je Haus, und ein Blatt ohne Haus gehört zu keinem.
