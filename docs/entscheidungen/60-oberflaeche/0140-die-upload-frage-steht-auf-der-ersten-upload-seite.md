---
id: 0140
titel: Der Upload ist kein eigener Schritt und keine eigene Frage
status: entschieden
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
  - docs/oberflaeche/onboarding-texte.md
grundlage: []
verwandt: [0080, 0091, 0098, 0112, 0124]
ersetzt: [0139]
geprueft: entfaellt
---

## Kontext

ADR 0139 hat am 2026-09-20 den Upload aus der Fortschrittsleiste genommen:
fünf Punkte statt sechs, die Seiten unter `/einrichtung/upload/` melden sich
als „objekt". **Sie hat die Frageseite ausdrücklich stehen lassen** — die
Seite, auf der „Ja, ich will den Dokumenten-Upload nutzen" und „Nein, ich gebe
die Daten selbst ein" standen — und sie zur ersten Seite des Schritts erklärt.

Noch am selben Tag hat der Projektinhaber die Mietverträge-Seite angesehen und
beanstandet, dass dort „die Info was hier gemacht werden kann" fehle und die
beiden Knöpfe fehlten. Auf die Frage, was aus der Frageseite werden soll, hat
er entschieden: auf die Mietverträge-Seite holen.

Damit ist die Wahl aus 0139 an einer Stelle überholt, und deshalb steht hier
eine neue Entscheidung statt eines Nachtrags.

## Entscheidung

Der Upload ist weder ein eigener Punkt in der Leiste noch eine eigene Seite
mit einer Frage.

Die Leiste zeigt **fünf** Punkte: Konto, Profil, Objekt, Mieter, Abschluss —
das gilt aus ADR 0139 unverändert weiter.

**Die Frage steht auf der ersten Upload-Seite**, bei den Mietverträgen: über
der Ablagefläche zwei Sätze, was der Upload leistet, darunter der Ausweg „Nein,
ich gebe die Daten selbst ein". Er vermerkt die Wahl und führt nach
`/einrichtung/objekt`, wo von Hand angelegt wird wie zuvor. Die Wahl wird in
dem Augenblick vermerkt, in dem sie fällt: beim Weitergehen als Ja, beim
Ausweg als Nein.

Die Adresse `/einrichtung/upload` bleibt und leitet auf die Mietverträge
weiter.

## Begründung

**Eine Seite, die nur fragt, ist ein Klick ohne Inhalt.** Sie trug zwei Sätze
und zwei Knöpfe. Der eine führte auf die Mietverträge — wo dieselbe
Entscheidung ohnehin offensteht, denn die Ablagefläche ist selbst ein Knopf.
Der andere führte ins Von-Hand-Anlegen. Beides lässt sich auf der Seite
anbieten, auf der auch gehandelt wird.

**Die Auskunft gehört dorthin, wo sie gebraucht wird.** Nach 0139 stand auf der
Mietverträge-Seite nur noch, dass aus einem Vertrag Haus, Wohnung und
Mietverhältnis entstehen — nicht mehr, dass jede gelesene Angabe zur Prüfung
vorgelegt wird, und nicht, dass es auch ohne Upload geht. Genau das hat der
Projektinhaber vermisst.

**Kein zweiter Knopf „jetzt hochladen".** Die Ablagefläche ist ein Knopf: ein
Klick öffnet die Dateiauswahl, und sie ist auch mit der Tastatur erreichbar.
Ein Knopf daneben wäre derselbe Weg zweimal.

**Die Adresse bleibt bestehen.** Das Profil führt mit „Weiter zu den
Unterlagen" dorthin, der Server nennt sie als nächsten Schritt
(`lib/server/profil.ts`), und der Wiedereinstieg (ADR 0124) kann sie gespeichert
haben. Eine Weiterleitung kostet nichts und lässt all das heil.

## Verworfene Alternativen

**Die Frageseite lassen und den Ausweg zusätzlich auf die Mietverträge-Seite
setzen.** Dann stünde die Entscheidung an zwei Stellen und der zusätzliche
Klick bliebe. Dem Projektinhaber am 2026-09-20 als Möglichkeit vorgelegt und
von ihm nicht gewählt.

**Die Frageseite lassen und nur nachsehen, warum sie übersprungen wurde.**
Ebenfalls vorgelegt, ebenfalls nicht gewählt.

**Die Frageseite ersatzlos löschen.** Bricht die gespeicherten Pfade und die
Antwort des Servers auf „wo weiter?". Eine Weiterleitung ist derselbe Gewinn
ohne den Schaden.

**Das Ja beim Betreten der Seite vermerken.** Wäre eine Behauptung über eine
Entscheidung, die noch nicht gefallen ist: wer die Seite ansieht und dann auf
„Nein" drückt, hätte beides vermerkt.

## Folgen

- `app/einrichtung/upload/page.tsx` ist eine Weiterleitung statt einer Seite.
- `app/einrichtung/upload/mietvertraege/page.tsx` trägt die zwei Sätze über der
  Ablagefläche, den Textknopf „Nein, ich gebe die Daten selbst ein" und ruft
  `uploadOptInSetzen` an beiden Ausgängen. „Zurück" führt ins Profil, weil die
  frühere Frageseite jetzt hierher weiterleitet.
- Aus ADR 0139 bleibt in Kraft: `SCHRITTE` ohne `upload`, die neun Seiten mit
  `aktuell="objekt"`, die nachgezogene Dokumentation in `designsystem.md`,
  `projekt.md` und `STAND.md`.
- `docs/oberflaeche/onboarding-texte.md`: der Abschnitt zur Frageseite
  beschreibt jetzt die Weiterleitung, die Texte stehen beim Teilschritt
  „Mietverträge".

2026-09-20: **Die beiden Sätze stehen hinter einem Info-Knopf, der Aufruf als
Knopf in der Fläche.** Als Absatz über der Ablagefläche gelesen hat der
Projektinhaber sie nicht als Erklärung erkannt („Die Info ist kein Info
button"), und die beiden Wege standen auseinander: der eine unten in der
Fußzeile, der andere im Kasten. Jetzt hängt die Erklärung am Info-Knopf neben
der Einleitung (ADR 0135), und im Kasten stehen beide Wege untereinander — in
der Mitte der Fläche „Meine Verträge hochladen" in Navy, darunter „Nein, ich
will lieber selbst eingeben". So sah die frühere Frageseite aus, und genau
darauf hat er sich berufen.

Zwei Dinge daran sind keine Willkür: Der Aufruf ist **kein eigener Knopf**,
sondern ein Feld, das wie einer aussieht — die Ablagefläche ist selbst ein
Knopf, und ein Knopf im Knopf ist ungültiges HTML. Und er trägt Navy nur,
solange **keine** Datei liegt; sobald eine liegt, ist „Weiter zum Prüfen" in
der Fußzeile die Handlung und der Aufruf verschwindet. Zwei primäre Knöpfe auf
einer Seite lässt das Designsystem nicht zu.

2026-09-20: **Der Knopf in der Fußzeile nennt sein Ziel.** Er hieß „Ohne
Vertrag weiter" und las sich neben „Nein, ich will lieber selbst eingeben" wie
derselbe Weg — der Projektinhaber hat genau das gefragt. Es sind zwei: der
Fußzeilenknopf bleibt im Upload und lässt nur die Verträge aus (weiter zu den
Häusern, danach Abrechnung und Rechnungen), der Ausweg im Kasten verlässt den
Upload ganz und legt alles von Hand an. Sichtbar wird der Unterschied dadurch,
dass der Knopf sein Ziel nennt — „Weiter zu den Häusern" —, wie in den anderen
Stationen auch. Dazu: „oder hierher ziehen" ist aus der Fläche entfallen (der
Aufruf sagt es), und der Ausweg steht in Fließtextgröße statt in Kleinschrift.

2026-09-20: **Der Info-Knopf steht im Satz, nicht darunter.** Zuerst saß er in
einer eigenen Zeile unter der Einleitung und sah aus wie hingefallen. Er steht
jetzt unmittelbar hinter „… und Mietverhältnis." in derselben Zeile — so wie
ein Info-Knopf überall sonst neben seiner Beschriftung steht. Gemessen: die
Einleitung ist wieder zwei Zeilen hoch statt drei, das Zeichen beginnt vier
Pixel hinter dem letzten Wort.

## Offene Punkte

- 2026-09-20: **Der Schritt heißt weiter „Objekt".** Übernommen aus ADR 0139:
  er umfasst inzwischen auch Mietverträge, die eigene Abrechnung, die
  Umlagepraxis und die Rechnungen. Ob der Name das trägt, ist nicht
  entschieden.
- 2026-09-20: **Die Pfade heißen weiter `/einrichtung/upload/…`.** Absicht,
  aber Adresse und Leiste sagen jetzt Verschiedenes.
