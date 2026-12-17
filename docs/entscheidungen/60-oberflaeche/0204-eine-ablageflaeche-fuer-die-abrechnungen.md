---
id: 0204
titel: Die Abrechnungen kommen in eine Ablagefläche, das Haus erkennt der Server
status: entschieden
datum: 2026-09-24
bereich: oberflaeche
betrifft:
  - app/einrichtung/upload/abrechnung/page.tsx
  - components/upload.tsx
  - components/abrechnungspruefung.tsx
grundlage:
verwandt: [0065, 0078, 0080, 0097, 0098, 0137, 0198]
ersetzt:
geprueft: nein
---

## Kontext

Der Schritt „Letzte Betriebskostenabrechnung" zeigt **je Haus eine eigene
Ablagefläche**. Bei zwei Häusern stehen zwei Kästen untereinander, jeder mit
Anschrift und demselben Satz „Abrechnung hierher ziehen oder auswählen"; bei
fünf Häusern sind es fünf. Der Projektinhaber schickt am 2026-09-24 einen
Bildschirmabzug davon und schreibt: „es ist unnötig zwei screens für den Upload
der Abrechnung zu machen wir erkennen ja selber welche abrechnung zu welchem
haus gehören."

**Er hat recht, und die Software kann es schon.** Die Durchsicht am selben Tag:

- **Ein Beleg darf ohne Haus abgelegt werden.** `lib/server/belege.ts` legt ihn
  dann unter `{benutzer_id}/eingang/{beleg_id}` ab statt unter der
  Objektkennung. Der Weg ist da und wird von der Belegseite benutzt.
- **Der Server schlägt das Haus vor**, und zwar nur dann, wenn keines genannt
  wurde: `vorschlag_objekt` entsteht aus dem Text des Blattes
  (`vorschlagAusText`). Dahinter steht `lib/beleg/objektzuordnung.ts`, ADR 0065
  — ein Vergleich von Zeichenketten, kein Modell, mit einem `grund`, der als
  Satz an den Nutzer geht. Passen zwei Häuser, wird keines vorgeschlagen.
- **Der Prüfschritt kann das Haus schon wählen.** `components/abrechnungspruefung.tsx`
  führt `const hausId = objektId ?? vorschlag?.objekt_id ?? beleg.objekt_id`
  und sagt, wenn keines feststeht: „Bitte das Objekt wählen, zu dem diese
  Abrechnung gehört."

Die eine Stelle, an der die Kenntnis nicht genutzt wird, ist der Upload selbst.
Der Kommentar dort nennt den Grund: „Je Haus eine eigene Ablagefläche, weil die
Abrechnung zu genau einem Haus gehört." Das stimmt für die **Ablage**, nicht
für das **Hochladen**.

## Entscheidung

Der Schritt zeigt **eine** Ablagefläche für alle Häuser. Die Dateien gehen ohne
Objektkennung hoch; welches Haus gemeint ist, schlägt der Server vor, und
bestätigt wird es im Prüfschritt „Übernehmen", wo es ohnehin schon gewählt
werden kann.

Unter der Fläche steht je hochgeladener Abrechnung eine Zeile mit dem Haus, das
dazu erkannt wurde — oder mit dem Vermerk, dass es im nächsten Schritt zu
wählen ist. **Stillschweigend zugeordnet wird nichts**: dieselbe Linie wie bei
`Umgelegt` und ADR 0074.

Bei **einem** Haus ändert sich nichts Sichtbares — eine Fläche war es dort
schon; sie trägt dann nur keine Überschrift mehr.

## Begründung

Der Maßstab ist der aus ADR 0198: der Ablauf soll nichts verlangen, was die
Software selbst weiß. Das Haus zur Abrechnung weiß sie — sie fragt es heute
trotzdem, und zwar in Gestalt der Entscheidung, in welchen von fünf Kästen der
Vermieter zieht.

**Der Aufwand wächst mit dem Bestand, der Nutzen nicht.** Wer ein Haus hat,
merkt nichts. Wer fünf hat, sortiert fünf Dateien von Hand in fünf Kästen — und
das ist genau die Arbeit, die ADR 0065 abnehmen soll, dort ausdrücklich
begründet mit „wer zwei Häuser hat, ordnet jede Rechnung sonst von Hand zu".

**Warum die Zuordnung nicht still geschieht.** Ein falscher Vorschlag ist
schlechter als keiner — er sieht aus wie eine Antwort (ADR 0065). Deshalb steht
er unter der Fläche und wird im nächsten Schritt bestätigt, nicht im
Hintergrund angewendet.

## Verworfene Alternativen

**Die Flächen lassen und nur schöner stapeln.** Ändert die Arbeit nicht, nur
ihr Aussehen.

**Eine Fläche, und das Haus gleich beim Hochladen zuordnen.** Beim Hochladen
ist die Datei noch nicht gelesen; die Anschrift steht erst danach fest. Ein
Vorschlag vor der Lesung wäre geraten.

**Eine Fläche mit einer Auswahl daneben** („zu welchem Haus?"), die der
Vermieter vor dem Ziehen setzt. Das ist die heutige Entscheidung in einem
anderen Kleid, nur mit einem Klick mehr statt weniger.

**Auch die Mietverträge je Haus ablegen lassen.** Umgekehrte Richtung, nie
erwogen: Verträge gehen schon heute in eine gemeinsame Fläche, und aus ihnen
entsteht das Haus überhaupt erst.

## Folgen

- 2026-09-24: `standAusBelegen` in `components/upload.tsx` führt die
  Abrechnungen als `Record<objekt_id, Kennung[]>` und lässt Blätter ohne Haus
  fallen. Die Seite kann sich darauf nicht mehr stützen und nimmt stattdessen
  die Belege mit `station(b) === "betriebskostenabrechnung"` — dieselbe Quelle,
  aus der schon der Prüfschritt liest.
- 2026-09-24: Ein Blatt ohne Haus bleibt im Prüfschritt liegen, bis eines
  gewählt ist. Das ist schon so und wird jetzt der Normalfall statt der
  Ausnahme; der Satz dort muss das aushalten.
- 2026-09-24: Der Schritt verliert die Überschriften mit den Anschriften. Wer
  wissen will, welche Häuser es gibt, sieht sie im Schritt davor und am
  Abschluss.
- 2026-10-10: Die Zeile je hochgeladener Abrechnung unter der Fläche entfällt
  (ADR 0332, Issue #922, Notiz 36): vor dem Lesen stand dort bei jedem Blatt
  dasselbe. Das Haus wird im Prüfschritt vorgeschlagen und bestätigt;
  „Stillschweigend zugeordnet wird nichts“ gilt weiter.

## Offene Punkte

- 2026-09-24: Passen zwei Häuser auf dieselbe Anschrift, schlägt ADR 0065
  keines vor. Dann steht unter der Fläche „im nächsten Schritt zu wählen", und
  der Vermieter wählt dort. Ob das bei mehreren Blättern übersichtlich bleibt,
  ist nicht gemessen.
- 2026-09-24: Für die Rechnungen des laufenden Jahres stellte sich dieselbe
  Frage nicht mehr — der Schritt ist mit ADR 0198 entfallen. Auf der Belegseite
  gilt der Eingangsweg ohnehin.
