---
id: 0334
titel: Jede Meldung hat eine Kennung, und ihr Satz steht einmal im Katalog
status: entschieden
datum: 2026-10-10
bereich: oberflaeche
betrifft:
  - app/texte/
  - app/anbindung/http.ts
  - lib/server/supabase.ts
  - lib/rueckfragen.ts
  - lib/beleg/pruefung.ts
  - lib/anschrift.ts
  - scripts/pruefe-woerter.mjs
  - docs/oberflaeche/meldungskatalog.md
grundlage: []
verwandt: [0049, 0120, 0145, 0265, 0306, 0307]
ersetzt:
geprueft: entfaellt
---

## Kontext

Am 2026-10-10 wurden alle Meldungen der Anwendung gesammelt, die ein Vermieter
als Satz liest, wenn etwas fehlt, schiefgeht, zu prüfen ist oder erledigt
wurde (Stand `main` 0e312f90). Ergebnis:

- **1.377 Meldungen** sind am Bildschirm zu sehen, 298 weitere stehen im Code
  und erscheinen nie oder nur bei einem Programmfehler.
- **585 davon kommen als fertiger Satz vom Server** und werden unverändert
  angezeigt.
- **1.041 Meldungen gehen auf 185 Ursachen zurück**, im Schnitt gut fünf
  Fassungen für dasselbe Problem. „Konnte nicht geladen werden“ stand in 41
  Fassungen auf 30 Seiten, nur sechs davon mit einem Weg.
- **83 Ursachen erscheinen in mehr als einer Stufe**, dieselbe Lage also
  einmal rot, einmal als Prüfmarke, einmal neutral.
- Rund 30 Serversätze schreiben ae, oe, ue statt ä, ö, ü; zwei duzen; 25
  nennen Feldnamen, Cent oder „JJJJ-MM-TT“.

ADR 0307 regelt Form und Stufe einer Meldung, nicht, dass dieselbe Ursache
überall denselben Satz trägt. ADR 0049 hat die Sätze der Hindernisse in die
Oberfläche geholt und alle anderen Stellen ausdrücklich offen gelassen. Die
Codes der Absagen (`fehler(code, satz)` in `lib/server/supabase.ts`) sind
Fehlerklassen: `angaben_unvollstaendig` steht für Dutzende verschiedener
Lagen, die sich nur am Satz unterscheiden. Die Oberfläche kann deshalb den
Weg zu einer Meldung nicht sicher wählen; in #798 (Notiz 36) standen unter
einem Mangel vier Verweise, drei ohne Bezug. Die Wortprüfung aus ADR 0145
liest `app/`, `components/` und `lib/server/`, nicht den Rechenkern, die
Belegprüfung und den Anschriftsvergleich, und dort stehen die Sätze ohne
Umlaute.

Eine Recherche (Nielsen Norman Group, GOV.UK Design System, Carbon,
Atlassian, Microsoft, SAP Fiori, German UPA; dazu Vercel, GitLab, Elastic,
PostgreSQL, Mirakl, Baymard; RFC 9457, Stripe) ergab: ADR 0307 deckt sich im
Kern mit dem, was alle empfehlen. Was dort fehlt, ist das Verwalten: eine
Meldung je Ursache, eine stabile Kennung vom Server, feste Satzmuster je
Fehlerart, derselbe Satz an jeder Stelle.

Lasse hat am 2026-10-10 die zehn größten Ursachen durchgesehen und Vorgaben
gemacht, danach Vorschläge für die übrigen 173 Ursachen gelesen (bis Nummer
86 im Einzelnen): „Das sieht für mich gut aus. Das können wir gerne so
übernehmen.“ Zum Weg über eine Kennung und einen gemeinsamen Katalog: „ja,
schreib das so auf und fang an.“

## Entscheidung

**1. Jede Meldung hat eine Kennung je Ursache.** Nicht je Fehlerklasse,
sondern je Lage, die der Vermieter unterscheiden muss. Der Server meldet die
Kennung, die Werte, die im Satz vorkommen (Objekt, Betrag, Datum), und, wo es
eines gibt, das Feld.

**2. Der Satz steht einmal, im Katalog.** Eine Katalogdatei ordnet jeder
Kennung ihren Satz, ihre Stufe nach ADR 0307 und ihren Weg zu. Server und
Oberfläche lesen dieselbe Datei; keine Stelle schreibt einen eigenen Satz. Der
Katalog gehört der Oberfläche (ADR 0049): den Wortlaut ändert, wer die
Oberfläche baut.

**3. Bis eine Stelle umgestellt ist, schickt der Server den Katalogsatz mit.**
Die Oberfläche darf ihn zeigen. So sieht der Vermieter den neuen Wortlaut,
bevor jede Seite die Kennung auswertet, und nichts bricht, wenn eine Kennung
neu ist.

**4. Satzregeln** (Lasse, 2026-10-10), zusätzlich zu ADR 0307:

- Höchstens zwei Sätze, am liebsten einer.
- Keine Beruhigungssätze („Ihre Eingabe ist noch da.“, „Es ist nichts
  verloren gegangen.“). Das Verhalten dahinter bleibt: was eingetragen war,
  verschwindet bei einem Fehler nicht.
- Immer benennen, wovon die Rede ist: „Das Mietende liegt vor dem
  Mietbeginn“, nicht „Das Ende liegt vor dem Beginn“.
- „Für ‹Objekt› ist noch kein Mietverhältnis angelegt“, nicht „In ‹Objekt›“.
- Kein „Bitte“, kein „Leider“, nicht „ungültig“ oder „falsch“, keine
  Begründung der Programmlogik, Beträge in Euro und nie in Cent.
- Weicht Gelesenes vom Eingetragenen ab: die Frage als Satz, die Abweichung
  als kleine Gegenüberstellung „Auf dem Dokument | Eingetragen“ darunter.

**5. Knöpfe** (Lasse, 2026-10-10): ein oder zwei Wörter („Wiederholen“ statt
„Noch einmal versuchen“), und nur, wenn

- die Lösung auf einem anderen Bildschirm liegt (dann ein Verweis dorthin),
- die Meldung eine Frage ist (dann sind die Antworten die Knöpfe), oder
- es sonst nichts zu drücken gibt (eine Seite, die nicht geladen hat).

Sonst steht die Meldung rot am Feld, mit Satz; scheitert das Speichern, steht
der Satz neben dem vorhandenen Knopf. Rot nie ohne Satz.

**6. Wörter** (Lasse, 2026-10-10), zusätzlich zur Liste aus ADR 0145:

| Sache | Wort | Nicht |
|---|---|---|
| was hochgeladen wird | **Dokument**; ist die Art sicher: Rechnung, Mietvertrag, Abrechnung, Schreiben. **Datei** nur beim Hochladen selbst | Beleg, Blatt, Unterlage |
| das Papier des Vertrags | **Mietvertrag** | |
| der Eintrag in der Software | **Mietverhältnis** | |
| die Änderung der Miete | **Mietanpassung** | Mieterhöhung |
| die Anmeldung | **Account** | Konto |
| Name und Anschrift des Vermieters | **Profildaten** | Profil, Konto |
| das Konto, auf das Mieter zahlen | **Bankkonto** | Konto für Zahlungen |

Dazu, wo die Meldungen es bisher uneinheitlich hielten: Vorauszahlung (nicht
Abschlag), Position für die Zeile einer Rechnung, Beginn (nicht Anfang),
entfernen (nicht löschen).

**7. Nachvollziehbar bleibt es über das Protokoll.** Jede Absage wird nach
ADR 0265 mit Kennung, Feld, Werten und, bei einem Systemfehler, der rohen
Ursache vermerkt. Der allgemeine Satz am Bildschirm nimmt dem, der den Fehler
sucht, nichts weg; die Kennung je Ursache macht den Vermerk genauer als
heute.

## Begründung

**Die Kennung ist der Kern, nicht der Ort des Satzes.** Rot am Feld, ein
Knopf genau dorthin, wo etwas fehlt, und dieselbe Stufe für dieselbe Lage
setzen voraus, dass die Oberfläche den Fall erkennt. Aus einem fertigen Satz
kann sie das nur raten.

**Ein gemeinsamer Katalog statt Satz nur in der Oberfläche.** Das übliche
Argument für „der Server schickt nur Codes“ sind mehrere Sprachen; die gibt es
hier nicht. Die fünf Fassungen je Ursache sind entstanden, weil jede Stelle
ihren Satz selbst geschrieben hat, auf beiden Seiten. Server und Oberfläche
liegen in einem Repository; eine Datei, die beide lesen, beseitigt die
Ursache, ohne den Pflegeaufwand zu verdoppeln.

**Der Ersatzsatz entkoppelt die beiden Hälften.** Ohne ihn müssten Server und
Oberfläche jede Stelle im selben Zug umstellen. Mit ihm kann jede Seite für
sich folgen.

**Die Regeln sind Lasses**, aus der Durchsicht vom 2026-10-10, und sie
stimmen mit den Quellen überein (keine Schuld, konkret, kurz, ein Weg nur wo
nötig). Die Wörter hat Lasse gewählt; „Account“ ist das einzige englische
Wort, gewählt im Wissen um ADR 0145.

## Verworfene Alternativen

**Der Server schickt nur Codes, die Sätze stehen allein in der Oberfläche.**
Die Lehrbuchlösung (RFC 9457, Stripe). Hier doppelter Aufwand: jede neue
Ursache bräuchte eine Änderung auf beiden Seiten, bevor der Vermieter einen
Satz sieht, und eine Kennung ohne Text bliebe leer.

**Der Server behält seine Sätze, nur im neuen Wortlaut.** Am wenigsten
Arbeit. Verworfen, weil die Oberfläche dann weiter raten muss, welcher Fall
vorliegt, und weil der nächste neue Satz wieder eine eigene Fassung wäre.

**Ein Werkzeug für Produkttexte** (Tolgee, Crowdin, Lokalise, Ditto). Lohnt
sich nach den Vergleichen erst mit Übersetzern oder vielen Schreibenden; für
zwei Personen und eine Sprache nicht, und es wäre eine neue Abhängigkeit
(ADR 0005).

**Jede Meldung einzeln durch Lasse abnehmen lassen.** Für 1.377 Meldungen zu
viel Zeit. Die Ursachen, die Muster je Fehlerart und die Regeln decken das
meiste ab; was im Betrieb nicht trägt, wird dann nachgezogen.

## Folgen

- Die Vorschläge für die 185 Ursachen stehen in
  `docs/oberflaeche/meldungskatalog.md`. Sie sind der Ausgangspunkt für die
  Katalogdatei und für Nicos Umbau; die 336 Meldungen ohne Dopplung stehen
  dort als Liste und werden beim Umbau nach den Regeln oben formuliert.
- Die Wortprüfung (`scripts/pruefe-woerter.mjs`) liest künftig jede Datei mit
  Sätzen für den Vermieter, auch unter `lib/`, und prüft zusätzlich Umlaute,
  Du-Form und Feldnamen.
- Die Absagen unter `lib/server/` und die Sätze in `lib/rueckfragen.ts`,
  `lib/beleg/pruefung.ts` und `lib/anschrift.ts` bekommen bündelweise
  Kennungen; Tests, die heute den Wortlaut prüfen, ändern sich mit. Golden
  Tests sind nicht betroffen, sie prüfen Rechenwerte.
- Die Oberfläche wertet die Kennungen nach und nach aus und setzt Stufe, Feld
  und Weg danach.
- 2026-10-10: Der Katalog liegt in `lib/meldungen.ts` und gehört nach
  `CODEOWNERS` beiden. Der Server schickt mit #978 und #979 je Absage
  `kennung` und `werte` (über `absage()`), bei Mängellisten zusätzlich
  `maengel_mit_kennung` mit Feld, und bei einem Systemfehler
  `voruebergehend`: true, false oder null.
- 2026-10-10: Golden Tests waren doch betroffen: drei prüften den Wortlaut von
  Absagen mit. Lasse am 2026-10-10: „ja, Golden-Wortlaut anpassen“. Der
  Wortlaut einer Meldung darf sich in einem Golden Test ändern, ein Betrag nie.
- 2026-10-12: Die Regeln aus Punkt 4 und 6 und die Pflicht zur Kennung sind
  maschinell geprüft, mit einer Sperrklinke: `scripts/pruefe-woerter.mjs`
  zählt je Datei „Bitte“, „Leider“, „ungültig“, „noch einmal versuchen“,
  Beruhigungssätze, die abgelösten Wörter der Tabelle, Cent,
  „JJJJ-MM-TT“, Feldnamen und Absagen mit eigenem Satz. Die 488 Stellen
  vom 2026-10-12 stehen in `scripts/satzregeln-bestand.json` und dürfen
  bleiben; keine darf dazukommen. Die Knopfregeln aus Punkt 5 prüft nichts.
  AGENTS.md führt das als Regel 10.

## Offene Punkte

- [x] 2026-10-10: Wo die Katalogdatei liegt. `lib/` importiert nichts aus
  `app/`, die Datei muss also so liegen, dass der Server sie lesen kann, und
  nach `CODEOWNERS` der Oberfläche gehören. Erledigt: `lib/meldungen.ts`,
  in `CODEOWNERS` bei beiden.
- Ob Systemfehler eine kurze Vorgangsnummer zeigen, die der Vermieter
  weitergeben kann, damit sich der Vorfall im Protokoll finden lässt. Das
  Protokoll vermerkt heute nur Absagen über die Schnittstelle mit Anmeldung;
  Befunde und Rückfragen sind keine Absagen, ihre Ursache steht in den Daten
  des Dokuments.
- [x] 2026-10-10: Ob ein Systemfehler „Wiederholen“ zeigt, entscheidet künftig
  der Server mit: er meldet, ob ein neuer Versuch helfen kann (#798, Befund
  B4). Serverseitig erledigt mit `voruebergehend` (#979); die Oberfläche
  wertet es noch nicht aus.
