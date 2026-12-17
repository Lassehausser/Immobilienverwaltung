import { describe, expect, it } from "vitest";
import { readFileSync, existsSync } from "node:fs";

/* ===========================================================================
   Issue #579, Schritt 1 nach ADR 0292: der Lesevorgang ueber den Seiten der
   Anwendung, kein Sprung nach dem Hochladen, die Liste "Gelesen, zu prüfen",
   und der Rechnungsstapel ist weg.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");

describe("Lesevorgang in der Anwendung", () => {
  it("wohnt im Layout der Anwendung, mit Leiste", () => {
    const layout = lies("../../app/(anwendung)/layout.tsx");
    expect(layout).toContain("<Leseprovider>");
    /* Seit #1036 ueber dem Inhalt, neben der Seitenleiste. */
    expect(layout).toContain("<Leseleiste mitSeitenleiste />");
  });
  it("liest ohne Station, ohne abzuschicken", () => {
    const lesen = lies("../lesevorgang.tsx");
    /* Seit #1035: PDFs lesen nebeneinander, bis zu vier. */
    /* Seit ADR 0362, Punkt 1 auch Fotos. */
    expect(lesen).toContain('const lies = useCallback((belegIds: string[], art?: { pdf?: boolean; name?: string }) => einreihen("rechnung", belegIds, true, art?.name, true), [einreihen]);');
    expect(lesen).toContain("export const GLEICHZEITIG_PDF = 4;");
  });
});

describe("Rechnungen hochladen", () => {
  const seite = lies("../rechnungsmaske.tsx");
  it("springt nicht und verschluckt keinen Lesefehler", () => {
    expect(seite).toContain('lies([angenommen.beleg_id], { pdf: datei.name.toLowerCase().endsWith(".pdf"), name: datei.name });');
    expect(seite).not.toContain("router.push(`/belege/${encodeURIComponent(angenommen.beleg_id)}`)");
    expect(seite).not.toContain("await api().belegAuslesen(angenommen.beleg_id);");
  });
  it("zeigt darunter, was offen ist", () => {
    expect(seite).toContain("<OffeneRechnungen />");
    /* Seit ADR 0315 (#845) ohne die ohne Klick uebernommenen. */
    expect(lies("../offene-rechnungen.tsx")).toContain('bs.filter((b) => b.kostenbeleg && !b.vom_nutzer_geprueft && b.uebernahme !== "ungeprueft")');
  });
  it("der Rechnungsstapel ist weg", () => {
    expect(existsSync(new URL("../rechnungsstapel.tsx", import.meta.url))).toBe(false);
    expect(seite).not.toContain("Stapelleiste");
  });
});
