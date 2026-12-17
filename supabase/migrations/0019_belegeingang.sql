-- =============================================================================
-- Ein Beleg darf ankommen, bevor er weiss, wohin er gehoert.
--
-- `beleg.objekt_id` war seit 0001 `not null`. Das war richtig, solange ein
-- Beleg von der Kommandozeile aus mit seinem Objekt zusammen hereinkam. Fuer
-- die Einrichtung traegt es nicht: dort laedt der Vermieter seine Unterlagen
-- hoch, **bevor** er sein erstes Haus angelegt hat, und der Sinn des Schrittes
-- ist gerade, dass die Software ihm die Arbeit abnimmt statt sie zu verlangen.
--
-- Der Weg ist damit: Datei kommt an, wird gelesen, der Server schlaegt anhand
-- der Adresse ein Objekt vor, der Vermieter bestaetigt oder ordnet von Hand
-- zu. Bis zur Zuordnung liegt die Datei unter `{benutzer_id}/eingang/`.
--
-- **Was dabei nicht aufgeweicht wird:** ein Beleg, den der Nutzer als geprueft
-- bestaetigt hat, traegt sein Objekt. Sonst haette er Kostenpositionen ohne
-- Objekt, und `kostenposition.objekt_id` ist `not null` — zu Recht, denn eine
-- Kostenzeile ohne Objekt faellt in keine Abrechnung. Dieselbe Form wie der
-- Check aus 0013 fuer den Bruttobetrag: die Pflicht wandert an den
-- Freigabezustand, statt zu verschwinden.
--
-- =============================================================================
-- Die Dokumentart bekommt ihre Spalte.
--
-- ADR 0040 ist entschieden und nennt sechzehn Arten; `lib/beleg/` liest sie
-- seit dem 2026-09-02 und entscheidet an ihnen, ob ueberhaupt Zahlen gelesen
-- werden. Die Tabelle kannte sie nicht — die Art lebte allein in
-- `beleg_extraktion.vorschlag`, also in einem JSON-Feld, ueber das sich nicht
-- abfragen laesst, was der Vermieter hochgeladen hat.
--
-- Mit dem Eingang wird das zur Notwendigkeit: dort liegen Mietvertraege,
-- eigene Abrechnungen und Rechnungen nebeneinander, und nur die letzte Sorte
-- traegt Kosten. Ohne Spalte laesst sich der Schnitt serverseitig nicht ziehen.
--
-- Der Check nennt die sechzehn Werte statt eines Enums, weil ADR 0040 bereits
-- einmal von acht auf sechzehn gewachsen ist und die Liste erkennbar noch
-- nicht ausgereizt ist. Ein Check laesst sich mit einer Migration ersetzen,
-- ein Enum-Wert nicht mehr entfernen.
--
-- =============================================================================
-- Dazu eine Luecke, die seit 0011 mit Datum vermerkt ist.
--
-- `kostenposition_eigene` prueft `beleg` und `objekt`, aber nicht `einheit`.
-- Der Kommentar in 0011 sagt warum: `einheit` hatte damals keine eigene Regel
-- und lieferte null Zeilen, eine Unterabfrage darauf haette jede
-- Direktzuordnung blockiert, auch die eigene. Und er sagt, wann es nachzuholen
-- ist: sobald `einheit` ihre Regel bekommt. Das ist seit 0012 der Fall.
--
-- Der Belegweg schreibt inzwischen Kostenpositionen mit `einheit_id` (ADR
-- 0052), damit ist die Luecke nicht mehr theoretisch. Vermerkt in den Offenen
-- Punkten von ADR 0007, hier abgetragen.
--
-- AGENTS.md Regel 4: neue Datei, keine Aenderung an einer bestehenden.
-- Keine neue Tabelle, also nach Regel 6 keine neue Regel faellig; die
-- geaenderten Regeln sind in tests/isolation.test.ts abgedeckt.
-- =============================================================================

alter table beleg alter column objekt_id drop not null;

alter table beleg add constraint beleg_geprueft_hat_objekt
  check (not vom_nutzer_geprueft or objekt_id is not null);

alter table beleg add column dokumentart text;

-- Die sechzehn Arten aus lib/beleg/feldverzeichnis.ts, in derselben
-- Reihenfolge. Sie stehen dort mit ihrer Kategorie: was Kosten traegt, was nie
-- Geld traegt, und was ein Sperrfach ist — aus einer eigenen
-- Betriebskostenabrechnung darf nie eine Kostenzeile entstehen, auch wenn
-- Betraege darauf stehen.
alter table beleg add constraint beleg_dokumentart_bekannt
  check (dokumentart is null or dokumentart in (
    'rechnung', 'abschlagsrechnung', 'gebuehrenbescheid', 'versicherungsbeitrag',
    'mahnung', 'messdienstabrechnung', 'leistungsnachweis', 'lieferschein',
    'informationsblatt', 'eigene_notiz', 'eigene_abrechnung', 'mietvertrag',
    'angebot', 'kontoauszug', 'sonstiges', 'unlesbar'
  ));

-- Die Regel muss `objekt_id is null` zulassen, sonst waere der Eingang beim
-- Schreiben gesperrt. Ist die Spalte gesetzt, gilt die Elternpruefung
-- unveraendert: Postgres prueft Fremdschluessel intern mit umgangener
-- Zugriffsregel, ohne die Unterabfrage koennte B einen eigenen Beleg an das
-- Objekt von A haengen.
drop policy if exists beleg_eigene on beleg;

create policy beleg_eigene on beleg
  for all
  using (benutzer_id = auth.uid())
  with check (
    benutzer_id = auth.uid()
    and (
      objekt_id is null
      or exists (
        select 1 from objekt o
        where o.id = objekt_id and o.benutzer_id = auth.uid()
      )
    )
  );

-- Die nachgetragene Haelfte: einheit wird jetzt mitgeprueft.
drop policy if exists kostenposition_eigene on kostenposition;

create policy kostenposition_eigene on kostenposition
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

comment on column beleg.objekt_id is
  'Null heisst: liegt im Eingang und ist noch keinem Haus zugeordnet. Die '
  'Datei liegt dann unter {benutzer_id}/eingang/. Ein als geprueft '
  'bestaetigter Beleg traegt sein Objekt, siehe beleg_geprueft_hat_objekt.';

comment on column beleg.dokumentart is
  'Eine der sechzehn Arten aus ADR 0040. Nur rechnung, abschlagsrechnung, '
  'gebuehrenbescheid, versicherungsbeitrag, mahnung und messdienstabrechnung '
  'tragen Kosten; eigene_abrechnung, mietvertrag, angebot und kontoauszug '
  'duerfen nie eine Kostenzeile erzeugen. Die Zuordnung fuehrt '
  'lib/beleg/feldverzeichnis.ts.';
