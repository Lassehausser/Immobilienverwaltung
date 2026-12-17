---
id: 0424
titel: „Daten herunterladen“ liefert ein ZIP mit den Originaldateien je Objekt und Jahr, den freigegebenen Abrechnungen und den Stammdaten als JSON, ohne neues Paket und als Strom
status: entschieden
datum: 2026-10-27
bereich: produkt
betrifft:
  - lib/server/export.ts
  - lib/server/zip.ts
  - app/api/export/route.ts
  - components/daten-herunterladen.tsx
grundlage: []
verwandt: [0005, 0045, 0246, 0387, 0418]
ersetzt:
geprueft: nein
---

## Kontext

Der Vermieter konnte seine Daten nicht herunterladen (#698). Festgelegt am
2026-10-24 in Issue #1348: die Originaldateien aller Dokumente als ZIP,
geordnet nach Objekt und Jahr, dazu die Stammdaten (Objekte, Einheiten,
Mietverhältnisse, Darlehen, Rechnungen mit Kostenarten) als CSV oder JSON. Kein
Export in fremde Formate. Offen blieb, ob der Export bei großen Konten im
Hintergrund läuft.

Am 2026-10-27 auf `main` nachgesehen: Es gibt kein Paket für ZIP in
`package.json`. Dokumente liegen im Bucket `belege`, freigegebene Abrechnungen
im Bucket `ausgang` (ADR 0246). PostgREST liefert höchstens 1000 Zeilen je
Abfrage (`max_rows` in `supabase/config.toml`).

Geschrieben von Claude beim Bauen, nach ADR 0418.

## Entscheidung

1. **Inhalt.**
   - Jedes Dokument mit Datei, so wie es hochgeladen wurde, unter
     `<Objekt>/<Jahr>/`. Das Jahr ist das Rechnungsdatum, sonst das
     Zahlungsjahr, sonst das Jahr des Hochladens. Ohne Objekt:
     `Ohne Objekt/<Jahr>/`.
   - Die Abrechnungen an Mieter ab der Freigabe (`geprueft`, `versendet`,
     `ersetzt`), unter `<Objekt>/<Jahr>/Abrechnungen an Mieter/`. Entwürfe
     nicht.
   - Die Stammdaten unter `Stammdaten/`, eine JSON-Datei je Tabelle, mit den
     Spalten der Datenbank. Beträge bleiben in Cent. Ohne `benutzer_id` und
     ohne Arbeitsstand (`entwurf`, `hinweis_antworten`).
   - `LIESMICH.txt` erklärt die Ordnung und nennt Dateien, die nicht zu holen
     waren.
2. **JSON, nicht CSV.** Eine Tabelle mit verschachtelten Werten (`jsonb`)
   lässt sich in CSV nicht ohne eigene Regeln abbilden.
3. **Kein neues Paket.** Das ZIP schreibt `lib/server/zip.ts` selbst,
   Dateien **gespeichert** und nicht gepackt, mit der Prüfsumme aus
   `node:zlib`. Belege sind PDF und Bilder und schon gepackt.
4. **Ein Strom statt Hintergrund.** Erst werden alle Zeilen gelesen;
   scheitert das, kommt eine ordentliche Fehlerantwort. Danach geht Datei für
   Datei hinaus, und der Server hält nie mehr als eine im Speicher.
5. **Kein ZIP64.** Über 4 GB oder 65 535 Einträgen kommt vorher die Absage
   `daten_zu_gross_fuer_download`.
6. Jeder Download wird als `daten.heruntergeladen` im Protokoll vermerkt, ohne
   Inhalt.

## Begründung

Ein Paket wäre nach ADR 0005 freigabepflichtig, und gebraucht wird nur der
einfachste Teil des Formats. Gespeichert statt gepackt hält den Code kurz und
kostet bei PDF und Bildern kaum Platz.

Ein Strom braucht keine Tabelle für Aufträge, keine Ablage für fertige Archive
und keine Benachrichtigung. Er reicht, solange ein Download in die
Höchstdauer der Route passt (`maxDuration = 300`).

## Verworfene Alternativen

**Ein Paket für ZIP.** Neue Abhängigkeit für etwa hundert Zeilen.

**Export im Hintergrund mit Benachrichtigung.** Braucht Tabelle, Ablage und
einen Weg, den Vermieter zu benachrichtigen. Erst nötig, wenn ein Konto die
Höchstdauer sprengt.

**Stammdaten als CSV.** Siehe Punkt 2.

## Folgen

- 2026-10-27: Knopf „Daten herunterladen“ unter Einstellungen › Konto, nur am
  Server. Im Nachbau gibt es kein ZIP.
- 2026-10-28: Dauert ein Download länger als die Höchstdauer der Route
  (`maxDuration = 300`), bricht der Strom ab. Die ZIP-Datei ist dann
  unvollständig, und eine Fehlermeldung ist nicht mehr möglich: die Antwort hat
  ihren Status schon gesendet. Was der Browser in dem Fall anzeigt, ist nicht
  geprüft. Bei der Wahl des Hostings (ADR 0299) mitprüfen, ob die Grenze dort
  gleich ist (Lasse an #1372).
- 2026-10-28: Mehr Dateien, als das Archiv fassen kann, meldet der Server mit
  eigenem Satz (`zu_viele_dateien_fuer_download`), nicht mehr als „größer als
  4 GB“ (Lasse an #1372).

## Offene Punkte

- Ob 300 Sekunden für große Konten reichen, ist nicht gemessen. Reicht es
  nicht, kommt der Export im Hintergrund.
- Ob die Vorwarnung beim Löschen (#1347) auf diesen Knopf verweist.
