---
id: 0004
titel: Alle Geldbeträge sind Integer in Cent
status: entschieden
datum: 2026-08-05
bereich: datenmodell
betrifft:
  - lib/abrechnung/geld.ts
  - supabase/migrations/
grundlage: []
verwandt: [0001, 0011]
ersetzt:
geprueft: entfaellt
---

## Kontext

JavaScript kennt nur `number` als IEEE-754-Fließkommazahl. `0.1 + 0.2` ergibt
dort nicht `0.3`. Die Ausgabe des Produkts ist eine Abrechnung, die im Streitfall
Bestand haben muss.

## Entscheidung

Alle Geldbeträge sind Ganzzahlen in Cent, im Code als `number` und in Postgres als
`bigint`. Umrechnung in Euro geschieht ausschließlich bei der Ausgabe.

Jede Division läuft durch eine Funktion in `lib/abrechnung/geld.ts`, nicht durch
verstreute Rechenausdrücke.

## Begründung

Bei Umlagen mit gerundeten Anteilen entstehen zwangsläufig Differenzen von wenigen
Cent zwischen der Summe der Anteile und dem Gesamtbetrag. Diese Differenz muss
sichtbar und deterministisch behandelt werden. Mit Fließkommazahlen ist sie nicht
von einem Rechenfehler zu unterscheiden.

## Verworfene Alternativen

**`decimal.js` durchgehend.** Korrekt, aber jede Rechnung wird zu einem
Methodenaufruf, und KI-Werkzeuge fallen zuverlässig auf `+` und `*` zurück.
Integer-Cents sind schwerer falsch zu machen.

**Postgres `numeric` und Rechnung in der Datenbank.** Verlagert Rechenlogik in
SQL und widerspricht der Trennung des Rechenkerns.

## Folgen

`lib/abrechnung/geld.ts` bekommt mindestens diese zwei Funktionen:

- `anteil(gesamtCent, zaehler, nenner)` für einen einzelnen Anteil
- `verteile(gesamtCent, gewichte[])` für die vollständige Verteilung, die
  garantiert, dass die Summe der Ergebnisse dem Gesamtbetrag entspricht

2026-08-24: Diese Zusage gilt so nicht mehr. Nach ADR 0025 trägt der Vermieter
die Rundungsdifferenz, die Summe der Anteile liegt also bewusst unter dem
Gesamtbetrag. `verteile()` liefert die Anteile und den verbleibenden Rest
getrennt zurück; die Zusage lautet ab jetzt: Summe der Anteile plus Rest ergibt
den Gesamtbetrag.

Beide brauchen Unit Tests, die den Rundungsfall abdecken.

## Offene Punkte

Wer trägt die Rundungsdifferenz. Siehe ADR 0011, Status offen.

2026-08-24: **Entschieden.** Der Vermieter trägt sie, siehe ADR 0025. ADR 0011
ist damit ersetzt.
