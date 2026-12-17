// Umlegbar laut Mietvertrag, schon an der Rechnung. ADR 0482, Issue #1604.
// Rein: kein Netz, keine Datenbank.
//
// Bei einer Kostenart der sonstigen Betriebskosten (§ 2 Nr. 17 BetrKV) haengt
// die Umlage am Mietvertrag: sie muss dort genannt sein. Recherchiert, nicht
// anwaltlich geprueft (docs/fachwissen/rohrreinigung-und-ersatzteile.md). Hier
// steht, was die Vertraege der betroffenen Mietverhaeltnisse dazu sagen, und
// was die Position deshalb vorgeschlagen bekommt:
// - `brauchtEigeneKlausel`: welche Kostenarten, gelesen aus dem Katalog;
// - `standImVertrag`: je Mietverhaeltnis vereinbart, nicht vereinbart oder
//   unbekannt;
// - `vertragslage`: der Satz und der Vorschlag an der Position, und bei
//   unbekanntem Vertrag die eine Frage mit beiden Ausgaengen;
// - `mitVertragslage`: legt das an die Positionen einer Vorbelegung.

import { kostenart } from './katalog.ts';
import { hatRueckfrage } from './klaerung.ts';
import { satzZu } from './meldungen.ts';
import type { Umlagevereinbarungsart, Vereinbarungszeile } from './umlagevereinbarung.ts';
import type {
  Belegvorbelegung, Klaerungsantwort, PositionEntwurf, Umlageschluessel, Vertragsausgang, Vertragslage, Vertragsstand,
} from './vertrag.ts';

/**
 * Ob die Kostenart eine eigene Nennung im Mietvertrag braucht: was der
 * Katalog unter § 2 Nr. 17 BetrKV fuehrt und nicht nie umlagefaehig ist
 * (ADR 0482, Punkt 1). Dieselbe Ziffer nimmt `inEinzelliste` aus.
 */
export function brauchtEigeneKlausel(code: string | null): boolean {
  if (code === null) return false;
  const k = kostenart(code);
  return k !== undefined && k.betrkvZiffer === '§ 2 Nr. 17' && k.umlagefaehigkeit !== 'nein';
}

/** Ein Mietverhaeltnis, so viel wie die Vertragslage braucht. */
export type Vertragsmietverhaeltnis = {
  id: string;
  einheit_id: string;
  /** Die Bezeichnung der Einheit, fuer den Satz. */
  einheit: string;
  beginn: string;
  ende: string | null;
  art: Umlagevereinbarungsart | null;
  zeilen: readonly (Vereinbarungszeile & { wortlaut: string | null })[];
  /** Der Mietvertrag, aus dem das Mietverhaeltnis entstand, oder null. */
  beleg_id: string | null;
};

/**
 * Was der Vertrag eines Mietverhaeltnisses zur Kostenart sagt (ADR 0482,
 * Punkt 3). Eine Antwort des Vermieters geht vor. Pauschal ist bei diesen
 * Kostenarten nicht vereinbart.
 */
export function standImVertrag(
  code: string,
  mv: Pick<Vertragsmietverhaeltnis, 'art' | 'zeilen'>,
): { stand: Vertragsstand; wortlaut: string | null } {
  const antwort = mv.zeilen.find((z) => z.quelle === 'vermieter' && z.code === code);
  if (antwort) return { stand: antwort.umlegen ? 'vereinbart' : 'nicht_vereinbart', wortlaut: null };
  if (mv.art === null) return { stand: 'unbekannt', wortlaut: null };
  const genannt = mv.art === 'einzeln' ? mv.zeilen.find((z) => z.quelle === 'vertrag' && z.code === code) : undefined;
  return genannt ? { stand: 'vereinbart', wortlaut: genannt.wortlaut } : { stand: 'nicht_vereinbart', wortlaut: null };
}

/** Ob ein Mietverhaeltnis im Zeitraum laeuft. Ohne jedes Datum zaehlt jedes. */
function laeuftIm(mv: Pick<Vertragsmietverhaeltnis, 'beginn' | 'ende'>, von: string | null, bis: string | null): boolean {
  if (bis !== null && mv.beginn > bis) return false;
  if (von !== null && mv.ende !== null && mv.ende < von) return false;
  return true;
}

/**
 * Die Mietverhaeltnisse, die eine Position trifft (ADR 0482, Punkt 2): bei
 * einer Direktzuordnung die der Einheit, sonst alle, jeweils die im
 * Leistungszeitraum und ohne ihn die am Rechnungsdatum.
 */
export function betroffene(
  p: Pick<PositionEntwurf, 'umlageschluessel' | 'einheit_id' | 'leistungszeitraum_von' | 'leistungszeitraum_bis'>,
  mietverhaeltnisse: readonly Vertragsmietverhaeltnis[],
  rechnungsdatum: string | null,
): Vertragsmietverhaeltnis[] {
  const ohneZeitraum = p.leistungszeitraum_von === null && p.leistungszeitraum_bis === null;
  const von = ohneZeitraum ? rechnungsdatum : p.leistungszeitraum_von ?? p.leistungszeitraum_bis;
  const bis = ohneZeitraum ? rechnungsdatum : p.leistungszeitraum_bis ?? p.leistungszeitraum_von;
  const einheit = p.umlageschluessel === 'direktzuordnung' ? p.einheit_id : null;
  return mietverhaeltnisse.filter((m) => (einheit === null || m.einheit_id === einheit) && laeuftIm(m, von, bis));
}

/** „Wohnung 1“, „Wohnung 1 und Wohnung 2“, „Wohnung 1, Wohnung 2 und Wohnung 3“. */
function aufgezaehlt(namen: readonly string[]): string {
  const n = [...new Set(namen)];
  return n.length <= 1 ? n.join('') : `${n.slice(0, -1).join(', ')} und ${n.at(-1)}`;
}

/** Was die Position bei einem Ausgang traegt (ADR 0482, Punkt 4). */
function ausgang(
  code: string,
  umlegbar: boolean,
  schluessel: Umlageschluessel | null,
  satz: string,
): Vertragsausgang {
  const k = kostenart(code)!;
  const rueckfrage = k.umlagefaehigkeit === 'klaerung_erforderlich';
  if (!umlegbar) {
    return { umlageschluessel: 'nicht_umlagefaehig', ...(rueckfrage ? { klaerung_antwort: 'nicht_umlagefaehig' as Klaerungsantwort } : {}), satz };
  }
  return {
    umlageschluessel: schluessel === 'nicht_umlagefaehig' || (schluessel === null && rueckfrage) ? k.standardSchluessel : schluessel,
    ...(rueckfrage ? { klaerung_antwort: 'umlagefaehig' as Klaerungsantwort } : {}),
    satz,
  };
}

/** Der Ausgang zu Staenden, die alle bekannt sind. */
function ausgangZu(
  code: string,
  staende: readonly { einheit: string; stand: Vertragsstand }[],
  schluessel: Umlageschluessel | null,
): Vertragsausgang {
  const bezeichnung = kostenart(code)!.bezeichnung;
  const nicht = staende.filter((s) => s.stand !== 'vereinbart');
  if (nicht.length === 0) return ausgang(code, true, schluessel, satzZu('klausel_vereinbart', { kostenart: bezeichnung }));
  const alle = nicht.length === staende.length;
  return ausgang(code, false, schluessel, satzZu('klausel_nicht_vereinbart', {
    kostenart: bezeichnung, wohnungen: alle ? null : aufgezaehlt(nicht.map((s) => s.einheit)),
  }));
}

/**
 * Die Vertragslage einer Position, oder null, wenn die Kostenart keine eigene
 * Nennung braucht oder kein Mietverhaeltnis betroffen ist.
 *
 * Ist ein Vertrag unbekannt, steht `frage` da, mit dem, was die Position bei
 * jeder Antwort traegt; der Vorschlag selbst bleibt dann leer. Die Antwort
 * gilt allen unbekannten zugleich (Punkt 5).
 */
export function vertragslage(
  code: string | null,
  mietverhaeltnisse: readonly Vertragsmietverhaeltnis[],
  schluessel: Umlageschluessel | null,
): Vertragslage | null {
  if (code === null || !brauchtEigeneKlausel(code) || mietverhaeltnisse.length === 0) return null;
  const mietvertraege = mietverhaeltnisse.map((m) => ({
    mietverhaeltnis_id: m.id, einheit: m.einheit, beleg_id: m.beleg_id, ...standImVertrag(code, m),
  }));
  const unbekannt = mietvertraege.filter((m) => m.stand === 'unbekannt');
  if (unbekannt.length === 0) {
    const vorschlag = ausgangZu(code, mietvertraege, schluessel);
    return { kostenart_code: code, satz: vorschlag.satz, mietvertraege, vorschlag };
  }
  const mit = (stand: Vertragsstand) => mietvertraege.map((m) => (m.stand === 'unbekannt' ? { ...m, stand } : m));
  const alle = unbekannt.length === mietvertraege.length;
  const satz = satzZu('klausel_unbekannt', {
    kostenart: kostenart(code)!.bezeichnung, wohnungen: alle && mietvertraege.length === 1 ? null : aufgezaehlt(unbekannt.map((m) => m.einheit)),
  });
  return {
    kostenart_code: code,
    satz,
    mietvertraege,
    vorschlag: null,
    frage: {
      // Bei einer Kostenart mit Rueckfrage erst nach der Antwort „umlagefaehig“ (ADR 0495, Punkt 3).
      nach_rueckfrage: hatRueckfrage(code),
      mietverhaeltnis_ids: unbekannt.map((m) => m.mietverhaeltnis_id),
      umlegen: ausgangZu(code, mit('vereinbart'), schluessel),
      nicht_umlegen: ausgangZu(code, mit('nicht_vereinbart'), schluessel),
    },
  };
}

/**
 * Die Vertragslage je Position eines gespeicherten Entwurfs (ADR 0495,
 * Punkt 3; Durchsicht 2 zu A3): mit denselben Regeln und Ausnahmen wie
 * `mitVertragslage`, aber ohne die Positionen zu aendern, denn was der
 * Vermieter gespeichert hat, gilt. Ein Entwurf traegt keine Zeilen der
 * Lesung; die Lage steht deshalb neben ihm, je Position oder null. Rein.
 */
export function vertragslageDerPositionen(
  positionen: readonly PositionEntwurf[],
  mietverhaeltnisse: readonly Vertragsmietverhaeltnis[],
  rechnungsdatum: string | null,
  eineEinheit = false,
): Array<Vertragslage | null> {
  const v = {
    entwurf: { positionen },
    zeilen: positionen.map(() => ({ eingeklappt: false })),
  } as unknown as Belegvorbelegung;
  return mitVertragslage(v, mietverhaeltnisse, rechnungsdatum, eineEinheit).zeilen.map((z) => z.vertragslage ?? null);
}

/**
 * Ob die Vertragsfrage an einer Position gestellt ist, sofern ein Vertrag dazu
 * unbekannt ist (ADR 0495, Punkt 3). Rein. Nicht bei `nicht_umlagefaehig`
 * (Punkt 2), bei einer Kostenart mit Rueckfrage erst, wenn die Rueckfrage mit
 * „umlagefaehig“ beantwortet ist: die Art der Leistung zuerst, hoechstens
 * eine Frage je Zeile. Die Vorbelegung legt danach an, und der Server nimmt
 * die Antwort danach an (`beantworteVertragsfrage`).
 */
export function vertragsfrageGestellt(
  p: Pick<PositionEntwurf, 'kostenart_code' | 'umlageschluessel'> & { klaerung_antwort?: Klaerungsantwort | null },
): boolean {
  if (p.kostenart_code === null || !brauchtEigeneKlausel(p.kostenart_code)) return false;
  if (p.umlageschluessel === 'nicht_umlagefaehig') return false;
  return !hatRueckfrage(p.kostenart_code) || p.klaerung_antwort === 'umlagefaehig';
}

/**
 * Die Vertragslage an jeder Position einer Rechnung (ADR 0482). Wo der
 * Vertrag die Antwort gibt, traegt die Position sie; wo er unbekannt ist,
 * bleibt sie, wie sie war, und die Frage steht an der Zeile. Eine Zeile, die
 * das Blatt nicht als umlegbar fuehrt (ADR 0319), bleibt beim Blatt.
 *
 * Seit ADR 0495: an einer Position mit `nicht_umlagefaehig`, als Schluessel
 * oder als Antwort auf die Rueckfrage, keine Lage. Sonst steht sie immer da,
 * auch mit offener Rueckfrage, damit die Frage nach der Antwort
 * „umlagefaehig“ an der Zeile bereitsteht (Durchsicht 1 zu A3, Befund 1:
 * ohne sie ginge eine Rohrreinigung danach ungefragt auf die Mieter). Wann
 * die Frage erscheint, sagt `frage.nach_rueckfrage` (`vertragsfrageGestellt`).
 * Im Objekt mit einer Einheit (`eineEinheit`) gibt es die Frage nie
 * (ADR 0496, Punkt 4): die eine Frage „umlegbar ja oder nein“ deckt sie.
 */
export function mitVertragslage(
  v: Belegvorbelegung,
  mietverhaeltnisse: readonly Vertragsmietverhaeltnis[],
  rechnungsdatum: string | null,
  eineEinheit = false,
): Belegvorbelegung {
  if (mietverhaeltnisse.length === 0) return v;
  const zeilen = [...v.zeilen];
  const positionen = v.entwurf.positionen.map((p, i): PositionEntwurf => {
    if (zeilen[i] === undefined || zeilen[i].eingeklappt === true) return p;
    if (p.umlageschluessel === 'nicht_umlagefaehig' || p.klaerung_antwort === 'nicht_umlagefaehig') return p;
    const lage = vertragslage(p.kostenart_code, betroffene(p, mietverhaeltnisse, rechnungsdatum), p.umlageschluessel);
    if (lage === null) return p;
    if (lage.frage !== undefined && eineEinheit) return p;
    zeilen[i] = { ...zeilen[i], vertragslage: lage };
    if (lage.vorschlag === null) return p;
    return {
      ...p,
      umlageschluessel: lage.vorschlag.umlageschluessel,
      ...(lage.vorschlag.klaerung_antwort ? { klaerung_antwort: lage.vorschlag.klaerung_antwort } : {}),
    };
  });
  return { ...v, entwurf: { ...v.entwurf, positionen }, zeilen };
}
