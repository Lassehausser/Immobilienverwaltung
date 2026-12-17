// Wie die Erfassungsoberflaeche ihren Bestand zwischenlagert.
//
// Herausgeloest aus lib/modell.ts am 2026-09-05, zeichenweise unveraendert.
// Dort blieb die Form der Fachdaten: welche Felder ein Objekt, eine Einheit,
// ein Mietverhaeltnis hat, und was an ihnen noch fehlt. Hier liegt die
// Mechanik: Browserspeicher, Sicherungsdatei, Nachziehen aelterer Bestaende.
//
// Der Schnitt folgt der Zustaendigkeit. Die Form ist Fachwissen und haengt am
// Datenbankschema; die Mechanik gehoert zur Oberflaeche und aendert sich mit
// ihr. Solange beides in einer Datei lag, war jede neue Eingabemaske zugleich
// eine Schemafrage. Siehe ADR 0048.
//
// Die Abhaengigkeit geht nur in eine Richtung: diese Datei kennt lib/modell.ts,
// lib/ kennt diese Datei nicht.
//
// Bis der Speicherort wechselt, liegt alles im Browser. Siehe ADR 0019.

import {
  LEERER_BESTAND,
  neueEinheit,
  neuePersonenstufe,
  neuePosition,
  neuerBeleg,
  neuesMietverhaeltnis,
  neuesObjekt,
  neueVorauszahlung,
  type Bestand,
} from '@/lib/modell';

const SCHLUESSEL = 'hausverwaltung.erfassung.v1';

/**
 * Umbenannte Kostenart-Codes. Wer bereits mit dem alten Code erfasst hat, soll
 * seine Eingabe behalten. Migration 0004 tut dasselbe in der Datenbank.
 */
const UMBENANNTE_CODES: Record<string, string> = {
  verwaltervverguetung: 'verwalterverguetung',
};

/**
 * Ergaenzt fehlende Felder und schreibt umbenannte Codes um. Aeltere
 * Bestaende, ob aus dem Browser oder aus einer Datei, bleiben damit lesbar,
 * statt verworfen zu werden.
 */
function normalisiere(geparst: Partial<Bestand>): Bestand {
  // Jede Zeile wird auf eine vollstaendige Vorlage gelegt. Fehlt ein Feld,
  // etwa weil die Datei aus einer aelteren Fassung stammt oder von Hand
  // bearbeitet wurde, traegt die Vorlage den Wert. Ohne das stuerzt die
  // Anzeige beim ersten fehlenden Feld ab und der Bestand ist unbrauchbar.
  // Die Vorlage gewinnt, wo der Typ nicht passt. Frueher wurde alles
  // uebernommen, was in der Datei stand: eine Zahl statt einer Zeichenkette
  // stuerzte spaeter beim Anzeigen ab.
  const uebernimm = <T extends Record<string, unknown>>(vorlage: T, roh: unknown): T => {
    if (!roh || typeof roh !== 'object') return vorlage;
    const quelle = roh as Record<string, unknown>;
    const ergebnis = { ...vorlage };
    for (const schluessel of Object.keys(vorlage) as Array<keyof T>) {
      const wert = quelle[schluessel as string];
      if (wert !== undefined && typeof wert === typeof vorlage[schluessel]) {
        ergebnis[schluessel] = wert as T[keyof T];
      }
    }
    return ergebnis;
  };

  const objekte = (geparst.objekte ?? [])
    .filter((o) => o && typeof o === 'object')
    .map((o) => uebernimm(neuesObjekt(typeof o.id === 'string' ? o.id : neueId()), o));

  const einheiten = (geparst.einheiten ?? [])
    .filter((e) => e && typeof e === 'object')
    .map((e) => uebernimm(
      neueEinheit(typeof e.id === 'string' ? e.id : neueId(), typeof e.objekt_id === 'string' ? e.objekt_id : ''),
      e,
    ));

  // --- Mietverhaeltnisse ---------------------------------------------------
  const listeVon = <T extends { id: string }>(roh: unknown, vorlage: (id: string) => T): T[] =>
    (Array.isArray(roh) ? roh : [])
      .filter((x) => x && typeof x === 'object')
      .map((x) => uebernimm(
        vorlage(typeof (x as { id?: unknown }).id === 'string' ? (x as { id: string }).id : neueId()),
        x,
      ));

  const mietverhaeltnisse = (geparst.mietverhaeltnisse ?? [])
    .filter((m) => m && typeof m === 'object')
    .map((m) => {
      const kopf = uebernimm(
        neuesMietverhaeltnis(
          typeof m.id === 'string' ? m.id : neueId(),
          typeof m.objekt_id === 'string' ? m.objekt_id : '',
          typeof m.einheit_id === 'string' ? m.einheit_id : '',
        ),
        m,
      );
      return {
        ...kopf,
        vorauszahlungen: listeVon(m.vorauszahlungen, neueVorauszahlung),
        personenstufen: listeVon(m.personenstufen, neuePersonenstufe),
      };
    });

  // Umzug aus der Fassung 1. Dort hingen Vorauszahlung und Personenzahl an
  // der Einheit. Die Angaben gehen nicht verloren, sondern werden zu einem
  // Mietverhaeltnis, dem nur noch der Beginn fehlt. Genau der ist die eine
  // Angabe, die frueher nirgends stand und die niemand erraten darf.
  const schonBelegt = new Set(mietverhaeltnisse.map((m) => m.einheit_id));
  for (const roh of geparst.einheiten ?? []) {
    if (!roh || typeof roh !== 'object') continue;
    const alt = roh as Record<string, unknown>;
    const id = typeof alt.id === 'string' ? alt.id : '';
    if (!id || schonBelegt.has(id)) continue;
    const text = (schluessel: string): string =>
      typeof alt[schluessel] === 'string' ? (alt[schluessel] as string) : '';
    const bk = text('vorauszahlung_betriebskosten_euro').trim();
    const hk = text('vorauszahlung_heizkosten_euro').trim();
    const pers = text('personen').trim();
    if (bk === '' && hk === '' && pers === '') continue;

    const mv = neuesMietverhaeltnis(neueId(), text('objekt_id'), id);
    mv.bezeichnung = text('bezeichnung').trim() || 'Übernommenes Mietverhältnis';
    if (bk !== '' || hk !== '') {
      const stufe = neueVorauszahlung(neueId());
      stufe.betriebskosten_euro = bk;
      stufe.heizkosten_euro = hk;
      mv.vorauszahlungen.push(stufe);
    }
    if (pers !== '') {
      const stufe = neuePersonenstufe(neueId());
      stufe.personen = pers;
      mv.personenstufen.push(stufe);
    }
    mietverhaeltnisse.push(mv);
    schonBelegt.add(id);
  }

  const belege = (geparst.belege ?? [])
    .filter((b) => b && typeof b === 'object')
    .map((b) => {
      const kopf = uebernimm(
        neuerBeleg(typeof b.id === 'string' ? b.id : neueId(), typeof b.objekt_id === 'string' ? b.objekt_id : ''),
        b,
      );
      // positionen ist eine Liste. Steht dort etwas anderes, wird daraus eine
      // leere Liste statt eines Absturzes.
      const rohPositionen = Array.isArray(b.positionen) ? b.positionen : [];
      return {
        ...kopf,
        positionen: rohPositionen
          .filter((p) => p && typeof p === 'object')
          .map((p) => {
            const vollstaendig = uebernimm(
              neuePosition(typeof p.id === 'string' ? p.id : neueId()),
              p,
            );
            const betraege =
              p.betraege_je_einheit && typeof p.betraege_je_einheit === 'object' && !Array.isArray(p.betraege_je_einheit)
                ? p.betraege_je_einheit
                : {};
            return {
              ...vollstaendig,
              betraege_je_einheit: betraege,
              kostenart_code:
                UMBENANNTE_CODES[vollstaendig.kostenart_code] ?? vollstaendig.kostenart_code,
            };
          }),
      };
    });

  return { objekte, einheiten, mietverhaeltnisse, belege };
}

export function ladeBestand(): Bestand {
  if (typeof window === 'undefined') return LEERER_BESTAND;
  try {
    const roh = window.localStorage.getItem(SCHLUESSEL);
    if (!roh) return LEERER_BESTAND;
    return normalisiere(JSON.parse(roh) as Partial<Bestand>);
  } catch {
    return LEERER_BESTAND;
  }
}

export function speichereBestand(bestand: Bestand): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(SCHLUESSEL, JSON.stringify(bestand));
}

/**
 * Der Bestand als Text, wie er in eine Sicherungsdatei geschrieben wird.
 *
 * Das Feld `fassung` erlaubt es einer spaeteren Fassung zu erkennen, aus
 * welchem Stand eine Datei stammt. Beim Umzug in die Datenbank ist genau diese
 * Datei der Weg, auf dem die erfassten Daten dorthin gelangen.
 */
export function alsSicherung(bestand: Bestand, zeitpunkt: string): string {
  return JSON.stringify({ fassung: 2, erstellt: zeitpunkt, ...bestand }, null, 1);
}

export type Sicherungsbefund =
  | {
      ok: true;
      bestand: Bestand;
      objekte: number;
      einheiten: number;
      mietverhaeltnisse: number;
      belege: number;
      name?: string;
    }
  | { ok: false; grund: string };

/**
 * Liest eine Sicherungsdatei und prueft sie, bevor irgendetwas ersetzt wird.
 *
 * Bewusst streng: das Einlesen ueberschreibt den gesamten erfassten Bestand.
 * Eine kaputte oder fremde Datei darf das nicht ausloesen.
 */
export function ausSicherung(text: string): Sicherungsbefund {
  try {
    return ausSicherungRoh(text);
  } catch {
    // normalisiere lief frueher ausserhalb der Absicherung. Eine Datei, in der
    // etwa positionen ein Objekt statt einer Liste ist, warf dann bis in die
    // Oberflaeche durch, statt einen verstaendlichen Befund zu liefern.
    return {
      ok: false,
      grund: 'Die Datei hat nicht den erwarteten Aufbau und konnte nicht gelesen werden.',
    };
  }
}

function ausSicherungRoh(text: string): Sicherungsbefund {
  let roh: unknown;
  try {
    roh = JSON.parse(text);
  } catch {
    return { ok: false, grund: 'Die Datei ist keine gültige Sicherung. Sie lässt sich nicht lesen.' };
  }
  if (typeof roh !== 'object' || roh === null) {
    return { ok: false, grund: 'Die Datei hat nicht den erwarteten Aufbau.' };
  }
  const d = roh as Partial<Bestand> & { fassung?: number };
  if (!Array.isArray(d.objekte) || !Array.isArray(d.einheiten) || !Array.isArray(d.belege)) {
    return { ok: false, grund: 'In der Datei fehlen Objekte, Einheiten oder Rechnungen. Sie stammt vermutlich nicht aus dieser Anwendung.' };
  }
  if (d.fassung !== undefined && d.fassung > 2) {
    return { ok: false, grund: `Die Datei stammt aus einer neueren Fassung (${d.fassung}) und kann hier nicht gelesen werden.` };
  }
  // mietverhaeltnisse fehlt in Dateien der Fassung 1. normalisiere holt die
  // Angaben dort aus den Einheiten und legt daraus Mietverhaeltnisse an.
  const bestand = normalisiere({
    objekte: d.objekte,
    einheiten: d.einheiten,
    mietverhaeltnisse: Array.isArray(d.mietverhaeltnisse) ? d.mietverhaeltnisse : [],
    belege: d.belege,
  });
  return {
    ok: true,
    bestand,
    objekte: bestand.objekte.length,
    einheiten: bestand.einheiten.length,
    mietverhaeltnisse: bestand.mietverhaeltnisse.length,
    belege: bestand.belege.length,
  };
}

export function neueId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}
