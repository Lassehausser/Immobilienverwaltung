---
id: 0108
titel: Die Oberfläche hat gerundete Ecken, 12 px für Behälter und 8 px für Bedienelemente
status: entschieden
datum: 2026-09-15
bereich: oberflaeche
betrifft:
  - app/globals.css
  - docs/oberflaeche/designsystem.md
  - components/schale.tsx
  - components/feld.tsx
  - components/hauptnavigation.tsx
  - components/blattpruefer.tsx
  - components/objektformular.tsx
  - components/mietverhaeltnisse-erfassung.tsx
  - app/(anwendung)/hilfe/page.tsx
  - app/(anwendung)/einstellungen/page.tsx
  - app/(anwendung)/objekte/[id]/page.tsx
  - app/(anwendung)/belege/[id]/page.tsx
  - app/einrichtung/abschluss/page.tsx
grundlage: []
verwandt: [0082]
ersetzt:
geprueft: entfaellt
---

## Kontext

Das Designsystem führte bis zum 2026-09-15 zwei Eckenradien: 0 px für
Container und Karten, 2 px für Buttons und Eingabefelder. Beide stehen als
Variablen in `app/globals.css`, und nahezu jeder Baustein bezieht seinen Radius
von dort. Das Bild war scharfkantig — gewollt als Teil der zurückhaltenden
Gestaltungshaltung, im Ergebnis aber hart.

Der Projektinhaber hat die Anwendung neben Notion, Claude und ChatGPT gestellt
und die Ecken dort als Maßstab genannt: weich gerundet, ohne pillenförmig zu
werden.

## Entscheidung

Behälter — Karten, Hinweisflächen, die Textkarte des Rundgangs — tragen einen
Eckenradius von 12 px (`--radius-behaelter`). Bedienelemente — Buttons,
Eingabefelder, Tabs — tragen 8 px (`--radius-bedien`).

Die Fundstellen-Rahmen auf dem eingescannten Blatt bleiben bei 2 px. Sie
markieren eine Stelle auf einem Dokument und sind kein Bedienelement.

## Begründung

**Zwei Werte, nicht mehr.** Das Designsystem kennt genau zwei Radien, und
das bleibt so. Ein dritter Wert für „mittelgroß" wäre eine Zwischenstufe, die
das System sonst nirgends erlaubt.

**8 und 12 px statt kleinerer Werte.** 4 und 6 px hätten den Unterschied zum
alten Bild kaum sichtbar gemacht; die drei genannten Anwendungen liegen bei
Buttons und Feldern nahe 8 px und bei Karten darüber. 8 und 12 px sind die
Werte, bei denen die Ecke als gerundet gelesen wird, ohne dass ein Knopf zur
Pille wird.

**Der Blattrahmen bleibt scharf.** Ein Rahmen, der eine Fundstelle auf einem
Foto umschließt, soll die Stelle so genau wie möglich umreißen. Eine runde Ecke
schneidet dort Fläche ab, die zur markierten Stelle gehört.

## Verworfene Alternativen

**Alle Seiten auf einmal umstellen.** Technisch die kleinste Änderung: zwei
Werte im `@theme`-Block. Verworfen für den ersten Schritt, weil der
Projektinhaber die Wirkung zuerst auf einer Seite sehen will, bevor sie
überall steht. Die Umstellung läuft deshalb seitenweise über die Klasse
`ecken-rund`, beginnend mit der Startseite, und endet damit, dass die Werte
an die Wurzel wandern.

**Pillenförmige Knöpfe wie bei ChatGPT.** Verworfen: eine Pille ist eine
eigene Formsprache und passt nicht zu Haarlinien, Versalien und Tabellen.

**Den Blattrahmen mitrunden.** Verworfen, siehe Begründung — Entscheidung des
Projektinhabers vom 2026-09-15.

## Folgen

- `Hinweis` in `components/schale.tsx` bezieht seinen Radius jetzt ebenfalls
  aus `--radius-behaelter`; vorher hatte er keinen.
- `components/blattpruefer.tsx` behält die fest eingetragenen 2 px.
- 2026-09-15: Die seitenweise Einführung ist am selben Tag abgeschlossen
  worden. Die Startseite war die einzige Seite, die die Zwischenstufe
  gesehen hat; nach der Abnahme durch den Projektinhaber stehen die beiden
  Werte im `@theme`-Block von `app/globals.css` und gelten überall. Die
  Klasse `ecken-rund` und das Übergangs-Layout der Startseite sind entfallen.
- 2026-09-15: Bei der Abnahme ist am Hinweiskasten aufgefallen, dass Text
  und Knopf oben ausgerichtet standen — bei 44 px Knopfhöhe gegen 22 px
  Textzeile klebte die Schrift am oberen Rand. `Hinweis` richtet die Gruppe
  aus Zeichen und Text seither senkrecht mittig aus; das Zeichen bleibt
  innerhalb der Gruppe an der ersten Textzeile. Das ist eine Folge der
  runden Ecken nur insofern, als der Kasten dadurch genauer angesehen wurde.
- 2026-09-15: Die Punkte der Hauptnavigation sind eingerückt (`a2` je Seite)
  und tragen `--radius-bedien`. Sie liefen vorher als Bänder bis an die
  Leistenkante und hatten dort keine Ecke zum Runden. Entscheidung des
  Projektinhabers, nachdem die erste Fassung die Leiste ausgespart hatte.
  Der Innenabstand links rechnet Einzug und Strich heraus, damit Icon und
  Wortmarke auf 16 px fluchten.
- 2026-09-15: Das Kontrollkästchen **bleibt eckig** und bekommt gar keinen
  Radius. Mit 8 px war das 18-px-Kästchen optisch ein Kreis und vom
  Radio-Punkt nicht mehr zu unterscheiden — die Form trägt diese
  Unterscheidung, so wie Dreieck und Kreuz sie bei Warnung und Fehler tragen.
  Ein dritter Radiuswert von 4 px stand als Zwischenlösung im Entwurf dieser
  Entscheidung und ist noch am selben Tag verworfen worden: der
  Projektinhaber will das Kästchen eckig, nicht schwach gerundet. Es bleibt
  damit bei zwei Radiuswerten im System. Der Info-Knopf ist mit 20 px ähnlich
  klein und bleibt bei `--radius-bedien`: sein Radius zeigt sich nur als
  Hover-Fläche hinter einem runden Zeichen, und er hat kein Gegenstück, mit
  dem er sich verwechseln ließe.

## Offene Punkte

- 2026-09-15: ~~Die übrigen Seiten sind noch nicht umgestellt.~~ Erledigt am
  selben Tag, siehe Folgen.
