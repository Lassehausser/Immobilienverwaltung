---
id: 0100
titel: Eine Pruefregel traegt ihre Rechtsgrundlage und schweigt, solange diese ungeprueft ist
status: entschieden
datum: 2026-09-14
bereich: fachlogik
betrifft:
  - lib/umlagepruefung.ts
  - lib/katalog.ts
  - docs/fachwissen/umlage.md
  - app/texte/hindernisse.ts
grundlage:
  - "§ 2 BetrKV"
  - "§ 1 Abs. 2 BetrKV"
  - "§ 556 Abs. 1 BGB"
  - "§ 556 Abs. 3 BGB"
  - "§ 7 HeizkostenV"
  - "BGH VIII ZR 159/05"
verwandt: [0015, 0034, 0037, 0049, 0059, 0097, 0098]
ersetzt:
geprueft: nein
---

## Kontext

Aus der hochgeladenen alten Abrechnung soll hervorgehen, ob die damalige
Vorgehensweise in Ordnung war, und was nicht in Ordnung ist, soll dem Vermieter
mit Begründung und mit der besseren Vorgehensweise vorgelegt werden.

Die Software kann das nur dort sagen, wo im Repository eine Rechtsgrundlage
hinterlegt ist. Gemessen ist der Bestand dünn. `docs/fachwissen/umlage.md` führt
**jede** seiner 24 Positionszeilen und alle vier Leerstandszeilen auf
`ungeprüft`. `heizkosten.md` und `fristen.md` stehen in der Übersicht als
„geplant und nicht vorhanden". § 556a BGB kommt im ganzen Repository genau
einmal vor, als Grundlage-Eintrag von ADR 0026. Belastbar sind heute nur der
Kostenartkatalog mit seinen Rechtsgrundlagen je Position und die Spanne 0,50 bis
0,70 nach § 7 HeizkostenV — letztere steht als Datenbankbedingung und als
eigener Satz im Servercode, das Produkt handelt dort also bereits nach einer
Grundlage, deren Prüfstatus `ungeprüft` lautet.

Dazu kommt Regel 3: kein LLM rechnet. Ein Modell über die Rechtmäßigkeit einer
Umlage urteilen zu lassen wäre dieselbe Regelverletzung eine Etage höher, nur
schwerer zu bemerken — ein Urteil ohne nachvollziehbaren Grund, das wie eine
Prüfung aussieht.

Der Nutzer hat entschieden, die Prüfung jetzt zu bauen und die Grundlagen
nachzuliefern. Das braucht eine Bauart, in der eine ungeprüfte Regel weder
behauptet noch verrottet.

## Entscheidung

**Es gibt zwei Arten von Befund, und nur eine ist schaltbar.**

Eine **Probe** ist Arithmetik. Sie stellt fest, dass Zahlen nicht zusammenpassen,
und behauptet nichts über Recht. Sie braucht keine Grundlage und läuft immer.

Eine **Beanstandung** ist eine Rechtsaussage. Sie trägt eine Grundlage und einen
Prüfstatus.

**Jede Beanstandungsart trägt ihre Grundlage, ihren Prüfstatus und die Fundstelle
im Fachwissen**, in einer Tabelle über alle Arten. Eine neue Art ohne Eintrag ist
ein Übersetzerfehler und nicht ein Versehen, das auffällt, wenn es schadet.

**Der Prüfstatus ist der Schalter.** Es gibt keine zweite Schaltgröße daneben.
Eine Beanstandung, deren Grundlage `ungeprüft` ist, wird erzeugt und verworfen.

**Ein Test hält die Tabelle gegen `docs/fachwissen/`.** Weicht ein Prüfstatus im
Code von dem an der Fachaussage ab, wird er rot.

**Zwei Tests je Regel.** Der eine ruft die Regel unmittelbar auf und prüft, dass
sie auf ihrer Eingabe anschlägt. Der andere ruft den Sammelaufruf und prüft das
**Schweigen**. Beide bleiben grün, während die Regel stumm ist.

**Eine Frage ist auch ohne geprüfte Grundlage zulässig.** Wo die Grundlage fehlt
oder enger ist als der Fall, wird nicht beanstandet, sondern gefragt. Eine Frage
behauptet nichts, und die Antwort wird als Begründung festgehalten.

**Der Befund trägt keinen deutschen Satz im Kern.** Er ist eine Angabe; der Satz
für den Vermieter steht in der Oberfläche.

## Begründung

**Warum zwei Arten und nicht ein Schalter über alles.** Wäre alles schaltbar,
sagte die Prüfung am ersten Tag nichts, weil heute nichts geprüft ist. Dabei ist
der nützlichste Teil gar keine Rechtsaussage: dass die Summe der Beträge je
Wohnung nicht zum Gesamtbetrag passt, fängt die ausgelassene Wohnung, und dafür
braucht niemand einen Paragraphen. Die Trennung sorgt dafür, dass der erste Tag
bereits das liefert, was wirklich trägt.

**Warum der Prüfstatus selbst schaltet.** Zwei Größen für dieselbe Sache laufen
auseinander, und die Abweichung fällt genau dann auf, wenn sie schadet — dieselbe
Begründung, mit der `beleg_extraktion` die Herkunftsliste bewusst nicht ein
zweites Mal als Bedingung führt. Ein Statuswort ist zugleich die kleinstmögliche
Freigabe: Scharfschalten ist die Änderung eines Wortes in einer Zeile, und das
ist ein Diff, den der Nutzer ohne Code zu lesen beurteilen kann.

**Warum die Tabelle über alle Arten geht.** Dasselbe Muster wie bei den
Hindernistexten, und mit derselben Eigenschaft: ein Wächter, der nicht vergessen
werden kann, weil er nicht aufgerufen werden muss. Eine Beanstandung ohne
Grundlage kann so gar nicht erst entstehen.

**Warum die Regel jetzt entsteht und nicht nach der Grundlage.** Sie zu schreiben
kostet am wenigsten, solange der Fall frisch ist und die Belege danebenliegen.
Und ein Prüfstatus, der eine sichtbare Wirkung hat, macht das Warten sichtbar,
statt es zu vergessen. Die Liste dessen, was zu prüfen ist, entsteht dabei
nebenbei und ist genau der Inhalt, der sonst nirgends steht.

**Warum eine Frage etwas anderes ist als eine Beanstandung.** Der wichtigste Fall
zeigt es. Dass der Schlüssel gegenüber dem Vorjahr gewechselt hat, ist eine
Tatsache und keine Rechtsaussage. Ob der Wechsel unzulässig war, ist eine, und
die dazu vorhandene Aussage ist zudem enger als der Fall — sie betrifft die
Änderung **wegen Leerstands**. „Der Schlüssel hat sich geändert. Warum?" ist
deshalb heute zulässig, nützlich und ehrlich, während „Der Wechsel ist
unzulässig" es nicht wäre.

**Der Widerspruch zu ADR 0034, und wie er aufgelöst wird.** Jene Entscheidung
hält fest, dass der Prüfstatus an zwei Stellen geführt und **im Code nicht
wiederholt** wird, und sie strich die Pflicht zu einem Kommentar im Code, weil er
26 Tage lang unbefolgt blieb, ohne dass es jemand bemerkte. Diese Entscheidung
setzt den Status nun doch in den Code, und der Unterschied trägt: ein Kommentar
hat keine Wirkung und verrottet deshalb unbemerkt, ein Schalter hat eine und
kann es nicht — ein falscher Wert ändert sichtbar das Verhalten, und ein Test
hält die Zusage. Damit die Wiederholung trotzdem keine zweite Wahrheit wird,
hält ein Test sie gegen die Fachaussage. Aus einer unbewachten Doppelung wird
eine bewachte, und das ist der Unterschied, den ADR 0034 selbst zum Maßstab
macht.

## Verworfene Alternativen

**Erst die Rechtsgrundlagen beschaffen, dann die Regeln bauen.** Die saubere
Reihenfolge auf dem Papier. Sie verschiebt die Arbeit an den Punkt, an dem der
Fall nicht mehr frisch ist, und sie hinterlässt keine Liste dessen, was zu prüfen
wäre — die Liste entsteht ja erst beim Schreiben der Regeln.

**Ein Schalter über alle Befunde.** Einfacher und am ersten Tag wirkungslos.

**Status und ein zweites Kennzeichen `aktiv`.** Erlaubt, eine geprüfte Regel
vorübergehend stumm zu stellen. Bezahlt wird das mit zwei Größen, die dasselbe
sagen sollen, und mit der Frage, welche gilt, wenn sie sich widersprechen.

**Die Beanstandung vom Modell beurteilen lassen.** Verstößt gegen Regel 3 und
hätte die schlechteste Eigenschaft einer Rechtsprüfung: sie sähe aus wie eine und
wäre nicht nachvollziehbar. Ein Produkt, das so etwas ausliefert, hat keine
Haftungsgrundlage.

**Die ungeprüften Regeln gar nicht erst schreiben.** Wäre ehrlicher aussehend und
tatsächlich unehrlicher: dann steht im Repository nicht, dass die Frage besteht.
Eine dokumentierte offene Frage ist ein Ergebnis.

**Den Status nur im Fachwissen führen und zur Laufzeit von dort lesen.** Vermeidet
die Doppelung und macht aus einer reinen Funktion eine, die das Dateisystem
anfasst. Der Preis steht in keinem Verhältnis; ein Test leistet dasselbe.

## Folgen

2026-09-14: Am ersten Tag beanstandet **keine** Regel, weil keine Grundlage
geprüft ist. Wirksam sind die Proben und die Frage nach dem Schlüsselwechsel. Das
ist der beabsichtigte Zustand und kein Ausfall.

2026-09-14: Die Liste der Beanstandungsarten mit ihren Grundlagen ist zugleich
die Arbeitsliste für die rechtliche Prüfung. Sie geht als Änderungswunsch ins
Repository, damit sie nicht im Gespräch verschwindet.

2026-09-14: Erster Kandidat fürs Scharfschalten ist der Verbrauchsanteil nach
§ 7 HeizkostenV. Dort handelt das Produkt bereits nach der Grundlage — als
Datenbankbedingung seit Migration 0001 und als Satz im Servercode —, während ihr
Prüfstatus `ungeprüft` lautet. Diese Lücke zwischen Praxis und Status besteht
unabhängig von dieser Entscheidung und wird durch sie nur sichtbar.

2026-09-21: **Die erste Regel ist scharf** — `nicht_umlagefaehig_verteilt`,
gestützt auf §§ 1 und 2 BetrKV im Wortlaut und auf die beiden
BGH-Entscheidungen zu Rauchwarnmeldern im Volltext (VIII ZR 379/20 vom
11.05.2022, VIII ZR 117/21 vom 05.10.2022). Damit erreicht zum ersten Mal eine
Rechtsaussage den Vermieter. Vier Regeln bleiben stumm; Issue #87 führt sie.

2026-09-21: **Ein Schalter genügt für sieben Positionen, und das ist kein
Zufall.** Die Regel feuert allein bei `umlagefaehigkeit === 'nein'`. Alles
Schwierige steht im Katalog auf `klaerung_erforderlich` und läuft an ihr
vorbei — der Katalog hat die Last vorher getrennt. Wäre das nicht so, bräuchte
es einen Schalter je Position.

2026-09-21: **Die Lücke, die das Scharfschalten aufmacht, und ihr Riegel.**
`fachwissen` zeigt auf eine einzige Zeile, deren Prüfstatus für alle sieben
steht. Eine achte Position auf `nein` erbte die Schärfe, ohne dass ihre
Grundlage angesehen worden wäre. `tests/umlagepruefung.test.ts` zählt die
sieben deshalb ab und verlangt für jede eine Zeile in
`docs/fachwissen/umlage.md`, die weder `ungeprueft` noch `sekundaer` trägt und
die Grundlage aus dem Katalog nennt.

2026-09-21: **Vier Grundlagentexte mussten vorher berichtigt werden**, weil sie
mit dem Scharfschalten zu Behauptungen gegenüber dem Vermieter werden:
„nicht im Katalog des § 2 BetrKV" ist wegen § 2 Nr. 17 kein Argument (zweimal),
„BGH, Aktenzeichen offen" ist jetzt belegt, und die Zuführung zur Rücklage
stützt sich auf § 1 Abs. 1 statt auf Abs. 2 Nr. 2. Migration 0051 zieht die
Datenbank nach.

2026-09-21: **Die Skala aus ADR 0105 unterscheidet nicht, ob eine Aussage im
Wortlaut steht oder aus ihm folgt.** Bei der Rücklagenzuführung ist
`belegt` nach der Definition richtig — der Primärtext ist gelesen —, und
trotzdem ist es eine Subsumtion und keine Nennung. Das ist hier nur vermerkt,
nicht gelöst.

2026-09-14: Der Kostenartkatalog bleibt, was er ist. Seine Rechtsgrundlagen je
Position sind bereits am Beleg sichtbar, mit dem Zusatz „nicht anwaltlich
geprüft". Diese Entscheidung ändert daran nichts und übernimmt die Formulierung.

2026-09-14: **Gebaut.** `lib/umlagepruefung.ts` führt fünf Beanstandungsarten,
alle auf `ungeprüft`, und `beanstande()` liefert deshalb leer. Neunzehn
Testfälle: jede Regel schlägt auf ihrer Eingabe an, der Sammelaufruf schweigt,
und ein Fall weist nach, dass der Wächter Zähne hätte — die genannten Zeilen in
`docs/fachwissen/` tragen wirklich `ungeprüft`, ein Scharfschalten im Code
allein würde also rot.

2026-09-14: **Der Grundsatz in `docs/fachwissen/umlage.md` hat eine Tabelle
bekommen.** Er stand nur als Fließtext da, ohne Grundlage- und Prüfstatusspalte.
Damit zeigte die Regel `umlage_ohne_vereinbarung` auf Text, den keine Maschine
auf seinen Status prüfen kann — der Wächter wäre dort zahnlos gewesen. Drei
Zeilen, alle `ungeprüft`, mit Datum.

2026-10-28: Die fehlende Angabe für `umlage_ohne_vereinbarung` gibt es jetzt:
ADR 0433 füllt `mietverhaeltnis_kostenart`. Die Regel bleibt stumm, solange
§ 556 Abs. 1 BGB ungeprüft ist. Dieselbe Frage stellt 0433 aber als Hindernis
mit dem Ausweg „umlegen“, und das ist eine bewusste Abweichung von dieser
Entscheidung, dort begründet.

## Offene Punkte

2026-09-14: **Umlagefähig ist nicht dasselbe wie umlegbar.** Der Katalog nach
§ 2 BetrKV ist nur die notwendige Bedingung; hinzu kommt die Vereinbarung im
Mietvertrag nach § 556 Abs. 1 BGB. Eine Regel, die allein am Katalog urteilt,
sagt deshalb systematisch zu viel. Die Angabe dazu läge in
`mietverhaeltnis_kostenart`, und die ist heute totes Schema — siehe ADR 0102. Die
Regel wird geschrieben und bleibt doppelt gesperrt: durch den Prüfstatus und
durch die fehlende Angabe.

2026-09-14: **Gewerbe und Wohnraum werden nicht unterschieden.**
`docs/fachwissen/umlage.md` sagt nur, dass es bei Gewerbemiete anders ist, und
nicht wie. Eine Regel, die bei gewerblicher Nutzung anders urteilt, hätte keine
Grundlage. Ein Vorwegabzug hat im Schema bis heute kein Feld.

2026-09-14: **Die CO2-Aufteilung ist nicht formulierbar.** Das Zehn-Stufen-Modell
steht als Hinweis in der Schemaübersicht, ausdrücklich ungeprüft; es gibt keine
Stufentabelle und keine Regel für Nichtwohngebäude im Repository.

2026-09-14: **Zwei Aussagen im eigenen Fachwissen widersprechen einander.** Die
Miete für Rauchwarnmelder gilt als nicht umlagefähig, mit der Grundlage „BGH,
Aktenzeichen offen"; die Messgerätemiete gilt als umlagefähig, hergeleitet aus
der Praxis einer bestehenden Abrechnung. Worin sich beide Fälle unterscheiden,
führt `umlage.md` selbst als offene Prüfung. Beide Regeln bleiben stumm, bis das
geklärt ist.
