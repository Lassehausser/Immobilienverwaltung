---
id: 0152
titel: Die Spanne des Verbrauchsanteils trägt keine Beanstandung, sondern höchstens eine Frage
status: entschieden
datum: 2026-09-21
bereich: fachlogik
betrifft:
  - lib/umlagepruefung.ts
  - docs/fachwissen/heizkosten.md
grundlage:
  - "§ 2 HeizkostenV"
  - "§ 7 Abs. 1 HeizkostenV"
  - "§ 9a Abs. 2 HeizkostenV"
  - "§ 10 HeizkostenV"
  - "§ 11 HeizkostenV"
verwandt: [0100, 0105, 0128]
ersetzt:
geprueft: nein
---

## Kontext

ADR 0100 führt fünf Prüfregeln, die schweigen, solange ihre Rechtsgrundlage
nicht `belegt` ist, und nennt als **ersten Kandidaten fürs Scharfschalten** den
Verbrauchsanteil nach § 7 HeizkostenV: dort handelt das Produkt bereits nach
der Vorschrift — als Datenbankbedingung seit Migration 0001 und als Satz im
Servercode —, während der Prüfstatus `ungeprüft` lautet. Issue #87 führt ihn
als Zeile 1.

Am Vormittag des 2026-09-21 ist genau das gebaut worden: §§ 7, 8 und 11 gelesen,
`docs/fachwissen/heizkosten.md` ergänzt, der Schalter auf `belegt`. Eine
Gegenprüfung derselben Paragraphen hat die Arbeit zerlegt, bevor sie geschoben
war. Drei Funde, alle am Verordnungstext:

- **§ 10 („Überschreitung der Höchstsätze")** erklärt rechtsgeschäftliche
  Bestimmungen über 70 Prozent ausdrücklich für unberührt.
- **§ 9a Abs. 2** ordnet für einen Sonderfall an, dass **ausschließlich** nach
  dem Grundmaßstab zu verteilen ist — also null Prozent nach Verbrauch.
- **§ 2** nimmt Gebäude mit höchstens zwei Wohnungen, von denen der Vermieter
  eine selbst bewohnt, vom Vorrang der Verordnung aus.

Dazu fehlte in der Aufzählung des § 11 eine ganze Nummer, und § 7 Abs. 3 nimmt
den Zwang zu 70 Prozent bei gewerblicher Wärmelieferung heraus.

## Entscheidung

**Die Regel `verbrauchsanteil_ausser_spanne` wird nicht scharf geschaltet.**
Ihr Prüfstatus bleibt `ungeprueft`, und zwar nicht mehr, weil die Grundlage
ungelesen wäre, sondern weil der **Tatbestand** in beide Richtungen zu weit
ist.

**Ein Wert außerhalb von 50 bis 70 Prozent ist für sich genommen kein Fehler.**
Er kann vereinbart (§ 10), vorgeschrieben (§ 9a Abs. 2) oder außerhalb des
Anwendungsbereichs der Verordnung entstanden sein (§ 2, § 11).

**Was die Rechtslage trägt, ist eine Frage, keine Beanstandung** — und sie
gehört an die Stelle, an der das Produkt Fragen stellt (`lib/umlagepraxis.ts`),
nicht an die, an der es beanstandet. Gebaut wird sie hier nicht; diese
Entscheidung sagt nur, wohin sie gehört.

## Begründung

**Der Schalter hat funktioniert.** Er hat sichtbar gemacht, dass eine Aussage
nicht trägt, und zwar bevor sie den Vermieter erreicht hat. Ihn stehen zu
lassen wäre die Niederlage; ihn zurückzudrehen ist sein Zweck.

**Die Ausnahmen sind keine Randfälle.** § 2 trifft das Zweifamilienhaus mit dem
Vermieter darin — nach `AGENTS.md` die Zielgruppe dieses Produkts, nicht ihr
Rand. § 10 ist die Norm, auf die sich jeder vereinbarte Schlüssel über
70 Prozent stützt, und 80 zu 20 ist das übliche Beispiel dazu.

**Keine der Ausnahmen steht in den Daten.** Weder die Zahl der Wohnungen im
Verhältnis zum Wohnsitz des Vermieters, noch eine abweichende Vereinbarung im
Mietvertrag, noch der Anteil der ersatzweise ermittelten Fläche. Die Software
kann den rechtmäßigen Fall vom rechtswidrigen nicht unterscheiden.

**Ein Befund ohne Vorwurf hilft hier nicht.** Bei § 11 trug das Argument noch:
der Text nennt den Wert und behauptet kein Versäumnis, und die Ausnahmen sind
selten. Bei § 10 und § 2 ist nicht die Ausnahme selten, sondern die **Prämisse
falsch** — die Grenze, die beanstandet wird, besteht in diesen Fällen gar
nicht.

**Die Skala aus ADR 0105 kann das nicht ausdrücken.** Sie misst, woher eine
Aussage kommt; der Schalter steuert, ob eine Regel spricht. Hier ist die
Grundlage gelesen und die Regel trotzdem zu Recht stumm. `ungeprueft` ist
deshalb an der ersten Zeile von `heizkosten.md` formal richtig und sachlich
irreführend — es steht dort mit einem Verweis auf diese Entscheidung.

## Verworfene Alternativen

**Scharf schalten und den Befundtext entschärfen.** Der Weg, den die erste
Fassung gegangen ist: der Text nennt nur den Wert und behauptet kein
Versäumnis. Verworfen, weil er gegen § 10 und § 2 nicht hilft. Ein Hinweis auf
einen wirksam vereinbarten Schlüssel ist kein zurückhaltender Befund, sondern
ein falscher.

**Nur den unteren Zweig scharf schalten.** Näher an der Sache — nach unten ist
die Spanne dichter als nach oben. Verworfen für jetzt, weil § 9a Abs. 2 auch
dort einen zwingend vorgeschriebenen Wert erzeugt und die Software den Fall
nicht erkennt. Bleibt der aussichtsreichste Kandidat, wenn die Regel einmal
geteilt wird.

**Die fehlenden Angaben erheben** — Zahl der Wohnungen, Selbstnutzung, der
vereinbarte Schlüssel aus dem Mietvertrag. Der gründliche Weg und eine eigene
Entscheidung. Verworfen als Teil dieser: er kostet Stammdatenfelder und eine
Vertragsauswertung und stünde einer Berichtigung im Weg, die heute fällig ist.

**Die Datei stehen lassen und nur den Schalter zurückdrehen.** Verworfen: die
Datei behauptete in ihrem Kopf, die Paragraphen seien nachgesehen, und ließ
dabei eine ganze Nummer des § 11 aus. Ein zurückgedrehter Schalter über einer
falschen Datei ist kein Zustand, in dem man etwas liegen lässt.

## Folgen

- 2026-09-21: `docs/fachwissen/heizkosten.md` ist neu geschrieben: § 2, § 3,
  § 7 Abs. 3, § 9, § 9a, § 10 und § 12 sind dazugekommen, § 11 ist auf fünf
  Nummern berichtigt, und die Datei trägt jetzt das Fassungsdatum der
  Verordnung. Vierzehn Aussagen mit Prüfstatus statt drei.
- 2026-09-21: Die erste Zeile der Tabelle bleibt `ungeprueft`, damit der
  Wächter in `tests/umlagepruefung.test.ts` greift. Der Grund steht daneben.
- 2026-09-21: Von den fünf Regeln aus ADR 0100 ist damit **eine** scharf
  (`nicht_umlagefaehig_verteilt`, Issue #87 Zeile 2) und vier sind stumm — bei
  dreien davon hat die Recherche vom 2026-09-21 ergeben, dass sie in ihrer
  heutigen Form **nicht** scharf werden können, sondern erst zugeschnitten
  werden müssen.
- 2026-09-21: Die Aussage „bei falsch gewähltem Maßstab hat der Mieter einen
  Anspruch auf Änderung des Verteilungsschlüssels" steht auf `sekundaer`. Der
  Volltext von BGH VIII ZR 113/17 liegt nicht in der amtlichen Datenbank des
  Bundesamts für Justiz; sie reicht für den VIII. Zivilsenat erst um 2010
  zurück.

## Offene Punkte

- 2026-09-21: **Die Frage an den Vermieter ist nicht gebaut.** „Ihre Abrechnung
  verteilt mehr als 70 Prozent nach Verbrauch. Steht das so im Mietvertrag?"
  gehört nach `lib/umlagepraxis.ts` und braucht einen eigenen Wunsch.
- 2026-09-21: **Die verbundene Anlage trägt zwei Prozentsätze, die Regel prüft
  einen.** `KOSTENARTEN_MIT_SPANNE` führt `heizung_warmwasser_verbunden` als
  eine Position mit einem Grundanteil; § 9 kennt dort zwei. Ungeklärt, ob das
  nur die Prüfregel betrifft oder auch die Erfassung.
- 2026-09-21: **Der Test prüft die Statusspalte, nicht die Aussage.**
  `tests/umlagepruefung.test.ts` hält den Schalter gegen die Zeichenkette
  `ungeprueft` in der genannten Zeile. Gegen den Fall vom Vormittag — Status
  auf `belegt` gesetzt, Aussage unvollständig — hat er keine Zähne, und der
  Kopfkommentar von `lib/umlagepruefung.ts` liest sich, als hätte er welche.
- 2026-09-21: Ob die **Datenbankbedingung** aus Migration 0001
  (`check (verbrauchsanteil_heizung between 0.50 and 0.70)`) angesichts des
  § 10 zu eng ist, ist hier nicht entschieden. Sie hindert den Vermieter daran,
  einen wirksam vereinbarten Anteil von 80 Prozent überhaupt einzutragen.
