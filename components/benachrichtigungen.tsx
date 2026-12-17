"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { IconKreuz, IconWaage } from "./icons";
import { tasteGehoertAnderem } from "./taste-unter-fenster";

/* ===========================================================================
   Was nicht zwingend notwendig ist, als Benachrichtigung oben rechts
   (ADR 0436; Testlauf Abrechnung vom 2026-10-28, Notizen 1 und 3).

   Nicht zwingend notwendig heisst: haelt nichts an und verlangt keine
   sofortige Antwort. Was anhaelt, steht an seiner Stelle auf der Seite;
   Erledigtes meldet die Mitteilung (ADR 0388, components/mitteilung.tsx),
   Gescheitertes dieselbe in Rot (ADR 0404).

   **Sie verschiebt nichts** (Festlegung des Projektinhabers: „wichtig ist
   aber, dass der Banner nicht andere Sachen verschiebt“). Der Stapel liegt
   `fixed` ueber der Seite, ueber ein Portal am <body>: der Auftritt der Seite
   bewegt seine Bloecke mit `transform`, und ein Vorfahr mit `transform` waere
   sonst der Rahmen fuer `fixed`. Unter 600 px steht sie rechts mit hoechstens
   22 rem, nicht ueber die ganze Breite und damit nicht ueber dem Titel.

   **Sie bleibt, bis man sie wegklickt oder beantwortet; Wegklicken speichert
   nichts.** Beim naechsten Besuch steht sie wieder da, solange der Server die
   Sache schickt. Escape nimmt die oberste weg, ausser die Taste gehoert schon
   einem anderen (ein Fenster darueber, ein Durchgang, der sie abfaengt).

   **Aussehen wie die Mitteilung der Webseite** (hausverwaltung-webseite,
   `style.css`, `.mitteilung`): die Waage auf dunkler Kachel statt eines
   Info-Zeichens, darueber klein „Tectum · jetzt“, ein fetter Satz, darunter
   hoechstens eine gedaempfte Zeile oder die Antworten. Sie fliegt von rechts
   herein und federt nach, vom Zeichen geht zweimal ein Ring aus; mehrere
   kommen leicht versetzt (`ping-rein`, `ping-ring` in app/globals.css).

   Vorgelesen wird nur der Satz (`role="status"` an ihm, nicht an der Karte):
   eine Karte mit Eingabefeldern ist keine Ansage.
   =========================================================================== */

export type Benachrichtigung = {
  /* Bleibt beim Neuladen derselbe: daran haengt, ob sie weggeklickt ist. */
  schluessel: string;
  /* Ein Satz, fett. */
  satz: React.ReactNode;
  /* Hoechstens eine gedaempfte Zeile darunter. */
  zusatz?: React.ReactNode;
  /* Die Antworten oder was zum Satz gehoert, unter ihm. */
  inhalt?: React.ReactNode;
};

/* Die Ebene: eine unter der Mitteilung (ADR 0388), ueber dem Inhalt. */
const EBENE = "z-[calc(var(--ebene-schwebend)-1)]";
/* Abstand zwischen dem Erscheinen zweier Karten. */
const VERSATZ_MS = 120;

/** Der Stapel selbst, ohne Portal. Exportiert fuer den Test. */
export function Benachrichtigungsstapel({
  eintraege,
  onWeg,
}: {
  eintraege: readonly Benachrichtigung[];
  onWeg: (schluessel: string) => void;
}) {
  const stapel = useRef<HTMLElement>(null);

  /* Escape nimmt die oberste, aber nur, wenn die Taste niemand anderem gilt:
     der Fokus liegt in einer Karte oder nirgends (auf <body>). Ein Menue oder
     ein Erklaertext schliesst auf Escape oft ohne `preventDefault`; die Karte
     ginge sonst mit (zweite Durchsicht vom 2026-10-28). Erst nach den anderen
     Hoerern entschieden: hat einer die Taste genommen, bleibt sie ohnehin. */
  const oberste = eintraege[0]?.schluessel;
  useEffect(() => {
    if (!oberste) return;
    const taste = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      const drin = stapel.current?.contains(document.activeElement) ?? false;
      const nirgends = document.activeElement === null || document.activeElement === document.body;
      if (!drin && !nirgends) return;
      setTimeout(() => {
        if (!drin && tasteGehoertAnderem(e)) return;
        onWeg(oberste);
      }, 0);
    };
    window.addEventListener("keydown", taste);
    return () => window.removeEventListener("keydown", taste);
  }, [oberste, onWeg]);

  if (eintraege.length === 0) return null;
  return (
    /* Die Huelle faengt keine Klicks (`pointer-events-none`): neben den
       Karten bleibt die Seite darunter bedienbar. Hoeher als der Bildschirm
       wird sie nicht; ein langer Stapel rollt in sich. */
    <section
      ref={stapel}
      aria-label="Benachrichtigungen"
      data-benachrichtigungen=""
      className={`pointer-events-none fixed right-0 top-0 ${EBENE} flex max-h-dvh flex-col items-end gap-a2 overflow-y-auto overflow-x-hidden p-a4`}
    >
      {eintraege.map((e, i) => (
        <div
          key={e.schluessel}
          style={{ "--versatz": `${i * VERSATZ_MS}ms` } as React.CSSProperties}
          className={
            "ping-rein pointer-events-auto w-[min(22rem,calc(100vw-2*var(--spacing-a4)))] tablet:w-[26rem] " +
            "rounded-[1.1rem] border border-[var(--glas-kante)] bg-[var(--glas-schwebend)] p-a3 " +
            "shadow-[var(--shadow-schwebend)] backdrop-blur-md"
          }
        >
          <div className="flex items-start gap-a3">
            <span
              aria-hidden="true"
              className="ping-ring relative grid size-[2.4em] shrink-0 place-items-center rounded-[0.6em] bg-knopf text-knopf-text shadow-[var(--benachrichtigung-kante)]"
            >
              <IconWaage groesse={18} />
            </span>
            <span className="grid min-w-0 flex-1 gap-[0.1em]">
              <span aria-hidden="true" className="text-[0.75rem] text-text/60">Tectum · jetzt</span>
              {/* Vorgelesen wird nur der Satz, ohne die Absenderzeile. */}
              <span role="status" className="font-semibold leading-[1.35] [overflow-wrap:anywhere]">{e.satz}</span>
              {e.zusatz ? <span className="text-klein text-text/60">{e.zusatz}</span> : null}
            </span>
            {/* Das Kreuz wie an der Mitteilung (components/mitteilung.tsx). */}
            <button
              type="button"
              onClick={() => onWeg(e.schluessel)}
              aria-label="Benachrichtigung ausblenden"
              className="-mr-a1 -mt-a1 grid size-[32px] shrink-0 place-items-center rounded-full text-text/60 uebergang-bedien hover:bg-beige-08 hover:text-text cursor-pointer"
            >
              <IconKreuz groesse={16} />
            </button>
          </div>
          {/* Der Einzug in der Schrift der Karte, nicht in `text-klein`: sonst
              waere 2.4em kleiner als die Kachel und der Inhalt stuende links
              vom Satz. */}
          {e.inhalt ? <div className="mt-a2 pl-[calc(2.4em+var(--spacing-a3))]"><div className="text-klein text-text/75">{e.inhalt}</div></div> : null}
        </div>
      ))}
    </section>
  );
}

const nichts = () => () => {};

/** Der Stapel am <body>, mit dem Wegklicken fuer diesen Besuch. */
export function Benachrichtigungen({ eintraege }: { eintraege: readonly Benachrichtigung[] }) {
  const [weg, setWeg] = useState<ReadonlySet<string>>(() => new Set());
  /* Erst im Browser: auf dem Server gibt es kein <body> fuer das Portal. */
  const imBrowser = useSyncExternalStore(nichts, () => true, () => false);
  const [wegnehmen] = useState(() => (s: string) => setWeg((alt) => new Set([...alt, s])));
  if (!imBrowser) return null;
  const sichtbar = eintraege.filter((e) => !weg.has(e.schluessel));
  return createPortal(<Benachrichtigungsstapel eintraege={sichtbar} onWeg={wegnehmen} />, document.body);
}
