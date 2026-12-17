---
id: 0362
titel: Auch Blätter ohne Station werden gleichzeitig gelesen und suchen beim Lesen keinen Anschluss; sind alle gelesen, fügt ein Sprachmodell sie zusammen wie eine Station, und vorher wird keines ohne Klick übernommen
status: entschieden
datum: 2026-10-14
bereich: fachlogik
betrifft:
  - lib/server/lesen.ts
  - lib/server/dokument.ts
  - lib/server/zusammenfuegen.ts
  - lib/server/rechnung-ohne-karte.ts
  - lib/server/belege.ts
  - lib/beleg/zusammenfuegen.ts
  - lib/beleg/grenzsignale.ts
  - lib/beleg/gruppierung.ts
  - lib/beleg/lesezustand.ts
  - lib/server/modell.ts
  - lib/server/upload.ts
  - lib/server/ungelesen.ts
  - lib/server/protokoll.ts
  - lib/vertrag.ts
  - app/api/belege/[id]/auslesen/route.ts
  - app/api/einrichtung/upload/abschluss/route.ts
  - app/api/einrichtung/upload/lesestand/route.ts
grundlage: []
verwandt: [0005, 0036, 0068, 0079, 0080, 0088, 0098, 0115, 0163, 0168, 0213, 0218, 0226, 0234, 0265, 0277, 0279, 0299, 0306, 0310, 0315, 0361]
ersetzt: [0278, 0311]
geprueft: entfaellt
---

## Kontext

Seit ADR 0278 und ADR 0311 gibt es zwei Wege, auf denen Blätter zu Dokumenten
werden:

- **Mit Station** (geführter Upload der Einrichtung): der Server liest bis zu
  vier Blätter zugleich, keines sucht beim Lesen einen Anschluss, und nach dem
  letzten Blatt fügt ein Sprachmodell den Stapel zusammen.
- **Ohne Station** (vor allem „Rechnung erfassen“): die Blätter werden der
  Reihe nach gelesen, und jedes sucht beim Lesen den Anschluss an ein schon
  gelesenes Blatt davor (ADR 0088). ADR 0311, Punkt 2, begründet das Nacheinander
  allein damit, dass es für diese Blätter kein Zusammenfügen gibt.

Am 2026-10-12 brauchten acht Dokumente auf diesem zweiten Weg gut sieben
Minuten (Issue #1035, Notiz 8: „kann man nicht alle Rechnungen auf einmal …
schicken, dass die parallel laufen“). Lasse hat am 2026-10-13 entschieden,
PDFs bis zu vier gleichzeitig zu lesen. Die Oberfläche tut das seit #1056.
Seitdem hängt es vom Zufall ab, ob eine PDF beim Lesen an eine andere
anschließt: das Blatt davor ist gelesen oder noch nicht, je nachdem, welches
zuerst fertig ist.

Der Vorschlag war, dass eine PDF beim Lesen nie anschließt und Zusammenfügen
von Hand geschieht. Lasse am 2026-10-14: „nein das Modell muss zusammenlegen.
Der Ablauf sollte sein, alle Dokumente werden einmal gelesen. Und dann läuft
ein Modell drüber und überlegt, wie sie zusammen gestitcht werden können.“ Auf
den Vorschlag, als Stapel alle Blätter ohne Station zu nehmen, die noch nicht
zusammengefügt und nicht bestätigt sind, und zusammenzufügen, sobald keines
davon mehr gelesen wird: „ja“.

Dazu ändert sich die Wiederholung nach einer Zeitüberschreitung (ADR 0361,
Punkt 3), die in ADR 0311, Punkt 3, steht.

Diese Entscheidung ersetzt ADR 0278 und ADR 0311. Was dort gilt und hier nicht
geändert wird, steht unten noch einmal, damit diese Entscheidung allein gilt.

## Entscheidung

**Ein Blatt sucht beim Lesen nie einen Anschluss, mit oder ohne Station.
Blätter ohne Station werden wie die einer Station gleichzeitig gelesen und,
sobald alle gelesen sind, von einem Sprachmodell zu Dokumenten
zusammengefügt, nach denselben Regeln wie eine Station. Bis dahin wird keines
von ihnen ohne Klick übernommen.**

1. **Gleichzeitig.** Blätter ohne Station werden bis zu vier zugleich gelesen,
   Fotos wie PDFs. Die vier sind dieselbe benannte Größe wie bei einer Station
   (`GLEICHZEITIG`). Angestoßen wird wie bisher, wenn die Oberfläche ein Blatt
   lesen lässt.
2. **Kein Anschluss beim Lesen.** Kein Blatt sucht beim Lesen einen Anschluss
   an ein Blatt davor, auch eines ohne Station nicht. Wie Blätter zu Dokumenten
   gehören, entscheidet allein das Zusammenfügen (Punkt 4 und die Punkte aus
   ADR 0278 unten).
3. **Der Stapel ohne Station** sind alle Blätter ohne Station, die noch nicht
   zusammengefügt sind und nichts tragen, was der Vermieter getan oder die
   Software für ihn übernommen hat (`traegtNutzerzustand`, ADR 0278, Punkt 2).
   Er ist je Konto einer.
4. **Zusammengefügt wird, sobald keines dieser Blätter mehr offen ist**: keines
   ungelesen, keines gerade gelesen, keines wartet auf einen weiteren Versuch.
   Ein Blatt, dessen Reihe aufgegeben ist, ist nicht mehr offen; es bleibt ein
   Dokument für sich, wie ein Blatt ohne gelesenen Text. Den Anstoß gibt das
   Lesen des letzten offenen Blattes, im selben Hintergrund wie bei einer
   Station (ADR 0311, Punkt 6, unten). Es gelten dieselben Regeln wie für eine
   Station: Reihenfolge, Vorschlag der Regeln, Signale, Modell, Prüfung der
   Antwort, harte Grenzen, Rückfall, bedingtes Schreiben, Nachlesen,
   Höchstzahl, Protokoll.
5. **Was danach kommt, ist der nächste Stapel.** Ein Blatt, das hochgeladen
   wird, nachdem der Stapel zusammengefügt ist, hängt sich nicht an dessen
   Dokumente; sie tragen den Vermerk `zusammengefuegt` (ADR 0278, Punkt 1).
6. **Vorher ist nichts fertig.** Solange ein Blatt ohne Station nicht
   zusammengefügt ist, nennt die Belegliste es „wird gelesen“, und die
   Übernahme ohne Klick (ADR 0315) lehnt es ab. Sonst würde eine erste Seite
   übernommen, bevor ihre zweite angehängt ist, und das Zusammenfügen ließe sie
   danach aus (`traegtNutzerzustand`).
7. **Die Wiederholung**: ein gescheitertes Lesen versucht der Server selbst
   noch dreimal, nach 30, 60 und 120 Sekunden; nach einer Zeitüberschreitung
   nur einmal (ADR 0361, Punkt 3). Das gilt mit und ohne Station.
8. **Wiederaufnahme auch ohne Station.** Liegt ein Blatt ohne Station
   ungelesen da, ohne dass es gelesen wird oder auf einen Versuch wartet, etwa
   weil der Server neu gestartet ist, nimmt der Server es beim nächsten Abruf
   der Belegliste wieder auf, wie eine Station beim Abruf ihres Lesestands
   (ADR 0311, Punkt 5, unten). Sonst bliebe der Stapel für immer offen und
   würde nie zusammengefügt. Ein Blatt, das gerade erst abgelegt wurde, hat
   eine kurze Frist, in der die Oberfläche es selbst anstößt.

**Weiter gilt aus ADR 0311**, unverändert bis auf die Punkte 2 und 3, an deren
Stelle die Punkte 1, 2 und 7 oben stehen; die Nummern sind die von dort:

1. **Der Anstoß bleibt, der Leser wechselt.** Angestoßen wird wie bisher:
   eine Station mit ihrem Abschicken (ADR 0080), ein Blatt ohne Station, wenn
   die Oberfläche es lesen lässt. Danach liest der **Server** selbst, nach
   seiner Antwort und ohne den Browser. Die Oberfläche fragt den Fortschritt
   ab, statt jedes Blatt selbst anzustoßen.
4. **Kein Blatt wird zweimal zugleich gelesen.** Der Server vermerkt am Blatt,
   seit wann er es liest. Ein zweiter Anstoß an einem Blatt, das gerade
   gelesen wird, liest nicht noch einmal, sondern wartet auf das Ergebnis und
   gibt es zurück. So bleibt auch die heutige Oberfläche richtig, die jedes
   Blatt selbst anstößt, bis sie umgestellt ist. Ein Vermerk, der älter ist,
   als ein Lesen samt Wiederholungen dauern kann, gilt als verwaist.
5. **Wiederaufnahme.** Bricht die Arbeit ab, etwa weil der Server neu startet
   oder der Rechner zugeklappt wird, liegt ein abgeschicktes Blatt ungelesen
   und ohne laufenden Vermerk da. Fragt die Oberfläche den Lesestand ab, nimmt
   der Server solche Blätter wieder auf, ebenso Blätter, deren nächster Versuch
   fällig ist. Ein nie gelesenes Blatt wird so gelesen und nicht aufgegeben.
6. **Nach dem letzten Blatt einer Station** folgen im selben Hintergrund
   einmal Zusammenfügen, Nachlesen und Übernahme, wie bisher nach dem Lesen
   des letzten Blattes. Das Nachlesen liest ebenfalls gleichzeitig.
7. **Der Lesestand sagt je Blatt**, ob es gelesen ist, gerade gelesen wird,
   auf einen weiteren Versuch wartet (mit Zeitpunkt), endgültig gescheitert
   ist oder noch nicht dran war, und je Station, ob sie fertig ist.

**Weiter gilt aus ADR 0278**, unverändert bis auf den letzten Satz von Punkt 1,
an dessen Stelle die Punkte 3 bis 5 oben stehen; die Nummern sind die von
dort:

**1. Wann, und nur einmal.** Zusammengefügt wird im selben Anstoß, der das
letzte noch nicht fertige Blatt einer Station liest
(`POST /api/belege/[id]/auslesen`). Fertig ist ein Blatt, dessen jüngste
Lesung fehlerfrei ist oder das als nicht in Frage kommend abgelehnt wurde; ein
gescheitertes Lesen ist nicht fertig, es wird wiederholt. Jeder Kopf trägt
danach den Vermerk `zusammengefuegt` (in `anschluss_grund`, wie
`von_hand_geloest`; keine Migration). Ein so vermerktes Dokument geht in kein
zweites Zusammenfügen ein, und beim Lesen hängt sich nichts mehr von selbst an
es. Ein zweiter Anstoß am selben Blatt fügt deshalb nichts noch einmal
zusammen, und ein Modellausfall dabei nimmt kein Ergebnis zurück.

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

Gleichzeitiges Lesen und Anschluss beim Lesen schließen sich aus: der
Anschluss braucht das Blatt davor gelesen, und beim gleichzeitigen Lesen ist
das Zufall. Ein Dokument, das bei einem Upload zusammengefügt wird und beim
nächsten nicht, ist schlechter als eines, das nie zusammengefügt wird.

Das Zusammenfügen nach dem Lesen gibt es schon, gemessen und mit Rückfall auf
die Regeln. Es sieht den ganzen Stapel und nicht nur die Blätter davor, und es
ist die Stelle, an der ADR 0278 die Regeln aus ADR 0088 ohnehin nachspielt.
Ein zweiter, eigener Weg für Rechnungen wäre ein zweites Regelwerk für
dieselbe Frage.

Der Stapel ohne Station ist alles, was noch nicht zusammengefügt ist, weil es
keinen Zeitpunkt gibt, an dem der Vermieter „fertig“ sagt: eine Station wird
abgeschickt, „Rechnung erfassen“ nicht. Was offen ist, ist eine Eigenschaft
der Blätter und lässt sich bei jedem Lesen nachsehen. Eine neue Spalte oder
Tabelle braucht es dafür nicht.

Punkt 6, weil die Übernahme ohne Klick ein Dokument für das Zusammenfügen
sperrt. Ohne diese Reihenfolge entschiede wieder der Zufall, ob eine
mehrseitige Rechnung als eine oder als zwei übernommen wird.

## Verworfene Alternativen

**PDFs schließen beim Lesen nie an, Zusammenfügen von Hand.** Das war der
Vorschlag. Lasse: „nein das Modell muss zusammenlegen.“

**Ohne Station weiter der Reihe nach lesen.** Dann bleiben acht Dokumente
sieben Minuten, gegen Lasses Entscheidung vom 2026-10-13.

**Ein Stapel je Hochladen** (alle Dateien, die in einem Zug abgelegt wurden).
Dafür müsste der Server sich merken, welche Dateien zusammen kamen, und eine
zweite Seite, die eine Minute später kommt, gehörte nie dazu. Die Eigenschaft
„noch nicht zusammengefügt“ deckt beides.

**Nach jedem Blatt neu zusammenfügen.** Dann würde dasselbe Dokument mehrmals
umgebaut, während der Vermieter es schon ansieht, und das Modell würde je
Blatt einmal bezahlt.

## Folgen

- 2026-10-14: Die Oberfläche (Nico) liest auch Fotos ohne Station
  gleichzeitig, nicht nur PDFs, und zeigt ein Blatt, das noch nicht
  zusammengefügt ist, als „wird gelesen“.
- 2026-10-14: ADR 0088 bleibt, aber ihr Verbinden geschieht nur noch im
  Vorschlag der Regeln (ADR 0278, Punkt 4), nicht mehr beim Lesen.
- 2026-10-14: Lädt der Vermieter Blätter ohne Station in mehreren Zügen hoch,
  während die ersten noch gelesen werden, kommen alle in einen Stapel. Kommt
  ein Blatt erst nach dem Zusammenfügen, ist es ein eigener Stapel.
- 2026-10-16: Punkt 7 geändert durch ADR 0392: zwei Erhöhungsschreiben mit
  verschiedenem Briefdatum sind eine harte Grenze (`brief`) und werden nie
  zusammengefügt, wenn beide ein Schreiben beginnen und keines auf das andere
  antwortet; eine Zustimmungsseite bleibt bei ihrem Brief. Dazu ADR 0392,
  Punkt 2: welcher Wert beim Vereinigen der Seiten gewinnt, hängt nicht mehr
  an der Reihenfolge des Hochladens.

- 2026-10-26: Die Wiederholungen aus ADR 0311, wie sie hier fortgelten, gibt es
  bei einem Ausfall des Lesedienstes nicht mehr (ADR 0420): die Reihe endet mit
  dem ersten Versuch, und ein neuer Anstoß antwortet sofort.
- 2026-11-09: Höchstens 60 Blätter und 200 000 Zeichen je Aufruf gelten seit ADR 0478 je Stück: ein größerer Stapel geht in Stücken an das Modell, die Naht im nächsten Stück (#1608). Darüber gilt der Vorschlag der Regeln nur noch für ein Stück ohne brauchbare Antwort.

- 2026-11-11: Punkt 1 („bis zu vier zugleich“, `GLEICHZEITIG`) und der hier
  fortgeltende Punkt 2 aus ADR 0311 geändert durch ADR 0489: gelesen wird so
  viel zugleich, wie der Takt für alle Konten zusammen Plätze gibt, kein Konto
  mehr als die Hälfte, solange ein anderes wartet; das Nachlesen ebenso.
  `GLEICHZEITIG` ist entfernt.

## Offene Punkte

- 2026-10-14: Ob Lesen, Rückfall und Zusammenfügen im ganzen Produkt
  denselben Grundsätzen folgen, prüft ein eigener Wunsch (Lasse, 2026-10-14).
- 2026-10-06 (aus ADR 0311): Wie lange ein Hoster eine Arbeit nach der Antwort laufen lässt,
  ist nicht nachgesehen. Auf dem Rechner, unter `next dev`, gibt es keine
  Grenze. Wo die App künftig läuft, ist offen (ADR 0299). Ein großer Stapel
  bräuchte dort, dass der Server sich für den Rest selbst wieder anstößt oder
  die Wiederaufnahme aus Punkt 5 beim nächsten Abruf weitermacht.
- 2026-10-06 (aus ADR 0311): Wie viele gleichzeitige Anfragen der Tarif beim Lesedienst
  zulässt, ist nicht nachgesehen. Die vier sind geschätzt, und die Absagen bei
  zu vielen Anfragen (429) sind am Protokoll zu messen.
- 2026-10-06 (aus ADR 0311): Ob Wiederaufnahme und nächster Versuch auch ohne einen Abruf der
  Oberfläche fällig werden sollen, hängt am Hoster (siehe oben).
