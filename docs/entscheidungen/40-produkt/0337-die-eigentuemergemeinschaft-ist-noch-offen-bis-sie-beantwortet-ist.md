---
id: 0337
titel: Ob ein Haus zu einer Eigentümergemeinschaft gehört, ist „noch offen“, bis der Vermieter es sagt; gefragt wird nicht beim Vertrag, sondern bei der Abrechnung, und vorgeschlagen nur aus einer Hausgeldabrechnung
status: entschieden
datum: 2026-10-10
bereich: produkt
betrifft:
  - lib/modell.ts
  - lib/server/stammdaten.ts
  - lib/server/uebernahme.ts
  - lib/server/abrechnung.ts
  - lib/rueckfragen.ts
  - lib/server/rueckfragen.ts
  - lib/vertrag.ts
grundlage:
verwandt: [0149, 0166, 0183, 0288, 0297, 0300, 0327]
ersetzt:
geprueft: entfaellt
---

## Kontext

Beim Prüfen eines Mietvertrags fragt die Software, wenn der Vertrag ein neues
Haus anlegt, ob es zu einer Eigentümergemeinschaft gehört: auf der Prüfseite
als Kästchen, in der Kurzabfrage als Folgefrage nach „neu anlegen“ (ADR 0297).
Ohne Blick auf die Prüfseite ist „nein“ die Vorgabe. In der Datenbank kennt
die Angabe nur ja und nein.

Lasse im Lauf vom 2026-10-08 (Notiz 13, Issue #914): „Brauchen wir überhaupt
den Knopf […] in dem Vertrag? […] das [ist] aus den Weg-Abrechnungen des
Hausverwalters ersichtlich […]. Beziehungsweise sollte man erst abgefragt
werden, wenn man die Betriebskostenabrechnung anfängt, falls man es nicht aus
den anderen Dokumenten ablesen kann.“

Das Thema kam zum vierten Mal. ADR 0149 (Punkt 4) hat die Frage ins
Onboarding geholt, ADR 0166 und ADR 0183 haben das Kästchen ausdrücklich
behalten, ADR 0297 hat die Folgefrage gebaut. Das Argument war jedes Mal
dasselbe: ein stiller Vorgabewert ist schlimmer als ein fehlender. Ein dritter
Zustand „noch offen“ beantwortet dieses Argument, ohne die Frage in den
Vertrag zu stellen.

Der Lauf zeigt außerdem, dass das Vertragskreuz „Es handelt sich um eine
Eigentumswohnung“ in beide Richtungen irrt: in Haus A ist es in einem von fünf
Verträgen gesetzt, und Haus A ist keine Eigentümergemeinschaft; in Haus C
fehlt es, und Haus C ist eine.

Lasse hat am 2026-10-09 Weg 1 gewählt („weg 1“): Kästchen aus der
Vertragsprüfung, Haus „noch offen“, Hausgeldabrechnung als Vorschlag,
spätestens bei der ersten Abrechnung fragen. Am 2026-10-10 hat er die
Einzelheiten entschieden (Fragen 10 bis 13 der Runde zu Bündel B).

## Entscheidung

**1. Die Angabe kennt drei Zustände: ja, nein, noch offen.** Fehlt sie, heißt
das „noch offen“ und nie „nein“. Ein neues Haus entsteht mit „noch offen“,
gleich auf welchem Weg.

**2. Die Vertragsprüfung fragt nicht danach.** Das Kästchen auf der
Prüfseite und die Folgefrage der Kurzabfrage aus ADR 0297 entfallen. Das
ersetzt ADR 0149, Punkt 4, und die Aussagen in ADR 0166 („Die
Eigentümergemeinschaft bleibt stehen“) und ADR 0183 („Das Kästchen zur
Eigentümergemeinschaft bleibt“).

**3. Vorgeschlagen wird nur aus einer Hausgeldabrechnung.** Liegt für das
Haus eine Hausgeldabrechnung, schlägt der Server „ja“ vor und nennt sie als
Grund. Er trägt nichts ein. Das Kreuz „Eigentumswohnung“ im Mietvertrag wird
nicht genutzt, auch nicht als Vorschlag. Aus dem Fehlen einer
Hausgeldabrechnung folgt nichts (wie ADR 0149, Punkt 6, für das
Messdienstblatt).

**4. Gefragt wird bei der Abrechnung, und die Frage hält sie nicht an.**
Solange die Angabe „noch offen“ ist, steht die Frage in jeder Abrechnung des
Hauses, mit dem Vorschlag, wenn es einen gibt. Die Abrechnung lässt sich ohne
Antwort erstellen. Am Haus kann der Vermieter die Angabe jederzeit setzen.

**5. „Noch offen“ verlangt keine Miteigentumsanteile.** Wie bei „nein“ stehen
sie nicht unter den offenen Punkten des Hauses. Die Abrechnung fragt nach
ihnen ohnehin, sobald eine Kostenzeile nach Miteigentumsanteilen verteilt
wird (ADR 0300).

**6. Im Bestand wird jedes „nein“ zu „noch offen“, jedes „ja“ bleibt.** Ein
bewusstes „nein“ lässt sich von der Vorgabe nicht unterscheiden; ein „ja“
hat immer jemand gesetzt.

**7. Gerechnet wird daraus nichts**, wie bisher. Ob und wie eine
Eigentümergemeinschaft die Heizkostenabrechnung ändert, ist Rechtsfrage und
ungeprüft (ADR 0149).

## Begründung

Die Antwort steht nicht im Mietvertrag, sondern in den Papieren der
Hausverwaltung. Sie im Vertrag zu fragen, zwingt den Vermieter, zu raten oder
„nein“ stehen zu lassen, in einem Schritt, in dem er noch nicht weiß, wofür
sie gebraucht wird.

Die Abrechnung hält nicht an (Lasse zu Frage 10), weil sie mit der Angabe
nichts rechnet. Sie entscheidet heute nur, ob am Haus Miteigentumsanteile als
fehlend gelten, und nach denen fragt die Abrechnung selbst, wo sie sie
braucht. Ein Halt hielte den Vermieter auf, ohne dass sich eine Zahl ändert;
ADR 0318 lässt nur anhalten, was zum Abrechnen fehlt.

Die Hausgeldabrechnung ist der einzige Vorschlag, weil es sie nur in einer
Eigentümergemeinschaft gibt. Das Vertragskreuz hat im Lauf zweimal von vier
Häusern falsch gelegen.

## Verworfene Alternativen

**Das Kästchen lassen** (Weg 2). Dreimal so entschieden, jedes Mal mit dem
Argument gegen einen stillen Vorgabewert. „Noch offen“ ist keiner.

**Die Abrechnung anhalten, bis die Frage beantwortet ist.** So war Weg 1 am
2026-10-09 formuliert („spätestens bei der ersten Abrechnung fragen“). Am
2026-10-10 verworfen, weil die Abrechnung damit nichts rechnet (siehe
Begründung).

**Das Vertragskreuz als schwachen Vorschlag nehmen.** Es irrt in beide
Richtungen, und mit dem Kästchen verschwindet auch der Ort, an dem es stünde.

**Den Bestand unverändert lassen.** Dann bliebe jedes stille „nein“ aus der
Vorgabe stehen, also genau das, was der Testfall verbietet (Ablauf 7: „ein
stilles ‚nein‘ als Vorgabe“).

## Folgen

- `objekt.ist_weg` braucht den dritten Zustand und eine Migration, die jedes
  `false` in diesen Zustand setzt.
- Kein Lesen darf einen leeren Wert zu „nein“ machen; das betrifft jede
  Stelle, die den Wert heute mit `Boolean()` oder `?? false` liest.
- Die Rückfrage `rueckfrage_weg` entfällt samt ihrem Satz. Die Sammlung der
  Meldungen (Meldungsdurchsicht) streicht ihn.
- Die Prüfseite verliert das Kästchen, das Haus bekommt die Anzeige „noch
  offen“, die Abrechnung die Frage. Das ist Aufgabe der Oberfläche; neue
  Sätze sind Platzhalter, ihr Wortlaut ist offen.
- 2026-10-10: Gebaut mit Migration 0109. Die Frage bei der Abrechnung ist der
  Hinweis `eigentuemergemeinschaft_offen` unter `hinweise_abrechnung`, mit der
  Hausgeldabrechnung als `beleg_id`; beantwortet über
  `PUT /api/objekte/[id]/eigentuemergemeinschaft`. Am Haus steht der Vorschlag
  als `ist_weg_vorschlag`. Ein Haus, das aus einem Vertrag entsteht, ist offen,
  auch wenn die Prüfseite noch ein Nein schickt; ein Ja bleibt. Das
  Objektformular schreibt, was es schickt, auch ein Nein.

## Offene Punkte

- 2026-10-10: Ob eine Hausgeldabrechnung die Angabe still auf „ja“ setzen
  darf, statt sie nur vorzuschlagen. Entschieden ist der Vorschlag (Lasse,
  2026-10-09); ein Beleg, den es nur in einer Eigentümergemeinschaft gibt,
  wäre nach AGENTS.md, Regel 9, auch eintragbar.
