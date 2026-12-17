-- =============================================================================
-- Die Antwort auf die Rueckfrage zur Umlagefaehigkeit liegt an der
-- Kostenposition. ADR 0317, Issue #790.
--
-- Fuehrt der Katalog eine Kostenart auf `klaerung_erforderlich` (Hauswart,
-- Abrechnungsdienst, Wartung der Heizung und weitere, lib/katalog.ts), fragt
-- die Rechnungsseite: umlagefaehig oder nicht? Bis hierher hatte die Antwort
-- keine Spalte (ADR 0086). Gespeichert wurde nur ihre Wirkung: „nicht
-- umlagefaehig“ setzte den Schluessel, „umlagefaehig“ hinterliess nichts. Ein
-- bestaetigter Beleg stand deshalb fuer immer als offen da, und beim naechsten
-- Oeffnen wurde dieselbe Frage noch einmal gestellt (Issue #790).
--
-- **`klaerung_antwort`**: was der Vermieter geantwortet hat. Zwei Werte:
--
--   umlagefaehig         die Kosten duerfen auf die Mieter verteilt werden
--   nicht_umlagefaehig   sie bleiben beim Vermieter
--
-- Leer heisst: keine Rueckfrage, oder nicht beantwortet. Beim Bestaetigen
-- verlangt der Server die Antwort fuer jede Kostenart mit Klaerungsbedarf
-- (lib/server/bestaetigen.ts); leer bleibt sie danach nur bei einer Kostenart
-- ohne Rueckfrage und an Zeilen, die vor dieser Migration bestaetigt wurden.
--
-- **Text mit Bedingung und kein Enum**, wie `schluessel_herkunft` aus 0078:
-- zwei Werte, die nur hier gelten.
--
-- **Die Antwort und der Schluessel widersprechen sich nicht.** Wer „nicht
-- umlagefaehig“ geantwortet hat, dessen Zeile steht auf dem Schluessel
-- `nicht_umlagefaehig`. Die Bedingung haelt das auch gegen einen leeren
-- Schluessel: `is not distinct from` statt `=`, sonst liesse null sie still
-- durch. Wird der Schluessel spaeter geaendert (`aenderePosition`), zieht der
-- Server die Antwort im selben Schreiben nach.
--
-- **Kein Nachtragen des Bestands.** Aus der Wirkung waere nur „nicht
-- umlagefaehig“ eindeutig abzulesen; „umlagefaehig“ und „nicht beantwortet“
-- hinterliessen dasselbe. Lasse am 2026-10-07: das Testkonto wird ohnehin
-- geleert.
--
-- Keine neue Tabelle, also keine neue Zugriffsregel und kein neuer
-- Isolationstest: `kostenposition_eigene` (Migration 0059) gilt je Zeile und
-- deckt die neue Spalte. Regel 6 ist damit erfuellt.
--
-- AGENTS.md Regel 4: neue Datei, keine Aenderung an einer bestehenden.
-- =============================================================================

alter table kostenposition
  add column klaerung_antwort text;

alter table kostenposition
  add constraint kp_klaerung_antwort_bekannt
    check (klaerung_antwort is null or klaerung_antwort in ('umlagefaehig', 'nicht_umlagefaehig')),
  add constraint kp_nicht_umlagefaehig_bleibt_beim_vermieter
    check (klaerung_antwort is distinct from 'nicht_umlagefaehig'
      or umlageschluessel is not distinct from 'nicht_umlagefaehig');

comment on column kostenposition.klaerung_antwort is
  'Die Antwort des Vermieters auf die Rueckfrage zur Umlagefaehigkeit einer Kostenart mit '
  'Klaerungsbedarf: umlagefaehig oder nicht_umlagefaehig. Null: keine Rueckfrage, oder vor '
  'Migration 0100 bestaetigt. Bei nicht_umlagefaehig steht der Schluessel auf '
  'nicht_umlagefaehig. ADR 0317.';
