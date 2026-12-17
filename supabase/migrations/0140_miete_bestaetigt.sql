-- =============================================================================
-- Die bestaetigte Miete neben der bestaetigten Vorauszahlung. ADR 0399, #702.
--
-- Ohne Bankanbindung fragen die Finanzen nach der gezahlten Miete, je
-- Mietverhaeltnis und Abrechnungsjahr: "vollstaendig gezahlt" oder ein Betrag
-- (ADR 0399, Punkt 2). Gespeichert wird das an derselben Art Zeile wie die
-- Vorauszahlung aus dem Schritt Kosten (`art = 'vermieter_bestaetigt'`,
-- Migration 0021, 0094), mit einer neuen Angabe, wofuer sie steht:
--
--   umfang = 'vorauszahlung'  die Vorauszahlung, bestaetigt im Schritt Kosten.
--                             Jede Zeile von vor dieser Migration.
--   umfang = 'miete'          Kaltmiete und Vorauszahlung zusammen, bestaetigt
--                             in den Finanzen.
--
-- **Zwei Zeilen, nicht eine.** Beide Angaben koennen nebeneinander stehen,
-- jede mit eigenem Betrag; eine Zeile mit zwei Betraegen liesse jeden
-- bisherigen Leser die Miete als Vorauszahlung lesen. Der eindeutige Index
-- aus 0021 gilt deshalb kuenftig je Umfang: eine Vorauszahlung und eine Miete
-- je Mietverhaeltnis und Zeitraumende.
--
-- **"Vollstaendig" als Vermerk**, wie `vorauszahlung_vollstaendig` (0094): es
-- gilt der vereinbarte Betrag, auch nach einer Berichtigung; `betrag_cent`
-- traegt dann nur zur Auskunft das Soll zum Zeitpunkt des Vermerks.
--
-- **`miete_bestaetigt_bis`**, weil im laufenden Abrechnungsjahr nur "bis heute
-- vollstaendig" bestaetigt werden kann (ADR 0399, Punkt 3): der letzte Tag der
-- begonnenen Monate, als der Vermieter bestaetigt hat. `datum` bleibt das
-- Zeitraumende, damit der Index je Jahr eine Zeile haelt. Nach einem
-- vergangenen Jahr ist es dasselbe Datum.
--
-- Keine neue Tabelle, also keine neue Zugriffsregel nach Regel 6: die Spalten
-- stehen unter der Regel, die `zahlung` schon hat (Migration 0059).
--
-- `umfang` ist Text mit Pruefbedingung und kein Aufzaehlungstyp (ADR 0196).
--
-- AGENTS.md Regel 4: neue Datei, keine Aenderung an einer bestehenden. Der
-- Index aus 0021 wird hier ersetzt, nicht dort geaendert.
-- =============================================================================

alter table zahlung
  add column umfang text not null default 'vorauszahlung'
    constraint zahlung_umfang_bekannt check (umfang in ('vorauszahlung', 'miete')),
  add column miete_vollstaendig boolean not null default false,
  add column miete_bestaetigt_bis date;

alter table zahlung add constraint zahlung_umfang_nur_an_der_summe
  check (umfang = 'vorauszahlung' or art = 'vermieter_bestaetigt');

alter table zahlung add constraint zahlung_miete_vollstaendig_nur_an_der_miete
  check (not miete_vollstaendig or umfang = 'miete');

alter table zahlung add constraint zahlung_vorauszahlung_vollstaendig_nicht_an_der_miete
  check (not vorauszahlung_vollstaendig or umfang = 'vorauszahlung');

alter table zahlung add constraint zahlung_miete_bis_genau_an_der_miete
  check ((umfang = 'miete') = (miete_bestaetigt_bis is not null));

alter table zahlung add constraint zahlung_miete_bis_im_zeitraum
  check (miete_bestaetigt_bis is null or miete_bestaetigt_bis <= datum);

drop index zahlung_bestaetigte_summe_einmalig;

create unique index zahlung_bestaetigte_summe_einmalig_je_umfang
  on zahlung (mietverhaeltnis_id, datum, umfang)
  where art = 'vermieter_bestaetigt';

comment on column zahlung.umfang is
  'Wofuer eine vom Vermieter bestaetigte Summe steht: die Vorauszahlung (Schritt Kosten) oder die Miete '
  'aus Kaltmiete und Vorauszahlung (Finanzen). An jeder anderen Zahlung vorauszahlung. ADR 0399.';
comment on column zahlung.miete_vollstaendig is
  'Der Vermieter hat in den Finanzen erklaert, dass die Miete bis miete_bestaetigt_bis vollstaendig gezahlt '
  'wurde. Als eingegangen gilt dann der vereinbarte Betrag. Ueber das ganze Jahr gilt das auch fuer die '
  'Vorauszahlung im Schritt Kosten. ADR 0399.';
comment on column zahlung.miete_bestaetigt_bis is
  'Bis zu welchem Tag die bestaetigte Miete reicht: das Ende der begonnenen Monate beim Bestaetigen, nach '
  'einem vergangenen Jahr das Zeitraumende. Nur an umfang = miete. ADR 0399, Punkt 3.';
