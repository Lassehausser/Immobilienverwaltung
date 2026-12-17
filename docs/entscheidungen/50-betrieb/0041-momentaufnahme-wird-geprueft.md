---
id: 0041
titel: Die Momentaufnahme wird nicht erzeugt, aber ihre messbaren Behauptungen werden geprueft
status: entschieden
datum: 2026-09-02
bereich: betrieb
betrifft:
  - docs/STAND.md
  - scripts/pruefe-stand.mjs
  - .github/workflows/pruefe.yml
grundlage: []
verwandt: [0009, 0023, 0034]
ersetzt:
geprueft: entfaellt
---

## Kontext

`docs/STAND.md` sagt in ihrem eigenen Kopf: „Diese Datei ist nicht erzeugt und
wird von keiner Pruefung ueberwacht. Sie veraltet ab dem naechsten Commit, ohne
dass jemand es merkt."

Das ist keine Vermutung, sondern eine Beobachtung. Dieselbe Datei berichtet, dass
dort zwoelf Tage lang stand, der Rechenkern sei leer, obwohl er gefuellt war. Und
am 2026-09-02 stand darin, es gebe keinen Bucket, keine Storage-Policies und
keine Belegverarbeitung, waehrend alle drei seit dem Vortag existierten.

Die Datei ist trotzdem wertvoll. Sie ist der Ort, an dem ein neuer Leser oder
eine neue Sitzung erfaehrt, wo das Ganze steht: was existiert, was nachweislich
laeuft, was offen ist und was als naechstes ansteht. Das steht in keiner
erzeugten Datei, weil es ein Urteil ist und keine Ableitung.

## Entscheidung

Die Momentaufnahme bleibt von Hand geschrieben. Ihre **messbaren Behauptungen**
stehen zusaetzlich in einem eigenen Block, und `scripts/pruefe-stand.mjs` haelt
jede einzelne gegen das Repository. Der Lauf gehoert in die CI und nicht in den
pre-commit-Hook.

Die Behauptungen zerfallen in zwei Arten:

**Fest.** Aendert sich selten und traegt Bedeutung: Zahl der Migrationen, der
Tabellen, der Tabellen mit Zugriffsregel, der Entscheidungen, der offenen
Entscheidungen, der produktiven Abhaengigkeiten, sowie die drei Aussagen ueber
eine Abwesenheit — keine API-Route, die Zahl der Seiten, kein Datenbankzugriff
ausserhalb der Tests. Weicht eine davon ab, bricht die Pruefung ab.

**Beweglich.** Aendert sich mit fast jedem Commit: Zahl der Testdateien und der
geschriebenen Testfaelle. Eine Abweichung wird gemeldet und bricht nicht ab.

Das Skript aendert nichts. Es nennt die Aussage, die nicht mehr stimmt, und
verweist darauf, dass die Datei nach ihrem eigenen Kopf nicht fortschreibbar
ist: eine neue Momentaufnahme ersetzt sie vollstaendig.

## Begruendung

Erzeugen laesst sich diese Datei nicht. Der Satz „der Rechenkern traegt, die
Erfassung steht, und zwischen beiden und einer Datenbank liegt noch nichts" ist
das Wertvolle daran, und er ist aus keiner Messung abzuleiten. Eine erzeugte
Momentaufnahme waere eine Statistik und kein Stand.

Pruefen laesst sie sich sehr wohl, und zwar genau an der Stelle, an der sie
falsch wird. Eine Momentaufnahme veraltet nicht gleichmaessig: die Urteile halten
laenger als die Zahlen, und die Zahlen sind messbar.

Die Trennung in fest und beweglich ist der Kern. Bei jedem neuen Test rot zu
werden waere ein Waechter, den man nach einer Woche abschaltet, und ein
abgeschalteter Waechter ist schlechter als keiner: er senkt die Erwartung an die
anderen. Dasselbe Argument steht in ADR 0034.

Die drei Aussagen ueber eine **Abwesenheit** sind der eigentliche Grund fuer die
Pruefung. Dass etwas existiert, faellt beim Bauen auf. Dass etwas nicht mehr
fehlt, faellt niemandem auf: die erste API-Route entsteht, und der Satz „keine
API-Route" bleibt stehen und wird weiter geglaubt. Eine Abwesenheit endet
lautlos.

In die CI und nicht an die Vormerkung, weil eine Momentaufnahme innerhalb eines
Zweiges hinterherhinken darf. Waehrend gebaut wird, ist sie zwangslaeufig
ueberholt; sie muss stimmen, wenn zusammengefuehrt wird. Der pre-commit-Hook
wuerde jeden Zwischenstand blockieren und damit zum Umgehen einladen.

## Verworfene Alternativen

**Die Datei erzeugen, wie `KARTE.md`.** Waere immer richtig und immer wertlos.
Was ein Leser braucht, ist die Einordnung: welche Zahl bedeutet was, was davon
ist ein Fortschritt, was eine Luecke. Eine erzeugte Datei kann das nicht sagen.

**Nur das Alter pruefen**, also ob der genannte Commit noch der aktuelle ist.
Billig, aber es meldet bei jedem Commit etwas und sagt nie, was falsch ist. Der
Abstand wird jetzt zusaetzlich ausgegeben, aber er bricht nicht ab.

**Ein Erinnerungshaken nach dem Zusammenfuehren**, der zum Neuschreiben
auffordert. Eine Aufforderung ohne Pruefung wird zuverlaessig nicht befolgt;
dasselbe Argument hat in ADR 0034 die Markerpflicht im Code gestrichen.

**Auch die beweglichen Groessen hart pruefen.** Waere strenger und wuerde in der
Praxis dazu fuehren, dass die Zahlen mechanisch nachgetragen werden, ohne die
Saetze daneben anzusehen. Genau das soll die Pruefung verhindern.

**Die Zahlen im Fliesstext pruefen statt in einem eigenen Block.** Haette den
Block gespart, verlangt aber, Zahlen aus Prosa zu lesen. Eine Pruefung, die an
einer umformulierten Ueberschrift scheitert, ist keine.

## Folgen

`docs/STAND.md` traegt einen Block mit elf Behauptungen. Er steht sichtbar im
Dokument und nicht in einer Nebendatei: ein Leser soll sehen, welche Aussagen
maschinell gehalten werden und welche auf dem Wort des Verfassers stehen.

Eine Aenderung, die eine feste Groesse verschiebt, macht die CI rot. Der Zweig
ist damit erst zusammenfuehrbar, wenn die Momentaufnahme angesehen wurde. Das
ist der Zweck.

`AGENTS.md` nennt den Lauf unter den Befehlen und `docs/STAND.md` in der Tabelle
"Wo Kontext liegt". Letztere fehlte dort bis heute, obwohl sie die Datei ist,
die eine neue Sitzung auf Stand bringt.

## Offene Punkte

**Der Umfang der Behauptungen ist eine Setzung.** Elf Groessen, ausgewaehlt nach
dem, was heute im Dokument steht. Ob die richtigen darunter sind, zeigt sich
erst, wenn die Pruefung das erste Mal etwas Falsches durchgehen laesst.

**Die Zahl der gelaufenen Testfaelle wird nicht geprueft**, nur die der
geschriebenen. Ein Lauf braucht eine Datenbank fuer den Isolationstest, und eine
Pruefung, die nicht ueberall laeuft, ist keine. Die Prosa nennt beide Zahlen
nebeneinander, damit der Unterschied nicht fuer einen Fehler gehalten wird.

**Ein Zweig kann rot bleiben, ohne dass es an ihm liegt.** Wird die
Momentaufnahme auf `main` neu geschrieben, waehrend ein Zweig laeuft, meldet der
Zweig eine Abweichung, die beim Zusammenfuehren verschwindet. Zu beobachten; ob
es stoert, zeigt der erste Fall.
