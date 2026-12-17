// Rechnungen aus dem Stapel von „Objekt anlegen“ ihrem Objekt zuordnen.
// ADR 0481, Issue #1585.
//
// Unter „Objekt anlegen“ liegen Mietvertraege und Rechnungen in einem Stapel.
// Eine Rechnung wird dort ohne Objekt gelesen, weil ihr Haus erst aus einem
// Vertrag desselben Stapels entsteht. **Erst wenn jeder Mietvertrag des
// Stapels uebernommen, als frueherer abgelegt oder entfernt ist**, ordnet der
// Server jede Rechnung des Stapels, die noch ohne Objekt ist, dem erkannten
// zu. Die Regel ist die aus ADR 0352: nur eine gekennzeichnete
// Objektanschrift, nur `sicher`. Was nicht sicher ist, bleibt ohne Objekt
// mit der Frage in der Liste.
//
// Danach wird sie ohne Karte uebernommen, wenn sie durchweg klar ist (ADR
// 0481, Folgen vom 2026-11-09), nie mit fehlender Seite (ADR 0478). Einen
// eigenen Weg zurueck gibt es nicht: das Objekt aendert der Vermieter in der
// Rechnungsmaske (Punkt 5).
//
// Seit ADR 0485 (#1652) hinter den Rechnungen auch die eigenen Abrechnungen
// (die Anschrift aus den Feldern, und hat das Objekt mehrere Einheiten, der
// Mietername oder die Lage eindeutig; ADR 0491), die Mietanpassungen (das
// Ziel, das die Belegseite vorbelegt) und die begleitenden Dokumente (Absender
// und Datum eines Dokuments mit Objekt, sonst die Anschrift wie bei
// Rechnungen). Die Regeln stehen rein unten und in eigene-abrechnung.ts;
// gelesen wird mit den Teilen aus eigene-abrechnung.ts und mietanpassung.ts.
// Ohne Karte uebernimmt dieser Aufruf nur Dokumente mit Kosten; eine sauber
// gelesene eigene Abrechnung mit Objekt uebernimmt wie bisher der Weg nach dem
// Lesen (ADR 0204, ADR 0491). Dazu zaehlt der Server je Objekt und nennt,
// warum ein Dokument ohne Objekt bleibt (ADR 0485, Punkte 4 und 6).

import { VERZEICHNIS } from '../beleg/feldverzeichnis.ts';
import { kannRueckseiteSein } from '../beleg/rueckseite.ts';
import { gleicheNamenAb } from '../beleg/bekannte-namen.ts';
import { kernDesNamens } from '../doppelerfassung.ts';
import { imArchiv } from '../fremde-abrechnung.ts';
import { satzZu } from '../meldungen.ts';
import { ordneSchreibenZu, anschriftPasst } from '../mietanpassung.ts';
import { ladeNamenslage, type Namenslage } from './bekannte-namen.ts';
import { ladeHauskandidaten, type Objektzeile } from './wiedererkennung.ts';
import { textDerLesungen } from './belegentwurf.ts';
import { ERKENNEN_SELBST, ladeObjektzeilen, objektfrageAus, setzeObjektDesDokuments, type Objektfrage } from './belege.ts';
import { abrechnungImStapel, zielDerAbrechnung, type Objektzeichen, type Stapelziel } from './eigene-abrechnung.ts';
import { schreibenImStapel, type SchreibenImStapel } from './mietanpassung.ts';
import { laufendesJahrJetzt } from './belegzahlung.ts';
import { vermerke } from './protokoll.ts';
import { nachRueckfrage, uebernimmRechnungOhneKarte } from './rechnung-ohne-karte.ts';
import { stationsstand } from './station.ts';
import { absage, fehler, type Angemeldet } from './supabase.ts';
import type {
  Fehler, OffenerStapel, Stapelgrund, StapelJeObjekt, StapelOhneObjekt, StapelZugeordnet,
} from '../vertrag.ts';

/** Hoechstens so viele Kennungen je Anfrage; ein Stapel ist eine Ablage. */
export const STAPEL_HOECHSTENS = 200;

export type Stapelkopf = {
  id: string;
  objekt_id: string | null;
  vom_nutzer_geprueft: boolean | null;
  automatisch_uebernommen_am: string | null;
  teil_von: string | null;
  geltende_art: string | null;
  frueherer_vertrag: boolean | null;
  /** Absender und Datum, fuer die begleitenden Dokumente (ADR 0485, Punkt 3). */
  lieferant?: string | null;
  rechnungsdatum?: string | null;
  /** Fuer den Vermerk im Archiv (ADR 0391): eine abgelegte Abrechnung wird nicht zugeordnet. */
  hinweis_antworten?: unknown;
};

const SPALTEN = 'id, objekt_id, vom_nutzer_geprueft, automatisch_uebernommen_am, teil_von, geltende_art, frueherer_vertrag, '
  + 'lieferant, rechnungsdatum, hinweis_antworten';

/**
 * Ob jeder Mietvertrag des Stapels entschieden ist: uebernommen (geprueft)
 * oder als frueherer abgelegt. Ein entfernter steht nicht mehr in der Liste.
 * Ein Stapel ohne Mietvertrag ist sofort entschieden. Rein.
 */
export function stapelEntschieden(koepfe: readonly Stapelkopf[]): boolean {
  return koepfe
    .filter((k) => (k.teil_von ?? null) === null && k.geltende_art === 'mietvertrag')
    .every((k) => k.vom_nutzer_geprueft === true || k.frueherer_vertrag === true);
}

/**
 * Ob eine Art zugeordnet wird: jede, die Kosten traegt (`traegt_kosten` in
 * lib/beleg/feldverzeichnis.ts), ausser einer, die ihr Haus selbst erkennt.
 * Fuer den Vermieter ist jedes Dokument mit Kosten eine Rechnung (Lasse,
 * 2026-11-09): bis dahin ging nur die Art `rechnung` mit, und Gebuehrenbescheide,
 * Hausgeldabrechnungen und Versicherungsbeitraege blieben ohne Objekt. Rein.
 */
export function artMitKosten(art: string | null): boolean {
  if (art === null || ERKENNEN_SELBST.has(art)) return false;
  return (VERZEICHNIS as Record<string, { kategorie: string } | undefined>)[art]?.kategorie === 'traegt_kosten';
}

/**
 * Ob eine Zeile des Stapels zugeordnet werden darf: ein ungepruefter Kopf
 * mit Kosten (`artMitKosten`) ohne Objekt, kein Blatt eines anderen
 * Dokuments, nicht ohne Karte uebernommen. Rein.
 */
export function darfZuordnen(k: Stapelkopf): boolean {
  return artMitKosten(k.geltende_art) && k.objekt_id === null && !k.vom_nutzer_geprueft
    && (k.automatisch_uebernommen_am ?? null) === null && (k.teil_von ?? null) === null;
}

/**
 * Das Objekt, dem die Rechnung zugeordnet wird, oder null. Nur eine
 * gekennzeichnete Anschrift, nur `sicher` (ADR 0352, Punkt 2 und 3). Rein.
 */
export function zielDerRechnung(f: Objektfrage): string | null {
  return f.objekt_fall === 'sicher' && f.gelesene_anschrift !== null ? f.vorschlag_objekt?.objekt_id ?? null : null;
}

// --- Der Grundsteuerbescheid nach seinem Adressaten (ADR 0478, #1608) --------
//
// Ein Bescheid der Stadt nennt das Grundstueck oft nur mit der Hausnummer
// ohne Unternummer („18“ statt „18/1“) und dazu eine Wohnung. Die Regel oben
// findet dann `keines`. Lasse am 2026-11-09: „der grundsteuerbescheid kommt
// drauf an wer addressiert ist“. Ist er an den Vermieter gerichtet (seine
// Profildaten, oder ein Name, den er als sich selbst oder als vertretenen
// Vermieter beantwortet hat), gilt die Unternummer als offen: passt dann
// genau ein Objekt sicher, gehoert er dorthin. Sonst bleibt er ohne Objekt.

/** Ob ein Dokument ein Grundsteuerbescheid ist: ein Bescheid oder eine Rechnung, die Grundsteuer nennt. Rein. */
export function istGrundsteuerbescheid(art: string | null, text: string): boolean {
  return (art === 'gebuehrenbescheid' || art === 'rechnung') && /grundsteuer/i.test(text);
}

/** Ob der Adressat der Vermieter ist: Profildaten, oder als „bin ich“/„vertrete ich“ gemerkt. Rein. */
export function anDenVermieter(empfaenger: unknown, lage: Namenslage): boolean {
  if (typeof empfaenger !== 'string' || empfaenger.trim() === '') return false;
  const a = gleicheNamenAb(empfaenger, lage.profil, lage.namen);
  return a.ergebnis === 'passt'
    || (a.ergebnis === 'bekannt' && (a.eintrag?.rolle === 'bin_ich' || a.eintrag?.rolle === 'vertrete_ich'));
}

/** Der Bestand mit offener Unternummer: „18/1“ gilt als „18“. Rein. */
export function ohneUnternummer(bestand: readonly Objektzeile[]): Objektzeile[] {
  return bestand.map((o) => ({ ...o, hausnummer: o.hausnummer.replace(/\s*\/.*$/, '') }));
}

/** Die Kennungen aus dem Rumpf, oder null, wenn er nicht so aussieht. Rein. */
export function stapelAusRumpf(rumpf: unknown): string[] | null {
  const ids = (rumpf as { beleg_ids?: unknown } | null)?.beleg_ids;
  if (!Array.isArray(ids) || ids.length === 0 || ids.length > STAPEL_HOECHSTENS) return null;
  if (!ids.every((i) => typeof i === 'string' && i.trim() !== '')) return null;
  return [...new Set(ids as string[])];
}

// --- Abrechnungen, Schreiben und begleitende Dokumente (ADR 0485) -----------

// Die Regel der eigenen Abrechnung (`zielDerAbrechnung`) und `Stapelziel`
// stehen in eigene-abrechnung.ts, weil derselbe Satz auch ohne Karte und auf
// der Pruefseite gilt; hier weitergereicht.
export { zielDerAbrechnung };
export type { Stapelziel };

const ohneObjekt = (grund: Stapelgrund | null): Stapelziel => ({ objekt_id: null, grund });

/** Die begleitenden Dokumente: sie tragen keine Kosten und gehoeren zu einem anderen (ADR 0485, Punkt 3). */
export const BEGLEITEND: ReadonlySet<string> = new Set(['leistungsnachweis', 'informationsblatt']);

/** Auf welchem Weg ein Kopf ein Objekt bekommen kann. */
export type Zuordnungsweg = 'kosten' | 'abrechnung' | 'schreiben' | 'begleitend';

/**
 * Auf welchem Weg ein Kopf des Stapels zugeordnet wird, oder null: er hat
 * schon ein Objekt, ist geprueft oder uebernommen, ein Blatt eines anderen,
 * ein frueherer Vertrag, eine Abrechnung im Archiv (ADR 0391), oder seine Art
 * wird nicht zugeordnet (Mietvertrag, Sonstiges, Wirtschaftsplan, unlesbar).
 * Fuer `kosten` dasselbe wie `darfZuordnen`. Rein.
 */
export function wegDesKopfes(k: Stapelkopf): Zuordnungsweg | null {
  if (k.objekt_id !== null || k.vom_nutzer_geprueft || (k.automatisch_uebernommen_am ?? null) !== null
    || (k.teil_von ?? null) !== null || k.frueherer_vertrag === true || imArchiv(k.hinweis_antworten)) return null;
  return wegDerArt(k.geltende_art);
}

/** Der Weg einer Art, gleich wie der Kopf steht. Rein. */
export function wegDerArt(art: string | null): Zuordnungsweg | null {
  if (artMitKosten(art)) return 'kosten';
  if (art === 'eigene_abrechnung') return 'abrechnung';
  if (art === 'mietanpassung') return 'schreiben';
  if (art !== null && BEGLEITEND.has(art)) return 'begleitend';
  return null;
}

/**
 * Der Grund aus der Objektfrage einer Rechnung oder eines begleitenden
 * Dokuments, das ohne Objekt bleibt (ADR 0485, Punkt 4). `sicher` ohne
 * gekennzeichnete Anschrift ist ein Treffer im freien Text, und der zaehlt
 * nicht (ADR 0352): keine Anschrift. Rein.
 */
export function grundDerObjektfrage(f: Objektfrage): Stapelgrund | null {
  switch (f.objekt_fall) {
    case 'keines': return 'objekt_nicht_angelegt';
    case 'nicht_sicher': return 'anschrift_nicht_sicher';
    case 'mehrere': return 'mehrere_objekte';
    case 'unbekannt': return 'keine_anschrift';
    case 'sicher': return f.gelesene_anschrift === null ? 'keine_anschrift' : null;
    default: return null;
  }
}

/** Das Objekt nach der Regel fuer Rechnungen (`zielDerRechnung`), sonst der Grund. Rein. */
export function zielNachAnschrift(f: Objektfrage): Stapelziel {
  const ziel = zielDerRechnung(f);
  return ziel !== null ? { objekt_id: ziel, grund: null } : ohneObjekt(grundDerObjektfrage(f));
}

/**
 * Das Objekt eines Schreibens des Stapels (ADR 0485, Punkt 2): das des
 * Mietverhaeltnisses, das `ordneSchreibenZu` vorbelegt (ADR 0226: genau
 * eines mit Anschrift, Datum und genauem Empfaenger), gegen dieselben Ziele
 * wie die Belegseite. Ein vorbelegter Vertrag, der noch nicht uebernommen
 * ist, zaehlt nicht. Traegt die Datei mehrere Briefe, muss jeder vorbelegt
 * sein und alle auf dasselbe Objekt zeigen. Lassen sich die offenen Vertraege
 * nicht lesen, nichts, wie auf der Belegseite. Rein.
 *
 * Der Grund, wenn nicht: zeigen die Briefe auf verschiedene Objekte, mehrere;
 * sonst am ersten Brief ohne Ziel: steht sein Empfaenger genau in einem
 * offenen Vertrag, der noch nicht uebernommen ist, dieser Grund
 * (`mieter_in_offenem_vertrag`); sonst die Anschrift (ADR 0228, Stufe
 * `passt`): keine gelesen, sie passt zu keinem Mietverhaeltnis (nicht
 * angelegt), zu mehreren Objekten, oder zu einem, und dort trifft das
 * Schreiben keinen Mieter eindeutig (`mieter_passt_nicht`).
 */
export function zielDesSchreibens(s: SchreibenImStapel): Stapelziel {
  if (s.offen === null || s.briefe.length === 0) return ohneObjekt(null);
  const ziele = [...s.imBestand, ...s.offen];
  const objektDes = new Map(s.imBestand.map((z) => [z.id, z.objekt_id]));
  const zuordnungen = s.briefe.map((b) => ordneSchreibenZu(b, ziele));
  const jeBrief = zuordnungen.map(({ vorbelegt }) => (vorbelegt === null ? null : objektDes.get(vorbelegt) ?? null));
  const objekte = [...new Set(jeBrief.filter((o): o is string => o !== null))];
  if (objekte.length > 1) return ohneObjekt('mehrere_objekte');
  if (objekte.length === 1 && jeBrief.every((o) => o !== null)) return { objekt_id: objekte[0], grund: null };
  const i = jeBrief.indexOf(null);
  const brief = s.briefe[i];
  const imVertrag = zuordnungen[i].treffer.some((t) => !objektDes.has(t.id) && t.zeichen.empfaenger_genau);
  if (imVertrag) return ohneObjekt('mieter_in_offenem_vertrag');
  if ((brief.strasse ?? '').trim() === '') return ohneObjekt('keine_anschrift');
  const dort = new Set(s.imBestand.filter((z) => anschriftPasst(brief, z)).map((z) => z.objekt_id));
  if (dort.size === 0) return ohneObjekt('objekt_nicht_angelegt');
  return ohneObjekt(dort.size > 1 ? 'mehrere_objekte' : 'mieter_passt_nicht');
}

/** Ein Kopf, so viel, wie der Vergleich von Absender und Datum braucht. */
type Absenderzeile = Pick<Stapelkopf, 'id' | 'objekt_id' | 'lieferant' | 'rechnungsdatum'>;

/**
 * Das Objekt eines begleitenden Dokuments des Stapels (ADR 0485, Punkt 3).
 * Rein.
 *
 * 1. Gleichen Absender (`lieferant`, ohne Gross- und Kleinschreibung und
 *    Satzzeichen, `kernDesNamens`) und Datum (`rechnungsdatum`) denen von
 *    Dokumenten mit Objekt, und haben diese alle dasselbe, dieses. Der
 *    Absender allein zaehlt nie. `mitObjekt` sind die Koepfe der Station
 *    `stammdaten` mit Objekt aus der Datenbank, auch uebernommene und
 *    gepruefte (`vergleichszeilen`), nicht nur die der Anfrage: nach dem
 *    Neuladen fehlt dort, was schon uebernommen ist.
 * 2. Sonst nach der Regel fuer Rechnungen (`zielNachAnschrift`). Ohne
 *    Objektfrage (die Lesungen waren nicht zu holen) ohne Grund.
 *
 * `nach` sagt, welche Regel getroffen hat, fuer das Protokoll.
 */
export function zielDesBegleiters(
  k: Absenderzeile,
  mitObjekt: readonly Absenderzeile[],
  frage: Objektfrage | null,
): Stapelziel & { nach: 'absender_und_datum' | 'anschrift' | null } {
  const name = kernDesNamens(k.lieferant);
  const datum = k.rechnungsdatum ?? null;
  if (name !== null && datum !== null) {
    const objekte = new Set(mitObjekt
      .filter((m) => m.id !== k.id && m.objekt_id !== null && m.rechnungsdatum === datum && kernDesNamens(m.lieferant) === name)
      .map((m) => m.objekt_id as string));
    if (objekte.size === 1) return { objekt_id: [...objekte][0], grund: null, nach: 'absender_und_datum' };
  }
  if (frage === null) return { objekt_id: null, grund: null, nach: null };
  const z = zielNachAnschrift(frage);
  return { ...z, nach: z.objekt_id === null ? null : 'anschrift' };
}

/** Ob eine Art etwas bewirkt, wenn sie uebernommen wird: Kosten, eigene Abrechnung, Mietanpassung, Mietvertrag. */
export function hatWirkung(art: string | null): boolean {
  return artMitKosten(art) || art === 'eigene_abrechnung' || art === 'mietanpassung' || art === 'mietvertrag';
}

/**
 * Die Zahlen je Objekt und die Koepfe ohne Objekt mit Grund, nach der
 * Zuordnung (ADR 0485, Punkte 4 und 6). Rein.
 *
 * `koepfe` in der Reihenfolge des Stapels, mit dem Objekt danach. Gezaehlt
 * werden nur Koepfe. Je Objekt steht jeder in genau einer Zahl: uebernommen
 * (geprueft, ohne Karte, auch eben jetzt nach `uebernommen`), sonst zu pruefen
 * (`hatWirkung`), sonst abgelegt; ein frueherer Vertrag und eine Abrechnung im
 * Archiv sind abgelegt. Ohne Objekt stehen sie in `ohne_objekt`, ausser einem
 * frueheren Vertrag und einer Abrechnung im Archiv: die liegen, wo der
 * Vermieter sie hingelegt hat. Der Satz kommt aus dem Katalog.
 */
export function zaehleDenStapel(
  koepfe: readonly Stapelkopf[],
  uebernommen: ReadonlySet<string>,
  gruende: ReadonlyMap<string, Stapelgrund | null>,
  nurInformation: ReadonlySet<string> = new Set(),
): { je_objekt: StapelJeObjekt[]; ohne_objekt: StapelOhneObjekt[] } {
  const je = new Map<string, StapelJeObjekt>();
  const ohne: StapelOhneObjekt[] = [];
  for (const k of koepfe) {
    if ((k.teil_von ?? null) !== null) continue;
    const abgelegt = k.frueherer_vertrag === true || imArchiv(k.hinweis_antworten);
    if (k.objekt_id === null) {
      if (abgelegt || nurInformation.has(k.id)) continue;
      const kennung = gruende.get(k.id) ?? null;
      ohne.push({ beleg_id: k.id, kennung, satz: kennung === null ? null : satzZu(kennung, {}) });
      continue;
    }
    const z = je.get(k.objekt_id)
      ?? { objekt_id: k.objekt_id, dokumente: 0, uebernommen: 0, zu_pruefen: 0, abgelegt: 0, abrechnungen_zu_pruefen: [] };
    z.dokumente += 1;
    if (k.vom_nutzer_geprueft === true || (k.automatisch_uebernommen_am ?? null) !== null || uebernommen.has(k.id)) {
      z.uebernommen += 1;
    } else if (!abgelegt && hatWirkung(k.geltende_art)) {
      z.zu_pruefen += 1;
      if (k.geltende_art === 'eigene_abrechnung') z.abrechnungen_zu_pruefen.push(k.id);
    } else {
      z.abgelegt += 1;
    }
    je.set(k.objekt_id, z);
  }
  return { je_objekt: [...je.values()], ohne_objekt: ohne };
}

/**
 * Die Koepfe der Station `stammdaten` mit Objekt, deren Datum eines dieser ist:
 * der Vergleich fuer Absender und Datum (`zielDesBegleiters`), auch
 * uebernommene und gepruefte. Null, wenn sie sich nicht lesen lassen; der
 * Fehler geht auf die Serverkonsole.
 */
export async function vergleichszeilen(angemeldet: Angemeldet, daten: readonly string[]): Promise<Absenderzeile[] | null> {
  if (daten.length === 0) return [];
  const zeilen = await angemeldet.client.from('beleg').select('id, objekt_id, lieferant, rechnungsdatum')
    .eq('erklaerte_art', 'stammdaten').is('teil_von', null).not('objekt_id', 'is', null).in('rechnungsdatum', [...daten]);
  if (zeilen.error) {
    console.error(`Stapel zuordnen, Absender und Datum: ${zeilen.error.message}`);
    return null;
  }
  return (zeilen.data ?? []) as Absenderzeile[];
}

/**
 * Die Koepfe der Station `stammdaten` mit einem der Objekte dieser Koepfe, aus
 * der Datenbank, fuer die Zahlen je Objekt. Null, wenn sie sich nicht lesen
 * lassen; der Fehler geht auf die Serverkonsole.
 */
async function koepfeDerObjekte(angemeldet: Angemeldet, koepfe: readonly Stapelkopf[]): Promise<Stapelkopf[] | null> {
  const objekte = [...new Set(koepfe.map((k) => k.objekt_id).filter((o): o is string => o !== null))];
  if (objekte.length === 0) return [];
  const zeilen = await angemeldet.client.from('beleg').select(SPALTEN)
    .eq('erklaerte_art', 'stammdaten').is('teil_von', null).in('objekt_id', objekte);
  if (zeilen.error) {
    console.error(`Stapel zaehlen: ${zeilen.error.message}`);
    return null;
  }
  return (zeilen.data ?? []) as unknown as Stapelkopf[];
}

/**
 * Was gezaehlt wird: die Koepfe der Anfrage in ihrer Reihenfolge, wo die
 * Datenbank sie kennt in deren Stand, dahinter die uebrigen Koepfe der Station
 * mit ihren Objekten. `station` null: nur die der Anfrage. Rein.
 */
export function zuZaehlen(anfrage: readonly Stapelkopf[], station: readonly Stapelkopf[] | null): Stapelkopf[] {
  if (station === null) return [...anfrage];
  const ausDerStation = new Map(station.map((k) => [k.id, k]));
  const bekannt = new Set(anfrage.map((k) => k.id));
  return [
    ...anfrage.map((k) => ausDerStation.get(k.id) ?? k),
    ...station.filter((k) => !bekannt.has(k.id)),
  ];
}

// --- Der Ablauf ----------------------------------------------------------------

/**
 * Ordnet die Dokumente des Stapels zu, wenn jeder Mietvertrag entschieden
 * ist. Sonst geschieht nichts, und `entschieden` ist falsch. Ein zweiter
 * Aufruf findet nichts mehr. Scheitert ein einzelnes Dokument, bleibt es ohne
 * Objekt, und die uebrigen gehen weiter; der Fehler geht auf die
 * Serverkonsole.
 *
 * Erst die Dokumente mit Kosten (ADR 0481), dann die eigenen Abrechnungen,
 * die Mietanpassungen und zuletzt die begleitenden Dokumente, damit Absender
 * und Datum auch bei den eben zugeordneten zaehlen (ADR 0485). Dann ohne Karte
 * uebernehmen, nur mit Kosten, und zaehlen.
 */
export async function rechnungenDesStapelsZuordnen(
  angemeldet: Angemeldet,
  rumpf: unknown,
): Promise<StapelZugeordnet | Fehler> {
  const ids = stapelAusRumpf(rumpf);
  if (ids === null) return absage('rumpf_ungueltig', 'anfrage_ungeformt', {}, 'beleg_ids');

  const zeilen = await angemeldet.client.from('beleg').select(SPALTEN).in('id', ids);
  if (zeilen.error) return fehler('serverfehler', `Stapel lesen: ${zeilen.error.message}`);
  // In der Reihenfolge der Anfrage, damit die Zahlen in der des Stapels stehen.
  const stelle = new Map(ids.map((id, i) => [id, i]));
  const koepfe = ((zeilen.data ?? []) as unknown as Stapelkopf[])
    .sort((a, b) => (stelle.get(a.id) ?? 0) - (stelle.get(b.id) ?? 0));
  if (!stapelEntschieden(koepfe)) {
    return { ok: true, entschieden: false, zugeordnet: [], weitere_zugeordnet: [], uebernommen: [], je_objekt: [], ohne_objekt: [] };
  }

  const zugeordnet: StapelZugeordnet['zugeordnet'] = [];
  /** Was ohne Kosten ein Objekt bekommen hat: `zugeordnet` zeigt die Seite als Rechnungen. */
  const weitere: NonNullable<StapelZugeordnet['weitere_zugeordnet']> = [];
  /** Was eben ein Objekt bekommen hat: Kopf -> Objekt. */
  const neu = new Map<string, string>();
  /** Warum ein Kopf ohne Objekt blieb; fehlt er, liess es sich nicht feststellen. */
  const gruende = new Map<string, Stapelgrund | null>();
  const nurInformation = new Set<string>();
  const scheitert = (k: Stapelkopf, e: unknown) => {
    console.error(`Stapel zuordnen, ${k.id}: ${e instanceof Error ? e.message : String(e)}`);
  };
  /** Setzt das Objekt des ganzen Dokuments und vermerkt es. Falsch, wenn es scheitert. */
  const setze = async (k: Stapelkopf, ziel: string, regel: string | null): Promise<boolean> => {
    const gesetzt = await setzeObjektDesDokuments(angemeldet, k.id, ziel);
    if (gesetzt !== null) {
      console.error(`Stapel zuordnen, ${k.id}: ${gesetzt.meldung}`);
      return false;
    }
    await vermerke(angemeldet, 'beleg.objekt_erkannt', { art: 'beleg', id: k.id }, {
      objekt_id: ziel, aus: 'stapel', ...(regel === null ? {} : { regel }),
    });
    if (artMitKosten(k.geltende_art)) zugeordnet.push({ beleg_id: k.id, objekt_id: ziel });
    else weitere.push({ beleg_id: k.id, objekt_id: ziel, art: k.geltende_art ?? '' });
    neu.set(k.id, ziel);
    return true;
  };

  const offen = koepfe.filter(darfZuordnen);
  const begleiter = koepfe.filter((k) => wegDesKopfes(k) === 'begleitend');
  let bestand: Objektzeile[] | null = null;
  if (offen.length > 0 || begleiter.length > 0) {
    bestand = await ladeObjektzeilen(angemeldet);
    if (bestand === null) return fehler('serverfehler', 'Objekte lesen');
  }

  // 1. Die Dokumente mit Kosten (ADR 0481).
  if (bestand !== null) {
    let lage: Namenslage | undefined;
    for (const k of offen) {
      try {
        const dokument = await textDerLesungen(angemeldet, k.id);
        if (dokument === null) continue;
        const frage = objektfrageAus(dokument.text, dokument.gelesen, bestand, dokument.objekt_anschrift);
        let ziel = zielDerRechnung(frage);
        // Nur fast passend (ADR 0511) heisst beim Grundsteuerbescheid: die
        // Unternummer offen. Die gilt nach ADR 0478 nur, wenn er an den
        // Vermieter gerichtet ist; an jemand anderen bleibt er ohne Objekt.
        const fast = frage.vorschlag_objekt?.fast_passend === true;
        let grund = grundDerObjektfrage(frage);
        if ((ziel === null || fast) && istGrundsteuerbescheid(k.geltende_art, dokument.text)) {
          lage ??= await ladeNamenslage(angemeldet);
          if (anDenVermieter(dokument.gelesen?.empfaenger, lage)) {
            ziel ??= zielDerRechnung(objektfrageAus(
              dokument.text, dokument.gelesen, ohneUnternummer(bestand), dokument.objekt_anschrift,
            ));
          } else if (fast) {
            ziel = null;
            grund = 'anschrift_nicht_sicher';
          }
        }
        if (ziel === null) {
          gruende.set(k.id, grund);
          continue;
        }
        await setze(k, ziel, null);
      } catch (e) {
        scheitert(k, e);
      }
    }
  }

  // 2. Die eigenen Abrechnungen (ADR 0485, Punkt 1, mit ADR 0491).
  // Laesst sich der Bestand nicht lesen, bleiben sie ohne Objekt und ohne
  // Grund; `ladeHauskandidaten` sagt es auf der Serverkonsole.
  const abrechnungen = koepfe.filter((k) => wegDesKopfes(k) === 'abrechnung');
  const hauskandidaten = abrechnungen.length > 0 ? await ladeHauskandidaten(angemeldet) : null;
  if (hauskandidaten !== null) {
    const jeObjekt = new Map<string, Promise<Objektzeichen | null>>();
    for (const k of abrechnungen) {
      try {
        const a = await abrechnungImStapel(angemeldet, k.id, hauskandidaten, jeObjekt);
        if (a === null) continue;
        const z = zielDerAbrechnung(a);
        if (z.objekt_id === null) gruende.set(k.id, z.grund);
        else await setze(k, z.objekt_id, 'eigene_abrechnung');
      } catch (e) {
        scheitert(k, e);
      }
    }
  }

  // 3. Die Mietanpassungen (Punkt 2): das vorbelegte Mietverhaeltnis.
  const schreiben = koepfe.filter((k) => wegDesKopfes(k) === 'schreiben');
  if (schreiben.length > 0) {
    let jeKopf: Map<string, SchreibenImStapel> | Fehler;
    try {
      jeKopf = await schreibenImStapel(angemeldet, schreiben.map((k) => k.id));
    } catch (e) {
      jeKopf = fehler('serverfehler', e instanceof Error ? e.message : String(e));
    }
    if (!(jeKopf instanceof Map)) {
      console.error(`Stapel zuordnen, Schreiben: ${jeKopf.meldung}`);
    } else {
      for (const k of schreiben) {
        try {
          const s = jeKopf.get(k.id);
          if (s === undefined) continue;
          const z = zielDesSchreibens(s);
          if (z.objekt_id === null) gruende.set(k.id, z.grund);
          else await setze(k, z.objekt_id, 'schreiben');
        } catch (e) {
          scheitert(k, e);
        }
      }
    }
  }

  // 4. Die begleitenden Dokumente (Punkt 3), nach allen anderen.
  if (bestand !== null && begleiter.length > 0) {
    // Aus der Datenbank, nach den Schritten davor: was eben ein Objekt bekam,
    // steht schon darin, und ebenso, was schon uebernommen ist. Lassen sich
    // die Zeilen nicht lesen, entscheidet die Anschrift allein; ein halber
    // Vergleich koennte das falsche Objekt treffen.
    const daten = [...new Set(begleiter.map((k) => k.rechnungsdatum ?? null).filter((d): d is string => d !== null))];
    const mitObjekt = (await vergleichszeilen(angemeldet, daten)) ?? [];
    for (const k of begleiter) {
      try {
        const dokument = await textDerLesungen(angemeldet, k.id);
        const frage = dokument === null ? null
          : objektfrageAus(dokument.text, dokument.gelesen, bestand, dokument.objekt_anschrift);
        const z = zielDesBegleiters(k, mitObjekt, frage);
        if (z.objekt_id !== null) await setze(k, z.objekt_id, z.nach);
        // Ein Informationsblatt ohne eigene Angaben, das an keinem Blatt hing,
        // ist keine Aufgabe (ADR 0512, Lasse, 2026-11-16): gespeichert, aber
        // nicht unter „ohne Objekt“.
        else if (dokument !== null && kannRueckseiteSein(k.geltende_art ?? null, dokument.gelesen)) nurInformation.add(k.id);
        else gruende.set(k.id, z.grund);
      } catch (e) {
        scheitert(k, e);
      }
    }
  }

  // 5. Danach derselbe Weg wie nach dem Lesen (ADR 0481, Folgen vom
  // 2026-11-09, Lasse: „Ja, ohne Klick“): jede Rechnung des Stapels mit
  // Objekt, die durchweg klar gelesen ist, wird ohne Karte uebernommen
  // (ADR 0315, ADR 0306). Auch eine, die schon vorher ein Objekt hatte. Was
  // die Pruefung ablehnt, bleibt zu pruefen; eine Absage ist hier der
  // Normalfall. Hier nur mit Kosten (ADR 0485, Punkt 8): eine sauber
  // gelesene eigene Abrechnung mit Objekt uebernimmt der Weg nach dem Lesen,
  // wie bisher (ADR 0204, ADR 0491); ein Schreiben bleibt zu pruefen.
  const mitObjekt = koepfe.filter((k) => darfUebernehmen(k, neu.has(k.id)));
  const uebernommen: string[] = [];
  const jahr = laufendesJahrJetzt();
  for (const k of mitObjekt) {
    try {
      const ergebnis = await uebernimmRechnungOhneKarte(angemeldet, k.id, jahr);
      if (!ergebnis.ok) {
        if (ergebnis.code === 'serverfehler') console.error(`Stapel uebernehmen, ${k.id}: ${ergebnis.meldung}`);
        continue;
      }
      if (ergebnis.schon_uebernommen) continue;
      uebernommen.push(k.id);
      await vermerke(angemeldet, 'beleg.uebernommen', { art: 'beleg', id: k.id }, {
        positionen: ergebnis.positionen, angesehen: false, aus: 'stapel', ...nachRueckfrage(ergebnis),
      });
    } catch (e) {
      console.error(`Stapel uebernehmen, ${k.id}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  // 6. Je Objekt zaehlen (Punkt 6), ueber alle Koepfe der Station mit diesem
  // Objekt in der Datenbank und nicht nur ueber die der Anfrage: nach dem
  // Neuladen schickt die Seite die uebernommenen nicht mehr mit, und die
  // Zahlen fielen (Durchsicht 2). Die Koepfe der Anfrage zuerst, damit die
  // Objekte in der Reihenfolge des Stapels stehen; laesst sich die Station
  // nicht lesen, nur sie.
  const danach = koepfe.map((k) => ({ ...k, objekt_id: k.objekt_id ?? neu.get(k.id) ?? null }));
  const { je_objekt, ohne_objekt } = zaehleDenStapel(
    zuZaehlen(danach, await koepfeDerObjekte(angemeldet, danach)), new Set(uebernommen), gruende, nurInformation,
  );
  return { ok: true, entschieden: true, zugeordnet, weitere_zugeordnet: weitere, uebernommen, je_objekt, ohne_objekt };
}

/**
 * Ob eine Zeile des Stapels nach der Zuordnung ohne Karte uebernommen werden
 * darf: ein ungepruefter, nicht schon uebernommener Kopf mit Kosten, der ein
 * Objekt hat oder gerade eines bekommen hat. Ob er durchweg klar ist, prueft
 * `uebernimmRechnungOhneKarte` selbst. Rein.
 */
export function darfUebernehmen(k: Stapelkopf, geradeZugeordnet: boolean): boolean {
  return artMitKosten(k.geltende_art) && (k.objekt_id !== null || geradeZugeordnet) && !k.vom_nutzer_geprueft
    && (k.automatisch_uebernommen_am ?? null) === null && (k.teil_von ?? null) === null;
}

// --- Der offene Stapel nach dem Neuladen (ADR 0481, Folgen vom 2026-11-09) ---
//
// Die Seite „Objekt anlegen“ hielt die Kennungen ihres Stapels nur im
// Browser. Nach dem Neuladen stand wieder die leere Ablageflaeche da, und mit
// der Seite fehlte der Ausloeser fuer `rechnungenDesStapelsZuordnen`. Der
// Stapel wird deshalb am Server hergeleitet, nicht gespeichert: jeder
// ungepruefte Kopf der Station `stammdaten` ohne Objekt, der nicht als
// frueherer Vertrag abgelegt ist.

/** Ein Kopf der Station, wie die Herleitung ihn braucht. */
export type Stapelzeile = { id: string; geltende_art: string | null; hinweis_antworten?: unknown };

/**
 * Ob die Seite den Stapel wieder aufnimmt: es wird noch gelesen, oder ein
 * Mietvertrag ist noch nicht entschieden. Sonst ist nichts mehr zu tun, und
 * die Seite zeigt die leere Ablageflaeche. Rein.
 */
export function stapelWiederaufnehmen(zeilen: readonly Stapelzeile[], liest: boolean): boolean {
  return zeilen.length > 0 && (liest || zeilen.some((z) => z.geltende_art === 'mietvertrag'));
}

/**
 * Welche Koepfe die Seite nach dem Neuladen noch einmal zuordnen laesst:
 * ohne Objekt jede Art, die die Zuordnung nimmt (`wegDerArt`), ausser einer
 * Abrechnung im Archiv. Mit Objekt die noch nicht uebernommenen mit Kosten,
 * die den Schritt ohne Karte noch einmal bekommen, und seit ADR 0485 die
 * eigenen Abrechnungen und Mietanpassungen: sie bewirkt der Aufruf nichts,
 * aber die Antwort zaehlt sie, und `abrechnungen_zu_pruefen` traegt den ersten
 * Knopf auch nach dem Neuladen. Hoechstens `STAPEL_HOECHSTENS`. Rein.
 */
export function nachzuordnenAus(ohneObjekt: readonly Stapelzeile[], mitObjekt: readonly Stapelzeile[]): string[] {
  return [
    ...ohneObjekt.filter((z) => wegDerArt(z.geltende_art) !== null && !imArchiv(z.hinweis_antworten)),
    ...mitObjekt.filter((z) => artMitKosten(z.geltende_art) || z.geltende_art === 'eigene_abrechnung' || z.geltende_art === 'mietanpassung'),
  ].map((z) => z.id).slice(0, STAPEL_HOECHSTENS);
}

export async function offenerStapel(angemeldet: Angemeldet): Promise<OffenerStapel | Fehler> {
  const koepfe = await angemeldet.client.from('beleg').select('id, geltende_art, hinweis_antworten')
    .eq('erklaerte_art', 'stammdaten').is('teil_von', null).is('objekt_id', null)
    .eq('vom_nutzer_geprueft', false).eq('frueherer_vertrag', false)
    .order('erstellt_am', { ascending: true }).limit(STAPEL_HOECHSTENS);
  if (koepfe.error) return fehler('serverfehler', `Stapel lesen: ${koepfe.error.message}`);
  const zeilen = (koepfe.data ?? []) as Stapelzeile[];
  const stand = zeilen.length === 0 ? { offen: false } : await stationsstand(angemeldet, 'stammdaten', zeilen[0].id);
  // Laesst sich der Lesestand nicht feststellen, gilt die Station als lesend:
  // lieber warten als einen halben Stapel zeigen.
  const liest = stand === null || stand.offen;
  const wieder = stapelWiederaufnehmen(zeilen, liest);
  // Ist alles gelesen und jeder Vertrag entschieden, bleibt die Seite leer;
  // sie stoesst die Zuordnung fuer die uebrigen Koepfe trotzdem noch einmal
  // an. So kommt ein Stapel, der vor einer geaenderten Regel entschieden
  // war, beim naechsten Laden doch noch an sein Objekt.
  // Dazu die Koepfe mit Objekt, die noch nicht uebernommen sind: sie
  // bekommen den Schritt ohne Karte noch einmal (Folgen vom 2026-11-09).
  // Seit ADR 0485 ohne Objekt jede Art, die die Zuordnung nimmt, und mit
  // Objekt dazu die eigenen Abrechnungen und Mietanpassungen, damit die
  // Antwort sie zaehlt (`nachzuordnenAus`).
  let nachzuordnen: string[] = [];
  if (!wieder && !liest) {
    const mitObjekt = await angemeldet.client.from('beleg').select('id, geltende_art')
      .eq('erklaerte_art', 'stammdaten').is('teil_von', null).not('objekt_id', 'is', null)
      .eq('vom_nutzer_geprueft', false).is('automatisch_uebernommen_am', null)
      .order('erstellt_am', { ascending: true }).limit(STAPEL_HOECHSTENS);
    if (mitObjekt.error) console.error(`Stapel nachzuordnen: ${mitObjekt.error.message}`);
    nachzuordnen = nachzuordnenAus(zeilen, (mitObjekt.data ?? []) as Stapelzeile[]);
  }
  return { ok: true, wiederaufnehmen: wieder, liest, beleg_ids: wieder ? zeilen.map((z) => z.id) : [], nachzuordnen };
}
