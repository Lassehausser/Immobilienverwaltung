---
id: 0499
titel: Ein Rundungscent je Zeile lässt die Lohnkosten der Zeilen stehen; beim Umrechnen auf brutto bekommt jede Zeile die gedruckte Steuer ihres Satzes
status: entschieden
datum: 2026-11-16
bereich: produkt
betrifft:
  - lib/lohnkosten.ts
  - lib/belegvorbelegung.ts
  - lib/beleg/pruefung.ts
grundlage: []
verwandt: [0358, 0379, 0498]
ersetzt:
geprueft: entfaellt
---

## Kontext

**Rundungscent (#1710).** Seit ADR 0498, Punkt 1, gilt die gelesene
Lohnsumme, sobald die Lohnkosten an den Zeilen sie nicht genau ergeben. Das
Blatt druckt aber selbst Abweichungen um einen Cent. Beim Schornsteinfeger
stehen 53,63 € und 45,12 € an den Zeilen, zusammen 98,75 €, und daneben die
Summe 98,76 €. Gilt dann die Summe, wird sie nach dem Betrag der Positionen
verteilt, und an den Zeilen stehen Lohnkosten, die nicht auf dem Blatt
stehen, bei Material auch dort. Lasse hat den Fall am 2026-11-15 bei der
Durchsicht von #1708 und #1709 nachgerechnet und als #1710 gestellt.
Nachgestellt an den 41 Kostendokumenten des Laufs vom 2026-11-10 liegen zwei
Rechnungen genau einen Cent neben ihrer Summe: der Schornsteinfeger und eine
Rechnung mit drei Lohnzeilen zu zusammen 195,03 € bei einer Summe von
195,04 €.

**Steuer je Satz (#1639).** Eine Wasserrechnung nennt Wasser 342,50 € netto
mit 7 % (23,98 €) und Abwasser 164,10 € ohne Steuer, zusammen 530,58 €. Die
Umrechnung von Netto-Zeilen auf den Rechnungsbetrag (ADR 0358) verteilte die
ganze Steuer im Verhältnis der Beträge. Heraus kamen 358,71 € Wasser und
171,87 € Abwasser statt 366,48 € und 164,10 €. Die Entwässerung wurde damit
um 7,77 € zu hoch umgelegt. Die Steuertabelle des Blattes stand in der
Prüfung, kam aber nicht in die Vorbelegung.

## Entscheidung

1. **Rundungscent.** Ist der Abstand zwischen der Summe der Lohnkosten an
   den Zeilen und der gelesenen Lohnsumme höchstens ein Cent je Zeile mit
   Lohnkosten, bleiben die Zeilenwerte. Erst ein größerer Abstand ist ein
   Widerspruch im Sinn von ADR 0498, Punkt 1.
2. **Steuer je Satz.** Die Prüfung legt die Umsatzsteuertabelle des Blattes
   in Cent am Beleg ab (`steuerJeSatz`). Beim Umrechnen von Netto-Zeilen auf
   den Rechnungsbetrag bekommt jede Zeile die gedruckte Steuer ihres Satzes,
   wenn alle vier Bedingungen gelten:
   - Die Tabelle nennt zwei oder mehr Sätze.
   - Jede Zeile trägt genau die Bemessungsgrundlage eines Satzes.
   - Jeder Satz gehört genau einer Zeile.
   - Bemessung und Steuer ergeben zusammen den Rechnungsbetrag.

   Sonst wird wie bisher verteilt.

Gerechnet wird nichts Neues: Es wird verglichen und addiert (Regel 1, Regel 3).

## Begründung

Ein Cent Abstand ist eine Rundung des Ausstellers, kein Lesefehler. Die
Zeilenwerte sind genauer als eine Verteilung nach Beträgen, und sie stehen so
auf dem Blatt. Ein Fehler wie am Durchlauferhitzer, 70,70 € gegen 156,54 €,
bleibt weit über der Grenze.

Die gedruckte Steuer je Satz ist ein Wert vom Blatt. Eine Verteilung nach
Beträgen ist dagegen eine Annahme, und bei verschiedenen Sätzen ist sie falsch.

## Verworfene Alternativen

- **Eine feste Grenze, etwa 5 Cent.** Bei vielen Zeilen ist das zu eng, bei
  einer zu weit. Ein Cent je Zeile folgt der Ursache, der Rundung je Zeile.
- **Die Steuer mit dem Satz selbst ausrechnen.** Das wäre eine eigene Rechnung
  mit Rundung, wo das Blatt den Betrag schon nennt.

## Folgen

- 2026-11-16: Nachgestellt an den 41 Kostendokumenten des Laufs vom
  2026-11-10. Die Wasserrechnung hat jetzt 366,48 € Wasser und 164,10 €
  Abwasser. Durchlauferhitzer 156,54 € aus der Summe, Schornsteinfeger
  53,63 € und 45,13 €; bei der Rechnung zu 195,04 € bleiben die drei Zeilen.
- 2026-11-16: Nachgesehen zu #1710, Punkt 3 (Summe netto, Zeilen brutto): kommt
  in den 41 Kostendokumenten nicht vor. Den umgekehrten Fall gibt es einmal,
  Zeilen netto zu 220,00 € gegen eine Summe brutto zu 261,80 €; dort gilt die
  Summe, wie in ADR 0498 beschrieben.
- 2026-11-16: Berichtigt zur Zeile darüber: auf `main` blieben dort die
  220,00 €, weil sich die Summe nicht auf beide Positionen zuordnen ließ; die
  zweite trägt keine Lohnkosten. Erst ADR 0500 gibt der Arbeit 261,80 €.
- Nur neue Lesungen tragen `steuerJeSatz`. Ein schon gelesenes Dokument
  ändert sich erst, wenn es neu gelesen wird.

## Offene Punkte

- [ ] Lasse bestätigt die Regel mit der Freigabe der Pull Request.
