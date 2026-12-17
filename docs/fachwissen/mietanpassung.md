# Mietanpassung und Zustimmung

Stand 2026-09-19. **Nichts hiervon ist anwaltlich geprüft.** Die Fundstellen
sind am 2026-09-19 recherchiert; was daraus im Code folgt, steht in
`lib/mietanpassung.ts` und in ADR 0119.

## Grundsatz

Die naheliegende Annahme ist falsch. Sie lautet: eine Mieterhöhung braucht die
Zustimmung des Mieters. Richtig ist: **genau eine von sechs Anpassungsarten
braucht sie**, die übrigen fünf wirken durch einseitige Erklärung oder standen
schon im Vertrag.

Der Unterschied ist keine Feinheit. Er entscheidet, ob der Vermieter eine Frage
gestellt bekommt oder nicht — und wer ihn übersieht, hängt ihm fünf Fragen an,
die keine sind, oder verschluckt die eine, die zählt.

## Die sechs Anlässe

| Anlass | Zustimmung nötig | Grundlage | Prüfstatus | Datum |
|---|---|---|---|---|
| Mieterhöhung auf die ortsübliche Vergleichsmiete | **ja** | § 558 BGB, § 558b BGB | ungeprueft | 2026-09-19 |
| Anpassung der Betriebskostenvorauszahlung | nein | § 560 Abs. 4 BGB | ungeprueft | 2026-09-19 |
| Erhöhung nach Modernisierung | nein | § 559 BGB, § 559b BGB | ungeprueft | 2026-09-19 |
| Indexmiete | nein | § 557b BGB | ungeprueft | 2026-09-19 |
| Staffelmiete | nein | § 557a BGB | ungeprueft | 2026-09-19 |
| Sonstiges / nicht erkannt | unklar, es wird gefragt | — | entfaellt | 2026-09-19 |

## Warum die eine anders ist

**§ 558 BGB gibt einen Anspruch *auf Zustimmung*, nicht das Recht zur
Erhöhung.** Der Vermieter *verlangt* die Zustimmung; der Mieter hat bis zum
Ablauf des zweiten Kalendermonats nach Zugang Zeit. Stimmt er nicht zu, bleibt
dem Vermieter allein die Klage auf Zustimmung, und zwar innerhalb von drei
weiteren Monaten (§ 558b Abs. 2 BGB).

**§ 560 Abs. 4 BGB ist das Gegenstück**, im Wortlaut: „Sind
Betriebskostenvorauszahlungen vereinbart worden, so kann jede Vertragspartei
nach einer Abrechnung durch Erklärung in Textform eine Anpassung auf eine
angemessene Höhe vornehmen." Eine einseitige Erklärung, die **beiden** Seiten
offensteht. Drei Voraussetzungen: eine vorausgegangene Abrechnung, Textform,
und eine angemessene Höhe.

**Modernisierung und Indexmiete** werden ebenfalls durch Erklärung in Textform
geltend gemacht (§ 559b, § 557b Abs. 3 BGB). **Bei der Staffelmiete** stehen die
Stufen schon im Mietvertrag — zugestimmt wurde bei Vertragsschluss, und es gibt
nichts mehr zuzustimmen.

## Was daraus für die Abrechnung folgt

Die **Kaltmiete** geht in keine Betriebskostenabrechnung ein — Miete ist keine
Betriebskosten. Eine offene Zustimmung zu einer Mieterhöhung kann eine
Abrechnung deshalb nicht falsch machen.

Die **Vorauszahlung** geht ein, aber sie braucht keine Zustimmung. Auch hier
bleibt also nichts zu sperren.

Diese beiden Sätze sind der Grund, aus dem ADR 0119 **keine** Freigabesperre
kennt. Der erste Entwurf hatte eine, aus der Sorge heraus, eine Abrechnung
könnte mit einer Vorauszahlung rechnen, der niemand zugestimmt hat. Die
Recherche hat die Sorge aufgelöst.

## Nicht weiterverfolgt

**Während einer Staffelmiete sind Erhöhungen nach §§ 558 bis 559b
ausgeschlossen** (§ 557a Abs. 2 BGB). Ein Schreiben, das auf einem
Staffelmietvertrag eine Erhöhung auf die Vergleichsmiete verlangt, wäre damit
unwirksam. Die Software könnte das sehen, weil sie den Vertrag kennt — gebaut
ist es nicht, und es ist kein Teil von ADR 0119.

**Ob eine Vorauszahlungsanpassung ohne vorausgegangene Abrechnung wirksam ist**,
ist hier offen. § 560 Abs. 4 BGB nennt die Abrechnung als Voraussetzung; ob ein
Schreiben ohne sie ins Leere geht, ist nicht recherchiert. Die Software weiß,
ob es für dieses Haus eine Abrechnung gibt, könnte also fragen.

## Quellen

Recherche vom 2026-09-19, Gesetzestexte über gesetze-im-internet.de und
dejure.org, dazu die Darstellungen von Wolters Kluwer und Haufe zu § 560 Abs. 4
BGB. Sekundärquellen sind kein Ersatz für anwaltliche Prüfung; sie stehen hier,
damit nachvollziehbar ist, worauf die Zuordnung beruht.
