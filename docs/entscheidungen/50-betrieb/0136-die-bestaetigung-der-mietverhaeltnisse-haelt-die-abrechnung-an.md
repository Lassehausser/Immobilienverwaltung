---
id: 0136
titel: Die Bestätigung der Mietverhältnisse hält die Abrechnung an, und was sich geändert hat, wird dort nachgetragen
status: ersetzt
datum: 2026-09-20
bereich: betrieb
betrifft:
  - lib/server/abrechnung.ts
  - lib/server/pruefung.ts
  - lib/vertrag.ts
  - app/(anwendung)/abrechnungen/[id]/(lauf)/pruefen/page.tsx
grundlage: []
verwandt: [0030, 0049, 0066, 0075, 0119, 0122]
ersetzt:
geprueft: entfaellt
---

## Kontext

Beim Test am 2026-09-20 kam ein Mietvertrag mit zwei Mietern herein, und die
Frage dahinter war größer als der Lesefehler: **ein Mietvertrag sagt, wie es
beim Einzug war.** Ob heute drei Personen in der Wohnung leben, ob die
Vorauszahlung inzwischen erhöht wurde, ob der Mieter im Lauf des Jahres
gewechselt hat — das steht in keinem Blatt, das die Einrichtung liest. Es
fällt frühestens auf, wenn eine alte Abrechnung hochgeladen wird, und sonst
gar nicht.

Das Datenmodell ist darauf vorbereitet. Personenzahl und Vorauszahlung sind
Zeitreihen am Mietverhältnis (ADR 0030), die Kaltmiete ebenso (ADR 0075), und
eine gelesene Mietanpassung wird zur Stufe (ADR 0119). Es fehlt nicht der Ort
für die Änderung, sondern der **Anlass, sie einzutragen**.

Auch den Anlass gibt es zur Hälfte. Der Schritt „Prüfen" des Abrechnungslaufs
zeigt seit ADR 0066 je Mietverhältnis Nutzungszeitraum, Personen und
Vorauszahlung, und der Vermieter hakt „Angaben geprüft" an; die Aussage liegt
in `abrechnung_pruefung` mit der Art `mietverhaeltnis`, an Objekt und Jahr. Zwei
Dinge tut dieser Schritt nicht:

**Er hält nichts auf.** Die Seite sagt: „Sie können weitergehen. Was offen
ist, bleibt hier stehen, bis es bestätigt ist." Der Server fragt beim Rechnen
nicht nach der Bestätigung. Eine Abrechnung kann also entstehen, ohne dass
jemand angesehen hat, mit wie vielen Personen sie rechnet.

**Er lässt nichts ändern.** Stimmt eine Angabe nicht, verweist der Erklärtext
auf „beim Objekt unter Mietverhältnisse". Wer dorthin geht, verlässt den Lauf,
muss wissen, dass eine Änderung eine neue Stufe mit Datum ist und keine
Korrektur der alten, und findet den Weg zurück selbst.

## Entscheidung

**Eine Abrechnung entsteht erst, wenn jedes Mietverhältnis im Zeitraum für
dieses Jahr bestätigt ist.** Fehlt eine Bestätigung, rechnet der Server nicht
und nennt das Mietverhältnis als Grund — dieselbe Bauart wie der ungeprüfte
Beleg aus ADR 0122.

**Bestätigt werden die Angaben, die sich seit dem Vertrag geändert haben
können und in die Abrechnung eingehen: die Personenzahl, die Vorauszahlung und
wer im Zeitraum Mieter war** (Beginn, Ende, Wechsel). **Die Wohnfläche gehört
nicht dazu**; sie ändert sich nicht.

**Zu jeder dieser Angaben gibt es an Ort und Stelle zwei Antworten: „stimmt"
und „hat sich geändert ab …".** Die zweite schreibt eine neue Stufe in die
Zeitreihe, mit dem genannten Datum, und überschreibt nichts. Ein
Mieterwechsel beendet das Mietverhältnis zum genannten Tag; das neue wird
angelegt wie jedes andere.

**Eine Bestätigung gilt für den Stand, auf den sie gegeben wurde.** Ändert
sich danach eine der bestätigten Angaben im Zeitraum — durch eine nachgetragene
Stufe, eine übernommene Mietanpassung, ein geändertes Enddatum —, ist das
Mietverhältnis wieder offen.

Die übrigen Punkte des Schritts bleiben, was sie sind: die Frist und die
Vollständigkeit der Kostenarten warnen und sperren nicht (ADR 0066).

## Begründung

**Die Personenzahl ist ein Umlageschlüssel und die Vorauszahlung steht im
Ergebnis.** Beide gehen unmittelbar in die Zahl ein, die der Mieter bezahlen
soll. Eine Rechnung mit der Personenzahl vom Einzug ist nicht ungenau, sondern
falsch, und zwar zulasten aller anderen Mieter im Haus.

**Das System kann es nicht wissen.** Für einen ungeprüften Beleg gibt es ein
Blatt, an dem sich etwas messen lässt. Für „es wohnt inzwischen ein Kind mehr
dort" gibt es nichts. Der einzige, der es weiß, ist der Vermieter, und der
einzige verlässliche Moment, ihn zu fragen, ist der vor der Abrechnung.

**Eine Warnung, die man übergehen kann, wird übergangen.** AGENTS.md sagt es
für die Freigabe: ein Pflichtschritt und keine Bestätigungsabfrage, die man
wegklickt. Hier gilt dasselbe eine Stufe früher. Die Freigabe am Ende
(ADR 0027, 0066) bestätigt das Ergebnis; ob die Eingaben stimmen, sieht man
einem Ergebnis nicht an.

**Ändern am selben Ort, weil der Weg sonst nicht gegangen wird.** Wer zum
Bestätigen aufgefordert wird und merkt, dass etwas nicht stimmt, hat genau
dann die Angabe im Kopf: „seit März zu dritt". Die Frage nach dem Datum macht
außerdem aus der Korrektur von selbst eine Stufe — der Vermieter muss das
Modell der Zeitreihe nicht kennen, um es richtig zu füllen.

**Die Fläche bleibt draußen**, weil jede Zeile in einer Pflichtbestätigung
ihren Preis hat: je mehr bestätigt werden soll, desto eher wird blind
bestätigt. Aufgenommen ist, was sich ohne Zutun des Vermieters ändert.

## Verworfene Alternativen

**Bei der Warnung bleiben, wie heute.** Verworfen aus dem Grund oben. Dazu
kommt: der Server rechnet heute, ohne die Bestätigung zu kennen — die Aussage
des Vermieters wird eingesammelt und an der einzigen Stelle, an der sie zählt,
nicht gelesen.

**Ein Schalter am Mietverhältnis „Angaben haben sich seit dem Vertrag
geändert".** Das war der erste Gedanke. Er sagt nur, **dass** etwas anders ist,
nicht was und nicht seit wann, und er wird einmal gesetzt und nie wieder
angesehen. Die Zeitreihe kann beides schon.

**Einmal bei der Einrichtung fragen, ob der Vertrag noch dem heutigen Stand
entspricht.** Löst den ersten Tag und nichts danach. Personen ändern sich
jedes Jahr wieder.

**Die Angaben aus der hochgeladenen Vorjahresabrechnung nachziehen.** Die
eigene Abrechnung wird gelesen (ADR 0098), und sie ist ein guter **Hinweis**
— „die Abrechnung 2025 rechnet mit drei Personen, im Bestand stehen zwei".
Sie ersetzt die Frage nicht: sie liegt ein Jahr zurück, und nicht jeder hat
eine.

**Auch die Wohnfläche und die Kaltmiete bestätigen lassen.** Die Fläche
ändert sich nicht. Die Kaltmiete geht nicht in die Betriebskostenabrechnung
ein; sie gehört in den Bereich Finanzen und bekommt dort ihren eigenen Anlass.

**Die Bestätigung einmal geben und über die Jahre gelten lassen.** Sie hängt
schon heute an Objekt und Jahr. Das bleibt so: gefragt wird vor jeder
Abrechnung neu, weil genau die Zwischenzeit der Gegenstand der Frage ist.

## Folgen

`Serverhindernis` im Vertrag bekommt eine Art für das unbestätigte
Mietverhältnis, mit dessen Kennung. Die Oberfläche braucht einen Satz dafür
(ADR 0049); bis er da ist, zeigt sie den Grund nach ihrer Regel für unbekannte
Arten.

Der Satz „Sie können weitergehen" im Schritt „Prüfen" stimmt dann für die
Mietverhältnisse nicht mehr und für Frist und Kostenarten weiterhin. Die Seite
muss beides auseinanderhalten.

Damit eine Bestätigung verfallen kann, muss der Server wissen, **worauf** sie
gegeben wurde. `abrechnung_pruefung` trägt heute nur den Zeitpunkt. Ob ein
Vergleich der Zeitpunkte reicht oder die bestätigten Werte mitgeschrieben
werden, entscheidet die Umsetzung; eine Spalte mehr heißt eine Migration.

„Hat sich geändert ab …" schreibt in `personenzahl_zeitraum` und
`vorauszahlung_zeitraum` über die bestehenden Wege der Stammdaten. Eine
eigene Schreibroute für den Lauf ist nicht vorgesehen.

Bestehende Entwürfe, die ohne Bestätigung gerechnet wurden, rechnen nach der
Umsetzung nicht mehr, bis bestätigt ist. Das ist gewollt. Abrechnungen, die
schon `geprueft` sind, berührt es nicht — sie sind unveränderlich (ADR 0066).

Gebaut wird in eigenen Einreichungen, Kern und Oberfläche getrennt; diese hier
enthält nach `ABLAUF.md` keinen Code.

## Offene Punkte

**Der Mieterwechsel an Ort und Stelle** ist der größte der drei Fälle: er
beendet ein Mietverhältnis und legt eines an, mit Namen, Beginn, Vorauszahlung
und Personen. Ob das im Lauf als kurzer Weg geht oder der Lauf dafür in die
Stammdaten führt und zurück, ist nicht entschieden. Entschieden ist nur, dass
der Vermieter dafür nicht selbst suchen muss.

**Leerstand.** Ein Zeitraum ohne Mietverhältnis hat niemanden, der bestätigt
wird, geht aber in die Umlage ein (ADR 0026). Ob „diese Wohnung stand von …
bis … leer" ebenfalls zu bestätigen ist, ist offen.

**Die Vorjahresabrechnung als Hinweis** — siehe oben unter den verworfenen
Alternativen. Nicht Teil dieser Entscheidung, aber der naheliegende nächste
Schritt, und die Lesung dafür gibt es schon.

**Weitere Angaben, die sich still ändern können**, sind hier nicht aufgenommen
und nicht ausgeschlossen: die Bankverbindung des Mieters, die Anschrift nach
Auszug für die Zustellung, der Umlageschlüssel nach einer Vertragsänderung.
Jede weitere Zeile kostet Aufmerksamkeit bei allen anderen.
