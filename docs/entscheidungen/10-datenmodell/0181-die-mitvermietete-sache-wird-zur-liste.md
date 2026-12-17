---
id: 0181
titel: Die mitvermietete Sache wird zur Liste, ihre Art kommt aus einem Katalog und ihre Lage bleibt Freitext
status: entschieden
datum: 2026-09-23
bereich: datenmodell
betrifft:
  - supabase/migrations/0056_mitvermietetes.sql
  - lib/katalog.ts
  - lib/vertrag.ts
  - lib/modell.ts
  - lib/mietanpassung.ts
  - lib/server/einnahmen.ts
  - lib/server/stammdaten.ts
  - lib/server/vertragsvorschlag.ts
  - lib/server/feldabgleich.ts
  - lib/beleg/mietvertrag-schema.json
  - lib/beleg/pruefung.ts
  - lib/beleg/verankerung.ts
  - lib/beleg/vertragsangaben.ts
  - lib/beleg/synonyme.json
  - components/mietverhaeltnisse-erfassung.tsx
grundlage:
  - "§ 2 Abs. 3 WoFlV"
  - "§ 556a Abs. 1 BGB"
verwandt: [0015, 0084, 0100, 0101, 0119, 0125, 0148]
ersetzt: 0126
geprueft: nein
---

## Kontext

ADR 0126 hat am 2026-09-19 die sonstige Miete geführt: den Betrag an der
Mietstufe, die Bezeichnung als Freitext am Mietverhältnis. Sie hat damit die
engere der beiden Fragen aus Issue #96 beantwortet — das Geld ja, die Sache
nein.

Am 2026-09-21 ist Issue #96 vertagt worden, mit der Begründung, neben den
Garagen gebe es „noch ziemlich viele andere Sachen, die keine Wohnung oder kein
Gewerbe sind". Die Vorarbeit dazu liegt seit dem 2026-09-22 in
`docs/fachwissen/mitvermietetes.md`. Sie hat drei Dinge ergeben.

**Erstens: die Rechtsfolge hängt nicht an der Sache, sondern am Vertrag.** Ob
eine Garage isoliert kündbar ist, ob ihre Miete in die Kappungsgrenze zählt, ob
Umsatzsteuer anfällt — keine dieser Fragen wird davon beantwortet, dass es eine
Garage ist. Damit beantwortet sich auch die erste Frage aus Issue #96, die
ADR 0126 offengelassen hat: ein Stellplatz ist **beides**, eigene Einheit oder
Merkmal, und das Kriterium ist der Vertrag, nicht die Sache.

**Zweitens: der Umfang ist kleiner als gedacht.** Entscheidung des
Projektinhabers vom 2026-09-22: die Software deckt genau zwei Fälle ab — die
Kontrolle, ob die Miete eingeht, und die Umlage der Betriebskosten. Alles
andere, was an einer mitvermieteten Sache hängt, fällt weg: Umsatzsteuer,
Abschreibung, Möblierungszuschlag als Rechnung, Kündigungsfristen,
Mietpreisbremse, die Einordnung im Wohnungseigentum. Von vier Angaben, die eine
Sache zunächst tragen sollte, bleiben zwei.

**Drittens: die Liste wäre nicht mehr geraten.** ADR 0126 hat ein Auswahlfeld
ausdrücklich verworfen, weil ungemessen war, welche Arten vorkommen. Diese
Messung liegt jetzt vor — aus dem Schema openImmo in der Fassung 1.2.7d, aus
den Objektarten von ImmobilienScout24, aus § 2 Abs. 3 WoFlV, aus den
Flächenarten von iX-Haus, aus den Einheitsarten von sechs weiteren
Verwaltungsprogrammen und aus neun echten Mietvertragsvordrucken.

Dazu drei Mängel am heutigen Zustand, alle am Code nachgemessen:

- **Es geht nur eine Sache je Mietverhältnis.** Wer Garage und Keller und
  Möblierungszuschlag hat, trägt laut Fragebogen die größte ein und schreibt
  den Rest in die Anmerkung. Dann stimmt die Summenprobe nicht. Offener Punkt
  aus ADR 0125, seither unverändert.
- **Ein Feld trägt zwei Aussagen.** Was auf echten Blättern in dieser Zeile
  steht, ist teils eine Art („Garage"), teils eine Lage („zweiter Stellplatz
  von rechts", „vierte Garage von links"). Ein Modell, das beides in ein Feld
  schreiben soll, weiß nicht, ob es einordnen oder abschreiben soll.
- **Die Mietzeile weiß nicht, wofür sie zahlt.** Der Betrag steht an der
  Mietstufe, die Bezeichnung am Mietverhältnis, und keiner von beiden kennt
  eine Sache. Der verbreitete Vordruck des Verlags für Hausbesitzer kann das
  seit Jahrzehnten: dort verweist jede Mietzeile auf die Sachzeile, aus der sie
  stammt — „Garage gem. § 1 Nr. 4 b)".

## Entscheidung

**Erstens: eine mitvermietete Sache ist eine eigene Zeile.** Neue Tabelle
`mietsache`, beliebig viele je Mietverhältnis. Sie trägt die Art, die
Bezeichnung und sonst nichts.

**Zweitens: die Art kommt aus einem Katalog.** Neue Tabelle `mietsache_art`,
ausgeliefert wie der Kostenart-Katalog seit Migration 0002, mit vierzehn
Einträgen und `sonstiges`. Sie wächst über eine Migration und nicht über ein
Enum.

**Drittens: die Bezeichnung bleibt Freitext und wird freiwillig.** Höchstens
120 Zeichen, wie bisher. Sie trägt die Lage im Wortlaut vom Blatt — „Nr. 4",
„hinten links" —, nicht die Art. Null heißt: das Blatt nennt keine.

**Viertens: der Betrag hängt an der Sache und an der Mietstufe.** Neue Tabelle
`mietsache_betrag` mit `(mietsache_id, stufe_id, betrag_cent)`. Die Stufe ist
dieselbe wie bei der Kaltmiete: `kaltmiete_zeitraum`. Damit gilt die
Übernahmeregel `ergaenzeAusGeltender` aus ADR 0126 unverändert weiter — eine
neue Stufe erbt jeden Betrag, den sie nicht selbst nennt.

**Fünftens: `kaltmiete_zeitraum.sonstige_miete_cent` und
`mietverhaeltnis.sonstige_miete_bezeichnung` bleiben stehen und werden
stillgelegt.** Die Migration überführt jeden vorhandenen Wert in eine Zeile mit
der Art `sonstiges`. Gelesen werden die beiden Spalten danach von keiner Stelle
mehr; ein Kommentar an der Spalte sagt das. Gelöscht werden sie nicht:
Migration 0044 liegt auf `main`, und eine Spalte zu leeren ist billiger
rückgängig zu machen als eine, die nicht mehr da ist.

**Sechstens: der Fragebogen liest eine Liste statt eines Feldes.** Aus
`sonstige_miete`, `sonstige_miete_bezeichnung` und `sonstige_miete_fundstelle`
werden Zeilen mit `art`, `bezeichnung`, `betrag` und `fundstelle`. Die
zulässigen Werte von `art` stehen im Schema, mit den Wörtern, unter denen sie
auf Blättern vorkommen. Damit ordnet das Modell ein und schreibt ab, statt
beides in einem Feld zu tun.

**Siebtens: ein unbekanntes Wort wird `sonstiges`, nie ein Abbruch.** Der
Übernahmeweg prüft die Art gegen den Katalog und ersetzt, was er nicht kennt,
durch `sonstiges` plus den Wortlaut in der Bezeichnung. Das ist die Lehre aus
Issue #96: dort hat das Modell den Garagenvertrag richtig gelesen, der Wert
hatte im Datenvertrag kein Gegenstück, und beim Vermieter kam die
Fehlermeldung der Datenbank an.

**Achtens: am Rechenkern ändert sich nichts.** `EinheitFuerUmlage` erfährt von
diesen Zeilen nichts. Die vierte und fünfte Festlegung aus ADR 0126 gelten
unverändert: der Betrag geht in den Einnahmenabgleich und in keine
Betriebskostenabrechnung, und er steht neben der Kaltmiete, nicht in ihr.

## Begründung

**Die Liste ist der Mangel, der heute zuschlägt.** Die Summenprobe ist die eine
maschinelle Prüfung, die einen falsch gelesenen Vertrag fängt. Sie ist bei
jedem Blatt mit zwei Zeilen außer Kraft, und der Fragebogen weist den Vermieter
ausdrücklich an, sie außer Kraft zu setzen. Das ist keine Lücke im Umfang,
sondern eine Prüfung, die sich selbst abschaltet.

**Die Trennung in Art und Lage macht das Feld erst füllbar.** Sie ist nicht
eine Verfeinerung des Freitexts, sondern ihre Bedingung: ein Modell kann
einordnen, und es kann abschreiben. Beides gleichzeitig in ein Feld kann es
nicht, weil die Aufgabe je Blatt wechselt. Die ausgewerteten Vordrucke geben
für die Sache ein Nummernfeld und daneben eine Prosazeile — das Papier trennt
längst, was wir zusammengezogen hatten.

**Der Einwand aus ADR 0126 trifft nicht mehr.** Er lautete: welche Arten
vorkommen, ist ungemessen, und eine Liste daraus zu bauen hieße sie zu raten.
Das war am 2026-09-19 richtig. Seither sind Schemata und Vordrucke ausgewertet,
und jeder der vierzehn Einträge steht in mindestens zwei voneinander
unabhängigen Quellen. Was fehlt, ist weiterhin die Messung am eigenen Bestand —
deshalb bleibt `sonstiges` mit Freitext daneben, und deshalb wächst der Katalog
über Migrationen.

**Der Katalog ist billiger als ein Enum und teurer als Freitext, und das ist
die richtige Mitte.** Ein Enum wüchse nur über eine Migration und bräche bei
einem unbekannten Wert ab — genau der Fehler aus Issue #96. Reiner Freitext
lässt sich nicht vorbelegen, und was nicht vorbelegt ist, tippt beim Onboarding
der Vermieter. Der Katalog liegt dazwischen: vorbelegbar, erweiterbar, und mit
einem offenen Ausgang.

**Warum der Betrag an der Stufe bleibt und nicht seine eigene Zeitreihe
bekommt.** Eine eigene Gültigkeit je Sache wäre genauer und würde die
Übernahmeregel aus ADR 0126 verdoppeln. Sie hat aber keinen Fall: ändert sich
die Garagenmiete, ändert sich die Miete, und das ist eine Mietstufe. Zwei
Zeitachsen nebeneinander liefen auseinander, und niemand wüsste, welche gilt —
dasselbe Argument, mit dem ADR 0126 die Bezeichnung von der Stufe genommen hat.

**Warum die alten Spalten stehenbleiben.** Sie zu löschen wäre sauberer und
kostet im Fehlerfall eine Migration, die eine Spalte samt Inhalt neu anlegen
muss. Sie zu leeren kostet nichts. Am 2026-09-08 hat eine falsche Reparatur der
Buchhaltung gezeigt, wie teuer ein Schritt ist, den die Datenbank für erledigt
hält; eine leere Spalte ist die Variante, die sich ansehen lässt.

## Verworfene Alternativen

**Beim Freitext bleiben und nur die Liste einführen.** Löst die Summenprobe und
lässt das Onboarding, wie es ist. Verworfen, weil die Tipparbeit mit jeder
Zeile wächst statt zu schrumpfen und das Modell weiterhin raten muss, ob es
einordnen oder abschreiben soll.

**Ein Enum statt einer Katalogtabelle.** Wäre im Datenvertrag schärfer und
maschinell erzwungen. Verworfen, weil ein unbekannter Wert dann an derselben
Stelle abbricht, an der heute die Garage abbricht — und weil ADR 0101 für das
Enum der Verteilerschlüssel schon entschieden hat, dass es nicht bei jedem
neuen Fall wächst.

**Die Sache als eigene Einheit anlegen.** Deckt zusätzlich den reinen
Garagenvertrag ohne Wohnung ab. Verworfen für jetzt, aus demselben Grund wie in
ADR 0126: `EinheitFuerUmlage` müsste die Nutzungsart tragen und jeder Schlüssel
lernen, wen er auslässt — sonst trüge die Garage still Müllabfuhr und
Hausreinigung mit. Der Fall ist als eigenes Issue abgetrennt.

**Die vier Merkmale aus der Vorarbeit alle führen** — Vertragszustand,
Personenidentität mit Lage, Wohnflächenrelevanz, Eigentum am Gegenstand.
Verworfen, weil zwei davon ausschließlich Fälle bedienen, die nicht im Umfang
sind: die Personenidentität nur die Umsatzsteuer, das Eigentum nur
Vergleichsmiete und Abschreibung. Die Wohnflächenrelevanz löst sich von selbst
auf, weil eine Sache in dieser Form gar keine Fläche trägt.

**Ein Hinweis auf die Umsatzsteuer beim Eintragen.** Ein Stellplatz an jemanden,
der die Wohnung nicht mietet, ist umsatzsteuerpflichtig, und zwar auch dann,
wenn es der Sohn des Mieters ist. Verworfen durch den Projektinhaber am
2026-09-22: das gehört in eine Steuersoftware und unterbricht hier den Ablauf.
Die Fachaussage steht in `docs/fachwissen/mitvermietetes.md` und wird nicht
angezeigt.

**Die Synonyme in `zuordnung-worte.json` oder `synonyme.json` ablegen.**
Verworfen, weil beide Dateien eine eigene Zusage tragen, die hier nicht
eingehalten wäre: dort kommt ein Eintrag erst dazu, wenn er an einem echten
Blatt des Bestands gemessen wurde. Die Wörter hier stammen aus fremden Schemata
und Vordrucken. Sie stehen deshalb in der Feldbeschreibung des Fragebogens, wo
eine geschlossene Liste sich ohnehin selbst erklärt — und die beiden Dateien
behalten ihre Regel.

## Folgen

- **2026-09-23** Die Summenprobe des Mietvertrags stimmt auch bei mehreren
  Zeilen. Der Fragebogen verlangt nicht mehr, die größte einzutragen und den
  Rest in die Anmerkung zu schreiben.
- **2026-09-23** Der Prüfbildschirm zeigt je Zeile eine vorbelegte Art. Der
  Vermieter prüft eine Auswahl, statt in ein leeres Feld zu tippen.
- **2026-09-23** Ein gelesenes Wort, das der Katalog nicht kennt, wird
  `sonstiges` und bricht nicht ab.
- **2026-09-23** `kaltmiete_zeitraum.sonstige_miete_cent` und
  `mietverhaeltnis.sonstige_miete_bezeichnung` werden von keiner Stelle mehr
  gelesen. Wer sie in einer Abfrage findet, sieht einen stillgelegten Stand.
- **2026-09-23** Der Wunsch nach einem vierten Wert in `nutzungsart` beim
  Anlegen einer Einheit wird **nicht** erfüllt und braucht nicht erfüllt zu
  werden: ein Stellplatz ist eine Zeile am Mietverhältnis der Einheit, zu der
  er gehört. → Issue #287
- **2026-09-23** Ein offener Punkt aus ADR 0126 ist beantwortet: bei
  einheitlichem Vertrag zählen sowohl eine Garagenmiete als auch ein
  Möblierungszuschlag für die Kappungsgrenze mit. Belegt in
  `docs/fachwissen/mitvermietetes.md`, Abschnitt 1.2. Die Software rechnet
  weiterhin keine Kappungsgrenze.

2026-09-23: **Die vierte Festlegung war bis dahin nicht umgesetzt.** Eine neue
Kaltmietenstufe erbte die Beträge der Sachen nicht, und jede Mietanpassung
löschte sie über die Kaskade an `mietsache_betrag.stufe_id`. Der Notbehelf las
die sonstige Miete nur am Mietverhältnis und nicht je Stufe, wo die
Erfassungsmaske sie schickt; jedes Speichern dort ließ die Sache weg. Beides
berichtigt mit ADR 0191 und Migration 0058.

2026-09-24: **Die Erfassungsmaske führt die Liste** (Issue #287). Unter der
Miete steht „Mitvermietet": je Sache die Art aus dem Katalog, gruppiert,
freiwillig die Bezeichnung und ein Betrag je Mietstufe. Die Maske schickt
`mietsachen` immer, auch leer, und die beiden alten Felder leer. Eine Stufe
ohne eigenen Betrag bekommt beim Absenden den der Stufe davor — die Regel der
vierten Festlegung, die der Server bei einer geschickten Liste nicht selbst
anwendet. Den Katalog liest die Maske aus `MIETSACHEN` in `lib/katalog.ts`,
gespiegelt aus Migration 0056 und in `tests/katalog.test.ts` dagegen gehalten.
Der Prüfbildschirm der Übernahme schickt weiter die alten Felder; der Server
macht daraus wie bisher eine Sache.

2026-09-30: **Die sechste Festlegung ist gebaut** (Issue #96, Rest). Der
Fragebogen liest `mietsachen`, je Zeile `art` (die vierzehn Codes des
Katalogs, mit den Wörtern vom Blatt in der Beschreibung), `bezeichnung`,
`betrag` und `fundstelle`; die drei Felder der sonstigen Miete sind aus dem
Schema genommen. Die Verankerung führt jede Zeile als `mietsache.1`,
`mietsache.2` …, die Summenprobe und die zurückgerechnete Kaltmiete rechnen
mit jeder Sache, und die Probe auf doppelt benutzte Beträge kennt sie. Der
Vertragsvorschlag trägt `mietsachen` mit Art, Bezeichnung, Betrag in Cent,
Sicherheit und Fundstelle. Festlegungen dabei:
- **Schon gelesene Verträge werden nicht neu gelesen** (Entscheidung von
  Lasse vom 2026-09-30). Eine Lesung von davor liefert ihre eine sonstige
  Miete als Sache der Art `sonstiges` mit der Bezeichnung vom Blatt, unter
  dem Schlüssel `sonstige_miete`; ihre Fundstelle sucht die Verankerung über
  `AELTERE_KOPFFELDER` weiter.
- **`felder.sonstige_miete_cent` bleibt im Vorschlag stehen**, als Summe aller
  Beträge, und `sonstige_miete_bezeichnung` nur bei einer einzigen Sache: für
  einen Prüfbildschirm, der die Liste noch nicht schickt. Die Übernahme nimmt
  `mietverhaeltnis.mietsachen` schon seit Migration 0056.
- Ein Wort außerhalb des Katalogs wird schon beim Lesen `sonstiges`, mit dem
  Wort als Bezeichnung (siebte Festlegung), nicht erst bei der Übernahme.
- 2026-10-07: Ein Abstellplatz fuer ein Fahrzeug (Garage, Tiefgaragenstellplatz,
  Stellplatz, Carport, Duplexparker), den der Vertrag als mitvermietet nennt,
  aber ohne eigene Mietzeile, wird eigens gelesen (`mitvermietet_ohne_preis`)
  und als Sache ohne Betrag vorgeschlagen; er geht in keine Summenprobe ein.
  Ein durchgestrichenes Wort zaehlt nicht, ein blosser Strich im Feld kommt mit
  einem leichten Hinweis. Keller und Kueche ohne Preis werden nicht
  vorgeschlagen. #787, Lasse am 2026-10-07 (Fragen 3 und B).

2026-10-10: **Angelegt wird nur noch, was eigenes Geld kostet oder eine eigene
Abrechnung bekommt** (ADR 0339). Was der Vertrag sonst als zugehörig nennt,
wird an der Wohnung vermerkt, ohne Betrag; Keller, Küche und Garten
eingeschlossen. Das ersetzt den letzten Satz der Folge vom 2026-10-07 („Keller
und Kueche ohne Preis werden nicht vorgeschlagen“). Vorgeschlagen wird eine
Sache nur noch, wenn im Text der Erkennung eine Marke unmittelbar vor ihrem
Wort steht; die Fundstelle des Modells allein genügt nicht mehr. Für die
angelegten Sachen gelten die acht Festlegungen oben unverändert. Ein eigener
Garagenvertrag wird eine solche Sache am Mietverhältnis desselben Mieters
(ADR 0341).

2026-10-12: **Ein eigener Garagenvertrag wird eine eigene Einheit** (ADR 0346).
Der Weg, der oben unter den Verworfenen Alternativen „für jetzt“ verworfen
ist, wird für den eigenen Vertrag über eine Garage gebaut: eine Einheit mit
der Nutzung `garage`, die bei keiner Verteilung zählt, und an ihr ein eigenes
Mietverhältnis, verbunden mit dem der Wohnung desselben Mieters. Das ersetzt
den letzten Satz der Folge vom 2026-10-10. Eine Garage mit eigener Mietzeile
im Vertrag der Wohnung bleibt eine Sache nach den acht Festlegungen oben.

## Offene Punkte

- **2026-09-23** Welche Arten im eigenen Bestand wirklich vorkommen, ist
  weiterhin ungemessen. Der Katalog steht auf fremden Schemata und Vordrucken.
  Steht nach genügend echten Verträgen dreimal dasselbe Wort unter `sonstiges`,
  kommt ein Eintrag dazu — und umgekehrt fliegt heraus, was nie vorkommt.
- **2026-09-23** Einzelne Geräte — Waschmaschine, Trockner, Geschirrspüler,
  Kühlschrank — haben keinen eigenen Eintrag. Sie stehen unter `moeblierung`
  mit dem Gerät in der Bezeichnung. Als eigene Mietzeile wurden sie in keinem
  der neun Vordrucke gefunden; das ist eine Wette und keine Messung.
- **2026-09-23** Die Umlage bleibt offen. Kosten, die nur einen Teil der
  Einheiten treffen — Tiefgarage, Wäschepflege, Aufzug —, haben weiterhin
  keinen Platz. Der Verteilerschlüssel `direktzuordnung` trifft genau eine
  Einheit, für eine Teilmenge gibt es nichts. Eigene Entscheidung.
- **2026-09-23** Ob ein Stellplatz ohne zugehörige Wohnung jemals als eigene
  Einheit geführt wird, ist nicht entschieden. Eigenes Issue.
