-- =============================================================================
-- Kabel- und Breitbandgebuehren: die Umlagefaehigkeit ist befristet
--
-- § 2 Nr. 15 BetrKV traegt in den Buchstaben a und b je eine Befristung. Der
-- Wortlaut, am 2026-09-21 bei gesetze-im-internet.de aufgeschlagen:
--
--   Buchstabe a: "... bis zum 30. Juni 2024 ausserdem das Nutzungsentgelt fuer
--   eine nicht zu dem Gebaeude gehoerende Antennenanlage sowie die Gebuehren,
--   die nach dem Urheberrechtsgesetz fuer die Kabelweitersendung entstehen"
--
--   Buchstabe b: "... bis zum 30. Juni 2024 ausserdem die weiteren Kosten
--   entsprechend Buchstabe a, sowie die laufenden monatlichen Grundgebuehren
--   fuer Breitbandanschluesse"
--
--   Schlusssatz: "Fuer Anlagen, die ab dem 1. Dezember 2021 errichtet worden
--   sind, ist Satz 1 Nummer 15 Buchstabe a und b nicht anzuwenden."
--
-- Migration 0002 hat die Position mit 'ja' angelegt, ohne Bedingung. Damit
-- bestaetigt die Software dem Vermieter seit dem 1. Juli 2024 eine Umlage, die
-- es nicht mehr gibt -- und die Lueckenpruefung fragt sie sogar an, weil sie
-- alle Positionen mit 'ja' als erwartet fuehrt (lib/server/pruefung.ts).
--
-- Die eine Position buendelt drei Sachen mit drei Antworten: Betriebsstrom und
-- regelmaessige Pruefung bleiben umlagefaehig, Nutzungsentgelt und
-- Grundgebuehr nicht, und das Bereitstellungsentgelt einer
-- Glasfaser-Hausverteilung nach Buchstabe c ist unbefristet umlagefaehig.
--
-- Welche gilt, haengt an drei Angaben, und eine davon -- das Errichtungsdatum
-- der Anlage -- steht nirgends im System. Deshalb eine Rueckfrage und keine
-- Datumslogik. → ADR 0151, Issue #271
--
-- ACHTUNG: nicht anwaltlich geprueft. Der Verordnungstext ist im Wortlaut
-- gelesen, mehr sagt das nicht.
-- =============================================================================

update kostenart
   set umlagefaehigkeit = 'klaerung_erforderlich',
       rechtsgrundlage  = '§ 2 Nr. 15 BetrKV',
       klaerungshinweis = 'Seit dem 1. Juli 2024 sind Kabelweitersendung, das Nutzungsentgelt für eine fremde Antennenanlage und die laufende Grundgebühr für Breitband nicht mehr umlagefähig. Umlagefähig bleiben der Betriebsstrom und die regelmäßige Prüfung der Anlage, sowie das Bereitstellungsentgelt einer Glasfaser-Hausverteilung. Was steht auf der Rechnung, und wann wurde die Anlage errichtet? Bei Anlagen ab dem 1. Dezember 2021 gilt § 2 Nr. 15 a und b gar nicht.'
 where benutzer_id is null
   and code = 'gemeinschaftsantenne';
