---
id: 0005
titel: Neue Abhängigkeiten brauchen eine ausdrückliche Freigabe
status: entschieden
datum: 2026-08-05
bereich: grundlagen
betrifft:
  - package.json
grundlage: []
verwandt: [0001, 0003]
ersetzt:
geprueft: entfaellt
---

## Kontext

Der Code entsteht durch KI-Werkzeuge, der Gründer liest ihn nicht. Eine neue
Abhängigkeit ist damit die am schwersten zu bemerkende Änderung am Projekt: sie
ist eine Zeile in `package.json`, sie funktioniert sofort, und ihre Folgen
zeigen sich Monate später als Sicherheitslücke, aufgegebenes Paket oder als
Abstraktion, die den Zugriff auf die tragenden Postgres-Constraints verdeckt.

`package.json` sagt, was vorhanden ist. Es sagt nicht, ob etwas fehlt, weil es
verboten ist oder weil es noch keiner gebraucht hat. Diese Unterscheidung ist
ohne Codelesen nicht erkennbar und muss deshalb aufgeschrieben werden.

## Entscheidung

`package.json` ist die einzige Quelle darüber, was benutzt wird. Es wird nirgends
in Prosa gespiegelt.

Eine Änderung an `package.json` ist eine Nutzerentscheidung. Der PreToolUse-Hook
blockiert sie und verlangt eine Rückfrage mit Begründung.

Ausgeschlossen ohne neue Entscheidung:

| Kategorie | Grund |
|---|---|
| ORM (Prisma, Drizzle, TypeORM) | verdeckt die Constraints, die die Fachlogik tragen, erschwert RLS. → ADR 0003 |
| Jede Abhängigkeit in `lib/abrechnung/` | der Rechenkern bleibt abhängigkeitsfrei. → AGENTS.md Regel 2 |
| Bibliotheken für Geldarithmetik | Integer-Cents plus eigene Verteilfunktion. → ADR 0004 |
| Zustandsverwaltung (Redux, Zustand, MobX) | Serverkomponenten und `useState` reichen für den Umfang |
| Weitere UI-Bibliotheken neben Tailwind und shadcn/ui | zwei Gestaltungssysteme parallel kosten mehr als sie bringen |
| Supabase-spezifische Funktionen jenseits Auth, Storage, RLS | hält den Ausweichpfad auf selbst gehostetes Postgres offen. → ADR 0003 |

Automatische Aktualisierungen (Dependabot, Renovate) bleiben aus, solange der
Code nicht gegengelesen wird. Ein grüner Test ist bei sechs Golden Tests kein
ausreichender Nachweis, dass ein Versionssprung harmlos war.

## Begründung

Der Hook ist nicht dazu da, Abhängigkeiten zu verhindern. Er ist dazu da, dass
jede einzelne einmal benannt und begründet wird, damit sie später nachvollziehbar
ist. Die Frage "warum ist das hier drin" muss aus dem Repository beantwortbar
sein.

## Verworfene Alternativen

**Freie Hand mit nachträglicher Durchsicht.** Setzt voraus, dass jemand die
Durchsicht machen kann. Solange das nicht der Fall ist, ist der Zeitpunkt der
Aufnahme der einzige, an dem eine Entscheidung fällt.

**Eine Positivliste erlaubter Pakete.** Zu starr und altert sofort. Eine
Negativliste plus Freigabepflicht deckt dasselbe ab, ohne bei jedem harmlosen
Werkzeug im Weg zu stehen.

## Folgen

Jede aufgenommene Abhängigkeit wird in `docs/entscheidungen/50-betrieb/` als
kurze ADR festgehalten, mit einem Satz zum Zweck. Kein Kontext, keine
Alternativen, nur Zweck und Datum.

Beim späteren Sicherheitsreview ist `package.json` gegen diese Liste prüfbar.

2026-08-31: **Die Eintragspflicht gilt ab der ersten selbst aufgenommenen
Abhängigkeit, der Ausgangsbestand ist ausgenommen.** Bis heute ist kein
einziger solcher Eintrag entstanden: in `docs/entscheidungen/50-betrieb/`
liegen sechs Entscheidungen, keine davon ist ein Abhängigkeitsvermerk. Die
vorhandenen dreizehn Pakete — vier produktiv, neun in der Entwicklung —
stammen aus `create-next-app`, im Fall von `@supabase/supabase-js` aus
ADR 0003. Sie werden nicht rückwirkend begründet: dreizehn nachträglich
erfundene Zwecksätze wären Prosa und keine Nachvollziehbarkeit.

Folge daraus für den Sicherheitsreview: eine Liste von Einträgen gibt es erst
ab der nächsten Aufnahme. Für den Ausgangsbestand ist die Prüfgrundlage die
Negativliste in der Entscheidung, nicht eine Liste von ADRs.

2026-09-20: **Die erste selbst aufgenommene Abhängigkeit.** `heic-decode`
(HEIC und HEIF zu Bildpunkten, WebAssembly) und `sharp` (JPEG schreiben, TIFF
lesen; lag als Beigabe von Next schon im Baum und steht jetzt ausdrücklich da,
weil eigener Code es aufruft). Zweck: die Anzeigefassung eines Blattes, das der
Browser nicht zeigt. Freigegeben vom Projektinhaber am 2026-09-20; der Vermerk
mit Zweck ist ADR 0138 in `50-betrieb/`, wie oben vorgesehen. Die Negativliste
ist nicht berührt: keine UI-Bibliothek, kein ORM, nichts in `lib/abrechnung/`.

## Offene Punkte

Ob und wann Sicherheitsaktualisierungen automatisiert werden. Sinnvoll ab dem
Zeitpunkt, an dem ein Engineer dazukommt.
