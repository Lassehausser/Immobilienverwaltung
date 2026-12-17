// Bindeglied zwischen der Erfassung und dem Rechenkern.
//
// Die Erfassung haelt alles als Zeichenkette, so wie es jemand eintippt. Der
// Rechenkern nimmt ausschliesslich ganze Zahlen. Diese Datei wandelt um und
// waehlt aus, sie rechnet nicht: jede Verteilung liegt in lib/abrechnung/.
//
// Sie liegt bewusst NICHT unter lib/abrechnung/. Dort verbietet Regel 2 jede
// Abhaengigkeit, und diese Datei kennt die Formularfelder der Oberflaeche.

import {
  rechneAbrechnung,
  type Abrechnung,
  type Kostenzeile,
  type Mietverhaeltnis as MietverhaeltnisRechnung,
} from './abrechnung/abrechnung';
import type { EinheitFuerUmlage } from './abrechnung/umlage';
import type { Belegung, Zeitraum } from './abrechnung/zeit';
import { kostenart, type Umlageschluessel } from './katalog';
import { faelltInDenZeitraum } from './abfluss';
import {
  euroZuCent, personenZuHundertstel, positionBetragCent,
  type Beleg, type Bestand, type Einheit, type Mietverhaeltnis, type Objekt,
} from './modell';

// Zeilen einer Rechnung in der Maske zusammenfassen (ADR 0375). Die Regel und
// die Summe stehen im Kern; die Oberflaeche ruft sie hier auf und baut den
// Knopf, das Rueckgaengig und den Satz zu jedem `Trenngrund`.
export {
  fasseZeilenZusammen,
  type GetrennteZeile, type Trenngrund, type ZusammengefassteZeile, type Zeilenzusammenfassung,
} from './zeilenzusammenfassung';
// Gleiche Zeilen nach der Wahl einer Kostenart (#1192): die Regel steht im
// Kern, die Oberflaeche fragt und setzt.
export { gleicheZeilen, type GleicheZeilen } from './gleiche-zeilen';
// Die Lohnkosten der ganzen Rechnung (#1193): die Maske belegt das Feld mit
// der Summe der Positionen vor; verteilt wird nach derselben Regel wie am Server.
export {
  lohnkostenDerPositionen, lohnkostenDerRechnung, lohnkostenWieUmsatzsteuer, type LohnkostenDerRechnung,
} from './lohnkosten';
export { KALENDERJAHR, type Jahresbeginn } from './abfluss';
// Die Summe ganzer Cent fuer die Zentrale (ADR 0454).
export { summe as summeCent } from './abrechnung/geld';
// Die Kautionsgrenze bei Wohnraum (ADR 0167, #1178 Punkt 2). Der Server
// liefert den Hinweis am gespeicherten Mietverhaeltnis (`kaution_hinweis`);
// die Maske kann dieselbe Regel schon beim Tippen fragen, ohne sie
// nachzubauen.
export {
  grundmieteAmBeginn, kautionsgrenzeCent, kautionUeberGrenze, KAUTION_HOECHSTENS_KALTMIETEN,
  type Grundmietstufe,
} from './kaution';
// Die Summenprobe des Mietvertrags am eingetippten Wert (ADR 0084, 0125,
// 0257; #1649 Punkt 1). Gerechnet wird sie beim Lesen; die Maske fragt mit
// den eingetippten Betraegen und den `pruefwerte` des Vorschlags, ob sie
// jetzt aufgeht, damit ein korrigierter Betrag den Hinweis zur Gesamtmiete
// nicht stehen laesst. Welche Befunde sie dann verwirft, steht an der
// Funktion: nur `vertrag_gesamtmiete` und `vertrag_kaltmiete_gerechnet`.
export { gesamtmieteGehtAuf, type Eingetippte, type Pruefwerte } from './beleg/summenprobe';
// Die Bildguete einer Aufnahme vor dem Hochladen (ADR 0057, #1648 Teil A).
// Die Bildpunkte holt die Oberflaeche aus einer Zeichenflaeche; die Saetze
// der Befunde stehen mit Kennung in lib/meldungen.ts.
export {
  beurteile, SCHWELLEN as BILDGUETE_SCHWELLEN,
  type Bild, type Bildguete, type Guetebefund, type Gueteursache,
} from './beleg/bildguete';
// Die Zeitraeume je Mieter einer Wohnung im Leistungszeitraum einer Rechnung
// (ADR 0291, #1178 Punkt 5). Der Server liefert sie mit `belegEntwurfLesen`
// fuer den gespeicherten Zeitraum (`mieterzeitraeume`); aendert der Vermieter
// den Zeitraum in der Maske, rechnet sie dieselbe Funktion hier.
export {
  zeitraeumeJeMieter, zeitraeumeJeMieterImObjekt, type Mieterzeitraum,
} from './mieterzeitraeume';

// --- Kalender ---------------------------------------------------------------

function zwei(n: number): string {
  return String(n).padStart(2, '0');
}

function tagDavor(iso: string): string {
  const [j, m, t] = iso.split('-').map(Number);
  const d = new Date(Date.UTC(j, m - 1, t - 1));
  return `${d.getUTCFullYear()}-${zwei(d.getUTCMonth() + 1)}-${zwei(d.getUTCDate())}`;
}

/**
 * Der Abrechnungszeitraum eines Wirtschaftsjahres.
 *
 * `jahr` ist das Jahr, in dem der Zeitraum beginnt. Beginnt das
 * Wirtschaftsjahr am 1. August, ist 2024 der Zeitraum 01.08.2024 bis
 * 31.07.2025. Beginnt es am 1. Januar, ist 2024 das Kalenderjahr 2024.
 */
export function abrechnungszeitraum(o: Objekt, jahr: number): Zeitraum {
  const monat = Number(o.wirtschaftsjahr_beginn_monat) || 1;
  const tag = Number(o.wirtschaftsjahr_beginn_tag) || 1;
  const von = `${jahr}-${zwei(monat)}-${zwei(tag)}`;
  // Ein Jahr weiter, dann einen Tag zurueck. Deckt den Schaltjahresfall ab.
  const d = new Date(Date.UTC(jahr + 1, monat - 1, tag));
  const bis = tagDavor(`${d.getUTCFullYear()}-${zwei(d.getUTCMonth() + 1)}-${zwei(d.getUTCDate())}`);
  return { von, bis };
}

/** Zehntel Quadratmeter als ganze Zahl. 70,5 m² werden zu 705. */
function flaecheZehntel(eingabe: string): number {
  const roh = eingabe.trim().replace(/\s/g, '').replace(',', '.');
  const m = /^(\d+)(?:\.(\d))?\d*$/.exec(roh);
  if (!m) return 0;
  return Number(m[1]) * 10 + Number(m[2] ?? 0);
}

// --- Auswahl der Rechnungen -------------------------------------------------

/**
 * Ob eine Rechnung in diesen Abrechnungszeitraum faellt.
 *
 * Beim Abflussprinzip entscheidet, wann bezahlt wurde, nach der einen Regel
 * aus lib/abfluss.ts (ADR 0253): das Zahlungsdatum, sonst das Rechnungsdatum.
 * Ein Zahlungsjahr ohne Tag kennt diese Maske nicht, und keine Dokumentart,
 * also auch nicht den Rueckfall auf den Leistungszeitraum bei Hausgeld und
 * Messdienst; sie erfasst Rechnungen. Bis zum 2026-10-02 galt
 * hier nur das Zahlungsdatum, waehrend der Server ersatzweise das
 * Rechnungsdatum nahm (B-pruef-4). Beim Leistungsprinzip entscheidet, wann
 * die Leistung erbracht wurde.
 */
export function belegImZeitraum(b: Beleg, o: Objekt, z: Zeitraum): boolean {
  if (o.abrechnungsprinzip === 'abfluss') {
    const angabe = { zahlungsdatum: b.zahlungsdatum, bezahltImMonat: null, bezahltImJahr: null, rechnungsdatum: b.rechnungsdatum };
    return faelltInDenZeitraum(angabe, z) === true;
  }
  // Leistungsprinzip: es genuegt, wenn der Leistungszeitraum den
  // Abrechnungszeitraum beruehrt. Die anteilige Aufteilung einer Rechnung,
  // die ueber die Jahresgrenze laeuft, macht nur der Server (ADR 0290); diese
  // alte Erfassung teilt nicht.
  return b.positionen.some((p) => {
    const von = p.leistungszeitraum_von.trim();
    const bis = (p.leistung_einzeltag ? von : p.leistungszeitraum_bis.trim()) || von;
    return von !== '' && von <= z.bis && bis >= z.von;
  });
}

/**
 * Der Schluessel, mit dem eine Kostenzeile tatsaechlich gerechnet wird.
 *
 * Hat der Nutzer eine Rueckfrage mit "darf nicht umgelegt werden" beantwortet,
 * schlaegt diese Antwort den gewaehlten Schluessel. Sonst waere die Antwort
 * erfasst und beim Rechnen wirkungslos. Offener Punkt aus ADR 0021.
 */
export function wirksamerSchluessel(
  schluessel: Umlageschluessel | '',
  klaerung: '' | 'umlagefaehig' | 'nicht_umlagefaehig',
): Umlageschluessel | '' {
  if (klaerung === 'nicht_umlagefaehig') return 'nicht_umlagefaehig';
  return schluessel;
}

// --- Was einer Abrechnung noch fehlt ---------------------------------------

/**
 * Ein Grund, aus dem nicht gerechnet werden kann — als Befund, nicht als Satz.
 *
 * Der Satz dazu steht in app/texte/hindernisse.ts und gehoert der Oberflaeche.
 * Hier stehen die Angaben, die im Satz vorkommen. Siehe ADR 0049.
 *
 * `rechenkern` ist der eine Fall, der noch einen fertigen deutschen Text
 * traegt: der Rechenkern wirft mehrzeilige Meldungen mit Handlungsanweisung,
 * und die durch Kennungen zu ersetzen ist eine eigene Entscheidung.
 */
export type Hindernis =
  | { art: 'keine_wohnung' }
  | { art: 'kein_mietverhaeltnis' }
  | { art: 'keine_vorauszahlung'; mietverhaeltnis: string }
  | { art: 'keine_personenzahl'; mietverhaeltnis: string }
  | { art: 'wohnung_fehlt'; mietverhaeltnis: string }
  | { art: 'keine_rechnung' }
  | { art: 'beleg_ungeprueft'; beleg: string }
  | { art: 'kein_schluessel'; beleg: string }
  | { art: 'direktzuordnung_ohne_wohnung'; beleg: string }
  | { art: 'rechenkern'; meldung: string };

/**
 * Gruende, aus denen fuer diesen Zeitraum nicht gerechnet werden kann.
 *
 * Eine leere Liste heisst: es laesst sich rechnen. Nicht: das Ergebnis ist
 * geprueft. Die Freigabe bleibt eine Nutzerhandlung (AGENTS.md Regel 8).
 */
export function hindernisse(bestand: Bestand, o: Objekt, z: Zeitraum): Hindernis[] {
  const gruende: Hindernis[] = [];
  const einheiten = bestand.einheiten.filter((e) => e.objekt_id === o.id);
  const mvs = bestand.mietverhaeltnisse.filter((m) => m.objekt_id === o.id);

  if (einheiten.length === 0) gruende.push({ art: 'keine_wohnung' });

  const imZeitraum = mvs.filter((m) => m.beginn !== '' && m.beginn <= z.bis
    && (m.ende === '' || m.ende >= z.von));
  if (imZeitraum.length === 0) {
    gruende.push({ art: 'kein_mietverhaeltnis' });
  }

  for (const m of imZeitraum) {
    // Der Ersatzname steht hier und nicht im Text, weil er eine Angabe ist
    // und keine Formulierung: welches Mietverhaeltnis gemeint ist, weiss nur
    // diese Stelle.
    const mietverhaeltnis = m.bezeichnung || 'Ein Mietverhältnis';
    if (m.vorauszahlungen.length === 0) {
      gruende.push({ art: 'keine_vorauszahlung', mietverhaeltnis });
    }
    if (!einheiten.some((e) => e.id === m.einheit_id)) {
      gruende.push({ art: 'wohnung_fehlt', mietverhaeltnis });
    }
  }

  const belege = bestand.belege
    .filter((b) => b.objekt_id === o.id)
    .filter((b) => belegImZeitraum(b, o, z));
  if (belege.length === 0) gruende.push({ art: 'keine_rechnung' });

  // Die Personenzahl nur, wo nach Personen verteilt wird -- wie am Server
  // (lib/server/abrechnung.ts, ADR 0183). Vorher hielt sie jede Abrechnung an.
  const nachPersonen = belege.some((b) => b.positionen.some(
    (p) => wirksamerSchluessel(p.umlageschluessel, p.klaerung_antwort) === 'personen',
  ));
  if (nachPersonen) {
    for (const m of imZeitraum) {
      if (m.personenstufen.length === 0) {
        gruende.push({ art: 'keine_personenzahl', mietverhaeltnis: m.bezeichnung || 'Ein Mietverhältnis' });
      }
    }
  }

  for (const b of belege) {
    const beleg = b.lieferant || 'Eine Rechnung';
    if (!b.vom_nutzer_geprueft) {
      gruende.push({ art: 'beleg_ungeprueft', beleg });
    }
    for (const p of b.positionen) {
      if (wirksamerSchluessel(p.umlageschluessel, p.klaerung_antwort) === '') {
        gruende.push({ art: 'kein_schluessel', beleg });
      }
      // Mit Anteilen an mehreren Einheiten fehlt keine Wohnung (ADR 0357).
      if (p.umlageschluessel === 'direktzuordnung' && p.einheit_id === '' && !mitAnteilen(p)) {
        gruende.push({ art: 'direktzuordnung_ohne_wohnung', beleg });
      }
    }
  }

  // Doppelte fallen raus wie zuvor. Ueber Zeichenketten ging das mit einem
  // Set; Befunde sind Objekte, deshalb ueber ihre Darstellung.
  const gesehen = new Map<string, Hindernis>();
  for (const g of gruende) gesehen.set(JSON.stringify(g), g);
  return [...gesehen.values()];
}

// --- Umwandlung -------------------------------------------------------------

function alsEinheit(e: Einheit): EinheitFuerUmlage {
  return {
    id: e.id,
    wohnflaecheZehntel: flaecheZehntel(e.wohnflaeche_m2),
    miteigentumsanteil: Number(e.miteigentumsanteil.trim().replace(',', '.')) || 0,
  };
}

/**
 * Die Personenstufen eines Mietverhaeltnisses als Belegungen.
 *
 * Jede Stufe gilt bis zum Tag vor der naechsten, die letzte bis zum Ende des
 * Mietverhaeltnisses.
 */
function alsBelegungen(m: Mietverhaeltnis, bis: string): Belegung[] {
  const stufen = [...m.personenstufen]
    .filter((s) => s.gueltig_ab !== '')
    .sort((a, b) => (a.gueltig_ab < b.gueltig_ab ? -1 : 1));

  return stufen.map((s, i) => {
    const naechste = stufen[i + 1];
    return {
      von: s.gueltig_ab,
      bis: naechste ? tagDavor(naechste.gueltig_ab) : bis,
      personenHundertstel: personenZuHundertstel(s.personen) ?? 0,
    };
  }).filter((b) => b.von <= b.bis);
}

function alsMietverhaeltnis(m: Mietverhaeltnis): MietverhaeltnisRechnung {
  // Ein laufendes Mietverhaeltnis endet fuer die Rechnung am Weltende. Der
  // Rechenkern schneidet selbst auf den Abrechnungszeitraum zu.
  const bis = m.ende.trim() === '' ? '9999-12-31' : m.ende.trim();
  return {
    id: m.id,
    einheitId: m.einheit_id,
    bezeichnung: m.bezeichnung,
    von: m.beginn,
    bis,
    belegungen: alsBelegungen(m, bis),
    vorauszahlungen: [...m.vorauszahlungen]
      .filter((v) => v.gueltig_ab !== '')
      .sort((a, b) => (a.gueltig_ab < b.gueltig_ab ? -1 : 1))
      .map((v) => ({
        abTag: v.gueltig_ab,
        betriebskostenCent: euroZuCent(v.betriebskosten_euro) ?? 0,
        heizkostenCent: euroZuCent(v.heizkosten_euro) ?? 0,
      })),
  };
}

/** Ob eine Position Anteile je Einheit traegt, mindestens einen ueber 0 (ADR 0357). */
function mitAnteilen(p: { anteile_je_einheit?: Record<string, number> }): boolean {
  return Object.values(p.anteile_je_einheit ?? {}).some((a) => a > 0);
}

function alsKostenzeilen(belege: Beleg[]): Kostenzeile[] {
  const zeilen: Kostenzeile[] = [];
  for (const b of belege) {
    for (const p of b.positionen) {
      const schluessel = wirksamerSchluessel(p.umlageschluessel, p.klaerung_antwort);
      if (schluessel === '') continue; // hindernisse() hat das bereits gemeldet
      const bezeichnung = kostenart(p.kostenart_code)?.bezeichnung ?? p.kostenart_code;
      zeilen.push({
        id: p.id,
        bezeichnung: `${bezeichnung} (${b.lieferant})`,
        betragCent: positionBetragCent(p),
        schluessel,
        vorgabe: {
          einheitId: p.einheit_id || undefined,
          // Ohne Einheit und mit Anteilen: an mehrere Einheiten (ADR 0357).
          anteileJeEinheit: schluessel === 'direktzuordnung' && !p.einheit_id && mitAnteilen(p)
            ? p.anteile_je_einheit
            : undefined,
          // Herausgenommene Einheiten (ADR 0510); der Kern wertet sie nur
          // bei einem Schluessel nach einer Groesse aus.
          ...((p.ohne_einheiten ?? []).length > 0 ? { ohneEinheiten: [...new Set(p.ohne_einheiten)].sort() } : {}),
          betraegeJeEinheit: schluessel === 'externe_abrechnung'
            ? Object.fromEntries(
                Object.entries(p.betraege_je_einheit ?? {})
                  .map(([id, wert]) => [id, euroZuCent(wert) ?? 0])
                  .filter(([, cent]) => cent !== 0),
              )
            : undefined,
        },
      });
    }
  }
  return zeilen;
}

// --- Der eine Aufruf --------------------------------------------------------

export type Rechenbefund =
  | { ok: true; abrechnung: Abrechnung }
  | { ok: false; gruende: Hindernis[] };

/**
 * Rechnet die Abrechnung eines Wirtschaftsjahres aus dem erfassten Bestand.
 *
 * Fehlt etwas, kommt kein Teilergebnis zurueck, sondern die Liste der Gruende.
 * Eine halbe Abrechnung waere schlimmer als keine: ihr ist nicht anzusehen,
 * was fehlt.
 */
export function rechne(bestand: Bestand, o: Objekt, jahr: number): Rechenbefund {
  const z = abrechnungszeitraum(o, jahr);
  const gruende = hindernisse(bestand, o, z);
  if (gruende.length > 0) return { ok: false, gruende };

  const einheiten = bestand.einheiten.filter((e) => e.objekt_id === o.id);
  const mvs = bestand.mietverhaeltnisse
    .filter((m) => m.objekt_id === o.id)
    .filter((m) => m.beginn !== '' && m.beginn <= z.bis && (m.ende === '' || m.ende >= z.von));
  const belege = bestand.belege
    .filter((b) => b.objekt_id === o.id)
    .filter((b) => belegImZeitraum(b, o, z));

  try {
    return {
      ok: true,
      abrechnung: rechneAbrechnung(
        z,
        einheiten.map(alsEinheit),
        mvs.map(alsMietverhaeltnis),
        alsKostenzeilen(belege),
      ),
    };
  } catch (e) {
    // Der Rechenkern weist ab, statt zu raten. Was er sagt, gehoert dem
    // Nutzer gesagt, nicht der Entwicklerkonsole. Der Text kommt hier als
    // fertiger Satz durch und ist der einzige, den die Oberflaeche nicht
    // umformulieren kann. Siehe ADR 0049, Offene Punkte.
    return {
      ok: false,
      gruende: [{ art: 'rechenkern', meldung: String(e instanceof Error ? e.message : e) }],
    };
  }
}
