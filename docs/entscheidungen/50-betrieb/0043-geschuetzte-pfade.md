---
id: 0043
titel: Wer welchen Pfad aendern darf, steht in CODEOWNERS und wird in der CI geprueft
status: entschieden
datum: 2026-09-02
bereich: betrieb
betrifft:
  - .github/CODEOWNERS
  - scripts/pruefe-geschuetzte-pfade.mjs
  - .github/workflows/pruefe.yml
grundlage: []
verwandt: [0005, 0023, 0033]
ersetzt:
geprueft: entfaellt
---

## Kontext

Am 2026-09-02 kam eine Anfrage, die Claude-GitHub-App fuer die Organisation zu
installieren, gestellt von einem zweiten Mitarbeiter, der die Oberflaeche bauen
soll. Die Organisation hatte zu diesem Zeitpunkt ein einziges Mitglied.

Die Absicht dahinter war „Oberflaeche ja, Grundlage nein". Sie laesst sich mit
GitHub-Rechten nicht ausdruecken. Die Rechte einer App und die eines Kontos
gelten fuer ein Repository und nicht fuer einen Ordner darin. Wer `code: write`
hat, hat es fuer `supabase/migrations/` genauso wie fuer `app/`. Die Anfrage
anzunehmen oder abzulehnen entscheidet deshalb nichts ueber diese Frage: wird
sie abgelehnt, arbeitet dieselbe Person mit demselben Konto weiter, das
dieselben Rechte hat.

Dazu kam ein zweiter Befund. Die harten Regeln aus `AGENTS.md` greifen auf einem
fremden Rechner schwaecher als angenommen. Der pre-commit-Hook liegt in
`.githooks/` und wirkt nur, wenn dort `core.hooksPath` gesetzt ist; das ist ein
Schritt, den jeder neue Rechner erst gehen muss. Faellt er aus, bleibt allein
die CI. Die CI liegt in `.github/`, und darauf gilt dasselbe Schreibrecht.

## Entscheidung

`.github/CODEOWNERS` benennt die Pfade, deren Aenderung eine Freigabe braucht.
Die Datei wird von zwei Seiten gelesen, und beide lesen dieselben Zeilen:

1. **Von GitHub**, sobald auf `main` eine Regel steht, die Review durch Code
   Owner verlangt. Das ist die starke Sicherung. Sie verhindert das
   Zusammenfuehren und haengt bei privaten Repositories am Tarif.
2. **Von `scripts/pruefe-geschuetzte-pfade.mjs`** in einem eigenen CI-Job. Das
   ist die schwaechere Sicherung. Sie verhindert nichts, sie macht rot, und sie
   laeuft in jedem Tarif.

Geschuetzt ist alles ausser der Oberflaeche. Ausdruecklich frei sind `app/`,
`public/` und `eslint.config.mjs`.

Die Identitaet fuer die Pruefung kommt aus `GITHUB_ACTOR`, nicht aus dem
Autorfeld des Commits.

## Begruendung

Eine Liste und nicht zwei, weil zwei Listen auseinanderlaufen und die
Abweichung genau dann auffaellt, wenn sie schadet. Dass GitHub und ein eigenes
Skript zufaellig dasselbe Dateiformat brauchen koennen, ist der guenstige Fall,
und er wird genutzt.

Beide Sicherungen und nicht nur eine, weil sie verschiedene Schwaechen haben.
Die Review-Pflicht ist wirksam, aber sie steht in den Einstellungen des
Repositories und ist damit weder im Code sichtbar noch versioniert; wer sie
abschaltet, hinterlaesst keine Zeile im Diff. Das Skript ist umgehbar, aber es
steht im Repository, und jede Aenderung daran ist eine Zeile, die jemand liest.

`GITHUB_ACTOR` und nicht der Git-Autor, weil das Autorfeld eines Commits frei
waehlbar ist. `git commit --author` genuegt. `GITHUB_ACTOR` ist die angemeldete
Identitaet und ohne das Konto nicht zu haben.

Ein eigener Job und kein Schritt im bestehenden Lauf, weil eine rote Ampel
sagen soll, was falsch ist. „Der Code ist kaputt" und „diesen Pfad darfst du
nicht anfassen" sind zwei verschiedene Auskuenfte. In einem Job vermischt,
fuehrt die zweite dazu, dass die erste nicht mehr geglaubt wird.

Das Skript bricht bei einem Muster ab, das es nicht versteht, statt es zu
ueberspringen. Ein uebersprungenes Muster waere eine Zeile, die in der Datei
steht, von GitHub beachtet wird und hier nicht greift: ein ungeschuetzter Pfad,
den niemand als ungeschuetzt erkennt. Dasselbe Argument steht in ADR 0041 ueber
Aussagen, die eine Abwesenheit beschreiben.

## Verworfene Alternativen

**Die App-Anfrage ablehnen.** Der naheliegende Schritt und der wirkungsloseste.
Er nimmt der App die Rechte und laesst dem Konto dahinter alle. Wer die Frage so
stellt, schuetzt nichts und merkt es nicht.

**Ein zweites Repository nur fuer die Oberflaeche.** Trennt sauber, weil
Rechte tatsaechlich am Repository haengen. Zerreisst aber die Typen aus
`lib/database.types.ts`, den gemeinsamen Testlauf und die Moeglichkeit, eine
Aenderung an Kern und Oberflaeche in einem Commit zu sehen. Fuer zwei Personen
ist das zu teuer.

**Nur auf die Review-Pflicht von GitHub setzen.** Waere die sauberste Loesung
und faellt aus, solange nicht geklaert ist, ob der Tarif sie bei einem privaten
Repository hergibt. Sobald sie steht, bleibt das Skript trotzdem: siehe
Begruendung.

**Nur auf das Skript setzen.** Es macht rot und verhindert nichts. Ohne eine
Regel auf `main` laesst sich ein roter Zweig zusammenfuehren.

**Auf das Autorfeld des Commits pruefen** statt auf `GITHUB_ACTOR`. Haette den
Vorteil, auch lokal im pre-commit-Hook zu funktionieren. Faellt aus, weil das
Feld frei waehlbar ist: eine Pruefung, die sich mit einem Schalter umgehen
laesst, ist keine.

**Ueber die GitHub-API pruefen, ob eine Freigabe vorliegt.** Waere die genaue
Abbildung dessen, was gemeint ist. Faellt an der Reihenfolge aus: die CI laeuft,
bevor jemand freigibt, und muesste nach jeder Freigabe neu angestossen werden.
Das ist genau die Sicherung, die GitHub selbst schon eingebaut hat.

**Ordnerrechte in der App-Installation.** Gibt es nicht. Steht hier, weil es die
erste Vermutung war und weil ohne diesen Eintrag jemand denselben Weg noch
einmal geht.

## Folgen

Ein Zweig, der geschuetzte Pfade anfasst, macht den Job `zustaendigkeit` rot und
nennt Datei fuer Datei die Zeile in `CODEOWNERS`, die dafuer zustaendig ist.

`.github/` ist selbst geschuetzt. Damit schuetzen sich CODEOWNERS, der Workflow
und die Pruefskripte gegenseitig; eine Aenderung an der Sicherung ist genauso
freigabepflichtig wie eine Aenderung an dem, was sie sichert.

Das Repository hat ein dreizehntes Skript. `docs/STAND.md` ist an den Zahlen
und den Saetzen daneben berichtigt, weil `scripts/pruefe-stand.mjs` die Zahl
der Skripte und der Entscheidungen als feste Groesse fuehrt.

Diese Entscheidung traegt 0043 und nicht 0042, obwohl sie zuerst geschrieben
war. Am 2026-09-02 liefen zwei Sitzungen parallel und haben dieselbe Nummer
vergeben; die andere hatte ihren Verweis bereits in `lib/beleg/verankerung.ts`
und im Ausgabeschema stehen, also war das Ausweichen hier billiger. 0042 bleibt
so lange frei, bis jene Entscheidung geschrieben ist.

**Ein direkter Push auf `main` wird nicht geprueft.** Dort gibt es nichts zu
vergleichen. Das Skript sagt das im Klartext, statt still gruen zu sein. Diese
Luecke schliesst nur eine Regel auf `main`, die direkte Pushes verbietet.

2026-09-07: derselbe Klartext hat die eigenen Tests umgeworfen. Drei Faelle in
`tests/geschuetzte-pfade.test.ts` riefen das Skript ohne Vorgabe und massen
damit den Diff des Arbeitsbaums. Auf einem Zweig gibt es einen, auf `main`
keinen: die Faelle waren an der Pull Request gruen und nach dem Zusammenfuehren
rot, ohne dass sich am Skript etwas geaendert hatte. Dieselbe Klasse wie das
`??` gegen `||` weiter oben — eine Zusage, die nur auf der einen Haelfte der
Ereignisse geprueft wird.

Das Skript nimmt seitdem `--dateien=<liste>` und prueft dann die vorgegebene
Liste statt des Diffs. Die Tests geben ihre Faelle vor und haengen nicht mehr
daran, auf welchem Stand sie laufen. Zwei Faelle kamen dazu: die Grenze weist
auch den Gruender ab, wenn er die Oberflaeche anfasst, und eine leere Vorgabe
bricht ab, statt alles durchzulassen. Ausserdem loest `--basis=HEAD` nicht mehr
nach `origin/HEAD` auf; steht das im Klon, zeigte es auf `origin/main` und der
Fall kippte still ins Gegenteil.

## Offene Punkte

**Ob der Tarif die Review-Pflicht hergibt, ist nicht geprueft.** Bei privaten
Repositories war sie lange kostenpflichtig. Bis das geklaert ist, traegt allein
das Skript, und das Skript verhindert nichts.

2026-09-02: geklaert, und die Antwort ist nein. Im Ruleset dieses Repositories
fuehrt die Regel "Require a pull request before merging" keinen Unterpunkt
"Require review from Code Owners". An seiner Stelle steht "Require review from
specific teams", das Teams voraussetzt und damit denselben Tarif. Die starke
Sicherung aus der Entscheidung ist hier also nicht zu haben.

Folge: `.github/CODEOWNERS` wirkt bei GitHub nur noch als Zuweisung. Es traegt
die richtigen Personen als Reviewer in eine Pull Request ein und sperrt nichts.
Gesperrt wird ueber "Require status checks to pass" mit dem Job
`zustaendigkeit`, also ueber das Skript. Damit ist die schwaechere Sicherung die
einzige, und die Begruendung oben, beide haetten verschiedene Schwaechen, gilt
nur noch zur Haelfte.

Der Kreis schliesst sich trotzdem: `.github/` ist selbst geschuetzt. Wer den Job
entfernt, aendert damit einen geschuetzten Pfad, und ein entfernter Pflichtcheck
meldet sich nicht als gruen, sondern gar nicht. Beides blockiert das
Zusammenfuehren. Offen bleibt allein, wer Verwaltungsrechte hat und die Regel
selbst abschalten kann.

2026-09-02, noch am selben Tag und schaerfer: der Absatz darueber stimmt nicht.
Beim Anlegen des Rulesets meldet GitHub, Rulesets wuerden auf einem privaten
Repository ueberhaupt erst mit dem Tarif GitHub Team durchgesetzt. Nicht nur die
Review-Pflicht fehlt also, sondern **die gesamte Durchsetzung**. Das angelegte
Ruleset steht da und wirkt nicht.

Damit blockiert heute nichts. Ein direkter Push auf `main` geht, ein roter
Pflichtcheck haelt kein Zusammenfuehren auf, und die Pull-Request-Pflicht ist
eine Bitte. Was bleibt, ist Sichtbarkeit: die CI wird rot, die Meldung nennt
Datei und Zeile, und der Vorgang steht in der Historie. Das ist eine Sicherung
gegen Versehen und gegen ein Werkzeug, das die Regeln nicht kennt, und keine
gegen Absicht.

Diese Entscheidung bleibt trotzdem `entschieden` und wird nicht zurueckgebaut.
Was gebaut ist, ist richtig gebaut und wirkt in dem Moment vollstaendig, in dem
die Durchsetzung dazukommt: dieselbe Datei, derselbe Job, keine Aenderung noetig.
Was fehlt, ist ein Tarif und keine Zeile Code.

Zu entscheiden ist deshalb nicht mehr hier, sondern daneben: Aufruesten auf
GitHub Team, oder die Trennung anders herstellen, oder bewusst ohne Durchsetzung
arbeiten. Solange das offen ist, darf niemand annehmen, `main` sei geschuetzt.
Die Verwaltungsrechte am Konto sind dann die einzige wirksame Grenze, und die
steht in keiner Datei dieses Repositories.

**Der Zuschnitt ist eine Setzung.** `tests/` und `docs/fachwissen/` sind
Grenzfaelle: wer die Oberflaeche baut, wird dafuer Tests schreiben wollen. Ob
die Grenze an der richtigen Stelle liegt, zeigt der erste Zweig, der daran
haengenbleibt.

2026-09-05: **zwei Befunde, bevor der erste Zweig kam.**

Zu eng: `lib/modell.ts` war vollstaendig geschuetzt und hiess in der ersten
Zeile „Datenhaltung der Erfassungsoberflaeche". 852 Zeilen, von denen 240 die
Mechanik der Zwischenlagerung waren. Jede neue Eingabemaske haette eine Freigabe
gebraucht. Behoben nicht durch eine Aenderung an dieser Liste, sondern durch den
Umzug der Mechanik nach `app/speicher.ts` — ADR 0048. **Die Liste blieb dabei
unveraendert**, weil `lib/` geschuetzt und `app/` frei ist. Das ist der Beleg,
den dieser Punkt verlangt hat: der Zuschnitt nach Ordnern traegt, sobald die
Ordner stimmen. Die Frage ist damit nicht beantwortet, aber sie hat ihre erste
Antwort.

Zu weit: `app/api/` war frei, weil `app/` frei ist. Dort entsteht Servercode mit
Zugangsdaten. Die Zeile `/app/api/` ist am selben Tag nachgetragen, nachdem
ADR 0045 `app/api/` als eigenen Bereich mit eigener Pruefung festgelegt hat.
Ohne 0045 waere die Zeile eine Behauptung gewesen; mit ihr gibt es eine
maschinelle Pruefung, die sagt, was dort stehen darf.

`tests/` und `docs/fachwissen/` sind weiterhin ungepruefte Setzungen.

**Das Skript versteht zwei Musterformen**, `/ordner/` und `/pfad/datei.ts`. Fuer
alles Weitere bricht es ab. Wer ein Muster mit Platzhalter braucht, erweitert
zuerst das Skript.

**Der zweite Mitarbeiter ist noch nicht Mitglied der Organisation.** Diese
Entscheidung entsteht vor dem Fall, den sie regelt. Der erste echte Zweig von
aussen ist zu beobachten: ob die Grenze traegt und ob die Meldung verstanden
wird, ohne dass jemand danebensteht.
