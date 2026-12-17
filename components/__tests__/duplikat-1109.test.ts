import { describe, expect, it } from "vitest";
import { exemplare } from "../duplikat";
import { einKlickMoeglich } from "../sauber-gelesen";
import type { Belegvorbelegung } from "@/lib/vertrag";

/* ===========================================================================
   #1109 (ADR 0365): der Server sagt mit `dieselbe_datei.frei`, ob ein
   Exemplar ohne Klick zaehlen darf, und nennt mit `andere` alle Exemplare.
   Bis zum 2026-10-22 stand der Ein-Klick-Knopf am ersten Exemplar auch dann,
   wenn ein anderes schon bestaetigt war, und die Duplikat-Seite zeigte
   hoechstens zwei.
   =========================================================================== */

const datei = (teil: Record<string, unknown>) => ({ grund: "hochgeladen", beleg_id: "b", name: "B", original_dateiname: "x.pdf", hochgeladen_am: "2026-10-02T10:00:00Z", objekt_id: null, objekt_name: null, erstes_exemplar: true, ...teil });

describe("Ein Klick nur, wenn das Exemplar frei ist", () => {
  const sauber: Belegvorbelegung = {
    entwurf: {
      objekt_id: "o1", lieferant: "Messdienst", rechnungsnummer: "4711", rechnungsdatum: "2026-09-30",
      zahlungsdatum: null, bezahlt_im_jahr: 2026, bruttobetrag_cent: 12345, nettobetrag_cent: null, notiz: null,
      positionen: [],
    },
    zeilen: [], unklar: [],
  };
  it("frei: false nimmt den Knopf, auch am ersten Exemplar", () => {
    expect(einKlickMoeglich({ dieselbe_datei: datei({ frei: true }) as never }, sauber)).toBe(true);
    expect(einKlickMoeglich({ dieselbe_datei: datei({ frei: false }) as never }, sauber)).toBe(false);
  });
  it("frei: true gibt ihn auch einem spaeteren Exemplar", () => {
    expect(einKlickMoeglich({ dieselbe_datei: datei({ frei: true, erstes_exemplar: false }) as never }, sauber)).toBe(true);
  });
  it("ohne frei (Nachbau) die alte Regel erstes_exemplar", () => {
    expect(einKlickMoeglich({ dieselbe_datei: datei({}) as never }, sauber)).toBe(true);
    expect(einKlickMoeglich({ dieselbe_datei: datei({ erstes_exemplar: false }) as never }, sauber)).toBe(false);
  });
});

describe("Die Duplikat-Seite zeigt alle Exemplare", () => {
  const kopf = (id: string, erstellt_am: string, dieselbe_datei: unknown = null) => ({ id, erstellt_am, vom_nutzer_geprueft: false, doppelverdacht: null, dieselbe_datei }) as never;
  const andere = [
    { beleg_id: "a", name: "A", original_dateiname: "x.pdf", hochgeladen_am: "2026-10-01T10:00:00Z", objekt_id: null, objekt_name: null },
    { beleg_id: "c", name: "C", original_dateiname: "x.pdf", hochgeladen_am: "2026-10-03T10:00:00Z", objekt_id: null, objekt_name: null },
  ];

  it("drei Exemplare, das geoeffnete an seiner Stelle nach dem Hochladen", () => {
    const b = kopf("b", "2026-10-02T10:00:00Z", datei({ beleg_id: "a", erstes_exemplar: false, andere }));
    const liste = [kopf("a", "2026-10-01T10:00:00Z"), b, kopf("c", "2026-10-03T10:00:00Z")];
    expect(exemplare(b, liste).map((e: { beleg: { id: string }; hier: boolean; erstes: boolean }) => [e.beleg.id, e.hier, e.erstes]))
      .toEqual([["a", false, true], ["b", true, false], ["c", false, false]]);
  });

  it("das erste Exemplar geoeffnet: vorn, dahinter alle anderen", () => {
    const a = kopf("a", "2026-10-01T10:00:00Z", datei({ beleg_id: "b", erstes_exemplar: true, andere: [andere[0], andere[1]].map((x, i) => (i === 0 ? { ...x, beleg_id: "b" } : x)) }));
    const liste = [a, kopf("b", "2026-10-02T10:00:00Z"), kopf("c", "2026-10-03T10:00:00Z")];
    expect(exemplare(a, liste).map((e: { beleg: { id: string } }) => e.beleg.id)).toEqual(["a", "b", "c"]);
  });

  it("ein eben entferntes Exemplar faellt weg", () => {
    const b = kopf("b", "2026-10-02T10:00:00Z", datei({ beleg_id: "a", erstes_exemplar: false, andere }));
    expect(exemplare(b, [kopf("a", "2026-10-01T10:00:00Z"), b]).map((e: { beleg: { id: string } }) => e.beleg.id)).toEqual(["a", "b"]);
  });

  it("fehlt das erste Exemplar, heisst keines das erste", () => {
    const b = kopf("b", "2026-10-02T10:00:00Z", datei({ beleg_id: "a", erstes_exemplar: false, andere }));
    expect(exemplare(b, [b, kopf("c", "2026-10-03T10:00:00Z")]).map((e: { beleg: { id: string }; erstes: boolean }) => [e.beleg.id, e.erstes]))
      .toEqual([["c", false], ["b", false]]);
  });
});
