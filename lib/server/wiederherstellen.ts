// Ein entferntes Dokument zurueckholen. ADR 0330.
//
// Was zurueckkommt, rechnet `planeWiederherstellung` (lib/wiederherstellung.ts)
// aus dem Verlauf im Fenster des Entfernens; hier wird gelesen und
// geschrieben. Im Code heisst es "wiederherstellen", weil "zurueckholen" schon
// das Holen aus dem Archiv ist (ADR 0227, lib/server/archiv.ts).
//
// **Ohne Transaktion** (ADR 0005), wie das Entfernen selbst. Die Reihenfolge
// haelt den Schaden klein: erst wird die Zeile in `entfernung` beansprucht,
// damit zwei Klicks nicht zweimal einfuegen; dann kommen die Dateien zurueck,
// dann die geloeschten Zeilen, und scheitert dabei eine, wird wieder
// entfernt, was schon zurueck war. Erst danach werden neue Lesungen verworfen
// und geaenderte Zeilen zurueckgesetzt — was dort scheitert, laesst ein Blatt
// fuer sich stehen, verliert aber nichts.

import type { BelegWiederhergestellt, Fehler } from '../vertrag.ts';
import {
  planeWiederherstellung,
  type Belegzustand,
  type Verlaufseintrag,
} from '../wiederherstellung.ts';
import { beiseitePfad, legeBeiseite } from './beiseite.ts';
import { BUCKET, bestimmeKopfNeu } from './belege.ts';
import { FRIST_MS } from './entfernung.ts';
import { absage, fehler, istTagesgrenze, type Angemeldet, type OhneSchema } from './supabase.ts';

export type Wiederherstellantwort = BelegWiederhergestellt | Fehler;

const KENNUNG = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Vermerke, die kein Handgriff des Vermieters sind. Steht an einem Beleg nach
 * dem Entfernen nur einer davon, gilt er als unberuehrt; jeder andere Vermerk
 * heisst, dass der Vermieter an ihm gearbeitet hat, und was er getan hat,
 * bleibt (ADR 0330, Punkt 3). Ein Vermerk, der hier fehlt, zaehlt damit als
 * Handgriff: lieber ein Blatt zu viel fuer sich als eine Arbeit verworfen.
 */
const MASCHINELL = new Set([
  'beleg.hochgeladen',
  'beleg.gelesen',
  'beleg.geloest',
  'beleg.entfernt',
  'beleg.wiederhergestellt',
  'stapel.zusammengefuegt',
  'anfrage.abgewiesen',
  'anfrage.gescheitert',
]);

/** Wie oft eine Datei zurueckzulegen versucht wird, waehrend das Aufraeumen noch laeuft. */
const DATEI_VERSUCHE = 3;
const DATEI_PAUSE_MS = 700;

/**
 * Holt ein Entfernen zurueck. `kennung` ist die aus `wiederherstellen` der
 * Antwort von Entfernen oder Aufteilen.
 */
export async function stelleEntferntesWiederHer(
  angemeldet: Angemeldet,
  kennung: unknown,
  jetzt: Date = new Date(),
): Promise<Wiederherstellantwort> {
  const { client, benutzerId } = angemeldet;
  if (typeof kennung !== 'string' || !KENNUNG.test(kennung)) {
    return absage('rumpf_ungueltig', 'anfrage_ungeformt', {}, 'kennung');
  }

  const gelesen = await client.from('entfernung')
    .select('id, begonnen_am, fertig_am, kopf, entfernt, geloest, abgespalten, wiederhergestellt_am')
    .eq('id', kennung).maybeSingle();
  if (gelesen.error) return fehler('serverfehler', `Entfernen lesen: ${gelesen.error.message}`);
  const e = gelesen.data;
  if (!e) return absage('beleg_nicht_gefunden', 'entfernen_unbekannt', {});
  const nichts: BelegWiederhergestellt = { ok: true, wiederhergestellt: [], eigenstaendig: [], neu_zu_lesen: [] };
  if (e.wiederhergestellt_am) return nichts;
  if (!e.fertig_am) {
    return absage('zustand_unmoeglich', 'entfernen_laeuft', {});
  }
  if (jetzt.getTime() > new Date(e.fertig_am).getTime() + FRIST_MS) {
    return absage('wiederherstellen_abgelaufen', 'nicht_mehr_zurueckzuholen', {});
  }
  const entfernt = e.entfernt ?? [];
  const geloest = e.geloest ?? [];
  const abgespalten = e.abgespalten ?? [];
  if (entfernt.length === 0) return nichts;

  // Beanspruchen, bevor geschrieben wird: ein zweiter Klick findet die Zeile
  // dann schon zurueckgeholt und aendert nichts.
  const beansprucht = await client.from('entfernung')
    .update({ wiederhergestellt_am: jetzt.toISOString() })
    .eq('id', kennung).is('wiederhergestellt_am', null).select('id');
  if (beansprucht.error) return fehler('serverfehler', `Zurückholen festhalten: ${beansprucht.error.message}`);
  if (beansprucht.data.length === 0) return nichts;
  const freigeben = async () => {
    await client.from('entfernung').update({ wiederhergestellt_am: null }).eq('id', kennung);
  };

  const verlauf = await client.from('verlauf')
    .select('id, tabelle, zeile_id, vorgang, vorher, am')
    .eq('benutzer_id', benutzerId)
    .gte('am', e.begonnen_am).lte('am', e.fertig_am)
    .order('am', { ascending: true });
  if (verlauf.error) {
    await freigeben();
    return fehler('serverfehler', `Verlauf lesen: ${verlauf.error.message}`);
  }

  const kopfBleibt = e.kopf && !entfernt.includes(e.kopf) ? e.kopf : null;
  const beteiligt = [...geloest, ...(kopfBleibt ? [kopfBleibt] : [])];
  const zustand = await zustandDer(angemeldet, beteiligt, e.fertig_am, kopfBleibt);
  if (!(zustand instanceof Map)) {
    await freigeben();
    return zustand;
  }

  const plan = planeWiederherstellung(
    { kopf: e.kopf, entfernt, geloest, abgespalten },
    verlauf.data as Verlaufseintrag[],
    zustand,
  );
  // Ohne Schemabeschreibung, aus demselben Grund wie in lib/server/reihe.ts:
  // welche Tabelle und welche Spalten, sagt hier der Verlauf und nicht der Typ.
  const roh = client as unknown as OhneSchema;

  // Erst die Dateien, dann die Zeilen: ein Dokument ohne Datei laesst sich
  // weder anzeigen noch lesen (ADR 0218, Durchsicht Punkt 3). Liegt eine
  // Datei nirgends, kommt nichts zurueck.
  const zurueckgelegt: string[] = [];
  for (const pfad of plan.dateien) {
    const gefunden = await legeZurueck(angemeldet, pfad);
    if (gefunden === null) {
      await legeBeiseite(client, benutzerId, zurueckgelegt);
      await freigeben();
      return fehler('serverfehler', 'Die Datei dieses Dokuments ist nicht mehr da. Laden Sie es neu hoch.');
    }
    if (gefunden === 'zurueckgelegt') zurueckgelegt.push(pfad);
  }

  // Ein Einfuegen, das an einem Verweis scheitert, bekommt eine zweite Runde,
  // wenn die uebrigen drin sind (Durchsicht zu ADR 0330, Punkt 4). Erst wenn
  // es auch dann scheitert, geht zurueck, was schon drin war, in umgekehrter
  // Reihenfolge; ein Beleg nimmt per Kaskade mit, was an ihm haengt.
  const eingefuegt: Array<{ tabelle: string; id: unknown }> = [];
  let offen = plan.einfuegen;
  for (let runde = 1; runde <= 2 && offen.length > 0; runde++) {
    const nochmal: typeof offen = [];
    let grund = '';
    // Ein Dokument, das zurueckkommt, ist fuer die Tagesgrenze ein neues
    // (Migration 0150, ADR 0464): an der Grenze sagt die Absage das.
    let anDerGrenze = false;
    for (const z of offen) {
      const rein = await roh.from(z.tabelle).insert(z.zeile);
      if (rein.error) {
        nochmal.push(z);
        grund = `${z.tabelle}: ${rein.error.message}`;
        if (istTagesgrenze(rein.error)) anDerGrenze = true;
      } else {
        eingefuegt.push({ tabelle: z.tabelle, id: z.zeile.id });
      }
    }
    offen = nochmal;
    if (offen.length > 0 && runde === 2) {
      for (const r of eingefuegt.reverse()) {
        if (r.id !== undefined) await roh.from(r.tabelle).delete().eq('id', r.id);
      }
      await legeBeiseite(client, benutzerId, zurueckgelegt);
      await freigeben();
      console.error(`Zurückholen gescheitert an ${grund}`);
      if (anDerGrenze) return absage('tagesgrenze_erreicht', 'tagesgrenze_erreicht', { was: 'dokumente' });
      return fehler('serverfehler', 'Das Dokument ließ sich nicht zurückholen.');
    }
  }

  // Was seit dem Entfernen neu gelesen wurde, an Blaettern, die zurueck an
  // ihr Dokument gehen. Erst jetzt: scheitert das Einfuegen, bleibt es da.
  if (plan.lesungenVerwerfen.length > 0) {
    const verworfen = await client.from('beleg_extraktion').delete()
      .in('beleg_id', plan.lesungenVerwerfen).gte('erstellt_am', e.begonnen_am);
    if (verworfen.error) console.error(`Zurückholen, neue Lesungen nicht verworfen: ${verworfen.error.message}`);
  }

  const eigenstaendig = [...plan.eigenstaendig];
  const neuZuLesen = [...plan.neuZuLesen];
  for (const z of plan.zuruecksetzen) {
    if (z.ganz) {
      const zurueck = await roh.from(z.tabelle).update(z.werte).eq('id', z.id);
      if (zurueck.error) {
        console.error(`Zurückholen, ${z.tabelle} ${z.id} nicht zurueckgesetzt: ${zurueck.error.message}`);
        // Ein Blatt, das nicht an sein Dokument zurueckkam, steht fuer sich
        // und ungelesen da, wie nach dem Entfernen.
        if (z.tabelle === 'beleg' && geloest.includes(z.id)) {
          eigenstaendig.push(z.id);
          neuZuLesen.push(z.id);
        }
      }
      continue;
    }
    for (const [spalte, wert] of Object.entries(z.werte)) {
      const zurueck = await roh.from(z.tabelle).update({ [spalte]: wert }).eq('id', z.id).is(spalte, null);
      if (zurueck.error) {
        console.error(`Zurückholen, Verweis ${z.tabelle}.${spalte} ${z.id} nicht gesetzt: ${zurueck.error.message}`);
      }
    }
  }

  if (plan.kopfNeuBestimmen) {
    const neu = await bestimmeKopfNeu(client, benutzerId, plan.kopfNeuBestimmen, new Set());
    if (neu) console.error(`Zurückholen, Kopf ${plan.kopfNeuBestimmen} nicht neu bestimmt: ${neu.meldung}`);
  }

  return {
    ok: true,
    wiederhergestellt: plan.wiederhergestellt,
    eigenstaendig: [...new Set(eigenstaendig)],
    neu_zu_lesen: [...new Set(neuZuLesen)],
  };
}

/**
 * Wie es den beteiligten Belegen seit dem Ende des Entfernens geht. Nicht
 * mehr da, vom Vermieter angefasst (bestaetigt oder mit einem Vermerk, der
 * kein maschineller ist), oder unberuehrt.
 */
async function zustandDer(
  angemeldet: Angemeldet,
  belege: readonly string[],
  seit: string,
  kopf: string | null,
): Promise<Map<string, Belegzustand> | Fehler> {
  const zustand = new Map<string, Belegzustand>();
  if (belege.length === 0) return zustand;
  const { client } = angemeldet;
  const [zeilen, vermerke] = await Promise.all([
    client.from('beleg').select('id, vom_nutzer_geprueft, teil_von').in('id', [...belege]),
    client.from('protokoll').select('gegenstand_id, handlung')
      .in('gegenstand_id', [...belege]).gt('zeitpunkt', seit),
  ]);
  if (zeilen.error) return fehler('serverfehler', `Belege lesen: ${zeilen.error.message}`);
  if (vermerke.error) return fehler('serverfehler', `Protokoll lesen: ${vermerke.error.message}`);
  const angefasst = new Set(
    vermerke.data.filter((v) => !MASCHINELL.has(v.handlung)).map((v) => String(v.gegenstand_id)),
  );
  for (const id of belege) zustand.set(id, 'fehlt');
  for (const z of zeilen.data) {
    const id = String(z.id);
    // Ein Kopf, der inzwischen selbst an einem anderen Dokument haengt, kann
    // kein Blatt aufnehmen: es hinge sonst an einem Blatt (Durchsicht zu
    // ADR 0330, Punkt 6).
    const keinKopfMehr = id === kopf && z.teil_von !== null;
    zustand.set(id, z.vom_nutzer_geprueft || angefasst.has(id) || keinKopfMehr ? 'angefasst' : 'unberuehrt');
  }
  return zustand;
}

/**
 * Legt eine Datei aus `entfernt/` an ihren Ort zurueck. `zurueckgelegt`, wenn
 * sie verschoben wurde; `am_ort`, wenn sie noch dort lag, weil das Aufraeumen
 * nach dem Entfernen noch nicht dran war (es laesst sie dann liegen oder legt
 * sie gleich zurueck, `raeumeDateiAuf`); null, wenn sie nirgends liegt.
 * Liegt sie weder hier noch dort, wird kurz gewartet: das Aufraeumen kann
 * gerade mitten im Verschieben sein.
 */
async function legeZurueck(angemeldet: Angemeldet, pfad: string): Promise<'zurueckgelegt' | 'am_ort' | null> {
  const ablage = angemeldet.client.storage.from(BUCKET);
  const ordner = pfad.slice(0, pfad.lastIndexOf('/'));
  const name = pfad.slice(pfad.lastIndexOf('/') + 1);
  for (let versuch = 1; versuch <= DATEI_VERSUCHE; versuch++) {
    const zurueck = await ablage.move(beiseitePfad(angemeldet.benutzerId, pfad), pfad);
    if (!zurueck.error) return 'zurueckgelegt';
    const da = await ablage.list(ordner, { search: name, limit: 10 });
    if (da.data?.some((d) => d.name === name)) return 'am_ort';
    if (versuch < DATEI_VERSUCHE) await new Promise((r) => setTimeout(r, DATEI_PAUSE_MS));
    else console.error(`Zurückholen: ${pfad} liegt weder beiseite noch am Ort — ${zurueck.error.message}`);
  }
  return null;
}
