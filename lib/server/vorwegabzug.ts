// Der Vorwegabzug fuer gewerbliche Einheiten. ADR 0148, Issue #158; wer ihn
// traegt, ADR 0266, Issue #626.
//
// Was je Haus, Kostenart und Jahr auf ein Gewerbe entfaellt und vor der Umlage
// abgezogen wird. Gelesen wird er beim Rechnen in lib/server/abrechnung.ts;
// hier steht, wie er hineinkommt.
//
// **Die Zahl kommt vom Vermieter, nie aus einer Rechnung der Software.** Sie
// schlaegt keinen Betrag vor und leitet keinen aus der Flaeche ab. Die Praxis
// kennt vier Wege, und drei davon liegen ausserhalb: eine eigene Rechnung des
// Ladens, ein Zwischenzaehler, die Angabe eines Versicherers. Der vierte --
// die Flaeche -- ist der Rueckfall und gilt nur, wenn getrennte Erfassung
// unmoeglich ist. Eine Software, die nur ihn anbietet, draengt in den
// schlechtesten Weg.
//
// **Ersetzt statt ergaenzt**, wie `ersetzeMietverhaeltnisse`: der Rumpf traegt
// den vollstaendigen Stand des Jahres. Eine leere Liste loescht alle Abzuege,
// und das ist die Antwort auf "wie nehme ich einen zurueck" -- die Zeile
// verschwindet, statt auf 0 zu gehen. Die Datenbank laesst 0 ohnehin nicht zu
// (`vwa_betrag_positiv`): eine Zeile, die nichts bewirkt, saehe aus wie eine
// Entscheidung.

import {
  ABZUGSQUELLEN,
  type Fehler, type Gewerbeeinheit, type MaengelGefunden,
  type Vorwegabzugsansicht, type Vorwegabzugseingabe, type Vorwegabzugseingaben,
  type Vorwegabzugszeile,
} from '../vertrag.ts';
import { absage, fehler, type Angemeldet } from './supabase.ts';

export type {
  Vorwegabzugsansicht, Vorwegabzugseingabe, Vorwegabzugseingaben, Vorwegabzugszeile,
};

export type Vorwegabzugsantwort = Vorwegabzugsansicht | MaengelGefunden | Fehler;

/** Die Nutzungsarten, die ein Gewerbe im Haus bedeuten. → ADR 0148 */
const GEWERBLICH = ['gewerbe', 'gemischt'];

/**
 * Was an den eingetragenen Zeilen fehlt oder nicht zusammenpasst.
 *
 * Rein, ohne Client, alle Maengel auf einmal — dieselbe Bauart wie
 * `praxismaengel()` und aus demselben Grund.
 *
 * **Was hier NICHT geprueft wird:** ob der Abzug groesser ist als die Kosten
 * der Kostenart. Das steht erst beim Rechnen fest, weil die Kosten aus den
 * Belegen des Zeitraums entstehen — und die koennen nach dem Eintragen noch
 * dazukommen. `ladeUndRechne` weist den Fall dann ab, mit beiden Zahlen.
 */
export function abzugsmaengel(eingang: Vorwegabzugseingaben): string[] {
  const gefunden: string[] = [];
  if (!eingang || typeof eingang !== 'object') return ['Es wurde nichts geschickt.'];

  const zeilen = eingang.zeilen;
  if (!Array.isArray(zeilen)) {
    gefunden.push('Die Zeilen haben nicht die erwartete Form, eine Liste.');
    return gefunden;
  }

  // Je Kostenart und Einheit einmal (ADR 0266). Ohne Einheit zaehlt die
  // Zeile als die eine, die der Server einsetzt; ob es die gibt, prueft
  // `ordneEinheitenZu`.
  const codes = new Set<string>();
  zeilen.forEach((z, i) => {
    const nr = `Zeile ${i + 1}`;
    const schluessel = `${z.kostenart_code}|${z.einheit_id ?? ''}`;
    if (!z.kostenart_code || z.kostenart_code.trim() === '') {
      gefunden.push(`${nr}: die Kostenart fehlt.`);
    } else if (codes.has(schluessel)) {
      gefunden.push(`${nr}: für diese Kostenart steht schon ein Abzug in dieser Liste.`);
    } else {
      codes.add(schluessel);
    }

    if (z.einheit_id !== undefined && z.einheit_id !== null && typeof z.einheit_id !== 'string') {
      gefunden.push(`${nr}: die Einheit ist nicht als Kennung angegeben.`);
    }
    if (z.in_pauschalmiete !== undefined && typeof z.in_pauschalmiete !== 'boolean') {
      gefunden.push(`${nr}: „in Pauschalmiete inbegriffen“ ist weder ja noch nein.`);
    }

    if (!Number.isSafeInteger(z.betrag_cent)) {
      gefunden.push(`${nr}: der Betrag ist kein Betrag in Euro.`);
    } else if (z.betrag_cent <= 0) {
      gefunden.push(
        `${nr}: der Betrag ist null oder kleiner. Wer nichts abziehen will, lässt die `
          + 'Zeile weg.',
      );
    }

    if (!ABZUGSQUELLEN.includes(z.quelle)) {
      gefunden.push(
        `${nr}: "${z.quelle}" sagt nicht, woher die Zahl stammt. Möglich sind eine eigene `
          + 'Rechnung, ein Zwischenzähler, die Angabe eines Dritten oder die Fläche.',
      );
    }
  });

  return gefunden;
}

/** Eine Zeile, deren Einheit feststeht. */
export type ZugeordneteEingabe = Vorwegabzugseingabe & { einheit_id: string; in_pauschalmiete: boolean };

/**
 * Setzt je Zeile die Einheit, die den Abzug traegt, und sagt, wo das nicht
 * geht. ADR 0266. Rein, ohne Client, alle Maengel auf einmal.
 *
 * Fehlt die Einheit und hat das Haus genau eine gewerbliche, ist es diese --
 * die Frage hat dann nur eine Antwort, und die Oberflaeche muss sie nicht
 * stellen. Bei keiner oder mehreren wird nicht geraten.
 */
export function ordneEinheitenZu(
  zeilen: readonly Vorwegabzugseingabe[],
  gewerbeeinheiten: readonly Gewerbeeinheit[],
): { zeilen: ZugeordneteEingabe[]; maengel: string[] } {
  const maengel: string[] = [];
  const erlaubt = new Set(gewerbeeinheiten.map((e) => e.id));
  const gesehen = new Set<string>();
  const ergebnis: ZugeordneteEingabe[] = [];

  zeilen.forEach((z, i) => {
    const nr = `Zeile ${i + 1}`;
    let einheitId = z.einheit_id ?? null;
    if (einheitId === null) {
      if (gewerbeeinheiten.length === 1) {
        einheitId = gewerbeeinheiten[0].id;
      } else if (gewerbeeinheiten.length === 0) {
        maengel.push(
          `${nr}: das Objekt hat keine Einheit mit der Nutzung Gewerbe oder Gemischt, die den `
            + 'Abzug tragen könnte.',
        );
        return;
      } else {
        maengel.push(
          `${nr}: das Objekt hat mehrere Einheiten mit Gewerbe. Welche verursacht den Abzug?`,
        );
        return;
      }
    } else if (!erlaubt.has(einheitId)) {
      maengel.push(
        `${nr}: die gewählte Einheit gehört nicht zu diesem Objekt oder hat nicht die Nutzung `
          + 'Gewerbe oder Gemischt.',
      );
      return;
    }

    const schluessel = `${z.kostenart_code}|${einheitId}`;
    if (gesehen.has(schluessel)) {
      maengel.push(`${nr}: für diese Kostenart und Einheit steht schon ein Abzug in dieser Liste.`);
      return;
    }
    gesehen.add(schluessel);
    ergebnis.push({ ...z, einheit_id: einheitId, in_pauschalmiete: z.in_pauschalmiete === true });
  });

  return { zeilen: ergebnis, maengel };
}

/** Die Einheiten eines Hauses, die einen Abzug tragen koennen, nach Bezeichnung. */
function gewerblich(einheiten: readonly { id: string; bezeichnung: string | null; nutzungsart: string }[]): Gewerbeeinheit[] {
  return einheiten
    .filter((e) => GEWERBLICH.includes(e.nutzungsart))
    .map((e) => ({ id: e.id, bezeichnung: e.bezeichnung ?? '' }))
    .sort((a, b) => a.bezeichnung.localeCompare(b.bezeichnung, 'de'));
}

/** Was fuer dieses Haus und Jahr eingetragen ist. */
export async function liesVorwegabzug(
  angemeldet: Angemeldet,
  objektId: string,
  jahr: number,
): Promise<Vorwegabzugsansicht | Fehler> {
  const { client } = angemeldet;

  if (!Number.isSafeInteger(jahr) || jahr < 1900 || jahr > 2200) {
    return absage('rumpf_ungueltig', 'kein_jahr', { jahr }, 'jahr');
  }

  const zeilen = await client.from('vorwegabzug')
    .select('kostenart_id, betrag_cent, quelle, bemerkung, bestaetigt_am, einheit_id, in_pauschalmiete')
    .eq('objekt_id', objektId).eq('jahr', jahr);
  if (zeilen.error) return fehler('serverfehler', `Vorwegabzug lesen: ${zeilen.error.message}`);

  const arten = await client.from('kostenart').select('id, code');
  if (arten.error) return fehler('serverfehler', `Katalog lesen: ${arten.error.message}`);
  const codeNach = new Map((arten.data as { id: string; code: string }[]).map((k) => [k.id, k.code]));

  // Ob das Haus ueberhaupt ein Gewerbe hat. Die Oberflaeche entscheidet daran,
  // ob sie den Vorwegabzug anbietet -- und soll die Regel nicht ein zweites
  // Mal fuehren.
  const einheiten = await client.from('einheit')
    .select('id, bezeichnung, nutzungsart').eq('objekt_id', objektId);
  if (einheiten.error) return fehler('serverfehler', `Einheiten lesen: ${einheiten.error.message}`);
  const gewerbeeinheiten = gewerblich(einheiten.data);

  return {
    ok: true,
    objekt_id: objektId,
    jahr,
    zeilen: (zeilen.data as Record<string, unknown>[])
      .map((z) => ({
        kostenart_code: codeNach.get(z.kostenart_id as string) ?? '',
        betrag_cent: Number(z.betrag_cent),
        quelle: z.quelle as Vorwegabzugszeile['quelle'],
        bemerkung: (z.bemerkung as string | null) ?? null,
        bestaetigt_am: String(z.bestaetigt_am),
        einheit_id: (z.einheit_id as string | null) ?? null,
        in_pauschalmiete: z.in_pauschalmiete === true,
      }))
      .filter((z) => z.kostenart_code !== ''),
    hat_gewerbe: gewerbeeinheiten.length > 0,
    gewerbeeinheiten,
  };
}

/**
 * Ersetzt die Abzuege eines Jahres durch die geschickten.
 *
 * Ohne Transaktion: supabase-js kann keine. Geloescht wird zuerst, dann
 * geschrieben — scheitert das Schreiben, steht das Jahr ohne Abzuege da. Das
 * ist der sichere Ausgang: **ohne Abzug rechnet die Software zu hoch fuer die
 * Wohnungen und faellt auf**, mit einem halben Satz Abzuege rechnete sie
 * falsch und fiele nicht auf.
 */
export async function ersetzeVorwegabzug(
  angemeldet: Angemeldet,
  objektId: string,
  jahr: number,
  eingang: Vorwegabzugseingaben,
): Promise<Vorwegabzugsantwort> {
  const { client, benutzerId } = angemeldet;

  if (!Number.isSafeInteger(jahr) || jahr < 1900 || jahr > 2200) {
    return absage('rumpf_ungueltig', 'kein_jahr', { jahr }, 'jahr');
  }

  const gefunden = abzugsmaengel(eingang);
  if (gefunden.length > 0) {
    return {
      ...absage('angaben_unvollstaendig', 'angaben_unvollstaendig', {}),
      code: 'angaben_unvollstaendig',
      maengel: gefunden,
    };
  }

  // Das Haus gehoert dem Nutzer? Die Abfrage laeuft unter seinen
  // Zugriffsregeln: ein fremdes Haus ist von einem nicht vorhandenen nicht zu
  // unterscheiden.
  const objekt = await client.from('objekt').select('id').eq('id', objektId).maybeSingle();
  if (objekt.error) return fehler('serverfehler', `Objekt lesen: ${objekt.error.message}`);
  if (!objekt.data) return absage('objekt_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'objekt' });

  // Welche Einheit jeden Abzug traegt (ADR 0266).
  const einheiten = await client.from('einheit')
    .select('id, bezeichnung, nutzungsart').eq('objekt_id', objektId);
  if (einheiten.error) return fehler('serverfehler', `Einheiten lesen: ${einheiten.error.message}`);
  const zugeordnet = ordneEinheitenZu(eingang.zeilen, gewerblich(einheiten.data));
  if (zugeordnet.maengel.length > 0) {
    return {
      ...absage('angaben_unvollstaendig', 'angaben_unvollstaendig', {}),
      code: 'angaben_unvollstaendig',
      maengel: zugeordnet.maengel,
    };
  }
  const zeilen = zugeordnet.zeilen;

  const arten = await client.from('kostenart').select('id, code');
  if (arten.error) return fehler('serverfehler', `Katalog lesen: ${arten.error.message}`);
  const idNach = new Map((arten.data as { id: string; code: string }[]).map((k) => [k.code, k.id]));

  const unbekannt = zeilen.map((z) => z.kostenart_code).filter((c) => !idNach.has(c));
  if (unbekannt.length > 0) {
    return {
      ...absage('kostenart_unbekannt', 'angaben_unvollstaendig', {}),
      code: 'kostenart_unbekannt',
      maengel: unbekannt.map((c) => `Der Katalog kennt den Code ${c} nicht.`),
    };
  }

  const geloescht = await client.from('vorwegabzug').delete()
    .eq('objekt_id', objektId).eq('jahr', jahr);
  if (geloescht.error) {
    return fehler('serverfehler', `Alte Abzüge entfernen: ${geloescht.error.message}`);
  }

  if (zeilen.length > 0) {
    const angelegt = await client.from('vorwegabzug').insert(zeilen.map((z) => ({
      benutzer_id: benutzerId,
      objekt_id: objektId,
      kostenart_id: idNach.get(z.kostenart_code)!,
      jahr,
      betrag_cent: z.betrag_cent,
      quelle: z.quelle,
      bemerkung: z.bemerkung ?? null,
      einheit_id: z.einheit_id,
      in_pauschalmiete: z.in_pauschalmiete,
    })));
    if (angelegt.error) {
      return fehler('serverfehler', `Abzüge anlegen: ${angelegt.error.message}`);
    }
  }

  return liesVorwegabzug(angemeldet, objektId, jahr);
}
