import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* ===========================================================================
   Auf der Seite eines Dokuments wird uebernommen, fuer jede Art, die vor der
   Abrechnung uebernommen sein muss (2026-10-07). Je Art der Baustein aus der
   Einrichtung, damit die Seiten gleich aussehen.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");
const seite = lies("../../app/(anwendung)/dokumente/[id]/page.tsx");

describe("Mietvertrag", () => {
  it("die Karte aus der Einrichtung, solange nicht uebernommen und nicht frueher", () => {
    expect(seite).toContain('geltendeArt(beleg) === "mietvertrag" && !beleg.vom_nutzer_geprueft && !beleg.frueherer_vertrag');
    expect(seite).toContain("<Vertragspruefung");
    expect(seite).toContain("api().vertragsvorschlag(id)");
  });
  it("Entfernen und Zusammenfuegen unten, nicht doppelt in der Karte", () => {
    /* Seit dem 2026-10-08 immer unten; die Karte laesst sie auf der
       Dokumentseite weg (`imSeitenkopf`). */
    /* Seit ADR 0504 zum Rueckziel, sonst zur Liste. */
    expect(seite).toContain('const entfernen = beleg ? <DokumentEntfernen beleg={beleg} nach={zurueckZu} /> : null;');
    expect(seite).toContain('const zurueckZu = rueck ?? "/dokumente";');
    expect(seite).toContain('const karteOffen = karte && beleg?.uebernahme !== "ungeprueft";');
    /* Seit dem 2026-11-02 hinter „Weitere“ (Testlauf, Notiz 4). */
    expect(seite).toContain('<DateienDesDokuments key="dateien" beleg={beleg} onGeaendert={nachAenderung} />');
    /* Seit ADR 0435 (#1379) auch an einem uebernommenen Mietvertrag. */
    expect(seite).toContain("(!beleg.vom_nutzer_geprueft && (!karte || karteOffen)) || nachreichbar(beleg) ? (");
    expect(lies("../pruefbildschirm.tsx")).toContain("imSeitenkopf ? null : <DateienDesDokuments beleg={beleg} onGeaendert={onEntfernt} leise />");
    expect(lies("../abrechnungspruefung.tsx")).toContain("{!uebernommen && !imSeitenkopf ? <DateienDesDokuments");
  });
});

describe("Art mit Kosten unter den eigenen Abrechnungen", () => {
  it("nur der Fall aus artUngeklaert, nicht eine Rechnung ueber 0,00 EUR", () => {
    expect(seite).toContain('beleg.erklaerte_art === "betriebskostenabrechnung" && !beleg.bestaetigte_art');
  });
  it("die gelesene Art wird bestaetigt, danach zur Rechnung", () => {
    expect(seite).toContain("erwartet={geltendeArt(beleg)!}");
    expect(seite).toContain("if (neu?.kostenbeleg) router.push(");
    expect(lies("../artwahl.tsx")).toContain("knopftext ?? ERWARTET_TEXT[erwartet]");
  });
});

describe("Ohne Wirkung", () => {
  it("sagt, dass nichts zu uebernehmen ist", () => {
    expect(seite).toContain("Abgelegt zum Nachsehen. Aus diesem Dokument wird nichts übernommen.");
    expect(seite).toContain('gruppe === "sonstiges"');
  });
});
