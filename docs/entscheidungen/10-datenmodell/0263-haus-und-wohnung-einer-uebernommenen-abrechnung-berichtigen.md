---
id: 0263
titel: Haus und Wohnung einer übernommenen eigenen Abrechnung lassen sich berichtigen; die Verteilungsregeln aus dem Blatt fallen beim alten Haus weg, und dessen nächste Abrechnung sagt es
status: entschieden
datum: 2026-10-02
bereich: datenmodell
betrifft:
  - lib/server/eigene-abrechnung.ts
  - lib/server/belege.ts
  - lib/server/pruefung.ts
  - lib/vertrag.ts
  - app/api/belege/[id]/abrechnung-uebernahme/route.ts
grundlage: []
verwandt: [0097, 0173, 0216, 0240, 0254]
ersetzt:
geprueft: entfaellt
---

## Kontext

Im Testlauf der Einrichtung vom 2026-10-01 hat Lasse eine alte
Betriebskostenabrechnung von Haus B übernommen und dabei Haus A gewählt
(Issue #570, Notiz 22). Danach ließ sich weder das Haus noch die Wohnung
ändern. Eine zweite Übernahme weist der Server ab, und die Berichtigung aus
ADR 0240 kennt nur Werte: Zeitraum, Vorauszahlungen, Saldo und Beträge. Die
Zuordnung wurde von Hand in der Datenbank berichtigt.

An einer übernommenen Abrechnung hängt zweierlei, das zum Haus gehört:

1. **Die Vorbelegung der Schlüssel** (ADR 0254). Sie liest bei jeder Abfrage,
   welche alten Abrechnungen zu welchem Haus gehören. Sie folgt einer
   geänderten Zuordnung von selbst.
2. **Die bestätigte Umlagepraxis** (ADR 0097, ADR 0216). Bestätigt der
   Vermieter die Umlage eines Hauses, entsteht je Kostenart eine Zeile in
   `umlagepraxis` mit dem Blatt als Quelle (`quelle_beleg_id`). Das ist seine
   Aussage über dieses Haus. Sie folgt einer geänderten Zuordnung nicht.

Lasse hat am 2026-10-02 entschieden:

- Der Weg ist ein Berichtigen wie bei ADR 0240. Die bestätigte Karte wird
  wieder geöffnet, er ändert gezielt eine oder zwei Angaben und schickt sie ab.
  Die Übernahme wird dafür nicht zurückgenommen.
- Die Verteilungsregeln, die aus dem Blatt kamen, fallen beim alten Haus weg.
  Bei der nächsten Betriebskostenabrechnung des alten Hauses wird gesagt, dass
  das geändert wurde und die Verteilerschlüssel deshalb neu zu vergeben sind.

## Entscheidung

**Haus und Wohnung einer übernommenen eigenen Abrechnung sind berichtigbar,
auf demselben Weg wie ihre Werte (ADR 0240). Wechselt das Haus, fallen beim
alten Haus die Zeilen der Umlagepraxis weg, deren Quelle dieses Blatt ist. Der
Wegfall wird festgehalten, und die nächste Betriebskostenabrechnung des alten
Hauses nennt ihn mit der Bitte, die Verteilerschlüssel neu festzulegen.**

Im Einzelnen:

1. **Berichtigbar sind** das Haus (`objekt_id`) und die Wohnung
   (`einheit_id`), zusätzlich zu den Werten aus ADR 0240, Punkt 1, und in
   derselben Anfrage.
2. **Wechselt das Haus, wird die Wohnung mitgenannt.** Sie muss eine Wohnung
   des neuen Hauses sein. Hatte das Blatt keine Wohnung, darf sie leer
   bleiben. Eine Wohnung des alten Hauses am neuen Haus weist der Server ab.
3. **Die Datei zieht mit**, mit allen angehängten Seiten, wie beim Zuordnen
   eines Belegs (`ordneBelegZu`). Pfad und Spalte sagen dasselbe.
4. **Beim alten Haus fallen die Zeilen der Umlagepraxis weg, deren Quelle
   dieses Blatt ist.** Andere Zeilen des alten Hauses bleiben, auch wenn sie
   dieselbe Kostenart betreffen.
5. **Der Wegfall wird festgehalten**: je Haus, Kostenart, Schlüssel, Blatt und
   Zeitpunkt, mit dem neuen Haus als Grund. Die Abrechnungsprüfung des alten
   Hauses nennt ihn als Hinweis, etwa: „Die Verteilung für Grundsteuer und
   Müllbeseitigung wurde zurückgesetzt, weil die Abrechnung vom 17.08.2026
   jetzt zu Haus B gehört. Bitte legen Sie die Verteilerschlüssel neu fest.“
   Der Hinweis steht, bis für das alte Haus eine Betriebskostenabrechnung
   über den Entwurf hinaus ist, oder bis für jede genannte Kostenart wieder
   eine Praxis besteht.
6. **Beim neuen Haus entsteht nichts von selbst.** Das Blatt belegt dort die
   Schlüssel vor (ADR 0254) und kommt in die Umlage zur Bestätigung, wie jedes
   Blatt dieses Hauses (ADR 0216).
7. **Was schon festgehalten ist, bleibt.** Eine Betriebskostenabrechnung des
   alten Hauses, die über den Entwurf hinaus ist, behält ihren Stand
   (ADR 0054). Ein Rechenstand ist ein Schnappschuss.
8. **Eine Berichtigung bestätigt nichts** (ADR 0240, Punkt 3), und der
   Feldabgleich hält Haus und Wohnung wie jedes andere geänderte Feld fest
   (Punkt 4). Ein falsch gewähltes Haus ist ein Messwert über die Zuordnung.
9. **Fiele das Blatt am neuen Haus mit einer anderen Abrechnung derselben
   Wohnung und desselben Zeitraums zusammen**, wird abgewiesen (ADR 0240,
   Punkt 5).

## Begründung

**Ein falscher Klick soll nicht die ganze Prüfung kosten.** Mit dem
Zurücknehmen und neu Übernehmen ginge der Vermieter jedes Feld noch einmal
durch, um eines zu ändern. ADR 0240 hat das für die Werte aus demselben Grund
verworfen.

**Die Regeln fallen weg, weil ihre Grundlage weggefallen ist.** Eine Praxis,
die aus dem Blatt eines anderen Hauses stammt, ist beim alten Haus schlicht
falsch. Stimmt sie zufällig, kostet der Wegfall eine Bestätigung. Stimmt sie
nicht, verhindert er eine Abrechnung mit falschem Schlüssel.

**Gesagt wird es dort, wo es wirkt.** Ohne Hinweis hielte die nächste
Abrechnung des alten Hauses an fehlenden Schlüsseln an (ADR 0254), und der
Vermieter wüsste nicht, warum Schlüssel fehlen, die er schon einmal bestätigt
hat. Der Hinweis nennt den Grund an der Stelle, an der er neu entscheiden muss.

**Festgehalten, weil die Löschung sonst spurlos wäre.** Nach dem Wegfall steht
in `umlagepraxis` nichts mehr. Aus dem, was fehlt, lässt sich nicht ablesen,
dass vorher etwas da war.

## Verworfene Alternativen

**Die Übernahme zurücknehmen und neu übernehmen.** Der heutige Weg, wenn es
einen Knopf dafür gäbe. Von Lasse am 2026-10-02 verworfen, siehe oben.

**Die Regeln beim alten Haus stehen lassen, mit einem Hinweis.** Von Lasse am
2026-10-02 verworfen. Ein übersehener Hinweis rechnet die nächste Abrechnung
mit einem fremden Schlüssel.

**Die Regeln zum neuen Haus mitnehmen.** Sie sind eine Aussage des Vermieters
über das alte Haus. Am neuen Haus hätte er sie nie bestätigt.

**Den Wegfall nur ins Protokoll schreiben.** Das Protokoll hält fest, was
geschah, und keine Abfrage des Produkts liest es. Ein Hinweis, der aus dem
Protokoll gelesen würde, hinge an einer Tabelle, die dafür nicht gemacht ist.

## Folgen

- Der Weg aus ADR 0240 (`PATCH /api/belege/[id]/abrechnung-uebernahme`) nimmt
  `objekt_id` und `einheit_id` an.
- Der Wegfall braucht eine Tabelle mit Zugriffsregel und Isolationstest, also
  eine Migration.
- Die Abrechnungsprüfung liest sie und nennt den Hinweis. Ihn anzuzeigen und
  die übernommene Karte wieder zu öffnen, ist ein Auftrag an die Oberfläche.
- 2026-10-16: Punkt 1 erweitert durch ADR 0391: „kein Objekt“ wird nicht mehr
  abgewiesen und legt die Abrechnung ins Archiv. Die Zeilen der Umlagepraxis
  aus diesem Blatt fallen nach Punkt 4 weg, und der Wegfall steht nach Punkt 5
  ohne neues Haus.

## Offene Punkte

- Ob derselbe Weg auch für einen übernommenen Mietvertrag gelten soll, dessen
  Haus falsch gewählt wurde, ist nicht entschieden.
