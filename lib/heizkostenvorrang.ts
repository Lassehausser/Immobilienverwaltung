// Heizkosten zaehlen einmal. ADR 0259, Issue #587.
//
// Eine Hausgeldabrechnung fuehrt die Heizkosten der Wohnung als eine Zeile
// ("Sammelkonto Heizkosten"), die Messdienstabrechnung derselben Wohnung
// fuehrt dieselben Kosten im Einzelnen, Heizung und Warmwasser getrennt. Wer
// beide bestaetigt, hat die Heizkosten doppelt, und die Doppelpruefung aus
// ADR 0130 sieht es nicht: eine Zeile auf der einen Seite, zwei auf der
// anderen, kein gleicher Betrag.
//
// Entschieden von Lasse am 2026-10-02: **der Messdienst hat Vorrang.** Decken
// bestaetigte Messdienstzeilen derselben Art den Zeitraum der
// Heizkostenzeile einer Hausgeldabrechnung, geht diese nicht in die
// Betriebskostenabrechnung ein. Sie bleibt gespeichert und kommt zurueck, sobald die Messdienstabrechnung entfernt
// oder ihre Bestaetigung zurueckgenommen wird.
//
// Hier steht nur die Regel: welche Zeile die Heizzeile ist, und wann eine
// Messdienstabrechnung "vorliegt". Rein, ohne Datenbank und ohne Uhr; der
// Server (lib/server/abrechnung.ts) holt die Zeilen und laesst die
// genannten aus. Gerechnet wird hier nichts, verglichen werden Codes und
// Daten. lib/abrechnung/ bleibt unberuehrt.

/**
 * Die Kostenarten, die eine Messdienstabrechnung verteilt und die eine
 * Hausgeldabrechnung im Sammelkonto Heizkosten fuehrt.
 *
 * Bewusst nur diese drei. Die Miete der Messgeraete und der Messdienst
 * selbst stehen auf manchen Hausgeldabrechnungen als eigene Zeile und auf
 * anderen im Sammelkonto; wo sie eigens stehen, ist nicht zu sagen, ob der
 * Messdienst sie auch traegt. Sie bleiben, und ADR 0259 nennt das als offenen
 * Punkt.
 */
export const HEIZKOSTENARTEN: ReadonlySet<string> = new Set([
  'heizung', 'warmwasser', 'heizung_warmwasser_verbunden',
]);

/** Eine bestaetigte Kostenzeile, soweit die Regel sie braucht. */
export type Vorrangzeile = {
  id: string;
  belegId: string;
  /** Die geltende Art des Belegs, an dem die Zeile haengt (ADR 0234). */
  belegart: string | null;
  kostenartCode: string;
  /** Leistungszeitraum, JJJJ-MM-TT. */
  von: string;
  bis: string;
};

/** Eine Heizzeile des Hausgelds, die der Messdienst schon traegt. */
export type VomMessdienstGedeckt = {
  positionId: string;
  belegId: string;
  /** Die Messdienstabrechnungen, deren Zeilen denselben Zeitraum beruehren. Sortiert. */
  messdienstBelege: string[];
};

/** Welche Messdienstarten eine Heizzeile des Hausgelds je Teil decken muessen. */
const TEILE: Record<string, readonly (readonly string[])[]> = {
  // Heizung nur gegen Heizung, Warmwasser nur gegen Warmwasser. Eine
  // verbundene Anlage im Messdienst traegt beides.
  heizung: [['heizung', 'heizung_warmwasser_verbunden']],
  warmwasser: [['warmwasser', 'heizung_warmwasser_verbunden']],
  // Das Sammelkonto als verbundene Anlage braucht beide Teile.
  heizung_warmwasser_verbunden: [
    ['heizung', 'heizung_warmwasser_verbunden'],
    ['warmwasser', 'heizung_warmwasser_verbunden'],
  ],
};

/** Der Tag nach `tag`, JJJJ-MM-TT. Nur Kalender, kein Geld. */
function tagDanach(tag: string): string {
  const d = new Date(`${tag}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

/**
 * Ob die Zeitraeume zusammen `von` bis `bis` lueckenlos decken. Zwei
 * Zeitraeume schliessen aneinander an, wenn der zweite spaetestens am Tag
 * nach dem Ende des ersten beginnt.
 */
export function decken(zeitraeume: readonly { von: string; bis: string }[], von: string, bis: string): boolean {
  let gedecktBis = null as string | null;
  for (const z of [...zeitraeume].sort((a, b) => (a.von < b.von ? -1 : a.von > b.von ? 1 : 0))) {
    const anfang: string = gedecktBis === null ? von : tagDanach(gedecktBis);
    if (z.bis < anfang) continue;
    if (z.von > anfang) return false;
    gedecktBis = gedecktBis === null || z.bis > gedecktBis ? z.bis : gedecktBis;
    if (gedecktBis >= bis) return true;
  }
  return false;
}

/**
 * Welche Heizzeilen der Hausgeldabrechnungen eine Messdienstabrechnung
 * schon traegt. ADR 0259, Erkennungsregel.
 *
 * - **Heizzeile** ist eine Zeile einer Hausgeldabrechnung mit einer der
 *   `HEIZKOSTENARTEN`. Woran sie erkannt wird, ist die Kostenart, die der
 *   Vermieter beim Bestaetigen gewaehlt hat, und nicht der Text des Blattes:
 *   "Sammelkonto Heizkosten" heisst bei jedem Verwalter anders.
 * - **Liegt vor** heisst: Zeilen von Messdienstabrechnungen **derselben Art**
 *   decken den Leistungszeitraum der Heizzeile lueckenlos. Heizung nur gegen
 *   Heizung, Warmwasser nur gegen Warmwasser, eine verbundene Anlage im
 *   Messdienst traegt beides, und eine verbundene Heizzeile im Hausgeld braucht
 *   beides. Ein Beruehren genuegt nicht: eine Heizperiode Mai bis April deckt
 *   das Kalenderjahr des Hausgelds nur zur Haelfte (Durchsicht, Befund M1).
 *
 * Welche Zeilen hineingehen, sagt der Aufrufer: nur bestaetigte, nur desselben
 * Objekts, und nur von Belegen, die im Abrechnungszeitraum selbst zaehlen.
 * Ohne Messdienstabrechnung bleibt jede Heizzeile, wie sie ist.
 */
export function vomMessdienstGedeckt(zeilen: readonly Vorrangzeile[]): VomMessdienstGedeckt[] {
  const messdienst = zeilen.filter(
    (z) => z.belegart === 'messdienstabrechnung' && HEIZKOSTENARTEN.has(z.kostenartCode),
  );
  if (messdienst.length === 0) return [];
  return zeilen
    .filter((z) => z.belegart === 'hausgeldabrechnung' && HEIZKOSTENARTEN.has(z.kostenartCode))
    .flatMap((z) => {
      const benutzt = new Set<string>();
      for (const arten of TEILE[z.kostenartCode]) {
        const passend = messdienst.filter((m) => arten.includes(m.kostenartCode));
        if (!decken(passend, z.von, z.bis)) return [];
        for (const m of passend) {
          if (m.von <= z.bis && m.bis >= z.von) benutzt.add(m.belegId);
        }
      }
      return [{ positionId: z.id, belegId: z.belegId, messdienstBelege: [...benutzt].sort() }];
    });
}

/** Eine Heizzeile des Hausgelds, die der Messdienst nur zum Teil traegt. */
export type TeilweiseGedeckt = {
  positionId: string;
  belegId: string;
  /** Die Messdienstzeilen derselben Art, die den Zeitraum beruehren. Sortiert. */
  messdienstZeilen: string[];
  messdienstBelege: string[];
};

/**
 * Welche Heizzeilen der Hausgeldabrechnungen eine Messdienstabrechnung
 * **nur zum Teil** deckt: Zeilen derselben Art beruehren den Zeitraum, decken
 * ihn aber nicht lueckenlos. Durchsicht, Befund N2.
 *
 * Dann bleibt die Heizzeile stehen (`vomMessdienstGedeckt` nennt sie nicht),
 * und der gedeckte Teil kann doppelt zaehlen. Ausgelassen wird nichts: welcher
 * Teil doppelt ist, laesst sich aus den bestaetigten Zahlen nicht sagen, und
 * eine Sperre haette heute keinen Ausweg. Die Abrechnungspruefung sagt es als
 * Hinweis. Dieselben Eingaben wie `vomMessdienstGedeckt`.
 */
export function teilweiseGedeckt(zeilen: readonly Vorrangzeile[]): TeilweiseGedeckt[] {
  const gedeckt = new Set(vomMessdienstGedeckt(zeilen).map((g) => g.positionId));
  const messdienst = zeilen.filter(
    (z) => z.belegart === 'messdienstabrechnung' && HEIZKOSTENARTEN.has(z.kostenartCode),
  );
  return zeilen
    .filter((z) => z.belegart === 'hausgeldabrechnung' && HEIZKOSTENARTEN.has(z.kostenartCode) && !gedeckt.has(z.id))
    .flatMap((z) => {
      const arten = new Set(TEILE[z.kostenartCode].flat());
      const beruehrt = messdienst.filter(
        (m) => arten.has(m.kostenartCode) && m.von <= z.bis && m.bis >= z.von,
      );
      if (beruehrt.length === 0) return [];
      return [{
        positionId: z.id,
        belegId: z.belegId,
        messdienstZeilen: beruehrt.map((m) => m.id).sort(),
        messdienstBelege: [...new Set(beruehrt.map((m) => m.belegId))].sort(),
      }];
    });
}
