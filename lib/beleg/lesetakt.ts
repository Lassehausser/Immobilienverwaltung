// Wie viel zugleich gelesen wird, und wann ein Aufruf gehen darf. ADR 0489;
// Issue #1647 und #659.
//
// Rein: keine Uhr, kein Speicher, kein Netz. Wer fragt, gibt die Zeit und den
// Stand mit; die Arbeit mit beidem steht in lib/server/lesetakt.ts. Hier wird
// geplant, nicht gerechnet: kein Betrag, keine Umlage, kein Modell (Regel 3).
//
// Bis zum 2026-11-11 las jede Station eines Kontos hoechstens vier Blaetter
// zugleich (`GLEICHZEITIG` in lib/beleg/lesezustand.ts, ADR 0311, Punkt 2).
// Eine Grenze fuer alle Konten zusammen gab es nicht, und die vier waren nie
// gemessen. Am 2026-11-10 brauchten 128 Fotos 22,5 Minuten vom Abschicken bis
// gelesen; die Grenzen des Anbieters waren dabei nie erreicht (#1647).
//
// Jetzt drei Dinge:
//
// - **Die Grenzen des Anbieters** stehen an einer Stelle
//   (`GRENZEN_DES_ANBIETERS`) und gelten fuer alle Konten zusammen: Seiten der
//   Texterkennung je Minute, Tokens und Anfragen des Textmodells. Ein Aufruf
//   geht erst, wenn er in das Fenster passt (`wannFrei`).
// - **Die Plaetze zum Lesen** (`naechsterPlatz`): ein Blatt, das gelesen wird,
//   haelt seine Datei im Speicher. Wie viele Blaetter und wie viele Bytes
//   zugleich, begrenzt der Server selbst (`GRENZEN_DES_SERVERS`), denn die
//   Grenzen des Anbieters liessen bei Fotos rund dreihundert zugleich zu, und
//   die Maschine bei Fly hat ein Gigabyte fuer alle (fly.toml). Kein Konto
//   bekommt mehr als die Haelfte, solange ein anderes wartet (Lasse,
//   2026-11-11); wartet keines, darf es alles.
// - **Langsamer werden nach einer Absage** (429): die Zahl der Plaetze halbiert
//   sich und waechst danach wieder um einen je gelungenem Aufruf
//   (`nachAbsage`, `nachErfolg`).

/**
 * Die Grenzen des Anbieters, fuer alle Konten zusammen. Lasse aus der Konsole
 * des Anbieters am 2026-11-10 (#1647). Aendert sich der Tarif, aendert sich
 * nur diese Stelle.
 */
export const GRENZEN_DES_ANBIETERS = {
  /** Texterkennung (`MODELL` in lib/server/modell.ts): Seiten je Minute. */
  ocr_seiten_je_minute: 1250,
  /** Textmodell `mistral-medium-latest` (`TEXTMODELL`): Tokens je Minute, Frage und Antwort zusammen. */
  text_tokens_je_minute: 500_000,
  /** Textmodell: Anfragen je Sekunde. */
  text_anfragen_je_sekunde: 16.67,
  /**
   * Eine Datei hoechstens, in Bytes (100 MB). Erreicht wird sie nie: der
   * Upload nimmt hoechstens 25 MiB an (`HOECHSTGROESSE` in
   * lib/server/belege.ts), als Text verschickt rund 33 MiB. Sie steht hier,
   * damit eine hoehere Uploadgrenze an ihr gemessen wird
   * (lib/beleg/__tests__/lesetakt.test.ts).
   */
  datei_hoechstens_bytes: 100_000_000,
} as const;

/**
 * Was dieser Server selbst zugleich traegt, fuer alle Konten zusammen.
 * Gesetzt, nicht gemessen (ADR 0489, Offene Punkte).
 *
 * Ein Blatt beim Lesen haelt seine Datei im Speicher und waehrend des Aufrufs
 * dazu ihre Textform, zusammen rund das Vierfache der Datei. 48 MiB Dateien
 * sind damit rund 200 MB, neben dem Rest der Anwendung und der einen
 * Umwandlung der Anzeigefassung zur Zeit (ADR 0464). Bei den Fotos vom
 * 2026-11-10 (Mitte 2,8 MB) sind das 17 Blaetter zugleich; bei kleinen PDFs
 * haelt die Zahl der Blaetter.
 */
export const GRENZEN_DES_SERVERS = {
  /** Blaetter, die zugleich gelesen werden. */
  blaetter_zugleich: 32,
  /** Bytes der Dateien, die zugleich gelesen werden. */
  bytes_zugleich: 48 * 1024 * 1024,
} as const;

/** Wofuer ein Aufruf zaehlt: die Texterkennung in Seiten, das Textmodell in Tokens. */
export type Aufrufart = 'ocr' | 'text';

/** Ein Eintrag in einem Fenster: wann, und wie viel. */
export type Eintrag = { am: number; menge: number };

/**
 * Wann `menge` in ein Fenster der Laenge `spanneMs` passt, ohne dass die
 * Summe darin `grenze` uebersteigt: `jetzt`, wenn sie passt, sonst der
 * frueheste Zeitpunkt, zu dem genug alte Eintraege herausgefallen sind.
 *
 * Ein leeres Fenster nimmt jede Menge, auch eine ueber der Grenze: sonst
 * kaeme ein einzelner grosser Aufruf nie dran. `eintraege` in beliebiger
 * Reihenfolge; was aelter als die Spanne ist, zaehlt nicht.
 */
export function wannFrei(
  eintraege: readonly Eintrag[],
  menge: number,
  grenze: number,
  spanneMs: number,
  jetzt: number,
): number {
  const imFenster = eintraege.filter((e) => e.am > jetzt - spanneMs).sort((a, b) => a.am - b.am);
  let summe = imFenster.reduce((s, e) => s + e.menge, 0);
  if (imFenster.length === 0 || summe + menge <= grenze) return jetzt;
  for (const e of imFenster) {
    summe -= e.menge;
    if (summe <= 0 || summe + menge <= grenze) return e.am + spanneMs;
  }
  return imFenster[imFenster.length - 1].am + spanneMs;
}

/** Wie viel ein Konto oder alle zusammen gerade belegen. */
export type Belegt = { blaetter: number; bytes: number };

/** Wie viel zugleich gehen darf. */
export type Kapazitaet = { blaetter: number; bytes: number };

/** Ein Wunsch nach einem Platz: welches Konto, wie gross die Datei, und als wievielter er kam. */
export type Wunsch = { nr: number; konto: string; bytes: number };

const LEER: Belegt = { blaetter: 0, bytes: 0 };

/**
 * Wie viel ein Konto zugleich haben darf. Alles, solange kein anderes Konto
 * wartet; sonst die Haelfte, mindestens ein Blatt (Lasse, 2026-11-11).
 */
export function grenzeDesKontos(kapazitaet: Kapazitaet, andereWarten: boolean): Kapazitaet {
  if (!andereWarten) return kapazitaet;
  return { blaetter: Math.max(1, Math.floor(kapazitaet.blaetter / 2)), bytes: kapazitaet.bytes / 2 };
}

/** Ob `plus` zu `belegt` noch unter `grenze` passt. Wer nichts belegt, bekommt ein Blatt, auch ein grosses. */
function passt(belegt: Belegt, bytes: number, grenze: Kapazitaet): boolean {
  if (belegt.blaetter + 1 > grenze.blaetter) return false;
  return belegt.blaetter === 0 || belegt.bytes + bytes <= grenze.bytes;
}

/**
 * Welcher Wunsch als naechster einen Platz bekommt, oder null.
 *
 * 1. In Frage kommt ein Wunsch, dessen Konto unter seiner Grenze bliebe
 *    (`grenzeDesKontos`): die Haelfte, wenn ein Wunsch eines anderen Kontos
 *    wartet.
 * 2. Davon das Konto, das am wenigsten belegt, und bei gleich vielen der
 *    aelteste Wunsch.
 * 3. Passt er nicht mehr unter die Kapazitaet aller zusammen, bekommt keiner
 *    einen Platz, bis einer frei wird. Sonst ueberholten kleine Dateien eine
 *    grosse immer wieder, und sie kaeme nie dran.
 *
 * Ein Konto, das schon mehr als die Haelfte belegt, behaelt seine Plaetze;
 * es bekommt nur keinen neuen, solange ein anderes wartet.
 */
export function naechsterPlatz(
  wuensche: readonly Wunsch[],
  belegt: ReadonlyMap<string, Belegt>,
  kapazitaet: Kapazitaet,
): Wunsch | null {
  // Wartet mehr als ein Konto, wartet fuer jedes ein anderes.
  const andereWarten = new Set(wuensche.map((w) => w.konto)).size > 1;
  const grenze = grenzeDesKontos(kapazitaet, andereWarten);
  const kandidaten = wuensche.filter((w) => passt(belegt.get(w.konto) ?? LEER, w.bytes, grenze));
  if (kandidaten.length === 0) return null;
  const gewaehlt = [...kandidaten].sort((a, b) => ((belegt.get(a.konto) ?? LEER).blaetter
    - (belegt.get(b.konto) ?? LEER).blaetter) || a.nr - b.nr)[0];
  const alle = [...belegt.values()].reduce((s, b) => ({ blaetter: s.blaetter + b.blaetter, bytes: s.bytes + b.bytes }), LEER);
  return passt(alle, gewaehlt.bytes, kapazitaet) ? gewaehlt : null;
}

/**
 * Die Drossel: wie viele Blaetter gerade zugleich gelesen werden duerfen,
 * hoechstens `GRENZEN_DES_SERVERS.blaetter_zugleich`, und wann zuletzt
 * gedrosselt wurde.
 */
export type Drossel = { blaetter: number; gedrosselt_am: number | null };

/**
 * Wie lange nach einer Halbierung eine weitere Absage nicht noch einmal
 * halbiert. Laufen zwanzig Aufrufe zugleich in die Grenze, sind das zwanzig
 * Absagen binnen Sekunden fuer dieselbe Ursache. Gesetzt, nicht gemessen.
 */
export const HALBIEREN_HOECHSTENS_ALLE_MS = 10_000;

/** Wie lange nach der letzten Absage die Zahl nicht wieder waechst. Gesetzt, nicht gemessen. */
export const WACHSEN_FRUEHESTENS_NACH_MS = 30_000;

/** Die Drossel nach einer Absage wegen der Grenze: die Haelfte, mindestens ein Blatt. */
export function nachAbsage(d: Drossel, jetzt: number): Drossel {
  if (d.gedrosselt_am !== null && jetzt - d.gedrosselt_am < HALBIEREN_HOECHSTENS_ALLE_MS) return d;
  return { blaetter: Math.max(1, Math.floor(d.blaetter / 2)), gedrosselt_am: jetzt };
}

/** Die Drossel nach einem gelungenen Aufruf: ein Blatt mehr, bis `hoechstens`, nicht gleich nach einer Absage. */
export function nachErfolg(d: Drossel, hoechstens: number, jetzt: number): Drossel {
  if (d.blaetter >= hoechstens) return d;
  if (d.gedrosselt_am !== null && jetzt - d.gedrosselt_am < WACHSEN_FRUEHESTENS_NACH_MS) return d;
  return { ...d, blaetter: d.blaetter + 1 };
}

/**
 * Wie viele Tokens ein Aufruf des Textmodells vorab belegt: die Zeichen von
 * Anweisung, Nachricht und Antwortform durch drei, dazu 1.500 fuer die
 * Antwort (am 2026-11-10 hoechstens 284 bei der Art und 1.470 beim
 * Zusammenfuegen). Drei Zeichen je Token liegt eher unter dem, was deutscher
 * Text braucht; die Schaetzung ist also eher zu gross. Nach dem Aufruf gilt,
 * was der Anbieter meldet (`nachDemAufruf` in lib/server/lesetakt.ts).
 */
export function tokenschaetzung(zeichen: number): number {
  return Math.ceil(zeichen / 3) + 1500;
}
