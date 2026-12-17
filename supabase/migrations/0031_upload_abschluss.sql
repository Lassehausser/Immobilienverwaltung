-- =============================================================================
-- Welche Station des gefuehrten Uploads der Vermieter abgeschickt hat
--
-- Nach ADR 0080. Seit ADR 0079 sind Ablegen und Lesen zwei Schritte, und der
-- zweite kostet Geld. Ausgeloest wird er, wenn der Vermieter eine Station
-- fertig macht — bis hierher war das allein eine Sache der Oberflaeche. Der
-- Server konnte nicht sagen, ob jemand abgeschickt hat; er hat gelesen, weil
-- er gefragt wurde.
--
-- Diese Tabelle gibt der Handlung einen Ort. Damit wird aus einer Absprache
-- eine Regel: `lieseBeleg` liest ein Blatt mit Stufe erst, wenn deren Station
-- dasteht. Dieselbe Linie wie Regel 8 und ADR 0052 — was zaehlt, ist ein
-- eigener Schritt und kein Nebeneffekt.
--
-- =============================================================================
-- Warum eine Zeile je Station und keine Spalten an einer Zeile.
--
-- Vier Zeitstempel an einer Nutzerzeile waeren dasselbe in schlechter: eine
-- fuenfte Station braeuchte eine Migration, und die naheliegende Abkuerzung
-- waere, sie ohne Abschluss zu bauen. So braucht sie nur einen weiteren Wert
-- in der Regel unten — dieselben drei Stellen, die ADR 0074 ohnehin nennt.
--
-- =============================================================================
-- Warum es kein Zuruecknehmen gibt.
--
-- Es wird keines gebraucht. Wer nach dem Abschicken noch eine Datei ablegt,
-- kann das: das Annehmen ist nicht gesperrt, und gelesen wird sie sofort, weil
-- ihre Station schon dasteht. Ein Weg zurueck wuerde also nichts oeffnen, was
-- verschlossen waere — er wuerde nur erlauben, einen abgeschlossenen Schritt
-- als offen darzustellen. Die Regel unten kennt deshalb `select` und `insert`
-- und sonst nichts, wie beim Protokoll aus Migration 0026.
--
-- AGENTS.md Regel 4: Diese Datei aendert 0027 nicht, sie traegt nach.
-- =============================================================================

create table upload_abschluss (
  benutzer_id      uuid not null references profil(id) on delete cascade,

  -- Die Station des gefuehrten Uploads. Dieselben vier Werte wie
  -- beleg.erklaerte_art aus Migration 0027 und `Uploadstufe` in lib/vertrag.ts.
  -- Die Liste steht hier wieder, und aus demselben Grund wie dort: an ihr
  -- haengt eine Sperre, und ein unbekannter Wert soll scheitern statt
  -- durchzulaufen.
  stufe            text not null,

  abgeschlossen_am timestamptz not null default now(),

  primary key (benutzer_id, stufe)
);

alter table upload_abschluss add constraint upload_abschluss_stufe_bekannt
  check (stufe in (
    'mietvertrag', 'betriebskostenabrechnung', 'rechnung', 'stammdaten'
  ));

alter table upload_abschluss enable row level security;

-- AGENTS.md Regel 6: Policy und Isolationstest im selben Commit.
-- Der Test steht in tests/isolation.test.ts, Abschnitt "Uploadabschluss".
create policy upload_abschluss_eigene_lesen on upload_abschluss
  for select
  using (benutzer_id = auth.uid());

create policy upload_abschluss_eigene_schreiben on upload_abschluss
  for insert
  with check (benutzer_id = auth.uid());

comment on table upload_abschluss is
  'Welche Station des gefuehrten Uploads der Vermieter abgeschickt hat. Eine '
  'Zeile je Nutzer und Station, nur einfuegen und lesen. Sie ist die '
  'Voraussetzung dafuer, dass ein Blatt dieser Station gelesen wird — gelesen '
  'wird nur, was zugesagt wurde. Siehe ADR 0079 und ADR 0080.';

comment on column upload_abschluss.stufe is
  'Eine der vier Stationen: mietvertrag, betriebskostenabrechnung, rechnung, '
  'stammdaten. Wortgleich mit beleg.erklaerte_art aus Migration 0027.';
