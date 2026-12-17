---
id: 0470
titel: Am Handy stehen die unsicheren Angaben einer Rechnung als Karten unter dem Blatt, eine nach der anderen, und der Kostenbalken der Zentrale laesst sich antippen
status: entschieden
datum: 2026-11-05
bereich: oberflaeche
betrifft:
  - components/rechnungsmaske.tsx
  - components/blattpruefer.tsx
  - components/start-uebersicht.tsx
  - app/globals.css
grundlage: []
verwandt: [0252, 0306, 0274, 0468, 0454]
ersetzt:
geprueft: entfaellt
---

## Kontext

Am Handy war der Pruefbildschirm einer Rechnung eine lange Seite: oben das
Blatt, darunter alle Angaben als Liste. Lasse am 2026-11-05: „gerade noch
overwhelming“. Seine Idee: das Dokument oben, darunter Frage fuer Frage;
ist eine beantwortet oder uebersprungen, fliegt die naechste von der Seite
herein.

Eine Recherche am selben Tag (Expensify, Ramp, Dext, Rossum, Monarch,
GOV.UK, Apple, Material, Emil Kowalski, Rauno Freiberg) fand: Karten
lohnen sich fuer echte Entscheidungen; GOV.UK endet jeden Ablauf mit einer
Seite, die alle Antworten als Liste zeigt; Bewegung kurz und waagerecht,
bei reduzierter Bewegung ueberblenden; jede Geste braucht einen Knopf.

Am Kostenbalken der Zentrale sah man am Handy nicht, welches Stueck welches
Haus ist: der Hinweis kam nur beim Ueberfahren mit der Maus.

## Entscheidung

**Pruefkarten (Lasse, 2026-11-05, als Entwurf zum Ansehen):**

1. Am Handy stehen die Angaben, die „prüfen“ tragen (dazu „nicht gelesen“
   und eine Angabe mit Satz des Servers), als Karten unter dem Blatt, eine
   nach der anderen, mit „Angabe 1 von 2“.
2. Jede Karte zeigt das Feld selbst, eingebbar, und darunter „Überspringen“
   und „Stimmt“, ab der zweiten auch „Zurück“. „Stimmt“ macht die Angabe zur
   fertigen Zeile mit „bestätigt“, gespeichert wird weiter erst mit
   „Übernehmen“.
3. Die naechste Karte faehrt von rechts herein, beim Zurueck von links, in
   240 ms; bei reduzierter Bewegung nur Ueberblenden.
4. Das Blatt bleibt oben stehen (angeheftet), ist kuerzer (40 % der Hoehe
   statt 70 %) und zeigt die Stelle der Angabe in der Lupe.
5. Nach der letzten Karte, oder mit „Alle Angaben zeigen“, steht die ganze
   Maske wie bisher, mit „Übernehmen“.

**Kostenbalken (Lasse, 2026-11-05):** 15 statt 10 px hoch. Jedes Stueck ist
ein Knopf: ein Tipp nennt Haus und Betrag unter dem Balken und hebt die
Zeile des Hauses hervor, ein zweiter Tipp nimmt es zurueck. Der Hinweis
beim Ueberfahren bleibt, nur noch an Geraeten mit Maus.

**Von Claude festgelegt, zur Bestaetigung:**

- Karten nur fuer die unsicheren Angaben, nicht fuer alle. Klar Gelesenes
  wird nach Regel 9 nicht einzeln bestaetigt (ADR 0306); eine Karte je
  sicher gelesenem Feld waere genau das.
- Kein Wischen: nur Knoepfe. Waagerechtes Wischen am Rand stoesst mit der
  Zurueck-Geste von Safari zusammen, und Korrigieren heisst ohnehin tippen.
- Nach dem Aendern eines Feldes springt die Karte nicht von selbst weiter.
- Wortlaut: „Angabe 1 von 2“, „Stimmt“, „Überspringen“, „Zurück“, „Alle
  Angaben zeigen“.

## Begründung

Wenige Fragen auf einmal sind am kleinen Bildschirm leichter als eine lange
Liste, solange es echte Fragen sind. Am Ende alles noch einmal als Liste
zu sehen, haelt den Ueberblick und die bestehende Rueckfrage beim
Uebernehmen (ADR 0274) an ihrem Platz.

Das Blatt oben mit der Lupe auf der Stelle beantwortet die Frage „stimmt
das?“ ohne Scrollen.

## Verworfene Alternativen

- **Eine Karte fuer jede Angabe.** Widerspricht Regel 9, siehe oben.
- **Ein Blatt von unten, das man aufzieht.** Mehr Bau, und die Lupe auf dem
  Blatt oben zeigt die Stelle unmittelbar.
- **Den Kostenbalken am Handy weglassen.** Er ist die einzige Stelle, die
  die Kosten der Haeuser nebeneinander zeigt.

## Folgen

- Die Maske bleibt waehrend der Karten versteckt stehen, damit Eingaben in
  einer Karte erhalten bleiben.
- `Blattansicht` hat eine Eigenschaft `hoehe`.
- Im Nachbau zeigt die Musterrechnung „Wasserrechnung_zwei-offen“ den Fall.
- Geprueft in components/__tests__/pruefkarten-0470.test.ts.
- 2026-11-05, nach Lasses erstem Blick: Die Frage steht fest ueber der
  Leiste unten, in jeder Scrollhoehe (an <body> gehaengt, weil der
  Seitenrahmen seine Bloecke mit `transform` einblendet). Das Blatt ist nicht
  mehr angeheftet, sondern bekommt genau den Platz zwischen seinem Anfang
  und der Frage, hoechstens eine Seite; weitere Seiten scrollt man im
  Blatt. Waehrend der Karten ist der Titel klein und einzeilig, ohne
  Unterzeile und ohne „Seite nachreichen“. Felder und Knoepfe in der Frage
  40 px, engere Abstaende, kein eigener Kasten.
- 2026-11-05: Der Abschluss folgt demselben Muster (Lasse): am Handy in
  der ganzen Pruefung Titel klein, ohne „Seite nachreichen“. Nach den
  Karten, oder ohne unsichere Angabe, ist das Blatt eingeklappt („Dokument
  zeigen“), und „Abbrechen“ und „Übernehmen“ stehen fest ueber der Leiste.
  „Einzeln prüfen“ fuehrt zurueck zu den Karten.
- 2026-11-05: „Einzeln prüfen“ steht nur, solange eine Karte offen ist,
  und vorwaerts kommt nur eine offene Karte (Lasse). Nach den Karten steht
  am Handy kein „Klar gelesen“: bestaetigt ist mit „Stimmt“. Gab es keine
  Karte, bleibt die Meldung, sie ist dann das einzige Zeichen (Regel 9,
  ADR 0306).

## Offene Punkte

- Lasse sieht sich den Entwurf an. Danach, wie die Recherche raet: zwei
  oder drei Testnutzer probieren ihn am eigenen Handy.
- [x] 2026-11-06: Lasse hat den Entwurf am 2026-11-05 in mehreren Runden
  angesehen; was er geändert hat, steht unter Folgen. Offen bleibt der
  Versuch mit Testnutzern am eigenen Handy.
- Der Pruefbildschirm insgesamt ist am Handy noch zu dicht (Lasse,
  2026-11-05); das nimmt eine eigene Runde auf.
