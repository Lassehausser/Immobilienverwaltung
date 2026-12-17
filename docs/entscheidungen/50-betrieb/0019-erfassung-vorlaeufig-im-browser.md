---
id: 0019
titel: Die Erfassungsoberflaeche haelt ihre Daten vorlaeufig im Browser
status: entschieden
datum: 2026-08-21
bereich: betrieb
betrifft:
  - lib/modell.ts
  - app/erfassung.tsx
grundlage: []
verwandt: [0003, 0007, 0016, 0017]
ersetzt:
geprueft: entfaellt
---

## Kontext

Die erste Erfassungsoberflaeche soll Objekt, Einheiten und Belege aufnehmen.
Der naheliegende Speicherort waere die Datenbank. Der ist heute nicht
verfuegbar, und zwar aus zwei voneinander unabhaengigen Gruenden:

ADR 0007 sperrt den Datenzugriff auf elf der sechzehn Tabellen. Sie haben Row
Level Security ohne Policy und liefern jede Abfrage als null Zeilen zurueck.
Darunter `einheit`, `beleg` und `kostenposition`, also genau die Tabellen, die
diese Oberflaeche braucht.

ADR 0017 verlangt, dass bis Stufe B ausschliesslich auf einer Uebungsdatenbank
gearbeitet wird. Diese Uebungsdatenbank ist noch nicht angelegt.

Zugleich ist der Zweck dieses Schritts nicht dauerhafte Aufbewahrung, sondern
die Pruefung, ob Felder, Beschriftungen und Reihenfolge stimmen. Der Nutzer
traegt sein erstes Objekt ein, und was nicht passt, wird geaendert.

## Entscheidung

Die Erfassungsoberflaeche legt ihre Daten im `localStorage` des Browsers ab,
unter einem versionierten Schluessel. Kein Netzverkehr, keine Datenbank, keine
Anmeldung.

Die Feldnamen in `lib/modell.ts` entsprechen denen der Migrationen. Wenn die
Uebungsdatenbank steht, wird der Speicherort ausgetauscht; die Formulare
bleiben unveraendert.

Diese Entscheidung ist ausdruecklich vorlaeufig. Sie faellt weg, sobald
ADR 0017 umgesetzt ist.

## Begruendung

Der Browser-Speicher ist der einzige Ort, der heute erreichbar ist, ohne eine
bestehende Sperre zu verletzen. Er ist zugleich der sicherste: die Daten
verlassen den Rechner des Nutzers nicht, es gibt keinen Bucket, keinen
Netzverkehr und keine Mandantentrennung, die falsch sein koennte.

Fuer den Zweck reicht er aus. Was in dieser Runde eingetragen wird, ist
Pruefmaterial fuer die Formulare, nicht der spaetere Echtbestand.

## Verworfene Alternativen

**Auf die Uebungsdatenbank warten.** Haette die Oberflaeche um mehrere Schritte
verzoegert, ohne dass die eigentliche Frage dieses Schritts beantwortet worden
waere: sind die Felder richtig geschnitten.

**Policies fuer die drei Tabellen vorziehen.** ADR 0007 sagt ausdruecklich,
Policies entstehen beim ersten echten Zugriffspfad und mit Isolationstest im
selben Commit, nicht vorab. Der Zugriffspfad steht hier noch nicht fest, weil
die Formulare sich noch aendern.

**In eine Datei im Projektordner schreiben.** Erzeugt genau das Risiko, das
ADR 0018 ausschliessen soll: echte Angaben im Repository. Der Browser-Speicher
liegt ausserhalb des Projektordners und kann nicht versehentlich committet
werden.

## Folgen

Die eingetragenen Daten haengen an Browser und Rechner. Ein geleerter
Browserspeicher loescht sie. Die Oberflaeche weist darauf hin und bietet den
Bestand als Text zum Herauskopieren an.

2026-08-21: Der Text zum Herauskopieren ist durch eine **Sicherungsdatei**
ersetzt. Herunterladen erzeugt eine JSON-Datei mit Fassungsnummer und Datum,
Einlesen prueft sie und zeigt ihren Inhalt an, bevor irgendetwas ersetzt wird.
Beides ist auch auf dem leeren Startbildschirm erreichbar, weil eine Sicherung
gerade dann gebraucht wird, wenn nichts erfasst ist.

Diese Datei ist zugleich der vorgesehene Weg, auf dem die erfassten Daten
spaeter in die Datenbank gelangen. Sie ist damit keine Zwischenloesung, sondern
der Uebergang aus dieser Entscheidung heraus.

Es gibt keine Anmeldung und keine Mandantentrennung, weil es keinen zweiten
Nutzer gibt. Beides kommt mit der Datenbank.

`lib/modell.ts` fuehrt eine eigene Umrechnung zwischen Euro-Eingabe und Cent.
Sie rechnet nicht, sie wandelt nur um, und arbeitet ueber Zeichenketten statt
ueber Fliesskommazahlen. AGENTS.md Regel 1 bleibt damit gewahrt, ohne dass
`lib/abrechnung/` beruehrt wird.

Der Kostenart-Katalog liegt vorlaeufig doppelt vor: in Migration 0002 und in
`lib/katalog.ts`. Solange die Oberflaeche keine Datenbank liest, ist das
unvermeidbar. Es ist eine Doppelung ohne maschinellen Abgleich und damit eine
Stelle, an der beide auseinanderlaufen koennen.

## Offene Punkte

Ein Abgleich zwischen `lib/katalog.ts` und Migration 0002 fehlt. Er wird
entbehrlich, sobald die Oberflaeche den Katalog aus der Datenbank liest, und
sollte bis dahin nicht durch eine zweite Handpflege ersetzt werden.

Wann genau der Speicherort wechselt. Gebunden an ADR 0017, nicht an einen
Termin.

2026-09-05: **Die Bedingung ist eingetreten.** Beide Sperren, die diese
Entscheidung begruenden, bestehen nicht mehr. Die Zugriffsregeln fuer `einheit`,
`beleg` und `kostenposition` sind mit den Migrationen 0011 und 0012 gekommen,
und die Uebungsdatenbank aus ADR 0017 laeuft, sonst kaeme `tests/isolation.test.ts`
nicht durch.

Der Status bleibt trotzdem `entschieden` und wird nicht auf `veraltet` gesetzt.
`veraltet` heisst nach `docs/entscheidungen/README.md`, dass der Gegenstand
entfallen ist; er ist aber da: die Daten liegen weiterhin im Browser, und diese
Entscheidung beschreibt den Code richtig. Weggefallen ist ihre Begruendung,
nicht ihr Gegenstand. Auf `ersetzt` geht sie, sobald die Nachfolgeentscheidung
ueber den neuen Speicherweg geschrieben und umgesetzt ist.

Festgehalten wird das hier, weil eine Entscheidung, deren Voraussetzungen
lautlos weggefallen sind, sich weiter wie eine geltende liest. `pruefe-stand.mjs`
haelt die Momentaufnahme gegen das Repository; die Voraussetzungen einer
Entscheidung prueft nichts. Aufgefallen ist es nur, weil jemand nach dem Grund
gefragt hat, und das ist keine Absicherung.

Neu hinzugekommen ist eine Sperre, die in keiner Entscheidung steht: **es gibt
keine Anmeldung.** In `app/` und `lib/` kommt `auth` nur in der erzeugten
Typdatei vor. Die Mandantentrennung laeuft ueber `benutzer_id -> profil(id) ->
auth.users(id)`; ohne Sitzung liefert jede Abfrage null Zeilen, und zwar genau
wie entworfen. Der Speicherort kann also nicht wechseln, bevor darueber
entschieden ist.
