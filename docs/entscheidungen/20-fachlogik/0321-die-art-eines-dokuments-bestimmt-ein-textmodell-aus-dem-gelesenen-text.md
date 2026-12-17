---
id: 0321
titel: Die Art eines Dokuments bestimmt ein Textmodell aus dem gelesenen Text aller Seiten; eine feste Regel macht aus einem Schreiben des Vermieters an den Mieter ohne Kostenaufstellung mit Änderung ab Stichtag eine Mietanpassung, und der Fragebogen weist nicht mehr ab
status: entschieden
datum: 2026-10-07
bereich: fachlogik
betrifft:
  - lib/beleg/verarbeitung.ts
  - lib/beleg/weiche.ts
  - lib/beleg/pruefung.ts
  - lib/server/modell.ts
  - lib/beleg/einordnung-schema.json
grundlage: []
verwandt: [0073, 0098, 0226, 0245, 0278, 0312]
ersetzt:
geprueft: entfaellt
---

## Kontext

Bis heute entscheidet die Texterkennung (`mistral-ocr-4-1`) über die Art eines
Dokuments, und zwar zweimal, in zwei getrennten Aufrufen: einmal mit dem
Fragebogen der Einordnung (ADR 0073), und noch einmal mit dem Feld
`dokumentart` im Fragebogen der Art, die die Einordnung gewählt hat. Beide
Urteile entstehen nebenbei, während das Modell die Seitenbilder liest und
Felder füllt.

Im Testlauf vom 2026-10-06 ist das an zwei Stellen gescheitert:

- **#783.** Die eigene Abrechnung des Vermieters (6 Seiten) ordnete die
  Einordnung richtig als `eigene_abrechnung` ein. Das Feld `dokumentart` im
  Fragebogen sagte dreimal `messdienstabrechnung`, obwohl derselbe Fragebogen
  den Absender richtig als den Vermieter las. `pruefeEigeneAbrechnung`
  verwarf darauf alle gelesenen Werte und riet, das Blatt zu den Rechnungen zu
  legen: dort wäre es die Doppelbuchung geworden, die ADR 0098 verhindern
  soll. Welche Seite bei einem solchen Streit gilt, regelte keine
  Entscheidung. **Dieselbe Datei**, bytegleich, hatte der Fragebogen am
  2026-10-05 noch dreimal richtig gelesen; dazwischen lag nur eine Änderung an
  anderen Feldern desselben Fragebogens (#735). Das Urteil über die Art ist
  dort also nicht stabil.
- **#785.** Ein einseitiges Schreiben mit der Betreffzeile
  „Betriebskostenabrechnung 2024“, ohne Kostenaufstellung, aber mit einer
  Tabelle „Vorauszahlung bisher 250 €, ab 01.11.2025 350 €“, ordneten beide
  Durchgänge als `eigene_abrechnung` ein. Die Erhöhung ging verloren.

Lasse hat am 2026-10-07 vorgeschlagen, die Art von einem Modell bestimmen zu
lassen, das den gelesenen Text versteht. Gemessen am selben Tag
(`messe-art-textmodell.mjs` im Laufordner des Testlaufs, nicht im Repository,
weil die Texte Personenbezug tragen): `mistral-medium`, dasselbe Textmodell,
das seit ADR 0278 einen Stapel zusammenfügt, bekam den schon gelesenen Text
aller Seiten und die Beschreibung der Arten aus `einordnung-schema.json`,
dazu die Frage, wer an wen schreibt, ob eine Kostenaufstellung auf dem Blatt
steht und ob etwas ab einem Stichtag geändert wird.

| Probe | Texterkennung heute | Textmodell | Textmodell mit Regel |
|---|---|---|---|
| 17 Dokumente aus den Testläufen 2026-10-01 bis 2026-10-06 | 14 richtig | 16 richtig | 17 richtig |
| 24 eigene Abrechnungen aus Objego, digital erzeugt | nicht gefragt | 24 richtig | 24 richtig |

Zu den 17 gehören zwei Wirtschaftspläne, die der Fragebogen damals als
Hausgeldabrechnung las; bei einem steht das falsch als geltende Art im Lauf
vom 2026-10-02. Am Blatt nachgesehen am 2026-10-07: „Einzelwirtschaftsplan
01.01.2027 – 31.12.2027“. Der eine Fehler des Textmodells allein ist das
Schreiben aus #785: es erkannte richtig „keine Kostenaufstellung“ und
„Änderung ab Stichtag“, entschied aber nach der Betreffzeile. Drei der 24
Objego-Abrechnungen tragen im Anschreiben eine Erhöhung der Vorauszahlung;
das Textmodell meldete dort „Änderung ab Stichtag“ und blieb, weil eine
Kostenaufstellung dasteht, richtig bei `eigene_abrechnung`.

## Entscheidung

1. **Die Art bestimmt das Textmodell.** Nach dem Durchgang der Einordnung
   bekommt das Textmodell den gelesenen Text aller Seiten des Blattes und
   antwortet mit der Art aus der Liste von `einordnung-schema.json`, wörtlich
   derselben Beschreibung, und mit vier Merkmalen: die Rolle des Absenders,
   die Rolle des Empfängers, ob eine Kostenaufstellung auf dem Blatt steht,
   und ob Miete oder Vorauszahlung ab einem Stichtag geändert werden. Seine
   Art schickt das Blatt an seinen Fragebogen (`weiche.ts`). Es ist dasselbe
   Modell wie beim Zusammenfügen (ADR 0278), in einem eigenen Aufruf je Blatt.

2. **Eine feste Regel im Code, nicht im Modell.** Sagt das Textmodell
   `eigene_abrechnung` oder `informationsblatt`, und schreibt der Vermieter
   (auch durch seine Hausverwaltung) an den Mieter, und steht **keine**
   Kostenaufstellung auf dem Blatt, **aber** eine Änderung ab Stichtag, dann
   ist es eine `mietanpassung`, gleich was in der Betreffzeile steht. Alle
   vier Bedingungen zugleich. Die Bedingung „vom Vermieter an den Mieter“ hält
   Schreiben fern, die dasselbe Muster tragen und keine Mietanpassung sind:
   eine Preisänderung der Stadtwerke, ein Wirtschaftsplan an den Eigentümer.

3. **Der Fragebogen weist nicht mehr ab.** Das Feld `dokumentart` eines
   Fragebogens wird festgehalten und nicht mehr als Sperre gelesen: bei einer
   eigenen Abrechnung verwirft `pruefeEigeneAbrechnung` die gelesenen Werte
   nicht mehr, weil das Feld anders lautet. Widerspricht es der Art, ist das
   ein leichter Hinweis. Gesperrt wird eine eigene Abrechnung nur noch, wenn
   ein Messdienst der Absender ist; ist es der Vermieter (verglichen wie in
   ADR 0312), gilt sie. Der Rat, das Blatt zu den Rechnungen zu legen, steht
   nur noch da, wo ein Messdienst der Absender ist.

4. **Die Einordnung der Texterkennung läuft weiter und wird festgehalten.**
   Sie liefert den Text, den das Textmodell liest, und ihr Urteil steht neben
   dem des Textmodells an der Lesung. So ist im Betrieb messbar, wie oft beide
   uneins sind, bevor ihr Urteil wegfällt. Fällt das Textmodell aus
   (Absage, Zeitüberschreitung, keine verwertbare Antwort), gilt die
   Einordnung wie bisher, und für die eigene Abrechnung gilt dann Punkt 3 mit
   dem Absender aus dem Fragebogen.

5. **Der Preis wird bezahlt.** Ein Aufruf mehr je Blatt, nur Text, keine
   Bilder. In der Messung lagen 41 Dokumente bei rund 150 000 Tokens hinein und
   7 000 heraus, also deutlich unter einem Cent je Dokument, und das Lesen
   dauert je Blatt einige Sekunden länger.

Was ADR 0073 Satz 2 sagt („Die Einordnung bestimmt, welcher Fragebogen
liest“), gilt damit für das Urteil des Textmodells, und für die Einordnung
nur noch, wenn das Textmodell ausfällt. Die Sätze 1 und 3 (die Stufe grenzt
ein; ein Widerspruch zur Stufe wird ein Befund) bleiben.

## Begründung

**Warum ein Textmodell und nicht ein besserer Fragebogen.** Beide Fehler
lagen nicht am Lesen. In #783 standen Absender, Kostenarten und Beträge
richtig im Fragebogen, nur das eine Kästchen „Art“ nicht; in #785 standen
„bisher“ und „ab 01.11.2025“ richtig im Text. Was fehlte, war das Verstehen
des ganzen Schreibens: wer schreibt an wen, wozu. Das ist, was ein Textmodell
über den fertigen Text besser kann als ein Bild-Modell, das nebenbei Felder
füllt, und es ist unabhängig davon, welche anderen Felder ein Fragebogen
gerade hat. Dass das Urteil im Fragebogen kippte, als dort drei Felder dazu
kamen, ist der stärkste Grund, es dort nicht mehr entscheiden zu lassen.

**Warum die Regel im Code.** Das Textmodell sah im Schreiben aus #785 beide
Merkmale richtig und schloss trotzdem falsch. Den Schluss aus zwei richtig
erkannten Merkmalen muss kein Modell ziehen; als Regel ist er
nachvollziehbar, prüfbar und kippt nicht mit einer Formulierung der Anweisung.
Das ist dieselbe Teilung wie in AGENTS.md Regel 3: das Modell erkennt, der
Code entscheidet.

**Warum der Fragebogen nicht mehr sperrt.** Eine Sperre, die alles Gelesene
verwirft, ist nur so gut wie das eine Feld, das sie auslöst, und dieses Feld
war das unzuverlässigste der ganzen Lesung. Die gefährliche Richtung aus
ADR 0098 und ADR 0245, eine Messdienstabrechnung als eigene Abrechnung, hält
jetzt der Absender zu, und den liest der Fragebogen zuverlässig.

**Warum die Einordnung weiterläuft.** 41 Dokumente sind eine kleine Probe, und
die Einordnung ist an 124 Aufnahmen gemessen (ADR 0073). Bevor sie wegfällt,
soll der Betrieb zeigen, wo beide auseinanderliegen. Sie kostet nichts
zusätzlich: ihr Aufruf liefert ohnehin den Text, den das Textmodell braucht.

## Verworfene Alternativen

- **Das Feld `dokumentart` im Fragebogen gewinnen lassen, wie bisher.** Es lag
  bei derselben Datei an zwei Tagen verschieden, und es verwirft bei einem
  Fehler alles Gelesene.
- **Die Einordnung immer gewinnen lassen** (die lokale Umgehung aus dem
  Testlauf). Hebt die Gegenprobe gegen die Doppelbuchung ganz auf, auch für
  eine echte Messdienstabrechnung in der Stufe „eigene Abrechnung“; und sie
  hätte #785 nicht gelöst, dort lag die Einordnung falsch.
- **Bei einem Widerspruch den Vermieter fragen.** Eine Frage bei jedem
  Widerspruch kostet ihn mehr als einen Aufruf, und die gezielten Rückfragen
  (#744, #752) entstehen gerade an anderer Stelle.
- **Art und Zusammenfügen in einem Aufruf** (Lasse, 2026-10-07: „dasselbe
  LLM, das die Dokumente trennt“). Dasselbe Modell ja, derselbe Aufruf nein:
  zusammengefügt wird erst, wenn jedes Blatt der Station gelesen ist
  (ADR 0278), die Art muss aber vor dem Fragebogen feststehen. Beides in einen
  Aufruf zu legen hieße, die Lesestrecke umzustellen. Das ist ein eigener
  Schritt, und er hängt nicht an dieser Entscheidung.
- **Die Regel ohne die Bedingung „vom Vermieter an den Mieter“.** Eine
  Preisänderung eines Versorgers trägt dasselbe Muster.

## Folgen

- Je Blatt ein Aufruf mehr, mit `frageTextmodell` (`lib/server/modell.ts`) und
  fester Antwortform. Festgehalten wird er wie jeder andere an der Lesung
  (`aufrufe`, ADR 0265), dazu die Antwort des Textmodells neben der
  Einordnung.
- `pruefeEigeneAbrechnung` gibt bei einem abweichenden `dokumentart` nicht
  mehr `leerErgebnis` zurück; der Hinweis „zu den Rechnungen“ hängt am
  Absender.
- Die lokale Umgehung im Arbeitsbaum der Testläufe
  (`lib/beleg/verarbeitung.ts`, Einordnung gewinnt immer) wird
  zurückgenommen, sobald der Code dazu auf `main` ist.
- Das Merkmal „Änderung ab Stichtag“ an einer eigenen Abrechnung mit
  Kostenaufstellung ist der Anlass, die Erhöhung aus dem Anschreiben zu lesen
  (#865, Bündel A). Diese Entscheidung liest die Beträge nicht.
- Teurer wird: jedes Blatt braucht einige Sekunden länger, und ein Ausfall des
  Textmodells fällt auf die Einordnung zurück, die genau die Fehler aus #783
  und #785 machte.
- 2026-10-07, beim Bauen: Im Rückfall (Textmodell ausgefallen) sperrt das Feld
  `dokumentart` der eigenen Abrechnung weiter, aber mit einem neutralen Satz
  („bitte die Art des Dokuments prüfen“) statt des Rats zu den Rechnungen.
  Punkt 4 ganz umzusetzen, also nur bei einem Messdienst als Absender zu
  sperren, bräuchte eine Liste der Messdienste, und die gibt es im Code
  nicht. „Weist nicht mehr ab“ (Punkt 3) gilt für jeden Fragebogen, dessen
  Art feststeht, auch für Mietvertrag, Mietanpassung und Rechnung, und auch,
  wenn der Vermieter die Art bestätigt hat (ADR 0234). Die Frage nach der Art
  wartet je Versuch höchstens 30 Sekunden.
- 2026-10-07: Die Beträge einer Änderung in einer eigenen Abrechnung mit
  Kostenaufstellung liest seit ADR 0325 deren Fragebogen; das Merkmal
  `aenderung_ab_stichtag` ist dort der Auslöser für den Vorschlag einer
  neuen Stufe (#865).

## Offene Punkte

- Wann die Einordnung der Texterkennung entfällt. Erst wenn die festgehaltenen
  Urteile aus dem Betrieb zeigen, wie oft sie und das Textmodell uneins sind,
  und wer dann recht hatte.
- Ob Art und Zusammenfügen später in einem Aufruf stehen (siehe Verworfene
  Alternativen).
- Ob ein anderes Modell die Art besser bestimmt (Modellvergleich der
  EU-Anbieter, noch nicht begonnen).
