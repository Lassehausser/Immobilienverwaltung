"use client";

import { useRef, useState, useSyncExternalStore } from "react";

/* ===========================================================================
   Zwei Spalten, deren Grenze der Vermieter selbst zieht.

   Wunsch des Projektinhabers vom 2026-09-30: auf der Rechnung soll man das
   Blatt und die Angaben selbst breiter und schmaler machen können, und die
   andere Seite passt sich an. Zwischen beiden steht ab Desktop-Breite ein
   Griff; darunter bleibt es bei einer Spalte, wie bisher.

   **Ziehen, Pfeiltasten, Doppelklick.** Der Griff ist ein Trenner im Sinne
   der Barrierefreiheit (role="separator"), mit der Maus zu ziehen, mit den
   Pfeiltasten in Schritten von 5 % zu bewegen; ein Doppelklick stellt die
   Mitte wieder her. Jede Seite behält mindestens ein Viertel und
   mindestens 320px.

   **Gemerkt wird im Browser**, je Name des Rasters. Das ist eine
   Bequemlichkeit für diesen einen Bildschirm und kein Bestand: fehlt der
   Speicher (privates Fenster), steht die Grenze in der Mitte.

   **Die Fokusansicht bleibt.** Solange der Vermieter nicht selbst gezogen
   hat, setzt globals.css die Breite (`--teil`), in der Fokusansicht zwei
   Drittel für das Blatt. Hat er gezogen, gilt seine Breite.
   =========================================================================== */

const MIN = 25;
const MAX = 75;
const SCHRITT = 5;

function begrenzt(n: number): number {
  return Math.min(MAX, Math.max(MIN, Math.round(n * 10) / 10));
}

const EREIGNIS = "teilraster";

function abonnieren(neu: () => void): () => void {
  window.addEventListener(EREIGNIS, neu);
  window.addEventListener("storage", neu);
  return () => {
    window.removeEventListener(EREIGNIS, neu);
    window.removeEventListener("storage", neu);
  };
}

function lesen(schluessel: string): number | null {
  try {
    const roh = window.localStorage.getItem(schluessel);
    const n = roh === null ? NaN : Number(roh);
    return Number.isFinite(n) ? begrenzt(n) : null;
  } catch {
    return null;
  }
}

export function Teilraster({
  name,
  links,
  rechts,
  className = "",
}: {
  /** Unter diesem Namen wird die Breite gemerkt. */
  name: string;
  /** Fehlt sie, steht nur die rechte Spalte da, ohne Griff. */
  links: React.ReactNode | null;
  rechts: React.ReactNode;
  className?: string;
}) {
  const schluessel = `teilraster:${name}`;
  /* Gelesen über useSyncExternalStore: der Server kennt den Speicher des
     Browsers nicht und zeichnet die Mitte; der Browser übernimmt danach den
     gemerkten Wert, ohne Abgleichfehler. */
  const gemerkt = useSyncExternalStore(abonnieren, () => lesen(schluessel), () => null);
  /* Während des Ziehens der laufende Wert, danach wieder der gemerkte. */
  const [ziehwert, setZiehwert] = useState<number | null>(null);
  const teil = ziehwert ?? gemerkt;
  const box = useRef<HTMLDivElement>(null);
  const zieht = useRef(false);

  function merken(n: number | null) {
    try {
      if (n === null) window.localStorage.removeItem(schluessel);
      else window.localStorage.setItem(schluessel, String(n));
    } catch {
      /* ohne Speicher: gilt nur bis zum Neuladen */
    }
    window.dispatchEvent(new Event(EREIGNIS));
  }

  function ausZeiger(clientX: number): number | null {
    const r = box.current?.getBoundingClientRect();
    if (!r || r.width === 0) return null;
    return begrenzt(((clientX - r.left) / r.width) * 100);
  }

  /* Was gerade gilt, auch wenn noch nie gezogen wurde: gelesen aus der
     gezeichneten Spalte, damit die Pfeiltasten von dort aus weitergehen. */
  function jetzt(): number {
    if (teil !== null) return teil;
    const r = box.current?.getBoundingClientRect();
    const l = (box.current?.firstElementChild as HTMLElement | null)?.getBoundingClientRect();
    return r && l && r.width > 0 ? begrenzt((l.width / r.width) * 100) : 50;
  }

  if (links === null) return <div className={className}>{rechts}</div>;

  return (
    <div
      ref={box}
      className={`teilraster flex flex-col gap-a5 desktop:flex-row desktop:gap-0 ${className}`}
      style={teil === null ? undefined : ({ "--teil": `${teil}%` } as React.CSSProperties)}
    >
      {/* Jede Seite behält auch in Pixeln ein Mindestmaß: links 320px, rechts
          320px plus Griff. Ein Viertel von einem schmalen Fenster war für die
          Angaben zu wenig (Nico 2026-10-01). */}
      <div className="min-w-0 desktop:w-[clamp(320px,var(--teil),calc(100%_-_336px))] desktop:shrink-0">{links}</div>
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label="Breite von Dokument und Angaben"
        aria-valuemin={MIN}
        aria-valuemax={MAX}
        aria-valuenow={Math.round(teil ?? 50)}
        tabIndex={0}
        title="Ziehen, um die Breite zu ändern. Doppelklick: wieder halb und halb."
        className="group hidden w-a5 shrink-0 cursor-col-resize touch-none justify-center self-stretch focus:outline-none desktop:flex"
        onPointerDown={(e) => {
          e.preventDefault();
          e.currentTarget.setPointerCapture(e.pointerId);
          zieht.current = true;
          document.body.style.userSelect = "none";
        }}
        onPointerMove={(e) => {
          if (!zieht.current) return;
          const n = ausZeiger(e.clientX);
          if (n !== null) setZiehwert(n);
        }}
        onPointerUp={(e) => {
          if (!zieht.current) return;
          zieht.current = false;
          document.body.style.userSelect = "";
          e.currentTarget.releasePointerCapture(e.pointerId);
          const n = ausZeiger(e.clientX);
          if (n !== null) merken(n);
          setZiehwert(null);
        }}
        onDoubleClick={() => {
          merken(null);
        }}
        onKeyDown={(e) => {
          const n =
            e.key === "ArrowLeft" ? jetzt() - SCHRITT
            : e.key === "ArrowRight" ? jetzt() + SCHRITT
            : e.key === "Home" ? MIN
            : e.key === "End" ? MAX
            : null;
          if (n === null) return;
          e.preventDefault();
          merken(begrenzt(n));
        }}
      >
        {/* Der Griff steht auf Augenhöhe und rollt mit, damit er auch bei
            einer langen Maske zu finden ist. */}
        <span
          aria-hidden="true"
          className="sticky top-[45vh] h-[56px] w-[6px] rounded-full bg-beige-32 uebergang-bedien group-hover:bg-navy/40 group-focus-visible:bg-navy/60 group-active:bg-navy/60"
        />
      </div>
      <div className="min-w-0 flex-1">{rechts}</div>
    </div>
  );
}
