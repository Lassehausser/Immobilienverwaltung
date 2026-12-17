---
id: 0049
titel: Hindernisse verlassen den Kern als Befund, der Satz dazu gehoert der Oberflaeche
status: entschieden
datum: 2026-09-05
bereich: betrieb
betrifft:
  - lib/rechnen.ts
  - app/texte/hindernisse.ts
  - app/erfassung.tsx
grundlage: []
verwandt: [0043, 0048]
ersetzt:
geprueft: entfaellt
---

## Kontext

Deutsche Saetze standen an vier Stellen im Kern: in `hindernisse()` in
`lib/rechnen.ts`, in den vier `offenePunkte*`-Funktionen in `lib/modell.ts`, und
in den geworfenen Meldungen von `lib/abrechnung/zeit.ts` und `umlage.ts`.

Nach ADR 0043 gehoert `lib/` dem Gruender. Wer die Oberflaeche baut, konnte also
keinen einzigen Satz umformulieren, den der Vermieter zu sehen bekommt, ohne
eine Freigabe zu brauchen.

Beim Nachsehen zeigte sich, dass die vier Stellen nicht dasselbe Problem sind:

- **`hindernisse()`** liefert neun echte Saetze, die die Oberflaeche
  unveraendert als Liste anzeigt.
- **`offenePunkte*`** liefert keine Saetze, sondern **Feldbezeichnungen**:
  `'Bezeichnung'`, `'Straße'`, `'Gesamtfläche'`. Die Oberflaeche setzt selbst
  den Rahmen darum: „Es fehlt noch: …".
- Die **geworfenen Meldungen** sind mehrzeilig, enthalten Handlungsanweisungen,
  und `rechne()` reicht sie ausdruecklich an den Nutzer durch statt in die
  Entwicklerkonsole.

## Entscheidung

`hindernisse()` gibt `Hindernis[]` zurueck statt `string[]`. Ein `Hindernis`
traegt eine `art` und die Angaben, die im Satz vorkommen, etwa den Namen des
Mietverhaeltnisses oder des Belegs.

Die Saetze stehen in `app/texte/hindernisse.ts` und gehoeren damit der
Oberflaeche.

**Nur diese eine Stelle wird umgestellt.** `offenePunkte*` bleibt unveraendert,
die geworfenen Meldungen ebenfalls; letztere reisen als
`{ art: 'rechenkern', meldung }` durch.

Die Vollstaendigkeit prueft **der Typ und kein Skript**. Die Texttabelle ist als
`{ [K in Hindernis['art']]: ... }` gebildet: eine fehlende Art meldet `tsc`,
eine erfundene ebenso.

## Begruendung

Der Ersatzname bleibt im Kern. `m.bezeichnung || 'Ein Mietverhältnis'` sieht wie
eine Formulierung aus, ist aber eine Angabe: welches Mietverhaeltnis gemeint ist,
weiss nur die Stelle, die es gefunden hat. Der Text bekommt die Angabe und
entscheidet, wie er sie einbaut.

**`offenePunkte*` wird nicht umgestellt**, weil dort keine Saetze stehen. Eine
Kennung je Feld waere eine zweite Liste neben den Typen derselben Datei —
`objekt.strasse` gaebe es dann als Feld, als Kennung und als Text. Das Problem
dort ist ein anderes: die Oberflaeche zeigt Feldnamen an, die sie nicht
vergeben hat, und wenn sie ein Formularfeld umbenennt, widerspricht die Liste
dem Formular. Die saubere Loesung waere, Feldkennung und Grund getrennt
zurueckzugeben und die Oberflaeche ihre eigenen Beschriftungen einsetzen zu
lassen. Das haengt daran, wie die Formulare gebaut werden, und diese
Entscheidung liegt bei dem, der sie baut. Sie hier vorwegzunehmen hiesse, sie
zweimal zu treffen.

**Die geworfenen Meldungen bleiben**, weil sie etwas anderes tun. Sie
beschreiben einen Datenzustand, den die Oberflaeche haette verhindern sollen,
und nennen die zulaessigen Korrekturen — bei ueberschneidenden
Mietverhaeltnissen die Zahl der ueberlappenden Tage und beide Auswege. Aus einer
solchen Meldung eine Kennung mit Angaben zu machen ist moeglich, aber es ist
siebzehnmal die Frage, welche Angaben das sind. Eigene Arbeit, eigene
Entscheidung.

**Der Typ statt eines Skripts** ist die staerkere Sicherung und die billigere.
Ein Skript muss aufgerufen werden und kann uebersehen werden; ein Typ wird bei
jedem `tsc`-Lauf geprueft, also in der CI, im Werkzeug und in der
Entwicklungsumgebung. Eine fehlende Uebersetzung ist damit ein Fehler beim
Uebersetzen und nicht erst zur Laufzeit. Der Plan sah hier eine vierte
maschinelle Pruefung vor; sie wird nicht gebraucht.

## Verworfene Alternativen

**Alle vier Stellen auf einmal umstellen.** Die naheliegende Lesart der
Aufgabe. Faellt aus, weil die vier Stellen drei verschiedene Probleme sind und
zwei davon Entscheidungen brauchen, die nicht hier getroffen werden koennen.

**Kennungen als Zeichenketten ohne Typ**, etwa `'keine_vorauszahlung'` als
`string`. Waere kuerzer und liesse einen Tippfehler unbemerkt durch. Die
Vereinigung von Objekttypen kostet ein paar Zeilen mehr und macht jeden
Tippfehler zu einem Uebersetzungsfehler.

**Die Angaben in den Text einsetzen und als fertigen Satz uebergeben.** Also
weiterhin Zeichenketten, nur aus einer Tabelle. Haette die Datei verschoben und
das Problem nicht: der Kern haette weiterhin entschieden, welcher Satz kommt.

**Eine Uebersetzungsbibliothek.** Faellt unter Regel 7 und waere fuer neun
Saetze in einer Sprache unverhaeltnismaessig.

## Folgen

`app/texte/` ist ein neuer Ordner und steht nicht in `.github/CODEOWNERS`. Er
ist damit frei, also der Oberflaeche zugeordnet — wie `app/speicher.ts` seit
ADR 0048, und ohne dass die Liste angefasst werden musste.

Die Zusicherungen in `tests/rechnen.test.ts` pruefen jetzt `h.art` statt eines
Textausschnitts. Das ist keine Testanpassung im Sinn von Regel 5: der gepruefte
Sachverhalt ist derselbe, nur seine Darstellung hat sich geaendert. Die
erwarteten **Werte** einer Abrechnung sind unberuehrt.

`Rechenbefund` traegt `gruende: Hindernis[]`. Jeder kuenftige Aufrufer — auch
der serverseitige aus ADR 0047 — bekommt Befunde und keine Saetze und muss
selbst entscheiden, wie er sie darstellt.

Doppelte Befunde fallen weiterhin heraus. Ueber Zeichenketten ging das mit einem
`Set`; Befunde sind Objekte, deshalb ueber ihre Darstellung.

## Offene Punkte

**Drei der vier Fundstellen stehen weiterhin im Kern.** `offenePunkte*` mit 29
Feldbezeichnungen, dazu siebzehn geworfene Meldungen in `zeit.ts` und
`umlage.ts`. Wer die Oberflaeche baut, kann sie nicht umformulieren. Beide sind
oben begruendet vertagt, nicht uebersehen.

**Der Fall `rechenkern` ist ein Loch in der Regel.** Er traegt fertigen Text
durch eine Tabelle, die es gerade abschaffen soll. Er steht ausdruecklich als
eigene Art da, damit das sichtbar bleibt und nicht als Versehen gelesen wird.

**Ob der Zuschnitt der neun Arten stimmt**, zeigt sich erst an der Oberflaeche.
`kein_schluessel` und `direktzuordnung_ohne_wohnung` nennen heute nur den Beleg,
nicht die Kostenart — wer den Fehler beheben will, muss ihn im Beleg suchen. Die
Angabe nachzuruesten ist billig, sobald jemand sie vermisst.
