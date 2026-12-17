---
id: 0106
titel: Die Umlageschluessel verursachung und umbauter_raum fehlen im Schema
status: ersetzt
datum: 2026-09-15
bereich: datenmodell
betrifft:
  - supabase/migrations/0001_initial_schema.sql
  - lib/katalog.ts
  - lib/vertrag.ts
  - lib/abrechnung/umlage.ts
  - docs/fachwissen/verteilerschluessel.md
grundlage:
  - "§ 556a Abs. 1 S. 2 BGB"
  - "§ 7 Abs. 1 S. 1 HeizkostenV"
  - "§ 8 Abs. 1 HeizkostenV"
  - "§ 2 Nr. 8 BetrKV"
verwandt: [0015, 0020, 0063, 0101, 0105]
ersetzt:
geprueft: nein
---

## Kontext

`docs/fachwissen/verteilerschluessel.md` trug bei der Aufnahme am 2026-09-15
einen Abschnitt "Schluesselarten": sieben Codes, angekuendigt als "Vorschlag
fuer die Aufzaehlung im Schema". Der Abschnitt ist im selben Commit entfernt
worden, weil ein Entwurfsvorschlag kein Fachwissen ist. Beim Entfernen ist
aufgefallen, dass er dem Schema widerspricht, und das ist der Anlass fuer diese
Entscheidung.

Das Schema fuehrt den Typ seit Migration 0001:

    create type umlageschluessel as enum (
      'wohnflaeche', 'personen', 'einheiten', 'verbrauch',
      'miteigentumsanteile', 'externe_abrechnung', 'direktzuordnung',
      'nicht_umlagefaehig'
    );

Der Vorschlag benannte zwei davon um (`wohnflaeche` zu `flaeche`,
`miteigentumsanteile` zu `mea`), liess drei weg (`externe_abrechnung`,
`direktzuordnung`, `nicht_umlagefaehig`) und nannte zwei, die es nicht gibt:
`verursachung` und `umbauter_raum`.

Umbenennungen und Auslassungen sind mit dem Entfernen erledigt. Das Schema
gilt, und es gilt aus Gruenden: ADR 0020 braucht `externe_abrechnung`, ADR 0063
haelt die Liste in `lib/vertrag.ts` gegen die erzeugten Datenbanktypen, und
`lib/katalog.ts` fuehrt zu jedem Wert einen Klartext und einen Hilfetext fuer
den Nutzer.

Die beiden fehlenden Werte sind dagegen keine Geschmacksfrage.

**`verursachung`.** § 556a Abs. 1 S. 2 BGB stellt die erfasste Verursachung
neben den erfassten Verbrauch, und beide verdraengen jeden anderen vereinbarten
Massstab. Der praktische Fall ist die Muellschleuse oder der Identchip nach
§ 2 Nr. 8 BetrKV: erfasst wird ein Volumen oder eine Anzahl von Schuettungen,
kein Zaehlerstand. Wo so erfasst wird, ist dieser Massstab zwingend.

**`umbauter_raum`.** § 7 Abs. 1 S. 1 und § 8 Abs. 1 HeizkostenV nennen fuer den
nicht verbrauchsabhaengigen Rest ausdruecklich drei Bezugsgroessen: Wohnflaeche,
Nutzflaeche und umbauten Raum. Das Schema kennt davon nur die erste.

## Warum offen

Nicht mehr offen. Am 2026-10-28 ist der Beleg gesucht worden, den dieser
Abschnitt verlangte: im Bestand steht kein Fall, weder eine erfasste
Verursachung noch eine Heizkostenverteilung nach umbautem Raum. Lasse hat
danach Kandidat C gewählt, ohne die Abbildung auf `verbrauch`. Es gilt
ADR 0426.

## Kandidaten

**A. Beide Werte aufnehmen, `umbauter_raum` mit einem Feld an der Einheit.**
Verworfen.

**B. Nur `verursachung` aufnehmen, `umbauter_raum` vertagen.** Verworfen.

**C. Keinen Wert aufnehmen.** Gewählt, ausgeführt in ADR 0426. Die
Abbildung von `verursachung` auf `verbrauch` aus diesem Kandidaten ist nicht
übernommen.

## Naechster Schritt

Keiner hier. Was wieder zu einer Entscheidung führt, steht in ADR 0426.

## Was zu tun ist

Nichts. Kein neuer Wert, also keine Migration und keine Änderung an Typen,
`lib/vertrag.ts`, `lib/katalog.ts` oder `lib/abrechnung/umlage.ts`.
