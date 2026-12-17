// Mitvermietetes aus dem Text der Erkennung, ohne Modell. ADR 0339.
//
// Gemessen am 2026-10-10 an 45 Lesungen von Mietvertraegen: die Erkennung
// liefert Kreuze und leere Kaestchen verlaesslich (181 von 184 auf zehn
// Seiten, gegen das Seitenbild), das Modell ordnet sie falsch zu (42 von 55
// Sachen ohne Preis falsch). Gemeinsam ist allen Vordrucken: **die Marke
// steht unmittelbar vor der Sache**, in einer Tabelle in der Zelle davor. Die
// Form wechselt je Vordruck -- ☑ und ☐, ein "x" in einer Zelle, eine Anzahl,
// ein "/" auf der Linie.
//
// Rein: kein Netz, keine Uhr, kein Modell. Die Lage auf der Seite wird nicht
// benutzt; die Erkennung liefert sie nur je Block.
//
// Was diese Datei nicht sieht: Streichungen. Sie kommen im Text der
// Erkennung nie an (Issue #982). Eine gestrichene Garage mit einem Kreuz
// davor ist hier markiert.

/** Eine Sache, vor deren Wort im Text eine Marke steht. */
export type MarkierteSache = {
  /** Code aus dem Katalog `mietsache_art` (Migration 0056). */
  art: string;
  /** Der Wortlaut vom Blatt, etwa "Kellerraum" oder "Einstellplatz". */
  wort: string;
  /** Die Marke vor dem Wort, wie sie im Text steht: "☑", "x", "/", "2". */
  marke: string;
  /** Die Anzahl, wenn die Marke eine Zahl ist. */
  anzahl: number | null;
  /** Die Nummer hinter dem Wort ("Nr. 1"), wenn das Blatt eine nennt. */
  nummer: string | null;
  /** Die Zeile, in der beides steht, gekuerzt. */
  zeile: string;
};

/**
 * Die Arten, nach denen gesucht wird, mit ihren Woertern. Reihenfolge zaehlt:
 * die laengeren Woerter zuerst, damit "Tiefgaragenstellplatz" nicht als
 * "Stellplatz" und "Einstellplatz" nie als Stellplatz gilt (ADR 0339,
 * Punkt 6). Einbaukueche und Moeblierung stehen nicht hier: sie stehen als
 * Freitext unter "Wohnungszubehoer" und tragen keine Marke.
 */
const ARTEN: readonly { art: string; muster: RegExp }[] = [
  { art: 'tiefgaragenstellplatz', muster: /Tiefgaragen(?:stell)?platz\w*|Tiefgarage\b/ },
  { art: 'sonstiges', muster: /Einstellpl[aä]tze?\b/ },
  { art: 'duplexparker', muster: /Duplex\w*/ },
  { art: 'carport', muster: /Carports?\b/ },
  { art: 'stellplatz', muster: /(?<![A-Za-zÄÖÜäöüß])Stellpl[aä]tze?\b/ },
  { art: 'garage', muster: /(?<![A-Za-zÄÖÜäöüß])Garage(?:\(n\)|n(?:pl[aä]tze?)?)?(?![a-zäöüß])/ },
  { art: 'keller', muster: /(?<![A-Za-zÄÖÜäöüß])Keller[A-Za-zäöüß]*(?![A-Za-zäöüß-])/ },
  { art: 'abstellraum', muster: /(?<![A-Za-zÄÖÜäöüß])Abstellr[aä]ume?\b/ },
  { art: 'garten', muster: /(?<![A-Za-zÄÖÜäöüß])G[aä]rten\b(?!\s*[-/]{1,2}\s*(?:mit|Hof))/ },
];

/**
 * Zeilen, die nie eine mitvermietete Sache nennen, auch wenn ein Wort darin
 * steht: die Schluesseluebergabe, die Hausordnung, die Mietzeilen mit ihren
 * Betraegen und ihre Ueberschriften, der Hinweis auf einen eigenen
 * Garagenvertrag. Gemessen an den Fehlern vom 2026-10-08 ("☑ Garagenschluessel"
 * wurde zur Garage, "2x Garage" aus der Schluesselzeile).
 */
const NIE: RegExp =
  /schl[uü]ssel|Briefkasten|Zugangskarte|Handsender|Schlie[sß]anlage|Feuerschutz|feuerpolizei|gelagert|lagern|Verg[uü]tung|Nettomiete|Netto ?miete|Sonstiges ?\/ ?Garage|Sonstiges \(Garage|Garage\/ ?Stellplatz|Garage\/ ?Sonstiges|Garagen-\s*\/\s*Stellplatz|Mietvertrag/i;

/**
 * Eine Zeile mit einem Geldbetrag ist eine Mietzeile, keine Sachzeile. Ein
 * Datum ("0.23.08.13", Kuerzel und Datum neben einer Streichung) ist keiner.
 */
const GELD = /(?:€|\bEUR\b|\bEuro\b|\bDM\b)|\d,\d{2}\b|\b\d{3,}\.\d{2}\b(?![.\d])|\d[.,]-/;

/**
 * Was eine Mitbenutzung einleitet. Ab dieser Zeile bis zum naechsten
 * Abschnitt zaehlt nichts: "☑ Garten/Hofplatz" unter den gemeinschaftlichen
 * Einrichtungen ist keine Sache der Wohnung (Lauf vom 2026-10-08).
 */
const MITBENUTZUNG = /gemeinschaftlich|mitzubenutzen|mitbenutz|Mitbenutz/i;

/**
 * Was eine gesperrte Mitbenutzung beendet: eine Ueberschrift, ein Paragraph,
 * eine roemische Ziffer. Eine Ziffer nur, wenn sie groesser ist als die der
 * Zeile, mit der die Mitbenutzung begann ("3. Gemeinschaftlich" endet bei
 * "4."): eine Aufzaehlung "1. Waschkueche, 2. Garten" darunter beendet sie
 * nicht.
 */
const UEBERSCHRIFT = /^\s*(?:#|§|[IVX]+\.\s)/;
const ZIFFER = /^\s*#*\s*\(?(\d{1,2})[.)]\s/;

/** Eine Marke: Kreuz, Haken, Strich auf der Linie oder Zahl. */
const MARKE = String.raw`☑|☒|✓|✔|✅|✗|✘|×|\[[xX✓✔]\]|\([xX]\)|[xX]|\/|\d{1,2}`;
/** Eine Marke als eigenes Zeichen oder eigene Zahl, unmittelbar vor dem Wort. */
const MARKE_IM_TEXT = new RegExp(`(?:^|[\\s|])(${MARKE})\\s*$`);
/** Eine Marke als ganze Tabellenzelle. */
const MARKE_IN_ZELLE = new RegExp(`^(?:${MARKE})$`);

/** Ein Kaestchen des Vordrucks, gesetzt oder leer. */
const KAESTCHEN = /[☐☑☒□■]/;

/** Das Ende eines Texts, das selbst eine Sache nennt (oder eine schon gefundene, ersetzt durch "·"). */
const SACHE_AM_ENDE = new RegExp(`(?:${ARTEN.map((a) => a.muster.source).join('|')}|\u00b7+)\\s*$`);

/** Was vor einer Zahl steht, wenn sie keine Anzahl ist: "Nr. 3", "Wohnung 09", "Hauptstr. 12". */
const KEINE_ANZAHL_DAVOR = /(?:Nr|Nummer|Wohnung|Whg|WE)\.?\s*:?\s*$|\.\s*$/i;

/**
 * Die Marke vor einer Stelle der Zeile, oder null. Durchsicht vom 2026-10-11:
 *
 * - Ein Strich zaehlt nur auf einem Vordruck ohne Kaestchen, und nur zwischen
 *   zwei Sachen oder am Anfang ("Garage(n) / Einstellplatz"): "Heizung /
 *   Keller" und "☐ Keller / Abstellraum" sind eine Aufzaehlung.
 * - Eine Zahl zaehlt nicht, wenn sie 0 ist oder zur Nummer davor gehoert
 *   ("☑ Keller Nr. 3 Stellplatz").
 */
function markeVor(davor: string, zeile: string): string | null {
  let marke: string | null = null;
  let vorDerMarke = '';
  // In einer Tabelle ist es die Zelle unmittelbar vor der Zelle des Worts.
  const zellen = davor.split('|');
  if (zellen.length > 1 && zellen[zellen.length - 1].trim() === '') {
    const vorige = zellen[zellen.length - 2].trim();
    if (MARKE_IN_ZELLE.test(vorige)) {
      marke = vorige;
      vorDerMarke = zellen.slice(0, -2).join('|');
    }
  } else {
    const text = zellen.length > 1 ? zellen[zellen.length - 1] : davor;
    const m = MARKE_IM_TEXT.exec(text);
    if (m) {
      marke = m[1];
      vorDerMarke = text.slice(0, text.length - m[0].length + m[0].indexOf(m[1]));
    }
  }
  if (marke === null) return null;
  if (marke === '/') {
    if (KAESTCHEN.test(zeile)) return null;
    if (vorDerMarke.trim() !== '' && !SACHE_AM_ENDE.test(vorDerMarke)) return null;
  }
  if (/^\d+$/.test(marke)) {
    if (Number(marke) === 0) return null;
    if (KEINE_ANZAHL_DAVOR.test(vorDerMarke)) return null;
  }
  return marke;
}

/**
 * Die Nummer in der Bezeichnung einer mitvermieteten Sache, getrennt von ihr:
 * "Nr. 4" ist die Nummer 4 ohne Bezeichnung, "Tiefgarage Nr. 12" die Nummer
 * 12 mit "Tiefgarage", ein vorgedrucktes "Nr." ohne Ziffer keine Nummer und
 * keine Bezeichnung. Rein. Dieselbe Lesart wie am Vermerk (`nummerNach`);
 * #927, #1150: bis dahin stand "Nr. 4" als Bezeichnung da.
 */
export function nummerAusBezeichnung(bezeichnung: string | null): { bezeichnung: string | null; nummer: string | null } {
  const text = bezeichnung?.trim() ?? '';
  const m = /^(.*?)[\s,/]*\b(?:Nr|Nummer)\b\.?\s*:?\s*([0-9][0-9A-Za-z]*)?\s*$/i.exec(text);
  const rest = m?.[1].trim() ?? '';
  // Mehr als eine Nummer ("Nr. 4 und Nr. 5"): keine Trennung.
  if (!m || /\b(?:Nr|Nummer)\b/i.test(rest)) return { bezeichnung: text === '' ? null : text, nummer: null };
  return { bezeichnung: rest === '' ? null : rest, nummer: m[2] ?? null };
}

/** Die Nummer hinter dem Wort, etwa aus "Garage Nr. 1" oder "Keller/Nr. 4". */
function nummerNach(danach: string): string | null {
  const m = /^\s*(?:\/\s*)?Nr\.?\s*([0-9][0-9A-Za-z]*)/.exec(danach);
  return m ? m[1] : null;
}

/**
 * Die Sachen, vor deren Wort im Text der Seiten eine Marke steht. Je Art die
 * erste Fundstelle; eine Art ohne Marke fehlt. ADR 0339, Punkte 4 bis 6.
 */
export function markierteSachen(seitentexte: readonly string[]): MarkierteSache[] {
  const funde = new Map<string, MarkierteSache>();
  for (const { art, schluessel, wort, davor, danach, zeile } of sachwoerter(seitentexte)) {
    const marke = markeVor(davor, zeile);
    if (marke !== null && !funde.has(schluessel)) {
      funde.set(schluessel, {
        art,
        wort,
        marke,
        anzahl: /^\d+$/.test(marke) ? Number(marke) : null,
        nummer: nummerNach(danach),
        zeile: zeile.slice(0, 160),
      });
    }
  }
  return [...funde.values()];
}

/** Ein Wort einer Sache in einer Zeile, die eine Sache nennen kann, mit dem Text davor und danach. */
type Sachwort = { art: string; schluessel: string; wort: string; davor: string; danach: string; zeile: string };

/**
 * Jedes Wort einer Sache in den Zeilen, die eine Sache nennen koennen: ohne
 * die gesperrte Mitbenutzung, ohne die Zeilen aus `NIE` und ohne Zeilen mit
 * Geld. `schluessel` ist die Art, bei `sonstiges` mit dem Wort. Dieselbe
 * Lesart fuer `markierteSachen` und `ausdruecklichLeereSachen`.
 */
function* sachwoerter(seitentexte: readonly string[]): Generator<Sachwort> {
  // Die Sperre der Mitbenutzung gilt ueber eine Seite hinaus, bis zum
  // naechsten Abschnitt. `null` heisst: keine; sonst die Ziffer, mit der sie
  // begann, oder -1, wenn sie keine trug.
  let mitbenutzung: number | null = null;
  for (const text of seitentexte) {
    for (const roh of text.split('\n')) {
      // Auszeichnung des Markdowns und das Zeichen, das ein Symbol farbig macht.
      const zeile = roh.replace(/\*\*|__|\uFE0F/g, '').trim();
      if (zeile === '') continue;
      const ziffer = ZIFFER.exec(zeile);
      if (UEBERSCHRIFT.test(zeile)
        || (mitbenutzung !== null && mitbenutzung >= 0 && ziffer !== null && Number(ziffer[1]) > mitbenutzung)) {
        mitbenutzung = null;
      }
      if (MITBENUTZUNG.test(zeile)) {
        mitbenutzung = ziffer !== null ? Number(ziffer[1]) : -1;
        continue;
      }
      if (mitbenutzung !== null || NIE.test(zeile) || GELD.test(zeile)) continue;
      let rest = zeile;
      for (const { art, muster } of ARTEN) {
        const global = new RegExp(muster.source, 'g');
        for (const m of rest.matchAll(global)) {
          const von = m.index ?? 0;
          yield {
            art,
            schluessel: art === 'sonstiges' ? `sonstiges:${m[0].toLowerCase()}` : art,
            wort: m[0],
            davor: rest.slice(0, von),
            danach: rest.slice(von + m[0].length),
            zeile,
          };
        }
        // Ein Wort, das hier gefunden ist, gilt fuer die folgenden Arten nicht
        // mehr: "Tiefgaragenstellplatz" ist kein Stellplatz. Ersetzt durch ein
        // Zeichen, das keine Marke ist -- Leerraum liesse ein "/" davor
        // ueber das Wort hinweg fuer das naechste gelten.
        rest = rest.replace(global, (w) => '\u00b7'.repeat(w.length));
      }
    }
  }
}

// --- Das leere Kaestchen, ADR 0401 -------------------------------------------

/** Eine Sache, an deren Wort im Text ein leeres Kaestchen steht und nirgends eine Marke. */
export type LeereSache = {
  /** Code aus dem Katalog `mietsache_art`, wie bei `MarkierteSache`. */
  art: string;
  /** Der Wortlaut vom Blatt, etwa "Garage(n)". */
  wort: string;
  /** Die Zeile, in der es steht, gekuerzt. */
  zeile: string;
};

/**
 * Ein leeres Kaestchen des Vordrucks, als eigenes Zeichen oder als ganze
 * Tabellenzelle. Ein fehlendes Kaestchen ist nicht leer (ADR 0401, Punkt 1),
 * und eine Zelle, die mit einem Kaestchen beginnt, gehoert dem Wort darin
 * ("| Garage | ☐ Keller |").
 */
const LEER = /^[☐□]$/;
/** Eine Frage mit zwei Kaestchen hinter dem Wort: "Garage ☐ nein ☑ ja". Dann ist das Kaestchen keine Aussage ueber das Wort allein. */
const JA_NEIN = /^\s*[☐□☑☒■]\s*(?:nein|ja)\b/i;
/** Eine Marke unmittelbar hinter dem Wort: "Garage ☑". Ein "x" allein zaehlt hier nicht, es koennte zum naechsten Wort gehoeren. */
const MARKE_DANACH = /^\s*(?:☑|☒|■|✓|✔|✅|✗|✘|×|\[[xX✓✔]\]|\([xX]\))/;

/** Was unmittelbar vor dem Wort steht: das Zeichen am Ende des Texts, oder in einer Tabelle die Zelle davor. */
function unmittelbarDavor(davor: string): string {
  const zellen = davor.split('|');
  if (zellen.length > 1 && zellen[zellen.length - 1].trim() === '') return zellen[zellen.length - 2].trim();
  const text = zellen[zellen.length - 1].trimEnd();
  return text.slice(-1);
}

/** Was unmittelbar hinter dem Wort steht: das erste Zeichen danach, oder in einer Tabelle die naechste Zelle. */
function unmittelbarDanach(danach: string): string {
  const zellen = danach.split('|');
  if (zellen.length > 1 && zellen[0].trim() === '') return zellen[1].trim();
  return zellen[0].trimStart().slice(0, 1);
}

/**
 * Die Sachen, die das Blatt ausdruecklich leer laesst. Rein. ADR 0401,
 * Issue #1145.
 *
 * Eine Art gilt als leer, wenn **alle drei** zutreffen:
 * - unmittelbar vor oder hinter ihrem Wort steht ein leeres Kaestchen (☐),
 *   in einer Zeile ohne Geld, ausserhalb der Mitbenutzung und nicht in einer
 *   Schluesselzeile -- dieselben Zeilen wie bei `markierteSachen`;
 * - an diesem Wort steht auf keiner Seite eine Marke;
 * - und nirgends sonst im Text eine Marke fuer dieselbe Art
 *   (`markierteSachen`).
 *
 * Der Vorbehalt aus #1145: ein Kaestchen hinter dem Wort kann zum naechsten
 * Wort gehoeren ("Garage(n) ☐ Einstellplatz"). Gilt es fuer das naechste,
 * ist das erste trotzdem nicht markiert; leer heisst deshalb nur, dass keine
 * Seite eine Marke traegt, nicht, dass das Kaestchen gerade diesem Wort
 * gehoert. Steht neben dem Wort eine gesetzte Marke ("☐ Garage ☑
 * Einstellplatz"), gilt es nicht als leer, auch wenn die Marke vermutlich dem
 * naechsten Wort gehoert: im Zweifel nicht.
 *
 * Je Art die erste Fundstelle; bei `sonstiges` je Wortlaut.
 */
export function ausdruecklichLeereSachen(seitentexte: readonly string[]): LeereSache[] {
  const markiert = new Set(markierteSachen(seitentexte).map((m) => (m.art === 'sonstiges' ? `sonstiges:${m.wort.toLowerCase()}` : m.art)));
  const leer = new Map<string, LeereSache>();
  for (const w of sachwoerter(seitentexte)) {
    if (markiert.has(w.schluessel) || leer.has(w.schluessel) || JA_NEIN.test(w.danach)) continue;
    const vor = unmittelbarDavor(w.davor);
    const nach = unmittelbarDanach(w.danach);
    const kaestchen = LEER.test(vor) || LEER.test(nach);
    const marke = markeVor(w.davor, w.zeile) !== null || MARKE_DANACH.test(w.danach)
      || (nach !== '' && !LEER.test(nach) && MARKE_IN_ZELLE.test(nach) && w.danach.split('|').length > 1);
    if (kaestchen && !marke) leer.set(w.schluessel, { art: w.art, wort: w.wort, zeile: w.zeile.slice(0, 160) });
  }
  return [...leer.values()];
}
