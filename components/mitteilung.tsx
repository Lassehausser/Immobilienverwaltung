"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { IconDreieck, IconHaken } from "./icons";

/* ===========================================================================
   Die Mitteilung oben rechts (ADR 0388).

   Eine erledigte Handlung (ADR 0307, Stufe 4) meldet sich hier und nicht als
   grüne Zeile auf der Seite: das Zeichen, „Tectum · jetzt“, ein Satz und
   höchstens ein Knopf. Sie geht nach sechs Sekunden von selbst; solange die
   Maus darauf steht oder der Fokus in ihr ist, bleibt sie. Eine neue ersetzt
   die alte, gestapelt wird nicht.

   Nur Erledigtes. Ein Fehler, etwas, das anhält, oder etwas zu Prüfendes
   steht an seiner Stelle (ADR 0334): eine Mitteilung, die man verpasst,
   darf nichts kosten. Die eine Ausnahme ist ADR 0404: was im Hintergrund
   scheitert, meldet sich rot (`mitteilenGescheitert`), weil seine Stelle
   womoeglich nicht mehr zu sehen ist. Nach einer Ablehnung geht sie wie
   jede nach sechs Sekunden; bleibt die Antwort aus, bleibt sie stehen.

   Auf Modulebene gemeldet wie `meldeEntfernt` (components/entfernt-hinweise):
   jede Seite ruft `mitteilen`, angezeigt wird im Wurzel-Layout, also auch in
   der Einrichtung und über den Wechsel der Seite hinweg. Die Bewegung ist
   das Einblenden, die eine, die das System vorsieht.
   =========================================================================== */

export const STEHT_MS = 6_000;

export type Mitteilungsknopf = { text: string; href: string } | { text: string; onClick: () => void };

/* „laeuft“: schon gemeldet, die Antwort des Servers steht noch aus
   (ADR 0505, Punkt 2). Sie geht nicht von selbst, bis sie erledigt oder
   gescheitert ist. */
type Eintrag = { schluessel: number; satz: string; knopf?: Mitteilungsknopf; art: "laeuft" | "erledigt" | "gescheitert"; bleibt: boolean };

let aktuell: Eintrag | null = null;
let zaehler = 0;
const hoerer = new Set<() => void>();
const setze = (neu: Eintrag | null) => { aktuell = neu; hoerer.forEach((h) => h()); };

/** Meldet etwas Erledigtes oben rechts. Ersetzt eine stehende Mitteilung. */
export function mitteilen(satz: string, knopf?: Mitteilungsknopf): void {
  /* Eine rote, die stehen bleiben soll, verdraengt kein Erledigtes: sie
     waere die einzige Spur einer ausgebliebenen Antwort (ADR 0404, Punkt 3). */
  if (aktuell?.art === "gescheitert" && aktuell.bleibt) return;
  setze({ schluessel: ++zaehler, satz, knopf, art: "erledigt", bleibt: false });
}

/**
 * Meldet, dass eine Handlung im Hintergrund gescheitert ist (ADR 0404): rot,
 * mit dem Weg zurueck. `bleibt`: nicht von selbst gehen, weil nichts sonst
 * das Scheitern auffaengt (die Antwort blieb aus).
 */
export function mitteilenGescheitert(satz: string, knopf: Mitteilungsknopf, bleibt: boolean): void {
  setze({ schluessel: ++zaehler, satz, knopf, art: "gescheitert", bleibt });
}

/**
 * Meldet eine Handlung, deren Antwort noch aussteht (ADR 0505): sofort, mit
 * „wird gespeichert“. Gibt den Schluessel zurueck, mit dem sie bestaetigt
 * wird. Eine neue Mitteilung ersetzt sie wie jede andere.
 */
export function mitteilenLaufend(satz: string): number {
  const schluessel = ++zaehler;
  setze({ schluessel, satz, art: "laeuft", bleibt: true });
  return schluessel;
}

/** Die laufende Mitteilung ist erledigt: gruen, und sie geht wie jede. */
export function mitteilungBestaetigt(schluessel: number): void {
  if (aktuell?.schluessel === schluessel && aktuell.art === "laeuft") setze({ ...aktuell, art: "erledigt", bleibt: false });
}

/** Nimmt die laufende Mitteilung weg, wenn nichts sie ersetzt oder bestaetigt hat. */
export function laufendeMitteilungWeg(schluessel: number): void {
  if (aktuell?.schluessel === schluessel && aktuell.art === "laeuft") setze(null);
}

/** Nimmt die stehende Mitteilung weg, etwa wenn die Handlung zurückgenommen ist. */
export function mitteilungWeg(): void {
  setze(null);
}

function Karte({ e }: { e: Eintrag }) {
  /* Pausiert, solange die Maus darauf steht oder der Fokus in ihr ist. */
  const [haelt, setHaelt] = useState(false);
  const fokus = useRef(false);
  const maus = useRef(false);
  const halte = () => setHaelt(fokus.current || maus.current);

  useEffect(() => {
    if (haelt || e.bleibt) return;
    const t = setTimeout(() => { if (aktuell?.schluessel === e.schluessel) setze(null); }, STEHT_MS);
    return () => clearTimeout(t);
  }, [haelt, e.schluessel, e.bleibt]);

  /* Der Knopf in den Farben des Hauptknopfs, die der Darstellung folgen.
     Das Zeichen gruen wie jede Erfolgsmarke (`Statusmarke art="erfolg"`):
     erledigt ist gruen (ADR 0307, Stufe 4; Nico, 2026-10-16). Mit `bg-navy`
     und weisser Schrift stand es im Dunkeln hell auf hell. */
  const knopfKlasse =
    "shrink-0 rounded-full bg-knopf px-a4 py-a2 text-klein font-semibold text-knopf-text uebergang-bedien hover:bg-knopf-hover cursor-pointer";

  return (
    <div
      onMouseEnter={() => { maus.current = true; halte(); }}
      onMouseLeave={() => { maus.current = false; halte(); }}
      onFocus={() => { fokus.current = true; halte(); }}
      onBlur={() => { fokus.current = false; halte(); }}
      className="einblenden pointer-events-auto flex items-start gap-a3 rounded-[var(--radius-behaelter)] border border-[var(--glas-kante)] bg-[var(--glas-schwebend)] p-a3 shadow-[var(--shadow-schwebend)] backdrop-blur-md"
    >
      {/* Rot fuer Gescheitertes (ADR 0404, Punkt 4): gruen heisst erledigt. */}
      <span aria-hidden="true" className={"grid size-[44px] shrink-0 place-items-center rounded-[12px] uebergang-bedien " + (e.art === "gescheitert" ? "bg-red-08 text-red" : e.art === "laeuft" ? "bg-beige-08 text-text/40" : "bg-green-08 text-green")}>
        {e.art === "gescheitert" ? <IconDreieck groesse={20} /> : <IconHaken groesse={20} />}
      </span>
      {/* Der Knopf unter dem Satz, nicht daneben (Testlauf 2026-11-02,
          Notiz 16): neben „Weitere offene Rechnungen“ blieben dem Satz rund
          70 px, und jedes Wort brach mitten durch. */}
      <span className="min-w-0 flex-1">
        <span className="block text-klein text-text/60">{e.art === "laeuft" ? "Tectum · wird gespeichert" : "Tectum · jetzt"}</span>
        <span className="block font-semibold [overflow-wrap:anywhere]">{e.satz}</span>
        {e.knopf ? (
          <span className="mt-a2 flex">
            {"href" in e.knopf ? (
              <Link href={e.knopf.href} onClick={() => setze(null)} className={knopfKlasse}>{e.knopf.text}</Link>
            ) : (
              <button type="button" onClick={() => { (e.knopf as { onClick: () => void }).onClick(); setze(null); }} className={knopfKlasse}>
                {e.knopf.text}
              </button>
            )}
          </span>
        ) : null}
      </span>
      <button
        type="button"
        onClick={() => setze(null)}
        aria-label="Mitteilung schließen"
        className="grid size-[32px] shrink-0 place-items-center rounded-full text-text/60 uebergang-bedien hover:bg-beige-08 hover:text-text cursor-pointer"
      >
        ×
      </button>
    </div>
  );
}

/** Die Mitteilung, im Wurzel-Layout. Angesagt, ohne den Fokus zu nehmen. */
export function Mitteilungen() {
  const e = useSyncExternalStore(
    (h) => { hoerer.add(h); return () => { hoerer.delete(h); }; },
    () => aktuell,
    /* Auf dem Server und beim ersten Zeichnen nichts. */
    () => null,
  );
  /* Zwei Bereiche, die immer dastehen, damit die Ansage sicher kommt: das
     Erledigte hoeflich, das Gescheiterte sofort (ADR 0404, Punkt 5). Den
     Fokus nimmt keine. */
  const klasse = "pointer-events-none fixed inset-x-0 top-0 z-[var(--ebene-schwebend)] flex justify-end p-a4";
  return (
    <>
      <div role="status" aria-live="polite" className={klasse}>
        {e && (e.art === "erledigt" || e.art === "laeuft") ? (
          <div className="w-full tablet:w-[26rem]">
            <Karte key={e.schluessel} e={e} />
          </div>
        ) : null}
      </div>
      <div role="alert" aria-live="assertive" className={klasse}>
        {e && e.art === "gescheitert" ? (
          <div className="w-full tablet:w-[26rem]">
            <Karte key={e.schluessel} e={e} />
          </div>
        ) : null}
      </div>
    </>
  );
}
