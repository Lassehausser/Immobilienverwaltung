import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* ===========================================================================
   Bestaetigte Belege gehoeren nicht in den gefuehrten Upload.

   Der Anlass ist gemessen und nicht ausgedacht: am 2026-09-22 stand ein
   bestaetigter Mietvertrag in der Station „Mietvertraege", mit einem Kreuz
   daneben. Das Kreuz rief `belegEntfernen`, und der Server antwortete, was er
   antworten muss - „Dieser Beleg ist bestaetigt und traegt Kostenpositionen."
   Die Oberflaeche hatte eine Handlung angeboten, die es nicht gibt.

   Geprueft wird hier an der Quelle und nicht am gerenderten Bildschirm:
   `components/upload.tsx` traegt „use client" und zieht React und next/link
   herein, und ein Testlauf dafuer waere teurer als die Regel wert ist. Was
   zaehlt, ist, dass der Filter an der einen Stelle steht, durch die alle
   Stationen gehen. Genau das haelt dieser Test fest.
   =========================================================================== */

const QUELLE = readFileSync(
  new URL("../upload.tsx", import.meta.url),
  "utf8",
);

describe("Der gefuehrte Upload blendet bestaetigte Belege aus", () => {
  it("nennt die Regel unter einem eigenen Namen", () => {
    expect(QUELLE).toContain("export function imAblauf(b: Beleg): boolean");
    expect(QUELLE).toContain("return !b.vom_nutzer_geprueft;");
  });

  it("wendet sie an der einen Stelle an, durch die alle Stationen gehen", () => {
    /* `mit()` versorgt jede Station des Ablaufs. Steht der Filter hier, steht
       er ueberall. */
    expect(QUELLE).toContain(
      "return (belege ?? []).filter((b) => kennungen.includes(b.id) && imAblauf(b));",
    );
  });

  it("haelt sie auch vor dem Hinweis auf umgelegte Dateien", () => {
    expect(QUELLE).toContain(
      "const weg = (belege ?? []).filter((b) => imAblauf(b) && b.erklaerte_art === aus && station(b) !== aus);",
    );
  });

  it("liest keine Liste von Belegen ungefiltert in den Ablauf", () => {
    /* Jede weitere Stelle, die `belege ?? []` filtert, muss `imAblauf`
       nennen. Schlaegt das hier an, ist entweder eine neue Stelle
       dazugekommen oder eine bestehende umformuliert worden - beides will
       gelesen werden, bevor es durchgeht. */
    const stellen = QUELLE.match(/\(belege \?\? \[\]\)\.filter\([^;]*/g) ?? [];
    expect(stellen.length).toBeGreaterThan(0);
    for (const stelle of stellen) expect(stelle).toContain("imAblauf");
  });
});
