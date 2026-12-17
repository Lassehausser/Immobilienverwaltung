---
id: 0104
titel: Halb ausgefüllte Einrichtungsformulare liegen im Browser, und der Entwurf schlägt den Serverstand
status: entschieden
datum: 2026-09-14
bereich: oberflaeche
betrifft:
  - app/entwurf.ts
  - app/einrichtung/profil/page.tsx
  - app/einrichtung/abschluss/page.tsx
  - app/sitzung.ts
grundlage: []
verwandt: [0019, 0045, 0048, 0076]
ersetzt:
geprueft: entfaellt
---

## Kontext

Beim Durchgang durch die Einrichtung mit einer Vermieterin am 2026-09-13 ging
sie viermal einen Schritt zurück, und jedes Mal war weg, was sie eingetippt
hatte. Ihre Notiz dazu lautete: „ist 4 mal zurück gegangen ohne das es
gespeichert wird".

Die Ursache liegt in der Bauform. Jeder „Zurück" der Einrichtung ist ein
`Verweisknopf`, also ein `<Link>` ohne Handler, und die erledigten Schritte in
der Fortschrittsleiste sind ebenfalls Verweise. Beide Bausteine trägt auch der
vierstufige Abrechnungslauf. Es gab keine Stelle, an der ein Zwischenstand
hätte entstehen können.

Serverseitig zwischenzuspeichern schied aus: `maengel()` in
`lib/server/stammdaten.ts` verlangt Bezeichnung, Gesamtfläche, Wohnfläche je
Einheit und Namen je Mietverhältnis, bevor irgendetwas angenommen wird. Ein
Entwurf ist per Konstruktion unvollständig. Dort etwas abzulegen hieße, diese
Prüfung aufzuweichen — für Daten, die Minuten leben.

## Entscheidung

Der Formularzustand der Einrichtung wird in den Browserspeicher gespiegelt,
je Schritt unter einem eigenen Schlüssel. Gelesen wird er beim Betreten der
Seite, geräumt nach dem erfolgreichen Speichern des Schritts, am Ende der
Einrichtung und beim Abmelden.

**Der Entwurf schlägt den Serverstand.** Wo beide etwas zu derselben Zeile
sagen, gilt der Entwurf.

**Die Fassungsnummer ist der ganze Vertrag über die Form der Nutzlast.** Ein
Entwurf aus einer fremden Fassung gilt als nie gespeichert.

## Begründung

**Ein Spiegel und keine Handler an den Knöpfen.** Ein Handler müsste an jeden
Zurück-Knopf und an jeden Verweis der Fortschrittsleiste, und er bekäme den
Browser-Zurück, das Neuladen und den geschlossenen Reiter trotzdem nicht mit.
Ein Effekt, der den Zustand spiegelt, deckt alle diese Fälle mit einem
Mechanismus ab — und lässt `components/knopf.tsx` und
`components/fortschritt.tsx` unberührt, die auch der Abrechnungslauf benutzt.

**Der Browser und nicht der Server**, nach dem Muster von `app/tour.ts`. Der
Preis wird genannt und nicht verschwiegen: Wer den Browser wechselt oder den
Speicher leert, fängt auf der Seite neu an. Das ist derselbe Preis wie beim
Rundgang, und er wiegt hier noch leichter — ein Entwurf lebt Minuten.

**Der Entwurf schlägt den Server, weil er zwangsläufig der jüngere ist.** Er
entsteht nur, wenn jemand getippt und *nicht* auf „Weiter" gedrückt hat; der
Serverwert ist dann der Stand von davor. Der Entwurf ist genau das, was
abgeschickt worden wäre. Der einzige Fall, in dem es andersherum liegt, sind
zwei Reiter oder zwei Geräte auf demselben Konto. Das ist in einer Einrichtung
selten, und der Verlust dort ist kleiner als der, den diese Entscheidung
behebt.

**Die Fassungsnummer statt einer Wandlung.** Alte Stände umzurechnen oder
fehlende Felder aus einer Vorlage aufzufüllen hieße, die Form der Formulare an
einer zweiten Stelle zu führen — und beim nächsten neuen Feld vergisst sie
jemand. Dann stünde ein Entwurf da, der teils aus der alten und teils aus der
neuen Welt stammt, ohne dass irgendwo ein Fehler erschiene. Eine Zahl zu
vergleichen ist nachweisbar; eine Wandlung ist es nicht.

**Geräumt wird auch beim Abmelden**, weil die Schlüssel keine Nutzerkennung
tragen. Ohne das erbt der nächste Bestand im selben Browser die halb
ausgefüllten Formulare des vorigen.

## Verworfene Alternativen

**Handler an jedem Zurück-Knopf.** Naheliegend und ohne neue Datei. Trifft aber
den Browser-Zurück, das Neuladen und den geschlossenen Reiter nicht, und
zwingt `knopf.tsx` und `fortschritt.tsx` zu einer Änderung, die den
Abrechnungslauf mitträgt.

**Ein Entwurf am Server.** Gilt über Geräte hinweg und überlebt den Wechsel des
Browsers. Verworfen: `maengel()` nimmt Unvollständiges nicht an, und diese
Prüfung dafür aufzuweichen wäre der falsche Handel. Es bräuchte außerdem eine
Migration in fremdem Eigentum, eine Route und einen Eintrag im Datenvertrag —
für Daten, die den Verlust vertragen.

**Ein Zeitstempelvergleich statt „der Entwurf gewinnt".** Wirkt genauer, ist es
aber nicht: Die beiden Zeiten kommen aus zwei Uhren — der des Browsers und der
des Servers —, und eine falsch gestellte Uhr entschiede still über die Daten
des Nutzers. Die einfache Regel ist nachvollziehbar, die scheinbar genauere
wäre es nicht. Der Zeitstempel wird trotzdem geschrieben, aber nicht
ausgewertet: er sagt beim Nachsehen im Speicher, wie alt ein Eintrag ist.

**Ein Klumpen für alle Schritte statt eines Schlüssels je Schritt.** Weniger
Schlüssel, aber ein unlesbarer Eintrag risse alle Schritte mit, und jede Seite
schriebe beim Speichern auch das, was ihr nicht gehört.

**Das Ankreuzkästchen und die Ansichtslogik mitspiegeln.** Was aufgeklappt ist
und was schon versucht wurde, ist kein Eingabewert. Es mitzunehmen hieße, einen
Zustand wiederherzustellen, den der Nutzer nicht getippt hat.

## Folgen

2026-09-14: `app/entwurf.ts` ist die dritte Datei unter `app/`, die
Browserspeicher führt, neben `app/tour.ts` und `app/sitzung.ts`. Alle drei
geben Versprechen zurück, obwohl keine heute wartet — damit ein späterer Umzug
auf den Server je eine Datei ändert und sonst nichts.

2026-09-14: `app/sitzung.ts` importiert erstmals aus einer anderen Datei unter
`app/`. `app/entwurf.ts` importiert nichts, ein Zyklus entsteht also nicht.

2026-09-14: Der Profil-Schritt hat jetzt ein `geladen`-Tor, das vorher fehlte.
Es ist nicht nur für den Entwurf nötig: ohne es gewinnt dort, wer schneller
tippt als das Netz antwortet.

2026-09-14: `ENTWURFSSCHRITTE` führt `"objekt"` und `"mietverhaeltnisse"`
bereits, obwohl beide Seiten den Speicher noch nicht benutzen. Wer ihn dort
anschließt, findet den Schlüssel im Räumen schon vor. Ein Schlüssel, den
niemand schreibt, kostet einen Aufruf ins Leere; ein vergessener kostet den
Nutzer sein Formular.

## Offene Punkte

2026-09-14: **Der Objekt-Schritt benutzt den Entwurf noch nicht.** Er ist
gebaut und am Bildschirm geprüft, wird aber gerade von anderer Seite umgebaut
(Dubletten und Flächen). Er zieht nach, sobald jener Stand auf `main` ist —
mitsamt dem Merker, der den Spiegel nach dem Speichern abschaltet: ohne ihn
schreibt das Zurückschreiben der Serverantwort den gerade gelöschten Entwurf
wieder hin.

2026-09-14: **Die Mieter-Seite benutzt den Entwurf noch nicht.** Der Baustein
`components/mietverhaeltnisse-erfassung.tsx` steht auch auf der
Stammdaten-Seite und bräuchte eine freiwillige Eigenschaft, damit dort keine
Entwürfe entstehen.

2026-09-14: **Zwei geöffnete Reiter** teilen sich den Entwurf, und der letzte
Schreiber gewinnt. Dieselbe Lage wie beim Rundgang (ADR 0076).

2026-09-14: **Ein am Server gelöschtes Haus, das der Entwurf noch kennt**,
kommt beim Betreten zurück. Das folgt aus „der Entwurf schlägt den Server" und
ist kein Fehler, aber es ist die unangenehmste Ecke dieser Regel.
