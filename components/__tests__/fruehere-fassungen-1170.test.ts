import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* #1170: alte Fassungen deutlich abgesetzt, nie nur mit Nummer benannt. */
describe("Frühere Fassungen im Abschluss", () => {
  const q = readFileSync(new URL("../abrechnung-an-mieter.tsx", import.meta.url), "utf8");
  it("eingeklappt, mit Datum, eigener Knopf", () => {
    expect(q).toContain("Frühere Fassungen ({abgeloest.length})");
    expect(q).toContain('"Alte Fassung ansehen"');
    expect(q).not.toMatch(/Fassung \{f\.fassung\}|Fassung \$\{geltend\.fassung\}/);
  });
  it("stehen unter dem PDF neben „Berichtigte Abrechnung erstellen“, nicht unter der Zeile (2026-11-05)", () => {
    const pdf = q.indexOf("<iframe");
    expect(q.indexOf("Frühere Fassungen ({abgeloest.length})")).toBeGreaterThan(pdf);
    expect(q.indexOf("Etwas falsch?")).toBeGreaterThan(pdf);
    expect(q).not.toContain("Abgeloeste Fassungen, zum Ansehen");
  });
  it("unter einer freigegebenen steht kein „Freigegeben am …“ mehr (2026-11-05)", () => {
    expect(q).not.toContain("`Freigegeben am ${");
    expect(q).not.toContain("Versand nicht eingetragen");
    /* Auch kein „Entwurf vom …, nicht freigegeben“ (Nico, 2026-11-05). */
    expect(q).not.toContain(", nicht freigegeben`");
  });
  it("die geöffnete alte Fassung sagt, dass sie abgelöst ist", () => {
    expect(q).toContain('titel="Abgelöst, gilt nicht mehr"');
    /* Seit dem 2026-11-05 als eigene Zeile mit „Ansehen“ unter dem Entwurf. */
    expect(q).toContain("Es gilt die Abrechnung vom {freigegebenAm(geltend)}");
    /* Der Satz ist selbst der Verweis, ohne „· Ansehen“ (2026-11-05). */
    expect(q).not.toContain('{freigegebenAm(geltend)} ·{" "}');
  });
});

/* #1153, Punkt 2 (ADR 0383): eine Rechnung ohne Datei entsteht beim Übernehmen. */
describe("Rechnung ohne Datei", () => {
  const http = readFileSync(new URL("../../app/anbindung/http.ts", import.meta.url), "utf8");
  const maske = readFileSync(new URL("../rechnungsmaske.tsx", import.meta.url), "utf8");
  it("geht an belegOhneDatei mit der Kennung aus der Maske", () => {
    expect(http).toContain("pfad(ZUGANG.belegOhneDatei, {})");
    expect(http).toContain("beleg_id: optionen.neueKennung");
    expect(http).not.toContain("Ein Beleg entsteht durch das Hochladen einer Datei, nicht durch Speichern.");
    // Seit #1195 mit Setter: wiederhergestellt geht dieselbe Kennung mit.
    expect(maske).toContain("const [neueKennung, setNeueKennung] = useState(() => (neu ? kennungErzeugen() : \"\"));");
  });
});

describe("Kennung der Rechnung ohne Datei", () => {
  it("hat die Form einer uuid, auch ohne randomUUID", async () => {
    const { kennungErzeugen } = await import("../rechnungsmaske");
    const form = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
    expect(kennungErzeugen()).toMatch(form);
    const echt = crypto.randomUUID;
    try {
      (crypto as { randomUUID?: unknown }).randomUUID = undefined;
      expect(kennungErzeugen()).toMatch(form);
    } finally {
      (crypto as { randomUUID?: unknown }).randomUUID = echt;
    }
  });
});
