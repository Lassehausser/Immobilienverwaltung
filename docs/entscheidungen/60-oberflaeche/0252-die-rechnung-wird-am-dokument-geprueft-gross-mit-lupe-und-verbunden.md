---
id: 0252
titel: Die Rechnung wird am Dokument geprüft — breit, mit dem Knopf „Dokument vergrößern“, mit einer Lupe auf jeder erkannten Stelle, und Feld und Stelle zeigen aufeinander
status: entschieden
datum: 2026-10-02
bereich: oberflaeche
betrifft:
  - app/(anwendung)/belege/[id]/page.tsx
  - components/blattpruefer.tsx
  - app/texte/rechnungsstellen.ts
  - app/globals.css
grundlage: []
verwandt: [0094, 0117, 0153, 0173]
ersetzt:
geprueft: entfaellt
---

## Kontext

Am 2026-10-02 hat Lasse Rechnungen mit echten Unterlagen über „Neue Rechnung“
hochgeladen und geprüft (Issue #585, Notizen 1, 4, 5 und 6). Vier Dinge
standen dem Prüfen im Weg:

- **Die Upload-Karte sitzt schief.** Sie steht linksbündig in einem
  760 Bildpunkte breiten Kasten ohne Zentrierung, und der Inhaltsbereich
  liegt rechts der Seitenleiste. Die Einrichtung zentriert ihre Karten.
- **Das Dokument ist zu klein.** Die Rechnungsprüfung in der Anwendung hat
  höchstens 1120 Bildpunkte, geteilt in zwei gleiche Spalten. Am Bildschirm
  mit 1920 Bildpunkten blieben links und rechts rund 560 Bildpunkte frei,
  während das Datum auf dem Dokument nicht zu lesen war. Den Weg zu mehr
  Fläche gibt es (Issue #425), aber als unscheinbaren Textknopf
  „Fokusansicht“, den niemand als Hilfe gegen „zu klein“ erkennt. Er hat keine
  Entscheidung; ADR 0117 regelt die Breite nur für die Einrichtung.
- **Eine erkannte Stelle lässt sich nur durch Zoomen lesen.** Wer prüfen
  will, ob ein Betrag stimmt, muss das ganze Dokument vergrößern und die
  Stelle suchen.
- **Feld und Stelle wissen nichts voneinander.** ADR 0094 legt fest, dass
  Zeile und Rahmen aufeinander zeigen. Beim Mietvertrag ist das gebaut, im
  Feldabgleich der geprüften Rechnung auch (ADR 0173). In der Maske einer noch
  ungeprüften Rechnung nicht: wer über „Gesamtbetrag“ fährt, sieht keine
  Stelle aufleuchten, und welcher Kasten zu welchem Feld gehört, muss er raten.

Lasse hat am 2026-10-02 alle vier Vorschläge angenommen.

## Entscheidung

**Die Rechnung wird am Dokument geprüft, und das Dokument bekommt dafür
Fläche, eine Lupe und eine Verbindung zu den Feldern.**

1. **Die Upload-Karte steht im Inhaltsbereich mittig**, wie in der
   Einrichtung.
2. **Die Prüfseite einer Rechnung ist breit**: 1440 Bildpunkte wie die
   Prüfseiten der Einrichtung (ADR 0117), solange das Dokument neben der
   Maske steht. Ohne Dokument bleibt die Seite schmal.
3. **Der Knopf heißt „Dokument vergrößern“** und ist ein sichtbarer Knopf am
   Dokument, kein Textverweis. Er tut, was die Fokusansicht tut: Die
   Seitenleiste fährt hinaus, die Begrenzung der Breite fällt, und das Dokument
   bekommt zwei Drittel. Zurück geht es mit „Normale Ansicht“. Das gilt für
   jede Seite mit Dokument, nicht nur für die Rechnung.
4. **Die Lupe.** Fährt man über eine erkannte Stelle oder klickt sie an,
   erscheint sie herausgelöst und vergrößert neben sich, mit dem Namen des
   Feldes darüber. Liegen mehrere Felder auf derselben Stelle (Brutto, Netto
   und Zahlbetrag auf einer Zeile), nennt die Lupe alle. Zieht der Zeiger
   weg, verschwindet sie; ein Klick hält sie fest, ein zweiter löst sie.
5. **Feld und Stelle zeigen aufeinander**, in beide Richtungen, wie in
   ADR 0094: Fahren oder Springen in ein Feld der Maske hebt seine Stelle im
   Dokument hervor und zeigt sie in der Lupe. Eine Stelle, die angeklickt
   wird, hebt ihr Feld hervor. Ein Feld ohne Stelle bekommt keine.

## Begründung

**Prüfen heißt das Papier lesen können.** Wer das Datum auf dem Dokument
nicht lesen kann, prüft nicht, sondern nickt ab, und genau das soll der
Prüfschritt verhindern (ADR 0117, Begründung). Die freie Fläche am Rand ist
da; sie war nur nicht erreichbar.

**Ein benannter Knopf statt einer versteckten Ansicht.** „Fokusansicht“
beschreibt, was die Software tut, nicht, was der Vermieter will. „Dokument
vergrößern“ ist der Satz, den er selbst sagen würde.

**Die Lupe vergrößert nur, worauf es ankommt.** Das ganze Dokument zu zoomen
verschiebt den Ausschnitt, und der Vermieter verliert die Stelle. Die Lupe
zeigt die eine Stelle groß und lässt alles andere, wo es ist.

**Die Verbindung ist schon entschieden, nur nicht gebaut.** ADR 0094 gilt für
jedes Dokument mit Rahmen. Die Rechnung war die Lücke.

## Verworfene Alternativen

**Den ganzen Anwendungsrahmen breiter machen.** Formularseiten mit einer
Spalte werden davon nicht besser, nur leerer. Dasselbe Argument wie in
ADR 0117.

**Die Lupe als festes Feld über dem Dokument.** Sie stünde weit weg von der
Stelle, und das Auge müsste springen. Neben der Stelle bleibt der
Zusammenhang sichtbar.

**Die Lupe auch in Mietvertrag und eigener Abrechnung.** Naheliegend, aber
nicht Gegenstand des Laufs vom 2026-10-02. Der Baustein lässt es zu, gebaut
wird es, wenn es dort gewünscht wird.

**Die Kästen der Positionen jetzt mit den Zeilen der Maske verbinden.** Die
Kästen tragen die Nummer der Position in der Lesung, nicht die der Zeile im
Formular. Ob beide übereinstimmen, weiß die Oberfläche nicht, sobald eine
Zeile entfernt oder ergänzt wurde. Eine falsche Verbindung ist schlechter als
keine (ADR 0094: „nicht den nächstbesten“).

## Folgen

- Die Kopffelder der Maske (Aussteller, Rechnungsnummer, Rechnungsdatum,
  Gesamtbetrag) sind mit ihren Stellen verbunden. Die Positionen nicht.
- Die Lupe schneidet aus dem Seitenbild, das ohnehin geladen ist. Sie braucht
  keinen weiteren Abruf und keine Angabe vom Server.
- 2026-10-12: Die Prüfseiten der Einrichtung (Mietverträge und eigene
  Abrechnungen) beginnen mit „Dokument vergrößern“. Wer einmal „Normale
  Ansicht“ wählt, behält das, hier wie überall. Auf allen anderen Seiten
  bleibt die Vorgabe aus. Der Mietvertrag hat die Lupe wie die Rechnung, und
  ein Mieterhöhungsschreiben steht auf „Schreiben ansehen“ an der Stelle des
  Vertrags. Lasse in #920 (Notizen 8, 15, 27), Gestaltung Nico.

## Offene Punkte

- Die Positionen einer Rechnung brauchen eine Zuordnung vom Server: welche
  Zeile der Maske aus welcher Position der Lesung stammt. Gehört zur
  Vorbelegung aus der Lesung (Issue #584).
- ADR 0117 verlangt, dass das Dokument die breitere Spalte ist (7 zu 6). Das
  Teilraster beginnt seit dem 2026-09-30 bei halb und halb. Ob die Rechnung
  breiter beginnen soll, ist nicht entschieden.
- Die übrigen schmalen Karten der Anwendung (Einstellungen, Seiten eines
  Objekts) stehen weiter linksbündig. Ob sie ebenfalls mittig stehen sollen,
  ist nicht entschieden.
