---
id: 0036
titel: Die Belegextraktion laeuft ueber Mistral, angebunden mit dem eigenen SDK
status: entschieden
datum: 2026-09-01
bereich: betrieb
betrifft:
  - package.json
  - scripts/messe-extraktion.mjs
grundlage:
  - "Art. 44 ff. DSGVO"
verwandt: [0001, 0003, 0005, 0032]
ersetzt:
geprueft: nein
---

## Kontext

ADR 0032 laesst ausdruecklich offen, "wohin die Datei bei der Extraktion geht".
ADR 0001 legt in seiner Begruendung fest, dass ein Vision-Modell die Extraktion
uebernimmt, nennt aber keinen Anbieter. `.env.example` fuehrt seit dem
2026-08-24 einen `ANTHROPIC_API_KEY`, der in keiner Zeile Code benutzt wird.

Nach ADR 0005 ist jede neue Abhaengigkeit eine Nutzerentscheidung, und nach
Regel 7 ist es die Aenderung an `package.json` ohnehin.

Drei Anbieter standen zur Wahl: Anthropic, Mistral und Azure Document
Intelligence. Zwei Befunde aus der Recherche vom 2026-09-01 haben die Auswahl
bestimmt:

Die Anthropic-API kennt keinen EU-Regionswert, sondern nur `us` und `global`.
Claude mit Verarbeitung in der EU gibt es ausschliesslich ueber AWS Bedrock EU
oder Google Vertex AI EU, also ueber einen weiteren US-Konzern.

Mistral ist eine franzoesische Gesellschaft mit EU-Rechenzentren und unterliegt
nicht dem US-CLOUD-Act. Ihr Document-AI-Weg leistet mit `documentAnnotation`
beides in einem Aufruf: das OCR-Modell liest Text und Struktur, danach deutet
ein Vision-Modell den Inhalt gegen ein vorgegebenes JSON-Schema. Zusaetzlich
liefert es Konfidenzwerte je Wort, Block oder Seite.

## Entscheidung

Die Belegextraktion laeuft ueber Mistral. Angebunden wird sie mit dem offiziellen
TypeScript-SDK `@mistralai/mistralai`.

Der Zweck ist eng: Bytes rein, JSON raus, wie ADR 0001 die Schnittstelle
beschreibt. Kein Modellaufruf ausserhalb dieser einen Stelle.

Ob Mistral fuer die eigenen Belege gut genug ist, wird gemessen und nicht
angenommen. `npm run messe:belege` haelt die Ausgabe gegen von Hand notierte
Sollwerte, nach dem Muster von Referenzfall 1.

## Begruendung

Der Gruender will die EU-Verarbeitung spaeter als Verkaufsargument fuehren. Das
ist der ausschlaggebende Grund und eine Produktentscheidung, keine technische.
Von den drei Kandidaten ist Mistral der einzige, bei dem die Aussage nicht
ueber einen US-Konzern laeuft.

Die Preise unterscheiden sich fuer diesen Umfang nicht nennenswert. Bei drei
Objekten liegt der Jahresbedarf im niedrigen einstelligen Eurobereich; ein
Anbietervergleich nach Kosten waere Rauschen.

Das SDK statt eigener HTTP-Aufrufe, weil `tsc --noEmit` nach ADR 0001 einen Teil
des Code-Reviews ersetzt, das hier nicht stattfindet. Getippte Antworten sind
in diesem Projekt mehr wert als eine Abhaengigkeit weniger. Es bringt drei
weitere Pakete mit: `zod-to-json-schema`, `ws` und
`@opentelemetry/semantic-conventions`.

## Verworfene Alternativen

**Anthropic.** Die staerkere Wahl beim langen, verwinkelten Dokument, also beim
handschriftlich ausgefuellten Mietvertrag, und der Schluessel lag schon bereit.
Ausgefallen an der Region: US-Verarbeitung ohne EU-Schalter waere eine zweite
offene Uebermittlungsfrage neben der zu Supabase aus ADR 0003, und sie stuende
dem Verkaufsargument entgegen. Ueber AWS Bedrock EU bliebe die Verarbeitung in
Europa, brauchte dafuer aber AWS als weiteren US-Konzern im Weg.

**Azure Document Intelligence, Region Frankfurt.** Beste gemessene deutsche
Handschrifterkennung und dieselbe Region wie das Supabase-Projekt. Ausgefallen,
weil es ein Rechnungsleser und kein Sprachmodell ist: die Zuordnung eines
Verwalter-Kontonamens auf den Katalog nach ADR 0015 kann es nicht, dafuer waere
ein zweites Modell noetig. Microsoft ist ausserdem US-Konzern.

**Ohne SDK, ueber das eingebaute `fetch`.** Haette gar keine Abhaengigkeit
gebraucht und waere nach ADR 0005 der sparsamere Weg. Ausgefallen wegen der
fehlenden Typen, siehe Begruendung.

**Klassisches OCR im eigenen Haus, etwa Tesseract oder PaddleOCR.** Loest die
Uebermittlungsfrage vollstaendig, weil nichts das Haus verlaesst. Ausgefallen an
der Handschrift und daran, dass ADR 0001 die Extraktion durch ein Vision-Modell
in seiner unveraenderlichen Begruendung bereits festhaelt.

## Folgen

`MISTRAL_API_KEY` kommt zu `.env.example`. Der Schluessel steht ausschliesslich
serverseitig, nie mit `NEXT_PUBLIC_`-Praefix.

`ANTHROPIC_API_KEY` in `.env.example` hat damit keinen Zweck mehr. Er wird nicht
entfernt, sondern als ungenutzt gekennzeichnet: der Ausweichpfad ueber ein
zweites Modell bleibt nach ADR 0001 ausdruecklich offen.

Die Uebermittlung an Mistral ist eine Auftragsverarbeitung. Der AV-Vertrag ist
zu schliessen, bevor echte Belege gehen, und die Aussage "Verarbeitung in der
EU" ist im Vertrag nachzulesen und nicht aus der Herkunft des Anbieters
abzuleiten. Siehe Offene Punkte.

AGENTS.md Regel 3 bleibt unberuehrt: das Modell liest und ordnet zu, es rechnet
nicht. Was es liefert, ist ein Vorschlag; `vom_nutzer_geprueft` bleibt eine
Nutzerhandlung.

2026-09-19: **Der AV-Vertrag besteht und musste nie geschlossen werden.**
Mistral führt ein Data Processing Addendum im eigenen Rechtszentrum
(`https://legal.mistral.ai/terms/data-processing-addendum`, Fassung vom
27. Juli 2026). Es wird nicht ausgehandelt und nicht unterschrieben, sondern
gilt mit dem Vertrag: *"The DPA is hereby incorporated to the Agreement by
reference."* Darin: der Kunde ist Verantwortlicher, Mistral ist
Auftragsverarbeiter, für Drittlandübermittlungen gelten die
Standardvertragsklauseln der EU-Kommission 2021/914.

2026-09-19: **Die Liste der Unterauftragnehmer ist öffentlich und beantwortet
die Google-Frage.** Unter `https://trust.mistral.ai/subprocessors` steht
Google LLC mit "Netherlands, Belgium, **United States (US API endpoint)**" und
ausdrücklich für "Studio/API (**US API**)". Die Sorge aus dem offenen Punkt
unten hängt also am US-Endpunkt und nicht am Anbieter. Daneben: Microsoft
(Schweden, Norwegen), Mistral Compute (Frankreich), CoreWeave (EWR).

2026-09-19: **Der Endpunkt wird ausdrücklich auf `eu` gesetzt.** Das SDK kennt
drei Server — `global` (`api.mistral.ai`), `eu` (`api.eu.mistral.ai`) und `us`
(`api.us.mistral.ai`) — und nimmt ohne Angabe `global`
(`node_modules/@mistralai/mistralai/esm/lib/config.js:30`). Bis heute stand in
`lib/server/modell.ts` nur der Schlüssel, also lief alles über `global`. Das
ist eine Zeile und der Unterschied zwischen "wir nehmen an, dass in der EU
verarbeitet wird" und "wir haben den EU-Endpunkt gewählt". Der Code dazu kommt
getrennt, weil eine Einreichung mit einer Entscheidung keinen Code enthält.

2026-09-19: **Die ganze Datei geht hinaus, und das ist so entschieden.** Nicht
der erkannte Text, nicht ein Ausschnitt: `lib/server/modell.ts:70` schickt das
vollständige Bild oder PDF als base64. Vor der Übertragung wird nichts
geschwärzt und nichts weggelassen, auch bei Mietverträgen nicht. Entscheidung
des Projektinhabers vom 2026-09-19 auf die Frage, die der offene Punkt unten
gestellt hatte.

2026-10-18: Auch `scripts/messe-einordnung.mjs` ruft das Modell selbst auf,
nicht nur `scripts/messe-extraktion.mjs` (Issue #1179, Punkt 3). Beide tragen
denselben Server-Standort wie `lib/server/modell.ts`, abgesichert durch
`lib/server/__tests__/modell.test.ts`. Ohne Wirkung im Produkt. Eine Regel in
`scripts/pruefe-harte-regeln.mjs` gegen weitere Aufrufe ist vorgeschlagen und
nicht entschieden (ADR 0400, Offene Punkte).

## Offene Punkte

2026-09-01: **Personenbezogene Daten sind vor dem AV-Vertrag uebermittelt
worden.** Festgehalten, weil ein solcher Vorgang nicht in einer
Sitzungsmitschrift verschwinden soll.

Umfang: 124 abfotografierte Unterlagen des Gruenders aus dem eigenen Bestand,
am 2026-09-01 an mistral-ocr-4-1 gesendet. Darunter Mietzahlungsuebersichten
mit Mieternamen und Betraegen, Betriebskostenabrechnungen mit Namen und
Anschrift von Mietern, und mindestens eine Seite mit einer Bankverbindung.
Keine Mietvertraege.

Der Assistent hat vor dem Lauf auf den fehlenden AV-Vertrag und auf ADR 0016
Stufe B hingewiesen und den Stapel nach dem ersten Befund angehalten. Der
Gruender hat daraufhin ausdruecklich entschieden, weiterzulaufen. Die
Entscheidung ist seine; sie steht hier, damit sie nachvollziehbar bleibt und
nicht spaeter rekonstruiert werden muss.

Folge: der AV-Vertrag ist damit nicht mehr eine Faelligkeit vor dem ersten
echten Beleg, sondern eine nachzuholende. Ebenso die Frage, ob und was die
betroffenen Mieter darueber erfahren muessen; ADR 0016 fuehrt sie als offen und
ausdruecklich als Rechtsfrage.

~~**Der AV-Vertrag mit Mistral ist nicht geschlossen und nicht gelesen.** 2025
wurde berichtet, dass Mistral Google Cloud in den USA als Unterauftragnehmer
aufgenommen hat; dazu lief eine Beschwerde bei der franzoesischen
Aufsichtsbehoerde. Solange das nicht im Vertragstext geprueft ist, traegt die
Aussage "EU-Verarbeitung" nicht und darf nicht beworben werden.~~ ADR 0003
verlangt fuer die Uebermittlungsfrage ohnehin einen Datenschutzberater und nicht
die eigene Einschaetzung.

2026-09-19: **Erledigt, anders als erwartet.** Der Vertrag war nie zu
schliessen — er gilt mit der kostenpflichtigen Nutzung, siehe Folgen. Die
Google-Frage haengt am US-Endpunkt, und der wird ab sofort nicht mehr
verwendet. Der letzte Satz oben bleibt trotzdem stehen und ist nicht
durchgestrichen: **gelesen ist nicht geprueft.** Was hier steht, ist die
Lektuere des Vertragstextes durch einen Assistenten und keine
datenschutzrechtliche Wuerdigung. `geprueft: nein` im Kopf bleibt `nein`.

**Ob die Messung ausreicht.** Faellt die Trefferquote an den eigenen Belegen zu
niedrig aus, ist die Entscheidung neu zu treffen und nicht nachzubessern. Der
Ausweichpfad steht in ADR 0001: ein getrennter Dienst mit deterministischer
Tabellenextraktion daneben, Schnittstelle Bytes rein, JSON raus.

~~**Der Umfang der Datei, die tatsaechlich uebertragen wird.** Diese Entscheidung
regelt den Anbieter, nicht die Frage, ob vor der Uebertragung etwas geschwaerzt
oder weggelassen wird. Bei einer Handwerkerrechnung stellt sie sich nicht, beim
Mietvertrag schon.~~

2026-09-19: **Entschieden — es geht alles hinaus, ungeschwaerzt.** Siehe
Folgen.

**Ein vorhandenes Sicherheitsproblem im Baum, ohne Bezug zu dieser
Entscheidung.** `npm audit` meldet seit dem 2026-09-01 eine hohe Meldung zu
`nanoid` unterhalb von `postcss`, eingezogen ueber Tailwind und Next. Sie lag
vor dieser Aenderung schon vor und ist nicht Teil davon.
