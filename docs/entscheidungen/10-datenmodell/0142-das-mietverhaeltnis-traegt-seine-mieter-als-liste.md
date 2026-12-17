---
id: 0142
titel: Ein Mietverhältnis trägt seine Mieter als Liste, sie tragen ihre Kontaktdaten, und jede Anzeige nennt sie beim Namen
status: entschieden
datum: 2026-09-20
bereich: datenmodell
betrifft:
  - lib/vertrag.ts
  - lib/abrechnung/abrechnung.ts
  - lib/server/stammdaten.ts
  - lib/server/einnahmen.ts
  - lib/server/pruefung.ts
  - lib/server/abrechnung.ts
  - lib/server/uebernahme.ts
grundlage:
  - "§ 421 BGB"
verwandt: [0016, 0045, 0064, 0077, 0094, 0117, 0126]
ersetzt:
geprueft: nein
---

## Kontext

Vier Wünsche beschreiben denselben Gegenstand von vier Seiten, und alle vier
enden an derselben Stelle: der Mieter ist im Datenvertrag dünner, als die
Datenbank ihn führt.

**#95 — zwei Hauptmieter.** Ein Ehepaar mietet gemeinsam, beide stehen im
Vertrag. Die Tabelle `mietverhaeltnis_mieter` ist eine Zuordnungstabelle mit
einer Spalte `rolle mieter_rolle not null default 'hauptmieter'`, und das Enum
kennt seit Migration 0001 den Wert `mitmieter`. Der Datenvertrag lässt sie
nicht durch: `hauptmieter: Mieter` ist **ein** Objekt. Was dem Vermieter
bleibt, ist, beide Namen in ein Feld zu schreiben — dann steht „Anna und
Bernd" im Feld „Vorname", und jedes Dokument trägt das so weiter.

**#163 — die Kontaktdaten verfallen.** Der Prüfbildschirm zeigt seit ADR 0117
IBAN, E-Mail und Telefon des Mieters, gelesen und mit Rahmen auf dem Blatt.
Die Spalten stehen (`email` und `telefon` seit Migration 0001, `iban` seit
0028). Der Weg dorthin kennt sie nicht: der Typ `Mieter` führt zwei Felder,
die Übernahmeeingabe wiederholt dieselben zwei, und der einzige `insert` in
`mieter` schreibt `benutzer_id`, `vorname`, `nachname` und sonst nichts. Der
Vermieter tippt sie nach der Übernahme ein zweites Mal ab — genau das
Abtippen, das ADR 0094 abschaffen wollte.

**#97 — die Freigabekarte nennt den Mieter nicht.** Auf der Karte steht „Name
folgt mit Stufe B" und kein Name. Bei vier Wohnungen sind das vier Karten, die
sich nur an der Wohnung unterscheiden, und die Freigabe ist nach ADR 0002 ein
Pflichtschritt und kein Wegklicken.

**#102 — eine Kennung statt einer Wohnung.** Fehlt einem Mietverhältnis die
hinterlegte Vorauszahlung, weist der Rechenkern ab, statt zu raten. Das ist
richtig: unbekannt ist nicht null. Der Satz, den er dabei wirft, nennt die
interne Kennung — und er nimmt die ganze Ansicht weg, auch die Wohnungen, deren
Zahlen in Ordnung sind.

**Die gemeinsame Wurzel liegt tiefer als die vier Wünsche.** Beim Bauen der
Abrechnung wird als Bezeichnung des Mietverhältnisses die rohe Kennung
eingesetzt (`lib/server/abrechnung.ts`). Daraus folgt der Platzhalter auf der
Freigabekarte **und** die Kennung im Fehlersatz. Daneben steht die Funktion,
die den Hauptmieter liest, **dreimal fast wortgleich** im Baum — in
`stammdaten.ts`, `einnahmen.ts` und `pruefung.ts` —, und zwei der drei Kopien
verschlucken einen Datenbankfehler stillschweigend und liefern dann eine leere
Namensliste, ohne dass jemand etwas erfährt.

Entscheidung des Projektinhabers vom 2026-09-20: die vier als ein Paket.

## Entscheidung

**Erstens: das Mietverhältnis trägt eine Liste von Mietern, nicht einen.**
Der Datenvertrag bekommt neben `hauptmieter` ein Feld `mieter`, eine Liste mit
je einer Rolle aus `mieter_rolle`. Beim **Schreiben** hat die Liste Vorrang;
steht sie nicht da, gilt `hauptmieter` wie bisher. Beim **Lesen** wird beides
ausgegeben — `hauptmieter` bleibt gefüllt mit dem ersten Mieter der Rolle
`hauptmieter`. Additiv, wie `kaltmieten` neben `kaltmiete_cent` in ADR 0077.

**Zweitens: der Mieter trägt IBAN, E-Mail und Telefon.** Drei freiwillige
Felder am Typ `Mieter`, durchgereicht bis in den `insert`, getrimmt, leer als
`null`. **Die IBAN wird nicht geprüft** und nicht gedeutet; sie wird
aufbewahrt.

**Drittens: jede Zeile trägt Wohnung und Namen, nie eine Kennung.** Die
Bezeichnung eines Mietverhältnisses wird beim Bauen der Abrechnung auf
demselben Weg gebildet wie im Einnahmenabgleich. Der Rechenkern bekommt
**kein** neues Feld — er führt bereits eine freie Bezeichnung, und sie zu
füllen ist Sache dessen, der die Datenbank lesen darf. Gebildet wird sie von
**einer** Funktion und nicht von dreien.

Dasselbe gilt für die beiden Absagen des Kerns bei fehlender Vorauszahlung:
sie nennen die Bezeichnung und fallen nur ersatzweise auf die Kennung zurück.

**Viertens: ein unvollständiges Mietverhältnis nimmt nicht die ganze Ansicht
weg.** Kann für ein Mietverhältnis nicht gerechnet werden, nennt die Absage
die **Wohnung** und nicht die Kennung, und die übrigen Mietverhältnisse bleiben
sichtbar. Der Haken bleibt aus, solange eines fehlt — gerechnet wird nicht auf
halber Strecke.

**Kein Schemaschritt.** Alle vier Teile kommen ohne Migration aus: Enum,
Zuordnungstabelle und die drei Spalten stehen seit 0001 beziehungsweise 0028.

## Begründung

**Warum additiv und nicht ersetzend.** Die Oberfläche führt ihren eigenen
Spiegel des Datenvertrags (`app/anbindung/typen.ts`, ADR 0045). Würde
`hauptmieter` durch eine Liste ersetzt, bräche sie in dem Augenblick, in dem
der Kern zusammengeführt wird, und zwar still: ein umbenanntes Feld kommt als
`undefined` an und steht als „—" auf dem Bildschirm. Das Muster aus ADR 0077
hat genau dafür schon einmal getragen — beide Formen nebeneinander, die
reichere hat Vorrang, die ärmere verschwindet, wenn niemand sie mehr schickt.

**Warum die IBAN nicht geprüft wird.** Eine Prüfziffer, die anschlägt, ist eine
Behauptung über ein Blatt, das der Vermieter vor sich liegen hat. Sie hilft nur,
wenn sie recht hat, und sie hat nicht recht, wenn die Texterkennung eine Ziffer
verlesen hat — dann weist sie einen richtigen Vertrag ab. Der Prüfbildschirm
zeigt die IBAN heute ungeprüft mit Lesezustand; das bleibt so. Wer sie später
benutzt, prüft sie dort, wo er sie benutzt.

**Warum der Name auf die Freigabekarte darf, obwohl Stufe B offen ist.**
ADR 0016 sperrt, dass **echte** Namen ins System gelangen — nicht, auf welchem
Bildschirm ein bereits gespeicherter Name erscheint. In der Übungsdatenbank
stehen erfundene Namen, und der Einnahmenabgleich zeigt sie längst. Der
Platzhalter stammt aus der Zeit, in der `mieter` überhaupt keine Zugriffsregel
hatte und die Tabelle null Zeilen lieferte; seit Migration 0018 ist das vorbei.
Stufe B bleibt unberührt und offen.

**Warum eine Funktion und nicht drei.** Drei fast gleiche Fassungen sind nicht
nur Mehrarbeit, sie weichen bereits voneinander ab: eine gibt einen
Datenbankfehler weiter, zwei verschlucken ihn und liefern eine leere Karte, auf
der dann kein Name steht — ununterscheidbar von „es gibt keinen Mieter". Wer
die vierte Kopie anlegte, um den Namen auf die Freigabekarte zu bringen, hätte
den Fehler ein drittes Mal eingebaut.

**Warum Teilergebnisse und kein Alles-oder-nichts.** Der Vermieter soll etwas
richtigstellen, und dazu muss er sehen, was zu tun ist. Eine leere Seite mit
einem Satz sagt ihm, dass etwas fehlt, aber nicht wo. Die übrigen Zeilen zu
zeigen kostet nichts und macht keine Aussage über die fehlende — der Haken
bleibt ohnehin aus.

## Verworfene Alternativen

**`hauptmieter` sofort durch die Liste ersetzen.** Der saubere Schnitt, und er
bricht die Oberfläche zum Zeitpunkt des Zusammenführens. Die Oberfläche zieht
nach, wenn sie so weit ist; bis dahin kosten beide Formen nebeneinander eine
Abfrage und einen Kommentar. Das ist der billigere Preis.

**Den Namen aus dem Rechenkern holen.** `ErgebnisMietverhaeltnis` entsteht in
`lib/abrechnung/`, und dort gibt es keine Datenbank und soll keine geben
(Regel 2). Der Name wird deshalb draußen gebildet und als Bezeichnung
hineingereicht — genau so, wie der Einnahmenabgleich es seit jeher tut.

**Die Mieterliste in den Rechenkern geben.** Er müsste sie zu nichts benutzen.
Eine Angabe, die ein reiner Rechenweg nur durchreicht, gehört nicht hinein; sie
träte dort als Feld auf, das jede Gegenprobe mitschleppt, ohne je in eine
Rechnung einzugehen.

**Die IBAN beim Übernehmen prüfen und bei Verdacht abweisen.** Siehe Begründung:
eine verlesene Ziffer machte dann aus einem richtigen Vertrag einen
abgewiesenen. Ein Hinweis wäre denkbar, ist aber Sache des Bildschirms, auf dem
die IBAN steht, und nicht des Schreibwegs.

**Die Absage bei fehlender Vorauszahlung in eine Null umdeuten.** Das wäre die
stille Variante und macht die Nachzahlung um den gesamten vorausgezahlten
Betrag zu hoch. Der Kern weist zu Recht ab; geändert wird nur, **was** er dabei
sagt und **wie viel** daraufhin verschwindet.

## Folgen

Der Typ `Mieter` wächst um drei freiwillige Felder, `Mietverhaeltniseingabe`
und die Übernahmeeingabe um die Liste. Beide Formen stehen nebeneinander, bis
die Oberfläche die Liste führt; erst dann kann `hauptmieter` als **Eingabe**
entfallen. Als **Ausgabe** bleibt es länger.

Die drei Lesefassungen des Hauptmieters werden eine. Sie gibt einen
Datenbankfehler weiter, statt ihn zu verschlucken — damit können Aufrufer rot
werden, die heute stumm eine leere Liste bekommen. Das ist beabsichtigt.

`lib/server/abrechnung.ts` setzt nicht mehr die Kennung als Bezeichnung. Jede
Anzeige, die daran hängt, zeigt ab sofort Wohnung und Namen; die Oberfläche
kann ihren Platzhalter streichen.

Die Freigabekarte nennt bei mehreren Mietern **alle**. Rechtlich sind Mitmieter
Gesamtschuldner, die Abrechnung geht an alle, und ein Dokument, das nur einen
von zweien nennt, ist angreifbar. **Diese Einordnung ist nicht anwaltlich
geprüft** und trägt die Entscheidung nicht — sie steht hier als das, was sie
ist. Getragen wird die Entscheidung davon, dass im Vertrag zwei Namen stehen
und der Vermieter sie heute nicht eintragen kann.

Was dadurch **nicht** möglich wird: ein Schreiben an den Mieter. E-Mail und
Telefon werden geführt und nicht benutzt. Der Bereich Mieterkommunikation ist
nach ADR 0111 nicht eröffnet, und diese Entscheidung eröffnet ihn nicht.

2026-09-20: **Teil vier ist gestaffelt, nicht zurückgenommen.** Der Server
rechnet die Teilergebnisse und führt `luecken` — aber solange die Oberfläche
das Feld nicht kennt, gibt er bei einer Lücke gar keine Ansicht heraus,
sondern die Absage mit dem Satz des Rechenkerns. Grund: ein Bildschirm, der
eine Liste **ohne** die fehlende Wohnung zeigt, eine zu niedrige Summe
darunter und einen Haken daneben, ist schlechter als eine ehrliche Absage. Der
Haken ist zwar gesperrt, die Zahl daneben sieht trotzdem richtig aus. Was
sofort wirkt, ist der andere Teil: die Absage nennt die Wohnung und nicht mehr
die Kennung. Die Sperre fällt, sobald die Oberfläche `luecken` anzeigt.
Aufgefallen beim Durchsehen, nachdem PR #238 schon zusammengeführt war.

2026-09-20: **Ein gewöhnliches Speichern der Wohnung löscht die neuen Angaben
wieder.** `ersetzeMietverhaeltnisse` löscht die Mietverhältnisse und legt sie
neu an; die Stammdatenmaske schickt dabei nur Vor- und Nachnamen zurück. IBAN,
E-Mail, Telefon und alle Mitmieter sind danach weg. **Heute ist der Schaden
latent**, weil die Maske die Felder noch gar nicht führt — er wird real mit
dem ersten Bildschirm, der sie erhebt. Es ist derselbe Fehler, den die
Kaltmiete an dieser Stelle schon hat (siehe den Kommentar an `geltendeStufe`
und Issue #44), und er war beim Bauen nicht mitgedacht. Der Weg heraus ist
derselbe: die Maske führt die Liste, oder der Schreibweg bewahrt, was sie
nicht schickt. Zu klären **vor** der Oberflächenhälfte von #163 und #95.

## Offene Punkte

Ob ein Mitmieter eine eigene Zeile in `mieter` bekommt oder ob zwei
Mietverhältnisse denselben Menschen teilen können. Heute entsteht der Mieter je
Mietverhältnis neu, und das bleibt vorerst so — ein Mensch, der zweimal mietet,
steht zweimal in der Tabelle. Zu klären, sobald jemand eine Mieterliste über
Mietverhältnisse hinweg sehen will.

2026-09-29: **Entschieden in ADR 0223** (#466, #467): zwei Mietverhältnisse
können denselben Menschen teilen. Wer nach der Umformung gleich heißt und
dieselbe E-Mail, IBAN oder Telefonnummer trägt, wird wiederverwendet statt neu
angelegt; ohne Kontaktangabe entsteht er weiter je Mietverhältnis neu. Auch die
Oberfläche kann die Liste jetzt aus dem Vorschlag vorbelegen: er liefert alle
Mieter des Vertrags.

Was geschieht, wenn der letzte Mieter der Rolle `hauptmieter` entfernt wird.
Heute kann das nicht eintreten, weil die Liste beim Anlegen entsteht und nicht
geändert wird. Zu klären mit dem ersten Bildschirm, der Mieter nachträglich
ändert.

Die Rücksetzung beim Fehlschlag. Schlägt die Zuordnung fehl, nachdem der Mieter
angelegt ist, bleibt eine verwaiste Zeile stehen — das gilt heute schon und
wird durch die Liste häufiger. Eine Transaktion oder ein Aufräumen dafür ist
nicht Teil dieser Entscheidung.

Stufe B aus ADR 0016 bleibt offen, und diese Entscheidung rührt sie nicht an.
