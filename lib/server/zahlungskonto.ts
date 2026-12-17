// Das Zahlungskonto auf den Dokumenten an den Mieter. ADR 0243, Migration 0071.
//
// **Zwei Stellen, eine Regel.** Im Profil steht das Standardkonto, an einem
// Haus ein abweichendes. Gedruckt wird das des Hauses, wenn es eines hat, sonst
// das des Profils (`geltendesZahlungskonto`). Fehlen beide, entsteht kein
// Dokument -- das entscheidet, wer das Dokument erzeugt, nicht diese Datei.
//
// **Ein eigener Schreibweg und nicht das Profil.** `speichereProfil` schreibt
// alle Spalten, die das Profilformular kennt. Kaeme das Zahlungskonto dort mit,
// leerte jedes Speichern aus einem Formular, das es nicht kennt, die IBAN --
// still, und auf dem naechsten Dokument stuende keine. Deshalb steht es in
// `ProfilEingang` gar nicht erst.
//
// **Warum Zahlungskonto und nicht Bankverbindung.** Auf dem Dokument heisst es
// Bankverbindung. Im Produkt ist das Wort aber schon vergeben: Einstellungen >
// Bankverbindungen zeigt die angebundenen Konten, deren Umsaetze gelesen
// werden (ADR 0061). Ein Wort je Sache, ADR 0145.

import { absage, fehler, type Angemeldet } from './supabase.ts';
import { ibanMangel, normalisiereIban } from '../iban.ts';
import { abrechnungsjahr } from '../abfluss.ts';
import { inStuecken } from './stuecke.ts';
import type { Zahlungskonto, Zahlungskontovorschlag, Fehler, GeltendesZahlungskonto } from '../vertrag.ts';

export type { Zahlungskonto };

export type ZahlungskontoGeschrieben = { ok: true; zahlungskonto: Zahlungskonto | null } | Fehler;

/** Die beiden Spalten einer Zeile aus `profil` oder `objekt`, oder null. */
export function zahlungskontoAusZeile(zeile: Record<string, unknown>): Zahlungskonto | null {
  const iban = typeof zeile.bank_iban === 'string' ? zeile.bank_iban : '';
  if (iban === '') return null;
  const inhaber = typeof zeile.bank_kontoinhaber === 'string' ? zeile.bank_kontoinhaber.trim() : '';
  return { iban, kontoinhaber: inhaber === '' ? null : inhaber };
}

/**
 * Was die Oberflaeche schickt, geprueft und in die Form der Spalten gebracht.
 *
 * `null` heisst: kein Zahlungskonto, die vorhandene wird entfernt. Am Haus
 * heisst das, es gilt wieder die des Profils. Ein leerer Kontoinhaber ist
 * dasselbe wie keiner.
 */
export function pruefeZahlungskonto(
  eingabe: unknown,
): { ok: true; wert: Zahlungskonto | null } | Fehler {
  if (eingabe === null) return { ok: true, wert: null };
  if (!eingabe || typeof eingabe !== 'object') {
    return absage('rumpf_ungueltig', 'anfrage_ungeformt', {});
  }
  const roh = eingabe as Record<string, unknown>;
  if (typeof roh.iban !== 'string') {
    return absage('angaben_unvollstaendig', 'angabe_fehlt', { angabe: 'iban' }, 'iban');
  }
  const mangel = ibanMangel(roh.iban);
  if (mangel) return fehler('angaben_unvollstaendig', mangel, 'iban');

  if (roh.kontoinhaber !== undefined && roh.kontoinhaber !== null && typeof roh.kontoinhaber !== 'string') {
    return absage('rumpf_ungueltig', 'anfrage_ungeformt', {}, 'kontoinhaber');
  }
  const inhaber = typeof roh.kontoinhaber === 'string' ? roh.kontoinhaber.trim() : '';
  return { ok: true, wert: { iban: normalisiereIban(roh.iban), kontoinhaber: inhaber === '' ? null : inhaber } };
}

function alsSpalten(wert: Zahlungskonto | null) {
  return { bank_iban: wert?.iban ?? null, bank_kontoinhaber: wert?.kontoinhaber ?? null };
}

/** Das Standardkonto im Profil setzen oder entfernen. */
export async function setzeProfilZahlungskonto(
  angemeldet: Angemeldet,
  eingabe: unknown,
): Promise<ZahlungskontoGeschrieben> {
  const geprueft = pruefeZahlungskonto(eingabe);
  if (!geprueft.ok) return geprueft;

  const zeile = await angemeldet.client.from('profil')
    .update(alsSpalten(geprueft.wert)).eq('id', angemeldet.benutzerId)
    .select('bank_iban, bank_kontoinhaber').maybeSingle();
  if (zeile.error) return fehler('serverfehler', `Zahlungskonto speichern: ${zeile.error.message}`);
  // Ein Profil entsteht im ersten Schritt der Einrichtung. Wer hier ankommt,
  // ohne eines zu haben, hat den Schritt uebersprungen; ein halbes Profil nur
  // mit IBAN anzulegen, waere eine Zeile ohne Absender.
  if (!zeile.data) {
    return absage('angaben_unvollstaendig', 'profil_fehlt', {});
  }
  return { ok: true, zahlungskonto: zahlungskontoAusZeile(zeile.data) };
}

/** Das eigene Konto eines Hauses setzen oder entfernen. */
export async function setzeObjektZahlungskonto(
  angemeldet: Angemeldet,
  objektId: string,
  eingabe: unknown,
): Promise<ZahlungskontoGeschrieben> {
  const geprueft = pruefeZahlungskonto(eingabe);
  if (!geprueft.ok) return geprueft;

  // Die Zugriffsregel blendet fremde Haeuser aus; ein fremdes und ein
  // fehlendes sehen hier gleich aus, und so soll es sein.
  const zeile = await angemeldet.client.from('objekt')
    .update(alsSpalten(geprueft.wert)).eq('id', objektId)
    .select('bank_iban, bank_kontoinhaber').maybeSingle();
  if (zeile.error) return fehler('serverfehler', `Zahlungskonto speichern: ${zeile.error.message}`);
  if (!zeile.data) return absage('objekt_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'objekt' });
  return { ok: true, zahlungskonto: zahlungskontoAusZeile(zeile.data) };
}

/**
 * Welche Zahlungskonto fuer ein Haus gilt: die eigene des Hauses, sonst die
 * des Profils, sonst keine. → ADR 0243
 *
 * Der Kontoinhaber wird hier aufgeloest und nicht beim Drucken: ohne eigenen
 * Inhaber laeuft das Konto auf den Absender, also auf `anzeigename`. Das gilt
 * auch fuer das Konto eines Hauses -- ein Haus hat keinen eigenen Absender.
 */
export function geltendesZahlungskonto(
  profil: { anzeigename: string; zahlungskonto: Zahlungskonto | null },
  objekt: { zahlungskonto: Zahlungskonto | null } | null,
): GeltendesZahlungskonto | null {
  const eigene = objekt?.zahlungskonto ?? null;
  const gewaehlt = eigene ?? profil.zahlungskonto;
  if (!gewaehlt) return null;
  return {
    ...gewaehlt,
    herkunft: eigene ? 'objekt' : 'profil',
    inhaber_gedruckt: gewaehlt.kontoinhaber ?? profil.anzeigename,
  };
}

// --- Das Konto aus der alten Abrechnung, ADR 0369, Punkt 4 -------------------
//
// Auf der eigenen Abrechnung des Vorjahres steht das Konto, auf das die Mieter
// zahlen; seit ADR 0369 liest der Fragebogen es (`zahlungskonto` an der
// Lesung, lib/beleg/pruefung.ts). Fehlt im Profil ein Konto, schlaegt Schritt 1
// der Abrechnung es vor. **Gespeichert wird es nur ueber
// `setzeProfilZahlungskonto`, auf den Klick des Vermieters, nie hier:** eine
// falsch gelesene IBAN schickt das Geld der Mieter auf ein fremdes Konto.

/** Eine uebernommene eigene Abrechnung des Hauses, so weit der Vorschlag sie braucht. */
export type Kontoquelle = { beleg_id: string; zeitraum_von: string; zeitraum_bis: string };

/** Das Konto, wie die juengste Lesung eines Blattes es traegt. */
export type GelesenesKonto = { iban: string; kontoinhaber: string | null; fundstelle: string | null };

/**
 * Der Vorschlag aus den alten Abrechnungen eines Hauses, oder null. Rein.
 *
 * Es zaehlt die juengste Abrechnung (spaetestes Zeitraumende), die ein Konto
 * traegt; eine juengere ohne Konto haelt nichts auf, denn nicht jedes Blatt
 * druckt das Konto. Die Blaetter desselben Zeitraums (eines je Wohnung)
 * zaehlen zusammen. Nennen sie verschiedene IBANs, gibt es keinen Vorschlag:
 * im Zweifel nichts, wie bei der Vorbelegung des Schluessels. Der Inhaber ist
 * der erste genannte; nennt keines einen, bleibt er leer.
 */
export function zahlungskontoVorschlagAus(
  quellen: readonly Kontoquelle[],
  konten: ReadonlyMap<string, GelesenesKonto>,
): Zahlungskontovorschlag | null {
  const mitKonto = quellen.filter((q) => konten.has(q.beleg_id));
  if (mitKonto.length === 0) return null;
  const bis = mitKonto.map((q) => String(q.zeitraum_bis).slice(0, 10)).sort().at(-1)!;
  const juengste = mitKonto
    .filter((q) => String(q.zeitraum_bis).slice(0, 10) === bis)
    .sort((a, b) => a.beleg_id.localeCompare(b.beleg_id));
  const gelesen = juengste.map((q) => konten.get(q.beleg_id)!);
  const ibans = new Set(gelesen.map((k) => normalisiereIban(k.iban)));
  if (ibans.size !== 1) return null;
  const [iban] = [...ibans];
  if (ibanMangel(iban) !== null) return null;
  const von = juengste.map((q) => String(q.zeitraum_von).slice(0, 10)).sort()[0];
  return {
    iban,
    kontoinhaber: gelesen.find((k) => k.kontoinhaber !== null)?.kontoinhaber ?? null,
    fundstelle: gelesen.find((k) => k.fundstelle !== null)?.fundstelle ?? null,
    quelle_beleg_ids: juengste.map((q) => q.beleg_id),
    zeitraum_von: von,
    zeitraum_bis: bis,
    jahr_bezeichnung: abrechnungsjahr(von, bis) ?? bis.slice(0, 4),
  };
}

/**
 * Wohin der Vorschlag gehoert, oder keiner (Issue #1568, Folge an ADR 0369).
 *
 * Steht in den Profildaten kein Konto, gehoert er ins Profil, wie bisher.
 * Steht dort ein anderes, an das Haus: dessen Mieter zahlen laut alter
 * Abrechnung auf ein anderes Konto, und still stuende sonst das aus den
 * Profildaten auf ihren Briefen. Steht dort dasselbe, gibt es nichts zu
 * fragen. Verglichen wird die IBAN, nicht der Kontoinhaber. Rein.
 */
export function kontovorschlagMitZiel(
  vorschlag: Zahlungskontovorschlag | null,
  profilkonto: Zahlungskonto | null,
): Zahlungskontovorschlag | null {
  if (vorschlag === null) return null;
  if (profilkonto === null) return { ...vorschlag, ziel: 'profil' };
  if (normalisiereIban(profilkonto.iban) === normalisiereIban(vorschlag.iban)) return null;
  return { ...vorschlag, ziel: 'objekt' };
}

/** Ein Konto aus dem `zahlungskonto` einer Lesung, oder null, wenn es keines ist. */
function alsGelesenesKonto(wert: unknown): GelesenesKonto | null {
  if (wert === null || typeof wert !== 'object') return null;
  const k = wert as Record<string, unknown>;
  if (typeof k.iban !== 'string' || k.iban === '') return null;
  return {
    iban: k.iban,
    kontoinhaber: typeof k.kontoinhaber === 'string' && k.kontoinhaber.trim() !== '' ? k.kontoinhaber.trim() : null,
    fundstelle: typeof k.fundstelle === 'string' && k.fundstelle.trim() !== '' ? k.fundstelle.trim() : null,
  };
}

/**
 * Liest die Konten der juengsten Lesungen der genannten Abrechnungen und
 * bildet daraus den Vorschlag. Nur Lesungen, die eine eigene Abrechnung sind
 * (`form`), und je Beleg die juengste: eine spaeter anders gelesene zaehlt
 * nicht, wie in lib/server/wohnung-der-abrechnung.ts.
 *
 * Die Quellen sind die uebernommenen eigenen Abrechnungen des Hauses
 * (`eigene_abrechnung` mit diesem Objekt); eine nur gelesene hat kein Objekt
 * und kommt hier nicht vor (ADR 0280, Punkt 2).
 */
export async function ladeZahlungskontoVorschlag(
  angemeldet: Angemeldet,
  quellen: readonly Kontoquelle[],
): Promise<Zahlungskontovorschlag | null | Fehler> {
  const ids = [...new Set(quellen.map((q) => q.beleg_id))];
  if (ids.length === 0) return null;
  const zeilen = await inStuecken<Record<string, unknown>>(ids, (stueck) => angemeldet.client.from('beleg_extraktion')
    .select('beleg_id, erstellt_am, form:vorschlag->>form, zahlungskonto:vorschlag->zahlungskonto')
    .in('beleg_id', stueck).order('erstellt_am', { ascending: false }));
  if (zeilen.error) return fehler('serverfehler', `Lesungen der eigenen Abrechnungen lesen: ${zeilen.error.message}`);
  const konten = new Map<string, GelesenesKonto>();
  const gesehen = new Set<string>();
  for (const z of zeilen.data) {
    const beleg = String(z.beleg_id);
    if (gesehen.has(beleg)) continue;
    gesehen.add(beleg);
    if (z.form !== 'eigene_abrechnung') continue;
    const konto = alsGelesenesKonto(z.zahlungskonto);
    if (konto !== null) konten.set(beleg, konto);
  }
  return zahlungskontoVorschlagAus(quellen, konten);
}
