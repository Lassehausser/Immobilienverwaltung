---
id: 0245
titel: Im Schritt „Betriebskostenabrechnung“ liegen nur die eigenen Abrechnungen an Mieter samt Anschreiben, alles mit Kosten gehört zu „Rechnungen“, und was dort trotzdem als Kostenart gelesen wird, ist ein Vorschlag, bis der Vermieter die Art bestätigt
status: entschieden
datum: 2026-10-01
bereich: fachlogik
betrifft:
  - lib/beleg/weiche.ts
  - lib/server/belege.ts
  - lib/server/abrechnung.ts
  - lib/server/bestaetigen.ts
grundlage: []
verwandt: [0040, 0073, 0078, 0234, 0242]
ersetzt:
geprueft: nein
---

## Kontext

Die Uploadstufe ist eine Angabe des Vermieters über einen Stapel und grenzt
die Einordnung nur ein: weicht die gelesene Art ab, entsteht ein Befund, und
gelesen wird nach dem Blatt (ADR 0073). Welche Arten hinter einer Stufe stehen,
sagt `erwarteteArten`. Für „Betriebskostenabrechnung“ waren das drei: die
eigene Abrechnung an einen Mieter, das Paket eines Messdienstes und eine
Rechnung, weil alle drei im Alltag „Betriebskostenabrechnung“ heißen. Die
Stufe „Rechnungen“ erwartete die Messdienstabrechnung dagegen nicht.

Am 2026-10-01 hat ein Lesetest gegen die echte Lesestrecke gezeigt, was daraus
folgen kann. Mit der neuen Art `hausgeldabrechnung` (ADR 0242) ordnete das
Modell eine eigene Betriebskostenabrechnung des Projektinhabers an seine
Mieter, mit Anschreiben vorne, in zwei von zwei Läufen als Hausgeldabrechnung
ein, auch nach Schärfung der Beschreibung. Eine Hausgeldabrechnung trägt
Kosten, die eigene Abrechnung darf das nie (ADR 0040). Abgelegt hatte der
Vermieter das Dokument im Schritt „Betriebskostenabrechnung“.

Lasse hat am selben Tag entschieden: Messdienstabrechnung und Rechnungen
gehören unter „Rechnungen“. Der Schritt „Betriebskostenabrechnung“ ist für die
eigenen Abrechnungen. Die Software schlägt die Art weiter selbst vor, der
Vermieter korrigiert.

## Entscheidung

**Der Schritt „Betriebskostenabrechnung“ erwartet die eigene Abrechnung an
einen Mieter und ihr Anschreiben (`eigene_abrechnung`, `informationsblatt`).
Der Schritt „Rechnungen“ erwartet alles, was dem Vermieter Kosten in Rechnung
stellt, die Messdienstabrechnung und die Hausgeldabrechnung eingeschlossen.
Liest die Software im Schritt „Betriebskostenabrechnung“ eine Art, die Kosten
trägt, ist das ein Vorschlag: der Beleg ist kein Kostenbeleg, bis der
Vermieter die Art bestätigt, und die Abrechnung hält an ihm an, wie an jedem
ungeprüften Beleg.**

Im Einzelnen:

1. **Die Stufe bleibt ein Hinweis und keine Wahrheit.** Gelesen wird weiter
   nach dem Blatt, und die gelesene Art bleibt der Vorschlag.
2. **Nur die gefährliche Richtung wird angehalten.** Ein Dokument aus dem
   Schritt „Betriebskostenabrechnung“ wird nie still zu einem Beleg, aus dem
   Kostenzeilen entstehen. Die andere Richtung, eine eigene Abrechnung unter
   „Rechnungen“, sperrt die Kategorie ohnehin (ADR 0040).
3. **Angehalten heißt nicht vergessen.** Solange die Art offen ist, zählt der
   Beleg in der Abrechnung als ungeprüft und hält sie an. Ein Messdienstpaket,
   das im falschen Schritt liegt, darf nicht still aus der Abrechnung fallen.
4. **Bestätigt der Vermieter die gelesene Art**, gilt sie ohne Rückfall
   (ADR 0234), und der Beleg ist ein Kostenbeleg wie jeder andere.

## Begründung

**Die Stufe trägt eine Auskunft, die das Blatt nicht trägt.** Ob ein
Dokument hineingeht oder hinausgeht, sieht man ihm nicht immer an: das Modell
hielt die Vermieter-GbR für eine Hausverwaltung. Der Vermieter weiß es, wenn
er ablegt. Wo seine Angabe der Lesung widerspricht und davon abhängt, ob Geld
zweimal gezählt wird, wird gefragt statt entschieden.

**So, wie Vermieter es selbst sortieren.** Messdienst und Verwalter stellen
Kosten in Rechnung; die eigene Abrechnung geht an den Mieter hinaus. Ein
Schritt je Richtung ist leichter zu erklären als einer je Wort.

**Anhalten statt Weglassen**, aus demselben Grund wie bei jedem ungeprüften
Beleg in `lib/server/abrechnung.ts`: unbekannt ist nicht null.

## Verworfene Alternativen

**Die Hausgeldabrechnung nicht automatisch vorschlagen, nur der Vermieter
vergibt sie.** Am 2026-10-01 vorgeschlagen, von Lasse verworfen: die Software
schlägt vor, der Vermieter korrigiert.

**Die Stufe entscheiden lassen.** Dann wäre jede falsch abgelegte Datei falsch
gelesen. Widerspricht der Erklärung des Vermieters als Vorauswahl, nie als
Wahrheit.

**Nur die Beschreibung der Art schärfen.** Gemessen am 2026-10-01: half bei
der Messdienstabrechnung, nicht bei der eigenen Abrechnung mit Anschreiben.

## Folgen

- `erwarteteArten` ändert sich für beide Stufen. Eine Messdienstabrechnung
  unter „Betriebskostenabrechnung“ bekommt den Befund „passt nicht zur
  Stufe“, unter „Rechnungen“ nicht mehr.
- `istKostenbeleg` kennt die Gegenprobe, und die Abrechnung hält an einem
  solchen Beleg an. Das Bestätigen einer Rechnung sagt in diesem Fall, dass
  zuerst die Art zu bestätigen ist.
- Die Texte am Upload, die sagen, was in welchen Schritt gehört, gehören der
  Oberfläche.

## Offene Punkte

- Eine eigene Abrechnung, die unter „Rechnungen“ abgelegt und als
  Hausgeldabrechnung gelesen wird, fängt diese Gegenprobe nicht. Das soll ein
  zweiter Blick auf den Seitentext leisten, der die Einordnung prüft und
  Unsicheres als „nicht sicher zugeordnet“ meldet. Eigener Wunsch.
