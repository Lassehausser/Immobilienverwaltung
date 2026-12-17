import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* ===========================================================================
   Mehrere Dateien gehen zugleich hoch, gelesen wird der Reihe nach
   (Issue #330).

   Geprueft an der Quelle, wie `upload-ablauf.test.ts`: `upload.tsx` traegt
   "use client" und zieht React und next/link herein.
   =========================================================================== */

const QUELLE = readFileSync(new URL("../upload.tsx", import.meta.url), "utf8");
const MOCK = readFileSync(new URL("../../app/anbindung/mock.ts", import.meta.url), "utf8");

describe("Die Ablagefläche", () => {
  it("laesst hoechstens drei Dateien zugleich hochgehen", () => {
    expect(QUELLE).toContain("export const GLEICHZEITIG = 3;");
    expect(QUELLE).toContain(
      "await Promise.all(Array.from({ length: Math.min(GLEICHZEITIG, reihe.length) }, arbeiter));",
    );
  });

  it("wartet nicht mehr Datei fuer Datei in einer Schleife", () => {
    expect(QUELLE).not.toContain("for (const { datei, schluessel } of gewaehlt)");
  });

  it("haengt Lesen und Neuladen an eine Kette", () => {
    /* Nebeneinander kaemen die Listen in falscher Reihenfolge an (Issue #212),
       und das Lesen traefe dreifach auf den gedrosselten Dienst (Issue #318). */
    expect(QUELLE).toContain("const glied = kette.then(async () => {");
    /* Seit ADR 0425 mit `da`: lag die Datei schon vor. */
    expect(QUELLE).toContain("await onHochgeladen?.(angenommen, datei, da);");
    expect(QUELLE).toContain("kette = glied.catch(() => {});");
  });

  it("nennt Absagen in der Reihenfolge der Auswahl", () => {
    /* Seit Issue #459 sortiert `legeAb` jede Absage in dem Moment ein, in
       dem sie kommt, statt alle am Ende des Stapels. */
    expect(QUELLE).toContain(".sort((x, y) => x.schluessel - y.schluessel)");
    expect(QUELLE).toContain("const legeAb = (a: Absage) =>");
  });
});

describe("Die Nachbildung des Servers", () => {
  it("liest den Stand frisch, bevor sie eine Datei ablegt", () => {
    /* Sonst ueberschreibt jede von drei gleichzeitigen Dateien die anderen. */
    expect(MOCK).toContain("const jetzt = lade();");
    expect(MOCK).toContain("speichere({ ...jetzt, belege: [...jetzt.belege, entwurf], upload });");
  });
});
