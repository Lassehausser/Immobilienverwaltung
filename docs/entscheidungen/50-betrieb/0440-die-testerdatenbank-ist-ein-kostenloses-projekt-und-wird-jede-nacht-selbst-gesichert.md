---
id: 0440
titel: Die Datenbank der Tester ist ein kostenloses Supabase-Projekt in Frankfurt; Datenbank und Dateien werden jede Nacht verschlüsselt selbst gesichert, ohne Rücksprung auf die Minute, und erst ein geübter Rücksprung zählt
status: ersetzt
datum: 2026-10-29
bereich: betrieb
betrifft:
  - .github/workflows/
  - scripts/lege-person-an.mjs
  - scripts/konto-zuruecksetzen.mjs
  - scripts/lauf-sichern.mjs
grundlage:
  - "Supabase, Pricing (abgerufen 2026-10-29)"
  - "Supabase, Database Backups (abgerufen 2026-10-29)"
verwandt: [0003, 0005, 0016, 0017, 0438, 0439]
ersetzt:
geprueft: entfaellt
---

## Kontext

ADR 0016 verlangt vor echten Dokumenten eine automatische Sicherung und einen
einmal tatsächlich durchgeführten Rücksprung. ADR 0003 nennt dasselbe als
offenen Punkt. Es gibt bis heute keine Sicherung, und es ist nie eine
zurückgespielt worden.

ADR 0017 trennt Übungs- und Echtdatenbank. Die Echtdatenbank gibt es noch
nicht. Für den Testnutzer-Start (ADR 0438) entsteht sie jetzt.

Was Supabase je Tarif bietet, nachgesehen am 2026-10-29 auf der Preisseite:

- **Kostenlos:** zwei Projekte je Organisation, 500 MB Datenbank, 1 GB für
  Dateien, keine Sicherung. Ein Projekt ohne Nutzung wird nach sieben Tagen
  angehalten.
- **Pro, 25 $ im Monat:** eine Sicherung je Tag, sieben Tage zurück, 100 GB
  für Dateien, kein Anhalten. Die Dateien sind in dieser Sicherung nicht
  enthalten, nur ihre Einträge in der Datenbank (Supabase, Database Backups).
- **Rücksprung auf die Minute:** 100 $ im Monat für sieben Tage, zusätzlich zu
  Pro.

Lasse am 2026-10-29: vorerst nichts zahlen (Antwort 6), die Dateien von Anfang
an mitsichern (Antwort 7), den Rücksprung auf die Minute nur, wenn er nicht
viel kostet (Antwort 8). Auf die Rückfrage, kostenlos mit eigener Sicherung zu
starten: ja.

## Entscheidung

**Die Datenbank der Tester ist ein zweites, kostenloses Supabase-Projekt in
der Region Frankfurt. Sie ist die Echtdatenbank aus ADR 0017.**

1. **Jede Nacht eine eigene Sicherung** der Datenbank und aller Dateien. Sie
   wird verschlüsselt, bevor sie Supabase verlässt, liegt außerhalb von
   Supabase und wird dreißig Tage aufbewahrt.
2. **Kein Rücksprung auf die Minute.** Der Stand der letzten Nacht reicht.
3. **Erst der geübte Rücksprung zählt.** Die Sicherung erfüllt Stufe B
   Punkt 2 aus ADR 0016 erst, wenn sie einmal in ein Wegwerfprojekt
   zurückgespielt und an Stichproben verglichen wurde: ein Konto, seine
   Dokumente, eine Datei. Das Datum steht dann unter Folgen.
4. **Wechsel auf Pro, sobald 70 % des Platzes für Dateien belegt sind.** Die
   nächtliche Sicherung meldet den Füllstand.
5. **Jedes Skript, das schreibt, nennt vorher sein Ziel** und verweigert die
   Datenbank der Tester ohne ausdrückliche Angabe (#1425).

## Begründung

Ein zweites kostenloses Projekt kostet nichts. Die Übungsdatenbank kommt nicht
in Frage: dort leeren unsere Skripte Konten (ADR 0017).

Die eigene Sicherung ist auf dem kostenlosen Tarif die einzige. Sie wäre aber
auch auf Pro nötig, denn die Sicherung von Supabase enthält die Dateien nicht.
Sie trägt also auch nach einem Wechsel.

Der Rücksprung auf die Minute kostet mit Pro 125 $ im Monat. Das ist nicht
„nicht viel“, also gilt Lasses eigene Regel aus Antwort 8.

Punkt 3 steht so, weil ADR 0016 es so verlangt: eine eingeschaltete Sicherung
ohne geübten Rücksprung erfüllt die Bedingung nicht.

## Verworfene Alternativen

**Die Tester in die Übungsdatenbank.** Siehe Begründung.

**Sofort Pro.** Lasse, Antwort 6. Der Wechsel bleibt nach Punkt 4 offen.

**Nur die Datenbank sichern, die Dateien als getragenes Risiko.** Lasse,
Antwort 7.

**Rücksprung auf die Minute.** Siehe Begründung.

## Folgen

Den Schlüssel zum Entschlüsseln hält Lasse. Ohne ihn gibt es keinen
Rücksprung. Er gehört deshalb an zwei Orte, nicht an einen.

Die nächtliche Sicherung braucht vollen Lesezugang zur Datenbank der Tester.
Der Zugang steht als Geheimnis bei GitHub (ADR 0439, Folgen).

Die Grenzen des kostenlosen Tarifs gelten auch für die Klickspur (ADR 0441):
500 MB Datenbank.

## Offene Punkte

Wo die Sicherung liegt. Geplant ist ein Speicher bei Fly in Frankfurt. Ob er
dort tatsächlich in der EU bleibt, wird beim Bauen nachgesehen.

Ob der nächtliche Zugriff das Anhalten nach sieben Tagen verhindert. Wird beim
Bauen nachgesehen. Wenn nicht, braucht es einen eigenen Anstoß.
