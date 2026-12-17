-- =============================================================================
-- Systemkatalog: zwei Felder, bei denen die Datenbank falsch liegt
--
-- Der Kostenartkatalog steht an zwei Orten -- `lib/katalog.ts` fuer die
-- Oberflaeche, der Systemkatalog in der Datenbank fuer alles, was ueber den
-- Server geht. Am 2026-09-21 wichen zehn Felder voneinander ab, ohne dass
-- jemals etwas angeschlagen haette. Issue #275.
--
-- Acht davon sind im Code nachgezogen worden: dort standen kuerzere Texte, die
-- beim Anlegen von lib/katalog.ts am 21.08. neu geschrieben statt uebernommen
-- worden sind, und dabei Substanz verloren haben -- die Namen der Messdienste,
-- den Hinweis auf die Belegeinsicht nach § 18 Abs. 4 WEG, und den Satz, dass
-- § 2 Nr. 17 BetrKV eine Vereinbarung im Mietvertrag voraussetzt.
--
-- Zwei gehen in die andere Richtung, und darum geht es hier:
--
--   verwalterverguetung.rechtsgrundlage fuehrt "§ 1 Abs. 2 Nr. 1 BetrKV,
--   § 26 II. BV". Der Verweis ist falsch herum. § 1 Abs. 2 Nr. 1 BetrKV
--   verweist auf nichts -- er traegt seine eigene, vollstaendige Definition
--   und schliesst sie mit dem Klammerwort "(Verwaltungskosten)". § 26 Abs. 1
--   II. BV ist eine eigenstaendige Norm fuer preisgebundenen Wohnraum und
--   traegt zusaetzlich eine Hoechstbetragsregel, die der BetrKV fehlt. Am
--   2026-09-21 im Wortlaut nachgelesen. Seit dem Scharfschalten der Regel
--   `nicht_umlagefaehig_verteilt` wird dieser Text dem Vermieter als
--   Begruendung gezeigt.
--
--   rauchwarnmelder_miete.klaerungshinweis sagt "Aktenzeichen beschaffen und
--   Einordnung pruefen". Das Aktenzeichen ist beschafft: BGH, Urteil vom
--   11.05.2022, VIII ZR 379/20, und es steht seitdem in `rechtsgrundlage`.
--   Die Position ist `nein`, nicht `klaerung_erforderlich` -- ein
--   Klaerungshinweis wird dort gar nicht angezeigt. Der Text ist erledigt und
--   irrefuehrend zugleich.
--
-- ACHTUNG: nicht anwaltlich geprueft.
-- =============================================================================

update kostenart set rechtsgrundlage = '§ 1 Abs. 2 Nr. 1 BetrKV'
 where benutzer_id is null and code = 'verwalterverguetung';

update kostenart set klaerungshinweis = null
 where benutzer_id is null and code = 'rauchwarnmelder_miete';
