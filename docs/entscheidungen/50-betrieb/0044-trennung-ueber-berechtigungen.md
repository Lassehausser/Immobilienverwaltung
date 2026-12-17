---
id: 0044
titel: Die Trennung zwischen Oberflaeche und Kern laeuft ueber Berechtigungen, nicht ueber Rulesets
status: ersetzt
datum: 2026-09-02
bereich: betrieb
betrifft:
  - .github/CODEOWNERS
  - scripts/pruefe-geschuetzte-pfade.mjs
grundlage: []
verwandt: [0043, 0005]
ersetzt:
geprueft: entfaellt
---

## Kontext

ADR 0043 hat die Trennung ueber `.github/CODEOWNERS` und ein Ruleset auf `main`
gebaut, unter der Annahme, das Ruleset setze sie durch. Beim Anlegen meldete
GitHub, dass Rulesets auf einem privaten Repository erst mit dem Tarif GitHub
Team greifen. Das Ruleset steht da und wirkt nicht: direkte Pushes auf `main`
gehen, ein roter Pflichtcheck haelt kein Zusammenfuehren auf, die
Pull-Request-Pflicht ist eine Bitte.

Damit stand die Frage, ob aufgeruestet wird. Bei der Suche nach der Alternative
zeigte sich, dass der eigentliche Hebel die ganze Zeit danebenlag und nie
angesehen wurde: **Berechtigungen werden in jedem Tarif durchgesetzt.** Nicht
das Ruleset entscheidet, wer wohin schreiben darf, sondern das Recht am
Repository. 0043 hat eine Frage beantwortet, die sich so nicht haette stellen
muessen.

## Entscheidung

Der zweite Mitarbeiter bekommt **Leserecht** auf dieses Repository und arbeitet
in einem **Fork** in seinem eigenen Konto. Beitraege kommen als Pull Request aus
diesem Fork.

Die Claude-App wird **nicht** in dieser Organisation installiert. Wer sie
braucht, installiert sie in seinem eigenen Fork.

Voraussetzung, sonst geht es nicht: in den Organisationseinstellungen unter
Member privileges muss "Allow forking of private repositories" an sein. Es war
am 2026-09-02 aus.

## Begruendung

Berechtigungen sind die einzige Sperre in diesem Aufbau, die nicht an einem
Tarif haengt. Alles andere, was hier erwogen wurde — Ruleset, Review-Pflicht
durch Code Owner, Pflichtchecks — steht und faellt mit GitHub Team. Eine
Sicherung, die abgeschaltet ist, ohne dass es jemandem auffaellt, ist schlechter
als keine: sie senkt die Erwartung an die anderen. Dasselbe Argument steht in
ADR 0041.

Ein Fork und kein eigenstaendiges Repository, weil die gemeinsame Historie der
ganze Unterschied ist. Aus einem Fork ist eine Pull Request eine gewoehnliche
Pull Request: Konflikte werden angezeigt, der neue Stand laesst sich jederzeit
nachziehen, und der Diff ist lesbar. Zwei unabhaengige Repositories
"zusammenzufuehren" ist dagegen keine wiederholbare Handlung, sondern beim
ersten Mal ein Kopiervorgang und danach ein Auseinanderdriften.

Kein Schreibrecht mit Vertrauen auf die rote Ampel, weil eine Ampel ohne
Durchsetzung eine Bitte ist. Der Unterschied ist nicht theoretisch: ein
Werkzeug, das die Regeln nicht kennt, faehrt bei Rot einfach durch.

## Verworfene Alternativen

**Aufruesten auf GitHub Team.** Waere die direkte Antwort auf das, was 0043
fehlt, und kostet Geld fuer etwas, das die Berechtigungen umsonst und haerter
koennen. Bleibt richtig, sobald mehrere Personen tatsaechlich Schreibrecht
brauchen; dann wird 0043 ohne eine Zeile Aenderung wirksam.

**Schreibrecht geben und auf den Pflichtcheck vertrauen.** Genau der Zustand,
den diese Entscheidung ersetzt. Ohne Durchsetzung sperrt der Check nichts.

**Ein eigenstaendiges Repository fuer die Oberflaeche.** Trennt ebenfalls, aber
ohne gemeinsame Historie. Die Oberflaeche braucht `lib/database.types.ts` und
die Rechenfunktionen; ohne gemeinsames Repository waeren die nur ueber ein
veroeffentlichtes Paket zu haben. Ein Fork gibt dieselbe Trennung, ohne dass
etwas veroeffentlicht werden muss.

**Das Repository oeffentlich machen.** Rulesets werden fuer oeffentliche
Repositories durchgesetzt, das waere also umsonst zu haben. Faellt aus, weil das
eine Produktentscheidung ist und keine Absicherung. ADR 0018 haelt das
Repository ohnehin frei von personenbezogenen Daten, unabhaengig davon, ob es
privat steht — die Vertraulichkeit des Codes ist eine andere Frage und keine,
die nebenbei entschieden wird.

**Die App-Anfrage annehmen und ihre Rechte beschneiden.** Geht nicht. Die Rechte
einer GitHub-App stehen in ihrem Manifest und sind bei der Installation nicht zu
verkleinern; waehlbar ist allein, welche Repositories sie sieht. Steht hier,
weil das die erste Vermutung war.

## Folgen

Die Anfrage zur Installation der Claude-App in dieser Organisation wird
abgelehnt. Sie ist fuer den Fork-Weg nicht noetig.

`.github/CODEOWNERS` und der Job `zustaendigkeit` aus ADR 0043 bleiben, sperren
aber weiterhin nichts. Ihre Rolle ist ab jetzt eine andere und ausdruecklich
kleinere: sie sagen beim Lesen einer Pull Request auf einen Blick, ob sie den
Kern anfasst, statt dass jemand vierzig Dateien durchsieht. Dazu fangen sie
eigene Versehen. 0043 wird nicht zurueckgebaut, weil es in dem Moment
vollstaendig wirkt, in dem Durchsetzung dazukommt.

Die CI laeuft auch bei einer Pull Request aus einem Fork, weil der Workflow
keine Repository-Geheimnisse benutzt: die Datenbank fuer den Isolationstest
entsteht im Lauf selbst (ADR 0024). Bei Fork-Beitraegen werden Geheimnisse nicht
durchgereicht; waere eines noetig, waere dieser Weg versperrt. Beim ersten
Beitrag ist ein Lauf von Hand freizugeben, das ist GitHubs Standardschutz.

## Offene Punkte

2026-09-05: **ersetzt durch ADR 0053.** Der Team-Tarif ist gekauft, damit
werden Rulesets durchgesetzt, und der Mitgruender hat zugestimmt. Beide haben
jetzt Schreibrecht auf dasselbe Repository; die Grenze liegt in CODEOWNERS und
im Pflichtcheck. Der Fork-Weg ist damit nie gelaufen — er war die richtige
Antwort auf eine Lage, die zwei Tage bestand.

**Der Weg ist noch nicht einmal gelaufen.** Erste Pull Request aus dem Fork
beobachten: ob die CI startet, ob `zustaendigkeit` den richtigen Vergleich
zieht, ob das Nachziehen des neuen Standes verstanden wird.

**Ob eine Claude-App aus einem Fork heraus eine Pull Request gegen dieses
Repository oeffnen kann, ist nicht ausprobiert.** Der Weg ist fuer Menschen
alltaeglich; fuer die App ist er hier eine Annahme.

**Was passiert, wenn die Oberflaeche eine Aenderung am Kern braucht**, etwa ein
zusaetzliches Feld in `lib/database.types.ts`? Dann muss sie hier gemacht oder
uebernommen werden. Ob das in der Praxis bremst oder ob es genau die Reibung
ist, die gewollt war, zeigt der erste Fall.

**Leserecht auf ein privates Repository ist Leserecht auf alles darin.** Diese
Entscheidung trennt das Schreiben, nicht das Lesen. Solange hier nach ADR 0018
keine echten Daten liegen, ist das unkritisch; mit dem Stufenmodell aus ADR 0016
ist es neu zu bewerten.
