import { describe, expect, it } from "vitest";
import {
  PFLICHTFELDER_MIETVERHAELTNIS,
  herkunftAusZeile,
  herkunftJeFeld,
  mietverhaeltnisKlar,
} from "../leseguete";
import { SCHWELLE_KLAR } from "../blattpruefer";
import type { Feldabgleich, Feldabgleichzeile } from "@/app/anbindung";

/* ===========================================================================
   Woher eine Pflichtangabe kommt. → ADR 0202

   Die Regel hat zwei Hälften, und die zweite ist die, die leicht verloren
   geht: **eine fehlende Abgleichzeile ist kein Nachweis für einen eigenen
   Eintrag.** Sie in „gilt als selbst eingetragen" zurückzudrehen wäre eine
   Zeile Arbeit und würde still alles durchlassen, dessen Herkunft sich nicht
   mehr feststellen lässt. Deshalb steht sie hier mit eigenem Fall.
   =========================================================================== */

function zeile(teil: Partial<Feldabgleichzeile> = {}): Feldabgleichzeile {
  return {
    id: "z1",
    extraktion_id: "e1",
    bogen: "mietvertrag",
    feld: "beginn",
    gelesen: "1998-03-01",
    vorgeschlagen: "1998-03-01",
    eingegeben: "1998-03-01",
    ausgang: "bestaetigt",
    sicherheit: 0.99,
    verankert: true,
    fundstelle: null,
    ...teil,
  } as Feldabgleichzeile;
}

function abgleich(zeilen: Feldabgleichzeile[]): Feldabgleich {
  return { ok: true, beleg_id: "b1", zeilen } as Feldabgleich;
}

/** Ein vollständiger Abgleich: alle Pflichtfelder klar gelesen. */
function alleKlar(teilJeFeld: Record<string, Partial<Feldabgleichzeile>> = {}) {
  return abgleich(
    PFLICHTFELDER_MIETVERHAELTNIS.map((f) => zeile({ feld: f, ...(teilJeFeld[f] ?? {}) })),
  );
}

describe("herkunftAusZeile", () => {
  it("nennt eine berichtigte Angabe selbst eingetragen", () => {
    expect(herkunftAusZeile(zeile({ ausgang: "korrigiert" }))).toBe("selbst");
    expect(herkunftAusZeile(zeile({ ausgang: "ergaenzt" }))).toBe("selbst");
  });

  it("nennt eine bestätigte, sicher gelesene Angabe klar", () => {
    expect(herkunftAusZeile(zeile())).toBe("klar");
  });

  it("nennt eine bestätigte, schwach gelesene Angabe unklar", () => {
    expect(herkunftAusZeile(zeile({ sicherheit: SCHWELLE_KLAR - 0.01 }))).toBe("unklar");
  });

  it("nennt eine nicht verankerte Angabe unklar, wie hoch die Zahl auch ist", () => {
    /* Nicht wiedergefunden heißt: der Wert steht nirgends auf dem Blatt.
       Eine hohe Wortsicherheit ändert daran nichts. */
    expect(herkunftAusZeile(zeile({ sicherheit: 1, verankert: false }))).toBe("unklar");
  });

  it("nennt eine Angabe ohne Sicherheitszahl klar, wenn sie verankert ist", () => {
    expect(herkunftAusZeile(zeile({ sicherheit: null, verankert: true }))).toBe("klar");
  });

  it("nennt sie unklar, wenn beides fehlt", () => {
    /* Das ist `ohne_aussage` — der Name klingt harmlos, und es ist die
       schwächste Beleglage von allen: weder Zahl noch Fundstelle. */
    expect(herkunftAusZeile(zeile({ sicherheit: null, verankert: false }))).toBe("unklar");
  });

  it("nennt eine geleerte Angabe unklar", () => {
    expect(herkunftAusZeile(zeile({ ausgang: "geleert", eingegeben: null }))).toBe("unklar");
  });

  it("nennt eine Angabe ohne gelesenen Wert unklar", () => {
    expect(herkunftAusZeile(zeile({ gelesen: null }))).toBe("unklar");
  });

  it("nimmt das Minimum aus Feld- und Blocksicherheit", () => {
    /* Ein sauber gelesener Betrag in einer verlesenen Zeile wird mitgetippt
       (ADR 0092). Das Minimum, nie der Durchschnitt. */
    const fundstelle = { seite: 1, beleg_id: "b1", kasten: {}, sicherheit: SCHWELLE_KLAR - 0.2 };
    expect(herkunftAusZeile(zeile({ sicherheit: 1, fundstelle } as never))).toBe("unklar");
  });
});

describe("herkunftJeFeld", () => {
  it("nennt alles selbst eingetragen, wenn kein Blatt dasteht", () => {
    const je = herkunftJeFeld({ beleg_id: null }, null);
    for (const f of PFLICHTFELDER_MIETVERHAELTNIS) expect(je[f]).toBe("selbst");
  });

  it("nennt ein Feld ohne Zeile unbekannt, wenn ein Blatt dasteht", () => {
    /* **Der Kern.** Eine fehlende Zeile hat viele Ursachen — alles vor
       ADR 0173, eine Übernahme mit misslungenem Ablegen, ein Weg in den
       Bestand, den es noch nicht gibt. Keine davon heißt „getippt". */
    const je = herkunftJeFeld({ beleg_id: "b1" }, abgleich([]));
    for (const f of PFLICHTFELDER_MIETVERHAELTNIS) expect(je[f]).toBe("unbekannt");
  });

  it("nennt ein Feld unbekannt, wenn der Abgleich gar nicht geladen ist", () => {
    const je = herkunftJeFeld({ beleg_id: "b1" }, null);
    expect(je.beginn).toBe("unbekannt");
  });

  it("nimmt die jüngste Zeile je Feld", () => {
    /* Eine zweite Übernahme desselben Blattes legt eine weitere Zeile an. */
    const a = abgleich([
      zeile({ feld: "beginn", ausgang: "bestaetigt" }),
      zeile({ feld: "beginn", ausgang: "korrigiert" }),
    ]);
    expect(herkunftJeFeld({ beleg_id: "b1" }, a).beginn).toBe("selbst");
  });
});

describe("herkunftFuer", () => {
  it("nennt ein Feld ohne Blatt selbst eingetragen", async () => {
    const { herkunftFuer } = await import("../leseguete");
    expect(herkunftFuer({ beleg_id: null }, null, "kaution_cent")).toBe("selbst");
  });

  it("nennt jedes Feld unbekannt, solange der Abgleich nicht geladen ist", async () => {
    const { herkunftFuer } = await import("../leseguete");
    expect(herkunftFuer({ beleg_id: "b1" }, null, "kaution_cent")).toBe("unbekannt");
  });

  it("gilt auch fuer Felder, die keine Pflicht sind", async () => {
    /* Der Mieterschritt markiert auch Kaution, Miete und Personenzahl: was aus
       dem Vertrag kommt, soll man ansehen koennen, gleich ob die Abrechnung es
       braucht. */
    const { herkunftFuer } = await import("../leseguete");
    const a = abgleich([zeile({ feld: "kaution_cent", sicherheit: 0.2 })]);
    expect(herkunftFuer({ beleg_id: "b1" }, a, "kaution_cent")).toBe("unklar");
  });
});

describe("Die Marke am Feld", () => {
  it("schweigt, solange der Abgleich nicht geladen ist", async () => {
    /* **Die Stelle, an der Weiche und Anzeige auseinandergehen muessen.**
       Fuer die Weiche heisst "unbekannt": anhalten. Fuer die Anzeige hiesse
       dasselbe, an jedem Feld "nachsehen" zu schreiben, solange der Abruf
       laeuft — eine Mahnung, die sich nach einer Sekunde selbst widerruft.
       Die Maske prueft deshalb vorher, ob ueberhaupt etwas geladen ist. */
    const { readFileSync } = await import("node:fs");
    const quelle = readFileSync(new URL("../mietverhaeltnisse-erfassung.tsx", import.meta.url), "utf8");
    expect(quelle).toContain("const abgleich = abgleiche.get(m.beleg_id);");
    expect(quelle).toContain("if (abgleich === undefined) return undefined;");
    expect(quelle).toContain('if (wert.trim() === "" || m.beleg_id === null) return undefined;');
  });
});

describe("mietverhaeltnisKlar", () => {
  it("ist wahr, wenn alle Pflichtfelder klar gelesen sind", () => {
    expect(mietverhaeltnisKlar({ beleg_id: "b1" }, alleKlar())).toBe(true);
  });

  it("ist wahr ohne Blatt", () => {
    expect(mietverhaeltnisKlar({ beleg_id: null }, null)).toBe(true);
  });

  it("ist falsch, wenn ein einziges Feld geleert ist", () => {
    /* Keine Mehrheitsrechnung: eine Angabe genügt. → ADR 0202 */
    const a = alleKlar({ beginn: { ausgang: "geleert" } });
    expect(mietverhaeltnisKlar({ beleg_id: "b1" }, a)).toBe(false);
  });

  it("eine bestaetigte, schwach gelesene Angabe gilt im Mieterschritt als erledigt (ADR 0328, Punkt 7)", () => {
    /* Bis zum 2026-10-10 hielt sie den Schritt auf (ADR 0202). Die Marke am
       Feld bleibt: herkunftAusZeile sagt weiter "unklar". */
    const a = alleKlar({ beginn: { sicherheit: 0.2 } });
    expect(mietverhaeltnisKlar({ beleg_id: "b1" }, a)).toBe(true);
    expect(herkunftAusZeile(zeile({ sicherheit: 0.2 }))).toBe("unklar");
  });

  it("eine schwach gelesene Vorauszahlung haelt nicht auf (ADR 0328, Punkt 6)", () => {
    /* Seit ADR 0320 ist sie im Mieterschritt keine Pflicht. Bis zum
       2026-10-10 rief sie den Schritt trotzdem herbei. */
    expect(PFLICHTFELDER_MIETVERHAELTNIS).not.toContain("vorauszahlung_betriebskosten_cent");
    const a = abgleich([
      ...PFLICHTFELDER_MIETVERHAELTNIS.map((f) => zeile({ feld: f })),
      zeile({ feld: "vorauszahlung_betriebskosten_cent", sicherheit: 0.2 }),
    ]);
    expect(mietverhaeltnisKlar({ beleg_id: "b1" }, a)).toBe(true);
  });

  it("ist falsch, wenn eine einzige Zeile fehlt", () => {
    const a = abgleich(
      PFLICHTFELDER_MIETVERHAELTNIS.filter((f) => f !== "beginn").map((f) => zeile({ feld: f })),
    );
    expect(mietverhaeltnisKlar({ beleg_id: "b1" }, a)).toBe(false);
  });

  it("laesst ein berichtigtes Feld durch", () => {
    const a = alleKlar({ beginn: { ausgang: "korrigiert", sicherheit: 0.1 } });
    expect(mietverhaeltnisKlar({ beleg_id: "b1" }, a)).toBe(true);
  });
});
