"use client";

import { useEffect, useState } from "react";
import type { Uploadart } from "@/app/anbindung";
import { GESUCHT } from "@/app/texte/gesucht";

/* ===========================================================================
   „Gesucht wird: Kaltmiete" - die Zeile, die waehrend des Lesens nacheinander
   nennt, wonach gefragt wird. → ADR 0212

   Das Lesen eines Dokuments dauert einige Sekunden, und die Oberflaeche
   erfaehrt in dieser Zeit nichts (ADR 0163). Damit die Wartezeit nicht leer
   steht, laeuft hier die Liste der gesuchten Angaben durch. Sie sagt nie
   „gefunden": das steht erst da, wenn das Dokument wirklich gelesen ist.

   Wechsel alle 1,6 Sekunden - lang genug, um das Wort zu lesen, kurz genug,
   dass bei einem Dokument von sechs Sekunden mehrere Angaben vorbeikommen.
   Der neue Eintrag blendet ein (`einblenden`); bei reduzierter Bewegung
   wechselt er ohne Uebergang.

   **Einmal durch, dann steht sie** (#472, Punkt 5; Nico am 2026-10-15).
   Ein Dokument liest 20 bis 67 Sekunden, und die Liste lief dabei mehrfach
   im Kreis; das wirkte haengengeblieben. Nach dem letzten Eintrag steht
   „alle Angaben" still, bis das Dokument gelesen ist.
   =========================================================================== */

export const TAKT_MS = 1600;

/** Was nach einem Durchlauf stehen bleibt. PLATZHALTER: Wortlaut der Meldungsdurchsicht. */
export const NACH_DURCHLAUF = "alle Angaben";

/** Der Eintrag zum Schritt `i`: die Liste einmal, danach `null` (steht still). Rein, für den Test. */
export function gesuchtBei<T>(liste: readonly T[], i: number): T | null {
  return i < liste.length ? liste[i] : null;
}

export function GesuchtWird({ station, className = "" }: { station: Uploadart; className?: string }) {
  const liste = GESUCHT[station];
  const [i, setI] = useState(0);

  const durch = i >= liste.length;
  useEffect(() => {
    if (durch) return;
    const uhr = window.setInterval(() => setI((n) => n + 1), TAKT_MS);
    return () => window.clearInterval(uhr);
  }, [durch]);

  const angabe = gesuchtBei(liste, i);
  return (
    <span className={className}>
      Gesucht wird:{" "}
      {/* Der Schluessel wechselt mit dem Eintrag, damit das Einblenden bei
          jedem Wechsel neu beginnt. */}
      <span key={i} className="einblenden text-text">{angabe ? angabe.text : NACH_DURCHLAUF}</span>
    </span>
  );
}
