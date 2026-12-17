-- =============================================================================
-- Der Vorwegabzug fuer gewerbliche Einheiten. ADR 0148, Issue #158.
--
-- Ein Haus mit einem Laden im Erdgeschoss rechnet bis heute falsch: die Umlage
-- teilt jeden Betrag ueber alle Einheiten, und der Laden zahlt nach seiner
-- Flaeche, auch wenn er dreimal so viel Muell verursacht. Den Rest tragen die
-- Wohnungen mit -- und es faellt niemandem auf, weil die Summen aufgehen und
-- jede Zahl nachvollziehbar ist. Nur der Massstab stimmt nicht.
--
-- Eine Zeile sagt: fuer dieses Haus, diese Kostenart und dieses Jahr entfaellt
-- dieser Betrag auf das Gewerbe, und zwar nach dieser Quelle.
--
-- **Die Zahl kommt vom Vermieter, nie von der Software.** Sie rechnet den
-- Abzug nicht aus und schlaegt ihn nicht vor. Die Praxis kennt vier Wege, und
-- drei davon liegen ausserhalb: eine eigene Rechnung des Ladens, ein
-- Zwischenzaehler, die Angabe eines Versicherers. Nur der vierte -- die
-- Flaeche -- liesse sich hier rechnen, und er ist ausgerechnet der Rueckfall:
-- getrennt zu erfassen ist vorrangig, und die Flaeche kommt erst, wenn das
-- unmoeglich ist. Wer nur sie anbietet, draengt in den schlechtesten Weg.
-- Siehe docs/fachwissen/verteilerschluessel.md, Abschnitt 8.
--
-- **Das Jahr und nicht `gilt_ab_jahr`.** Anders als `umlagepraxis` (0039), wo
-- eine Entscheidung fortgilt, bis eine neue sie ersetzt, gehoert ein
-- Vorwegabzug zu genau einer Abrechnung: er kommt aus einer Rechnung dieses
-- Jahres. Ein fortgeltender Betrag aus einem alten Jahr saehe richtig aus und
-- waere es nicht. ADR 0148 fuehrt unter Offene Punkte, ob das je anders wird.
--
-- Was hier NICHT entsteht: eine Spalte an `einheit`. Erkannt wird das Gewerbe
-- an `einheit.nutzungsart`, die es seit Migration 0001 gibt und die bis heute
-- nirgends gelesen wurde.
--
-- AGENTS.md Regel 1: Betraege sind Integer in Cent.
-- AGENTS.md Regel 4: neue Datei, keine Aenderung an einer bestehenden.
-- AGENTS.md Regel 6: Zugriffsregel und Isolationstest im selben Commit. Der
-- Test steht in tests/isolation.test.ts.
-- =============================================================================


create table vorwegabzug (
  id                uuid primary key default gen_random_uuid(),
  benutzer_id       uuid not null references profil(id) on delete cascade,
  objekt_id         uuid not null references objekt(id) on delete cascade,
  kostenart_id      uuid not null references kostenart(id),

  -- Das Abrechnungsjahr, fuer das dieser Abzug gilt. Eine Jahreszahl und kein
  -- Zeitraum: das Wirtschaftsjahr steht mit Monat und Tag an `objekt`, und
  -- zwei Orte fuer dieselbe Angabe laufen auseinander. Dieselbe Wahl wie
  -- umlagepraxis (0039) und abrechnung_pruefung (0020).
  jahr              integer not null,

  betrag_cent       integer not null,

  -- Woher die Zahl stammt. Eine Textspalte mit Bedingung und kein Enum, wie
  -- `umlagepraxis.herkunft` und aus demselben Grund: ein Enum waechst nur ueber
  -- eine Migration, und diese Liste ist nicht ausgereizt.
  --
  -- Die vier Werte haben eine Rangfolge, und sie steht NICHT hier: getrennte
  -- Erfassung ist vorrangig, die Flaeche ist der Rueckfall. Eine Datenbank
  -- kann das nicht erzwingen -- ob eine getrennte Erfassung moeglich gewesen
  -- waere, weiss nur der Vermieter. Die Oberflaeche sagt es ihm als Hinweis.
  quelle            text not null,

  -- Was er dazu geschrieben hat. Anders als bei `umlagepraxis.begruendung`
  -- freiwillig: dort begruendet er eine Praxis, die fuer alle kommenden Jahre
  -- gilt, hier nennt er einen Betrag aus einer Rechnung, die er vor sich hat.
  -- Die Quelle ist die Begruendung.
  bemerkung         text,

  bestaetigt_am     timestamptz not null default now(),

  constraint vwa_je_jahr_einmal unique (objekt_id, kostenart_id, jahr),
  constraint vwa_quelle_bekannt check (
    quelle in ('eigene_rechnung', 'zwischenzaehler', 'angabe_dritter', 'flaeche')
  ),
  constraint vwa_jahr_plausibel check (jahr between 1900 and 2200),
  -- Ueber null: ein Abzug von 0 ist kein Abzug, und eine Zeile, die nichts
  -- bewirkt, sieht aus wie eine Entscheidung. Wer nichts abziehen will,
  -- loescht die Zeile.
  constraint vwa_betrag_positiv check (betrag_cent > 0)
);

comment on table vorwegabzug is
  'Was je Haus, Kostenart und Jahr auf eine gewerbliche Einheit entfaellt und '
  'vor der Umlage abgezogen wird. Der Betrag kommt vom Vermieter, nie aus '
  'einer Rechnung der Software (ADR 0148).';

comment on column vorwegabzug.quelle is
  'eigene_rechnung, zwischenzaehler, angabe_dritter oder flaeche. Die Flaeche '
  'ist der Rueckfall und gilt nur, wenn eine getrennte Erfassung unmoeglich '
  'ist; die Rangfolge steht in docs/fachwissen/verteilerschluessel.md.';

comment on column vorwegabzug.betrag_cent is
  'Immer groesser als null. Dass er nicht groesser sein darf als die Kosten '
  'der Kostenart, kann hier nicht stehen: die Kosten entstehen erst beim '
  'Rechnen aus den Belegen des Zeitraums. Das prueft lib/server/.';

create index on vorwegabzug (objekt_id, jahr);


-- Zugriff: eigene Zeilen, und nur auf eigene Haeuser. Wortgleich mit
-- umlagepraxis aus 0039 -- "for all" wie ueberall sonst, die Aufteilung nach
-- Operation ist Punkt 2 aus ADR 0007 und dort weiterhin offen.

alter table vorwegabzug enable row level security;

drop policy if exists vorwegabzug_eigene on vorwegabzug;

create policy vorwegabzug_eigene on vorwegabzug
  for all
  using (benutzer_id = auth.uid())
  with check (
    benutzer_id = auth.uid()
    and exists (
      select 1 from objekt o
      where o.id = objekt_id and o.benutzer_id = auth.uid()
    )
    -- Der Systemkatalog gehoert niemandem und steht allen offen; eine eigene
    -- Kostenart nur ihrem Nutzer.
    and exists (
      select 1 from kostenart k
      where k.id = kostenart_id
        and (k.benutzer_id is null or k.benutzer_id = auth.uid())
    )
  );
