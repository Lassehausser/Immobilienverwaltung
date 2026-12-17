// Wo eine Station steht und wie lange sie noch braucht. ADR 0326, Punkt 3
// und 4; Issue #904.
//
// Rein: aus den Zeitpunkten, zu denen die Blaetter hochgeladen und fertig
// gelesen wurden, folgt eine Spanne in Minuten. Reine Rechnung, kein Modell
// (Regel 3).
//
// **Gemessen wird der Durchsatz dieses Laufs, nicht die Dauer eines Aufrufs.**
// Im Lauf vom 2026-10-08 dauerte ein Aufruf beim Lesedienst im Mittel 6 s;
// 36 Blaetter brauchten bei vier gleichzeitigen Lesern trotzdem 7 Min. 19 s.
// Dazwischen liegen drei Aufrufe je Blatt, Wiederholungen, Pausen und alles
// ausserhalb des Aufrufs. Wie viele Blaetter je Minute tatsaechlich fertig
// werden, enthaelt das alles, auch die Zahl der gleichzeitigen Leser.

import { HOECHSTENS_STATION } from './zusammenfuegen.ts';

/** Wie weit eine Station ist. ADR 0326, Punkt 3. */
export type Stationszustand =
  /** Mindestens ein Blatt ist noch nicht gelesen und nicht endgueltig gescheitert. */
  | 'lesen'
  /** Alle Blaetter sind gelesen oder aufgegeben; zusammengefuegt oder nachgelesen wird noch. */
  | 'zusammenfuegen'
  /** Die Pruefseite darf oeffnen. */
  | 'bereit';

/** Eine Spanne in ganzen Minuten, `von` <= `bis`. */
export type Restzeit = { von_minuten: number; bis_minuten: number };

/** Ein Blatt der Station, so viel wie die Schaetzung braucht. */
export type Restzeitblatt = {
  /** Wann es hochgeladen wurde. */
  hochgeladen: string;
  /**
   * Wann es erledigt war: die erste fertige Lesung, oder der Vermerk, dass
   * die Reihe aufgegeben hat. Null, solange es offen ist.
   */
  erledigt: string | null;
};

/**
 * Wie viele Blaetter des Laufs mindestens fertig sein muessen, bevor eine
 * Zahl genannt wird. Eine volle Runde der gleichzeitigen Leser: vorher misst
 * der Durchsatz nur, wie schnell die ersten zugleich losliefen. Bis dahin
 * "wird geschaetzt" (ADR 0326, Punkt 4).
 *
 * Bis zum 2026-11-11 waren das immer vier, so viele wie `GLEICHZEITIG`. Seit
 * ADR 0489 liest ein Konto so viele zugleich, wie der Takt ihm gibt; die
 * Runde waechst mit (`gleichzeitig` an `restzeit`), und vier bleiben das
 * Wenigste.
 */
export const MINDESTENS_GEMESSEN = 4;

/**
 * Was nach dem letzten Blatt noch kommt: Zusammenfuegen, Nachlesen,
 * Uebernahme. Ein Grundwert und ein Zuschlag je Blatt der Station
 * (ADR 0501). Gemessen vom letzten gelesenen Blatt bis "fertig": 51 s bei
 * 36 Blaettern (Lauf vom 2026-10-08), 141 s bei 128 Fotos (Lauf vom
 * 2026-11-15, #1715). Bis zum 2026-11-16 pauschal 60 s; bei 128 Fotos stand
 * die Anzeige damit fast drei Minuten auf "1 bis 2 Minuten".
 */
export const NACH_DEM_LESEN_GRUND_S = 16;
export const NACH_DEM_LESEN_JE_BLATT_S = 1;

/**
 * Die Sekunden nach dem letzten Blatt fuer eine Station mit so vielen
 * Blaettern (ADR 0501). Eine Station mit mehr als `HOECHSTENS_STATION`
 * Blaettern wird nicht zusammengefuegt: nur der Grundwert.
 */
export function nachDemLesenS(blaetter: number): number {
  return blaetter > HOECHSTENS_STATION
    ? NACH_DEM_LESEN_GRUND_S
    : NACH_DEM_LESEN_GRUND_S + NACH_DEM_LESEN_JE_BLATT_S * blaetter;
}

/**
 * Wie weit zwei Blaetter desselben Laufs hoechstens auseinander fertig
 * werden. Die laengste Pause im Lauf ist die letzte Wiederholung nach 120 s
 * (ADR 0311); was weiter zurueckliegt, gehoert zu einem frueheren Lauf, etwa
 * wenn nach dem Abschicken noch Dateien dazukamen.
 */
export const LAUFPAUSE_S = 10 * 60;

/** Die Spanne um eine Schaetzung: ein Fuenftel darunter, ein Viertel darueber. */
const UNTEN = 0.8;
const OBEN = 1.25;

/** Der Zustand der Station aus ihrem Lesestand. */
export function stationszustand(s: { offen: number; gescheitert: number; wird_gelesen: number; fertig: boolean }): Stationszustand {
  if (s.offen + s.gescheitert + s.wird_gelesen > 0) return 'lesen';
  return s.fertig ? 'bereit' : 'zusammenfuegen';
}

/** Eine Schaetzung in Sekunden als Spanne ganzer Minuten, mindestens eine Minute breit. */
export function alsSpanne(sekunden: number): Restzeit {
  const von = Math.max(1, Math.floor((sekunden * UNTEN) / 60));
  const bis = Math.max(von + 1, Math.ceil((sekunden * OBEN) / 60));
  return { von_minuten: von, bis_minuten: bis };
}

/**
 * Wie lange die Station noch braucht, bis sie bereit ist, oder null.
 *
 * Null heisst: bereit (nichts mehr zu warten), oder noch zu wenig gemessen
 * ("wird geschaetzt"). Welches von beiden, sagt der Zustand.
 *
 * - **Der Lauf** sind die offenen Blaetter und die, die seit seinem Beginn
 *   fertig wurden. Er beginnt mit dem Abschicken, oder mit dem Hochladen,
 *   wenn ein Blatt erst danach kam. Rueckwaerts vom juengsten Ereignis
 *   gehoert dazu, was nicht mehr als `LAUFPAUSE_S` vor dem naechsten fertig
 *   wurde.
 * - **Lesen:** offene Blaetter durch den Durchsatz, dazu `nachDemLesenS`.
 * - **Zusammenfuegen:** sind noch Blaetter nachzulesen, die durch den
 *   Durchsatz, sonst was von `nachDemLesenS` seit dem letzten Blatt
 *   uebrig ist. Ist das aufgebraucht, bleibt "1 bis 2 Minuten": es dauert
 *   laenger als geschaetzt, und die Spanne wird nicht kleiner, als sie sein
 *   kann.
 *
 * `jetzt` in Millisekunden.
 */
export function restzeit(eingabe: {
  zustand: Stationszustand;
  blaetter: readonly Restzeitblatt[];
  /** Wann die Station abgeschickt wurde; null, wenn nicht. */
  abgeschickt: string | null;
  /** Blaetter zusammengefuegter Dokumente, die noch nachzulesen sind. */
  noch_nachzulesen: number;
  jetzt: number;
  /**
   * Wie viele Blaetter dieses Konto gerade zugleich lesen kann (ADR 0489).
   * So viele muessen fertig sein, bevor eine Zahl genannt wird, hoechstens die
   * Haelfte der Blaetter des Laufs, mindestens `MINDESTENS_GEMESSEN`. Ohne
   * Angabe vier.
   */
  gleichzeitig?: number;
  /**
   * Wann der Server diesen Lauf zu lesen begonnen hat, in Millisekunden, wenn
   * er es weiss (ADR 0489). Das Abschicken einer Station zaehlt nur das erste
   * Mal (ADR 0080); wer am naechsten Tag in dieselbe Station hochlaedt,
   * begaenne sonst mit dem ersten Hochladen, und die Zeit des Hochladens
   * zaehlte als Lesen.
   */
  lesebeginn?: number | null;
}): Restzeit | null {
  const { zustand, blaetter, abgeschickt, noch_nachzulesen, jetzt } = eingabe;
  if (zustand === 'bereit' || abgeschickt === null) return null;
  const nachDemLesen = nachDemLesenS(blaetter.length);
  const abgeschicktAm = Math.max(Date.parse(abgeschickt), eingabe.lesebeginn ?? -Infinity);
  if (!Number.isFinite(abgeschicktAm)) return null;

  const offen = blaetter.filter((b) => b.erledigt === null);
  const erledigt = blaetter
    .map((b) => ({ hochgeladen: Date.parse(b.hochgeladen), erledigt: Date.parse(String(b.erledigt)) }))
    .filter((b) => Number.isFinite(b.erledigt) && Number.isFinite(b.hochgeladen))
    .sort((a, b) => b.erledigt - a.erledigt);

  // Der Lauf, rueckwaerts: vom juengsten Ereignis (jetzt, solange gelesen
  // wird, sonst das letzte fertige Blatt), solange keine Pause zu lang ist.
  let zuletzt = offen.length > 0 ? jetzt : (erledigt[0]?.erledigt ?? jetzt);
  const imLauf: typeof erledigt = [];
  for (const b of erledigt) {
    if (zuletzt - b.erledigt > LAUFPAUSE_S * 1000) break;
    imLauf.push(b);
    zuletzt = b.erledigt;
  }
  // Ein offenes Blatt, das lange vor dem Lauf hochgeladen wurde (etwa eines,
  // das gestern liegen blieb und jetzt mitgelesen wird), zieht den Beginn
  // nicht zurueck: sonst rechnete ein Lauf von heute mit dem Abschicken von
  // gestern. Durchsicht vom 2026-10-09.
  const fruehestens = imLauf.length > 0 ? imLauf[imLauf.length - 1].erledigt - LAUFPAUSE_S * 1000 : -Infinity;
  const hochgeladen = [
    ...offen.map((b) => Date.parse(b.hochgeladen)).filter((t) => Number.isFinite(t) && t >= fruehestens),
    ...imLauf.map((b) => b.hochgeladen),
  ];
  const beginn = Math.max(abgeschicktAm, Math.min(...hochgeladen, jetzt));
  // Nur was nach dem Beginn fertig wurde, zaehlt fuer den Durchsatz.
  const gemessen = imLauf.filter((b) => b.erledigt >= beginn);
  const letztes = gemessen[0]?.erledigt ?? null;

  const ende = offen.length > 0 ? jetzt : (letztes ?? jetzt);
  // Eine Runde, hoechstens die Haelfte der Blaetter des Laufs, sonst kaeme bei
  // einem kleinen Stapel nie eine Zahl (Durchsicht vom 2026-11-11).
  const mindestens = Math.max(MINDESTENS_GEMESSEN,
    Math.min(eingabe.gleichzeitig ?? MINDESTENS_GEMESSEN, Math.ceil((gemessen.length + offen.length) / 2)));
  const sekundenJeBlatt = gemessen.length >= mindestens && ende > beginn
    ? (ende - beginn) / 1000 / gemessen.length
    : null;

  if (zustand === 'lesen') {
    if (sekundenJeBlatt === null) return null;
    return alsSpanne(offen.length * sekundenJeBlatt + nachDemLesen);
  }
  // Zusammenfuegen.
  if (noch_nachzulesen > 0 && sekundenJeBlatt !== null) return alsSpanne(noch_nachzulesen * sekundenJeBlatt);
  const seitDemLetzten = letztes === null ? 0 : (jetzt - letztes) / 1000;
  return alsSpanne(Math.max(0, nachDemLesen - seitDemLetzten));
}

/**
 * Das Tempo eines Laufs: Minuten vom Anstoss bis zum letzten fertigen Blatt,
 * und Minuten je zehn Blaetter. ADR 0489, Punkt 6; Soll hoechstens 1,7
 * Minuten je zehn Blaetter (Lasse, 2026-11-10, #1647). Auf zwei Stellen
 * gerundet, fuer das Protokoll. Null ohne Blatt oder ohne Zeit.
 */
export function lesetempo(lauf: { beginn: number; ende: number; blaetter: number }): { minuten: number; minuten_je_10: number } | null {
  if (lauf.blaetter <= 0 || !(lauf.ende >= lauf.beginn)) return null;
  const minuten = (lauf.ende - lauf.beginn) / 60_000;
  return { minuten: Math.round(minuten * 100) / 100, minuten_je_10: Math.round((minuten * 1000) / lauf.blaetter) / 100 };
}
