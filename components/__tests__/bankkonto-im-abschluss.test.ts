import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/* Nico, 2026-11-05: im Abschluss stand bei jedem Mieter rot „kein Bankkonto
   hinterlegt“, obwohl der Server das Konto aus der eigenen Abrechnung
   vorschlaegt (ADR 0369, Punkt 4). Jetzt fragt jede Zeile, ob es stimmt. */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");
const zeile = lies("../abrechnung-an-mieter.tsx");
const abschluss = lies("../../app/(anwendung)/abrechnungen/[id]/(lauf)/abschluss/page.tsx");

describe("Bankkonto im Abschluss", () => {
  it("der Abschluss nimmt den Vorschlag aus der Pruefung, wenn das Bankkonto fehlt oder ans Objekt gehoert (#1568)", () => {
    expect(abschluss).toContain('setKontovorschlag(v && (v.ziel === "objekt" || (x.ausgangsmaengel ?? []).some((m) => m.art === "kein_zahlungskonto")) ? v : null);');
  });
  it("einmal ueber der Liste gefragt, nicht je Mieter, als Auswahl (#1568)", () => {
    expect(abschluss.match(/<Bankkontowahl /g)).toHaveLength(1);
    expect(abschluss).not.toContain("function Bankkontofrage");
    expect(zeile).not.toContain("auf dieses Bankkonto");
  });
  it("bis zur Antwort wartet die Zeile, ohne roten Kasten fuer das fehlende Bankkonto", () => {
    expect(abschluss).toContain("kontoOffen={kontovorschlag !== null}");
    expect(zeile).toContain("disabled={laeuft !== null || !stand || kontoOffen}");
    expect(zeile).toContain('.filter((e) => !(kontoOffen && e.art === "kein_zahlungskonto"))');
    expect(zeile).toContain("{fehler && (maengel.length === 0 || mangelliste.length > 0) ? (");
  });
});

describe("Nach dem Erstellen nur „Ansehen“ (Nico, 2026-11-05)", () => {
  it("Freigeben und Neu erstellen stehen am Dokument, unter dem PDF", () => {
    const vorPdf = zeile.slice(zeile.indexOf("{entwurf ? ("), zeile.indexOf(") : geltend ? ("));
    expect(vorPdf).not.toContain('"Freigeben"');
    expect(vorPdf).not.toContain('"Neu erstellen"');
    const pdf = zeile.slice(zeile.indexOf("Das PDF, eingebettet"), zeile.indexOf("--- Versand ---"));
    expect(pdf).toContain("{entwurf && ansicht.fassungId === entwurf.id ? (");
    expect(pdf).toContain('"Freigeben"');
    expect(pdf).toContain('"Neu erstellen"');
  });
  it("fertig: nur Auge und Senden; Berichtigen unter dem geoeffneten PDF", () => {
    const fertig = zeile.slice(zeile.indexOf(") : geltend ? ("), zeile.indexOf("Das PDF, eingebettet"));
    expect(fertig).not.toContain('"Berichtigte Abrechnung erstellen"');
    const pdf = zeile.slice(zeile.indexOf("Das PDF, eingebettet"), zeile.indexOf("--- Versand ---"));
    expect(pdf).toContain("{!entwurf && geltend && ansicht.fassungId === geltend.id && berichtigung ? (");
    expect(pdf).toContain('"Berichtigte Abrechnung erstellen"');
  });
  it("neben dem Entwurf bleibt die geltende Abrechnung zu sehen", () => {
    expect(zeile).toContain("Es gilt die Abrechnung vom {freigegebenAm(geltend)}");
  });
  it("Senden: Teilen ueber das Geraet, gesperrt ohne; das Menue deckend", () => {
    expect(zeile).toContain('text: "Teilen"');
    expect(zeile).toContain("await navigator.share({ files: [datei], title: d.dateiname });");
    const menue = readFileSync(new URL("../sendemenue.tsx", import.meta.url), "utf8");
    expect(menue).toContain("bg-[var(--glas-schwebend)]");
    expect(menue).not.toContain("bg-[var(--glas-leiste)]");
    expect(menue).toContain("if (e.gesperrt) return;");
    /* Der Grund steht beim Drueberfahren im Eintrag, nicht als `title`. */
    expect(menue).not.toContain("title={e.gesperrt}");
    expect(menue).toContain("group-hover:block");
    expect(menue).toContain("aria-describedby={e.gesperrt ?");
  });
});
