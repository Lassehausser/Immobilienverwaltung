import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { vertragOhneBlick } from "../pruefbildschirm";
import type { Vertragsvorschlag } from "@/app/anbindung";

/* ===========================================================================
   Issue #495 (ADR 0227): das Archiv der Mieterhoehungsschreiben und
   frueheren Vertraege, Zurueckholen, und die Meldung nach dem "Fertig".
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");

describe("Archiv", () => {
  const liste = lies("../archivliste.tsx");
  const seite = lies("../../app/(anwendung)/dokumente/page.tsx");
  it("zeigt den Satz des Servers und nie \"abgelegt\" fuer die Software", () => {
    expect(liste).toContain("{e.archivsatz}");
    expect(liste.replace(/\/\*[\s\S]*?\*\//g, "")).not.toMatch(/abgelegt/);
  });
  it("gruppiert nach Dokumentgruppe und holt zurueck", () => {
    expect(liste).toContain("e.dokumentgruppe === g");
    expect(liste).toContain("api().zurueckholen(e.beleg_id)");
  });
  it("der Schalter erscheint nur, wenn etwas im Archiv liegt", () => {
    expect(seite).toContain('...(archiv.length > 0 ? [{ wert: "archiv" as Schalter, text: "Archiv", n: archiv.length }] : [])');
  });
});

describe("Zurueckgeholter Vertrag", () => {
  it("wird nie ohne Pruefbildschirm uebernommen", () => {
    expect(vertragOhneBlick({ zurueckgeholt: true, uebernahme: "nicht_uebernommen" } as unknown as Vertragsvorschlag, [])).toBeNull();
  });
});

describe("Fertig der Vertragspruefung", () => {
  it("fragt einmal nach der Einordnung, wenn alles uebernommen ist", () => {
    const seite = lies("../../app/einrichtung/upload/mietvertraege/pruefen/page.tsx");
    expect(seite).toContain("api().schreibenEinordnen()");
    expect(seite).toContain("{!alleUebernommen && inSitzung.length > 0 ? (");
  });
});
