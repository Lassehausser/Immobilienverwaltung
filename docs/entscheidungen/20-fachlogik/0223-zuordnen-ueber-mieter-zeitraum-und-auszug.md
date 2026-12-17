---
id: 0223
titel: Haus und Wohnung werden auch über Stadtteil, Mieter und Zeitraum erkannt, dieselbe Person wird wiedererkannt, und ein ausgezogener Mieter hat einen Weg
status: entschieden
datum: 2026-09-29
bereich: fachlogik
betrifft:
  - lib/beleg/wiedererkennung.ts
  - lib/beleg/personen.ts
  - lib/beleg/pruefung.ts
  - lib/beleg/feldverzeichnis.ts
  - lib/server/wiedererkennung.ts
  - lib/server/vertragsvorschlag.ts
  - lib/server/uebernahme.ts
  - lib/server/stammdaten.ts
  - lib/server/feldabgleich.ts
  - lib/server/protokoll.ts
  - lib/vertrag.ts
  - lib/beleg/objektzuordnung.ts
  - app/api/belege/[id]/uebernahme/route.ts
  - app/api/belege/[id]/frueherer-vertrag/route.ts
  - docs/fachwissen/wohnung-wiedererkennen.md
grundlage:
  - "§ 556 Abs. 3 BGB"
verwandt: [0092, 0142, 0155, 0213, 0219]
ersetzt:
geprueft: nein
---

## Kontext

Am 2026-09-29 hat Lasse sein Konto geleert und die Einrichtung mit den echten
Unterlagen eines Hauses mit fünf Wohnungen durchlaufen. Die Sitzung ist danach
Seite für Seite nachgebaut worden (Issues #459 bis #474). Diese Entscheidung
betrifft #466, #467, #468 und den Teil „Mieter ausgezogen“ aus #465. Die
Fälle, ohne Personenbezug:

**Das Haus ohne Postleitzahl.** Ein Vertrag nannte beim Objekt Straße,
Hausnummer und den Ort mit Stadtteil („Stadt-Stadtteil“), aber keine
Postleitzahl; die gelesene war erfunden und ist seit ADR 0219 verworfen. Ohne
Postleitzahl entscheidet nach ADR 0213 der Ort mit der Staffel der Straße, und
„Stadt-Stadtteil“ lag zwölf Lesefehler vom Ort am Haus („Stadt“) entfernt.
Kein Vorschlag; Lasse hat das Haus von Hand gewählt.

**Zwei Verträge derselben Wohnung, zwei Wohnungen.** Aus dem neuen Vertrag des
Dachgeschosses und dem alten derselben Wohnung wurden zwei
Dachgeschosswohnungen. Die Wohnung wird nach ADR 0213 nur über die Lage
erkannt, und jede Achse muss auf beiden Seiten gleich sein: gelesen war „DG“,
vorhanden „DG Geschoss mitte“ — Lasse hatte die erste Einheit richtig nach dem
Papier benannt. Nicht verglichen wurden Mieter, Zeitraum, Zimmer, Miete.

**Dieselbe Person in zwei laufenden Mietverhältnissen.** Die Mieterin des
alten Dachgeschossvertrags war laut einem Schreiben im November ins erste
Obergeschoss gezogen. Danach stand sie zweimal in der Tabelle der Mieter — mit
derselben E-Mail, der Telefonnummer einmal mit Leerzeichen und einmal mit
Bindestrich, der IBAN nur im neueren Vertrag —, mit zwei laufenden
Mietverhältnissen, und das Dachgeschoss war ab Dezember doppelt belegt.
`schreibeMieter` legte je Mietverhältnis eine neue Person an und nahm genau
diesen Fall ausdrücklich hin (ADR 0142, Offene Punkte). Eine Warnung gab es
nicht.

**Eine Einheit, die nicht mehr zu zerlegen war.** Die Einheit im ersten Stock
hieß „1 Geschoss mitte“, mit der Etage „1. OG“. „1. Geschoss“ ist ein eigener
Schlüssel, weil manche das Erdgeschoss mitzählen (ADR 0213), und neben dem
1. OG galt das als Widerspruch: die Lage war nicht lesbar, und die Einheit
konnte keinem späteren Vertrag mehr vorgeschlagen werden.

**Nur der erste Mieter.** Alle vier übernommenen Verträge nennen zwei Mieter;
übernommen wurde jeweils der erste. Der Vorschlag führte weitere nur als Zahl,
die Übernahme hätte eine Liste genommen, der Feldabgleich kannte nur den
Hauptmieter — der Verlust stand in keiner Aufzeichnung.

**Keine Personenzahl.** Keiner der vier Verträge nennt eine. Das Modell hatte
eine aus den zwei Mietern gezählt, und ADR 0219 verwirft eine solche Zahl.
Lasse hat sie von Hand eingetragen oder leer gelassen.

**Der Vertrag des Voreigentümers.** Ein Vertrag von 1982, geschlossen mit dem
früheren Eigentümer, in Mark und unbefristet. Lasse hielt ihn für erledigt und
hat ihn entfernt; das Mietverhältnis lief aber, die heutigen Eigentümer haben
die Miete seither zweimal erhöht. Das Feldverzeichnis nannte als Zweck des
Vermieterfeldes „die Gegenprobe, ob der Vertrag überhaupt zu diesem Vermieter
gehört“; gebaut war sie nirgends. Die übrigen Verträge nannten den heutigen
Vermieter in drei Schreibweisen — „A und B X GbR“, „B & A X“, „A + B X“ —,
einmal mit „96R“ statt „GbR“. In der dritten stand der Vorname B nicht so da:
gelesen war ein Wort drei Lesefehler von ihm entfernt, bei einer
Wortsicherheit von 0,50, und der Vertrag lief.

**Kein Weg für einen ausgezogenen Mieter.** Für einen Vertrag, dessen Mieter
schon ausgezogen ist, gab es nur „Diese Datei entfernen“ oder das Übernehmen
als laufend. „Als früheren Vertrag ablegen“ ging nur, wenn ein Nachfolger in
derselben Wohnung erkannt war und vor dem Stichtag eingezogen war.

Am 2026-09-29 hat Lasse dazu festgelegt:

1. Nennt ein Vertrag keine Postleitzahl und einen Ort mit Stadtteil, wird ein
   Haus vorgeschlagen, sobald Straße und Hausnummer bei genau einem Haus des
   Vermieters passen — als ungefähr, mit dem abweichenden Ort im Satz. Passen
   mehrere, keiner. Keine Stadtteil-Liste.
2. Vorgeschlagen wird als Personenzahl die Zahl der Mieter laut Vertrag, vom
   Code gezählt und als Vorschlag erkennbar, nie als gelesen. Der Vorrang
   einer Zahl aus früheren Betriebskostenabrechnungen ist Issue #485.
3. Für einen ausgezogenen Mieter gibt es einen Weg, auch ohne erkannten
   Nachfolger. Das Auszugsdatum kommt vom Vermieter. Liegt es nach dem
   Stichtag aus ADR 0213, fragt die Oberfläche, ob für diese Zeit noch
   Rechnungen kommen oder Zahlungen des Mieters offen sein können; bei Ja
   entsteht das Mietverhältnis mit diesem Ende und gilt als nicht mehr aktiv,
   bei Nein oder vor dem Stichtag wird der Vertrag als früherer abgelegt. Ob
   die Frage nötig ist, sagt der Server; die Frage stellt die Oberfläche.
4. Der eigene Vermietername darf in Testdateien stehen (ADR 0224).
5. Die Gegenprobe des Vermieters fragt, ob der Vertrag eine dem Profil
   bekannte Partei nennt; weitere Namen daneben — ein Ehepartner, ein
   Miteigentümer — machen ihn nicht fremd. Eigentümer, Profilinhaber und der,
   der die Schreiben unterschreibt, können drei verschiedene sein: bei Lasse
   gehört der Bestand einer GbR der Großeltern, die Verträge nennen die GbR,
   das Konto führt der Enkel, und Schreiben wie Mieterhöhungen unterschreibt
   ein Verwalter aus der Familie mit anderem Familiennamen.

Dazu der Personenabgleich aus dem Auftrag vom selben Tag: dieselbe Person ist,
wer nach der Umformung gleich heißt **und** dieselbe E-Mail, IBAN oder
Telefonnummer trägt.

**Die Durchsicht.** Eine unabhängige Durchsicht des ersten Entwurfs fand am
selben Tag: eine Person an zwei Mietverhältnissen bekam die Änderung der einen
Einheit von der nächsten still zurückgeschrieben, weil die Stammdatenmaske
alle Einheiten mit dem Stand vom Laden speichert; eine berichtigte
Schreibweise des Namens ging beim Ändern verloren; war eine der beiden Lagen
nicht lesbar, führte dieselbe Person einen alten Vertrag in die Wohnung, in
die sie umgezogen war; ein Auszug nach heute wurde angenommen, und ein leeres
Auszugsfeld sperrte den bisherigen Weg zum Ablegen. Die Entscheidung unten ist
die berichtigte Fassung.

**Die zweite Durchsicht.** Eine zweite unabhängige Durchsicht am Abend
desselben Tages hat die Fälle nachgestellt, erfunden und an den Lesungen des
Tages, und fand: Mieter und Zeitraum wählten unter mehreren Einheiten, die die
Lage zuließ — bei Einheiten, die nur eine Nummer tragen („Wohnung 1/2/3“), und
beim Umzug auf demselben Geschoss führte dieselbe Person einen Vertrag still in
die falsche Wohnung, ohne Hinweis. Ein Auszug nach dem Einzug eines
Nachfolgers, der vor dem Stichtag begann, schickte Übernahme und Ablage im
Kreis. Die Gegenprobe gab beim laufenden eigenen Vertrag mit dem verlesenen
Vornamen einen Hinweis, ebenso bei Titeln, Zusätzen, Vertretern und einer
Anschrift im Feld. Nach der Übernahme meldete der Vorschlag das eigene
Mietverhältnis als zweites laufendes. Der Ort mit Stadtteil erreichte die
Oberfläche nur als Satz. Derselbe Wechsel am Stichtag ging als Auszug anders aus
als als Einzug eines Nachfolgers. Die Antwort des Vermieters stand in keinem
Vermerk. Und der Feldabgleich hielt für jeden weiteren Mieter eine Löschung
fest, die niemand vorgenommen hatte, weil die Oberfläche nur den ersten zeigt.
Die Entscheidung unten ist auch dafür berichtigt.

## Entscheidung

**Der Server erkennt Haus und Wohnung eines Vertrags auch dort, wo Postleitzahl
oder Lage nicht reichen, an Straße und Hausnummer, an einem Mieter oder an
aneinander anschließenden Zeiträumen — diese beiden bestätigen die eine
Einheit, die die Lage zulässt, und wählen nie —, und sagt vor dem Übernehmen,
was der Bestand dazu weiß. Dieselbe Person — gleicher Name und eine gleiche
Kontaktangabe — steht einmal im Bestand. Ein Vertrag mit ausgezogenem Mieter
wird angelegt oder abgelegt, je nach Stichtag und der Antwort des Vermieters.**

Im Einzelnen:

**1. Ort mit Stadtteil.** Ist keine Postleitzahl gelesen und nennt der Vertrag
den Ort mit Stadtteil — zwei Teile aus Buchstaben, getrennt durch einen Strich
—, und passt der Ort nach ADR 0213 zu keinem Haus, dann entscheiden Straße und
Hausnummer allein: passen sie bei genau einem Haus des Vermieters, wird es als
ungefähr vorgeschlagen, und der Satz nennt beide Orte („Der Vertrag nennt den
Ort „Stadt-Stadtteil“, das Objekt liegt in „Stadt“.“). Passen sie bei
mehreren, gibt es keinen Vorschlag. Die Straße wird dabei verglichen wie in
ADR 0213, die Hausnummer genau. Eine gelesene Postleitzahl muss weiter genau
passen. Der Vorschlag trägt dann neben dem Satz `ort_abweichend` mit beiden
Orten: `ungefaehr` ist hier wahr, auch wenn die Straße gleich ist, und die
Oberfläche soll den Ort zeigen können statt einer fast gleichen Straße.

**2. Die Wohnung über Mieter und Zeitraum.** Passt keine Wohnung über die Lage
(ADR 0213, Punkt 2), wird sie im vorgeschlagenen Haus über zwei weitere
Zeichen gesucht:

- **dieselbe Person** (Punkt 6) in einem Mietverhältnis der Wohnung;
- **aneinander anschließende Zeiträume**: ein Mietverhältnis der Wohnung endet
  am Tag vor dem Beginn des Vertrags, oder der Vertrag endet am Tag vor dessen
  Beginn.

**Das zweite Zeichen bestätigt, es wählt nie.** Die Lage bestimmt die eine
Einheit, um die es gehen kann: **genau eine** Einheit des Hauses nennt mit der
gelesenen Lage mindestens eine Achse, und keine Achse, die beide nennen,
widerspricht — gleich, als Teil der anderen („DG“ zu „DG mitte“), oder
„n. Geschoss“ neben dem n. oder (n-1). OG. Das ist derselbe Maßstab wie beim
Hinweis auf eine Einheit derselben Lage (Punkt 4). Das Zeichen muss auf genau
diese Einheit zeigen und auf keine andere, die die Lage nicht ausschließt.
**Beide Lagen müssen lesbar sein**; sonst lässt sich ein Widerspruch nicht
ausschließen. Gibt es keine solche Einheit oder mehrere, oder zeigt das
Zeichen woandershin, gibt es keinen Vorschlag: bei Zweifel keiner (ADR 0213).
Zeigen Person und Zeitraum beide auf die eine Einheit, geht die Person vor. Ein
Mietverhältnis, das aus dem Vertrag selbst entstanden ist, ist kein Zeichen.
Der Satz nennt das Zeichen und fragt „Ein früherer Vertrag dieser Einheit?“
oder „Ein späterer …“, und wie die gelesene Lage lautet. Der Vorschlag trägt
`grund`: `lage`, `mieter` oder `zeitraum`.

Es bleibt eine Vorbelegung: was mit den Mietverhältnissen geschieht, plant die
Zusammenlegung aus ADR 0213, und bestätigt wird wie dort.

**3. „n. Geschoss“ neben dem gezählten Geschoss.** Nennen die beiden Felder
**derselben** Beschreibung — Lage und Etage einer Einheit, oder Lage und Etage
eines Vertrags — ein „n. Geschoss“ und das n. OG oder das (n-1). OG (beim
ersten das EG), ist das kein Widerspruch: das gezählte Geschoss sagt, wie
gezählt ist, und gilt. Zwischen zwei Beschreibungen bleibt „1. Geschoss“ ein
eigener Schlüssel.

**4. Zwei Hinweise vor dem Übernehmen**, als leichte Befunde im Vorschlag:

- **dieselbe Person hat bereits ein laufendes Mietverhältnis**, das sich mit
  dem Vertrag überschneidet. Ausgenommen ist die Einheit, die **über die
  Lage** vorgeschlagen ist; dort regelt es die Zusammenlegung. Kam der
  Vorschlag über den Mieter oder den Zeitraum, steht der Hinweis auch dort.
  Das Mietverhältnis, das aus diesem Vertrag selbst entstanden ist, zählt
  nicht: nach der Übernahme holt die Oberfläche den Vorschlag weiter. Ist der
  Vertrag älter, rät der Hinweis zu „Mieter ausgezogen“.
- **eine Einheit mit derselben Lage besteht schon**, und keine ist
  vorgeschlagen — der Prüfbildschirm belegt dann „neu anlegen“ vor. „Dieselbe
  Lage“ heißt hier: beide nennen mindestens eine Achse, und keine widerspricht.

**5. Alle Mieter.** Der Vorschlag liefert neben den bisherigen Feldern eine
Liste aller Mieter mit Nachnamen, in der Reihenfolge des Vertrags, je mit
Wortsicherheit und Fundstelle; der erste ist als Hauptmieter vorbelegt, die
weiteren als Mitmieter. Die Übernahme nimmt die Liste als
`mietverhaeltnis.mieter` (ADR 0142). Trägt die Übernahme eine solche Liste,
hält der Feldabgleich jeden weiteren Mieter mit zwei Zeilen fest
(`mieter.2.vorname`, `mieter.2.nachname`), und wer darin fehlt, steht als
geleert da. Kommt nur `hauptmieter` an, entstehen für die weiteren keine
Zeilen: sie waren nicht zu sehen und gelten als nicht gezeigt, nicht als
gelöscht.

**6. Der Personenabgleich.** Dieselbe Person ist, wer nach der Umformung gleich
heißt — Groß und Klein, Umlaute, ß, Leerraum und Bindestrich zählen nicht, der
ganze Name statt Vor- und Nachname für sich — **und** eine gleiche E-Mail, IBAN
oder Telefonnummer trägt, jede ohne Leerraum und Schreibweise verglichen, die
Telefonnummer nach ihren Ziffern. Ohne Kontaktangabe auf einer Seite ist es
nie dieselbe Person.

Beim Schreiben der Mieter wird dieselbe Person wiederverwendet statt neu
angelegt:

- **Ändert der Vermieter ein gespeichertes Mietverhältnis**, gilt seine
  Eingabe für die Person, die schon daran hing — Name und Kontaktangaben,
  auch eine geleerte —, solange sie an keinem weiteren Mietverhältnis hängt.
- **Sonst wird nichts überschrieben.** Ergänzt werden nur leere Angaben.
  Widerspricht eine gespeicherte Angabe der Eingabe, wird die Person nicht
  genommen, und es entsteht eine neue, wie bisher. Beim Ändern einer Person,
  die auch an einem anderen Mietverhältnis hängt, zählt dazu eine anders
  geschriebene Namensangabe: das bearbeitete Mietverhältnis bekommt dann eine
  eigene Person mit der Eingabe.

Für Stellen ohne Kontaktangabe gibt es einen **toleranten Namensvergleich**:
Umlaute ausgeglichen, auch ohne ihre Punkte, und Lesefehler nach der Staffel
aus ADR 0213. Er ist rein und wird hier nur für den Vermieter benutzt.

**7. Die Personenzahl als Vorschlag.** Nennt der Vertrag keine Personenzahl mit
eigener Fundstelle (ADR 0219, Punkt 4), trägt das leere Feld die Zahl der
Mieter laut Vertrag als Vorschlag (`rechnerisch`), nie als gelesenen Wert.
Gezählt hat der Code, nicht das Modell.

**8. Die Gegenprobe Vermieter gegen Profil.** Gefragt wird, ob der Vertrag
eine **dem Profil bekannte Partei** nennt: die Gesellschaft oder den
Anzeigenamen des Profils mit allen ihren Namenswörtern — mindestens zwei; eine
Gesellschaft aus einem einzigen („X GbR“, „Erbengemeinschaft X“) ist nur ein
Familienname —, oder die Person des Profils mit Vor- **und** Familienname —
jedes Wort bis auf Lesefehler wie beim toleranten Vergleich. Weitere Namen
daneben, ein Ehepartner oder ein Miteigentümer, machen den Vertrag nicht
fremd. Er passt auch, wenn jedes seiner Namenswörter im Profil vorkommt („X
GbR“, „E. u. M. X“). Bindewörter, Rechtsformen, Anreden, Titel und Zusätze
(„Dipl.-Ing.“, „jun.“, „sen.“, „Eigentümer“), Initialen und Ziffernreste
zählen nicht. Ein Vertreter zählt auch nicht: bei „Y vertreten durch X“, „Y,
i. A. X“ und „Y im Auftrag X“ gilt Y, bei „X für Y“ und „X im Auftrag von Y“
ebenso — „für“ aber nur, wenn davor eine Verwaltung oder eine Gesellschaft mit
Rechtsform steht, nicht mitten in einem Namen („Gesellschaft für Wohnen
GmbH“). Eine Anschrift im Feld zählt nicht. **Ein unsicher gelesenes Wort macht den Vermieter nicht fremd:** liegt
die Wortsicherheit des Feldes unter `SCHWELLE_KLAR` und steht der Familienname
des Profils im Vertrag, passt er; ohne Aussage zur Sicherheit gilt das nicht.
Ein Voreigentümer mit anderem Familiennamen bleibt so erkannt. Passt es nicht,
steht ein leichter Hinweis im Vorschlag: „Dieser Vertrag nennt als Vermieter
„…“, Ihr Profil „…“. Das kann ein früherer Eigentümer sein. Wohnt der Mieter
noch dort? Ist er ausgezogen, nutzen Sie ‚Mieter ausgezogen‘.“

Die Gegenprobe nimmt nicht an, dass der Nutzer der Vermieter ist: Eigentümer,
Profilinhaber und Unterzeichner können drei verschiedene sein (Kontext,
Festlegung 5). Maßgeblich ist, ob der Vertrag eine Partei nennt, die das
Profil kennt.

**9. Der ausgezogene Mieter.** Die Übernahme nimmt ein Auszugsdatum
(`auszug`), das der Vermieter nennt. Es wird das Ende des Mietverhältnisses.
Maßgeblich ist die Grenze aus ADR 0213, Punkt 4, mit derselben Funktion
(`wechselVorStichtag`): **ein Auszug gilt wie der Einzug eines Nachfolgers am
Tag danach.** So geht dieselbe Tatsache — Vormieter bis zum Tag vor dem
Stichtag, Nachfolger ab dem Stichtag — in beiden Wegen gleich aus:

- **Der Tag nach dem Auszug liegt vor dem Stichtag:** nicht übernommen,
  sondern als früherer Vertrag abgelegt.
- **Der Tag nach dem Auszug liegt am Stichtag oder danach, der Auszug bis
  heute** — also schon beim Auszug am Tag vor dem Stichtag: gefragt wird, ob
  für diese Zeit noch Rechnungen kommen oder Zahlungen des Mieters offen sein
  können, mit der Begründung, dass das Mietverhältnis noch in einem relevanten
  Zeitraum liegt. **Ja:** das Mietverhältnis entsteht mit dem Auszug als Ende
  und gilt als nicht mehr aktiv — abgeleitet aus dem Ende (`beendet`), ohne
  eigene Spalte. **Nein:** als früherer Vertrag abgelegt.
- **Auszug nach heute:** ein Mangel. Ein künftiges Ende gehört ins Mietende.
  Ein leeres Auszugsdatum gilt wie keines.
- **Auszug nach dem Einzug eines Nachfolgers,** wo das Mietverhältnis
  angelegt würde (nach Ja), gleich ob der Nachfolger vor oder nach dem
  Stichtag einzog: eine Überschneidung (`ueberschneidung`) — weder ein
  früherer Vertrag noch ein gekürztes Ende, sondern eine falsche Einheit oder
  ein falsches Datum. Der Satz nennt Auszug und Einzug („Der Auszug am …
  liegt nach dem Einzug von … am …. Prüfen Sie Auszug und Einheit.“). Wo
  ohnehin abgelegt wird — der Tag nach dem Auszug liegt vor dem Stichtag, oder
  die Antwort ist Nein —, entsteht kein Mietverhältnis, und der Widerspruch
  bleibt ohne Befund und ohne Folge für eine Abrechnung. Ein Ende, das nur
  der Vertrag nennt, geht weiter den Weg aus ADR 0213: vor dem Stichtag
  abgelegt, danach gekürzt mit Rückfrage.

Ob gefragt wird, sagt der Server: ohne Antwort weist er die Übernahme mit
`auszug_frage` und dem Satz ab; die Oberfläche stellt die Frage und schickt die
Antwort in `auszug_noch_offen`. Abgelegt wird über denselben Zugang wie in
ADR 0213, jetzt auch ohne erkannten Nachfolger; Objekt und Einheit sind dann
freiwillig. Der Server rechnet dort selbst nach und legt nach dem Stichtag ohne
Nein nichts ab. Auszug und Antwort stehen in den Vermerken `beleg.uebernommen`
und `beleg.frueher_abgelegt` (`auszug`, `auszug_noch_offen`), damit ein Ende
aus einem Auszug von einem gelesenen zu unterscheiden bleibt. Kein Satz sagt
etwas darüber, was rechtlich gilt.

**10. Drei neue Kennungen nach ADR 0155**, alle beim Vorschlag:

| Kennung | Herkunft |
|---|---|
| `vertrag_mieter_laeuft_schon` | `nur_auffaellig` |
| `vertrag_lage_vorhanden` | `nur_auffaellig` |
| `vertrag_anderer_vermieter` | `nur_auffaellig` |

**11. Kein Modell entscheidet** (Regel 3). Verglichen werden Zeichenketten und
Daten, gezählt wird im Code.

## Begründung

**Warum Straße und Hausnummer den Ort mit Stadtteil überstimmen dürfen.**
Verglichen wird nur mit den eigenen Häusern des Vermieters, und das sind bei
einem Kleinvermieter wenige. Dieselbe Straße mit derselben Hausnummer bei genau
einem davon ist ein stärkeres Zeichen als ein Ort, der anders geschrieben ist,
weil er genauer ist. Der Vorschlag heißt ungefähr und nennt beide Orte; der
Vermieter sieht, worauf er beruht. Passen zwei, bleibt der Zweifel, und es gilt
„bei Zweifel kein Vorschlag“ (ADR 0065, 0213).

**Warum eine Person oder ein Zeitraum die Lage ersetzen darf, aber nicht gegen
sie.** ADR 0213 lässt „DG“ nicht auf „DG mitte“, weil die fehlende Angabe genau
die ist, die zwei Wohnungen unterscheiden würde. Ein zweites Zeichen hebt
diesen Zweifel auf: derselbe Mensch in derselben Wohnung, oder ein Auszug am
Tag vor einem Einzug. Gegen die Lage darf es nicht wirken: wer vom
Dachgeschoss in den ersten Stock zieht, ist dieselbe Person, und sein alter
Vertrag gehört trotzdem ins Dachgeschoss. Die Person geht vor, weil ein
Monatsende und ein Monatsanfang in jedem Haus oft zusammenfallen.

**Warum das zweite Zeichen nur bestätigt und nie wählt.** Es hebt den Zweifel
auf, ob zwei Schreibweisen derselben Lage dieselbe Wohnung meinen; es hebt
nicht den Zweifel auf, welche von zwei Wohnungen gemeint ist. Wer im Haus
umzieht, ist dieselbe Person in zwei Wohnungen, und ein Auszug am Monatsende
passt zu jedem Einzug am Monatsanfang. Wählte das Zeichen unter mehreren
Einheiten, die die Lage zulässt — solchen mit einer Nummer statt einer Lage,
oder zweien auf demselben Geschoss —, landete der Vertrag still in der
falschen Wohnung: die Abrechnung verteilte nach deren Fläche und Verbrauch, und
die richtige stünde als Leerstand da. Genau das fand die zweite Durchsicht.
Der Hinweis auf das laufende Mietverhältnis bleibt deshalb auch an einer
Einheit stehen, die über den Mieter vorgeschlagen ist: er ist die Probe auf
den Vorschlag.

**Warum „n. Geschoss“ nur innerhalb einer Beschreibung aufgelöst wird.** Der
eigene Schlüssel steht für eine Mehrdeutigkeit der Zählung. Zwei Felder
derselben Einheit meinen dasselbe Geschoss; nennt das eine die Zählung, ist sie
entschieden. Zwei verschiedene Beschreibungen — ein Vertrag gegen eine Einheit
— zählen womöglich verschieden, und dort bleibt es beim Schlüssel.

**Warum Hinweise und keine Sperre.** Ein Mensch kann zwei Wohnungen mieten, und
zwei Einheiten können gleich heißen („links“ hängt vom Standpunkt ab,
ADR 0213). Der Hinweis nimmt die Entscheidung nicht ab; er sorgt dafür, dass
sie getroffen wird. Am 2026-09-29 hat ihn niemand bekommen.

**Warum der Name allein nicht reicht und der Name mit einer Kontaktangabe
schon.** Vor- und Nachname unterscheiden zwei Menschen nicht sicher — das war
der Grund, aus dem ADR 0142 jede Person neu anlegen ließ. Eine gleiche E-Mail,
IBAN oder Telefonnummer dazu tut es, bis auf den Fall zweier Menschen mit
gleichem Namen und gemeinsamer Kontaktangabe. Ein verpasster Abgleich lässt
eine Person zweimal stehen, wie bisher; ein falscher machte aus zwei Menschen
einen. Deshalb verlangt der Abgleich beides und sonst nichts.

**Warum beim Anlegen nichts überschrieben wird.** Ein älterer Vertrag, der nach
einem neueren übernommen wird, trägt die E-Mail oder IBAN von damals. Sie über
die heutige zu schreiben, wäre ein stiller Fehler, der erst beim nächsten
Zahlungsabgleich auffiele. Nur wer das Mietverhältnis selbst bearbeitet, sagt
etwas über die Person von heute.

**Warum eine gemeinsame Person beim Ändern nicht überschrieben wird.** Die
Stammdatenmaske speichert die Mietverhältnisse aller Einheiten eines Objekts
nacheinander, jede mit dem Stand vom Laden. Hängt dieselbe Person an zwei
Einheiten, schriebe die zweite die Änderung der ersten still zurück — gefunden
in der Durchsicht. Eine eigene Person für das bearbeitete Mietverhältnis
verliert nichts; das Zusammenführen bleibt dem nächsten Abgleich.

**Warum beide Lagen lesbar sein müssen.** Nur dann lässt sich ausschließen,
dass die Lage dem Zeichen widerspricht. Eine nicht lesbare Lage und dieselbe
Person hätten den alten Vertrag einer umgezogenen Mieterin genau in die neue
Wohnung geführt.

**Warum der ganze Name verglichen wird.** Am 2026-09-29 hat das Modell einen
Doppelnamen falsch in Vor- und Nachname zerlegt. Die Buchstaben bleiben
dieselben.

**Warum die Personenzahl ein Vorschlag am leeren Feld ist.** Das ist die Form,
die ADR 0084 und 0114 für eine gerechnete Zahl festgelegt haben: sie steht
neben dem gelesenen Wert und nie an seiner Stelle, und die Oberfläche kann sie
als Vorschlag zeigen. ADR 0219 bleibt, wie es ist: eine gezählte Zahl ist
nicht gelesen.

**Warum die Gegenprobe Wörter vergleicht und nicht die Zeichenkette.** Eine
Gesellschaft steht in jedem Vertrag anders da, Reihenfolge, Bindewort und
Rechtsform wechseln. Die Namen selbst wechseln nicht.

**Warum eine bekannte Partei genügt.** Ein Vertrag nennt oft mehr Menschen,
als das Profil kennt: das Ehepaar, wo das Profil auf einen der beiden läuft,
die Miteigentümer einer Erbengemeinschaft. Das Profil kennt keine
Miteigentümer, und ein Name mehr ist kein anderer Vermieter. Fremd ist ein
Vertrag erst, wenn er keine Partei nennt, die das Profil kennt — dann ist der
Hinweis richtig, auch wenn der Familienname derselbe ist: eine Gesellschaft der
Großeltern, die der Enkel geerbt und nicht ins Profil eingetragen hat, ist aus
Sicht des Profils ein Voreigentümer.

**Warum ein unsicher gelesenes Wort nicht fremd macht.** Am 2026-09-29 stand
der eigene laufende Vertrag mit einem Vornamen da, der drei Lesefehler vom
richtigen entfernt war, bei einer Wortsicherheit von 0,50. Der Hinweis riet
dort zu „Mieter ausgezogen“ — beim eigenen, laufenden Vertrag. Ein Wort, das
nicht sicher gelesen ist, sagt nicht, dass dort ein anderer Name steht; der
richtig gelesene Familienname sagt, dass es derselbe Vermieter sein kann. Bei
klarer Lesung bleibt jedes Wort, wie es dasteht.

**Warum ein Hinweis zum Vermieter und kein Eingabefeld.** Der Vermieter ist
das Profil; ein Feld ohne Ziel wäre eine Eingabe, die nirgends ankommt. Ob ein
Mietvertrag nach einem Verkauf mit dem Erwerber weiterläuft, ist eine
Rechtsfrage und im Projekt ungeprüft; der Hinweis behauptet deshalb nichts
darüber, sondern fragt, ob der Mieter noch dort wohnt.

**Warum der Stichtag aus ADR 0213 und keine eigene Frist.** Er trennt schon
dort, welcher Vormieter noch in eine Abrechnung eingeht; eine zweite Grenze
für dieselbe Frage liefe auseinander. Seine Grundlage, § 556 Abs. 3 BGB, ist
**nicht anwaltlich geprüft**; die Frage ist deshalb so gestellt, dass sie
nichts Rechtliches behauptet, und die Antwort gibt der Vermieter.

**Warum der Auszug wie ein Einzug am Tag danach zählt.** ADR 0213 entscheidet
am Beginn des Nachfolgers; der Auszug ist der Tag davor. Verglichen die beiden
Wege den Auszug und den Einzug mit demselben Stichtag, ging derselbe Wechsel
verschieden aus: ein Vormieter bis zum 31.12. des Vorvorjahres wurde über
seinen Auszug abgelegt und über den Einzug des Nachfolgers am 1.1. übernommen.
Die Grenze aus ADR 0213 bleibt, wie sie ist; der Auszug wird an sie gelegt.

**Warum ein Auszug nach dem Einzug des Nachfolgers eine Überschneidung ist.**
Wohnte der Nachfolger schon, als der Mieter nach Angabe des Vermieters auszog,
stimmt entweder die Einheit nicht oder das Datum. Ein früherer Vertrag ist das
nicht, und ihn abzulegen hieße, einem Mietverhältnis den Weg in die Abrechnung
zu nehmen, das nach der Antwort des Vermieters noch abzurechnen ist. Bis zur
zweiten Durchsicht wies die Übernahme ihn zur Ablage und die Ablage zur
Übernahme; heraus kam der Vermieter nur mit einem Nein, das nicht stimmte.
Das gilt für den Auszug, den der Vermieter nennt, und nicht für das gedruckte
Mietende: ein befristeter Vertrag endet oft früher, als gedruckt, oder wird
verlängert. Ein alter Vertrag mit einem solchen Ende soll weiter einfach
abgelegt werden, wie in ADR 0213, statt den Vermieter ein Datum in einem
Dokument berichtigen zu lassen, das keine Abrechnung mehr berührt.

**Warum weitere Mieter ohne Liste nicht als gelöscht gelten.** Der Feldabgleich
hält fest, was der Vermieter gesehen und daraus gemacht hat (ADR 0173). Solange
die Oberfläche nur den ersten Mieter zeigt, hat der Vermieter den zweiten nicht
gesehen und nicht gelöscht; eine Zeile „geleert“ behauptete eine Handlung, die
es nicht gab, bei jedem Vertrag mit zwei Mietern.

**Warum der Server sagt, ob gefragt wird.** Die Regel dahinter ist Fachlogik;
stünde sie in der Oberfläche, gäbe es sie zweimal (ADR 0045). Die Rückfrage
über eine Absage ist dieselbe Form wie `zusammenlegung_unbestaetigt`.

**Warum „nicht mehr aktiv“ aus dem Ende folgt.** Das Ende steht ohnehin da, und
eine Spalte daneben bräuchte eine Migration und könnte ihm widersprechen.

## Verworfene Alternativen

**Eine Liste der Stadtteile**, wie die Tabelle der Postleitzahlen. Pflege ohne
Ende, und sie hülfe nicht mehr als Straße und Hausnummer gegen die wenigen
eigenen Häuser.

**Nur den Teil vor dem Strich als Ort nehmen.** Am Haus kann der Stadtteil
stehen oder die Stadt; Straße und Hausnummer sind in beiden Fällen dieselben.

**Die Wohnung nur über die Lage, mit einer weicheren Lage.** „UG“ auf „UG
links“ zu legen, wenn es im Haus nur eine UG-Wohnung gibt, hat ADR 0213
verworfen; ohne zweites Zeichen gilt das weiter.

**Das zweite Zeichen unter allen Einheiten wählen lassen, deren Lage nicht
widerspricht** (der erste Entwurf). „Kein Widerspruch“ heißt dann auch „keine
Achse gemeinsam“ und „auf demselben Geschoss nicht zu unterscheiden“, und der
Umzug im Haus führt in die falsche Wohnung. Siehe Begründung.

**Die Grenze beim Zusammenlegen verschieben** (`nachfolger.beginn <= stichtag`)
statt den Auszug an sie zu legen. Das hätte ADR 0213 geändert, und die
Begründung dort — wer vor dem Stichtag ausgezogen ist — spricht eher für die
Grenze beim Auszug; entschieden ist das nicht (ADR 0213, Offene Punkte).

**Jedes Namenswort des Vertrags muss im Profil stehen** (der erste Entwurf).
Ein Ehepartner oder Miteigentümer neben der Person des Profils machte den
eigenen Vertrag fremd.

**Ein gemeinsames Namenswort genügt, auch neben fremden.** Ein Voreigentümer
mit gleichem Vornamen oder gleichem Familiennamen fiele durch. Neben fremden
Wörtern genügt deshalb nur eine ganze bekannte Partei, und bei unsicherer
Lesung der Familienname.

**Dieselbe Person am Namen allein erkennen.** Macht aus zwei Menschen gleichen
Namens einen.

**Das Geburtsdatum als Merkmal.** Es steht auf vielen Verträgen, aber `mieter`
hat keine Spalte dafür, und der Fragebogen fragt es nicht. Beides bräuchte
eine Migration und eine Entscheidung über ein weiteres personenbezogenes Datum.

**Beim Wiederverwenden immer die neue Angabe schreiben.** Siehe Begründung: ein
älterer Vertrag überschriebe die Angaben von heute.

**Doppelte Personen nur melden und stehen lassen.** Issue #467 verlangt, dass
dieselbe Person wiedererkannt statt doppelt angelegt wird.

**Das Modell die Mieter zählen lassen.** Schema und ADR 0219 verbieten es, und
es ist nicht nötig: die Liste liegt vor.

**Das Profil in der Übernahme ändern oder ein Vermieterfeld anlegen.** Siehe
Begründung.

**Den Stichtag in den Vorschlag legen und die Oberfläche entscheiden lassen,
ob sie fragt.** Die Regel stünde dann in der Oberfläche. Der Server sagt es auf
das Datum hin.

**Eine Spalte „aktiv“ am Mietverhältnis.** Siehe Begründung.

**Die Übernahme sperren, solange ein Hinweis steht.** Siehe Begründung.

## Folgen

- 2026-09-29: Entscheidung und Code stehen in derselben Einreichung, entgegen
  `ABLAUF.md` („Eine Einreichung mit einer Entscheidung enthält keinen Code“).
  Ausdrücklich festgelegt von Lasse am 2026-09-29, nachdem auf die Regel und
  ihren Grund hingewiesen worden war; die Entscheidung liegt in seinem Bereich
  und braucht keine Freigabe.
- 2026-09-29: `lib/beleg/personen.ts` ist neu und rein: Namensvergleich streng
  und tolerant, die Formen von E-Mail, IBAN und Telefon, der Personenabgleich,
  die Wahl einer vorhandenen Person (`waehlePerson`) und der Vergleich des
  Vermieters mit dem Profil. Der tolerante Namensvergleich steht für die
  Zuordnung von Mieterhöhungen bereit (Issue #470).
- 2026-09-29: `lib/beleg/wiedererkennung.ts`: der Ort mit Stadtteil in
  `schlageHausVor` (`ort_abweichend`), `geschossAufgeloest` beim Vereinigen der
  beiden Felder, `vereinbareLage`, `nennenBeide`,
  `schlageWohnungUeberMieterVor` (das Zeichen bestätigt die eine Einheit, die
  die Lage zulässt), `tagDanach`, `istBeendet`, `wechselVorStichtag` (die eine
  Grenze für Einzug und Auszug), `auszugspruefung` (Frage, Ablegen oder ein
  Auszug nach heute) und `AUSZUGSFRAGE`. `planeZusammenlegung` meldet einen
  Auszug (`auszug` am neuen Vertrag) nach dem Einzug eines Nachfolgers als
  Überschneidung, vor wie nach dem Stichtag; ein Ende, das nur der Vertrag
  nennt, geht den Weg aus ADR 0213.
- 2026-09-29: `lib/server/wiedererkennung.ts`: `zuordnungAusBestand` nimmt die
  Mieter des Vertrags (`personenDesVertrags`) und seinen Kopf (`kopfId`) und
  gibt `grund` an der Einheit; `hinweiseZurZuordnung` gibt die beiden Hinweise,
  schweigt nur an einer Einheit, die über die Lage kam, und übergeht das
  Mietverhältnis aus dem Vertrag selbst; `mieterName` nimmt die Liste vor
  `hauptmieter`.
- 2026-09-29: `lib/server/vertragsvorschlag.ts`: `mieter` im Vorschlag, der
  Vorschlag an der leeren Personenzahl, `vermieterhinweis` mit dem Profil aus
  `ladeProfil` und der Wortsicherheit des Vermieterfeldes gegen
  `SCHWELLE_KLAR`, der Kopf an Zuordnung und Hinweise, und `objektvorschlagAus`
  mit `ort_abweichend`. `rechnerisch` tragen damit drei Felder.
- 2026-09-29: `lib/vertrag.ts` und `lib/beleg/objektzuordnung.ts`:
  `Objektvorschlag` trägt `ort_abweichend`, additiv und nur beim Vertrag.
- 2026-09-29: `lib/server/uebernahme.ts`: `auszug` und `auszug_noch_offen` in
  der Übernahme, dieselben in der Ablage; `Abgelegt` trägt `auszug`, und
  `objekt_id`, `einheit_id` und `nachfolger_id` können dort null sein. Neuer
  Fehlercode `auszug_frage` (409). `Uebernommen` und `Abgelegt` geben `auszug`
  und `auszug_noch_offen` zurück, und die Routen schreiben beide in die
  Vermerke `beleg.uebernommen` und `beleg.frueher_abgelegt`.
- 2026-09-29: `lib/server/stammdaten.ts`: `schreibeMieter` gleicht jede Person
  gegen die vorhandenen ab, fragt beim Ändern, welche der bisherigen Mieter
  noch an einem anderen Mietverhältnis hängen, und verbindet dieselbe Person
  nie zweimal mit einem Mietverhältnis; die Mietverhältnisse tragen `beendet`.
  `raeumeMieterAuf` entfernt eine Person weiter nur, wenn nichts mehr an ihr
  hängt — seit heute kann sie an mehreren Mietverhältnissen hängen.
- 2026-09-29: `lib/server/feldabgleich.ts`: `vergleicheVertrag` nimmt die
  gelesene Mieterliste und legt Zeilen für weitere Mieter nur an, wenn die
  Übernahme eine Mieterliste trägt. Die Tabelle `HERKUNFT` hat 63 Einträge
  statt 60.
- 2026-09-29: `docs/fachwissen/wohnung-wiedererkennen.md` führt den Ort mit
  Stadtteil, das „n. Geschoss“ neben dem gezählten und was einander nicht
  widerspricht.
- 2026-09-29: Der Kommentar an `beleg.frueherer_vertrag` (Migration 0060) nennt
  nur den ersten Grund für das Ablegen. Er bleibt so; eine Migration allein für
  einen Kommentar lohnt nicht, und Migrationen sind unveränderlich.
- 2026-09-29: `aktuell` (ADR 0213, Punkt 3) und `beendet` sind unabhängig: das
  jüngste begonnene Mietverhältnis einer Einheit kann beendet sein, wenn danach
  niemand eingezogen ist.
- 2026-09-29: **Nachgestellt am Fall vom 2026-09-29, ohne Datenbank:** der
  Vertrag mit Ort und Stadtteil bekommt sein Haus. Der alte
  Dachgeschossvertrag bekommt **keinen** Wohnungsvorschlag: seine Mieterin
  wohnt heute im ersten Stock, dessen Lage dem „DG“ widerspricht, und ihr
  Vertrag nennt kein Ende, an das der Einzug der Nachfolgerin anschließen
  könnte — zwischen Auszug und Einzug lagen ohnehin neun Tage. Er bekommt
  stattdessen beide Hinweise: die Mieterin hat ein laufendes Mietverhältnis im
  ersten Stock, und „DG Geschoss mitte“ hat dieselbe Lage. Wählt der
  Vermieter diese Einheit und nennt den Auszug, entsteht das Mietverhältnis
  mit seinem Ende vor dem Einzug der Nachfolgerin, ohne Rückfrage zur
  Zusammenlegung.
- 2026-09-29: **Für die Oberfläche (Nico)**, nichts davon ist hier gebaut: die
  Mieterliste am Prüfbildschirm (hinzufügen, entfernen, Rolle) und
  `mietverhaeltnis.mieter` in der Übernahme; der Vorschlag an der leeren
  Personenzahl; der Knopf „Mieter ausgezogen“ mit dem Datum, der Frage bei
  `auszug_frage` und dem Weg zum Ablegen mit `auszug`; die Anzeige von
  `beendet` als „nicht mehr aktiv“; die neuen Hinweise stehen schon in der
  Liste der Befunde; `grund` an der Einheit; am Haus nennt der Satz den
  abweichenden Ort, und der Hinweis „Die Straße ist nur fast gleich“ passt
  dann nicht — seit der zweiten Durchsicht trägt `objekt_vorschlag` dafür
  `ort_abweichend`; die neuen Felder in `app/anbindung/typen.ts` und im
  Nachbau.
- 2026-09-29: **Dazu für die Oberfläche seit der zweiten Durchsicht**, ebenfalls
  nicht hier gebaut: `ort_abweichend` am Objektvorschlag statt des Kastens
  „Die Straße ist nur fast gleich“; eine Beschriftung für die Zeilen
  `mieter.2.vorname`, `mieter.2.nachname` usw. in `components/feldabgleich.tsx`
  — sie entstehen, sobald die Übernahme eine Mieterliste schickt; die Antwort
  `ueberschneidung` nach „Mieter ausgezogen“, deren Satz Auszug und Einheit
  nennt (Feld `mietverhaeltnis.beginn` wie jede Überschneidung); `auszug` und
  `auszug_noch_offen` in den Antworten von Übernahme und Ablage, additiv.
- 2026-09-30: **Der Stadtteil ist jetzt der Fall „abweichend“** (ADR 0228):
  Postleitzahl und Ort bestätigen nur, und ein Ort, der ohne Postleitzahl
  nicht zur Staffel passt, lässt Straße und Hausnummer entscheiden, mit beiden
  Orten im Satz — mit Strich, ohne ihn oder in Klammern. `ortMitStadtteil`
  entfällt.
- 2026-09-30: **Der Stadtteil setzt `ungefaehr` an der Oberfläche nicht mehr**
  (ADR 0228, Befund 4 der Durchsicht): das Feld meint nur die Straße, und der
  Ort steht in `ort_abweichend` und im Satz. Bisher erschien dafür „Die Straße
  ist nur fast gleich“, obwohl die Straße gleich war.
- 2026-10-10: Punkt 7 gilt nicht mehr. Die Zahl der Mieter ist kein
  Vorschlag für die Personenzahl beim Vertrag; sie ist der letzte Vorschlag
  in der Frage der Abrechnung (ADR 0338, Issue #915).
- 2026-10-10: Punkt 9 gilt mit der Grenze aus ADR 0336 (Issue #913): Beginn
  des letzten abgelaufenen Abrechnungsjahres des Hauses, solange unbekannt
  zwei Jahre vor heute. Ein Auszugsdatum ist keine Pflicht mehr; ohne Datum
  ist das Ende vorläufig, und erst die Abrechnung fragt danach.
- 2026-10-16: Punkt 8 geändert durch ADR 0389: bei „Y vertreten durch X“ wird
  X als Vertreter erkannt statt verworfen; für die Gegenprobe bleibt Y
  maßgeblich. Wer ein Name ist, merkt eine Liste bekannter Namen je Konto mit
  Rolle, die beiden Antworten zum früheren Eigentümer werden eine, und der
  Hinweis nennt Datei, Mieter und Anschrift.
- 2026-10-26: **Zwei Folgen aus dem Testlauf vom 2026-10-22** (Issue #1322,
  entschieden von Lasse am 2026-10-22):
  1. **Die Wiedererkennung der Einheit bleibt innerhalb derselben Nutzung.**
     Ist die Nutzung des Vertrags gelesen, `wohnen` oder `gewerbe`, sucht er
     nur unter Einheiten derselben Nutzung (`bestandFuerVertrag`,
     lib/garage.ts); eine Einheit ohne Nutzung gilt als Wohnung. Über
     verschiedene Nutzungsarten hinweg wird nie gefragt. Ohne gelesene Nutzung
     bleibt es bei Garage gegen den Rest; ist sie falsch gelesen, wählt der
     Vermieter die Einheit von Hand.
  2. **Ein vertauschter Name bleibt eine Person.** Ist eine Garage mit der
     Wohnung desselben Mieters verbunden, hängt ihr Mietverhältnis an dessen
     Person, in der Schreibweise der Wohnung (`garageAnDiePersonDerWohnung`,
     lib/server/uebernahme.ts). Der Personenabgleich oben (Name **und**
     Kontaktangabe) bleibt; hier trägt die bestätigte Verbindung die
     Gleichheit, und der Name muss nach `nameTrifft` passen, in beiden
     Reihenfolgen.
  Wie beides gebaut ist (die Wohnung als Vorgabe ohne gelesene Nutzung, das
  Zusammenlegen nur über die bestätigte Verbindung): von Claude getroffen,
  zur Bestätigung durch Lasse.

## Offene Punkte

- 2026-09-29: **Ohne Kontaktangabe keine Person.** Ältere Verträge nennen oft
  weder E-Mail noch Telefon; dort erkennt der Abgleich niemanden, und dieselbe
  Person steht weiter zweimal da. Das Geburtsdatum würde helfen, braucht aber
  eine Spalte und eine eigene Entscheidung.
- 2026-09-29: **Die Kontaktangaben gehören dem Vertrag, nicht dem Mieter.** Der
  Fragebogen liest E-Mail, IBAN und Telefon einmal je Vertrag; für den
  Abgleich trägt sie jeder Mieter des Vertrags. Dieselbe Person ist trotzdem
  nur, wessen Name dazu passt.
- 2026-09-29: **Der Vorrang einer Personenzahl aus früheren
  Betriebskostenabrechnungen** ist Issue #485 und hier nicht gebaut.
- 2026-09-29: **Der Feldabgleich führt den Vorschlag an der Personenzahl nicht
  als vorgelegt.** Ob er es sollte, hängt davon ab, wie die Oberfläche ihn
  zeigt: als Vorbelegung im Feld oder daneben.
- 2026-09-29: **Ein Ort nur mit Stadtteil, oder in Klammern** („Stadt
  (Stadtteil)“), löst Punkt 1 nicht aus.
- 2026-09-29: **Punkt 1 prüft den Ort selbst nicht**, wie festgelegt: jeder Ort
  mit Strich zählt, auch eine Stadt, die so heißt („Leinfelden-Echterdingen“),
  oder eine andere Stadt mit Stadtteil („München-Pasing“). Hat der Vermieter
  genau ein Haus mit dieser Straße und Hausnummer, wird es vorgeschlagen,
  ungefähr und mit beiden Orten im Satz. Die Durchsicht hat vorgeschlagen,
  einen der beiden Teile mit der Staffel gegen den Ort am Haus zu halten; das
  deckte den Fall vom 2026-09-29 ebenso. Zu entscheiden von Lasse.
- 2026-09-29: **Eine abweichende Schreibweise des Namens beim Anlegen** (nur
  Groß und Klein, Umlaut oder Leerraum) lässt die gespeicherte stehen: das
  neue Mietverhältnis zeigt die Schreibweise der vorhandenen Person, nicht die
  eben bestätigte. Berichtigt wird sie in der Maske.
- 2026-09-29: **Eine gemeinsame Person, in der Maske geändert, wird geteilt**:
  das bearbeitete Mietverhältnis bekommt eine eigene Person mit den neuen
  Angaben, die übrigen behalten die alten. Erst eine Maske, die den geladenen
  Stand mitschickt, könnte echte Änderungen von einem alten Formularstand
  unterscheiden.
- 2026-09-29: **Der Hinweis nennt den Knopf „Mieter ausgezogen“.** Heißt er in
  der Oberfläche anders, ist der Satz nachzuziehen.
- 2026-09-29: ~~**Die Gegenprobe des Vermieters bei der Mietanpassung** ist nicht
  angeschlossen; der Vergleich steht bereit (Issue #470).~~ **Erledigt am
  2026-09-29 mit ADR 0226:** sie wird an Schreiben nicht angeschlossen.
  Mieterhöhungen werden über Anschrift, Empfänger und Datum zugeordnet, und
  wer unterschrieben hat, zählt nicht.
- 2026-09-29: **Ein verlesener Vermietername gibt bei klarer Lesung weiter
  einen Hinweis, der keiner sein müsste.** An einem Vertrag belegt: am
  2026-09-29 stand der eigene laufende Vertrag mit einem Vornamen da, der drei
  Lesefehler vom richtigen entfernt war. Er ist seit der zweiten Durchsicht
  still, weil die Wortsicherheit mit 0,50 unter `SCHWELLE_KLAR` lag und der
  Familienname stimmte (Punkt 8). Liest die Texterkennung ein Wort mit hoher
  Sicherheit falsch, bleibt es beim Hinweis; wie oft das vorkommt, ist nicht
  gemessen.
- 2026-09-29: **Unsicher gelesen und derselbe Familienname: kein Hinweis, auch
  bei einem Voreigentümer.** Eine Gesellschaft der Großeltern, die im Profil
  nicht steht, oder ein früherer Eigentümer desselben Familiennamens bleibt
  bei einer Wortsicherheit unter `SCHWELLE_KLAR` still; bei klarer Lesung
  kommt der Hinweis. Der Preis für Punkt 8. Ebenso zählt als Familienname nur
  der der Person im Profil: heißt die Gesellschaft anders als ihr Inhaber im
  Profil, greift die Nachsicht bei unsicherer Lesung nicht.
- 2026-09-29: **Bei Schreiben ist der Unterzeichner oft ein Verwalter**, etwa
  bei Mietanpassungen (Issue #470): Eigentümer, Profilinhaber und
  Unterzeichner können drei verschiedene sein (Kontext, Festlegung 5). Wird die
  Gegenprobe dort angeschlossen, darf der Namensvergleich kein Grund für einen
  Hinweis sein, solange das Profil keinen Verwalter kennt. Ein Feld
  „verwaltet durch“ im Profil bräuchte eine Migration und eine eigene
  Entscheidung; es ist nicht gebaut. 2026-09-29: Mit ADR 0226 gegenstandslos
  für die Mietanpassung, weil die Gegenprobe dort nicht angeschlossen wird;
  offen bleibt es für jedes andere Schreiben, an dem sie einmal hängen soll.
- 2026-09-29: **Ein Mietverhältnis, das am Tag vor dem Stichtag endet,** gilt
  in beiden Wegen noch als relevant; ob das die richtige Grenze ist, steht in
  ADR 0213 unter Offene Punkte.
- 2026-09-29: **Zwei Menschen mit gleichem Namen und gemeinsamer Kontaktangabe**
  — Vater und Sohn mit gemeinsamer Telefonnummer — werden eine Person. Ändert
  der Vermieter dann die Angaben des einen, ändern sie sich beim anderen mit.
- 2026-09-29: **Eine Einheit ohne lesbare Lage** („Garage 3“, „Stellplatz“,
  „Laden“, „Büro“) gilt als nicht ausgeschlossen. Zeigt das zweite Zeichen
  auch auf sie — dieselbe Mieterin mietet dort eine Garage, oder dort wechselt
  am selben Tag der Mieter —, gibt es keinen Vorschlag, nur den Hinweis. Das
  ist die sichere Richtung; ob solche Einheiten nach ihrer Art ausgenommen
  werden, ist nicht entschieden. Gefunden in der zweiten Durchsicht.
- 2026-09-29: **Die Grundlage des Stichtags ist ungeprüft** (ADR 0213). Ob der
  1. Januar des Vorjahres die richtige Grenze für die Frage nach dem Auszug ist,
  hängt an ihr; bei einem abweichenden Abrechnungszeitraum gilt der offene
  Punkt aus ADR 0213.
- 2026-09-30: **Die beiden Punkte zum Ort mit Stadtteil** (nur Stadtteil oder
  in Klammern; Punkt 1 prüft den Ort selbst nicht) sind mit ADR 0228
  gegenstandslos: jeder abweichende Ort ohne Postleitzahl ist „abweichend“,
  und Straße und Hausnummer entscheiden.
