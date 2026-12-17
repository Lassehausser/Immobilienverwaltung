---
id: 0159
titel: Alles kommt herein — was in die Abrechnung darf, entscheidet die Abrechnung und nicht das Erfassen
status: ersetzt
datum: 2026-09-22
bereich: produkt
betrifft:
  - lib/server/bestaetigen.ts
  - lib/server/abrechnung.ts
  - lib/umlagepraxis.ts
  - lib/katalog.ts
grundlage: []
verwandt: [0097, 0099, 0100, 0155]
ersetzt:
geprueft: entfaellt
---

## Kontext

Beim Bauen der Zeilenlücke (Issue #137) habe ich eine Begründung geschrieben,
die falsch war: eine Rechnung dürfe Zeilen tragen, die der Vermieter *bewusst
nicht erfasst* — eine Reparatur, die keine Betriebskosten ist, oder etwas, das
er selbst trägt.

**Den Fall gibt es im System nicht.** `nicht_umlagefaehig` ist ein
Verteilerschlüssel („Nicht umlagefähig, trägt der Vermieter"), und
`maengel()` verlangt für jede Position einen Schlüssel. Was nicht umgelegt
wird, wird erfasst und markiert, nicht weggelassen.

Darauf die Frage des Projektinhabers am 2026-09-22, im Wortlaut sinngemäß:

> Wie wollen wir dem Vermieter das Leben erleichtern? Eigentlich wäre es
> besser, wenn wir alles auslesen und alles mit hereinnehmen, und dann, sobald
> die Betriebskostenabrechnung erstellt werden soll, uns alle Kosten anschauen,
> die wir hereingenommen haben, und auch alle Bausteine auf der jeweiligen
> Rechnung — und uns überlegen: Was kann in die Betriebskostenabrechnung, was
> nicht?

Das ist mehr als eine Bemerkung zu einem Satz. Es ist eine Aussage darüber,
**wann** im Ablauf entschieden wird.

## Was heute vorhanden ist

Gemessen am 2026-09-22, weil die Entscheidung unten sonst in der Luft hinge:

| | Zustand |
|---|---|
| Schlüssel je Position beim Bestätigen | **Pflicht** (`maengel()`) |
| `nicht_umlagefaehig` als Schlüssel | vorhanden |
| Standardschlüssel je Kostenart | vorhanden, `KATALOG.standardSchluessel` |
| Vorschlag in der Erfassungsmaske | vorhanden (`app/erfassung.tsx`) |
| Katalogeinträge, die eine Klärung verlangen | 7 |
| Umlagepraxis je Haus und Kostenart | vorhanden, ADR 0097 und 0099 |

Der Apparat zum Vorschlagen ist also da. Was fehlt, ist nicht die Fähigkeit,
sondern die **Reihenfolge**.

## Entscheidung

**Erfassen heißt vollständig übernehmen, nicht vorsortieren.** Jede Position
einer Rechnung kommt herein, auch die, die nie umgelegt wird. Eine Rechnung
gilt als vollständig erfasst, wenn die Summe ihrer Zeilen den Rechnungsbetrag
trifft.

**Die Zuordnung ist beim Erfassen eine Vorbelegung, keine Entscheidung.** Der
Katalog belegt den Schlüssel vor; der Vermieter darf ihn ändern, muss aber
nichts entscheiden, was er dort noch nicht entscheiden kann.

**Die Abrechnung geht von sich aus durch alle erfassten Positionen ihres
Zeitraums und legt vor, was hinein darf und was nicht.** Der Vermieter
bestätigt oder widerspricht — er sortiert nicht selbst.

**Eine Lücke zwischen Zeilensumme und Rechnungsbetrag ist damit immer eine
Lücke unserer Erfassung**, nie eine Absicht des Vermieters. → Sorte
`nicht_gelesen` aus ADR 0155.

## Begründung

**Beim Erfassen fehlt der Zusammenhang, den die Frage braucht.** Ob eine
Position umgelegt werden darf, hängt am Mietvertrag, am Objekt, am Zeitraum
und daran, was im Vorjahr galt. Beim Erfassen sieht der Vermieter ein Blatt.
Bei der Abrechnung sieht er alles, was zusammengehört.

**Das Produkt verspricht Prüfen, nicht Sortieren.** Ein selbstverwaltender
Kleinvermieter benutzt die Software, damit sie ihm sagt „diese Position durften
Sie nicht umlegen" — nicht, damit er es ihr beibringt. Die Regel dafür ist seit
dem 2026-09-21 scharf (`nicht_umlagefaehig_verteilt`, ADR 0100), und sie kann
nur anschlagen, wenn die Position überhaupt erfasst ist. **Wer vorsortiert,
macht die Prüfung blind:** eine weggelassene Position kann keine Regel
beanstanden.

**Es ist die Fortsetzung dessen, was ADR 0097 begonnen hat.** Die Umlagepraxis
entscheidet je Haus und Kostenart bereits nachgelagert und hält die Begründung
fest. Diese Entscheidung zieht dieselbe Linie eine Stufe weiter nach vorn: auch
das *Ob* gehört dorthin, nicht nur das *Wie*.

**Und es macht die Vollständigkeit prüfbar.** Solange Weglassen erlaubt ist,
sagt eine Zeilensumme unter dem Rechnungsbetrag nichts. Sobald alles
hereinkommt, ist sie ein Befund.

## Verworfene Alternativen

**Beim Erfassen entscheiden lassen, wie heute.** Verworfen, siehe Begründung.
Der Vermieter hat dort weder den Zusammenhang noch den Anlass, und die
Prüfregeln werden blind.

**Positionen ohne Schlüssel zulassen.** Naheliegend, wenn beim Erfassen nicht
entschieden wird — und verworfen: eine Position ohne Schlüssel fällt in der
Abrechnung stillschweigend heraus. Die Vorbelegung aus dem Katalog ist besser
als eine Leerstelle, weil sie sichtbar ist und widersprochen werden kann.
→ ADR 0091

**Die Rechnung nur als Gesamtbetrag führen und die Zeilen weglassen.** Verworfen:
dann lässt sich nie sagen, *welcher* Teil nicht umlagefähig war, und die
Beanstandung aus ADR 0100 verliert ihren Gegenstand.

**Eine harte Sperre, wenn die Zeilen nicht aufgehen.** Verworfen für den
Augenblick: ein unleserliches Foto kann der Vermieter nicht auflösen, und der
Schaden ist einseitig — eine zu niedrig erfasste Rechnung macht die Abrechnung
zu niedrig und geht damit zu seinen Lasten, nicht zu denen des Mieters. Als
Hinweis gebaut (Issue #137). Sobald das Auslesen verlässlich genug ist, ist die
Sperre erneut zu erwägen.

## Folgen

- 2026-09-22: Die Zeilenlücke aus Issue #137 bekommt ihre tragfähige
  Begründung: sie misst unsere Vollständigkeit.
- 2026-09-22: Die Erfassungsmaske darf den Schlüssel weiter vorschlagen, aber
  nicht mehr so auftreten, als sei dort zu entscheiden.
- 2026-09-22: Die Abrechnung bekommt einen Schritt, den es heute nicht gibt:
  die Durchsicht aller Positionen des Zeitraums mit Vorschlag je Position.

- 2026-10-02: **Ersetzt durch ADR 0254.** Geändert haben sich zwei Sätze:
  der Katalog belegt den Schlüssel **nicht** vor, er bietet ihn nur an (ADR 0097
  galt hier fort und war widersprochen, ohne ersetzt zu sein); und Positionen
  ohne Schlüssel sind zulässig, weil sie die Abrechnung anhalten, statt
  stillschweigend herauszufallen. „Erfassen heißt vollständig übernehmen“, die
  Durchsicht in der Abrechnung und die Lesart der Zeilenlücke stehen in
  ADR 0254 weiter. Die Durchsicht ist am Server gebaut (Folgepunkt oben); die
  Erfassungsmaske verlangt den Schlüssel nicht mehr, sobald die Oberfläche
  anbindet.

## Offene Punkte

- 2026-09-22: **Der Preis ist ein Stapel statt vieler kleiner Schritte.** Wer
  die Entscheidung an die Abrechnung verschiebt, legt dem Vermieter dort
  möglicherweise dreißig Positionen auf einmal vor, statt ihn drei Blätter
  lang je eine zu fragen. Das ist der stärkste Einwand gegen diese
  Entscheidung. Ob der Stapel zu groß wird, ist **nicht gemessen** — es gibt
  keinen Bestand, an dem es zu messen wäre. Sollte er es sein, ist die Antwort
  vermutlich, nur die zweifelhaften Positionen vorzulegen und den Rest
  stillschweigend nach Katalog zu behandeln.
- 2026-09-22: **Was mit bereits erfassten Belegen geschieht**, deren Positionen
  nach altem Muster vorsortiert wurden, ist offen. Sie tragen gültige
  Schlüssel; ob die Durchsicht sie erneut vorlegt, ist zu entscheiden.
- 2026-09-22: **Ob die Durchsicht ein eigener Schritt im Abrechnungslauf wird
  oder in einen vorhandenen fällt**, gehört der Oberfläche und ist hier nicht
  entschieden. → ADR 0049
- 2026-09-22: **Die Sperre bei unvollständiger Erfassung** ist vertagt, nicht
  verworfen. Sie hängt daran, wie verlässlich das Auslesen wird.
