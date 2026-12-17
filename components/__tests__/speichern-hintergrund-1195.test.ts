import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { ApiFehler, type Belegentwurf } from "@/app/anbindung";
import { SERVERFEHLER_SATZ } from "@/app/texte/serverfehler";
import { ausgeblieben, merkeOffen, offenesSpeichern, scheiterSatz, vergissOffen } from "../hintergrund-speichern";
import { gespeichertSatzNach } from "../rechnungsmaske";

/* ===========================================================================
   #1195, ADR 0404: Speichern im Hintergrund. Gelungenes meldet sich gruen
   oben rechts; was scheitert, nachdem die Maske weg ist, rot mit „Zur
   Rechnung“. Nach einer Ablehnung geht die Mitteilung, blieb die Antwort aus,
   bleibt sie, und die Angaben bleiben im Tab, bis ein Speichern gelingt.
   =========================================================================== */

const maske = readFileSync(new URL("../rechnungsmaske.tsx", import.meta.url), "utf8");
const mitteilung = readFileSync(new URL("../mitteilung.tsx", import.meta.url), "utf8");

function speicher(): Storage {
  const m = new Map<string, string>();
  return {
    get length() { return m.size; },
    key: (i: number) => [...m.keys()][i] ?? null,
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => { m.set(k, String(v)); },
    removeItem: (k: string) => { m.delete(k); },
    clear: () => m.clear(),
  };
}

const ENTWURF = { objekt_id: "o1", lieferant: "Kowalski", positionen: [] } as unknown as Belegentwurf;

describe("Ablehnung oder ausgeblieben", () => {
  it("kein Netz, Anmeldung weg, Serverfehler: ausgeblieben", () => {
    expect(ausgeblieben(new ApiFehler("netz_nicht_erreichbar", "x"))).toBe(true);
    expect(ausgeblieben(new ApiFehler("nicht_angemeldet", "x"))).toBe(true);
    expect(ausgeblieben(new ApiFehler("http_502", "x"))).toBe(true);
    expect(ausgeblieben(new ApiFehler("db_fehler", SERVERFEHLER_SATZ))).toBe(true);
    expect(ausgeblieben(new Error("abgebrochen"))).toBe(true);
  });
  it("der Server nennt Maengel oder weist ab: Ablehnung", () => {
    expect(ausgeblieben(new ApiFehler("angaben_unvollstaendig", "Die Angaben sind nicht vollständig.", undefined, ["Position 1: …"]))).toBe(false);
    expect(ausgeblieben(new ApiFehler("bereits_bestaetigt", "…"))).toBe(false);
  });
});

describe("Aufheben im Tab", () => {
  const alt = (globalThis as { window?: unknown }).window;
  let lokal: Storage;
  beforeEach(() => {
    lokal = speicher();
    lokal.setItem("hausverwaltung.token", "t");
    (globalThis as { window?: unknown }).window = { sessionStorage: speicher(), localStorage: lokal };
  });
  afterEach(() => { (globalThis as { window?: unknown }).window = alt; });

  it("bis ein Speichern gelingt, je Rechnung", () => {
    merkeOffen("b1", { art: "ausgeblieben", entwurf: ENTWURF, am: "2026-10-22T14:00:00Z", satz: "Der Server ist gerade nicht erreichbar." });
    expect(offenesSpeichern("b1")?.art).toBe("ausgeblieben");
    expect(offenesSpeichern("b2")).toBeNull();
    vergissOffen("b1");
    expect(offenesSpeichern("b1")).toBeNull();
  });
  it("nach dem Abmelden (kein Token) wird nichts mehr aufgehoben", () => {
    lokal.removeItem("hausverwaltung.token");
    merkeOffen("b1", { art: "ausgeblieben", entwurf: ENTWURF, am: "2026-10-22T14:00:00Z", satz: "…" });
    expect(offenesSpeichern("b1")).toBeNull();
  });
  it("unter hausverwaltung.: das Abmelden raeumt es mit weg", () => {
    merkeOffen("neu", { art: "abgelehnt", entwurf: ENTWURF, am: "2026-10-22T14:00:00Z", satz: "…", maengel: [], saetze: [] });
    const s = (globalThis as unknown as { window: { sessionStorage: Storage } }).window.sessionStorage;
    expect(s.key(0)).toMatch(/^hausverwaltung\./);
  });
});

describe("Die Maske (Durchsicht)", () => {
  it("die Sammelpruefung fuehrt ihre Liste auch nach dem Verlassen nach, ohne wegzuspringen", () => {
    expect(maske).toContain("onGespeichert?.(gespeichert.beleg, true, aufstellung, gespeichert);");
    const seite = readFileSync(new URL("../../app/(anwendung)/belege/pruefen/page.tsx", import.meta.url), "utf8");
    /* Seit ADR 0477 (#1605) geht die Sammelpruefung schon beim Abschicken
       weiter; die Antwort springt nie. */
    const fn = seite.slice(seite.indexOf("function gespeichert("), seite.indexOf("function gescheitert("));
    expect(fn).not.toContain("setAktiv");
    expect(fn).toContain("if (!imHintergrund) weiterNach(b.id);");
  });
  it("ein neuerer Stand des Servers verwirft Aufgehobenes, und man kann es selbst verwerfen", () => {
    expect(maske.match(/vergissOffen\((neu \? "neu" : id|id)\);\n\s+maskeNeuLaden\(neuLadenSatz/g)?.length).toBe(2);
    expect(maske).toContain("Angaben verwerfen");
    expect(maske).toContain('if (art === "abgelehnt") vergissOffen(offenId);');
  });
  it("eine Rechnung ohne Datei behaelt ihre Kennung beim Wiederherstellen", () => {
    expect(maske).toContain("if (neu && liegt.kennung) setNeueKennung(liegt.kennung);");
  });
  it("eine stehende rote Mitteilung wird nicht von einer gruenen verdraengt", () => {
    expect(mitteilung).toContain('if (aktuell?.art === "gescheitert" && aktuell.bleibt) return;');
  });
});

describe("Die Maske", () => {
  it("meldet Gelungenes oben rechts, auch nach dem Verlassen, und kennt „nichts geändert“", () => {
    expect(maske).toContain('mitteilen(steht.current ? satz : `„${name}“: ${satz}`, eingebettet ? undefined : { text: "Weitere offene Rechnungen", href: "/belege/neu" });');
    expect(gespeichertSatzNach("kopf", true)).toBe("Nichts geändert. Die Rechnung war schon so gespeichert.");
    expect(gespeichertSatzNach("kopf")).toBe("Gespeichert. Die Kostenzeilen sind unverändert.");
    expect(maske).not.toContain('titel="Gespeichert"');
  });
  it("meldet Gescheitertes nach dem Verlassen rot, mit „Zur Rechnung“; ausgeblieben bleibt stehen", () => {
    expect(maske).toContain('mitteilenGescheitert(scheiterSatz(name, art), zurRechnung, art === "ausgeblieben");');
    expect(scheiterSatz("Kowalski", "abgelehnt")).toBe("„Kowalski“ wurde nicht übernommen. Die Mängel stehen an der Rechnung.");
  });
  it("stellt beim Oeffnen wieder her, was offen lag, mit den Maengeln", () => {
    expect(maske).toContain('const liegt = offenesSpeichern(neu ? "neu" : id);');
    expect(maske).toContain("ordneMaengel(liegt.maengel, (t) => rechnungsstelle(t, gesendet0, einzeln0))");
  });
  it("die rote Mitteilung wird sofort angesagt, die gruene hoeflich", () => {
    expect(mitteilung).toContain('<div role="alert" aria-live="assertive" className={klasse}>');
    expect(mitteilung).toContain('<div role="status" aria-live="polite" className={klasse}>');
  });
});
