import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { vertragOhneBlick } from "../pruefbildschirm";
import type { Objekt, Vertragsfeld, Vertragsvorschlag } from "@/app/anbindung";

/* ===========================================================================
   Issue #390 (ADR 0203, ADR 0206): wann ein Vertrag ohne Pruefbildschirm
   uebernommen wird, und was dann mitgeht.
   =========================================================================== */

const stelle = { seite: 1, beleg_id: "v1", kasten: { x: 0, y: 0, b: 1, h: 1 }, sicherheit: 0.99, woerter: 1, text: "x", art: "text" };
const klar = (wert: string | number): Vertragsfeld =>
  ({ wert, sicherheit: 0.99, verankert: true, fehlt: null, rechnerisch: null, fundstelle: stelle } as unknown as Vertragsfeld);
const schwach = (wert: string | number): Vertragsfeld =>
  ({ wert, sicherheit: 0.5, verankert: true, fehlt: null, rechnerisch: null, fundstelle: { ...stelle, sicherheit: 0.5 } } as unknown as Vertragsfeld);

const haus = { id: "o1", strasse: "Musterstraße", hausnummer: "12a", plz: "76133", ort: "Karlsruhe", einheiten: [] } as unknown as Objekt;

function vorschlag(teil: Partial<Vertragsvorschlag> = {}, felder: Record<string, Vertragsfeld> = {}): Vertragsvorschlag {
  return {
    beleg_id: "v1",
    seitenzahl: 3,
    objekt_id: null,
    objekt_vorschlag: { objekt_id: "o1", grund: "strasse_hausnummer_und_plz", ungefaehr: false, satz: "" },
    einheit_vorschlag: null,
    mietanpassungen: [],
    uebernahme: "nicht_uebernommen",
    felder: {
      beginn: klar("2019-10-01"),
      mieter_vorname: klar("Maria"),
      mieter_nachname: klar("Schulz"),
      einheit_bezeichnung: klar("Erdgeschoss links"),
      // Seit #937 ohne Vorwahl: eine neue Einheit braucht die gelesene Nutzung.
      nutzungsart: klar("wohnen"),
      kaltmiete_cent: klar(62000),
      ...felder,
    },
    befunde: [],
    konfidenz: 0.9,
    ist_mietvertrag: true,
    ...teil,
  } as unknown as Vertragsvorschlag;
}

describe("Ohne Pruefbildschirm", () => {
  it("ein klar gelesener Vertrag an ein vorgeschlagenes Objekt, mit angesehen: false", () => {
    const e = vertragOhneBlick(vorschlag(), [haus]);
    expect(e).not.toBeNull();
    expect(e!.angesehen).toBe(false);
    expect(e!.objekt_id).toBe("o1");
    expect(e!.objekt).toBeNull();
    expect(e!.einheit?.bezeichnung).toBe("Erdgeschoss links");
    expect(e!.mietverhaeltnis.beginn).toBe("2019-10-01");
    expect(e!.mietverhaeltnis.kaltmieten).toEqual([{ gueltig_ab: "2019-10-01", betrag_cent: 62000 }]);
  });

  it("nicht bei einem neuen Objekt - dort fragt nur der Bildschirm nach der Eigentuemergemeinschaft", () => {
    expect(vertragOhneBlick(vorschlag({ objekt_vorschlag: null }), [])).toBeNull();
  });

  it("nicht, wenn ein Pflichtfeld schwach gelesen ist", () => {
    expect(vertragOhneBlick(vorschlag({}, { beginn: schwach("2019-10-01") }), [haus])).toBeNull();
  });

  it("nicht mit Mieterhoehungen, nicht in Mark, nicht schon uebernommen", () => {
    expect(vertragOhneBlick(vorschlag({ mietanpassungen: [{}] } as unknown as Partial<Vertragsvorschlag>), [haus])).toBeNull();
    expect(vertragOhneBlick(vorschlag({}, { waehrung: klar("DM") }), [haus])).toBeNull();
    expect(vertragOhneBlick(vorschlag({ uebernahme: "ungeprueft" }), [haus])).toBeNull();
  });

  it("nicht, wenn sich beim Zusammenlegen ein Ende aendert", () => {
    const einheit = { einheit_id: "e1", satz: "", zusammenlegung: { art: "anhaengen", aendert: true, satz: "" } };
    expect(vertragOhneBlick(vorschlag({ einheit_vorschlag: einheit } as unknown as Partial<Vertragsvorschlag>), [haus])).toBeNull();
  });

  it("nicht, wenn eine weitere Person keinen Vornamen hat", () => {
    const mieter = [
      { rolle: "hauptmieter", vorname: "Maria", nachname: "Schulz", sicherheit: 0.99, verankert: true, fundstelle: null },
      { rolle: "mitmieter", vorname: null, nachname: "Schulz", sicherheit: 0.99, verankert: true, fundstelle: null },
    ];
    expect(vertragOhneBlick(vorschlag({ mieter } as unknown as Partial<Vertragsvorschlag>), [haus])).toBeNull();
  });
});

describe("An der Quelle", () => {
  const seite = readFileSync(new URL("../../app/einrichtung/upload/mietvertraege/pruefen/page.tsx", import.meta.url), "utf8");
  const pruef = readFileSync(new URL("../pruefbildschirm.tsx", import.meta.url), "utf8");
  it("die Seite uebernimmt von selbst, und jeden Vertrag hoechstens einmal", () => {
    expect(seite).toContain("vertragOhneBlick(v, objekte)");
    expect(seite).toContain("versucht.current.add(b.id);");
  });
  it("ein ungepruefter Vertrag wird bestaetigt, nie neu uebernommen", () => {
    expect(pruef).toContain("await api().uebernahmeBestaetigen(beleg.id);");
    expect(pruef).toContain("const leseansicht = beleg.vom_nutzer_geprueft || beleg.frueherer_vertrag || ungeprueft");
    expect(pruef).toContain("{leseansicht ? (");
  });
});
