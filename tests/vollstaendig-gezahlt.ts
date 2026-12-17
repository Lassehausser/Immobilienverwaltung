// Testdaten: "vollstaendig gezahlt" je Mietverhaeltnis und Jahr. ADR 0303.
//
// Seit ADR 0303 zieht die Abrechnung die geleistete Vorauszahlung ab und
// haelt ohne Angabe an. Die Nachbauten der Datenbank, die rechnen sollen,
// tragen deshalb je Mietverhaeltnis die bestaetigte Summe mit dem Vermerk,
// fuer jedes Jahr am 31.12. Abgezogen wird dann der vereinbarte Betrag, wie
// vor ADR 0303, und die erwarteten Werte bleiben, wie sie sind.

export function vollstaendigGezahlt(mietverhaeltnisse: readonly string[], von = 2015, bis = 2030): Record<string, unknown>[] {
  return mietverhaeltnisse.flatMap((mv) => Array.from({ length: bis - von + 1 }, (_, i) => ({
    id: `gezahlt-${mv}-${von + i}`,
    mietverhaeltnis_id: mv,
    datum: `${von + i}-12-31`,
    art: 'vermieter_bestaetigt',
    betrag_cent: 0,
    vorauszahlung_vollstaendig: true,
  })));
}

/** Dieselben Zeilen fuer einen Datenbanktest: mit Eigentuemer, ohne Kennung. */
export function vollstaendigGezahltZeilen(benutzerId: string, mietverhaeltnisse: readonly string[]) {
  return vollstaendigGezahlt(mietverhaeltnisse).map((z) => ({
    mietverhaeltnis_id: z.mietverhaeltnis_id, datum: z.datum, art: z.art, betrag_cent: z.betrag_cent,
    vorauszahlung_vollstaendig: z.vorauszahlung_vollstaendig, benutzer_id: benutzerId,
  }));
}
