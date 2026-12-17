---
id: 0172
titel: Zahlen ist Zustimmung, Nichtzahlen ist keine Ablehnung — die Achse ist unsymmetrisch
status: entschieden
datum: 2026-09-22
bereich: fachlogik
betrifft:
  - lib/mietanpassung.ts
  - lib/server/mietanpassung.ts
grundlage:
  - "§ 558 BGB, § 558b BGB"
verwandt: [0119, 0156, 0158]
ersetzt:
geprueft: nein
---

## Kontext

ADR 0156 sagt in Punkt 2: „Das System schreibt aus eigenem Antrieb **weder**
`erteilt` **noch** `verweigert`."

**Das ist mehr, als entschieden worden war.** Der Projektinhaber hatte am
2026-09-22 gesagt, das Ausbleiben der Zahlung dürfe nicht als Ablehnung gelten
— es solle ihm gemeldet werden. Daraus wurde beim Aufschreiben die
symmetrische Fassung. Auf Nachfrage am selben Tag, im Wortlaut: **„wenn der
mieter mehr zahlt hat er zugestimmt."**

Die Verallgemeinerung stammt vom Verfasser der ADR und nicht vom
Entscheidenden. Sie wird hier berichtigt.

## Was dabei gefunden wurde

`zahlungBestaetigt()` in `lib/mietanpassung.ts` gibt es seit ADR 0119, und sie
ist **genauer als der Satz „wenn er mehr zahlt"**:

| Fall | Ergebnis |
|---|---|
| genau der neue Gesamtbetrag kommt an | bestätigt |
| der alte Betrag kommt an | nicht bestätigt |
| irgendein anderer Betrag | nicht bestätigt |
| alt und neu ergeben dieselbe Summe | nicht bestätigt |

Die letzte Zeile ist die interessante: schichtet eine Anpassung nur zwischen
Kaltmiete und Vorauszahlung um, bleibt die Gesamtmiete gleich — dann beweist
die Zahlung nichts, und eine Zustimmung daraus abzuleiten wäre geraten.

`pruefeZahlungAufZustimmung()` in `lib/server/mietanpassung.ts` setzt darauf
auf und schreibt `erteilt`. **Sie wird von keiner Stelle aufgerufen.** Am
2026-09-22 nachgemessen: die einzige Erwähnung im ganzen Baum ist ihre eigene
Zeile. Sie hat also nie eine Zustimmung geschrieben — weder eine richtige noch
eine falsche.

## Entscheidung

**Die Achse ist unsymmetrisch, und das ist der ganze Punkt.**

| Was geschieht | Was das System tut |
|---|---|
| Genau der neue Gesamtbetrag kommt an | trägt `erteilt` ein, mit dem Tag der Zahlung |
| Der neue Betrag bleibt aus | **meldet es dem Vermieter** — nie `verweigert` |

**Gemeldet wird ab dem ersten Monat**, in dem der neue Betrag fällig war und
nicht ankam. Entscheidung des Projektinhabers vom 2026-09-22, gegen den
ausdrücklichen Rat des Verfassers; die Begründung dagegen steht unten unter
den verworfenen Alternativen.

**ADR 0156 Punkt 2 bleibt für die zweite Zeile gültig** — für die erste nicht
mehr. 0156 wird deshalb nicht ersetzt; dasselbe Verhältnis wie bei ADR 0158
zu Punkt 5.

## Begründung

**Das Risiko ist unsymmetrisch, also darf die Regel es auch sein.**

Ein falsch gesetztes `erteilt` behauptet, der Mieter sei einverstanden. Es ist
korrigierbar, es fällt dem Vermieter beim Durchsehen auf, und es ändert nichts
an der Miete: die gilt nach der Festlegung vom 2026-09-19 ohnehin, bis der
Mieter widerspricht.

Ein falsch gesetztes `verweigert` behauptet das Gegenteil — dass der Mieter
widersprochen habe. Das ist eine Aussage über eine Handlung, die nie
stattgefunden hat, und sie stünde im System, wenn es später darauf ankommt.

**Das Ausbleiben einer Zahlung hat viele Gründe, das Eintreffen des genauen
Betrags hat wenige.** Wer auf den Cent genau die neue Miete überweist, tut das
nicht versehentlich. Wer sie nicht überweist, hat den Dauerauftrag vergessen,
war im Urlaub, hat einen Fehler der Bank, oder widerspricht tatsächlich — vier
Möglichkeiten, von denen die Software keine unterscheiden kann.

**Die Regel dafür ist bereits gebaut und genauer als ihre Beschreibung.** Sie
verlangt den genauen Betrag und schweigt bei einer bloßen Umschichtung. Was
fehlt, ist allein der Anschluss.

## Verworfene Alternativen

**Die symmetrische Fassung aus ADR 0156 Punkt 2.** Verworfen, siehe Kontext:
sie war nie entschieden, sondern beim Aufschreiben entstanden.

**`verweigert` setzen, wenn die Zahlung ausbleibt.** Verworfen, und zwar in
beiden Fassungen — auch nach Ablauf einer Frist. Die Software kann die vier
Gründe oben nicht unterscheiden.

**Erst nach zwei Monaten melden.** Vom Verfasser vorgeschlagen und vom
Projektinhaber verworfen. Das Argument dafür bleibt gültig und steht hier,
damit es nachlesbar ist: ein Mieter, der zustimmt, stellt den Dauerauftrag oft
erst nach ein, zwei Monaten um; eine Meldung im ersten Monat wird deshalb
häufig ein Fehlalarm sein, und ein Wächter, der oft falsch anschlägt, wird
weggeklickt. Dagegen steht, dass ein echter Rückstand sonst unbemerkt
anwächst. Die Wartezeit ist eine Zahl an einer Stelle und lässt sich ändern,
wenn der Betrieb es zeigt.

**Die vorhandene Funktion entfernen.** Kurz erwogen, weil sie ohne Aufrufer
dasteht — und verworfen: sie ist richtig, sie war nur nie angeschlossen.

## Folgen

- 2026-09-22: `pruefeZahlungAufZustimmung()` bekommt ihren Aufrufer. Bis heute
  stand sie bereit und lief nie.
- 2026-09-22: Der offene Punkt aus ADR 0156 zur Wartezeit ist damit
  beantwortet und dort abgehakt.
- 2026-09-22: Die Meldung bei ausbleibender Zahlung ist noch nicht gebaut.

## Offene Punkte

- 2026-09-22: **Ob die Zahlung des erhöhten Betrags rechtlich als Zustimmung
  gilt, bleibt ungeprüft.** Die Frage stand schon in ADR 0156 und wird durch
  diese Entscheidung **dringender**, nicht kleiner: hier wird `erteilt`
  geschrieben, und das ist eine Aussage. Gehört nach
  `docs/fachwissen/mietanpassung.md`, sobald es jemand belegt. Bis dahin ist
  der Eintrag das, was der Vermieter selbst auch eintragen würde — und er kann
  ihn ändern.
- 2026-09-22: **Was gilt, wenn der Mieter den neuen Betrag zahlt und später
  widerspricht.** Der Eintrag stünde dann auf `erteilt`. Ob der Vermieter ihn
  einfach zurücksetzt oder ob das ein eigener Weg ist, ist nicht entschieden.
