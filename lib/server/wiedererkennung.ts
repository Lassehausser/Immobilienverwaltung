// Haus und Wohnung eines Vertrags wiedererkennen: der Anschluss an den
// Bestand. ADR 0213.
//
// Die Vergleiche selbst stehen rein: das Haus in lib/anschrift.ts, nach der
// einen Regel fuer Anschriften (ADR 0228), die Wohnung in
// lib/beleg/wiedererkennung.ts. Hier kommt der Bestand dazu, der Satz an den
// Vermieter, und der Messwert, der nach jeder Uebernahme abgelegt wird.

import {
  hausnamen, sucheHaus, vergleicheStrassen,
  type GeleseneAnschrift, type Hauserkennung, type Hausvorschlag, type Hauskandidat,
} from '../anschrift.ts';
import {
  erkenneWohnung, grenzeDesHauses, istBeendet, nennenBeide, nummernform, planeZusammenlegung, schlageWohnungUeberMieterVor,
  vereinbareLage, zerlegeLage,
  type Mietzeit, type Zusammenlegung,
} from '../beleg/wiedererkennung.ts';
import { gleichePerson, vollerName, type Person } from '../beleg/personen.ts';
import { aufzaehlung, type Befund } from '../beleg/pruefung.ts';
import { vertragsfeldZustand, type GemessenesFeld } from '../lesezustand.ts';
import type {
  Einheit, Einheitseingabe, Mieterzeile, Mietverhaeltnis, Objekt, Objekteingabe, PassendesObjekt, Wohnungserkennung,
} from '../vertrag.ts';
import type { Angemeldet } from './supabase.ts';

/** Die Wohnung, die ein Vertrag meint, und was mit ihren Mietern geschieht. */
export type Einheitsvorschlag = {
  einheit_id: string;
  /** Woran es erkannt wurde, als Satz. */
  satz: string;
  /**
   * Woran es erkannt wurde, fuer die Maschine: an der Lage (ADR 0213), oder
   * seit ADR 0223 an demselben Mieter oder an aneinander anschliessenden
   * Zeitraeumen, auch wenn die Lage anders geschrieben ist.
   */
  grund: 'lage' | 'mieter' | 'zeitraum';
  /**
   * Was beim Zusammenlegen geschieht. Null, wenn die Wohnung noch kein
   * Mietverhaeltnis hat oder der Vertrag keinen Beginn nennt.
   */
  zusammenlegung: Zusammenlegung | null;
};

export type Zuordnungsvorschlag = {
  objekt: Hausvorschlag | null;
  einheit: Einheitsvorschlag | null;
  /**
   * Das Objekt in der Form aus ADR 0294, aus derselben Suche wie `objekt`.
   * Fehlt nur, wo kein Bestand zu lesen war. Issue #729.
   */
  erkennung?: Hauserkennung;
  /**
   * Die Einheit im vorgeschlagenen Objekt in der Form aus ADR 0294
   * (`wohnungImObjekt`, Issue #740). Null, wo kein Objekt vorgeschlagen ist;
   * fehlt, wo kein Bestand zu lesen war. `sicher` genau dann, wenn `einheit`
   * steht, mit derselben Einheit.
   */
  einheit_erkennung?: Wohnungserkennung | null;
};

/** Heute, JJJJ-MM-TT, nach deutscher Zeit. Die einzige Uhr dieses Weges. */
export { heute } from './heute.ts';

type Namensteile = { vorname?: string | null; nachname?: string | null };

/**
 * Der Name, mit dem ein Mieter in den Saetzen steht: der erste Hauptmieter
 * der Liste, wenn eine dasteht (ADR 0142), sonst `hauptmieter`.
 */
export function mieterName(m: {
  hauptmieter?: Namensteile | null;
  mieter?: readonly (Namensteile & { rolle?: string })[] | null;
}): string {
  const liste = (m.mieter ?? []).filter((p) => vollerName(p) !== '');
  const wer = liste.find((p) => p.rolle === 'hauptmieter') ?? liste[0] ?? m.hauptmieter ?? null;
  const name = wer ? vollerName(wer) : '';
  return name || 'ohne Namen';
}

/** Die Mietverhaeltnisse einer Wohnung, so viel wie die Folge braucht. */
export function mietzeitenAus(einheit: Einheit): Mietzeit[] {
  return einheit.mietverhaeltnisse.map((m: Mietverhaeltnis) => ({
    id: m.id, beginn: m.beginn, ende: m.ende, mieter: mieterName(m),
  }));
}

/** Ein Feld des Vorschlags als Text, oder null. */
type Felder = Record<string, { wert: string | number | null } | undefined>;
function text(felder: Felder, name: string): string | null {
  const w = felder[name]?.wert;
  return w === null || w === undefined || w === '' ? null : String(w);
}

/**
 * Die Mieter eines Vertrags als Personen fuer den Abgleich. ADR 0223.
 *
 * E-Mail, IBAN und Telefon liest der Fragebogen je Vertrag und nicht je
 * Mieter. Jeder Mieter des Vertrags traegt sie deshalb fuer den Abgleich;
 * dieselbe Person ist trotzdem nur, wessen Name dazu passt.
 */
export function personenDesVertrags(
  mieter: readonly Namensteile[],
  felder: Felder,
): Person[] {
  return mieter
    .filter((m) => vollerName(m) !== '')
    .map((m) => ({
      vorname: m.vorname ?? null,
      nachname: m.nachname ?? null,
      iban: text(felder, 'mieter_iban'),
      email: text(felder, 'mieter_email'),
      telefon: text(felder, 'mieter_telefon'),
    }));
}

/** Die Mieter eines gespeicherten Mietverhaeltnisses: die Liste, sonst der Hauptmieter. */
function mieterVon(mv: Mietverhaeltnis): Person[] {
  const liste: readonly Mieterzeile[] = mv.mieter?.length
    ? mv.mieter
    : (mv.hauptmieter ? [{ ...mv.hauptmieter, rolle: 'hauptmieter' }] : []);
  return liste.filter((p) => vollerName(p) !== '');
}

/** Welche Person des Vertrags an einem Mietverhaeltnis dieselbe ist, oder keine. */
function dieselbeAn(mv: Mietverhaeltnis, personen: readonly Person[]): Person | null {
  for (const q of personen) {
    if (mieterVon(mv).some((p) => gleichePerson(p, q))) return q;
  }
  return null;
}

/**
 * Welches Haus und welche Wohnung die gelesenen Felder meinen, gegen einen
 * geladenen Bestand. Rein bis auf `heute`, das hereingereicht wird.
 *
 * Die Wohnung wird nur im vorgeschlagenen Haus gesucht. Waehlt der Vermieter
 * ein anderes, gibt es fuer die Wohnung keinen Vorschlag.
 *
 * Zuerst ueber die Lage (ADR 0213). Passt sie nicht, seit ADR 0223 ueber die
 * Mieter des Vertrags (`personen`, siehe `personenDesVertrags`) und ueber
 * aneinander anschliessende Zeitraeume -- dort bestaetigt das Zeichen nur die
 * eine Einheit, die die Lage uebrig laesst, und waehlt nie.
 *
 * `kopfId` ist der Kopf des Vertrags selbst. Ein Mietverhaeltnis, das schon
 * aus ihm entstanden ist, ist kein Zeichen fuer ihn: sonst fuehrte ein
 * uebernommener Vertrag ueber seinen eigenen Mieter zu sich zurueck
 * (Durchsicht vom 2026-09-29).
 */
export function zuordnungAusBestand(
  objekte: readonly Objekt[],
  felder: Felder,
  tag: string,
  personen: readonly Person[] = [],
  kopfId: string | null = null,
): Zuordnungsvorschlag {
  // Das Haus nach der einen Regel fuer Anschriften (ADR 0228): Strasse und
  // Hausnummer entscheiden, Postleitzahl und Ort bestaetigen nur.
  const suche = sucheHausZumVertrag(objekte, felder);
  const objekt = suche.haus;
  const erkennung = suche.erkennung;
  if (!objekt) return { objekt: null, einheit: null, erkennung, einheit_erkennung: null };

  const haus = objekte.find((o) => o.id === objekt.objekt_id);
  if (!haus) return { objekt, einheit: null, erkennung, einheit_erkennung: null };
  const wohnung = wohnungImObjekt(haus, felder, tag, personen, kopfId);
  return { objekt, einheit: wohnung.einheit, erkennung, einheit_erkennung: wohnung.erkennung };
}

/** Wie der Vertrag in den Saetzen der Erkennung heisst. Aus ihm kann eine Einheit entstehen. */
const VERTRAG = { zweck: 'anlegen', wer: 'Der Vertrag', wo: 'Im Vertrag' } as const;

/**
 * Ein Vormieter ohne Pruefseite nur ueber die Lage (ADR 0336, Punkt 3): kam
 * der Vorschlag ueber Mieter oder Zeitraum, gilt ein vorlaeufiges Ende als
 * Aenderung, wie vor ADR 0336. Rein.
 */
export function vormieterNurUeberLage(
  plan: Zusammenlegung | null,
  grund: 'lage' | 'mieter' | 'zeitraum',
): Zusammenlegung | null {
  if (plan === null || plan.art !== 'anhaengen' || grund === 'lage' || !plan.ende_vorlaeufig) return plan;
  return { ...plan, aendert: true };
}

/**
 * Welche Einheit eines Objekts der Vertrag meint: der Vorschlag und dieselbe
 * Antwort in der Form aus ADR 0294. Issue #740.
 *
 * Gefragt von `zuordnungAusBestand` fuer das erkannte Objekt und von der
 * Rueckfrage zum Objekt (ADR 0297) fuer das genannte: hat der Vermieter das
 * Objekt genannt, wird die Einheit in ihm gesucht. Bis #740 hiess sie
 * `einheitImObjekt` und lieferte nur den Vorschlag.
 *
 * Zuerst die eine Regel fuer die Wohnung (`erkenneWohnung`, Zweck `anlegen`).
 * Ist sie nicht sicher, seit ADR 0223 die Mieter des Vertrags und aneinander
 * anschliessende Zeitraeume: dort bestaetigt das Zeichen nur die eine
 * Einheit, die die Lage uebrig laesst, und waehlt nie
 * (`schlageWohnungUeberMieterVor`). Bestaetigt es eine, ist die Erkennung
 * `sicher` mit dem Satz des Zeichens und der Lage als Abweichung, wo sie
 * anders geschrieben ist: vorbelegt war sie schon vor #740.
 *
 * `einheit` steht genau dann, wenn die Erkennung `sicher` ist, und nennt
 * dieselbe Einheit. Ist sie nicht sicher, bleibt das Feld leer, und die
 * Erkennung nennt die naechstliegende oder mehrere; "neu anlegen" ist nur
 * vorzuwaehlen, wenn es keine Kandidatin gibt: das Objekt hat keine Einheit
 * (Lasse, 2026-10-05), oder jede widerspricht eindeutig (Lasse, 2026-10-07).
 */
export function wohnungImObjekt(
  haus: Objekt,
  felder: Felder,
  tag: string,
  personen: readonly Person[] = [],
  kopfId: string | null = null,
): { einheit: Einheitsvorschlag | null; erkennung: Wohnungserkennung } {
  const beginn = text(felder, 'beginn');
  const ende = text(felder, 'ende');
  const lage = text(felder, 'einheit_bezeichnung');
  const etage = gelesenesStockwerk(felder);
  const nummer = klareWohnungsnummer(felder);

  const erkannt = erkenneWohnung({ bezeichnung: lage, etage, nummer }, haus.einheiten, VERTRAG);
  const ueberLage = erkannt.antwort === 'sicher' ? erkannt : null;
  const eigenes = (mv: Mietverhaeltnis) => kopfId !== null && mv.beleg_id === kopfId;
  const mitDerselbenPerson = new Map<string, string>();
  if (!ueberLage) {
    for (const e of haus.einheiten) {
      for (const mv of e.mietverhaeltnisse) {
        if (eigenes(mv)) continue;
        const q = dieselbeAn(mv, personen);
        if (q) mitDerselbenPerson.set(mv.id, vollerName(q));
      }
    }
  }
  // Eine Einheit mit anderer Wohnungsnummer ist sicher eine andere (ADR 0390);
  // auch Mieter und Zeitraum fuehren nicht zu ihr.
  const ohneAndereNummer = haus.einheiten.filter((e) => !andereWohnungsnummer(nummer, e.wohnungsnummer));
  const ueberMieter = ueberLage ? null : schlageWohnungUeberMieterVor(
    { lage, etage, beginn, ende },
    ohneAndereNummer.map((e) => ({
      id: e.id, bezeichnung: e.bezeichnung, etage: e.etage,
      mietzeiten: mietzeitenAus({ ...e, mietverhaeltnisse: e.mietverhaeltnisse.filter((mv) => !eigenes(mv)) }),
    })),
    mitDerselbenPerson,
  );
  const wohnung = ueberLage
    ? { einheit_id: ueberLage.kandidat!, satz: ueberLage.satz, grund: 'lage' as const }
    : ueberMieter
      ? { einheit_id: ueberMieter.einheit_id, satz: ueberMieter.satz, grund: ueberMieter.zeichen }
      : null;
  if (!wohnung) return { einheit: null, erkennung: erkannt };

  const einheit = haus.einheiten.find((e) => e.id === wohnung.einheit_id)!;
  const erkennung: Wohnungserkennung = ueberLage ?? {
    antwort: 'sicher', kandidat: einheit.id, kandidaten: [], satz: wohnung.satz,
    abweichungen: [{
      feld: 'lage',
      gelesen: [lage, etage].filter((t): t is string => t !== null).join(', '),
      bestand: [einheit.bezeichnung, einheit.etage].filter((t) => t && t.trim()).join(', '),
    }],
    bestaetigt: [], berichtigen: false, sonst: erkannt.sonst,
  };
  const mieter = `${text(felder, 'mieter_vorname') ?? ''} ${text(felder, 'mieter_nachname') ?? ''}`.trim()
    || 'ohne Namen';
  const geplant = beginn && einheit.mietverhaeltnisse.length
    ? planeZusammenlegung({ beginn, ende, mieter }, mietzeitenAus(einheit), tag, grenzeDesHauses(haus, tag))
    : null;
  // Ohne Pruefseite geht ein Vormieter nur, wenn die Lage die Wohnung traegt
  // (ADR 0336, Punkt 3). Kam der Vorschlag ueber Mieter oder Zeitraum, bleibt
  // das vorlaeufige Ende eine Aenderung, die der Vermieter bestaetigt.
  const zusammenlegung = vormieterNurUeberLage(geplant, wohnung.grund);

  return { einheit: { ...wohnung, zusammenlegung }, erkennung };
}

/**
 * Die Wohnungsnummer des Vertrags, wenn sie klar gelesen ist, sonst null.
 * Nur eine klar gelesene heisst bei anderer Nummer sicher eine andere
 * Einheit (Durchsicht zu ADR 0390, Befund 3). Rein.
 */
export function klareWohnungsnummer(felder: Felder): string | null {
  const f = felder.wohnungsnummer as GemessenesFeld | undefined;
  return f && vertragsfeldZustand(f) === 'klar' ? text(felder, 'wohnungsnummer') : null;
}

/** Ob zwei Wohnungsnummern beide dastehen und verschieden sind (ADR 0390). Rein. */
export function andereWohnungsnummer(a: string | null | undefined, b: string | null | undefined): boolean {
  const x = nummernform(a);
  const y = nummernform(b);
  return x !== '' && y !== '' && x !== y;
}

/**
 * Das gelesene Stockwerk, soweit die Erkennung es braucht (ADR 0390, Issue
 * #911): nur, wenn die Lage selbst kein Geschoss nennt ("links", das Geschoss
 * steht getrennt). Nennt sie eines, gilt die Lage, und eine verlesene Etage
 * ("21. Obergeschoss" statt "1.") macht sie nicht mehr unlesbar. Lasse am
 * 2026-10-16: die Etage ist nur ein Hilfsmittel zur Lage. Rein.
 */
export function gelesenesStockwerk(felder: Felder): string | null {
  const etage = text(felder, 'einheit_etage');
  if (etage === null) return null;
  return zerlegeLage(text(felder, 'einheit_bezeichnung'), null)?.geschoss ? null : etage;
}

/**
 * Die Wohnung, die der Vermieter auf die Rueckfrage zur Wohnung genannt hat
 * (ADR 0351), mit dem, was mit ihren Mietern geschieht. Rein.
 *
 * Wie das Ende von `wohnungImObjekt`, nur ohne Suche: die Wohnung steht fest.
 * Sie gilt wie eine an der Lage erkannte (`grund` `lage`): der Vermieter hat
 * selbst gesagt, dass es dieselbe ist, also geht ein Vormieter mit
 * vorlaeufigem Ende wie in ADR 0336 ohne Pruefseite. Null, wenn es die Wohnung
 * im Haus nicht gibt.
 */
export function wohnungGewaehlt(
  haus: Objekt,
  felder: Felder,
  tag: string,
  einheitId: string,
): Einheitsvorschlag | null {
  const einheit = haus.einheiten.find((e) => e.id === einheitId);
  if (!einheit) return null;
  const beginn = text(felder, 'beginn');
  const ende = text(felder, 'ende');
  const mieter = `${text(felder, 'mieter_vorname') ?? ''} ${text(felder, 'mieter_nachname') ?? ''}`.trim()
    || 'ohne Namen';
  const geplant = beginn && einheit.mietverhaeltnisse.length
    ? planeZusammenlegung({ beginn, ende, mieter }, mietzeitenAus(einheit), tag, grenzeDesHauses(haus, tag))
    : null;
  return {
    einheit_id: einheit.id,
    // Platzhalter, Meldungsdurchsicht.
    satz: 'Sie haben die Einheit genannt.',
    grund: 'lage',
    zusammenlegung: vormieterNurUeberLage(geplant, 'lage'),
  };
}

/** Die Suche nach dem Haus aus der Anschrift, die der Vertrag selbst nennt. */
function sucheHausZumVertrag(objekte: readonly Objekt[], felder: Felder) {
  return hausZurAnschrift(objekte, {
    strasse: text(felder, 'objekt_strasse'),
    hausnummer: text(felder, 'objekt_hausnummer'),
    plz: text(felder, 'objekt_plz'),
    ort: text(felder, 'objekt_ort'),
  });
}

/**
 * Das Haus zu einer Anschrift, wie beim Vertrag (Zweck `anlegen`). Auch fuer
 * die Anschrift nach den Antworten der Kurzabfrage (Durchsicht zu ADR 0390,
 * Befund 2). Rein.
 */
export function hausZurAnschrift(objekte: readonly Objekt[], anschrift: GeleseneAnschrift) {
  return sucheHaus(
    anschrift,
    objekte.map((o): Hauskandidat => ({ id: o.id, strasse: o.strasse, hausnummer: o.hausnummer, plz: o.plz, ort: o.ort })),
    // Aus dem Vertrag kann ein Objekt entstehen (Lasse, 2026-10-06).
    { wer: 'Der Vertrag', zweck: 'anlegen' },
  );
}

/** Die Zeilen `objekt` als Kandidaten fuer `sucheHaus`. Rein. */
export function hauskandidatenAus(zeilen: readonly Record<string, unknown>[]): Hauskandidat[] {
  return zeilen.map((o): Hauskandidat => ({
    id: String(o.id),
    strasse: (o.strasse as string | null) ?? null,
    hausnummer: (o.hausnummer as string | null) ?? null,
    plz: (o.plz as string | null) ?? null,
    ort: (o.ort as string | null) ?? null,
  }));
}

/**
 * Welches Objekt eine gelesene Anschrift meint, in der Form aus ADR 0294.
 * Dieselbe Regel wie beim Vertrag (`sucheHaus`, ADR 0228). Ohne gelesene
 * Anschrift (null) ist die Antwort "nicht sicher" ohne Kandidat, mit dem Satz,
 * dass keine Strasse gelesen war. Rein. Issue #729.
 */
export function erkenneHaus(
  gelesen: GeleseneAnschrift | null,
  bestand: readonly Hauskandidat[],
  wer: string,
): Hauserkennung {
  const anschrift = gelesen ?? { strasse: null, hausnummer: null, plz: null, ort: null };
  // Zuordnen: aus diesen Dokumenten entsteht nie ein Objekt (Lasse, 2026-10-06).
  return sucheHaus(anschrift, bestand, { wer, zweck: 'zuordnen' }).erkennung;
}

/**
 * Die Objekte des Vermieters als Kandidaten, aus der Datenbank. Null: der
 * Bestand liess sich nicht lesen. Die Erkennung ist eine Hilfe und kein Grund,
 * eine Seite scheitern zu lassen; wer ohne Pruefseite uebernimmt, nimmt null
 * als "nicht sicher".
 */
export async function ladeHauskandidaten(angemeldet: Angemeldet): Promise<Hauskandidat[] | null> {
  const bestand = await angemeldet.client.from('objekt').select('id, strasse, hausnummer, plz, ort');
  if (bestand.error || !bestand.data) {
    if (bestand.error) console.error(`Objekte für die Erkennung lesen: ${bestand.error.message}`);
    return null;
  }
  return hauskandidatenAus(bestand.data as Record<string, unknown>[]);
}

/**
 * Die Objekte, auf die die Anschrift des Vertrags passt, wenn es mehrere sind
 * und `zuordnungAusBestand` deshalb keines vorschlaegt. Leer sonst. Issue #86,
 * Punkt 2: dieselbe Regel, nur mit der Auskunft, warum sie schweigt.
 */
export function mehrereHaeuserZumVertrag(objekte: readonly Objekt[], felder: Felder): string[] {
  return sucheHausZumVertrag(objekte, felder).mehrere;
}

/** Eine Zeile `objekt`, so viel wie der Name braucht. */
export type Objektzeile = {
  id: string; strasse: string; hausnummer: string; plz: string; ort: string;
  anschrift_nr: number | null; bezeichnung: string;
};

/**
 * Die passenden Objekte mit ihren Namen, in der Reihenfolge von `ids`.
 * Issue #86, Punkt 2.
 *
 * Der Name ist der der Dokumentnamen (`hausnamen`), gebildet ueber den
 * **ganzen** Bestand, denn ob ein Objekt eine Kennung braucht, haengt an den
 * anderen. Heissen danach zwei der passenden immer noch gleich -- zwei
 * gleichnamige Haeuser in zwei Orten --, stehen Postleitzahl und Ort dahinter.
 */
export function passendeAus(ids: readonly string[], bestand: readonly Objektzeile[]): PassendesObjekt[] {
  const namen = hausnamen(bestand);
  const jeKennung = new Map(bestand.map((o) => [o.id, o]));
  const gefunden = ids.map((id) => jeKennung.get(id)).filter((o): o is Objektzeile => o !== undefined);
  const zaehler = new Map<string, number>();
  for (const o of gefunden) {
    const n = namen.get(o.id) ?? '';
    zaehler.set(n, (zaehler.get(n) ?? 0) + 1);
  }
  return gefunden.map((o) => {
    const name = namen.get(o.id) ?? '';
    const ort = `${o.plz} ${o.ort}`.trim();
    return {
      objekt_id: o.id,
      name: (zaehler.get(name) ?? 0) > 1 && ort !== '' ? `${name}, ${ort}` : name,
      bezeichnung: o.bezeichnung,
    };
  });
}

/**
 * Wie `passendeAus`, mit dem Bestand aus der Datenbank. Laesst er sich nicht
 * lesen, kommt eine leere Liste: der Hinweis ist eine Hilfe und kein Grund,
 * den Vorschlag scheitern zu lassen.
 */
export async function ladePassendeObjekte(
  angemeldet: Angemeldet,
  ids: readonly string[],
): Promise<PassendesObjekt[]> {
  if (ids.length < 2) return [];
  const bestand = await angemeldet.client.from('objekt')
    .select('id, strasse, hausnummer, plz, ort, anschrift_nr, bezeichnung');
  if (bestand.error) {
    console.error(`Passende Objekte lesen: ${bestand.error.message}`);
    return [];
  }
  return passendeAus(ids, bestand.data.map(alsObjektzeile));
}

/** Eine rohe Zeile `objekt` als `Objektzeile`. */
export function alsObjektzeile(o: Record<string, unknown>): Objektzeile {
  return {
    id: String(o.id),
    strasse: String(o.strasse ?? ''),
    hausnummer: String(o.hausnummer ?? ''),
    plz: String(o.plz ?? ''),
    ort: String(o.ort ?? ''),
    anschrift_nr: o.anschrift_nr === null || o.anschrift_nr === undefined ? null : Number(o.anschrift_nr),
    bezeichnung: String(o.bezeichnung ?? ''),
  };
}

// --- Hinweise vor dem Uebernehmen -------------------------------------------

/** TT.MM.JJJJ fuer die Saetze. */
function datumText(datum: string): string {
  const [j, m, t] = datum.split('-');
  return `${t}.${m}.${j}`;
}

/**
 * Was der Vermieter vor dem Uebernehmen wissen sollte, weil der Bestand es
 * sagt und der Vertrag nicht. ADR 0223, Issue #466. Leichte Hinweise nach
 * ADR 0155 (`nur_auffaellig`): sie widersprechen nichts, sie erklaeren. Der
 * Pruefbildschirm zeigt sie bei den uebrigen Befunden.
 *
 * - **Dieselbe Person hat schon ein laufendes Mietverhaeltnis**, das sich mit
 *   diesem Vertrag ueberschneidet. Ausgenommen ist die Einheit, die ueber die
 *   Lage vorgeschlagen ist -- dort regelt es die Zusammenlegung. Kam der
 *   Vorschlag ueber den Mieter oder den Zeitraum, steht der Hinweis auch
 *   dort: er ist dann die Probe auf den Vorschlag (Durchsicht vom
 *   2026-09-29). Am 2026-09-29 hatte eine Mieterin so zwei laufende
 *   Mietverhaeltnisse.
 * - **Eine Einheit mit derselben Lage besteht schon**, und vorgeschlagen ist
 *   keine: der Pruefbildschirm belegt dann "neu anlegen" vor. Am 2026-09-29
 *   entstand so eine zweite Dachgeschosswohnung. Nicht mehr nach der
 *   Uebernahme: dann liegt der Vertrag schon in einer Einheit.
 *
 * Das Mietverhaeltnis, das aus diesem Vertrag selbst entstanden ist
 * (`beleg_id` gleich `kopfId`), ist kein zweites: nach der Uebernahme holt
 * die Oberflaeche den Vorschlag weiter, und bis zur Durchsicht vom 2026-09-29
 * meldete er dann das eigene Mietverhaeltnis als laufendes.
 */
export function hinweiseZurZuordnung(
  objekte: readonly Objekt[],
  felder: Felder,
  personen: readonly Person[],
  zuordnung: Zuordnungsvorschlag,
  tag: string,
  kopfId: string | null = null,
): Befund[] {
  const hinweise: Befund[] = [];
  const beginn = text(felder, 'beginn');
  const ende = text(felder, 'ende');
  const ueberLage = zuordnung.einheit?.grund === 'lage' ? zuordnung.einheit.einheit_id : null;
  // Hat die vorgeschlagene Wohnung schon einen Nachfolger, ist dieser Vertrag
  // der eines Vormieters, und den uebernimmt die Zusammenlegung als beendetes
  // Mietverhaeltnis (ADR 0336, Punkt 3). Der Rat zu „Mieter ausgezogen“ fuehrte
  // dann auf einen Weg, der fuer diesen Fall nicht gedacht ist (Issue #913);
  // er entfaellt hier, sein Wortlaut bleibt fuer alle anderen Faelle.
  // Nur ueber die Lage: kam der Vorschlag ueber die Person, ist der Hinweis
  // die Probe auf ihn (Durchsicht vom 2026-09-29).
  const zielEinheit = ueberLage !== null
    ? objekte.flatMap((o) => o.einheiten).find((e) => e.id === ueberLage) ?? null
    : null;
  const nachfolgerBekannt = beginn !== null && zielEinheit !== null
    && zielEinheit.mietverhaeltnisse.some((m) => m.beginn > beginn && (kopfId === null || m.beleg_id !== kopfId));

  const gemeldet = new Set<string>();
  for (const o of objekte) {
    for (const e of o.einheiten) {
      if (e.id === ueberLage) continue;
      for (const mv of e.mietverhaeltnisse) {
        if (kopfId !== null && mv.beleg_id === kopfId) continue;
        if (istBeendet(mv.ende, tag)) continue;
        const ueberschneidet = beginn === null
          || (mv.beginn <= (ende ?? '9999-12-31') && (mv.ende ?? '9999-12-31') >= beginn);
        if (!ueberschneidet) continue;
        const q = dieselbeAn(mv, personen);
        if (!q || gemeldet.has(mv.id)) continue;
        gemeldet.add(mv.id);
        const name = vollerName(q);
        const aelter = beginn !== null && beginn < mv.beginn;
        if (aelter && nachfolgerBekannt) continue;
        hinweise.push({
          feld: 'mieter',
          gewicht: 'leicht',
          art: 'vertrag_mieter_laeuft_schon',
          herkunft: 'nur_auffaellig',
          // Der Widerspruch ist dieses eine Mietverhaeltnis. Eine Antwort
          // darauf gilt nicht fuer ein anderes (ADR 0256).
          bezug: mv.id,
          text: `${name} hat bereits ein laufendes Mietverhältnis: Einheit „${e.bezeichnung}“, `
            + `${`${o.strasse} ${o.hausnummer}`.trim()}, seit dem ${datumText(mv.beginn)}. `
            + `Mit diesem Vertrag hätte ${name} zwei. `
            + (aelter
              ? 'Gilt dieser Vertrag nicht mehr, nutzen Sie ‚Mieter ausgezogen‘.'
              : 'Ist die Person von dort umgezogen, fehlt dort das Ende.'),
        });
      }
    }
  }

  // Ist der Vertrag schon uebernommen, liegt er in einer Einheit, und zu
  // waehlen gibt es nichts mehr (zweite Durchsicht vom 2026-09-29).
  const uebernommen = kopfId !== null && objekte.some((o) => o.einheiten.some((e) =>
    e.mietverhaeltnisse.some((mv) => mv.beleg_id === kopfId)));
  if (zuordnung.objekt && !zuordnung.einheit && !uebernommen) {
    const haus = objekte.find((o) => o.id === zuordnung.objekt!.objekt_id);
    const gelesen = zerlegeLage(text(felder, 'einheit_bezeichnung'), gelesenesStockwerk(felder));
    const nummer = klareWohnungsnummer(felder);
    const gleiche = !haus || !gelesen ? [] : haus.einheiten.filter((e) => {
      // Eine andere Wohnungsnummer ist eine andere Einheit (ADR 0390).
      if (andereWohnungsnummer(nummer, e.wohnungsnummer)) return false;
      const l = zerlegeLage(e.bezeichnung, e.etage);
      return l !== null && nennenBeide(gelesen, l) && vereinbareLage(gelesen, l);
    });
    if (gleiche.length) {
      hinweise.push({
        feld: 'einheit',
        gewicht: 'leicht',
        art: 'vertrag_lage_vorhanden',
        herkunft: 'nur_auffaellig',
        // Der Widerspruch sind genau diese Einheiten. Kommt eine dazu, ist es
        // eine neue Frage (ADR 0256).
        bezug: gleiche.map((e) => e.id).sort().join(','),
        text: gleiche.map((e) => wohntDort(e, tag, kopfId)).join(' '),
      });
    }
  }

  return hinweise;
}

/**
 * Wer laut bestaetigten Vertraegen heute in einer Einheit wohnt, als Satz.
 * Wortlaut von Lasse vom 2026-10-02 (ADR 0256, Punkt 7): der Vermieter
 * erkennt eine Einheit an ihrem Mieter schneller als an ihrer Lage.
 */
function wohntDort(e: Einheit, tag: string, kopfId: string | null): string {
  const laufend = e.mietverhaeltnisse.filter((mv) => (kopfId === null || mv.beleg_id !== kopfId)
    && mv.beginn <= tag && !istBeendet(mv.ende, tag));
  const namen = [...new Set(laufend.flatMap((mv) => mieterVon(mv).map((p) => vollerName(p))))];
  if (namen.length === 0) {
    return `„${e.bezeichnung}“ gibt es schon, laut Ihren Angaben ist sie derzeit nicht vermietet.`;
  }
  const vertrag = laufend.length === 1 ? 'einem bereits bestätigten Mietvertrag' : 'bereits bestätigten Mietverträgen';
  return `In „${e.bezeichnung}“ ${namen.length === 1 ? 'wohnt' : 'wohnen'} laut ${vertrag} derzeit `
    + `${aufzaehlung(namen)}.`;
}

// --- Messung ----------------------------------------------------------------

/** Eine Zeile in `zuordnungsabgleich`, ohne Nutzer und Beleg. */
export type Zuordnungszeile = {
  /** `mietverhaeltnis` seit ADR 0265: zu einem Erhoehungsschreiben. */
  art: 'haus' | 'wohnung' | 'mehrheit' | 'mietverhaeltnis';
  gelesen: string | null;
  vorgeschlagen: string | null;
  gewaehlt: string | null;
  eingegeben: string | null;
  ausgang: 'bestaetigt' | 'anders_gewaehlt' | 'getrennt' | 'ohne_vorschlag_gewaehlt' | 'ohne_vorschlag_neu';
  fehler_name: number | null;
  endung_gelesen: string | null;
  endung_gesetzt: string | null;
  grund: string | null;
  /**
   * Ob das gewaehlte Objekt beim Oeffnen schon im Feld stand (true) oder der
   * Vermieter es selbst gesetzt hat (false). Null oder fehlend: nicht
   * gemeldet. Nur die Seite weiss es; Migration 0103, Issue #794.
   */
  vorbelegt?: boolean | null;
};

/** Was der Vermieter gewaehlt hat: ein vorhandenes oder die Angaben eines neuen. */
export type Wahl = {
  objekt: Objekt | null;
  objekt_neu: Pick<Objekteingabe, 'strasse' | 'hausnummer' | 'plz' | 'ort'> | null;
  einheit: Einheit | null;
  einheit_neu: Pick<Einheitseingabe, 'bezeichnung' | 'etage'> | null;
};

export function anschriftzeile(
  a: { strasse?: string | null; hausnummer?: string | null; plz?: string | null; ort?: string | null },
): string | null {
  const zeile = [`${a.strasse ?? ''} ${a.hausnummer ?? ''}`.trim(), `${a.plz ?? ''} ${a.ort ?? ''}`.trim()]
    .filter(Boolean).join(', ');
  return zeile || null;
}

function lagezeile(bezeichnung: string | null | undefined, etage: string | null | undefined): string | null {
  const zeile = [bezeichnung, etage].filter((t) => t && t.trim()).join(', ');
  return zeile || null;
}

export function ausgang(vorgeschlagenId: string | null, gewaehltId: string | null): Zuordnungszeile['ausgang'] {
  if (vorgeschlagenId === null) return gewaehltId === null ? 'ohne_vorschlag_neu' : 'ohne_vorschlag_gewaehlt';
  if (gewaehltId === null) return 'getrennt';
  return gewaehltId === vorgeschlagenId ? 'bestaetigt' : 'anders_gewaehlt';
}

/**
 * Die beiden Messzeilen einer Uebernahme: Haus und Wohnung. ADR 0213, Punkt 6.
 *
 * Auch ohne Vorschlag, und gerade dann: ein Vertrag ohne Vorschlag, bei dem
 * der Vermieter ein vorhandenes Haus waehlt, ist der verpasste Vorschlag, und
 * die Lesefehler zwischen dem Gelesenen und dem Gewaehlten zeigen, wie weit
 * die Schwelle daneben lag.
 */
export function zuordnungszeilen(
  objekte: readonly Objekt[],
  felder: Felder,
  vorher: Zuordnungsvorschlag,
  wahl: Wahl,
): Zuordnungszeile[] {
  const gelesenStrasse = text(felder, 'objekt_strasse');
  const vorgeschlagenesHaus = vorher.objekt ? objekte.find((o) => o.id === vorher.objekt!.objekt_id) ?? null : null;
  const vergleichsHaus = wahl.objekt ?? vorgeschlagenesHaus;
  const v = vergleichsHaus ? vergleicheStrassen(gelesenStrasse, vergleichsHaus.strasse) : null;

  const haus: Zuordnungszeile = {
    art: 'haus',
    gelesen: anschriftzeile({
      strasse: gelesenStrasse, hausnummer: text(felder, 'objekt_hausnummer'),
      plz: text(felder, 'objekt_plz'), ort: text(felder, 'objekt_ort'),
    }),
    vorgeschlagen: vorgeschlagenesHaus ? anschriftzeile(vorgeschlagenesHaus) : null,
    gewaehlt: wahl.objekt ? anschriftzeile(wahl.objekt) : null,
    eingegeben: wahl.objekt_neu ? anschriftzeile(wahl.objekt_neu) : null,
    ausgang: ausgang(vorher.objekt?.objekt_id ?? null, wahl.objekt?.id ?? null),
    fehler_name: v?.fehler ?? null,
    endung_gelesen: v?.endung_gelesen ?? null,
    endung_gesetzt: v?.endung_gesetzt ?? null,
    grund: vorher.objekt?.satz ?? null,
  };

  const vorgeschlageneEinheit = vorher.einheit && vorgeschlagenesHaus
    ? vorgeschlagenesHaus.einheiten.find((e) => e.id === vorher.einheit!.einheit_id) ?? null
    : null;
  const wohnung: Zuordnungszeile = {
    art: 'wohnung',
    gelesen: lagezeile(text(felder, 'einheit_bezeichnung'), text(felder, 'einheit_etage')),
    vorgeschlagen: vorgeschlageneEinheit ? lagezeile(vorgeschlageneEinheit.bezeichnung, vorgeschlageneEinheit.etage) : null,
    gewaehlt: wahl.einheit ? lagezeile(wahl.einheit.bezeichnung, wahl.einheit.etage) : null,
    eingegeben: wahl.einheit_neu ? lagezeile(wahl.einheit_neu.bezeichnung, wahl.einheit_neu.etage) : null,
    ausgang: ausgang(vorher.einheit?.einheit_id ?? null, wahl.einheit?.id ?? null),
    fehler_name: null,
    endung_gelesen: null,
    endung_gesetzt: null,
    grund: vorher.einheit?.satz ?? null,
  };

  return [haus, wohnung];
}

/**
 * Die Messzeile zum Vorschlag der Mehrheit, wenn einer dastand. ADR 0235,
 * Festlegung: ob der Vermieter die Schreibweise genommen hat, die die
 * Mehrheit der Dokumente desselben Hauses liest, damit die Schwelle an echten
 * Faellen nachgestellt werden kann.
 *
 * Genommen (`bestaetigt`) heisst: die Strasse des Hauses, das er waehlt oder
 * anlegt, ist nach der Umformung Zeichen fuer Zeichen die vorgeschlagene.
 * Sonst `anders_gewaehlt`. Die Lesefehler stehen zwischen dem Gelesenen und
 * dem Vorschlag.
 */
export function mehrheitszeile(
  mehrheit: { gelesen: string; vorschlag: string; satz: string } | null,
  wahl: Pick<Wahl, 'objekt' | 'objekt_neu'>,
): Zuordnungszeile[] {
  if (mehrheit === null) return [];
  const genommen = wahl.objekt?.strasse ?? wahl.objekt_neu?.strasse ?? null;
  const v = vergleicheStrassen(mehrheit.gelesen, mehrheit.vorschlag);
  return [{
    art: 'mehrheit',
    gelesen: mehrheit.gelesen,
    vorgeschlagen: mehrheit.vorschlag,
    gewaehlt: wahl.objekt?.strasse ?? null,
    eingegeben: wahl.objekt_neu?.strasse ?? null,
    ausgang: genommen !== null && vergleicheStrassen(genommen, mehrheit.vorschlag).buchstabengleich
      ? 'bestaetigt' : 'anders_gewaehlt',
    fehler_name: v.fehler,
    endung_gelesen: v.endung_gelesen,
    endung_gesetzt: v.endung_gesetzt,
    grund: mehrheit.satz,
  }];
}

/**
 * Legt die Messzeilen ab. Wie beim Feldabgleich (ADR 0173): die Messung ist
 * die Nebensache. Schlaegt sie fehl, ist die Uebernahme trotzdem geschehen,
 * und der Fehler geht auf die Serverkonsole.
 */
export async function halteZuordnungFest(
  angemeldet: Angemeldet,
  belegId: string,
  zeilen: readonly Zuordnungszeile[],
): Promise<void> {
  if (!zeilen.length) return;
  const { client, benutzerId } = angemeldet;
  const geschrieben = await client.from('zuordnungsabgleich').insert(
    zeilen.map((z) => ({ ...z, benutzer_id: benutzerId, beleg_id: belegId })),
  );
  if (geschrieben.error) {
    console.error(`Zuordnungsabgleich ablegen: ${geschrieben.error.message}`);
  }
}
