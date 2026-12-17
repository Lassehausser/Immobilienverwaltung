---
id: 0339
titel: Eine mitvermietete Sache wird nur angelegt, wenn sie eigenes Geld kostet oder eine eigene Abrechnung bekommt; alles andere wird an der Wohnung vermerkt, und vorgeschlagen wird nur, was im gelesenen Text eine Marke unmittelbar vor dem Wort trägt
status: entschieden
datum: 2026-10-10
bereich: datenmodell
betrifft:
  - lib/beleg/pruefung.ts
  - lib/beleg/mietvertrag-schema.json
  - lib/server/vertragsvorschlag.ts
  - lib/server/stammdaten.ts
  - lib/server/einnahmen.ts
  - lib/katalog.ts
grundlage: []
verwandt: [0083, 0181, 0219, 0281, 0329]
ersetzt:
geprueft: entfaellt
---

## Kontext

Seit ADR 0181 ist eine mitvermietete Sache eine Zeile am Mietverhältnis
(`mietsache`), mit Art aus dem Katalog und einem Betrag je Mietstufe. Am
2026-10-07 kam dazu (Folge dort, #787): ein Abstellplatz, den der Vertrag als
mitvermietet nennt, aber ohne eigene Mietzeile, wird eigens gelesen
(`mitvermietet_ohne_preis`) und als Sache ohne Betrag vorgeschlagen; Keller und
Küche ohne Preis nicht.

In den Läufen vom 2026-10-08 (Lasse, Issue #909; Nico, Issue #927) hat das
nicht getragen:

- Fast jedes Mietverhältnis bekam eine Garage und einen Stellplatz, die nicht
  vermietet sind. Bei Nico in allen sechzehn Verträgen einer Vorlage ein
  Stellplatz, auf dem Papier in keinem.
- Eine Sache ohne Betrag stand im Prüfbildschirm und im Schritt Mieter mit
  leerem Feld „Betrag je Monat“. Das sah aus wie „mitvermietet, Preis fehlt“.
  Gemeint war „in der Miete enthalten“, und oft gar nichts.
- Eine Sache ohne Betrag geht mit 0 in die Sollmiete (`einnahmen.ts`). „0 €“
  und „ohne eigenen Preis“ sind in den Daten nicht zu unterscheiden.

**Gemessen am 2026-10-10** an den gesicherten Lesungen beider Läufe (45
Lesungen von Mietverträgen, 32 Verträge; Bericht lokal beim Tester, ohne
Personenbezug in den Offenen Punkten von ADR 0219):

- **Die Texterkennung liefert Kreuze und leere Kästchen verlässlich.** Auf zehn
  Seiten, Kästchen für Kästchen gegen das Seitenbild: 181 von 184 richtig, eines
  falsch (ein Handkreuz fehlt), zwei leere fehlen im Text. Die Form wechselt je
  Vordruck (☑/☐, ein „x“ in einer Tabellenzelle, eine Zahl, ein „/“).
  Gemeinsam ist allen: **die Marke steht im Text unmittelbar vor der Sache**,
  in einer Tabelle in der Zelle davor.
- **Die falschen Sachen erfindet das Modell.** Von 55 Einträgen
  „mitvermietet ohne Preis“ waren 42 falsch. Bei 19 steht die Fundstelle so
  gar nicht im Text (etwa „☑ Carport“, „☑ Duplexparker“, wo nichts davon auf
  dem Blatt steht). Bei 23 steht sie da, aber das Kreuz gehört einer anderen
  Sache („| Stellplatz Nr. | x | Garage |“: das x ist die Marke der Garage),
  einer anderen Art („☑ Garagenschlüssel“, „☑ Eigentumswohnung“,
  „☑ Garten/Hofplatz“ unter den gemeinschaftlichen Einrichtungen) oder einer
  Mitbenutzung.
- **Eine Probe ohne Modell** — eine Sache gilt nur, wenn im Text der Erkennung
  unmittelbar vor ihrem Wort eine Marke steht — trifft 31 von 32 Verträgen.
  Der eine Fehler ist eine Streichung, und Streichungen kommen im Text der
  Erkennung nie an (Issue #982).

**Entschieden von Lasse am 2026-10-09** (Issue #909): „garage und stellplatz
sollten eigentlich nur angelegt werden wenn sie selber geld kosten bzw eine
eigene betriebskostenabrechnung bekommen … ansonsten sollte es nur im system
vermerkt sein dass diese dinge dazu gehören und dann bitte auch küche etc so
vermerken“, für den Wissensaufbau zum Objekt. Eine Zahl gilt wie ein
Kreuz („wenn z.b. mehrere garagen vermietet wurden“). Am 2026-10-10: vermerkt
wird an der **Wohnung**, nicht am Mietverhältnis; der Bestand wird nicht
umgewandelt; und ein Vorschlag nur aus der Marke vor dem Wort.

## Entscheidung

**Angelegt wird nur, was eigenes Geld kostet oder eine eigene Abrechnung
bekommt. Alles andere, was der Vertrag als zugehörig nennt, wird an der Wohnung
vermerkt. Vorgeschlagen wird beides nur, wenn im gelesenen Text eine Marke
unmittelbar vor dem Wort steht.**

1. **Angelegt.** Eine mitvermietete Sache im Sinn von ADR 0181 (`mietsache` am
   Mietverhältnis, Betrag je Mietstufe) entsteht nur, wenn der Vertrag für sie
   einen eigenen Betrag über 0 nennt oder sie eine eigene
   Betriebskostenabrechnung bekommt. Für sie gilt ADR 0181 unverändert.

2. **Vermerkt.** Was der Vertrag sonst als zugehörig nennt — ein Stellplatz in
   der Miete, ein Keller, eine Einbauküche, ein Garten, ein Einstellplatz —
   wird ein **Vermerk an der Wohnung**: die Art aus demselben Katalog
   (`mietsache_art`), eine Anzahl oder Nummer, wenn das Blatt sie nennt, die
   Bezeichnung im Wortlaut und das Dokument, aus dem er stammt. Ein Vermerk hat
   **keinen Betrag** und kein Betragsfeld. Er geht in keine Sollmiete, in keine
   Kennzahl und in keine Abrechnung. Er bleibt beim Wechsel des Mieters an der
   Wohnung stehen.

3. **Kein Betrag 0.** Eine Sache ohne eigenen Betrag oder mit 0 € ist ein
   Vermerk, nie eine angelegte Sache mit 0 €.

4. **Vorgeschlagen nur mit Marke vor dem Wort.** Eine Sache — angelegt oder
   vermerkt — wird nur vorgeschlagen, wenn im **Text der Erkennung**
   unmittelbar vor ihrem Wort eine Marke steht: ein Kreuz (☑, ☒, x), ein
   Strich, ein Haken oder eine Zahl. In einer Tabelle ist es die Zelle davor.
   Geprüft wird nach festen Regeln und ohne Modell am Text der Erkennung, nicht
   an der Fundstelle, die das Modell angibt. Steht das Wort nicht im Text oder
   steht keine Marke davor, wird nichts vorgeschlagen. Die Zahl ist die Anzahl.

5. **Was nicht zählt.** Die Zeilen der Schlüsselübergabe („Garagenschlüssel“),
   die gemeinschaftlichen Einrichtungen und alles, was nur mitbenutzt wird, die
   Mietzeilen mit den Beträgen und die Hausordnung. Eine Sache mit eigenem
   Betrag aus den Mietzeilen bleibt eine Sache mit Betrag (Punkt 1, ADR 0281).

6. **„Einstellplatz“ ist kein Stellplatz.** Das Wort wird nie als
   Abstellplatz für ein Fahrzeug gelesen. Es wird mit seinem Wortlaut vermerkt
   (Art `sonstiges`). Ein Vermerk trägt kein Geld, also muss das Programm nicht
   raten, was gemeint ist (in einem Haus des Bestands ist es das Kellerabteil).

## Begründung

**Die Unterscheidung folgt dem Geld, weil das Programm nur am Geld etwas
tut.** ADR 0181 hat den Umfang auf zwei Fälle beschränkt: die Kontrolle, ob die
Miete eingeht, und die Umlage. Eine Sache ohne eigenen Preis spielt in keinem
von beiden eine Rolle. Als angelegte Sache mit leerem Betragsfeld verlangt sie
trotzdem eine Eingabe, die es nicht gibt, und behauptet in den Daten eine
Mietzeile von 0 €.

**Vermerkt wird trotzdem, weil Lasse das Wissen will.** Was zur Wohnung
gehört, wird für spätere Bereiche gebraucht. Weggeworfen ist es verloren, und
der Vertrag wird nicht neu gelesen.

**An der Wohnung, weil Keller, Garten und Küche zur Wohnung gehören.** Sie
bleiben beim Mieterwechsel. Lasse dazu: kommt ein neuer Mieter, wird sein
Vertrag hochgeladen und dabei wieder gelesen.

**Die Marke vor dem Wort, weil sie gemessen trägt und das Modell gemessen
nicht.** Die Erkennung gibt das Blatt wörtlich wieder, und genau daran hängt
auch die Verankerung (ADR 0083). Das Modell setzt aus diesem Text Zeilen
zusammen, die es nicht gibt. Die Fundstelle des Modells zu prüfen, hätte nur
19 der 42 Fehler gefangen: bei den übrigen steht sie wörtlich da, nur gehört
das Kreuz darin einer anderen Sache.

## Verworfene Alternativen

**Eine Zeile `mietsache` mit einem Kennzeichen „ohne Betrag, gehört zur
Wohnung“.** Kleiner im Umbau, aber sie hängt am Mietverhältnis und geht mit ihm.
Und jede Stelle, die heute Sachen liest (Sollmiete, Mietanpassung, Maske),
müsste das Kennzeichen kennen, sonst geht sie weiter mit 0 ein.

**Ein Kästchen „in der Miete enthalten“ an der Sache.** So stand es in Lasses
erster Antwort (J, 2026-10-09). Am selben Tag ersetzt durch die Regel oben: ein
Kästchen ist eine Eingabe je Sache, ein Vermerk keine.

**Das Modell besser anweisen.** Zwei Sätze dazu im Fragebogen haben am
2026-10-07 nichts geändert (#787). Die Messung zeigt, warum: das Modell
erfindet, und keine Anweisung kann es daran hindern.

**Die Lage des Kästchens auf der Seite benutzen.** Die Erkennung liefert Lagen
nur je Block, nicht je Wort. Gemessen am 2026-10-10.

**Keller und Küche gar nicht aufnehmen**, wie die Folge in ADR 0181 vom
2026-10-07. Von Lasse am 2026-10-09 umgekehrt: vermerken, nicht anlegen.

## Folgen

- Eine neue Tabelle für die Vermerke an der Einheit, mit Policy und
  Isolationstest im selben Commit (Regel 6). Der Katalog `mietsache_art` dient
  beiden.
- `ohnePreisAus` und die Übernahme der Sachen prüfen die Marke im Text der
  Seiten. Der Fragebogen behält seine Liste, sie ist danach eine Vorauswahl,
  die der Text bestätigen muss. Keller, Küche und Garten werden vermerkt
  vorgeschlagen; das ersetzt den letzten Satz der Folge vom 2026-10-07 in
  ADR 0181.
- Die Sollmiete liest nur angelegte Sachen. Ein Vermerk kommt dort nicht an.
- Der Prüfbildschirm und der Schritt Mieter zeigen zwei Arten: angelegt (mit
  Betrag) und vermerkt („gehört zur Wohnung“, ohne Feld). Das ist Nicos
  Hälfte. Neue Sätze sind Platzhalter, ihr Wortlaut kommt aus der
  Meldungsdurchsicht.
- Der heutige Bestand wird nicht umgewandelt (Lasse, 2026-10-10: er wird vor
  dem nächsten Durchlauf geleert). Alte Zeilen ohne Betrag bleiben, wie sie
  sind.
- Eine Streichung erkennt diese Regel nicht. Eine gestrichene Garage mit einem
  Kreuz davor wird vorgeschlagen (Issue #982).
- 2026-10-18: Ein sichtbar leeres Kästchen vor oder hinter dem Wort schlägt
  auch einen Betrag daneben: die Sache wird nicht vorgeschlagen, ein Hinweis
  sagt es (ADR 0401, Issue #1145). Punkt 5 gilt damit nur noch, wo das Blatt
  für die Sache kein Kästchen hat.
- 2026-10-28: Auch beim Speichern im Schritt Mieter verbraucht eine neue Sache
  mit Betrag einen Vermerk derselben Art an der Wohnung, nach derselben Regel
  wie die Übernahme (`vermerkeOhneSachen`, jetzt in `lib/vermerkverbrauch.ts`;
  `planeVermerkverbrauch` in `lib/server/stammdaten.ts`). Eine Sache, die beim
  Speichern nur wieder mitkommt, verbraucht keinen; trägt der Vermerk eine
  Anzahl über 1, sinkt sie um eins. So wird aus „Garage Nr. 4, ohne Betrag“
  mit „+ Betrag“ eine Garage und kein zweiter Eintrag. Lasse am 2026-10-28
  (#1370, #1241).

## Offene Punkte

- 2026-10-10: Wie ein Vermerk aus einem neueren Vertrag derselben Wohnung einen
  älteren ablöst. Bis dahin kommt hinzu, was neu ist. Dieselbe Art mit
  derselben Nummer wird nicht doppelt geführt, und nichts wird von selbst
  gelöscht.
- 2026-10-10: Streichungen erkennen, Issue #982.
- 2026-10-18: Zu den Streichungen ist gemessen (#982, Folge vom 2026-10-18 in
  ADR 0219): eine Modellfrage nach Streichungen wird nicht gebaut;
  Streichungen bleiben am Blatt zu prüfen.
