import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import type { Belegvorbelegung, DieselbeDatei, GebuendelterDoppelverdacht } from "@/lib/vertrag";
import { mockClient } from "@/app/anbindung/mock";
import { doppelmarkeText } from "../doppelmarke";
import { dieselbeDateiSatz, verweisAufAnderes } from "../dieselbe-datei";
import { einKlickMoeglich } from "../sauber-gelesen";
import { doppelverdachtText } from "@/app/texte/doppelverdacht";
import { SITZUNG, mockBeleg, mockFenster, mockObjekt } from "./mock-bestand";

/* ===========================================================================
   Die Anzeige eines Duplikats nach #1100 (ADR 0365) und ADR 0367, ohne die
   Duplikat-Seite (Zweig `duplikat-pruefbildschirm`).

   - Die Marke in der Liste sagt "Duplikat" oder "vermutlich Duplikat"
     (ADR 0365, Punkt 1).
   - Am ersten Exemplar derselben Datei lauten Satz und Verweis anders; am
     spaeteren heisst der Verweis "Erstes Exemplar" (ADR 0367, Punkt 3).
   - Das erste Exemplar behaelt den Ein-Klick-Knopf (ADR 0367, Punkt 4).
   - Der Nachbau setzt den Hinweis wie der Server an jedes unbestaetigte
     Exemplar, mit `erstes_exemplar`.
   =========================================================================== */

afterEach(() => {
  vi.unstubAllGlobals();
});

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");

const datei = (teil: Partial<DieselbeDatei> = {}): DieselbeDatei => ({
  grund: "hochgeladen", beleg_id: "b2", name: "Rechnung – Messdienst", original_dateiname: "messdienst.pdf",
  hochgeladen_am: "2026-10-12T18:51:00Z", objekt_id: null, objekt_name: null, ...teil,
});

const verdacht: GebuendelterDoppelverdacht = {
  fruehere: [{
    belegId: "b2", grund: "rechnungsnummer", lieferant: "Messdienst", rechnungsnummer: "4711",
    rechnungsdatum: "2026-09-30", bruttobetragCent: 12345,
  }],
};

describe("Die Marke in der Liste", () => {
  it("dieselbe Datei im selben Objekt: Duplikat", () => {
    expect(doppelmarkeText({ vom_nutzer_geprueft: false, dieselbe_datei: datei() })).toBe("Duplikat");
    expect(doppelmarkeText({ vom_nutzer_geprueft: false, dieselbe_datei: datei({ erstes_exemplar: true }) })).toBe("Duplikat");
  });
  it("Doppelverdacht: vermutlich Duplikat", () => {
    expect(doppelmarkeText({ vom_nutzer_geprueft: false, doppelverdacht: verdacht })).toBe("vermutlich Duplikat");
  });
  it("dieselbe Datei aus einem anderen Objekt: eine Frage (ADR 0367, Folgen)", () => {
    expect(doppelmarkeText({ vom_nutzer_geprueft: false, dieselbe_datei: datei({ grund: "uebernommen" }) })).toBe("Ist das ein Duplikat?");
    /* Ein Verdacht im eigenen Objekt geht vor (Nico am 2026-10-14). */
    expect(doppelmarkeText({ vom_nutzer_geprueft: false, dieselbe_datei: datei({ grund: "uebernommen" }), doppelverdacht: verdacht }))
      .toBe("vermutlich Duplikat");
  });
  it("bestaetigt oder ohne Angabe: keine Marke", () => {
    expect(doppelmarkeText({ vom_nutzer_geprueft: true, dieselbe_datei: datei(), doppelverdacht: verdacht })).toBeNull();
    expect(doppelmarkeText({ vom_nutzer_geprueft: false })).toBeNull();
  });
  it("das alte Wort steht nicht mehr da", () => {
    expect(lies("../../app/(anwendung)/dokumente/page.tsx")).not.toContain("vermutlich doppelt");
  });
});

describe("Der Hinweis zu derselben Datei", () => {
  it("am spaeteren Exemplar: schon im Konto, Verweis auf das erste", () => {
    expect(dieselbeDateiSatz(datei({ erstes_exemplar: false }), "rechnung"))
      .toBe("Diese Datei liegt schon vor: Rechnung – Messdienst, hochgeladen am 12.10.2026.");
    expect(verweisAufAnderes(datei({ erstes_exemplar: false }))).toBe("Erstes Exemplar öffnen");
    /* Ohne die Angabe wie vor #1100: das spaetere. */
    expect(verweisAufAnderes(datei())).toBe("Erstes Exemplar öffnen");
  });
  it("am ersten Exemplar: noch einmal im Konto, Verweis auf das naechste", () => {
    expect(dieselbeDateiSatz(datei({ erstes_exemplar: true }), "rechnung"))
      .toBe("Diese Datei liegt noch einmal vor: Rechnung – Messdienst, hochgeladen am 12.10.2026.");
    expect(verweisAufAnderes(datei({ erstes_exemplar: true }))).toBe("Nächstes Exemplar prüfen");
  });
  it("nie Original; Titel Duplikat; Hinweis und Liste nach dem Hochladen nehmen denselben Verweis", () => {
    const h = lies("../dieselbe-datei.tsx");
    expect([verweisAufAnderes(datei()), verweisAufAnderes(datei({ erstes_exemplar: true }))].join(" ")).not.toContain("Original");
    expect(h).toContain('d.grund === "hochgeladen" ? "Duplikat"');
    expect(h).toContain("{verweisAufAnderes(d)}");
    expect(lies("../upload.tsx")).toContain("{verweisAufAnderes(d.dieselbe_datei)}");
    expect(lies("../upload.tsx")).not.toContain("Erstes Exemplar öffnen");
  });
});

describe("Der Satz beim Verdacht, ohne Reihenfolge (ADR 0365)", () => {
  const [nummer] = verdacht.fruehere;
  const ohneNummer = { ...nummer!, grund: "lieferant_betrag_datum" as const, rechnungsnummer: null };
  it("gleiche Nummer: das andere Dokument, dann die Frage", () => {
    expect(doppelverdachtText(nummer!)).toEqual({
      titel: "Gleiche Rechnungsnummer",
      satz: "Zu diesem Objekt liegt ein weiteres Dokument mit der Nummer „4711“ vor: Messdienst, 30.09.2026, 123,45 EUR. Ist es dieselbe Rechnung?",
    });
  });
  it("gleiche Nummer, eigener Betrag gleich oder unbekannt: die Frage", () => {
    expect(doppelverdachtText(nummer!, 12345).satz).toMatch(/Ist es dieselbe Rechnung\?$/);
    expect(doppelverdachtText(nummer!, null).satz).toMatch(/Ist es dieselbe Rechnung\?$/);
  });
  it("gleiche Nummer, Betrag weicht ab: der Satz zur mehrseitigen Rechnung statt der Frage", () => {
    const t = doppelverdachtText(nummer!, 9900);
    expect(t.satz).toBe(
      "Zu diesem Objekt liegt ein weiteres Dokument mit der Nummer „4711“ vor: Messdienst, 30.09.2026, 123,45 EUR. "
        + "Der Betrag weicht ab; vielleicht ist es eine Seite derselben Rechnung.",
    );
    expect(t.satz).not.toContain("Ist es dieselbe Rechnung?");
    expect(t.satz.match(/[.?!](\s|$)/g)?.length).toBeLessThanOrEqual(2);
    expect(t.satz).not.toMatch(/Blatt/);
  });
  it("ohne Nummer gilt der Betrag ohnehin als gleich: immer die Frage", () => {
    expect(doppelverdachtText(ohneNummer, 9900).satz).toMatch(/Ist es dieselbe Rechnung\?$/);
  });
  it("die Stellen geben den eigenen Betrag vom Server mit, der Kasten mit mehreren nicht", () => {
    expect(lies("../rechnungsmaske.tsx")).toContain("eigenerBetragCent={beleg.bruttobetrag_cent}");
    expect(lies("../rechnungsmaske.tsx")).toContain("doppelverdachtText(d, beleg?.bruttobetrag_cent ?? null)");
    expect(lies("../../app/(anwendung)/belege/pruefen/page.tsx")).toContain("doppelverdachtText(d, g.beleg.bruttobetrag_cent).satz");
    expect(lies("../doppelverdacht-hinweis.tsx")).toContain("doppelverdachtText(erste, eigenerBetragCent).satz");
  });
  it("ohne Nummer: Lieferant, Datum und Betrag", () => {
    expect(doppelverdachtText(ohneNummer)).toEqual({
      titel: "Gleicher Lieferant, gleiches Datum, gleicher Betrag",
      satz: "Zu diesem Objekt liegt ein weiteres Dokument mit demselben Lieferanten, demselben Datum und demselben Betrag vor: Messdienst, 30.09.2026, 123,45 EUR. Ist es dieselbe Rechnung?",
    });
  });
  it("kein bereits, kein schon, kein Bitte, hoechstens zwei Saetze", () => {
    for (const t of [doppelverdachtText(nummer!), doppelverdachtText(ohneNummer)]) {
      const alles = `${t.titel} ${t.satz}`;
      expect(alles).not.toMatch(/bereits|schon|Bitte/);
      expect(t.satz.match(/[.?!](\s|$)/g)?.length).toBeLessThanOrEqual(2);
    }
  });
  it("auch der Kasten mit mehreren und die geschlossene Karte nennen keine Reihenfolge", () => {
    const h = lies("../doppelverdacht-hinweis.tsx");
    expect(h).toContain("ähnliche Dokumente zu diesem Objekt");
    expect(h).toContain("Zu diesem Objekt liegen weitere Dokumente vor, die wie diese Rechnung aussehen. Ist eines davon dieselbe Rechnung?");
    expect(h).not.toContain("liegen schon");
    const seite = lies("../../app/(anwendung)/belege/pruefen/page.tsx");
    expect(seite).toContain("Vermutlich Duplikat eines anderen Dokuments zu diesem Objekt. Beim Prüfen sehen Sie, welches.");
    expect(seite).not.toContain("der schon vorliegt");
    /* Nach dem Bestaetigen: dasselbe Wort wie im Hinweis, nicht "Beleg". */
    const maske = lies("../rechnungsmaske.tsx");
    expect(maske).toContain(">Den anderen ansehen</Verweisknopf>");
    expect(maske).not.toContain("Den anderen Beleg ansehen");
  });
});

describe("Ein-Klick am ersten Exemplar (ADR 0367, Punkt 4)", () => {
  const sauber: Belegvorbelegung = {
    entwurf: {
      objekt_id: "o1", lieferant: "Messdienst", rechnungsnummer: "4711", rechnungsdatum: "2026-09-30",
      zahlungsdatum: null, bezahlt_im_jahr: 2026, bruttobetrag_cent: 12345, nettobetrag_cent: null, notiz: null,
      positionen: [],
    },
    zeilen: [], unklar: [],
  };
  /* Ohne `frei` (Nachbau, aelterer Server) gilt erstes_exemplar. Mit `frei`
     entscheidet seit #1109 der Server, siehe duplikat-1109.test.ts. */
  it("das erste Exemplar behaelt den Knopf, solange frei fehlt", () => {
    expect(einKlickMoeglich({ dieselbe_datei: datei({ erstes_exemplar: true }) }, sauber)).toBe(true);
  });
  it("das spaetere, eines ohne Angabe und eines aus einem anderen Objekt nicht", () => {
    expect(einKlickMoeglich({ dieselbe_datei: datei({ erstes_exemplar: false }) }, sauber)).toBe(false);
    expect(einKlickMoeglich({ dieselbe_datei: datei() }, sauber)).toBe(false);
    expect(einKlickMoeglich({ dieselbe_datei: datei({ grund: "uebernommen", erstes_exemplar: true }) }, sauber)).toBe(false);
  });
  it("die uebrigen Sperren bleiben", () => {
    const erstes = datei({ erstes_exemplar: true });
    expect(einKlickMoeglich({ dieselbe_datei: erstes, doppelverdacht: verdacht }, sauber)).toBe(false);
    expect(einKlickMoeglich({ dieselbe_datei: erstes, uebernahme: "ungeprueft" }, sauber)).toBe(false);
    expect(einKlickMoeglich({ dieselbe_datei: erstes }, { ...sauber, unklar: ["lieferant"] })).toBe(false);
  });
});

describe("Der Nachbau wie der Server aus #1100", () => {
  const bestand = (belege: Record<string, unknown>[]) => ({
    sitzung: SITZUNG, objekte: [mockObjekt()], upload: { mietvertraege: [], rechnungen: [] }, belege,
  });
  const exemplar = (id: string, erstellt_am: string, teil: Record<string, unknown> = {}) => mockBeleg({
    id, erstellt_am, original_dateiname: "messdienst.pdf", groesse_bytes: 1000, rechnungsnummer: `R-${id}`, ...teil,
  });

  it("beide unbestaetigten Exemplare tragen den Hinweis, das erste mit erstes_exemplar", async () => {
    const { fenster } = mockFenster(bestand([exemplar("a", "2026-10-12T10:00:00Z"), exemplar("b", "2026-10-12T11:00:00Z")]));
    vi.stubGlobal("window", fenster);
    const liste = await mockClient().belegeAuflisten();
    const a = liste.find((x) => x.id === "a");
    const b = liste.find((x) => x.id === "b");
    expect(a?.dieselbe_datei).toMatchObject({ grund: "hochgeladen", beleg_id: "b", erstes_exemplar: true });
    expect(b?.dieselbe_datei).toMatchObject({ grund: "hochgeladen", beleg_id: "a", erstes_exemplar: false });
  });

  it("am bestaetigten steht keiner, am anderen weiter", async () => {
    const { fenster } = mockFenster(bestand([
      exemplar("a", "2026-10-12T10:00:00Z", { vom_nutzer_geprueft: true }), exemplar("b", "2026-10-12T11:00:00Z"),
    ]));
    vi.stubGlobal("window", fenster);
    const liste = await mockClient().belegeAuflisten();
    expect(liste.find((x) => x.id === "a")?.dieselbe_datei ?? null).toBeNull();
    expect(liste.find((x) => x.id === "b")?.dieselbe_datei).toMatchObject({ beleg_id: "a", erstes_exemplar: false });
  });

  it("der Doppelverdacht steht an jedem unbestaetigten, nicht am bestaetigten", async () => {
    const gleich = { original_dateiname: null, rechnungsnummer: "4711", bruttobetrag_cent: 12345 };
    const { fenster } = mockFenster(bestand([
      exemplar("a", "2026-10-12T10:00:00Z", gleich), exemplar("b", "2026-10-12T11:00:00Z", gleich),
      exemplar("c", "2026-10-12T12:00:00Z", { ...gleich, vom_nutzer_geprueft: true }),
    ]));
    vi.stubGlobal("window", fenster);
    const liste = await mockClient().belegeAuflisten();
    expect(liste.find((x) => x.id === "a")?.doppelverdacht?.fruehere.map((d) => d.belegId)).toEqual(["b", "c"]);
    expect(liste.find((x) => x.id === "b")?.doppelverdacht?.fruehere.map((d) => d.belegId)).toEqual(["a", "c"]);
    expect(liste.find((x) => x.id === "c")?.doppelverdacht ?? null).toBeNull();
  });

  it("dieselbe Datei steht nicht noch einmal als Verdacht da", async () => {
    const gleich = { rechnungsnummer: "4711", bruttobetrag_cent: 12345 };
    const { fenster } = mockFenster(bestand([exemplar("a", "2026-10-12T10:00:00Z", gleich), exemplar("b", "2026-10-12T11:00:00Z", gleich)]));
    vi.stubGlobal("window", fenster);
    const liste = await mockClient().belegeAuflisten();
    expect(liste.find((x) => x.id === "a")?.doppelverdacht ?? null).toBeNull();
    expect(liste.find((x) => x.id === "a")?.dieselbe_datei).toMatchObject({ erstes_exemplar: true });
  });
});
