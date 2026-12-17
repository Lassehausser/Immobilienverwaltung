---
id: 0300
titel: Die Miteigentumsanteile werden schon aus der alten Betriebskostenabrechnung gelesen und an Haus und Wohnung als Vorschlag geführt
status: entschieden
datum: 2026-10-06
bereich: fachlogik
betrifft:
  - lib/beleg/eigene-abrechnung-schema.json
  - lib/beleg/pruefung.ts
  - lib/server/eigene-abrechnung.ts
  - lib/server/stammdaten.ts
  - lib/vertrag.ts
grundlage: []
verwandt: [0098, 0230, 0232, 0272, 0294]
ersetzt:
geprueft: entfaellt
---

## Kontext

Lasse hat am 2026-10-05 die Einrichtung mit echten Unterlagen durchlaufen
(Issue #735). Die eigene Betriebskostenabrechnung 2024 einer Dachgeschoss-
wohnung verteilt acht von zwölf Kostenarten nach Miteigentumsanteilen. Auf dem
Blatt stehen dazu im Kopf „Ihre Miteigentumsanteile 207,00“ und in der Tabelle
je Kostenart „Gesamteinheiten 1.000,00 MEA“.

Gespeichert wurde daraus: das Haus habe **1** Einheit, die Wohnung **207 m²**.
Beides ist falsch, und beides kam aus einer Abrechnung, die richtig gelesen
aussah. Drei Ursachen:

1. Ganze Zahlen werden gelesen, indem die erste Ziffernfolge genommen wird.
   Aus „1.000,00“ wird so die 1. Das trifft jede vierstellige Anzahl in
   deutscher Schreibweise.
2. Der Fragebogen der eigenen Abrechnung kennt keine Miteigentumsanteile. Das
   Modell hat die 1.000 dorthin gelegt, wo eine Gesamtzahl stand: in die
   Einheiten.
3. Die Bezugsgröße der Wohnung im Kopf ist als Fläche gefragt und wird als
   Fläche gespeichert. Die 207 Anteile wurden so zu 207 m².

Lasse hat dazu am 2026-10-05 entschieden: Die Miteigentumsanteile werden
eigentlich erst beim Erstellen der Betriebskostenabrechnung abgefragt, aus der
Hausgeldabrechnung (ADR 0230). Stehen sie schon auf der alten
Betriebskostenabrechnung, sollen sie dort schon abgelesen werden. Am
2026-10-06 hat er die Ablage gleich mit verlangt, nicht erst nach der
laufenden Arbeit an der Übernahme (#744).

## Entscheidung

1. **Ganze Zahlen werden in deutscher Schreibweise gelesen.** Der Punkt trennt
   Tausender, das Komma Nachkommastellen. „1.000,00“ ist 1000. Eine Anzahl mit
   Nachkommastellen, die nicht null sind, ist keine Anzahl und wird nicht
   gelesen.
2. **Der Fragebogen der eigenen Abrechnung fragt die Miteigentumsanteile
   eigens ab**: die des ganzen Hauses und die der abgerechneten Wohnung, mit
   Fundstelle. Bei der Zahl der Einheiten und bei der Fläche der Wohnung steht
   ausdrücklich, dass Miteigentumsanteile nicht dorthin gehören.
3. **Gelesene Anteile werden mit der eigenen Abrechnung gespeichert**, neben
   Fläche, Personen und Einheiten, mit bis zu vier Nachkommastellen wie an
   Haus und Wohnung (ADR 0232).
4. **An Haus und Wohnung sind sie ein Vorschlag, nie ein Eintrag.** Ist der
   Anteil am Haus oder an der Wohnung leer, nennt der Server beim Laden der
   Stammdaten den gelesenen Wert, mit der Abrechnung, aus der er stammt. Es
   gilt die jüngste eigene Abrechnung, die einen Wert nennt. Eingetragen wird
   er erst, wenn der Vermieter ihn übernimmt und speichert. Ein eingetragener
   Anteil wird nie überschrieben, auch nicht von einem anderen gelesenen.

## Begründung

**Warum schon jetzt lesen, wenn die Anteile erst bei der Abrechnung gebraucht
werden.** Sie stehen auf dem Blatt, und der Vermieter hat es gerade
hochgeladen. Später fragt das System nach einer Zahl, die es schon gesehen
hat. Und gelesen werden die Anteile ohnehin, nur eben in die falschen Felder.
Das Lesen in eigene Felder ist die Berichtigung.

**Warum ein Vorschlag und kein Eintrag.** Eine gelesene Zahl ist eine Lesung.
Nach ADR 0098 entsteht aus der eigenen Abrechnung nie eine Kostenzeile, und
was die Abrechnung später rechnet, soll der Vermieter gesehen haben. Der
Anteil verteilt bei einer Wohnungseigentümergemeinschaft acht von zwölf
Kostenarten; still übernommen, wäre ein verlesener Anteil ein verteilter
Fehler.

**Warum an den Stammdaten und nicht an der Frage der Abrechnung.** Das
Hindernis „keine Miteigentumsanteile“ beim Erstellen der Abrechnung führt den
Vermieter heute ins Objektformular. Dort trägt er die Anteile ein. Steht der
Vorschlag dort, kommt er an genau der Stelle an, an der die Frage beantwortet
wird, ohne dass die Abrechnung selbst etwas davon wissen muss.

**Warum die jüngste Abrechnung.** Miteigentumsanteile ändern sich selten.
Wenn doch, ist die jüngste Angabe die geltende. Zwei verschiedene Werte in
zwei Jahren sind ein Grund, genau hinzusehen, aber kein Grund, keinen
Vorschlag zu machen; der Vorschlag nennt seine Herkunft.

## Verworfene Alternativen

**Nur das Lesen, die Ablage nach #744.** Am 2026-10-06 vorgeschlagen, weil die
Übernahme der eigenen Abrechnung gleichzeitig umgebaut wird. Lasse hat die
Ablage gleich gewollt, mit Absprache zwischen den Sitzungen. Die beiden
Änderungen berühren verschiedene Stellen.

**Die Anteile nie ablegen, nur lesen.** Dann bliebe die Frage beim Erstellen
der Abrechnung, wie sie ist, und die Zahl in der Lesung stünde ungenutzt da.

**Den Anteil bei fehlendem Eintrag direkt eintragen.** Siehe Begründung.

**Die Bezugsgröße allgemein deuten** („207 m²“ oder „207 MEA“ an der
Einheit des Wertes erkennen). Die Einheit steht im Kopf oft nicht dabei, und
die Spalte heißt Fläche. Ein eigenes Feld ist ehrlicher als eine Deutung.

## Folgen

- Bestehende Lesungen bleiben, wie sie sind. Eine eigene Abrechnung, die vor
  dieser Entscheidung gelesen wurde, trägt die falschen Werte weiter, bis sie
  neu gelesen wird.
- Die Oberfläche zeigt den Vorschlag im Objektformular mit seiner Herkunft und
  einem Knopf zum Übernehmen. Das ist Nicos Hälfte.
- Neue Prüfung am Blatt: der Anteil der Wohnung liegt über dem des Hauses
  (`eigene_mea_groesser_gesamt`), nach ADR 0155 eingestuft als
  `werte_widersprechen`, Gewicht leicht, wie die Fläche gegen die
  Gesamtfläche.
- Nennt das Blatt dieselbe Zahl als Anteil der Wohnung und als ihre Fläche,
  oder als Anteile des Hauses und als Zahl der Einheiten, gilt sie nur als
  Anteil. Genau so waren am 2026-10-05 die falschen Werte entstanden.
- 2026-10-06, Berichtigung zur Zeile davor, aus der Durchsicht: Die Fläche
  bleibt stehen, wenn das Blatt daneben eine Gesamtfläche nennt. In mancher
  Eigentümergemeinschaft sind die Anteile die Wohnfläche, und dann stimmen
  beide Zahlen zu Recht überein.
- 2026-10-06: Die Karte der Oberfläche, über die der Vermieter eine Abrechnung
  selbst übernimmt, reicht die Anteile noch nicht mit. Bis Nico sie anbindet,
  werden sie nur auf dem Weg ohne Karte gespeichert. Ein abweichender Anteil
  zählt deshalb nicht als Berichtigung des Gelesenen.
- 2026-10-07: Eine Abrechnung, die ohne Blick uebernommen wurde, hat keine
  Wohnung (ADR 0206), und damit gab es fuer die Wohnung keinen Vorschlag (#784,
  Lauf vom 2026-10-06). Seither sucht `mitWohnungDesBlattes` in
  `lib/anteilsvorschlag.ts` die Wohnung aus der Lage des Blattes, nach
  derselben Regel wie die Umlage (`waehleEinheit`), nur fuer den Vorschlag.
  An der Abrechnung wird nichts eingetragen.

## Offene Punkte

- Ob die Hausgeldabrechnung des Verwalters (ADR 0230) ebenfalls gelesen wird,
  um denselben Vorschlag zu machen, ist nicht Teil dieser Entscheidung.
