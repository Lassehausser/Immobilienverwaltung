---
id: 0069
titel: Die Postleitzahl füllt den Ort aus einer Liste im Projekt
status: entschieden
datum: 2026-09-09
bereich: oberflaeche
betrifft:
  - app/plz.ts
  - app/plz-orte.json
  - app/einrichtung/profil/page.tsx
  - components/objektformular.tsx
grundlage:
  - "Creative Commons Attribution 4.0 (CC BY 4.0), geonames.org"
verwandt: [0045]
ersetzt:
geprueft: nein
---

## Kontext

Beim Durchsehen der Einrichtung am 2026-09-08 fiel auf, dass der Vermieter
Postleitzahl und Ort zweimal von Hand eintippt, obwohl das eine das andere
meist bestimmt. Der Wunsch war, das Ausfüllen abzunehmen — möglichst schon ab
Straße und Hausnummer.

Von der Straße auf die Postleitzahl zu schließen, geht nicht: „Hauptstraße 12"
gibt es tausendfach in Deutschland, die Angabe trägt die Information nicht. Das
könnte nur ein Adressdienst im Netz, und dem ginge jede eingetippte
Vermieteradresse zu. Umgekehrt ist es einfach: eine Postleitzahl gehört meist zu
genau einem Ort.

## Entscheidung

Der Ort wird aus der Postleitzahl gefüllt, und zwar aus einer Liste im
Projekt — nicht über eine Abfrage im Netz. Gefüllt wird nur, wenn die
Zuordnung eindeutig ist; sonst bleibt das Feld leer.

Datenquelle ist der Postleitzahl-Auszug von **geonames.org** unter **Creative
Commons Attribution 4.0**. Die Namensnennung ist Bedingung der Nutzung und steht
im Kopf von `app/plz-orte.json` und in `app/plz.ts`.

## Begründung

Eine Datei im Projekt kostet rund 240 KB, die erst beim ersten Bedarf geladen
werden, und dafür verlässt keine Adresse den Rechner. Ein Dienst im Netz wäre
bequemer und immer aktuell, aber jede getippte Vermieteradresse ginge an einen
Dritten — bei einer Software, deren gesamte Architektur auf Zurückhaltung mit
fremden Daten gebaut ist, wäre das der falsche Handel.

Nicht jede Postleitzahl kommt in die Liste. Die Rohdaten enthalten zwei Sorten,
die nichts taugen:

- **Großempfänger-Postleitzahlen**, deren „Ort" ein Firmenname ist. Die
  Postleitzahl 10875 führt 36 Zeilen, darunter „Daimler Brand und IP Management
  GmbH & Co.KG". Eine Wohnadresse trägt keine davon.
- **Postleitzahlen mehrerer Orte**, etwa 04910 für Elsterwerda und Haida oder
  56132 für drei Dörfer. Dort wäre jede Vorbelegung geraten.

Erkannt werden echte Orte daran, dass derselbe Name anderswo der einzige einer
Postleitzahl ist; Ortsteile ordnen sich ihrem Hauptort unter (Hamburg Altstadt
zu Hamburg). Aus 10.813 Postleitzahlen werden so 9.003. Gegen vierzehn bekannte
Postleitzahlen von Berlin bis Mainz geprüft, keine Abweichung.

Ein leeres Feld ist besser als ein falscher Ort: Wer eine Vorbelegung nicht
bemerkt, verschickt eine Abrechnung mit falscher Anschrift.

## Verworfene Alternativen

**Adressdienst im Netz.** Immer aktuell, könnte auch Straße plus Hausnummer
auflösen. Verworfen, weil jede eingetippte Adresse an einen Dritten ginge. Das
ist keine technische, sondern eine Datenschutzfrage.

**Alle Postleitzahlen aufnehmen und im Zweifel den ersten Ort setzen.** Hätte
volle Abdeckung gegeben und in rund 1.800 Fällen einen Ort gesetzt, der nicht
stimmen muss — inklusive Firmennamen im Ortsfeld.

**Nichts tun.** Zwei Felder von Hand sind zumutbar. Verworfen, weil die
Zuordnung in 83 Prozent der Fälle sicher ist und die Einrichtung ohnehin lang
ist.

**Die Rohdatei unverändert mitliefern.** 7,2 MB für 240 KB gebrauchte Angaben,
und die Filterregel läge dann verstreut im Code statt einmal an der Datei.

## Folgen

2026-09-09: `app/plz-orte.json` und `app/plz.ts` kommen dazu. Die Datei wird
nachgeladen, nicht mitgebündelt.

2026-09-09: Das Ortsfeld gehört der Automatik, solange niemand es von Hand
anfasst. Danach wird es nie mehr überschrieben. Findet sich zu einer
fünfstelligen Postleitzahl nichts, wird es geleert — sonst stünde nach der
Korrektur von 80331 auf 04910 weiter „München" da.

2026-09-09: Die Liste veraltet. Postleitzahlen ändern sich selten, aber sie
ändern sich. Wer sie erneuert, erzeugt sie nach der Regel oben neu und
vermerkt den Stand im Kopf der Datei.

## Offene Punkte

2026-09-09: **Ob die Namensnennung auch im Produkt sichtbar sein muss**, etwa im
Impressum, ist nicht geklärt. Der Projektinhaber hat entschieden, dass sie
vorerst nur im Quelltext steht. Das ist eine Rechtsfrage und hier ausdrücklich
**nicht anwaltlich geprüft** — siehe `geprueft: nein` oben.

2026-09-09: Straße und Hausnummer füllen weiterhin nichts. Das bliebe nur über
einen Adressdienst möglich und ist damit an dieselbe Frage gebunden, die oben
verworfen wurde.
