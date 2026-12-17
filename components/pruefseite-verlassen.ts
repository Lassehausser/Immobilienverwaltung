"use client";

import { useEffect, useRef } from "react";
import { api } from "@/app/anbindung";

/* ===========================================================================
   „Prüfseite verlassen“ für Testläufe (Issue #617), auch beim Schließen des
   Reiters.

   Bis zum 2026-10-15 schrieben die Prüfseiten der Mietverträge und der
   Abrechnungen den Vermerk nur im Aufräumen der Seite, also beim Wechsel
   innerhalb der Anwendung. Wer den Reiter schloss oder neu lud, verließ die
   Seite auch, und vermerkt wurde nichts: beim Schließen räumt React nicht
   auf. Jetzt zusätzlich bei `pagehide`, mit einer Anfrage, die das Schließen
   überlebt (`beimSchliessen`, `fetch` mit `keepalive`).

   **Nicht doppelt.** Ist beim Verbergen schon gesendet, sendet das Aufräumen
   nicht noch einmal. Kommt die Seite aus dem Zwischenspeicher des Browsers
   zurück (`pageshow` mit `persisted`), steht der Vermieter wieder darauf, und
   das nächste Verlassen zählt neu.
   =========================================================================== */

export type Verlassensender = {
  /** `pagehide`: der Reiter geht zu, lädt neu oder geht in den Zwischenspeicher. */
  beimVerbergen: () => void;
  /** `pageshow` aus dem Zwischenspeicher: die Seite steht wieder. */
  beimZeigen: (ausZwischenspeicher: boolean) => void;
  /** Das Aufräumen der Seite beim Wechsel innerhalb der Anwendung. */
  beimAbbau: () => void;
};

/** Höchstens ein Vermerk je Verlassen. Rein, für den Test. */
export function verlassensender(sende: (beimSchliessen: boolean) => void): Verlassensender {
  let gesendet = false;
  const einmal = (beimSchliessen: boolean) => {
    if (gesendet) return;
    gesendet = true;
    sende(beimSchliessen);
  };
  return {
    beimVerbergen: () => einmal(true),
    beimZeigen: (ausZwischenspeicher) => { if (ausZwischenspeicher) gesendet = false; },
    beimAbbau: () => einmal(false),
  };
}

type Pruefseite = "/einrichtung/upload/mietvertraege/pruefen" | "/einrichtung/upload/abrechnung/pruefen";

/**
 * Vermerkt je offenes Dokument einmal „Prüfseite verlassen“, beim Wechsel
 * der Seite und beim Schließen des Reiters. `offen` ist der jeweils jüngste
 * Stand; gelesen wird er erst im Augenblick des Verlassens. Hält nichts auf.
 */
export function usePruefseiteVerlassen(seite: Pruefseite, offen: string[]): void {
  const offeneIds = useRef<string[]>([]);
  useEffect(() => {
    offeneIds.current = offen;
  });
  useEffect(() => {
    const s = verlassensender((beimSchliessen) => {
      for (const id of offeneIds.current) {
        void api().einrichtungVermerken({ art: "pruefseite_verlassen", seite, beleg_id: id }, { beimSchliessen }).catch(() => {});
      }
    });
    const verbergen = () => s.beimVerbergen();
    const zeigen = (e: PageTransitionEvent) => s.beimZeigen(e.persisted);
    window.addEventListener("pagehide", verbergen);
    window.addEventListener("pageshow", zeigen);
    return () => {
      window.removeEventListener("pagehide", verbergen);
      window.removeEventListener("pageshow", zeigen);
      s.beimAbbau();
    };
  }, [seite]);
}
