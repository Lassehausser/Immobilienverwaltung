---
id: 0089
titel: Aus einem gelesenen Mietvertrag entsteht ein Vorschlag für die Stammdaten, und jedes Feld sagt, wie sicher es gelesen wurde
status: entschieden
datum: 2026-09-11
bereich: fachlogik
betrifft:
  - lib/server/vertragsvorschlag.ts
  - lib/server/belege.ts
  - lib/vertrag.ts
  - app/api/belege/[id]/vertragsvorschlag/route.ts
  - supabase/migrations/0036_extraktion_gelesen.sql
grundlage: []
verwandt: [0037, 0042, 0045, 0064, 0072, 0073, 0083, 0088]
ersetzt:
geprueft: entfaellt
---

## Kontext

Seit ADR 0072 liest die Software Mietverträge, seit ADR 0088 einen
elfseitigen Vertrag als ein Dokument. Beides war gebaut, geprüft und ohne
Wirkung: die gelesenen Werte lagen in der Extraktion und wurden nie zu Haus,
Wohnung und Mietverhältnis. Der Vermieter musste alles von Hand eintragen,
obwohl es schon dastand.

Das ist Issue #40, und es ist der Grund, warum der geführte Upload heute eine
Sackgasse ist: die Datei wird abgelegt, gelesen, gegengerechnet — und dann
passiert nichts.

Lasse hat am 2026-09-11 entschieden, die Serverseite dafür zu bauen, damit
Nico den Bildschirm dagegen bauen kann.

## Entscheidung

**Der Server schlägt vor, er legt nichts an.** `GET
/api/belege/[id]/vertragsvorschlag` gibt den gelesenen Vertrag in der Form
zurück, die die Stammdatenmaske braucht. Angelegt wird über die Routen, die es
dafür schon gibt — `objektSpeichern` und `mietverhaeltnisseSpeichern` —, und
zwar erst, wenn der Vermieter bestätigt hat. Das ist Regel 8: aus einem
Vorschlag wird erst durch eine Nutzerhandlung ein Datensatz.

**Je Feld kommen vier Auskünfte**, und die zweite ist der eigentliche Zweck:

| | |
|---|---|
| `wert` | in der Form der Maske: Beträge in Cent, Flächen in Hundertstel, Daten als JJJJ-MM-TT |
| `sicherheit` | die kleinste Wortsicherheit, mit der das Feld gelesen wurde |
| `verankert` | ob der wörtliche Ausschnitt auf dem Blatt wiedergefunden wurde |
| `fehlt` | wofür das Feld gebraucht wird, wenn es fehlt — der Satz aus dem Feldverzeichnis, unverändert |

**Die Schwelle zieht der Server nicht.** Ab welchem Wert die Oberfläche ein
Feld markiert, ist seit ADR 0037 offen und bleibt es. Der Server nennt die
Zahl.

**Die Felder sind flach und nicht geschachtelt.** Die Oberfläche zeigt eine
Liste von Feldern; wie sie daraus Objekt, Einheit und Mietverhältnis
zusammensetzt, entscheidet sie.

**`beleg_extraktion` bekommt eine Spalte `gelesen`** (Migration 0036). Sie
trägt, was gelesen wurde, vor der Gegenrechnung.

## Begründung

**Warum der Server nicht anlegt.** Ein Vertrag nennt eine Anschrift, aber nicht
das Wirtschaftsjahr, die Heizungsart oder den Verbrauchsanteil — ein Haus
entsteht daraus nicht vollständig. Und die Entscheidung, ob dieser Vertrag zu
einem vorhandenen Haus gehört oder zu einem neuen, kann niemand außer dem
Vermieter treffen. Eine Route, die beides erriete, wäre genau die Art von
stillem Anlegen, die Regel 8 verbietet.

**Warum die Sicherheit je Feld mitgeht.** Eine Wohnfläche mit einer verlesenen
Ziffer verteilt jede Umlage im ganzen Haus falsch, und sie fällt nirgends auf.
Am gemessenen Vertrag stand die Anschrift bei 0,50 — das schwächste Feld des
ganzen Blattes. Ohne diese Zahl wäre der Prüfbildschirm eine Liste aus
Textfeldern, bei der der Vermieter jedes einzeln nachsehen müsste.

**Warum `null` bei der Sicherheit „keine Aussage" heißt und nicht „unsicher".**
Entweder hat das Modell das Feld nicht gelesen, oder sein wörtlicher Ausschnitt
war im Seitentext nicht wiederzufinden. Beides ist etwas anderes als ein
schwach gelesener Wert, und die Oberfläche soll es unterscheiden können.
Deshalb steht `verankert` daneben.

**Warum `gelesen` eine eigene Spalte braucht.** ADR 0088 hatte das
ausdrücklich verworfen: die Rohfassung stehe schon in
`rohantwort.documentAnnotation`. Für ein einzelnes Blatt stimmt das. Für ein
mehrseitiges Dokument nicht — dessen vereinigte Lesung kommt von keinem
Aufruf, und die Zeile am Kopf trägt `rohantwort: null`.

Aufgefallen beim Bauen: **die geprüfte Fassung eines Mietvertrags führt die
Anschrift gar nicht.** Sie rechnet Beträge, Flächen und Daten nach und reicht
alles andere nicht weiter. Anschrift, Lage der Wohnung, Nutzungsart, IBAN und
Personenzahl — also gerade das, was die Stammdatenmaske braucht — stehen allein
in der Rohfassung. Bei einem einseitigen Vertrag waren sie da, bei einem
elfseitigen nicht, und der elfseitige ist der Normalfall.

## Verworfene Alternativen

**Eine Route, die Haus, Wohnung und Mietverhältnis anlegt.** Siehe Begründung:
sie müsste raten, und das Anlegen gibt es schon.

**Den Vorschlag geschachtelt zurückgeben**, als `Objekteingabe` mit
`Einheitseingabe` darin. Dann hätte jedes Feld seine Sicherheit an einer
anderen Stelle, und die Oberfläche müsste den Baum durchlaufen, um eine
Markierung zu setzen. Flach ist für diesen Zweck die einfachere Form; wer
anlegen will, baut den Baum ohnehin aus den bestätigten Werten.

**Die Schwelle im Server ziehen** und ein `markieren: true` mitschicken.
Bequem, und es hätte eine ungemessene Zahl zur Entscheidung gemacht. ADR 0037
hält die Schwelle seit dem ersten Tag offen, weil sie gemessen werden muss.

**Die geprüfte Fassung um die fehlenden Felder erweitern.** Das wäre der
gründlichere Weg, ändert aber die Form, gegen die `mietvertrag.test.ts` und
die Messstrecke stehen. Die Rohfassung trägt sie ohnehin; sie braucht nur
einen Ort.

## Folgen

2026-09-11: Migration 0036 gibt `beleg_extraktion` die Spalte `gelesen`. Sie
wird in beiden Schreibwegen gefüllt: beim einzelnen Blatt aus der Rohantwort,
beim Kopf eines Dokuments aus der vereinigten Lesung. Damit ist der offene
Punkt aus ADR 0088 erledigt, bevor er jemandem geschadet hat.

2026-09-11: Ein neuer Fehlercode `falsche_art` mit Status 409. Er sagt: der
Beleg ist da, er ist nur der falsche. 409 und nicht 404, weil 404 den Leser
nach einer Kennung suchen ließe, die stimmt.

2026-09-11: `lib/server/vertragsvorschlag.ts` ist neu, dazu die Route und
zwölf Testfälle in `tests/vertragsvorschlag.test.ts`. Unter `app/` ist außer
der Route nichts geändert; `app/anbindung/client.ts` zieht nach, wenn der
Bildschirm gebaut wird.

## Offene Punkte

2026-09-11: **Die Zuordnung zu einem vorhandenen Haus ist noch die des
Belegs.** `objekt_id` kommt aus dem Beleg, also aus der Anschriftsprüfung beim
Eingang (ADR 0065), die über den ganzen Blatttext läuft. Besser wäre die
Anschrift, die der Vertrag selbst nennt — sie steht jetzt im Vorschlag und
ließe sich gegen den Bestand halten.

2026-09-11: **Der Vertrag wird nicht als geprüft markiert.** Wenn der Vermieter
bestätigt hat, sollte `vom_nutzer_geprueft` am Beleg stehen und das entstandene
Mietverhältnis auf ihn zeigen. Beides fehlt, weil es an der Bestätigung hängt
und die in der Oberfläche liegt.

2026-09-11: **Mehrere Mieter haben keinen Platz.** Die Stammdatenmaske führt
genau einen Hauptmieter; der Vorschlag nennt ihn und dazu, wieviele der Vertrag
insgesamt führt. Ein Vertrag mit zwei gleichberechtigten Mietern verliert dabei
einen, und das fällt erst beim Versenden auf.

2026-09-11: **Kein Blatt zum Ansehen.** Der Bildschirm soll das eingescannte
Dokument neben den Werten zeigen; eine Route, die dem Browser die Datei gibt,
existiert nicht. Das ist Teil von Issue #40 und gehört zur Oberfläche, braucht
aber eine Serverseite.

2026-09-11: **Die Umlagevereinbarung und die Verteilerschlüssel gehen nicht
mit.** Der Vertrag liest beide, und beide sind für die Abrechnung wertvoll —
ein im Vertrag genannter Schlüssel schlägt den Standard des Hauses. Sie haben
in der Stammdatenmaske heute keinen Platz.

2026-09-11: **Die Wohnflaeche ist kein Pflichtfeld mehr.** Beim ersten echten
Vorschlag kam sie als fehlend zurueck; der Vordruck des Verlags fuer
Hausbesitzer fragt sie gar nicht ab. ADR 0090 verlegt die Pflicht dorthin, wo
sie wirkt: an das Rechnen. Ohne diese Aenderung waere der Pruefbildschirm nicht
baubar gewesen — das Anlegen der Wohnung waere an der Datenbank gescheitert.
