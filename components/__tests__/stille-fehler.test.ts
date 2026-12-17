import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import bestand from "./stille-fehler-bestand.json";

/* ===========================================================================
   Kein Fehler wird still verschluckt, ohne dass dasteht, warum (Nico,
   2026-11-10).

   Gezaehlt wird `.catch(() => {})`, `.catch(() => null)`, `.catch(() =>
   undefined)` und `.catch(() => [])` unter components/ und app/ (ohne
   app/api/ und app/anbindung/). So ein Fehler zeigt dem Vermieter nichts.
   Bis zum 2026-11-10 stand deshalb beim Lesen „Kein Mietvertrag unter den
   Unterlagen“, wenn der Server nur nicht geantwortet hatte, und gegen einen
   ausgefallenen Server wurde ohne Ende gewartet.

   Erlaubt ist eine stille Stelle mit Begruendung als Kommentar zwischen
   den geschweiften Klammern, etwa „Dann ohne Liste.“. Die zaehlt nicht.

   Der Bestand vom 2026-11-10 steht in `stille-fehler-bestand.json` und darf
   bleiben. Eine Datei darf nicht mehr stille Stellen bekommen als dort
   steht. Wird es weniger, zieht der Test es nicht selbst nach: die Zahl in
   der Datei von Hand senken.
   =========================================================================== */

const WURZEL = join(__dirname, "..", "..");
const STILL = /\.catch\(\(\) => (\{\}|null|undefined|\[\](?: as [A-Za-z<>[\]]+)?)\)/g;

function dateien(ordner: string): string[] {
  const raus: string[] = [];
  for (const name of readdirSync(ordner)) {
    const pfad = join(ordner, name);
    const rel = relative(WURZEL, pfad);
    if (statSync(pfad).isDirectory()) {
      if (name === "__tests__" || name === "node_modules" || rel === join("app", "api") || rel === join("app", "anbindung")) continue;
      raus.push(...dateien(pfad));
    } else if (/\.tsx?$/.test(name)) raus.push(rel);
  }
  return raus;
}

export function stilleStellen(): Record<string, number> {
  const zahl: Record<string, number> = {};
  for (const datei of [...dateien(join(WURZEL, "components")), ...dateien(join(WURZEL, "app"))]) {
    const n = (readFileSync(join(WURZEL, datei), "utf8").match(STILL) ?? []).length;
    if (n > 0) zahl[datei.split("\\").join("/")] = n;
  }
  return zahl;
}

describe("stille Fehler", () => {
  it("keine Datei bekommt eine stille Stelle ohne Begruendung dazu", () => {
    const erlaubt = bestand as Record<string, number>;
    const zuViel = Object.entries(stilleStellen())
      .filter(([datei, n]) => n > (erlaubt[datei] ?? 0))
      .map(([datei, n]) => `${datei}: ${n} statt hoechstens ${erlaubt[datei] ?? 0}`);
    expect(zuViel, "Den Fehler zeigen oder im Kommentar sagen, warum er still bleiben darf").toEqual([]);
  });

  it("erkennt eine stille Stelle, nicht aber eine begruendete", () => {
    expect("x.catch(() => {})".match(STILL)).toHaveLength(1);
    expect("x.catch(() => [] as Beleg[])".match(STILL)).toHaveLength(1);
    expect("x.catch(() => { /* Dann ohne Liste. */ })".match(STILL)).toBeNull();
  });
});
