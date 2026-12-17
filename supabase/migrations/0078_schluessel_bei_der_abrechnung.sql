-- =============================================================================
-- Der Verteilerschluessel wird bei der Abrechnung festgelegt, nicht beim
-- Pruefen der Rechnung. ADR 0254, Issue #581.
--
-- Bis hierher war `kostenposition.umlageschluessel` seit Migration 0001
-- `not null`: eine bestaetigte Rechnung trug an jeder Position einen Schluessel,
-- und `bestaetigeBeleg` verlangte ihn. Seit ADR 0254 ist er beim Bestaetigen
-- freiwillig. Eine Position ohne Schluessel ist gueltig; sie haelt erst die
-- Abrechnung an (Hindernis `kein_schluessel`, lib/server/abrechnung.ts), und
-- dort legt der Vermieter ihn in der gesammelten Durchsicht fest.
--
-- **Drei Aenderungen an einer bestehenden Tabelle, keine neue.**
--
--   umlageschluessel            darf null sein: noch nicht festgelegt.
--
--   schluessel_herkunft         Woher der Schluessel stammt. Zwei Werte:
--                                 eigene_abrechnung  stimmt mit der Vorbelegung
--                                                    aus der alten Abrechnung
--                                                    des Objekts ueberein; gilt
--                                                    erst nach der Durchsicht
--                                 vermieter          vom Vermieter gewaehlt,
--                                                    auch ueber den Knopf
--                                                    "Unser Vorschlag"
--                               Null genau dann, wenn kein Schluessel da ist.
--
--   schluessel_durchgesehen_am  Wann der Vermieter den Schluessel in der
--                               Durchsicht der Abrechnung bestaetigt hat. Null:
--                               nicht durchgesehen. Ein Schluessel aus der alten
--                               Abrechnung haelt die Abrechnung an, solange
--                               hier nichts steht.
--
-- **Warum Spalten und nicht abgeleitet.** Ob ein Schluessel aus der alten
-- Abrechnung stammt, liesse sich beim Rechnen nur raten: der Vergleich mit der
-- heutigen Vorbelegung aendert sich mit jeder neu hochgeladenen Abrechnung,
-- und ob er durchgesehen ist, steht nirgends sonst. Die Herkunft wird beim
-- Bestaetigen einmal bestimmt und bleibt; aendert der Vermieter den Schluessel,
-- setzt derselbe Weg sie auf `vermieter` (lib/server/bestaetigen.ts).
--
-- **Der Bestand** traegt durchweg einen Schluessel, den der Vermieter beim
-- Bestaetigen selbst gesetzt hat: vor dieser Migration war er Pflicht, und
-- vorbelegt wurde hoechstens aus der bestaetigten Praxis (ADR 0097), nie aus
-- einer alten Abrechnung. Er bekommt `vermieter` und haelt nichts an.
--
-- **Die Vorgabe `vermieter`** fuellt den Bestand und haelt jeden Schreibweg
-- lauffaehig, der die Spalte nicht kennt -- dasselbe Muster wie `herkunft`
-- in Migration 0068. Wer eine Zeile ohne Schluessel anlegt, setzt die
-- Herkunft ausdruecklich auf null; sonst weist die Bedingung unten ab.
-- Der Preis: ein kuenftiger Schreibweg, der einen Schluessel aus der alten
-- Abrechnung anlegt und die Spalte vergisst, fuehrt ihn als gewaehlt. Heute
-- legt nur `bestaetigeBeleg` Zeilen an, und der setzt sie.
--
-- **Die Bedingung an der Direktzuordnung** aus 0001 laesst null durch:
-- `(null = 'direktzuordnung') = (einheit_id is not null)` ist null und damit
-- erfuellt. Die zweite Bedingung unten schliesst die Luecke: ohne Schluessel
-- keine Wohnung.
--
-- Keine neue Tabelle, also keine neue Zugriffsregel und kein neuer
-- Isolationstest: `kostenposition_eigene` (Migration 0059) gilt je Zeile und
-- deckt die neuen Spalten. Regel 6 ist damit erfuellt.
--
-- AGENTS.md Regel 4: neue Datei, keine Aenderung an einer bestehenden.
-- =============================================================================

alter table kostenposition
  alter column umlageschluessel drop not null;

alter table kostenposition
  add column schluessel_herkunft text default 'vermieter',
  add column schluessel_durchgesehen_am timestamptz;

alter table kostenposition
  add constraint kp_schluessel_herkunft_bekannt
    check (schluessel_herkunft is null or schluessel_herkunft in ('eigene_abrechnung', 'vermieter')),
  add constraint kp_herkunft_genau_mit_schluessel
    check ((umlageschluessel is null) = (schluessel_herkunft is null)),
  add constraint kp_ohne_schluessel_ohne_einheit
    check (umlageschluessel is not null or einheit_id is null),
  add constraint kp_durchgesehen_nur_mit_schluessel
    check (umlageschluessel is not null or schluessel_durchgesehen_am is null);

comment on column kostenposition.umlageschluessel is
  'Wie die Kosten verteilt werden. Null: noch nicht festgelegt; die Abrechnung haelt dann '
  'an (kein_schluessel). Beim Bestaetigen der Rechnung freiwillig seit ADR 0254.';

comment on column kostenposition.schluessel_herkunft is
  'Woher der Schluessel stammt: eigene_abrechnung (stimmt mit der Vorbelegung aus der alten '
  'Abrechnung des Objekts ueberein, gilt erst nach der Durchsicht) oder vermieter. Null genau '
  'dann, wenn kein Schluessel da ist. ADR 0254.';

comment on column kostenposition.schluessel_durchgesehen_am is
  'Wann der Vermieter den Schluessel in der Durchsicht der Abrechnung bestaetigt hat. Null: '
  'nicht durchgesehen. ADR 0254.';
