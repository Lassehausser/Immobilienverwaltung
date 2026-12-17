-- =============================================================================
-- Die Umlagepraxis und die gelesene eigene Abrechnung
--
-- Nach ADR 0099, und sie traegt ADR 0097 und ADR 0098.
--
-- Der Zweck in einem Satz: der Verteilerschluessel, den der Vermieter im
-- Vorjahr tatsaechlich benutzt hat, bekommt einen Ort, an dem er die Loeschung
-- eines Belegs ueberlebt und beim naechsten Lauf wieder angewandt werden kann.
--
-- Drei Tabellen, und der Schnitt zwischen ihnen verlaeuft danach, WANN eine
-- Zeile entsteht:
--
--   Bis zur Bestaetigung lebt alles in beleg_extraktion, als jsonb. Mit der
--   Bestaetigung entstehen diese Zeilen. Es gibt zu keinem Zeitpunkt zwei
--   Quellen fuer dieselbe Aussage.
--
-- Das ist keine Feinheit, sondern die tragende Bedingung aus ADR 0097. Entstuende
-- eine Zeile in `umlagepraxis` schon beim Auslesen, belegte eine Modelllesung
-- das Feld vor — und genau das hat ADR 0021 beendet. Die Bedingung laesst sich
-- hier nicht erzwingen; sie steht im Servercode und in den Tests dazu.
--
-- Was hier ausdruecklich NICHT entsteht: eine Kostenzeile. Aus einer eigenen
-- Abrechnung darf nie eine werden — im gemessenen Bestand trug sie 345,20 Euro
-- Heizungswartung und 382,03 Euro Gebaeudeversicherung, die beide zusaetzlich
-- als Eingangsrechnung vorliegen. Die Sperre dagegen haengt an der Kategorie
-- `sperrfach` in lib/beleg/feldverzeichnis.ts und nicht an diesem Schema.
-- Siehe ADR 0040 und ADR 0078.
--
-- Kein jsonb in diesen drei Tabellen. Das naheliegende Vorbild waere
-- abrechnung.ergebnis_snapshot, und es traegt nicht: jenes friert ein
-- Ausgangsdokument ein, das nie wieder abgefragt wird. Hier ist es umgekehrt —
-- dieselbe Kostenart wird ueber sechs Blaetter verglichen, um einen Widerspruch
-- zu finden, und ueber Jahre, um einen Wechsel zu finden.
--
-- AGENTS.md Regel 1: Betraege sind Integer in Cent.
-- AGENTS.md Regel 4: neue Datei, keine Aenderung an einer bestehenden.
-- AGENTS.md Regel 6: Regel und Isolationstest im selben Commit. Der Test steht
-- in tests/isolation.test.ts und deckt alle drei Tabellen ab, mit vierzehn
-- Faellen.
-- =============================================================================


-- 1. Die Entscheidung ---------------------------------------------------------
--
-- Eine Zeile sagt: fuer dieses Haus, diese Kostenart und ab diesem Jahr gilt
-- dieser Schluessel, und zwar weil der Vermieter es so bestaetigt hat.
--
-- `gilt_ab_jahr` gehoert in den Eindeutigkeitsschluessel und ist keine Zugabe.
-- Eine Zeile je (Haus, Kostenart) waere kleiner und machte jede Aenderung zu
-- einem Ueberschreiben — und damit verschwaende genau die Tatsache, auf die es
-- ankommt: DASS der Schluessel gewechselt hat. Ein Wechsel ist gegenueber dem
-- Mieter begruendungspflichtig (docs/fachwissen/umlage.md nennt dazu
-- BGH VIII ZR 159/05, Pruefstatus ungeprueft). Mit dem Jahr im Schluessel ist
-- der Wechsel ein Vergleich zweier Zeilen, ohne zweite Tabelle und ohne eine
-- Spalte fuer den Vorgaenger.
--
-- Die geltende Praxis fuer ein Jahr J ist die Zeile mit dem groessten
-- gilt_ab_jahr, das nicht ueber J liegt. Kein Enddatum: ein Ende entstuende
-- immer erst durch die naechste Zeile und waere damit dieselbe Auskunft ein
-- zweites Mal.
--
-- Warum eine Jahreszahl und kein Zeitraum: das Wirtschaftsjahr eines Hauses
-- steht mit Monat und Tag an `objekt`, und zwei Orte fuer dieselbe Angabe
-- laufen auseinander. Dieselbe Wahl hat abrechnung_pruefung in 0020 getroffen.
--
-- `begruendung` ist not null und darf nicht leer sein. Das ist die Umsetzung
-- der Anforderung, dass auch ein "habe ich gelesen, ich mache es weiter so"
-- eine bewusste Handlung mit Begruendung ist. Auf Datenbankebene erzwungen und
-- nicht in der Anwendung: eine Anwendung vergisst es an der zweiten Stelle.
--
-- `quelle_beleg_id` ist der Weg zum alten Blatt, den die Oberflaeche anzeigt.
-- on delete set null, und das ist die Antwort auf "ueberlebt das Loeschen eines
-- Belegs": die Entscheidung bleibt, der Zeiger faellt weg. Sie wurde vom
-- Vermieter getroffen und nicht vom Beleg.
--
-- `grundanteil_hundertstel` traegt den geteilten Schluessel, soweit er
-- darstellbar ist: 30 Prozent stehen als 3000. Wo er es nicht ist, bleibt das
-- Feld null und die Kostenart gilt als auffaellig — siehe ADR 0101, offen.

create table umlagepraxis (
  id                      uuid primary key default gen_random_uuid(),
  benutzer_id             uuid not null references profil(id) on delete cascade,
  objekt_id               uuid not null references objekt(id) on delete cascade,
  kostenart_id            uuid not null references kostenart(id),

  gilt_ab_jahr            integer not null,
  schluessel              umlageschluessel not null,
  grundanteil_hundertstel integer,

  -- Woher die Entscheidung stammt. Bewusst eine Textspalte mit Bedingung und
  -- kein Enum: ein Enum waechst nur ueber eine Migration, und diese Liste ist
  -- noch nicht ausgereizt.
  herkunft                text not null,

  quelle_beleg_id         uuid references beleg(id) on delete set null,
  begruendung             text not null,
  bestaetigt_am           timestamptz not null default now(),

  constraint up_je_jahr_einmal unique (objekt_id, kostenart_id, gilt_ab_jahr),
  constraint up_herkunft_bekannt check (
    herkunft in ('eigene_abrechnung', 'vorjahr', 'katalog', 'vermieter')
  ),
  constraint up_jahr_plausibel check (gilt_ab_jahr between 1900 and 2200),
  constraint up_grundanteil_in_spanne check (
    grundanteil_hundertstel is null
    or grundanteil_hundertstel between 0 and 10000
  ),
  constraint up_begruendung_nicht_leer check (btrim(begruendung) <> '')
);

comment on table umlagepraxis is
  'Der vom Vermieter bestaetigte Verteilerschluessel je Haus, Kostenart und Jahr. '
  'Entsteht ausschliesslich durch eine Bestaetigungshandlung, nie durch das '
  'Auslesen eines Belegs (ADR 0097).';

comment on column umlagepraxis.gilt_ab_jahr is
  'Teil des Eindeutigkeitsschluessels. Die geltende Praxis fuer ein Jahr ist die '
  'Zeile mit dem groessten gilt_ab_jahr, das nicht darueber liegt.';

comment on column umlagepraxis.begruendung is
  'Warum dieser Schluessel. Auch "unveraendert uebernommen" ist eine Begruendung; '
  'leer ist keine.';

create index on umlagepraxis (objekt_id, kostenart_id);
create index on umlagepraxis (quelle_beleg_id);


-- 2. Das bestaetigte Blatt ----------------------------------------------------
--
-- Ein Kopf je bestaetigter Abrechnung. Er sieht ueberfluessig aus, solange man
-- nur die Positionen betrachtet — den Lesekopf gibt es ja schon zweimal, als
-- `beleg` und als `beleg_extraktion`.
--
-- Ohne ihn laesst sich aber "fuenf von sechs Blaettern sagen dasselbe" nicht
-- bilden: ein Blatt, dessen Kostenartzeile unlesbar war, kaeme im
-- Positionsbestand gar nicht vor, und der Nenner waere still zu klein. Ein zu
-- kleiner Nenner macht aus einem Widerspruch eine Einigkeit.
--
-- Zur Eindeutigkeit, und das ist die Stelle, an der eine naheliegende Fassung
-- falsch waere:
--
--   unique (beleg_id) — ein Kopf je Blatt. Der eigentliche Schluessel.
--
--   unique (objekt_id, zeitraum_von, zeitraum_bis, einheit_id) — EIN Blatt je
--   Wohnung je Zeitraum. Ausdruecklich NICHT ohne einheit_id: jene Fassung
--   liesse nur ein einziges Blatt je Haus und Jahr zu, und der Vermieter laedt
--   je Wohnung eines hoch (ADR 0098). Sechs Wohnungen sind sechs Blaetter.
--
-- Postgres zaehlt null in einer unique-Bedingung als verschieden. Beliebig
-- viele Blaetter ohne zugeordnete Wohnung sind damit erlaubt, und das ist
-- richtig: die Zuordnung entsteht erst im Pruefschritt, und fuer sie gibt es
-- nach ADR 0092 keinen Vorschlag — der Vermieter waehlt.
--
-- Wird ein berichtigtes Blatt fuer dieselbe Wohnung nachgereicht, schlaegt die
-- Bedingung zu. Das ist gewollt, und der Weg ist derselbe wie bei der
-- Uebernahme eines Mietvertrags: erst die Bestaetigung zuruecknehmen, dann neu
-- uebernehmen. Der Kopf faellt, die Positionen fallen mit, `umlagepraxis`
-- bleibt stehen.
--
-- `gesamtflaeche_m2` ist die auf DIESEM Blatt genannte Verteilungsgrundlage und
-- nicht objekt.gesamtflaeche_m2. Die beiden duerfen abweichen: jene Spalte ist
-- die Umlageflaeche, und gewerbliche oder nicht umgelegte Flaechen koennen
-- herausfallen (Kommentar in 0001 ueber der Spalte). Ein Vergleich der beiden
-- ist deshalb ein Hinweis und nie eine Sperre.

create table eigene_abrechnung (
  id                          uuid primary key default gen_random_uuid(),
  benutzer_id                 uuid not null references profil(id) on delete cascade,
  beleg_id                    uuid not null references beleg(id) on delete cascade,
  objekt_id                   uuid not null references objekt(id) on delete cascade,

  -- null: die Wohnung ist noch nicht zugeordnet. on delete set null, damit das
  -- Loeschen einer Wohnung nicht das Blatt mitnimmt — es bleibt ein Beleg.
  einheit_id                  uuid references einheit(id) on delete set null,

  zeitraum_von                date not null,
  zeitraum_bis                date not null,

  -- Die Bezugsgroessen des Hauses, wie sie auf dem Blatt stehen.
  gesamtflaeche_m2            numeric(10,2),
  personen_gesamt_hundertstel bigint,
  einheiten_gesamt            integer,

  -- Die Bezugsgroesse der Wohnung, an die dieses Blatt ging: die 72,50 von 340.
  bezugsgroesse_einheit_m2    numeric(10,2),

  vorauszahlung_cent          bigint,
  -- Positiv ist eine Nachforderung, wie bei abrechnung_position.saldo_cent.
  saldo_cent                  bigint,

  versandt_am                 date,
  bestaetigt_am               timestamptz not null default now(),

  constraint ea_zeitraum_gueltig check (zeitraum_bis >= zeitraum_von),
  constraint ea_je_beleg_einmal unique (beleg_id),
  constraint ea_je_wohnung_und_zeitraum_einmal
    unique (objekt_id, zeitraum_von, zeitraum_bis, einheit_id),
  constraint ea_personen_nicht_negativ check (
    personen_gesamt_hundertstel is null or personen_gesamt_hundertstel >= 0
  ),
  constraint ea_einheiten_plausibel check (
    einheiten_gesamt is null or einheiten_gesamt > 0
  )
);

comment on table eigene_abrechnung is
  'Eine vom Vermieter bestaetigte eigene Betriebskostenabrechnung aus einem '
  'frueheren Zeitraum. Beleglage, nie Rechengrundlage: aus ihr entsteht keine '
  'kostenposition (ADR 0040, ADR 0098).';

comment on column eigene_abrechnung.gesamtflaeche_m2 is
  'Die auf diesem Blatt genannte Verteilungsgrundlage. Darf von '
  'objekt.gesamtflaeche_m2 abweichen; ein Vergleich ist ein Hinweis, nie eine '
  'Sperre.';

create index on eigene_abrechnung (objekt_id, zeitraum_von, zeitraum_bis);
create index on eigene_abrechnung (einheit_id);


-- 3. Die Einzelheiten je Kostenart --------------------------------------------
--
-- Eine Zeile je Kostenart des Blattes, mit dem woertlichen Text UND der
-- zugeordneten Kennung daneben. Der Text kommt woertlich vom Blatt und wird
-- nicht auf einen Katalogbegriff uebersetzt — die Zuordnung ist nach ADR 0015
-- ein eigener Schritt mit Bestaetigung.
--
-- Eindeutig ist der TEXT und nicht die Kennung. Zwei Texte desselben Blattes
-- duerfen auf denselben Katalogeintrag zeigen, etwa "Muell" und "Muellabfuhr".
-- Das ist ein Befund fuer den Vermieter und keine Verletzung einer Bedingung;
-- eine unique ueber kostenart_id braeche die Uebernahme mit einem
-- Datenbankfehler ab, statt eine Frage zu stellen.
--
-- kostenart_id und schluessel duerfen null sein, und das ist der ehrliche Fall:
-- "keine Zuordnung moeglich". Verworfen wird dabei nichts — der Text und der
-- Betrag bleiben stehen, und die Summenprobe laeuft ueber ALLE Positionen, auch
-- die nicht zugeordneten. So faellt eine uebergangene sofort auf.

create table eigene_abrechnung_position (
  id                      uuid primary key default gen_random_uuid(),
  benutzer_id             uuid not null references profil(id) on delete cascade,
  eigene_abrechnung_id    uuid not null
                            references eigene_abrechnung(id) on delete cascade,

  kostenart_text          text not null,
  kostenart_id            uuid references kostenart(id),

  schluessel_text         text,
  schluessel              umlageschluessel,
  grundanteil_hundertstel integer,

  -- Der Gesamtbetrag der Kostenart fuer das ganze Haus, und der Anteil der
  -- Wohnung, an die dieses Blatt ging. Beide in Cent (Regel 1).
  gesamt_cent             bigint,
  betrag_einheit_cent     bigint,

  -- Die Bezugsgroesse dieser Wohnung fuer diese Kostenart, woertlich:
  -- "72,50 m2", "3 Personen", "412 kWh". Nicht gedeutet.
  bezugsgroesse_text      text,

  constraint eap_je_text_einmal unique (eigene_abrechnung_id, kostenart_text),
  constraint eap_text_nicht_leer check (btrim(kostenart_text) <> ''),
  constraint eap_grundanteil_in_spanne check (
    grundanteil_hundertstel is null
    or grundanteil_hundertstel between 0 and 10000
  )
);

comment on table eigene_abrechnung_position is
  'Eine Kostenart, wie sie auf der alten Abrechnung steht. kostenart_id und '
  'schluessel sind null, wo keine Zuordnung moeglich war; verworfen wird nie '
  'etwas.';

comment on column eigene_abrechnung_position.kostenart_text is
  'Woertlich vom Blatt, nicht auf einen Katalogbegriff uebersetzt (ADR 0015).';

create index on eigene_abrechnung_position (eigene_abrechnung_id);
create index on eigene_abrechnung_position (kostenart_id);


-- 4. Row Level Security -------------------------------------------------------
--
-- AGENTS.md Regel 6. Ohne diese Zeilen liegen die Tabellen offen, und
-- scripts/pruefe-rls.mjs bricht ab.

alter table umlagepraxis               enable row level security;
alter table eigene_abrechnung          enable row level security;
alter table eigene_abrechnung_position enable row level security;


-- 5. Zugriffsregeln -----------------------------------------------------------
--
-- Alle drei fuehren benutzer_id direkt mit, wie ADR 0010 es verlangt. Der
-- Lesefall ist damit derselbe wie bei objekt_eigene aus 0001, ohne Join.
--
-- Der Schreibfall prueft JEDEN Elternteil einzeln, nach ADR 0035 und der Lehre
-- aus Migration 0029: "with check (benutzer_id = auth.uid())" prueft nur, dass
-- die neue Zeile dem Schreibenden gehoert, und nicht, WORAN sie haengt.
-- Postgres wertet Fremdschluessel mit umgangener Zugriffsregel aus; dass
-- Nutzer B das fremde Haus gar nicht sehen kann, hindert ihn nicht daran,
-- seine eigene Zeile daran zu haengen.
--
-- Bei umlagepraxis sind es DREI Pruefungen, und die zweite ist die, die man
-- vergisst: `kostenart` traegt seit 0001 auch eigene Eintraege des Nutzers
-- (unique (benutzer_id, code), benutzer_id null = Systemkatalog). Ohne sie
-- koennte B seine Praxis an die eigene Kostenart von A haengen. Die dritte
-- gilt dem optionalen Beleg und folgt kontoabdeckung_eigene aus 0023: steht
-- eine Kennung drin, muss sie dem Nutzer gehoeren — sonst verriete die eigene
-- Zeile ueber die Existenz eines fremden Belegs mehr, als sie soll.
--
-- "for all" wie ueberall sonst. Die Aufteilung nach Operation ist Punkt 2 aus
-- ADR 0007 und dort weiterhin offen.

drop policy if exists umlagepraxis_eigene on umlagepraxis;

create policy umlagepraxis_eigene on umlagepraxis
  for all
  using (benutzer_id = auth.uid())
  with check (
    benutzer_id = auth.uid()
    and exists (
      select 1 from objekt o
      where o.id = objekt_id and o.benutzer_id = auth.uid()
    )
    -- Der Systemkatalog gehoert niemandem und steht allen offen; eine eigene
    -- Kostenart nur ihrem Nutzer.
    and exists (
      select 1 from kostenart k
      where k.id = kostenart_id
        and (k.benutzer_id is null or k.benutzer_id = auth.uid())
    )
    and (
      quelle_beleg_id is null
      or exists (
        select 1 from beleg b
        where b.id = quelle_beleg_id and b.benutzer_id = auth.uid()
      )
    )
  );

drop policy if exists eigene_abrechnung_eigene on eigene_abrechnung;

create policy eigene_abrechnung_eigene on eigene_abrechnung
  for all
  using (benutzer_id = auth.uid())
  with check (
    benutzer_id = auth.uid()
    and exists (
      select 1 from beleg b
      where b.id = beleg_id and b.benutzer_id = auth.uid()
    )
    and exists (
      select 1 from objekt o
      where o.id = objekt_id and o.benutzer_id = auth.uid()
    )
    and (
      einheit_id is null
      or exists (
        select 1 from einheit e
        where e.id = einheit_id and e.benutzer_id = auth.uid()
      )
    )
  );

drop policy if exists eigene_abrechnung_position_eigene on eigene_abrechnung_position;

create policy eigene_abrechnung_position_eigene on eigene_abrechnung_position
  for all
  using (benutzer_id = auth.uid())
  with check (
    benutzer_id = auth.uid()
    and exists (
      select 1 from eigene_abrechnung a
      where a.id = eigene_abrechnung_id and a.benutzer_id = auth.uid()
    )
    and (
      kostenart_id is null
      or exists (
        select 1 from kostenart k
        where k.id = kostenart_id
          and (k.benutzer_id is null or k.benutzer_id = auth.uid())
      )
    )
  );
