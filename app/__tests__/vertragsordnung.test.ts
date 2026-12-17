import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { ordnungsgruppen } from "../einrichtung/upload/mietvertraege/pruefen/ordnung";
import type { Beleg, Vertragsordnung } from "../anbindung";

/* ===========================================================================
   Issue #522 (ADR 0235): die Pruefseite zeigt die Ordnung des Servers nach
   Haus und Wohnung, und die Mehrheit der Strasse wird angeboten.
   =========================================================================== */

const beleg = (id: string) => ({ id }) as unknown as Beleg;
const haus = (teil: Partial<Vertragsordnung["haeuser"][number]>, ids: string[]) => ({
  objekt_id: null, strasse: "Musterstraße", hausnummer: "12a", plz: "76133", ort: "Karlsruhe", alle_erledigt: false,
  wohnungen: [{ einheit_id: null, bezeichnung: "Erdgeschoss links", etage: "EG", ohne_lage: false,
    belege: ids.map((beleg_id) => ({ beleg_id, art: "mietvertrag" as const, beginn: null, erledigt: false, bei_vertrag: null })) }],
  ...teil,
});

describe("Die Ordnung als Abschnitte", () => {
  it("Haeuser in der Reihenfolge des Servers, ein erledigtes ans Ende, Unbekanntes dazwischen", () => {
    const ordnung = {
      haeuser: [haus({ alle_erledigt: true, strasse: "Altweg" }, ["a"]), haus({}, ["c", "b"])],
      ohne_zuordnung: [{ beleg_id: "d", grund: "ohne_anschrift" as const }],
      reihenfolge: ["a", "c", "b", "d"],
      mehrheit: [],
    } as Vertragsordnung;
    const g = ordnungsgruppen(ordnung, ["a", "b", "c", "d", "e"].map(beleg));
    expect(g.map((x) => x.titel)).toEqual([
      "Musterstraße 12a, 76133 Karlsruhe", "Ohne Zuordnung", "Weitere Dokumente", "Altweg 12a, 76133 Karlsruhe",
    ]);
    expect(g[0].wohnungen[0].belege.map((b) => b.id)).toEqual(["c", "b"]);
    expect(g[0].unterzeile).toBe("Noch nicht als Objekt angelegt.");
  });

  it("ein Haus, dessen Vertraege alle uebernommen sind, traegt keine Unterzeile (2026-10-02)", () => {
    const ordnung = {
      haeuser: [haus({ alle_erledigt: true, objekt_id: "o1" }, ["a"])],
      ohne_zuordnung: [],
      reihenfolge: ["a"],
      mehrheit: [],
    } as unknown as Vertragsordnung;
    const g = ordnungsgruppen(ordnung, [beleg("a")]);
    expect(g[0].unterzeile).toBeNull();
  });

  it("ohne Ordnung ein Abschnitt ohne Ueberschrift, in der bisherigen Reihenfolge", () => {
    const g = ordnungsgruppen(null, ["x", "y"].map(beleg));
    expect(g).toHaveLength(1);
    expect(g[0].titel).toBeNull();
    expect(g[0].wohnungen[0].belege.map((b) => b.id)).toEqual(["x", "y"]);
  });
});

describe("An der Quelle", () => {
  const pruef = readFileSync(new URL("../../components/pruefbildschirm.tsx", import.meta.url), "utf8");
  const seite = readFileSync(new URL("../einrichtung/upload/mietvertraege/pruefen/page.tsx", import.meta.url), "utf8");
  it("die Mehrheit wird angeboten, nur solange das Gelesene im Feld steht", () => {
    expect(pruef).toContain('mehrheit && wert("objekt_strasse").trim() === mehrheit.gelesen.trim()');
  });
  it("nach jeder Uebernahme holt die Seite die Ordnung neu", () => {
    expect(seite).toContain("async function neuLaden() {\n    ordnungNeuHolen();");
  });
});
