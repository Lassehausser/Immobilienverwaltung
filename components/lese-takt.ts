"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { amServer } from "@/app/anbindung";
import { ABFRAGE_MS, NACHFRAGEN_HOECHSTENS_MS } from "./lesevorgang";

/* ===========================================================================
   Nachfragen, solange noch gelesen wird (Nachpruefung zu #1036).

   Eine liegengebliebene Rechnung liest der Server im Hintergrund, angestossen
   vom Abruf der Belegliste (ADR 0362, Punkt 8). Der Lesevorgang im Browser
   weiss davon nichts, und sein `takt` zaehlt nicht. Wer eine Liste zeigt, in
   der noch gelesen wird, fragt deshalb im Takt des Lesevorgangs selbst nach:
   „Gelesen, zu prüfen“ unter dem Hochladen und die Sammelpruefung „Alle
   Rechnungen abarbeiten“ (Nico am 2026-10-15, ADR 0350, offener Punkt).

   Hoechstens eine halbe Stunde lang, wie der Lesevorgang. Nur gegen den
   Server; im Nachbau liest niemand im Hintergrund. **Im versteckten Reiter
   pausiert es**: niemand sieht hin, und bis zu 720 Abfragen in einer halben
   Stunde waeren Last ohne Leser. Wird der Reiter wieder sichtbar, fragt es
   sofort einmal. Wer die Seite verlaesst, beendet es mit ihr.

   **Nach jeder Runde neu gestellt, auch nach einer gescheiterten**
   (Pruefrunde 2). Bis dahin stellte erst eine neue Antwort die naechste Uhr;
   scheiterte ein Abruf (500, kein Netz), aenderte sich nichts, und das
   Nachfragen endete fuer immer. Jetzt meldet die Seite jede beendete Runde
   mit `rundeFertig`, Erfolg oder Fehler.
   =========================================================================== */

/** Ob noch einmal gefragt wird. Rein, für den Test. */
export function fragtNochNach(nochGelesen: boolean, amServerLesen: boolean, seitMs: number, sichtbar: boolean): boolean {
  return amServerLesen && nochGelesen && sichtbar && seitMs <= NACHFRAGEN_HOECHSTENS_MS;
}

/**
 * Die Uhr des Nachfragens, ohne React. Rein bis auf die mitgegebene Uhr,
 * für den Test. `stelle` nach jeder beendeten Runde, `sichtbarkeit` beim
 * Wechsel des Reiters, `ende` beim Verlassen.
 */
export function lesetakt(o: {
  darf: () => boolean;
  frage: () => void;
  uhr: (dann: () => void, ms: number) => () => void;
}): { stelle: () => void; sichtbarkeit: (sichtbar: boolean) => void; ende: () => void } {
  let stopp: (() => void) | null = null;
  const halte = () => { stopp?.(); stopp = null; };
  return {
    stelle: () => {
      halte();
      if (o.darf()) stopp = o.uhr(() => { stopp = null; o.frage(); }, ABFRAGE_MS);
    },
    /* Versteckt: keine Uhr. Wieder sichtbar: sofort einmal fragen; die
       Runde stellt danach selbst die naechste Uhr. */
    sichtbarkeit: (sichtbar) => {
      halte();
      if (sichtbar && o.darf()) o.frage();
    },
    ende: halte,
  };
}

/**
 * Ob eine Antwort noch gilt: nur, wenn seit ihrem Abschicken keine eigene
 * Aenderung an der Liste dazukam. Rein, für den Test.
 */
export function antwortGilt(aenderungenBeimAbschicken: number, aenderungenJetzt: number): boolean {
  return aenderungenBeimAbschicken === aenderungenJetzt;
}

function sichtbar(): boolean {
  return typeof document === "undefined" || document.visibilityState !== "hidden";
}

/**
 * `runde` zaehlt bei jeder faelligen Nachfrage eins hoch; die Seite haengt
 * ihr Laden daran und ruft nach jedem Laden `rundeFertig`, auch nach einem
 * Fehler. `geladen`: erst wenn einmal etwas geladen ist, wird nachgefragt.
 */
export function useLeseTakt(nochGelesen: boolean, geladen: boolean): { runde: number; rundeFertig: () => void } {
  const [runde, setRunde] = useState(0);
  const [fertig, setFertig] = useState(0);
  const rundeFertig = useCallback(() => setFertig((n) => n + 1), []);
  const seit = useRef<number | null>(null);
  useEffect(() => {
    if (!geladen) return;
    if (!nochGelesen) {
      seit.current = null;
      return;
    }
    if (seit.current === null) seit.current = Date.now();
    const takt = lesetakt({
      darf: () => fragtNochNach(nochGelesen, amServer("belegeAuflisten"), Date.now() - (seit.current ?? Date.now()), sichtbar()),
      frage: () => setRunde((r) => r + 1),
      uhr: (dann, ms) => { const u = window.setTimeout(dann, ms); return () => window.clearTimeout(u); },
    });
    takt.stelle();
    const wechsel = () => takt.sichtbarkeit(sichtbar());
    document.addEventListener("visibilitychange", wechsel);
    return () => {
      document.removeEventListener("visibilitychange", wechsel);
      takt.ende();
    };
  }, [nochGelesen, geladen, fertig]);
  return { runde, rundeFertig };
}
