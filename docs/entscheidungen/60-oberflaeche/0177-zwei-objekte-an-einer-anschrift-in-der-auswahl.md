---
id: 0177
titel: Zwei Objekte an einer Anschrift bekommen eine Rückfrage und einen Text, der sie auseinanderhält — an den Einheiten, nicht an einer Nummer
status: entschieden
datum: 2026-09-22
bereich: oberflaeche
betrifft:
  - app/texte/objektwahl.ts
  - components/pruefbildschirm.tsx
  - components/abrechnungspruefung.tsx
  - app/(anwendung)/belege/[id]/page.tsx
  - app/(anwendung)/belege/page.tsx
  - app/(anwendung)/dokumente/page.tsx
grundlage: []
verwandt: [0091, 0147, 0155]
ersetzt:
geprueft: nein
---

## Kontext

Seit ADR 0147 darf ein Vermieter zwei Objekte an derselben Anschrift führen,
Vorderhaus und Hinterhaus. Wird danach ein Dokument gelesen, dessen Anschrift
auf beide passt, schlägt der Server mit Absicht keines vor — die Regel wählt
bei Zweifel nicht. Der Vermieter sah nur ein leeres Feld und erfuhr nicht,
warum. Und in jeder Auswahl standen zwei Zeilen, die gleich aussahen: gleiche
Straße, gleiche Hausnummer, gleiche Postleitzahl. Er riet, und die Rechnung
wanderte still ins falsche Objekt (Issue #286).

Der Server hat mit PR #292 die **Dokumentnamen** beider Objekte
unterscheidbar gemacht (die Stellennummer in Klammern). Das Objekt selbst
kommt ohne diese Nummer an der Oberfläche an: `anschrift_nr` steht in der
Datenbank, nicht im Vertrag der Anbindung.

Dazu kam am 2026-09-21 der Wunsch, dass der Vermieter sein Objekt frei
umbenennen kann — und die Frage, ob ein frei gewählter Name die Kennung
ersetzt oder danebensteht.

## Entscheidung

**Die Rückfrage steht am Prüfbildschirm, als Auskunft und nicht als
Beanstandung.** Tragen zwei oder mehr Objekte des Bestandes die Anschrift aus
dem Vertrag, sagt die Frage nach dem Objekt, dass deshalb keines vorgeschlagen
wurde, und unter „Ein vorhandenes Objekt" steht ein neutraler Kasten: An
dieser Anschrift stehen mehrere Objekte, welches ist gemeint. Der Fall ist
gewollt; die Art des Kastens ist „auffällig, widerlegt nichts" (ADR 0155).

**Die Auswahl hält die beiden an den Einheiten auseinander.** Teilt ein Objekt
seine Anschrift mit einem anderen und heißen beide gleich, trägt sein Text die
Zahl seiner Einheiten und die Namen der ersten beiden: „Musterstraße 12a ·
2 Einheiten: Wohnung EG, Laden EG". Das ist, was der Vermieter selbst kennt.
Steht ein Objekt allein an seiner Anschrift, bleibt sein Name allein; eine
Unterscheidung, die nichts unterscheidet, wäre Rauschen. Heißen zwei Objekte an
einer Anschrift schon verschieden, genügt der Name.

**Ein Text, eine Stelle.** `app/texte/objektwahl.ts` bildet ihn; jede Auswahl
eines Objekts benutzt ihn — Prüfbildschirm, Abrechnungsprüfung, Rechnung,
und die Filter der Beleg- und Dokumentlisten. Die Objekte an der Anschrift
des Vertrags stehen im Prüfbildschirm zuerst.

**Die Vorauswahl bleibt Vorauswahl.** Auch bei mehreren Treffern wählt die
Oberfläche nichts vor; das Feld beginnt bei „bitte wählen" (ADR 0091).

**Das Umbenennen ist nicht Teil dieser Entscheidung.** Es bleibt unten als
offener Punkt, mit einer Empfehlung.

## Begründung

An den Einheiten statt an einer Nummer, weil die Nummer nicht an der
Oberfläche ankommt und weil „(2)" dem Vermieter nichts sagt: Er weiß, dass im
Hinterhaus der Laden ist, nicht, dass es die Nummer zwei trägt. Die Einheiten
hat er selbst angelegt.

Eine Rückfrage als neutraler Kasten und kein Fehler, weil der Vermieter den
Fall mit dem Häkchen aus ADR 0147 selbst angelegt hat. Was er bewusst getan
hat, darf ihm die Software nicht als Mangel vorhalten.

Ein Text an einer Stelle, weil die Auswahl an fünf Orten stand und an dreien
schon verschieden hieß — Anschrift an den einen, Name an den anderen. Zwei
Objekte an einer Anschrift wären an jedem Ort anders unterscheidbar gewesen
oder gar nicht.

## Verworfene Alternativen

**`anschrift_nr` in den Vertrag der Anbindung aufnehmen und „(2)" zeigen.**
Serverarbeit, und die Nummer sagt dem Vermieter weniger als seine Einheiten.
Nicht ausgeschlossen für später — die Dokumentnamen tragen sie schon.

**Bei mehreren Treffern das erste vorwählen.** Genau der Fehler, den die Regel
im Kern vermeidet: Sie wählt bei Zweifel nicht, und die Oberfläche darf es
auch nicht (ADR 0091).

**Die Rückfrage als Beanstandung in Rot.** Ausgefallen: Rot bleibt dem Fehler
vorbehalten, und hier ist keiner.

## Folgen

`app/texte/objektwahl.ts` vergleicht Anschriften wie das Objektformular und der
Server: getrimmt, ohne Groß- und Kleinschreibung. Dass „Musterstrasse" und
„Musterstraße" damit nicht zusammenfallen, ist der offene Punkt aus ADR 0147
und gilt hier ebenso.

Ein Objekt ohne Einheit an einer geteilten Anschrift heißt „noch ohne
Einheit". Das ist die eine Lage, in der die Einheiten nicht unterscheiden; sie
ist kurz, weil das nächste Anlegen sie beendet.

## Offene Punkte

2026-09-22: **Das freie Umbenennen eines Objekts** (Wunsch des Gründers vom
2026-09-21, Issue #286). Empfehlung: ein freiwilliges Feld „Name" am
Objektformular, das neben der Anschrift steht und sie nicht ersetzt — die
Anschrift bleibt in jeder Auswahl sichtbar, der Name davor. Zwei Objekte, die
beide „Grünleswiesen" heißen, blieben damit an der Anschrift und den Einheiten
unterscheidbar. Entscheidung des Projektinhabers steht aus.

2026-09-24: **Erledigt: entschieden wie empfohlen und gebaut** (Issue #286).
Der Projektinhaber hat „Name neben Anschrift" gewählt. Das Objektformular hat
ein freiwilliges Feld „Eigener Name"; gespeichert wird er in
`objekt.bezeichnung`, die ohne ihn Straße und Hausnummer trägt, eine neue
Spalte gibt es nicht. `eigenerName` und `objektTitel` in
`app/texte/objektwahl.ts` erkennen ihn am Abweichen von der Anschrift, und in
jeder Auswahl, auf der Objektliste und im Kopf der Objektseite steht
„Hinterhaus, Musterstraße 12a". Zwei gleich benannte Objekte an einer
Anschrift unterscheidet der Text weiter an ihren Einheiten.

2026-09-22: **Der Beleg-Eingang** ordnet ein Dokument einem Objekt zu, ohne
dass die Oberfläche dafür eine eigene Auswahl hat; die Zuordnung läuft über
die Rechnungsseite. Bekommt der Eingang eine, gilt dieser Text auch dort.
