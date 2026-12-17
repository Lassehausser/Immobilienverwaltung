---
id: 0493
titel: Eine Einheit geht mit ihrem Mietverhältnis, nachdem der Vermieter eine Frage bestätigt hat, die die Mieter nennt; die Bestätigung gilt genau den gezeigten Mietverhältnissen, und was sonst an der Einheit hängt, sperrt weiter
status: entschieden
datum: 2026-11-11
bereich: produkt
betrifft:
  - lib/server/stammdaten.ts
  - lib/vertrag.ts
  - lib/meldungen.ts
  - tests/stammdaten.test.ts
grundlage: []
verwandt: [0121, 0191, 0330, 0331, 0334]
ersetzt:
geprueft: entfaellt
---

## Kontext

Issue #1554, Testlauf „Einrichtung“ vom 2026-11-02 bis 04 an einem echten
Objekt. Eine Wohnung war doppelt angelegt, aus zwei Fotos desselben
Mietvertrags, und hatte ihr Mietverhältnis. Auf der Objektseite sagte die
Karte beim Entfernen „Die Einheit geht mit ihrem Mietverhältnis.“, und die
Übersicht zeigte die Einheit sofort als entfernt. Der Server lehnte nach
ADR 0121 ab (`wohnung_hat_anhang`), weil ein Mietverhältnis daran hing, und
nach dem Neuladen stand die Einheit wieder da. Merkt der Vermieter es nicht,
zählt die Wohnung doppelt: im Fall oben stand die Kaltmiete je Monat bei
4.345 € statt 3.215 €, und die Abrechnung hätte die Mieter im EG zweimal
geführt. Es ging nur über den Umweg, erst das Mietverhältnis auf seiner
eigenen Seite zu entfernen und dann die leere Einheit.

ADR 0121 hat am 2026-09-19 eine Rückfrage vor dem Löschen verworfen: nach dem
Ja wären die Mietverhältnisse fort, und eine Abrechnung für das Vorjahr
ließe sich nicht mehr rechnen. Seit ADR 0191 (2026-09-23) steht vor jedem
Entfernen eines Mietverhältnisses eine eigene Wache: hängt eine erfasste
Zahlung, eine Mietanpassung, eine festgehaltene Abrechnung oder ein
freigegebenes Dokument daran, wird nichts entfernt. Ein Mietverhältnis ohne
solche Geschichte lässt sich seit ADR 0331 auf seiner Seite ausdrücklich
entfernen.

Lasse am 2026-11-11 zu den zwei Wegen im Issue: **Weg A**, der Server nimmt
das Mietverhältnis mit, wie die Seite es ankündigt, „aber das system sagt
dass dadurch das mietverhältnis mit den Mietern xy entfernt wird das muss man
dann bestätigen“. Was sonst an der Einheit hängt, sperrt weiter, und eine
Ablehnung steht sichtbar an der Einheit.

Punkt 1 und 3 hat Lasse entschieden. Die Punkte 2, 4 und 5 hat Claude beim
Bauen getroffen. **Von Claude getroffen, zur Bestätigung durch Lasse.**

## Entscheidung

1. **Eine Einheit geht mit ihren Mietverhältnissen, nach einer
   Bestätigung.** Fällt beim Ändern eines Objekts eine Einheit weg, an der
   Mietverhältnisse hängen, fragt der Server zuerst und schreibt nichts. Die
   Frage nennt je Einheit die Mieter jedes Mietverhältnisses, das mitgeht.
   Erst mit der Bestätigung entfernt er Einheit und Mietverhältnisse in
   einem Schritt.

2. **Die Bestätigung gilt genau dem, was gefragt wurde.** Mit der Frage
   kommt je Mietverhältnis ein Schlüssel aus dem Mietverhältnis und seinen
   Mietern, am Server gebildet. Die Bestätigung schickt diese Schlüssel
   zurück. Stimmen sie nicht genau mit denen überein, die der Server beim
   Entfernen findet, weil inzwischen ein Mietverhältnis dazukam, eines
   fehlt oder andere Mieter darin stehen, fragt er neu und schreibt nichts.
   Eine alte Bestätigung entfernt nie ein Mietverhältnis, das sie nicht
   gezeigt hat.

3. **Was sonst an der Einheit hängt, sperrt weiter, vor der Frage.** An der
   Einheit eine direkt zugeordnete Kostenposition, ein Anteil an einer, ein
   Betrag je Einheit aus einer Messdienstabrechnung (ADR 0121); am
   Mietverhältnis eine erfasste Zahlung, eine Mietanpassung, eine
   festgehaltene Abrechnung, ein freigegebenes Dokument (ADR 0191). Dann
   lehnt der Server ab und nennt je Einheit, was daran hängt. Gefragt wird
   nur, was sich danach auch entfernen lässt.

4. **Mieter ohne Mietverhältnis gehen mit**, wie beim Entfernen eines
   Mietverhältnisses auf seiner Seite (ADR 0331). Wer noch in einem anderen
   Mietverhältnis steht, bleibt.

5. **Zurückholen gibt es dafür nicht.** Das Zurückholen nach ADR 0330 gilt
   für Dokumente; für eine entfernte Einheit und für ein entferntes
   Mietverhältnis gibt es es heute nicht, und hier kommt es nicht dazu.

## Begründung

ADR 0121 hat die Rückfrage verworfen, weil sie den Verlust nur bestätigt.
Dieser Verlust ist seit ADR 0191 anders ausgeschlossen: ein Mietverhältnis,
an dem eine Zahlung, eine Anpassung, eine festgehaltene Abrechnung oder ein
Dokument an den Mieter hängt, lässt sich überhaupt nicht entfernen, auch
nicht nach einem Ja. Was die Frage noch mitnimmt, ist ein Mietverhältnis
ohne Geschichte, also genau das Doppel aus dem Testlauf, das der Vermieter
auf seiner Seite heute schon mit einem Klick entfernen kann. Der Umweg
schützt nichts, was die Frage nicht auch schützt.

Die Mieter in der Frage zu nennen, weil der Vermieter die Wohnung nach ihrer
Lage kennt und den Vertrag nach den Menschen darin. „Das Mietverhältnis mit
der Mieterin im EG wird entfernt“ ist der Satz, an dem er den Fehler merkt,
wenn er die falsche Wohnung erwischt hat.

Der Schlüssel aus Mietverhältnis und Mietern, weil zwischen Frage und
Bestätigung Zeit vergeht. Ein zweites Fenster, ein Vertrag, der in der
Zwischenzeit übernommen wird, oder eine Seite, die vor einer Stunde geladen
wurde, sind keine Ausnahmen. Eine Bestätigung, die nur „ja, entfernen“ sagt,
entfernte dann ein Mietverhältnis, das der Vermieter nie gesehen hat. Das
Muster ist das der Antwort „Eingetragene behalten“ (ADR 0488): der Server
bildet den Schlüssel, der Browser reicht ihn nur weiter.

Gesperrt wird vor der Frage, weil eine Frage, deren Ja danach abgelehnt
wird, den Vermieter zweimal handeln lässt und ihm erst beim zweiten Mal
sagt, dass es nicht geht.

## Verworfene Alternativen

**Weg B aus dem Issue: die Seite kündigt nichts an, was der Server ablehnt,
und führt zur Seite des Mietverhältnisses.** Von Lasse am 2026-11-11 nicht
gewählt. Es bliebe der Umweg in zwei Schritten für einen Fall, den beide
Wege gleich gut schützen.

**Eine Bestätigung ohne Schlüssel, ein einfaches Ja.** Siehe Begründung: sie
gälte auch einem Mietverhältnis, das zwischen Frage und Antwort dazukam.

**Nur die Kennungen der Mietverhältnisse als Schlüssel.** Hält ein neues
Mietverhältnis ab, aber nicht ein geändertes: kommt in dasselbe
Mietverhältnis ein weiterer Mieter, nannte die Frage einen Mieter weniger,
als mitgeht.

**Zurückholen wie bei Dokumenten (ADR 0330).** Bräuchte für Einheit,
Mietverhältnisse, Mieter und ihre Zeitreihen einen Verlauf, aus dem sich
der Stand wiederherstellen lässt. Das ist ein eigener Bauteil, und der Weg
über das Mietverhältnis auf seiner Seite hat es heute auch nicht.

## Folgen

- 2026-11-11: Ersetzt ADR 0121 in dem Punkt, dass ein Mietverhältnis an der
  Einheit das Entfernen sperrt. ADR 0121 bleibt sonst `entschieden`: was
  sonst an der Einheit hängt, sperrt weiter, und das Stilllegen bleibt dort
  offen.
- 2026-11-11: Die Entscheidung kommt als eigene Einreichung vor dem Code.
- 2026-11-11: Die Anzeige baut Nico: die Frage mit den Mietern, das Ja mit
  den Schlüsseln, und die Ablehnung sichtbar an der Einheit statt nur durch
  ihr Wiederauftauchen nach dem Neuladen.
- 2026-11-12: Gebaut. `aendereObjekt` sperrt mit `wohnung_hat_anhang`,
  wenn an der Einheit etwas hängt oder an einem ihrer Mietverhältnisse
  Geschichte („das Mietverhältnis ab … hat …“), und fragt sonst mit
  `einheit_entfernen_frage` (409, Kennung `einheit_entfernen_bestaetigen`,
  `mietverhaeltnisse` je mit `schluessel`, Einheit, Beginn und Mietern).
  Bestätigt wird über `entfernen_bestaetigt` in der Objektänderung. Der
  Prüfwert im Schlüssel geht über Kennung, Vor- und Nachname jedes Mieters.
  Entfernt wird gleich nach der Prüfung und vor jedem anderen Schreiben der
  Änderung. Getestet in `tests/stammdaten.test.ts`, die Datenbankfälle nur in
  der CI.
- 2026-11-12: Aus der ersten Durchsicht, von Claude festgelegt: zur
  Geschichte eines Mietverhältnisses (ADR 0191) zählen auch als bezahlt
  markierte Monate im Mieteingang (ADR 0458). Sie speisen die Vorauszahlung
  der Abrechnung und gingen sonst mit der Kaskade still mit. Das gilt auch
  für das Entfernen auf der Seite des Mietverhältnisses.
- 2026-11-12: Eine Garage an einer anderen Einheit, deren Mietverhältnis mit
  dem entfernten verbunden war, bleibt stehen und verliert die Verbindung,
  ebenso ein Dokument, das beim Mietverhältnis lag (Migration 0154), wie beim
  Entfernen des Mietverhältnisses auf seiner Seite. Die Frage nennt beides
  nicht.

## Offene Punkte

- 2026-11-11: **Zurückholen einer entfernten Einheit oder eines entfernten
  Mietverhältnisses.** Nicht entschieden, ob es kommen soll; Frage an Lasse.
  Empfehlung: nicht bauen, solange die Frage die Mieter nennt und alles mit
  Geschichte gesperrt bleibt.
- 2026-11-12: **Erledigt.** Eine entfernte Einheit samt Mietverhältnis lässt
  sich nicht zurückholen (Lasse auf die Frage „Zurückholen wie bei einem
  entfernten Dokument?“: „nein“, Issue #1554). Damit ist auch Punkt 5 der
  Entscheidung bestätigt.
