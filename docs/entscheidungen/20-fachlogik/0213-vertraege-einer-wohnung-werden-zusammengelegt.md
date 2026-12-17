---
id: 0213
titel: Der Server erkennt Haus und Wohnung eines Vertrags wieder, das jüngste begonnene Mietverhältnis ist das aktuelle, und zusammengelegt ist erst nach Bestätigung
status: ersetzt
datum: 2026-09-28
bereich: fachlogik
betrifft:
  - lib/beleg/wiedererkennung.ts
  - lib/server/wiedererkennung.ts
  - lib/beleg/bloecke.ts
  - lib/beleg/verankerung.ts
  - lib/beleg/objektzuordnung.ts
  - lib/beleg/vertragsangaben.ts
  - lib/anschrift.ts
  - lib/server/blatt.ts
  - lib/server/uebernahme.ts
  - lib/server/vertragsvorschlag.ts
  - lib/server/stammdaten.ts
  - lib/server/feldabgleich.ts
  - lib/server/belege.ts
  - lib/server/profil.ts
  - lib/vertrag.ts
  - components/pruefbildschirm.tsx
  - app/api/belege/[id]/blatt/route.ts
  - app/api/belege/[id]/uebernahme/route.ts
  - app/api/belege/[id]/frueherer-vertrag/route.ts
  - supabase/migrations/0038_blatt_und_uebernahme.sql
  - supabase/migrations/0060_zuordnungsabgleich_und_frueherer_vertrag.sql
grundlage:
  - "§ 556 Abs. 3 BGB"
verwandt: [0026, 0065, 0083, 0147, 0173, 0191, 0203, 0206]
ersetzt: 0092
geprueft: nein
---

## Kontext

Am 2026-09-25 hat Lasse die Einrichtung mit echten Verträgen benutzt. Zwei
Dinge sind dabei aufgefallen (Issue #432).

**Verträge derselben Wohnung stehen unverbunden nebeneinander.** Vormieter und
Nachmieter derselben Wohnung werden zu zwei Wohnungen, und welcher Vertrag
gerade gilt, sucht der Vermieter selbst heraus. Das betrifft fast jedes
Objekt, denn fast jedes hatte schon einen Mieterwechsel.

**Ein Lesefehler macht aus einem Haus zwei.** „Brakonistrasse" und
„Barkomistrasse" gelten als zwei Häuser. Der Bestand besteht aus Scans, und
Lesefehler dieser Art sind dort der Normalfall.

Beides ist die Folge von zwei geltenden Festlegungen:

- ADR 0092: „Für die Wohnung gibt es **keinen Vorschlag**." Die Begründung
  dort: eine Lage wird in jedem Vertrag anders geschrieben, und es gibt kein
  Verfahren, sie gegen den Bestand zu halten.
- ADR 0065, übernommen von ADR 0092 für die Anschrift des Vertrags: das Haus
  wird nur bei gleicher Zeichenkette vorgeschlagen, und „bei Zweifel kein
  Vorschlag". Eine ungefähre Übereinstimmung ist genau so ein Zweifel.

Dazu kommen drei Befunde vom Code auf `main` (53ddd5f), nachgelesen am
2026-09-28 (Kommentar in #432):

- **Die Rechnung kann den Mieterwechsel.** Liegen Vor- und Nachmieter an
  derselben Wohnung mit richtigem Beginn und Ende, teilt sie tageweise auf;
  Leerstand trägt der Vermieter (ADR 0026). Am Kern ändert diese Entscheidung
  nichts.
- **Überschneidung ist heute ein Serverfehler.** Die Datenbank weist
  überlappende Mietverhältnisse einer Wohnung ab, und beim Vermieter kommt
  das als allgemeiner Fehler an.
- **Ein gelesenes Mietende wird ohne Rückfrage übernommen** (Issue #424).
  Das bleibt so; Lasse hat es am 2026-09-28 entschieden, #424 wird nicht
  gebaut. Für die Zusammenlegung heißt das: ein älterer Vertrag kann ein Ende
  tragen, das nach dem Einzug seines Nachfolgers liegt, weil ein Datum im
  Vertrag oft kein Auszug ist.

Weil eine ADR entweder gilt oder ersetzt ist und es kein „teilweise ersetzt"
gibt, führt diese Entscheidung die unveränderten Festlegungen aus ADR 0092 mit
(Punkt 9). Sie ist danach die einzige geltende Fassung. Dasselbe Vorgehen wie
ADR 0097 gegenüber ADR 0021.

## Entscheidung

**Der Server schlägt vor, welches vorhandene Haus und welche vorhandene
Wohnung ein Vertrag meint, und nennt den Grund. Zusammengelegt ist erst, wenn
der Vermieter es bestätigt. Von mehreren Mietverhältnissen einer Wohnung ist
das mit dem jüngsten schon begonnenen Beginn das aktuelle, und es löst die
älteren ab, ohne nach dem Auszug zu fragen.**

Im Einzelnen:

**1. Das Haus wird trotz Lesefehlern wiedererkannt.** Verglichen wird die
Anschrift, die der Vertrag selbst nennt, gegen die Häuser im Bestand.

- **Die Hausnummer muss genau gleich sein**, ohne Leerzeichen und ohne
  Rücksicht auf Groß- und Kleinschreibung; 14 ist nicht 14a.
- **Die Postleitzahl muss genau gleich sein, wenn sie gelesen ist.** Ist keine
  gelesen, entscheidet der Ort, mit derselben Staffel wie der Namensteil der
  Straße. Ohne Postleitzahl und ohne Ort gibt es keinen Vorschlag.
- **Der Straßenname wird in Namensteil und Endung zerlegt.** Die Liste der
  Endungen und die Regeln der Zerlegung stehen in
  `docs/fachwissen/wohnung-wiedererkennen.md`, Abschnitt 1.
- **Eine bekannte Endung gilt als richtig gelesen.** Zwei verschiedene
  bekannte Endungen sind zwei Straßen: „Fährweg" ist nicht „Fährsteg".
- **Eine unbekannte Endung wird auf eine häufige zurückgeführt**, wenn sie
  höchstens zwei Lesefehler von ihr entfernt ist und genau eine häufige am
  nächsten liegt. Sonst gibt es keinen Vorschlag.
- **Im Namensteil sind Lesefehler nach Länge erlaubt**, gemessen am kürzeren
  der beiden: bis drei Buchstaben keiner, vier bis sechs einer, ab sieben
  zwei.
- **Ein Lesefehler** ist ein Buchstabe zu viel, einer zu wenig, einer falsch
  oder zwei benachbarte vertauscht.
- **Formen ohne abtrennbare Endung** („Am Markt", „Straße des 17. Juni") und
  **Zahlen im Straßennamen** werden nur buchstabengleich verglichen.
- **Passt mehr als ein Haus, gibt es keinen Vorschlag**, außer genau eines
  passt buchstabengleich.

**2. Die Wohnung wird über die Lage wiedererkannt.** Nur innerhalb des Hauses
aus Punkt 1 oder eines gewählten, und nur, wenn beide Seiten eine Lage haben.
Verglichen wird die gelesene Lage des neuen Vertrags gegen Bezeichnung und
Geschoss der vorhandenen Wohnung. Steht im Feld Etage der Stammdaten nur eine
Zahl, ist „2“ das 2. OG, „0“ das Erdgeschoss und „-1“ das Untergeschoss.

- Die Lage wird nach `docs/fachwissen/wohnung-wiedererkennen.md`,
  Abschnitt 2, in Gebäudeteil, Geschoss, Seite, Wohnungsnummer und Bauform
  zerlegt und Achse für Achse verglichen.
- **Jede Achse, die eine Seite nennt, muss auch die andere nennen**, mit
  demselben Wert. „UG" und „UG links" sind kein Vorschlag.
- **Ein Wort, das der Katalog nicht kennt, heißt: kein Vorschlag.**
- **Kommt dieselbe Lage im Haus zweimal vor**, oder neben ihr eine genauere
  Fassung („UG" neben „UG links" und „UG rechts"), gibt es keinen Vorschlag.

**3. Das jüngste begonnene Mietverhältnis ist das aktuelle.** Aktuell ist von
mehreren Mietverhältnissen einer Wohnung das mit dem spätesten Beginn, der
nicht nach heute liegt. Eines mit Beginn in der Zukunft ist das kommende; bis
zu seinem Beginn bleibt das bisherige aktuell. Angezeigt wird das aktuelle
oben, darunter die übrigen nach Beginn absteigend.

**4. Das neuere löst das ältere ab, ohne Frage nach dem Auszug.** Es gilt
ein Stichtag: **der 1. Januar des Vorjahres**, gerechnet vom Tag der
Übernahme.

- **Beginnt das neuere vor dem Stichtag,** wird der ältere Vertrag nicht
  übernommen. Er bleibt als Dokument in der Dokumentenliste, gekennzeichnet
  als früherer Mietvertrag, der nicht übernommen ist, und ungeprüft. Aus ihm
  entsteht kein Mietverhältnis; er wirkt auf keine Abrechnung, keine
  Finanzzahl und keine Prüfliste. Er muss nicht bestätigt werden.
- **Beginnt das neuere am Stichtag oder danach,** wird der ältere Vertrag ein
  vollwertiges Mietverhältnis derselben Wohnung. Sein Ende setzt der Server
  auf den Tag vor dem Beginn des neueren, es sei denn, der Vertrag nennt
  selbst ein früheres. Lag Leerstand dazwischen, berichtigt der Vermieter das
  Datum.
- **Steht das ältere schon als Mietverhältnis im Bestand,** bleibt es stehen
  und bekommt sein Ende nach derselben Regel; seine offenen Stufen (Kaltmiete,
  Vorauszahlung, Personenzahl) enden mit ihm. Gelöscht wird nichts
  (ADR 0191).
- **Nennt das ältere ein Ende nach dem Beginn des neueren,** wird es auf den
  Tag davor gesetzt, und die Bestätigung nennt beide Daten („bis zum
  31.05.2026, bisher 30.11.2027“). Das ist die Folge daraus, dass ein
  gelesenes Ende weiter von selbst übernommen wird (Kontext).
- **Beginnen zwei am selben Tag, oder überschneidet sich ein weiteres,**
  stimmt der Bestand selbst nicht. Dann wird nichts gekürzt, sondern ein
  Befund gezeigt, mit Mieter und Daten.
- **Die Abweisung überlappender Mietverhältnisse** durch die Datenbank kommt
  beim Vermieter als dieser Befund an, nicht als allgemeiner Serverfehler.

**5. Bestätigt wird vor dem Anlegen, mit einem eigenen Knopf.** Der
Prüfbildschirm zeigt den Vorschlag mit seinem Grund („Straße bis auf zwei
Buchstaben gleich. Hausnummer und Postleitzahl stimmen überein.“, „Die Lage
„1. Stock links“ passt zur vorhandenen Einheit „1. OG li.“.“) und das
Ergebnis („Aktuell: Anna Beispiel, seit dem 01.06.2026. Vorher: Max Muster,
bis zum 31.05.2026.“). Der Knopf erscheint nur, wenn eine Zusammenlegung
vorgeschlagen ist.

- **Bestätigen** schickt die Wahl mit der Bestätigung zum Server. Ändert sich
  dabei ein Ende, das des Vormieters oder das eigene, legt der Server nur mit
  dieser Bestätigung an; ohne sie antwortet er mit dem Satz, der zu
  bestätigen ist. Dieselbe Form wie das Häkchen für zwei Häuser an einer
  Anschrift (ADR 0147): eine Sperre, die nur im Browser sitzt, ist keine.
- **Die älteren Mietverhältnisse** aus Punkt 4 muss der Vermieter nicht
  einzeln bestätigen; die eine Bestätigung deckt sie.
- **Trennen** legt für den Vertrag eine eigene Wohnung oder ein eigenes Haus
  an.
- **Ein früherer Vertrag** wird über einen eigenen Zugang abgelegt. Der
  Server rechnet dort selbst nach, dass der Stichtag greift, und legt sonst
  nichts ab.
- **Eine automatische Übernahme** ohne Prüfbildschirm (ADR 0203 und 0206,
  noch nicht gebaut, Issue #390) legt nie zusammen. Ein Vertrag, dessen
  Vorschlag eine Zusammenlegung enthält, geht auf den Prüfbildschirm.

**6. Jeder Vorschlag und jeder verpasste wird festgehalten.** Damit die
Schwellen aus Punkt 1 und die Gleichsetzungen des Katalogs später an echten
Fällen nachgestellt werden können.

- Festgehalten werden die gelesene Anschrift und Lage, das vorgeschlagene Haus
  und die vorgeschlagene Wohnung mit ihrer Anschrift und Lage, die Zahl der
  Lesefehler im Namensteil, die Endung wie gelesen und wie zurückgeführt, und
  der Ausgang: bestätigt, getrennt, anders gewählt oder Straße berichtigt,
  dann mit dem eingetippten Wert.
- **Ein verpasster Vorschlag** ist ein Vertrag ohne Vorschlag, bei dem der
  Vermieter ein vorhandenes Haus oder eine vorhandene Wohnung wählt. Er wird
  mit denselben Angaben festgehalten und dem Ausgang „ohne Vorschlag
  gewählt". Er ist der wertvollere Messpunkt: er zeigt, wo die Schwelle zu
  eng ist.
- Wie beim Feldabgleich (ADR 0173): nur einfügen und lesen, und ein Fehler
  beim Ablegen hält die Übernahme nicht auf.

**7. Kein Modell entscheidet.** Verglichen werden Zeichenketten gegen einen
festen Katalog, nachvollziehbar und wiederholbar. Das Modell liest Anschrift
und Lage, wie bisher; was daraus folgt, rechnet der Server (Regel 3).

**8. Bestehende Daten werden nicht nachträglich zusammengeführt.** Die Regeln
gelten ab dem Einbau für jeden neu übernommenen Vertrag.

**9. Unverändert aus ADR 0092:**

- Die Datei geht als kurzlebige signierte URL heraus, nicht als gerendertes
  Bild.
- Die Brücke vom Feld zum Block läuft über denselben Zeichenvergleich wie die
  Verankerung; das Ergebnis hängt als `fundstelle` am Feld.
- Es zählt das Minimum der Wortsicherheit über den ganzen Block, nie der
  Durchschnitt.
- Eine Schwelle zieht der Server nicht; sie steht als `SCHWELLE_KLAR` in der
  Oberfläche.
- Die Kästen gehen aufgerichtet und in Prozent der Seite heraus;
  `beleg.ausrichtung` hält die Drehung.
- Die Übernahme legt aus dem Rumpf an, aus dem, was der Vermieter bestätigt
  hat, nicht aus einem erneut eingelesenen Vorschlag.
- Das Haus findet der Vertrag über seine **eigene** Anschrift, nicht über den
  ganzen Blatttext. Geändert ist nur, wie verglichen wird (Punkt 1).

## Begründung

**Warum jetzt doch ein Vorschlag für die Wohnung.** ADR 0092 hat ihn
verworfen, weil es kein Verfahren gab, eine Lage gegen den Bestand zu halten.
Der Katalog in `docs/fachwissen/wohnung-wiedererkennen.md` ist dieses
Verfahren: jede Schreibweise wird auf Achsen zurückgeführt, und alles
Unbekannte endet in „kein Vorschlag". Und der Preis des Nichtvorschlagens ist
seit dem 2026-09-25 gemessen: bei echten Verträgen hat der Vermieter die
Zusammengehörigkeit nicht gesehen. Ein Vorschlag, den er nicht bekommt, ist
bei einem Mieterwechsel kein neutraler Zustand, sondern eine zweite Wohnung.

**Warum das mit „bei Zweifel kein Vorschlag" aus ADR 0065 vereinbar ist.**
Der Satz steht dort, weil ein falscher Vorschlag aussieht wie eine Antwort und
bestätigt wird, statt geprüft. Hier sieht er nicht aus wie eine Antwort: er
nennt seinen Grund, er hat einen eigenen Knopf, er wird vom Abschluss nicht
mitbestätigt, und bis zur Bestätigung rechnet keine Abrechnung mit ihm. Wo
der Zweifel nicht aufzulösen ist, bleibt es beim Satz: zwei passende Häuser,
eine unbekannte Endung, ein unbekanntes Wort in der Lage, eine Lage zweimal
im Haus, jedes Mal kein Vorschlag.

**Warum Postleitzahl und Hausnummer genau.** Ein Lesefehler in der
Hausnummer ist kein Fehler im selben Haus, sondern ein anderes Haus:
„Lindenstr. 14" und „Lindenstr. 41" liegen einen Tausch auseinander.

**Warum ohne Postleitzahl der Ort.** Eine fehlende Postleitzahl ist kein
Zweifel am Haus, sondern eine Lücke in der Lesung; der Ort steht oft
ausgeschrieben daneben. Er ist ein Name wie der Namensteil der Straße und
wird wie dieser verglichen. Entschieden von Lasse am 2026-09-28; die erste
Fassung ließ ohne Postleitzahl den buchstabengleichen Vergleich aus ADR 0065
weiterlaufen.

**Warum eine bekannte Endung als richtig gelesen gilt.** Die häufigen
Endungen liegen eng beieinander: steg, steig und stieg je einen Buchstaben,
weg und steg, weg und berg, damm und kamp je zwei. Zwei Lesefehler in der
Endung zuzulassen hieße, „Fährweg 5" und „Fährsteg 5" zu einem Haus zu
machen. Ist die gelesene Endung aber keine bekannte, ist sie sicher falsch
gelesen, und dann ist die nächste häufige die beste Deutung. Der Vorschlag
dazu kam von Lasse.

**Warum die Staffel nach Länge.** Eine feste Schwelle von zwei ist für kurze
Namen zu grob: „Oststraße 5" und „Weststraße 5" liegen zwei Buchstaben
auseinander. An 74 verbreiteten Namensteilen fallen mit fester Schwelle 37
Paare zusammen, mit der Staffel fünf. „Brakoni" hat sieben Buchstaben und
bleibt mit zwei Fehlern erkannt.

**Warum eine Vertauschung ein Fehler ist und nicht zwei.** „brakoni" gegen
„barkomi" ist eine Vertauschung und eine Ersetzung. Zählte die Vertauschung
doppelt, lägen die beiden drei Fehler auseinander, und das Beispiel, das den
Wunsch ausgelöst hat, fiele nicht darunter.

**Warum „UG" nicht „UG links" ist.** Die fehlende Angabe ist genau die, die
zwei Wohnungen unterscheiden würde. Die Folgen sind ungleich: ein verpasstes
Zusammenlegen kostet einen Klick, ein falsches macht aus zwei gleichzeitig
laufenden Mietverhältnissen einen Mieterwechsel, und das trifft Zeitanteil
und Umlage jeder Abrechnung.

**Warum Souterrain nicht UG ist.** Meist ist es dasselbe Geschoss. Am Hang
aber liegt das Souterrain auf der Gartenseite ebenerdig und heißt dort auch
EG, und ein Haus kann ein Souterrain und darunter ein UG haben. Die Vorgabe
war: gleichsetzen, wenn es stimmt, nicht, wenn damit etwas anderes gemeint
sein kann. Hier kann es.

**Warum nicht nach dem Auszug gefragt wird.** Mietverträge sind ganz
überwiegend unbefristet. Ein Vormietervertrag hat deshalb fast nie ein
brauchbares Ende, und ein Datum, das doch darin steht, ist oft kein Auszug
(#424). Eine Frage nach dem Auszug stünde also bei fast jeder
Zusammenlegung. Der Beginn des Nachmieters ist dagegen gelesen und bestätigt,
und der Tag davor ist in der Regel richtig.

**Warum der Stichtag, und warum der 1. Januar des Vorjahres.** Ein älteres
Mietverhältnis ganz wegzulassen, wie ursprünglich vorgeschlagen, rechnet
falsch, sobald der Wechsel in einen Zeitraum fällt, der noch abgerechnet
wird: die Monate des Vormieters gälten als Leerstand, der Vermieter trüge
ihre Kosten, der Vormieter bekäme keine Abrechnung über seine Vorauszahlungen,
und in den Finanzen fehlte seine Miete. Die Abrechnung ist innerhalb von zwölf
Monaten nach Ende des Abrechnungszeitraums zu stellen (§ 556 Abs. 3 BGB, nicht
anwaltlich geprüft). Am 2026-09-28 ist also noch 2025 abzurechnen, 2024 nicht
mehr. Ein Mieter, der vor dem 1. Januar des Vorjahres ausgezogen ist, geht in
keine Abrechnung mehr ein, die das System noch erstellen kann.

**Warum der frühere Vertrag in der Dokumentenliste bleibt.** Er ist ein
Upload des Vermieters. Ein Dokument mit Daten eines früheren Mieters, das er
nicht sieht, kann er auch nicht löschen.

**Warum vor dem Anlegen bestätigt wird.** Heute läuft jeder Vertrag über den
Prüfbildschirm; dort steht der Vorschlag ohnehin vor dem Vermieter, und die
Bestätigung kann mit der Übernahme mitkommen. Ein Zustand „vorläufig
zusammengelegt“ bräuchte den ungeprüften Zustand aus ADR 0206, der noch
nicht gebaut ist, und eine Sperre der Abrechnung dazu. Vorher zu bestätigen
braucht beides nicht. Entschieden von Lasse am 2026-09-28.

**Warum die automatische Übernahme nie zusammenlegt.** ADR 0203 macht das
Abschließen zur Bestätigung, weil der Abschluss die gelesenen Angaben je
Mietverhältnis zeigt: der Vermieter bestätigt, was er vor sich hat. Eine
Zusammenlegung steht nicht vor ihm; sie ist eine Folgerung aus zwei
Verträgen, die er vielleicht nie nebeneinander gesehen hat.

**Warum messen.** Die Schwellen in Punkt 1 und die Gleichsetzungen im Katalog
sind gesetzt, nicht gemessen. Wie weit echte Lesefehler von echten
Straßennamen abweichen, zeigt sich erst an den Berichtigungen der Vermieter.
Ohne Messung gäbe es keinen Weg, die Schwelle begründet zu verschieben.
Angeregt von Lasse am 2026-09-28.

## Verworfene Alternativen

**Feste Schwelle von zwei Lesefehlern im Namensteil und in der Endung.** So
zuerst von Lasse genannt. Fällt aus an „Ost" und „West" im Namensteil und an
„weg" und „steg" in der Endung; siehe Begründung.

**Keine Toleranz in der Endung.** Der Gegenvorschlag in der Sitzung vom
2026-09-28. Er hätte „Brakonistrafse" nicht mehr auf „strasse" zurückgeführt.
Lasses Fassung, bekannte Endungen als richtig gelesen zu nehmen und nur
unbekannte zurückzuführen, fängt beides.

**Ohne Postleitzahl buchstabengleich wie in ADR 0065.** Verworfen von Lasse
am 2026-09-28 zugunsten des Orts; siehe Begründung.

**Der einfache Abstand ohne Vertauschung.** Das Beispiel aus dem Wunsch läge
bei drei Fehlern.

**Ein Modell fragen, ob zwei Anschriften oder zwei Lagen dasselbe meinen.**
Naheliegend, weil das Modell den Text ohnehin gelesen hat. Die Zuordnung
entscheidet aber, in welche Abrechnung ein Mietverhältnis fällt; das ist
Regel 3. Dasselbe Argument wie in ADR 0065.

**Nach dem Auszugsdatum fragen.** Die Frage stünde bei fast jeder
Zusammenlegung; siehe Begründung.

**Jeden älteren Vertrag nur als Hintergrund ablegen.** Lasses erste Fassung.
Rechnet falsch bei einem Wechsel im noch abzurechnenden Zeitraum; siehe
Begründung.

**Den früheren Vertrag unsichtbar ablegen.** Siehe Begründung.

**Vorläufig zusammenlegen und später bestätigen**, wie in der ersten Fassung
dieser Entscheidung. Setzt den ungeprüften Zustand aus ADR 0206 voraus;
siehe Begründung.

**Ein gelesenes Mietende nicht mehr von selbst übernehmen** (#424). Von
Lasse am 2026-09-28 verworfen: das gelesene Ende bleibt im Feld. Die
Zusammenlegung fängt den Fall, in dem es nach dem Einzug des Nachfolgers
liegt.

**„UG" auf „UG links" legen, wenn es im Haus nur eine UG-Wohnung gibt.** Das
setzt einen vollständig angelegten und bestätigten Bestand voraus, den die
Einrichtung gerade erst erzeugt. Wäre später eine eigene Entscheidung.

**Die Überschneidung weiterhin als Fehler abweisen.** Dann legte die
Zusammenlegung bei jedem unbefristeten Vormietervertrag einen Fehler an.

**Bestehende Doppel im Bestand zusammenführen.** Hieße, Mietverhältnisse
umzuhängen. Die Daten, an denen das Problem aufgefallen ist, werden ohnehin
gelöscht.

## Folgen

2026-09-28: **Die Serverseite ist gebaut**, in derselben Einreichung wie diese
Entscheidung:

- `lib/beleg/wiedererkennung.ts`, rein: der Abstand mit Vertauschung, die
  Zerlegung des Straßennamens, der Vergleich zweier Straßen und zweier Orte,
  der Hausvorschlag, die Zerlegung der Lage in Achsen, der Wohnungsvorschlag, das
  aktuelle Mietverhältnis und der Plan der Zusammenlegung. Die Tabellen der
  Fachwissensdatei stehen dort als Daten; `lib/beleg/__tests__/wiedererkennung.test.ts`
  hält sie Zeile für Zeile.
- `lib/server/wiedererkennung.ts`: der Anschluss an den Bestand und die
  Messzeilen.
- Der Vertragsvorschlag trägt `objekt_vorschlag` mit `ungefaehr` und `satz`
  und neu `einheit_vorschlag` mit Grund und Plan der Zusammenlegung. Der
  buchstabengleiche Vergleich über die zusammengesetzte Anschriftszeile
  (`anschriftAus`) ist dort entfallen.
- Die Übernahme nimmt `zusammenlegung_bestaetigt`, setzt das Ende des
  Vormieters vor dem Anlegen und nimmt es zurück, wenn das Anlegen scheitert.
  Sie antwortet mit `vorgaenger_beendet`. Neue Absagen:
  `zusammenlegung_unbestaetigt`, `ueberschneidung`, `frueherer_vertrag`.
- `POST /api/belege/[id]/frueherer-vertrag` legt einen früheren Vertrag ab.
  Die Einrichtung zählt ihn nicht als offenen Vertrag.
- Die Mietverhältnisse kommen das jüngste zuerst, mit `aktuell` am
  aktuellen.
- Die Überschneidung aus der Datenbank kommt als `ueberschneidung` an, auch
  in der Stammdatenmaske.
- Migration 0060: die Tabelle `zuordnungsabgleich` mit Zugriffsregel und
  Isolationstest, und `beleg.frueherer_vertrag`.

2026-09-28: **Die Oberfläche fehlt noch** und gehört Nico: die Markierung mit
Grund und der Knopf auf dem Prüfbildschirm, die Vorbelegung der vorhandenen
Wohnung, `zusammenlegung_bestaetigt` in der Übernahme, der Weg zum Ablegen
eines früheren Vertrags, dessen Kennzeichnung in der Dokumentenliste, und
die Anzeige von `aktuell`. Bis dahin verhält sich die Übernahme für die
heutige Oberfläche wie vorher, mit einer Ausnahme: wählt der Vermieter eine
vorhandene Wohnung mit einem laufenden Mietverhältnis, bekommt er statt eines
Serverfehlers den Satz aus Punkt 5.

2026-09-28: ADR 0092 steht auf `ersetzt`. ADR 0065 bleibt unberührt: der
Belegeingang sucht weiter buchstäblich im ganzen Blatttext.

2026-09-29: **Korrigiert: ein nachgereichter Vormietervertrag fragt jetzt
auch.** Kam der ältere Vertrag nach dem jüngeren und nannte kein Ende, legte
der Server ihn mit dem Tag vor dem Einzug des Nachfolgers an, ohne die
Bestätigung aus Punkt 5 zu verlangen: gezählt wurde nur ein gekürztes Ende,
nicht eines, das erst entsteht. Jetzt gilt jedes Ende, das vom Vertrag
abweicht, als Änderung. Gefunden beim Durchsehen der Oberfläche (#455).

2026-09-29: **Erweitert durch ADR 0223** (#465, #466). Ohne Postleitzahl und
mit einem Ort mit Stadtteil entscheiden Straße und Hausnummer, wenn sie bei
genau einem Haus passen (zu Punkt 1). Passt keine Wohnung über die Lage, wird
sie über denselben Mieter oder aneinander anschließende Zeiträume gesucht, und
die Lage darf dann anders geschrieben sein, aber nicht widersprechen (zu
Punkt 2). Ein „n. Geschoss“ neben dem gezählten Geschoss derselben
Beschreibung ist kein Widerspruch mehr. Für einen ausgezogenen Mieter gilt
derselbe Stichtag (zu Punkt 4), mit derselben Grenze: der Auszug zählt wie der
Einzug eines Nachfolgers am Tag danach. Liegt dieser Tag davor, wird abgelegt,
sonst fragt die Oberfläche, und abgelegt wird jetzt auch ohne erkannten
Nachfolger.

2026-09-30: **Punkt 1 gilt jetzt überall** (ADR 0228): beim Vertrag, beim
Mieterhöhungsschreiben, bei der Rechnung und bei der Warnung beim Anlegen, an
einer Stelle im Code (`lib/anschrift.ts`). **Postleitzahl und Ort nach
ADR 0228:** sie bestätigen nur. Eine abweichende Postleitzahl oder ein
abweichender Ort kostet den Vorschlag nicht mehr, er nennt die Abweichung
(`plz_abweichend`, `ort_abweichend`, der Satz); `ungefaehr` behält seine
Bedeutung aus diesem Punkt und meint nur die Straße. Weichen beide ab, ist es
ein anderer Ort. Ohne
Postleitzahl und Ort entscheiden Straße und Hausnummer. `schlageHausVor`
entfällt; der Vertrag nimmt `findeHaus`.

2026-09-30: **Der frühere Vertrag steht im Archiv** (ADR 0227, gebaut in
Einreichung B2b), unter der Dokumentgruppe Mietvertrag, neben den Schreiben
ohne Wirkung. Quelle bleibt `frueherer_vertrag`: er ist immer eine Handlung
des Vermieters, und der Satz „von der Software eingeordnet“ gilt für ihn
nicht. Ein Mieterhöhungsschreiben in der Zeit eines früheren Vertrags ordnet
die Software selbst ins Archiv ein (Grund `frueherer_vertrag`). Der Vermieter
kann den früheren Vertrag zurückholen: `frueherer_vertrag` wird zurückgenommen,
das Objekt bleibt, und es ist wieder ein offener Vertrag, der übernommen werden
kann, nie ohne Prüfbildschirm. Ein Ende ist beim Ablegen nie gesetzt worden;
ein beim Ablegen angegebener Auszug ist bei der Übernahme wieder anzugeben, die
Antwort sagt es. Der Stichtag wird bei der Übernahme weiter nachgerechnet.

2026-10-05: Ersetzt durch ADR 0285. Geändert ist nur der Satz aus Punkt 9,
dass das Minimum der Wortsicherheit über den ganzen Block zählt: seit 0285
zählt es über die Wörter des eigenen Ausschnitts, also der Zeile. Alles
Übrige gilt dort wortgleich weiter.
- 2026-10-10: Punkt 4 gilt geändert (ADR 0336, Issue #913). Der Stichtag
  ist der Beginn des letzten abgelaufenen Abrechnungsjahres des Hauses, und
  solange es unbekannt ist, zwei Jahre vor heute. Das Ende des älteren
  Mietverhältnisses wird nicht mehr auf den Tag vor dem Beginn des neueren
  gesetzt, sondern bleibt vorläufig, bis Vertrag, eigene Abrechnung oder
  Vermieter den Auszugstag nennen. Ein Vormieter, dessen Ende der Nachfolger
  bestimmt, braucht bei sicher erkannter Wohnung keine Prüfseite mehr
  (Punkt 5).

## Offene Punkte

2026-09-28: ~~**Zwei Vergleichsformen für Anschriften bestehen schon heute
nebeneinander**, und diese Entscheidung bringt eine dritte. Die Warnung aus
ADR 0147 vergleicht buchstäblich, sodass „Musterstrasse" und „Musterstraße"
dort zwei Anschriften sind; die Zuordnung des Belegeingangs gleicht ß und zwei
Abkürzungen aus. Ob die Warnung aus ADR 0147 künftig auch ungefähr gleiche
Anschriften meldet, ist nicht entschieden.~~ **Erledigt am 2026-09-30 mit
ADR 0228:** eine Regel an einer Stelle; die Warnung meldet auch anders
geschriebene und ungefähr gleiche Anschriften (`POST /api/objekte/anschrift`).
Die Sperre folgt dem buchstabengleichen Schlüssel, bis das Formular die
Warnung dort holt (ADR 0228, Offene Punkte).

2026-09-28: **Der Stichtag setzt ein Abrechnungsjahr gleich dem
Kalenderjahr.** Bei einem abweichenden Abrechnungszeitraum kann ein Vormieter,
der kurz vor dem 1. Januar des Vorjahres ausgezogen ist, noch in eine offene
Abrechnung fallen. Zu klären, sobald abweichende Zeiträume vorkommen.

2026-09-28: **Die Finanzen sehen keine Miete vor dem Stichtag.** Ein nicht
übernommener früherer Vertrag trägt keine Mieteinnahmen. Für Kennzahlen über
Jahre vor dem Vorjahr fehlt damit die Miete des Vormieters.

2026-09-28: **Die Schwellen und Gleichsetzungen sind gesetzt, nicht
gemessen.** Punkt 6 misst sie; nachgestellt wird erst, wenn genug Fälle
vorliegen.

2026-09-28: **„links" und „rechts" hängen vom Standpunkt ab.** Zwei
verschiedene Wohnungen können in zwei Verträgen beide „links" heißen. Das
fängt nur die Bestätigung.

2026-09-28: **Die offenen Punkte aus ADR 0092 gelten weiter**, soweit eine
spätere Entscheidung sie nicht erledigt hat. Sie stehen dort unter „Offene
Punkte" und sind hier nicht abgeschrieben, weil einige davon inzwischen
anders stehen könnten und eine ungeprüfte Abschrift sich wie ein geltender
Zustand läse.

2026-09-29: **Ein Mietverhältnis, das am Tag vor dem Stichtag endet, gilt noch
als relevant.** Ein Nachfolger, der am Stichtag einzieht, legt seinen Vormieter
nicht ab (Punkt 4), und seit ADR 0223 fragt ein Auszug am Tag vor dem Stichtag
wie jeder spätere, statt abzulegen — beide Wege behandeln den Vormieter bis zum
31.12. des Vorvorjahres gleich. Die Begründung zu Punkt 4 sagt aber, wer vor
dem Stichtag ausgezogen ist, gehe in keine Abrechnung mehr ein; danach wäre
dieser Vormieter abzulegen. Eine Folge für Geld hat es nicht: sein
Mietverhältnis endet vor jedem Abrechnungszeitraum ab dem Stichtag. Später zu
entscheiden. Gefunden in der zweiten Durchsicht zu ADR 0223.
