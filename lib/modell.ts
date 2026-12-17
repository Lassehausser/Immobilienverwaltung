// Die Form der erfassten Fachdaten.
//
// Welche Felder ein Objekt, eine Einheit, ein Mietverhaeltnis und ein Beleg
// haben, und was an ihnen noch fehlt. Die Feldnamen entsprechen absichtlich
// denen aus supabase/migrations/: wenn der Speicherort wechselt, bleiben die
// Formulare unveraendert.
//
// Wie diese Daten zwischengelagert werden, steht seit dem 2026-09-05 nicht
// mehr hier, sondern in app/speicher.ts — Browserspeicher, Sicherungsdatei,
// Nachziehen aelterer Bestaende. Der Schnitt folgt der Zustaendigkeit: die
// Form ist Fachwissen und haengt am Schema, die Mechanik gehoert zur
// Oberflaeche. Siehe ADR 0048.

import { kostenart, type Umlageschluessel } from './katalog';

export type Heizungsart =
  | 'zentral_gas' | 'zentral_oel' | 'fernwaerme' | 'waermepumpe'
  | 'pellets' | 'dezentral_etagenheizung' | 'keine';

export type Abrechnungsprinzip = 'abfluss' | 'leistung';
export type Nutzungsart = 'wohnen' | 'gewerbe' | 'gemischt' | 'garage';

export type Objekt = {
  id: string;
  bezeichnung: string;
  strasse: string;
  hausnummer: string;
  plz: string;
  ort: string;
  gesamtflaeche_m2: string;
  /* Leer heisst "noch nicht gewaehlt" und ausdruecklich nicht 'keine'.
     Jenes ist eine Aussage des Vermieters ueber sein Gebaeude und schaltet
     die Heizkostenabrechnung dauerhaft ab. → ADR 0149 */
  heizungsart: Heizungsart | '';
  warmwasser_verbunden: boolean;
  verbrauchsanteil_heizung: string;
  verbrauchsanteil_warmwasser: string;
  ist_weg: boolean;
  miteigentumsanteile_gesamt: string;
  abrechnungsprinzip: Abrechnungsprinzip;
  wirtschaftsjahr_beginn_monat: string;
  wirtschaftsjahr_beginn_tag: string;
  ist_wohngebaeude: boolean;
  baujahr: string;
};

export type Einheit = {
  id: string;
  objekt_id: string;
  bezeichnung: string;
  etage: string;
  wohnflaeche_m2: string;
  miteigentumsanteil: string;
  zimmer: string;
  nutzungsart: Nutzungsart;
  wird_vermietet: boolean;
  /** Kamin, Kachelofen oder andere eigene Feuerstaette in dieser Wohnung.
   *  Entscheidet, ob Schornsteinfegerleistungen nur diese Einheit betreffen.
   *  Im Schema noch nicht vorhanden. */
  hat_feuerstaette: boolean;
};

/**
 * Eine Vorauszahlung ab einem Stichtag.
 *
 * Der Betrag steht nicht einzeln am Mietverhaeltnis, weil er sich waehrend
 * eines laufenden Mietverhaeltnisses aendern kann: nach einer Abrechnung wird
 * angepasst, und ab dann zahlt derselbe Mieter einen anderen Betrag. Ein
 * einzelnes Feld wuerde die Anpassung rueckwirkend auf das ganze Jahr
 * anwenden und die Abrechnung falsch machen.
 *
 * Betriebs- und Heizkosten getrennt, weil viele Vertraege sie getrennt
 * ausweisen und die Heizkostenabrechnung sie ohnehin getrennt braucht.
 */
export type Vorauszahlungsstufe = {
  id: string;
  gueltig_ab: string;
  betriebskosten_euro: string;
  heizkosten_euro: string;
};

/**
 * Die Personenzahl ab einem Stichtag.
 *
 * Aus demselben Grund eine Zeitreihe: ein Kind, das im Juni geboren wird,
 * aendert den Schluessel ab Juni, nicht rueckwirkend ab Januar.
 * Nachkommastellen sind zugelassen, siehe personenZuHundertstel.
 */
export type Personenstufe = {
  id: string;
  gueltig_ab: string;
  personen: string;
};

/**
 * Wer wann in welcher Wohnung gewohnt hat.
 *
 * Vorauszahlung und Personenzahl hingen frueher an der Einheit. Das war
 * falsch: eine Wohnung ueberlebt ihre Mieter, und beim Mieterwechsel blieb
 * der Betrag des Vorgaengers stehen und wurde stillschweigend dem Nachfolger
 * zugerechnet.
 *
 * `bezeichnung` traegt bis Stufe B aus ADR 0016 keinen Namen, sondern die
 * Bezeichnung der Einheit, etwa "Einheit 1 oben links".
 */
export type Mietverhaeltnis = {
  id: string;
  objekt_id: string;
  einheit_id: string;
  bezeichnung: string;
  beginn: string;
  /** Leer heisst laufend. */
  ende: string;
  vorauszahlungen: Vorauszahlungsstufe[];
  personenstufen: Personenstufe[];
};

export type Kostenposition = {
  id: string;
  kostenart_code: string;
  betrag_euro: string;
  leistungszeitraum_von: string;
  leistungszeitraum_bis: string;
  /** Manche Leistungen werden an einem einzigen Tag erbracht, etwa die
   *  Schornsteinfegerarbeit. Dann traegt nur das Von-Datum einen Wert und
   *  das Bis-Datum wird gleich gesetzt. Reine Darstellungsfrage: in der
   *  Datenbank bleibt es ein Zeitraum, dessen Enden zusammenfallen. */
  leistung_einzeltag: boolean;
  /**
   * Antwort auf die Rueckfrage einer mehrdeutigen Kostenart.
   *
   * Der Katalog kennt Positionen, bei denen der Kontoname allein nicht
   * entscheidet, etwa "Abrechnungsdienst": Messdienst oder Gebuehr fuer die
   * WEG-Jahresabrechnung. Nach ADR 0015 ist das Sichtbarmachen dieser Frage
   * die eigentliche Leistung des Produkts. Vorher stellte die Oberflaeche die
   * Frage und vergass sie wieder; jetzt sperrt sie das Speichern, bis sie
   * beantwortet ist.
   */
  klaerung_antwort: '' | 'umlagefaehig' | 'nicht_umlagefaehig';
  /** Leer, solange der Nutzer nicht ausdruecklich gewaehlt hat. Bewusst
   *  nicht aus dem Katalog vorbelegt: eine Vorbelegung sieht aus wie eine
   *  getroffene Entscheidung und wird dann nicht mehr geprueft. */
  umlageschluessel: Umlageschluessel | '';
  einheit_id: string;
  /**
   * Nur bei `direktzuordnung` an mehrere Einheiten, statt `einheit_id`: der
   * Anteil je Einheit als ganze Zahl ab 0 (ADR 0357). Freiwillig.
   */
  anteile_je_einheit?: Record<string, number>;
  /** Die Einheiten, die bei dieser Position nicht mitzaehlen (ADR 0510). */
  ohne_einheiten?: string[];
  /**
   * Nur bei umlageschluessel === 'externe_abrechnung'. Der Messdienst hat die
   * Kosten bereits auf die Einheiten verteilt; hier steht der fertige Betrag je
   * Einheit. Schluessel ist die Einheiten-Id, Wert die Eingabe in Euro.
   *
   * Das Schema kennt diese Ebene noch nicht: kostenposition traegt heute genau
   * einen Betrag. In der Datenbank wird daraus eine eigene Tabelle. Siehe
   * ADR 0020.
   */
  betraege_je_einheit: Record<string, string>;
};

export type Beleg = {
  id: string;
  objekt_id: string;
  lieferant: string;
  rechnungsnummer: string;
  rechnungsdatum: string;
  zahlungsdatum: string;
  bruttobetrag_euro: string;
  notiz: string;
  vom_nutzer_geprueft: boolean;
  positionen: Kostenposition[];
};

export type Bestand = {
  objekte: Objekt[];
  einheiten: Einheit[];
  mietverhaeltnisse: Mietverhaeltnis[];
  belege: Beleg[];
};

export const LEERER_BESTAND: Bestand = {
  objekte: [], einheiten: [], mietverhaeltnisse: [], belege: [],
};

export function neuesObjekt(id: string): Objekt {
  return {
    id,
    bezeichnung: '', strasse: '', hausnummer: '', plz: '', ort: '',
    gesamtflaeche_m2: '',
    /* Leer und nicht 'zentral_gas'. Bis zum 2026-09-21 stand hier die
       Gasheizung, und wer die Maske durchgeklickt hat, hatte sie danach im
       Bestand, ohne sie gewaehlt zu haben. Dieselbe Ablehnung wie bei der 70
       darunter: eine Vorbelegung ist eine Aussage. → ADR 0149 */
    heizungsart: '',
    warmwasser_verbunden: true,
    /* Leer und nicht '70'. Die Spanne ist 50 bis 70 Prozent, und 70 ist das
       obere Ende, nicht der Normalfall -- eine Vorbelegung dort sieht aus wie
       eine Vorgabe und ist eine Wahl. Wer sie stehen laesst, hat nicht
       gewaehlt, sondern nicht hingesehen. Steht der Wert leer, verlangt ihn
       die Vollstaendigkeitspruefung unten.
       → ADR 0128, docs/fachwissen/heizkosten.md */
    verbrauchsanteil_heizung: '',
    verbrauchsanteil_warmwasser: '',
    ist_weg: false,
    miteigentumsanteile_gesamt: '',
    abrechnungsprinzip: 'abfluss',
    wirtschaftsjahr_beginn_monat: '1',
    wirtschaftsjahr_beginn_tag: '1',
    ist_wohngebaeude: true,
    baujahr: '',
  };
}

export function neueEinheit(id: string, objektId: string): Einheit {
  return {
    id, objekt_id: objektId,
    bezeichnung: '', etage: '', wohnflaeche_m2: '', miteigentumsanteil: '',
    zimmer: '', nutzungsart: 'wohnen', wird_vermietet: true,
    hat_feuerstaette: false,
  };
}

export function neueVorauszahlung(id: string): Vorauszahlungsstufe {
  return { id, gueltig_ab: '', betriebskosten_euro: '', heizkosten_euro: '' };
}

export function neuePersonenstufe(id: string): Personenstufe {
  return { id, gueltig_ab: '', personen: '' };
}

export function neuesMietverhaeltnis(
  id: string,
  objektId: string,
  einheitId: string,
): Mietverhaeltnis {
  return {
    id, objekt_id: objektId, einheit_id: einheitId,
    bezeichnung: '', beginn: '', ende: '',
    vorauszahlungen: [], personenstufen: [],
  };
}

export function neuePosition(id: string): Kostenposition {
  return {
    id, kostenart_code: '', betrag_euro: '',
    leistungszeitraum_von: '', leistungszeitraum_bis: '',
    leistung_einzeltag: false,
    umlageschluessel: '', einheit_id: '',
    klaerung_antwort: '',
    betraege_je_einheit: {},
  };
}

export function neuerBeleg(id: string, objektId: string): Beleg {
  return {
    id, objekt_id: objektId,
    lieferant: '', rechnungsnummer: '', rechnungsdatum: '', zahlungsdatum: '',
    bruttobetrag_euro: '', notiz: '', vom_nutzer_geprueft: false,
    positionen: [],
  };
}

// --- Geld -------------------------------------------------------------------
// AGENTS.md Regel 1: Geldbetraege sind ganze Cent. Die Umwandlung steht seit
// dem 2026-09-01 in lib/geld-text.ts, weil sie von dort auch ohne
// Werkzeugkette ladbar sein muss; siehe den Kopf jener Datei. Hier nur noch
// weitergereicht, damit kein Aufrufer sich aendern musste.

import { euroZuCent, personenZuHundertstel, centZuEuro } from './geld-text';

export { euroZuCent, personenZuHundertstel, centZuEuro };

/**
 * Der Betrag einer Kostenzeile in Cent.
 *
 * Bei 'externe_abrechnung' ergibt er sich als Summe der Betraege je Einheit,
 * sonst steht er direkt im Feld. Reine Addition ganzer Cent, keine Division:
 * AGENTS.md Regel 1 verlangt lib/abrechnung/geld.ts erst fuer das Teilen.
 */
export function positionBetragCent(p: Kostenposition): number {
  if (p.umlageschluessel === 'externe_abrechnung') {
    return Object.values(p.betraege_je_einheit ?? {})
      .reduce((summe: number, e) => summe + (euroZuCent(e) ?? 0), 0);
  }
  return euroZuCent(p.betrag_euro) ?? 0;
}

/** Eine Pflichtangabe fehlt, wenn das Feld leer ist. */
function leer(wert: string): boolean {
  return wert.trim() === '';
}

/**
 * Ein Zahlenfeld ist unbrauchbar, wenn dort keine Zahl steht.
 *
 * "65 qm" oder "80 m2" sind naheliegende Eingaben, weil Mietvertraege es so
 * schreiben. Sie sahen frueher vollstaendig aus und zaehlten beim Rechnen als
 * null. Eine Flaeche von null verteilt keine Kosten auf diese Wohnung.
 */
function keineZahl(wert: string): boolean {
  return !/^\d+([.,]\d+)?$/.test(wert.trim().replace(/\s/g, ''));
}

/**
 * Ob das Objekt ueberhaupt eine gemeinsame Heizung hat.
 *
 * Leer antwortet `false`, und das ist **nicht** dieselbe Aussage wie bei
 * 'keine'. Dort sagt der Vermieter, es gebe keine gemeinsame Heizung; hier
 * sagt niemand etwas. Die Folgefrage nach dem Verbrauchsanteil bleibt in
 * beiden Faellen aus, aber aus verschiedenen Gruenden: einmal, weil sie
 * gegenstandslos ist, einmal, weil ihre Grundlage fehlt. Eine Frage auf einer
 * unbekannten Grundlage zu stellen hiesse, die Antwort zu erraten.
 * → ADR 0149
 */
function hatZentraleHeizung(o: Objekt): boolean {
  if (o.heizungsart === '') return false;
  return o.heizungsart !== 'keine' && o.heizungsart !== 'dezentral_etagenheizung';
}

// --- Was noch fehlt ---------------------------------------------------------
//
// Die vier Funktionen unten geben **Befunde** zurueck und keine Saetze. Der
// Satz dazu steht in app/texte/offene-punkte.ts und gehoert der Oberflaeche.
// Hier steht, WAS fehlt; dort, wie man es sagt. Siehe ADR 0055.
//
// Die Regel bleibt Fachwissen und wandert nicht mit: dass ein Mietverhaeltnis
// ohne Beginn nicht rechenbar ist, gilt unabhaengig davon, wie es angezeigt
// wird.

/** Ein Feld, an dem etwas fehlt. Der Name ist der aus dem Datenmodell. */
export type Feld =
  | 'bezeichnung' | 'strasse' | 'hausnummer' | 'plz' | 'ort'
  | 'gesamtflaeche_m2' | 'baujahr' | 'wirtschaftsjahr_beginn'
  | 'heizungsart'
  | 'verbrauchsanteil_heizung' | 'verbrauchsanteil_warmwasser'
  | 'miteigentumsanteile_gesamt'
  | 'etage' | 'wohnflaeche_m2' | 'zimmer' | 'miteigentumsanteil'
  | 'einheit_id' | 'beginn' | 'ende'
  | 'lieferant' | 'rechnungsdatum' | 'zahlungsdatum' | 'bruttobetrag' | 'positionen';

/** Ein Feld an einer nummerierten Zeitscheibe. */
export type StufenFeld = 'gueltig_ab' | 'betriebskosten' | 'heizkosten' | 'personen';

/** Ein Feld an einer Kostenzeile. */
export type PosFeld =
  | 'kostenart' | 'zeitpunkt' | 'zeitraum_von' | 'zeitraum_bis'
  | 'umlageschluessel' | 'betraege_je_einheit' | 'einheit' | 'betrag';

export type Reihe = 'vorauszahlung' | 'personenzahl';

/** Woran die Form scheitert. */
export type Erwartung =
  | 'zahl' | 'zahl_ohne_einheit' | 'jahreszahl' | 'tag_und_monat'
  | 'zahl_ohne_prozent' | 'flaeche_ohne_einheit' | 'datum' | 'betrag'
  | 'personen_zwei_nachkommastellen';

export type OffenerPunkt =
  /** Das Feld ist leer. */
  | { art: 'fehlt'; feld: Feld }
  /** Das Feld ist gefuellt, aber nicht in der erwarteten Form. */
  | { art: 'form'; feld: Feld; erwartet: Erwartung }
  /** Ein Zahlenfeld liegt ausserhalb des erlaubten Bereichs. */
  | { art: 'bereich'; feld: Feld; von: number; bis: number }
  | { art: 'ende_vor_beginn' }
  /** Die zugeordnete Wohnung gibt es nicht mehr. */
  | { art: 'wohnung_fort' }
  /** Es gibt keine einzige Zeitscheibe dieser Reihe. */
  | { art: 'reihe_leer'; reihe: Reihe }
  | { art: 'stufe_fehlt'; reihe: Reihe; nr: number; feld: StufenFeld }
  | { art: 'stufe_form'; reihe: Reihe; nr: number; feld: StufenFeld; erwartet: Erwartung }
  | { art: 'stufe_doppelt'; reihe: Reihe; nr: number }
  | { art: 'stufe_vor_beginn'; reihe: Reihe; nr: number }
  /** Zwischen Beginn und erster Stufe ist nichts bekannt. */
  | { art: 'luecke'; reihe: Reihe; ab: string; beginn: string }
  | { art: 'ueberschneidung'; anderes: string; frueheres: string; spaeteresBeginn: string }
  | { art: 'pos_fehlt'; nr: number; feld: PosFeld }
  | { art: 'pos_kostenart_fort'; nr: number }
  | { art: 'pos_rueckfrage_offen'; nr: number }
  | { art: 'pos_wohnung_fort'; nr: number }
  | { art: 'pos_betraege_verwaist'; nr: number; anzahl: number }
  | { art: 'summe_passt_nicht'; summeCent: number; bruttoCent: number };

/** Was an einem Haus noch fehlt. */
export function offenePunkteObjekt(o: Objekt): OffenerPunkt[] {
  const offen: OffenerPunkt[] = [];
  const fehlt = (feld: Feld) => offen.push({ art: 'fehlt', feld });
  const form = (feld: Feld, erwartet: Erwartung) => offen.push({ art: 'form', feld, erwartet });

  if (leer(o.bezeichnung)) fehlt('bezeichnung');
  if (leer(o.strasse)) fehlt('strasse');
  if (leer(o.hausnummer)) fehlt('hausnummer');
  if (leer(o.plz)) fehlt('plz');
  if (leer(o.ort)) fehlt('ort');

  /* Die Gesamtflaeche ist keine Pflicht mehr und wird auch nicht mehr
     gespeichert: mit ihr wurde nie gerechnet, der Nenner der Umlage ist die
     Summe der Wohnungen. Das Feld steht hier nur noch, bis die Oberflaeche es
     entfernt — es wird erhoben und verworfen. → ADR 0123, Issue #159 */

  if (leer(o.baujahr)) fehlt('baujahr');
  else if (keineZahl(o.baujahr)) form('baujahr', 'jahreszahl');

  if (leer(o.wirtschaftsjahr_beginn_tag) || leer(o.wirtschaftsjahr_beginn_monat)) {
    fehlt('wirtschaftsjahr_beginn');
  } else if (keineZahl(o.wirtschaftsjahr_beginn_tag) || keineZahl(o.wirtschaftsjahr_beginn_monat)) {
    form('wirtschaftsjahr_beginn', 'tag_und_monat');
  }

  /* **Leer ist erlaubt**, seit dem 2026-09-21, und zwar aus demselben Grund
     wie beim Verbrauchsanteil darunter: kein Rechenweg liest die Spalte. Sie
     wird gemeldet, damit der Vermieter sie nachtraegt, und haelt ihn nicht
     auf. Vorher war sie Pflicht und stand vorbelegt auf der Gasheizung --
     beides zusammen heisst, dass die Pflicht nie jemandem aufgefallen ist.
     → ADR 0149 */
  if (leer(o.heizungsart)) fehlt('heizungsart');

  if (hatZentraleHeizung(o)) {
    for (const [wert, feld] of [
      [o.verbrauchsanteil_heizung, 'verbrauchsanteil_heizung'],
      [o.verbrauchsanteil_warmwasser, 'verbrauchsanteil_warmwasser'],
    ] as const) {
      /* **Leer ist erlaubt**, seit dem 2026-09-19. Bis dahin stand hier
         `fehlt(feld)`, und die Einrichtung kam ohne den Anteil nicht weiter.
         Gebraucht wird er dabei von niemandem: kein Rechenweg liest die
         Spalte, die Rechenwege der HeizkostenV sind nicht gebaut. Ein
         Pflichtfeld, das die Arbeit aufhaelt, bevor es etwas traegt, ist
         dasselbe Muster wie die Wohnflaeche vor ADR 0090 -- die Pflicht
         wandert dorthin, wo sie wirkt.

         Was bleibt, ist die Absage an eine unsinnige Zahl. Steht ein Wert da,
         muss er lesbar und in der Spanne sein.
         → ADR 0128, Migration 0045 */
      if (leer(wert)) continue;
      if (keineZahl(wert)) form(feld, 'zahl_ohne_prozent');
      else {
        // Die Spalte im Schema laesst nur 0,50 bis 0,70 zu -- das hat
        // Migration 0045 nicht angetastet, sie hat nur `null` erlaubt. Eine
        // Eingabe ausserhalb 50 bis 70 wuerde beim Speichern in der Datenbank
        // abgelehnt, und zwar erst dort.
        const zahl = Number(wert.replace(',', '.'));
        if (zahl < 50 || zahl > 70) offen.push({ art: 'bereich', feld, von: 50, bis: 70 });
      }
    }
  }

  if (o.ist_weg) {
    if (leer(o.miteigentumsanteile_gesamt)) fehlt('miteigentumsanteile_gesamt');
    else if (keineZahl(o.miteigentumsanteile_gesamt)) form('miteigentumsanteile_gesamt', 'zahl');
  }
  return offen;
}

/** Was an einer Wohnung noch fehlt. */
export function offenePunkteEinheit(e: Einheit, o: Objekt): OffenerPunkt[] {
  const offen: OffenerPunkt[] = [];
  const fehlt = (feld: Feld) => offen.push({ art: 'fehlt', feld });
  const form = (feld: Feld, erwartet: Erwartung) => offen.push({ art: 'form', feld, erwartet });

  if (leer(e.bezeichnung)) fehlt('bezeichnung');
  if (leer(e.etage)) fehlt('etage');
  if (leer(e.wohnflaeche_m2)) fehlt('wohnflaeche_m2');
  else if (keineZahl(e.wohnflaeche_m2)) form('wohnflaeche_m2', 'flaeche_ohne_einheit');

  if (leer(e.zimmer)) fehlt('zimmer');
  else if (keineZahl(e.zimmer)) form('zimmer', 'zahl');

  if (o.ist_weg) {
    if (leer(e.miteigentumsanteil)) fehlt('miteigentumsanteil');
    else if (keineZahl(e.miteigentumsanteil)) form('miteigentumsanteil', 'zahl');
  }

  // Vorauszahlung und Personenzahl stehen nicht mehr hier, sondern am
  // Mietverhaeltnis. Siehe offenePunkteMietverhaeltnis.
  return offen;
}

/** Ein Datumsfeld ist unbrauchbar, wenn dort kein echtes Datum steht. */
function keinDatum(wert: string): boolean {
  const t = wert.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(t)) return true;
  // 2025-02-30 besteht die Mustererkennung und ist trotzdem kein Datum.
  const [j, m, tag] = t.split('-').map(Number);
  const d = new Date(Date.UTC(j, m - 1, tag));
  return d.getUTCFullYear() !== j || d.getUTCMonth() !== m - 1 || d.getUTCDate() !== tag;
}

/** Das Ende eines Mietverhaeltnisses, oder das Weltende wenn es laeuft. */
function bisWann(mv: Mietverhaeltnis): string {
  return leer(mv.ende) ? '9999-12-31' : mv.ende.trim();
}

/**
 * Was an einem Mietverhaeltnis noch fehlt, damit es gespeichert werden darf.
 *
 * `alle` sind die uebrigen Mietverhaeltnisse desselben Bestands. Sie werden
 * gebraucht, weil sich zwei Mietverhaeltnisse derselben Wohnung nicht
 * ueberschneiden duerfen; das laesst sich an einem einzelnen nicht pruefen.
 */
export function offenePunkteMietverhaeltnis(
  mv: Mietverhaeltnis,
  einheiten: Einheit[],
  alle: Mietverhaeltnis[] = [],
): OffenerPunkt[] {
  const offen: OffenerPunkt[] = [];

  if (leer(mv.bezeichnung)) offen.push({ art: 'fehlt', feld: 'bezeichnung' });

  if (leer(mv.einheit_id)) {
    offen.push({ art: 'fehlt', feld: 'einheit_id' });
  } else if (!einheiten.some((e) => e.id === mv.einheit_id)) {
    // Entsteht, wenn eine Wohnung geloescht wurde, auf die dieses
    // Mietverhaeltnis noch zeigt. Dasselbe Muster wie bei den Betraegen je
    // Einheit an einer Kostenzeile.
    offen.push({ art: 'wohnung_fort' });
  }

  if (leer(mv.beginn)) offen.push({ art: 'fehlt', feld: 'beginn' });
  else if (keinDatum(mv.beginn)) offen.push({ art: 'form', feld: 'beginn', erwartet: 'datum' });

  if (!leer(mv.ende)) {
    if (keinDatum(mv.ende)) offen.push({ art: 'form', feld: 'ende', erwartet: 'datum' });
    else if (!keinDatum(mv.beginn) && mv.ende.trim() < mv.beginn.trim()) {
      offen.push({ art: 'ende_vor_beginn' });
    }
  }

  /**
   * Beide Zeitreihen pruefen dasselbe: gueltig_ab muss da sein, ein Datum
   * sein, eindeutig sein und nicht vor dem Beginn liegen. Einmal geschrieben
   * statt zweimal — der Unterschied steckt allein in den Wertfeldern.
   */
  function pruefeReihe(
    reihe: Reihe,
    stufen: Array<{ gueltig_ab: string }>,
    werte: (stufe: never, nr: number) => void,
  ): Set<string> {
    if (stufen.length === 0) offen.push({ art: 'reihe_leer', reihe });
    const gesehen = new Set<string>();
    stufen.forEach((s, i) => {
      const nr = i + 1;
      if (leer(s.gueltig_ab)) offen.push({ art: 'stufe_fehlt', reihe, nr, feld: 'gueltig_ab' });
      else if (keinDatum(s.gueltig_ab)) {
        offen.push({ art: 'stufe_form', reihe, nr, feld: 'gueltig_ab', erwartet: 'datum' });
      } else {
        if (gesehen.has(s.gueltig_ab.trim())) offen.push({ art: 'stufe_doppelt', reihe, nr });
        gesehen.add(s.gueltig_ab.trim());
        if (!leer(mv.beginn) && !keinDatum(mv.beginn) && s.gueltig_ab.trim() < mv.beginn.trim()) {
          offen.push({ art: 'stufe_vor_beginn', reihe, nr });
        }
      }
      werte(s as never, nr);
    });
    // Die fruehste Stufe muss den Beginn abdecken, sonst gibt es Miettage
    // ohne bekannte Angabe.
    if (!leer(mv.beginn) && !keinDatum(mv.beginn) && gesehen.size > 0) {
      const frueheste = [...gesehen].sort()[0];
      if (frueheste > mv.beginn.trim()) {
        offen.push({ art: 'luecke', reihe, ab: frueheste, beginn: mv.beginn.trim() });
      }
    }
    return gesehen;
  }

  pruefeReihe('vorauszahlung', mv.vorauszahlungen, (v: Vorauszahlungsstufe, nr) => {
    if (leer(v.betriebskosten_euro)) {
      offen.push({ art: 'stufe_fehlt', reihe: 'vorauszahlung', nr, feld: 'betriebskosten' });
    } else if (euroZuCent(v.betriebskosten_euro) === null) {
      offen.push({ art: 'stufe_form', reihe: 'vorauszahlung', nr, feld: 'betriebskosten', erwartet: 'betrag' });
    }
    if (!leer(v.heizkosten_euro) && euroZuCent(v.heizkosten_euro) === null) {
      offen.push({ art: 'stufe_form', reihe: 'vorauszahlung', nr, feld: 'heizkosten', erwartet: 'betrag' });
    }
  });

  pruefeReihe('personenzahl', mv.personenstufen, (pz: Personenstufe, nr) => {
    if (leer(pz.personen)) {
      offen.push({ art: 'stufe_fehlt', reihe: 'personenzahl', nr, feld: 'personen' });
    } else if (personenZuHundertstel(pz.personen) === null) {
      // Bewusst dieselbe Pruefung wie die spaetere Umrechnung. Frueher nahm
      // die Maske "2,2295" an und die Umrechnung wies es ab; der Fehler waere
      // erst beim Rechnen aufgefallen.
      offen.push({
        art: 'stufe_form', reihe: 'personenzahl', nr, feld: 'personen',
        erwartet: 'personen_zwei_nachkommastellen',
      });
    }
  });

  // --- Ueberschneidung mit einem anderen Mietverhaeltnis -------------------
  // ADR 0029: abweisen und beide Auswege gleichwertig nennen. Schon ein
  // einziger Tag ist zu viel, weil die Wohnung dann rechnerisch zweimal
  // belegt waere.
  if (!leer(mv.beginn) && !keinDatum(mv.beginn) && !leer(mv.einheit_id)) {
    const meinBis = bisWann(mv);
    for (const anderes of alle) {
      if (anderes.id === mv.id) continue;
      if (anderes.einheit_id !== mv.einheit_id) continue;
      if (leer(anderes.beginn) || keinDatum(anderes.beginn)) continue;
      const seinBis = bisWann(anderes);
      if (mv.beginn.trim() <= seinBis && anderes.beginn.trim() <= meinBis) {
        const name = leer(anderes.bezeichnung) ? 'ein anderes Mietverhältnis' : anderes.bezeichnung;
        const frueher = anderes.beginn.trim() <= mv.beginn.trim();
        offen.push({
          art: 'ueberschneidung',
          anderes: name,
          frueheres: frueher ? name : mv.bezeichnung || 'dieses Mietverhältnis',
          spaeteresBeginn: frueher ? mv.beginn.trim() : anderes.beginn.trim(),
        });
        break;
      }
    }
  }

  return offen;
}

/** Was an einer Rechnung noch fehlt. */
export function offenePunkte(b: Beleg, o: Objekt, einheiten: Einheit[] = []): OffenerPunkt[] {
  const offen: OffenerPunkt[] = [];
  const vorhanden = new Set(einheiten.map((e) => e.id));

  if (leer(b.lieferant)) offen.push({ art: 'fehlt', feld: 'lieferant' });
  if (leer(b.rechnungsdatum)) offen.push({ art: 'fehlt', feld: 'rechnungsdatum' });
  // Das Zahlungsdatum ist keine Pflicht mehr, auch beim Abflussprinzip
  // (ADR 0253): ohne Datum faellt die Rechnung in das Jahr ihres
  // Rechnungsdatums, und das verlangt diese Maske oben. Bis zum 2026-10-02
  // stand hier "fehlt", und von hier stammte der Satz "Pflicht bei diesem
  // Objekt." auf der Seite des Belegs.
  if (euroZuCent(b.bruttobetrag_euro) === null) offen.push({ art: 'fehlt', feld: 'bruttobetrag' });
  if (b.positionen.length === 0) offen.push({ art: 'fehlt', feld: 'positionen' });

  b.positionen.forEach((p, i) => {
    const nr = i + 1;
    if (leer(p.kostenart_code)) {
      offen.push({ art: 'pos_fehlt', nr, feld: 'kostenart' });
    } else if (kostenart(p.kostenart_code) === undefined) {
      // Ein Code, den der Katalog nicht kennt. Entsteht beim Einlesen einer
      // Sicherung aus einer anderen Fassung oder bei einer von Hand
      // bearbeiteten Datei. Die Auswahlliste zeigt dann nichts an, und ohne
      // diese Pruefung galt die Zeile trotzdem als vollstaendig: eine als
      // geprueft freigegebene Position, die spaeter keiner Umlagefaehigkeit
      // zuzuordnen ist.
      offen.push({ art: 'pos_kostenart_fort', nr });
    } else if (
      kostenart(p.kostenart_code)?.umlagefaehigkeit === 'klaerung_erforderlich' &&
      leer(p.klaerung_antwort)
    ) {
      // ADR 0015: die Rueckfrage ist die eigentliche Leistung. Sie darf nicht
      // gestellt und dann uebergangen werden.
      offen.push({ art: 'pos_rueckfrage_offen', nr });
    }
    if (leer(p.leistungszeitraum_von)) {
      offen.push({ art: 'pos_fehlt', nr, feld: p.leistung_einzeltag ? 'zeitpunkt' : 'zeitraum_von' });
    } else if (!p.leistung_einzeltag && leer(p.leistungszeitraum_bis)) {
      offen.push({ art: 'pos_fehlt', nr, feld: 'zeitraum_bis' });
    }
    if (leer(p.umlageschluessel)) {
      offen.push({ art: 'pos_fehlt', nr, feld: 'umlageschluessel' });
      return;
    }
    if (p.umlageschluessel === 'externe_abrechnung') {
      if (positionBetragCent(p) === 0) offen.push({ art: 'pos_fehlt', nr, feld: 'betraege_je_einheit' });
      // Ein Betrag, der auf eine entfernte Wohnung zeigt, zaehlt in die Summe
      // und ist in der Oberflaeche nicht mehr zu sehen. Er muss auffallen,
      // auch wenn er aus einer aelteren Sicherungsdatei stammt.
      if (vorhanden.size > 0) {
        const verwaist = Object.keys(p.betraege_je_einheit ?? {}).filter(
          (id) => !vorhanden.has(id) && (euroZuCent(p.betraege_je_einheit[id]) ?? 0) !== 0,
        );
        if (verwaist.length > 0) {
          offen.push({ art: 'pos_betraege_verwaist', nr, anzahl: verwaist.length });
        }
      }
      return;
    }
    if (p.umlageschluessel === 'direktzuordnung') {
      if (leer(p.einheit_id)) {
        offen.push({ art: 'pos_fehlt', nr, feld: 'einheit' });
      } else if (vorhanden.size > 0 && !vorhanden.has(p.einheit_id)) {
        offen.push({ art: 'pos_wohnung_fort', nr });
      }
    }
    if (euroZuCent(p.betrag_euro) === null) offen.push({ art: 'pos_fehlt', nr, feld: 'betrag' });
  });

  const brutto = euroZuCent(b.bruttobetrag_euro);
  const summe = b.positionen.reduce((s, p) => s + positionBetragCent(p), 0);
  if (brutto !== null && b.positionen.length > 0 && brutto !== summe) {
    offen.push({ art: 'summe_passt_nicht', summeCent: summe, bruttoCent: brutto });
  }

  return offen;
}
