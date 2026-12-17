---
id: 0194
titel: Der Datenbankclient des Servers trägt die Schemabeschreibung
status: entschieden
datum: 2026-09-23
bereich: betrieb
betrifft:
  - lib/server/supabase.ts
  - lib/server/reihe.ts
  - lib/server/bestaetigen.ts
  - lib/server/belege.ts
  - lib/server/protokoll.ts
  - lib/server/pruefung.ts
  - lib/server/profil.ts
  - lib/database.types.ts
grundlage: []
verwandt: [0012, 0045, 0063]
ersetzt:
geprueft: entfaellt
---

## Kontext

`lib/database.types.ts` wird seit ADR 0012 nach jeder Migration erzeugt und in
der CI gegen die Migrationen gehalten. Benutzt wurde die Datei bis zum
2026-09-23 fast nicht: `clientMitToken` rief `createClient` ohne den Typ auf,
und außerhalb der Datei selbst zeigten nur zwei Stellen darauf, beide für
Aufzählungen. Die Durchsicht vom selben Tag zählte unter `lib/server/` 150
Spaltenlisten als freien Text und 89 Umwandlungen über `unknown` oder
`Record<string, unknown>`.

Eine umbenannte Spalte übersetzte damit fehlerfrei und fiel erst beim Vermieter
auf. Der Kommentar in `lib/server/profil.ts` begründete das Weglassen damit,
dass der Client je Anfrage entsteht und das Token des Nutzers trägt. Das trägt
nicht: der Typ wirkt nur beim Übersetzen, gleich wie oft der Client entsteht.
Supabase empfiehlt ausdrücklich, ihn mitzugeben.

## Entscheidung

`clientMitToken` erzeugt den Client als `createClient<Database>`, und
`Angemeldet.client` trägt diesen Typ.

Neuer Code kommt ohne Umwandlung aus, wo der Typ die Form schon kennt.
Vorhandene Umwandlungen fallen Datei für Datei, wenn die Datei ohnehin angefasst
wird, nicht in einem Zug.

Wer bewusst an der Schemabeschreibung vorbei muss, benutzt den Namen
`OhneSchema` aus `lib/server/supabase.ts` und schreibt den Grund dazu. Heute tut
das eine Stelle: `lib/server/reihe.ts`, die drei Tabellen gleicher Bauart mit
einem Ablauf abgleicht.

## Begründung

Der Schritt hat sich beim Einschalten sofort bezahlt gemacht. Der Übersetzer
fand im vorhandenen Code sieben Stellen, und zwei davon waren Fehler, die nur
zufällig nie auftraten: `bestaetigeBeleg` hätte eine Kostenposition mit leerem
Objekt schreiben wollen, abgefangen allein durch eine Prüfung weiter oben, die
der Übersetzer über die Grenze einer Rückruffunktion nicht sah; und
`nimmBestaetigungZurueck` fragte nach Abrechnungen mit `objekt_id = null`, was
nie etwas findet. Dazu eine Zahlungsart, die als freier Text statt als Wert der
Aufzählung ging, und drei JSON-Spalten, denen ein Objekt ohne Zusicherung
übergeben wurde.

Datei für Datei, weil 89 Umwandlungen auf einmal ein Umbau ohne Anlass wären,
mit einem Diff, den niemand liest. Der Typ wirkt ab sofort für alles, was neu
geschrieben wird, und das ist der Teil, an dem die nächsten Fehler entstehen.

## Verworfene Alternativen

**Alle Umwandlungen in einem Zug entfernen.** Ein Diff über fünfzehn Dateien, an
denen gerade andere arbeiten. Was er findet, findet er auch Datei für Datei, nur
ohne die Konflikte.

**Eine Prüfung der Daten zur Laufzeit an der Grenze der Routen**, etwa mit einer
Bibliothek wie zod. Löst ein anderes Problem, nämlich was von außen hereinkommt,
und wäre eine neue Abhängigkeit, die nach Regel 7 eine eigene Freigabe braucht.

**Beim ungetypten Client bleiben.** Die Typdatei würde weiter nach jeder
Migration erzeugt und geprüft, und fast niemand läse sie.

## Folgen

Sieben Stellen berichtigt, in `bestaetigen.ts`, `belege.ts`, `protokoll.ts` und
`pruefung.ts`. Der Kommentar in `profil.ts` sagt jetzt, dass er aus der Zeit
davor stammt.

Die Tests unter `tests/` erzeugen ihre Clients weiter selbst und ohne Typ; sie
reichen sie an den Server durch, und das passt, weil ein Client ohne Typ zu
jedem passt.
