---
id: 0454
titel: Die Zentrale zeigt nach der Einrichtung zwei Blöcke, den Überblick über die Objekte und die To-dos
status: ersetzt
datum: 2026-11-03
bereich: oberflaeche
betrifft:
  - components/start-uebersicht.tsx
  - components/objekt-punkte.ts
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
verwandt: [0082, 0145, 0273, 0334, 0373, 0406]
ersetzt: 0233
geprueft: entfaellt
---

## Kontext

ADR 0233 hat die Zentrale nach der Einrichtung als Übersicht festgelegt:
Erfassen, Aufgaben, „Auf einen Blick“ mit Kennzahlen, Ausgaben, Termine,
Objekte und zuletzt Erfasstes, sieben Blöcke untereinander.

Im Testlauf vom 2026-11-02 hat der Projektinhaber die Zentrale seines
Testkontos angesehen und sie überladen genannt („jetzt ist es zu crowded“).
Belegt waren unter anderem: dieselbe Frist stand dreimal (Aufgabe,
„Nächste Abrechnung“, „Demnächst“), dieselbe Zahl zweimal (Kaltmiete des
Jahres und Cashflow, solange keine Kosten erfasst sind), die Farben folgten
zwei Regeln (Kreis grün für Einnahmen, Zahl grün für Einnahmen oder „gut“),
die Auswahl „Zu einem Objekt“ war ein Auswahlfeld, das navigierte, und das
Warndreieck an den Objekten zählte auch, was keine Abrechnung anhält, etwa
die fehlende Heizungsart.

Zwei Recherchen zu Startseiten seltener Nutzung (Finanz-Apps wie Copilot,
YNAB, Stripe, Oura; dazu Airbnb, Shopify, Things, Linear, Apple Home)
zeigten wiederkehrend: Handlungsbedarf oben und nur, wenn es ihn gibt;
langsame Jahreszahlen auf Unterseiten; Farbe nur für Zustand; Termine
entweder getrennt oder mit den Aufgaben vereint, nie doppelt.

Die Zentrale wurde daraufhin in einem Entwurf neu gebaut und Schritt für
Schritt mit dem Projektinhaber am Bildschirm abgestimmt (Testlauf, Notizen
4 bis 16, und die Antworten danach, wörtlich im Laufprotokoll).

## Entscheidung

**Nach der Einrichtung zeigt die Zentrale unter dem Gruß die Reihe mit den
drei Knöpfen und darunter zwei Blöcke: links den Überblick (drei Fünftel),
rechts die To-dos (zwei Fünftel). Auf dem Handy steht der Überblick zuerst.**

1. **Knöpfe.** „Rechnung hinzufügen“, „Abrechnung erstellen“, „Objekt
   anlegen“ als eine Reihe auf einer gemeinsamen Fläche, nach Platz
   umbrechend wie seit #1448. Die Auswahl „Zu einem Objekt“ entfällt; die
   Objekte stehen im Überblick.
2. **Überblick.** Er bleibt gleich groß, weil die Objekte sich selten ändern:
   - zwei Kacheln, „Kaltmiete im Monat“ und „Vermietete Einheiten“;
   - die Kosten im laufenden Abrechnungszeitraum jedes Objekts, als Summe und
     als Balken je Objekt, in einem eigenen Kasten. Er steht erst da, wenn
     die ersten Kosten erfasst sind. Die Beschriftung steht in der Einzahl,
     solange alle laufenden Zeiträume dieselben sind. Die Summe je Objekt
     liefert der Server; die Summe über die Objekte addiert der Kern
     (`summe` in `lib/abrechnung/geld.ts`, über `lib/rechnen.ts`);
   - die Objekte mit Einheiten, Leerstand und Kaltmiete. Der Punkt vor dem
     Objekt ist die Legende des Balkens und steht nur mit ihm.
3. **To-dos.** Die Überschrift heißt „To-dos“. Jedes To-do hat zwei
   Zeilen: den Titel ohne „steht an“, darunter die verbleibenden Tage als
   Marke (das Datum beim Überfahren) und die Objekte, höchstens zwei Zeilen
   und danach „und x weitere“. Rechts steht ein Pfeil statt des Wortes;
   „Beginnen“ oder „Fortsetzen“ erscheint beim Überfahren und für
   Vorlesehilfen. „Angefangen“ und „Noch nicht begonnen“ entfallen.
   Termine, die nicht schon ein To-do sind, stehen darunter als „Demnächst“
   im selben Aufbau. Ohne To-do steht „Nichts zu tun“ mit grünem Haken.
4. **Weggefallen** sind „Auf einen Blick“ (Cashflow, Nächste Abrechnung,
   Mieteingang, Mietzahlungen), „Ausgaben“ und „Zuletzt erfasst“. Cashflow
   und Ausgaben stehen in den Finanzen, das Zuletzt-Erfasste unter
   Dokumente, die Frist in den To-dos.
5. **Warndreieck und offene Punkte.** Am Objekt auf der Zentrale und als
   „Offene Punkte“ auf der Objektseite steht nur, was die nächste Abrechnung
   des Objekts anhält: die offenen Punkte des Servers (ADR 0273) und die
   unvollständigen Rechnungen, die der Server dort nicht schon nennt. Gleiche
   Punkte stehen als eine Zeile mit den Einheiten. Die Heizungsart, ein
   doppelter Einheitenname und eine leere Einheit zählen nicht; sie halten
   keine Abrechnung an (die Heizungsart liest weder der Rechenkern noch die
   Prüfung). Beide Seiten zählen nach derselben Funktion
   (`objektWarnungen`).
6. **Farbe heißt Zustand.** Die Marke eines To-dos ist grau, unter 30 Tagen
   bis zur Frist ocker, nach Ablauf rot; der Kreis davor färbt sich mit.
   Zahlen stehen schwarz; ocker nur „Vermietete Einheiten“ bei Leerstand.
   Grün steht nur am Haken von „Nichts zu tun“.
7. **Wort.** Der Knopf, der auf `/belege/neu` führt, heißt auf der Zentrale,
   unter Dokumente und im Rundgang „Rechnung hinzufügen“. Das Wort deckt
   Hochladen und Eingabe von Hand (ADR 0383).
8. **Seitenleiste.** Unter der Wortmarke steht kein Name mehr. Ein Account
   hat heute genau einen Absender; das Unternehmen gehört erst dorthin, wenn
   es mehrere gibt (#660).

## Begründung

Der Vermieter kommt selten und will in Sekunden wissen, ob etwas zu tun ist.
Das beantworten die To-dos; alles, was dieselbe Sache ein zweites Mal sagt,
nimmt dieser Antwort die Klarheit. Der Überblick links bleibt gleich groß,
die To-dos wechseln und können leer sein; stünden die To-dos links, wäre der
größere Teil der Seite oft leer (Projektinhaber, 2026-11-02).

Das Warndreieck verspricht „hier fehlt etwas“. Steht dort, was nichts
anhält, lernt der Vermieter, das Zeichen zu übergehen. Die Liste des Servers
ist dieselbe, die die Abrechnung prüft, und die Objektkarte zeigt sie schon
(#1168).

Die Summe über die Objekte ist eine Addition von Geldbeträgen und gehört
nach Regel 1 und dem Grundsatz „Die Oberfläche rechnet nie“ nicht in die
Oberfläche, sondern in den Kern.

## Verworfene Alternativen

- **Zeitleiste über zwölf Monate**, gesamt, je Objekt und je Einheit.
  Als Mockup gezeigt und verworfen: die Termine darauf haben für diese
  Seite zu wenig Bedeutung (Projektinhaber, 2026-11-02).
- **Jedes Objekt als Hausbild mit Fenstern je Einheit.** Verworfen, weil
  jede Immobilie anders ist.
- **Kuchendiagramm der Mieteinnahmen je Objekt.** Winkel liest das Auge
  schlecht, und die Kaltmiete steht schon in der Liste. Der Balken zeigt
  stattdessen die Kosten, die sich ändern.
- **Die Saison ordnet die Seite** (im Herbst die Abrechnungen nach oben).
  Verworfen zugunsten einer Seite, die immer gleich aussieht.
- **Kennzahlen per Monatsmail statt auf der Seite.** Verworfen.
- **To-dos links und groß.** Verworfen, siehe Begründung.
- **„Was Ihre Aufmerksamkeit braucht“** und die Vorschläge „Offen“, „Zu
  erledigen“, „Anstehend“, „Als Nächstes“, „Ihre Aufgaben“. Gewählt wurde
  „To-dos“.
- **„Rechnung hochladen“** als einziges Wort. Es schlösse die Eingabe von
  Hand aus.

## Folgen

- `components/start-uebersicht.tsx` ist neu aufgebaut; `objektWarnungen`
  in `components/objekt-punkte.ts` ist die eine Regel für Zentrale und
  Objektseite. Die Lückenkarten der Objektseite für Heizung, Einheitenname
  und erstes Mietverhältnis entfallen dort als offener Punkt.
- Der Test zu #1509 prüft jetzt, dass die Zentrale keine Zeile zu
  Mietzahlungen trägt.
- Für die Abstimmung gab es eine Musterseite mit erfundenen Daten
  (`/muster-zentrale`); sie liegt nur auf dem Entwurfszweig
  `entwurf-zentrale-2026-11-02` und geht nicht auf `main`.

## Offene Punkte

- Die Summe der Kosten über alle laufenden Zeiträume sollte der Server
  liefern; bis dahin addiert der Kern im Browser.
- Mit der Bankanbindung (#1509) wird neu entschieden, ob und wo der
  Mieteingang des Monats auf der Zentrale steht.
- „Erfassen“ steht für Rechnungen noch an rund 13 weiteren Stellen.
- Nicht Teil dieser Entscheidung, aber im selben Testlauf beschlossen:
  kürzere Animation des Tagesgrußes, Wochenrückblick ohne „Noch keine
  Rechnung erfasst“, Feedback-Knopf über offenen Fenstern benutzbar und neu
  gestaltet, Schnellknöpfe führen an die Stelle (#1510), Zustimmungsdatum
  bei alten Schreiben.
- Auf dem Handy steht der Überblick vor den To-dos; ob dort die To-dos
  zuerst kommen sollten, ist nicht entschieden.
