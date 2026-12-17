import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { darlehenNeuHref } from "../darlehen-weg";

/* „Darlehen erfassen“ führt in das offene Formular eines neuen Darlehens, bei
   mehreren Objekten über die Frage „Für welches Objekt?“ (Nico, 2026-10-24:
   „Ich kann es nicht öffnen“). */

async function zeichne(neuesDarlehen: boolean): Promise<string> {
  const { createElement } = await import("react");
  const { renderToStaticMarkup } = await import("react-dom/server");
  const { Finanzierungsformular } = await import("../finanzierungsformular");
  return renderToStaticMarkup(createElement(Finanzierungsformular, {
    anfang: { anschaffung: { kaufpreis_cent: 28_500_000, nebenkosten_cent: 0, gekauft_am: null }, darlehen: [] } as never,
    onSpeichern: async () => {},
    neuesDarlehen,
  }));
}

const lies = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");

describe("Darlehen erfassen", () => {
  it("führt in die Finanzen des Objekts mit offenem Formular", () => {
    expect(darlehenNeuHref("a b")).toBe("/finanzen/a%20b?darlehen=neu#finanzierung");
  });

  it("öffnet das Formular für ein neues Darlehen gleich", async () => {
    const html = await zeichne(true);
    expect(html).toContain("Darlehenssumme");
    expect(html).not.toContain("Darlehen hinzufügen");
  });

  it("ohne den Wunsch bleibt das Formular zu", async () => {
    const html = await zeichne(false);
    expect(html).not.toContain("Darlehenssumme");
    expect(html).toContain("Darlehen hinzufügen");
  });

  it("fragt bei mehreren Objekten, für welches", () => {
    const seite = lies("../../app/(anwendung)/finanzen/page.tsx");
    expect(seite).toContain('text: "Darlehen erfassen für …"');
    expect(seite).not.toContain('"#je-objekt"');
  });
});
