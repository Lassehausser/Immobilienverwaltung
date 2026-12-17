import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* ===========================================================================
   #1448: Layout bei schmalen Fenstern. Bis 1024px steht die Navigation als
   Kopfzeile mit Menue wie am Handy; Raster richten sich nach dem Platz statt
   nach der Fensterbreite, und die Schnellknoepfe der Zentrale brechen ihren
   Text nicht um.
   =========================================================================== */

const lies = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const nav = lies("../hauptnavigation.tsx");
const css = lies("../../app/globals.css");

describe("Leiste bis Desktop-Breite wie am Handy (#1448)", () => {
  it("Kopfzeile, Abdunklung und Menue haengen an der Desktop-Grenze, nicht an Tablet", () => {
    expect(nav).not.toMatch(/(?<![\w-])tablet:|max-tablet:/);
    expect(nav).toContain('"desktop:hidden sticky top-0');
    expect(nav).toContain('"max-desktop:hidden fixed top-[var(--leiste-luft)]');
    expect(nav).toContain('window.matchMedia("(width >= 1024px)")');
  });

  it("Inhalt, Leseleiste und die Regeln fuer die eingeklappte Leiste folgen derselben Grenze", () => {
    expect(lies("../anwendungsrahmen.tsx")).toContain("desktop:ml-[var(--leiste-belegt)]");
    expect(lies("../leseleiste.tsx")).not.toContain("tablet:left-[var(--leiste-belegt)]");
    expect(css).not.toContain("@media (width >= 600px)");
    expect(css).toContain('@media (width >= 1024px) {\n  html[data-leiste="zu"] #hauptnavigation {');
    expect(css).toContain('@media (width >= 1024px) {\n  html[data-fokus="an"] #hauptnavigation {');
  });
});

describe("Raster nach Platz (#1448)", () => {
  it("Objektkarten und Filter der Abrechnungen", () => {
    expect(lies("../../app/(anwendung)/objekte/page.tsx")).toContain("grid-cols-[repeat(auto-fill,minmax(min(100%,17rem),1fr))]");
    expect(lies("../../app/(anwendung)/abrechnungen/page.tsx")).toContain("grid-cols-[repeat(auto-fit,minmax(min(100%,12rem),1fr))]");
  });

  it("die Schnellknoepfe der Zentrale brechen ihren Text nie um", () => {
    const start = lies("../start-uebersicht.tsx");
    const neu = start.slice(start.indexOf('aria-label="Neu erfassen"'), start.indexOf("</section>", start.indexOf('aria-label="Neu erfassen"')));
    expect(neu).toContain("flex flex-wrap gap-a3");
    expect(neu.match(/whitespace-nowrap"/g)?.length).toBe(3);
    /* Seit ADR 0457, Punkt 1: passen nicht alle drei in eine Zeile, steht
       „Rechnung hinzufügen“ allein oben, gemessen an der Reihe selbst. */
    expect(neu).toContain("@container");
    expect(neu).toContain('className="grow shrink-0 basis-full @2xl:basis-auto whitespace-nowrap"');
    expect(neu.match(/className="nicht-am-handy flex-\[1_0_auto\] whitespace-nowrap"/g)?.length).toBe(2);
  });
});
