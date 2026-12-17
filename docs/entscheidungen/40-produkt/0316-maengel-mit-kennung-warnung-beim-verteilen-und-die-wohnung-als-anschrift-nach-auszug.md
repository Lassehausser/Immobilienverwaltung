---
id: 0316
titel: Jeder Mangel beim Erzeugen der Abrechnung an Mieter trägt eine Kennung, das Verteilen einer nie umlagefähigen Kostenart bleibt möglich und wird gewarnt, und nach dem Auszug darf die Abrechnung an die bisherige Anschrift der Wohnung gehen
status: entschieden
datum: 2026-10-07
bereich: produkt
betrifft:
  - lib/vertrag.ts
  - lib/ausgang/angaben.ts
  - lib/server/ausgang.ts
  - lib/server/mieter.ts
  - lib/server/abrechnung.ts
  - lib/server/bestaetigen.ts
  - lib/umlagepruefung.ts
  - app/api/mietverhaeltnisse/[id]/anschrift-nach-auszug/route.ts
  - supabase/migrations/
grundlage:
  - "§ 556 Abs. 3 BGB (Abrechnungsfrist; ob eine an die bisherige Anschrift geschickte Abrechnung rechtzeitig zugeht), nicht nachgelesen"
verwandt: [0105, 0246, 0288, 0306, 0307]
ersetzt:
geprueft: nein
---

## Kontext

Aus dem Testlauf vom 2026-10-06 kamen zwei Wünsche, die den Weg vom Hindernis
zur Abhilfe betreffen (#796, #797). Nico hat die Anzeige dazu gebaut und für
den Server drei Dinge offen gelassen.

**Die Mängel beim Erzeugen sind Sätze.** Fehlt dem Dokument an einen Mieter
etwas — Profil, Konto für Zahlungen, ein Mieter mit Namen, die Anschrift nach
dem Auszug, ein druckbares Zeichen —, nennt der Server alle Mängel auf einmal
(ADR 0246), aber nur als Sätze. Die Oberfläche erkennt den Mangel am Wortlaut
und zeigt danach den Weg. Ändert sich ein Satz, fällt der Weg still weg. ADR
0307 hält fest, dass jede Meldung, die anhält, einen Weg braucht, und wünscht
dafür beim Server eine Kennung.

**„Trotzdem verteilen“ bei einer Kostenart, die nie umlagefähig ist.** ADR 0288
hält die Abrechnung an, wenn eine solche Kostenart verteilt wird, und lässt
zwei Auswege: die Zeile auf „nicht umlagefähig“ stellen oder bestätigen, dass
sie trotzdem verteilt wird. In #796 war offen, ob der zweite Ausweg bei
solchen Kostenarten bleibt; er stammt aus dem Gewerbefall. Lasse am 2026-10-07:
„Wenn es rechtlich nicht zulässig ist sollte es möglich sein aber warnen.“

**Die Anschrift nach dem Auszug.** Seit ADR 0246 geht die Abrechnung an die
Anschrift der Wohnung, außer das Mietverhältnis endete vor dem Tag des
Dokuments. Dann an die Anschrift nach dem Auszug, und fehlt sie, entsteht kein
Dokument. Lasse am 2026-10-07: „Wenn das Mietverhältnis ein ende hat und der
mieter die BKA braucht dann erkennt das system dass das Mietverhältnis vorbei
ist und fragt den Vermieter ob er die neue adresse kennt und eingeben kann
alternative für den vermieter ist sie auf die alte adresse als die der
immobilie zu adressieren dann ist der vermieter nicht blockiert.“ Die Frage
bei einem Ende gibt es schon; der Ausweg fehlt.

Die Rauchwarnmelder aus #796 (die Miete bleibt nicht umlegbar, die Wartung
ist umlegbar) brauchen keine Festlegung hier: der Katalog führt beide schon
so.

## Entscheidung

**1. Jeder Mangel beim Erzeugen trägt eine Kennung.** Neben den Sätzen
(`maengel`, unverändert) steht dieselbe Liste mit Art und Satz, und dazu, wo
der Weg hinführt: bei fehlendem Konto das Objekt, bei fehlendem Mieter und
bei fehlender Anschrift nach dem Auszug das Mietverhältnis und seine Mieter,
bei der Anschrift auch das Ende. Die Oberfläche wählt den Weg nach der Art,
nie nach dem Wortlaut.

**2. Das Verteilen einer Kostenart, die nie umlagefähig ist, bleibt möglich
und wird gewarnt.** Der Ausweg aus ADR 0288 bleibt bei jeder solchen
Kostenart. Am Hindernis und an der Antwort auf die Bestätigung liefert der
Server die Daten der Warnung: dass die Kostenart nach dem Katalog nie
umlagefähig ist, und die Rechtsgrundlage aus dem Katalog mit ihrem
Prüfstatus. Ungeprüft bleibt ungeprüft. Den Satz der Warnung schreibt die
Oberfläche.

**3. Nach dem Auszug darf die Abrechnung an die bisherige Anschrift der
Wohnung gehen.** Fehlt die Anschrift nach dem Auszug, kann der Vermieter statt
ihrer wählen, dass die Abrechnung an die Anschrift der Wohnung geht. Der
Mangel entfällt, und Empfänger ist die Anschrift der Wohnung, wie das Objekt
sie beim Erzeugen führt. Die Wahl wird je Mietverhältnis gemerkt, wie die
Anschrift nach dem Auszug. Beides zugleich gibt es nicht: wer eine Anschrift
einträgt, nimmt die Wahl zurück, und wer die Wohnung wählt, die Anschrift.

## Begründung

**Warum die Sätze bleiben.** Die Oberfläche von heute liest `maengel`, und
eine Absage, die sie nicht mehr versteht, zeigte dem Vermieter nur noch den
Obersatz. Ein Feld daneben bricht nichts; ist die Oberfläche umgestellt, lässt
sich über die Sätze neu reden.

**Warum die Kennungen dessen mitgehen, was fehlt.** Bei den Hindernissen der
Abrechnung trägt der Server schon die Kennung dessen, was fehlt
(`Serverhindernis`). Ein Weg, der „zum Objekt“ führt und das Feld nicht
findet, war Notiz 35 im Lauf. Mit dem Mietverhältnis und den Mietern kann der
Weg gleich zum richtigen Formular führen.

**Warum warnen und nicht sperren.** Lasses Entscheidung. Der Gewerbefall aus
ADR 0288 bleibt, und eine Sperre ohne Ausweg hielte ihn auf. Die Warnung trägt
die Rechtsgrundlage mit, damit der Vermieter weiß, worauf sie sich stützt, und
den Prüfstatus, damit die Oberfläche nicht mehr behauptet, als belegt ist.

**Warum der Prüfstatus aus der Skala von ADR 0105 kommt.** Für die
Kostenarten auf „nein“ führt `docs/fachwissen/umlage.md` die Herkunft der
Aussage, und `lib/umlagepruefung.ts` spiegelt sie als Schalter, gegen die
Datei getestet. Die Warnung reicht diesen Wert weiter, statt ihn ein zweites
Mal zu führen. Anwaltlich geprüft ist keine Grundlage; das steht daneben als
eigener Wert.

**Warum der Ausweg bei der Anschrift.** Ohne ihn hält eine fehlende Anschrift
die Abrechnung eines ausgezogenen Mieters ganz an, und der Vermieter, der sie
nicht kennt, kommt nicht weiter. Die Anschrift der Wohnung ist die einzige,
die das System kennt, und sie wird nie geraten: der Vermieter wählt sie.

**Warum eine eigene Angabe und nicht die Anschrift der Wohnung als Text.** Den
Text der Wohnungsanschrift ins Feld der Anschrift nach dem Auszug zu schreiben,
wirkte auf dem Blatt gleich, aber nur bis zur nächsten Berichtigung der
Anschrift am Objekt, und es sähe aus wie eine Aussage über den Wohnort des
Mieters. Genau so ist es im Lauf geschehen (#797).

**Warum je Mietverhältnis.** Ein Dokument geht je Mietverhältnis hinaus
(ADR 0246), und die Anschrift nach dem Auszug setzt der Server ohnehin für
alle seine Mieter zugleich.

## Verworfene Alternativen

**Die Mängel als Codes ohne Satz liefern**, wie die Hindernisse. Das bräche
die Oberfläche von heute, und der Satz ist für sie noch die Anzeige.

**Die Warnung als Satz vom Server.** Die Sätze gehören der Oberfläche
(ADR 0307, ADR 0145). Der Server liefert die Daten, aus denen der Satz wird.

**Den Ausweg „trotzdem verteilen“ bei nie umlagefähigen Kostenarten
streichen.** In #796 offen gelassen, von Lasse am 2026-10-07 abgewählt: es
soll möglich bleiben.

**Den Ausweg der Anschrift ohne Merken**, als Schalter beim Erzeugen. Dann
fragte jedes neue Erzeugen derselben Abrechnung wieder, und eine Korrektur
über eine neue Fassung ginge plötzlich an eine andere Anschrift, wenn der
Schalter vergessen wird.

**Eine eigene Tabelle für die Zustellung.** Es ist eine Angabe je
Mietverhältnis, und die Tabelle trägt ihre Zugriffsregel schon.

## Folgen

- Die Absage beim Erzeugen trägt neben `maengel` die Liste `maengel_mit_art`,
  in derselben Reihenfolge. Die Arten heute: `profil_fehlt`,
  `kein_zahlungskonto`, `kein_mieter`, `anschrift_nach_auszug`,
  `nicht_druckbar`.
- Das Hindernis `nicht_umlagefaehig_verteilt` und die Antwort auf die
  Bestätigung tragen `nie_umlagefaehig` und `rechtsgrundlage`. Beide gibt es
  heute nur bei einer Kostenart auf „nein“; das Kennzeichen ist dort also
  immer wahr. Es steht trotzdem da, damit die Warnung nicht aus der Art des
  Hindernisses geschlossen werden muss.
- Die Wahl der Wohnungsanschrift ist eine neue Spalte am Mietverhältnis, mit
  einer eigenen Migration. Gesetzt wird sie über denselben Weg wie die
  Anschrift nach dem Auszug. Sie muss eingespielt sein, bevor der Code auf
  `main` kommt; sonst scheitert jedes Erzeugen.
- Die Oberfläche fehlt: der Weg je Art, die Warnung beim Bestätigen und der
  Knopf für die Wohnungsanschrift. Das ist Nicos Hälfte.
- 2026-10-07: Die Antwort auf das Setzen der Anschrift nach dem Auszug und auf
  die Wahl der Wohnungsanschrift trägt `ohne_ende`: wahr, wenn etwas
  gespeichert ist, obwohl das Mietverhältnis kein Ende hat. Nicht abgelehnt,
  nur zum Warnen (Offene Punkte, erster Punkt).

## Offene Punkte

- [x] Ob ein Speichern der Anschrift nach dem Auszug oder der Wohnungsanschrift
  **ohne Ende** abgelehnt wird. Heute wird es angenommen und wirkt nicht,
  solange kein Ende eingetragen ist; trägt der Vermieter später ein Ende ein,
  gilt es still (#797).
  2026-10-07 entschieden (Lasse): „Nein nicht ablehnen aber warnen. Kann ja
  vielleicht sein dass sie noch einen zweiten Wohnsitz haben.“ Die Antwort
  trägt dafür `ohne_ende`.
- Ob eine an die bisherige Anschrift geschickte Abrechnung den ausgezogenen
  Mieter rechtzeitig erreicht, ist rechtlich nicht geprüft. Kommt sie nicht
  an, kann die Frist für eine Nachforderung verstreichen. Ob die Oberfläche
  beim Wählen darauf hinweist, entscheidet sie.
  2026-10-07 entschieden (Lasse): ja, ein kurzer Hinweis beim Wählen; den
  Wortlaut wählt die Oberfläche. Die rechtliche Frage bleibt ungeprüft.
- [x] Ob eine Wahl stehen bleibt, wenn das Ende später entfernt oder verschoben
  wird. Heute bleibt sie und wirkt erst wieder bei einem Ende vor dem Tag des
  Dokuments.
  2026-10-07 entschieden (Lasse): Sie bleibt stehen.
