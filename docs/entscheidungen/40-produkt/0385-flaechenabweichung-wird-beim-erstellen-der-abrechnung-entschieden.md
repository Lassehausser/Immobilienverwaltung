---
id: 0385
titel: Eine abweichende Fläche aus der eigenen Abrechnung wird beim Erstellen der Abrechnung gezeigt und dort entschieden, und die Antwort gilt, bis sich eine der beiden Zahlen ändert
status: entschieden
datum: 2026-10-16
bereich: produkt
betrifft:
  - lib/wohnflaeche.ts
  - lib/server/stammdaten.ts
  - lib/server/pruefung.ts
  - lib/server/abrechnung.ts
grundlage:
  - "§ 556a Abs. 1 BGB"
verwandt: [0103, 0306, 0342, 0373, 0374, 0384]
ersetzt:
geprueft: nein
---

## Kontext

ADR 0342, Punkt 3, gleicht die Wohnfläche einer Einheit mit der Fläche ab, die
eine eigene Abrechnung im Kopf nennt, wenn der Mieter die Wohnung den ganzen
Zeitraum genutzt hat. Weichen beide ab, sagt ein leichter Hinweis beide Werte.
Gebaut ist er als offener Punkt auf der Objektseite mit dem Knopf „Prüfen“, der
zur Karte der Einheit führt; dort lässt sich die Zahl aus der Abrechnung
übernehmen (#938, #1024).

Issue #1163 (Nico, 2026-10-15): Ist die eingetragene Fläche die richtige, gibt
es keinen Weg, den Punkt loszuwerden. Er steht bei jedem Besuch, bis der
Vermieter die falsche Zahl übernimmt. „Ein offener Punkt, den man nicht
erledigen kann, lehrt, offene Punkte zu übersehen.“

Vorgeschlagen war ein Knopf „Meine Zahl stimmt“ auf der Objektseite. Lasse am
2026-10-16 dazu zuerst: Hat er die 70 selbst eingetippt oder beim Prüfen der
Quelle freigegeben, soll die Warnung zu 72,50 nicht mehr kommen, und 70 soll
zählen. Darauf der Einwand: seit ADR 0329 gilt fast jede übernommene Fläche
als geprüft, die Warnung käme so praktisch nie, und der Abgleich wäre
abgeschafft — gerade im nützlichen Fall, dass Vertrag und alte Abrechnung mit
verschiedenen Flächen arbeiten und die Umlage davon abhängt.

Lasse am 2026-10-16: „Fehlermeldung sollte beim erstellen der neuen BKA kommen
und dort auch ggf direkt korrigiert werden können.“

## Entscheidung

**1. Der Ort ist das Erstellen der Abrechnung.** Weicht die Fläche einer
Einheit von der Fläche ab, die eine eigene Abrechnung desselben Objekts für
diese Wohnung nennt (Bedingungen aus ADR 0342, Punkt 3), steht die Abweichung
in der Abrechnung, die mit dieser Fläche rechnet, im ersten Schritt. Sie nennt
beide Zahlen mit ihrer Herkunft. Auf der Objektseite steht sie nicht mehr als
offener Punkt.

**2. Sie wird dort entschieden, mit einem Klick.** Zwei Antworten:

- die Zahl aus der Abrechnung übernehmen: sie wird die Wohnfläche der Einheit,
  mit der Herkunft „Abrechnung“, und die Abrechnung rechnet damit;
- die eingetragene Zahl behalten: sie bleibt, und die Antwort wird gemerkt.

Eine dritte, andere Zahl lässt sich an derselben Stelle eintippen; sie gilt
dann wie von Hand eingetragen.

**3. Die Antwort gilt, bis sich eine der beiden Zahlen ändert.** Gemerkt wird
die Kombination aus eingetragener Fläche und verglichener Abrechnung. Ändert
sich die Fläche der Einheit oder kommt eine neuere eigene Abrechnung mit einer
anderen Fläche, erscheint die Abweichung beim nächsten Erstellen wieder.

**4. Die Abweichung hält die Abrechnung nicht an.** Sie ist ein Hinweis, kein
Hindernis. Gerechnet wird mit der eingetragenen Fläche, solange nicht
geantwortet ist (ADR 0384, Punkt 1).

## Begründung

**Beim Erstellen, weil dort die Fläche wirkt.** Auf der Objektseite ist die
Abweichung ein Hinweis ohne Anlass; in der Abrechnung entscheidet sie, wer wie
viel zahlt. Dort steht der Vermieter ohnehin mit dem Blick auf die Zahlen, und
dort verlangt ADR 0373, dass ein Ablauf erfasst, was er braucht, statt auf
eine andere Seite zu schicken.

**Gemerkt wird die Kombination, nicht ein Haken an der Einheit.** Ein Haken
„Fläche geprüft“ würde auch eine spätere, andere Abrechnung zum Schweigen
bringen. Die Kombination hält genau die eine Antwort fest, die gegeben wurde.
Das ist kein Häkchen „Geprüft“ an einem Dokument im Sinne von Regel 9, sondern
die Antwort auf einen Hinweis.

**Nicht anhaltend**, weil die eingetragene Fläche bis zur Antwort eine
vertretbare Zahl ist und ADR 0384 den Weg zur fertigen Abrechnung freihält.

## Verworfene Alternativen

**Knopf „Meine Zahl stimmt“ auf der Objektseite** (Vorschlag in #1163). Lässt
den Hinweis an einer Stelle, an der er nichts entscheidet. Verworfen von Lasse.

**Keine Abweichung zeigen, sobald die Fläche eingetippt oder bestätigt ist.**
Lasses erster Vorbehalt. Seit ADR 0329 ist das fast jede Fläche; der Abgleich
aus ADR 0342 käme nie zum Zug.

**Die Abweichung als Hindernis.** Hält die Abrechnung bei einer vertretbaren
Zahl an; widerspricht ADR 0384.

## Folgen

- 2026-10-16: Am Server die gemerkte Antwort an der Einheit (Fläche und
  verglichener Beleg), `flaechenabweichung()` meldet bei passender Antwort
  nichts, die Abweichung als Hinweis der Prüfung einer Abrechnung, und ein
  Weg, beide Antworten zu geben. Die Objektseite verliert den offenen Punkt
  (Nico).
- 2026-10-16: Gebaut (Serverhälfte). Gemerkt wird an der Einheit
  (Migration 0133): die behaltene Fläche, die Fläche der Abrechnung von
  damals und deren Beleg. Geschwiegen wird, solange beide Zahlen gleich
  bleiben; der Beleg ist nur die Herkunft, eine neuere Abrechnung mit
  derselben Fläche ändert keine der beiden Zahlen (Punkt 3). Jede Änderung
  der Fläche von Hand löscht die Antwort (`flaechenherkunftBeimAendern`). Die
  Prüfung der Abrechnung trägt den Hinweis `wohnflaeche_weicht_ab` mit der
  Liste der Einheiten ohne Garagen, je Einheit beide Zahlen in Hundertsteln,
  Herkunft der eingetragenen und Abrechnung mit Zeitraum und Beleg. Geantwortet
  wird über `POST /api/objekte/[id]/flaechenabweichungen` mit `uebernehmen`,
  `behalten` oder `eigene`, ganz oder gar nicht (ADR 0374). Eine eigene Zahl,
  die weiter abweicht, gilt zugleich als behalten; sonst käme die eben
  beantwortete Frage sofort wieder. `wohnflaeche_abweichung` im Objektbaum
  respektiert die Antwort und bleibt, bis die Objektseite es nicht mehr liest.
- 2026-10-16: Zu Punkt 1, nach der Durchsicht: Der Hinweis steht nur, wenn im
  Zeitraum eine Zeile nach Wohnfläche verteilt wird, dieselbe Bedingung wie
  `keine_wohnflaeche` in `ladeUndRechne`. Nur dieser Schlüssel rechnet mit der
  Fläche (`gewichteNachSchluessel`); die Heizkosten verteilt der Messdienst,
  der Server rechnet keinen Grundanteil nach Fläche. Leerstehende Einheiten
  zählen mit, ihre Fläche geht in die Verteilung ein.
- 2026-10-16: Entschieden: Verglichen wird in der Genauigkeit der Rechnung,
  in Zehnteln eines Quadratmeters. Eine Abweichung, die in Zehnteln
  verschwindet (72,50 gegen 72,54 m²), ändert keinen Betrag und wird nicht
  gemeldet. Gerundet wird mit derselben Funktion wie im Kern
  (`flaecheZehntel`, jetzt in `lib/wohnflaeche.ts`). Eine gemerkte Antwort
  wird weiter genau verglichen. Eine eigene Zahl wird auf Hundertstel
  gerundet gespeichert und so gemerkt; „übernehmen“ trägt die Bedenken ein,
  die der Vorschlag am Hindernis `keine_wohnflaeche` hätte.

## Offene Punkte

- 2026-10-16: Welche Fläche für die Umlage nach Wohnfläche maßgeblich ist,
  bleibt eine Rechtsfrage (ADR 0342, nicht anwaltlich geprüft).
