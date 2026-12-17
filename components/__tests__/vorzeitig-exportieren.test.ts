import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* ===========================================================================
   Issue #964 (Lasse, 2026-10-10): Laeuft der Abrechnungszeitraum noch,
   fragt die Freigabe des PDF nach, bevor ein Dokument an den Mieter
   entsteht. Erzeugen und ansehen gehen ohne Frage; der Server sperrt nichts.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");
const mieter = lies("../abrechnung-an-mieter.tsx");
const abschluss = lies("../../app/(anwendung)/abrechnungen/[id]/(lauf)/abschluss/page.tsx");

describe("Vorzeitig exportieren", () => {
  it("die Freigabe fragt nur bei laufendem Zeitraum", () => {
    expect(mieter).toContain("if (zeitraumLaeuft) setVorzeitigFragt(true);\n    else void freigeben();");
    expect(mieter).toContain("onClick={freigebenGefragt}");
  });
  it("mit Lasses Wortlaut und den zwei Knöpfen, Fokus auf „Nein, warten“", () => {
    expect(mieter).toContain('titel="Das Abrechnungsjahr läuft noch"');
    expect(mieter).toContain('jaText="Ja, Abrechnung exportieren"');
    expect(mieter).toContain('zurueckText="Nein, warten"');
    expect(mieter).toContain("fokusAufZurueck");
  });
  it("ob der Zeitraum läuft, sagt der Server", () => {
    expect(abschluss).toContain("setZeitraumLaeuft(!x.zeitraum_beendet)");
    expect(abschluss).toContain("zeitraumLaeuft={zeitraumLaeuft}");
  });
  /* Die Rueckfrage vor dem Uebernehmen ist mit ADR 0477 entfallen (#1606);
     der Baustein hat seither keinen eigenen Satz, jeder Aufrufer nennt ihn. */
  it("der Baustein hat keinen Satz aus dem Übernehmen mehr", () => {
    const r = lies("../rueckfrage.tsx");
    expect(r).not.toContain('titel = "Sind alle Angaben richtig?"');
    expect(r).toContain("titel: string;");
  });
});
