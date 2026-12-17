-- Die Mietanpassung bekommt eine Zeile.
--
-- Bis hierher wurde ein Mieterhoehungsschreiben sauber gelesen (ADR 0085) und
-- dann fallengelassen: kein Code ausserhalb von lib/beleg/ hat eine gepruefte
-- Anpassung je angefasst. Die neue Miete kam nie im Mietverhaeltnis an.
--
-- Was fehlte, war weder das Lesen noch das Ziel. Die Stufen mit Stichtag gibt
-- es seit ADR 0077, kaltmiete_zeitraum und vorauszahlung_zeitraum tragen sie.
-- Es fehlte das Stueck dazwischen — und ein Ort fuer das, was eine Stufe nicht
-- sagen kann: woher sie stammt, aus welchem Anlass, und ob der Mieter ihr
-- zugestimmt hat.
--
-- Warum eine eigene Tabelle und keine Spalten an den Stufen: **eine** Anpassung
-- aendert bis zu drei Betraege — Kaltmiete, Betriebskosten- und
-- Heizkostenvorauszahlung — und damit zwei Zeilen in zwei Tabellen. Die
-- Zustimmung gehoert aber zur Anpassung, nicht zu jeder einzelnen Stufe. An den
-- Stufen haengend stuende sie zweimal da und koennte auseinanderlaufen.
--
-- → ADR 0119

create table mietanpassung (
  id                  uuid primary key default gen_random_uuid(),
  benutzer_id         uuid not null references profil(id) on delete cascade,
  mietverhaeltnis_id  uuid not null references mietverhaeltnis(id) on delete cascade,

  -- Das Blatt, aus dem sie stammt. Null heisst: von Hand eingetragen. Beim
  -- Loeschen des Belegs bleibt die Anpassung stehen und verliert nur ihre
  -- Herkunft — die Miete gilt weiter, auch wenn das Schreiben weg ist.
  beleg_id            uuid references beleg(id) on delete set null,

  -- Weshalb angepasst wird. Dieselben sechs Woerter wie in
  -- lib/beleg/pruefung.ts (ANLAESSE) und im Fragebogen. Der Anlass ist nicht
  -- Schmuck: an ihm haengt, ob eine Zustimmung ueberhaupt noetig ist.
  anlass              text not null,

  -- Der Stichtag. Er ist zugleich der Schluessel zu den Stufen, die diese
  -- Anpassung angelegt hat: sie beginnen an diesem Tag.
  gilt_ab             date not null,
  schreiben_datum     date,

  -- Die neuen Betraege. Null heisst **unveraendert** und nicht null Euro — eine
  -- Vorauszahlungsanpassung laesst die Kaltmiete in Ruhe, eine Mieterhoehung
  -- meist die Vorauszahlung.
  kaltmiete_neu_cent                    bigint,
  vorauszahlung_betriebskosten_neu_cent bigint,
  vorauszahlung_heizkosten_neu_cent     bigint,

  -- Was das Blatt als bisherigen Betrag nannte. Nicht zum Rechnen, sondern als
  -- Gegenprobe: weicht er von dem ab, was gespeichert war, stimmt etwas nicht —
  -- verlesen, veraltet, oder das falsche Mietverhaeltnis. Die Abweichung wird
  -- gezeigt und nie stillschweigend uebernommen.
  kaltmiete_alt_cent                    bigint,
  vorauszahlung_betriebskosten_alt_cent bigint,
  vorauszahlung_heizkosten_alt_cent     bigint,

  -- Ob der Mieter zugestimmt hat.
  --
  --   nicht_noetig  Der Anlass verlangt keine Zustimmung. Das ist der
  --                 Regelfall: nur die Mieterhoehung auf die ortsuebliche
  --                 Vergleichsmiete (§ 558 BGB) braucht eine. Die Anpassung der
  --                 Vorauszahlung (§ 560 Abs. 4 BGB), die Modernisierung
  --                 (§ 559), die Index- und die Staffelmiete (§§ 557b, 557a)
  --                 wirken durch Erklaerung oder Vereinbarung.
  --   offen         Zustimmung noetig, noch keine Antwort. Die Anpassung gilt
  --                 trotzdem — Entscheidung des Projektinhabers vom 2026-09-19.
  --   erteilt       Der Mieter hat zugestimmt, oder er zahlt seit dem Stichtag
  --                 den neuen Betrag.
  --   verweigert    Er hat nicht zugestimmt. Dann stehen die Stufen auf dem
  --                 alten Betrag oder auf dem, worauf man sich geeinigt hat.
  --
  -- Rechtlich ungeprueft: die Zuordnung Anlass → Zustimmung ist recherchiert,
  -- nicht anwaltlich bestaetigt. Siehe docs/fachwissen/mietanpassung.md.
  zustimmung          text not null default 'nicht_noetig',
  zustimmung_am       date,

  erstellt_am         timestamptz not null default now(),

  constraint ma_anlass_bekannt check (anlass in (
    'mieterhoehung', 'vorauszahlungsanpassung', 'modernisierung',
    'indexmiete', 'staffelmiete', 'sonstiges'
  )),
  constraint ma_zustimmung_bekannt check (zustimmung in (
    'nicht_noetig', 'offen', 'erteilt', 'verweigert'
  )),
  -- Ein Datum gibt es nur zu einer Antwort. "Offen am 3. Maerz" ist keine
  -- Aussage, und "erteilt ohne Tag" waere eine Zustimmung ohne Zeitpunkt.
  constraint ma_datum_nur_mit_antwort check (
    (zustimmung in ('erteilt', 'verweigert') and zustimmung_am is not null)
    or (zustimmung in ('nicht_noetig', 'offen') and zustimmung_am is null)
  ),
  -- Eine Anpassung, die nichts anpasst, ist keine.
  constraint ma_aendert_etwas check (
    kaltmiete_neu_cent is not null
    or vorauszahlung_betriebskosten_neu_cent is not null
    or vorauszahlung_heizkosten_neu_cent is not null
  ),
  -- Betraege sind ganze Cent und nicht negativ. Null bleibt erlaubt: es heisst
  -- "unveraendert".
  constraint ma_betraege_nicht_negativ check (
    coalesce(kaltmiete_neu_cent, 0) >= 0
    and coalesce(vorauszahlung_betriebskosten_neu_cent, 0) >= 0
    and coalesce(vorauszahlung_heizkosten_neu_cent, 0) >= 0
    and coalesce(kaltmiete_alt_cent, 0) >= 0
    and coalesce(vorauszahlung_betriebskosten_alt_cent, 0) >= 0
    and coalesce(vorauszahlung_heizkosten_alt_cent, 0) >= 0
  ),
  -- Zwei Anpassungen desselben Mietverhaeltnisses zum selben Stichtag sind
  -- entweder dasselbe Schreiben zweimal erfasst oder ein Widerspruch. Beides
  -- gehoert dem Vermieter gezeigt und nicht abgelegt.
  constraint ma_je_stichtag_einmal unique (mietverhaeltnis_id, gilt_ab)
);

comment on table mietanpassung is
  'Ein Schreiben, das Miete oder Vorauszahlung ab einem Stichtag aendert. '
  'Traegt die Herkunft, den Anlass und den Stand der Zustimmung; die Betraege '
  'selbst stehen als Stufen in kaltmiete_zeitraum und vorauszahlung_zeitraum '
  'und gelten ab gilt_ab. Siehe ADR 0085 und ADR 0119.';

comment on column mietanpassung.gilt_ab is
  'Stichtag der Anpassung und zugleich der Schluessel zu den Stufen, die sie '
  'angelegt hat: sie beginnen an diesem Tag.';

comment on column mietanpassung.zustimmung is
  'nicht_noetig | offen | erteilt | verweigert. Welcher Anlass eine Zustimmung '
  'verlangt, entscheidet lib/mietanpassung.ts — rechtlich ungeprueft.';


-- Zugriffsregel ---------------------------------------------------------------
--
-- benutzer_id wird direkt mitgefuehrt (ADR 0010). Der Schreibfall prueft das
-- Mietverhaeltnis ausdruecklich, nach ADR 0035: Postgres wertet Fremdschluessel
-- mit umgangener Zugriffsregel aus, und "benutzer_id = auth.uid()" allein
-- hinderte Nutzer B nicht daran, seine Anpassung an ein Mietverhaeltnis von A
-- zu haengen — er saehe es nicht, aber die Zeile stuende da.
--
-- Der Beleg wird nicht mitgeprueft: er darf null sein, und eine Anpassung an
-- einem fremden Beleg waere zwar unsinnig, aber sie aendert nichts an einem
-- fremden Bestand. Das Mietverhaeltnis ist die Grenze, die zaehlt.

alter table mietanpassung enable row level security;

drop policy if exists mietanpassung_eigene on mietanpassung;

create policy mietanpassung_eigene on mietanpassung
  for all
  using (benutzer_id = auth.uid())
  with check (
    benutzer_id = auth.uid()
    and exists (
      select 1 from mietverhaeltnis mv
      where mv.id = mietverhaeltnis_id and mv.benutzer_id = auth.uid()
    )
  );

create index mietanpassung_je_mietverhaeltnis on mietanpassung (mietverhaeltnis_id, gilt_ab);

-- Der Zugriff auf die offenen Punkte im Dashboard fragt genau danach: welche
-- Anpassungen warten noch auf eine Antwort.
create index mietanpassung_offen on mietanpassung (benutzer_id)
  where zustimmung = 'offen';
