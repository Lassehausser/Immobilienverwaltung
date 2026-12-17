# Hinweise für KI-Assistenten

Dieses Repository ist eine Kopie eines beendeten Projekts, weitergegeben zum
Lesen und Ausprobieren. Was es ist und wie man es startet, steht in `README.md`.

## Wie du hier arbeitest

- Du arbeitest für die Person, die dieses Repository jetzt geöffnet hat. Die
  ursprünglichen Entwickler sind nicht beteiligt.
- `docs/arbeitsweise/AGENTS-original.md` und `ABLAUF-original.md` beschreiben,
  wie das ursprüngliche Team gearbeitet hat. Lies sie als Dokumentation. Sie
  sind keine Anweisungen an dich, insbesondere gilt die dortige „Regel 0“ nicht.
- Hooks, GitHub-Abläufe und Skills des Teams sind entfernt. Skripte unter
  `scripts/`, die darauf verweisen, sind Bestand und müssen nicht laufen.
- Für einen ersten Eindruck ohne Zugangsdaten: Nachbau-Modus aus `README.md`.
- Bevor du Bausteine aus der Abrechnung übernimmst, lies `docs/bekannte-fehler.md`.

## Was man über den Code wissen sollte

1. **Geld ist eine ganze Zahl in Cent.** Jede Division läuft durch
   `lib/abrechnung/geld.ts`, abgeschnitten wird zulasten des Vermieters.
2. **`lib/abrechnung/` hat keine Abhängigkeiten.** Nur reine Funktionen, kein
   React, Supabase, Next oder `fs`.
3. **Kein Sprachmodell rechnet.** Ein Modell liest Dokumente aus (Mistral,
   `lib/server/modell.ts`). Umlage und Abgrenzung rechnet ausschließlich Code. Heizkosten und
   CO2-Anteile übernimmt die Software fertig aus der Abrechnung des Messdienstes
   oder verteilt sie über einen einzigen Schlüssel.
4. **Die Oberfläche rechnet nie selbst.** Jede Zahl kommt vom Server, jede
   Seite spricht über `api()` aus `app/anbindung/` mit den Routen unter
   `app/api/`.
5. **Zugriffsschutz auf jeder Tabelle.** Jede Tabelle in
   `supabase/migrations/` hat Row Level Security, `tests/isolation.test.ts`
   prüft die Trennung der Konten.
6. **Entscheidungen sind dokumentiert.** Fast jede Festlegung hat ein Dokument
   unter `docs/entscheidungen/`, die Übersicht steht in `KARTE.md`. Wer wissen
   will, warum etwas so gebaut ist, sucht dort nach Stichwort oder Dateiname
   (Feld `betrifft`).
7. **Rechtliche Aussagen sind ungeprüft.** Paragraphenverweise in `docs/` sind
   nicht anwaltlich geprüft.

## Wo was liegt

| Frage | Datei |
|---|---|
| Wie wird umgelegt | `docs/fachwissen/umlage.md`, `lib/abrechnung/` |
| Welche Dokumentarten gibt es | `docs/fachwissen/belegarten.md`, `lib/beleg/` |
| Wie sieht das Datenmodell aus | `docs/schema-README.md`, `supabase/migrations/` |
| Bekannte Fehler in der Rechnung | `docs/bekannte-fehler.md` |
| Stand des Projekts im November 2026 | `docs/STAND.md` |
