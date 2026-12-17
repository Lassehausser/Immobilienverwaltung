// Welche Blaetter einer Station hochgeladen und noch nicht gelesen sind.
// ADR 0279, Issue #656.
//
// Zwei Leser:
//
// - der Einrichtungsstand (`ladeEinrichtungsstand`): solange in der Station
//   "Betriebskostenabrechnung" ein Blatt auf sein Lesen wartet, wartet die
//   Einrichtung (Punkt 6);
// - die Uebernahme nach dem Lesen (`nachDemLesen`): solange in derselben
//   Station ein Blatt auf sein Lesen wartet, kann es eine weitere Seite der
//   Abrechnung sein, und uebernommen wird erst nach dem letzten (Punkt 2).
//
// **Ungelesen** heisst: ein Kopf mit Datei, zu dem es keine Lesung gibt, auch
// keinen Fehlversuch. Vorgefiltert wird an `seite`: das Lesen setzt sie
// (lib/server/belege.ts, `lieseBeleg`), und solange sie leer ist, bleibt die
// Liste kurz, die gegen die Lesungen gehalten wird.
//
// **Gewartet wird nur eine Frist lang** (Durchsicht 1 zu E2, 2026-10-05). Ein
// Blatt, das hochgeladen und nie gelesen wurde (Browser zu, Netz weg), hielte
// sonst die Einrichtung und jede Uebernahme der Station fuer immer an. Die
// Frist laeuft ab dem Hochladen des Blattes oder ab dem letzten Leseversuch in
// derselben Station, was spaeter ist (Durchsicht 2): solange die Station Blatt
// fuer Blatt gelesen wird, wartet auch das letzte, selbst wenn das Ganze
// laenger dauert. Erst `LESEFRIST_MINUTEN` nach beidem wartet niemand mehr
// darauf; es ist liegengeblieben und wird als offener Punkt gemeldet. Ebenso ein Blatt, dessen
// Lesen gescheitert ist: auf es wartet niemand, es braucht den Vermieter.
//
// **Seit ADR 0311 liest und wiederholt der Server selbst.** Ein Blatt, das er
// gerade liest oder zwischen zwei Versuchen haelt (`lesen_seit`), wartet,
// gleich wie alt es ist. Ein gescheitertes Blatt, das noch einen Versuch
// bekommt, wartet wie ein ungelesenes, mit derselben Frist. Als gescheitert
// gemeldet wird nur, was endgueltig gescheitert ist (ADR 0310, Punkt 1).

import { lesezustand, type Kurzlesung } from '../beleg/lesezustand.ts';
import { fehler, type Angemeldet } from './supabase.ts';
import type { Fehler } from '../vertrag.ts';

/** Wie lange nach dem Hochladen auf das Lesen eines Blattes gewartet wird. */
export const LESEFRIST_MINUTEN = 10;

/** Wie es um das Lesen der Blaetter einer Station steht, je Kennung. */
export type Lesestand = {
  /** Ungelesen, hochgeladen vor weniger als der Frist: darauf wird gewartet. */
  wartend: string[];
  /** Ungelesen, hochgeladen vor der Frist oder laenger: liegengeblieben. */
  liegengeblieben: string[];
  /** Endgueltig gescheitert: jeder Versuch der Reihe (ADR 0310, ADR 0311). */
  gescheitert: string[];
};

/**
 * Teilt die ungelesenen Blaetter nach der Frist. Rein. Ein Blatt ohne
 * lesbaren Zeitpunkt gilt als liegengeblieben: auf etwas, dessen Alter
 * niemand kennt, wird nicht gewartet.
 */
export function teileNachFrist(
  blaetter: readonly { id: string; erstellt_am: string | null }[],
  jetzt: number,
  fristMinuten = LESEFRIST_MINUTEN,
  /** Der letzte Leseversuch in derselben Station, oder null. */
  letzterLeseversuch: string | null = null,
): { wartend: string[]; liegengeblieben: string[] } {
  const grenze = jetzt - fristMinuten * 60_000;
  const gelesenAm = letzterLeseversuch === null ? NaN : Date.parse(letzterLeseversuch);
  const wartend: string[] = [];
  const liegengeblieben: string[] = [];
  for (const b of blaetter) {
    const hochgeladen = b.erstellt_am === null ? NaN : Date.parse(b.erstellt_am);
    const zeiten = [hochgeladen, gelesenAm].filter(Number.isFinite);
    const zeit = zeiten.length ? Math.max(...zeiten) : NaN;
    if (Number.isFinite(zeit) && zeit > grenze) wartend.push(b.id);
    else liegengeblieben.push(b.id);
  }
  return { wartend, liegengeblieben };
}

/**
 * Der Lesestand einer Station. `stufe` null heisst: die Blaetter ohne
 * Station, etwa aus "Dokument hochladen". `jetzt` in Millisekunden.
 */
export async function lesestandDerStation(
  angemeldet: Angemeldet,
  stufe: string | null,
  jetzt: number = Date.now(),
): Promise<Lesestand | Fehler> {
  const { client } = angemeldet;

  // Ungelesen: ohne Seite, ohne jede Lesung.
  const basis1 = client.from('beleg').select('id, erstellt_am, lesen_seit, lesen_aufgegeben_am')
    .is('teil_von', null).is('seite', null).not('datei_pfad', 'is', null).limit(200);
  const ohneSeite = await (stufe === null ? basis1.is('erklaerte_art', null) : basis1.eq('erklaerte_art', stufe));
  if (ohneSeite.error) return fehler('serverfehler', `Ungelesene Blaetter suchen: ${ohneSeite.error.message}`);
  type Kandidat = { id: string; erstellt_am: string | null; lesen_seit: string | null; lesen_aufgegeben_am: string | null };
  const kandidaten = ohneSeite.data as Kandidat[];

  // Gescheitert: gelesen (Seite gesetzt), aber ohne Art, und jede Lesung ein Fehlversuch.
  const basis2 = client.from('beleg').select('id, erstellt_am, lesen_seit, lesen_aufgegeben_am')
    .is('teil_von', null).not('seite', 'is', null).is('geltende_art', null).not('datei_pfad', 'is', null).limit(200);
  const ohneArt = await (stufe === null ? basis2.is('erklaerte_art', null) : basis2.eq('erklaerte_art', stufe));
  if (ohneArt.error) return fehler('serverfehler', `Blaetter ohne Art suchen: ${ohneArt.error.message}`);
  const ohneArtZeilen = ohneArt.data as Kandidat[];
  const ohneArtIds = ohneArtZeilen.map((z) => z.id);

  const ids = [...kandidaten.map((k) => k.id), ...ohneArtIds];
  if (ids.length === 0) return { wartend: [], liegengeblieben: [], gescheitert: [] };

  // Der letzte Leseversuch der Station: an ihm haengt die Frist mit.
  const basis3 = client.from('beleg').select('id').not('seite', 'is', null)
    .order('erstellt_am', { ascending: false }).limit(200);
  const gelesene = await (stufe === null ? basis3.is('erklaerte_art', null) : basis3.eq('erklaerte_art', stufe));
  if (gelesene.error) return fehler('serverfehler', `Gelesene Blaetter suchen: ${gelesene.error.message}`);
  const gelesenIds = (gelesene.data as { id: string }[]).map((z) => z.id);
  let letzterLeseversuch: string | null = null;
  if (gelesenIds.length) {
    const letzte = await client.from('beleg_extraktion').select('erstellt_am').in('beleg_id', gelesenIds)
      .order('erstellt_am', { ascending: false }).limit(1);
    if (letzte.error) return fehler('serverfehler', `Letzten Leseversuch suchen: ${letzte.error.message}`);
    letzterLeseversuch = (letzte.data as { erstellt_am: string }[])[0]?.erstellt_am ?? null;
  }

  const lesungen = await client.from('beleg_extraktion').select('beleg_id, herkunft, fehler, erstellt_am').in('beleg_id', ids);
  if (lesungen.error) return fehler('serverfehler', `Lesungen nachschlagen: ${lesungen.error.message}`);
  const jeBlatt = new Map<string, Kurzlesung[]>();
  for (const l of lesungen.data as (Kurzlesung & { beleg_id: string })[]) {
    jeBlatt.set(l.beleg_id, [...(jeBlatt.get(l.beleg_id) ?? []), l]);
  }

  // Je Blatt einmal, auch wenn es in beiden Abfragen steht.
  const alle = new Map<string, Kandidat>([...kandidaten, ...ohneArtZeilen].map((k) => [k.id, k]));
  const liest: string[] = [];
  const offen: Kandidat[] = [];
  const gescheitert: string[] = [];
  for (const k of alle.values()) {
    const { zustand } = lesezustand(jeBlatt.get(k.id) ?? [], k.lesen_seit, jetzt, k.lesen_aufgegeben_am);
    if (zustand === 'wird_gelesen') liest.push(k.id);
    else if (zustand === 'ungelesen' || zustand === 'gescheitert') offen.push(k);
    else if (zustand === 'aufgegeben') gescheitert.push(k.id);
  }
  const geteilt = teileNachFrist(offen, jetzt, LESEFRIST_MINUTEN, letzterLeseversuch);
  return { wartend: [...liest, ...geteilt.wartend], liegengeblieben: geteilt.liegengeblieben, gescheitert };
}

/**
 * Die Kennungen der Blaetter einer Station, auf deren Lesen gewartet wird:
 * ungelesen und juenger als die Frist.
 */
export async function ungeleseneBlaetter(
  angemeldet: Angemeldet,
  stufe: string | null,
): Promise<string[] | Fehler> {
  const stand = await lesestandDerStation(angemeldet, stufe);
  return 'wartend' in stand ? stand.wartend : stand;
}
