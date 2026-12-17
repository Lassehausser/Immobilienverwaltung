---
id: 0340
titel: Die Wohnungsnummer aus dem Vertrag und die Nummer des Messdienstes stehen getrennt an der Wohnung, die zweite mit der Firma, die sie vergeben hat; der Name der Wohnung trägt keine Nummer und nie die Erläuterung eines Vordrucks
status: entschieden
datum: 2026-10-10
bereich: datenmodell
betrifft:
  - lib/beleg/mietvertrag-schema.json
  - lib/beleg/messdienst-schema.json
  - lib/beleg/wiedererkennung.ts
  - lib/server/vertragsvorschlag.ts
  - lib/server/stammdaten.ts
grundlage: []
verwandt: [0294, 0301, 0324, 0339]
ersetzt:
geprueft: entfaellt
---

## Kontext

Im Lauf vom 2026-10-09 (Issue #927) hießen Wohnungen „20 DG rechts“ und „21 DG
Mitte rechts“: die Nummer vor der Lage stand im Namen. Eine weitere hieß wie
die Erläuterung unter dem Feld des Vordrucks: „nicht spezifiziert
(Vorderhaus, Seitenflügel, Queregebäude, Stockwerk, rechts, links, Mitte)“.

Beim Wiedererkennen trennt `ohneNutzernummer` eine solche Nummer schon ab
(#740, ADR 0324). Beim Anlegen nicht.

Die Nummer im Vertrag ist aber nicht die des Messdienstes. Nicos Verträge
tragen oben „Wohnung Nr: 09 EG rechts“: das ist die Wohnungsnummer des
Vermieters, die er auf seine Verträge druckt. Die Nummer des Messdienstes
(„Nutzer 04“, „5-DG rechts“) steht auf der Heizkostenabrechnung und wird von
der Messdienstfirma vergeben. Beide können gleich sein, müssen es aber nicht.
ADR 0301 lässt offen, ob ein Messdienst seine Nummer verlässlich nennt. ADR
0294, Punkt 4 lässt offen, wo gemerkte Zuordnungen stehen.

Lasse hat am 2026-10-10 entschieden: „die messdienstnummer irgendwo speichern
und auch welcher Messdienst also welche firma die nummer verteilt hat. Wenn
neuer messdienst dann neue nummer wahrscheinlich“. Auf die Rückfrage, dass die
Nummer im Vertrag die Wohnungsnummer des Vermieters ist und beide getrennt
geführt werden: „ja passt“.

## Entscheidung

1. **Die Wohnungsnummer des Vermieters** ist eine eigene Angabe an der
   Wohnung, Freitext, höchstens 20 Zeichen. Sie kommt aus dem Mietvertrag: eine
   Nummer vor der Lage („09 EG rechts“, „20 DG rechts“) oder ausdrücklich als
   Wohnungsnummer bezeichnet („Wohnung Nr. 09“). Beim Anlegen wird sie vom
   Namen getrennt: die Wohnung heißt „EG rechts“, die Nummer steht daneben.

2. **Die Nummer des Messdienstes** ist eine eigene Angabe an der Wohnung,
   zusammen mit dem Namen der Firma, die sie vergeben hat, und dem Dokument,
   aus dem sie stammt. Sie entsteht, wenn eine Messdienstabrechnung übernommen
   und ihre Zeile einer Wohnung zugeordnet wird. Eine Wohnung kann mehrere
   tragen, je Firma eine. Kommt eine neue Firma, kommt ihre Nummer dazu, und
   die alte bleibt mit ihrer Firma stehen.

3. **Der Name der Wohnung trägt die Lage**, ohne Nummer. Die Erläuterung
   unter einem Feld des Vordrucks ist nie sein Wert. Das gilt für jedes Feld,
   nicht nur für die Lage.

## Begründung

**Getrennt, weil die beiden Nummern verschiedene Herkunft haben.** Die
Wohnungsnummer vergibt der Vermieter, und sie bleibt. Die Nummer des
Messdienstes vergibt eine Firma, und sie wechselt mit der Firma. In einem Feld
zusammen wüsste niemand, welche gemeint ist.

**Mit der Firma**, weil eine Nummer ohne ihren Messdienst nichts sagt: „04“
bei der einen Firma ist eine andere Wohnung als „04“ bei der nächsten.

**Erst bei der Übernahme**, weil die Zuordnung einer Zeile zu einer Wohnung
eine Bestätigung des Vermieters ist. Eine bloß gelesene Nummer ist eine
Vermutung (ADR 0294, Punkt 4).

**Der Name ohne Nummer**, weil die Wiedererkennung die Nummer sonst bei jedem
Vergleich erst abtrennen muss. Und weil eine Wohnung, deren Name mit einer
Zahl beginnt, in jeder Liste falsch sortiert steht.

## Verworfene Alternativen

**Eine Nummer für beides.** Das war die erste Lesart von Lasses Antwort. Siehe
Kontext.

**Die Nummer im Namen lassen** und nur beim Vergleichen abtrennen, wie heute.
Das Wissen „Wohnung 09“ ginge nicht verloren, aber es stünde nur im Namen, und
nichts könnte danach fragen.

**Die Nummer des Messdienstes schon beim Lesen speichern.** Siehe
Begründung, „Erst bei der Übernahme“.

## Folgen

- Eine Migration: eine Spalte für die Wohnungsnummer an der Einheit und eine
  Tabelle für die Nummern der Messdienste je Einheit, mit Policy und
  Isolationstest im selben Commit (Regel 6).
- Der Vorschlag eines Vertrags trennt die Nummer mit derselben Regel wie
  `ohneNutzernummer` ab. Die Regel kommt an eine Stelle, die beide benutzen.
- Der Fragebogen der Messdienstabrechnung bekommt je Zeile ein eigenes Feld
  für die Nummer und für den Namen der Firma, falls er nicht schon im Feld des
  Lieferanten steht.
- Die Anzeige der beiden Nummern an der Wohnung ist Nicos Hälfte.
- 2026-10-12: **Punkt 2 gebaut**, Migration 0112 (`einheit_messdienstnummer`,
  je Wohnung und Firma eine). Die Nummer kommt beim Bestätigen einer
  Messdienstabrechnung aus der Bezeichnung der Zeile („5-DG rechts“,
  „Nutzer 04“), nach festen Regeln in `lib/messdienstnummer.ts`; die Firma
  ist der bestätigte Lieferant. Abweichend von der dritten Folge oben gibt es
  **kein eigenes Feld im Fragebogen**: die Bezeichnung trägt die Nummer schon
  (der Fragebogen verlangt dort die Lage oder die Nutzernummer), und ein
  zweites Feld wäre eine zweite Quelle für dieselbe Angabe. Bei einem
  Mieterwechsel gilt die Nummer des jüngsten Nutzers; eine ältere Abrechnung
  ersetzt keine jüngere. Die Vorbelegung gibt die Bezeichnung an jedem Betrag
  je Wohnung mit, der eine Nummer trägt; die Maske muss sie beim Bestätigen
  mitschicken, auch für eine Zeile, die der Vermieter selbst zuordnet.
- 2026-10-26: Punkt 3 gilt seit ADR 0421 auch an der Fundstelle der Lage,
  und „Einheit Nr.“ ist eine Wohnungsnummer wie „Wohnung Nr.“ (Issue #1317).

## Offene Punkte

- 2026-10-10: Ob die gespeicherte Nummer des Messdienstes eine spätere
  Abrechnung derselben Firma ohne Frage zuordnet (ADR 0294, Punkt 4; ADR 0301,
  offener Punkt). Gespeichert wird sie erst einmal als Wissen. Die
  Wiedererkennung benutzt sie noch nicht.
- 2026-10-10: Die Nummern aus Abrechnungen von vor dieser Entscheidung werden
  nicht nachgetragen.
