"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Knopf } from "./knopf";
import { IconRunter } from "./icons";

/* ===========================================================================
   Ein Knopf „Senden“ mit einem kleinen Menue darunter (#1349; Fassung B, Nico
   am 2026-10-27). Die Wege einer freigegebenen Abrechnung - per E-Mail, als
   PDF herunterladen, Versand eintragen - stehen hinter einem Knopf statt als
   vier Knoepfe in zwei Reihen.

   Wie ein Menue sich bedienen laesst: oeffnen mit Klick, Enter oder
   Pfeil runter; der erste Eintrag bekommt den Fokus, die Pfeile wandern,
   Escape und ein Klick daneben schliessen, der Fokus geht zurueck an den
   Knopf. Ein Eintrag schliesst das Menue, bevor er ausfuehrt.
   =========================================================================== */

export type Menueeintrag = {
  text: string;
  zeichen?: React.ReactNode;
  onWaehlen: () => void;
  /* Mit Linie darueber: ein anderer Schritt als die Wege davor. */
  getrennt?: boolean;
  /* Gesperrt, mit dem Grund beim Drueberfahren im Eintrag selbst (Nico,
     2026-11-05: statt eines Satzes neben dem Knopf, etwa ohne
     E-Mail-Adresse). */
  gesperrt?: string;
};

export function Sendemenue({ eintraege, disabled = false, text = "Senden", onOeffnen }: {
  eintraege: Menueeintrag[];
  disabled?: boolean;
  text?: string;
  /* Beim Oeffnen, etwa um das PDF schon zu holen, bevor ein Eintrag es braucht. */
  onOeffnen?: () => void;
}) {
  const [offen, setOffen] = useState(false);
  /* Der Knopf selbst nimmt keinen `ref`; gefunden wird er in der Huelle. */
  const huelle = useRef<HTMLSpanElement>(null);
  const knopf = () => huelle.current?.querySelector<HTMLButtonElement>("[aria-haspopup=menu]") ?? null;
  const menue = useRef<HTMLDivElement>(null);
  const id = useId();

  function schliessen(fokusZurueck: boolean) {
    setOffen(false);
    if (fokusZurueck) knopf()?.focus();
  }

  useEffect(() => {
    if (!offen) return;
    onOeffnen?.();
    menue.current?.querySelector<HTMLButtonElement>("[role=menuitem]")?.focus();
    const daneben = (e: MouseEvent) => {
      const ziel = e.target as Node;
      if (!huelle.current?.contains(ziel)) setOffen(false);
    };
    document.addEventListener("mousedown", daneben);
    return () => document.removeEventListener("mousedown", daneben);
  // Nur beim Oeffnen; `onOeffnen` wechselt mit jedem Zeichnen.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [offen]);

  function taste(e: React.KeyboardEvent) {
    const punkte = Array.from(menue.current?.querySelectorAll<HTMLButtonElement>("[role=menuitem]") ?? []);
    const jetzt = punkte.indexOf(document.activeElement as HTMLButtonElement);
    if (e.key === "Escape") {
      e.preventDefault();
      schliessen(true);
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const weiter = e.key === "ArrowDown" ? 1 : -1;
      punkte[(jetzt + weiter + punkte.length) % punkte.length]?.focus();
    } else if (e.key === "Tab") {
      setOffen(false);
    }
  }

  return (
    <span ref={huelle} className="relative inline-block">
      <Knopf
        art="sekundaer"
        groesse="klein"
        disabled={disabled}
        aria-haspopup="menu"
        aria-expanded={offen}
        aria-controls={offen ? id : undefined}
        onClick={() => setOffen((o) => !o)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" && !offen) {
            e.preventDefault();
            setOffen(true);
          }
        }}
      >
        {text}
        <IconRunter groesse={16} />
      </Knopf>
      {offen ? (
        <div
          ref={menue}
          id={id}
          role="menu"
          onKeyDown={taste}
          className={
            /* Deckend wie die Auswahl der Kostenarten (`--glas-schwebend`):
               bis zum 2026-11-05 halb durchsichtig, und die Zeile darunter
               schien durch (Nico). */
            "absolute right-0 top-full z-[var(--ebene-schwebend)] mt-a1 min-w-[13rem] py-a1 " +
            "rounded-[var(--radius-behaelter)] border border-[var(--glas-kante)] bg-[var(--glas-schwebend)] " +
            "shadow-[var(--shadow-glas)]"
          }
        >
          {eintraege.map((e, i) => (
            <button
              key={e.text}
              type="button"
              role="menuitem"
              tabIndex={-1}
              aria-disabled={e.gesperrt ? true : undefined}
              aria-describedby={e.gesperrt ? `${id}-grund-${i}` : undefined}
              onClick={() => {
                if (e.gesperrt) return;
                schliessen(true);
                e.onWaehlen();
              }}
              className={
                "group flex w-full items-center gap-a2 px-a3 min-h-[var(--groesse-klick)] text-left text-klein " +
                (e.gesperrt ? "cursor-not-allowed text-text/40 " : "cursor-pointer text-text hover:bg-beige-08 ") +
                "uebergang-bedien focus-visible:bg-beige-08 focus-visible:outline-none " +
                (e.getrennt ? "border-t border-beige-32 mt-a1 pt-a1" : "")
              }
            >
              {e.zeichen ? <span aria-hidden="true" className="shrink-0 text-text/70">{e.zeichen}</span> : null}
              <span className="flex flex-col">
                {e.text}
                {/* Der Grund steht beim Drueberfahren gleich im Eintrag, nicht
                    als `title`: der kam erst nach einer Sekunde oder gar nicht
                    (Nico, 2026-11-05). Auf Geraeten ohne Maus steht er immer. */}
                {e.gesperrt ? (
                  <span
                    id={`${id}-grund-${i}`}
                    className="hidden text-[12px] leading-snug text-text/60 group-hover:block group-focus-visible:block [@media(hover:none)]:block"
                  >
                    {e.gesperrt}
                  </span>
                ) : null}
              </span>
            </button>
          ))}
        </div>
      ) : null}
    </span>
  );
}
