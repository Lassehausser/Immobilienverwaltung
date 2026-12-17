# Arbeitsweise an der Oberflaeche

Diese Datei kam mit dem Repository der Oberflaeche herein und hiess dort
`CLAUDE.md`. Sie gilt weiter, aber nur fuer die Arbeit an `app/` und
`components/`. Fuer alles Uebrige gilt `AGENTS.md` im Wurzelverzeichnis; wo
beide etwas sagen, gilt `AGENTS.md`, weil seine harten Regeln maschinell
geprueft werden.

## Sicherheit (nicht verhandelbar)

- Niemals API-Keys, Zugangsdaten oder Inhalte von `.env`-Dateien im Chat ausgeben,
  committen oder in Klartext irgendwo ablegen.
- Niemals Funktionen bauen, die Zahlungen auslösen oder Kontobewegungen verändern
  könnten — uneingeschränkt, auch auf Nachfrage nicht umsetzen. Die gesamte
  Architektur (lizenzierter Open-Banking-Aggregator statt eigener BaFin-Lizenz)
  beruht auf reinem Lesezugriff. Eine Zahlungsfunktion wäre eine grundlegende
  Architektur-Änderung, keine normale Aufgabe, und muss separat mit dem
  Projektinhaber geklärt werden, nicht einfach umgesetzt.
- Nur Read-Access auf Bankkonten. Kein Schreib- oder Zahlungszugriff.
- Keine Zusage zur DSGVO-Konformität der KI-Verarbeitung im UI, solange der
  AV-Vertrag mit dem KI-Anbieter nicht geschlossen ist (Backend-ADR 0036).
- Bei Unsicherheit zu Datenschutz oder Bankdaten: nachfragen statt annehmen.

## Vorrang und Geltung

- **Design: `docs/oberflaeche/designsystem.md` ist die verbindliche Quelle. Bei
  jedem Widerspruch zu dieser Datei gilt das Designsystem.**
- **Es gibt ein Repository.** Die Trennung liegt nicht mehr zwischen zwei
  Klonen, sondern in `.github/CODEOWNERS`: `app/` (ohne `app/api/`),
  `components/`, `public/` und `docs/oberflaeche/` gehoeren der Oberflaeche,
  alles Uebrige dem Gruender. Wer die Grenze in einer Pull Request
  ueberschreitet, braucht eine Freigabe; im eigenen Bereich mergt jeder
  allein. Das prueft der CI-Lauf `zustaendigkeit`.
- Aktueller Scope: ausschließlich Nebenkostenabrechnung. Spätere Bereiche
  (Mieterkommunikation, Handwerker, Preisvergleiche) werden nicht gebaut, aber
  durch Architektur-Entscheidungen auch nicht verbaut.
- Projektstand und Architektur der Oberflaeche: `docs/oberflaeche/projekt.md`.
  Der Datenvertrag zwischen Oberflaeche und Server steht als Typdatei im
  Repository; er wird nicht beschrieben, sondern uebersetzt.

## Arbeitsweise

- Änderungen vorab in einfacher, nicht-technischer Sprache erklären, dann umsetzen.
  Der Projektinhaber kommt aus Sales, nicht aus der Softwareentwicklung.
- Kleine Iterationen statt alles auf einmal — nach jedem Schritt prüfen lassen.
- Vor dem Bauen Annahmen und Design-Tokens kurz zusammenfassen und bestätigen
  lassen, nicht raten.
- Design-Vorgaben als konkrete Werte formulieren (Token, px, ms), nie als Adjektive.
- Nach jeder UI-Änderung aktiv um die visuelle Abnahme im Preview-Pane bitten.
  Ob sich etwas „clean" anfühlt, entscheidet der Projektinhaber — das ist keine
  Selbstauskunft von Claude.
- Technische Aussagen von Kollegen oder Dritten nicht ungeprüft übernehmen,
  sondern am Code nachsehen.
- Vor jeder Abgabe laufen `npm run pruefe`, `npm run lint` und `npm run build`.
  `npm run pruefe` enthaelt den Typlauf und die Tests. Anders als frueher gibt
  es jetzt einen pre-commit-Hook und eine CI, die beides erzwingen; einmal
  `git config core.hooksPath .githooks` je Klon.
- Ein eigenes Abgleichskript gegen einen Nachbarordner gibt es nicht mehr. Der
  Uebersetzer haelt die Typen zusammen, weil beide Seiten im selben Baum
  liegen.
- Echte Logik entsteht ausschließlich in Claude Code. Claude Design liefert nur
  visuelle und interaktive Absicht.
- Neue Abhängigkeiten sind freigabepflichtig. Nicht dazukommen dürfen:
  Zustandsverwaltung, zweite UI-Bibliothek neben Tailwind.
- Keine Seite und keine Komponente importiert `app/anbindung/mock.ts` oder
  `app/anbindung/http.ts` direkt. Alle gehen über `api()` aus
  `@/app/anbindung`; die Auswahl trifft allein `app/anbindung/index.ts` über
  `NEXT_PUBLIC_API_MODUS`.
- Nach jeder wichtigen Entscheidung und jedem korrigierten Fehler: die passende
  Datei aktualisieren — Regel hierher, Design nach
  `docs/oberflaeche/designsystem.md`, Beschreibung nach
  `docs/oberflaeche/projekt.md`. Eine Festlegung, die nicht aus dem Code
  hervorgeht, wird eine Entscheidung unter
  `docs/entscheidungen/60-oberflaeche/`, nach dem Format in
  `docs/entscheidungen/README.md`.

## Womit gebaut wird

**Diese Datei lädt nicht von selbst.** `CLAUDE.md` importiert `AGENTS.md` und
`ABLAUF.md`, sonst nichts; `AGENTS.md` erwähnt diese Datei nur im Fließtext, und
sie selbst erwähnt `designsystem.md` ebenso. Zwei Erwähnungen, kein Import. Wer
an der Oberfläche arbeitet, liest beide zuerst von Hand — das ist kein Ratschlag,
sondern der einzige Weg, auf dem sie in den Kontext kommen. Am 2026-09-22 ist ein
ganzer Tag Gestaltungsarbeit an beiden vorbei gelaufen.

Seit dem 2026-09-22 entsteht die Oberfläche mit zwei externen Werkzeugen. Sie
liefern Vorschläge, nie Regeln. → ADR 0161

| Werkzeug | Was es ist | Wofür |
|---|---|---|
| `ui-ux-pro-max` | Plugin, Version 2.13.0, sieben Skills: `ui-ux-pro-max`, `design`, `design-system`, `ui-styling`, `brand`, `banner-design`, `slides` | Aufbau eines Bildschirms, Zustände, Abstandslogik, Prüfliste vor der Abgabe |
| `21st` | MCP-Server, dazu sieben Skills: `21st-ui-explore`, `21st-ui-build`, `21st-ui-review`, `21st-registry`, `21st-design-sync`, `21st-ai`, `21st-cli-use` | Vorlagen für Bausteine, die es hier noch nicht gibt |

**Das Designsystem gewinnt, immer.** Beide Werkzeuge bringen eigene Paletten,
Schriftpaarungen und Stilvorgaben mit — das Plugin nennt 192 Paletten und 74
Schriftpaarungen. Keine davon gilt hier. Verbindlich ist
`docs/oberflaeche/designsystem.md`; die Zahlenwerte stehen einmal in
`app/globals.css` im `@theme`-Block und nirgends sonst. Ein Vorschlag, der einen
Hex-Code, eine Schriftfamilie oder eine Dauer mitbringt, wird auf die
vorhandenen Variablen umgeschrieben, bevor er in den Baum kommt.

**Kein fremder Baustein wird übernommen, er wird nachgebaut.** Der Grund steht in
`package.json`: unter `dependencies` stehen `next`, `react`, `react-dom`,
`@supabase/supabase-js`, `@mistralai/mistralai`, `@xmldom/xmldom`, `heic-decode`
und `sharp` — **keine einzige UI-Bibliothek**. Kein shadcn/ui, kein Radix, kein
Lucide, keine Animationsbibliothek. Die Icons sind von Hand gezeichnet und liegen
zusammen in `components/icons.tsx`; „Lucide" im Designsystem nennt die Form, nicht
ein Paket.

Eine eingefügte Vorlage schleppt ihre Abhängigkeiten mit, und `package.json` ist
freigabepflichtig (`AGENTS.md`, Regel 7). Eine Vorlage ist deshalb eine Vorlage:
gelesen, verstanden, mit unseren Variablen und ohne neues Paket nachgebaut. Ist
ein Paket wirklich nötig, wird vorher gefragt, mit Zweck in einem Satz.

**Reihenfolge, jedes Mal:**

1. `designsystem.md` und diese Datei lesen. Sie laden nicht von selbst.
2. Annahmen und die betroffenen Variablen zusammenfassen und bestätigen lassen.
3. Bauen. Kleine Schritte, nicht alles auf einmal.
4. Um die Abnahme im Browser bitten. Ob es trägt, entscheidet der
   Projektinhaber.
5. Nachziehen: Regel hierher, Gestaltung nach `designsystem.md`, Beschreibung
   nach `projekt.md`. Eine Festlegung, die nicht aus dem Code hervorgeht, wird
   eine Entscheidung unter `docs/entscheidungen/60-oberflaeche/`.

Schritt 5 ist der, der ausfällt. Am 2026-09-21 wurde `designsystem.md`
umgeschrieben und `projekt.md` nicht angefasst; drei Sätze im Designsystem
widersprachen danach dem Code. **Was nicht nachgezogen ist, gilt beim nächsten
Mal als Regel.**

## Sprache im Produkt

- Deutsch, Ansprache „Sie". Seit dem 2026-09-19 entschieden (ADR 0120, ersetzt
  ADR 0118): der Vermieter wird auf jedem Bildschirm gesiezt, der Mieter in
  jedem Schreiben, das in seinem Namen hinausgeht. **Die Grenze ist der
  Absender, nicht der Ort im Code** — ein Satz, der auf einem Bildschirm steht,
  aber später im Brief landet, folgt dem Brief. Wo die dritte Person trägt, ist
  sie der Anrede vorzuziehen: „Die Bestätigung muss zurückgenommen sein, bevor
  der Beleg entfernt werden kann."
- Ruhig, sachlich, knapp. Kurze Hauptsätze. Keine Werbesprache, keine
  Ausrufezeichen, keine Superlative, keine Emoji.
- Aktive Verben statt generischer Labels: „Abrechnung erstellen" statt „Absenden",
  „Bankkonto verbinden" statt „Hinzufügen". „Abbrechen" bleibt „Abbrechen".
- Statusformulierungen in Kleinschreibung, keine Warnrufe: „zugeordnet",
  „Zuordnung prüfen", „Beleg fehlt", „verbunden".
- Hinweistexte nennen die Zahl und die Handlung: „3 Buchungen prüfen — die
  automatische Zuordnung ist bei diesen Buchungen unsicher."
- Fehlertexte sagen, was gilt, nicht was der Nutzer falsch gemacht hat:
  „Nummer ist bereits vergeben."
  **Ausnahme seit dem 2026-09-19: Zustimmung und Einwilligung beim Konto.**
  Dort bittet die Meldung und nennt die Folge — „Bitte akzeptieren Sie die AGB.
  Ohne sie können wir kein Konto anlegen." Wortlaut des Projektinhabers. Der
  Unterschied zum Rest: bei einem leeren Feld gibt es eine Tatsache zu nennen,
  bei einer fehlenden Einwilligung nur die Bedingung selbst, und die klingt als
  bloße Feststellung schroff. Es ist zugleich die einzige Stelle, an der die
  Software „wir" sagt.
- **Knöpfe an Meldungen** (ADR 0334, Punkt 5, Lasse am 2026-10-10): ein oder
  zwei Wörter, „Wiederholen" statt „Noch einmal versuchen" oder „Erneut
  versuchen". Ein Knopf steht nur, wenn
  - die Lösung auf einem anderen Bildschirm liegt (dann ein Verweis dorthin),
  - die Meldung eine Frage ist (dann sind die Antworten die Knöpfe), oder
  - es sonst nichts zu drücken gibt (eine Seite, die nicht geladen hat).

  Sonst steht die Meldung rot am Feld, mit Satz; scheitert das Speichern,
  steht der Satz neben dem vorhandenen Knopf. **Rot nie ohne Satz.**

  **„Wiederholen" fällt nur weg, wenn der Server `voruebergehend: false`
  meldet**, ein neuer Versuch also nicht hilft. Bei `true`, bei `null`, ohne
  das Feld und ohne Antwort (`netz_nicht_erreichbar`, ein 504 ohne Rumpf)
  bleibt er: gerade dort hilft ein neuer Versuch. Regel des Projektinhabers
  vom 2026-10-12, von Lasse in #983 angenommen; gelesen wird es mit
  `wiederholbar()` aus `app/anbindung/meldung.ts`.

  **Ausnahme: eine Seite, die nicht geladen hat und keinen anderen Weg
  bietet, behält „Wiederholen“ immer**, auch bei `false` — sonst gibt es
  nichts zu drücken, und genau dafür ist der Knopf da (dritter Fall oben).
  Kein anderer Weg heißt: „Weiter“ ist gesperrt oder tut ohne den geladenen
  Stand nichts, „Zurück“ zählt nicht. **Ein „Weiter“, das die Aufgabe der
  Seite überspringt, zählt auch nicht**: auf den Prüfseiten der Mietverträge
  und der Abrechnung und bei der Umlagepraxis ginge es ohne Nachfrage an den
  hochgeladenen Dokumenten vorbei, die nur nicht geladen sind. So bleibt
  „Wiederholen“ heute an jedem Ladefehler der Einrichtung stehen: auf der
  Startseite, bei Objekt und Objekten, bei den Mietverhältnissen, beim
  Abschluss, auf den Stationen Mietverträge und Abrechnung, ihren beiden
  Prüfseiten und bei der Umlagepraxis. `wiederholbar()` entscheidet dort nur
  über den Satz: bei `false` passt „gerade“ nicht mehr, er steht dann ohne
  (Startseite). Wegfallen darf der Knopf erst an einer Stelle mit einem
  echten anderen Weg.

  Die Farbe einer Absage soll der Stufe ihrer Kennung im Katalog folgen
  (`lib/meldungen.ts`, ADR 0307): was zur Kenntnis ist, steht neutral und
  nicht rot. Gelesen mit `hinweisartVon()` aus `app/anbindung/meldung.ts`.
  **Heute gilt das erst an einer Stelle**, der Prüfung eines Schreibens
  (`components/anpassungspruefung.tsx`). Die übrigen Seiten zeigen eine
  Absage weiter in ihrer eigenen Farbe und kommen nach und nach dazu
  (ADR 0334, Folgen: „Die Oberfläche wertet die Kennungen nach und nach
  aus“).

  Das prüft keine Maschine.
- **Ein Wort je Sache.** Verbindliche Wortliste seit dem 2026-09-20 (ADR 0145):

  | Sache | Wort | nicht mehr |
  |---|---|---|
  | das Gebäude | **Objekt** | Haus, Gebäude, Immobilie |
  | die vermietete Fläche darin | **Einheit** | Wohnung |
  | der Schlüssel, nach dem verteilt wird | **Verteilerschlüssel** | Umlageschlüssel |
  | die Miete ohne Kosten | **Kaltmiete** | Grundmiete, Nettomiete |
  | die umzulegenden Kosten | **Betriebskosten** | Nebenkosten |
  | die Menschen in der Einheit | **Personen** | Bewohner |
  | eine hochgeladene eigene Abrechnung | **Abrechnung** | Blatt, Blätter |
  | jedes andere hochgeladene Dokument, im Nutzertext | **Dokument** | Blatt, Blätter |

  Zwei Ausnahmen: der **Seitentitel im Browser** heißt weiter
  „Nebenkostenabrechnung" — das ist ein Name, kein Fachbegriff. (Navigation
  und Einrichtung zeigen seit dem 2026-10-14 die Wortmarke Tectum, ADR 0366.)
  Und Zusammensetzungen bleiben, wo das Wort ein anderes ist: Hausnummer, Hausmeister, Hausbank, Wohnfläche,
  Wohngebäude, Nutzungsart „Wohnen". Eine Wohnfläche heißt nicht
  „Einheitsfläche".

  **Maschinell geprüft** seit dem 2026-09-21: `scripts/pruefe-woerter.mjs`
  läuft im pre-commit über die vorgemerkten Dateien und in der CI über den
  ganzen Baum. Sie liest den Syntaxbaum und sieht nur Zeichenketten und
  JSX-Text — Kommentare und Bezeichner darf jeder nennen, wie er will. Bleibt
  ein Wort mit Absicht stehen, gehört es mit Grund in `AUSNAHMEN` im Skript.

  **„Blatt" ist seit dem 2026-09-23 maschinell geprüft**, und die Prüfung
  reicht seither auch über `lib/server`: dessen Sätze gehen genauso beim
  Vermieter auf den Bildschirm (Issues #309 und #303). Seit dem 2026-10-16
  auch über `lib/beleg`, dessen Feldliste die Sätze hinter „Benötigt für:“
  trägt (#1153). Das Muster kennt die
  Bedeutung nicht und nennt deshalb beide Wörter; welches gilt, sagt die
  Tabelle.

- Deutsches Zahlenformat: `1.240,00`, Währung als `EUR` nachgestellt, Flächen als
  `72,50 m²`, Datum als `04.03.2026`.
- Über Bankdaten nüchtern und ohne Beschwichtigung: „Die Software liest
  Kontobewegungen über einen lizenzierten Open-Banking-Anbieter. Zahlungen können
  nicht ausgelöst werden."
- Einheiten heißen „Einheit 1", „Einheit 2" — nicht „WE 01".
- **Ein Platzhalter im Feld ist ein Beispielwert, und er muss als Beispiel zu
  erkennen sein.** Zwei Wege dorthin, und die Wahl hängt am Wert selbst:
  - **Ein Wort kann es selbst sagen**, dann sagt es das ohne Vorrede:
    „Musterstraße", „Musterstadt", „Musterfrau", „HRB 12345",
    „name@beispiel.de". Kein „z. B." davor — zwei solche Felder nebeneinander
    trügen die Vorrede sonst zweimal, direkt dort, wo gleich getippt wird.
  - **Eine nackte Zahl kann es nicht.** „12", „12345", „1978", „72,50" sehen
    aus wie ein Wert, den jemand schon eingetragen hat. Sie bekommen deshalb
    „z. B." davor: „z. B. 12", „z. B. 12345".
  Keine Vorrede bekommt, was gar kein Beispiel ist, sondern die Form zeigt: die
  „0,00" eines Geldfeldes, das auch wirklich null sein darf.
  → ADR 0162, Rückmeldungen des Projektinhabers vom 2026-09-22
