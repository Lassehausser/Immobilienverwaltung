-- =============================================================================
-- Der Wirtschaftsplan ist die neunzehnte Dokumentart. ADR 0250, Issue #577.
--
-- Der Plan einer WEG-Verwaltung fuer das kommende Jahr: geschaetzte Kosten
-- und daraus das neue Hausgeld. Planzahlen und keine angefallenen Kosten,
-- deshalb ein Sperrfach (`sperrfach` in lib/beleg/feldverzeichnis.ts): er
-- wird abgelegt, und aus ihm entsteht nie eine Kostenzeile. Bis hierher wurde
-- er als `hausgeldabrechnung` gelesen und stand als Rechnung zu pruefen da.
--
-- Zwei Pruefregeln kennen die Arten wortgleich und bekommen sie dazu:
--
--   beleg_dokumentart_bekannt       was die Einordnung lesen darf (0070)
--   beleg_bestaetigte_art_bekannt   was der Vermieter bestaetigen darf (0070)
--
-- Ohne die erste scheitert jedes Ablegen eines gelesenen Wirtschaftsplans an
-- der Datenbank, ohne die zweite kann der Vermieter die Art nicht bestaetigen.
-- Die dritte Regel aus 0070, `beleg_geprueft_hat_bruttobetrag`, bleibt wie
-- sie ist: sie nennt die Arten, die Kosten tragen, und der Wirtschaftsplan
-- ist keine.
--
-- Bereits gelesene Wirtschaftsplaene bleiben `hausgeldabrechnung`, bis sie
-- neu gelesen oder vom Vermieter umgesetzt werden (ADR 0250, Folgen). Diese
-- Migration schreibt keine Zeile um.
--
-- Keine neue Tabelle, keine neue Spalte, keine neue Zugriffsregel.
--
-- AGENTS.md Regel 4: neue Datei, keine Aenderung an 0070.
-- =============================================================================

alter table beleg drop constraint beleg_dokumentart_bekannt;

-- Die neunzehn Arten aus lib/beleg/feldverzeichnis.ts, in derselben
-- Reihenfolge.
alter table beleg add constraint beleg_dokumentart_bekannt
  check (dokumentart is null or dokumentart in (
    'rechnung', 'abschlagsrechnung', 'gebuehrenbescheid', 'versicherungsbeitrag',
    'mahnung', 'messdienstabrechnung', 'hausgeldabrechnung', 'leistungsnachweis',
    'lieferschein', 'informationsblatt', 'eigene_notiz', 'eigene_abrechnung',
    'mietvertrag', 'mietanpassung', 'angebot', 'kontoauszug', 'wirtschaftsplan',
    'sonstiges', 'unlesbar'
  ));

comment on column beleg.dokumentart is
  'Eine der neunzehn Arten: sechzehn aus ADR 0040, mietanpassung aus '
  'ADR 0085, hausgeldabrechnung aus ADR 0242, wirtschaftsplan aus ADR 0250. '
  'Nur rechnung, abschlagsrechnung, gebuehrenbescheid, versicherungsbeitrag, '
  'mahnung, messdienstabrechnung und hausgeldabrechnung tragen Kosten; '
  'eigene_abrechnung, mietvertrag, mietanpassung, angebot, kontoauszug und '
  'wirtschaftsplan duerfen nie eine Kostenzeile erzeugen. Die Zuordnung '
  'fuehrt lib/beleg/feldverzeichnis.ts.';

alter table beleg drop constraint beleg_bestaetigte_art_bekannt;

-- Dieselben Arten ohne `unlesbar`, wie in 0066 und 0070.
alter table beleg add constraint beleg_bestaetigte_art_bekannt
  check (bestaetigte_art is null or bestaetigte_art in (
    'rechnung', 'abschlagsrechnung', 'gebuehrenbescheid', 'versicherungsbeitrag',
    'mahnung', 'messdienstabrechnung', 'hausgeldabrechnung', 'leistungsnachweis',
    'lieferschein', 'informationsblatt', 'eigene_notiz', 'eigene_abrechnung',
    'mietvertrag', 'mietanpassung', 'angebot', 'kontoauszug', 'wirtschaftsplan',
    'sonstiges'
  ));
