// Die Rueckfrage zur Umlagefaehigkeit und ihre Antwort. ADR 0317, Issue #790.
//
// Fuehrt der Katalog eine Kostenart auf `klaerung_erforderlich` (Hauswart,
// Abrechnungsdienst, Wartung der Heizung und weitere), fragt die
// Rechnungsseite den Vermieter: umlagefaehig oder nicht? Seine Antwort liegt
// an der Kostenposition (`kostenposition.klaerung_antwort`, Migration 0100).
//
// Hier steht, welche Position eine Antwort braucht, welche keine haben darf,
// und wie Antwort und Schluessel zusammenpassen. Rein: kein Client, keine
// Datenbank. Der Server prueft damit beim Bestaetigen (`maengel()` in
// lib/server/bestaetigen.ts), der Uebungsbestand der Oberflaeche mit
// derselben Funktion (app/anbindung/mock.ts), damit es dieselbe Regel ist.
//
// Gelesen wird der Katalog, wie `lib/katalog.ts` ihn spiegelt;
// tests/katalog.test.ts haelt ihn gegen die Migrationen. Eine Kostenart, die
// der Katalog nicht kennt, ist hier kein Mangel: das meldet die Bestaetigung
// gegen die Datenbank (`kostenart_unbekannt`).

import { kostenart } from './katalog.ts';
import { freierMangel, mangel, type Mangel } from './meldungen.ts';
import { KLAERUNGSANTWORTEN, type Klaerungsantwort, type Umlageschluessel } from './vertrag.ts';

/**
 * Die Kostenarten, deren Rueckfrage die Wahl selbst beantwortet (ADR 0495,
 * Punkt 5; Lasse, 2026-11-10, Frage 5): bei der Wartung der Heizungsanlage
 * fragt sie „Wartung oder Reparatur“, und wer „Wartung“ waehlt, hat sie
 * beantwortet. Nur, wenn der Vermieter sie selbst gewaehlt hat; was die
 * Vorbelegung vorschlaegt, wird weiter gefragt.
 */
export const RUECKFRAGE_DURCH_WAHL: readonly string[] = ['heizung_wartung'];

/**
 * Welche Kostenarten an einem Beleg ohne Rueckfrage gelten, wenn der
 * Vermieter sie waehlt (ADR 0495, Punkt 5). Rein. `vorgeschlagen` sind die
 * Kostenarten, die der Server fuer diesen Beleg vorschlaegt, an einer
 * Position, als Kandidat oder aus einem Text der Lesung; null heisst: nicht
 * festzustellen, und dann wird gefragt.
 */
export function rueckfrageErlassen(vorgeschlagen: readonly string[] | null): string[] {
  if (vorgeschlagen === null) return [];
  return RUECKFRAGE_DURCH_WAHL.filter((c) => !vorgeschlagen.includes(c));
}

/** Ob die Kostenart eine Rueckfrage zur Umlagefaehigkeit stellt. */
export function hatRueckfrage(kostenartCode: string): boolean {
  return kostenart(kostenartCode)?.umlagefaehigkeit === 'klaerung_erforderlich';
}

/**
 * Die Antwort aus dem Rumpf, oder null, wenn keine kam. Ein leerer Text ist
 * keine Antwort: so schickt die Oberflaeche "noch nicht beantwortet". Ein
 * anderer Wert ist `undefined` -- kein bekannter, und das ist ein Mangel.
 */
export function antwortAus(wert: unknown): Klaerungsantwort | null | undefined {
  if (wert === undefined || wert === null || wert === '') return null;
  return typeof wert === 'string' && (KLAERUNGSANTWORTEN as readonly string[]).includes(wert)
    ? (wert as Klaerungsantwort)
    : undefined;
}

/**
 * Was an der Antwort einer Position fehlt oder nicht passt. Leer heisst: in
 * Ordnung. Jeder Mangel beginnt mit `nr`, wie die uebrigen Maengel der
 * Bestaetigung.
 *
 * - Eine Kostenart mit Rueckfrage braucht eine Antwort (ADR 0317, Punkt 3),
 *   ausser der Schluessel ist `nicht_umlagefaehig` oder der Vermieter hat
 *   eine Kostenart aus `erlassen` selbst gewaehlt (ADR 0495, Punkte 2 und
 *   5): dann setzt der Server sie (`antwortDerPosition`).
 * - Eine Kostenart ohne Rueckfrage darf keine tragen: sie wuerde nicht still
 *   verworfen, sondern stuende als Aussage da, die niemand verlangt hat.
 * - „nicht umlagefaehig“ und ein Schluessel, der auf die Mieter verteilt,
 *   widersprechen sich (Punkt 4). Ein leerer Schluessel daneben ist kein
 *   Widerspruch; den setzt der Server (`schluesselZurAntwort`).
 */
export function klaerungsmaengel(
  p: { kostenart_code: string; umlageschluessel?: Umlageschluessel | null; klaerung_antwort?: unknown },
  nr: string,
  /** Die Kostenarten, deren Rueckfrage an diesem Beleg entfaellt (`rueckfrageErlassen`). */
  erlassen: readonly string[] = [],
): string[] {
  return klaerungsmaengelMitKennung(p, nr, erlassen).map((m) => m.satz);
}

/**
 * Dieselben Maengel als `Mangel`, ohne Feld; das setzt, wer sie meldet. Die
 * fehlende Antwort traegt die Kennung `umlegen_unbeantwortet` (Regel 10,
 * ADR 0334; #1724) und nennt keine Position, weil sie an der Frage steht.
 * Die uebrigen sind noch freie Saetze.
 */
export function klaerungsmaengelMitKennung(
  p: { kostenart_code: string; umlageschluessel?: Umlageschluessel | null; klaerung_antwort?: unknown },
  nr: string,
  erlassen: readonly string[] = [],
): Mangel[] {
  const eintrag = kostenart(p.kostenart_code);
  if (!eintrag) return [];
  const antwort = antwortAus(p.klaerung_antwort);
  if (antwort === undefined) {
    return [freierMangel(`${nr}: „${String(p.klaerung_antwort)}“ ist keine Antwort auf die Rückfrage. `
      + 'Möglich sind „umlagefähig“ und „nicht umlagefähig“.')];
  }
  if (eintrag.umlagefaehigkeit !== 'klaerung_erforderlich') {
    return antwort === null ? [] : [freierMangel(
      `${nr}: zu „${eintrag.bezeichnung}“ gibt es keine Rückfrage zur Umlagefähigkeit. `
        + 'Eine Antwort ist hier nicht vorgesehen.',
    )];
  }
  if (antwort === null) {
    if (p.umlageschluessel === 'nicht_umlagefaehig' || erlassen.includes(p.kostenart_code)) return [];
    return [mangel('umlegen_unbeantwortet', { kostenart: eintrag.bezeichnung })];
  }
  const schluessel = p.umlageschluessel ?? null;
  if (antwort === 'nicht_umlagefaehig' && schluessel !== null && (schluessel as string) !== ''
    && schluessel !== 'nicht_umlagefaehig') {
    return [freierMangel(`${nr}: die Antwort lautet „nicht umlagefähig“, der Verteilerschlüssel verteilt `
      + 'die Kosten aber auf die Mieter. Beides zugleich geht nicht.')];
  }
  if (antwort === 'umlagefaehig' && schluessel === 'nicht_umlagefaehig') {
    return [freierMangel(`${nr}: die Antwort lautet „umlagefähig“, der Verteilerschlüssel ist aber `
      + '„nicht umlagefähig“. Beides zugleich geht nicht.')];
  }
  return [];
}

/**
 * Die Antwort, die an der Position gespeichert wird (ADR 0495, Punkte 2 und
 * 5). Die mitgeschickte, sonst bei einer Kostenart mit Rueckfrage die, die
 * der Server selbst setzt: „nicht umlagefaehig“ neben dem gleichnamigen
 * Schluessel, „umlagefaehig“ bei einer selbst gewaehlten Kostenart aus
 * `erlassen`. Sonst keine. Nur nach `klaerungsmaengel()` aufzurufen.
 */
export function antwortDerPosition(
  p: { kostenart_code: string | null; umlageschluessel?: Umlageschluessel | null; klaerung_antwort?: unknown },
  erlassen: readonly string[] = [],
): Klaerungsantwort | null {
  if (!p.kostenart_code) return null;
  const antwort = antwortAus(p.klaerung_antwort) ?? null;
  if (antwort !== null || !hatRueckfrage(p.kostenart_code)) return antwort;
  if (p.umlageschluessel === 'nicht_umlagefaehig') return 'nicht_umlagefaehig';
  return erlassen.includes(p.kostenart_code) ? 'umlagefaehig' : null;
}

/**
 * Der Schluessel, der mit der Antwort gespeichert wird: „nicht umlagefaehig“
 * ist der Schluessel `nicht_umlagefaehig`, auch wenn keiner mitkam (ADR 0317,
 * Punkt 4). Sonst der mitgeschickte, auch null (ADR 0254). Nur nach
 * `klaerungsmaengel()` aufzurufen: einen Widerspruch loest diese Funktion
 * nicht auf, sie setzt sich durch.
 */
export function schluesselZurAntwort(
  schluessel: Umlageschluessel | null,
  antwort: Klaerungsantwort | null,
): Umlageschluessel | null {
  return antwort === 'nicht_umlagefaehig' ? 'nicht_umlagefaehig' : schluessel;
}

/**
 * Die Antwort, die ein spaeter gesetzter Schluessel bedeutet (ADR 0317,
 * Punkt 5). Bei einer Kostenart mit Rueckfrage ist der Schluessel, den der
 * Vermieter in der Durchsicht waehlt, seine neue Antwort; bei jeder anderen
 * gibt es keine.
 */
export function antwortZumSchluessel(kostenartCode: string, schluessel: Umlageschluessel): Klaerungsantwort | null {
  if (!hatRueckfrage(kostenartCode)) return null;
  return schluessel === 'nicht_umlagefaehig' ? 'nicht_umlagefaehig' : 'umlagefaehig';
}
