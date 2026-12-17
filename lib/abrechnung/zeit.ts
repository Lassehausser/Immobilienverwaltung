// Die Zeitachse der Abrechnung.
//
// Zwei Aufgaben, die beide daran haengen, wer wann wo gewohnt hat:
//
//   personengewichte()  Gewichte fuer die Umlage nach Personen. Zaehlt in
//                       Personentagen und setzt eine leerstehende Wohnung nach
//                       ADR 0026 mit dem Hausdurchschnitt an.
//   verteileAufZeiten() Der zweite Schritt des Umlagewegs: der Anteil einer
//                       Wohnung wird zeitanteilig auf die Mietverhaeltnisse
//                       darin geteilt. Wechselt der Mieter im Juni, traegt
//                       jeder seinen Teil des Jahres.
//
// AGENTS.md Regel 2: keine Abhaengigkeiten, reine Funktionen.
// Regel 1: kein Fliesskomma. Wie das trotz des Hausdurchschnitts von etwa
// 1,5 Personen gelingt, steht bei personengewichte().

import { anteil, verteile, type Verteilung } from './geld';

/** Ein Tag im Format JJJJ-MM-TT. */
export type Tag = string;

/** Ein Zeitraum, beide Enden eingeschlossen. */
export type Zeitraum = { von: Tag; bis: Tag };

/**
 * Wie viele Personen in einem Zeitraum in einer Wohnung gelebt haben.
 *
 * In Hundertsteln, damit auch anteilige Bewohner abgebildet werden koennen:
 * zwei Personen sind 200, ein Kind das etwa die Haelfte des Jahres bei den
 * Eltern wohnt ist 50. Ganze Zahlen, damit nirgends mit Fliesskomma gerechnet
 * wird (AGENTS.md Regel 1).
 *
 * Ist die Anwesenheit zeitlich klar abgegrenzt, ist ein eigener Zeitraum
 * genauer als ein Bruchteil: ein Kind, das von Januar bis Maerz da ist,
 * gehoert als Zeitraum erfasst. Der Bruchteil ist fuer die Faelle, in denen
 * sich das nicht sauber trennen laesst.
 */
export type Belegung = Zeitraum & { personenHundertstel: number };

export type EinheitBelegung = {
  einheitId: string;
  /** Bewohnte Zeiten. Luecken dazwischen sind Leerstand. */
  belegungen: Belegung[];
};

// --- Kalender ---------------------------------------------------------------

/**
 * Ein Datum als fortlaufende Tagesnummer.
 *
 * Ueber UTC gerechnet, damit Sommerzeit keine Rolle spielt: sonst haette ein
 * Zeitraum ueber die Zeitumstellung hinweg 23 oder 25 Stunden und die
 * Tagesdifferenz waere gebrochen.
 */
function tagesnummer(t: Tag): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t);
  if (!m) throw new Error(`"${t}" ist kein Datum im Format JJJJ-MM-TT.`);
  const [jahr, monat, tag] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const zeit = Date.UTC(jahr, monat - 1, tag);
  const zurueck = new Date(zeit);
  if (
    zurueck.getUTCFullYear() !== jahr ||
    zurueck.getUTCMonth() !== monat - 1 ||
    zurueck.getUTCDate() !== tag
  ) {
    throw new Error(`"${t}" gibt es nicht im Kalender.`);
  }
  return zeit / 86_400_000;
}

/** Zahl der Tage eines Zeitraums, beide Enden eingeschlossen. */
export function tage(z: Zeitraum): number {
  const von = tagesnummer(z.von);
  const bis = tagesnummer(z.bis);
  if (bis < von) throw new Error(`Der Zeitraum ${z.von} bis ${z.bis} endet vor seinem Beginn.`);
  return bis - von + 1;
}

export type AnteilImZeitraum = {
  /** Der Teil des Betrags, der auf den Zeitraum faellt. */
  betragCent: number;
  /** Tage des Leistungszeitraums, die im Zeitraum liegen. */
  tage: number;
  /** Tage des ganzen Leistungszeitraums. */
  tageGesamt: number;
};

/**
 * Der Teil eines Betrags, der nach Tagen auf einen Zeitraum faellt.
 *
 * Fuer das Leistungsprinzip (ADR 0290, Issue #667): eine Versicherung vom
 * 01.07.2024 bis 30.06.2025 zaehlt in der Abrechnung 2024 mit 184 von 365
 * Tagen, in 2025 mit den uebrigen 181 -- und nicht in beiden voll.
 *
 * Abgeschnitten wie jeder Anteil (geld.ts). Was dabei an Cent bleibt, faellt
 * hier in keinen Zeitraum. Die Abrechnung und die Finanzen teilen seit dem
 * 2026-10-18 ueber `anteilImJahrOhneVerlust`, das diesen Cent einem Jahr
 * gibt (ADR 0290, Folgen; Lasse, Frage 61).
 * Liegt der Leistungszeitraum ganz im Zeitraum, bleibt der Betrag, wie er
 * ist; beruehrt er ihn nicht, ist der Anteil null.
 */
export function anteilImZeitraum(betragCent: number, leistung: Zeitraum, zeitraum: Zeitraum): AnteilImZeitraum {
  const tageGesamt = tage(leistung);
  const von = leistung.von > zeitraum.von ? leistung.von : zeitraum.von;
  const bis = leistung.bis < zeitraum.bis ? leistung.bis : zeitraum.bis;
  const innen = bis < von ? 0 : tage({ von, bis });
  return {
    betragCent: innen === tageGesamt ? betragCent : anteil(betragCent, innen, tageGesamt),
    tage: innen,
    tageGesamt,
  };
}

/**
 * Teilt einen Betrag nach Tagen auf aufeinanderfolgende Zeitraeume, **ohne
 * dass ein Cent verloren geht** (ADR 0398, Punkt 5; ADR 0290, Folgen vom
 * 2026-10-18; Lasse, Fragen 54 und 61). Rein.
 *
 * Jeder Teil ist zuerst der abgeschnittene Anteil nach Tagen wie in
 * `anteilImZeitraum`. Die Cent, die dann zum ganzen Betrag fehlen, gehen je
 * einer an die Teile mit der niedrigsten Summe, die kleinste zuerst, bei
 * gleicher Summe der fruehere Zeitraum. Es fehlen immer weniger Cent, als
 * es Teile gibt, so bekommt kein Teil mehr als einen Cent und keiner liegt
 * mehr als einen Cent neben seinem genauen Wert. Eine Versicherung ueber
 * 1.200 € vom 01.07. bis 30.06.: 604,93 € und 595,07 €.
 *
 * Bei einer Gutschrift gilt dasselbe fuer den Betrag ohne Vorzeichen, damit
 * die Teile einer Gutschrift die gespiegelten Teile derselben Rechnung sind.
 *
 * `zeitraeume` folgen aufeinander. Decken sie den Leistungszeitraum nicht
 * ganz ab, wird nichts nachverteilt.
 *
 * Nur fuer das Teilen einer Rechnung auf Abrechnungszeitraeume. Die
 * Verteilung innerhalb eines Zeitraums auf die Mieter bleibt bei ADR 0025:
 * dort traegt der Vermieter den Rest (`verteile`).
 */
export function teileUeberZeitraeume(betragCent: number, leistung: Zeitraum, zeitraeume: readonly Zeitraum[]): number[] {
  const gesamt = tage(leistung);
  const innen = zeitraeume.map((z) => {
    const von = leistung.von > z.von ? leistung.von : z.von;
    const bis = leistung.bis < z.bis ? leistung.bis : z.bis;
    return bis < von ? 0 : tage({ von, bis });
  });
  const negativ = betragCent < 0;
  const betrag = negativ ? -betragCent : betragCent;
  const teile = innen.map((t) => (t === gesamt ? betrag : anteil(betrag, t, gesamt)));
  if (innen.reduce((a, b) => a + b, 0) === gesamt) {
    const rest = betrag - teile.reduce((a, b) => a + b, 0);
    const reihe = teile
      .map((_, i) => i)
      .filter((i) => innen[i] > 0)
      .sort((a, b) => teile[a] - teile[b] || a - b);
    for (let n = 0; n < rest && n < reihe.length; n += 1) teile[reihe[n]] += 1;
  }
  return negativ ? teile.map((t) => (t === 0 ? 0 : -t)) : teile;
}

/** Ein Tag um ganze Jahre verschoben. Den 29. Februar verschiebt es nicht. */
function umJahre(t: Tag, jahre: number): Tag {
  return `${String(Number(t.slice(0, 4)) + jahre).padStart(4, '0')}${t.slice(4)}`;
}

/** Der Tag vor `t`. */
function tagVor(t: Tag): Tag {
  const d = new Date((tagesnummer(t) - 1) * 86_400_000);
  return `${String(d.getUTCFullYear()).padStart(4, '0')}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}

/**
 * Der Teil eines Betrags, der nach Tagen auf ein Abrechnungsjahr faellt, so
 * dass die Teile ueber alle Jahre, die der Leistungszeitraum beruehrt,
 * zusammen den ganzen Betrag ergeben (`teileUeberZeitraeume`). Fuer das
 * Leistungsprinzip in Abrechnung und Finanzen (ADR 0290, ADR 0398, Punkt 5).
 *
 * Die Nachbarjahre sind `zeitraum` um ganze Jahre verschoben; so beginnt
 * jedes am selben Tag wie das Abrechnungsjahr des Hauses. Ist `zeitraum`
 * kein ganzes Jahr, oder beginnt er am 29. Februar, gibt es kein solches
 * Raster; dann gilt der abgeschnittene Anteil aus `anteilImZeitraum`.
 */
export function anteilImJahrOhneVerlust(betragCent: number, leistung: Zeitraum, zeitraum: Zeitraum): number {
  const einfach = anteilImZeitraum(betragCent, leistung, zeitraum);
  if (einfach.tage === 0 || einfach.tage === einfach.tageGesamt) return einfach.betragCent;
  if (zeitraum.von.slice(5) === '02-29' || zeitraum.bis !== tagVor(umJahre(zeitraum.von, 1))) return einfach.betragCent;
  let k = Number(leistung.von.slice(0, 4)) - Number(zeitraum.von.slice(0, 4));
  if (umJahre(zeitraum.von, k) > leistung.von) k -= 1;
  const erstes = k;
  const jahre: Zeitraum[] = [];
  for (; umJahre(zeitraum.von, k) <= leistung.bis; k += 1) {
    jahre.push({ von: umJahre(zeitraum.von, k), bis: tagVor(umJahre(zeitraum.von, k + 1)) });
  }
  return teileUeberZeitraeume(betragCent, leistung, jahre)[-erstes];
}

/**
 * Das Ende der Abrechnungsfrist zu einem Zeitraumende, ADR 0229.
 *
 * Derselbe Tag ein Jahr spaeter. Gibt es ihn im Folgejahr nicht — das kann nur
 * der 29. Februar sein —, gilt der letzte Tag des Monats, also der 28.
 * Februar. So rechnet auch die generierte Spalte `abrechnung.frist_ende`
 * (`zeitraum_bis + interval '1 year'`): Postgres setzt einen weggefallenen Tag
 * auf das Monatsende. Im Zweifel die fruehere Frist.
 *
 * Auf der Zeichenkette gerechnet und nicht ueber `Date`: `setUTCFullYear`
 * machte aus dem 29. Februar den 1. Maerz, und eine Ortszeit hat hier nichts
 * zu suchen.
 */
export function fristEnde(bis: Tag): Tag {
  tagesnummer(bis); // weist ein Datum ab, das es nicht gibt
  const jahr = String(Number(bis.slice(0, 4)) + 1).padStart(4, '0');
  const monatUndTag = bis.slice(5) === '02-29' ? '02-28' : bis.slice(5);
  return `${jahr}-${monatUndTag}`;
}

/** Schnittmenge zweier Zeitraeume als Tagesnummern, oder null. */
function schnitt(a: [number, number], b: [number, number]): [number, number] | null {
  const von = Math.max(a[0], b[0]);
  const bis = Math.min(a[1], b[1]);
  return von <= bis ? [von, bis] : null;
}

/**
 * Der Teil eines Zeitraums, der in einen Rahmen faellt, beide Enden
 * eingeschlossen; null, wenn sie sich nicht beruehren. Dieselbe Abgrenzung wie
 * in `verteileAufZeiten`: ein Mietverhaeltnis, auf den Zeitraum einer
 * Abrechnung oder einer Rechnung beschnitten. Wirft bei einem Tag, den es
 * nicht gibt, und bei einem Zeitraum, der vor seinem Beginn endet.
 */
export function zeitraumImRahmen(z: Zeitraum, rahmen: Zeitraum): Zeitraum | null {
  const a: [number, number] = [tagesnummer(z.von), tagesnummer(z.bis)];
  const b: [number, number] = [tagesnummer(rahmen.von), tagesnummer(rahmen.bis)];
  if (a[1] < a[0]) throw new Error(`Der Zeitraum ${z.von} bis ${z.bis} endet vor seinem Beginn.`);
  if (b[1] < b[0]) throw new Error(`Der Zeitraum ${rahmen.von} bis ${rahmen.bis} endet vor seinem Beginn.`);
  const s = schnitt(a, b);
  if (s === null) return null;
  return { von: s[0] === a[0] ? z.von : rahmen.von, bis: s[1] === a[1] ? z.bis : rahmen.bis };
}

function ggT(a: number, b: number): number {
  return b === 0 ? a : ggT(b, a % b);
}

function kgV(a: number, b: number): number {
  return (a / ggT(a, b)) * b;
}

// --- Personengewichte -------------------------------------------------------

/**
 * Gewichte fuer die Umlage nach Personen, in Personentagen.
 *
 * Gerechnet wird mit Hundertstel-Personen, damit anteilige Bewohner moeglich
 * sind. Die Skala hebt sich bei der Verteilung heraus, weil nur die
 * Verhaeltnisse zaehlen.
 *
 * Eine leerstehende Wohnung faellt nicht heraus, sondern zaehlt mit dem
 * Durchschnitt der im selben Zeitraum bewohnten Wohnungen (ADR 0026). Der
 * Durchschnitt ist meist gebrochen, etwa 1,5 bei zwei bewohnten Wohnungen mit
 * zwei und einer Person.
 *
 * Damit trotzdem nirgends mit Fliesskomma gerechnet wird, werden alle Gewichte
 * mit einem gemeinsamen Faktor hochskaliert: dem kleinsten gemeinsamen
 * Vielfachen der Anzahl bewohnter Wohnungen ueber alle Abschnitte. Ein Anteil
 * von einem Drittel wird so zu einer ganzen Zahl. Der Faktor kuerzt sich bei
 * der Verteilung wieder heraus, weil nur die Verhaeltnisse zaehlen.
 *
 * Der Zeitraum wird in Abschnitte zerlegt, in denen sich die Belegung nicht
 * aendert. Zieht im Juni jemand aus, gibt es zwei Abschnitte mit
 * unterschiedlichem Hausdurchschnitt.
 */
export type Personengewichte = {
  /** Gewicht je Wohnung in skalierten Personentagen. */
  gewichte: Record<string, number>;
  /**
   * Tage je Wohnung, fuer die keine Belegung angegeben ist.
   *
   * Sie werden als Leerstand gerechnet. Das kann richtig sein oder heissen,
   * dass eine Angabe fehlt, und das laesst sich von aussen nicht
   * unterscheiden. Deshalb wird es ausgewiesen, damit der Nutzer gefragt
   * werden kann, statt dass das System raet.
   */
  tageOhneAngabe: Record<string, number>;
  /**
   * Der gemeinsame Faktor, mit dem alle Gewichte hochskaliert sind. Ein
   * Gewicht ist Personen in Hundertsteln mal Tage mal dieser Faktor. Fuer die
   * Verteilung kuerzt er sich heraus; wer ein Gewicht als Personen zeigen
   * will, braucht ihn (ADR 0246).
   */
  faktor: number;
};

export function personengewichte(
  zeitraum: Zeitraum,
  einheiten: EinheitBelegung[],
): Personengewichte {
  const von = tagesnummer(zeitraum.von);
  const bis = tagesnummer(zeitraum.bis);
  if (bis < von) throw new Error(`Der Zeitraum ${zeitraum.von} bis ${zeitraum.bis} endet vor seinem Beginn.`);

  const gesehen = new Set<string>();
  for (const e of einheiten) {
    if (gesehen.has(e.einheitId)) {
      throw new Error(
        `Die Einheit ${e.einheitId} kommt zweimal vor. Ihre Belegung würde doppelt zählen.`,
      );
    }
    gesehen.add(e.einheitId);

    // Befund aus der Durchsicht: ueberschneidende Belegungen derselben Wohnung
    // wurden stillschweigend zur zuerst notierten aufgeloest. Das ist ein
    // Datenfehler und keine Rechenaufgabe, genau wie bei den
    // Mietverhaeltnissen in verteileAufZeiten. Die Datenbank verhindert es
    // ueber einen Constraint auf personenzahl_zeitraum, auch fuer einen
    // einzigen Tag.
    const spannen = e.belegungen.map((b) => [tagesnummer(b.von), tagesnummer(b.bis)] as [number, number]);
    for (let i = 0; i < spannen.length; i++) {
      for (let j = i + 1; j < spannen.length; j++) {
        const ueberschneidung = schnitt(spannen[i], spannen[j]);
        if (ueberschneidung) {
          const tage = ueberschneidung[1] - ueberschneidung[0] + 1;
          throw new Error(
            // Katalog U150 (ADR 0334). Kennung und Tage macht der Server lesbar.
            `In der Einheit ${e.einheitId} überschneiden sich zwei Angaben zur Personenzahl, `
              + `${e.belegungen[i].von} bis ${e.belegungen[i].bis} und ${e.belegungen[j].von} bis ${e.belegungen[j].bis}. `
              + `Die frühere muss ${tage} Tag(e) früher enden oder die spätere ${tage} Tag(e) später beginnen.`,
          );
        }
      }
    }

    for (const b of e.belegungen) {
      if (!Number.isSafeInteger(b.personenHundertstel) || b.personenHundertstel < 0) {
        throw new Error(
          `Die Personenzahl in ${e.einheitId} ist ${b.personenHundertstel} Hundertstel. ` +
            'Sie muss eine ganze Zahl von null an sein, also etwa 200 für zwei Personen ' +
            'oder 50 fuer einen halben.',
        );
      }
      tage(b); // prueft die Daten und die Richtung
    }
  }

  // Abschnittsgrenzen: ueberall dort, wo eine Belegung beginnt oder endet.
  const grenzen = new Set<number>([von, bis + 1]);
  for (const e of einheiten) {
    for (const b of e.belegungen) {
      const s = schnitt([tagesnummer(b.von), tagesnummer(b.bis)], [von, bis]);
      if (s) {
        grenzen.add(s[0]);
        grenzen.add(s[1] + 1);
      }
    }
  }
  const punkte = [...grenzen].filter((p) => p >= von && p <= bis + 1).sort((a, b) => a - b);

  type Abschnitt = { tage: number; personen: Map<string, number>; leere: string[]; summe: number; bewohnt: number };
  const abschnitte: Abschnitt[] = [];

  for (let i = 0; i < punkte.length - 1; i++) {
    const start = punkte[i];
    const anzahlTage = punkte[i + 1] - start;
    if (anzahlTage <= 0) continue;

    const personen = new Map<string, number>();
    const leere: string[] = [];
    let summe = 0;
    let bewohnt = 0;

    for (const e of einheiten) {
      const treffer = e.belegungen.find(
        (b) => tagesnummer(b.von) <= start && start <= tagesnummer(b.bis),
      );
      if (treffer) {
        personen.set(e.einheitId, treffer.personenHundertstel);
        summe += treffer.personenHundertstel;
        bewohnt += 1;
      } else {
        leere.push(e.einheitId);
      }
    }
    abschnitte.push({ tage: anzahlTage, personen, leere, summe, bewohnt });
  }

  // Skalierungsfaktor: nur noetig, wo eine Wohnung leersteht und der
  // Durchschnitt gebrochen sein kann.
  let faktor = 1;
  for (const a of abschnitte) {
    if (a.leere.length > 0 && a.bewohnt > 0) faktor = kgV(faktor, a.bewohnt);
  }

  const gewichte: Record<string, number> = {};
  const tageOhneAngabe: Record<string, number> = {};
  for (const e of einheiten) {
    gewichte[e.einheitId] = 0;
    tageOhneAngabe[e.einheitId] = 0;
  }

  for (const a of abschnitte) {
    // Jeder Tag ohne Angabe wird gezaehlt, auch in Abschnitten ohne Bewohner.
    // So laesst sich hinterher fragen, ob die Wohnung wirklich leerstand.
    for (const id of a.leere) tageOhneAngabe[id] += a.tage;

    // Stehen alle Wohnungen leer, gibt es keine Mieter und nichts zu verteilen
    // (ADR 0026). Der Abschnitt traegt zu keinem Gewicht bei.
    if (a.bewohnt === 0) continue;

    for (const [id, p] of a.personen) {
      gewichte[id] += p * a.tage * faktor;
    }
    for (const id of a.leere) {
      // Hausdurchschnitt: summe / bewohnt. Die Division geht auf, weil der
      // Faktor ein Vielfaches von bewohnt ist.
      gewichte[id] += (a.summe * a.tage * faktor) / a.bewohnt;
    }
  }

  for (const [id, g] of Object.entries(gewichte)) {
    if (!Number.isSafeInteger(g)) {
      throw new Error(
        `Das Personengewicht für ${id} ist zu gross, um exakt gerechnet zu werden (${g}).`,
      );
    }
  }
  return { gewichte, tageOhneAngabe, faktor };
}

// --- Zweiter Schritt: Wohnung auf Mietverhaeltnisse -------------------------

export type MietverhaeltnisZeit = { id: string; von: Tag; bis: Tag };

export type ZeitanteilErgebnis = Verteilung & {
  /** Dieselbe Reihenfolge wie die uebergebenen Mietverhaeltnisse. */
  mietverhaeltnisIds: string[];
  /** Tage des Zeitraums, in denen die Wohnung leer stand. */
  leerstandstage: number;
  /**
   * Der Teil von `rest`, der auf Leerstand faellt (ADR 0026). Was von `rest`
   * bleibt, ist Rundung (ADR 0025). Fuer die Anzeige getrennt, gerechnet wird
   * mit `rest` wie bisher (Issue #1563).
   */
  leerstandCent: number;
};

/**
 * Teilt den Anteil einer Wohnung zeitanteilig auf die Mietverhaeltnisse darin.
 *
 * Gewichtet wird nach Tagen. Was auf Leerstand entfaellt, bleibt als Rest beim
 * Vermieter, genau wie die Rundungsdifferenz (ADR 0025 und ADR 0026).
 *
 * Ueberlappen sich zwei Mietverhaeltnisse derselben Wohnung, ist das ein
 * Datenfehler und keine Rechenaufgabe: die Datenbank verhindert es ueber einen
 * Constraint, und hier wird es abgewiesen statt still doppelt zu zaehlen.
 */
export function verteileAufZeiten(
  betragCent: number,
  zeitraum: Zeitraum,
  mietverhaeltnisse: MietverhaeltnisZeit[],
): ZeitanteilErgebnis {
  const von = tagesnummer(zeitraum.von);
  const bis = tagesnummer(zeitraum.bis);
  if (bis < von) throw new Error(`Der Zeitraum ${zeitraum.von} bis ${zeitraum.bis} endet vor seinem Beginn.`);
  const gesamtTage = bis - von + 1;

  const spannen = mietverhaeltnisse.map((m) => {
    const s = schnitt([tagesnummer(m.von), tagesnummer(m.bis)], [von, bis]);
    return { id: m.id, spanne: s, tage: s ? s[1] - s[0] + 1 : 0 };
  });

  for (let i = 0; i < spannen.length; i++) {
    for (let j = i + 1; j < spannen.length; j++) {
      const a = spannen[i];
      const b = spannen[j];
      if (a.spanne && b.spanne && schnitt(a.spanne, b.spanne)) {
        const u = schnitt(a.spanne, b.spanne)!;
        const tage = u[1] - u[0] + 1;
        throw new Error(
          // Katalog U150 (ADR 0334). Die Regel fuers Einlesen (ADR 0029) steht
          // im Code, nicht im Satz an den Vermieter.
          `Die Mietverhältnisse ${a.id} und ${b.id} überschneiden sich um ${tage} Tag(e). `
            + `Das ältere muss ${tage} Tag(e) früher enden oder das neuere ${tage} Tag(e) später beginnen.`,
        );
      }
    }
  }

  const belegteTage = spannen.reduce((s, x) => s + x.tage, 0);
  const leerstandstage = gesamtTage - belegteTage;

  // Der Leerstand laeuft als eigenes Gewicht mit. Ohne ihn teilte verteile()
  // durch die Summe der Miettage allein, und die Mieter truegen den Leerstand
  // mit: bei zwei Mietern und einem leeren Monat bekaemen sie die Kosten des
  // ganzen Jahres. Genau das schliesst ADR 0026 aus. Der auf den Leerstand
  // entfallende Anteil wandert zum Rest, also zum Vermieter.
  const v = verteile(betragCent, [...spannen.map((x) => x.tage), leerstandstage]);
  const anteile = v.anteile.slice(0, spannen.length);
  const leerstandsanteil = v.anteile[spannen.length] ?? 0;

  return {
    anteile,
    rest: leerstandsanteil + v.rest,
    mietverhaeltnisIds: spannen.map((x) => x.id),
    leerstandstage,
    leerstandCent: leerstandsanteil,
  };
}

/**
 * Ein Betrag, den der Messdienst fuer einen Nutzungszeitraum in einer Wohnung
 * ausweist, etwa nach einer Zwischenablesung beim Mieterwechsel. ADR 0291.
 */
export type Nutzungsbetrag = Zeitraum & { betragCent: number };

/**
 * Eine selbst abgelesene Menge fuer einen Nutzungszeitraum in einer Wohnung,
 * etwa nach einer Zwischenablesung beim Mieterwechsel. In derselben Skala wie
 * `verbrauchJeEinheit`, ganzzahlig. ADR 0289.
 */
export type Nutzungsmenge = Zeitraum & { menge: number };

/**
 * Macht aus dem Anteil einer Wohnung und ihren Mengen je Nutzungszeitraum
 * Betraege je Nutzungszeitraum, im Verhaeltnis der Mengen. ADR 0289.
 *
 * Danach gehen sie denselben Weg wie die Betraege des Messdienstes
 * (`verteileNachNutzung`): jeder Zeitraum an das Mietverhaeltnis, das ihn
 * beruehrt. Was beim Runden uebrig bleibt, traegt der Vermieter (ADR 0025),
 * ebenso alles, wenn die Wohnung nichts verbraucht hat.
 */
export function betraegeNachMengen(
  anteilCent: number,
  mengen: Nutzungsmenge[],
): { betraege: Nutzungsbetrag[]; rest: number } {
  const v = verteile(anteilCent, mengen.map((m) => m.menge));
  return {
    betraege: mengen.map((m, i) => ({ von: m.von, bis: m.bis, betragCent: v.anteile[i] })),
    rest: v.rest,
  };
}

/**
 * Teilt den Anteil einer Wohnung nach den Betraegen, die der Messdienst je
 * Nutzungszeitraum ausweist, statt nach Tagen. ADR 0291, Issue #668.
 *
 * Zieht der Mieter am 30.06. aus und der Messdienst weist 700 Euro fuer ihn
 * und 300 Euro fuer den Nachmieter aus, traegt jeder genau seinen Betrag --
 * und nicht 497,26 und 502,74 Euro, wie `verteileAufZeiten` nach Tagen
 * ergaebe.
 *
 * Jeder Betrag geht an die Mietverhaeltnisse, die seinen Zeitraum beruehren.
 * Beruehrt ihn eines, bekommt es ihn ganz: der Messdienst hat den Zeitraum
 * diesem Nutzer schon zugeordnet, Tage darin ohne Mietverhaeltnis sind kein
 * Leerstand. Beruehren ihn mehrere, wird er unter ihnen nach den gemeinsamen
 * Tagen geteilt. Beruehrt ihn keines, stand die Wohnung leer, und der Betrag
 * bleibt beim Vermieter (ADR 0026), ebenso jede Rundungsdifferenz.
 *
 * `zeitraum` ist der Abrechnungszeitraum. Er bestimmt nur die Leerstandstage
 * im Ergebnis, wie bei `verteileAufZeiten`, und prueft die Mietverhaeltnisse
 * auf Ueberschneidung.
 */
export function verteileNachNutzung(
  betraege: Nutzungsbetrag[],
  zeitraum: Zeitraum,
  mietverhaeltnisse: MietverhaeltnisZeit[],
): ZeitanteilErgebnis {
  const grund = verteileAufZeiten(0, zeitraum, mietverhaeltnisse);
  const anteile = mietverhaeltnisse.map(() => 0);
  let rest = 0;
  let leerstandCent = 0;

  for (const b of betraege) {
    const von = tagesnummer(b.von);
    const bis = tagesnummer(b.bis);
    if (bis < von) throw new Error(`Der Nutzungszeitraum ${b.von} bis ${b.bis} endet vor seinem Beginn.`);
    const gemeinsam = mietverhaeltnisse.map((m) => {
      const s = schnitt([tagesnummer(m.von), tagesnummer(m.bis)], [von, bis]);
      return s ? s[1] - s[0] + 1 : 0;
    });
    const v = verteile(b.betragCent, gemeinsam);
    v.anteile.forEach((a, i) => { anteile[i] += a; });
    rest += v.rest;
    // Beruehrt kein Mietverhaeltnis den Zeitraum, ist der ganze Betrag Leerstand.
    if (gemeinsam.every((t) => t === 0)) leerstandCent += v.rest;
  }

  return {
    anteile, rest, mietverhaeltnisIds: grund.mietverhaeltnisIds, leerstandstage: grund.leerstandstage, leerstandCent,
  };
}
