"use client";

import { useEffect } from "react";
import { DARSTELLUNG_EREIGNIS } from "./darstellung-skript";

/* ===========================================================================
   Haelt die Bewegung im Hintergrund an, wenn das Geraet nicht mitkommt
   (Nico 2026-10-05).

   Kurz nach dem Laden misst die Seite drei Sekunden lang, wie gleichmaessig
   sie ihre Bilder zeichnet. Ist mehr als jedes zehnte Bild verspaetet, steht
   der Schein fuer diesen Besuch still: `data-bewegung="aus"` an <html>, wie
   beim Schalter unter Einstellungen > Darstellung. Die gespeicherte Wahl
   bleibt unberuehrt; beim naechsten Laden wird neu gemessen.

   Was das nicht kann: erkennen, dass gerade der Bildschirm geteilt wird. Das
   verraet der Browser keiner Seite, und die Umwandlung ins Video laeuft
   ausserhalb dieser Seite - sie kann puenktlich zeichnen, waehrend das
   uebertragene Bild zerreisst. Dafuer bleibt der Schalter.
   =========================================================================== */

/* Erst nach dem Aufbau messen, sonst zaehlt das Laden der Seite mit. */
const WARTEN_MS = 1500;
const MESSEN_MS = 3000;
/* Verspaetet ist ein Bild, das anderthalbmal so lange braucht wie ein
   gewoehnliches. Am Median gemessen und nicht an 16,7ms, damit ein
   Bildschirm mit 120 Hz nicht als langsam gilt. */
const VERSPAETET_FAKTOR = 1.5;
const ANTEIL_GRENZE = 0.1;

/* Einmal je geladener Seite, auch wenn der Hintergrund mehrfach eingehaengt
   wird (Anmeldung, Einrichtung, Anwendung). */
let gemessen = false;

export function Bewegungswaechter() {
  useEffect(() => {
    const html = document.documentElement;
    if (gemessen || html.dataset.bewegung === "aus") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    gemessen = true;

    const abstaende: number[] = [];
    let bild = 0;
    let letztes = 0;
    let ende = 0;
    let abgebrochen = false;
    let fertig = false;

    function zaehle(jetzt: number) {
      if (abgebrochen) return;
      if (letztes) abstaende.push(jetzt - letztes);
      letztes = jetzt;
      if (jetzt < ende) {
        bild = requestAnimationFrame(zaehle);
        return;
      }
      werte();
    }

    function werte() {
      fertig = true;
      if (abstaende.length < 20) return;
      const sortiert = [...abstaende].sort((a, b) => a - b);
      const median = sortiert[Math.floor(sortiert.length / 2)];
      const verspaetet = abstaende.filter((a) => a > median * VERSPAETET_FAKTOR).length;
      if (verspaetet / abstaende.length > ANTEIL_GRENZE && html.dataset.bewegung !== "aus") {
        html.dataset.bewegung = "aus";
        /* Damit Einstellungen > Darstellung sagen kann, warum der Schein
           steht, obwohl dort "Bewegt" gewaehlt ist. */
        html.dataset.bewegungAngehalten = "ja";
        window.dispatchEvent(new Event(DARSTELLUNG_EREIGNIS));
      }
    }

    /* Ein Tab im Hintergrund zeichnet gedrosselt; das waere kein Messwert.
       Wird er waehrend der Messung verlassen, gilt sie nicht. */
    function sichtbarkeit() {
      if (document.hidden) {
        abgebrochen = true;
        cancelAnimationFrame(bild);
        gemessen = false;
      }
    }

    const start = window.setTimeout(() => {
      if (document.hidden) {
        gemessen = false;
        return;
      }
      ende = performance.now() + MESSEN_MS;
      bild = requestAnimationFrame(zaehle);
    }, WARTEN_MS);
    document.addEventListener("visibilitychange", sichtbarkeit);

    /* Abgebaut vor dem Ende (auch der doppelte Aufruf im Entwicklungsmodus):
       dann misst der naechste Aufbau neu. */
    return () => {
      abgebrochen = true;
      if (!fertig) gemessen = false;
      window.clearTimeout(start);
      cancelAnimationFrame(bild);
      document.removeEventListener("visibilitychange", sichtbarkeit);
    };
  }, []);

  return null;
}
