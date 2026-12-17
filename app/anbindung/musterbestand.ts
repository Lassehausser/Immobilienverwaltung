import type { Beleg, Kostenpositionseingabe, Objektaenderung, Profil, Sitzung } from "./typen";

/* ===========================================================================
   Der Musterbestand fuer den Nachbau (Lasse, 2026-11-05: „Fülle die UI mit
   Mockdaten, dass alle Szenarien da sind“).

   Geladen wird er im Nachbau mit `?muster=neu` an einer beliebigen Adresse
   (mock.ts, `musterbestandAnlegen`). Er ersetzt den Bestand im Browser und
   fuehrt zur Zentrale. Die Objekte legt der Nachbau ueber seinen eigenen Weg
   an (`objektSpeichern`), damit Kennungen und Mietverhaeltnisse stimmen; die
   Dokumente stehen mit genau dem Stand da, den sie zeigen sollen.

   Abgedeckt sind die Faelle der Bildschirme, die es am Handy gibt
   (ADR 0468): Zentrale, Objekte, ein Objekt, Dokumente, ein Dokument, eine
   Rechnung. Jeder Fall traegt seinen Zweck im Kommentar. Alle Namen und
   Anschriften sind erfunden.
   =========================================================================== */

const JAHR = new Date().getFullYear();

/* Ein Tag vor `n` Tagen, JJJJ-MM-TT. Gerechnet wird im Nachbau (mock.ts,
   `musterbestandAnlegen`), nicht hier: unter app/ rechnet die Oberflaeche keine
   Tage (#1178). */
type VorTagen = (n: number) => string;

export const MUSTER_SITZUNG: Sitzung = {
  benutzer_id: "00000000-0000-4000-8000-000000000001",
  email: "muster@beispiel.de",
  token: "muster",
  gueltig_bis: "2099-12-31T00:00:00.000Z",
};

export const MUSTER_PROFIL: Profil = {
  id: MUSTER_SITZUNG.benutzer_id,
  anzeigename: "Maria Muster",
  ist_unternehmer: false,
  vorname: "Maria",
  nachname: "Muster",
  telefon: null,
  email_weitere: null,
  rechtsform: "privatperson",
  gesellschaft: null,
  rechnungsadresse: { strasse: "Lindenweg", hausnummer: "7", plz: "70190", ort: "Stuttgart" },
  zahlungskonto: null,
};

const vorauszahlung = (ab: string, bk: number, hk: number) => [{ gueltig_ab: ab, betriebskosten_cent: bk, heizkosten_cent: hk }];
const personen = (ab: string, n: number) => [{ gueltig_ab: ab, personen_hundertstel: n * 100 }];
const mieter = (vorname: string, nachname: string) => ({ vorname, nachname });

/* Fuenf Objekte, jedes fuer andere Faelle. */
export function musterObjekte(vorTagen: VorTagen): Objektaenderung[] {
  return [
  {
    /* Vollstaendig: eine Einheit, vermietet, alle Angaben da. Kurzer Name. */
    bezeichnung: "Finkelstraße 54",
    strasse: "Finkelstraße", hausnummer: "54", plz: "70329", ort: "Stuttgart",
    anschrift_bestaetigt: true,
    heizungsart: "zentral_gas", warmwasser_verbunden: true, verbrauchsanteil_heizung: 70, verbrauchsanteil_warmwasser: 70,
    ist_wohngebaeude: true, baujahr: 1972, ist_weg: false, miteigentumsanteile_gesamt: null,
    abrechnungsprinzip: "abfluss", wirtschaftsjahr_beginn_monat: 1, wirtschaftsjahr_beginn_tag: 1,
    einheiten: [
      {
        bezeichnung: "DG rechts", etage: "DG", wohnflaeche_m2: 68.5, miteigentumsanteil: null, zimmer: 3,
        nutzungsart: "wohnen", wird_vermietet: true, hat_feuerstaette: false,
        mietverhaeltnisse: [{
          bezeichnung: "Mietvertrag Jonas Weber", hauptmieter: mieter("Jonas", "Weber"),
          beginn: `${JAHR - 4}-04-01`, ende: null, kaltmiete_cent: 78000, kaution_cent: 234000,
          vorauszahlungen: vorauszahlung(`${JAHR - 4}-04-01`, 15000, 9000), personenzahlen: personen(`${JAHR - 4}-04-01`, 2),
        }],
      },
    ],
  },
  {
    /* Viele Einheiten, eine steht leer, eine ist Gewerbe; die Heizung fehlt,
       damit offene Punkte da sind. */
    bezeichnung: "Barkonistraße 17",
    strasse: "Barkonistraße", hausnummer: "17", plz: "70435", ort: "Stuttgart-Zuffenhausen",
    anschrift_bestaetigt: true,
    heizungsart: null, warmwasser_verbunden: false, verbrauchsanteil_heizung: 70, verbrauchsanteil_warmwasser: 70,
    ist_wohngebaeude: true, baujahr: null, ist_weg: null, miteigentumsanteile_gesamt: null,
    abrechnungsprinzip: "abfluss", wirtschaftsjahr_beginn_monat: 1, wirtschaftsjahr_beginn_tag: 1,
    einheiten: [
      { bezeichnung: "Erdgeschoss", etage: "EG", wohnflaeche_m2: 74, miteigentumsanteil: null, zimmer: 3, nutzungsart: "wohnen", wird_vermietet: true, hat_feuerstaette: false,
        mietverhaeltnisse: [{ bezeichnung: "Mietvertrag Anna Becker", hauptmieter: mieter("Anna", "Becker"), beginn: `${JAHR - 6}-02-01`, ende: null, kaltmiete_cent: 70000, kaution_cent: 210000, vorauszahlungen: vorauszahlung(`${JAHR - 6}-02-01`, 16000, 8000), personenzahlen: personen(`${JAHR - 6}-02-01`, 3) }] },
      { bezeichnung: "1. Geschoss mitte", etage: "1. OG", wohnflaeche_m2: 81, miteigentumsanteil: null, zimmer: 3, nutzungsart: "wohnen", wird_vermietet: true, hat_feuerstaette: false,
        mietverhaeltnisse: [{ bezeichnung: "Mietvertrag Mira Yilmaz", hauptmieter: mieter("Mira", "Yilmaz"), beginn: `${JAHR - 2}-09-01`, ende: null, kaltmiete_cent: 89000, kaution_cent: 267000, vorauszahlungen: vorauszahlung(`${JAHR - 2}-09-01`, 17000, 9500), personenzahlen: personen(`${JAHR - 2}-09-01`, 1) }] },
      { bezeichnung: "2. Geschoss links", etage: "2. OG", wohnflaeche_m2: 55, miteigentumsanteil: null, zimmer: 2, nutzungsart: "wohnen", wird_vermietet: true, hat_feuerstaette: false,
        /* Leerstand: der letzte Mieter ist vor sechs Wochen ausgezogen.
           Ganz ohne Mietverhaeltnis zaehlte die Einheit als Luecke der
           Einrichtung, und die Zentrale zeigte statt des Ueberblicks die
           Liste der Einrichtung. */
        mietverhaeltnisse: [{ bezeichnung: "Mietvertrag Ole Fischer", hauptmieter: mieter("Ole", "Fischer"), beginn: `${JAHR - 3}-03-01`, ende: vorTagen(45), kaltmiete_cent: 54000, kaution_cent: 162000, vorauszahlungen: vorauszahlung(`${JAHR - 3}-03-01`, 11000, 7000), personenzahlen: personen(`${JAHR - 3}-03-01`, 1) }] },
      { bezeichnung: "Dachgeschoss", etage: "DG", wohnflaeche_m2: 62, miteigentumsanteil: null, zimmer: 2, nutzungsart: "wohnen", wird_vermietet: true, hat_feuerstaette: true,
        mietverhaeltnisse: [{ bezeichnung: "Mietvertrag Lukas Hoffmann", hauptmieter: mieter("Lukas", "Hoffmann"), beginn: `${JAHR - 1}-07-01`, ende: null, kaltmiete_cent: 65000, kaution_cent: 195000, vorauszahlungen: vorauszahlung(`${JAHR - 1}-07-01`, 14000, 8500), personenzahlen: personen(`${JAHR - 1}-07-01`, 2) }] },
      { bezeichnung: "Laden", etage: "EG", wohnflaeche_m2: 48, miteigentumsanteil: null, zimmer: null, nutzungsart: "gewerbe", wird_vermietet: true, hat_feuerstaette: false,
        mietverhaeltnisse: [{ bezeichnung: "Gewerbemietvertrag Blumen Krause", hauptmieter: mieter("Sabine", "Krause"), beginn: `${JAHR - 8}-01-01`, ende: null, kaltmiete_cent: 95000, kaution_cent: 285000, vorauszahlungen: vorauszahlung(`${JAHR - 8}-01-01`, 12000, 6000), personenzahlen: personen(`${JAHR - 8}-01-01`, 0) }] },
    ],
  },
  {
    /* Sehr langer Name und lange Einheitennamen: prueft Umbruch und Kuerzen
       auf schmalen Bildschirmen. */
    bezeichnung: "Johann-Sebastian-Bach-Straße 104/1, Hinterhaus",
    strasse: "Johann-Sebastian-Bach-Straße", hausnummer: "104/1", plz: "70563", ort: "Stuttgart-Vaihingen",
    anschrift_bestaetigt: true,
    heizungsart: "fernwaerme", warmwasser_verbunden: true, verbrauchsanteil_heizung: 50, verbrauchsanteil_warmwasser: 50,
    ist_wohngebaeude: true, baujahr: 1958, ist_weg: false, miteigentumsanteile_gesamt: null,
    abrechnungsprinzip: "abfluss", wirtschaftsjahr_beginn_monat: 1, wirtschaftsjahr_beginn_tag: 1,
    einheiten: [
      { bezeichnung: "Erdgeschoss links mit Gartenanteil und Kellerabteil", etage: "EG", wohnflaeche_m2: 91.25, miteigentumsanteil: null, zimmer: 4, nutzungsart: "wohnen", wird_vermietet: true, hat_feuerstaette: false,
        mietverhaeltnisse: [{ bezeichnung: "Mietvertrag Konstantin Papadopoulos-Schmidt", hauptmieter: mieter("Konstantin", "Papadopoulos-Schmidt"), beginn: `${JAHR - 3}-05-01`, ende: null, kaltmiete_cent: 112500, kaution_cent: 337500, vorauszahlungen: vorauszahlung(`${JAHR - 3}-05-01`, 21000, 11000), personenzahlen: personen(`${JAHR - 3}-05-01`, 4) }] },
      { bezeichnung: "Obergeschoss", etage: "1. OG", wohnflaeche_m2: 88, miteigentumsanteil: null, zimmer: 4, nutzungsart: "wohnen", wird_vermietet: true, hat_feuerstaette: false,
        mietverhaeltnisse: [{ bezeichnung: "Mietvertrag Elif Demir", hauptmieter: mieter("Elif", "Demir"), beginn: `${JAHR - 5}-10-01`, ende: null, kaltmiete_cent: 104000, kaution_cent: 312000, vorauszahlungen: vorauszahlung(`${JAHR - 5}-10-01`, 20000, 10500), personenzahlen: personen(`${JAHR - 5}-10-01`, 3) }] },
    ],
  },
  {
    /* Abweichendes Abrechnungsjahr (1. August) und Leistungsprinzip, dazu
       ein Mieterwechsel im laufenden Jahr. */
    bezeichnung: "Grünleswiesen 21",
    strasse: "Grünleswiesen", hausnummer: "21", plz: "71034", ort: "Böblingen",
    anschrift_bestaetigt: true,
    heizungsart: "waermepumpe", warmwasser_verbunden: false, verbrauchsanteil_heizung: 70, verbrauchsanteil_warmwasser: 50,
    ist_wohngebaeude: true, baujahr: 2004, ist_weg: false, miteigentumsanteile_gesamt: null,
    abrechnungsprinzip: "leistung", wirtschaftsjahr_beginn_monat: 8, wirtschaftsjahr_beginn_tag: 1,
    einheiten: [
      { bezeichnung: "Erdgeschoss", etage: "EG", wohnflaeche_m2: 70, miteigentumsanteil: null, zimmer: 3, nutzungsart: "wohnen", wird_vermietet: true, hat_feuerstaette: false,
        mietverhaeltnisse: [
          { bezeichnung: "Mietvertrag Tom Richter", hauptmieter: mieter("Tom", "Richter"), beginn: `${JAHR - 3}-08-01`, ende: vorTagen(60), kaltmiete_cent: 82000, kaution_cent: 246000, vorauszahlungen: vorauszahlung(`${JAHR - 3}-08-01`, 15000, 9000), personenzahlen: personen(`${JAHR - 3}-08-01`, 2) },
          { bezeichnung: "Mietvertrag Lea Schulz", hauptmieter: mieter("Lea", "Schulz"), beginn: vorTagen(59), ende: null, kaltmiete_cent: 86000, kaution_cent: 258000, vorauszahlungen: vorauszahlung(vorTagen(59), 15500, 9500), personenzahlen: personen(vorTagen(59), 1) },
        ] },
      { bezeichnung: "Obergeschoss", etage: "1. OG", wohnflaeche_m2: 70, miteigentumsanteil: null, zimmer: 3, nutzungsart: "wohnen", wird_vermietet: true, hat_feuerstaette: false,
        mietverhaeltnisse: [{ bezeichnung: "Mietvertrag Familie Nguyen", hauptmieter: mieter("Minh", "Nguyen"), beginn: `${JAHR - 7}-03-01`, ende: null, kaltmiete_cent: 79500, kaution_cent: 238500, vorauszahlungen: vorauszahlung(`${JAHR - 7}-03-01`, 16000, 10000), personenzahlen: personen(`${JAHR - 7}-03-01`, 4) }] },
      { bezeichnung: "Dachgeschoss", etage: "DG", wohnflaeche_m2: 52, miteigentumsanteil: null, zimmer: 2, nutzungsart: "wohnen", wird_vermietet: true, hat_feuerstaette: false,
        mietverhaeltnisse: [{ bezeichnung: "Mietvertrag Paul Wagner", hauptmieter: mieter("Paul", "Wagner"), beginn: `${JAHR - 1}-11-01`, ende: null, kaltmiete_cent: 61000, kaution_cent: 183000, vorauszahlungen: vorauszahlung(`${JAHR - 1}-11-01`, 12000, 7500), personenzahlen: personen(`${JAHR - 1}-11-01`, 1) }] },
    ],
  },
  {
    /* Eigentumswohnung in einer Eigentuemergemeinschaft, mit Garage. */
    bezeichnung: "Am Neckarufer 3",
    strasse: "Am Neckarufer", hausnummer: "3", plz: "70376", ort: "Stuttgart-Bad Cannstatt",
    anschrift_bestaetigt: true,
    heizungsart: "zentral_oel", warmwasser_verbunden: true, verbrauchsanteil_heizung: 70, verbrauchsanteil_warmwasser: 70,
    ist_wohngebaeude: true, baujahr: 1989, ist_weg: true, miteigentumsanteile_gesamt: 1000,
    abrechnungsprinzip: "abfluss", wirtschaftsjahr_beginn_monat: 1, wirtschaftsjahr_beginn_tag: 1,
    einheiten: [
      { bezeichnung: "2. OG Mitte", etage: "2. OG", wohnflaeche_m2: 77, miteigentumsanteil: 112, zimmer: 3, nutzungsart: "wohnen", wird_vermietet: true, hat_feuerstaette: false,
        mietverhaeltnisse: [{ bezeichnung: "Mietvertrag Julia Braun", hauptmieter: mieter("Julia", "Braun"), beginn: `${JAHR - 2}-01-01`, ende: null, kaltmiete_cent: 92000, kaution_cent: 276000, vorauszahlungen: vorauszahlung(`${JAHR - 2}-01-01`, 19000, 9000), personenzahlen: personen(`${JAHR - 2}-01-01`, 2) }] },
      { bezeichnung: "Tiefgaragenstellplatz 12", etage: "UG", wohnflaeche_m2: null, miteigentumsanteil: 8, zimmer: null, nutzungsart: "garage", wird_vermietet: true, hat_feuerstaette: false,
        mietverhaeltnisse: [{ bezeichnung: "Stellplatz Julia Braun", hauptmieter: mieter("Julia", "Braun"), beginn: `${JAHR - 2}-01-01`, ende: null, kaltmiete_cent: 6500, kaution_cent: 0, vorauszahlungen: vorauszahlung(`${JAHR - 2}-01-01`, 0, 0), personenzahlen: personen(`${JAHR - 2}-01-01`, 0) }] },
    ],
  },
];
}

/* Eine Kostenzeile, vollstaendig. */
function zeile(code: string, betrag_cent: number, von: string, bis: string, schluessel: Kostenpositionseingabe["umlageschluessel"] = "wohnflaeche"): Kostenpositionseingabe & { id: string } {
  return {
    id: `muster-pos-${code}-${betrag_cent}`,
    kostenart_code: code,
    betrag_cent,
    leistungszeitraum_von: von,
    leistungszeitraum_bis: bis,
    umlageschluessel: schluessel,
    einheit_id: null,
    klaerung_antwort: "",
    betraege_je_einheit: {},
  };
}

/* Ein Dokument des Musters: `objekt` ist die Bezeichnung, die Kennung setzt
   der Nachbau beim Anlegen ein. */
export type Musterbeleg = Partial<Beleg> & { id: string; objekt?: string };

const VORJAHR = JAHR - 1;

export function musterBelege(vorTagen: VorTagen): Musterbeleg[] {
  const abgelegtVor = (n: number) => `${vorTagen(n)}T09:30:00.000Z`;
  return [
  /* --- Rechnungen ------------------------------------------------------- */
  {
    /* Geprueft, bezahlt, vollstaendig. */
    id: "muster-r-1", objekt: "Finkelstraße 54", dokumentart: "rechnung", original_dateiname: "Gebaeudeversicherung_2026.pdf",
    lieferant: "SV SparkassenVersicherung", rechnungsnummer: "GV-2026-118", rechnungsdatum: `${JAHR}-01-12`, bruttobetrag_cent: 48230,
    zahlungsdatum: `${JAHR}-01-28`, vom_nutzer_geprueft: true, status: "geprueft", erstellt_am: abgelegtVor(90),
    positionen: [zeile("versicherung_umlegbar", 48230, `${JAHR}-01-01`, `${JAHR}-12-31`)] as Beleg["positionen"],
  },
  {
    /* Offen: Kostenart und Schluessel fehlen, „2 offen“. */
    id: "muster-r-2", objekt: "Barkonistraße 17", dokumentart: "rechnung", original_dateiname: "Hausmeister_Oktober.jpg",
    lieferant: "Rottmanns HausmeisterService", rechnungsnummer: "2026-1043", rechnungsdatum: vorTagen(20), bruttobetrag_cent: 38675,
    status: "gelesen", erstellt_am: abgelegtVor(19),
    positionen: [{ ...zeile("gebaeudereinigung", 38675, vorTagen(50), vorTagen(20), null), kostenart_code: "" }] as Beleg["positionen"],
  },
  {
    /* Sehr langer Lieferant: Umbruch in Liste, Ueberschrift und Feld. */
    id: "muster-r-3", objekt: "Johann-Sebastian-Bach-Straße 104/1, Hinterhaus", dokumentart: "versicherungsbeitrag", original_dateiname: "Beitragsrechnung_Haftpflicht.pdf",
    lieferant: "Gothaer Allgemeine Versicherung AG (über VMS Versicherungsmaklergruppe Süd GmbH)", rechnungsnummer: null,
    rechnungsdatum: `${JAHR}-09-09`, bruttobetrag_cent: 14617, vom_nutzer_geprueft: true, status: "geprueft", erstellt_am: abgelegtVor(40),
    positionen: [zeile("versicherung_umlegbar", 14617, `${JAHR}-10-20`, `${JAHR + 1}-10-19`)] as Beleg["positionen"],
  },
  {
    /* Zu erfassen: weder Lieferant noch Objekt gelesen. */
    id: "muster-r-4", dokumentart: "rechnung", original_dateiname: "IMG_4471.HEIC", status: "gelesen", erstellt_am: abgelegtVor(3),
  },
  {
    /* Nicht lesbar: „Wiederholen“ an der Zeile. */
    id: "muster-r-5", objekt: "Grünleswiesen 21", erklaerte_art: "rechnung", original_dateiname: "Scan_unscharf.jpg",
    status: "nicht_lesbar", lesefehler: "Die Rechnung ist zu unscharf, um sie zu lesen.", erstellt_am: abgelegtVor(2),
  },
  {
    /* Abgelegt als Rechnung, noch nichts gelesen. „Wird gelesen“ setzt der
       Nachbau nur, solange er wirklich liest; das laesst sich nicht ablegen. */
    id: "muster-r-6", erklaerte_art: "rechnung", original_dateiname: "Stadtwerke_Abschlag_Nov.pdf", status: "abgelegt",
    erstellt_am: abgelegtVor(0),
  },
  {
    /* Ohne Datei, von Hand eingegeben. */
    id: "muster-r-7", objekt: "Finkelstraße 54", dokumentart: "rechnung", ohne_datei: true,
    lieferant: "Schornsteinfeger Meister Klein", rechnungsnummer: "SF-77", rechnungsdatum: `${JAHR}-03-02`, bruttobetrag_cent: 8925,
    zahlungsdatum: `${JAHR}-03-10`, vom_nutzer_geprueft: true, status: "geprueft", erstellt_am: abgelegtVor(70),
    positionen: [zeile("schornsteinfeger", 8925, `${JAHR}-03-02`, `${JAHR}-03-02`)] as Beleg["positionen"],
  },
  {
    /* Doppelt erfasst: zweimal dieselbe Rechnung (Verdacht in der Liste). */
    id: "muster-r-8", objekt: "Barkonistraße 17", dokumentart: "gebuehrenbescheid", original_dateiname: "Grundsteuer_2026.pdf",
    lieferant: "Landeshauptstadt Stuttgart (Stadtkämmerei)", rechnungsnummer: "GS-4711", rechnungsdatum: `${JAHR}-02-15`, bruttobetrag_cent: 61240,
    status: "gelesen", erstellt_am: abgelegtVor(30),
    positionen: [zeile("grundsteuer", 61240, `${JAHR}-01-01`, `${JAHR}-12-31`)] as Beleg["positionen"],
  },
  {
    id: "muster-r-9", objekt: "Barkonistraße 17", dokumentart: "gebuehrenbescheid", original_dateiname: "Grundsteuer_2026_Kopie.pdf",
    lieferant: "Landeshauptstadt Stuttgart (Stadtkämmerei)", rechnungsnummer: "GS-4711", rechnungsdatum: `${JAHR}-02-15`, bruttobetrag_cent: 61240,
    status: "gelesen", erstellt_am: abgelegtVor(29),
    positionen: [zeile("grundsteuer", 61240, `${JAHR}-01-01`, `${JAHR}-12-31`)] as Beleg["positionen"],
  },
  {
    /* Messdienst im Leistungsprinzip, geprueft. */
    id: "muster-r-10", objekt: "Grünleswiesen 21", dokumentart: "messdienstabrechnung", original_dateiname: "Minol_Heizkosten.pdf",
    lieferant: "Minol Messtechnik W. Lehmann GmbH & Co. KG", rechnungsnummer: "HK-88213", rechnungsdatum: `${JAHR}-09-30`, bruttobetrag_cent: 312880,
    vom_nutzer_geprueft: true, status: "geprueft", erstellt_am: abgelegtVor(35),
    positionen: [zeile("heizung", 312880, `${VORJAHR}-08-01`, `${JAHR}-07-31`, "verbrauch")] as Beleg["positionen"],
  },

  {
    /* Gelesen, fast alles klar: nur Datum und Leistungszeitraum tragen
       „prüfen“. Der Fall der Pruefkarten am Handy (ADR 0470); der
       Dateiname loest im Nachbau genau diese Fundstellen aus. */
    id: "muster-r-11", objekt: "Barkonistraße 17", dokumentart: "rechnung", original_dateiname: "Wasserrechnung_zwei-offen.pdf",
    lieferant: "Stuttgart Netze Wasser GmbH", rechnungsnummer: "W-2026-0815", rechnungsdatum: vorTagen(8), bruttobetrag_cent: 129870,
    status: "gelesen", erstellt_am: abgelegtVor(7),
    positionen: [zeile("wasserversorgung", 129870, `${JAHR}-01-01`, `${JAHR}-09-30`)] as Beleg["positionen"],
  },

  /* --- Mietvertraege ---------------------------------------------------- */
  {
    /* Zu pruefen: aus ihm entsteht das Mietverhaeltnis erst mit der Uebernahme. */
    id: "muster-v-1", objekt: "Barkonistraße 17", dokumentart: "mietvertrag", erklaerte_art: "mietvertrag", original_dateiname: "Mietvertrag_2OG_links.pdf",
    status: "gelesen", erstellt_am: abgelegtVor(5),
  },
  {
    /* Geprueft und uebernommen. */
    id: "muster-v-2", objekt: "Finkelstraße 54", dokumentart: "mietvertrag", erklaerte_art: "mietvertrag", original_dateiname: "Mietvertrag_Weber.pdf",
    vom_nutzer_geprueft: true, status: "geprueft", erstellt_am: abgelegtVor(120),
  },
  {
    /* Frueherer Vertrag: abgelegt, ohne Wirkung. */
    id: "muster-v-3", objekt: "Grünleswiesen 21", dokumentart: "mietvertrag", erklaerte_art: "mietvertrag", original_dateiname: "Mietvertrag_Richter_alt.pdf",
    frueherer_vertrag: true, status: "gelesen", erstellt_am: abgelegtVor(110),
  },

  /* --- Abrechnungen und Schreiben --------------------------------------- */
  {
    /* Eigene Abrechnung des Vorjahres, zu pruefen. */
    id: "muster-a-1", objekt: "Barkonistraße 17", dokumentart: "eigene_abrechnung", erklaerte_art: "betriebskostenabrechnung", original_dateiname: `BKA_${VORJAHR - 1}_Barkonistrasse.pdf`,
    status: "gelesen", erstellt_am: abgelegtVor(60),
  },
  {
    /* Eigene Abrechnung ohne Objekt. Ins Archiv legt sie der Nachbau erst,
       wenn sie auf ihrer Seite als fremd erkannt ist. */
    id: "muster-a-2", dokumentart: "eigene_abrechnung", erklaerte_art: "betriebskostenabrechnung", original_dateiname: "BKA_fremdes_Haus.pdf",
    status: "gelesen", erstellt_am: abgelegtVor(58),
  },
  {
    /* Mieterhoehungsschreiben, noch nicht angewendet: „zu prüfen“. */
    id: "muster-s-1", objekt: "Johann-Sebastian-Bach-Straße 104/1, Hinterhaus", dokumentart: "mietanpassung", original_dateiname: "Mieterhoehung_Demir.pdf",
    status: "gelesen", erstellt_am: abgelegtVor(12),
  },

  /* --- Sonstige Dokumente ----------------------------------------------- */
  {
    /* Gelesen, ohne Wirkung. */
    id: "muster-d-1", objekt: "Am Neckarufer 3", dokumentart: "wirtschaftsplan", original_dateiname: "Wirtschaftsplan_WEG_2026.pdf",
    status: "gelesen", erstellt_am: abgelegtVor(80),
  },
  {
    /* Eigene Notiz mit sehr langem Namen. */
    id: "muster-d-2", objekt: "Barkonistraße 17", dokumentart: "eigene_notiz", original_dateiname: "Notiz.txt",
    name: "Notiz zur Begehung des Dachbodens mit dem Schornsteinfeger und dem Hausmeister am Donnerstagvormittag",
    status: "gelesen", erstellt_am: abgelegtVor(15),
  },
  {
    /* Nicht lesbar. */
    id: "muster-d-3", dokumentart: "unlesbar", kostenbeleg: false, original_dateiname: "Foto_schief.jpg", status: "nicht_lesbar",
    lesefehler: "Im Dokument ist kein Text zu erkennen.", erstellt_am: abgelegtVor(1),
  },
  {
    /* Abgelegt, noch nicht gelesen. */
    id: "muster-d-4", kostenbeleg: false, original_dateiname: "Angebot_Dachrinne.pdf", status: "abgelegt", erstellt_am: abgelegtVor(0),
  },
];
}
