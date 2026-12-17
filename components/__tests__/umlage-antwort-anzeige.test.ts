import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* ===========================================================================
   Issue #790, ADR 0317 (#857): die Antwort auf die Rueckfrage zur
   Umlagefaehigkeit liegt an der Kostenposition. Die Maske haelt sie im
   Entwurf, setzt sie bei einer anderen Kostenart zurueck und zeigt sie in der
   Uebersicht einer geprueften Rechnung.
   =========================================================================== */

const m = readFileSync(new URL("../rechnungsmaske.tsx", import.meta.url), "utf8");

describe("Antwort auf die Umlage-Rueckfrage", () => {
  it("der Entwurf liest und schreibt sie", () => {
    expect(m).toContain('klaerung_antwort: p.klaerung_antwort ?? "",');
    expect(m).toContain("klaerung_antwort: p.klaerung_antwort || null,");
  });
  it("auch die Knoepfe unter Infrage kommen setzen sie zurueck", () => {
    /* Seit Runde 6 der Pruefung ueber `beiKostenartwechsel` (components/kostenart-wechsel.ts). */
    expect(m).toContain("onClick={() => kostenartGewaehlt(p, i, c)}"); // seit #1192 ueber kostenartSetzen
    expect(m).toContain("...beiKostenartwechsel(code),");
    expect(readFileSync(new URL("../kostenart-wechsel.ts", import.meta.url), "utf8")).toContain('klaerung_antwort: "",');
  });
  it("der Schluessel nicht umlagefaehig beantwortet sie mit, nur bei Rueckfrage", () => {
    /* Seit Befund 6 der Pruefung in components/mit-antwort.ts. */
    expect(readFileSync(new URL("../mit-antwort.ts", import.meta.url), "utf8")).toContain('? { umlageschluessel, klaerung_antwort: "nicht_umlagefaehig" }');
    /* Seit ADR 0357 dazu die Anteile, wenn es eine Direktzuordnung wird. */
    expect(m).toContain("aenderePosition(p.schluessel, mitAnteilsvorlage(praxis, p, mitAntwort(p, vorschlag)))");
  });
  it("die Uebersicht nennt sie, und eine fehlende ist offen", () => {
    expect(m).toContain('beschriftung: "Umlegen?", wert: antwortWort(p.klaerung_antwort), pflicht: true');
    expect(m).toContain("Rückfrage offen: darf sie umgelegt werden?");
  });
  it("der Satz zur Freigabe verspricht nichts mehr (Luecke in #793)", () => {
    expect(m).not.toContain("Mit der Freigabe der Abrechnung gilt sie als geprüft.");
  });
});
