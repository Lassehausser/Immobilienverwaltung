# Schluesselraum

Hier liegt Code, der **einen Schluessel oder einen Datenbank- beziehungsweise
Storage-Client haelt**. Sonst nichts.

Das ist bewusst nicht dasselbe wie „laeuft auf dem Server". `lib/beleg/` laeuft
ebenfalls serverseitig, weil `sortierung.ts` `node:zlib` braucht, kennt aber
kein Geheimnis und bleibt deshalb, wo es ist.

Drei Pruefungen halten die Grenze, alle in `scripts/pruefe-harte-regeln.mjs`,
alle in der CI und im pre-commit-Hook:

1. `process.env` ist unter `app/` und `lib/` nur hier zulaessig.
2. Nichts unter `app/` importiert unmittelbar aus `lib/server/`, `lib/beleg/`
   oder `lib/abrechnung/`.
3. Dateien unter `app/api/` importieren ausschliesslich aus `lib/server/` und
   `next/`. Sie nehmen die Anfrage entgegen, rufen genau eine Funktion von hier
   und geben deren Antwort zurueck.

Begruendung, verworfene Alternativen und offene Punkte in ADR 0045.
