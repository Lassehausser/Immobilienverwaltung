---
id: 0258
titel: Das Lesen bleibt in der Mitte, bis das erste Dokument gelesen ist
status: entschieden
datum: 2026-10-02
bereich: oberflaeche
betrifft:
  - components/leseleiste.tsx
verwandt: [0168, 0212]
ersetzt: 0249
geprueft: nein
---

## Kontext

ADR 0249 lässt ein neues Lesen groß in der Mitte erscheinen und nach sechs
Sekunden an den unteren Rand ziehen. Am 2026-10-02, nach dem Zusammenführen,
sah der Projektinhaber auf der Prüfseite: Die Leiste stand nach sechs
Sekunden unten („Wird gelesen — 0 von 2“), während noch kein einziges
Dokument gelesen war. Seine Rückmeldung: „Sonst denkt man, dass man was
machen kann, obwohl noch keine Werte da sind.“

Gefragt, wie lange die Mitte bleiben soll, standen zwei Wege zur Wahl: bis das
erste Dokument gelesen ist, oder bis alle gelesen sind.

## Entscheidung

**Die Leiste bleibt in der Mitte, bis das erste Dokument gelesen ist, und
mindestens sechs Sekunden.** Erst wenn beides erfüllt ist, zieht sie an den
unteren Rand und läuft dort weiter, während die übrigen Dokumente gelesen
werden.

Alles Übrige aus ADR 0249 gilt unverändert:

- In der Mitte: größerer Ring, Überschrift, der Satz „Wir lesen Ihre
  Dokumente und tragen die Angaben für Sie ein. Sie können währenddessen
  weitermachen.“ und die Zeile „Gesucht wird“ bzw. der jüngste Fund.
- Endet das Lesen früher, geht sie sofort nach unten und zeigt dort die
  Bilanz.
- Der Wechsel ist eine Bewegung an den Rand; bei reduzierter Bewegung springt
  sie.
- Jedes neue Lesen beginnt wieder in der Mitte, mit neuer Mindestzeit.
- Auch in der Mitte fängt nur die Scheibe selbst Klicks ab, kein Knopf muss
  weggeklickt werden.

## Begründung

Die Mitte sagt: Hier passiert etwas, warte kurz. Der Rand sagt: Es läuft
nebenher, du kannst weitermachen. Auf der Prüfseite gibt es aber nichts zu
tun, solange kein Dokument gelesen ist. Ein Wechsel an den Rand nach einer
festen Zeit behauptet dann etwas, das nicht stimmt.

Mit dem ersten gelesenen Dokument stimmt es: Es gibt etwas zu prüfen, und die
übrigen Dokumente können nebenher weiterlaufen. Bis alle gelesen sind zu
warten, hätte bei vielen Verträgen die Mitte der Seite minutenlang verdeckt
und zurückgenommen, was ADR 0168 gewonnen hat.

Die sechs Sekunden bleiben als Untergrenze, damit Überschrift und Satz auch
dann zu lesen sind, wenn das erste Dokument schnell fertig ist.

## Verworfene Alternativen

**Bis alle Dokumente gelesen sind.** Bei vielen Verträgen minutenlang ein
Feld in der Mitte der Seite. Vom Projektinhaber nicht gewählt.

**Bei sechs Sekunden bleiben (ADR 0249).** Führte dazu, dass die Leiste am
Rand stand, als es noch nichts zu tun gab.

## Folgen

2026-10-02 `components/leseleiste.tsx`: Eine Mindestuhr (`MITTE_STEHT_MS`,
weiter 6000 ms) und die Bedingung `fertig >= 1` entscheiden gemeinsam über
den Zug an den Rand. Gebaut im Zweig `leseleiste-bis-zum-ersten`.

2026-10-02 Zuerst als 0253 eingereicht und vor dem Zusammenführen auf 0258
umnummeriert: 0253 bis 0255 sind auf `main` für Zweige des Belegtestlaufs
gehalten.
