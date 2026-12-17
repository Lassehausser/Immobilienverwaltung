"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

/* ===========================================================================
   Eine neue Seite beginnt oben (Lasse, 2026-11-05: „wenn ich aus der Zentrale
   ein Objekt öffne, öffnet sich die Objektseite nicht ganz oben“).

   Next.js scrollt beim Seitenwechsel nur, wenn der Anfang der neuen Seite
   nicht im Bild ist. Unter der festen Kopfzeile galt er als sichtbar, und die
   Objektseite stand auf der Hoehe, auf der die Zentrale verlassen wurde.

   Zurueck und Vor bleiben, wie sie sind: dort stellt der Browser die alte
   Hoehe wieder her, und das ist gewollt. Erkannt am `popstate` kurz vor dem
   Wechsel der Adresse: gemerkt wird der Pfad, zu dem es zurueckgeht, und nur
   genau dieser Wechsel bleibt ohne Hochscrollen. Ein Zurueck nur im Suchteil
   (`?jahr=2025`) wechselt den Pfad nicht; bis zum 2026-11-06 blieb danach
   ein Merker stehen, und die naechste neue Seite begann nicht oben (Nico in
   #1576).
   =========================================================================== */
export function NachOben() {
  const pfad = usePathname();
  const zurueckZu = useRef<string | null>(null);
  const erster = useRef(true);

  useEffect(() => {
    const merken = () => {
      zurueckZu.current = window.location.pathname;
    };
    window.addEventListener("popstate", merken);
    return () => window.removeEventListener("popstate", merken);
  }, []);

  useEffect(() => {
    if (erster.current) {
      erster.current = false;
      return;
    }
    const zurueck = zurueckZu.current !== null && gleicherPfad(zurueckZu.current, pfad);
    zurueckZu.current = null;
    if (zurueck) return;
    window.scrollTo({ top: 0 });
  }, [pfad]);

  return null;
}

/* Der Browser fuehrt den Pfad kodiert (`%C3%A4`), `usePathname` mitunter
   nicht. */
function gleicherPfad(a: string, b: string): boolean {
  try {
    return decodeURI(a) === decodeURI(b);
  } catch {
    return a === b;
  }
}
