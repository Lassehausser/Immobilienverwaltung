// Was im Zeitraum hereinkommen sollte, und der Haken darunter. ADR 0095.
//
// Der letzte Schritt des Abrechnungslaufs: der Vermieter bestaetigt, seine
// Mieteinnahmen wie erwartet erhalten zu haben. Nach ADR 0077 ist das keine
// Bestaetigungsabfrage, sondern eine Aussage mit einer Zahl davor — und die
// Zahl steht hier.
//
// **Gerechnet wird im Kern, nicht hier.** `sollEinnahmenImZeitraum` verteilt
// die Stufen anteilig ueber den Zeitraum; diese Datei liest Zeilen, formt sie
// in die Kerntypen und addiert am Ende die Summe der Zeilen. Mehr passiert
// nicht — eine zweite Fassung derselben Kalenderarithmetik liefe auseinander,
// und die schlechtere merkt niemand (ADR 0050).
//
// **Warum an der Abrechnung und nicht an Objekt und Jahr**, anders als Pruefung
// und Zahlungen: die beiden Spalten aus Migration 0030 stehen an `abrechnung`,
// und diese Zeile entsteht erst beim Festhalten (ADR 0054). Ohne gerechneten
// Stand gibt es nichts zu bestaetigen.
//
// Seit dem 2026-09-30 haelt das Oeffnen keinen Stand mehr fest (ADR 0231).
// Gelesen wird deshalb auch ueber `objekt:jahr`: gibt es fuer den Zeitraum
// noch keinen Stand, ist nichts bestaetigt, und die Zahlen stehen trotzdem da.

import { sollEinnahmenImZeitraum } from '../abrechnung/abrechnung.ts';
import type {
  Betragsstufe,
  Mietverhaeltnis as Kernmietverhaeltnis,
  Vorauszahlung as Kernvorauszahlung,
} from '../abrechnung/abrechnung.ts';
import type { Tag, Zeitraum } from '../abrechnung/zeit.ts';
import { cent, wirtschaftsjahr } from './abrechnung.ts';
import { istGarage } from '../garage.ts';
import { leseKennung } from './schnappschuss.ts';
import { beschriftung, mieterJeMietverhaeltnis } from './mieter.ts';
import { absage, fehler, type Angemeldet } from './supabase.ts';
import type {
  Einnahmenansicht, Einnahmenantwort, Einnahmenluecke, Fehler, Solleinnahme,
} from '../vertrag.ts';

/** Ein Mietverhaeltnis ohne Ende laeuft bis ans Ende des Zeitraums und weiter. */
const OFFEN: Tag = '9999-12-31';

type Zeile = Record<string, unknown>;

type Kopfdaten = {
  /** Null: fuer diesen Zeitraum ist noch kein Stand festgehalten. */
  abrechnungId: string | null;
  objektId: string;
  zeitraum: Zeitraum;
  bestaetigtAm: string | null;
  bestaetigtSollCent: number | null;
};

/**
 * Die Abrechnung, ihr Zeitraum und der Stand ihrer Bestaetigung.
 *
 * Gelesen unter den Zugriffsregeln des Angemeldeten: eine fremde Abrechnung
 * liefert null Zeilen und ist von einer nicht vorhandenen nicht zu
 * unterscheiden. Das ist Absicht (ADR 0010).
 */
async function kopf(angemeldet: Angemeldet, roh: string): Promise<Kopfdaten | Fehler> {
  const kennung = leseKennung(roh);
  if (!kennung) {
    return absage('rumpf_ungueltig', 'anfrage_ungeformt', {}, 'id');
  }
  if (kennung.art === 'zeitraum') return kopfZumZeitraum(angemeldet, kennung.objektId, kennung.jahr);

  const gelesen = await angemeldet.client.from('abrechnung')
    .select('id, objekt_id, zeitraum_von, zeitraum_bis, einnahmen_bestaetigt_am, einnahmen_bestaetigt_soll_cent')
    .eq('id', kennung.abrechnungId).maybeSingle();
  if (gelesen.error) {
    return fehler('serverfehler', `Abrechnung lesen: ${gelesen.error.message}`);
  }
  if (!gelesen.data) {
    return absage('abrechnung_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'abrechnung' });
  }
  return alsKopf(gelesen.data as Zeile);
}

function alsKopf(a: Zeile): Kopfdaten {
  return {
    abrechnungId: String(a.id),
    objektId: String(a.objekt_id),
    zeitraum: { von: String(a.zeitraum_von), bis: String(a.zeitraum_bis) } as Zeitraum,
    bestaetigtAm: (a.einnahmen_bestaetigt_am as string | null) ?? null,
    bestaetigtSollCent: a.einnahmen_bestaetigt_soll_cent === null
      || a.einnahmen_bestaetigt_soll_cent === undefined
      ? null
      : cent(a.einnahmen_bestaetigt_soll_cent as number),
  };
}

/**
 * Der Kopf ueber Objekt und Jahr. ADR 0231.
 *
 * Steht fuer den Zeitraum ein Stand, der nicht ersetzt ist, gilt dessen
 * Bestaetigung. Steht keiner, ist nichts bestaetigt: die Bestaetigung haengt
 * an der Zeile in `abrechnung` (Migration 0030), und die entsteht erst mit
 * der ersten Handlung.
 */
async function kopfZumZeitraum(
  angemeldet: Angemeldet,
  objektId: string,
  jahr: number,
): Promise<Kopfdaten | Fehler> {
  const objekt = await angemeldet.client.from('objekt')
    .select('id, wirtschaftsjahr_beginn_monat, wirtschaftsjahr_beginn_tag')
    .eq('id', objektId).maybeSingle();
  if (objekt.error) return fehler('serverfehler', `Objekt lesen: ${objekt.error.message}`);
  if (!objekt.data) return absage('objekt_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'objekt' });
  const zeitraum = wirtschaftsjahr(
    objekt.data.wirtschaftsjahr_beginn_monat,
    objekt.data.wirtschaftsjahr_beginn_tag,
    jahr,
  ) as Zeitraum;

  const gelesen = await angemeldet.client.from('abrechnung')
    .select('id, objekt_id, zeitraum_von, zeitraum_bis, einnahmen_bestaetigt_am, einnahmen_bestaetigt_soll_cent')
    .eq('objekt_id', objektId)
    .eq('zeitraum_von', zeitraum.von)
    .eq('zeitraum_bis', zeitraum.bis)
    .neq('status', 'ersetzt')
    .limit(1);
  if (gelesen.error) return fehler('serverfehler', `Abrechnung lesen: ${gelesen.error.message}`);
  const stand = gelesen.data?.[0] as Zeile | undefined;
  if (stand) return alsKopf(stand);
  return { abrechnungId: null, objektId, zeitraum, bestaetigtAm: null, bestaetigtSollCent: null };
}

/**
 * Die Zeilen des Abgleichs und ihre Summe.
 *
 * Eine Stelle fuer beide Zugaenge: das Lesen zeigt sie, das Bestaetigen
 * schreibt ihre Summe fest. Liefen sie auseinander, stuende in der Spalte eine
 * andere Zahl als die, die der Vermieter gesehen hat — und genau das soll die
 * zweite Spalte aus Migration 0030 verhindern.
 */
async function ansicht(
  angemeldet: Angemeldet,
  abrechnungId: string,
): Promise<Einnahmenansicht | Fehler> {
  const { client } = angemeldet;

  const a = await kopf(angemeldet, abrechnungId);
  if ('ok' in a) return a;
  const { objektId, zeitraum, bestaetigtAm, bestaetigtSollCent } = a;
  const standId = a.abrechnungId;

  // Mit den Garagen: ihre Miete kommt herein wie jede andere (ADR 0346).
  const einheiten = await client.from('einheit')
    .select('id, bezeichnung, nutzungsart').eq('objekt_id', objektId);
  if (einheiten.error) return fehler('serverfehler', `Einheiten lesen: ${einheiten.error.message}`);
  const wohnungen = einheiten.data as Zeile[];
  const garagen = new Set(wohnungen.filter((e) => istGarage(e as { nutzungsart?: string | null })).map((e) => String(e.id)));
  const wohnungJeId = new Map(wohnungen.map((e) => [String(e.id), String(e.bezeichnung ?? '')]));
  const einheitIds = wohnungen.map((e) => String(e.id));

  const leer: Einnahmenansicht = {
    ok: true,
    abrechnung_id: standId,
    zeilen: [],
    luecken: [],
    soll_cent: 0,
    bestaetigt_am: bestaetigtAm,
    bestaetigt_soll_cent: bestaetigtSollCent,
  };
  if (einheitIds.length === 0) return leer;

  const mvs = await client.from('mietverhaeltnis')
    .select('id, einheit_id, beginn, ende').in('einheit_id', einheitIds);
  if (mvs.error) return fehler('serverfehler', `Mietverhältnisse lesen: ${mvs.error.message}`);

  // Nur die, die den Zeitraum beruehren. Leerstand ist die Luecke dazwischen.
  const beruehrt = (mvs.data as Zeile[]).filter((m) => {
    const beginn = String(m.beginn);
    const ende = (m.ende as string | null) ?? null;
    return beginn <= zeitraum.bis && (ende === null || ende >= zeitraum.von);
  });
  if (beruehrt.length === 0) return leer;

  const mvIds = beruehrt.map((m) => String(m.id));
  const [vz, km, mieter] = await Promise.all([
    client.from('vorauszahlung_zeitraum')
      .select('mietverhaeltnis_id, gueltig_ab, betriebskosten_cent, heizkosten_cent')
      .in('mietverhaeltnis_id', mvIds),
    client.from('kaltmiete_zeitraum')
      // `sonstige_miete_cent` steht seit ADR 0181 still. Was der Mieter neben
      // der Kaltmiete zahlt, steht jetzt je Sache und Stufe in
      // `mietsache_betrag` und wird unten dazugelesen.
      .select('id, mietverhaeltnis_id, gueltig_ab, betrag_cent')
      .in('mietverhaeltnis_id', mvIds),
    mieterJeMietverhaeltnis(angemeldet, mvIds),
  ]);
  if (vz.error) return fehler('serverfehler', `Vorauszahlungen lesen: ${vz.error.message}`);
  if (km.error) return fehler('serverfehler', `Mietstufen lesen: ${km.error.message}`);
  // Bis zum 2026-09-20 wurde ein Fehler hier verschluckt und die Zeile trug
  // danach nur die Wohnung. → ADR 0142
  if (!(mieter instanceof Map)) return mieter;

  const vzJeMv = new Map<string, Kernvorauszahlung[]>();
  for (const z of vz.data as Zeile[]) {
    const id = String(z.mietverhaeltnis_id);
    const liste = vzJeMv.get(id) ?? [];
    liste.push({
      abTag: String(z.gueltig_ab),
      betriebskostenCent: cent(z.betriebskosten_cent as number),
      heizkostenCent: cent(z.heizkosten_cent as number),
    });
    vzJeMv.set(id, liste);
  }

  // Was neben der Kaltmiete vereinbart ist, haengt seit ADR 0181 an der Sache
  // und an der Stufe. Fuer den Abgleich zaehlt nur die Summe je Stufe: er
  // haelt eine Sollmiete gegen einen Eingang und sieht nicht nach, aus welchen
  // Sachen sie besteht. Welche es sind, sagt die Stammdatenmaske.
  const stufenIds = (km.data as Zeile[]).map((z) => String(z.id));
  const sachen = stufenIds.length === 0
    ? { data: [] as Zeile[], error: null }
    : await client.from('mietsache_betrag')
        .select('stufe_id, betrag_cent')
        .in('stufe_id', stufenIds);
  if (sachen.error) {
    return fehler('serverfehler', `Mitvermietetes lesen: ${sachen.error.message}`);
  }

  const sachenJeStufe = new Map<string, number>();
  for (const z of sachen.data as Zeile[]) {
    const id = String(z.stufe_id);
    sachenJeStufe.set(id, (sachenJeStufe.get(id) ?? 0) + (z.betrag_cent as number));
  }

  // Beide Betraege stehen in derselben Stufe und werden in zwei Reihen
  // getrennt: der Kern haelt sie auseinander, weil die Kaltmiete "unbekannt"
  // sein kann und die sonstige Miete nur "keine". Siehe ADR 0126, fortgefuehrt
  // in ADR 0181.
  const kmJeMv = new Map<string, Betragsstufe[]>();
  const smJeMv = new Map<string, Betragsstufe[]>();
  for (const z of km.data as Zeile[]) {
    const id = String(z.mietverhaeltnis_id);
    const abTag = String(z.gueltig_ab);
    const liste = kmJeMv.get(id) ?? [];
    liste.push({ abTag, betragCent: cent(z.betrag_cent as number) });
    kmJeMv.set(id, liste);

    // Keine Zeile in `mietsache_betrag` heisst: fuer diese Stufe ist nichts
    // vereinbart. Das ist derselbe Betrag wie "kostet nichts", aber nicht
    // dieselbe Aussage -- der Unterschied steht in der Tabelle und wird hier
    // nicht gebraucht.
    const sonstige = cent(sachenJeStufe.get(String(z.id)) ?? 0);
    const sListe = smJeMv.get(id) ?? [];
    sListe.push({ abTag, betragCent: sonstige });
    smJeMv.set(id, sListe);
  }

  // Nach Wohnung und dann nach Beginn, damit die Liste zweimal hintereinander
  // gleich dasteht. Die Datenbank gibt keine Reihenfolge zu.
  const sortiert = [...beruehrt].sort((x, y) => {
    const wx = wohnungJeId.get(String(x.einheit_id)) ?? '';
    const wy = wohnungJeId.get(String(y.einheit_id)) ?? '';
    if (wx !== wy) return wx < wy ? -1 : 1;
    return String(x.beginn) < String(y.beginn) ? -1 : 1;
  });

  const kern: Kernmietverhaeltnis[] = sortiert.map((m) => {
    const id = String(m.id);
    return {
      id,
      einheitId: String(m.einheit_id),
      bezeichnung: beschriftung(wohnungJeId.get(String(m.einheit_id)) ?? '', mieter.get(id)),
      von: String(m.beginn) as Tag,
      bis: ((m.ende as string | null) ?? OFFEN) as Tag,
      // Fuer diesen Abgleich ohne Bedeutung: nach Personen wird hier nichts
      // verteilt. Der Kerntyp verlangt das Feld, weil dieselbe Form auch in
      // die Umlage geht.
      belegungen: [],
      // Eine Garage hat keine Vorauszahlung; ihre Betriebskosten sind eine
      // Pauschale unter den Sachen (ADR 0346). Ohne Stufe wiese der Kern sie
      // ab, statt null zu rechnen.
      vorauszahlungen: vzJeMv.get(id)
        ?? (garagen.has(String(m.einheit_id)) ? [{ abTag: String(m.beginn) as Tag, betriebskostenCent: 0, heizkostenCent: 0 }] : []),
      kaltmieten: kmJeMv.get(id) ?? [],
      sonstigeMieten: smJeMv.get(id) ?? [],
    };
  });

  // Je Mietverhaeltnis einzeln, damit ein unvollstaendiges nicht die ganze
  // Ansicht wegnimmt.
  //
  // **Das aendert keine Zahl.** `sollEinnahmenImZeitraum` bildet jede Zeile
  // unabhaengig von den uebrigen; einzeln aufgerufen kommt dasselbe heraus wie
  // gemeinsam. Bis zum 2026-09-20 brach der erste Fehler den ganzen Aufruf ab,
  // und der Vermieter sah keine Zeile, keine Summe und keinen Haken -- auch
  // nicht fuer die Wohnungen, deren Zahlen in Ordnung sind. → ADR 0142, #102
  const zeilen: Solleinnahme[] = [];
  const luecken: Einnahmenluecke[] = [];
  for (const mv of kern) {
    try {
      zeilen.push(...sollEinnahmenImZeitraum([mv], zeitraum));
    } catch (e) {
      // Der Kern weist ab, statt zu raten. Was er sagt, gehoert weitergegeben
      // und nicht in einen Serverfehler verpackt -- er nennt seit ADR 0142 die
      // Wohnung und nicht mehr die Kennung.
      luecken.push({
        mietverhaeltnisId: mv.id,
        bezeichnung: mv.bezeichnung,
        meldung: e instanceof Error ? e.message : String(e),
      });
    }
  }

  // **Solange die Oberflaeche `luecken` nicht anzeigt, gibt es die
  // Teilergebnisse nicht heraus.** ADR 0142 Teil vier will sie, und der Code
  // darueber rechnet sie auch -- aber ein Bildschirm, der eine Liste ohne die
  // fehlende Wohnung zeigt, eine zu niedrige Summe darunter und einen Haken
  // daneben, ist schlechter als eine ehrliche Absage. Der Haken selbst ist
  // gesperrt (siehe `setzeEinnahmenbestaetigung`), die Zahl daneben sieht
  // trotzdem richtig aus, und genau das soll nirgends vorkommen.
  //
  // Die Absage nennt seit ADR 0142 die Wohnung und nicht mehr die Kennung --
  // das ist der Teil, der sofort wirkt. Diese Sperre faellt, sobald die
  // Oberflaeche das Feld kennt; bis dahin ist Teil vier gestaffelt und nicht
  // zurueckgenommen. Aufgefallen am 2026-09-20 beim Durchsehen, nachdem #238
  // schon zusammengefuehrt war. → ADR 0142, Folgen vom 2026-09-20
  if (luecken.length > 0) {
    return fehler('nicht_rechenbar', luecken.map((l) => l.meldung).join('\n\n'));
  }

  return {
    ok: true,
    abrechnung_id: standId,
    zeilen,
    luecken,
    // Die einzige Rechnung dieser Datei: die Summe der Zeilen, ganze Cent.
    // Gezaehlt werden nur die gerechneten -- eine Summe, die eine Luecke
    // stillschweigend als null mitzaehlt, waere zu niedrig und saehe richtig aus.
    soll_cent: zeilen.reduce((summe, z) => summe + z.gesamtCent, 0),
    bestaetigt_am: bestaetigtAm,
    bestaetigt_soll_cent: bestaetigtSollCent,
  };
}

/** Was im Zeitraum hereinkommen sollte, je Mietverhaeltnis und als Summe. */
export async function ladeEinnahmen(
  angemeldet: Angemeldet,
  abrechnungId: string,
): Promise<Einnahmenantwort> {
  return ansicht(angemeldet, abrechnungId);
}

/**
 * Den Haken setzen oder zuruecknehmen.
 *
 * Beim Setzen wird der **in diesem Moment gerechnete** Sollbetrag mit
 * festgehalten. Aendert sich spaeter eine Mietstufe, steht in der Spalte etwas
 * anderes als heute herauskommt, und die Bestaetigung ist daran als ueberholt
 * zu erkennen. Den Vergleich zieht die Oberflaeche; hier stehen beide Zahlen
 * nebeneinander.
 *
 * Kein Zustandsverbot: der Haken geht auch an einer freigegebenen Abrechnung.
 * Er gehoert nicht zum Stand, den ADR 0054 einfriert — er ist eine Aussage
 * ueber eingegangenes Geld, und die faellt der Natur nach **nach** dem
 * Versand. Der Ausloeser aus Migration 0015 sieht das genauso: er nennt
 * `ergebnis_snapshot`, `zeitraum_von`, `zeitraum_bis` und `objekt_id`, und
 * diese zwei Spalten sind nicht darunter.
 */
export async function setzeEinnahmenbestaetigung(
  angemeldet: Angemeldet,
  abrechnungId: string,
  bestaetigt: boolean,
): Promise<Einnahmenantwort> {
  const jetzt = await ansicht(angemeldet, abrechnungId);
  if (!jetzt.ok) return jetzt;
  // Der Haken braucht eine Zeile, an der er steht. Ueber `objekt:jahr` ohne
  // festgehaltenen Stand gibt es sie nicht; den Stand haelt die Route mit dem
  // Fingerabdruck vorher fest (ADR 0231).
  const standId = jetzt.abrechnung_id;
  if (standId === null) {
    return absage('abrechnung_nicht_gefunden', 'kein_stand_gespeichert', {});
  }

  // Der Haken geht nicht ueber eine Luecke hinweg. Das Zuruecknehmen schon:
  // ein Haken, den man nicht mehr loswird, weil inzwischen eine Stufe fehlt,
  // waere eine Falle. → ADR 0142
  //
  // **Heute nicht erreichbar, und das bleibt absichtlich stehen.** Solange
  // `ansicht` bei einer Luecke gar keine Ansicht herausgibt, faengt die Zeile
  // darueber den Fall schon ab. Diese hier ist die zweite Reihe und wird
  // wieder die erste, sobald die Oberflaeche `luecken` anzeigt und die
  // Staffelung faellt. Sie jetzt zu loeschen hiesse, sie dann neu zu erfinden.
  if (bestaetigt && jetzt.luecken.length > 0) {
    return fehler(
      'nicht_rechenbar',
      `Für ${jetzt.luecken.length === 1 ? 'eine Einheit' : `${jetzt.luecken.length} Einheiten`} `
        + 'konnte nicht gerechnet werden. Der Sollbetrag wäre zu niedrig.\n\n'
        + jetzt.luecken.map((l) => `${l.bezeichnung}: ${l.meldung}`).join('\n\n'),
    );
  }

  // Beide zusammen oder keines — die Pruefregel aus Migration 0030 verlangt
  // es, und der Grund ist derselbe: eine Bestaetigung ohne die Zahl, die
  // bestaetigt wurde, sagt nichts.
  const am = bestaetigt ? new Date().toISOString() : null;
  const betrag = bestaetigt ? jetzt.soll_cent : null;

  const geschrieben = await angemeldet.client.from('abrechnung').update({
    einnahmen_bestaetigt_am: am,
    einnahmen_bestaetigt_soll_cent: betrag,
  }).eq('id', standId)
    .select('einnahmen_bestaetigt_am, einnahmen_bestaetigt_soll_cent');
  if (geschrieben.error) {
    return fehler('serverfehler', `Bestätigung setzen: ${geschrieben.error.message}`);
  }
  if (!geschrieben.data?.length) {
    return absage('abrechnung_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'abrechnung' });
  }

  // Zurueck kommt, was **gespeichert** wurde, und nicht, was geschickt wurde.
  // Postgres schreibt den Zeitstempel in seiner eigenen Schreibweise
  // (`+00:00` statt `Z`); gaebe diese Antwort die eigene zurueck, stuende
  // derselbe Augenblick je nach Aufruf verschieden da.
  const zeile = geschrieben.data[0] as Zeile;
  return {
    ...jetzt,
    bestaetigt_am: (zeile.einnahmen_bestaetigt_am as string | null) ?? null,
    bestaetigt_soll_cent: zeile.einnahmen_bestaetigt_soll_cent === null
      || zeile.einnahmen_bestaetigt_soll_cent === undefined
      ? null
      : cent(zeile.einnahmen_bestaetigt_soll_cent as number),
  };
}
