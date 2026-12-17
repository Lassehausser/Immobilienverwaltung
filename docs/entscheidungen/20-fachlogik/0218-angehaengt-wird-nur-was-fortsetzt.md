---
id: 0218
titel: Ein Blatt wird nur an ein Dokument gehängt, das es wirklich fortsetzt; entfernt wird genau eine Datei, und aufgeteilt wird von Hand
status: entschieden
datum: 2026-09-29
bereich: fachlogik
betrifft:
  - lib/beleg/gruppierung.ts
  - lib/beleg/benennung.ts
  - lib/server/dokument.ts
  - lib/server/belege.ts
  - lib/server/protokoll.ts
  - lib/vertrag.ts
  - app/api/belege/[id]/route.ts
  - app/api/belege/[id]/aufteilen/route.ts
grundlage: []
verwandt: [0005, 0040, 0051, 0058, 0068, 0079, 0083, 0088, 0115, 0150, 0173]
ersetzt:
geprueft: entfaellt
---

## Kontext

Am 2026-09-29 hat Lasse die Einrichtung mit den echten Unterlagen eines Hauses
mit fünf Wohnungen durchlaufen: fünfzehn Dateien, sieben Mietverträge, sieben
Mieterhöhungen, ein Schreiben an das Nachlassgericht. Das System hat drei
Dateien an andere gehängt (`beleg.teil_von`), alle drei falsch (Issue #460):

- **Ein zehnseitiger Mietvertrag hinter dem einseitigen Schreiben ans
  Gericht**, über `briefschluss`. Das Merkmal suchte einen Gruß irgendwo im
  Blatt, und die Grußliste enthielt „einverstanden“ — das Wort steht in fast
  jedem Vertragsvordruck, hier auf Seite 6. Der Vertrag trug keine Anrede, das
  Schreiben davor schon. Der Kopf blieb `sonstiges`; die Karte sagte „Kein
  Mietvertrag erkannt“, und Wohnung und Mieterin fehlten im System.
- **Eine Mieterhöhung von 2009 vor einen fremden Mietvertrag von 2025**, über
  `satzabbruch` rückwärts. Das Schreiben endete auf den Namen unter dem Gruß,
  und ein Name endet klein; der Vertrag begann mit dem senkrechten Randaufdruck
  „www.… - Seriennummer: …“, und der beginnt klein. Auf dem Papier bricht kein
  Satz ab.
- **Eine Mieterhöhung von 2019 vor einen dritten Vertrag**, vermutlich über
  `briefschluss` rückwärts und das „einverstanden“ auf dessen Seite 7.

Die eigene Einordnung des neuen Blattes spielte beim Anhängen keine Rolle: ein
Mietvertrag konnte an ein Schreiben, eine Mieterhöhung an einen Vertrag.

Zwei der drei Fälle endeten mit einem Serverfehler (Issue #461). Das Urteil
lautete `vorne`, das Blatt gehöre vor das Dokument. `haengeUm` sortierte nach
gedruckten Seitenzahlen, kannte den Text des neuen Blattes aber noch nicht,
weil dessen Lesung erst danach abgelegt wurde — der alte Kopf mit „Seite 1 von
8“ blieb Kopf. `lieseBeleg` nahm trotzdem an, das neue Blatt sei jetzt der
Kopf, legte die vereinigte Lesung an das angehängte Blatt und scheiterte beim
Fortschreiben an der Prüfregel `beleg_seitenzahl_nur_am_kopf`
(Migration 0034). Zurück blieb ein halber Stand: das Blatt hinter statt vor dem
Kopf, eine vereinigte Lesung am falschen Blatt, keine am richtigen, und
`seiten_erwartet` des Kopfes von 8 auf null gefallen.

Beim Entfernen eines Kopfes gingen die angehängten Blätter über die Kaskade aus
Migration 0034 mit — ohne Rückfrage, ohne Vermerk, und ihre Dateien blieben im
Speicher liegen (Issue #462). Mit dem Vertrag des Erdgeschosses verschwand so
die Mieterhöhung einer anderen Wohnung. Lösen ließ sich ein angehängtes Blatt
nicht.

Daneben hießen Mietverträge und Mieterhöhungen „Mietvertrag 1“, „Mietvertrag 2“
und nach der Übernahme alle gleich (Issue #473, Kernteil). ADR 0150 verlangt
den Hauptmieter im Namen; er stand in `gelesen`, aber der Name las nur den
geprüften Vorschlag, und der führt für diese beiden Arten weder Anschrift noch
Geschoss, und `mieter` ist dort eine Zahl.

Lasse hat am 2026-09-29 festgelegt, das in einer Einreichung zu beheben, und
die Regeln für das Anhängen vorgegeben: kein „einverstanden“ als Gruß,
`briefschluss` nur bei einem wirklichen Brief, Randaufdruck und Unterschrift
keine Satzgrenzen, unverträgliche Arten nie verbinden. Nicht entschieden sind
die weitergehenden Vorschläge aus #460, siehe Offene Punkte.

Ein erster Entwurf ist am selben Tag unabhängig durchgesehen worden. Die
Durchsicht hat elf Befunde ergeben, die meisten belegt, drei mit Probetests
gegen einen Nachbau der Datenbank. Darunter: ein von Hand gelöstes Blatt hängte
sich beim nächsten Lesen wieder an denselben Kopf; das Lösen eines bestätigten
Blattes entfernte zuerst dessen Lesungen und scheiterte dann an Migration 0047;
ein Blatt ohne gedruckte Seitenzahl kam auch hinter einen Kopf mit „Seite 2 von
N“; und scheiterte der Rückweg selbst, blieb ein angehängtes Blatt ohne Lesung
zurück, das niemand mehr sah. Außerdem konnte ein Blatt weiter an einen
bestätigten Kopf gehängt werden, die Artregel schlug auch dieselbe
Kundennummer, und offen war, was das Entfernen am Kopf eines mehrseitigen
Dokuments meint: der Entwurf nahm nur noch dessen erste Datei weg und löste die
übrigen.

Daraufhin hat Lasse am 2026-09-29 zwei weitere Festlegungen getroffen. „Der
Knopf entfernt alles, was in dieser Datei ist“: entfernt wird die eine
hochgeladene Datei, nicht die Dateien, die als Teile an ihr hängen. Und ein
Dokument aus mehreren Dateien wird am Kopf aufgeteilt: die Oberfläche fragt mit
der Liste seiner Dateien nach, und je Datei wird entfernt, abgespalten oder
nichts getan.

Eine zweite Durchsicht der so überarbeiteten Fassung hat vier weitere Befunde
mit Probetests belegt: ein abgespaltener Kopf zog seine eben gelösten Blätter
wieder an sich, sobald er vor ihnen gelesen wurde; riss beim Umhängen die
Leitung, blieb eine Kette zurück — ein Blatt an einem angehängten Blatt, das
niemand mehr sah; scheiterte beim Entfernen die Zeile, war die Datei schon weg;
und ein Dokument mit einem bestätigten Blatt aus der Zeit vor dieser
Entscheidung ließ sich gar nicht aufteilen, mit der falschen Meldung, es sei
bestätigt.

## Entscheidung

**1. Unverträgliche Arten werden nicht verbunden.** `sucheAnschluss` bekommt die
eigene Einordnung des neuen Blattes aus Durchgang 1, und `gehoertDazu` hält sie
gegen die Art des Kopfes (`artenVertraeglich`):

- Sagt die Einordnung des Blattes nichts — `sonstiges`, `unlesbar`,
  `informationsblatt`, keine oder keine bekannte Art —, darf es an jeden Kopf.
- Ist das Blatt eine erkannte Art und der Kopf keine, nie.
- Sind beide erkannt, bei derselben Art und bei einem verwandten Paar:
  `rechnung` und `abschlagsrechnung` in beiden Richtungen, `leistungsnachweis`
  hinter `mietvertrag`. Mietvertrag und Mietanpassung sind in keiner Richtung
  verwandt.

Der Widerspruch heißt `andere_art`. Er schlägt jedes Merkmal außer den beiden,
mit denen das Dokument etwas über sich selbst sagt: der **gedruckten
Seitenangabe** — dieselbe angekündigte Seitenzahl, die nächste oder in den
gelockerten Arten eine freie Seite — und **derselben Kennung**, also derselben
Rechnungs-, Beleg- oder Kundennummer.

**2. `briefschluss` nur, wenn es wirklich ein Brief ist.** „einverstanden“ ist
kein Gruß. Der Gruß zählt nur auf der **letzten Seite** des betreffenden
Textes, dort aber überall. Vorwärts: das neue Blatt trägt ihn auf seiner
letzten Seite, keine Anrede, und das Blatt davor trägt eine Anrede und selbst
noch keinen Gruß. Rückwärts: das neue Blatt trägt eine Anrede und selbst keinen
Gruß, das Dokument keine Anrede, und sein letztes Blatt schließt mit einem
Gruß. Erkannt werden „Mit freundlichen Grüßen“, „Mit freundlichem Gruß“,
„Freundliche Grüße“, „Mit (den) besten Grüßen“, „Herzliche Grüße“,
„Hochachtungsvoll“, auch als „Grüsse“ und „Gruesse“.

Damit die letzte Seite zu finden ist, setzt der Server zwischen die Seiten einer
Datei einen Seitenwechsel (`SEITENWECHSEL`, das Steuerzeichen U+000C auf eigener
Zeile). Für alle übrigen Merkmale ist er Leerraum.

**3. Die Zustimmungsseite ist ein eigenes Merkmal, `zustimmung`.** Ein Blatt
gehört an das Schreiben davor, wenn es kurz ist — höchstens fünfzehn Zeilen mit
Inhalt —, keine eigene Anrede trägt, eine Zustimmung enthält und dazu ein Datum
oder eine Unterschriftzeile, und wenn das Blatt davor eine Anrede trägt. Als
Zustimmung zählt eine Zeile, die mit „Einverstanden“ anfängt, ein „Ich stimme …
zu“ oder „Wir stimmen … zu“ und das Wort Zustimmungserklärung. Anders als beim
Briefschluss darf der Brief davor schon geschlossen sein. „einverstanden“
mitten im Satz zählt nirgends.

**4. Randaufdruck und Unterschrift sind keine Satzgrenzen.** Bis zu drei Zeilen
Randaufdruck am Textanfang — eine Adresse im Netz, eine Seriennummer, eine
Formular- oder Bestellnummer — zählen nicht als Satz, der mittendrin anfängt;
geprüft wird die erste Zeile danach. Ein Text, dessen letzte vier Zeilen einen
Gruß enthalten, endet auf eine Unterschrift und nicht mitten im Satz.

**5. Der Kopf nach dem Umhängen ist der, den `haengeUm` hinterlässt.** Die
Reihenfolge (`ordneUm`): die Blätter mit gedruckter Seitenzahl aufsteigend, die
übrigen in ihrer bisherigen Reihenfolge dahinter. Das neue Blatt ohne
Seitenzahl steht vorn, wie das Urteil `vorne` sagt — außer ein Blatt trägt
„Seite 1“: dann bleibt dieses vorn, und das neue kommt als erstes hinter die
gezählten. Was das Dokument ankündigt, kommt aus der ersten gedruckten
Seitenangabe dieser Reihenfolge. `haengeUm` gibt den Kopf zurück, und nur an ihm
entsteht die vereinigte Lesung; `fuehreZusammen` verweigert sie an einem
angehängten Blatt.

**6. Gelesen und angehängt wird ganz oder gar nicht.** Ohne Transaktion gilt
eine feste Reihenfolge: zuerst wird die Zeile des Blattes als Dokument für sich
geschrieben — Art, Kopffelder, Seite eins von einer —, dann seine eigene Lesung
abgelegt, dann wird es angehängt oder umgehängt, zuletzt entsteht die
vereinigte Lesung am Kopf. Bricht der Vorgang zwischen zwei Schritten ab, steht
ein Dokument da, das man sieht und aus dem man weiterkommt. Scheitert ein
Schritt, nimmt der Rückweg die vorigen zurück, und jedes seiner Ergebnisse wird
ausgewertet. Scheitert der Rückweg selbst, steht der halbe Stand mit allen
Kennungen im Protokoll des Servers, und das Blatt wird als letzter Versuch ein
Dokument für sich. **Angehängt wird nur, was gelesen ist:** scheitert der
zweite Durchgang, bleibt das Blatt ein eigenes Dokument mit dem Fehlversuch
daran.

Umgehängt wird so, dass **nie eine Kette entsteht**, ein Blatt also, das an
einem angehängten Blatt hängt: zuerst der neue Kopf, dann die bisher
angehängten Blätter, zuletzt die bisherigen Köpfe. Zurückgeschrieben wird in
umgekehrter Reihenfolge, und beim ersten Fehler wird aufgehört. Gelingt das
Zurückschreiben nicht, bleibt das Dokument, wie das Umhängen es hinterlassen
hat — ohne Kette, mit allen Lesungen, nur ohne neue vereinigte Lesung —, und
der Stand davor steht Blatt für Blatt im Protokoll des Servers.

**7. Was bestätigt ist, ändert sich nicht still.** Ein bestätigter Kopf bekommt
nichts angehängt: `sucheAnschluss` bietet ihn nicht an, und `haengeUm` hängt ihn
nie um. Aus einem Dokument, dessen Kopf bestätigt ist, wird nichts entfernt und
nichts abgespalten. Eine bestätigte Datei wird nie entfernt, auch nicht beim
Aufteilen eines unbestätigten Dokuments. Wird sie abgespalten oder frei, weil
ihr Kopf entfernt wird, wird sie nur eigenständig; Lesungen, Art und Beträge
bleiben, wie sie bestätigt wurden, und neu gelesen wird sie nicht. Geprüft wird
all das, bevor etwas geschrieben ist.

**8. Entfernen entfernt genau die eine Datei.** Festlegung von Lasse vom
2026-09-29. `DELETE /api/belege/[id]` nimmt die Datei weg, ihre
Anzeigefassungen, ihre Zeile und ihre Lesungen. Keine andere Datei geht mit:

- Hängen andere Dateien an ihr, werden sie vorher gelöst: jede wird ein
  eigenes, **ungelesenes** Dokument — ihre Lesung wird entfernt, ihre Zeile
  steht wie nach dem Hochladen —, behält ihre Datei und bekommt einen Vermerk
  `beleg.geloest` im Protokoll. An der Zeile bleibt kein Vermerk: beim nächsten
  Lesen darf sie sich wieder anschließen. Die Antwort nennt die gelösten unter
  `geloest`.
- Hängt die Datei selbst an einem Kopf, wird der Kopf zuerst ohne sie neu
  bestimmt, wie unter 9, und danach geht die Datei.
- **Erst die Zeile, dann die Dateien.** Scheitert die Zeile, bleibt das
  Dokument mit Datei und Lesung stehen. Scheitert danach das Löschen im
  Speicher, bleibt höchstens eine verwaiste Datei, und ihr Pfad steht im
  Protokoll des Servers.

**9. Ein Dokument wird von Hand aufgeteilt.** Festlegung von Lasse vom
2026-09-29. `POST /api/belege/[id]/aufteilen` am Kopf nennt die Dateien des
Dokuments, die entfernt, und die, die abgespalten werden sollen; was nicht
genannt ist, bleibt. Abgewiesen wird, bevor etwas geschrieben ist: nichts
genannt, eine Datei doppelt oder aus einem anderen Dokument, ein Aufruf an einem
angehängten Blatt, ein bestätigter Kopf und eine bestätigte Datei unter
„entfernen“ (Entscheidung 7).

- **Entfernen** ist für diese eine Datei dasselbe wie unter 8.
- **Abspalten** macht die Datei zu einem eigenen, ungelesenen Dokument und
  vermerkt an ihrer Zeile `anschluss_grund = 'von_hand_geloest'`. Ein so
  vermerktes Blatt wird **nie wieder von selbst mit einem anderen verbunden**,
  in keiner Richtung: es sucht keinen Anschluss, und für jedes andere Blatt ist
  es kein Kandidat, weder hinten noch vorn. Es war von Hand getrennt; wer es
  wieder verbinden will, tut es künftig von Hand.
- **Bleibt der Kopf**, bleiben die übrigen Blätter an ihm. Er wird zuerst und
  einmal neu bestimmt: die bleibenden Blätter lückenlos neu nummeriert, die
  vereinigte Lesung aus ihren Lesungen neu gebildet, ohne Modellaufruf; bleibt
  keines, gilt seine eigene Lesung wieder. Danach gehen die genannten Dateien.
- **Geht der Kopf**, gehen zuerst die genannten Blätter, dann werden die übrigen
  gelöst wie unter 8, ohne Vermerk an der Zeile und ungelesen, und zuletzt geht
  der Kopf.

Die Antwort nennt, was entfernt, abgespalten und gelöst wurde, und unter
`neu_zu_lesen` jede Datei, die danach ein Dokument ohne Lesung ist. Jede Datei
bekommt ihren Vermerk im Protokoll (`beleg.entfernt`, `beleg.abgespalten`,
`beleg.geloest`), sobald ihr Schritt vollständig ist. Scheitert ein Schritt
mittendrin, bleibt geschehen, was geschehen ist, und die Absage nennt es unter
`erledigt`.

**10. Die Namen nach dem Mieter kommen aus dem Gelesenen.** Für Mietvertrag und
Mietanpassung nimmt die Benennung Anschrift, Geschoss oder Lage und den
Hauptmieter aus `gelesen` der jüngsten Lesung, wo der geprüfte Vorschlag sie
nicht führt; geholt wird `gelesen` nur für diese eine Lesung je Kopf. Das ist
keine neue Entscheidung, sondern setzt ADR 0150 durch; deren Regeln bleiben —
die Schwelle `SCHWELLE_KLAR`, die Anschrift des zugeordneten Hauses vor der
gelesenen, Nummern nur ohne Anschrift und Wohnung.

## Begründung

**Warum die Art entscheidet, aber nicht gegen Seitenangabe und Kennung.** Die
drei Fälle vom 2026-09-29 hätte die Einordnung allein verhindert: Mietvertrag,
Mieterhöhung und Schreiben waren richtig erkannt. Satzabbruch, Gliederung,
Fußzeile, Briefschluss und Zustimmung sagen weniger als zwei verschiedene
erkannte Arten. Die gedruckte Seitenangabe und dieselbe Nummer sagen mehr: sie
sind Aussagen des Dokuments über sich selbst, die Einordnung eines einzelnen
Blattes eine Vermutung über einen Ausschnitt. Gemessen am Bestand aus ADR 0058
(124 Aufnahmen, Serverschleife nachgebaut, Einordnung aus Durchgang 1): die
Unterschriftsseite eines zweiseitigen Auftragsbelegs heißt für sich zweimal
`leistungsnachweis`, die zweite Seite einer Stromrechnung `abschlagsrechnung`.
Alle drei hängen über die Seitenangabe an ihrer Rechnung; ohne die Ausnahme
hätte die Artregel zwei davon abgerissen, die dritte hält auch das verwandte
Paar. Über die Kennung hängt im Bestand kein Blatt an. Dass sie trotzdem gilt,
folgt demselben Argument: eine zweiseitige Stromrechnung ohne Seitenangabe,
deren zweite Seite dieselbe Kundennummer trägt, ist ein Dokument, wie auch
immer diese Seite für sich eingeordnet wird.

**Warum gerade diese Paare verwandt sind.** `rechnung` und `abschlagsrechnung`
sind am Bestand gemessen, siehe oben. `leistungsnachweis` hinter `mietvertrag`
ist das Übergabeprotokoll als Anlage; es ist nicht gemessen, sondern ein Befund
der Durchsicht. Weiter reicht die Liste nicht, bis ein Paar gemessen ist:
`leistungsnachweis` hinter `rechnung` hätte im Bestand einen Leistungsnachweis
an eine Rechnung gehängt, die sich selbst „Seite 1 von 1“ nennt — zwei
Dokumente. Mietvertrag und Mietanpassung sind genau das Paar, das am
2026-09-29 fremde Dokumente verbunden hat.

**Warum die Zustimmungsseite ein eigenes Merkmal bekommt.** Bis zum 2026-09-29
hing die Zustimmungsseite eines Erhöhungsschreibens nur deshalb an ihrem
Schreiben, weil „einverstanden“ als Gruß zählte (ADR 0088, Kontext). Ohne das
Wort im Gruß würde eine Seite mit nichts als „Einverstanden“, Datum und
Unterschrift ein eigenes Dokument, und der Mietanpassung fehlte das Datum der
Zustimmung. Das Merkmal ist eng, damit es nicht wieder tut, was das Wort getan
hat: ein Vertrag mit „… ist der Mieter ausdrücklich einverstanden“ auf Seite 6
ist lang, trägt die Zustimmung mitten im Satz und hat kein Schreiben mit Anrede
vor sich. Eine Zustimmung darf dagegen unter einem geschlossenen Brief stehen;
genau dort steht sie.

**Warum die letzte Seite und nicht die letzten Zeilen.** Ein Gruß auf Seite 6
eines Vertrages sagt nichts über dessen Ende; ein Gruß auf der letzten Seite
schon, auch wenn darunter noch etwas steht. Im Bestand trägt die zweite Seite
eines Beitragsschreibens den Gruß oben und darunter eine Tabelle mit Hinweisen.
Eine Fassung, die den Gruß nur in den letzten acht Zeilen suchte, hätte diese
echte Folgeseite verloren; sie ist am selben Tag gemessen und verworfen worden.
Für die Unterschrift dagegen zählt das Ende: „Gruß, darunter ein Name“ ist eine
Aussage über die letzten Zeilen.

**Warum ein geschlossener Brief keinen zweiten Schluss bekommt.** Das Schreiben
ans Gericht trug seinen Gruß selbst. Was danach kommt, kann nicht sein Schluss
sein, und ein neues Blatt, das selbst mit einem Gruß schließt, ist ein ganzer
Brief und kein Briefkopf zu einem fremden Schluss.

**Warum das Papier vor dem Urteil `vorne` gilt, aber nur bei „Seite 1“.** Trägt
ein Blatt „Seite 1 von 8“, kann nichts vor ihm stehen, was keine kleinere Zahl
trägt. Das Urteil `vorne` ist eine Folgerung aus dem Textfluss, die Seitenzahl
eine Angabe des Dokuments. Trägt der Kopf dagegen „Seite 2 von 8“, widerspricht
ihm nichts, und das neue Blatt ist die fehlende erste Seite. Der Fehler von
#461 war nicht diese Reihenfolge, sondern dass der Aufrufer eine andere annahm.

**Warum eine Reihenfolge mit Rückweg und keine Transaktion.** Eine Transaktion
über mehrere Tabellen bräuchte eine Datenbankfunktion, und die schließt ADR 0005
aus. Die gewählte Reihenfolge schreibt zuerst, was für sich stimmt, und die
Zuordnung zu einem anderen Dokument zuletzt: ein Abbruch nach dem ersten
Schritt hinterlässt ein ungelesenes Dokument, das beim nächsten Mal gelesen
wird, ein Abbruch nach dem zweiten ein fertig gelesenes. Die andere Möglichkeit
— eine Lesung nicht als gelesen werten, deren Blatt nie fertig verarbeitet
wurde — bräuchte neben „hat eine geglückte Lesung“ ein zweites Merkmal für
„fertig“, und jede Stelle, die heute nach dem einen fragt, müsste das andere
kennen. Gegen einen Rückweg, der selbst scheitert, hilft keine Reihenfolge.
Dann ist ein eigenständiges Blatt, das man sieht, besser als ein zugeordnetes,
das niemand mehr sieht, und das Protokoll des Servers sagt, was übrig blieb.

**Warum beim Umhängen der neue Kopf zuerst und die alten Köpfe zuletzt.** Eine
Kette ist der schlimmste halbe Stand: das Blatt am Ende der Kette steht in
keiner Liste, und gelesen wird es nie wieder, denn gelesen werden Köpfe. In der
gewählten Reihenfolge hängt jedes Blatt in jedem Zwischenstand an einem Kopf —
wird ein bisheriger Kopf zum Teil, hängt an ihm schon nichts mehr. Rückwärts
zurückgeschrieben, ist jeder Zwischenstand einer, den das Umhängen selbst
durchlaufen hat, und damit ebenso ohne Kette. Weiterzuschreiben, was nach einem
Fehler sicher scheint, könnte dagegen eine bauen: ob der gescheiterte Schritt
angekommen ist, weiß niemand. Und ist das Zurückschreiben gescheitert, wird das
neue Blatt nicht mehr zurückgesetzt: an ihm kann jetzt etwas hängen.

**Warum beim Entfernen erst die Zeile und dann die Datei.** Beim Ablegen ist die
Datei das Wertvolle, und die Reihenfolge ist dort umgekehrt (ADR 0051). Beim
Entfernen zählt, was übrig bleibt, wenn es mittendrin abbricht: eine Zeile mit
Lesung und ohne Datei ist ein Dokument, das sich weder anzeigen noch lesen
lässt; eine Datei ohne Zeile kostet Speicher, und ihr Pfad steht im Protokoll.

**Warum ein bestätigter Kopf nichts angehängt bekommt.** Die vereinigte Lesung
eines neuen Blattes überschriebe Lieferant, Datum und Beträge eines bestätigten
Belegs, ohne Handlung des Vermieters. Bei einem Kostenbeleg scheiterte das
außerdem erst nach dem Modellaufruf an Migration 0047, und jedes weitere Lesen
bezahlte zwei Aufrufe für denselben Fehler. Das Freigabemuster (AGENTS.md,
Regel 8) setzt voraus, dass bestätigt bleibt, was der Vermieter bestätigt hat.

**Warum ein bestätigtes Blatt nur eigenständig wird.** Seine Lesung ist die, die
bestätigt wurde, und auf sie verweist der Feldabgleich. Sie zu entfernen und die
Zeile zurückzusetzen scheiterte an Migration 0047 — nachdem die Lesungen schon
weg waren.

**Warum man eine bestätigte Datei abspalten, aber nicht entfernen darf.**
Abspalten ändert an ihr nur die Stelle; was bestätigt wurde, bleibt, wie es ist.
Entfernen zerstört es. Vor dieser Entscheidung konnte ein bestätigter Kopf zum
Teil eines anderen Dokuments werden, und genau diesen Altbestand bekommt nur das
Abspalten wieder auseinander. Ihn ganz abzuweisen, weil eine Datei darin
bestätigt ist, ließ das Dokument ungeteilt — mit einer Meldung, die über den
Kopf etwas Falsches sagte.

**Warum Entfernen nur die eine Datei nimmt.** Das System kann nicht
unterscheiden, ob die angehängten Dateien Seiten desselben Dokuments sind oder
zu Unrecht angehängte fremde. Im ersten Fall will der Vermieter alles weg, im
zweiten sollen sie bleiben — am 2026-09-29 ging mit einem Vertrag die
Mieterhöhung einer anderen Wohnung verloren. Nimmt der Knopf nur die Datei, an
der er steht, verschwindet keine Datei, auf die niemand gezeigt hat. Der Preis
liegt beim ersten Fall: die übrigen Seiten stehen danach einzeln und ungelesen
da. Wer ein Dokument aus mehreren Dateien ganz loswerden oder zerlegen will,
teilt es auf.

**Warum ein gelöstes Blatt keinen Vermerk trägt und ein abgespaltenes schon.**
Ein Blatt, das frei wird, weil sein Kopf geht, hat niemand beurteilt; die
Folgeseiten einer Fotoserie sollen sich beim Lesen wieder untereinander finden.
Ein abgespaltenes hat der Vermieter ausdrücklich herausgenommen. Ohne Vermerk
käme `sucheAnschluss` beim nächsten Lesen mit denselben Texten zum selben
Urteil, und das Blatt hinge wieder am selben Kopf — zwei Modellaufrufe je
Durchgang, im Probetest der Durchsicht belegt. Der Vermerk steht in
`anschluss_grund`, weil Migration 0034 die Spalte nicht prüft; eine eigene
Spalte bräuchte eine Migration.

Der Vermerk sperrt beide Richtungen. Sperrte er nur die eigene Suche, zöge ein
abgespaltener Kopf seine eben gelösten Blätter wieder an sich, sobald er vor
ihnen gelesen wird — dieselben Texte, dasselbe Urteil, im Probetest der zweiten
Durchsicht belegt. Was von Hand getrennt wurde, hat der Vermieter beurteilt;
eine Maschine, die es wieder verbindet, widerspräche ihm still.

**Warum beim Aufteilen der Kopf zuerst neu bestimmt wird, wenn er bleibt.** Er
soll nur einmal neu bestimmt werden, und ein Scheitern soll wiederholbar
bleiben. Beides leistet „erst der Kopf aus dem, was bleibt, dann die genannten
Dateien“: scheitert der Kopf, ist noch nichts entfernt oder abgespalten, und ein
zweiter Aufruf findet alles wie vorher. Andersherum stünde nach einem Fehler ein
Kopf mit einer vereinigten Lesung da, die Werte schon entfernter Blätter trägt,
und ein zweiter Aufruf fände diese Blätter nicht mehr. Geht der Kopf, gibt es
nichts neu zu bestimmen, und er geht zuletzt, damit bis dahin alles an ihm
hängt, was noch nicht behandelt ist.

**Warum die fremde Lesung entfernt wird.** Ein angehängtes Blatt wurde mit dem
Fragebogen seines Kopfes gelesen (ADR 0088); die Mieterhöhung am Vertrag trug
eine Mietvertragslesung mit fast lauter leeren Feldern. Diese Lesung gehört zu
dem Dokument, für das sie gemacht wurde. Stünde sie weiter am gelösten Blatt,
sähe es gelesen aus — mit der Karte „Kein Mietvertrag erkannt“ — und würde nie
mit dem eigenen Fragebogen gelesen, denn gelesen wird, was keine geglückte
Lesung hat. Ohne sie steht es als „noch nicht gelesen“ da und wird mit seinem
eigenen Fragebogen gelesen und neu beurteilt. Das kostet einen Modellaufruf und
ist der einzige Weg zu einer Lesung, die zu dem Blatt passt.

## Verworfene Alternativen

**Die Artregel ohne Ausnahme.** Der Wortlaut der Vorgabe. Verworfen nach der
Messung oben: echte Fortsetzungen über die Seitenangabe wären abgerissen, und
keine hätte einen Fehler verhindert.

**Die Artregel auch vor der Kennung.** So stand es im ersten Entwurf. Eine
zweiseitige Rechnung mit derselben Kundennummer, deren zweite Seite für sich
anders eingeordnet wird, wäre zerfallen.

**Nur `sonstiges` und `unlesbar` als „sagt nichts“.** Hätte die
Zustimmungsseite aus ADR 0088 abgerissen, siehe Begründung.

**„einverstanden“ als Gruß behalten und nur enger suchen.** Das Wort steht in
Verträgen am Satzende wie auf der Zustimmungsseite; keine Fassung des
Grußmerkmals trennt beides. Ein eigenes Merkmal kann nach Länge, Anrede und
Datum fragen.

**Den Gruß in den letzten Zeilen des Textes suchen.** Siehe Begründung; im
Bestand gemessen und an einer echten Folgeseite gescheitert.

**`haengeUm` das Urteil `vorne` befolgen lassen**, auch gegen eine gedruckte
Seitenzahl — der zweite Vorschlag aus #461. Der Kopf wäre dann ein Blatt ohne
Zahl vor einem, das sich „Seite 1“ nennt. Siehe Begründung.

**Eine Transaktion über eine Datenbankfunktion.** ADR 0005.

**Eine Lesung ohne fertige Verarbeitung nicht als gelesen werten.** Siehe
Begründung; die Reihenfolge leistet dasselbe ohne ein zweites Merkmal.

**Mitlöschen, aber vollständig**: beim Entfernen des Kopfes die Dateien der
Teile mitlöschen und je Teil einen Vermerk schreiben — der erste Vorschlag aus
#462 und die Korrektur, die nach der Durchsicht zunächst vorgesehen war. Räumt
den Speicher auf und verliert weiter fremde Dokumente. Verworfen durch Lasses
Festlegung.

**Beim Entfernen wählen lassen**, „alle entfernen“ oder „nur diese, die
übrigen behalten“, als Wert im Aufruf. Eine Wahl an einem Knopf, der eine Datei
meint; die Wahl gehört in die Rückfrage des Aufteilens, wo die Dateien einzeln
dastehen.

**Einzeln lösen über eine eigene Route**, `POST /api/belege/[id]/loesen`, wie im
ersten Entwurf. Das Aufteilen deckt es ab und bestimmt den Kopf einmal statt je
Blatt.

**Die Lesung beim Lösen behalten.** Siehe Begründung.

**Der Vermerk sperrt nur die eigene Suche**, und andere Blätter dürfen sich an
ein abgespaltenes anschließen, wenn es Kopf ist. So stand es in der ersten
überarbeiteten Fassung. Siehe Begründung.

**Ein bestätigtes Blatt sperrt das ganze Aufteilen.** Ebenfalls die erste
überarbeitete Fassung. Siehe Begründung.

**Nach einem Fehler beim Zurückschreiben weiterschreiben, was sicher scheint.**
Siehe Begründung: es kann eine Kette bauen.

**Auf dem Server gleich nach dem Aufteilen neu lesen.** Das Lesen bleibt ein
eigener Aufruf (ADR 0079): je Datei einer, mit eigener Antwort und eigenem
Fehler, wie überall sonst. Die Antwort nennt `neu_zu_lesen`, und die Oberfläche
stößt das Lesen an.

**Die Namensangaben für alle Arten aus `gelesen` nehmen.** Wäre dieselbe Zeile
Code. Die Vorgabe galt Mietvertrag und Mietanpassung, und für jede andere Art
änderte es Namen, die niemand bemängelt hat. Siehe Offene Punkte.

## Folgen

2026-09-29: `lib/beleg/gruppierung.ts` bekommt `artenVertraeglich` mit der
Liste der verwandten Paare, `grussAufLetzterSeite`, `SEITENWECHSEL`, den
Trenngrund `andere_art` und den Anschlussgrund `zustimmung`. `gehoertDazu`
nimmt die Art des Blattes als dritten, freiwilligen Wert; fehlt er, gilt das
Urteil ohne diese Probe.

2026-09-29: `lib/server/dokument.ts`: `sucheAnschluss` nimmt die eigene
Einordnung, übergeht bestätigte und abgespaltene Köpfe und sucht für ein
abgespaltenes Blatt nichts. `ordneUm` bestimmt die Reihenfolge rein.
`haengeUm` schreibt in der Reihenfolge aus Entscheidung 6, gibt Kopf, Stelle
des neuen Blattes und den Stand davor in Schreibreihenfolge zurück, schreibt
ihn bei einem Fehler rückwärts zurück (`stelleWiederHer`, hält beim ersten
Fehler an) und sagt, ob das gelang; einen bestätigten oder abgespaltenen Kopf
hängt es nie um. Neu `nummeriereNeu` und `VON_HAND_GELOEST`; `fuehreZusammen`
kann Blätter auslassen. Die Seiten einer Datei werden mit dem Seitenwechsel
verbunden.

2026-09-29: `lib/server/belege.ts`: `lieseBeleg` schreibt in der Reihenfolge aus
Entscheidung 6 und nimmt bei einem Fehler zurück (`setzeZurueck`,
`entferneLesung`, `stelleWiederHer`), mit dem letzten Versuch und dem Eintrag
im Protokoll des Servers, der den Stand vor dem Umhängen Blatt für Blatt nennt.
`halteFest` gibt die Kennung der Lesung zurück; `bildeKopfNeu` entfernt seine
Lesung wieder, wenn der Kopf nicht fortzuschreiben ist. `entferneBeleg` und das
neue `teileAuf` nach Entscheidung 7 bis 9, `entferneDatei` erst die Zeile, dann
die Dateien; beide nehmen von der Route, wer die Schritte vermerkt, damit ein
Vermerk auch bei einem späteren Fehler steht (ADR 0068). `listeBelege` holt
`gelesen` nur für die jüngste Lesung von Mietverträgen und Mietanpassungen.

2026-09-29: `lib/vertrag.ts`: `BelegEntfernt` mit `geloest`, `Aufteilung`,
`BelegAufgeteilt`, `AufteilungAbgebrochen` mit `erledigt`, der Zugang
`belegAufteilen`, und `anschluss_grund` führt
die Werte `zustimmung` und `von_hand_geloest`. Die Spalte ist Text ohne
Prüfregel; eine Migration braucht keiner der beiden. `lib/server/protokoll.ts`:
die Handlungen `beleg.geloest` und `beleg.abgespalten`. Neue Route
`app/api/belege/[id]/aufteilen/route.ts`. Die Antwort beim Entfernen trägt
zusätzlich `geloest`; wer sie nicht liest, merkt nichts.

2026-09-29: `lib/beleg/benennung.ts` bekommt `angabenFuerDenNamen`; die
Auswahl der gelesenen Angaben stand bis dahin in `lib/server/belege.ts` und ist
jetzt ohne Datenbank geprüft. Die Schwelle übergibt weiter der Server.
Bestehende Namen ändern sich rückwirkend, weil sie nicht gespeichert werden
(ADR 0150, Folgen): ein Vertrag, der „Mietvertrag 2“ hieß, heißt ab dem
Einspielen nach seinem Mieter. ADR 0150 liegt im Bereich der Oberfläche und ist
deshalb hier nicht fortgeschrieben.

2026-09-29: **Gemessen, ohne Modellaufruf.** Am Bestand aus ADR 0058 (124
Aufnahmen, Einordnung und Seitentexte aus den abgelegten Antworten,
Aufnahmereihenfolge): vorher 31 Anschlüsse, nachher 28. Die 24 über die
Seitenangabe bleiben alle. Die Textregeln aus Entscheidung 2 bis 4, die
Kennung und die verwandten Paare ändern am Bestand nichts. Die Artregel nimmt
drei weg: zweimal ein Blatt anderer Art hinter einer Rechnung, die sich selbst
„Seite 1 von 1“ nennt — ein Lieferschein und ein Leistungsnachweis, zwei
Dokumente —, und einmal die zweite Seite der Hinweise eines Messdienstes, die
als `eigene_abrechnung` eingeordnet war. **Die dritte war eine echte
Fortsetzung**; sie steht jetzt als eigenes Dokument da. Das ist die
Fehlerrichtung, die ADR 0058 will, und sie ist sichtbar. An den zwölf gelesenen
Dateien vom 2026-09-29: vorher die zwei nachstellbaren falschen Anschlüsse,
nachher keiner — mit und ohne Artregel. Der dritte Fall ist nicht
nachzustellen, seine Zeilen sind gelöscht.

2026-09-29: Wer eine Fotoserie ganz loswerden will, entfernt jedes Blatt; eine
Sammelaktion kann die Oberfläche später anbieten. Serverseitig trägt sie das
Aufteilen schon: alle Dateien unter `entfernen`.

2026-09-29: Was die Oberfläche braucht, ist nicht gebaut und gehört ihr: die
Rückfrage des Aufteilens mit der Liste der Dateien eines Dokuments, je Datei
entfernen oder abspalten, und danach sofort das Lesen für `neu_zu_lesen`; nach
dem Entfernen die gelösten Dokumente aus `geloest` nennen. Diese werden gelesen,
wenn der Vermieter den Schritt wieder abschickt. Die angehängten Dateien eines
Kopfes stehen schon heute in der Liste unter `seiten`.

2026-09-29: Entscheidung und Code stehen in derselben Einreichung, entgegen
`ABLAUF.md` („Eine Einreichung mit einer Entscheidung enthält keinen Code“).
Ausdrücklich festgelegt von Lasse am 2026-09-29, nachdem auf die Regel und
ihren Grund hingewiesen worden war; die Entscheidung liegt in seinem Bereich
und braucht keine Freigabe.

2026-10-05: Das Zusammenfügen nach ADR 0278 lässt bestätigte Dokumente und von
Hand abgespaltene Blätter ganz aus (Entscheidung 7 und 9), schreibt in der
Reihenfolge aus Entscheidung 6 ohne Kette um und prüft die Antwort des Modells
mit `artenVertraeglich` als Grenze gegen das Modell. Ein Erhöhungsschreiben,
am Text erkannt, kommt nie in einen Vertrag; eine Vertragsseite, die die
Einordnung allein als Mietanpassung liest, bleibt im Vertrag, wenn sie ihn
über „Seite x von y“ oder fortlaufende Paragraphen fortsetzt (ADR 0278,
Festlegung 13).

2026-10-05: Der Rückweg des Umhängens (`stelleWiederHer`) schreibt nur noch
bedingt zurück: eine Zeile nur, wenn sie noch trägt, was das Umhängen schrieb,
und nur, wenn dabei keine Kette entsteht (zweite Durchsicht zu ADR 0278). Eine
Zeile, deren Schreiben nicht ankam, wird nicht mehr zurückgeschrieben.

2026-10-09: Entfernen und Aufteilen mit `entfernen` lassen sich eine
Viertelstunde lang zurückholen, und die Rückfrage vor dem Entfernen eines
nicht bestätigten Dokuments entfällt (ADR 0330, Issue #921). Punkt 8 gilt
weiter: entfernt wird genau die eine Datei.

## Offene Punkte

2026-09-29: **Vorschlag aus #460, nicht entschieden:** eine mehrseitige
PDF-Datei nie als Folgeseite einer anderen Datei behandeln. Alle drei Fälle vom
2026-09-29 waren eigenständige PDFs.

2026-09-29: **Vorschlag aus #460, nicht entschieden:** an einen Kopf, dessen
letzte Seite „Seite N von N“ trägt, nichts hinten anhängen. Das Spiegelbild —
vor ein Dokument, das „Seite 1 von N“ trägt, nichts vorn anhängen — würde den
Pfad aus #461 ganz schließen; Entscheidung 5 macht ihn nur ungefährlich. Im
Bestand hingen zwei der drei von der Artregel getrennten Blätter an einer
Rechnung „Seite 1 von 1“; „nach Seite N von N nichts“ hätte sie ebenso
getrennt.

2026-09-29: **Sammel-PDFs trennen**, nicht entschieden: eine Datei mit zwei
Schreiben (am 2026-09-29 zweimal) wird weiter als ein Dokument gelesen. Der
Vorschlag aus #460 ist, die Art je Seite zu erkennen und einen Wechsel als
Grenze vorzuschlagen. Ob dafür ein Modell in Frage kommt, steht in #474.

2026-09-29: Die Namensangaben der eigenen Betriebskostenabrechnung haben
dieselbe Lücke wie die des Mietvertrags: ihr geprüfter Vorschlag führt
`objektStrasse`, `einheitBezeichnung`, `von` und `bis`, die Benennung liest
`objekt_strasse`, `einheit_bezeichnung` und `abrechnungszeitraum_von`. Ohne
zugeordnetes Haus heißt sie deshalb „Betriebskostenabrechnung 1“ statt nach
Anschrift und Jahr (ADR 0150). Nicht Teil dieser Einreichung.

2026-09-29: Verwaiste Dateien aus der Zeit vor dieser Entscheidung — Dateien
unter `eingang/` und `anzeige/`, deren Zeile mit einem Kopf gelöscht wurde —
liegen weiter im Speicher. Ein einmaliges Aufräumen ist in #462 vorgeschlagen
und nicht gebaut.

2026-09-29: Vor dieser Entscheidung konnte ein bestätigter Kopf zum Teil eines
anderen Dokuments werden. Ob es solche Dokumente in der Datenbank gibt, ist
nicht nachgesehen. Abspalten bekommt sie auseinander, und entfernt der
Vermieter den Kopf, wird das bestätigte Blatt ebenso eigenständig; in beiden
Fällen behält es seine Lesung.

2026-09-29: Scheitert beim Aufteilen eine einzelne Datei, ist alles davor
vollständig und vermerkt, und die Absage nennt es unter `erledigt`. Ein zweiter
Aufruf mit denselben Kennungen weist die schon behandelten als fremd ab; er
muss die übrigen nennen. Scheitert das Entfernen eines Kopfes an seiner Zeile,
bleiben seine schon gelösten Blätter gelöst, und er selbst trägt bis zum
zweiten Versuch noch die vereinigte Lesung und Blattzahl von vorher.

2026-09-29: **Wettlauf mit dem Lesen im Hintergrund**, aus der zweiten
Durchsicht, nicht gebaut: liest die Oberfläche Dateien, während der Vermieter
einen Kopf entfernt, kann sich ein eben gelöstes Blatt wieder an diesen Kopf
hängen, bevor seine Zeile gelöscht ist, und geht dann über die Kaskade mit.
Ohne Transaktion (ADR 0005) nicht auszuschließen; ein Schutz wäre, einen Kopf
beim Entfernen zuerst selbst zu vermerken.

2026-09-29: **Rückgaben, die nur ins Protokoll gehen**, aus der zweiten
Durchsicht: scheitert das Zurücksetzen nach einer gescheiterten eigenen Lesung
oder das Entfernen einer vereinigten Lesung, deren Kopf nicht fortzuschreiben
war, steht das im Protokoll des Servers, und sonst geschieht nichts. Im ersten
Fall bleibt ein Dokument für sich ohne Lesung, das beim nächsten Mal gelesen
wird; im zweiten eine vereinigte Lesung, die neuer ist als ihr Kopf.

2026-09-29: **Der Feldabgleich verliert seine Vergleichslesung**, aus der
zweiten Durchsicht, nicht gebaut: wird die Bestätigung eines Dokuments
zurückgenommen und es danach aufgeteilt oder ein Kopf entfernt, löscht das die
vereinigten Lesungen am Kopf und die Lesungen gelöster Blätter — auch die, auf
die der Feldabgleich der früheren Übernahme verweist (ADR 0173).

2026-09-29: Bricht das Lesen zwischen dem Anhängen und der vereinigten Lesung
ab — ein abgebrochener Prozess, kein Fehler, den der Rückweg sieht —, hängt das
Blatt am Kopf, und dessen vereinigte Lesung und Blattzahl stehen noch auf dem
Stand davor, bis das nächste Blatt angehängt oder das Dokument aufgeteilt wird.

2026-09-29: Die vier Zeilen für die Unterschrift (`UNTERSCHRIFTZEILEN`), die
drei für den Randaufdruck und die fünfzehn für die Zustimmungsseite sind
gesetzt und nicht gemessen, und die Muster des Randaufdrucks kennen die
Vordrucke vom 2026-09-29 und sonst keine. `leistungsnachweis` hinter
`mietvertrag` ist nicht gemessen.
