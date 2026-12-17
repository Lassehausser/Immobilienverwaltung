/* ===========================================================================
   Warten, bis der Server fertig gelesen hat - mit einem Ende.

   Bis zum 2026-11-10 fragte „Objekt anlegen“ alle 2,5 Sekunden ohne Ende
   nach dem offenen Stapel (`components/objekt-aus-unterlagen.tsx`). Jede
   gescheiterte Antwort zaehlte wie „liest noch“. War der Server weg, stand
   fuer immer „Die Dokumente werden gelesen.“ da, ohne Satz und ohne Weg.

   Jetzt gilt: scheitern so viele Fragen **hintereinander**, wie
   `hoechstensFehler` sagt, ist es ein Ausfall, und die Seite sagt es. Eine
   gelungene Antwort setzt die Zaehlung zurueck. Wie lange der Server liest,
   begrenzt das nicht: ein grosser Stapel darf Minuten brauchen.

   Ohne React und ohne Anbindung, damit es sich ohne Server pruefen laesst
   (`components/__tests__/lese-warten.test.ts`).
   =========================================================================== */

export type Wartestand<T> =
  | { stand: "fertig"; antwort: T }
  | { stand: "ausfall" }
  | { stand: "abgebrochen" };

export async function warteBisGelesen<T extends { liest: boolean }>(
  frage: () => Promise<T>,
  {
    wartenMs,
    hoechstensFehler,
    aktiv,
    schlafe = (ms) => new Promise((r) => setTimeout(r, ms)),
  }: {
    wartenMs: number;
    hoechstensFehler: number;
    /* Ist die Seite noch da und dieser Lauf der juengste? */
    aktiv: () => boolean;
    schlafe?: (ms: number) => Promise<unknown>;
  },
): Promise<Wartestand<T>> {
  let fehler = 0;
  for (;;) {
    let antwort: T | null = null;
    try {
      antwort = await frage();
    } catch {
      antwort = null;
    }
    if (!aktiv()) return { stand: "abgebrochen" };
    if (antwort === null) {
      fehler += 1;
      if (fehler >= hoechstensFehler) return { stand: "ausfall" };
    } else {
      fehler = 0;
      if (!antwort.liest) return { stand: "fertig", antwort };
    }
    await schlafe(wartenMs);
    if (!aktiv()) return { stand: "abgebrochen" };
  }
}
