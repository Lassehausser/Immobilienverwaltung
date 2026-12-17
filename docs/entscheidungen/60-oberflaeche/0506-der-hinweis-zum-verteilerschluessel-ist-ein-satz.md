---
id: 0506
titel: Der Hinweis zum Verteilerschlüssel an der Rechnung ist ein Satz, ohne Datum und ohne „Begründung damals“, und an keinem Paragraphen steht „nicht anwaltlich geprüft“
status: entschieden
datum: 2026-11-16
bereich: oberflaeche
betrifft:
  - components/rechnungsmaske.tsx
  - components/umlagepraxis.tsx
  - components/positionstabelle.tsx
grundlage: []
verwandt: [0176, 0034, 0293, 0306, 0334, 0474]
ersetzt:
geprueft: nein
---

## Kontext

Am Infoknopf „Wie wird verteilt?“ der Rechnungsmaske stand im Testlauf vom
2026-11-15 (#1725, Notiz 18):

> Vorbelegt aus der bestätigten Praxis Ihres Objekts: Wohnfläche — aus Ihrer
> Abrechnung, bestätigt am 08.10.2026, gilt seit 2026. Sie können abweichen;
> die Praxis bleibt dabei, wie sie ist. Begründung damals: „in der
> Abrechnung geprüft“.

Lasse: „Der Text ist nicht gut“. Drei Sätze, gegen ADR 0334 Punkt 4
(höchstens zwei Sätze, keine Begründung der Programmlogik), mit Wörtern des
Systems („Praxis“, „vorbelegt“). Die „Begründung damals“ hat niemand
geschrieben: beim Übernehmen der eigenen Abrechnung setzt der Server den
festen Vermerk „in der Abrechnung geprüft“ (ADR 0293), und die Maske zitiert
ihn in Anführungszeichen, als stamme er vom Vermieter. Der Satz zur Abweichung
stand da, obwohl nichts abwich.

Der Text folgt ADR 0176, die in ihrer Entscheidung verlangt: Schlüssel,
Herkunft, Bestätigungsdatum, seit wann er gilt, darunter die Begründung von
damals und der Verweis auf das Dokument.

Am Infoknopf der Kostenart stand zugleich „Grundlage: § 2 Nr. 17 BetrKV
(nicht anwaltlich geprüft)“ (Notiz 19). Lasse: „das nicht anwaltlich geprüft
ist nicht gut wenn dass da steht“. Mit #1733 ist der Zusatz schon aus der
Oberfläche entfernt; eine Entscheidung dazu gab es nicht.

## Entscheidung

Diese Entscheidung ersetzt ADR 0176 im Absatz „Die Vorbelegung nennt ihre
Herkunft in einem Satz am Feld“ und im Absatz „Eine Abweichung wird genannt,
nicht gesperrt“, soweit er den Wortlaut betrifft. Alles Übrige an ADR 0176
gilt weiter: die Praxis belegt vor, der Katalog nie; das Stichjahr; ein
gesetzter Schlüssel wird nicht überschrieben; eine Abweichung wird genannt,
nicht gesperrt; „nicht umlagefähig“ ist ein Eintrag der Auswahl.

1. **Ein Satz: Schlüssel und Herkunft.** Stammt der Schlüssel aus der
   eigenen Abrechnung, heißt er etwa „Wohnfläche, wie in Ihrer Abrechnung
   2025.“ Das Jahr ist das Abrechnungsjahr des Dokuments, aus dem die Zeile
   stammt. Für die übrigen Herkünfte (vom Vermieter gewählt, aus dem Vorjahr,
   aus dem Katalog übernommen) gilt dieselbe Form: Schlüssel, Komma, woher er
   kommt. Den Wortlaut je Herkunft setzt, wer die Anzeige baut, nach ADR 0334.
2. **Darunter der Verweis aufs Dokument**, wenn es eins gibt: „In der
   Abrechnung nachsehen“.
3. **Kein Bestätigungsdatum, kein „gilt seit“, keine „Begründung damals“**
   im Text an der Rechnung. Der Server liefert diese Angaben weiter; sie
   stehen nur nicht mehr im Satz. Ein fester Vermerk des Servers wird nie
   als Zitat des Vermieters gezeigt.
4. **Der Satz zur Abweichung steht nur, wenn abgewichen wird**, und lautet
   (Lasse, 2026-11-16): „Der gewählte Verteilerschlüssel weicht von Ihrem
   Verteilerschlüssel in der Abrechnung 2025 ab (Wohnfläche).“ Jahr und
   Schlüssel aus der Praxiszeile, für die anderen Herkünfte sinngemäß. Ohne
   Abweichung steht kein Satz dazu, auch kein „Sie können abweichen“.
5. **An keinem Paragraphen im Produkt steht „nicht anwaltlich geprüft“.**
   Der Paragraph selbst bleibt im Infoknopf. Der Prüfstand wird weiter dort
   geführt, wo ADR 0034 ihn verlangt: an der Fachaussage, an der
   Entscheidung und in der Karte unter „Rechtlich ungeprüft“.

## Begründung

Ein Satz, weil der Vermieter am Infoknopf eine Frage hat („Woher kommt
das?“) und eine Antwort braucht, keine Herleitung. Datum und „gilt seit“
beantworten eine Frage, die er an dieser Stelle nicht stellt; wer sie hat,
findet sie im Dokument, auf das der Verweis zeigt.

Die „Begründung damals“ fällt weg, weil sie bei der eigenen Abrechnung,
dem häufigsten Fall, immer derselbe Vermerk des Servers ist. In
Anführungszeichen gesetzt behauptet sie, der Vermieter habe etwas
geschrieben, was er nie geschrieben hat.

Der Abweichungssatz nur bei Abweichung, weil ein Hinweis, der immer
dasteht, nicht mehr gelesen wird, und weil ADR 0176 ihn ohnehin nur für
diesen Fall vorsah.

„Nicht anwaltlich geprüft“ fällt weg, weil Lasse es so entschieden hat
(#1725, Frage 23). Die Folge, die ihm dabei vorgelegt wurde: ein Vermieter
liest den Paragraphen dann als gesichert. Ob das ohne Hinweis vertretbar
ist, ist eine Rechtsfrage und nicht geprüft. Der Zusatz an jedem Paragraphen
hat dem Vermieter nicht gesagt, was er tun soll, und das Produkt unsicher
wirken lassen; die Pflicht aus ADR 0034, den Prüfstand zu führen, ist eine
Pflicht nach innen und bleibt.

## Verworfene Alternativen

**ADR 0176 ganz ersetzen.** Ausgefallen: der größte Teil gilt unverändert,
und eine Nachfolgerin müsste ihn wörtlich wiederholen.

**Datum behalten, nur die Begründung streichen.** Kürzer, aber weiter zwei
Aussagen in einem Satz. Lasse hat den kurzen Satz gewählt (Frage 22).

**Den Hinweis „nicht anwaltlich geprüft“ einmal zentral zeigen, etwa im
Account.** Nicht vorgeschlagen worden und nicht gewählt; offen, falls die
Rechtsfrage es verlangt.

## Folgen

- Die Anzeige baut Nico: `vorbelegungFuer` und `verteilungInfo` in
  `components/rechnungsmaske.tsx`, die Herkunftstexte in
  `components/umlagepraxis.tsx`. Am Server ändert sich nichts.
- ADR 0176 bekommt unter Folgen eine Zeile, die auf diese Entscheidung
  zeigt; ihr Status bleibt `entschieden`.
- Punkt 5 ist mit #1733 schon umgesetzt, geprüft durch
  `components/__tests__/ohne-anwaltlich-1725.test.ts`.

## Offene Punkte

- Ob der Paragraph ohne Hinweis auf den Prüfstand stehen darf, ist eine
  Rechtsfrage. Sie gehört zu derselben Durchsicht wie #1553 und #1743.
