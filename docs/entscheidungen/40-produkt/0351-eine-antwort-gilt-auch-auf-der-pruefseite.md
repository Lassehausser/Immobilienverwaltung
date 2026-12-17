---
id: 0351
titel: Eine Antwort aus der Kurzabfrage gilt auch auf der Prüfseite, als Vorbelegung; trifft die Lage auf eine Wohnung mit einem anderen Vertrag, fragt die Kurzabfrage, ob es dieselbe Wohnung ist
status: entschieden
datum: 2026-10-13
bereich: produkt
betrifft:
  - lib/rueckfragen.ts
  - lib/server/vertragsvorschlag.ts
  - lib/server/uebernahme.ts
  - lib/server/rueckfragen.ts
  - lib/beleg/wiedererkennung.ts
grundlage:
verwandt: [0206, 0294, 0297, 0336, 0345]
ersetzt:
geprueft: entfaellt
---

## Kontext

Seit ADR 0297 fragt die Software zu einem Mietvertrag, was sie nicht sicher
gelesen hat, in einer Kurzabfrage, statt die ganze Prüfseite zu öffnen. Dort
steht unter „Entscheidung“ auch: „Braucht es die Prüfseite, gilt keine
Antwort, und es bleibt bei den bisherigen Prüfungen.“

Im Lauf vom 2026-10-08 (Issue #912, Notiz 25) war die Lage einer Wohnung als
„21. Geschoss“ gelesen. Lasse antwortete in der Kurzabfrage „1 Geschoss“.
Genau diese Antwort machte die Wohnung unsicher: „1. Geschoss“ kann nach der
Wiedererkennung auch das Erdgeschoss meinen, und dort wohnt eine andere
Mietpartei. Also öffnete die Prüfseite, und sie zeigte wieder „21. Geschoss“.
Die Antwort war am Server gespeichert, die Prüfseite füllt ihre Felder aber
nur aus der Lesung. Lasse musste die Lage ein zweites Mal eintippen. Testfall
Ablauf 20 (Lasse, 2026-10-09: „ok“) verlangt, dass die Übernahme die Antwort
zeigt und nicht den gelesenen Wert, und dass die Antwort die Wohnung nicht zum
Erdgeschoss macht.

Nico hat am 2026-10-13 gefragt, wie die Antworten zur Prüfseite kommen: als
schon belegte Felder oder als eigene Liste neben den Feldern. Lasse hat am
2026-10-13 entschieden: belegte Felder (Frage 1 der Wunschrunde, „a“), und
dazu eine Kurzabfrage zur Wohnung, wenn die Lage auf eine Wohnung mit einem
anderen Vertrag trifft (Fragen 2, 26 und 26b).

## Entscheidung

**1. Eine gegebene Antwort gilt auch dann, wenn danach die Prüfseite kommt.**
Das ändert den Satz in ADR 0297 („Braucht es die Prüfseite, gilt keine
Antwort“). Die Antwort ist auf der Prüfseite eine Vorbelegung: der Vermieter
sieht sie im Feld und kann sie dort noch ändern.

**2. Der Server belegt die Felder, nicht die Oberfläche.** Auf dem Weg zur
Prüfseite kommen die Felder des Vorschlags schon nach den Antworten belegt,
nach derselben Regel wie auf dem Weg ohne Prüfseite (`felderNachAntworten`).
Neben dem Wert steht, was gelesen war, damit die Prüfseite die Antwort nicht
wie einen Lesefehler zeigt. Eine zweite Fassung dieser Regel in der
Oberfläche gibt es nicht.

**3. Trifft die Lage auf eine Wohnung, in der schon ein anderer Vertrag
steht, fragt die Kurzabfrage, ob es dieselbe Wohnung ist**, statt dafür die
Prüfseite zu öffnen. Das gilt für die gelesene Lage und für die Lage aus einer
Antwort. Die Frage nennt die Wohnung mit Lage und dem Mieter des anderen
Vertrags samt dessen Beginn. Antworten: **Ja** und **Andere Wohnung**.

**4. Bei „Ja“ folgt die Reihenfolge aus den Beginndaten.** Gefragt wird nicht,
welcher Vertrag der ältere ist; das sagen die Daten. Der frühere wird zum
Vormieter. Sein Ende steht vorläufig am Tag vor dem Beginn des späteren, wie
bei ADR 0336.

**5. „Andere Wohnung“ legt nicht sofort an, sondern bietet eine Auswahl**:
alle Wohnungen des Hauses mit Lage und jetzigem Mieter, ohne die eben
verneinte, und „Neue Wohnung“. Steht in der gewählten Wohnung schon ein
Vertrag, gilt dasselbe wie bei „Ja“ (Punkt 4). „Neue Wohnung“ legt eine neue
an.

**6. Die Etage einer neuen Wohnung kommt aus der Antwort**, nie aus einem
gelesenen Wert, dem die Antwort widerspricht.

Der Wortlaut der Frage ist ein Platzhalter des Servers; er geht durch die
Meldungsdurchsicht (ADR 0334). Vorschlag: „Ist das dieselbe Wohnung wie die
von ‹Mieter› (Vertrag ab ‹Beginn›)?“

## Begründung

Eine Antwort, die danach nicht gilt, ist schlimmer als keine Frage: sie kostet
Zeit, und die Seite darunter widerspricht ihr. Wer das einmal erlebt, beantwortet
die Kurzabfrage nicht mehr ernsthaft.

Die Felder belegt der Server, weil die Regel, wie eine Antwort ein Feld
ändert, dort schon steht. Zwei Fassungen derselben Regel laufen auseinander,
und dann zeigt die Prüfseite etwas anderes, als ohne sie übernommen würde.

Die Frage nach derselben Wohnung (Lasse, 2026-10-13): Trägt ein Vertrag die
Lage einer Wohnung, in der schon ein anderer Vertrag steht, sind es meist zwei
Verträge derselben Wohnung, und einer kam vor dem anderen. Ein Mietende steht
im Vertrag in der Regel nicht, also kann der Vergleich der Mietdaten das
nicht entscheiden; der Vermieter weiß es mit einem Blick. Die Beginndaten
stehen dagegen in beiden Verträgen, deshalb fragt die Software nicht nach der
Reihenfolge.

## Verworfene Alternativen

**Die Antworten als eigene Liste neben den Feldern schicken** (Nicos Weg b).
Dann setzt die Oberfläche sie ein, mit einer eigenen Fassung der Regel.

**Bei unsicherer Wohnung weiter die Prüfseite öffnen, nur mit den Antworten
darin.** Das löst Ablauf 20 zur Hälfte: die Antwort steht da, aber die
Prüfseite bietet die Wohnung der anderen Mietpartei zum Zusammenlegen an, und
der Vermieter muss die ganze Seite durchgehen, um eine Frage zu beantworten.

**Fragen, ob der vorliegende Vertrag der alte oder der aktuelle ist** (Lasses
erste Fassung, 2026-10-13). Die Reihenfolge steht in den Beginndaten; die
Frage wäre länger und fragte etwas, das die Software weiß.

**„Andere Wohnung“ legt sofort eine neue an.** Dann entsteht eine Wohnung
doppelt, wenn die Lage nur anders gelesen war und der Vertrag zu einer
dritten, schon angelegten Wohnung gehört (Lasse, 2026-10-13).

## Folgen

- Der Vorschlag eines Vertrags trägt auf dem Weg `pruefseite` die
  angewendeten Antworten in den Feldern und den gelesenen Wert daneben. Die
  Prüfseite belegt daraus vor (Nico).
- Eine neue Art Rückfrage zur Wohnung mit den Antworten `ja`, `andere` samt
  gewählter Wohnung und `neu`. Die Übernahme setzt beim Vormieter das
  vorläufige Ende wie ADR 0336.
- ADR 0297 bekommt unter „Folgen“ einen datierten Verweis hierher.
- 2026-10-14: **Ein Ja traegt die Zusammenlegung ohne Pruefseite, in genau
  zwei Faellen** (Lasse, Frage 29 der Wunschrunde): der Vertrag ist der
  neuere, und der bisherige bekommt nur ein vorlaeufiges Ende am Tag vor dem
  Einzug; oder der Vertrag ist der aeltere und wird vor der Grenze als
  frueherer abgelegt. Jede andere Aenderung (ein gekuerztes Ende, ein Ende,
  das schon stand, eine Ueberschneidung) fuehrt weiter auf die Pruefseite,
  dort mit den Antworten vorbelegt. Gebaut als `wohnungsantwortDeckt`.
- 2026-10-14: Gebaut. Die Frage heisst `rueckfrage_wohnung` mit `wohnung` und
  `wohnungen` (je `einheit_id`, `name`, `mieter`, `beginn`); die Felder des
  Vorschlags tragen bei einer Antwort `aus_antwort.gelesen`. Im Satz steht
  „Einheit“ statt „Wohnung“ (ADR 0145): „Ist das dieselbe Einheit wie die von
  ‹Mieter› (Vertrag ab ‹Beginn›)?“, weiter ein Platzhalter.
- 2026-10-16: Punkt 3 geändert durch ADR 0390: widerspricht die Lage der
  getroffenen Wohnung eindeutig, etwa „links“ gegen „Mitte links“ oder eine
  andere Wohnungsnummer, fragt die Kurzabfrage nicht, und eine neue Einheit
  entsteht ohne Frage. Punkt 6 geändert durch dieselbe Entscheidung: die Etage
  einer neuen Wohnung wird nicht mehr gesetzt, auch nicht aus der Antwort.
  Nennt die Lage kein Geschoss, geht das der gelesenen Etage in die Lage
  („2. OG links“).

## Offene Punkte

- 2026-10-13: Ob die Frage auch kommen soll, wenn die getroffene Wohnung leer
  ist (kein anderer Vertrag). Heute gibt es dafür keinen Fall; dann bleibt es
  bei den bisherigen Prüfungen.
