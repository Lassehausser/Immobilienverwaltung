-- =============================================================================
-- Die gelesene Rohfassung bekommt einen Ort
--
-- Nach ADR 0089. Bis heute stand sie nur in `rohantwort.documentAnnotation`,
-- also in der unveraenderten Antwort des Anbieters. ADR 0088 hat das
-- ausdruecklich so entschieden: eine zweite Spalte waere dieselbe Auskunft an
-- einem zweiten Ort.
--
-- Fuer ein einzelnes Blatt stimmt das weiterhin. Fuer ein **mehrseitiges
-- Dokument** stimmt es nicht: dessen vereinigte Lesung kommt von keinem
-- Aufruf, sie entsteht aus `verschmelzeSeiten` ueber die Lesungen aller
-- Blaetter. Die Zeile am Kopf traegt deshalb `rohantwort: null`, und damit war
-- die vereinigte Rohfassung nirgends abgelegt.
--
-- Aufgefallen beim Bauen des Vertragsvorschlags: die geprueffte Fassung eines
-- Mietvertrags fuehrt Betraege, Flaechen und Daten, aber **nicht** die
-- Anschrift, die Lage der Wohnung, die IBAN oder die Personenzahl. Die stehen
-- allein in der Rohfassung. Bei einem einseitigen Vertrag waren sie da, bei
-- einem elfseitigen nicht — und der elfseitige ist der Normalfall.
--
-- Die Spalte traegt jetzt in **jeder** Zeile, was gelesen wurde: beim
-- einzelnen Blatt dasselbe wie in der Rohantwort, beim Kopf eines Dokuments
-- die vereinigte Fassung. Wer die Rohfassung braucht, liest eine Spalte und
-- muss nicht wissen, welcher Fall vorliegt.
--
-- Keine neue Tabelle, keine neue Regel: `beleg_extraktion_eigene` aus 0013
-- gilt unveraendert.
--
-- AGENTS.md Regel 4: Diese Datei aendert 0013 und 0032 nicht, sie traegt nach.
-- =============================================================================

alter table beleg_extraktion add column gelesen jsonb;

comment on column beleg_extraktion.gelesen is
  'Was gelesen wurde, in der Rohform des Fragebogens — vor der Gegenrechnung. '
  'Bei einem einzelnen Blatt dasselbe wie rohantwort.documentAnnotation, beim '
  'Kopf eines mehrseitigen Dokuments die aus allen Blaettern vereinigte '
  'Fassung (ADR 0088). Sie traegt die Felder, die das geprueffte Ergebnis '
  'nicht fuehrt: Anschrift, Lage der Wohnung, IBAN, Personenzahl. ADR 0089.';
