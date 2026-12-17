// Eine `in`-Abfrage in Stuecken. Steht fuer sich, damit jede Stelle dieselbe
// nimmt: bis zum 2026-10-14 lag sie nur in lib/server/belege.ts.

/** Wie viele Kennungen eine `in`-Abfrage hoechstens traegt: die Adresse hat eine Laenge. */
export const STUECK = 80;

/**
 * Eine `in`-Abfrage in Stuecken zu hoechstens `STUECK` Kennungen, gleichzeitig,
 * zusammengesetzt. Ohne Kennungen keine Abfrage. Der erste Fehler gilt.
 */
export async function inStuecken<Z>(
  ids: readonly string[],
  frage: (stueck: string[]) => PromiseLike<{ data: unknown; error: { message: string } | null }>,
): Promise<{ data: Z[]; error: { message: string } | null }> {
  const stuecke: string[][] = [];
  for (let i = 0; i < ids.length; i += STUECK) stuecke.push(ids.slice(i, i + STUECK));
  const antworten = await Promise.all(stuecke.map((st) => frage(st)));
  const fehlschlag = antworten.find((a) => a.error)?.error ?? null;
  return { data: fehlschlag ? [] : antworten.flatMap((a) => (a.data ?? []) as Z[]), error: fehlschlag };
}
