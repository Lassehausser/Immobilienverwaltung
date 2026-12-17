---
id: 0080
titel: Die abgeschickte Station steht am Server und gibt das Lesen erst frei
status: entschieden
datum: 2026-09-10
bereich: betrieb
betrifft:
  - supabase/migrations/0031_upload_abschluss.sql
  - lib/server/upload.ts
  - lib/server/belege.ts
  - app/api/einrichtung/upload/abschluss/route.ts
  - tests/isolation.test.ts
grundlage: []
verwandt: [0002, 0005, 0052, 0068, 0074, 0079]
ersetzt:
geprueft: entfaellt
---

## Kontext

ADR 0079 hat Ablegen und Lesen getrennt: gelesen wird auf Anstoß, und der
Anstoß kommt, wenn der Vermieter eine Station des geführten Uploads abschickt.

Die Entscheidung baute den Anstoß, nicht seinen Grund. Sie hielt das selbst als
offenen Punkt fest: **der Abschluss eines Teilschritts wurde serverseitig nicht
festgehalten.** Der Server las, weil er gefragt wurde. Ob jemand tatsächlich
abgeschickt hatte, wusste er nicht — das stand allein in der Oberfläche.

Damit war „bezahlt wird nur, was zugesagt wurde" eine Absprache und keine
Regel. Eine Absprache, die an einer Stelle Geld ausgibt, ist zu wenig: sie hält,
solange niemand die Reihenfolge vertauscht, und sie hält nicht, wenn jemand die
Oberfläche umgeht oder einen Aufruf aus einem Skript wiederholt.

Dazu kommt der schlichtere Mangel: nach einem Neuladen oder auf einem anderen
Gerät wusste niemand mehr, welche Station schon fertig war.

## Entscheidung

Der Abschluss einer Station ist eine festgehaltene Handlung. Eine Zeile je
Nutzer und Station in `upload_abschluss`, geschrieben über eine eigene Route.

**Ein Blatt, das eine Stufe trägt, wird erst gelesen, wenn deren Station
dasteht.** Sonst `stufe_nicht_abgeschlossen`. Trägt es keine Stufe, gibt es
keine Station, auf die zu warten wäre — dann wird gelesen.

Das Tor steht vor dem Herunterladen der Datei und lange vor dem Modell: eine
Absage soll nichts gekostet haben.

## Begründung

**Eine Regel statt einer Absprache.** Der Unterschied zeigt sich erst, wenn
jemand die Reihenfolge vertauscht — und genau dann soll er sich zeigen.
Dieselbe Linie wie Regel 8: der Übergang, an dem etwas zählt, ist eine
Nutzerhandlung und kein Nebeneffekt.

**Der Abschluss ist die Stelle, an der Geld ausgegeben wird.** Er gehört
deshalb dorthin, wo auch die Freigabe einer Abrechnung steht: auf eine eigene
Route, die nichts anderes tut. Ein Feld an einer anderen Schreibbewegung wäre
mitgesetzt worden, ohne dass jemand es wollte.

**Eine Zeile je Station und keine vier Spalten an einer Nutzerzeile.** Vier
Zeitstempel wären dasselbe in schlechter: eine fünfte Station bräuchte eine
Migration, und die naheliegende Abkürzung wäre, sie ohne Abschluss zu bauen.

**Zweimal abschicken zählt einmal.** Sonst stünde dort nicht, wann der
Vermieter fertig war, sondern wann er zuletzt geklickt hat.

**Kein Zurücknehmen, weil keines gebraucht wird.** Wer nach dem Abschicken noch
eine Datei ablegt, kann das — das Annehmen ist nicht gesperrt, und die Datei
wird sofort gelesen, weil ihre Station schon dasteht. Ein Weg zurück würde also
nichts öffnen, was verschlossen wäre; er würde nur erlauben, einen
abgeschlossenen Schritt als offen darzustellen.

## Verworfene Alternativen

**Nur festhalten und nicht sperren.** Die Aufzeichnung ohne das Tor. Verworfen,
weil sie eine Auskunft schafft, die niemand benutzt — und weil der Zweck der
Aufzeichnung gerade ist, dass der Server die Frage beantworten kann, bevor er
Geld ausgibt.

**Das Tor in der Oberfläche.** Sie weiß ohnehin, wann abgeschickt wurde.
Verworfen aus demselben Grund, aus dem der Filter nach ADR 0078 am Server steht:
eine Regel, die nur dort gilt, wo sie nachgebaut ist, gilt an der nächsten
Stelle nicht.

**`bestaetigt_am` aus dem Uploadstand benutzen.** Es steht im Typ der
Oberfläche und meint den Abschluss des **ganzen** geführten Uploads, Teilschritt
sechs. Es je Station umzudeuten hieße, einem bestehenden Feld eine zweite
Bedeutung zu geben — derselbe Fehler, den ADR 0074 bei `dokumentart` vermeidet.

**Das Lesen an den Abschluss hängen, also in derselben Route lesen.**
Verworfen aus dem Grund, den ADR 0079 schon nennt: zwölf Verträge sind
vierundzwanzig Modellaufrufe, und die Anfrage läuft ab, bevor der letzte zurück
ist. Der Abschluss gibt frei, er liest nicht.

**Die Stationen aus den Belegzeilen ableiten,** etwa „abgeschickt, sobald ein
Blatt der Stufe gelesen ist". Verworfen, weil das die Wirkung zur Ursache
erklärt: gelesen wird, **weil** abgeschickt wurde.

## Folgen

2026-09-10: Migration 0031 legt `upload_abschluss` an, mit Regel und
Isolationstest im selben Commit (Regel 6). Nur `select` und `insert`, wie beim
Protokoll aus Migration 0026.

2026-09-10: Die vier Stufen stehen damit an **vier** Stellen:
`app/anbindung/typen.ts`, `lib/beleg/weiche.ts`, die Regel von Migration 0027
und die von Migration 0031. Eine fünfte Station ist eine Änderung an allen
vieren. Das ist der Preis dafür, dass jede Stelle für sich abbricht statt
durchzulaufen.

2026-09-10: Die Oberfläche muss die Reihenfolge einhalten: erst abschicken, dann
der Reihe nach lesen. Ruft sie in der falschen Reihenfolge, bekommt sie 409 und
nicht ein stilles Nichts.

2026-09-10: `uploadStufenLesen` beantwortet nach einem Neuladen, welcher Schritt
fertig ist. Diese Auskunft gab es bisher nur im Browserspeicher — sie war beim
Gerätewechsel weg.

2026-09-10: Ein eigener Vermerk `upload.stufe_abgeschlossen`. Damit steht im
Protokoll, wann der Vermieter das Lesen freigegeben hat.

2026-11-11: Abgeschickt wird seit ADR 0489, Punkt 5, auch von selbst: sagt
der Vermieter, dass keine Dokumente mehr kommen (`sobald_hochgeladen`),
schickt der Server die Station ab, sobald kein Hochladen des Kontos mehr im
Gang ist. Der Vermerk `upload.stufe_abgeschlossen` trägt dann `von_selbst`;
die Vormerkung selbst steht als `upload.stufe_vorgemerkt` im Protokoll.

## Offene Punkte

2026-09-10: `opt_in` bleibt ohne Ort. Diese Entscheidung regelt den Abschluss
einer Station, nicht die Frage, ob der Vermieter den geführten Upload überhaupt
benutzen will. Issue #32 bleibt insoweit offen.

2026-09-10: Ein Blatt ohne Stufe wird sofort gelesen. Für den geplanten eigenen
Rechnungs-Upload im laufenden Betrieb wird zu entscheiden sein, ob er eine
eigene Station bekommt oder ohne bleibt. Heute gibt es ihn nicht.
