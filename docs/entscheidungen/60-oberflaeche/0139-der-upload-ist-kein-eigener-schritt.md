---
id: 0139
titel: Der Upload ist kein eigener Schritt, sondern der Weg zum Objekt
status: ersetzt
datum: 2026-09-20
bereich: oberflaeche
betrifft:
  - components/fortschritt.tsx
  - app/einrichtung/upload/page.tsx
  - app/einrichtung/upload/mietvertraege/page.tsx
  - app/einrichtung/upload/mietvertraege/pruefen/page.tsx
  - app/einrichtung/upload/objekte/page.tsx
  - app/einrichtung/upload/abrechnung/page.tsx
  - app/einrichtung/upload/abrechnung/pruefen/page.tsx
  - app/einrichtung/upload/abrechnung/umlage/page.tsx
  - app/einrichtung/upload/rechnungen/page.tsx
  - app/einrichtung/upload/bestaetigen/page.tsx
  - docs/oberflaeche/designsystem.md
  - docs/oberflaeche/onboarding-texte.md
  - docs/oberflaeche/projekt.md
grundlage: []
verwandt: [0080, 0091, 0098, 0112, 0124]
ersetzt:
geprueft: entfaellt
---

## Kontext

Die Einrichtung hatte seit dem 2026-09-07 sechs Punkte in der
Fortschrittsleiste: Konto, Profil, **Upload**, Objekt, Mieter, Abschluss. Der
Upload war der dritte, mit acht Teilschritten in einer eigenen Zeile darunter.

Er ist aber kein Ziel neben dem Objekt, sondern ein Weg dorthin. Die erste
Seite des Uploads stellt genau diese Frage — „Ja, ich will den
Dokumenten-Upload nutzen" oder „Nein, ich gebe die Daten selbst ein" —, und
das Nein führt direkt nach `/einrichtung/objekt`. Wer es wählt, sieht in der
Leiste also einen Punkt, den er vollständig überspringt. Wer Ja wählt, sieht
zwei Punkte für eine Sache: der Upload legt Häuser und Wohnungen an, und der
Punkt „Objekt" daneben tut dasselbe von Hand.

Der Projektinhaber hat das am 2026-09-20 beanstandet: „sonst haben wir einen
Extra Schritt der eigentlich unnötig ist."

## Entscheidung

Die Leiste zeigt **fünf** Punkte: Konto, Profil, Objekt, Mieter, Abschluss.

Am Ablauf ändert sich nichts. Die Seiten unter `/einrichtung/upload/` bleiben,
wo sie sind, samt ihrer Teilschrittzeile; sie melden der Leiste nur „objekt"
statt „upload". Die Frage am Anfang bleibt die erste Seite des Schritts, und
„Nein" legt das Haus von Hand an wie zuvor.

## Begründung

**Ein Punkt in der Leiste ist ein Versprechen über einen eigenen Abschnitt.**
Der Upload ist keiner: er ist die Art, wie das Objekt entsteht. Zwei Punkte
für ein Ergebnis lesen sich wie zwei Ergebnisse.

**Für die Hälfte der Nutzer war der Punkt schlicht falsch.** Wer die Frage mit
Nein beantwortet, durchläuft ihn nie. Ein übersprungener Punkt in einer Leiste,
die den Fortschritt zeigen soll, ist keine Auskunft, sondern eine Irritation.

**Die feinere Gliederung gibt es schon.** Die Teilschrittzeile unter der
Überschrift führt Mietverträge, Prüfen, Häuser, Abrechnung, Blätter, Umlage,
Rechnungen, Bestätigen. Sie sagt genauer, wo man ist, als der eine Punkt es
je konnte — und sie bleibt unverändert.

**Die Adressen bleiben.** Der Server nennt als nächsten Schritt Pfade wie
`upload/mietvertraege` (`lib/server/profil.ts`); Lesezeichen und der
Wiedereinstieg (ADR 0124) zeigen dorthin. Eine Umbenennung der Leiste fasst
davon nichts an.

## Verworfene Alternativen

**Den Punkt lassen und nur anders beschriften.** Trifft den Einwand nicht:
beanstandet ist der zusätzliche Schritt, nicht sein Name.

**Die Upload-Seiten nach `/einrichtung/objekt/…` umziehen.** Wäre die
gründliche Fassung derselben Entscheidung. Verworfen, weil sie jede Adresse
ändert: gespeicherte Wiedereinstiegspfade, die Antwort des Servers auf
„wo weiter?" und alles, was auf diese Pfade zeigt. Der Gewinn wäre keiner,
den der Vermieter sieht.

**Den Schritt in „Objekte" umbenennen.** Naheliegend, weil er jetzt mehr
umfasst als ein Haus. Nicht verlangt und nicht entschieden — siehe Offene
Punkte.

## Folgen

- `components/fortschritt.tsx`: der Eintrag `upload` fällt aus `SCHRITTE`.
  `Schrittschluessel` führt ihn damit nicht mehr, und ein `aktuell="upload"`
  wäre ein Typfehler.
- Die neun Seiten unter `/einrichtung/upload/` melden `aktuell="objekt"`.
- Die Leiste hat fünf Punkte; der dritte ist während des ganzen Uploads der
  aktuelle.
- Dokumentation an vier Stellen nachgezogen: `designsystem.md` („sechs
  Schritte"), `onboarding-texte.md` (Reihenfolge und die Aufzählung der
  Punkte), `projekt.md` (die sechs Hauptschritte), `docs/STAND.md`.

## Offene Punkte

- 2026-09-20: **Der Schritt heißt weiter „Objekt".** Er umfasst jetzt auch
  Mietverträge, die eigene Abrechnung, die Umlagepraxis und die Rechnungen.
  Ob der Name das noch trägt, ist nicht entschieden; „Objekte" oder „Daten"
  wären Kandidaten.
- 2026-09-20: **Die Pfade heißen weiter `/einrichtung/upload/…`.** Das ist
  Absicht (siehe Verworfene Alternativen), aber Adresse und Leiste sagen jetzt
  Verschiedenes. Wer die Pfade eines Tages umzieht, sollte beides zugleich tun.
