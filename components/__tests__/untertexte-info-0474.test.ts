import { describe, expect, it } from "vitest";
import { serverhindernisKurz } from "@/app/texte/serverhindernisse";
import { zahlungNaheZeitraumendeInfo, zahlungNaheZeitraumendeSatz } from "@/app/texte/abrechnungshinweise";

/* ADR 0474: im Ablauf ein kurzer Satz, der Grund im Infoknopf. */
describe("Erklaertext im Infoknopf (ADR 0474)", () => {
  it("nicht umlagefaehig: kurzer Satz, was zu tun ist im Infoknopf", () => {
    const k = serverhindernisKurz({ art: "nicht_umlagefaehig_verteilt", position: "p1", beleg: "b1", lieferant: "Firma Bau", kostenart_code: "instandhaltung" } as never);
    expect(k?.name).toBe("Firma Bau");
    expect(k?.beleg).toBe("b1");
    expect(k?.satz).toMatch(/^: .+ ist nicht umlagefähig und steht in der Abrechnung\.$/);
    /* #1784, Notiz 43: kein „trotzdem auf die Mieter verteilt“ mehr, der
       Infoknopf nennt die beiden Knoepfe darunter. */
    expect(k?.info).not.toContain("trotzdem");
    expect(k?.info).toContain("„Nicht umlegen“");
    expect(k?.info).toContain("„Umlegen“");
  });
  it("Rechnung kurz vor Ende des Zeitraums: Absender, Datum, Frage", () => {
    const h = { art: "zahlung_nahe_zeitraumende" as const, meldung: "lang", beleg_id: "b1", lieferant: "Hausmeister", rechnungsdatum: "2026-07-31", bezahlt_im_jahr: null, im_zeitraum: true, ab: "2026-06-17" };
    expect(zahlungNaheZeitraumendeSatz(h)).toBe("Hausmeister vom 31.07.2026: Wann bezahlt?");
    expect(zahlungNaheZeitraumendeInfo(h)).toContain("ab dem 17.06.2026");
  });
});
