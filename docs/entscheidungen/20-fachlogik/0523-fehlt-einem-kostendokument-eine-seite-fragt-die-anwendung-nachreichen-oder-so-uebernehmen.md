---
id: 0523
titel: Fehlt einem Kostendokument eine Seite, fragt die Anwendung „nachreichen“ oder „so übernehmen“ statt die Prüfmaske zu öffnen; „nachreichen“ lässt es offen, „so übernehmen“ ist das Wegklicken der Lücke
status: entschieden
datum: 2026-11-17
bereich: fachlogik
betrifft:
  - lib/rueckfragen.ts
  - lib/server/rueckfragen.ts
  - lib/server/rechnungsrueckfragen.ts
  - lib/server/rechnung-ohne-karte.ts
  - lib/meldungen.ts
  - lib/vertrag.ts
grundlage: []
verwandt: [0297, 0446, 0478, 0513, 0522]
ersetzt:
geprueft: entfaellt
---

## Kontext

Issue #1742. Seit ADR 0478, Punkt 4 hält eine fehlende Seite jede Übernahme
ohne Klick auf, bis der Vermieter die Lücke am Dokument wegklickt (ADR 0446,
Punkt 13). Seit ADR 0513 gilt das nicht mehr für einen Bescheid, dem nur die
letzten Seiten fehlen und dessen Summe mit den vorhandenen aufgeht. Was
übrig bleibt, öffnet die ganze Prüfmaske. Im Testlauf vom 2026-11-10 war die
fehlende Seite bei drei Kostendokumenten der einzige Grund.

Lasse am 2026-11-17 zu #1742 (Antwort 2): „Seiten fehlen“ wird eine Frage
mit „nachreichen“ oder „so übernehmen“, als eigene Entscheidung, weil sie
ADR 0478 und ADR 0513 berührt. „nachreichen“ lässt das Dokument offen, nicht
übernommen; „so übernehmen“ zählt als beantwortet.

## Entscheidung

**Hält eine fehlende Seite ein Kostendokument an, ist sie ein offener Punkt
im Sinn von ADR 0522: eine Frage mit den Antworten `nachreichen` und
`so_uebernehmen` (`rueckfrage_seiten`). Sie zählt gegen die Grenze von drei.**

1. **Wann gefragt wird.** Genau dann, wenn die Lücke heute die Übernahme
   anhält: der Hinweis aus `fehlendeSeiteZu` steht da (ADR 0478, Punkt 4).
   Eine Lücke, die ADR 0513 leise macht, und eine weggeklickte fragen nichts.
   Der Satz nennt die Lücke wie der Hinweis am Dokument
   (`seiten_fehlen_frage`).
2. **„so übernehmen“** ist das Wegklicken der Lücke aus ADR 0446, Punkt 13,
   unter ihrem Schlüssel. Danach hält sie nichts mehr auf, am Dokument steht
   kein Hinweis mehr, und die Frage stellt sich nicht mehr. *Von Claude:* Kein
   zweiter Eintrag daneben, damit Maske und Frage dieselbe Auskunft lesen.
3. **„nachreichen“** wird am Kopf gespeichert, wie jede Rückfrage
   (`rueckfrage_seiten|<Schlüssel der Lücke>`). Das Dokument bleibt gelesen
   und nicht übernommen; die Frage steht beantwortet da und hält an
   (`haelt: true`), auch wenn alle übrigen beantwortet sind. Nachgereicht wird
   über den Weg, den es gibt (`POST /api/belege/[id]/nachreichen`). Ist die
   Seite da, ist die Lücke eine andere oder keine, und die Antwort gilt nicht
   mehr. *Von Claude:* „nachreichen“ führt nicht auf die Maske; der Vermieter
   hat gesagt, was er tun will, und kann die Antwort ändern.
4. **ADR 0478, Punkt 4 bleibt**: ohne Antwort und ohne Wegklicken übernimmt
   der Server nie ohne Blick. Die Frage ist nur ein kürzerer Weg zum
   Wegklicken. ADR 0513 bleibt unverändert.

## Begründung

Lasse hat die Frage gewollt. Sie stellt dieselbe Entscheidung, die der
Vermieter heute an der Maske trifft, nur ohne die Maske: will er die Seite
nachreichen, oder ist das Dokument so vollständig genug. Weil „so übernehmen“
das Wegklicken ist, bleibt der Grund aus ADR 0478 erhalten: übernommen wird
eine unvollständige Rechnung nur, wenn ein Mensch es gesagt hat.

## Verworfene Alternativen

**„nachreichen“ führt auf die Prüfmaske.** Die Maske hilft beim Nachreichen
nicht; sie zeigte dieselben Felder, die schon klar sind.

**„so übernehmen“ als eigene Antwort neben dem Wegklicken.** Dann hielte die
Maske die Lücke weiter für offen, während die Frage sie für beantwortet hält.

**Fehlende Seiten bleiben immer Maske.** Lasse hat anders entschieden.

## Folgen

- Die Frage baut `seitenfrage` in `lib/rueckfragen.ts`; „so übernehmen“ ruft
  `klickeFehlendeSeiteWeg` (lib/server/fehlende-seiten.ts).
- `Rueckfrage.haelt` ist neu: beantwortet, aber noch nicht übernehmbar.
  `standAus` zählt eine solche Frage unter `offen`.
- Die Anzeige baut Nico (ADR 0522, Folgen).
- ADR 0478 und ADR 0513 tragen je eine datierte Folge mit Verweis hierher.
- Keine Migration.
- 2026-11-17, nach der Durchsicht des Code-Zweigs: Der Satz der Frage nennt
  die Lücke nicht mehr selbst, damit er bei zwei Sätzen bleibt (Regel 10).
  Der Satz des Hinweises steht in `begruendung` daneben.

## Offene Punkte

- 2026-11-17: Ob ein Dokument mit „nachreichen“ nach einer Zeit erinnert.
