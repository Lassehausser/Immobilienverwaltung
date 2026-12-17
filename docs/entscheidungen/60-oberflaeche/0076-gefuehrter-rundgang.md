---
id: 0076
titel: Der geführte Rundgang wird selbst gebaut, und sein Stand liegt im Browser
status: entschieden
datum: 2026-09-09
bereich: oberflaeche
betrifft:
  - components/tour/rundgang.tsx
  - components/tour/schritte.ts
  - components/tour/position.ts
  - app/tour.ts
  - app/(anwendung)/hilfe/page.tsx
grundlage: []
verwandt: [0005, 0045, 0048]
ersetzt:
geprueft: entfaellt
---

## Kontext

Nach der Einrichtung landet der Vermieter auf `/objekte` und steht vor vier
Bereichen, die niemand erklärt. Ein geführter Rundgang sollte das schließen: er
hebt nacheinander Bereiche hervor, erklärt sie in zwei Sätzen und folgt dabei
dem Arbeitsablauf statt der Anordnung auf dem Bildschirm.

Beim Planen kam heraus, dass dafür mehr fehlt als die Schritte selbst: Es gab
keinen Dialog-, Overlay- oder Portal-Baustein, keine Fokusfalle, keine
Escape-Behandlung und keine Stapelordnung — im ganzen Baum nicht.

## Entscheidung

Der Rundgang wird selbst gebaut, ohne fremde Bibliothek. Sein Stand liegt im
Browserspeicher, nicht am Server. Er läuft nur oberhalb von 600 px, und er
meldet sich nach einer Unterbrechung nicht von allein zurück.

## Begründung

**Selbst gebaut, weil ADR 0005 es so vorgibt.** `react-joyride`, `driver.js`,
`shepherd.js`, Radix und Floating UI sind weitere UI-Bibliotheken und damit
ausgeschlossen. Der Preis ist Handarbeit: Abdunklung, Platzierung, Fokusfalle,
Escape, Warten auf das Ziel. Der Gewinn ist, dass die Bausteine dem
Designsystem folgen statt einer fremden Gestaltung — und dass die Ebene, die
dabei entsteht, später auch Dialog und Toast trägt.

**Der Stand liegt im Browser**, nach dem Muster von `app/sitzung.ts`. Am Server
bräuchte er eine Spalte an `profil`, also eine Migration in fremdem Eigentum,
eine Route und einen Eintrag im Datenvertrag — für einen Merker, der niemandem
weh tut, wenn er verloren geht. Der Preis wird hier genannt und nicht
verschwiegen: Wer den Browser wechselt oder den Speicher leert, bekommt den
Rundgang erneut angeboten.

**Unterbrechen ist nicht Abbrechen.** Wer mitten in der Tour aussteigt, will
meistens nur gerade etwas anderes tun. Der Schritt bleibt deshalb gemerkt, und
die Hilfeseite bietet das Fortsetzen an. Nur „Überspringen" am Angebot heißt
wirklich „nein".

**Von allein meldet sich der Rundgang nicht zurück.** Wer ihn weggeklickt hat,
hat ihn weggeklickt. Sich ungefragt zurückzumelden ist genau das Verhalten, das
Tutorials lästig macht; der Weg zurück führt über die Hilfeseite.

**Nicht unterhalb von 600 px.** Die feste Navigationsleiste ist 260 px breit,
die Textkarte 360 px — das passt auf einem Telefon nicht nebeneinander. Was die
Leiste unterhalb der Desktop-Breite überhaupt tut, ist im Designsystem
ausdrücklich offen; der Rundgang folgt derselben Vertagung.

## Verworfene Alternativen

**Eine fertige Tour-Bibliothek.** Deutlich weniger Code und alle Randfälle
gelöst. Ausgeschlossen durch ADR 0005; sie brächte außerdem eine eigene
Gestaltung mit, die neben dem Designsystem stünde.

**Der Stand an `profil`.** Gilt über Geräte hinweg und ist dauerhaft. Verworfen
für die erste Fassung: Migration, Route und Datenvertrag für einen Merker, der
den Verlust verträgt. `app/tour.ts` gibt schon jetzt Versprechen zurück, damit
der Umzug diese eine Datei ändert und sonst nichts.

**Ein Loch-Schatten** (`box-shadow: 0 0 0 9999px`) statt vier Bändern. Weniger
Code, missbraucht aber einen Schatten als Flächenfüller; Schatten sind
schwebenden Ebenen vorbehalten.

**Weiches Scrollen zum Ziel.** Angenehmer anzusehen, überschreitet aber die
200-ms-Grenze des Designsystems und endet ohne verlässliches Signal — das
Zielrechteck wäre beim Messen falsch.

**Anker über einen React-Kontext** statt `data-tour` im Markup. Besser
gekapselt, verlangt aber einen Provider und dass jede Zielkomponente vom
Rundgang weiß. Die Seiten haben bewusst keinen gemeinsamen Zustand.

**Die Detailseiten und den vierstufigen Abrechnungslauf mitnehmen.** Der
Rundgang müsste dafür selbst eine Kennung auflösen und mit der Weiche in
`app/(anwendung)/abrechnungen/[id]/(lauf)/layout.tsx` konkurrieren. Die erste
Fassung bleibt bei den vier Übersichtsseiten.

## Folgen

2026-09-09: Es gibt eine Stapelordnung im Projekt — `--ebene-inhalt` und
`--ebene-rundgang`. Vorher gab es keine. Wer eine weitere Ebene braucht, trägt
sie im Designsystem ein, statt eine Zahl zu raten.

2026-09-09: `--color-abdunklung` und `--shadow-schwebend` werden zum ersten Mal
benutzt. Beide lagen seit dem Aufbau des Designsystems ungenutzt da.

2026-09-09: Die Navigation hat einen fünften Punkt, „Hilfe". Er ist der einzige
Weg zurück in eine unterbrochene Tour.

2026-09-09: Vier Seiten tragen `data-tour`-Marken. Wer dort umbaut, sieht die
Marke im Markup und weiß, dass ein Schritt daran hängt.

2026-09-09: Die 600-Pixel-Grenze erklärt sich auf der Hilfeseite. Sie schweigt
sonst: Unter dieser Breite bietet sich der Rundgang schlicht nicht an, und
niemand erfährt warum. Der Wert steht als `MINDESTBREITE` in
`components/tour/rundgang.tsx` und wird von der Hilfeseite von dort geholt,
damit Text und Verhalten nicht auseinanderlaufen.

2026-10-01: Der Rundgang heißt im Nutzertext „Tour", beginnt auf dem Start
und bietet sich nicht mehr von selbst an; er kommt nur noch über den
Willkommensbildschirm oder die Hilfeseite. Zwölf statt vierzehn Schritte, mit
Bewegung je Schritt. → ADR 0248

## Offene Punkte

2026-09-09: **Der Umzug auf den Server** ist vorbereitet, aber nicht getan. Er
bräuchte eine Spalte an `profil`, eine Route und einen Eintrag im Datenvertrag.

2026-09-09: **Zwei geöffnete Reiter** teilen sich den Stand, und der letzte
Schreiber gewinnt. Ein `storage`-Zuhörer würde das auflösen; für einen
zweiminütigen Rundgang war es die Mühe nicht wert.

2026-09-09: **Ob der Rundgang auf dem Telefon laufen soll**, hängt an der
offenen Frage zur Navigationsleiste unterhalb der Desktop-Breite.

2026-09-23: Die Leiste hat unterhalb von 600px jetzt eine eigene Fassung —
Kopfzeile mit Menüknopf, die Leiste fährt auf Druck herein (ADR 0153, Folgen
vom selben Tag). **Der Rundgang bleibt dort trotzdem aus.** Seine Schritte
zeigen auf Punkte der Leiste, und die ist auf dem Handy zugeklappt; die
Textkarte ist mit 360px außerdem fast so breit wie das Fenster. Ob er für das
Handy eine eigene Fassung bekommt, ist weiter offen — nur hängt es nicht mehr
an der Leiste.
