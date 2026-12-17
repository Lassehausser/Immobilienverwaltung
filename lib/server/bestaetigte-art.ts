// Die Art eines Dokuments bestaetigen und zuruecknehmen. ADR 0234, Issue #431.
//
// **Warum es das gibt.** Liest die Einordnung falsch, war das eine Sackgasse:
// ein schlecht gescannter Mietvertrag, gelesen als `sonstiges`, zeigte "Kein
// Mietvertrag erkannt ... entfernen Sie es". Der Vermieter wusste, was das
// Dokument ist, und konnte es der Software nicht sagen.
//
// Seitdem gibt es neben der erklaerten Art (die Uploadstufe) und der gelesenen
// (`dokumentart`) eine dritte, die **bestaetigte**: nach dem Lesen, vom
// Vermieter, mit Zeitpunkt, am Kopf des Dokuments. Sie ueberschreibt keine der
// beiden anderen. Wo sie steht, gilt sie (`beleg.geltende_art`, Migration
// 0066) — fuer die Station, fuer `kostenbeleg`, fuer den Vorschlag und fuer
// jede Abfrage nach der Art. Gemessen wird weiter an `dokumentart`.
//
// Wechselt mit der geltenden Art der Fragebogen, wird das Dokument einmal mit
// dem neuen gelesen (`liesNachGeltenderArt` in ./belege.ts), in derselben
// Anfrage. Kein Modell entscheidet die Art (Regel 3): das Modell liest, der
// Vermieter bestaetigt, und welche Folge eine Art hat, ist Code.

import { istBestaetigbar, istDokumentart, VERZEICHNIS } from '../beleg/feldverzeichnis.ts';
import { istVorauswahl, sperrfachSatz } from '../beleg/weiche.ts';
import { dokumentartText, type ArtBestaetigt, type Dokumentart, type Fehler } from '../vertrag.ts';
import { istKostenbeleg, liesNachGeltenderArt } from './belege.ts';
import { nachDemLesenVermerkt } from './eigene-abrechnung.ts';
import { rechnungenNachDemLesen } from './rechnung-ohne-karte.ts';
import { absage, fehler, type Angemeldet } from './supabase.ts';

export type Artantwort = ArtBestaetigt | Fehler;

/** Was ein Aufrufer ins Protokoll schreibt. Uebergeben, wie bei den anderen Belegrouten. */
export type Artvermerk = (einzelheiten: {
  gelesen: Dokumentart | null;
  bestaetigt: Dokumentart | null;
  vorher: Dokumentart | null;
  lesen: ArtBestaetigt['lesen'];
}) => Promise<void>;

const OHNE_VERMERK: Artvermerk = async () => {};

/** Eine Art aus einer Spalte, oder null. */
function art(wert: unknown): Dokumentart | null {
  return typeof wert === 'string' && istDokumentart(wert) ? wert : null;
}

/**
 * Ob aus diesem Dokument schon etwas uebernommen ist. ADR 0234, Punkt 5.
 *
 * Dann gilt, was uebernommen ist, und die Art wird dort geaendert, wo die Folge
 * steht -- nicht hier. Uebernommen heisst: als geprueft bestaetigt, ein
 * Mietverhaeltnis, eine Mietanpassung, eine Kostenzeile oder eine eigene
 * Abrechnung zeigt auf das Dokument, oder es ist als frueherer Vertrag
 * abgelegt (ADR 0213). Gibt den Satz zurueck, warum nicht, oder null.
 */
async function schonUebernommen(
  angemeldet: Angemeldet,
  kopf: { id: string; vom_nutzer_geprueft: boolean; frueherer_vertrag: boolean },
): Promise<string | Fehler | null> {
  if (kopf.vom_nutzer_geprueft) return 'Dieses Dokument ist schon geprüft.';
  if (kopf.frueherer_vertrag) return 'Dieses Dokument ist als früherer Vertrag abgelegt.';

  const { client } = angemeldet;
  const [mv, anpassung, position, abrechnung] = await Promise.all([
    client.from('mietverhaeltnis').select('id').eq('beleg_id', kopf.id).limit(1),
    client.from('mietanpassung').select('id').eq('beleg_id', kopf.id).limit(1),
    client.from('kostenposition').select('id').eq('beleg_id', kopf.id).limit(1),
    client.from('eigene_abrechnung').select('id').eq('beleg_id', kopf.id).limit(1),
  ]);
  const gescheitert = mv.error ?? anpassung.error ?? position.error ?? abrechnung.error;
  if (gescheitert) return fehler('serverfehler', `Übernahmen nachschlagen: ${gescheitert.message}`);
  if ((mv.data ?? []).length > 0) return 'Aus diesem Dokument ist schon ein Mietverhältnis entstanden.';
  if ((anpassung.data ?? []).length > 0) return 'Aus diesem Dokument ist schon eine Mietanpassung entstanden.';
  if ((position.data ?? []).length > 0) return 'Aus diesem Dokument ist schon eine Kostenzeile entstanden.';
  if ((abrechnung.data ?? []).length > 0) return 'Aus diesem Dokument ist schon eine eigene Abrechnung entstanden.';
  return null;
}

/**
 * Liest den Kopf und prueft, ob seine Art jetzt geaendert werden darf.
 *
 * Nur am Kopf (die bestaetigte Art steht dort, ADR 0234, Festlegung), nur
 * nach dem Lesen -- mindestens eine fehlerfreie Lesung --, und nur solange
 * nichts uebernommen ist.
 */
async function ladeKopf(
  angemeldet: Angemeldet,
  belegId: string,
): Promise<{ ok: true; zeile: Record<string, unknown> } | Fehler> {
  const { client } = angemeldet;
  const zeile = await client.from('beleg')
    .select('id, teil_von, erklaerte_art, dokumentart, bestaetigte_art, vom_nutzer_geprueft, frueherer_vertrag')
    .eq('id', belegId).maybeSingle();
  if (zeile.error) return fehler('serverfehler', `Beleg nachschlagen: ${zeile.error.message}`);
  if (!zeile.data) return absage('beleg_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'dokument' });
  const b = zeile.data as unknown as Record<string, unknown>;

  if (b.teil_von !== null) {
    return absage('zustand_unmoeglich', 'angehaengte_seite', {});
  }

  const lesungen = await client.from('beleg_extraktion').select('id')
    .eq('beleg_id', belegId).is('fehler', null).limit(1);
  if (lesungen.error) return fehler('serverfehler', `Extraktion nachschlagen: ${lesungen.error.message}`);
  if (lesungen.data.length === 0) {
    return absage('zustand_unmoeglich', 'art_erst_nach_lesen', {});
  }

  const uebernommen = await schonUebernommen(angemeldet, {
    id: belegId,
    vom_nutzer_geprueft: Boolean(b.vom_nutzer_geprueft),
    frueherer_vertrag: Boolean(b.frueherer_vertrag),
  });
  if (uebernommen !== null && typeof uebernommen === 'object') return uebernommen;
  if (typeof uebernommen === 'string') {
    return absage('bereits_bestaetigt', 'art_beim_uebernommenen_aendern', { grund: uebernommen });
  }
  return { ok: true, zeile: b };
}

/**
 * Setzt oder nimmt die bestaetigte Art, liest nach und baut die Antwort.
 *
 * `neu` null heisst Ruecknahme. Das Schreiben steht **vor** dem Lesen: scheitert
 * das Lesen, bleibt die Bestaetigung stehen (ADR 0234, Festlegung), und das
 * Dokument zeigt den Lesefehler wie jedes andere.
 */
async function setzeUndLies(
  angemeldet: Angemeldet,
  b: Record<string, unknown>,
  neu: Dokumentart | null,
  vermerken: Artvermerk,
): Promise<Artantwort> {
  const { client } = angemeldet;
  const id = String(b.id);
  const am = neu === null ? null : new Date().toISOString();

  const gesetzt = await client.from('beleg')
    .update({ bestaetigte_art: neu, art_bestaetigt_am: am })
    .eq('id', id)
    .select('dokumentart, bestaetigte_art, art_bestaetigt_am, geltende_art, erklaerte_art')
    .single();
  if (gesetzt.error || !gesetzt.data) {
    return fehler('serverfehler', `Art festhalten: ${gesetzt.error?.message ?? 'keine Zeile'}`);
  }
  const z = gesetzt.data as unknown as Record<string, unknown>;

  const gelesen = await liesNachGeltenderArt(angemeldet, id);
  const lesen: ArtBestaetigt['lesen'] = !gelesen.antwort.ok
    ? 'gescheitert' : gelesen.gelesen ? 'neu_gelesen' : 'unveraendert';

  // Vermerkt wird, sobald die Art steht, auch wenn das Lesen danach scheitert:
  // die Bestaetigung ist geschehen.
  await vermerken({ gelesen: art(z.dokumentart), bestaetigt: neu, vorher: art(b.bestaetigte_art), lesen });

  // Scheitert das Lesen an etwas anderem als dem Lesedienst -- die Datenbank,
  // die Ablage --, ist das eine Absage an die ganze Anfrage. Die Bestaetigung
  // steht trotzdem; ein zweiter Versuch findet sie und liest.
  if (!gelesen.antwort.ok && gelesen.antwort.code !== 'nicht_lesbar') return gelesen.antwort;

  // Nach dem neuen Lesen wie nach jedem Lesen (ADR 0279, Punkt 1): ist es
  // jetzt eine eigene Abrechnung, wird sie uebernommen, wenn sie sicher
  // gelesen ist. Bis zur Durchsicht 1 zu E2 geschah das hier nicht.
  const danach = gelesen.gelesen ? await nachDemLesenVermerkt(angemeldet, id) : null;
  // Ebenso eine durchweg klare Rechnung (ADR 0315, Folgen vom 2026-10-07).
  if (gelesen.gelesen) await rechnungenNachDemLesen(angemeldet, id);

  const rohStufe = (z.erklaerte_art as string | null) ?? null;
  const geltend = art(z.geltende_art);
  return {
    ok: true,
    beleg_id: id,
    dokumentart: art(z.dokumentart),
    bestaetigte_art: art(z.bestaetigte_art),
    art_bestaetigt_am: (z.art_bestaetigt_am as string | null) ?? null,
    geltende_art: geltend,
    kostenbeleg: istKostenbeleg(geltend, istVorauswahl(rohStufe) ? rohStufe : null, art(z.bestaetigte_art) !== null),
    lesen,
    lesefehler: gelesen.antwort.ok ? null : gelesen.antwort.meldung,
    ...(danach === null ? {} : { eigene_abrechnung: danach.stand, eigene_abrechnungen: danach.alle }),
  };
}

/**
 * Die Art eines Dokuments bestaetigen. ADR 0234.
 *
 * `rumpf.art` ist eine der bestaetigbaren Arten (alle ausser `unlesbar`). Von
 * einem Sperrfach in eine Art, die Kosten traegt, erst mit
 * `rumpf.sperrfach_gesehen === true`: sonst kommt `sperrfach_verlassen` mit
 * dem Satz aus der Weiche, dass aus dem Sperrfach nie eine Kostenzeile
 * entstehen darf. Die Sperre selbst haengt weiter an der Kategorie der
 * geltenden Art (ADR 0040, 0098); dieser Schritt stellt nur sicher, dass der
 * Vermieter den Satz gesehen hat.
 */
export async function bestaetigeArt(
  angemeldet: Angemeldet,
  belegId: string,
  rumpf: unknown,
  vermerken: Artvermerk = OHNE_VERMERK,
): Promise<Artantwort> {
  const r = (rumpf ?? {}) as Record<string, unknown>;
  if (typeof rumpf !== 'object' || rumpf === null) {
    return absage('rumpf_ungueltig', 'anfrage_ungeformt', {});
  }
  const neu = r.art;
  if (!istBestaetigbar(typeof neu === 'string' ? neu : null)) {
    return fehler(
      'rumpf_ungueltig',
      neu === 'unlesbar'
        ? '"Nicht lesbar" ist keine Art, die sich bestätigen lässt. Nehmen Sie das Dokument neu auf.'
        : `"${String(neu)}" ist keine Dokumentart.`,
      'art',
    );
  }
  const ziel = neu as Dokumentart;
  if (r.sperrfach_gesehen !== undefined && typeof r.sperrfach_gesehen !== 'boolean') {
    return absage('rumpf_ungueltig', 'anfrage_ungeformt', {}, 'sperrfach_gesehen');
  }

  const kopf = await ladeKopf(angemeldet, belegId);
  if (!kopf.ok) return kopf;
  const b = kopf.zeile;

  // Aus einem Sperrfach in eine Art, die Kosten traegt. Das Sperrfach ist das
  // der bisher geltenden Art: der bestaetigten, wo eine steht, sonst der
  // gelesenen.
  const bisher = art(b.bestaetigte_art) ?? art(b.dokumentart);
  if (bisher !== null && VERZEICHNIS[bisher].kategorie === 'sperrfach'
    && VERZEICHNIS[ziel].kategorie === 'traegt_kosten' && r.sperrfach_gesehen !== true) {
    return absage('sperrfach_verlassen', 'sperrfach_verlassen', { grund: sperrfachSatz(bisher), art: dokumentartText(ziel) }, 'sperrfach_gesehen');
  }

  return setzeUndLies(angemeldet, b, ziel, vermerken);
}

/**
 * Die bestaetigte Art zuruecknehmen. ADR 0234, Punkt 5.
 *
 * Unter denselben Bedingungen wie das Bestaetigen. Danach gilt wieder die
 * gelesene Art; wechselt damit der Fragebogen, wird ebenso neu gelesen -- sonst
 * stuende an einer wieder als Rechnung geltenden Datei der Vorschlag eines
 * Mietvertrags. Ist keine bestaetigt, geschieht nichts, und die Antwort sagt
 * das mit `unveraendert`.
 */
export async function nimmArtZurueck(
  angemeldet: Angemeldet,
  belegId: string,
  vermerken: Artvermerk = OHNE_VERMERK,
): Promise<Artantwort> {
  const kopf = await ladeKopf(angemeldet, belegId);
  if (!kopf.ok) return kopf;
  const b = kopf.zeile;

  if (art(b.bestaetigte_art) === null) {
    const gelesen = art(b.dokumentart);
    const rohStufe = (b.erklaerte_art as string | null) ?? null;
    return {
      ok: true,
      beleg_id: belegId,
      dokumentart: gelesen,
      bestaetigte_art: null,
      art_bestaetigt_am: null,
      geltende_art: gelesen,
      kostenbeleg: istKostenbeleg(gelesen, istVorauswahl(rohStufe) ? rohStufe : null),
      lesen: 'unveraendert',
      lesefehler: null,
    };
  }
  return setzeUndLies(angemeldet, b, null, vermerken);
}
