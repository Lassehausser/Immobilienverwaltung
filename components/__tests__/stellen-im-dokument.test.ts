import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import type { Fundstelle, Vorschlagsmietsache } from "@/app/anbindung";
import { heutigerSachbetrag, lesungsSchluessel, rahmenDerSachen, sachenAusVorschlag, sachenNachVorschlag, schluesselDerSachen, stelleDerWeiterenPerson, stelleImVertrag, stellenDerSachen } from "../pruefbildschirm";
import { stelleInAbrechnung } from "../abrechnungspruefung";
import { pflichtfelderVertrag } from "@/lib/lesezustand";

/* ===========================================================================
   Issue #935, Testfall A4 "Stellen im Dokument": wo rechts eine Angabe
   steht, leuchtet beim Darueberfahren links die Stelle, an der sie gelesen
   wurde. Je Teil ein Abschnitt.

   Die Daten hier sind nachgebaut, in der Form, die der Server schickt
   (`Vorschlagsmietsache` mit `fundstelle`). Die Fundstellen selbst rechnet
   der Server; geprueft wird, dass die Oberflaeche sie nicht verwirft und
   nicht vertauscht.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");

const stelle = (seite: number, oben: number): Fundstelle => ({
  seite,
  beleg_id: "b1",
  kasten: { links: 10, oben, breite: 50, hoehe: 2 },
  sicherheit: 0.99,
  woerter: 3,
  text: "",
  art: "text",
});

const sache = (art_code: string, bezeichnung: string | null, betrag_cent: number | null, fundstelle: Fundstelle | null): Vorschlagsmietsache => ({
  art_code, bezeichnung, betrag_cent, sicherheit: fundstelle ? 0.99 : null, verankert: fundstelle !== null, fundstelle,
});

/* Der Schluessel einer einzelnen Sache, aus ihrer Stelle im Vertrag. */
const k = (s: Vorschlagsmietsache) => schluesselDerSachen([s])[0];

describe("Garage und andere mitvermietete Sachen (Notiz 4)", () => {
  /* Wie im Vertrag der Wohnung 15: die Garage mit Betrag (ihre Stelle ist
     die Betragszeile in Paragraph 3), daneben ein Stellplatz ohne Preis mit
     eigener Stelle auf einer anderen Seite. */
  const garageBetragszeile = stelle(2, 41);
  const stellplatzKreuz = stelle(1, 73);
  const gelesen = [sache("garage", null, 6000, garageBetragszeile), sache("stellplatz", "Nr.", null, stellplatzKreuz)];

  it("die Fundstelle geht beim Uebertragen ins Formular nicht verloren", () => {
    const form = sachenAusVorschlag({ mietsachen: gelesen })!;
    expect(form.map((s) => s.fundstelle)).toEqual([garageBetragszeile, stellplatzKreuz]);
  });

  it("je Sache ein Rahmen, mit demselben Schluessel wie ihre Zeile", () => {
    const form = sachenAusVorschlag({ mietsachen: gelesen })!;
    const rahmen = rahmenDerSachen(gelesen);
    expect(rahmen.map((r) => r.schluessel)).toEqual(form.map((s) => s.schluessel));
    expect(rahmen[0]).toMatchObject({ seite: 2, kasten: garageBetragszeile.kasten, beschriftung: "Garage" });
  });

  it("Darf nicht: die Zeile der Garage leuchtet die Stelle des Stellplatzes", () => {
    const form = sachenAusVorschlag({ mietsachen: gelesen })!;
    const rahmen = rahmenDerSachen(gelesen);
    for (const zeile of form) {
      const r = rahmen.find((x) => x.schluessel === zeile.schluessel)!;
      expect(r.seite).toBe(zeile.fundstelle!.seite);
      expect(r.kasten).toEqual(zeile.fundstelle!.kasten);
    }
    const garage = rahmen.find((x) => x.schluessel === form[0].schluessel)!;
    expect(garage.kasten).not.toEqual(stellplatzKreuz.kasten);
  });

  it("Darf nicht: eine Sache ohne Stelle verschiebt die Schluessel der anderen", () => {
    const mitLuecke = [sache("keller", null, 2000, null), ...gelesen];
    const form = sachenAusVorschlag({ mietsachen: mitLuecke })!;
    const rahmen = rahmenDerSachen(mitLuecke);
    expect(rahmen.map((r) => r.schluessel)).toEqual([k(gelesen[0]), k(gelesen[1])]);
    expect(form[1]).toMatchObject({ schluessel: k(gelesen[0]), art_code: "garage" });
    expect(rahmen[0].kasten).toEqual(garageBetragszeile.kasten);
  });

  it("die Zeilen unter Mitvermietet waehlen beim Darueberfahren ihre Stelle", () => {
    const karte = lies("../pruefbildschirm.tsx");
    expect(karte).toContain("onMouseEnter={() => onWaehle(x.fundstelle && x.schluessel ? x.schluessel : null)}");
    expect(karte).toContain(".concat(rahmenDerSachen(vorschlag?.mietsachen ?? []))");
  });
});

describe("Die kurze Frage (Notiz 8a)", () => {
  it("jedes Pflichtfeld, nach dem der Server beim Vertrag fragt, hat eine Stelle", () => {
    for (const feld of pflichtfelderVertrag({ objektNeu: true, einheitNeu: true })) {
      expect(stelleImVertrag(feld), feld).not.toBeNull();
    }
  });
  it("die Felder einer Zeile fuehren zum Rahmen der Zeile", () => {
    expect(stelleImVertrag("beginn")).toBe("beginn");
    expect(stelleImVertrag("mieter_nachname")).toBe("mieter_vorname");
    expect(stelleImVertrag("objekt_plz")).toBe("objekt_strasse");
    expect(stelleImVertrag("objekt")).toBe("objekt_strasse");
    expect(stelleImVertrag("einheit")).toBe("einheit_bezeichnung");
    expect(stelleImVertrag("kaltmiete_cent")).toBe("kaltmiete_cent");
    expect(stelleImVertrag("mieter.2.nachname")).toBe("mieter.2");
  });
  it("Darf nicht: eine Frage leuchtet die Stelle eines anderen Feldes", () => {
    /* Die zweite Person ist nicht der Hauptmieter, die Kaltmiete nicht die
       Kaution, der Mietbeginn nicht das Mietende. */
    expect(stelleImVertrag("mieter.2.vorname")).not.toBe("mieter_vorname");
    expect(stelleImVertrag("mieter.3.vorname")).toBe("mieter.3");
    expect(stelleImVertrag("kaltmiete_cent")).not.toBe("kaution_cent");
    expect(stelleImVertrag("beginn")).not.toBe("ende");
  });
  it("was keine Stelle hat, bleibt ohne", () => {
    for (const feld of ["ist_weg", "mietanpassungen", "dieselbe_datei"]) expect(stelleImVertrag(feld), feld).toBeNull();
    expect(stelleInAbrechnung("ist_weg")).toBeNull();
  });
  it("auf der Abrechnung: die Felder der Fragen", () => {
    expect(stelleInAbrechnung("abrechnungszeitraum")).toBe("abrechnungszeitraum");
    expect(stelleInAbrechnung("vorauszahlung")).toBe("vorauszahlung");
    expect(stelleInAbrechnung("saldo")).toBe("saldo");
    expect(stelleInAbrechnung("gesamtkosten")).toBe("gesamtkosten");
    expect(stelleInAbrechnung("objekt")).toBe("objekt_strasse");
    expect(stelleInAbrechnung("saldo")).not.toBe("vorauszahlung");
  });
  it("beide Karten geben der Frage die Stelle, und die ganze Frage ist der Bereich", () => {
    for (const datei of ["../pruefbildschirm.tsx", "../abrechnungspruefung.tsx"]) {
      const karte = lies(datei);
      expect(karte, datei).toContain("stelle={stelleDa}");
      expect(karte, datei).toContain("onWaehle={waehle}");
    }
    const fragen = lies("../rueckfragen.tsx");
    /* Am Listeneintrag der ganzen Frage, nicht an einem Wort im Satz. */
    expect(fragen).toContain("<li key={f.schluessel} {...amBlatt(f.feld)}>");
    expect(fragen).toContain("onMouseEnter: () => onWaehle(s), onFocus: () => onWaehle(s)");
  });
  it("die Gesamtkosten bekommen einen Rahmen nur, solange nach ihnen gefragt wird", () => {
    const karte = lies("../abrechnungspruefung.tsx");
    expect(karte).toContain('fragenZeigen && vorschlag.fundstellen.gesamtkosten && rueckfragen?.rueckfragen.some((f) => f.feld === "gesamtkosten")');
  });
});

describe("Nach der Uebernahme (Notiz 11, B-fundstellen-3)", () => {
  const garage = sache("garage", null, 6000, stelle(2, 41));
  const keller = sache("keller", "Nr. 3", 1500, stelle(2, 44));
  const stellplatz = sache("stellplatz", "Nr.", null, stelle(1, 73));

  it("jede Sache im Bestand findet ihre gelesene, auch in anderer Reihenfolge", () => {
    const bestand = [{ art_code: "keller", bezeichnung: "Nr. 3" }, { art_code: "garage", bezeichnung: null }];
    expect(stellenDerSachen(bestand, [garage, keller])).toEqual([k(keller), k(garage)]);
  });

  it("eine im Bestand anders benannte Sache, wenn ihre Art eindeutig ist", () => {
    /* Wie im Lauf: gelesen ohne Lage, im Bestand mit "Nr.". */
    expect(stellenDerSachen([{ art_code: "garage", bezeichnung: "Nr." }, { art_code: "stellplatz", bezeichnung: "Nr." }], [garage, stellplatz]))
      .toEqual([k(garage), k(stellplatz)]);
  });

  it("Darf nicht: eine Sache leuchtet die Stelle einer anderen", () => {
    /* Zwei Garagen, keine passt nach der Lage: lieber keine Stelle als die
       falsche. */
    const zwei = [sache("garage", "Nr. 1", 6000, stelle(2, 41)), sache("garage", "Nr. 2", 6000, stelle(2, 45))];
    expect(stellenDerSachen([{ art_code: "garage", bezeichnung: "A" }, { art_code: "garage", bezeichnung: "B" }], zwei)).toEqual([null, null]);
    /* Eine Garage im Bestand, gelesen nur ein Keller: keine Stelle. */
    expect(stellenDerSachen([{ art_code: "garage", bezeichnung: null }], [keller])).toEqual([null]);
    /* Zwei Garagen, die Lage passt: jede ihre eigene. */
    expect(stellenDerSachen([{ art_code: "garage", bezeichnung: "Nr. 2" }, { art_code: "garage", bezeichnung: "Nr. 1" }], zwei)).toEqual([k(zwei[1]), k(zwei[0])]);
  });

  it("Darf nicht: von zwei gleichen Sachen leuchtet nach dem Entfernen der einen die entfernte", () => {
    /* Gelesen zwei Garagen ohne Lage, 60,00 und 50,00. Der Vermieter
       entfernt die erste; im Bestand steht eine Garage mit 50,00. */
    const zweiGaragen = [sache("garage", null, 6000, stelle(2, 41)), sache("garage", null, 5000, stelle(2, 45))];
    const mitBetrag = (cent: number) => [{ gueltig_ab: "2024-01-01", betrag_cent: cent }];
    expect(stellenDerSachen([{ art_code: "garage", bezeichnung: null, betraege: mitBetrag(5000) }], zweiGaragen)).toEqual([k(zweiGaragen[1])]);
    /* Ebenso, wenn die Lage im Bestand anders heisst. */
    expect(stellenDerSachen([{ art_code: "garage", bezeichnung: "Nr.", betraege: mitBetrag(6000) }], zweiGaragen)).toEqual([k(zweiGaragen[0])]);
    /* Beide geblieben, jede mit ihrem Betrag: jede ihre eigene. */
    expect(stellenDerSachen(
      [{ art_code: "garage", bezeichnung: null, betraege: mitBetrag(5000) }, { art_code: "garage", bezeichnung: null, betraege: mitBetrag(6000) }],
      zweiGaragen,
    )).toEqual([k(zweiGaragen[1]), k(zweiGaragen[0])]);
    /* Der Betrag passt zu keiner (nach einer Erhoehung) oder zu beiden: keine Stelle. */
    expect(stellenDerSachen([{ art_code: "garage", bezeichnung: null, betraege: mitBetrag(7000) }], zweiGaragen)).toEqual([null]);
    const gleichTeuer = [sache("garage", null, 6000, stelle(2, 41)), sache("garage", null, 6000, stelle(2, 45))];
    expect(stellenDerSachen([{ art_code: "garage", bezeichnung: null, betraege: mitBetrag(6000) }], gleichTeuer)).toEqual([null]);
    /* Ohne Betraege im Bestand: keine Stelle. */
    expect(stellenDerSachen([{ art_code: "garage", bezeichnung: null }], zweiGaragen)).toEqual([null]);
  });

  it("die weitere Person leuchtet nur, wenn ihr Name zu einer gelesenen passt", () => {
    const gelesen = [
      { vorname: "Erste", nachname: "Hauptperson" },
      { vorname: "Zweite", nachname: "Person" },
      { vorname: "Dritte", nachname: "Person" },
    ];
    expect(stelleDerWeiterenPerson("Zweite Person", gelesen)).toBe("mieter.2");
    /* Person 2 im Formular entfernt, Person 3 behalten: deren Stelle. */
    expect(stelleDerWeiterenPerson("Dritte Person", gelesen)).toBe("mieter.3");
    /* Gross- und Kleinschreibung, Leerzeichen: gleich. */
    expect(stelleDerWeiterenPerson("  dritte   PERSON ", gelesen)).toBe("mieter.3");
    /* Nur der Nachname gelesen. */
    expect(stelleDerWeiterenPerson("Person", [gelesen[0], { vorname: null, nachname: "Person" }])).toBe("mieter.2");
  });

  it("Darf nicht: die weitere Person leuchtet die Stelle einer anderen", () => {
    const gelesen = [{ vorname: "Erste", nachname: "Hauptperson" }, { vorname: "Zweite", nachname: "Person" }];
    /* Eine selbst hinzugefuegte Person: keine Stelle, nicht die von Person 2. */
    expect(stelleDerWeiterenPerson("Eigene Eingabe", gelesen)).toBeNull();
    /* Der Hauptmieter ist nie die weitere Person. */
    expect(stelleDerWeiterenPerson("Erste Hauptperson", gelesen)).toBeNull();
    /* Zwei Gelesene mit demselben Namen: keine. */
    expect(stelleDerWeiterenPerson("Zweite Person", [...gelesen, { vorname: "Zweite", nachname: "Person" }])).toBeNull();
    expect(stelleDerWeiterenPerson("", gelesen)).toBeNull();
    const karte = lies("../pruefbildschirm.tsx");
    expect(karte).toContain("stelle: weitere.length === 1 ? stelleDerWeiterenPerson(weitere[0], gelesenePersonen) : null");
    expect(karte).toContain("gelesenePersonen={vorschlag.mieter ?? []}");
  });

  it("eine neue Lesung baut das Formular neu, eine Antwort nicht", () => {
    const person = (oben: number) => ({ rolle: "hauptmieter" as const, vorname: "A", nachname: "B", sicherheit: 0.99, verankert: true, fundstelle: stelle(1, oben) });
    const v = { beleg_id: "b1", mietsachen: [garage, keller], mieter: [person(10)] };
    /* Ein anderer Wert (etwa nach einer Antwort): derselbe Schluessel. */
    const nachAntwort = { ...v, mietsachen: [{ ...garage, betrag_cent: 6500 }, keller] };
    expect(lesungsSchluessel(nachAntwort)).toBe(lesungsSchluessel(v));
    /* Eine neue Lesung mit anderen Personen: ein neuer. */
    expect(lesungsSchluessel({ ...v, mieter: [person(20)] })).not.toBe(lesungsSchluessel(v));
    expect(lesungsSchluessel({ ...v, beleg_id: "b2" })).not.toBe(lesungsSchluessel(v));
    expect(lies("../pruefbildschirm.tsx")).toContain("<Uebernahme\n      key={lesungsSchluessel(vorschlag)}");
  });

  it("der Schluessel einer Sache haengt an ihrer Stelle, nicht an ihrem Platz in der Liste", () => {
    expect(schluesselDerSachen([garage, keller])).toEqual(schluesselDerSachen([keller, garage]).reverse());
    /* Zwei Sachen an derselben Stelle: trotzdem zwei Schluessel. */
    const doppelt = schluesselDerSachen([garage, { ...garage, art_code: "stellplatz" }]);
    expect(new Set(doppelt).size).toBe(2);
    /* Ohne Stelle: Art und Betrag, eindeutig auch bei zweien. */
    const ohne = schluesselDerSachen([sache("keller", null, 2000, null), sache("keller", null, 2000, null), sache("keller", null, 3000, null)]);
    expect(new Set(ohne).size).toBe(3);
    /* Gleiche Stelle und gleiche Art: erst dann der Zaehler. */
    const gleich = schluesselDerSachen([garage, { ...garage, bezeichnung: "Nr. 2" }]);
    expect(gleich[1]).toBe(`${gleich[0]}#2`);
  });

  it("Darf nicht: faellt von zwei Sachen an derselben Stelle die erste weg, rueckt die zweite auf ihren Schluessel", () => {
    /* Abloese und Stellplatz an derselben Stelle. Der Vermieter traegt beim
       Stellplatz 35,00 ein und antwortet dann "Einmalig": der Server nimmt
       die Abloese heraus. Sie darf nicht als monatliche Sache stehen bleiben,
       und der Stellplatz darf samt Eingabe nicht verschwinden. */
    const ort = stelle(2, 20);
    const abloese = sache("sonstiges", "Ablöse", 50000, ort);
    const stellplatz = sache("stellplatz", null, 3000, ort);
    const vorher = sachenAusVorschlag({ mietsachen: [abloese, stellplatz] })!;
    const jetzt = sachenAusVorschlag({ mietsachen: [stellplatz] })!;
    expect(jetzt[0].schluessel).toBe(vorher[1].schluessel);
    const form = vorher.map((x) => (x.art_code === "stellplatz" ? { ...x, betrag: "35,00" } : x));
    const neu = sachenNachVorschlag(form, vorher, jetzt)!;
    expect(neu.map((x) => [x.art_code, x.betrag])).toEqual([["stellplatz", "35,00"]]);
  });

  it("Darf nicht: die Antwort \"Gehört zur Monatsmiete\" verliert Eingaben", () => {
    /* Gelesen: Garage, Abloese, Keller. Die Abloese gilt als einmalig, der
       Server laesst sie aus der Liste. Der Vermieter berichtigt die Garage
       und entfernt den Keller, dann antwortet er "Gehoert zur Monatsmiete":
       der Server nimmt die Abloese wieder auf, an ihrem Platz in der Mitte. */
    const abloese = sache("sonstiges", "Ablöse", 60000, stelle(3, 12));
    const person = { rolle: "hauptmieter" as const, vorname: "A", nachname: "B", sicherheit: 0.99, verankert: true, fundstelle: stelle(1, 10) };
    const vorher = { beleg_id: "b1", mietsachen: [garage, keller], mieter: [person] };
    const nachher = { ...vorher, mietsachen: [garage, abloese, keller] };
    /* Das Formular baut nicht neu auf: derselbe Schluessel an <Uebernahme>. */
    expect(lesungsSchluessel(nachher)).toBe(lesungsSchluessel(vorher));
    /* Die Sachen: Eingabe und Entfernen bleiben, die Abloese kommt dazu. */
    const anfang = sachenAusVorschlag(vorher)!;
    const form = [{ ...anfang[0], betrag: "65,00" }];
    const neu = sachenNachVorschlag(form, anfang, sachenAusVorschlag(nachher))!;
    expect(neu.map((x) => [x.art_code, x.betrag])).toEqual([["garage", "65,00"], ["sonstiges", "600,00"]]);
    /* Jede Zeile leuchtet weiter ihre eigene Stelle. */
    const rahmen = rahmenDerSachen(nachher.mietsachen);
    for (const zeile of neu) expect(rahmen.find((r) => r.schluessel === zeile.schluessel)?.kasten).toEqual(zeile.fundstelle!.kasten);
    /* Zurueck auf "Einmalig": die Abloese geht wieder, die Eingabe bleibt. */
    const zurueck = sachenNachVorschlag(neu, sachenAusVorschlag(nachher), sachenAusVorschlag(vorher))!;
    expect(zurueck.map((x) => [x.art_code, x.betrag])).toEqual([["garage", "65,00"]]);
    /* Abgeglichen wird im Formular selbst, ohne neuen Aufbau. */
    expect(lies("../pruefbildschirm.tsx")).toContain("setSachen(sachenNachVorschlag(sachen, sachenVorher, sachenJetzt));");
  });

  it("eine gelesene Sache ohne Fundstelle vergibt keinen Schluessel", () => {
    expect(stellenDerSachen([{ art_code: "garage", bezeichnung: null }], [sache("garage", null, 6000, null)])).toEqual([null]);
  });

  it("der Betrag, der heute gilt", () => {
    const stufen = [{ gueltig_ab: "2024-01-01", betrag_cent: 6000 }, { gueltig_ab: "2020-01-01", betrag_cent: 5000 }, { gueltig_ab: "2030-01-01", betrag_cent: 7000 }];
    expect(heutigerSachbetrag(stufen, "2026-10-10")).toBe(6000);
    expect(heutigerSachbetrag([{ gueltig_ab: "2030-01-01", betrag_cent: 7000 }], "2026-10-10")).toBe(7000);
    expect(heutigerSachbetrag([], "2026-10-10")).toBeNull();
  });

  it("die Liste der uebernommenen Angaben ist mit dem Blatt verbunden und zeigt die Sachen", () => {
    const karte = lies("../pruefbildschirm.tsx");
    expect(karte).toContain("stelleDa={(s) => rahmen.some((r) => r.schluessel === s)}");
    expect(karte).toContain("onMouseEnter={onWaehle ? () => onWaehle(stelle) : undefined}");
    expect(karte).toContain("const sachstellen = stellenDerSachen(sachen, gelesen);");
  });
});

describe("Eine Pflichtangabe fehlt (Notizen 12 und 18)", () => {
  const vertrag = lies("../pruefbildschirm.tsx");
  const abrechnung = lies("../abrechnungspruefung.tsx");
  const sprung = lies("../sprung.tsx");

  it("Einheit und Objekt zeigen ihre Stelle: Lage und Anschrift", () => {
    expect(stelleImVertrag("einheit")).toBe("einheit_bezeichnung");
    expect(stelleImVertrag("objekt")).toBe("objekt_strasse");
    expect(stelleInAbrechnung("objekt")).toBe("objekt_strasse");
    expect(vertrag).toContain('{ kurz: "Einheit", ziel: sprungziel("einheit"), stelle: stelleImVertrag("einheit") }');
    expect(vertrag).toContain('{ kurz: "Objekt", ziel: sprungziel("objekt"), stelle: stelleImVertrag("objekt") }');
    expect(abrechnung).toContain('stelle: stelleInAbrechnung("objekt")');
  });

  it("Darf nicht: das Wort zeigt die Stelle eines anderen Feldes als das, zu dem der Klick springt", () => {
    /* Ziel und Stelle kommen aus demselben Feld. */
    expect(vertrag).toContain("return { kurz: p.kurz, ziel: sprungziel(feld), stelle: stelleImVertrag(feld) };");
    expect(stelleImVertrag("einheit")).not.toBe("objekt_strasse");
    expect(stelleInAbrechnung("abrechnungszeitraum")).toBe("abrechnungszeitraum");
  });

  it("das Wort ist unterstrichen, Darueberfahren waehlt die Stelle, der Klick springt", () => {
    expect(sprung).toContain('<span className="underline decoration-1 underline-offset-4">{f.kurz}</span>');
    expect(sprung).toContain("onMouseEnter={stelle ? () => onStelle!(stelle) : undefined}");
    expect(sprung).toContain("onMouseLeave={stelle ? () => onStelle!(null) : undefined}");
    expect(sprung).toContain("onClick={() => springe(f.ziel)}");
  });

  it("auf beiden Pruefseiten mit der Stelle verbunden", () => {
    /* Beim Vertrag seit ADR 0417 ohne eigene Zaehlung; der Sprung bleibt beim Uebernehmen. */
    expect(vertrag).toContain("if (pflichtSprung[0]) springe(pflichtSprung[0].ziel);");
    expect(abrechnung).toContain("<Sprungliste fehlt={pflichtSprung} onStelle={waehle} />");
  });
});
