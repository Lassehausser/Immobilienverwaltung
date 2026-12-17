---
id: 0184
titel: Die Heizungsart hält die Einrichtung nicht auf, sie kommt von der Heizkostenabrechnung
status: entschieden
datum: 2026-09-23
bereich: oberflaeche
betrifft:
  - components/objektformular.tsx
  - app/einrichtung/objekt/page.tsx
  - app/einrichtung/upload/objekte/page.tsx
verwandt: [0149, 0166, 0169, 0179, 0183]
ersetzt: 0174
geprueft: nein
---

## Kontext

ADR 0174 hat die Heizungsart am 2026-09-22 zur Pflicht im Schritt „Objekt"
gemacht. Der Grund stand im Code: seit ADR 0166 wurde sie nur noch dort
gefragt — „wenn nicht hier, dann nirgends".

Seit ADR 0179 stimmt das nicht mehr. Das Abrechnungspaket des Messdienstes hat
einen Prüfbildschirm, und die Heizungsart, die der Kern darauf liest, kommt dort
als Rückfrage beim Vermieter an. Die Pflicht war als Ersatz für diesen fehlenden
Bildschirm gebaut worden.

Am 2026-09-23 hat der Projektinhaber beim Testen festgelegt, dass die Angabe die
Einrichtung nicht aufhalten soll: sie steht auf der Heizkostenabrechnung, die
er ohnehin hochlädt (Issue #353).

## Entscheidung

**Die Heizungsart ist in der Einrichtung keine Pflicht.** Leer heißt wieder
„noch nicht gewählt" (ADR 0149). Vorgeschlagen wird sie aus dem
Messdienstpaket (ADR 0179), und der Abschluss nennt sie als offene Angabe, ohne
aufzuhalten.

Die Liste im Formular behält ihre obere Zeile „Bitte wählen". Sie nennt den
Zustand, ohne etwas zu versprechen.

## Begründung

**Ein Umweg um ein Blatt, das ohnehin kommt.** Wer seine Heizkostenabrechnung
hochlädt, soll nicht vorher gefragt werden, was darauf steht.

**ADR 0149 hatte recht und ist wieder ungeschmälert.** Eine Pflicht ohne
Unterlage lädt zum Raten ein, und eine geratene Heizungsart sieht aus wie eine
gewählte. Das war der Fehler vor ADR 0149.

**Der Abschluss hält das Netz.** Seine Liste führt die Heizungsart weiter als
eine der Angaben, ohne die die erste Abrechnung nicht entstehen kann (ADR 0169).
Der Erfolgszustand erscheint erst, wenn sie gewählt oder bestätigt ist.

## Verworfene Alternativen

**Pflicht behalten, bis das Messdienstpaket in der Einrichtung hochgeladen
wird.** Die Einrichtung kennt keine feste Reihenfolge, in der das Paket vor dem
Objekt kommt. Die Pflicht würde genau die Vermieter aufhalten, deren Paket noch
nicht da ist.

**Die obere Zeile wieder „Weiß ich noch nicht" nennen.** Das war ein Angebot,
als die Angabe frei war, und ist es jetzt wieder. „Bitte wählen" sagt aber
dasselbe, ohne eine dritte Antwort neben „gewählt" und „nicht gewählt"
vorzutäuschen. Kein Anlass, die Beschriftung ein zweites Mal zu wechseln.

## Folgen

2026-09-23 `components/objektformular.tsx`: `fehlendeEinrichtungspflicht` und
`einrichtungspflichtFehler` geben nur noch die Anschrift zurück, wie
`fehlendePflicht` und `pflichtFehler`. Beide Namen bleiben, damit die beiden
Einrichtungsseiten ihren Sprung ins erste offene Feld unverändert behalten. Die
Liste „Heizungsart" trägt kein Sternchen und keinen Fehler mehr.

2026-09-23 `Liste` behält ihr `fehler` aus ADR 0174; es wird hier nicht mehr
benutzt, steht aber für andere Listen bereit.

## Offene Punkte

2026-09-23 **Ohne hochgeladenes Messdienstpaket bleibt die Heizungsart offen,
bis der Vermieter sie im Objekt wählt.** Die Liste am Abschluss führt ihn dort
hin. Ob die Einrichtung ihn früher auf das Paket hinweist, ist nicht
entschieden.
