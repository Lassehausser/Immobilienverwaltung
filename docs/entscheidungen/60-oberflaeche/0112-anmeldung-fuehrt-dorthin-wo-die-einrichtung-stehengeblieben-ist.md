---
id: 0112
titel: Eine Anmeldung mitten in der Einrichtung führt dorthin, wo sie stehengeblieben ist
status: entschieden
datum: 2026-09-18
bereich: oberflaeche
betrifft:
  - app/page.tsx
  - lib/server/profil.ts
  - lib/vertrag.ts
  - app/anbindung/typen.ts
  - app/anbindung/mock.ts
  - app/anbindung/http.ts
grundlage: []
verwandt: [0066, 0080, 0082]
ersetzt:
geprueft: entfaellt
---

## Kontext

Die Weiche in `app/page.tsx` kannte zwei Zustände: Einrichtung abgeschlossen
führte in die Anwendung, alles andere auf Schritt 1, „Konto erstellen".

Ein dritter Zustand war nicht vorgesehen: **angemeldet, aber noch mitten in der
Einrichtung**. Er ist nicht der Ausnahmefall, sondern der Normalfall — die
Einrichtung hat sechs Schritte, der geführte Upload darunter sieben
Teilschritte, und niemand erledigt das in einem Zug.

Wer sich anmeldete, um weiterzumachen, landete damit auf demselben Formular,
das ein völlig Unbekannter sieht. Ohne einen Hinweis, dass die Anmeldung
funktioniert hat, ohne einen Weg zurück in den angefangenen Stand. **Zwischen
„hat geklappt" und „hat nicht geklappt" gab es keinen sichtbaren Unterschied.**

Aufgefallen ist es beim Testen am 2026-09-18: zwei Anmeldeversuche, beide
serverseitig erfolgreich, beide endeten sichtbar auf „Konto erstellen". Die
naheliegende Deutung — das Passwort stimmt nicht — war die falsche, und der
zweite Versuch war die Folge davon. Ein dritter hätte an der schon vergebenen
Adresse scheitern müssen, also an einer Fehlermeldung, die den Verdacht noch
bestätigt hätte.

Dazu kommt, dass die Einrichtung **zwei Wege** hat. Schritt 3 stellt die Frage,
ob Unterlagen hochgeladen werden sollen; wer zusagt, geht über vier Stationen,
wer ablehnt, gibt alles selbst ein. Eine Weiche, die diesen Unterschied nicht
kennt, setzt den einen Weg auf dem anderen wieder ab.

ADR 0082 hat für die Zeit **nach** der Einrichtung dieselbe Lücke geschlossen:
die Anwendung beginnt nicht auf einer beliebigen Liste, sondern auf einer
Seite, die sagt, was fehlt und wo es weitergeht. Für die Zeit **während** der
Einrichtung stand die Frage offen und war nie beantwortet.

## Entscheidung

`ladeEinrichtungsstand` gibt neben dem Abschlusszeitpunkt den **ersten noch
offenen Schritt** zurück. Die Startseite setzt nur um, was dort steht: kein
offener Schritt heißt Anwendung, jeder andere Wert heißt Einrichtung und
benennt gleich die Stelle.

Die Kette folgt dem Weg durch die Oberfläche, einschließlich der Abzweigung in
den Upload:

```
profil → [ upload/mietvertraege → upload/objekte → upload/abrechnung
           → upload/rechnungen ]
       → objekt → mietverhaeltnisse → abschluss
```

Die Klammer betritt nur, wer auf dem Upload-Weg ist. Erkannt wird das an seiner
**Spur** — ein hochgeladenes Blatt oder eine abgeschickte Station —, nicht an
der Wahl aus Schritt 3: die wird an eine Adresse geschrieben, die es auf dem
Server nicht gibt, und niemand liest sie.

**Eine abgeschickte Station wird übersprungen.** Was hochgeladen und bestätigt
ist, wird nicht erneut verlangt.

Nach der letzten Station **fällt die Regel in den gemeinsamen Teil durch**.
`upload/bestaetigen` ist kein Ziel.

Der gesamte Schritt wird **aus dem Bestand abgeleitet** und nicht gemerkt. Der
Abschluss hat Vorrang vor allem: wer ihn bestätigt hat, wird nicht in die
Einrichtung zurückgeschickt, auch wenn später Daten wegfallen. Der nicht
angemeldete Fall bleibt, wie er war: Schritt 1.

## Begründung

**Abgeleitet schlägt gemerkt.** Ein Merker für den erreichten Schritt bräuchte
eine Spalte, eine Migration, und vor allem jemanden, der ihn bei jedem Schritt
mitzieht. Der Bestand dagegen kann nicht veralten: wer ein Objekt hat, hat
eines. Dieselbe Begründung trägt schon den Lauf-Schritt der Abrechnung
(ADR 0066), und `lib/vertrag.ts` verlangt für einen gespeicherten Uploadstand
ausdrücklich erst eine Entscheidung und eine Migration.

**Die Spur ist belastbarer als die Absicht.** Die Wahl aus Schritt 3 wäre die
direkte Auskunft, aber sie ist nicht zu haben, und sie wäre auch die
schwächere: eine Zusage, der nie eine Tat folgte, sagt weniger als ein
hochgeladenes Blatt. Entscheidend ist die Gegenrichtung — wer selbst eingibt,
hinterlässt **keine** der beiden Spuren, und nur darauf kommt es an, damit der
manuelle Weg unberührt bleibt.

**Die leere Station zählt mit.** Wer keine Mietverträge hat, schickt die
Station trotzdem ab (`useStationAbschicken`, ADR 0080) und hat danach keinen
einzigen Beleg. Ohne dieses zweite Glied fiele ausgerechnet er aus dem
Upload-Weg heraus, den er gerade geht.

**Übersprungen wird, was bestätigt ist.** Eine Station noch einmal anzubieten,
nachdem der Vermieter sie abgeschickt hat, ist eine Rücknahme seiner Handlung.
Der Abschluss einer Station ist nach ADR 0080 ein eigener Schritt und gibt das
Lesen frei — er ist keine Durchgangsmarke, die man beliebig wiederholt.

**Die Häuser stehen mitten in der Kette.** `upload/objekte` ist die Station, an
der aus den gelesenen Verträgen Häuser entstehen, und die
Betriebskostenabrechnung danach hängt an einem Haus. Die Reihenfolge ist
fachlich und nicht erzählerisch.

**Das Durchfallen verhindert eine Falle.** Ob jemand die Bestätigung am Ende
des Uploads hinter sich hat, steht allein im Browser. Als Ziel wäre
`upload/bestaetigen` ein Schritt, den niemand je abschließen kann — bei jedem
Aufruf der Startseite wieder dieselbe Seite. Verloren geht durch das
Weglassen nichts: die Bestätigung führt ohnehin nur auf `objekt` oder
`mietverhaeltnisse`, und beide stehen in der Kette.

**Die Entscheidung gehört auf den Server.** „Wo geht es weiter" ist eine
Aussage über den Bestand, nicht über den Bildschirm. Läge sie im Browser,
müsste die Startseite fünf Bestände laden, um eine Weiche zu stellen, und die
Regel stünde an der Stelle, an der sie am schlechtesten prüfbar ist. Die
Oberfläche rechnet nie — auch nicht an einer Weiche.

**Die Bestätigung bleibt eine Handlung.** Liegen alle Daten vor, lautet die
Antwort `abschluss` und nicht „fertig". Regel 8 gilt auch hier: der Übergang
ist eine Nutzerhandlung und keine Folge davon, dass genug Zeilen dastehen.

## Verworfene Alternativen

**Einen Merker für den erreichten Schritt speichern.** Der offensichtliche Weg,
und er hätte auch die Teilschritte innerhalb einer Station abgedeckt.
Verworfen, weil er eine Spalte, eine Migration und eine Schreibbewegung in
jedem der dreizehn Schritte kostet — und weil ein vergessener Schreibvorgang
einen Zustand hinterlässt, der still falsch ist. Der Bestand ist ohne Pflege
richtig.

**Die Wahl aus Schritt 3 auf den Server ziehen.** Sie wird bereits an
`/api/einrichtung/upload/opt-in` geschickt; es fehlt nur die Route und eine
Spalte. Verworfen, weil die Spur dieselbe Frage ohne Migration beantwortet und
dabei die ehrlichere Auskunft ist. Ein Ja, dem nichts folgte, würde den
Vermieter in einen Upload schicken, den er nie begonnen hat.

**Auf „Konto erstellen" nur einen Hinweis einblenden**, dass man angemeldet ist,
mit einem Verweis auf den nächsten Schritt. Billiger, aber es lässt den
Vermieter auf einer Seite stehen, die er nicht mehr braucht, und verlangt von
ihm, einen Hinweis zu lesen, statt ihn dorthin zu bringen, wo er hinwollte. Ein
Formular, das man überspringen soll, hätte gar nicht erst erscheinen dürfen.

**Immer auf `/start` leiten und die Einrichtung dort als offenen Punkt
zeigen.** Das hätte ADR 0082 bis in die Einrichtung verlängert. Verworfen, weil
`/start` Bestand voraussetzt, den es während der Einrichtung noch nicht gibt:
die Seite bestünde beim ersten Aufruf fast nur aus Leerstellen. Der geführte
Pfad ist so lange der richtige, bis er einmal zu Ende gegangen wurde.

**Den Upload ganz aus der Kette lassen**, weil er freiwillig ist. So stand es
im ersten Entwurf dieser Entscheidung, mit der Begründung, sein Fortschritt
liege allein im Browser. Das stimmt für die Wahl, nicht für die Belege: die
Upload-Seiten bauen ihren eigenen Stand ohnehin aus den Belegen vom Server
wieder auf. Verworfen nach Rückfrage des Projektinhabers am 2026-09-18 — wer
den Upload mittendrin verließ, wäre sonst auf dem manuellen Formular
aufgeschlagen, also auf dem Weg, den er gerade nicht gewählt hatte.

## Folgen

- 2026-09-18: `Einrichtungsstand` trägt das Feld `weiter`. Die Weiche in
  `app/page.tsx` hängt allein daran; `abgeschlossen_am` sagt weiterhin, *wann*
  bestätigt wurde, und nicht mehr, *wohin* es geht.
- 2026-09-18: `Einrichtungsschritt` ist der Vertrag über die acht Werte. Die
  Oberfläche schreibt die Liste nicht ab, sondern nimmt sie von dort — die
  Werte sind Pfade unter `app/einrichtung/`, und zwei auseinanderlaufende
  Listen wären zwei Wahrheiten darüber, wohin der Vermieter geschickt wird.
- 2026-09-18: Wer einen Ordner unter `app/einrichtung/` umbenennt, ändert eine
  Antwort des Servers mit. Das ist der Preis dafür, dass die Weiche keine
  eigene Übersetzungstabelle führt.
- 2026-09-18: Die Regel steht als reine Funktion `naechsterSchritt` neben der
  Abfrage und hat zwölf eigene Tests ohne Datenbank. Die Übersetzung aus
  `upload_abschluss` prüft ein Test gegen die echte Datenbank mit — ein falsch
  gelesenes Feld fände kein reiner Test.
- 2026-09-18: Der Mock führt dieselbe Regel ein zweites Mal
  (`app/anbindung/mock.ts`). Geteilt werden kann sie nicht: die Serverfassung
  wohnt neben einem Supabase-Client, und sie von dort zu holen zöge ihn in das
  Bündel des Browsers.
- 2026-09-18: Die Startseite kostet fünf Abfragen statt einer. Sie laufen
  nebeneinander, es sind Existenzfragen, und sie stehen vor der ersten
  gezeigten Seite.

## Offene Punkte

- 2026-09-18: Die Teilschritte **innerhalb** einer Station — Prüfen, Umlage —
  sind keine Ziele. Wer beim Prüfen der gelesenen Verträge aufhört, kommt am
  Anfang seiner Station wieder herein. Die Blätter sind gelesen, es geht also
  nichts verloren, aber der Weg ist länger als nötig.
- 2026-09-18: Wer den Upload zusagt und dann sofort abbricht, ohne ein Blatt
  und ohne eine abgeschickte Station, hinterlässt keine Spur und wird beim
  Wiedereinstieg als „gibt selbst ein" behandelt. Das ist die Kehrseite davon,
  die Wahl nicht zu speichern; es trifft genau den Fall, in dem noch nichts
  getan wurde.
- 2026-09-18: Die Einrichtung sagt beim Wiedereinstieg nicht, **dass** sie
  fortgesetzt wird. Der Vermieter landet richtig, aber ohne ein Wort dazu, was
  seit dem letzten Mal schon steht. Ein Satz im Schrittband wäre der nächste
  Schritt; er ist hier bewusst nicht mitentschieden, weil er Text ist und kein
  Weg.
- 2026-09-18: Ob `abschluss` der richtige Landepunkt ist, wenn alle Daten
  vorliegen, ist nicht erprobt. Denkbar wäre auch die Zusammenfassung selbst.
  Erst beim Gebrauch zu beurteilen.
