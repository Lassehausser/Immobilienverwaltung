---
id: 0160
titel: Das Konto entsteht ohne Häkchen — ein Satz unter dem Knopf statt zweier Pflicht-Einwilligungen
status: entschieden
datum: 2026-09-22
bereich: oberflaeche
betrifft:
  - app/einrichtung/konto/page.tsx
  - docs/oberflaeche/onboarding-texte.md
grundlage:
  - "Art. 6 Abs. 1 DSGVO"
  - "Art. 7 DSGVO"
verwandt: [0120]
ersetzt:
geprueft: nein
---

## Kontext

Der erste Schritt der Einrichtung verlangte zwei Häkchen: „Ich akzeptiere die
Allgemeinen Geschäftsbedingungen." und „Ich willige in die Datenverarbeitung
laut Datenschutzerklärung ein." Beide waren Pflicht, beide gesperrt den Weg,
beide trugen seit dem 2026-09-19 einen eigenen Fehlertext.

Der Projektinhaber hat am 2026-09-22 drei Dinge daran beanstandet:

1. **Die zweite Einwilligung ist rechtlich heikel.** Für die Erfüllung des
   Vertrags ist eine Einwilligung in die Datenverarbeitung meist gar nicht
   nötig, und eine gebündelte Pflicht-Einwilligung kann problematisch sein,
   weil eine Einwilligung freiwillig sein muss. Seine eigenen Worte: „Ich bin
   kein Anwalt, lass das deinen Jura-Kollegen prüfen."
2. **Die Passwortregel kam zu spät.** Sie stand erst als roter Fehler da,
   nachdem jemand ein zu kurzes Passwort getippt hatte.
3. **Der Knopf sah deaktiviert aus.** Er war grau mit Rahmen, solange etwas
   fehlte.

## Entscheidung

**Die beiden Häkchen entfallen.** An ihre Stelle tritt ein Satz unter dem
Knopf: „Mit dem Klick akzeptieren Sie die Allgemeinen Geschäftsbedingungen und
bestätigen, die Datenschutzhinweise gelesen zu haben." Beide Verweise stehen im
Satz.

**Die Passwortregel steht als Hilfetext unter dem Feld**, von Anfang an:
„Mindestens 10 Zeichen." Die Regel selbst bleibt, wie sie ist — zehn Zeichen,
kein Sonderzeichen. Der Projektinhaber hat am 2026-09-22 ausdrücklich gegen
eine Verschärfung entschieden.

**Der Knopf ist immer Navy.** Gesperrt war er ohnehin nie; wer drückt und etwas
vergessen hat, sieht seit dem 2026-09-14, was fehlt, und der Fokus springt auf
das erste offene Feld.

## Begründung

**Zwei Klicks weniger, und eine Frage weniger.** „Worin willige ich hier
eigentlich ein?" stellt sich nicht mehr, wenn nichts einzuwilligen ist. Die
Form mit dem Satz unter dem Knopf ist die übliche und die kürzere.

**Eine Pflicht-Einwilligung ist ein Widerspruch in sich.** Wer nicht
einwilligt, bekommt kein Konto — dann ist die Einwilligung keine Wahl. Das ist
der Einwand des Projektinhabers, und er trägt unabhängig davon, wie die
juristische Prüfung ausgeht: entweder die Verarbeitung braucht die Einwilligung
nicht, dann ist das Häkchen überflüssig; oder sie braucht sie, dann darf sie
nicht erzwungen sein.

**Eine Bedingung gehört vor die Eingabe.** Wer weiß, dass zehn Zeichen verlangt
sind, tippt einmal. Wer es hinterher erfährt, tippt zweimal und liest dazwischen
Rot. Das ist keine Zurechtweisung mehr, sondern eine Angabe — deshalb `hilfe`
und nicht `fehler`.

**Ein grauer Knopf wird für gesperrt gehalten.** Die Farbe sollte seit dem
2026-09-14 nicht mehr versprechen, als der Druck einlöst. Das war richtig
gedacht und falsch gelesen: der Projektinhaber hat ihn beim eigenen Durchgang
für deaktiviert gehalten. Ein Knopf, den niemand drückt, sagt auch nicht, was
fehlt.

## Verworfene Alternativen

**Nur die zweite Einwilligung streichen, das AGB-Häkchen lassen.** Ein einzelnes
Häkchen über einem Knopf ist derselbe Weg mit halber Länge. Der Satz unter dem
Knopf deckt beides, und die AGB-Zustimmung durch schlüssiges Handeln ist die
verbreitete Form.

**Den Satz über den Knopf setzen.** Dort liest ihn niemand: das Auge springt
von den Feldern auf den Knopf. Unter dem Knopf steht er da, wo der Blick nach
dem Drücken ohnehin ist — und wer zögert, findet ihn.

**Das Passwort strenger machen (Sonderzeichen).** Dem Projektinhaber am
2026-09-22 vorgelegt und von ihm verworfen: es betrifft nur neue Konten, macht
den Einstieg aber hakeliger, und die Regel gab es bis dahin nirgends — weder im
Formular noch am Server (`supabase/config.toml`: `minimum_password_length = 6`,
`password_requirements = ""`).

**Den Knopf sperren, solange etwas fehlt.** Steht seit dem 2026-09-14 fest und
bleibt verworfen: ohne Druck gibt es den Zeitpunkt „beim Absenden" nie, und
niemand erfährt, was fehlt.

## Folgen

- `app/einrichtung/konto/page.tsx`: `Kontrollkaestchen` und die beiden Zustände
  entfallen, ebenso die zwei Fehlertexte vom 2026-09-19 und der Baustein
  `Fehlerzeile`, der nur ihnen diente. `Feldname` führt nur noch `email` und
  `passwort`.
- Die Anfrage an den Server trägt `agb_akzeptiert: true` und
  `datenschutz_akzeptiert: true`, beide gesetzt durch denselben Druck.
- Das Passwortfeld trägt `hilfe`, der Knopf `art="primaer"`.

2026-09-22: **Der Hilfetext sagt auch, dass die Regel erfüllt ist.** Sobald
zehn Zeichen stehen, wird „Mindestens 10 Zeichen." grün und bekommt einen
Haken — während des Tippens, nicht erst beim Verlassen des Feldes. Wunsch des
Projektinhabers: „als Belohnung mit einem kleinen Haken, dass das Passwort
jetzt richtig ist." `Feld` trägt dafür die Eigenschaft `erfuellt`; sie wirkt
nur, wo ohnehin ein Hilfetext steht, und nie neben einem Fehler. Der Haken
steht neben der Farbe, damit die Aussage nicht allein an Grün hängt.

## Offene Punkte

- 2026-09-22: **Die juristische Prüfung steht aus.** Diese Entscheidung ist von
  niemandem mit Zulassung gelesen worden; `geprueft: nein`. Zu klären ist, ob
  für die Verarbeitung im Betrieb der Software überhaupt eine Einwilligung
  nötig ist oder ob sie auf Vertragserfüllung und berechtigtes Interesse
  gestützt werden kann, und ob die Zustimmung zu den AGB durch Klick in dieser
  Form trägt. Bis dahin ist die neue Fassung **nicht** als rechtssicher
  behauptet, sondern als die kürzere und ehrlichere.
- 2026-09-22: **`datenschutz_akzeptiert` heißt am Server, was es nicht mehr
  ist.** Gespeichert wird jetzt eine Kenntnisnahme, keine Einwilligung. Das
  Feld liegt im Kern; ob es umbenannt, geteilt oder gestrichen wird, ist dort
  zu entscheiden — als Änderungswunsch zu stellen.
- 2026-09-22: **Die Anmeldeseite ist nicht angefasst.** Sie trägt keine
  Häkchen, aber sie zeigt die Passwortregel ebenfalls erst im Fehlerfall. Ob
  der Hilfetext auch dorthin gehört, ist nicht entschieden — beim Anmelden ist
  die Regel keine Bedingung mehr, sondern eine Erinnerung.
