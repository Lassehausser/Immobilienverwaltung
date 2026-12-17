"use client";

import { useSyncExternalStore } from "react";

/* ===========================================================================
   Ein Vermieter-Fenster zur Zeit (Issue #910, Sollwert A1 vom 2026-10-09).

   Im Lauf vom 2026-10-08 haengte jede Vertragskarte ihr eigenes Fenster an
   den Seitenkoerper. Hier stellen sich die Karten an; offen ist nur das
   Fenster der ersten.

   Bis zum 2026-10-22 galt hier ausserdem „Das bin ich“ per sessionStorage
   fuer alle Vertraege der Sitzung, auch fuer welche mit wirklich anderem
   Vermieter, und nur in diesem Browser. Seitdem liegt die Antwort je Name am
   Server, und ob gefragt wird, sagt `vermieter_abgleich.ergebnis` (ADR 0389).
   =========================================================================== */

let wartend: string[] = [];
const hoerer = new Set<() => void>();
const melden = () => hoerer.forEach((h) => h());

export function anstellen(belegId: string) {
  if (wartend.includes(belegId)) return;
  wartend = [...wartend, belegId];
  melden();
}

export function abmelden(belegId: string) {
  if (!wartend.includes(belegId)) return;
  wartend = wartend.filter((id) => id !== belegId);
  melden();
}

/* Fuer den Test: der Zustand von vorn. */
export function zuruecksetzen() {
  wartend = [];
  melden();
}

type Stand = { erster: string | null };
let stand: Stand = { erster: null };
function lesen(): Stand {
  const erster = wartend[0] ?? null;
  if (erster !== stand.erster) stand = { erster };
  return stand;
}
const leer: Stand = { erster: null };

export function useVermieterwarteschlange(): Stand {
  return useSyncExternalStore(
    (h) => {
      hoerer.add(h);
      return () => hoerer.delete(h);
    },
    lesen,
    () => leer,
  );
}
