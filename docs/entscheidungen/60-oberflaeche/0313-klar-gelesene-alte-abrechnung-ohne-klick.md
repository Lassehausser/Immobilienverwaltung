---
id: 0313
titel: Eine durchweg klar gelesene alte Abrechnung wird ohne Klick übernommen; ihre Schlüssel bestätigt die Durchsicht in der Abrechnung
status: entschieden
datum: 2026-10-07
bereich: oberflaeche
betrifft:
  - components/abrechnungspruefung.tsx
  - app/einrichtung/upload/abrechnung/pruefen/page.tsx
  - components/hinderniswege.tsx
  - lib/server/eigene-abrechnung.ts
  - lib/server/profil.ts
grundlage: []
verwandt: [0097, 0202, 0206, 0216, 0254, 0280, 0293, 0306]
ersetzt:
geprueft: nein
---

## Kontext

ADR 0306 hat am 2026-10-06 festgelegt: Bei jedem Dokument ist klar Gelesenes
fertig, und ist alles klar, wird gemeldet statt gefragt. Für die alte
Betriebskostenabrechnung (eigene Abrechnung) blieb ein offener Punkt. Ihr
„Übernehmen“ bestätigt zugleich die Umlagepraxis des Hauses (ADR 0293), und
die verlangt eine ausdrückliche Bestätigung (ADR 0097). Bis zur Entscheidung
blieb deshalb bei einer durchweg klaren Abrechnung ein Klick.

ADR 0293 hatte zwei Tage vorher die Übernahme ohne Karte aus ADR 0216
abgeschafft. Ihr Grund: Bestätigt wurde eine solche Abrechnung auf dem
Umlage-Bildschirm, und den gibt es nicht mehr. Ohne ihn hätte niemand ihre
Werte gesehen.

Am 2026-10-07 hat der Projektinhaber entschieden: „Bei der alten Abrechnung
soll auch kein Klick nötig sein.“

Seit ADR 0254 und ADR 0280 gibt es einen zweiten Ort, an dem die Schlüssel
einer alten Abrechnung bestätigt werden. Die Abrechnung legt sie gesammelt zur
Durchsicht vor. Bis zur Durchsicht hält `schluessel_nicht_durchgesehen` die
Rechnung auf. Eine übernommene, noch nicht geprüfte alte Abrechnung belegt
dort schon vor (ADR 0280).

## Entscheidung

**Eine durchweg klar gelesene alte Abrechnung wird ohne Klick übernommen.**
Ihre Karte auf dem Prüfbildschirm steht zugeklappt mit „Alles Wichtige ist
klar gelesen“, und die nächste offene geht auf. Das ändert ADR 0293, Absatz
„Jede gelesene eigene Abrechnung bekommt ihre Karte“, für diesen einen Fall.

Durchweg klar heißt, ohne Ausnahme und ohne Mehrheitsrechnung (wie ADR 0202
und die frühere ADR 0216):

- Objekt und Abrechnungszeitraum sind klar gelesen.
- Jede Kostenart hat eine eindeutige Kostenart des Katalogs, einen eindeutig
  gedeuteten Verteilerschlüssel und einen klar gelesenen Betrag.
- Es gibt keine Frage, die nur der Vermieter beantworten kann: keinen
  abweichenden Absender, keinen Schlüssel, der von einer schon bestätigten
  Praxis des Hauses abweicht (ADR 0293), keinen Nutzungszeitraum mit Lücke.

Jeder andere Zustand zeigt die Karte wie bisher, mit einem Klick auf
„Übernehmen“.

Dafür gilt zusammen:

1. **Die Übernahme bleibt ungeprüft**, bis ein Mensch sie bestätigt
   (ADR 0206). Der Server stellt selbst fest, dass sie durchweg klar ist, und
   lehnt sonst ab.
2. **Sie bestätigt keine Umlagepraxis.** Ihre Schlüssel belegen vor (ADR
   0280) und werden in der gesammelten Durchsicht der Abrechnung bestätigt
   (ADR 0254, `schluessel_nicht_durchgesehen`). Das ist eine ausdrückliche
   Handlung des Vermieters, wie ADR 0097 sie verlangt.
3. **Ihre übrigen Werte gelten als bestätigt mit der Freigabe der
   Abrechnung**, in die sie eingehen, wie die Rechnung nach ADR 0306,
   Punkt 4.
4. **Die Einrichtung führt deshalb nicht auf die Umlage-Seite.** Eine ohne
   Klick übernommene Abrechnung ohne bestätigte Praxis ist kein gescheitertes
   Bestätigen, sondern der vorgesehene Zustand.

**Was der Server dafür liefert.** Arbeit am Kern; sie steht hier, damit die
Oberfläche sie richtig erwartet:

- Die Übernahme einer durchweg klaren eigenen Abrechnung ohne Karte
  (`angesehen: false`), mit derselben Prüfung wie oben.
- `naechsterSchritt` schickt bei einer ungeprüft übernommenen Abrechnung nicht
  auf `/einrichtung/upload/abrechnung/umlage`.
- Die Freigabe der Abrechnung vermerkt die ungeprüft übernommenen Blätter,
  deren Werte in sie eingehen, als geprüft.

## Begründung

Der Projektinhaber will bei keinem Dokument klicken, das klar gelesen ist
(ADR 0306). Der eine Klick bei der alten Abrechnung war kein Prüfen, sondern
nur noch der Träger der Praxisbestätigung.

ADR 0293 hat die Übernahme ohne Karte abgeschafft, weil danach niemand die
Werte gesehen hätte. Das gilt nicht mehr: Die Schlüssel sieht der Vermieter in
der Durchsicht der Abrechnung, mit ihrer Herkunft aus dem Blatt, bevor
gerechnet wird. Die Beträge sieht er im Schritt „Kosten“ und gibt sie mit der
Abrechnung frei. Es wird also weiter gesehen und bestätigt, nur an der Stelle,
an der die Werte wirken.

Die Praxis nicht still zu bestätigen, folgt aus ADR 0097: Eine Umlagepraxis
gilt erst, wenn der Vermieter sie bestätigt hat. Eine Übernahme ohne Menschen
darf das nicht ersetzen.

## Verworfene Alternativen

**Den einen Klick behalten** (ADR 0306, offener Punkt). Vom Projektinhaber
abgelehnt.

**Die Praxis mit der automatischen Übernahme bestätigen.** Dann gälte eine
Umlagepraxis, die kein Mensch gesehen hat, gegen ADR 0097. Die Begründung „in
der Abrechnung geprüft“ (ADR 0293) wäre falsch.

**Die Praxis am Ende der Einrichtung bestätigen.** ADR 0293 hat das verworfen:
Später weiß niemand mehr, was er gesehen hat. Die Durchsicht in der Abrechnung
zeigt die Schlüssel dagegen mit Herkunft und vor dem Rechnen.

## Folgen

2026-10-07 Der offene Punkt „Eigene Abrechnung“ in ADR 0306 ist hiermit
entschieden.

2026-10-07 Die Oberfläche zeigt eine ohne Klick übernommene Abrechnung schon
heute mit der Erfolgsmeldung (`Einordnung` in
`components/abrechnungspruefung.tsx`, aus der Zeit von ADR 0216). Ihr Satz
verweist noch auf die Umlagepraxis und ist auf die Durchsicht in der
Abrechnung umzustellen.

## Offene Punkte

2026-10-07 Ob die Durchsicht der Schlüssel in der Abrechnung genügend sagt,
woher ein Schlüssel stammt, wenn er aus einer nie angesehenen Abrechnung
kommt, ist nicht gemessen. ADR 0280 nennt die Herkunft „noch nicht geprüft“.
