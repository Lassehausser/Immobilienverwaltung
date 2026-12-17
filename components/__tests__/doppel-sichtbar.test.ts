import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import type { DieselbeDatei, GebuendelterDoppelverdacht } from "@/lib/vertrag";
import { vermutlichDoppelt } from "../doppelmarke";

/* ===========================================================================
   Issue #1037, Notiz 26 aus dem Testlauf Abrechnung vom 2026-10-12, der Teil
   der Oberflaeche, der ohne neue Serverregel auskommt:

   - Die Liste "Dokumente" zeigt ein Doppel schon an der Zeile. Der Server
     liefert `dieselbe_datei` und `doppelverdacht` an jeder Zeile; die Seite
     las keines von beiden, und ihr Zustand `verdacht` wurde nur geleert.
   - "Rechnung entfernen" steht oben unter dem Kopf, in jeder Ansicht einmal,
     statt am Ende der Karte mit den Angaben.

   Der Hinweis am aelteren Dokument kam mit #1100 und ADR 0365; die Anzeige
   dazu prueft duplikat-anzeige.test.ts.

   Die Seiten ziehen React und Next herein; geprueft wird an der Quelle.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");

const DIESELBE_DATEI: DieselbeDatei = {
  grund: "hochgeladen",
  beleg_id: "frueher",
  name: "Rechnung – Messdienst",
  original_dateiname: "messdienst.pdf",
  hochgeladen_am: "2026-10-12T18:51:00Z",
  objekt_id: null,
  objekt_name: null,
};

const DOPPELVERDACHT: GebuendelterDoppelverdacht = {
  fruehere: [{
    belegId: "frueher",
    grund: "rechnungsnummer",
    lieferant: "Messdienst",
    rechnungsnummer: "4711",
    rechnungsdatum: "2026-09-30",
    bruttobetragCent: 12345,
  }],
};

describe("vermutlichDoppelt", () => {
  it("ohne beide Angaben keine Marke", () => {
    expect(vermutlichDoppelt({ vom_nutzer_geprueft: false, dieselbe_datei: null, doppelverdacht: null })).toBe(false);
    expect(vermutlichDoppelt({ vom_nutzer_geprueft: false })).toBe(false);
  });

  it("mit dieselbe_datei eine Marke", () => {
    expect(vermutlichDoppelt({ vom_nutzer_geprueft: false, dieselbe_datei: DIESELBE_DATEI, doppelverdacht: null })).toBe(true);
  });

  it("mit doppelverdacht eine Marke", () => {
    expect(vermutlichDoppelt({ vom_nutzer_geprueft: false, dieselbe_datei: null, doppelverdacht: DOPPELVERDACHT })).toBe(true);
  });

  it("geprueft keine Marke, auch mit beiden Angaben", () => {
    expect(vermutlichDoppelt({ vom_nutzer_geprueft: true, dieselbe_datei: DIESELBE_DATEI, doppelverdacht: DOPPELVERDACHT })).toBe(false);
  });
});

describe("Dokumentliste: Doppel an der Zeile", () => {
  const seite = lies("../../app/(anwendung)/dokumente/page.tsx");

  /* Seit ADR 0365, Punkt 1, kommt auch das Wort aus dem Baustein:
     "Duplikat" oder "vermutlich Duplikat" (Test in duplikat-anzeige.test.ts). */
  it("nimmt Bedingung und Wort aus dem eigenen Baustein", () => {
    expect(seite).toContain('import { doppelmarkeText } from "@/components/doppelmarke";');
    expect(seite).toContain("const text = doppelmarkeText(b);");
  });

  it("die Marke ist eine Pruefmarke", () => {
    expect(seite).toContain('<Statusmarke art="pruefen">{text}</Statusmarke>');
    expect(seite).not.toContain("vermutlich doppelt");
  });

  it("in beiden Tabellen, unter dem Namen", () => {
    expect(seite.match(/<Doppelmarke b=\{b\} \/>/g)).toHaveLength(2);
  });

  it("der tote Zustand und seine Karten sind weg", () => {
    expect(seite).not.toContain("setVerdacht");
    expect(seite).not.toContain("doppelverdachtText");
    expect(seite).not.toContain("Den anderen Beleg ansehen");
  });
});

describe("Rechnungsseite: entfernen oben", () => {
  const m = lies("../rechnungsmaske.tsx");

  it("direkt nach dem Kopf, vor den Hinweisen", () => {
    const kopf = m.indexOf("<Seitenkopf");
    /* Seit #1464 steht „Seite nachreichen“ daneben, in derselben Zeile. */
    const knopf = m.indexOf('<div className="mt-a2 flex flex-wrap justify-end gap-x-a5">');
    /* Seit ADR 0359 steht oben nur der Ladefehler; das Speichern meldet am Knopf. */
    const ersterHinweis = m.indexOf("{ladefehler ? (");
    expect(kopf).toBeGreaterThan(-1);
    expect(knopf).toBeGreaterThan(kopf);
    expect(ersterHinweis).toBeGreaterThan(knopf);
  });

  it("nur einmal, nicht mehr am Ende der Karte oder unter der Seite", () => {
    expect(m.match(/\{entfernen\}/g)).toHaveLength(1);
    expect(m).not.toContain("{entfernen && !imRaster ?");
  });
});
