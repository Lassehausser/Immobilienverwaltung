-- Die Bezugsgroesse des Hauses steht neben der der Wohnung.
--
-- Migration 0039 hat `eigene_abrechnung_position.bezugsgroesse_text` angelegt,
-- woertlich und nicht gedeutet: "72,50 m2", "3 Personen", "412 kWh". Gemeint
-- ist damit die Groesse **der Wohnung**, an die das Blatt ging.
--
-- Auf dem Blatt steht aber ein Verhaeltnis. Der Pruefbildschirm zeigt es auch
-- so an -- "76,00 m² von 435,00 m²" --, und der Abrechnungsvorschlag liefert
-- beide Haelften getrennt (`bezugsgroesse_einheit_text` und
-- `bezugsgroesse_gesamt_text`). Gespeichert wurde bisher nur eine, und welche
-- das ist, sagte weder Typ noch Kommentar: die Oberflaeche hat sich seit
-- PR #111 fuer die der Wohnung entschieden, als Annahme und nicht als
-- Absprache. Issue #113.
--
-- **Die Haelfte einer Verhaeltnisangabe ist keine halbe Aussage, sondern eine
-- andere.** Wer spaeter nachvollziehen will, wie der Betrag zustande kam,
-- braucht den Nenner -- und der steht auf dem Blatt, er muesste nur nicht
-- weggeworfen werden. Entscheidung des Projektinhabers vom 2026-09-20.
-- → ADR 0146
--
-- **Nullable, und das ist Absicht.** Die Zeilen, die vor dieser Migration
-- entstanden sind, haben die Gesamtgroesse nie gespeichert. Sie nachtraeglich
-- zu erfinden waere schlimmer als sie leer zu lassen: leer heisst "nicht
-- erfasst", ein erfundener Wert saehe von einem abgelesenen nicht zu
-- unterscheiden aus. Dieselbe Begruendung wie bei `groesse_bytes` in
-- Migration 0041.
--
-- Keine neue Tabelle, also keine neue Zugriffsregel: `eigene_abrechnung_position`
-- hat ihre seit 0039, und eine Spalte erbt sie. Regel 6 ist damit erfuellt.

alter table eigene_abrechnung_position
  add column bezugsgroesse_gesamt_text text;

comment on column eigene_abrechnung_position.bezugsgroesse_gesamt_text is
  'Die Bezugsgroesse des ganzen Hauses fuer diese Kostenart, woertlich: '
  '"435,00 m2", "11 Personen". Nicht gedeutet. Zusammen mit '
  'bezugsgroesse_text ergibt sie das Verhaeltnis, das auf dem Blatt steht. '
  'Null heisst: nicht erfasst -- bei Zeilen aus der Zeit vor Migration 0046 '
  'der Normalfall. Siehe ADR 0146.';

comment on column eigene_abrechnung_position.bezugsgroesse_text is
  'Die Bezugsgroesse dieser Wohnung fuer diese Kostenart, woertlich: '
  '"72,50 m2", "3 Personen", "412 kWh". Nicht gedeutet. Der Nenner dazu steht '
  'seit Migration 0046 in bezugsgroesse_gesamt_text.';
