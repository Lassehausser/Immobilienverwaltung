"use client";

import { Bereichsseite } from "@/components/einstellungen";
import { Karte } from "@/components/schale";
import { Bewegungswahl, Darstellungswahl } from "@/components/darstellung";

/* Einstellungen > Darstellung (ADR 0133, 0134): hell, dunkel oder wie das
   Geraet. Die Wahl liegt im Browser dieses Geraets, nicht am Server -
   deshalb kein Speichern und kein Fehler vom Netz; sie gilt, sobald sie
   gewaehlt ist. Darunter die Bewegung im Hintergrund, fuer das Teilen
   des Bildschirms (2026-10-05). */
export default function DarstellungSeite() {
  return (
    <Bereichsseite titel="Darstellung">
      <Karte>
        <Darstellungswahl />
      </Karte>
      <Karte className="mt-a3">
        <Bewegungswahl />
      </Karte>
    </Bereichsseite>
  );
}
