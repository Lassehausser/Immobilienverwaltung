---
id: 0457
titel: Die Zentrale zeigt im Überblick drei Kacheln, darunter den Mieteingang des letzten fälligen Monats, rückt bei Enge die Kosten neben den Mieteingang und stellt „Rechnung hinzufügen“ allein nach oben
status: entschieden
datum: 2026-11-04
bereich: oberflaeche
betrifft:
  - components/start-uebersicht.tsx
  - components/objekt-punkte.ts
  - components/mieteingaenge-karte.tsx
  - components/hauptnavigation.tsx
  - components/ausgaben-karte.tsx
  - app/(anwendung)/start/page.tsx
  - app/(anwendung)/objekte/[id]/page.tsx
  - app/(anwendung)/dokumente/page.tsx
  - components/tour/schritte.ts
  - components/tour-film.tsx
  - lib/abrechnung/geld.ts
  - lib/rechnen.ts
grundlage: []
verwandt: [0082, 0145, 0273, 0334, 0373, 0399, 0406, 0458]
ersetzt: 0454
geprueft: entfaellt
---

## Kontext

ADR 0454 vom 2026-11-03 hat die Zentrale nach dem Testlauf vom 2026-11-02
neu festgelegt: drei Knöpfe, darunter Überblick (drei Fünftel) und To-dos
(zwei Fünftel), im Überblick zwei Kacheln „Kaltmiete im Monat“ und
„Vermietete Einheiten“. Der Mieteingang war ausdrücklich weggefallen, mit dem
offenen Punkt, das mit der Bankanbindung (#1509) neu zu entscheiden.

Am 2026-11-03 und 2026-11-04 hat der Projektinhaber die Zentrale weiter
angesehen, zuerst den Entwurf vom 2026-11-02, dann einen neuen Entwurf mit
erfundenen Daten (lokaler Zweig `entwurf-zahlungseingang`, Musterseite
`/muster-zahlungseingang`), und Schritt für Schritt geändert. Wörtlich:

- „Monatliche Gesamtkaltmiete, und Monatliche Kaltmiete wording bitte
  anpassen“.
- „Was fehlt bei der Zentrale ist Zahlungseingänge, das wird monatlich
  überprüft und der Vermieter möchte wissen, wenn das nicht passiert ist.“
  Dazu ein Wortlaut für beide Fälle: Bankkonto verbunden, oder der
  Vermieter prüft von Hand. „Bitte bau die Zahlungseingangsüberprüfung als
  dritte Karte im Überblick.“
- Zur ersten Fassung der Kachel: „laut Bankkonto raus“, „3 Mieten fehlen und
  fehlt von xy raus, das ist ersichtlich aus dem x von x“, kein Knopf zum
  Bestätigen, „einfach nur, wenn man auf die Kachel klickt“.
- „Wenn der Bildschirm zu eng wird und der Mieteingang runterrutscht, dann
  haben wir das Problem, dass wenn die Kosten dastehen, das drei Zeilen lang
  wird. Bitte dann den Rechnungsblock rechts in die zweite Zeile und so breit
  wie möglich machen, dass Mieteingang noch voll lesbar ist.“
- „Rechnung hinzufügen sollte den langen Button bekommen und oben stehen“,
  wenn die drei Knöpfe nicht in eine Zeile passen. Bis dahin rutschte nach
  #1448 der letzte, „Objekt anlegen“, allein in die zweite Zeile.
- Bei schmalem Fenster lief „Betriebskostenabrechnung“ aus der To-do-Karte,
  und in der Ortsliste stand nur der Rest des letzten Namens („7“) blass am
  Anfang der zweiten Zeile, sodass „und 2 weitere“ einrückte.

Was der Mieteingang anzeigt und wo er bestätigt wird, regelt ADR 0458.

## Entscheidung

**Nach der Einrichtung zeigt die Zentrale unter dem Gruß die Reihe mit den
drei Knöpfen und darunter zwei Blöcke: links den Überblick (drei Fünftel),
rechts die To-dos (zwei Fünftel). Auf dem Handy steht der Überblick zuerst.**

1. **Knöpfe.** „Rechnung hinzufügen“, „Abrechnung erstellen“, „Objekt
   anlegen“ als eine Reihe auf einer gemeinsamen Fläche. Passen alle drei
   mit ihrem Text in eine Zeile, stehen sie nebeneinander. Sonst steht
   „Rechnung hinzufügen“ allein oben über die ganze Breite und die beiden
   anderen darunter. Maßgeblich ist die Breite der Reihe, nicht des
   Fensters. Der Text eines Knopfs bricht nie um.
2. **Überblick.** Er bleibt gleich groß, weil die Objekte sich selten
   ändern:
   - drei Kacheln: „Monatliche Gesamtkaltmiete“, „Vermietete Einheiten“
     und „Mieteingang ‹Monat›“. Die Zahlen der Kacheln stehen auf einer
     Linie, auch wenn ein Name umbricht;
   - **der Mieteingang** gilt dem letzten Monat, dessen Miete schon fällig
     war. Er zeigt „x von n“: von den Mietverhältnissen, die für den Monat
     Miete schulden, wie viele bezahlt sind, laut Bankkonto oder von Hand
     bestätigt. Solange für den Monat nichts bekannt ist, steht „Nicht
     bestätigt“. Ist von Hand bestätigt, steht darunter „bestätigt am
     ‹Datum›“. Wer fehlt, steht nicht in der Kachel; „x von n“ sagt es.
     Die ganze Kachel öffnet das Fenster „Mieteingänge“ (ADR 0458), ohne
     eigenen Knopf darin. Ohne Angabe des Servers steht keine Kachel da;
     die Zeile „Mietzahlungen – ohne Bankkonto nicht prüfbar“ bleibt weg
     (#1509);
   - die Kosten im laufenden Abrechnungszeitraum jedes Objekts, als Summe
     und als Balken je Objekt, in einem eigenen Kasten, wie in ADR 0454.
     Er steht erst da, wenn die ersten Kosten erfasst sind;
   - **bei Enge:** ist der Überblick zu schmal für drei Kacheln
     nebeneinander, stehen die ersten beiden oben, und der Mieteingang
     rutscht in die zweite Zeile. Die Kosten stehen dann rechts neben ihm,
     so breit wie möglich, solange der Mieteingang voll lesbar bleibt. Ohne
     Kosten füllt der Mieteingang die zweite Zeile. Maßgeblich ist die
     Breite des Überblicks, nicht des Fensters;
   - die Objekte mit Einheiten, Leerstand und Kaltmiete, die Zahl am Objekt
     heißt „Monatliche Kaltmiete“. Der Punkt vor dem Objekt ist die Legende
     des Balkens und steht nur mit ihm.
3. **To-dos.** Wie in ADR 0454: Überschrift „To-dos“, jedes To-do mit zwei
   Zeilen, Titel ohne „steht an“, darunter die verbleibenden Tage als Marke
   und die Objekte, höchstens zwei Zeilen und danach „und x weitere“;
   rechts ein Pfeil; darunter „Demnächst“; ohne To-do „Nichts zu tun“.
   Dazu: lange Wörter im Titel trennen sich, statt aus der Karte zu laufen,
   und der letzte, ausgeblasste Name der Ortsliste bricht nicht in sich um.
4. **Weggefallen** sind wie in ADR 0454 „Auf einen Blick“ mit Cashflow,
   „Nächste Abrechnung“ und der Zeile „Mietzahlungen“, dazu „Ausgaben“ und
   „Zuletzt erfasst“. Der Mieteingang kommt als Kachel zurück.
5. **Warndreieck und offene Punkte.** Unverändert wie in ADR 0454, Punkt 5:
   am Objekt steht nur, was die nächste Abrechnung des Objekts anhält, nach
   derselben Funktion wie auf der Objektseite (`objektWarnungen`).
6. **Farbe heißt Zustand.** Wie in ADR 0454, Punkt 6. Ocker stehen
   „Vermietete Einheiten“ bei Leerstand und der Mieteingang, wenn eine Miete
   fehlt oder für den Monat nichts bestätigt ist. Grün steht auf der
   Zentrale nur am Haken von „Nichts zu tun“.
7. **Wort.** Wie in ADR 0454, Punkt 7: „Rechnung hinzufügen“.
8. **Seitenleiste.** Wie in ADR 0454, Punkt 8: unter der Wortmarke steht
   kein Name. Ihre Breite regelt ADR 0459.

## Begründung

**Der Mieteingang ist die Frage, die jeden Monat wiederkommt.** ADR 0454 hat
die Zentrale auf das beschränkt, was der Vermieter bei einem seltenen Besuch
in Sekunden wissen will. Ob die Miete da ist, gehört dazu, und es ändert sich
jeden Monat. Weggefallen war er am 2026-11-02 als Zeile, die nur sagte, dass
ohne Bankkonto nichts zu prüfen ist (#1509). Die Kachel sagt dagegen, wie es
steht, mit und ohne Bankkonto, und führt dorthin, wo man es ändert.

**Zustand im Überblick, Handlung im Fenster.** Die Kachel trägt keine Namen
und keinen Knopf, weil „9 von 10“ in Ocker schon sagt, dass etwas fehlt, und
ein Klick auf die Kachel ohnehin zum Fenster führt. Eine Kachel mit Namen
wäre bei vielen Mietern eine Liste im Überblick.

**„Monatliche Gesamtkaltmiete“ und „Monatliche Kaltmiete“** trennen die Summe
über alle Objekte von der Zahl am Objekt; „Kaltmiete im Monat“ stand für
beides.

**Kosten neben den Mieteingang statt darunter.** Rutscht der Mieteingang bei
schmalem Überblick allein in eine Zeile und die Kosten in die nächste,
werden aus zwei Zeilen drei, und die Objekte rücken nach unten.

**„Rechnung hinzufügen“ oben** ist der primäre Knopf der Reihe und der Weg,
der das ganze Jahr über gebraucht wird. Nach #1448 bekam bei Enge der letzte
Knopf die ganze Breite; das war „Objekt anlegen“, der seltenste.

## Verworfene Alternativen

- **Die Zeile „Mietzahlungen – ohne Bankkonto nicht prüfbar“** (bis zum
  2026-11-02). Siehe #1509.
- **„laut Bankkonto“, „Fehlt: ‹Name›, ‹Objekt›“ und „3 Mieten fehlen“ in der
  Kachel** (erste Fassung des Entwurfs). „x von n“ sagt es (Projektinhaber).
- **Ein Knopf „Bestätigen“ in der Kachel.** Verworfen zugunsten der ganzen
  Kachel als Klickfläche.
- **Die Kachel führt in die Finanzen.** Siehe ADR 0458.
- **Drei Kacheln nebeneinander schon ab Desktop-Breite des Fensters.** Am
  Rand der Desktop-Breite wären sie je gut 110 Pixel schmal gewesen; der
  Betrag brach um.
- **Bei Enge der Mieteingang allein in der zweiten Zeile, die Kosten in der
  dritten.** Siehe Begründung.

## Folgen

- Die Kachel braucht einen Wert vom Server, den es noch nicht gibt (ADR
  0458). Bis dahin steht sie nicht da; `StartUebersicht` nimmt sie als
  Eigenschaft `mieteingang` und zeigt ohne sie zwei Kacheln wie bisher.
- Der Rundgang und sein Film tragen den neuen Wortlaut.
- Für die Abstimmung gab es eine Musterseite mit erfundenen Daten
  (`/muster-zahlungseingang`); sie liegt nur auf dem Entwurfszweig
  `entwurf-zahlungseingang` und geht nicht auf `main`.

## Offene Punkte

- Ab welchem Tag ein Monat als fällig gilt und die Kachel zum neuen Monat
  wechselt, legt der Server fest. Die Rechtsgrundlage dafür ist nicht
  geprüft.
- Ob eine fehlende Miete zusätzlich als To-do erscheint. Nicht entschieden;
  dagegen spricht, dass dieselbe Sache dann zweimal auf der Seite stünde
  (ADR 0454, Begründung).
- Aus ADR 0454 übernommen: die Summe der Kosten über alle laufenden
  Zeiträume sollte der Server liefern; „Erfassen“ steht für Rechnungen noch
  an weiteren Stellen; ob auf dem Handy die To-dos zuerst kommen, ist nicht
  entschieden.
