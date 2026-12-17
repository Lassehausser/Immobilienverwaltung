# Software für Immobilienverwaltung

Software für Vermieter, die ihre Häuser selbst verwalten. Gebaut von August bis
November 2026 von Lasse und Nico, fast vollständig mit Claude Code. Das Projekt
ist beendet und wird nicht weiterentwickelt. Diese Kopie enthält den letzten
Stand ohne Versionsgeschichte.

## Was die Software kann

**Betriebskostenabrechnung.** Der Vermieter fotografiert oder lädt Rechnungen,
Mietverträge und Abrechnungen des Messdienstes hoch. Ein Sprachmodell liest die
Dokumente aus, die Software ordnet sie Objekten und Wohnungen zu und erstellt
daraus die jährliche Abrechnung je Mieter. Der Vermieter prüft das Ergebnis und
gibt es ausdrücklich frei, erst dann geht es als PDF an den Mieter.

**Finanzen.** Was ein Haus gekostet hat, was es einbringt, was an die Bank
geht, was übrig bleibt, dazu Kennzahlen und eine Kaufbewertung.

## Stand bei Projektende

Die Software hat keine echten Nutzer gesehen. Der geplante Start mit rund zehn
Vermietern aus dem Bekanntenkreis fand nicht mehr statt. Getestet wurde mit
Unterlagen eines real verwalteten Bestands und mit rund 11.000 automatischen
Tests. Die fachlichen und rechtlichen Annahmen sind nicht anwaltlich geprüft,
rund 190 Entscheidungen tragen deshalb den Vermerk „geprüft: nein“.

Die verwendete Next.js-Version 16.4.2 hat eine bekannte Sicherheitslücke. Vor
einem Betrieb im Netz sollte sie aktualisiert werden.

## Bekannte offene Fehler

Bei Projektende waren 215 Issues offen, überwiegend Wünsche aus Testläufen. Die
Liste ist nicht Teil dieser Kopie. Diese Fehler waren bekannt und nicht behoben.
Die fünf Fehler in der Rechnung beschreibt `docs/bekannte-fehler.md` mit
Beispiel, Codestelle und Vorschlag zur Behebung.

**Rechnung**
- Personenschlüssel: Bei Mieterwechsel oder teilweisem Leerstand wird der
  Anteil einer Wohnung nach Tagen statt nach Personentagen auf die Mieter
  verteilt (`lib/abrechnung/abrechnung.ts`, Aufruf von `verteileAufZeiten`).
  Wechselt dabei die Personenzahl, trägt ein Mieter zu viel oder zu wenig.
- Messdienst bei Mieterwechsel: Schreibt der Messdienst je Mieter eine eigene
  Abrechnung, werden die Beträge trotzdem nach Tagen auf beide Mietverhältnisse
  verteilt.
- Doppelte Kosten: Schornsteinfeger und Heizungswartung, die schon in der
  Heizkostenabrechnung des Messdienstes stehen, können zusätzlich umgelegt
  werden.
- Lohnkosten nach § 35a: Eine Lohnsumme vom Blatt wird auch auf Positionen
  ohne Lohnanteil verteilt. Die Summe je Kostenart bleibt richtig.
- Eine freigegebene Abrechnung bleibt freigegeben, wenn sich danach ihre
  Grundlage ändert.

**Lesen der Dokumente**
- Durchgestrichene und handschriftlich geänderte Beträge, etwa eine Kaution,
  werden mit dem gedruckten Wert übernommen.
- Einzelne Lesefehler an Beträgen und Kostenarten, etwa „1.500.00 €“.
- Beim Zusammenfügen vieler Blätter werden Mietverträge mit
  Fortsetzungsblättern auseinandergerissen.

**Sicherheit und Datenschutz**
- XML-Rechnungen werden ohne Prüfung ihres Inhalts abgelegt und können Skript
  enthalten.
- Ein einzelnes Konto kann mit sehr großen Bildern Server oder Datenbank für
  alle anhalten.
- Abmelden beendet die Sitzung nur im Browser, und es gibt kein „Passwort
  vergessen“.
- Daten lassen sich nicht löschen oder exportieren, die Datenschutzseite ist
  leer.

## Wo man anfangen sollte

Der Umfang ist groß: rund 240.000 Zeilen Code, 100.000 Zeilen Dokumentation und
etwa 500 Entscheidungsdokumente. Für einen ersten Eindruck reichen fünf Dateien:

| Datei | Warum |
|---|---|
| `lib/abrechnung/geld.ts` | Wie Geld exakt in Cent gerechnet und verteilt wird |
| `lib/abrechnung/abrechnung.ts` | Der Rechenkern der Abrechnung: Umlage, Zeiträume, Leerstand |
| `lib/server/modell.ts` | Wie Dokumente mit dem Sprachmodell ausgelesen werden |
| `supabase/migrations/0059_zugriffsregeln_in_einer_form.sql` | Zugriffsschutz, der jedes Konto vom anderen trennt |
| `docs/arbeitsweise/AGENTS-original.md` | Die Regeln, mit denen Claude gesteuert wurde |

Der Bereich Finanzen liegt getrennt in `lib/finanzen/` (`kennzahlen.ts` für
Darlehen, Cashflow, Rendite und AfA, `kaufbewertung.ts` für die Bewertung eines
Kaufs).

Einige Dateien sind sehr groß, etwa `components/pruefbildschirm.tsx` (4.700
Zeilen), `app/anbindung/mock.ts` (8.300 Zeilen) und `lib/vertrag.ts` (11.000
Zeilen, überwiegend Kommentar). Sie sind über Wochen gewachsen und nie zerlegt
worden. Viele Kommentare verweisen auf Issues, die es in dieser Kopie nicht
gibt.

## Ausprobieren ohne Zugangsdaten

Die Oberfläche hat einen Nachbau des Servers, der im Browser läuft. Dafür
braucht es weder Datenbank noch Sprachmodell.

```bash
npm ci
cp .env.example .env.local      # NEXT_PUBLIC_API_MODUS=mock ist voreingestellt
npm run dev
```

Dann `http://127.0.0.1:3000/?muster=neu` öffnen. Das legt einen Beispielbestand
mit mehreren Objekten, Mietern und Belegen an. `?muster=hart` lädt einen Bestand
mit schwierigen Fällen. Hochgeladene Dokumente werden im Nachbau nicht wirklich
gelesen.

Der Nachbau entspricht nicht der echten Serverlogik. Er ist eine eigene,
vereinfachte Umsetzung, die mit erfundenen Daten antwortet, damit die
Oberfläche ohne Server gebaut werden konnte. Er zeigt die Bedienung. Zahlen und
Ergebnisse können vom echten Server abweichen.

## Echter Betrieb

Dafür braucht es ein eigenes Supabase-Projekt (Datenbank, Anmeldung, Ablage)
und einen API-Schlüssel von Mistral für das Auslesen der Dokumente. Die
Variablen stehen mit Erklärung in `.env.example`. Die Datenbank entsteht aus
`supabase/migrations/`. Der Weg ist für die Weitergabe nicht erneut geprüft
worden.

## Aufbau

| Ordner | Inhalt |
|---|---|
| `lib/abrechnung/` | Rechenkern der Abrechnung: reine Funktionen, Geld in ganzen Cent, keine Abhängigkeiten |
| `lib/finanzen/` | Rechenkern der Finanzen |
| `lib/beleg/` | Auslesen und Einordnen der Dokumente |
| `lib/server/` | Serverlogik hinter den Routen |
| `app/api/` | Schnittstelle, reine Durchreichen an `lib/server/` |
| `app/`, `components/` | Oberfläche (Next.js, React, Tailwind) |
| `app/anbindung/` | Verbindung der Oberfläche zum Server, dazu der Nachbau |
| `supabase/migrations/` | Datenbankschema mit Zugriffsschutz je Tabelle |
| `docs/fachwissen/` | Fachliche Grundlagen (Umlage, Heizkosten, Belegarten) |
| `docs/entscheidungen/` | Rund 500 Entscheidungsdokumente, Übersicht in `KARTE.md` |
| `docs/arbeitsweise/` | Die Arbeitsregeln des Teams, siehe unten |
| `tests/` und `__tests__/` | Rund 11.000 Tests |

## Prüfen

```bash
npx tsc --noEmit
npx vitest run --project rein    # alle Tests ohne Datenbank
```

Die Tests im Projekt `datenbank` brauchen ein Supabase-Projekt und schlagen
ohne Zugangsdaten mit einer Erklärung fehl.

## Arbeitsweise

`docs/arbeitsweise/` enthält die beiden Dateien, mit denen das Team Claude Code
gesteuert hat: harte Regeln mit ihrer maschinellen Absicherung und ein Ablauf,
der festlegt, wann welche Prüfung fällig ist. Die Hooks, die
GitHub-Abläufe und die internen Skills dazu sind in dieser Kopie entfernt,
ebenso persönliche Daten aus Tests und Dokumentation.

## Nutzung

Alle Rechte liegen bei den Autoren. Der Empfänger dieser Kopie darf sie lesen,
ausprobieren und Ideen daraus für eigene, private Projekte verwenden. Eine
Weitergabe des Codes an Dritte oder eine kommerzielle Nutzung ist nicht
gestattet. Die Software ist ungeprüft für den echten Einsatz und kommt ohne
Gewähr. Die Paragraphenverweise in der Dokumentation sind nicht anwaltlich
geprüft.
