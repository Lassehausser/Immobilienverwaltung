import { Hauptnavigation } from "./hauptnavigation";
import { Rundgang } from "./tour/rundgang";
import { Dunkelgrund } from "./dunkelgrund";
import { Tagesgruss } from "./tagesgruss";

/* ===========================================================================
   Rahmen aller Seiten der Anwendung - alles nach der Einrichtung.

   Links die feste Hauptnavigation, rechts der Inhalt. Der Inhalt rueckt um
   die Navigationsbreite ein und ist auf --breite-inhalt begrenzt; 48px
   Abstand nach innen auf allen Seiten, wie in den Spezimen. Unterhalb der
   Desktop-Breite (bis zum 2026-11-02: Tablet, #1448) steht die Navigation
   als Kopfzeile ueber dem Inhalt; unter Tablet-Breite ist der Abstand zur
   Fensterkante 16px.

   Die Einrichtung hat ihren eigenen Rahmen (seitenrahmen.tsx) mit der
   Fortschrittsleiste.
   =========================================================================== */
export function Anwendungsrahmen({ children }: { children: React.ReactNode }) {
  return (
    <>
      {/* Der Schimmer, auf dem alles Glas steht. Er gehoert vor die
          Navigation und vor den Inhalt, weil er unter beiden liegt
          (z-index -1) - beide sind Scheiben und zeigen ihn verwischt. */}
      <Dunkelgrund />
      <Hauptnavigation />
      {/* Der linke Rand ist jetzt Leistenbreite plus zweimal Luft: einmal
          zwischen Fensterkante und Leiste, einmal zwischen Leiste und
          Inhalt. Vorher stand hier nur die Breite, weil die Leiste an der
          Kante klebte.

          Das gilt ab Desktop-Breite (seit dem 2026-11-02, #1448). Darunter liegt die Leiste nicht neben dem
          Inhalt, sondern klappt ueber ihn (ADR 0153, Folgen vom 2026-09-23):
          kein linker Rand fuer sie, und 16px (a3) Abstand zur Fensterkante
          statt 48px - bei 375px blieben sonst 279px fuer die Seite.

          Seit dem 2026-09-28 steht der Rand in `--leiste-belegt`
          (globals.css): eingeklappt ist er schmal, und der Inhalt bekommt die
          Breite der Leiste (Issue #426). */}
      {/* Unter Desktop-Breite steht die Kopfzeile (53 px) ueber dem Inhalt;
          die Mindesthoehe zieht sie ab, sonst liess sich jede kurze Seite um
          genau diese 53 px scrollen, ohne dass darunter etwas kam (Lasse,
          2026-11-05). */}
      {/* Unten `--unten-frei` (globals.css, ADR 0468): Platz fuer den
          schwebenden Feedback-Knopf, am Handy fuer die Leiste. Am Handy quer
          dazu der sichere Bereich links und rechts (Kamera, Rundung). */}
      <main className="desktop:ml-[var(--leiste-belegt)] min-h-dvh max-desktop:min-h-[calc(100dvh-53px)] transition-[margin] duration-[var(--uebergang)] ease-[var(--kurve)] motion-reduce:transition-none px-a3 py-a4 handy:pt-a1 pb-[var(--unten-frei)] tablet:px-a6 tablet:py-a6 tablet:pb-[var(--unten-frei)] handy:pl-[max(var(--spacing-a3),env(safe-area-inset-left))] handy:pr-[max(var(--spacing-a3),env(safe-area-inset-right))]">
        {/* Die Marke `seite` braucht die Tour fuer ihren ersten Schritt: der
            zeigt die ganze Startseite und nicht einen Teil davon (ADR 0248). */}
        <div data-tour="seite" className="mx-auto w-full max-w-[var(--breite-inhalt)]">
          {children}
        </div>
      </main>
      {/* Neben main und nav, nicht darin: die Ebene liegt ueber beidem und
          darf von keinem Ueberlauf beschnitten werden. */}
      <Rundgang />
      {/* Beim ersten Oeffnen des Tages ueber allem (components/tagesgruss.tsx). */}
      <Tagesgruss />
    </>
  );
}
