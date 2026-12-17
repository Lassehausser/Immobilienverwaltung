import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import type { Beleg } from "@/app/anbindung";
import { nochVerbindbar, verbindbar } from "../dokumente-verbinden";

/* ===========================================================================
   Issue #682, ADR 0302: zwei Dokumente derselben Station von Hand verbinden.
   Zur Auswahl stehen Koepfe aus demselben Schritt und zu demselben Objekt,
   weder geprueft noch uebernommen (Vorgabe von Lasse in #682).
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");

function beleg(teil: Partial<Beleg>): Beleg {
  return { id: "a", objekt_id: "o1", erklaerte_art: "mietvertrag", vom_nutzer_geprueft: false, uebernahme: "nicht_uebernommen", ...teil } as Beleg;
}

describe("Welche Dokumente sich verbinden lassen", () => {
  const kopf = beleg({ id: "kopf" });
  it("nimmt ein ungeprueftes aus demselben Schritt und Objekt", () => {
    expect(verbindbar(kopf, [kopf, beleg({ id: "b" })]).map((x) => x.id)).toEqual(["b"]);
  });
  it("laesst einen anderen Schritt, ein anderes Objekt und sich selbst weg", () => {
    expect(verbindbar(kopf, [
      kopf,
      beleg({ id: "c", erklaerte_art: "rechnung" }),
      beleg({ id: "d", objekt_id: "o2" }),
    ])).toEqual([]);
  });
  it("laesst Geprueftes und Uebernommenes weg, auch ohne Pruefen uebernommenes", () => {
    expect(verbindbar(kopf, [
      beleg({ id: "e", vom_nutzer_geprueft: true }),
      beleg({ id: "f", uebernahme: "geprueft" }),
      beleg({ id: "g", uebernahme: "ungeprueft" }),
    ])).toEqual([]);
  });
  it("bietet an einem Dokument ohne Schritt oder einem uebernommenen nichts an", () => {
    expect(nochVerbindbar(beleg({ erklaerte_art: null }))).toBe(false);
    expect(nochVerbindbar(beleg({ uebernahme: "ungeprueft" }))).toBe(false);
    expect(verbindbar(beleg({ id: "x", uebernahme: "ungeprueft" }), [beleg({ id: "b" })])).toEqual([]);
  });
  it("gilt fuer zwei Dokumente im Eingang, beide ohne Objekt", () => {
    expect(verbindbar(beleg({ id: "k", objekt_id: null }), [beleg({ id: "b", objekt_id: null })]).map((x) => x.id)).toEqual(["b"]);
  });
});

describe("Nach dem Verbinden", () => {
  const q = lies("../dokumente-verbinden.tsx");
  it("liest am Kopf nach, bis nichts mehr nachzulesen ist", () => {
    expect(q).toContain("const a = await api().belegAuslesen(ergebnis.kopf_id);");
    expect(q).toContain("if (!a.noch_nachzulesen) break;");
  });
  it("zeigt die Saetze des Servers, verbunden ist trotzdem", () => {
    expect(q).toContain("setHinweise(ergebnis.hinweise);");
    expect(q).toContain("{h.text}");
  });
  it("haengt an beiden Stellen: Pruefseite und Dokumentseite", () => {
    expect(lies("../dokument-dateien.tsx")).toContain("<DokumenteVerbinden beleg={beleg} onGeaendert={onGeaendert} leise={leise} />");
    expect(lies("../../app/(anwendung)/dokumente/[id]/page.tsx")).toContain('<DokumenteVerbinden key="verbinden" beleg={beleg}');
  });
  it("schickt den zweiten Kopf als mit an den Kopf des vorderen", () => {
    expect(lies("../../app/anbindung/http.ts")).toContain('pfad(ZUGANG.belegeVerbinden, { id }), { methode: "POST", koerper: { mit } }');
  });
});
