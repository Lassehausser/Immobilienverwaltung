---
id: 0087
titel: next dev schreibt nicht in die Regeldatei, der Schalter dafür steht in next.config.ts
status: entschieden
datum: 2026-09-11
bereich: betrieb
betrifft:
  - next.config.ts
  - AGENTS.md
  - CLAUDE.md
grundlage:
verwandt: [0005]
ersetzt:
geprueft: nein
---

## Kontext

Seit dem 2026-09-08 hängt `next dev` beim Start zehn Zeilen an `AGENTS.md`,
eingerahmt von `<!-- BEGIN:nextjs-agent-rules -->` und
`<!-- END:nextjs-agent-rules -->`. Geschrieben hat das niemand von uns. Der
Block nennt seine Quelle selbst, und sie stimmt:
`node_modules/next/dist/server/lib/generate-agent-files.js`, aufgerufen aus
`start-server.js` über `app-info-log.js`. Gemeldet als Issue #24 von Nico, am
Skript und am Diff nachgesehen und nicht vermutet.

Der Inhalt ist eine Anweisung an KI-Assistenten: diese Next.js-Fassung weiche
von ihrem Training ab, vor dem Schreiben sei die Anleitung unter
`node_modules/next/dist/docs/` zu lesen. Dazu ein Absatz, der die eigene
Aufnahme in den Commit empfiehlt.

**Am 2026-09-11 gegen Next 16.3.0 nachgemessen**, mit echten Aufrufen der
beteiligten Funktionen in Wegwerfordnern und nicht aus dem Skript gelesen.
Vier Befunde, zwei davon erst im zweiten Anlauf:

1. **Geschrieben wird nur, wenn ein KI-Assistent den Server startet.**
   Die Aufrufstelle fragt `@vercel/detect-agent`, und das prüft
   Umgebungsvariablen wie `CLAUDECODE`, `CURSOR_AGENT` oder `GEMINI_CLI`.
   Startet ein Mensch `next dev` im eigenen Terminal, passiert nichts. Der
   Block entsteht also ausschließlich in unseren Sitzungen — was erklärt,
   warum er am 2026-09-08 zum ersten Mal auftauchte und nie jemandem sonst.
2. **Es gibt einen Abschalter: `agentRules: false` in `next.config.ts`.**
   `start-server.js` prüft `initResult.agentRules !== false`, bevor es
   überhaupt in die schreibende Funktion geht. Bestätigt an drei Stellen: im
   Prüfschema (`config-schema.js`, `z.boolean().optional()`), in Nexts eigener
   Startmeldung („Set `agentRules: false` in next.config to disable") und in
   der mitgelieferten Doku (`docs/01-app/02-guides/ai-agents.md`, Abschnitt
   „Opting out"). Durch Nexts eigenen Konfigurationslader geführt: leer →
   schreibt, `false` → schreibt nicht, `true` → schreibt.
3. **Der Block selbst verschweigt den Schalter.** Die Doku nennt ihn, die
   Startmeldung nennt ihn. Der Text, der in der Regeldatei landet, nennt ihn
   nicht — er empfiehlt stattdessen, ihn mit der eigenen Arbeit zu committen,
   dann bleibe der Baum sauber. Nicos Wunsch sagt ausdrücklich, er habe nur
   nach Umgebungsvariablen im Skript gesucht; dort steht der Schalter nicht.
4. Ersatzweise, ohne Schalter: `hasCurrentAgentRules()` sieht **beide**
   Dateien an, `AGENTS.md` und `CLAUDE.md`. Steht der aktuelle Block in einer
   von beiden, wird nichts geschrieben. Die Vorfahrt ist nicht symmetrisch —
   trägt `CLAUDE.md` den Block, wird `AGENTS.md` gar nicht geöffnet. Der
   Blocktext entsteht aber bei jedem Aufruf neu aus der eingebauten Fassung:
   ändert Next ihn, wird wieder geschrieben, und jede Lösung, die den Text
   festhält, muss bei einem Upgrade nachgezogen werden.

**Berichtigung.** Eine erste Fassung dieser Entscheidung, nie zusammengeführt,
behauptete im Kontext, es gebe keinen Abschalter, und stellte deshalb vier
Kandidaten als offene Frage. Das war falsch: gesucht worden war nur in der
Datei, die schreibt, nicht in der, die sie aufruft. Der Fehler steht hier,
damit die nächste Suche an der richtigen Stelle beginnt.

**Warum es mehr ist als ein schmutziger Arbeitsbaum.** `AGENTS.md` gehört
nach `.github/CODEOWNERS` Lasse; wer sie mit `git add -A` einsammelt, macht
aus einem Oberflächen-Paket eine Änderung in seinem Bereich, und der CI-Lauf
`zustaendigkeit` wartet dann auf seine Freigabe. Und es ist die Regeldatei —
dieselbe, deren Regel 0 ein Prüfsignal gegen stillen Kontextverlust ist. Ein
Signal, in dessen Datei eine Abhängigkeit schreiben kann, ist ein schwächeres
Signal.

## Entscheidung

`next.config.ts` führt `agentRules: false`. Next schreibt damit in keine der
beiden Dateien, unter keiner Bedingung.

Der Hinweis auf die gebündelte Next-Doku entfällt damit aus `AGENTS.md`. Ob er
in `docs/oberflaeche/ARBEITSWEISE.md` nachgetragen wird, entscheidet Nico als
Eigentümer dieser Datei; diese Entscheidung verlangt es nicht und verbietet es
nicht.

## Begründung

Die Wahl ist nur deshalb eine Entscheidung und keine Reparatur, weil bei der
ersten Sichtung kein Weg ohne Nachteil zu sehen war: fremder Text im eigenen
Regelwerk, ein dauerhaft schmutziger Arbeitsbaum, oder eine Absprache ohne
maschinelle Sicherung. Der Schalter hat keinen davon.

Er stoppt das Schreiben an der Quelle, nicht an einer der Folgen. Er ist eine
dokumentierte Einstellung des Pakets und übersteht damit ein Upgrade, während
jeder festgehaltene Blocktext beim nächsten Textwechsel wieder überschrieben
wird. Er hält beide Dateien frei von Text, den niemand von uns geschrieben
hat. Und er kostet eine Zeile in einer Datei, die ohnehin dazu da ist, das
Paket einzustellen.

Dass der Block seine eigene Aufnahme empfiehlt und den Schalter verschweigt,
ist kein Grund gegen den Block — der Text ist sachlich richtig —, aber ein
Grund, die Entscheidung nicht ihm zu überlassen.

## Verworfene Alternativen

**Den Block in `CLAUDE.md` aufnehmen.** Gemessen wirksam: `AGENTS.md` wird
dann nicht mehr geöffnet. Verworfen, weil der fremde Text trotzdem in einer
Datei stünde, die Lasse gehört und die als Kontext geladen wird, und weil er
bei jedem Textwechsel von Next nachgezogen werden müsste. Vor dem Fund des
Schalters war das die Empfehlung.

**Den Block in `AGENTS.md` aufnehmen** (Nicos Vorschlag im Wunsch). Gemessen
wirksam. Verworfen: der Text eines Pakets stünde dauerhaft in der Regeldatei,
das dritte Problem wäre damit nicht gelöst, sondern besiegelt. Und es ist der
Weg, den der Block in eigener Sache empfiehlt.

**Eine Prüfung im pre-commit, die den Block abweist.** Verworfen als
alleiniger Weg: behandelt die Folge, nicht die Ursache — der Baum ist nach
jedem Start schmutzig, und jeder wirft den Block von Hand weg. Mit dem Schalter
gibt es nichts mehr abzuweisen.

**Bewusst dulden und in `ABLAUF.md` festhalten.** Verworfen: eine Absprache
ohne maschinelle Sicherung, genau die Art Regel, die `AGENTS.md` als
unzuverlässig einstuft.

**Die Erkennung des Assistenten unterdrücken** (`CLAUDECODE` und Verwandte
beim Serverstart entfernen). Nicht ernsthaft erwogen: fragil, und es würde
alles andere mit abschalten, was Next für Assistenten anders macht.

## Folgen

- 2026-09-11: Die eine Zeile kommt in einer eigenen Einreichung, getrennt von
  dieser, nach `ABLAUF.md`.
- 2026-09-11: `next.config.ts` gehört per Auffangzeile in `CODEOWNERS` Lasse,
  ist inhaltlich aber eine Datei der Oberfläche. Für eine Zeile unerheblich;
  spätestens, wenn dort mehr steht, ist die Zuständigkeit zu klären.
- 2026-09-11: Bei einem Next-Upgrade ist zu prüfen, ob der Schlüssel
  `agentRules` noch gilt. Steht er nicht mehr im Schema, weist Next ihn beim
  Start als unbekannt aus — das fällt auf, es ist kein stiller Ausfall.

## Offene Punkte

- 2026-09-11: Ob der Hinweis auf `node_modules/next/dist/docs/` in
  `docs/oberflaeche/ARBEITSWEISE.md` aufgenommen wird. Nicos Entscheidung.
