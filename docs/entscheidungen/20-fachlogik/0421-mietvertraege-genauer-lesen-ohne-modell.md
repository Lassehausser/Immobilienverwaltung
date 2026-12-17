---
id: 0421
titel: Ein Vertragsende aus „frühestens kündbar“ fällt weg, die Lage steht ohne Nebenräume und ohne Vordrucktext, und Pacht, Kaution und gemeinsamer Betrag werden nach Regeln am Text gelesen
status: entschieden
datum: 2026-10-26
bereich: fachlogik
betrifft:
  - lib/beleg/vertragsangaben.ts
  - lib/beleg/wohnungsnummer.ts
  - lib/beleg/pruefung.ts
  - lib/beleg/mietvertrag-schema.json
  - lib/server/vertragsvorschlag.ts
  - lib/meldungen.ts
grundlage:
  - "§ 2 BetrKV"
verwandt: [0219, 0281, 0340, 0341, 0344, 0345]
ersetzt:
geprueft: nein
---

## Kontext

Issue #1317, Testlauf vom 2026-10-22: 21 Mietverträge zu zwei Häusern, zehn
Lesefehler. Der schwerste: in acht von 13 Verträgen eines Vordrucks wurde aus
„läuft auf unbestimmte Zeit … frühestens zum 31.01.2025 ordentlich kündbar“ ein
befristeter Vertrag mit Ende, einer davon ohne Rückfrage; das Mietverhältnis
galt als beendet. Dazu eine Einheit „Vorderhaus“ aus dem Hilfetext eines
Vordrucks, ein Kellerraum im Namen einer Gewerbeeinheit, eine Kaution von 880 €
als 0 €, fünf Sätze auf dem Gewerbevertrag, einer davon falsch, und der Haken
„Betriebs- und Heizkosten in einem Betrag“ bei 15 von 17 Verträgen fehlend.

Lasse am 2026-10-22: „frühestens kündbar“ wird nie ein Ende, ohne Hinweis; die
Lage ohne Nebenräume und ohne Vordrucktext, „Einheit Nr.“ als Nummer; beim
Vordruck der Verwaltung schließt ein Betrag für sämtliche Betriebskosten die
Heizung ein. Am 2026-10-26 (Wunschrunde): „unbestimmte Zeit“ richtet sich nach
dem Kreuz und nicht nach dem gedruckten Text, weil Vordrucke beide
Möglichkeiten tragen. Die durchgestrichene Zahl (480 statt 470) nur messen.

Die Einzelheiten unten hat Claude getroffen. **Von Claude getroffen, zur
Bestätigung durch Lasse.**

## Entscheidung

**Die Regeln laufen am Text der Erkennung, ohne Modell (Regel 3).**

1. **Kein Ende aus einer Kündbarkeit.** Steht das gelesene Ende in einem
   Ausschnitt über die frühestmögliche Kündigung, eine Mindestdauer oder einen
   Kündigungsverzicht, und sagt dieser Ausschnitt weder „endet“ noch
   „befristet“, fällt das Ende weg und der Vertrag ist unbefristet, ohne
   Hinweis (`endeNurKuendbarkeit`). Geprüft werden die Fundstellen von Ende
   und Befristung und auf den Seiten jede Stelle mit diesem Datum; zählt eine
   davon als echtes Ende, bleibt es. Das gedruckte „unbestimmte Zeit“ zählt
   nicht.
2. **Die Lage ohne Nebenräume.** Nach einem Trenner („,“, „;“, „b)“, „und“,
   „sowie“, „nebst“) wird vor Keller, Kellerraum, Stellplatz, Garage,
   Dachboden, Speicher, Abstellraum und Bodenraum abgeschnitten
   (`lageOhneNebenraeume`); eine Lage, die mit dem Wort beginnt, bleibt. Ein
   vorangestelltes „a)“, eine Klammer, die nur die Art der Einheit nennt, und
   der Doppelpunkt nach dem Geschoss fallen weg: „Erdgeschoss, Einheit Nr. 11“.
3. **Der Hilfetext des Vordrucks auch an der Fundstelle.** Ist die Fundstelle
   der Lage der kleingedruckte Hilfetext, ist die Lage leer und wird gefragt
   (ADR 0340, Punkt 3).
4. **„Einheit Nr.“ ist eine Nummer**, wie „Wohnung Nr.“; „Einheit“ allein ohne
   „Nr.“ oder „Nummer“ nicht.
5. **Die Lage stützt sich auf die Nummer derselben Zeile.** Findet sich die
   Fundstelle der Lage nicht wieder, und steht hinter der sicher gelesenen
   Wohnungsnummer dieselbe Lage, nur anders geschrieben („2.OG re“ für „2. OG
   rechts“), gilt die Lage als so sicher gelesen wie die Nummer
   (`lageNebenDerNummer`).
6. **Die Pachtsache ist keine zweite Sache.** Hat ein Betrag die Kaltmiete und
   eine Sache, deren Name die vermietete Einheit selbst nennt (Gewerbeanteil,
   Gewerbeeinheit, Pachtsache, Geschäftsraum, Laden, Praxisraum), bleibt die
   Kaltmiete und die Sache fällt ohne Hinweis weg.
7. **Der Satz zur Mehrwertsteuer** kommt aus dem Katalog
   (`vertrag_mehrwertsteuer`): „Im Vertrag ist Mehrwertsteuer vereinbart.
   Übernommen sind die Beträge ohne Mehrwertsteuer.“
8. **Ein Betrag mit Erläuterung in Klammern** wird ohne sie gelesen: „880.- €
   (entspricht zwei Monatsmieten)“ ist 880 €. Steht in der Klammer ein zweiter
   Betrag, bleibt alles, wie es ist.
9. **Der gemeinsame Betrag** wird gesetzt, wenn die Heizkostenzeile „d + e“
   sagt, oder wenn eine Vorauszahlung für „sämtliche Betriebskosten“ dasteht
   und keine eigene Heizkostenzeile. Die Anmerkung des Modells zählt nur noch
   mit ganzen Wörtern („Heizkosten“ und „in einem Betrag“, „zusammen“,
   „gemeinsam“), nicht mehr „beheizte“ oder „Restbetrag“.
10. **Der Fragebogen** sagt zusätzlich: Nebenräume und Hilfetext gehören nicht
    in die Lage; die Fundstelle der Lage mit allen Beschriftungen; „frühestens
    kündbar“ ist kein Ende; „Miete Stellplatz … €“ ist eine Mietsache mit
    Betrag; bei Gewerbe und Pacht ist die verpachtete Einheit die Kaltmiete.

## Begründung

Das falsche Ende ist der einzige Fehler des Laufs, der still in den Bestand
geht und Abrechnungen verändert. Eine Regel am Satz um das Datum fängt ihn
unabhängig davon, wie sicher die Zeile gelesen ist; die Rückfrage aus ADR 0345
hing an der Lesesicherheit, und gerade der sauberste Druck ging durch.

Am Satz um das Datum und nicht am gedruckten „unbestimmte Zeit“, weil ein
Vordruck beide Möglichkeiten trägt und das Kreuz entscheidet (Lasse,
2026-10-26). Ein Datum, das zugleich in einem Satz mit „endet“ steht, bleibt:
im Zweifel gilt das Ende und die Rückfrage aus ADR 0345.

Abschneiden statt verschieben bei den Nebenräumen, weil das Modell den Keller
ohnehin als Sache liest; er stand doppelt da.

Die Pachtsache still, weil der schwere Hinweis den Vermieter etwas prüfen
hieße, das stimmt. Eine andere Sache mit demselben Betrag, etwa eine Garage,
wird weiter gemeldet.

„Sämtliche Betriebskosten“ nur an diesem Wortlaut, weil Lasse für diesen
Vordruck entschieden hat. Ob § 2 BetrKV die Heizkosten allgemein einschließt,
ist ungeprüft.

## Verworfene Alternativen

**„Unbestimmte Zeit“ im Absatz macht unbefristet** (Lösungsvorschlag 1 im
Issue). Lasse am 2026-10-26: auf einem Vordruck steht beides.

**Ein Hinweis zum weggefallenen Ende.** Lasse am 2026-10-22: ohne Hinweis.

**Die Lage am Wert selbst im Seitentext verankern** (Teil von Vorschlag 4).
Der Wert ist ausgeschrieben, das Blatt abgekürzt; die Nummer derselben Zeile
ist der sichere Anker, und sie war im Lauf da.

**Die durchgestrichene Zahl bauen** (Vorschlag 7). Nur messen, nach dem
Auftrag; siehe Offene Punkte.

## Folgen

- ADR 0340, 0281, 0344 und 0345 nennen diese Entscheidung in ihren Folgen.
- Die Nachprüfung nach ABLAUF.md: `baueVorschlag` über die gesicherten
  Lesungen des Laufs gegen TF4 bis TF8; für TF5 bis TF8 nach einer neuen
  Lesung, weil Lage, Stellplatz und Kaution auch am Fragebogen hängen. Die
  Lesungen liegen lokal beim Tester.
- Tests in `tests/mietvertrag-genauer-lesen.test.ts`, mit der Gegenprobe:
  „endet automatisch am 30.09.2027“ bleibt befristet.

## Offene Punkte

- Die durchgestrichene Zahl (480 statt 470): nicht gemessen. Die Lesungen des
  Laufs liegen lokal beim Tester. Zu messen ist, ob im erkannten Text der
  Seite 3 des Vertrags im Erdgeschoss links (zweites Haus) eine Spur der
  Streichung steht; nach #982 kommen Streichungen im Text nie an.
- Die handschriftliche Kaution (#1239): ebenso nicht gemessen.
- Ob § 2 BetrKV die Heizkosten einschließt: Rechtsfrage, ungeprüft.
- Ob Lasse die Punkte 1 bis 10 so will: von Claude getroffen, zur Bestätigung
  durch Lasse.
