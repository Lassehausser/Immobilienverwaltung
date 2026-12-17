---
id: 0120
titel: Das Produkt siezt — den Vermieter wie den Mieter
status: entschieden
datum: 2026-09-19
bereich: produkt
betrifft:
  - app/
  - components/
  - lib/katalog.ts
  - lib/abrechnung/umlage.ts
  - lib/abrechnung/zeit.ts
  - lib/beleg/pruefung.ts
  - lib/server/
  - docs/oberflaeche/ARBEITSWEISE.md
  - docs/oberflaeche/designsystem.md
grundlage: []
verwandt: [0049, 0054, 0059, 0111, 0113, 0118]
ersetzt: 0118
geprueft: entfaellt
---

## Kontext

ADR 0118 hat am 2026-09-19 entschieden, dass das Produkt den Vermieter duzt und
den Mieter siezt. Der Projektinhaber hat noch am selben Tag anders entschieden:
es bleibt beim Sie, auf beiden Seiten.

Der Zeitpunkt ist der einzige günstige. **Es ist keine Zeile umgeschrieben
worden.** Nachgesehen am 2026-09-19 über `app/` und `components/`: kein „du",
kein „dein", kein „dir". Die Umsetzung von 0118 lag vollständig vor sich, auf
beiden Seiten der Besitzgrenze — 71 Stellen in 22 Dateien unter `app/` und
`components/`, 20 Meldungen in 12 Dateien unter `lib/`. Eine Woche später wäre
diese Entscheidung eine zweite Umschreibung derselben 91 Stellen gewesen.

Die Sache selbst ist damit unverändert die aus 0118, und deren Kontext gilt
weiter: die Anrede steht auf beiden Seiten der Besitzgrenze aus ADR 0059, sie
ist keine Frage der Gestaltung, und sie zeigt auf die Mieterpost. Neu ist nur
die Antwort.

## Entscheidung

**Das Produkt siezt den Vermieter.** Überall, wo die Software mit ihrem eigenen
Nutzer spricht: Bildschirme, Schaltflächen, Hilfetexte, Befunde, Fehler- und
Hinweismeldungen — gleich, ob der Satz in `app/`, in `components/` oder in
`lib/` steht.

**Text, der in seinem Namen nach außen geht, siezt ebenfalls.**
Betriebskostenabrechnung, Anschreiben, Mahnungen, jedes Schreiben an einen
Mieter.

**Die Grenze aus ADR 0118 bleibt bestehen: der Absender entscheidet die
Anrede, nicht der Ort im Code.** Sie fällt heute auf beiden Seiten gleich aus
und ist trotzdem nicht dieselbe Frage. Wer später über eine andere Anrede
nachdenkt, denkt über die des **Vermieters** nach; die des Mieters ist nicht
die der Software, und sie wird es auch dann nicht, wenn die erste Vorlage
geschrieben wird.

**Wo die dritte Person trägt, ist sie der Anrede vorzuziehen.** Aus 0118
übernommen und dort richtig begründet: „Die Bestätigung muss zurückgenommen
sein, bevor der Beleg entfernt werden kann." Das folgt der Tonregel
„Fehlertexte sagen, was gilt, nicht was der Nutzer falsch gemacht hat" und
umgeht die Anredefrage ganz. Die Regel gilt unabhängig davon, wie die Anrede
ausfällt.

**AGB und Datenschutzerklärung sind nicht mitentschieden.** Wie in 0118: ihre
Form kommt aus der anwaltlichen Prüfung. Beide sind heute Platzhalter und
verwenden gar keine Anrede.

**Die beiden offenen Fundstellen sind damit geschlossen** —
`docs/oberflaeche/ARBEITSWEISE.md` („Ansprache ‚Sie' … final noch offen") und
`docs/oberflaeche/designsystem.md` („Im UI-Kit ‚Sie', final nicht
entschieden"). Sie werden in einer eigenen Einreichung nachgezogen, aus dem
Grund, den 0118 selbst genannt hat.

## Begründung

**Der Gegenstand trägt die Entscheidung, nicht der Ton.** Was das Produkt
herstellt, ist eine Erklärung mit Rechtsfolgen: an der Betriebskostenabrechnung
hängt eine Frist, `lib/umlagepruefung.ts:153` führt sie unter
`frist_abgelaufen` mit der Grundlage „§ 556 Abs. 3 BGB". Das Versprechen des
Produkts ist, dass die Zahl darin hält. Die Software, die diese Zahl herstellt,
steht neben dem Schriftstück und wird mit ihm gelesen. Ein Du auf demselben
Bildschirm rückt sie in die Nähe einer Verbraucheranwendung — und die
Glaubwürdigkeit der Zahl ist das Produkt.

**Die Asymmetrie aus 0118 zeigt in beide Richtungen.** 0118 sagt richtig: ein
zu förmlicher Bildschirm ist beim nächsten Aufruf behoben, ein geduzter Brief
liegt im Kasten. Daraus folgt aber nicht nur die Grenze zum Mieter, sondern
auch die Richtung im Zweifel — **das Sie ist auf beiden Seiten die Form, die
nie danebengreift.** 0118 nennt genau diesen Satz und wendet ihn nur auf den
Mieter an.

**Beide Seiten argumentieren mit einer Annahme über die Zielgruppe, und keine
ist gemessen.** 0118 führt den Küchentisch ins Feld, diese Entscheidung könnte
das Durchschnittsalter selbstverwaltender Kleinvermieter dagegenhalten. Für
keine der beiden Aussagen gibt es hier eine Erhebung, und es wird auch keine
behauptet. Wo nichts gemessen ist, entscheidet die Richtung im Zweifel — siehe
oben.

**Was diese Entscheidung ausdrücklich NICHT trägt, ist der Aufwand.** Dass sie
null Zeilen kostet und 0118 einundneunzig Stellen gekostet hätte, ist eine
Folge des Zeitpunkts und kein Grund. Wäre das Du richtig, wäre es die
einundneunzig Stellen wert; es steht hier, damit niemand später den Aufwand für
das Argument hält.

## Verworfene Alternativen

**Den Vermieter duzen (ADR 0118).** Die Alternative, die hier ersetzt wird. Ihre
Gründe bleiben ernst zu nehmen: das Produkt ist wirklich das Werkzeug einer
einzelnen Person und nicht das einer Verwaltungsfirma, und sein Ton ist
ohnehin unbürokratisch — keine erfundenen Anlässe, Fehlertexte sagen, was
gilt. Ein Sie darüber ist ein kleiner Bruch. Er wiegt weniger als der Bruch
zwischen einem duzenden Bildschirm und dem Schriftstück, das darauf entsteht.

**Den Nutzer wählen lassen.** Aus 0118 übernommen, mit denselben zwei Gründen:
jede der rund 90 bis 270 Stellen bräuchte zwei Fassungen, und die zweite liest
niemand gegen; und es ist die falsche Frage an den Nutzer.

**Nur die Oberfläche siezen, den Kern duzen lassen.** Spiegelbild der von 0118
verworfenen Alternative und aus demselben Grund falsch: ein Bildschirm, der
siezt, und eine Fehlermeldung darauf, die duzt, auf derselben Seite im selben
Moment.

**Die Entscheidung in `60-oberflaeche/` ablegen.** Wie bei 0118: sie bindet 12
Dateien unter `lib/` und die künftigen Vorlagen. Eine Festlegung über den
Rechenteil gehört nicht in einen Ordner, den der Rechenteil nicht besitzt —
auch dann nicht, wenn sie von der Oberfläche ausgeht.

## Folgen

- 2026-09-19: **Am Code ist nichts zu tun.** Nachgesehen über `app/` und
  `components/`: keine Fundstelle für „du", „dein" oder „dir". Die 91 Stellen
  aus den Folgen von 0118 entfallen ersatzlos, auf beiden Seiten der
  Besitzgrenze.
- 2026-09-19: `docs/oberflaeche/ARBEITSWEISE.md` (Zeile 79) und
  `docs/oberflaeche/designsystem.md` (Zeile 813) sagen beide „noch offen" und
  werden nachgezogen — **in einer eigenen Einreichung**, weil sie nach
  `.github/CODEOWNERS` der Oberfläche gehören und diese Entscheidung nicht.
  Derselbe Grund, den 0118 für dieselbe Trennung genannt hat.
- 2026-09-19: **Die Tonregel wiegt nicht weniger als unter 0118.** Sie stand
  dort, weil ein geduzter Imperativ schneller nach Zurechtweisung klingt. Ein
  gesiezter tut es langsamer, nicht nie. „Fehlertexte sagen, was gilt" bleibt
  die Regel, und die dritte Person bleibt der bessere Weg, wo sie trägt.
- 2026-09-19: Für die geplanten Vorlagen (`Anschreiben`, `Mahnungen`) steht die
  Anrede fest, bevor die erste geschrieben wird — wie unter 0118, nur dass
  Schreiben und Bildschirm jetzt dieselbe tragen.

## Offene Punkte

- 2026-09-19: **Die Zielgruppe ist auf keiner Seite gemessen.** Weder das Alter
  selbstverwaltender Kleinvermieter noch ihre Erwartung an die Anrede. Wer das
  erhebt — an echten Nutzern, nicht am Bauchgefühl —, darf die Frage neu
  stellen; dann mit Zahlen statt mit zwei Annahmen. Bis dahin gilt die
  Richtung im Zweifel.
