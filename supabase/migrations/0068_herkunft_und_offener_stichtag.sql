-- =============================================================================
-- Woher eine Mietstufe stammt, und ein Stichtag, den niemand kennt. ADR 0236,
-- Issue #523.
--
-- Eine Stufe der Kaltmiete oder der Vorauszahlung trug bis hierher Betrag,
-- Stichtag und das Datum, an dem sie eingetragen wurde -- aber nicht, woher der
-- Betrag kam. Ueberschrieb der Vermieter beim Einrichten die gelesene Miete
-- mit der heutigen, galt die heutige still seit dem Einzug. Bei der
-- Vorauszahlung macht das die Abrechnung falsch: der Rechenkern zieht die
-- vereinbarte Vorauszahlung je Stichtag ab.
--
-- **Drei Spalten je Reihe, an beiden Reihen gleich.**
--
--   herkunft                 Eine von vier (ADR 0236, Punkt 4):
--                              vertrag     laut Vertrag
--                              lesefehler  als Lesefehler korrigiert
--                              schreiben   laut Mieterhoehung vom ...
--                              hand        von Hand eingetragen am ...
--                            Das Datum des Schreibens steht an der
--                            Mietanpassung zum selben Stichtag und wird nicht
--                            verdoppelt.
--
--   herkunft_am              Der Tag, an dem die Herkunft gesetzt wurde. Fuer
--                            "von Hand eingetragen am": aendert der Vermieter
--                            den Betrag einer Stufe in der Mietermaske, bleibt
--                            die Zeile dieselbe (ADR 0191) und mit ihr
--                            `erstellt_am`. Dieser Tag rueckt nach.
--
--   gueltig_ab_fruehestens   Der Stichtag ist unbekannt ("weiss ich nicht",
--                            ADR 0236). Dann steht die Stufe am spaetesten
--                            moeglichen Tag, in `gueltig_ab`, und hier der
--                            frueheste. Null heisst: der Stichtag ist bekannt.
--
-- **Warum nicht abgeleitet** (Kandidat b im offenen Punkt der ADR): aus Beginn,
-- Feldabgleich und Mietanpassung liesse sich die Herkunft fast immer
-- zurueckrechnen -- nur nicht, wenn der Vermieter den Betrag einer Vertragsstufe
-- spaeter in der Mietermaske aendert. Dann hiesse sie weiter "laut Vertrag".
-- Eine Spalte kann das nicht falsch sagen, weil der Weg, der den Betrag
-- aendert, sie mitsetzt (lib/server/reihe.ts).
--
-- **Warum der unbekannte Stichtag an der Stufe steht und nicht an der
-- Mietanpassung.** Kaltmiete und Vorauszahlung mit unbekanntem Stichtag stehen
-- beide am selben spaetesten Tag und damit in einer Anpassung
-- (`ma_je_stichtag_eine_geltende`, Migration 0054). Die Abrechnung fragt aber
-- nur nach der Vorauszahlung, und ihre Antwort engt nur deren Spanne ein. An
-- der Anpassung stuenden beide auf einer Spanne.
--
-- **Der Rechenkern bleibt unberuehrt** (Regel 2). Er bekommt weiter Stufen
-- mit einem Datum. Eine Spanne erreicht ihn nicht: faellt sie in einen
-- abgerechneten Zeitraum, haelt die Abrechnung vorher an und fragt
-- (`vorauszahlung_stichtag_offen`, lib/server/abrechnung.ts).
--
-- **Nachtrag fuer den Bestand**, nach denselben Regeln, mit denen der Server
-- sie ab jetzt setzt: eine Stufe zum Stichtag einer geltenden Mietanpassung
-- stammt aus deren Schreiben oder von Hand; die erste Stufe eines
-- Mietverhaeltnisses, das aus einem Vertrag entstanden ist, laut Vertrag;
-- alles andere von Hand. "Als Lesefehler korrigiert" wird nicht nachgetragen:
-- gefragt wurde bisher nie, und ein Feldabgleich mit `korrigiert` sagt nur,
-- dass ueberschrieben wurde, nicht warum.
--
-- Keine neue Tabelle, also keine neue Zugriffsregel: `vz_eigene` und
-- `km_eigene` (Migration 0059) gelten je Zeile und decken die neuen Spalten.
-- Die Vorgabe `hand` haelt jeden Schreibweg lauffaehig, der die Spalte nicht
-- kennt -- und von Hand ist, was ohne Vertrag und ohne Schreiben entsteht.
--
-- AGENTS.md Regel 4: neue Datei, keine Aenderung an einer bestehenden.
-- =============================================================================

alter table kaltmiete_zeitraum
  add column herkunft text not null default 'hand'
    constraint km_herkunft_bekannt check (herkunft in ('vertrag', 'lesefehler', 'schreiben', 'hand')),
  add column herkunft_am date not null default current_date,
  add column gueltig_ab_fruehestens date,
  add constraint km_fruehestens_vor_stichtag
    check (gueltig_ab_fruehestens is null or gueltig_ab_fruehestens < gueltig_ab);

alter table vorauszahlung_zeitraum
  add column herkunft text not null default 'hand'
    constraint vz_herkunft_bekannt check (herkunft in ('vertrag', 'lesefehler', 'schreiben', 'hand')),
  add column herkunft_am date not null default current_date,
  add column gueltig_ab_fruehestens date,
  add constraint vz_fruehestens_vor_stichtag
    check (gueltig_ab_fruehestens is null or gueltig_ab_fruehestens < gueltig_ab);


-- Nachtrag ------------------------------------------------------------------
--
-- Zuerst der Tag: bei allem, was nicht aus einer Anpassung stammt, der Tag des
-- Eintragens. Dann die Vertragsstufen, zuletzt die Stufen einer Anpassung;
-- sie gehen vor. Am Beginn steht keine, weil eine Anpassung nach dem Beginn
-- gilt (`bestaetigungsmaengel`, lib/server/vertragsanpassungen.ts).

update kaltmiete_zeitraum set herkunft_am = erstellt_am::date;
update vorauszahlung_zeitraum set herkunft_am = erstellt_am::date;

update kaltmiete_zeitraum s set herkunft = 'vertrag'
  from mietverhaeltnis mv
  where mv.id = s.mietverhaeltnis_id and mv.beleg_id is not null and s.gueltig_ab = mv.beginn;
update vorauszahlung_zeitraum s set herkunft = 'vertrag'
  from mietverhaeltnis mv
  where mv.id = s.mietverhaeltnis_id and mv.beleg_id is not null and s.gueltig_ab = mv.beginn;

update kaltmiete_zeitraum s
  set herkunft = case when ma.beleg_id is null then 'hand' else 'schreiben' end,
      herkunft_am = ma.erstellt_am::date
  from mietanpassung ma
  where ma.mietverhaeltnis_id = s.mietverhaeltnis_id and ma.gilt_ab = s.gueltig_ab
    and ma.ausgang = 'gilt' and ma.kaltmiete_neu_cent is not null;
update vorauszahlung_zeitraum s
  set herkunft = case when ma.beleg_id is null then 'hand' else 'schreiben' end,
      herkunft_am = ma.erstellt_am::date
  from mietanpassung ma
  where ma.mietverhaeltnis_id = s.mietverhaeltnis_id and ma.gilt_ab = s.gueltig_ab
    and ma.ausgang = 'gilt'
    and (ma.vorauszahlung_betriebskosten_neu_cent is not null or ma.vorauszahlung_heizkosten_neu_cent is not null);


comment on column kaltmiete_zeitraum.herkunft is
  'Woher der Betrag stammt: vertrag, lesefehler (beim Einrichten als Lesefehler '
  'korrigiert), schreiben (Mietanpassung mit Beleg zum selben Stichtag) oder hand. '
  'ADR 0236';
comment on column kaltmiete_zeitraum.herkunft_am is
  'Der Tag, an dem die Herkunft gesetzt wurde; fuer "von Hand eingetragen am". ADR 0236';
comment on column kaltmiete_zeitraum.gueltig_ab_fruehestens is
  'Nur bei unbekanntem Stichtag: der frueheste moegliche Tag. gueltig_ab ist dann '
  'der spaeteste und der, mit dem gerechnet wird. Null: Stichtag bekannt. ADR 0236';
comment on column vorauszahlung_zeitraum.herkunft is
  'Woher der Betrag stammt: vertrag, lesefehler (beim Einrichten als Lesefehler '
  'korrigiert), schreiben (Mietanpassung mit Beleg zum selben Stichtag) oder hand. '
  'ADR 0236';
comment on column vorauszahlung_zeitraum.herkunft_am is
  'Der Tag, an dem die Herkunft gesetzt wurde; fuer "von Hand eingetragen am". ADR 0236';
comment on column vorauszahlung_zeitraum.gueltig_ab_fruehestens is
  'Nur bei unbekanntem Stichtag: der frueheste moegliche Tag. gueltig_ab ist dann '
  'der spaeteste und der, mit dem gerechnet wird. Faellt die Spanne in einen '
  'abgerechneten Zeitraum, fragt die Abrechnung vorher. Null: Stichtag bekannt. ADR 0236';
