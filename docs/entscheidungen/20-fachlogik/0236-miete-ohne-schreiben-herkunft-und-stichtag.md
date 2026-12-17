---
id: 0236
titel: Miete und Vorauszahlung ohne Schreiben — wer den gelesenen Betrag überschreibt, sagt, ob er berichtigt oder ob seitdem erhöht wurde, jeder Betrag zeigt seine Herkunft, und der heutige gilt nicht still seit Einzug
status: ersetzt
datum: 2026-09-30
bereich: fachlogik
betrifft:
  - components/pruefbildschirm.tsx
  - components/mietverhaeltnisse-erfassung.tsx
  - components/miete-anpassen.tsx
  - components/leseguete.ts
  - lib/server/uebernahme.ts
  - lib/server/feldabgleich.ts
  - lib/server/vertragsanpassungen.ts
  - lib/server/mietanpassung.ts
  - lib/mietanpassung.ts
  - lib/server/stammdaten.ts
  - lib/server/abrechnung.ts
  - lib/server/pruefung.ts
  - lib/vertrag.ts
  - supabase/migrations/0028_kaltmiete_als_zeitreihe_und_iban.sql
  - supabase/migrations/0042_mietanpassung.sql
  - supabase/migrations/0068_herkunft_und_offener_stichtag.sql
  - lib/betragsherkunft.ts
  - lib/server/betragsherkunft.ts
  - lib/server/reihe.ts
  - app/api/objekte/[id]/abrechnung/[jahr]/vorauszahlung/route.ts
grundlage:
  - "§ 556 Abs. 3 BGB"
  - "§ 560 Abs. 4 BGB"
verwandt: [0077, 0093, 0119, 0156, 0157, 0173, 0200, 0202, 0206, 0209, 0223, 0226]
ersetzt:
geprueft: nein
---

## Kontext

Lasse hat am 2026-09-30 gefragt: „Was passiert, wenn jemand kein
Mieterhöhungsschreiben hochlädt?“ (Issue #523). Nachgelesen am Code am selben
Tag: eine Miete oder Vorauszahlung lässt sich heute auf drei Wegen ohne
Schreiben eintragen.

1. **Im Prüfschritt der Verträge den gelesenen Betrag überschreiben.** Der
   Prüfbildschirm schickt bei der Übernahme Kaltmiete und Vorauszahlung als
   je eine Stufe **ab Vertragsbeginn**, gleich ob gelesen oder überschrieben
   (`kaltmieten: [{ gueltig_ab: beginn, … }]` und
   `vorauszahlungen: [{ gueltig_ab: beginn, … }]` in
   `components/pruefbildschirm.tsx`). Dass der Vermieter einen anderen Betrag
   eingetragen hat, steht nur im Feldabgleich, als `korrigiert` (ADR 0173,
   `lib/server/feldabgleich.ts`).
2. **In der Mietermaske „Erhöhung ab einem Stichtag“.** Eine Stufe ohne
   Anlass und ohne Mietanpassung, über die Stammdaten gespeichert
   (`components/mietverhaeltnisse-erfassung.tsx`, `lib/server/stammdaten.ts`).
   Entscheidung vom 2026-09-24: für das Nachtragen einer Mietgeschichte
   (ADR 0209).
3. **„Miete anpassen“ auf der Objektseite** (#288, ADR 0156 und 0209). Eine
   Mietanpassung mit Anlass und Stichtag und `beleg_id` null, „von Hand
   eingetragen“ (`legeAnpassungAn` in `lib/server/mietanpassung.ts`,
   Migration 0042).

**Die Herkunft einer Stufe wird nirgends gezeigt.** Eine Stufe trägt Betrag,
Stichtag und das Datum, an dem sie eingetragen wurde (`erfasst_am`,
`lib/vertrag.ts`), aber keinen Verweis auf Vertrag, Schreiben oder Hand. Was
es gibt, ist die Lesemarke aus ADR 0202 („klar gelesen“ oder „Prüfen“): nur in
der Einrichtung, je Feld des Mietverhältnisses und nicht je Stufe, und sie
sagt, wie gut gelesen wurde, nicht woher ein Betrag stammt.

**Bei der Vorauszahlung ist der erste Weg still falsch.** Die Kaltmiete geht
in keine Betriebskostenabrechnung ein (Migration 0028). Die Vorauszahlung
schon: der Rechenkern zieht die vereinbarte Vorauszahlung je Stichtag ab
(`Vorauszahlung` in `lib/abrechnung/abrechnung.ts`, gelesen in
`lib/server/abrechnung.ts` aus `vorauszahlung_zeitraum`). Trägt der Vermieter
beim Einrichten eines Vertrags von 2013 die heutige Vorauszahlung ein, gilt
sie seit 2013. Ist sie erst im Abrechnungsjahr gestiegen, wird dem Mieter zu
viel angerechnet, und die Nachzahlung ist zu niedrig. Auch der Vergleich von
Soll und Ist im Schritt Kosten (`ladeZahlungen` in `lib/server/pruefung.ts`,
ADR 0157) rechnet das Soll aus denselben Stufen und zeigt dann einen
Rückstand oder eine Überzahlung, die es nicht gibt.

Lasse am 2026-09-30, wörtlich: „Dann fragen wir ab, wenn er die ausgelesene
Miete überschreibt und der Nutzer das Mietverhältnis eingeloggt hat und wir
nach Bestätigung keine Dokumente mehr finden, die auf den Mieter zutreffen, ob
das eine Korrektur war, weil das System falsch ausgelesen hat, oder ob es eine
Mieterhöhung gab, seitdem der Vertrag zustande kam; wenn Mieterhöhung, dann ab
wann.“ Und davor: „Es ist doch eigentlich egal, ab wann die neue Miete gilt,
wenn auf unserem System ongeboardet wurde … wir fragen ab bei der
Betriebskostenabrechnungserstellung.“

## Entscheidung

**Wer im Prüfschritt einen gelesenen Betrag überschreibt und kein Schreiben
dazu bestätigt, sagt, ob er einen Lesefehler berichtigt oder ob seitdem
erhöht wurde. Eine Erhöhung bekommt einen eigenen Stichtag, auch einen
unbekannten, und die Abrechnung fragt, wo er zählt. Jeder Betrag zeigt, woher
er stammt.**

Im Einzelnen:

**1. Wann gefragt wird.** Beim Übernehmen eines Vertrags, wenn

- der Vermieter die gelesene Kaltmiete oder die gelesene Vorauszahlung
  (Betriebs- oder Heizkosten) durch einen anderen Betrag ersetzt hat, und
- unter den Mieterhöhungsschreiben, die er mit diesem Vertrag bestätigt
  (ADR 0226), keines diesen Betrag ändert.

Gefragt wird je überschriebenem Betrag: „Lesefehler korrigiert“ oder „seitdem
erhöht“.

**2. Lesefehler korrigiert.** Der eingetragene Betrag ist der Betrag des
Vertrags und gilt ab Beginn — wie heute. Er steht im Feldabgleich als
Korrektur, und seine Herkunft heißt danach „als Lesefehler korrigiert“.

**3. Seitdem erhöht.** Der gelesene Betrag bleibt ab Beginn stehen, als
Betrag laut Vertrag. Der eingetragene gilt ab einem Stichtag, nach dem
gefragt wird. Festgehalten wird das als Mietanpassung von Hand, auf demselben
Weg wie „Miete anpassen“ (`trageAnpassungEin`, `beleg_id` null).

**4. Jeder Betrag trägt und zeigt seine Herkunft.** Eine von vier:

- laut Vertrag,
- laut Mieterhöhung vom …,
- von Hand eingetragen am …,
- als Lesefehler korrigiert.

Gezeigt wird sie an jeder Stufe, in der Einrichtung und danach.

**5. Ein Schreiben, das später kommt, wird als Quelle vorgeschlagen.** Passt
ein später hochgeladenes Mieterhöhungsschreiben (nach ADR 0226) zu einer Stufe
von Hand — gleicher Betrag, oder deren Stichtag ist unbekannt —, wird es als
ihre Quelle vorgeschlagen. Bestätigt der Vermieter, trägt die Stufe danach
„laut Mieterhöhung vom …“, und ein unbekannter Stichtag wird aus dem Schreiben
gefüllt. Nie still.

**6. Ändern ohne Schreiben bleibt erlaubt**, auf allen drei Wegen aus dem
Kontext.

**7. Kein Modell** (Regel 3). Die Fragen stellt der Server nach festen Regeln,
gerechnet wird im Code.

Festgelegt beim Festhalten, zur Durchsicht durch Lasse:

- **„Weiß ich nicht“ ist als Stichtag erlaubt.** Die neue Stufe trägt dann
  einen unbekannten Beginn: frühestens der Tag nach Vertragsbeginn,
  spätestens der Tag der Übernahme. Bis zur Antwort wird mit dem spätesten
  Tag gerechnet — kein Betrag wird auf ein früheres Datum gelegt, als eine
  Angabe belegt (dieselbe Linie wie ADR 0226, Festlegung 3).
- **Die Betriebskostenabrechnung fragt einmal je Zeitraum**, der in die
  Spanne fällt, und nur bei der Vorauszahlung, denn nur sie geht in die
  Abrechnung ein: „Galt die Vorauszahlung von … € das ganze Jahr …?“ Mit drei
  Antworten: ja; nein, sie galt ab dem … (dann steht der Stichtag fest); nein,
  im ganzen Zeitraum galt noch die frühere von … €. Jede Antwort engt die
  Spanne ein. Bis zur Antwort ist die Frage ein Hindernis der Abrechnung,
  wie eine fehlende Vorauszahlung.
- **Der Anlass wird nicht gefragt.** Eine Erhöhung der Kaltmiete wird als
  Mieterhöhung festgehalten, eine der Vorauszahlung als
  Vorauszahlungsanpassung. Die Zustimmung folgt der Regel für Erhöhungen, die
  mit dem Vertrag bestätigt werden (`zustimmungMitVertrag` in
  `lib/mietanpassung.ts`): liegt der Stichtag vor heute — ein unbekannter
  immer —, wird nicht nach ihr gefragt.
- **Zwei überschriebene Beträge mit demselben Stichtag** ergeben eine
  Mietanpassung, mit verschiedenen Stichtagen zwei.

## Begründung

**Warum beim Übernehmen gefragt wird und nicht immer.** Die Frage ist nur
nötig, wo der Vermieter einen anderen Betrag einträgt, als auf dem Vertrag
steht, und kein Schreiben die Änderung erklärt. Nur in diesem Fall weiß das
System nicht, was der Betrag bedeutet — und nur der Vermieter weiß es, im
Moment, in dem er ihn tippt. Später erinnert er sich nicht mehr, dass er
überschrieben hat.

**Warum ab wann erst bei der Abrechnung gefragt werden darf.** Lasse: für den
Betrieb nach der Einrichtung ist es egal, wann die Miete gestiegen ist. Es
zählt nur dort, wo ein Zeitraum vor der Einrichtung abgerechnet wird, und dort
nur für die Vorauszahlung. Die Frage an dieser Stelle ist enger („das ganze
Jahr 2025?“) und leichter zu beantworten als „seit wann?“ beim Einrichten.

**Warum der gelesene Betrag bei einer Erhöhung stehen bleibt.** Er ist
belegt, der Vertrag steht daneben. Ihn zu ersetzen hieße, eine Mietgeschichte
einzuebnen, die der Vermieter gerade erzählt hat.

**Warum der späteste Tag, solange nichts gesagt ist.** Er ist der einzige,
den eine Angabe belegt: die neue Zahl gilt, seit der Vermieter sie nennt. Jeder
frühere wäre geraten. Wo das Raten zählt — bei der Vorauszahlung in einem
abgerechneten Zeitraum —, fragt die Abrechnung, statt zu rechnen.

**Warum die Herkunft gezeigt wird.** Ein Betrag ohne Herkunft ist bei der
Kaltmiete irreführend und bei der Vorauszahlung gefährlich: wer ihn prüft,
kann nicht unterscheiden, ob er vom Vertrag, aus einem Schreiben oder aus dem
Gedächtnis stammt. Die Lesemarke aus ADR 0202 beantwortet eine andere Frage.

## Verworfene Alternativen

**Beim Einrichten immer fragen, seit wann der Betrag gilt.** Eine Frage an
jeden Vertrag, auch an die, bei denen nichts überschrieben wurde, und eine,
die der Vermieter oft nicht beantworten kann. Lasses Vorschlag war, sie dort
zu stellen, wo sie gebraucht wird.

**Ändern ohne Schreiben verbieten.** Viele Vermieter haben das Schreiben
nicht: die Erhöhung war mündlich vereinbart, ist eine Staffel im Vertrag oder
liegt Jahre zurück. Ein Verbot hielte sie aus der Einrichtung fern oder ließe
sie den alten Betrag stehen lassen — beides falscher als heute.

**Die Herkunft nur intern führen.** Dann wüsste der Server sie, und der
Vermieter, der die Abrechnung verantwortet, nicht. Der Zweck ist, dass er es
sieht.

**„Hat der Mieter die Vorauszahlung vollständig gezahlt?“ fragen.** Das ist
die Frage nach dem Ist. Sie gehört zu den Einnahmen: heute zum Vergleich von
Soll und Ist im Schritt Kosten (ADR 0157), später zum Bankabgleich (#502).
Diese Entscheidung klärt das Soll — welcher Betrag vereinbart war —, und mit
ihm rechnet der Rechenkern.

**Den eingetragenen Betrag still als Lesefehler nehmen.** Der heutige
Stand, und genau der Fall, der die Vorauszahlung falsch macht.

## Folgen

- 2026-09-30: Gebaut wird in Einreichung B2: die Frage bei der Übernahme
  (`lib/server/uebernahme.ts`, Antwort wie die Auszugsfrage aus ADR 0223),
  die Herkunft je Stufe in den Antworten der Stammdaten, die Frage der
  Abrechnung als Hindernis (`Serverhindernis` in `lib/vertrag.ts`). Danach
  die Anzeige (Nico).
- 2026-09-30: Die Rechnung selbst (`lib/abrechnung/`) ändert sich nicht. Sie
  bekommt weiter Stufen mit Stichtag; was unbekannt ist, erreicht sie nicht,
  weil die Abrechnung vorher fragt.
- 2026-09-30: **Gebaut in B2, Server** (Migration 0068, `lib/betragsherkunft.ts`,
  `lib/server/betragsherkunft.ts`). Festlegungen dabei:
  - **Die Datenstruktur ist Kandidat (a).** `kaltmiete_zeitraum` und
    `vorauszahlung_zeitraum` tragen `herkunft` (`vertrag`, `lesefehler`,
    `schreiben`, `hand`; Vorgabe `hand`), `herkunft_am` und
    `gueltig_ab_fruehestens`. Das Datum zu „laut Mieterhöhung vom“ bleibt an
    der Anpassung (`schreiben_datum`). Der unbekannte Stichtag steht an der
    Stufe und nicht an der Anpassung: die Abrechnung fragt nur nach der
    Vorauszahlung, und ihre Antwort darf die Spanne der Kaltmiete nicht
    mitnehmen. Der Bestand ist nachgetragen: Stufe einer geltenden Anpassung
    `schreiben` oder `hand`, erste Stufe eines Mietverhältnisses aus einem
    Vertrag `vertrag`, sonst `hand`; `lesefehler` nie.
  - **Die Frage bei der Übernahme** kommt als `betrag_frage` (409) mit
    `fragen`, die Antwort in `ueberschrieben`, je Betrag `lesefehler` oder
    `erhoeht` mit `gilt_ab` (null für „weiß ich nicht“). Gefragt wird nach
    Auszug und Zusammenlegung und vor dem Anlegen. Ein Betrag zählt als
    überschrieben, wenn er gelesen ist und die Stufe am Beginn einen anderen
    trägt; ein geleertes Feld nicht, 0 schon.
  - **Der späteste Tag** ist heute oder das Ende des Mietverhältnisses, wenn
    es früher liegt (Auszug, Zusammenlegung, befristeter Vertrag). Ein
    genannter Stichtag liegt zwischen dem Tag nach dem Beginn und diesem Tag,
    und nicht auf dem Stichtag eines mitbestätigten Schreibens
    (`ma_je_stichtag_eine_geltende`).
  - **Zwei unbekannte Stichtage** stehen am selben spätesten Tag und damit in
    einer Anpassung, jede Reihe mit ihrer Spanne. Rückt die Antwort der
    Abrechnung die Vorauszahlung, wird die Anpassung geteilt: die Kaltmiete
    bleibt, die Vorauszahlung bekommt eine eigene Vorauszahlungsanpassung.
  - **Betriebs- und Heizkostenvorauszahlung stehen in einer Stufe.** Ist eine
    von beiden als Lesefehler berichtigt, heißt die erste Stufe „als
    Lesefehler korrigiert“.
  - **Die Frage der Abrechnung** ist das Hindernis
    `vorauszahlung_stichtag_offen`, beantwortet über
    `POST /api/objekte/[id]/abrechnung/[jahr]/vorauszahlung`. „Das ganze Jahr“
    ist die Zeit im Zeitraum, in der das Mietverhältnis lief (`von`, `bis`).
    Welche der drei Antworten möglich ist, sagt der Server (`antworten`): „die
    ganze Zeit“ nur, wenn der Stichtag am Anfang liegen kann, „noch die
    frühere“ nur, wenn er nach dem Ende liegen kann. Gefragt wird nur, wo die
    Spanne das Ergebnis ändern kann.
  - **Die Mietermaske** fragt nicht (offener Punkt unten), aber wer dort den
    Betrag einer Stufe ändert, hat ihn danach „von Hand eingetragen am“ dem
    Tag der Änderung. So sagt eine Vertragsstufe nicht weiter „laut Vertrag“,
    wenn ihr Betrag ein anderer ist.
  - Der Vergleich von Soll und Ist (ADR 0157) und die Finanzen rechnen mit
    dem spätesten Tag und sagen es nicht. Geändert ist dort nichts.
- 2026-10-05: **Ersetzt durch ADR 0275.** Geändert hat sich Punkt 1: die
  Übernahme fragt nicht mehr, ob ein ersetzter Betrag ein Lesefehler war oder
  seitdem erhöht wurde. Ohne Angabe gilt er als Lesefehler (Punkt 2); eine
  spätere Stufe (Punkt 3) entsteht nur über die Angabe „geändert ab“. Die
  Punkte 2 bis 7 und die Festlegungen gelten in ADR 0275 weiter (Issue #654).
- 2026-10-16: Die Spanne an der Stufe (`gueltig_ab_fruehestens`) trägt seit
  ADR 0392 auch eine Bestätigung, die nur „spätestens seit“ ihrem Briefdatum
  belegt ist: die Antwort „Ab Briefdatum“ auf „Seit wann?“ (Lasses Antwort
  37) und eine Bestätigung ohne Stichtag vor dem Abrechnungsjahr. Die Stufe
  steht am Briefdatum als spätestem Tag; der früheste ist der Tag nach dem
  Beginn der Stufe davor.

## Offene Punkte

- 2026-09-30: ~~**Die Datenstruktur legt B2 fest.**~~ Erledigt am 2026-09-30
  mit Migration 0068, Kandidat (a); siehe Folgen. Kandidaten: (a) eine
  Spalte zur Herkunft an `kaltmiete_zeitraum` und `vorauszahlung_zeitraum`,
  dazu die Spanne eines unbekannten Stichtags; (b) die Herkunft abgeleitet —
  „laut Vertrag“ und „als Lesefehler korrigiert“ aus Beginn und Feldabgleich,
  „laut Mieterhöhung“ und „von Hand“ aus einer Mietanpassung zum selben
  Stichtag, sonst „von Hand eingetragen am `erfasst_am`“ — und nur der
  unbekannte Stichtag als neue Spalte. Einen unbekannten Stichtag kann heute
  keine Tabelle tragen: `mietanpassung.gilt_ab` und `gueltig_ab` der Stufen
  sind `not null` (Migrationen 0028 und 0042), und die Stufen schließen
  Überschneidungen aus. Eine Ableitung trägt nicht, wenn der Vermieter den
  Betrag einer Vertragsstufe später in der Mietermaske ändert; dann hieße
  sie weiter „laut Vertrag“.
- 2026-09-30: **Ein Schreiben zu einer Stufe von Hand** (Punkt 5) stößt auf
  `ma_je_stichtag_einmal` (Migration 0042): zwei Anpassungen zum selben
  Stichtag gibt es nicht. Das Schreiben wird deshalb der vorhandenen
  Anpassung zugeordnet und legt keine zweite an. Wie, legt B2 fest.
- 2026-09-30: Punkt 5 der Entscheidung ist in B2 **nicht gebaut**: ein
  später hochgeladenes Schreiben wird einer Stufe von Hand noch nicht als
  Quelle vorgeschlagen. Die Spanne dafür steht an der Stufe
  (`gueltig_ab_fruehestens`), die Anpassung von Hand trägt `beleg_id` null.
- 2026-09-30: **Die Mietermaske.** Auch dort lässt sich der Betrag der ersten
  Stufe überschreiben, mit derselben Wirkung wie im Prüfschritt. Ob dort
  dieselbe Frage gestellt wird, ist nicht entschieden.
- 2026-09-30: **Kaltmiete mit unbekanntem Stichtag in den Finanzen.** Die
  Finanzen rechnen die Kaltmiete nach Stichtagen; bis zur Antwort mit dem
  spätesten Tag. Ob sie das sagen oder fragen, ist offen.
- 2026-09-30: **Rechtlich ungeprüft.** Dass die Betriebskostenabrechnung die
  vereinbarten Vorauszahlungen abzieht und nicht die geleisteten, ist der
  Stand des Codes und nicht geprüft. Aus dem Gedächtnis und nicht
  nachgelesen: üblich ist der Abzug der tatsächlich geleisteten
  Vorauszahlungen, und die vereinbarten nur, solange der Vermieter die
  fehlenden noch verlangen kann. Trifft das zu, hängt an der Ist-Frage mehr,
  als diese Entscheidung annimmt (Verworfene Alternativen); die Frage nach
  dem Stichtag bleibt davon unberührt. Gehört nach
  `docs/fachwissen/umlage.md` und vor einen Anwalt.
