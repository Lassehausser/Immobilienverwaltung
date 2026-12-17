---
id: 0312
titel: Der Absender einer eigenen Abrechnung wird nach derselben Regel wie der Vermieter im Vertrag erkannt, und eine andere Schreibweise des eigenen Namens ändert das Profil nicht
status: entschieden
datum: 2026-10-06
bereich: fachlogik
betrifft:
  - lib/server/eigene-abrechnung.ts
  - lib/beleg/personen.ts
  - lib/beleg/hinweisantworten.ts
  - components/abgleich-absender.tsx
grundlage: []
verwandt: [0098, 0256, 0279, 0294]
ersetzt:
geprueft: entfaellt
---

## Kontext

Die eigene Betriebskostenabrechnung nennt einen Absender, und die Prüfseite
fragt, wenn er nicht zum Profil passt (ADR 0279, Punkt 8). Verglichen wurde
dafür der Absender mit dem Anzeigenamen als Teilstring nach `vergleichsform`.
Den Vermieter im Mietvertrag vergleicht `vergleicheVermieter` dagegen
tolerant: Reihenfolge, Bindewort, Rechtsform, Titel, ein Vertreter und
Lesefehler zählen dort nicht. Zwei Regeln für dieselbe Frage, und ADR 0294
(Punkt 1) verlangt eine.

In den Testläufen vom 2026-10-05 und 2026-10-06 (Issue #730, Notiz 2 und 5)
stand der Vermieter an drei Stellen verschieden geschrieben: im Profil mit
einem Buchstaben mehr im Vornamen, im Vertrag ohne den zweiten Gesellschafter,
auf der Abrechnung mit beiden, auf einer korrigierten Fassung zusätzlich mit
dem Namen des Verwalters aus dem Briefkopf. Der Vertrag fragte in keinem Fall,
die Abrechnung fragte.

Die Antwort „Das bin ich oder meine Gesellschaft“ schrieb dann den Namen vom
Blatt ins Profil (Befund B2). Ein Lesefehler oder ein Tippfehler des Absenders
wanderte so in die eigenen Stammdaten, und mit einem Verwalter im Briefkopf
wäre dessen Name als Gesellschaft ins Profil gelangt.

Lasse hat entschieden (2026-10-05): eine Schreibvariante soll sich als
dieselbe Gesellschaft bestätigen lassen; (2026-10-06): „beides sollte als
Synonyme behandelt werden“, nach derselben Art wie bei der Anschrift. Offen
blieben laut ADR 0294 (Offene Punkte) und #730, welche Abweichungen als
gleich gelten und wo eine bestätigte Schreibweise gemerkt wird.

## Entscheidung

1. **Eine Regel.** Den Absender der eigenen Abrechnung prüft
   `vergleicheVermieter` gegen Gesellschaft, Anzeigename, Vor- und
   Familienname des Profils, wie den Vermieter im Vertrag. Passt er, wird
   nicht gefragt.
2. **Was als gleich gilt, sagt diese Regel**, und dazu muss niemand etwas
   bestätigen (ADR 0294, Punkt 4): ein Buchstabe im Vornamen, ein
   Gesellschafter mehr oder weniger, Reihenfolge, „und“, „u.“ oder „&“, die
   Rechtsform, ein Vertreter oder Verwalter neben einer bekannten Partei.
   Fremd ist ein Name, der keine bekannte Partei nennt und Wörter trägt, die
   im Profil nicht vorkommen.
3. **Passt er nicht, fragt die Seite wie bisher**, mit beiden Namen: dem vom
   Blatt und dem im Profil.
4. **Eine vierte Antwort: „Das bin ich, nur anders geschrieben.“** Sie wird
   als Antwort am Dokument gespeichert (ADR 0256, Antwort `bin_ich` zur Art
   `abrechnung_anderer_absender`). Das Profil bleibt unverändert, die Frage
   kommt an diesem Dokument nicht wieder.
5. **„Das bin ich oder meine Gesellschaft“ ändert das Profil nur
   ausdrücklich.** Das Formular zeigt den bisherigen Namen aus dem Profil
   vorbelegt, den Namen vom Blatt daneben zur Wahl. Übernommen wird er nur,
   wenn der Vermieter ihn wählt.
6. **Gemerkt wird am Dokument, nicht am Profil.** Eine Liste bekannter
   Schreibweisen am Profil gibt es vorerst nicht.

## Begründung

Der Vertrag zeigt seit dem 2026-09-29, dass die tolerante Regel die
Schreibweisen trägt, die in der Praxis vorkommen. Nachgestellt mit erfundenen
Namen nach dem Muster des Laufs gelten alle vier Fassungen derselben
Gesellschaft als dieselbe, ein früherer Eigentümer und ein Versorger bleiben
fremd. Was die Regel erkennt, soll der Vermieter nicht bestätigen müssen.

Die Antwort am Dokument braucht keine Migration: die zulässigen Antworten
stehen in `lib/beleg/hinweisantworten.ts`, die Ablage `beleg.hinweis_antworten`
gibt es (ADR 0256). Was dann noch fragt, ist selten: ein Name, den die Regel
nicht als bekannte Partei erkennt, etwa eine ältere Firmierung.

Das Profil ist das, was der Vermieter selbst über sich angegeben hat, und es
steht auf jedem Schreiben an die Mieter. Ein Wert vom Blatt darf es nur mit
einer ausdrücklichen Wahl ändern, nie als Vorbelegung, die man bestätigt.

## Verworfene Alternativen

- **Eine Liste bekannter Schreibweisen am Profil.** Sie merkte eine Variante
  über alle Dokumente hinweg, braucht aber eine neue Spalte (Migration) und
  einen Ort, an dem der Vermieter sie sieht und zurücknimmt (ADR 0294, Offene
  Punkte). Mit der toleranten Regel bleibt kaum ein Fall dafür übrig.
  Zeigt sich im Betrieb, dass dieselbe Schreibweise immer wieder fragt, wird
  das hier nachgeholt.
- **Eigene Stufen nur für Namen**, nachgebaut wie bei der Anschrift (gleich,
  ungefähr, fremd). Die Regel für den Vermieter gibt es schon und sie ist
  geprüft; eine zweite wäre wieder die doppelte Regel, die ADR 0294 abschafft.
- **„Das bin ich“ wie bisher mit dem Namen vom Blatt vorbelegen.** Das war
  der Befund B2: ein Klick auf „Speichern“ übernahm den fremden Wortlaut.
- **Nur „Jemand schreibt für mich“ anbieten.** Das ließe das Profil stehen,
  sagt aber etwas Falsches über den Absender.

## Folgen

- `lib/server/eigene-abrechnung.ts`: der Abrechnungsvorschlag liest dazu
  Gesellschaft, Vor- und Familienname aus dem Profil und vergleicht mit
  `vergleicheVermieter`; der Hinweis nennt beide Namen.
- `lib/beleg/hinweisantworten.ts`: `abrechnung_anderer_absender` kennt
  `schreibt_fuer_mich` und `bin_ich`.
- `components/abgleich-absender.tsx`: die vierte Antwort, und das Formular
  „Das bin ich“ mit dem Profilnamen vorbelegt.
- Ein Absender, der vorher fragte, weil ein Buchstabe fehlte, fragt nicht
  mehr. Eine Abrechnung, deren Absender wirklich fremd ist, fragt wie bisher.
- 2026-10-16: Punkte 4, 5 und 6 geändert durch ADR 0389: der Absender wird
  gegen eine Liste bekannter Namen je Konto gehalten, mit denselben fünf
  Antworten wie der Vermieter im Vertrag („bin ich“, „vertrete ich“, „meine
  Hausverwaltung“, „früherer Eigentümer“, „jemand anderes“), gemerkt je Name
  statt am Dokument. Bekannt ist ein Absender nur mit gleichem Schlüssel; ein
  nach Punkt 2 nur ähnlicher fragt, mit Vorbelegung. Das Fenster ändert das
  Profil nicht mehr, auch nicht auf ausdrückliche Wahl; dafür gibt es die
  Profildaten. Ein Absender „jemand anderes“ soll die Abrechnung ins Archiv
  legen (ADR 0391); das ist noch nicht angedockt.

## Offene Punkte

- [ ] Die Namen der Mieter (Issue #730, Frage 5 vom 2026-10-06: ein
      Buchstabe im Familiennamen zwischen Vertrag und Abrechnung). Sie gehören
      zur Erkennung des Mietverhältnisses (ADR 0294, Punkt 1) und nicht hierher.
- [x] Ob eine Liste bekannter Schreibweisen am Profil doch nötig wird (siehe
      Verworfene Alternativen). 2026-10-16: ja, als Liste bekannter Namen je
      Konto mit einer Rolle je Name, nicht am Profil (ADR 0389).
