import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { httpClient } from "../anbindung/http";
import { ApiFehler } from "../anbindung/typen";

/* ===========================================================================
   Issue #559 (ADR 0246): die Abrechnung an den Mieter als PDF im Abschluss.
   Geprueft am Verhalten, was `fetch` bekommt, und an der Quelle, dass erst
   nach dem Ansehen freigegeben wird (Regel 8).
   =========================================================================== */

type Anfrage = { adresse: string; methode: string; rumpf: unknown };
function mitServer(antwort: () => Response) {
  const gesehen: Anfrage[] = [];
  vi.stubGlobal("fetch", vi.fn(async (adresse: string, init?: RequestInit) => {
    gesehen.push({ adresse, methode: init?.method ?? "GET", rumpf: init?.body ? JSON.parse(String(init.body)) : undefined });
    return antwort();
  }));
  return gesehen;
}
const json = (inhalt: unknown, status = 200) => () =>
  new Response(JSON.stringify(inhalt), { status, headers: { "Content-Type": "application/json" } });

afterEach(() => {
  vi.unstubAllGlobals();
});

const STAND = { kennung: "o1:2025", fingerabdruck: "abc" };

describe("Die Wege zum Server", () => {
  it("erzeugen: POST an den Stand der Seite, mit dem Fingerabdruck", async () => {
    const gesehen = mitServer(json({ ok: true, fassung: { id: "f1" }, hinweise: [], offen_ob_versendet: null }));
    const e = await httpClient().abrechnungsdokumentErzeugen("mv1", STAND);
    expect(gesehen[0].methode).toBe("POST");
    expect(gesehen[0].adresse).toMatch(/\/api\/abrechnungen\/o1(:|%3A)2025\/dokumente\/mv1$/);
    expect(gesehen[0].rumpf).toEqual({ fingerabdruck: "abc" });
    expect(e.fassung.id).toBe("f1");
  });
  it("erzeugen: fehlt etwas, kommen alle Maengel mit", async () => {
    mitServer(json({
      code: "angaben_unvollstaendig",
      meldung: "Das Dokument lässt sich so noch nicht erzeugen.",
      maengel: ["Es ist kein Konto für Zahlungen hinterlegt, weder im Profil noch an diesem Objekt."],
    }, 422));
    const f = await httpClient().abrechnungsdokumentErzeugen("mv1", STAND).catch((x: unknown) => x);
    expect(f).toBeInstanceOf(ApiFehler);
    expect((f as ApiFehler).maengel).toHaveLength(1);
  });
  it("freigeben: POST mit der Pruefsumme", async () => {
    const gesehen = mitServer(json({ ok: true, fassung: { id: "f1", fassung: 1 }, abgeloest: null, hinweise: [] }));
    await httpClient().ausgangsfassungFreigeben("f1", "a".repeat(64));
    expect(gesehen[0].adresse).toContain("/api/ausgang/f1/freigabe");
    expect(gesehen[0].rumpf).toEqual({ pruefsumme: "a".repeat(64) });
  });
  it("Versand: Tag und Weg, Antwort ist die Fassung", async () => {
    const gesehen = mitServer(json({ ok: true, fassung: { id: "f1", zustand: "versendet" } }));
    const f = await httpClient().ausgangsfassungVersendet("f1", { versendet_am: "2026-10-01", versandweg: "post" });
    expect(gesehen[0].adresse).toContain("/api/ausgang/f1/versand");
    expect(gesehen[0].rumpf).toEqual({ versendet_am: "2026-10-01", versandweg: "post" });
    expect(f.zustand).toBe("versendet");
  });
  it("Anschrift nach Auszug: PUT mit dem Text", async () => {
    const gesehen = mitServer(json({ ok: true, anschrift: "Gartenweg 3\n79100 Freiburg" }));
    const a = await httpClient().anschriftNachAuszugSetzen("mv1", "Gartenweg 3\n79100 Freiburg");
    expect(gesehen[0].methode).toBe("PUT");
    expect(gesehen[0].adresse).toContain("/api/mietverhaeltnisse/mv1/anschrift-nach-auszug");
    expect(a).toBe("Gartenweg 3\n79100 Freiburg");
  });
  it("die Datei: als Blob, mit dem Namen vom Server", async () => {
    mitServer(() => new Response("%PDF-1.4", {
      status: 200,
      headers: { "Content-Type": "application/pdf", "Content-Disposition": 'inline; filename="Betriebskostenabrechnung-2025-Fassung-1.pdf"' },
    }));
    const d = await httpClient().ausgangsfassungLaden("f1");
    expect(d.dateiname).toBe("Betriebskostenabrechnung-2025-Fassung-1.pdf");
    expect(await d.datei.text()).toBe("%PDF-1.4");
  });
  it("die Datei: der Name mit Umlauten kommt aus filename*, nicht verstümmelt aus filename", async () => {
    mitServer(() => new Response("%PDF-1.4", {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": "inline; filename=\"Probestra_e 12 - EG.pdf\"; filename*=UTF-8''Probestra%C3%9Fe%2012%20-%20EG%20-%20G%C3%BCnes.pdf",
      },
    }));
    const d = await httpClient().ausgangsfassungLaden("f1");
    expect(d.dateiname).toBe("Probestraße 12 - EG - Günes.pdf");
  });
  it("die Datei: eine Absage wird ein ApiFehler mit Code", async () => {
    mitServer(json({ code: "beleg_nicht_gefunden", meldung: "Dieses Dokument gibt es nicht." }, 404));
    const f = await httpClient().ausgangsfassungLaden("f1").catch((x: unknown) => x);
    expect(f).toBeInstanceOf(ApiFehler);
    expect((f as ApiFehler).code).toBe("beleg_nicht_gefunden");
  });
});

describe("An der Quelle", () => {
  const zeile = readFileSync(new URL("../../components/abrechnung-an-mieter.tsx", import.meta.url), "utf8");
  it("freigegeben wird erst, wenn genau dieser Entwurf am Bildschirm stand", () => {
    /* Seit #1169 zusaetzlich gesperrt, solange die Frage zum Versand offen
       ist. Seit dem 2026-11-05 steht der Knopf nur unter dem gezeigten
       Entwurf (Nico), statt gesperrt neben „Ansehen“. */
    expect(zeile).toContain("{entwurf && ansicht.fassungId === entwurf.id ? (");
    expect(zeile).toContain("disabled={laeuft !== null || Boolean(offenOb) || Boolean(versand)}");
    expect(zeile).toContain("if (!entwurf || ansicht?.fassungId !== entwurf.id) return;");
  });
  it("mit der Pruefsumme der gezeigten Datei, nicht der aus der Liste", () => {
    expect(zeile).toContain("pruefsumme: await pruefsummeVon(geladen.datei)");
    expect(zeile).toContain("api().ausgangsfassungFreigeben(entwurf.id, pruefsumme)");
  });
  it("bei stand_geaendert wird neu gerechnet und nichts wiederholt", () => {
    expect(zeile).toContain('f.code === "stand_geaendert"');
    expect(zeile).toContain("await onStandGeaendert();");
  });
});
