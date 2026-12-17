import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { ApiFehler } from "@/app/anbindung";
import { profilfehlerVomServer, profilMaengel, profilstelle } from "@/components/profilformular";
import { feldteile } from "@/app/anbindung/meldung";
import { freierMangel, mangel } from "@/lib/meldungen";

/* ===========================================================================
   ADR 0334, Punkt 5; Issue #983: Maengel der Profildaten rot an ihrem Feld.
   Die Felder des Servers sind die von `ProfilEingang` (lib/server/profil.ts).
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");

const absage = (...maengel: ReturnType<typeof mangel>[]) =>
  new ApiFehler("angaben_unvollstaendig", "Die Angaben sind nicht vollständig.", undefined, maengel.map((m) => m.satz), { maengel_mit_kennung: maengel });

describe("Welches Feld der Profildaten ein Feld des Servers meint", () => {
  it("die Anschrift und die Gesellschaft liegen eine Ebene tiefer", () => {
    expect(profilstelle(feldteile("rechnungsadresse.plz"))).toBe("plz");
    expect(profilstelle(feldteile("gesellschaft.form"))).toBe("gesellschaftsform");
    expect(profilstelle(feldteile("vorname"))).toBe("vorname");
  });
  it("fehlt das Ganze, steht der Satz am ersten Feld", () => {
    expect(profilstelle(feldteile("rechnungsadresse"))).toBe("strasse");
    expect(profilstelle(feldteile("gesellschaft"))).toBe("gesellschaftsname");
  });
  it("ein unbekanntes Feld findet keine Stelle", () => {
    expect(profilstelle(feldteile("telefon"))).toBeNull();
  });
});

describe("Die Saetze des Servers je Feld", () => {
  it("aus maengel_mit_kennung, zwei an einem Feld hintereinander", () => {
    const f = absage(
      mangel("angabe_fehlt", { angabe: "plz" }, "rechnungsadresse.plz"),
      freierMangel("Die Gesellschaftsform ist keine der bekannten.", "gesellschaft.form"),
    );
    expect(profilfehlerVomServer(f)).toEqual({
      plz: "Die Postleitzahl fehlt.",
      gesellschaftsform: "Die Gesellschaftsform ist keine der bekannten.",
    });
  });
  it("nichts ohne die Liste", () => {
    expect(profilfehlerVomServer(new ApiFehler("x", "y"))).toEqual({});
    expect(profilfehlerVomServer(null)).toEqual({});
  });
});

describe("Formular und Seiten", () => {
  it("das Formular zeigt erst die einzelne Absage, dann die Liste des Servers, dann den eigenen Befund", () => {
    expect(lies("../profilformular.tsx")).toContain("fehler?.feld === feld ? fehler.message : vomServer[feld] ?? feldfehler?.[feld];");
  });
  it("die Liste unter dem Formular zeigt nur, was keinem Feld zugeordnet ist", () => {
    const m = lies("../maengelliste.tsx");
    expect(m).toContain("ordneMaengel(mitFeld, stelle!).uebrig");
    expect(m).toContain("if (mitFeld.length > 0 && maengel.length === 0) return null;");
    expect(lies("../../app/einrichtung/profil/page.tsx")).toContain("stelle={profilstelle}");
    expect(lies("../../app/(anwendung)/einstellungen/konto/page.tsx")).toContain("stelle={profilstelle}");
  });
  it("beide Seiten setzen den Cursor ins erste rote Feld", () => {
    for (const p of ["../../app/einrichtung/profil/page.tsx", "../../app/(anwendung)/einstellungen/konto/page.tsx"]) {
      expect(lies(p)).toContain("const erstesRot = PROFILFELDER.find((x) => amServer[x]);");
    }
  });
  it("die fehlende Rechtsform ohne „Bitte“ (ADR 0334, Punkt 4)", () => {
    const m = profilMaengel({ vorname: "A", nachname: "B", rechtsform: "", gesellschaftsname: "", gesellschaftsform: "", registernummer: "", strasse: "S", hausnummer: "1", plz: "12345", ort: "O", telefon: "", emailWeitere: "" } as never);
    expect(m.rechtsform).toBe("Wählen Sie, ob Sie als Privatperson oder als Gesellschaft vermieten.");
  });
});
