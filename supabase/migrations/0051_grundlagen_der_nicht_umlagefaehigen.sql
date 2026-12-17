-- =============================================================================
-- Die Rechtsgrundlagen der sieben nicht umlagefaehigen Positionen
--
-- Mit dem Scharfschalten der Regel `nicht_umlagefaehig_verteilt` (ADR 0100,
-- Issue #87 Zeile 2) wird der Text in `rechtsgrundlage` zu einer Behauptung
-- gegenueber dem Vermieter, die er gegenueber seinem Mieter vertritt. Drei
-- dieser Texte halten das nicht aus:
--
--   bankgebuehren, rechtsverfolgung: "nicht im Katalog des § 2 BetrKV". Das
--   ist kein Argument, solange § 2 Nr. 17 existiert -- der Auffangtatbestand
--   faengt gerade das, was in Nr. 1 bis 16 fehlt. Die tragende Begruendung ist
--   eine andere: Kontofuehrung ist "Geschaeftsfuehrung" nach § 1 Abs. 2 Nr. 1,
--   und Rechtsverfolgungskosten entstehen nicht "laufend" durch den
--   bestimmungsmaessigen Gebrauch nach § 1 Abs. 1.
--
--   rauchwarnmelder_miete: "BGH, Aktenzeichen offen". Das Aktenzeichen ist
--   jetzt nachgewiesen -- BGH, Urteil vom 11.05.2022, VIII ZR 379/20,
--   Volltext aus der Datenbank des Bundesamts fuer Justiz. Leitsatz: die
--   Mietkosten sind "den Kosten fuer den Erwerb von Rauchwarnmeldern
--   gleichzusetzen" und damit nicht umlagefaehig.
--
--   instandhaltungsruecklage: stand auf § 1 Abs. 2 Nr. 2. Jener Absatz nennt
--   die Beseitigung eingetretener Maengel; eine Zufuehrung zur Ruecklage ist
--   eine Ansparung und keine Beseitigung. Sie faellt schon aus der Definition
--   in § 1 Abs. 1 heraus: es sind keine Kosten, die "laufend entstehen".
--
-- Der Wortlaut des § 1 BetrKV ist am 2026-09-21 bei gesetze-im-internet.de
-- gelesen, die beiden Urteile im Volltext. ACHTUNG: nicht anwaltlich geprueft.
--
-- → ADR 0100 (Folgen), Issue #87
-- =============================================================================

update kostenart set rechtsgrundlage = '§ 1 Abs. 2 Nr. 1 BetrKV'
 where benutzer_id is null and code = 'bankgebuehren';

update kostenart set rechtsgrundlage = '§ 1 Abs. 1 BetrKV'
 where benutzer_id is null and code = 'rechtsverfolgung';

update kostenart set rechtsgrundlage = '§ 1 Abs. 1 BetrKV'
 where benutzer_id is null and code = 'instandhaltungsruecklage';

update kostenart set rechtsgrundlage = 'BGH, Urteil vom 11.05.2022 – VIII ZR 379/20'
 where benutzer_id is null and code = 'rauchwarnmelder_miete';
