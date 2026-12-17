import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* ===========================================================================
   Entfernen auf den Prüfseiten, nur vor der Übernahme (ADR 0185, Issue #359).

   Geprueft an den Quelldateien: alle drei tragen "use client" und ziehen
   React herein.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");

const BAUSTEIN = lies("../blatt-entfernen.tsx");
/* Die Vertragspruefung fuehrt den Weg seit Issue #472 oben ueber
   `DateienDesDokuments` (components/dokument-dateien.tsx), mit derselben
   Zusage; geprueft in dokument-dateien.test.ts und unten. */
const KARTEN = {
  Abrechnungspruefung: lies("../abrechnungspruefung.tsx"),
};
const SEITEN = {
  Mietvertraege: lies("../../app/einrichtung/upload/mietvertraege/pruefen/page.tsx"),
  Abrechnung: lies("../../app/einrichtung/upload/abrechnung/pruefen/page.tsx"),
};

describe("Der Baustein zum Entfernen", () => {
  it("fragt in zwei Schritten", () => {
    expect(BAUSTEIN).toContain("Diese Datei entfernen");
    expect(BAUSTEIN).toContain("Wirklich entfernen");
    expect(BAUSTEIN).toContain("Doch nicht");
  });

  it("ruft den Server erst im zweiten Schritt", () => {
    /* Der erste Knopf setzt nur die Rueckfrage. */
    expect(BAUSTEIN).toContain("onClick={() => setFragt(true)}");
    expect(BAUSTEIN).toContain("onClick={entfernen}");
    expect(BAUSTEIN).toContain("api().belegEntfernen(belegId)");
  });

  it("sagt, wenn es nicht geklappt hat", () => {
    expect(BAUSTEIN).toContain('role="alert"');
  });
});

describe.each(Object.entries(KARTEN))("%s", (_, quelle) => {
  it("fuehrt den Weg nur an einem Blatt, das nicht uebernommen ist", () => {
    /* Seit #475 auch nicht an einem ohne Karte uebernommenen. Seit dem
       2026-10-03 oben in der Kopfzeile wie beim Mietvertrag
       (`DateienDesDokuments`), nicht mehr am Fuss der Karte. */
    expect(quelle).toContain('const uebernommen = beleg.vom_nutzer_geprueft || beleg.uebernahme === "ungeprueft";');
    /* Seit dem 2026-10-08 nicht auf der Dokumentseite (`imSeitenkopf`):
       dort steht es unten in der Zeile mit "Zurueck". */
    expect(quelle).toContain("{!uebernommen && !imSeitenkopf ? <DateienDesDokuments beleg={beleg} onGeaendert={onEntfernt} /> : null}");
    expect(quelle).not.toContain("<BlattEntfernen");
  });
});

describe.each(Object.entries(SEITEN))("Die Prüfseite %s", (_, quelle) => {
  it("laedt nach dem Entfernen neu", () => {
    /* Die Vertraege laden seit #522 zusaetzlich die Ordnung neu (`neuLaden`). */
    expect(quelle).toMatch(/onEntfernt=\{(laden|neuLaden)\}/);
  });
});

describe("Die Prüfseite der Mietverträge nach der Übernahme", () => {
  it("fuehrt in beiden Erfolgsmeldungen zu weiteren Vertraegen (Issue #352)", () => {
    const treffer = SEITEN.Mietvertraege.match(/Weitere Mietverträge hochladen/g) ?? [];
    expect(treffer.length).toBe(2);
  });
});

describe("Vertragspruefung", () => {
  it("fuehrt den Weg nur an einem Dokument, das nicht uebernommen und nicht abgelegt ist", () => {
    const q = lies("../pruefbildschirm.tsx");
    /* Seit #390 auch nicht an einem ohne Pruefbildschirm uebernommenen. */
    /* Seit ADR 0333 auch nicht, solange die Seite ihn ohne Blick uebernimmt. */
    expect(q).toContain("const leseansicht = beleg.vom_nutzer_geprueft || beleg.frueherer_vertrag || ungeprueft");
    expect(q).toContain("{!leseansicht ? (");
    /* Seit #1650 leise, in der Zeile unter dem Namen. */
    expect(q).toContain("<DateienDesDokuments beleg={beleg} onGeaendert={onEntfernt} leise />");
  });
});
