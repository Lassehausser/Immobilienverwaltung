// Wie ein abgelegtes Dokument heisst.
//
// Bis zum 2026-09-18 trug jedes Blatt seinen rohen Dateinamen — `IMG_4821.jpg`
// oder `Scan 2026-09-17 14-22.pdf`. Wer zwanzig davon in einer Liste hat,
// erkennt keines wieder und muss jedes einzeln oeffnen. Der Name soll deshalb
// aus dem kommen, was gelesen wurde. → ADR 0113
//
// Rein und ohne Abhaengigkeiten: was hier entschieden wird, ist eine
// Zeichenkette aus vorbereiteten Angaben. Das Holen der Angaben gehoert dem
// Server (`lib/server/belege.ts`), nicht dieser Datei — sonst haette die Regel
// eine Datenbank zu kennen, und sie waere nicht mehr ohne eine zu pruefen.
//
// Seit dem 2026-09-29 steht hier auch, **welche** gelesene Angabe fuer den Namen
// taugt (`angabenFuerDenNamen`), und zwar mit der Schwelle, die der Server
// uebergibt. Vorher stand das im Server und war nur an echten Zeilen zu
// pruefen; genau dort blieb unbemerkt, dass Mietvertrag und Mietanpassung ihren
// Mieter nie in den Namen bekamen (Issue #473).
//
// **Der Name wird nicht gespeichert.** Er entsteht bei jeder Abfrage neu, wie
// der naechste Schritt der Einrichtung in ADR 0112 und der Lauf-Schritt in
// ADR 0066: der Bestand kann nicht veralten, ein Merker koennte es. Wird ein
// Blatt spaeter besser gelesen oder einem Haus zugeordnet, verbessert sich sein
// Name von selbst.

import type { Dokumentart } from './feldverzeichnis.ts';

/**
 * Was der Name eines Blattes braucht.
 *
 * Alle Felder sind schon geprueft: der Server setzt ein Feld auf `null`, wenn
 * es nicht gelesen wurde **oder** unter `SCHWELLE_KLAR` liegt. Diese Datei
 * entscheidet nicht ueber Sicherheit, sie setzt zusammen — ein `null` heisst
 * hier "steht nicht zur Verfuegung", gleich aus welchem Grund.
 */
export type Benennungseingang = {
  id: string;
  dokumentart: Dokumentart | null;
  /** Anschrift des Hauses, schon zu einer Zeichenkette geformt. */
  adresse: string | null;
  /** Geschoss oder Lage der Wohnung, woertlich vom Blatt. */
  geschoss: string | null;
  /** Vor- und Nachname des Hauptmieters, schon zusammengesetzt. */
  hauptmieter: string | null;
  /** Kennung der Einheit. Wird nur verwendet, wenn `mehrere_einheiten` gilt. */
  einheit: string | null;
  /**
   * Ob dem Vermieter in diesem Haus **mehr als eine** Einheit gehoert.
   *
   * Nur dann traegt der Name eine Einheitenkennung: bei einer einzigen Wohnung
   * unterscheidet sie nichts und macht den Namen nur laenger.
   */
  mehrere_einheiten: boolean;
  /** Abrechnungszeitraum als ISO-Daten. Nur die Betriebskostenabrechnung hat einen. */
  zeitraum: { von: string; bis: string } | null;
};

/**
 * Wie eine Dokumentart im Namen heisst.
 *
 * Eine eigene Liste und nicht `DOKUMENTART_TEXT` aus der Oberflaeche: dort
 * heisst `eigene_abrechnung` "eigene Abrechnung", weil die Anzeige sie von der
 * Abrechnung eines Messdienstes unterscheiden muss. Im Namen eines Dokuments
 * ist das die falsche Auskunft — der Vermieter sucht seine
 * **Betriebskostenabrechnung**, und aus wessen Feder sie stammt, weiss er.
 */
const NAME_JE_ART: Record<Dokumentart, string> = {
  rechnung: 'Rechnung',
  abschlagsrechnung: 'Abschlagsrechnung',
  gebuehrenbescheid: 'Gebührenbescheid',
  versicherungsbeitrag: 'Versicherungsbeitrag',
  mahnung: 'Mahnung',
  messdienstabrechnung: 'Messdienstabrechnung',
  hausgeldabrechnung: 'Hausgeldabrechnung',
  leistungsnachweis: 'Leistungsnachweis',
  lieferschein: 'Lieferschein',
  informationsblatt: 'Informationsblatt',
  eigene_notiz: 'Notiz',
  eigene_abrechnung: 'Betriebskostenabrechnung',
  mietvertrag: 'Mietvertrag',
  mietanpassung: 'Mietanpassung',
  angebot: 'Angebot',
  kontoauszug: 'Kontoauszug',
  wirtschaftsplan: 'Wirtschaftsplan',
  sonstiges: 'Dokument',
  unlesbar: 'Nicht lesbares Dokument',
};

/**
 * Dokumentarten, die an einem **Mietverhaeltnis** haengen und damit an einer
 * Person — nicht am Haus.
 *
 * Nur sie tragen im Namen den Mieter statt der Wohnung. Die Frage lautet
 * bewusst "haengt am Mietverhaeltnis" und nicht "heisst Mietvertrag": kommt
 * eine dritte solche Art dazu, eine Kuendigung oder ein Uebergabeprotokoll,
 * steht sie schon richtig da.
 *
 * Die Mahnung ist ausdruecklich **nicht** dabei. Sie kann an einen Mieter
 * gehen und ebenso von einem Lieferanten kommen; die Dokumentart sagt nicht,
 * in welche Richtung sie laeuft. Wo das nicht feststeht, bleibt es beim Haus.
 * → ADR 0150, ersetzt 0113
 */
const AM_MIETVERHAELTNIS: ReadonlySet<Dokumentart> = new Set<Dokumentart>([
  'mietvertrag',
  'mietanpassung',
]);

/** Wenn die Einordnung nichts ergeben hat. */
const OHNE_ART = 'Dokument';

// --- Welche gelesenen Angaben fuer den Namen taugen --------------------------

/** Wie sicher eine Fundstelle gelesen wurde, soweit ein Name das braucht. */
export type Fundsicherheit = { minimum: number | null };

/** Die juengste Lesung eines Blattes, so weit der Name sie braucht. */
export type Lesung = {
  /** Der gepruefte Vorschlag (`beleg_extraktion.vorschlag`). */
  vorschlag: Record<string, unknown> | null;
  /** Was gelesen wurde, vor der Gegenrechnung (`beleg_extraktion.gelesen`). */
  gelesen: Record<string, unknown> | null;
  verankerung: Record<string, Fundsicherheit> | null;
};

/** Die Stuecke eines Namens, die aus der Lesung und dem Haus kommen. */
export type Angaben = Pick<
  Benennungseingang, 'adresse' | 'geschoss' | 'hauptmieter' | 'einheit' | 'zeitraum'
>;

/** Ob eine Fundstelle **nachweislich** schwach gelesen wurde. */
function schwach(anker: Fundsicherheit | undefined, schwelle: number): boolean {
  return anker !== undefined && anker !== null && anker.minimum !== null && anker.minimum < schwelle;
}

/** Ein Text aus einer Quelle, getrimmt; leer zaehlt als nicht da. */
function textAus(quelle: Record<string, unknown> | null, feld: string): string | null {
  const wert = quelle?.[feld];
  if (typeof wert !== 'string') return null;
  const sauber = wert.trim();
  return sauber === '' ? null : sauber;
}

/** Vor- und Nachname des ersten Eintrags einer Mieterliste, oder null. */
function ersterMieter(liste: unknown): string | null {
  if (!Array.isArray(liste) || liste.length === 0) return null;
  const erster = liste[0] as { vorname?: unknown; nachname?: unknown } | null;
  const nachname = typeof erster?.nachname === 'string' ? erster.nachname.trim() : '';
  if (nachname === '') return null;
  const vorname = typeof erster?.vorname === 'string' ? erster.vorname.trim() : '';
  return vorname === '' ? nachname : `${vorname} ${nachname}`;
}

/**
 * Was aus einer Lesung in den Namen eines Blattes darf.
 *
 * **Die Schwelle.** Verworfen wird, was **nachweislich** schwach ist: liegt die
 * kleinste Wortsicherheit der Fundstelle unter `schwelle`, gibt es das Feld
 * hier nicht. Ein Feld ohne Verankerung wird dagegen genommen — nicht jedes
 * Blatt kommt durch die Texterkennung, und ein Vertrag aus einer PDF mit
 * Textebene hat gar keine Wortsicherheiten. Ihn deshalb namenlos zu lassen
 * waere die schlechtere Auskunft. `treffer > 1` fuehrt **nicht** zum
 * Verwerfen: dass ein Ausschnitt zweimal auf dem Blatt steht, macht ihn nicht
 * falsch, nur die Stelle mehrdeutig, und die braucht ein Name nicht. Welche
 * Schwelle gilt, entscheidet der Server (`SCHWELLE_KLAR`); hier wird sie nur
 * angewandt. → ADR 0113, ADR 0150
 *
 * **Die Anschrift des zugeordneten Hauses geht vor.** Sie ist bestaetigt,
 * einheitlich geschrieben und hat keine Wortsicherheit, an der sie scheitern
 * koennte. Erst ohne Zuordnung zaehlt, was gelesen wurde.
 *
 * **Mietvertrag und Mietanpassung lesen auch `gelesen`.** Ihr gepruefter
 * Vorschlag fuehrt weder Anschrift noch Geschoss, und `mieter` ist dort die
 * **Zahl** der Mieter, keine Liste. Mit dem Vorschlag allein bekamen sie deshalb
 * nie ihren Mieter in den Namen, wie ADR 0150 es verlangt, sondern hiessen
 * "Mietvertrag 1", "Mietvertrag 2" — oder nach der Uebernahme alle gleich nach
 * dem Haus (Issue #473). Was der Vorschlag nicht fuehrt, kommt fuer diese
 * beiden Arten aus `gelesen`, unter derselben Schwelle; der erste Mieter hat
 * seine Fundstelle dort unter `mieter.1`. Fuer die uebrigen Arten bleibt es
 * beim Vorschlag.
 */
export function angabenFuerDenNamen(
  dokumentart: Dokumentart | null,
  lesung: Lesung,
  anschriftDesHauses: string | null,
  schwelle: number,
): Angaben {
  const { vorschlag, gelesen, verankerung } = lesung;
  const auchGelesen = dokumentart !== null && AM_MIETVERHAELTNIS.has(dokumentart);

  const feld = (name: string): string | null => {
    if (schwach(verankerung?.[name], schwelle)) return null;
    return textAus(vorschlag, name) ?? (auchGelesen ? textAus(gelesen, name) : null);
  };

  const vomBlatt = (() => {
    const strasse = feld('objekt_strasse');
    if (strasse === null) return null;
    const nummer = feld('objekt_hausnummer');
    return nummer === null ? strasse : `${strasse} ${nummer}`;
  })();

  const hauptmieter = (() => {
    if (!schwach(verankerung?.mieter, schwelle)) {
      const ausVorschlag = ersterMieter(vorschlag?.mieter);
      if (ausVorschlag !== null) return ausVorschlag;
    }
    if (!auchGelesen || schwach(verankerung?.['mieter.1'], schwelle)) return null;
    return ersterMieter(gelesen?.mieter);
  })();

  /* Der Abrechnungszeitraum, nur wenn beide Enden dastehen. Die Verankerung
     steht unter **einem** Schluessel, `abrechnungszeitraum`, und nicht unter
     den beiden Feldnamen: auf dem Blatt ist der Zeitraum eine Zeile und damit
     eine Fundstelle (Issue #116). */
  const zeitraum = (() => {
    if (schwach(verankerung?.abrechnungszeitraum, schwelle)) return null;
    const von = textAus(vorschlag, 'abrechnungszeitraum_von');
    const bis = textAus(vorschlag, 'abrechnungszeitraum_bis');
    return von && bis ? { von, bis } : null;
  })();

  return {
    adresse: anschriftDesHauses ?? vomBlatt,
    /* Die Etage vor der Lage: "1. OG" sagt mehr als "links", und wo beides
       dasteht, ist die Etage die groebere und damit verlaesslichere Angabe. */
    geschoss: feld('einheit_etage') ?? feld('einheit_lage'),
    hauptmieter,
    einheit: feld('einheit_bezeichnung'),
    zeitraum,
  };
}

/**
 * Der Trenner zwischen den Stuecken.
 *
 * Halbgeviertstrich mit Leerzeichen, nicht der Bindestrich der Tastatur: der
 * verbindet Wortteile, dieser trennt Angaben. Ein Name ist Text fuer den
 * Vermieter und folgt denselben Regeln wie jeder andere.
 */
const TRENNER = ' – ';

/**
 * Das Jahr einer Abrechnung, in der Schreibweise ihres Zeitraums.
 *
 * Deckt sich der Zeitraum mit dem Kalenderjahr, steht das Jahr allein: `2024`.
 * Laeuft er ueber den Jahreswechsel, stehen beide zweistellig: `24/25`. Die
 * zweite Form ist keine Verzierung — ein Vermieter mit abweichendem
 * Abrechnungsjahr hat fuer dasselbe Haus zwei Blaetter, die sich sonst nur am
 * Dateidatum unterscheiden wuerden.
 *
 * Abgeleitet und nicht gefragt: welches Abrechnungsprinzip gilt, steht im
 * Zeitraum selbst.
 */
export function jahresangabe(von: string, bis: string): string | null {
  const a = von.slice(0, 10);
  const b = bis.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(a) || !/^\d{4}-\d{2}-\d{2}$/.test(b)) return null;

  const jahrVon = a.slice(0, 4);
  const jahrBis = b.slice(0, 4);
  if (jahrVon === jahrBis) return jahrVon;
  return `${jahrVon.slice(2)}/${jahrBis.slice(2)}`;
}

/** Fuegt zusammen, was vorhanden ist, und laesst aus, was fehlt. */
function verbinde(stuecke: (string | null)[]): string {
  return stuecke
    .map((s) => (typeof s === 'string' ? s.trim() : ''))
    .filter((s) => s.length > 0)
    .join(TRENNER);
}

function art(beleg: Benennungseingang): string {
  return beleg.dokumentart === null ? OHNE_ART : NAME_JE_ART[beleg.dokumentart];
}

/** Die Einheitenkennung, aber nur wenn sie ueberhaupt etwas unterscheidet. */
function einheit(beleg: Benennungseingang): string | null {
  return beleg.mehrere_einheiten ? beleg.einheit : null;
}

/**
 * Benennt einen ganzen Stapel.
 *
 * Als Stapel und nicht je Blatt, weil zwei Regeln den Stapel brauchen:
 * Rechnungen werden durchnummeriert, und ein Blatt, von dem weder Anschrift
 * noch Mieter zu haben sind, bekommt eine laufende Nummer hinter seiner Art.
 * Beides ist aus einem einzelnen Blatt heraus nicht zu entscheiden.
 *
 * Die Nummer folgt der uebergebenen Reihenfolge. Der Aufrufer gibt die Blaetter
 * nach `erstellt_am` — dann traegt das zuerst abgelegte die 1, und ein spaeter
 * hinzugekommenes haengt sich hinten an, statt die Namen der anderen zu
 * verschieben.
 *
 * Gibt eine Zuordnung von Kennung auf Namen zurueck und nicht die Blaetter
 * selbst: der Aufrufer haelt die Blaetter ohnehin in der Hand.
 */
export function benenne(belege: readonly Benennungseingang[]): Map<string, string> {
  const namen = new Map<string, string>();

  /* Je Art ein eigener Zaehler. "Rechnung 1" und "Mietvertrag 1" stehen
     nebeneinander, ohne dass eines der beiden eine Luecke bekommt. */
  const zaehler = new Map<string, number>();
  const naechste = (bezeichnung: string): number => {
    const n = (zaehler.get(bezeichnung) ?? 0) + 1;
    zaehler.set(bezeichnung, n);
    return n;
  };

  for (const beleg of belege) {
    const bezeichnung = art(beleg);

    /* Die Rechnung traegt ihre Nummer **immer**. Sie ist das haeufigste Blatt
       im Haus, und zwanzig Rechnungen derselben Anschrift waeren sonst
       zwanzigmal derselbe Name. */
    if (beleg.dokumentart === 'rechnung') {
      namen.set(beleg.id, verbinde([
        `${bezeichnung} ${naechste(bezeichnung)}`,
        beleg.adresse,
        einheit(beleg),
      ]));
      continue;
    }

    /* Die Betriebskostenabrechnung traegt statt der Wohnung ihr Jahr: es gibt
       je Haus und Jahr genau eine, und das Jahr ist, wonach gesucht wird. */
    if (beleg.dokumentart === 'eigene_abrechnung') {
      const jahr = beleg.zeitraum ? jahresangabe(beleg.zeitraum.von, beleg.zeitraum.bis) : null;
      const zusammen = verbinde([bezeichnung, beleg.adresse, einheit(beleg), jahr]);
      /* Ohne Anschrift **und** ohne Jahr bleibt nur die Art uebrig. Dann
         nummerieren, wie bei jedem anderen Blatt ohne Merkmale. */
      namen.set(
        beleg.id,
        zusammen === bezeichnung ? `${bezeichnung} ${naechste(bezeichnung)}` : zusammen,
      );
      continue;
    }

    /* Alles Uebrige: Anschrift, dahinter das, was die Wohnung benennt.

       Haengt das Blatt an einem **Mietverhaeltnis**, ist das der Hauptmieter.
       Vertrag und Anpassung gehoeren einer Person und nicht dem Haus: gesucht
       wird "der Vertrag von Frau Berger", und wo einem Haus zwei Wohnungen im
       selben Geschoss gehoeren, unterscheidet "1. OG" ohnehin nichts. Fehlt
       der Mieter, tritt das Geschoss an seine Stelle.

       Bei **jedem anderen Blatt** bleibt das Geschoss vorn. Es haengt am Haus
       und nicht an einer Person, und es aendert sich nicht, wenn jemand
       auszieht. → ADR 0150, ersetzt 0113 */
    const wohnung = beleg.dokumentart !== null && AM_MIETVERHAELTNIS.has(beleg.dokumentart)
      ? beleg.hauptmieter ?? beleg.geschoss
      : beleg.geschoss ?? beleg.hauptmieter;
    const zusammen = verbinde([bezeichnung, beleg.adresse, wohnung]);

    namen.set(
      beleg.id,
      zusammen === bezeichnung ? `${bezeichnung} ${naechste(bezeichnung)}` : zusammen,
    );
  }

  return namen;
}

// --- Der Name von Hand. ADR 0277 ------------------------------------------------

/** Wie lang ein Name von Hand hoechstens sein darf. Die Datenbank laesst 240 zu. */
export const NAME_HOECHSTENS = 120;

/** Was der Server aus einem eingegebenen Namen macht, oder warum er ihn ablehnt. */
export type Namenseingabe =
  | { ok: true; name: string | null }
  | { ok: false; meldung: string };

/**
 * Prueft einen Namen von Hand und bringt ihn in Form. Rein. ADR 0277.
 *
 * An den Raendern gekuerzt, Leerraum in ihm zu einem Leerzeichen. Leer, nur
 * Leerraum oder null heisst: zurueck auf den Namen nach der Regel. Abgelehnt
 * werden Steuerzeichen und mehr als `NAME_HOECHSTENS` Zeichen; eine Zahl oder
 * ein Objekt statt Text ebenso.
 */
export function nameVonHand(roh: unknown): Namenseingabe {
  if (roh === null || roh === undefined) return { ok: true, name: null };
  if (typeof roh !== 'string') return { ok: false, meldung: 'Der Name muss Text sein.' };
  // Steuerzeichen ausser Leerraum: ein Name wird angezeigt und nie ausgefuehrt,
  // aber unsichtbare Zeichen machen zwei gleich aussehende Namen verschieden.
  if (/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(roh)) {
    return { ok: false, meldung: 'Der Name enthält ein Steuerzeichen.' };
  }
  // Richtungs- und Nullbreitenzeichen: unsichtbar, und sie drehen oder trennen,
  // was angezeigt wird (Durchsicht vom 2026-10-05).
  if (/[\u200B-\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069\u061C\uFEFF]/.test(roh)) {
    return { ok: false, meldung: 'Der Name enthält ein unsichtbares Zeichen.' };
  }
  const name = roh.replace(/\s+/g, ' ').trim();
  if (name === '') return { ok: true, name: null };
  if ([...name].length > NAME_HOECHSTENS) {
    return { ok: false, meldung: `Der Name darf höchstens ${NAME_HOECHSTENS} Zeichen lang sein.` };
  }
  return { ok: true, name };
}

/**
 * Der Name von Hand, der fuer ein Dokument gilt, oder null. Rein. ADR 0277.
 *
 * Der des Kopfes, sonst der erste seiner angehaengten Blaetter in
 * Seitenreihenfolge. Der Name wandert beim Umhaengen und Zusammenfuegen nicht
 * mit; gesucht wird er hier, beim Lesen der Liste.
 */
export function geltenderNameVonHand(
  kopf: string | null,
  angehaengte: readonly { seite: number | null; name_von_hand: string | null }[],
): string | null {
  if (kopf !== null) return kopf;
  const geordnet = [...angehaengte].sort((a, b) => (a.seite ?? 0) - (b.seite ?? 0));
  return geordnet.find((b) => b.name_von_hand !== null)?.name_von_hand ?? null;
}
