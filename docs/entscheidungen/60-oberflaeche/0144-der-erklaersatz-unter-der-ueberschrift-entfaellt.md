---
id: 0144
titel: Der Erklärsatz unter der Überschrift entfällt
status: entschieden
datum: 2026-09-20
bereich: oberflaeche
betrifft:
  - components/seitenrahmen.tsx
  - app/einrichtung/konto/page.tsx
  - app/einrichtung/profil/page.tsx
  - app/einrichtung/mietverhaeltnisse/page.tsx
  - app/einrichtung/abschluss/page.tsx
  - app/einrichtung/upload/mietvertraege/page.tsx
  - app/einrichtung/upload/mietvertraege/pruefen/page.tsx
  - app/einrichtung/upload/objekte/page.tsx
  - app/einrichtung/upload/abrechnung/page.tsx
  - app/einrichtung/upload/abrechnung/pruefen/page.tsx
  - app/einrichtung/upload/abrechnung/umlage/page.tsx
  - app/einrichtung/upload/rechnungen/page.tsx
  - app/einrichtung/upload/bestaetigen/page.tsx
  - app/(anwendung)/objekte/[id]/page.tsx
  - app/(anwendung)/hilfe/page.tsx
  - app/erfassung.tsx
  - app/erfassung/page.tsx
  - docs/oberflaeche/designsystem.md
  - docs/oberflaeche/onboarding-texte.md
grundlage: []
verwandt: [0135, 0140]
ersetzt:
geprueft: entfaellt
---

## Kontext

Unter jeder Überschrift der Einrichtung stand ein Satz, der die Seite erklärte:
„Je Wohnung ein Vertrag. Daraus entstehen Haus, Wohnung und Mietverhältnis.",
„Erfassen Sie Ihre Kontaktdaten und Ihre Besitzverhältnisse.", „Alles, was seit
Beginn des Abrechnungszeitraums angefallen ist." Elf Seiten trugen ihn über
`einleitung` am `Seitenrahmen`, dazu zwei Seiten der Anwendung über
`unterzeile` und die alte Erfassungsmaske über `p.einleitung`.

Das Designsystem führt seit dem 2026-09-14 die Regel, dass Erklärungen hinter
einem Knopf stehen und nicht offen auf der Seite: „Erklärungen, die jeder
liest, kosten alle Zeit, die nur manche brauchen." Es nennt dort selbst
„Einleitungsabsätze unter jeder Überschrift" als das, was immer wieder
zurückkommt. Für Info-Knöpfe und Aufklapper ist die Regel durchgesetzt, für
den Satz unter der Überschrift war sie es nie.

Der Projektinhaber hat ihn am 2026-09-20 gestrichen: „Kannst du bitte alle
Texte die unter der Überschrift … rausnehmen, die sind nicht notwendig. Bitte
wirklich überall."

## Entscheidung

Unter einer Seitenüberschrift steht kein Erklärsatz mehr. Die Eigenschaft
`einleitung` am `Seitenrahmen` entfällt ersatzlos; damit kann sie nicht
zurückkommen, ohne dass jemand den Baustein ändert.

**An ihrer Stelle steht, wo etwas zu sagen bleibt, ein Info-Knopf neben der
Überschrift.** Der `Seitenrahmen` nimmt dafür `info` entgegen. Heute nutzt ihn
genau eine Seite: die Mietverträge, wo der Satz über die Prüfung vor dem
Speichern eine Zusage ist und keine Beschreibung.

**Datenzeilen bleiben.** Die `unterzeile` am `Seitenkopf` der Anwendung trägt
Eckdaten — „Wirtschaftsjahr 2025 · 01.01. bis 31.12.", eine Anschrift, „12
Rechnungen". Das ist keine Erklärung, sondern der Zustand der Seite. Nur die
zwei Stellen, an denen dort ein erklärender Satz stand, sind entfallen.

## Begründung

**Die Regel gab es schon, sie war nur nicht zu Ende geführt.** Das
Designsystem verbietet den dauerhaft offenen Erklärkasten und nennt den
Einleitungsabsatz beim Namen. Ein Satz, der unter jeder Überschrift steht,
ist derselbe Kasten ohne Rahmen.

**Die Überschrift sagt es meistens schon.** „Rechnungen des laufenden Jahres"
über einer Ablagefläche braucht darunter nicht den Satz, dass hier die
Rechnungen des laufenden Jahres abzulegen sind. Wo der Satz mehr sagte als die
Überschrift, sagt er es jetzt hinter dem Info-Knopf.

**Der Weg für das, was wirklich nötig ist, steht schon.** Info-Knopf am Feld,
an der Überschrift, an der Gruppe (ADR 0135 für die schwebende Form). Es
entsteht kein neuer Mechanismus, nur ein Anschluss am Seitenrahmen.

## Verworfene Alternativen

**Die Sätze kürzen statt streichen.** Ein kurzer überflüssiger Satz ist ein
überflüssiger Satz. Und die Kürzung hätte jede Seite einzeln zur Ermessensfrage
gemacht — genau so ist der Absatz beim letzten Mal zurückgekommen.

**`einleitung` als Eigenschaft stehen lassen und nur nirgends benutzen.** Dann
steht sie in der Signatur, und die nächste Seite bekommt wieder eine. Was
wegfällt, fällt aus dem Baustein.

**Auch die Datenzeile der Anwendung streichen.** Sie sagt, welches Jahr, welche
Anschrift, wie viele Rechnungen. Das ist der Inhalt der Seite in einer Zeile
und nicht ihre Erklärung.

**Die alte Erfassungsmaske auslassen.** Sie ist auf dem Weg hinaus, aber sie
ist erreichbar, und „überall" hieß überall. Ihre sieben Absätze sind mit
weggefallen.

## Folgen

- `components/seitenrahmen.tsx`: `einleitung` ist fort, `info` ist neu und
  setzt den `Infoknopf` neben die H1.
- Elf Seiten der Einrichtung verlieren ihren Satz; die Mietverträge-Seite
  bekommt stattdessen `info`.
- `app/(anwendung)/objekte/[id]/page.tsx` („Das Haus und seine Wohnungen.")
  und `app/(anwendung)/hilfe/page.tsx` („Der Rundgang und Antworten auf
  häufige Fragen.") verlieren ihre erklärende Unterzeile; die Datenzeilen
  daneben bleiben.
- `app/erfassung.tsx` und `app/erfassung/page.tsx`: sieben Absätze `p.einleitung`
  entfallen.
- `components/__tests__/erklaerungen.test.ts` läuft unverändert grün — die
  Regel dort prüft Aufklapper und Info-Knöpfe, nicht die Einleitung.

## Offene Punkte

- 2026-09-20: **Der Satz „Hinter jedem Feld steht ein Fragezeichen …"** in der
  alten Erfassungsmaske ist mit entfallen. Er erklärte eine Bedienung, nicht
  eine Seite. Solange die Maske noch erreichbar ist, fehlt dort dieser Hinweis;
  er käme als Info-Knopf an der Überschrift zurück, wenn er gebraucht wird.
- 2026-09-20: **Keine maschinelle Prüfung.** Dass unter einer Überschrift kein
  Absatz zurückkommt, hängt am weggefallenen Baustein — für `p`-Absätze in
  einzelnen Seiten gibt es keinen Riegel.
