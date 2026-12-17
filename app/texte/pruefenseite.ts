// Die Saetze der Pruefen-Seite im Abrechnungslauf, die eine Zahl tragen
// (Testlauf Abrechnung vom 2026-10-28, Notizen 1, 4 und 5).
//
// Hier und nicht in der Seite: eine Seite des App-Routers darf ausser ihrer
// Vorgabe nichts ausfuehren, und so lassen sich die Saetze ohne die Seite
// pruefen. Gezaehlt wird, nicht gerechnet: die Zahl kommt von aussen.

import { anzahl, betragEur, datum } from '@/app/anbindung/format';
import type { ZuPruefenderBeleg } from '@/lib/vertrag';

/** Die Ueberschrift der Pruefseite: wie viele Angaben noch fehlen (seit dem 2026-11-05 nicht mehr die des Kastens). */
export function angabenTitel(n: number): string {
  return `Noch ${anzahl(n)} ${n === 1 ? 'Angabe' : 'Angaben'}, dann wird gerechnet`;
}

/** Die Ueberschrift, wenn nichts das Rechnen anhaelt (seit dem 2026-11-05). */
export const ALLES_DA = 'Alles da, es kann gerechnet werden';

/**
 * „Kostenart(en) ohne geprüfte Rechnung“: es zaehlt nur, was geprueft ist.
 * Bis zum 2026-10-28 „ohne Rechnung“, und das las sich bei hochgeladenen,
 * noch nicht geprueften Rechnungen, als fehlten sie.
 */
export function ohneGepruefteRechnung(n: number): string {
  return `${anzahl(n)} ${n === 1 ? 'Kostenart' : 'Kostenarten'} ohne geprüfte Rechnung`;
}

/**
 * Die Zeile unter „Kosten“, wenn die eingetragene Vorauszahlung von der
 * eigenen Abrechnung abweicht (ADR 0356, Punkt 3). Die Karte dazu steht im
 * Durchgang (2026-11-04).
 */
export function vorauszahlungAbweichendSatz(n: number): string {
  return n === 1
    ? '1 Vorauszahlung weicht von Ihrer Abrechnung ab'
    : `${anzahl(n)} Vorauszahlungen weichen von Ihrer Abrechnung ab`;
}

/**
 * Die Ueberschrift der Fragen oben im Schritt „Kosten“ (2026-11-09): die
 * Kostenarten ohne Rechnung, „Wann bezahlt?“ und die abweichenden
 * Vorauszahlungen zusammen.
 */
export function kostenfragen(n: number): string {
  return `${anzahl(n)} ${n === 1 ? 'Frage' : 'Fragen'} zu den Kosten`;
}

/** Dieselbe Stelle ohne Frage. Sagt nicht, dass die Kosten stimmen, nur dass nichts gefragt ist. */
export const KEINE_KOSTENFRAGEN = 'Keine Fragen zu den Kosten';

/** Nach dem Durchgang, wenn keine Frage mehr offen ist (Nico, 2026-11-10). */
export const KOSTENFRAGEN_BEANTWORTET = 'Alle Fragen zu den Kosten beantwortet';

/** Im Abschluss, wenn jede Abrechnung an die Mieter freigegeben ist (Nico, 2026-11-10). */
export const ABRECHNUNGEN_FREIGEGEBEN = 'Alle Abrechnungen freigegeben';

/** Nach dem Durchgang, wenn nur noch auf spaeter Gelegtes offen ist. */
export function fragenFuerSpaeter(n: number): string {
  return `${anzahl(n)} ${n === 1 ? 'Frage' : 'Fragen'} für später`;
}

/** Unter dem Haken: hochgeladen heisst noch nicht geprueft. */
export function hochgeladenNochPruefen(n: number): string {
  return `${anzahl(n)} hochgeladene ${n === 1 ? 'Rechnung' : 'Rechnungen'} noch prüfen`;
}

/** Unter „Zur Kenntnis“, eine Zeile statt der Liste (Nico, 2026-11-12). */
export function nochNichtGeprueft(n: number): string {
  return n === 1 ? 'Eine Rechnung ist noch nicht geprüft.' : `${anzahl(n)} Rechnungen sind noch nicht geprüft.`;
}

/**
 * Der Weg zum Pruefen der Rechnungen eines Objekts: die Sammelpruefung
 * (`/belege/pruefen`, ADR 0292), beschraenkt auf das Objekt. Rechnungen
 * ohne Objekt stehen dort mit darunter.
 */
export function rechnungenPruefenPfad(objektId: string): string {
  return objektId ? `/belege/pruefen?objekt=${encodeURIComponent(objektId)}` : '/belege/pruefen';
}

/**
 * Eine Zeile unter „noch nicht geprüft“: Lieferant, Datum, Betrag, und bei
 * einer Rechnung ohne Objekt der Zusatz dazu (#1406). Sie steht dann im
 * Hinweis jedes Objekts; der Zusatz sagt, dass sie nicht zu jedem gehoert,
 * sondern noch zu keinem.
 */
export const OHNE_OBJEKT_ZUSATZ = 'noch keinem Objekt zugeordnet';
export function ungeprueftZeile(b: ZuPruefenderBeleg): string {
  const { name, rest } = ungeprueftTeile(b);
  return rest ? `${name} · ${rest}` : name;
}

/* Dieselbe Zeile in zwei Teilen: der Name ist der Verweis zur Rechnung,
   ohne eigenes „Rechnung öffnen“ dahinter (Nico, 2026-11-09). */
export function ungeprueftTeile(b: ZuPruefenderBeleg): { name: string; rest: string } {
  return {
    name: b.lieferant?.trim() || 'Rechnung',
    rest: [
      b.rechnungsdatum ? datum(b.rechnungsdatum) : null,
      b.betrag_cent !== null ? betragEur(b.betrag_cent) : null,
      b.ohne_haus ? OHNE_OBJEKT_ZUSATZ : null,
    ].filter(Boolean).join(' · '),
  };
}

/** Titel einer Karte in „Rechnungen prüfen“ ohne Lieferant und Kostenart (#1783). */
export const RECHNUNG_OHNE_ABSENDER = 'Rechnung ohne Absender';

/** Der Knopf nach den Rechnungen eines Objekts (#1783, Punkt 5). Ohne Jahr, wenn der Server keine Abrechnung dazu nennt. */
export function zurAbrechnung(jahr: string | null): string {
  return jahr ? `Zur Abrechnung ${jahr}` : 'Zur Abrechnung';
}
