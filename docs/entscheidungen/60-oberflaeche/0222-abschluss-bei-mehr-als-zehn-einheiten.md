---
id: 0222
titel: Bei mehr als zehn Einheiten prüft der Abschluss je Haus und nur, was die eigene Abrechnung braucht
status: entschieden
datum: 2026-09-29
bereich: oberflaeche
betrifft:
  - app/einrichtung/abschluss/page.tsx
  - app/einrichtung/abschluss/ansehen.ts
verwandt: [0097, 0217, 0220]
ersetzt:
geprueft: nein
---

## Kontext

Der Abschluss der Einrichtung ist eine Prüfseite (ADR 0217). Sie zeigt je
Haus die Angaben, mit denen gerechnet wird, offen, und alles Übrige unter
„Weitere Angaben". Am 2026-09-29 hat der Projektinhaber die Grenze gesetzt:
bis zu zehn Einheiten reicht eine Seite, darüber nicht (ADR 0217, Offene
Punkte).

Auch mit nur den rechnenden Angaben wird die Seite lang: bei 30 Wohnungen
sind es je Wohnung die Fläche und je Mietverhältnis Mieter, Mietzeit,
Vorauszahlung und Personen, zusammen um 150 Zeilen. Wer lange überwiegend
richtige Daten prüft, übersieht die seltenen Fehler zunehmend (Nielsen,
„Vigilance", uxtigers.com). GOV.UK empfiehlt bei langen Vorgängen eine
Prüfung je Abschnitt statt einer am Schluss (Design System, „Check answers");
Import- und Buchhaltungsprogramme stellen das Auffällige vor den Rest
(Flatfile, Lexware Office). Eine Vermietersoftware mit einem Prüfschritt beim
Einrichten war nicht zu finden.

Am Abschluss ist schon bekannt, nach welchem Schlüssel der Vermieter jede
Kostenart verteilt: er hat es im Schritt „Umlage" bestätigt (ADR 0097), und
die Oberfläche kann es je Haus abrufen (`umlagepraxisStand`). Welche
Stammdaten ein Schlüssel liest, steht im Rechenkern
(`lib/abrechnung/umlage.ts`): `wohnflaeche` die Wohnfläche,
`miteigentumsanteile` den Miteigentumsanteil, `personen` die Personenzahl;
`einheiten`, `direktzuordnung`, `externe_abrechnung` und
`nicht_umlagefaehig` keine Angabe an der Einheit.

Entscheidung des Projektinhabers am 2026-09-29: bei mehr als zehn Wohnungen
im Onboarding nur die Werte, die die eigene Abrechnung braucht, und geprüft
je Haus mit dem Auffälligen oben.

## Entscheidung

**Hat der Bestand mehr als zehn Einheiten, zusammengezählt über alle Häuser,
prüft der Abschluss je Haus, und je Haus nur die Angaben, die seine bestätigte
Umlagepraxis braucht.**

1. **Oben eine Übersicht der Häuser** mit ihrem Stand: „2 von 5 Häusern
   geprüft". Jedes Haus führt auf seine eigene Prüfung.
2. **Je Haus eine Prüfung im Aufbau von ADR 0217**, mit einer eigenen
   Bestätigung für dieses Haus. Oben stehen die Angaben, die einen Blick
   verdienen (`ansehen.ts`), darunter der Rest.
3. **Nur, was die eigene Abrechnung braucht:**
   - immer: Anschrift, Beginn des Abrechnungsjahres, Abrechnungsprinzip,
     Name des Hauptmieters, Mietzeit, Vorauszahlung - jede Abrechnung
     braucht sie;
   - Wohnfläche nur, wenn eine Kostenart nach Wohnfläche verteilt wird;
   - Miteigentumsanteil nur bei `miteigentumsanteile`;
   - Personen nur bei `personen`.
4. **Ohne bestätigte Umlagepraxis** - etwa wer ohne alte Abrechnung von Hand
   eingerichtet hat - stehen alle rechnenden Angaben wie in ADR 0217. Was
   gebraucht wird, lässt sich dann nicht wissen.
5. **„Weitere Angaben" entfällt** ab dieser Größe. Sie stehen in der
   Anwendung als Übersicht (ADR 0220).
6. **Bis zu zehn Einheiten bleibt alles, wie ADR 0217 es festlegt.**

## Begründung

**Die Liste wird kürzer, ohne dass etwas Rechnendes fehlt.** Wer nichts nach
Personen verteilt, hat mit einer falschen Personenzahl keinen falschen Euro.
Ihn danach zu fragen, kostet Aufmerksamkeit, die bei der Vorauszahlung fehlt.

**Je Haus, weil das die Einheit ist, in der der Vermieter denkt.** Eine
Abrechnung entsteht je Haus, und die Unterlagen liegen je Haus. Kleine,
abgeschlossene Prüfungen mit sichtbarem Fortschritt halten länger als eine
Wand aus Zahlen.

**Das Auffällige oben**, weil es die Stellen sind, an denen Fehler
wahrscheinlich sind - der Befund aus Import und Bankabgleich. Der Rest bleibt
sichtbar und nicht zugeklappt: was keine Regel erkennt, soll trotzdem vor
Augen stehen.

**Was später gebraucht wird, fällt dort auf.** Verteilt der Vermieter in
einem späteren Jahr eine Kostenart nach Personen, hält der Abrechnungslauf
ohne Personenzahl an (`keine_personenzahl` in `lib/server/abrechnung.ts`),
ebenso ohne Wohnfläche (`keine_wohnflaeche`). Die Verkürzung hier verliert
also nichts still.

## Verworfene Alternativen

**Eine Seite, nur kürzer.** Vom Projektinhaber gegen die Prüfung je Haus
abgewogen und verworfen: auch gekürzt bleibt sie bei 30 Wohnungen lang.

**Je Merkmal prüfen** - erst alle Flächen, dann alle Vorauszahlungen. Ein
Ausreißer fiele im Vergleich auf, aber das einzelne Mietverhältnis ginge als
Ganzes verloren. Als späterer Zusatz denkbar.

**Eine Tabelle mit Sammelbestätigung.** Schnell, lädt aber am ehesten zum
Durchwinken ein.

**Die ganze Einrichtung auf die rechnenden Angaben kürzen.** Erwogen und vom
Projektinhaber nicht gewählt; diese Entscheidung betrifft nur den Abschluss.

## Folgen

- Der Abschluss braucht je Haus die bestätigte Umlagepraxis, einen Aufruf je
  Haus. Scheitert er, gilt das Haus als ohne Praxis (Punkt 4).
- Die Grenze zählt Einheiten, nicht Mietverhältnisse und nicht Häuser.
- 2026-09-29: Gebaut. Die Regel steht in `app/einrichtung/abschluss/bedarf.ts`
  (mit Tests), die Grenze dort als `EINHEITEN_JE_SEITE`. Die Übersicht und
  die Seiten je Objekt stehen in `app/einrichtung/abschluss/page.tsx`.
  „Dieses Objekt stimmt" führt gleich zum nächsten offenen Objekt; ist keines
  mehr offen, zurück zur Übersicht. Markierungen an Angaben, die die Praxis
  nicht braucht, fallen mit weg. Im Nutzertext heißt es „Objekt", nicht
  „Haus" (ADR 0145).

## Offene Punkte

- 2026-09-29: Ob die Einrichtung erst abgeschlossen werden kann, wenn jedes
  Haus bestätigt ist, oder auch mit einem Haus „später", ist nicht
  entschieden.
- 2026-09-29: Ein einzelnes Haus mit mehr als zehn Einheiten bleibt eine
  lange Prüfung. Ob es innerhalb des Hauses weiter geteilt wird, ist offen.
- 2026-09-29: Ob die Kürzung auf die eigene Praxis auch unterhalb von zehn
  Einheiten gelten soll, ist nicht gefragt worden.
