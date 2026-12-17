import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { httpClient } from "../anbindung/http";

/* ===========================================================================
   Issue #449, Punkt 5 (ADR 0231): Anschauen haelt nicht fest. Die Anbindung
   rechnet beim Oeffnen nur, merkt sich den Abdruck der gezeigten Zahlen und
   schickt ihn mit jeder Handlung. Geprueft am Verhalten: welche Anfragen
   `fetch` wirklich bekommt.
   =========================================================================== */

type Anfrage = { adresse: string; methode: string; rumpf: unknown };

function mitServer(antworten: (a: Anfrage) => unknown) {
  const gesehen: Anfrage[] = [];
  vi.stubGlobal("fetch", vi.fn(async (adresse: string, init?: RequestInit) => {
    const a = { adresse, methode: init?.method ?? "GET", rumpf: init?.body ? JSON.parse(String(init.body)) : null };
    gesehen.push(a);
    return new Response(JSON.stringify(antworten(a)), { status: 200, headers: { "Content-Type": "application/json" } });
  }));
  return gesehen;
}

const gerechnet = { ok: true, abrechnung: {}, freigegeben: ["mv-1"], fingerabdruck: "abc123", entwurf_abweichend: false, festgehalten: null };

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Anschauen haelt nicht fest", () => {
  it("rechnet beim Oeffnen nur und schreibt nichts", async () => {
    const gesehen = mitServer(() => gerechnet);
    const befund = await httpClient().abrechnungRechnen("o-1:2025");

    expect(gesehen.map((a) => a.methode)).toEqual(["GET"]);
    expect(gesehen[0].adresse).toContain("/api/objekte/o-1/abrechnung/2025");
    expect(befund.ok && befund.stand).toEqual({ kennung: "o-1:2025", fingerabdruck: "abc123" });
    expect(befund.ok && befund.freigegeben).toEqual(["mv-1"]);
  });
});

describe("Jede Handlung traegt den Abdruck", () => {
  const stand = { kennung: "o-1:2025", fingerabdruck: "abc123" };

  it("der Haken je Mietverhaeltnis, an objekt:jahr", async () => {
    const gesehen = mitServer((a) => (a.methode === "PUT" ? { ok: true, abrechnung_id: "x" } : gerechnet));
    await httpClient().abrechnungMietverhaeltnisFreigeben("o-1:2025", "mv-2", true, stand);

    const haken = gesehen.find((a) => a.methode === "PUT")!;
    expect(decodeURIComponent(haken.adresse)).toContain("/api/abrechnungen/o-1:2025/freigaben/mv-2");
    expect(haken.rumpf).toEqual({ freigegeben: true, fingerabdruck: "abc123" });
    expect(gesehen.some((a) => a.methode === "POST")).toBe(false);
  });

  it("die Einnahmenbestaetigung, an objekt:jahr", async () => {
    const gesehen = mitServer(() => ({ ok: true }));
    await httpClient().abrechnungEinnahmenBestaetigen("o-1:2025", true, stand);

    expect(gesehen).toHaveLength(1);
    expect(decodeURIComponent(gesehen[0].adresse)).toContain("/api/abrechnungen/o-1:2025/einnahmen");
    expect(gesehen[0].rumpf).toEqual({ bestaetigt: true, fingerabdruck: "abc123" });
  });

  it("die Einnahmen lesen ohne Umweg ueber einen gespeicherten Stand", async () => {
    const gesehen = mitServer(() => ({ ok: true }));
    await httpClient().abrechnungEinnahmenLaden("o-1:2025");

    expect(gesehen).toHaveLength(1);
    expect(decodeURIComponent(gesehen[0].adresse)).toContain("/api/abrechnungen/o-1:2025/einnahmen");
  });
});

describe("Die Seiten wiederholen nichts von selbst", () => {
  const bestaetigen = readFileSync(new URL("../(anwendung)/abrechnungen/[id]/(lauf)/bestaetigen/page.tsx", import.meta.url), "utf8");
  const abschluss = readFileSync(new URL("../(anwendung)/abrechnungen/[id]/(lauf)/abschluss/page.tsx", import.meta.url), "utf8");
  it("bei stand_geaendert wird neu gerechnet, nicht neu gehakt", () => {
    for (const quelle of [bestaetigen, abschluss]) {
      const zweig = quelle.slice(quelle.indexOf('=== "stand_geaendert"'));
      const block = zweig.slice(0, zweig.indexOf("}"));
      expect(block).not.toMatch(/Freigeben\(|EinnahmenBestaetigen\(/);
    }
  });
});
