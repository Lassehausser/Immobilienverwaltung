---
id: 0278
titel: Ist jedes Blatt einer Station gelesen, fügt ein Sprachmodell den Stapel zu Dokumenten zusammen; der Vorschlag der Regeln gilt ihm als Zeichen für das Zusammengehören, Blätter verschiedener Wohnungen kommen nie in ein Dokument, und fällt das Modell aus, gilt der Vorschlag der Regeln
status: ersetzt
datum: 2026-10-05
bereich: fachlogik
betrifft:
  - lib/beleg/zusammenfuegen.ts
  - lib/beleg/grenzsignale.ts
  - lib/beleg/gruppierung.ts
  - lib/server/zusammenfuegen.ts
  - lib/server/dokument.ts
  - lib/server/belege.ts
  - lib/server/modell.ts
  - lib/server/upload.ts
  - lib/server/protokoll.ts
  - lib/vertrag.ts
  - app/api/belege/[id]/auslesen/route.ts
  - app/api/einrichtung/upload/lesestand/route.ts
grundlage: []
verwandt: [0036, 0068, 0079, 0080, 0088, 0098, 0115, 0213, 0218, 0226, 0234, 0265, 0277]
ersetzt: [0058]
geprueft: entfaellt
---

## Kontext

ADR 0058 hat am 2026-09-02 entschieden, dass ein Stapel Aufnahmen an
strukturellen Merkmalen zerlegt wird: „Kein Modell wird gefragt.“ Begründet war
das mit einer Messung aus der Literatur (arXiv:2408.11981, „Large Language
Models for Page Stream Segmentation“): ein nicht nachtrainiertes Sprachmodell
trennte dort 9,4 Prozent der Dokumente vollständig richtig, ein nachtrainiertes
80 Prozent. ADR 0088 hat das Verbinden an den Lesevorgang gelegt, Blatt für
Blatt, an sechs Merkmalen und rein; ADR 0115 hat die gedruckte Seitenangabe den
Platz bestimmen lassen; ADR 0218 hat nach drei falschen Anschlüssen die
Merkmale verschärft, unverträgliche Arten getrennt und festgelegt, dass
Bestätigtes und von Hand Getrenntes sich nicht still ändert.

Im Testlauf der Einrichtung vom 2026-10-04 (Issue #652) hat der Vermieter in
der Station Mietverträge 17 Fotos (eines je Seite) und zwei PDF gemeinsam
hochgeladen. Er sah 19 einzelne Dokumente, hielt das für einen Fehler und hat
alle entfernt. Nach dem Lauf angesehen, waren es fünf Dokumente zu einem
zweiten Haus: drei Mietverträge und zwei Mieterhöhungen, eine davon ohne
Unterschrift auf der Zustimmungszeile. Lasse hat den Sollwert am 2026-10-05
bestätigt:

| Dokument | Dateien | fehlt |
|---|---|---|
| Mietvertrag OG | 10 Fotos, „Seite 1 von 11“ bis „Seite 10 von 11“ | S. 11 |
| Mietvertrag EG, Beträge in DM | 5 Fotos, S. 1, 2, 3, 8, 9, Vordruck ohne „von“ | S. 4–7 |
| Mietvertrag DG, mit Nachtragsbrief | eine PDF mit 11 Seiten | Vertragsseite 11 |
| Mieterhöhung OG | 2 Fotos, Brief und unterschriebene Zustimmung | – |
| Mieterhöhung DG | eine PDF mit 2 Seiten, Zustimmungszeile leer | – |

Was im Lauf belegt ist:

- **Bis alles gelesen ist, sieht der Vermieter zwangsläufig Einzelblätter.**
  Ein Blatt sucht seinen Anschluss beim Lesen und nur an Blättern, die vor ihm
  liegen und schon gelesen sind (`sucheAnschluss`, `lib/server/dokument.ts`).
  Gelesen wird je Blatt auf Anstoß der Oberfläche (ADR 0079); ein Foto braucht
  rund 21 Sekunden, 19 Fotos rund acht Minuten, und einen Stand gab es nicht zu
  sehen. Nach einer Minute war eines gelesen.
- **Die Reihenfolge war nicht die der Blätter.** Zwei PDF ohne Aufnahmezeit im
  Stapel lassen alle Blätter nach der Ablagezeit ordnen (`ordneBlaetter`,
  ADR 0088), und die Ablagezeiten der 19 Dateien folgen nicht den Dateinamen:
  die Fotos des EG kamen vor denen der Mieterhöhung, die zweite Seite der
  Mieterhöhung vor der ersten.
- **Nicht jedes Dokument sagt etwas über sich selbst.** Der EG-Vordruck trägt
  eine Seitennummer ohne „von“, und zwischen Seite 3 und Seite 8 fehlen vier
  Blätter, über die kein Satz und keine Gliederung weiterlaufen kann. Die
  Mieterhöhungen tragen keine Seitenangabe.

Lasse hat dazu festgelegt:

1. (2026-10-04) Gemeinsam hochgeladen ist ein Signal, kein Muss: ein Ordner
   kann einen Vertrag (ein Foto je Seite) oder lauter einzelne Rechnungen
   enthalten. „Wir müssen die LLM-Schicht bauen, die beim Zusammenfügen hilft.“
   Das ist Zuordnung, kein Rechnen; Regel 3 erlaubt es.
2. (2026-10-05) **Regeln zuerst, dann bekommt das Modell alles mitsamt dem
   Vorschlag der Regeln und wertet ihn als positives Signal.** Alles heißt: der
   gelesene Text und die gelesenen Angaben jeder Seite — Art, Wohnung,
   Parteien, Datum, Seitenangabe —, keine Bilder.
3. **Harte Grenze:** nie Blätter verschiedener Wohnungen in einem Dokument. Die
   Antwort des Modells wird dagegen geprüft, und bei einem Verstoß gilt an
   dieser Grenze der Vorschlag der Regeln.
4. Eine Mieterhöhung wird ihrem Vertrag zugeordnet, über die Zuordnung aus
   ADR 0226 und nicht neu erfunden.
5. Zusammengefügt wird, wenn **alle** Blätter einer Station gelesen sind.
   Bestätigte Dokumente und von Hand getrennte Blätter bleiben unberührt
   (ADR 0218).
6. Aufgerufen wird über das vorhandene SDK von Mistral (ADR 0036), ein
   Textmodell, keine neue Abhängigkeit; Aufrufe und Fassung werden festgehalten
   wie in ADR 0265. Fällt das Modell aus, gilt der Vorschlag der Regeln, und
   nichts bricht ab.
7. Fehlende Seiten werden gemeldet, ohne zu sperren: aus „Seite x von y“ und
   aus fortlaufenden Seitennummern (1, 2, 3, 8, 9 → 4 bis 7).
8. (2026-10-05) Während des Lesens zeigt die Einrichtung einen Zähler, gelesen
   von insgesamt je Station, und wartet auf dieser Seite. Den Zähler liefert
   der Server.

Ein erster Bau ist am 2026-10-05 unabhängig durchgesehen worden. Belegt waren
unter anderem: drei Rechnungen verschiedener Nummer ließ die Prüfung als ein
Dokument durch; eine Zustimmungsseite (eingeordnet als `informationsblatt`)
und EG-Seiten ohne gelesene Lage ließen sich an den OG-Vertrag hängen; das
Neulesen lag mit Lesen und Modellaufruf in einer Anfrage, ein Abbruch begann
von vorn; ein zweiter Anstoß fügte noch einmal zusammen und kippte bei einem
Modellausfall das erste Ergebnis zurück, zwei verschränkte Anstöße konnten
einen Kreis ohne Kopf hinterlassen; ein ohne Prüfbildschirm übernommenes
Dokument war nicht geschützt; das Modell konnte Seite 3 zum Kopf machen.
Daraufhin hat Lasse am selben Tag festgelegt:

9. Weitere harte Grenzen: verschiedene Rechnungs- oder Belegnummern, dieselbe
   gedruckte Seitennummer zweimal, ein Zustimmungs- oder Erhöhungsblatt nie in
   einem Vertrag; dazu verschiedene Abrechnungsjahre derselben Art.
10. Die Reihenfolge eines gemischten Stapels: Fotos nach Aufnahmezeit, jede PDF
    zunächst für sich; der Dateiname mit fortlaufender Nummer als zusätzliches
    Signal.
11. Je Grenze zwischen zwei Blättern Signale mit Gewichten, an einer Stelle als
    Tabelle mit Fassung; Summe und Einzelsignale als Hinweis an das Modell,
    **das Modell entscheidet immer**; alles je Grenze festhalten, damit die
    Gewichte an echten Fällen verfeinert werden können.

Eine zweite Durchsicht am selben Tag hat belegt: zwei Anstöße am selben
Stapel konnten ein Blatt an ein angehängtes Blatt hängen und den Vermerk am
Kopf verlieren; dass noch nachzulesen war, stand nur in der Antwort des ersten
Anstoßes, und ein dauerhaft scheiterndes Nachlesen lief ohne Ende; ein Foto
ohne Aufnahmezeit galt als PDF; Rechnungs- und Kundennummer wurden
gegeneinander gehalten, ein Wirtschaftsplan als anderes Abrechnungsjahr; der
Kopf wurde erst nach der Prüfung nach Seiten geordnet; eine Station über 200
Blätter wurde gezählt, aber nur zum Teil eingesammelt. Lasse hat dazu
festgelegt:

12. (2026-10-05) Die harten Grenzen sind **nie überstimmbar** — auch nicht
    durch den Vorschlag der Regeln und nicht im Rückfall auf sie: Wohnung und
    Haus, Vertrag gegen Erhöhung oder Zustimmung, verschiedene Kennung gleicher
    Art, dieselbe gedruckte Seitennummer zweimal, verschiedene
    Abrechnungsjahre derselben Art.

Eine dritte Durchsicht hat danach belegt: ein Schreibfehler der Datenbank
zusammen mit einem zweiten Anstoß ließ über den Rückweg doch eine Kette
entstehen; und eine Vertragsseite mit Staffel- oder Anpassungsklausel, die der
erste Durchgang für sich als Mietanpassung liest, schnitt den Vertrag nach
Festlegung 12 auf, und der Rest wurde eine falsche Mieterhöhung — ohne Weg
zurück, denn Dokumente von Hand verbinden kann der Vermieter nicht. Lasse hat
dazu festgelegt:

13. (2026-10-05) Die Grenze Vertrag gegen Mieterhöhung gilt **unbedingt nur,
    wenn die Seite am Text ein Erhöhungsschreiben ist** (Brief mit
    Mieterhöhung oder Zustimmung, Anrede, Datum). Hängt die Seite sonst über
    „Seite x von y“ oder fortlaufende Paragraphen am Vertrag, gewinnt das,
    auch wenn die Einordnung sie allein als Mietanpassung liest.

## Entscheidung

**1. Wann, und nur einmal.** Zusammengefügt wird im selben Anstoß, der das
letzte noch nicht fertige Blatt einer Station liest
(`POST /api/belege/[id]/auslesen`). Fertig ist ein Blatt, dessen jüngste
Lesung fehlerfrei ist oder das als nicht in Frage kommend abgelehnt wurde; ein
gescheitertes Lesen ist nicht fertig, es wird wiederholt. Jeder Kopf trägt
danach den Vermerk `zusammengefuegt` (in `anschluss_grund`, wie
`von_hand_geloest`; keine Migration). Ein so vermerktes Dokument geht in kein
zweites Zusammenfügen ein, und beim Lesen hängt sich nichts mehr von selbst an
es. Ein zweiter Anstoß am selben Blatt fügt deshalb nichts noch einmal
zusammen, und ein Modellausfall dabei nimmt kein Ergebnis zurück. Blätter ohne
Station — außerhalb des geführten Uploads abgelegt — werden nicht
zusammengefügt; für sie bleibt es beim Verbinden während des Lesens
(ADR 0088).

**2. Was eingeht.** Alle Blätter der Station außer ganzen Dokumenten, an denen
eine Zeile etwas trägt, das der Vermieter getan oder die Software für ihn
übernommen hat (`traegtNutzerzustand`): bestätigt (ADR 0218, Entscheidung 7),
ohne Prüfbildschirm übernommen (ADR 0206), Art bestätigt (ADR 0234), von Hand
abgespalten (ADR 0218, Entscheidung 9), schon zusammengefügt, ein Entwurf, eine
Notiz, eine Zahlungsangabe, Antworten auf Hinweise, früherer Vertrag,
zurückgeholt, ein Name von Hand (ADR 0277). Abgelehnte Blätter gehen nicht
ein; Blätter ohne gelesenen Text bleiben je ein Dokument für sich.

**3. Die Reihenfolge des Stapels.** Festlegung von Lasse vom 2026-10-05; sie
ändert ADR 0088 an der Stelle „eine Uhr für den Stapel“ (dort Offene Punkte,
2026-09-18). **Gemischt** ist ein Stapel aus Fotos und PDF, und eine PDF
erkennt die Software an der Endung ihres abgelegten Pfades, sonst ihres
Dateinamens — nicht an einer fehlenden Aufnahmezeit. Ohne PDF oder nur aus PDF
gilt die eine Uhr aus ADR 0088: tragen alle Blätter eine Aufnahmezeit, gilt
sie, sonst für alle die Ablagezeit; ein Foto ohne Aufnahmezeit
(Bildschirmfoto, umgewandeltes HEIC) lässt den Fotostapel also wie bisher nach
der Ablagezeit ordnen. Gemischt kommen die Fotos nach dieser einen Uhr und
dahinter die PDF nach ihrer Ablagezeit, und **jede PDF steht zunächst für
sich**: sie sucht beim Lesen und in den Regeln keinen Anschluss und ist für
kein Blatt ein Kandidat. Das Modell darf sie verbinden. Zwei Uhren werden nie
verglichen. Der Dateiname mit fortlaufender Nummer ist
ein zusätzliches Signal (Punkt 5), keine Ordnung.

**4. Erst die Regeln.** `regelvorschlag()` spielt das Verbinden aus ADR 0088,
ADR 0115 und ADR 0218 über den ganzen Stapel in dieser Reihenfolge nach:
dieselben Urteile (`gehoertDazu`, über `urteileAnschluss`, den aus
`sucheAnschluss` herausgezogenen Kern), dieselbe Suche über die offenen
Dokumente, dasselbe Umhängen nach vorn (`ordneUm`) — nur ohne Datenbank und
mit allen Blättern gelesen. Das Ergebnis ist der Vorschlag der Regeln, je
Dokument mit dem Grund jedes Anschlusses.

**5. Signale mit Gewicht je Grenze.** Festlegung von Lasse vom 2026-10-05. Für
jede Grenze zwischen zwei aufeinanderfolgenden Blättern entsteht eine Liste von
Signalen — Name, Richtung, Gewicht, Wert — und ihre Summe
(`lib/beleg/grenzsignale.ts`). Die Gewichte stehen an einer Stelle als
benannte Tabelle mit Fassung (`GEWICHTE`, `GEWICHTE_FASSUNG`). **Es sind
Startwerte, geschätzt**, im Betrieb zu verfeinern:

| Signal | Gewicht |
|---|---|
| „Seite n von y“ passt zur vorigen | +5 |
| „Seite 1 von …“ (Neuanfang) | −5 |
| anderes „von y“ | −4 |
| gleiche Rechnungs- oder Belegnummer | +4 |
| Paragraphenfolge läuft weiter | +3 |
| Satzabbruch läuft weiter | +3 |
| Anrede oder Briefkopf oben auf dem Blatt | −3 |
| Briefschluss, Anfang davor | +2 |
| Seitennummer ohne „von“ läuft weiter | +2 |
| anderes Datum im Briefkopf | −2 |
| gleiche Fußzeile oder gleicher Vordruck | +1 |
| dieselben Mieter genannt | +1 |
| Dateinummer läuft weiter (IMG_n → n+1) | +1 |
| Lücke in der Dateinummer | −1 |
| Aufnahmepause über 60 Sekunden | −1 |
| Aufnahmeabstand unter 10 Sekunden | 0, nur mitgeschrieben |
| zwei PDF kurz nacheinander abgelegt | 0, nur mitgeschrieben |

Summe und Einzelsignale gehen **als Hinweis** an das Modell. **Das Modell
entscheidet immer**; keine Summe geht an ihm vorbei (Lasse: „Die Regel, dass
zwei Signale reichen, um an der KI vorbeizugehen, bauen wir nicht“). Fällt es
aus, gilt der Vorschlag der Regeln, nicht die Summe. Innerhalb eines Dokuments
gilt die gedruckte Seitenzahl vor der Aufnahmezeit.

**6. Dann das Modell.** Ein Aufruf je Station an ein Textmodell von Mistral,
über `lib/server/modell.ts` (ADR 0036). Es bekommt je Blatt eine Kennung, den
Dateinamen, die Art aus der Einordnung, die gedruckte Seitenangabe oder
Seitennummer, Wohnung, Parteien und Datum aus der Lesung und den gelesenen
Text, begrenzt auf Anfang und Ende einer langen Seite; dazu den Vorschlag der
Regeln mit seinen Gründen und je Grenze die Signale, ihre Summe und die harten
Grenzen. Keine Bilder. Höchstens 60 Blätter und 200 000 Zeichen; darüber gilt
der Vorschlag der Regeln, und der Vermerk sagt warum. Die Anweisung sagt ihm:
was die Regeln verbinden, spricht dafür, dass es zusammengehört; gemeinsam
hochgeladen heißt nicht zusammengehörig; was nie zusammengehört; eine
Mieterhöhung ist ein eigenes Dokument; im Zweifel getrennt. Es antwortet mit
Dokumenten, je Dokument die Kennungen seiner Blätter, in einer festen
JSON-Form. Es ordnet zu und rechnet nichts (Regel 3).

**7. Die Antwort wird geprüft.** Nennt sie nicht jede Kennung genau einmal oder
eine unbekannte, gilt der Vorschlag der Regeln ganz. Vorher werden die
Blätter jedes Dokuments nach ihrer gedruckten Seitenzahl geordnet, wo sie eine
tragen (`ordneNachSeiten`): geprüft wird gegen den richtigen Kopf. Danach je
Dokument die **harten Grenzen** — kein Gewicht, und **nie überstimmbar**
(Festlegung 12): sie gelten gegen das Modell, gegen den Vorschlag der Regeln
und im Rückfall auf die Regeln, am Ergebnis:

- verschiedene Wohnungen (Lage nach `zerlegeLage`/`vereinbareLage`, ADR 0213,
  oder Wohnungsnummer nach `wohnungskennung`, ADR 0098); verschiedene Häuser
  oder ein zugeordnetes Blatt neben einem ohne Haus;
- ein Zustimmungs- oder Erhöhungsblatt neben einem Mietvertrag, **an seinem
  Text erkannt** (`istErhoehungsblatt`), gleich wie eingeordnet (Festlegung
  13); die Einordnung allein reicht dafür nicht;
- verschiedene Nummern **derselben Art**: Rechnungs- gegen Rechnungsnummer,
  Beleg- gegen Belegnummer, Kunden- gegen Kundennummer. Eine
  Fortsetzungsseite, die nur die Kundennummer wiederholt, widerspricht der
  Rechnungsnummer der ersten Seite nicht;
- dieselbe gedruckte Seitenzahl zweimal;
- dieselbe Art aus verschiedenen Abrechnungsjahren. Ein Wirtschaftsplan nennt
  kein Abrechnungsjahr: er liegt der Abrechnung des Vorjahres bei.

Nur **gegen das Modell, nicht gegen die Regeln** gilt die Art: ein Blatt einer
Art, die das Dokument seines ersten Blattes nicht fortsetzt
(`artenVertraeglich`) — haben die Regeln die beiden selbst verbunden, trägt
eine gedruckte Seitenangabe oder dieselbe Kennung, und die schlägt die Art
(ADR 0218). In einem Mietvertrag gilt sie auch nicht für ein Blatt, das sein
Blatt davor über „Seite x von y“ oder fortlaufende Paragraphen fortsetzt
(Festlegung 13): eine Vertragsseite, die die Einordnung allein als
Mietanpassung liest, bleibt im Vertrag.

Verstößt ein Dokument, gilt **an dieser Grenze** der Vorschlag der Regeln: es
wird so wenig wie nötig geschnitten, und zwar zwischen zwei Blättern, die auch
die Regeln getrennt haben, so dicht wie möglich vor dem Blatt, an dem der
Verstoß entsteht; haben die Regeln dort alles verbunden, unmittelbar davor.
Jedes Stück wird danach erneut geprüft. Braucht ein Dokument mehr als einen
Schnitt, ist dem Modell an ihm nicht zu trauen: dann gilt für seine Blätter der
Vorschlag der Regeln. Am Ende wird jedes Dokument, auch eines der Regeln, noch
einmal an allen harten Grenzen geschnitten (`schneideAnHartenGrenzen`) und
nach seinen gedruckten Seitenzahlen geordnet; die Blätter ohne Zahl bleiben,
wo das Modell sie hinstellt. Der Kopf ist damit die niedrigste gedruckte
Seite.

**8. Fällt das Modell aus, gilt der Vorschlag der Regeln**, an allen harten
Grenzen geschnitten. Kein Schlüssel, eine Absage des Anbieters, eine
Zeitüberschreitung (60 Sekunden **je Versuch**, höchstens zwei Versuche), eine
Antwort, die sich nicht lesen lässt: das Lesen bleibt gelungen, und der Grund
steht im Vermerk.

**9. Angewendet wird bedingt, ohne Kette, und ohne Neulesen in derselben
Anfrage.** Die Blätter werden in der Reihenfolge aus ADR 0218, Entscheidung 6,
umgeschrieben: zuerst jeder künftige Kopf, dann jedes Blatt, das schon
angehängt war, zuletzt die bisherigen Köpfe. Jede Zeile wird nur geschrieben,
wenn sie noch so steht, wie sie gelesen wurde; steht sie schon so, wie sie
stehen soll, hat ein zweiter Anstoß mit derselben Antwort sie geschrieben, und
das gilt. Steht sie anders, war ein zweiter Anstoß mit einer anderen Antwort
schneller: dann wird die Station neu gelesen, und eine weitere Runde legt die
Dokumente dieser Entscheidung ohne die Blätter, die inzwischen an einem fremden
Kopf hängen. **Dabei wird nichts zurückgenommen** — zweite Durchsicht: der
Rückweg setzte eine Zeile zurück, auf die der andere Anstoß schon gebaut hatte,
und hinterließ eine Kette, und gaben beide auf, trug kein Kopf den Vermerk.
Zuletzt wird jedes Dokument, dessen Kopf dieser Anstoß gelegt hat, an dem, was
jetzt dort hängt, noch einmal gegen die harten Grenzen gehalten und lückenlos
nummeriert: zwei Anstöße mit verschiedenen Antworten können denselben Kopf
gelten lassen. So bleibt keine Kette und kein Kreis, und **am Ende trägt jeder
Kopf den Vermerk**. Auch nach einem Fehler der Datenbank wird nicht
zurückgeschrieben (dritte Durchsicht): der Rückweg prüfte vor dem Schreiben,
ob er eine Kette baut, und ein zweiter Anstoß konnte genau dazwischen
schreiben. Was geschrieben ist, bleibt; jeder Zwischenstand der Schreibfolge
ist ohne Kette. Der nächste Leseanstoß an einem Blatt der Station **setzt
fort**: ist ein Zusammenfügen begonnen (ein Kopf trägt den Vermerk) und liegt
noch ein Dokument außerhalb, oder trägt ein vermerkter Kopf nicht lückenlos
die Seiten 2 bis n, geht beides noch einmal ein, und die Seiten werden neu
durchnummeriert.
Der Anschlussgrund eines Blattes ist der Grund der Regeln, wo sie dieses Blatt
mit dem davor verbunden haben, sonst `sprachmodell`. Ohne Modell wird danach
gerichtet, was ohne Modell geht: die vereinigte Lesung eines Dokuments, dessen
Blätter alle schon mit seinem Fragebogen gelesen sind; die eigene Lesung eines
Blattes, das allein bleibt; `nur-eingeordnet` für eines, dessen Art keinen
Fragebogen hat. **Neu gelesen wird erst in eigenen Anstößen**
(`leseNachDemZusammenfuegen`): je Anstoß höchstens drei Blätter, nur der zweite
Durchgang (ADR 0234), und jede Lesung wird sofort abgelegt — bricht ein Anstoß
ab, setzt der nächste dort fort. Was beim ersten Anstoß an den Lesungen
scheiterte, setzt jeder spätere nach. Was offen ist, bestimmt eine reine
Funktion (`nachlesestand`), dieselbe für das Nachlesen und den Zähler (Punkt
12). **Scheitert das Neulesen eines Blattes**, steht das als Lesung mit Fehler
an ihm (`Nachlesen gescheitert: …`); nach drei solchen Versuchen wird es nicht
mehr nachgelesen, seine erste Lesung gilt wieder, und das Dokument wird fertig,
mit dem Hinweis `nicht_nachgelesen`. Ein gescheitertes Nachlesen nimmt einem
Blatt nicht, dass es gelesen ist. Die Antwort des Zusammenfügens nennt die
nachzulesenden Dokumente (`nachzulesen`), die des Nachlesens, wie viele Blätter
noch fehlen (`noch_nachzulesen`); **eine Leseantwort ohne `noch_nachzulesen`
heißt: an diesem Dokument ist nichts mehr nachzulesen.**

**9a. Höchstens 200 Blätter je Station.** Hat eine Station mehr, wird sie nicht
zusammengefügt: die Dokumente bleiben, wie das Lesen sie hinterlassen hat, die
Antwort sagt `zu_gross`, der Vermerk ebenso, und der Zähler nennt es. Gezählt
und eingesammelt wird damit dasselbe; vorher wurden die ersten 200 eingesammelt
und alle gezählt.

**10. Die Mieterhöhung kommt nicht in den Vertrag.** Sie bleibt ein eigenes
Dokument (harte Grenzen), und zu ihrem Vertrag findet sie über die Zuordnung
aus ADR 0226, die der Vertragsvorschlag schon heute macht.

**11. Fehlende Seiten sind ein Hinweis.** An der Lesung eines Dokuments steht
ein leichter Befund (`blatt_unvollstaendig`), wenn Seiten fehlen: nach „Seite x
von y“ jede Zahl bis y, die kein Blatt trägt; nach fortlaufenden Seitennummern
jede Lücke. Eine einzelne Zahl am Rand gilt nur als Seitennummer, wenn keine
Nachbarzeile sie als Menge, Betrag oder Paragraphennummer ausweist. Er sperrt
nichts.

**12. Der Zähler.** `GET /api/einrichtung/upload/lesestand` nennt je Station,
wie viele Blätter dort liegen, wie viele gelesen, gescheitert und noch offen
sind, ob die Station zusammengefügt ist, und — aus dem Stand der Datenbank,
nicht aus der Antwort eines Anstoßes — welche zusammengefügten Dokumente noch
nachzulesen sind (`nachzulesen`, `noch_nachzulesen`), wie viele Blätter
aufgegeben sind (`nicht_nachgelesen`), ob die Station zu groß ist
(`zu_gross`) und ob die Einrichtung weitergehen kann (`fertig`).
Zusammengefügt ist eine Station erst, wenn nichts mehr nachzulesen ist.

**13. Festgehalten wird jedes Zusammenfügen** im Protokoll (ADR 0068) als
`stapel.zusammengefuegt`: Station, Zahl der Blätter, Vorschlag der Regeln,
Vorschlag des Modells, Ergebnis — als Kennungen, ohne Text —, die Verstöße,
woher das Ergebnis kommt, und **je Grenze** jedes Signal mit Name, Richtung,
Gewicht und Wert, die Summe, die harten Grenzen und was Regeln, Modell und
Ergebnis dort sagen; dazu die Fassung der Gewichte, der Aufruf mit Dauer,
Versuchen, Zustand, Fehler und Verbrauch und die Fassung des Modells:
angefragtes und antwortendes Modell, Endpunkt, Prüfsummen von Anweisung und
Antwortform, Code-Stand (ADR 0265). Eine spätere Korrektur von Hand lässt sich
über die Kennungen der beiden Blätter danebenlegen: das Aufteilen vermerkt
sich schon heute je Datei (`beleg.abgespalten`, ADR 0218).

**Weiter gilt aus ADR 0058**, unverändert:

- **Die Seitenangabe wird nur mit dem Wort davor gelesen** („Seite 2 von 3“,
  „Blatt 1/4“, „Page 3 of 5“), ebenso die wiederholte Rechnungsnummer.
- **Der Aufnahmeabstand trennt nicht.** Er ist ein Signal ohne oder mit
  kleinem Gewicht (Punkt 5) und entscheidet nie.
- **Im Zweifel wird getrennt** — für die Regeln wie bisher, und als Anweisung
  an das Modell.
- **Was die Gruppierung liefert, ist ein Vorschlag.** Aus ihr entsteht keine
  Kostenzeile ohne Bestätigung.
- **Der Lieferant zweier aufeinanderfolgender Blätter verbindet sie nicht**
  (dort verworfene Alternative): zwei Rechnungen desselben Handwerkers bleiben
  zwei. Das Modell sieht die Parteien, aber die harte Grenze der verschiedenen
  Rechnungsnummern hält genau diesen Fall.

**Nicht mehr gilt aus ADR 0058**: „Die Reihenfolge der Eingabe wird übernommen
und nicht umsortiert.“ Schon ADR 0115 hat die gedruckte Seitenangabe den Platz
bestimmen lassen; hier ordnen Punkt 3 den Stapel und Punkt 7 jedes Dokument
nach seinen gedruckten Seitenzahlen.

## Begründung

**Warum doch ein Modell.** Die Regeln verbinden, was ein Dokument über sich
selbst sagt: eine Seitenangabe, eine Nummer, einen Satz, der weiterläuft. Zwei
der fünf Dokumente im Prüffall sagen das nicht. Ein Mensch erkennt sie trotzdem
— an Vordruck, Parteien, Wohnung und Seitennummern — und genau das kann ein
Sprachmodell am gelesenen Text auch. Lasse hat es entschieden; die
Fehlerrichtung, die ADR 0058 fürchtet, ist durch die Punkte unten begrenzt.

**Warum die Messung aus ADR 0058 hier nicht entscheidet — und was sie trotzdem
sagt.** ADR 0058 stützt sich auf arXiv:2408.11981. Dort zerlegt ein Modell
einen Strom von Seiten ohne jede Vorgabe, und auch dort bekommt es den Text der
Texterkennung und nicht die Bilder; der Unterschied zum Prüffall ist also nicht
Text gegen Bild. Er liegt woanders:

- Das Modell zerlegt nicht aus dem Nichts. Es bekommt einen Vorschlag, der dort
  trägt, wo er etwas sagt — die zehn Seiten des OG-Vertrags mit „Seite x von
  11“ —, und zu jedem Blatt die Angaben, die schon gelesen sind.
- Die Stapel sind klein: eine Station, ein Ordner, um die zwanzig Blätter.
- Seine Antwort wird geprüft, und die gefährliche Fehlerrichtung — Blätter
  verschiedener Wohnungen oder ein Schreiben im Vertrag — kann sie nicht
  erreichen; dort gilt, was die Regeln sagen.
- Fällt es aus oder antwortet Unbrauchbares, ist das Ergebnis dasselbe wie
  ohne Modell.

**Ob es hier besser trennt als die Regeln, ist damit nicht gemessen.** Es ist
eine begründete Erwartung, und die Messung steht unter Offene Punkte.

**Warum erst, wenn alle Blätter gelesen sind.** Während des Lesens kennt ein
Blatt nur die Blätter vor sich, und auch die nur, wenn sie schon gelesen sind.
Ob Seite 8 zu Seite 3 gehört, entscheidet sich an dem, was dazwischen fehlt,
und das ist erst am ganzen Stapel zu sehen. Und die Reihenfolge der Ablage ist
nicht die der Blätter.

**Warum der Vorschlag der Regeln ein Zeichen für das Zusammengehören ist und
kein Zeichen gegen das Verbinden.** So hat Lasse es festgelegt, und es folgt
aus den Regeln selbst: sie verbinden nur an Merkmalen, die selten zufällig
zutreffen, und trennen im Zweifel. Wo sie verbinden, haben sie meist recht;
wo sie trennen, wissen sie es oft nur nicht besser.

**Warum unverträgliche Arten eine zweite harte Grenze sind.** Festgelegt war
nur die Grenze der Wohnungen. Aber der wahrscheinlichste Fehler des Modells im
Prüffall liegt in derselben Wohnung: die Mieterhöhung des OG hinter seinem
Vertrag, mit demselben Mieter und derselben Lage. Dann verschwände sie im
Vertrag, und die Zuordnung aus ADR 0226 fände sie nie. ADR 0218 hat genau
dieses Paar als nie verträglich festgelegt, nachdem es am 2026-09-29 zwei
fremde Dokumente verbunden hatte. Die Grenze erfindet nichts, sie wendet eine
bestehende Regel auf die Antwort des Modells an — und ihr schlimmster Fall ist
wieder der Vorschlag der Regeln.

**Warum bei einem Verstoß einmal geschnitten wird und nicht die ganze Antwort
verworfen.** Ein Verstoß in einem Dokument sagt nichts über die übrigen, und
innerhalb des Dokuments sagt er etwas über eine Stelle. Ein Schnitt an jeder
Grenze der Regeln — so stand es im ersten Entwurf — zerlegte am Prüffall einen
zehnseitigen Vertrag in zehn Blätter, nur weil das Modell die Mieterhöhung
davorgestellt hatte: in der Reihenfolge der Ablage hatten die Regeln den
Vertrag gar nicht verbunden. Mehr als ein nötiger Schnitt dagegen heißt, dass
das Modell das Dokument als Ganzes verfehlt hat; „alles ein Dokument“ wäre
sonst an wenigen Stellen geschnitten worden und hätte Seiten zweier Verträge
ohne gelesene Lage beieinander gelassen.

**Warum ADR 0058 ersetzt wird und ADR 0088 und ADR 0218 nicht.** Der Satz, auf
dem ADR 0058 steht — „Kein Modell wird gefragt“ —, gilt nicht mehr; was daneben
weiter gilt, steht oben. ADR 0088 und ADR 0218 entscheiden, wie ein Blatt beim
Lesen anschließt und was dabei geschützt ist. Das bleibt unverändert: es ist
die erste Stufe, es bestimmt, mit welchem Fragebogen ein Blatt zuerst gelesen
wird, und es ist das Einzige, was für Blätter ohne Station gilt. Diese
Entscheidung legt eine zweite Stufe dahinter.

**Warum die Summe das Modell nie umgeht.** So hat Lasse es festgelegt. Die
Gewichte sind geschätzt, und eine Abkürzung „zwei Signale reichen“ würde gerade
dort entscheiden, wo niemand gemessen hat. Als Hinweis an das Modell schaden
falsche Gewichte wenig, und festgehalten je Grenze lassen sie sich an echten
Fällen berichtigen.

**Warum jede PDF in einem gemischten Stapel zunächst für sich steht.** Eine PDF
hat keine Aufnahmezeit; nach der Ablagezeit zwischen Fotos gestellt, die nach
ihrer Aufnahmezeit geordnet sind, stünde sie an einer zufälligen Stelle, und
mit der einen Uhr für alle lagen im Lauf zwei fremde Blätter zwischen Seite 1
und Seite 2 eines Vertrags. Eine PDF ist meist ein ganzes Dokument; gehört sie
doch zu einem anderen, sieht das Modell es am Text.

**Warum nur einmal zusammengefügt wird.** Ein Ergebnis, das ein späterer Anstoß
umwerfen kann, ist keines: ein Modellausfall beim zweiten Mal kippte das erste
Ergebnis auf den Vorschlag der Regeln zurück. Der Vermerk am Kopf macht das
Ergebnis endgültig, bis der Vermieter es von Hand aufteilt.

**Warum zwei gleichzeitige Anstöße vorwärts schreiben und nicht zurück.** Ohne
Transaktion und ohne Sperre (keine Datenbankfunktion, ADR 0005; keine weitere
Migration) gibt es nur die bedingte Zeile. Der erste Bau schrieb bei einem
Konflikt zurück und gab auf. Die zweite Durchsicht hat belegt, dass das zweimal
falsch ist: der Rückweg setzte eine Zeile zurück, die der andere Anstoß
geschrieben hatte, und baute eine Kette; und gaben beide auf, blieb die Station
ohne Vermerk. Vorwärts gilt: jede geschriebene Zeile liegt in einem Dokument,
dessen Kopf den Vermerk trägt, und kein Anstoß nimmt dem anderen etwas weg.
Zwei Anstöße mit derselben Antwort — der wahrscheinliche Fall, eine
Wiederholung nach einer Zeitüberschreitung — schreiben dasselbe und stören
sich nicht. Mit verschiedenen Antworten entsteht eine Mischung beider, die die
harten Grenzen hält; geprüft am Nachbau mit 400 zufälligen Verschränkungen.
Scheitert dabei ein Schreiben an der Datenbank, bleibt der halbe Stand ohne
Kette stehen, und der nächste Anstoß vollendet ihn; geprüft am Minimalfall der
dritten Durchsicht (4536 Kombinationen) und an 600 Zufallsläufen mit
Fehlern.

**Warum das Neulesen nicht in derselben Anfrage liegt.** Lesen des letzten
Blattes, Modellaufruf und ein Dutzend Aufrufe der Texterkennung passen in keine
Anfrage, und ein Abbruch mitten darin begann von vorn. In eigenen Anstößen,
jede Lesung sofort abgelegt, kostet ein Abbruch höchstens das eine Blatt.

**Warum ein Textmodell und kein zweiter Aufruf der Texterkennung.** Der Text
ist gelesen und liegt an jeder Lesung. Ein Textmodell bekommt ihn in einem
Aufruf für den ganzen Stapel; die Bilder noch einmal zu schicken, kostete das
Vielfache und brächte nichts, was nicht schon gelesen ist.

**Warum neu gelesen wird, statt die vorhandenen Lesungen zu vereinigen.** Ein
Blatt wird mit dem Fragebogen seines Dokuments gelesen (ADR 0088): Seite 8
eines Mietvertrags, allein mit dem Fragebogen eines Schreibens gelesen, trägt
keine Kaution, und eine Mieterhöhung, als Seite eines Vertrags gelesen, trägt
keine neue Miete. Neu gelesen werden nur die Blätter, deren Dokument sich
geändert hat und deren Lesung nicht passt; im Prüffall wenige.

**Warum das Protokoll und keine eigene Tabelle.** Ein Zusammenfügen betrifft
eine Station und nicht eine Lesung, und ADR 0265 hält, was eine Station
betrifft, schon heute im Protokoll fest. Eine Tabelle bräuchte eine Migration
mit Zugriffsregel und Isolationstest für eine Auskunft, die nur gelesen wird,
wenn ein Lauf ausgewertet wird. Gesteuert wird über das Protokoll nichts
(ADR 0068).

## Verworfene Alternativen

**Das Modell nur an den Grenzen fragen, an denen die Regeln unsicher sind.**
So stand es im Vorschlag zu Issue #652. Verworfen von Lasse am 2026-10-05:
das Modell soll alles sehen, und der Vorschlag der Regeln geht als Zeichen
mit. Wo die Regeln „unsicher“ sind, sagen sie ohnehin nicht.

**Bei den Regeln bleiben (ADR 0058).** Sie verbinden nur, was ein Dokument
über sich selbst sagt, und sehen den Stapel in der Reihenfolge der Ablage,
siehe Kontext. Lasse hat entschieden, dass das nicht reicht.

**Die Bilder an ein Modell mit Bildverständnis.** Kostet das Vielfache, schickt
die Unterlagen ein zweites Mal hinaus und bringt nichts, was die Lesung nicht
schon hat. Lasse hat es ausgeschlossen.

**Das Modell beim Lesen fragen, Blatt für Blatt.** Es sähe nur die Blätter vor
dem aktuellen, genau wie die Regeln, und kostete einen Aufruf je Blatt.

**Beim Abschicken der Station zusammenfügen.** Dann ist noch nichts gelesen
(ADR 0088, Begründung).

**Die ganze Antwort verwerfen, sobald ein Dokument gegen eine Grenze
verstößt.** Siehe Begründung.

**Ein Dokument mit Verstoß an allen Grenzen der Regeln schneiden.** Der erste
Entwurf. Siehe Begründung; an der Probe gemessen und verworfen.

**Nur die Wohnung als harte Grenze**, wie festgelegt. Siehe Begründung; die
Art kommt aus ADR 0218 dazu.

**Zwei Signale reichen, und das Modell wird nicht gefragt.** Verworfen von
Lasse am 2026-10-05; siehe Begründung.

**Neu lesen in der Anfrage, die zusammenfügt.** Der erste Bau. Siehe
Begründung.

**Bei einem Konflikt zurückschreiben und aufgeben.** Der erste Bau; siehe
Begründung.

**Nach einem Fehler der Datenbank bedingt zurückschreiben.** Der zweite Bau.
Die Prüfung, ob der Rückweg eine Kette baut, und das Zurückschreiben sind zwei
Schritte; ein zweiter Anstoß dazwischen ergab im Minimalfall der dritten
Durchsicht eine Kette. Vorwärts und fortgesetzt gibt es dieses Fenster nicht.

**Vertrag und Mietanpassung nach der Einordnung immer trennen.** Der zweite
Bau, nach Festlegung 12. Eine Vertragsseite mit Anpassungsklausel schnitt den
Vertrag auf, und der Rest wurde eine Mieterhöhung; ersetzt durch Festlegung
13.

**Eine Sperre über eine Spalte** (wer zusammenfügt, trägt sich an der Station
ein). Bräuchte eine weitere Migration und bliebe nach einem Abbruch stehen.

**Eine Sperre über das Protokoll** („schon zusammengefügt“ als Vermerk dort
nachschlagen). Das Protokoll steuert nichts (ADR 0068); der Vermerk am Kopf
steht an der Zeile, die geschrieben wird, und wird mit ihr bedingt geschrieben.

**Den Nutzerzustand eines Kopfes beim Zusammenfügen mitnehmen** — Entwurf,
Antworten, Haus auf den neuen Kopf übertragen. Jede dieser Angaben hat ihre
eigenen Regeln (ADR 0255, 0256, die Datei folgt dem Haus); ein Dokument, an dem
der Vermieter schon gearbeitet hat, bleibt stattdessen, wie es ist.

**Die Anschrift als harte Grenze.** Auf einer späteren Vertragsseite steht
oft eine fremde Anschrift — die des Bürgen, die des Verwalters —, und eine
Grenze daran schnitte echte Seiten ab. Nicht gemessen; siehe Offene Punkte.

**Den Stand des Zusammenfügens in einer Spalte oder Tabelle führen.** Siehe
Begründung zum Protokoll.

## Folgen

2026-10-05: `lib/beleg/zusammenfuegen.ts` ist neu und rein: der Regelvorschlag,
die Reihenfolge des Stapels (`ordneStapel`), die Grenzen mit ihren Signalen,
die Eingabe an das Modell, die Prüfung seiner Antwort, die harten Grenzen, die
Ordnung nach gedruckten Seitenzahlen, fehlende Seiten und was geschützt ist.
`lib/beleg/grenzsignale.ts` ist neu und rein: die Gewichtstabelle mit Fassung,
die Signale je Grenze und die Seitennummern ohne „von“.
`lib/server/zusammenfuegen.ts` holt, was dafür aus der Datenbank kommt, ruft
das Modell, schreibt bedingt und liest in eigenen Anstößen nach.
`lib/server/modell.ts` bekommt den Aufruf an das Textmodell neben dem an die
Texterkennung; es bleibt die eine Stelle, an der ein Modell gerufen wird
(ADR 0036). Das Textmodell ist `mistral-medium-latest`, Temperatur 0, 60
Sekunden je Versuch, höchstens zwei Versuche; welche Fassung antwortet, steht
im Vermerk. Die Route `POST /api/belege/[id]/auslesen` liest zuerst nach
(`leseNachDemZusammenfuegen`), sonst wie bisher, und fügt danach zusammen
(`fuegeZusammenNachDemLesen`); sie setzt `maxDuration` auf 300 Sekunden.
`urteileAnschluss` ist der aus `sucheAnschluss` herausgezogene Kern des
Urteils, um den Vermerk `zusammengefuegt` und die PDF für sich ergänzt;
`ordneUm` ist nach `lib/beleg/zusammenfuegen.ts` gezogen, unverändert;
`ordneBlaetter` ordnet nach `ordneStapel`. `gruppierung.ts` gibt ihre
Einzelmerkmale als `MERKMALE` heraus. Neue Route
`GET /api/einrichtung/upload/lesestand`, neue Handlung `stapel.zusammengefuegt`,
neue Werte in `anschluss_grund`: `sprachmodell` an angehängten Blättern,
`zusammengefuegt` am Kopf (die Spalte ist Text ohne Prüfregel, Migration 0034;
keine Migration).

2026-10-05: **Probe am Prüffall**, ohne Modellaufruf und ohne Namen
(`pruefung/probe.ts` und `probe2.ts` im Arbeitsordner der Einreichung, nicht im
Repository). Echt sind die 19 Dateien, ihre Namen und ihre Ablagezeiten;
**nachgebaut** sind alle Seitentexte — im Lauf ist nur eines der Blätter
gelesen worden, und keine dieser Lesungen ist gesichert —, abgeschrieben aus
den Ansichten und verkürzt auf das, woran die Regeln hängen, dazu die
Einordnung je Blatt und die gelesene Lage; die Aufnahmezeiten sind gesetzt
(die 17 Fotos tragen eine, aufsteigend in der Folge ihrer Dateinamen), nicht
gelesen. Die Antworten des Modells sind erfunden.

| | Dokumente | richtig von 5 |
|---|---|---|
| Regeln, eine Uhr (Ablagezeit für alle, wie bis zum 2026-10-05) | 16 | 2 |
| Regeln, Reihenfolge nach Punkt 3 | 6 | 4 (EG in 1–3 und 8–9) |
| Modell erfunden: der Sollwert | 5 | 5 |
| Modell erfunden: OG-Erhöhung im OG-Vertrag | 5 | 5 (`zustimmung`, `art`, ein Schnitt) |
| Modell erfunden: EG-Seiten 8 und 9 am OG-Vertrag | 6 | 4 (`seite_doppelt`) |
| Modell erfunden: Zustimmungsseite im OG-Vertrag | 6 | 4 (`zustimmung`) |
| Modell erfunden: EG-Seiten 2 und 3 am OG-Vertrag | 6 | 4 (`seite_doppelt`) |
| Modell erfunden: OG-Vertrag mit Seite 5 zuerst | 5 | 5 (nach Seitenzahl geordnet) |
| Modell erfunden: alles ein Dokument | 6 | 4 (mehr als ein Schnitt, Regeln) |
| Modell erfunden: ein Blatt vergessen | 6 | 4 (abgelehnt, Regeln) |

In keinem Fall stehen danach Blätter zweier Verträge, ein Vertrag mit seiner
Erhöhung oder eine Zustimmungsseite in einem Vertrag beieinander. Die Summe
der Gewichte ist an allen Grenzen innerhalb des OG-Vertrags +7 bis +9, an der
Grenze zwischen Zustimmungsseite und OG-Vertrag −4 (dazu hart), zwischen EG
Seite 3 und Seite 8 +1. Der Hinweis auf fehlende Seiten trifft beim OG-Vertrag
(Seite 11) und beim EG-Vertrag (Seiten 4 bis 7), nicht beim DG-Vertrag: dessen
Vordruck trägt nur Seitennummern 2 bis 10 ohne „von“, und dass eine elfte
fehlt, steht auf keinem Blatt.

2026-10-05: ADR 0058 geht auf `ersetzt`. Was von ihr weiter gilt, steht oben
unter „Weiter gilt“.

2026-10-05: Die Oberfläche baut Nico: „Wird gelesen und zusammengefügt“ mit
dem Zähler, die Einrichtung wartet auf dieser Seite, bis das Lesen des letzten
Blattes zurück ist, und erst dann kommt die Prüfseite; dazu der Hinweis auf
fehlende Seiten, der als Befund an der Lesung steht.

2026-10-05: Zweite Durchsicht eingearbeitet. Zwei Anstöße schreiben vorwärts
in Runden und nehmen nichts zurück; `stelleWiederHer` schreibt nur noch bedingt
zurück, auch für das Umhängen beim Lesen (ADR 0218). Der Zähler meldet aus der
Datenbank, was nachzulesen ist; ein dreimal gescheitertes Nachlesen wird
aufgegeben. Gemischt heißt Fotos und PDF, an der Endung erkannt. Die Kennung
wird nur gegen eine gleicher Art gehalten, der Wirtschaftsplan nennt kein
Abrechnungsjahr. Erst nach Seiten geordnet, dann geprüft. Alle harten Grenzen
gelten unbedingt, am Ergebnis (Festlegung 12). Über 200 Blätter je Station
wird nicht zusammengefügt. Probe am Prüffall danach unverändert: Regeln 6
Dokumente, 4 von 5 richtig; Sollwert 5 von 5; in keinem Fall ein verbotenes
Gemisch.

2026-10-05: Dritte Durchsicht eingearbeitet. Nach einem Schreibfehler wird
nicht mehr zurückgeschrieben; der nächste Leseanstoß setzt fort und nummeriert
die Seiten neu. Die Grenze Vertrag gegen Mieterhöhung gilt unbedingt nur für
ein Erhöhungsschreiben am Text (Festlegung 13). Probe am Prüffall unverändert:
Regeln 6 Dokumente, 4 von 5; Sollwert 5 von 5; die OG-Erhöhung bleibt
getrennt.

2026-10-05: Entscheidung und Code stehen in derselben Einreichung, entgegen
`ABLAUF.md` („Eine Einreichung mit einer Entscheidung enthält keinen Code“).
Das ist die Ausnahme, die Lasse für Einreichungen aus einem Testlauf
festgelegt hat.

2026-10-09: Punkt 8 (die Einrichtung wartet mit Zähler) ist in ADR 0326 überführt. Dort steht, was die Warteseite zeigt, was der Vermieter inzwischen tun kann und wann weitergeleitet wird; ADR 0168 ist damit ersetzt. Anlass: #652 war mit Verweis auf ADR 0168 geschlossen worden, ohne dass Punkt 8 gebaut war (Testlauf 2026-10-08).

2026-10-14: Ersetzt durch ADR 0362. Geändert ist nur der letzte Satz von
Punkt 1: auch Blätter ohne Station werden nach dem Lesen zusammengefügt, und
kein Blatt schließt beim Lesen an. Alles andere gilt dort unverändert weiter.

## Offene Punkte

2026-10-05: **Das Modell ist nicht gemessen.** Der Arbeitsbaum des Baus hatte
keinen Schlüssel, und in Tests wird kein Modell gerufen. Gemessen ist der
Vorschlag der Regeln am Prüffall und die Prüfung erfundener Antworten. Der
erste Lauf mit Schlüssel ist die Messung: am Prüffall dieses Laufs und an den
Stapeln vom 2026-09-29, Regeln gegen Modell, Dokument für Dokument gegen den
Sollwert.

2026-10-05: **Die Gewichte sind geschätzt** und im Betrieb zu verfeinern, an
den je Grenze festgehaltenen Signalen gegen das, was der Vermieter danach von
Hand trennt. Ein Weg, zwei Dokumente von Hand zu verbinden, fehlt weiterhin
(ADR 0088, Offene Punkte); bis dahin zeigt nur das Aufteilen, wo das Ergebnis
falsch war.

2026-10-05: **Es gibt kein Zusammenfügen von Hand.** Trennt das Zusammenfügen
zu viel, kann der Vermieter die Teile nicht wieder verbinden; nur aufteilen
(`POST /api/belege/[id]/aufteilen`). Als eigener Wunsch angelegt: #682.

2026-10-05: „Dasselbe Gerät“ steht in der Tabelle mit Gewicht 0 und wird nicht
mitgeschrieben: das Hochladen hält das Gerät aus EXIF nicht fest.

2026-10-05: **Ein zusammengefügtes Dokument nimmt nichts mehr von selbst auf.**
Wird eine fehlende Seite später nachgereicht, steht sie für sich; verbinden
kann der Vermieter sie heute nicht.

2026-10-05: Laufen zwei Anstöße mit verschiedenen Antworten gleichzeitig,
steht danach eine Mischung beider, an den harten Grenzen geschnitten. Welche
Antwort an welcher Zeile gilt, entscheidet die Reihenfolge der Schreibvorgänge.
Die Oberfläche liest der Reihe nach (ADR 0079); der wahrscheinliche Fall ist
eine Wiederholung mit derselben Antwort.

2026-10-05: Eine Vertragsseite, die die Einordnung für sich als Mietanpassung
liest, bleibt im Vertrag, wenn sie ihn über „Seite x von y“ oder fortlaufende
Paragraphen fortsetzt (Festlegung 13). Ohne beides — etwa ein Vordruck ohne
Seitenangabe, dessen Paragraphen nicht anschließen — gilt die Art gegen das
Modell, und die Seite wird abgetrennt. Beim Lesen verbinden die Regeln über
die Gliederung keine Seiten verschiedener Art (ADR 0218); im Rückfall auf die
Regeln bleibt eine solche Seite dann für sich. Nicht am Bestand gemessen.

2026-10-05: Ein Blatt, dessen Nachlesen dreimal scheitert, behält seine erste
Lesung, als Abschrift abgelegt; die Fehlversuche stehen als Lesungen mit Fehler
daneben. Ob drei die richtige Zahl ist, ist nicht gemessen.

2026-10-05: `maxDuration` ist auf 300 Sekunden gesetzt. Welche Obergrenze der
Tarif beim Hoster zulässt, ist nicht nachgesehen.

2026-10-05: Der fehlende Schluss eines Vordrucks ohne „von“ (DG-Vertrag,
Seite 11) wird nicht gemeldet. Das Modell könnte ihn sehen; gefragt wird es
danach nicht.

2026-10-05: Die harte Grenze „verschiedene Abrechnungsjahre“ liest das Jahr aus
der Lesung oder aus wenigen Wendungen im Text („Hausgeldabrechnung 2022“,
„Zeitraum 01.01.2022 – 31.12.2022“). Nicht am Bestand gemessen.
