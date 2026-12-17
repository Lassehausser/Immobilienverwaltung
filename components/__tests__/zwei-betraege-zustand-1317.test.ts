import { describe, expect, it } from "vitest";
import { lesezustand } from "../pruefbildschirm";
import { vertragsfeldZustand } from "@/lib/lesezustand";

/* ===========================================================================
   #1317, #1239, ADR 0427: ein Feld mit zwei Betraegen zur Wahl ist leer,
   aber gefunden. Die Pruefseite sagt „prüfen“, wie der Server, nicht
   „nicht gefunden“. Am Nachbau gesehen am 2026-10-29.
   =========================================================================== */

const feld = { wert: null, sicherheit: 0.9, verankert: true, fehlt: null, rechnerisch: null, aus_dm_pfennig: null, fundstelle: null, betraege_zur_wahl: [200000, 126000] };

describe("Zwei Beträge: der Zustand des Feldes (#1317)", () => {
  it("schwach, nicht nicht_gefunden, wie am Server", () => {
    expect(lesezustand(feld)).toBe("schwach");
    expect(lesezustand(feld)).toBe(vertragsfeldZustand(feld as never));
  });
  it("ohne zweiten Betrag bleibt es beim leeren Feld", () => {
    expect(lesezustand({ ...feld, betraege_zur_wahl: [126000] })).toBe("nicht_gefunden");
  });
});

describe("Der Satz der Rückfrage (#1317, Nico am 2026-10-29)", () => {
  it("sagt, dass zwei Werte gefunden wurden, und fragt, welcher gilt", async () => {
    const { satzZu } = await import("@/lib/meldungen");
    expect(satzZu("zwei_betraege_an_einer_stelle", { was: "Kaution", betraege: "2.000,00 € oder 1.260,00 €" }))
      .toBe("Das System hat zwei verschiedene Werte für die Kaution gefunden. Welcher gilt: 2.000,00 € oder 1.260,00 €?");
  });
});
