---
id: 0059
titel: Die Freigabe wird an der Besitzgrenze faellig und nicht bei jeder Pull Request
status: entschieden
datum: 2026-09-08
bereich: betrieb
betrifft:
  - .github/CODEOWNERS
  - docs/STAND.md
  - .github/workflows/zustaendigkeit.yml
  - .github/workflows/freigabe.yml
  - .github/workflows/pruefe.yml
  - scripts/pruefe-geschuetzte-pfade.mjs
  - tests/geschuetzte-pfade.test.ts
grundlage: []
verwandt: [0043, 0044, 0045, 0048, 0049]
ersetzt: 0053
geprueft: entfaellt
---

## Kontext

ADR 0053 hat das Vier-Augen-Prinzip ueber **eine erforderliche Freigabe ohne
Eigentuemerpflicht** erzwungen. Das Ruleset `main protection` steht seit dem
2026-09-07 scharf und verlangt sie fuer jede Pull Request, unabhaengig davon,
welche Pfade sie anfasst.

Damit braucht der Mitgruender fuer jede Aenderung an `app/` eine Freigabe des
Gruenders, obwohl `app/` ihm gehoert, und der Gruender fuer jede Aenderung an
`lib/` eine Freigabe des Mitgruenders, obwohl `lib/` ihm gehoert. Die Freigabe
faellt dort an, wo es nichts zu pruefen gibt, und faellt an derselben Stelle an
wie dort, wo es etwas zu pruefen gibt.

Eine Pflicht, die zwoelfmal die Woche mechanisch erfuellt wird, wird irgendwann
mechanisch durchgewunken. Dann steht die Form noch da und die Sache nicht mehr.

Der Anlass ist nicht theoretisch. Am 2026-09-07 lag mit Pull Request 12 der
erste Fall vor: eine Aenderung an `app/page.tsx`, die dem Mitgruender gehoert,
und eine an `supabase/migrations/`, die dem Gruender gehoert, in einem Zweig.

## Entscheidung

**Eine Freigabe wird faellig, wenn der Diff die Besitzgrenze aus
`.github/CODEOWNERS` ueberschreitet, und sonst nicht.** Im eigenen Bereich
mergt jeder allein.

Durchgesetzt wird das nicht ueber eine Einstellung, sondern in
`scripts/pruefe-geschuetzte-pfade.mjs`. Es rechnet bereits aus, welche
beruehrten Pfade jemand anderem gehoeren; es beantwortet jetzt zusaetzlich die
Frage, ob diese Person zugestimmt hat. Die Zustimmungen kommen als
`--freigaben=<liste>`, in derselben Form wie das `--dateien` aus ADR 0053.

`required_approving_review_count` im Ruleset geht von 1 auf 0. Die Pflicht
wandert von „immer eine Freigabe" zu „eine Freigabe an der Grenze".

Die Pruefung `zustaendigkeit` zieht aus `.github/workflows/pruefe.yml` in eine
**eigene Workflow-Datei** um und hoert zusaetzlich auf `pull_request_review`.
Der Name der Pruefung ist der Jobname und bleibt `zustaendigkeit`.

Eine Freigabe zaehlt nur zu dem Stand, auf den sie erteilt wurde.

## Begruendung

**Warum keine Einstellung.** Die Freigabezahl gilt fuer ein Ruleset, und ein
Ruleset zielt auf Zweige, nicht auf Pfade. „Eine Freigabe, aber nur wenn der
Diff `lib/` beruehrt" gibt es dort als Feld nicht. Der einzige pfadbewusste
Schalter, „Require review from Code Owners", tut das Gegenteil: er verlangt im
**eigenen** Bereich eine Freigabe, die niemand geben kann, weil niemand die
eigene Pull Request freigeben darf, und regelt den fremden richtig. Das ist der
Konstruktionsfehler, den ADR 0053 beschrieben und deshalb gemieden hat.

**Warum eine eigene Workflow-Datei.** `on:` gilt fuer den ganzen Workflow und
nicht fuer einen einzelnen Job. Kaeme `pull_request_review` in `pruefe.yml`
dazu, liefe der volle Testlauf samt Datenbank bei jeder Freigabe mit. Ihn dort
per `if:` zu ueberspringen ist der schlechtere Ausweg: ein uebersprungener
Pflichtcheck zaehlt bei GitHub als bestanden, und eine vorher rote Ampel wuerde
durch eine Freigabe gruen. Das ist genau die Fehlerrichtung, die dieser Umbau
vermeiden soll.

**Warum kein `push` mehr.** Bis hierher lief die Pruefung auch auf `push`, und
das war harmlos, solange sie nur den Diff ansah: beide Laeufe kamen zum selben
Ergebnis. Mit den Freigaben nicht mehr — ausserhalb einer Pull Request gibt es
keine, ein Push-Lauf waere also immer rot. Beide schreiben ihren Befund unter
demselben Namen an denselben Commit, und der spaetere gewinnt. Ein roter
Push-Lauf koennte eine erteilte Freigabe wieder zunichtemachen.

**Warum der Akteur ausdruecklich genannt wird.** Beim Ereignis
`pull_request_review` steht in `GITHUB_ACTOR` die Person, die freigegeben hat,
und nicht die, die geaendert hat. Gaebe der Gruender eine fremde Aenderung an
`supabase/` frei, waere er selbst der Akteur, der Pfad gehoerte ihm, und die
Pruefung ginge gruen durch, **ohne die Freigaben ueberhaupt anzusehen**. Der
Akteur kommt deshalb aus `pull_request.user.login`.

**Warum die Freigabe am Commit haengt.** Die Reviews-API nennt zu jeder
Freigabe den Commit, auf den sie sich bezieht. Ohne diesen Vergleich gibt einer
einmal frei und danach wird nachgeschoben.

**Warum der Ausfall streng ist.** Fehlt der Schalter oder ist die Liste leer,
gilt „keine Freigabe bekannt". Anders als bei `--dateien`, wo eine leere Liste
alles durchliesse und deshalb abbricht, sperrt eine leere Freigabeliste mehr
und nicht weniger. Nur die erste Richtung ist gefaehrlich.

## Verworfene Alternativen

**Die Eigentuemerpflicht von GitHub benutzen.** Siehe Begruendung: sie sperrt
den eigenen Bereich und regelt den fremden.

**`required_approving_review_count` einfach auf 0 und sonst nichts.** Dann
faellt das Vier-Augen-Prinzip auch dort weg, wo es gebraucht wird. Die Zahl
allein kennt den Unterschied nicht, um den es geht.

**Den Job in `pruefe.yml` lassen und mit `if:` steuern.** Ein uebersprungener
Pflichtcheck zaehlt als bestanden. Der Ausweg macht die Ampel unzuverlaessig in
genau der Richtung, die hier neu gefaehrlich ist.

**Die Freigaben im Workflow auswerten statt im Skript.** Haette den Umweg ueber
`--freigaben` gespart und das Skript ohne Netz und Token unpruefbar gemacht.
Die Auswertung waere dann nur in der CI beobachtbar gewesen, also genau dort,
wo ein Fehler teuer ist.

**Alle Freigaben zaehlen, unabhaengig vom Commit.** Einfacher und offen fuer
das Nachschieben nach erteilter Zustimmung.

## Folgen

Die Pruefung wechselt die Fehlerrichtung. Bis hierher konnte ein Fehler in ihr
nur zu viel sperren; jetzt kann er auch zu viel erlauben. Aus einer Bremse wird
eine Tuersteherin. Der Kreis schliesst sich, weil `.github/` und `scripts/` dem
Gruender gehoeren — wer die Waechter aendert, ueberschreitet selbst die Grenze.

Sechzehn Testfaelle in `tests/geschuetzte-pfade.test.ts` halten das Verhalten
fest, beide Richtungen: dass eine Freigabe oeffnet, und dass die falsche
Freigabe es nicht tut.

Nicos Oberflaechenarbeit liest dann niemand mehr. Das ist der bewusst gezahlte
Preis, kein Versehen.

2026-09-08: Beim Bauen mit absichtlichen Fehlern nachgeprueft, ob die Tests
greifen. Zwei von ihnen fallen, wenn eine Freigabe faelschlich jeden Pfad
deckt. Kein einziger faellt, wenn die Zeile entfernt wird, die den Akteur aus
den Freigaben herausrechnet — sie ist unerreichbar, weil wem ein Pfad gehoert
gar nicht erst beanstandet wird. Sie bleibt als Benennung der Regel stehen und
ist im Skript als ungeprueft gekennzeichnet.

2026-09-08: `docs/STAND.md` gehoert seitdem beiden. Sie ist die einzige nicht
erzeugte Datei, fuer die das gilt, und der Grund ist diese Pruefung und nicht
die Autorschaft. `scripts/pruefe-stand.mjs` haelt zwoelf Zahlen gegen das
Repository, neun davon als feste Groesse, die abbricht. Drei davon bewegt die
Arbeit an der Oberflaeche: `seiten` zaehlt die Seiten unter `app/`,
`entscheidungen` und `entscheidungen_offen` zaehlen auch die aus
`60-oberflaeche/`. Wer die Oberflaeche baut, macht damit `pruefen` rot an einer
Datei, die ihm nicht gehoert — beim Bauen einer neuen Seite und beim
Aufschreiben einer Entscheidung dazu, also an seiner taeglichen Arbeit.

Das war vor dieser ADR ein harter Stopp: die Pruefung verlangte, die Aenderung
aus dem Zweig zu nehmen. Seither waere es nur noch eine Freigabe. Der Besitz
wechselt trotzdem, weil eine Freigabe fuer das Nachziehen einer Zahl genau die
mechanisch erfuellte Pflicht waere, gegen die diese Entscheidung angetreten ist.

Erwogen und verworfen wurde, Zaehler und Urteil in zwei Dateien zu trennen —
die zwoelf Zahlen in eine gemeinsame, die Prosa in eine eigene. Es loest
dasselbe und kostet eine Datei mehr. Der Ausschlag gab, dass die Prosa ohnehin
nicht von Hand entsteht, sondern beim Lesen des Repositories: die Trennung haette
eine Grenze gezogen, die es in der Arbeitsweise nicht gibt.

2026-09-08: **Die Ampel sprang nicht um, und der Grund war eine falsche Annahme
in der Begruendung oben.** Dort steht, zwei Laeufe schrieben ihren Befund „unter
demselben Namen an denselben Commit, und der spaetere gewinnt". GitHub Actions
legt aber je Ereignis eine eigene **Pruefreihe** an, und gleichnamige Pruefungen
werden nur innerhalb einer Reihe zusammengefasst — die API sagt es selbst,
`?filter=latest` liefert bei zwei Reihen zwei Eintraege. Am Kopf-Commit von Pull
Request 15 standen deshalb zwei Pruefungen namens `zustaendigkeit`: eine rote
aus `pull_request` und eine gruene aus `pull_request_review`. Fuer eine
erforderliche Pruefung zaehlt jede von beiden. Die rote blieb stehen, und der
Zweig blieb gesperrt, obwohl die Freigabe vorlag und der spaetere Lauf sie
gesehen hatte.

Berichtigt, ohne an der Entscheidung selbst etwas zu aendern: der Befund kommt
aus genau einer Reihe. `zustaendigkeit.yml` hoert nur noch auf `pull_request`.
`.github/workflows/freigabe.yml` hoert auf `pull_request_review` und startet den
vorhandenen Lauf neu, statt selbst zu pruefen. Ein Neustart ist ein weiterer
Versuch derselben Reihe und ersetzt deren Ergebnis. Der Lauf holt die Freigaben
ohnehin frisch aus der API und den Akteur aus der Nutzlast der Pull Request;
beides ueberlebt den Neustart unveraendert, nachgesehen im Protokoll von Pull
Request 15.

Der Jobname dort heisst `anstossen` und ausdruecklich nicht `zustaendigkeit`.
Hiesse er so, stuende genau die zweite gleichnamige Pruefung wieder da, die er
behebt.

Erwogen und verworfen wurde, den Befund als **Commit-Status** statt als Pruefung
zu schreiben. Statusmeldungen ueberschreiben sich tatsaechlich je Name, die
Annahme von oben waere damit wahr geworden. Es haette aber den Typ der
erforderlichen Pruefung gewechselt, an die das Ruleset gebunden ist, und ein
Fehlgriff dort sperrt alles und ist von aussen nicht zu sehen. Der Neustart
laesst die Pruefung, wie sie ist.

## Offene Punkte

**Ob die Ampel nach einer Freigabe wirklich umspringt, ist ungeprueft.** Ein
Lauf aus `pull_request_review` muss seinen Befund am Kopf-Commit der Pull
Request eintragen, sonst bleibt die erforderliche Pruefung auf dem alten Stand
stehen. Die Vorlage dafuer ist verbreitet, hier aber nie beobachtet worden. Das
zeigt sich erst am ersten scharfen Fall und gehoert dort nachgesehen.

2026-09-08: **Erledigt, und die Antwort war nein.** Pull Request 15 war der
erste scharfe Fall. Der Lauf aus `pull_request_review` trug seinen Befund am
richtigen Commit ein, aber in einer zweiten Pruefreihe, und die rote aus der
ersten blieb daneben stehen. Was daraus folgt, steht oben unter Folgen. Von Hand
nachgestellt wirkt der Ausweg: ein Neustart desselben Laufes ersetzte die rote
Pruefung durch eine gruene, und Pull Request 15 stand unmittelbar darauf als
mergefaehig da.

**Dass `freigabe.yml` den Neustart von selbst ausloest, ist noch nicht
beobachtet.** Von Hand ist er nachgestellt. Ob er aus dem Ereignis heraus laeuft,
haengt zusaetzlich daran, dass `GITHUB_TOKEN` in diesem Repository
`actions: write` bekommen darf. Faellt er aus, bleibt die Ampel rot und sperrt —
die strenge Richtung, aber sie sieht aus wie der alte Fehler. Der Unterschied
steht in der Aktionsliste: ein eigener roter Lauf `anstossen` mit dem Grund
darin, statt gar keines Laufes.

**Die Frische der Freigabe ist nicht durch Tests gedeckt.** Der Vergleich gegen
den Kopf-Commit steht im Workflow und nicht im Skript; die Testfaelle koennen
ihn deshalb nicht erreichen. Wer ihn versehentlich entfernt, faellt keinem Test
auf.

**Gruppen als Eigentuemer sind nicht vorgesehen.** Eine Freigabe traegt einen
Personennamen und liesse sich einer Gruppe nicht zuordnen. `.github/CODEOWNERS`
fuehrt heute keine; das Skript bricht laut ab, statt still rot zu bleiben.

**Der Notweg bleibt ungeregelt**, uebernommen aus ADR 0053. Bei zwei Personen
kann niemand allein zusammenfuehren, wenn der andere ausfaellt. Die Umgehung
setzt Verwaltungsrechte voraus, und damit ist die Sperre technisch immer
umgehbar.

**Der Abnahmetest aus ADR 0053 ist nur zur Haelfte gefahren.** Pull Request 12
hat den geschuetzten und den freien Pfad in einem Zweig gemischt und konnte
deshalb nur rot werden. Dass die Sperre greift und `app/` dabei durchgelassen
wird, steht im Protokoll; dass eine Pull Request allein an `app/` gruen wird und
mergefaehig dasteht, nicht.
