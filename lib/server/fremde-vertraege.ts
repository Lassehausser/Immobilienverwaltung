// Vertraege eines anderen Vermieters. ADR 0389, Punkt 9.
//
// Nennt ein Vertrag als Vermieter einen Namen, den der Vermieter in der Liste
// bekannter Namen als „jemand anderes“ (`fremd`) gemerkt hat, ist es nicht
// sein Vertrag: er steht im Archiv, und aus ihm entsteht kein
// Mietverhaeltnis. Berechnet und nicht gespeichert, wie das Archiv der
// Schreiben (ADR 0227): aendert oder entfernt der Vermieter den Eintrag in der
// Liste, ist der Vertrag beim naechsten Aufruf wieder offen. Von selbst kommt
// nichts dorthin, nur ueber seine Antwort.
//
// Vertraege, die schon uebernommen oder als frueherer abgelegt sind, bleiben,
// wo sie sind: die Liste nimmt nichts zurueck, was der Vermieter selbst
// bestaetigt hat.

import { fruehererVertragAusLesung, type FruehererVertrag } from './mietanpassung.ts';
import { juengsteLesungen } from './vertragsordnung.ts';
import { fremdeKoepfe, ladeNamenslage, lesungIstFremd } from './bekannte-namen.ts';
import { fehler, type Angemeldet } from './supabase.ts';
import type { Fehler } from '../vertrag.ts';

/**
 * Die offenen Vertraege eines anderen Vermieters, als Eintraege fuer das
 * Archiv: Anschrift, Mieter und Beginn wie gelesen. Kopf fuer Kopf, nur
 * solche, die weder uebernommen noch als frueherer abgelegt sind.
 */
export async function fremdeVertraege(angemeldet: Angemeldet): Promise<FruehererVertrag[] | Fehler> {
  const lage = await ladeNamenslage(angemeldet);
  if (!lage.namen.some((n) => n.rolle === 'fremd')) return [];
  const koepfe = await angemeldet.client.from('beleg')
    .select('id, objekt_id, geltende_art')
    .is('teil_von', null).eq('geltende_art', 'mietvertrag')
    .eq('vom_nutzer_geprueft', false).is('automatisch_uebernommen_am', null).eq('frueherer_vertrag', false);
  if (koepfe.error) return fehler('serverfehler', `Verträge nachschlagen: ${koepfe.error.message}`);
  const zeilen = koepfe.data as unknown as { id: string; objekt_id: string | null; geltende_art: string | null }[];
  const lesungen = await juengsteLesungen(angemeldet, zeilen.map((z) => z.id));
  if (!(lesungen instanceof Map)) return lesungen;
  return zeilen
    .filter((z) => lesungIstFremd(lesungen.get(z.id), lage))
    .map((z) => {
      const l = lesungen.get(z.id)!;
      return fruehererVertragAusLesung(z, l.vorschlag, l.roh);
    });
}

/** Ob dieser eine Vertragskopf einem anderen Vermieter gehoert. Fuer die Sperre der Uebernahme. */
export async function istFremderVertrag(angemeldet: Angemeldet, kopfId: string): Promise<boolean | Fehler> {
  const fremd = await fremdeKoepfe(angemeldet, [kopfId]);
  return fremd instanceof Set ? fremd.has(kopfId) : fremd;
}
