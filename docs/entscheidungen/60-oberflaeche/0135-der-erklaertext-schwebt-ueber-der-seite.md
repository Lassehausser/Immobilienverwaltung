---
id: 0135
titel: Der Erklärtext hinter dem Info-Knopf schwebt über der Seite, statt sie zu verschieben
status: entschieden
datum: 2026-09-19
bereich: oberflaeche
betrifft:
  - components/feld.tsx
  - components/schale.tsx
  - components/auswahl.tsx
  - app/globals.css
  - docs/oberflaeche/designsystem.md
grundlage: []
verwandt: [0108, 0131]
ersetzt:
geprueft: entfaellt
---

## Kontext

Der Info-Knopf (`Infoknopf` in `components/feld.tsx`) erklärt ein Feld oder
eine Überschrift, deren Zweck sich nicht aus dem Namen ergibt. Seit dem
2026-09-07 klappt er einen Text **unter** dem Feld auf (`Infotext`), seit dem
2026-09-19 auch beim Schweben der Maus (#167). Der aufgeklappte Text nimmt Platz
ein: alles darunter rutscht nach unten, und beim Schließen wieder hinauf. Mit
dem Schweben ist das öfter zu sehen als vorher — eine Maus, die über ein
Formular fährt, schiebt es auseinander und wieder zusammen.

Der Projektinhaber sagt am 2026-09-19: „Die Infoboxen, wenn man sie öffnet,
verschieben alles. Andere Anwendungen machen es als Popup-Fenster, das über
dem anderen liegt und gehighlightet ist." Er will das auch.

Was das Designsystem dazu sagt: „Kein Hover-Tooltip" — wegen Tastfeld und
Tastatur —, und der Erklärtext ist „so breit wie das Feld, das er erklärt"
(Layout, seit dem 2026-09-19). Beides bezieht sich auf die Form des Textes
unter dem Feld, nicht auf den Knopf; der Knopf mit `aria-expanded` und
`aria-controls` bleibt.

## Entscheidung

**Der Erklärtext schwebt.** Er erscheint neben dem Info-Knopf über der Seite,
verschiebt nichts und liegt über allem, was darunter steht — eine eigene
Ebene `--ebene-schwebend` zwischen Inhalt und Rundgang. Er trägt die Form der
schwebenden Ebenen aus dem Designsystem: Grund, Haarlinie, Behälter-Radius,
`--shadow-schwebend`. Die getönte Fläche unter dem Feld gibt es nicht mehr.

**Der Knopf bleibt der Weg.** Klick öffnet und heftet an, Schweben öffnet
vorübergehend, `Escape` und ein Klick daneben schließen. `aria-expanded`,
`aria-controls` und `aria-describedby` bleiben, wie sie sind: der Text ist
weiter erreichbar, nur anders platziert.

**Der Text hängt am Knopf, nicht am Feld.** Er beginnt unter dem Knopf, links
davon ausgerichtet; steht der Knopf in der rechten Hälfte des Fensters, endet
er am Knopf. Höchstens 20rem breit und nie breiter als das Fenster abzüglich
der Ränder. Damit fällt die Regel „so breit wie das Feld" weg — ein Text, der
schwebt, hat kein Feld, dessen Breite er annehmen könnte.

**Immer nur einer.** Zwei offene Erklärtexte auf einer Seite lägen
übereinander; öffnet sich einer, schließen die anderen.

## Begründung

Schweben statt Verschieben, weil ein Formular, das bei jeder Bewegung der
Maus seine Form ändert, unruhig ist und die Felder darunter aus dem Blick
schiebt — genau das, was der Projektinhaber beschreibt. Der Text ist eine
Antwort auf eine Frage, keine Zeile des Formulars.

Am Knopf, weil der Knopf die Frage ist. Wer auf das „i" sieht, sieht die
Antwort daneben; wer weiterliest, findet das Formular unverändert vor.

Die Form der schwebenden Ebenen, weil das Designsystem sie für genau diesen
Fall vorsieht — „Keine Schatten, mit einer Ausnahme: schwebende Ebenen" —
und weil eine getönte Fläche ohne Rand über anderem Inhalt nicht als eigene
Ebene lesbar wäre.

Der Knopf bleibt, weil die Begründung von 2026-09-07 weiter trägt: Tastfeld
und Tastatur haben kein Schweben. Ein Popover ist kein Tooltip — es öffnet auf
Klick und bleibt stehen, und es hat eine Kennung, auf die das Feld zeigt.

## Verworfene Alternativen

**Ein `title`-Tooltip des Browsers.** Nicht erreichbar mit der Tastatur, nicht
auf dem Tastfeld, nicht gestaltbar, nach kurzer Zeit weg. Das Designsystem
schließt ihn aus, und das bleibt so.

**Den Platz unter dem Feld freihalten, damit nichts springt.** Dann trüge jedes
Feld mit Erklärung dauerhaft eine leere Zeile, und das Formular wäre länger, als
es ist — für Text, den die meisten nie öffnen.

**Den Text im Rundgang-Stil zeigen: alles abdunkeln, den Text in die Mitte.**
Zu schwer für einen Satz. Der Rundgang erklärt eine Seite, der Info-Knopf ein
Feld.

**Den Text am Rand der Seite in einer Spalte.** Auf dem Handy gibt es die
Spalte nicht, und auf dem Desktop läge der Text weit weg von der Frage.

## Folgen

- 2026-09-19: Die Oberfläche kommt in einer eigenen Einreichung: `Infoknopf`
  rendert den Text selbst als schwebende Ebene, die sechs Aufrufer (`Feld`,
  `Liste`, `Infozeile`, `Radiogruppe`, `Abschnitt`, `Ueberschrift`) geben ihm den
  Text und rendern keinen `Infotext` mehr; `--ebene-schwebend` in
  `globals.css`; das Designsystem (Info-Knopf, Layout, Schatten) zieht nach.
- 2026-09-19: Die Regel „so breit wie das Feld" im Designsystem gilt nicht
  mehr; die Messung vom 2026-09-19, die sie begründete, bleibt als Geschichte.

- 2026-09-20: **Der Auftritt einer Seite hinterlässt keine Stapelebene mehr.**
  `.auftritt > *` lief mit `animation-fill-mode: both`; eine Animation, die
  eine Verschiebung enthält, macht ihr Element zur eigenen Stapelebene,
  solange sie läuft oder nachwirkt — mit `both` also dauerhaft. Damit war
  jeder Block einer Seite eine eigene Ebene, und der schwebende Text lag
  hinter dem Block, der im Markup nach ihm kommt: auf der Seite
  „Mietverträge" hinter der Teilschrittzeile und der Karte darunter, so hoch
  seine Zahl auch war. Rückmeldung des Projektinhabers. Jetzt `backwards`:
  der Anfangszustand wird während der Verzögerung weiter festgehalten, der
  Endzustand nicht mehr — und der ist ohnehin die Grundfassung. Am Auftritt
  ist kein Unterschied zu sehen. Dazu hebt sich die Hülle des Info-Knopfes
  mit an, solange der Text offen ist.

- 2026-10-15: **Der Text bleibt ganz im Bild.** Er wird waagrecht zwischen
  die Ränder des Bildschirms eingepasst. Passt er unter dem Knopf nicht ganz
  und ist darüber mehr Platz, steht er über dem Knopf. Was dann noch nicht
  passt, scrollt im Text selbst. In einem Fenster hängt er im Fenster, damit
  dessen eigenes Scrollen ihn nicht abschneidet. Verschwindet der Knopf beim
  Scrollen aus dem Bild, schließt der Text. Anlass: Nachprüfung von #1064 im
  Mock. Die Regel „beginnt unter dem Knopf“ bleibt der Normalfall; die
  Abweichung gilt nur bei Platzmangel.

## Offene Punkte

- [x] 2026-09-19: Der Text weicht nur nach links oder rechts aus, nicht nach
  oben. Am unteren Fensterrand kann er abgeschnitten sein und ist dann
  scrollbar. Ob das reicht, zeigt der Gebrauch.
  2026-10-15: Es reicht nicht. In der Nachprüfung von #1064 ragte der Text bei
  375 px links aus dem Bildschirm, ein Fenster schnitt ihn ab, und er
  verdeckte die zweite Antwort. Siehe Folgen vom selben Tag.
