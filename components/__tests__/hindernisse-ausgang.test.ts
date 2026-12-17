import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { ApiFehler } from "@/app/anbindung";
import { maengelMitArt } from "../abrechnung-an-mieter";

/* ===========================================================================
   Issue #796, ADR 0316: beim Erzeugen ein Weg je Mangel, an der Kennung vom
   Server statt am Wortlaut; und vor "Trotzdem verteilen" einer nie
   umlagefaehigen Kostenart eine Warnung, ohne die Rechtsgrundlage je als
   geprueft zu zeigen.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");

describe("Die Maengel beim Erzeugen", () => {
  it("nimmt die Kennung vom Server, wenn sie da ist", () => {
    const f = new ApiFehler("angaben_unvollstaendig", "x", undefined, ["Satz A"], {
      maengel_mit_art: [{ art: "kein_zahlungskonto", satz: "Satz A", objekt: "o1" }],
    });
    expect(maengelMitArt(f, ["Satz A"])).toEqual([{ art: "kein_zahlungskonto", satz: "Satz A" }]);
  });
  it("kennt eine unbekannte Art nicht und zeigt dann keinen Weg", () => {
    const f = new ApiFehler("angaben_unvollstaendig", "x", undefined, ["S"], { maengel_mit_art: [{ art: "neu", satz: "S" }] });
    expect(maengelMitArt(f, ["S"])).toEqual([{ art: null, satz: "S" }]);
  });
  it("erkennt die Art ohne Kennung weiter am Satz", () => {
    const f = new ApiFehler("angaben_unvollstaendig", "x", undefined, ["Ihr Profil fehlt. Ohne Absender entsteht kein Dokument."]);
    expect(maengelMitArt(f, f.maengel ?? [])[0].art).toBe("profil_fehlt");
  });
  it("zeigt je Mangel genau seinen Weg", () => {
    const q = lies("../abrechnung-an-mieter.tsx");
    expect(q).toContain('{e.art === "kein_zahlungskonto" ? (');
    expect(q).toContain('e.art === "anschrift_nach_auszug" && !anschriftOffen ? (');
    expect(q).not.toContain('maengel.some((t) => t.includes("Konto für Zahlungen"))');
  });
});

describe("Warnung vor dem Verteilen", () => {
  const q = lies("../hinderniswege.tsx");
  it("fragt erst nach, wenn die Kostenart nie umlagefaehig ist", () => {
    expect(q).toContain("const warnen = h.nie_umlagefaehig !== false;");
    expect(q).toContain("onClick={() => (warnen ? setWarnt(true) : tue(() => api().umlageBestaetigen(h.position)))}");
    expect(q).toContain("Ja, umlegen");
  });
  it("nennt die Rechtsgrundlage nie als geprueft", () => {
    expect(q).toContain("rechtlich nicht geprüft");
    expect(q).not.toContain("pruefstatus === \"belegt\" ?");
  });
});

/* Issue #797, ADR 0316 Punkt 3: nach dem Auszug darf die Abrechnung an die
   bisherige Anschrift gehen; erst ein Hinweis, ohne Ende eine Warnung. */
describe("An die bisherige Anschrift nach dem Auszug", () => {
  const q = lies("../abrechnung-an-mieter.tsx");
  it("bietet den Ausweg neben dem Eintragen, mit Hinweis vor dem Speichern", () => {
    expect(q).toContain("An die bisherige Anschrift");
    expect(q).toContain("erreicht sie die Abrechnung an der bisherigen Anschrift womöglich nicht.");
    expect(q).toContain("api().anschriftNachAuszugWohnung(m.mietverhaeltnisId, true)");
  });
  it("warnt, wenn das Mietverhaeltnis kein Ende hat, ohne abzulehnen", () => {
    expect(q).toContain("setOhneEnde(r.ohne_ende);");
    expect(q).toContain("die Wahl gilt erst, wenn eines eingetragen ist.");
  });
  it("schickt die Wahl statt einer Anschrift an denselben Zugang", () => {
    expect(lies("../../app/anbindung/http.ts")).toContain("koerper: { an_wohnungsanschrift: an },");
  });
});
