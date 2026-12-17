# Projekt — Stand und Architektur

Beschreibender Teil. Regeln stehen in `CLAUDE.md`, Design-Regeln in
`docs/designsystem.md`. Dieses Dokument schreibt nichts vor.

## Was das Produkt ist

Software für Nebenkostenabrechnung für Immobilienbesitzer. Ziel: Immobilienbesitzer
rechnen ihre Nebenkosten automatisiert ab, statt es manuell in Excel zu machen.

Perspektivisch, nicht in Arbeit: Automatisierung der gesamten Immobilienverwaltung —
Kommunikation mit Mietern, Beauftragung von Handwerkern, Preisvergleiche.

**Bankzugriff:** über einen lizenzierten Open-Banking-Aggregator (z. B. finAPI, Tink
oder Salt Edge) statt über eine eigene BaFin-Lizenz. Ähnlicher Ansatz wie Finanzguru.
Der Anbieter ist noch nicht gewählt; die Entscheidung wird erst mit der
Bankanbindung gebraucht.

## Repo-Struktur

**Ein Repository, seit dem 2026-09-08:** `Hausverwaltung-app/hausverwaltung`.

Das zweite Repository `hausverwaltung-frontend` war eine Sichtfläche für die
ersten siebzehn Commits und ist mit seiner Historie hierher zusammengeführt
worden. Die Trennung, die es hergestellt hat, liegt jetzt in
`.github/CODEOWNERS` und wird vom CI-Lauf `zustaendigkeit` gehalten: `app/`
ohne `app/api/`, `components/`, `public/`, `docs/oberflaeche/` und
`docs/entscheidungen/60-oberflaeche/` gehören der Oberfläche, alles Übrige dem
Gründer.

Beim Umzug haben sich zwei Pfade geändert: die Anbindungsschicht liegt unter
`app/anbindung/` statt unter `lib/api/`, weil `lib/` dem Kern gehört; die
Unterlagen liegen unter `docs/oberflaeche/`.

## Tech-Stack

Bewusst identisch mit dem Backend, damit die Oberfläche notfalls ohne Umbau dorthin
umziehen kann.

- Next.js 16.3.0 (App Router), React 19.2.8, TypeScript im `strict`-Modus
- Tailwind 4, Design-Tokens in `app/globals.css` als `@theme`
- Schriften über `next/font/google`: Montserrat 500/600, Inter
- Keine Zustandsverwaltungs-Bibliothek, keine zweite UI-Bibliothek
- Dev-Server auf Port 3001, weil das Backend-Projekt selbst 3000 belegt

**Datenanbindung:** `app/anbindung/` kapselt jeden Zugriff hinter dem Interface
in `client.ts`. `mock.ts` beantwortet alles lokal, `http.ts` ruft die Routen
unter `app/api/`. Umgeschaltet wird über `NEXT_PUBLIC_API_MODUS` in
`app/anbindung/index.ts`.

Ein Supabase-Client im Browser ist **verworfen**. Er stand als „Variante B" im
Abstimmungspapier, das mit dem Zusammenführen weggefallen ist. Der Grund:
Hochladen, Lesen, Rechnen, Festhalten und Freigeben brauchen Schlüssel und
serverseitige Logik (ADR 0045, 0047, 0051, 0054), und zwei Schreibwege
nebeneinander wären zwei Stellen, an denen dieselbe Regel stimmen muss.

## Stand der Serverseite

Gelesen am 2026-09-08 im Baum, nicht über einen Nachbarordner. Die
maßgebliche Momentaufnahme ist `docs/STAND.md`; hier steht nur, was die
Oberfläche davon berührt.

- **Sechs Routen** unter `app/api/`: Sitzung, Beleg annehmen, Beleg
  bestätigen, Abrechnung rechnen, Abrechnung festhalten, Freigabe. Jede ist
  eine Durchreiche auf genau eine Funktion aus `lib/server/` (ADR 0045).
- **Keine Anmeldung.** `POST /api/sitzung` meldet einen von zwei Testbeständen
  an und gibt ein echtes Supabase-Token zurück; die Route antwortet nur bei
  `TESTSITZUNG=ja` und nie in einer produktiven Umgebung (ADR 0046).
  Registrierung und Anmeldung fremder Nutzer sind an Stufe C aus ADR 0016
  gebunden und damit nicht Teil der Anbindung.
- **Der Belegweg steht**, vom Hochladen über das Lesen bis zur Gegenrechnung
  (ADR 0051), und hat noch keine Oberfläche.
- **Die Abrechnung rechnet auf dem Server** (ADR 0047) und wird als
  Schnappschuss festgehalten und freigegeben (ADR 0054).
- **Drei Tabellen sind gesperrt** (Row Level Security ohne Regel, liefern null
  Zeilen): `zaehler`, `zaehlerstand`, `zahlung`. `mieter` hat ihre Regel seit
  Migration 0018, `personenzahl_zeitraum` seit 0014. Der Name des Hauptmieters
  lässt sich damit speichern; bis Stufe B aus ADR 0016 stehen dort nur
  erfundene Namen.
- **Die frühere Frage „ein Repo oder zwei" ist entschieden**, siehe
  Repo-Struktur oben. Damit sind auch die Abstimmungsunterlagen weggefallen:
  die Spezifikation der Endpunkte, die Abgleichliste und das Abgleichskript.
  An ihre Stelle tritt ein Datenvertrag als Typdatei im selben Baum.

## Frontend-Status

Umgesetzt: fünf Screens des Einrichtungs-Flows unter `app/einrichtung/` — Konto
anlegen, Dokumente hochladen, Persönliche Angaben, Objekt anlegen, Einrichtung
abschließen. Dazu Anmeldung und Platzhalter für AGB/Datenschutz.

Bewusst **ohne** eigenen „Bankkonto verbinden"-Screen, da die Aggregator-Anbindung
im Backend fehlt.

**Anwendungsrahmen seit 2026-09-03.** Die Startseite (`app/page.tsx`) entscheidet
anhand von `abgeschlossen_am`, ob jemand in die Einrichtung oder in die Anwendung
geleitet wird. Die Anwendung liegt unter `app/(anwendung)/` mit fester
Hauptnavigation nach den Spezimen — Objekte, Belege, Abrechnungen,
Einstellungen. Seit dem 2026-09-23 steht sie unterhalb von 600 px nicht mehr
fest links, sondern hinter einem Menüknopf in einer Kopfzeile
(`components/hauptnavigation.tsx`, ADR 0153). Die Seite **Objekte** folgt dem Spezimen (Jahres-Tabs,
Kartengitter, Statuszeile); „Objekt anlegen" ist gesperrt, weil Schritt 4 der
Einrichtung beim Speichern die ganze Liste ersetzt und keine bestehenden Objekte
lädt — eine eigene Stammdaten-Seite fehlt noch. Die Seite **Belege** folgt dem
Spezimen (Hinweis, Filter, Tabelle mit Statusstrich, Zähler in der Navigation);
„Konten abrufen" ist gesperrt, weil die Bankanbindung fehlt. Der Mock zeigt bis
dahin sechs Beispiel-Kontobewegungen, an die Objekte des Nutzers gehängt, plus
die eigenen Uploads als „Zuordnung prüfen". **Abrechnungen** folgt dem Spezimen:
eine Liste der Entwürfe (je Objekt und Jahr, aus den zugeordneten Buchungen
abgeleitet) und die einzelne Abrechnung mit Positionstabelle, änderbarem
Umlageschlüssel und Umlagefähig-Häkchen, Gesamtsumme in Schwarz. „Abrechnung
erstellen" führt in den Lauf (Prüfen, Kosten, Bestätigen, Abschluss). Seit dem
2026-10-05 stehen dort kein gesperrtes „Entwurf exportieren" und kein leerer Tab
„Verteilung" mehr: die Verteilung je Mieter zeigt der Schritt „Bestätigen", die
Abrechnungen an die Mieter entstehen als PDF im Schritt „Abschluss" (ADR 0246).
Berichtigt wird über „Schritt öffnen" im Abschluss und danach „Berichtigte
Abrechnung erstellen" beim Mieter (ADR 0282). **Einstellungen** folgt dem
Spezimen: Hinweis „Nur Lesezugriff", Bankverbindungen aus dem Mock mit gesperrtem
„Bankkonto verbinden" (Bankanbindung fehlt), drei Schalter zur Zuordnung
(gespeichert im Mock, ohne Spalten im Schema), und zwei Nur-lesen-Felder — der
Beginn des Abrechnungszeitraums kommt aus dem Objekt, die Versandfrist ist eine
generierte Spalte mit fest zwölf Monaten. Damit sind alle vier Seiten der
Anwendung nach den Spezimen gebaut. Die Entscheidung fällt im Browser,
weil der Merker im Mock-Modus im `localStorage` liegt und der Server ihn nicht
sieht. Die letzte Einrichtungsseite führt jetzt zu den Objekten statt zurück zu
Schritt 1.

Fachliche Besonderheiten, die sich nicht aus dem Code erklären:

- **Einheiten sind keine Pflicht.** Wer eine einzelne Wohnung besitzt, hat mit dem
  Objekt bereits alles erfasst. Verlangt wird für den nächsten Schritt nur der
  Objektname. Für die **Abrechnung** braucht jedes Objekt später mindestens eine
  Einheit, weil ein Mietverhältnis im Datenmodell an einer Einheit hängt
  (`mietverhaeltnis.einheit_id`, `not null`). Schritt 5 zeigt deshalb einen Hinweis
  der Art „prüfen", der nichts blockiert.
- **Schritt 4 erhebt zusätzlich Heizungsart und Gesamtfläche.** Beide sind in der
  Tabelle `objekt` Pflichtfelder ohne Vorgabewert.
- **Der Upload liegt direkt auf Schritt 4**, ohne Seitenwechsel. Erlaubte Formate
  und Größengrenze stammen aus Migration 0011 des Backends und werden aus denselben
  Konstanten erzeugt, gegen die der Upload prüft (`app/anbindung/typen.ts`).

**Noch abzunehmen:** Der Satz „Ihre Daten werden DSGVO-konform verschlüsselt
verarbeitet" auf Schritt 2 ist ersetzt durch „Die Übertragung ist verschlüsselt, die
Ablage ist privat". Grund: der AV-Vertrag mit dem KI-Anbieter ist laut Backend-ADR
0036 nicht geschlossen.

## Abrechnungslauf — Plan vom 2026-09-03

Grundlage: das Miro-Board „Abrechnung erstellen, Fassung 2" (Stand 21.08.2026,
vier Abschnitte) und der Rechenkern `lib/abrechnung/abrechnung.ts` im Backend.
Entschieden vom Projektinhaber: **geführter Lauf mit Schrittleiste** wie die
Einrichtung, so wenige Schritte wie möglich; **das Frontend rechnet nie** — der
Mock liefert bis zur Anbindung die geprüften Zahlen des Golden Tests
(`referenzfall-1.test.ts`), so als kämen sie vom Backend.

Prinzip: Was das System weiß, wird vorbelegt; was es prüfen kann, prüft es; nur
Abweichungen kommen auf den Tisch. Vier Schritte, zwei davon überspringen sich
selbst, wenn nichts anliegt:

| Schritt | Inhalt | Nutzer muss |
|---|---|---|
| 1 Prüfen | Jahr (vorbelegt), Frist (automatisch), Vollständigkeit gegen Vorjahr (automatisch), Checkliste je Einheit (vorbelegt) | nur Abweichungen beantworten |
| 2 Kosten | Positionstabelle; Zahlungssumme bestätigen, solange keine Bank | Schlüssel prüfen, Zahlungen bestätigen |
| 3 Bestätigen | Ergebnis je Einheit: Zeilen, Vorauszahlung, Saldo | je Einheit „geprüft" — Pflicht nach Backend-Regel 8 |
| 4 Abschluss | Dokumentvorschau, Export (gesperrt bis Freigabe), Änderungsstelle wählen | Export |

Iterationen: (1) Rahmen mit Schrittleiste und leeren Schritten · (2) Prüfen ·
(3) Kosten · (4) Bestätigen mit Golden-Test-Zahlen · (5) Abschluss und Korrektur.
Offen aus dem Board und je Iteration zu klären: Regel für das erste Jahr ohne
Vorjahr (Punkt 5), unterjähriger Mieterwechsel als zwei Ergebnisse je Einheit
(Punkt 7), Einstufung im Rechnungseingang statt in der Abrechnung (Punkt 3).
Echte Zahlen braucht die Entscheidung Variante A/B — Backend-Arbeit.

**Umbau vom 2026-09-05 (vor Iteration 4):** Die Datentypen folgen jetzt dem
Bauplan der Datenbank, und die Einrichtung hat sechs
Schritte: Objekt erhebt alle Spalten der Tabelle `objekt` (Wirtschaftsjahr,
Abrechnungsprinzip, HeizkostenV-Anteile, WEG, Baujahr) und `einheit`; der neue
Schritt 5 erfasst Mietverhältnisse mit Vorauszahlungs- und Personenstufen. Kein
Mietername, keine Personenzahl mehr an der Einheit. Der Abrechnungszeitraum
entsteht je Jahr aus dem Wirtschaftsjahr; die Schritte Prüfen und Kosten
arbeiten je Mietverhältnis, Prüfen nennt die Hindernisse des Rechenkerns.

Iteration 4 gebaut — Schritt „Bestätigen": das Ergebnis je Mietverhältnis in
der wortgleichen Form des Rechenkerns (Zeilen mit Gesamt, Anteil Wohnung,
Anteil; Summe, Vorauszahlung, Nachzahlung oder Guthaben; für das Objekt Gesamt,
nicht umlagefähig, beim Vermieter), dazu die Freigabe „geprüft und gelesen" je
Mietverhältnis. Kann nicht gerechnet werden, stehen die Gründe statt eines
halben Ergebnisses. Bis zur Anbindung zeigt der Mock die Zahlen des Golden
Tests, als Beispielrechnung gekennzeichnet.

Iteration 5 gebaut — Schritt „Abschluss": Dokumentvorschau je Mietverhältnis
mit den acht Bestandteilen vom Board (Vermieter und Mieter, Einheit und
Zeiträume, Gesamtkosten, Verteilerschlüssel genannt und erläutert, Anteil,
Vorauszahlungen, Ergebnis, Belegeinsicht); Export gesperrt, bis alle Ergebnisse
freigegeben sind, und danach bis zum PDF-Export mit der Anbindung; Hinweis zum
eigenen Versand; „Änderungsstelle wählen" nimmt die Freigaben zurück und setzt
den Lauf auf die gewählte Stelle. Mieternamen (Stufe B), Bankverbindung und
Zahlungsziel im Dokument sind als fehlend markiert, nicht erfunden. **Damit ist
der Abrechnungslauf in allen vier Schritten gebaut.**

Seit dem 2026-09-11 trägt der Abschluss dazu den Abschnitt „Einnahmen im
Zeitraum" (ADR 0077, 0093): je Mietverhältnis Kaltmiete, beide Vorauszahlungen
und die Summe, anteilig nach Stichtagen, darunter die Gesamtsumme und der Haken
„Die Einnahmen sind wie erwartet eingegangen". Eine fehlende Mietstufe ist ein
Strich, nicht 0,00 EUR, und die Summe heißt dann unvollständig; eine
Bestätigung, deren Sollbetrag nicht mehr dem heutigen entspricht, ist als
überholt markiert. Gebaut gegen den Mock, in der Form der in Issue #47
vorgeschlagenen Route — die Route selbst fehlt noch.

**Belege nach dem Bauplan (2026-09-05):** Belege sind Rechnungen mit
Kostenpositionen nach `beleg`/`kostenposition`; der Katalog der 36 Kostenarten
ist als Daten gespiegelt; eine Rechnung wird mit Kopfdaten, Positionen
(Kostenart, Betrag, Leistungszeitraum, Schlüssel **ohne Vorbelegung**, Rückfrage
bei unklaren Kostenarten, Wohnung bei Direktzuordnung, Beträge je Wohnung beim
Messdienst) und dem Häkchen „geprüft" erfasst. Die Abrechnung führt Positionen
je Rechnung, Schlüsseländerungen gehen an die Position des Belegs; der Schritt
Prüfen kennt alle acht Hindernisse des Rechenkerns. Kontobewegungen sind bis zur
Bankanbindung entfernt. Offen: Statuszeile der Objektkarten aus den Belegen.

**Abgleich als Werkzeug (2026-09-05):** `npm run pruefe:abgleich` prüft die
Datentypen mechanisch gegen die generierten Datenbanktypen des Backends; Stand:
0 Abweichungen. Das ist die Voraussetzung, die am Verbindungstag grün sein muss.

**Stammdaten-Seite (2026-09-05):** `/objekte/neu` legt ein Objekt an,
`/objekte/{id}` ändert es (Objektformular als Baustein, gemeinsam mit Schritt 4
der Einrichtung), `/objekte/{id}/mietverhaeltnisse` pflegt die Mietverhältnisse
(Baustein gemeinsam mit Schritt 5). Wohnungen behalten beim Speichern ihre
Kennung und ihre Mietverhältnisse; Entfernen in zwei Schritten, wie `on delete
cascade`. „Objekt anlegen" ist frei, die Objektkarten zeigen den Belegstand.
Damit ist das Überschreiben-Loch der Einrichtung geschlossen.

**Stand:** Iteration 1 gebaut — Lauf unter `/abrechnungen/{id}/{schritt}`, vier
leere Schritte, Stand wird gespeichert, Einstieg über „Abrechnung erstellen".
Iteration 2 gebaut — Schritt „Prüfen": Zeitraum und Frist automatisch (Warnung,
wenn der Zeitraum noch läuft oder die Frist vorbei ist), Kostenarten gegen das
Vorjahr oder — im ersten Jahr — den Katalog als Anhalt; je Lücke „keine Kosten"
bestätigen oder Belege öffnen; je Einheit die vorbelegten Angaben bestätigen.
Offene Punkte warnen, sperren aber nicht (Board: „nein, Warnung"). Wechsel und
Personenänderungen im Jahr folgen mit der Stammdaten-Seite.
Iteration 3 gebaut — Schritt „Kosten": die Positionstabelle ist ein eigener
Baustein (`components/positionstabelle.tsx`) und steht im Lauf und auf der
Abrechnungsseite. Dazu Zahlungen je Einheit: ohne Bankanbindung trägt der
Vermieter Vorauszahlung laut Vertrag und eingegangene Summe ein, das System
markiert Rückstand oder Überzahlung; die Differenz kommt aus der Datenquelle.
Die Vorauszahlung laut Vertrag gehört zu den Stammdaten und wird von dort
vorbelegt, sobald es die Seite gibt.

## Finanzen — Stand 2026-09-15

Siebter Punkt der Hauptnavigation, nach den Abrechnungen (ADR 0109). Die
Seite `/finanzen` zeigt für ein Wirtschaftsjahr über alle Häuser und je
Haus (`/finanzen/{id}`), was hereinkommt, was der Vermieter trägt, was die
Bank bekommt und was übrig bleibt: zwölf Kacheln in drei Reihen (Einnahmen,
Ergebnis, Rendite), Säulen je Monat für Soll und Ist, eine Brücke von der
Kaltmiete zum Cashflow, eine Tabelle je Objekt, der Restschuldverlauf.

Die Zahlen kommen fertig aus `GET /api/finanzen/[jahr]`; gerechnet wird in
`lib/finanzen/kennzahlen.ts`, das der Mock aus dem Browserspeicher mit
demselben Modul aufruft. Die Seite formatiert und beschriftet, addiert
nichts und liest auch das Vorzeichen des Cashflows nur ab. Was nicht zu
rechnen ist, steht als Gedankenstrich: ohne Kaufpreis keine Rendite, ohne
erfasste Zahlungen kein Ist.

Kaufpreis, Erwerbsnebenkosten und Darlehen werden auf der Seite des Hauses
erfasst (`Finanzierungsformular`, `PUT /api/objekte/[id]/finanzierung`,
Migration 0040). Ein Darlehen wird eingetragen, wie es im Vertrag und auf der
Jahresmitteilung der Bank steht — Summe, Auszahlung, Sollzins, Rate,
Restschuld mit Stichtag, Zinsbindung —, und die Software rechnet Zins und
Tilgung des Jahres vom Stichtag aus.

### Bewertung vor dem Kauf — Stand 2026-10-13

Ein Objekt, das der Vermieter erst kaufen will, wird ebenfalls in den
Finanzen bewertet (ADR 0349). Der Einstieg steht im Seitenkopf von
`/finanzen` und als Abschnitt „Bewertungen vor dem Kauf“ darunter, auch
ohne ein eigenes Objekt. `/finanzen/bewertungen/neu` fragt rund fünfzig
Angaben in sechs Schritten ab (`Kaufbewertungsformular`). Vorbelegt ist,
was gesetzlich oder üblich festliegt; Bankkonditionen und Grenzsteuersatz
beginnen leer und sind Pflicht. `/finanzen/bewertungen/{id}` zeigt den Cashflow nach Steuern je
Monat als Hauptzahl, den Weg dorthin, Kosten und Herkunft des Geldes, die
Kennzahlen, Cashflow und Vermögen über fünfzig Jahre und die Gewinnschwelle.
`/finanzen/bewertungen/{id}/aendern` ist dasselbe Formular mit den
gespeicherten Angaben.

Gespeichert werden nur die Eingaben (`kaufbewertung`, Migration 0119);
gerechnet wird bei jedem Abruf in `lib/finanzen/kaufbewertung.ts`, im Mock mit
demselben Modul. Vorlage war eine Excel-Objektkalkulation; vier Stellen, an
denen sie falsch rechnet, sind in ADR 0349 genannt und hier behoben.
Anders als die Vorlage gilt der Sollzins nur für die Zinsbindung; danach
rechnet die Bewertung mit einem Anschlusszins, den der Käufer selbst einträgt.
Die Rate sinkt dabei nie.
Gerechnet wird ab dem Monat nach dem Kauf; das Kaufjahr steht als Teiljahr in
der Vorschau, Kennzahlen und Monatswerte kommen aus dem ersten vollen Jahr.
Beim Ausfüllen rechnet `POST /api/kaufbewertungen/rechnen` eine Vorschau, ohne
etwas zu speichern; eine neue Bewertung merkt sich ihre Angaben im Browser
(`app/entwurf.ts`, Schlüssel `kaufbewertung`).
Mit einer Haltedauer (vorbelegt zehn Jahre) zeigt die Übersicht einen Verkauf
am Jahresende: Verkaufspreis, Kosten, Ablösung, Steuer auf den Gewinn (nach
mehr als zehn Jahren steuerfrei, ungeprüft), Gewinn über die ganze Zeit und den
internen Zinsfuß auf das Eigenkapital.
Im ersten Schritt fragt das Formular ohne Vorauswahl, ob eine
Eigentumswohnung oder ein ganzes Objekt gekauft wird. Bei einer
Eigentumswohnung kommen Verwaltung und Rücklage aus dem Hausgeld laut
Wirtschaftsplan. Ein freiwilliges Baujahr schlägt den Satz der
Gebäudeabschreibung vor.

## Einrichtung — Stand 2026-09-11

Fünf Hauptschritte: **Konto · Profil · Objekt · Mieter · Abschluss.** Das
Profil steht seit dem 2026-09-07 vor dem Upload, und der Upload ist seit dem
2026-09-20 kein eigener Punkt mehr, sondern der Weg zum Objekt (ADR 0139).

Der **Upload** ist selbst ein Ablauf in acht Teilschritten
(`app/einrichtung/upload/`):

Der Schritt beginnt mit der **Entscheidung**, ob der Nutzer den Upload will.
„Nein" führt direkt zum Schritt Objekt. Erst nach „Ja" wird der Ablauf sichtbar;
vorher steht keine Liste der kommenden Teilschritte da.

| Teilschritt | Was er tut |
|---|---|
| Mietverträge | Dateien hoch, Station `mietvertrag`. „Weiter" schickt die Station ab und führt zum Prüfen. |
| Prüfen | Je Vertrag das Blatt mit Rahmen neben dem, was gelesen wurde, mit Lesezustand je Angabe und den Befunden (ADR 0091, 0094). „Übernehmen und anlegen" macht daraus Haus, Wohnung und Mietverhältnis. |
| Häuser | Objekte bestätigen oder anlegen — übernommene stehen schon da; der nächste Schritt braucht sie. |
| Abrechnung | Alte Betriebskostenabrechnung, **eine** Ablagefläche für alle Objekte, eine Station. Welches Objekt gemeint ist, schlägt der Server aus der Anschrift vor (ADR 0204). „Weiter" liest die Abrechnungen und führt zu „Übernehmen"; ohne Datei verlässt es den Upload — der Schritt „Rechnungen" ist mit ADR 0198 entfallen. |
| Blätter | Seit dem 2026-09-15 (ADR 0098): je gelesener eigener Abrechnung das Blatt mit Rahmen neben Kopfangaben und Kostenarten, je Kostenart Katalogeintrag und Schlüssel vorbelegt aus der Lesung und berichtigbar. „Blatt übernehmen" speichert es zum Haus — eine Kostenzeile entsteht nie. Die Wohnung ordnet der Vermieter ohne Vorauswahl zu, „Noch nicht zuordnen" ist erlaubt. |
| Umlage | Seit dem 2026-09-15 (ADR 0097, 0107): je Haus die Umlagepraxis aus den übernommenen Blättern, eine Zeile je Kostenart mit vorbelegtem Schlüssel und Herkunft daneben, Katalogwert nur als Knopf, Haken nur bei Auffälligkeit, Begründung Pflicht und leer (Sammelknopf für unauffällige Zeilen). „Praxis bestätigen" speichert je Haus und Jahr; ein zweites Bestätigen berichtigt. |
| Rechnungen | Laufender Zeitraum, ausdrücklich freiwillig und nachholbar. Auch „Später erledigen" schickt ab. |
| Bestätigen | Was hochgeladen wurde und was im Bestand steht. |

**Gelesen wird seit dem 2026-09-11, und zwar auf Anstoß.** Ablegen und Lesen
sind zwei Aufrufe (ADR 0079), und der Server liest ein Blatt erst, wenn seine
Station abgeschickt ist (ADR 0080). Der Weiter-Knopf jeder Ablage-Station tut
deshalb drei Dinge in dieser Reihenfolge: abschicken, die Blätter der Reihe
nach lesen lassen, weitergehen — und zeigt dabei „Wird gelesen … 2 von 5".
Ein nicht lesbares Blatt hält die Seite und nennt sich (`Leseprobleme`); ein
zweiter Druck auf „Weiter" wiederholt nur dieses. Entscheidung des
Projektinhabers vom 2026-09-11: der Knopf wartet, statt im Hintergrund zu
lesen — wer zwölf Verträge ablegt, soll nicht auf der Bestätigen-Seite
ankommen, bevor der Server fertig ist.

Jede Belegzeile trägt ihre Station (`erklaerte_art`) und sagt selbst, ob sie
eine Rechnung ist (`kostenbeleg`, ADR 0078). Die Listen des Uploadstands
werden daraus abgeleitet, nicht mehr gespeichert. Eine Rechnung über die
Belegseite gehört zu keiner Station und wird sofort gelesen.

**Gezeigt wird das Gelesene im Schritt „Prüfen"** (seit dem 2026-09-11,
Issue #40 Stufe 1): je Mietvertrag eine Karte mit den gelesenen Angaben, an
jeder die Lesesicherheit als Marke, darunter die Befunde der Gegenrechnung.
Die Werte kommen fertig vom Server (`vertragsvorschlag`, ADR 0089); die
Schwelle für „klar" zieht die Oberfläche (ADR 0091).

**Seit dem 2026-09-12 liegt das Blatt daneben, und die Karte übernimmt**
(Stufe 2, ADR 0094; Server: ADR 0092). Je Zeile mit Fundstelle ein Rahmen auf
dem Foto — auf einem PDF nur ungefähr, das ist eine Probe (ADR 0094, Offene
Punkte). Unter den Werten wählt
der Vermieter das Haus (vorgeschlagen aus der Anschrift, die der Vertrag
nennt) und die Wohnung; bei einem neuen Haus fragt die Software Heizungsart,
Wirtschaftsjahr, Verbrauchsanteil und Gesamtfläche, weil kein Vertrag sie
nennt. „Übernehmen und anlegen" legt Haus, Wohnung und Mietverhältnis an, die
Kaltmiete als Stufe ab Beginn; der Beleg trägt danach `vom_nutzer_geprueft`.
Wer nicht übernimmt, trägt in „Häuser" und „Mieter" von Hand ein.

Der Schritt **Objekt** lädt seit dem 2026-09-07 vorhandene Objekte, statt mit
einem leeren Formular zu beginnen. Ohne das hätte er die Häuser aus dem
Upload-Teilschritt überschrieben. Er trägt **keinen eigenen Upload-Kasten**
mehr: Unterlagen kommen im Schritt davor herein, je Art. Zwei Kästen für
dieselbe Sache waren eine Dopplung.

## Schritt 5 — Mietverhältnisse, Stand 2026-09-11

Pflicht sind **Vor- und Nachname des Hauptmieters** und der **Beginn**. Dazu
kommen Bezeichnung, Ende und drei Stufenreihen: **Miete**, Vorauszahlung und
Personen. Die Stufen heißen im Knopf „Erhöhung ab einem Stichtag" (Miete),
„Anpassung ab einem Stichtag" (Vorauszahlung) und „Änderung ab einem
Stichtag" (Personen); „Weitere Stufe" sagte nicht, wovon.

Die Miete ist seit dem 2026-09-11 eine Reihe wie die beiden anderen (ADR 0075,
0077, Issue #44). Vorher stand hier ein einzelnes Feld ohne Stichtag, und der
Server machte daraus eine Stufe ab Vertragsbeginn — jedes Speichern einer
Wohnung ebnete die Mietgeschichte ein. Miet- und Vorauszahlungsstufen zeigen
ihr Erfassungsdatum klein darunter; es entscheidet nichts und beantwortet nur,
seit wann die Erhöhung bekannt war. Zwei Stufen derselben Reihe am selben
Stichtag weist das Formular ab, bevor die Datenbank es tut. Mietstufen werden
**nicht** aus dem zuletzt erfassten Mietverhältnis übernommen, auch die
Stichtage nicht: eine Erhöhung gehört zu einem Vertrag, nicht zu einem Haus.

Der Name geht am Verbindungstag in die Tabelle `mieter`, die heute keine
Zugriffsregel hat. Sie kommt mit den Stammdaten-Routen.

## Abschluss und Ankunft der Einrichtung — Stand 2026-09-29

Der letzte Schritt ist eine **Prüfseite** (`app/einrichtung/abschluss/`,
ADR 0217). Je Objekt eine Karte mit den Angaben, mit denen gerechnet wird:
Anschrift, Beginn des Abrechnungsjahres, Abrechnungsprinzip; je Einheit
Wohnfläche und Miteigentumsanteil; je Mietverhältnis Name, Mietzeit,
Vorauszahlung und Personen. Der Rest steht unter „Weitere Angaben".

- **Ändern** an jedem Block startet dort einen Durchgang durch alle folgenden
  Blöcke, eine Karte nach der anderen (`components/aenderungskarte.tsx`).
  „Weiter" speichert nur Geändertes. Stufenreihen bleiben im Mieterschritt.
- **Angaben ansehen:** oben die Zahl, an der Zeile der Grund in Taupe —
  unsicher gelesen, keine Vorauszahlung, beginnt nach heute, Wohnfläche fehlt
  (`ansehen.ts`). Hält nicht auf.
- **Was fehlt**, steht wie bisher als Liste darüber und wird mit den
  Lückenkarten ergänzt (ADR 0207).
- **Mehr als zehn Einheiten** (ADR 0222): zuerst eine Übersicht der Objekte
  mit „N von M geprüft", dann je Objekt die Prüfung mit „Angaben ansehen"
  oben, gekürzt auf das, was die bestätigte Umlagepraxis braucht
  (`bedarf.ts`), ohne „Weitere Angaben". „Dieses Objekt stimmt" führt zum
  nächsten. Abgeschlossen wird erst, wenn alle geprüft sind (vorläufig).
- **„Angaben bestätigen"** schließt die Einrichtung ab und führt nach
  `/einrichtung/angekommen`: das Haus, „Alles eingerichtet.", die nächste
  Frist je Objekt und „Zum Start".

## Übersicht mit Stift in der Anwendung — Stand 2026-09-29

Was der Vermieter angegeben hat, steht als Übersicht; ein Stift je Block
öffnet genau diesen Block als Formular (ADR 0220, 0221). Gebaut auf:

- **Objektseite:** das Objekt und jede Einheit (`components/objekt-uebersicht.tsx`,
  `ObjektFormular` mit `teil`), gespeichert je Block auf dem Bestand.
- **Mietverhältnisse:** jedes für sich, in der Anwendung ohne Lesemarken und
  ohne Knopf unten (`umfang="voll"` in `mietverhaeltnisse-erfassung.tsx`).
- **Einstellungen > Konto:** ein Block; ohne Profil gleich das Formular.
- **Einstellungen > Abrechnung:** Zeilen mit Info-Knopf, ohne Stift.
- **Finanzierung:** Kaufpreis und jedes Darlehen.
- **Rechnung:** erst, wenn sie als geprüft gespeichert ist.

## Prozess-Flows

Die Abläufe sind auf einem Miro-Board dokumentiert — drei Flows: Onboarding,
Rechnungseingang, Abrechnung erstellen. Die Farben im Miro-Board sind reine interne
Ablauf-Notation und haben nichts mit der Frontend-Farbpalette zu tun.
