import type { Verbrauchsmengenansicht, Verbrauchsmengeneingaben } from "@/app/anbindung";
import { kubikmeterText, kubikmeterZuLiter } from "@/lib/menge";

/* Das Formular der Wassermengen (ADR 0289, Issue #710), ohne React: aus dem
   gespeicherten Stand und zurueck. Steht hier und nicht in der Seite, weil
   eine Seite unter app/ nur ihre eigenen Exporte haben darf. Umgewandelt
   wird nur mit lib/menge.ts. */

export type Zeile = { schluessel: string; einheit_id: string; von: string | null; bis: string | null; text: string };
export type Wohnungsform = { getrennt: boolean; zeilen: Zeile[] };

/* Ein Mietverhaeltnis im Zeitraum, auf den Zeitraum zugeschnitten. Nur
   Vergleiche von Daten, kein Rechnen. */
export function zuschnitt(mv: { beginn: string; ende: string | null }, z: { von: string; bis: string }) {
  return { von: mv.beginn > z.von ? mv.beginn : z.von, bis: mv.ende !== null && mv.ende < z.bis ? mv.ende : z.bis };
}

export const mengeText = (liter: number) => kubikmeterText(liter).replace(/ m³$/, "");

/* Das Formular aus dem gespeicherten Stand. */
export function formularAus(a: Verbrauchsmengenansicht): Record<string, Wohnungsform> {
  const form: Record<string, Wohnungsform> = {};
  for (const w of a.wohnungen) {
    const gespeichert = a.mengen.filter((m) => m.einheit_id === w.id);
    const getrennt = gespeichert.some((m) => m.nutzung_von !== null);
    const zeilen: Zeile[] = getrennt
      ? w.mietverhaeltnisse.map((mv) => {
        const { von, bis } = zuschnitt(mv, a.zeitraum);
        const m = gespeichert.find((x) => x.nutzung_von === von && x.nutzung_bis === bis);
        return { schluessel: `${w.id}:${mv.id}`, einheit_id: w.id, von, bis, text: m ? mengeText(m.menge_liter) : "" };
      })
      : [{ schluessel: w.id, einheit_id: w.id, von: null, bis: null, text: gespeichert[0] ? mengeText(gespeichert[0].menge_liter) : "" }];
    form[w.id] = { getrennt, zeilen };
  }
  return form;
}

/* Was gespeichert wird: jede ausgefuellte Zeile, in Litern. Eine Zeile, die
   keine Menge ist, steht in `unlesbar`. */
export function eingabenAus(
  form: Record<string, Wohnungsform>,
  hauptzaehler: string,
): { eingaben: Verbrauchsmengeneingaben; unlesbar: string[] } {
  const unlesbar: string[] = [];
  const mengen: Verbrauchsmengeneingaben["mengen"] = [];
  for (const w of Object.values(form)) {
    for (const z of w.zeilen) {
      if (z.text.trim() === "") continue;
      const liter = kubikmeterZuLiter(z.text);
      if (liter === null) unlesbar.push(z.text);
      else mengen.push({ einheit_id: z.einheit_id, menge_liter: liter, ...(z.von ? { nutzung_von: z.von, nutzung_bis: z.bis } : {}) });
    }
  }
  const haupt = hauptzaehler.trim() === "" ? null : kubikmeterZuLiter(hauptzaehler);
  if (hauptzaehler.trim() !== "" && haupt === null) unlesbar.push(hauptzaehler);
  return { eingaben: { mengen, hauptzaehler_liter: haupt }, unlesbar };
}

