import { describe, expect, it } from "vitest";
import { kaltmieteAmBeschriftung } from "@/app/texte/kaltmiete-am";

describe("kaltmieteAmBeschriftung (#1284 Punkt 3)", () => {
  it("heute", () => {
    expect(kaltmieteAmBeschriftung("2026-10-21", "2026-10-21")).toBe("Kaltmiete je Monat, heute");
  });
  it("anderer Tag mit Datum", () => {
    expect(kaltmieteAmBeschriftung("2025-12-31", "2026-10-21")).toBe("Kaltmiete je Monat am 31.12.2025");
  });
  it("null ohne Tag", () => {
    expect(kaltmieteAmBeschriftung(null, "2026-10-21")).toBe("Kaltmiete je Monat");
  });
});
