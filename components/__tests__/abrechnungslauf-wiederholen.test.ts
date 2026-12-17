import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* Gesamtpruefung vom 2026-10-19: im Abrechnungslauf stand bei einem
   Ladefehler nur die Meldung, ohne "Wiederholen". Muster wie in
   app/einrichtung/objekt/page.tsx. */
const lies = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const rahmen = lies("../../app/(anwendung)/abrechnungen/[id]/(lauf)/layout.tsx");
const abschluss = lies("../../app/(anwendung)/abrechnungen/[id]/(lauf)/abschluss/page.tsx");

/** Der Hinweis mit diesem Titel, bis zu seinem Ende. */
function hinweis(q: string, titel: string): string {
  const anfang = q.indexOf(`titel="${titel}"`);
  expect(anfang, titel).toBeGreaterThan(-1);
  return q.slice(anfang, q.indexOf("</Hinweis>", anfang));
}

describe("Abrechnungslauf: Wiederholen nach einem Ladefehler", () => {
  it("der Rahmen trennt den Ladefehler vom Fehler beim Weiterschalten", () => {
    expect(rahmen).toContain('setLadefehler(e instanceof ApiFehler ? e.message : "Die Abrechnung konnte nicht geladen werden.");');
    expect(rahmen).not.toContain('setFehler(e instanceof ApiFehler ? e.message : "Die Abrechnung konnte nicht geladen werden.");');
    expect(rahmen).toContain("}, [id, pfad, ladeversuch]);");
    expect(hinweis(rahmen, "Abrechnung nicht geladen")).toContain(
      "onClick={() => { setLadefehler(null); setLadeversuch((n) => n + 1); }}",
    );
  });

  it("der Abschluss laedt neu", () => {
    expect(abschluss).toContain("}, [id, ladeversuch]);");
    const h = hinweis(abschluss, "Abschluss nicht geladen");
    expect(h).toContain("onClick={() => { setFehler(null); setLadeversuch((n) => n + 1); }}");
    expect(h).toContain("Wiederholen");
  });

  /* Die Einnahmen stehen seit dem 2026-11-05 nicht mehr im Abschluss (Nico). */
  it("keine Einnahmen mehr im Abschluss", () => {
    expect(abschluss).not.toContain('titel="Einnahmen im Zeitraum"');
    expect(abschluss).not.toContain("abrechnungEinnahmenLaden");
  });

  it("die Liste der Abrechnungen an die Mieter laedt neu", () => {
    expect(hinweis(abschluss, "Nicht geladen")).toContain("onClick={() => { void fassungenLaden(); }}");
  });

});
