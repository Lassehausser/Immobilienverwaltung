// Die Mieterhoehungen zu einem Vertrag. ADR 0226, Issue #470.
//
// **Warum es das gibt.** Am 2026-09-29 hat Lasse die Einrichtung mit den
// echten Unterlagen eines Hauses durchlaufen, sieben Mietvertraege und sieben
// Erhoehungsschreiben im selben Stapel. Keine Erhoehung kam in eine Mietstufe:
// die Einrichtung schickte die Schreiben unter "Belege", dort hatten sie kein
// Objekt, und die Zuordnung haette ohnehin kaum getroffen (#469, #470). Das
// System fuehrte danach die Anfangsmieten der Vertraege als heute gueltig.
//
// Seitdem gehoert eine Erhoehung zu dem Vertrag, dessen Miete sie aendert, und
// wird mit ihm bestaetigt:
//
//   1. Der Vertragsvorschlag nennt die Schreiben zu diesem Vertrag
//      (`anpassungenZumVertrag`): zugeordnet ueber Anschrift, Empfaenger und
//      Datum (lib/mietanpassung.ts), vorbelegt nur, wenn alle drei passen und
//      nur hier.
//   2. Der Vermieter waehlt ab, aendert Betrag oder "gilt ab", und bestaetigt
//      mit dem Vertrag.
//   3. Die Uebernahme legt nach dem Mietverhaeltnis die bestaetigten
//      Erhoehungen als Anpassungen mit Stufen an (`wendeAnpassungenAn`), ueber
//      dieselbe Stelle wie die Belegseite (`trageAnpassungEin`). Ganz oder gar
//      nicht: scheitert eine, entsteht nichts, auch nicht das
//      Mietverhaeltnis.
//
// Ohne die Bestaetigung entsteht keine Stufe (Regel 8). Kein Modell
// entscheidet (Regel 3): verglichen werden Zeichenketten und Daten.

import { absage, type Angemeldet } from './supabase.ts';
import {
  angewendeteBriefe, anlassUndZustimmung, befundeZumSchreiben, bestandAm, betraegeFuerStufe, betragFehlt, datumText,
  erhoehungGerechnet, erledigteDateien, fragesatz, grenzeFuerHaus, ladeSchreiben, alteBetraege, neueBetraege, offeneVertraege, schreibenId,
  trageAnpassungEin, vorbelegbar, zieleAusBestand, messeSchreiben,
  type Anpassungsfeld, type Bestandsziel, type BisherigeKaltmiete, type BisherigeSache, type Brieferledigung, type GelesenesSchreiben,
} from './mietanpassung.ts';
import { grenzeDerSchreiben } from '../abrechnungsjahr.ts';
import { satzZu } from '../meldungen.ts';
import { ladeEinstufungslage, stufeSchreibenEin } from './archiv.ts';

export { erledigteDateien };
import { ladeReihe } from './reihe.ts';
import {
  antwortMoeglich, fruehestensVor, geltendAm, giltAm, ohneBetrag, ordneSchreibenZu, stichtagNachGrenze, zeichenZu, zeichensatz,
  STICHTAG_AUS_SCHREIBEN, type Anpassungsziel, type Betraege, type Stichtagsfrage, type Stufe, type Zeichen, type Zustimmungsstand,
} from '../mietanpassung.ts';
import { istDatum, type Anlass, type Befund } from '../beleg/pruefung.ts';
import { hinweisAufZweitesSchreiben } from '../beleg/schreiben.ts';
import { gemeinsamerBetrag } from '../vorauszahlung-gemeinsam.ts';
import type { Fehler, Objekt } from '../vertrag.ts';

/** Welche Betraege einer reinen Bestaetigung dem gleichen, was vorher gilt. */
export type Unveraendert = {
  kaltmiete_cent: boolean;
  vorauszahlung_betriebskosten_cent: boolean;
  vorauszahlung_heizkosten_cent: boolean;
};

/** Ein Schreiben unter dem Vertrag, dessen Miete es aendert. */
export type Vertragsanpassung = {
  /** Der Kopf des Schreibens. Sein Blatt zeigt `GET /api/belege/[id]/blatt`. */
  beleg_id: string;
  /**
   * Welcher Brief der Datei gemeint ist (ADR 0392, Punkt 3): der Kopf, wo die
   * Datei einen Brief traegt, sonst `<Kopf>@<Briefdatum>` je weiterem Brief.
   * Zwei Briefe einer Datei teilen `beleg_id` und unterscheiden sich hier;
   * die Oberflaeche schluesselt danach und schickt es in der Bestaetigung mit.
   */
  schreiben_id: string;
  /**
   * Steht kein Stichtag fest, welche Frage gestellt wird (ADR 0392, Punkt 7):
   * `ab_wann` bei einer Erhoehung, immer; `seit_wann` bei einer Bestaetigung,
   * deren Datum nicht vor dem Abrechnungsjahr liegt. Dann ist `gilt_ab` null
   * und nichts vorbelegt. Sonst null.
   */
  frage: Stichtagsfrage | null;
  /** Der Satz zur Frage, aus dem Katalog (`ab_wann_frage`, `seit_wann_frage`). Sonst null. */
  frage_satz: string | null;
  /**
   * Zur Frage „Seit wann?“ laesst sich mit dem Knopf „Ab Briefdatum“
   * antworten (`KNOPF_AB_BRIEFDATUM`, ADR 0392, Frage 37): die Bestaetigung
   * schickt dann `gilt_ab_briefdatum: true` und `gilt_ab` gleich
   * `schreiben_datum`, das die Oberflaeche klein unter den Knopf schreibt.
   * Nur bei `frage: 'seit_wann'` und einem gelesenen Datum; nie bei
   * „Ab wann?“.
   */
  ab_briefdatum: boolean;
  /**
   * Eine Bestaetigung ohne Stichtag, deren Datum vor dem Abrechnungsjahr
   * liegt: `gilt_ab` ist ihr Datum, und sie gilt spaetestens ab ihm, ohne
   * Frage (ADR 0392, Punkt 7).
   */
  spaetestens: boolean;
  /** Es gibt ein neueres Schreiben in dieser Reihe, nach Briefdatum (ADR 0392, Punkt 6). */
  abgeloest: boolean;
  /**
   * Der Brief nennt kein Datum (ADR 0392, Durchsicht vom 2026-10-16). Er
   * bleibt ein eigener Brief; ohne Stichtag gilt fuer ihn die Frage nach dem
   * Tag, nie ein geratenes Datum.
   */
  datum_fehlt: boolean;
  /**
   * Aus der Datei dieses Briefes ist schon eine Mietanpassung entstanden, die
   * keinem Brief zuzuordnen ist (eine Zeile von vor Migration 0135 mit
   * mehrdeutigem Datum). Der Brief bleibt offen, ist nicht vorbelegt und
   * laesst sich nicht bestaetigen; der Satz dazu steht in `unklar_satz`.
   */
  angewendet_unklar: boolean;
  unklar_satz: string | null;
  /**
   * Es gilt vor der Grenze des Hauses: dem Beginn des aeltesten noch nicht
   * abgerechneten Zeitraums, sonst des zuletzt abgeschlossenen
   * (`grenzeDerSchreiben`, ADR 0392, Punkt 6). Gemessen am Stichtag, ohne
   * ihn am Briefdatum.
   */
  vor_dem_abrechnungsjahr: boolean;
  anlass: Anlass | null;
  schreiben_datum: string | null;
  /**
   * Ab wann die neuen Betraege gelten. Bei einer reinen Bestaetigung ohne
   * eigenen Stichtag das Datum des Schreibens, mit `stichtag_aus_schreiben`
   * und dem Satz in `stichtag_satz`. Null, wenn das Schreiben keinen Stichtag
   * nennt: dann traegt der Vermieter ihn ein, und vorbelegt ist es nicht.
   */
  gilt_ab: string | null;
  stichtag_aus_schreiben: boolean;
  stichtag_satz: string | null;
  /** Das Schreiben bestaetigt nur die geltende Miete. */
  nur_bestaetigung: boolean;
  /** Die neuen Betraege laut Blatt; bei einer Bestaetigung die bestaetigten. */
  neu: Betraege;
  /**
   * Es fehlt ein Betrag in Euro: keiner ist gelesen, oder einer steht in Mark
   * und bleibt leer. Vorbelegt ist es dann nicht; der Vermieter traegt den
   * Betrag ein, bevor er es mit dem Vertrag bestaetigt. Wie `betrag_fehlt`
   * auf der Belegseite, zweite Durchsicht vom 2026-09-30.
   */
  betrag_fehlt: boolean;
  /**
   * Nur bei einer reinen Bestaetigung: welche Betraege dem gleichen, was
   * vorher gilt -- der Vertrag und die Erhoehungen davor, die hier vorbelegt
   * sind. Eine Stufe bekommt nur, was abweicht. Sonst null.
   */
  unveraendert: Unveraendert | null;
  /** Die bisherigen Betraege laut Blatt, nur fuer die Gegenprobe. */
  alt_laut_blatt: Betraege;
  /** Der Erhoehungsbetrag, wie er dasteht ("um 50 EUR"), in Cent. */
  erhoehung_cent: number | null;
  /** Die Erhoehung, wie das System sie rechnet (`erhoehungGerechnet`, ADR 0437). */
  erhoehung_gerechnet_cent: number | null;
  /** Welche der drei Zeichen fuer diesen Vertrag passen, und der Satz dazu. */
  zeichen: Zeichen;
  satz: string;
  /**
   * Anschrift, Empfaenger (genau) und Datum passen hier und bei keinem
   * anderen Mietverhaeltnis oder Vertrag, und es gibt etwas zu aendern. Die
   * Oberflaeche zeigt es als vorbelegt; mitgenommen wird es erst, wenn der
   * Vermieter den Vertrag mit ihm bestaetigt.
   */
  vorbelegt: boolean;
  /**
   * Mit welchem Stand der Zustimmung die Anpassung eingetragen wuerde, zum
   * gelesenen "gilt ab". Eine Erhoehung, die vor heute gilt, fragt nicht
   * (`zustimmungMitVertrag`); aendert der Vermieter das Datum auf heute oder
   * spaeter, fragt die Uebernahme wie bisher.
   */
  zustimmung: Zustimmungsstand;
  /** Schon zu einer Stufe des Mietverhaeltnisses aus diesem Vertrag geworden. */
  angewendet: boolean;
  /**
   * Bei einem angewendeten Schreiben die Anpassung, die daraus entstanden ist:
   * ihre Kennung fuer `zustimmungBeantworten`, wie es um die Zustimmung steht,
   * und ob sich eine Antwort des Mieters noch eintragen laesst. Das gilt auch
   * fuer eine Erhoehung, die mit dem Vertrag bestaetigt ist und schon galt
   * (`nicht_noetig`): gefragt wird dort nicht, ein spaeteres Nein laesst sich
   * aber eintragen (ADR 0226, Issue #472). Sonst null. Freiwillig, damit
   * aeltere Staende und Nachbauten ohne sie gelten.
   */
  anpassung?: { mietanpassung_id: string; zustimmung: Zustimmungsstand; antwort_moeglich: boolean } | null;
  /** Die Mark und ein zweites Schreiben in derselben Datei. */
  befunde: Befund[];
  /**
   * Jede Angabe des Schreibens mit Fundstelle, Sicherheit, Zustand und den
   * Befunden an ihr, wie `felder` am Vorschlag der Belegseite
   * (`anpassungsfelder`, Issue #1177). Freiwillig, weil die reine Zuordnung
   * (`ordneSchreibenDemVertragZu`) ohne Seiten rechnet; `anpassungenZumVertrag`
   * setzt sie immer, notfalls leer.
   */
  felder?: Record<string, Anpassungsfeld>;
};

/** Der Stand eines Vertrags, gegen den eine Bestaetigung gehalten wird: seine Betraege ab Beginn. */
export type Vertragsanfang = Betraege;

const FELDER = ['kaltmiete_cent', 'vorauszahlung_betriebskosten_cent', 'vorauszahlung_heizkosten_cent'] as const;

/** Die Betraege eines Vertragsvorschlags als Anfang. Was nicht gelesen ist, bleibt unbekannt. */
export function anfangAusFeldern(felder: Record<string, { wert: string | number | null } | undefined>): Vertragsanfang {
  const zahl = (name: string) => {
    const w = felder[name]?.wert;
    return typeof w === 'number' && Number.isSafeInteger(w) ? w : null;
  };
  return {
    kaltmiete_cent: zahl('kaltmiete_cent'),
    vorauszahlung_betriebskosten_cent: zahl('vorauszahlung_betriebskosten_cent'),
    vorauszahlung_heizkosten_cent: zahl('vorauszahlung_heizkosten_cent'),
  };
}

/** Das Ziel dieses Vertrags: sein Mietverhaeltnis, wenn er uebernommen ist, sonst er selbst. */
type Vertragsstelle =
  | { art: 'mietverhaeltnis'; ziel: Bestandsziel }
  | { art: 'vertrag'; ziel: Anpassungsziel };

/**
 * Die Schreiben zu einem Vertrag, aus Schreiben, Zielen und Anwendungen
 * gerechnet. Rein bis auf das zweite Schreiben, das `zweites` sagt, und den
 * Tag, den `tag` sagt.
 *
 * Genannt wird ein Schreiben, wenn es fuer diesen Vertrag ein Treffer ist:
 * der Empfaenger genau mit Anschrift oder Datum, ungefaehr nur mit der
 * Anschrift (`istTreffer`) -- ausser es ist bei einem anderen Ziel vorbelegt:
 * dann gehoert es dorthin und stuende hier nur im Weg. Ein Schreiben an
 * jemanden, der in keinem Vertrag steht, steht deshalb unter keinem. Ein
 * Schreiben, das schon woanders angewendet oder ohne Stufe bestaetigt ist,
 * kommt nicht mehr vor; eines, das an diesem Mietverhaeltnis angewendet ist,
 * steht als angewendet da.
 *
 * `tag` ist heute: eine Erhoehung, die vor ihm gilt, fragt nicht nach der
 * Zustimmung (`zustimmungMitVertrag`).
 */
export function ordneSchreibenDemVertragZu(
  stelle: Vertragsstelle,
  schreiben: readonly GelesenesSchreiben[],
  ziele: readonly Anpassungsziel[],
  angewendet: ReadonlyMap<string, string>,
  anfang: Vertragsanfang | null,
  zweites: ReadonlyMap<string, Befund[]>,
  tag: string,
  /**
   * Die Grenze „vor dem Abrechnungsjahr“ des Hauses (`grenzeFuerHaus`,
   * ADR 0392). Ohne Angabe die des Kalenderjahres ohne Abrechnung.
   */
  grenze: string = grenzeDerSchreiben(tag, null),
  /** Dateien mit einer Anpassung, die keinem Brief zuzuordnen ist (`Briefstand.unklar`). */
  unklar: ReadonlySet<string> = new Set(),
): Vertragsanpassung[] {
  const eigeneMv = stelle.art === 'mietverhaeltnis' ? stelle.ziel.id : null;
  const eintraege: Vertragsanpassung[] = [];

  for (const s of schreiben) {
    // `angewendet` und `zweites` je Brief bzw. je Datei; ein Brief, der nicht
    // nach Briefen geladen ist, heisst wie sein Kopf (ADR 0392).
    const angewendetAn = angewendet.get(schreibenId(s)) ?? null;
    if (angewendetAn !== null && angewendetAn !== eigeneMv) continue;
    if (angewendetAn === null && s.vom_nutzer_geprueft) continue;
    // Ohne Mietanpassung erledigt -- abgewaehlt, oder bestaetigt, ohne dass
    // sich etwas aendert: er erscheint nicht wieder (ADR 0392).
    if (angewendetAn === null && s.erledigt !== undefined) continue;
    const istUnklar = angewendetAn === null && unklar.has(s.beleg_id);

    const zuordnung = ordneSchreibenZu(s.zeichen, ziele);
    const hier = zuordnung.treffer.find((t) => t.id === stelle.ziel.id);
    if (!hier && angewendetAn === null) continue;
    if (zuordnung.vorbelegt !== null && zuordnung.vorbelegt !== stelle.ziel.id && angewendetAn === null) continue;

    const g = s.geprueft;
    // Sind die Briefe der Datei einzeln gelesen, stammen die Betraege aus
    // einem Brief: das zweite Schreiben sperrt dann nichts (ADR 0392,
    // Punkt 4) -- ausser der Text nennt mehr Briefe, als gelesen sind; dann
    // traegt `zweites` den Hinweis (`ungelesenesSchreiben`).
    const befunde = [...(zweites.get(s.beleg_id) ?? []), ...befundeZumSchreiben(g, null)];
    const gemischt = befunde.some((b) => b.art === 'anpassung_zweites_schreiben');
    const zeichen = hier?.zeichen ?? zeichenZu(s.zeichen, stelle.ziel);
    // Ohne lesbaren Stichtag kein geratenes Datum (ADR 0392, Punkt 7).
    const st = stichtagNachGrenze(
      { stichtag: s.stichtag, aus_schreiben: s.stichtag_aus_schreiben, nurBestaetigung: g.nurBestaetigung === true },
      grenze,
    );
    const { zustimmung } = anlassUndZustimmung(g, { giltAb: st.stichtag, heute: tag });
    eintraege.push({
      beleg_id: s.beleg_id,
      schreiben_id: schreibenId(s),
      frage: st.frage,
      frage_satz: st.frage === null ? null : fragesatz(st.frage, g.schreibenDatum),
      ab_briefdatum: st.frage === 'seit_wann' && g.schreibenDatum !== null,
      spaetestens: st.spaetestens,
      abgeloest: false,
      datum_fehlt: g.schreibenDatum === null,
      angewendet_unklar: istUnklar,
      unklar_satz: istUnklar ? satzZu('brief_angewendet_unklar', {}) : null,
      vor_dem_abrechnungsjahr: false,
      anlass: g.nurBestaetigung === true ? 'sonstiges' : g.anlass,
      schreiben_datum: g.schreibenDatum,
      gilt_ab: st.stichtag,
      stichtag_aus_schreiben: s.stichtag_aus_schreiben && st.stichtag !== null,
      stichtag_satz: s.stichtag_aus_schreiben && st.stichtag !== null ? STICHTAG_AUS_SCHREIBEN : null,
      nur_bestaetigung: g.nurBestaetigung === true,
      neu: neueBetraege(g),
      betrag_fehlt: betragFehlt(g),
      unveraendert: null,
      alt_laut_blatt: alteBetraege(g),
      erhoehung_cent: g.erhoehungCent ?? null,
      erhoehung_gerechnet_cent: erhoehungGerechnet(g),
      zeichen,
      satz: zeichensatz(zeichen),
      // Eine Datei mit zwei Schreiben kann Betraege aus beiden mischen: am
      // 2026-09-29 der Stichtag von 2019 mit den Betriebskosten von 2025. Kein
      // Betrag wird auf ein frueheres Datum gelegt, als ein Blatt belegt --
      // vorbelegt wird dann nichts, der Hinweis sagt, ab welcher Seite. Ebenso
      // nicht ein Schreiben in Mark und eines ohne neuen Betrag (`vorbelegbar`).
      vorbelegt: angewendetAn === null && zuordnung.vorbelegt === stelle.ziel.id && vorbelegbar(g, gemischt)
        && st.stichtag !== null && !istUnklar,
      zustimmung,
      angewendet: angewendetAn !== null,
      befunde,
    });
  }

  // Eine reine Bestaetigung aendert nur, was abweicht: gegen den Vertrag und
  // die Erhoehungen davor, die hier vorbelegt sind. Beim uebernommenen
  // Vertrag gegen den Bestand am Stichtag.
  const vorbelegte = eintraege.filter((e) => e.vorbelegt && e.gilt_ab !== null)
    .map((e) => ({ schreiben_id: e.schreiben_id, stichtag: e.gilt_ab as string, neu: e.neu }));
  for (const e of eintraege) {
    if (!e.nur_bestaetigung || e.gilt_ab === null || e.angewendet) continue;
    const vorher = stelle.art === 'mietverhaeltnis'
      ? bestandAm(stelle.ziel.mv, e.gilt_ab)
      : geltendAm(
        anfang ?? { kaltmiete_cent: null, vorauszahlung_betriebskosten_cent: null, vorauszahlung_heizkosten_cent: null },
        vorbelegte.filter((v) => v.schreiben_id !== e.schreiben_id), e.gilt_ab,
      );
    const gleich = {} as Unveraendert;
    for (const f of FELDER) gleich[f] = e.neu[f] !== null && e.neu[f] === vorher[f];
    e.unveraendert = gleich;
    if (FELDER.every((f) => e.neu[f] === null || gleich[f])) {
      e.vorbelegt = false;
      e.satz = `${e.satz} Das Schreiben bestätigt, was schon gilt.`;
    }
  }

  return alsReihe(eintraege, grenze);
}

/**
 * Die Schreiben eines Vertrags als Reihe (ADR 0392, Punkt 6): nach
 * Briefdatum geordnet, ohne Briefdatum nach Stichtag, und jedes mit den
 * beiden Kennzeichen. Rein.
 *
 * - `abgeloest`: ein anderes Schreiben der Reihe ist neuer, nach Briefdatum.
 * - `vor_dem_abrechnungsjahr`: es gilt vor der Grenze des Hauses, gemessen am
 *   Stichtag, ohne ihn am Briefdatum.
 */
export function alsReihe(eintraege: readonly Vertragsanpassung[], grenze: string): Vertragsanpassung[] {
  const zeitpunkt = (e: Vertragsanpassung) => e.schreiben_datum ?? e.gilt_ab;
  const geordnet = [...eintraege].sort((a, b) => (zeitpunkt(a) ?? '9999').localeCompare(zeitpunkt(b) ?? '9999')
    || (a.gilt_ab ?? '9999').localeCompare(b.gilt_ab ?? '9999')
    || a.schreiben_id.localeCompare(b.schreiben_id));
  return geordnet.map((e) => {
    const t = zeitpunkt(e);
    const gilt = e.gilt_ab ?? e.schreiben_datum;
    return {
      ...e,
      abgeloest: t !== null && geordnet.some((x) => x !== e && (zeitpunkt(x) ?? '') > t),
      // Fragt der Brief noch nach dem Tag, liegt er nicht „vor dem
      // Abrechnungsjahr“, bis er beantwortet ist: zugeklappt saehe die Frage
      // niemand (Durchsicht vom 2026-10-16).
      vor_dem_abrechnungsjahr: e.frage === null && gilt !== null && gilt < grenze,
    };
  });
}

/**
 * Die Schreiben zu einem Vertrag, fuer den Vertragsvorschlag. ADR 0226.
 *
 * `anfang` sind die Betraege des Vertrags, wie der Vorschlag sie zeigt; gegen
 * sie wird eine reine Bestaetigung gehalten, solange der Vertrag nicht
 * uebernommen ist. `tag` ist heute. Laesst sich etwas nicht lesen, gibt es
 * keine Liste: sie ist eine Hilfe, und ohne sie geht der Vertrag trotzdem.
 */
export async function anpassungenZumVertrag(
  angemeldet: Angemeldet,
  kopfId: string,
  objekte: readonly Objekt[],
  anfang: Vertragsanfang | null,
  tag: string,
  /**
   * Das Haus, in das der Vertrag gehen soll, solange er nicht uebernommen
   * ist: nach ihm richtet sich „vor dem Abrechnungsjahr“ (ADR 0392). Beim
   * uebernommenen Vertrag gilt das Haus seines Mietverhaeltnisses.
   */
  objektId: string | null = null,
): Promise<Vertragsanpassung[] | Fehler> {
  // Je Brief ein Schreiben (ADR 0392, Punkt 3).
  const schreiben = await ladeSchreiben(angemeldet, null, true);
  if (!Array.isArray(schreiben)) return schreiben;
  if (schreiben.length === 0) return [];

  const offen = await offeneVertraege(angemeldet);
  if (!Array.isArray(offen)) return offen;
  const bestand = zieleAusBestand(objekte);

  const eigenesMv = bestand.find((z) => z.beleg_id === kopfId) ?? null;
  const alsVertrag = offen.find((z) => z.id === kopfId) ?? null;
  const stelle: Vertragsstelle | null = eigenesMv
    ? { art: 'mietverhaeltnis', ziel: eigenesMv }
    : alsVertrag ? { art: 'vertrag', ziel: alsVertrag } : null;
  if (stelle === null) return [];

  const stand = await angewendeteBriefe(angemeldet, schreiben);
  if (!stand.ok) return stand;
  const { angewendet, unklar } = stand;

  const haus = stelle.art === 'mietverhaeltnis' ? stelle.ziel.objekt_id : objektId;
  const grenze = await grenzeFuerHaus(angemeldet, objekte, haus, tag);
  const ziele: Anpassungsziel[] = [...bestand, ...offen];
  const vorlaeufig = ordneSchreibenDemVertragZu(stelle, schreiben, ziele, angewendet, anfang, new Map(), tag, grenze, unklar);

  // Das zweite Schreiben und die Messung jeder Angabe brauchen die Seiten;
  // gefragt wird nur fuer die Schreiben, die hier stehen, und fuer alle
  // zugleich (Issue #1177).
  const zweites = new Map<string, Befund[]>();
  const felder = new Map<string, Record<string, Anpassungsfeld>>();
  const jeBrief = new Map(schreiben.map((s) => [schreibenId(s), s]));
  const gemessen = await Promise.all(vorlaeufig.map(async (e) => {
    const s = jeBrief.get(e.schreiben_id);
    return s ? { beleg_id: e.beleg_id, schreiben_id: e.schreiben_id, ...(await messeSchreiben(angemeldet, s)) } : null;
  }));
  for (const m of gemessen) {
    if (m === null) continue;
    felder.set(m.schreiben_id, m.felder);
    if (m.zweites) zweites.set(m.beleg_id, [hinweisAufZweitesSchreiben(m.zweites, 'mietanpassung')]);
  }
  const geordnet = zweites.size === 0
    ? vorlaeufig
    : ordneSchreibenDemVertragZu(stelle, schreiben, ziele, angewendet, anfang, zweites, tag, grenze, unklar);
  return mitAnpassung(angemeldet, geordnet.map((e) => ({ ...e, felder: felder.get(e.schreiben_id) ?? {} })));
}

/**
 * Haengt an jedes angewendete Schreiben die Anpassung, die daraus entstanden
 * ist (`Vertragsanpassung.anpassung`). Laesst sie sich nicht lesen, bleibt
 * die Liste, wie sie ist: sie ist eine Hilfe. Issue #472.
 */
export async function mitAnpassung(
  angemeldet: Angemeldet,
  liste: readonly Vertragsanpassung[],
): Promise<Vertragsanpassung[]> {
  const koepfe = liste.filter((e) => e.angewendet).map((e) => e.beleg_id);
  if (koepfe.length === 0) return liste.map((e) => ({ ...e, anpassung: null }));
  const zeilen = await angemeldet.client.from('mietanpassung')
    .select('id, beleg_id, anlass, zustimmung, schreiben_datum, brief').in('beleg_id', koepfe).eq('ausgang', 'gilt');
  if (zeilen.error) return liste.map((e) => ({ ...e, anpassung: null }));
  type Zeile = {
    id: string; beleg_id: string; anlass: string | null; zustimmung: Zustimmungsstand; schreiben_datum: string | null; brief: string | null;
  };
  const alle = zeilen.data as unknown as Zeile[];
  // Traegt eine Datei mehrere Briefe, findet die Anpassung ihren Brief an der
  // Kennung (`schreiben_id` ist dann `<Kopf>@<Kennung>`, Migration 0135), eine
  // alte Zeile ohne Kennung am eindeutigen Datum; sonst die eine der Datei.
  const zuBrief = (e: Vertragsanpassung): Zeile | undefined => {
    const derDatei = alle.filter((z) => z.beleg_id === e.beleg_id);
    const id = e.schreiben_id ?? e.beleg_id;
    if (derDatei.length === 1 && !id.includes('@')) return derDatei[0];
    const kennung = id.includes('@') ? id.slice(id.indexOf('@') + 1) : null;
    const amDatum = derDatei.filter((z) => (z.brief ?? null) === null && z.schreiben_datum != null && z.schreiben_datum === e.schreiben_datum);
    return derDatei.find((z) => kennung !== null && z.brief === kennung) ?? (amDatum.length === 1 ? amDatum[0] : undefined);
  };
  return liste.map((e) => {
    const z = e.angewendet ? zuBrief(e) : undefined;
    return {
      ...e,
      anpassung: z === undefined ? null : {
        mietanpassung_id: String(z.id), zustimmung: z.zustimmung, antwort_moeglich: antwortMoeglich(z.anlass, z.zustimmung),
      },
    };
  });
}


// --- Bestaetigt mit dem Vertrag -----------------------------------------------

/** Eine Erhoehung, wie der Vermieter sie mit dem Vertrag bestaetigt: abgewaehlte fehlen, geaenderte stehen geaendert da. */
export type Anpassungsbestaetigung = {
  /** Der Kopf des Schreibens, wie ihn `mietanpassungen` im Vertragsvorschlag nennt. */
  beleg_id: string;
  /**
   * Der Brief, wie ihn `mietanpassungen` nennt (`schreiben_id`, ADR 0392).
   * Fehlt er, ist der erste Brief der Datei gemeint -- so bleibt eine
   * Oberflaeche richtig, die ihn noch nicht kennt, solange die Datei einen
   * Brief traegt.
   */
  schreiben_id?: string;
  /** JJJJ-MM-TT. Ab diesem Tag gelten die neuen Betraege. */
  gilt_ab: string;
  /**
   * Die Antwort „Ab Briefdatum“ auf „Seit wann?“ (ADR 0392, Frage 37):
   * `gilt_ab` ist dann das Datum des Schreibens, und der Betrag gilt
   * spaetestens seit ihm. Nur bei einem Schreiben mit `ab_briefdatum`; sonst
   * Absage `ab_briefdatum_nur_seit_wann`.
   */
  gilt_ab_briefdatum?: boolean;
  kaltmiete_neu_cent: number | null;
  vorauszahlung_betriebskosten_neu_cent: number | null;
  vorauszahlung_heizkosten_neu_cent: number | null;
};

const DATUMSFORM = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Was an den bestaetigten Erhoehungen fehlt oder nicht passt. Alle Maengel auf
 * einmal. Rein, damit es sich ohne Datenbank pruefen laesst.
 *
 * Der Stichtag muss nach dem Beginn des Mietverhaeltnisses liegen -- eine
 * Stufe am Beginn ersetzte die Miete des Vertrags selbst -- und nicht nach
 * seinem Ende. Zwei Erhoehungen zum selben Tag gaebe es nur einmal
 * (Migration 0054).
 */
export function bestaetigungsmaengel(
  liste: unknown,
  beginn: string | null | undefined,
  ende: string | null | undefined,
): string[] {
  if (liste === undefined || liste === null) return [];
  if (!Array.isArray(liste)) return ['mietanpassungen ist keine Liste.'];
  const gefunden: string[] = [];
  const belege = new Set<string>();
  const tage = new Set<string>();
  liste.forEach((roh, i) => {
    const wer = `Die ${i + 1}. Erhöhung`;
    if (roh === null || typeof roh !== 'object') {
      gefunden.push(`${wer} ist kein Objekt.`);
      return;
    }
    const e = roh as Partial<Anpassungsbestaetigung>;
    if (e.gilt_ab_briefdatum !== undefined && typeof e.gilt_ab_briefdatum !== 'boolean') {
      gefunden.push(`${wer}: gilt_ab_briefdatum ist weder ja noch nein.`);
    }
    if (e.schreiben_id !== undefined && (typeof e.schreiben_id !== 'string' || e.schreiben_id === '')) {
      gefunden.push(`${wer} nennt den Brief nicht als Text (schreiben_id).`);
    }
    const brief = typeof e.schreiben_id === 'string' && e.schreiben_id !== '' ? e.schreiben_id : e.beleg_id;
    if (typeof e.beleg_id !== 'string' || e.beleg_id === '') gefunden.push(`${wer} nennt kein Schreiben (beleg_id).`);
    else if (belege.has(brief as string)) gefunden.push(`${wer}: dasselbe Schreiben steht zweimal da.`);
    else belege.add(brief as string);

    const tag = typeof e.gilt_ab === 'string' && DATUMSFORM.test(e.gilt_ab) && istDatum(e.gilt_ab) ? e.gilt_ab : null;
    if (tag === null) {
      gefunden.push(`${wer}: der Tag, ab dem sie gilt, fehlt oder ist kein Datum.`);
    } else {
      if (typeof beginn === 'string' && DATUMSFORM.test(beginn) && tag <= beginn) {
        gefunden.push(`${wer} gilt ab dem ${datumText(tag)}, das Mietverhältnis beginnt am ${datumText(beginn)}. `
          + 'Eine Erhöhung gilt nach dem Beginn.');
      }
      if (typeof ende === 'string' && DATUMSFORM.test(ende) && tag > ende) {
        gefunden.push(`${wer} gilt ab dem ${datumText(tag)}, das Mietverhältnis endet am ${datumText(ende)}.`);
      }
      if (schonDa(tage, tag)) gefunden.push(`${wer}: zwei Erhöhungen gelten ab demselben Tag, dem ${datumText(tag)}.`);
    }

    const betraege = [e.kaltmiete_neu_cent, e.vorauszahlung_betriebskosten_neu_cent, e.vorauszahlung_heizkosten_neu_cent];
    // Regel 1: ganze Cent. → ADR 0004
    if (betraege.some((b) => b !== null && b !== undefined && (!Number.isSafeInteger(b) || (b as number) < 0))) {
      gefunden.push(`${wer}: ein Betrag ist kein Betrag in Euro ab 0,00 €.`);
    }
    if (betraege.every((b) => b === null || b === undefined)) {
      gefunden.push(`${wer} nennt keinen Betrag. Mindestens einer der drei muss gesetzt sein.`);
    }
  });
  return gefunden;
}

/**
 * Was an den abgewaehlten Briefen nicht passt (ADR 0392). Rein.
 *
 * `abgewaehlt` nennt die Briefe (`schreiben_id` aus `mietanpassungen`), die
 * der Vermieter bei dieser Uebernahme ausdruecklich nicht mitnimmt. Ein Brief,
 * der weder bestaetigt noch hier genannt ist, bleibt offen und erscheint
 * wieder; nur ein abgewaehlter gilt als erledigt.
 */
export function abwahlmaengel(abgewaehlt: unknown, bestaetigt: unknown): string[] {
  if (abgewaehlt === undefined || abgewaehlt === null) return [];
  if (!Array.isArray(abgewaehlt)) return ['abgewaehlt ist keine Liste.'];
  const gefunden: string[] = [];
  const genommen = new Set((Array.isArray(bestaetigt) ? bestaetigt : [])
    .map((e) => (e as Partial<Anpassungsbestaetigung> | null))
    .map((e) => (typeof e?.schreiben_id === 'string' ? e.schreiben_id : e?.beleg_id))
    .filter((x): x is string => typeof x === 'string'));
  const gesehen = new Set<string>();
  abgewaehlt.forEach((id, i) => {
    const wer = `Das ${i + 1}. abgewählte Schreiben`;
    if (typeof id !== 'string' || id === '') gefunden.push(`${wer} nennt keinen Brief (schreiben_id).`);
    else if (genommen.has(id)) gefunden.push(`${wer} ist zugleich bestätigt.`);
    else if (gesehen.has(id)) gefunden.push(`${wer} steht zweimal da.`);
    else gesehen.add(id);
  });
  return gefunden;
}

/** Merkt sich einen Tag und sagt, ob er schon da war. */
function schonDa(tage: Set<string>, tag: string): boolean {
  if (tage.has(tag)) return true;
  tage.add(tag);
  return false;
}

/**
 * Die neuen Betraege einer bestaetigten Erhoehung, wie sie in die Stufe gehen.
 * Rein.
 *
 * Ohne gemeinsamen Betrag, wie der Vermieter sie bestaetigt. Mit ihm
 * (`vorauszahlung_gemeinsam` an der Uebernahme) dieselbe Regel wie am Vertrag
 * (ADR 0344, Folgen vom 2026-11-11, Issue #1649): das Betriebskostenfeld, wenn
 * es einen Betrag traegt, sonst das Heizkostenfeld, als Vorauszahlung
 * Betriebskosten; die Heizkosten 0. Nichts wird zusammengezaehlt. Nennt die
 * Erhoehung gar keine Vorauszahlung, bleibt die Vorauszahlung, wie sie ist --
 * eine Stufe erbt, was sie nicht nennt (`setzeStufen`).
 */
export function neueBetraegeDerErhoehung(
  e: Pick<Anpassungsbestaetigung, 'kaltmiete_neu_cent' | 'vorauszahlung_betriebskosten_neu_cent' | 'vorauszahlung_heizkosten_neu_cent'>,
  gemeinsam: boolean,
): Betraege {
  const kalt = e.kaltmiete_neu_cent ?? null;
  const bk = e.vorauszahlung_betriebskosten_neu_cent ?? null;
  const hk = e.vorauszahlung_heizkosten_neu_cent ?? null;
  if (!gemeinsam) return { kaltmiete_cent: kalt, vorauszahlung_betriebskosten_cent: bk, vorauszahlung_heizkosten_cent: hk };
  if (bk === null && hk === null) return { kaltmiete_cent: kalt, vorauszahlung_betriebskosten_cent: null, vorauszahlung_heizkosten_cent: null };
  return {
    kaltmiete_cent: kalt,
    // Ein Betrag von 0 im Betriebskostenfeld bleibt 0, wie am Vertrag; nur ein
    // leeres bleibt leer, wenn auch die Heizkosten keinen Betrag nennen.
    vorauszahlung_betriebskosten_cent: gemeinsamerBetrag(bk, hk).betriebskostenCent ?? bk,
    vorauszahlung_heizkosten_cent: 0,
  };
}

/** Eine Erhoehung, bereit zum Anlegen. */
export type GeplanteAnpassung = {
  beleg_id: string;
  /** Der Brief (ADR 0392); bei einer Datei mit einem Brief der Kopf. */
  schreiben_id: string;
  /** Seine Kennung (`briefkennung`), fuer `mietanpassung.brief` (Migration 0135). */
  brief: string | null;
  /** Gilt ab dem Datum des Schreibens, spaetestens seit ihm (Antwort „Ab Briefdatum“). */
  spaetestens?: boolean;
  gilt_ab: string;
  neu: Betraege;
  nur_bestaetigung: boolean;
  anlass: Anlass;
  zustimmung: Zustimmungsstand;
  schreiben_datum: string | null;
  alt_laut_blatt: Betraege;
  /**
   * Die Betraege der mitvermieteten Sachen laut Schreiben (ADR 0479, Punkt 7):
   * die neuen fuer die Stufe zum Stichtag, die bisherigen seit ADR 0519 zum
   * Vergleich mit dem System.
   */
  sachen?: { art_code: string; neu_cent: number | null; alt_cent?: number | null }[];
};

/**
 * Haelt die bestaetigten Erhoehungen gegen die Schreiben dieses Vertrags,
 * **bevor** etwas angelegt wird. Rein; die Lesungen holt
 * `bereiteAnpassungenVor`.
 *
 * - **Zuerst, ob eines schon erledigt ist**: zu einer Stufe geworden, gleich
 *   an welchem Mietverhaeltnis, oder ohne Stufe vermerkt. Dann
 *   `bereits_bestaetigt` (409). Das steht vorn, weil ein woanders
 *   angewendetes Schreiben in der Liste dieses Vertrags gar nicht mehr
 *   vorkommt -- bis zur Durchsicht vom 2026-09-30 kam deshalb 422 mit "steht
 *   nicht unter den Erhoehungen", und der Vermieter las einen falschen Grund.
 *   Seit der zweiten Durchsicht sagt die Absage, welches von beiden: eine
 *   Stufe, oder geprueft ohne Stufe -- und dann beide Lesarten, weil ein
 *   Schreiben, das nach einer gescheiterten Uebernahme so stehen blieb, in der
 *   Datenbank aussieht wie ein erledigtes (`GEPRUEFT_OHNE_STUFE`).
 * - Dann muss jedes unter den Schreiben stehen, die der Vorschlag zu diesem
 *   Vertrag nennt -- vorbelegt oder moeglich. Dieselbe Sperre wie auf der
 *   Belegseite (ADR 0119): eine falsch zugeordnete Erhoehung aendert die
 *   Miete eines fremden Mieters, und die Zugriffsregel haelt nur den fremden
 *   Bestand, nicht das falsche Mietverhaeltnis im eigenen Haus. Sonst
 *   `rumpf_ungueltig` (422).
 *
 * Die Zustimmung zum bestaetigten "gilt ab": vor `tag` fragt sie nicht
 * (`zustimmungMitVertrag`).
 *
 * Stehen Betriebs- und Heizkosten in einem Betrag (`gemeinsam`), traegt jede
 * Stufe den gemeinsamen Betrag als Vorauszahlung Betriebskosten und
 * Heizkosten 0, wie der Vertrag (`neueBetraegeDerErhoehung`, ADR 0344).
 */
export function planeAnpassungen(
  liste: readonly Anpassungsbestaetigung[],
  zumVertrag: readonly Vertragsanpassung[],
  schreiben: readonly GelesenesSchreiben[],
  angewendet: ReadonlyMap<string, string>,
  tag: string,
  /** Dateien mit einer Anpassung, die keinem Brief zuzuordnen ist (`Briefstand.unklar`). */
  unklar: ReadonlySet<string> = new Set(),
  /** Betriebs- und Heizkosten in einem Betrag (`vorauszahlung_gemeinsam` der Uebernahme). */
  gemeinsam = false,
): { ok: true; plan: GeplanteAnpassung[] } | Fehler {
  // Je Brief (ADR 0392). Ohne `schreiben_id` nur bei einer Datei mit einem
  // Brief: traegt sie mehrere, waere geraten, welcher gemeint ist
  // (Durchsicht vom 2026-10-16; bis dahin der erste).
  const brief = (e: Anpassungsbestaetigung) => e.schreiben_id ?? e.beleg_id;
  if (liste.some((e) => e.schreiben_id === undefined && schreiben.filter((s) => s.beleg_id === e.beleg_id).length > 1)) {
    return absage('rumpf_ungueltig', 'brief_nicht_genannt', {}, 'mietanpassungen');
  }
  const gelesen = new Map(schreiben.map((s) => [schreibenId(s), s]));
  if (liste.some((e) => angewendet.has(brief(e)))) {
    return absage('bereits_bestaetigt', 'ein_schreiben_schon_angewendet', {}, 'mietanpassungen');
  }
  // Nie doppelt: eine Anpassung aus dieser Datei, die keinem Brief
  // zuzuordnen ist, koennte aus genau diesem stammen.
  if (liste.some((e) => unklar.has(e.beleg_id))) {
    return absage('bereits_bestaetigt', 'brief_angewendet_unklar', {}, 'mietanpassungen');
  }
  if (liste.some((e) => gelesen.get(brief(e))?.vom_nutzer_geprueft === true || gelesen.get(brief(e))?.erledigt !== undefined)) {
    return absage('bereits_bestaetigt', 'ein_schreiben_ohne_anpassung_erledigt', {}, 'mietanpassungen');
  }

  const jeBrief = new Map(zumVertrag.map((e) => [e.schreiben_id, e]));
  const plan: GeplanteAnpassung[] = [];
  for (const e of liste) {
    const s = gelesen.get(brief(e));
    if (!jeBrief.has(brief(e)) || !s || s.beleg_id !== e.beleg_id) {
      return absage('rumpf_ungueltig', 'schreiben_nicht_unter_vertrag', {}, 'mietanpassungen');
    }
    // „Ab Briefdatum“ nur auf „Seit wann?“, und nur mit dem Datum des
    // Schreibens (ADR 0392, Frage 37).
    if (e.gilt_ab_briefdatum === true
      && (jeBrief.get(brief(e))?.ab_briefdatum !== true || e.gilt_ab !== s.geprueft.schreibenDatum)) {
      return absage('rumpf_ungueltig', 'ab_briefdatum_nur_seit_wann', {}, 'mietanpassungen');
    }
    const { anlass, zustimmung } = anlassUndZustimmung(s.geprueft, { giltAb: e.gilt_ab, heute: tag });
    // Spaetestens seit dem Briefdatum: die Antwort „Ab Briefdatum“, oder eine
    // Bestaetigung vor dem Abrechnungsjahr, deren Tag der Vermieter nicht
    // geaendert hat (ADR 0392). Ein anderer Tag ist ein bekannter.
    const eintrag = jeBrief.get(brief(e));
    const spaetestens = e.gilt_ab_briefdatum === true
      || (eintrag?.spaetestens === true && eintrag.gilt_ab !== null && e.gilt_ab === eintrag.gilt_ab);
    plan.push({
      ...(spaetestens ? { spaetestens: true } : {}),
      beleg_id: e.beleg_id,
      schreiben_id: brief(e),
      brief: s.brief ?? null,
      gilt_ab: e.gilt_ab,
      neu: neueBetraegeDerErhoehung(e, gemeinsam),
      nur_bestaetigung: s.geprueft.nurBestaetigung === true,
      anlass,
      zustimmung,
      schreiben_datum: s.geprueft.schreibenDatum,
      alt_laut_blatt: alteBetraege(s.geprueft),
      sachen: (s.geprueft.sachen ?? []).map((x) => ({ art_code: x.art_code, neu_cent: x.neu_cent, alt_cent: x.alt_cent })),
    });
  }
  return { ok: true, plan: plan.sort((a, b) => a.gilt_ab.localeCompare(b.gilt_ab)) };
}

/**
 * Holt, was `planeAnpassungen` braucht: die Schreiben zu diesem Vertrag, die
 * bestaetigten Schreiben selbst und ob eines davon schon angewendet ist.
 * `tag` ist heute.
 */
export async function bereiteAnpassungenVor(
  angemeldet: Angemeldet,
  kopfId: string,
  objekte: readonly Objekt[],
  anfang: Vertragsanfang | null,
  liste: readonly Anpassungsbestaetigung[],
  tag: string,
  /** Das Haus, wie bei `anpassungenZumVertrag`. */
  objektId: string | null = null,
  /** Die ausdruecklich abgewaehlten Briefe (`schreiben_id`), ADR 0392. */
  abgewaehlt: readonly string[] = [],
  /** Betriebs- und Heizkosten in einem Betrag, ADR 0344 (`planeAnpassungen`). */
  gemeinsam = false,
): Promise<Vorbereitet | Fehler> {
  if (liste.length === 0 && abgewaehlt.length === 0) return { ok: true, plan: [], erledigt: [], abwahl: [] };

  const zumVertrag = await anpassungenZumVertrag(angemeldet, kopfId, objekte, anfang, tag, objektId);
  if (!Array.isArray(zumVertrag)) return zumVertrag;

  // Die Briefe aller Dateien, die hier vorkommen: bestaetigt, abgewaehlt,
  // oder mit einem Brief unter diesem Vertrag.
  const dateiVon = (id: string) => (id.includes('@') ? id.slice(0, id.indexOf('@')) : id);
  const ids = [...new Set([...liste.map((e) => e.beleg_id), ...abgewaehlt.map(dateiVon), ...zumVertrag.map((e) => e.beleg_id)])];
  const schreiben = await ladeSchreiben(angemeldet, ids, true);
  if (!Array.isArray(schreiben)) return schreiben;
  const stand = await angewendeteBriefe(angemeldet, schreiben);
  if (!stand.ok) return stand;

  // Abwaehlen laesst sich jeder offene Brief einer Datei, die einen Brief
  // unter diesem Vertrag hat -- auch einer, der selbst zu keinem Vertrag
  // gehoert, damit er seine Datei nicht fuer immer offen haelt.
  const hier = new Set(zumVertrag.map((e) => e.beleg_id));
  const jeBrief = new Map(schreiben.map((b) => [schreibenId(b), b]));
  const abwahl: { beleg_id: string; schreiben_id: string; wie: Brieferledigung }[] = [];
  for (const id of abgewaehlt) {
    const b = jeBrief.get(id);
    if (!b || !hier.has(b.beleg_id) || stand.angewendet.has(id) || b.vom_nutzer_geprueft) {
      return absage('rumpf_ungueltig', 'abgewaehlt_nicht_offen', {}, 'abgewaehlt');
    }
    abwahl.push({ beleg_id: b.beleg_id, schreiben_id: id, wie: 'abgewaehlt' });
  }

  const geplant = planeAnpassungen(liste, zumVertrag, schreiben, stand.angewendet, tag, stand.unklar, gemeinsam);
  if (!geplant.ok) return geplant;
  let erledigt = erledigteDateien(schreiben, geplant.plan, abgewaehlt, stand.angewendet);

  // Ein Brief, der nach der Archivregel keine Wirkung hat (ADR 0227: vor dem
  // Mietbeginn, an einen frueheren Mieter), haelt seine Datei nicht offen.
  // Die Lage wird nur geholt, wo eine Datei sonst offen bliebe.
  const beruehrt = new Set([...geplant.plan.map((p) => p.beleg_id), ...abwahl.map((a) => a.beleg_id)]);
  if ([...beruehrt].some((d) => !erledigt.includes(d))) {
    const lage = await ladeEinstufungslage(angemeldet, tag);
    if (!('ok' in lage)) {
      const jetzt = new Set([...geplant.plan.map((p) => p.schreiben_id), ...abgewaehlt]);
      erledigt = erledigteDateien(schreiben, geplant.plan, abgewaehlt, stand.angewendet,
        (b) => !jetzt.has(schreibenId(b)) && stufeSchreibenEin(b, lage, false).archiv);
    }
  }
  return { ok: true, plan: geplant.plan, erledigt, abwahl };
}

/**
 * Was die Uebernahme mit den Schreiben tut: die Erhoehungen anlegen
 * (`plan`), die erledigten Dateien als geprueft vermerken (`erledigt`) und
 * die abgewaehlten Briefe am Kopf merken (`abwahl`). ADR 0392.
 */
export type Vorbereitet = {
  ok: true;
  plan: GeplanteAnpassung[];
  erledigt: string[];
  abwahl: { beleg_id: string; schreiben_id: string; wie: Brieferledigung }[];
};


/**
 * Was am Stichtag gilt, aus den gespeicherten Reihen gelesen -- nach den
 * Stufen, die eben entstanden sind -- und die Reihen selbst, fuer den
 * fruehesten Beginn eines Betrags, der nur „spaetestens seit“ gilt.
 */
async function bestandAmAusReihen(
  angemeldet: Angemeldet,
  mietverhaeltnisId: string,
  tag: string,
): Promise<{ ok: true; bisher: Betraege; reihen: { kaltmieten: Stufe[]; vorauszahlungen: Stufe[] } } | Fehler> {
  const km = await ladeReihe(angemeldet, 'kaltmiete_zeitraum', mietverhaeltnisId, ['betrag_cent']);
  if (!Array.isArray(km)) return km;
  const vz = await ladeReihe(angemeldet, 'vorauszahlung_zeitraum', mietverhaeltnisId, ['betriebskosten_cent', 'heizkosten_cent']);
  if (!Array.isArray(vz)) return vz;
  const k = giltAm(km, tag);
  const v = giltAm(vz, tag);
  const zahl = (w: unknown) => (w === null || w === undefined ? null : Number(w));
  return {
    ok: true,
    bisher: {
      kaltmiete_cent: k ? zahl(k.betrag_cent) : null,
      vorauszahlung_betriebskosten_cent: v ? zahl(v.betriebskosten_cent) : null,
      vorauszahlung_heizkosten_cent: v ? zahl(v.heizkosten_cent) : null,
    },
    reihen: { kaltmieten: km, vorauszahlungen: vz },
  };
}

export type AngewendeteErhoehung = {
  beleg_id: string;
  /** Der Brief (ADR 0392). Freiwillig, damit aeltere Nachbauten gelten. */
  schreiben_id?: string;
  /** Gilt spaetestens seit `gilt_ab` (Antwort „Ab Briefdatum“, ADR 0392). */
  spaetestens?: boolean;
  /** Null bei einer Bestaetigung, die nichts geaendert hat. */
  mietanpassung_id: string | null;
  /**
   * Das Schreiben nennt eine andere bisherige Kaltmiete, und sie gilt jetzt ab
   * dem Monat des Schreibens (ADR 0519, Punkt 5). Mit dem Hinweis in einer
   * Zeile (`meldung`). Fehlt, wenn nichts nachgetragen wurde.
   */
  bisherige_kaltmiete?: BisherigeKaltmiete;
  /**
   * Das Schreiben nennt fuer mitvermietete Sachen andere bisherige Betraege,
   * und sie gelten jetzt ab dem Monat des Schreibens (ADR 0519, Entscheidung 2
   * vom 2026-11-17), je Sache mit dem Hinweis in einer Zeile (`meldung`).
   * Fehlt, wenn nichts nachgetragen wurde.
   */
  bisherige_sachen?: BisherigeSache[];
};

/**
 * Legt die geplanten Erhoehungen am Mietverhaeltnis an, der Reihe nach vom
 * fruehesten Stichtag an. ADR 0226.
 *
 * Jede ueber `trageAnpassungEin`, dieselbe Stelle wie auf der Belegseite.
 * Eine reine Bestaetigung schreibt nur, was von dem abweicht, was an ihrem
 * Stichtag gilt -- nach den Stufen davor, die eben entstanden sind; weicht
 * nichts ab, entsteht fuer sie keine Anpassung.
 *
 * Ganz oder gar nicht: scheitert eine, werden die schon angelegten wieder
 * entfernt, und die Uebernahme baut das Mietverhaeltnis zurueck. Ihre Stufen
 * fallen mit ihm.
 */
export async function wendeAnpassungenAn(
  angemeldet: Angemeldet,
  mietverhaeltnisId: string,
  plan: readonly GeplanteAnpassung[],
): Promise<{ ok: true; angelegt: AngewendeteErhoehung[]; zuruecknehmen: () => Promise<void> } | Fehler> {
  const angelegt: AngewendeteErhoehung[] = [];
  const zuruecknehmen = async () => {
    const ids = angelegt.map((a) => a.mietanpassung_id).filter((id): id is string => id !== null);
    if (ids.length === 0) return;
    const weg = await angemeldet.client.from('mietanpassung').delete().in('id', ids);
    if (weg.error) {
      console.error(`Erhöhungen zurücknehmen, Rückweg unvollständig: ${JSON.stringify({ ids, fehler: weg.error.message })}`);
    }
  };

  for (const p of plan) {
    const stand = await bestandAmAusReihen(angemeldet, mietverhaeltnisId, p.gilt_ab);
    if (!stand.ok) {
      await zuruecknehmen();
      return stand;
    }
    const { bisher } = stand;
    const neu = betraegeFuerStufe(p.neu, p.nur_bestaetigung, bisher);
    const sachen = (p.sachen ?? []).filter((x) => x.neu_cent !== null)
      .map((x) => ({ art_code: x.art_code, neu_cent: x.neu_cent }));
    if (ohneBetrag(neu) && sachen.length === 0) {
      angelegt.push({ beleg_id: p.beleg_id, schreiben_id: p.schreiben_id, ...(p.spaetestens ? { spaetestens: true } : {}), mietanpassung_id: null });
      continue;
    }
    const eingetragen = await trageAnpassungEin(angemeldet, {
      mietverhaeltnisId,
      belegId: p.beleg_id,
      brief: p.brief,
      anlass: p.anlass,
      giltAb: p.gilt_ab,
      schreibenDatum: p.schreiben_datum,
      neu,
      alt: p.alt_laut_blatt,
      zustimmung: p.zustimmung,
      bisher,
      sachen,
      // „Spaetestens seit“ bleibt an der Stufe sichtbar, damit sich der
      // genaue Tag nachtragen laesst (ADR 0392, Form aus ADR 0236).
      ...(p.spaetestens ? { fruehestens: fruehestensVor(stand.reihen, p.gilt_ab, neu) } : {}),
      // Den bisherigen Betrag laut Schreiben gegen das System halten (ADR 0519).
      bisherigenBetragHalten: !p.nur_bestaetigung,
      sachenBisher: (p.sachen ?? []).map((x) => ({ art_code: x.art_code, alt_cent: x.alt_cent ?? null })),
    });
    if (!eingetragen.ok) {
      await zuruecknehmen();
      return eingetragen;
    }
    angelegt.push({
      beleg_id: p.beleg_id, schreiben_id: p.schreiben_id, ...(p.spaetestens ? { spaetestens: true } : {}),
      mietanpassung_id: eingetragen.mietanpassung_id,
      ...(eingetragen.bisherige_kaltmiete ? { bisherige_kaltmiete: eingetragen.bisherige_kaltmiete } : {}),
      ...(eingetragen.bisherige_sachen ? { bisherige_sachen: eingetragen.bisherige_sachen } : {}),
    });
  }
  return { ok: true, angelegt, zuruecknehmen };
}
