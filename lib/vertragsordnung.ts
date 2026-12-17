// Die Vertraege der Einrichtung nach Haus und Wohnung ordnen, und fuer eine
// verlesene Strasse die Schreibweise der Mehrheit vorschlagen. ADR 0235,
// Issue #522.
//
// **Warum es das gibt.** Auf dem Pruefbildschirm der Mietvertraege standen die
// Dokumente in der Reihenfolge des Hochladens. Der Vermieter sprang zwischen
// Haeusern, suchte selbst, was zu einer Wohnung gehoert, und pruefte einen
// alten Vertrag vor dem heutigen. Und ein Lesefehler in der Strasse eines von
// sechs Dokumenten desselben Hauses blieb stehen, obwohl fuenf richtig lasen.
//
// **Was hier entschieden wird**, und nur hier -- die Oberflaeche zeigt die
// Ordnung an und rechnet nicht (ADR 0045):
//
//   1. Haus. Zwei Dokumente gehoeren zusammen, wenn ihre Anschriften nach der
//      einen Regel zueinander passen (ADR 0228, `vergleicheAnschrift`). Wer zu
//      einem Haus im Bestand passt, gehoert zu diesem; das hat der Aufrufer
//      schon gesagt (`bestand_objekt`). Unter den uebrigen ist die
//      Schreibweise mit den meisten Dokumenten der Anker einer Gruppe, und wer
//      zu zwei Ankern passt, steht ohne Zuordnung (ADR 0235, Offene Punkte).
//   2. Wohnung. Nach denselben Zeichen wie beim Wiederfinden im Bestand: Lage
//      (ADR 0213), dieselbe Person oder anschliessende Zeitraeume (ADR 0223),
//      mit denselben Funktionen. Ein Schreiben steht bei dem Vertrag, bei dem
//      es nach ADR 0226 vorbelegt ist.
//   3. Reihenfolge. Haeuser nach Strasse und Hausnummer, Wohnungen nach
//      Geschoss von unten nach oben, in der Wohnung der neueste Vertrag zuerst.
//   4. Mehrheit. Liegt die Strasse eines Dokuments innerhalb der Toleranz von
//      ADR 0213 zu einer Schreibweise, die mindestens zwei andere Dokumente
//      derselben Gruppe uebereinstimmend lesen, die eigene lesen weniger, und
//      gibt es keine zweite solche, wird sie vorgeschlagen -- nie still
//      uebernommen, und nur, solange die Gruppe kein Haus im Bestand hat.
//
// Rein: keine Datenbank, keine Uhr, kein Modell (Regel 3). Verglichen werden
// Zeichenketten, gezaehlt wird im Code.

import {
  hausnummerform, vergleicheAnschrift, vergleicheStrassen, zerlegeStrasse, type Hausanschrift,
} from './anschrift.ts';
import { grundform } from './lesefehler.ts';
import {
  erkenneWohnung, schlageWohnungUeberMieterVor, zerlegeLage,
  type Mietzeit, type Wohnung,
} from './beleg/wiedererkennung.ts';
import { gleichePerson, vollerName, type Person } from './beleg/personen.ts';
import type {
  Ordnungsbeleg, Ordnungshaus, Ordnungswohnung, OhneZuordnung, Strassenmehrheit, Vertragsordnung,
} from './vertrag.ts';

/** Ein Dokument der Station, so viel wie die Ordnung braucht. */
export type Ordnungsdokument = {
  id: string;
  /** Vertrag, Schreiben, oder etwas anderes ohne bestaetigte Art (ADR 0234). */
  art: 'mietvertrag' | 'mietanpassung' | 'anderes';
  /** Ob es gelesen ist. Ungelesen steht es ohne Zuordnung. */
  gelesen: boolean;
  /**
   * Ob jeder Versuch, es zu lesen, gescheitert ist (ADR 0310). Dann steht es
   * ohne Zuordnung mit eigenem Grund und nicht als "noch nicht gelesen".
   */
  nicht_lesbar: boolean;
  /** Uebernommen, als frueherer Vertrag abgelegt, oder als Schreiben angewendet. */
  erledigt: boolean;
  /** Die Anschrift, die das Dokument selbst nennt, wie gelesen. */
  anschrift: Hausanschrift;
  /** Die Lage der Wohnung, wie gelesen. Nur beim Vertrag. */
  lage: string | null;
  etage: string | null;
  beginn: string | null;
  ende: string | null;
  /** Die Mieter des Vertrags, mit Kontakt, fuer "dieselbe Person" (ADR 0223). */
  personen: readonly Person[];
  /**
   * Das Haus im Bestand, zu dem das Dokument gehoert: fest ueber sein
   * Mietverhaeltnis, sonst nach der Anschrift (`sucheHaus`). Null: keines.
   */
  bestand_objekt: string | null;
  /** Die Anschrift passt auf mehrere Haeuser im Bestand, und keines ist gewaehlt. */
  bestand_mehrere: boolean;
  /** Die Wohnung im Bestand: fest ueber das Mietverhaeltnis, sonst vorgeschlagen (ADR 0213, 0223). */
  bestand_einheit: string | null;
  /** Nur beim Schreiben: der Vertrag (Kopf), bei dem es vorbelegt ist (ADR 0226). */
  bei_vertrag: string | null;
};

/** Ein Haus im Bestand, so viel wie die Ordnung braucht. */
export type Ordnungsbestand = {
  id: string;
  strasse: string | null;
  hausnummer: string | null;
  plz: string | null;
  ort: string | null;
  einheiten: readonly {
    id: string;
    bezeichnung: string;
    etage: string | null;
    mietzeiten: readonly Mietzeit[];
  }[];
};

// --- Geschoss ---------------------------------------------------------------

/**
 * Wo ein Geschoss steht, von unten nach oben. Aus dem Schluessel, den
 * `zerlegeLage` bildet (lib/beleg/wiedererkennung.ts). Null: keines gelesen.
 * Bei mehreren Geschossen ("EG+OG1", eine Maisonette) zaehlt das unterste.
 */
export function geschossRang(lage: string | null | undefined, etage: string | null | undefined): number | null {
  const zerlegt = zerlegeLage(lage, etage);
  if (!zerlegt?.geschoss) return null;
  const raenge = zerlegt.geschoss.split('+').map((g) => {
    const m = /^([A-Z]+)(\d*)$/.exec(g);
    if (!m) return null;
    const n = m[2] === '' ? null : Number(m[2]);
    switch (m[1]) {
      case 'KG': return -3;
      case 'UG': return -(n ?? 1) - 1;
      case 'SOUTERRAIN': case 'SOCKEL': case 'TP': return -1;
      case 'EG': return 0;
      case 'HP': return 0.25;
      case 'ZG': return 0.5;
      case 'BEL': return 1;
      case 'OG': return n ?? 1;
      // "n. Geschoss": manche zaehlen das Erdgeschoss mit. Zwischen dem
      // (n-1). und dem n. Obergeschoss.
      case 'GESCHOSS': return (n ?? 1) - 0.5;
      case 'STAFFEL': case 'ATTIKA': return 90;
      case 'DG': return 100 + (n ?? 1) - 1;
      case 'MANSARDE': return 100;
      case 'PENTHOUSE': return 101;
      case 'SPITZBODEN': case 'BODEN': return 110;
      default: return null;
    }
  }).filter((r): r is number => r !== null);
  return raenge.length ? Math.min(...raenge) : null;
}

// --- Haus -------------------------------------------------------------------

/** Die Schreibweise einer Strasse nach der Umformung (docs/fachwissen/anschrift.md). */
function schreibweise(strasse: string | null | undefined): string | null {
  return zerlegeStrasse(strasse)?.ganz ?? null;
}

/** Hat das Dokument Strasse und Hausnummer, an denen sich ein Haus festmachen laesst. */
function mitAnschrift(d: Ordnungsdokument): boolean {
  return schreibweise(d.anschrift.strasse) !== null && hausnummerform(d.anschrift.hausnummer) !== '';
}

/**
 * Die Gruppen der Dokumente ohne Haus im Bestand. ADR 0235, Punkt 2, und der
 * Vorschlag aus den Offenen Punkten: die Schreibweise mit den meisten
 * Dokumenten ist der Anker; ein Dokument wird ein weiterer Anker nur, wenn es
 * zu keinem passt. Ein Dokument, das zu zwei Ankern passt, steht ohne
 * Zuordnung.
 *
 * Die Schreibweise ist hier Strasse und Hausnummer nach der Umformung: "14"
 * und "41" sind zwei Haeuser (ADR 0235, Punkt 7). Zwei Dokumente derselben
 * Schreibweise in zwei Orten passen nicht zueinander (ADR 0228, Punkt 3) und
 * werden zwei Anker.
 *
 * Gibt die Gruppen je Anker zurueck (Schluessel: die Kennung des Ankers).
 */
function gruppiereOhneBestand(
  dokumente: readonly Ordnungsdokument[],
): { gruppen: Map<string, Ordnungsdokument[]>; anker: Map<string, Ordnungsdokument>; doppelt: Ordnungsdokument[] } {
  const schluessel = (d: Ordnungsdokument) => `${schreibweise(d.anschrift.strasse)}|${hausnummerform(d.anschrift.hausnummer)}`;
  const jeSchreibweise = new Map<string, Ordnungsdokument[]>();
  for (const d of dokumente) {
    const k = schluessel(d);
    jeSchreibweise.set(k, [...(jeSchreibweise.get(k) ?? []), d]);
  }
  // Die meisten zuerst; bei Gleichstand entscheidet der Schluessel, damit das
  // Ergebnis nicht an der Reihenfolge des Hochladens haengt.
  const reihe = [...jeSchreibweise.entries()]
    .sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]));

  const passt = (d: Ordnungsdokument, a: Ordnungsdokument) =>
    vergleicheAnschrift(d.anschrift, a.anschrift).stufe === 'passt';
  const anker = new Map<string, Ordnungsdokument>();
  for (const [, liste] of reihe) {
    for (const d of liste) {
      if (![...anker.values()].some((a) => passt(d, a))) anker.set(d.id, d);
    }
  }

  const gruppen = new Map<string, Ordnungsdokument[]>();
  const doppelt: Ordnungsdokument[] = [];
  for (const d of dokumente) {
    const treffer = anker.has(d.id) ? [d.id] : [...anker.entries()].filter(([, a]) => passt(d, a)).map(([k]) => k);
    if (treffer.length !== 1) {
      doppelt.push(d);
      continue;
    }
    gruppen.set(treffer[0], [...(gruppen.get(treffer[0]) ?? []), d]);
  }
  return { gruppen, anker, doppelt };
}

// --- Mehrheit ---------------------------------------------------------------

/**
 * Wie viele Dokumente eine Schreibweise uebereinstimmend lesen: die groesste
 * Teilmenge, deren Postleitzahlen einander nicht widersprechen, wo beide eine
 * lesen. Die Hausnummer ist in der Gruppe ohnehin dieselbe.
 */
function uebereinstimmend(liste: readonly Ordnungsdokument[]): number {
  const plz = (d: Ordnungsdokument) => (d.anschrift.plz ?? '').trim();
  const ohne = liste.filter((d) => plz(d) === '').length;
  const je = new Map<string, number>();
  for (const d of liste) if (plz(d) !== '') je.set(plz(d), (je.get(plz(d)) ?? 0) + 1);
  return ohne + Math.max(0, ...je.values());
}

/**
 * Der Vorschlag der Mehrheit fuer jedes Dokument einer Gruppe. ADR 0235,
 * Punkt 6, mit den Festlegungen: die eigene Schreibweise muss in der
 * Minderheit sein, und jedes gelesene Dokument zaehlt als Stimme, auch ein
 * erledigtes. Hausnummer und Postleitzahl werden nie vorgeschlagen (Punkt 7).
 */
export function mehrheitIn(gruppe: readonly Ordnungsdokument[]): Strassenmehrheit[] {
  const jeSchreibweise = new Map<string, Ordnungsdokument[]>();
  for (const d of gruppe) {
    const k = schreibweise(d.anschrift.strasse);
    if (k === null) continue;
    jeSchreibweise.set(k, [...(jeSchreibweise.get(k) ?? []), d]);
  }
  const von = [...jeSchreibweise.values()].reduce((n, l) => n + l.length, 0);

  const raus: Strassenmehrheit[] = [];
  for (const d of gruppe) {
    const eigene = schreibweise(d.anschrift.strasse);
    if (eigene === null) continue;
    const eigeneZahl = jeSchreibweise.get(eigene)!.length;
    const kandidaten = [...jeSchreibweise.entries()]
      .filter(([k]) => k !== eigene)
      .map(([k, liste]) => ({ k, liste, zahl: uebereinstimmend(liste) }))
      .filter((c) => c.zahl >= 2 && c.zahl > eigeneZahl
        && vergleicheStrassen(d.anschrift.strasse, c.liste[0].anschrift.strasse).gleich);
    if (kandidaten.length !== 1) continue;
    const { liste, zahl } = kandidaten[0];
    const vorschlag = liste[0].anschrift.strasse as string;
    raus.push({
      beleg_id: d.id,
      feld: 'objekt_strasse',
      gelesen: d.anschrift.strasse as string,
      vorschlag,
      anzahl: zahl,
      von,
      satz: `${zahl} von ${von} Dokumenten lesen „${vorschlag}“.`,
    });
  }
  return raus;
}

// --- Wohnung ----------------------------------------------------------------

type Wohnungsbau = {
  schluessel: string;
  einheit_id: string | null;
  bezeichnung: string | null;
  etage: string | null;
  ohne_lage: boolean;
  vertraege: Ordnungsdokument[];
  /** Die Mietverhaeltnisse der Einheit im Bestand, als Zeichen fuer ADR 0223. */
  bestandszeiten: readonly Mietzeit[];
};

/** Neuester Vertrag zuerst; ohne Beginn ans Ende. Bei Gleichstand die Kennung, damit es feststeht. */
function neuesterZuerst(a: Ordnungsdokument, b: Ordnungsdokument): number {
  if (a.beginn !== b.beginn) {
    if (a.beginn === null) return 1;
    if (b.beginn === null) return -1;
    return b.beginn.localeCompare(a.beginn);
  }
  return a.id.localeCompare(b.id);
}

/**
 * Ordnet die Vertraege eines Hauses in Wohnungen. ADR 0235, Punkt 3.
 *
 * Wer eine Wohnung im Bestand hat, steht dort. Die uebrigen, der neueste
 * zuerst, finden eine Wohnung dieses Durchgangs -- im Bestand oder aus einem
 * Vertrag davor -- ueber die eine Regel fuer die Wohnung (`erkenneWohnung`,
 * nur sicher), sonst ueber dieselbe
 * Person oder anschliessende Zeitraeume (`schlageWohnungUeberMieterVor`), mit
 * denselben Funktionen wie beim Wiederfinden im Bestand. Sonst beginnen sie
 * eine eigene; ohne lesbare Lage stehen sie am Ende des Hauses.
 */
function ordneWohnungen(
  vertraege: readonly Ordnungsdokument[],
  schreiben: readonly Ordnungsdokument[],
  haus: Ordnungsbestand | null,
): Wohnungsbau[] {
  const wohnungen: Wohnungsbau[] = [];
  const ohneLage: Wohnungsbau = {
    schluessel: 'ohne_lage', einheit_id: null, bezeichnung: null, etage: null, ohne_lage: true,
    vertraege: [], bestandszeiten: [],
  };
  const imBestand = (id: string): Wohnungsbau => {
    let w = wohnungen.find((x) => x.einheit_id === id);
    if (!w) {
      const e = haus?.einheiten.find((x) => x.id === id);
      w = {
        schluessel: `einheit:${id}`, einheit_id: id, bezeichnung: e?.bezeichnung ?? null,
        etage: e?.etage ?? null, ohne_lage: false, vertraege: [], bestandszeiten: e?.mietzeiten ?? [],
      };
      wohnungen.push(w);
    }
    return w;
  };

  const sortiert = [...vertraege].sort(neuesterZuerst);
  for (const v of sortiert.filter((x) => x.bestand_einheit !== null)) imBestand(v.bestand_einheit!).vertraege.push(v);

  for (const v of sortiert.filter((x) => x.bestand_einheit === null)) {
    const kandidaten = wohnungen.filter((w) => w.bezeichnung !== null || w.etage !== null);
    // Die eine Regel fuer die Wohnung (ADR 0294, Issue #740), wie beim
    // Wiederfinden im Bestand: nur was sie sicher erkennt, gehoert zusammen.
    const ueberLage = erkenneWohnung({ bezeichnung: v.lage, etage: v.etage }, kandidaten.map((w) => ({
      id: w.schluessel, bezeichnung: w.bezeichnung ?? '', etage: w.etage,
    })), { zweck: 'anlegen', wer: 'Der Vertrag', wo: 'Im Vertrag' });

    let ziel: Wohnungsbau | null = ueberLage.antwort === 'sicher'
      ? kandidaten.find((w) => w.schluessel === ueberLage.kandidat)! : null;
    if (!ziel) {
      const mitDerselbenPerson = new Map<string, string>();
      const alsWohnung: Wohnung[] = kandidaten.map((w) => ({
        id: w.schluessel,
        bezeichnung: w.bezeichnung ?? '',
        etage: w.etage,
        mietzeiten: [
          ...w.bestandszeiten,
          ...w.vertraege.filter((x) => x.beginn !== null).map((x) => {
            const person = x.personen.find((p) => v.personen.some((q) => gleichePerson(p, q)));
            if (person) mitDerselbenPerson.set(x.id, vollerName(person));
            return { id: x.id, beginn: x.beginn as string, ende: x.ende, mieter: vollerName(x.personen[0] ?? {}) };
          }),
        ],
      }));
      const ueberMieter = schlageWohnungUeberMieterVor(
        { lage: v.lage, etage: v.etage, beginn: v.beginn, ende: v.ende }, alsWohnung, mitDerselbenPerson,
      );
      ziel = ueberMieter ? kandidaten.find((w) => w.schluessel === ueberMieter.einheit_id)! : null;
    }

    if (!ziel && zerlegeLage(v.lage, v.etage) !== null) {
      ziel = {
        schluessel: `lage:${v.id}`, einheit_id: null, bezeichnung: v.lage, etage: v.etage, ohne_lage: false,
        vertraege: [], bestandszeiten: [],
      };
      wohnungen.push(ziel);
    }
    (ziel ?? ohneLage).vertraege.push(v);
  }

  for (const w of wohnungen) w.vertraege.sort(neuesterZuerst);
  ohneLage.vertraege.sort(neuesterZuerst);

  // Ein Schreiben ohne Vertrag der Station, aber mit einer Wohnung im Bestand
  // -- sein Mietverhaeltnis ist von Hand angelegt oder sein Vertrag liegt
  // anderswo --, steht in dieser Wohnung, hinter ihren Vertraegen; sonst am
  // Ende des Hauses bei denen ohne erkannte Lage.
  for (const s of [...schreiben].sort((a, b) => (a.beginn ?? '9999').localeCompare(b.beginn ?? '9999'))) {
    (s.bestand_einheit !== null ? imBestand(s.bestand_einheit) : ohneLage).vertraege.push(s);
  }

  const rang = (w: Wohnungsbau) => geschossRang(w.bezeichnung, w.etage);
  wohnungen.sort((a, b) => {
    const x = rang(a);
    const y = rang(b);
    if (x !== y) {
      if (x === null) return 1;
      if (y === null) return -1;
      return x - y;
    }
    return (a.bezeichnung ?? '').localeCompare(b.bezeichnung ?? '', 'de') || a.schluessel.localeCompare(b.schluessel);
  });
  return ohneLage.vertraege.length ? [...wohnungen, ohneLage] : wohnungen;
}

// --- Das Ganze --------------------------------------------------------------

/** Hausnummern in natuerlicher Ordnung: 2 vor 10, 14 vor 14a. */
function vergleicheHausnummern(a: string | null, b: string | null): number {
  const x = hausnummerform(a);
  const y = hausnummerform(b);
  const nx = Number.parseInt(x, 10);
  const ny = Number.parseInt(y, 10);
  if (!Number.isNaN(nx) && !Number.isNaN(ny) && nx !== ny) return nx - ny;
  return x.localeCompare(y, 'de');
}

/**
 * Ordnet die Dokumente der Station. ADR 0235.
 *
 * `dokumente` in der Reihenfolge des Hochladens; sie bestimmt nur noch, in
 * welcher Reihenfolge die Dokumente ohne Zuordnung stehen.
 */
export function ordneVertraege(
  dokumente: readonly Ordnungsdokument[],
  bestand: readonly Ordnungsbestand[],
): Omit<Vertragsordnung, 'ok'> {
  const ohne: OhneZuordnung[] = [];
  const jeHaus = new Map<string, Ordnungsdokument[]>();
  const offen: Ordnungsdokument[] = [];
  const schreibenBei: Ordnungsdokument[] = [];

  for (const d of dokumente) {
    // Erst ob es gelesen ist, dann seine Art (Issue #904, Notiz 4): ein
    // ungelesenes Blatt hat noch keine Art, und die Art "anderes" stand dort
    // fuer jedes. Bis zum 2026-10-09 stand die Art zuerst, und ueber jedem
    // ungelesenen Blatt stand "Weder ein Mietvertrag noch ein
    // Mieterhoehungsschreiben".
    if (d.nicht_lesbar) ohne.push({ beleg_id: d.id, grund: 'nicht_lesbar' });
    else if (!d.gelesen) ohne.push({ beleg_id: d.id, grund: 'nicht_gelesen' });
    else if (d.art === 'anderes') ohne.push({ beleg_id: d.id, grund: 'andere_art' });
    else if (d.art === 'mietanpassung' && d.bei_vertrag !== null
      && dokumente.some((v) => v.id === d.bei_vertrag && v.art === 'mietvertrag')) schreibenBei.push(d);
    else if (d.bestand_objekt !== null) jeHaus.set(`objekt:${d.bestand_objekt}`, [...(jeHaus.get(`objekt:${d.bestand_objekt}`) ?? []), d]);
    else if (d.bestand_mehrere) ohne.push({ beleg_id: d.id, grund: 'mehrere_haeuser' });
    else if (!mitAnschrift(d)) ohne.push({ beleg_id: d.id, grund: 'ohne_anschrift' });
    else offen.push(d);
  }

  const { gruppen, anker, doppelt } = gruppiereOhneBestand(offen);
  for (const d of doppelt) ohne.push({ beleg_id: d.id, grund: 'mehrere_haeuser' });
  const mehrheit: Strassenmehrheit[] = [];
  for (const [k, liste] of gruppen) {
    jeHaus.set(`lesung:${k}`, liste);
    // Die Mehrheit spricht nur, solange es fuer die Gruppe kein Haus gibt:
    // sonst schlaegt der Bestand schon seine Schreibweise vor (Festlegung).
    mehrheit.push(...mehrheitIn(liste));
  }

  // Ein Schreiben, das bei einem Vertrag vorbelegt ist, steht bei ihm, auch
  // wenn der Vertrag ohne Zuordnung steht.
  const beiVertrag = new Map<string, Ordnungsdokument[]>();
  for (const s of schreibenBei) beiVertrag.set(s.bei_vertrag!, [...(beiVertrag.get(s.bei_vertrag!) ?? []), s]);
  for (const liste of beiVertrag.values()) {
    liste.sort((a, b) => (a.beginn ?? '9999').localeCompare(b.beginn ?? '9999') || a.id.localeCompare(b.id));
  }

  const belegeZu = (v: Ordnungsdokument): Ordnungsbeleg[] => [
    { beleg_id: v.id, art: v.art as Ordnungsbeleg['art'], beginn: v.beginn, erledigt: v.erledigt, bei_vertrag: null },
    ...(beiVertrag.get(v.id) ?? []).map((s): Ordnungsbeleg => ({
      beleg_id: s.id, art: 'mietanpassung', beginn: s.beginn, erledigt: s.erledigt, bei_vertrag: v.id,
    })),
  ];

  const haeuser: Ordnungshaus[] = [];
  for (const [k, liste] of jeHaus) {
    const objektId = k.startsWith('objekt:') ? k.slice('objekt:'.length) : null;
    const imBestand = objektId === null ? null : bestand.find((o) => o.id === objektId) ?? null;
    const vertreter = objektId === null ? anker.get(k.slice('lesung:'.length)) ?? liste[0] : null;

    const vertraege = liste.filter((d) => d.art === 'mietvertrag');
    const schreiben = liste.filter((d) => d.art === 'mietanpassung');
    const gebaut = ordneWohnungen(vertraege, schreiben, imBestand);

    const wohnungen: Ordnungswohnung[] = gebaut.map((w) => ({
      einheit_id: w.einheit_id,
      bezeichnung: w.bezeichnung,
      etage: w.etage,
      ohne_lage: w.ohne_lage,
      belege: w.vertraege.flatMap((d) => (d.art === 'mietvertrag' ? belegeZu(d) : [{
        beleg_id: d.id, art: 'mietanpassung' as const, beginn: d.beginn, erledigt: d.erledigt, bei_vertrag: null,
      }])),
    }));
    const alle = wohnungen.flatMap((w) => w.belege);
    haeuser.push({
      objekt_id: objektId,
      strasse: imBestand?.strasse ?? vertreter?.anschrift.strasse ?? null,
      hausnummer: imBestand?.hausnummer ?? vertreter?.anschrift.hausnummer ?? null,
      plz: imBestand?.plz ?? vertreter?.anschrift.plz ?? null,
      ort: imBestand?.ort ?? vertreter?.anschrift.ort ?? null,
      alle_erledigt: alle.length > 0 && alle.every((b) => b.erledigt),
      wohnungen,
    });
  }

  haeuser.sort((a, b) => grundform(a.strasse ?? '').localeCompare(grundform(b.strasse ?? ''), 'de')
    || vergleicheHausnummern(a.hausnummer, b.hausnummer)
    || (a.objekt_id ?? '').localeCompare(b.objekt_id ?? ''));

  // Die Schreiben bei einem Vertrag ohne Zuordnung folgen ihm dorthin.
  const ohneMitSchreiben: OhneZuordnung[] = ohne.flatMap((o) => [
    o, ...(beiVertrag.get(o.beleg_id) ?? []).map((s): OhneZuordnung => ({ beleg_id: s.id, grund: o.grund })),
  ]);

  return {
    haeuser,
    ohne_zuordnung: ohneMitSchreiben,
    reihenfolge: [
      ...haeuser.flatMap((h) => h.wohnungen.flatMap((w) => w.belege.map((b) => b.beleg_id))),
      ...ohneMitSchreiben.map((o) => o.beleg_id),
    ],
    mehrheit,
  };
}
