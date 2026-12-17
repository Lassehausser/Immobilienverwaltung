---
id: 0182
titel: Das Profil entfaltet sich nach der Rechtsform
status: entschieden
datum: 2026-09-23
bereich: oberflaeche
betrifft:
  - components/profilformular.tsx
  - components/auswahl.tsx
  - app/entwurf.ts
verwandt: [0132, 0149, 0160, 0162, 0170]
ersetzt:
geprueft: nein
---

## Kontext

Der zweite Schritt der Einrichtung, „Persönliche Angaben", zeigte beim
Betreten alles auf einmal: Vor- und Nachname, die Wahl der Rechtsform — mit
**Privatperson bereits angehakt** —, und darunter sofort die vollständige
Anschrift. Bei einer Gesellschaft kämen noch drei Felder dazu.

Zwei Dinge daran waren falsch.

**Die Vorauswahl ist eine Behauptung.** Wer durchklickt, hat hinterher
„Privatperson" im Bestand, ohne es je gewählt zu haben. Dasselbe Muster wie
die vorbelegte Gasheizung vor ADR 0149 und wie das stillschweigende
`ist_weg: false`.

**Und die Menge erdrückt.** Der Vermieter kommt von der Kontoseite, wo er zwei
Felder ausgefüllt hat, und steht vor einem Stapel. Rückmeldung des
Projektinhabers vom 2026-09-23: „so dass der user nicht von der Menge der
Felder erdrückt ist wenn er auf die zweite Seite kommt."

## Entscheidung

**Die Rechtsform beginnt ohne Auswahl.** `Profilwerte.rechtsform` ist
`Rechtsform | ""`, und `LEERES_PROFIL` trägt `""`. Leer heißt „noch nicht
gewählt" und ausdrücklich nicht „Privatperson".

**Was unter der Wahl steht, erscheint erst mit ihr.** Der Gesellschaftsblock
und die Anschrift sind eingeklappt, solange nichts gewählt ist.

**Was über der Wahl steht, bleibt sichtbar.** Vor- und Nachname stehen von
Anfang an da; die Seite fängt nicht leer an. Ausdrücklich so vom
Projektinhaber nachgereicht: „nicht leer starten sondern mit allem was über
dem Privatperson und Gesellschaft steht soll man gleich sehen."

**Die Wahl ist ein Pflichtfeld.** Sie trägt den Stern, steht in
`profilMaengel` und in `PROFILFELDER`; wer ohne sie auf „Weiter" drückt,
landet mit dem Fokus dort und liest darunter in Rot, was zu tun ist.

**`Radiogruppe` bekommt `fehler` und `pflicht`**, wie `Feld` und `Liste` sie
längst haben.

**`alsProfilanfrage` wirft**, wenn die Rechtsform leer ist.

**`FASSUNG` in `app/entwurf.ts` geht auf 2.**

## Begründung

**Eine Frage, die den Rest bestimmt, gehört vor den Rest.** Bei einer
Gesellschaft ist die Anschrift ihre, bei einer Privatperson die eigene — die
Überschrift sagt das auch so. Sie zu zeigen, bevor die Frage beantwortet ist,
heißt, sie zweimal zu beschriften.

**Ein stiller Vorgabewert ist teurer als eine Frage.** Er sieht aus wie eine
Antwort, steht später im Bestand und wird nie wieder angesehen. Die Frage
kostet einen Klick.

**Der Wurf statt eines stillen Ersatzes.** Käme in `alsProfilanfrage` eine
leere Rechtsform an, wäre ein eingesetztes „privatperson" genau die
Behauptung, die diese Entscheidung abschafft. `profilMaengel` hält die Seite
vorher auf; passiert es doch, soll es laut sein.

**Der Entwurf muss verfallen.** Ein Entwurf aus der Fassung 1 trägt
„privatperson", ohne dass jemand es gewählt hat. Ihn mitzubringen hieße, die
stille Behauptung durch die Hintertür zu behalten.

## Verworfene Alternativen

**Die Anschrift stehen lassen und nur die Vorauswahl entfernen.** Dann stünde
über der leeren Wahl eine Anschrift, deren Überschrift noch nicht feststeht.

**Alles einklappen, auch den Namen.** Eine Seite, die mit einer einzigen Frage
beginnt, wirkt wie ein Fragebogen mit verstecktem Rest. Der Projektinhaber hat
das ausdrücklich abgelehnt.

**Die Rechtsform auf die Kontoseite ziehen.** Dort geht es um den Zugang, nicht
um den Vermieter. Und die Kontoseite ist gerade erst auf zwei Felder
geschrumpft (ADR 0160).

## Folgen

- `Radio` nimmt `gewaehlt: T | ""`. Eine Gruppe ohne Vorauswahl ist damit für
  jede Auswahl im Produkt ein zulässiger Zustand, nicht nur für diese.
- `components/__tests__/pflichtfelder.test.ts` prüft `Feld` und `Liste`. Die
  `Radiogruppe` steht nicht darin; ob sie dazugehört, ist offen.
- Unter „Einstellungen" ändert sich nichts Sichtbares: ein gespeichertes Profil
  trägt immer eine Rechtsform, also steht dort alles offen.

## Offene Punkte

- **2026-09-23:** Die Prüfung `pflichtfelder.test.ts` kennt die `Radiogruppe`
  nicht. Sie um sie zu erweitern hieße, jede Auswahlgruppe im Produkt
  anzusehen — das ist eine eigene Aufgabe.
