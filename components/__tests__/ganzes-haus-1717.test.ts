// #1717, ADR 0507: das Kaestchen „Das ganze Haus ist an einen Mieter
// vermietet“ auf der Pruefseite des Mietvertrags, und die Antwort
// `ganzes_haus` an der Frage nach der Lage.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { GANZES_HAUS_KAESTCHEN, GANZES_HAUS_KNOPF } from "@/app/texte/ganzes-haus";

const lies = (pfad: string) => readFileSync(join(__dirname, pfad), "utf8");

describe("Das ganze Haus vermietet", () => {
  it("traegt Lasses Wortlaut am Kaestchen", () => {
    expect(GANZES_HAUS_KAESTCHEN).toBe("Das ganze Haus ist an einen Mieter vermietet");
    expect(GANZES_HAUS_KNOPF).toBe("Ganzes Haus vermietet");
  });

  it("steht unter der Einheit, zeigt `gilt` und setzt ueber ganzesHausSetzen", () => {
    const seite = lies("../pruefbildschirm.tsx");
    expect(seite).toContain('g.schluessel === "einheit_bezeichnung" && vorschlag.ganzes_haus');
    expect(seite).toContain("checked={vorschlag.ganzes_haus.gilt}");
    expect(seite).toContain("await api().ganzesHausSetzen(beleg.id, { ganzes_haus: an });");
    expect(seite).toContain("await (onVorschlagNeu ?? onNeuLaden)();");
  });

  it("uebernimmt einen neuen Namen der Einheit vom Server ins Feld", () => {
    const seite = lies("../pruefbildschirm.tsx");
    expect(seite).toContain("if (einheitVorher !== einheitVomServer) {");
  });

  it("bietet an der Frage nach der Lage die Antwort ganzes_haus an, wenn der Server sie nennt", () => {
    const fragen = lies("../rueckfragen.tsx");
    // Zwei Knoepfe (mit Seiten und ohne) und die Bedingung der Knopfreihe.
    expect(fragen.match(/f\.antworten\.includes\("ganzes_haus"\)/g)?.length).toBe(3);
    expect(fragen).toContain('onClick={() => antworte("ganzes_haus")}>{GANZES_HAUS_KNOPF}</Knopf>');
  });

  it("geht ueber die Anbindung an PUT /api/belege/[id]/ganzes-haus", () => {
    expect(lies("../../app/anbindung/http.ts")).toContain("pfad(ZUGANG.ganzesHausSetzen, { id })");
    expect(lies("../../app/anbindung/index.ts")).toContain('"ganzesHausSetzen",');
  });
});

/* Lasse an #1761 (2026-11-17): die Zeile heisst ueberall „Einheit“, und das
   leere Feld traegt ein Beispiel. */
describe("Einheit statt Lage der Einheit", () => {
  it("steht in app/texte und wird dort genommen", async () => {
    const { EINHEIT_BESCHRIFTUNG, EINHEIT_BEISPIEL } = await import("@/app/texte/einheit");
    expect(EINHEIT_BESCHRIFTUNG).toBe("Einheit");
    expect(EINHEIT_BEISPIEL).toBe("z. B. 2. OG links oder Reihenhaus");
    const seite = lies("../pruefbildschirm.tsx");
    expect(seite).toContain('{ beschriftung: EINHEIT_BESCHRIFTUNG, felder: ["einheit_bezeichnung"]');
    expect(seite).toContain('placeholder={name === "einheit_bezeichnung" ? EINHEIT_BEISPIEL : undefined}');
    expect(lies("../aenderungskarte.tsx")).toContain("placeholder={f.platzhalter}");
  });

  it("kommt im Nutzertext der Oberflaeche nicht mehr vor", () => {
    for (const pfad of ["../pruefbildschirm.tsx", "../aenderungskarte.tsx", "../feldabgleich.tsx", "../../app/texte/gesucht.ts", "../../app/anbindung/mock.ts"]) {
      expect(lies(pfad), pfad).not.toContain('"Lage der Einheit"');
      expect(lies(pfad), pfad).not.toContain("als Lage der Einheit");
    }
  });
});
