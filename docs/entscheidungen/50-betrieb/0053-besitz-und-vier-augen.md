---
id: 0053
titel: Beide haben Schreibrecht, die Grenze liegt in CODEOWNERS und im Pflichtcheck
status: ersetzt
datum: 2026-09-05
bereich: betrieb
betrifft:
  - .github/CODEOWNERS
  - scripts/pruefe-geschuetzte-pfade.mjs
  - scripts/karte.mjs
  - docs/entscheidungen/60-oberflaeche/
grundlage: []
verwandt: [0043, 0044, 0045, 0048, 0049]
ersetzt: 0044
geprueft: entfaellt
---

## Kontext

ADR 0044 hat die Trennung ueber Berechtigungen gelegt: Leserecht plus Fork, weil
Rulesets im kostenlosen Tarif eines privaten Repositories nicht durchgesetzt
werden. Das war die richtige Antwort auf die damalige Lage und ausdruecklich
eine Notloesung — Read plus Fork ist das Modell, mit dem Open-Source-Projekte
Beitraege von Fremden annehmen, nicht das von Kollegen.

Zwei Dinge haben sich geaendert. Der Team-Tarif ist gekauft, damit werden
Rulesets durchgesetzt. Und der Mitgruender hat dem Zusammenarbeitsvorschlag
zugestimmt; sein Konto ist `nico`.

## Entscheidung

**Beide haben Schreibrecht** auf dasselbe Repository. Das ist das Modell, mit
dem normale Teams arbeiten.

Die Grenze liegt in `.github/CODEOWNERS`, mit einer **Auffangzeile**: alles
gehoert dem Gruender, ausser was ausdruecklich anders steht. Frei sind `app/`
(ohne `app/api/`), `public/` und `docs/entscheidungen/60-oberflaeche/`.

Durchgesetzt wird sie vom CI-Lauf `zustaendigkeit` als **erforderliche
Pruefung**, nicht ueber die Eigentuemerpflicht von GitHub.

Das Vier-Augen-Prinzip erzwingt **eine erforderliche Freigabe ohne
Eigentuemerpflicht**.

`scripts/pruefe-geschuetzte-pfade.mjs` liest die Liste **vom Zielzweig**, nicht
aus dem Arbeitsbaum.

Es gibt einen siebten Entscheidungsordner, `60-oberflaeche/`, mit dem Bereich
`oberflaeche`. Zustaendigkeit nach **Thema, nicht nach Verfasser**.

## Begruendung

Die Eigentuemerpflicht von GitHub ("Require review from Code Owners") ist die
naheliegende Wahl und eine Falle. Niemand darf die eigene Pull Request
freigeben, und bei einem Eigentuemer je Bereich ist der Autor in der Regel der
einzige Eigentuemer der geaenderten Dateien. Fast jede Pull Request waere
unmergebar — fuer den einen bei Aenderungen an `app/`, fuer den anderen bei
Aenderungen an `lib/`. Drei getrennte Werkzeuge statt eines: eine erforderliche
Freigabe erzwingt das Vier-Augen-Prinzip, `CODEOWNERS` weist den Pruefer zu, und
der Pflichtcheck setzt die Pfadgrenze durch.

Die **Auffangzeile** ist der eigentliche Fortschritt gegenueber der alten Liste.
Vorher stand dort eine Aufzaehlung des Geschuetzten, und jede neue Datei am
Wurzelverzeichnis war stillschweigend frei. Jetzt ist die Vorgabe „gehoert dem
Gruender", und was frei ist, steht ausdruecklich da. Eine Abwesenheit endet
lautlos; eine Aufzaehlung veraltet lautlos.

**Die Liste vom Zielzweig zu lesen** loest ein Henne-Ei-Problem, das beim Bauen
aufgefallen ist: dieser Zweig aendert den Besitz von `app/` und haette sich an
seiner eigenen neuen Liste gemessen. Der Gruender haette seine eigene Aenderung
an `app/erfassung.tsx` nicht zusammenfuehren koennen. Dieselbe Lesart hat
GitHub. Wer den Besitz verschiebt, tut das nach der alten Liste; die neue gilt
ab dem naechsten Zweig.

**Zustaendigkeit nach Thema** und nicht nach Verfasser, weil eine Ablage sonst
danach sortiert waere, wer zuerst getippt hat. Wer die Oberflaeche baut, darf
auch eine Entscheidung dazu aendern, die der Gruender geschrieben hat.

Die Zeilen fuer `lib/`, `supabase/` und die uebrigen sind von der Auffangzeile
bereits gedeckt und stehen trotzdem da. Eine Liste, die nur eine Auffangzeile
hat, sagt nicht, **was** sie schuetzt.

## Verworfene Alternativen

**Bei Leserecht plus Fork bleiben.** Haette funktioniert und waere gegenueber
einem Mitgruender das Modell fuer Fremde geblieben. Mit durchgesetzten Rulesets
gibt es keinen Grund mehr dafuer.

**Die Eigentuemerpflicht von GitHub benutzen.** Siehe Begruendung: sie macht
fast jede Pull Request unmergebar.

**Keine Auffangzeile, weiter aufzaehlen.** Genau der Zustand, in dem `app/api/`
uebersehen wurde, bis ADR 0043 es nachgetragen hat.

**`CODEOWNERS` aus dem Arbeitsbaum lesen.** Naheliegend und falsch, siehe oben.

**Entscheidungen nach Verfasser zuordnen.** Waere ohne Ordner ausgekommen und
haette eine Ablage ergeben, in der dieselbe Frage zweimal steht, weil zwei
Leute sie geschrieben haben.

## Folgen

ADR 0044 geht auf `ersetzt`.

`scripts/pruefe-geschuetzte-pfade.mjs` versteht zwei Musterformen mehr: `*` als
Auffangzeile und einen blossen Dateinamen ohne Schraegstrich. Alles Weitere
bricht weiterhin ab, statt still nicht zu greifen.

`scripts/karte.mjs` kennt den Bereich `oberflaeche`. Ohne den Eintrag haette
`karte.mjs --pruefe` bei der ersten Entscheidung in `60-oberflaeche/`
abgebrochen.

Dreissig Testfaelle in `tests/geschuetzte-pfade.test.ts` halten die Zuordnung
fest, darunter die Regel, die am leichtesten verrutscht: **die letzte
zutreffende Zeile gewinnt.** Wer `/docs/` unter
`/docs/entscheidungen/60-oberflaeche/` schreibt, dreht den Besitz um, ohne dass
es jemandem auffaellt.

## Offene Punkte

**Das Ruleset selbst steht in den Einstellungen und nicht im Repository.** Wer
es abschaltet, hinterlaesst keine Zeile im Diff. Das ist der Rest, den auch der
Team-Tarif nicht schliesst.

**Der Notweg ist nicht geregelt.** Bei zwei Personen kann niemand allein
zusammenfuehren; faellt einer aus, braucht der andere eine Umgehung. Die setzt
voraus, dass mindestens einer Verwaltungsrechte hat — und damit ist die Sperre
technisch immer umgehbar. Das gehoert ausgesprochen und gezaehlt, nicht
stillschweigend benutzt.

**`tests/` gehoert dem Gruender.** Wer die Oberflaeche baut, wird dafuer Tests
schreiben wollen. Ob das bremst, zeigt der erste Fall; ein Ordner
`app/__tests__/` waere die naheliegende Antwort.

2026-09-08: Ersetzt durch ADR 0059. Geaendert hat sich genau ein Satz aus der
Entscheidung oben — das Vier-Augen-Prinzip wird nicht mehr ueber eine
erforderliche Freigabe *ohne* Eigentuemerpflicht erzwungen, sondern ueber eine
Freigabe, die nur an der Besitzgrenze faellig wird. Alles Uebrige gilt weiter:
beide haben Schreibrecht, die Grenze liegt in `.github/CODEOWNERS` mit einer
Auffangzeile, die Liste wird vom Zielzweig gelesen, und die Zustaendigkeit fuer
Entscheidungen folgt dem Thema und nicht dem Verfasser.
