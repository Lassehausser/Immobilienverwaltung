---
id: 0366
titel: Das Produkt heißt Tectum, die Wortmarke in der Navigation ist die Dachlinie
status: entschieden
datum: 2026-10-14
bereich: oberflaeche
betrifft:
  - components/hauptnavigation.tsx
  - components/seitenrahmen.tsx
grundlage: []
verwandt: [0145, 0082, 0153]
ersetzt:
geprueft: entfaellt
---

## Kontext

Oben in der Seitenleiste und in der Kopfzeile auf schmalen Geräten steht
heute der Schriftzug „Nebenkosten“ (`components/hauptnavigation.tsx`), in
der Schrift der Überschriften, ohne Logo. ADR 0145 hat dazu festgehalten:
„Die Wortmarke bleibt ‚Nebenkostenabrechnung‘. […] Das ist der Name des
Produkts.“ In der Leiste selbst stand schon damals die Kurzform
„Nebenkosten“.

Seit dem 2026-10-13 hat das Produkt einen Namen: Tectum. Die Webseite
(Repository `Hausverwaltung-app/webseite`) trägt ihn seitdem, mit einer
Wortmarke aus dem Wort in gesperrten Großbuchstaben unter einer flachen
Dachlinie. Der Name ist lateinisch für „Dach“. Die Anwendung zeigt
weiter den alten Namen, und wer von der Webseite in die Anwendung kommt,
sieht ein anderes Produkt.

## Entscheidung

1. **Das Produkt heißt Tectum.**
2. **Die Wortmarke in der Navigation ist die Dachlinie:** das Wort
   „TECTUM“ in gesperrten Großbuchstaben, darüber eine flache Dachlinie,
   genau so breit wie das Wort. Sie steht an beiden Stellen, an denen
   heute „Nebenkosten“ steht: oben in der Seitenleiste und in der
   Kopfzeile auf schmalen Geräten.
3. **Die Farben kommen aus der Anwendung.** Das Wort in der Textfarbe
   (`--color-text`), die Dachlinie in der Akzentfarbe: dunkel
   `--color-navy`, hell `--dunkelgrund-streifen`. Keine eigene Logofarbe.
4. **Nicht geändert werden** die Kopfzeile der Einrichtung
   („Nebenkostenabrechnung“, `components/seitenrahmen.tsx`), der
   Seitentitel im Browser und das Browser-Symbol. Siehe Offene Punkte.

Nico am 2026-10-14.

## Begründung

Die Webseite und die Anwendung sind ein Produkt. Ein Vermieter, der sich
auf der Webseite einträgt und danach die Anwendung öffnet, soll dasselbe
Zeichen wiedersehen.

Die Farben der Webseite sind die der Anwendung; die Webseite hat sie aus
`app/globals.css` übernommen. Eine eigene Logofarbe wäre die erste Farbe,
die es in der Anwendung sonst nirgends gibt.

Die Wortmarke steht in Großbuchstaben, obwohl die Navigation sonst gemischt
schreibt. Der Kommentar an der Wortmarke begründet die gemischte Schreibung
damit, dass eine Marke in Versalien neben den Überschriften „wie ein Rest“
aussähe. Das galt für einen Schriftzug in der Schrift der Überschriften.
Mit der Dachlinie ist sie ein Zeichen und keine Überschrift mehr.

## Verworfene Alternativen

- **Der Name ohne Zeichen**, „Tectum“ als Schriftzug wie heute
  „Nebenkosten“. Dann sieht die Anwendung anders aus als die Webseite.
- **Die drei Häuser unter einem Dach**, das erste Logo der Webseite vom
  2026-10-13. Nico hat es am 2026-10-14 verworfen.
- **Grundriss, Fassade, Etagen, Schlüssel** als Zeichen. Am 2026-10-14
  gezeigt; Nico hat die Dachlinie gewählt.
- **Alle Stellen auf einmal umbenennen**, auch Einrichtung, Seitentitel und
  Browser-Symbol. Nico wollte zuerst nur die Navigation.

## Folgen

- `components/hauptnavigation.tsx`: an beiden Stellen die Wortmarke statt
  des Schriftzugs „Nebenkosten“.
- ADR 0145, Ausnahme „Die Wortmarke bleibt ‚Nebenkostenabrechnung‘“: gilt
  für die Navigation nicht mehr. Dort fortgeschrieben.
- `scripts/pruefe-woerter.mjs` führt „Nebenkosten“ als erlaubte Ausnahme für
  die Wortmarke in der Leiste. Die Ausnahme wird damit an dieser Stelle
  überflüssig. Der Pfad gehört Lasse; als Issue gestellt, nicht hier
  geändert.
- 2026-10-14: `components/seitenrahmen.tsx`: die Kopfzeile der Einrichtung zeigt
  die Wortmarke statt „Nebenkostenabrechnung“ (siehe Offene Punkte).

## Offene Punkte

- Die Kopfzeile der Einrichtung zeigt weiter „Nebenkostenabrechnung“. Ob
  dort ebenfalls die Wortmarke steht, ist offen.
- 2026-10-14: **Erledigt: die Einrichtung zeigt die Wortmarke.** Nico: das
  Logo fehlt im Onboarding und in der Abrechnung, es soll dort stehen. Die
  Kopfzeile der Einrichtung (`components/seitenrahmen.tsx`) trägt sie seitdem,
  auf jedem Schritt, auch beim Hochladen der eigenen Abrechnung. Der
  Abrechnungslauf liegt unter der Navigation und hatte sie schon.
- Seitentitel im Browser („Nebenkostenabrechnung, Einrichtung“,
  `app/layout.tsx`) und Browser-Symbol (`app/favicon.ico`) sind unverändert.
- Die Unterzeile der Webseite, „Immobilienbesitz, einfach“, steht in der
  Anwendung nicht.
