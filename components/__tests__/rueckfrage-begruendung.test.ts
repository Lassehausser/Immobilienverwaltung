import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* Issue #922, Notiz 44 (Lasse: „nur die Frage“), Nico am 2026-10-10: die
   Begruendung der Objektfrage steht klein darunter, aber nur ohne die Liste
   der Abweichungen, die dasselbe mit den Werten sagt. */
const q = readFileSync(new URL("../rueckfragen.tsx", import.meta.url), "utf8");

describe("Begründung der Rückfrage zum Objekt", () => {
  it("klein unter der Frage, nur ohne Abweichungsliste", () => {
    expect(q).toContain("{f.begruendung && f.abweichungen.length === 0 ? (");
    expect(q).toContain('<p className="mt-a1 text-klein text-text/70">{f.begruendung}</p>');
  });
});
