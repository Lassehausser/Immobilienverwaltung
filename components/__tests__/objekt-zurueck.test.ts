import { beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { ApiFehler } from "@/app/anbindung/typen";
import {
  entwurfNachziehen,
  knopfSchritt,
  saetzeNachDemKlick,
  UNGESPEICHERT_WARNUNG,
  zeigtObjektZurueck,
  zuruecklegen,
} from "../objekt-zurueck";

/* ===========================================================================
   ADR 0352, Issue #1036 (Server #1073): ein mit Objekt hochgeladenes Dokument,
   das die Erkennung nach dem Lesen einem anderen Objekt zugeordnet hat, traegt
   in der Dokumentliste und an der Rechnung einen Hinweis mit dem Knopf
   „Zurück zu ‹Objekt›“. Danach laden die Daten neu.

   Dazu die Befunde aus drei Runden der Pruefung vom 2026-10-14. Wo es geht,
   wird Verhalten geprueft (`zuruecklegen`, `knopfSchritt`,
   `entwurfNachziehen`), sonst die Verdrahtung im Quelltext.
   =========================================================================== */

/* Die Aufrufe gehen an api(); hier steht er fuer den Server. */
const ruf = vi.hoisted(() => ({ lesen: vi.fn(), speichern: vi.fn(), zurueck: vi.fn(), liste: vi.fn() }));
vi.mock("@/app/anbindung", async (original) => ({
  ...(await original<typeof import("@/app/anbindung")>()),
  api: () => ({
    belegEntwurfLesen: ruf.lesen,
    belegEntwurfSpeichern: ruf.speichern,
    belegObjektZurueck: ruf.zurueck,
    belegeAuflisten: ruf.liste,
  }),
}));

const lies = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const baustein = lies("../objekt-zurueck.tsx");
const maske = lies("../rechnungsmaske.tsx");
const sammel = lies("../../app/(anwendung)/belege/pruefen/page.tsx");
const mock = lies("../../app/anbindung/mock.ts");

const ohneEntwurf = { entwurf: null, geaendert_am: null, unlesbar: null };

beforeEach(() => {
  for (const f of Object.values(ruf)) f.mockReset();
  ruf.zurueck.mockResolvedValue({ beleg_id: "b1", objekt_id: "alt" });
  ruf.lesen.mockResolvedValue(ohneEntwurf);
  ruf.speichern.mockResolvedValue({});
});

describe("wann der Hinweis steht", () => {
  const b = { objekt_id: "neu", objekt_umgehaengt_von: "alt", vom_nutzer_geprueft: false };
  it("nur, wo der Server ein anderes Objekt vom Hochladen schickt", () => {
    expect(zeigtObjektZurueck(b)).toBe(true);
    expect(zeigtObjektZurueck({ ...b, objekt_umgehaengt_von: null })).toBe(false);
    expect(zeigtObjektZurueck({ ...b, objekt_umgehaengt_von: undefined })).toBe(false);
    expect(zeigtObjektZurueck({ ...b, objekt_umgehaengt_von: "neu" })).toBe(false);
  });
  it("nicht an einem geprueften Dokument: dort sagt der Server ab", () => {
    expect(zeigtObjektZurueck({ ...b, vom_nutzer_geprueft: true })).toBe(false);
  });
  it("(Runde 4, 1) zurueckgelegt, aber nicht nachgezogen: der Titel sagt den echten Stand", () => {
    expect(baustein).toContain("? `${wort} liegt wieder bei ${vorher ?? \"dem Objekt vom Hochladen\"}.`");
    expect(maske).toContain('gegenstand="rechnung"');
    expect(lies("../../app/(anwendung)/dokumente/page.tsx")).toContain('gegenstand={b.kostenbeleg ? "rechnung" : "dokument"}');
  });
  it("Satz und Knopf nach dem Issue, zur Kenntnis; Fehler rot daneben", () => {
    expect(baustein).toContain('art="neutral"');
    expect(baustein).toContain(": `${wort} nennt ${jetzt} und liegt jetzt dort.`}");
    expect(baustein).toContain("`Zurück zu ${vorher}`");
    expect(baustein).toContain('<p role="alert" className="text-klein text-red">{fehler}</p>');
  });
});

describe("der Entwurf zieht mit", () => {
  const entwurf = { objekt_id: "neu", lieferant: "Stadtwerke" };
  it("ein Entwurf mit dem anderen Objekt wird auf das alte gesetzt", async () => {
    ruf.lesen.mockResolvedValue({ ...ohneEntwurf, entwurf });
    expect(await entwurfNachziehen("b1", "alt")).toBe(true);
    expect(ruf.speichern).toHaveBeenCalledWith("b1", { ...entwurf, objekt_id: "alt" });
  });
  it("ohne Entwurf oder mit dem richtigen Objekt bleibt er, wie er ist", async () => {
    expect(await entwurfNachziehen("b1", "alt")).toBe(true);
    ruf.lesen.mockResolvedValue({ ...ohneEntwurf, entwurf: { ...entwurf, objekt_id: "alt" } });
    expect(await entwurfNachziehen("b1", "alt")).toBe(true);
    expect(ruf.speichern).not.toHaveBeenCalled();
  });
  it("scheitert es, meldet es false", async () => {
    ruf.lesen.mockRejectedValue(new Error("weg"));
    expect(await entwurfNachziehen("b1", "alt")).toBe(false);
  });
});

describe("ein Klick, ohne Darstellung", () => {
  const klick = (o: Partial<Parameters<typeof zuruecklegen>[0]> = {}) =>
    zuruecklegen({ belegId: "b1", vorgabe: "alt", zurueckIn: null, onZurueck: () => {}, texte: saetzeNachDemKlick("rechnung", "Hausweg 2"), ...o });

  it("gelingt alles: zurueckgelegt, nachgezogen, neu geladen", async () => {
    const onZurueck = vi.fn();
    expect(await klick({ onZurueck })).toEqual({ zurueckIn: "alt", fehler: null, fertig: true });
    expect(onZurueck).toHaveBeenCalledOnce();
  });
  it("scheitert das Nachziehen, bleibt die Meldung stehen: kein Neuladen", async () => {
    ruf.lesen.mockRejectedValue(new Error("weg"));
    const onZurueck = vi.fn();
    expect(await klick({ onZurueck })).toEqual({ zurueckIn: "alt", fehler: "Ihr gespeicherter Entwurf nennt noch Hausweg 2.", fertig: false });
    expect(onZurueck).not.toHaveBeenCalled();
  });
  it("der zweite Versuch zieht nur noch nach und laedt dann neu", async () => {
    ruf.lesen.mockResolvedValue({ ...ohneEntwurf, entwurf: { objekt_id: "neu" } });
    const onZurueck = vi.fn();
    expect(await klick({ zurueckIn: "alt", onZurueck })).toEqual({ zurueckIn: "alt", fehler: null, fertig: true });
    expect(ruf.zurueck).not.toHaveBeenCalled();
    expect(ruf.speichern).toHaveBeenCalledWith("b1", { objekt_id: "alt" });
    expect(onZurueck).toHaveBeenCalledOnce();
  });
  it("(Runde 4, 1) scheitert das Neuladen, nennt der Ersatzsatz den Gegenstand", async () => {
    const r = await klick({ onZurueck: () => { throw new Error("weg"); } });
    expect(r).toEqual({ zurueckIn: "alt", fehler: "Die Rechnung ließ sich danach nicht neu laden.", fertig: false });
    const d = await klick({ texte: saetzeNachDemKlick("dokument", "Hausweg 2"), onZurueck: () => { throw new Error("weg"); } });
    expect(d.fehler).toBe("Das Dokument ließ sich danach nicht neu laden.");
  });
  it("(A) gesichert wird vorher nichts: kein Entwurf aus dem Formular", async () => {
    await klick();
    expect(ruf.speichern).not.toHaveBeenCalled();
    expect(maske).not.toContain("vorZurueck");
    expect(baustein).not.toContain("vorZurueck");
  });

  describe("(B) Absage, weil nichts (mehr) umgehaengt ist", () => {
    const absage = new ApiFehler("zustand_unmoeglich", "Dieses Dokument hat sich inzwischen geändert.", undefined, undefined, {
      ok: false, code: "zustand_unmoeglich", kennung: "stand_geaendert",
    });
    /* In Klammern: ein zurueckgegebener Wert waere fuer vitest ein Aufraeumen. */
    beforeEach(() => {
      ruf.zurueck.mockRejectedValue(absage);
    });

    it("liegt es schon beim alten Objekt: nachziehen und neu laden wie beim Erfolg", async () => {
      ruf.liste.mockResolvedValue([{ id: "b1", objekt_id: "alt" }]);
      ruf.lesen.mockResolvedValue({ ...ohneEntwurf, entwurf: { objekt_id: "neu" } });
      const onZurueck = vi.fn();
      expect(await klick({ onZurueck })).toEqual({ zurueckIn: "alt", fehler: null, fertig: true });
      expect(ruf.speichern).toHaveBeenCalledWith("b1", { objekt_id: "alt" });
      expect(onZurueck).toHaveBeenCalledOnce();
    });
    it("liegt es woanders: neu laden und den Satz des Servers zeigen", async () => {
      ruf.liste.mockResolvedValue([{ id: "b1", objekt_id: "drittes" }]);
      const onZurueck = vi.fn();
      expect(await klick({ onZurueck })).toEqual({ zurueckIn: null, fehler: "Dieses Dokument hat sich inzwischen geändert.", fertig: false });
      expect(onZurueck).toHaveBeenCalledOnce();
      expect(ruf.speichern).not.toHaveBeenCalled();
    });
    it("eine andere Absage laedt nicht neu", async () => {
      ruf.zurueck.mockRejectedValue(new ApiFehler("bereits_bestaetigt", "Dieses Dokument ist schon übernommen."));
      const onZurueck = vi.fn();
      expect(await klick({ onZurueck })).toEqual({ zurueckIn: null, fehler: "Dieses Dokument ist schon übernommen.", fertig: false });
      expect(onZurueck).not.toHaveBeenCalled();
      expect(ruf.liste).not.toHaveBeenCalled();
    });
  });
});

describe("(A) Rueckfrage bei ungespeicherten Eingaben, mit und ohne Karte", () => {
  it("mit Warnung fragt der erste Klick nach; der zweite legt zurueck", () => {
    expect(knopfSchritt(UNGESPEICHERT_WARNUNG, null, false)).toBe("fragen");
    expect(knopfSchritt(UNGESPEICHERT_WARNUNG, null, true)).toBe("zuruecklegen");
    expect(knopfSchritt(null, null, false)).toBe("zuruecklegen");
    /* Schon zurueckgelegt, nur noch nachzuziehen: keine Frage mehr. */
    expect(knopfSchritt(UNGESPEICHERT_WARNUNG, "alt", false)).toBe("zuruecklegen");
  });
  it("die Maske warnt nach `geaendertSeitLaden` und nach der Uebernahme ohne Karte", () => {
    expect(maske).toContain("warnung={warnungZumZuruecklegen({ ungespeichert: geaendertSeitLaden, uebernahme: beleg.uebernahme })}");
    expect(UNGESPEICHERT_WARNUNG).toBe("Ihre Eingaben sind noch nicht gespeichert und gehen beim Zurücklegen verloren.");
  });
  it("(Runde 5) die Bestaetigung liegt nicht an der Stelle des Ausloesers", () => {
    /* Der Ausloeser wird nicht zum Bestaetigungsknopf: seine Beschriftung
       kennt „Zurücklegen“ nicht mehr, und er ist gesperrt, solange gefragt
       wird. */
    const ausloeser = baustein.slice(baustein.indexOf("<Knopf\n"), baustein.indexOf("</Knopf>"));
    expect(ausloeser).toContain("disabled={laeuft || fertig || fragt}");
    expect(ausloeser).not.toContain("Zurücklegen");
    /* Kein zweiter Knopf in derselben Reihe: Abbrechen und Zurücklegen
       stehen nur in der Rueckfrage. */
    expect(baustein.match(/<Knopf\b/g)).toHaveLength(1);
    expect(baustein).not.toContain('justify-end gap-a2');
    /* Die Rueckfrage ist das gemeinsame Fenster: ueber ein Portal in der
       Mitte, der Fokus auf „Abbrechen“. */
    const frage = baustein.slice(baustein.indexOf("<Rueckfrage"), baustein.indexOf("/>", baustein.indexOf("<Rueckfrage")));
    expect(frage).toContain('jaText="Zurücklegen"');
    expect(frage).toContain('zurueckText="Abbrechen"');
    expect(frage).toContain("fokusAufZurueck");
    expect(frage).toContain("satz={frage}");
    expect(baustein.indexOf("<Rueckfrage")).toBeGreaterThan(baustein.indexOf("</Knopf>"));
    const fenster = lies("../rueckfrage.tsx");
    expect(fenster).toContain("createPortal(");
    expect(fenster).toContain('className="fixed inset-0');
  });
  it("(Runde 5) die Dokumentliste nennt im Titel dasselbe Wort wie in den Saetzen", () => {
    const s = lies("../../app/(anwendung)/dokumente/page.tsx");
    expect(s).toContain("wort={b.kostenbeleg ? `Die Rechnung „${b.lieferant.trim() || b.name}“` : `Das Dokument „${b.name}“`}");
    expect(s).toContain('gegenstand={b.kostenbeleg ? "rechnung" : "dokument"}');
  });
});

describe("der Merker „ungespeichert geaendert“", () => {
  it("Zahlungsdatum, Notiz und der Monat der Zahlung setzen ihn, ohne `angefasst`", () => {
    expect(maske).toContain("onChange={(e) => { geaendert(); setZahlungsdatum(e.target.value); }}");
    expect(maske).toContain("onChange={(e) => { geaendert(); setNotiz(e.target.value); }}");
    /* Seit ADR 0355 (#1081) der Monat statt des Hakens „bezahlt“. */
    expect(maske).toMatch(/onChange=\{\(e\) => \{\n\s+geaendert\(\);\n\s+const neuerMonat = e\.target\.value;\n\s+setBezahltMonat\(neuerMonat\);/);
    expect(maske).not.toMatch(/setZahlungsdatum\(e\.target\.value\);[^\n]*fasse\(/);
  });
  it("jedes Feld mit `fasse` und jede Zeile setzen ihn mit", () => {
    expect(maske).toMatch(/const fasse = \(k: string\) => \{\s+geaendert\(\);\s+setAngefasst\(/);
    expect(maske).toMatch(/function aenderePosition\(schluessel: string, teil: Partial<PositionForm>\) \{\s+geaendert\(\);/);
  });
  it("(C) nach dem Speichern nur aus, wenn seit dem Abschicken nichts dazukam", () => {
    expect(maske).toContain("const marke = zaehler.current.marke();");
    /* Seit #1195 steht zwischen Antwort und Merker, was beim Speichern im
       Hintergrund offen lag (vergissOffen, Mitteilung); der Merker folgt im
       selben Zweig, bevor etwas anderes gesetzt wird. */
    const entwurf = maske.slice(maske.indexOf("await api().belegEntwurfSpeichern(id, alsEntwurf());"));
    expect(entwurf.slice(0, 400)).toContain("if (zaehler.current.unveraendertSeit(marke)) setGeaendertSeitLaden(false);");
    /* Seit ADR 0359 mit `neuUebernehmen` an einer uebernommenen Rechnung. */
    const bestaetigt = maske.slice(maske.indexOf("await api().belegSpeichern(neu ? null : id, alsEingabe(true), { neuUebernehmen: neuUebernehmenFuer(beleg), ...(neu ? { neueKennung } : {}) });"));
    expect(bestaetigt.slice(0, 1300)).toContain("if (zaehler.current.unveraendertSeit(marke)) setGeaendertSeitLaden(false);");
    expect(maske).toMatch(/const geaendert = \(\) => \{\s+zaehler\.current\.geaendert\(\);\s+setGeaendertSeitLaden\(true\);/);
  });
});

describe("in der Sammelpruefung", () => {
  const fn = sammel.slice(sammel.indexOf("async function zurueckgelegt(id: string)"), sammel.indexOf("function zugeordnet("));
  it("die Seite laedt ihre Liste; Auswahl und Erledigt bleiben", () => {
    expect(sammel).toContain("onObjektZurueck={zurueckgelegt}");
    expect(fn).toContain("setBelege(await api().belegeAuflisten());");
    expect(fn).not.toMatch(/setErledigt|setAuswahl|setGewaehlt|location/);
  });
  it("(E) die Karte bleibt offen", () => {
    expect(fn).toContain("setAktiv(id);");
    /* `aktuelle` nimmt `aktiv`, solange die Rechnung in der Reihe steht. */
    expect(sammel).toContain("const aktuelle = aktiv && reihe.some((b) => b.id === aktiv) ? aktiv : reihe[0]?.id ?? null;");
  });
  it("die alte Vorbelegung faellt weg und wird neu geholt", () => {
    /* Seit ADR 0477 (#1605) mit dem geholten Entwurf in `vergissStand`. */
    expect(fn).toContain("vergissStand(id);");
    expect(fn.indexOf("vergissStand")).toBeLessThan(fn.indexOf("setBelege"));
    expect(sammel).toContain("setVorbelegungen((alt) => Object.fromEntries(Object.entries(alt).filter(([k]) => k !== id)));");
    expect(sammel).toContain("!(b.id in vorbelegungen)");
  });
});

describe("die Seiten laden neu", () => {
  it("die Dokumentliste ist erst fertig, wenn die neue Liste da ist", () => {
    const s = lies("../../app/(anwendung)/dokumente/page.tsx");
    expect(s).toContain("alle.filter(zeigtObjektZurueck).map((b) => (");
    expect(s).toContain("onZurueck={nachZurueck}");
    expect(s).toMatch(/async function nachZurueck\(\) \{\n {4}const b = await api\(\)\.belegeAuflisten\(\);/);
  });
  it("die Rechnung ohne Seitenwechsel", () => {
    expect(maske).toMatch(/await onObjektZurueck\?\.\(beleg\.id\);\s+maskeNeuLaden\(\);/);
    /* Seit ADR 0359 nimmt `neuLaden` einen Satz fuer nach dem Neuladen mit. */
    expect(maske).toMatch(/<RechnungsmaskeGeladen\s+key=\{runde\}\s+\{\.\.\.eigenschaften\}/);
    expect(maske).toMatch(/neuLaden=\{\(satz\) => \{\s+setNachNeuladen\(satz \?\? null\);\s+setRunde\(\(n\) => n \+ 1\);/);
  });
  it("der Knopf bleibt nach dem Erfolg gesperrt", () => {
    expect(baustein).toContain("setFertig(r.fertig);");
    expect(baustein).toContain("disabled={laeuft || fertig || fragt}");
  });
});

describe("Anbindung", () => {
  it("am Server ueber den Zugang belegObjektZurueck", () => {
    expect(lies("../../app/anbindung/http.ts")).toContain("pfad(ZUGANG.belegObjektZurueck, { id }), { methode: \"POST\" }");
    expect(lies("../../app/anbindung/index.ts")).toContain('"belegObjektZurueck"');
  });
  it("der Nachbau sagt ab wie der Server", () => {
    expect(mock).toContain("objekt_umgehaengt_von: b.objekt_umgehaengt_von ?? null");
    expect(mock).toContain('throw absage("zustand_unmoeglich", "stand_geaendert", { gegenstand: "dokument" });');
    expect(mock).toContain('throw absage("bereits_bestaetigt", "schon_uebernommen", { gegenstand: "dokument" });');
  });
  it("(D) das Feld `objekt_id` nur am neuen Weg zurueck, wie `pruefeObjekt`", () => {
    const mitFeld = mock.split("\n").filter((z) => z.includes('absage("objekt_nicht_gefunden"') && z.includes('"objekt_id")'));
    expect(mitFeld).toHaveLength(1);
    expect(mitFeld[0]).toContain("o.id === vorgabe");
    expect(lies("../../lib/server/belege.ts")).toContain("absage('objekt_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'objekt' }, 'objekt_id')");
  });
  it("dieselbe Liste der Arten wie am Server", () => {
    expect(mock).toContain('new Set(["mietvertrag", "mietanpassung", "eigene_abrechnung"])');
    expect(lies("../../lib/server/belege.ts")).toContain("new Set(['mietvertrag', 'mietanpassung', 'eigene_abrechnung'])");
  });
});
