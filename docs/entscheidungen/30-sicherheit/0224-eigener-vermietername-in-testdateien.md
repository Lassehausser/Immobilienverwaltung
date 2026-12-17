---
id: 0224
titel: Der Name des eigenen Vermieters darf in Testdateien stehen, der Name eines Mieters nie
status: entschieden
datum: 2026-09-29
bereich: sicherheit
betrifft:
  - lib/beleg/__tests__/personen.test.ts
  - tests/vertragsvorschlag.test.ts
  - tests/feldabgleich.test.ts
  - lib/beleg/__tests__/seiten.test.ts
  - lib/beleg/__tests__/mietvertrag.test.ts
  - lib/beleg/__tests__/mietanpassung.test.ts
  - lib/beleg/__tests__/gruppierung.test.ts
grundlage:
  - "Art. 4 Nr. 1 DSGVO"
verwandt: [0016, 0018, 0223]
ersetzt:
geprueft: nein
---

## Kontext

ADR 0018 legt fest, dass ein Referenzfall, jede Testdatei und jede Migration
keinen Namen enthält, und keine Angabe, die auf eine bestimmte Person zeigt.
Die Regel hängt an der Sorgfalt beim Schreiben; eine maschinelle Prüfung auf
Namen gibt es nicht.

Der Name des eigenen Vermieters steht trotzdem schon in sechs Testdateien:
„Erika und Max Mustermann GbR“ als gelesener Vermieter eines Vertrags oder
einer Mieterhöhung, in `gruppierung.test.ts` dazu im Text eines
Erhöhungsschreibens mit der Unterschrift aus der Familie. Hineingekommen ist er
Datei für Datei, ohne dass eine Entscheidung ihn zugelassen hätte.

Am 2026-09-29 kam ein Anlass dazu, ihn zu brauchen: die Gegenprobe des
Vermieters gegen das Profil (ADR 0223, Issue #468). Sie muss die Schreibweisen
einer Gesellschaft erkennen — „A und B X GbR“, „B & A X“, „A + B X“, „X GbR“,
und die Lesefehler, die am selben Tag vorkamen: ein Buchstabe zu wenig, „96R“
statt „GbR“. Geprüft ist das am sichersten an dem Namen, an dem es vorkam.

Lasse hat am selben Tag entschieden: der eigene Vermietername darf in
Testdateien stehen.

## Entscheidung

**In Testdateien darf der Name des eigenen Vermieters stehen: die Gesellschaft
„Erika und Max Mustermann GbR“, ihre Gesellschafter und wer aus der Familie
Mustermann für sie auftritt oder unterschreibt. Der Name eines Mieters, eines
früheren Eigentümers oder einer anderen Person aus den eigenen Unterlagen steht
dort nie; Mieter und alle übrigen Personen bleiben erfunden.**

Für alles andere gilt ADR 0018 unverändert: keine Anschriften, keine
Kontodaten, keine Aktenzeichen, keine Angaben, die auf ein bestimmtes Objekt
oder einen bestimmten Mieter zeigen — auch nicht neben dem Vermieternamen.

## Begründung

**Warum die Ausnahme.** ADR 0018 schützt Menschen, deren Daten im Bestand
stehen und die nicht gefragt wurden, und sie tut es unabhängig davon, ob das
Repository privat ist. Der eigene Vermieter ist nicht in dieser Lage: es ist
der Vermieter, mit dessen Unterlagen Lasse das Produkt selbst benutzt, und
Lasse hat entschieden, dass sein Name in den Tests stehen darf. Die Tests
gewinnen dadurch etwas, das ein erfundener Name nicht gibt: die Schreibweisen
und Lesefehler, die auf echten Verträgen vorkommen.

**Warum eng.** Die Ausnahme gilt dem Namen, unter dem der Vermieter auftritt,
und keiner Angabe daneben. Eine Anschrift des Vermieters zeigte auf das Haus
und damit auf seine Mieter. Und sie gilt nie einem Mieter: er hat nicht
entschieden, und sein Name in einer Testdatei wäre genau der Fall, gegen den
ADR 0018 steht.

**Warum als eigene Entscheidung und nicht als Zeile in ADR 0018.** Die Regel
dort ist unverändert richtig; sie bekommt eine Ausnahme mit eigenem Grund und
eigenem Umfang. Eine still erweiterte Regel läse sich, als hätte sie immer so
gegolten.

## Verworfene Alternativen

**Auch hier nur erfundene Namen**, wie ADR 0018 es für alle Namen verlangt. Die
Gegenprobe wäre dann an erfundenen Schreibweisen geprüft, und die sechs
Testdateien, in denen der Name schon steht, verstießen weiter gegen ADR 0018.

**Den Namen aus den sechs Dateien entfernen.** Arbeit ohne Gewinn, wo der
Genannte zustimmt; und die nächste Testdatei brauchte ihn wieder.

**Jeden Namen aus den eigenen Unterlagen zulassen, weil sie der eigene Bestand
sind.** Die Mieter darin haben nicht zugestimmt.

## Folgen

- 2026-09-29: Die sechs Testdateien, in denen der Name schon steht, sind damit
  gedeckt: `tests/feldabgleich.test.ts`, `tests/vertragsvorschlag.test.ts`,
  `lib/beleg/__tests__/seiten.test.ts`, `mietvertrag.test.ts`,
  `mietanpassung.test.ts` und `gruppierung.test.ts`. Neu ist
  `lib/beleg/__tests__/personen.test.ts`, das die Schreibweisen der
  Gesellschaft gegen das Profil prüft.
- 2026-09-29: ADR 0018 trägt unter Folgen einen Verweis hierher; sonst ist sie
  nicht geändert.
- 2026-09-29: Eine maschinelle Prüfung gibt es weiter nicht (ADR 0018, Folgen).
  Die Grenze zwischen Vermieter und Mieter hängt an der Sorgfalt beim
  Schreiben.
- 2026-09-29: Entscheidung und Code stehen in derselben Einreichung, entgegen
  `ABLAUF.md` („Eine Einreichung mit einer Entscheidung enthält keinen Code“).
  Ausdrücklich festgelegt von Lasse am 2026-09-29, nachdem auf die Regel und
  ihren Grund hingewiesen worden war; die Entscheidung liegt in seinem Bereich
  und braucht keine Freigabe.

## Offene Punkte

- 2026-09-29: Ob der Name einer Gesellschaft, der die Namen natürlicher
  Personen enthält, ein personenbezogenes Datum ist, ist nicht geprüft
  (Art. 4 Nr. 1 DSGVO, ungeprüft). Diese Entscheidung setzt nicht voraus, dass
  er keines ist; sie beruht auf der Festlegung von Lasse.
- 2026-09-29: Kommt ein zweiter Vermieter mit eigenem Bestand dazu, gilt die
  Ausnahme für dessen Namen nicht von selbst.
- 2026-09-29: Der Name steht auch im Nachbau der Oberfläche
  (`app/anbindung/mock.ts`), der keine Testdatei ist, und in
  `docs/fachwissen/belege-messstrecke.md` neben einem weiteren Namen. Ob die
  Ausnahme dort gilt, ist nicht entschieden; der weitere Name fällt nicht
  darunter. Gefunden in der Durchsicht vom 2026-09-29.
