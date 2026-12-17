import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { ApiFehler } from "@/app/anbindung";
import { mockClient } from "@/app/anbindung/mock";
import { SITZUNG, mockFenster, mockObjekt } from "./mock-bestand";

/* ===========================================================================
   Der Nachbau sagt „gibt es nicht mehr“ wie der Server, aus dem Katalog
   (`gibt_es_nicht_mehr`, #983) und mit Kennung im Rumpf. Bis zum 2026-10-21
   standen dort 32 eigene Sätze „… gibt es nicht.“ (Hinweis an #1286).
   =========================================================================== */

const QUELLE = readFileSync(new URL("../../app/anbindung/mock.ts", import.meta.url), "utf8");

afterEach(() => vi.unstubAllGlobals());

describe("Nachbau: gibt es nicht mehr", () => {
  it("keine eigene Absage „… gibt es nicht.“ mehr für einen Gegenstand aus dem Katalog", () => {
    expect(QUELLE).not.toMatch(/new ApiFehler\("[a-z_]+", "(Dieses Objekt|Diese Abrechnung|Diesen Beleg|Diese Einheit|Diese Position|Diese Anpassung) gibt es nicht\."\)/);
  });

  it("eine fehlende Abrechnung: Satz und Kennung wie am Server", async () => {
    const { fenster } = mockFenster({ sitzung: SITZUNG, objekte: [mockObjekt()], belege: [] });
    vi.stubGlobal("window", fenster);
    const fehler = await mockClient().abrechnungLaden("gibt-es-nicht").catch((e: unknown) => e);
    expect(fehler).toBeInstanceOf(ApiFehler);
    expect((fehler as ApiFehler).message).toBe("Diese Abrechnung gibt es nicht mehr.");
    expect((fehler as ApiFehler).code).toBe("nicht_gefunden");
  });
});
