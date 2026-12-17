import { describe, expect, it } from "vitest";
import { gesuchtBei, NACH_DURCHLAUF } from "../gesucht-wird";

/* Issue #472, Punkt 5: „Gesucht wird“ läuft einmal durch und steht dann. */
describe("Gesucht wird", () => {
  it("nennt jeden Eintrag einmal und danach keinen mehr", () => {
    const liste = ["Mieter", "Kaltmiete", "Beginn"];
    expect([0, 1, 2, 3, 7].map((i) => gesuchtBei(liste, i))).toEqual(["Mieter", "Kaltmiete", "Beginn", null, null]);
    expect(NACH_DURCHLAUF).toBe("alle Angaben");
  });
});
