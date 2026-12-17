// Was beim Zurueckholen eines entfernten Dokuments zurueckgeschrieben wird.
// ADR 0330.
//
// Rein: aus den Eintraegen des Verlaufs im Fenster eines Entfernens und dem
// heutigen Zustand der beteiligten Belege entsteht ein Plan. Geschrieben wird
// in lib/server/wiederherstellen.ts.
//
// **Welche Eintraege zu diesem Entfernen gehoeren.** Das Fenster allein
// reicht nicht: entfernt der Vermieter zwei Dokumente kurz hintereinander,
// laufen beide Schreibfolgen ineinander. Gesucht wird deshalb von den
// Kennungen aus, die das Entfernen nennt — den entfernten, den geloesten und
// dem Kopf. Ein Eintrag gehoert dazu, wenn er eine dieser Zeilen betrifft
// oder in seinem Vorher-Stand auf eine zeigt. Was dabei geloescht wurde,
// zaehlt danach selbst als gesucht: so kommen die Kaskaden mit, auch ueber
// zwei Stufen. Kennungen sind uuids; ein Wert, der einer gleicht, ist ein
// Verweis auf sie.
//
// **Was der Vermieter seitdem getan hat, bleibt** (ADR 0330, Punkt 3). Ein
// geloestes Blatt, das er bestaetigt, zugeordnet oder berichtigt hat, bleibt
// ein eigenes Dokument; eine Datei, deren Kopf er seitdem angefasst hat, kommt
// als eigenes, ungelesenes Dokument zurueck. Ob angefasst, entscheidet der
// Server und reicht es herein.

/** Ein Eintrag aus `verlauf`, so wie die Tabelle ihn fuehrt. */
export type Verlaufseintrag = {
  id: string;
  tabelle: string;
  zeile_id: string | null;
  vorgang: 'update' | 'delete';
  vorher: Record<string, unknown>;
  am: string;
};

/** Was eine Zeile aus `entfernung` ueber ihr Entfernen sagt. */
export type Entfernungsangaben = {
  kopf: string | null;
  entfernt: readonly string[];
  geloest: readonly string[];
  abgespalten: readonly string[];
};

/**
 * Wie es einem Beleg heute geht, der beim Entfernen beteiligt war und nicht
 * entfernt wurde: unberuehrt, vom Vermieter angefasst, oder nicht mehr da.
 */
export type Belegzustand = 'unberuehrt' | 'angefasst' | 'fehlt';

export type Wiederherstellungsplan = {
  /** Geloeschte Zeilen, in der Reihenfolge, in der sie einzufuegen sind. */
  einfuegen: Array<{ tabelle: string; zeile: Record<string, unknown> }>;
  /**
   * Geaenderte Zeilen. `ganz`: die Zeile bekommt ihren Stand vor dem
   * Entfernen. Sonst nur die Verweise, die das Entfernen geleert hat, und nur
   * dort, wo sie noch leer sind.
   */
  zuruecksetzen: Array<{ tabelle: string; id: string; werte: Record<string, unknown>; ganz: boolean }>;
  /** Belege, deren Lesungen aus der Zeit seit dem Entfernen verworfen werden. */
  lesungenVerwerfen: string[];
  /** Dateien, die aus `entfernt/` an ihren Ort zurueckkommen. */
  dateien: string[];
  /** Die entfernten Dateien, die zurueckkommen. */
  wiederhergestellt: string[];
  /** Was als eigenes Dokument dasteht: zurueckgekommen oder geblieben. */
  eigenstaendig: string[];
  /** Was ungelesen zurueckkommt und gelesen werden muss. */
  neuZuLesen: string[];
  /** Ein Kopf, dessen Blaetter danach neu zu nummerieren und zu vereinigen sind. */
  kopfNeuBestimmen: string | null;
};

/**
 * Spalten, die die Datenbank selbst rechnet und die sich nicht schreiben
 * lassen (`generated always`). `tests/wiederherstellung.test.ts` haelt die
 * Liste gegen die Migrationen.
 */
export const GERECHNET: Readonly<Record<string, readonly string[]>> = {
  abrechnung: ['frist_ende'],
  beleg: ['geltende_art'],
  einheit_messdienstnummer: ['firma_schluessel'],
  kaltmiete_zeitraum: ['gueltigkeit'],
  mietverhaeltnis: ['gueltigkeit'],
  personenzahl_zeitraum: ['gueltigkeit'],
  vorauszahlung_zeitraum: ['gueltigkeit'],
};

/**
 * Tabellen, deren Zeilen ganz zurueckgesetzt werden: die des Dokuments selbst.
 * In jeder anderen hat das Entfernen hoechstens einen Verweis geleert, und nur
 * der kommt zurueck — was der Vermieter dort seitdem geaendert hat, bleibt.
 */
const GANZ = new Set(['beleg', 'beleg_extraktion']);

/**
 * Wie eine ungelesene, eigenstaendige Datei aussieht. Dieselben Felder wie in
 * `macheEigenstaendig` (lib/server/belege.ts) fuer ein Blatt, das nicht
 * bestaetigt ist.
 */
export const UNGELESEN_EIGENSTAENDIG: Readonly<Record<string, unknown>> = {
  teil_von: null,
  seite: null,
  anschluss_grund: null,
  seitenzahl: null,
  seiten_erwartet: null,
  dokumentart: null,
  lieferant: null,
  rechnungsnummer: null,
  rechnungsdatum: null,
  bruttobetrag_cent: null,
  nettobetrag_cent: null,
  ocr_konfidenz: null,
  erfassungsquelle: 'ocr',
};

/** Die Zeile ohne gerechnete Spalten und ohne Beigaben des Verlaufs (`_mieter`). */
export function schreibbar(tabelle: string, zeile: Record<string, unknown>): Record<string, unknown> {
  const weg = new Set(GERECHNET[tabelle] ?? []);
  return Object.fromEntries(
    Object.entries(zeile).filter(([k]) => !weg.has(k) && !k.startsWith('_')),
  );
}

function zeitVon(e: Verlaufseintrag): number {
  return new Date(e.am).getTime();
}

/** Ob irgendein Wert des Vorher-Standes auf eine der Kennungen zeigt. */
function zeigtAuf(vorher: Record<string, unknown>, kennungen: ReadonlySet<string>): boolean {
  return Object.values(vorher).some((w) => typeof w === 'string' && kennungen.has(w));
}

/**
 * Die Eintraege, die von den gesuchten Kennungen aus erreichbar sind.
 *
 * `geloeschteBelege` nennt, welche Belegzeilen dieses Entfernen geloescht hat;
 * die Loeschung eines anderen Belegs gehoert zu einem anderen Entfernen, auch
 * wenn sie auf denselben Kopf zeigt.
 */
function erreichbar(
  eintraege: readonly Verlaufseintrag[],
  gesucht: ReadonlySet<string>,
  ausgeschlossen: ReadonlySet<string>,
  geloeschteBelege: ReadonlySet<string>,
): { dabei: Verlaufseintrag[]; kennungen: Set<string> } {
  const kennungen = new Set(gesucht);
  const dabei = new Set<string>();
  let gewachsen = true;
  while (gewachsen) {
    gewachsen = false;
    for (const e of eintraege) {
      if (dabei.has(e.id)) continue;
      if (e.zeile_id !== null && ausgeschlossen.has(e.zeile_id)) continue;
      if (e.tabelle === 'beleg' && e.vorgang === 'delete' && !geloeschteBelege.has(e.zeile_id ?? '')) continue;
      const trifft = (e.zeile_id !== null && kennungen.has(e.zeile_id)) || zeigtAuf(e.vorher, kennungen);
      if (!trifft) continue;
      dabei.add(e.id);
      if (e.vorgang === 'delete' && e.zeile_id !== null && !kennungen.has(e.zeile_id)) {
        kennungen.add(e.zeile_id);
        gewachsen = true;
      }
    }
  }
  return { dabei: eintraege.filter((e) => dabei.has(e.id)), kennungen };
}

/**
 * Der Plan zum Zurueckholen.
 *
 * `zustand` nennt fuer jeden geloesten Beleg und fuer einen Kopf, der nicht
 * selbst entfernt wurde, wie es ihm heute geht. Fehlt ein Eintrag, gilt er
 * als nicht mehr da.
 */
export function planeWiederherstellung(
  angaben: Entfernungsangaben,
  eintraege: readonly Verlaufseintrag[],
  zustand: ReadonlyMap<string, Belegzustand>,
): Wiederherstellungsplan {
  const sortiert = [...eintraege].sort((a, b) => zeitVon(a) - zeitVon(b) || a.id.localeCompare(b.id));
  const entfernt = new Set(angaben.entfernt);
  const kopf = angaben.kopf;
  const kopfBleibt = kopf !== null && !entfernt.has(kopf);
  // Ein Kopf, der in derselben Handlung abgespalten wurde, ist kein Dokument
  // mehr, an das etwas zurueckkommt: er bleibt fuer sich, wie gewollt, und mit
  // ihm die Blaetter, die dabei frei wurden (Durchsicht zu ADR 0330, Punkt 3).
  const kopfAbgespalten = kopf !== null && angaben.abgespalten.includes(kopf);
  const kopfFrei = !kopfBleibt || (!kopfAbgespalten && zustand.get(kopf!) === 'unberuehrt');

  // Geloeste Blaetter, die der Vermieter angefasst hat oder die fort sind,
  // bleiben, wie sie sind. Abgespaltene ebenso: das war gewollt.
  const bleiben = angaben.geloest.filter((g) => kopfAbgespalten || zustand.get(g) !== 'unberuehrt');
  const ausgeschlossen = new Set([...angaben.abgespalten, ...bleiben]);
  // Ist der Kopf seitdem angefasst, bleibt sein Dokument, wie es jetzt ist:
  // weder er noch seine Blaetter werden zurueckgesetzt.
  if (kopfBleibt && !kopfFrei) ausgeschlossen.add(kopf!);

  const gesucht = new Set<string>([
    ...angaben.entfernt,
    ...angaben.geloest.filter((g) => !ausgeschlossen.has(g)),
    ...(kopfBleibt && kopfFrei ? [kopf!] : []),
  ]);
  const { dabei, kennungen } = erreichbar(sortiert, gesucht, ausgeschlossen, entfernt);

  // Blaetter eines angefassten Kopfes: ihre Umnummerierung bleibt.
  const nichtZurueck = (e: Verlaufseintrag) =>
    kopfBleibt && !kopfFrei && e.vorgang === 'update' && e.tabelle === 'beleg' && e.vorher.teil_von === kopf;

  // Eine entfernte Datei, die an einem Kopf hing, der nicht frei ist, kommt
  // als eigenes Dokument zurueck, ohne ihre Lesung und ohne das, was an ihr
  // hing: beides gehoerte zu dem Dokument, an dem sie hing.
  const fuerSich = new Set<string>();
  for (const e of dabei) {
    if (e.tabelle === 'beleg' && e.vorgang === 'delete' && e.vorher.teil_von !== null
      && e.vorher.teil_von !== undefined && !kopfFrei) {
      fuerSich.add(e.zeile_id!);
    }
  }
  const anhangFuerSich = fuerSich.size === 0
    ? new Set<string>()
    : new Set(erreichbar(sortiert, fuerSich, ausgeschlossen, fuerSich).dabei
      .filter((e) => !(e.tabelle === 'beleg' && fuerSich.has(e.zeile_id ?? '')))
      .map((e) => e.id));

  const plan: Wiederherstellungsplan = {
    einfuegen: [],
    zuruecksetzen: [],
    lesungenVerwerfen: [],
    dateien: [],
    wiederhergestellt: [],
    eigenstaendig: [...bleiben.filter((g) => !kopfAbgespalten && zustand.get(g) === 'angefasst')],
    neuZuLesen: [],
    kopfNeuBestimmen: null,
  };

  for (const e of dabei) {
    if (e.vorgang !== 'delete' || anhangFuerSich.has(e.id) || nichtZurueck(e)) continue;
    let zeile = schreibbar(e.tabelle, e.vorher);
    if (e.tabelle === 'beleg' && fuerSich.has(e.zeile_id!)) {
      zeile = { ...zeile, ...UNGELESEN_EIGENSTAENDIG };
      plan.eigenstaendig.push(e.zeile_id!);
      plan.neuZuLesen.push(e.zeile_id!);
    }
    plan.einfuegen.push({ tabelle: e.tabelle, zeile });
    if (e.tabelle === 'beleg') {
      plan.wiederhergestellt.push(e.zeile_id!);
      if (typeof e.vorher.datei_pfad === 'string') plan.dateien.push(e.vorher.datei_pfad);
    }
  }

  // Belege zuerst, Koepfe vor ihren Blaettern: ein Blatt zeigt auf seinen
  // Kopf, und beim Aufteilen geht der Kopf zuletzt. Alles andere in der
  // Reihenfolge des Loeschens, denn eine Kaskade loescht erst die Zeile und
  // dann, was an ihr haengt.
  const istBeleg = (z: { tabelle: string }) => z.tabelle === 'beleg';
  const anBeleg = (z: { zeile: Record<string, unknown> }) => typeof z.zeile.teil_von === 'string';
  plan.einfuegen = [
    ...plan.einfuegen.filter((z) => istBeleg(z) && !anBeleg(z)),
    ...plan.einfuegen.filter((z) => istBeleg(z) && anBeleg(z)),
    ...plan.einfuegen.filter((z) => !istBeleg(z)),
  ];

  // Je Zeile zaehlt der frueheste Stand im Fenster: der vor dem Entfernen.
  const gesehen = new Set<string>();
  for (const e of dabei) {
    if (e.vorgang !== 'update' || e.zeile_id === null || anhangFuerSich.has(e.id) || nichtZurueck(e)) continue;
    const schluessel = `${e.tabelle}:${e.zeile_id}`;
    if (gesehen.has(schluessel)) continue;
    gesehen.add(schluessel);
    if (GANZ.has(e.tabelle)) {
      const werte = schreibbar(e.tabelle, e.vorher);
      delete werte.id;
      plan.zuruecksetzen.push({ tabelle: e.tabelle, id: e.zeile_id, werte, ganz: true });
      continue;
    }
    const werte = Object.fromEntries(
      Object.entries(e.vorher).filter(([k, w]) => k !== 'id' && typeof w === 'string' && kennungen.has(w)),
    );
    if (Object.keys(werte).length > 0) {
      plan.zuruecksetzen.push({ tabelle: e.tabelle, id: e.zeile_id, werte, ganz: false });
    }
  }

  plan.lesungenVerwerfen = [
    ...angaben.geloest.filter((g) => !ausgeschlossen.has(g)),
    ...(kopfBleibt && kopfFrei ? [kopf!] : []),
  ];

  // Ein Dokument, in das etwas zurueckkommt, wird danach neu nummeriert und
  // vereinigt: wenn der Kopf blieb, weil seine Blaetter dazwischen neu
  // gezaehlt wurden; wenn er selbst zurueckkommt, nur wenn ein Blatt fehlt.
  if (kopf !== null && kopfFrei) {
    const zurueckAmKopf = plan.wiederhergestellt.some((k) => k !== kopf && !plan.eigenstaendig.includes(k))
      || angaben.geloest.some((g) => !ausgeschlossen.has(g));
    if (kopfBleibt && zurueckAmKopf) plan.kopfNeuBestimmen = kopf;
    if (!kopfBleibt && bleiben.length > 0 && plan.wiederhergestellt.includes(kopf)) plan.kopfNeuBestimmen = kopf;
  }

  return plan;
}
