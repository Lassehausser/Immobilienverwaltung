---
id: 0480
titel: Ein Mietantrag ist kein Mietvertrag und ein Preisschreiben des Versorgers keine Mietanpassung; die Art jedes Dokuments lässt sich auf seiner Seite ändern, und ein Dokument ohne Wirkung kann beim Mietverhältnis liegen
status: entschieden
datum: 2026-11-09
bereich: fachlogik
betrifft:
  - lib/beleg/einordnung-schema.json
  - lib/beleg/rechnung-schema.json
  - lib/beleg/art.ts
  - lib/beleg/pruefung.ts
  - lib/server/ablage.ts
  - app/api/belege/[id]/ablage/route.ts
  - supabase/migrations/0154_dokument_beim_mietverhaeltnis.sql
  - app/(anwendung)/dokumente/[id]/page.tsx
  - components/pruefbildschirm.tsx
  - components/artwahl.tsx
  - components/ablage-mietverhaeltnis.tsx
grundlage: []
verwandt: [0040, 0073, 0213, 0234, 0321, 0417]
ersetzt:
geprueft: entfaellt
---

## Kontext

Issue #1609, Testlauf „Objekt anlegen“ vom 2026-11-09, Notizen 12 und 13 und
die Befunde B-V5 und B5.

- **Mietantrag.** Das Textmodell schrieb in seiner Begründung selbst „Das
  Dokument ist ein Mietantrag“ und wählte `mietvertrag`; die Lesung vermerkte,
  es handle sich nicht um einen unterzeichneten Mietvertrag. Die Beschreibung
  der Art in `einordnung-schema.json` hat bei `mietvertrag` kein „NICHT“, wie
  es `mietanpassung` und `hausgeldabrechnung` haben, und keine Regel hielt
  die Anmerkung gegen die Art. Lasse: „Das ist ein anderes Dokument und
  eigentlich irrelevant … ich will es ablegen, ohne dass daraus eine Info
  übernommen wird.“ Sein Ausweg war, die Datei zu entfernen.
- **Versorgerschreiben.** Ein Strompreisschreiben stand als Mietanpassung da;
  die Lesung selbst sagte „sonstiges“, „Strompreisanpassung, nicht eine
  Mietanpassung“. Daraus wurde nur der leichte Hinweis aus ADR 0321, und das
  Schreiben lag als offene Mietanpassung ohne Objekt.
- **Art nicht änderbar.** Die Wahl der Art gab es auf der Seite eines
  Dokuments nur bei Abrechnungen, auf der Vertragsprüfung nur, wenn die Art
  nicht Mietvertrag war. Ein als Vertrag gelesenes Dokument ließ sich nicht
  umeinordnen und nicht „nur ablegen“.

Lasse am 2026-11-09: Frage 19 (Mietantrag und Selbstauskunft vom Vertrag
unterscheiden, „nur ablegen“ auch für Verträge) „ja“; Antwort 7 (Mietantrag
zurückholen und ablegen) „ja“; Antwort 8 (Strompreisbrief als
Informationsblatt) „ja“. Der Sollwert des Testfalls: der Mietantrag „nur
abgelegt beim Mietverhältnis, nichts übernommen, kein zweites
Mietverhältnis“; das Strompreisschreiben „keine offene Mietanpassung“.

Die Einzelheiten der Punkte unten hat Claude getroffen. **Von Claude
getroffen, zur Bestätigung durch Lasse.**

## Entscheidung

1. **Die Beschreibung der Arten grenzt ab.** Bei `mietvertrag`: NICHT ein
   Mietantrag, eine Mieterselbstauskunft, ein Exposé oder Unterlagen eines
   Maklers, auch wenn Miete, Wohnung und Namen daraufstehen (das ist
   `sonstiges`). Bei `mietanpassung`: NICHT ein Preisschreiben eines
   Versorgers zu Strom, Gas, Wasser oder Fernwärme (das ist
   `informationsblatt`). Wörtlich gleich in `einordnung-schema.json` und
   `rechnung-schema.json`, wie bisher.
2. **Die Regel nach dem Textmodell grenzt dieselben Fälle ab** (zu ADR 0321,
   Punkt 2). Sagt das Textmodell `mietanpassung` und ist der Absender nach
   seiner Antwort ein Versorger oder Dienstleister, ein Messdienst, eine
   Behörde, eine Versicherung oder eine Bank, ist es ein `informationsblatt`:
   eine Mietanpassung schreibt der Vermieter. Sagt es `mietvertrag` oder
   `mietanpassung` und benennt seine eigene Begründung das Dokument als
   Mietantrag, Selbstauskunft oder Exposé oder verneint die Art („kein
   Mietvertrag“, „nicht um einen … Mietvertrag“, „keine Mietanpassung“), ist
   es `sonstiges`. Das Modell erkennt, der Code entscheidet.
3. **Verneint der Fragebogen die Art, ist sie unklar.** Sagt das Feld
   `dokumentart` des Fragebogens von Vertrag oder Anpassung `sonstiges` und
   nennt seine Anmerkung ein anderes Dokument oder verneint die Art wie in
   Punkt 2, ist der Hinweis aus ADR 0321 schwer: das Dokument ist nicht durchweg
   klar gelesen und wird nicht ohne Blick übernommen. Die Art bleibt, bis der
   Vermieter sie ändert.
4. **Die Art jedes Dokuments lässt sich auf seiner Seite ändern**, solange aus
   ihm nichts übernommen ist, über die Bestätigung aus ADR 0234. Ebenso auf
   der Vertragsprüfung, auch wenn die Art Mietvertrag ist.
5. **„Nur ablegen“ für ein als Vertrag oder Anpassung gelesenes Dokument**
   bestätigt es als `sonstiges`: nichts wird übernommen, kein Mietverhältnis
   und keine Stufe entsteht, und das Dokument steht als abgelegt zum
   Nachsehen.
6. **Ein Dokument ohne Wirkung kann beim Mietverhältnis liegen**
   (`beleg.mietverhaeltnis_id`, Migration 0154). Der Vermieter wählt das
   Mietverhältnis; das Dokument gehört dann auch zu dessen Objekt. Nur für
   ein Dokument, dessen geltende Art nichts übernimmt, und nur, solange aus
   ihm nichts übernommen ist. Die Zugriffsregel prüft den Verweis wie jeden
   anderen (ADR 0192, Punkt 4).

## Begründung

Der teure Fehler ist ein Dokument, das als Vertrag oder Anpassung Daten
anlegt, die es nie gab. Der billige ist ein Dokument, das als abgelegt steht
und mit einem Klick umeinzuordnen ist. Punkt 2 trifft nur, was das Textmodell
selbst gesagt hat; eine Mietanpassung von einem Versorger gibt es nicht.
Punkt 3 ändert keine Art von selbst, weil der Fragebogen nach ADR 0321 die Art
nicht mehr überschreibt; er sorgt nur dafür, dass hingesehen wird.

Ein Mietantrag ist für den Vermieter Teil der Akte eines Mietverhältnisses.
Beim Objekt allein fände er ihn unter Dutzenden Rechnungen nicht wieder.

## Verworfene Alternativen

- **Eine eigene Art „Mietantrag“.** Sie bräuchte eine Änderung an beiden
  Prüfregeln der Arten, an allen Fragebögen und Texten der Arten und hätte
  keine eigene Folge: abgelegt wird sie wie `sonstiges`.
- **Der Fragebogen überschreibt die Art wieder, wenn er `sonstiges` sagt.**
  Das war der Weg vor ADR 0321, und dort lag er an zwei Stellen falsch.
- **„Nur ablegen“ als früherer Vertrag (ADR 0213).** Ein früherer Vertrag ist
  ein echter Vertrag eines Vormieters, und das Archiv nennt ihn so; ein
  Mietantrag ist keiner.

## Folgen

- Der Wortlaut der Anweisung an das Textmodell ändert sich mit der
  Beschreibung der Arten (ADR 0321: „woertlich aus einordnung-schema.json“).
  Die Messung vom 2026-10-07 galt dem alten Wortlaut.
- Neue Route `PUT /api/belege/[id]/ablage` mit `{ mietverhaeltnis_id }`,
  null nimmt die Ablage zurück.
- Ein Dokument, das schon gelesen ist, behält seine Art; Punkt 2 greift beim
  nächsten Lesen, Punkt 3 an der Lesung, die schon da ist.
- 2026-11-09: Gebaut ist Punkt 3 weiter als beschrieben: die Anmerkung allein
  genügt, gleich was das Feld `dokumentart` sagt. Beim Mietantrag des Laufs
  stand die Verneinung in der Anmerkung, und welche Art das Feld nannte, ist
  nicht gesichert. Der Hinweis hat einen eigenen Satz („Beim Lesen stand,
  dass dieses Dokument kein Mietvertrag ist.“), weil der aus ADR 0321 von
  Kosten spricht.

## Offene Punkte

- Ob die Seite eines Mietverhältnisses seine abgelegten Dokumente zeigt, und
  ob der Server das Mietverhältnis zum Ablegen vorschlägt (aus den Namen des
  Dokuments). Beides nicht gebaut.
