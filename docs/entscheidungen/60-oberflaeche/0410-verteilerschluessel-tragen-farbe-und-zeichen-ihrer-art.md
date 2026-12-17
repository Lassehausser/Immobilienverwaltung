---
id: 0410
titel: Verteilerschlüssel tragen Farbe und Zeichen ihrer Art, die Auswahl ist nach Art gruppiert und nennt das Vorjahr zuerst
status: ersetzt
datum: 2026-10-21
bereich: oberflaeche
betrifft:
  - components/schluesselmarke.tsx
  - components/feld.tsx
  - components/rechnungsmaske.tsx
  - components/positionstabelle.tsx
  - components/abrechnungspruefung.tsx
  - components/blatteckdaten.tsx
  - components/umlagepraxis.tsx
  - components/hindernisbuendel.tsx
  - app/globals.css
  - app/(anwendung)/objekte/[id]/page.tsx
  - app/(anwendung)/abrechnungen/page.tsx
grundlage: []
verwandt: [0307, 0254, 0145, 0334]
ersetzt:
geprueft: nein
---

## Kontext

Die acht Verteilerschlüssel standen überall als gleich aussehender Text, in
der Auswahl als flache Liste. Lasse am 2026-10-16 (#1199, Notiz 24): Farben
würden das Überfliegen und Auswählen erleichtern. Am selben Tag (Notiz 22):
von der Seite eines Objekts führte kein Weg zu seinen Abrechnungen.

Farben sind im Produkt schon belegt: Rot hält an, Taupe heißt prüfen, Grün
heißt erledigt (ADR 0307). Acht Schlüsselfarben würden damit konkurrieren und
sich nicht merken lassen.

## Entscheidung

1. **Fünf Arten, nach der Frage, woran der Anteil einer Einheit hängt:**
   Größe (Wohnfläche, Miteigentumsanteile), Personen, Verbrauch (eigene
   Zähler, externe Abrechnung), je Einheit (Einheiten, Direktzuordnung),
   Vermieter (nicht umlagefähig).
2. **Je Art eine Farbe und ein Zeichen:** Blau mit Grundriss, Violett mit
   Person, Petrol mit Zähler, Beere mit Gebäude, Grau mit Euro. Kein Rot,
   Grün oder Taupe. Je Darstellung ein eigener Ton; der Text auf der Marke hat
   hell mindestens 4,7 : 1, dunkel mindestens 6,3 : 1.
3. **Die Marke steht überall, wo ein Schlüssel gewählt ist**, auch im
   geschlossenen Auswahlfeld statt des Textes.
4. **Die Auswahl ist nach Art gruppiert**, in der Reihenfolge oben. Ist aus
   einer alten Abrechnung oder der bestätigten Praxis ein Schlüssel bekannt,
   steht er zuerst, als „Wie 2025“. Leer heißt die Auswahl „Schlüssel
   wählen“.
5. **Auf der Seite eines Objekts** führt der Knopf „Abrechnungen“ zur Liste
   der Abrechnungen, gefiltert auf dieses Objekt.

## Begründung

- Fünf Farben merkt man sich, acht nicht. Wer Blau sieht, weiß „nach Größe“.
- Das Zeichen hält die Unterscheidung lesbar, auch ohne Farbsehen.
- Die Stufenfarben bleiben eindeutig: eine Farbe an einem Schlüssel darf nie
  wie „Fehler“, „prüfen“ oder „fertig“ aussehen.
- Meist gilt der Schlüssel des Vorjahres; steht er oben, ist die richtige Wahl
  der erste Griff.

## Verworfene Alternativen

- **Farbe je Schlüssel:** acht Farben, zu viele, und einige kämen den
  Stufenfarben zu nahe.
- **Nur gruppieren, ohne Farbe:** beim Überfliegen der Kostenliste hilft es
  nicht (Lasse).
- **Schiefergrau für „je Einheit“:** neben dem Grau des Vermieters kaum zu
  unterscheiden (Lasse am Mockup).
- **Eine eigene aufklappbare Liste mit farbigen Einträgen:** eine
  Bedienung, die Tastatur und Vorlesehilfen von Grund auf neu bauen müsste;
  vorerst bleibt die Liste des Browsers, mit Gruppen.

## Folgen

- `components/schluesselmarke.tsx` hält Arten, Farben, Zeichen und die
  Auswahl; jede Stelle mit einer Schlüsselauswahl nimmt sie.
- Die Liste (`components/feld.tsx`) kann im geschlossenen Feld einen eigenen
  Knoten zeigen (`anzeige`).
- Die Liste der Abrechnungen liest `?objekt=` aus der Adresse.

## Offene Punkte

- Farbige Einträge in der aufgeklappten Liste, wenn eine eigene Liste gebaut
  wird.
- Die Überschriften der Gruppen sind Platzhalter bis zur Durchsicht der
  Meldungen (ADR 0334).
