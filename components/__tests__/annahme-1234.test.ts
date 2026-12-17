import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* #1234: die Annahme „alles bezahlt seit …“ nur auf Wunsch, deutlich gekennzeichnet, Zahlen vom Server. */
const lies = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");

describe("Annahme in den Finanzen", () => {
  const q = lies("../finanzen-ansicht.tsx");
  it("Schalter nur mit Annahme, Zahlen aus unter_annahme, nicht gemerkt", () => {
    expect(q).toContain("{annahme && annahmeSeit ? (");
    expect(q).toContain("const k = annahmeAn && annahme ? annahme.kennzahlen : bestaetigt;");
    expect(q).toContain("useState(false)");
    expect(q).not.toMatch(/localStorage|sessionStorage/);
  });
  it("eingeschaltet deutlich als Annahme", () => {
    expect(q).toContain("titel={`Annahme: alles bezahlt seit ${annahmeSeit}`}");
  });
  it("beide Seiten reichen sie durch, je Jahr neu", () => {
    expect(lies("../../app/(anwendung)/finanzen/page.tsx")).toContain("annahme={daten.gesamt_unter_annahme ?? null}");
    expect(lies("../../app/(anwendung)/finanzen/[id]/page.tsx")).toContain("annahme={objekt.unter_annahme ?? null}");
  });
  it("gezeichnet: Schalter aus zeigt den bestätigten Stand", async () => {
    const { createElement } = await import("react");
    const { renderToStaticMarkup } = await import("react-dom/server");
    const { FinanzenAnsicht } = await import("../finanzen-ansicht");
    const { rechneObjekt } = await import("@/lib/finanzen/kennzahlen");
    const f = rechneObjekt({
      zeitraum: { von: "2026-01-01", bis: "2026-12-31" },
      einheiten: [{ id: "e1", wohnflaecheZehntel: 600 }],
      mietverhaeltnisse: [{ id: "m1", einheitId: "e1", von: "2026-01-01", bis: "9999-12-31", kaltmieten: [{ abTag: "2026-01-01", betragCent: 80_000 }], vorauszahlungen: [{ abTag: "2026-01-01", betragCent: 20_000 }] }],
      zahlungen: [{ tag: "2026-03-31", betragCent: 300_000, mietverhaeltnisId: "m1", umfang: "miete", vollstaendig: false }],
      kosten: [], anschaffung: null, darlehen: [], heute: "2026-05-15",
    } as never);
    /* Nur die Form zaehlt hier: die Zahlen der Annahme rechnet der Server. */
    const annahme = { kennzahlen: f.kennzahlen, monate: f.monate, angenommenAb: "2026-04-01" };
    const html = renderToStaticMarkup(createElement(FinanzenAnsicht, { k: f.kennzahlen, annahme, jahr: 2026, kaufpreisFehlt: [] }));
    expect(html).toContain("Annehmen: alles bezahlt seit April 2026");
    expect(renderToStaticMarkup(createElement(FinanzenAnsicht, { k: f.kennzahlen, annahme: null, jahr: 2026, kaufpreisFehlt: [] }))).not.toContain("Annehmen");
    expect(html).not.toContain("Annahme: alles bezahlt seit");
  });
});
