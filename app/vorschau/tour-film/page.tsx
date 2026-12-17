"use client";

import { Willkommen } from "@/components/willkommen";

/* Vorschau der Ankunft: Film und Wahl wie auf /einrichtung/angekommen,
   aber ohne vorher die Einrichtung abzuschliessen (Nico 2026-10-16). Ohne
   Anmeldung fehlt der Vorname, dann steht "Hallo.". Der Ton setzt mit dem
   ersten Klick ein, wenn die Seite direkt aufgerufen wird. Nicht verlinkt. */
export default function AnkunftVorschau() {
  return <Willkommen />;
}
