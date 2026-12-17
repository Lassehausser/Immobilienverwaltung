-- =============================================================================
-- "Vollstaendig gezahlt" als Vermerk an der bestaetigten Summe. ADR 0303, #719.
--
-- Die Abrechnung zieht seit ADR 0303 die geleistete Vorauszahlung ab. Als
-- geleistet gilt, was der Vermieter je Mietverhaeltnis und Zeitraum angibt:
-- einen Betrag, oder "vollstaendig gezahlt".
--
-- **Ein Vermerk und kein Betrag.** "Vollstaendig" heisst: gezahlt wurde, was
-- vereinbart war. Wird die Vorauszahlung im Vertrag spaeter berichtigt, gilt
-- der berichtigte Betrag, ohne dass der Vermieter neu bestaetigt. Eine fest
-- eingetragene Zahl erzeugte dann einen Rueckstand, den es nicht gibt.
--
-- **An der Zeile, die es schon gibt**: die bestaetigte Summe des Zeitraums
-- (`art = 'vermieter_bestaetigt'`, eine je Mietverhaeltnis und Zeitraumende,
-- Migration 0021). `betrag_cent` traegt dann den vereinbarten Betrag zum
-- Zeitpunkt des Vermerks, nur zur Auskunft; gerechnet wird mit dem
-- vereinbarten Betrag von heute. Eine eigene Tabelle braeuchte eine eigene
-- Zugriffsregel und haette dieselbe Eindeutigkeit noch einmal.
--
-- Nur an der bestaetigten Summe: eine Einzelzahlung vom Konto ist ein
-- Betrag und nie ein Vermerk.
-- =============================================================================

alter table zahlung add column vorauszahlung_vollstaendig boolean not null default false;

alter table zahlung add constraint zahlung_vollstaendig_nur_an_der_summe
  check (not vorauszahlung_vollstaendig or art = 'vermieter_bestaetigt');

comment on column zahlung.vorauszahlung_vollstaendig is
  'Der Vermieter hat erklaert, dass die Vorauszahlung des Zeitraums vollstaendig gezahlt wurde. '
  'Als geleistet gilt dann der vereinbarte Betrag, auch nach einer Berichtigung. ADR 0303.';
