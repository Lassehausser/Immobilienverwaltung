/* ===========================================================================
   Welche Antwort auf eine Vorschlagsanfrage noch gilt (ADR 0333; Durchsicht 2
   der Einreichung E2, M-B).

   Die Pruefseite der Vertraege holt den Vorschlag eines Vertrags an mehreren
   Stellen: nach einer eigenen Antwort (`vorschlagNeu`) und nach jeder
   Uebernahme eines anderen Vertrags (`vorschlaegeNeuHolen`). Laufen zwei
   Anfragen zugleich, kann die aeltere zuletzt ankommen und einen Fragenstand
   von vor der Antwort zurueckbringen. Eine Karte, die nach der letzten
   Antwort zugeklappt ist, wartete dann auf eine Uebernahme, die nie kommt.

   Je Vertrag eine laufende Nummer: wer eine Anfrage startet, zieht die
   naechste; gilt nur die Antwort auf die zuletzt gestartete.
   =========================================================================== */

export type Anfragen = {
  starte: (id: string) => number;
  gilt: (id: string, nummer: number) => boolean;
};

export function neueAnfragen(): Anfragen {
  const zuletzt = new Map<string, number>();
  return {
    starte(id) {
      const n = (zuletzt.get(id) ?? 0) + 1;
      zuletzt.set(id, n);
      return n;
    },
    gilt(id, nummer) {
      return zuletzt.get(id) === nummer;
    },
  };
}

/* ===========================================================================
   In welcher Reihenfolge die Vorschlaege beim Oeffnen geholt werden (#1318,
   Punkt 2; Notiz 5 aus dem Lauf vom 2026-10-22).

   Bis zum 2026-10-30 gingen alle auf einmal hinaus, bei 21 Vertraegen 21
   Anfragen, und das Blatt einer sichtbaren Karte stand hinter allen an. Jetzt
   zuerst die oberen Karten, die man sieht (die Liste ist schon so geordnet:
   offene oben), gleichzeitig; danach der Rest, wenige zugleich. So kommen
   Vorschlag, Blatt und Vermieterfrage der sichtbaren Karten zuerst.
   =========================================================================== */

export const ZUERST = 3;
export const DANACH_ZUGLEICH = 2;

export async function inReihenfolge<T>(
  liste: readonly T[],
  holen: (x: T) => Promise<unknown>,
  { zuerst = ZUERST, danach = DANACH_ZUGLEICH, weiter = () => true }: { zuerst?: number; danach?: number; weiter?: () => boolean } = {},
): Promise<void> {
  await Promise.allSettled(liste.slice(0, zuerst).map(holen));
  const rest = liste.slice(zuerst);
  let i = 0;
  const arbeite = async () => {
    while (i < rest.length && weiter()) {
      const x = rest[i++];
      await holen(x).catch(() => undefined);
    }
  };
  await Promise.all(Array.from({ length: Math.min(danach, rest.length) }, arbeite));
}
