-- =============================================================================
-- Die Extraktion merkt sich, wie sicher jedes Feld zu lesen war
--
-- Nach ADR 0083. Das Modell liest seit ADR 0042 mit Koernung `word`: jedes
-- Wort der Textschicht traegt seine eigene Sicherheit, und zu jedem gedeuteten
-- Feld nennt das Modell den woertlichen Ausschnitt, an dem es den Wert gefunden
-- hat. lib/beleg/verankerung.ts sucht den Ausschnitt im Seitentext und nimmt
-- das schlechteste Wort darin.
--
-- Gerechnet wurde das bisher nur in den Messskripten. Im Produkt gab es fuer
-- keine Dokumentart eine Sicherheit je Feld, obwohl `rohantwort` jedes Wort
-- samt Wert seit Migration 0013 mitbringt. Diese Spalte ist der Ort, an dem
-- das Ergebnis dieser Rechnung stehenbleibt.
--
-- Warum eine eigene Spalte und nicht ein Feld in `vorschlag`: die beiden Zahlen
-- messen Verschiedenes und duerfen nicht verrechnet werden. `konfidenz` aus
-- der Gegenrechnung sagt, ob die Zahlen zusammenpassen; die Verankerung sagt,
-- wie klar die Zeichen zu lesen waren. Ein Betrag kann sauber gelesen und
-- trotzdem aus der falschen Zeile gegriffen sein, und umgekehrt. ADR 0037 und
-- ADR 0042 halten die Trennung fest, und eine gemeinsame Spalte waere der
-- erste Schritt, sie wieder aufzugeben.
--
-- Warum sie nachtraeglich fuellbar bleibt und nicht `not null` ist: es gibt
-- vier Wege, auf denen kein Blatt angesehen wird — eine abgelehnte Datei, eine
-- E-Rechnung aus reinem XML, ein gescheiterter Modellaufruf und ein Blatt, das
-- nur eingeordnet wurde. Dort gibt es keine Seite und keine Woerter. Eine leere
-- Verankerung dorthin zu schreiben hiesse zu behaupten, es sei nachgesehen und
-- nichts gefunden worden.
--
-- Keine neue Tabelle, also keine neue Policy und kein neuer Isolationstest:
-- die Zugriffsregel `beleg_extraktion_eigene` aus Migration 0013 gilt
-- unveraendert auch fuer diese Spalte. Regel 6 ist damit erfuellt, ohne dass
-- etwas dazukommt.
--
-- AGENTS.md Regel 4: Diese Datei aendert 0013 nicht, sie traegt nach.
-- =============================================================================

alter table beleg_extraktion add column verankerung jsonb;

comment on column beleg_extraktion.verankerung is
  'Wie sicher jedes gelesene Feld auf dem Blatt zu lesen war. '
  'Record<Feld, Verankerung> aus lib/beleg/verankerung.ts, Schluessel wie die '
  'Befunde aus lib/beleg/pruefung.ts: lieferant, position.2.betrag, '
  'einheitsbetrag.3. Null, wo kein Fragebogen gelaufen ist. '
  'Steht NEBEN konfidenz und fliesst nicht in sie ein. ADR 0042, ADR 0083.';

-- `vorschlag` traegt seit dieser Aenderung drei moegliche Formen und nicht mehr
-- nur eine.
--
-- Der Kommentar von Migration 0013 sagte `GepruefterBeleg`, und das war die
-- ganze Wahrheit, solange es nur den Rechnungsbogen gab. Seit ADR 0073 liest
-- ein Messdienstpaket und ein Mietvertrag mit eigenem Fragebogen, und ihre
-- Ergebnisse blieben bis heute im Server liegen: die Spalte stand bei ihnen
-- auf null, und die Belegliste zeigte ein richtig gelesenes Paket deshalb als
-- "Zuordnung pruefen" an (Issue #37).
--
-- Welche Form dasteht, sagt das Feld `form` im JSON selbst. Als eigene Spalte
-- muesste dieselbe Auskunft zweimal gepflegt werden — und `beleg.dokumentart`
-- ist bereits die abfragbare dritte Stelle dafuer.
--
-- Eine Spalte je Form ist verworfen: `befunde` und `konfidenz` sind schon
-- heute gemeinsam, ohne nach der Form zu fragen, und jeder vierte Fragebogen
-- braechte sonst eine weitere Migration samt Codestellen mit sich.
comment on column beleg_extraktion.vorschlag is
  'Das geprueffte Ergebnis: GepruefterBeleg, GeprueftesPaket oder '
  'GepruefterMietvertrag aus lib/beleg/pruefung.ts. Welche Form dasteht, sagt '
  'ihr Feld `form`. ADR 0083.';
