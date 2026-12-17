"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";

/* ===========================================================================
   Was vor „Weiter“ im Abrechnungslauf gespeichert wird (seit dem 2026-11-05).

   Nico: „warum hier nochmal extra Speichern drücken, es soll einfach
   gespeichert werden, sobald man Weiter zu Kosten gedrückt hat.“ Eine Frage
   mit Feldern meldet sich hier an; der Lauf ruft vor dem Weiterschalten jede
   angemeldete der Reihe nach. Gibt eine `false` zurueck (eine Eingabe ist
   keine Zahl, der Server lehnt ab), bleibt der Lauf stehen, und die Frage
   zeigt selbst, warum.

   Ausserhalb des Laufs (ohne Anbieter) meldet sich niemand an; die Frage
   zeigt dann ihr eigenes Speichern.
   =========================================================================== */

export type VorWeiter = () => Promise<boolean>;
type Anmeldung = { anmelden: (f: () => VorWeiter) => () => void };

const Zusammenhang = createContext<Anmeldung | null>(null);

/* Fuer das Layout des Laufs: die angemeldeten Schritte und der Anbieter. */
export function useVorWeiterListe() {
  const liste = useRef(new Set<() => VorWeiter>());
  const [anmeldung] = useState<Anmeldung>(() => ({
    anmelden: (f) => {
      liste.current.add(f);
      return () => {
        liste.current.delete(f);
      };
    },
  }));
  async function alle(): Promise<boolean> {
    for (const f of [...liste.current]) {
      if (!(await f()())) return false;
    }
    return true;
  }
  return { anmeldung, alle };
}

export function VorWeiterAnbieter({ anmeldung, children }: { anmeldung: Anmeldung; children: React.ReactNode }) {
  return <Zusammenhang.Provider value={anmeldung}>{children}</Zusammenhang.Provider>;
}

/* Fuer eine Frage: meldet `speichern` an, solange `aktiv`. Gibt zurueck, ob
   ein Lauf da ist; ohne ihn braucht die Frage ihren eigenen Knopf. */
export function useVorWeiter(speichern: VorWeiter, aktiv: boolean): boolean {
  const z = useContext(Zusammenhang);
  const aktuell = useRef(speichern);
  useEffect(() => {
    aktuell.current = speichern;
  });
  useEffect(() => {
    if (!z || !aktiv) return;
    return z.anmelden(() => aktuell.current);
  }, [z, aktiv]);
  return z !== null;
}
