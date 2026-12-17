import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { Serverhindernis } from "@/lib/vertrag";
import { Personenzahlliste, alleWieVorgeschlagen, personenantworten, vorschlagsherkunft } from "../hinderniswege";

/* ===========================================================================
   Issue #915, ADR 0338: die Abrechnung fragt die Personenzahlen fuer ihren
   Zeitraum als eine Liste. Seit #984 haelt jede abgelaufene Abrechnung nach
   Personen am Hindernis `personenzahl_bestaetigen` an; ohne diese Liste kam
   der Vermieter dort nicht weiter.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");

type Liste = Extract<Serverhindernis, { art: "personenzahl_bestaetigen" }>;
const h: Liste = {
  art: "personenzahl_bestaetigen",
  zeitraum: { von: "2025-01-01", bis: "2025-12-31" },
  mietverhaeltnisse: [
    { mietverhaeltnis: "mv-1", vorschlag: { personen_hundertstel: 300, quelle: "abrechnung", beleg_id: "b-1", stand: "2024-12-31" } },
    { mietverhaeltnis: "mv-2", vorschlag: { personen_hundertstel: 200, quelle: "mieter", beleg_id: "v-2", stand: null } },
  ],
};
const name = (id: string) => (id === "mv-1" ? "EG links" : "OG rechts");

describe("Liste der Personenzahlen", () => {
  it("unveraendert heisst: alle stimmen noch, ohne Tag", () => {
    const zeilen = [{ zahl: "3", ab: "" }, { zahl: "2", ab: "" }];
    expect(alleWieVorgeschlagen(h, zeilen)).toBe(true);
    expect(personenantworten(h, zeilen, name)).toEqual({
      antworten: [
        { mietverhaeltnis_id: "mv-1", personen_hundertstel: 300, ab: null },
        { mietverhaeltnis_id: "mv-2", personen_hundertstel: 200, ab: null },
      ],
    });
  });

  it("eine geaenderte Zahl geht mit ihrem Tag, in Hundertsteln", () => {
    const zeilen = [{ zahl: "3", ab: "" }, { zahl: "1,5", ab: "2025-07-01" }];
    expect(alleWieVorgeschlagen(h, zeilen)).toBe(false);
    expect(personenantworten(h, zeilen, name)).toEqual({
      antworten: [
        { mietverhaeltnis_id: "mv-1", personen_hundertstel: 300, ab: null },
        { mietverhaeltnis_id: "mv-2", personen_hundertstel: 150, ab: "2025-07-01" },
      ],
    });
  });

  it("ohne Zahl oder mit einem Tag ausserhalb des Zeitraums wird nichts geschickt", () => {
    expect(personenantworten(h, [{ zahl: "", ab: "" }, { zahl: "2", ab: "" }], name)).toEqual({ fehler: "Bei EG links fehlt die Zahl der Personen." });
    const r = personenantworten(h, [{ zahl: "3", ab: "" }, { zahl: "2", ab: "2026-02-01" }], name);
    expect("fehler" in r && r.fehler).toContain("Bei OG rechts liegt der Tag nicht zwischen");
  });

  it("ohne Vorschlag gibt es kein „alle stimmen noch“", () => {
    const ohne: Liste = { ...h, mietverhaeltnisse: [{ mietverhaeltnis: "mv-1", vorschlag: null }] };
    expect(alleWieVorgeschlagen(ohne, [{ zahl: "", ab: "" }])).toBe(false);
  });

  it("nennt die Herkunft des Vorschlags", () => {
    expect(vorschlagsherkunft(h.mietverhaeltnisse[0].vorschlag!)).toBe("aus Ihrer Abrechnung bis 31.12.2024");
    expect(vorschlagsherkunft(h.mietverhaeltnisse[1].vorschlag!)).toBe("so viele Mieter nennt der Mietvertrag");
  });

  it("zeigt je Mietverhaeltnis Name und Feld, die Frage und den Knopf fuer alle", () => {
    const html = renderToStaticMarkup(createElement(Personenzahlliste, {
      h,
      objektId: "o-1",
      mietverhaeltnisse: [
        { id: "mv-1", einheit_bezeichnung: "EG links", bezeichnung: "Familie A" },
        { id: "mv-2", einheit_bezeichnung: "OG rechts", bezeichnung: "OG rechts" },
      ],
      onErledigt: () => {},
    }));
    expect(html).toContain("EG links, Familie A");
    expect(html).toContain("OG rechts</p>");
    /* Seit dem 2026-11-09 ohne Untertexte: Frage oben, Herkunft im
       Infoknopf am Feld (Nico). */
    expect(html).toContain("Wohnen noch so viele Personen wie bisher?");
    expect(html).not.toContain("Keine Zahl bekannt");
    expect(html).not.toContain("leben heute");
    expect(html).not.toContain('href="/dokumente/b-1"');
    expect(html).toContain('value="3"');
    expect(html).toContain("Alle stimmen noch");
    /* Der Tag erscheint erst, wenn eine Zahl abweicht. */
    expect(html).not.toContain('type="date"');
  });

  it("am Hindernis, ueber den eigenen Weg des Servers", () => {
    const wege = lies("../hinderniswege.tsx");
    expect(wege).toContain('case "personenzahl_bestaetigen":\n      return <Personenzahlliste');
    expect(wege).toContain("api().personenzahlenBestaetigen(objektId, { von: h.zeitraum.von, bis: h.zeitraum.bis, antworten: r.antworten })");
    expect(lies("../../app/anbindung/http.ts")).toContain("pfad(ZUGANG.personenzahlenBestaetigen, { id: objektId })");
    expect(lies("../../app/(anwendung)/abrechnungen/[id]/(lauf)/pruefen/page.tsx")).toContain("mietverhaeltnisse={p.mietverhaeltnisse}");
  });
});
