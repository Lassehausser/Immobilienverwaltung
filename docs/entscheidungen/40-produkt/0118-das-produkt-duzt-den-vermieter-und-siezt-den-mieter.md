---
id: 0118
titel: Das Produkt duzt den Vermieter und siezt den Mieter
status: ersetzt
datum: 2026-09-19
bereich: produkt
betrifft:
  - app/texte/
  - components/
  - lib/katalog.ts
  - lib/abrechnung/umlage.ts
  - lib/abrechnung/zeit.ts
  - lib/server/
  - docs/oberflaeche/ARBEITSWEISE.md
  - docs/oberflaeche/designsystem.md
grundlage: []
verwandt: [0049, 0054, 0059, 0113]
ersetzt:
geprueft: entfaellt
---

## Kontext

Das UI-Kit siezt seit dem ersten Entwurf, und niemand hat es je entschieden.
An zwei Stellen steht die Frage ausdrücklich als offen: in
`docs/oberflaeche/ARBEITSWEISE.md` unter „Sprache im Produkt" („Deutsch,
Ansprache ‚Sie' — final noch offen") und in `docs/oberflaeche/designsystem.md`
unter „Offene Punkte" („Im UI-Kit ‚Sie', final nicht entschieden"). Beide
Stellen liegen in den Unterlagen der Oberfläche. Der Zustand hielt sich, weil
die Anrede dort wie eine Gestaltungsfrage aussieht, die man am Ende festlegt.

Sie ist keine. Beim Testdurchlauf am 2026-09-18 fiel auf, dass die Anrede
längst über die Oberfläche hinausgewachsen ist. Der Rechenteil spricht den
Vermieter selbst an, und zwar nicht in Ausnahmen: der Klärungshinweis zur
Heizungswartung in `lib/katalog.ts:94` sagt „fordern Sie eine Aufschlüsselung
an", `lib/abrechnung/zeit.ts:167` sagt „Sie haben zwei Möglichkeiten",
`lib/server/belege.ts:1195` sagt „Nehmen Sie die Bestätigung zurück". Gezählt
mit demselben, bewusst engen Muster sind es **mindestens 20 Meldungen in 12
Dateien** unter `lib/` — und **mindestens 71 Stellen in 22 Dateien** unter
`app/` und `components/`. Weit gezählt, also über jedes „Sie" und „Ihr" ohne
Rücksicht darauf, ob es anredet oder sich auf eine Sache bezieht, sind es 26
und 247; die beiden Zahlenpaare sind Unter- und Obergrenze derselben Menge,
weil sich Anrede und Bezugspronomen maschinell nicht sauber trennen lassen.

Die Anrede steht damit auf beiden Seiten der Besitzgrenze aus ADR 0059. Sie
als Frage der Oberfläche zu führen, hieße: der Rechenteil folgt einer
Festlegung, die er nicht besitzt.

Dazu kommt eine zweite Richtung, in die die Frage zeigt und die in keiner der
beiden Fundstellen vorkommt. Die Betriebskostenabrechnung geht an den
**Mieter**. Wenn das Produkt duzt, dann duzt es heute seinen Kunden — und
morgen, sobald es Vorlagen für Anschreiben und Mahnungen gibt, in dessen Namen
auch dessen Mieter. Ein Vermieter, der seinen Mieter siezt, bekäme eine
Software, die ihn duzt und in seinem Namen den Mieter duzt.

Der Zeitpunkt ist der günstigste, den es dafür gibt: **heute verlässt kein
einziger Text das System.** Es gibt keinen Brief, kein erzeugtes PDF, keinen
Download, keine Druckansicht und keinen Mieterzugang. Der Zustand `versendet`
in `lib/server/schnappschuss.ts` ist eine Markierung, die der Vermieter setzt,
nachdem er selbst verschickt hat (ADR 0054). Die Vorlagen sind geplant und
nicht gebaut (`docs/schema-README.md`, Zeile „Anschreiben, Mahnungen —
Vorlagen mit Platzhaltern"). Eine Grenze, die vor der ersten Vorlage gezogen
wird, kostet nichts; nach dem ersten verschickten Brief lässt sie sich nicht
mehr ziehen.

## Entscheidung

**Das Produkt duzt den Vermieter.** Überall, wo die Software mit ihrem eigenen
Nutzer spricht: Bildschirme, Schaltflächen, Hilfetexte, Befunde, Fehler- und
Hinweismeldungen — gleich, ob der Satz in `app/`, in `components/` oder in
`lib/` steht.

**Text, der in seinem Namen nach außen geht, siezt.** Betriebskostenabrechnung,
Anschreiben, Mahnungen, jedes Schreiben an einen Mieter.

**Die Grenze ist der Absender, nicht der Ort im Code.** Wer spricht, entscheidet
die Anrede. Spricht die Software, heißt es du. Spricht der Vermieter durch sie
hindurch, heißt es Sie. Ein Satz, der auf einem Bildschirm steht, aber später
im Brief landet, folgt dem Brief.

**Kleingeschrieben: „du", „dein", „dir".** Nicht „Du".

**AGB und Datenschutzerklärung sind nicht mitentschieden.** Ihre Form kommt aus
der anwaltlichen Prüfung, nicht aus dieser Entscheidung. Heute sind beide
Platzhalter (`app/agb/page.tsx`, `app/datenschutz/page.tsx`, je 24 Zeilen mit
dem Vermerk, dass sie vor dem ersten echten Nutzer geprüft sein müssen) und
verwenden gar keine Anrede.

## Begründung

**Die Zielgruppe ist der Grund, und deshalb ist es eine Produktentscheidung.**
Das Produkt ist die Arbeitsumgebung für den selbstverwaltenden Kleinvermieter,
nicht das Werkzeug einer Verwaltungsfirma. Das Sie richtet sich an eine
Institution; wer seine drei Wohnungen abends am Küchentisch abrechnet, ist
keine. Die Anrede ist die kürzeste Aussage darüber, für wen die Software
gebaut ist, und sie steht auf jedem Bildschirm.

**Beim Mieter spricht nicht mehr die Software.** Sie ist dort das Schreibwerkzeug
und nicht der Absender. Ein Werkzeug, das die Anrede des Absenders wählt,
überschreitet seine Rolle — genauso wenig, wie es entscheiden dürfte, ob der
Vermieter mit Vor- oder Nachnamen unterschreibt.

**Es ist nicht zurückzuholen.** Ein zu förmlicher Bildschirm ist eine
Unbequemlichkeit und beim nächsten Aufruf behoben. Ein geduzter Brief liegt im
Kasten. Die Asymmetrie zwischen den beiden Fehlern ist groß genug, um die
Richtung der Entscheidung allein zu tragen.

**Die Abrechnung ist eine Erklärung mit Wirkung, keine Nachricht.** An ihr
hängt eine Frist; `lib/umlagepruefung.ts:153` führt sie unter
`frist_abgelaufen` mit der Grundlage „§ 556 Abs. 3 BGB" und dem Status
`ungeprueft`. Dieser Verweis wird hier zitiert und nicht neu behauptet — ob
die Anrede eine Rolle für die Wirksamkeit spielt, ist **nicht geprüft** und
wird von dieser Entscheidung auch nicht behauptet. Sie stützt sich nicht
darauf, sondern darauf, dass ein Schriftstück mit Rechtsfolgen nach der
üblichen Form verlangt und der Vermieter diese Form erwartet.

**Die Software weiß es nicht besser.** Es gibt kein Anredefeld am Mieter; keine
Migration führt eines. Sie kann also nicht wissen, ob dieser Vermieter mit
diesem Mieter per du ist. Wo sie es nicht weiß, nimmt sie die Form, die nie
danebengreift.

**Der Rechenteil ist mitbetroffen, und darum steht die Entscheidung in
`40-produkt/`.** Sie trifft 12 Dateien unter `lib/` und die künftigen Vorlagen,
und beides gehört nicht dem, der die Bildschirme baut. `60-oberflaeche/` liegt
nach dem Wortlaut nahe („Texte der Oberfläche"), führt aber dazu, dass eine
Festlegung über den Rechenteil in einem Ordner steht, den der Rechenteil nicht
besitzt. `docs/entscheidungen/README.md` sagt: die Zuständigkeit folgt dem
Thema, nicht dem Verfasser — hier folgt sie ihm über die Oberfläche hinaus.
Dass die Einreichung dadurch keine fremde Freigabe braucht, ist eine Folge der
Ordnerwahl und war nicht ihr Grund.

**Klein, weil es sonst siezt.** „Du" mit großem D ist die Briefform und trägt
dieselbe Förmlichkeit, die hier abgelegt wird; sie ist außerdem in einer
Software, die auf Bildschirmen und nicht auf Papier steht, ein Fremdkörper.
Die Festlegung steht hier, weil sie sonst über 90 Stellen hinweg uneinheitlich
wird — und weil kein Prüfskript sie fängt.

## Verworfene Alternativen

**Beim Sie bleiben.** Der billigste Weg: keine Zeile zu ändern, keine Meldung
neu zu formulieren. Verworfen, weil er die Frage nicht beantwortet, sondern
den Zustand fortschreibt, aus dem heraus sie gestellt wurde. Das Sie im UI-Kit
ist nie entschieden worden; es war die Vorgabe eines Entwurfs. Eine Vorgabe
bestätigt man nicht dadurch, dass man sie stehen lässt.

**Durchgehend duzen, auch die Mieterpost.** Eine Tonlage überall, nichts zu
merken, keine Grenze zu erklären. Verworfen, weil die Software dann eine
Entscheidung im Namen des Vermieters trifft, für die sie keine Grundlage hat.
Sinnvoll wäre sie erst mit einem Schalter je Mietverhältnis — und der ist ein
Feld, eine Migration und eine Frage, die noch niemand gestellt hat.

**Den Nutzer wählen lassen.** Naheliegend und in vielen Produkten so gebaut.
Verworfen aus zwei Gründen. Erstens verdoppelt jeder Satz sich: jede der rund
90 bis 270 Stellen bräuchte zwei Fassungen, und die zweite ist die, die
niemand gegenliest. Zweitens ist es die falsche Frage an den Nutzer — er soll
seine Betriebskosten abrechnen und nicht die Anrede seiner Software
einstellen.

**Nur die Oberfläche entscheiden, den Kern auslassen.** Die kleinste
Entscheidung, die die beiden Fundstellen geschlossen hätte. Verworfen, weil
das Ergebnis ein Bildschirm wäre, der duzt, und eine Fehlermeldung darauf, die
siezt — auf derselben Seite, im selben Moment. Die 20 Kernmeldungen erscheinen
nicht in einem Protokoll, sondern im Text, den der Vermieter liest.

**Die Entscheidung in `60-oberflaeche/` ablegen.** Siehe Begründung. Zusätzlich
verworfen, weil die Mieterpost dort endgültig falsch stünde: ob ein Brief an
den Mieter duzt, ist keine Frage der Bedienung.

## Folgen

- 2026-09-19: Die Umsetzung liegt auf **beiden** Seiten der Besitzgrenze. Unter
  `app/` und `components/` mindestens 71 Stellen in 22 Dateien — das ist Nicos
  Arbeit. Unter `lib/` 20 Meldungen in 12 Dateien: `lib/katalog.ts`,
  `lib/abrechnung/umlage.ts`, `lib/abrechnung/zeit.ts`, `lib/beleg/pruefung.ts`
  und acht Dateien unter `lib/server/` — das ist Lasses. Keine der beiden
  Hälften ist mit dieser Entscheidung erledigt.
- 2026-09-19: **Es ist kein Suchen-und-Ersetzen.** Die Anrede steckt meist im
  Imperativ, und der ändert seine Form: „Nehmen Sie die Bestätigung zurück"
  wird nicht zu „Nehmen du", sondern muss neu geschrieben werden. Ein Skript,
  das „Sie" durch „du" tauscht, erzeugt Unsinn und wird nicht gebaut.
- 2026-09-19: **Die dritte Person ist oft die bessere Antwort.** Viele
  Kernmeldungen kommen ohne jede Anrede aus: „Die Bestätigung muss
  zurückgenommen sein, bevor der Beleg entfernt werden kann." Wo das geht, ist
  es vorzuziehen — es folgt der Tonregel „Fehlertexte sagen, was gilt, nicht
  was der Nutzer falsch gemacht hat" und umgeht die Anredefrage ganz.
- 2026-09-19: **Die Tonregel wiegt schwerer als vorher.** Ein geduzter
  Imperativ klingt schneller nach Zurechtweisung als ein gesiezter. Was bisher
  eine Stilempfehlung war, wird damit zur Bedingung dafür, dass das Du nicht
  ruppig wirkt.
- 2026-09-19: Die beiden Fundstellen in `docs/oberflaeche/ARBEITSWEISE.md` und
  `docs/oberflaeche/designsystem.md` werden nachgezogen, aber **in einer
  eigenen Einreichung**: sie gehören nach `.github/CODEOWNERS` der Oberfläche
  und brauchen deren Freigabe, diese Entscheidung nicht. Aus demselben Grund,
  aus dem `ABLAUF.md` verlangt, dass eine Einreichung mit einer Entscheidung
  keinen Code enthält — eine wartende Freigabe soll nicht das sperren, was
  ohne sie fertig ist. Bis die zweite Einreichung durch ist, sagen beide
  Dateien weiter „nicht entschieden"; das ist bekannt und befristet.
- 2026-09-19: Für die geplanten Vorlagen (`Anschreiben, Mahnungen`) steht die
  Anrede fest, bevor die erste geschrieben wird. Wer sie baut, muss sie nicht
  mehr wählen.

## Offene Punkte

- 2026-09-19: **Der Zeitpunkt der Umstellung ist nicht festgelegt.** Beide
  Hälften sind Änderungen an Text ohne Verhaltensänderung und lassen sich
  jederzeit einzeln fahren. Solange sie läuft, stehen du und Sie
  nebeneinander — eine Uneinheitlichkeit und keine Regel.
- 2026-09-19: **Gemischte Bildschirme sind nicht gelöst.** Sobald der Vermieter
  eine Vorlage für den Mieterbrief vor sich hat, stehen du (die Bedienung
  ringsum) und Sie (der Brieftext) auf derselben Seite. Dass das erklärt
  werden muss, ist absehbar; wie, ist offen und gehört zu dem Bildschirm, der
  es zeigt.
- 2026-09-19: **Ob ein Vermieter seinen Mieter doch duzen können soll**, bleibt
  offen. Es braucht ein Feld am Mietverhältnis und eine Migration. Kein
  Anlass, bevor es überhaupt eine Vorlage gibt.
- 2026-09-19: **AGB und Datenschutzerklärung** sind Platzhalter. Wenn sie
  geschrieben werden, entscheidet die anwaltliche Prüfung ihre Form. Ob sie
  dann duzen, ist hier ausdrücklich nicht mitentschieden.
- 2026-09-19: **Maschinell geprüft wird nichts davon.** Weder das du noch die
  Kleinschreibung noch das Sie im Brief. Ein Skript, das „Sie" im Produkttext
  meldet, wäre denkbar, müsste aber Anrede von Bezugspronomen unterscheiden —
  genau das, woran die Zählung oben scheitert. Bis dahin ist diese Entscheidung
  ein Versprechen und sonst nichts.
- 2026-09-19, später: **Ersetzt durch ADR 0120, bevor eine Zeile umgeschrieben
  war.** Der Projektinhaber hat noch am selben Tag anders entschieden: es bleibt
  beim Sie, auf beiden Seiten. Die 91 Stellen aus den Folgen oben entfallen
  ersatzlos. Was aus dieser Entscheidung bestehen bleibt, nennt 0120
  ausdrücklich: die Grenze am Absender und der Vorrang der dritten Person.
