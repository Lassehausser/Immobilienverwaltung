import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { anderesAbrechnungsjahr, anderesJahrSatz, tagesfeldSichtbar, type Zahlungsfrage } from "../zahlungsfrage";

/* #1191: Satz zum anderen Abrechnungsjahr, Tagesfeld nur wo nötig. */
const AJ_2025 = { von: "2025-08-01", bis: "2026-07-31" };
const AJ_2026 = { von: "2026-08-01", bis: "2027-07-31" };
const frage = {
  gestellt: true, monat: null, grenzmonat: false, eingeordnet_nach: "rechnungsdatum", zeitraum: AJ_2025, objekt_id: "haus",
  monate: [
    { monat: "2026-07", ...AJ_2025, grenzmonat: false },
    { monat: "2026-08", ...AJ_2026, grenzmonat: false },
  ],
  leistung: AJ_2025,
} as Zahlungsfrage;
const stand = (monat: string) => ({
  frage, objektId: "haus", monat, zahlungsdatum: "", rechnungsdatum: "2025-09-06", leistung: [],
  gespeichert: { monat: "", zahlungsdatum: "", rechnungsdatum: "2025-09-06", leistung: null, jahr: null }, jahr: null,
});

describe("Satz zum anderen Abrechnungsjahr (Sollwert 3)", () => {
  it("07/2026 kein Satz, 08/2026 ein Satz", () => {
    expect(anderesAbrechnungsjahr(stand("2026-07"))).toBeNull();
    const z = anderesAbrechnungsjahr(stand("2026-08"));
    expect(z).toEqual({ monat: AJ_2026, leistung: AJ_2025 });
    expect(anderesJahrSatz(z!)).toBe("Dieser Monat gehört zur Abrechnung 01.08.2026–31.07.2027, die Leistung zur Abrechnung 01.08.2025–31.07.2026.");
  });
  it("ohne Leistung oder anderes Objekt kein Satz", () => {
    expect(anderesAbrechnungsjahr({ ...stand("2026-08"), frage: { ...frage, leistung: null } })).toBeNull();
    expect(anderesAbrechnungsjahr({ ...stand("2026-08"), objektId: "anderes" })).toBeNull();
  });
});

describe("Tagesfeld (Sollwert 5)", () => {
  it("nur im Grenzmonat, mit gespeichertem oder eingetragenem Tag, oder ohne Monate", () => {
    expect(tagesfeldSichtbar({ mitMonaten: true, imGrenzmonat: false, gespeicherterTag: "", tag: "" })).toBe(false);
    expect(tagesfeldSichtbar({ mitMonaten: true, imGrenzmonat: true, gespeicherterTag: "", tag: "" })).toBe(true);
    expect(tagesfeldSichtbar({ mitMonaten: true, imGrenzmonat: false, gespeicherterTag: "2025-09-03", tag: "" })).toBe(true);
    expect(tagesfeldSichtbar({ mitMonaten: false, imGrenzmonat: false, gespeicherterTag: "", tag: "" })).toBe(true);
  });
  it("ein anderer Monat leert einen Tag in einem anderen Monat", () => {
    const q = readFileSync(new URL("../rechnungsmaske.tsx", import.meta.url), "utf8");
    expect(q).toContain('if (neuerMonat !== "" && zahlungsdatum !== "" && zahlungsdatum.slice(0, 7) !== neuerMonat) setZahlungsdatum("");');
    expect(q).toContain("api().belegEntwurfLesen(belegId, objektId)\n      .then((stand) => { if (aktiv) setFrageFuerWahl(stand.zahlungsfrage ?? null); })");
    expect(q).toContain("}, [neu, belegId, frageOhneObjekt, objektId]);");
  });
});
