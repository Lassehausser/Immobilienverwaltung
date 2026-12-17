---
id: 0443
titel: Zielwerte für Wartezeiten je Art des Wartens, Klick 0,1 s, Bildschirm 1 s, Speichern 1 s, Prüfen 5 s, Lesen mit Fortschritt je Dokument, gemessen an 75 von 100 Aufrufen dort, wo die Tester arbeiten
status: entschieden
datum: 2026-10-29
bereich: produkt
betrifft:
  - lib/server/messung.ts
  - scripts/ladezeiten.mjs
grundlage:
  - "Nielsen, J. (1993/2014): Response Times: The 3 Important Limits, https://www.nngroup.com/articles/response-times-3-important-limits/"
  - "Card, S. K., Robertson, G. G., Mackinlay, J. D. (1991): The Information Visualizer, an Information Workspace, CHI '91, S. 181–186"
  - "Doherty, W. J., Thadhani, A. J. (1982): The Economic Value of Rapid Response Time, IBM, Computer History Museum Nr. 102751398"
  - "Shneiderman, B. (1984): Response Time and Display Rate in Human Performance with Computers, ACM Computing Surveys 16(3)"
  - "web.dev: Web Vitals, LCP, INP (Google, Stand 2024/2025)"
  - "Myers, B. A. (1985): The importance of percent-done progress indicators, CHI '85, S. 11–17"
  - "Nah, F. F.-H. (2004): A study on tolerable waiting time, Behaviour & Information Technology 23(3), S. 153–163"
  - "Harrison, C. et al. (2007): Rethinking the Progress Bar, UIST '07; Harrison, Yeo, Hudson (2010): Faster Progress Bars, CHI '10"
verwandt: [0079, 0080, 0311, 0356, 0362]
ersetzt:
geprueft: entfaellt
---

## Kontext

Vor dem Testnutzer-Start mit rund zehn Vermietern aus Familie und
Freundeskreis will Lasse das Tempo verbessern, damit die Tester nicht ermüden.
Zwei Wünsche liegen dazu offen: #1364 (der Schritt „Prüfen“ einer Abrechnung
wartete am localhost rund zehn Sekunden, 2,6 s für die Flächen und 7,3 s für
die Prüfung, davon 7,0 s in 34 Datenbankrunden nacheinander) und #659 (das
Lesen eines Dokuments dauert 20 bis 50 s, ein Viertel bis ein Drittel davon
vor dem eigentlichen Fragebogen).

Bis hierher gab es keinen Maßstab, wann etwas schnell genug ist. Am
2026-10-15 und 2026-10-21 hat Lasse einen Zielwert vertagt, „erst messen“.
Gemessen ist inzwischen (`node scripts/ladezeiten.mjs`, drei Sitzungen vom
22. bis 25.10.): Bildschirme sind am localhost nach 1,5 bis 4 s voll, die
Startseite nach rund 6 s. Von der Serverzeit gehen 77 % in das Warten auf die
Datenbank, 21 % in die Prüfung der Anmeldung, 2 % in das Rechnen.

Am 2026-10-29 hat Lasse Recherche mit Quellen verlangt, ausdrücklich genannt
waren die Grenzen nach Nielsen und die Doherty-Schwelle von 400 ms. Die
Recherche liegt in dieser Entscheidung unter Begründung.

## Entscheidung

**Für jede Art des Wartens gilt ein Zielwert und eine Obergrenze.** Der
Zielwert gilt für 75 von 100 Aufrufen, die Obergrenze für 95 von 100.

| Art des Wartens | Ziel | Obergrenze | Was der Vermieter sieht |
|---|---|---|---|
| Klick mit sichtbarer Reaktion (Haken, Knopf, Auswahl) | 0,1 s | 0,2 s | Die Änderung selbst, keine Ladeanzeige. Der Server bestätigt dahinter. |
| Neuer Bildschirm mit Daten vom Server | 1 s | 2,5 s | Unter etwa 0,3 s nichts außer dem Ergebnis, danach Platzhalter in der Form des Inhalts. |
| Speichern und weiter | 1 s | 2 s | Der Knopf zeigt den Wartezustand und lässt sich nicht doppelt drücken. Keine ganzseitige Ladeanzeige. |
| Längere Rechnung (Abrechnung prüfen) | 5 s | 10 s | Ein Text, was gerade geschieht. Keine Prozentzahl. |
| Dokument lesen lassen | Hochladen in 1 s bestätigt | | Fortschritt je Dokument mit Restzeit, sichtbare Bewegung mindestens jede Sekunde. |

**Gemessen wird dort, wo die Tester arbeiten.** Maßgeblich ist die Fassung
auf dem Server der Tester. Der localhost ist eine obere Schranke dafür: er
enthält den Weg von Lasses Rechner zur Datenbank in Frankfurt, den der Server
der Tester nicht hat, wenn er in derselben Region steht.

**Für das Lesen gilt weiter die Entscheidung vom 2026-10-05:** die Einrichtung
wartet auf der Seite. Das Ziel beim Lesen ist deshalb sichtbarer Fortschritt
und weniger Zeit je Dokument, nicht das Weiterarbeiten im Hintergrund.

## Begründung

Die drei Grenzen 0,1 s, 1 s und 10 s stehen bei Nielsen (1993) als Faustregel:
bis 0,1 s wirkt eine Reaktion unmittelbar, bis 1 s bleibt der Gedankenfluss
ungestört, ab 10 s wendet sich der Nutzer ab und braucht eine Angabe, wann es
fertig ist. Card, Robertson und Mackinlay (1991) nennen dieselben drei Werte,
abgeleitet aus Modellen der Wahrnehmung, und verlangen eine Statusmeldung in
Abständen von höchstens etwa 1 s. Daraus kommen Klick, Bildschirm und die
Bewegung der Leseanzeige.

Google setzt für Webseiten zwei Schwellen, an Felddaten kalibriert: die
Antwort auf eine Eingabe ist gut bis 200 ms (INP), der größte Inhalt einer
Seite gut bis 2,5 s (LCP), jeweils am 75. Perzentil. Daher kommen die
Obergrenzen für Klick und Bildschirm und das Maß von 75 von 100 Aufrufen. Die
Obergrenze an 95 von 100 ist eigene Wahl: sie hält seltene Ausreißer sichtbar,
die im 75er-Maß verschwinden.

Für das Prüfen gibt es keine Studie, die genau 5 s nennt. Nielsen ordnet 2 bis
10 s einer Belegtanzeige ohne Prozent zu; über 10 s verlässt ein Vorgang die
Aufmerksamkeit. 5 s liegt in der Mitte dieses Bereichs, 10 s ist seine Grenze.

Für das Lesen sind Fortschrittsanzeigen gemessen: Myers (1985, 48 Personen,
Wartezeiten 1 bis 17 s) fand sie deutlich bevorzugt, auch bei schwankenden
Zeiten. Nah (2004) fand, dass Rückmeldung die tolerierte Wartezeit verlängert;
gelesen ist dort nur der Abstract. Harrison (2007) fand, dass Pausen gegen
Ende einen Balken länger wirken lassen. Für 20 bis 50 s je Dokument gibt es
keine Messung; die Studien arbeiten mit 5 bis 17 s. Deshalb ist der Zielwert
beim Lesen eine Anforderung an die Anzeige, keine Zahl für die Dauer.

Die Verzögerung von etwa 0,3 s, bevor ein Platzhalter erscheint, ist eine
Konvention aus Gestaltungssystemen (Kolibri, Stripe), keine gemessene Grenze.
Sie verhindert, dass eine Anzeige nur aufblitzt.

## Verworfene Alternativen

**Die Doherty-Schwelle von 400 ms als eigener Zielwert.** Im IBM-Dokument von
1982 (Doherty und Thadhani, im Archiv des Computer History Museum gelesen)
steht diese Zahl nicht. Gemessen wurden Eingaben je Stunde bei Programmierern
an Großrechnern, bei Antwortzeiten von 0,3, 0,6, 1, 2 und 3 s; die Aussage
lautet „unter einer Sekunde“. Shneiderman (1984) kritisiert, dass Eingaben je
Stunde keine Produktivität messen und dass es Feldstudien ohne Kontrolle
waren. Die 400 ms gehen auf spätere Zusammenfassungen zurück. Was sich aus der
Quelle halten lässt, steckt schon in der Grenze von 1 s.

**Ein einziger Zielwert für alles, etwa „unter 1 s“.** Am 2026-10-15
vorgeschlagen. Er wäre für das Prüfen und das Lesen unerreichbar und würde
deshalb nicht ernst genommen; für den Klick wäre er zehnmal zu lax.

**Der Mittelwert als Maß.** Ein Mittelwert lässt einen Bildschirm, der meist
0,5 s und jedes zehnte Mal 8 s braucht, gut aussehen. Der Vermieter erinnert
sich an die 8 s.

**Der localhost als Maßstab.** Er misst den Weg von Lasses Rechner nach
Frankfurt mit, rund 35 ms je Datenbankfahrt (gemessen 2026-10-29) und mehr
unterwegs. Bei 34 Runden nacheinander ist das ein großer Teil der Zeit, den
die Tester nicht haben, wenn ihr Server neben der Datenbank steht.

**Das Lesen in den Hintergrund legen**, wie es die Recherche für Vorgänge über
10 s nahelegt. Lasse hat am 2026-10-05 entschieden, dass die Einrichtung auf
der Seite wartet, und das am 2026-10-29 bestätigt.

## Folgen

- Jeder Wunsch zum Tempo nennt die Art des Wartens und misst vorher und
  nachher gegen diese Tabelle.
- Gemessen wird bis auf weiteres mit `node scripts/ladezeiten.mjs`. Das
  misst die Zeit am Server, nicht die im Browser; die Zeit bis zur sichtbaren
  Antwort ist damit unterschätzt.
- Der Server der Tester steht in derselben Region wie ihre Datenbank. Sonst
  gilt die Begründung zum localhost gegen ihn.

## Offene Punkte

- 2026-10-29: Gemessen ist bisher nur am localhost. Die erste Messung auf dem
  Server der Tester steht aus.
- 2026-10-29: Die Zeit im Browser misst niemand. Die Klickspur (#1428) soll
  Ladezeiten je Tester aufzeichnen; dann lassen sich Klick und Bildschirm am
  75. und 95. Perzentil prüfen.
- 2026-10-29: Seow (2008) nennt ähnliche Stufen (0,1 bis 0,2 s, 0,5 bis 1 s,
  2 bis 5 s, 7 bis 10 s); gelesen ist nur das Inhaltsverzeichnis, deshalb ist
  er nicht unter `grundlage`.
