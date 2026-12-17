---
id: 0199
titel: Der Weg zurück zur Anmeldung steht im Rahmen der Einrichtung
status: entschieden
datum: 2026-09-24
bereich: oberflaeche
betrifft:
  - app/anbindung/sitzung.ts
  - app/anbindung/http.ts
  - components/anmeldeweg.tsx
  - components/seitenrahmen.tsx
grundlage:
verwandt: [0067, 0082, 0112, 0165]
ersetzt:
geprueft: nein
---

## Kontext

Fällt die Sitzung mitten in der Arbeit, fragt seit dem 2026-09-21 der
`Sitzungsdialog` an Ort und Stelle nach dem Passwort: der Bildschirm bleibt
stehen, die Eingaben bleiben, die unterbrochene Anfrage läuft weiter
(Issue #216). Er hängt im Wurzelrahmen und gilt für Einrichtung und Anwendung.

**Er deckt nicht jeden Fall.** Die Stelle in `app/anbindung/http.ts`, die ihn
ruft, ist an drei Bedingungen geknüpft: 401, nicht `ohneSitzung`, und
`tokenLesen() !== null`. Die letzte ist Absicht — wer nie angemeldet war, soll
beim ersten Aufruf keinen Passwortdialog sehen. Sie lässt aber zwei Fälle
durchfallen:

- **Kein Token.** Der Speicher ist geleert, der Browser ein anderer, oder
  jemand ruft eine Einrichtungsseite direkt auf. Es gibt nichts zu erneuern.
- **Abgebrochen.** Der Dialog stand da, und der Vermieter hat „Abbrechen"
  gedrückt.

In beiden Fällen fällt der Fehler durch wie vor dem Dialog, und am Bildschirm
steht der Satz des Servers: „Diese Sitzung ist abgelaufen oder es gibt keine.
Melden Sie sich erneut an." Er steht in einem roten Kasten mit der Überschrift
**„Unterlagen"** — als sei das Laden der Dateien gescheitert — und **ohne
jeden Verweis zur Anmeldung**. In der ganzen Einrichtung gibt es keinen; der
einzige steht auf der Kontoseite in Schritt 1
(`app/einrichtung/konto/page.tsx`), und dorthin kommt nicht, wer in Schritt 3
steht.

Der Projektinhaber ist am 2026-09-24 zweimal in diese Sackgasse gelaufen.

## Entscheidung

Der Weg zurück zur Anmeldung steht **einmal im Rahmen der Einrichtung**, nicht
auf jeder Seite und nicht in jedem Fehlerkasten.

- Die Anbindung führt einen Zustand „die Sitzung ist gefallen". Gesetzt wird er
  in `app/anbindung/http.ts`, wenn ein `nicht_angemeldet` bis zum Werfen
  durchfällt — also genau dann, wenn weder die stille Erneuerung noch der
  Dialog geholfen haben. Aufgehoben wird er von jeder geglückten Anfrage.
- `components/seitenrahmen.tsx`, der Rahmen aller fünf Einrichtungsschritte,
  zeigt in diesem Zustand einen Hinweis unter der Überschrift: was gilt, und
  ein Knopf zur Anmeldung.
- Solange er steht, **schweigen die Fehlerkästen der Seiten**. Denselben Satz
  zweimal zu zeigen, einmal mit Ausweg und einmal ohne, ist schlechter als
  ihn einmal zu zeigen.
- Nach der Anmeldung geht es dorthin zurück, wo die Einrichtung stand. Das tut
  die Anmeldeseite schon: sie springt auf `/`, und die Startseite fragt den
  Server, wo es weitergeht (ADR 0082, ADR 0112).

Der `Sitzungsdialog` bleibt unverändert und bleibt der erste Weg. Dieser hier
ist der zweite, für die Fälle, die er nicht deckt.

## Begründung

**Warum im Rahmen und nicht in den Kästen.** Die Einrichtung hat heute sechs
Stellen, an denen ein Ladefehler gezeigt wird, und morgen sieben. Ein Ausweg,
der an jeder einzelnen hängt, ist an der siebten vergessen — und gerade die
wäre die, an der jemand strandet. Der Rahmen steht auf jeder Seite, ohne dass
eine Seite daran denken muss.

**Warum ein Zustand und kein Fehlercode durchgereicht.** Die Seiten führen
ihren Ladefehler als Zeichenkette (`useUpload` gibt `fehler: string`), der Code
geht dabei verloren. Ihn überall durchzureichen hieße, jede Seite und jeden
Haken anzufassen, damit der Rahmen etwas erfährt, das die Anbindung ohnehin
weiß. Der Zustand wohnt deshalb dort, wo er entsteht.

**Warum kein Sprung auf die Anmeldeseite.** Ein Sprung nähme dem Vermieter die
Wahl. Wer im Dialog „Abbrechen" gedrückt hat, hat gerade gesagt, dass er sich
nicht anmelden will; ihn dann dorthin zu schieben, überginge die Antwort, die
er eben gegeben hat.

**Warum nur die Einrichtung.** Die Anwendung hat ihre eigene Navigationsleiste
und ist ein eigener Fall. Diese Entscheidung nimmt ihn nicht vorweg.

## Verworfene Alternativen

**Die Bedingung `tokenLesen() !== null` in `http.ts` streichen**, damit der
Dialog immer erscheint. Dann sieht ihn auch, wer eine Einrichtungsseite ohne
je eine Anmeldung aufruft — ein Passwortfenster auf einer kalt geladenen Seite,
vor der nichts steht, das zu retten wäre. Der Dialog ist dafür gebaut, Arbeit
zu erhalten; wo keine ist, ist er die schwerere Form.

**Den Verweis in jeden Fehlerkasten legen.** Sechs Stellen heute, und die
siebte wird vergessen. Siehe Begründung.

**Den Satz des Servers umschreiben.** „Melden Sie sich erneut an" ohne einen
Weg dorthin ist die eigentliche Lücke, aber der Satz steht in
`lib/server/supabase.ts` und gehört nicht der Oberfläche. Er bleibt, wie er
ist; der Rahmen liefert den Weg.

**Einen eigenen Rückweg bauen** (`/anmeldung?zurueck=…`). Überflüssig: die
Anmeldeseite springt auf `/`, und die Startseite weiß vom Server, wo die
Einrichtung steht. Ein zweiter Merker daneben könnte nur veralten.

## Folgen

- 2026-09-24: `app/anbindung/sitzung.ts` führt neben der Anmeldehilfe einen
  zweiten, kleinen Zustand. Beides gehört zusammen — es ist dieselbe Frage,
  einmal beantwortbar und einmal nicht.
- 2026-09-24: Die fünf Kästen mit dem Titel „Unterlagen" in
  `app/einrichtung/upload/` werden zu einem gemeinsamen Baustein, der im
  Sitzungsfall schweigt. Damit verschwindet nebenbei der falsche Titel: was
  dort stand, war kein Problem mit den Unterlagen.

## Offene Punkte

- 2026-09-24: Die Anwendung (`app/(anwendung)/`) hat denselben Fall und diese
  Entscheidung nicht. Sie trägt eine Navigationsleiste, die einen Platz dafür
  hätte; ob der Hinweis dort hingehört, ist nicht entschieden.
- 2026-09-24: Nicht maschinell geprüft. Ein Test, der hält, dass kein
  Einrichtungsschritt ohne Rahmen auskommt, gibt es nicht.
