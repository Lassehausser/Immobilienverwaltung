# Stand

Momentaufnahme des Repositories, von Hand geschrieben.
Grundlage ist `main` bei `a21cd805` vom 2026-11-16, 13:09 Uhr UTC, nach dem
Zusammenführen von #1748 — die übernommene Rechnung fliegt zur Mitteilung.
Nachgezogen sind die Zahl der Entscheidungen auf 505 (ADR 0506 mit #1752,
ADR 0507 mit #1753, ADR 0508 und 0509 mit #1764, ADR 0510 mit #1763; auf 507 mit ADR 0511 mit #1788 und
ADR 0512 mit #1790; auf 509 mit
ADR 0513 und 0514 auf dem Zweig `paket3-adr-0513-0514`, #1746 und #1740; auf 510 mit ADR 0516 mit #1726; auf 511 mit ADR 0517 mit #1745; auf 512 mit ADR 0519 mit #1718; auf 513 mit ADR 0520 mit #1747; auf 514 mit ADR 0525 mit #1744; auf 517 mit ADR 0522 und 0523 mit #1742 und ADR 0524 mit #1777), die der ungeprüften Rechtsgrundlagen auf 91 (auf `main` vor ADR 0519 schon 90, hier standen 89), die der
Migrationen auf 150 (0161 mit #1763, 0162 mit #1718) und die der Routen auf 122 (`PUT
/api/belege/[id]/ganzes-haus` mit #1754, `ZUGANG.ganzesHausSetzen`; `POST
/api/objekte/[id]/abrechnung/[jahr]/bisheriger-betrag` mit #1718,
`ZUGANG.bisherigerBetragBeantworten`; auf 123 mit
`/api/belege/[id]/grenzfrage` mit #1777, `ZUGANG.belegGrenzfragen` und `belegGrenzfrageBeantworten`); alles
Übrige ist der Stand bei `a21cd805`.
**Dieser Commit ist zugleich die Spitze von `main`**, und er ist eine Stunde
alt. Das ist das vierte Mal in der Geschichte dieser Datei, dass der
Bezugscommit die Spitze ist.

Diese Fassung **ersetzt die vom 2026-11-09 vollständig.** Jene beschrieb
`557bdf6f`; unter ihrem geprüften Block und in ihrem Abschnitt „Datenmodell"
standen am Ende **siebenunddreißig Nachträge**, und ihr Bezugscommit liegt
**337 Commits** hinter der Spitze. Nichts davon steht hier
noch als Anhang. Was heute gilt, ist in den Fließtext des passenden Abschnitts
eingearbeitet; was nur den Weg einer Zahl beschrieb, bleibt in der Historie.
Eine Momentaufnahme wird ersetzt, nicht geflickt (ADR 0041).

**Jede Aussage hier ist am 2026-11-16 gemessen**, am genannten Commit. Wo etwas
aus dem Repository **nicht** prüfbar ist — die Supabase-Projekteinstellungen,
der Ledger der gehosteten Datenbank, die Geheimnisse bei GitHub —, steht das
ausdrücklich dabei.

**Sie ist in einer Cloud-Sitzung geschrieben, ohne Zugangsdaten zur
Übungsdatenbank und ohne Zugang zur gehosteten Supabase-Instanz.** Was deshalb
nicht laufen konnte, steht in Abschnitt 2 als nicht geprüft. **Keine Zahl ist
aus der ersetzten Fassung übernommen**; wo ein Vergleichswert steht, ist er am
alten Bezugscommit `557bdf6f` selbst neu ausgezählt. Dabei ist **eine Angabe
jener Fassung widerlegt** worden und sind **zwei ihrer nächsten Schritte**
inzwischen getan:

- Sie schrieb, „Konto anlegen" sei **weiterhin eine Attrappe** und zu
  entscheiden, ob der Knopf auszublenden sei. Er ist gegen den Server längst
  ausgeblendet: `app/anmeldung/page.tsx` zeigt den Block „Noch kein Konto?"
  nur, wo `nurImNachbau("kontoAnlegen")` falsch ist — Commit `d324adc9` vom
  **2026-11-02**, also schon vor ihrem eigenen Bezugscommit (ADR 0453, #705).
- Sie führte als nächsten Schritt, **`zod` zu heben**. Das Lockfile trägt die
  Fassung seit dem 2026-11-11; was daraus folgt, steht unter „Werkzeugkette".
- Sie schrieb, `lauf-sichern.mjs` sei **nicht** um `--read-only` ergänzt. Das
  gilt seit dem 2026-11-16, 04:11 Uhr UTC nicht mehr (#1711).

**Der Klon dieser Sitzung war flach** (194 Commits statt 4152). Jede Zahl aus
der Geschichte wäre damit falsch gewesen; erst `git fetch --unshallow` hat die
Grundlage hergestellt. Es ist die **siebte** Fassung in Folge, die das
festhält — an allen vierzehn Fassungen vor dieser nachgezählt; die ersetzte
zählte sich hier als die fünfte und war die sechste.
Wer die Zahlen unten nachrechnet, prüft es zuerst:
`git rev-parse --is-shallow-repository` muss `false` sagen.

**Sie ist nur einmal ausgezählt worden**: der Zweig ist von `origin/main`
abgezweigt, `main` stand während des Schreibens still, und `STAND.md` kam nicht
als Konflikt zurück. Das ist jetzt viermal in Folge so, und es ist der Zustand,
den ADR 0041 im offenen Punkt über die beweglichen Zähler meint.

**Diese Datei ist nicht erzeugt.** Ihr Wert ist das Urteil, und ein Urteil lässt
sich nicht ableiten. Geprüft werden nur ihre **messbaren Behauptungen**, siehe
den Block unten und ADR 0041. Was daneben in Prosa steht, veraltet, ohne dass
jemand es merkt. Wer diese Datei liest, prüft zuerst, ob der genannte Commit
noch in der Geschichte liegt:

```bash
git merge-base --is-ancestor a21cd805 HEAD && echo drin || echo NICHT DRIN
```

Sie liegt bewusst nicht unter `docs/entscheidungen/` und ist deshalb nicht
append-only.

## Was hier messbar behauptet wird

`scripts/pruefe-stand.mjs` hält jede dieser Zahlen gegen das Repository. Zehn
sind fest und brechen ab, zwei sind beweglich und werden nur gemeldet.
`testdateien` und `testfaelle_geschrieben` zählen mit eigenem Muster
ausschließlich `lib/` und `tests/` — den Kern, nicht die Oberfläche; das ist
Absicht und steht so in `vitest.config.ts`. Vitest führt mehr aus, siehe
Abschnitt 1, „Tests".

```stand
migrationen: 150
skripte: 36
tabellen: 57
tabellen_mit_regel: 53
entscheidungen: 517
entscheidungen_offen: 5
abhaengigkeiten: 10
testdateien: 319
testfaelle_geschrieben: 7383
api_routen: 123
seiten: 54
supabase_ausserhalb_der_tests: 3
```

**Sechs der zehn festen Größen bewegt gewöhnlich jede Einreichung**:
Migrationen, Entscheidungen, Seiten, Routen, Skripte, Tabellen. Gegenüber
`557bdf6f` haben sich **vier** von ihnen bewegt — Migrationen 138 auf 148,
Entscheidungen 463 auf 502, Routen 111 auf 121, Skripte 34 auf 35. **Seiten und
Tabellen stehen still**: 54 und 57, dieselben wie vor einer Woche, und das ist
bei siebenunddreißig neuen Entscheidungen bemerkenswert — die Arbeit dieser
Woche liegt in den Bausteinen und am Server, nicht in neuen Bildschirmen und
nicht im Schema. Der offene Punkt an ADR 0041 steht unverändert da: ob diese
sechs beweglich werden, ist am 2026-09-22 besprochen und seither nicht
entschieden — **fünfundfünfzig Tage**; es wäre eine ADR gegen einen Teil von
0041.

---

## 1. Was existiert

### Werkzeugkette

4152 Commits vom 2026-08-06 bis zum 2026-11-16, davon 1763 Merge-Commits. In
erster Elternlinie sind es 1187 Zusammenführungen, 1180 davon seit dem
2026-09-07.

| Bestandteil | Stand |
|---|---|
| TypeScript 5.9.3 `strict`, Next.js 16.4.2, React 19.2.8 | benutzt |
| `@supabase/supabase-js` 2.112.2 | drei Dateien in `lib/server/` (`supabase.ts`, `anmeldung.ts`, `sitzung.ts`), vierzig Testdateien, acht Skripte |
| `@mistralai/mistralai` 2.6.4 | `lib/server/modell.ts`, dazu die zwei Messskripte; maschinell auf diese drei Orte begrenzt, ADR 0036 und 0400 |
| `@xmldom/xmldom` 0.9.12 | `lib/beleg/erechnung.ts`, ADR 0039 |
| `heic-decode` 2.1.0, `sharp` 0.35.5, `@hyzyla/pdfium` 2.1.13 | `lib/server/anzeige.ts` und `blatt.ts`: jedes Blatt wird ein Bild je Seite, ADR 0187 |
| `pdfmake` 0.3.11 | `lib/server/pdf.ts` und `lib/ausgang/betriebskostenabrechnung.ts`: das PDF der Betriebskostenabrechnung, PDF/A mit der Schrift Commissioner aus `lib/server/schrift/`, ADR 0244 |
| Vitest 4.1.12 | 729 Testdateien in drei Gruppen; das Ergebnis des heutigen Laufs steht in Abschnitt 2 |
| Tailwind 4.3.3, ESLint 9.39.5 mit den Regeln des React-Compilers | benutzt; ESLint läuft in der CI, Fehler brechen ab |
| shadcn/ui | weiterhin nicht vorhanden, `components/ui/` gibt es nicht — heute nachgesehen |

Zehn Abhängigkeiten produktiv, neun in `devDependencies`, 538 Einträge im
Lockfile, 439 Pakete installiert. Die Negativliste aus ADR 0005 ist
eingehalten: kein ORM, keine Geld-Bibliothek, keine Zustandsverwaltung, keine
zweite UI-Bibliothek.

**`package.json` ist in dieser Woche angefasst worden, nach zwei stillen
Wochen**, und es ist die freigabepflichtige Datei aus Regel 7. Commit
`e09ae0dd` vom 2026-11-10 hängt ihr einen Block `overrides` an, der
`minimatch` unter `@typescript-eslint/typescript-estree` auf 11.0.1 zwingt
(Dependabot-Meldung `GHSA-g3hv-75wg-m249`). **Die Commit-Nachricht nennt die
Freigabe: „Freigabe: Nico, 2026-11-10"** — nicht Lasse, dem die Datei nach
`.github/CODEOWNERS` gehört. Ob der Commit mit `FREIGABE=ja` gesetzt wurde,
lässt sich aus der Geschichte nicht lesen; der Hook prüft es nur beim Setzen.

**`npm audit` meldet heute keinen Befund.** Vor einer Woche waren es neun,
einer davon hoch und produktiv (`zod` 4.4.3 über `@mistralai/mistralai`).
Beides ist aus dem Baum: das Lockfile zieht `zod` auf 4.6.6 (Einreichung
#1638, 2026-11-11) und `minimatch` auf 11.0.1. `npm audit --omit=dev` meldet
ebenfalls nichts. Der Schritt „Bekannte Luecken in ausgelieferten Paketen" in
der CI warnt damit nicht mehr; dass er bei einem Treffer **nur** warnt
(`::warning`) und den Haken grün lässt, ist unverändert und bleibt zu
entscheiden.

**Das Issue dazu ist offen.** #1502 nennt `zod` 4.4.3 und ist seit dem
2026-11-02 nicht angefasst worden, obwohl die Lücke seit dem 11.11. nicht mehr
im Baum steht. Es trägt keinen Meilenstein. Das ist derselbe Fall wie bei
#1529 unten: die Arbeit ist getan, die Karte liegt offen.

**Und ein Werkzeug hat sich unter der Hand bewegt:** `npx supabase` holt in
dieser Sitzung **3.1.0** und schreibt dazu „`--linked` is deprecated and will
be removed in v4. Use `--remote` instead". Die CI nagelt die CLI auf 2.117.0
fest (`supabase/setup-cli` in `pruefe.yml`), örtlich tut das niemand —
`ABLAUF.md`, `AGENTS.md` und die Skripte rufen durchweg `--linked`. Heute ist
es eine Warnung. Mit v4 ist es ein Abbruch in jedem Skript, das die Datenbank
anfasst.

### Rechenkern

`lib/abrechnung/` ohne Abhängigkeiten aus React, Supabase, Next oder `fs`,
**2450 Zeilen** in fünf Dateien: `abrechnung.ts` (1203), `zeit.ts` (587),
`umlage.ts` (296), `geld.ts` (203) und `zusammenfassen.ts` (161).

**Am Rechenkern ist in dieser Woche mehr geändert worden als in den vier
Wochen davor zusammen, und es sind zwei Commits vom 2026-11-12, beide
belegt:**

- `9ee7eec3` („Abrechnung und Objekt") und `6a5bf823` („Vertrag und
  Vorauszahlung, Server") bringen `abrechnung.ts` 188 Zeilen mehr, `umlage.ts`
  neun und `zeit.ts` vierzehn. Dahinter stehen ADR 0487 (eine Einheit ohne
  Anschluss an die Zentralheizung fällt aus der Verteilung, die
  angeschlossenen tragen sie) und die Folgen an ADR 0025 und 0026 (Leerstand,
  Rundung und Übriges trägt der Vermieter, #1563).
- Daneben stehen **drei neue Testdateien** in `lib/abrechnung/__tests__/`:
  `zentralanlage.test.ts` (250 Zeilen), `beim-vermieter.test.ts` (159) und
  `nicht-umgelegt.test.ts` (75). Der Ordner führt damit dreizehn Dateien mit
  240 geschriebenen Fällen.
- **`geld.ts` ist unberührt**, und die Golden Tests sind es auch.

Daneben stehen weiterhin **zwei** reine Module auf derselben Ebene:

- `lib/finanzen/` (2525 Zeilen in vier Dateien, ADR 0109 und 0349):
  `kennzahlen.ts` (1281), `kaufbewertung.ts` (588), `mieteingang.ts` (407) und
  `kaufbewertung-vorgaben.ts` (249). **In dieser Woche ist hier keine Zeile
  geändert worden** — der Diff gegen `557bdf6f` nennt unter `lib/finanzen/`
  keine Datei. Nach der Woche, die `mieteingang.ts` brachte, steht der Bereich
  wieder still.
- `lib/ausgang/` (1345 Zeilen in zwei Dateien, ADR 0244 und 0246): die
  Beschreibung des PDF als reine Funktion. `betriebskostenabrechnung.ts`
  (1019) und `angaben.ts` (326); neunzehn Zeilen geändert, keine Datei dazu.

**Maschinell abgesichert ist davon nur `lib/abrechnung/`.** Regel 2 in
`AGENTS.md` nennt diesen einen Ordner, und in `scripts/pruefe-harte-regeln.mjs`
nennt die Konstante `RECHENKERN` genau `^lib/abrechnung/`. Heute nachgesehen:
`lib/finanzen/` importiert ausschließlich aus `lib/abrechnung/` und aus sich
selbst, `lib/ausgang/` nur aus `lib/` selbst — beide sind rein, und nichts hält
sie dabei. Die Lücke steht seit dem 12.10. und hält jetzt **3870 Zeilen**.

Weitere reine Module ohne Netz auf der obersten Ebene von `lib/` — **71
Dateien, 37544 Zeilen**, vor einer Woche 65 und 33961. **Sechs sind neu und
keine entfallen:** `zweite-quelle.ts` (283, ADR 0492), `vertragsklausel.ts`
(245), `umlagevereinbarung.ts` (168, ADR 0433), `suche.ts` (156, #1610),
`heizung-im-vertrag.ts` (153, ADR 0487) und `zentralanlage.ts` (95, ADR 0487).
Zwei bestimmen weiter das Bild: `lib/vertrag.ts` (10806) und die erzeugte
`lib/database.types.ts` (3686). Die größten daneben: `meldungen.ts` (2011),
`anschrift.ts` (1812), `rueckfragen.ts` (1593), `belegvorbelegung.ts` (1523),
`mietanpassung.ts` (1361), `schluesselvorlage.ts` (821), `abfluss.ts` (747),
`lesezustand.ts` (719), `modell.ts` (694), `doppelerfassung.ts` (563),
`betragsherkunft.ts` (548), `belegentwurf.ts` (506), `vertragsordnung.ts`
(498), `umlagepruefung.ts` (395), `rechnen.ts` (388).

`lib/rechnen.ts` ist die Stelle, an der der Kern im Browser gerufen wird, und
sie hat in dieser Woche zwei Durchreichen dazubekommen: `gesamtmieteGehtAuf`
aus `lib/beleg/summenprobe.ts` (die Summenprobe des Mietvertrags am
eingetippten Wert, #1649) und `beurteile` aus `lib/beleg/bildguete.ts` (die
Bildgüte einer Aufnahme vor dem Hochladen, ADR 0057, #1648). Das ist genau der
Weg, den „die Oberfläche rechnet nie" offenlässt: nicht eine zweite Rechnung
im Browser, sondern eine Funktion des Kerns, im Browser gerufen.

`lib/vertrag.ts` wächst um 859 Zeilen (9947 auf 10806) und hält jede Route
gegen den Dateibaum (`tests/vertrag.test.ts`, ADR 0063). `ZUGANG` führt darin
**156 Einträge** mit **123 verschiedenen Mustern** — die 123 sind genau die
Routendateien, und die Differenz zu 156 sind die Pfade, die mehr als eine
Methode tragen. Neu darin steht auch `klickereignisOhnePasswort`, die Browser
und Server mit derselben Funktion entscheiden lässt, was aus der Klickspur
herausfällt (#1548, siehe „Anmeldung").

### Belegweg

`lib/beleg/`, rein und ohne Netz, **23184 Zeilen in fünfundvierzig Dateien**
(vor einer Woche: 21235 in vierzig).

Die größten zehn:

| Datei | Zeilen | Inhalt |
|---|---|---|
| `pruefung.ts` | 4637 | die Gegenrechnung: prüft nach, was das Modell gelesen hat; fünfstufiger Befund, ADR 0155 |
| `verankerung.ts` | 1938 | wo auf dem Blatt der gelesene Wert steht, und wie sicher dort |
| `zusammenfuegen.ts` | 1670 | welche Blätter eines gelesenen Stapels ein Dokument bilden, ADR 0278 |
| `wiedererkennung.ts` | 1523 | welche vorhandene Wohnung ein Mietvertrag meint, ADR 0213 über 0285 zu 0294 |
| `vertragsangaben.ts` | 1150 | Gegenproben am gelesenen Mietvertrag, ohne Modell |
| `gruppierung.ts` | 991 | welche Aufnahmen zu einem Dokument gehören, ADR 0115 |
| `verarbeitung.ts` | 797 | die Kette bis zum geprüften Vorschlag, an einer Stelle |
| `zuordnung.ts` | 741 | welches Objekt und welche Einheit ein Dokument meint |
| `feldverzeichnis.ts` | 733 | was auf einem Blatt stehen muss, damit es taugt |
| `praxis.ts` | 614 | aus den Blättern eines Hauses eine Praxis und aus Widersprüchen ein Befund, ADR 0098 |

**Fünf Dateien sind neu, keine entfallen**, und sie nennen die Linie dieser
Woche genauer als jede Zusammenfassung: `summenprobe.ts` (286, geht die Summe
des Vertrags auf), `zeilen.ts` (261, die Zeilen einer Rechnung),
`lesetakt.ts` (200, wie viel zugleich gelesen wird, ADR 0489),
`ohne-betrag.ts` (63, eine Rechnung, die ohne jeden Betrag zurückkommt, ADR
0497) und `befundtext.ts` (25). Der Zuwachs daneben liegt in `zusammenfuegen.ts`
(+226) und `vertragsangaben.ts` (+138).

**Der Belegweg ist in dieser Woche der Bereich mit den meisten
Entscheidungen**: von den siebenunddreißig neuen gehören dreizehn der
Fachlogik, und sie beantworten alle dieselbe Frage auf verschiedene Weise —
was steht auf dem Blatt, und wann ist es klar genug, um ohne „prüfen"
übernommen zu werden (0484, 0486, 0492, 0495, 0496, 0497).

### Schlüsselraum

`lib/server/` trägt den Code, der einen Schlüssel oder einen Datenbank-Client
hält: **56494 Zeilen in einhundertsechzehn `.ts`-Dateien**, davon
einhundertvierzehn Quelldateien und zwei Typdeklarationen
(`heic-decode.d.ts`, `pdfmake.d.ts`), dazu eine `.mjs`-Datei. Vor einer Woche
waren es 52211 Zeilen in einhundertfünf. Er bleibt mit Abstand der größte Teil
des Baums.

Die größten zehn:

| Datei | Zeilen | Inhalt |
|---|---|---|
| `eigene-abrechnung.ts` | 4536 | die eigene Betriebskostenabrechnung als Vorschlag und Praxis, ADR 0098 |
| `belege.ts` | 3636 | nimmt eine Datei an: erst ablegen, dann lesen; benennt sie (0150, 0277) |
| `mietanpassung.ts` | 2960 | eine gelesene Mietanpassung wird zur Stufe (0119) |
| `bestaetigen.ts` | 2881 | prüft und schreibt, was der Nutzer bestätigt hat (0146) |
| `stammdaten.ts` | 2832 | Objekte, Wohnungen, Mietverhältnisse als Baum; Mieter als Liste (0142) |
| `vertragsvorschlag.ts` | 2707 | aus einem gelesenen Vertrag ein Vorschlag, ADR 0089 |
| `abrechnung.ts` | 2530 | liest Zeilen und ruft den unveränderten Rechenkern; hält an der Bestätigung an (0136) |
| `uebernahme.ts` | 2227 | aus dem bestätigten Vorschlag Bestand (0285, 0294) |
| `pruefung.ts` | 1693 | Schritt Prüfen und Schritt Kosten, Soll gegen Ist |
| `zusammenfuegen.ts` | 1321 | welche Blätter ein Dokument bilden, am Bestand |

**Elf Quelldateien sind neu und eine `.mjs`**: `stapel-zuordnen.ts` (662,
ADR 0481), `zentralheizung.ts` (342, ADR 0487), `vormerkung.ts` (266),
`umlagevereinbarung.ts` (254, ADR 0433), `lesetakt.ts` (239, ADR 0489),
`umlegbarkeit.ts` (181, ADR 0495), `aufrichten.ts` (189, ADR 0490),
`selbst-gewaehlt.ts` (96), `ablage.ts` (65, ADR 0480), `suche.ts` (43, #1610),
`plz-tabelle.ts` (30) und `anzeige-pdf.mjs` (85).

Vier maschinelle Prüfungen halten die Grenze: `process.env` nur hier, die
Oberfläche importiert nicht unmittelbar aus `lib/server/`, `lib/beleg/` oder
`lib/abrechnung/`, Dateien unter `app/api/` importieren ausschließlich aus
`lib/server/` und `next/` (ADR 0045) — und Modellaufrufe stehen nur an drei
Orten (ADR 0400, siehe „Regeln ohne ADR" in Abschnitt 3).
`node scripts/pruefe-harte-regeln.mjs --alle` läuft heute grün.

`SUPABASE_SERVICE_ROLE_KEY` steht in **acht** Skripten, in fünfunddreißig
Testdateien, in `.github/workflows/pruefe.yml`, in `.env.example`, in zwei
weiteren Dokumentdateien unter `docs/` sowie in dieser hier, in ADR 0046, in
ADR 0463 und in `.claude/skills/testlauf/scripts/lauf-sichern.mjs` — in
**keiner** Datei unter `app/` oder `lib/`. Das achte Skript ist
`pruefe-harte-regeln.mjs`, das den Namen als Suchmuster führt und ihn nicht
benutzt. **Seit dieser Woche ist das nicht mehr nur Zustand, sondern
entschieden**: ADR 0463 („kein Dienstschlüssel im Code der Anwendung") ist mit
der Sicherheitsdurchsicht hereingekommen.

### Anmeldung

Jede Person meldet sich mit ihrer eigenen Adresse und ihrem eigenen Passwort an
(ADR 0067): `POST /api/anmeldung` reicht beides an Supabase weiter, das Token
gehört dem Menschen, die Zugriffsregeln aus ADR 0010 trennen zwei Personen ohne
eine zusätzliche Zeile. `POST /api/anmeldung/erneuern` ersetzt eine abgelaufene
Anmeldung; was sie ausweist, ist ein Erneuerungsschein, einmal gültig.
`POST /api/abmeldung` widerruft genau diese Sitzung am Server (`local`), nicht
die auf anderen Geräten. `app/passwort-setzen/` trägt den Weg zu einem ersten
Passwort mit dem Link des Betreibers (ADR 0452, #699).

**Hier ist in dieser Woche genau ein Befund behoben worden, und es ist der
unangenehmste der Sicherheitsdurchsicht.** #1548: die Klickspur zeichnete das
Passwort auf, sobald „Passwort anzeigen" eingeschaltet war — erkannt wurde ein
Passwortfeld allein am Typ des Felds, und der ist dann `text`. Seit dem
2026-11-04 gilt ein Feld auch dann als Passwortfeld, wenn der Baustein es so
markiert, wenn der Browser es an `autocomplete` kennt oder wenn seine
Beschriftung ein Passwort nennt; Browser und Server prüfen mit derselben
Funktion. Die Folge steht mit Datum an ADR 0441, und das Issue ist
geschlossen.

**Was offen blieb, bleibt offen**, und dreierlei davon ist heute nachgesehen:

- **„Passwort vergessen" ist nicht gebaut und soll es nicht sein.**
  `app/anmeldung/page.tsx` sagt im Kommentar, wer sein Passwort vergessen hat,
  bekomme einen neuen Link von Hand (ADR 0452 Punkt 5); auf der Seite steht
  dazu ein Satz. Eine Seite dafür gibt es nicht.
- **Ein Passwortwechsel gibt es nicht.** Keine Route, kein Baustein, kein Text
  nennt einen.
- **Das Token liegt weiter im `localStorage`** (`app/anbindung/http.ts:309`),
  nicht in einem `httpOnly`-Cookie. Die Datei sagt das an zwei Stellen selbst.

**#1444 — der Server prüft das Anmeldezeichen selbst, ADR 0451, gemessene
einundzwanzig Prozent der Serverzeit je Anfrage — ist weiter offen**, am
Meilenstein. **#1549 (ein einzelnes Konto kann den Server für alle anhalten)
ist offen, obwohl ADR 0464 dazu entschieden ist**: die Entscheidung ist mit der
Sicherheitsdurchsicht hereingekommen, die Karte nicht geschlossen.

`supabase/config.toml` trägt unverändert `enable_signup = false` und
`minimum_password_length = 10`, dazu unter `[auth.email]` das `enable_signup =
true`, das bleiben **muss**, weil die CLI den Schalter als „Anmeldung per
E-Mail an" liest. Der Vorgang vom 2026-10-21 und 2026-10-22 steht als Kommentar
in der Datei und wird hier nicht verdoppelt.

**Konten entstehen nur auf Einladung**, und das steht nicht nur im Skript,
sondern in der Datenbank: `scripts/lege-person-an.mjs` setzt
`app_metadata.eingeladen`, was nur der Dienstschlüssel schreiben kann, und
Migration 0137 verlangt diese Kennzeichnung für das **Anlegen** der Profilzeile
(ADR 0396 Punkt 1). **Die Selbstregistrierung am Supabase-Dienst ist aus** —
das ist keine Messung dieser Sitzung, sondern eine Lesung von Lasse am
2026-10-18 an `/auth/v1/settings`, festgehalten in den Folgen von ADR 0008 und
ADR 0067. **Offen bleibt die Mindestlänge des Passworts im Dashboard der
Übungsdatenbank**; im Dashboard der Tester gibt es sie noch nicht, weil es
diese Datenbank noch nicht gibt — siehe „Betrieb".

**Die Inhaltsrichtlinie wird seit dem 2026-10-22 durchgesetzt.**
`next.config.ts` setzt die Kopfzeile `Content-Security-Policy`; was sie erlaubt
und wofür, steht in der Datei und wird hier nicht verdoppelt. `npm run dev` ist
`next dev -H 127.0.0.1`.

### Protokoll

Eine Tabelle `protokoll`, eine Zeile je Handlung (ADR 0068, Migration 0026),
geschrieben über `vermerke()` in `lib/server/protokoll.ts`.
**Einhundertsechs Handlungen** (vor einer Woche: 97), **neunundneunzig
Dateien** unter `app/api/` und `lib/server/` rufen `vermerke()` (91).

Die Zugriffsregel erlaubt `select` und `insert` und sonst nichts — kein
`update`, kein `delete`, auch nicht für den Eigentümer der Zeile.
`tests/isolation.test.ts` sichert das; örtlich ist er heute nicht gelaufen, in
der CI auf diesem Commit schon, siehe Abschnitt 2.

Gelesen wird die Tabelle von `scripts/protokoll.mjs` als Zeitleiste und von
`scripts/laeufe.mjs`; **in der Anwendung angezeigt wird sie nirgends** — heute
nachgesehen, keine Datei unter `app/` außerhalb von `app/api/` und keine unter
`components/` nennt sie.

**Sechs Tabellen schreiben mit, und keine ist in der Anwendung zu sehen**:
`protokoll` (0068, Migration 0026), `verlauf` (0265, 0084), `entfernung`
(0330, 0107), `leseverbrauch` (0397, 0138), `klickspur` (0441, 0148) und
`feedback` (0442, 0149). Die Zahl ist gegenüber der Vorwoche unverändert, und
in dieser Woche ist keine Tabelle dazugekommen.

**Zwei von den sechs haben überhaupt keinen Leseweg** — `entfernung` und
`leseverbrauch`; kein Skript nennt sie. Für `protokoll` und `verlauf` gibt es
je zwei Skripte, für `feedback` eines (`scripts/feedback.mjs`), **und für die
Klickspur gibt es einen, nur keinen eigenen**: dasselbe Skript liest mit
`--mit-spur` die Spur bis zu der Rückmeldung, an der sie hängt
(`feedback.mjs`, `lte('folge', …)`). Eine Spur ohne Rückmeldung bleibt damit
unerreichbar.

### Anwendung

**Einhundertzwanzig API-Routen**, alle Durchreichen ohne eigene Entscheidung
(vor einer Woche: 111). **Neun sind dazugekommen, keine entfallen**, und jede
Zuschreibung hier steht im Kopfkommentar der Routendatei selbst:

| Route | Wofür | Quelle |
|---|---|---|
| `POST /api/belege/stapel-zuordnen` | die Rechnungen eines Stapels aus „Objekt anlegen" ihrem Objekt zuordnen, sobald jeder Mietvertrag entschieden ist | ADR 0481, #1585 |
| `GET /api/suche` | die kleine Suche der Zentrale über Mieter, Einheiten und Objekte, nur lesend | #1610 Punkt 5 |
| `PUT /api/belege/[id]/ablage` | ein Dokument ohne Wirkung beim Mietverhältnis ablegen, oder die Ablage zurücknehmen | ADR 0480 Punkt 6, #1609 |
| `PUT /api/belege/[id]/drehung` | die Drehung einer Seite nach ihrem Inhalt setzen, der Notweg zum Knopf „Drehen" | ADR 0490 Punkt 5, #1648 Teil C |
| `POST /api/belege/[id]/selbst-tragen` | „Reparatur, trage ich selbst": Instandhaltung, nicht umlagefähig | ADR 0495 Punkt 7 |
| `POST /api/belege/[id]/vertragsfrage` | die Antwort auf die Vertragsfrage an einer Position; ob die Frage gestellt ist, rechnet der Server nach | ADR 0495 Punkt 4 |
| `PUT /api/mietverhaeltnisse/[id]/therme-wartung` | Wartung und Schornsteinfeger der eigenen Therme, je Mietverhältnis | ADR 0487, #1651 |
| `POST /api/mietverhaeltnisse/[id]/umlage` | die Antworten auf das Hindernis `umlage_nicht_vereinbart`, ganz oder gar nicht | ADR 0433 |
| `GET` und `PUT /api/mietverhaeltnisse/[id]/umlagevereinbarung` | was der Mietvertrag zur Umlage vereinbart, lesen und von Hand setzen | ADR 0433 |

Welche es gibt, steht in `lib/vertrag.ts` und wird von `tests/vertrag.test.ts`
gegen den Dateibaum gehalten, in beide Richtungen (ADR 0063). Jede Absage hat
dieselbe Form, `{ ok: false, code, meldung, feld? }`. Die Beschreibungen stehen
in den Kopfkommentaren der Routendateien selbst: `app/api/` ist für diese Liste
die Quelle, nicht diese Datei.

**Sechs bestehende Routendateien sind geändert worden**, nach
dreiundvierzig in der Vorwoche: Versand, Belege, drei Schritte der Einrichtung
und die Prüfung je Objekt und Jahr. Die Vorwoche war hier der Abbau der freien
Absagen über alle Routen; diese Woche hat an den Routen fast nichts geändert
und stattdessen neun dazugelegt.

### Oberfläche

**Vierundfünfzig Seiten, dieselben wie vor einer Woche**: **dreiunddreißig**
unter `app/(anwendung)/` und **vierzehn** unter `app/einrichtung/` (darunter
sieben unter `app/einrichtung/upload/`), dazu Startseite, Anmeldung, AGB,
Datenschutz, die alte Erfassungsmaske, `app/vorschau/tour-film/` und
`app/passwort-setzen/`. **Achtzehn von ihnen sind geändert worden, keine ist
dazugekommen und keine entfallen** — das erste Mal seit Wochen, dass die Zahl
der Seiten stillsteht.

Die Arbeit liegt stattdessen in den Bausteinen: **einhundertsechsundvierzig
Bausteine** unter `components/` und vierzig Hilfsdateien ohne eigene Ansicht,
daneben `components/tour/` (vier `.ts`, ein `.tsx`) und
`components/onboarding/` (ein `.tsx`). Vor einer Woche waren es 136 und 36.
**Die vierzehn neuen sind alle aus dieser Woche, keiner ist entfallen**,
Zuordnung am Kopfkommentar der Datei belegt:

| Baustein | Zeilen | Wofür |
|---|---|---|
| `kostenfragen.tsx` | 820 | die Fragen zu einer Kostenposition an einer Stelle, ADR 0495 |
| `bankkontowahl.tsx` | 167 | auf welches Bankkonto die Mieter zahlen, #1568, Folge an ADR 0369 |
| `suche-zentrale.tsx` | 165 | die kleine Suche der Zentrale, #1610 Punkt 5 |
| `bildguete-messen.ts` | 96 | die Bildgüte einer Aufnahme im Browser, beim Auswählen, ADR 0057, #1648 Teil A |
| `vertragslage.tsx` | 89 | umlegbar laut Mietvertrag, an einer Position der Rechnung, ADR 0482, #1604 |
| `ablage-mietverhaeltnis.tsx` | 88 | ein Dokument ohne Wirkung beim Mietverhältnis ablegen, ADR 0480 Punkt 6, #1609 |
| `wann-bezahlt.tsx` | 78 | wann eine Rechnung bezahlt wurde, zwei Hinweise des Servers, ADR 0355 |
| `umlage-laut-vertrag.tsx` | 77 | die Umlage in der Rangfolge des Vertrags, #1394 Punkt 4, ADR 0433 |
| `mieteingaenge.tsx` | 73 | die Mieteingänge, angebunden, #1539, ADR 0458 und 0466 |
| `umlage-vereinbarung-feld.tsx` | 69 | was der Mietvertrag zur Umlage vereinbart, am Mietverhältnis, ADR 0433, #1394 Punkt 3 |
| `objekt-waehlen.tsx` | 61 | das Objekt eines Dokuments ohne Umweg wählen, ADR 0504 Punkt 5, #1721 |
| `befunde-am-getippten.ts` | 58 | Hinweise zu Gesamtmiete und Kaution am eingetippten Wert, #1649 Punkt 1 |
| `lese-warten.ts` | 57 | warten, bis der Server fertig gelesen hat — mit einem Ende |
| `flug.ts` | 57 | die übernommene Rechnung fliegt zur Mitteilung oben rechts, ADR 0505, #1724 |

Zwei davon stehen für die Arbeitsweise dieses Baums: `befunde-am-getippten.ts`
nennt im Kopf Lasses Satz vom 2026-11-10 („900 € statt gelesener 500 €
eingetippt → Hinweise zu Gesamtmiete und Kaution verschwinden"), und
`lese-warten.ts` nennt, was es ersetzt — bis zum 2026-11-10 fragte „Objekt
anlegen" alle 2,5 Sekunden **ohne Ende** nach dem offenen Stapel.

**Das Produkt heißt Tectum** (ADR 0366); die Wortmarke ist die Dachlinie, und
`scripts/pruefe-woerter.mjs` hält den Namen mit.

Die Textschicht `app/texte/` ist auf **vierzig Dateien mit 2358 Zeilen**
gewachsen (vor einer Woche: 35 und 2045). Sie bleibt ohne eigene Entscheidung
und deckt Wunsch #283 nicht ab: die Befundsätze der Belegprüfung schreibt
weiterhin der Kern, der Wunsch steht seit dem 2026-09-21 offen.

**Regel 10 ist am Server abgearbeitet und in der Oberfläche nicht.** Drei
Zahlen dazu, alle heute gemessen:

- `lib/meldungen.ts` führt **243 Kennungen** (vor einer Woche: 195) —
  achtundvierzig mehr, und keine entfallen. Die Datei selbst wächst um 368
  Zeilen auf 2011 (Vorwoche: 399 Zeilen Zuwachs) und steht damit auf Platz
  drei der Dateien ohne Netz.
- Die Sperrklinke `scripts/satzregeln-bestand.json` hält unverändert **141
  Stellen in 50 Dateien**, davon 131 in 43 Dateien in der Oberfläche und 10 in
  7 Dateien am Server.
- `node scripts/pruefe-woerter.mjs --alle` meldet heute **drei Stellen weniger
  als im Bestand**. Vor einer Woche saß der Bestand eng an (keine Stelle
  weniger). Es ist also nichts dazugekommen und ein wenig abgegangen, ohne
  dass jemand die Sperrklinke nachgezogen hat.

**Regel 10 in `AGENTS.md` ist damit weiter falsch, und die Datei ist in dieser
Woche nicht angefasst worden**: sie sagt, in `satzregeln-bestand.json` stünden
„die Stellen vom 2026-10-12", und dort stehen die vom 2026-11-04. Siehe
Abschnitt 3.

Daneben steht `docs/oberflaeche/meldungskatalog.md` (3219 Zeilen, 185
Ursachenkennungen von U1 bis U185, ADR 0334). **Sein Kopf nennt als Stand des
Codes `main` 0e312f90 vom 2026-10-10 — 1979 Commits zurück**; die
Zeilenangaben darin sind damit nicht belastbar, was die Datei selbst einräumt.
Vor einer Woche waren es 1642, davor 1428: der Abstand wächst mit jedem Tag, an
dem niemand den Kopf nachzieht.

Die Einrichtung hat fünf Schritte — Konto, Profil, Objekt, Mieter, Abschluss
(`SCHRITTE` in `components/fortschritt.tsx`, ADR 0140). Der Upload ist kein
eigener Punkt, sondern der Weg zum Objekt. Der Abschluss ist eine Prüfseite,
und `angekommen/` kommt danach; sie zeigt seit ADR 0382 und 0386 einen Film und
fragt dann „Bereit für eine Tour?". Die Tour spricht seit ADR 0405 mit
sechsundzwanzig vorab aufgenommenen Tonspuren unter `public/tour/stimme/`.

Die Oberfläche steht auf Marineblau mit Glaskarten vor einem bewegten Schein
(ADR 0225 und 0238), das Designsystem steht über den Werkzeugen (0161), und
jede Seite folgt fünf Formregeln (0211). Der Rahmen eines Feldes ist eine Ampel
(0208). Meldungen haben seit 0307 vier Stufen; rot ist nur, was anhält.
**Die Linie dieser Woche ist „Objekt anlegen" und „Rechnungen prüfen".** Neun
der siebenunddreißig neuen Entscheidungen gehören der Oberfläche, und acht von
ihnen ordnen diese beiden Bildschirme: die Vertragskarte klappt nach der
letzten Antwort zu und das Mietverhältnis entsteht sofort (0502), beim Lesen
steht ein Zähler mit Balken statt „Gesucht wird" (0503), kein Knopf verlässt
die Reihe und ein Dokument mit offener Arbeit öffnet im selben Tab mit
Werkzeugspalte (0504), die übernommene Rechnung fliegt in 220 ms zur Mitteilung
oben rechts (0505). Daneben: jeder Prüfbildschirm trägt „Art ändern" (0483),
Übernehmen fragt nicht mehr nach (0477, ersetzt 0274), am Handy wird jedes
Dokument hochgeladen und gelesen, geprüft werden Mietverträge am Computer
(0472), unter einer Frage steht kein Erklärtext, er gehört in den Infoknopf
(0474), und Speichern auf einer Zielseite mit Rückziel führt von selbst in den
Ablauf zurück (0473).
**Ein Wort je Sache** (ADR 0145) ist die Wortliste des Produkts;
`scripts/pruefe-woerter.mjs` hält sie im pre-commit und in der CI.

`app/anbindung/` ist die einzige Stelle, an der die Seiten Daten holen —
**15522 Zeilen in zwölf Dateien** (vor einer Woche: 14589 in elf), davon
`mock.ts` 8169, `typen.ts` 2861 und `http.ts` 2282. Neu ist
`musterbestand-hart.ts` (193). `client.ts` ist das Interface mit **155
Methoden** (141), `mock.ts` beantwortet alles aus dem Browserspeicher,
`http.ts` ruft Routen über `pfad(ZUGANG.…)`, `index.ts` entscheidet anhand von
`NEXT_PUBLIC_API_MODUS`.

**Einhundertachtundvierzig der 155 Methoden stehen in `ANGEBUNDEN`** und gehen
an den Server; jede davon hat über `ZUGANG` nachweislich eine Route, geprüft
von `scripts/angebunden.mjs` (ADR 0190, heute grün: „148 von 155").
**Sieben bleiben im Nachbau**, weil es unter `app/api/` kein Gegenstück gibt:
`kontoAnlegen`, `uploadStandLaden`, `uploadOptInSetzen`, `uploadBestaetigen`,
`bankverbindungenAuflisten`, `einstellungenLaden`, `einstellungenSpeichern`.
Konto und Einstellungen sollen keines bekommen. Die Liste ist dieselbe wie in
den fünf Fassungen davor.

**Sechs Clientmethoden ruft keine Seite und kein Baustein**, nach vier in der
Vorwoche: `uploadBestaetigen` (ohne Route, siehe oben), `uploadStufenLesen`,
`abrechnungMietverhaeltnisBestaetigen`, `schluesseldurchsichtBestaetigen` sowie
**neu** `abrechnungEinnahmenLaden` und `abrechnungEinnahmenBestaetigen`.
Gemessen ist das zweistufig, weil ein Aufruf nicht am Namen hängen muss:
`components/messdienst-hinweis.tsx` ruft vier weitere Methoden über
`api()[ruf](positionId)`, also über einen Namen zur Laufzeit; wer nur nach
`.name(` sucht, hält sie für tot. Die sechs oben sind auch so nicht erreichbar.
**Die beiden neuen sind kein Versehen, sondern die Folge von ADR 0467**: der
Abschluss zeigt nur noch die Abrechnungen an die Mieter, und
`components/__tests__/abrechnungslauf-wiederholen.test.ts` verlangt
ausdrücklich, dass die Abschlussseite `abrechnungEinnahmenLaden` **nicht** mehr
nennt. Eine Route gibt es weiter. `schluesseldurchsichtBestaetigen` ist der
zähe Fall und **zum fünften Mal unverändert**.

**In `.env.example` steht als Vorgabe `mock`**, und so ist es auch in
`app/anbindung/index.ts`. **In `next.config.ts` ist die Vorgabe `http`**
(`process.env.NEXT_PUBLIC_API_MODUS ?? (imTest ? "mock" : "http")`), und daran
hängt weiter ein Befund: `npm run build` bricht in einem frischen Klon ohne
`.env.local` ab, weil die Inhaltsrichtlinie ohne `NEXT_PUBLIC_SUPABASE_URL` die
Bilder aus der Ablage anhalten würde und der Bau das zu Recht verweigert. Mit
`NEXT_PUBLIC_API_MODUS=mock` läuft er durch (75 statische Seiten, zwei mehr als
vor einer Woche). `docs/oberflaeche/ARBEITSWEISE.md` verlangt `npm run build`
vor jeder Abgabe; wer das ohne Umgebungsdatei tut, liest einen Abbruch, der
keiner ist. **Die CI umgeht das weiter, statt es zu lösen**: ihr Schritt
„Anwendung bauen" setzt die Adresse der Wegwerfdatenbank und einen
Platzhalterschlüssel. **Dieser Befund steht zum dritten Mal hier und ist in der
Woche nicht angefasst worden.** Seit ADR 0453 bricht `next.config.ts`
zusätzlich ab, wenn im Betrieb (`BETRIEB=ja`) die Betriebsart nicht `http` ist.

### Betrieb

Die Anwendung hat seit dem 2026-10-29 einen Weg nach draußen, und sie ist ihn
noch nie gegangen. ADR 0439 ersetzt ADR 0001 und ADR 0299 und legt fest, dass
sie auf Fly in Frankfurt läuft und auf Knopfdruck online geht. Im Repository
liegt dafür:

| Datei | Was sie ist |
|---|---|
| `Dockerfile` (47 Zeilen) | ein Bau, ein Abbild, `node:22-bookworm-slim`, Zeitzone `Europe/Berlin`, `next start` auf 3000 |
| `fly.toml` (43) | `hausverwaltung-tester` in `fra`, genau eine Maschine (`min_machines_running = 1`, `auto_stop_machines = "off"` — die Anmeldegrenze zählt im Speicher), 1 GiB, Prüfung auf `/anmeldung` |
| `.github/workflows/online.yml` (127) | „Online stellen", nur auf Knopfdruck, mit Probelauf als Vorgabe; erst Migrationen, dann Fly |
| `.github/workflows/sicherung.yml` (229) | jede Nacht um 22:47 UTC Datenbank und Dateien verschlüsselt nach Tigris, 180 Tage (ADR 0450) |
| `.github/workflows/ruecksprung.yml` (134) | eine Sicherung in eine Wegwerfdatenbank zurückspielen und vergleichen (ADR 0450 Punkt 5) |
| `supabase/projekte.json` | welche gehostete Datenbank welche ist |
| `scripts/ziel.mjs`, `scripts/tester-ziel.mjs` | jedes schreibende Skript nennt vor dem ersten Schreiben sein Ziel (ADR 0450 Punkt 7), und die Datenbank der Tester ist auf allen Wegen bewacht (#1425) |
| `docs/betrieb/online-stellen.md` (200), `docs/betrieb/ruecksprung-im-ernstfall.md` (189) | was einmal einzurichten ist, was bei jedem Stand zu tun ist, und was im Ernstfall gilt (ADR 0465) |

**Gelaufen ist davon nichts, was laufen soll, und was läuft, ist rot.** In der
Woche hat sich daran eine Sache geändert, und das ist die Startzeit:

- **„Online stellen" ist nie gelaufen** — null Läufe, seit achtzehn Tagen.
  Die Anwendung ist also nicht online, und `supabase/projekte.json` sagt denselben
  Satz aus dem Repository heraus: `"tester": null`. Die Datenbank der Tester
  gibt es nicht. Die Kennung trägt Lasse ein, sobald das Projekt angelegt ist.
- **„Ruecksprung ueben" ist nie gelaufen** — null Läufe. Der einmal
  tatsächlich durchgeführte Rücksprung ist Stufe B Punkt 2 aus ADR 0016 und
  bleibt damit offen.
- **„Sicherung" ist siebzehnmal gelaufen und siebzehnmal rot**: jede Nacht vom
  31.10. bis heute, ohne Lücke. Jeder Lauf bricht im Schritt
  „Voraussetzungen" ab, und die Meldung ist heute wörtlich dieselbe wie am
  ersten Tag: „Es fehlt bei GitHub: TESTER_DB_URL TESTER_SERVICE_ROLE_KEY
  TESTER_SUPABASE_URL SICHERUNG_OEFFENTLICH EIMER AWS_ACCESS_KEY_ID
  AWS_SECRET_ACCESS_KEY. Keine Sicherung." Alle sieben Angaben fehlen, es ist
  also nicht eine vergessene, sondern die noch nicht begonnene Einrichtung.

**Die Beobachtung der ersetzten Fassung über den Zeitplan ist beantwortet, und
die Antwort ist zusammengeführt.** `cron` stand auf 02:17 UTC und die Läufe
starteten zwischen 08:23 und 09:44 Uhr; seit dem Zusammenführen von
`sicherheitsfixes` am 2026-11-11 steht er auf 22:47 UTC, und die fünf Läufe
danach sind zwischen 02:09 und 03:24 Uhr gestartet. Die Warteschlange
verschiebt also weiter um drei bis viereinhalb Stunden — aber die Sicherung
liegt jetzt in der Nacht und nicht mitten am Arbeitstag.

**Zu sichern ist heute auch nichts** — die Datenbank der Tester gibt es nicht,
und die Übungsdatenbank sichert dieser Lauf nicht. Der rote Lauf ist deshalb
kein Datenverlust, sondern ein Wecker, und er hat jetzt siebzehn Nächte in
Folge geklingelt. Niemand hat ihn angesehen: an keinem der siebzehn Läufe steht
etwas bei GitHub.

### Datenmodell

**150 Migrationen, 57 Tabellen.** Die Dateinummern reichen von 0001 bis 0162
(0162 mit #1718)
und haben **zwölf Lücken im Baum: 0073, 0074, 0075, 0081, 0095, 0096, 0102,
0115, 0116, 0117, 0144 und 0153**. Zehn davon sind dauerhaft frei; sie sind der
Preis dafür, dass eine Nummer vom Server kommt und nicht aus dem Baum
(`ABLAUF.md`). Die beiden anderen sind anders:

- **0144** liegt auf `origin/fristen-server` und ist damit nicht frei, sondern
  vergeben — heute an jedem Zweig einzeln nachgesehen.
- **0153 ist auf keinem Zweig und in keiner Geschichte**, auch nicht in einer
  zurückgezogenen: `node scripts/nummern.mjs --naechste` führt sie als Lücke,
  die niemand nehmen soll. Wie sie entstanden ist, sagt das Repository nicht —
  `git log --all --diff-filter=A -- 'supabase/migrations/0153*'` findet
  nichts.

`node scripts/nummern.mjs --naechste` nennt deshalb **0161** als nächste freie
Nummer, und `--baum` meldet keine Nummer doppelt.

**Zehn Migrationen sind seit dem 2026-11-09 dazugekommen, und keine bringt
eine Tabelle** — jede in der Datei selbst nachgesehen:

| Nummer | Was sie tut | Quelle |
|---|---|---|
| 0147 | `mietverhaeltnis.umlagevereinbarung` und `mietverhaeltnis_kostenart` mit Quelle `vertrag` oder `vermieter`; keine neue Tabelle, die Zeile stand seit 0001 leer im Schema | ADR 0433, ersetzt 0102 |
| 0150 | Tagesgrenzen je Konto für Feedback, Protokoll und Dokumente | ADR 0464 |
| 0152 | die Kostenart Rohrreinigung im Systemkatalog, neuer Erklärsatz an der Wartung der Rauchwarnmelder | ADR 0476, #1603 |
| 0154 | `beleg.mietverhaeltnis_id`; die Zugriffsregel an `beleg` prüft den Verweis | ADR 0480, #1609 |
| 0155 | die Zeit an Feedback und Protokoll setzt die Datenbank, ein Upsert legt nichts an | aus der Durchsicht vor dem Zusammenführen |
| 0156 | „Versicherung umlegbar", „Versicherung nicht umlegbar" und „Nutzerwechselgebühr" im Systemkatalog; die Schornsteinreinigung heißt „Schornsteinfegerarbeiten" | ADR 0486, #1644 |
| 0157 | `abrechnung_pruefung.art` nimmt `vorauszahlung_behalten`; an `einheit` die Spalten `an_zentralheizung` und `warmwasser_zentral`, an `mietverhaeltnis` `wartung_eigene_therme` | ADR 0487 und 0488 |
| 0158 | `beleg.inhaltsdrehung` und `beleg.inhaltsdrehung_von_hand`, nur rechte Winkel | ADR 0490, #1648 |
| 0159 | die Regel `ausgangsfassung_versand_vollstaendig` verlangt nur noch ein Datum mit Weg; ein Datum ohne Weg ist erlaubt | ADR 0494, #1571 |
| 0160 | `kostenposition.kostenart_id` darf leer sein, nur neben `nicht_umlagefaehig` | ADR 0495, #1645 |

`node scripts/pruefe-rls.mjs`: **57 Tabellen, 57 mit Row Level Security, 53 mit
mindestens einer Regel.** Vier ohne Regel und damit null Zeilen liefernd:
`zaehler`, `zaehlerstand` und die beiden im Schema `laeufe`, `lauf` und `zeile`
— dieselben vier wie in der Vorwoche. Das ist seit ADR 0432 vom 2026-10-28 nicht
mehr nur der sichere Ausgangszustand, sondern entschieden. Das Schema `laeufe`
ist zusätzlich nicht über die Schnittstelle freigegeben.

`lib/database.types.ts` passt zum Schema: `scripts/typen-aktuell.mjs` meldet
**55 Tabellen, 622 Spalten und 15 Aufzählungen aus 148 Migrationen** und prüft
seit #268 auch Spalten und Aufzählungen. Die Differenz zu den 57 aus
`pruefe-rls.mjs` sind die beiden in `laeufe`: die Typprüfung übergeht alles
außerhalb von `public`.

**Was auf der gehosteten Datenbank tatsächlich liegt, hat diese Sitzung nicht
nachgesehen.** Sie hat kein verknüpftes Projekt und keine Zugangsdaten; `npx
supabase migration list --linked` bricht mit `ProjectRefNotLinkedError` ab,
`node scripts/schema.mjs --pruefe` scheitert ohne Datenbank.

**Die jüngste Lesung ist dieselbe wie in der ersetzten Fassung, und sie ist
eine Woche älter geworden.** #1567 vom 2026-11-05 hält fest, was an jenem Tag
an der verknüpften Übungsdatenbank (`abcdefghijklmnopqrst`) gelesen wurde:
alle Migrationen eingespielt bis auf 0151. **Das Issue ist offen und trägt
heute noch keinen Kommentar** — nichts sagt, dass 0151 seither eingespielt
wurde, und seit jener Lesung sind **zehn weitere Migrationen** in den Baum
gekommen. Diese Fassung sagt deshalb: der letzte **gelesene** Ledgerstand ist
der vom 2026-11-05, und für 0151 bis 0160 weiß sie nichts. Der Grund dafür
steht im Issue und ist der eigentliche Befund: **kein Workflow spielt nach
einem Merge Migrationen in diese Datenbank ein.** `pruefe.yml` prüft gegen eine
frische Datenbank in der CI, `online.yml` spielt nur in die Datenbank der
Tester und nur auf Knopfdruck; für die verknüpfte bleibt `npx supabase db push`
von Hand.

**Was die CI dafür weiß, weiß sie zum ersten Mal seit fünf Fassungen auf
diesem Commit**: Lauf 2853 (`43873174021`) auf `a21cd805`, heute 13:09 bis
13:16 Uhr UTC, spielt alle Migrationen in eine wegwerfbare Instanz ein und
prüft das Schema danach gegen ADR 0192 — `node scripts/schema.mjs --pruefe`
meldet dort „55 Tabellen, 60 Regeln, 141 Verweise, nichts gefunden (die lokale
Datenbank)". Ob die Kette auf der gehosteten Instanz gelaufen ist, sagt das
nicht.

### Tests

**729 Testdateien, 11234 Fälle im Lauf.** Alle Testdateien im Baum enden auf
`.test.ts`; `.test.tsx` gibt es keine, und das ist wichtig, weil
`vitest.config.ts` nur auf `.test.ts` sieht.

| Ort | Dateien | geschriebene Fälle |
|---|---|---|
| `components/__tests__/` | 384 | 2839 |
| `tests/` | 222 | 5200 |
| `lib/beleg/__tests__/` | 49 | 1430 |
| `lib/server/__tests__/` | 30 | 390 |
| `app/__tests__/` und die `__tests__/` unter `app/einrichtung/` | 26 | 162 |
| `lib/abrechnung/__tests__/` | 13 | 240 |
| `lib/finanzen/__tests__/` | 5 | 145 |

Die Dateien unter `lib/` und `tests/` ergeben die 319 des geprüften Blocks; die
7383 Fälle dort sind mit dem engeren Muster von `scripts/pruefe-stand.mjs`
gezählt und liegen deshalb zweiundzwanzig unter der Summe der Spalte. Die
11234 des Laufs liegen über der Summe der geschriebenen, weil `it.each` einen
Fall je Zeile daraus macht.

**Achtundsiebzig Testdateien sind seit dem 2026-11-09 angelegt worden, keine
umbenannt und keine entfallen** (651 auf 729): 44 unter `components/__tests__/`,
24 unter `tests/`, vier unter `lib/beleg/__tests__/`, drei unter
`lib/server/__tests__/` und drei unter `lib/abrechnung/__tests__/`. **Es ist
der größte Zuwachs, den diese Datei kennt**, und der Anteil der Oberfläche
liegt bei gut der Hälfte, nach fast drei Vierteln in der Vorwoche: der Kern hat
in dieser Woche mehr Prüfungen dazubekommen als die Anzeige.

`vitest.config.ts` teilt die Dateien in drei Gruppen, und die Zuordnung ergibt
sich aus dem Inhalt, nicht aus einer Liste: **632 rein, 65 isoliert, 32
datenbank.** Die Gruppe `rein` lädt das Programm einmal je Läufer statt einmal
je Datei.

**Zweiunddreißig Testdateien brauchen die Datenbank** (vor einer Woche: 30),
und sie verhalten sich verschieden: dreißig überspringen die Fälle, die
Zugangsdaten brauchen, still, und **zwei melden sich laut rot statt sich
abzuschalten** (ADR 0013) — `tests/isolation.test.ts` und, neu in dieser
Woche, `tests/passwort-link.test.ts`. Örtlich waren das heute 17 ganz
übersprungene Dateien, 476 übersprungene Fälle und zwei rote.

`tests/isolation.test.ts` führt **316 geschriebene Fälle** (303 am 30.10., 309
am 09.11.) und misst die Mandantentrennung aller Tabellen. Örtlich ist heute
keiner davon gelaufen.

**Und das ist der Unterschied dieser Woche: in der CI sind sie gelaufen, auf
genau diesem Commit.** Lauf 2853 auf `a21cd805` ist grün und hat die
Datenbankschritte **nicht** übersprungen: „Tests mit Datenbank" meldet **32
Dateien, 1093 Fälle, alle grün, 133 Sekunden**; „Tests ohne Datenbank" davor
697 Dateien und 10463 Fälle. Fünf Fassungen in Folge mussten hier schreiben,
der letzte Lauf mit Datenbanktests liege Dutzende Commits zurück. Diesmal
nicht.

**Über die Woche gemessen ist das Bild dennoch dasselbe wie vorher**, nur
genauer: über die **100 abgeschlossenen Läufe auf `main`** vom 2026-11-09,
09:49 Uhr bis heute, 13:09 Uhr UTC — 73 grün, 26 abgebrochen, **einer rot** —
ist der Schritt „Tests mit Datenbank" **siebenundzwanzigmal gelaufen**
(sechsundzwanzigmal grün, einmal rot), **einundsiebzigmal nach Umfang
übersprungen**, einmal von einem Abbruch nicht mehr erreicht und einmal gar
nicht angelegt. Der Umfang wird aus `$VORHER..HEAD` bestimmt, also aus dem
Abstand zum vorigen Push; der Kommentar in `pruefe.yml` sagt „Der neue Stand
enthaelt den alten, eine rote Kombination faellt also trotzdem auf" — das gilt
für die Schritte, die den ganzen Baum lesen, und **nicht** für die vier
Schritte, deren Umfang am Diff hängt.

**Der eine rote Lauf gehört hierher und ist nicht nachgearbeitet worden.**
Lauf 2781 vom 2026-11-12, 15:06 Uhr UTC auf `d0f4a0f9`: „Tests mit Datenbank"
rot, 31 von 32 Dateien grün, gescheitert ist
`tests/schnappschuss.test.ts > Gleichzeitiges Festhalten (#1194) > drei
gleichzeitige Aufrufe enden mit genau einem Entwurf und keinem Fehler`. Seither
ist weder die Testdatei noch `lib/server/schnappschuss.ts` angefasst worden,
und in den späteren Läufen ist derselbe Fall grün. Ein Issue dazu gibt es
nicht. **Ein roter Lauf auf `main`, der von selbst wieder grün wird, ist ein
Befund und keine Entwarnung.**

Der pre-commit-Hook fährt keine Tests, der pre-push-Hook auch nicht — den
vollen Lauf startet man selbst.

Der Fall, der am meisten trägt, ist `tests/abrechnung-server.test.ts`: derselbe
Referenzfall 1, einmal als Kerndaten im Golden Test und einmal als
Datenbankzeilen, ergibt dasselbe Ergebnis auf den Cent. Er braucht die
Datenbank, ist heute örtlich übersprungen und in Lauf 2853 grün.

### Werkzeuge

**Sechsunddreißig Skripte seit #1740** (`serverfehler-zaehlen.mjs`, die nächtliche Zählung der Serverfehler, ADR 0514). Am Bezugscommit:
**Fünfunddreißig Skripte**, eines mehr als am 30.10. und dieselben
fünfunddreißig wie am 09.11.: `tester-ziel.mjs` ist mit `sicherheitsfixes`
hereingekommen und bewacht die Datenbank der Tester auf allen Wegen (#1425).
Elf prüfen: `pruefe-harte-regeln`, `pruefe-rls`, `pruefe-stand`,
`pruefe-geschuetzte-pfade`, `pruefe-keine-erfassungsdaten`,
`pruefe-musterrechnungen`, `pruefe-woerter`, `pruefe-oberflaeche-rechnet`,
`adr-unveraendert`, `typen-aktuell` und `schema`, das als einziges die
eingespielte Datenbank liest (ADR 0193, ADR 0195). Sechs halten den Ablauf:
`karte.mjs`, `angebunden.mjs`, `suchwoerter.mjs`, `nummern.mjs`,
`ablauf-wache.mjs` und `einrichten.mjs`.

**Das Skript, mit dem ein Testlauf gesichert wird, ist wieder in Ordnung.**
`.claude/skills/testlauf/scripts/lauf-sichern.mjs` rief `supabase db query
--linked --output-format json`, und die CLI verlangt dafür eine Bestätigung,
die sie im JSON-Format nicht stellen kann (`HostedMutationConsentRequiredError`,
#1529). Seit dem 2026-11-16, 04:11 Uhr UTC steht `--read-only` darin, ebenso in
`scripts/laeufe.mjs`, `scripts/positionen.mjs` und — nur gegen das verknüpfte
Projekt — in `scripts/schema.mjs` (#1711). **In
`scripts/konto-zuruecksetzen.mjs` steht es mit Absicht nicht**: das Skript
schreibt, und die Probe nimmt am Ende zurück. **Das Issue ist trotzdem offen.**

Die CI (`.github/workflows/pruefe.yml`, 534 Zeilen) fährt **einunddreißig
benannte Schritte**, im Lauf vierunddreißig mit den drei Aktionen; vor einer
Woche 29 und 34. Daneben stehen `freigabe.yml` (142 Zeilen),
`zustaendigkeit.yml` (223) und die drei Läufe des Betriebs.

**Ein erfolgreicher Lauf auf `main` braucht im Mittel 204 Sekunden** (Median
über die 73 erfolgreichen der letzten 100 abgeschlossenen Läufe, 09.11. bis
16.11.; kürzester 96, längster 513 Sekunden, Mittelwert 250). Vor einer Woche
lag der Median bei 281 Sekunden. **Der Rückgang ist belegt und kein Zufall:**
`pruefe.yml` nagelt den Läufer seit dieser Woche auf `ubuntu-24.04` fest, weil
`latest` zwischen dem 30.10. und dem 02.11. still auf 26.04 gesprungen war und
`npm ci` dort 43 statt 9 Sekunden brauchte; dazu legt der Bau seinen
Zwischenstand ab und `TYPEN_GEPRUEFT` schaltet die zweite Typprüfung im Bau
aus (gemessene 54 Sekunden). Außerdem stehen alle fremden Aktionen jetzt auf
einem festen Commit statt auf einem Etikett — das ist ADR 0463, Punkt 2.

**Die Hooks laufen nur, wo `core.hooksPath` stimmt.** In einem frischen Klon ist
es gar nicht gesetzt — auch in dieser Sitzung war es das nicht, und die Riegel
lagen im Repository, ohne zu laufen, bis `node scripts/einrichten.mjs` sie
gesetzt hat. Der erste Schritt in `ABLAUF.md` ist deshalb keine Formalie: es
ist die **neunte** Fassung in Folge, die ihn festhält — acht Fassungen vor
dieser nennen `core.hooksPath`, von der vom 2026-09-20 an ohne Lücke; die
ersetzte zählte sich als die siebte und war die achte.

### Entscheidungsablage

**517 Entscheidungen.** 437 `entschieden`, 5 `offen` (0022, 0028, 0062, 0197,
0276), 75 `ersetzt`. Die Probe geht auf: 437 + 5 + 75 = 517. Keine ist
`verworfen`. Nach Bereich: 169 Fachlogik, 138 Oberfläche, 73 Produkt, 63
Betrieb, 44 Datenmodell, 23 Sicherheit, 7 Grundlagen.

**Die Nummern laufen von 0001 bis 0525 mit acht Lücken: 0308, 0412 bis
0415, 0515, 0518 und 0521.** 0308 gehört keinem Zweig mehr; ADR 0309 verweist auf eine nie
eingereichte 0308. 0412 bis 0414 liegen auf
`origin/adr-fristen-export-steuer`, 0415 auf `origin/adr-versand-email`, beide
seit dem 23.10. — heute an jedem Zweig einzeln nachgesehen. Deshalb nennt
`nummern.mjs --naechste` als nächste freie Entscheidung **0515**. **Die Lücke
0463 bis 0465 der ersetzten Fassung ist gefüllt**: die drei Entscheidungen sind
mit `sicherheitsfixes` hereingekommen.

**Neununddreißig Entscheidungen sind seit dem 2026-11-09 dazugekommen** —
0463 bis 0465 und 0472 bis 0507. Das sind **mehr als fünf am Tag**, nach gut
zwei in der Woche davor, und es ist der stärkste Zuwachs, den diese Datei
kennt. Nach Bereich: vierzehn Fachlogik, zehn Oberfläche, sieben Produkt,
sieben Betrieb, eine Datenmodell.

**Von diesen siebenunddreißig hat jede mindestens eine der unter `betrifft`
genannten Dateien in dieser Woche geändert bekommen** — heute Datei für Datei
gegen den Diff gehalten. Das heißt nicht, dass jede vollständig gebaut ist;
es heißt, dass keine als reine Absichtserklärung dasteht. **Entschieden und
gar nicht angefasst ist in dieser Woche keine.**

**Drei bestehende Entscheidungen sind auf `ersetzt` gegangen:**

| Alt | Stand vorher | Ersetzt durch | Was sich damit entscheidet |
|---|---|---|---|
| 0408 | **offen** | 0452 | gezählt wird im Speicher des Servers, weil die Anwendung auf genau einer Maschine läuft |
| 0189 | entschieden | 0486 | Versicherungen als zwei Sammelarten statt einer fragenden Sammelposition |
| 0274 | entschieden | 0477 | bestätigt wird beim Übernehmen, und zwar ohne Rückfrage |

**0408 ist damit der Fall, der sich in dieser Woche aufgelöst hat.** Sie stand
seit dem 21.10. `offen`, die Arbeit war längst getan (ADR 0452 vom 30.10.,
`lib/server/anmeldegrenze.ts`), und die Berichtigung lag auf einem Zweig. Die
ersetzte Fassung nannte das „keine Arbeit am Code mehr, sondern eine
Einreichung" — die Einreichung ist am 2026-11-11 hereingekommen.

**An den übrigen offenen Entscheidungen hat sich nichts getan** — dieselben
fünf wie am 09.11., und bei siebenunddreißig neuen Entscheidungen ist keine von
ihnen bewegt worden. **Keine neue Entscheidung steht `offen`, und das ist
Regel**: ADR 0418 vom 2026-10-27 legt fest, dass offene Fragen als Issue kommen
und nicht als offene ADR. Damit kann `entscheidungen_offen` im geprüften Block
nur noch fallen, und in dieser Woche ist sie von sechs auf fünf gefallen.

ADR 0438 bleibt die eine Entscheidung, die nicht an Code hängt: sie weicht
befristet von Stufe C aus ADR 0016 ab, und was daraus folgt, hängt am
Testnutzer-Start.

### Zusammenarbeit

Der Zuschnitt steht in `.github/CODEOWNERS`, **fünfundzwanzig Regeln**, letzte
zutreffende gewinnt: `app/`, `components/`, `public/`, `docs/oberflaeche/` und
`docs/entscheidungen/60-oberflaeche/` gehören dem, der die Oberfläche baut,
alles Übrige Lasse; `KARTE.md`, `STAND.md`, `app/anbindung/index.ts` und
`lib/meldungen.ts` beiden.

**1225 Pull Requests** bis heute, davon **1207 zusammengeführt**, siebzehn ohne
Zusammenführung geschlossen und **eine offen**; höchste Nummer 1749 (Issues und
Pull Requests teilen sich die Nummern). Von allen 1225 stammen 763 von Nico und
462 von Lasse. **Achtundneunzig Zusammenführungen liegen zwischen `557bdf6f`
und heute** (in erster Elternlinie gezählt), und die erste davon ist die
ersetzte Fassung selbst (#1580): **siebenundneunzig tragen Arbeit**, nach
vierundfünfzig in der Woche davor.

**Dass eine Einreichung offen liegt, ist nach dreimal „keine" neu**, und sie
ist eine Stunde alt: #1749 („Rückfrage ohne Antwort: Satz aus dem Katalog mit
Kennung, in den Worten der Frage", Teil von #1724), geöffnet heute 12:27 Uhr
UTC von Nico, auf `origin/klaerung-satz-1724`.

**Der Median von Öffnen bis Zusammenführen über die letzten dreißig liegt bei
10,2 Minuten** — am 09.11. waren es 39,0, am 02.11. 9,0, am 26.10. 39,0.
**Fünfzehn der 30 liegen unter zehn Minuten** (09.11.: zehn). Der Ausschlag
nach oben ist derselbe wie vor einer Woche und hat denselben Grund: die beiden
längsten, #1708 und #1709, sind am 2026-11-14 geöffnet und am 2026-11-16
hereingekommen, nach je 41 Stunden über das Wochenende.

**`main` hat vom 2026-11-14, 12:50 Uhr bis zum 2026-11-16, 09:29 Uhr UTC
stillgestanden** — vierundvierzig Stunden und sechsunddreißig Minuten, von
Samstagmittag bis Montagvormittag. Es ist die längste von sechs Pausen über
vier Stunden in dieser Woche; davor liegt eine von 21,5 Stunden (Freitag
15:18 bis Samstag 12:49 Uhr UTC), die übrigen vier sind Nächte von zehn bis
siebzehn Stunden.

**Was das Nachziehen kostet, ist in der Zahl gesunken und im Anteil
gestiegen.** In den letzten dreißig Tagen stehen **120 Zusammenführungen, die
keine Einreichung sind** — das sind die, mit denen `main` in einen Zweig
hereingeholt wird —, und **52 davon haben `STAND.md` oder `KARTE.md` von Hand
aufgelöst**, also eine Fassung geschrieben, die mit keiner der beiden Seiten
übereinstimmt. Mit demselben Maß vor einer Woche: 76 von 198. Die Quote geht
von 38,4 auf 43,3 Prozent, die Zahl der handgeschriebenen Fassungen von 76 auf
52. 52 handgeschriebene Fassungen in dreißig Tagen sind weiter 52
Gelegenheiten für die Fehler, die diese Datei gekostet haben. **Diese Fassung
ist kein Fall davon.**

**Einundzwanzig Zweige liegen auf `origin`, die nicht in diesem Commit sind**,
vor einer Woche zweiundzwanzig; einer davon trägt die offene Einreichung. Der
älteste ist vom 2026-09-07 und damit **zehn Wochen** alt, **zwanzig sind länger
als zwei Wochen unberührt**. `ABLAUF.md` erlaubt höchstens zwei je Person. Drei
von ihnen tragen fehlende Nummern: `origin/adr-fristen-export-steuer` und
`origin/adr-versand-email` die Entscheidungen 0412 bis 0415,
`origin/fristen-server` die Migration 0144. Einer ist
`origin/momentaufnahme-2026-10-19`, ein Überrest einer ersetzten Fassung.

**Der Stapel ist in dieser Woche zum ersten Mal kleiner geworden, und das ist
die Nachricht dieses Abschnitts.** `origin/claude/optimistic-gauss-384a43` —
in der ersetzten Fassung „der gewichtigste offene Punkt dieser Woche", sechzig
Dateien und 1764 Zeilen ohne Pull Request — ist am 2026-11-11 als #1659
(`sicherheitsfixes`) hereingekommen. Damit sind im Baum: die Entscheidungen
0463 bis 0465, die Migrationen 0150 und 0155, das Skript `tester-ziel.mjs`,
der Zeitplan der Sicherung auf 22:47 UTC, ADR 0408 auf `ersetzt`, die festen
Commits an allen fremden Aktionen und die Anleitung
`docs/betrieb/ruecksprung-im-ernstfall.md`. `origin/umlagevereinbarung-0102`
mit der Migration 0147 ist ebenfalls hereingekommen (#1598).

**`main` ist geschützt**, und das Ruleset ist seit dem 2026-09-09 unverändert
(`GET /repos/.../rulesets`, angelegt am 2026-09-02, aktiv, auf dem
Vorgabezweig). Die klassische Branch-Protection bleibt unlesbar — `GET
/repos/.../branches/main/protection` antwortet mit 403.

| Regel | Was sie sagt |
|---|---|
| `deletion`, `non_fast_forward` | `main` lässt sich nicht löschen und nicht überschreiben |
| `pull_request` | **null** verlangte Freigaben; Freigaben verfallen bei einem Push; Review-Fäden müssen aufgelöst sein; Freigabe des Code-Owners **nicht** verlangt; eine zusätzliche Freigabe für nicht zugeordnete Änderungen verlangt |
| `required_status_checks` | `pruefen` und `zustaendigkeit` müssen grün sein, `freigabe` nicht; die strenge Richtlinie (Zweig muss aktuell sein) ist **aus** |

**Verlangt ist der Lauf `pruefen`, nicht ein Schritt darin** — wie viel das
weniger ist, als es aussieht, steht unter „Tests". Der Lauf `zustaendigkeit`
ist über seine letzten hundert Läufe (2026-11-09 bis heute) neunmal rot
gewesen und einundneunzigmal grün, und das ist sein Zweck: er hält die
Besitzgrenze.

**Nicht prüfbar bleiben die Supabase-Projekteinstellungen**, die Geheimnisse und
Variablen bei GitHub — ihr Fehlen ist aus dem roten Sicherungslauf erschlossen
und nicht gelesen — und was ein Lauf kostet: die Abrechnungsschnittstelle gibt
für `pruefe.yml` einen leeren Block zurück.

### Fachwissen

**Dreizehn Dateien, 3578 Zeilen**: `README.md` (96), `anschrift.md` (373),
`belegarten.md` (133), `belege-messstrecke.md` (499), `heizkosten.md` (256),
`lohnkosten-35a.md` (159), `mietanpassung.md` (81), `mitvermietetes.md` (578),
`referenzfaelle.md` (143), `rohrreinigung-und-ersatzteile.md` (69),
`umlage.md` (316), `verteilerschluessel.md` (512) und
`wohnung-wiedererkennen.md` (363).

**Die drei Wochen ohne eine Zeile sind vorbei.** 3391 waren es am 24.10., am
30.10. und am 09.11.; heute 3578. Dazugekommen sind **187 Zeilen in drei
Commits**, alle belegt: `f2a7e3ac` vom 09.11. (ADR 0475 und 0476, aus dem
Testlauf vom 09.11.) legt `rohrreinigung-und-ersatzteile.md` an,
`8b214998` vom 11.11. (ADR 0484 und 0486) und `6a5bf823` vom 12.11. (ADR 0487)
schreiben an `umlage.md` (+74) und `verteilerschluessel.md` (+43) weiter.

**Das Verhältnis bleibt trotzdem schief**: 187 Zeilen Fachwissen bei
siebenunddreißig neuen Entscheidungen. Die Woche, die 251 Zeilen brachte, hatte
achtundfünfzig Entscheidungen.

`heizkosten.md` deckt die Wahl des Verbrauchsanteils ab und nennt § 9 und § 9a
in ihren Aussagen, nicht aber die Rechenwege: `docs/fachwissen/README.md` führt
sie weiter als fehlend — Aufteilung der Wärmemenge bei verbundener Anlage nach
§ 9, Ersatzverfahren nach § 9a, Abgrenzung des Brennstoffvorrats, Nutzerwechsel
nach § 9b —, und ADR 0128 nennt sie unter den offenen Punkten. `weg.md` und
`fristen.md` stehen dort als geplant und nicht vorhanden. Die vier
Rechtsfragen vom 26.10. stehen unverändert offen, drei davon fallen in genau
diese Lücke — siehe Abschnitt 3.

---

## 2. Was nachweislich funktioniert

Die Tabelle ist am **2026-11-16** auf `main` bei `a21cd805` ausgeführt worden,
Befehl für Befehl, in einer Cloud-Sitzung **ohne** Zugangsdaten zur
Übungsdatenbank und **ohne** Zugang zur gehosteten Supabase-Instanz. Keine
Zeile ist aus der ersetzten Fassung übernommen.

| Schritt | Ergebnis |
|---|---|
| `git fetch --unshallow` | nötig: der Klon war flach, 194 statt 4152 Commits |
| `node scripts/einrichten.mjs` | **ein Punkt gesetzt**: `core.hooksPath` war nicht gesetzt. `.claude/settings.json` trug die Werkzeug-Hooks schon, der Arbeitsbaum blieb sauber |
| `npm ci` | 439 Pakete in 14 Sekunden, ohne Fehler; `node_modules/` war leer. **`npm audit`: keine Befunde** — auch nicht mit `--omit=dev` |
| `git merge origin/main` | **nicht nötig**: der Zweig ist von `origin/main` abgezweigt, `main` stand still, kein Konflikt in `STAND.md` |
| `npx tsc --noEmit` | ohne Fehler, keine Ausgabe, 44 Sekunden |
| `npm run build` | **bricht ohne Umgebungsdatei ab**: „NEXT_PUBLIC_SUPABASE_URL fehlt oder ist keine Adresse" (`next.config.ts`). Mit `NEXT_PUBLIC_API_MODUS=mock` erfolgreich, **75 statische Seiten** erzeugt |
| `npx vitest run` | **729 Dateien, 11234 Fälle: 10756 grün, 476 übersprungen, 2 rot** (710 Dateien grün, 17 übersprungen, 2 rot) — die beiden roten sind `tests/isolation.test.ts` und `tests/passwort-link.test.ts`, und sie sind rot, weil die Zugangsdaten fehlen. 72,9 Sekunden. Dazu unverändert die Warnung von Vite: `vitest.config.ts` nutzt ESM in einer als CommonJS geladenen Datei |
| `npx eslint .` | 0 Fehler, **14 Warnungen in zehn Dateien** (`.claude/hooks/wache.mjs`, `app/__tests__/abmelden-nur-mit-schein.test.ts`, `components/suche-zentrale.tsx`, `lib/beleg/pruefung.ts`, `lib/belegvorbelegung.ts`, `lib/server/abrechnung.ts`, `lib/server/ausgang.ts`, `scripts/ablauf-wache.mjs`, `scripts/messe-extraktion.mjs`, `tests/lohnkosten.test.ts`) — drei Dateien und drei Warnungen mehr als am 09.11.: `jsx-a11y` an der neuen Suche der Zentrale (`aria-expanded` an einer Rolle `textbox`), dazu zwei ungenutzte Namen in `lib/beleg/pruefung.ts` und `lib/belegvorbelegung.ts` |
| `node scripts/karte.mjs --pruefe` | 502 Entscheidungen geprüft, keine Fehler |
| `node scripts/typen-aktuell.mjs` | Typen passen zu 55 Tabellen, 622 Spalten und 15 Aufzählungen aus 148 Migrationen |
| `node scripts/pruefe-rls.mjs` | 57 Tabellen, 57 mit RLS, 53 mit Regel; die vier ohne Regel nennt ADR 0432 |
| `node scripts/adr-unveraendert.mjs` | unveränderliche Abschnitte unberührt, Aufbau in Ordnung |
| `node scripts/pruefe-harte-regeln.mjs --alle` | Rechenkern ohne externe Abhängigkeiten, Grenze zum Schlüsselraum eingehalten, keine rohen Steuerzeichen, Modellaufrufe nur in `modell.ts` |
| `node scripts/pruefe-keine-erfassungsdaten.mjs` | ohne Beanstandung |
| `node scripts/pruefe-woerter.mjs --alle` | ein Wort je Sache, keine Abweichung; Satzregeln: nichts dazugekommen und **drei Stellen weniger als im Bestand** (Bestand: 141 Stellen in 50 Dateien) |
| `node scripts/pruefe-oberflaeche-rechnet.mjs --alle` | nichts dazugekommen, 327 Dateien gelesen, **fünf Stellen weniger als im Bestand** (21 in 8 Dateien) |
| `node scripts/nummern.mjs --baum` | keine Nummer doppelt (502 Entscheidungen, 148 Migrationen) |
| `node scripts/nummern.mjs --naechste` | nächste freie: Entscheidung **0508**, Migration **0161**; als Lücke geführt werden 0308 sowie 0073 bis 0117 und 0153 |
| `node scripts/angebunden.mjs --pruefe` | ohne Beanstandung, 148 von 155 |
| `node scripts/pruefe-geschuetzte-pfade.mjs` | `HEAD ist origin/main. Kein Zweig, nichts zu prüfen` — ohne Identität nur Auskunft, keine Prüfung |
| `node scripts/pruefe-stand.mjs` | gegen die ersetzte Fassung: zwölf Behauptungen, die zehn festen stimmten, der genannte Commit lag 337 Commits zurück. Gegen diese Fassung siehe unten |
| `npx supabase migration list --linked` | **nicht gelaufen**: `ProjectRefNotLinkedError`, kein verknüpftes Projekt. Dazu die Warnung der CLI 3.1.0, `--linked` sei abgekündigt |
| `node scripts/schema.mjs --pruefe` | **nicht gelaufen**: `supabase db query` scheitert ohne Datenbank; der Aufruf ging gegen `127.0.0.1:54322`, und dort läuft keine |
| `node scripts/pruefe-musterrechnungen.mjs` | **nicht gelaufen**: die Musterdateien sind nicht eingecheckt, das Skript nennt die Schritte zum Beschaffen |

**Ausdrücklich nicht geprüft:**

- **Der Ledger der gehosteten Datenbank.** Von dieser Sitzung nicht
  nachgesehen. Die jüngste **gelesene** Auskunft ist #1567 vom 2026-11-05:
  alles eingespielt bis auf Migration 0151. Das Issue ist offen und trägt
  keinen Kommentar; was seither aus 0151 bis 0160 geworden ist, weiß diese
  Fassung nicht.
- **Die zweiunddreißig Testdateien, die Zugangsdaten brauchen**, darunter die
  vollständige Mandantentrennung mit 316 Fällen. Örtlich nicht prüfbar —
  **aber auf diesem Commit in der CI gelaufen und grün**: Lauf 2853
  (`43873174021`) auf `a21cd805`, heute 13:14 bis 13:16 Uhr UTC, 32 Dateien,
  1093 Fälle, keiner rot. Das ist der Satz, den fünf Fassungen in Folge nicht
  schreiben konnten.
- **Das Einspielen der Migrationen in eine wegwerfbare Instanz und die
  Schemaprüfung gegen ADR 0192.** Örtlich nicht möglich; in Lauf 2853 auf
  diesem Commit gelaufen: „55 Tabellen, 60 Regeln, 141 Verweise, nichts
  gefunden".
- **Die Supabase-Projekteinstellungen aus ADR 0008.** Die Selbstregistrierung
  ist aus — das ist Lasses Lesung vom 2026-10-18 an `/auth/v1/settings`, nicht
  eine Messung dieser Sitzung. Die Mindestlänge im Dashboard ist auch von ihm
  nicht nachgesehen. Für die Datenbank der Tester ist nichts einzustellen, weil
  es sie nicht gibt.
- **Die Geheimnisse und Variablen bei GitHub.** Nicht lesbar. Dass die sieben
  für die Sicherung fehlen, ist aus der Meldung des siebzehnten roten Laufs
  erschlossen und dort wörtlich nachzulesen.
- **Was ein CI-Lauf kostet.** Die Abrechnungsschnittstelle gibt einen leeren
  Block zurück. Die Dauer ist gemessen (Median 204 s), der Preis nicht.
- **Die Musterrechnungen.** Zuletzt am 2026-09-07: 258/258 gelesen, Summenprobe
  242/247.
- **Eine laufende Bereitstellung.** Es gibt keine: „Online stellen" ist nie
  gelaufen, `supabase/projekte.json` führt `"tester": null`. Zu prüfen ist
  nichts, und genau das ist der Befund.
- **Die offene Einreichung #1749.** Was dort steht, ist nicht auf `main` und
  gilt für diese Fassung nicht.

**Von Hand gesehen.** Vier Gelegenheiten sind seit dem 09.11. belegt, und alle
vier stehen in Issues, nicht im Repository. Drei davon sind echte Durchläufe
mit echten Unterlagen, und jeder nennt im Abschnitt „Herkunft", was gelaufen
ist und wie er nachgestellt wurde:

- **2026-11-09, „Objekt anlegen" mit einem Sammel-Upload.** Lasses eigener
  Bestand, dazu rund 126 Fotos echter Unterlagen in einem Stapel; danach
  Rechnungen prüfen mit **43 Notizen**. Der Lauf ist aus dem gesicherten
  Datenbankstand, dem Serverprotokoll, den Ladezeiten je Anfrage und den
  Seitenbildern nachgebaut worden. Daraus #1600 bis #1610.
- **2026-11-10, derselbe Weg ein zweites Mal.** Rund 128 Fotos, dreizehn
  geprüfte Rechnungen, **37 Notizen**; die 48 Kostendokumente des Stapels sind
  auf den Stand direkt nach dem Stapelschritt zurückgedreht und mit den echten
  Funktionen nachgestellt worden, jede Zeile durch die echte `deuteKostenart`.
  Daraus #1639 bis #1653.
- **2026-11-15, „Objekt anlegen" und „Rechnungen prüfen".** Vier Objekte,
  zehn Einheiten, elf Mietverhältnisse, 18 Mieter, 60 Belege, **21 Notizen**.
  Daraus #1715 bis #1728.
- **2026-11-16, eine Durchsicht am Code**, nicht nachgestellt: daraus #1740
  („ein Serverfehler bei einem Tester meldet sich bei niemandem") und #1741
  (Wartezeiten am echten Server messen).

**Was weiterhin niemand von Hand gesehen hat, ist das Arbeiten zu zweit auf
getrennten Beständen** — der Isolationstest behauptet es für jede Tabelle mit
316 geschriebenen Fällen, und er ist auf diesem Commit in der CI grün; ein
Mensch hat es nicht benutzt. **Und niemand hat die Anwendung im Internet
benutzt**, weil es sie dort nicht gibt. Die Generalprobe dafür ist
aufgeschrieben (#1431: Lasse und Nico legen je zwei bis drei neue Objekte in
frischen Konten online an) und steht offen.

---

## 3. Offene Entscheidungen

### Status `offen` (5)

| ID | Frage |
|---|---|
| **0022** | Eingabemaske und Auffindbarkeit je Kostenart |
| **0028** | Ob mehrdeutige Kostenarten das System statt der Nutzer entscheidet |
| **0062** | Zahlungsauslösung — weder entschieden noch gebaut |
| **0197** | Ob Migrationen einen Zeitstempel statt einer laufenden Nummer bekommen |
| **0276** | Ob ein Konto mehrere Eigentümer führt, denen je Objekte gehören — bewusst vertagt |

**Die Liste ist um einen Eintrag kürzer geworden**, und der Abgang ist 0408
(siehe „Entscheidungsablage"). Die fünf, die bleiben, sind dieselben wie am
12.10. und am 07.10.: in fünf Wochen und bei 157 neuen Entscheidungen (345 am
12.10., 502 heute) ist keine von ihnen entschieden worden.

`docs/entscheidungen/KARTE.md` führt im Abschnitt „Offene Fragen" fünf
Einträge, also dieselben fünf. Seit ADR 0418 kommen neue offene Fragen als
Issue; die Zahl kann damit nur noch fallen.

### Offene Wünsche (195)

**Einhundertfünfundneunzig offene Issues, die keine Pull Request sind**, von
521 insgesamt — gezählt am 2026-11-16 über die Schnittstelle, nicht aus dem
Commit. Seit dem Zusammenführen der ersetzten Fassung (#1580, 2026-11-09,
11:15 Uhr UTC) sind **einundsechzig dazugekommen und siebzehn geschlossen**;
sieben der einundsechzig neuen sind wieder geschlossen worden.

**Das Verhältnis ist deutlich besser als in der Vorwoche und bleibt schlecht:**
auf eine geschlossene kommen dreieinhalb neue. Am 09.11. waren es 27 zu 2, am
02.11. 34 zu 9.

**Alle siebzehn geschlossenen tragen den Meilenstein, und sechzehn sind an
zwei Tagen geschlossen worden**: fünfzehn am 2026-11-13, einer am 11.11.
(#1548) und einer am 14.11. (#1626). Das ist keine Nebensache, sondern das
erste Mal, dass diese Datei eine Nachprüfungsrunde als Ereignis sehen kann:
`ABLAUF.md` verlangt seit dem 08.10., dass ein Issue erst nach der Nachprüfung
schließt, und ein Merge schließt nichts. Am 13.11. hat jemand diese Runde
gefahren.

Die Erstelldaten der offenen sagen mehr über diese Tage als jede Einteilung
nach Themen:

| Aufgemacht am | Offene Wünsche |
|---|---|
| 2026-11-16 | 23 |
| 2026-11-09 | 14 |
| 2026-11-10 | 12 |
| 2026-10-24, 2026-10-15, 2026-10-09 | je 11 |
| 2026-10-29 | 10 |
| 2026-10-28 | 9 |
| 2026-10-22, 2026-10-16 | je 8 |
| 2026-11-02, 2026-10-26 | je 7 |
| 2026-11-03, 2026-10-13 | je 6 |
| 2026-10-30, 2026-10-12, 2026-10-05 | je 5 |
| 2026-10-14 | 4 |
| 2026-11-05, 2026-11-04, 2026-10-27, 2026-10-19 | je 3 |
| 2026-11-11, 2026-10-10, 2026-10-06, 2026-10-02, 2026-09-29 | je 2 |
| 2026-11-15, 2026-11-14, 2026-11-12, 2026-10-23, 2026-10-18, 2026-10-01, 2026-09-30, 2026-09-28, 2026-09-22, 2026-09-21, 2026-09-14 | je 1 |

**Dreiundzwanzig an einem Tag, und der Tag ist heute.** Sie kommen aus dem
Durchlauf vom 15.11. (#1715 bis #1728), aus der Durchsicht am Code (#1740,
#1741) und aus dem, was beim Abstimmen der Testfälle dazukam (#1742 bis
#1747).

### Der Meilenstein Testnutzer-Start

**Seit dem 2026-10-29 steht eine Liste vor allen anderen**, und sie steht nicht
nur in `AGENTS.md`, sondern als Meilenstein bei GitHub. Rund zehn Vermieter aus
Familie und Freundeskreis sollen ein Konto bekommen, online mit ihren eigenen
Unterlagen arbeiten und danach allein weitermachen.

**Einhundertfünf offene und fünfundzwanzig geschlossene Issues** trägt der
Meilenstein heute, also 130 Karten, von denen neunzehn Prozent erledigt sind.
Vor einer Woche waren es 65 und 8, also 73 Karten. **Die Liste ist um
siebenundfünfzig Karten gewachsen und um siebzehn abgearbeitet worden**
— beides sind die höchsten Werte, die diese Datei kennt, und das erste Mal,
dass der Anteil des Erledigten gestiegen ist.

**Die einhundertfünf offenen sind nicht gleich alt** — gezählt nach dem Tag,
an dem sie aufgemacht wurden: einer vom 29.09. (#472), drei vom 05.10., acht
aus dem Lauf vom 09.10., drei vom 13.10., sechs vom 15.10. und 16.10., drei vom
19.10., sechs vom 22.10., drei vom 26.10., sechs vom 28.10., zehn vom 29.10.
und **sechsundfünfzig aus den beiden Wochen seither**, davon zwanzig von heute.
**Neununddreißig der einhundertfünf sind älter als der Meilenstein selbst**:
sie sind nicht für den Testnutzer-Start aufgeschrieben worden, sondern dafür
**ausgewählt**.

**Neunzig offene Issues liegen außerhalb**, also zum ersten Mal weniger als
innerhalb (vor einer Woche 86 zu 65). `AGENTS.md` sagt, ein Issue außerhalb
werde nur auf ausdrücklichen Zuruf angefangen und dann gesagt, dass es
außerhalb liegt. Dass das eingehalten wird, prüft nichts, und diese Fassung
kann es auch nicht messen.

**Vier Wünsche tragen das Etikett `freigabe-im-voraus`** (ADR 0387): #1040,
#1322, #1325 und neu **#1715** (der Zähler mit Balken beim Lesen) —
Serverdateien, die Nico ohne Rückfrage ändern darf.

Die vier zähesten, alle seit der Fassung vom 28.09. unverändert offen und keine
davon im Meilenstein:

| Wunsch | Seit | Was |
|---|---|---|
| #87 | 2026-09-14 | Rechtsgrundlagen für die Prüfung nachliefern und die Regeln scharf schalten |
| #283 | 2026-09-21 | die Befundsätze gehören der Oberfläche — heute schreibt sie der Kern |
| #297 | 2026-09-22 | `datenschutz_akzeptiert` speichert eine Einwilligung, die es nicht mehr gibt |
| #441 | 2026-09-28 | Schreiben an Mieter aus Vorlagen — ausdrücklich ein neuer Produktbereich |

**#698 ist weiter zur Hälfte gebaut**, und an #698, #1347 und #1348 hat sich
in dieser Woche nichts bewegt: das Herausgeben steht seit dem 28.10. (ADR 0424),
ein Konto vollständig zu entfernen geht seit dem 30.10. von Hand über
`scripts/konto-entfernen.mjs` (#1427, geschlossen) — **aber der Vermieter kann
sein Konto in der Anwendung nicht entfernen** (#1347, offen).

### Offene Punkte an Entscheidungen, die Arbeit sind

| Woher | Was |
|---|---|
| 0036 | **124 Unterlagen mit Mieternamen, Beträgen und mindestens einer Bankverbindung sind am 2026-09-01 an das Modell gegangen, bevor die Grundlage dafür gelesen war.** Nachzuholen ist nicht der Vertrag — den gibt es —, sondern die Frage, ob und was die betroffenen Mieter davon erfahren müssen; ADR 0016 führt sie als Rechtsfrage |
| 0067 | das Token liegt im `localStorage` statt in einem `httpOnly`-Cookie; kein Passwortwechsel. **Zwei der offenen Punkte sind überholt und stehen noch da**: „Kein Abmelden" (gebaut am 18.10.) und der Punkt vom 2026-09-08 über die offene Selbstregistrierung am Dienst (aus seit dem 18.10.) |
| 0068 | das Protokoll wird nirgends in der Anwendung angezeigt, und es wird nichts gelöscht oder verdichtet; dasselbe gilt für `verlauf` (0265), `entfernung` (0330), `leseverbrauch` (0397), `klickspur` (0441) und `feedback` (0442) — **sechs Tabellen, die mitschreiben, zwei davon ohne jeden Leseweg** |
| 0016 | Löschkonzept und Verzeichnis der Verarbeitungstätigkeiten fehlen; fällig mit Stufe C beziehungsweise B. ADR 0438 weicht davon befristet ab, hebt es aber nicht auf |
| 0041 | ob die sechs Zähler, die jede Einreichung bewegt, beweglich werden — besprochen am 22.09., seither nicht entschieden; die Messung darunter fällt in der Zahl und steigt im Anteil (52 von 120 nach 76 von 198) |
| 0128 | die Rechenwege der HeizkostenV fehlen (§ 9, § 9a, § 9b); das Baujahr bleibt Pflichtfeld ohne Verwendung. Drei der vier Rechtsfragen vom 26.10. fallen hierher |
| 0143 | **Befund 6 der Durchsicht vom 22.10. ist offen und trägt keine ADR**: eine Ausgangsfassung im Entwurf austauschen und direkt freigeben. Die Migration sagt selbst, das sei „eine Entscheidung, keine Sperre" |
| 0397 | welche weiteren Abläufe über mehrere Tabellen eine Funktion bekommen — die Übernahme ist nicht mitentschieden; dazu die Höhe der Lesegrenze, die ADR 0489 in dieser Woche für das Lesen beantwortet hat |
| 0450 | **die Sicherung ist eingerichtet und läuft nicht**: die sieben Angaben bei GitHub fehlen, siebzehn Läufe sind rot. Punkt 5 — der einmal geübte Rücksprung — ist nie gelaufen, und erst er erfüllt Stufe B Punkt 2 aus ADR 0016 |
| 0439 | Punkt 1 und 2 sind gebaut, aber nie ausgeführt: „Online stellen" hat null Läufe, und die Datenbank der Tester gibt es nicht |
| 0464 | entschieden, dass ein Konto den Server nicht für alle anhält — **#1549 ist offen**, und was davon gebaut ist, sagt die Karte nicht |
| 0487 | die Verteilung je Teil des Jahres ist ausdrücklich **nicht gebaut**; Migration 0157 sagt das in ihrem eigenen Kopf |

**Abgegangen gegenüber dem 09.11. sind drei Punkte, und alle drei mit
derselben Einreichung**: ADR 0408 (siehe oben), die Startzeit der Sicherung und
der Befund an ADR 0441 über das sichtbare Passwort in der Klickspur. **Zwei
sind neu**: die nicht gebaute Jahresteilung an ADR 0487 und die offene Karte zu
ADR 0464.

### Rechtlich ungeprüft

**Einundneunzig** Entscheidungen führen eine Rechtsgrundlage mit
`geprueft: nein` — gezählt im Abschnitt „Rechtlich ungeprüft" der erzeugten
`KARTE.md`, wo die Liste steht und wo sie allein steht; diese Fassung zählt sie
und wiederholt sie nicht.

**An `557bdf6f` waren es zweiundachtzig.** In dieser Woche sind **sieben**
dazugekommen und **keine** abgegangen: 0475, 0476, 0482, 0484, 0487, 0494 und
0495. Dreißig der siebenunddreißig neuen Entscheidungen nennen überhaupt keine
Rechtsgrundlage; der Zuwachs ist also niedrig, weil wenig Recht berührt wurde,
nicht weil jemand etwas geprüft hätte.

**Die Linie ist unverändert: die ungeprüften Grundlagen wachsen mit den
Entscheidungen, und abgearbeitet wird keine.** Die vier Rechtsfragen vom
2026-10-26 (#1360 bis #1363 — CO2-Vermieteranteil, Gerätemiete der
Rauchwarnmelder, Einteilung nach § 35a EStG, Abrechnungsfrist) stehen alle vier
unverändert offen; in einundzwanzig Tagen ist keine beantwortet worden. Daneben
steht seit dieser Woche #1654 (CO2-Erstattung an Mieter, die selbst mit Gas
heizen) und #1672 (Wartung und Schornsteinfeger im gemischten Fall). Als
abgearbeitet zählt eine Grundlage erst, wenn `geprueft` in der Entscheidung auf
`ja` steht.

**Kein einziger Paragraphenverweis im Repository ist anwaltlich geprüft**, auch
nicht in `umlage.md` und nicht in `lohnkosten-35a.md`. Wunsch #87 verlangt es
seit dem 2026-09-14; #583, #991 und #1357 stellen weitere Rechtsfragen daneben,
und #1350 sagt für die Steuer ausdrücklich: erst den Steuerberater befragen,
dann entscheiden.

### Regeln ohne ADR (4)

`AGENTS.md` verweist bei den Regeln 2, 3, 4 und 5 weiterhin auf „ADR noch
offen". **Die Datei ist in dieser Woche gar nicht angefasst worden** — der Diff
gegen `557bdf6f` nennt weder `AGENTS.md` noch `ABLAUF.md`. Keine der vier
Angaben über die Absicherung ist nachgezogen worden, und die Liste der
überholten Sätze ist nicht kürzer:

- **Regel 2** nennt nur `lib/abrechnung/`. ADR 0045 regelt die Grenze zum
  Schlüsselraum und damit den größeren Teil; `lib/finanzen/` und `lib/ausgang/`
  deckt sie nicht, und das sind jetzt 3870 Zeilen.
- **Regel 3** heißt „kein LLM rechnet" und steht als „nicht maschinell
  geprüft". Seit ADR 0400 hält `scripts/pruefe-harte-regeln.mjs` eine Liste
  `MODELL_ERLAUBT` mit genau drei Orten und bricht ab, wenn ein vierter
  Aufruf dazukommt. Das ist nicht die Regel, sondern ihre Voraussetzung.
  Richtig wäre: ein Ort maschinell gehalten, der Inhalt nicht.
- **Regel 9** sagt, ein neuer Prüfbildschirm gehöre in die Liste
  `PRUEFBILDSCHIRME`, und „dass er dort steht, prüft **nichts**". Seit dem
  2026-10-16 prüft `components/__tests__/klar-gelesen-fertig.test.ts` genau
  das: er liest jede `.tsx` unter `components/` und `app/`, nimmt die, die
  `<Blattansicht` oder `useBlatt(` enthalten, und verlangt, dass jede davon
  entweder Prüfbildschirm ist oder in `AUSGENOMMEN` mit Grund steht — und
  umgekehrt. `PRUEFBILDSCHIRME` nennt drei Bildschirme (Mietvertrag, eigene
  Abrechnung, Rechnung), `AUSGENOMMEN` acht Dateien, dreizehn Fälle in der
  Datei. Unverändert gegenüber dem 09.11. und dem 02.11. — **obwohl ADR 0483
  in dieser Woche jedem Prüfbildschirm „Art ändern" gibt.**
- **Regel 10** sagt, „die Stellen vom 2026-10-12" stünden in
  `scripts/satzregeln-bestand.json`. Dort stehen seit dem 2026-11-04 die
  Stellen jenes Tages: 141 in 50 Dateien statt 484 in 147. Die Regel nennt
  weiterhin ein Datum, das nichts mehr bezeichnet, und ihr „keine darf
  dazukommen" trifft nicht, dass der Bestand in dieser Woche drei Stellen zu
  viel führt. Sie braucht ein neues Datum und einen Satz darüber, auf welchem
  Weg der Bestand sich ändern darf.

---

## 4. Was als nächstes ansteht

### Liegengeblieben

Sechs Punkte vom 09.11. standen hier. **Zwei sind vollständig abgegangen, einer
ist schlechter geworden, drei stehen unverändert.**

1. **Zu zweit auf getrennten Beständen arbeiten und zusehen, dass es hält.**
   Der Isolationstest behauptet es für jede Tabelle, mit 316 geschriebenen
   Fällen, und er ist auf diesem Commit in der CI grün — der Teil, der an der
   Maschine hängt, ist damit erledigt. **Von Hand gesehen hat es niemand**, und
   das ist der Punkt. **Zum zwölften Mal hier**, neu ausgezählt und nicht
   fortgeschrieben: `docs/STAND.md` kennt in der Geschichte von `main`
   vierzehn Fassungen vor dieser — die erste vom 2026-08-19, dazu dreizehn, die
   den Satz tragen, welche Fassung sie ersetzen; elf davon nennen diesen Punkt,
   und sieben haben ihn in genau dieser Liste. Diese ist die fünfzehnte
   Fassung, die zwölfte mit dem Punkt und die achte mit ihm in dieser Liste.
2. **Der Ledger der gehosteten Datenbank — und er ist wieder schlechter
   geworden.** Die letzte Lesung bleibt #1567 vom 2026-11-05: alles eingespielt
   bis auf 0151. Seither sind **zehn** Migrationen in den Baum gekommen, über
   die niemand etwas weiß, und das Issue trägt nach elf Tagen keinen
   Kommentar. Kein Workflow spielt nach einem Merge ein. **Zum sechsten Mal in
   dieser Liste.**
3. **Die Entscheidung über die beweglichen Zähler** (ADR gegen einen Teil von
   0041). **Zum achten Mal in dieser Liste.** Die Messung darunter ist in der
   Zahl besser und im Anteil schlechter geworden: 52 von 120
   Nachzieh-Zusammenführungen in dreißig Tagen mussten `STAND.md` oder
   `KARTE.md` von Hand auflösen, nach 76 von 198. Diese Fassung ist der vierte
   Beleg in Folge dafür, dass es ohne geht.
4. **Die Sicherung ist gebaut und läuft nicht** — jetzt siebzehn rote Läufe in
   Folge, vom 31.10. bis heute, alle sieben Angaben bei GitHub fehlen. Dass sie
   seit dem 12.11. nachts statt vormittags losgeht, ändert daran nichts. **Zum
   dritten Mal in dieser Liste.**
5. **Abgegangen: die Datenbanktests auf der Spitze.** Lauf 2853 auf
   `a21cd805` hat sie gefahren, 32 Dateien und 1093 Fälle, alle grün. Der
   Befund dahinter bleibt — der Umfangsschritt lässt sie bei 71 von 100 Läufen
   aus —, aber der Satz „auf diesem Commit ungeprüft" gilt diese Woche nicht.
6. **Abgegangen: die Antwort auf die Sicherheitsdurchsicht.** Der Zweig
   `origin/claude/optimistic-gauss-384a43` ist am 2026-11-11 als #1659
   eingereicht und zusammengeführt. Was er trägt, steht unter
   „Zusammenarbeit"; von den sechs Befunden der Durchsicht sind drei
   geschlossen (#1548, #1551, #1552) und drei offen (#1549, #1550, #1553).

### Zuerst

1. **Die Einrichtung des Betriebs zu Ende bringen oder den Zeitplan der
   Sicherung abstellen.** Eines von beiden, nicht keines.
   `docs/betrieb/online-stellen.md` nennt die Reihenfolge: erst die Datenbank
   der Tester, dann die Sicherung, dann Fly, und kein Tester bekommt ein Konto,
   bevor der Rücksprung einmal geübt ist (ADR 0438 Punkt 2). Heute steht davon
   der erste Schritt aus, und der siebzehnte Lauf ist rot. Das ist der Punkt,
   an dem der ganze Testnutzer-Start hängt: #1425 (Datenbank), #1426
   (Sicherung und Rücksprung), #1431 (Generalprobe), alle offen und alle am
   Meilenstein. **Vor einer Woche stand hier an erster Stelle der Zweig mit
   der Sicherheitsdurchsicht; der ist weg, und damit ist das jetzt der erste
   Punkt.**
2. **Die zehn Migrationen in die Übungsdatenbank einspielen, und dann
   entscheiden, ob das ein Workflow tut.** #1567 nennt beides und auch die
   Reihenfolge: `db push --dry-run`, dann `db push --linked`, dann `gen types`.
   Solange es von Hand geschieht, rechnet `localhost:3000` nach jedem Merge mit
   Migration keine Abrechnung mehr, und jede Nachprüfung an Nicos Konto steht
   still. **Vorsicht bleibt:** 0089 trägt eine kleinere Nummer als 0090 und
   0097 eine kleinere als 0098, obwohl beide später entstanden sind; steht der
   höhere Nachbar schon in der Datenbank, nimmt `db push` den niedrigeren nur
   mit `--include-all` mit.
3. **Die Karten schließen, deren Arbeit getan ist.** Drei stehen offen,
   obwohl der Baum sie erledigt hat: **#1502** (`zod`, seit dem 11.11. auf
   4.6.6 und ohne Befund), **#1529** (`--read-only`, seit heute 04:11 Uhr UTC
   in allen drei Skripten) und, mit einem Rest, **#1549** (ADR 0464 ist
   entschieden und die Tagesgrenzen liegen in 0150 und 0155). `ABLAUF.md` sagt,
   geschlossen werde erst nach der Nachprüfung — bei #1502 und #1529 ist die
   Nachprüfung ein Befehl. Am 13.11. ist eine solche Runde gefahren worden und
   hat fünfzehn Karten geschlossen; diese drei waren nicht dabei.
4. **Regel 10 und Regel 9 in `AGENTS.md` berichtigen.** Regel 10 nennt für die
   Sperrklinke ein Datum, das nichts mehr bezeichnet, und verbietet ein
   Dazukommen, während der Bestand drei Stellen zu viel führt. Regel 9 sagt,
   die Liste der Prüfbildschirme prüfe nichts, und seit dem 16.10. prüft sie
   ein Test. Beides sind Sätze über die eigene Absicherung, und beide sind
   falsch. **Zum vierten Mal steht Regel 10 hier.**
5. **Den Umfangsschritt der CI entscheiden.** Der Umfang aus `$VORHER..HEAD`
   plus `cancel-in-progress` lässt die Datenbankschritte bei 71 von 100 Läufen
   aus; auf der Spitze hat es diesmal gepasst, und das war Zufall des Diffs.
   **Zum sechsten Mal steht der Umfangsschritt hier.** Entweder die
   Datenbankschritte auf `main` immer fahren, oder den Kommentar in
   `pruefe.yml` berichtigen, der für diese vier Schritte das Gegenteil
   behauptet. Dazu gehört der rote Lauf 2781, der ohne Nacharbeit wieder grün
   wurde.
6. **Die Supabase-CLI festnageln, wo sie von Hand läuft.** Die CI hält
   2.117.0; `npx supabase` holt örtlich 3.1.0 und kündigt `--linked` ab, das
   in `ABLAUF.md`, in `AGENTS.md` und in sieben Skripten steht. Mit v4 bricht
   das. Eine Zeile Entscheidung, bevor es ein Vorfall wird.
7. **`npm run build` im frischen Klon lauffähig machen.** Der Schritt ist seit
   dem 30.10. in der CI und grün, aber er ist es mit gesetzten Umgebungswerten.
   Wer das Repository klont und `docs/oberflaeche/ARBEITSWEISE.md` folgt, liest
   einen Abbruch, der keiner ist. Eine Vorgabe in `next.config.ts` für den Fall
   „kein Betrieb, keine Adresse" würde es lösen. **Zum dritten Mal
   unverändert.**
8. **Die sechs toten Clientmethoden auflösen** — `uploadBestaetigen`,
   `uploadStufenLesen`, `abrechnungMietverhaeltnisBestaetigen`,
   `schluesseldurchsichtBestaetigen`, `abrechnungEinnahmenLaden`,
   `abrechnungEinnahmenBestaetigen`. Vier haben eine Route und keinen Weg
   dorthin; bei den beiden Einnahmen-Methoden ist die Route der Rest einer
   Seite, die ADR 0467 weggenommen hat. Entweder verkabeln oder entfernen.
   **Zum fünften Mal unverändert, und die Liste ist länger geworden.**

### Danach

- **Die einhundertfünf offenen Karten des Meilensteins abarbeiten**, und zwar
  in der Reihenfolge, die das Board führt. Neununddreißig von ihnen sind älter
  als der Meilenstein; sie stehen dort, weil Lasse sie ausgewählt hat.
- **Die 131 Satzregel-Stellen in der Oberfläche abbauen** (#1562). Der Server
  ist auf zehn herunter, und die Zahl steht im Titel des Issues. Das ist die
  zweite Hälfte der Arbeit, die vor zwei Wochen am Server geleistet wurde.
- **#1347 bauen** (Account entfernen, 30 Tage stilllegen). #1348 ist gebaut
  (ADR 0424), #1427 gibt dem Betreiber das Skript, aber der Vermieter kann sein
  Konto in der Anwendung nicht entfernen. Das ist die verbliebene Hälfte von
  #698 und hängt an ADR 0016 Stufe C, von der ADR 0438 befristet abweicht.
- **Die einundzwanzig Zweige auf `origin` abräumen** — hereinholen oder
  löschen. `ABLAUF.md` erlaubt zwei je Person; der älteste ist zehn Wochen alt,
  zwanzig sind über zwei Wochen unberührt. Drei von ihnen tragen fehlende
  Nummern, einer ist der Rest einer ersetzten Momentaufnahme. **In dieser Woche
  ist der Stapel zum ersten Mal kleiner geworden**, und zwar weil der
  gewichtigste Zweig eingereicht wurde — nicht weil aufgeräumt wurde.
- **Die vier Rechtsfragen vom 26.10. beantworten** (#1360 bis #1363) und das
  Ergebnis ins Fachwissen schreiben, nicht in eine ADR allein. Drei davon
  füllen die Lücke, die ADR 0128 seit Wochen offen hält; #1350 sagt für die
  Steuer, wer vorher zu fragen ist. In einundzwanzig Tagen ist keine bewegt
  worden, und zwei neue sind dazugekommen (#1654, #1672).
- **Ins Fachwissen schreiben, was die siebenunddreißig Entscheidungen dieser
  Woche über die Sache gelernt haben.** 187 Zeilen sind dazugekommen, nach drei
  Wochen ohne eine; das Verhältnis bleibt schief. Was in einer ADR steht, steht
  in der Begründung einer Wahl; was im Fachwissen steht, gilt unabhängig davon,
  wie gewählt wurde. **Die stärksten Kandidaten sind ADR 0487** (wer die Kosten
  der Zentralanlage trägt, wenn eine Einheit nicht angeschlossen ist) **und ADR
  0495** (was nie umlagefähig ist) — beide tragen einen Paragraphen mit
  `geprueft: nein`, und beide sind Aussagen über die Sache.
- **Die Befundsätze an die Oberfläche geben** (#283, seit dem 21.09.);
  `app/texte/` steht dafür da, der Meldungskatalog und die jetzt 243 Kennungen
  in `lib/meldungen.ts` sind die Grundlage.
- **Den Kopf von `meldungskatalog.md` nachziehen**: er nennt einen Codestand,
  der 1979 Commits zurückliegt, und seine Zeilenangaben zeigen ins Leere. Vor
  einer Woche waren es 1642.
- **Das Token in ein `httpOnly`-Cookie**, Passwortwechsel nachziehen (#699,
  im Meilenstein). „Passwort vergessen" ist entschieden und braucht keine
  Seite: der Link kommt von Hand (ADR 0452 Punkt 5).
- **Regel 1 maschinell absichern; die Angabe zu Regel 3 in `AGENTS.md`
  berichtigen; Regel 2 auf `lib/finanzen/` und `lib/ausgang/` ausweiten; vier
  ADRs für die Regeln 2 bis 5 nachziehen.** Dazu die zwei überholten offenen
  Punkte an ADR 0067 abhaken.
- **Befund 6 der Durchsicht vom 22.10. entscheiden** (eine Ausgangsfassung im
  Entwurf austauschen und direkt freigeben). Die Migration 0143 nennt ihn
  ausdrücklich als Entscheidung und nicht als Sperre; eine ADR dazu gibt es
  nicht. **Vor dem Testnutzer-Start wiegt er mehr**, weil dann fremde Token im
  Umlauf sind.
- **Die drei offenen Befunde der Sicherheitsdurchsicht abschließen**: #1549
  (ein Konto hält den Server nicht für alle an, entschieden in ADR 0464),
  #1550 (Skript in einer hochgeladenen XML-Rechnung) und #1553 (was die Tester
  über ihre Daten erfahren). Daneben steht seit heute #1740: ein Serverfehler
  bei einem Tester meldet sich bei niemandem.

### Sperren vor echten Daten

| Bedingung | Quelle | Stand heute |
|---|---|---|
| **Ob und was die Mieter darüber erfahren müssen, dass ihre Daten verarbeitet werden** — ausdrücklich eine Rechtsfrage, zu klären *vor* Stufe B. Seit dem 2026-09-01 zusätzlich eine nachzuholende: an jenem Tag sind 124 Unterlagen übermittelt worden, bevor die Grundlage gelesen war | 0016, 0036 | offen; daneben #1553 über das, was die **Tester** erfahren müssen, und seit heute #1743 über die Verantwortung des Vermieters für die Daten seiner Mieter |
| **Automatische Sicherung und ein einmal tatsächlich durchgeführter Rücksprung** | 0016 Stufe B, 0450 | **gebaut, nie gelaufen**: siebzehn rote Läufe, „Ruecksprung ueben" null Läufe |
| **Eine Laufzeitumgebung, die den eigenen Belegweg trägt** | 0299, jetzt 0439 | **entschieden** (Fly, Frankfurt), nie online gestellt |
| ADR 0007 Punkte 2, 3 und 5 vollständig und extern geprüft | 0007, jetzt 0432 | entschieden, extern nicht geprüft |
| Externes Sicherheitsreview auf Policies, Storage, Migrationskette | 0007, 0010 | offen. Die eigene Durchsicht vom 04.11. ist zur Hälfte abgearbeitet; eine eigene ist keine externe |
| Drittlandsübermittlung mit einem Datenschutzberater klären | 0003 | offen |
| Paragraphenverweise am Gesetzestext gegenlesen | `schema-README.md`, #87 | offen |

**ADR 0438 ist das Gegenstück dazu und gehört hierher**: der Testnutzer-Start
weicht **befristet** von Stufe C aus ADR 0016 ab. Was eine Befristung wert ist,
hängt daran, dass jemand sie führt; maschinell geprüft wird sie nicht.
ADR 0396 Punkt 8 nennt daneben weiter, was erst vor dem Livegang gebaut wird:
Registrierung, Zustimmung zu den AGB mit Zeitpunkt und Fassung (#297),
„Passwort vergessen", Löschen und Herausgeben mit Fristen (#698, #1347) und
eine Anmeldegrenze je Absender — die ist seit dem 30.10. gebaut und seit dem
11.11. auch entschieden abgelegt (ADR 0408 auf `ersetzt`).

### Nicht als nächstes

ADR 0111: kein dritter Bereich ohne eine ausdrückliche Entscheidung, die ihn
aufnimmt. Die Messschwelle aus 0002 ist aufgehoben; die neue ist schwächer und
nicht maschinell geprüft. **Die Wünsche, die davorstehen, sind weiter neun, und
in dieser Woche ist keiner dazugekommen:** #441 (Schreiben an Mieter aus
Vorlagen, ausdrücklich „neuer Produktbereich"), #751 (Excel-Tabelle
hochladen), #1013 (Annahmestelle für Warteliste und Kontaktformular), #1345 und
#1346 (Fristen, Katalog und Oberfläche), #1356 (eine eigene Eingangsadresse je
Konto, über die Rechnungen per E-Mail ankommen), #1358 (Volltextsuche über den
gelesenen Inhalt aller Dokumente), #1497 (die Buchhaltung des WEG-Verwalters)
und #1509 (ein Kontoinformationsdienst zum Verbinden des Bankkontos). Zu den
Fristen liegt ADR 0412 fertig auf einem Zweig; wer sie hereinholt, entscheidet
damit auch, ob das ein eigener Bereich ist oder ein Teil der Abrechnung.

**#1509 ist der einzige der neun, der am Meilenstein steht.** Was heute an
seiner Stelle steht, ist ADR 0458 — der Vermieter klickt die bezahlten Monate
selbst an. Das Fenster dazu ist gebaut und seit dem 13.11. nachgeprüft (#1539
geschlossen); es ist ausdrücklich der Weg ohne Bankanbindung.

**#1497 bleibt der weitreichendste**, und er ist als Thema aufgeschrieben und
nicht als Vorhaben. Er betrifft nicht eine Funktion, sondern die Frage, wer der
Nutzer ist: ADR 0111 nennt als Produkt die Arbeitsumgebung für den
selbstverwaltenden Kleinvermieter. Eine Eigentümergemeinschaft ohne bezahlten
Verwalter ist etwas anderes.

Die Bewertung vor dem Kauf (ADR 0349, #1051) ist **kein** dritter Bereich: sie
rechnet in `lib/finanzen/` und gehört damit zu dem Bereich, den ADR 0111 am
2026-09-17 aufgenommen hat. `kaufbewertung.ts` und
`kaufbewertung-vorgaben.ts` sind seit dem 2026-10-13 nicht angefasst worden —
fünf Wochen.
