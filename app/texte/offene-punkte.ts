// Die Saetze zu den offenen Punkten aus lib/modell.ts.
//
// Diese Datei gehoert der Oberflaeche. Wer sie aendert, aendert, was der
// Vermieter liest, und nichts weiter — der Kern kennt sie nicht und prueft
// ohne sie. Siehe ADR 0055.
//
// Die Texte sind beim Umzug **zeichengleich** uebernommen worden. Das war
// Absicht: die fuenfzig Zusicherungen in tests/mietverhaeltnis.test.ts pruefen
// weiterhin den Wortlaut und haben damit den Umbau selbst geprueft.
//
// Der Rahmen darum — „Es fehlt noch: …" — steht in app/erfassung.tsx und
// gehoerte schon immer der Oberflaeche.

import type { Erwartung, Feld, OffenerPunkt, PosFeld, Reihe, StufenFeld } from '@/lib/modell';

/** Woran der Punkt haengt. Dasselbe Feld heisst je nach Maske anders. */
export type Maske = 'objekt' | 'einheit' | 'mietverhaeltnis' | 'beleg';

const FELD: Record<Feld, string> = {
  bezeichnung: 'Bezeichnung',
  strasse: 'Straße',
  hausnummer: 'Hausnummer',
  plz: 'Postleitzahl',
  ort: 'Ort',
  gesamtflaeche_m2: 'Gesamtfläche',
  baujahr: 'Baujahr',
  wirtschaftsjahr_beginn: 'Beginn des Abrechnungsjahres',
  heizungsart: 'Heizungsart',
  verbrauchsanteil_heizung: 'Verbrauchsanteil Heizung',
  verbrauchsanteil_warmwasser: 'Verbrauchsanteil Warmwasser',
  miteigentumsanteile_gesamt: 'Miteigentumsanteile insgesamt',
  etage: 'Etage',
  wohnflaeche_m2: 'Wohnfläche',
  zimmer: 'Zimmerzahl',
  miteigentumsanteil: 'Miteigentumsanteil',
  einheit_id: 'Einheit',
  beginn: 'Beginn',
  ende: 'Ende',
  lieferant: 'Von wem die Rechnung stammt',
  rechnungsdatum: 'Rechnungsdatum',
  // Seit ADR 0253 keine Pflicht mehr; der Kern meldet diesen Punkt nicht
  // mehr, der Typ fuehrt ihn noch (lib/modell.ts).
  zahlungsdatum: 'Bezahlt im Abrechnungsjahr',
  bruttobetrag: 'Gesamtbetrag der Rechnung',
  positionen: 'Mindestens eine Kostenart',
};

/** Wo ein Feld in einer bestimmten Maske anders heisst. */
const FELD_JE_MASKE: Partial<Record<Maske, Partial<Record<Feld, string>>>> = {
  mietverhaeltnis: {
    bezeichnung: 'Bezeichnung des Mietverhältnisses',
    einheit_id: 'Einheit auswählen',
    beginn: 'Beginn des Mietverhältnisses',
  },
};

const ERWARTET: Record<Erwartung, string> = {
  zahl: 'nur die Zahl',
  zahl_ohne_einheit: 'nur die Zahl, ohne Einheit',
  jahreszahl: 'nur die Jahreszahl',
  tag_und_monat: 'Tag und Monat als Zahl',
  zahl_ohne_prozent: 'nur die Zahl, ohne Prozentzeichen',
  flaeche_ohne_einheit: 'nur die Zahl, ohne m² oder qm',
  datum: 'kein gültiges Datum',
  betrag: 'kein gültiger Betrag',
  personen_zwei_nachkommastellen: 'eine Zahl mit höchstens zwei Nachkommastellen, etwa 2 oder 2,23',
};

const REIHE: Record<Reihe, string> = {
  vorauszahlung: 'Vorauszahlung',
  personenzahl: 'Personenzahl',
};

const STUFENFELD: Record<StufenFeld, string> = {
  gueltig_ab: 'gilt ab welchem Datum',
  betriebskosten: 'Betriebskosten',
  heizkosten: 'Heizkosten',
  personen: 'Anzahl Personen',
};

const POSFELD: Record<PosFeld, string> = {
  kostenart: 'Kostenart auswählen',
  zeitpunkt: 'Datum',
  zeitraum_von: 'Zeitraum, ab wann',
  zeitraum_bis: 'Zeitraum, bis wann',
  umlageschluessel: 'Wie wird verteilt',
  betraege_je_einheit: 'Beträge je Einheit',
  einheit: 'Welche Einheit die Kosten trägt',
  betrag: 'Betrag',
};

/** Ein Datum so, wie es hier jemand schreiben würde. */
function alsDatum(iso: string): string {
  const t = iso.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(t)) return t;
  const [j, m, tag] = t.split('-');
  return `${tag}.${m}.${j}`;
}

/** Cent als Euro-Betrag mit Komma. */
function euro(cent: number): string {
  const v = Math.abs(cent);
  return `${cent < 0 ? '-' : ''}${Math.floor(v / 100)},${String(v % 100).padStart(2, '0')}`;
}

function feldname(feld: Feld, maske: Maske): string {
  return FELD_JE_MASKE[maske]?.[feld] ?? FELD[feld];
}

/** Der Satz zu einem offenen Punkt. */
export function offenerPunktText(punkt: OffenerPunkt, maske: Maske): string {
  switch (punkt.art) {
    case 'fehlt':
      return feldname(punkt.feld, maske);
    case 'form':
      // Beim Mietverhaeltnis stehen Beginn und Ende ohne Zusatz vor dem
      // Doppelpunkt: „Beginn: kein gültiges Datum".
      return `${punkt.feld === 'beginn' && maske === 'mietverhaeltnis' ? 'Beginn' : feldname(punkt.feld, maske)}: `
        + ERWARTET[punkt.erwartet];
    case 'bereich':
      return `${feldname(punkt.feld, maske)}: erlaubt sind ${punkt.von} bis ${punkt.bis}`;
    case 'ende_vor_beginn':
      return 'Ende: liegt vor dem Beginn';
    case 'wohnung_fort':
      return 'Einheit: die zugeordnete Einheit gibt es nicht mehr, bitte neu auswählen';
    case 'reihe_leer':
      return punkt.reihe === 'vorauszahlung'
        ? 'Mindestens eine Vorauszahlung mit Gültigkeitsdatum'
        : 'Mindestens eine Angabe zur Personenzahl mit Gültigkeitsdatum';
    case 'stufe_fehlt':
      return `${REIHE[punkt.reihe]} ${punkt.nr}: ${STUFENFELD[punkt.feld]}`;
    case 'stufe_form':
      return punkt.feld === 'gueltig_ab'
        ? `${REIHE[punkt.reihe]} ${punkt.nr}: "gilt ab" ist kein gültiges Datum`
        : `${REIHE[punkt.reihe]} ${punkt.nr}: ${STUFENFELD[punkt.feld]} sind ${ERWARTET[punkt.erwartet]}`;
    case 'stufe_doppelt':
      return `${REIHE[punkt.reihe]} ${punkt.nr}: für dieses Datum gibt es schon `
        + (punkt.reihe === 'vorauszahlung' ? 'eine Vorauszahlung' : 'eine Angabe');
    case 'stufe_vor_beginn':
      return `${REIHE[punkt.reihe]} ${punkt.nr}: gilt ab einem Datum vor dem Beginn des Mietverhältnisses`;
    case 'luecke':
      return punkt.reihe === 'vorauszahlung'
        ? `Vorauszahlung: die erste gilt erst ab ${alsDatum(punkt.ab)}, das Mietverhältnis `
          + `beginnt aber am ${alsDatum(punkt.beginn)}. Für die Zeit dazwischen ist kein Betrag bekannt`
        : `Personenzahl: die erste Angabe gilt erst ab ${alsDatum(punkt.ab)}, das Mietverhältnis `
          + `beginnt aber am ${alsDatum(punkt.beginn)}. Für die Zeit dazwischen ist die Personenzahl unbekannt`;
    case 'ueberschneidung':
      return `Zeitraum überschneidet sich mit „${punkt.anderes}“ in derselben Einheit. `
        + 'Dieselbe Einheit kann nicht zweimal gleichzeitig vermietet sein, auch nicht für einen Tag. '
        + `Zwei gleichwertige Wege: „${punkt.frueheres}“ endet einen Tag früher, `
        + `oder das spätere beginnt einen Tag später als am ${alsDatum(punkt.spaeteresBeginn)}. Sie entscheiden`;
    case 'pos_fehlt':
      return `Kostenart ${punkt.nr}: ${POSFELD[punkt.feld]}`;
    case 'pos_kostenart_fort':
      return `Kostenart ${punkt.nr}: Diese Kostenart gibt es nicht mehr, bitte neu auswählen`;
    case 'pos_rueckfrage_offen':
      return `Kostenart ${punkt.nr}: Die Rückfrage zu dieser Kostenart ist noch nicht beantwortet`;
    case 'pos_wohnung_fort':
      return `Kostenart ${punkt.nr}: Die zugeordnete Einheit gibt es nicht mehr`;
    case 'pos_betraege_verwaist':
      return `Kostenart ${punkt.nr}: ${punkt.anzahl} Betrag/Beträge gehören zu einer Einheit, `
        + 'die es nicht mehr gibt';
    case 'summe_passt_nicht':
      return `Die Kostenarten ergeben zusammen ${euro(punkt.summeCent)} €, `
        + `die Rechnung lautet über ${euro(punkt.bruttoCent)} €`;
  }
}

/** Alle Sätze zu einer Liste, in derselben Reihenfolge. */
export function offenePunkteTexte(punkte: OffenerPunkt[], maske: Maske): string[] {
  return punkte.map((p) => offenerPunktText(p, maske));
}
