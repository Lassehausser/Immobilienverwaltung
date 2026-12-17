---
id: 0033
titel: Jede maschinell pruefbare harte Regel bekommt eine Absicherung, die nicht am Werkzeug haengt
status: entschieden
datum: 2026-09-01
bereich: betrieb
betrifft:
  - scripts/pruefe-harte-regeln.mjs
  - .githooks/pre-commit
  - .github/workflows/pruefe.yml
  - AGENTS.md
grundlage: []
verwandt: [0005, 0006, 0023, 0024]
ersetzt:
geprueft: entfaellt
---

## Kontext

Die harten Regeln 2 (Rechenkern ohne Abhaengigkeiten), 4 (Migrationen
unveraenderlich) und 7 (`package.json` freigabepflichtig) hingen allein an
`.claude/hooks/wache.mjs`. Dieser Hook ist in `.claude/settings.json` an die
Werkzeuge `Edit`, `Write` und `MultiEdit` gehaengt.

Eine Datei, die ueber die Kommandozeile geschrieben wird, laeuft daran vorbei.
Bei der Gedaechtnispruefung am 2026-09-01 ist das aufgefallen, weil der Assistent
saemtliche Aenderungen jenes Tages ueber Bash geschrieben und den Hook damit
kein einziges Mal ausgeloest hat.

Fuer die Entscheidungsablage ist dieselbe Luecke seit ADR 0023 geschlossen:
`scripts/adr-unveraendert.mjs` laeuft zusaetzlich im pre-commit und in der CI.
`.githooks/pre-commit` benennt den Grund woertlich: "Wird eine Datei ueber die
Kommandozeile geschrieben, greift er gar nicht. Im pre-commit ist egal, womit
geschrieben wurde." Fuer die drei Regeln oben gab es diese zweite Schicht nicht.

## Entscheidung

Jede maschinell pruefbare harte Regel bekommt eine Absicherung, die nicht an der
Wahl des Werkzeugs haengt.

`scripts/pruefe-harte-regeln.mjs` prueft im pre-commit die vorgemerkten Dateien:

- **Regel 2:** eine Datei unter `lib/abrechnung/` mit verbotenem Import oder
  Zugriff wird abgewiesen. Keine Aufhebung.
- **Regel 4:** eine Aenderung oder Loeschung an einer bereits vorhandenen
  Migration wird abgewiesen. Keine Aufhebung.
- **Regel 7:** eine Aenderung an `package.json` wird abgewiesen, es sei denn,
  `FREIGABE=ja` steht in der Umgebung des Commits.

Regel 2 laeuft zusaetzlich in der CI ueber den ganzen Baum, nicht nur ueber die
Aenderung. Damit faellt auch auf, was auf einem anderen Weg hereingekommen ist.

## Begruendung

Der Werkzeug-Hook und der pre-commit schuetzen gegen Verschiedenes. Der erste
haelt den Assistenten auf, bevor Schaden entsteht, und kann dabei erklaeren,
warum. Der zweite haelt jeden Weg auf, auch die Kommandozeile, ein fremdes
Werkzeug oder einen Menschen in Eile. Erst beide zusammen machen aus der Regel
eine Zusage.

AGENTS.md sagt ueber sich selbst, eine Regel ohne maschinelle Absicherung sei
unzuverlaessig. Eine Absicherung, die von der Wahl des Schreibwerkzeugs abhaengt,
ist der halbe Fall davon, und der ist schlechter als der ganze: sie sieht
vorhanden aus.

Die Aufhebung bei Regel 7 ist noetig, weil der pre-commit auch fuer den Gruender
gilt und dieser Abhaengigkeiten legitim freigibt. Ohne Ausweg koennte er eine von
ihm selbst beschlossene Aenderung nicht committen. `FREIGABE=ja` ist eine
Handlung und kein Standardwert, dieselbe Bauart wie `ISOLATIONSTEST=ja` in
ADR 0024. Regel 2 und Regel 4 brauchen keinen Ausweg: eine Abhaengigkeit im
Rechenkern und eine geaenderte Migration sind in keinem Fall richtig.

## Verworfene Alternativen

**Den Werkzeug-Hook auf Bash ausweiten.** Ein PreToolUse-Hook haengt am
Werkzeugnamen. Einer Bash-Zeile ist nicht anzusehen, welche Datei sie schreibt,
ohne den Befehl zu zerlegen, und jede Zerlegung laesst sich umgehen. Der
pre-commit sieht dagegen das Ergebnis und muss nichts erraten.

**Regel 7 hart abweisen, ohne Ausweg.** Konsequent und unbrauchbar: der
Gruender koennte keine Abhaengigkeit mehr aufnehmen, die er selbst freigegeben
hat.

**Nur in der CI pruefen.** Der Verstoss waere dann bereits committet, und bei
einer Migration bedeutet committet in der Regel auch schon angewendet. Der
pre-commit haelt ihn davor auf.

**Die Pruefung in `wache.mjs` verlagern und von dort aufrufen.** Waere die eine
Fassung statt zweier. `.claude/settings.json` sperrt `.claude/hooks/` fuer das
Werkzeug, der Assistent kann die Datei also nicht aendern. Siehe Folgen.

## Folgen

Neu: `scripts/pruefe-harte-regeln.mjs`. Eingehaengt in `.githooks/pre-commit`
und, im Modus ueber den ganzen Baum, in `.github/workflows/pruefe.yml`.

AGENTS.md nennt bei den Regeln 2, 4 und 7 jetzt beide Schichten.

**Die Liste der verbotenen Importe steht doppelt**, in `.claude/hooks/wache.mjs`
und im neuen Skript. Das ist ein bekannter Mangel: eine Ergaenzung an einer
Stelle ohne die andere laesst die beiden auseinanderlaufen. Aufgeloest wird das,
indem `wache.mjs` das Skript aufruft statt die Pruefung zu wiederholen. Diese
Aenderung kann nur der Gruender vornehmen, weil `.claude/settings.json` den
Ordner fuer das Werkzeug sperrt.

2026-09-01: **Der Aufrufweg dafuer ist gebaut.**
`node scripts/pruefe-harte-regeln.mjs <pfad>` prueft Regel 2 an einer einzelnen
Datei im Arbeitsbaum und schweigt im Gutfall. Das ist dieselbe Form, in der
`wache.mjs` bereits `scripts/adr-unveraendert.mjs <pfad>` aufruft. Damit ist die
Zusammenfuehrung ein Austausch von sechsunddreissig Zeilen gegen neun. Bis der
Gruender sie vornimmt, bleibt die Liste doppelt.

2026-09-01: **Erledigt.** Der Gruender hat den Block in `wache.mjs` durch den
Aufruf ersetzt. Die Liste der verbotenen Pakete steht nur noch in
`scripts/pruefe-harte-regeln.mjs`. Alle drei Pruefpunkte lesen damit aus
derselben Quelle: der Werkzeug-Hook beim Schreiben, der pre-commit an der
Vormerkung, die CI ueber den ganzen Baum. Am Hook selbst nachgewiesen, mit
nachgestelltem Werkzeugereignis: verbotener Import Exit 2, saubere Datei
Exit 0, Entscheidungsakte und vorhandene Migration unveraendert.

Ein Commit, der `package.json` aendert, verlangt ab jetzt `FREIGABE=ja` davor.
Das gilt auch fuer den Gruender.

## Offene Punkte

Regel 1 (jede Division laeuft durch `geld.ts`) ist weiterhin nicht maschinell
geprueft. `npm run pruefe:geld` prueft, dass die Rundung stimmt, nicht, dass
anderswo keine Division steht. Eine Pruefung auf `/` ausserhalb von `geld.ts`
waere machbar und wuerde zunaechst viele richtige Faelle treffen.

Regel 3 (kein LLM rechnet) bleibt ohne Absicherung. Sie laesst sich erst pruefen,
wenn es eine LLM-Anbindung gibt, gegen die man pruefen kann.

Regel 8 (kein Dokument ohne Freigabe) hat noch keinen Code und deshalb noch
nichts zu pruefen.

Die Aufhebung `FREIGABE=ja` wird nicht protokolliert. Wer sie benutzt hat und
wofuer, steht nur im Commit selbst.
