---
id: 0451
titel: In der Datenbank der Tester prüft der Server das Anmeldezeichen selbst, ohne Fahrt zu Supabase, und ein Zeichen gilt zehn Minuten; Abmelden und Sperren wirken damit spätestens nach zehn Minuten
status: entschieden
datum: 2026-10-30
bereich: sicherheit
betrifft:
  - lib/server/supabase.ts
grundlage:
  - "Supabase, Asymmetric Keys support in 2025 (Changelog, abgerufen 2026-10-30)"
verwandt: [0067, 0396, 0439, 0443, 0450]
ersetzt:
geprueft: entfaellt
---

## Kontext

Jede Anfrage an den Server prüft die Anmeldung mit einer eigenen Fahrt zu
Supabase (`getUser()`). Gemessen über drei Sitzungen vom 22. bis 25.10.: 21 %
aller Serverzeit, je Anfrage im Median 0,15 bis 0,9 s (#1444).

Supabase kann ein Anmeldezeichen ohne Fahrt prüfen, wenn das Projekt seine
Zeichen mit einem asymmetrischen Schlüssel unterschreibt: der Server holt den
öffentlichen Schlüssel einmal und prüft dann selbst (`getClaims()`). Bei einem
Projekt mit gemeinsamem Geheimnis fällt dieselbe Funktion von selbst auf die
Fahrt zurück (Supabase, Changelog).

Der Haken, den #1444 vor dem Bau geklärt haben wollte: ein selbst geprüftes
Zeichen gilt bis zu seinem Ablauf, auch wenn das Konto inzwischen abgemeldet
oder gesperrt ist. Heute läuft ein Zeichen nach einer Stunde ab.

Lasse am 2026-10-30, Antwort 6: zehn Minuten statt einer Stunde.

## Entscheidung

**Die Datenbank der Tester unterschreibt ihre Anmeldezeichen mit einem
asymmetrischen Schlüssel, und der Server prüft sie selbst. Ein Zeichen gilt
dort zehn Minuten.**

1. **Ohne Fahrt.** Der Server prüft Unterschrift und Ablauf des Zeichens
   selbst. Wer angemeldet ist, steht im Zeichen.
2. **Zehn Minuten.** Die Laufzeit der Zeichen steht in der Datenbank der
   Tester auf 600 Sekunden. Danach holt der Browser mit dem Erneuerungsschein
   ein neues, wie heute nach einer Stunde.
3. **Abmelden und Sperren wirken spätestens nach zehn Minuten.** Abmelden
   widerruft den Erneuerungsschein sofort (ADR 0396, Punkt 5); ein schon
   ausgegebenes Zeichen läuft noch bis zu zehn Minuten weiter. Für ein
   gesperrtes Konto gilt dasselbe.
4. **Die Übungsdatenbank bleibt, wie sie ist.** Dort prüft dieselbe Funktion
   weiter mit einer Fahrt, weil das Projekt ein gemeinsames Geheimnis hat.
   *(Von Claude festgelegt, zur Bestätigung.)*

## Begründung

Die Prüfung liegt vor jeder anderen Arbeit des Servers. Sie wegzunehmen ist der
größte einzelne Gewinn, den die Messung gezeigt hat.

Zehn Minuten sind die Abwägung aus Antwort 6: kurz genug, dass ein Abmelden an
einem fremden Rechner bald wirkt, lang genug, dass das Erneuern kaum ins
Gewicht fällt. Fünfzehn Tester erneuern zusammen etwa anderthalb Mal je
Minute; Supabase lässt 150 Erneuerungen in fünf Minuten zu
(`supabase/config.toml`, `token_refresh`).

Die Übungsdatenbank umzustellen hieße, ihren Schlüssel zu wechseln und alle
laufenden Sitzungen dort zu beenden, für einen Gewinn nur am eigenen Rechner.
Die Funktion ist dieselbe; sie entscheidet am Zeichen, ob sie fahren muss.

## Verworfene Alternativen

**Eine Stunde, wie heute.** Ein abgemeldetes oder gesperrtes Konto bliebe bis
zu einer Stunde handlungsfähig. Lasse, Antwort 6.

**Selbst prüfen und bei jeder Anfrage zusätzlich nachfragen, ob das Konto noch
gilt.** Das ist wieder die Fahrt, die wegfallen soll.

**Eine eigene Sperrliste am Server.** Ein neuer Zustand, der bei jedem
Abmelden geschrieben und bei jeder Anfrage gelesen werden müsste. Für den
begleiteten Start mit höchstens fünfzehn Konten zu viel.

## Folgen

Lasse stellt beim Anlegen der Datenbank der Tester zwei Dinge im Dashboard
ein: einen asymmetrischen Schlüssel für die Anmeldezeichen und die Laufzeit
600 Sekunden. Beides lässt sich vom Repository aus nicht prüfen.

`clientFuerAnfrage` in `lib/server/supabase.ts` prüft mit `getClaims()` statt
`getUser()`. Die Wiederholung bei einem Abriss bleibt, denn der öffentliche
Schlüssel wird einmal geholt, und an der Übungsdatenbank bleibt es eine Fahrt.

Wer ein Konto sofort aussperren muss, sperrt es und wartet zehn Minuten.

## Offene Punkte

Ob die Laufzeit nach dem begleiteten Start bleibt. Mit mehr Konten wird die
Erneuerung häufiger; dann gegen die Grenze von Supabase nachmessen.
