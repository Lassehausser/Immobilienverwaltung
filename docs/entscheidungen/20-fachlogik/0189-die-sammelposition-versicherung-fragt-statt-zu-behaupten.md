---
id: 0189
titel: Die Sammelposition Versicherung kommt in den Katalog und fragt, statt zu behaupten
status: ersetzt
datum: 2026-09-23
bereich: fachlogik
betrifft:
  - lib/katalog.ts
  - supabase/migrations/0057_kostenart_versicherungen_gesamt.sql
  - lib/beleg/praxis.ts
  - app/texte/proben.ts
  - lib/server/pruefung.ts
  - lib/umlagepruefung.ts
  - docs/fachwissen/umlage.md
grundlage:
  - "§ 2 Nr. 13 BetrKV"
  - "§ 1 Abs. 1 BetrKV"
  - "§ 18 Abs. 4 WEG"
verwandt: [0015, 0100, 0105, 0151]
ersetzt:
geprueft: nein
---

## Kontext

Der Kostenartkatalog führt drei Versicherungen: `versicherung_gebaeude`,
`versicherung_feuer` und `versicherung_haftpflicht`. Alle drei stehen auf
`umlagefaehigkeit: 'ja'`, tragen `§ 2 Nr. 13 BetrKV` und verteilen nach
Wohnfläche. Migration 0006 hat die Feuerversicherung nachgetragen, weil eine
reale Abrechnung sie getrennt führte.

Beim Testen an einer Abrechnung einer WEG-Verwaltung am 2026-09-23 ist der
umgekehrte Fall aufgetreten: das Dokument führt **eine** Zeile, und die heißt
schlicht „Versicherung". Welche Policen darin stecken, steht nicht darauf.
Um das aufzuschlüsseln, müsste der Vermieter Belegeinsicht bei der Verwaltung
verlangen — ein eigener Vorgang mit eigener Frist.

Damit hat er im Katalog keine Zeile, die sein Dokument abbildet. Er muss raten,
welche der drei gemeint ist, oder den Betrag auf drei Positionen verteilen, die
er nicht kennt. Die Gegenüberstellung mit der Abrechnung der Verwaltung stimmt
dann nicht mehr: eine Zeile im Original steht drei möglichen im System
gegenüber. Es ist derselbe Fall wie bei Migration 0006, nur andersherum — dort
fehlte das Aufgeteilte, hier fehlt das Zusammengefasste.

Offen waren drei Punkte, und keiner davon ist eine Formalie: die
Umlagefähigkeit, das Verhältnis zur Prüfregel `nicht_umlagefaehig_verteilt`,
und die Rechtsgrundlage.

## Entscheidung

Der Katalog bekommt die Position `versicherung_gesamt`, Bezeichnung
**„Gesammelte Versicherungen"**, mit `umlagefaehigkeit: 'klaerung_erforderlich'`,
`betrkv_ziffer: null`, `rechtsgrundlage: '§ 2 Nr. 13 BetrKV oder § 1 Abs. 1
BetrKV'` und `standard_schluessel: 'wohnflaeche'`.

Der Klärungshinweis nennt die Rechtsschutzversicherung der Gemeinschaft als
den Fall, der die Sammelzeile teilweise nicht umlagefähig macht, und verweist
auf die Belegeinsicht nach § 18 Abs. 4 WEG.

Damit gilt dreierlei:

1. Die Position löst eine **Rückfrage** aus und keine Behauptung.
2. Sie löst in `lib/umlagepruefung.ts` **nichts** aus. Die Regel
   `nicht_umlagefaehig_verteilt` feuert allein bei `umlagefaehigkeit === 'nein'`
   und läuft an ihr vorbei — wie bei Heizungswartung, Hauswart,
   Abrechnungsdienst und unbestimmter Wartung.
3. Die Lückenprüfung in `lib/server/pruefung.ts` mahnt sie **nicht** an. Sie
   nimmt alle Positionen mit `ja` als erwartet; `klaerung_erforderlich` steht
   nicht darin.
4. Steht sie auf einem Blatt **neben** einer ihrer Einzelarten, fragt eine
   neue Probe `sammelposition_und_einzelposten` nach, ob der Einzelbetrag in
   der Summe schon steckt. Welche Einzelarten zu welcher Sammelposition
   gehören, steht als `SAMMELPOSITIONEN` in `lib/katalog.ts`.

Die Rechtsgrundlage ist **nicht anwaltlich geprüft**. Der Prüfstatus steht an
der Fachaussage in `docs/fachwissen/umlage.md` und lautet `ungeprueft`.

## Begründung

**Warum überhaupt in den Katalog.** Das Aufnahmekriterium aus ADR 0015 ist das
Vorkommen und nicht die Umlagefähigkeit: eine Position gehört hinein, wenn sie
in einer realen Abrechnung auftauchen kann. Sie kann, sie stand auf dem
Dokument. Ein Katalog, der eine reale Zeile nicht abbilden kann, zwingt den
Vermieter zu einer Genauigkeit, die sein Dokument nicht hergibt — und jede
Genauigkeit, die er dann herstellt, ist geraten.

**Warum `klaerung_erforderlich` und nicht `ja`.** Drei Gründe, von denen der
zweite der messbare ist.

Erstens die Sache: eine Sammelzeile kann eine Police enthalten, die keine
Betriebskosten sind. Die Rechtsschutzversicherung der Gemeinschaft ist der
Regelfall dafür. Wer sie auf `ja` setzt, behauptet über den Inhalt einer Zeile
etwas, das niemand gesehen hat. Das ist genau die Behauptung, gegen die
ADR 0015 den dritten Zustand eingeführt hat: „Der dritte Zustand ist die
Entscheidung, die Frage sichtbar zu machen."

Zweitens die Wirkung im Code: `lib/server/pruefung.ts` nimmt alle Positionen
mit `ja` als die Arten, die in fast jedem Haus anfallen, und mahnt sie an, wenn
sie fehlen. Ein `ja` auf der Sammelposition hieße, dass die Software **jeden**
Vermieter auffordert, zusätzlich zu seinen drei sauber geführten
Einzelversicherungen noch eine Sammelzeile anzulegen. Das ist derselbe Fehler,
den ADR 0151 beim Kabelanschluss abgestellt hat — dort hat die Software zur
Umlage aufgefordert, hier würde sie zur Doppelerfassung auffordern.

Drittens die Zählung: die Sammelposition ist inhaltlich die Schwester von
`sonstige_betriebskosten` („Sonstige Betriebskosten (unaufgeschlüsselt)") und
`abrechnungsdienst` („Abrechnungsdienst (unklar)"). Beide stehen auf
`klaerung_erforderlich`, beide verweisen im Hinweis auf eine Aufschlüsselung,
`abrechnungsdienst` sogar wörtlich auf § 18 Abs. 4 WEG. Eine vierte Position
desselben Zuschnitts anders zu behandeln, hätte einen eigenen Grund gebraucht,
und es gibt keinen.

**Warum sie in der Umlageprüfung nichts auslöst.** Die Regel
`nicht_umlagefaehig_verteilt` ist eine Rechtsaussage: sie sagt dem Vermieter,
dass er etwas nicht hätte umlegen dürfen. Über eine Zeile, deren Inhalt
unbekannt ist, lässt sich dieser Satz nicht sagen. Er wäre in der Mehrzahl der
Fälle falsch — die meisten Sammelzeilen enthalten nur Sach- und
Haftpflichtversicherung und sind vollständig umlagefähig.

Dass daraus folgt, dass der Vermieter die Sammelposition nach Wohnfläche
verteilen kann, ohne dass etwas anschlägt, ist die bewusste Kehrseite. Die
Warnung trägt der Klärungshinweis, nicht die Prüfregel. Dasselbe gilt heute
schon für `sonstige_betriebskosten`, wo § 2 Nr. 17 BetrKV zusätzlich eine
Vereinbarung im Mietvertrag voraussetzt und trotzdem keine Beanstandung
entsteht.

Nebenbei berührt die Entscheidung die Lücke nicht, die `lib/umlagepruefung.ts`
im Kopfkommentar benennt: dort steht **eine** Fachwissenszeile für alle sieben
Positionen mit `nein`, und eine achte erbte die Schärfe, ohne dass ihre
Grundlage je angesehen worden wäre. Es kommt keine achte hinzu. Der Abzähltest
in `tests/umlagepruefung.test.ts` bleibt bei seinen sieben.

**Warum die Nachfrage an der Zeile hängt und nicht am Klärungshinweis.** Der
Klärungshinweis kommt immer, wenn die Position gewählt wird. Ein Satz über die
Doppelzählung stünde dort auch in dem Fall, in dem es gar keine Einzelzeile
gibt — also fast immer — und wäre nach dem dritten Mal weggelesen. Die
Doppelzählung ist außerdem keine Eigenschaft der Kostenart, sondern eine des
Blattes: sie entsteht erst, wenn zwei bestimmte Zeilen nebeneinander stehen.
Solche Aussagen gehören zu den Proben in `lib/beleg/praxis.ts`, nicht an den
Katalogeintrag. Entscheidung des Projektinhabers vom 2026-09-23.

Die beiden bestehenden Netze fangen den Fall nicht: `kostenart_doppelt`
vergleicht Katalogcodes, und die sind verschieden; die Saldoprobe greift nur,
wenn das Blatt Saldo und Vorauszahlung nennt und jede Zeile einen Betrag
trägt — und sie sagt dann „Saldo stimmt nicht" statt zu nennen, woran es liegt.

**Warum `betrkv_ziffer: null`.** Welche Ziffer gilt, ist genau das, was das
Dokument nicht sagt. Steckt nur Sach- und Haftpflicht darin, ist es
§ 2 Nr. 13 BetrKV; steckt Rechtsschutz darin, ist dieser Anteil nach
§ 1 Abs. 1 BetrKV überhaupt keine Betriebskostenposition. Eine Ziffer
einzutragen hieße, die Frage zu beantworten, die die Position stellt. Der
Katalog kennt dieses Muster bereits: `abrechnungsdienst` und
`wartung_unbestimmt` tragen beide `null`, und `abrechnungsdienst` trägt in
`rechtsgrundlage` zwei Möglichkeiten mit „oder" dazwischen. Dem folgt diese
Position wörtlich.

## Verworfene Alternativen

**`umlagefaehigkeit: 'ja'`, wie die drei Einzelpositionen.** Behauptet über den
Inhalt einer unbekannten Zeile und lässt die Lückenprüfung sie bei jedem
Vermieter anmahnen. Siehe Begründung.

**`umlagefaehigkeit: 'nein'`.** Wäre in der Mehrzahl der Fälle falsch und würde
den Vermieter beanstanden, der alles richtig gemacht hat — dasselbe Argument,
mit dem der Kabelanschluss in ADR 0151 nicht auf `nein` gesetzt wurde. Dazu
käme, dass sie als achte Position mit `nein` die Schärfe der Regel
`nicht_umlagefaehig_verteilt` geerbt hätte, ohne dass ihre Grundlage geprüft
wäre. Der Abzähltest hätte das gefangen, und richtig daran ist, dass er es
hätte tun müssen.

**Eine neue Beanstandungsart `sammelposition_unaufgeschluesselt` in
`lib/umlagepruefung.ts`.** Nicht zu verwechseln mit der Probe aus Punkt 4:
eine Beanstandung ist nach ADR 0100 eine **Rechtsaussage** und braucht eine
Fachaussage mit Prüfstatus `belegt`; die gibt es nicht, also wäre die Regel von
Tag eins an stumm. Die Probe dagegen ist Arithmetik über ein Blatt, behauptet
nichts über Recht und wirkt deshalb sofort. Vor allem aber gäbe es sie
dann für **eine** Sammelposition, während `sonstige_betriebskosten` denselben
Zuschnitt hat und leer ausginge. Wenn diese Regel kommt, kommt sie für beide
und mit eigener Entscheidung. Steht unter „Offene Punkte".

**Bezeichnung „Versicherungen gesamt".** Der ursprüngliche Vorschlag aus
Issue #357 und bis zum 2026-09-23 auch so gebaut. Verworfen, weil „gesamt" auf
einer Abrechnung das Wort für eine **Summenzeile** ist: „Versicherungen gesamt"
liest sich als die Summe der Zeilen darüber. Das ist genau die Lesart, aus der
die Doppelzählung entsteht, die Punkt 4 der Entscheidung abfängt — der Name
hätte zu dem Fehler eingeladen, gegen den daneben eine Probe gebaut wird.

**Bezeichnung „Versicherungen (unaufgeschlüsselt)", nach dem Muster von
`sonstige_betriebskosten`.** War der Gegenvorschlag zu „gesamt" und ist aus
demselben Grund richtig. Verworfen zugunsten von „Gesammelte Versicherungen",
weil die Klammer im Auswahlfeld schlechter liest als ein Adjektiv und das
Wort „gesammelt" dieselbe Aussage ohne Nebensatz trägt. Entscheidung des
Projektinhabers vom 2026-09-23.

**Den Hinweis auf die Doppelzählung in den Klärungshinweis schreiben.** Wäre
eine Zeile statt einer Probe gewesen. Verworfen: er käme immer und würde
weggelesen. Siehe Begründung.

**Die drei Einzelpositionen zusammenlegen und die Sammelposition zur einzigen
machen.** Bricht die Gegenüberstellung bei jedem Vermieter, dessen Abrechnung
die Versicherungen getrennt führt — also genau der Fall, für den Migration 0006
angelegt wurde. Und ADR 0015 hält unter „Folgen" fest, dass kein `code` aus dem
Systemkatalog umbenannt wird, sobald echte Belege darauf verweisen.

## Folgen

`lib/katalog.ts` führt vier Versicherungspositionen statt drei, die Datenbank
ebenso. Der Abgleichtest in `tests/katalog.test.ts` hält beide Orte Feld für
Feld gegeneinander und fängt ein Auseinanderlaufen.

Die Zahl der Positionen mit `klaerung_erforderlich` steigt von fünf auf sechs.
Die Tabelle in ADR 0015 nennt noch 20/7/4; sie ist unveränderlich und wird
nicht nachgezogen — die Zahlen dort beschreiben den Stand vom 2026-08-07.

`docs/fachwissen/umlage.md` bekommt eine Zeile mit Prüfstatus `ungeprueft`.
Damit steht die Position auf der Arbeitsliste der rechtlichen Prüfung, die
`docs/entscheidungen/KARTE.md` im Abschnitt „Rechtlich ungeprüft" führt.

Die Probe `sammelposition_und_einzelposten` ist die elfte in
`lib/beleg/praxis.ts`. Weil `Texte` in `app/texte/proben.ts` über
`Probe['art']` gebildet ist, erzwingt sie dort einen Satz — der Übersetzer
lässt es nicht anders zu. Diese Einreichung überschreitet damit die
Besitzgrenze aus ADR 0053 und wird freigabepflichtig, obwohl es um eine
einzige Zeile geht. Der Projektinhaber hat am 2026-09-23 entschieden, Katalog
und Probe trotzdem zusammen einzureichen statt in zwei Schritten.

`SAMMELPOSITIONEN` in `lib/katalog.ts` ist die Stelle, an der eine weitere
Sammelposition eingetragen wird. Die Probe gilt dann ohne weiteres Zutun.

**Der Katalog steht an drei Stellen, nicht an zwei.** Neben `lib/katalog.ts`
und den Migrationen führt `app/anbindung/typen.ts` eine eigene Fassung, und die
Oberfläche liest über `app/anbindung/index.ts` genau diese — nicht
`lib/katalog.ts`. Der Feldvergleich in `tests/katalog.test.ts` hält nur die
ersten beiden gegeneinander. Die dritte ist deshalb hier nicht ergänzt: sie
liegt nach `.github/CODEOWNERS` im Bereich der Oberfläche. Solange sie fehlt,
erscheint „Versicherungen gesamt" im Auswahlfeld des Vermieters nicht.

Die deterministische Wortzuordnung in `lib/beleg/zuordnung-worte.json` kennt
den Code nicht. Eine Zeile „Versicherung" bleibt dort unzugeordnet und geht an
das Modell oder an den Vermieter. Das ist hier nicht mitgeändert: die Datei
gehört zum Belegweg und wird an anderer Stelle gepflegt, und der Fall aus
Issue #357 ist die Auswahl von Hand.

2026-11-11: Ersetzt durch ADR 0486. Versicherungen stehen nur noch als zwei
Sammelarten in der Auswahl, „Versicherung umlegbar“ und „Versicherung nicht
umlegbar“; „Gesammelte Versicherungen“ wird nicht mehr angeboten, bleibt aber
im Katalog, damit abgelegte Positionen weiter stimmen. „Versicherung“ allein
auf einer Hausgeldabrechnung ist umlegbar ohne Rückfrage (Lasse,
2026-11-11). Die Probe `sammelposition_und_einzelposten` und die Ausnahme in
der Lückenprüfung wirken nur noch am Bestand.

## Offene Punkte

2026-09-23: Die Rechtsgrundlage ist nicht anwaltlich geprüft. Zu klären ist
insbesondere, ob eine Sammelposition, die nachweislich eine nicht umlagefähige
Police enthält, insgesamt nicht umlagefähig ist oder nur mit ihrem Anteil.

2026-09-23: Ob aus der Probe eines Tages eine **Beanstandung** wird — also
die Rechtsaussage, dass eine unaufgeschlüsselte Sammelposition so nicht
umgelegt werden durfte. Braucht zuerst eine belegte Fachaussage und wäre dann
auch für `sonstige_betriebskosten` und `abrechnungsdienst` zu beantworten.

2026-09-23: Die Probe fragt nur, wenn die Einzelart im Katalog als Teil der
Sammelposition eingetragen ist. Weist eine Verwaltung eine Police aus, die
`SAMMELPOSITIONEN` nicht kennt — eine Elementarschadenversicherung etwa, die
der Katalog gar nicht führt —, bleibt sie stumm.

2026-09-23: Die Wortzuordnung für „Versicherung" in
`lib/beleg/zuordnung-worte.json` fehlt.

2026-09-23: `app/anbindung/typen.ts` führt die dritte, ungeprüfte Fassung des
Katalogs. Sie ist bereits nachweislich veraltet: `gemeinschaftsantenne` steht
dort weiter auf `ja` ohne Klärungshinweis, obwohl ADR 0151 sie am 2026-09-21
auf `klaerung_erforderlich` gesetzt hat. Die Oberfläche fordert damit heute zu
einer Umlage auf, die es seit dem 1. Juli 2024 nicht mehr gibt — genau der
Fehler, den ADR 0151 abgestellt zu haben glaubte. Zu klären ist, ob die
Fassung entfällt und die Oberfläche `lib/katalog.ts` liest, oder ob der
Feldvergleich in `tests/katalog.test.ts` auf drei Orte erweitert wird.
