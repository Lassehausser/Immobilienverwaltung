---
id: 0520
titel: Ein auf dem Papier links abgeschnittenes Blatt wird ohne Modell an Wortresten am Zeilenanfang erkannt und bekommt nur einen Hinweis; seine Beträge bleiben, wie sie gelesen sind
status: entschieden
datum: 2026-11-17
bereich: fachlogik
betrifft:
  - lib/papierkante.ts
  - lib/server/belegentwurf.ts
  - lib/meldungen.ts
  - lib/vertrag.ts
grundlage: []
verwandt: [0306, 0334, 0492]
ersetzt:
geprueft: entfaellt
---

## Kontext

ADR 0492, Punkt 9 erkennt ein Foto, das an der Bildkante abschneidet
(`abgeschnitteneSeiten`, Kennung `blatt_abgeschnitten`). Der Offene Punkt
dort nennt den Fall, der damit nicht erkannt wird: im Testlauf vom
2026-11-10 war eine kopierte Gesamtübersicht der Eigentümergemeinschaft
schon **auf dem Papier** links abgeschnitten. Das Foto hat einen Rand, und
jeder Zeile fehlen vorn Buchstaben. Die Kostenarten wurden zu verstümmelten
Wörtern („Ausreinigung“ statt Hausreinigung, „Widerschlagswasser“ statt
Niederschlagswasser); im Befund `klarheit.md` des Laufs kam der größte Teil
von 28 unklaren Kostenarten aus Fotos und Lesefehlern von diesem Blatt.
Issue #1747.

An der Rohantwort der Texterkennung zeigt sich zweierlei. Erstens liefert sie
Blöcke, keine Zeilen; die ganze Übersicht war **ein** Tabellenblock, an
dessen Kasten nichts abzulesen ist. Zweitens beginnt keine Zeile mit einem
Kleinbuchstaben: die Texterkennung hat jedes Wort selbst zu einem
großgeschriebenen ergänzt („Unterdienst“ aus „nterdienst“). Der Vorschlag
im Issue (viele Zeilen an derselben linken Kante, viele Kleinbuchstaben)
trifft diesen Fall deshalb nicht.

Lasse hat am 2026-11-17 entschieden, wie der Befund wirkt.

## Entscheidung

**1. Nur ein Hinweis.** Ein so erkanntes Blatt hält die Übernahme nicht an.
Anders als bei der Bildkante (ADR 0492, Punkt 9) bleiben seine Beträge so
klar oder unklar, wie sie gelesen sind: die Papierkante trifft die
Kostenartwörter am Zeilenanfang, nicht die Beträge rechts, und eine neue
Erkennung darf mit einem Fehlalarm nichts sperren. Der Befund steht deshalb
in einem eigenen Feld neben `abgeschnitten` und nicht darin.

**2. Der Hinweis** steht an derselben Stelle wie der zur Bildkante, mit
eigener Kennung `blatt_auf_papier_abgeschnitten` im Katalog (ADR 0334): die
Seite ist auf dem Papier links abgeschnitten, den Kostenarten fehlen
Buchstaben; neu kopieren oder fotografieren, oder die Rechnung von Hand
eingeben.

**3. Die Erkennung** ist eine reine Funktion über die Blöcke der
Texterkennung (`aufDemPapierAbgeschnitten` in lib/papierkante.ts), ohne
Modell (Regel 3):

- Gelesen wird das erste Wort jeder Zeile der Text- und Tabellenblöcke einer
  Seite, bei einer Tabelle das erste Wort der ersten vollen Zelle. Kopf- und
  Fußzeilen und Bilder zählen nicht.
- Ein **Wortrest** ist ein solches Wort mit mindestens acht Zeichen in
  Suchform (`suchform`, lib/suche.ts), das nicht bekannt ist und dessen Ende
  ohne den ersten Buchstaben das Ende eines bekannten Wortes ist, vor dem ein
  bis vier Buchstaben stehen. Der erste Buchstabe zählt nicht mit, weil die
  Texterkennung ihn ergänzt oder verliest.
- **Bekannt** ist, was in den Wortlisten steht, die schon im Repository
  liegen: lib/kostenart-suchwoerter.json und lib/beleg/zuordnung-worte.json
  (ohne Hinweise, Kommentare und Fundorte), Wörter ab vier Zeichen, dazu die
  allgemeinen Wörter aus lib/zweite-quelle.ts. Kein neues Wörterbuch.
- Eine Seite gilt als auf dem Papier links abgeschnitten ab **drei
  verschiedenen** Wortresten. Ein Wort, das mehrfach am Zeilenanfang steht,
  zählt einmal.

**4. Gegenprobe vor der Schwelle.** An allen gesicherten Blättern der Läufe
vom 2026-11-10 (184 Dokumente, 345 Seiten) und vom 2026-11-15 (186
Dokumente, 347 Seiten), jeweils die jüngste Lesung: die Regel trifft in
jedem Lauf genau eine Seite, die Gesamtübersicht, mit drei Wortresten
(Hausmeister, Hausreinigung, Winterdienst). Sonst trägt keine Seite mehr als
einen Wortrest; zwei Seiten tragen je einen (die Einzelabrechnung derselben
Gemeinschaft und eine Wärmerechnung). Zusätzlich gemessen: der Lauf vom
2026-11-09 (339 Seiten) trifft dieselbe Übersicht und sonst nichts, die Läufe
vom 2026-10-08 (246 Seiten) und 2026-10-04 (66 Seiten) treffen nichts.

**5. Die rechte Kante wird nicht erkannt.** Kein Lauf hat einen solchen
Fall, eine Schwelle dafür wäre geraten. Am Zeilenende stehen meist Beträge,
nicht Kostenartwörter.

## Begründung

Lasse, 2026-11-17: nur ein Hinweis, die Beträge bleiben unberührt, und der
Hinweis nennt die Eingabe von Hand als Ausweg. Der Vermieter erfährt sofort
nach dem Lesen, dass das Blatt selbst unvollständig ist, statt verstümmelte
Kostenarten einzeln zu prüfen.

Die Regel misst, was ein abgeschnittenes Wort hinterlässt: das Ende eines
bekannten Wortes ohne seinen Anfang. Das ist enger als „unbekanntes Wort“
(jede Tabelle hat Produktnamen und Eigennamen) und enger als
„Kleinbuchstabe am Anfang“ (Fließtext setzt Zeilen klein fort, und die
Texterkennung schreibt groß). Die Wortlisten kennen die Kostenarten, und
genau dort trifft eine Papierkante am Zeilenanfang.

Die Mindestlänge von acht Zeichen hält kurze Wörter heraus, die zufällig auf
ein Listenwort enden („Dusche“ auf Kartusche, „Anlage“ auf Neuanlage); bei
fünf Zeichen trug in der Probe eine gewöhnliche Seite schon zwei solche
Wörter. Drei verschiedene Wortreste lassen einen Abstand von zwei zur
höchsten gewöhnlichen Seite.

## Verworfene Alternativen

- **Die linke Kante der Blöcke messen** (Vorschlag im Issue). Die
  Texterkennung liefert Blöcke, keine Zeilen; die Übersicht war ein einziger
  Tabellenblock mit Rand ringsum.
- **Kleinbuchstaben am Zeilenanfang zählen.** Am Fall steht keiner, und in
  Fließtext sind sie gewöhnlich.
- **Jedes unbekannte Wort am Zeilenanfang zählen.** Ohne allgemeines
  Wörterbuch schlägt jede Rechnung mit Artikelbezeichnungen an; ein solches
  Wörterbuch wäre eine neue Abhängigkeit.
- **Ein Sprachmodell als Bremse** (Offener Punkt von ADR 0492, Strang A).
  Lasse hat die Erkennung ohne Modell gewählt; ein Modell bliebe für die
  Wörter, die keine Liste kennt.
- **Die Beträge der Seite unklar machen wie an der Bildkante.** Die
  Papierkante trifft die Wörter links, nicht die Beträge rechts, und ein
  Fehlalarm der neuen Erkennung würde sonst die Übernahme sperren.

## Folgen

- Die Vorbelegung der Rechnung trägt `papierkante: { seiten, satz }`, wenn
  eine Seite so erkannt ist. `unklar`, `nicht_klar` und `abgeschnitten`
  ändern sich davon nicht. Die Anzeige baut Nico, an derselben Stelle wie
  den Hinweis zu `abgeschnitten`.
- Die Erkennung kennt nur Wörter der beiden Wortlisten. Am Fall des Laufs
  bleiben Wörter unerkannt, deren Ende kein Listenwort ist
  („Widerschlagswasser“: die Texterkennung hat aus „iederschlag“ „Widerschlag“
  gemacht; „Zollkosten“, „Edaritätszuschlag“). Wächst eine Wortliste, kann
  die Regel mehr treffen; die Gegenprobe ist dann zu wiederholen.
- Keine Migration, keine neue Abhängigkeit.

## Offene Punkte

- Eine rechts abgeschnittene Seite (Punkt 5).
- Eine links abgeschnittene Seite, deren Zeilen nicht mit Kostenartwörtern
  beginnen (ein Brief, ein Vertrag), wird nicht erkannt.
