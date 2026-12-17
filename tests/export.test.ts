// „Daten herunterladen" (Issue #1348) ueber den ganzen Weg, gegen die
// Datenbank: Tabellen lesen, Dateien aus der Ablage holen, das ZIP als Strom.
//
// Gewuenscht von Lasse an #1372: Die Tests in lib/server/__tests__/export.test.ts
// pruefen nur die reinen Funktionen, und so blieb unbemerkt, dass jeder
// Download an `mietverhaeltnis_mieter` scheiterte (die Tabelle hat keine
// Spalte `id`). Hier laeuft `bereiteExportVor` gegen echte Tabellen, und ein
// zweites Konto zeigt, dass nichts Fremdes ins Archiv geraet.
//
// Laeuft nur gegen die Uebungsdatenbank (ISOLATIONSTEST=ja), wie die anderen
// Datenbanktests; hier ohne `.env` uebersprungen, in der CI ausgefuehrt.
// Namen und Anschriften erfunden (ADR 0018).

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { bereiteExportVor } from '@/lib/server/export';
import { speichereProfil } from '@/lib/server/profil';
import { liesStrom, liesZip } from '@/lib/server/__tests__/zip-lesen';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonSchluessel = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const dienstSchluessel = process.env.SUPABASE_SERVICE_ROLE_KEY;
const laufen = Boolean(url && anonSchluessel && dienstSchluessel && process.env.ISOLATIONSTEST === 'ja');

const dienst = laufen
  ? createClient(url!, dienstSchluessel!, { auth: { autoRefreshToken: false, persistSession: false } })
  : null;

const kennung = Math.random().toString(36).slice(2, 10);

type Bestand = {
  id: string;
  email: string;
  passwort: string;
  angemeldet?: { client: SupabaseClient; benutzerId: string; email: string; token: string };
  objektId: string;
  mietverhaeltnisId: string;
  mieterId: string;
  belegId: string;
  dateiPfad: string;
  inhalt: Uint8Array;
};

const leer = (s: string): Bestand => ({
  id: '', email: `export-${s}-${kennung}@example.invalid`, passwort: `P!${kennung}${s}xyz`,
  objektId: '', mietverhaeltnisId: '', mieterId: '', belegId: '', dateiPfad: '', inhalt: new Uint8Array(),
});
const konten = { a: leer('a'), b: leer('b') };

/** Ein Konto mit einem Haus, einer Wohnung, einem Mietverhaeltnis mit Mieterin und einem Dokument samt Datei. */
async function lege(k: Bestand, haus: string, nachname: string): Promise<void> {
  // Eingeladen (ADR 0396): ohne die Kennzeichnung legt das Konto sein Profil nicht an.
  const angelegt = await dienst!.auth.admin.createUser({
    email: k.email, password: k.passwort, email_confirm: true, app_metadata: { eingeladen: true },
  });
  if (angelegt.error) throw new Error(`Nutzer: ${angelegt.error.message}`);
  k.id = angelegt.data.user.id;
  const client = createClient(url!, anonSchluessel!, { auth: { autoRefreshToken: false, persistSession: false } });
  const an = await client.auth.signInWithPassword({ email: k.email, password: k.passwort });
  if (an.error) throw new Error(`Anmeldung: ${an.error.message}`);
  k.angemeldet = { client, benutzerId: k.id, email: k.email, token: an.data.session?.access_token ?? '' };

  // Ohne Profil kein Haus: `objekt.benutzer_id` verweist auf das Profil
  // (Migration 0001). Derselbe Schritt wie in tests/ausgang.test.ts; ohne ihn
  // scheiterte der Aufbau in der CI (Lasse an #1372).
  const profil = await speichereProfil(k.angemeldet, {
    vorname: 'Erfundene', nachname: 'Vermieterin', telefon: null, email_weitere: null,
    rechtsform: 'privatperson', gesellschaft: null,
    rechnungsadresse: { strasse: 'Uebungsweg', hausnummer: '7', plz: '34117', ort: 'Uebungsstadt' },
  });
  if (!profil.ok) throw new Error(`Profil: ${profil.meldung}`);

  const objekt = await dienst!.from('objekt').insert({
    benutzer_id: k.id, bezeichnung: haus, strasse: haus, hausnummer: '1', plz: '34117', ort: 'Uebungsstadt',
  }).select('id').single();
  if (objekt.error) throw new Error(`Objekt: ${objekt.error.message}`);
  k.objektId = objekt.data.id;
  const einheit = await dienst!.from('einheit').insert({
    benutzer_id: k.id, objekt_id: k.objektId, bezeichnung: 'EG links', wohnflaeche_m2: 60,
  }).select('id').single();
  if (einheit.error) throw new Error(`Einheit: ${einheit.error.message}`);
  const mv = await dienst!.from('mietverhaeltnis').insert({
    benutzer_id: k.id, einheit_id: einheit.data.id, beginn: '2024-01-01',
  }).select('id').single();
  if (mv.error) throw new Error(`Mietverhaeltnis: ${mv.error.message}`);
  k.mietverhaeltnisId = mv.data.id;
  const mieter = await dienst!.from('mieter').insert({
    benutzer_id: k.id, vorname: 'Erfundene', nachname,
  }).select('id').single();
  if (mieter.error) throw new Error(`Mieter: ${mieter.error.message}`);
  k.mieterId = mieter.data.id;
  const zuordnung = await dienst!.from('mietverhaeltnis_mieter').insert({
    mietverhaeltnis_id: k.mietverhaeltnisId, mieter_id: k.mieterId, rolle: 'hauptmieter',
  });
  if (zuordnung.error) throw new Error(`Zuordnung: ${zuordnung.error.message}`);

  // Erst die Datei, dann die Zeile: der Pfad beginnt mit dem Konto (Migration 0011).
  k.belegId = randomUUID();
  k.dateiPfad = `${k.id}/${k.objektId}/${k.belegId}.pdf`;
  k.inhalt = new TextEncoder().encode(`%PDF-1.4 Rechnung ${nachname} ${kennung}\n`);
  const hoch = await dienst!.storage.from('belege').upload(k.dateiPfad, k.inhalt, { contentType: 'application/pdf' });
  if (hoch.error) throw new Error(`Datei: ${hoch.error.message}`);
  const beleg = await dienst!.from('beleg').insert({
    id: k.belegId, benutzer_id: k.id, objekt_id: k.objektId, datei_pfad: k.dateiPfad,
    original_dateiname: `Rechnung ${nachname}.pdf`, groesse_bytes: k.inhalt.length,
    lieferant: 'Musterdienst', rechnungsdatum: '2025-03-01', bruttobetrag_cent: 12_000, vom_nutzer_geprueft: true,
  });
  if (beleg.error) throw new Error(`Beleg: ${beleg.error.message}`);
}

beforeAll(async () => {
  if (!laufen) return;
  await lege(konten.a, 'Probestraße', 'Beispiel');
  await lege(konten.b, `Fremdweg${kennung}`, `Andere${kennung}`);
});

afterAll(async () => {
  if (!laufen) return;
  for (const k of [konten.a, konten.b]) {
    if (k.dateiPfad) await dienst!.storage.from('belege').remove([k.dateiPfad]);
    if (k.id) await dienst!.auth.admin.deleteUser(k.id);
  }
});

const text = (d: Uint8Array | undefined) => new TextDecoder().decode(d ?? new Uint8Array());

describe.runIf(laufen)('Daten herunterladen gegen die Datenbank (#1348, #1372)', () => {
  let dateien = new Map<string, Uint8Array>();

  beforeAll(async () => {
    const ergebnis = await bereiteExportVor(konten.a.angemeldet!, new Date('2026-10-28T10:00:00Z'));
    if (!ergebnis.ok) throw new Error(`Export: ${JSON.stringify(ergebnis)}`);
    expect(ergebnis.dateiname).toBe('Hausverwaltung-Daten-2026-10-28.zip');
    dateien = liesZip(await liesStrom(ergebnis.strom));
  });

  it('liest die Verbindung von Mietverhaeltnis und Mieter, die keine Spalte id hat', () => {
    const zeilen = JSON.parse(text(dateien.get('Stammdaten/mieter-je-mietverhaeltnis.json'))) as Array<Record<string, unknown>>;
    expect(zeilen).toEqual([
      { mietverhaeltnis_id: konten.a.mietverhaeltnisId, mieter_id: konten.a.mieterId, rolle: 'hauptmieter' },
    ]);
  });

  it('legt das Dokument mit seiner Datei unter Objekt und Jahr ab', () => {
    expect(dateien.get('Probestraße/2025/Rechnung Beispiel.pdf')).toEqual(konten.a.inhalt);
    expect(text(dateien.get('LIESMICH.txt'))).not.toContain('nicht zu holen');
  });

  it('schreibt jede Tabelle der Stammdaten, ohne Arbeitsspalten', () => {
    const objekte = JSON.parse(text(dateien.get('Stammdaten/objekte.json'))) as Array<Record<string, unknown>>;
    expect(objekte.map((o) => o.id)).toEqual([konten.a.objektId]);
    expect(objekte[0]).not.toHaveProperty('benutzer_id');
    const dokumente = JSON.parse(text(dateien.get('Stammdaten/dokumente.json'))) as Array<Record<string, unknown>>;
    expect(dokumente.map((d) => d.id)).toEqual([konten.a.belegId]);
  });

  it('nimmt nichts aus einem fremden Konto mit', () => {
    const alles = [...dateien.entries()].map(([name, inhalt]) => `${name}\n${text(inhalt)}`).join('\n');
    for (const fremd of [konten.b.id, konten.b.objektId, konten.b.mietverhaeltnisId, konten.b.mieterId, konten.b.belegId, `Fremdweg${kennung}`, `Andere${kennung}`]) {
      expect(alles).not.toContain(fremd);
    }
  });
});
