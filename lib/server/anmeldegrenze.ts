// Die Anmeldegrenze je Absender und je Adresse. ADR 0452, Punkte 1 bis 3;
// Issue #699.
//
// Warum es sie braucht: alle Anmeldungen gehen vom eigenen Server zu Supabase,
// und Supabase zaehlt seine Grenze je Absender (`sign_in_sign_ups` in
// supabase/config.toml, dreissig in fuenf Minuten). Fuer den Dienst sind alle
// Vermieter derselbe Absender. Dreissig falsche Versuche, von wem auch immer,
// sperrten bis hierher jeden aus. Diese Grenze sitzt davor und zaehlt je
// Mensch, nicht je Server.
//
// Gezaehlt werden nur falsche Anmeldungen. Eine richtige setzt die Zaehlung
// der Adresse zurueck, nicht die des Absenders: wer selbst ein Konto hat,
// soll mit dessen Anmeldung nicht die Zaehlung fuer fremde Versuche loeschen.
//
// Im Speicher des Servers. Das genuegt, solange eine Maschine laeuft
// (ADR 0439); ein Neustart setzt alles zurueck (ADR 0452, Folgen).

/** Fuenf falsche Anmeldungen je Absender in fuenfzehn Minuten (Punkt 1). */
export const JE_ABSENDER = 5;
/** Zehn falsche Anmeldungen je Adresse in fuenfzehn Minuten (Punkt 2). */
export const JE_ADRESSE = 10;
export const FENSTER_MS = 15 * 60 * 1000;

/** So viele Schluessel haelt die Zaehlung hoechstens, damit sie nicht waechst. */
const HOECHSTENS_SCHLUESSEL = 10_000;

export type Anmeldegrenze = {
  /** Ab wann wieder angenommen wird, in Millisekunden seit 1970, oder null. */
  gesperrtBis(absender: string, adresse: string, jetzt: number): number | null;
  vermerkeFehlschlag(absender: string, adresse: string, jetzt: number): void;
  vermerkeErfolg(adresse: string): void;
};

export function neueAnmeldegrenze(): Anmeldegrenze {
  const fehl = new Map<string, number[]>();

  function frisch(schluessel: string, jetzt: number): number[] {
    const zeiten = (fehl.get(schluessel) ?? []).filter((t) => jetzt - t < FENSTER_MS);
    if (zeiten.length === 0) fehl.delete(schluessel);
    else fehl.set(schluessel, zeiten);
    return zeiten;
  }

  /** Wann der aelteste Versuch aus dem Fenster faellt, wenn die Grenze erreicht ist. */
  function bis(zeiten: number[], grenze: number): number | null {
    return zeiten.length >= grenze ? zeiten[zeiten.length - grenze] + FENSTER_MS : null;
  }

  return {
    gesperrtBis(absender, adresse, jetzt) {
      const a = bis(frisch(`absender:${absender}`, jetzt), JE_ABSENDER);
      const b = bis(frisch(`adresse:${adresse}`, jetzt), JE_ADRESSE);
      if (a === null && b === null) return null;
      return Math.max(a ?? 0, b ?? 0);
    },
    vermerkeFehlschlag(absender, adresse, jetzt) {
      if (fehl.size >= HOECHSTENS_SCHLUESSEL) {
        for (const schluessel of [...fehl.keys()]) frisch(schluessel, jetzt);
        // Bis zum 2026-11-04 leerte hier `fehl.clear()` die ganze Zaehlung:
        // wer mit vielen wechselnden Absendern kam, hob damit jede Sperre auf,
        // auch die einer Adresse (#699, Durchsicht, Befund 7). Jetzt fallen
        // zuerst die aeltesten Absender weg, ein Zehntel; die Zaehlung je
        // Adresse bleibt, solange sonst etwas wegfallen kann.
        if (fehl.size >= HOECHSTENS_SCHLUESSEL) {
          const weg = Math.ceil(HOECHSTENS_SCHLUESSEL / 10);
          const absender = [...fehl.keys()].filter((s) => s.startsWith('absender:'));
          const reihe = absender.length >= weg ? absender : [...absender, ...[...fehl.keys()].filter((s) => !s.startsWith('absender:'))];
          for (const schluessel of reihe.slice(0, weg)) fehl.delete(schluessel);
        }
      }
      for (const schluessel of [`absender:${absender}`, `adresse:${adresse}`]) {
        fehl.set(schluessel, [...frisch(schluessel, jetzt), jetzt]);
      }
    },
    vermerkeErfolg(adresse) {
      fehl.delete(`adresse:${adresse}`);
    },
  };
}

/** Die eine Zaehlung dieses Servers. */
export const ANMELDEGRENZE = neueAnmeldegrenze();

/**
 * Wer die Anfrage geschickt hat.
 *
 * Auf Fly setzt der Zugang `Fly-Client-IP` selbst und ueberschreibt, was der
 * Browser dort mitschickt. Ausserhalb von Fly gibt es die Kopfzeile nicht,
 * und am eigenen Rechner gibt es ohnehin nur einen Absender. `X-Forwarded-For`
 * wird bewusst nicht gelesen: das kann jeder Browser selbst setzen.
 */
export function absenderDer(anfrage: Request): string {
  return anfrage.headers.get('fly-client-ip')?.trim() || 'lokal';
}

/** Volle Minuten bis `bis`, mindestens eine. */
export function minutenBis(bis: number, jetzt: number): number {
  return Math.max(1, Math.ceil((bis - jetzt) / 60_000));
}
