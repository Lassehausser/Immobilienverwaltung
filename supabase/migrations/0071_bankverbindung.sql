-- =============================================================================
-- Die Bankverbindung, die auf der Betriebskostenabrechnung steht. ADR 0243.
--
-- Auf jedem Dokument an den Mieter steht, wohin er eine Nachzahlung
-- ueberweist. Bis hierher kannte das System dafuer nichts: das Profil traegt
-- Name und Anschrift des Absenders (Migration 0017), und die Bankanbindung
-- speichert die IBAN absichtlich nur maskiert (Migration 0023, ADR 0061 B6) --
-- sie ist dort eine Kennung fuer Umsaetze, nichts, was gedruckt wird.
--
-- **Zwei Stellen, eine Regel.** Nach ADR 0243 steht ein Standardkonto im
-- Profil, und jedes Haus kann ein eigenes haben. Gedruckt wird das des Hauses,
-- wenn es eines hat, sonst das des Profils; fehlen beide, entsteht kein
-- Dokument. Die Wahl trifft lib/server/zahlungskonto.ts, nicht die Datenbank.
--
-- **Die IBAN steht vollstaendig da**, weil sie gedruckt wird, und ohne
-- Leerzeichen, in Grossbuchstaben. Die Pruefziffer prueft der Server
-- (lib/iban.ts); die Bedingung hier haelt nur die Form, damit kein anderer
-- Schreibweg etwas ablegt, das sich nicht drucken laesst. Anders als die IBAN
-- eines Mieters (ADR 0142) wird diese geprueft: der Vermieter tippt sie selbst,
-- sie ist nicht von einem Blatt gelesen, und eine verlesene Ziffer waere hier
-- ein Tippfehler auf jedem Dokument.
--
-- **Der Kontoinhaber ist freiwillig.** Leer heisst: der Absender selbst, also
-- `profil.anzeigename`. Gesetzt wird er, wenn das Konto auf jemand anderen
-- laeuft -- eine Gesellschaft, deren Konto ein Verwalter fuehrt, oder ein
-- Haus, das einem anderen Eigentuemer gehoert. Ohne IBAN gibt es keinen
-- Kontoinhaber.
--
-- Keine neue Tabelle, also keine neue Zugriffsregel und kein neuer
-- Isolationstest: `profil_eigenes` (0001) und die Regel an `objekt` gelten je
-- Zeile und decken die neuen Spalten. Regel 6 ist damit erfuellt.
--
-- Die Anschrift eines ausgezogenen Mieters braucht keine Spalte: sie steht seit
-- 0001 als `mieter.adresse_nach_auszug`, frei als Text, weil ein Mieter auch
-- ins Ausland ziehen kann.
--
-- AGENTS.md Regel 4: neue Datei, keine Aenderung an einer bestehenden.
-- =============================================================================

alter table profil
  add column bank_iban text,
  add column bank_kontoinhaber text;

alter table profil
  add constraint profil_bank_iban_form
    check (bank_iban is null or bank_iban ~ '^[A-Z]{2}[0-9]{2}[A-Z0-9]{11,30}$'),
  add constraint profil_bank_kontoinhaber_nur_mit_iban
    check (bank_kontoinhaber is null or (bank_iban is not null and btrim(bank_kontoinhaber) <> ''));

alter table objekt
  add column bank_iban text,
  add column bank_kontoinhaber text;

alter table objekt
  add constraint objekt_bank_iban_form
    check (bank_iban is null or bank_iban ~ '^[A-Z]{2}[0-9]{2}[A-Z0-9]{11,30}$'),
  add constraint objekt_bank_kontoinhaber_nur_mit_iban
    check (bank_kontoinhaber is null or (bank_iban is not null and btrim(bank_kontoinhaber) <> ''));

comment on column profil.bank_iban is
  'Die IBAN, die auf den Dokumenten an den Mieter steht, wenn das Haus keine '
  'eigene hat. Vollstaendig, ohne Leerzeichen, Pruefziffer vom Server geprueft. '
  'Siehe ADR 0243 und Migration 0071.';
comment on column profil.bank_kontoinhaber is
  'Auf wen das Konto laeuft. Null: der Absender selbst (anzeigename).';
comment on column objekt.bank_iban is
  'Die IBAN fuer die Dokumente dieses Hauses, abweichend vom Profil. Null: es '
  'gilt die des Profils. Siehe ADR 0243 und Migration 0071.';
comment on column objekt.bank_kontoinhaber is
  'Auf wen das Konto dieses Hauses laeuft. Null: der Absender selbst.';
