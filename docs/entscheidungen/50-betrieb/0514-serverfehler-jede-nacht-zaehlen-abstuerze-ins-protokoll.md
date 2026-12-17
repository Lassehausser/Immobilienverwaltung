---
id: 0514
titel: Serverfehler werden jede Nacht über alle Konten gezählt und melden sich als roter GitHub-Lauf; Abstürze an antwortFehler() vorbei fängt instrumentation.ts und schreibt sie ins Protokoll des Kontos, sofern die Anfrage eines trägt
status: entschieden
datum: 2026-11-17
bereich: betrieb
betrifft:
  - .github/workflows/serverfehler.yml
  - scripts/serverfehler.sql
  - scripts/serverfehler-zaehlen.mjs
  - instrumentation.ts
  - lib/server/absturz.ts
  - lib/server/supabase.ts
grundlage: []
verwandt: [0005, 0068, 0265, 0450]
ersetzt:
geprueft: entfaellt
---

## Kontext

`antwortFehler()` in `lib/server/supabase.ts` schreibt seit ADR 0265 jede
gescheiterte Anfrage als `anfrage.gescheitert` mit Pfad, Meldung und Ursache
in die Tabelle `protokoll` und auf die Konsole. Gelesen wurde das nur
nachträglich, wenn ein Testlauf archiviert und mit `scripts/laeufe.mjs`
ausgewertet wurde. Während die Tester online arbeiten, sah niemand hin: wer
„Beim Server ist etwas schiefgegangen“ las, meldete sich oder hörte auf, und
erfahren hätten wir es nur im ersten Fall.

Zwei Lücken blieben auch im Protokoll. Eine Ausnahme, die eine Route nicht
fängt, antwortet über Next mit 500 und erreicht `antwortFehler()` nie; sie
stand nur im Log der Maschine bei Fly. Und eine Anfrage ohne Anmeldung
schreibt nichts, weil `protokoll.benutzer_id` Pflicht ist und die
Zugriffsregel nur Zeilen des eigenen Kontos nimmt (Migration 0026, 0059).

Issue #1740, Durchsicht vom 2026-11-16. Lasse am 2026-11-17: tägliche
Zählung reicht, kein sofortiges Melden.

## Entscheidung

Ein eigener nächtlicher Lauf `serverfehler.yml`, zur selben Zeit wie die
Sicherung, zählt in der Datenbank der Tester die Zeilen `anfrage.gescheitert`
und die Absagen mit Status 5xx der letzten 24 Stunden über alle Konten. Die
Zusammenfassung des Laufs nennt je Fehler Methode, Ort mit Platzhaltern statt
Kennungen, Status, Code, Kennung oder entschärfte Meldung, Anzahl und die Zahl
der betroffenen Konten; nie ein Konto, eine Ursache oder einen Namen. Gibt es
einen Fehler, wird der Lauf rot, und GitHub schickt eine E-Mail.

`instrumentation.ts` fängt mit `onRequestError` jede Ausnahme, die bis zu
Next durchschlägt. Sie schreibt immer eine Zeile ohne Ursache auf die
Konsole und, wenn die Anfrage ein gültiges Zeichen trägt, eine Zeile
`anfrage.gescheitert` mit Code `absturz` ins Protokoll dieses Kontos. Ohne
Konto bleibt es bei der Konsole. Es gibt keine Migration.

## Begründung

Die Zählung braucht nichts Neues: die Zeilen stehen schon im Protokoll, der
Zugang zur Datenbank der Tester liegt für die Sicherung schon bei GitHub, und
ein roter Lauf meldet sich schon per E-Mail (ADR 0450, Punkt 6). Eine Nacht
Verzug ist bei rund zehn Testern tragbar; wer morgens die Mail liest, kann
einen Tester am selben Tag anschreiben.

Ein eigener Lauf und kein Schritt in `sicherung.yml`: ein Serverfehler soll
nicht aussehen wie eine gescheiterte Sicherung, und eine gescheiterte
Sicherung nicht im Rot der Fehlerzählung untergehen. Die Mail nennt den Lauf
beim Namen.

Abstürze kommen ins Protokoll und nicht in eine eigene Ablage, damit eine
einzige Abfrage beide Arten sieht und die Ursache dort steht, wo sie bei einem
Serverfehler schon steht: lesbar nur für das Konto selbst und für den, der die
Datenbank betreibt. Doppelt wird nichts gezählt, weil Next `onRequestError`
nur für eine Ausnahme ruft, die bis zu ihm durchschlägt; eine Route, die
`antwortFehler()` ruft, wirft nicht.

Keine Migration für Zeilen ohne Konto: dafür müsste `benutzer_id` frei werden
oder eine zweite Tabelle mit einem Schreibweg an den Zugriffsregeln vorbei
entstehen, also mit dem Dienstschlüssel im Server. Was ohne Konto abstürzt,
sind die Seiten selbst und die Routen vor der Anmeldung; beides steht weiter
im Log bei Fly.

## Verworfene Alternativen

**Sofort melden über einen Fehlerdienst** (Sentry oder ähnlich). Wäre eine
neue Abhängigkeit und ein fremder Dienst, der Pfade, Ursachen und womöglich
Inhalte der Tester bekäme (Regel 7, ADR 0005). Und sofort ist nicht nötig:
Lasse, 2026-11-17.

**Sofort melden aus dem Server selbst**, etwa eine Mail je Fehler. Braucht
einen Weg zum Versenden und Schutz gegen eine Flut, wenn ein Fehler jeden
trifft. Mehr Teile für einen Vorteil von Stunden.

**Ein Schritt in `sicherung.yml`.** Ein roter Lauf hieße dann entweder
„Sicherung kaputt“ oder „Serverfehler“, und die Mail sagt nicht, welches.

**Zeilen ohne Konto in eine eigene Tabelle.** Siehe Begründung: ein
Schreibweg am Dienstschlüssel vorbei für einen Fall, den das Log bei Fly
schon hat.

**Benachrichtigung bei Fly** bei vielen 500ern. Bleibt offen, siehe Offene
Punkte. Ohne Code, aber es steht nicht im Repository, ob und wie Fly das
kann, und die Zählung hier sieht die Meldung und die Kennung, die Fly nicht
kennt.

## Folgen

- Der Lauf braucht bei GitHub nur, was die Sicherung schon braucht:
  `TESTER_DB_URL` und `TESTER_SUPABASE_URL`. Er prüft wie die Sicherung mit
  `scripts/tester-ziel.mjs`, dass beide auf die Datenbank der Tester zeigen.
- Gezählt wird ein festes Fenster von 24 Stunden vor dem Start. Startet GitHub
  verspätet, verschiebt es sich mit; zwischen zwei Läufen mit verschiedener
  Verspätung kann eine Spanne doppelt oder gar nicht gezählt sein. Die
  Zusammenfassung nennt das Fenster.
- Ungezählt bleiben: Anfragen ohne gültiges Zeichen (Seitenaufrufe, Routen vor
  der Anmeldung, abgelaufene Sitzung), eine Zeile, die verloren geht, weil
  `vermerkeAbsage` nicht abgewartet wird und der Prozess vorher endet, ein
  Absturz, bei dem schon die Datenbank nicht antwortet, und alles, was den
  Server gar nicht erreicht (Maschine aus, Fly-Proxy).
- In der Zusammenfassung steht von einer Meldung ohne Kennung nur, was nicht
  nach Inhalt aussieht: Adressen, Kennungen, Kontonummern, Zahlen ab drei
  Ziffern und Text in Anführungszeichen werden ersetzt. Das ist eine
  Musterliste und kein Beweis; eine Meldung, die einen Namen ohne
  Anführungszeichen trägt, ginge durch.

## Offene Punkte

- 2026-11-17: Ob Fly bei vielen 500ern selbst benachrichtigen kann, und ob das die
  Lücken oben schließt (Seiten, Routen vor der Anmeldung).
- 2026-11-17: Ob der Lauf gelb statt rot werden soll, wenn nur vorübergehende Fehler
  (`voruebergehend`) gezählt sind.
