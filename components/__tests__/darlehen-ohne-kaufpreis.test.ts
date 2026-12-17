import { describe, expect, it } from "vitest";

/* Ein Darlehen laesst sich auch eintragen, solange kein Kaufpreis erfasst ist.
   Bis zum 2026-10-19 stand der leere Kaufpreis offen und der Knopf
   "Darlehen hinzufügen" fehlte; die Finanzuebersicht forderte trotzdem
   "Darlehen erfassen" (Gesamtpruefung). */

async function zeichne(anfang: unknown): Promise<string> {
  const { createElement } = await import("react");
  const { renderToStaticMarkup } = await import("react-dom/server");
  const { Finanzierungsformular } = await import("../finanzierungsformular");
  return renderToStaticMarkup(createElement(Finanzierungsformular, {
    anfang: anfang as never,
    onSpeichern: async () => {},
  }));
}

describe("Darlehen ohne Kaufpreis", () => {
  it("zeigt den Knopf, wenn noch nichts erfasst ist", async () => {
    expect(await zeichne({ anschaffung: null, darlehen: [] })).toContain("Darlehen hinzufügen");
  });

  it("zeigt ihn auch mit erfasstem Kaufpreis", async () => {
    const html = await zeichne({ anschaffung: { kaufpreis_cent: 28_500_000, nebenkosten_cent: 0, gekauft_am: null }, darlehen: [] });
    expect(html).toContain("Darlehen hinzufügen");
  });
});
