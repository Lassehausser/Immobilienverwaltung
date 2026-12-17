import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { ApiFehler } from "@/app/anbindung";
import { feldteile, maengelMitFeld } from "@/app/anbindung/meldung";
import { anPosition, ordneMaengel } from "@/components/maengel-am-feld";
import { rechnungsstelle } from "@/components/rechnungsmaske";
import { mangel, freierMangel } from "@/lib/meldungen";

/* ===========================================================================
   ADR 0334, Punkt 5; Issue #983: ein Mangel steht rot an seinem Feld, mit
   Satz. Der Server nennt das Feld (`maengel_mit_kennung`), die Maske weiss,
   welches ihrer Felder das ist.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");

describe("Was die Anbindung aus der Absage liest", () => {
  it("die Maengel mit Feld aus dem Rumpf", () => {
    const m = mangel("angabe_fehlt", { angabe: "lieferant" }, "lieferant");
    const f = new ApiFehler("angaben_unvollstaendig", "Die Angaben sind nicht vollständig.", undefined, [m.satz], { maengel_mit_kennung: [m] });
    expect(maengelMitFeld(f)).toEqual([m]);
  });
  it("nichts, wo der Server sie nicht schickt", () => {
    expect(maengelMitFeld(new ApiFehler("x", "y", undefined, ["Satz"]))).toEqual([]);
    expect(maengelMitFeld(new ApiFehler("x", "y", undefined, undefined, { maengel_mit_kennung: "kaputt" }))).toEqual([]);
    expect(maengelMitFeld(new Error("z"))).toEqual([]);
  });
  it("die Nummern im Feld zaehlen ab 1 und bleiben Zahlen", () => {
    expect(feldteile("position.2.betrag_cent")).toEqual(["position", 2, "betrag_cent"]);
  });
});

describe("Welche Angabe der Rechnung ein Feld meint", () => {
  const gesendet = ["a", "b"];
  it("Kopfangaben", () => {
    expect(rechnungsstelle(["lieferant"], gesendet, false)).toBe("lieferant");
    expect(rechnungsstelle(["bruttobetrag_cent"], gesendet, false)).toBe("bruttobetrag");
    expect(rechnungsstelle(["zahlungsdatum"], gesendet, false)).toBe("bezahlt");
    expect(rechnungsstelle(["positionen"], gesendet, false)).toBeNull();
  });
  it("eine Position ueber den Schluessel der Zeile, nicht ueber die Nummer", () => {
    expect(rechnungsstelle(["position", 2, "leistungszeitraum"], gesendet, false)).toBe("b.zeitraum");
    expect(rechnungsstelle(["position", 1, "kostenart_code"], gesendet, false)).toBe("a.kostenart");
    expect(rechnungsstelle(["position", 3, "betrag_cent"], gesendet, false)).toBeNull();
  });
  it("ohne eigenes Feld an die Zeile", () => {
    expect(rechnungsstelle(["position", 1, "betraege_je_einheit"], gesendet, false)).toBe("a");
    expect(rechnungsstelle(["position", 1], gesendet, false)).toBe("a");
  });
  it("bei einer einzigen Kostenart ist ihr Betrag der Gesamtbetrag", () => {
    expect(rechnungsstelle(["position", 1, "betrag_cent"], ["a"], true)).toBe("bruttobetrag");
  });
});

describe("Maengel an ihre Stelle", () => {
  it("mit Feld an die Stelle, ohne an den Knopf", () => {
    const orte = ordneMaengel(
      [
        mangel("angabe_fehlt", { angabe: "rechnungsdatum" }, "rechnungsdatum"),
        mangel("keine_position", {}, "positionen"),
        freierMangel("Ohne Feld."),
      ],
      (t) => rechnungsstelle(t, [], false),
    );
    expect(orte.amFeld).toEqual({ rechnungsdatum: ["Das Rechnungsdatum fehlt."] });
    expect(orte.uebrig).toEqual(["Die Rechnung hat keine Position.", "Ohne Feld."]);
  });
  it("nur Saetze: am Anfang „Position N“ erkannt, mit der Nummer des Servers", () => {
    const orte = anPosition(["Position 2: die Kostenart fehlt.", "Das Rechnungsdatum fehlt."], (nr) => ["a", "c"][nr - 1] ?? null);
    expect(orte.amFeld).toEqual({ c: ["Position 2: die Kostenart fehlt."] });
    expect(orte.uebrig).toEqual(["Das Rechnungsdatum fehlt."]);
  });
});

describe("Die Maske", () => {
  const q = lies("../rechnungsmaske.tsx");
  it("merkt sich beim Absenden, welche Zeilen in welcher Reihenfolge gehen", () => {
    expect(q).toContain('const gesendet = bruttoCent === 0 || selbst ? [] : positionen.filter(gehtMit).map((p) => p.schluessel);');
  });
  it("zeigt den Satz am Feld, sonst rot darunter, und nie Rot ohne Satz", () => {
    expect(q).toContain("{a.feld(ungelesen || markiert(a) ? \"pruefen\" : undefined, satz)}");
    expect(q).toContain('{satz && !a.fehlerImFeld ? <p className="mt-a1 text-klein text-red">{satz}</p> : null}');
  });
  it("eine Angabe mit Mangel steht als Feld, nicht als fertige Zeile", () => {
    expect(q).toContain("if (geoeffnet.has(a.k) || a.anzeige === null || satzAm(a.k)) return false;");
  });
  it("rollt zum ersten roten Feld und klappt betroffene Zeilen auf", () => {
    expect(q).toContain('springe("[data-rot]")');
    expect(q).toContain("setAufgeklappt((a) => new Set([...a, ...betroffen]));");
  });
});

describe("Der Nachbau", () => {
  it("schickt die Maengel der Rechnung mit Kennung und Feld aus dem Katalog", () => {
    const m = lies("../../app/anbindung/mock.ts");
    expect(m).toContain('import { freierMangel, mangel, satzZu, type Mangel, type Meldungskennung, type WerteZu } from "@/lib/meldungen";');
    expect(m).toContain("maengel_mit_kennung: mitFeld,");
  });
});
