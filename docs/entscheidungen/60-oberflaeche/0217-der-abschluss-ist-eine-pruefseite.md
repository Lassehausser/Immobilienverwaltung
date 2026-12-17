---
id: 0217
titel: Der Abschluss ist eine Prüfseite, die Ankunft kommt danach
status: entschieden
datum: 2026-09-29
bereich: oberflaeche
betrifft:
  - app/einrichtung/abschluss/page.tsx
  - app/einrichtung/abschluss/ansehen.ts
  - app/einrichtung/angekommen/page.tsx
  - components/aenderungskarte.tsx
  - app/einrichtung/abschluss/vollstaendigkeit.ts
  - components/onboarding/drehendes-haus.tsx
  - components/lueckenkarten.tsx
verwandt: [0021, 0145, 0169, 0173, 0188, 0203, 0207]
ersetzt:
geprueft: nein
---

## Kontext

Der Abschluss der Einrichtung trägt seit fünf Tagen zwei Aufgaben, die sich
widersprechen.

**ADR 0169 (2026-09-22) hat ihn zur Belohnung gemacht.** Steht alles, dreht
sich ein Haus, darunter „Alles eingerichtet." und die nächste Frist. Die
erfassten Angaben liegen zugeklappt hinter „Details ansehen", und der Knopf
heißt „Zum Start".

**ADR 0203 (2026-09-24) hat ihm die letzte Prüfung aufgeladen.** Sind alle
Pflichtfelder eines Vertrags klar gelesen, soll der Prüfbildschirm entfallen
und der Vermieter die gelesenen Werte zum ersten Mal am Abschluss sehen. Die
ADR hält selbst als offenen Punkt fest, dass nicht gemessen ist, ob beides auf
einen Bildschirm passt.

Der Bildschirm sagt damit „fertig", bevor geprüft ist, und legt das, was zu
prüfen wäre, hinter einen Knopf, den niemand drücken muss.

Der Projektinhaber am 2026-09-29: Der Abschluss soll in jedem Fall eine
Prüfseite sein, gleich auf welchem Weg die Angaben entstanden sind.

- **Hochgeladen und klar gelesen:** Die Werte hat noch niemand angesehen.
- **Hochgeladen und unsicher gelesen:** Sie sind am Prüfbildschirm einmal
  bestätigt worden.
- **Von Hand eingegeben:** Sie sind eingetippt, aber in aller Regel nicht noch
  einmal gelesen.

Ein Fehler in diesen Angaben wirkt in jede spätere Abrechnung. Die Belohnung
gehört an eine andere Stelle, nämlich hinter die Bestätigung.

**Was die Abrechnung wirklich liest**, am Code nachgesehen am 2026-09-29
(`lib/server/abrechnung.ts`, `lib/abrechnung/abrechnung.ts`,
`lib/abrechnung/umlage.ts`, dazu der Kopf des Abrechnungsblatts):

- **Am Haus:** Beginn des Abrechnungsjahres und Abrechnungsprinzip (für den
  Zeitraum und dafür, welche Rechnungen hineinfallen). Die Anschrift steht im
  Kopf der Abrechnung.
- **An der Einheit:** Wohnfläche und Miteigentumsanteil, als Gewicht der
  gleichnamigen Umlageschlüssel.
- **Am Mietverhältnis:** Mietbeginn und Mietende (Zeitanteil), die
  Vorauszahlung (sie wird abgezogen und hält die Rechnung an, wenn sie fehlt)
  und die Personenzahl (Schlüssel „Personen"). Der Name des Hauptmieters ist
  der Empfänger.

**Nicht gelesen werden** Heizungsart, Baujahr, Etage, Zimmer, Feuerstätte,
Kaltmiete, der Verbrauchsanteil der Heizung und die Warmwasserangabe. Die
Nutzungsart entscheidet nur, ob ein Vorwegabzug angeboten wird.

## Entscheidung

**Der letzte Schritt der Einrichtung ist eine Prüfseite. Nach ihrer
Bestätigung folgt ein eigener kurzer Ankunftsbildschirm, und erst danach
beginnt die Anwendung.**

1. **Die Prüfseite erscheint immer**, gleich ob hochgeladen oder von Hand
   eingegeben.
2. **Offen sichtbar stehen nur die Angaben, mit denen gerechnet wird:**
   Anschrift, Beginn des Abrechnungsjahres und Abrechnungsprinzip je Haus.
   Wohnfläche und, wo vorhanden, Miteigentumsanteil je Einheit. Hauptmieter,
   Mietbeginn, Mietende, Vorauszahlung und Personenzahl je Mietverhältnis.
3. **Alles Übrige lässt sich aufklappen**, muss aber nicht angesehen werden.
4. **Jede Angabe lässt sich an Ort und Stelle ändern**, nach dem Muster der
   Karten aus ADR 0207, ohne Rücksprung in einen früheren Schritt.
5. **Zwei Stufen, wie bisher und dazu neu:**
   - Fehlt eine Angabe, ohne die keine Abrechnung entsteht
     (`vollstaendigkeit.ts`), kann nicht bestätigt werden.
   - Was unsicher gelesen oder auffällig ist, wird oben mit der Zahl genannt
     und an der Angabe hervorgehoben, hält aber nicht auf.
6. **Es gibt kein Häkchen.** Die Bestätigung ist ein Knopf, der sagt, was er
   tut: „Angaben bestätigen".
7. **Erst danach kommt die Ankunft:** das Haus aus
   `components/onboarding/drehendes-haus.tsx`, ein kurzer Satz, die
   Fortschrittsleiste mit allen fünf Schritten abgehakt, und ein Knopf „Zum
   Start".

Unverändert aus ADR 0169 gelten die Vollständigkeitsprüfung und die
Fristrechnung.

## Begründung

**Die Reihenfolge folgt dem, was der Vermieter tut.** Erst prüft er, dann ist
er fertig. Eine Belohnung vor der Prüfung sagt „fertig" zu früh und lädt dazu
ein, die Prüfung zu überspringen. Mit dem Haus hinter dem Knopf ist die
Ankunft das Ende, an das man sich erinnert, und sie ist wahr.

**Wenige Angaben werden gelesen, viele werden überflogen.** Eine Seite mit
jedem erfassten Feld ist eine Wand aus Zahlen. Gezeigt wird deshalb, was in
die Rechnung eingeht, am Code festgestellt und nicht geschätzt. Das übrige
ist nicht verschwunden, es drängt sich nur nicht vor.

**Das Auge braucht einen Anlass.** Eine Seite, die jedes Mal gleich aussieht,
wird durchgeklickt. Die Hervorhebung des Unsicheren und Auffälligen gibt dem
Vermieter eine kleine, benannte Aufgabe statt einer allgemeinen.

**Kein Häkchen, weil es nichts prüft.** Das war schon die Begründung in
ADR 0169, und daran ändert sich nichts. Die Prüfung liegt darin, was gezeigt
wird, nicht in einer Erklärung.

**Ändern an Ort und Stelle, weil ein Rücksprung den Faden kostet.** ADR 0169
hat das an den Sprungverweisen erlebt, die in zugeklappten Abschnitten
landeten. ADR 0207 hat daraus die Karten gemacht.

## Verworfene Alternativen

**Belohnung und Prüfung auf einem Bildschirm**, wie seit ADR 0203. Das ist
der heutige Zustand, und er ist der Anlass dieser Entscheidung.

**Die Prüfung nur zeigen, wenn Werte ungesehen übernommen wurden.** Das wäre
richtig für den Weg über das Hochladen und falsch für die Eingabe von Hand.
Eingetipptes ist nicht geprüft.

**Alle erfassten Angaben offen zeigen.** Das ist vollständig, wird aber nicht
gelesen, und bei zwanzig Einheiten ist es nicht mehr zu überblicken.

**Das Häkchen „Die Daten stimmen." zurückholen.** Es stand bis zum
2026-09-22 da und ist aus gutem Grund entfallen (ADR 0169).

**Die Ankunft auf der Startseite zeigen statt auf einem eigenen Bildschirm.**
Die Startseite hat ihre eigene Aufgabe. Ein einmaliger Zustand dort müsste
sich merken, ob er schon gezeigt wurde, und stünde neben Inhalten, die mit der
Ankunft nichts zu tun haben.

## Folgen

- Der Abschluss verliert das Haus und den Erfolgszustand. Beides geht auf den
  neuen Ankunftsbildschirm.
- „Details ansehen" wird durch die offene Prüfliste ersetzt. Was dort bleibt,
  ist das Aufklappbare.
- Der Knopf des Abschlusses heißt „Angaben bestätigen" und nicht mehr „Zum
  Start". Er ruft weiter `einrichtungAbschliessen` auf. „Zum Start" steht erst
  auf dem Ankunftsbildschirm.
- Die Kaltmiete steht nicht mehr offen, sondern im aufklappbaren Teil. Das
  weicht von Punkt 1 in ADR 0203 ab, die sie zu den offen gezeigten Angaben
  zählte. Sie geht in keine Betriebskostenabrechnung ein.

- 2026-09-29: Gebaut. „Ändern" öffnet je Block eine Karte auf derselben Seite
  (`components/aenderungskarte.tsx`) und speichert über dieselben Umwandlungen
  wie Objekt- und Mieterseite. Mehrere Stufen einer Vorauszahlung oder
  Personenzahl werden weiter im Mieterschritt geändert.
- 2026-09-29: Wer einen Block über die Karte speichert, hat ihn angesehen;
  seine Markierungen fallen für diese Sitzung weg, auch bei gleichem Wert.
- 2026-09-29: „Ändern" öffnet nicht mehr eine Karte, sondern einen Durchgang
  ab dem angeklickten Block durch alle folgenden, eine Karte nach der anderen
  wie bei den Lückenkarten (ADR 0207). „Weiter" speichert nur, wenn sich
  etwas geändert hat. Wunsch des Projektinhabers: nicht jeden Block einzeln
  öffnen und speichern müssen.
- 2026-10-01: Die Ankunft ist jetzt ein Willkommensbildschirm im Vollbild
  statt „Alles eingerichtet." mit Haus und Frist: ADR 0239. Ihr Platz nach
  der Prüfung bleibt, wie hier entschieden.

## Offene Punkte

- 2026-09-29: **Erledigt: Aufbau über zehn Einheiten.** Je Haus geprüft, das
  Auffällige oben, und nur die Angaben, die die bestätigte Umlagepraxis
  braucht. → ADR 0222
- 2026-09-29: **Grenze festgelegt: mehr als 10 Einheiten.** Bis zu 10
  Einheiten reicht eine Prüfseite. Darüber muss der Abschluss anders
  aufgebaut sein; wie, ist nicht entschieden. Entscheidung des
  Projektinhabers. Der Punkt ganz unten beschreibt den Stand davor. Bis zur
  Entscheidung zeigt die Seite auch einen größeren Bestand in einem Stück.
- 2026-09-29: **Erledigt: Wortlaut der Ankunft.** „Alles eingerichtet." und
  „Wir haben jetzt alles, was wir für Ihre erste Abrechnung brauchen."
  Entscheidung des Projektinhabers. Die Frist steht mit auf der Ankunft.
- 2026-09-29: **Erledigt: auffällige Werte.** Keine Vorauszahlung (0,00 EUR),
  ein Mietbeginn nach heute und eine Einheit ohne Wohnfläche
  (`app/einrichtung/abschluss/ansehen.ts`). Abweichend vom Kandidaten unten
  zählt jede Einheit ohne Wohnfläche, nicht nur eine neben einer mit.
- 2026-09-29: **Erledigt: unsicher gelesen.** Die Oberfläche holt den
  Feldabgleich über `abgleicheLaden` (components/upload.tsx) und wendet
  dieselbe Regel an wie beim Überspringen des Mieterschritts
  (components/leseguete.ts, ADR 0202). Ohne Abgleichzeile wird nicht markiert.
- 2026-09-29: **Unsicher gelesen** lässt sich je Feld nur über den
  Feldabgleich (ADR 0173) feststellen. Das Mietverhältnis trägt seit Issue
  #387 die Kennung seines Blattes (`beleg_id`). Ob die Oberfläche den
  Feldabgleich schon abrufen kann, ist nicht geprüft.
- 2026-09-29: **Welche Werte als auffällig gelten**, ist nicht festgelegt.
  Kandidaten sind eine Vorauszahlung von 0,00 EUR, ein Mietbeginn nach heute
  und eine Einheit mit Wohnfläche neben einer ohne.
- 2026-09-29: **Der Wortlaut der Ankunft** ist nicht entschieden. Der
  Projektinhaber hat „Herzlichen Glückwunsch, Sie haben es geschafft" ins
  Gespräch gebracht. Nach `docs/oberflaeche/ARBEITSWEISE.md` (ruhig, sachlich,
  keine Werbesprache) läge näher: „Alles eingerichtet. Wir haben jetzt alles,
  was wir für Ihre erste Abrechnung brauchen."
- 2026-09-29: **Ob die nächste Frist** auf der Ankunft steht oder erst auf der
  Startseite, ist offen.
- 2026-09-29: **Ab wie vielen Einheiten** eine Seite nicht mehr reicht und je
  Haus einzeln geprüft werden sollte, ist nicht gemessen.
- 2026-10-07: **Die Wohnfläche zählt nicht mehr als auffällig.** Der Eintrag
  „Erledigt: auffällige Werte“ gilt für sie nicht mehr: eine Einheit ohne
  Wohnfläche wird am Abschluss nicht angesprochen, auch nicht bei gesetztem
  Flächenschlüssel; gefragt wird sie am Hindernis der Abrechnung. Dasselbe
  gilt für Personenzahl, Miteigentumsanteile und Verbrauch. Keine
  Vorauszahlung und ein Mietbeginn nach heute bleiben auffällig. Entscheidung
  von Lasse in Issue #786. → ADR 0318, Punkt 5
