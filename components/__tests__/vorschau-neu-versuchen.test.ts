import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { istServerfehler, mitEinemStillenVersuch, STILL_WARTEN_MS } from "../still-neu-versuchen";

/* ===========================================================================
   Issue #944, Lauf vom 2026-10-08 (Befund B3): die Vorschau links auf dem
   Pruefbildschirm blieb nach einem Serverfehler auf "Die Seite ist nicht zu
   holen" stehen. Jetzt: einmal still neu versuchen, scheitert auch das,
   steht "Erneut laden" im Kasten.
   =========================================================================== */

/* Ein Fehler in der Form, die app/anbindung/http.ts wirft. */
const fehler = (code: string) => Object.assign(new Error(code), { code });

/* Antworten der Reihe nach; zaehlt, wie oft gefragt wurde. */
function abruf(antworten: Array<"ok" | Error>) {
  let n = 0;
  const holen = () => {
    const a = antworten[n++];
    if (a === undefined) throw new Error("mehr Abrufe als erwartet");
    return a === "ok" ? Promise.resolve("blatt") : Promise.reject(a);
  };
  return { holen, anzahl: () => n };
}

function wartenMerken() {
  const gewartet: number[] = [];
  return { gewartet, warten: (ms: number) => (gewartet.push(ms), Promise.resolve()) };
}

describe("Vorschau versucht es nach einem Serverfehler noch einmal", () => {
  it("ein Serverfehler wird einmal still wiederholt, nach 1 bis 2 Sekunden", async () => {
    const a = abruf([fehler("serverfehler"), "ok"]);
    const w = wartenMerken();
    await expect(mitEinemStillenVersuch(a.holen, w.warten)).resolves.toBe("blatt");
    expect(a.anzahl()).toBe(2);
    expect(w.gewartet).toEqual([STILL_WARTEN_MS]);
    expect(STILL_WARTEN_MS).toBeGreaterThanOrEqual(1000);
    expect(STILL_WARTEN_MS).toBeLessThanOrEqual(2000);
  });

  it("ein Netzfehler und ein 5xx ohne Code werden ebenso wiederholt", async () => {
    for (const f of [fehler("netz_nicht_erreichbar"), fehler("http_502")]) {
      const a = abruf([f, "ok"]);
      await expect(mitEinemStillenVersuch(a.holen, wartenMerken().warten)).resolves.toBe("blatt");
      expect(a.anzahl()).toBe(2);
    }
  });

  it("scheitert auch der zweite Versuch, kommt der Fehler an, und es bleibt bei zwei Abrufen", async () => {
    const zweiter = fehler("serverfehler");
    const a = abruf([fehler("serverfehler"), zweiter]);
    const w = wartenMerken();
    await expect(mitEinemStillenVersuch(a.holen, w.warten)).rejects.toBe(zweiter);
    expect(a.anzahl()).toBe(2);
    expect(w.gewartet).toHaveLength(1);
  });

  it("eine Absage mit eigenem Code wird nicht wiederholt", async () => {
    const a = abruf([fehler("nicht_gefunden")]);
    const w = wartenMerken();
    await expect(mitEinemStillenVersuch(a.holen, w.warten)).rejects.toMatchObject({ code: "nicht_gefunden" });
    expect(a.anzahl()).toBe(1);
    expect(w.gewartet).toHaveLength(0);
  });

  it("Darf nicht: nach dem Verlassen der Seite geht der zweite Versuch noch hinaus", async () => {
    /* Weg, bevor der erste Abruf scheitert: kein Warten, kein zweiter Abruf. */
    const erster = fehler("serverfehler");
    const a = abruf([erster]);
    const w = wartenMerken();
    await expect(mitEinemStillenVersuch(a.holen, w.warten, () => true)).rejects.toBe(erster);
    expect(a.anzahl()).toBe(1);
    expect(w.gewartet).toHaveLength(0);

    /* Weg waehrend des Wartens: ebenfalls kein zweiter Abruf. */
    let weg = false;
    const b2 = abruf([fehler("serverfehler")]);
    const warten = () => { weg = true; return Promise.resolve(); };
    await expect(mitEinemStillenVersuch(b2.holen, warten, () => weg)).rejects.toMatchObject({ code: "serverfehler" });
    expect(b2.anzahl()).toBe(1);
  });

  it("ordnet die Codes der Anbindung richtig ein", () => {
    expect(istServerfehler(fehler("serverfehler"))).toBe(true);
    expect(istServerfehler(fehler("http_500"))).toBe(true);
    expect(istServerfehler(fehler("netz_nicht_erreichbar"))).toBe(true);
    expect(istServerfehler(new TypeError("kaputt"))).toBe(true);
    expect(istServerfehler(fehler("http_404"))).toBe(false);
    expect(istServerfehler(fehler("kein_zugriff"))).toBe(false);
  });
});

const b = readFileSync(new URL("../blattpruefer.tsx", import.meta.url), "utf8");

describe("Fehlerkasten der Vorschau", () => {
  it("useBlatt holt ueber den stillen zweiten Versuch", () => {
    expect(b).toContain("mitEinemStillenVersuch(() => blattHolen(belegId), warten, () => !aktivEffekt)");
  });

  it("der Kasten traegt den Knopf „Erneut laden“", () => {
    const kasten = b.slice(b.indexOf('titel="Die Seite ist nicht zu holen"'));
    const bisEnde = kasten.slice(0, kasten.indexOf("</Hinweis>"));
    expect(bisEnde).toContain("onClick={erneutLaden}");
    expect(bisEnde).toContain("Erneut laden");
  });

  it("der Knopf fragt das Blatt neu an und nimmt den alten Fehler weg", () => {
    expect(b).toMatch(/function erneutLaden\(\) \{[^}]*onNeuLaden\?\.\(\);/);
    expect(b).toMatch(/neuLaden: \(\) => \{\s*setBlattfehler\(null\);\s*setVersuch\(\(v\) => v \+ 1\);/);
  });
});
