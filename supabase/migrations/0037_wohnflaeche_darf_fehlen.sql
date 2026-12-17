-- =============================================================================
-- Eine Wohnung darf ohne Wohnflaeche entstehen
--
-- Nach ADR 0090. Migration 0001 hat `einheit.wohnflaeche_m2` als `not null`
-- angelegt, und die Vollstaendigkeitspruefung des Mietvertrags fuehrte sie als
-- Pflichtfeld. Beides zusammen heisst: ohne Quadratmeter kein Mietverhaeltnis.
--
-- Gemessen am 2026-09-11 an einem echten Vertrag: **der verbreitete Vordruck
-- des Verlags fuer Hausbesitzer fragt die Wohnflaeche gar nicht ab.** Er fragt
-- Zimmerzahl, Kueche, Bad und Balkon. Auf Seite 1 steht keine einzige
-- Quadratmeterangabe, und das ist kein Mangel dieses Vertrags, sondern die
-- Form des Formulars.
--
-- Entscheidung von Lasse am 2026-09-11: die Zahl kommt dann aus einer
-- frueheren Betriebskostenabrechnung, und steht sie auch dort nicht, wird sie
-- spaetestens beim Erstellen der neuen Abrechnung verlangt.
--
-- Damit wandert die Pflicht dorthin, wo sie wirkt. Sie ist nicht weg: wer nach
-- Wohnflaeche verteilt, braucht sie, und `lib/server/abrechnung.ts` weist das
-- Rechnen mit dem Grund `keine_wohnflaeche` ab. Sie ist nur nicht mehr die
-- Bedingung dafuer, dass eine Wohnung ueberhaupt angelegt werden darf.
--
-- Ohne diese Migration waere der Pruefbildschirm aus Issue #40 nicht baubar:
-- er nimmt die gelesenen Werte eines Vertrags und legt daraus eine Wohnung an,
-- und genau dieser Vertrag traegt keine Flaeche.
--
-- AGENTS.md Regel 4: Diese Datei aendert 0001 nicht, sie traegt nach.
-- =============================================================================

alter table einheit alter column wohnflaeche_m2 drop not null;

comment on column einheit.wohnflaeche_m2 is
  'Die Wohnflaeche in Quadratmetern. Darf seit ADR 0090 fehlen: viele '
  'Mietvertraege nennen sie nicht, und eine Wohnung ohne sie ist trotzdem eine '
  'Wohnung. Gebraucht wird sie beim Rechnen, und dort wird sie verlangt — wer '
  'nach Wohnflaeche verteilt, bekommt ohne sie den Grund keine_wohnflaeche '
  'statt einer Abrechnung, in der jede Wohnung null Euro traegt.';
