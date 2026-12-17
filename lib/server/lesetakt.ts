// Der Takt des Lesens fuer diesen Server-Prozess, ueber alle Konten. ADR 0489;
// Issue #1647 und #659.
//
// Zwei Tore, beide mit der Planung aus lib/beleg/lesetakt.ts:
//
// - **Plaetze** (`nimmPlatz`): wer ein Blatt liest, haelt einen Platz, solange
//   die Datei im Speicher liegt, also fuer einen Versuch. Lib/server/lesen.ts
//   nimmt ihn vor jedem Versuch und gibt ihn danach zurueck; zwischen zwei
//   Versuchen (30, 60, 120 Sekunden, ADR 0311) haelt das Blatt keinen.
// - **Aufrufe** (`vorDemAufruf`): jeder Aufruf beim Anbieter wartet, bis er in
//   die Grenzen passt, Seiten je Minute bei der Texterkennung, Tokens je
//   Minute und Anfragen je Sekunde beim Textmodell. Lib/server/modell.ts
//   fragt vor jedem Versuch eines Aufrufs.
//
// Sagt der Anbieter 429, halbiert sich die Zahl der Plaetze, und neue Aufrufe
// dieser Art warten, bis er wieder annimmt (`grenzeErreicht`).
//
// **Ein Takt je Prozess, im Speicher.** Das traegt, solange die Anwendung als
// eine Maschine laeuft (fly.toml, ADR 0439), wie das Lesen je Station
// (lib/server/lesen.ts). Laufen mehrere Prozesse, zaehlt jeder fuer sich, und
// die Grenze des Anbieters kann ueberschritten werden; dann faengt die Absage
// sie auf (ADR 0489, Offene Punkte). Die Messskripte unter scripts/ rufen den
// Anbieter am Takt vorbei.

import {
  GRENZEN_DES_ANBIETERS, GRENZEN_DES_SERVERS, grenzeDesKontos, nachAbsage, nachErfolg, naechsterPlatz, wannFrei,
  type Aufrufart, type Belegt, type Drossel, type Eintrag, type Wunsch,
} from '../beleg/lesetakt.ts';

/** Zeit und Warten, fuer die Faelle austauschbar. */
export type Taktuhr = { jetzt: () => number; schlafe: (ms: number) => Promise<void> };

const ECHTE_UHR: Taktuhr = {
  jetzt: () => Date.now(),
  schlafe: (ms) => new Promise((fertig) => { setTimeout(fertig, ms); }),
};

/** Ein gehaltener Platz. `gib` gibt ihn zurueck; ein zweites `gib` tut nichts. */
export type Platz = { konto: string; bytes: number; gib: () => void };

/** Was ein Aufruf vorab belegt hat; nach dem Aufruf wird es auf den wahren Verbrauch gesetzt. */
export type Vormerkung = { art: Aufrufart; eintrag: Eintrag };

/** Wie lange neue Aufrufe nach einer Absage ohne `Retry-After` warten. Wie die erste Pause in `wartezeit`. */
export const PAUSE_NACH_ABSAGE_MS = 2_000;

/**
 * Nach so langer Zeit gibt der Takt einen Platz von selbst zurueck, mit einem
 * Eintrag im Serverprotokoll: ein Versuch, der an Download oder Datenbank
 * haengt, soll keinen Platz fuer immer halten (Durchsicht vom 2026-11-11).
 * Laenger als ein Versuch dauern kann (Messdienstabrechnung 240 s, ADR 0361,
 * dazu Einordnung und Art), und als ein Anstoss des Nachlesens mit bis zu
 * drei Blaettern zu je 120 s.
 */
export const PLATZ_HOECHSTENS_MS = 10 * 60_000;

/** Laenger wartet niemand auf eine Absage hin, auch wenn der Anbieter mehr verlangt. */
const PAUSE_HOECHSTENS_MS = 60_000;

const MINUTE = 60_000;
const SEKUNDE = 1_000;

/** Ein Wunsch in der Schlange, mit dem Versprechen, das ihn erfuellt. */
type Wartend = Wunsch & { erfuelle: (platz: Platz) => void };

export class Lesetakt {
  private uhr: Taktuhr;
  private naechsteNr = 0;
  private schlange: Wartend[] = [];
  private belegt = new Map<string, Belegt>();
  private drossel: Drossel = { blaetter: GRENZEN_DES_SERVERS.blaetter_zugleich, gedrosselt_am: null };
  private fenster: Record<'ocr' | 'text' | 'anfragen', Eintrag[]> = { ocr: [], text: [], anfragen: [] };
  private sperreBis: Record<Aufrufart, number> = { ocr: 0, text: 0 };
  private laufbeginn = new Map<string, number>();
  private readonly grenzen: { blaetter_zugleich: number; bytes_zugleich: number };

  constructor(uhr: Taktuhr = ECHTE_UHR, grenzen: { blaetter_zugleich: number; bytes_zugleich: number } = GRENZEN_DES_SERVERS) {
    this.uhr = uhr;
    this.grenzen = grenzen;
    this.drossel = { blaetter: grenzen.blaetter_zugleich, gedrosselt_am: null };
  }

  // --- Plaetze ---------------------------------------------------------------

  /** Die Kapazitaet jetzt: so viele Blaetter, wie die Drossel erlaubt, und die Bytes des Servers. */
  private kapazitaet() {
    return { blaetter: Math.max(1, Math.floor(this.drossel.blaetter)), bytes: this.grenzen.bytes_zugleich };
  }

  /**
   * Ein Platz zum Lesen fuer `konto`, fuer eine Datei von `bytes`. Kehrt
   * zurueck, sobald er frei ist; wer nie `gib` ruft, haelt ihn fuer immer.
   */
  nimmPlatz(konto: string, bytes: number): Promise<Platz> {
    return new Promise((erfuelle) => {
      this.schlange.push({ nr: this.naechsteNr++, konto, bytes: Math.max(0, bytes), erfuelle });
      this.teileZu();
    });
  }

  private teileZu(): void {
    for (;;) {
      const w = naechsterPlatz(this.schlange, this.belegt, this.kapazitaet());
      if (w === null) return;
      this.schlange = this.schlange.filter((s) => s.nr !== w.nr);
      const vorher = this.belegt.get(w.konto) ?? { blaetter: 0, bytes: 0 };
      this.belegt.set(w.konto, { blaetter: vorher.blaetter + 1, bytes: vorher.bytes + w.bytes });
      let gegeben = false;
      const gib = () => {
        if (gegeben) return;
        gegeben = true;
        loeseWecker();
        const jetzt = this.belegt.get(w.konto) ?? { blaetter: 1, bytes: w.bytes };
        const rest = { blaetter: jetzt.blaetter - 1, bytes: jetzt.bytes - w.bytes };
        if (rest.blaetter <= 0) this.belegt.delete(w.konto);
        else this.belegt.set(w.konto, rest);
        this.teileZu();
      };
      const loeseWecker = this.wecker(PLATZ_HOECHSTENS_MS, () => {
        if (gegeben) return;
        console.error('Lesetakt: Platz von selbst zurückgegeben', { nach_ms: PLATZ_HOECHSTENS_MS, benutzer: w.konto });
        gib();
      });
      (w as Wartend).erfuelle({ konto: w.konto, bytes: w.bytes, gib });
    }
  }

  /**
   * Ein Wecker nach `ms`. Mit der echten Uhr ein Zeitgeber, der den Prozess
   * nicht am Leben haelt; mit der Uhr der Faelle ihr `schlafe`. Zurueck kommt,
   * was ihn loest.
   */
  private wecker(ms: number, f: () => void): () => void {
    if (this.uhr !== ECHTE_UHR) {
      void this.uhr.schlafe(ms).then(f);
      return () => undefined;
    }
    const zeitgeber = setTimeout(f, ms);
    zeitgeber.unref?.();
    return () => clearTimeout(zeitgeber);
  }


  /**
   * Wie viele Blaetter `konto` jetzt zugleich lesen kann: alle Plaetze, oder
   * die Haelfte, wenn ein anderes Konto liest oder wartet; mit
   * `bytesJeBlatt` hoechstens so viele, wie in die Bytes passen. Fuer die
   * Restzeit (lib/beleg/restzeit.ts, `MINDESTENS_GEMESSEN`).
   */
  gleichzeitigFuer(konto: string, bytesJeBlatt: number | null = null): number {
    const andere = this.schlange.some((w) => w.konto !== konto) || [...this.belegt.keys()].some((k) => k !== konto);
    const grenze = grenzeDesKontos(this.kapazitaet(), andere);
    // Grosse Dateien lesen weniger zugleich, als Plaetze da sind (die Bytes).
    if (bytesJeBlatt === null || !(bytesJeBlatt > 0)) return grenze.blaetter;
    return Math.max(1, Math.min(grenze.blaetter, Math.floor(grenze.bytes / bytesJeBlatt)));
  }

  /** Was gerade belegt ist und wartet. Fuer die Faelle und das Protokoll. */
  stand(): { belegt: number; wartend: number; drossel: number } {
    const belegt = [...this.belegt.values()].reduce((s, b) => s + b.blaetter, 0);
    return { belegt, wartend: this.schlange.length, drossel: Math.floor(this.drossel.blaetter) };
  }

  // --- Aufrufe ---------------------------------------------------------------

  /**
   * Wartet, bis ein Aufruf dieser Art mit `menge` Seiten oder Tokens in die
   * Grenzen des Anbieters passt, und belegt sie. Passt er sofort, wartet er
   * nicht, auch nicht einen Takt der Uhr.
   */
  async vorDemAufruf(art: Aufrufart, menge: number): Promise<Vormerkung> {
    for (;;) {
      const jetzt = this.uhr.jetzt();
      this.raeumeFenster(jetzt);
      const ab = Math.max(this.sperreBis[art], ...(art === 'ocr'
        ? [wannFrei(this.fenster.ocr, menge, GRENZEN_DES_ANBIETERS.ocr_seiten_je_minute, MINUTE, jetzt)]
        : [
          wannFrei(this.fenster.text, menge, GRENZEN_DES_ANBIETERS.text_tokens_je_minute, MINUTE, jetzt),
          wannFrei(this.fenster.anfragen, 1, GRENZEN_DES_ANBIETERS.text_anfragen_je_sekunde, SEKUNDE, jetzt),
        ]));
      if (ab <= jetzt) {
        const eintrag = { am: jetzt, menge };
        this.fenster[art].push(eintrag);
        if (art === 'text') this.fenster.anfragen.push({ am: jetzt, menge: 1 });
        return { art, eintrag };
      }
      await this.uhr.schlafe(ab - jetzt);
    }
  }

  /** Nach dem Aufruf: was der Anbieter wirklich berechnet hat, statt der Schaetzung. Null laesst sie stehen. */
  nachDemAufruf(v: Vormerkung, verbraucht: number | null): void {
    if (verbraucht !== null && Number.isFinite(verbraucht) && verbraucht >= 0) v.eintrag.menge = verbraucht;
  }

  /** Ein Aufruf ist gelungen: die Drossel darf wieder wachsen. */
  gelungen(): void {
    this.drossel = nachErfolg(this.drossel, this.grenzen.blaetter_zugleich, this.uhr.jetzt());
    this.teileZu();
  }

  /**
   * Der Anbieter hat mit 429 abgesagt: weniger Plaetze, und neue Aufrufe
   * dieser Art warten `wartenMs` (aus `Retry-After`, sonst
   * `PAUSE_NACH_ABSAGE_MS`, hoechstens eine Minute).
   */
  grenzeErreicht(art: Aufrufart, wartenMs: number | null): void {
    const jetzt = this.uhr.jetzt();
    const pause = Math.min(PAUSE_HOECHSTENS_MS, Math.max(0, wartenMs ?? PAUSE_NACH_ABSAGE_MS));
    this.sperreBis[art] = Math.max(this.sperreBis[art], jetzt + pause);
    this.drossel = nachAbsage(this.drossel, jetzt);
  }

  private raeumeFenster(jetzt: number): void {
    this.fenster.ocr = this.fenster.ocr.filter((e) => e.am > jetzt - MINUTE);
    this.fenster.text = this.fenster.text.filter((e) => e.am > jetzt - MINUTE);
    this.fenster.anfragen = this.fenster.anfragen.filter((e) => e.am > jetzt - SEKUNDE);
  }

  // --- Der Beginn eines Laufs --------------------------------------------------

  /** Wann der Server das Lesen einer Station dieses Kontos zuletzt begonnen hat. Fuer die Restzeit. */
  merkeLaufbeginn(konto: string, stufe: string, am: number): void {
    this.laufbeginn.set(`${konto}:${stufe}`, am);
  }

  laufbeginnVon(konto: string, stufe: string): number | null {
    return this.laufbeginn.get(`${konto}:${stufe}`) ?? null;
  }
}

/** Der Takt dieses Prozesses. */
export let lesetakt = new Lesetakt();

/** Nur fuer die Faelle: ein frischer Takt, mit eigener Uhr oder der echten, und eigenen Grenzen des Servers. */
export function stelleLesetakt(uhr?: Taktuhr, grenzen?: { blaetter_zugleich: number; bytes_zugleich: number }): Lesetakt {
  lesetakt = new Lesetakt(uhr, grenzen);
  return lesetakt;
}
