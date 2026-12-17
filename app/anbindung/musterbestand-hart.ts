
import type { Beleg, Kostenpositionseingabe, Objektaenderung } from "./typen";
import type { Musterbeleg } from "./musterbestand";

/* ===========================================================================
   Der harte Musterbestand fuer den Nachbau (Nico, 2026-11-10).

   Der Musterbestand daneben (`musterbestand.ts`, `?muster=neu`) zeigt jeden
   Fall einmal und sauber. Dieser zeigt, was Lasse am 2026-11-09 mit dem
   eigenen Bestand erlebt hat: viele Dokumente auf einmal und Blaetter, die
   nicht in die Felder passen (#1585 bis #1610). Geladen wird er mit
   `?muster=hart` an einer beliebigen Adresse im Nachbau.

   Jeder Fall traegt seine Nummer aus der Liste vom 2026-11-10 und das Issue.
   Die Sonderfaelle der Lesung loest der Nachbau ueber den Dateinamen aus
   (mock.ts, `belegEntwurfLesen` und `belegFehlendeSeite`); hier steht nur,
   welcher Name welchen Fall ausloest. Alle Namen und Anschriften sind
   erfunden.

   **Nicht nachstellbar** sind heute, weil der Nachbau sie nicht kennt:
   - Fall 7, Ort gegen PLZ: der Nachbau liest jeden Vertrag mit derselben
     Anschrift.
   - Fall 9 nur halb: die beiden Haeuser „18“ und „18/1“ stehen da, die
     Zuordnung nach Hausnummer macht der Server, nicht der Nachbau.
   - Fall 14, Direktzuordnung aus der Rechnung vorbelegt: der Nachbau liest
     keine Wohnung aus einer Rechnung.
   - Faelle 17 und 18, Umlage laut Mietvertrag: der Nachbau kennt keine
     Umlagevereinbarung.
   - Fall 20, „wird gelesen“: das setzt der Nachbau nur, solange er liest,
     es laesst sich nicht ablegen.
   =========================================================================== */

const JAHR = new Date().getFullYear();
type VorTagen = (n: number) => string;

const vorauszahlung = (ab: string, bk: number, hk: number) => [{ gueltig_ab: ab, betriebskosten_cent: bk, heizkosten_cent: hk }];
const personen = (ab: string, n: number) => [{ gueltig_ab: ab, personen_hundertstel: n * 100 }];

const VORNAMEN = ["Anna", "Ben", "Clara", "David", "Eva", "Felix", "Greta", "Hannes", "Ida", "Jan", "Katrin", "Leon", "Mia"];
const NACHNAMEN = ["Albrecht", "Brandt", "Conrad", "Dietz", "Engel", "Frank", "Graf", "Haas", "Jung", "Kraus", "Lang", "Moser"];

function haus(bezeichnung: string, strasse: string, hausnummer: string, plz: string, ort: string, einheiten: Objektaenderung["einheiten"]): Objektaenderung {
  return {
    bezeichnung, strasse, hausnummer, plz, ort, anschrift_bestaetigt: true,
    heizungsart: "zentral_gas", warmwasser_verbunden: true, verbrauchsanteil_heizung: 70, verbrauchsanteil_warmwasser: 70,
    ist_wohngebaeude: true, baujahr: 1965, ist_weg: false, miteigentumsanteile_gesamt: null,
    abrechnungsprinzip: "abfluss", wirtschaftsjahr_beginn_monat: 1, wirtschaftsjahr_beginn_tag: 1,
    einheiten,
  };
}

/* Feste Betraege, ausgewaehlt nach `n`: unter app/ wird kein Geld gerechnet. */
const MIETEN = [52000, 61500, 48000, 73000, 55500, 66000, 59000];
const KAUTIONEN = [156000, 184500, 144000, 219000, 166500, 198000, 177000];

/* Eine vermietete Wohnung; `n` waehlt den erfundenen Namen. */
function wohnung(bezeichnung: string, etage: string, n: number): Objektaenderung["einheiten"][number] {
  const beginn = `${JAHR - 1 - (n % 6)}-0${1 + (n % 9)}-01`;
  const vorname = VORNAMEN[n % VORNAMEN.length];
  const nachname = NACHNAMEN[(n * 5) % NACHNAMEN.length];
  return {
    bezeichnung, etage, wohnflaeche_m2: 48 + ((n * 7) % 40), miteigentumsanteil: null, zimmer: 2 + (n % 3),
    nutzungsart: "wohnen", wird_vermietet: true, hat_feuerstaette: false,
    mietverhaeltnisse: [{
      bezeichnung: `Mietvertrag ${vorname} ${nachname}`, hauptmieter: { vorname, nachname },
      beginn, ende: null, kaltmiete_cent: MIETEN[n % MIETEN.length], kaution_cent: KAUTIONEN[n % KAUTIONEN.length],
      vorauszahlungen: vorauszahlung(beginn, 12000, 7000), personenzahlen: personen(beginn, 1 + (n % 4)),
    }],
  };
}

/* Fall 2: ein Haus mit 25 Einheiten, fuenf Geschosse zu je fuenf. */
function grosserBlock(): Objektaenderung["einheiten"] {
  const geschosse = ["EG", "1. OG", "2. OG", "3. OG", "4. OG"];
  const lagen = ["links", "mitte links", "mitte", "mitte rechts", "rechts"];
  return geschosse.flatMap((g, i) => lagen.map((l, j) => wohnung(`${g} ${l}`, g, i * 5 + j)));
}

export function hartObjekte(): Objektaenderung[] {
  return [
    /* Fall 2 (#1601, #1610): viele Einheiten fuer die Liste „Name (Lage)“ und die Suche. */
    haus("Lindenhof 4", "Lindenhof", "4", "70372", "Stuttgart", grosserBlock()),
    /* Fall 9 (#1593): zwei Haeuser, die sich nur in der Unternummer unterscheiden. */
    haus("Hauptstraße 18", "Hauptstraße", "18", "71034", "Böblingen", [wohnung("Erdgeschoss", "EG", 30), wohnung("Obergeschoss", "1. OG", 31)]),
    haus("Hauptstraße 18/1", "Hauptstraße", "18/1", "71034", "Böblingen", [wohnung("Erdgeschoss", "EG", 32), wohnung("Dachgeschoss", "DG", 33)]),
    /* Das Haus, auf das der Nachbau jeden gelesenen Mietvertrag bezieht
       (Musterstraße 12a, 76133 Karlsruhe): fuer die Faelle 4, 19 und die
       unsicheren Erkennungen. */
    haus("Musterstraße 12a", "Musterstraße", "12a", "76133", "Karlsruhe", [wohnung("Erdgeschoss links", "EG", 34), wohnung("Erdgeschoss rechts", "EG", 35), wohnung("1. OG", "1. OG", 36)]),
  ];
}

/* Die Kennung der Position traegt die des Dokuments: dieselbe Zeile in zwei
   Dokumenten (die Abschlaege 1 und 13) darf nicht dieselbe Kennung haben. */
function zeile(belegId: string, code: string, betrag_cent: number, von: string, bis: string, schluessel: Kostenpositionseingabe["umlageschluessel"] = "wohnflaeche"): Kostenpositionseingabe & { id: string } {
  return {
    id: `hart-pos-${belegId}-${code}`,
    kostenart_code: code, betrag_cent, leistungszeitraum_von: von, leistungszeitraum_bis: bis,
    umlageschluessel: schluessel, einheit_id: null, klaerung_antwort: "", betraege_je_einheit: {},
  };
}

/* Eine gewoehnliche gelesene Rechnung zum Pruefen. */
function rechnung(id: string, objekt: string | undefined, datei: string, lieferant: string, code: string, cent: number, tag: string, vorTag: number, abgelegt: (n: number) => string): Musterbeleg {
  return {
    id, objekt, dokumentart: "rechnung", original_dateiname: datei, lieferant, rechnungsnummer: `${id.toUpperCase()}`,
    rechnungsdatum: tag, bruttobetrag_cent: cent, status: "gelesen", erstellt_am: abgelegt(vorTag),
    positionen: [zeile(id, code, cent, tag, tag)] as Beleg["positionen"],
  };
}

export function hartBelege(vorTagen: VorTagen): Musterbeleg[] {
  const abgelegt = (n: number) => `${vorTagen(n)}T10:15:00.000Z`;
  const liste: Musterbeleg[] = [];

  /* --- Fall 10, 12, 13, 8 (#1600, #1602, #1607): eine Handwerkerrechnung,
     zusammengefasst, mit Kulanz- und Zahlungszeile, Skonto und einem Tag.
     Ausloeser „handwerker-einzelzeilen“. */
  liste.push({ id: "hart-r-handwerker", objekt: "Lindenhof 4", dokumentart: "rechnung", original_dateiname: "Sanitaer_handwerker-einzelzeilen.pdf",
    lieferant: "Sanitär Beispiel GmbH", rechnungsnummer: "S-2026-311", rechnungsdatum: `${JAHR}-07-12`, bruttobetrag_cent: 100000, status: "gelesen", erstellt_am: abgelegt(1) });

  /* --- Fall 11, 16 (#1602, #1603): netto auf brutto, Rohrreinigung,
     Rauchwarnmelder, weggefallene Steuerzeile. Ausloeser „rechnung-weggefallen“. */
  liste.push({ id: "hart-r-weggefallen", objekt: "Lindenhof 4", dokumentart: "rechnung", original_dateiname: "Haustechnik_rechnung-weggefallen.pdf",
    lieferant: "Haustechnik Beispiel", rechnungsnummer: "HT-88", rechnungsdatum: `${JAHR}-07-20`, bruttobetrag_cent: 47243, status: "gelesen", erstellt_am: abgelegt(1) });

  /* --- Fall 15 (#1607, #1608): „Seite 1 von 8“, die Seiten 2 bis 8 fehlen.
     Ausloeser „fehlende-seiten“. */
  liste.push({ id: "hart-r-seiten", objekt: "Hauptstraße 18", dokumentart: "gebuehrenbescheid", original_dateiname: "Grundsteuerbescheid_fehlende-seiten.jpg",
    lieferant: "Stadt Böblingen (Steueramt)", rechnungsnummer: "GS-18-2026", rechnungsdatum: `${JAHR}-02-10`, bruttobetrag_cent: 41280, status: "gelesen", erstellt_am: abgelegt(2),
    positionen: [zeile("hart-r-seiten", "grundsteuer", 41280, `${JAHR}-01-01`, `${JAHR}-12-31`)] as Beleg["positionen"] });

  /* --- ADR 0513 (#1746): ein Bescheid „Seite 1 von 2“, die Summe geht auf
     der ersten Seite auf; Seite 2 fehlt und ist nicht noetig. Ausloeser
     „seite-entbehrlich“. */
  liste.push({ id: "hart-r-entbehrlich", objekt: "Hauptstraße 18", dokumentart: "gebuehrenbescheid", original_dateiname: "Abwasserbescheid_seite-entbehrlich.jpg",
    lieferant: "Zweckverband Abwasser Beispiel", rechnungsnummer: "AW-18-2026", rechnungsdatum: `${JAHR}-03-02`, bruttobetrag_cent: 31240, status: "gelesen", erstellt_am: abgelegt(2),
    positionen: [zeile("hart-r-entbehrlich", "entwaesserung", 31240, `${JAHR}-01-01`, `${JAHR}-12-31`)] as Beleg["positionen"] });

  /* --- Fall 16 (#1600, #1603): Kostenart nicht gefunden, zwei Zeilen
     „Kehr- und Überprüfungstätigkeiten“ ohne Kostenart. */
  liste.push({ id: "hart-r-kehr", objekt: "Lindenhof 4", dokumentart: "rechnung", original_dateiname: "Schornsteinfeger_Kehrung.jpg",
    lieferant: "Bezirksschornsteinfeger Beispiel", rechnungsnummer: "K-4410", rechnungsdatum: `${JAHR}-04-03`, bruttobetrag_cent: 9876, status: "gelesen", erstellt_am: abgelegt(3),
    positionen: [
      { ...zeile("hart-r-kehr", "", 5363, `${JAHR}-04-03`, `${JAHR}-04-03`, null), id: "hart-pos-kehr-1" },
      { ...zeile("hart-r-kehr", "", 4513, `${JAHR}-04-03`, `${JAHR}-04-03`, null), id: "hart-pos-kehr-2" },
    ] as Beleg["positionen"] });

  /* --- Fall 5 (#1609): ein Preisbrief des Stromversorgers, als Rechnung
     gelesen, ohne Betrag. Gehoert zu den Informationsblaettern. */
  liste.push({ id: "hart-r-preisbrief", objekt: "Hauptstraße 18/1", dokumentart: "rechnung", original_dateiname: "Stadtwerke_Preisanpassung_Strom.pdf",
    lieferant: "Stadtwerke Beispiel", rechnungsdatum: `${JAHR}-10-01`, status: "gelesen", erstellt_am: abgelegt(4) });

  /* --- Fall 6: die Verbrauchsstelle nennt „Hauptstraße 18/1“, zugeordnet
     ist die Rechnung „Hauptstraße 18“. */
  liste.push(rechnung("hart-r-falsches-haus", "Hauptstraße 18", "Wasser_Hauptstrasse_18-1.pdf", "Zweckverband Wasser Beispiel", "wasserversorgung", 61350, `${JAHR}-03-15`, 5, abgelegt));

  /* --- Mietvertraege. Der Nachbau liest jeden auf die Musterstraße 12a. */
  /* Fall 4 (#1609): ein Mietantrag, als Mietvertrag gelesen. */
  liste.push({ id: "hart-v-mietantrag", dokumentart: "mietvertrag", erklaerte_art: "mietvertrag", original_dateiname: "Mietantrag_Familie_Beispiel.pdf", status: "gelesen", erstellt_am: abgelegt(2) });
  /* Fall 19 (#1609): Garage in der Miete. Ausloeser „garage“. */
  liste.push({ id: "hart-v-garage", objekt: "Musterstraße 12a", dokumentart: "mietvertrag", erklaerte_art: "mietvertrag", original_dateiname: "Mietvertrag_mit_garage.pdf", status: "gelesen", erstellt_am: abgelegt(2) });
  /* Unsicher erkanntes Haus und unsichere Wohnung. */
  liste.push({ id: "hart-v-haus-unsicher", dokumentart: "mietvertrag", erklaerte_art: "mietvertrag", original_dateiname: "Vertrag_haus-unsicher.pdf", status: "gelesen", erstellt_am: abgelegt(3) });
  liste.push({ id: "hart-v-wohnung-unsicher", objekt: "Musterstraße 12a", dokumentart: "mietvertrag", erklaerte_art: "mietvertrag", original_dateiname: "Vertrag_wohnung-unsicher.pdf", status: "gelesen", erstellt_am: abgelegt(3) });

  /* --- Fall 21 (#1609): dieselbe Mieterhoehung zweimal fotografiert. */
  liste.push({ id: "hart-s-erhoehung-1", objekt: "Musterstraße 12a", dokumentart: "mietanpassung", original_dateiname: "IMG_5120.HEIC", status: "gelesen", erstellt_am: abgelegt(6) });
  liste.push({ id: "hart-s-erhoehung-2", objekt: "Musterstraße 12a", dokumentart: "mietanpassung", original_dateiname: "IMG_5121.HEIC", status: "gelesen", erstellt_am: abgelegt(6) });

  /* --- Fall 20, das Gegenstueck: nicht lesbar, im selben Stapel. */
  liste.push({ id: "hart-r-unlesbar", erklaerte_art: "rechnung", original_dateiname: "IMG_5133.HEIC", status: "nicht_lesbar",
    lesefehler: "Die Rechnung ist zu unscharf, um sie zu lesen.", erstellt_am: abgelegt(0) });

  /* --- Fall 3: ein Lieferant mit 15 Abschlaegen im selben Jahr. */
  for (let m = 1; m <= 15; m++) {
    const monat = String(((m - 1) % 12) + 1).padStart(2, "0");
    liste.push(rechnung(`hart-r-abschlag-${m}`, "Lindenhof 4", `Stadtwerke_Abschlag_${m}.pdf`, "Stadtwerke Beispiel", "wasserversorgung", [18500, 18750, 19000][m % 3], `${JAHR}-${monat}-05`, 10 + m, abgelegt));
  }

  /* --- Fall 1: die Menge. 12 Rechnungen ohne Objekt, dazu gewoehnliche
     Rechnungen der vier Haeuser, bis 70 Dokumente zu pruefen sind. Die
     Betraege stehen fest in der Liste: unter app/ wird kein Geld gerechnet. */
  const arten: Array<[string, string]> = [
    ["muellbeseitigung", "Abfallwirtschaft Beispiel"], ["gebaeudereinigung", "Reinigung Beispiel"],
    ["gartenpflege", "Garten Beispiel"], ["allgemeinstrom", "Energie Beispiel"],
    ["versicherung_umlegbar", "Versicherung Beispiel"], ["hauswart", "Hausmeister Beispiel"],
  ];
  const BETRAEGE = [23140, 31917, 27450, 14389, 58210, 41862, 9875, 12340, 67015, 3310, 18204, 44120, 25555];
  for (let i = 1; i <= 12; i++) {
    const [code, lieferant] = arten[i % arten.length];
    liste.push(rechnung(`hart-r-ohne-${i}`, undefined, `Scan_${2000 + i}.pdf`, lieferant, code, BETRAEGE[i % BETRAEGE.length], `${JAHR}-0${1 + (i % 9)}-1${i % 9}`, 20 + i, abgelegt));
  }
  const haeuser = ["Lindenhof 4", "Hauptstraße 18", "Hauptstraße 18/1", "Musterstraße 12a"];
  for (let i = 1; liste.filter((b) => b.status === "gelesen").length < 70; i++) {
    const [code, lieferant] = arten[i % arten.length];
    liste.push(rechnung(`hart-r-menge-${i}`, haeuser[i % haeuser.length], `Rechnung_${3000 + i}.pdf`, lieferant, code, BETRAEGE[(i * 5) % BETRAEGE.length], `${JAHR}-0${1 + (i % 9)}-2${i % 8}`, 40 + i, abgelegt));
  }
  return liste;
}
