-- =============================================================================
-- Die Eigentuemergemeinschaft kennt „noch offen“, und eine Personenzahl weiss,
-- bis wann der Vermieter sie bestaetigt hat. ADR 0337 und ADR 0338, Issues
-- #914 und #915.
--
-- **Die Eigentuemergemeinschaft.** `objekt.ist_weg` kannte nur ja und nein,
-- mit der Vorgabe nein. Wer das Kaestchen in der Vertragspruefung nicht
-- anfasste, stand auf nein, und ein bewusstes Nein liess sich davon nicht
-- unterscheiden. Seit ADR 0337 heisst leer „noch offen“:
--
-- - die Spalte darf leer sein, und ein neues Haus entsteht leer;
-- - im Bestand wird jedes Nein leer (ADR 0337, Punkt 6), jedes Ja bleibt.
--
-- **Die Personenzahl.** Jede Abrechnung, die nach Personen verteilt, fragt
-- einmal, ob die Zahlen fuer ihren Zeitraum stimmen (ADR 0338, Punkt 3). Die
-- Antwort steht an der Stufe: `bestaetigt_bis` ist der letzte Tag, fuer den der
-- Vermieter sie bestaetigt hat. Leer heisst: nie bestaetigt, ein Vorschlag.
-- Jede bestehende Stufe bleibt leer; sie gilt als Vorschlag, bis eine
-- Abrechnung sie bestaetigt (ADR 0338, Folgen).
--
-- Keine neue Tabelle, also keine neue Zugriffsregel nach Regel 6; die
-- bestehenden Regeln an `objekt` und `personenzahl_zeitraum` decken die
-- Spalten.
--
-- AGENTS.md Regel 4: neue Datei, keine Aenderung an einer bestehenden.
-- =============================================================================

alter table objekt
  alter column ist_weg drop not null,
  alter column ist_weg drop default;

update objekt set ist_weg = null where ist_weg = false;

comment on column objekt.ist_weg is
  'Ob das Haus zu einer Eigentuemergemeinschaft gehoert. Leer heisst noch offen, '
  'nie nein (ADR 0337). Gefragt wird bei der Abrechnung, vorgeschlagen nur aus '
  'einer Hausgeldabrechnung.';

alter table personenzahl_zeitraum
  add column bestaetigt_bis date,
  add constraint personenzahl_bestaetigt_ab_beginn
    check (bestaetigt_bis is null or bestaetigt_bis >= gueltig_ab);

comment on column personenzahl_zeitraum.bestaetigt_bis is
  'Der letzte Tag, fuer den der Vermieter diese Zahl in einer Abrechnung '
  'bestaetigt hat (ADR 0338). Leer: nie bestaetigt, ein Vorschlag.';
