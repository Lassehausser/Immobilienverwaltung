// #1764 (Lasse, 2026-11-17): der Nachbau nennt die Datei der Abrechnung wie
// der Server (ADR 0508). Den Kopf `filename*` liest seit #1772 http.ts.

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { dateinameDerAbrechnung } from "@/lib/ausgang/dateiname";

describe("Dateiname im Nachbau (#1764)", () => {
  it("der Nachbau nennt die Datei nach derselben Regel wie der Server", () => {
    const mock = readFileSync(new URL("../../app/anbindung/mock.ts", import.meta.url), "utf8");
    expect(mock).toContain("dateinameDerAbrechnung({");
    expect(mock).toContain("...namensteileImNachbau(b, f.mietverhaeltnis_id),");
    expect(mock).not.toContain("`Betriebskostenabrechnung-${jahr}-");
  });

  it("die Regel ergibt den Namen aus Anschrift, Einheit, Mieter und Zeitraum", () => {
    expect(dateinameDerAbrechnung({
      anschrift: "Probestraße 12", lage: "EG links", nachnamen: ["Beispiel"],
      zeitraum: { von: "2025-10-01", bis: "2026-09-30" }, stand: { entwurf: true },
    })).toBe("Probestraße 12 - EG links - Beispiel - Betriebskostenabrechnung 2025-26 - Entwurf.pdf");
  });
});
