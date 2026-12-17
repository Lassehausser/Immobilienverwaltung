import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { anfangsformular } from "../abrechnungspruefung";
import { bestaetigungen, briefVon } from "../vertragsanpassungen";

/* ===========================================================================
   Zweig 7 aus dem Plan vom 2026-10-28.
   #905: „Ab Briefdatum“ auf der Belegseite (ADR 0392 Punkt 7, ADR 0394
         Punkt 3), und die Schreiben unter dem Vertrag je Brief.
   #941: ein Schluessel, den die App nicht abbildet, wird nicht aus der
         Praxis vorbelegt; der Grund steht an der Wahl (ADR 0400).
   =========================================================================== */

const lies = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");

describe("Ab Briefdatum (#905)", () => {
  const q = lies("../anpassungspruefung.tsx");
  it("der Knopf nur bei „Seit wann?“ mit Briefdatum, das Datum klein darunter", () => {
    expect(q).toContain('vorschlag.ab_briefdatum && vorschlag.frage === "seit_wann" && vorschlag.schreiben_datum ? (');
    expect(q).toContain("{KNOPF_AB_BRIEFDATUM}");
    expect(q).toContain("{datum(vorschlag.schreiben_datum)}");
  });
  it("geht mit gilt_ab_briefdatum, solange das Datum das des Schreibens ist; Tippen nimmt es zurück", () => {
    expect(q).toContain("...(abBriefdatum && vorschlag.ab_briefdatum && giltAb.trim() === vorschlag.schreiben_datum ? { gilt_ab_briefdatum: true } : {}),");
    expect(q).toContain("setAbBriefdatum(false);");
  });
});

describe("Schreiben unter dem Vertrag je Brief (#905)", () => {
  const schreiben = (schreiben_id?: string) => ({ beleg_id: "d1", ...(schreiben_id ? { schreiben_id } : {}) }) as never;
  it("der Schlüssel ist der Brief, sonst die Datei", () => {
    expect(briefVon(schreiben("d1@b2"))).toBe("d1@b2");
    expect(briefVon(schreiben())).toBe("d1");
  });
  it("zwei Briefe derselben Datei gehen getrennt und mit schreiben_id", () => {
    const a = { ...(schreiben("d1@b1") as object), schreiben_datum: "2019-06-01" } as never;
    const b = { ...(schreiben("d1@b2") as object), schreiben_datum: "2010-01-01" } as never;
    const form = (an: boolean) => ({ an, gilt_ab: "2019-07-01", betraege: { kaltmiete_cent: "700,00" } }) as never;
    const liste = bestaetigungen([a, b], { "d1@b1": form(true), "d1@b2": form(false) });
    expect(liste).toHaveLength(1);
    expect(liste[0]).toMatchObject({ beleg_id: "d1", schreiben_id: "d1@b1", kaltmiete_neu_cent: 70000 });
  });
});

describe("Nicht abbildbarer Schlüssel (#941)", () => {
  const pos = (teil: Record<string, unknown>) => ({
    kostenart_code: "garage", kostenart_mehrdeutig: [], schluessel: null, ...teil,
  });
  const bekannt = { garage: { schluessel: "wohnflaeche" } } as never;
  it("ohne Kennung belegt die Praxis vor, mit Kennung nicht", () => {
    expect(anfangsformular({ positionen: [pos({})] } as never, bekannt)[0]!.schluessel).toBe("wohnflaeche");
    expect(anfangsformular({ positionen: [pos({ schluessel_kennung: "schluessel_noch_nicht_moeglich" })] } as never, bekannt)[0]!.schluessel).toBe("");
  });
  it("der Grund steht an der Wahl", () => {
    expect(lies("../abrechnungspruefung.tsx")).toContain(": p.schluessel_kennung && p.schluessel_warum ? p.schluessel_warum");
  });
});

describe("Ohne Blick je Brief (#905, Prüfung)", () => {
  it("ein „ja“ gilt dem Brief aus dem Schlüssel der Frage, mit schreiben_id", () => {
    const q = lies("../pruefbildschirm.tsx");
    expect(q).toContain("jaZu.some((s) => s.startsWith(`rueckfrage_erhoehung|${briefVon(a)}/`))");
    expect(q).toContain("...(a.schreiben_id ? { schreiben_id: a.schreiben_id } : {}),");
  });
});
