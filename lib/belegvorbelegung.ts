// Das Formular einer Rechnung, vorbelegt aus der Lesung. ADR 0358 (ersetzt
// ADR 0261), Issue #584.
// Seit ADR 0301 auch das einer Messdienstabrechnung, je Wohnung und
// Nutzungszeitraum (Issue #685, unten).
//
// Was die Lesung schon weiss, steht im Formular, statt abgetippt zu werden:
// Kostenart, Betrag und Zeitraum je gelesener Zeile. Wann die Vorbelegung
// gilt -- ungeprueft, ohne Entwurf, ein Kostenbeleg --, entscheidet
// lib/server/belegentwurf.ts; hier steht nur, wie sie aussieht.
//
// **Die Kostenart deutet kein Modell**, sondern die Wortliste
// (lib/beleg/zuordnung.ts, ADR 0214). Ist eine Zeile unbekannt oder
// mehrdeutig, bleibt die Kostenart leer und die Zeile traegt den Satz dazu.
// Ein falscher Vorschlag ist schlechter als keiner.
//
// Rein: keine Datenbank, kein Client, keine Uhr. Nur am Server zu benutzen:
// die Wortliste gehoert nicht in den Browser (ADR 0146).

import {
  deuteKostenart, istBekannterMessdienst, istGewerkwort, istNebenzeile, istVerzug, kostenartDesGewerks, mietartDesGeraets, vergleichsform,
  vorbehaltDerKostenart,
  type Vorbehaltskennung,
} from './beleg/zuordnung.ts';
import type { Blatttext, GepruefterBeleg, GeprueftePosition, GepruefteZwischensumme, Paketzeile, RohGesamtkosten } from './beleg/pruefung.ts';
import { kostenart as kostenartImKatalog } from './katalog.ts';
import { betragVomBlattZuCent } from './geld-text.ts';
import { imUmlegbarenAbschnitt, lautBlattNichtUmlegbar, zwischensummeDerUmlegbaren } from './abschnitte.ts';
import { hatRueckfrage } from './klaerung.ts';
import type { Umlageschluessel } from './katalog.ts';
import { summenpruefungen } from './zeilensumme.ts';
import { dieselbeLageGelesen, erkenneWohnung, type Wohnungszeile } from './beleg/wiedererkennung.ts';
import {
  einzigeVermietete, lageWiderspricht, ordneWohnungZu, trifftEinenMieter, wohnungUeberNamen, type MietverhaeltnisMitMietern, type NameVomBlatt, type Zuordnungsgrund,
} from './mietername.ts';
import type {
  Belegentwurf, Belegvorbelegung, LohnkostenDesMessdienstesEntwurf, PositionEntwurf, Quellen, VorbelegteZeile,
} from './vertrag.ts';
import { LOHNZEILE, type Lohnzeile } from './messdienstlohn.ts';
import { messdienstnummerAus } from './messdienstnummer.ts';
import { anteil, verteileOhneRest } from './abrechnung/geld.ts';
import { satzZu } from './meldungen.ts';
import { datumsangaben } from './beleg/verankerung.ts';
import { lohnkostenJePosition } from './lohnkosten.ts';
import { basisDerZeilen, istEigeneNachlasszeile, wegfallendeZeilen, type Rechnungskopf } from './beleg/zeilen.ts';
import { gleicherName } from './beleg/personen.ts';
import { laeuftIm } from './mietername.ts';
import type { Einzelzeile } from './vertrag.ts';
import { gemerkteWahl, type Gemerktes } from './gemerkte-kostenart.ts';
import { mitVorjahr, vorjahrDesHauses, type Vorjahresblatt } from './vorjahr-kostenart.ts';

/** Was vom Kopf in die Vorbelegung geht: die Werte, die die Seite schon zeigt. */
export type Belegkopf = Omit<Belegentwurf, 'positionen'>;

/**
 * Die Vorbelegung aus einer gelesenen Rechnung. Rein.
 *
 * - Je gelesener Zeile eine Position, in der Reihenfolge des Blattes, mit
 *   ihrem Betrag (Punkte 3 und 6). Nichts wird angeglichen, kein Rest
 *   verteilt -- **ausser** die Lesung haelt fest, dass die Zeilen netto
 *   stehen: dann tragen sie zusammen den Rechnungsbetrag, im Verhaeltnis
 *   ihrer Betraege (ADR 0358, Punkt 6, `nettoAufRechnungsbetrag`).
 * - Hoechstens eine gelesene Zeile: eine Position mit dem ganzen
 *   Rechnungsbetrag, nicht dem der Zeile (Punkt 5). Fehlt der
 *   Rechnungsbetrag, der der Zeile.
 * - Die Kostenart aus der Wortliste, sonst leer mit dem Satz (Punkt 4).
 * - Kein Schluessel: der wird bei der Abrechnung festgelegt (ADR 0280).
 *   **Ausser** an einer Zeile, die das Blatt nicht als umlegbar fuehrt
 *   (ADR 0319, `lautBlattNichtUmlegbar`): dort `nicht_umlagefaehig`, bei
 *   einer Kostenart mit Rueckfrage auch als Antwort, und die Zeile ist
 *   eingeklappt. Die Kostenart bleibt die der Wortliste, oder leer.
 * - Dazu die Zwischensummen des Blattes und beide Pruefwerte, gerechnet an
 *   genau dieser Vorbelegung (ADR 0319, Punkt 6).
 * - Ist das Blatt eine Aufstellung mehrerer Rechnungen (ADR 0363, Punkt 1),
 *   bleiben Rechnungsnummer und Rechnungsdatum leer, und `aufstellung` ist
 *   gesetzt. Die Kostenart kommt auch dort allein aus der Wortliste, nie aus
 *   dem Lieferanten (Punkt 2).
 *
 * Seit ADR 0475 (Issues #1600 bis #1603) dazu, in dieser Reihenfolge:
 *
 * - Zeilen, die keine Position werden (`wegfallendeZeilen`): 0,00, Kulanz,
 *   ein Hinweissatz mit dem Betrag der Folgezeile, Zahlungen, Steuerzeilen.
 *   Eine Rabattspalte neben einem gewoehnlichen Betrag ist kein Nachlass.
 *   Beides auch an einer Lesung, die vor ADR 0475 abgelegt ist.
 * - Seit ADR 0484 (ersetzt ADR 0475, Punkt 2): eine Zeile ohne eigene
 *   Kostenart bekommt die ihres Abschnitts, von Ueberschrift oder Betreff,
 *   der Nachbarzeilen, des Gewerks im Briefkopf ueber die kurze Liste oder
 *   eines bekannten Messdienstes als Absender, in dieser Reihenfolge; klar nur
 *   aus Ueberschrift oder Betreff (`mitKostenartVomBlatt`).
 * - Ein Ersatzteil ist Instandhaltung, mit dem Erklaersatz.
 * - Nennt die Rechnung eine Wohnung oder einen Mieter, und passt der Name
 *   auf genau eine Einheit, ist die Position ihr direkt zugeordnet; ohne
 *   Namen, wenn die Lage sicher passt (`einheitAusDerRechnung`).
 * - Teilt das Blatt seine Zeilen selbst in Summen („Summe (… umgelegt)“),
 *   ist jede Summe eine Position (`inSummenabschnitten`, ADR 0484, Punkt 5).
 * - Sonst ist eine Handwerkerrechnung, deren Zeilen alle dieselbe Kostenart
 *   tragen, **eine** Position, mit den gelesenen Zeilen zum Aufklappen
 *   (`zusammengefasst`, ADR 0484, Punkt 6).
 * - Steht ein Zahlvermerk mit Betrag darauf, tragen die Positionen den
 *   gezahlten Betrag (`mitGezahltem`).
 *
 * Null, wenn die Lesung keine Rechnung ist, die Kosten tragen kann.
 */
export function vorbelegungAus(
  g: GepruefterBeleg, kopf: Belegkopf, bestand: Rechnungsbestand | null = null,
  /** Die bestaetigten Rechnungen desselben Lieferanten (ADR 0517). Ohne: nichts gemerkt. */
  gemerkt: Gemerktes | null = null,
  /** Das Haus der Rechnung und seine eigenen Abrechnungen (ADR 0525). Ohne: kein Vorjahr. */
  vorjahre: { objekt_id: string | null; blaetter: readonly Vorjahresblatt[] } | null = null,
): Belegvorbelegung | null {
  if (g.form !== 'rechnung' || !g.istRechnung) return null;
  // Eine Aufstellung mehrerer Rechnungen traegt weder Nummer noch Datum
  // (ADR 0363, Punkt 1), auch wenn am Beleg noch welche stehen.
  if (g.aufstellung === true) {
    const v = vorbelegungAus({ ...g, aufstellung: undefined }, { ...kopf, rechnungsnummer: null, rechnungsdatum: null }, bestand, gemerkt, vorjahre);
    return v === null ? null : { ...v, aufstellung: true };
  }
  const rein = bereinigt(g);
  const v = jeGelesenerZeile(rein.g, kopf);
  if (v === null) return null;
  const mitStellen: Belegvorbelegung = {
    ...v,
    zeilen: v.zeilen.map((z, i) => {
      const stelle = rein.stellen[i];
      return stelle !== undefined && stelle !== i + 1 && z.nachlass?.aus_zeile === undefined ? { ...z, stelle } : z;
    }),
  };
  // Das Vorjahr nach Blatt und gemerkter Kostenart, vor dem Bestand: es kann
  // einen Kandidaten vorschlagen, und der Bestand braucht die Kostenart
  // (ADR 0525, Punkt 8).
  const vorjahr = vorjahre === null ? null : vorjahrDesHauses(vorjahre.blaetter, vorjahre.objekt_id);
  const gedeutet = mitBestand(
    mitVorjahr(
      mitGemerkterKostenart(mitKostenartVomBlatt(mitStellen, rein.g, kopf), gemerkt),
      rein.g, vorjahr, g.bruttobetragCent ?? kopf.bruttobetrag_cent,
    ),
    rein.g, bestand, g.rechnungsdatum ?? kopf.rechnungsdatum,
  );
  const eins = inSummenabschnitten(gedeutet, rein, g, kopf) ?? zusammengefasst(gedeutet, rein, g, kopf);
  const weggefallen = eins.zusammengefasst ? [] : einzelzeilen(g, rein.grund).filter((z) => z.wegfall !== undefined);
  const mitTagen = mitTagenDerWeggefallenen(eins.v, g, rein.grund);
  return mitKopfzeitraum(mitGezahltem({ ...mitTagen, ...(weggefallen.length > 0 ? { weggefallen } : {}) }, rein.g, kopf), g);
}

/**
 * Die Kostenart einer frueher bestaetigten Rechnung desselben Lieferanten
 * (ADR 0517, #1745). Rein.
 *
 * Sie gilt vor jeder Kostenart aus Wortliste oder Blatt: der Vermieter hat sie
 * fuer genau diesen Vertrag gewaehlt. Klar nur bei gleicher Nummer und
 * gleichem Wortlaut (`gemerkteWahl`), sonst mit dem Satz und „pruefen“. Nicht
 * an einem Rabatt, einer eingeklappten Zeile, einem Ersatzteil und nicht an
 * Verzugskosten: deren Kostenart folgt eigenen Regeln.
 */
export function mitGemerkterKostenart(v: Belegvorbelegung, gemerkt: Gemerktes | null): Belegvorbelegung {
  if (gemerkt === null || gemerkt.rechnungen.length === 0) return v;
  let geaendert = false;
  const positionen = [...v.entwurf.positionen];
  const zeilen = [...v.zeilen];
  positionen.forEach((p, i) => {
    const z = zeilen[i];
    if (z === undefined || z.nachlass !== undefined || z.eingeklappt === true || istVerzug(z.wortlaut)) return;
    if (p.kostenart_code === 'instandhaltung' && z.warum === satzZu('ersatzteil_nicht_umlegbar', {})) return;
    const wahl = gemerkteWahl(z.wortlaut, gemerkt);
    if (wahl === null) return;
    const r = wahl.rechnung;
    const datum = r.rechnungsdatum === null ? null : `${r.rechnungsdatum.slice(8, 10)}.${r.rechnungsdatum.slice(5, 7)}.${r.rechnungsdatum.slice(0, 4)}`;
    const satz = satzZu('kostenart_wie_rechnung', { datum });
    const { kostenart_aus: _aus, ...ohne } = z;
    positionen[i] = { ...p, kostenart_code: r.kostenart_code };
    zeilen[i] = {
      ...ohne, warum: wahl.klar ? null : satz, kandidaten: [],
      kostenart_gemerkt: { beleg_id: r.beleg_id, rechnungsdatum: r.rechnungsdatum, klar: wahl.klar, satz },
    };
    geaendert = true;
  });
  return geaendert ? { ...v, entwurf: { ...v.entwurf, positionen }, zeilen } : v;
}

/** Ein Jahr im Text: 1900 bis 2099. */
const JAHR = /(?<!\d)((?:19|20)\d{2})(?!\d)/g;
/**
 * Was an einer Zeile einen eigenen Zeitraum nennt, ohne ein ganzes Datum
 * (Durchsicht 1 zu A2, Befund 2): ein Monat, ein Quartal oder Halbjahr, das
 * Vorjahr, ein Restbetrag oder Abschlag, „ab 1.7.“, „bis 30.6.“, „12/2025“.
 */
const EIGENER_ZEITRAUM = new RegExp([
  String.raw`\b(?:januar|februar|m(?:ä|ae|a)rz|april|mai|juni|juli|august|september|oktober|november|dezember)\b`,
  String.raw`\b(?:jan|feb|mrz|apr|jun|jul|aug|sep|sept|okt|nov|dez)\b\.?`,
  String.raw`quartal`, String.raw`halbjahr`, String.raw`vorjahr`, String.raw`restbetrag`, String.raw`abschlag`,
  String.raw`\b(?:ab|bis)\s+(?:zum\s+)?\d{1,2}\.\s*\d{1,2}\.`,
  // Seit Durchsicht 2: „01.01.-30.06.“ und „1.1. bis 30.6.“ ohne Jahr, Q1 bis Q4, „Hj.“, „KW 12“.
  String.raw`(?<!\d)\d{1,2}\.\s*\d{1,2}\.\s*(?:-|–|bis)\s*\d{1,2}\.\s*\d{1,2}\.`,
  String.raw`\bq[1-4]\b`, String.raw`\bhj\b`, String.raw`\bkw\s*\d{1,2}\b`,
  // Monat und Jahr („12/2025“, „03/25“), nicht ein Bruch wie „1/10 Anteil“ oder „1/2 Zoll“.
  String.raw`(?<!\d)(?:0?[1-9]|1[0-2])\s*\/\s*(?:19|20)\d{2}(?!\d)`, String.raw`(?<!\d)(?:0[1-9]|1[0-2])\/\d{2}(?!\d)`,
].join('|'), 'i');

/**
 * Ob der Text einer Position einen eigenen Zeitraum nennt: ein ganzes Datum,
 * ein Jahr ausserhalb des Kopfzeitraums („Nachzahlung 2023“), oder ein
 * Monat, Quartal, Halbjahr, Vorjahr, Restbetrag, Abschlag, „ab …“, „bis …“,
 * eine Spanne ohne Jahr, Q1 bis Q4, „Hj.“, „KW“ (`EIGENER_ZEITRAUM`). Dann gilt
 * der Kopf fuer sie nicht (ADR 0492, Punkt 4).
 */
function nenntEigenenZeitraum(texte: readonly (string | null | undefined)[], kopf: { von: string; bis: string }): boolean {
  const vonJahr = Number(kopf.von.slice(0, 4));
  const bisJahr = Number(kopf.bis.slice(0, 4));
  for (const t of texte) {
    if (typeof t !== 'string' || t.trim() === '') continue;
    if (datumsangaben(t).length > 0 || EIGENER_ZEITRAUM.test(t)) return true;
    for (const m of t.matchAll(JAHR)) {
      const jahr = Number(m[1]);
      if (jahr < vonJahr || jahr > bisJahr) return true;
    }
  }
  return false;
}

/**
 * Der Leistungszeitraum aus dem Kopf an jeder Position ohne eigenen (ADR 0492,
 * Punkt 4). Rein.
 *
 * Nur, wenn die Lesung einen Zeitraum des ganzen Dokuments traegt
 * (`GepruefterBeleg.leistungszeitraum`), nur an einer Position, an der weder
 * Anfang noch Ende steht, und nicht, wenn ihr Text oder der ihrer Zeilen einen
 * eigenen nennt. Die Position traegt dann `zeitraum_aus: 'kopf'` und wird an
 * der Fundstelle des Kopfes gemessen. Ohne Kopfzeitraum unveraendert.
 */
export function mitKopfzeitraum<V extends Pick<Belegvorbelegung, 'entwurf' | 'zeilen'>>(v: V, g: Pick<GepruefterBeleg, 'leistungszeitraum'>): V {
  const kopf = g.leistungszeitraum;
  if (kopf === undefined) return v;
  let geaendert = false;
  const zeilen = [...v.zeilen];
  const positionen = v.entwurf.positionen.map((p, i) => {
    if (p.leistungszeitraum_von !== null || p.leistungszeitraum_bis !== null) return p;
    const z = zeilen[i];
    if (z === undefined) return p;
    const texte = [z.wortlaut, z.fundstelle, ...(z.einzelzeilen ?? []).flatMap((e) => [e.wortlaut, e.fundstelle])];
    if (nenntEigenenZeitraum(texte, kopf)) return p;
    geaendert = true;
    zeilen[i] = { ...z, zeitraum_aus: 'kopf' };
    return { ...p, leistungszeitraum_von: kopf.von, leistungszeitraum_bis: kopf.bis };
  });
  return geaendert ? { ...v, entwurf: { ...v.entwurf, positionen }, zeilen } : v;
}

/**
 * Das Leistungsdatum einer weggefallenen Zeile zaehlt zum Zeitraum der
 * Position, ihr Betrag nicht (#1600, Nachpruefung vom 2026-11-10; ADR 0475,
 * Folgen). Rein.
 *
 * Nur an einer Rechnung der Art `rechnung`, die eine Position traegt --
 * zusammengefasst oder weil nur eine Zeile blieb --, und nur fuer eine Zeile
 * ueber 0,00 Euro, eine Kulanz, einen Hinweis oder eine Zeile ohne eigenen
 * Preis (ADR 0484, Punkt 7): dort war gearbeitet. Eine
 * Zahlung oder eine Steuerzeile traegt kein Leistungsdatum. Bei mehreren
 * Positionen ist nicht zu sagen, zu welcher der Tag gehoert.
 */
function mitTagenDerWeggefallenen(v: Belegvorbelegung, g: GepruefterBeleg, grund: Bereinigt['grund']): Belegvorbelegung {
  const ps = v.entwurf.positionen;
  if (g.dokumentart !== 'rechnung' || ps.length !== 1) return v;
  const weg = g.positionen
    .filter((_, i) => grund[i] === 'nullbetrag' || grund[i] === 'kulanz' || grund[i] === 'hinweis' || grund[i] === 'ohne_preis')
    .flatMap((z) => [z.von, z.bis])
    .filter((d): d is string => typeof d === 'string');
  if (weg.length === 0) return v;
  const p = ps[0];
  const tage = [p.leistungszeitraum_von, p.leistungszeitraum_bis, ...weg].filter((d): d is string => d !== null).sort();
  const von = tage[0];
  const bis = tage.at(-1) as string;
  if (von === p.leistungszeitraum_von && bis === p.leistungszeitraum_bis) return v;
  return { ...v, entwurf: { ...v.entwurf, positionen: [{ ...p, leistungszeitraum_von: von, leistungszeitraum_bis: bis }] } };
}

/**
 * Die Vorbelegung je gelesener Zeile, wie bis ADR 0475 fuer jede Rechnung:
 * eine Position je Zeile. Rein. Bekommt die bereinigte Lesung.
 */
function jeGelesenerZeile(g: GepruefterBeleg, kopf: Belegkopf): Belegvorbelegung | null {
  const position = (
    wortlaut: string | null,
    betragCent: number | null,
    von: string | null,
    bis: string | null,
  ): PositionEntwurf => ({
    kostenart_code: deuteKostenart(wortlaut).code,
    betrag_cent: betragCent,
    leistungszeitraum_von: von,
    leistungszeitraum_bis: bis,
    umlageschluessel: null,
    einheit_id: null,
    betraege_je_einheit: [],
  });
  const herkunft = (
    wortlaut: string | null,
    fundstelle: string | null,
    betragAus: VorbelegteZeile['betrag_aus'],
  ): VorbelegteZeile => {
    const d = deuteKostenart(wortlaut);
    return { wortlaut, fundstelle, warum: d.warum, kandidaten: d.mehrdeutig, betrag_aus: betragAus };
  };

  const gelesen = g.positionen;
  if (gelesen.length <= 1) {
    const z = gelesen[0] ?? null;
    const rechnungsbetrag = g.bruttobetragCent ?? kopf.bruttobetrag_cent;
    const betrag = rechnungsbetrag ?? z?.betragCent ?? null;
    return mitAbschnitten(g, kopf, z === null ? [] : [z], {
      entwurf: {
        ...kopf,
        positionen: mitLohnkosten(g, z === null ? [] : [z], [position(z?.bezeichnung ?? null, betrag, z?.von ?? null, z?.bis ?? null)]),
      },
      zeilen: [{
        ...herkunft(
          z?.bezeichnung ?? null, z?.fundstelle ?? null,
          rechnungsbetrag !== null ? 'rechnungsbetrag' : 'zeile',
        ),
        ...bausteineZumAufklappen(z, rechnungsbetrag),
      }],
    });
  }
  // Netto-Zeilen tragen zusammen den Rechnungsbetrag (ADR 0358, Punkt 6).
  // Der gelesene Betrag bleibt in der Lesung (`g.positionen`); hier steht der
  // gebrachte.
  const gebracht = nettoAufRechnungsbetrag(g, kopf);
  // Ein Rabatt traegt die Kostenart und den Zeitraum der Zeilen, die er
  // mindert, wo sie eindeutig sind (ADR 0402, Punkt 2).
  const nachlass = nachlassDerZeilen(gelesen);
  const mitNachlass = (i: number, p: PositionEntwurf): PositionEntwurf => {
    const n = nachlass[i];
    if (n === null) return p;
    return {
      ...p, kostenart_code: n.kostenart_code,
      leistungszeitraum_von: p.leistungszeitraum_von ?? n.von, leistungszeitraum_bis: p.leistungszeitraum_bis ?? n.bis,
    };
  };
  const herkunftMitNachlass = (z: GeprueftePosition, i: number, betragAus: VorbelegteZeile['betrag_aus']): VorbelegteZeile => {
    const h = herkunft(z.bezeichnung, z.fundstelle, betragAus);
    const n = nachlass[i];
    if (n === null) return h;
    return { ...h, warum: n.warum, kandidaten: [], nachlass: { gerechnet: z.nachlass?.gerechnet === true } };
  };
  const positionen = gelesen.map((z, i) => mitNachlass(i, gebracht
    ? { ...position(z.bezeichnung, gebracht[i], z.von, z.bis), betrag_gelesen_cent: z.betragCent }
    : position(z.bezeichnung, z.betragCent, z.von, z.bis)));
  const zeilen = gelesen.map((z, i) => herkunftMitNachlass(z, i, gebracht ? 'netto_auf_rechnungsbetrag' : 'zeile'));
  // Ein Rabatt auf Zeilen verschiedener Kostenarten wird anteilig auf ihre
  // Kosten verteilt (Lasse, 2026-10-18, Frage 50; ADR 0402): je Kostenart ein
  // Teil, im Verhaeltnis der Zeilenbetraege, ohne Rest. Der erste Teil steht
  // an der Stelle der Rabattzeile, die uebrigen hinten an, mit der Nummer der
  // Rabattzeile (`nachlass.aus_zeile`), damit gemessen wird, wo er steht. So
  // verschiebt sich keine Fundstelle einer anderen Zeile.
  const gelesenMitTeilen = [...gelesen];
  gelesen.forEach((z, i) => {
    const teile = nachlass[i]?.teile;
    if (!teile) return;
    const anteile = (gesamt: number | null) => (gesamt === null ? null : verteileOhneRest(-gesamt, teile.map((t) => t.gewicht)).map((c) => (c === 0 ? 0 : -c)));
    const brutto = anteile(positionen[i].betrag_cent);
    const vomBlatt = gebracht ? anteile(z.betragCent) : null;
    teile.forEach((t, k) => {
      const p: PositionEntwurf = {
        ...positionen[i],
        kostenart_code: t.kostenart_code,
        betrag_cent: brutto === null ? null : brutto[k],
        leistungszeitraum_von: t.von ?? positionen[i].leistungszeitraum_von,
        leistungszeitraum_bis: t.bis ?? positionen[i].leistungszeitraum_bis,
        ...(vomBlatt !== null ? { betrag_gelesen_cent: vomBlatt[k] } : {}),
      };
      const h: VorbelegteZeile = {
        ...zeilen[i],
        warum: t.kostenart_code === null ? satzZu('nachlass_ohne_kostenart', {}) : null,
        nachlass: { gerechnet: z.nachlass?.gerechnet === true, ...(k > 0 ? { aus_zeile: i + 1 } : {}) },
      };
      if (k === 0) {
        positionen[i] = p;
        zeilen[i] = h;
      } else {
        positionen.push(p);
        zeilen.push(h);
        gelesenMitTeilen.push(z);
      }
    });
  });
  return mitAbschnitten(g, kopf, gelesenMitTeilen, {
    entwurf: { ...kopf, positionen: mitLohnkosten(g, gelesenMitTeilen, positionen) },
    zeilen,
  });
}

/**
 * Kostenart und Zeitraum einer Rabattzeile, je Zeile der Lesung, oder null
 * an jeder anderen. Rein. ADR 0402, Punkt 2, und Lasse am 2026-10-18, Frage
 * 50:
 *
 * - Tragen alle Zeilen, die der Rabatt mindert (`nachlass.auf`), dieselbe
 *   eindeutige Kostenart, bekommt er sie.
 * - Tragen sie verschiedene, wird der Rabatt **anteilig auf ihre Kosten
 *   verteilt**: `teile` nennt je Kostenart (in der Folge des Blattes) das
 *   Gewicht, die Summe der Zeilenbetraege dieser Art, und ihren Zeitraum.
 *   Den Betrag je Teil rechnet die Vorbelegung ueber `verteileOhneRest`, so
 *   dass die Teile zusammen den Rabatt ergeben. Das gilt auch fuer einen
 *   Prozentsatz auf die Summe.
 * - Keine Kostenart, nur wenn die geminderten Zeilen keine erkennbare
 *   tragen oder ihre Betraege sich nicht als Gewicht eignen; dann steht der
 *   Satz `nachlass_ohne_kostenart`, und die Zeile traegt "pruefen".
 * - Der Zeitraum, wenn alle geminderten Zeilen (eines Teils) denselben
 *   tragen; die Zeile selbst nennt meist keinen.
 */
export type Nachlassteil = { kostenart_code: string | null; gewicht: number; von: string | null; bis: string | null };

export function nachlassDerZeilen(gelesen: readonly GeprueftePosition[]): Array<{
  kostenart_code: string | null; warum: string | null; von: string | null; bis: string | null; teile?: Nachlassteil[];
} | null> {
  const zeitraumVon = (zeilen: readonly GeprueftePosition[]) => {
    const gleich = zeilen.length > 0 && zeilen.every((a) => a.von === zeilen[0].von && a.bis === zeilen[0].bis);
    return { von: gleich ? zeilen[0].von : null, bis: gleich ? zeilen[0].bis : null };
  };
  return gelesen.map((z) => {
    if (z.nachlass === undefined) return null;
    const auf = z.nachlass.auf.map((j) => gelesen[j]);
    const arten = auf.map((a) => deuteKostenart(a.bezeichnung).code);
    const ohne = (): { kostenart_code: null; warum: string; von: string | null; bis: string | null } => ({
      kostenart_code: null, warum: satzZu('nachlass_ohne_kostenart', {}), ...zeitraumVon(auf),
    });
    if (auf.length === 0 || arten.every((c) => c === null)) return ohne();
    const verschieden = [...new Set(arten)];
    if (verschieden.length === 1) {
      return { kostenart_code: verschieden[0], warum: null, ...zeitraumVon(auf) };
    }
    if (auf.some((a) => a.betragCent === null || !Number.isSafeInteger(a.betragCent) || a.betragCent < 0)) return ohne();
    const teile: Nachlassteil[] = verschieden.map((code) => {
      const meine = auf.filter((_, k) => arten[k] === code);
      return { kostenart_code: code, gewicht: meine.reduce((n, a) => n + (a.betragCent as number), 0), ...zeitraumVon(meine) };
    });
    if (teile.every((t) => t.gewicht === 0)) return ohne();
    return { kostenart_code: teile[0].kostenart_code, warum: teile[0].kostenart_code === null ? satzZu('nachlass_ohne_kostenart', {}) : null, von: teile[0].von, bis: teile[0].bis, teile };
  });
}

/**
 * Die Positionen mit den Lohnkosten vom Blatt (ADR 0379, `lohnkostenJePosition`).
 * Eine Position ohne Lohnkosten bleibt ohne das Feld und sieht aus wie vorher.
 * Gelesene Lohnkosten an Netto-Zeilen werden nicht auf brutto gebracht: der
 * Betrag steht, wie er auf dem Blatt steht.
 */
function mitLohnkosten(
  g: GepruefterBeleg,
  gelesen: ReadonlyArray<{ lohnkostenCent?: number }>,
  positionen: PositionEntwurf[],
): PositionEntwurf[] {
  const lohn = lohnkostenJePosition(gelesen.map((z) => z.lohnkostenCent), g.lohnkostenGesamtCent, positionen);
  return positionen.map((p, i) => (lohn[i] === null ? p : { ...p, lohnkosten_cent: lohn[i] }));
}

/**
 * Die Bausteine einer Position zum Aufklappen (ADR 0516): Summe vorn,
 * Aufschluesselung auf einer Folgeseite. Sie stehen als `einzelzeilen` an der
 * einen Position, wie die Zeilen einer Handwerkerrechnung (ADR 0475), und
 * werden keine eigenen Positionen. `stelle` zaehlt hier die Bausteine, ab 1.
 *
 * Stehen sie netto da, traegt jeder auch seinen Anteil am Rechnungsbetrag,
 * im Verhaeltnis der Betraege und ohne Rest (`verteileOhneRest`, Regel 1),
 * wie bei Netto-Zeilen (ADR 0358, Punkt 6). Fehlt ein Betrag, oder ist einer
 * negativ, bleibt es beim Betrag vom Blatt.
 */
export function bausteineZumAufklappen(
  z: GeprueftePosition | null, rechnungsbetrag: number | null,
): Pick<VorbelegteZeile, 'einzelzeilen'> {
  const b = z?.bausteine;
  if (!b || b.length === 0) return {};
  const werte = b.map((x) => x.betragCent);
  const bringen = z?.bausteineBasis === 'netto' && rechnungsbetrag !== null && rechnungsbetrag >= 0
    && werte.every((w): w is number => w !== null && Number.isSafeInteger(w) && w >= 0)
    && werte.some((w) => (w as number) > 0);
  const brutto = bringen ? verteileOhneRest(rechnungsbetrag as number, werte as number[]) : null;
  return {
    einzelzeilen: b.map((x, i) => ({
      stelle: i + 1,
      wortlaut: x.bezeichnung,
      betrag_cent: x.betragCent,
      ...(brutto ? { betrag_brutto_cent: brutto[i] } : {}),
      leistungszeitraum_von: x.von,
      leistungszeitraum_bis: x.bis,
      fundstelle: x.fundstelle,
    })),
  };
}

/**
 * Die Betraege mehrerer Netto-Zeilen, gebracht auf den Rechnungsbetrag.
 * ADR 0358, Punkt 6. Rein.
 *
 * Nur, wenn die Lesung festhaelt, dass die Zeilen ohne Umsatzsteuer stehen
 * (`positionsbasis: 'netto'`, lib/beleg/pruefung.ts: die Zeilen ergeben genau
 * den Nettobetrag), und der Rechnungsbetrag bekannt ist. Verteilt wird der
 * Rechnungsbetrag im Verhaeltnis der Zeilenbetraege, ohne Rest, ueber
 * `verteileOhneRest` (Regel 1, ADR 0004).
 *
 * Null heisst: jede Zeile bleibt mit ihrem Betrag. So auch, wenn eine Zeile
 * keinen Betrag oder einen negativen traegt (eine Gutschrift auf dem Blatt:
 * ein Verhaeltnis mit negativem Gewicht gibt es nicht), wenn alle Zeilen null
 * sind, und wenn der Rechnungsbetrag negativ ist.
 */
export function nettoAufRechnungsbetrag(g: GepruefterBeleg, kopf: Pick<Belegkopf, 'bruttobetrag_cent'>): number[] | null {
  if (g.positionsbasis !== 'netto' || g.positionen.length < 2) return null;
  // Derselbe Rechnungsbetrag wie bei hoechstens einer Zeile (Punkt 5): der
  // des Blattes, sonst der am Beleg.
  const rechnungsbetrag = g.bruttobetragCent ?? kopf.bruttobetrag_cent;
  if (rechnungsbetrag === null || !Number.isSafeInteger(rechnungsbetrag) || rechnungsbetrag < 0) return null;
  const betraege = g.positionen.map((z) => z.betragCent);
  if (betraege.some((b) => b === null || !Number.isSafeInteger(b))) return null;
  const werte = betraege as number[];
  // Eine Minuszeile wird nur gebracht, wenn sie ein Rabatt oder Nachlass ist
  // (ADR 0402); eine andere, etwa eine Gutschrift, bleibt wie bisher ein Grund,
  // nichts zu bringen (ADR 0358, Punkt 6).
  if (werte.some((b, i) => b < 0 && g.positionen[i].nachlass === undefined)) return null;
  // Eine Minuszeile ist ein Rabatt oder Nachlass (ADR 0402). Ihr Anteil am
  // Rechnungsbetrag ist ihr Betrag im Verhaeltnis zur Summe aller Zeilen,
  // abgeschnitten, mit Minus; die Zeilen ueber null tragen den Rest, ohne
  // Rest verteilt. Zusammen ergeben sie genau den Rechnungsbetrag.
  const netto = werte.reduce((s, b) => s + b, 0);
  if (netto <= 0) return null;
  const jeSatz = nachSteuersatz(werte, g.steuerJeSatz ?? [], rechnungsbetrag);
  if (jeSatz !== null) return jeSatz;
  const minus = werte.map((b) => (b < 0 ? -anteil(rechnungsbetrag, -b, netto) : 0));
  const plus = werte.map((b) => (b > 0 ? b : 0));
  if (plus.every((b) => b === 0)) return null;
  const rest = verteileOhneRest(rechnungsbetrag - minus.reduce((s, b) => s + b, 0), plus);
  return werte.map((b, i) => (b < 0 ? minus[i] : rest[i]));
}

/**
 * Die Zeilen mit der gedruckten Steuer ihres Satzes, oder null (#1639,
 * Nachpruefung vom 2026-11-14). Rein; nur Vergleich und Addition.
 *
 * Gilt nur, wenn die Steuertabelle zwei oder mehr Saetze nennt, jede Zeile
 * genau die Bemessungsgrundlage eines Satzes traegt, jeder Satz genau einer
 * Zeile gehoert und Bemessung plus Steuer zusammen den Rechnungsbetrag
 * ergeben. Am Wasser mit 7 % und am Abwasser ohne Steuer verteilte die
 * Umrechnung die Steuer sonst auf beide (358,71 und 171,87 statt 366,48 und
 * 164,10).
 */
function nachSteuersatz(
  werte: readonly number[],
  saetze: NonNullable<GepruefterBeleg['steuerJeSatz']>,
  rechnungsbetrag: number,
): number[] | null {
  if (saetze.length < 2 || werte.length !== saetze.length) return null;
  if (saetze.some((z) => z.bemessungCent === null || z.steuerCent === null)) return null;
  const voll = saetze as Array<{ bemessungCent: number; steuerCent: number }>;
  if (voll.reduce((s, z) => s + z.bemessungCent + z.steuerCent, 0) !== rechnungsbetrag) return null;
  const frei = new Set(voll.map((_, k) => k));
  const ergebnis: number[] = [];
  for (const w of werte) {
    const passende = [...frei].filter((k) => voll[k].bemessungCent === w);
    if (passende.length !== 1) return null;
    frei.delete(passende[0]);
    ergebnis.push(w + voll[passende[0]].steuerCent);
  }
  return ergebnis;
}

/**
 * Die Einteilung des Blattes an die Vorbelegung, ADR 0319. Rein.
 *
 * `gelesen` steht parallel zu `v.entwurf.positionen`: eine gelesene Zeile je
 * Position, oder keine, wenn nichts gelesen war. Eine Zeile ohne Abschnitt
 * bleibt, wie sie war -- ohne `abschnitt` und ohne `eingeklappt`.
 */
function mitAbschnitten(
  g: GepruefterBeleg,
  kopf: Belegkopf,
  gelesen: readonly GeprueftePosition[],
  v: Belegvorbelegung,
): Belegvorbelegung {
  const angaben = gelesen.map((z) => z.abschnitt ?? null);
  const nichtUmlegbar = lautBlattNichtUmlegbar(angaben, v.entwurf.positionen.map((p) => p.kostenart_code));
  const umlegbar = imUmlegbarenAbschnitt(angaben);

  const positionen = v.entwurf.positionen.map((p, i): PositionEntwurf => {
    if (!nichtUmlegbar[i]) return p;
    const rueckfrage = p.kostenart_code !== null && hatRueckfrage(p.kostenart_code);
    return {
      ...p,
      umlageschluessel: 'nicht_umlagefaehig',
      ...(rueckfrage ? { klaerung_antwort: 'nicht_umlagefaehig' as const } : {}),
    };
  });
  const zeilen = v.zeilen.map((z, i): VorbelegteZeile => {
    const abschnitt = angaben[i];
    return abschnitt ? { ...z, abschnitt, eingeklappt: nichtUmlegbar[i] } : z;
  });

  const gelesenSummen = g.zwischensummen ?? [];
  const pruefzeilen = (betrag: (p: PositionEntwurf) => number | null) => positionen.map((p, i) => ({
    betragCent: betrag(p),
    kostenartCode: p.kostenart_code,
    imUmlegbarenAbschnitt: umlegbar[i] ?? false,
  }));
  // Gegen den Rechnungsbetrag die vorbelegten Betraege; gegen die
  // Zwischensumme des Blattes die gelesenen, wo die Vorbelegung sie
  // umgerechnet hat: das Blatt fuehrt sie netto, wie seine Zeilen (ADR 0358).
  const summen = {
    umlegbar: summenpruefungen(
      pruefzeilen((p) => (p.betrag_gelesen_cent !== undefined ? p.betrag_gelesen_cent : p.betrag_cent)),
      zwischensummeDerUmlegbaren(angaben, gelesenSummen),
      null,
    ).umlegbar,
    gesamt: summenpruefungen(pruefzeilen((p) => p.betrag_cent), null, kopf.bruttobetrag_cent ?? g.bruttobetragCent).gesamt,
  };
  return {
    ...v,
    entwurf: { ...v.entwurf, positionen },
    zeilen,
    zwischensummen: gelesenSummen.map((z) => ({
      bezeichnung: z.bezeichnung, betrag_cent: z.betragCent, fundstelle: z.fundstelle, abschnitt: z.abschnitt,
    })),
    summen,
  };
}

// --- Die Rechnung als Ganzes, ADR 0475 ---------------------------------------
//
// Issues #1600 bis #1603. Was eine Rechnung ueber sich selbst sagt -- ihre
// Ueberschrift, ihre Wohnung, ihr Zahlvermerk --, und welche gelesenen Zeilen
// keine Position werden. Rein, wie alles in dieser Datei.

/**
 * Was die Vorbelegung einer Rechnung ueber das Haus weiss, um eine Wohnung
 * aus der Rechnung zu finden (#1601): seine Einheiten und deren
 * Mietverhaeltnisse mit den Mietern. Ohne ihn wird nichts zugeordnet.
 */
export type Rechnungsbestand = {
  wohnungen: readonly Wohnungszeile[];
  mietverhaeltnisse: readonly MietverhaeltnisMitMietern[];
};

/** Die Lesung ohne die Zeilen, die keine Position werden, und woher jede uebrige stammt. */
type Bereinigt = {
  g: GepruefterBeleg;
  /** Je uebrige Zeile ihre Nummer in der Lesung, ab 1. */
  stellen: number[];
  /** Je gelesene Zeile der Grund, warum sie wegfaellt, oder null. */
  grund: Array<Einzelzeile['wegfall'] | null>;
};

/** Der Kopf, wie `wegfallendeZeilen` ihn braucht. Die Steuertabelle steht nicht in der Pruefung; der Nettobetrag reicht. */
function rechnungskopf(g: GepruefterBeleg): Rechnungskopf {
  return { dokumentart: g.dokumentart, bruttobetragCent: g.bruttobetragCent, nettobetragCent: g.nettobetragCent, steuer: [] };
}

/**
 * Die Lesung ohne Zeilen, die keine Position werden, und ohne Rabattspalte.
 * Rein. ADR 0475.
 *
 * Wirkt auch an einer Lesung, die vor ADR 0475 geprueft und abgelegt ist:
 * dort stehen die Zeilen noch mit, und eine Prozentspalte ist ein
 * negativer Betrag. Faellt eine Zeile weg, gilt die Probe der Zeilensumme
 * neu (`basisDerZeilen`), sonst die der Pruefung.
 */
function bereinigt(g: GepruefterBeleg): Bereinigt {
  // Eine Rabattspalte (#1602, B-R2): ein Satz an einer Zeile, deren Wortlaut
  // keinen Nachlass nennt, und ein Betrag, der nicht gerechnet ist. Der
  // Betrag stand ohne Minus da.
  let geaendert = false;
  const zeilen = g.positionen.map((p) => {
    if (p.nachlass === undefined || p.nachlass.gerechnet || p.nachlass.satzHundertstel === null
      || istEigeneNachlasszeile(p.bezeichnung) || p.betragCent === null || p.betragCent >= 0) return p;
    geaendert = true;
    const { nachlass: _weg, ...ohne } = p;
    return { ...ohne, betragCent: -p.betragCent };
  });
  const neu = wegfallendeZeilen(zeilen, rechnungskopf(g));
  // Eine Zeile ohne eigenen Preis (ADR 0484, Punkt 7) nennt diesen Grund auch
  // an einer Lesung, die ihn noch als Steuerzeile gefuehrt hat.
  const grund = zeilen.map((p, i) => ((p.wegfall === undefined || p.wegfall === 'steuer') && neu[i] === 'ohne_preis' ? neu[i] : p.wegfall ?? neu[i]));
  const stellen = zeilen.flatMap((_, i) => (grund[i] === null ? [i + 1] : []));
  if (!geaendert && stellen.length === zeilen.length) return { g, stellen, grund };

  const neueNummer = new Map(stellen.map((s, k) => [s - 1, k]));
  const uebrig = stellen.map((s) => {
    const p = zeilen[s - 1];
    return p.nachlass === undefined ? p : {
      ...p, nachlass: { ...p.nachlass, auf: p.nachlass.auf.flatMap((j) => (neueNummer.has(j) ? [neueNummer.get(j) as number] : [])) },
    };
  });
  const basis = basisDerZeilen(uebrig.map((p) => p.betragCent), rechnungskopf(g));
  return { g: { ...g, positionen: uebrig, positionsbasis: basis === 'unklar' ? g.positionsbasis : basis }, stellen, grund };
}

/** Die gelesenen Zeilen als Einzelzeilen, mit dem Grund ihres Wegfalls. */
function einzelzeilen(g: GepruefterBeleg, grund: Bereinigt['grund'] = [], brutto: ReadonlyMap<number, number | null> = new Map()): Einzelzeile[] {
  return g.positionen.map((p, i) => ({
    stelle: i + 1,
    wortlaut: p.bezeichnung,
    betrag_cent: p.betragCent,
    ...(brutto.has(i + 1) ? { betrag_brutto_cent: brutto.get(i + 1) ?? null } : {}),
    leistungszeitraum_von: p.von,
    leistungszeitraum_bis: p.bis,
    ...(p.lohnkostenCent !== undefined ? { lohnkosten_cent: p.lohnkostenCent } : {}),
    fundstelle: p.fundstelle,
    ...(p.material === true ? { ersatzteil: true as const } : {}),
    ...((grund[i] ?? p.wegfall) ? { wegfall: (grund[i] ?? p.wegfall) as NonNullable<Einzelzeile['wegfall']> } : {}),
  }));
}

// --- Die Kostenart vom Blatt, ADR 0484 --------------------------------------
//
// Issues #1639, #1642. Woher die Kostenart einer Zeile kommt, die selbst
// keine nennt, in dieser Reihenfolge: der Abschnitt, unter dem sie steht;
// Ueberschrift oder Betreff; die Nachbarzeilen; das Gewerk im Briefkopf ueber
// die kurze Liste; ein bekannter Messdienst als Absender (Punkt 1). Klar ohne
// „pruefen“ wird davon nur eine Kostenart aus Ueberschrift oder Betreff, und
// nur unter den Bedingungen aus Punkt 2. Gedeutet wird ueber Listen
// (lib/beleg/zuordnung.ts); ein Modell deutet nichts.

/** Eine Quelle der Kostenart ausserhalb der Zeile: ihr Code und der Satz dazu, oder klar aus dem Kopf. */
type Kopfquelle = {
  code: string;
  warum: string;
  /** Nur bei Ueberschrift und Betreff, wenn alle Bedingungen aus Punkt 2 erfuellt sind, die die Zeile nicht betreffen. */
  klar?: { quelle: 'ueberschrift' | 'betreff'; wortlaut: string };
};

/** Der Satz zu einem Vorbehalt der Wortliste (ADR 0486). */
function satzZumVorbehalt(kennung: Vorbehaltskennung, bezeichnung: string | null): string {
  if (kennung === 'kostenart_versicherung_ohne_art') return satzZu('kostenart_versicherung_ohne_art', { bezeichnung });
  if (kennung === 'kostenart_haftpflicht_ohne_art') return satzZu('kostenart_haftpflicht_ohne_art', { bezeichnung });
  if (kennung === 'kostenart_strom_ohne_art') return satzZu('kostenart_strom_ohne_art', { bezeichnung });
  if (kennung === 'kostenart_gas_ohne_art') return satzZu('kostenart_gas_ohne_art', { bezeichnung });
  return satzZu('kostenart_elektronikversicherung', {});
}

/**
 * Die Kostenart aus Ueberschrift oder Betreff, eine Stufe (ADR 0484, Punkt 1
 * und 2, Sperre 1 und 2). Rein.
 *
 * - Ein Gewerkwort, oder eine Zeile „Leistungsumfang: …“, ergibt nur ueber
 *   die kurze Liste des Briefkopfs etwas, und nie klar.
 * - Eine Leistung ist klar, wenn die Wortliste genau eine Kostenart ohne
 *   Rueckfrage ergibt, das Wort keinen Vorbehalt traegt und es nicht
 *   zugleich als Gewerk im Briefkopf gelesen ist. Ob die Stelle klar gelesen
 *   ist, misst der Server an der Fundstelle (`mitGemessenerKopfstelle`).
 * - Ergeben Ueberschrift und Betreff verschiedene Kostenarten, gibt es keine,
 *   und beide sind Kandidaten.
 */
export function kostenartAusUeberschriftOderBetreff(g: Pick<GepruefterBeleg, 'ueberschrift' | 'betreff' | 'gewerkBriefkopf' | 'dokumentart'>): {
  art: Kopfquelle | null; kandidaten: string[];
} {
  const gewerk = vergleichsform(g.gewerkBriefkopf?.wortlaut ?? '');
  const aus = (text: Blatttext | undefined, quelle: 'ueberschrift' | 'betreff'): Kopfquelle | null => {
    if (!text) return null;
    const warum = quelle === 'ueberschrift'
      ? satzZu('kostenart_aus_ueberschrift', { ueberschrift: text.wortlaut })
      : satzZu('kostenart_aus_betreff', { betreff: text.wortlaut });
    const d = deuteKostenart(text.wortlaut);
    if (istGewerkwort(text.wortlaut, d.code === null ? undefined : d.wort)) {
      const ausGewerk = kostenartDesGewerks(text.wortlaut);
      return ausGewerk === null ? null : { code: ausGewerk, warum };
    }
    if (d.code === null) return null;
    const klar = !hatRueckfrage(d.code)
      && vorbehaltDerKostenart(d, g.dokumentart) === null
      && !(d.wort !== undefined && gewerk.includes(d.wort));
    return { code: d.code, warum, ...(klar ? { klar: { quelle, wortlaut: text.wortlaut } } : {}) };
  };
  const quellen = [aus(g.ueberschrift, 'ueberschrift'), aus(g.betreff, 'betreff')].filter((q): q is Kopfquelle => q !== null);
  const codes = [...new Set(quellen.map((q) => q.code))];
  if (codes.length === 0) return { art: null, kandidaten: [] };
  if (codes.length > 1) return { art: null, kandidaten: codes.sort() };
  return { art: quellen.find((q) => q.klar !== undefined) ?? quellen[0], kandidaten: [] };
}

const RAUCHWARNMELDER = /rauch(warn)?melder/i;

/**
 * Die Kostenart jeder Zeile vom Blatt (ADR 0484, Punkt 1 bis 4; ADR 0476;
 * ADR 0486, Punkt 4). Rein. Ersetzt ADR 0475, Punkt 2.
 *
 * - Nennt die Zeile ein Wort mit Vorbehalt („Versicherung“ ohne Art), traegt
 *   sie den Satz dazu und „pruefen“, ausser auf einer Hausgeldabrechnung.
 * - Ein Ersatzteil ist Instandhaltung, mit dem Erklaersatz (ADR 0476). Diese
 *   Kostenart gilt nur fuer die Zeile.
 * - Eine Zeile ohne eigene Kostenart bekommt die der ersten Quelle, die eine
 *   ergibt: Abschnitt, Ueberschrift oder Betreff, eine Miete im Kopf mit dem
 *   Geraet der Zeile (`mietartDesGeraets`), Nachbarzeilen, Gewerk im
 *   Briefkopf, bekannter Messdienst.
 * - Eine Zeile mit Verzugskosten (`istVerzug`) traegt immer „pruefen“. Weitergegeben wird nur eine Kostenart,
 *   die eine Zeile selbst nennt. Widersprechen sich Ueberschrift und
 *   Nachbarzeilen, gibt es keine, und beide sind Kandidaten.
 * - Eine Zeile mit eigenen Kandidaten bekommt eine Kostenart nur, wenn eine
 *   dieser Quellen einen der Kandidaten ergibt, und immer mit „pruefen“
 *   (Sperre 4).
 * - Klar ohne „pruefen“ nur aus Ueberschrift oder Betreff
 *   (`kostenartAusUeberschriftOderBetreff`) und nur an einer Zeile, die
 *   keine Nebenzeile ist (Sperre 3). Jede andere Herkunft traegt den Satz,
 *   woher.
 */
function mitKostenartVomBlatt(v: Belegvorbelegung, g: GepruefterBeleg, kopf: Belegkopf): Belegvorbelegung {
  const positionen = [...v.entwurf.positionen];
  const zeilen = [...v.zeilen];
  const lesung = (i: number): GeprueftePosition | undefined => (i < g.positionen.length ? g.positionen[i] : undefined);
  const offen = (i: number) => zeilen[i].nachlass === undefined && zeilen[i].eingeklappt !== true;

  // Was jede Zeile selbst nennt; nur das geht an die Nachbarn (Punkt 1).
  const nennt: Array<string | null> = positionen.map(() => null);
  positionen.forEach((p, i) => {
    if (!offen(i)) return;
    const z = zeilen[i];
    if (lesung(i)?.material === true && p.kostenart_code !== 'instandhaltung') {
      positionen[i] = { ...p, kostenart_code: 'instandhaltung' };
      zeilen[i] = { ...z, warum: satzZu('ersatzteil_nicht_umlegbar', {}), kandidaten: [] };
      return;
    }
    if (p.kostenart_code === null) return;
    nennt[i] = p.kostenart_code;
    const vorbehalt = z.warum === null ? vorbehaltDerKostenart(deuteKostenart(z.wortlaut), g.dokumentart) : null;
    if (vorbehalt !== null) zeilen[i] = { ...z, warum: satzZumVorbehalt(vorbehalt, z.wortlaut) };
    // Verzugskosten nie ohne „pruefen“, auch mit eigenem Wort (Durchsicht vom 2026-11-11).
    else if (z.warum === null && istVerzug(z.wortlaut)) zeilen[i] = { ...z, warum: satzZu('kostenart_verzug', { bezeichnung: z.wortlaut }) };
  });

  const ausKopf = kostenartAusUeberschriftOderBetreff(g);
  const genannt = [...new Set(nennt.filter((c): c is string => c !== null))];
  const nachbar = genannt.length === 1 ? genannt[0] : null;
  const gewerk = g.gewerkBriefkopf ? kostenartDesGewerks(g.gewerkBriefkopf.wortlaut) : null;
  const lieferant = g.lieferant ?? kopf.lieferant;
  const messdienst = g.dokumentart === 'rechnung' && istBekannterMessdienst(lieferant);

  positionen.forEach((p, i) => {
    if (!offen(i) || p.kostenart_code !== null) return;
    const z = zeilen[i];
    const abschnitt = lesung(i)?.abschnitt;
    const ausAbschnitt = abschnitt ? deuteKostenart(abschnitt.wortlaut).code : null;
    // Eine Miete im Kopf und ein Geraet an der Zeile (#1639, Durchsicht vom 2026-11-11).
    const miete = mietartDesGeraets([g.ueberschrift?.wortlaut, g.betreff?.wortlaut], z.wortlaut);
    const mieteAusUeberschrift = miete !== null && mietartDesGeraets([g.ueberschrift?.wortlaut], z.wortlaut) !== null;
    const quellen: Kopfquelle[] = [
      ...(ausAbschnitt !== null && abschnitt ? [{ code: ausAbschnitt, warum: satzZu('kostenart_aus_abschnitt', { abschnitt: abschnitt.wortlaut }) }] : []),
      ...(ausKopf.art ? [ausKopf.art] : []),
      ...(miete !== null ? [{
        code: miete,
        warum: mieteAusUeberschrift
          ? satzZu('kostenart_aus_ueberschrift', { ueberschrift: g.ueberschrift?.wortlaut ?? '' })
          : satzZu('kostenart_aus_betreff', { betreff: g.betreff?.wortlaut ?? null }),
      }] : []),
      // Die Nachbarzeilen nur, wenn die Zeile selbst nichts nennt; eine Zeile
      // ist nicht ihr eigener Nachbar.
      ...(nachbar !== null && nennt[i] === null ? [{ code: nachbar, warum: satzZu('kostenart_aus_nachbarzeilen', {}) }] : []),
      ...(gewerk !== null && g.gewerkBriefkopf ? [{ code: gewerk, warum: satzZu('kostenart_aus_briefkopf', { gewerk: g.gewerkBriefkopf.wortlaut }) }] : []),
      ...(messdienst ? [{ code: 'messdienst', warum: satzZu('kostenart_aus_messdienst', { absender: lieferant }) }] : []),
    ];

    // Sperre 4: zwischen eigenen Kandidaten entscheidet keine Quelle still.
    if (z.kandidaten.length > 0) {
      const q = quellen.find((x) => z.kandidaten.includes(x.code));
      if (q) {
        positionen[i] = { ...p, kostenart_code: q.code };
        zeilen[i] = { ...z, warum: q.warum };
      }
      return;
    }

    // Ueberschrift und Betreff sind uneins, oder der Kopf und die Nachbarzeilen.
    const widerspruch = ausAbschnitt === null
      ? (ausKopf.kandidaten.length > 0 ? ausKopf.kandidaten
        : ausKopf.art !== null && nachbar !== null && nennt[i] === null && nachbar !== ausKopf.art.code ? [ausKopf.art.code, nachbar].sort() : [])
      : [];
    if (widerspruch.length > 0) {
      const namen = widerspruch.map((c) => kostenartImKatalog(c)?.bezeichnung ?? c);
      zeilen[i] = {
        ...z,
        kandidaten: widerspruch,
        warum: satzZu('kostenart_mehrere', {
          bezeichnung: z.wortlaut ?? g.betreff?.wortlaut ?? g.ueberschrift?.wortlaut ?? null,
          kostenarten: `${namen.slice(0, -1).join(', ')} oder ${namen[namen.length - 1]}`,
        }),
      };
      return;
    }

    const q = quellen[0];
    if (q === undefined) return;
    const klar = q.klar !== undefined && !istNebenzeile(z.wortlaut);
    positionen[i] = { ...p, kostenart_code: q.code };
    const ohne: VorbelegteZeile = { ...z };
    delete ohne.kostenart_aus;
    zeilen[i] = klar && q.klar ? { ...ohne, warum: null, kostenart_aus: q.klar } : { ...ohne, warum: q.warum };
  });

  // An einer Instandhaltung der Rauchwarnmelder der Erklaersatz als Hinweis (ADR 0476).
  positionen.forEach((p, i) => {
    if (offen(i) && p.kostenart_code === 'instandhaltung'
      && (RAUCHWARNMELDER.test(zeilen[i].wortlaut ?? '') || RAUCHWARNMELDER.test(g.ueberschrift?.wortlaut ?? ''))) {
      zeilen[i] = { ...zeilen[i], hinweise: [...(zeilen[i].hinweise ?? []), satzZu('rauchwarnmelder_ersatz', {})] };
    }
  });
  return { ...v, entwurf: { ...v.entwurf, positionen }, zeilen };
}

/** Die Woerter eines Textes, getrennt wie ein Name vom Blatt. */
function woerterDes(text: string): string[] {
  return text.split(/[\s.,;:&+/()]+/).filter((w) => /\p{L}/u.test(w));
}

/**
 * Die Einheit, fuer die eine Rechnung oder eine ihrer Zeilen gilt, oder
 * null. Rein. #1601, ADR 0475, Punkt 4; Lasse am 2026-11-09: der Name des
 * Mieters reicht, die Lage muss nicht passen.
 *
 * 1. Steht der Familienname eines Mieters, dessen Mietverhaeltnis im
 *    Zeitraum laeuft, als ganzes Wort im Text, und gehoeren alle so
 *    getroffenen Mietverhaeltnisse zu **einer** Einheit, ist es diese.
 *    Treffen sie zwei Einheiten, keine: derselbe Name in zwei Einheiten ist
 *    eine Frage.
 * 2. Sonst, nur an einer ausdruecklich gelesenen Wohnung (`lage`), die Lage
 *    nach der einen Wohnungsregel, wenn sie sicher ist (ADR 0294).
 */
export function einheitAusDerRechnung(
  texte: ReadonlyArray<{ text: string; lage: boolean }>,
  bestand: Rechnungsbestand,
  zeitraum: { von: string | null; bis: string | null },
): { einheit_id: string; aus: 'name' | 'lage' } | null {
  const laufend = bestand.mietverhaeltnisse.filter((m) => laeuftIm(m, zeitraum));
  for (const { text } of texte) {
    const w = woerterDes(text);
    const steht = (name: string) => {
      for (let i = 0; i < w.length; i += 1) {
        for (let k = 1; k <= 3 && i + k <= w.length; k += 1) if (gleicherName(w.slice(i, i + k).join(' '), name)) return true;
      }
      return false;
    };
    const einheiten = new Set(laufend
      .filter((m) => m.mieter.some((p) => (p.nachname ?? '').trim().length > 1 && steht((p.nachname as string).trim())))
      .map((m) => m.einheit_id));
    if (einheiten.size === 1) return { einheit_id: [...einheiten][0], aus: 'name' };
    if (einheiten.size > 1) return null;
  }
  for (const { text, lage } of texte) {
    if (!lage) continue;
    const e = erkenneWohnung({ bezeichnung: text, etage: null }, bestand.wohnungen, RECHNUNG);
    if (e.antwort === 'sicher' && e.kandidat !== null) return { einheit_id: e.kandidat, aus: 'lage' };
  }
  return null;
}

/** Wie die Rechnung in den Saetzen der Erkennung heisst. */
const RECHNUNG = { zweck: 'zuordnen', wer: 'Die Rechnung', wo: 'Auf der Rechnung' } as const;

/**
 * Der Stempel, den eine Kostenart von sich aus traegt: die Rohrreinigung ist
 * „nicht umlegbar“ beantwortet, mit dem Schluessel `nicht_umlagefaehig`
 * (ADR 0476). Rein. Gilt auch fuer eine Kostenart, die der Vermieter in einer
 * Rueckfrage gewaehlt hat (ADR 0522, Punkt 5). Ohne Stempel kommt `p` selbst
 * zurueck.
 */
export function mitStempelDerKostenart(p: PositionEntwurf): PositionEntwurf {
  if (p.kostenart_code === 'rohrreinigung' && p.umlageschluessel === null) {
    return { ...p, umlageschluessel: 'nicht_umlagefaehig', klaerung_antwort: 'nicht_umlagefaehig' };
  }
  return p;
}

/**
 * Die Vorschlaege, die vom Haus und von der Kostenart abhaengen (ADR 0475,
 * 0476):
 *
 * - Die Rohrreinigung als „nicht umlegbar“ beantwortet, mit dem Schluessel
 *   dazu (Lasse, 2026-11-09: „als nicht umlegbar abstempeln“). Die Frage
 *   bleibt an der Position und laesst sich umstellen.
 * - Was der Katalog nie umlagefaehig fuehrt, mit dem Standardschluessel der
 *   Kostenart, heute „nicht umlagefaehig“ (ADR 0495, Punkt 1; vorher nur die
 *   Nutzerwechselgebuehr, ADR 0486, Punkt 6). Eine Wohnung bekommt sie nie.
 * - Sonst, wo kein Schluessel steht, die Direktzuordnung an die Einheit aus
 *   der Rechnung (`einheitAusDerRechnung`): die Wohnung der Zeile, die der
 *   ganzen Rechnung, und bei einer Lesung von vor ADR 0475 der Abschnitt und
 *   der Ausschnitt der Zeile, dort nur ueber den Namen.
 */
function mitBestand(v: Belegvorbelegung, g: GepruefterBeleg, bestand: Rechnungsbestand | null, rechnungsdatum: string | null): Belegvorbelegung {
  const zeilen = [...v.zeilen];
  const parallel = v.zeilen.length === g.positionen.length;
  const positionen = v.entwurf.positionen.map((p, i): PositionEntwurf => {
    const gestempelt = mitStempelDerKostenart(p);
    if (gestempelt !== p) return gestempelt;
    // Was der Katalog nie umlagefaehig fuehrt, traegt seinen Standardschluessel
    // und geht nie direkt auf eine Wohnung (ADR 0495, Punkt 1; Lasse,
    // 2026-11-10). Bis dahin nur die Nutzerwechselgebuehr (ADR 0486, Punkt 6);
    // eine Reparatur mit dem Namen des Mieters ging direkt auf seine Wohnung.
    const nie = nieUmlagefaehigerSchluessel(p.kostenart_code);
    if (nie !== null && p.umlageschluessel === null) return { ...p, umlageschluessel: nie, einheit_id: null };
    if (bestand === null || p.umlageschluessel !== null || p.einheit_id !== null || zeilen[i].nachlass !== undefined) return p;
    // Ohne Kostenart keine Wohnung: ob die Zeile umgelegt wird, ist noch offen,
    // und eine Direktzuordnung staende als „trifft diese Wohnung“ da
    // (Durchsicht 1 zu A3, Befund 5). Der Hinweis auf die Wohnung entfaellt mit.
    if (p.kostenart_code === null) return p;
    const z = parallel ? g.positionen[i] : undefined;
    const texte = [
      ...(z?.wohnung ? [{ text: z.wohnung.wortlaut, lage: true }] : []),
      ...(g.wohnung ? [{ text: g.wohnung.wortlaut, lage: true }] : []),
      ...(z?.abschnitt ? [{ text: z.abschnitt.wortlaut, lage: false }] : []),
      ...(z?.fundstelle ? [{ text: z.fundstelle, lage: false }] : []),
    ];
    // Gezaehlt werden die Mietverhaeltnisse, die am Leistungstag laufen, ohne
    // ihn am Rechnungsdatum: ein beendetes desselben Mieters in einer anderen
    // Einheit (Umzug im Haus) zaehlt nicht mit.
    const zeitraum = p.leistungszeitraum_von !== null || p.leistungszeitraum_bis !== null
      ? { von: p.leistungszeitraum_von, bis: p.leistungszeitraum_bis }
      : { von: rechnungsdatum, bis: rechnungsdatum };
    const e = einheitAusDerRechnung(texte, bestand, zeitraum);
    if (e === null) return p;
    zeilen[i] = { ...zeilen[i], einheit_aus: e.aus };
    return { ...p, umlageschluessel: 'direktzuordnung', einheit_id: e.einheit_id };
  });
  return { ...v, entwurf: { ...v.entwurf, positionen }, zeilen };
}

/**
 * Eine Handwerkerrechnung mit einem Gewerk als **eine** Position (#1600,
 * ADR 0475, Punkt 3; Lasse, 2026-11-09, Frage 11). Rein.
 *
 * Nur an einer Rechnung der Art `rechnung` mit mindestens zwei Positionen,
 * und nur, wenn
 * - keine Zeile einen Abschnitt, einen Rabatt oder mehrere moegliche
 *   Kostenarten traegt,
 * - keine Zeile Verzugskosten nennt (`istVerzug`): sie bleibt eine eigene
 *   Position mit „pruefen“ (Durchsicht 2 vom 2026-11-11),
 * - **jede** Position eine Kostenart traegt und alle dieselbe, gleich woher
 *   (ADR 0484, Punkt 6, ersetzt „eine ohne nimmt die der anderen“): nie
 *   entsteht eine zusammengefasste Position ohne Kostenart,
 * - alle dieselbe Einheit tragen oder keine: Zeilen fuer verschiedene
 *   Wohnungen bleiben getrennt, wie beim Schornsteinfeger,
 * - hoechstens eine Zeile eigene Lohnkosten vom Dokument nennt: druckt das
 *   Dokument den Lohn je Zeile, bleibt die Aufteilung stehen (Testfall der
 *   Rauchwarnmelder, zwei Positionen).
 *
 * Die Position traegt den Rechnungsbetrag, den Zeitraum vom ersten bis zum
 * letzten Tag und die Lohnkosten der ganzen Rechnung; die Zeilen stehen in
 * `einzelzeilen`, auch die weggefallenen.
 */
function zusammengefasst(
  v: Belegvorbelegung, rein: Bereinigt, g: GepruefterBeleg, kopf: Belegkopf,
): { v: Belegvorbelegung; zusammengefasst: boolean } {
  const ps = v.entwurf.positionen;
  const zs = v.zeilen;
  const nein = { v, zusammengefasst: false };
  if (g.dokumentart !== 'rechnung' || ps.length < 2 || zs.length !== rein.g.positionen.length) return nein;
  if (zs.some((z) => z.abschnitt !== undefined || z.nachlass !== undefined || z.kandidaten.length > 0)) return nein;
  // Verzugskosten bleiben eine eigene Position mit „pruefen“ (Durchsicht 2).
  if (zs.some((z) => istVerzug(z.wortlaut))) return nein;
  if (!gleicheArt(ps)) return nein;
  if (rein.g.positionen.filter((p) => p.lohnkostenCent !== undefined).length > 1) return nein;

  const rechnungsbetrag = g.bruttobetragCent ?? kopf.bruttobetrag_cent;
  const betraege = ps.map((p) => p.betrag_cent);
  const summe = betraege.every((b) => b !== null) ? (betraege as number[]).reduce((a, b) => a + b, 0) : null;
  const lohnZeile = rein.g.positionen.find((p) => p.lohnkostenCent !== undefined)?.lohnkostenCent;
  // Die Betraege mit Umsatzsteuer je Zeile, wo die Vorbelegung sie gebracht hat.
  const brutto = new Map(ps.flatMap((p, i) => (p.betrag_gelesen_cent !== undefined ? [[rein.stellen[i], p.betrag_cent] as const] : [])));
  const kopfzeile = g.ueberschrift ?? g.betreff ?? null;
  const lohn = (eine: PositionEntwurf) => lohnkostenJePosition([lohnZeile], g.lohnkostenGesamtCent, [eine])[0];
  const { position, zeile } = alsEinePosition(ps, zs, rechnungsbetrag ?? summe, lohn, {
    wortlaut: kopfzeile?.wortlaut ?? zs[0].wortlaut,
    fundstelle: kopfzeile?.fundstelle ?? zs[0].fundstelle,
    betrag_aus: rechnungsbetrag !== null ? 'rechnungsbetrag' : 'zeile',
    ...(rein.stellen[0] !== 1 ? { stelle: rein.stellen[0] } : {}),
    einzelzeilen: einzelzeilen(g, rein.grund, brutto),
  });
  const pruefzeile = [{ betragCent: position.betrag_cent, kostenartCode: position.kostenart_code, imUmlegbarenAbschnitt: false }];
  return {
    v: {
      ...v,
      entwurf: { ...v.entwurf, positionen: [position] },
      zeilen: [zeile],
      summen: summenpruefungen(pruefzeile, null, kopf.bruttobetrag_cent ?? g.bruttobetragCent),
    },
    zusammengefasst: true,
  };
}

/** Ob alle Positionen eine Kostenart tragen, dieselbe, und dieselbe Einheit und denselben Schluessel. */
function gleicheArt(ps: readonly PositionEntwurf[]): boolean {
  if (ps.length === 0 || ps.some((p) => p.kostenart_code === null)) return false;
  return new Set(ps.map((p) => p.kostenart_code)).size === 1
    && new Set(ps.map((p) => p.einheit_id)).size === 1
    && new Set(ps.map((p) => p.umlageschluessel)).size === 1;
}

/**
 * Positionen derselben Kostenart als eine, mit Betrag, Zeitraum vom ersten bis
 * zum letzten Tag, Lohn und der Zeile zum Zeigen. Rein. Gebraucht von
 * `zusammengefasst` und `inSummenabschnitten`.
 *
 * `warum` ist nur leer, wenn **jede** Zeile fuer sich klar ist: sie nennt
 * die Kostenart selbst, ohne Vorbehalt, oder hat sie klar aus Ueberschrift
 * oder Betreff (dann mit `kostenart_aus`, gemessen wird die Stelle). Sonst
 * der Satz der ersten Zeile, deren Kostenart abgeleitet ist -- Nachbarzeilen,
 * Kopf an einer Nebenzeile, Vorbehalt, Ersatzteil. Das Zusammenfassen macht
 * aus einem Vorschlag an einer Zeile einen ueber den ganzen Betrag; es darf
 * kein „pruefen“ loeschen (Durchsicht vom 2026-11-11 zu ADR 0484, Punkt 6).
 */
function alsEinePosition(
  ps: readonly PositionEntwurf[],
  zs: readonly VorbelegteZeile[],
  betrag: number | null,
  /** Die Lohnkosten der einen Position, gemessen an ihr selbst (`lohnkostenJePosition`). */
  lohnVon: (eine: PositionEntwurf) => number | null,
  kopf: Pick<VorbelegteZeile, 'wortlaut' | 'fundstelle' | 'betrag_aus' | 'stelle' | 'summe' | 'einzelzeilen'>,
): { position: PositionEntwurf; zeile: VorbelegteZeile } {
  const tage = (feld: 'leistungszeitraum_von' | 'leistungszeitraum_bis') => ps.map((p) => p[feld]).filter((d): d is string => d !== null).sort();
  const ohneLohn: PositionEntwurf = {
    ...ps[0], betrag_cent: betrag,
    leistungszeitraum_von: tage('leistungszeitraum_von')[0] ?? null,
    leistungszeitraum_bis: tage('leistungszeitraum_bis').at(-1) ?? null,
  };
  delete ohneLohn.betrag_gelesen_cent;
  delete ohneLohn.lohnkosten_cent;
  const lohn = lohnVon(ohneLohn);
  const position: PositionEntwurf = lohn === null ? ohneLohn : { ...ohneLohn, lohnkosten_cent: lohn };
  const klar = (z: VorbelegteZeile) => z.warum === null && z.kandidaten.length === 0;
  const alleKlar = zs.length > 0 && zs.every(klar);
  const ausKopf = zs.find((z) => klar(z) && z.kostenart_aus !== undefined)?.kostenart_aus;
  const einheitAus = zs.find((z) => z.einheit_aus)?.einheit_aus;
  // Was das Vorjahr sagt, von der Zeile, deren Satz gilt (ADR 0525).
  const vorjahr = alleKlar ? zs.find((z) => z.kostenart_vorjahr?.klar === true)?.kostenart_vorjahr
    : zs.find((z) => !klar(z))?.kostenart_vorjahr;
  const hinweise = [...new Set(zs.flatMap((z) => z.hinweise ?? []))];
  const zeile: VorbelegteZeile = {
    ...kopf,
    warum: alleKlar ? null : zs.find((z) => !klar(z))?.warum ?? null,
    kandidaten: [],
    ...(alleKlar && ausKopf !== undefined ? { kostenart_aus: ausKopf } : {}),
    ...(einheitAus ? { einheit_aus: einheitAus } : {}),
    ...(vorjahr !== undefined ? { kostenart_vorjahr: vorjahr } : {}),
    ...(hinweise.length > 0 ? { hinweise } : {}),
  };
  return { position, zeile };
}

/** Eine Summenzeile, die einen Abschnitt des Blattes schliesst: „Summe (… umgelegt)“ (ADR 0484, Punkt 5). */
const SUMME_UMGELEGT = /^summe\s*\(.*umgelegt.*\)\s*$/i;
/** Eine Steuerzeile unter den Zwischensummen, die vor ihrer Summe steht. */
const STEUERZEILE = /mehrwertsteuer|mwst|umsatzsteuer|(^|\s)ust\b/i;

/**
 * Die Abschnitte einer Rechnung, die ihre Zeilen selbst in Summen teilt
 * (ADR 0484, Punkt 5; #1642), je Abschnitt eine Position, oder null. Rein.
 *
 * Eine Zwischensumme der Form „Summe (… umgelegt)“ schliesst einen Abschnitt:
 * die Zeilen darueber bis zur vorigen gehoeren zu ihm. Welche Zeilen das
 * sind, sagt die Lesung nicht; sie folgt aus den Betraegen, in der
 * Reihenfolge des Blattes: die Zeilen eines Abschnitts ergeben zusammen
 * seine Summe, oder seine Summe ohne die Steuerzeile direkt davor. Geht das
 * nicht auf den Cent auf, gibt es keine Abschnitte.
 *
 * Je Abschnitt eine Position mit dem Betrag der Summe und den Zeilen zum
 * Aufklappen, nur wenn jede seiner Zeilen dieselbe Kostenart traegt (Punkt
 * 6). Sonst null, und die Rechnung geht den gewohnten Weg. Nur an einer
 * Rechnung mit mindestens zwei solchen Summen.
 */
function inSummenabschnitten(
  v: Belegvorbelegung, rein: Bereinigt, g: GepruefterBeleg, kopf: Belegkopf,
): { v: Belegvorbelegung; zusammengefasst: boolean } | null {
  const summen = g.zwischensummen ?? [];
  const enden = summen.flatMap((z, k) => (SUMME_UMGELEGT.test((z.bezeichnung ?? '').trim()) ? [k] : []));
  const ps = v.entwurf.positionen;
  const zs = v.zeilen;
  if (enden.length < 2 || ps.length !== rein.g.positionen.length || zs.some((z) => z.nachlass !== undefined)) return null;
  const abschnitte = zeilenJeSumme(ps.map((p) => p.betrag_gelesen_cent ?? p.betrag_cent), summen, enden);
  if (abschnitte === null) return null;
  if (abschnitte.some((a) => !gleicheArt(a.map((i) => ps[i])) || a.some((i) => zs[i].kandidaten.length > 0 || istVerzug(zs[i].wortlaut)))) return null;

  const alle = einzelzeilen(g, rein.grund);
  const gebaut = abschnitte.map((a, k) => {
    const summe = summen[enden[k]];
    const lohnZeilen = a.map((i) => rein.g.positionen[i].lohnkostenCent).filter((l): l is number => l !== undefined);
    const lohn = (eine: PositionEntwurf) => (lohnZeilen.length === 1 ? lohnkostenJePosition([lohnZeilen[0]], undefined, [eine])[0] : null);
    return alsEinePosition(a.map((i) => ps[i]), a.map((i) => zs[i]), summe.betragCent, lohn, {
      wortlaut: summe.bezeichnung,
      fundstelle: summe.fundstelle,
      betrag_aus: 'zeile',
      // Die Nummer der gelesenen Liste, wie die Fundstelle sie fuehrt; an
      // einer aelteren Lesung, die sie nicht traegt, die Stelle in der Pruefung.
      summe: summe.nummer ?? enden[k] + 1,
      ...(rein.stellen[a[0]] !== k + 1 ? { stelle: rein.stellen[a[0]] } : {}),
      einzelzeilen: a.map((i) => alle[rein.stellen[i] - 1]),
    });
  });
  const positionen = gebaut.map((b) => b.position);
  return {
    v: {
      ...v,
      entwurf: { ...v.entwurf, positionen },
      zeilen: gebaut.map((b) => b.zeile),
      summen: summenpruefungen(
        positionen.map((p) => ({ betragCent: p.betrag_cent, kostenartCode: p.kostenart_code, imUmlegbarenAbschnitt: false })),
        null, kopf.bruttobetrag_cent ?? g.bruttobetragCent,
      ),
    },
    zusammengefasst: false,
  };
}

/**
 * Welche Zeilen zu welcher Summe gehoeren, in der Reihenfolge des Blattes,
 * oder null. Rein, nur Addition und Subtraktion ganzer Cent (Regel 1).
 * `enden` sind die Nummern der Summen in `summen`, die einen Abschnitt
 * schliessen. Eine Zeile ohne Betrag, ein Abschnitt ohne Zeile oder Zeilen
 * nach der letzten Summe: null.
 */
export function zeilenJeSumme(
  betraege: readonly (number | null)[],
  summen: readonly Pick<GepruefteZwischensumme, 'bezeichnung' | 'betragCent'>[],
  enden: readonly number[],
): number[][] | null {
  if (betraege.some((b) => b === null)) return null;
  const abschnitte: number[][] = [];
  let i = 0;
  for (const k of enden) {
    const brutto = summen[k].betragCent;
    const davor = k > 0 && STEUERZEILE.test(summen[k - 1].bezeichnung ?? '') ? summen[k - 1].betragCent : null;
    const ziele = davor === null ? [brutto] : [brutto, brutto - davor];
    const meine: number[] = [];
    let summe = 0;
    while (i < betraege.length && !(meine.length > 0 && ziele.includes(summe))) {
      summe += betraege[i] as number;
      meine.push(i);
      i += 1;
    }
    if (meine.length === 0 || !ziele.includes(summe)) return null;
    abschnitte.push(meine);
  }
  return i === betraege.length ? abschnitte : null;
}

/**
 * Der gezahlte Betrag laut Zahlvermerk als Kosten (#1602, ADR 0475, Punkt
 * 6; Lasse, 2026-11-09). Rein.
 *
 * Nur, wenn er unter dem Rechnungsbetrag liegt -- nach Skonto -- und jede
 * Position einen Betrag ueber null traegt. Dann tragen die Positionen
 * zusammen den gezahlten Betrag, im Verhaeltnis ihrer Betraege, ohne Rest
 * (Regel 1). Der Rechnungsbetrag am Kopf bleibt; das Zahlungsdatum kommt
 * aus dem Vermerk, wenn keines steht. Jede so gesetzte Position traegt
 * "pruefen". Welcher Betrag die Kosten sind, ist rechtlich nicht geprueft.
 */
function mitGezahltem(v: Belegvorbelegung, g: GepruefterBeleg, kopf: Belegkopf): Belegvorbelegung {
  const gezahlt = g.gezahlt;
  const rechnungsbetrag = g.bruttobetragCent ?? kopf.bruttobetrag_cent;
  if (!gezahlt || rechnungsbetrag === null || gezahlt.betragCent >= rechnungsbetrag) return v;
  const betraege = v.entwurf.positionen.map((p) => p.betrag_cent);
  if (betraege.length === 0 || betraege.some((b) => b === null || b <= 0)) return v;
  const neu = verteileOhneRest(gezahlt.betragCent, betraege as number[]);
  return {
    ...v,
    entwurf: {
      ...v.entwurf,
      zahlungsdatum: v.entwurf.zahlungsdatum ?? gezahlt.datum,
      positionen: v.entwurf.positionen.map((p, i) => ({ ...p, betrag_cent: neu[i] })),
    },
    zeilen: v.zeilen.map((z) => ({ ...z, betrag_aus: 'gezahlt' as const })),
    gezahlt: { betrag_cent: gezahlt.betragCent, datum: gezahlt.datum, rechnungsbetrag_cent: rechnungsbetrag, fundstelle: gezahlt.fundstelle },
  };
}

// --- Die Messdienstabrechnung (ADR 0301) -------------------------------------

type BetragJeWohnung = PositionEntwurf['betraege_je_einheit'][number];

/**
 * Die Bezeichnung, die mit einem Betrag je Wohnung zur Bestaetigung geht,
 * wenn sie eine Nummer des Messdienstes traegt: aus ihr entsteht beim
 * Bestaetigen die Nummer an der Wohnung (ADR 0340, Punkt 2). Ohne Nummer
 * keine, und ebenso, wenn die zusammengezaehlten Zeilen verschiedene Nummern
 * tragen: welche gilt, ist dann nicht sicher.
 */
function mitBezeichnung(zs: readonly Paketzeile[]): { bezeichnung?: string } {
  const mitNummer = zs.filter((z) => messdienstnummerAus(z.einheit) !== null);
  if (mitNummer.length === 0 || new Set(mitNummer.map((z) => messdienstnummerAus(z.einheit))).size > 1) return {};
  return { bezeichnung: mitNummer[0].einheit };
}

/**
 * Woher ein Betrag je Wohnung kommt: die Lesung und die Schluessel seiner
 * Zeilen darin (`einheitsbetrag.<n>`) und, bei einer einzigen Zeile, deren
 * Ausschnitt. Issue #1177. Ohne Lesung, oder fehlt einer Zeile die Nummer,
 * bleibt beides weg: lieber keine Stelle als eine unvollstaendige.
 */
function mitQuellen(zs: readonly Paketzeile[], lesung: string | null): { quellen?: Quellen; fundstelle?: string | null } {
  if (lesung === null || zs.length === 0 || zs.some((z) => z.nummer === undefined)) return {};
  return {
    quellen: { lesung, zeilen: zs.map((z) => `einheitsbetrag.${z.nummer}`) },
    fundstelle: zs.length === 1 ? zs[0].fundstelle : null,
  };
}

/**
 * Was die Vorbelegung ueber die Mieter des Hauses und das Blatt weiss, um die
 * Wohnung auch ohne passende Bezeichnung zu finden. ADR 0324.
 *
 * - `mietverhaeltnisse`: die des Hauses, mit ihren Mietern.
 * - `einzelblatt`: das Blatt nennt die Betraege eines einzigen Nutzers.
 * - `nutzer`: die Personen, an die es geht (Adressfeld, Kopfzeile).
 */
export type Messdienstbestand = {
  mietverhaeltnisse: readonly MietverhaeltnisMitMietern[];
  einzelblatt: boolean;
  nutzer: readonly NameVomBlatt[];
};

/** Wie die Messdienstabrechnung in den Saetzen der Erkennung heisst. */
const MESSDIENST = { zweck: 'zuordnen', wer: 'Die Messdienstabrechnung', wo: 'Auf der Messdienstabrechnung' } as const;

/**
 * Der Schluessel der Zeile der Gesamtkosten, an der die Summe einer Kostenart
 * auf dem Blatt steht, etwa `gesamtkosten.2`. ADR 0447. Rein.
 *
 * Die Zeile ist die, gegen die die Summenprobe in `pruefeMessdienst` die
 * Kostenart prueft: die erste mit demselben Wortlaut, ohne Ruecksicht auf
 * Gross- und Kleinschreibung, gedeutet wird nicht (ADR 0015). Sie gilt nur,
 * wenn ihr Betrag auf den Cent der Summe gleicht. Sonst steht die Summe
 * nirgends, und es gibt keinen Rahmen statt eines falschen: null.
 */
export function gesamtkostenzeile(
  wortlaut: string,
  betragCent: number,
  gesamtkosten: readonly Pick<RohGesamtkosten, 'kostenart_text' | 'betrag'>[],
): string | null {
  const art = wortlaut.trim().toLowerCase();
  const i = gesamtkosten.findIndex((g) => (g.kostenart_text ?? '').trim().toLowerCase() === art);
  if (i < 0 || betragVomBlattZuCent(gesamtkosten[i].betrag) !== betragCent) return null;
  return `gesamtkosten.${i + 1}`;
}

/**
 * Die Vorbelegung aus einer gelesenen Messdienstabrechnung. Rein.
 *
 * - Je Kostenart des Blattes eine Position, in der Reihenfolge des Blattes,
 *   mit dem Schluessel `externe_abrechnung`: Betraege je Wohnung gibt es nur
 *   mit ihm (ADR 0254, Punkt 2a). Die Kostenart aus der Wortliste.
 * - Der Betrag ist die Summe **aller** Zeilen dieser Kostenart, auch der
 *   offenen. So geht die Rechnung nicht auf, solange eine offen ist, statt
 *   dass ihr Betrag still beim Vermieter landet (Punkt 5).
 * - Die Wohnung einer Zeile aus der einen Wohnungsregel (`erkenneWohnung`,
 *   ADR 0294, Issue #740). Ist sie nicht sicher, findet sie seit ADR 0324 der
 *   Name des Nutzers, wenn er zu den Mietverhaeltnissen genau einer Wohnung
 *   passt, und auf einem Einzelblatt die einzige vermietete Wohnung. Zeigen
 *   Bezeichnung und Name auf verschiedene Wohnungen, bleibt die Zeile offen,
 *   mit einem Hinweis. Sonst bleibt sie offen (Punkt 3). Woran sie
 *   zugeordnet ist, steht in `zugeordnet` und wird nicht gezeigt.
 * - Mehrere Zeilen derselben Wohnung bleiben je Nutzungszeitraum getrennt.
 *   Fehlt einer der Zeitraeume, werden sie zusammengezaehlt, und ein Hinweis
 *   sagt es (Punkt 4). Zwei Zeilen mit demselben Zeitraum gehoeren zu
 *   demselben Nutzer und werden zusammengezaehlt.
 * - Jeder Betrag je Wohnung nennt seit Issue #1177 die Lesung und seine
 *   Zeilen darin (`quellen`, `einheitsbetrag.<n>`) und bei einer einzigen Zeile
 *   deren Ausschnitt (`fundstelle`), wie eine offene Zeile. Den Lesezustand
 *   setzt der Server dazu, weil er die Fundstellen braucht.
 * - Seit ADR 0403 die Lohnkosten nach § 35a, die das Blatt je Wohnung druckt
 *   (`lohnzeilen`, Promess), je Zeile ein Eintrag in `lohnkosten_messdienst`,
 *   wie gedruckt. Die Wohnung findet dieselbe Regel wie oben; steht dieselbe
 *   Bezeichnung mit demselben Namen bei den Betraegen, gilt deren Wohnung.
 *   Eine Zeile, deren Wohnung nicht sicher ist, bleibt ohne `einheit_id`.
 *   Ohne Block fehlt das Feld (Minol).
 *
 * Null ohne eine einzige brauchbare Zeile.
 */
export function messdienstvorbelegungAus(
  zeilen: readonly Paketzeile[],
  kopf: Belegkopf,
  zeitraum: { von: string | null; bis: string | null },
  wohnungen: readonly Wohnungszeile[],
  bestand: Messdienstbestand | null = null,
  /** Die Kennung der Lesung, an die die Quellen gebunden werden (Issue #1177). Ohne sie keine Quellen. */
  lesung: string | null = null,
  /** Die Lohnkosten nach § 35a je Wohnung vom Blatt (ADR 0403, `lohnzeilenAus`). */
  lohnzeilen: readonly Lohnzeile[] = [],
  /** Die Gesamtkosten vom Blatt, fuer den Rahmen an der Position (ADR 0447). */
  gesamtkosten: readonly Pick<RohGesamtkosten, 'kostenart_text' | 'betrag'>[] = [],
): Belegvorbelegung | null {
  if (zeilen.length === 0) return null;
  const bezeichnungVon = new Map(wohnungen.map((w) => [w.id, w.bezeichnung]));

  // Je Bezeichnung und Name einmal entschieden: dieselbe Wohnung steht bei
  // jeder Kostenart wieder da. Der Name gehoert zum Schluessel, weil dieselbe
  // Lage bei einem Mieterwechsel zwei Nutzer traegt.
  type Zeilenkopf = Pick<Paketzeile, 'einheit' | 'nutzer' | 'nutzungVon' | 'nutzungBis'>;
  const schluessel = (z: Zeilenkopf) => `${z.einheit}\u0000${z.nutzer ?? ''}`;
  const wohnungZu = new Map<string, string | null>();
  const grundZu = new Map<string, Zuordnungsgrund>();
  const widerspruch = new Map<string, string>();
  // Ein Einzelblatt ist ein Blatt fuer eine Lage; nennen seine Zeilen
  // verschiedene, gilt die Regel aus ADR 0324, Punkt 6 nicht.
  const eineLage = zeilen.every((z) => dieselbeLageGelesen(z.einheit, zeilen[0].einheit));
  const einzelblatt = bestand !== null && bestand.einzelblatt && eineLage
    ? einzigeVermietete(bestand.mietverhaeltnisse, wohnungen, zeitraum) : null;
  const entscheide = (z: Zeilenkopf) => {
    const k = schluessel(z);
    if (wohnungZu.has(k)) return;
    // Die eine Regel fuer die Wohnung (ADR 0294, Issue #740), zum Zuordnen:
    // vorbelegt wird nur, was sie sicher erkennt.
    const erkannt = erkenneWohnung({ bezeichnung: z.einheit, etage: null }, wohnungen, MESSDIENST);
    // Der Name der Zeile, auf einem Einzelblatt sonst die Personen, an die es
    // geht. Auf einem Paket fuer alle gehoeren die nicht zu jeder Zeile.
    const namen: NameVomBlatt[] = z.nutzer !== undefined ? [z.nutzer]
      : bestand !== null && bestand.einzelblatt ? [...bestand.nutzer] : [];
    const zeitraumDerZeile = z.nutzungVon !== null ? { von: z.nutzungVon, bis: z.nutzungBis } : zeitraum;
    const ueberName = bestand === null || namen.length === 0 ? null
      : wohnungUeberNamen(namen, bestand.mietverhaeltnisse, zeitraumDerZeile);
    const name = ueberName !== null && bezeichnungVon.has(ueberName.einheit_id) ? ueberName.einheit_id : null;
    // Ist ein Name gelesen und passt er zu keinem Mieter im Haus, gilt die
    // Regel des Einzelblattes nicht: das Blatt kann an den Eigentuemer gehen,
    // der eine Wohnung selbst bewohnt (Durchsicht vom 2026-10-07).
    const fremderName = bestand !== null && namen.length > 0
      && !trifftEinenMieter(namen, bestand.mietverhaeltnisse, zeitraumDerZeile);
    const zu = ordneWohnungZu(
      erkannt, name, fremderName ? null : einzelblatt,
      (id) => lageWiderspricht(z.einheit, wohnungen.find((w) => w.id === id)),
    );
    wohnungZu.set(k, zu.einheit_id);
    if (zu.einheit_id !== null) grundZu.set(k, zu.grund);
    else if (zu.widerspruch !== null) {
      widerspruch.set(k, zu.widerspruch.bezeichnung !== null
        ? `„${z.einheit}“ passt zur Einheit „${bezeichnungVon.get(zu.widerspruch.bezeichnung) ?? ''}“, `
          + `der Name auf dem Blatt zu einem Mietverhältnis der Einheit „${bezeichnungVon.get(zu.widerspruch.name) ?? ''}“. `
          + 'Welche gilt, ist nicht sicher; die Zeile bleibt offen.'
        : `Der Name auf dem Blatt passt zu einem Mietverhältnis der Einheit „${bezeichnungVon.get(zu.widerspruch.name) ?? ''}“, `
          + `die Lage „${z.einheit}“ widerspricht ihr. Welche gilt, ist nicht sicher; die Zeile bleibt offen.`);
    } else if (fremderName && einzelblatt !== null) {
      widerspruch.set(k, 'Der Name auf dem Blatt passt zu keinem Mietverhältnis im Objekt. '
        + 'Zu welcher Einheit die Zeile gehört, ist nicht sicher; sie bleibt offen.');
    }
  };
  for (const z of zeilen) entscheide(z);

  // Zwei Nutzer mit verschiedener Lage bei derselben Einheit ("EG links" und
  // "EG rechts" bei der einzigen Einheit "EG"): dann ist keiner sicher, beide
  // bleiben offen, und ein Hinweis sagt es. Sonst wuerden ihre Betraege still
  // zusammengezaehlt (Durchsicht zu #740). Dieselbe Lage mit anderer
  // Nutzernummer ("5-DG rechts", "7-DG rechts") ist ein Mieterwechsel und
  // bleibt je Zeitraum getrennt wie bisher.
  // Zeilen, die der Name zuordnet, sind davon ausgenommen: zwei Namen bei
  // derselben Einheit sind zwei Mieter dieser Einheit (ADR 0324).
  const strittig = new Map<string, string>(widerspruch);
  const bezeichnungZu = new Map(zeilen.map((z) => [schluessel(z), z.einheit]));
  const jeEinheit = new Map<string, string[]>();
  for (const [k, id] of wohnungZu) {
    if (id !== null && grundZu.get(k) !== 'name') jeEinheit.set(id, [...(jeEinheit.get(id) ?? []), k]);
  }
  for (const [id, ks] of jeEinheit) {
    const namen = [...new Set(ks.map((k) => bezeichnungZu.get(k) ?? ''))];
    if (namen.every((n) => dieselbeLageGelesen(n, namen[0]))) continue;
    const satz = `${namen.map((n) => `„${n}“`).join(' und ')} passen ${namen.length === 2 ? 'beide' : 'alle'} zur Einheit „${bezeichnungVon.get(id) ?? ''}“. `
      + 'Welche Zeile zu ihr gehört, ist nicht sicher; sie bleiben offen.';
    for (const k of ks) {
      wohnungZu.set(k, null);
      grundZu.delete(k);
      strittig.set(k, satz);
    }
  }

  // Die Wohnungen der Lohnkosten (ADR 0403) erst jetzt: dieselbe Regel, aber
  // ohne Einfluss auf die Betraege darueber. Eine Bezeichnung, die schon bei
  // den Betraegen steht, behaelt deren Entscheidung.
  for (const z of lohnzeilen) entscheide(z);

  // Je Kostenart ohne Ruecksicht auf Gross- und Kleinschreibung, wie die
  // Probe in pruefung.ts: "Heizkosten" und "heizkosten" sind eine.
  const art = (z: Paketzeile) => z.kostenart.toLowerCase();
  const arten = [...new Map(zeilen.map((z) => [art(z), z.kostenart])).entries()];
  const positionen: PositionEntwurf[] = [];
  const herkunft: VorbelegteZeile[] = [];

  for (const [schluesselArt, wortlaut] of arten) {
    const eigene = zeilen.filter((z) => art(z) === schluesselArt);
    const jeWohnung = new Map<string, Paketzeile[]>();
    const offen: NonNullable<VorbelegteZeile['offen']> = [];
    const zugeordnet: NonNullable<VorbelegteZeile['zugeordnet']> = [];
    for (const z of eigene) {
      const id = wohnungZu.get(schluessel(z)) ?? null;
      const grund = grundZu.get(schluessel(z));
      if (id !== null && grund !== undefined
        && !zugeordnet.some((x) => x.bezeichnung === z.einheit && x.einheit_id === id && x.grund === grund)) {
        zugeordnet.push({ bezeichnung: z.einheit, einheit_id: id, grund });
      }
      if (id === null) {
        offen.push({
          bezeichnung: z.einheit, betrag_cent: z.betragCent,
          nutzung_von: z.nutzungVon, nutzung_bis: z.nutzungBis, fundstelle: z.fundstelle,
        });
      } else {
        jeWohnung.set(id, [...(jeWohnung.get(id) ?? []), z]);
      }
    }

    const betraege: BetragJeWohnung[] = [];
    const hinweise: string[] = [...new Set(eigene.map((z) => strittig.get(schluessel(z))).filter((t): t is string => t !== undefined))];
    const summe = (zs: readonly Paketzeile[]) => zs.reduce((n, z) => n + z.betragCent, 0);
    for (const [id, zs] of jeWohnung) {
      const ohneZeitraum = zs.some((z) => z.nutzungVon === null);
      if (ohneZeitraum) {
        betraege.push({
          einheit_id: id, betrag_cent: summe(zs), nutzung_von: null, nutzung_bis: null, ...mitBezeichnung(zs), ...mitQuellen(zs, lesung),
        });
        if (zs.length > 1) {
          hinweise.push(
            `„${bezeichnungVon.get(id) ?? zs[0].einheit}“ steht bei ${wortlaut} ${zs.length}-mal da, ohne Zeitraum je Nutzer. `
              + 'Die Beträge sind für die Einheit zusammengezählt: der Messdienst weist den Wechsel nicht getrennt aus.',
          );
        }
        continue;
      }
      const jeZeitraum = new Map<string, Paketzeile[]>();
      for (const z of zs) {
        const schluessel = `${z.nutzungVon}|${z.nutzungBis}`;
        jeZeitraum.set(schluessel, [...(jeZeitraum.get(schluessel) ?? []), z]);
      }
      for (const gleich of jeZeitraum.values()) {
        betraege.push({
          einheit_id: id, betrag_cent: summe(gleich),
          nutzung_von: gleich[0].nutzungVon, nutzung_bis: gleich[0].nutzungBis,
          ...mitBezeichnung(gleich), ...mitQuellen(gleich, lesung),
        });
      }
    }

    const gedeutet = deuteKostenart(wortlaut);
    const stelle = gesamtkostenzeile(wortlaut, summe(eigene), gesamtkosten);
    positionen.push({
      kostenart_code: gedeutet.code,
      betrag_cent: summe(eigene),
      leistungszeitraum_von: zeitraum.von,
      leistungszeitraum_bis: zeitraum.bis,
      umlageschluessel: 'externe_abrechnung',
      einheit_id: null,
      betraege_je_einheit: betraege,
    });
    herkunft.push({
      wortlaut,
      fundstelle: null,
      warum: gedeutet.warum,
      kandidaten: gedeutet.mehrdeutig,
      betrag_aus: 'messdienst',
      offen,
      hinweise,
      zugeordnet,
      ...(stelle !== null ? { fundstelle_schluessel: stelle } : {}),
    });
  }

  // Ohne Rechnungsbetrag am Beleg die Summe aller Zeilen: ein Messdienstpaket
  // traegt oft keinen, und ohne ihn nimmt die Bestaetigung nichts an.
  // Vorbelegt, nicht geprueft (ADR 0261, Punkt 8).
  const brutto = kopf.bruttobetrag_cent ?? positionen.reduce((n, p) => n + (p.betrag_cent ?? 0), 0);
  const lohnkosten = lohnzeilen.map((z): LohnkostenDesMessdienstesEntwurf => ({
    einheit_id: wohnungZu.get(schluessel(z)) ?? null,
    einheit_bezeichnung: z.einheit,
    bezeichnung: z.bezeichnung,
    art: z.art,
    gesamt_cent: z.gesamtCent,
    lohnkosten_cent: z.lohnkostenCent,
    anteil_cent: z.anteilCent,
    ...(z.nutzungVon !== null ? { nutzung_von: z.nutzungVon, nutzung_bis: z.nutzungBis } : {}),
    ...(lesung !== null ? { quellen: { lesung, zeilen: [`${LOHNZEILE}.${z.nummer}`] }, fundstelle: z.fundstelle } : {}),
  }));
  return {
    entwurf: {
      ...kopf, bruttobetrag_cent: brutto, positionen,
      ...(lohnkosten.length > 0 ? { lohnkosten_messdienst: lohnkosten } : {}),
    },
    zeilen: herkunft,
  };
}

/**
 * Der Standardschluessel einer Kostenart, die der Katalog nie umlagefaehig
 * fuehrt, oder null (ADR 0495, Punkt 1). Rein.
 */
export function nieUmlagefaehigerSchluessel(code: string | null): Umlageschluessel | null {
  if (code === null) return null;
  const k = kostenartImKatalog(code);
  return k?.umlagefaehigkeit === 'nein' ? k.standardSchluessel : null;
}

/**
 * Hat das Objekt genau eine Einheit, belegt der Katalog die eine Frage
 * „umlegbar ja oder nein“ vor (ADR 0496, Punkt 3; vorher ADR 0478, Punkt 5:
 * jede Position ohne Schluessel direkt). Rein. Je Position ohne Schluessel:
 *
 * - nie umlagefaehig: der Standardschluessel, „nein“ (ADR 0495, Punkt 1);
 * - umlagefaehig ohne eigene Nennung im Mietvertrag: `direktzuordnung` auf
 *   die Einheit, „ja“;
 * - mit eigener Nennung (§ 2 Nr. 17 BetrKV): „ja“ nur, wenn die Vertraege sie
 *   vereinbaren (`zeilen[i].vertragslage.vorschlag`), sonst offen; „nein“
 *   setzt schon `mitVertragslage`;
 * - mit Rueckfrage: „ja“ nur, wenn sie mit „umlagefaehig“ beantwortet ist,
 *   sonst offen;
 * - ohne Kostenart: offen.
 *
 * Eine Position mit Schluessel bleibt, wie sie ist. Eine Direktzuordnung
 * zaehlt dabei als keiner: im Objekt mit einer Einheit ist sie „ja“, und sie
 * kommt hier nur aus der Wohnung der Rechnung (`mitBestand`), die die
 * Rueckfrage nicht kennt. Sie wird nach derselben Regel gesetzt, damit kein
 * „ja“ an einer offenen Frage steht (Probe A3, die E-Check-Rechnung).
 */
export function aufDieEinzigeEinheit(v: Belegvorbelegung, einheitId: string): Belegvorbelegung {
  const positionen = v.entwurf.positionen.map((p, i): PositionEntwurf => {
    const direkt = p.umlageschluessel === 'direktzuordnung';
    if (!direkt && (p.umlageschluessel !== null || p.einheit_id !== null)) return p;
    const offen = direkt ? { ...p, umlageschluessel: null, einheit_id: null } : p;
    if (p.kostenart_code === null) return offen;
    const nie = nieUmlagefaehigerSchluessel(p.kostenart_code);
    if (nie !== null) return { ...p, umlageschluessel: nie, einheit_id: null };
    const k = kostenartImKatalog(p.kostenart_code);
    if (k === undefined) return offen;
    const ja = { ...p, umlageschluessel: 'direktzuordnung' as const, einheit_id: einheitId };
    if (k.umlagefaehigkeit === 'klaerung_erforderlich') return p.klaerung_antwort === 'umlagefaehig' ? ja : offen;
    if (k.betrkvZiffer === '§ 2 Nr. 17') {
      const vorschlag = v.zeilen[i]?.vertragslage?.vorschlag ?? null;
      return vorschlag !== null && vorschlag.umlageschluessel !== 'nicht_umlagefaehig' ? ja : offen;
    }
    return ja;
  });
  // Wird eine Direktzuordnung offen, faellt ihr Hinweis auf die Wohnung mit
  // (Durchsicht 1 zu A3, Befund 9).
  const zeilen = v.zeilen.map((z, i) => {
    if (z.einheit_aus === undefined || positionen[i]?.umlageschluessel === 'direktzuordnung') return z;
    const ohne = { ...z };
    delete ohne.einheit_aus;
    return ohne;
  });
  return { ...v, entwurf: { ...v.entwurf, positionen }, zeilen };
}
