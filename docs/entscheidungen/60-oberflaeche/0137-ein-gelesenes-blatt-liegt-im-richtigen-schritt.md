---
id: 0137
titel: Ein gelesenes Dokument erscheint in dem Schritt, in den es gehört
status: entschieden
datum: 2026-09-20
bereich: oberflaeche
betrifft:
  - components/upload.tsx
  - app/einrichtung/upload/mietvertraege/pruefen/page.tsx
  - app/einrichtung/upload/abrechnung/pruefen/page.tsx
  - app/einrichtung/upload/rechnungen/page.tsx
  - app/einrichtung/upload/objekte/page.tsx
  - app/anbindung/mock.ts
  - app/einrichtung/upload/abrechnung/umlage/page.tsx
  - app/(anwendung)/objekte/[id]/umlagepraxis/page.tsx
grundlage: []
verwandt: [0073, 0074, 0078, 0080, 0098]
ersetzt:
geprueft: entfaellt
---

## Kontext

Der geführte Upload hat vier Ablagen: Mietverträge, Unterlagen zum Haus,
Abrechnung, Rechnungen. Wer eine Rechnung unter „Mietverträge" ablegt, tut
nichts Verbotenes — der Server weist nur ein Format ab, das dort unmöglich ist
(XML, `lib/server/belege.ts:162`), und entscheidet sonst nichts.

Was danach geschieht, war bis zum 2026-09-20 nur halb zu Ende gedacht:

- **Erkannt wird sie.** Die Einordnung (ADR 0073) liest die Datei und trägt
  `dokumentart: rechnung` ein. Der Widerspruch zur erklärten Stufe steht als
  Befund daneben (ADR 0074).
- **Als Kostenbeleg zählt sie auch.** `istKostenbeleg`
  (`lib/server/belege.ts:796`) sieht zuerst auf die gelesene Art und erst dann
  auf die Station. Eine Rechnung ist deshalb eine Rechnung, gleich wo sie lag,
  und erscheint nach der Einrichtung unter „Belege".
- **Im geführten Upload blieb sie liegen, wo sie abgelegt wurde.** Die Listen
  der Stationen entstehen in der Oberfläche aus den Belegen
  (`standAusBelegen`, seit dem 2026-09-11), und sie gruppierten allein nach
  `erklaerte_art`. Die Datei stand damit weiter im Schritt „Mietverträge", der
  Prüfbildschirm sagte „Ist das wirklich ein Mietvertrag?" und verwies auf
  „Belege" — eine Seite, die während der Einrichtung noch nicht erreichbar
  ist.

Der Projektinhaber hat am 2026-09-20 gefragt, ob eine so abgelegte Rechnung
automatisch bei den Rechnungen ankommt, und gesagt, das solle sie, für alle
Uploads.

## Entscheidung

Die Oberfläche zeigt ein **gelesenes** Dokument in dem Schritt, in den es nach
seiner gelesenen Art gehört, und sagt am Schritt, in dem es abgelegt wurde,
dass es dort nicht mehr liegt.

Drei Ziele, jedes nur, wenn es mit der Datei etwas anfangen kann:

- Was Kosten trägt, gehört zu den Rechnungen. Ob es das tut, sagt der Server
  mit `kostenbeleg` (ADR 0078); die Regel wird in der Oberfläche nicht
  nachgebaut.
- Ein Mietvertrag gehört zu den Mietverträgen.
- Eine eigene Abrechnung gehört zur Abrechnung — aber nur mit einem Haus
  daran, denn dort steht sie je Haus.

Was **nicht** gelesen ist, bleibt liegen, wo es abgelegt wurde. Was außerhalb
des geführten Uploads hereinkam (`erklaerte_art` ist null), bekommt keine
Station.

**Am Server ändert sich nichts.** `erklaerte_art` bleibt, was der Vermieter
erklärt hat, `dokumentart` bleibt, was gelesen wurde. Die Umordnung ist eine
Anzeige, keine Schreibbewegung.

## Begründung

**ADR 0074 verbietet die stille Auflösung, nicht die Auflösung.** Dort steht:
„Keine der beiden Angaben überschreibt die andere, und der Widerspruch wird
nicht still aufgelöst — in keine Richtung." Beides bleibt hier erhalten. Keine
Spalte wird überschrieben, und still ist es nicht: am Herkunftsschritt steht
ein Kasten mit Dateiname, gelesener Art und dem Weg zum neuen Schritt. Der
Befund geht nicht verloren, er bekommt eine Folge.

**Die Alternative war kein Nichtstun, sondern eine Sackgasse.** „Als Rechnung
finden Sie sie unter ‚Belege'" verweist während der Einrichtung auf eine
Seite, die es für den Vermieter noch nicht gibt. Wer dem Satz folgen will,
kann es nicht.

**Die Stationslisten sind ohnehin abgeleitet.** Sie werden seit dem
2026-09-11 aus den Belegen gebildet und nicht gespeichert. Die Zuordnung zu
ändern heißt deshalb, eine Ableitung zu ändern, und nicht, eine zweite
Wahrheit anzulegen.

**Das zweite Lesen kostet nichts.** `lieseBeleg` gibt eine vorhandene
fehlerfreie Extraktion zurück, statt das Modell erneut zu rufen
(`lib/server/belege.ts:475`). Eine Datei, die in einen anderen Schritt rückt
und dort beim Abschicken erneut gelesen wird, löst keinen Modellaufruf aus.
Das Tor aus ADR 0080 bleibt unberührt: gelesen wird weiter nur, wenn die
Station der Datei abgeschickt ist.

## Verworfene Alternativen

**`erklaerte_art` am Server umschreiben.** Das wäre die saubere Lösung, wenn
die Stufe ein Ordnungsmerkmal wäre. Sie ist aber die Aussage des Vermieters,
und sie zu überschreiben ist genau das, was ADR 0074 untersagt. Dazu fehlt der
Weg: `app/api/belege/[id]` kennt nur DELETE, und `Belegeingabe` führt kein
solches Feld. Wer es dennoch will, stellt ein Issue — die Oberfläche baut
nicht am Datenmodell.

**Je Datei ein Knopf „zu den Rechnungen verschieben".** Eine Frage mit genau
einer vernünftigen Antwort. Sie kostet den Vermieter einen Klick je Datei und
gibt ihm nichts, was er nicht schon sieht.

**Alles lassen und nur den Text schärfen.** Verworfen, weil der Satz dann
immer noch auf eine Seite zeigt, die während der Einrichtung verschlossen ist.

**Auch Mietanpassungen umlegen.** Eine Mietanpassung gehört zu einem
bestehenden Mietverhältnis und wird auf der Belegseite angewendet, nicht im
geführten Upload. Ein Schritt, der sie nur anzeigt, um denselben Satz zu
sagen, ist kein Ziel.

## Folgen

- `components/upload.tsx`: `station(beleg)` sagt, wo eine Datei liegt;
  `standAusBelegen` gruppiert danach. `Umgelegt` ist der Kasten am
  Herkunftsschritt.
- Die beiden Prüfseiten filtern nach `station()` statt nach `erklaerte_art`.
  Eine Rechnung verschwindet damit aus der Vertragsprüfung, statt dort als
  Karte ohne Handlung zu stehen.
- Der Kasten steht an allen vier Ablagen: den zwei Prüfseiten, der Seite
  „Rechnungen" und der Seite „Häuser".
- Die Teilschrittzeile zählt mit, weil sie dieselbe Ableitung benutzt.
- `app/anbindung/mock.ts`: `kostenbeleg` folgt jetzt derselben Regel wie der
  Server — erst die gelesene Art, dann die Station. Vorher kannte der Mock nur
  die Station, und die Umordnung wäre in der Stellung `mock` nie sichtbar
  geworden.

**Jede Liste, die nach der Ablage fragte, fragt jetzt nach `station()`.** Das
sind neben den beiden Prüfseiten die übernommenen Abrechnungen in der
Umlagepraxis — im Einrichtungsschritt „Umlage" und später unter „Häuser".
Damit bleibt im ganzen Produkt keine Stelle, an der eine Datei noch in ihrer
alten Ablage erscheint. Für den Vermieter ist sie verschoben; was stehen
bleibt, ist die Spalte am Server, und die sieht er nirgends.

## Offene Punkte

- 2026-09-20: **Eine eigene Abrechnung ohne Haus bleibt liegen.** Die Ablage
  „Abrechnung" ist je Haus gegliedert; eine Datei ohne `objekt_id` hätte dort
  keinen Platz. Der Prüfbildschirm sagt es, der Vermieter legt sie neu ab.
- 2026-09-20: **Die erklärte Stufe bleibt am Server stehen.** Sie ist nach
  ADR 0074 die Aussage des Vermieters und wird nicht überschrieben; am
  Bildschirm kommt sie nicht mehr vor. Zwei Folgen: eine spätere Auswertung
  muss beide Felder lesen, um zu wissen, was er gesehen hat, und ein zweiter
  Bedienweg — etwa eine künftige Belegverwaltung, die nach der Ablage
  gruppiert — müsste dieselbe Ableitung benutzen. Wer stattdessen die Spalte
  selbst umziehen lassen will, stellt ein Issue an den Kern; dort wäre zu
  entscheiden, ob die Aussage des Vermieters überschrieben oder um ein drittes
  Feld ergänzt wird.
- 2026-09-20: **Der Widerspruchs-Kasten im Prüfbildschirm** („Ist das wirklich
  ein Mietvertrag?") greift jetzt nur noch für Arten ohne Ziel — Angebot,
  Kontoauszug, Informationsblatt, Lieferschein. Ob diese vier einen eigenen
  Ort brauchen, ist nicht entschieden.
