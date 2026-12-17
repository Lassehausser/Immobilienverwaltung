-- =============================================================================
-- Die siebzehnte Dokumentart: die Mietanpassung
--
-- Nach ADR 0085. Migration 0019 hat `beleg.dokumentart` mit den sechzehn
-- Arten aus ADR 0040 angelegt und die Liste als Regel an die Spalte gehaengt.
-- Diese Datei traegt die siebzehnte nach: ein Schreiben oder eine
-- Vereinbarung, die Miete oder Vorauszahlung eines bestehenden
-- Mietverhaeltnisses ab einem Stichtag aendert — Mieterhoehung,
-- Zustimmungsverlangen, Anpassung der Vorauszahlung.
--
-- Der Anlass ist ein gemessener Fall vom 2026-09-11. Ein Erhoehungsschreiben
-- wurde als Mietvertrag eingeordnet und als solcher gelesen: die ALTE Miete
-- als Kaltmiete, Konfidenz 1, jedes Feld verankert. Die neue Miete ab dem
-- Stichtag kam nirgends an. Es fehlte die Art, nicht das Lesen.
--
-- Die Regel wird ersetzt, nicht ergaenzt: Postgres kennt kein "alter
-- constraint", und eine zweite Regel neben der ersten hiesse, dass beide
-- gelten muessten — die alte liesse den neuen Wert dann weiterhin nicht zu.
-- Regel 4 bleibt unberuehrt: 0019 wird nicht geaendert, sie wird abgeloest,
-- so wie 0016 den Ausloeser aus 0015 abgeloest hat.
--
-- Die Mietanpassung ist ein Sperrfach wie der Vertrag: aus ihr entsteht nie
-- eine Kostenzeile, Miete ist keine Betriebskosten. Was aus ihr entsteht, sind
-- Stufen mit Stichtag nach ADR 0077.
--
-- Keine neue Tabelle, also keine neue Policy und kein neuer Isolationstest:
-- die Zugriffsregeln von `beleg` aus Migration 0001 gelten unveraendert.
--
-- AGENTS.md Regel 4: Diese Datei aendert 0019 nicht, sie traegt nach.
-- =============================================================================

alter table beleg drop constraint beleg_dokumentart_bekannt;

-- Die siebzehn Arten aus lib/beleg/feldverzeichnis.ts, in derselben
-- Reihenfolge.
alter table beleg add constraint beleg_dokumentart_bekannt
  check (dokumentart is null or dokumentart in (
    'rechnung', 'abschlagsrechnung', 'gebuehrenbescheid', 'versicherungsbeitrag',
    'mahnung', 'messdienstabrechnung', 'leistungsnachweis', 'lieferschein',
    'informationsblatt', 'eigene_notiz', 'eigene_abrechnung', 'mietvertrag',
    'mietanpassung', 'angebot', 'kontoauszug', 'sonstiges', 'unlesbar'
  ));

comment on column beleg.dokumentart is
  'Eine der siebzehn Arten: sechzehn aus ADR 0040, mietanpassung aus '
  'ADR 0085. Nur rechnung, abschlagsrechnung, gebuehrenbescheid, '
  'versicherungsbeitrag, mahnung und messdienstabrechnung tragen Kosten; '
  'eigene_abrechnung, mietvertrag, mietanpassung, angebot und kontoauszug '
  'duerfen nie eine Kostenzeile erzeugen. Die Zuordnung fuehrt '
  'lib/beleg/feldverzeichnis.ts.';
