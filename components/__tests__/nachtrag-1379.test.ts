import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { nachreichbar, verbindbar } from "../dokumente-verbinden";
import { nachtragsrahmen, nachtragswert } from "../nachtrag";
import type { Beleg, Nachtrag } from "@/app/anbindung";

/* #1379, ADR 0435 (Lasse, 2026-10-28): eine nachgereichte Seite haengt an
   einem uebernommenen Mietvertrag; die Oberflaeche bietet ihn beim
   Zusammenfuegen an und zeigt danach den Nachtrag. */
const lies = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const b = (x: Partial<Beleg>) => ({
  id: "x", erklaerte_art: "stammdaten", vom_nutzer_geprueft: false, automatisch_uebernommen_am: null,
  uebernahme: null, frueherer_vertrag: false, objekt_id: "o1", dokumentart: "mietvertrag", geltende_art: "mietvertrag", ...x,
}) as unknown as Beleg;

describe("Nachgereichte Seite an einem übernommenen Vertrag", () => {
  const vertrag = b({ id: "v", vom_nutzer_geprueft: true });
  const seite = b({ id: "s", dokumentart: "sonstiges", geltende_art: "sonstiges" });
  const ausDemEingang = b({ id: "e", objekt_id: null, dokumentart: "sonstiges", geltende_art: "sonstiges" });
  const anderesObjekt = b({ id: "a", objekt_id: "o2" });
  const andererSchritt = b({ id: "t", erklaerte_art: "mietvertrag" });
  const zweiterVertrag = b({ id: "w", automatisch_uebernommen_am: "2026-10-28T10:00:00Z" });

  it("ein übernommener Mietvertrag lässt sich nachreichen, ein früherer nicht", () => {
    expect(nachreichbar(vertrag)).toBe(true);
    expect(nachreichbar(zweiterVertrag)).toBe(true);
    expect(nachreichbar(b({ vom_nutzer_geprueft: true, frueherer_vertrag: true }))).toBe(false);
    expect(nachreichbar(seite)).toBe(false);
  });

  it("am Vertrag: ungeprüfte aus demselben Schritt, auch aus dem Eingang, nie ein zweiter übernommener", () => {
    const alle = [vertrag, seite, ausDemEingang, anderesObjekt, andererSchritt, zweiterVertrag];
    expect(verbindbar(vertrag, alle).map((x) => x.id)).toEqual(["s", "e"]);
  });

  it("an der Seite: der übernommene Vertrag steht mit zur Wahl", () => {
    const alle = [vertrag, seite, zweiterVertrag];
    expect(verbindbar(seite, alle).map((x) => x.id)).toEqual(["v", "w"]);
    expect(verbindbar(ausDemEingang, alle).map((x) => x.id)).toEqual(["v", "w"]);
  });

  it("zeigt Beträge in Euro und Daten als TT.MM.JJJJ", () => {
    expect(nachtragswert("kaution_cent", 156000)).toContain("1.560,00");
    expect(nachtragswert("beginn", "2019-10-01")).toBe("01.10.2019");
    expect(nachtragswert("kaution_cent", null)).toBe("nichts");
  });

  it("jede Angabe hat ihren Rahmen auf dem Blatt", () => {
    const kasten = { links: 0.1, oben: 0.2, breite: 0.3, hoehe: 0.05 };
    const n = {
      kopf_id: "v", mietverhaeltnis_id: "m", offen: true, blaetter: ["s"],
      ergaenzungen: [{ feld: "kaution_cent", wert: 120000, fundstelle: { seite: 3, beleg_id: "s", kasten } }],
      abweichungen: [{ feld: "kaltmiete_cent", auf_der_seite: 73000, am_mietverhaeltnis: 70000, fundstelle: { seite: 3, beleg_id: "s", kasten } }],
    } as unknown as Nachtrag;
    expect(nachtragsrahmen(n).map((r) => [r.schluessel, r.seite])).toEqual([["nachtrag:kaution_cent", 3], ["abweichung:kaltmiete_cent", 3]]);
  });

  it("bestätigt mit „Übernehmen“, nicht mit einem eigenen Häkchen (Regel 9)", () => {
    const q = lies("../nachtrag.tsx");
    expect(q).toContain("api().belegNachtragEintragen(belegId, gewaehlt)");
    expect(q).not.toContain("<Kontrollkaestchen");
    const seite = lies("../../app/(anwendung)/dokumente/[id]/page.tsx");
    expect(seite).toContain("rahmen={nachtragRahmen}");
    expect(seite).toContain("zusatzRahmen={nachtragRahmen}");
    expect(seite).toContain("fuss={<>{nachtragKarte}<div");
    expect(seite).toContain("|| nachreichbar(beleg) ? (");
  });

  it("die Anbindung kennt beide Aufrufe", () => {
    const http = lies("../../app/anbindung/http.ts");
    expect(http).toContain("pfad(ZUGANG.belegNachtrag, { id })");
    expect(http).toContain("pfad(ZUGANG.belegNachtragEintragen, { id }), { methode: \"POST\", koerper: { uebernehmen } }");
    expect(lies("../../app/anbindung/index.ts")).toContain('"belegNachtragEintragen",');
  });
});
