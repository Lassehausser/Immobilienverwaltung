-- =============================================================================
-- Die Hausgeldabrechnung ist die achtzehnte Dokumentart. ADR 0242, Issue #505.
--
-- Eine Rechnung mit eigenem Namen: die Jahresabrechnung des WEG-Verwalters an
-- einen Wohnungseigentuemer. Sie traegt Kosten (`traegt_kosten` in
-- lib/beleg/feldverzeichnis.ts), wird mit den Rechnungen hochgeladen und mit
-- deren Fragebogen gelesen.
--
-- Drei Pruefregeln kennen die Arten wortgleich und bekommen sie dazu:
--
--   beleg_dokumentart_bekannt       was die Einordnung lesen darf (0033)
--   beleg_bestaetigte_art_bekannt   was der Vermieter bestaetigen darf (0066)
--   beleg_geprueft_hat_bruttobetrag welche Arten einen Betrag brauchen (0067)
--
-- Ohne die erste scheitert jedes Ablegen einer gelesenen Hausgeldabrechnung
-- an der Datenbank, ohne die dritte braeuchte sie als einzige Art mit Kosten
-- keinen Betrag. `kostenbeleg` (0067) zaehlt sie von selbst mit: dort stehen
-- die Arten ohne Kosten, und sie ist keine.
--
-- Keine neue Tabelle, keine neue Spalte, keine neue Zugriffsregel.
--
-- AGENTS.md Regel 4: neue Datei, keine Aenderung an 0033, 0066 oder 0067.
-- =============================================================================

alter table beleg drop constraint beleg_dokumentart_bekannt;

-- Die achtzehn Arten aus lib/beleg/feldverzeichnis.ts, in derselben
-- Reihenfolge.
alter table beleg add constraint beleg_dokumentart_bekannt
  check (dokumentart is null or dokumentart in (
    'rechnung', 'abschlagsrechnung', 'gebuehrenbescheid', 'versicherungsbeitrag',
    'mahnung', 'messdienstabrechnung', 'hausgeldabrechnung', 'leistungsnachweis',
    'lieferschein', 'informationsblatt', 'eigene_notiz', 'eigene_abrechnung',
    'mietvertrag', 'mietanpassung', 'angebot', 'kontoauszug', 'sonstiges', 'unlesbar'
  ));

comment on column beleg.dokumentart is
  'Eine der achtzehn Arten: sechzehn aus ADR 0040, mietanpassung aus '
  'ADR 0085, hausgeldabrechnung aus ADR 0242. Nur rechnung, '
  'abschlagsrechnung, gebuehrenbescheid, versicherungsbeitrag, mahnung, '
  'messdienstabrechnung und hausgeldabrechnung tragen Kosten; '
  'eigene_abrechnung, mietvertrag, mietanpassung, angebot und kontoauszug '
  'duerfen nie eine Kostenzeile erzeugen. Die Zuordnung fuehrt '
  'lib/beleg/feldverzeichnis.ts.';

alter table beleg drop constraint beleg_bestaetigte_art_bekannt;

-- Dieselben Arten ohne `unlesbar`, wie in 0066.
alter table beleg add constraint beleg_bestaetigte_art_bekannt
  check (bestaetigte_art is null or bestaetigte_art in (
    'rechnung', 'abschlagsrechnung', 'gebuehrenbescheid', 'versicherungsbeitrag',
    'mahnung', 'messdienstabrechnung', 'hausgeldabrechnung', 'leistungsnachweis',
    'lieferschein', 'informationsblatt', 'eigene_notiz', 'eigene_abrechnung',
    'mietvertrag', 'mietanpassung', 'angebot', 'kontoauszug', 'sonstiges'
  ));

alter table beleg drop constraint beleg_geprueft_hat_bruttobetrag;

alter table beleg add constraint beleg_geprueft_hat_bruttobetrag
  check (
    not vom_nutzer_geprueft
    or bruttobetrag_cent is not null
    or (
      coalesce(bestaetigte_art, dokumentart) is not null
      and coalesce(bestaetigte_art, dokumentart) not in (
        'rechnung',
        'abschlagsrechnung',
        'gebuehrenbescheid',
        'versicherungsbeitrag',
        'mahnung',
        'messdienstabrechnung',
        'hausgeldabrechnung'
      )
    )
  );

comment on constraint beleg_geprueft_hat_bruttobetrag on beleg is
  'Ein bestaetigter Beleg, der Kosten traegt, nennt seinen Bruttobetrag. '
  'Entschieden an der geltenden Art (bestaetigt vor gelesen, ADR 0234). '
  'Ist sie unbekannt, wird der Betrag verlangt. Die sieben Arten sind die mit '
  'kategorie traegt_kosten in lib/beleg/feldverzeichnis.ts. Siehe Migration '
  '0013, 0047, 0067 und 0070.';
