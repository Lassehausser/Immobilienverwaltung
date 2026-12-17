/* „Heute" ist der Kalendertag nach Ortszeit, nicht nach UTC (Gesamtprüfung
   2026-10-19). Zwischen Mitternacht und 1:00/2:00 deutscher Zeit ist UTC
   noch beim Vortag; vorbelegte Daten und die „heute geltende Stufe" waren
   dann einen Tag zu früh.

   Die Zeitzone wird hier fest gesetzt und danach zurückgestellt: die Gruppe
   „rein" läuft ohne Isolation in einem Prozess. */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { heuteOrtszeit } from "@/app/tagesgruss";

const vorher = process.env.TZ;

beforeAll(() => {
  process.env.TZ = "Europe/Berlin";
});
afterEach(() => {
  vi.useRealTimers();
});
afterAll(() => {
  if (vorher === undefined) delete process.env.TZ;
  else process.env.TZ = vorher;
});

describe("heuteOrtszeit", () => {
  it("ist um 0:30 Berliner Zeit schon der neue Tag, auch wenn UTC noch beim Vortag ist", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-10-20T22:30:00Z"));
    expect(new Date().toISOString().slice(0, 10)).toBe("2026-10-20");
    expect(heuteOrtszeit()).toBe("2026-10-21");
  });

  it("gilt auch in der Winterzeit (UTC+1)", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-31T23:15:00Z"));
    expect(heuteOrtszeit()).toBe("2027-01-01");
  });

  it("nimmt einen übergebenen Zeitpunkt", () => {
    expect(heuteOrtszeit(new Date("2026-03-01T12:00:00Z"))).toBe("2026-03-01");
  });
});

/* Wache: in der Oberfläche bildet keine Seite „heute" mehr aus UTC.
   Ausgenommen ist der Mock (app/anbindung/mock.ts): er spielt den Server nach,
   und der rechnet heute in UTC. */
describe("keine UTC-Tage in der Oberfläche", () => {
  const MUSTER = "new Date().toISOString().slice(0, 10)";
  const AUSGENOMMEN = new Set([join("app", "anbindung", "mock.ts")]);

  function dateien(ordner: string): string[] {
    return readdirSync(ordner).flatMap((name) => {
      const pfad = join(ordner, name);
      if (statSync(pfad).isDirectory()) {
        return name === "api" || name === "__tests__" || name === "node_modules" ? [] : dateien(pfad);
      }
      return /\.tsx?$/.test(name) ? [pfad] : [];
    });
  }

  it(`kein ${MUSTER} unter app/ und components/`, () => {
    const treffer = [...dateien("app"), ...dateien("components")]
      .filter((p) => !AUSGENOMMEN.has(p))
      .filter((p) => readFileSync(p, "utf8").includes(MUSTER));
    expect(treffer).toEqual([]);
  });
});
