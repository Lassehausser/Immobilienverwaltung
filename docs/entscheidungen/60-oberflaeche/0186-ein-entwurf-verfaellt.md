---
id: 0186
titel: Ein Entwurf verfällt nach zwei Stunden
status: entschieden
datum: 2026-09-23
bereich: oberflaeche
betrifft:
  - app/entwurf.ts
  - app/__tests__/entwurf.test.ts
verwandt: [0067, 0182]
ersetzt:
geprueft: nein
---

## Kontext

Die Einrichtung legt das halb ausgefüllte Formular im Browser ab, damit ein
„Zurück" die Eingabe nicht verschluckt. Über dem Mechanismus steht seit seiner
Entstehung dieser Satz:

> „Der Preis ist, dass offene Entwürfe dabei verfallen. **Sie leben Minuten,
> nicht Wochen**; das ist billiger als eine Wandlung, die stillschweigend
> falsch liegt."

**Nichts hat das eingehalten.** Der Entwurf liegt im `localStorage`, und der
überlebt das Schließen des Browsers — er lebt, bis ihn jemand wegräumt. Geräumt
wird an drei Stellen: nach dem Speichern eines Schritts, am Ende der
Einrichtung und beim Abmelden. Wer keinen dieser drei Wege geht, sondern den
Tab schließt, findet seinen Entwurf Tage später wieder.

Und der Zeitstempel, an dem sich das messen ließe, wurde die ganze Zeit
geschrieben und nie gelesen. Sein eigener Kommentar sagte es:

> „Wird heute geschrieben und **nicht ausgewertet**. Die Grundlage für eine
> spätere Regel"

Aufgefallen ist es am 2026-09-23, als der Projektinhaber fragte, warum die
Einrichtung Dinge vorausgefüllt zeigt, und darauf bestand: „Wieso kannst du
nicht einfach anbauen das sachen im Onboarding nie vorausgefüllt sein können".

## Entscheidung

**Ein Entwurf, der älter als zwei Stunden ist, gilt als nicht vorhanden.**

`istFrisch(gespeichert, jetzt)` ist rein und geprüft: kein `Date.now()` im
Inneren, das Jetzt kommt von außen. `ladeEntwurf` fragt sie und **löscht** den
Eintrag, wenn er durchfällt — nicht nur ignorieren.

**Was sein Alter nicht nennt, gilt als alt.** Ein fehlender, unlesbarer oder
nicht textförmiger Zeitstempel fällt durch. Ebenso einer aus der Zukunft: das
ist eine verstellte Uhr und kein frischer Entwurf.

## Begründung

**Zwei Stunden, weil das Zugangstoken eine Stunde gilt und sich erneuert**
(ADR 0067). Wer innerhalb einer Sitzung arbeitet, bleibt darunter. Wer danach
wiederkommt, hat die Seite verlassen — und für ihn ist ein alter Entwurf
verwirrender als ein leeres Feld, weil er nicht weiß, woher die Werte kommen.

**Löschen statt ignorieren.** Ein Eintrag, der bei jedem Aufruf verworfen wird,
liegt sonst für immer im Speicher und taucht beim Nachsehen als „da ist ja doch
etwas" wieder auf. Genau dieses Nachsehen war der Anlass.

**Ein Versprechen ohne Durchsetzung ist keines.** Der Satz stand über dem Code
und war schlicht falsch — nicht als Absicht, sondern weil niemand ihn je
geprüft hat. Dieselbe Sorte Befund wie die harten Regeln in `AGENTS.md`, die
ihre maschinelle Absicherung jeweils selbst nennen.

## Verworfene Alternativen

**`sessionStorage` statt `localStorage`.** Dann stirbt der Entwurf mit dem Tab.
„Später weitermachen" ist in diesem Ablauf aber ein eigener, vorgesehener Weg,
und der soll einen Tabwechsel überleben.

**Zwanzig Minuten.** Näher am Wortlaut „Minuten", aber es träfe den Vermieter,
der zwischendurch seine Unterlagen sucht — und genau dafür gibt es den Entwurf.

**Den Entwurf ganz abschaffen.** Er behebt einen echten Fehler: ohne ihn stand
beim Zurückgehen ein leeres Formular, das beim nächsten „Weiter" den
gespeicherten Stand überschrieb.

**Auch das Laden vom Server abschalten**, damit die Einrichtung „nie
vorausgefüllt" ist. Das wäre derselbe Fehler noch einmal: die Seite zeigt dort
den eigenen Bestand des Vermieters, und ihn nicht zu zeigen hieße, ihn beim
nächsten Speichern zu verlieren. Was der Projektinhaber als „vorausgefüllt"
sieht, ist zum größeren Teil seine eigene Erfassung.

## Folgen

- `HALTBARKEIT_MS` ist ausgeführt und steht im Test. Wer die Zahl ändert,
  ändert einen Test mit — das ist die Absicht.
- Der Satz über `FASSUNG` heißt jetzt „Stunden, nicht Wochen" und verweist auf
  die Konstante. Er behauptet nichts mehr, was der Code nicht tut.

## Offene Punkte

- **2026-09-23:** Geräumt wird weiterhin nur beim Laden. Ein Entwurf eines
  Schritts, den der Vermieter nie wieder betritt, bleibt bis zum Abmelden
  liegen — er wird dann aber auch von niemandem gelesen.
- **2026-09-23:** `ENTWURFSSCHRITTE` führt „objekt" und „mietverhaeltnisse",
  benutzt wird der Speicher aber nur vom Profil. Das ist so gewollt und steht
  dort begründet; die Haltbarkeit gilt für sie mit, sobald sie ihn bekommen.
