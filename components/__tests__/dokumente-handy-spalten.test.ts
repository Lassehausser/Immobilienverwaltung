import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { AppRouterContext, type AppRouterInstance } from "next/dist/shared/lib/app-router-context.shared-runtime";

import { Datentabelle, type Spalte } from "../datentabelle";

/* ===========================================================================
   Am Handy nur Name und Stand (Gesamtpruefung 2026-10-19, von Nico
   freigegeben). Bei 390px war die Dokumententabelle 934px breit und liess
   sich seitlich wischen, ohne dass etwas darauf hinwies.
   =========================================================================== */

type Z = { id: string };
const spalten: Spalte<Z>[] = [
  { schluessel: "datum", kopf: "Datum", breit: true, zelle: () => "1.1." },
  { schluessel: "name", kopf: "Name", zelle: () => "Rechnung" },
  { schluessel: "art", kopf: "Art", breit: true, zelle: () => "Kosten" },
  { schluessel: "stand", kopf: "Stand", zelle: () => "gelesen" },
];

/* Ein Router aus dem Kontext statt eines ersetzten Moduls: so bleibt die
   Datei in der Gruppe `rein`. */
const router = { push: () => {}, replace: () => {}, refresh: () => {}, back: () => {}, forward: () => {}, prefetch: () => {} } as unknown as AppRouterInstance;
const tabelle = createElement(Datentabelle<Z>, {
  beschriftung: "Probe",
  spalten,
  zeilen: [{ id: "a" }],
  schluessel: (z) => z.id,
  strich: () => "erfolg" as const,
  leer: "leer",
});
const html = renderToStaticMarkup(createElement(AppRouterContext.Provider, { value: router }, tabelle));

const zellen = (tag: "th" | "td") => [...html.matchAll(new RegExp(`<${tag}[^>]*class="([^"]*)"`, "g"))].map((m) => m[1]);

describe("Datentabelle, Spalten mit `breit`", () => {
  it("blendet Kopf und Zellen gleich aus", () => {
    for (const tag of ["th", "td"] as const) {
      const k = zellen(tag);
      expect(k).toHaveLength(4);
      expect(k[0]).toContain("hidden tablet:table-cell");
      expect(k[1]).not.toContain("hidden");
      expect(k[2]).toContain("hidden tablet:table-cell");
      expect(k[3]).not.toContain("hidden");
    }
  });

  it("legt den Statusstrich am Handy auf die erste sichtbare Spalte", () => {
    const [erste, zweite] = zellen("td");
    expect(erste).toContain("tablet:border-l-[3px]");
    expect(erste).not.toMatch(/(^| )border-l-\[3px\]/);
    expect(zweite).toContain("border-l-[3px] tablet:border-l-0");
  });
});

describe("/dokumente", () => {
  const quelle = readFileSync(new URL("../../app/(anwendung)/dokumente/page.tsx", import.meta.url), "utf8");
  const zeilenMit = (schluessel: string) =>
    [...quelle.matchAll(new RegExp(`schluessel: "${schluessel}"[\\s\\S]{0,120}`, "g"))].map((m) => m[0]);

  it("zeigt am Handy nur Name und Stand", () => {
    for (const s of ["datum", "objekt", "kostenarten", "bezahlt", "betrag", "art"]) {
      for (const z of zeilenMit(s)) expect(z, s).toMatch(/breit: true/);
    }
    for (const s of ["lieferant", "name", "status", "stand"]) {
      for (const z of zeilenMit(s)) expect(z.split("zelle")[0], s).not.toMatch(/breit/);
    }
  });
});
