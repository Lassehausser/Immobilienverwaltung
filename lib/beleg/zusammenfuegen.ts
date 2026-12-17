// Welche Blaetter eines gelesenen Stapels ein Dokument bilden. ADR 0278.
//
// Zwei Stufen, und diese Datei haelt alles daran, was ohne Datenbank, ohne Netz
// und ohne Uhr zu entscheiden ist:
//
//   1. **Die Regeln.** `regelvorschlag()` spielt das Verbinden nach, das der
//      Server bis zum 2026-10-14 beim Lesen Blatt fuer Blatt machte (ADR 0088,
//      0115, 0218) — ueber den ganzen Stapel und mit allen Blaettern gelesen.
//      Das Urteil je Blatt faellt `urteileAnschluss()`. Seit ADR 0362 sucht
//      kein Blatt mehr beim Lesen an, und dies ist der einzige Ort des Urteils.
//   2. **Das Modell.** `modelleingabe()` baut, was ein Sprachmodell bekommt:
//      gelesenen Text und gelesene Angaben jeder Seite und den Vorschlag der
//      Regeln, keine Bilder. `liesModellantwort()` nimmt seine Antwort an,
//      `wendeGrenzenAn()` haelt sie gegen die harten Grenzen.
//
// Dazu die fehlenden Seiten (`fehlendeSeiten`, `befundFehlendeSeiten`), die als
// Hinweis an der Lesung eines Dokuments stehen und nichts sperren.
//
// **Kein Modell rechnet hier** (Regel 3). Das Modell ordnet Blaetter
// Dokumenten zu; Betraege, Umlage und Fristen sieht es nicht als Aufgabe.

import {
  artenVertraeglich, gehoertDazu, kennung, seitenangabe, wohnungskennung,
  GELOCKERTE_ARTEN, MERKMALE, SEITENWECHSEL, type Anschlussgrund, type Offenes,
} from './gruppierung.ts';
import { nennenBeide, vereinbareLage, zerlegeLage } from './wiedererkennung.ts';
import {
  gedruckteSeiten, grenzsignale, seitennummer, summe, GEWICHTE_FASSUNG,
  type Signal, type Signalblatt,
} from './grenzsignale.ts';
import type { Befund } from './pruefung.ts';
import { bogenDerLesung, type Lesebogen } from './weiche.ts';
import { istDokumentart, type Dokumentart } from './feldverzeichnis.ts';
import { artDerEinordnung } from './art.ts';
import { antwortetAuf, beginntSchreiben, briefdatumAus } from './briefe.ts';
import { gleicherLieferant, lieferantMitNamen } from '../zweite-quelle.ts';
import { festVerbunden, festVerbundenUeberArt, harteZeichen, type Dafuer, type Dagegen } from './harte-zeichen.ts';

export { beginntSchreiben };

/**
 * Der Vermerk an einem Blatt, das der Vermieter von Hand abgespalten hat
 * (ADR 0218, Entscheidung 9). Er steht in `anschluss_grund`. Hier, damit die
 * reine Pruefung ihn kennt; `lib/server/dokument.ts` reicht ihn weiter.
 */
export const VON_HAND_GELOEST = 'von_hand_geloest';

/** Der Anschlussgrund eines Blattes, das allein das Modell angeschlossen hat. ADR 0278. */
export const SPRACHMODELL = 'sprachmodell';

/**
 * Der Vermerk am Kopf eines Dokuments, das aus einem Zusammenfuegen kommt.
 * ADR 0278, Entscheidung 1.
 *
 * Er steht in `anschluss_grund` wie `VON_HAND_GELOEST`: Migration 0034 prueft
 * die Spalte nicht, und an einem Kopf ist sie sonst leer. Ein so vermerktes
 * Dokument ist fertig: ein zweiter Anstoss fuegt es nicht noch einmal
 * zusammen, und beim Lesen haengt sich nichts mehr von selbst daran.
 */
export const ZUSAMMENGEFUEGT = 'zusammengefuegt';

/**
 * Der Anschlussgrund eines Blattes, das der Vermieter von Hand an ein anderes
 * Dokument gehaengt hat. ADR 0302. Wie die beiden oben in `anschluss_grund`;
 * der Kopf traegt danach `ZUSAMMENGEFUEGT`.
 */
export const VON_HAND_VERBUNDEN = 'von_hand_verbunden';

/**
 * Der Anschlussgrund jedes Blattes, das an einem uebernommenen Mietvertrag
 * haengt, weil es nachgereicht wurde (ADR 0435, Punkt 7). Solange eines ihn
 * traegt, steht ein Nachtrag offen (`lib/server/nachtrag.ts`).
 */
export const NACHGEREICHT = 'nachgereicht';

/**
 * Derselbe Grund, wenn der Nachtrag erledigt ist (ADR 0435, Punkt 9). Nicht
 * `vom_nutzer_geprueft`: ein geprueftes Blatt braeuchte nach Migration 0047
 * je nach Art einen Bruttobetrag, und den hat eine Vertragsseite nicht.
 */
export const NACHGETRAGEN = 'nachgetragen';

// --- Umhaengen ------------------------------------------------------------------

/** Ein Blatt, wie das Umhaengen es liest. */
export type Umzuordnen = {
  id: string;
  /** Die bisherige Stelle im Dokument, null bei einem Blatt, das nie eine hatte. */
  seite: number | null;
  /** Der abgelegte Seitentext. Aus ihm kommt die gedruckte Seitenzahl. */
  text: string;
};

export type Neuordnung = {
  /** Die Blaetter in Leserichtung. Das erste ist der Kopf. */
  reihenfolge: string[];
  /** Was das Dokument ankuendigt, aus der ersten gedruckten Seitenangabe. */
  seitenErwartet: number | null;
};

/**
 * Die Reihenfolge eines Dokuments nach dem Umhaengen. Rein und ohne Datenbank.
 *
 * Bis zum 2026-10-05 stand diese Funktion in `lib/server/dokument.ts`; sie ist
 * hierher gezogen, weil der Regelvorschlag dasselbe Umhaengen nachspielt und
 * aus `lib/beleg/` nicht in den Schluesselraum greifen darf. Unveraendert.
 *
 * Die Blaetter mit gedruckter Seitenzahl stehen aufsteigend, die uebrigen in
 * ihrer bisherigen Reihenfolge dahinter. Das neue Blatt ohne Seitenzahl steht
 * **vorn**, wie das Urteil sagt — mit einer Ausnahme: traegt ein Blatt "Seite 1
 * von N", bleibt es vorn, und das neue Blatt kommt als erstes hinter die
 * gezaehlten. Mehr laesst sich ohne Sollwert nicht sagen, und geraten wird
 * nicht.
 *
 * Die Ausnahme ist der Fall aus Issue #461: der bisherige Kopf traegt "Seite 1
 * von 8", das neue Blatt gar keine Seitenzahl, und **der bisherige Kopf bleibt
 * der Kopf**. Die gedruckte Eins ist die Aussage des Dokuments, das Urteil
 * `vorne` eine Folgerung aus dem Textfluss; wo beide sich widersprechen, gilt
 * das Papier. Traegt der Kopf dagegen "Seite 2 von 8", widerspricht nichts dem
 * Urteil, und das neue Blatt wird Kopf — es ist die fehlende erste Seite
 * (Durchsicht zu ADR 0218, Punkt 4).
 *
 * Was angekuendigt ist, kommt aus der ersten gedruckten Seitenangabe in der
 * neuen Reihenfolge und nicht mehr aus dem neuen Blatt allein. Vorher fiel es
 * am 2026-09-29 von 8 auf null, weil das neue Blatt keine Angabe trug.
 */
export function ordneUm(blaetter: Umzuordnen[], neuesBlattId: string): Neuordnung {
  const gedruckt = (b: Umzuordnen): number | null => seitenangabe(b.text || null)?.seite ?? null;

  const mitZahl = blaetter.filter((b) => gedruckt(b) !== null)
    .sort((a, b) => (gedruckt(a) ?? 0) - (gedruckt(b) ?? 0));
  const neuOhneZahl = blaetter.filter((b) => gedruckt(b) === null && b.id === neuesBlattId);
  const bisherOhneZahl = blaetter.filter((b) => gedruckt(b) === null && b.id !== neuesBlattId)
    .sort((a, b) => (a.seite ?? 1) - (b.seite ?? 1));

  const seiteEinsDa = mitZahl.some((b) => gedruckt(b) === 1);
  const geordnet = seiteEinsDa
    ? [...mitZahl, ...neuOhneZahl, ...bisherOhneZahl]
    : [...neuOhneZahl, ...mitZahl, ...bisherOhneZahl];
  const seitenErwartet = geordnet
    .map((b) => seitenangabe(b.text || null)?.von ?? null)
    .find((von) => von !== null) ?? null;

  return { reihenfolge: geordnet.map((b) => b.id), seitenErwartet };
}

// --- Das Urteil ueber einen Anschluss -------------------------------------------

/** Was ein Blatt fuer die Suche nach einem Anschluss ueber sich sagt. */
export type Stapelzeile = {
  id: string;
  teil_von: string | null;
  seite: number | null;
  seiten_erwartet: number | null;
  /** Die geltende Art; am Kopf entscheidet sie ueber streng oder gelockert. */
  geltende_art: string | null;
  anschluss_grund: string | null;
  vom_nutzer_geprueft: boolean;
  /**
   * Das Blatt steht zunaechst fuer sich: eine PDF in einem Stapel mit Fotos
   * (Festlegung von Lasse vom 2026-10-05, ADR 0278). Es sucht keinen Anschluss
   * und ist fuer kein Blatt ein Kandidat.
   */
  fuer_sich?: boolean;
};

export type Anschlussurteil = {
  anschluss: {
    kopfId: string;
    /** Die Seitenzahl, die das Blatt im Dokument bekommt. */
    seite: number;
    grund: Anschlussgrund;
    /** Das Blatt gehoert vor den bisherigen Kopf. ADR 0115. */
    vorne: boolean;
    /** Die geltende Art des Kopfes, fuer den Fragebogen. */
    art: string | null;
  } | null;
  befund: string | null;
};

function istGelockert(art: string | null): boolean {
  return (GELOCKERTE_ARTEN as readonly string[]).includes(art ?? '');
}

/**
 * An welches Dokument ein Blatt anschliesst, aus den Blaettern vor ihm. Rein.
 *
 * Der Kern von `sucheAnschluss` (`lib/server/dokument.ts`), am 2026-10-05
 * herausgezogen, damit der Regelvorschlag dieselben Urteile faellt wie das
 * Lesen. `davorliegend` sind die Blaetter vor diesem, in ihrer Reihenfolge;
 * `texte` die Seitentexte je Blatt, soweit eines gelesen ist.
 *
 * Gefragt werden die Koepfe der offenen Dokumente, juengster zuerst; der
 * unmittelbare Vorgaenger steht vorn. Ein bestaetigter oder von Hand
 * abgespaltener Kopf ist kein Kandidat und zaehlt wie ein Nein (ADR 0218).
 * Weitergesucht wird nur bei den gelockerten Arten (ADR 0115); sonst ist ein
 * Nein ein Nein.
 */
export function urteileAnschluss(
  davorliegend: readonly Stapelzeile[],
  texte: ReadonlyMap<string, string>,
  blattText: string,
  eigeneArt: string | null,
): Anschlussurteil {
  if (davorliegend.length === 0 || blattText.trim() === '') return { anschluss: null, befund: null };

  const vorgaenger = davorliegend[davorliegend.length - 1];
  const kopfIds = [vorgaenger.teil_von ?? vorgaenger.id];
  for (let i = davorliegend.length - 1; i >= 0; i -= 1) {
    const id = davorliegend[i].teil_von ?? davorliegend[i].id;
    if (!kopfIds.includes(id)) kopfIds.push(id);
  }

  let ersterBefund: string | null = null;
  for (const kopfId of kopfIds) {
    const kopf = davorliegend.find((z) => z.id === kopfId);
    if (!kopf) continue;

    if (kopf.vom_nutzer_geprueft || kopf.anschluss_grund === VON_HAND_GELOEST
      || kopf.anschluss_grund === ZUSAMMENGEFUEGT) {
      if (!istGelockert(kopf.geltende_art)) break;
      continue;
    }
    if (kopf.fuer_sich) continue;

    const seiten = davorliegend
      .filter((z) => z.id === kopfId || z.teil_von === kopfId)
      .sort((a, b) => (a.seite ?? 1) - (b.seite ?? 1));
    const mitText = seiten.map((z) => texte.get(z.id) ?? '').filter((t) => t !== '');
    // Der Kopf ist noch nicht gelesen. Ohne seinen Text ist nichts zu
    // beurteilen, und geraten wird nicht.
    if (mitText.length === 0) continue;

    const art = kopf.geltende_art;
    const offenes: Offenes = {
      seiten: mitText,
      seitenErwartet: kopf.seiten_erwartet,
      kennung: kennung(mitText[0] ?? null),
      wohnung: wohnungskennung(mitText[0] ?? null),
      art,
      gedruckt: mitText.map((t) => seitenangabe(t)?.seite ?? null),
    };

    const urteil = gehoertDazu(offenes, blattText, eigeneArt);
    if (ersterBefund === null) ersterBefund = urteil.befund;
    if (urteil.anschluss) {
      return {
        anschluss: {
          kopfId,
          seite: urteil.seite ?? seiten.length + 1,
          grund: urteil.grund as Anschlussgrund,
          vorne: urteil.vorne === true,
          art,
        },
        befund: urteil.befund,
      };
    }
    if (!istGelockert(art)) break;
  }
  return { anschluss: null, befund: ersterBefund };
}

// --- Der Vorschlag der Regeln ---------------------------------------------------

/** Ein Blatt eines gelesenen Stapels, wie die Regeln es sehen. */
export type Stapelblatt = {
  id: string;
  /** Der gelesene Text, die Seiten einer Datei mit `SEITENWECHSEL` getrennt. */
  text: string;
  /** Die eigene Einordnung des Blattes aus dem ersten Durchgang. */
  art: string | null;
  /** Steht zunaechst fuer sich (eine PDF neben Fotos). Siehe `Stapelzeile`. */
  fuer_sich?: boolean;
};

/** Ein Dokument, wie ein Vorschlag es bildet. */
export type Vorschlagsdokument = {
  /** Die Kennungen der Blaetter in Leserichtung. Das erste ist der Kopf. */
  blaetter: string[];
  /** Woran jedes angehaengte Blatt angeschlossen wurde. */
  gruende: Record<string, string>;
};

/**
 * Was die Regeln aus dem ganzen Stapel machen. Rein. ADR 0278, Entscheidung 3.
 *
 * Gespielt wird das Lesen nach, Blatt fuer Blatt in der gegebenen Reihenfolge
 * (`ordneBlaetter`): jedes Blatt fragt `urteileAnschluss` gegen die Blaetter vor
 * ihm, haengt sich hinten an oder zieht nach vorn (`ordneUm`), genau wie
 * `lieseBeleg` und `haengeUm` es tun. Der Unterschied ist nur, dass hier jedes
 * Blatt vor ihm schon gelesen ist — beim Lesen ist das Zufall der Reihenfolge.
 *
 * Die Dokumente kommen in der Reihenfolge ihres ersten Blattes im Stapel
 * zurueck, die Blaetter in Leserichtung.
 */
export function regelvorschlag(blaetter: readonly Stapelblatt[]): Vorschlagsdokument[] {
  const texte = new Map<string, string>();
  const zeilen: Stapelzeile[] = [];
  const gruende = new Map<string, string>();

  for (const blatt of blaetter) {
    const text = blatt.text.trim();
    const neu: Stapelzeile = {
      id: blatt.id, teil_von: null, seite: 1,
      seiten_erwartet: seitenangabe(text || null)?.von ?? null,
      geltende_art: blatt.art, anschluss_grund: null, vom_nutzer_geprueft: false,
      fuer_sich: blatt.fuer_sich === true,
    };
    const urteil = blatt.fuer_sich
      ? { anschluss: null, befund: null }
      : urteileAnschluss(zeilen, texte, text, blatt.art);
    if (text !== '') texte.set(blatt.id, text);

    if (!urteil.anschluss) {
      zeilen.push(neu);
      continue;
    }
    const { kopfId, seite, grund, vorne } = urteil.anschluss;
    gruende.set(blatt.id, grund);
    if (!vorne) {
      zeilen.push({ ...neu, teil_von: kopfId, seite, seiten_erwartet: null, anschluss_grund: grund });
      continue;
    }

    // Nach vorn: das ganze Dokument wird neu geordnet, wie `haengeUm` es tut.
    zeilen.push(neu);
    const dokument = zeilen.filter((z) => z.id === kopfId || z.teil_von === kopfId || z.id === blatt.id);
    const { reihenfolge, seitenErwartet } = ordneUm(
      dokument.map((z) => ({ id: z.id, seite: z.id === blatt.id ? null : z.seite, text: texte.get(z.id) ?? '' })),
      blatt.id,
    );
    const kopf = reihenfolge[0];
    for (const [platz, id] of reihenfolge.entries()) {
      const z = zeilen.find((x) => x.id === id) as Stapelzeile;
      z.teil_von = platz === 0 ? null : kopf;
      z.seite = platz + 1;
      z.seiten_erwartet = platz === 0 ? seitenErwartet : null;
    }
    // Der Kopf traegt keinen Grund; jedes Blatt, das erst durch dieses
    // Umhaengen an ihm haengt, haengt ueber den Grund des neuen Blattes.
    gruende.delete(kopf);
    for (const id of reihenfolge.slice(1)) if (!gruende.has(id)) gruende.set(id, grund);
  }

  const reihe = new Map(blaetter.map((b, i) => [b.id, i]));
  const koepfe = zeilen.filter((z) => z.teil_von === null);
  return koepfe
    .map((k) => {
      const teile = zeilen.filter((z) => z.teil_von === k.id)
        .sort((a, b) => (a.seite ?? 1) - (b.seite ?? 1) || (reihe.get(a.id)! - reihe.get(b.id)!));
      const ids = [k.id, ...teile.map((t) => t.id)];
      return {
        blaetter: ids,
        gruende: Object.fromEntries(teile.map((t) => [t.id, gruende.get(t.id) ?? t.anschluss_grund ?? ''])),
      };
    })
    .sort((a, b) => Math.min(...a.blaetter.map((id) => reihe.get(id)!))
      - Math.min(...b.blaetter.map((id) => reihe.get(id)!)));
}

// --- Was ein Blatt ueber sich sagt ----------------------------------------------

/** Die gelesenen Angaben eines Blattes, die fuer das Zusammenfuegen zaehlen. */
export type Blattangaben = {
  /** Wie das Blatt die Wohnung nennt, woertlich. */
  lage: string | null;
  /** Das Geschoss, wenn es getrennt gelesen ist. */
  etage: string | null;
  /** Vermieter, Mieter, Absender, Empfaenger — Namen, wie gelesen. */
  parteien: string[];
  /** Das Datum, das das Blatt traegt: Schreiben, Rechnung oder Mietbeginn. */
  datum: string | null;
  /** Nur die Mieter oder Empfaenger, fuer das Signal "dieselben Mieter". */
  mieter: string[];
  /** Das Jahr, ueber das abgerechnet wird, wo eines gelesen ist. */
  jahr: number | null;
  /**
   * Das Datum des Schreibens, JJJJ-MM-TT, nur wo der Fragebogen der
   * Mietanpassung es gelesen hat. Fuer die harte Grenze `brief` (ADR 0392).
   */
  briefdatum: string | null;
  /**
   * Rechnungsnummer und Rechnungsdatum (JJJJ-MM-TT), wie der Fragebogen der
   * Rechnung sie liest. Fuer die Bindung „gleiche Rechnung“ (ADR 0492, Punkt 8).
   */
  rechnungsnummer: string | null;
  rechnungsdatum: string | null;
  /** Der gelesene Lieferant, fuer dieselbe Bindung. */
  lieferant: string | null;
};

const textwert = (w: unknown): string | null => (typeof w === 'string' && w.trim() !== '' ? w.trim() : null);

function person(w: unknown): string | null {
  if (typeof w === 'string') return textwert(w);
  if (w === null || typeof w !== 'object') return null;
  const p = w as Record<string, unknown>;
  const name = [textwert(p.vorname), textwert(p.nachname)].filter((t) => t !== null).join(' ');
  return name !== '' ? name : textwert(p.name) ?? textwert(p.firma);
}

/**
 * Was eine Lesung ueber Wohnung, Parteien und Datum sagt. Rein.
 *
 * Die Felder heissen in jedem Fragebogen etwas anders; gelesen wird, was da
 * ist, und sonst nichts. Ein angehaengtes Blatt traegt eine Lesung mit dem
 * Fragebogen seines Kopfes (ADR 0088) und nennt die Felder dieses Fragebogens.
 */
export function angabenDesBlatts(gelesen: Record<string, unknown> | null): Blattangaben {
  const g = gelesen ?? {};
  const parteien: string[] = [];
  for (const feld of ['vermieter', 'lieferant', 'empfaenger', 'absender']) {
    const name = person(g[feld]);
    if (name !== null && !parteien.includes(name)) parteien.push(name);
  }
  const mieter: string[] = [];
  for (const m of [...(Array.isArray(g.mieter) ? g.mieter : []), g.empfaenger]) {
    const name = person(m);
    if (name !== null && !parteien.includes(name)) parteien.push(name);
    if (name !== null && !mieter.includes(name)) mieter.push(name);
  }
  const von = ['abrechnungszeitraum_von', 'von', 'leistungszeitraum_von', 'wirtschaftsjahr_von']
    .map((f) => textwert(g[f])).find((d) => d !== null) ?? null;
  const jahrTreffer = von === null ? null : /\b((?:19|20)\d{2})\b/.exec(von);
  const datum = ['schreiben_datum', 'rechnungsdatum', 'mietbeginn', 'datum', 'abrechnungszeitraum_von']
    .map((f) => textwert(g[f])).find((d) => d !== null) ?? null;
  return {
    lage: textwert(g.einheit_lage) ?? textwert(g.einheit_bezeichnung),
    etage: textwert(g.einheit_etage),
    parteien,
    datum,
    mieter,
    jahr: jahrTreffer ? Number(jahrTreffer[1]) : null,
    briefdatum: briefdatumAus(g.schreiben_datum),
    rechnungsnummer: textwert(g.rechnungsnummer),
    rechnungsdatum: /^\d{4}-\d{2}-\d{2}$/.test(textwert(g.rechnungsdatum) ?? '') ? textwert(g.rechnungsdatum) : null,
    lieferant: textwert(g.lieferant),
  };
}

/**
 * Ueber welches Jahr ein Blatt abrechnet, aus seinem Text, oder null. Rein.
 *
 * Eng: "Abrechnung 2022", "Abrechnungsjahr 2022", "Wirtschaftsjahr 2022" oder
 * ein Zeitraum "01.01.2022 - 31.12.2022", jeweils das Jahr des Anfangs. Ein
 * Mietbeginn oder ein Briefdatum zaehlt nicht. Fuer die harte Grenze
 * "verschiedene Abrechnungsjahre derselben Art" (Durchsicht vom 2026-10-05).
 *
 * **Ein Wirtschaftsplan zaehlt nicht** (zweite Durchsicht vom 2026-10-05): er
 * liegt der Hausgeldabrechnung des Vorjahres bei und gilt fuer das naechste
 * Jahr — "Hausgeldabrechnung 2024" und "Wirtschaftsplan 2025" sind ein
 * Dokument. Ein Blatt, das nur einen Wirtschaftsplan nennt, sagt deshalb kein
 * Jahr, auch nicht ueber seinen Zeitraum.
 */
export function abrechnungsjahr(text: string): number | null {
  const wort = /\b(?:\w*abrechnung(?:sjahr|szeitraum)?|wirtschaftsjahr|abrechnungsperiode)\s*(?:f(?:ü|ue)r\s+(?:das\s+jahr\s+)?|vom\s+)?((?:19|20)\d{2})\b/i.exec(text);
  if (wort) return Number(wort[1]);
  if (/wirtschaftsplan/i.test(text)) return null;
  const zeitraum = /\b\d{1,2}\.\d{1,2}\.((?:19|20)\d{2})\s*(?:-|–|bis)\s*\d{1,2}\.\d{1,2}\.(?:19|20)\d{2}\b/.exec(text);
  return zeitraum ? Number(zeitraum[1]) : null;
}

// --- Seitennummern und fehlende Seiten -------------------------------------------

/**
 * `seitennummer` steht seit der Durchsicht vom 2026-10-05 in grenzsignale.ts,
 * neben den Signalen, die sie auch braucht; hier weitergereicht.
 */
export { seitennummer };

/** Die Seiten eines Dokuments einzeln, auch wo eine Datei mehrere traegt. */
function einzelseiten(seiten: readonly string[]): string[] {
  return seiten.flatMap((s) => s.split(SEITENWECHSEL)).map((s) => s.trim()).filter((s) => s !== '');
}

export type Seitenluecke =
  /** Diese Seitenzahlen fehlen. */
  | { art: 'fehlen'; seiten: number[] }
  /** Angekuendigt sind mehr Seiten als da sind, aber welche fehlen, ist nicht zu sagen. */
  | { art: 'zu_wenige'; angekuendigt: number; erfasst: number }
  /**
   * Ohne Seitenzahl: nach diesen Seiten (ab 1, in Leserichtung) springt die
   * Gliederung, von § `von` auf § `auf` (ADR 0446, Punkt 14).
   */
  | { art: 'paragraphen'; spruenge: { nach: number; von: number; auf: number }[] };

/**
 * Welche Seiten einem Dokument fehlen, aus seinen Seitentexten in Leserichtung.
 * Rein. ADR 0278, Entscheidung 9.
 *
 * - Kuendigt eine Seite "Seite x von y" an, fehlt jede Zahl bis y, die keine
 *   Seite traegt. Sind so viele Seiten da wie angekuendigt, fehlt nichts —
 *   dann ist nur eine Seitenzahl nicht gelesen. Tragen nicht alle Seiten eine
 *   Zahl, ist nur die Anzahl sicher.
 * - Sonst fehlt, was zwischen zwei fortlaufenden Seitennummern liegt (1, 2, 3,
 *   8, 9: vier bis sieben) — nur wenn die Nummern aufsteigen und keine Seite
 *   ohne Nummer dazwischen liegt, die die fehlende sein koennte.
 * - Am Mietvertrag (`paragraphen`), wo keine Seite eine Zahl traegt, fehlt
 *   eine Seite, wo die Gliederung springt (ADR 0446, Punkt 14): endet eine
 *   Seite mit § 3 und beginnt die naechste mit § 5. Nur zwischen zwei Seiten,
 *   die beide Paragraphen tragen. Faengt die Gliederung neu an, etwa in einer
 *   Anlage, endet dort die Suche; was davor sprang, bleibt.
 *
 * Null heisst: nichts faellt auf.
 */
export function fehlendeSeiten(
  seiten: readonly string[],
  wie: { paragraphen?: boolean } = {},
): Seitenluecke | null {
  const einzeln = einzelseiten(seiten);
  if (einzeln.length === 0) return null;
  const angaben = einzeln.map((s) => seitenangabe(s));
  const nummern = einzeln.map((s, i) => angaben[i]?.seite ?? seitennummer(s));

  const von = angaben.find((a) => a !== null)?.von ?? null;
  if (von !== null) {
    if (einzeln.length >= von) return null;
    const da = new Set(nummern.filter((n): n is number => n !== null));
    const fehlen = Array.from({ length: von }, (_, i) => i + 1).filter((n) => !da.has(n));
    if (fehlen.length === 0) return null;
    return nummern.every((n) => n !== null)
      ? { art: 'fehlen', seiten: fehlen }
      : { art: 'zu_wenige', angekuendigt: von, erfasst: einzeln.length };
  }
  if (nummern.every((n) => n === null)) return wie.paragraphen ? paragraphensprung(einzeln) : null;

  const fehlen: number[] = [];
  let letzte: { nummer: number; stelle: number } | null = null;
  for (const [stelle, nummer] of nummern.entries()) {
    if (nummer === null) continue;
    if (letzte !== null) {
      if (nummer <= letzte.nummer) return null;
      const ohneNummerDazwischen = stelle - letzte.stelle > 1;
      if (!ohneNummerDazwischen) {
        for (let n = letzte.nummer + 1; n < nummer; n += 1) fehlen.push(n);
      }
    }
    letzte = { nummer, stelle };
  }
  return fehlen.length > 0 ? { art: 'fehlen', seiten: fehlen } : null;
}

/** Wo die Gliederung zwischen zwei Seiten springt, bis sie neu anfaengt; null, wo nichts springt. */
function paragraphensprung(einzeln: readonly string[]): Seitenluecke | null {
  const paragraphen = einzeln.map((s) => MERKMALE.paragraphen(s));
  const spruenge: { nach: number; von: number; auf: number }[] = [];
  for (let i = 0; i + 1 < einzeln.length; i += 1) {
    const hier = paragraphen[i];
    const dort = paragraphen[i + 1];
    if (hier.length === 0 || dort.length === 0) continue;
    const von = Math.max(...hier);
    const auf = Math.min(...dort);
    if (auf < von) break;
    if (auf > von + 1) spruenge.push({ nach: i + 1, von, auf });
  }
  return spruenge.length > 0 ? { art: 'paragraphen', spruenge } : null;
}

/**
 * Der Schluessel einer Luecke, unter dem das Wegklicken ihres Hinweises liegt
 * (ADR 0446, Punkt 13). Eine andere Luecke hat einen anderen Schluessel, und
 * ihr Hinweis steht wieder da.
 */
export function schluesselDerLuecke(luecke: Seitenluecke): string {
  const bezug = luecke.art === 'fehlen' ? luecke.seiten.join(',')
    : luecke.art === 'zu_wenige' ? `${luecke.angekuendigt}:${luecke.erfasst}`
      : luecke.spruenge.map((s) => `${s.nach}:${s.von}>${s.auf}`).join(',');
  return `${SEITEN_HINWEIS}|${luecke.art}:${bezug}`;
}

/** Der Anfang jedes Schluessels aus `schluesselDerLuecke`. */
export const SEITEN_HINWEIS = 'seiten';

/** "4 bis 7", "2, 5 und 9", "4 bis 7 und 11". */
function aufzaehlung(zahlen: number[]): string {
  const teile: string[] = [];
  for (let i = 0; i < zahlen.length;) {
    let j = i;
    while (j + 1 < zahlen.length && zahlen[j + 1] === zahlen[j] + 1) j += 1;
    teile.push(j - i >= 2 ? `${zahlen[i]} bis ${zahlen[j]}` : zahlen.slice(i, j + 1).join(', '));
    i = j + 1;
  }
  const alle = teile.join(', ');
  const letztesKomma = alle.lastIndexOf(', ');
  return letztesKomma === -1 ? alle : `${alle.slice(0, letztesKomma)} und ${alle.slice(letztesKomma + 2)}`;
}

/**
 * Der Hinweis auf fehlende Seiten, als leichter Befund, oder null.
 *
 * Er sperrt nichts (Festlegung von Lasse, ADR 0278): ein Vertrag mit einer
 * fehlenden Seite laesst sich trotzdem pruefen und uebernehmen. Er betrifft das
 * Blatt und kein Feld (`blatt_unvollstaendig`, ADR 0155).
 */
export function befundFehlendeSeiten(seiten: readonly string[], wie: { paragraphen?: boolean } = {}): Befund | null {
  const luecke = fehlendeSeiten(seiten, wie);
  if (luecke === null) return null;
  const text = luecke.art === 'paragraphen'
    ? luecke.spruenge.length === 1
      ? `Nach Seite ${luecke.spruenge[0].nach} fehlt vermutlich eine Seite: `
        + `die Paragraphen springen dort von § ${luecke.spruenge[0].von} auf § ${luecke.spruenge[0].auf}.`
      : `Nach den Seiten ${aufzaehlung(luecke.spruenge.map((s) => s.nach))} fehlt vermutlich je eine Seite: `
        + 'die Paragraphen springen dort.'
    : luecke.art === 'zu_wenige'
    ? `Laut Seitenangabe hat das Dokument ${luecke.angekuendigt} Seiten, erfasst sind ${luecke.erfasst}.`
    : luecke.seiten.length === 1
      ? `Laut den Seitenzahlen fehlt Seite ${luecke.seiten[0]}.`
      : `Laut den Seitenzahlen fehlen die Seiten ${aufzaehlung(luecke.seiten)}.`;
  return { feld: 'seiten', gewicht: 'leicht', herkunft: 'blatt_unvollstaendig', text };
}

// --- Die Grenzen zwischen den Blaettern -------------------------------------------

/**
 * Eine Grenze zwischen zwei aufeinanderfolgenden Blaettern des Stapels, mit
 * ihren Signalen und deren Summe (grenzsignale.ts, Gewichte von Lasse vom
 * 2026-10-05). Was die Regeln, das Modell und am Ende das Ergebnis an dieser
 * Grenze sagen, steht daneben — so wird sie festgehalten, damit sich die
 * Gewichte an echten Faellen verfeinern lassen (ADR 0278).
 */
export type Grenze = {
  zwischen: [string, string];
  signale: Signal[];
  summe: number;
  /** Die harten Grenzen, die zwischen den beiden stehen; leer, wenn keine. */
  hart: Verstoss['grenze'][];
  regeln?: 'zusammen' | 'getrennt';
  modell?: 'zusammen' | 'getrennt' | null;
  ergebnis?: 'zusammen' | 'getrennt';
};

/**
 * Die Grenzen eines Stapels in seiner Reihenfolge, mit Signalen, Summe und
 * harten Grenzen. Rein. Ohne Urteil: entschieden wird beim Modell.
 */
export function grenzenDesStapels(
  blaetter: readonly (Signalblatt & Grenzblatt)[],
): Grenze[] {
  const grenzen: Grenze[] = [];
  const nachId = new Map(blaetter.map((b) => [b.id, b]));
  for (let i = 1; i < blaetter.length; i += 1) {
    const a = blaetter[i - 1];
    const b = blaetter[i];
    const signale = grenzsignale(a, b);
    const hart = [...new Set(verstoesse([a.id, b.id], nachId).map((v) => v.grenze))];
    grenzen.push({ zwischen: [a.id, b.id], signale, summe: summe(signale), hart });
  }
  return grenzen;
}

/** Was eine Aufteilung an jeder Grenze sagt: liegen die beiden im selben Dokument? */
export function anDenGrenzen(
  grenzen: readonly Grenze[],
  dokumente: readonly (readonly string[])[] | null,
): ('zusammen' | 'getrennt')[] | null {
  if (dokumente === null) return null;
  const nr = new Map<string, number>();
  dokumente.forEach((d, i) => d.forEach((id) => nr.set(id, i)));
  return grenzen.map((g) => (nr.get(g.zwischen[0]) === nr.get(g.zwischen[1]) ? 'zusammen' : 'getrennt'));
}

// --- Was das Modell bekommt -------------------------------------------------------

/** Ein Blatt, wie das Modell es sieht. */
export type Modellblatt = {
  id: string;
  datei: string | null;
  /** Die eigene Einordnung aus dem ersten Durchgang. */
  art: string | null;
  text: string;
  gelesen: Record<string, unknown> | null;
};

/** Die laengste Seite, die ganz ans Modell geht; laengere gehen mit Anfang und Ende. */
export const TEXT_JE_BLATT = 3000;

/**
 * Hoechstens so viele Blaetter und so viele Zeichen gehen an das Modell.
 * Darueber gilt der Vorschlag der Regeln, und der Vermerk sagt warum
 * (Durchsicht vom 2026-10-05: 200 Blaetter waren rund 600 000 Zeichen).
 * Gesetzt, nicht gemessen.
 */
export const HOECHSTENS_BLAETTER = 60;
export const HOECHSTENS_ZEICHEN = 200_000;

function gekuerzt(text: string): string {
  const flach = text.split(SEITENWECHSEL).map((s) => s.trim()).join('\n[neue Seite derselben Datei]\n');
  if (flach.length <= TEXT_JE_BLATT) return flach;
  const vorn = Math.floor(TEXT_JE_BLATT * 2 / 3);
  return `${flach.slice(0, vorn)}\n[…]\n${flach.slice(flach.length - (TEXT_JE_BLATT - vorn))}`;
}

/**
 * Die Anweisung an das Modell. Fest und ohne Daten; ihre Pruefsumme steht in
 * der Fassung jedes Aufrufs (ADR 0265), damit zwei Laeufe vergleichbar bleiben.
 */
export const ANWEISUNG = [
  'Du ordnest die Blätter eines Stapels Dokumenten zu. Ein Vermieter hat die Dateien gemeinsam hochgeladen;',
  'jede Datei ist bereits gelesen. Du bekommst je Blatt den gelesenen Text und die gelesenen Angaben,',
  'dazu den Vorschlag fester Regeln und je Grenze zwischen zwei Blättern die Signale mit ihrem Gewicht.',
  'Du rechnest nichts und änderst keine Angabe, du ordnest nur zu.',
  '',
  'Regeln für deine Antwort:',
  '1. Jedes Blatt gehört zu genau einem Dokument. Nenne jede Kennung genau einmal.',
  '2. Der Vorschlag der Regeln beruht auf Merkmalen wie „Seite 2 von 5“, derselben Rechnungsnummer oder einer',
  '   Gliederung, die über die Blattgrenze weiterläuft. Wo er Blätter verbindet, ist das ein starkes Zeichen,',
  '   dass sie zusammengehören; trenne sie nur, wenn der Inhalt klar dagegen spricht. Wo er trennt, darfst du',
  '   verbinden, wenn Vordruck, Seitennummern, Parteien, Wohnung und Datum zusammenpassen.',
  '3. Die Signale an einer Grenze sind ein Hinweis: eine positive Summe spricht dafür, dass das Blatt zum',
  '   Blatt davor gehört, eine negative dagegen. Du entscheidest am Text.',
  '4. Gemeinsam hochgeladen heißt nicht zusammengehörig. Ein Ordner kann einen Vertrag mit einem Foto je',
  '   Seite enthalten, aber auch lauter einzelne Rechnungen.',
  '5. Nie in ein Dokument gehören: Blätter verschiedener Wohnungen, verschiedene Rechnungs- oder',
  '   Belegnummern, zwei Blätter mit derselben gedruckten Seitenzahl.',
  '6. Eine Mieterhöhung oder Mietanpassung ist ein eigenes Dokument, auch wenn sie dieselbe Wohnung betrifft',
  '   wie ein Mietvertrag. Ihre Zustimmungsseite gehört zu ihr, nicht zum Vertrag. Zwei Schreiben mit',
  '   verschiedenem Datum sind zwei Dokumente, auch an dieselbe Wohnung.',
  '7. Nenne die Blätter eines Dokuments in Leserichtung: die erste Seite zuerst.',
  '8. Im Zweifel trennen.',
  '',
  'Antworte nur mit JSON in der vorgegebenen Form: je Dokument die Kennungen seiner Blätter und ein kurzer',
  'Grund ohne Namen von Personen.',
].join('\n');

/** Die Form der Antwort, als JSON-Schema fuer die strukturierte Ausgabe. */
export const ANTWORTFORM = {
  name: 'zusammenfuegung',
  strict: true,
  schema: {
    type: 'object',
    properties: {
      dokumente: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            blaetter: { type: 'array', items: { type: 'string' } },
            grund: { type: 'string' },
          },
          required: ['blaetter', 'grund'],
          additionalProperties: false,
        },
      },
    },
    required: ['dokumente'],
    additionalProperties: false,
  },
} as const;

export type Modelleingabe = {
  /** Kennung im Text an das Modell -> Kennung des Blattes. */
  kennungen: Map<string, string>;
  /** Die Nachricht mit den Daten. Die Anweisung ist `ANWEISUNG`. */
  nachricht: string;
  /** Warum die Eingabe nicht ans Modell gehen soll, oder null. */
  zuGross: string | null;
};

/**
 * Was das Modell bekommt. Rein. ADR 0278, Entscheidung 4.
 *
 * Die Blaetter tragen kurze Kennungen (B01, B02, …) statt ihrer Kennung in der
 * Datenbank: kuerzer, und eine erfundene Kennung in der Antwort faellt sofort
 * auf. Die Reihenfolge ist die des Stapels. Dazu je Grenze die Signale mit
 * Gewicht und Summe, als Hinweis, und die Fassung der Gewichte.
 */
export function modelleingabe(
  blaetter: readonly Modellblatt[],
  vorschlag: readonly Vorschlagsdokument[],
  grenzen: readonly Grenze[] = [],
): Modelleingabe {
  const breite = String(blaetter.length).length < 2 ? 2 : String(blaetter.length).length;
  const kurz = new Map(blaetter.map((b, i) => [b.id, `B${String(i + 1).padStart(breite, '0')}`]));
  const kennungen = new Map([...kurz.entries()].map(([id, k]) => [k, id]));

  const daten = {
    blaetter: blaetter.map((b) => {
      const angaben = angabenDesBlatts(b.gelesen);
      const angabe = seitenangabe(b.text || null);
      return {
        kennung: kurz.get(b.id),
        datei: b.datei,
        art: b.art,
        seitenangabe: angabe ? `Seite ${angabe.seite} von ${angabe.von}` : null,
        seitennummer: angabe ? null : seitennummer(b.text.split(SEITENWECHSEL)[0] ?? ''),
        wohnung: [angaben.lage, angaben.etage].filter((t) => t !== null).join(', ') || null,
        parteien: angaben.parteien,
        datum: angaben.datum,
        text: gekuerzt(b.text),
      };
    }),
    vorschlag_der_regeln: vorschlag.map((d) => ({
      blaetter: d.blaetter.map((id) => kurz.get(id)),
      verbunden_ueber: Object.fromEntries(Object.entries(d.gruende).map(([id, g]) => [kurz.get(id), g])),
    })),
    gewichte_fassung: GEWICHTE_FASSUNG,
    grenzen: grenzen.map((g) => ({
      zwischen: g.zwischen.map((id) => kurz.get(id)),
      summe: g.summe,
      signale: g.signale.map((x) => ({ signal: x.name, gewicht: x.gewicht, wert: x.wert })),
      nie_zusammen: g.hart,
    })),
  };
  const nachricht = JSON.stringify(daten, null, 1);
  const zuGross = blaetter.length > HOECHSTENS_BLAETTER
    ? `${blaetter.length} Blätter, höchstens ${HOECHSTENS_BLAETTER} gehen an das Modell.`
    : nachricht.length > HOECHSTENS_ZEICHEN
      ? `${nachricht.length} Zeichen, höchstens ${HOECHSTENS_ZEICHEN} gehen an das Modell.`
      : null;
  return { kennungen, nachricht, zuGross };
}

// --- Ein grosser Stapel in Stuecken (ADR 0478, Issue #1608) ----------------------
//
// Unter „Objekt anlegen“ ist der ganze Upload eine Station, und ein Ordner
// liegt schnell ueber `HOECHSTENS_BLAETTER`. Bis zum 2026-11-09 galt dann der
// Vorschlag der Regeln, und jede Folgeseite ohne „Seite n von m“ blieb ein
// eigenes Dokument. Seitdem geht der Stapel in Stuecken an das Modell, jedes
// unter beiden Grenzen. An der Naht entscheidet das Modell selbst: jedes
// Dokument, das ein Blatt unter den letzten `NAHT_BLAETTER` des Stuecks hat,
// geht ganz ins naechste Stueck mit, und dort wird es noch einmal zugeordnet,
// mit den Blaettern danach. So sieht jede Naht ein Stueck mit Blaettern beider
// Seiten, und jedes Blatt bekommt sein Dokument von genau einem Stueck.

/** Wie viele Blaetter vor der Naht ihr Dokument ins naechste Stueck mitnehmen. */
export const NAHT_BLAETTER = 5;

/**
 * Hoechstens so viele Blaetter gehen aus einem Stueck ins naechste mit; sonst
 * kaeme der Stapel nicht voran. Ein Dokument, das darueber hinausginge, gilt
 * wie das Stueck es zugeordnet hat. Gesetzt, nicht gemessen.
 */
export const HOECHSTENS_GETRAGEN = 20;

/**
 * Das naechste Stueck: die mitgetragenen Blaetter, dann so viele aus dem Rest,
 * wie unter beide Grenzen passen (`passt`, die Probe an der fertigen Eingabe).
 * Hoechstens `HOECHSTENS_BLAETTER`. Null, wenn nicht einmal ein neues Blatt
 * dazupasst. Rein.
 */
export function naechstesStueck(
  getragen: readonly string[],
  rest: readonly string[],
  passt: (blaetter: readonly string[]) => boolean,
): string[] | null {
  let neu = Math.min(rest.length, HOECHSTENS_BLAETTER - getragen.length);
  while (neu >= 1) {
    const stueck = [...getragen, ...rest.slice(0, neu)];
    if (passt(stueck)) return stueck;
    neu -= Math.max(1, Math.floor(neu / 10));
  }
  return null;
}

/**
 * Teilt die Dokumente eines Stuecks an seiner Naht: was fertig ist, und was
 * ins naechste Stueck mitgeht (die Blaetter in der Reihenfolge des Stuecks).
 * Mit geht jedes Dokument mit einem Blatt unter den letzten `naht` Blaettern,
 * das hinterste zuerst, solange zusammen hoechstens `hoechstens` Blaetter
 * mitgehen. Rein.
 */
export function teileAnDerNaht(
  dokumente: readonly (readonly string[])[],
  stueck: readonly string[],
  naht = NAHT_BLAETTER,
  hoechstens = HOECHSTENS_GETRAGEN,
): { fertig: string[][]; getragen: string[] } {
  const platz = new Map(stueck.map((id, i) => [id, i]));
  const grenze = stueck.length - naht;
  const hinten = (d: readonly string[]) => Math.max(...d.map((id) => platz.get(id) ?? -1));
  const offen = dokumente.filter((d) => hinten(d) >= grenze).sort((a, b) => hinten(b) - hinten(a));
  const mit = new Set<readonly string[]>();
  let zahl = 0;
  for (const d of offen) {
    if (zahl + d.length > hoechstens) break;
    mit.add(d);
    zahl += d.length;
  }
  const getragen = [...mit].flat().sort((a, b) => (platz.get(a) ?? 0) - (platz.get(b) ?? 0));
  return { fertig: dokumente.filter((d) => !mit.has(d)).map((d) => [...d]), getragen };
}

/**
 * Der Vorschlag der Regeln, auf die Blaetter eines Stuecks beschraenkt. Ein
 * Dokument, das ueber die Naht reicht, bleibt mit seinem Teil im Stueck. Rein.
 */
export function vorschlagImStueck(
  vorschlag: readonly Vorschlagsdokument[],
  stueck: readonly string[],
): Vorschlagsdokument[] {
  const drin = new Set(stueck);
  return vorschlag
    .map((d) => ({
      blaetter: d.blaetter.filter((id) => drin.has(id)),
      gruende: Object.fromEntries(Object.entries(d.gruende).filter(([id]) => drin.has(id))),
    }))
    .filter((d) => d.blaetter.length > 0);
}

/** Die angenommene Antwort des Modells, oder warum sie nicht zu nehmen ist. */
export type Modellantwort =
  | { ok: true; dokumente: string[][] }
  | { ok: false; grund: string };

/**
 * Nimmt die Antwort des Modells an. Rein. ADR 0278, Entscheidung 5.
 *
 * Genommen wird sie nur ganz: jede Kennung genau einmal, keine fremde, kein
 * leeres Dokument. Sonst sagt das Ergebnis warum, und es gilt der Vorschlag
 * der Regeln. JSON in einem Codezaun (```json … ```) und Kennungen in
 * Kleinschreibung werden angenommen; das Modell haelt sich nicht immer an die
 * Form, obwohl sie vorgegeben ist.
 */
export function liesModellantwort(roh: unknown, kennungen: ReadonlyMap<string, string>): Modellantwort {
  let wert: unknown = roh;
  if (typeof roh === 'string') {
    const zaun = /^\s*```(?:json)?\s*\n?([\s\S]*?)\n?\s*```\s*$/i.exec(roh);
    try {
      wert = JSON.parse(zaun ? zaun[1] : roh);
    } catch {
      return { ok: false, grund: 'Die Antwort ist kein JSON.' };
    }
  }
  const liste = (wert as { dokumente?: unknown } | null)?.dokumente;
  if (!Array.isArray(liste)) return { ok: false, grund: 'Die Antwort nennt keine Dokumente.' };

  const gesehen = new Set<string>();
  const dokumente: string[][] = [];
  for (const d of liste) {
    const blaetter = (d as { blaetter?: unknown } | null)?.blaetter;
    if (!Array.isArray(blaetter) || blaetter.length === 0) {
      return { ok: false, grund: 'Ein Dokument der Antwort hat keine Blätter.' };
    }
    const ids: string[] = [];
    for (const k of blaetter) {
      const id = typeof k === 'string' ? kennungen.get(k.trim().toUpperCase()) : undefined;
      if (id === undefined) return { ok: false, grund: `Die Antwort nennt ein unbekanntes Blatt (${String(k)}).` };
      if (gesehen.has(id)) return { ok: false, grund: `Die Antwort nennt ein Blatt zweimal (${String(k)}).` };
      gesehen.add(id);
      ids.push(id);
    }
    dokumente.push(ids);
  }
  if (gesehen.size !== kennungen.size) {
    return { ok: false, grund: `Die Antwort nennt ${gesehen.size} von ${kennungen.size} Blättern.` };
  }
  return { ok: true, dokumente };
}

// --- Die harten Grenzen -------------------------------------------------------------

/** Was ein Blatt fuer die harten Grenzen ueber sich sagt. */
export type Grenzblatt = {
  id: string;
  /** Die eigene Einordnung. */
  art: string | null;
  lage: string | null;
  etage: string | null;
  text: string;
  /** Das Haus, dem das Blatt zugeordnet ist; null ohne. */
  objekt_id?: string | null;
  /** Das Jahr, ueber das abgerechnet wird, aus der Lesung; sonst aus dem Text. */
  jahr?: number | null;
  /** Das gelesene Datum eines Schreibens, JJJJ-MM-TT (`Blattangaben.briefdatum`). ADR 0392. */
  briefdatum?: string | null;
  /** Rechnungsnummer und -datum der eigenen Lesung (`Blattangaben`). ADR 0492, Punkt 8. */
  rechnungsnummer?: string | null;
  rechnungsdatum?: string | null;
  /**
   * Der gelesene Lieferant; null, wo keiner gelesen ist oder er vom Bildrand
   * stammt (`lieferantVomRand`, ADR 0492, Folgen 2026-11-12).
   */
  lieferant?: string | null;
};

/**
 * Die harten Grenzen. Kein Gewicht, nie ueberstimmt (Festlegung von Lasse vom
 * 2026-10-05, ADR 0278).
 *
 * Unbedingt — sie gelten gegen das Modell, gegen den Vorschlag der Regeln und
 * im Rueckfall auf die Regeln, am Ergebnis (bestaetigt von Lasse am
 * 2026-10-05: "nie ueberstimmbar"):
 * - `wohnung`: zwei Blaetter nennen verschiedene Wohnungen;
 * - `objekt`: zwei Blaetter sind verschiedenen Haeusern zugeordnet, oder eines
 *   einem und eines keinem (ein Haus zu waehlen ist eine Handlung des
 *   Vermieters, und sie ginge sonst am Kopf verloren);
 * - `zustimmung`: ein Zustimmungs- oder Erhoehungsblatt neben einem
 *   Mietvertrag, **an seinem Text erkannt** (`istErhoehungsblatt`), gleich wie
 *   es eingeordnet ist. Die Einordnung allein reicht nicht (Lasse, 2026-10-05):
 *   eine Vertragsseite mit Staffel- oder Anpassungsklausel liest der erste
 *   Durchgang fuer sich oft als Mietanpassung;
 * - `kennung`: verschiedene Nummern derselben Art — Rechnungs- gegen
 *   Rechnungsnummer, Beleg- gegen Belegnummer, Kunden- gegen Kundennummer;
 * - `seite_doppelt`: dieselbe gedruckte Seitenzahl zweimal;
 * - `zeitraum`: dieselbe Art, verschiedene Abrechnungsjahre (Lasse,
 *   2026-10-05).
 * - `brief`: zwei Blaetter, beide als Mietanpassung eingeordnet, die jedes
 *   ein Schreiben beginnen (`beginntSchreiben`), mit verschiedenem gelesenem
 *   Briefdatum: zwei Schreiben, auch an dieselbe Wohnung (Lasse, 2026-10-16,
 *   ADR 0392). Nicht fuer eine Fortsetzungs- oder Zustimmungsseite, die ihr
 *   eigenes Datum traegt. Am 2026-10-08 legte das Modell
 *   zwei Erhoehungen von 2009 und 2019 zu einem Dokument, obwohl die Regeln
 *   getrennt hatten, und die Lesung mischte beide (Issue #905).
 *
 * Nur gegen das Modell — haben die Regeln die beiden selbst verbunden, traegt
 * eine gedruckte Seitenangabe oder dieselbe Kennung, und die schlagen diese
 * Grenze (ADR 0218):
 * - `art`: ein Blatt ist eine Art, die das Dokument seines ersten Blattes
 *   nicht fortsetzt (`artenVertraeglich`). In einem Mietvertrag gilt sie auch
 *   nicht fuer ein Blatt, das sein Blatt davor ueber "Seite x von y" oder
 *   fortlaufende Paragraphen fortsetzt (Lasse, 2026-10-05).
 */
export type Verstoss = {
  grenze: 'wohnung' | 'objekt' | 'zustimmung' | 'art' | 'kennung' | 'seite_doppelt' | 'zeitraum' | 'brief';
  blaetter: [string, string];
};

const UNBEDINGT: readonly Verstoss['grenze'][] = ['wohnung', 'objekt', 'zustimmung', 'kennung', 'seite_doppelt', 'zeitraum', 'brief'];

/**
 * Ob ein Blatt sein Blatt davor am Text fortsetzt: "Seite n+1 von y" nach
 * "Seite n von y", oder Paragraphen, die dort weiterlaufen, wo die davor
 * aufhoeren. Dieselben Merkmale wie beim Lesen (`gehoertDazu`).
 */
function setztFort(davor: Grenzblatt, blatt: Grenzblatt): boolean {
  const a = seitenangabe(davor.text || null);
  const b = seitenangabe(blatt.text || null);
  if (a !== null && b !== null && a.von === b.von && b.seite === a.seite + 1) return true;
  const vorher = MERKMALE.paragraphen(davor.text);
  const hier = MERKMALE.paragraphen(blatt.text);
  if (vorher.length === 0 || hier.length === 0) return false;
  const niedrigste = Math.min(...hier);
  const hoechste = Math.max(...vorher);
  return niedrigste > 1 && niedrigste >= hoechste && niedrigste <= hoechste + 1;
}

/** Ob zwei Blaetter verschiedene Wohnungen nennen. */
export function verschiedeneWohnungen(a: Grenzblatt, b: Grenzblatt): boolean {
  const la = zerlegeLage(a.lage, a.etage);
  const lb = zerlegeLage(b.lage, b.etage);
  if (la !== null && lb !== null && nennenBeide(la, lb) && !vereinbareLage(la, lb)) return true;
  const wa = wohnungskennung(a.text || null);
  const wb = wohnungskennung(b.text || null);
  return wa !== null && wb !== null && wa !== wb;
}

const ERHOEHUNG = /\bmiet(?:zins|preis)?erh(?:ö|oe)hung|\berh(?:ö|oe)hung\s+der\s+(?:netto|kalt|grund)?miete\b/i;

/**
 * Ob ein Blatt ein Erhoehungsschreiben oder dessen Zustimmungsseite ist, am
 * Text erkannt: die Zustimmungsseite aus ADR 0218, oder ein Brief mit Anrede,
 * der eine Mieterhoehung nennt und um Zustimmung bittet. Eine Vertragsseite,
 * die "Mieterhoehungen" in einem Paragraphen erwaehnt, traegt keine Anrede.
 */
export function istErhoehungsblatt(text: string): boolean {
  return seitenDesBlattsText(text).some((seite) => MERKMALE.istZustimmungsseite(seite)
    || (MERKMALE.hatAnrede(seite) && ERHOEHUNG.test(seite) && /zustimm/i.test(seite)));
}

function seitenDesBlattsText(text: string): string[] {
  return text.split(SEITENWECHSEL).map((s) => s.trim()).filter((s) => s !== '');
}

/**
 * Ob ein Blatt auf das andere antwortet (`antwortetAuf`, lib/beleg/briefe.ts):
 * es stimmt zu und nennt dessen Briefdatum. ADR 0392.
 */
function antwortetAufBlatt(blatt: Grenzblatt, anderes: Grenzblatt): boolean {
  return antwortetAuf(blatt.text, anderes.briefdatum ?? null);
}

function verstossZwischen(a: Grenzblatt, b: Grenzblatt): Verstoss['grenze'][] {
  const g: Verstoss['grenze'][] = [];
  if (verschiedeneWohnungen(a, b)) g.push('wohnung');
  if ((a.objekt_id ?? null) !== (b.objekt_id ?? null)) g.push('objekt');
  if ((a.art === 'mietvertrag' && b.art !== 'mietvertrag' && istErhoehungsblatt(b.text))
    || (b.art === 'mietvertrag' && a.art !== 'mietvertrag' && istErhoehungsblatt(a.text))) g.push('zustimmung');
  // Nur Nummern derselben Art (zweite Durchsicht vom 2026-10-05): Seite 1 mit
  // Rechnungs- und Kundennummer, Seite 2 nur mit der Kundennummer, ist eine
  // Rechnung.
  const ka = MERKMALE.kennungenJeArt(a.text || null);
  const kb = MERKMALE.kennungenJeArt(b.text || null);
  if ((['rechnung', 'beleg', 'kunde'] as const).some((k) => ka[k] !== null && kb[k] !== null && ka[k] !== kb[k])) {
    g.push('kennung');
  }
  const sa = new Set(gedruckteSeiten(a.text));
  if (gedruckteSeiten(b.text).some((n) => sa.has(n))) g.push('seite_doppelt');
  const ja = a.jahr ?? abrechnungsjahr(a.text);
  const jb = b.jahr ?? abrechnungsjahr(b.text);
  if (a.art !== null && a.art === b.art && ja !== null && jb !== null && ja !== jb) g.push('zeitraum');
  // Zwei Schreiben mit verschiedenem Briefdatum (ADR 0392): verglichen wird
  // das gelesene Datum, und nur zwischen zwei Blaettern, die jedes ein
  // Schreiben beginnen. Eine Zustimmungsseite oder eine zweite Seite traegt
  // oft ihr eigenes Datum, und die Antwort des Mieters nennt das des Briefes.
  if (a.art === 'mietanpassung' && b.art === 'mietanpassung'
    && (a.briefdatum ?? null) !== null && (b.briefdatum ?? null) !== null && a.briefdatum !== b.briefdatum
    && beginntSchreiben(a.text) && beginntSchreiben(b.text) && !antwortetAufBlatt(a, b) && !antwortetAufBlatt(b, a)) {
    g.push('brief');
  }
  return g;
}

/**
 * Die Baender fester Zeichen in einem Dokument: aufeinanderfolgende Blaetter,
 * zwischen denen ein festes Zeichen dafuer und keines dagegen steht
 * (`festVerbunden`, ADR 0524), tragen dieselbe Nummer. Rein.
 *
 * Innerhalb eines Bandes gelten das Jahr und (nur mit „Fortsetzung“ oder
 * derselben Nummer, `wofuer = 'art'`) die Art nicht: „Fortsetzung“,
 * „Seite 4 von 6“ nach „Seite 3 von 6“ und dieselbe Nummer sind Aussagen des
 * Dokuments ueber sich selbst, die Einordnung und das gelesene Jahr eines
 * einzelnen Blattes nur Vermutungen ueber einen Ausschnitt (wie ADR 0218 fuer
 * die Regeln). Am Stapel vom 2026-11-16 schnitt das Jahr eine Stromrechnung
 * ueber den Jahreswechsel zwischen Seite 3 und 4.
 */
export function festeBaender(
  blaetter: readonly Grenzblatt[],
  /** `jahr`: jedes feste Zeichen; `art`: nur die, die auch vor der Art gelten (`festVerbundenUeberArt`). */
  wofuer: 'jahr' | 'art' = 'jahr',
): Map<string, number> {
  const verbunden = wofuer === 'art' ? festVerbundenUeberArt : festVerbunden;
  const band = new Map<string, number>();
  let nr = 0;
  blaetter.forEach((b, i) => {
    if (i > 0 && !verbunden(blaetter[i - 1], b)) nr += 1;
    band.set(b.id, nr);
  });
  return band;
}

/**
 * Ob das Jahr zwischen zwei Blaettern nicht trennt, weil ein festes Band es
 * wechselt (ADR 0524): beide im selben Band, oder das Band des einen traegt
 * auch das Jahr des anderen. Am Stapel vom 2026-11-16 rechnete Seite 3 einer
 * Stromrechnung in 2025, Seite 4 in 2026; Seite 2 davor hing ohne festes
 * Zeichen an Seite 3 und haette sonst gegen Seite 4 getrennt.
 */
function jahrGehtUeberBand(
  blaetter: readonly Grenzblatt[],
  band: ReadonlyMap<string, number>,
): (x: Grenzblatt, y: Grenzblatt) => boolean {
  const jahre = new Map<number, Set<number>>();
  for (const b of blaetter) {
    const j = b.jahr ?? abrechnungsjahr(b.text);
    const nr = band.get(b.id);
    if (j === null || nr === undefined) continue;
    jahre.set(nr, (jahre.get(nr) ?? new Set()).add(j));
  }
  const jahrVon = (b: Grenzblatt) => b.jahr ?? abrechnungsjahr(b.text);
  return (x, y) => {
    const bx = band.get(x.id);
    const by = band.get(y.id);
    if (bx === undefined || by === undefined) return false;
    if (bx === by) return true;
    const jx = jahrVon(x);
    const jy = jahrVon(y);
    return (jx !== null && (jahre.get(by)?.has(jx) ?? false)) || (jy !== null && (jahre.get(bx)?.has(jy) ?? false));
  };
}

/**
 * Was an einem Dokument gegen die harten Grenzen verstoesst. Rein.
 *
 * Jedes Paar wird geprueft; die Art jedes Blattes gegen die des ersten.
 * `regelDokument` nennt je Blatt das Dokument der Regeln: was dort selbst
 * verbunden ist, verstoesst nur gegen die unbedingten Grenzen.
 */
export function verstoesse(
  dokument: readonly string[],
  blaetter: ReadonlyMap<string, Grenzblatt>,
  regelDokument: ReadonlyMap<string, number> = new Map(),
): Verstoss[] {
  const gefunden: Verstoss[] = [];
  const b = dokument.map((id) => blaetter.get(id)).filter((x): x is Grenzblatt => x !== undefined);
  const gemeinsam = (x: Grenzblatt, y: Grenzblatt) =>
    regelDokument.has(x.id) && regelDokument.get(x.id) === regelDokument.get(y.id);
  const artband = festeBaender(b, 'art');
  const imArtband = (x: Grenzblatt, y: Grenzblatt) => artband.get(x.id) === artband.get(y.id);
  const jahrUeberBand = jahrGehtUeberBand(b, festeBaender(b));
  for (let i = 0; i < b.length; i += 1) {
    for (let j = i + 1; j < b.length; j += 1) {
      for (const grenze of verstossZwischen(b[i], b[j])) {
        // Feste Zeichen gehen dem Jahr vor (ADR 0524).
        if (grenze === 'zeitraum' && jahrUeberBand(b[i], b[j])) continue;
        if (UNBEDINGT.includes(grenze) || !gemeinsam(b[i], b[j])) {
          gefunden.push({ grenze, blaetter: [b[i].id, b[j].id] });
        }
      }
    }
  }
  const kopf = b[0];
  for (const [i, blatt] of b.slice(1).entries()) {
    const vertragGehtWeiter = kopf.art === 'mietvertrag' && setztFort(b[i], blatt);
    // Und der Art (ADR 0524): ein Blatt, das ueber feste Zeichen am Kopf haengt.
    if (!gemeinsam(kopf, blatt) && !vertragGehtWeiter && !imArtband(kopf, blatt) && !artenVertraeglich(kopf.art, blatt.art)) {
      gefunden.push({ grenze: 'art', blaetter: [kopf.id, blatt.id] });
    }
  }
  return gefunden;
}

/**
 * Schneidet ein Dokument dort, wo ein Blatt gegen eine unbedingte Grenze
 * stoesst (`UNBEDINGT`: alle harten Grenzen ausser der Art). Rein. Der letzte
 * Riegel: er gilt auch fuer den Vorschlag der Regeln und fuer das Ergebnis.
 */
export function schneideAnHartenGrenzen(dokument: readonly string[], blaetter: ReadonlyMap<string, Grenzblatt>): string[][] {
  const stuecke: string[][] = [];
  let jetzt: string[] = [];
  const alle = dokument.map((id) => blaetter.get(id)).filter((x): x is Grenzblatt => x !== undefined);
  const jahrUeberBand = jahrGehtUeberBand(alle, festeBaender(alle));
  for (const id of dokument) {
    const blatt = blaetter.get(id);
    const stoesst = blatt !== undefined && jetzt.some((x) => {
      const davor = blaetter.get(x);
      return davor !== undefined && verstossZwischen(davor, blatt)
        .some((g) => UNBEDINGT.includes(g) && !(g === 'zeitraum' && jahrUeberBand(davor, blatt)));
    });
    if (stoesst) {
      stuecke.push(jetzt);
      jetzt = [];
    }
    jetzt.push(id);
  }
  if (jetzt.length > 0) stuecke.push(jetzt);
  return stuecke;
}

/**
 * Ordnet die Blaetter eines Dokuments nach ihrer gedruckten Seitenzahl, wo sie
 * eine tragen, wie `ordneUm` es beim Lesen tut. Rein. Durchsicht vom
 * 2026-10-05: das Modell stellte Seite 3 nach vorn, und sie wurde Kopf.
 *
 * Die Blaetter mit Zahl tauschen untereinander die Plaetze, die sie in der
 * Reihenfolge des Modells einnehmen; die ohne Zahl bleiben, wo das Modell sie
 * hingestellt hat — so bleibt der Brief vor seiner Zustimmungsseite.
 */
export function ordneNachSeiten(dokument: readonly string[], texte: ReadonlyMap<string, string>): string[] {
  const zahl = (id: string): number | null => gedruckteSeiten(texte.get(id) ?? '')[0] ?? null;
  const mitZahl = dokument.filter((id) => zahl(id) !== null)
    .sort((a, b) => (zahl(a) as number) - (zahl(b) as number));
  let k = 0;
  return dokument.map((id) => (zahl(id) === null ? id : mitZahl[k++]));
}

/**
 * Haelt die Dokumente des Modells gegen die harten Grenzen. Rein.
 * ADR 0278, Entscheidung 5.
 *
 * Ein Dokument ohne Verstoss bleibt, wie das Modell es gebildet hat. Eines mit
 * Verstoss wird geschnitten, **so wenig wie noetig und an den Grenzen des
 * Regelvorschlags**: jedes Paar, das gegen eine Grenze verstoesst, muss durch
 * einen Schnitt getrennt sein, und geschnitten wird nur zwischen zwei Blaettern,
 * die auch die Regeln getrennt haben — dort so spaet wie moeglich, also dicht
 * vor dem Blatt, an dem der Verstoss entsteht. Gibt es zwischen den beiden
 * keine solche Stelle, weil schon die Regeln sie verbunden haben, wird
 * unmittelbar vor dem zweiten geschnitten. Danach wird jedes Stueck erneut
 * geprueft, denn mit einem neuen ersten Blatt kann sich die Art aendern, gegen
 * die die uebrigen gehalten werden.
 *
 * Braucht ein Dokument mehr als einen Schnitt, gilt fuer seine Blaetter der
 * Vorschlag der Regeln, an den unbedingten Grenzen geschnitten: ein Verstoss
 * ist ein Fehler an einer Stelle, mehrere sind ein Dokument, dem nicht zu
 * trauen ist.
 *
 * Die erste Fassung vom 2026-10-05 schnitt ein Dokument mit Verstoss an
 * **allen** Grenzen der Regeln. Am Prueffall zerfiel damit ein zehnseitiger
 * Vertrag in zehn Blaetter, weil die Regeln ihn in der Reihenfolge der Ablage
 * nicht verbunden hatten — nur weil das Modell die Mieterhoehung davorgestellt
 * hatte. "An dieser Grenze gilt der Vorschlag der Regeln" heisst: an der einen.
 */
export function wendeGrenzenAn(
  modell: readonly (readonly string[])[],
  regel: readonly (readonly string[])[],
  blaetter: ReadonlyMap<string, Grenzblatt>,
): { dokumente: string[][]; verstoesse: Verstoss[] } {
  const regelDokument = new Map<string, number>();
  regel.forEach((d, i) => d.forEach((id) => regelDokument.set(id, i)));
  const getrenntDurchRegeln = (a: string, b: string) => {
    const x = regelDokument.get(a);
    return x === undefined || x !== regelDokument.get(b);
  };

  const dokumente: string[][] = [];
  const alle: Verstoss[] = [];
  for (const d of modell) {
    let offen: string[][] = [[...d]];
    // Endet, weil jedes Stueck mit Verstoss mindestens einmal geschnitten wird.
    while (offen.length > 0) {
      const stueck = offen.shift() as string[];
      const gefunden = verstoesse(stueck, blaetter, regelDokument);
      if (gefunden.length === 0) {
        dokumente.push(stueck);
        continue;
      }
      alle.push(...gefunden);
      const paare = gefunden
        .map((v) => [stueck.indexOf(v.blaetter[0]), stueck.indexOf(v.blaetter[1])].sort((x, y) => x - y))
        .sort((x, y) => x[1] - y[1]);
      // Schnitt k heisst: zwischen stueck[k] und stueck[k + 1].
      const schnitte = new Set<number>();
      for (const [i, j] of paare) {
        if ([...schnitte].some((k) => k >= i && k < j)) continue;
        let k = j - 1;
        while (k >= i && !getrenntDurchRegeln(stueck[k], stueck[k + 1])) k -= 1;
        schnitte.add(k >= i ? k : j - 1);
      }
      if (schnitte.size > 1) {
        // Die Dokumente der Regeln, soweit ihre Blaetter in diesem Stueck
        // liegen, in der Reihenfolge der Regeln.
        const hier = new Set(stueck);
        for (const r of regel) {
          const teil = r.filter((id) => hier.has(id));
          if (teil.length > 0) dokumente.push(...schneideAnHartenGrenzen(teil, blaetter));
        }
        for (const id of stueck) if (!regelDokument.has(id)) dokumente.push([id]);
        continue;
      }
      let anfang = 0;
      for (const k of [...schnitte].sort((x, y) => x - y)) {
        offen.push(stueck.slice(anfang, k + 1));
        anfang = k + 1;
      }
      offen.push(stueck.slice(anfang));
      offen = offen.filter((x) => x.length > 0);
    }
  }
  // Ein Verstoss, der in mehreren Runden gefunden wird, steht einmal da.
  const gesehen = new Set<string>();
  const einmal = alle.filter((v) => {
    const k = `${v.grenze}:${v.blaetter.join()}`;
    if (gesehen.has(k)) return false;
    gesehen.add(k);
    return true;
  });
  return { dokumente, verstoesse: einmal };
}

// --- Gleiche Rechnung, ADR 0492 Punkt 8 ---------------------------------------------

/** Eine Nummer zum Vergleichen: nur Buchstaben und Ziffern, klein. */
function nummernform(nummer: string): string {
  return nummer.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
}

/**
 * Die Beschriftung einer Rechnungsnummer: „Rechnungsnummer“, „Rechnungs-Nr.“,
 * „Rechnung Nr.“, „Rg.-Nr.“, „Re.-Nr.“. Nie Kunden-, Vertrags- oder
 * Belegnummer.
 */
const RECHNUNGSNUMMER_BESCHRIFTUNG = /\b(?:rechnungs?\s*-?\s*(?:nr|nummer)|rechnung\s+nr|rg\s*\.?\s*-?\s*nr|re\s*\.?\s*-?\s*nr)\b\.?/gi;

/**
 * Die Nummer hinter einer Beschriftung: nach Doppelpunkt, Leerraum, Stern oder
 * Tabellenstrich ein Lauf aus Buchstaben, Ziffern, Strich, Punkt,
 * Schraegstrich. `IN_DER_ZEILE` springt nicht ueber einen Zeilenumbruch.
 */
const NUMMER_NACH_BESCHRIFTUNG = /^[\s:.#|*]*([A-Za-z0-9][A-Za-z0-9\-\/.]*[A-Za-z0-9]|[A-Za-z0-9])/;
const NUMMER_IN_DER_ZEILE = /^[ \t:.#|*]*([A-Za-z0-9][A-Za-z0-9\-\/.]*[A-Za-z0-9]|[A-Za-z0-9])/;
/** Eine weitere Beschriftung in derselben Zeile: dann ist die Zeile ein Tabellenkopf. */
const WEITERE_BESCHRIFTUNG = /(?:nummer|\bnr\b|datum|\bdate\b|betrag|kunde)/i;

/**
 * Ob `nummer` im Text hinter der Beschriftung einer Rechnungsnummer steht,
 * **ganz**: die Nummer dort ist in der Nummernform dieselbe, nicht nur ihr
 * Anfang (Durchsicht 1 zu A2, Befund 4). Rein.
 */
export function stehtAlsRechnungsnummer(nummer: string, text: string): boolean {
  const form = nummernform(nummer);
  if (form.length < 4 || !/\p{N}/u.test(form)) return false;
  for (const m of text.matchAll(RECHNUNGSNUMMER_BESCHRIFTUNG)) {
    // Traegt die Zeile der Beschriftung eine zweite („Kundennummer
    // Rechnungsnummer“), ist sie ein Tabellenkopf, und die Zeile darunter
    // gehoert nicht sicher zu dieser Beschriftung (Durchsicht 2 zu A2).
    const anfang = text.lastIndexOf('\n', m.index) + 1;
    const ende = text.indexOf('\n', m.index + m[0].length);
    const zeile = text.slice(anfang, ende === -1 ? text.length : ende);
    const ohneDiese = zeile.slice(0, m.index - anfang) + zeile.slice(m.index - anfang + m[0].length);
    const muster = WEITERE_BESCHRIFTUNG.test(ohneDiese) ? NUMMER_IN_DER_ZEILE : NUMMER_NACH_BESCHRIFTUNG;
    const danach = muster.exec(text.slice(m.index + m[0].length, m.index + m[0].length + 60));
    if (danach !== null && nummernform(danach[1]) === form) return true;
  }
  return false;
}

/**
 * Ob zwei Blaetter dieselbe Rechnung tragen: dieselbe Art, dieselbe
 * gelesene Rechnungsnummer, die auf **beiden** Blaettern hinter der
 * Beschriftung einer Rechnungsnummer steht, dasselbe gelesene
 * Rechnungsdatum, und kein Widerspruch im Lieferanten: sind auf beiden einer
 * gelesen, steckt der eine als ganze Woerter im anderen (`gleicherLieferant`).
 * Fehlt er an einem, oder stammt er vom Bildrand, haelt das nicht auf (ADR
 * 0492, Punkt 8; Folgen 2026-11-12). Rein.
 *
 * Nur mit Beschriftung, weil zwei Rechnungen desselben Kunden vom selben Tag
 * dieselbe Kundennummer tragen; nur bei derselben Art, weil eine Mahnung
 * Nummer und Datum der gemahnten Rechnung nennt.
 */
export function gleicheRechnung(a: Grenzblatt, b: Grenzblatt): boolean {
  if (a.art === null || a.art !== b.art) return false;
  const na = a.rechnungsnummer ?? null;
  const nb = b.rechnungsnummer ?? null;
  const da = a.rechnungsdatum ?? null;
  if (na === null || nb === null || da === null || da !== (b.rechnungsdatum ?? null)) return false;
  if (nummernform(na) !== nummernform(nb)) return false;
  // Ein Lieferant nur aus allgemeinen Woertern zaehlt wie keiner (Durchsicht 2).
  const la = lieferantMitNamen(a.lieferant);
  const lb = lieferantMitNamen(b.lieferant);
  if (la !== null && lb !== null && !gleicherLieferant(la, lb)) return false;
  return stehtAlsRechnungsnummer(na, a.text) && stehtAlsRechnungsnummer(nb, b.text);
}

/**
 * Bindet Dokumente, die dieselbe Rechnung tragen (`gleicheRechnung`), zu
 * einem: nach dem Modell und nach dem Schnitt an den harten Grenzen, als
 * letzter Schritt. Rein. ADR 0492, Punkt 8.
 *
 * Eine unbedingte harte Grenze geht vor (`UNBEDINGT`): steht zwischen
 * irgendeinem Blatt des einen und des anderen Dokuments eine, bleiben sie
 * getrennt. Das gebundene Dokument steht an der Stelle des ersten, seine
 * Blaetter in der Reihenfolge der beiden, nach gedruckter Seitenzahl
 * geordnet (`ordneNachSeiten`).
 */
export function bindeGleicheRechnung(
  dokumente: readonly (readonly string[])[],
  blaetter: ReadonlyMap<string, Grenzblatt>,
): string[][] {
  const raus = dokumente.map((d) => [...d]);
  const texte = new Map([...blaetter.values()].map((b) => [b.id, b.text]));
  const blatt = (id: string) => blaetter.get(id);
  let geaendert = true;
  while (geaendert) {
    geaendert = false;
    suche: for (let i = 0; i < raus.length; i += 1) {
      for (let j = i + 1; j < raus.length; j += 1) {
        const bindet = raus[i].some((x) => raus[j].some((y) => {
          const a = blatt(x);
          const b = blatt(y);
          return a !== undefined && b !== undefined && gleicheRechnung(a, b);
        }));
        if (!bindet) continue;
        const sperrt = raus[i].some((x) => raus[j].some((y) => {
          const a = blatt(x);
          const b = blatt(y);
          return a !== undefined && b !== undefined && verstossZwischen(a, b).some((g) => UNBEDINGT.includes(g));
        }));
        if (sperrt) continue;
        raus[i] = ordneNachSeiten([...raus[i], ...raus[j]], texte);
        raus.splice(j, 1);
        geaendert = true;
        break suche;
      }
    }
  }
  return raus;
}

// --- Feste Zeichen am Ergebnis, ADR 0524 -------------------------------------------

/**
 * Haelt das Ergebnis gegen die festen Zeichen auf den Blaettern: nach dem
 * Modell, den harten Grenzen und der gleichen Rechnung, vor den Rueckseiten.
 * Rein. ADR 0524, Issue #1777.
 *
 * 1. **Ein neuer Titel nach einer Fortsetzung beginnt ein Dokument.** Traegt
 *    ein Blatt oben „Fortsetzung“ und das naechste im selben Dokument eine
 *    eigene Ueberschrift ohne „Fortsetzung“, wird dort geschnitten, ausser ein
 *    festes Zeichen verbindet die beiden oder die Paragraphen laufen weiter.
 *    Am Stapel vom 2026-11-16 hing so die letzte Seite einer „Information zur
 *    Abrechnung“ vorn an der Gesamtabrechnung danach, nur ueber den Vordruck.
 * 2. **Was ein festes Zeichen verbindet, kommt zusammen.** Zwei Blaetter, die
 *    im Stapel aufeinanderfolgen und zwischen denen ein festes Zeichen dafuer
 *    und keines dagegen steht (`festVerbunden`), stehen danach in einem
 *    Dokument, wenn das verbundene Dokument gegen keine harte Grenze
 *    verstoesst (`verstoesse`, in dem die Art und das Jahr innerhalb der
 *    festen Baender nicht gelten). Eine Datei, die fuer sich steht
 *    (`fuerSich`, eine PDF neben Fotos), bleibt fuer sich.
 *
 * Die Dokumente bleiben in ihrer Reihenfolge; ein verbundenes steht an der
 * Stelle des vorderen, nach gedruckter Seitenzahl geordnet.
 */
export function verbindeNachFestenZeichen(
  dokumente: readonly (readonly string[])[],
  reihenfolge: readonly string[],
  blaetter: ReadonlyMap<string, Grenzblatt>,
  fuerSich: ReadonlySet<string> = new Set(),
): string[][] {
  const texte = new Map([...blaetter.values()].map((b) => [b.id, b.text]));
  const raus: string[][] = [];
  for (const d of dokumente) {
    let jetzt: string[] = [];
    for (const id of d) {
      const davor = jetzt.length > 0 ? blaetter.get(jetzt[jetzt.length - 1]) : undefined;
      const blatt = blaetter.get(id);
      if (davor !== undefined && blatt !== undefined && MERKMALE.neuerTitelNachFortsetzung(davor.text, blatt.text)
        && !festVerbunden(davor, blatt) && !setztFort(davor, blatt)) {
        raus.push(jetzt);
        jetzt = [];
      }
      jetzt.push(id);
    }
    if (jetzt.length > 0) raus.push(jetzt);
  }
  for (let i = 1; i < reihenfolge.length; i += 1) {
    const a = reihenfolge[i - 1];
    const b = reihenfolge[i];
    if (fuerSich.has(a) || fuerSich.has(b)) continue;
    const ba = blaetter.get(a);
    const bb = blaetter.get(b);
    if (ba === undefined || bb === undefined || !festVerbunden(ba, bb)) continue;
    const x = raus.findIndex((d) => d.includes(a));
    const y = raus.findIndex((d) => d.includes(b));
    if (x < 0 || y < 0 || x === y) continue;
    const zusammen = ordneNachSeiten([...raus[x], ...raus[y]], texte);
    if (verstoesse(zusammen, blaetter).length > 0) continue;
    const [vorne, hinten] = x < y ? [x, y] : [y, x];
    raus[vorne] = zusammen;
    raus.splice(hinten, 1);
  }
  return raus;
}

/** Der Schluessel einer Frage an einer Blattgrenze in `beleg.hinweis_antworten`. ADR 0524. */
export const GRENZFRAGE = 'zusammengehoeren';

/** Warum gefragt wird. */
export type Grenzfragegrund =
  /** Ein Zeichen spricht dafuer, eines dagegen: etwa die Seitenzahl laeuft weiter, das „von“ nicht. */
  | 'zeichen_widersprechen'
  /** Nichts Festes spricht dafuer oder dagegen, aber das Blatt sieht aus wie eine Folgeseite. */
  | 'ohne_festes_zeichen';

/** Ein weiches Zeichen dafuer, nur fuer die Frage; es verbindet nichts. */
export type WeichesZeichen =
  | 'seite_folgt_anderes_von'
  | 'gliederung'
  | 'satzabbruch'
  | 'gleiche_ueberschrift'
  | 'seite_ohne_angabe_davor';

/** Eine Frage an der Grenze zwischen zwei Blaettern: gehoeren sie zusammen? ADR 0524. */
export type Grenzfrage = {
  /** Das vordere und das hintere Blatt, im Stapel direkt hintereinander. */
  blaetter: [string, string];
  grund: Grenzfragegrund;
  /** Was dafuer und dagegen spricht, als Namen ohne Text, fuer den Vermerk. */
  dafuer: (Dafuer | WeichesZeichen)[];
  dagegen: (Dagegen | 'wohnung' | 'seite_doppelt' | 'zeitraum')[];
};

/** Die Schluessel der Frage zwischen `a` und `b`. */
export function schluesselDerGrenzfrage(a: string, b: string): string {
  return `${GRENZFRAGE}|${a}|${b}`;
}

/** Die beiden Blaetter aus einem Schluessel, oder null, wenn er keiner ist. */
export function blaetterDerGrenzfrage(schluessel: string): [string, string] | null {
  const teile = schluessel.split('|');
  return teile.length === 3 && teile[0] === GRENZFRAGE && teile[1] !== '' && teile[2] !== '' ? [teile[1], teile[2]] : null;
}

/** Die Antwort, unter der eine Frage an einer Blattgrenze gestellt und noch offen ist. */
export const GRENZFRAGE_OFFEN = 'offen';

/** Die beiden Antworten auf die Frage: ja verbindet, nein laesst getrennt. */
export const GRENZFRAGE_ANTWORTEN = ['ja', 'nein'] as const;
export type Grenzfrageantwort = typeof GRENZFRAGE_ANTWORTEN[number];

/** Eine offene Frage am Kopf eines Dokuments. */
export type OffeneGrenzfrage = { schluessel: string; blaetter: [string, string]; grund: Grenzfragegrund };

/**
 * Die offenen Fragen an einer Blattgrenze aus `beleg.hinweis_antworten` eines
 * Kopfes, die heute noch gelten: beide Blaetter gibt es, und sie stehen in
 * verschiedenen Dokumenten. `kopfVon` nennt den Kopf des Dokuments eines
 * Blattes, oder nichts, wenn es das Blatt nicht gibt. Rein. ADR 0524.
 *
 * Eine Frage, deren Blaetter der Vermieter inzwischen selbst verbunden hat,
 * hat sich erledigt und steht nicht mehr da.
 */
export function offeneGrenzfragen(
  spalte: unknown,
  kopfVon: (id: string) => string | undefined,
): OffeneGrenzfrage[] {
  if (spalte === null || typeof spalte !== 'object' || Array.isArray(spalte)) return [];
  const raus: OffeneGrenzfrage[] = [];
  for (const [schluessel, eintrag] of Object.entries(spalte as Record<string, unknown>)) {
    const paar = blaetterDerGrenzfrage(schluessel);
    const e = eintrag as { antwort?: unknown; wert?: unknown } | null;
    if (paar === null || !e || e.antwort !== GRENZFRAGE_OFFEN) continue;
    const ka = kopfVon(paar[0]);
    const kb = kopfVon(paar[1]);
    if (ka === undefined || kb === undefined || ka === kb) continue;
    const grund: Grenzfragegrund = e.wert === 'ohne_festes_zeichen' ? 'ohne_festes_zeichen' : 'zeichen_widersprechen';
    raus.push({ schluessel, blaetter: paar, grund });
  }
  return raus;
}

function seitenDesTexts(text: string): string[] {
  return text.split(SEITENWECHSEL).map((s) => s.trim()).filter((s) => s !== '');
}

/**
 * Wo das Ergebnis zwei Blaetter trennt, die zusammengehoeren koennten: die
 * Fragen „Gehören diese beiden Seiten zusammen?“. Rein. ADR 0524, Issue #1777.
 *
 * Betrachtet wird jede Grenze zwischen zwei Blaettern, die im Stapel direkt
 * hintereinander liegen und im Ergebnis in **verschiedenen** Dokumenten
 * stehen. Gefragt wird, wo
 *
 * - ein festes Zeichen dafuer spricht und sie trotzdem getrennt sind, weil
 *   ein Zeichen dagegen oder eine harte Grenze steht;
 * - ein weiches Zeichen dafuer spricht (die Seitenzahl laeuft weiter bei
 *   anderem „von“, die Paragraphen laufen weiter, der Satz laeuft ueber die
 *   Grenze, dieselbe Ueberschrift, „Seite 2“ nach einem Blatt ohne Angabe) und
 *   eines dagegen: ein anderes „von“, dieselbe Seitenzahl, eine andere
 *   Wohnung, eine an einer Stelle andere Rechnungsnummer;
 * - nur dieselbe Ueberschrift oder „Seite 2“ nach einem Blatt ohne Angabe
 *   dafuer spricht und nichts dagegen;
 * - nur eine an einer Stelle andere Rechnungsnummer dagegen spricht.
 *
 * Nie gefragt wird, wo sicher getrennt ist: das zweite Blatt nennt sich Seite 1
 * oder beginnt mit einer Anrede, eine andere Nummer, ein anderes Objekt, zwei
 * Schreiben mit verschiedenem Datum, eine Zustimmung neben einem Vertrag, ein
 * anderes Jahr ohne festes Zeichen dafuer. Und nie an einer Datei, die fuer
 * sich steht. Verbunden wird erst auf die Antwort.
 */
export function grenzfragen(
  dokumente: readonly (readonly string[])[],
  reihenfolge: readonly string[],
  blaetter: ReadonlyMap<string, Grenzblatt>,
  fuerSich: ReadonlySet<string> = new Set(),
): Grenzfrage[] {
  const nr = new Map<string, number>();
  dokumente.forEach((d, i) => d.forEach((id) => nr.set(id, i)));
  const fragen: Grenzfrage[] = [];
  for (let i = 1; i < reihenfolge.length; i += 1) {
    const a = blaetter.get(reihenfolge[i - 1]);
    const b = blaetter.get(reihenfolge[i]);
    if (a === undefined || b === undefined || fuerSich.has(a.id) || fuerSich.has(b.id)) continue;
    if (!nr.has(a.id) || !nr.has(b.id) || nr.get(a.id) === nr.get(b.id)) continue;

    const z = harteZeichen(a, b);
    const grenzen = verstossZwischen(a, b);
    if (grenzen.some((g) => g === 'objekt' || g === 'brief' || g === 'zustimmung')) continue;
    if (grenzen.includes('kennung') && !z.dagegen.includes('nummer_fast_gleich')) continue;
    if (z.dagegen.includes('seite_eins') || z.dagegen.includes('andere_nummer')) continue;
    const aSeiten = seitenDesTexts(a.text);
    const bSeiten = seitenDesTexts(b.text);
    const aLetzte = aSeiten[aSeiten.length - 1] ?? '';
    const bErste = bSeiten[0] ?? '';
    if (MERKMALE.hatAnrede(bErste.split('\n').slice(0, 25).join('\n'))) continue;
    if (grenzen.includes('zeitraum') && z.dafuer.length === 0) continue;

    const weich: WeichesZeichen[] = [];
    const sa = seitenangabe(aLetzte || null);
    const sb = seitenangabe(bErste || null);
    if (sa !== null && sb !== null && sa.von !== sb.von && sb.seite === sa.seite + 1) weich.push('seite_folgt_anderes_von');
    const vorher = MERKMALE.paragraphen(aLetzte);
    const hier = MERKMALE.paragraphen(bErste);
    if (vorher.length > 0 && hier.length > 0) {
      const niedrigste = Math.min(...hier);
      const hoechste = Math.max(...vorher);
      if (niedrigste > 1 && niedrigste >= hoechste && niedrigste <= hoechste + 1) weich.push('gliederung');
    }
    if (MERKMALE.brichtAb(aLetzte) && MERKMALE.faengtMittendrinAn(bErste)) weich.push('satzabbruch');
    if (MERKMALE.gleicheUeberschrift(a.text, b.text)) weich.push('gleiche_ueberschrift');
    if (sb !== null && sb.seite > 1 && sa === null && seitennummer(aLetzte) === null
      && a.art !== null && artenVertraeglich(a.art, b.art)) weich.push('seite_ohne_angabe_davor');

    const dagegen: Grenzfrage['dagegen'] = [...z.dagegen];
    if (grenzen.includes('wohnung')) dagegen.push('wohnung');
    if (grenzen.includes('seite_doppelt')) dagegen.push('seite_doppelt');
    if (grenzen.includes('zeitraum')) dagegen.push('zeitraum');
    const dafuer: Grenzfrage['dafuer'] = [...z.dafuer, ...weich];

    const folgeseite = weich.includes('gleiche_ueberschrift') || weich.includes('seite_ohne_angabe_davor');
    const nurFastGleich = dagegen.length === 1 && dagegen[0] === 'nummer_fast_gleich';
    let grund: Grenzfragegrund | null = null;
    if (dafuer.length > 0 && dagegen.length > 0) grund = 'zeichen_widersprechen';
    else if (z.dafuer.length > 0) grund = 'zeichen_widersprechen';
    else if (folgeseite && dagegen.length === 0) grund = 'ohne_festes_zeichen';
    else if (nurFastGleich) grund = 'zeichen_widersprechen';
    if (grund !== null) fragen.push({ blaetter: [a.id, b.id], grund, dafuer, dagegen });
  }
  return fragen;
}

// --- Die Reihenfolge eines gemischten Stapels -------------------------------------

/**
 * Die Reihenfolge eines Stapels. Rein. Festlegung von Lasse vom 2026-10-05
 * (ADR 0278, aendert ADR 0088 an der Stelle "eine Uhr fuer den Stapel").
 *
 * - Ohne PDF, oder nur PDF: eine Uhr wie in ADR 0088 — tragen alle Blaetter
 *   eine Aufnahmezeit, gilt sie, sonst fuer alle die Ablagezeit. Ein Foto
 *   ohne Aufnahmezeit (Bildschirmfoto, umgewandeltes HEIC) laesst also den
 *   ganzen Fotostapel nach der Ablagezeit ordnen, wie bisher.
 * - **Gemischt** — Fotos und PDF, an der Endung erkannt (`istPdf`) —: die
 *   Fotos nach dieser einen Uhr, dahinter die PDF nach ihrer Ablagezeit, und
 *   **jede PDF steht zunaechst fuer sich** (`fuerSich`). Vorher galt dann fuer
 *   alle die Ablagezeit, und im Lauf vom 2026-10-04 lagen so zwei fremde
 *   Blaetter zwischen Seite 1 und Seite 2 eines Vertrags.
 *
 * Verglichen wird als Zeitpunkt; was sich nicht lesen laesst, faellt ans Ende.
 */
export function ordneStapel<T extends Stapeldatei>(
  zeilen: readonly T[],
): { reihenfolge: T[]; fuerSich: Set<T> } {
  const zeit = (roh: string | null): number => {
    const n = roh === null ? Number.NaN : Date.parse(roh);
    return Number.isNaN(n) ? Number.MAX_SAFE_INTEGER : n;
  };
  const nachAblage = (liste: readonly T[]) => [...liste].sort((a, b) => zeit(a.erstellt_am) - zeit(b.erstellt_am));
  // Eine Uhr fuer eine Liste (ADR 0088): die Aufnahmezeit, wenn jedes Blatt
  // eine traegt, sonst fuer alle die Ablagezeit.
  const eineUhr = (liste: readonly T[]) => (liste.every((z) => z.aufgenommen_am !== null)
    ? [...liste].sort((a, b) => zeit(a.aufgenommen_am) - zeit(b.aufgenommen_am))
    : nachAblage(liste));
  const pdf = zeilen.filter(istPdf);
  const uebrige = zeilen.filter((z) => !istPdf(z));
  if (pdf.length === 0 || uebrige.length === 0) return { reihenfolge: eineUhr(zeilen), fuerSich: new Set() };
  return { reihenfolge: [...eineUhr(uebrige), ...nachAblage(pdf)], fuerSich: new Set(pdf) };
}

/** Was `ordneStapel` von einer Datei braucht. Pfad und Name, um eine PDF zu erkennen. */
export type Stapeldatei = {
  aufgenommen_am: string | null;
  erstellt_am: string;
  datei_pfad?: string | null;
  original_dateiname?: string | null;
};

/**
 * Ob eine Datei eine PDF ist: an der Endung des abgelegten Pfades, die der
 * Server beim Ablegen aus dem erkannten Medientyp setzt (`ERLAUBT`,
 * lib/server/belege.ts), sonst am Dateinamen. Zweite Durchsicht vom
 * 2026-10-05: vorher galt jede Datei ohne Aufnahmezeit als PDF, auch ein
 * Bildschirmfoto im Fotostapel.
 */
export function istPdf(z: Pick<Stapeldatei, 'datei_pfad' | 'original_dateiname'>): boolean {
  const name = z.datei_pfad ?? z.original_dateiname ?? '';
  return /\.pdf$/i.test(name.trim());
}

// --- Was geschuetzt ist ------------------------------------------------------------

/** Die Spalten einer Belegzeile, an denen Handlungen des Vermieters haengen. */
export type Nutzerzustand = {
  vom_nutzer_geprueft?: boolean | null;
  automatisch_uebernommen_am?: string | null;
  bestaetigte_art?: string | null;
  anschluss_grund?: string | null;
  entwurf?: unknown;
  notiz?: string | null;
  zahlungsdatum?: string | null;
  bezahlt_im_monat?: string | null;
  bezahlt_im_jahr?: number | null;
  hinweis_antworten?: unknown;
  frueherer_vertrag?: boolean | null;
  zurueckgeholt_am?: string | null;
  name_von_hand?: string | null;
};

/**
 * Ob eine Zeile etwas traegt, das der Vermieter getan hat oder die Software
 * fuer ihn uebernommen hat. Rein. Ein Dokument mit einer solchen Zeile wird
 * beim Zusammenfuegen ganz ausgelassen (ADR 0278, Entscheidung 2): bestaetigt,
 * ohne Pruefbildschirm uebernommen (ADR 0206), Art bestaetigt (ADR 0234), von
 * Hand abgespalten (ADR 0218), schon zusammengefuegt, und alles, was er an der
 * Zeile eingetragen hat — Entwurf, Notiz, Zahlung, Antworten auf Hinweise,
 * frueherer Vertrag, zurueckgeholt, Name von Hand. Wuerde ein solcher Kopf
 * ein angehaengtes Blatt, saehe niemand mehr, was daran steht.
 *
 * Ein weggeklickter Hinweis auf eine fehlende Seite zaehlt nicht (ADR 0446,
 * Punkt 13): er sagt etwas ueber die Seiten, die das Dokument hatte, und
 * sperrte sonst gerade das Anhaengen der fehlenden. Ebenso nicht eine Frage
 * an einer Blattgrenze (`GRENZFRAGE`, ADR 0524): sie sperrte sonst gerade
 * das Verbinden, nach dem sie fragt.
 */
export function traegtNutzerzustand(z: Nutzerzustand): boolean {
  const gesetzt = (w: unknown) => w !== null && w !== undefined;
  const hinweise = z.hinweis_antworten;
  const hinweiseDa = gesetzt(hinweise) && (Array.isArray(hinweise)
    ? hinweise.length > 0
    : typeof hinweise === 'object'
      && Object.keys(hinweise as object).some((k) => !k.startsWith(`${SEITEN_HINWEIS}|`) && !k.startsWith(`${GRENZFRAGE}|`)));
  return z.vom_nutzer_geprueft === true || gesetzt(z.automatisch_uebernommen_am) || gesetzt(z.bestaetigte_art)
    || z.anschluss_grund === VON_HAND_GELOEST || z.anschluss_grund === ZUSAMMENGEFUEGT
    || gesetzt(z.entwurf) || gesetzt(z.notiz) || gesetzt(z.zahlungsdatum) || gesetzt(z.bezahlt_im_monat) || gesetzt(z.bezahlt_im_jahr)
    || hinweiseDa || z.frueherer_vertrag === true || gesetzt(z.zurueckgeholt_am) || gesetzt(z.name_von_hand);
}

// --- Was an einem zusammengefuegten Dokument noch nachzulesen ist --------------------

/**
 * Wie viele Blaetter eine Station hoechstens hat, damit sie zusammengefuegt
 * wird. Darueber bleibt sie, wie das Lesen sie hinterlassen hat, und Vermerk,
 * Antwort und Lesestand sagen es (zweite Durchsicht vom 2026-10-05: gezaehlt
 * wurden alle, eingesammelt nur die ersten 200). Gesetzt.
 */
export const HOECHSTENS_STATION = 200;

/**
 * Der Anfang des Fehlers an einer Lesung, die beim Nachlesen gescheitert ist
 * (ADR 0278, Entscheidung 9). Daran zaehlt `nachlesestand` die Versuche.
 */
export const NACHLESEN_GESCHEITERT = 'Nachlesen gescheitert: ';

/**
 * Nach so vielen gescheiterten Versuchen wird ein Blatt nicht mehr nachgelesen:
 * es behaelt seine Lesung mit dem Fragebogen, mit dem es zuerst gelesen wurde,
 * und das Dokument gilt als fertig, mit Hinweis. Gesetzt.
 */
export const NACHLESEN_VERSUCHE = 3;

/** Eine Lesung, wie `nachlesestand` sie braucht. Aufsteigend nach `erstellt_am`. */
export type Nachleselesung = {
  beleg_id: string;
  herkunft: string;
  fehler: string | null;
  erstellt_am: string;
  vorschlag: unknown;
};

export type Nachlesestand = {
  /** Blaetter, die noch mit dem Fragebogen ihres Dokuments zu lesen sind. */
  falsch: string[];
  /** Blaetter, deren Nachlesen `NACHLESEN_VERSUCHE`-mal gescheitert ist. */
  aufgegeben: string[];
  /**
   * Ob ohne Neulesen etwas zu richten ist: eine vereinigte Lesung fehlt, ist
   * aelter als eine eigene oder steht an einem Dokument, das keine braucht;
   * ein angehaengtes Blatt traegt noch eine; ein Blatt fuer sich traegt noch
   * die vereinigte statt der eigenen. Erst wenn `falsch` leer ist.
   */
  zuRichten: boolean;
};

/**
 * Was an einem zusammengefuegten Dokument noch offen ist. Rein. ADR 0278,
 * Entscheidung 9; seit der zweiten Durchsicht vom 2026-10-05 eine Funktion,
 * damit das Nachlesen und der Lesestand dasselbe zaehlen — vorher stand, dass
 * noch nachzulesen war, nur in der Antwort des ersten Anstosses.
 *
 * `blaetter` sind die Kennungen des Dokuments, der Kopf zuerst; `bogen` ist der
 * Fragebogen seiner Art, null, wenn sie keinen hat.
 */
export function nachlesestand(
  blaetter: readonly string[],
  bogen: Lesebogen | null,
  lesungen: readonly Nachleselesung[],
): Nachlesestand {
  const eigene = new Map<string, Nachleselesung>();
  const versuche = new Map<string, number>();
  for (const l of lesungen) {
    if (l.herkunft !== 'zusammengefuehrt' && l.fehler === null) eigene.set(l.beleg_id, l);
    if (l.fehler !== null && l.fehler.startsWith(NACHLESEN_GESCHEITERT)) {
      versuche.set(l.beleg_id, (versuche.get(l.beleg_id) ?? 0) + 1);
    }
  }
  const falsch: string[] = [];
  const aufgegeben: string[] = [];
  if (bogen !== null) {
    for (const id of blaetter) {
      if (bogenDerLesung(eigene.get(id)?.vorschlag ?? null) === bogen) continue;
      if ((versuche.get(id) ?? 0) >= NACHLESEN_VERSUCHE) aufgegeben.push(id);
      else falsch.push(id);
    }
  }
  if (falsch.length > 0) return { falsch, aufgegeben, zuRichten: false };

  const kopf = blaetter[0];
  const juengsteAmKopf = lesungen.filter((l) => l.beleg_id === kopf).pop();
  const vereinigtAnBlatt = blaetter.slice(1)
    .some((id) => lesungen.some((l) => l.beleg_id === id && l.herkunft === 'zusammengefuehrt'));
  let zuRichten = vereinigtAnBlatt;
  if (blaetter.length > 1) {
    const vereinigt = juengsteAmKopf?.herkunft === 'zusammengefuehrt';
    if (bogen === null) zuRichten ||= lesungen.some((l) => l.beleg_id === kopf && l.herkunft === 'zusammengefuehrt');
    else {
      zuRichten ||= !vereinigt
        || blaetter.some((id) => (eigene.get(id)?.erstellt_am ?? '') > (juengsteAmKopf?.erstellt_am ?? ''));
    }
  } else {
    zuRichten ||= juengsteAmKopf?.herkunft === 'zusammengefuehrt'
      || (bogen === null && bogenDerLesung(eigene.get(kopf)?.vorschlag ?? null) !== null);
  }
  return { falsch, aufgegeben, zuRichten };
}

/**
 * Die Art eines zusammengefuegten Dokuments, nach der es nachgelesen wird:
 * die am Kopf; fehlt sie — die vereinigte Lesung setzt sie aus dem Gelesenen,
 * und das kann leer sein —, die Einordnung seiner juengsten eigenen Lesung
 * (seit ADR 0321 die Art des Textmodells darin, wo es geantwortet hat).
 * Rein. Fuer das Nachlesen und den Lesestand dieselbe.
 */
export function artDesKopfes(
  dokumentart: string | null,
  lesungenDesKopfes: readonly { herkunft: string; fehler: string | null; einordnung?: unknown }[],
): Dokumentart | null {
  if (istDokumentart(dokumentart)) return dokumentart;
  const eigene = lesungenDesKopfes.filter((l) => l.herkunft !== 'zusammengefuehrt' && l.fehler === null).pop();
  // Die des Textmodells, wo es geantwortet hat, sonst die der Einordnung (ADR 0321).
  const eingeordnet = artDerEinordnung(eigene?.einordnung);
  return eingeordnet !== null && istDokumentart(eingeordnet) ? eingeordnet : null;
}

// --- Von Hand verbinden (ADR 0302) --------------------------------------------------

/** Ein Blatt eines der beiden Dokumente, wie das Verbinden es braucht. */
export type Verbindungsblatt = { id: string; teil_von: string | null; seite: number | null; erstellt_am: string };

/**
 * Die Blaetter des verbundenen Dokuments, der Kopf zuerst. Rein. ADR 0302,
 * Punkt 3.
 *
 * Der Kopf bleibt der Kopf des vorderen Dokuments: an ihm steht, was der
 * Vermieter am Dokument schon getan hat. Die uebrigen Blaetter folgen nach der
 * gedruckten Seitenzahl; ohne Seitenzahl in ihrer bisherigen Reihenfolge, das
 * vordere Dokument zuerst (`ordneNachSeiten` laesst Blaetter ohne Zahl an
 * ihrem Platz).
 */
export function verbindungsreihe(
  vorne: readonly Verbindungsblatt[],
  hinten: readonly Verbindungsblatt[],
  texte: ReadonlyMap<string, string>,
): string[] {
  const nachStelle = (a: Verbindungsblatt, b: Verbindungsblatt) =>
    (a.teil_von === null ? 0 : 1) - (b.teil_von === null ? 0 : 1)
    || (a.seite ?? 1) - (b.seite ?? 1)
    || a.erstellt_am.localeCompare(b.erstellt_am);
  const [kopf, ...rest] = [...vorne].sort(nachStelle);
  const folge = [...rest, ...[...hinten].sort(nachStelle)].map((b) => b.id);
  return [kopf.id, ...ordneNachSeiten(folge, texte)];
}

/** Der Satz zu einer harten Grenze, fuer den Vermieter. ADR 0302, Punkt 4. */
const GRENZSATZ: Record<Verstoss['grenze'], string> = {
  wohnung: 'nennt eine andere Einheit als die Seite davor',
  objekt: 'gehört zu einem anderen Objekt als die Seite davor',
  zustimmung: 'ist ein Erhöhungsschreiben, die Seite davor ein Vertrag',
  art: 'ist als eine andere Art Dokument gelesen als die Seite davor',
  kennung: 'trägt eine andere Rechnungs- oder Belegnummer als die Seite davor',
  seite_doppelt: 'trägt dieselbe Seitenzahl wie eine andere Seite',
  zeitraum: 'rechnet ein anderes Jahr ab als die Seite davor',
  brief: 'ist ein Schreiben mit einem anderen Datum als die Seite davor',
};

/** Ein Hinweis zu einer Stelle des verbundenen Dokuments. */
export type Verbindungshinweis = { blatt: string; seite: number; grenze: Verstoss['grenze']; text: string };

/**
 * Was gegen die Verbindung spricht: je Stelle mit einer harten Grenze ein
 * Satz. Rein. Verbunden wird trotzdem (ADR 0302, Punkt 4); `name` gibt den
 * Namen eines Blattes fuer den Satz.
 */
export function verbindungshinweise(
  grenzen: readonly Grenze[],
  reihe: readonly string[],
  name: (id: string) => string,
): Verbindungshinweis[] {
  return grenzen.flatMap((g) => g.hart.map((grenze) => {
    const seite = reihe.indexOf(g.zwischen[1]) + 1;
    return {
      blatt: g.zwischen[1], seite, grenze,
      text: `Seite ${seite} (${name(g.zwischen[1])}) ${GRENZSATZ[grenze]}.`,
    };
  }));
}
