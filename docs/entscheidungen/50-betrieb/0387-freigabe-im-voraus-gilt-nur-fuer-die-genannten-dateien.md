---
id: 0387
titel: Lasse kann an einem Issue im Voraus freigeben, dass Nico bestimmte Serverdateien ändert; die Freigabe gilt nur für die genannten Dateien, nur für Nico, nur solange das Issue offen ist, und nie für den Rechenkern, die Datenbank, die Abhängigkeiten und die Prüfungen selbst
status: entschieden
datum: 2026-10-16
bereich: betrieb
betrifft:
  - scripts/pruefe-geschuetzte-pfade.mjs
  - .github/workflows/zustaendigkeit.yml
  - tests/geschuetzte-pfade.test.ts
  - ABLAUF.md
grundlage: []
verwandt: [0043, 0053, 0059, 0334]
ersetzt:
geprueft: entfaellt
---

## Kontext

Seit ADR 0059 wird eine Freigabe fällig, wenn eine Einreichung die
Besitzgrenze aus `.github/CODEOWNERS` überschreitet. Der ganze Servercode
(`lib/`, `app/api/`, `tests/`) gehört Lasse. Ändert Nico dort eine Zeile,
bleibt `zustaendigkeit` rot, bis Lasse freigibt.

Der Testlauf vom 2026-10-15 brachte fünfzehn Issues. Bei sechs davon baut
zuerst der Server und dann die Anzeige, obwohl die Entscheidung schon im Issue
steht und nur noch auszuführen ist. Lasse am 2026-10-16: „Ich will eigentlich
dass so kleine Sachen Nico machen kann ohne mich das beispiel bei der
monatsliste is eigentlich eine Sache die er gut entscheiden kann nur weil sie
im server lebt sollte ich sie nicht freigeben 1196 auch.“

Auf die Frage, ob eine solche Freigabe dann auch andere Stellen am Server
abdeckt: „das etikett erlaubt dann das bauen nur spezifisch dort oder könnte
in der einreichung auch andere sachen drinne sien die an ganz anderne stellen
am server bauen?“ Die Antwort sollte sein: nur dort.

Zwei Eigenschaften von GitHub machen ein einfaches Etikett unsicher, beide am
2026-10-16 gegen die Schnittstelle nachgesehen:

- Jeder mit Schreibrecht kann Etiketten setzen, also auch Nico. Der Verlauf
  des Issues nennt aber zu jedem Setzen, wer es war
  (`timelineItems`, `LabeledEvent.actor`).
- Jeder mit Schreibrecht kann fremde Kommentare bearbeiten. Der Kommentar
  behält dabei seinen Verfasser. Wer zuletzt bearbeitet hat, steht in
  `IssueComment.editor` und `lastEditedAt`.

Dazu kommt ein Befund an der Prüfung selbst: `zustaendigkeit.yml` führt
`scripts/pruefe-geschuetzte-pfade.mjs` aus dem Kopf des Zweiges aus. Eine
Einreichung, die das Skript ändert, wird also von ihrer eigenen Fassung
geprüft. GitHub Security Lab und die CodeQL-Hinweise zu `untrusted checkout`
raten, eine Prüfung, die über Fremdes entscheidet, vom Zielzweig zu nehmen
und nur die Daten der Einreichung zu lesen.

## Entscheidung

**Lasse kann an einem Issue im Voraus freigeben, dass Nico dort genannte
Serverdateien ändert. Die Prüfung `zustaendigkeit` erlässt dann die Freigabe
für genau diese Dateien und für sonst nichts.**

1. **Zwei Zeichen, beide von Lasse.** Das Etikett `freigabe-im-voraus` am
   Issue und ein Kommentar, dessen erste Zeile „Freigabe im Voraus für
   Nico“ lautet und darunter je Zeile eine Datei nennt
   (`- lib/abfluss.ts`). Es zählt nur die Aufzählung direkt unter der
   Kopfzeile. Das Etikett zählt nur, wenn das letzte Setzen von einer Person
   kam, der die Datei gehört. Der Kommentar zählt nur, wenn ihn eine solche
   Person geschrieben hat, er nicht ausgeblendet ist und jede Bearbeitung in
   seinem Verlauf von ihr selbst stammt.
2. **Nur die genannten Dateien.** Genaue Pfade, keine Ordner und keine
   Platzhalter. Eine neue Datei muss ebenfalls genannt sein. Jede andere
   Datei am Server braucht wie bisher eine Freigabe zum Stand.
3. **Nur für die genannte Person.** Die Freigabe gilt für den Handle in der
   ersten Zeile, nicht für jeden, der die Einreichung öffnet.
4. **Nur, solange das Issue offen ist.** Mit dem Schließen erlischt sie.
5. **Die Einreichung nennt das Issue.** Eine Zeile „Freigabe im Voraus:
   #1191“ in der Beschreibung der Einreichung. Gelesen wird sie frisch aus der
   Schnittstelle, nicht aus der Nutzlast des Ereignisses, weil ein Neustart
   die alte Nutzlast erbt.
6. **Nie im Voraus freizugeben** sind: der Rechenkern `lib/abrechnung/`,
   das Rechnen der Finanzen `lib/finanzen/`, der Vertrag `lib/rechnen.ts`, die
   Datenbank `supabase/` samt `lib/database.types.ts`, die Prüfungen und ihre
   Einstellung (`.github/`, `.githooks/`, `scripts/`, `.claude/`, der
   Isolationstest und der Test dieser Prüfung), alles unter `docs/` und jede
   Datei im Wurzelverzeichnis, also auch `package.json`, `tsconfig.json`,
   `AGENTS.md`, `ABLAUF.md` und die Einstellungen der Werkzeuge. Verglichen
   wird ohne Groß- und Kleinschreibung. Steht so eine Datei in der Liste,
   zählt die Zeile nicht, und die Prüfung sagt es.
7. **Die Prüfung läuft in der Fassung des Zielzweigs.** Der Workflow holt
   `scripts/pruefe-geschuetzte-pfade.mjs` aus `origin/main` und nicht aus der
   Einreichung. Was eine Einreichung an der Prüfung ändert, wirkt erst ab der
   nächsten.
8. **Eine Umbenennung zählt als zwei Dateien**: die gelöschte alte und die
   neue. Sonst ließe sich eine Datei des Kerns in eine freigegebene
   verschieben.
9. **Fällt etwas aus, ist die Richtung streng.** Fehlt eine Angabe, ist eine
   Zeile nicht lesbar oder antwortet die Schnittstelle nicht, gilt keine
   Freigabe im Voraus.

## Begründung

**Datei statt Etikett allein**, weil ein Etikett nur sagt, dass erlaubt ist,
und nicht, was. Lasses Frage war genau diese. Die Issues nennen die Stellen
schon unter „Was passiert ist, und warum“, die Liste kostet also nichts.

**Beide Zeichen von Lasse**, weil beides sonst von Nico selbst gesetzt werden
könnte, ohne dass es auffällt. Die Abfrage des Verfassers ist billig und
schließt das Schlupfloch, statt es als Abmachung stehen zu lassen.

**Nur genaue Pfade**, weil ein Ordner wie `lib/server/` den größten Teil des
Servers freigäbe. Die kleinste Freigabe, die die Aufgabe trägt, ist die
Datei.

**Erlöschen mit dem Issue**, weil eine Freigabe ohne Ende eine dauernde
Besitzverschiebung wäre. Die gehört in `.github/CODEOWNERS`, wo sie für jeden
sichtbar ist.

**Ausnahmen, die nie gelten**, weil dort die harten Regeln wohnen: Geld
rechnet nur der Rechenkern (Regel 1 und 3), Migrationen sind unveränderlich
(Regel 4), `package.json` ist freigabepflichtig (Regel 7), und wer die Prüfung
ändern darf, kann jede Grenze aufheben.

**Der ganze Bearbeitungsverlauf**, weil der letzte Bearbeiter allein eine
fremde Bearbeitung davor verdeckt, sobald der Verfasser später selbst noch
einmal bearbeitet.

**Die Prüfung vom Zielzweig**, weil die neue Ausnahme genau dort entschieden
wird, wo eine Einreichung bisher selbst mitreden konnte. Der Schritt ist klein
und schließt den Weg, das Skript in derselben Einreichung anzupassen.

## Verworfene Alternativen

**Ein Etikett ohne Dateiliste.** Lässt die ganze Einreichung durch, auch
Änderungen an Stellen, die mit dem Issue nichts zu tun haben.

**Einzelne Serverdateien in `.github/CODEOWNERS` an Nico geben.** Wäre eine
dauernde Verschiebung für eine Aufgabe, die nach einem Issue vorbei ist. Und
Dateien wie `lib/abfluss.ts` tragen Regeln, die über das Geld entscheiden.

**Ordner oder Platzhalter in der Liste.** Bequemer, aber jede Erweiterung des
Ordners wäre stillschweigend mit freigegeben.

**Die Freigabe an den Commit binden wie in ADR 0059.** Dann müsste Lasse nach
jedem Nachschieben neu freigeben, und genau das soll wegfallen. Die
Freigabe im Voraus gilt deshalb für Dateien und nicht für einen Stand.

**Die Liste in der Beschreibung des Issues statt in einem Kommentar.** Die
Beschreibung wird beim Bauen oft nachgezogen, auch von Nico. Ein eigener
Kommentar lässt sich eindeutig einem Verfasser zuordnen.

## Folgen

- 2026-10-16: Für #1191 (Zahlungsmonat) und #1196 (Kontoinhaber und
  Kostenliste) hat Lasse die Freigabe im Voraus erteilt. Die Dateilisten stehen
  dort als Kommentar.
- 2026-10-16: Dazu #1153 (nur Punkt 1, Umlaute in `lib/beleg/feldverzeichnis.ts`)
  und #1154 (nur Punkt 1, die Absage ohne Profil). Punkt 2 von #1154 braucht
  eine Migration und bleibt bei Lasse. #1043 braucht keine Freigabe: dort ist
  am Server nichts zu tun (ADR 0377). Welche Issues in Frage kommen, prüft
  seither der Skill `nico-allein`.
- 2026-10-16: Die Freigabe an #1153 zurückgenommen: beide Punkte waren
  inzwischen am Server gebaut (#1203). Etikett entfernt, Kommentar dazu.
- 2026-10-16: Setzt Lasse Etikett oder Liste, nachdem Nicos Einreichung schon
  geprüft wurde, bleibt `zustaendigkeit` rot, bis der Lauf neu startet
  (`gh run rerun`, Nachschieben oder Schließen und Wiederöffnen).
- 2026-10-16: Eine Rücknahme wirkt nicht auf eine Prüfung, die schon grün
  steht. Entfernt Lasse Etikett oder Liste oder schließt er das Issue, bleibt
  eine bereits geprüfte Einreichung grün, bis ihr Lauf neu startet. Ein
  Auslöser auf Ereignisse am Issue fehlt.
- 2026-10-16: Der Akteur ist wie seit ADR 0059 der Verfasser der Pull
  Request. Schiebt Nico auf einen Zweig, dessen Einreichung unter Lasses
  Namen läuft, gilt alles als Lasses eigene Änderung. Das betrifft auch
  Einreichungen, die Claude unter Lasses Konto anlegt.
- 2026-10-16: Weiter offen bleibt, was ADR 0043 schon sagt: die
  Workflow-Datei selbst kommt bei `pull_request` aus der Einreichung. Wer sie
  ändert, kann die Prüfung entfernen. Das fällt in der Geschichte auf, aber
  erst hinterher.

## Offene Punkte

- 2026-10-16: Ob `zustaendigkeit` als erforderlicher Workflow über ein
  Ruleset der Organisation laufen soll („Require workflows to pass“). Dann käme
  auch die Workflow-Datei vom Zielzweig, und die Lücke aus den Folgen wäre zu.
  Hängt am Tarif.
