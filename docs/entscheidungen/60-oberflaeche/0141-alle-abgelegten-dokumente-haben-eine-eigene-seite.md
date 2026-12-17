---
id: 0141
titel: Alle abgelegten Dokumente haben eine eigene Seite in der Leiste
status: ersetzt
datum: 2026-09-20
bereich: oberflaeche
betrifft:
  - components/hauptnavigation.tsx
  - app/(anwendung)/dokumente/page.tsx
  - app/(anwendung)/dokumente/[id]/page.tsx
  - app/anbindung/typen.ts
  - docs/oberflaeche/designsystem.md
grundlage: []
verwandt: [0078, 0082, 0109, 0113]
ersetzt:
geprueft: entfaellt
---

## Kontext

Jede hochgeladene Datei liegt dauerhaft in der Ablage (Migration 0011, Bucket
`belege`), und seit ADR 0113 trägt jedes Blatt einen Namen aus dem Gelesenen:
„Mietvertrag – Grünleswiesen 21 – 1. OG". Beides war für den Vermieter
unsichtbar.

**Die Oberfläche zeigte den Namen nirgends.** Der Vertrag der Oberfläche
(`app/anbindung/typen.ts`) kannte das Feld nicht, und an allen sechs Stellen —
Dateilisten des Uploads, Kartentitel beim Prüfen, Bestätigen-Seite,
Rechenproben der Umlage, Belegliste, einzelner Beleg — stand der rohe
Dateiname: `IMG_4821.jpg`. ADR 0113 hatte die Anzeige ausdrücklich offen
gelassen.

**Nach der Einrichtung gab es keinen Ort für die Dokumente.** Die Seite
„Belege" führt nur Kostenbelege (ADR 0078): Rechnungen mit Absender, Betrag,
Kostenarten und Zahlungsstand. Ein Mietvertrag oder die eigene
Betriebskostenabrechnung stehen dort nicht — richtig für eine Rechnungsliste,
aber dann ist die Datei nach dem Prüfschritt der Einrichtung nirgends mehr zu
finden, obwohl sie im Speicher liegt. Wer wissen will, ob sein Vertrag zu
Wohnung 2 abgelegt ist, hat keine Tür dorthin.

Der Projektinhaber hat am 2026-09-20 beides entschieden: der gebildete Name
soll überall stehen, der Originalname ist ohne Belang; und die Leiste bekommt
einen Punkt „Dokumente".

## Entscheidung

**Die Hauptnavigation trägt einen achten Punkt „Dokumente"**, hinter „Belege"
und vor „Abrechnungen", mit dem Blatt-Zeichen (`file`).

**Die Seite `/dokumente` ist das Archiv:** eine Zeile je abgelegter Datei,
gleich welcher Art, neueste zuerst. Spalten: Abgelegt (Datum), Dokument (der
Name aus ADR 0113), Art, Objekt, Stand. Filter: Suche über Name und Objekt,
Objekt, Art — die Art-Liste zeigt nur, was im Bestand vorkommt. Der Stand hat
vier Werte und rechnet nichts: geprüft, nicht lesbar, gelesen, abgelegt.

**Die Seite `/dokumente/[id]` zeigt das Blatt**, in derselben Ansicht wie die
Prüfbildschirme der Einrichtung (`components/blattpruefer.tsx`), aber ohne
Rahmen: hier wird nachgesehen, nicht geprüft und nicht übernommen. Ist das
Dokument ein Kostenbeleg, führt ein Knopf „Als Rechnung öffnen" zu seiner
Erfassung unter „Belege".

**Der gebildete Name ersetzt den Dateinamen überall.** `Beleg` im Vertrag der
Oberfläche führt `name`; keine Stelle zeigt `original_dateiname` mehr. Das
Feld bleibt als Zeichen dafür, dass eine Datei liegt, und als Transportfeld
des Uploads. Der Mock nähert den Namen an — Art in Worten, dahinter der
Dateiname ohne Endung —, weil er beim Normalisieren weder Vorschlag noch Haus
kennt.

**Keine Erfassung auf der Dokumente-Seite.** Wer eine Rechnung bearbeitet,
tut das unter „Belege". Die Dokumente-Seite legt nichts an, ändert nichts und
löscht nichts.

## Begründung

**Ein Archiv ohne Tür ist keins.** Die Dateien liegen seit der ersten
Einrichtung im Speicher; dass niemand sie sah, machte den Upload zu einem
Weg ohne Rückweg. Der Punkt in der Leiste ist die Tür.

**Nicht die Belegliste erweitern.** Sie ist eine Arbeitsliste: Status,
Zahlungsstand, offene Punkte je Rechnung. Ein Mietvertrag hat keinen Betrag,
keinen Absender und nichts zu bezahlen; in dieser Liste wäre er eine Zeile aus
Strichen. Zwei Listen mit zwei Zwecken sind klarer als eine mit Ausnahmen.

**Hinter „Belege".** Beides sind Unterlagen, und die Belege sind die Arbeit
daran, die Dokumente das Nachschlagen. Arbeit vor Archiv, wie „Finanzen" nach
den Abrechnungen steht (ADR 0109).

**Der Name statt des Dateinamens, und nur der Name.** Der Vermieter sucht nach
Haus, Wohnung und Art, nicht nach dem, was seine Kamera vergeben hat. Beide
nebeneinander zu zeigen hieße, jede Zeile mit einer Angabe zu verlängern, die
niemand liest — der Projektinhaber hat den Originalnamen für ohne Belang
erklärt.

**Dieselbe Blattansicht wie beim Prüfen.** Sie kann Fotos und PDFs, blättert
und lädt die signierten Adressen nach. Eine zweite Ansicht wäre eine zweite
Wahrheit darüber, wie ein Blatt aussieht.

## Verworfene Alternativen

**Mietverträge und Abrechnungen in die Belegliste aufnehmen.** Siehe
Begründung: eine Arbeitsliste mit Zeilen, an denen es nichts zu arbeiten gibt.

**Die Dokumente je Haus unter „Objekte" zeigen, ohne eigenen Punkt.** Dann
wäre eine Datei ohne Zuordnung — ein Blatt, das noch keinem Haus gehört —
nirgends. Und wer eine Rechnung sucht, weiß nicht immer, zu welchem Haus sie
gehört; genau das steht auf ihr.

**Den Originalnamen klein unter dem gebildeten Namen zeigen.** Erwogen für
den Fall, dass der Vermieter seine Datei am Kameranamen wiedererkennt.
Verworfen auf Ansage des Projektinhabers: der Name aus dem Gelesenen ist der
Name.

**Ein Umbenennen von Hand.** Bleibt offen in ADR 0113; es braucht eine
Spalte, die dort verworfen wurde, und gehört nicht zu dieser Entscheidung.

## Folgen

- 2026-09-20: `components/hauptnavigation.tsx` hat acht Punkte;
  `docs/oberflaeche/designsystem.md` nennt den Punkt an beiden Stellen. Die
  Seiten `app/(anwendung)/dokumente/page.tsx` und `[id]/page.tsx` sind neu.
  Das ist die Oberfläche und kommt in einer eigenen Einreichung.
- 2026-09-20: `Beleg` in `app/anbindung/typen.ts` führt `name`;
  `app/anbindung/http.ts` nennt es ausdrücklich, `app/anbindung/mock.ts`
  nähert es an. ADR 0113 ist unter Folgen fortgeschrieben und der offene Punkt
  zur Anzeige abgehakt.
- 2026-09-20: Die Liste holt alle Belege und sortiert im Browser. Bei
  Hunderten Dokumenten ist das noch kein Problem; eine Seite mit Blättern kommt,
  wenn es eines wird.

- 2026-09-30: Ersetzt durch ADR 0237. Rechnungen und alle übrigen Dokumente
  stehen auf einer Seite „Dokumente", gefiltert über Schalter; der Punkt
  „Belege" entfällt. Das Wort „Archiv" für die ganze Seite gilt nicht mehr,
  es gehört seit ADR 0227 den Dokumenten ohne Wirkung.

## Offene Punkte

- 2026-09-20: Die Dokumente-Seite kann nichts löschen. Entfernen gibt es nur
  in den Dateilisten des Uploads. Ob das Archiv einen Weg zum Löschen braucht
  — und was dann mit einem übernommenen Vertrag geschieht —, ist nicht
  entschieden.
- 2026-09-20: Kein Herunterladen. Die Blattansicht zeigt, gibt aber nichts
  her; ADR 0113 hält fest, dass der Name beim Herunterladen ohnehin noch der
  alte wäre.
- 2026-09-20: Der Rundgang (`components/tour/schritte.ts`) kennt den neuen
  Punkt nicht. Ob er einen Schritt bekommt, entscheidet, wer den Rundgang
  pflegt.
- 2026-09-20: Der Punkt trägt keinen Zähler. Was neben „Dokumente" stehen
  könnte — ungelesene Blätter, unzugeordnete Dateien —, ist offen.
