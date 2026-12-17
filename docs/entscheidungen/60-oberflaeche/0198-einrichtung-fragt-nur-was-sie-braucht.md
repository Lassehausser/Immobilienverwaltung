---
id: 0198
titel: Die Einrichtung zeigt keinen Schritt, der nur wiederholt oder aufschiebbar ist
status: entschieden
datum: 2026-09-24
bereich: oberflaeche
betrifft:
  - app/einrichtung/upload/
  - components/upload.tsx
  - components/seitenrahmen.tsx
  - lib/server/profil.ts
grundlage:
verwandt: [0080, 0094, 0097, 0098, 0124, 0139, 0143, 0184, 0188]
ersetzt:
geprueft: nein
---

## Kontext

Der Hauptschritt „Objekt“ trug acht Teilschritte: Mietverträge, Prüfen,
Objekte, Abrechnung, Übernehmen, Umlage, Rechnungen, Bestätigen. Sie standen
als eigene Zeile unter der Überschrift, zusätzlich zur Fortschrittsleiste des
Ablaufs darüber.

Drei Beobachtungen des Projektinhabers am 2026-09-24:

**Die Zeile ist eine zweite Fortschrittsanzeige.** Dass sie keine Leiste,
sondern Text ist, ändert daran nichts — sie zählt acht Stationen auf, bevor
die erste erledigt ist. `components/upload.tsx` nennt in der Begründung zur
`Teilschrittzeile` selbst den Grund, aus dem es keine zweite Leiste gibt:
„zwei Leisten übereinander wetteifern um denselben Blick“. Die Zeile tut es
auch.

**„Objekte“ zeigt zum zweiten Mal, was der Prüfschritt gerade gezeigt hat.**
Seit ADR 0094 legt ein übernommener Mietvertrag Haus, Wohnung und
Mietverhältnis an. Wer übernommen hat, sieht auf dem Prüfbildschirm, was
entstanden ist, und danach dieselbe Anschrift noch einmal in einer Maske.
Dieselbe Doppelung war am 2026-09-14 schon einmal aufgefallen und wurde
damals nur für den Schritt **nach** dem Upload behoben (`haeuserVollstaendig`
auf der Bestätigen-Seite), nicht für den Schritt davor.

**„Rechnungen“ ist ein Schritt, den niemand jetzt erledigen kann.** Die Seite
sagt es selbst: „Ausdrücklich freiwillig und nachholbar: Rechnungen kommen
über das Jahr verteilt, und wer gerade einrichtet, hat sie selten alle zur
Hand.“ Ein Schritt, dessen eigener Text erklärt, warum man ihn überspringen
soll, ist Reibung ohne Ertrag.

**„Bestätigen“ zählt auf, was die beiden Prüfbildschirme gezeigt haben.**
Eingegeben wird dort nichts.

Die Abbruchgefahr ist der Maßstab: jeder Bildschirm, der nichts verlangt und
nichts Neues zeigt, ist eine Gelegenheit aufzuhören.

## Entscheidung

Die Einrichtung zeigt innerhalb des Schritts „Objekt“ keine eigene
Teilschrittzeile, und sie führt nur noch durch Schritte, die etwas verlangen,
das sie noch nicht hat.

Der Weg lautet:

    Mietverträge → Prüfen → [Objekte] → Abrechnung → Übernehmen → Umlage → Mieter

- Die **Teilschrittzeile entfällt ersatzlos**. Die Fortschrittsleiste des
  Ablaufs bleibt und sagt weiterhin „Objekt“.
- **„Objekte“ wird übersprungen**, wenn jeder Bestand vollständig ist:
  Pflichtfelder des Hauses, mindestens eine Wohnung, Pflichtfelder jeder
  Wohnung. Der Schritt bleibt für den Fall, dass kein Haus entstanden ist —
  die Betriebskostenabrechnung wird je Haus abgelegt und kann ohne eines nicht
  beginnen. Dasselbe „vollständig“ wie bisher auf der Bestätigen-Seite.
- **„Rechnungen“ entfällt als Schritt der Einrichtung.** Rechnungen werden
  danach unter „Belege“ erfasst.
- **„Bestätigen“ entfällt.**
- Die beiden **Prüfbildschirme bleiben**, beide: der für die Mietverträge und
  der für die eigene Abrechnung. Sie zeigen Gelesenes zur Entscheidung vor,
  und das ist keine Wiederholung.

## Begründung

Der Maßstab ist nicht die Vollständigkeit des Ablaufs, sondern die Zahl derer,
die ihn zu Ende gehen. Ein Schritt rechtfertigt sich nur, wenn er etwas
einholt, das die Einrichtung sonst nicht hat, und wenn der Vermieter es
**jetzt** einholen kann.

Daran gemessen tragen sich die verbleibenden Schritte: Mietverträge und
Abrechnung bringen Unterlagen, die beiden Prüfschritte verlangen eine
Entscheidung über Gelesenes, Umlage bestätigt die Umlagepraxis je Haus. Die
drei entfallenden bringen nichts davon.

Dass „Rechnungen“ ohne Nachteil entfallen kann, hängt an einer Eigenschaft des
Lesetors aus ADR 0080: gesperrt ist nur, was eine erklärte Stufe trägt. Ein
Beleg, der später über die Belegseite hereinkommt, trägt keine und wird sofort
gelesen (`lib/server/belege.ts`, „Ohne Stufe gibt es keine Station, auf die zu
warten wäre“). Der Schritt hielt also nichts offen, was ohne ihn zufiele.

Dass „Objekte“ bedingt und nicht ersatzlos entfällt, ist der Unterschied
zwischen dieser Entscheidung und einer Kürzung: wer nichts hochlädt oder
dessen Vertrag nicht lesbar war, braucht die Maske weiterhin, und zwar vor der
Abrechnung.

## Verworfene Alternativen

**Die Teilschrittzeile nur kürzen statt entfernen.** Fünf Punkte statt acht
wären immer noch eine zweite Anzeige neben der ersten, und die Begründung
gegen eine zweite Leiste hängt nicht an ihrer Länge.

**„Objekte“ ganz streichen und die Anschrift aus dem Vertrag genügen lassen.**
Dann hätte der Weg ohne Upload keinen Ort mehr, an dem ein Haus entsteht, und
die Abrechnung danach hinge an nichts. Der Schritt ist nicht überflüssig, er
ist nur oft schon erledigt.

**„Rechnungen“ stehen lassen und nur den Knopf „Später erledigen“
hervorheben.** Das war der Zustand: der Ausweg stand als Textknopf unter der
Ablagefläche. Ein Bildschirm, der vor allem seinen eigenen Ausgang bewirbt,
ist ein Bildschirm zu viel.

**„Bestätigen“ als Belohnungsseite behalten.** Die Belohnung hat seit ADR 0169
ihren Ort am Abschluss der Einrichtung. Eine zweite mitten im Ablauf nimmt der
ersten das Gewicht.

## Folgen

- 2026-09-24: `Teilschrittzeile` und `dateienJeTeilschritt` entfallen aus
  `components/upload.tsx`; die Eigenschaft `teilschritte` des `Seitenrahmen`
  wird nicht mehr gesetzt.
- 2026-09-24: Der Hinweis `Umgelegt` kann für eine als Rechnung gelesene Datei
  keinen Schritt mehr nennen. Er sagt stattdessen, dass sie nach der
  Einrichtung unter „Belege“ steht. Ohne diese Anpassung wäre die Umordnung
  wieder still, und das verbietet ADR 0074.
- 2026-09-24: `haeuserVollstaendig` wandert von der entfallenden
  Bestätigen-Seite nach `components/objektformular.tsx` und wird von zwei
  Stellen benutzt.
- 2026-09-24: `uploadBestaetigen()` verliert seinen einzigen Aufrufer. Der
  Aufruf ging ohnehin an eine Adresse ohne Route — unter
  `app/api/einrichtung/upload/` steht allein `abschluss` —, und `bestaetigt_am`
  wird von keiner Seite gelesen.

## Offene Punkte

- 2026-09-24: `naechsterSchritt` in `lib/server/profil.ts` führt
  `upload/rechnungen` weiterhin als Ziel. Wer wiederkommt, würde dorthin
  geschickt. Die Datei gehört nicht der Oberfläche; die Änderung ist als Issue
  gestellt. Bis dahin steht unter dem Pfad eine Seite, die die Station leer
  abschickt und weiterleitet — sichtbar ist sie nicht.
- 2026-09-24: **Erledigt** (Issue #381). `naechsterSchritt` nennt
  `upload/rechnungen` nicht mehr, und `Einrichtungsschritt` in `lib/vertrag.ts`
  führt den Wert nicht mehr. Die Weiterleitungsseite unter
  `app/einrichtung/upload/rechnungen/` und die Zeile in `app/anbindung/mock.ts`
  sind entfernt. Die Station `rechnung` bleibt.
- 2026-09-24: Ob der Wegfall von „Rechnungen“ dazu führt, dass Rechnungen
  später seltener erfasst werden, ist nicht gemessen und lässt sich vor echten
  Nutzern nicht messen.
