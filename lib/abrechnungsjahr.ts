// Der Beginn des Abrechnungsjahres eines Hauses, aus seinen eigenen
// Abrechnungen. ADR 0335, Punkt 1, Issue #919.
//
// Gelesen wird der Abrechnungszeitraum jeder Abrechnung, nie der
// Nutzungszeitraum eines Mieters. Reine Funktionen, kein Netz, keine
// Datenbank.

export type Abrechnungszeitraum = { von: string; bis: string };

export type Abrechnungsjahrbefund =
  /** Der Beginn, und aus welcher Abrechnung er stammt. */
  | { art: 'beginn'; monat: number; tag: number; aus: Abrechnungszeitraum }
  /** Zwei volle Abrechnungen ueberschneiden sich mit verschiedenem Beginn. */
  | { art: 'widerspruch'; zeitraeume: [Abrechnungszeitraum, Abrechnungszeitraum] }
  /** Keine Abrechnung mit brauchbarem Zeitraum. */
  | { art: 'keiner' };

const DATUM = /^(\d{4})-(\d{2})-(\d{2})$/;

function tag(iso: string): Date | null {
  const m = DATUM.exec(iso);
  if (!m) return null;
  const [j, mo, t] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const d = new Date(Date.UTC(j, mo - 1, t));
  // 2025-02-30 besteht das Muster und ist trotzdem kein Tag.
  return d.getUTCFullYear() === j && d.getUTCMonth() === mo - 1 && d.getUTCDate() === t ? d : null;
}

function iso(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/**
 * Ob ein Zeitraum genau zwoelf Monate umfasst: er endet am Tag vor demselben
 * Kalendertag ein Jahr spaeter. Vom 01.03.2024 bis 28.02.2025 ist voll, vom
 * 01.03.2023 bis 29.02.2024 auch.
 */
export function vollesJahr(z: Abrechnungszeitraum): boolean {
  const von = tag(z.von);
  const bis = tag(z.bis);
  if (von === null || bis === null) return false;
  const ende = new Date(Date.UTC(von.getUTCFullYear() + 1, von.getUTCMonth(), von.getUTCDate()));
  ende.setUTCDate(ende.getUTCDate() - 1);
  return iso(ende) === iso(bis);
}

/** Monat und Tag eines Beginns. Ein 29. Februar wird der 1. Maerz. */
function beginnAus(d: Date): { monat: number; tag: number } {
  const monat = d.getUTCMonth() + 1;
  const t = d.getUTCDate();
  return monat === 2 && t === 29 ? { monat: 3, tag: 1 } : { monat, tag: t };
}

function ueberschneiden(a: Abrechnungszeitraum, b: Abrechnungszeitraum): boolean {
  return a.von <= b.bis && b.von <= a.bis;
}

/**
 * Der Beginn des Abrechnungsjahres aus den Abrechnungen eines Hauses.
 *
 * - Volle Abrechnungen zaehlen: ihr erster Tag ist der Beginn.
 * - Die juengste gilt, gemessen am spaetesten Ende. Beginnen volle an
 *   verschiedenen Tagen, ohne sich zu ueberschneiden, hat das Haus sein
 *   Abrechnungsjahr gewechselt.
 * - Ueberschneiden sich zwei volle mit verschiedenem Beginn, kann nicht beides
 *   stimmen: `widerspruch`.
 * - Eine kuerzere zaehlt nur ohne volle, und mit ihrem Ende: der Tag danach
 *   ist der Beginn. Ein Rumpfjahr nach dem Kauf endet am gewohnten Tag.
 */
export function abrechnungsjahrAus(zeitraeume: readonly Abrechnungszeitraum[]): Abrechnungsjahrbefund {
  const brauchbar = zeitraeume.filter((z) => {
    const von = tag(z.von);
    const bis = tag(z.bis);
    return von !== null && bis !== null && z.von <= z.bis;
  });
  if (brauchbar.length === 0) return { art: 'keiner' };

  const volle = brauchbar.filter(vollesJahr);
  const nachEnde = (a: Abrechnungszeitraum, b: Abrechnungszeitraum) =>
    b.bis.localeCompare(a.bis) || b.von.localeCompare(a.von);

  if (volle.length > 0) {
    const sortiert = [...volle].sort(nachEnde);
    for (let i = 0; i < sortiert.length; i++) {
      for (let k = i + 1; k < sortiert.length; k++) {
        const a = sortiert[i];
        const b = sortiert[k];
        if (a.von.slice(5) !== b.von.slice(5) && ueberschneiden(a, b)) {
          return { art: 'widerspruch', zeitraeume: [{ ...a }, { ...b }] };
        }
      }
    }
    const juengste = sortiert[0];
    return { art: 'beginn', ...beginnAus(tag(juengste.von)!), aus: { ...juengste } };
  }

  const juengste = [...brauchbar].sort(nachEnde)[0];
  const danach = tag(juengste.bis)!;
  danach.setUTCDate(danach.getUTCDate() + 1);
  return { art: 'beginn', ...beginnAus(danach), aus: { ...juengste } };
}

/**
 * Die Grenze „vor dem Abrechnungsjahr“ fuer die Schreiben eines
 * Mietverhaeltnisses, JJJJ-MM-TT. ADR 0392 (Lasse, 2026-10-16).
 *
 * Der Beginn des aeltesten noch nicht abgerechneten Abrechnungszeitraums des
 * Hauses; gibt es keinen, der Beginn des zuletzt abgeschlossenen. Fuer Haus A
 * am 2026-10-16 (Maerz bis Februar, abgerechnet bis Februar 2025) der
 * 01.03.2025.
 *
 * - `beginn`: Monat und Tag, mit denen das Haus sein Abrechnungsjahr beginnt
 *   (`objekt.wirtschaftsjahr_beginn_monat` und `_tag`, ADR 0335). Ohne Haus
 *   das Kalenderjahr, wie die Vorgabe an jedem neuen Haus.
 * - `abgerechnet`: die Zeitraeume, ueber die fuer das Haus eine Abrechnung
 *   vorliegt, eigene oder in der Anwendung erzeugte. Ein Abrechnungsjahr gilt
 *   als abgerechnet, wenn eine davon seinen ersten Tag deckt.
 *
 * Gesucht wird vom aeltesten abgerechneten Jahr bis zum zuletzt
 * abgeschlossenen: das erste davon ohne Abrechnung ist die Grenze -- auch eine
 * Luecke zwischen zwei abgerechneten (Durchsicht vom 2026-10-16: 2024/25
 * abgerechnet, 2023/24 nicht, 2022/23 schon: die Grenze ist 2023/24). Vor dem
 * aeltesten abgerechneten wird nicht gesucht: was davor liegt, rechnet die
 * Anwendung nicht mehr ab. Ohne jede Abrechnung der Beginn des zuletzt
 * abgeschlossenen.
 *
 * Ein Beginn am 29. Februar gilt in Jahren ohne diesen Tag am 1. Maerz, wie in
 * `grenzeFuer` (lib/beleg/wiedererkennung.ts).
 */
export function grenzeDerSchreiben(
  heute: string,
  beginn: { monat: number; tag: number } | null,
  abgerechnet: readonly Abrechnungszeitraum[] = [],
): string {
  const b = beginn !== null && Number.isInteger(beginn.monat) && beginn.monat >= 1 && beginn.monat <= 12
    && Number.isInteger(beginn.tag) && beginn.tag >= 1 && beginn.tag <= 31
    ? beginn : { monat: 1, tag: 1 };
  const jahr = Number(heute.slice(0, 4));
  const beginnIn = (j: number) => iso(new Date(Date.UTC(j, b.monat - 1, b.tag)));
  const laufend = beginnIn(jahr) <= heute ? jahr : jahr - 1;
  const zuletzt = laufend - 1;
  const brauchbar = abgerechnet.filter((z) => tag(z.von) !== null && tag(z.bis) !== null && z.von <= z.bis);
  const gedeckt = (j: number) => brauchbar.some((z) => z.von <= beginnIn(j) && beginnIn(j) <= z.bis);
  let aeltestes: number | null = null;
  for (let j = zuletzt; j >= zuletzt - 100; j -= 1) {
    if (gedeckt(j)) aeltestes = j;
    // Keine Abrechnung beginnt mehr davor: aelter kann keine gedeckt sein.
    if (brauchbar.every((z) => z.von >= beginnIn(j))) break;
  }
  if (aeltestes === null) return beginnIn(zuletzt);
  for (let j = aeltestes; j <= zuletzt; j += 1) if (!gedeckt(j)) return beginnIn(j);
  return beginnIn(zuletzt);
}
