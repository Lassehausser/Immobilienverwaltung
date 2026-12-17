---
id: 0500
titel: Gilt die Lohnsumme gegen die Zeilen, geht sie nur auf die Zeilen mit Lohnkosten
status: entschieden
datum: 2026-11-16
bereich: produkt
betrifft:
  - lib/lohnkosten.ts
grundlage: []
verwandt: [0379, 0498, 0499]
ersetzt:
geprueft: entfaellt
---

## Kontext

Seit ADR 0498, Punkt 1, gilt die gelesene Lohnsumme, wenn die Lohnkosten an
den Zeilen ihr widersprechen; ADR 0499 nimmt den Rundungscent davon aus. Die
Summe wird dann nach ADR 0379, Punkt 2, auf die Positionen verteilt, und zwar
auf alle, auch auf eine, an der das Blatt keine Lohnkosten nennt.

Bei 200,00 € Arbeit mit 50,00 € Lohn und 50,00 € Material ohne Lohn, Summe
55,00 €, standen 44,00 € an der Arbeit und 11,00 € am Material. Lasse hat den
Fall am 2026-11-16 bei der Durchsicht von #1712 und #1713 als #1714 gestellt,
nachgerechnet, im Lauf vom 2026-11-10 nicht beobachtet.

## Entscheidung

Gilt die Summe gegen die Zeilen, geht sie nur auf die Positionen, an denen
das Blatt Lohnkosten nennt, nach den Regeln aus ADR 0379, Punkt 2. Eine
Position ohne bleibt ohne. Lässt sich die Summe auf diese Positionen nicht
zuordnen, bleiben die Zeilen.

## Begründung

Nennt das Blatt Lohnkosten nur an einigen Zeilen, sagt es damit auch, wo
keine sind. Die Summe dorthin zu verteilen, schriebe an das Material Lohn,
den kein Blatt nennt. Die Summe je Kostenart bleibt dieselbe.

## Verworfene Alternativen

- **Bei einem Widerspruch die Zeilen stehen lassen und „prüfen“ zeigen**
  (#1714, Vorschlag 2). Das Blatt nennt die Summe eindeutig; der Vermieter
  bekäme eine Frage, die es schon beantwortet.

## Folgen

- 2026-11-16: Nachgestellt an den 41 Kostendokumenten des Laufs vom
  2026-11-10. Ein Wert ändert sich: eine Arbeitszeile netto zu 220,00 € gegen
  eine Summe brutto zu 261,80 €, daneben eine Position zu 10,71 € ohne
  Lohnkosten. Die Arbeit bekommt jetzt 261,80 €, die andere Position nichts;
  vorher blieben die 220,00 €. Der Durchlauferhitzer bleibt bei 156,54 €.

## Offene Punkte

- [ ] Lasse bestätigt die Regel mit der Freigabe der Pull Request.
