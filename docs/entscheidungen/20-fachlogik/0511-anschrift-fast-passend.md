---
id: 0511
titel: Passt die Anschrift eines Dokuments zu keinem Haus genau, aber zu genau einem fast, wird es diesem Haus ohne Rückfrage zugeordnet; kommen zwei in Frage, steht es mit „prüfen“ und beiden zur Wahl
status: entschieden
datum: 2026-11-16
bereich: fachlogik
betrifft:
  - lib/anschrift.ts
  - lib/beleg/objektzuordnung.ts
  - lib/server/belege.ts
  - lib/server/stapel-zuordnen.ts
  - lib/vertrag.ts
grundlage: []
verwandt: [0065, 0228, 0294, 0306, 0478, 0485]
ersetzt:
geprueft: entfaellt
---

## Kontext

Im Lauf vom 2026-11-15 hat Lasse fünf Dokumente von Hand einem Haus
zugeordnet, weil das System keinen Vorschlag machte (Issue #1723). Jedes nannte
eine Anschrift, und jedes Mal stand dabei: „Das Dokument nennt keine Anschrift,
die zu einem Ihrer Objekte passt.“

- Zwei Versicherungspolicen nennen „x/x.1+x.2“ als Sammelnummer für zwei
  Reihenhäuser, dazu eine falsche Postleitzahl und einen Tippfehler im Ort.
  Angelegt ist nur das Haus x/1.
- Eine Handwerkerrechnung nennt „Bauvorhaben: Straße x“, ohne Unternummer.
- Ein Wirtschaftsplan ist mit angeschnittenem Briefkopf fotografiert. Die
  Straße ist um einen Buchstaben verlesen, die Hausnummer ebenso, Postleitzahl
  und Ort stimmen genau. An dieser Postleitzahl liegt genau ein Haus.
- Ein handschriftlicher Mietantrag, die Hausnummer als vierstellige Zahl
  gelesen (Lesefehler, #1317, hier kein Sollwert).

Die Texterkennung (`anschriftenImText`) suchte nur Stellen, an denen die
Hausnummer eines Hauses **genau** steht. Fand sie keine, endete sie, bevor
Straße, Postleitzahl und Ort verglichen wurden. Und #1593 hatte festgehalten,
dass „x“ nicht „x/1“ ist.

## Entscheidung

Für die **Zuordnung eines Dokuments zu einem Haus** (der Belegeingang: Liste,
Rechnungsmaske, Stapel) gilt nach der Regel aus ADR 0228 eine zweite Stufe.
Passt keines genau und auch nicht mehrere genau, kommt ein Haus **fast passend**
in Frage, wenn eine Lesung

1. **dieselbe Straße** trägt (bis auf Lesefehler, ADR 0213) und eine Hausnummer
   mit **demselben Stamm**, die für jedes Haus dieses Stamms stehen kann: die
   bloße Zahl („18“) oder eine Sammelangabe („18/18.1+18.2“). Postleitzahl und
   Ort zählen dafür nicht. Eine eigene Unternummer („18/2“), ein Buchstabe
   („14a“) oder ein Bereich („14-16“) nennt ein bestimmtes Haus und steht nicht
   für ein anderes. Nachbarnummern (12 und 14) haben verschiedene Stämme.
2. **oder eine verlesene Straße** trägt (nicht buchstabengleich, höchstens zwei
   Lesefehler) **und die Postleitzahl** des Hauses, der Ort nicht abweichend,
   die Hausnummer gleich welche. Eine klar andere Straße am selben Ort ist
   nicht das Haus: das ist das Nachbarhaus, das nicht angelegt ist. Eine
   buchstabengleiche Straße mit anderer Nummer ebenso wenig.

Kommt **genau ein** Haus in Frage, ist es **sicher**: das Dokument bekommt es
ohne Rückfrage, und der Satz sagt, woran („Nur dieses Objekt kommt in Frage.“
und was abweicht). Kommen **mehrere** in Frage (zwei angelegte Reihenhäuser
x/1 und x/2, ein Dokument mit „x“), ist es **mehrere**: „prüfen“, alle zur
Wahl, keines vorbelegt. Kommt keines in Frage, gilt die Antwort wie bisher.

Eine genau passende Hausnummer bleibt, wie sie ist, auch wenn ein Nachbarhaus
mit naher Nummer angelegt ist (Lasse, 2026-11-16, Frage 6: „nein wir lassen es
wies ist“).

**Der Satz ohne Haus.** „Das Dokument nennt keine Anschrift, die zu einem
Ihrer Objekte passt.“ entfällt. Steht keine Anschrift eines Objekts im Text:
„Auf dem Dokument steht keine Anschrift eines Ihrer Objekte.“ Ist eine
Anschrift gelesen und passt sie zu keinem Haus, nennt der Satz sie: „Die
Anschrift „…“ passt zu keinem Ihrer Objekte.“

**Der Grundsteuerbescheid** behält ADR 0478: ist er nicht an den Vermieter
gerichtet, nimmt der Stapel ein nur fast passendes Haus nicht, und er bleibt
ohne Objekt mit dem Grund „Anschrift nicht sicher“.

## Begründung

Lasse, 2026-11-16, zu den drei Wegen (A: Vorschlag mit „prüfen“, B: ohne
Rückfrage, C: wie bisher): „Wir nehmen B“. Gegen den Widerspruch zu Regel 9
und ADR 0228 (ein falsches Haus ohne Rückfrage): „was ist da wirklich das
risiko? das passiert ja nicht wirklich …“, und er hat den Sonderfall zweier
Reihenhäuser mit nahen Nummern genannt, bei dem das System „vorsichtig wird“.

Fast passend heißt nicht „zu prüfen“. Nach Regel 9 (ADR 0306) steht klar
Erkanntes als erkannt da. Was unklar ist, sind zwei Häuser, und nur dann
fragt das System.

Die zweite Stufe gilt nur beim Belegeingang. Beim Mietvertrag kann aus der
Anschrift ein Haus entstehen, und eine andere Hausnummer ist dort ein anderes
Haus (ADR 0390). Die Abrechnung hält bei einer nur fast gleichen Straße an
(ADR 0294).

Die verlesene Straße verlangt eine Postleitzahl unmittelbar hinter der
Anschrift und höchstens zwei Lesefehler. Sonst hätte die Betriebskosten-
abrechnung des Nachbarhauses im Lauf (andere Straße, gleiche Postleitzahl,
gleicher Ort) still das eigene Haus bekommen (Lasse, Frage 2: „ja“).

## Verworfene Alternativen

- **A: ein Vorschlag mit „prüfen“** bei jeder fast passenden Anschrift. Von
  Lasse verworfen: es kostet jedes Mal einen Handgriff für einen Fall, der
  „nicht wirklich“ passiert.
- **C: wie bisher.** Fünf Handgriffe im Lauf und ein Satz, der nicht stimmt.
- **Bei Handschrift strenger** (zwei Häuser mit nahen Nummern, dann auch bei
  genau passender Nummer „prüfen“). Am 2026-11-16 vorgelegt, von Lasse
  verworfen (Frage 6).
- **Eine unlesbare Hausnummer** (vierstellig gelesen) als Stamm aller Häuser
  der Straße. Nicht gebaut: im Text ist eine vierstellige Zahl hinter einer
  Straße meist ein Jahr. Der Mietantrag bleibt ein Lesefehler (#1317).

## Folgen

- `sucheFastPassendesHaus` in `lib/anschrift.ts`, aufgerufen nur aus
  `ordneObjektZu`. `anschriftenImText` nimmt zusätzlich Stellen mit dem Stamm
  einer Hausnummer und Stellen mit der Postleitzahl eines Hauses unmittelbar
  hinter der Nummer.
- `Objektvorschlag.fast_passend` sagt, dass das Haus nur fast passend erkannt
  ist. Die Oberfläche braucht es nicht; der Stapel nimmt es für den
  Grundsteuerbescheid.
- `grund` bleibt `strasse_und_hausnummer` oder `strasse_hausnummer_und_plz`,
  damit die Oberfläche nichts Neues kennen muss. Was abweicht, sagt der Satz.
- Zwei Tests aus #1593 und ADR 0294 sind geändert, weil sich die Entscheidung
  geändert hat: „18“ allein ist das einzige Haus „18/1“, und der Satz ohne
  Anschrift ist ein anderer.
- Die Liste zeigt bei einem Grundsteuerbescheid an jemand anderen das fast
  passende Haus weiter als Vorschlag; nur der Stapel nimmt es nicht.

## Offene Punkte

- [ ] 2026-11-16: Dokumente ohne Objekt, die heute in keiner Sammelprüfung
  stehen (eigene Abrechnungen, B-D2 aus #1723), zeigt „Rechnungen prüfen“
  künftig mit Grund. Oberfläche, Nico.
