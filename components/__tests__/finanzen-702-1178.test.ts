import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { mietgruppeVon } from "../miete-bestaetigen";

/* #1178 Punkt 1 und #702: Abweichung vom Server, Miete bestätigen. */
const lies = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");

describe("Abweichung vom Soll", () => {
  const q = lies("../finanzen-ansicht.tsx");
  it("kommt vom Server, die Seite rechnet nicht", () => {
    expect(q).toContain("const differenz = k.abweichungVomSollCent ?? null;");
    expect(q).not.toContain("k.istCent - k.sollGesamtCent");
    expect(q).toContain("Soll bis heute ${betragEur(k.sollBisHeuteCent)}");
  });
  it("Kaltmiete nicht erfasst steht daneben, nicht rot", () => {
    expect(q).toContain('titel="Kaltmiete nicht erfasst"');
    expect(q).toMatch(/betrag=\{betrag\(k\.kaltmieteNichtErfasstCent\)\}\n\s+art="neutral"/);
  });
});

describe("Miete bestätigen", () => {
  const b = lies("../miete-bestaetigen.tsx");
  it("vollständig oder Betrag in Cent, nie beides", () => {
    expect(b).toContain("schicke({ vollstaendig: true })");
    expect(b).toContain("schicke({ betrag_cent: cent })");
    expect(b).toContain('{laufend ? "Bis heute vollständig" : "Vollständig gezahlt"}');
  });
  it("die Gruppe eines Hauses", () => {
    const g = mietgruppeVon({ objekt_id: "o1", bezeichnung: "Haus", zeitraum_bis: "2026-12-31", miete_bestaetigung_bis: "2026-10-31", miete_nicht_bestaetigt: [] }, 2026);
    expect(g).toEqual({ objektId: "o1", bezeichnung: "Haus", jahrBezeichnung: "2026", bis: "2026-10-31", zeitraumBis: "2026-12-31", liste: [] });
  });
  it("der Aufruf geht an ZUGANG.mieteBestaetigen", () => {
    expect(lies("../../app/anbindung/http.ts")).toContain("pfad(ZUGANG.mieteBestaetigen, { id: objektId, jahr }), { methode: \"PUT\", koerper: eingabe }");
  });
});

describe("Gezeichnet", () => {
  it("die Zeile je Haus und die ungeprüften Verträge", async () => {
    const { createElement } = await import("react");
    const { renderToStaticMarkup } = await import("react-dom/server");
    const { MieteBestaetigen, VertraegeUngeprueft } = await import("../miete-bestaetigen");
    const m = { mietverhaeltnis_id: "m1", einheit_id: "e1", einheit: "EG", mieter: "Anna Muster", beginn: "2024-01-01", ende: null, bestaetigt_bis: null, vorauszahlung_bestaetigt: false };
    const html = renderToStaticMarkup(createElement(MieteBestaetigen, {
      gruppen: [{ objektId: "o1", bezeichnung: "Haus", jahrBezeichnung: "2025", bis: "2025-12-31", zeitraumBis: "2025-12-31", liste: [m] }],
      jahr: 2025, onAntwort: () => {},
    }));
    expect(html).toContain("Miete 2025 noch nicht bestätigt");
    expect(html).toContain("Bestätigen");
    expect(renderToStaticMarkup(createElement(MieteBestaetigen, { gruppen: [], jahr: 2025, onAntwort: () => {} }))).toBe("");
    const v = renderToStaticMarkup(createElement(VertraegeUngeprueft, { liste: [{ ...m, beleg_id: "b1" }] }));
    expect(v).toContain("Ein Vertrag ist noch nicht geprüft");
    expect(v).toContain("/dokumente/b1");
  });
  it("der Nachbau liefert die offene Miete", () => {
    expect(lies("../../app/anbindung/mock.ts")).toContain("miete_nicht_bestaetigt: fehlendeKaltmieten(");
  });
  it("eine Antwort für ein anderes Jahr wird verworfen", () => {
    for (const p of ["../../app/(anwendung)/finanzen/page.tsx", "../../app/(anwendung)/finanzen/[id]/page.tsx"]) {
      expect(lies(p)).toContain("onMiete={(d) => { if (d.jahr === jahrJetzt.current) setDaten(d); }}");
    }
  });
});
