---
id: 0010
titel: Mandantentrennung liegt in der Datenbank, nicht in der Anwendung
status: entschieden
datum: 2026-08-05
bereich: sicherheit
betrifft:
  - supabase/migrations/
  - tests/isolation.test.ts
grundlage:
  - "Art. 33 DSGVO"
verwandt: [0001]
ersetzt:
geprueft: nein
---

## Kontext

Mandantenfähige Anwendung mit personenbezogenen Daten Dritter: Namen, Adressen
und Zahlungshistorie von Mietern. Der Gründer liest keinen Code und kann eine
fehlerhafte Abfrage nicht erkennen. Ein Datenleck zwischen Vermietern ist ein
meldepflichtiger Vorfall mit 72 Stunden Meldefrist.

## Entscheidung

Row Level Security ist auf jeder Tabelle aktiv, ab der ersten Migration. Jede
fachliche Tabelle führt `benutzer_id` direkt mit, auch wo sie über Fremdschlüssel
herleitbar wäre.

Jede neue Tabelle braucht im selben Commit eine Policy **und** einen
Isolationstest, der als Nutzer A versucht, Daten von Nutzer B zu lesen, und
fehlschlägt, wenn das gelingt.

## Begründung

Mit RLS kann ein vergessenes `where benutzer_id = ...` keine Fremddaten
ausliefern, weil die Datenbank sie nicht herausgibt. Das ist das Netz, das die
fehlende Fähigkeit zum Code-Review ersetzt.

Die redundante `benutzer_id` erlaubt Policies ohne mehrstufige Joins. Der Preis
ist, dass Inserts sie konsistent setzen müssen.

## Verworfene Alternativen

**Mandantentrennung in der Anwendungsschicht.** Bei sauberer Umsetzung
gleichwertig und von erfahrenen Teams oft bevorzugt. Ausgefallen, weil die
Umsetzung hier von KI-Werkzeugen kommt und nicht gegengelesen wird.

**Eine Datenbank pro Kunde.** Sicherste Variante, betrieblich für einen
Alleingänger nicht tragbar.

## Folgen

Der Service-Role-Key umgeht RLS vollständig und darf ausschließlich in
serverseitigen Code, nie mit `NEXT_PUBLIC_`-Präfix.

Der Isolationstest ist der wichtigste Test im Projekt, vor jeder Rechenlogik.

## Offene Punkte

Supabase ist ein US-Unternehmen. Region Frankfurt und AV-Vertrag sind vorhanden,
die Übermittlungsfrage ist damit nicht vollständig geklärt. Für den MVP mit zwei
Design-Partnern vertretbar. Vor breitem Verkauf zu prüfen, Alternative ist
selbst gehostetes Postgres.

Externes Sicherheitsreview vor dem ersten echten Kundendatensatz. Ein bis zwei
Tage Freelancer, gezielt auf RLS-Policies, Ablage der Geheimnisse und
Migrationskette.
