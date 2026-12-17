---
id: 0134
titel: Die Einstellungen sind eine Liste von Bereichen, und jeder Bereich hat seine eigene Seite
status: entschieden
datum: 2026-09-19
bereich: oberflaeche
betrifft:
  - app/(anwendung)/einstellungen/page.tsx
  - app/(anwendung)/einstellungen/konto/page.tsx
  - app/(anwendung)/einstellungen/darstellung/page.tsx
  - app/(anwendung)/einstellungen/bankverbindungen/page.tsx
  - app/(anwendung)/einstellungen/zuordnung/page.tsx
  - app/(anwendung)/einstellungen/abrechnung/page.tsx
  - app/(anwendung)/start/page.tsx
  - components/einstellungen.tsx
  - docs/oberflaeche/designsystem.md
grundlage: []
verwandt: [0082, 0132, 0133]
ersetzt:
geprueft: entfaellt
---

## Kontext

Die Seite „Einstellungen" ist am 2026-09-19 zweimal gewachsen: ADR 0132 hat
das Profil als Abschnitt „Ihre Angaben" davorgesetzt, ADR 0133 die Wahl der
Darstellung dahinter. Damit stehen fünf Karten untereinander — Ihre Angaben,
Darstellung, Bankverbindungen, Zuordnung, Abrechnung —, und die erste davon ist
ein Formular mit zwölf Feldern, das beim Öffnen der Seite sofort ganz da ist.

Der Projektinhaber sieht das am selben Tag und nennt es „sehr schlecht": er
will nicht, dass die persönlichen Angaben offen auf der Seite liegen, sondern
dass man auf „Konto" oder „Persönliche Daten" drückt und sich dann alles
öffnet. Und er nennt den Maßstab: Instagram und Apple. Dort sind die
Einstellungen eine Liste von Bereichen, jede Zeile führt in ihren Bereich, und
die Liste bleibt kurz, auch wenn es hundert Einstellungen gibt. Es werden, sagt
er, noch viele dazukommen.

Was die Seite heute schon zeigt, ohne dass jemand es gewählt hätte: den
Stand der Bankverbindungen, drei Schalter, zwei nur lesbare Werte der
Abrechnung. Nichts davon braucht man beim Öffnen; man kommt für genau eines.

## Entscheidung

**`/einstellungen` ist eine Liste von Bereichen, nicht mehr die Bereiche
selbst.** Eine Karte, eine Zeile je Bereich: Titel, darunter in Kleintext, was
dort gerade eingestellt ist, rechts ein Pfeil. Die ganze Zeile ist der Verweis.
Heute fünf Bereiche, in dieser Reihenfolge: **Konto** (Name, Rechtsform,
Anschrift), **Darstellung**, **Bankverbindungen**, **Zuordnung**,
**Abrechnung**.

**Jeder Bereich hat seine eigene Seite unter `/einstellungen/<bereich>`.**
Oben der Verweis „Zu den Einstellungen", dann H1 mit dem Namen des Bereichs,
dann sein Inhalt — das, was bisher als Karte auf der Übersicht stand. Kein
Aufklappen auf der Übersicht: ein Bereich ist ein Ort, an den man geht und von
dem man zurückkommt.

**Die Zeile sagt, was gilt.** Unter „Konto" steht der Anzeigename und der Ort;
unter „Darstellung" die Wahl; unter „Bankverbindungen" die Zahl der Konten
oder „Noch kein Bankkonto verbunden"; unter „Zuordnung" und „Abrechnung" der
Stand der Schalter beziehungsweise Beginn und Frist. Wer nur nachsehen will,
muss die Seite nicht öffnen.

**Ein neuer Bereich ist eine neue Zeile und eine neue Seite.** Er wird nicht
als sechste Karte auf die Übersicht gesetzt. Was zu einem bestehenden Bereich
gehört — E-Mail und Passwort zum Konto —, kommt auf dessen Seite.

**Verweise führen in den Bereich, nicht auf die Übersicht.** Die Startseite
schickt „Anschrift eintragen" auf `/einstellungen/konto` und „Bankkonto
verbinden" auf `/einstellungen/bankverbindungen`.

## Begründung

Eine Liste, weil sie nicht wächst. Fünf Karten untereinander sind heute
schon zu viel, und die zehnte wäre unauffindbar. Fünf Zeilen mit einem Satz
darunter überblickt man in einer Sekunde, und die zwanzigste Zeile ebenso.

Eigene Seiten statt Aufklappen, weil ein Formular mit zwölf Feldern und
eigenem Speichern ein Ort ist und kein Absatz. Aufgeklappt stünde es zwischen
zwei anderen Bereichen, und „Speichern" gehörte plötzlich zu einer Liste. Auf
seiner eigenen Seite hat es einen Kopf, einen Knopf und einen Weg zurück — wie
Mietverhältnisse und Umlagepraxis beim Objekt (ADR 0132).

Der Stand in der Zeile, weil das der Unterschied zwischen einer Liste und
einem Menü ist. Apple schreibt neben „WLAN" den Namen des Netzes; wer nur
wissen will, ob er verbunden ist, öffnet nichts. Dasselbe hier.

Konto und nicht „Persönliche Daten", weil der Bereich wachsen wird: E-Mail,
Passwort, später Abmelden gehören zum Konto und nicht zu den Daten. Der
Projektinhaber hat beide Namen genannt; „Konto" trägt beides.

## Verworfene Alternativen

**Aufklapper auf der Übersicht** — auf „Konto" drücken, das Formular klappt
darunter auf. Das ist das Wort des Projektinhabers („dann öffnet sich alles"),
aber nicht sein Maßstab: weder Instagram noch Apple klappen auf, beide gehen
in eine Seite. Und ein aufgeklapptes Formular hat kein Ende, an dem der
Speichern-Knopf zu Hause ist.

**Ein Reiter je Bereich auf einer Seite.** Reiter tragen Inhalte derselben
Art (die Jahre bei den Objekten); Konto und Bankverbindungen sind
verschiedene Dinge. Und Reiter wachsen in die Breite, die auf dem Handy nicht
da ist.

**Eine zweispaltige Seite, links die Liste, rechts der Bereich** — wie
Instagram am Desktop. Das ist auf dem Desktop schön und auf dem Handy dasselbe
wie eigene Seiten, nur mit mehr Code. Die mobile Fassung ist noch nicht
gebaut (Designsystem, „Offene Punkte"); eigene Seiten sind der Weg, der auf
beiden Breiten stimmt. Die Spalte kann später auf dem Desktop dazukommen,
ohne dass sich die Seiten ändern.

**Die Übersicht lassen und nur das Profil einklappen.** Behebt den einen
Anstoß und nicht die Sache: die Seite bliebe eine Aneinanderreihung von
Karten und wüchse weiter.

## Folgen

- 2026-09-19: Die Oberfläche kommt in einer eigenen Einreichung: die Übersicht
  als Liste mit dem Baustein `components/einstellungen.tsx` (Zeile und
  Seitenrahmen der Bereiche), fünf Seiten unter `/einstellungen/`, die zwei
  Verweise der Startseite, und der Absatz zu den Einstellungen in
  `docs/oberflaeche/designsystem.md`. Die Zahl der Seiten in `docs/STAND.md`
  steigt um fünf.
- 2026-09-19: Der Rundgang zeigt weiter auf den Kopf der Übersicht
  (`ANKER.einstellungenKopf`); sein Text nennt die Bereiche, nicht die Karten.
- 2026-09-19, später: **Die Zeile ist eine Zeile.** Die erste Fassung trug den
  Stand als zweiten Satz unter dem Titel; dem Projektinhaber war die Liste so
  „messy" und erdrückend. Jetzt wie bei Apple: drei Gruppen mit kleiner
  Überschrift (Persönliche Daten · Anwendung · Abrechnung), je Bereich links ein Zeichen,
  dann der Name, rechts in Grau ein kurzer Wert — Name, ein Wort, ein Datum —
  und der Pfeil. Der Satz „darunter in Kleintext" in der Entscheidung gilt
  damit nicht mehr, alles Übrige bleibt. Eine Klappliste hatte der
  Projektinhaber ebenfalls zugelassen; die Seiten bleiben, weil Apple es so
  macht und die Begründung oben weiter trägt.

## Offene Punkte

- [ ] 2026-09-19: Ob die Übersicht am Desktop einmal zur linken Spalte neben
  dem Bereich wird, ist offen und hängt an der mobilen Fassung.
- [ ] 2026-09-19: E-Mail und Passwort des Kontos gibt es im Vertrag nicht zum
  Ändern; sobald der Server das kann, kommen sie auf die Seite „Konto".
