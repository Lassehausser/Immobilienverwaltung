---
id: 0003
titel: Postgres läuft über Supabase in der Region Frankfurt
status: entschieden
datum: 2026-08-05
bereich: grundlagen
betrifft:
  - supabase/config.toml
  - supabase/migrations/
grundlage:
  - "Art. 44 ff. DSGVO"
verwandt: [0001, 0010]
ersetzt:
geprueft: nein
---

## Kontext

Das Fachmodell ist relational und besteht aus Zeitintervallen. Es nutzt
`daterange` mit Exclusion-Constraint über `btree_gist`, generierte Spalten,
Enums und deferrable Constraints. Genau diese Constraints fangen Fehler ab, die
der Anwendungscode sonst machen würde, und der Anwendungscode wird nicht
gegengelesen.

Damit ist Postgres gesetzt und nicht Gegenstand dieser Entscheidung. Offen war,
wer es hostet und ob die Zusatzschichten genutzt werden.

## Entscheidung

Postgres läuft über Supabase, Region Frankfurt. Genutzt werden zusätzlich Auth,
Storage und Row Level Security. Der Zugriff erfolgt über den Supabase-Client,
ohne ORM.

## Begründung

RLS ist der Hauptgrund und der ist projektspezifisch. Mandantentrennung liegt
damit in der Datenbank, nicht in der Anwendung. Ein vergessenes
`where benutzer_id = ...` kann keine Fremddaten ausliefern, weil die Datenbank
sie nicht herausgibt. Siehe ADR 0010.

Dazu kommen Auth, Storage für Belege und Typgenerierung aus dem Schema. Das sind
mehrere Wochen Arbeit, die entfallen.

## Verworfene Alternativen

**Selbst gehostetes Postgres bei einem EU-Anbieter.** Datenschutzrechtlich
saubere Lage, aber Auth, Storage und RLS-Integration müssten selbst gebaut
werden. Bleibt der Ausweichpfad, siehe Folgen.

**Firebase, Convex und andere Dokumentenspeicher.** Fallen wegen des relationalen
Zeitintervallmodells aus, nicht wegen Bequemlichkeit.

**Ein ORM (Prisma, Drizzle) über Postgres.** Verdeckt die Constraints, die hier
die Fachlogik tragen, und erschwert RLS. Der generierte Supabase-Typ aus dem
Schema leistet das Nötige.

## Folgen

Supabase ist ein US-Unternehmen. Region Frankfurt und AV-Vertrag sind vorhanden,
die Übermittlungsfrage ist damit nicht abschließend geklärt. Für den MVP mit
zwei Design-Partnern, deren Daten mit ihrem Wissen verarbeitet werden,
vertretbar.

Weil Supabase Open Source ist, bleibt der Umzug auf selbst gehostetes Postgres
möglich, ohne das Schema anzufassen. Damit diese Option erhalten bleibt: kein
Gebrauch von Supabase-spezifischen Funktionen jenseits von Auth, Storage und
RLS. Keine Edge Functions als Ort für Fachlogik.

Der Service-Role-Key umgeht RLS vollständig und darf nie mit
`NEXT_PUBLIC_`-Präfix auftreten.

2026-10-18: Eine Funktion der Datenbank, aufgerufen über `.rpc`, ist
gewöhnliches Postgres und keine Supabase-spezifische Funktion im Sinn des
Satzes oben; PostgREST ist dieselbe offene Schicht, über die jede Abfrage mit
`.from()` läuft. Der Ausweichpfad bleibt offen. Siehe ADR 0397.

## Offene Punkte

Prüfung der Übermittlungsfrage vor dem ersten Kunden außerhalb des
Design-Partner-Kreises. Zu klären mit einem Datenschutzberater, nicht selbst.

Automatische Backups einschalten und einen Rücksprung einmal üben, bevor echte
Kundendaten im System sind.
