import type { Beleg } from "@/app/anbindung";
import { datum, monatJahr } from "@/app/anbindung/format";

/* ===========================================================================
   Die Frage „In welchem Monat bezahlt?“ in der Rechnungsmaske (ADR 0355,
   Issue #1034, Server in #1081).

   Alles, was gerechnet wird, rechnet der Server und schickt es am Beleg als
   `zahlungsfrage`: die Monate zur Wahl, je mit dem Abrechnungszeitraum, in
   den sie fallen, der Grenzmonat und der Zeitraum, in den die Rechnung nach
   dem gespeicherten Stand faellt. Hier wird nur ausgewaehlt, welcher dieser
   Werte zur Maske passt, und in Worte gefasst. Kein Monat wird vorbelegt.

   Was die Maske nicht weiss, sagt sie nicht:
   - Ohne Objekt in der Maske, oder mit einem anderen als dem, nach dem der
     Server gerechnet hat, kein Zeitraum: das Wirtschaftsjahr haengt am
     Objekt.
   - Ein getipptes, noch nicht gespeichertes Zahlungsdatum: kein Zeitraum,
     bis gespeichert ist. Das Datum geht in der Regel vor, und welches
     Abrechnungsjahr es trifft, rechnet nur der Server.
   - Ein geleerter Monat: kein Zeitraum, aus demselben Grund.
   =========================================================================== */

export type Zahlungsfrage = NonNullable<Beleg["zahlungsfrage"]>;

/** Was die Maske gerade haelt, und was am Beleg gespeichert ist. */
export type Zahlungseingabe = {
  frage: Zahlungsfrage | undefined;
  /** Das Objekt im Formular, "" ohne. */
  objektId: string;
  /** Der Monat im Formular, JJJJ-MM, "" ohne. */
  monat: string;
  /** Das Zahlungsdatum im Formular, "" ohne. */
  zahlungsdatum: string;
  /** Das Rechnungsdatum im Formular, "" ohne. */
  rechnungsdatum: string;
  /** Die Leistungszeitraeume der Kostenzeilen im Formular. */
  leistung: { von: string; bis: string }[];
  /**
   * Wie es am Beleg gespeichert ist ("" ohne). `leistung` ist der
   * Leistungszeitraum, nach dem der Server gerechnet hat: die Kostenzeilen
   * des Belegs, sonst die Zeilen der Lesung; null, wo die Maske ihn nicht
   * kennt (etwa ein ungepruefter Beleg, der aus einem Entwurf geladen ist).
   */
  gespeichert: { monat: string; zahlungsdatum: string; rechnungsdatum: string; leistung: { von: string; bis: string }[] | null; jahr: number | null };
  /** Ein frueher angegebenes Jahr, das das Formular haelt (aus Beleg oder Entwurf). */
  jahr: number | null;
};

/**
 * Der ganze Leistungszeitraum, von der fruehesten bis zur spaetesten Zeile,
 * wie die Regel ihn nimmt (ADR 0355, Punkt 2). Nur Vergleiche von Daten.
 */
export function gesamtzeitraum(zeilen: { von: string; bis: string }[]): string | null {
  const mit = zeilen.filter((z) => z.von !== "");
  if (mit.length === 0) return null;
  const von = mit.map((z) => z.von).sort()[0];
  const bis = mit.map((z) => z.bis || z.von).sort().reverse()[0];
  return `${von}|${bis}`;
}

export type Zahlungszeitraum = {
  von: string;
  bis: string;
  /** Wonach eingeordnet ist; "monat" auch fuer einen eben gewaehlten. */
  nach: Zahlungsfrage["eingeordnet_nach"];
};

/**
 * Ob der Server die Frage stellt (`gestellt`), soweit seine Antwort zum
 * Formular passt; sonst null, und es gilt die Regel der Maske
 * (`bezahltZeileSichtbar`). Sie passt nur fuer dasselbe Objekt und denselben
 * Gesamtbetrag (Pruefung, Runde 3, Befund 2): bei 0,00 € fragt der Server
 * nicht, und eine Unterlage ueber 0,00 € ist kein Kostenbeleg. Wer dort einen
 * Betrag eintraegt, bekommt die Frage, ohne erst speichern zu muessen.
 */
export function gestelltVomServer(a: {
  frage: Zahlungsfrage | undefined;
  objektId: string;
  bruttoCent: number | null;
  gespeicherterBrutto: number | null;
}): boolean | null {
  if (!a.frage || a.frage.objekt_id !== (a.objektId || null)) return null;
  if (a.bruttoCent !== a.gespeicherterBrutto) return null;
  return a.frage.gestellt;
}

/** Hat der Server fuer das Objekt gerechnet, das im Formular steht? */
function passt(a: Zahlungseingabe): a is Zahlungseingabe & { frage: Zahlungsfrage } {
  return a.frage !== undefined && a.objektId !== "" && a.frage.objekt_id === a.objektId;
}

/** Der Abrechnungszeitraum, in den die Rechnung faellt, oder null, wo die Maske es nicht weiss. */
export function zahlungszeitraum(a: Zahlungseingabe): Zahlungszeitraum | null {
  if (!passt(a)) return null;
  if (a.zahlungsdatum !== a.gespeichert.zahlungsdatum) return null;
  /* Ein Jahr aus dem Entwurf, das beim Bestaetigen mitgeht (`jahrFuerEingabe`),
     ordnet neu ein, ohne dass die Maske weiss, wohin (Pruefung, Runde 2,
     Befund 2). Ein Monat oder ein Datum im Formular geht ihm vor. */
  if (a.monat === "" && a.zahlungsdatum === "" && jahrWeichtAb({ jahr: a.jahr, gespeichertesJahr: a.gespeichert.jahr })) return null;
  if (a.monat === a.gespeichert.monat) {
    /* Der Zeitraum des gespeicherten Stands gilt nur, solange nichts
       geaendert ist, wonach er eingeordnet sein kann (Pruefung, Befund 4).
       Ohne Zahlungsangabe ordnet die Regel nach dem Leistungszeitraum
       (Hausgeld, Messdienst) oder nach dem Rechnungsdatum; ein anderer
       Zeitraum kann sogar die Regel wechseln. Dann gibt es den Zeitraum erst
       nach dem Speichern. */
    const nach = a.frage.eingeordnet_nach;
    const ohneAngabe = nach === "rechnungsdatum" || nach === "leistungszeitraum" || nach === null;
    if (ohneAngabe && nach !== "leistungszeitraum" && a.rechnungsdatum !== a.gespeichert.rechnungsdatum) return null;
    if (ohneAngabe && (a.gespeichert.leistung === null || gesamtzeitraum(a.leistung) !== gesamtzeitraum(a.gespeichert.leistung))) return null;
    const z = a.frage.zeitraum;
    return z ? { von: z.von, bis: z.bis, nach: a.frage.eingeordnet_nach } : null;
  }
  /* Ein gespeichertes Datum neben einem anderen Monat: das Datum geht vor,
     und ob beide zusammenpassen, prueft der Server beim Speichern. */
  if (a.monat === "" || a.zahlungsdatum !== "") return null;
  const m = a.frage.monate.find((x) => x.monat === a.monat);
  if (!m || m.grenzmonat || !m.von || !m.bis) return null;
  return { von: m.von, bis: m.bis, nach: "monat" };
}

/**
 * Ob der gewaehlte Monat ein Grenzmonat ist: er liegt in zwei
 * Abrechnungsjahren, und die Maske fragt nach dem Tag (ADR 0355, Punkt 1).
 */
export function grenzmonatGewaehlt(a: Zahlungseingabe): boolean {
  if (!passt(a) || a.monat === "") return false;
  const m = a.frage.monate.find((x) => x.monat === a.monat);
  if (m) return m.grenzmonat;
  return a.monat === a.gespeichert.monat && a.frage.grenzmonat;
}

/** Die Monate zur Wahl. Ein Monat im Formular, den die Liste nicht hat, steht trotzdem darin. */
export function monatsauswahl(frage: Zahlungsfrage | undefined, monat: string): { wert: string; text: string }[] {
  const monate = (frage?.monate ?? []).map((m) => m.monat);
  if (monat !== "" && !monate.includes(monat)) monate.push(monat);
  return [
    { wert: "", text: "nicht angegeben" },
    ...monate.sort().map((m) => ({ wert: m, text: monatText(m) })),
  ];
}

/** JJJJ-MM als „August 2025“. Mittag, damit keine Zeitzone den Monat verschiebt. */
export function monatText(monat: string): string {
  return monatJahr(`${monat}-15T12:00:00`) || monat;
}

/* --- Saetze (Platzhalter nach ADR 0334) ----------------------------------- */

export const ZAHLUNGSFRAGE_TEXT = {
  frage: "In welchem Monat bezahlt?",
  info: "Freiwillig. Die Software ordnet den Monat dem Abrechnungsjahr Ihres Objekts zu.",
  grenzmonat: "Dieser Monat liegt in zwei Abrechnungsjahren. Tragen Sie den Tag der Zahlung ein.",
  datumInfo: "Nur, wenn Sie den Tag wissen; der Monat genügt.",
  datumInfoAbfluss:
    "Nur, wenn Sie den Tag wissen; der Monat genügt. Dieses Objekt rechnet nach dem Abflussprinzip ab: die Zahlung entscheidet, in welches Abrechnungsjahr die Rechnung fällt.",
} as const;

/**
 * Faellt der gewaehlte Monat in ein anderes Abrechnungsjahr als die Leistung?
 * Dann ein Satz, ohne zu sperren (#1191, ADR 0355 Offene Punkte). Beide
 * Zeitraeume kommen vom Server; hier wird nur verglichen.
 */
export function anderesAbrechnungsjahr(a: Zahlungseingabe): { monat: { von: string; bis: string }; leistung: { von: string; bis: string } } | null {
  if (!passt(a) || a.monat === "" || !a.frage.leistung) return null;
  const m = a.frage.monate.find((x) => x.monat === a.monat);
  if (!m || m.grenzmonat || !m.von || !m.bis || m.von === a.frage.leistung.von) return null;
  return { monat: { von: m.von, bis: m.bis }, leistung: a.frage.leistung };
}

/** Der Satz dazu. PLATZHALTER: Wortlaut der Meldungsdurchsicht (ADR 0334). */
export function anderesJahrSatz(z: NonNullable<ReturnType<typeof anderesAbrechnungsjahr>>): string {
  return `Dieser Monat gehört zur Abrechnung ${datum(z.monat.von)}–${datum(z.monat.bis)}, die Leistung zur Abrechnung ${datum(z.leistung.von)}–${datum(z.leistung.bis)}.`;
}

/**
 * Ob das Feld fuer den Tag der Zahlung dasteht (#1191, Lasse am 2026-10-16):
 * nur im Grenzmonat, oder wenn an der Rechnung schon ein Tag steht oder einer
 * eingetragen ist. Ohne Monate vom Server bleibt es, sonst gaebe es gar keine
 * Angabe.
 */
export function tagesfeldSichtbar(a: { mitMonaten: boolean; imGrenzmonat: boolean; gespeicherterTag: string; tag: string }): boolean {
  return !a.mitMonaten || a.imGrenzmonat || a.gespeicherterTag !== "" || a.tag !== "";
}

/** Der Zeitraum ausgeschrieben, mit beiden Tagen, nie das Jahr allein. */
export function zeitraumSatz(z: Zahlungszeitraum): string {
  const spanne = `${datum(z.von)}–${datum(z.bis)}`;
  switch (z.nach) {
    case "rechnungsdatum":
      return `Ohne Angabe fällt die Rechnung nach ihrem Rechnungsdatum in das Abrechnungsjahr ${spanne}.`;
    case "leistungszeitraum":
      return `Ohne Angabe fällt die Rechnung nach ihrem Leistungszeitraum in das Abrechnungsjahr ${spanne}.`;
    case "jahr":
      return `Nach dem früher angegebenen Jahr fällt die Rechnung in das Abrechnungsjahr ${spanne}.`;
    default:
      return `Fällt in das Abrechnungsjahr ${spanne}.`;
  }
}

/** Die Zeile „Bezahlt“ der geprueften Rechnung. */
export function bezahltText(b: Pick<Beleg, "zahlungsdatum" | "bezahlt_im_monat" | "bezahlt_im_jahr">): string {
  if (b.zahlungsdatum) return `am ${datum(b.zahlungsdatum)}`;
  if (b.bezahlt_im_monat) return `im ${monatText(b.bezahlt_im_monat)}`;
  if ((b.bezahlt_im_jahr ?? null) !== null) return `im Abrechnungsjahr ${b.bezahlt_im_jahr}`;
  return "nicht angegeben";
}

/* --- Was mit dem Jahr geschickt wird --------------------------------------- */

/**
 * `bezahlt_im_jahr` beim Bestaetigen (ADR 0355; Pruefung, Befund 7). Die
 * Maske fragt das Jahr nicht mehr und schickt es sonst nicht mit: ein Jahr,
 * das nicht zum Monat passt, leerte beim Server den Monat. Mit einem
 * Zahlungsdatum aber `null`: ein frueher gespeichertes Jahr, in dem das Datum
 * nicht liegt, waere sonst ein Mangel (`neueZahlungsangabe` in
 * lib/abfluss.ts), den die Maske nicht mehr zeigt. Der Monat geht immer mit,
 * deshalb leert `null` hier nur das Jahr. `undefined`: das Feld fehlt.
 *
 * Ohne Datum und ohne Monat geht ein Jahr nur mit, wenn das Formular ein
 * anderes haelt als der Beleg: aus einem Entwurf von vor ADR 0355, der den
 * Monat nicht kennt (Pruefung, Befund 8). Sonst ginge seine Angabe beim
 * Bestaetigen verloren. Weil der Monat mitgeht, leert das Jahr dort nichts.
 *
 * Das `null` nur, wenn das Datum vom gespeicherten abweicht (Pruefung,
 * Runde 2, Befund 1). Ein unveraendertes Datum steht schon mit seinem Jahr
 * am Beleg; ein mitgeschicktes `null` saehe `wasGeaendert` in
 * lib/server/bestaetigen.ts als Aenderung, und eine neue Rechnungsnummer
 * machte dann eine Neuuebernahme statt „nur Kopf“ (ADR 0359, Punkt 2).
 */
export function jahrFuerEingabe(a: {
  bruttoCent: number | null; zahlungsdatum: string; gespeichertesDatum: string;
  /** Ob der Beleg als geprueft geladen ist, und ob das Objekt im Formular das gespeicherte ist. */
  geprueft: boolean; objektGleich: boolean;
  monat?: string; jahr?: number | null; gespeichertesJahr?: number | null;
}): number | null | undefined {
  if (a.bruttoCent === 0) return undefined;
  /* Undefined bleibt es nur an einer geprueften Rechnung mit gleichem Objekt
     und unveraendertem Datum (Runde 2, Befund 1). Mit einem anderen Objekt
     rechnet der Server mit dessen Jahresbeginn, und das alte Jahr wird zu
     einem Mangel, den der Vermieter ohne Jahresfeld nicht beheben kann
     (Pruefung, Runde 4). An einer ungeprueften Rechnung spielt `wasGeaendert`
     keine Rolle. */
  if (a.zahlungsdatum !== "") {
    return a.geprueft && a.objektGleich && a.zahlungsdatum === a.gespeichertesDatum ? undefined : null;
  }
  if ((a.monat ?? "") !== "") return undefined;
  return jahrWeichtAb(a) ? a.jahr! : undefined;
}

/**
 * Haelt das Formular ein anderes Jahr als der Beleg, das beim Bestaetigen
 * mitgeht? Nur ein Jahr, das nicht null ist (Pruefung, Runde 2, Befund 2):
 * ein Entwurf ohne Jahr leert keines, das spaeter am Beleg gesetzt wurde,
 * etwa ueber den Haken in der Liste.
 */
export function jahrWeichtAb(a: { jahr?: number | null; gespeichertesJahr?: number | null }): boolean {
  const jahr = a.jahr ?? null;
  return jahr !== null && jahr !== (a.gespeichertesJahr ?? null);
}

/**
 * `bezahlt_im_jahr` im Entwurf, der das Feld verlangt: ein frueher
 * gespeichertes Jahr geht mit, solange weder Monat noch Datum es ersetzen;
 * bei 0,00 € nichts.
 */
export function jahrFuerEntwurf(a: { bruttoCent: number | null; monat: string; zahlungsdatum: string; jahr: number | null }): number | null {
  if (a.bruttoCent === 0 || a.monat !== "" || a.zahlungsdatum !== "") return null;
  return a.jahr;
}
