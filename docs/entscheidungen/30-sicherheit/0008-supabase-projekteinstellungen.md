---
id: 0008
titel: Automatisches RLS ist aktiv, Data API und automatische Tabellenfreigabe bleiben an
status: entschieden
datum: 2026-08-06
bereich: sicherheit
betrifft:
  - supabase/migrations/
grundlage: []
verwandt: [0003, 0007, 0010]
ersetzt:
geprueft: entfaellt
---

## Kontext

Beim Anlegen des Supabase-Projekts sind drei Sicherheitsoptionen zu setzen, die
sich nachträglich nicht mehr ändern lassen. Supabase empfiehlt daneben,
"Automatically expose new tables" zu deaktivieren.

## Entscheidung

| Option | Zustand |
|---|---|
| Enable Data API | an |
| Automatically expose new tables | an |
| Enable automatic RLS | **an** |
| Postgres Type | Postgres, nicht OrioleDB |
| GitHub-Verknüpfung beim Anlegen | nicht gesetzt |

## Begründung

**Automatic RLS** legt einen Event-Trigger an, der bei jeder neuen Tabelle im
Schema `public` RLS aktiviert. Das ist die maschinelle Absicherung für
AGENTS.md Regel 6, die vorher nur Prosa war. Vergisst ein Werkzeug `enable row
level security`, aktiviert die Datenbank es trotzdem.

**Automatically expose new tables** bleibt bewusst an, entgegen der Empfehlung
von Supabase. Deaktivieren wäre vorsichtiger, verlangt dann aber gepflegte
`GRANT`-Anweisungen pro Tabelle. Diese Arbeit ist hier nicht prüfbar, und der
wahrscheinliche Ausgang ist, dass irgendwann breite Rechte vergeben werden,
damit etwas läuft. Mit aktivem automatischem RLS ist die Lücke ohnehin
geschlossen: neue Tabelle bekommt RLS, RLS ohne Policy verweigert alles, also
ist auch eine freigegebene Tabelle leer. Die Empfehlung von Supabase richtet
sich an Teams, die Rechte bewusst verwalten.

**OrioleDB** ist Alpha, von Supabase selbst nicht für Produktivbetrieb
empfohlen, und die Unterstützung der Exclusion-Constraints mit `btree_gist`,
die das Schema braucht, ist unklar.

**Keine GitHub-Verknüpfung.** Sie deployt Schemaänderungen automatisch beim
Push. Eine fehlerhafte Migration ginge damit ohne Zwischenschritt in die
Datenbank. `supabase db push` bleibt eine ausdrückliche Handlung.

## Folgen

Neue Tabellen liefern bis zur ersten Policy null Zeilen. Das ist der gewollte
Ausgangszustand und darf nicht durch Abschalten von RLS behoben werden. Siehe
ADR 0007.

Die drei Optionen sind nach dem Anlegen nicht änderbar. Ein Wechsel bedeutet ein
neues Projekt.

2026-10-18: Die Selbstregistrierung im gehosteten Projekt ist aus (Lasse,
nachgesehen an `/auth/v1/settings`: `disable_signup: true`,
`mailer_autoconfirm: false`). Die Mindestlänge des Passworts von 10 Zeichen
setzt Lasse im Dashboard; nachgesehen ist sie noch nicht. Der offene Punkt
unten ist beantwortet: `anon` bekommt keine Rechte an Tabellen in `public`,
auch nicht an künftigen (ADR 0396, Punkt 4).

## Offene Punkte

Ob `anon` Rechte auf fachlichen Tabellen braucht. Vermutlich nicht, dann sind
die automatisch vergebenen GRANTs für `anon` zu entziehen. Teil von ADR 0007.
