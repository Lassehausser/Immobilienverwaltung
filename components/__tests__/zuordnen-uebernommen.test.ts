import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { mockClient } from "@/app/anbindung/mock";
import { ApiFehler } from "@/app/anbindung/typen";
import { kennungVon } from "@/app/anbindung/meldung";
import { laedtNeuNach, neuLadenSatz } from "../neu-laden";
import { SITZUNG, bestandAus, mockBeleg, mockFenster, mockObjekt } from "./mock-bestand";

/* ===========================================================================
   Pruefung von rechnungsmaske-server, Runde 5: Waehlt man an einer
   UEBERNOMMENEN Rechnung ein anderes Objekt, ruft die Maske vor dem
   Speichern `belegZuordnen`. Der Server lehnt mit `bereits_bestaetigt` ohne
   Kennung ab (lib/server/belege.ts). Die Absage lief durch `laedtNeuNach`,
   die Maske lud neu, alle Eingaben waren weg, und sie sagte faelschlich
   „inzwischen als geprüft gespeichert“. Jetzt steht der Satz des Servers am
   Knopf, und die Eingaben bleiben.
   =========================================================================== */

afterEach(() => {
  vi.unstubAllGlobals();
});

const maske = readFileSync(new URL("../rechnungsmaske.tsx", import.meta.url), "utf8");
const speichern = maske.slice(maske.indexOf("async function speichern("), maske.indexOf("/* Der Satz an einer Angabe"));

describe("der Nachbau wie der Server", () => {
  it("lehnt das Zuordnen einer uebernommenen Rechnung ab, mit Kennung wie der Server seit #1561, und haengt nichts um", async () => {
    const { speicher, fenster } = mockFenster({
      sitzung: SITZUNG, objekte: [mockObjekt(), mockObjekt({ id: "anderes" })], belege: [mockBeleg({ vom_nutzer_geprueft: true })],
    });
    vi.stubGlobal("window", fenster);
    const f = await mockClient().belegZuordnen("r1", "anderes").catch((e: unknown) => e);
    expect(f).toBeInstanceOf(ApiFehler);
    expect((f as ApiFehler).code).toBe("bereits_bestaetigt");
    expect(kennungVon(f)).toBe("erst_bestaetigung_zuruecknehmen");
    expect((f as ApiFehler).message).toBe("Dieses Dokument ist bestätigt. Nehmen Sie die Bestätigung zurück, bevor Sie es einem anderen Objekt zuordnen.");
    expect(bestandAus(speicher).belege[0].objekt_id).toBe("haus");
  });

  it("eine ungepruefte ordnet er weiter zu", async () => {
    const { fenster } = mockFenster({ sitzung: SITZUNG, objekte: [mockObjekt(), mockObjekt({ id: "anderes" })], belege: [mockBeleg({})] });
    vi.stubGlobal("window", fenster);
    expect((await mockClient().belegZuordnen("r1", "anderes")).objekt_id).toBe("anderes");
  });

  /* Runde 6, Befund 2: hier ungeprueft geladen, in einem zweiten Tab
     inzwischen uebernommen. Der Nachbau haelt den Stand des zweiten Tabs. */
  it("ungeprueft geladen, anderswo inzwischen uebernommen: die Absage laedt neu, mit Satz", async () => {
    const { fenster } = mockFenster({
      sitzung: SITZUNG, objekte: [mockObjekt(), mockObjekt({ id: "anderes" })], belege: [mockBeleg({ vom_nutzer_geprueft: true })],
    });
    vi.stubGlobal("window", fenster);
    const f = await mockClient().belegZuordnen("r1", "anderes").catch((e: unknown) => e);
    expect(laedtNeuNach(f, true)).toBe(true);
    expect(neuLadenSatz(f as ApiFehler)).toBe("Die Rechnung ist inzwischen als geprüft gespeichert. Ihre Änderung ist nicht gespeichert; hier steht jetzt der aktuelle Stand.");
  });

  it("diese Absage laedt an einer geprueft geladenen Rechnung nicht neu", async () => {
    const { fenster } = mockFenster({
      sitzung: SITZUNG, objekte: [mockObjekt(), mockObjekt({ id: "anderes" })], belege: [mockBeleg({ vom_nutzer_geprueft: true })],
    });
    vi.stubGlobal("window", fenster);
    const f = await mockClient().belegZuordnen("r1", "anderes").catch((e: unknown) => e);
    expect(laedtNeuNach(f, false)).toBe(false);
  });
});

describe("in der Maske", () => {
  it("faengt belegZuordnen selbst ab: Satz am Knopf, Eingaben bleiben; neu geladen nur nach laedtNeuNach", () => {
    const aufruf = speichern.indexOf("await api().belegZuordnen(id, objektId);");
    const versuch = speichern.lastIndexOf("try {", aufruf);
    /* Das `try` gehoert zum Zuordnen, nicht zum ganzen Speichern. */
    expect(speichern.slice(versuch, aufruf).trim()).toBe("try {");
    const zuordnen = speichern.slice(versuch, speichern.indexOf("/* Neu uebernehmen nur", aufruf));
    expect(zuordnen).toContain('setFehler(z instanceof ApiFehler ? z.message : "Die Rechnung ließ sich dem Objekt nicht zuordnen.");');
    /* Runde 6, Befund 2: dieselbe Frage wie nach dem Speichern. */
    const frage = zuordnen.indexOf("if (z instanceof ApiFehler && laedtNeuNach(z, !beleg?.vom_nutzer_geprueft)) {");
    expect(frage).toBeGreaterThan(-1);
    expect(zuordnen.indexOf("maskeNeuLaden(neuLadenSatz(z));")).toBeGreaterThan(frage);
    expect(zuordnen.indexOf("setFehler(")).toBeGreaterThan(zuordnen.indexOf("maskeNeuLaden(neuLadenSatz(z));"));
  });

  it("neu laden nach bereits_bestaetigt ohne Kennung nur, wenn ungeprueft geladen", () => {
    expect(speichern).toContain("laedtNeuNach(e, !beleg?.vom_nutzer_geprueft)");
  });
});
