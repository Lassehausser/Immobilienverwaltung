---
id: 0508
titel: Die heruntergeladene Abrechnung heißt nach Anschrift, Lage, Mieter und Zeitraum, der Kopf der Messdienstgruppe sagt „die Abrechnung des Messdienstes“, und der Satz zum Runden entfällt
status: entschieden
datum: 2026-11-17
bereich: produkt
betrifft:
  - lib/ausgang/dateiname.ts
  - lib/ausgang/betriebskostenabrechnung.ts
  - lib/server/ausgang.ts
  - app/api/ausgang/[id]/route.ts
grundlage: []
verwandt: [0243, 0244, 0246, 0334, 0371, 0379, 0380, 0411, 0431, 0509]
ersetzt:
geprueft: entfaellt
---

## Kontext

Issue #1764, aus dem Testlauf „Objekt anlegen bis Abrechnung“ vom
2026-11-16/17 (Befunde N9, N11, N14). Drei Abrechnungsdokumente eines Hauses
mit Abrechnungsjahr Oktober bis September, heruntergeladen:

- Alle drei hießen `Betriebskostenabrechnung-2025-Fassung-1.pdf`
  (`ladeFassungsdatei` in lib/server/ausgang.ts). Kein Haus, keine Wohnung,
  kein Mieter, und „2025“ ist nur das Startjahr. Der Browser hängt „(1)“ und
  „(2)“ an.
- Der Kopf der Gruppe des Messdienstes lautete „Vom Messdienst je Wohnung
  abgerechnet, siehe seine Abrechnung für Ihre Wohnung“ (ADR 0380, Punkt 3).
  Lasse fragte, ob „siehe“ ein Duzen sei; „seine“ ließ sich auf die Wohnung
  beziehen.
- Unter der Aufteilung stand „Jeder Betrag ist auf den Cent gerundet.“ Lasse:
  „Brauchen wir diesen Satz in der BKA?“

**Von Lasse entschieden** (2026-11-17):

1. Der Name: „erst addresse dann lage dann mieter dann BKA Zeitraum“.
2. Hinten „Entwurf“ für die Vorschau und „Fassung 2“ ab der zweiten Fassung;
   die erste freigegebene trägt nichts (Antwort auf den Vorschlag).
3. Der Kopf der Messdienstgruppe ohne „seine“ und ohne „liegt bei“: die
   Abrechnung des Messdienstes legt der Vermieter von Hand bei.
4. Den Satz zum Runden „lass ihn immer weg“. Der Satz zur Nutzungszeit bei
   Ein- oder Auszug bleibt.

Alles Weitere unten ist **von Claude beim Bau festgelegt**.

## Entscheidung

**1. Der Name** ist
`<Anschrift> - <Lage> - <Mieter> - Betriebskostenabrechnung <Zeitraum>[ - <Zusatz>].pdf`,
etwa „Probestraße 12 - EG links - Beispiel - Betriebskostenabrechnung
2025-26.pdf“ (`dateinameDerAbrechnung`, lib/ausgang/dateiname.ts).

- **Anschrift:** Straße und Hausnummer des Objekts; ohne Straße seine
  Bezeichnung.
- **Lage:** die Bezeichnung der Einheit, wie sie im Konto steht.
- **Mieter:** die Familiennamen der Mieter des Mietverhältnisses, jeder
  einmal, mit „und“ verbunden; wo keiner eingetragen ist, der Vorname.
- **Zeitraum:** das Jahr bei einem Kalenderjahr („2025“), sonst Startjahr,
  Bindestrich und die letzten zwei Ziffern des Endjahrs („2025-26“). Ein
  Schrägstrich geht in keinem Dateinamen.
- **Zusatz:** „Entwurf“, „Fassung <n>“ ab n = 2, sonst keiner.
- Ein Teil, der leer ist, fällt mitsamt Trenner weg.

**2. Gelesen wird beim Herunterladen,** aus dem Konto, wie es dann steht.
Was die Datenbank nicht hergibt, kommt aus dem, was auf dem Blatt steht
(`inhalt`): Haus und Wohnung, wie gedruckt; Familiennamen dann keine. Am
Namen scheitert kein Herunterladen.

**3. Zeichen.** Der Schrägstrich (oft in Hausnummern, „104/1“) wird ein
Bindestrich; `\ : * ? " < > |` und Steuerzeichen werden ein Leerzeichen;
Leerraum schrumpft auf eines; Punkte am Ende fallen weg. Getrennt wird mit
„ - “, nicht mit einem Halbgeviertstrich: der stünde jenseits von U+00FF.

**4. Der Kopf `Content-Disposition`** trägt den Namen zweimal (RFC 6266):
`filename` mit Zeichen bis U+00FF, so dass Umlaute und ß bleiben und ein
Zeichen darüber sein diakritisches Zeichen verliert („Ș“ wird „S“) oder „_“
wird; `filename*` vollständig in UTF-8. Ein HTTP-Kopf darf keine Zeichen
über U+00FF tragen, ein Mietername mit „ș“ ließe sonst das Herunterladen
scheitern. Die Oberfläche liest heute `filename`.

**5. Der Kopf der Messdienstgruppe** lautet „Vom Messdienst abgerechnet,
siehe die Abrechnung des Messdienstes für Ihre Wohnung“
(`MESSDIENST_GRUPPENKOPF`). „je Wohnung“ fällt weg: mit „des Messdienstes“
bräche der Satz sonst in eine zweite Zeile, mit „Wohnung“ allein darin, und
„für Ihre Wohnung“ sagt dasselbe.

**6. Unter der Aufteilung** steht nur noch der Satz zur Nutzungszeit, wenn
der Mieter nicht das ganze Jahr in der Wohnung war (`nutzungshinweis`), und
wie bisher der Satz zu den Lohnkosten des Messdienstes, wo er dort steht
(ADR 0379, Punkt 7). Steht keiner da, bleibt der Knoten mit einem
Leerzeichen stehen (`aufteilung:fussnote`): einen leeren Text setzt pdfmake
auf keine Seite, und die Umbruchregel aus ADR 0371, Punkt 5, schöbe dann die
letzte Zeile samt Summe jedes Mal auf eine eigene Seite.

## Begründung

**Die Reihenfolge** ist die, in der ein Vermieter mit mehreren Häusern
sucht: erst das Haus, dann die Wohnung, dann wer. Der Zeitraum steht am
Ende, weil er in einem Ordner je Jahr bei allen gleich ist.

**Beim Herunterladen gelesen** statt beim Erzeugen festgehalten: der Name
ist kein Teil des Dokuments, und eine Migration für eine Spalte, die nur
einen Dateinamen trägt, wäre zu viel. Dass ein Mieter, der nach dem
Erzeugen umbenannt wird, mit dem neuen Namen in der Datei steht, ist
gewollt.

**Die Fassung erst ab 2:** die erste Fassung ist der Normalfall, und eine
„Fassung 1“ ließe den Mieter fragen, ob es eine zweite gibt. Ab der zweiten
unterscheidet der Zusatz die Korrektur von der ersten im Download-Ordner;
im Dokument sagt sie es ohnehin („Diese Abrechnung ersetzt …“, ADR 0243).

## Verworfene Alternativen

**Der Halbgeviertstrich als Trenner** („Probestraße 12 – EG links …“), wie
in Lasses Beispiel. Er geht in `filename` nicht; die Oberfläche bekäme einen
anderen Namen als ein Browser, der `filename*` liest.

**Der volle Name des Mieters.** Der Name wird lang, und bei zwei Mietern
fast immer zu lang. Lasse nannte den Familiennamen.

**Den Namen auch im Datenexport** (`lib/server/export.ts`) umstellen. Dort
liegen die Dateien schon in Ordnern je Haus und Jahr, und je Ordner muss der
Name eindeutig sein; das ist eine eigene Frage.

## Folgen

- `ladeFassungsdatei` liefert neben `dateiname` den fertigen Kopf
  `disposition`; die Route reicht ihn durch.
- Der Nachbau (`app/anbindung/mock.ts`) nennt die Datei weiter wie vorher;
  er gehört Nico.
- Die Oberfläche liest den Namen aus `filename` (app/anbindung/http.ts). Ein
  Mietername jenseits von U+00FF kommt dort ohne sein diakritisches Zeichen
  an, bis sie `filename*` liest.

## Offene Punkte

- 2026-11-17: Ob der Datenexport dieselben Namen tragen soll, ist nicht
  entschieden.
