---
id: 0256
titel: Die Antwort des Vermieters auf einen Hinweis liegt am Dokument, je Widerspruch, und gilt nur für diesen
status: entschieden
datum: 2026-10-02
bereich: datenmodell
betrifft:
  - supabase/migrations/0076_hinweis_antworten.sql
  - lib/beleg/hinweisantworten.ts
  - lib/beleg/pruefung.ts
  - lib/server/hinweisantworten.ts
  - lib/server/vertragsvorschlag.ts
  - lib/server/wiedererkennung.ts
  - lib/server/protokoll.ts
  - lib/vertrag.ts
  - lib/database.types.ts
  - app/api/belege/[id]/hinweisantwort/route.ts
grundlage: []
verwandt: [0045, 0069, 0111, 0155, 0192, 0223, 0257]
ersetzt:
geprueft: entfaellt
---

## Kontext

ADR 0223 hat dem Vorschlag zu einem Mietvertrag drei Hinweise gegeben, die
nicht aus dem Blatt kommen, sondern aus dem Bestand und dem Profil: der Vertrag
nennt einen anderen Vermieter (`vertrag_anderer_vermieter`), der Mieter hat
schon ein laufendes Mietverhältnis (`vertrag_mieter_laeuft_schon`), im Objekt
gibt es schon eine Einheit dieser Lage (`vertrag_lage_vorhanden`).

Jeder dieser Hinweise stellt eine Frage, und auf jede gibt es eine Antwort, die
nichts ändert: „Ja, das ist ein früherer Eigentümer, der Mieter wohnt noch
dort“, „Ja, die Person hat wirklich zwei Verträge“, „Nein, das ist eine andere
Einheit“. Für diese Antworten gab es am Server keinen Ort. Die Oberfläche hat
die Antwort im Vermieter-Fenster deshalb im Browser abgelegt. In einem anderen
Browser, auf einem anderen Gerät oder nach dem Leeren des Speichers kam
dieselbe Frage wieder. Eine beantwortete Frage, die wiederkommt, wirkt wie ein
Fehler. Issue #589, gefunden am 2026-10-02 an einem echten Vertrag.

Nicos Vorgabe für die Oberfläche: Jeder Widerspruch zu eigenen Angaben bekommt
ein Fenster. Damit wird aus der einen Frage eine Gattung. Am selben Tag kam
mit Issue #590 eine vierte dazu: ob eine Zeile zur monatlichen Miete gehört
(ADR 0257). Lasse hat am 2026-10-02 entschieden, den Speicher allgemein zu
bauen und nicht nur für den Vermieter.

## Entscheidung

1. **Die Antwort liegt am Kopf des Dokuments**, in der Spalte
   `beleg.hinweis_antworten`. Das ist ein Objekt mit einem Eintrag je
   beantwortetem Hinweis, und jeder Eintrag trägt die Antwort und ihren
   Zeitpunkt.
2. **Der Schlüssel eines Eintrags ist die Art des Hinweises und sein Bezug.**
   Der Bezug benennt den einen Widerspruch: beim Vermieter den gelesenen Namen,
   beim laufenden Mietverhältnis dessen Kennung, bei der Lage die Kennungen der
   Einheiten, bei einer Zeile ihren Schlüssel und Betrag. Die Antwort gilt nur
   für genau diesen Widerspruch. Ändert er sich, etwa weil eine andere Person
   betroffen ist oder ein anderer Name gelesen wird, gilt sie nicht, und die
   Frage kommt neu. Den Bezug setzt der Server am Befund (`bezug`), nicht die
   Oberfläche.
3. **Welche Antworten je Art zulässig sind, steht an einer Stelle**:
   `lib/beleg/hinweisantworten.ts`. Gespeichert wird nur eine Antwort auf einen
   Hinweis, den der Server in diesem Augenblick zu diesem Dokument selbst
   stellt. Eine Antwort auf eine Frage, die nicht gestellt ist, wird abgewiesen.
4. **Der Hinweis bleibt nach der Antwort im Vorschlag stehen**, mit Antwort und
   Zeitpunkt. Die Oberfläche zeigt ihn als beantwortet und nicht als offen.
   Eine Antwort lässt sich zurücknehmen.
5. **Eine Antwort ist eine Auskunft und keine Freigabe.** Sie ändert keinen
   Bestand. Was sie im Vorschlag bewirkt, legt die Entscheidung zur jeweiligen
   Art fest. Bei den drei Hinweisen aus ADR 0223 bewirkt sie nichts außer dem
   Vermerk. Bei der Zeile aus ADR 0257 entscheidet sie, ob die Zeile zur Miete
   zählt.
6. **Antworten, die etwas ändern, gehen weiter ihren eigenen Weg**: das Profil
   anpassen, eine vorhandene Einheit wählen, „Mieter ausgezogen“. Danach stellt
   der Server die Frage von selbst nicht mehr.
7. **Der Hinweis zur Lage nennt, wer dort wohnt**, mit dem Wortlaut von Lasse
   vom 2026-10-02: „In „2. OG links“ wohnt laut einem bereits bestätigten
   Mietvertrag derzeit Peter Müller.“ Steht die Einheit leer: „„2. OG links“
   gibt es schon, laut Ihren Angaben ist sie derzeit nicht vermietet.“

## Begründung

**Am Dokument und nicht am Mietverhältnis**, weil vor der Übernahme keines
existiert, und gefragt wird genau dann. Am Kopf, weil der Vorschlag dort steht
(ADR 0088).

**Mit Bezug**, weil eine Antwort ohne ihn zu viel sagt. „Ja, zwei Verträge“
für Peter Müller wäre sonst auch die Antwort für Anna Meier, sobald dieselbe
Art an demselben Vertrag noch einmal anschlägt. Eine zweite Frage zu einem
geänderten Widerspruch ist richtig. Eine fehlende Frage wäre still falsch.

**Nur auf gestellte Fragen**, weil die Spalte sonst Auskünfte zu Dingen
sammelt, die nie gefragt waren, und eine spätere Frage eine alte Antwort
vorfände, die niemand auf sie gegeben hat.

**Eine Spalte und keine Tabelle**, weil eine Antwort nur mit ihrem Dokument
gelesen wird, nie für sich, und weil das Dokument schon eine Zugriffsregel je
Zeile hat. Migration 0069 ist denselben Weg gegangen.

## Verworfene Alternativen

**Eine eigene Tabelle mit einer Zeile je Antwort.** Sauberer zu befragen, aber
niemand fragt quer über Dokumente. Sie brächte eine Zugriffsregel, einen
Verweis, der beim Schreiben zu prüfen ist, einen Index und einen
Isolationstest für eine Liste von Notizen, die nur mit ihrem Dokument
vorkommt.

**Je Art eine eigene Spalte.** Jede neue Frage wäre eine Migration, und Nicos
Vorgabe macht neue Fragen zum Normalfall.

**Weiter im Browser.** Das ist der Zustand, den Issue #589 beschreibt.

**Der Schlüssel nur aus der Art.** Siehe Begründung: die Antwort zu einer
Person gälte für die nächste.

**Den Hinweis nach der Antwort weglassen.** Dann sähe der Vermieter nicht mehr,
was er beantwortet hat, und könnte es nicht zurücknehmen. Und die Oberfläche
könnte eine beantwortete Frage nicht von einer verschwundenen unterscheiden.

## Folgen

Migration 0076 legt die Spalte an, ein Objekt und nie leer (`{}` als
Vorgabe). `Befund` trägt ein freiwilliges Feld `bezug`. Der Vorschlag liefert
an jedem beantwortbaren Befund `schluessel`, `antwort` (oder null) und die
zulässigen `antworten`. `POST /api/belege/[id]/hinweisantwort` nimmt
`{ schluessel, antwort }` (`Hinweisantworteingabe` in `lib/vertrag.ts`) und
vermerkt `beleg.hinweis_beantwortet` im Protokoll. `antwort: null` nimmt eine
Antwort zurück.

Zwei gleichzeitige Antworten zum selben Dokument: der letzte Schreiber gewinnt
für das ganze Objekt. Das ist bei einem Vermieter mit einem Fenster
hinnehmbar. Eine Bedingung auf den alten Stand bräuchte eine Datenbankfunktion,
und die schließt ADR 0005 aus.

2026-10-05: Auch die eigene Abrechnung stellt eine Frage dieser Art (Issue
#622, ADR 0279, Punkt 8): `abrechnung_anderer_absender`, Bezug ist der
gelesene Absender, einzige Antwort `schreibt_fuer_mich` („Jemand, der für mich
schreibt“). Sie ist ein Vermerk wie die drei aus ADR 0223, und der Vorschlag
meldet den Absender danach als geklärt (`absender_geklaert`). Geprüft wird
gegen den Abrechnungsvorschlag statt den Vertragsvorschlag.
- 2026-10-06: **Gezielte Rückfragen liegen in derselben Spalte** (ADR 0297,
  Issue #744), unter den Arten `rueckfrage_haus`, `rueckfrage_weg` und
  `rueckfrage_wert`, und ein Eintrag trägt dort zusätzlich `wert`: das
  gewählte Objekt oder den richtigen Wert. `liesAntworten` behält ihn, damit
  eine Antwort auf einen Hinweis, die die Spalte zurückschreibt, ihn nicht
  löscht. Anders als hier bewirkt eine Antwort auf eine Rückfrage etwas: sie
  gilt für die Übernahme (ADR 0297, Punkt 7).
- 2026-10-16: Punkte 1 und 2 geändert durch ADR 0389, für Vermieter
  (`vertrag_anderer_vermieter`) und Absender (`abrechnung_anderer_absender`):
  wer ein Name ist, gilt je Name über alle Dokumente und steht in einer Liste
  bekannter Namen je Konto, nicht mehr am Dokument. Punkt 6 gilt dort ohne den
  Weg „das Profil anpassen“: kein Fenster ändert das Profil. Zurückgenommen
  wird dort nur in der Liste; die Antwort `null` auf die Namensfrage wird
  abgewiesen. Eine Antwort, die schon am Dokument liegt, gilt dort weiter.
  Für die übrigen Arten bleibt die Spalte am Dokument.
- 2026-10-26: **Der letzte Schreiber gewinnt nicht mehr** (ADR 0419, Issue
  #1318). Im Testlauf vom 2026-10-22 ging so eine Antwort verloren. Jedes
  Schreiben der Spalte ist jetzt bedingt, nach einer Fassung
  (`hinweis_antworten_fassung`, Migration 0146), ohne Datenbankfunktion: die
  Bedingung steht im Filter des Schreibens. Der Absatz oben beschreibt den
  Stand davor.

## Offene Punkte

- 2026-10-02: Die Oberfläche (Nico) liest die Antwort aus dem Vorschlag statt
  aus dem Browser und schickt sie über den neuen Aufruf. Bis dahin bleibt der
  Browserspeicher, und die Frage kommt auf neuen Geräten wieder.
- 2026-10-02: Andere Dokumentarten haben noch keinen beantwortbaren Hinweis.
  Die Spalte ist für sie offen, `lib/server/hinweisantworten.ts` prüft heute
  nur gegen den Vertragsvorschlag.
