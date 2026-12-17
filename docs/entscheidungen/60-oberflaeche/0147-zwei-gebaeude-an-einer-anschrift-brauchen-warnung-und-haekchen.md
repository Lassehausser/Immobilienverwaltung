---
id: 0147
titel: Zwei Gebäude an einer Anschrift entstehen nur nach Warnung und leerem Häkchen, und der Server vergibt ihre Unterscheidungsnummer
status: entschieden
datum: 2026-09-21
bereich: oberflaeche
betrifft:
  - components/objektformular.tsx
  - components/pruefbildschirm.tsx
  - app/einrichtung/objekt/page.tsx
  - app/einrichtung/upload/objekte/page.tsx
grundlage: []
verwandt: [0021, 0045, 0094, 0117, 0128]
ersetzt:
geprueft: nein
---

## Kontext

Am 2026-09-14 ist nach der Testsitzung vom 13.09. festgelegt worden, dass zwei
Gebäude an derselben Anschrift zwei Zeilen in `objekt` sind — Vorderhaus und
Hinterhaus, Haus 7 und Haus 7a —, unterschieden durch eine Spalte
`anschrift_nr`, und angelegt „bewusst über ein Häkchen".

Geschrieben stand das nirgends. Issue #98 hat es am 2026-09-14 gemessen: keine
Entscheidung behandelt den Fall, und `anschrift_nr` kommt im ganzen Baum nicht
vor — nicht in `supabase/`, nicht in `lib/`, nicht in `app/`, nicht in
`components/`. Am 2026-09-21 nachgezählt: immer noch null Treffer. Der einzige
Ort, an dem die Festlegung lebte, war der Fließtext von Issue #86.

Drei Fragen lässt die Festlegung offen, und wer die Warnung baut, ohne sie zu
beantworten, entscheidet sie nebenbei:

**Wann erscheint die Warnung?** Beim Tippen trifft sie jeden, der eine zweite
Wohnung in dasselbe Haus setzt. Erst beim Abschicken kommt sie zu spät.

**Wer vergibt `anschrift_nr`?** Und was gilt für die Häuser, die es heute schon
gibt?

**Was heißt „bewusst"?** Nach ADR 0021 darf nichts vorbelegt sein, was eine
Entscheidung ist.

Der Anlass war das Gegenteil dieses Falls: eine Nutzerin hat vier identische
Häuser angelegt. Der Fehler dahinter lag am Speicherweg und ist mit Issue #89
behoben. Was bleibt, ist der echte Fall — zwei Gebäude, eine Anschrift — und er
sieht dem Fehler zum Verwechseln ähnlich.

## Entscheidung

Ein zweites Haus an einer Anschrift, die schon ein Haus trägt, entsteht nur,
nachdem der Vermieter eine Warnung gelesen und ein **leer vorbelegtes** Häkchen
gesetzt hat; die Unterscheidungsnummer `anschrift_nr` vergibt der Server beim
Anlegen, nie die Oberfläche, und sie wird dem Vermieter nirgends gezeigt.

Im Einzelnen:

**Die Warnung erscheint, sobald die Anschrift vollständig ist** — Straße,
Hausnummer und Postleitzahl ausgefüllt — und auf ein vorhandenes Haus passt.
Nicht bei jedem getippten Zeichen, und nicht erst beim Abschicken. Verglichen
wird getrimmt und ohne Rücksicht auf Groß- und Kleinschreibung, über dieselben
drei Felder, die schon der Objektvorschlag des Prüfbildschirms vergleicht.

**Ihr Wortlaut:**

> An dieser Anschrift steht bereits ein Haus: „{Bezeichnung des vorhandenen}".
> Zwei Häuser an einer Anschrift gibt es — Vorderhaus und Hinterhaus. Ist dies
> das zweite Gebäude, setzen Sie das Häkchen. Meinen Sie dasselbe Haus, gehen
> Sie zurück und wählen Sie es aus.

**Das Häkchen heißt** „Das ist ein zweites Gebäude an derselben Anschrift", ist
leer und bleibt leer, bis der Vermieter es setzt. Solange es nicht gesetzt ist,
führt der Weiterknopf nicht weiter.

**Die Regel gilt an jeder Stelle, an der ein Haus entsteht**, nicht nur im
Objektformular. Der Prüfbildschirm legt unter „Ein neues Haus" ebenfalls eines
an, und der Weg über die Übernahme ist der wahrscheinlichere: dort steht die
Anschrift schon getippt da, gelesen aus dem Vertrag.

**Die Bestätigung reist mit zum Server**, und ohne sie weist er ein zweites Haus
an derselben Anschrift ab. Eine Sperre, die nur im Browser sitzt, ist keine.

**Vorhandene Häuser tragen die 1.** Die Nummer ist nicht die Zahl der Gebäude
einer Anschrift, sondern die Stelle dieses Hauses darin, und sie ändert sich
nie — auch nicht, wenn das erste Haus später entfernt wird.

## Begründung

**Warum eine Warnung und keine Sperre.** Die Anschrift eindeutig zu machen wäre
der kürzere Weg und der falsche: er macht den echten Fall unmöglich, um einen
Fehler zu verhindern, der woanders entstand. Issue #89 hält das fest — „Die
Dubletten entstanden nicht daran, sondern am Speicherweg." Eine Sperre gegen
einen behobenen Fehler kostet nur noch.

**Warum die Warnung bei vollständiger Anschrift und nicht früher.** Wer
„Musterstraße 12" tippt, hat auf halbem Weg „Musterstraße 1" dastehen, und das
trifft womöglich ein vorhandenes Haus. Eine Warnung, die beim Tippen aufblitzt
und wieder verschwindet, erzieht dazu, sie zu übersehen. Wer bis zur
Postleitzahl gekommen ist, meint die Anschrift so.

**Warum nicht erst beim Abschicken.** Dann steht das ganze Formular schon
ausgefüllt da — Wohnungen, Heizung, Abrechnungsjahr. Wer an dieser Stelle
erfährt, dass er das falsche Haus angelegt hat, wirft Arbeit weg. Die Warnung
gehört an die Stelle, an der sie noch billig ist.

**Warum das Häkchen leer ist.** ADR 0021: eine Vorbelegung sieht aus wie eine
getroffene Entscheidung, und was getroffen aussieht, wird nicht mehr geprüft.
Der Nutzer hat es dort selbst benannt — „da vergisst man drüberzuschauen".
Genau dieselbe Überlegung steht in ADR 0128 hinter dem Verbrauchsanteil.

**Warum die Nummer vom Server kommt.** Sie ist eine Aussage über den Bestand,
und den kennt nur er. Vergäbe der Browser sie, bekämen zwei offene Fenster
dieselbe Zahl, und niemand merkte es — dasselbe stille Muster, an dem im
Repository schon die Migrationsnummern gelitten haben.

**Warum der Vermieter die Nummer nie sieht.** „Musterstraße 12a (2)" sagt ihm
nichts. Was die beiden Häuser unterscheidet, ist ihre Bezeichnung, und die
vergibt er selbst.

## Verworfene Alternativen

**Eindeutigkeitszwang auf Straße, Hausnummer und Postleitzahl.** Der
naheliegende Weg. Er verbietet den Fall, statt ihn zu führen, und er hätte die
Dubletten aus der Testsitzung nicht verhindert — sie entstanden am Speicherweg
und sind dort behoben (Issue #89).

**Das Häkchen vorangekreuzt, damit der Fall reibungslos geht.** Widerspricht
ADR 0021 unmittelbar. Ein vorangekreuztes Häkchen ist keine Aussage des
Vermieters, sondern eine der Oberfläche.

**Die Warnung während des Tippens.** Trifft jeden, dessen Anschrift mit einer
vorhandenen beginnt, und verschwindet beim nächsten Zeichen wieder.

**Die Nummer im Browser vergeben und mitschicken.** Spart einen Zählschritt am
Server und handelt sich zwei Fenster mit derselben Zahl ein.

**Gar keine Nummer, sondern die Bezeichnung als Unterscheidung.** Sie ist frei
und darf zweimal gleich lauten; darauf lässt sich nichts stützen, was ein
Dokument später einem Gebäude zuordnen soll.

**Ein zweites Gebäude als Einheit des ersten Hauses führen.** Spart die Spalte
und macht jede Abrechnung falsch: zwei Gebäude haben getrennte Heizungen,
getrennte Baujahre und getrennte Gesamtflächen.

## Folgen

- Die Oberfläche bekommt Warnung und Häkchen an beiden Stellen, an denen ein
  Haus entsteht: `components/objektformular.tsx` und der Abschnitt „Ein neues
  Haus" in `components/pruefbildschirm.tsx`.
- Der Vergleich der Anschrift liegt in der Oberfläche und rechnet nicht — er
  sieht nach, ob eine Zeichenfolge schon dasteht. Das ist keine Fachlogik und
  fällt nicht unter Regel 3.
- Schema und Server sind fremdes Eigentum: die Spalte `anschrift_nr`, die
  Vergabe beim Anlegen, der Vorbelegungswert 1 für vorhandene Zeilen und die
  Abweisung ohne Bestätigung gehören in ein Issue nach `aenderungswunsch.md`,
  nicht in denselben Zweig.
- Solange die Spalte fehlt, wirkt die Oberflächenhälfte allein: sie verhindert
  die versehentliche Dublette und lässt die gewollte zu. Was fehlt, ist die
  Unterscheidbarkeit danach.
- Issue #86 wird damit baubar. Sein erster Teil — die Rückfrage, welches
  Gebäude ein gelesenes Dokument meint — setzt genau diese Entscheidung voraus.

## Offene Punkte

- 2026-09-21: Was gilt, wenn ein Dokument für **mehrere** Gebäude einer
  Anschrift gilt — Grundsteuer, Gebäudeversicherung, Fernwärme über beide
  Häuser. Das ist der zweite Teil von Issue #86, braucht eine
  Verknüpfungstabelle anstelle von `beleg.objekt_id` und einen Schlüssel für
  die Aufteilung. Eigene Entscheidung, hier nicht getroffen.
- 2026-09-21: Ob ein drittes und viertes Gebäude an derselben Anschrift
  dieselbe Warnung bekommen oder eine, die die vorhandenen aufzählt. Bis
  jemand drei hat, ist die Frage nicht zu beantworten.
- 2026-09-21: Ob die Warnung auch erscheint, wenn der Vermieter die Anschrift
  eines **vorhandenen** Hauses nachträglich auf die eines anderen ändert. Der
  Fall ist seltener und der Weg dorthin ein anderer. Die Oberflächenhälfte vom
  selben Tag fragt ausdrücklich **nur** bei einem neuen Haus.
- 2026-09-21, beim Bauen gemessen: der Vergleich ist buchstäblich. „Musterstrasse"
  neben „Musterstraße" und „Musterstr. 12" neben „Musterstraße 12" schlagen
  **nicht** an, obwohl es dieselbe Anschrift ist. Die Warnung ist damit kein
  Netz, sondern ein Zaun gegen das offensichtliche Versehen. Ein ß-Ausgleich
  oder eine Abkürzungsliste wäre eine eigene Entscheidung; beides fängt seinen
  Teil und erfindet dafür Treffer, wo keine sind.
- 2026-09-21: Der Ort geht nicht in den Vergleich ein. Er folgt der
  Postleitzahl, und zwei Schreibweisen desselben Ortsteils würden sonst zwei
  Anschriften daraus machen.
