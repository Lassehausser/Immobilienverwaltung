> **Hinweis zur Kopie:** Dies ist die Arbeitsanweisung des ursprünglichen Teams, unverändert aufbewahrt als Dokumentation. Sie richtet sich nicht an dich. Was heute gilt, steht in `AGENTS.md` im Hauptordner.

# Projektkontext

Nicht-offensichtliche Regeln und Festlegungen für dieses Repository. Alles, was
sich aus dem Code selbst ergibt, steht hier absichtlich nicht.

## Regel 0: Kontextmarke

**Beginne jede Nachricht an den Nutzer mit `Lasse` als erstem Wort.**

Das ist keine Höflichkeitsform, sondern ein Prüfsignal. Es zeigt an, dass diese
Datei geladen ist und noch berücksichtigt wird. Fehlt die Marke, weiß der Nutzer,
dass der Kontext verloren gegangen oder verdichtet wurde, und liest ab dort mit
Misstrauen.

Setze die Marke nie aus Gewohnheit, wenn du die Regeln unten nicht mehr im
Kontext hast. Ein falsches Signal ist schlechter als kein Signal.

## Was das Produkt ist

Hausverwaltungssoftware für private Vermieter, die ihre Objekte selbst
verwalten. Das Ziel ist die Arbeitsumgebung für den selbstverwaltenden
Kleinvermieter, nicht ein Abrechnungswerkzeug.

**Aktueller Umfang: zwei Bereiche.**

**Erstens, die automatisierte Betriebskostenabrechnung.** Der erste Schritt und
weiterhin der Bereich mit dem größten Schmerz. Die Software erstellt sie, der
Vermieter prüft sie, markiert sie ausdrücklich als geprüft und korrekt, und erst
danach geht sie an den Mieter. Diese Freigabe ist ein Pflichtschritt und keine
Bestätigungsabfrage, die man wegklicken kann.

**Zweitens, die Finanzen.** Was ein Haus gekostet hat, was es einbringt, was an
die Bank geht, was übrig bleibt — und die Kennzahlen daraus. Seit dem
2026-09-17 im Umfang. Der Bereich rechnet in `lib/finanzen/`, **neben** und
nicht in `lib/abrechnung/`: er teilt die Kalenderarithmetik und `geld.ts`, keine
Umlageregel.

**Spätere Kandidaten**, nicht in Arbeit, aber im Blick: Vorbereitung der
steuerlichen Unterlagen für den Steuerberater, effizientere Mieterkommunikation,
Vertragsvorlagen.

Folge daraus für Entwurfsentscheidungen: Belegablage, Objekt- und
Mietverhältnisdaten sowie das Freigabemuster sind gemeinsame Grundlage **aller**
Bereiche und werden nicht abrechnungsspezifisch gebaut. Die Umlagelogik ist
dagegen einzweckgebunden. Baue die Abstraktion für die späteren Bereiche noch
nicht, aber verbaue sie auch nicht. → ADR 0111, ersetzt ADR 0002

**Ein weiterer Bereich wird erst eröffnet, wenn eine ausdrückliche Entscheidung
ihn aufnimmt.** Bis zum 2026-09-17 stand hier eine Messung als Schwelle: kein
Bereich außerhalb der Abrechnung, bevor diese an zwei echten Objekten trägt.
Sie ist aufgehoben worden, nachdem der Bereich Finanzen an ihr vorbeigebaut
worden war. Die neue Schwelle ist schwächer und nicht maschinell geprüft — wer
einen dritten Bereich anfängt, schreibt vorher eine ADR. → ADR 0111

## Laufender Schwerpunkt: Testnutzer-Start

Seit dem 2026-10-29 steht eine Liste vor allen anderen: der Meilenstein
„Testnutzer-Start“ auf GitHub und das Board gleichen Namens (Projekt 1 der
Organisation). Rund zehn Vermieter aus Familie und Freundeskreis bekommen ein
Konto, arbeiten online mit ihren eigenen Unterlagen und dürfen danach allein
weitermachen. Was vorher fertig sein muss, hat Lasse Issue für Issue
entschieden.

- **Was ansteht, steht dort.** Vor jeder Arbeit den Meilenstein ansehen. Ein
  Issue außerhalb wird nur auf ausdrücklichen Zuruf angefangen, und dann wird
  gesagt, dass es außerhalb liegt.
- **Ein neuer Befund für den Start kommt an den Meilenstein und aufs Board.**
  Ob er dazugehört, entscheidet Lasse.
- **Die Karte wandert mit dem Stand:** In Bearbeitung, Server fertig, Anzeige
  offen, Nachprüfung, Erledigt. Wie, steht im Skill `issues`, Schritt 6.
  Geschlossen wird weiter erst nach der Nachprüfung (`ABLAUF.md`).

→ **nicht maschinell geprüft.** Die Skills `issues`, `testlauf` und
`nico-allein` tragen den Schritt; dass er getan wird, prüft nichts. Der
Abschnitt fällt weg, wenn der Meilenstein geschlossen ist.

## Harte Regeln

Jede Regel nennt ihre maschinelle Absicherung. Wo keine steht, ist die Regel
unzuverlässig und die Kontextmarke aus Regel 0 ist ihre einzige Sicherung.

1. **Geldbeträge sind Integer in Cent.** Jede Division läuft durch
   `lib/abrechnung/geld.ts`. → ADR 0004. `npm run pruefe:geld` prüft die erste
   Hälfte, also dass `anteil()` und `verteile()` richtig runden. Die zweite
   Hälfte, dass daneben keine Division steht, prüft **nichts**.
2. **`lib/abrechnung/` hat keine Abhängigkeiten.** Keine Imports aus React,
   Supabase, Next, `fs`. Reine Funktionen.
   → ADR noch offen, geprüft durch PostToolUse-Hook sowie pre-commit und CI
   (`scripts/pruefe-harte-regeln.mjs`)
3. **Kein LLM rechnet.** Extraktion und Zuordnung dürfen ein Modell nutzen,
   Umlage, Abgrenzung, HeizkostenV und CO2 nie.
   → ADR noch offen, **nicht maschinell geprüft**
4. **Migrationen sind unveränderlich.** Neue Datei statt Änderung an einer
   bestehenden. Nie über das Supabase-Dashboard.
   → ADR noch offen, geprüft durch PreToolUse-Hook und pre-commit
   (`scripts/pruefe-harte-regeln.mjs`) sowie seit dem 2026-09-22 in der CI
   gegen die Basis der Einreichung (`.github/workflows/pruefe.yml`)
5. **Golden Tests sind bindend.** Weicht ein erwarteter Wert ab, ist das ein
   Fachlogikfehler oder eine neue Entscheidung, nie eine Testanpassung.
   → ADR noch offen, geprüft durch CI und PostToolUse-Hook
6. **RLS auf jeder Tabelle.** Neue Tabelle heißt: Policy und Isolationstest im
   selben Commit, die Policy in der Form aus ADR 0192. → ADR 0010 und ADR 0024,
   geprüft durch `scripts/pruefe-rls.mjs` (pre-commit und CI),
   `tests/isolation.test.ts` (CI und `npm run pruefe`) und seit dem 2026-09-23
   `scripts/schema.mjs --pruefe` gegen die eingespielte Datenbank (CI, ADR 0193)
7. **`package.json` ist freigabepflichtig.** Jede Änderung daran ist eine
   Nutzerentscheidung, auch an den Skripten: erst fragen, mit Zweck in einem
   Satz. Ist die Freigabe erteilt, wird sie beim Commit erklärt:
   `FREIGABE=ja git commit ...`
   → ADR 0005 und ADR 0033, geprüft durch PreToolUse-Hook und pre-commit
   (`scripts/pruefe-harte-regeln.mjs`)
8. **Kein Dokument verlässt das System ohne Freigabe.** Jeder nach außen
   gehende Artefakt durchläuft entwurf, geprüft, versendet. Der Übergang zu
   geprüft ist immer eine Nutzerhandlung. → ADR 0111, ersetzt ADR 0002
9. **Klar gelesen ist fertig, bei jedem Dokument.** Jeder Bildschirm, der ein
   gelesenes Dokument zeigt, folgt den Regeln des Prüfbildschirms des
   Mietvertrags. Klar Gelesenes steht als Zeile mit Haken und Stift und wird
   nicht einzeln bestätigt. Nur Unklares trägt „prüfen“. Ist alles klar, kommt
   eine Erfolgsmeldung statt einer Frage. Ein Häkchen „Geprüft“ gibt es nicht;
   bestätigt wird mit dem Übernehmen. Das gilt auch für jede Dokumentart, die
   später dazukommt. Regel 8 bleibt davon unberührt. → ADR 0306, geprüft durch
   `components/__tests__/klar-gelesen-fertig.test.ts` (CI und `npm run
   pruefe`) für die dort genannten Bildschirme; ein neuer Prüfbildschirm
   gehört in dessen Liste, und dass er dort steht, prüft **nichts**
10. **Jede Meldung hat eine Kennung, und ihr Satz folgt dem Katalog.** Eine
    neue Absage des Servers geht über `absage()` mit einer Kennung aus
    `lib/meldungen.ts`, nicht über `fehler()` mit eigenem Satz. Jeder Satz an
    den Vermieter folgt den Satzregeln und Wörtern aus ADR 0334: höchstens
    zwei Sätze, kein „Bitte“, kein Beruhigungssatz, sagen, wovon die Rede ist,
    Euro statt Cent, Mietanpassung, Vorauszahlung, Dokument, Account,
    Profildaten, Bankkonto, entfernen. → ADR 0334, geprüft durch
    `scripts/pruefe-woerter.mjs` (pre-commit und CI) mit einer Sperrklinke:
    die Stellen vom 2026-10-12 stehen in `scripts/satzregeln-bestand.json` und
    dürfen bleiben, keine darf dazukommen. Dazu `tests/meldungen.test.ts` für
    den Katalog selbst. Knöpfe und das Rot am Feld prüft **nichts**

Wenn eine dieser Regeln für den vorliegenden Fall falsch erscheint, sag das und
warte auf Antwort. Blind befolgen ist schlechter als nachfragen.

## Widerspruch

Enthält eine Anweisung eine fachliche Annahme, die falsch oder unvollständig
erscheint, wird zuerst widersprochen und dann ausgeführt. Das gilt auch dann,
wenn die Anweisung bestimmt formuliert ist, und es gilt für Annahmen über das
Mietrecht, über die Daten und über den Zustand des Repositories.

Zustimmung ohne Prüfung ist keine Hilfe. Bleibt der Nutzer nach dem Widerspruch
bei seiner Anweisung, wird sie vollständig ausgeführt und nicht stillschweigend
verkleinert.

Nicht maschinell geprüft. Aufgenommen am 2026-09-01 aus der Durchsicht der
Sitzungsmitschriften: dieselbe Aufforderung stand dort dreimal, am 2026-08-24
zweimal und am 2026-08-31 erneut.

## Pull Requests

Beim Erstellen einer Pull Request niemals aus dem Gesprächsverlauf zusammenfassen.

Vorgehen in dieser Reihenfolge:
1. git log main..HEAD ausführen, um alle Commits auf diesem Branch zu sehen.
2. git diff main..HEAD ausführen, um den vollständigen Diff zu allen Dateien zu lesen.
3. Titel und Beschreibung ausschließlich auf Basis dieses Diffs schreiben, nicht auf Basis der Erinnerung an das Gespräch.
4. Wenn nur ein einziger Commit existiert, der die gesamte Session abdeckt, den Diff besonders sorgfältig auf alle betroffenen Bereiche prüfen, nicht nur auf den zuletzt bearbeiteten Teil.

Die Beschreibung soll alle inhaltlichen Änderungsblöcke im Diff nennen, auch wenn sie zeitlich früh in der Session lagen.

### Zwei Texte, und nur einer kommt aus dem Diff

Seit dem 2026-09-05 trägt eine Pull Request **zwei** Texte. Die Regel oben gilt
für den zweiten, nicht für den ersten.

**Wirkungsbeschreibung.** Die Absicht: was sich für den Vermieter ändert, was
der Auslöser war, welche Angaben neu abgefragt werden. Sie wird geschrieben,
**ohne in den Diff zu sehen** — am besten vor dem Bauen. Sie ist der Sollwert.

**Änderungsbeschreibung.** Was im Diff steht, aus dem Diff geschrieben, nach dem
Vorgehen oben. Sie ist der Istwert.

Die Prüfung ist der Vergleich der beiden. Ein Text, der aus dem Diff abgeleitet
ist, gibt den Diff wieder und kann ihm nicht widersprechen — und genau dieser
Widerspruch ist gesucht. Wer beide aus derselben Quelle erzeugt, hat zwei
Texte und keine Prüfung.

Vorlage: `.github/PULL_REQUEST_TEMPLATE.md`. Änderungswünsche gehören als Issue
mit der Vorlage `aenderungswunsch.md` ins Repository; was nur im Chat steht, ist
nicht gestellt. → ADR 0053

## Abhängigkeiten

`package.json`, `tsconfig.json` und `supabase/config.toml` sind die einzige
Quelle darüber, was benutzt wird. Sie werden hier nicht gespiegelt, lies sie.

Was hier stehen muss, ist das Gegenteil: was **nicht** dazukommen darf, weil das
aus `package.json` nicht hervorgeht. Vollständige Liste mit Begründung in
ADR 0005. Kurzfassung:

kein ORM, keine Geld-Bibliothek, keine Zustandsverwaltung, keine weitere
UI-Bibliothek neben Tailwind und shadcn/ui, nichts in `lib/abrechnung/`, keine
Supabase-Funktionen jenseits Auth, Storage und RLS.

Automatische Aktualisierungen bleiben aus, solange niemand den Code gegenliest.

## Befehle

```bash
npm run dev
npm run pruefe           # Typen, Tests, Entscheidungskarte, Typaktualität
npm run pruefe:geld      # nur die Rundungs- und Verteilungstests
npm run pruefe:isolation # nur die Mandantentrennung
npx supabase db push     # Migration anwenden
node scripts/karte.mjs   # Entscheidungskarte neu erzeugen
node scripts/konto-zuruecksetzen.mjs --email <adresse>   # Testkonto: Probe; --wirklich nur im eigenen Terminal
node scripts/laeufe.mjs  # archivierte Testlaeufe; Anleitung in docs/testkonto-zuruecksetzen.md
node scripts/ladezeiten.mjs  # Wartezeit je Anfrage, alle Sitzungen von next dev (~/.hausverwaltung/ladezeiten)
```

Diese sieben laufen nicht in `npm run pruefe`, sondern im pre-commit-Hook:

```bash
node scripts/pruefe-harte-regeln.mjs          # Regeln 2, 4 und 7 an der Vormerkung,
                                              # dazu: keine rohen Steuerzeichen
node scripts/pruefe-rls.mjs                   # RLS auf jeder Tabelle der Migrationen
node scripts/adr-unveraendert.mjs             # unveränderliche Abschnitte der ADRs
node scripts/pruefe-keine-erfassungsdaten.mjs # keine Sicherungsdatei im Commit
node scripts/pruefe-woerter.mjs               # ein Wort je Sache im Nutzertext (ADR 0145)
                                              # und die Satzregeln (ADR 0334)
node scripts/pruefe-oberflaeche-rechnet.mjs   # keine eigene Rechnung in der Oberfläche
                                              # (Sperrklinke, Issue #1178)
node scripts/karte.mjs                        # Karte aktuell, nur wenn eine ADR vorgemerkt ist
```

Zusätzlich: die ersten beiden ruft auch der PostToolUse-Hook auf, jeweils für die
eine Datei, die gerade geschrieben wurde. `pruefe-rls.mjs` und
`adr-unveraendert.mjs` laufen außerdem in der CI, `pruefe-harte-regeln.mjs` dort
mit `--alle` über den ganzen Baum. Nur `pruefe-keine-erfassungsdaten.mjs` läuft
nicht in der CI; dort prüft ein eigenes Inline-Skript dasselbe.
`pruefe-woerter.mjs` läuft in beiden: im Hook über die vorgemerkten Dateien,
in der CI mit `--alle` über den ganzen Baum. Ebenso
`pruefe-oberflaeche-rechnet.mjs`.

Nur in der CI, nicht im pre-commit-Hook:

```bash
node scripts/pruefe-stand.mjs   # die messbaren Behauptungen in docs/STAND.md
node scripts/nummern.mjs --baum # keine Nummer zweimal im Baum, auch auf main
npx eslint .                    # Fehler brechen ab, Warnungen nicht
node scripts/schema.mjs --pruefe  # die eingespielte Datenbank gegen ADR 0192
                                  # und gegen `supabase db advisors`
```

Die letzte Zeile braucht eine Datenbank. Lokal geht sie mit `--linked` gegen
die Übungsdatenbank, die den Stand von `main` trägt und nicht den des Zweiges.

Dazu prüft die CI Regel 4 noch einmal selbst, gegen die Basis der Einreichung
statt an der Vormerkung: eine Migration, die auf `main` schon liegt, darf im
Diff nicht geändert, umbenannt oder gelöscht sein. Seit dem 2026-09-22; vorher
hing die Regel allein am lokalen Hook, und der war im Hauptbaum veraltet.

Sie gehört dorthin und nicht an die Vormerkung: eine Momentaufnahme darf
innerhalb eines Zweiges hinterherhinken, aber nicht in dem, was zusammengeführt
wird. Feste Größen brechen ab, bewegliche werden nur gemeldet. → ADR 0041

`--passWithNoTests` ist seit dem 2026-09-01 aus allen Skripten und aus der CI
entfernt, und die beiden Teilskripte nennen Pfade statt Namensfilter. Eine
umbenannte oder gelöschte Testdatei macht die Prüfung damit rot statt grün.
→ ADR 0013

## Wo Kontext liegt

| Anlass | Datei |
|---|---|
| Rechenlogik ändern | `docs/fachwissen/umlage.md`, `docs/entscheidungen/20-fachlogik/` |
| Umlageschlüssel ändern | `docs/fachwissen/verteilerschluessel.md`, `lib/abrechnung/` |
| Anschriften lesen oder vergleichen | `lib/anschrift.ts`, `docs/fachwissen/anschrift.md`, ADR 0228 |
| Schema ändern | `node scripts/schema.mjs <tabelle> --linked` für den heutigen Stand, `docs/schema-README.md` für die Grundregeln, `docs/entscheidungen/10-datenmodell/` |
| Datenzugriff ändern | `docs/entscheidungen/30-sicherheit/` |
| Umfang oder Reihenfolge | `docs/entscheidungen/40-produkt/` |
| Sprache, Datenbank, Abhängigkeiten | `docs/entscheidungen/00-grundlagen/` |
| Tests, Migrationen, Werkzeuge | `docs/entscheidungen/50-betrieb/` |
| Belegerfassung ändern | `lib/beleg/`, `docs/fachwissen/belegarten.md`, ADR 0032 und 0035 bis 0040 |
| Oberfläche ändern | `docs/oberflaeche/`, `docs/entscheidungen/60-oberflaeche/` |
| Meldungen schreiben | `lib/meldungen.ts`, `docs/oberflaeche/meldungskatalog.md`, ADR 0334 |
| Offene Fragen prüfen | `docs/entscheidungen/KARTE.md`, Abschnitt "Offene Fragen" |
| Stand des Ganzen | `docs/STAND.md`, geprüft von `scripts/pruefe-stand.mjs` |
| Testkonto zurücksetzen, alte Läufe auswerten | `docs/testkonto-zuruecksetzen.md`, ADR 0264 und 0265 |

## Die Oberfläche

Seit dem 2026-09-08 liegen Oberfläche und Kern in **einem** Repository. Die
Seiten unter `app/`, die Bausteine unter `components/` und die
Anbindungsschicht `app/anbindung/` sind mit dem Repository
`hausverwaltung-frontend` hereingekommen und gehören nach `.github/CODEOWNERS`
dem, der sie baut.

Für die Arbeit dort gilt zusätzlich `docs/oberflaeche/ARBEITSWEISE.md`:
Sprache im Produkt, Gestaltung, Reihenfolge der Schritte. Wo diese Datei und
jene sich widersprechen, gilt diese — ihre harten Regeln sind maschinell
geprüft, jene ist eine Absprache.

Zwei Dinge daraus, die auch für den Kern gelten:

- **Die Oberfläche rechnet nie.** Jede Zahl kommt vom Server. Das ist Regel 3
  von der anderen Seite gesehen. Genauer, seit dem 2026-10-16 (Lasse, Issue
  #1178): nie eine eigene, zweite Rechnung in der Oberfläche. Eine Funktion
  des Kerns über `lib/rechnen.ts` im Browser zu rufen, bleibt erlaubt.
  → geprüft durch `scripts/pruefe-oberflaeche-rechnet.mjs` (pre-commit und
  CI) mit einer Sperrklinke: Rechenzeichen und Rundung an Geldbeträgen und
  Tagesarithmetik unter `app/` (ohne `app/api/` und den Nachbau
  `app/anbindung/mock.ts`) und `components/`; der
  Bestand vom 2026-10-16 steht in `scripts/oberflaeche-rechnet-bestand.json`
  und darf bleiben, keine Stelle darf dazukommen. Eine Ableitung ohne
  Rechenzeichen (ein Jahr aus einem Datum, „die erste gilt“) und einen
  Betrag, der nicht Cent heißt, prüft **nichts**
- **Keine Seite spricht selbst mit der Datenbank.** Alle gehen über `api()`
  aus `@/app/anbindung`, und dahinter stehen die Routen unter `app/api/`.
  → ADR 0045

## Entscheidungen festhalten

Wird während einer Aufgabe eine Festlegung getroffen, die nicht aus dem Code
hervorgeht: neue ADR nach dem Format in `docs/entscheidungen/README.md` anlegen,
`node scripts/karte.mjs` ausführen, beides in denselben Commit.

An einer bestehenden ADR sind **Kontext, Entscheidung, Begründung und
Verworfene Alternativen unveränderlich**, ebenso `id` und `datum`. Hat sich die
Wahl selbst geändert: neue ADR anlegen, dort `ersetzt` setzen, bei der alten nur
den Status auf `ersetzt` ändern.

Veränderlich ist der **Status**. Fortschreibbar sind **Folgen** und **Offene
Punkte**, jeweils mit eigenem Datum am Zeilenanfang. Ein erledigter offener
Punkt wird dort abgehakt, nicht durch eine neue ADR ersetzt.

Alle weiteren Abschnitte einer offenen Entscheidung (Kandidaten, Warum offen,
Blockiert, Nächster Schritt, Was zu tun ist) beschreiben einen Zustand. Geht die
Entscheidung auf `entschieden`, `ersetzt` oder `verworfen`, werden sie
berichtigt, nicht fortgeschrieben. Eine überholte Zustandsbeschreibung liest
sich sonst wie eine geltende. Eine ADR mit Status `ersetzt` oder `verworfen`
trägt keinen Abschnitt "Blockiert" mehr.
→ geprüft durch `scripts/adr-unveraendert.mjs`, eingehängt im pre-commit-Hook
und in der CI.

**Offene Fragen kommen als Issue, nicht als offene ADR.** Was sich nicht
entscheiden lässt, und jeder Wunsch an den Server, wird ein Issue nach
`aenderungswunsch.md`: das Problem, was der Vermieter davon merkt, was
recherchiert ist, und ein Vorschlag. Die ADR schreibt, wer baut, beim Bauen.
Große Serverthemen bespricht Lasse vorher mit Nico; kleine laufen über die
Freigabe im Voraus (ADR 0387). Die offenen ADRs, die es schon gibt, bleiben.
Eine dokumentierte offene Frage ist ein Ergebnis, kein Mangel.
→ ADR 0418, **nicht maschinell geprüft**

## Rechtliche Grundlagen

Paragraphenverweise sind nicht anwaltlich geprüft. Nie einen Paragraphen aus
dem eigenen Gedächtnis als geprüft eintragen.

Der Prüfstatus wird an zwei Stellen geführt und im Code nicht wiederholt: an der
Fachaussage in `docs/fachwissen/`, und an der Entscheidung über die Felder
`grundlage` und `geprueft`. Was heute ungeprüft ist, listet
`docs/entscheidungen/KARTE.md` im Abschnitt "Rechtlich ungeprüft", jeweils mit
der Rechtsgrundlage. Den abhängigen Code nennt die Entscheidung selbst unter
`betrifft`, in der Karte weiter unten in den Tabellen. → ADR 0034
