import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* ===========================================================================
   Issue #795, ADR 0314: der Doppelverdacht kommt mit der Liste und steht
   schon beim Oeffnen da, ein Kasten je Dokument; in der Sammelpruefung gibt
   es bei Verdacht keinen Ein-Klick-Knopf.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");

describe("Doppelverdacht beim Laden", () => {
  it("die Rechnung zeigt ihn beim Oeffnen, solange sie nicht geprueft ist", () => {
    expect(lies("../rechnungsmaske.tsx")).toContain("{geladen && beleg?.doppelverdacht && !beleg.vom_nutzer_geprueft ? (");
  });
  it("ein Kasten mit allen frueheren, und der Weg zum Entfernen", () => {
    const h = lies("../doppelverdacht-hinweis.tsx");
    expect(h).toContain("{verdacht.fruehere.map((d) => (");
    expect(h).toContain("api().belegEntfernen(belegId)");
    expect(h).toContain('art="neutral"');
  });
  it("in der Sammelpruefung kein Ein-Klick-Knopf bei Verdacht", () => {
    expect(lies("../../app/(anwendung)/belege/pruefen/page.tsx"))
      .toContain("{!auf && einKlickMoeglich(b, vorbelegungen[b.id]) ? (");
  });
  it("der Nachbau bildet ihn mit derselben Regel", () => {
    expect(lies("../../app/anbindung/mock.ts")).toContain("doppelverdachtJeDokument(alle");
  });
});
