-- Ein Beleg ohne Geld braucht keinen Betrag, auch wenn er geprueft ist.
--
-- Migration 0013 hat die Pflicht an den Freigabezustand gehaengt:
--
--   check (not vom_nutzer_geprueft or bruttobetrag_cent is not null)
--
-- Das war richtig fuer die Welt, in der sie entstand. Damals war jeder Beleg
-- eine Rechnung; `dokumentart` gab es noch nicht -- sie kommt erst sechs
-- Migrationen spaeter mit 0019 und ihren sechzehn Arten.
--
-- **Seither ist die Bedingung falsch.** Ein Mietvertrag traegt keinen
-- Rechnungsbetrag, eine eigene Betriebskostenabrechnung auch nicht, und das
-- ist kein Versehen: `GepruefterMietvertrag` (lib/beleg/pruefung.ts) hat gar
-- kein solches Feld, und lib/server/belege.ts schreibt deshalb null. Der
-- Kommentar an der Spalte sagt es seit 0019 selbst -- nur sechs der sechzehn
-- Arten tragen Kosten.
--
-- Was daraus folgte: `uebernimmVertrag` und `uebernimmAbrechnung` setzen beim
-- Uebernehmen allein `vom_nutzer_geprueft = true`. Beide liefen damit in diese
-- Bedingung, und **die Uebernahme eines hochgeladenen Mietvertrags war nicht
-- moeglich** -- also der Weg, auf dem die Einrichtung aus einem Vertrag ein
-- Haus und ein Mietverhaeltnis macht (ADR 0094, ADR 0117).
--
-- Warum es niemandem aufgefallen ist: `uebernimmVertrag` laeuft nirgends gegen
-- eine Datenbank. tests/uebernahme.test.ts prueft ausschliesslich reine
-- Funktionen. Gefunden hat es am 2026-09-20 ein Testfall zu einer ganz anderen
-- Sache, der beim Anlegen seines Bestandes gegen dieselbe Bedingung lief.
--
-- **Die Absicht von 0013 bleibt und wird nur genau gefasst:** unbestaetigt
-- darf ein Beleg unvollstaendig sein, bestaetigt nicht. "Vollstaendig" heisst
-- fuer einen Beleg ohne Geld eben nicht, dass er einen Betrag traegt.
--
-- Die sechs Arten sind dieselben, die `VERZEICHNIS` in
-- lib/beleg/feldverzeichnis.ts unter `kategorie: 'traegt_kosten'` fuehrt, und
-- dieselben, die der Kommentar an der Spalte nennt. Sie stehen hier wortgleich
-- noch einmal, weil eine Bedingung nicht in eine TypeScript-Datei sehen kann.
--
-- **Eine unbekannte Art bleibt streng.** Ist `dokumentart` null, wird der
-- Betrag weiterhin verlangt: dann ist nicht zu sagen, ob der Beleg Geld
-- traegt, und der alte Zustand ist der sichere. Ueber `belegBestaetigen`
-- entsteht ohnehin nie ein solcher Fall -- dort ist der Bruttobetrag
-- Pflichtangabe und wird im selben Schreibvorgang gesetzt.

alter table beleg drop constraint beleg_geprueft_hat_bruttobetrag;

alter table beleg add constraint beleg_geprueft_hat_bruttobetrag
  check (
    not vom_nutzer_geprueft
    or bruttobetrag_cent is not null
    or (
      dokumentart is not null
      and dokumentart not in (
        'rechnung',
        'abschlagsrechnung',
        'gebuehrenbescheid',
        'versicherungsbeitrag',
        'mahnung',
        'messdienstabrechnung'
      )
    )
  );

comment on constraint beleg_geprueft_hat_bruttobetrag on beleg is
  'Ein bestaetigter Beleg, der Kosten traegt, nennt seinen Bruttobetrag. '
  'Ein Mietvertrag, eine eigene Abrechnung, ein Angebot und ein Kontoauszug '
  'tragen keine Kosten und brauchen keinen -- sie haben gar keinen. Ist die '
  'Dokumentart unbekannt, wird der Betrag verlangt: der sichere Zustand. '
  'Die sechs Arten sind die mit kategorie traegt_kosten in '
  'lib/beleg/feldverzeichnis.ts. Siehe Migration 0013 und 0047.';
