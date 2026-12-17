import type { api, Objekt, OffenePunkteJeObjekt } from "@/app/anbindung";

/* Was die Zentrale nach dem Ergaenzen neu holt (ADR 0328, Punkt 5; #943).

   Bis zum 2026-10-09 holten die Ergaenzungskarten auf der Zentrale nur die
   Objekte neu. Ob die Einrichtung fertig ist, misst die Seite aber auch an
   den offenen Punkten des Servers (`punkteBilden`), und die blieben auf dem
   Stand des ersten Aufbaus: der Vermieter hatte alles ergaenzt und stand vor
   einer Karte statt in der Zentrale, bis er die Seite neu aufrief.

   Beides zusammen. Faellt die Abfrage der offenen Punkte aus, bleibt der
   bisherige Stand stehen (`undefined`): wie beim ersten Aufbau darf eine
   fehlende Antwort die Seite nicht mitnehmen. */
export async function objekteUndOffeneLaden(
  a: Pick<ReturnType<typeof api>, "objekteLaden" | "offenePunkteLesen">,
): Promise<{ objekte: Objekt[]; offene: OffenePunkteJeObjekt[] | undefined }> {
  const [objekte, offene] = await Promise.all([
    a.objekteLaden(),
    a.offenePunkteLesen().catch(() => undefined),
  ]);
  return { objekte, offene };
}
