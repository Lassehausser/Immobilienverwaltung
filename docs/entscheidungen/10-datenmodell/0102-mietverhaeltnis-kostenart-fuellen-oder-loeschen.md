---
id: 0102
titel: mietverhaeltnis_kostenart wird gefuellt oder geloescht, beides ist besser als der heutige Zustand
status: ersetzt
datum: 2026-09-14
bereich: datenmodell
betrifft:
  - supabase/migrations/0001_initial_schema.sql
  - lib/database.types.ts
  - lib/beleg/mietvertrag-schema.json
grundlage:
  - "§ 556 Abs. 1 BGB"
  - "§ 2 BetrKV"
verwandt: [0015, 0016, 0089, 0092, 0100]
ersetzt:
geprueft: nein
---

## Kontext

Die Tabelle `mietverhaeltnis_kostenart` steht seit Migration 0001 im Schema. Sie
trägt zwei Spalten, das Mietverhältnis und die Kostenart, und ihr Primärschlüssel
sind beide zusammen. Sie hat eine Zugriffsregel. Gemeint ist damit, welche
Kostenarten für ein Mietverhältnis als umgelegt vereinbart sind.

Im Anwendungscode wird sie **nirgends gelesen und nirgends geschrieben**. Die
einzigen Treffer im Repository stehen in der erzeugten Typdatei und in der
Dokumentation. Sie ist seit dem ersten Tag leer und wirkungslos.

Zugleich ist sie der einzige Ort, an dem stehen könnte, was der Mietvertrag zur
Umlage vereinbart hat — und dieser Umstand hat jetzt Gewicht. Der Kostenkatalog
nach § 2 BetrKV ist nur die notwendige Bedingung für eine Umlage; hinzu kommt die
Vereinbarung im Mietvertrag nach § 556 Abs. 1 BGB. `docs/fachwissen/umlage.md`
sagt das im ersten Abschnitt. Eine Prüfregel, die allein am Katalog urteilt, sagt
deshalb systematisch zu viel: sie nennt „umlagefähig", wo „umlegbar" gefragt ist.

Die Angaben dafür sind vorhanden. Der Mietvertragsfragebogen liest bereits eine
Liste `umlagevereinbarung`. ADR 0089 hat beim Bauen festgestellt, dass sie nicht
mitgeht, weil sie in der Stammdatenmaske keinen Platz hat, und das als offenen
Punkt vermerkt. Seither ist der Platz nicht entstanden.

## Warum offen

Nicht mehr offen. Lasse hat am 2026-10-28 entschieden: Die Tabelle wird
gefüllt, aus dem Mietvertrag und aus der Antwort des Vermieters. Es gilt
ADR 0433.

## Kandidaten

**Aus dem Mietvertrag füllen.** Gewählt, erweitert um die Antwort des
Vermieters, ausgeführt in ADR 0433.

**Löschen.** Verworfen.

**Stehenlassen und nichts entscheiden.** Verworfen.

## Nächster Schritt

Keiner hier. Was zu tun ist, steht in ADR 0433.
