// Ob die Personenzahl eines Mietverhaeltnisses fuer den Zeitraum einer
// Abrechnung bestaetigt ist, und was vorgeschlagen wird. ADR 0338, Punkt 3,
// Issue #915.
//
// Jede Abrechnung, die nach Personen verteilt, haelt einmal an und fragt nach
// allen Mietverhaeltnissen des Zeitraums zusammen. Ausgenommen sind die, deren
// Zahl fuer den Zeitraum belegt ist: durch eine eigene Abrechnung desselben
// Zeitraums oder durch eine Antwort des Vermieters. Beides steht an der Stufe
// als `bestaetigt_bis`, dem letzten Tag, fuer den sie bestaetigt ist.
//
// Eine Luecke, also ein Tag ohne jede Stufe, ist nicht Sache dieser Datei: sie
// haelt die Abrechnung schon nach ADR 0288 an (`keine_personenzahl`).
//
// Rein: kein Netz, keine Uhr, kein Modell.

export type BestaetigbareStufe = {
  gueltig_ab: string;
  gueltig_bis: string | null;
  personen_hundertstel: number;
  bestaetigt_bis?: string | null;
  aus_beleg_id?: string | null;
};

/**
 * Ob an einem Tag der Mietzeit im Zeitraum eine Stufe gilt, die fuer diesen
 * Tag nicht bestaetigt ist. Tage ohne Stufe zaehlen hier nicht.
 */
export function unbestaetigtImZeitraum(
  stufen: readonly BestaetigbareStufe[],
  mietzeit: { beginn: string; ende: string | null },
  zeitraum: { von: string; bis: string },
): boolean {
  const von = mietzeit.beginn > zeitraum.von ? mietzeit.beginn : zeitraum.von;
  const bis = mietzeit.ende !== null && mietzeit.ende < zeitraum.bis ? mietzeit.ende : zeitraum.bis;
  if (von > bis) return false;
  return stufen.some((s) => {
    if (s.gueltig_ab > bis || (s.gueltig_bis !== null && s.gueltig_bis < von)) return false;
    const letzterTag = s.gueltig_bis !== null && s.gueltig_bis < bis ? s.gueltig_bis : bis;
    return s.bestaetigt_bis == null || s.bestaetigt_bis < letzterTag;
  });
}

export type Personenvorschlag = {
  personen_hundertstel: number;
  /**
   * Woher: `abrechnung` aus der juengsten eigenen Abrechnung der Wohnung,
   * `eingetragen` eine Zahl, die schon am Mietverhaeltnis steht, `vertrag` die
   * Zahl, die der Vertrag ausdruecklich nennt, `mieter` die Zahl der Mieter im
   * Vertrag.
   */
  quelle: 'abrechnung' | 'eingetragen' | 'vertrag' | 'mieter';
  /** Das Dokument dazu: die eigene Abrechnung oder der Vertrag. Sonst null. */
  beleg_id: string | null;
  /** Bis wann die Zahl belegt ist (`abrechnung`), sonst ab wann sie gilt. */
  stand: string | null;
};

/**
 * Der Vorschlag fuer die Frage (ADR 0338, Punkt 3): die juengste eingetragene
 * Zahl, gleich ob sie aus einer eigenen Abrechnung stammt oder vom Vermieter;
 * ohne jede Stufe die Zahl, die der Vertrag ausdruecklich nennt, dann die Zahl
 * der Mieter. Null, wenn nichts davon da ist.
 *
 * Die ADR nennt die Abrechnung vor der eingetragenen Zahl. Eine juengere
 * Zahl, die der Vermieter selbst gesetzt oder bestaetigt hat, geht aber vor
 * einer aelteren aus einer Abrechnung; sonst schluege die Frage 2026 die Zahl
 * von 2022 vor, obwohl 2025 eine andere bestaetigt ist (Durchsicht vom
 * 2026-10-10).
 */
export function personenvorschlag(
  stufen: readonly BestaetigbareStufe[],
  vertrag: { beleg_id: string | null; personen_hundertstel: number | null; mieter: number },
): Personenvorschlag | null {
  const juengste = [...stufen].sort((a, b) => b.gueltig_ab.localeCompare(a.gueltig_ab))[0];
  if (juengste) {
    return juengste.aus_beleg_id != null
      ? {
        personen_hundertstel: juengste.personen_hundertstel, quelle: 'abrechnung',
        beleg_id: juengste.aus_beleg_id, stand: juengste.gueltig_bis ?? juengste.gueltig_ab,
      }
      : { personen_hundertstel: juengste.personen_hundertstel, quelle: 'eingetragen', beleg_id: null, stand: juengste.gueltig_ab };
  }
  if (vertrag.personen_hundertstel !== null && vertrag.personen_hundertstel > 0) {
    return { personen_hundertstel: vertrag.personen_hundertstel, quelle: 'vertrag', beleg_id: vertrag.beleg_id, stand: null };
  }
  if (vertrag.mieter > 0) {
    return { personen_hundertstel: vertrag.mieter * 100, quelle: 'mieter', beleg_id: vertrag.beleg_id, stand: null };
  }
  return null;
}

/** Eine gespeicherte Stufe mit Kennung, fuer den Plan der Antwort. */
export type GespeicherteStufe = BestaetigbareStufe & { id: string };

/** Was die Antwort an den Stufen eines Mietverhaeltnisses aendert. */
export type Bestaetigungsplan = {
  /** Stufen, die fuer ihren Teil des Zeitraums bestaetigt werden. */
  bestaetigen: { id: string; bestaetigt_bis: string }[];
  /** Die Stufe, die am genannten Tag galt, endet am Tag davor. */
  kuerzen: { id: string; gueltig_bis: string } | null;
  /** Die Stufe, die am genannten Tag beginnt, bekommt die neue Zahl. */
  aendern: { id: string; personen_hundertstel: number; bestaetigt_bis: string } | null;
  /** Die neue Stufe ab dem genannten Tag. */
  anlegen: { gueltig_ab: string; gueltig_bis: string | null; personen_hundertstel: number; bestaetigt_bis: string } | null;
};

function tagDavor(t: string): string {
  const d = new Date(`${t}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

/**
 * Die Antwort auf `personenzahl_bestaetigen` fuer ein Mietverhaeltnis, als
 * Plan. Rein. ADR 0338, Punkt 3.
 *
 * - **Ohne Tag** (`ab` null) und dieselbe Zahl wie eingetragen: „stimmt noch“.
 *   Jede Stufe im Zeitraum wird fuer ihren Teil bestaetigt.
 * - **Ohne Tag und eine andere Zahl**: sie gilt ab dem ersten Tag der Mietzeit
 *   im Zeitraum.
 * - **Mit Tag**: davor gilt, was eingetragen ist, und ist damit bestaetigt;
 *   ab dem Tag gilt die neue Zahl, als eigene Stufe, bestaetigt bis zum Ende
 *   des Zeitraums. Gilt am Tag schon dieselbe Zahl, wird nur bestaetigt.
 *
 * Beginnt nach dem Tag im Zeitraum schon eine andere Stufe, widerspricht die
 * Antwort ihr; dann `stufe_danach`, und nichts wird geaendert.
 */
export function planeBestaetigung(
  stufen: readonly GespeicherteStufe[],
  mietzeit: { beginn: string; ende: string | null },
  zeitraum: { von: string; bis: string },
  antwort: { personen_hundertstel: number; ab: string | null },
): Bestaetigungsplan | { grund: 'ausserhalb' | 'stufe_danach' } {
  const rv = mietzeit.beginn > zeitraum.von ? mietzeit.beginn : zeitraum.von;
  const rb = mietzeit.ende !== null && mietzeit.ende < zeitraum.bis ? mietzeit.ende : zeitraum.bis;
  if (rv > rb) return { grund: 'ausserhalb' };
  const n = antwort.personen_hundertstel;
  const sortiert = [...stufen].sort((a, b) => a.gueltig_ab.localeCompare(b.gueltig_ab));
  const imZeitraum = sortiert.filter((s) => s.gueltig_ab <= rb && (s.gueltig_bis === null || s.gueltig_bis >= rv));
  const bestaetigtBis = (s: GespeicherteStufe, bis: string) => {
    const eigenes = s.gueltig_bis !== null && s.gueltig_bis < bis ? s.gueltig_bis : bis;
    return s.bestaetigt_bis != null && s.bestaetigt_bis > eigenes ? s.bestaetigt_bis : eigenes;
  };
  const leer: Bestaetigungsplan = { bestaetigen: [], kuerzen: null, aendern: null, anlegen: null };

  let ab = antwort.ab;
  if (ab === null) {
    // „Stimmt noch“: die Zahl am Ende des Zeitraums ist die genannte. Dann
    // stimmt, was eingetragen ist, auch ein Wechsel mitten im Zeitraum; jede
    // Stufe wird mit ihrer eigenen Zahl bestaetigt. Bis zur Durchsicht vom
    // 2026-10-10 musste jede Stufe dieselbe Zahl tragen, sonst ueberschrieb
    // die Antwort die erste Haelfte still.
    const amEnde = imZeitraum.find((s) => s.gueltig_ab <= rb && (s.gueltig_bis === null || s.gueltig_bis >= rb));
    if (amEnde !== undefined && amEnde.personen_hundertstel === n) {
      return { ...leer, bestaetigen: imZeitraum.map((s) => ({ id: s.id, bestaetigt_bis: bestaetigtBis(s, rb) })) };
    }
    ab = rv;
  }
  if (ab < rv || ab > rb) return { grund: 'ausserhalb' };
  if (sortiert.some((s) => s.gueltig_ab > ab! && s.gueltig_ab <= rb && s.personen_hundertstel !== n)) {
    return { grund: 'stufe_danach' };
  }

  const davor = ab > rv
    ? imZeitraum.filter((s) => s.gueltig_ab < ab!).map((s) => ({ id: s.id, bestaetigt_bis: bestaetigtBis(s, tagDavor(ab!)) }))
    : [];
  const geltend = sortiert.find((s) => s.gueltig_ab <= ab! && (s.gueltig_bis === null || s.gueltig_bis >= ab!));
  const spaetere = sortiert.filter((s) => s.gueltig_ab > ab! && s.gueltig_ab <= rb);

  if (geltend !== undefined && geltend.personen_hundertstel === n) {
    return {
      ...leer,
      bestaetigen: [
        ...davor.filter((d) => d.id !== geltend.id),
        { id: geltend.id, bestaetigt_bis: bestaetigtBis(geltend, rb) },
        ...spaetere.map((s) => ({ id: s.id, bestaetigt_bis: bestaetigtBis(s, rb) })),
      ],
    };
  }
  if (geltend !== undefined && geltend.gueltig_ab === ab) {
    return {
      ...leer,
      bestaetigen: [...davor, ...spaetere.map((s) => ({ id: s.id, bestaetigt_bis: bestaetigtBis(s, rb) }))],
      aendern: {
        id: geltend.id, personen_hundertstel: n,
        bestaetigt_bis: geltend.gueltig_bis !== null && geltend.gueltig_bis < rb ? geltend.gueltig_bis : rb,
      },
    };
  }
  const naechste = sortiert.find((s) => s.gueltig_ab > ab!);
  const ende = geltend !== undefined
    ? geltend.gueltig_bis
    : naechste !== undefined ? tagDavor(naechste.gueltig_ab) : null;
  return {
    // Die Stufe, die am Tag galt, ist bis zum Tag davor bestaetigt, wenn er im
    // Zeitraum liegt (`davor`).
    bestaetigen: [
      ...davor,
      ...spaetere.map((s) => ({ id: s.id, bestaetigt_bis: bestaetigtBis(s, rb) })),
    ],
    kuerzen: geltend !== undefined ? { id: geltend.id, gueltig_bis: tagDavor(ab) } : null,
    aendern: null,
    anlegen: {
      gueltig_ab: ab,
      gueltig_bis: ende !== null && ende < ab ? null : ende,
      personen_hundertstel: n,
      bestaetigt_bis: ende !== null && ende < rb ? ende : rb,
    },
  };
}
