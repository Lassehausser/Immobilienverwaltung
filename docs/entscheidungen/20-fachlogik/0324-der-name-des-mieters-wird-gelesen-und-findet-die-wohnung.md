---
id: 0324
titel: Der Name des Mieters wird auf der Messdienstabrechnung und auf der eigenen Abrechnung gelesen und dient allein dazu, die Wohnung zu finden; gespeichert wird er nur in der Lesung
status: entschieden
datum: 2026-10-07
bereich: fachlogik
betrifft:
  - lib/beleg/feldverzeichnis.ts
  - lib/beleg/rechnung-schema.json
  - lib/beleg/messdienst-schema.json
  - lib/beleg/eigene-abrechnung-schema.json
  - lib/beleg/pruefung.ts
  - lib/beleg/verankerung.ts
  - lib/mietername.ts
  - lib/server/mietername.ts
  - lib/belegvorbelegung.ts
  - lib/server/belegentwurf.ts
  - app/api/belege/[id]/entwurf/route.ts
  - app/anbindung/http.ts
  - lib/eigene-abrechnung-zusammenfassung.ts
  - lib/server/eigene-abrechnung.ts
grundlage:
  - "Art. 5 Abs. 1 lit. c DSGVO"
verwandt: [0016, 0056, 0085, 0098, 0224, 0226, 0261, 0272, 0279, 0294, 0301, 0321]
ersetzt: 0040
geprueft: nein
---

## Kontext

Im Testlauf vom 2026-10-06 hat Lasse die Abrechnung eines Messdienstes für
2024 geprüft: ein Einzelblatt für eine Wohnung im Dachgeschoss, drei Zeilen,
zusammen 2.803,63 €. Gelesen war alles richtig, die drei Beträge je Wohnung
eingeschlossen. Vorbelegt war nichts, und er hat die drei Beträge abgetippt,
identisch mit der Lesung (Issue #685, Notizen 25 und 26). Zwei Gründe, beide
nachgebaut:

- **Kein Objekt beim Laden.** Die Vorbelegung fragt die Wohnungen nur, wenn
  der Beleg schon unter einem Objekt steht (`messdienstvorbelegung` in
  `lib/server/belegentwurf.ts`). Das Objekt kam erst mit dem Bestätigen, und
  die Vorbelegung wurde einmal geladen und nicht wieder.
- **Die Wohnung wurde an der Bezeichnung nicht erkannt.** Auf dem Blatt stand
  „5-DG rechts“, die Nutzernummer des Messdienstes vor der Lage. Diesen Teil
  hat Issue #740 inzwischen gelöst (`ohneNutzernummer` in
  `lib/beleg/wiedererkennung.ts`, auf `main`).

Oben auf dem Blatt standen im Adressfeld und in der Kopfzeile jeder Seite die
Nachnamen der beiden Mieter, und im Konto steht dasselbe Mietverhältnis mit
denselben beiden Menschen. Gelesen wurden die Namen nicht, weil ADR 0040 das
ausdrücklich ausschließt: „Mieternamen werden darin ausdruecklich nicht
abgefragt.“ Die Begründung dort: zugeordnet werde über die Einheit, der Name
koste nichts an Nutzen und alles an Schutzbedarf, Datensparsamkeit nach
ADR 0016. Der Fragebogen der eigenen Abrechnung hat dieselbe Festlegung in
seinem Kommentar übernommen (`lib/beleg/eigene-abrechnung-schema.json`, mit
Verweis auf Art. 5 Abs. 1 lit. c DSGVO), und ein Test hält sie fest
(`lib/beleg/__tests__/messdienst.test.ts`, „fragt keine Mieternamen ab“).

Der Lauf hat die Annahme hinter dieser Festlegung widerlegt: an der Einheit
allein wird die Wohnung nicht immer gefunden, und dann tippt der Vermieter ab,
was das System gelesen hat.

Lasse hat am 2026-10-06 entschieden: „Namen sollte auch gelesen werden.“ Auf
den Hinweis, dass das Schema ihn bewusst ausschließt: „Ich will, dass der Name
gelesen wird. Keine Datensparsamkeit wegen Sorge vor Datenlecks. Damit knebeln
wir uns nur selber.“ Und am 2026-10-07:

1. Der Mietername wird gelesen, auf der Messdienstabrechnung **und** auf der
   eigenen Betriebskostenabrechnung. Diese Entscheidung ersetzt die
   Festlegung aus ADR 0040.
2. Gespeichert wird der Name nur in der Lesung des Dokuments, nicht in den
   Kostendaten. Die Beträge stehen weiter bei der Wohnung; der Name dient nur
   dazu, die richtige Wohnung zu finden.
3. Ist nur eine Wohnung im Haus vermietet und das Blatt ein Einzelblatt, wird
   dieser Wohnung zugeordnet.
4. Die Zuordnung steht vorausgefüllt da, ohne sichtbaren Grund, sonst wird die
   Oberfläche unruhig. Der Server liefert den Grund weiter mit, für die
   Messung; die Oberfläche zeigt ihn nicht.

Dazu aus dem Lauf: die Vorbelegung wird neu gerechnet, sobald das Objekt
feststeht.

Der Widerspruch aus `AGENTS.md` ist erhoben worden — am Testlauf mit dem
Hinweis auf ADR 0040 und ADR 0016 —, und Lasse ist bei seiner Anweisung
geblieben. Sie wird vollständig ausgeführt.

ADR 0040 trifft neben dem Ausschluss der Namen weitere Festlegungen: die
Dokumentarten, ihre Kategorie, die drei Ausgänge der Vollständigkeitsprüfung,
das eigene Schema der Messdienstabrechnung und den Satz zum Sperrfach. Nur der
Ausschluss der Namen ändert sich. Weil eine Entscheidung gilt oder ersetzt ist
und es kein „teilweise ersetzt“ gibt (ADR 0097), führt diese die übrigen
unverändert mit, wie ADR 0317 es mit ADR 0086 tut.

## Entscheidung

**1. Die Dokumentarten, unverändert aus ADR 0040.** Das Schema kennt die
Dokumentarten aus `lib/beleg/feldverzeichnis.ts`, und das ist die einzige
Liste; `rechnung-schema.json` wird gegen sie geprüft. Maßgeblich ist nicht die
Art, sondern ihre Kategorie, wie sie zum Geld steht: `traegt_kosten`,
`ohne_geld`, `sperrfach`, `unklar`. Die Vollständigkeitsprüfung hat drei
Ausgänge — vollständig, unvollständig mit der Angabe, was fehlt, und trägt nie
Geld —, und jedes Pflichtfeld trägt einen Satz, wofür es gebraucht wird, der
unverändert an den Nutzer geht. Die Messdienstabrechnung hat ein eigenes
Ausgabeschema und eine eigene Gegenrechnung. Das Sperrfach heißt nicht „nicht
lesen“: Namen, Verteilerschlüssel und Bezugsgrößen dürfen gelesen werden, eine
Kostenzeile darf daraus nie entstehen. (Seit ADR 0085 sind es siebzehn Arten
statt sechzehn; das ändert hier nichts.)

**2. Der Name des Mieters wird gelesen**, auf der Messdienstabrechnung und auf
der eigenen Betriebskostenabrechnung, wörtlich und so, wie er auf dem Blatt
steht: im Adressfeld, in der Anrede, in der Kopfzeile, in der Zeile eines
Nutzers. Mehrere Personen werden einzeln gelesen. Steht kein Name da, bleibt
das Feld leer. Die Bezeichnung der Wohnung wird weiter gelesen wie bisher und
nimmt nie einen Namen auf.

**3. Gespeichert wird er nur in der Lesung** (`beleg_extraktion`). Er geht in
keine Kostenzeile, keine Zeile je Wohnung, keine gespeicherte eigene
Abrechnung, keinen Entwurf und kein Protokoll. Die Beträge stehen weiter bei
der Wohnung, wie bisher.

**4. Der Name findet die Wohnung.** Passt ein gelesener Name zu den
Mietverhältnissen genau einer Wohnung des Hauses, ist diese Wohnung
zugeordnet, auch wenn die Bezeichnung auf dem Blatt nicht passt. Verglichen
wird mit den Mietern der Mietverhältnisse, die im Zeitraum des Blattes laufen:
der Familienname ganz, als ganzes Wort, gleich in welcher Reihenfolge Vor- und
Familienname stehen, bei mehreren Personen jede für sich, Umlaute und ihre
Umschreibung gleich. **Nie über ein Teilwort**: „Mai“ ist nicht „Maier“,
„Meier“ nicht „Meier-Schulz“. Passt der Familienname bei Mietverhältnissen
mehrerer Wohnungen, entscheidet der Vorname, wenn er genau eine übrig lässt;
sonst ordnet der Name nicht zu.

**5. Die Bezeichnung geht vor, wo sie sicher ist.** Erkennt die eine Regel für
die Wohnung (ADR 0294) eine Wohnung sicher, und zeigt der Name auf dieselbe
oder auf keine, gilt sie. Zeigt der Name auf eine andere, ist keine von beiden
sicher, und die Zeile bleibt offen, mit einem Hinweis. Lieber nachfragen als
falsch zuordnen.

**6. Ein Einzelblatt bei nur einer vermieteten Wohnung.** Nennt eine
Messdienstabrechnung die Beträge eines einzigen Nutzers (ein Einzelblatt), und
ist im Haus im Zeitraum des Blattes nur eine Wohnung vermietet, gehören die
Zeilen zu dieser Wohnung, wenn weder Bezeichnung noch Name sie anderswo
sicher zuordnen.

**7. Vorausgefüllt, ohne sichtbaren Grund.** Wie eine Wohnung zugeordnet ist —
über die Bezeichnung, den Namen oder das Einzelblatt —, liefert der Server mit
jeder Zuordnung mit. Die Oberfläche zeigt es nicht. Vorbelegt heißt weiter
nicht geprüft (ADR 0261, Punkt 8).

**8. Neu gerechnet, sobald das Objekt feststeht.** Die Vorbelegung einer
Messdienstabrechnung nimmt die Wohnungen des Objekts am Beleg, sonst des
Objekts, das die Seite gewählt hat, sonst des Objekts, das die Anschrift
sicher erkennen lässt (ADR 0294, Issue #794). Ohne Objekt bleibt jede Zeile
offen, wie bisher.

**9. Kein Modell entscheidet** (Regel 3). Das Modell liest den Namen; ob er
passt, entscheidet ein Zeichenvergleich im Code.

**10. Die Rechtsfrage ist offen und wird nicht behauptet.** Ob das Lesen und
Ablegen des Namens mit dem Grundsatz der Datenminimierung
(Art. 5 Abs. 1 lit. c DSGVO) vereinbar ist, ist nicht geprüft. Diese
Entscheidung stützt sich auf die Anweisung des Vermieters, nicht auf eine
Rechtsauskunft.

## Begründung

**Der Name kostet nicht nichts an Nutzen.** ADR 0040 setzte voraus, dass die
Einheit immer genügt. Im Lauf vom 2026-10-06 genügte sie nicht, und der
Vermieter hat abgetippt, was gelesen war. Auf einem Einzelblatt steht der Name
an zwei Stellen und die Bezeichnung oft nur als Nutzernummer des Messdienstes.
Der Name ist dort das verlässlichste Zeichen, das auf dem Blatt steht.

**Der Schutzbedarf entsteht nicht erst durch das Feld.** Das ganze Blatt geht
heute schon an das Lesemodell, mit dem Namen darauf, und sein Text liegt in
der Lesung (`rohantwort`). Neu ist das gelesene Feld, nicht die Übertragung.
Der Mietvertrag liest Mieternamen längst, und das Konto kennt sie aus ihm.

**Nur in der Lesung, weil er nur dort gebraucht wird.** Der Name ist ein
Zeichen zum Finden, keine Angabe über die Kosten. In einer Kostenzeile oder
einer gespeicherten Abrechnung stünde er neben dem Mietverhältnis, das ihn
schon trägt, und müsste bei jeder Berichtigung mitgepflegt werden.

**Ganze Wörter und kein Lesefehler**, weil hier eine Zuordnung vorbelegt wird,
die ohne Rückfrage dasteht (Punkt 7). ADR 0226 lässt beim Empfänger eines
Mieterhöhungsschreibens einen Lesefehler zu, weil der Vermieter dort den
Treffer mit dem Satz dazu sieht. Ein Teilwort trifft fremde Menschen: „Meier“
steckt in „Meierhofer“.

**Die sichere Bezeichnung geht vor, und ein Widerspruch bleibt offen**, weil
ein Name auch zu einem Vormieter oder Angehörigen in einer anderen Wohnung
passen kann. Zwei Zeichen, die auf verschiedene Wohnungen zeigen, sind eine
Frage, keine Antwort (ADR 0294).

**Das Einzelblatt**, weil die Beträge darauf nur einer Wohnung gelten können,
und ist nur eine vermietet, ist es diese. Für die eigene Abrechnung gilt das
nicht: ADR 0279 hat dort festgehalten, dass eine Bezeichnung, die auf keine
Wohnung passt, einer Wohnung gelten kann, die im Bestand fehlt.

**Ohne sichtbaren Grund**, weil Lasse die Oberfläche ruhig halten will. Die
Zuordnung ist vorbelegt und wird mit dem Haken „Geprüft“ bestätigt; der Grund
wird für die Messung mitgeliefert, ob die Namenszuordnung trägt.

## Verworfene Alternativen

**Bei ADR 0040 bleiben.** Verworfen durch Lasse; siehe Kontext.

**Den Namen an der Kostenzeile oder an der gespeicherten Abrechnung
ablegen.** Verworfen, Punkt 3.

**Den Namen nur als Gegenprobe zur Bezeichnung lesen**, ohne dass er allein
zuordnet. Hätte den Fall aus dem Lauf nicht gelöst, wenn die Bezeichnung
nicht passt. Lasse: der Name ordnet zu, auch wenn die Bezeichnung nicht passt.

**Den Namen mit Lesefehlern vergleichen**, wie den Empfänger in ADR 0226.
Verworfen, siehe Begründung: dort sieht der Vermieter den Treffer mit seinem
Grund, hier nicht.

**Den Namen nur auf der Messdienstabrechnung lesen.** Verworfen durch Lasse:
auf beiden.

**Die Zuordnung über eine gemerkte Nutzernummer des Messdienstes**
(ADR 0301, offener Punkt). Bleibt offen; der Name steht auf dem Blatt und
braucht kein Gedächtnis.

## Folgen

- Die Fragebögen der Messdienstabrechnung und der eigenen Abrechnung bekommen
  je ein Feld für die Personen, an die das Blatt geht, die Messdienstabrechnung
  dazu ein Feld für den Namen je Zeile. Ihre Kommentare sagen nicht mehr, dass
  Namen nicht abgefragt werden. Der Test „fragt keine Mieternamen ab“ in
  `lib/beleg/__tests__/messdienst.test.ts` wird durch einen ersetzt, der
  festhält, dass die Bezeichnung der Wohnung keinen Namen aufnimmt und der Name
  ein eigenes Feld hat. Das ist die bewusste Änderung dieser Entscheidung,
  keine Testanpassung.
- Ein neues Feld in einem Fragebogen hat in #783 einmal das Urteil über die
  Art gekippt. Seit ADR 0321 entscheidet das Textmodell über die Art; das
  Risiko ist kleiner, aber nicht gemessen.
- ADR 0224 bleibt: in Testdateien steht nie der Name eines echten Mieters.
  Die Tests zu dieser Entscheidung nehmen erfundene Namen.
- ADR 0016 bleibt unberührt: es regelt den Weg von Testdaten zu echten Daten,
  nicht, welches Feld ein Fragebogen hat.
- ADR 0279 und ADR 0272 nennen den fehlenden Namen auf der eigenen Abrechnung
  als Grund; beide bekommen eine datierte Folge.
- ADR 0040 steht auf `ersetzt`.
- 2026-10-07, beim Bauen: Die Fragebögen fragen `nutzer` (Personen eines
  Einzelblattes) und `nutzer_name` je Zeile der Messdienstabrechnung,
  `mieter` auf der eigenen Abrechnung; abgelegt in der Lesung
  (`GeprueftesPaket.nutzer`, `Paketzeile.nutzer`,
  `GepruefteEigeneAbrechnung.mieter`). Der Vergleich steht rein in
  `lib/mietername.ts`. „Genau ein Mietverhältnis“ (Punkt 4) zählt Wohnungen:
  zwei Verträge desselben Mieters in derselben Wohnung finden diese eine.
  Ein Widerspruch zwischen Bezeichnung und Name steht als Hinweis an der
  Position, ohne den Namen.
- 2026-10-07, beim Bauen: Der Grund steht an der Messdienstabrechnung in
  `VorbelegteZeile.zugeordnet`, an der eigenen Abrechnung in
  `Abrechnungsvorschlag.einheit_grund`. Der Satz der Erkennung nennt bei
  `name` keinen Grund. Woher das Objekt der Vorbelegung kommt, sagt
  `Belegvorbelegung.objekt_aus`; steht es nicht am Beleg, steht es vorbelegt
  in `entwurf.objekt_id`. Die Seite nennt ihr Objekt über `objekt_id` an
  `belegEntwurfLesen`.
- 2026-10-07, beim Bauen: An der eigenen Abrechnung hilft der Name an der
  Karte (`einheit_erkennung`), im Satz der Zusammenfassung — dort wählt er
  bei zwei Mietverhältnissen im Zeitraum auch das Mietverhältnis — und bei
  der Wohnung je Blatt für die Umlage. Die Ablösung (strenge Lesart,
  ADR 0271), die Personenzahl aus der alten Abrechnung, der Vorschlag der
  Miteigentumsanteile und die Prüfung auf dieselbe Abrechnung nehmen weiter
  allein die Bezeichnung.
- 2026-10-07, Durchsicht: Vier Schärfungen. Nennen Blatt und Bestand einen
  Vornamen und passt keiner, passt der Name nicht; der Familienname allein
  genügt nur, wenn eine Seite keinen Vornamen nennt. Widerspricht die
  gelesene Lage der Wohnung des Namens eindeutig (`widersprechenEindeutig`,
  #740), bleibt die Zeile offen, mit Hinweis. Ohne Zeitraum zählen nur
  Mietverhältnisse, die nicht beendet sind. Ist ein Name gelesen und passt er
  zu keinem Mieter im Haus, gilt die Regel des Einzelblattes nicht (Punkt 6),
  und die Zeile bleibt offen, mit Hinweis: das Blatt kann an den Eigentümer
  gehen, der eine Wohnung selbst bewohnt.

## Offene Punkte

- Ob die Namenszuordnung trägt, zeigt erst die Messung am Grund je Zuordnung
  (Punkt 7).
- Ob der Name auch die zweite Abrechnung einer Wohnung beim Mieterwechsel dem
  richtigen Mietverhältnis zuordnet (ADR 0272), ist nicht entschieden.
- Die Rechtsfrage aus Punkt 10.
