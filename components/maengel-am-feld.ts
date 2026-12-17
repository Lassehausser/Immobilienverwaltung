import { feldteile, type Mangel } from "@/app/anbindung/meldung";

/* ===========================================================================
   Maengel an ihr Feld (ADR 0334, Punkt 5; Issue #983): „Sonst steht die
   Meldung rot am Feld, mit Satz.“

   Der Server nennt zu jedem Mangel das Feld der Anfrage, etwa
   `position.2.betrag_cent`. Welches Feld der Maske das ist, weiss nur die
   Maske; sie gibt es als `stelle` an. Was keine Stelle findet, bleibt als
   Liste am Knopf, wie bisher.

   Ohne `maengel_mit_kennung` (aelterer Server, Nachbau) gibt es nur die
   Saetze. Dann ordnet `anPosition` sie wie bis zum 2026-10-12 an ihrem Anfang
   („Position 2: …“) zu.
   =========================================================================== */

export type Maengelorte = {
  /** Je Stelle der Maske die Saetze, in der Reihenfolge des Servers. */
  amFeld: Record<string, string[]>;
  /** Was keiner Stelle zuzuordnen ist. */
  uebrig: string[];
};

export function ordneMaengel(
  maengel: readonly Mangel[],
  stelle: (teile: (string | number)[]) => string | null,
): Maengelorte {
  const amFeld: Record<string, string[]> = {};
  const uebrig: string[] = [];
  for (const m of maengel) {
    const s = m.feld ? stelle(feldteile(m.feld)) : null;
    if (s === null) uebrig.push(m.satz);
    else (amFeld[s] ??= []).push(m.satz);
  }
  return { amFeld, uebrig };
}

/**
 * Nur Saetze, ohne Feld: wer mit „Position N“ beginnt, gehoert zu dieser
 * Position. Die Nummer ist die des Servers; `position` uebersetzt sie in die
 * Stelle der Maske.
 */
export function anPosition(saetze: readonly string[], position: (nr: number) => string | null): Maengelorte {
  return ordneMaengel(
    saetze.map((satz) => {
      const nr = /^Position (\d+)[: ]/.exec(satz)?.[1];
      return { kennung: null, werte: {}, feld: nr ? `position.${nr}` : null, satz };
    }),
    (t) => (t[0] === "position" && typeof t[1] === "number" ? position(t[1]) : null),
  );
}
