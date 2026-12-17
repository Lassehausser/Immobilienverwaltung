---
id: 0090
titel: Die Wohnfläche ist am Mietvertrag kein Pflichtfeld und an der Wohnung keine Bedingung — verlangt wird sie erst dort, wo nach ihr verteilt wird
status: entschieden
datum: 2026-09-11
bereich: fachlogik
betrifft:
  - lib/beleg/feldverzeichnis.ts
  - lib/server/abrechnung.ts
  - lib/server/stammdaten.ts
  - lib/vertrag.ts
  - supabase/migrations/0037_wohnflaeche_darf_fehlen.sql
grundlage: []
verwandt: [0064, 0072, 0088, 0089]
ersetzt:
geprueft: entfaellt
---

## Kontext

Die Wohnfläche stand an drei Stellen als Pflicht: im Feldverzeichnis als
`muss` des Mietvertrags, in `stammdaten.ts` als „Sie ist Pflicht", und in
Migration 0001 als `not null` an der Spalte. Zusammen hieß das: ohne
Quadratmeter kein Mietverhältnis.

Am 2026-09-11 lief der erste echte Vertrag durch den neuen Vorschlagsweg
(ADR 0089), und die Wohnfläche kam als fehlend zurück. Ein Blick auf Seite 1
zeigte warum: **der verbreitete Vordruck des Verlags für Hausbesitzer fragt
sie gar nicht ab.** Er fragt Zimmerzahl, Küche, Bad, Balkon, Nebenräume. Eine
Quadratmeterangabe steht nirgends auf dem Blatt.

Das ist kein Mangel dieses Vertrags und kein Lesefehler. Es ist die Form des
Formulars, und es trifft jeden Vertrag dieses Vordrucks.

Zugleich hätte die `not null`-Bedingung den Prüfbildschirm aus Issue #40
unbaubar gemacht: er nimmt die gelesenen Werte und legt daraus eine Wohnung
an, und genau dieser Vertrag trägt keine Fläche. Das Anlegen wäre an der
Datenbank gescheitert.

Entscheidung von Lasse am 2026-09-11: die Zahl kommt dann aus einer früheren
Betriebskostenabrechnung, und steht sie auch dort nicht, wird sie spätestens
beim Erstellen der neuen Abrechnung verlangt.

## Entscheidung

**Die Pflicht wandert dorthin, wo sie wirkt.**

Am **Mietvertrag** ist die Wohnfläche ein `kann`. Ein Vertrag ohne
Quadratmeter ist vollständig, und ihn als unvollständig zu melden hieße, dem
Vermieter einen Fehler vorzuhalten, den das Formular gemacht hat.

An der **Wohnung** darf sie fehlen (Migration 0037). Was bleibt, ist die
Absage an eine unsinnige Zahl: null oder negativ ist keine Fläche.

Beim **Rechnen** wird sie verlangt, und zwar genau dann, wenn eine Kostenzeile
im Zeitraum nach Wohnfläche verteilt wird. Fehlt sie dann an einer Wohnung,
gibt es den Grund `keine_wohnflaeche`, und er nennt die Wohnungen, an denen sie
fehlt.

## Begründung

**Warum nicht am Vertrag.** Gemessen, nicht vermutet: der Vordruck fragt sie
nicht ab. Eine Pflicht, die das häufigste Formular nicht erfüllen kann, ist
keine Prüfung, sondern ein Hindernis.

**Warum nicht an der Wohnung.** Eine Wohnung ohne Flächenangabe ist trotzdem
eine Wohnung. Der Vermieter kennt sie, er hat sie nur nicht zur Hand, wenn er
den Vertrag einträgt — sie steht in der letzten Abrechnung, im
Wohnflächenberechnungsblatt oder im Energieausweis. Ihn an dieser Stelle
aufzuhalten heißt, den ganzen Einrichtungsweg an einer Zahl scheitern zu
lassen, die eine Woche später vorliegt.

**Warum beim Rechnen, und warum zwingend.** Dort ist sie unverzichtbar, und
ohne Prüfung wäre der Schaden still: `verteile()` gibt bei lauter Nullen jeder
Wohnung **null Euro** und lässt den ganzen Betrag als Rest liegen. Der Mieter
bekäme eine Abrechnung, in der die Grundsteuer nicht auftaucht, und niemand
sähe es. Eine Pflicht, die erst dort greift, wo sie gebraucht wird, ist keine
schwächere Pflicht — sie ist die einzige, die an der richtigen Stelle steht.

**Warum nur bei tatsächlicher Verteilung nach Fläche.** Eine Abrechnung, die
ausschließlich nach Personen und direkt zugeordneten Beträgen läuft, braucht
keine Quadratmeter. Sie deswegen abzuweisen wäre dieselbe Art von Hindernis
wie am Vertrag.

## Verworfene Alternativen

**Die Wohnfläche aus einer alten Betriebskostenabrechnung lesen.** Das ist
Lasses genannter Weg, und er ist heute **nicht gebaut**: `eigene_abrechnung`
ist ein Sperrfach ohne eigenen Fragebogen (ADR 0040), aus ihm wird eingeordnet
und nichts gelesen. Der Vermieter trägt die Zahl also von Hand ein, bis das
kommt. Der Weg bleibt offen und ist als offener Punkt vermerkt.

**Die Pflicht am Vertrag lassen und den Vorschlag ohne sie durchreichen.**
Dann meldete jeder Vertrag dieses Vordrucks „unvollständig", und der
Prüfbildschirm zeigte eine rote Zeile für etwas, das niemand beheben kann.

**Die Spalte auf `not null` lassen und beim Anlegen null einsetzen.** Eine
Wohnung mit null Quadratmetern ist schlimmer als eine ohne Angabe: sie sieht
aus wie eine Zahl, verteilt still nichts, und keine Prüfung kann sie von einer
echten Null unterscheiden.

## Folgen

2026-09-11: Migration 0037 nimmt `einheit.wohnflaeche_m2` die
`not null`-Bedingung. Rückwärtskompatibel; vorhandene Zeilen bleiben.

2026-09-11: Ein neues Hindernis `keine_wohnflaeche` mit der Liste der
betroffenen Wohnungen, damit der Vermieter weiß, wo er nachtragen muss.

2026-09-11: `stammdaten.ts` weist keine fehlende Fläche mehr ab, wohl aber eine
Zahl kleiner oder gleich null.

2026-09-11: Zwei Testfälle in `tests/abrechnung-server.test.ts`. Der erste ist
beim ersten Lauf **grün gewesen, ohne zu prüfen**: das Update auf null
scheiterte lautlos an der noch bestehenden `not null`-Bedingung, die Fläche
blieb stehen, und es wurde gerechnet. Erst die Prüfung des Update-Fehlers hat
es gezeigt. Der Fall steht jetzt mit dieser Prüfung da.

2026-10-07: Die Regel gilt für alle Angaben, die nur ein Schlüssel braucht,
und vor der Abrechnung auch am Abschluss der Einrichtung und auf der
Objektseite: dort soll die Wohnfläche nicht als fehlend gemeldet werden, auch
nicht bei gesetztem Flächenschlüssel. Umgesetzt ist das erst, sobald die
Oberfläche umgestellt ist (Nico): heute melden `app/einrichtung/abschluss/ansehen.ts`
und `objektLuecken` in `app/(anwendung)/objekte/[id]/page.tsx` sie noch.
→ ADR 0318, Punkt 5, Issue #786

## Offene Punkte

2026-09-11: **Aus einer früheren Betriebskostenabrechnung wird nichts
gelesen.** Sie ist ein Sperrfach ohne Fragebogen. Damit ist der Weg, den diese
Entscheidung voraussetzt, heute Handarbeit. Ein eigener Fragebogen für die
eigene Abrechnung wäre wertvoll — er trägt Wohnflächen, Verteilerschlüssel und
die Vorjahreszahlen —, ist aber eine eigene Entscheidung.

2026-09-11: **Andere Schlüssel sind nicht geprüft.** `miteigentumsanteil` hat
dasselbe Problem: fehlt er, verteilt `verteile()` still nichts. Die Prüfung
hier deckt nur die Wohnfläche ab, weil nur sie gemessen aufgefallen ist.

2026-09-11: **Die Oberfläche zeigt die Hindernisse als Text, der Server
schickt Objekte.** `app/anbindung/typen.ts` führt `gruende: string[]`, der
Vertrag `Serverhindernis[]`. Dasselbe Muster wie Issue #67, nur an einer
anderen Stelle: sobald ein Hindernis auftritt, steht in der Oberfläche
`[object Object]`. Nicht Teil dieser Entscheidung, aber hier vermerkt.
