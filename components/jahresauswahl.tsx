"use client";

import { Tabs } from "./tabs";
import { Liste } from "./feld";

/* ===========================================================================
   Die Wahl des Wirtschaftsjahres auf den Finanzen (#1242).

   Der Server schickt jedes Jahr vom fruehesten Datum im Bestand bis heute,
   lueckenlos (lib/server/finanzen.ts). Ein Mietbeginn von 2002 ergibt damit
   25 Jahre, und die Reiter brachen in zwei Zeilen um (Testlauf vom
   2026-10-16, Notiz 10: „Die Liste sieht kacke aus“). Die Reiter sind fuer
   eine Handvoll Jahre gedacht (components/tabs.tsx).

   Deshalb stehen die juengsten REITER Jahre als Reiter da, die aelteren in
   einer Liste „Früher“ daneben. Ist ein aelteres Jahr gewaehlt, zeigt die
   Liste es an und kein Reiter ist aktiv. Welche Jahre es gibt, entscheidet
   weiter der Server; hier wird nur aufgeteilt.
   =========================================================================== */

export const REITER = 5;

/** Teilt die Jahre in Reiter (die juengsten) und aeltere. Rein, fuer den Test. */
export function teileJahre(jahre: readonly number[], reiter = REITER): { reiter: number[]; aeltere: number[] } {
  const sortiert = [...jahre].sort((a, b) => a - b);
  if (sortiert.length <= reiter) return { reiter: sortiert, aeltere: [] };
  return {
    reiter: sortiert.slice(sortiert.length - reiter),
    aeltere: sortiert.slice(0, sortiert.length - reiter).reverse(),
  };
}

export function Jahresauswahl({
  jahre,
  jahr,
  onWechsel,
  className = "",
}: {
  jahre: readonly number[];
  jahr: number;
  onWechsel: (jahr: number) => void;
  className?: string;
}) {
  const { reiter, aeltere } = teileJahre(jahre);
  const aelteresGewaehlt = aeltere.includes(jahr);
  return (
    <div className={`flex flex-wrap items-center gap-a2 ${className}`}>
      <Tabs
        beschriftung="Wirtschaftsjahr"
        tabs={reiter.map((j) => ({ schluessel: String(j), text: String(j) }))}
        aktiv={String(jahr)}
        onWechsel={(s) => onWechsel(Number(s))}
      />
      {aeltere.length > 0 ? (
        <Liste
          beschriftung="Frühere Wirtschaftsjahre"
          beschriftungVersteckt
          value={aelteresGewaehlt ? String(jahr) : ""}
          onChange={(e) => {
            if (e.target.value !== "") onWechsel(Number(e.target.value));
          }}
          moeglichkeiten={[
            { wert: "", text: "Früher" },
            ...aeltere.map((j) => ({ wert: String(j), text: String(j) })),
          ]}
        />
      ) : null}
    </div>
  );
}
