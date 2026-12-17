"use client";

import { useSyncExternalStore } from "react";
import { Radio, Radiogruppe } from "./auswahl";
import {
  BEWEGUNG_SCHLUESSEL,
  BEWEGUNG_VORGABE,
  DARSTELLUNG_EREIGNIS,
  DARSTELLUNG_SCHLUESSEL,
  DARSTELLUNG_VORGABE,
  type Bewegungswahl,
  type Darstellungswahl,
} from "./darstellung-skript";

/* ===========================================================================
   Die Wahl der Darstellung unter "Einstellungen" (ADR 0133).

   Drei Moeglichkeiten: dem Geraet folgen, hell, dunkel. Die Wahl liegt im
   localStorage dieses Browsers und nicht am Server - sie gehoert zum Geraet,
   nicht zur Person. Angewendet wird sie sofort, ohne Neuladen; beim naechsten
   Laden tut es das Skript aus darstellung-skript.ts vor dem ersten Bild.
   =========================================================================== */

const WAHLEN: Darstellungswahl[] = ["geraet", "hell", "dunkel"];

function liesWahl(): Darstellungswahl {
  try {
    const roh = localStorage.getItem(DARSTELLUNG_SCHLUESSEL);
    return WAHLEN.includes(roh as Darstellungswahl) ? (roh as Darstellungswahl) : DARSTELLUNG_VORGABE;
  } catch {
    return DARSTELLUNG_VORGABE;
  }
}

/* Auf dem Server gibt es keine Wahl; dort gilt die Vorgabe, und der Browser
   zieht beim Aufsetzen nach. So gibt es keinen Widerspruch zwischen dem
   gelieferten und dem ersten gezeichneten Bild. */
const aufServer = (): Darstellungswahl => DARSTELLUNG_VORGABE;

function abonniere(melde: () => void) {
  window.addEventListener(DARSTELLUNG_EREIGNIS, melde);
  window.addEventListener("storage", melde);
  return () => {
    window.removeEventListener(DARSTELLUNG_EREIGNIS, melde);
    window.removeEventListener("storage", melde);
  };
}

/* Setzt die Wahl, wendet sie an und sagt es allen, die sie zeigen. */
export function setzeDarstellung(wahl: Darstellungswahl) {
  try {
    /* **Auch "geraet" wird geschrieben, nicht geloescht.**

       Bis zum 2026-09-21 loeschte diese Zeile den Eintrag, wenn jemand
       "Gerät" waehlte - richtig, solange "geraet" auch das war, was ohne
       Eintrag galt. Vom 2026-09-21 bis zum 2026-10-30 war die Vorgabe
       "dunkel" (ADR 0154), und beide waren nicht mehr dasselbe. Seit ADR
       0448 gilt ohne Wahl wieder das Geraet; geschrieben wird trotzdem,
       damit eine Wahl nicht an der jeweiligen Vorgabe haengt. */
    localStorage.setItem(DARSTELLUNG_SCHLUESSEL, wahl);
  } catch {
    /* dann gilt die Wahl bis zum naechsten Laden */
  }
  const geraetDunkel = window.matchMedia("(prefers-color-scheme: dark)").matches;
  const dunkel = wahl === "dunkel" || (wahl === "geraet" && geraetDunkel);
  document.documentElement.setAttribute("data-darstellung", dunkel ? "dunkel" : "hell");
  window.dispatchEvent(new Event(DARSTELLUNG_EREIGNIS));
}

/* Die Wahl, wie sie gerade gilt - fuer den Baustein unten und fuer die Zeile
   "Darstellung" in der Liste der Einstellungen (ADR 0134). */
export function useDarstellungswahl(): Darstellungswahl {
  return useSyncExternalStore(abonniere, liesWahl, aufServer);
}

export const DARSTELLUNG_TEXT: Record<Darstellungswahl, string> = {
  geraet: "Wie das Gerät",
  hell: "Hell",
  dunkel: "Dunkel",
};

export function Darstellungswahl({ className = "" }: { className?: string }) {
  const wahl = useDarstellungswahl();

  return (
    <Radiogruppe
      beschriftung="Darstellung"
      info="Gilt für dieses Gerät und diesen Browser. „Wie das Gerät“ folgt der Einstellung Ihres Betriebssystems, auch wenn sie sich im Laufe des Tages ändert."
      rahmen
      spalten={3}
      className={className}
    >
      <Radio
        name="darstellung"
        wert="geraet"
        gewaehlt={wahl}
        onWaehlen={setzeDarstellung}
        rahmen
        titel="Wie das Gerät"
        hilfe="Hell oder dunkel, je nach System"
      />
      <Radio
        name="darstellung"
        wert="hell"
        gewaehlt={wahl}
        onWaehlen={setzeDarstellung}
        rahmen
        titel="Hell"
        hilfe="Weißer Grund"
      />
      <Radio
        name="darstellung"
        wert="dunkel"
        gewaehlt={wahl}
        onWaehlen={setzeDarstellung}
        rahmen
        titel="Dunkel"
        hilfe="Dunkler Grund"
      />
    </Radiogruppe>
  );
}

/* --- Bewegung im Hintergrund ------------------------------------------------

   Dieselbe Mechanik wie die Darstellung: Wahl im localStorage, sofort an
   <html data-bewegung> geschrieben, beim naechsten Laden vom Skript aus
   darstellung-skript.ts vor dem ersten Bild. Warum es den Schalter gibt,
   steht dort bei BEWEGUNG_SCHLUESSEL. */

function liesBewegung(): Bewegungswahl {
  try {
    return localStorage.getItem(BEWEGUNG_SCHLUESSEL) === "aus" ? "aus" : BEWEGUNG_VORGABE;
  } catch {
    return BEWEGUNG_VORGABE;
  }
}

export function setzeBewegung(wahl: Bewegungswahl) {
  try {
    localStorage.setItem(BEWEGUNG_SCHLUESSEL, wahl);
  } catch {
    /* dann gilt die Wahl bis zum naechsten Laden */
  }
  document.documentElement.setAttribute("data-bewegung", wahl);
  /* Eine eigene Wahl ersetzt, was components/bewegungswaechter.tsx fuer
     diesen Besuch entschieden hat. */
  document.documentElement.removeAttribute("data-bewegung-angehalten");
  window.dispatchEvent(new Event(DARSTELLUNG_EREIGNIS));
}

export function useBewegungswahl(): Bewegungswahl {
  return useSyncExternalStore(abonniere, liesBewegung, () => BEWEGUNG_VORGABE);
}

/* Ob components/bewegungswaechter.tsx die Bewegung fuer diesen Besuch
   angehalten hat. */
function useBewegungAngehalten(): boolean {
  return useSyncExternalStore(
    abonniere,
    () => document.documentElement.dataset.bewegungAngehalten === "ja",
    () => false,
  );
}

export function Bewegungswahl({ className = "" }: { className?: string }) {
  const wahl = useBewegungswahl();
  const angehalten = useBewegungAngehalten();

  return (
    <Radiogruppe
      beschriftung="Bewegung im Hintergrund"
      info="Gilt für dieses Gerät und diesen Browser. Beim Teilen des Bildschirms in einer Videokonferenz stört die Bewegung die Übertragung. Stellen Sie sie vorher auf „Still“."
      rahmen
      spalten={2}
      hilfe={
        wahl === "an" && angehalten
          ? "Für diesen Besuch angehalten — das Gerät kam beim Zeichnen nicht mit. Beim nächsten Laden wird neu gemessen."
          : undefined
      }
      className={className}
    >
      <Radio
        name="bewegung"
        wert="an"
        gewaehlt={wahl}
        onWaehlen={setzeBewegung}
        rahmen
        titel="Bewegt"
        hilfe="Das Licht treibt langsam"
      />
      <Radio
        name="bewegung"
        wert="aus"
        gewaehlt={wahl}
        onWaehlen={setzeBewegung}
        rahmen
        titel="Still"
        hilfe="Für das Teilen des Bildschirms"
      />
    </Radiogruppe>
  );
}
