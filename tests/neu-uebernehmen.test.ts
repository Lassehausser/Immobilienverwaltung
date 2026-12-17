// Speichern an einer uebernommenen Rechnung, ADR 0359, Issue #1039 Punkt 3.
//
// Der Fall vom 2026-10-12 (ohne Namen): an einer uebernommenen Rechnung die
// falsche Nummer entfernt, „Speichern“ -- und die Absage „würde die
// vorhandenen Positionen verdoppeln“, ohne dass gespeichert war. Sollwert C3:
// gespeichert in einem Schritt, keine Absage, die Kostenzeilen unveraendert.
//
// Gegen einen Nachbau des Clients wie in tests/bestaetigen-eingang.test.ts,
// der Filter anwendet, Schreibvorgaenge ausfuehrt und auf Wunsch an einer
// Stelle scheitert. Gemessen wird, was danach in den Tabellen steht.

import { describe, expect, it } from 'vitest';
import {
  bestaetigeAusRumpf, bestaetigeBeleg, LAUFENDES_SPEICHERN_MS, nimmZurueckZumNeuuebernehmen, ordneZeilenZu,
  stelleWiederHer, uebernimmNeu, wasGeaendert, zwischensummenpruefungAus, type Neuuebernahmeschritte,
} from '@/lib/server/bestaetigen';
import { vorbelegungAus } from '@/lib/belegvorbelegung';
import { formeEntwurf } from '@/lib/belegentwurf';
import type { GepruefterBeleg } from '@/lib/beleg/pruefung';
import { antwortFehler, type Angemeldet } from '@/lib/server/supabase';
import { satzZu } from '@/lib/meldungen';
import type { BestaetigungEingang } from '@/lib/vertrag';

type Zeile = Record<string, unknown>;
/** Eine Kennung in der Form, die auch der Entwurf annimmt (ADR 0255). */
const HAUS = 'b0000000-0000-4000-8000-000000000001';
type Stoerung = { tabelle: string; art: 'update' | 'insert' | 'delete'; mal?: number };

function datenbank(
  tabellen: Record<string, Zeile[]>,
  stoerungen: Stoerung[] = [],
  /** Laeuft vor jedem Schreiben: so schreibt eine andere Anfrage dazwischen. */
  nebenbei: (tabelle: string, art: string) => void = () => {},
) {
  const geschrieben: { tabelle: string; art: string; werte: unknown }[] = [];
  const gezaehlt = new Map<string, number>();
  let naechste = 1;
  const client = {
    from(tabelle: string) {
      const alle = (tabellen[tabelle] ??= []);
      let zeilen = [...alle];
      let schreiben: { art: 'update' | 'insert' | 'delete'; werte: unknown } | null = null;
      const ausfuehren = () => {
        if (!schreiben) return { data: zeilen, error: null };
        nebenbei(tabelle, schreiben.art);
        // Die Bedingungen gelten zum Zeitpunkt des Schreibens, wie in der Datenbank.
        zeilen = zeilen.filter((z) => alle.includes(z) && bedingungen.every((b) => b(z)));
        const schluessel = `${tabelle}.${schreiben.art}`;
        const n = (gezaehlt.get(schluessel) ?? 0) + 1;
        gezaehlt.set(schluessel, n);
        if (stoerungen.some((s) => s.tabelle === tabelle && s.art === schreiben!.art && (s.mal ?? 1) === n)) {
          return { data: null, error: { message: `nachgestellt: ${schluessel} Nr. ${n}` } };
        }
        geschrieben.push({ tabelle, art: schreiben.art, werte: schreiben.werte });
        if (schreiben.art === 'update') {
          for (const z of zeilen) Object.assign(z, schreiben.werte);
          return { data: zeilen, error: null };
        }
        if (schreiben.art === 'delete') {
          for (const z of zeilen) alle.splice(alle.indexOf(z), 1);
          // Die Kaskade des Schemas: Betraege je Einheit fallen mit ihrer Zeile.
          if (tabelle === 'kostenposition') {
            const weg = new Set(zeilen.map((z) => z.id));
            tabellen.kostenposition_einheit = (tabellen.kostenposition_einheit ?? []).filter((e) => !weg.has(e.kostenposition_id));
          }
          return { data: zeilen, error: null };
        }
        const neu = (Array.isArray(schreiben.werte) ? schreiben.werte : [schreiben.werte])
          .map((w) => ({ id: `neu-${naechste++}`, ...(w as Zeile) }));
        alle.push(...neu);
        return { data: neu, error: null };
      };
      const kette: Record<string, unknown> = {};
      const bedingungen: ((z: Zeile) => boolean)[] = [];
      const nimm = (f: (z: Zeile) => boolean) => { bedingungen.push(f); zeilen = zeilen.filter(f); return kette; };
      Object.assign(kette, {
        select: () => kette,
        order: () => kette,
        limit: () => kette,
        eq: (s: string, w: unknown) => nimm((z) => z[s] === w),
        neq: (s: string, w: unknown) => nimm((z) => z[s] !== w),
        in: (s: string, w: unknown[]) => nimm((z) => w.includes(z[s])),
        is: (s: string, w: unknown) => nimm((z) => (z[s] ?? null) === w),
        update: (werte: unknown) => { schreiben = { art: 'update', werte }; return kette; },
        insert: (werte: unknown) => { schreiben = { art: 'insert', werte }; return kette; },
        delete: () => { schreiben = { art: 'delete', werte: null }; return kette; },
        maybeSingle: async () => ({ data: zeilen[0] ?? null, error: null }),
        then: (fertig: (a: unknown) => unknown, fehlt: (e: unknown) => unknown) =>
          Promise.resolve(ausfuehren()).then(fertig, fehlt),
      });
      return kette;
    },
  };
  const angemeldet = { client, benutzerId: 'nutzer-1', email: '', token: '' } as unknown as Angemeldet;
  return { angemeldet, geschrieben, tabellen };
}

/** Die uebernommene Rechnung des Laufs, mit zwei Kostenzeilen zu 101,05 und 39,20 Euro. */
function bestand(): Record<string, Zeile[]> {
  return {
    objekt: [{ id: HAUS }],
    kostenart: [{ id: 'k-schornstein', code: 'schornsteinfeger', benutzer_id: null }],
    beleg: [{
      id: 'b-1', objekt_id: HAUS, datei_pfad: null, vom_nutzer_geprueft: true, automatisch_uebernommen_am: null,
      geltende_art: 'rechnung', bestaetigte_art: null, erklaerte_art: 'rechnung',
      lieferant: 'Kaminkehrer', rechnungsnummer: '827-2026', rechnungsdatum: '2026-09-06',
      zahlungsdatum: null, bezahlt_im_jahr: null, bruttobetrag_cent: 14_025, nettobetrag_cent: null, notiz: null,
      entwurf: null, entwurf_geaendert_am: null,
    }],
    kostenposition: [
      kostenzeile('kp-1', 10_105),
      kostenzeile('kp-2', 3_920),
    ],
    kostenposition_einheit: [],
    einheit_messdienstnummer: [],
    beleg_extraktion: [],
  };
}

function kostenzeile(id: string, betrag: number): Zeile {
  return {
    id, benutzer_id: 'nutzer-1', beleg_id: 'b-1', objekt_id: HAUS, kostenart_id: 'k-schornstein',
    betrag_cent: betrag, leistungszeitraum_von: '2026-04-10', leistungszeitraum_bis: '2026-04-10',
    umlageschluessel: null, einheit_id: null, schluessel_herkunft: null, klaerung_antwort: null,
    schluessel_durchgesehen_am: null, umlage_bestaetigt_am: null,
  };
}

/** Was die Seite schickt: der gespeicherte Stand, mit Aenderungen. */
function rumpf(teile: Partial<BestaetigungEingang> = {}): BestaetigungEingang {
  const position = (betrag: number) => ({
    kostenart_code: 'schornsteinfeger', betrag_cent: betrag,
    leistungszeitraum_von: '2026-04-10', leistungszeitraum_bis: '2026-04-10', umlageschluessel: null,
    einheit_id: null, betraege_je_einheit: [], klaerung_antwort: null,
  });
  return {
    objekt_id: HAUS, lieferant: 'Kaminkehrer', rechnungsnummer: '827-2026', rechnungsdatum: '2026-09-06',
    zahlungsdatum: null, bruttobetrag_cent: 14_025, notiz: null,
    // Umgekehrt zur Reihenfolge am Server: verglichen wird ohne Reihenfolge.
    positionen: [position(3_920), position(10_105)],
    modus: 'neu_uebernehmen',
    ...teile,
  };
}

const JAHR = 2026;

describe('C3: nur die Rechnungsnummer geleert', () => {
  it('gespeichert in einem Schritt, ohne Absage, die Kostenzeilen unberuehrt', async () => {
    const d = datenbank(bestand());
    const antwort = await bestaetigeAusRumpf(d.angemeldet, 'b-1', rumpf({ rechnungsnummer: null }));
    expect(antwort).toMatchObject({ ok: true, beleg_id: 'b-1', positionen: 2, aenderung: 'kopf', zeilenluecke: null });
    expect(d.tabellen.beleg[0]).toMatchObject({ rechnungsnummer: null, vom_nutzer_geprueft: true, lieferant: 'Kaminkehrer' });
    expect(d.tabellen.kostenposition.map((z) => z.id)).toEqual(['kp-1', 'kp-2']);
    // Geschrieben ist nur der Kopf.
    expect(d.geschrieben.map((g) => `${g.tabelle}.${g.art}`)).toEqual(['beleg.update']);
    expect(d.geschrieben[0].werte).toEqual({ lieferant: 'Kaminkehrer', rechnungsnummer: null, notiz: null });
  });

  it('auch Lieferant und Notiz gehen ohne Zuruecknehmen', async () => {
    const d = datenbank(bestand());
    const antwort = await uebernimmNeu(d.angemeldet, 'b-1', rumpf({ lieferant: 'Bezirksschornsteinfeger', notiz: 'Nummer falsch' }), JAHR);
    expect(antwort).toMatchObject({ ok: true, aenderung: 'kopf' });
    expect(d.tabellen.beleg[0]).toMatchObject({ lieferant: 'Bezirksschornsteinfeger', notiz: 'Nummer falsch' });
    expect(d.geschrieben.every((g) => g.tabelle === 'beleg')).toBe(true);
  });

  it('nichts geaendert: nichts geschrieben, trotzdem gespeichert', async () => {
    const d = datenbank(bestand());
    expect(await uebernimmNeu(d.angemeldet, 'b-1', rumpf(), JAHR)).toMatchObject({ ok: true, aenderung: 'kopf' });
    expect(d.geschrieben).toEqual([]);
  });

  // B10-A (#1195): „nichts“ und „nur der Kopf“ sind zu unterscheiden.
  it('sagt, wenn sich nichts geaendert hat, und nur dann', async () => {
    expect(await uebernimmNeu(datenbank(bestand()).angemeldet, 'b-1', rumpf(), JAHR)).toMatchObject({ unveraendert: true });
    const kopf = await uebernimmNeu(datenbank(bestand()).angemeldet, 'b-1', rumpf({ rechnungsnummer: null }), JAHR);
    expect(kopf).toMatchObject({ ok: true, aenderung: 'kopf' });
    expect('unveraendert' in kopf).toBe(false);
  });

  it('ein Lieferant, der fehlt, ist ein Mangel wie bei der ersten Uebernahme, und nichts ist geschrieben', async () => {
    const d = datenbank(bestand());
    const antwort = await uebernimmNeu(d.angemeldet, 'b-1', rumpf({ lieferant: '' }), JAHR);
    expect(antwort).toMatchObject({ ok: false, code: 'angaben_unvollstaendig' });
    expect(d.geschrieben).toEqual([]);
  });
});

describe('Eine andere Aenderung: zuruecknehmen und neu uebernehmen', () => {
  it('ein geaenderter Betrag ersetzt die Kostenzeilen, und der Beleg bleibt uebernommen', async () => {
    const d = datenbank(bestand());
    const antwort = await uebernimmNeu(d.angemeldet, 'b-1', rumpf({
      bruttobetrag_cent: 14_000,
      positionen: [rumpf().positionen[1], { ...rumpf().positionen[0], betrag_cent: 3_895 }],
    }), JAHR);
    expect(antwort).toMatchObject({ ok: true, positionen: 2, aenderung: 'neu_uebernommen', freigegebene_fassungen: [] });
    expect(d.tabellen.beleg[0]).toMatchObject({ vom_nutzer_geprueft: true, bruttobetrag_cent: 14_000 });
    expect(d.tabellen.kostenposition.map((z) => z.betrag_cent).sort()).toEqual([10_105, 3_895].sort());
    // Die unveraenderte Zeile behaelt ihre Kennung (Nachbesserung 6), die geaenderte ist neu.
    expect(d.tabellen.kostenposition.find((z) => z.betrag_cent === 10_105)?.id).toBe('kp-1');
    expect(d.tabellen.kostenposition.some((z) => z.id === 'kp-2')).toBe(false);
  });

  // Die Lohnkosten der ganzen Rechnung (#1193): nur die Summe geaendert ist
  // eine Aenderung, und die Zeilen tragen danach ihren Teil.
  it('nur die Lohnkosten der Rechnung geaendert: neu uebernommen, verteilt nach den Betraegen', async () => {
    const d = datenbank(bestand());
    const antwort = await bestaetigeAusRumpf(d.angemeldet, 'b-1', rumpf({ lohnkosten_rechnung_cent: 2_239 }));
    expect(antwort).toMatchObject({ ok: true, aenderung: 'neu_uebernommen' });
    const lohn = Object.fromEntries(d.tabellen.kostenposition.map((z) => [z.betrag_cent, z.lohnkosten_cent]));
    expect(lohn).toEqual({ 10105: 1_613, 3920: 626 });
    // Direkt, ohne den Weg ueber den Rumpf, kommt dasselbe heraus.
    const direkt = datenbank(bestand());
    expect(await uebernimmNeu(direkt.angemeldet, 'b-1', rumpf({ lohnkosten_rechnung_cent: 2_239 }), JAHR))
      .toMatchObject({ ok: true, aenderung: 'neu_uebernommen' });
  });

  it('auch ein geaendertes Rechnungsdatum geht diesen Weg', async () => {
    const d = datenbank(bestand());
    const antwort = await uebernimmNeu(d.angemeldet, 'b-1', rumpf({ rechnungsdatum: '2026-09-07' }), JAHR);
    expect(antwort).toMatchObject({ ok: true, aenderung: 'neu_uebernommen' });
  });

  it('Maengel im neuen Stand: abgewiesen, und der alte Stand ist unberuehrt', async () => {
    const d = datenbank(bestand());
    const antwort = await uebernimmNeu(d.angemeldet, 'b-1', rumpf({ positionen: [] }), JAHR);
    expect(antwort).toMatchObject({ ok: false, code: 'angaben_unvollstaendig' });
    expect(d.geschrieben).toEqual([]);
    expect(d.tabellen.kostenposition.map((z) => z.id)).toEqual(['kp-1', 'kp-2']);
  });

  it('die freigegebenen Fassungen des Zuruecknehmens gehen weiter, nichts haelt auf (ADR 0287)', async () => {
    const t = bestand();
    t.abrechnung = [{ id: 'a-1', objekt_id: HAUS, status: 'freigegeben', zeitraum_von: '2026-01-01', zeitraum_bis: '2026-12-31' }];
    t.ausgangsfassung = [{
      id: 'f-1', abrechnung_id: 'a-1', mietverhaeltnis_id: 'm-1', fassung: 1, zustand: 'geprueft', art: 'betriebskostenabrechnung',
    }];
    t.abrechnung_position = [{
      abrechnung_id: 'a-1', mietverhaeltnis_id: 'm-1', detail_snapshot: { bezeichnung: 'EG', zeilen: [{ kostenzeileId: 'kp-1' }] },
    }];
    const d = datenbank(t);
    const antwort = await uebernimmNeu(d.angemeldet, 'b-1', rumpf({ rechnungsdatum: '2026-09-07' }), JAHR);
    expect(antwort).toMatchObject({
      ok: true, aenderung: 'neu_uebernommen',
      freigegebene_fassungen: [expect.objectContaining({ fassung_id: 'f-1', abrechnung_id: 'a-1', beleg: 'enthalten' })],
    });
  });

  it('nur der Kopf: keine Fassung genannt, die Kostenzeilen stehen ja noch', async () => {
    const d = datenbank(bestand());
    const antwort = await uebernimmNeu(d.angemeldet, 'b-1', rumpf({ rechnungsnummer: null }), JAHR);
    expect(antwort.ok && 'freigegebene_fassungen' in antwort).toBe(false);
  });
});

describe('Scheitert das Neuuebernehmen, gilt der alte Stand (ADR 0359, Punkt 1.3)', () => {
  const geaendert = () => rumpf({ rechnungsdatum: '2026-09-07', rechnungsnummer: null });

  it('Fehler beim Anlegen der neuen Zeilen: alte Zeilen, Felder und Haken stehen wieder da', async () => {
    const vorher = bestand();
    const d = datenbank(bestand(), [{ tabelle: 'kostenposition', art: 'insert', mal: 1 }]);
    const antwort = await uebernimmNeu(d.angemeldet, 'b-1', geaendert(), JAHR);
    expect(antwort).toMatchObject({ ok: false, code: 'serverfehler', kennung: 'aenderung_nicht_gespeichert' });
    if (antwort.ok) return;
    expect(antwort.meldung).toBe(satzZu('aenderung_nicht_gespeichert', {}));
    expect(d.tabellen.kostenposition).toEqual(vorher.kostenposition);
    expect(d.tabellen.beleg[0]).toMatchObject({
      vom_nutzer_geprueft: true, rechnungsnummer: '827-2026', rechnungsdatum: '2026-09-06', automatisch_uebernommen_am: null,
    });
  });

  it('Fehler beim Setzen des Belegs auf geprueft: ebenso', async () => {
    const vorher = bestand();
    // Das erste Update setzt beim Zuruecknehmen den Haken zurueck, das zweite
    // ist das der neuen Uebernahme.
    const d = datenbank(bestand(), [{ tabelle: 'beleg', art: 'update', mal: 2 }]);
    const antwort = await uebernimmNeu(d.angemeldet, 'b-1', geaendert(), JAHR);
    expect(antwort).toMatchObject({ ok: false, kennung: 'aenderung_nicht_gespeichert' });
    expect(d.tabellen.kostenposition).toEqual(vorher.kostenposition);
    expect(d.tabellen.beleg[0]).toMatchObject({ vom_nutzer_geprueft: true, rechnungsnummer: '827-2026' });
  });

  it('Fehler schon beim Zuruecknehmen des Hakens: nichts geschrieben, nichts wiederhergestellt', async () => {
    const vorher = bestand();
    const d = datenbank(bestand(), [{ tabelle: 'beleg', art: 'update', mal: 1 }]);
    const antwort = await uebernimmNeu(d.angemeldet, 'b-1', geaendert(), JAHR);
    expect(antwort).toMatchObject({ ok: false, kennung: 'aenderung_nicht_gespeichert' });
    expect(d.tabellen.kostenposition).toEqual(vorher.kostenposition);
    expect(d.tabellen.beleg[0]).toMatchObject({ vom_nutzer_geprueft: true });
  });

  it('Maengel, die erst beim Neuuebernehmen auffallen, kommen selbst zurueck, und der alte Stand gilt', async () => {
    const vorher = bestand();
    const d = datenbank(bestand());
    const schritte: Neuuebernahmeschritte = {
      zuruecknehmen: nimmZurueckZumNeuuebernehmen,
      uebernehmen: async () => ({ ok: false, code: 'angaben_unvollstaendig', meldung: 'Die Angaben sind nicht vollständig.', maengel: ['x'] }),
      wiederherstellen: stelleWiederHer,
    };
    const antwort = await uebernimmNeu(d.angemeldet, 'b-1', geaendert(), JAHR, schritte);
    expect(antwort).toMatchObject({ ok: false, code: 'angaben_unvollstaendig', maengel: ['x'] });
    expect(d.tabellen.kostenposition).toEqual(vorher.kostenposition);
    expect(d.tabellen.beleg[0]).toMatchObject({ vom_nutzer_geprueft: true });
  });

  it('scheitert auch das Wiederherstellen, sagt die Absage das', async () => {
    const d = datenbank(bestand(), [
      { tabelle: 'kostenposition', art: 'insert', mal: 1 },
      { tabelle: 'kostenposition', art: 'insert', mal: 2 },
    ]);
    const antwort = await uebernimmNeu(d.angemeldet, 'b-1', geaendert(), JAHR);
    expect(antwort).toMatchObject({ ok: false, code: 'serverfehler', kennung: 'alter_stand_nicht_wiederhergestellt', voruebergehend: false });
  });

  it('am Bildschirm steht der Satz aus dem Katalog, nicht der allgemeine Serverfehler', async () => {
    const d = datenbank(bestand(), [{ tabelle: 'kostenposition', art: 'insert', mal: 1 }]);
    const antwort = await uebernimmNeu(d.angemeldet, 'b-1', geaendert(), JAHR);
    if (antwort.ok) throw new Error('erwartet: Absage');
    const rumpfDerAntwort = await antwortFehler(antwort).json();
    expect(rumpfDerAntwort).toMatchObject({ meldung: 'Die Änderung ist nicht gespeichert.', kennung: 'aenderung_nicht_gespeichert' });
  });

  it('Betraege je Einheit und Nummern des Messdienstes kommen mit zurueck', async () => {
    const t = bestand();
    t.kostenposition_einheit = [{ id: 'je-1', benutzer_id: 'nutzer-1', kostenposition_id: 'kp-1', einheit_id: 'eg', betrag_cent: 10_105, nutzung_von: null, nutzung_bis: null }];
    t.einheit_messdienstnummer = [{ id: 'n-1', benutzer_id: 'nutzer-1', einheit_id: 'eg', firma: 'Messdienst', nummer: '7', stand_bis: null, beleg_id: 'b-1', erstellt_am: 'x' }];
    const d = datenbank(t, [{ tabelle: 'kostenposition', art: 'insert', mal: 1 }]);
    await uebernimmNeu(d.angemeldet, 'b-1', geaendert(), JAHR);
    expect(d.tabellen.kostenposition_einheit).toEqual([expect.objectContaining({ id: 'je-1', kostenposition_id: 'kp-1' })]);
    expect(d.tabellen.einheit_messdienstnummer).toEqual([expect.objectContaining({ id: 'n-1', nummer: '7' })]);
  });
});

describe('Der bisherige Weg', () => {
  it('ohne Modus weist ein zweites Bestaetigen weiter ab, ohne zu schreiben', async () => {
    const d = datenbank(bestand());
    const antwort = await bestaetigeAusRumpf(d.angemeldet, 'b-1', rumpf({ modus: undefined, rechnungsnummer: null }));
    expect(antwort).toMatchObject({ ok: false, code: 'bereits_bestaetigt' });
    expect(d.geschrieben).toEqual([]);
  });

  it('ein anderer Wert als neu_uebernehmen ist der bisherige Weg', async () => {
    const d = datenbank(bestand());
    const antwort = await bestaetigeAusRumpf(d.angemeldet, 'b-1', rumpf({ modus: 'irgendwie' as never }));
    expect(antwort).toMatchObject({ ok: false, code: 'bereits_bestaetigt' });
    expect(d.geschrieben).toEqual([]);
  });

  it('an einer noch nicht uebernommenen Rechnung ist der Modus eine erste Uebernahme', async () => {
    const t = bestand();
    t.beleg[0].vom_nutzer_geprueft = false;
    t.kostenposition = [];
    const d = datenbank(t);
    const antwort = await bestaetigeAusRumpf(d.angemeldet, 'b-1', rumpf());
    expect(antwort).toMatchObject({ ok: true, positionen: 2 });
    expect(antwort.ok && 'aenderung' in antwort).toBe(false);
    expect(d.tabellen.beleg[0].vom_nutzer_geprueft).toBe(true);
  });
});

describe('wasGeaendert', () => {
  const gespeichert = (): BestaetigungEingang => ({ ...rumpf(), modus: undefined });

  it('nichts, auch in anderer Reihenfolge und mit leer statt null', () => {
    expect(wasGeaendert(gespeichert(), { ...gespeichert(), positionen: [...gespeichert().positionen].reverse(), notiz: '' })).toBe('nichts');
  });

  it('kopf: Rechnungsnummer, Lieferant, Notiz', () => {
    expect(wasGeaendert(gespeichert(), { ...gespeichert(), rechnungsnummer: null })).toBe('kopf');
    expect(wasGeaendert(gespeichert(), { ...gespeichert(), lieferant: 'Anderer' })).toBe('kopf');
    expect(wasGeaendert(gespeichert(), { ...gespeichert(), notiz: 'neu' })).toBe('kopf');
  });

  it('mehr: Rechnungsdatum, Zahlungsangabe, Rechnungsbetrag, Nettobetrag', () => {
    expect(wasGeaendert(gespeichert(), { ...gespeichert(), rechnungsdatum: '2026-09-07' })).toBe('mehr');
    expect(wasGeaendert(gespeichert(), { ...gespeichert(), zahlungsdatum: '2026-09-20' })).toBe('mehr');
    expect(wasGeaendert(gespeichert(), { ...gespeichert(), bezahlt_im_jahr: 2026 })).toBe('mehr');
    // Nur der Monat (Testlauf 2026-10-15, B6): vorher 'nichts', und die
    // Rechnung blieb im falschen Abrechnungsjahr, obwohl „Gespeichert“ kam.
    expect(wasGeaendert({ ...gespeichert(), bezahlt_im_monat: '2026-08' }, { ...gespeichert(), bezahlt_im_monat: '2025-09' })).toBe('mehr');
    expect(wasGeaendert({ ...gespeichert(), bezahlt_im_monat: '2025-09' }, { ...gespeichert(), bezahlt_im_monat: '2025-09' })).toBe('nichts');
    expect(wasGeaendert(gespeichert(), { ...gespeichert(), bruttobetrag_cent: 14_000 })).toBe('mehr');
    expect(wasGeaendert(gespeichert(), { ...gespeichert(), nettobetrag_cent: 11_786 })).toBe('mehr');
  });

  it('mehr: jede Aenderung an einer Position, auch an Schluessel und Antwort', () => {
    const mit = (p: Partial<BestaetigungEingang['positionen'][number]>) =>
      ({ ...gespeichert(), positionen: [{ ...gespeichert().positionen[0], ...p }, gespeichert().positionen[1]] });
    expect(wasGeaendert(gespeichert(), mit({ betrag_cent: 3_921 }))).toBe('mehr');
    expect(wasGeaendert(gespeichert(), mit({ kostenart_code: 'gartenpflege' }))).toBe('mehr');
    expect(wasGeaendert(gespeichert(), mit({ leistungszeitraum_bis: '2026-04-11' }))).toBe('mehr');
    expect(wasGeaendert(gespeichert(), mit({ umlageschluessel: 'wohnflaeche' }))).toBe('mehr');
    expect(wasGeaendert(gespeichert(), { ...gespeichert(), positionen: gespeichert().positionen.slice(1) })).toBe('mehr');
  });

  it('eine Angabe, die nicht mitkommt, gilt als unveraendert, wo sie stehen bleibt', () => {
    const ohne = { ...gespeichert() };
    delete ohne.zahlungsdatum;
    delete ohne.notiz;
    expect(wasGeaendert({ ...gespeichert(), zahlungsdatum: '2026-09-20', notiz: 'alt' }, ohne)).toBe('nichts');
  });

  it('eine Einheit ohne Direktzuordnung und leere Betraege je Einheit sind keine Aenderung', () => {
    const p = gespeichert().positionen;
    expect(wasGeaendert(gespeichert(), { ...gespeichert(), positionen: p.map((x) => ({ ...x, einheit_id: '', umlageschluessel: '' as never })) })).toBe('nichts');
  });
});

/** Die Schritte wie im Betrieb, mit einem Zaehler fuer das Wiederherstellen. */
function mitZaehler(teile: Partial<Neuuebernahmeschritte> = {}) {
  const gezaehlt = { wiederherstellen: 0 };
  const schritte: Neuuebernahmeschritte = {
    zuruecknehmen: nimmZurueckZumNeuuebernehmen,
    uebernehmen: (a, id, e, j, zeilen) => bestaetigeBeleg(a, id, e, j, 'angesehen', { zeilen }),
    wiederherstellen: async (...args) => { gezaehlt.wiederherstellen += 1; return stelleWiederHer(...args); },
    ...teile,
  };
  return { schritte, gezaehlt };
}

describe('Nachbesserung 1: gleichzeitige Aufrufe', () => {
  const erster = () => rumpf({ rechnungsdatum: '2026-09-07' });
  const zweiter = () => rumpf({ rechnungsdatum: '2026-09-08', rechnungsnummer: 'zweite' });

  it('A: ein zweiter Aufruf, nachdem der erste zurueckgenommen hat -- der zweite gilt, der erste stellt nichts wieder her', async () => {
    const d = datenbank(bestand());
    let antwortZwei: unknown;
    const { schritte, gezaehlt } = mitZaehler({
      uebernehmen: async (a, id, e, j, zeilen) => {
        antwortZwei = await uebernimmNeu(a, id, zweiter(), JAHR);
        return bestaetigeBeleg(a, id, e, j, 'angesehen', { zeilen });
      },
    });
    const antwortEins = await uebernimmNeu(d.angemeldet, 'b-1', erster(), JAHR, schritte);
    expect(antwortZwei).toMatchObject({ ok: true, positionen: 2 });
    expect(antwortEins).toMatchObject({ ok: false, code: 'bereits_bestaetigt', kennung: 'stand_geaendert' });
    expect(gezaehlt.wiederherstellen).toBe(0);
    expect(d.tabellen.beleg[0]).toMatchObject({ vom_nutzer_geprueft: true, rechnungsnummer: 'zweite', rechnungsdatum: '2026-09-08', entwurf: null });
    expect(d.tabellen.kostenposition).toHaveLength(2);
  });

  it('A: verliert der erste erst beim Setzen des Hakens, raeumt er seine Zeilen weg und stellt nichts wieder her', async () => {
    const d = datenbank(bestand());
    const { schritte, gezaehlt } = mitZaehler({
      uebernehmen: async (a, id, e, j, zeilen) => {
        // Der zweite setzt den Haken, waehrend der erste schon geprueft hat.
        const vorab = await bestaetigeBeleg(a, id, e, j, 'angesehen', { zeilen, nurPruefen: true });
        expect(vorab.ok).toBe(true);
        await uebernimmNeu(a, id, zweiter(), JAHR);
        return bestaetigeBeleg(a, id, e, j, 'angesehen', { zeilen, auchBestaetigt: true });
      },
    });
    const antwort = await uebernimmNeu(d.angemeldet, 'b-1', erster(), JAHR, schritte);
    expect(antwort).toMatchObject({ ok: false, kennung: 'stand_geaendert' });
    expect(gezaehlt.wiederherstellen).toBe(0);
    expect(d.tabellen.beleg[0]).toMatchObject({ vom_nutzer_geprueft: true, rechnungsnummer: 'zweite' });
    expect(d.tabellen.kostenposition).toHaveLength(2);
  });

  it('B: ineinander -- wer den Haken nicht mehr vorfindet, schreibt nichts und stellt nichts wieder her', async () => {
    const d = datenbank(bestand());
    const { schritte, gezaehlt } = mitZaehler({
      zuruecknehmen: async (a, id, stand) => {
        // Der andere Aufruf nimmt zwischen Pruefen und Zuruecknehmen zurueck.
        expect(await nimmZurueckZumNeuuebernehmen(a, id, stand)).toEqual({ art: 'genommen' });
        return nimmZurueckZumNeuuebernehmen(a, id, stand);
      },
    });
    const antwort = await uebernimmNeu(d.angemeldet, 'b-1', zweiter(), JAHR, schritte);
    expect(antwort).toMatchObject({ ok: false, code: 'bereits_bestaetigt', kennung: 'stand_geaendert' });
    expect(gezaehlt.wiederherstellen).toBe(0);
    // Der andere ist mittendrin: ohne Haken, mit dem alten Stand als Entwurf.
    expect(d.tabellen.beleg[0]).toMatchObject({ vom_nutzer_geprueft: false, rechnungsnummer: '827-2026' });
    // ... und er beendet sein Speichern ohne Zutun dieses Aufrufs.
    const fertig = await bestaetigeBeleg(d.angemeldet, 'b-1', erster(), JAHR);
    expect(fertig.ok).toBe(true);
    expect(d.tabellen.kostenposition).toHaveLength(2);
  });

  it('eine Absage bereits_bestaetigt aus dem inneren Bestaetigen loest nie ein Wiederherstellen aus', async () => {
    const d = datenbank(bestand());
    const { schritte, gezaehlt } = mitZaehler({
      uebernehmen: async () => ({ ok: false, code: 'bereits_bestaetigt', meldung: 'schon' }),
    });
    const antwort = await uebernimmNeu(d.angemeldet, 'b-1', erster(), JAHR, schritte);
    expect(antwort).toMatchObject({ ok: false, kennung: 'stand_geaendert' });
    expect(gezaehlt.wiederherstellen).toBe(0);
  });

  it('ein ungeprueftes Dokument mit Zeilen und jungem Entwurf: ein anderes Speichern laeuft, nichts geschrieben', async () => {
    const t = bestand();
    Object.assign(t.beleg[0], { vom_nutzer_geprueft: false, entwurf: {}, entwurf_geaendert_am: new Date(1_000_000).toISOString() });
    const d = datenbank(t);
    const antwort = await uebernimmNeu(d.angemeldet, 'b-1', erster(), JAHR, undefined, () => 1_000_000 + 5_000);
    expect(antwort).toMatchObject({ ok: false, kennung: 'stand_geaendert' });
    expect(d.geschrieben).toEqual([]);
  });

  it('dasselbe mit altem Entwurf: Reste eines abgebrochenen Speicherns, sie werden ersetzt und nicht verdoppelt', async () => {
    const t = bestand();
    Object.assign(t.beleg[0], { vom_nutzer_geprueft: false, entwurf: {}, entwurf_geaendert_am: new Date(1_000_000).toISOString() });
    const d = datenbank(t);
    const antwort = await uebernimmNeu(d.angemeldet, 'b-1', erster(), JAHR, undefined, () => 1_000_000 + LAUFENDES_SPEICHERN_MS + 1);
    expect(antwort).toMatchObject({ ok: true, positionen: 2 });
    expect(d.tabellen.kostenposition).toHaveLength(2);
    expect(d.tabellen.kostenposition.some((z) => z.id === 'kp-1' || z.id === 'kp-2')).toBe(false);
    expect(d.tabellen.beleg[0]).toMatchObject({ vom_nutzer_geprueft: true, entwurf: null });
  });

  it('ohne Modus: ein erstes Bestaetigen, das das Rennen verliert, raeumt seine Zeilen weg und verdoppelt nichts', async () => {
    const t = bestand();
    t.beleg[0].vom_nutzer_geprueft = false;
    t.kostenposition = [];
    const d = datenbank(t, [], (tabelle, art) => {
      // Waehrend dieses seine Zeilen anlegt, bestaetigt ein anderes.
      if (tabelle === 'kostenposition' && art === 'insert') t.beleg[0].vom_nutzer_geprueft = true;
    });
    const antwort = await bestaetigeBeleg(d.angemeldet, 'b-1', { ...rumpf(), modus: undefined }, JAHR);
    expect(antwort).toMatchObject({ ok: false, code: 'bereits_bestaetigt', kennung: 'schon_uebernommen' });
    expect(d.tabellen.kostenposition).toEqual([]);
  });
});

describe('Nachbesserung 2: Wiederherstellen nur, wenn noetig, und der alte Stand als Entwurf', () => {
  const geaendert = () => rumpf({ rechnungsdatum: '2026-09-07' });

  it('scheitert schon der erste Schreibvorgang, wird nichts wiederhergestellt', async () => {
    const d = datenbank(bestand(), [{ tabelle: 'beleg', art: 'update', mal: 1 }]);
    const { schritte, gezaehlt } = mitZaehler();
    const antwort = await uebernimmNeu(d.angemeldet, 'b-1', geaendert(), JAHR, schritte);
    expect(antwort).toMatchObject({ ok: false, kennung: 'aenderung_nicht_gespeichert' });
    expect(gezaehlt.wiederherstellen).toBe(0);
    expect(d.geschrieben).toEqual([]);
  });

  it('waehrend des Speicherns steht der alte Stand als Entwurf da, in der Form aus ADR 0255, und der Haken ist weg', async () => {
    const d = datenbank(bestand());
    let mitten: Record<string, unknown> = {};
    const { schritte } = mitZaehler({
      uebernehmen: async (a, id, e, j, zeilen) => {
        mitten = { ...d.tabellen.beleg[0] };
        return bestaetigeBeleg(a, id, e, j, 'angesehen', { zeilen });
      },
    });
    const antwort = await uebernimmNeu(d.angemeldet, 'b-1', geaendert(), JAHR, schritte);
    expect(antwort.ok).toBe(true);
    // Ein Entwurf nur ohne Haken (Migration 0079): er zaehlt nie.
    expect(mitten.vom_nutzer_geprueft).toBe(false);
    expect(typeof mitten.entwurf_geaendert_am).toBe('string');
    const geformt = formeEntwurf(mitten.entwurf);
    expect(geformt.ok).toBe(true);
    if (!geformt.ok) return;
    expect(geformt.entwurf).toMatchObject({ rechnungsnummer: '827-2026', rechnungsdatum: '2026-09-06', bruttobetrag_cent: 14_025 });
    expect(geformt.entwurf.positionen.map((p) => p.betrag_cent)).toEqual([10_105, 3_920]);
    // Nach dem Speichern ist er weg.
    expect(d.tabellen.beleg[0]).toMatchObject({ vom_nutzer_geprueft: true, entwurf: null, entwurf_geaendert_am: null });
  });

  it('nach dem Wiederherstellen ist er ebenso weg', async () => {
    const d = datenbank(bestand(), [{ tabelle: 'kostenposition', art: 'insert', mal: 1 }]);
    await uebernimmNeu(d.angemeldet, 'b-1', geaendert(), JAHR);
    expect(d.tabellen.beleg[0]).toMatchObject({ vom_nutzer_geprueft: true, entwurf: null, entwurf_geaendert_am: null });
  });

  it('steht eine fremde Zeile am Beleg, wird nichts wiederhergestellt', async () => {
    const d = datenbank(bestand());
    const { schritte } = mitZaehler({
      uebernehmen: async () => {
        d.tabellen.kostenposition.push(kostenzeile('fremd-1', 500));
        return { ok: false, code: 'serverfehler', meldung: 'nachgestellt' };
      },
    });
    const antwort = await uebernimmNeu(d.angemeldet, 'b-1', geaendert(), JAHR, schritte);
    expect(antwort).toMatchObject({ ok: false, kennung: 'stand_geaendert' });
    expect(d.tabellen.kostenposition.map((z) => z.id)).toEqual(['fremd-1']);
  });
});

describe('Nachbesserung 3: der Lieferant einer Messdienstabrechnung', () => {
  it('ist an einer Messdienstabrechnung mehr als der Kopf, an einer Rechnung nicht', () => {
    const gespeichert = { ...rumpf(), modus: undefined };
    const anders = { ...gespeichert, lieferant: 'Anderer Messdienst' };
    expect(wasGeaendert(gespeichert, anders, 'messdienstabrechnung')).toBe('mehr');
    expect(wasGeaendert(gespeichert, anders, 'rechnung')).toBe('kopf');
    expect(wasGeaendert(gespeichert, { ...gespeichert, rechnungsnummer: null }, 'messdienstabrechnung')).toBe('kopf');
  });

  it('und geht dort den Weg des Neuuebernehmens', async () => {
    const t = bestand();
    t.beleg[0].geltende_art = 'messdienstabrechnung';
    const d = datenbank(t);
    const antwort = await uebernimmNeu(d.angemeldet, 'b-1', rumpf({ lieferant: 'Anderer Messdienst' }), JAHR);
    expect(antwort).toMatchObject({ ok: true, aenderung: 'neu_uebernommen' });
  });
});

describe('Nachbesserung 4: Zwischensumme auf einem Blatt mit Netto-Zeilen', () => {
  const UMLEGBAR = { wortlaut: 'Umlegbare Kosten', fundstelle: null, umlegbar: true };
  const SONSTIGE = { wortlaut: 'Nicht umlegbare Kosten', fundstelle: null, umlegbar: false };
  const zeile = (bezeichnung: string, betragCent: number, abschnitt: typeof UMLEGBAR) =>
    ({ bezeichnung, betragCent, von: '2026-01-01', bis: '2026-12-31', fundstelle: bezeichnung, abschnitt });
  // Netto 80,00 + 20,00 umlegbar (Zwischensumme 100,00) und 10,00 sonstige;
  // Rechnungsbetrag mit 19 % 130,90.
  const g = {
    form: 'rechnung', istRechnung: true, dokumentart: 'rechnung', positionsbasis: 'netto',
    bruttobetragCent: 13_090, nettobetragCent: 11_000,
    positionen: [zeile('Wartung', 8_000, UMLEGBAR), zeile('Reinigung', 2_000, UMLEGBAR), zeile('Reparatur', 1_000, SONSTIGE)],
    zwischensummen: [
      { bezeichnung: 'Summe', betragCent: 10_000, fundstelle: null, abschnitt: 'Umlegbare Kosten' },
      { bezeichnung: 'Summe', betragCent: 1_000, fundstelle: null, abschnitt: 'Nicht umlegbare Kosten' },
    ],
  } as unknown as GepruefterBeleg;
  const kopf = {
    objekt_id: null, lieferant: 'L', rechnungsnummer: null, rechnungsdatum: '2026-09-06', zahlungsdatum: null,
    bezahlt_im_jahr: null, bruttobetrag_cent: 13_090, nettobetrag_cent: null, notiz: null,
  };

  it('die Vorbelegung bringt die Zeilen auf den Rechnungsbetrag und prueft die Zwischensumme gegen die gelesenen', () => {
    const v = vorbelegungAus(g, kopf)!;
    expect(v.entwurf.positionen.map((p) => p.betrag_cent)).toEqual([9_520, 2_380, 1_190]);
    expect(v.entwurf.positionen.map((p) => p.betrag_gelesen_cent)).toEqual([8_000, 2_000, 1_000]);
    expect(v.summen?.umlegbar).toMatchObject({ summeCent: 10_000, sollCent: 10_000, differenzCent: 0 });
    expect(v.summen?.gesamt).toMatchObject({ summeCent: 13_090, sollCent: 13_090, differenzCent: 0 });
  });

  const bestaetigt = (betraege: number[], gelesen?: (number | null)[]) =>
    betraege.map((b, i) => ({ betragCent: b, kostenartCode: 'x', ...(gelesen ? { betragGelesenCent: gelesen[i] } : {}) }));

  it('am Server: ueber den mitgebrachten gelesenen Betrag', () => {
    expect(zwischensummenpruefungAus(g, bestaetigt([9_520, 2_380, 1_190], [8_000, 2_000, 1_000]), 13_090))
      .toMatchObject({ summeCent: 10_000, sollCent: 10_000, differenzCent: 0, zeilen: 2 });
  });

  it('am Server: ohne ihn ueber die nach derselben Regel gebrachten Betraege -- die Pruefung entfaellt nicht', () => {
    expect(zwischensummenpruefungAus(g, bestaetigt([9_520, 2_380, 1_190]), 13_090))
      .toMatchObject({ summeCent: 10_000, sollCent: 10_000, differenzCent: 0 });
  });

  it('eine entfernte umlegbare Zeile faellt als Luecke auf', () => {
    expect(zwischensummenpruefungAus(g, bestaetigt([9_520, 1_190]), 13_090))
      .toMatchObject({ summeCent: 8_000, sollCent: 10_000, differenzCent: 2_000 });
  });

  it('ein Blatt mit Brutto-Zeilen geht wie bisher ueber die bestaetigten Betraege', () => {
    const brutto = { ...g, positionsbasis: 'brutto' } as GepruefterBeleg;
    expect(zwischensummenpruefungAus(brutto, bestaetigt([8_000, 2_000, 1_000]), 13_090))
      .toMatchObject({ summeCent: 10_000, differenzCent: 0 });
    expect(zwischensummenpruefungAus(brutto, bestaetigt([9_520, 2_380, 1_190]), 13_090)).toBeNull();
  });
});

describe('Nachbesserung 5: freigegebene Fassungen des Jahres, in das die Rechnung neu faellt', () => {
  it('eine Fassung von 2026, in der die Rechnung nicht steht, ist getroffen, wenn sie jetzt 2026 umgelegt wird', async () => {
    const t = bestand();
    t.objekt = [{ id: HAUS, abrechnungsprinzip: 'leistung' }];
    for (const z of t.kostenposition) Object.assign(z, { leistungszeitraum_von: '2025-04-10', leistungszeitraum_bis: '2025-04-10' });
    t.abrechnung = [{ id: 'a-2026', objekt_id: HAUS, status: 'freigegeben', zeitraum_von: '2026-01-01', zeitraum_bis: '2026-12-31' }];
    t.ausgangsfassung = [{
      id: 'f-2026', abrechnung_id: 'a-2026', mietverhaeltnis_id: 'm-1', fassung: 1, zustand: 'versendet', art: 'betriebskostenabrechnung',
    }];
    t.abrechnung_position = [{ abrechnung_id: 'a-2026', mietverhaeltnis_id: 'm-1', detail_snapshot: { bezeichnung: 'EG', zeilen: [] } }];
    const d = datenbank(t);
    const position = (betrag: number) => ({ ...rumpf().positionen[0], betrag_cent: betrag, umlageschluessel: 'wohnflaeche' as const });
    const antwort = await uebernimmNeu(d.angemeldet, 'b-1', rumpf({ positionen: [position(10_105), position(3_920)] }), JAHR);
    expect(antwort).toMatchObject({
      ok: true, aenderung: 'neu_uebernommen',
      freigegebene_fassungen: [expect.objectContaining({ fassung_id: 'f-2026', beleg: 'fehlt' })],
    });
  });
});

describe('Nachbesserung 6: unveraenderte Zeilen behalten Kennung und Vermerke', () => {
  function mitVermerken() {
    const t = bestand();
    for (const z of t.kostenposition) {
      Object.assign(z, {
        umlageschluessel: 'wohnflaeche', schluessel_herkunft: 'eigene_abrechnung',
        schluessel_durchgesehen_am: '2026-10-12T21:00:00Z', umlage_bestaetigt_am: '2026-10-12T21:01:00Z',
      });
    }
    return t;
  }
  const position = (betrag: number) => ({ ...rumpf().positionen[0], betrag_cent: betrag, umlageschluessel: 'wohnflaeche' as const });

  it('Rechnungsdatum geaendert: alle Zeilen behalten Kennung, Durchsicht und Bestaetigung', async () => {
    const d = datenbank(mitVermerken());
    const antwort = await uebernimmNeu(d.angemeldet, 'b-1', rumpf({ rechnungsdatum: '2026-09-07', positionen: [position(3_920), position(10_105)] }), JAHR);
    expect(antwort).toMatchObject({ ok: true, aenderung: 'neu_uebernommen' });
    const nach = Object.fromEntries(d.tabellen.kostenposition.map((z) => [z.id, z]));
    expect(Object.keys(nach).sort()).toEqual(['kp-1', 'kp-2']);
    for (const id of ['kp-1', 'kp-2']) {
      expect(nach[id]).toMatchObject({
        schluessel_durchgesehen_am: '2026-10-12T21:00:00Z', umlage_bestaetigt_am: '2026-10-12T21:01:00Z',
        schluessel_herkunft: 'eigene_abrechnung',
      });
    }
    expect(nach['kp-1'].betrag_cent).toBe(10_105);
    expect(d.tabellen.beleg[0].rechnungsdatum).toBe('2026-09-07');
  });

  it('ein Betrag geaendert: nur diese Zeile ist neu und ohne Vermerke', async () => {
    const d = datenbank(mitVermerken());
    const antwort = await uebernimmNeu(d.angemeldet, 'b-1', rumpf({ bruttobetrag_cent: 14_000, positionen: [position(10_105), position(3_895)] }), JAHR);
    expect(antwort.ok).toBe(true);
    const behalten = d.tabellen.kostenposition.find((z) => z.id === 'kp-1')!;
    expect(behalten).toMatchObject({ betrag_cent: 10_105, schluessel_durchgesehen_am: '2026-10-12T21:00:00Z' });
    const neu = d.tabellen.kostenposition.find((z) => z.id !== 'kp-1')!;
    expect(neu.id).not.toBe('kp-2');
    expect(neu).toMatchObject({ betrag_cent: 3_895 });
    expect(neu.schluessel_durchgesehen_am ?? null).toBeNull();
    expect(neu.umlage_bestaetigt_am ?? null).toBeNull();
  });

  it('ordneZeilenZu: gleicher Inhalt als Mehrfachmenge, in der Reihenfolge', () => {
    const stand = {
      eingang: { ...rumpf(), positionen: [position(100), position(100), position(200)] },
      zeilen: [{ id: 'a' }, { id: 'b' }, { id: 'c' }] as never,
    };
    let n = 0;
    const neu = () => `neu-${++n}`;
    expect(ordneZeilenZu(stand, [position(100), position(300), position(100), position(100)], neu).map((z) => z.id))
      .toEqual(['a', 'neu-1', 'b', 'neu-2']);
  });
});
