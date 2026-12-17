import { describe, expect, it } from "vitest";
import { aktuellesMv } from "../objekt-ansicht";
import type { Einheit } from "@/app/anbindung";

/* Eine Wohnung nach dem Auszug ist nicht vermietet, auch wenn ihr letztes
   Mietverhaeltnis das juengste begonnene und damit `aktuell` ist (ADR 0223,
   Folgen 2026-09-29). Gefunden in der Gesamtpruefung vom 2026-10-19: die
   Startseite zeigte "Vermietet 21 von 21" bei 32 % Leerstand in den Finanzen. */

const mv = (id: string, aktuell: boolean, beendet: boolean) => ({ id, aktuell, beendet });
const einheit = (mvs: ReturnType<typeof mv>[]) => ({ mietverhaeltnisse: mvs }) as unknown as Einheit;

describe("aktuellesMv", () => {
  it("nimmt das laufende aktuelle", () => {
    expect(aktuellesMv(einheit([mv("a", true, false)]))?.id).toBe("a");
  });

  it("nimmt ein beendetes nicht, auch wenn es aktuell ist", () => {
    expect(aktuellesMv(einheit([mv("a", true, true)]))).toBeNull();
  });

  it("ohne Mietverhaeltnis keines", () => {
    expect(aktuellesMv(einheit([]))).toBeNull();
  });
});
