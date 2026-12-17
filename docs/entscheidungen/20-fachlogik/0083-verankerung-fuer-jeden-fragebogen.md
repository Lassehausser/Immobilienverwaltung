---
id: 0083
titel: Die Verankerung läuft im Belegweg für jeden Fragebogen und wird je Extraktion abgelegt
status: entschieden
datum: 2026-09-11
bereich: fachlogik
betrifft:
  - lib/beleg/verankerung.ts
  - lib/beleg/verarbeitung.ts
  - lib/beleg/pruefung.ts
  - lib/beleg/weiche.ts
  - lib/server/belege.ts
  - lib/vertrag.ts
  - supabase/migrations/0032_verankerung_je_extraktion.sql
grundlage: []
verwandt: [0037, 0040, 0042, 0051, 0056, 0073, 0074, 0078, 0079]
ersetzt:
geprueft: entfaellt
---

## Kontext

ADR 0042 hat am 2026-09-02 entschieden, dass das Modell mit Körnung `word`
liest und `lib/beleg/verankerung.ts` daraus die Sicherheit je Feld bildet: das
Schema fragt zu jedem Wert den wörtlichen Ausschnitt ab, die Verankerung sucht
ihn im Seitentext und nimmt die kleinste Wortsicherheit darin.

**Gerechnet wurde das bisher nur in den Messskripten.** `verankereBeleg` hatte
genau vier Aufrufer, alle unter `scripts/`. Weder `lib/beleg/verarbeitung.ts`
noch `lib/server/belege.ts` haben die Datei je importiert. Im Produkt gab es
damit für **keine** Dokumentart eine Sicherheit je Feld — obwohl jede
Extraktionszeile seit Migration 0013 die vollständige Rohantwort samt jedem
Wort und jedem Wert mitbringt. Die Auskunft lag da und wurde nie gebildet.

Drei Dinge sind in der Zwischenzeit dazugekommen und haben die Lücke
vergrößert:

**Es gibt drei Fragebögen statt einem.** ADR 0073 hat den zweiten Durchgang
eingeführt; seither liest ein Messdienstpaket mit `messdienst-schema.json` und
ein Mietvertrag mit `mietvertrag-schema.json`. Beide Schemata fragen ihre
Fundstellen ab — sechs beim Paket, dreißig beim Vertrag. Geholt hat sie
niemand: `verankereBeleg` kannte nur die Rechnungsform.

**Die Rechnungsliste selbst ist veraltet.** `KOPFFELDER` suchte `ust_satz`, das
seit ADR 0056 nicht mehr im Schema steht — die Verankerung meldete dafür bei
jedem modellgelesenen Beleg „nicht gesucht". Und `zahlbetrag` fehlte, obwohl
seine Fundstelle im Schema steht. Das ist genau der Fall, vor dem ADR 0037
warnt: die Anwendung liest anders, als die Messstrecke misst.

**Die beiden anderen Formen kamen nie an.** `lib/server/belege.ts` schrieb nur
`verarbeitet.geprueft` in die Spalte `vorschlag`. Ein Messdienstpaket und ein
Mietvertrag blieben im Server liegen: `vorschlag`, `befunde` und `konfidenz`
standen bei ihnen auf null. Die Belegliste leitet ihren Status aus derselben
Spalte ab und zeigte ein **richtig gelesenes** Paket deshalb als „Zuordnung
prüfen" an, ohne Betrag und ohne Konfidenz — Issue #37. Auf dem Dokument, das
die Heizkosten trägt, sah damit die Verbesserung wie ein Fehlschlag aus.

Der Anlass für diese Entscheidung ist eine Festlegung des Projektinhabers vom
2026-09-11: die Wortkonfidenz wird der Normalfall für jedes Dokument, das
hereinkommt.

## Entscheidung

**Die Verankerung läuft für jeden Fragebogen des zweiten Durchgangs**, also für
`rechnung`, `messdienstabrechnung` und `mietvertrag`. `einordnung` fällt heraus:
sie ist der erste Durchgang und liefert keinen gedeuteten Wert, den ein
Vermieter nachsehen würde. Der Typ dafür heißt `Lesebogen` und steht in
`weiche.ts` neben `Schemaname`; `schemaFuer` und `Weichenstellung.schema` geben
ihn seither aus statt `Schemaname`. Das ist keine Einschränkung, sondern die
Aufschreibung dessen, was die Weiche ohnehin tat.

**Je Fragebogen eine Feldtabelle**, `FELDTABELLEN` in `verankerung.ts`. Jeder
Eintrag nennt drei Dinge: den Schlüssel, das Feld mit dem Ausschnitt und das
Wertfeld als Rückfall. Listen tragen zusätzlich ihr Präfix.

**Die Schlüssel sind die Befundschlüssel aus `pruefung.ts`** — `lieferant`,
`position.2.betrag`, `einheitsbetrag.3`. Gegenrechnung und Verankerung lassen
sich damit nebeneinanderlegen, ohne dass eine dritte Benennung entsteht.

**Die Tabelle wird nicht aus den Schemadateien abgeleitet**, obwohl sie
dieselbe Auskunft trägt. Drei Stellen passen nicht aufeinander und müssten in
jedem Fall von Hand benannt werden: `anschrift_fundstelle` gilt für **vier**
Wertfelder, weil die Anschrift auf dem Blatt in einer Zeile steht;
`wohnflaeche_fundstelle` gehört zu `wohnflaeche_m2`; und die Listenschlüssel
stehen im Singular, weil die Befunde es so halten. Stattdessen hält ein Test
die Tabelle gegen die Schemata: keine Fundstelle darf ungenutzt bleiben, kein
Wertfeld darf erfunden sein.

**Verankert wird, was das Modell gelesen hat, nicht das verschmolzene
Ergebnis.** Beim ZUGFeRD gewinnt im Kopf das XML (ADR 0050); ein Wert aus dem
XML stand nie auf einer Seite, die Wörter trägt. Ihm eine Wortsicherheit
zuzuordnen hieße, über die falsche Quelle zu reden.

**Die Rechnungstabelle wird berichtigt:** `ust_satz` fällt weg, `zahlbetrag`
kommt dazu. `verankereBeleg` und `KOPFFELDER` bleiben und leiten sich aus der
Tabelle ab, damit die Messskripte unverändert weiterlaufen und mit derselben
Liste messen, mit der das Produkt liest.

**Eine Antwort ohne Seiten heißt „gesucht und nicht gefunden"** und nicht mehr
„nicht gesucht". Eine Fundstelle steht da, sie war nur nicht zu prüfen. Der
Unterschied ist der aus ADR 0042: ein ungelesenes Feld zählt nicht gegen die
Quote, ein ungeprüftes schon.

**Eine eigene Spalte `verankerung jsonb`** an `beleg_extraktion`, Migration
0032, und ein Feld gleichen Namens an `BelegGelesen` und `Beleg` im Vertrag.
Sie steht **neben** `konfidenz` und fließt nicht in sie ein — die eine sagt, ob
die Zahlen zusammenpassen, die andere, wie klar die Zeichen zu lesen waren.
Null, wo kein Fragebogen gelaufen ist.

**Die Spalte `vorschlag` trägt alle drei geprüften Formen**, und welche
dasteht, sagt ihr neues Feld `form`. `GepruefterBeleg`, `GeprueftesPaket` und
`GepruefterMietvertrag` setzen es als Literaltyp. `lib/server/belege.ts` nimmt
das Ergebnis über `geprueftesAus()` statt nur `verarbeitet.geprueft`. Damit
kommt auch `beleg.ocr_konfidenz` aus jeder der drei Prüfungen. `bruttobetrag_cent`
und `nettobetrag_cent` bleiben der Rechnung vorbehalten: ein Paket nennt keinen
Rechnungsbetrag, ein Vertrag erst recht nicht, und eine Zahl dort wäre erfunden.

**Ab welchem Wert die Oberfläche ein Feld vorausfüllt und ab welchem sie es
markiert, wird hier nicht entschieden.** Das bleibt offen wie in ADR 0037 und
ADR 0042. Diese Entscheidung stellt die Auskunft bereit und nicht ihre
Auswertung.

## Begründung

**Warum überhaupt für alle und nicht weiter nur für Rechnungen.** Der Schaden,
den eine verlesene Ziffer anrichtet, ist beim Mietvertrag am größten und nicht
bei der Rechnung: die Wohnfläche ist der Standardschlüssel fast jeder
Kostenart, und eine falsche Fläche verteilt jede Umlage im ganzen Haus falsch,
in jedem Jahr, ohne aufzufallen. Beim Messdienstpaket hängen 52 Prozent der
umlagefähigen Jahreskosten an den gelesenen Beträgen. Die Rechnung ist von den
dreien die, bei der ein Fehler am ehesten auffällt — sie hat eine Summenprobe.

**Warum die Befundschlüssel und keine eigene Benennung.** Die Oberfläche legt
beide Listen an dasselbe Feld an: „hier stimmt die Summe nicht" und „hier war
die Schrift undeutlich" gehören nebeneinander. Zwei Benennungen hießen, im
Browser eine Übersetzungstabelle zu führen, und die läuft auseinander.

**Warum eine eigene Spalte und kein Feld im Vorschlag.** ADR 0037 und 0042
halten die beiden Zahlen getrennt, und der Grund gilt unverändert: die
Gegenrechnung ist nachrechenbar, die Wortsicherheit ist eine Messung am Bild.
Ein nachträglich in den Vorschlag eingeschobener Wert veränderte eine Zahl, die
niemand nachrechnen kann. Getrennte Spalten halten die Trennung auch dann, wenn
sich später niemand mehr an sie erinnert.

**Warum eine gemeinsame Spalte für die drei Formen.** `befunde` und `konfidenz`
sind heute schon gemeinsam, ohne nach der Form zu fragen. `beleg.dokumentart`
ist bereits die abfragbare Stelle, an der steht, was vorliegt. Eine Spalte je
Form wäre der dritte Ort für dieselbe Auskunft, brächte ein `status()` mit drei
Prüfungen, und jeder vierte Fragebogen zöge eine weitere Migration nach sich.

**Warum das Kennzeichen im JSON und nicht als eigene Spalte.** Als Spalte
müsste dieselbe Auskunft zweimal gepflegt werden, einmal in der Zeile und
einmal im Wert. Im JSON reist sie mit dem Wert und kann nicht von ihm
abweichen.

**Warum `Lesebogen` statt `Schemaname`.** Die Weiche gibt den **zweiten**
Fragebogen aus, und `einordnung` ist der erste. Sie als zweiten auszugeben
hieße, dieselbe Frage zweimal zu stellen. `schemaFuer` hat das nie getan; bis
heute stand es nur nicht im Typ, und die Verankerung hätte für sie eine
Feldtabelle führen müssen, die es nicht gibt.

## Verworfene Alternativen

**Eine Spalte je Form** (`vorschlag_rechnung`, `vorschlag_paket`,
`vorschlag_vertrag`). Drei Orte für dieselbe Sache, drei Prüfungen in
`status()`, und die Frage „was liegt hier vor" wäre an vier Stellen
beantwortet statt an zweien. Issue #37 schlägt aus denselben Gründen die
gemeinsame Spalte vor.

**Das Kennzeichen als eigene Spalte** `vorschlag_art`. Zwei Orte, die
auseinanderlaufen können, für eine Auskunft, die im Wert selbst steht.

**Die Feldliste aus `feldverzeichnis.ts` ableiten.** `VERZEICHNIS` führt je
Dokumentart, welche Felder erwartet werden — die Namen sind dort aber
zusammengefasst und schemafremd: beim Messdienst steht `abrechnungszeitraum`
statt `_von` und `_bis`, `einheiten` statt `einheitsbetraege`. Daraus lässt
sich keine Fundstellenliste bilden, und der Versuch hätte eine zweite,
stillschweigende Benennung erzeugt.

**Die Tabelle zur Laufzeit aus den Schema-JSONs erzeugen.** Klingt nach einer
Stelle statt zweien, ist aber keine: die drei Abweichungen oben müssten
trotzdem von Hand benannt werden, und die Regel „alles, was auf `_fundstelle`
endet" hätte den Schlüssel `wohnflaeche` erzeugt, den kein Befund trägt. Der
Test gegen die Schemata leistet dasselbe, ohne dass eine Sonderregel unsichtbar
im Ableitungscode steckt.

**Erst in der Route oder im Browser verankern.** Die Rohantwort liegt in der
Datenbank, es ginge. Aber die Verankerung ist Arithmetik am Gelesenen und
gehört damit nach `lib/beleg/`; im Browser stünde sie jenseits der Grenze aus
ADR 0045, und in der Route wäre sie eine eigene Entscheidung in einer
Durchreiche, die keine treffen darf. Dazu käme, dass jede Ansicht sie neu
rechnete, statt sie einmal festzuhalten.

**Nur die Rechnungen anbinden und die anderen später.** Genau das war der
Zustand, der zu Issue #37 geführt hat. Die beiden Fragebögen ohne Verankerung
wären die beiden geblieben, bei denen ein Lesefehler am teuersten ist.

## Folgen

2026-09-11: Migration 0032 legt die Spalte an und berichtigt den Kommentar an
`vorschlag`. Keine neue Tabelle, also keine neue Policy und kein neuer
Isolationstest — die Regel `beleg_extraktion_eigene` aus Migration 0013 gilt
unverändert. Regel 6 ist erfüllt, ohne dass etwas dazukommt.

2026-09-11: Die Extraktionszeile wird größer. Sie trug ohnehin schon die
vollständige Rohantwort; die Verankerung ist gegenüber der ein Bruchteil.

2026-09-11: **Die Messskripte messen ab jetzt anders.** `zahlbetrag` kommt in
die Quote hinein, `ust_satz` fällt heraus. Die Verankerungsquoten aus Läufen
vor diesem Tag sind mit späteren nicht unmittelbar zu vergleichen. Der Wert
sollte steigen: `ust_satz` war für jeden modellgelesenen Beleg „nicht gesucht"
und zählte nie mit, `zahlbetrag` trägt eine echte Fundstelle. Vorhergesagt und
nicht gemessen.

2026-09-11: Issue #37 ist damit in seinem ersten Teil abgetragen. Ein
Messdienstpaket und ein Mietvertrag stehen nach dem Lesen als `gelesen` und
nicht mehr als `zuordnung_pruefen`, und ihre Befunde aus der Gegenrechnung
kommen an. Offen bleibt dort, was die Oberfläche daraus macht.

2026-09-11: `app/anbindung/typen.ts` und `mock.ts` führen ihren eigenen,
handgepflegten `BelegGelesen`. Sie sind in dieser Änderung **nicht** angefasst:
`http.ts` reicht das neue Feld durch, und der dortige Typ ist offen genug, dass
nichts bricht. Wer den Prüfbildschirm baut, nimmt es dort auf.

2026-09-11: `weiche.ts` gibt `Lesebogen` statt `Schemaname` aus. Ein Test in
`weiche.test.ts` musste seinen Mengentyp mitziehen; sonst hat es keine Stelle
berührt.

## Offene Punkte

2026-09-11: **Die Schwelle ist weiterhin nicht entschieden.** Ab welchem Wert
die Oberfläche vorausfüllt und ab welchem sie markiert, steht in ADR 0037 und
ADR 0042 als offen und bleibt es. Die 0,9 in den Werkzeugen ist gesetzt und
nicht gemessen. Sie wird zu bestimmen sein, bevor der Prüfbildschirm gebaut
wird — und zwar an Sollwerten, die es noch nicht gibt.

2026-09-11: **Die Einordnung wird nicht verankert.** `einordnung-schema.json`
fragt `begruendung_fundstelle` ab, und die Rohantwort des ersten Durchgangs
wird in `verarbeitung.ts` verworfen. Der Wert wäre die Sicherheit, mit der das
Blatt *eingeordnet* wurde — eine andere Auskunft als die über einen gelesenen
Wert, und sie hätte einen eigenen Platz verdient. Zu entscheiden, wenn der
Widerspruch zur Uploadstufe (ADR 0074) in der Oberfläche ankommt.

2026-09-11: **Die Anschrift ist eine Näherung.** Eine Fundstelle für vier
Felder heißt: eine verlesene Hausnummer zieht Straße, Postleitzahl und Ort mit
herunter. Der Rückfall auf den eigenen Wert trennt sie, wo er greift, und beim
Datum greift er nie. Sauber wäre eine Fundstelle je Feld; das ist eine
Schemaänderung und damit eine Messung wert, bevor sie gemacht wird.

2026-09-11: **Zwei Listen bleiben ohne Fundstelle.** `verteilerschluessel[]`
und `zaehler[]` im Messdienstschema fragen keine ab. Beim Zähler wiegt das
schwer: ein verlesener Zählerstand ist der Fehler, den die Gegenrechnung nicht
sieht, weil sie ihn nicht nachrechnen kann. Auch das ist eine Schemaänderung.

2026-09-11: **Beim ZUGFeRD verankert die Rechnung das Bild und nicht das XML.**
Das ist richtig so, sieht in der Ansicht aber danach aus, als sei die
Rechnungsnummer nicht gefunden worden — obwohl sie exakt bekannt ist. Die
Oberfläche wird `herkunft` lesen müssen, um das auseinanderzuhalten.

2026-09-11: **`beleg.lieferant` bleibt bei Paket und Vertrag null.** Die Spalte
wird aus `verarbeitet.gelesen` gefüllt, und das ist nur bei der Rechnung
gesetzt. Beide Formen nennen einen Lieferanten beziehungsweise Vermieter; er
kommt in der Liste trotzdem nicht an. Nicht in dieser Änderung angefasst, weil
es eine Aussage darüber ist, was in der Belegliste stehen soll.

2026-09-11: **`scripts/lade-beleg-hoch.mjs` ist seit ADR 0079 überholt.** Es
ruft nur `POST /api/belege` und liest `herkunft` und `vorschlag` aus einer
Antwort, die beides nicht mehr trägt. Wer von Hand prüft, braucht den zweiten
Aufruf auf `/auslesen` selbst.

2026-09-29: **Die Anschrift ist eine Näherung** — zum Teil entschärft durch
ADR 0219. Postleitzahl und Hausnummer müssen im gemeinsamen Ausschnitt
stehen, als ganze Zahl, sonst gelten sie als nicht gefunden; eine erfundene
Postleitzahl zog vorher die Sicherheit der ganzen Zeile mit, ohne selbst
dazustehen. Im Briefkopf von Mietanpassung und eigener Abrechnung darf die
Stütze auch in der Zeile unter dem Ausschnitt stehen. Straße und Ort bleiben
bei der Näherung. Beim Vorschlag wird die Verankerung für Felder
nachgeholt, die es beim Lesen noch nicht gab; die abgelegte bleibt sonst, was
gilt.
