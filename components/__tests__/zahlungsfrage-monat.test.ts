import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  bezahltText, grenzmonatGewaehlt, jahrFuerEingabe, jahrFuerEntwurf, jahrWeichtAb, monatText, monatsauswahl, zahlungszeitraum, zeitraumSatz,
  type Zahlungseingabe, type Zahlungsfrage,
} from "../zahlungsfrage";
import { neueZahlungsangabe } from "@/lib/abfluss";
import { bezahltZeileSichtbar } from "../bezahlt-zeile";

/* ===========================================================================
   „In welchem Monat bezahlt?“ in der Rechnungsmaske (ADR 0355, Issue #1034,
   Server #1081). Der Server rechnet alles; die Maske waehlt aus und schreibt
   den Zeitraum aus. Faelle aus dem Lauf vom 2026-10-12: Haus mit
   Wirtschaftsjahr ab 01.08., Schornsteinfeger vom 16.04.2026.
   =========================================================================== */

const maske = readFileSync(new URL("../rechnungsmaske.tsx", import.meta.url), "utf8");

const frage: Zahlungsfrage = {
  gestellt: true,
  monat: null,
  grenzmonat: false,
  eingeordnet_nach: "rechnungsdatum",
  zeitraum: { von: "2025-08-01", bis: "2026-07-31" },
  objekt_id: "haus",
  monate: [
    { monat: "2025-07", von: "2024-08-01", bis: "2025-07-31", grenzmonat: false },
    { monat: "2025-08", von: "2025-08-01", bis: "2026-07-31", grenzmonat: false },
    { monat: "2026-08", von: "2026-08-01", bis: "2027-07-31", grenzmonat: false },
  ],
};

/* Rechnungsdatum und Leistungszeitraum, wie gespeichert und im Formular. */
const G = { rechnungsdatum: "2026-04-16", leistung: [] as { von: string; bis: string }[], jahr: null as number | null };

const ohneAngabe = (teil: Partial<Zahlungseingabe> = {}): Zahlungseingabe => ({
  rechnungsdatum: "2026-04-16",
  leistung: [],
  jahr: null,
  frage,
  objektId: "haus",
  monat: "",
  zahlungsdatum: "",
  gespeichert: { ...G, monat: "", zahlungsdatum: "" },
  ...teil,
});

describe("der Zeitraum unter der Frage", () => {
  it("ohne Angabe: wohin die Rechnung nach der Regel faellt, ausgeschrieben", () => {
    const z = zahlungszeitraum(ohneAngabe());
    expect(z).toEqual({ von: "2025-08-01", bis: "2026-07-31", nach: "rechnungsdatum" });
    expect(zeitraumSatz(z!)).toBe("Ohne Angabe fällt die Rechnung nach ihrem Rechnungsdatum in das Abrechnungsjahr 01.08.2025–31.07.2026.");
  });

  it("ein gewaehlter Monat: der Zeitraum dieses Monats vom Server", () => {
    const z = zahlungszeitraum(ohneAngabe({ monat: "2025-07" }));
    expect(z).toEqual({ von: "2024-08-01", bis: "2025-07-31", nach: "monat" });
    expect(zeitraumSatz(z!)).toBe("Fällt in das Abrechnungsjahr 01.08.2024–31.07.2025.");
  });

  it("ohne Objekt in der Maske kein Zeitraum", () => {
    expect(zahlungszeitraum(ohneAngabe({ objektId: "" }))).toBeNull();
    expect(zahlungszeitraum(ohneAngabe({ objektId: "", monat: "2025-08" }))).toBeNull();
  });

  it("ohne Objekt am Server (objekt_id null) kein Zeitraum, auch wenn die Maske eines hat", () => {
    expect(zahlungszeitraum(ohneAngabe({ frage: { ...frage, objekt_id: null, zeitraum: null } }))).toBeNull();
  });

  it("ein anderes Objekt als das, nach dem gerechnet ist: kein Zeitraum", () => {
    expect(zahlungszeitraum(ohneAngabe({ objektId: "anderes", monat: "2025-08" }))).toBeNull();
  });

  it("ein getipptes, nicht gespeichertes Datum: kein Zeitraum bis zum Speichern", () => {
    expect(zahlungszeitraum(ohneAngabe({ zahlungsdatum: "2025-09-03" }))).toBeNull();
    expect(zahlungszeitraum(ohneAngabe({ zahlungsdatum: "2025-09-03", monat: "2025-08" }))).toBeNull();
  });

  it("ein geleerter Monat: kein Zeitraum, der Server ordnet dann neu", () => {
    expect(zahlungszeitraum(ohneAngabe({ gespeichert: { ...G, monat: "2025-08", zahlungsdatum: "" } }))).toBeNull();
  });

  it("gespeichert und unveraendert: der Zeitraum des gespeicherten Stands", () => {
    const f = { ...frage, monat: "2025-08", eingeordnet_nach: "monat" as const };
    expect(zahlungszeitraum(ohneAngabe({ frage: f, monat: "2025-08", gespeichert: { ...G, monat: "2025-08", zahlungsdatum: "" } })))
      .toEqual({ von: "2025-08-01", bis: "2026-07-31", nach: "monat" });
  });

  it("ein gespeichertes Datum neben einem neuen Monat: kein Zeitraum, das Datum geht vor", () => {
    expect(zahlungszeitraum(ohneAngabe({
      monat: "2025-07", zahlungsdatum: "2025-08-04", gespeichert: { ...G, monat: "", zahlungsdatum: "2025-08-04" },
    }))).toBeNull();
  });

  it("ein frueher gespeichertes Jahr und der Leistungszeitraum haben eigene Saetze", () => {
    expect(zeitraumSatz({ von: "2025-08-01", bis: "2026-07-31", nach: "jahr" })).toContain("früher angegebenen Jahr");
    expect(zeitraumSatz({ von: "2025-08-01", bis: "2026-07-31", nach: "leistungszeitraum" })).toContain("Leistungszeitraum");
  });
});

describe("geaendertes Rechnungsdatum oder geaenderter Leistungszeitraum (Pruefung, Befund 4)", () => {
  const zeile = { von: "2025-08-01", bis: "2026-07-31" };
  const nachLeistung: Zahlungsfrage = { ...frage, eingeordnet_nach: "leistungszeitraum" };

  it("ein getipptes Rechnungsdatum: kein Zeitraum bis zum Speichern", () => {
    expect(zahlungszeitraum(ohneAngabe({ rechnungsdatum: "2025-07-01" }))).toBeNull();
  });

  it("ein geaenderter Leistungszeitraum: kein Zeitraum, er kann die Regel wechseln", () => {
    expect(zahlungszeitraum(ohneAngabe({ leistung: [zeile] }))).toBeNull();
    const g = { ...G, leistung: [zeile] };
    expect(zahlungszeitraum(ohneAngabe({ frage: nachLeistung, leistung: [{ von: "2024-08-01", bis: "2025-07-31" }], gespeichert: { ...g, monat: "", zahlungsdatum: "" } }))).toBeNull();
  });

  it("unveraendert, auch mit leerem „bis“ fuer denselben Tag: der gespeicherte Zeitraum", () => {
    const g = { ...G, leistung: [{ von: "2026-04-16", bis: "2026-04-16" }], monat: "", zahlungsdatum: "" };
    expect(zahlungszeitraum(ohneAngabe({ leistung: [{ von: "2026-04-16", bis: "" }], gespeichert: g }))).not.toBeNull();
  });

  it("die Reihenfolge der Zeilen zaehlt nicht, nur der ganze Zeitraum", () => {
    const a = { von: "2025-08-01", bis: "2025-12-31" };
    const b = { von: "2026-01-01", bis: "2026-07-31" };
    const g = { ...G, leistung: [a, b], monat: "", zahlungsdatum: "" };
    expect(zahlungszeitraum(ohneAngabe({ frage: nachLeistung, leistung: [b, a], gespeichert: g }))).not.toBeNull();
  });

  it("ein unbekannter gespeicherter Zeitraum (null): kein Zeitraum, solange ohne Angabe eingeordnet ist", () => {
    expect(zahlungszeitraum(ohneAngabe({ gespeichert: { ...G, leistung: null, monat: "", zahlungsdatum: "" } }))).toBeNull();
  });

  it("nach dem Leistungszeitraum eingeordnet: ein anderes Rechnungsdatum aendert nichts", () => {
    const g = { ...G, leistung: [zeile], monat: "", zahlungsdatum: "" };
    expect(zahlungszeitraum(ohneAngabe({ frage: nachLeistung, leistung: [zeile], rechnungsdatum: "2025-01-01", gespeichert: g }))).not.toBeNull();
  });

  it("mit gespeichertem Monat oder einem eben gewaehlten zaehlen beide nicht", () => {
    const f = { ...frage, monat: "2025-08", eingeordnet_nach: "monat" as const };
    expect(zahlungszeitraum(ohneAngabe({ frage: f, monat: "2025-08", rechnungsdatum: "2025-01-01", leistung: [zeile], gespeichert: { ...G, monat: "2025-08", zahlungsdatum: "" } }))).not.toBeNull();
    expect(zahlungszeitraum(ohneAngabe({ monat: "2025-07", rechnungsdatum: "2025-01-01", leistung: [zeile] }))).not.toBeNull();
  });

  it("die Maske nimmt die Kostenzeilen des Belegs, sonst die Zeilen der Lesung", () => {
    expect(maske).toContain("leistung: b.positionen.length > 0 ? b.positionen.map((p) => ({ von: p.leistungszeitraum_von, bis: p.leistungszeitraum_bis })) : null,");
    expect(maske).toContain("setGespeicherteZahlung((g) => ({ ...g, leistung: zeilen }));");
    expect(maske).toContain("leistung: positionen.map((p) => ({ von: p.von, bis: p.bis })),");
  });
});

describe("der Grenzmonat", () => {
  const mitGrenze: Zahlungsfrage = {
    ...frage,
    monate: [...frage.monate, { monat: "2025-09", von: null, bis: null, grenzmonat: true }],
  };

  it("ein Grenzmonat fragt nach dem Tag und hat keinen Zeitraum", () => {
    const a = ohneAngabe({ frage: mitGrenze, monat: "2025-09" });
    expect(grenzmonatGewaehlt(a)).toBe(true);
    expect(zahlungszeitraum(a)).toBeNull();
  });

  it("ein gewoehnlicher Monat nicht", () => {
    expect(grenzmonatGewaehlt(ohneAngabe({ frage: mitGrenze, monat: "2025-08" }))).toBe(false);
  });

  it("ein gespeicherter Grenzmonat ausserhalb der Auswahl nach `grenzmonat` am Beleg", () => {
    const f = { ...frage, monat: "2021-03", grenzmonat: true };
    expect(grenzmonatGewaehlt(ohneAngabe({ frage: f, monat: "2021-03", gespeichert: { ...G, monat: "2021-03", zahlungsdatum: "" } }))).toBe(true);
  });

  it("ohne Objekt kein Grenzmonat", () => {
    expect(grenzmonatGewaehlt(ohneAngabe({ frage: mitGrenze, monat: "2025-09", objektId: "" }))).toBe(false);
  });

  it("die Maske zeigt den Satz und das Datumsfeld", () => {
    expect(maske).toContain("{imGrenzmonat ? (");
    expect(maske).toContain("{ZAHLUNGSFRAGE_TEXT.grenzmonat}");
  });
});

describe("die Auswahl", () => {
  it("kein Monat ist vorbelegt, die Monate in Worten", () => {
    const m = monatsauswahl(frage, "");
    expect(m[0]).toEqual({ wert: "", text: "nicht angegeben" });
    expect(m.map((x) => x.text)).toEqual(["nicht angegeben", "Juli 2025", "August 2025", "August 2026"]);
  });

  it("ein Monat im Formular, den die Liste nicht hat, steht trotzdem darin", () => {
    expect(monatsauswahl(frage, "2021-03").map((x) => x.wert)).toContain("2021-03");
  });

  it("monatText ohne Verschiebung durch die Zeitzone", () => {
    expect(monatText("2025-08")).toBe("August 2025");
    expect(monatText("2026-01")).toBe("Januar 2026");
  });
});

describe("was die Maske schickt", () => {
  it("den Monat, ein Jahr nie, ausser null neben einem Zahlungsdatum", () => {
    expect(maske).toContain("bezahlt_im_monat: bezahltMonatFuerEingabe(),");
    const eingabe = maske.slice(maske.indexOf("function alsEingabe("), maske.indexOf("/* Was noch offen ist"));
    expect(eingabe.match(/bezahlt_im_jahr/g)).toHaveLength(1);
    expect(eingabe).toContain("...(jahrGesendet !== undefined ? { bezahlt_im_jahr: jahrGesendet } : {}),");
    expect(eingabe).toContain("bruttoCent, zahlungsdatum, gespeichertesDatum: gespeicherteZahlung.zahlungsdatum,");
  });

  it("der Entwurf traegt ein gespeichertes Jahr nur ohne Monat und Datum weiter", () => {
    expect(jahrFuerEntwurf({ bruttoCent: 100, monat: "", zahlungsdatum: "", jahr: 2024 })).toBe(2024);
    expect(jahrFuerEntwurf({ bruttoCent: 100, monat: "2025-08", zahlungsdatum: "", jahr: 2024 })).toBeNull();
    expect(jahrFuerEntwurf({ bruttoCent: 100, monat: "", zahlungsdatum: "2025-09-03", jahr: 2024 })).toBeNull();
    expect(jahrFuerEntwurf({ bruttoCent: 0, monat: "", zahlungsdatum: "", jahr: 2024 })).toBeNull();
  });

  it("ein Mangel am Monat steht an der Zeile „Bezahlt“", () => {
    expect(maske).toContain('bezahlt_im_monat: "bezahlt",');
  });

  it("jede Aenderung setzt den Merker", () => {
    expect(maske).toMatch(/onChange=\{\(e\) => \{\n\s+geaendert\(\);\n\s+const neuerMonat = e\.target\.value;\n\s+setBezahltMonat\(neuerMonat\);/);
    expect(maske).toContain("onChange={(e) => { geaendert(); setZahlungsdatum(e.target.value); }}");
  });

  it("kein Haken mit vorbelegtem Jahr mehr", () => {
    expect(maske).not.toContain("Bezahlt im Abrechnungsjahr ${");
    expect(maske).not.toContain("zahlungsjahre()");
  });
});

describe("ein Zahlungsdatum neben einem alten Jahr (Pruefung, Befund 7)", () => {
  /* Wirtschaftsjahr ab 01.08.; ein frueher gespeichertes Jahr 2024 heisst
     01.08.2024 bis 31.07.2025. Das Datum 03.09.2025 liegt nicht darin. */
  const beginn = { monat: 8, tag: 1 };
  const altesJahr = { zahlungsdatum: null, bezahltImMonat: null, bezahltImJahr: 2024 };

  it("mit einem Datum schickt die Maske das Jahr als null, ohne Datum nicht", () => {
    expect(jahrFuerEingabe({ bruttoCent: 2374, zahlungsdatum: "2025-09-03", geprueft: true, objektGleich: true, gespeichertesDatum: "" })).toBeNull();
    expect(jahrFuerEingabe({ bruttoCent: 2374, zahlungsdatum: "", geprueft: true, objektGleich: true, gespeichertesDatum: "" })).toBeUndefined();
    expect(jahrFuerEingabe({ bruttoCent: 0, zahlungsdatum: "2025-09-03", geprueft: true, objektGleich: true, gespeichertesDatum: "" })).toBeUndefined();
  });

  it("der Server nimmt es so an: Datum gesetzt, Jahr geleert, kein Mangel", () => {
    const r = neueZahlungsangabe(altesJahr, { zahlungsdatum: "2025-09-03", bezahlt_im_monat: null, bezahlt_im_jahr: null }, beginn, 2026);
    expect(r).toEqual({ ok: true, zahlungsdatum: "2025-09-03", bezahltImMonat: null, bezahltImJahr: null });
  });

  it("ohne das null waere es ein Mangel", () => {
    const r = neueZahlungsangabe(altesJahr, { zahlungsdatum: "2025-09-03", bezahlt_im_monat: null }, beginn, 2026);
    expect(r.ok).toBe(false);
  });

  it("mit Datum und passendem Monat ebenso angenommen, der Monat bleibt", () => {
    const r = neueZahlungsangabe(altesJahr, { zahlungsdatum: "2025-09-03", bezahlt_im_monat: "2025-09", bezahlt_im_jahr: null }, beginn, 2026);
    expect(r).toEqual({ ok: true, zahlungsdatum: "2025-09-03", bezahltImMonat: "2025-09", bezahltImJahr: null });
  });
});

describe("das Jahr aus einem Entwurf von vor ADR 0355 (Pruefung, Befund 8)", () => {
  const beginn = { monat: 8, tag: 1 };

  it("die Maske nimmt das Jahr aus dem Entwurf, nicht vom Beleg", () => {
    expect(maske).toContain("if (e.bezahlt_im_jahr !== null) setJahrImFormular(e.bezahlt_im_jahr);");
    expect(maske).toContain("jahrFuerEntwurf({ bruttoCent: centAus(brutto), monat: bezahltMonat, zahlungsdatum, jahr: jahrImFormular })");
  });

  it("beim Bestaetigen geht ein Jahr aus dem Entwurf mit, das der Beleg nicht hat", () => {
    expect(jahrFuerEingabe({ bruttoCent: 2374, zahlungsdatum: "", geprueft: true, objektGleich: true, gespeichertesDatum: "", monat: "", jahr: 2025, gespeichertesJahr: null })).toBe(2025);
    /* Und der Server nimmt es an: der Monat geht als null mit, das Jahr leert nichts. */
    const r = neueZahlungsangabe({ zahlungsdatum: null, bezahltImMonat: null, bezahltImJahr: null },
      { zahlungsdatum: null, bezahlt_im_monat: null, bezahlt_im_jahr: 2025 }, beginn, 2026);
    expect(r).toEqual({ ok: true, zahlungsdatum: null, bezahltImMonat: null, bezahltImJahr: 2025 });
  });

  it("dasselbe Jahr wie am Beleg geht nicht mit; ein Monat oder ein Datum gehen vor", () => {
    expect(jahrFuerEingabe({ bruttoCent: 2374, zahlungsdatum: "", geprueft: true, objektGleich: true, gespeichertesDatum: "", monat: "", jahr: 2025, gespeichertesJahr: 2025 })).toBeUndefined();
    expect(jahrFuerEingabe({ bruttoCent: 2374, zahlungsdatum: "", geprueft: true, objektGleich: true, gespeichertesDatum: "", monat: "2025-08", jahr: 2025, gespeichertesJahr: null })).toBeUndefined();
    expect(jahrFuerEingabe({ bruttoCent: 2374, zahlungsdatum: "2025-09-03", geprueft: true, objektGleich: true, gespeichertesDatum: "", monat: "", jahr: 2025, gespeichertesJahr: null })).toBeNull();
  });

  /* Runde 2, Befund 2: bis dahin leerte ein Entwurf ohne Jahr ein Jahr, das
     spaeter am Beleg gesetzt wurde, etwa ueber den Haken in der Liste. */
  it("ein Entwurf ohne Jahr leert kein Jahr am Beleg", () => {
    expect(jahrFuerEingabe({ bruttoCent: 2374, zahlungsdatum: "", geprueft: true, objektGleich: true, gespeichertesDatum: "", monat: "", jahr: null, gespeichertesJahr: 2024 })).toBeUndefined();
    expect(jahrWeichtAb({ jahr: null, gespeichertesJahr: 2024 })).toBe(false);
    expect(maske).toContain("if (e.bezahlt_im_jahr !== null) setJahrImFormular(e.bezahlt_im_jahr);");
  });

  it("solange ein abweichendes Jahr mitgeht, kein Zeitraum", () => {
    const g = { ...G, jahr: 2024, monat: "", zahlungsdatum: "" };
    expect(zahlungszeitraum(ohneAngabe({ jahr: 2025, gespeichert: g }))).toBeNull();
    /* Dasselbe Jahr, oder keines: der gespeicherte Zeitraum gilt. */
    expect(zahlungszeitraum(ohneAngabe({ jahr: 2024, gespeichert: g }))).not.toBeNull();
    expect(zahlungszeitraum(ohneAngabe({ jahr: null, gespeichert: g }))).not.toBeNull();
    /* Ein eben gewaehlter Monat geht dem Jahr vor. */
    expect(zahlungszeitraum(ohneAngabe({ jahr: 2025, monat: "2025-08", gespeichert: g }))).not.toBeNull();
  });

  it("die Maske gibt dafuer das Jahr im Formular und das gespeicherte mit", () => {
    expect(maske).toContain("jahr: jahrImFormular,\n  };");
    expect(maske).toContain("leistung: gespeicherteZahlung.leistung, jahr: gespeicherteZahlung.jahr,");
  });
});

describe("ob die Zeile dasteht", () => {
  it("sagt der Server nein (fuer dasselbe Objekt), steht sie nicht da", () => {
    expect(bezahltZeileSichtbar({ leistung: false, bruttoCent: 100, fehlerAmFeld: false, gestellt: false })).toBe(false);
  });
  it("ausser er bemaengelt gerade die Zahlung", () => {
    expect(bezahltZeileSichtbar({ leistung: false, bruttoCent: 100, fehlerAmFeld: true, gestellt: false })).toBe(true);
  });
  it("ohne Antwort des Servers gilt die Regel der Maske", () => {
    expect(bezahltZeileSichtbar({ leistung: false, bruttoCent: 100, fehlerAmFeld: false, gestellt: null })).toBe(true);
    expect(bezahltZeileSichtbar({ leistung: true, bruttoCent: 100, fehlerAmFeld: false, gestellt: null })).toBe(false);
  });
});

describe("die geprufte Rechnung", () => {
  it("nennt Datum, sonst Monat, sonst ein frueheres Jahr", () => {
    expect(bezahltText({ zahlungsdatum: "2025-08-04", bezahlt_im_monat: "2025-08", bezahlt_im_jahr: null })).toBe("am 04.08.2025");
    expect(bezahltText({ zahlungsdatum: null, bezahlt_im_monat: "2025-08", bezahlt_im_jahr: null })).toBe("im August 2025");
    expect(bezahltText({ zahlungsdatum: null, bezahlt_im_monat: null, bezahlt_im_jahr: 2025 })).toBe("im Abrechnungsjahr 2025");
    expect(bezahltText({ zahlungsdatum: null, bezahlt_im_monat: null, bezahlt_im_jahr: null })).toBe("nicht angegeben");
  });
  it("mit dem Zeitraum nur, wenn der Server nach dem Objekt der Rechnung gerechnet hat", () => {
    expect(maske).toContain("b.zahlungsfrage?.zeitraum && b.zahlungsfrage.objekt_id === b.objekt_id");
  });
});
