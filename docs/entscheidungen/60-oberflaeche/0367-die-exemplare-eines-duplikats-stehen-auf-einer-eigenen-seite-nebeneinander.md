---
id: 0367
titel: Die Exemplare eines Duplikats stehen auf einer eigenen Seite nebeneinander, der Duplikat-Seite; „Behalten“ öffnet die Prüfung des Exemplars und bestätigt nichts still
status: entschieden
datum: 2026-10-14
bereich: oberflaeche
betrifft:
  - app/(anwendung)/dokumente/[id]/duplikat/page.tsx
  - app/(anwendung)/dokumente/page.tsx
  - components/doppelmarke.ts
  - components/dieselbe-datei.tsx
  - components/doppelverdacht-hinweis.tsx
  - components/sauber-gelesen.tsx
grundlage: []
verwandt: [0130, 0306, 0314, 0365]
ersetzt:
geprueft: entfaellt
---

## Kontext

Nach ADR 0365 trägt ein Duplikat seinen Hinweis an jedem Exemplar, das der
Vermieter nicht bestätigt hat, nicht mehr nur am später hochgeladenen. Zwei
Fälle (ADR 0365, Punkt 1): „Duplikat“ bei derselben Datei (`dieselbe_datei`),
„vermutlich Duplikat“ bei einer anderen Datei mit gleicher Nummer, auch wenn
der Betrag ein anderer ist, oder ohne brauchbare Nummer mit gleichem
Lieferanten, gleichem Betrag und gleichem Rechnungsdatum (`doppelverdacht`;
so legen es ADR 0130 und `doppelverdacht` in `lib/doppelerfassung.ts` fest).
ADR 0365, Punkt 1, weicht hier von ADR 0130 und vom Code ab: dort steht
„gleiche Nummer und gleicher Betrag“ (Offene Punkte). Beim vermuteten Duplikat wird kein Exemplar
mehr ohne Klick übernommen; war eines schon übernommen, bevor das andere kam,
bleibt es übernommen, und das neue zählt erst nach seiner Bestätigung
(ADR 0365, Punkt 4). Dort entscheidet der Vermieter.

ADR 0365 schlägt in ihren Folgen einen eigenen Prüfbildschirm für Duplikate
vor und entscheidet ihn nicht („ein Vorschlag an die Oberfläche“); hier heißt
er Duplikat-Seite. Das ist der Arbeitsname dieser Entscheidung, kein Wort im
Produkt. Issue #1094 beschreibt ihn als Vorschlag von Lasse: die
Exemplare nebeneinander, je Exemplar „Behalten“ und „Diese Kopie entfernen“,
erreichbar über die Marke in der Liste der Dokumente und über den Hinweis. Die
Gestaltung entscheidet Nico. #1094 schreibt dazu noch, „Behalten“ bestätige das
Exemplar („Behalten“ (bestätigt es)); diese Entscheidung legt das anders fest
(Punkt 2).

Nico am 2026-10-14, Wahl aus vorgegebenen Antworten:

- Seite oder Fenster: „Eigene Seite“.
- Was „Behalten“ bei einer Rechnung heißt: „Rechnung öffnen“ (Beschreibung
  der Antwort: führt in die Rechnungsmaske, dort wird geprüft und bestätigt;
  nichts wird still übernommen).
- Wie der Verweis auf das andere Exemplar heißt: „Erstes Exemplar“.
- Ob das zuerst hochgeladene Exemplar derselben Datei den Ein-Klick-Knopf
  behält: „Ja, behalten“.

Heute öffnet der Vermieter jedes Exemplar einzeln. Am Hinweis zu derselben
Datei (`components/dieselbe-datei.tsx`) stehen „Diese Kopie entfernen“ und der
Verweis „Erstes Exemplar öffnen“, beide nur beim Grund `hochgeladen`; am
Doppelverdacht
(`components/doppelverdacht-hinweis.tsx`) „Diese Rechnung entfernen“ und,
bei genau einem anderen Beleg, „Den anderen ansehen“; bei mehreren steht je
anderem Beleg eine Zeile mit Lieferant, Datum und Betrag und dem Verweis
„Ansehen“. Die Marke in der Liste führt zu keiner
Gegenüberstellung; ihr Text „vermutlich doppelt“ steht in
`app/(anwendung)/dokumente/page.tsx` (`Doppelmarke`), ihre Bedingung in
`components/doppelmarke.ts` (`vermutlichDoppelt`).

Was der Server für die Duplikat-Seite heute nicht liefert, gemessen an `main`
und an der Einreichung #1100:

- **Bei derselben Datei fehlt die Liste der anderen Exemplare.** ADR 0365,
  Punkt 2, hat sie entschieden („Je Dokument einmal, mit der Liste der anderen
  Exemplare“); #1100 liefert sie bei derselben Datei nicht. `fruehereDateien`
  merkt sich je Dokument das zuerst hochgeladene andere
  (`lib/doppelerfassung.ts`), und `DieselbeDatei` trägt eine Kennung
  (`beleg_id` in `lib/vertrag.ts`; in #1100 kommentiert: „Bei mehreren das
  zuerst hochgeladene“). `dateilageZu` in `lib/server/dieselbe-datei.ts`
  (#1100) kennt zwar die Köpfe aller Dokumente mit derselben Datei, gibt sie
  aber nur für die Sperre weiter. Beim Verdacht liefert #1100 die Liste: `fruehere` in
  `doppelverdachtJeDokument` nennt alle anderen Treffer, nicht nur die
  früheren.
- **Ein Verdachtseintrag hat keine Hochladezeit.** `Doppelverdacht`
  (`lib/vertrag.ts`) führt Beleg, Grund, Lieferant, Nummer, Rechnungsdatum und
  Betrag. Die Regel kennt den Zeitpunkt (`Bestandsbeleg.erstelltAm` in
  `lib/doppelerfassung.ts`), der Eintrag trägt ihn nicht.
- **„Behalten“ ist keine eigene Aktion.** Es gibt das Bestätigen
  (`app/api/belege/[id]/bestaetigen`) und das Entfernen. „Beide behalten“ hat
  am Server keinen Zustand (ADR 0365, Offene Punkte).

## Entscheidung

**Die Exemplare eines Duplikats stehen auf einer eigenen Seite nebeneinander,
der Duplikat-Seite. „Behalten“ führt in die Prüfung des Exemplars; bestätigt
wird dort, nicht auf der Duplikat-Seite.**

1. **Eine eigene Seite, kein Fenster.** Die Exemplare stehen nebeneinander
   (aus #1094, Vorschlag von Lasse) auf einer eigenen Seite, der
   Duplikat-Seite. Erreichbar ist sie über die Marke in der Liste der
   Dokumente und über den Hinweis am Exemplar (aus #1094, Vorschlag von
   Lasse).
2. **„Behalten“ öffnet die Prüfung.** Bei einer Rechnung heißt „Behalten“:
   die Rechnung öffnen. Geprüft und bestätigt wird in der Rechnungsmaske; nichts
   wird still übernommen. Bei Vertrag und eigener Abrechnung führt der Weg zu
   deren Prüfbildschirm (Ergänzung, nicht von Nico).
3. **„Erstes Exemplar“, nicht „Original“.** So heißt am später hochgeladenen
   Exemplar derselben Datei der Verweis auf das erste. Die Eingrenzung auf
   diesen Fall ist eine Ergänzung, nicht von Nico. Am ersten Exemplar und
   beim Verdacht ist der Verweis hier nicht entschieden (Offene Punkte).
4. **Das zuerst hochgeladene Exemplar derselben Datei behält den
   Ein-Klick-Knopf in der Sammelprüfung (ADR 0306)**, solange kein anderes
   Exemplar bestätigt oder übernommen ist. Die Eingrenzung auf diesen Fall ist
   eine Ergänzung, nicht von Nico; der übrige Fall steht unter Offene Punkte.

Nico am 2026-10-14 mit den gewählten Antworten im Kontext; was aus #1094
stammt oder ergänzt ist, ist in Punkt 1 bis 4 gekennzeichnet.

## Begründung

Die Gründe in diesem Abschnitt und unter Verworfene Alternativen sind eine
Ergänzung, nicht von Nico; seine Antworten stehen im Kontext.

Zwei Dokumentansichten nebeneinander brauchen die Breite einer Seite; in einem
Fenster werden sie zu eng.

„Behalten“ als stille Bestätigung wäre eine Übernahme, die der Vermieter nicht
gesehen hat: auf der Duplikat-Seite stehen die Merkmale, an denen das Duplikat
erkannt wurde, nicht die Angaben, die übernommen würden. Bestätigt wird
deshalb dort, wo diese Angaben stehen. Vorbild ist die Ein-Klick-Bestätigung
in der Sammelprüfung: sie zeigt vorher, was gespeichert wird
(`components/sauber-gelesen.tsx`, ADR 0306). Das braucht auch keine neue
Aktion am Server.

„Original“ unterstellt, das andere Exemplar sei eine Fälschung oder minderwertig.
Bei derselben Datei sind beide Byte für Byte gleich; der einzige Unterschied ist
die Reihenfolge des Hochladens, und genau das sagt „Erstes Exemplar“.

Beim ersten Exemplar derselben Datei ist sicher, dass es dieselbe Rechnung
ist, und genau eine soll zählen (ADR 0365, Begründung). Deshalb darf es dort
ohne Klick zählen (ADR 0365, Punkt 4), und ein Klick des Vermieters darf nicht
schwerer sein. Zählt schon ein anderes Exemplar, trägt dieser Grund nicht
mehr: dann zählte mit dem Klick ein zweites.

## Verworfene Alternativen

- **Ein Fenster statt einer Seite.** Zwei Dokumentansichten nebeneinander
  werden dort zu eng.
- **„Original“ am Verweis.** Das Wort unterstellt, das andere Exemplar sei eine
  Fälschung.
- **Ein-Klick auf der Duplikat-Seite.** Ein Knopf, der hier bestätigt, nähme
  die Angaben, ohne dass der Vermieter sie gesehen hat; das ist die stille
  Übernahme, die Punkt 2 ausschließt.

## Folgen

- 2026-10-14: Gebaut wird in zwei Zweigen, `duplikat-anzeige` und
  `duplikat-pruefbildschirm`; #1100 ist seit dem 2026-10-14 zusammengeführt. Die Pfade unter
  `betrifft` sind geplant; die Duplikat-Seite selbst gibt es noch nicht.
- 2026-10-14: Punkt 4 braucht Code. `einKlickMoeglich` in
  `components/sauber-gelesen.tsx` nimmt den Ein-Klick-Knopf heute bei jedem
  `dieselbe_datei` weg, also auch am ersten Exemplar.
- 2026-10-14: Wörter der Marke in der Liste der Dokumente, von Nico
  abgenommen: „Duplikat“ bei derselben Datei im selben Objekt, „Ist das ein
  Duplikat?“ bei derselben Datei aus einem anderen Objekt (Grund
  `uebernommen`), weil eine je Objekt hochgeladene Rechnung nach ADR 0130 kein
  Duplikat sein muss. Der Hinweis zu derselben Datei trägt den Titel
  „Duplikat“.
- 2026-10-15: Gebaut. Marken, Hinweise und Punkt 4 kamen mit #1111, die
  Duplikat-Seite (`app/(anwendung)/dokumente/[id]/duplikat/page.tsx`) mit
  #1115. Alle Pfade unter `betrifft` gibt es jetzt. Punkt 4 hat eine Lücke:
  Ist ein anderes Exemplar schon bestätigt, steht der Ein-Klick-Knopf am
  ersten trotzdem, weil der Server `frei` nicht mitschickt (#1109, Punkt 1).
- 2026-10-15: Von Nico abgenommen und mit #1115 gebaut: „Behalten“ steht nur
  an Exemplaren mit einer Prüfung (Rechnung, offener Vertrag, offene eigene
  Abrechnung, offene Art). Alle anderen lassen sich auf der Seite nur
  entfernen. Bei derselben Datei aus einem anderen Objekt gibt es dort kein
  Entfernen. Dass die Marke an Dokumenten ohne Prüfung stehen bleibt, ist
  #1109, Punkt 7.

## Offene Punkte

Fragen an Lasse, alle am Server oder in seinen Entscheidungen:

- 2026-10-14: ADR 0365, Punkt 1, beschreibt das vermutete Duplikat als
  „gleiche Nummer und gleicher Betrag“. Nach ADR 0130 und
  `lib/doppelerfassung.ts` genügt die gleiche Nummer allein. Berichtigen kann
  das nur Lasse; ADR 0365 liegt im Bereich `fachlogik`.
- 2026-10-14: Die Liste der anderen Exemplare bei derselben Datei. ADR 0365,
  Punkt 2, sieht sie vor; #1100 nennt nur ein anderes Exemplar. Eine Lücke von
  #1100 gegenüber ADR 0365, keine neue Frage. Beim Verdacht liefert #1100 die
  Liste (`fruehere`).
- 2026-10-14: Die Hochladezeit am Verdacht, als Absicherung. Die Reihenfolge
  kann die Duplikat-Seite auch ohne sie bestimmen: über `belegId` des Verdachts
  und `erstellt_am` desselben Dokuments in der Liste; die Liste der Dokumente
  sortiert schon nach `erstellt_am` (`app/(anwendung)/dokumente/page.tsx`).
  Am Verdacht stünde sie, ohne dass die Seite zwei Angaben zusammenführen
  muss. Offen ist, ob der Vergleich zweier Zeitpunkte in der Oberfläche schon
  als „Rechnen“ gilt („Die Oberfläche rechnet nie“, `AGENTS.md`).
- 2026-10-14: Ein Zustand „Beide behalten“ (ADR 0365, Offene Punkte). Ohne ihn
  behält der Vermieter beide, indem er beide bestätigt.
- 2026-10-14: Ob der Ein-Klick-Knopf am ersten Exemplar auch stehen soll, wenn
  ein anderes Exemplar schon bestätigt oder übernommen ist (Punkt 4 deckt
  diesen Fall nicht). Ohne Klick zählt das erste Exemplar dann nicht mehr
  (`frei` in `lib/doppelerfassung.ts`, #1100); die Oberfläche sieht nur
  `erstes_exemplar`, nicht `frei`, und kann Punkt 4 ohne diese Angabe nicht
  eingrenzen.

Fragen an die Oberfläche:

- 2026-10-14: Wie der Verweis am ersten Exemplar derselben Datei heißt. Dort
  zeigt er auf ein später hochgeladenes, und „Erstes Exemplar“ stimmt nicht.
  Vorschlag: „Späteres Exemplar“. Mit #1100 trägt das erste Exemplar den
  Hinweis, und „Erstes Exemplar öffnen“ führt dort zum späteren (Hinweis an
  Nico in #1100).
- 2026-10-14: Beantwortet von Nico: Der Verweis am ersten Exemplar heißt
  „Nächstes Exemplar prüfen“.
- 2026-10-14: Ob Punkt 3 auch beim Verdacht gilt. Dort heißt der Verweis heute
  „Den anderen ansehen“, wenn es genau einen anderen Beleg gibt, und bei
  mehreren „Ansehen“ in der Zeile jedes Belegs
  (`components/doppelverdacht-hinweis.tsx`); das ist nicht entschieden.
