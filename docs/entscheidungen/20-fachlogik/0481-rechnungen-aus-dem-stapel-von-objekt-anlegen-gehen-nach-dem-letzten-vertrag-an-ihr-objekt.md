---
id: 0481
titel: Rechnungen, die unter „Objekt anlegen“ mit den Mietverträgen hochgeladen werden, ordnet der Server ihrem Objekt zu, sobald jeder Mietvertrag des Stapels übernommen oder verworfen ist, nach der Regel aus ADR 0352
status: entschieden
datum: 2026-11-09
bereich: fachlogik
betrifft:
  - lib/server/stapel-zuordnen.ts
  - lib/server/belege.ts
  - app/api/belege/stapel-zuordnen/route.ts
grundlage: []
verwandt: [0065, 0294, 0315, 0322, 0352]
ersetzt:
geprueft: entfaellt
---

## Kontext

Issue #1585. Unter „Objekt anlegen“ nimmt die Ablagefläche mehrere Dateien
auf einmal. Aus jedem Mietvertrag entsteht über die Vertragsprüfung ein
Objekt. Eine Rechnung im selben Stapel wird vollständig als Rechnung gelesen,
aber ohne Objekt gespeichert: als sie gelesen wurde, gab es das Haus noch
nicht. Danach steht sie nur unter „Weitere Unterlagen“, und die Liste der
Dokumente fragt bei jeder einzeln, zu welchem Haus sie gehört (ADR 0294,
Issue #794). Gesetzt wird dort nichts. Lasse sah das am 2026-11-09 am eigenen
Bestand als Fehler vor dem Testnutzer-Start.

Ein automatisches Zuordnen gibt es schon für ein Dokument, das mit Objekt
hochgeladen wurde (ADR 0352): nur nach einer gekennzeichneten
Objektanschrift, nur bei `sicher`. Der Stapel aus „Objekt anlegen“ braucht
dieselbe Regel, nur zu einem späteren Zeitpunkt.

Lasse hat am 2026-11-09 zwei Fragen entschieden: den Auslöser („nach dem
letzten Vertrag“) und den Weg zurück („nur in der Rechnungsmaske“).

## Entscheidung

**1. Erst die Objekte, dann die Rechnungen.** Die Reihenfolge des Lesens
bleibt. Zugeordnet wird erst, wenn **jeder Mietvertrag des Stapels**
übernommen, als früherer Vertrag abgelegt oder entfernt ist. Solange einer
offen ist, geschieht nichts. Ein Stapel ohne Mietvertrag ist sofort so weit.

**2. Zugeordnet wird nur eine Rechnung des Stapels**, die ungeprüft ist, kein
Objekt hat, kein Blatt eines anderen Dokuments ist und nicht ohne Karte
übernommen wurde.

**3. Die Regel ist die aus ADR 0352, Punkt 2 und 3.** Nur eine
gekennzeichnete Objektanschrift (Feld der Lesung, Urteil des Textmodells,
Beschriftung wie „Verbrauchsstelle:“), und nur wenn sie `sicher` zu einem
Objekt passt. Gegen den ganzen Bestand, nicht nur gegen die Objekte aus dem
Stapel. Bei `nicht_sicher`, `mehrere`, `keines` oder `unbekannt` bleibt die
Rechnung ohne Objekt, mit der Frage in der Liste wie heute.

**4. Danach ist sie zu prüfen.** Die zugeordnete Rechnung wird nicht ohne
Karte übernommen (ADR 0315), auch wenn sie durchweg klar gelesen ist.

**5. Kein eigener Weg zurück.** Wer eine Rechnung im falschen Haus sieht,
ändert das Objekt in der Rechnungsmaske, wie bei jeder ungeprüften Rechnung.

**6. Die Seite sagt, was geschehen ist.** Die Antwort nennt je zugeordneter
Rechnung ihr Objekt. Jede Zuordnung steht im Protokoll als
`beleg.objekt_erkannt`.

## Begründung

Zum Auslöser (Lasse): Erst wenn alle Häuser aus dem Stapel stehen, ist der
Bestand vollständig, gegen den die Anschrift verglichen wird. Wer nach jedem
Vertrag zuordnet, vergleicht eine Rechnung für Nr. 21a mit einem Bestand, in
dem nur Nr. 21 steht. Ein Knopf wäre ein Klick, den jeder Testnutzer erst
finden muss.

Zur Regel: Sie ist an ADR 0352 schon abgewogen. Die Empfängeranschrift sagt,
wohin die Post ging, nicht wofür die Leistung war. Wohnt der Vermieter in
einem seiner Häuser, stünde sonst jede Rechnung an ihn dort.

Zu Punkt 4 (eigene Festlegung beim Bauen, nicht von Lasse gefragt): Der
Vermieter hat die Zuordnung nicht gesehen, und der einzige Weg zurück ist die
Rechnungsmaske. Eine ohne Karte übernommene Rechnung trüge schon
Kostenzeilen im erkannten Haus, und der Vermieter sähe sie dort nicht mehr
als zu prüfen. „Zum Prüfen bereit“ ist der Wunsch aus dem Issue.

Zu Punkt 5 (Lasse): Ein eigener Knopf auf der Seite wäre ein dritter Weg für
dieselbe Sache. Weil die Rechnung ungeprüft bleibt (Punkt 4), reicht die
Rechnungsmaske.

## Verworfene Alternativen

**Nach jedem übernommenen Vertrag zuordnen.** Schneller sichtbar, aber gegen
einen unvollständigen Bestand (siehe Begründung).

**Ein Knopf „Rechnungen zuordnen“.** Ein Klick mehr, den niemand vermisst,
wenn er fehlt.

**Erst einordnen, dann der Reihe nach lesen** (die Mietverträge zuerst, die
Rechnungen danach mit fertigem Bestand). Ein Umbau des Lesens für einen Fall,
den ein späterer Schritt ebenso löst.

**Jede sicher erkannte Anschrift, auch ohne Kennzeichnung.** Siehe ADR 0352,
dieselbe Gefahr mit der Empfängeranschrift.

**Jede Dokumentart des Stapels zuordnen**, auch Energieausweis oder
Teilungserklärung. Gefragt war die Rechnung; die übrigen tragen keine Kosten,
und ihr Haus ist eine eigene Frage (Offene Punkte).

## Folgen

- `rechnungenDesStapelsZuordnen` in `lib/server/stapel-zuordnen.ts`, die reine
  Regel daneben (`stapelEntschieden`, `zielDerRechnung`). Aufgerufen über
  `POST /api/belege/stapel-zuordnen` mit den Kennungen des Stapels. Die
  Oberfläche sagt nur „jetzt“, nachdem ein Vertrag übernommen, abgelegt oder
  entfernt wurde; ob es so weit ist, prüft der Server selbst. Ein zweiter
  Aufruf findet nichts mehr und ist harmlos.
- Das Objekt geht an den Kopf und jedes Blatt (`setzeObjektDesDokuments`,
  ADR 0263), mit der Datei.
- Keine Migration: die Spalten dafür gibt es.
- Die Anzeige auf der Seite und der Satz unter der Ablagefläche gehören Nico.
- 2026-11-09: **Nach dem Neuladen geht es beim Stapel weiter** (Lasse im Test:
  „Ich sollte immer da wieder zurückkommen, wo ich aufgehört habe“). Bis dahin
  hielt nur die Seite die Kennungen; nach dem Neuladen stand die leere
  Ablagefläche da, und der Auslöser aus Punkt 1 fehlte. Der Stapel wird am
  Server hergeleitet, nicht gespeichert: jeder ungeprüfte Kopf der Station
  `stammdaten` ohne Objekt, der nicht als früherer Vertrag abgelegt ist
  (`offenerStapel`, `GET /api/belege/stapel-zuordnen`). Die Seite nimmt ihn
  wieder auf, solange der Server liest oder ein Vertrag offen ist; sonst steht
  die leere Ablagefläche da. „Neue Dokumente hochladen“ führt aus einem offenen
  Stapel dorthin. Folge der Herleitung: ein älterer, nie entschiedener
  Vertrag derselben Station gehört dazu, bis er entschieden ist.
- 2026-11-09: Gegen den Server wartet die Seite, bis er fertig gelesen hat,
  statt jedes Dokument noch einmal der Reihe nach anzustoßen (ADR 0310, 0311).
  Bei 126 Fotos dauerte das bis dahin rund zwanzig Minuten.
- 2026-11-09: „Wird gelesen“ in der Leseleiste führt zur Seite, die auf die
  Station wartet; für `stammdaten` ist das „Objekt anlegen“.
- 2026-11-09: **Zugeordnet wird jede Art mit Kosten**, nicht nur die Art
  `rechnung` (Lasse: „Für mich ist jedes Dokument mit Kosten eine Rechnung“).
  Maßgeblich ist `traegt_kosten` in `lib/beleg/feldverzeichnis.ts`: Rechnung,
  Abschlagsrechnung, Gebührenbescheid, Versicherungsbeitrag, Mahnung,
  Messdienstabrechnung, Hausgeldabrechnung. Ausgenommen bleibt, was sein Haus
  selbst erkennt (`ERKENNEN_SELBST`). Punkt 2 und der Verweis auf „Rechnung“
  in Punkt 3 lesen sich seitdem so. Die Regel aus ADR 0352 trägt für die
  beiden besonderen Arten gleich gut: eine Messdienstabrechnung nennt ihr Haus
  hinter „Liegenschaft:“, also gekennzeichnet, und geht als ein Dokument mit
  allen Blättern ans Objekt; die Hausgeldabrechnung nennt das Haus der
  Gemeinschaft, und zugeordnet wird nur das Objekt, nicht die Wohnung. Beides
  ist dasselbe, was der Vermieter mit „Zuordnen“ in der Liste täte.
- 2026-11-09: **Ein Stapel, der schon entschieden ist, wird beim Laden noch
  einmal zugeordnet.** Wird nichts mehr gelesen und ist kein Vertrag offen,
  nennt der offene Stapel die Köpfe mit Kosten ohne Objekt (`nachzuordnen`);
  die Seite „Objekt anlegen“ schickt sie an `stapelZuordnen` und sagt, wie
  viele es wurden. So kommt ein Stapel, der vor einer geänderten Regel
  entschieden war, doch noch an sein Objekt.
- 2026-11-09: Dabei gefunden (#1593): eine Hausnummer mit Unternummer
  („18/1“) zerfiel beim Erkennen in zwei Wörter. Ein Haus mit dieser Nummer
  wurde nie erkannt, und „18/1“ im Text galt als sicher passend zu einem Haus
  „18“. Behoben in `lib/beleg/objektzuordnung.ts`; „18“ bleibt ein anderes Haus.
- 2026-11-09: **Punkt 4 gilt nicht mehr: klar Gelesenes wird ohne Klick
  übernommen.** Lasses Entscheidung vom 2026-11-09 („Ja, ohne Klick“), nach
  der Frage beim Prüfen eines Gebührenbescheids: „Wieso muss ich ein klar
  gelesenes Dokument übernehmen?“ Punkt 4 war eine eigene Festlegung beim
  Bauen. Nach der Zuordnung läuft für jede Rechnung des Stapels mit Objekt
  derselbe Schritt wie nach dem Lesen (`uebernimmRechnungOhneKarte`, ADR 0315
  und ADR 0306): nur was durchweg klar ist, wird mit
  `automatisch_uebernommen_am` übernommen, der Rest bleibt zu prüfen. Das gilt
  auch für eine Rechnung, die schon vorher ein Objekt hatte, und beim
  Nachzuordnen nach dem Neuladen. Der Einwand aus Punkt 4, dass der Weg zurück
  nur über die Rechnungsmaske führt, trägt nicht weit: zugeordnet wird nur
  nach einer gekennzeichneten Anschrift und nur bei `sicher`.
- 2026-11-09: Fehlt einem Dokument des Stapels eine Seite, wird es nicht ohne Klick übernommen, auch in der Station `stammdaten`; ein Grundsteuerbescheid an den Vermieter geht mit offener Unternummer zu seinem Haus (ADR 0478, #1608).

## Offene Punkte

- 2026-11-09: Ob andere Unterlagen des Stapels (Energieausweis,
  Teilungserklärung, letzte Betriebskostenabrechnung) ebenso ihrem Haus
  zugeordnet werden sollen.
