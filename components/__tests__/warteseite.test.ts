import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { dokumentauswahl, dokumentzeilen, erledigt, mussWarten, naechsterVersuch, restzeitText } from "@/components/warteseite";
import { ABRECHNUNGSANGEBOT, abrechnungsangebot } from "@/app/einrichtung/upload/mietvertraege/pruefen/angebot";

/* ===========================================================================
   ADR 0326, Issue #904: erst lesen, dann prüfen. Vor der Prüfseite einer
   Station steht eine Warteseite, solange gelesen oder zusammengefügt wird;
   ist sie bereit, kommt die Prüfseite von selbst, und die Leiste meldet
   „bereit zum Prüfen“ dort, wo der Vermieter gerade ist.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");

const station = (teil: Record<string, unknown> = {}) => ({
  stufe: "betriebskostenabrechnung", insgesamt: 10, gelesen: 4, gescheitert: 0, offen: 4, wird_gelesen: 2,
  nicht_lesbar: [], offene_blaetter: [], zusammengefuegt: false, nachzulesen: [], noch_nachzulesen: 0,
  nicht_nachgelesen: 0, zu_gross: false, fertig: false, zustand: "lesen", restzeit: null, ...teil,
}) as never;

describe("Wann gewartet wird", () => {
  it("solange der Server liest oder zusammenfügt", () => {
    expect(mussWarten(station(), false)).toBe(true);
    expect(mussWarten(station({ wird_gelesen: 0, offen: 0, zustand: "zusammenfuegen" }), false)).toBe(true);
  });
  it("solange der Lesevorgang hier läuft, auch wenn der Server noch nichts angefangen hat", () => {
    expect(mussWarten(station({ wird_gelesen: 0, offen: 6 }), true)).toBe(true);
  });
  it("nicht bei einer Station, an der niemand liest (nie abgeschickt): sonst bliebe die Seite stehen", () => {
    expect(mussWarten(station({ wird_gelesen: 0, offen: 6 }), false)).toBe(false);
  });
  it("nicht, wenn sie bereit ist oder keine Blätter hat", () => {
    expect(mussWarten(station({ zustand: "bereit", fertig: true }), true)).toBe(false);
    expect(mussWarten(station({ insgesamt: 0 }), true)).toBe(false);
    expect(mussWarten(undefined, true)).toBe(false);
  });
});

describe("Was die Warteseite zeigt", () => {
  it("erledigt zählt gelesene und endgültig gescheiterte Blätter", () => {
    expect(erledigt({ insgesamt: 10, offen: 4, wird_gelesen: 2, gescheitert: 1 })).toBe(3);
  });
  it("die Zeitspanne vom Server, sonst „wird geschätzt“", () => {
    expect(restzeitText({ von_minuten: 4, bis_minuten: 7 })).toBe("noch etwa 4 bis 7 Minuten");
    expect(restzeitText({ von_minuten: 1, bis_minuten: 1 })).toBe("noch etwa 1 Minute");
    expect(restzeitText(null)).toBe("Die Dauer wird geschätzt.");
  });
  it("der früheste nächste Versuch, gleich in welchem Zustand das Blatt steht", () => {
    expect(naechsterVersuch({ offene_blaetter: [
      { beleg_id: "a", zustand: "wird_gelesen", naechster_versuch: "2026-10-10T12:05:00Z" },
      { beleg_id: "b", zustand: "gescheitert", naechster_versuch: "2026-10-10T12:03:00Z" },
      { beleg_id: "c", zustand: "ungelesen", naechster_versuch: null },
    ] })).toBe("2026-10-10T12:03:00Z");
  });
  it("der Balken läuft nie rückwärts", () => {
    expect(lies("../warteseite.tsx")).toContain("erledigt: Math.max(alt.stand === \"warten\" ? alt.erledigt : 0, Math.min(s.gelesen, s.insgesamt))");
  });
});

describe("Prüfseite, Leiste und Lesevorgang", () => {
  it("die Prüfseite der Abrechnungen steht hinter der Warteseite", () => {
    const q = lies("../../app/einrichtung/upload/abrechnung/pruefen/page.tsx");
    expect(q).toContain('const w = useWartestand("betriebskostenabrechnung");');
    expect(q).toContain('if (w.stand === "bereit") return <AbrechnungenPruefseite ergebnis={w.station} />;');
  });
  it("die Prüfseite der Verträge steht hinter der Warteseite und bietet die Abrechnungen an", () => {
    const q = lies("../../app/einrichtung/upload/mietvertraege/pruefen/page.tsx");
    expect(q).toContain('const w = useWartestand("mietvertrag");');
    expect(q).toContain('if (w.stand === "bereit") return <VertraegePruefseite ergebnis={w.station} />;');
    /* Seit #1325 nur, wenn alle Vertraege gelesen sind: beim Zusammenfuegen. */
    expect(q).toContain('angebot={abrechnungsangebot(objekteDa, w.station.zustand === "zusammenfuegen")}');
    expect(q).toContain("api().objekteLaden()");
    const a = lies("../../app/einrichtung/upload/mietvertraege/pruefen/angebot.ts");
    expect(a).toContain('knopf: "Abrechnungen hochladen"');
    expect(a).toContain('href: "/einrichtung/upload/abrechnung"');
  });
  it("das Angebot der Abrechnungen nur mit mindestens einem Objekt, sonst ist es eine Sackgasse (Nachprüfung 2026-10-15)", () => {
    expect(abrechnungsangebot([{ id: "o1" }])).toBe(ABRECHNUNGSANGEBOT);
    expect(abrechnungsangebot([])).toBeUndefined();
    /* Noch nicht geladen oder gescheitert: kein Angebot. */
    expect(abrechnungsangebot(null)).toBeUndefined();
  });
  it("kein Angebot, solange Vertraege gelesen werden (#1325, Notiz 25)", () => {
    expect(abrechnungsangebot([{ id: "o1" }], false)).toBeUndefined();
    expect(abrechnungsangebot([{ id: "o1" }], true)).toBe(ABRECHNUNGSANGEBOT);
  });
  it("der Satz verspricht nichts für später: das Angebot steht nur, wenn es Objekte schon gibt", () => {
    expect(ABRECHNUNGSANGEBOT.satz).toBe("Inzwischen: die letzte Betriebskostenabrechnung hochladen.");
  });
  it("die Leiste meldet „bereit zum Prüfen“ mit einem Knopf, nur wo man nicht schon ist", () => {
    const l = lies("../leseleiste.tsx");
    expect(l).toContain("`${imTitel.name}: bereit zum Prüfen`");
    expect(l).toContain("`${b.name}: bereit zum Prüfen`");
    expect(l).toContain("Jetzt prüfen");
    expect(l).toContain("b.href !== pfad");
  });
  it("der Lesevorgang merkt sich bereite Stationen und liest den nächsten Versuch in jedem Zustand", () => {
    const v = lies("../lesevorgang.tsx");
    expect(v).toContain("bereit: neuBereit.length ? [...alt.bereit, ...neuBereit] : alt.bereit,");
    expect(v).toContain("if (!b.naechster_versuch) continue;");
    expect(v).not.toContain('b.zustand !== "gescheitert" || !b.naechster_versuch');
  });
  it("„Ein Dokument“ statt „Ein Foto“ (#922, A-B1)", () => {
    expect(lies("../leseleiste.tsx")).toContain("`Ein Dokument ließ sich nicht lesen. Wir versuchen es um ${uhrzeit(naechsterVersuch)} Uhr noch einmal.`");
    expect(lies("../lesevorgang.tsx")).not.toContain("Ein Foto ließ sich");
  });
});

/* #1321, Entwurf A (Nico, 2026-10-28): Ring und die eigenen Dokumente,
   kein Fehlersatz waehrend des Lesens, das Ergebnis am Ende mit „Eintragen“. */
describe("Warteseite nach Entwurf A (#1321)", () => {
  const dokumente = ["a", "b", "c", "d", "e", "f", "g"].map((id) => ({ id, name: `Vertrag ${id}` }));
  const s = {
    nicht_lesbar: ["g"],
    offene_blaetter: [
      { beleg_id: "c", zustand: "wird_gelesen" as const, naechster_versuch: null },
      { beleg_id: "d", zustand: "gescheitert" as const, naechster_versuch: "2026-10-28T12:00:00Z" },
      { beleg_id: "e", zustand: "ungelesen" as const, naechster_versuch: null },
      { beleg_id: "f", zustand: "ungelesen" as const, naechster_versuch: null },
    ],
  };
  it("jedes Dokument mit seinem Zustand; ein gescheiterter Versuch heißt noch „wird gelesen“", () => {
    expect(dokumentzeilen(s, dokumente).map((z) => z.zustand)).toEqual(["gelesen", "gelesen", "liest", "liest", "wartet", "wartet", "fertig"]);
  });
  it("die Liste: zuletzt gelesene, was gerade gelesen wird, was kommt, höchstens fünf", () => {
    const { zeigen, weitere } = dokumentauswahl(dokumentzeilen(s, dokumente));
    expect(zeigen.map((z) => z.id)).toEqual(["b", "g", "c", "d", "e"]);
    expect(weitere).toBe(2);
  });
  it("kein Fehlersatz und kein „Zuletzt gefunden“ während des Lesens, kein „Seite schließen“", () => {
    const w = lies("../warteseite.tsx");
    expect(w).not.toContain("Zuletzt gefunden:");
    expect(w).not.toContain("Wir versuchen es um");
    expect(w).not.toContain("Sie können die Seite schließen");
    expect(w).toContain("Sie können derweil weiterarbeiten, wir sagen Bescheid.");
  });
  it("das Ergebnis am Ende: Lasses Satz beim Ausfall, „Eintragen“ statt „Wiederholen“", () => {
    const w = lies("../warteseite.tsx");
    expect(w).toContain('{ausfall ? satzZu("lesedienst_ausgefallen", {}) : "Tragen Sie die Angaben selbst ein."}');
    expect(w).toContain('rueckziel="hier" className="shrink-0 text-klein">Eintragen</Textverweis>');
    expect(lies("../../app/einrichtung/upload/mietvertraege/pruefen/page.tsx")).toContain('<Leseergebnis station={ergebnis} art="Verträge" eintragenHref="/einrichtung/mietverhaeltnisse" belege={belege} />');
  });
});
