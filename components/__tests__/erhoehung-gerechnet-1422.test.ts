import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MieterhoehungenZumVertrag } from "../vertragsanpassungen";
import { ERHOEHUNG_GERECHNET } from "../anpassungsangabe";

/* ===========================================================================
   #1422 (ADR 0437): steht kein Erhoehungsbetrag auf dem Blatt, zeigt die
   Oberflaeche die Differenz des Servers und sagt, dass sie gerechnet ist.
   Steht einer da, bleibt es bei „Erhöhung um …“ ohne Zusatz.
   =========================================================================== */

const schreiben = (teil: Record<string, unknown> = {}) => ({
  beleg_id: "s", schreiben_id: "s", anlass: "mieterhoehung", schreiben_datum: "2024-05-01", gilt_ab: "2024-07-01",
  stichtag_aus_schreiben: false, stichtag_satz: null, nur_bestaetigung: false,
  neu: { kaltmiete_cent: 55500, vorauszahlung_betriebskosten_cent: null, vorauszahlung_heizkosten_cent: null },
  betrag_fehlt: false, alt_laut_blatt: { kaltmiete_cent: 50000, vorauszahlung_betriebskosten_cent: null, vorauszahlung_heizkosten_cent: null },
  erhoehung_cent: null, erhoehung_gerechnet_cent: null, vorbelegt: false, befunde: [], anpassung: null, zeichen: {}, satz: "",
  ...teil,
}) as never;
const zeige = (s: never) => renderToStaticMarkup(createElement(MieterhoehungenZumVertrag, { anpassungen: [s], formen: {}, onAendern: () => {} }));

describe("Erhöhung am Schreiben unter dem Vertrag (#1422)", () => {
  it("ohne Betrag auf dem Blatt: die gerechnete Erhöhung mit Zusatz", () => {
    const html = zeige(schreiben({ erhoehung_gerechnet_cent: 5500 }));
    expect(html).toMatch(/Erhöhung um 55,00 EUR, gerechnet aus alter und neuer Kaltmiete\./);
  });
  it("mit Betrag auf dem Blatt: ohne Zusatz", () => {
    const html = zeige(schreiben({ erhoehung_cent: 5500 }));
    expect(html).toMatch(/Erhöhung um 55,00 EUR\./);
    expect(html).not.toContain(ERHOEHUNG_GERECHNET);
  });
  it("ohne beides: keine Erhöhung", () => {
    expect(zeige(schreiben())).not.toContain("Erhöhung um");
  });
});

describe("Erhöhung auf der Prüfseite des Schreibens (#1422)", () => {
  const q = readFileSync(new URL("../anpassungspruefung.tsx", import.meta.url), "utf8");
  it("zeigt die gerechnete Erhöhung nur, wenn keine auf dem Blatt steht", () => {
    expect(q).toContain("vorschlag.erhoehung_cent === null && vorschlag.erhoehung_gerechnet_cent != null");
    expect(q).toContain("betragEur(vorschlag.erhoehung_gerechnet_cent)}</span>, {ERHOEHUNG_GERECHNET}");
  });
});
