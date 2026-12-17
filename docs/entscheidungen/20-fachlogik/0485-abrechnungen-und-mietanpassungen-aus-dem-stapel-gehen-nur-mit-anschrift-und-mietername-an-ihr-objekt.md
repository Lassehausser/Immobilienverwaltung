---
id: 0485
titel: Abrechnungen und Mietanpassungen aus dem Stapel von „Objekt anlegen“ gehen nur dann an ein Objekt, wenn Anschrift und Mietername passen; begleitende Dokumente folgen ihrem Dokument, und je Objekt zählt der Server
status: entschieden
datum: 2026-11-11
bereich: fachlogik
betrifft:
  - lib/server/stapel-zuordnen.ts
  - lib/server/eigene-abrechnung.ts
  - lib/server/mietanpassung.ts
  - lib/server/belege.ts
  - lib/vertrag.ts
  - lib/meldungen.ts
grundlage: []
verwandt: [0226, 0228, 0294, 0324, 0352, 0391, 0481]
ersetzt:
geprueft: entfaellt
---

## Kontext

Issues #1652 und #1365, Testlauf „Objekt anlegen“ vom 2026-11-10. Lasse hat
128 Fotos in einem Stapel hochgeladen, darunter zwei Mietverträge, zwei eigene
Betriebskostenabrechnungen 2024 und eine Mietanpassung. Nach dem Anlegen beider
Objekte ordnete der Server 44 Rechnungen zu (ADR 0481). Die beiden
Abrechnungen bekamen kein Objekt: `artMitKosten` schließt die Arten aus, die
ihr Haus „selbst erkennen“ (Mietvertrag, Mietanpassung, eigene Abrechnung),
und beim Stapel tut das niemand. Leistungsnachweise und Informationsblätter
tragen keine Kosten und blieben ebenso liegen. Ohne die Vorjahresabrechnung am
Objekt fehlt die Umlagepraxis für die erste eigene Abrechnung.

Die eine Abrechnung gehört zur Eigentumswohnung und ihrer Mieterin. Die andere
gehört zu einem Nachbarhaus des Reihenhauses, das nicht angelegt ist: dieselbe
Straße, dieselbe Postleitzahl, eine andere Unternummer. Die Anschrift allein
trennt die beiden nur an dieser Unternummer.

Dazu #1365: Auf einer eigenen Abrechnung stand „Kein Objekt erkannt“, mit dem
Verdacht, gelesen sei die Anschrift des Absenders. An den Lesungen vom
2026-11-10 ist es genauer zu sehen: das Modell hat in beiden Abrechnungen die
Anschrift des Hauses in die Felder geschrieben, wie der Fragebogen es verlangt.
Der Hausvorschlag beim Lesen (`vorschlagAusText`) sucht aber im ganzen Text,
und dort steht im Briefkopf die Anschrift des Vermieters, die eines seiner
eigenen Häuser ist. Beide Abrechnungen bekamen so dieses Haus vorgeschlagen,
als `sicher`.

Lasse hat am 2026-11-10 mit den Testfällen entschieden: die Abrechnung der
Eigentumswohnung kommt an deren Objekt, die des Nachbarhauses bleibt ohne
Objekt mit dem Satz, dass das Haus nicht angelegt ist; zugeordnet wird über
Anschrift **und** Mietername; Leistungsnachweise und Informationsblätter
bekommen das Haus des Dokuments, zu dem sie gehören; die Liste je Haus
zusammengefasst. Am 2026-11-11 kam #1365 dazu.

## Entscheidung

**1. Eigene Abrechnungen.** Nach dem letzten Vertrag (ADR 0481, Punkt 1) geht
eine ungeprüfte eigene Abrechnung des Stapels ohne Objekt an ein Objekt nur,
wenn beides gilt:
- die Anschrift aus ihren Feldern (`objekt_strasse` bis `objekt_ort`, die
  Liegenschaft) passt nach der Regel aus ADR 0228 `sicher` zu genau diesem
  Objekt, nie die aus dem freien Text;
- der Name eines Mieters vom Blatt passt zu einem Mietverhältnis dieses
  Objekts, das im Nutzungs- oder Abrechnungszeitraum läuft (ADR 0324, Punkt 4).

Gesetzt wird nur das Objekt am Dokument. Welche Wohnung und welches
Mietverhältnis es ist, schlägt die Prüfseite vor wie bisher, und die
Abrechnung bleibt zu prüfen.

**2. Mietanpassungen.** Ein ungeprüftes Schreiben des Stapels ohne Objekt geht
an das Objekt des Mietverhältnisses, das die Regel aus ADR 0226 vorbelegt:
genau eines mit Anschrift, Datum und genauem Empfänger. Trägt die Datei
mehrere Schreiben, müssen alle auf dasselbe Objekt zeigen. Ein Ziel, das nur
ein noch nicht übernommener Vertrag ist, zählt nicht.

**3. Begleitende Dokumente.** Ein Leistungsnachweis oder ein Informationsblatt
ohne Objekt bekommt das Objekt des Dokuments, zu dem er gehört: ist er ein
Blatt eines anderen, folgt er ihm ohnehin (ADR 0263); sonst, wenn Absender
und Datum genau denen von Dokumenten des Stapels mit Objekt gleichen und diese
alle dasselbe Objekt haben, dieses; sonst nach der Regel für Rechnungen
(ADR 0481, Punkt 3).

**4. Ohne Objekt, mit Grund.** Bleibt ein Dokument des Stapels ohne Objekt,
nennt der Server den Grund mit einer Kennung aus dem Katalog: das Objekt ist
nicht angelegt, der Name passt nicht, die Anschrift passt nur ungefähr, sie
passt zu mehreren, oder es ist keine gelesen. „Nicht angelegt“ heißt: die
Anschrift passt zu keinem Objekt, oder nur ungefähr und der Name zu keinem
Mietverhältnis dort.

**5. Aus einer Abrechnung ohne Objekt entsteht nichts.** Keine Umlagepraxis,
keine Ablage ins Archiv, kein Vorschlag eines Objekts, bis der Vermieter eines
wählt (#942, ADR 0391).

**6. Je Objekt zählt der Server.** Die Antwort der Stapelzuordnung nennt je
Objekt die Dokumente des Stapels, wie viele übernommen und wie viele zu prüfen
sind, die eigenen Abrechnungen, die zu prüfen sind, und die Dokumente ohne
Objekt mit Grund. Die Seite zählt nicht.

**7. Beim Lesen gilt die gekennzeichnete Anschrift zuerst** (#1365). Der
Hausvorschlag beim Lesen eines Dokuments ohne Objekt sucht in der Anschrift
aus den Feldern der Lesung, wo es eine gibt, und erst sonst im ganzen Text.
Das ist die Regel, die die Liste und die Rechnungsmaske seit ADR 0352 schon
haben.

**8. Ohne Karte übernommen werden weiter nur Dokumente mit Kosten**
(ADR 0481, Folgen vom 2026-11-09). Abrechnungen und Mietanpassungen bleiben zu
prüfen, auch wenn sie jetzt ein Objekt haben.

## Begründung

Zu Punkt 1 und 2 (Lasse): Die Anschrift allein unterscheidet zwei Häuser
derselben Straße manchmal nur an einer Unternummer, und die ist auf einem Foto
leicht verlesen. Der Name des Mieters ist ein zweites, unabhängiges Zeichen.
Eine Abrechnung am falschen Mietverhältnis wäre der teuerste Fehler dieser
Einreichung: aus ihr entstünde die Umlagepraxis eines fremden Hauses. Bei der
Mietanpassung ist die Regel aus ADR 0226 schon so abgewogen; sie wird nur
früher angewandt.

Zu Punkt 1, nur das Objekt: Die Wohnung zu wählen kann die Prüfseite schon
(ADR 0324). Ein zweiter Weg, der sie still setzt, wäre eine zweite Regel für
dieselbe Frage.

Zu Punkt 3 (Lasse): Ein Leistungsnachweis gehört zu einer Rechnung, nicht zu
einer Anschrift. Absender und Datum zusammen sind das Zeichen, das am Blatt
steht; der Absender allein trifft jede Rechnung desselben Handwerkers in jedem
Haus. Am Stapel vom 2026-11-10 trugen die meisten Leistungsnachweise kein
Datum; dann bleibt die Anschrift.

Zu Punkt 4 und 6: Der Vermieter will wissen, warum ein Dokument liegt, und
nicht 113 Zeilen lesen. Was als Grund dasteht, kann nur der Server wissen.

Zu Punkt 7: Wohnt der Vermieter in einem seiner Häuser, steht dessen Anschrift
in jedem Briefkopf, den er selbst schreibt. ADR 0481 hat das für Rechnungen
schon gesagt; für den Vorschlag beim Lesen galt es noch nicht.

## Verworfene Alternativen

**Die Anschrift allein, wie bei Rechnungen.** Hätte die Abrechnung des
Nachbarhauses dem Reihenhaus zugeordnet, sobald die Unternummer verlesen ist
(Testfall, „Darf nicht“).

**Auch die Wohnung setzen.** Siehe Begründung; die Prüfseite schlägt sie vor.

**Begleitende Dokumente nach dem Absender allein.** Siehe Begründung.

**Die Abrechnung des nicht angelegten Hauses ins Archiv legen.** Ob das Haus
noch angelegt wird, weiß nur der Vermieter; ins Archiv legt er sie selbst
(ADR 0391).

**Das Lesen der Abrechnung ändern.** Der Fragebogen verlangt schon „die
Anschrift der Liegenschaft und nicht die des Absenders“, und an beiden
Lesungen vom 2026-11-10 hat das gehalten.

## Folgen

- Die Zuordnung hängt in `rechnungenDesStapelsZuordnen`
  (`lib/server/stapel-zuordnen.ts`) hinter den Rechnungen. Die reinen Regeln
  stehen daneben; die Anschrift der Abrechnung prüft `eigene-abrechnung.ts`,
  das Schreiben `mietanpassung.ts`, mit deren bestehenden Funktionen.
- `StapelZugeordnet` (`lib/vertrag.ts`) bekommt die Zählung je Objekt und die
  Dokumente ohne Objekt mit Grund dazu. Was es schon gab, bleibt.
- Neue Kennungen in `lib/meldungen.ts`; den Wortlaut entscheidet die
  Oberfläche.
- Keine Migration.
- Die Anzeige auf der Seite, der erste Knopf nach dem Anlegen und die
  zusammengefasste Liste gehören Nico (#1652, Punkte 4 und 5).
- 2026-11-11: Punkt 1 und Punkt 8, Satz 2 sind durch ADR 0491 ersetzt. Hat
  das Objekt an der Anschrift genau eine Einheit, genügt die Anschrift,
  solange kein fremder Mietername lesbar ist; bei
  mehreren muss der Mietername oder die Lage eindeutig zu einer passen, sonst
  fragt das System nach dem Objekt. Eine sauber gelesene eigene Abrechnung
  des Stapels wird nach dem Zuordnen ohne Karte übernommen (ADR 0204).
  Mietanpassungen und die übrigen Punkte bleiben, wie sie sind.
- 2026-11-11: Gebaut. Die Regel der eigenen Abrechnung steht einmal, rein, in
  `lib/server/eigene-abrechnung.ts` (`zielDerAbrechnung`, seit ADR 0491) und
  bedient den Stapel, das Objekt ohne Karte und den Grund auf der Prüfseite
  (`ohne_objekt_grund`); die Rückfrage zum Objekt bekommt den Grund mit
  (`lib/rueckfragen.ts`). Die übrigen Regeln stehen in
  `lib/server/stapel-zuordnen.ts`, gelesen wird mit `abrechnungImStapel` und
  `schreibenImStapel`. Der Hausvorschlag beim Lesen sucht über
  `suchtextBeimLesen` (`belege.ts`) wie `objektfrageAus`.
- 2026-11-11: `zugeordnet` bleibt bei den Dokumenten mit Kosten, weil die Seite
  sie als Rechnungen zeigt; die übrigen stehen in `weitere_zugeordnet`.
  `je_objekt`, `ohne_objekt` und `weitere_zugeordnet` sind im Vertrag
  optional, bis Anbindung und Nachbau sie durchreichen.
- 2026-11-11: Absender und Datum (Punkt 3) werden gegen die Köpfe der Station
  `stammdaten` mit Objekt in der Datenbank gehalten, auch übernommene.
- 2026-11-11: Die Zahlen je Objekt (Punkt 6) zählen alle Köpfe der Station mit
  diesem Objekt in der Datenbank, und `nachzuordnen` nennt auch die eigenen
  Abrechnungen und Mietanpassungen mit Objekt: nach dem Neuladen stehen
  dieselben Zahlen da.
- 2026-11-11: Gründe bei einer Mietanpassung, Festlegung beim Bauen: zeigen die
  Briefe auf verschiedene Objekte, mehrere; steht der Empfänger genau in einem
  noch nicht übernommenen Vertrag, `mieter_in_offenem_vertrag`; sonst die
  Anschrift des Briefes gegen die Mietverhältnisse (keine, keines, mehrere,
  sonst `mieter_passt_nicht`). Jeder Brief muss vorbelegt sein.
- 2026-11-11: `beleg.objekt_erkannt` trägt die Regel (`eigene_abrechnung`,
  `schreiben`, `absender_und_datum`, `anschrift`).

## Offene Punkte

- Ein Leistungsnachweis ohne Datum und ohne gekennzeichnete Anschrift bleibt
  ohne Objekt. Ob ihn der Absender allein einem Objekt zuordnen soll, wenn
  dieser Absender im Stapel nur in einem Objekt vorkommt, ist nicht gefragt.
- 2026-11-11: Der Lieferschein trägt wie Leistungsnachweis und
  Informationsblatt keine Kosten, ist aber nicht unter den begleitenden
  Dokumenten aus Punkt 3 und bleibt ohne Objekt ohne Grund.
