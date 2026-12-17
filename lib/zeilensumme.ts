// Ergeben die Zeilen einer Rechnung zusammen, was oben drauf steht?
//
// Die Gegenrechnung aus ADR 0037 fragt das seit jeher -- aber nur in **eine**
// Richtung. `bestaetigen.ts` beanstandet, wenn die Zeilen **mehr** ergeben als
// der Rechnungsbetrag, und schweigt, wenn sie weniger ergeben. Genau so sieht
// aber eine halbe Rechnung aus: ein mehrseitiges Blatt, das beim Trennen
// auseinandergerissen wurde, oder eine Erfassung, bei der eine Zeile fehlt.
// → Issue #137
//
// **Die Luecke ist immer eine Luecke in UNSERER Erfassung, nie eine Absicht
// des Vermieters.** Diese Zeilen standen hier bis zum 2026-09-22 anders, und
// die Begruendung war falsch: sie nahm an, er lasse eine Position bewusst weg
// -- eine Reparatur, die keine Betriebskosten ist, oder etwas, das er selbst
// traegt.
//
// Diesen Fall gibt es nicht. `nicht_umlagefaehig` ist ein
// **Verteilerschluessel** ("Nicht umlagefaehig, traegt der Vermieter"), und
// `maengel()` verlangt fuer jede Zeile einen Schluessel. Was nicht umgelegt
// wird, wird also **erfasst und markiert** und zaehlt in die Summe. Was in die
// Betriebskostenabrechnung darf, entscheidet sich spaeter am Katalog und nicht
// beim Erfassen.
//
// Damit ist die Luecke eine Aussage ueber unser Lesen -- die Sorte
// `nicht_gelesen` aus ADR 0155, nur an anderer Stelle. Entscheidung des
// Projektinhabers vom 2026-09-22.
//
// **Warum trotzdem kein Mangel.** Ein Mangel sperrt das Bestaetigen. Ein
// unleserliches Foto, eine Seite, die nie ankam: dann stuende der Vermieter
// vor einer Sperre, die er nicht aufloesen kann, weil das Fehlende nicht bei
// ihm liegt. Und der Schaden ist einseitig -- eine zu niedrig erfasste
// Rechnung macht die Abrechnung zu niedrig, sie geht also zu seinen Lasten und
// nicht zu denen des Mieters. Dieselbe Linie wie beim Doppelverdacht
// (ADR 0130): ein Hinweis haelt nichts auf.
//
// Die Gegenrichtung ist **weiterhin ein Mangel** und bleibt es: mehr Zeilen
// als Rechnungsbetrag kann nie stimmen.
//
// Rein: keine Datenbank, keine Uhr, kein Modell.

/** Was fehlt, und woraus sich das ergibt. Alle Betraege in ganzen Cent. */
export type Zeilenluecke = {
  /** Die Summe der erfassten Zeilen. */
  summeCent: number;
  /** Der Rechnungsbetrag, gegen den sie steht. */
  betragCent: number;
  /** Die Differenz, immer groesser als null. */
  luecke: number;
  /**
   * `ohne_umsatzsteuer`: die Zeilen ergeben genau den Betrag der Rechnung
   * ohne Umsatzsteuer. Dann fehlt keine Zeile, sondern die Steuer, und der
   * Hinweis kann das sagen (ADR 0358, Punkt 7). Fehlt das Feld, ist es eine
   * Luecke in der Erfassung wie bisher.
   *
   * Ein getippter Betrag wird dabei nie umgerechnet: was der Vermieter
   * geschrieben hat, bleibt stehen.
   */
  art?: 'ohne_umsatzsteuer';
};

/**
 * Bleiben die Zeilen unter dem Rechnungsbetrag?
 *
 * `null` heisst: kein Hinweis. Das ist der Normalfall und umfasst drei Faelle
 * -- die Summe stimmt, die Summe ist groesser (darum kuemmert sich der
 * Mangel), oder es laesst sich nicht vergleichen, weil ein Betrag fehlt oder
 * keine ganze Zahl in Cent ist.
 *
 * **Keine Toleranz.** Cent sind ganze Zahlen (Regel 1, ADR 0004), und eine
 * Rundung gibt es hier nicht zu verzeihen: beide Werte stehen so auf dem
 * Blatt. Wer eine Spanne einfuehrt, verschluckt genau die kleinen Luecken, an
 * denen eine vergessene Zeile zu erkennen ist.
 */
export function zeilenluecke(
  betraegeCent: readonly (number | null)[],
  bruttobetragCent: number | null,
  /**
   * Der Betrag der Rechnung ohne Umsatzsteuer laut Lesung
   * (`nettobetragDerLesung`). Ergeben die Zeilen genau ihn, traegt die Luecke
   * die Art `ohne_umsatzsteuer`. Null oder fehlend: keine Aussage dazu.
   */
  nettobetragCent: number | null = null,
): Zeilenluecke | null {
  if (bruttobetragCent === null || !Number.isSafeInteger(bruttobetragCent)) return null;
  if (betraegeCent.length === 0) return null;
  if (betraegeCent.some((b) => b === null || !Number.isSafeInteger(b))) return null;

  const summeCent = (betraegeCent as readonly number[]).reduce((n, b) => n + b, 0);
  if (summeCent >= bruttobetragCent) return null;

  const luecke = { summeCent, betragCent: bruttobetragCent, luecke: bruttobetragCent - summeCent };
  return nettobetragCent !== null && Number.isSafeInteger(nettobetragCent) && summeCent === nettobetragCent
    ? { ...luecke, art: 'ohne_umsatzsteuer' }
    : luecke;
}

/**
 * Der Betrag der Rechnung ohne Umsatzsteuer, wie die Lesung ihn fuehrt.
 * ADR 0358, Punkt 7. Rein.
 *
 * Der gelesene Nettobetrag, wenn es ihn gibt. Sonst der Rechnungsbetrag
 * minus die gelesene Umsatzsteuer, wenn das Blatt sie ausweist. Sonst null:
 * dann laesst sich nicht sagen, ob die Zeilen netto stehen.
 */
export function nettobetragDerLesung(
  nettobetragCent: number | null | undefined,
  bruttobetragCent: number | null | undefined,
  /** Die Betraege der Umsatzsteuer vom Blatt, je Satz. Leer: keine gelesen. */
  umsatzsteuerCent: readonly (number | null)[],
): number | null {
  if (nettobetragCent != null && Number.isSafeInteger(nettobetragCent)) return nettobetragCent;
  if (bruttobetragCent == null || !Number.isSafeInteger(bruttobetragCent)) return null;
  if (umsatzsteuerCent.length === 0 || umsatzsteuerCent.some((b) => b === null || !Number.isSafeInteger(b))) return null;
  return bruttobetragCent - (umsatzsteuerCent as readonly number[]).reduce((n, b) => n + b, 0);
}

/**
 * Summe der Kostenzeilen und der Rest zum Gesamtbetrag, fuer die Anzeige.
 *
 * Fuer die Zusammenfassung nach dem Speichern (Issue #799): die Oberflaeche
 * rechnet nie (#511), also kommt beides vom Server. Anders als
 * `zeilenluecke` ist das kein Hinweis, sondern eine Zahl, die immer dasteht:
 * auch 0, und auch ein negativer Rest, wenn alte Daten mehr Zeilen als
 * Gesamtbetrag tragen.
 *
 * Ohne Zeile beide null: dann gibt es nichts zusammenzufassen. Ohne
 * Gesamtbetrag nur der Rest null.
 */
export function zeilensummen(
  zeilen: readonly { betrag_cent: number }[],
  bruttobetragCent: number | null,
): { summe_positionen_cent: number | null; nicht_uebernommen_cent: number | null } {
  if (zeilen.length === 0) return { summe_positionen_cent: null, nicht_uebernommen_cent: null };
  const summe = zeilen.reduce((n, z) => n + z.betrag_cent, 0);
  return {
    summe_positionen_cent: summe,
    nicht_uebernommen_cent: bruttobetragCent === null ? null : bruttobetragCent - summe,
  };
}

// --- Zwei Pruefwerte statt einem, ADR 0319 ------------------------------------
//
// Eine Hausgeldabrechnung nennt zwei Summen, die etwas Verschiedenes sagen:
// die Zwischensumme der umlegbaren Kosten und den Betrag aller Ausgaben. Bis
// zum 2026-10-07 gab es nur den Vergleich mit dem zweiten, und wer die nicht
// umlagefaehigen Zeilen entfernte, bekam fuer immer eine Luecke gemeldet, die
// keine war (Issue #789). Jetzt wird jede Summe gegen die Zeilen gehalten, die
// zu ihr gehoeren.
//
// **Keine Zeile faellt still heraus.** Eine Zeile ohne Kostenart zaehlt mit
// und wird gezaehlt; eine ohne Betrag kann nicht in die Summe und wird
// ebenfalls gezaehlt. Die Oberflaeche hat die Zeilen ohne Kostenart bisher
// weggefiltert, und daraus entstand die Zahl, die in Notiz 20 stand.
//
// Zwei Hinweise, keine Sperre, aus dem Grund oben. Die Gegenrichtung beim
// Rechnungsbetrag bleibt ein Mangel in `maengel()`; hier wird sie nur
// ausgewiesen.

/** Eine Zeile, wie sie in die Pruefwerte eingeht. */
export type Pruefzeile = {
  betragCent: number | null;
  /** Leer oder null: ohne Kostenart. Zaehlt trotzdem. */
  kostenartCode: string | null;
  /**
   * Wahr, wenn sie in einem Abschnitt steht, den das Blatt umlegbar nennt
   * (`imUmlegbarenAbschnitt` in lib/abschnitte.ts). Nach dem Abschnitt, nicht
   * nach dem Schluessel: wer beim Abrechnungsdienst „nicht umlagefaehig“
   * antwortet, hat damit keine Zeile verloren (ADR 0319, Folgen 2026-10-07).
   */
  imUmlegbarenAbschnitt: boolean;
};

/** Ein Pruefwert. Alle Betraege in ganzen Cent. */
export type Summenpruefung = {
  /** Die Summe der gezaehlten Zeilen. */
  summeCent: number;
  /** Der Wert vom Blatt, gegen den sie steht. */
  sollCent: number;
  /**
   * Soll minus Summe. Null heisst: geht auf. Groesser null: es fehlt etwas;
   * kleiner null: die Zeilen ergeben mehr als das Blatt.
   */
  differenzCent: number;
  /** Wie viele Zeilen in der Summe stecken. */
  zeilen: number;
  /** Davon ohne Kostenart, mitgezaehlt. */
  ohneKostenart: number;
  /** Zeilen ohne Betrag: nicht in der Summe, aber genannt. */
  ohneBetrag: number;
};

/** Beide Pruefwerte. Null heisst: nicht zu vergleichen. */
export type Summenpruefungen = {
  /** Die Zeilen der umlegbaren Abschnitte gegen deren Zwischensumme. */
  umlegbar: Summenpruefung | null;
  /** Alle Zeilen gegen den Rechnungsbetrag. */
  gesamt: Summenpruefung | null;
};

/**
 * Ein Pruefwert: die Zeilen gegen einen Wert vom Blatt. Rein.
 *
 * Null, wenn der Wert fehlt oder keine ganze Zahl in Cent ist. Keine
 * Toleranz, aus dem Grund wie bei `zeilenluecke`.
 */
export function summenpruefung(zeilen: readonly Pruefzeile[], sollCent: number | null): Summenpruefung | null {
  if (sollCent === null || !Number.isSafeInteger(sollCent)) return null;
  let summeCent = 0;
  let gezaehlt = 0;
  let ohneKostenart = 0;
  let ohneBetrag = 0;
  for (const z of zeilen) {
    if (z.betragCent === null || !Number.isSafeInteger(z.betragCent)) {
      ohneBetrag += 1;
      continue;
    }
    summeCent += z.betragCent;
    gezaehlt += 1;
    if (z.kostenartCode === null || z.kostenartCode.trim() === '') ohneKostenart += 1;
  }
  return { summeCent, sollCent, differenzCent: sollCent - summeCent, zeilen: gezaehlt, ohneKostenart, ohneBetrag };
}

/**
 * Beide Pruefwerte einer Rechnung. Rein. ADR 0319, Punkt 6.
 *
 * Gegen die Zwischensumme stehen die Zeilen, die im umlegbaren Abschnitt
 * stehen, gleich welcher Schluessel an ihnen steht (ADR 0319, Folgen vom
 * 2026-10-07 zu Punkt 6). Ohne Zwischensumme der umlegbaren Abschnitte gibt es
 * den ersten Wert nicht.
 */
export function summenpruefungen(
  zeilen: readonly Pruefzeile[],
  zwischensummeUmlegbarCent: number | null,
  rechnungsbetragCent: number | null,
): Summenpruefungen {
  return {
    umlegbar: summenpruefung(zeilen.filter((z) => z.imUmlegbarenAbschnitt), zwischensummeUmlegbarCent),
    gesamt: summenpruefung(zeilen, rechnungsbetragCent),
  };
}
