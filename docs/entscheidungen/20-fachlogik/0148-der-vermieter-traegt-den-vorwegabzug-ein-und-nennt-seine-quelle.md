---
id: 0148
titel: Der Vermieter trägt den Vorwegabzug je Kostenart ein und nennt seine Quelle
status: entschieden
datum: 2026-09-21
bereich: fachlogik
betrifft:
  - lib/abrechnung/umlage.ts
  - lib/rechnen.ts
  - lib/server/abrechnung.ts
  - lib/vertrag.ts
  - docs/fachwissen/verteilerschluessel.md
grundlage:
  - "BGH VIII ZR 78/05"
  - "BGH VIII ZR 251/05"
  - "§ 556a Abs. 1 BGB"
verwandt: [0021, 0025, 0026, 0097, 0123, 0146]
ersetzt:
geprueft: nein
---

## Kontext

Ein Haus mit einem Laden im Erdgeschoss. Der Laden verursacht dreimal so viel
Müll wie eine gleich große Wohnung — und zahlt nach seiner Fläche.

**Die Software kann das nicht anders.** `verteileNachSchluessel` teilt jeden
Betrag über alle Einheiten des Hauses; eine Einheit lässt sich nicht ausnehmen,
und es gibt keinen Weg, einen Teil der Kosten vorab herauszurechnen. Die
Abrechnung sieht dabei richtig aus: die Summen gehen auf, jede Zahl ist
nachvollziehbar, nur der Maßstab stimmt nicht. Das ist Issue #158.

Bis zum 2026-09-19 sollte `objekt.gesamtflaeche_m2` diesen Fall tragen — der
Vermieter sollte eine kleinere „Umlagefläche" eintragen und die Abweichung
bestätigen. Das war zweifach untauglich: die Rechnung hat die Zahl **nie
benutzt**, und rechtlich ist eine kleinere Fläche ohnehin nicht das Mittel. Die
Spalte ist mit ADR 0123 entfallen, der Fall dahinter blieb.

**Was das Fachwissen sagt** (`verteilerschluessel.md`, Abschnitt 8): Ein
Vorwegabzug ist nur erforderlich, wenn die gewerbliche Nutzung zu einer ins
Gewicht fallenden Mehrbelastung führt; die Beweislast trägt der Mieter; die
Instanzgerichte setzen die Schwelle zwischen drei und fünfzehn Prozent an.

**Was die Recherche vom 2026-09-21 ergänzt hat** — und was den Ausschlag gab:
Die Kosten des Gewerbes sind **getrennt zu erfassen**, wo das möglich ist. Erst
wenn das unmöglich ist, darf nach Fläche oder umbautem Raum aufgeteilt werden.
Die Aufteilung nach Fläche ist also kein gleichrangiges Verfahren, sondern der
Rückfall. Prüfstatus `sekundaer`, nicht anwaltlich geprüft.

Drei Wahlen des Projektinhabers vom 2026-09-21, alle drei aus dem
Lösungsvorschlag von Issue #158.

## Entscheidung

**Erstens: erkannt wird das Gewerbe an der Nutzungsart, die es schon gibt.**
`einheit.nutzungsart` führt seit Migration 0001 die Werte `wohnen`, `gewerbe`
und `gemischt`. Sie wird bis heute **nirgends gelesen** — der Vermieter füllt
sie aus, und es geschieht nichts. Kein zweites Merkmal, keine zweite Frage an
ihn.

**Zweitens: die Höhe trägt der Vermieter ein, je Kostenart und mit Quelle.** Er
nennt den Betrag, der auf das Gewerbe entfällt, und woher die Zahl stammt:
`eigene_rechnung`, `zwischenzaehler`, `angabe_dritter` oder `flaeche`. Die
Software rechnet den Betrag **nicht aus** und schlägt ihn nicht vor.

**Wer `flaeche` wählt, bekommt den Hinweis dazu:** dieser Weg gilt nur, wenn
eine getrennte Erfassung unmöglich ist. Der Hinweis ist eine Auskunft und keine
Sperre — ob getrennte Erfassung möglich war, weiß nur der Vermieter.

**Drittens: nur wo nach Fläche verteilt wird.** Ein Vorwegabzug ist zulässig
bei `wohnflaeche` und `miteigentumsanteile`. Bei `verbrauch`,
`externe_abrechnung` und `direktzuordnung` bleiben die Mehrkosten schon durch
den Schlüssel beim Verursacher; ein Vorwegabzug obendrauf zöge zweimal ab. Bei
`personen` und `einheiten` ist der Bezug kein Flächenbezug, und die Frage
stellt sich nicht.

**Viertens, und das ist keine Wahl, sondern eine Grenze: die Software
entscheidet nicht, ob ein Vorwegabzug nötig ist.** Sie bietet das Feld an und
füllt es nie von selbst. Ob die Mehrbelastung „ins Gewicht fällt", ist eine
Rechtsfrage mit einer Schwelle, die die Gerichte verschieden ziehen.

## Begründung

**Warum die vorhandene Nutzungsart und kein neues Merkmal.** Ein zweites Feld
neben einem, das dasselbe fragt, wird nach dem dritten Haus mechanisch
ausgefüllt — dasselbe Argument, mit dem ADR 0059 die allgemeine
Freigabepflicht abgeschafft hat. Und die Nutzungsart ist der Fall, für den sie
angelegt wurde: sie steht seit dem ersten Tag im Schema und hat seither auf
eine Verwendung gewartet.

**Warum der Vermieter die Zahl trägt und nicht die Software.** Die Praxis kennt
vier Quellen, und drei davon liegen außerhalb der Software: eine eigene
Rechnung des Ladens, ein Zwischenzähler, die Angabe eines Versicherers. Nur die
vierte — die Fläche — könnte die Software selbst rechnen, und sie ist
ausgerechnet die schlechteste: **sie löst genau den Fall nicht, für den es den
Vorwegabzug gibt**, nämlich dass das Gewerbe überproportional verursacht. Eine
Software, die nur die schlechteste der vier Quellen anbietet, drängt in die
falsche.

Das ist Regel 3 von der anderen Seite: dort rechnet kein Modell, hier rechnet
auch keine Formel.

**Warum die Quelle danebensteht.** Der Vorwegabzug verschiebt Geld zwischen
Gewerbe und Wohnungen. Im Streit muss der Vermieter sagen können, worauf die
Zahl beruht — und nach einem Jahr weiß er es nicht mehr, wenn nur der Betrag
dasteht. Dasselbe Muster wie bei der Umlagepraxis, wo jede Zeile ihre Herkunft
trägt (ADR 0097), und aus demselben Grund: **eine Zahl ohne Herkunft ist von
einer geratenen nicht zu unterscheiden.**

**Warum der Hinweis bei `flaeche` und keine Sperre.** Ob eine getrennte
Erfassung möglich gewesen wäre, kann die Software nicht wissen — bei einer
Gebäudeversicherung für das ganze Haus ist sie es oft nicht. Eine Sperre hielte
also den Normalfall auf. Ein Hinweis sagt dem Vermieter, was gilt, und lässt
ihn entscheiden.

**Warum nur bei flächenbezogenen Schlüsseln.** Steht `verbrauch`, ist der
Mehrverbrauch des Ladens bereits gemessen und ihm zugeordnet. Ein Vorwegabzug
zöge denselben Betrag ein zweites Mal ab — und zwar unsichtbar, weil beide
Schritte für sich richtig aussehen.

## Verworfene Alternativen

**Die Software rechnet den Abzug nach Fläche.** Keine Eingabe nötig, und für
den häufigsten Fall — Gewerbe verursacht ungefähr proportional — sogar richtig.
Verworfen: in genau diesem Fall braucht es gar keinen Vorwegabzug. Wo er nötig
ist, ist die Fläche der falsche Maßstab, und die Software bestärkte den
Vermieter in einer Zahl, die im Streit nicht trägt.

**Ein Faktor je Kostenart** („der Laden verursacht dreimal so viel Müll"). Näher
an der Wirklichkeit als die Fläche. Verworfen: es ist eine Zahl, die der
Vermieter schwer begründen kann, und sie sieht nach einer Messung aus, ohne
eine zu sein. Der Betrag aus einer eigenen Rechnung ist belegbar, der Faktor
nicht.

**Die Einheit ausnehmen statt vorweg abzuziehen.** Der Laden verschwindet aus
dem Nenner, die Kosten verteilen sich auf die übrigen. Kleiner Eingriff, kein
neues Feld. Verworfen: rechtlich ist der Vorwegabzug gemeint, und die beiden
ergeben **verschiedene Zahlen** — beim Ausnehmen trägt das Gewerbe gar nichts,
beim Vorwegabzug trägt es seinen Teil und die Wohnungen den Rest.

**Ein eigenes Merkmal „rechnet separat ab" neben der Nutzungsart.** Trennt
schärfer: ein Laden, der seine Kosten selbst zahlt, ist etwas anderes als
einer, der mitzahlt. Verworfen als verfrüht — der Unterschied lässt sich über
die Quelle `eigene_rechnung` ausdrücken, und ein Merkmal, das erst eine zweite
Entscheidung braucht, ist heute kein Merkmal, sondern eine offene Frage im
Schema.

**Eine Schwelle in Prozent, ab der die Software den Vorwegabzug verlangt.** Die
Instanzgerichte setzen sie zwischen drei und fünfzehn Prozent an. Verworfen:
eine Zahl daraus zu wählen hieße, eine Rechtsfrage zu entscheiden, die die
Gerichte selbst offen lassen — und sie stünde im Code, als wäre sie gemessen.

## Folgen

`einheit.nutzungsart` wird zum ersten Mal gelesen. Ein Haus gilt als gemischt
genutzt, sobald eine Einheit `gewerbe` oder `gemischt` trägt; nur dann bietet
die Oberfläche den Vorwegabzug an.

Der Vorwegabzug braucht eine eigene Tabelle: je Objekt, Jahr und Kostenart ein
Betrag, eine Quelle und ein Bestätigungsdatum. Regel 6 gilt — Zugriffsregel und
Isolationstest im selben Commit.

**Der Rechenkern bekommt keine Nutzungsart.** Was vorweg abgezogen wird, ist
beim Rechnen bereits ein Betrag; `lib/abrechnung/` erfährt nicht, warum. Damit
bleibt `verteileNachSchluessel` rein und unverändert — der Abzug geschieht
davor, am aufrufenden Rand.

Die Abrechnung muss den umlegbaren Betrag ausweisen. Nach der Rechtsprechung
seit 2016 genügt das; die Rechenschritte müssen nicht offengelegt werden. Ein
vorgenommener, aber **nicht ausgewiesener** Vorwegabzug ist dagegen ein
formeller Fehler (Fachwissen, Abschnitt 8, `sekundaer`).

`docs/fachwissen/verteilerschluessel.md` bekommt die Rangfolge der
Ermittlungswege, die dort bisher fehlt: getrennte Erfassung vor Aufteilung nach
Fläche. Prüfstatus `sekundaer`.

2026-10-05: **Punkt drei gilt nicht mehr → ADR 0288.** Seit ADR 0266 fällt die
Einheit mit Abzug aus dem Rest heraus, und ein Abzug zieht bei keinem Schlüssel
mehr zweimal ab. Er wirkt jetzt bei jedem Schlüssel, der nach einer Größe
verteilt, also auch bei Einheiten, Personen und Verbrauch. Bis dahin fiel er
dort still weg (Issue #669). Keinen Abzug tragen Messdienst, Direktzuordnung
und „nicht umlagefähig“; findet ein Abzug keine tragende Zeile, hält die
Abrechnung an. Die Punkte eins, zwei und vier gelten weiter.

## Offene Punkte

Was gilt, wenn ein Haus mehrere gewerbliche Einheiten hat und nur eine davon
überproportional verursacht. Heute wäre der Abzug einer je Kostenart für das
ganze Gewerbe; ob er je Einheit aufzuteilen ist, ist nicht entschieden.

Ob der Vorwegabzug eines Jahres in das nächste übernommen wird, wie die
Umlagepraxis aus ADR 0097. Dafür spricht, dass sich die Verhältnisse selten
ändern; dagegen, dass ein übernommener Betrag aus einer alten Rechnung stammt
und niemandem auffällt. Nicht entschieden.

Ob eine Abrechnung, die einen Vorwegabzug hätte haben müssen und keinen hat,
eine Auffälligkeit bekommt. Das setzte voraus, dass die Software die
Erheblichkeit beurteilt — siehe die vierte Festlegung oben.

2026-10-04: **Der erste Punkt oben ist entschieden → ADR 0266.** Jeder Abzug
nennt die Einheit, die ihn verursacht; mehrere gewerbliche Einheiten bekommen
je einen eigenen. Dabei kam heraus, dass diese Entscheidung auch offen gelassen
hatte, **wer** den Betrag trägt: die Umsetzung legte ihn beim Vermieter ab und
ließ die Gewerbeeinheit beim Rest im Nenner (Issue #626). ADR 0266 legt ihn auf
die Einheit und nimmt sie aus dem Rest.
