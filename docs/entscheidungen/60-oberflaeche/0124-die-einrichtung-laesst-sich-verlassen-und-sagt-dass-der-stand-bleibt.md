---
id: 0124
titel: Die Einrichtung lässt sich jederzeit verlassen und sagt, dass der Stand bleibt
status: entschieden
datum: 2026-09-19
bereich: oberflaeche
betrifft:
  - components/seitenrahmen.tsx
  - app/einrichtung/spaeter/page.tsx
  - app/page.tsx
  - lib/server/profil.ts
  - lib/vertrag.ts
grundlage: []
verwandt: [0080, 0082, 0104, 0112, 0117]
ersetzt:
geprueft: entfaellt
---

## Kontext

Seit ADR 0112 führt eine Anmeldung mitten in der Einrichtung dorthin, wo sie
stehengeblieben ist: `ladeEinrichtungsstand` nennt den ersten offenen Schritt,
die Startseite setzt ihn um. Der Wiedereinstieg existiert also. Zwei Dinge
fehlen ihm, und zusammen machen sie den Abbruch teuer — der Projektinhaber
nennt es am 2026-09-19 den Churn auf der Route des Onboardings:

**Niemand sieht, dass er aufhören darf.** Die Einrichtung hat sechs Schritte
und darunter sieben Teilschritte, und auf keiner dieser Seiten steht ein Weg
hinaus. Es gibt genau ein „Später erledigen", auf der Station Rechnungen
(`app/einrichtung/upload/rechnungen/page.tsx:68`), und das meint die Station,
nicht die Einrichtung. Wer aufhören will, schließt den Tab — und weiß nicht,
ob sein Stand bleibt. Wer das nicht weiß, hört entweder nicht auf oder kommt
nicht wieder.

**Der Wiedereinstieg kennt die Stationen, nicht die Schritte dazwischen.**
`Einrichtungsschritt` (`lib/vertrag.ts:795`) hat acht Ziele. Die Prüfschritte
`upload/mietvertraege/pruefen`, `upload/abrechnung/pruefen` und
`upload/abrechnung/umlage` sind keine. `naechsterSchritt`
(`lib/server/profil.ts:266`) überspringt eine abgeschickte Station — richtig
für die Ablage, falsch für das, was danach kommt: wer Verträge abschickt, beim
Prüfen aufhört und wiederkommt, landet bei „Häuser". Der Prüfschritt mit der
Übernahme (ADR 0094, 0117) ist übersprungen, obwohl nichts übernommen ist.

Was es nicht gibt und diese Entscheidung nicht braucht: ein Abmelden. Der
Vertrag (`app/anbindung/client.ts`) führt keins, und aufhören heißt nicht
abmelden — die Sitzung darf bleiben.

## Entscheidung

**Jede Seite der Einrichtung ab Schritt 2 trägt einen stillen Verweis „Später
weitermachen".** Er steht im gemeinsamen Rahmen (`Seitenrahmen`), unter der
Fußzeile, als Textverweis und nicht als Knopf: ein Ausgang, kein Angebot. Auf
Schritt 1 fehlt er — vor dem Konto gibt es keinen Stand, der bleiben könnte.

**Er führt auf eine Seite `/einrichtung/spaeter`, die drei Dinge sagt:** der
Stand ist gespeichert; der Tab darf zu; die Anmeldung führt dorthin zurück, wo
aufgehört wurde. Ein Knopf „Weitermachen" führt über die Startseite an genau
diese Stelle. Kein Abmelden, kein Löschen, kein Zurücksetzen.

**Wer zurückkommt, erfährt es.** Führt die Startseite in die Einrichtung
zurück, zeigt der Zielschritt einmal den Hinweis „Weiter, wo Sie aufgehört
haben — Ihr Stand ist gespeichert." Beim nächsten Seitenwechsel ist er weg.
Die Startseite merkt den Wiedereinstieg im `sessionStorage`; der Rahmen liest
und löscht ihn. Kein Parameter in der Adresse, keine Zustandsverwaltung.

**Der Wiedereinstieg kennt die Prüfschritte.** `Einrichtungsschritt` bekommt
drei Ziele dazu: `upload/mietvertraege/pruefen`, wenn ein gelesener Mietvertrag
ohne `vom_nutzer_geprueft` liegt; `upload/abrechnung/pruefen` für ein
gelesenes Blatt der eigenen Abrechnung ohne Übernahme;
`upload/abrechnung/umlage`, solange die Umlagepraxis des Hauses nicht
bestätigt ist. Die Spur ist wie in 0112 der Bestand, nichts Gemerktes. Das ist
Lasses Seite und geht als Änderungswunsch; bis er drin ist, gilt die Kette aus
0112.

**Aus 0112 bleibt alles.** Diese Entscheidung ergänzt sie um den sichtbaren
Ausgang, den Hinweis beim Wiedereinstieg und drei Ziele.

## Begründung

Der sichtbare Ausgang, weil ein unsichtbarer keiner ist. Dass die Anmeldung
zurückführt, nützt nur dem, der es weiß — und niemand weiß es, bevor er es
einmal erlebt hat. Der Satz auf der Seite „Später" ist die Zusage, die den
Abbruch von einem Verlust in eine Pause verwandelt.

Ein Textverweis und kein Knopf, weil die Seite genau einen Knopf trägt, und
das ist „Weiter". Ein zweiter Knopf, der wegführt, wäre ein Angebot; ein
stiller Verweis ist eine Auskunft.

Eine eigene Seite statt eines Dialogs, weil der Vermieter danach den Tab
schließt. Ein Dialog wartet auf eine Antwort; die Seite wartet auf nichts.

Kein Abmelden, weil es keins gibt und keins gebraucht wird. Wer den Tab
schließt, ist beim nächsten Öffnen entweder noch angemeldet — dann führt die
Startseite ihn hin — oder nicht — dann tut es die Anmeldung (0112). Ein
Abmelden zu bauen, damit man aufhören darf, verwechselte die Sitzung mit der
Arbeit.

Der Hinweis beim Wiedereinstieg, weil die Weiche aus 0112 stumm ist: wer nach
drei Tagen auf „Häuser" landet, weiß nicht, ob er schon einmal hier war. Ein
Satz genügt, und er verschwindet, sobald der Vermieter weitergeht.

Die drei Ziele, weil die Übernahme der Pflichtschritt aus ADR 0002 ist. Ein
Wiedereinstieg, der genau diesen Schritt überspringt, führt den Vermieter an
seiner wichtigsten Entscheidung vorbei — und ohne Übernahme steht danach kein
Haus, und der Schritt „Häuser" fragt ihn, etwas von Hand anzulegen, das er
schon hochgeladen hat.

## Verworfene Alternativen

**Ein Abmelden-Knopf als Ausgang.** Es gibt keinen im Vertrag, und er löste
das Falsche: die Frage ist nicht, ob die Sitzung endet, sondern ob der Stand
bleibt.

**„Abbrechen", das den Stand verwirft.** Genau das Gegenteil des Ziels. Wer
verwerfen will, hat dafür „Zurück" und die Felder.

**Den Stand im Browser halten statt am Server.** ADR 0104 hält den Entwurf
einer Seite im Browser; der Wiedereinstieg über Geräte hinweg kommt aus dem
Bestand am Server (0112). Ein zweiter Ort für denselben Stand wäre ein
Widerspruch mit Ansage.

**Den Hinweis auf jeder Seite zeigen, solange die Einrichtung offen ist.**
Dann ist er Dauerrauschen und nach der zweiten Seite unsichtbar. Einmal, an der
Stelle, an der er etwas erklärt.

**Die Prüfschritte in der Oberfläche merken** — etwa im Browser, welcher
Teilschritt zuletzt offen war. Dann hinge der Wiedereinstieg vom Gerät ab, und
0112 hat entschieden, dass er aus dem Bestand kommt.

## Folgen

- 2026-09-19: `Seitenrahmen` trägt den Verweis für alle Schritte außer `konto`
  und den einmaligen Hinweis; `app/einrichtung/spaeter/page.tsx` ist neu;
  `app/page.tsx` setzt die Marke vor dem Weiterleiten. Das ist die Oberfläche
  und kommt in einer eigenen Einreichung.
- 2026-09-19: Die drei Ziele für `naechsterSchritt` und `Einrichtungsschritt`
  gehen als Änderungswunsch an den Kern: Issue #169. Der Mock zieht nach,
  sobald der Vertrag es hergibt.
- 2026-09-19, später: **Der Verweis steht in der Kopfzeile, nicht unter der
  Fußzeile.** Unter der Fußzeile sah ihn, wer die Seite zu Ende gelesen hatte —
  und wer aufhören will, liest nicht zu Ende. Jetzt rechts neben der Wortmarke,
  auf jeder Seite ab Schritt 2, weiterhin still und kein Knopf. Entscheidung des
  Projektinhabers; der Satz „unter der Fußzeile" oben gilt damit nicht mehr,
  alles Übrige bleibt.
- 2026-09-19, abends: **Der Verweis steht in der Fußzeile neben „Zurück".**
  Die Kopfzeile wirkte fremd: neben der Wortmarke hängt ein Ausgang an nichts.
  In der Fußzeile stehen die Wege aus der Seite beieinander — links „Zurück"
  und „Später weitermachen", rechts „Weiter". Die Fußzeile bekommt den Weg vom
  Rahmen über einen Kontext; außerhalb der Einrichtung (Stammdaten,
  Abrechnungslauf) zeigt sie ihn nicht. Weiterhin still, kein Knopf, nicht auf
  Schritt 1. Entscheidung des Projektinhabers.

## Offene Punkte

- 2026-09-19: **Bis die drei Ziele am Server sind, überspringt der
  Wiedereinstieg das Prüfen.** Der Hinweis auf dem Zielschritt sagt dann
  „Weiter, wo Sie aufgehört haben" — und das stimmt in diesem Fall nicht ganz.
  Bekannt und befristet.
- 2026-09-19: Ob die Anwendung hinter der Einrichtung denselben Satz braucht —
  etwa mitten in einem Abrechnungslauf —, ist nicht entschieden. Der Lauf hat
  seine eigenen Schritte (ADR 0107) und keinen Wiedereinstieg.
