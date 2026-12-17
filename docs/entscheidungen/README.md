# Entscheidungen

Eine Datei pro Entscheidung. Nummeriert, nie überschrieben, nur ersetzt.

## Verzeichnisse

```
00-grundlagen/    Sprache, Datenbank, Hosting, Repository
10-datenmodell/   Schemastruktur, Zeitscheiben, Snapshots
20-fachlogik/     Umlage, Abgrenzung, Rundung, Rechtsauslegung
30-sicherheit/    RLS, Mandantentrennung, Geheimnisse, DSGVO
40-produkt/       Zielgruppe, Haftungsgrenze, Umfang
50-betrieb/       Migrationen, Tests, Deployment, Backups
60-oberflaeche/   Aufbau, Bedienung, Darstellung, Texte der Oberfläche
```

`60-oberflaeche/` gehört nach `.github/CODEOWNERS` dem, der die Oberfläche
baut, und ist der einzige Entscheidungsordner, der nicht dem Gründer gehört.
Die Zuständigkeit folgt dem **Thema, nicht dem Verfasser**: dort darf auch
geändert werden, was jemand anderes geschrieben hat, und in den übrigen sechs
Ordnern umgekehrt. Siehe ADR 0053.

Die Nummern erzwingen eine Sortierung. Zwei Ebenen sind das Maximum. Wenn eine
Entscheidung in zwei Bereiche fällt, wählst du den mit dem größeren Gewicht und
setzt `verwandt` auf die andere.

Der Dateiname ist `NNNN-kurzer-titel.md`, wobei `NNNN` global fortlaufend ist,
nicht pro Verzeichnis. Damit ist die Nummer eine eindeutige Referenz, auch wenn
eine Datei später in ein anderes Verzeichnis wandert.

## Vorlage

```markdown
---
id: 0000
titel: Kurzer Aussagesatz im Präsens
status: entschieden          # entschieden | offen | ersetzt | verworfen
datum: 2026-08-05
bereich: fachlogik           # grundlagen | datenmodell | fachlogik | sicherheit | produkt | betrieb
betrifft:                    # Pfade im Code, die davon abhängen
  - lib/abrechnung/geld.ts
grundlage:                   # Paragraphen, Urteile, externe Quellen
  - "§ 556 Abs. 3 BGB"
verwandt: [0004, 0011]
ersetzt:                     # ID der Entscheidung, die diese ablöst
geprueft: nein               # bei rechtlichen Grundlagen: anwaltlich geprüft?
---

## Kontext

Was war die Situation. Was zwang zu einer Entscheidung.

## Entscheidung

Ein Satz, was gilt. Im Präsens, als Regel formuliert.

## Begründung

Warum diese und nicht die Alternativen.

## Verworfene Alternativen

Was noch in Frage kam und warum es ausfiel. Dieser Abschnitt ist der wertvollste
für jemanden, der später dazukommt, weil er die naheliegende Frage "warum nicht
einfach X" beantwortet.

## Folgen

Was daraus im Code folgt. Was dadurch teurer oder unmöglich wird.

## Offene Punkte

Was diese Entscheidung nicht klärt.
```

## Status

| Status | Bedeutung |
|---|---|
| `entschieden` | gilt, ist im Code umgesetzt |
| `offen` | Frage ist erkannt, Antwort steht aus, blockiert eventuell etwas |
| `ersetzt` | eine neuere Entscheidung gilt, siehe deren `ersetzt`-Feld |
| `verworfen` | wurde erwogen und abgelehnt, ohne dass etwas an ihre Stelle trat |
| `veraltet` | gilt nicht mehr, weil der Gegenstand entfallen ist. Keine Nachfolgeentscheidung |

## Wann eine neue ADR und wann eine Ergänzung

| Fall | Vorgehen |
|---|---|
| Neues Thema | neue ADR. Normalfall, oft |
| Wahl wird ersetzt | neue ADR, alte auf `ersetzt`. Normalfall, seltener |
| Umsetzung wird korrigiert | Ergänzung unter Folgen. Keine neue ADR |

Git bewahrt jede Fassung ohnehin. Die Append-only-Regel schützt keine Daten,
sondern das, was jemand liest, der die Datei heute aufmacht: eine still
umgeschriebene ADR liest sich, als hätte immer das dort gestanden, und die
Warnung von damals verschwindet aus dem Bild.

Unveränderlich: Kontext, Entscheidung, Begründung, Verworfene Alternativen.
Veränderlich: der Status, das ist sein Zweck.
Fortschreibbar: Folgen und Offene Punkte.
Zu berichtigen beim Statuswechsel: Kandidaten, Warum offen, Blockiert, Nächster
Schritt, Was zu tun ist. Diese Abschnitte beschreiben einen Zustand, und ein
überholter Zustand liest sich wie ein geltender. Eine ADR mit Status `ersetzt`
oder `verworfen` trägt keinen Abschnitt "Blockiert" mehr.

Erste Prüffrage: hat sich die Wahl geändert, oder ist Wissen über ihre Folgen
dazugekommen? Wahl geändert heißt neue ADR.

Zweite Prüffrage, die öfter greift: würde der Abschnitt in einem Jahr noch
stimmen, wenn sich die Umsetzung geändert hat? Wenn nein, steht dort
Umsetzungsdetail, das in den Code gehört. Eine ADR, die man ständig ändern
will, ist zu detailliert geschrieben.

## Datum und Verlauf

`datum` im Frontmatter ist das **Entscheidungsdatum** und ändert sich nie.

Ergänzungen unter Folgen und Offene Punkte beginnen mit ihrem eigenen Datum,
also `2026-08-06: ...`. Damit sieht der Leser den Zeitverlauf im Abschnitt.

Das Änderungsdatum wird weder gepflegt noch angezeigt. `KARTE.md` führt unter
"Fortgeschrieben" nur `ja` oder einen Strich, abgeleitet aus den datierten Zeilen
unter Folgen und Offene Punkte, nicht aus Git. Früher las `scripts/karte.mjs` das
Datum aus `git log`; das verstieß gegen ADR 0009 und ist seit dem 2026-08-27
zurückgebaut. Der vollständige Verlauf steht in Git, in GitHub pro Datei über
History und Blame.

`veraltet` und `ersetzt` unterscheiden sich: bei `ersetzt` gibt es eine neuere
Entscheidung zum gleichen Thema, bei `veraltet` ist der Code oder das Problem
weg. Ohne diese Unterscheidung füllt sich die Ablage mit Einträgen, die formal
gelten und faktisch nichts mehr steuern.

Offene Entscheidungen sind ausdrücklich vorgesehen. Eine erkannte, dokumentierte
offene Frage ist ein Ergebnis. Sie verhindert, dass ein Werkzeug still eine
Annahme trifft.

Seit dem 2026-10-24 steht eine neue offene Frage als **Issue** und nicht mehr
als ADR mit Status `offen`; die ADR schreibt, wer baut, beim Bauen (ADR 0418).
Die offenen ADRs von davor bleiben und werden wie bisher entschieden, ersetzt
oder verworfen.

## Karte erzeugen

```bash
node scripts/karte.mjs
```

Liest alle ADRs, prüft die Verweise auf Konsistenz und schreibt `KARTE.md` mit
Tabelle und Mermaid-Graph. GitHub rendert Mermaid direkt.

`KARTE.md` wird **nie von Hand bearbeitet.**

## Durchsicht

Einmal im Quartal, eine Stunde, vier Fragen:

1. Gilt eine Entscheidung mit Status `entschieden` faktisch nicht mehr? Dann auf
   `veraltet` setzen.
2. Wird eine Festlegung wiederholt getroffen, für die es keine ADR gibt? Dann
   schreiben.
3. Zeigt ein `betrifft`-Pfad auf Code, den es nicht mehr gibt? Dann prüfen, ob
   die Entscheidung oder der Pfad veraltet ist.
4. Steht eine offene Frage länger als ein Quartal offen? Dann entweder
   entscheiden oder begründen, warum sie offen bleibt.

Ohne diese Durchsicht füllt sich die Ablage mit gültig aussehenden Einträgen,
und dann wird ihr nicht mehr geglaubt.

## Was hier nicht hingehört

Fachwissen. Ob die Rauchwarnmeldermiete umlagefähig ist, gehört nach
`docs/fachwissen/`, weil sich diese Antwort mit neuer Rechtsprechung ändert. Eine
ADR wäre nur die Entscheidung, wie das Produkt mit strittigen Positionen umgeht,
etwa der dreiwertige Zustand `klaerung_erforderlich`.

Die Prüffrage: würde sich das in zwei Jahren ändern, ohne dass jemand eine
Entscheidung trifft? Dann ist es Fachwissen.
