---
id: 0468
titel: Am Handy navigiert eine Leiste unten, Dokumente stehen als Zeilen mit eigener Leseansicht, und kein Kasten liegt in einem anderen
status: entschieden
datum: 2026-11-05
bereich: oberflaeche
betrifft:
  - components/hauptnavigation.tsx
  - components/handy.tsx
  - components/feedback.tsx
  - components/upload.tsx
  - components/anwendungsrahmen.tsx
  - components/start-uebersicht.tsx
  - components/objekt-ansicht.tsx
  - components/rechnungsmaske.tsx
  - components/seitenkopf.tsx
  - app/(anwendung)/dokumente/page.tsx
  - app/(anwendung)/dokumente/[id]/page.tsx
  - app/globals.css
  - app/layout.tsx
grundlage: []
verwandt: [0153, 0306, 0373, 0442, 0454]
ersetzt:
geprueft: entfaellt
---

## Kontext

Seit #1519 (2026-11-03) gibt es am Handy nur eine schlanke Fassung:
anmelden, die Zentrale, Objekte und Dokumente ansehen, Rechnungen
hochladen und pruefen. Die Bildschirme dafuer waren dieselben wie am
Computer, nur schmaler.

Eine Durchsicht am 2026-11-05 hat sie bei 375, 360 und 320 px gemessen und
gegen die Leitlinien junger Produktfirmen gehalten (Vercel, Linear, Stripe,
Ramp, Shopify Polaris; fuer harte Zahlen Apple und Android). Die
wichtigsten Befunde:

- Auf der Zentrale brachen Strassennamen mitten im Wort um, bei 360 px in
  72 px Breite („Finkelstra / sse 54“), bei 320 px in Silben.
- Die Dokumentliste war eine Tabelle. Die Namen endeten mit „…“, zwoelf
  Zeilen lauteten gleich „Betriebskostenabrechnung –…“, und die Tabelle war
  19 px breiter als ihre Karte.
- Der schwebende Feedback-Knopf verdeckte auf jeder Seite das Ende.
- Drei Bereiche lagen hinter einem Menueknopf, die Hauptaktion Hochladen
  nicht in der Navigation.
- Die Sperrseite sagte fuer alles „Diese Seite gibt es am Computer oder
  Tablet.“ und bot keinen Weg weiter.
- Kaesten lagen in Kaesten (Kacheln in der Karte, Hinweis in der Karte, das
  Blatt in der Karte) und nahmen zweimal Rand.
- Die Seitenueberschrift (36 px) belegte bei langen Namen bis zu fuenf
  Zeilen; grauer Kleintext hatte auf dem Seitengrund 4,3:1 Kontrast, unter
  dem Mindestmass von 4,5:1. Tippziele waren 19 bis 36 px hoch.

Lasse hat am 2026-11-05 ueber die Empfehlungen entschieden und waehrend des
Baus vier Dinge ergaenzt: kein Kasten in einem Kasten, die zwei grauen
Zeilen der Dokumentansicht deutlicher getrennt, „Weitere“ weg, und in der
Leiste Hochladen in der Mitte und Feedback dazu.

## Entscheidung

**Von Lasse entschieden (2026-11-05):**

1. **Leiste unten statt Menue.** Am Handy steht unten eine feste Leiste mit
   Zentrale, Objekte, Hochladen (Mitte, hervorgehoben), Dokumente und
   Feedback. Oben bleiben das Logo und ein Account-Zeichen mit Abmelden. Der
   schwebende Feedback-Knopf entfaellt dort.
2. **Hochladen mit zwei Knoepfen:** „Kamera“ (oeffnet die Kamera) und
   „Foto oder Datei wählen“ mit dem Zeichen fuer Hochladen, statt der Flaeche
   zum Ziehen. Am Handy ohne den Satz „Laden Sie die Rechnung hoch oder
   tragen Sie sie selbst ein.“ und in einem kleineren Kasten.
3. **Die Sperre nennt den Bereich** und hat einen Knopf „Zur Zentrale“.
4. **Dokumentliste und Dokumentansicht am Handy neu, nur dort.** Die Liste
   zeigt Zeilen mit dem vollen Namen (hoechstens zwei Zeilen), darunter Art,
   Objekt und Datum, dann den Stand. Die Ansicht ist eine Leseansicht: die
   Eckdaten als Liste mit Linien dazwischen, das Dokument selbst, kein
   Umbenennen, keine Pruefkarte, kein „Weitere“. Computer und Tablet bleiben.
5. **Kein Kasten in einem Kasten am Handy.** Wo eine Karte nur Huelle um
   einen eigenen Kasten oder einen einzelnen Knopf ist, gibt sie Flaeche und
   Abstand ab (`.flach-am-handy`), etwa um „Rechnung hinzufügen“ auf der
   Zentrale; Kacheln haben dort keine eigene Flaeche.
6. **Schrift:** Inter bleibt. Die Seitenueberschrift unter 600 px 28 statt
   36 px; grauer Kleintext am Handy 70 statt 60 % Deckkraft (6:1).
7. **Kleine Fehler:** Kaltmiete auf der Zentrale unter dem Namen statt
   daneben; Platz unten fuer den Feedback-Knopf bzw. die Leiste; Betrag und
   EUR auf den Kacheln nicht getrennt; Tippziele am Handy 44 px; Objektkopf
   ohne den einzelnen Aktionsknopf; Rechnungsueberschrift am Handy
   hoechstens zwei Zeilen; Hinweis fuer Eingerichtete in der Einrichtung;
   keine gesperrte Seite, die kurz aufblitzt.
8. **Nicht:** Zeilen ohne Ziel bekommen keinen Zusatz „am Computer“.

**Von Claude festgelegt, zur Bestaetigung:**

- Der Wortlaut der Sperren: „Abrechnungen erstellen Sie am Computer oder
  Tablet.“, „Die Finanzen sehen Sie …“, „Die Einstellungen ändern Sie …“,
  „Die Hilfe lesen Sie …“, „Objekte legen Sie … an.“, „Das Objekt ändern Sie
  …“, „Das Dokument ändern Sie …“; sonst weiter der bisherige Satz. In der
  Einrichtung fuer Eingerichtete: „Die Einrichtung ändern Sie am Computer
  oder Tablet.“
- Die Beschriftungen der Leiste („Hochladen“, „Feedback“) und das Zeichen
  fuer Feedback (Sprechblase).
- Die Ueberschrift richtet sich nach der Breite (unter 600 px), nicht nach
  dem Geraet: es geht um Platz. Kontrast und Tippziele gelten nur am Handy.
- „Zur Zentrale“ fehlt auf der Sperre „ohne Objekt“ beim Hochladen: dort
  ist die Zentrale nicht der Ausweg.
- Ein Betrag bricht nur dort nicht um, wo es aufgefallen ist (Kacheln,
  Objektzeilen). Ein geschuetztes Leerzeichen in `betragEur` haette 252
  Erwartungen in Tests geaendert.

## Begründung

Am Handy wird geschaut und eingeworfen (#1519). Dafuer muss der Name eines
Hauses oder Dokuments ganz lesbar sein, die Hauptaktion in Daumenreichweite
stehen und jeder Tipp treffen. Material und Apple legen drei bis fuenf
gleichrangige Ziele in eine Leiste unten; Vercel und Linear tun es in ihren
Handyfassungen. Polaris macht aus einer Tabelle am Handy eine Liste.
Stripe und Ramp nennen, was nur im Web geht, statt eine leere Seite zu
zeigen.

Ein Kasten in einem Kasten kostet am Handy zweimal 16 px Rand von 375. Das
ist ein Zehntel der Breite fuer nichts.

Der Knopf „Zur Zentrale“ auf der Sperre widerspricht ADR 0373 nicht: dort
geht es um Umwege, nach denen man zurueckkehrt. Von einer Sperre gibt es
nichts, wohin man zurueckkehren wollte.

## Verworfene Alternativen

- **Weiter das Menue mit drei Punkten.** Ein Tipp mehr fuer jeden
  Bereichswechsel, und das Hochladen lag nicht darin.
- **„Mehr“ als vierter Punkt statt Feedback und Account oben.** Zur Wahl
  gestellt; Lasse hat Hochladen in der Mitte und Feedback in der Leiste
  gewaehlt.
- **Die Dokumentansicht fuer alle Groessen neu.** Groesser, und am Computer
  wird dort auch geprueft und geaendert.
- **Kleintext am Handy 14 statt 13 px.** Zur Wahl gestellt, nicht gewaehlt.

## Folgen

- Die Variante `handy:` (globals.css) gilt fuer jede Klasse, die nur am
  Handy etwas aendert; dieselbe Abfrage wie `HANDY` in components/handy.tsx.
- `viewportFit: "cover"` in app/layout.tsx: erst damit nennt
  `env(safe-area-inset-*)` die Home-Leiste. Inhalt und Kopfzeile halten im
  Querformat Abstand zur Kamera.
- Am Computer und Tablet aendert sich nur der Platz unten auf jeder Seite
  (72 px fuer den Feedback-Knopf).
- Geprueft in components/__tests__/handy-umbau-0468.test.ts.
- 2026-11-05: Nach einem weiteren Blick von Lasse: Auf der Zentrale am Handy
  trennt eine Linie die zwei Kacheln und eine die Kosten darunter, „Vermietete
  Einheiten“ steht zweizeilig wie die Gesamtkaltmiete. In jeder Objektkarte
  steht die Kaltmiete oben im Kopf; „Alles geprüft“ ist eine ruhige Zeile
  darunter statt der grossen Ueberschrift im Kopf (gilt auf allen Groessen).
  Die Listen der Objektseite tragen Linien zwischen den Zeilen, die Anschrift
  steht im Kopf nur einmal, und eine neue Seite beginnt oben.
- 2026-11-06: Die Leseansicht am Handy (Punkt 4) zeigt keine gelesenen
  Angaben, nur Eckdaten und das Dokument. Regel 9 (ADR 0306) betrifft sie
  deshalb nicht; die Angaben mit Haken und Stift stehen am Computer und
  Tablet wie bisher (Nico in #1575). Der Platz unten (`--unten-frei`) gilt
  auf allen Größen: am Computer und Tablet hält er den schwebenden
  Feedback-Knopf von der letzten Zeile fern.
- 2026-11-06: Von Nico gebaut, von Lasse angesehen und behalten: die Leiste
  unten schwebt als runde Kapsel mit Abstand zum Rand, der aktive Punkt in
  einer hellen Fläche, „Hochladen“ ohne eigene Pille. Die Kopfzeile hat am
  Handy keinen eigenen Grund, das Account-Zeichen steht in einem runden
  Kreis, und sie scrollt mit der Seite weg (Lasse: sonst lag das Logo über
  dem Text). „Ich gebe die Rechnung selbst ein“ steht am Handy nicht mehr
  (#1519). In „Gelesen, zu prüfen“ steht „Prüfen“ am Handy in jeder Zeile
  am rechten Rand und ist 36 px hoch wie „Alle … prüfen“.

## Offene Punkte

- Am echten iPhone pruefen: die Leiste ueber der Home-Leiste, die Kamera
  ueber „Kamera“, das Querformat.
- Ob die Unterzeile der Dokumentzeilen das Objekt nennen soll, wenn es schon
  im Namen steht.
