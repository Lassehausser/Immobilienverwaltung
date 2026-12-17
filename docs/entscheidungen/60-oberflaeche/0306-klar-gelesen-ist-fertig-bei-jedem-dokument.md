---
id: 0306
titel: Klar gelesen ist fertig, bei jedem Dokument; ist alles klar, wird nicht geprüft, sondern gemeldet
status: entschieden
datum: 2026-10-06
bereich: oberflaeche
betrifft:
  - components/rechnungsmaske.tsx
  - components/pruefbildschirm.tsx
  - components/abrechnungspruefung.tsx
  - components/anpassungspruefung.tsx
  - components/feldabgleich.tsx
  - components/klarzeile.tsx
  - app/(anwendung)/belege/pruefen/page.tsx
  - app/(anwendung)/dokumente/[id]/page.tsx
grundlage: []
verwandt: [0173, 0203, 0206, 0251, 0267, 0274, 0292, 0293]
ersetzt:
geprueft: nein
---

## Kontext

Der Prüfbildschirm des Mietvertrags folgt seit ADR 0251, 0267 und 0274 drei
Regeln:

- Eine klar gelesene Angabe steht als fertige Zeile da, mit grünem Haken und
  Stift.
- Eine unsicher gelesene steht als Feld mit der Marke „prüfen“.
- Ist alles klar gelesen, kommt eine Erfolgsmeldung statt einer Frage. Der
  Vertrag ist ohne Prüfbildschirm übernommen (ADR 0203, 0206).

Die Rechnung folgte keiner dieser Regeln. Auf `/belege/[id]` und im
Sammel-Prüfbildschirm (ADR 0292) stand jede Angabe als Eingabefeld, die
Erklärungen als Sätze darunter, und am Ende das Häkchen „Geprüft, die Angaben
stimmen mit der Rechnung überein“. Auch eine Rechnung, die vollständig klar
gelesen war, musste der Vermieter Feld für Feld ansehen und abhaken. Die Seite
eines Dokuments (`/dokumente/[id]`) zeigte das Gelesene als lange Liste unter
einem eigenen Kasten.

Am 2026-10-06 sagte der Projektinhaber:

- „Wenn in der Anwendung eine Rechnung klar gelesen gilt, dann soll man sie
  auch nicht nochmal prüfen müssen.“
- „Eine Rechnung oder ein Dokument sieht nicht clean aus. Das soll auch so
  aufgebaut sein wie der Prüfbildschirm, mit Haken und Stift überall,
  platzsparend nebeneinander.“
- „Kann das bitte bei allen Dokumenten ab jetzt so sein, egal was für ein
  Dokument. Das soll die harte Regel werden.“

Auf die Frage, ob „nicht prüfen“ einen Klick oder gar keinen meint: „So wie es
jetzt ist im Prüfbildschirm für Mietverträge. Alles, was klar gelesen ist,
grün mit Haken. Wenn alles klar gelesen ist, eine Erfolgsnachricht, die Karte
ist zugeklappt, weiter zum nächsten. Wenn nur ein paar Sachen klar gelesen
sind, dann ‚prüfen‘ bei denen, die nicht klar gelesen sind.“

Eingewandt wurde vorher: Die geprüfte Rechnung war bisher die Stelle, an der
der Vermieter für die Zahlen einsteht. Fällt der Schritt weg, kann eine falsch
gedeutete Kostenart still in die Abrechnung gehen. Darauf antwortet Punkt 4.

## Entscheidung

**Für jeden Bildschirm, der ein gelesenes Dokument zeigt, gelten dieselben
Regeln wie für den Prüfbildschirm des Mietvertrags.** Das sind Mietvertrag,
eigene Abrechnung, Rechnung, Mietanpassung, Abrechnung eines Messdienstes und
die Seite eines einzelnen Dokuments. Für eine Dokumentart, die später
dazukommt, gilt das ebenso.

1. **Klar gelesen ist fertig.** Eine Angabe, die klar gelesen und eindeutig
   gedeutet ist, steht als Zeile mit grünem Haken und Stift (`Klarzeile`).
   Niemand muss sie bestätigen. Der Stift öffnet das Feld.
2. **Nur Unklares wird geprüft.** Eine unsicher gelesene, mehrdeutige oder
   fehlende Angabe steht als Feld mit der Marke „prüfen“. Übernommen wird mit
   einem Knopf. Die Rückfrage aus ADR 0274 kommt nur, wenn noch eine Angabe
   offen ist. Ein Häkchen „Geprüft“ gibt es auf keinem Dokument mehr.
3. **Ist alles klar, wird gemeldet und nicht gefragt.** Oben steht grün „Alles
   Wichtige ist klar gelesen“. In einer Reihe von Karten (Einrichtung,
   Sammel-Prüfbildschirm) ist die Karte zugeklappt, und die nächste offene geht
   auf.
4. **Ein ohne Prüfung übernommenes Dokument bleibt ungeprüft, bis ein Mensch
   es bestätigt** (ADR 0206). Bestätigt wird, wo die Werte wirken:
   - der Mietvertrag am Abschluss der Einrichtung oder im Abrechnungslauf
     (ADR 0203, 0274);
   - die Rechnung mit der Freigabe der Abrechnung, in deren Kosten sie steht.
     Der Schritt „Kosten“ zeigt sie mit „klar gelesen“ und Stift. Ein eigenes
     „Rechnung bestätigen“ gibt es nicht. Die Freigabe ist ohnehin eine
     ausdrückliche Nutzerhandlung (Regel 8) und trägt jetzt zusätzlich, was
     sie bestätigt.
5. **Angaben stehen paarweise nebeneinander**, wo zwei in eine Zeile passen.
   Erklärungen stehen hinter dem Info-Knopf, nicht als Satz unter der Angabe.
   Über den Angaben steht höchstens ein Kasten.

**Was bei einer Rechnung klar heißt.** Alles Folgende zusammen, ohne
Mehrheitsrechnung (wie ADR 0202):

- Objekt ist zugeordnet.
- Lieferant, Rechnungsdatum und Gesamtbetrag sind klar gelesen
  (Fundstelle mit Sicherheit ab `SCHWELLE_KLAR`).
- Jede Position hat eine eindeutig gedeutete Kostenart, ohne Rückfrage zur
  Umlagefähigkeit.
- Jede Position hat einen klar gelesenen Betrag. Bei einer einzigen Position
  ist das der Gesamtbetrag.
- Jede Position hat einen klar gelesenen Leistungszeitraum.

Der Verteilerschlüssel gehört nicht dazu. Er ist an der Rechnung freiwillig
und wird in der Abrechnung gesammelt durchgesehen (ADR 0254).

**Was der Server dafür liefert.** Dies ist Arbeit am Kern; sie steht hier,
damit die Oberfläche sie heute schon richtig erwartet:

- Eine Fundstelle mit Sicherheit für den Leistungszeitraum je Position, unter
  dem Schlüssel `position.<n>.zeitraum`. Ohne sie bleibt der Zeitraum
  „prüfen“, und keine Rechnung ist durchweg klar.
- Die Übernahme einer durchweg klar gelesenen Rechnung ohne Karte, als
  ungeprüft vermerkt (ADR 0206, `angesehen: false`). Der Server stellt selbst
  fest, ob sie durchweg klar ist, und lehnt sonst ab.
- Eine ungeprüft übernommene Rechnung hält die Abrechnung nicht mehr mit
  `beleg_ungeprueft` auf. Die Freigabe der Abrechnung vermerkt sie als
  geprüft.

Bis der Server das kann, gilt auf der Rechnung Punkt 1 bis 3 mit einem Klick:
Ist alles klar, steht die Erfolgsmeldung, und „Übernehmen“ speichert ohne
Rückfrage.

## Begründung

Ein Bildschirm, der jede Angabe als Feld zeigt, sagt: Hier ist alles zu tun.
Bei einem klar gelesenen Dokument ist das falsch, und der Vermieter lernt,
über Felder hinwegzuklicken. Dann übersieht er auch die eine Angabe, die
wirklich zu prüfen war.

Dieselben Zeichen auf jedem Dokument: Ein grüner Haken heißt überall fertig,
„prüfen“ heißt überall „hier hinsehen“. Mit verschiedenen Regeln je
Dokumentart wird jede Abweichung als Fehler gelesen. Das hat ADR 0267 beim
Prüfbildschirm der Abrechnung gezeigt.

Die Verantwortung für die Zahlen geht nicht verloren, sie zieht um. Was in die
Abrechnung eingeht, sieht der Vermieter im Schritt „Kosten“, und er gibt die
Abrechnung ausdrücklich frei, bevor sie das System verlässt. Eine zweite
Bestätigung je Rechnung davor prüft dieselben Zahlen ein zweites Mal, an einer
Stelle, an der ihre Wirkung noch nicht zu sehen ist.

## Verworfene Alternativen

**Das Häkchen „Geprüft“ an jeder Rechnung behalten.** Das ist der Zustand, den
der Projektinhaber herausnehmen wollte.

**Ganz ohne Bestätigung übernehmen.** Eine klar gelesene Rechnung ginge dann
geprüft in die Abrechnung, ohne dass ein Mensch ihre Werte je gesehen hat.
Gegen ADR 0206 und gegen Regel 8.

**„Rechnung bestätigen“ im Abrechnungslauf, wie „Vertrag bestätigen“.** Je
Rechnung ein Klick mehr, an einer Liste, die bei einem Haus zwanzig Einträge
haben kann. Der Projektinhaber wollte gerade das nicht.

**Die Regel nur für Rechnungen.** Der Projektinhaber hat sie ausdrücklich für
jedes Dokument verlangt.

## Folgen

2026-10-06 Die Oberfläche baut Punkt 1 bis 3 und 5 für die Rechnung und die
Seite eines Dokuments; Mietvertrag und eigene Abrechnung folgen ihnen schon.
Klar wird an der Rechnung aus den Fundstellen gebildet, die der Server heute
schon liefert (`belegFundstellen`).

2026-10-06 Gebaut in #802 für die Rechnung (`components/rechnungsmaske.tsx`)
und die Seite eines Dokuments (`components/feldabgleich.tsx`,
`app/(anwendung)/dokumente/[id]/page.tsx`). Abgesichert durch
`components/__tests__/klar-gelesen-fertig.test.ts`. Seit #807 ist die Regel
harte Regel 9 in `AGENTS.md`.

2026-10-07 Der Server sagt je Rechnung, ob sie durchweg klar ist (#793):
`vorbelegung.unklar` in der Antwort auf `belegEntwurfLesen`, gebildet von
`unklaresDerRechnung` in `lib/lesezustand.ts` nach dem Abschnitt „Was bei
einer Rechnung klar heißt“ und gegen dieselben Fundstellen wie
`belegFundstellen`. Leer heißt durchweg klar, sonst die Angaben mit den
Schlüsseln der Maske; null bei einer Messdienstabrechnung. Lasse hat am
2026-10-07 festgelegt, dass „sauber gelesen“ aus #793 genau dies heißt.
Abgesichert durch `tests/lesezustand.test.ts` und
`tests/belegentwurf.test.ts`.

2026-10-07 Gebaut ist auch der erste Punkt unter „Was der Server dafür
liefert“ (#793): die Fundstelle `position.<n>.zeitraum`, mit der Sicherheit
der Zeile. Sie entsteht nur, wenn beide Daten des Zeitraums im Ausschnitt der
Zeile stehen (`Listenfeld.zeitraum` in `lib/beleg/verankerung.ts`). Steht der
Zeitraum einmal im Kopf für alle Zeilen, getrennt in zwei Stellen oder
verkürzt ohne Jahr, gibt es keine Fundstelle, und er bleibt „prüfen“; ob er
dann klar sein kann, ist nicht entschieden. Der Befund aus
`lib/beleg/pruefung.ts` heißt seither ebenfalls `position.<n>.zeitraum` statt
`position.<n>.leistungszeitraum`. Ein Zeitraum mit nur einem Ende ist nicht
klar. Abgesichert durch `lib/beleg/__tests__/bloecke.test.ts` und
`lib/beleg/__tests__/verankerung.test.ts`.

2026-11-09 Punkt 2 ist geändert durch ADR 0477 (#1606): Die Rückfrage aus
ADR 0274 kommt nicht mehr, auch nicht, wenn noch eine Angabe offen ist.
Übernommen wird mit dem Knopf allein.

## Offene Punkte

2026-10-06 **Eigene Abrechnung.** Ihr „Übernehmen“ bestätigt zugleich die
Umlagepraxis des Hauses (ADR 0293), und die verlangt eine ausdrückliche
Bestätigung (ADR 0097). Eine Übernahme ohne Klick bestätigte sie ohne
Menschen. Bis das entschieden ist, bleibt bei einer durchweg klaren eigenen
Abrechnung der eine Klick „Übernehmen“, mit Erfolgsmeldung und ohne
Rückfrage.

2026-10-07 **Entschieden:** Auch die durchweg klar gelesene alte Abrechnung
wird ohne Klick übernommen; ihre Schlüssel bestätigt die Durchsicht in der
Abrechnung (ADR 0313).

2026-10-06 **Mietanpassung und Abrechnung eines Messdienstes.** Was dort klar
heißt, ist noch nicht festgelegt. Bis dahin gelten Punkt 1, 2 und 5.

2026-10-06 **Harte Regel in `AGENTS.md`.** Der Projektinhaber will die Regel
dort als harte Regel. Die Datei gehört dem Kern; der Eintrag kommt als eigene
Einreichung mit Freigabe.

2026-10-06 **Erledigt:** Die Regel steht als harte Regel 9 in `AGENTS.md`,
von Lasse freigegeben und zusammengeführt (#807).
