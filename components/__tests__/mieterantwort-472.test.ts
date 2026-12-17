import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { antwortbareErhoehungen } from "@/components/vertragsanpassungen";

/* ===========================================================================
   Issue #472 (Lasse: Serverhaelfte mit #965), Ort von Nico am 2026-10-10:
   die Antwort des Mieters auf eine schon uebernommene Erhoehung wird auf der
   Dokumentseite des Vertrags eingetragen, solange `antwort_moeglich`.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");
const a = (teil: Record<string, unknown>) => ({ beleg_id: "s1", angewendet: true, anpassung: null, ...teil }) as never;

describe("Welche Erhöhungen eine Antwort annehmen", () => {
  it("nur angewendete mit antwort_moeglich", () => {
    const liste = [
      a({ beleg_id: "s1", anpassung: { mietanpassung_id: "m1", zustimmung: "nicht_noetig", antwort_moeglich: true } }),
      a({ beleg_id: "s2", anpassung: { mietanpassung_id: "m2", zustimmung: "erteilt", antwort_moeglich: false } }),
      a({ beleg_id: "s3", angewendet: false }),
      a({ beleg_id: "s4" }),
    ];
    expect(antwortbareErhoehungen(liste).map((x: { beleg_id: string }) => x.beleg_id)).toEqual(["s1"]);
  });
});

describe("Wo und wie", () => {
  it("auf der Dokumentseite eines übernommenen Vertrags", () => {
    const d = lies("../../app/(anwendung)/dokumente/[id]/page.tsx");
    expect(d).toContain('const vertragGeprueft = beleg !== null && geltendeArt(beleg) === "mietvertrag" && beleg.vom_nutzer_geprueft;');
    expect(d).toContain("<ErhoehungenNachUebernahme anpassungen={erhoehungen} />");
  });
  it("mit derselben Frage wie die Zustimmung am Objekt: Nein erst im zweiten Schritt", () => {
    const v = lies("../vertragsanpassungen.tsx");
    expect(v).toContain('import { Frage, STAND_TEXT } from "./zustimmung";');
    expect(v).toContain("mietanpassung_id: anpassung.mietanpassung_id,");
    expect(lies("../zustimmung.tsx")).toContain("Nein eintragen");
  });
  it("auch am angewendeten Schreiben in der Vertragsprüfung", () => {
    expect(lies("../vertragsanpassungen.tsx")).toContain('<p className="mt-a1 text-klein text-text/60">Schon als Mietstufe übernommen.</p>\n        <MieterAntwort a={a} />');
  });
});
