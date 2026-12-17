import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { KeinMietverhaeltnis } from "../anpassungspruefung";
import type { Ohnekandidat } from "@/app/anbindung";

/* ===========================================================================
   Der Kasten „Kein passendes Mietverhältnis gefunden“ war zu lang (Nico,
   2026-10-21): der Satz des Servers nannte Name und Anschrift, die Liste
   darunter noch einmal, und „am nächsten liegt …“ steht schon an der Auswahl.
   Mit Abweichungen stehen jetzt nur sie da, und darunter der Ausweg.
   =========================================================================== */

const SATZ = "Kein Mietverhältnis passt sicher. Am nächsten liegt das von Erika Muster: Datum passt; …";

function ohne(abweichungen: { feld: string; gelesen: string; bestand: string }[]): Ohnekandidat {
  return {
    gelesen: { empfaenger: [], anschrift: null, datum: null },
    mietverhaeltnis: { antwort: "nicht_sicher", kandidat: "m1", kandidaten: [], satz: SATZ, abweichungen, bestaetigt: [] },
    objekt_id: "haus",
    objekt_erkennung: { antwort: "sicher", kandidat: "haus", kandidaten: [], satz: "", abweichungen: [], bestaetigt: [] },
    objekt_satz: null,
  } as unknown as Ohnekandidat;
}

const zeige = (o: Ohnekandidat | null, mitHandwahl = true) =>
  renderToStaticMarkup(createElement(KeinMietverhaeltnis, { ohne: o, mitHandwahl })).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

describe("Kein passendes Mietverhältnis, kurz", () => {
  it("mit Abweichungen: nur sie und der Ausweg, ohne den Satz des Servers", () => {
    const t = zeige(ohne([
      { feld: "empfaenger", gelesen: "Maria Schulz", bestand: "Erika Muster" },
      { feld: "anschrift", gelesen: "Musterstraße 12a, 76133 Karlsruhe", bestand: "Musterstraße 1, 76133 Karlsruhe" },
    ]));
    expect(t).toContain("Name: im Schreiben „Maria Schulz“, eingetragen „Erika Muster“");
    expect(t).toContain("Anschrift: im Schreiben „Musterstraße 12a, 76133 Karlsruhe“, eingetragen „Musterstraße 1, 76133 Karlsruhe“");
    expect(t).toContain("Wählen Sie das Mietverhältnis selbst, oder archivieren Sie das Schreiben.");
    expect(t).not.toContain("passt sicher");
    expect(t).not.toContain("im Mietverhältnis „");
  });
  it("fehlende Werte ohne leere Anführungszeichen, Datum deutsch", () => {
    const t = zeige(ohne([
      { feld: "empfaenger", gelesen: "", bestand: "Erika Muster" },
      { feld: "datum", gelesen: "2026-10-21", bestand: "" },
    ]), false);
    expect(t).toContain("Name: im Schreiben nicht gelesen, eingetragen „Erika Muster“");
    expect(t).toContain("Datum des Schreibens: im Schreiben „21.10.2026“, nichts eingetragen");
    expect(t).toContain("Legen Sie das Mietverhältnis zuerst an");
    expect(t).not.toContain("„“");
  });
  it("ohne Abweichungen bleibt der Satz des Servers, ohne Server die Regel", () => {
    expect(zeige(ohne([]))).toContain(SATZ);
    expect(zeige(null)).toContain("Ein Schreiben gehört zu einem Mietverhältnis");
  });
});
