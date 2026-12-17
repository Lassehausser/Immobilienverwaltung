-- =============================================================================
-- Drei Spalten an bestehenden Tabellen, aus der Nachpruefung vom 2026-10-15
-- (Issue #1150, entschieden von Lasse am 2026-10-16). Keine neue Tabelle und
-- kein neuer Verweis, also keine neue Zugriffsregel nach Regel 6: die Regeln
-- an `mietsache`, `einheit` und `profil` gelten je Zeile und decken die neuen
-- Spalten.
--
-- 1. `mietsache.nummer` (#927). Eine Garage "Nr. 4" trug die Nummer bisher als
--    Bezeichnung; der Vermerk an der Wohnung (`einheit_vermerk.nummer`,
--    ADR 0339) hatte sie getrennt. Traegt der Vermieter am Vermerk einen
--    Betrag ein, wird daraus bei der Uebernahme eine Sache, und die Nummer
--    geht mit. Leer: keine Nummer.
--
-- 2. `einheit.wohnflaeche_still` und `einheit.wohnflaeche_bedenken`
--    (ADR 0356, Punkt 2). Ob eine Flaeche aus einer eigenen Abrechnung still
--    eingetragen wurde (klar gelesen, ohne Frage) oder der Vermieter den
--    Vorschlag uebernommen hat, stand bisher nur im Protokoll. Die Oberflaeche
--    konnte "sicher gelesen" und "bestaetigt" nicht unterscheiden. Die
--    Bedenken sind die Gruende, aus denen der Vorschlag nicht still war
--    (`Flaechenbedenken` in lib/wohnflaeche.ts), festgehalten beim Eintragen.
--    Beide leer bei jeder anderen Herkunft und fuer alles von davor: dort ist
--    es unbekannt.
--
-- 3. `profil.einrichtung_spaeter_seite` und `profil.einrichtung_spaeter_am`
--    (#617). Wo der Vermieter "Spaeter weitermachen" gewaehlt hat. Bisher lag
--    das nur im sessionStorage des Browsers und war in einem anderen Fenster
--    oder nach dem Abmelden weg. Lasse: „sicher ist sicher“. Eine Seite der
--    Einrichtung ohne Parameter; welche es sein duerfen, prueft der Server
--    (`EINRICHTUNGSSEITEN` in lib/server/einrichtungsvermerk.ts), hier nur die
--    Form. Geleert, sobald der Vermieter wieder eine Seite der Einrichtung
--    oeffnet.
--
-- AGENTS.md Regel 4: neue Datei, keine Aenderung an einer bestehenden.
-- =============================================================================

alter table mietsache
  add column nummer text
    constraint mietsache_nummer_form check (nummer is null or length(nummer) between 1 and 20);

comment on column mietsache.nummer is
  'Die Nummer der Sache, etwa der Garage ("Nr. 4"), getrennt von der '
  'Bezeichnung. Leer: keine. Issue #927, #1150.';

alter table einheit
  add column wohnflaeche_still boolean,
  add column wohnflaeche_bedenken text[]
    constraint einheit_wohnflaeche_bedenken_bekannt check (
      wohnflaeche_bedenken is null or wohnflaeche_bedenken <@ array[
        'nicht_klar', 'keine_gesamtflaeche', 'summe_offen', 'summe_weicht_ab', 'bewusst_leer'
      ]::text[]
    );

comment on column einheit.wohnflaeche_still is
  'Nur bei wohnflaeche_herkunft = abrechnung: wahr, wenn der Server die Flaeche '
  'still eingetragen hat (klar gelesen, ADR 0356 Punkt 2), falsch, wenn der '
  'Vermieter den Vorschlag uebernommen hat. Leer: andere Herkunft oder unbekannt.';

comment on column einheit.wohnflaeche_bedenken is
  'Nur bei wohnflaeche_herkunft = abrechnung: was beim Eintragen gegen ein '
  'stilles Eintragen sprach (Flaechenbedenken in lib/wohnflaeche.ts). Leer: '
  'keine. Issue #1150.';

alter table profil
  add column einrichtung_spaeter_seite text
    constraint profil_spaeter_seite_form check (
      einrichtung_spaeter_seite is null or einrichtung_spaeter_seite ~ '^/einrichtung/[a-z/]+$'
    ),
  add column einrichtung_spaeter_am timestamptz,
  add constraint profil_spaeter_zusammen
    check ((einrichtung_spaeter_seite is null) = (einrichtung_spaeter_am is null));

comment on column profil.einrichtung_spaeter_seite is
  'Die Seite der Einrichtung, auf der der Vermieter "Spaeter weitermachen" '
  'gewaehlt hat. Leer, sobald er wieder eine Seite der Einrichtung oeffnet. #617.';

comment on column profil.einrichtung_spaeter_am is
  'Wann er "Spaeter weitermachen" gewaehlt hat. Zusammen mit '
  'einrichtung_spaeter_seite gesetzt und geleert. #617.';
