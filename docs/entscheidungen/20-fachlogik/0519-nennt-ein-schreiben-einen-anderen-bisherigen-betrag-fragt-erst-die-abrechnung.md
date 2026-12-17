---
id: 0519
titel: Nennt ein Schreiben einen anderen bisherigen Betrag, merkt das Übernehmen die Vorauszahlung und trägt Kaltmiete und Mitvermietetes ab dem Monat des Schreibens ein; erst die Abrechnung fragt, und nur, wenn die Antwort etwas ändert
status: entschieden
datum: 2026-11-17
bereich: fachlogik
betrifft:
  - lib/bisheriger-betrag.ts
  - lib/server/bisheriger-betrag.ts
  - lib/server/bisherige-betraege-lesen.ts
  - lib/server/mietanpassung.ts
  - lib/server/vertragsanpassungen.ts
  - lib/server/abrechnung.ts
  - lib/server/pruefung.ts
  - lib/vertrag.ts
  - lib/meldungen.ts
  - app/api/objekte/[id]/abrechnung/[jahr]/bisheriger-betrag/route.ts
  - supabase/migrations/0162_bisheriger_betrag.sql
grundlage:
  - "§ 560 Abs. 4 BGB"
verwandt: [0226, 0231, 0236, 0275, 0288, 0392]
ersetzt:
geprueft: nein
---

## Kontext

Issue #1718. Ein Mietvertrag nennt ab 01.04.2021 eine Vorauszahlung von
190 € (Betriebs- und Heizkosten zusammen). Ein Schreiben vom 27.01.2025
erhöht zum 01.04.2025 die Kaltmiete von 900 auf 1.035 €, die Garage von 75
auf 85 €, und nennt die Vorauszahlung „bisher 235 €, künftig 235 €“. Das
System kennt bis zum 31.03.2025 nur die 190 €.

Die Lesung trägt den bisherigen Betrag mit (`alt_laut_blatt`), und die
Anpassung speichert ihn (`vorauszahlung_*_alt_cent`, Migration 0042). Nichts
verglich ihn mit der Stufe, die das System für den Tag vor dem Stichtag
kennt. Die Abrechnung 2025 rechnete Januar bis März still mit 190 €: drei
Monate zu je 45 € zu wenig Vorauszahlung, zu Lasten des Mieters, ohne
Hinweis. Seit wann die 235 € galten, sagen die Unterlagen nicht; das
Schreiben belegt nur, dass sie an seinem Datum galten.

Lasse hat am 2026-11-16 und 2026-11-17 entschieden:

1. Beim Übernehmen des Schreibens merken, nicht fragen. Weicht die
   bisherige Vorauszahlung laut Schreiben von der Stufe am Tag vor dem
   Stichtag ab, speichert der Server die Abweichung am Mietverhältnis:
   Betrag laut Schreiben, Betrag laut System, Briefdatum, Stichtag.
2. Erst beim Erstellen der Abrechnung fragen, und nur, wenn sie es betrifft:
   der Zeitraum beginnt vor dem Briefdatum, und Monate zwischen seinem Beginn
   und dem Stichtag sind betroffen. Sinngemäß: „Galten die 235 € schon vor
   dem 01.01.2025?“, mit dem Beginn des Zeitraums der Abrechnung, die gerade
   entsteht. Ja: die 235 € ab Beginn des Zeitraums. Nein: die Monate zwischen
   Beginn des Zeitraums und dem Monat des Schreibens zur Auswahl, der Monat
   des Schreibens vorgewählt; die 235 € ab dem gewählten Monat. Die Antwort
   wird gemerkt und nicht wieder gefragt.
3. Ohne Antwort hält die Abrechnung an, wie bei fehlender Wohnfläche oder
   Personenzahl (ADR 0288).
4. Beginnt der Zeitraum erst nach dem Briefdatum und vor dem Stichtag, gelten
   die 235 € ohne Frage, ab Beginn des Zeitraums oder ab dem Monat des
   Schreibens, mit einem Hinweis in einer Zeile. Kein Monat zwischen
   Briefdatum und Stichtag rechnet ohne Frage mit dem falschen Betrag.
5. Nennt das Schreiben eine andere bisherige Kaltmiete, gilt sie ohne Frage
   ab dem Monat des Schreibens, mit einem Hinweis beim Übernehmen. Für frühere
   Monate belegt das Schreiben nichts. Die Kaltmiete geht nicht in die
   Betriebskostenabrechnung ein. Andere Mietbestandteile wie die Garage nur,
   wenn es ohne Mehraufwand geht.
6. Das System rechnet nichts um und deutet nichts (Regel 3). Ob eine
   Vorauszahlung rückwirkend gelten darf, ist eine Rechtsfrage und ungeprüft.

Nach dem ersten Bau hat Lasse am 2026-11-17 zwei Punkte nachgeschärft:

7. Nicht fragen, wenn beide Antworten dasselbe ergeben. Liegt das Schreiben
   im ersten Monat des Zeitraums, hätte die Monatsliste nur diesen einen
   Monat, und „davor“ wie „ab diesem Monat“ ergeben für diese Abrechnung
   dieselben Monate. Dann fragt die Abrechnung nicht, hält nicht an, rechnet
   ab Beginn des Zeitraums mit dem Betrag laut Schreiben und sagt es in einer
   Zeile. Allgemein: gefragt wird nur, wenn mindestens zwei verschiedene
   Ergebnisse möglich sind. Sein Testfall: Schreiben vom 27.01.2025,
   Abrechnung 2025, keine Frage, Januar bis März 235 €.
8. Für alles Mitvermietete wie für die Kaltmiete. Nennt das Schreiben für
   eine mitvermietete Sache (Garage, Stellplatz) einen anderen bisherigen
   Betrag, als das System kennt, gilt er ohne Frage ab dem Monat des
   Schreibens, mit einem Hinweis in einer Zeile. Sein Beispiel: Garage
   75 → 85 € im Schreiben, im System 70 € bekannt, also ab Januar 2025 75 €.
   Das ersetzt den letzten Satz von Punkt 5.

Den Rest dieser Entscheidung hat festgelegt, wer gebaut hat.

## Entscheidung

**Erstens, gemerkt wird an der Anpassung aus dem Schreiben.** Briefdatum,
Stichtag und der Betrag laut Schreiben stehen dort schon. Dazu kommen die
Vorauszahlung laut System am Tag vor dem Stichtag (gesetzt genau dann, wenn
das Schreiben eine andere nennt), der Zeitpunkt der Antwort und der Tag, ab
dem die Antwort eingetragen hat. Gezählt wird nur eine Stufe, die vor dem
Monat des Schreibens beginnt; beginnt sie später, ist das Schreiben älter als
sie und sagt über sie nichts. Gemerkt wird bei jeder Erhöhung aus einem
Schreiben, beim Übernehmen mit dem Vertrag wie auf der Seite des Dokuments,
nicht bei einer reinen Bestätigung und nicht bei einer Anpassung von Hand.

**Zweitens, der Monat des Schreibens ist der erste, den das Schreiben
belegt.** Bis zu seinem Datum galt der Betrag nachweislich, und Lasse in
Punkt 4: „weil das Schreiben sie dort belegt“. Kam das
Schreiben erst nach dem Stichtag, ist es der Monat des Tages davor.

**Drittens, gefragt wird genau dann,** wenn die Mietzeit im Zeitraum vor dem
Datum des Schreibens und vor dem Stichtag beginnt, der erste fragliche Monat
in den Zeitraum fällt, an ihm noch nicht der Betrag laut Schreiben
eingetragen ist und mindestens zwei Antworten für diesen Zeitraum
verschieden rechnen (Punkt 7). Gezählt wird so: jeder Monat der Liste, der
im Zeitraum liegt, ist ein Ergebnis, alle Monate nach seinem Ende zusammen
eines, und „davor“ rechnet hier wie der erste fragliche Monat. Bleibt nur
ein Ergebnis, liegt das Schreiben im ersten fraglichen Monat, und es gilt
der Fünfte Punkt. Der erste fragliche Monat ist der erste Monatserste der
Mietzeit im Zeitraum, aber nie vor dem Monat nach dem Beginn der Stufe, die
das System kennt (an ihrem Beginn galt nachweislich sie), und nie nach dem
Monat des Schreibens. Die Frage nennt diesen Monat: „Galt sie schon vor dem
01.01.2025?“. „Davor“ gibt es nur, wenn der Betrag vor ihm gegolten haben
kann; sonst fragt sie nur, ab welchem Monat. Die Liste reicht von diesem
Monat bis zum Monat des Schreibens, liegt also nie vor dem Beginn des
Zeitraums, und darf über sein Ende hinausgehen: bei der Abrechnung 2024 heißt
„Januar 2025“, dass 2024 ganz mit dem alten Betrag rechnet.

**Viertens, die Antwort wird eine Mietanpassung von Hand** mit dem Betrag
laut Schreiben, ab dem Tag der Antwort. Bei „davor“ steht der Stichtag nicht
fest: die Stufe beginnt am ersten fraglichen Monat und trägt als frühesten
Tag den Monat nach dem Beginn der bekannten Stufe, die Form aus ADR 0236. Die
Anpassung aus dem Schreiben merkt sich die Antwort, und diese Frage kommt
nicht wieder. Wird später ein früherer Zeitraum abgerechnet, den die Spanne
berührt, fragt dort die Frage nach dem unbekannten Stichtag aus ADR 0236.

**Fünftens, Punkt 4 und Punkt 7 rechnen ab dem Monat des Schreibens, nur in
der Abrechnung.** Beginnt der Zeitraum am oder nach dem Datum des Schreibens,
oder wird nach Drittens nicht gefragt, weil nur ein Ergebnis bleibt, bekommt
die Rechnung eine Stufe mit dem Betrag laut Schreiben ab seinem Monat, und
ein Hinweis sagt es, derselbe in beiden Fällen. In die Datenbank geht sie nicht. Dieselbe
Stufe sieht die Prüfung im Schritt Kosten.

**Sechstens, Kaltmiete und mitvermietete Sachen werden beim Übernehmen
eingetragen,** ab dem Monat des Schreibens; was bis dahin galt, bleibt davor
stehen. Die Lesung des Schreibens nennt je Sache den bisherigen Betrag
schon (`betrag_alt`, seit ADR 0479); das Leseschema bleibt, wie es ist. Der
Betrag einer Sache hängt an einer Stufe der Kaltmiete (Migration 0056). Weicht
nur eine Sache ab, entsteht deshalb ab dem Monat des Schreibens eine Stufe
mit der bisherigen Kaltmiete; sie erbt die übrigen Sachen von der Stufe
davor, und die abweichende bekommt den Betrag laut Schreiben. Verglichen
wird eine Sache nur, wenn ihre Art im Schreiben einmal vorkommt, am
Mietverhältnis genau eine Sache dieser Art steht (dieselbe Zuordnung wie für
den neuen Betrag) und das System für sie am Tag vor dem Stichtag einen
Betrag kennt. Die Antwort auf das Übernehmen trägt je Kaltmiete und je Sache
den Hinweis in einer Zeile.

## Begründung

**Warum an der Anpassung und nicht in einer eigenen Tabelle.** Drei der vier
Angaben aus Punkt 1 stehen dort seit Migration 0042. Entfernt der Vermieter
die Anpassung, fällt die Abweichung mit ihr, ohne dass etwas aufzuräumen ist.
Eine Tabelle bräuchte dieselben Angaben noch einmal, eine Zugriffsregel und
einen Rückweg.

**Warum der Monat des Schreibens zählt.** Gerechnet wird je Monat
(`betragImZeitraum`). Das Schreiben sagt „bisher“: das ist die Vorauszahlung,
die in seinem Monat galt. Eine Stufe ab dem Tag des Schreibens teilte den
Monat nach Tagen, für einen Betrag, der monatlich gezahlt wird.

**Warum die Frage den ersten fraglichen Monat nennt und nicht immer den
Beginn des Zeitraums.** Beginnt die bekannte Stufe im Zeitraum, etwa mit dem
Vertrag im April, wäre „schon vor dem 01.01.?“ eine Frage, deren Ja dem
Vertrag widerspricht.

**Warum die Liste bis zum Monat des Schreibens reicht und nicht bis zum
Stichtag.** Lasses Punkt 2 sagt es, und ein späterer Monat widerspräche dem
Schreiben. Im Fall aus dem Issue enthält die Liste deshalb nur den Januar,
und Ja wie Nein ergeben für 2025 dasselbe.

**Warum dann nicht gefragt wird.** Eine Frage, deren Antworten dasselbe
ergeben, hält die Abrechnung an, ohne dass der Vermieter etwas entscheidet
(Punkt 7). Gezählt werden die Ergebnisse für den Zeitraum dieser Abrechnung,
nicht für spätere: „davor“ hinterließe zwar eine Stufe mit unbekanntem
Stichtag für frühere Zeiträume, aber die fragt dort ohnehin, wer einen
früheren Zeitraum abrechnet (ADR 0236). Gerechnet wird ab dem Monat des
Schreibens und nicht gespeichert, wie in Punkt 4: es ist derselbe Beleg für
dieselben Monate.

**Warum die Sachen an einer Stufe der Kaltmiete.** Eine zweite Zeitachse für
die Sachen gibt es nicht (Migration 0056), und sie anzulegen wäre ein Umbau.
Eine Stufe mit unveränderter Kaltmiete ist das, was eine Mieterhöhung nur
für die Garage heute schon anlegt (ADR 0479, Punkt 7). Fehlt am System ein
Betrag für die Sache, ist für diese Stufe nichts vereinbart; das Schreiben
nennt dann keinen anderen Betrag als das System, sondern den ersten, und das
ist ein anderer Fall.

**Warum die Antwort eine Anpassung von Hand ist.** Dann steht die Stufe
überall, wo die Vorauszahlung gelesen wird: in den Stammdaten, den Finanzen,
den Mieteingängen und jeder späteren Abrechnung, mit ihrer Herkunft. Und bei
„davor“ übernimmt die vorhandene Frage nach dem unbekannten Stichtag den
Rest, statt dass eine zweite Spanne entsteht.

**Warum Punkt 4 nur in der Rechnung steht.** Lasse hat für den Fall
bestätigt, dass nach dem Übernehmen vor dem Stichtag keine neue Stufe steht.
Und eine Abrechnung, die rechnet, schreibt nichts (ADR 0231). Ab Beginn des
Zeitraums und ab dem Monat des Schreibens rechnen hier gleich: der Zeitraum
beginnt am oder nach dem Datum des Schreibens. Der Monat des Schreibens ist
die einfachere Regel, weil er für jeden Zeitraum derselbe ist.

## Verworfene Alternativen

**Beim Übernehmen eine Stufe mit unbekanntem Stichtag anlegen (ADR 0236).**
Die Mechanik gibt es, und sie fragte in der Abrechnung von selbst. Verworfen:
Lasse wollte merken, nicht eintragen, und seine Frage hat eine andere Form
(davor, oder ein Monat).

**Beim Übernehmen die Stufe ab dem Monat des Schreibens schreiben.** Das
löste Punkt 4 in allen Ansichten und ohne Rechnungsstufe. Verworfen, weil
nach dem Übernehmen vor dem Stichtag keine Stufe stehen soll; und in der
Abrechnung 2025 aus dem Issue fragte dann nichts mehr.

**Punkt 4 beim Rechnen in die Datenbank schreiben.** Verworfen nach ADR 0231.

**Eine eigene Tabelle für die Abweichung.** Siehe Begründung.

**Bei nur einem Ergebnis trotzdem fragen, mit einem Monat zur Auswahl.** So
war es zuerst gebaut. Verworfen nach Punkt 7: die Frage entschied nichts.

**Für die Sachen eine Spalte an der Anpassung, gemerkt wie die
Vorauszahlung.** Nicht nötig: die Sachen gehen ohne Frage wie die Kaltmiete,
und die Stufe trägt ihre Herkunft aus dem Schreiben.

**Die Monatsliste bis zum Monat vor dem Stichtag.** Dann ginge „Nein,
Februar“ auch bei einem Schreiben aus dem Januar. Verworfen, weil das
Schreiben die 235 € für Januar belegt.

## Folgen

`abweichungBeimUebernehmen`, `bisherigerBetragFrage`,
`beantworteBisherigenBetrag` und `belegterBetrag` in `lib/bisheriger-betrag.ts`
tragen die Regeln, rein. `trageAnpassungEin` hält den bisherigen Betrag, wenn
der Aufrufer `bisherigenBetragHalten` setzt; das tun die Übernahme mit dem
Vertrag und die Seite des Dokuments, außer bei einer reinen Bestätigung.

Migration 0162: an `mietanpassung` die Spalten
`vorauszahlung_betriebskosten_bisher_cent`,
`vorauszahlung_heizkosten_bisher_cent`, `bisheriger_betrag_geklaert_am` und
`bisheriger_betrag_ab`. Keine neue Tabelle, keine neue Zugriffsregel.

Das Hindernis `bisheriger_betrag_offen` trägt die Frage als fertigen Satz,
die beiden Beträge, den ersten fraglichen Monat und die Monatsliste, die
immer mindestens zwei Monate hat. Die Absage `bisheriger_betrag_monat_waehlen`
kennt deshalb nur noch den Satz mit „von … bis“.
Beantwortet wird über `POST /api/objekte/[id]/abrechnung/[jahr]/bisheriger-betrag`
(`bisherigerBetragBeantworten`). Der Hinweis `bisheriger_betrag_belegt`
steht unter den Hinweisen der Abrechnung, auch im Fall aus Punkt 7. Der
Hinweis zur Kaltmiete steht als `bisherige_kaltmiete` (Kennung
`bisherige_kaltmiete_uebernommen`), der zu den Sachen als Liste
`bisherige_sachen` (Kennung `bisherige_sache_uebernommen`) an der Anpassung
in der Antwort auf das Übernehmen, beim Übernehmen mit dem Vertrag wie auf
der Seite des Dokuments. Für die Sachen kommt keine Migration dazu; 0162
bleibt bei ihren vier Spalten. Die Anzeige von Frage und Hinweisen ist
Nicos Hälfte.

## Offene Punkte

- Ob eine Vorauszahlung rückwirkend gelten darf, ist nicht geprüft. Das
  System fragt nur, was vereinbart und gezahlt war, und trägt es ein.
- [x] Ob bei nur einem Monat überhaupt gefragt werden soll: nein, Lasse am
  2026-11-17 (Punkt 7). Der Sollwert „Nein und Februar: Januar 190 €“ aus dem
  Bauauftrag gilt für ein Schreiben aus dem Februar oder März.
- Anpassungen, die vor Migration 0162 übernommen wurden, tragen keine
  gemerkte Abweichung; sie entsteht beim nächsten Übernehmen.
- Die Stufe aus Punkt 4 steht nur in Abrechnung und Prüfung. Finanzen,
  Mieteingänge und der Vergleich mit eigenen Abrechnungen sehen sie nicht.
- [x] Die Garage und andere mitvermietete Sachen gehen seit Lasses
  Entscheidung vom 2026-11-17 wie die Kaltmiete (Punkt 8). Die Lesung nennt
  ihren bisherigen Betrag schon.
- Kennt das System für eine Sache am Tag vor dem Stichtag keinen Betrag, wird
  nichts übernommen und nichts gesagt. Ob der bisherige Betrag laut
  Schreiben dann eingetragen werden soll, ist nicht entschieden.
- Eine Änderung der Vorauszahlung aus einer eigenen Abrechnung
  (`lib/server/vorauszahlungsaenderung.ts`) nennt auch einen bisherigen
  Betrag und wird nicht gehalten.
