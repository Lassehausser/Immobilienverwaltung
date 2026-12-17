---
id: 0405
titel: Die Tour spricht jeden Satz mit einer vorab aufgenommenen Stimme; Musik und Geräusche treten darunter zurück, "Klang aus" schaltet beides ab
status: entschieden
datum: 2026-10-20
bereich: oberflaeche
betrifft:
  - components/tour-film.tsx
  - components/tour-stimme.ts
  - app/filmklang.ts
  - public/tour/stimme/
grundlage:
  - "ElevenLabs, Hilfe: What happens to my content after my subscription ends? (https://elevenlabs.io/docs/help-center/account/general/what-happens-to-my-content-after-my-subscription-ends)"
  - "ElevenLabs, Voice Library Addendum (https://elevenlabs.io/vla)"
verwandt: [0382]
ersetzt:
geprueft: nein
---

## Kontext

Die Tour nach der Einrichtung (components/tour-film.tsx, ADR 0382) zeigt je
Schritt einen Satz unter dem Bild, mit Musik und Geräuschen aus
app/filmklang.ts. Nico hat am 2026-10-20 gefragt, ob eine KI-Stimme die
Sätze sprechen kann.

Drei Wege standen zur Wahl: die Sprachausgabe des Browsers, Aufnahmen, die
einmal vorab erzeugt und mit der Anwendung ausgeliefert werden, oder eine
Stimme, die der Server bei jedem Aufruf neu erzeugt. Die Sätze der Tour sind
fest, ohne Zahlen vom Server und ohne Namen.

## Entscheidung

Jeder Satz der Tour hat eine vorab aufgenommene Datei unter
`public/tour/stimme/`, zugeordnet über den Wortlaut in
`components/tour-stimme.ts`. Gibt es zu einem Satz keine Aufnahme, schweigt
die Tour dort. Solange die Stimme spricht, gehen Musik und Geräusche auf gut
ein Drittel zurück (rund 9 dB). "Klang aus" schaltet Stimme, Musik und Geräusche zugleich ab.
"Automatisch weiter" wartet, bis die Stimme fertig ist.

Aufgenommen ist mit ElevenLabs, Stimme "German Narration - Clear Professional
Voice. Helmut Clark" aus deren Stimmenbibliothek, Modell v4, Geschwindigkeit
1,00, Stabilität 50, Ähnlichkeit 75. Neue oder geänderte Sätze werden mit
genau diesen Einstellungen aufgenommen.

## Begründung

**Vorab statt live.** Die Sätze ändern sich nur mit dem Code. Eine Stimme
vom Server bräuchte eine neue Route, einen Schlüssel zu einem fremden Dienst,
laufende Kosten und Wartezeit vor jedem Satz - für Text, der feststeht.
Vorab aufgenommen klingt die Stimme überall gleich, beim Abspielen geht
nichts nach außen, und es kommt keine Abhängigkeit dazu (ADR 0005).

**Nicht die Browserstimme.** Ihr Klang hängt vom Gerät ab, und nicht jeder
Browser hat eine deutsche Stimme. Für die Ankunft, die wie ein Film wirken
soll, war das zu wenig.

**Zuordnung über den Wortlaut, nicht über die Nummer.** Würde ein Satz
eingefügt oder geändert, spräche eine Zuordnung nach Nummer still den
falschen Satz. Über den Wortlaut findet die Tour dann keine Aufnahme und
schweigt, und der Test `components/__tests__/tour-stimme.test.ts` wird rot.

**Ein Schalter.** Wer den Klang abschaltet, will in aller Regel auch keine
Stimme (Nico am 2026-10-20: "Klang aus für Stimme und Sounds").

**Musik unter der Stimme leiser.** Nico am 2026-10-20: Musik und Geräusche
sollen "nicht zu laut sein mit der Stimme". Zuerst ein Viertel (12 dB);
nach dem Anhören wollte Nico die Musik "einen Ticken lauter im Hintergrund",
daher gut ein Drittel.

**ElevenLabs.** In den Vergleichen, die am 2026-10-20 zu finden waren, wurde
ElevenLabs für deutsche Stimmen meist an erster Stelle genannt; einen
unabhängigen Hörvergleich gab es nicht. Nico hat die Stimme nach Gehör
gewählt.

## Verworfene Alternativen

**Browserstimme** (`speechSynthesis`): kostenlos, aber Klang je nach Gerät,
siehe oben.

**Stimme live vom Server:** siehe oben. Dazu läge die Route unter `app/api/`
und damit nicht im Bereich der Oberfläche.

**Eine Datei für die ganze Tour mit Sprungmarken:** jede Pause in der Aufnahme
verschiebt alle Marken danach, und eine Satzänderung verlangt alles neu.

**Microsoft Azure** als Anbieter: ebenfalls gute deutsche Stimmen und
kommerzielle Nutzung schon im kostenlosen Kontingent. Nicht gewählt, weil die
Stimme bei ElevenLabs nach Gehör ausgesucht wurde; bleibt die Ausweichlösung,
falls die Rechte bei ElevenLabs nicht reichen.

## Folgen

- Jede Änderung an einem Satz in `SCHRITTE` verlangt eine neue Aufnahme und
  den Eintrag in `components/tour-stimme.ts`. Bis dahin ist der Test rot.
- Die Aufnahmen liegen im Repository, zusammen rund 2,6 MB.
- Verschwindet die Stimme aus der Bibliothek von ElevenLabs, bleiben die
  vorhandenen Aufnahmen nutzbar (Voice Library Addendum: Ausgaben "will
  continue to exist and remain available for use"). Neue Sätze bräuchten dann
  eine andere Stimme, und mit ihr alle Sätze neu.

## Offene Punkte

- **Kommerzielle Nutzung ist nicht bestätigt.** Nach der Hilfe von ElevenLabs
  dürfen Aufnahmen kommerziell genutzt werden, die während eines bezahlten
  Abos entstanden sind, auch nach dessen Ende ("a commercial license to use
  whatever you generated during that subscription forever"). Aufnahmen ohne
  Abo verlangen immer eine Namensnennung von ElevenLabs. Mit welchem Plan die
  Aufnahmen vom 2026-10-20 entstanden sind, ist nicht festgehalten. Waren sie
  im kostenlosen Plan, müssen sie in einem bezahlten Plan neu erzeugt werden,
  bevor die Tour an Kunden geht.
- Ob für die Bibliotheksstimme "Helmut Clark" eigene Einschränkungen oder
  eine Kündigungsfrist gelten, ist nicht nachgesehen.
- Nichts davon ist anwaltlich geprüft.
