import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { nachRueckfragen, vertragOhneBlick } from "../pruefbildschirm";
import type { Objekt, Rueckfrage, Rueckfragestand, Vertragsfeld, Vertragsvorschlag } from "@/app/anbindung";

/* ===========================================================================
   Issue #752 (ADR 0297, Folgen 2026-10-07): Erhoehungsschreiben, dieselbe
   Datei und ein fehlender Name als Frage statt der Pruefseite. Die Uebernahme
   ohne Blick nimmt ein bestaetigtes Schreiben unveraendert mit und traegt die
   Namen bei der richtigen Person ein.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");
const klar = (wert: string | number): Vertragsfeld =>
  ({ wert, sicherheit: 0.99, verankert: true, fehlt: null, rechnerisch: null, fundstelle: null } as unknown as Vertragsfeld);
const haus = (id: string) => ({ id, strasse: "Musterstraße", hausnummer: "12a", plz: "76133", ort: "Karlsruhe", einheiten: [] }) as unknown as Objekt;
const antwort = (a: string, wert: string | null = null) => ({ antwort: a, wert, am: "2026-10-08T10:00:00Z" });
function frage(teil: Partial<Rueckfrage>): Rueckfrage {
  return {
    schluessel: "x", art: "rueckfrage_wert", feld: "beginn", satz: "", gelesen: null, form: null,
    kandidat: null, auswahl: [], abweichungen: [], berichtigen: false, antworten: [], antwort: null, zaehlt: true,
    ...teil,
  } as Rueckfrage;
}
const stand = (rueckfragen: Rueckfrage[]): Rueckfragestand =>
  ({ weg: "ohne_pruefseite", rueckfragen, offen: 0, felder: [], gruende: [] });
const SCHREIBEN = {
  beleg_id: "s1", gilt_ab: "2023-03-01",
  neu: { kaltmiete_cent: 55000, vorauszahlung_betriebskosten_cent: null, vorauszahlung_heizkosten_cent: null },
};
function vorschlag(s: Rueckfragestand | null, mieter: unknown[] = []): Vertragsvorschlag {
  return {
    beleg_id: "v1", seitenzahl: 3, objekt_id: null,
    objekt_vorschlag: { objekt_id: "o1", grund: "strasse_hausnummer_und_plz", ungefaehr: false, satz: "" },
    einheit_vorschlag: null, mietanpassungen: [SCHREIBEN], uebernahme: "nicht_uebernommen",
    mieter,
    felder: {
      beginn: klar("2019-10-01"), mieter_vorname: klar("Maria"), mieter_nachname: klar("Schulz"),
      einheit_bezeichnung: klar("Erdgeschoss links"),
      // Seit #937 ohne Vorwahl: eine neue Einheit braucht die gelesene Nutzung.
      nutzungsart: klar("wohnen"),
      objekt_strasse: klar("Musterstraße"), objekt_hausnummer: klar("12a"), objekt_plz: klar("76133"), objekt_ort: klar("Karlsruhe"),
    },
    befunde: [], konfidenz: 0.9, ist_mietvertrag: true, rueckfragen: s,
  } as unknown as Vertragsvorschlag;
}

describe("Uebernahme ohne Blick mit den neuen Fragen", () => {
  it("ein Schreiben ohne Rueckfragen haelt weiter an", () => {
    expect(vertragOhneBlick(vorschlag(null), [haus("o1")])).toBeNull();
  });
  it("ja zum Schreiben: es geht unveraendert mit", () => {
    const e = vertragOhneBlick(vorschlag(stand([
      frage({ schluessel: "rueckfrage_erhoehung|s1/2023-03-01/55000;;", art: "rueckfrage_erhoehung", feld: "mietanpassungen", dokument_id: "s1", antwort: antwort("ja") }),
    ])), [haus("o1")]);
    expect(e?.mietanpassungen).toEqual([{
      beleg_id: "s1", gilt_ab: "2023-03-01", kaltmiete_neu_cent: 55000,
      vorauszahlung_betriebskosten_neu_cent: null, vorauszahlung_heizkosten_neu_cent: null,
    }]);
  });
  it("nein zum Schreiben: es geht nicht mit", () => {
    const e = vertragOhneBlick(vorschlag(stand([
      frage({ schluessel: "rueckfrage_erhoehung|s1/2023-03-01/55000;;", art: "rueckfrage_erhoehung", feld: "mietanpassungen", dokument_id: "s1", antwort: antwort("nein") }),
    ])), [haus("o1")]);
    expect(e).not.toBeNull();
    expect(e?.mietanpassungen).toBeUndefined();
  });
  it("der beantwortete Name steht bei der zweiten Person, nicht in den Feldern", () => {
    const e = vertragOhneBlick(vorschlag(stand([
      frage({ feld: "mieter.2.vorname", form: "text", antwort: antwort("anders", "Erika") }),
    ]), [{ vorname: "Maria", nachname: "Schulz", rolle: "hauptmieter" }, { vorname: null, nachname: "Muster", rolle: "mitmieter" }]), [haus("o1")]);
    expect(e).not.toBeNull();
    expect(JSON.stringify(e?.mietverhaeltnis.mieter)).toContain("Erika");
  });
  it("Ja/Nein ist kein Feldwert", () => {
    expect(nachRueckfragen(stand([
      frage({ art: "rueckfrage_doppel", feld: "dieselbe_datei", antwort: antwort("ja") }),
    ])).werte).toEqual({});
  });
});

describe("Die Fragen auf der Karte", () => {
  const q = lies("../rueckfragen.tsx");
  it("Erhoehung und dieselbe Datei mit zwei Knoepfen und dem Weg zum Dokument", () => {
    expect(q).toContain("Ja, gehört dazu");
    expect(q).toContain("Ja, trotzdem übernehmen");
    expect(q).toContain("Schreiben ansehen");
  });
  it("Nein zur Datei entfernt die Kopie ueber den vorhandenen Weg", () => {
    expect(q).toContain("await api().belegEntfernen(belegId);");
    expect(q).toContain("Nein, diese Kopie entfernen");
  });
});
