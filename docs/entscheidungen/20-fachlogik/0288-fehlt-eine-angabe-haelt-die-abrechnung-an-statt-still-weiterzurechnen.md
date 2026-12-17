---
id: 0288
titel: Fehlt eine Angabe oder passt sie nicht zur Verteilung, hält die Abrechnung an und fragt, statt still weiterzurechnen
status: entschieden
datum: 2026-10-05
bereich: fachlogik
betrifft:
  - lib/server/abrechnung.ts
  - lib/server/pruefung.ts
  - lib/abrechnung/zeit.ts
  - lib/vertrag.ts
  - lib/server/bestaetigen.ts
  - lib/server/personenzahl.ts
  - supabase/migrations/0091_umlage_trotz_nicht_umlagefaehig.sql
grundlage:
  - "§ 556a Abs. 1 BGB"
  - "§ 1 Abs. 2 BetrKV"
verwandt: [0122, 0148, 0183, 0254, 0266, 0291]
ersetzt:
geprueft: nein
---

## Kontext

Drei Wünsche aus Nicos Durchsicht vom 2026-10-05 (#669, #666, #670), alle mit
demselben Muster: eine Angabe fehlt oder passt nicht zu dem, wie verteilt
wird, und der Server rechnet trotzdem. Das Ergebnis sieht richtig aus, die
Summen gehen auf, nur ein Teil ist erfunden oder fehlt.

**Vorwegabzug (#669).** ADR 0148, Punkt drei, ließ einen Vorwegabzug nur bei
Wohnfläche und Miteigentumsanteilen zu. Trägt der Vermieter für den Laden
einen Abzug bei der Grundsteuer ein und verteilt sie nach Einheiten, fiel der
Abzug still weg. Die Wohnungen zahlten den Anteil des Ladens mit, ohne
Meldung. Die Begründung von damals war, bei Verbrauch zöge ein Abzug zweimal
ab, und bei Personen und Einheiten stelle sich die Frage nicht. Seit ADR 0266
trägt die Einheit mit Abzug genau ihren Abzug und fällt aus dem Rest heraus;
doppelt abgezogen wird dadurch bei keinem Schlüssel mehr. Und die Frage stellt
sich bei Personen und Einheiten sehr wohl: ein Laden macht mehr Müll, und auf
ein Gewerbe kann mehr Grundsteuer entfallen.

**Personenzahl (#666).** Der Server hielt nur an, wenn für ein
Mietverhältnis gar keine Personenzahl eingetragen war. Stand sie erst ab Juli
da, rechnete `personengewichte()` die Tage davor mit dem Hausdurchschnitt, und
weil diese Tage in der Mietzeit liegen, zahlte der Mieter den geschätzten
Anteil. ADR 0183 sagt selbst, die aktuelle Zahl stehe meist erst in der
letzten Abrechnung; bei übernommenen Verträgen ist der Fall also der
Normalfall.

**Umlagefähigkeit (#670).** Am Server wertete nichts aus, ob eine Kostenart
umlagefähig ist. Eine Zeile „Instandhaltung“, deren Schlüssel jemand auf
Wohnfläche stellt, wurde verteilt. Und bei Kostenarten, in denen oft ein nicht
umlagefähiger Teil steckt (Hauswart, Heizungswartung, gesammelte
Versicherungen), kam der Prüfhinweis aus dem Katalog nirgends beim Vermieter
an. Der Lösungsvorschlag im Wunsch war, für die Klärungsfälle eine Antwort zu
verlangen und dafür eine Spalte anzulegen.

Lasses Festlegungen vom 2026-10-05, nach Vorlage der drei Fälle.

## Entscheidung

**Erstens, der Vorwegabzug wirkt bei jedem Schlüssel, der nach einer Größe
verteilt:** Wohnfläche, Miteigentumsanteile, Einheiten, Personen und
Verbrauch. Keinen Abzug tragen `externe_abrechnung`, `direktzuordnung` und
`nicht_umlagefaehig`. Findet ein eingetragener Abzug in seiner Kostenart keine
Zeile, die ihn trägt, hält die Abrechnung an und sagt, woran es liegt. Das
ersetzt Punkt drei von ADR 0148; ihre übrigen Punkte gelten weiter.

**Zweitens, eine fehlende Personenzahl wird nicht geschätzt.** Wird nach
Personen verteilt und fehlt für ein Mietverhältnis an einem Tag seiner
Mietzeit im Abrechnungszeitraum die Angabe, hält die Abrechnung an und nennt
den ersten Tag ohne Angabe: den Beginn des Zeitraums, oder den Mietbeginn,
wenn er später liegt. Beantwortet wird die Frage mit einer Zahl ab diesem
Tag. Wer bestätigt, dass die erste eingetragene Zahl schon seit diesem Tag
gilt, hat sie damit beantwortet. Der Hausdurchschnitt bleibt nur für Tage
ohne Mietverhältnis, also für den Leerstand, den der Vermieter trägt.

**Drittens, die Umlagefähigkeit der Kostenart wird am Server geprüft, in zwei
Stufen.**

- Eine Kostenart, die nie umlagefähig ist, auf einem Schlüssel, der an die
  Mieter verteilt: die Abrechnung hält an. Der Vermieter stellt die Zeile auf
  „nicht umlagefähig“, oder er bestätigt ausdrücklich, dass sie trotzdem
  verteilt wird. Die Bestätigung gilt je Zeile und wird mit Zeitpunkt
  gespeichert.
- Eine Kostenart mit Klärungsbedarf oder mit einem Prüfhinweis im Katalog:
  die Zeile trägt einen Hinweis mit der Erklärung aus dem Katalog. Er sperrt
  nichts, und es gibt nichts zu bestätigen.

## Begründung

**Warum anhalten und nicht schätzen.** Eine geschätzte Zahl ist der
Abrechnung nicht anzusehen. Dem Vermieter fällt sie nicht auf, dem Mieter
erst im Streit, und dann trägt sie nicht. Das ist dieselbe Linie wie bei der
Wohnfläche (ADR 0090), den Miteigentumsanteilen (#482), dem fehlenden
Schlüssel (ADR 0254) und dem ungeprüften Beleg (ADR 0122): was fehlt, hält
an.

**Warum der Abzug bei Personen, Einheiten und Verbrauch wirkt, statt dort
anzuhalten.** Der Vorschlag im Wunsch war, einen Abzug ohne tragende Zeile
als Hindernis zu melden. Dann hätte der Vermieter den Schlüssel wechseln
müssen, um einen Abzug zu bekommen, den er inhaltlich zu Recht einträgt. Seit
ADR 0266 ist die Rechnung bei jedem Schlüssel dieselbe: die Einheit mit Abzug
zahlt den Abzug, die übrigen teilen den Rest nach ihrem Schlüssel.

**Warum Messdienst, Direktzuordnung und „nicht umlagefähig“ keinen Abzug
tragen.** Beim Messdienst ist schon je Einheit verteilt; ein Abzug obendrauf
passte nicht mehr zu den Beträgen auf seinem Blatt. Bei der Direktzuordnung
gehört die Rechnung schon ganz einer Einheit. Und bei einer nicht
umlagefähigen Zeile würde der Abzug dem Laden Kosten berechnen, die niemand
umlegt.

**Warum bei der Personenzahl der erste Tag ohne Angabe gefragt wird und nicht
„fehlt teilweise“.** Die Frage muss beantwortbar sein, ohne dass der
Vermieter nachrechnet, welche Tage fehlen. Ein Datum und eine Zahl genügen.

**Warum der Klärungsfall nur ein Hinweis ist.** Eine Antwort, die bei jeder
Hausmeisterrechnung gegeben werden muss, wird nach dem dritten Haus mechanisch
gegeben. Dasselbe Argument wie in ADR 0059 und ADR 0148, Punkt eins. Ob in
einer Rechnung ein Reparaturanteil steckt, weiß nur der Vermieter. Der Hinweis
sagt ihm, wonach er sehen muss, und wer ihn nicht braucht, muss nichts tun.
Eine Spalte für eine Antwort entfällt damit.

**Warum die nie umlagefähige Kostenart anhält, aber weggedrückt werden kann.**
Instandhaltung auf Wohnfläche ist fast immer ein Versehen, und ein bloßer
Hinweis ginge zwischen den Klärungsfällen unter. Ein Gewerbevertrag kann aber
mehr umlegen als ein Wohnraummietvertrag (nicht anwaltlich geprüft). Eine
Sperre ohne Ausweg hielte diesen Fall auf. Die Bestätigung je Zeile ist der
Ausweg, und sie ist eine Nutzerhandlung, kein Vorschlag des Systems.

## Verworfene Alternativen

**Den Vorwegabzug ohne tragende Zeile nur melden (Vorschlag in #669).**
Siehe oben: das hielte einen richtigen Abzug auf, statt ihn anzuwenden.

**Den Hausdurchschnitt behalten und nur darauf hinweisen.** Dann trüge der
Mieter weiterhin eine erfundene Zahl, nur mit Vermerk. Der Vermieter kennt die
Zahl, oder er kann sie erfragen. Eine Schätzung ist dafür kein Ersatz.

**Bei den Klärungsfällen eine Antwort verlangen und speichern (Vorschlag in
#670).** Verworfen aus dem Grund oben, und weil eine gespeicherte Antwort „ist
umlagefähig“ eine Aussage über die Rechnung ist, die das System nicht prüfen
kann. Der Hinweis behauptet nichts.

**Die nie umlagefähige Kostenart ohne Ausweg sperren.** Vorgeschlagen am
2026-10-05; Lasse hat sich für das Wegdrücken entschieden. Der Gewerbefall
oben spricht dafür.

**Die nie umlagefähige Kostenart nur als Hinweis zeigen.** Ein Versehen, das
Geld vom Vermieter zum Mieter verschiebt, gehört nicht in dieselbe Liste wie
eine Frage, die man ignorieren darf.

## Folgen

`verteileVorwegabzug` in `lib/server/abrechnung.ts` verteilt einen Abzug auf
alle Zeilen seiner Kostenart außer denen mit `externe_abrechnung`,
`direktzuordnung` und `nicht_umlagefaehig`. Findet er keine, entsteht das
Hindernis `vorwegabzug_ohne_zeile`.

Das Hindernis `keine_personenzahl` trägt den ersten Tag ohne Angabe (`ab`) und
die Zahl, die ab dem nächsten eingetragenen Tag gilt, falls es eine gibt. Ein
eigener Weg am Server trägt eine Personenzahl ab einem Tag nach, ohne das
Mietverhältnis neu zu speichern.

Das Hindernis `nicht_umlagefaehig_verteilt` steht je Zeile. Die Bestätigung
liegt an der Kostenposition (`umlage_bestaetigt_am`, Migration 0091). Jede
Zeile der Abrechnung trägt die Umlagefähigkeit ihrer Kostenart und, wo der
Katalog einen hat, den Prüfhinweis.

Die Seite „Kosten“ bot einen Vorwegabzug bisher nur bei Wohnfläche und
Miteigentumsanteilen an. Das ist Nicos Hälfte.
- 2026-10-10: Der Punkt „Zweitens“ gilt erweitert. Wird nach Personen
  verteilt, hält die Abrechnung auch an, wenn die Zahl für den Zeitraum
  niemand bestätigt hat, und fragt einmal für alle Mietverhältnisse des
  Zeitraums (ADR 0338, Issue #915).

## Offene Punkte

- Ob ein Gewerbevertrag eine nicht umlagefähige Kostenart umlegen darf, ist
  nicht geprüft. Die Bestätigung oben lässt es zu, sie entscheidet es nicht.
- Die Prüfhinweise im Katalog sind Fachwissen, nicht anwaltlich geprüft.
