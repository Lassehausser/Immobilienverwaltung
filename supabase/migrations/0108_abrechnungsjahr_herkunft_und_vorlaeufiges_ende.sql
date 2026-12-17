-- =============================================================================
-- Woher das Abrechnungsjahr eines Hauses kommt, und ob das Ende eines
-- Mietverhaeltnisses nur vorlaeufig ist. ADR 0335 und ADR 0336, Issues #919
-- und #913.
--
-- **Das Abrechnungsjahr.** Der Server traegt den Beginn des Wirtschaftsjahres
-- aus den eigenen Abrechnungen eines Hauses ein, aber nie ueber einen, den der
-- Vermieter von Hand gesetzt hat (ADR 0335, Punkt 1). Dafuer muss das Haus
-- wissen, woher sein Beginn stammt:
--
-- - `vorgabe`: das Kalenderjahr, mit dem jedes Haus entsteht (ADR 0166);
-- - `abrechnung`: aus den eigenen Abrechnungen eingetragen;
-- - `hand`: vom Vermieter im Objektformular gesetzt.
--
-- Im Bestand gilt jeder andere Beginn als der 01.01. als von Hand gesetzt:
-- keiner der heutigen Wege setzt ihn sonst. Ein von Hand gewaehlter 01.01.
-- laesst sich von der Vorgabe nicht unterscheiden und gilt als Vorgabe.
--
-- **Das vorlaeufige Ende.** Ein Vormieter wird als beendetes Mietverhaeltnis
-- uebernommen, auch wenn sein Auszugstag unbekannt ist (ADR 0336, Punkt 4).
-- Sein Ende steht dann auf dem spaetesten moeglichen Tag, damit er sich mit
-- dem Nachfolger nicht ueberschneidet, und ist als vorlaeufig gekennzeichnet.
-- Die Abrechnung fragt nach dem Tag, wenn sie ihn braucht (Punkt 5). Ein
-- vorlaeufiges Ende ohne Ende gibt es nicht.
--
-- Keine neue Tabelle, also keine neue Zugriffsregel nach Regel 6; die
-- bestehenden Regeln an `objekt` und `mietverhaeltnis` decken die Spalten.
--
-- AGENTS.md Regel 4: neue Datei, keine Aenderung an einer bestehenden.
-- =============================================================================

alter table objekt
  add column wirtschaftsjahr_herkunft text not null default 'vorgabe'
    constraint objekt_wirtschaftsjahr_herkunft_bekannt
      check (wirtschaftsjahr_herkunft in ('vorgabe', 'abrechnung', 'hand'));

comment on column objekt.wirtschaftsjahr_herkunft is
  'Woher der Beginn des Wirtschaftsjahres stammt: vorgabe (Kalenderjahr), '
  'abrechnung (aus den eigenen Abrechnungen, ADR 0335) oder hand. Ein Beginn '
  'von Hand wird nie ueberschrieben.';

update objekt
  set wirtschaftsjahr_herkunft = 'hand'
  where not (wirtschaftsjahr_beginn_monat = 1 and wirtschaftsjahr_beginn_tag = 1);

alter table mietverhaeltnis
  add column ende_vorlaeufig boolean not null default false,
  add constraint mietverhaeltnis_vorlaeufiges_ende_hat_ende
    check (not ende_vorlaeufig or ende is not null);

comment on column mietverhaeltnis.ende_vorlaeufig is
  'Das Ende ist der spaetestmoegliche Tag, nicht der bekannte Auszugstag '
  '(ADR 0336). Die Abrechnung fragt danach, wenn die Mietzeit ihren Zeitraum '
  'beruehrt.';
