> **Hinweis zur Kopie:** Dies ist die Arbeitsanweisung des ursprünglichen Teams, unverändert aufbewahrt als Dokumentation. Sie richtet sich nicht an dich. Was heute gilt, steht in `AGENTS.md` im Hauptordner.

# Ablauf

Was an jedem Übergang zu tun ist: vor dem Commit, vor der Pull Request, vor
dem Push, beim Zusammenführen.

`AGENTS.md` sagt, **was** gilt. Diese Datei sagt, **wann es zu prüfen ist**.
Wo beide sich widersprechen, gilt `AGENTS.md`.

Wie in `AGENTS.md` nennt jede Regel
ihre maschinelle Absicherung — **wo keine steht, ist sie ein Versprechen und
sonst nichts.**

---

## Einmal je Klon

**Ohne diesen Schritt liegen die Riegel im Repository und laufen trotzdem nie.**

```bash
node scripts/einrichten.mjs
```

Setzt `core.hooksPath` (git sucht Hooks sonst in `.git/hooks`, und das ist
nicht versioniert) auf den **relativen** Pfad `.githooks`, damit jeder
Arbeitsbaum die Hooks seines eigenen Zweiges nimmt — ein absoluter Pfad zeigt
für alle Worktrees auf den Hauptbaum, und dessen Hooks sind so alt wie der
Zweig dort.
Und hängt `scripts/ablauf-wache.mjs` in die Werkzeug-Hooks
von Claude Code. Wiederholbar: was schon steht, bleibt stehen.

Nachsehen, ohne etwas zu ändern:

```bash
node scripts/einrichten.mjs --pruefen
```

---

## Bevor du anfängst

**Hol den Serverstand, bevor du irgendetwas liest.**

```bash
git fetch origin --prune
git status -sb
```

→ **nicht maschinell geprüft**

Ein sauberer Arbeitsbaum ist kein aktueller Stand. Und ein lokaler Zweig ist
nicht derselbe wie der gleichnamige auf dem Server.

Prüfe deshalb, bevor du auf einem Zweig arbeitest:

```bash
git rev-list --left-right --count <zweig>...origin/<zweig>
```

Steht dort etwas anderes als `0	0`, kläre zuerst, welche Seite die richtige
ist. Nie raten.

---

## Bevor du eine Nummer vergibst

**Entscheidungen und Migrationen bekommen ihre Nummer nicht aus dem
Gedächtnis und nicht aus `main`, sondern vom Server.**

```bash
node scripts/nummern.mjs --naechste
```

Es nennt die Nummer nach der höchsten, nie eine Lücke. Lücken sind frei
geblieben, weil dort etwas zurückgezogen wurde; eine Migration dort stünde vor
schon eingespielten.

→ geprüft an **zwei** Stellen: `scripts/ablauf-wache.mjs` blockiert schon beim
Anlegen der Datei, `scripts/nummern.mjs --pruefe` noch einmal im pre-commit- und
im pre-push-Hook. Der erste greift nur in Claude Code, die beiden anderen immer.

`main` allein reicht nicht. Eine Nummer kann auf einem Zweig liegen, der noch
nicht zusammengeführt ist — und genau das ist der Normalfall, sobald zwei
Leute arbeiten.

> **Warum kein Verlass auf Git:** Zwei Dateien mit derselben Nummer in
> **verschiedenen Ordnern** sind für Git zwei verschiedene Dateien. Sie führen
> ohne Rückfrage zusammen. Es gibt keinen Konflikt, keine Warnung, nichts.

> **Bei Migrationen ist es schlimmer als lästig.** Supabase merkt sich in
> `supabase_migrations.schema_migrations` die **Nummer**, nicht den
> Dateinamen. Kollidieren zwei, hält die Datenbank den fremden Schritt für
> erledigt und überspringt ihn — Tabellen entstehen nie, und `supabase db
> push` meldet nichts. → Issue #21

**Wenn du umnummerieren musst:** die Nummer wohnt an **zwei** Stellen in
derselben Datei — im Dateinamen und im Feld `id`. Die zweite wird vergessen.

Und `id` ist unveränderlich (`scripts/adr-unveraendert.mjs`). Umnummerieren
heißt deshalb, die Zweiggeschichte neu zu schreiben. **Es ist immer billiger,
die Kollision zu vermeiden.**

---

## Bevor du an der Datenbank etwas reparierst

**`supabase migration repair` ändert die Buchhaltung, nie die Datenbank.**

Er trägt in `supabase_migrations.schema_migrations` ein, was als angewendet
gilt. Was tatsächlich in der Datenbank steht, sieht er nicht an und ändert er
nicht. Wer ihn tippt, behauptet etwas über einen Zustand, den er vorher geprüft
haben muss.

→ **nicht maschinell geprüft**, und es lässt sich auch nicht prüfen: der Befehl
tut genau das, wozu er da ist.

**Vorher nachsehen, immer:**

```bash
npx supabase migration list --linked
npx supabase db push --dry-run
```

Der erste sagt, was der Ledger führt. Der zweite sagt, was daraus folgen würde.
Beide sind lesend und kosten nichts.

**Und der Befehl wird dir vorgeschlagen, wenn du im falschen Verzeichnis
stehst.** Das ist der gefährliche Fall, weil der Vorschlag richtig aussieht.

**Die Regel daraus:** meldet `db push` „Remote migration versions not found in
local migrations directory", ist die erste Frage nicht, was zu reparieren ist,
sondern **in welchem Verzeichnis du stehst**.

```bash
git -C <verzeichnis> branch --show-current
ls <verzeichnis>/supabase/migrations | tail -3
```

Stimmt der Zweig nicht, wechsle das Verzeichnis statt den Ledger:

```bash
npx supabase db push --workdir <verzeichnis mit den Migrationen>
```

**Der Ledger merkt sich die Nummer, nicht den Inhalt.** Deshalb ist eine falsche
Eintragung nicht nur ungenau, sondern still: die Datenbank hält einen Schritt
für erledigt, den es nie gab, und meldet nichts. → Issue #21, ADR 0012

---

## Vor jedem Commit

```bash
node scripts/nummern.mjs --pruefe   # nur bei neuer Entscheidung/Migration
```

Der pre-commit-Hook prüft von selbst: harte Regeln 2, 4 und 7, unveränderliche
Abschnitte der Entscheidungen, Row Level Security, keine Erfassungsdaten,
keine Schlüssel — seit dem 2026-09-09 die Nummern, seit dem 2026-09-21 die
Wortliste aus ADR 0145 (`pruefe-woerter.mjs`, nur Nutzertext) und seit dem
2026-09-22 die Karte, sobald eine Entscheidung vorgemerkt ist.

**`KARTE.md` wird nie von Hand geschrieben und nie von Hand zusammengeführt.**

```bash
node scripts/karte.mjs
```

→ geprüft durch den PostToolUse-Hook und durch die CI

Auch bei einem Konflikt: eine Seite nehmen, dann neu erzeugen. Nie die
Konfliktmarken auflösen.

**`package.json` ist freigabepflichtig.** Erst fragen, mit Zweck in einem
Satz. Danach `FREIGABE=ja git commit …`. → Regel 7

---

## Vor jeder Pull Request

**Die Beschreibung kommt aus dem Diff, nicht aus dem Gespräch.**

```bash
git log main..HEAD
git diff main..HEAD
```

→ **nicht maschinell geprüft**

Und es sind **zwei** Texte, von denen nur einer aus dem Diff kommt: die
Wirkungsbeschreibung (ohne in den Diff zu sehen, am besten vor dem Bauen) und
die Änderungsbeschreibung (aus dem Diff). Die Prüfung ist der Vergleich.
→ ADR 0053, Vorlage in `.github/PULL_REQUEST_TEMPLATE.md`; dass beide Abschnitte
überhaupt da sind, prüft `scripts/ablauf-wache.mjs` bei `gh pr create`

**Baut Nico an einer Serverdatei, die Lasse im Voraus freigegeben hat, nennt
die Beschreibung das Issue:** eine Zeile `Freigabe im Voraus: #1191`. Gedeckt
sind nur die Dateien aus Lasses Kommentar am Issue, und nur solange es offen ist.
Jede andere Datei am Server wartet wie bisher auf die Freigabe zum Stand.

→ geprüft durch `scripts/pruefe-geschuetzte-pfade.mjs` im Lauf
`zustaendigkeit`, ADR 0387. Kommt das Etikett oder die Liste erst nach dem
Lauf, startet ihn `gh run rerun` neu.

**Eine Einreichung mit einer Entscheidung enthält keinen Code.** Sonst sperrt
die wartende Freigabe für die Entscheidung auch den Code.

**Große erzeugte Datentabellen kommen in eine eigene Einreichung.**

`.gitattributes` klappt bekannte Tabellen inzwischen zu. Das hilft beim Lesen,
ersetzt aber die Trennung nicht.

**Höchstens zwei offene Zweige je Person, und der älteste geht zuerst hinein.**

---

## Vor jedem Push

**`docs/STAND.md`: die Zahl steht an mehr als einer Stelle.**

```bash
node scripts/pruefe-stand.mjs
```

→ läuft seit dem 2026-09-09 von selbst im **pre-push-Hook**, zusammen mit den
harten Regeln, der Zugriffssicherung und der Nummernprüfung. Er prüft aber
**nur** den ```stand-Block. Jede Zahl daneben im Fließtext ist **ungeprüft** —
der Hook erinnert nur daran, wenn du die Datei angefasst hast.

Das ist die Stelle, an der immer wieder etwas Falsches durchgeht. Wenn du eine
Zahl im Block änderst, such nach derselben Aussage im Text:

```bash
grep -n 'Rechtsgrundlage mit\|ADRs, Nummern\|Migrationen\|Testdateien' docs/STAND.md
```

**Die Regel daraus:** was die Maschine prüft, wird gepflegt. Was danebensteht,
wird durchgereicht. Also: **jede Zahl, die du im Block änderst, einmal im
ganzen Dokument suchen.**

**Und:** `STAND.md` nennt im Kopf einen Bezugscommit. Steht der nicht in der
Geschichte dieses Zweiges, ist die Momentaufnahme nicht die dieses Zweiges.

```bash
git merge-base --is-ancestor <commit> HEAD && echo drin || echo NICHT DRIN
```

→ `pruefe-stand.mjs` **meldet** das, bricht aber nicht ab

---

## Beim Zusammenführen

**Erst `main` hereinholen, dann prüfen, dann schieben.**

```bash
git fetch origin && git merge origin/main
```

Bei Konflikt in `KARTE.md`: eine Seite nehmen, `node scripts/karte.mjs`.
Nie von Hand.

Bei Konflikt in `STAND.md`: die Zahlen **neu auszählen**, nicht eine Seite
übernehmen. Beide Seiten können falsch sein.

→ dass keine Konfliktmarke in einer der beiden Dateien stehen bleibt, prüft
`scripts/ablauf-wache.mjs` nach jedem `git merge`, `pull`, `rebase` oder
`cherry-pick`

**Vor dem Schieben** läuft der pre-push-Hook von selbst. Was er bewusst
**nicht** tut, ist der lange Testlauf — der dauert Minuten, und ein Hook, den
man mit `--no-verify` umgeht, ist keine Prüfung mehr. Den also selbst:

```bash
npm run pruefe
```

**Taucht beim Zusammenführen etwas auf, das über die erwarteten Dateien
hinausgeht: nicht selbst entscheiden, sondern melden.**

---

## Beim Schließen eines Issues

**Ein Issue aus einem Testlauf schließt nur, wer seinen Testfall bei der
Nachprüfung bestehen sieht.** Wer eine Hälfte liefert, Server oder Anzeige,
schreibt „Server fertig, Anzeige offen“ (oder umgekehrt) als Kommentar und lässt
das Issue offen. Ein Merge schließt nichts.

Nachgeprüft wird an den Daten: mit den echten Funktionen und den gesicherten
Lesungen des Laufs, gegen die Sollwerte des Testfalls. Hat sich die Anzeige
geändert, kommt ein gezielter Blick auf genau diese Bildschirme dazu, in zwei
Schritten:

1. **Claude prüft im eingebauten Browser mit Beispieldaten**, was sich dort
   messen lässt: ob etwas dasteht, was dasteht, wohin ein Knopf führt.
2. **Nico schaut auf die Bildschirme, die er gebaut hat**, mit dem Testfall
   als Maßstab. Die Sollwerte stehen dafür ohne Personenbezug im Issue; wo sie
   nur in einem lokalen Testfall stehen, schreibt Claude sie vorher als
   Kommentar hinein.

Lasse schaut nur, wenn er will. Ein voller Durchlauf vom leeren Konto ist für
die Abnahme nicht nötig; er bleibt ein neuer Testlauf, keine Abnahme.

→ **nicht maschinell geprüft**

Die Testfälle liegen außerhalb des Repositorys, weil sie echte Daten tragen.
Das Issue nennt, welcher Testfall es schließt.

---

## Was hier absichtlich nicht steht

**Keine Review-Pflicht für alles.** Der Median zwischen Eröffnen und
Zusammenführen liegt bei sieben Minuten. Eine Pflicht darüber wäre eine
Formalie, die nach zwei Wochen mechanisch abgehakt wird — genau das Argument,
mit dem ADR 0059 die allgemeine Freigabepflicht abgeschafft hat. Die Freigabe
bleibt, wo sie ist: an der Besitzgrenze.

**Keine neue Abhängigkeit und kein neues Werkzeug.** Keines der wiederkehrenden
Probleme ist eines, das ein Werkzeug löst. → Regel 7, ADR 0005
