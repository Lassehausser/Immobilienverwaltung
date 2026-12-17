---
id: 0165
titel: Erst das Ergebnis, dann die Arbeit
status: entschieden
datum: 2026-09-22
bereich: oberflaeche
betrifft:
  - components/pruefbildschirm.tsx
  - components/blattpruefer.tsx
  - components/abrechnungspruefung.tsx
  - app/einrichtung/upload/mietvertraege/pruefen/page.tsx
verwandt: [0092, 0117, 0135, 0145, 0160]
ersetzt:
geprueft: nein
---

## Kontext

Der Prüfbildschirm nach dem Lesen eines Mietvertrags hat vier Dinge zugleich
getan, und die Reihenfolge war gegen den Vermieter gerichtet.

**Der Erfolg war klein und eingeklappt.** Ein vollständig gelesener Vertrag
faltete sich zu einer Zusammenfassung von drei Zeilen (ADR 0117). Ein Vertrag,
aus dem wenig zu lesen war, stand daneben in voller Höhe: fünfzehn Felder, die
meisten leer. Der Bildschirm zeigte damit vor allem, was nicht geklappt hat.

**Der Satz „Diese Angabe ist im Vertrag nicht genannt." stand an jedem leeren
Feld.** Bei einem Vertrag, aus dem wenig zu lesen war, also bis zu zwanzigmal
untereinander — und zwar direkt neben der Statusmarke, die an derselben Stelle
schon „nicht gefunden" sagte. Dieselbe Aussage, zweimal, zwanzigmal.

**Die Marke bei einem schweren Befund hieß „Befund".** Das Wort kommt aus der
Medizin und sagt dem Vermieter nicht, was er tun soll.

**Drei Felder haben Arbeit gemacht, die die Abrechnung nicht braucht:** IBAN,
E-Mail und Telefon des Mieters. Sie standen in der Hauptliste, auch wenn nichts
gelesen worden war.

**Und unten standen zwei blaue Knöpfe.** „Übernehmen und anlegen" in der Karte
— gesperrt, solange etwas fehlte — und „Weiter zu den Objekten" in der Fußzeile,
klickbar. Wer den oberen grau sah, konnte nicht wissen, ob er ohne Übernehmen
weitergehen darf.

Rückmeldung des Projektinhabers vom 2026-09-22, nach einem Durchgang mit einem
echten Altvertrag, von dem nur die hinteren Seiten fotografiert worden waren.

## Entscheidung

**Der Prüfbildschirm nennt zuerst das Ergebnis und rahmt den Rest als Rest.**

Über der Feldliste steht, was gefunden wurde: „9 von 12 Angaben gefunden — nur
noch 3 fehlen." Bei vollständigem Lesen „Alle 12 Angaben gefunden". Gezählt
werden die Zeilen der Hauptliste, die einen Wert tragen; die freiwilligen
Angaben zählen nicht mit, weil ihr Fehlen kein Mangel ist.

**Ist gar nichts gefunden worden, wird die wahrscheinliche Ursache genannt und
nicht der Zustand.** Nicht „0 von 12", sondern: die ersten Seiten fehlen
vermutlich, dort stehen Mieter, Anschrift und Miete — bitte nachladen. Das ist
eine Aufgabe, die sich erledigen lässt.

**Der Satz an jedem leeren Feld entfällt ersatzlos.** Die Statusmarke sagt
bereits „nicht gefunden". Der Satz „Benötigt für: …" bleibt, wo es ihn gibt: er
sagt etwas, das die Marke nicht sagt.

**Die Marke bei einem schweren Befund heißt „bitte kurz prüfen".** Der Abschnitt
„Befunde der Gegenrechnung" heißt „Was Sie kurz prüfen sollten".

**IBAN, E-Mail und Telefon des Mieters stehen hinter „Weitere Angaben
(optional)", und nur, wenn etwas gelesen wurde.** Wurde nichts gelesen, gibt es
die Zeile nicht. Der gelesene Wert geht bei der Übernahme unverändert mit.

**Ein blauer Knopf je Bildschirm.** „Weiter zu den Objekten" ist blau erst,
wenn oben nichts mehr wartet. Und „Übernehmen und anlegen" ist nie gesperrt:
wer drückt, erfährt, was fehlt.

## Begründung

**Der gutgeschriebene Schritt ist ein echter.** „9 von 12 gefunden" ist keine
Beschönigung: die neun sind wirklich gelesen, und der Vermieter hätte sie sonst
selbst getippt. Ein Fortschrittsbalken, der einen Vorschuss gewährt, wäre etwas
anderes — hier steht die geleistete Arbeit, nur eben von der Seite des
Ergebnisses her.

**Zwanzigmal derselbe Satz ist kein Hinweis, sondern Rauschen.** Wiederholung
in dieser Dichte wird nicht gelesen, sie wird überblättert — und mit ihr das,
was daneben steht und etwas sagt.

**Eine Ursache ist handhabbar, ein Zustand nicht.** „Keine Angabe gefunden"
lässt den Vermieter vor fünfzehn leeren Feldern stehen. „Die ersten Seiten
fehlen" gibt ihm etwas zu tun, das in einer Minute erledigt ist.

**Freiwillig ist nicht kostenlos.** Ein Feld, das niemand ausfüllen muss,
kostet trotzdem einen Blick und die Überlegung, ob es wichtig ist — dieselbe
Begründung wie in ADR 0162 für Telefon und weitere E-Mail im Profil.

**Zwei blaue Knöpfe sind zwei Antworten auf die Frage, was jetzt zu tun ist.**
Das Designsystem lässt einen je Ansicht zu; hier war die Regel verletzt, und
zwar an der Stelle, an der sie am meisten kostet.

## Verworfene Alternativen

**Den Erfolg als Balken zeigen.** Ein Balken sagt „so weit bist du", aber nicht,
was noch fehlt und wo es steht. Der Satz nennt beides und braucht keine Farbe.

**Die leeren Felder ausblenden.** Sie sind die Arbeit, die noch ansteht — wer
sie versteckt, versteckt die Aufgabe. Ausgeblendet wird nur, was die Abrechnung
gar nicht braucht.

**Den Satz „nicht genannt" kürzen statt streichen.** Jede Kürzung lässt eine
Wiederholung übrig, die neben der Marke steht und dasselbe sagt. Es gibt nichts
zu kürzen, wo nichts zu sagen ist.

**„Weiter zu den Objekten" sperren, solange ein Vertrag wartet.** Kein Dokument
ist Pflicht — das gilt seit ADR 0140. Ein gesperrter Weiter-Knopf hätte aus
einer Möglichkeit eine Vorschrift gemacht.

## Folgen

- `components/blattpruefer.tsx`: die Eigenschaft `nichtGenannt` ist entfallen,
  bei `Lesemarke` und bei `Werteliste`. Damit ist sie auch aus der
  Abrechnungsprüfung verschwunden, die denselben Baustein benutzt — dort stand
  der Satz mit „in der Abrechnung" und war dasselbe Rauschen.
- `components/pruefbildschirm.tsx`: `Zeile` trägt `optional?: true`; die Liste
  teilt sich in `hauptzeilen` und `weitereZeilen`. `bereit` ist entfallen.
- Die Zählung hängt an der Hauptliste. Kommt eine Zeile dazu, ändert sich die
  Gesamtzahl von selbst — es gibt keine zweite Stelle, die sie nennt.
- 2026-10-15: Die Marke bei einem schweren Befund heißt nicht mehr „bitte
  kurz prüfen“, sondern „prüfen“ in Rot (ADR 0378, wegen ADR 0334, Punkt 4).
  Der übrige Teil dieser Entscheidung gilt weiter.

## Offene Punkte

- **2026-09-22:** Die Ursache wird vermutet, nicht gelesen. Der Satz „die
  ersten Seiten fehlen" steht immer, wenn nichts gefunden wurde — auch dann,
  wenn die Aufnahme einfach unscharf war. Konkret wäre: sagen, welche Seiten
  vorliegen („nur die Seiten mit § 20 bis § 23"). Dafür müsste der Server den
  Seiteninhalt melden; als Issue gestellt.
- **2026-09-22:** Eine Kaution in DM ist bei Altverträgen der Normalfall und
  wird heute als Fehler gezeigt statt umgerechnet. Die Umrechnung ist
  Geldrechnung und gehört nach `lib/`; als Issue gestellt.
- **2026-09-22:** Heizungsart, Verbrauchsanteil und Wirtschaftsjahr werden in
  der Vertragsprüfung **und** in `components/objektformular.tsx` gefragt. Sie
  gehören zum Objekt und nur dorthin. Eigener Schritt, noch offen.
- **2026-09-24: Erledigt: die Kaution in DM wird umgerechnet** (Issue #315).
  `dmPfennig` in `lib/beleg/pruefung.ts` erkennt „DM", „D-Mark", „DEM" und
  „Deutsche Mark" am Betrag, `dmZuEuroCent` in `lib/abrechnung/geld.ts` rechnet
  zum amtlichen Kurs von 1,95583 DM je Euro und rundet nach Artikel 5 der
  Verordnung (EG) Nr. 1103/97. Der Vorschlag hängt als `rechnerisch` am leeren
  Feld, daneben `aus_dm_pfennig`. Der Prüfbildschirm zeigt beide Beträge und
  „… übernehmen", und das Feld bleibt leer, bis der Vermieter übernimmt.
  Erkannt wird nur die ausdrücklich genannte Mark. Andere Beträge des Vertrags
  in Mark, etwa die Anfangsmiete, bleiben unlesbar wie bisher.
- **2026-09-30: Erledigt: gesagt wird, welche Seiten vorliegen** (Issue #314).
  Der Server zählt je Seite Paragraphen, Überschriften und ob ein
  Vertragskopf dasteht (`Vertragsvorschlag.seiten_inhalt`, `vertragskopf`),
  ohne Modell. Fehlt der Kopf auf jeder Seite mit Text, sagt der
  Prüfbildschirm „Wir sehen nur Seiten mit § 20 bis § 23, der Vertragsanfang
  fehlt" (`app/texte/seiteninhalt.ts`), auch wenn schon etwas gelesen ist.
  Liegt der Anfang vor und ist trotzdem nichts gelesen, nennt er die Aufnahme
  als wahrscheinliche Ursache statt fehlender Seiten. Nur für den Mietvertrag;
  die alte Abrechnung hat keine Paragraphen.
