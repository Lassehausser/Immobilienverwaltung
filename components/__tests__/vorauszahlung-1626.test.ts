import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/* #1626, ADR 0488: „Eingetragene behalten“ haelt der Server. Die Seite
   schickt es ab, nimmt es mit „Zurück“ zurueck und merkt es sich nicht
   mehr selbst im Tab. */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");

describe("Eingetragene Vorauszahlung behalten (#1626)", () => {
  it("die Anbindung schickt die Art vorauszahlung_behalten an die Prüfung", () => {
    const http = lies("../../app/anbindung/http.ts");
    expect(http).toContain('koerper: { art: "vorauszahlung_behalten", schluessel: mietverhaeltnisId, bestaetigt: behalten },');
    expect(lies("../../app/anbindung/client.ts")).toContain("abrechnungVorauszahlungBehalten(abrechnungId: string, mietverhaeltnisId: string, behalten: boolean): Promise<Pruefung>;");
    expect(lies("../../app/anbindung/index.ts")).toContain('"abrechnungVorauszahlungBehalten",');
    expect(lies("../../app/anbindung/mock.ts")).toContain("async abrechnungVorauszahlungBehalten(");
  });

  it("die Kostenfragen speichern behalten und nehmen es mit „Zurück“ zurück", () => {
    const k = lies("../kostenfragen.tsx");
    expect(k).toContain("await api().abrechnungVorauszahlungBehalten(abrechnungId, mietverhaeltnisId, behalten)");
    expect(k).toContain("onBehalten={vorauszahlungBehalten}");
    expect(k).toContain("onBehalten(karte.mv.id, true);");
    expect(k).toContain('if (antworten[stelle - 1] === "behalten" && vorige?.art === "vorauszahlung") onBehalten(vorige.mv.id, false);');
  });

  it("die Seite merkt sich behalten nicht mehr selbst, die Frage kommt allein vom Server", () => {
    const k = lies("../kostenfragen.tsx");
    expect(k).toContain('...vorauszahlungen.map((m) => ({ art: "vorauszahlung" as const, mv: m })),');
    expect(k).not.toMatch(/onMerken\([^)]*"behalten"\)/);
    expect(k).toContain('beantwortet: [string, "hochgeladen"][];');
  });
});
