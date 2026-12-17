"use client";

import type { Beleg } from "@/app/anbindung";

/* ===========================================================================
   Art und Objekt in der Dokumentliste aendern (Nico am 2026-11-03).

   Der Wert steht unterstrichen in seiner Zelle; ein Klick oeffnet die Liste
   des Geraets, und die Wahl aendert das Dokument. Die Liste ist ein echtes
   <select>, unsichtbar ueber dem Text: so ragt sie aus der Tabelle heraus,
   die seitlich scrollt und alles Eigene abschneiden wuerde, und Tastatur und
   Vorlesegeraet koennen sie wie jede andere.

   Unterstrichen ist nur, was der Server heute aendert. Ein geprueftes
   Dokument weist er bei beiden ab (lib/server/bestaetigte-art.ts,
   `schonUebernommen`; lib/server/belege.ts, `ordneBelegZu`), und eine
   Unterstreichung, die nur zur Absage fuehrt, waere ein falsches Angebot.
   Ob und wie es auch dort gehen soll, fragt Issue #1524.
   =========================================================================== */

/* Wie `BestaetigteArt` in ./artwahl.tsx: aus dem Dokument ist nichts
   uebernommen. Dazu erst nach dem Lesen, wie `ladeKopf`; die Liste fuehrt nur
   Koepfe (`listeBelege` in lib/server/belege.ts). Ob
   ein Mietverhaeltnis oder eine Kostenzeile auf ein ungeprueftes Dokument
   zeigt, sieht die Liste nicht; dann kommt der Satz des Servers. */
export function artAenderbar(b: Beleg): boolean {
  return !b.vom_nutzer_geprueft
    && b.uebernahme !== "ungeprueft"
    && b.frueherer_vertrag !== true
    && b.dokumentart !== null
    && b.liest_gerade !== true;
}

/* Wie `ordneBelegZu`: nur ein unbestaetigtes Dokument. */
export function objektAenderbar(b: Beleg): boolean {
  return !b.vom_nutzer_geprueft;
}

export function ZellenWahl({
  inhalt,
  beschriftung,
  wert,
  moeglichkeiten,
  laeuft,
  onWahl,
}: {
  /* Was in der Zelle steht, wie ohne Wahl. */
  inhalt: React.ReactNode;
  /* Fuer das Vorlesegeraet: „Art von EnBW ändern“. */
  beschriftung: string;
  /* Der heutige Wert; leer, wenn es keinen gibt (ein Dokument ohne Objekt). */
  wert: string;
  moeglichkeiten: readonly { wert: string; text: string }[];
  laeuft: boolean;
  onWahl: (wert: string) => void;
}) {
  if (laeuft) return <span className="text-text/60" aria-live="polite">wird geändert …</span>;
  return (
    <span className="relative inline-block rounded-sm focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-navy">
      <span className="underline decoration-text/40 underline-offset-4 uebergang-bedien hover:decoration-text">{inhalt}</span>
      <select
        aria-label={beschriftung}
        value={wert}
        onChange={(e) => { if (e.target.value && e.target.value !== wert) onWahl(e.target.value); }}
        className="absolute inset-0 h-full w-full cursor-pointer appearance-none opacity-0"
      >
        {wert === "" ? <option value="" disabled>Wählen</option> : null}
        {moeglichkeiten.map((m) => <option key={m.wert} value={m.wert}>{m.text}</option>)}
      </select>
    </span>
  );
}
