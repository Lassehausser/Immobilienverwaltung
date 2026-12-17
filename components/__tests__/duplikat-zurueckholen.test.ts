import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { SITZUNG, mockBeleg, mockFenster, mockObjekt } from "./mock-bestand";

/* ===========================================================================
   Pruefrunde 1 zur Duplikat-Seite (ADR 0367):
   - Befund 2: nach „Zurückholen“ laedt die Seite neu. `exemplarEntfernen`
     gibt den Rueckruf an `meldeEntfernt` weiter.
   - Befund 3: der Nachbau setzt ein zurueckgeholtes Dokument an seine alte
     Stelle nach `erstellt_am`, wie der Server, statt ans Ende der Liste.
   =========================================================================== */

const aufrufe = vi.hoisted(() => ({
  entfernen: [] as string[],
  gemeldet: [] as Array<{ name: string; nachher: unknown }>,
  ausDerLesung: [] as string[],
}));

vi.mock("@/app/anbindung", async (original) => ({
  ...(await original<typeof import("@/app/anbindung")>()),
  api: () => ({
    belegEntfernen: async (id: string) => {
      aufrufe.entfernen.push(id);
      return { geloest: [], wiederherstellen: { kennung: "k1", bis: "2099-01-01T00:00:00Z" } };
    },
  }),
}));
vi.mock("../lesevorgang", () => ({ entferntMelden: (id: string) => void aufrufe.ausDerLesung.push(id) }));
vi.mock("../entfernt-hinweise", () => ({
  meldeEntfernt: (name: string, _w: unknown, nachher: unknown) => void aufrufe.gemeldet.push({ name, nachher }),
}));

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Befund 2: nach Zurückholen neu laden", () => {
  it("der Rueckruf geht an den Hinweis, das Entfernen meldet die Kennung", async () => {
    const { exemplarEntfernen } = await import("../duplikat-entfernen");
    const entfernt: string[] = [];
    const neu = vi.fn();
    await exemplarEntfernen({ id: "b", name: "Rechnung – Messdienst (2)" }, { entfernt: (id) => entfernt.push(id), zurueckgeholt: neu });
    expect(aufrufe.entfernen).toEqual(["b"]);
    expect(aufrufe.ausDerLesung).toEqual(["b"]);
    expect(entfernt).toEqual(["b"]);
    expect(aufrufe.gemeldet).toHaveLength(1);
    expect(aufrufe.gemeldet[0]!.name).toBe("Rechnung – Messdienst (2)");
    expect(aufrufe.gemeldet[0]!.nachher).toBe(neu);
    expect(neu).not.toHaveBeenCalled();
  });
  it("die Seite reicht ihr Neuladen durch", () => {
    const seite = readFileSync(new URL("../duplikat-seite.tsx", import.meta.url), "utf8");
    expect(seite).toContain("onZurueckgeholt={neuLaden}");
    expect(seite).toContain("zurueckgeholt: onZurueckgeholt");
    expect(seite).not.toContain("meldeEntfernt(");
  });
});

describe("Befund 3: zurueckgeholt an der alten Stelle", () => {
  it("nachErstelltAmEinsetzen", async () => {
    const { nachErstelltAmEinsetzen } = await vi.importActual<typeof import("@/app/anbindung/mock")>("@/app/anbindung/mock");
    const z = (id: string, erstellt_am: string) => ({ id, erstellt_am });
    const liste = [z("a", "2026-10-12T10:00:00Z"), z("c", "2026-10-12T12:00:00Z")];
    expect(nachErstelltAmEinsetzen(liste, [z("b", "2026-10-12T11:00:00Z")]).map((x) => x.id)).toEqual(["a", "b", "c"]);
    expect(nachErstelltAmEinsetzen(liste, [z("d", "2026-10-12T13:00:00Z")]).map((x) => x.id)).toEqual(["a", "c", "d"]);
    expect(nachErstelltAmEinsetzen(liste, [z("0", "2026-10-11T00:00:00Z")]).map((x) => x.id)).toEqual(["0", "a", "c"]);
    /* Gleicher Zeitpunkt: hinter die gleich alten, wie vorher am Ende. */
    expect(nachErstelltAmEinsetzen(liste, [z("x", "2026-10-12T12:00:00Z")]).map((x) => x.id)).toEqual(["a", "c", "x"]);
  });

  it("im Nachbau: entfernen und zurueckholen laesst die Reihenfolge der Liste stehen", async () => {
    const { mockClient } = await vi.importActual<typeof import("@/app/anbindung/mock")>("@/app/anbindung/mock");
    const exemplar = (id: string, erstellt_am: string) => mockBeleg({
      id, erstellt_am, original_dateiname: "messdienst.pdf", groesse_bytes: 1000, rechnungsnummer: `R-${id}`,
    });
    const { fenster } = mockFenster({
      sitzung: SITZUNG, objekte: [mockObjekt()],
      upload: { mietvertraege: [], rechnungen: [], stammdaten: [], abrechnungen: {} },
      belege: [exemplar("a", "2026-10-12T10:00:00Z"), exemplar("b", "2026-10-12T11:00:00Z"), exemplar("c", "2026-10-12T12:00:00Z")],
    });
    vi.stubGlobal("window", fenster);
    const api = mockClient();
    const r = await api.belegEntfernen("b");
    expect((await api.belegeAuflisten()).map((x) => x.id)).toEqual(["a", "c"]);
    await api.belegWiederherstellen(r.wiederherstellen!.kennung);
    expect((await api.belegeAuflisten()).map((x) => x.id)).toEqual(["a", "b", "c"]);
  });
});
