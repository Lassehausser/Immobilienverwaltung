// Verteilung einer Kostenzeile auf die Einheiten eines Objekts.
//
// Der Weg einer Kostenzeile bis zum Mieter hat zwei Schritte, die hier
// bewusst getrennt sind:
//
//   1. Kosten auf Einheiten. Das macht diese Datei. Der Schluessel entscheidet,
//      nach welchem Gewicht verteilt wird.
//   2. Einheit auf Mietverhaeltnisse. Wechselt der Mieter unterjaehrig, wird
//      der Anteil der Wohnung zeitanteilig geteilt. Das ist ein eigener
//      Schritt und kommt spaeter, weil er Mietverhaeltnisse braucht, die die
//      Erfassung noch nicht kennt.
//
// Die Trennung ist nicht nur Ordnung: Schritt 1 haengt allein an den
// Eigenschaften der Wohnung, Schritt 2 allein an der Zeit. Zusammengelegt
// waeren beide schwerer zu pruefen.
//
// AGENTS.md Regel 2: keine Abhaengigkeiten, reine Funktionen.

import type { Umlageschluessel } from '../katalog';
import { pruefeGanzzahl, verteile, type Verteilung } from './geld';

/**
 * Was der Rechenkern von einer Wohnung wissen muss, um zu verteilen.
 *
 * Alle Groessen sind ganze Zahlen in einheitlicher Skala, damit nirgends
 * Fliesskomma gerechnet wird. Eine Wohnflaeche von 74,3 m² wird als 743
 * uebergeben, ein Miteigentumsanteil von 207 als 207.
 */
export type EinheitFuerUmlage = {
  id: string;
  /** Wohnflaeche in Zehntel-Quadratmetern. */
  wohnflaecheZehntel: number;
  /**
   * Zaehler des Miteigentumsanteils, in einer Skala fuer alle Einheiten. Der
   * Server uebergibt Zehntausendstel, gekuerzt durch den groessten gemeinsamen
   * Teiler aller Anteile (Issue #482, ADR 0232).
   * Null, wenn das Objekt keine WEG ist.
   */
  miteigentumsanteil: number;
  /**
   * Ob die Einheit an der Zentralheizung des Objekts haengt, und ob ihr
   * Warmwasser aus der zentralen Anlage kommt (ADR 0487). Fehlt: ja, wie bei
   * jedem Haus bis zum 2026-11-11. Diese Datei liest beides nicht; welche
   * Kostenzeile nur die versorgten Einheiten trifft, entscheidet
   * `rechneAbrechnung` in abrechnung.ts.
   */
  zentralheizung?: boolean;
  warmwasserZentral?: boolean;
};

export type UmlageErgebnis = Verteilung & {
  /** Dieselbe Reihenfolge wie die uebergebenen Einheiten. */
  einheitIds: string[];
};

/** Kostenzeilen mit diesem Schluessel gehen nicht an die Mieter. */
export function istUmlagefaehig(schluessel: Umlageschluessel): boolean {
  return schluessel !== 'nicht_umlagefaehig';
}

function mitIds(einheiten: EinheitFuerUmlage[], v: Verteilung): UmlageErgebnis {
  return { ...v, einheitIds: einheiten.map((e) => e.id) };
}

/**
 * Die Gewichte, nach denen ein Schluessel auf die Wohnungen verteilt, in der
 * Reihenfolge der Einheiten -- oder null, wo nicht nach einer Groesse
 * verteilt wird (Direktzuordnung, externe Abrechnung, nicht umlagefaehig).
 *
 * **Eine Quelle fuer Rechnung und Dokument.** `verteileNachSchluessel`
 * verteilt mit genau diesen Gewichten, und `rechneAbrechnung` gibt ihre Summe und das
 * Gewicht der Wohnung als Bezugsgroesse mit aus. Das Dokument an den Mieter
 * nennt sie -- „Ihre Wohnung 120,0 m² von 480,0 m²“ -- und kann damit nie
 * etwas anderes sagen, als womit gerechnet wurde (ADR 0246).
 *
 * Prueft nichts: die Pruefung der Vorgaben bleibt in `verteileNachSchluessel`,
 * das diese Funktion erst danach aufruft. Fehlt eine Vorgabe, zaehlt die
 * Wohnung mit null.
 */
export function gewichteNachSchluessel(
  schluessel: Umlageschluessel,
  einheiten: EinheitFuerUmlage[],
  vorgabe?: {
    verbrauchJeEinheit?: Record<string, number>;
    personengewichteJeEinheit?: Record<string, number>;
    einheitId?: string;
    anteileJeEinheit?: Record<string, number>;
  },
): number[] | null {
  switch (schluessel) {
    case 'wohnflaeche': return einheiten.map((e) => e.wohnflaecheZehntel);
    case 'einheiten': return einheiten.map(() => 1);
    case 'miteigentumsanteile': return einheiten.map((e) => e.miteigentumsanteil);
    case 'verbrauch': return einheiten.map((e) => vorgabe?.verbrauchJeEinheit?.[e.id] ?? 0);
    case 'personen': return einheiten.map((e) => vorgabe?.personengewichteJeEinheit?.[e.id] ?? 0);
    // Mit Anteilen je Wohnung wird nach ihnen verteilt (ADR 0357), und sie
    // sind die Bezugsgroesse; an eine einzige Wohnung gibt es keine.
    case 'direktzuordnung':
      return vorgabe?.anteileJeEinheit ? einheiten.map((e) => vorgabe.anteileJeEinheit?.[e.id] ?? 0) : null;
    case 'externe_abrechnung':
    case 'nicht_umlagefaehig':
      return null;
  }
}

/**
 * Weist Angaben zu Wohnungen ab, die es im Objekt nicht gibt.
 *
 * Solche Verweise entstehen nicht durch Vertippen, sondern wenn eine Wohnung
 * geloescht und neu angelegt wurde: die alte Kennung zeigt dann ins Leere.
 * Ohne diese Pruefung verschwaende die Angabe stillschweigend, und die
 * uebrigen Wohnungen truegen ihren Anteil mit.
 */
function pruefeKennungen(
  einheiten: EinheitFuerUmlage[],
  angaben: Record<string, number>,
  was: string,
): void {
  const fremd = Object.keys(angaben).filter((id) => !einheiten.some((e) => e.id === id));
  if (fremd.length > 0) {
    throw new Error(
      `${was} verweisen auf Einheiten, die es in diesem Objekt nicht gibt: ${fremd.join(', ')}. ` +
        'Wurde eine Einheit entfernt und neu angelegt, muss die Angabe neu zugeordnet werden.',
    );
  }
}

/**
 * Verlangt zu jeder Wohnung eine Angabe, auch wenn sie null lautet.
 *
 * Eine fehlende Angabe wurde frueher stillschweigend zu null. Damit war
 * "unbekannt" nicht mehr von "nichts verbraucht" zu unterscheiden, und beide
 * ergaben dasselbe Ergebnis: die Wohnung traegt nichts, die uebrigen tragen
 * ihren Anteil mit. Bei einer leerstehenden Wohnung ist das richtig, bei einer
 * vergessenen Ablesung falsch, und von aussen sah man den Unterschied nicht.
 *
 * Deshalb muss die Null ausdruecklich dastehen. Sie ist dann eine Aussage und
 * keine Annahme.
 */
function pruefeVollstaendig(
  einheiten: EinheitFuerUmlage[],
  angaben: Record<string, number>,
  was: string,
  nullBedeutet: string,
): void {
  const fehlend = einheiten.filter((e) => angaben[e.id] === undefined).map((e) => e.id);
  if (fehlend.length > 0) {
    throw new Error(
      `${was} fehlen für: ${fehlend.join(', ')}.\n` +
        'Ohne Angabe lässt sich nicht unterscheiden, ob nichts anfiel oder ob die Angabe ' +
        'vergessen wurde. Beides ergäbe dasselbe Ergebnis, und nur eines davon wäre richtig.\n' +
        `Steht die Einheit leer oder ist tatsächlich nichts angefallen, tragen Sie ` +
        `ausdruecklich 0 ein: ${nullBedeutet}`,
    );
  }
}

/**
 * Verteilt einen Betrag nach dem angegebenen Schluessel auf die Einheiten.
 *
 * `vorgabe` traegt das, was der Schluessel nicht aus der Wohnung ablesen kann:
 * bei Direktzuordnung die Einheit oder die Anteile je Einheit (ADR 0357), bei externer Abrechnung die fertigen
 * Betraege, bei Verbrauch die abgelesenen Mengen.
 *
 * Was uebrig bleibt, traegt der Vermieter (ADR 0025). Bei einer nicht
 * umlagefaehigen Position ist das der gesamte Betrag.
 */
export function verteileNachSchluessel(
  betragCent: number,
  schluessel: Umlageschluessel,
  einheiten: EinheitFuerUmlage[],
  vorgabe?: {
    /** Nur bei 'direktzuordnung': die eine Wohnung, die den ganzen Betrag traegt. */
    einheitId?: string;
    /**
     * Nur bei 'direktzuordnung', statt `einheitId`: ganze Zahlen ab 0 je
     * Einheit-Id, etwa die Zahl der Geraete oder der Betrag einer frueheren
     * Abrechnung (ADR 0357). Verteilt wird im Verhaeltnis, eine Wohnung ohne
     * Angabe traegt nichts, der Rest bleibt beim Vermieter (ADR 0025).
     */
    anteileJeEinheit?: Record<string, number>;
    /** Nur bei 'externe_abrechnung': fertige Betraege in Cent je Einheit-Id. */
    betraegeJeEinheit?: Record<string, number>;
    /** Nur bei 'verbrauch': abgelesene Mengen als ganze Zahlen, gleiche Skala. */
    verbrauchJeEinheit?: Record<string, number>;
    /** Nur bei 'personen': Gewichte aus personengewichte() in zeit.ts, in
     *  skalierten Personentagen. Nicht selbst ausrechnen: die Skala muss
     *  innerhalb eines Aufrufs einheitlich sein. */
    personengewichteJeEinheit?: Record<string, number>;
  },
): UmlageErgebnis {
  const leer = einheiten.map(() => 0);

  switch (schluessel) {
    case 'nicht_umlagefaehig':
      // Erkannt und ausgesondert, nicht weggeworfen: der Betrag bleibt
      // sichtbar beim Vermieter.
      return { anteile: leer, rest: betragCent, einheitIds: einheiten.map((e) => e.id) };

    case 'wohnflaeche':
      return mitIds(einheiten, verteile(betragCent, gewichteNachSchluessel(schluessel, einheiten)!));

    case 'einheiten':
      // Zu gleichen Teilen. Eine leerstehende Wohnung zaehlt als Wohnung mit,
      // ihr Anteil faellt dem Vermieter zu (ADR 0026).
      return mitIds(einheiten, verteile(betragCent, gewichteNachSchluessel(schluessel, einheiten)!));

    case 'miteigentumsanteile':
      // Der Betrag ist schon der Anteil des Vermieters aus der
      // Hausgeldabrechnung, Spalte "Ihr Anteil". Geteilt wird deshalb nur
      // durch die Anteile seiner eigenen Einheiten, nie durch die des ganzen
      // Hauses: dessen Divisor steht nicht verlaesslich fest (ADR 0230).
      return mitIds(einheiten, verteile(betragCent, gewichteNachSchluessel(schluessel, einheiten)!));

    case 'direktzuordnung': {
      const anteile = vorgabe?.anteileJeEinheit;
      if (anteile) {
        // Mehrere Wohnungen, jede mit ihrem Anteil (ADR 0357). Zwei Angaben
        // fuer dieselbe Frage widersprechen sich irgendwann; deshalb nicht
        // beides.
        if (vorgabe?.einheitId) {
          throw new Error('Bei Direktzuordnung gibt es eine Einheit oder Anteile je Einheit, nicht beides.');
        }
        pruefeKennungen(einheiten, anteile, 'Die Anteile je Einheit');
        // Ganze Zahlen ab 0 prueft verteile(). Sind alle 0, bleibt der ganze
        // Betrag beim Vermieter, wie dort festgelegt.
        return mitIds(einheiten, verteile(betragCent, gewichteNachSchluessel(schluessel, einheiten, vorgabe)!));
      }
      const ziel = vorgabe?.einheitId;
      if (!ziel) {
        throw new Error('Bei Direktzuordnung muss die Einheit angegeben sein.');
      }
      if (!einheiten.some((e) => e.id === ziel)) {
        throw new Error(`Die zugeordnete Einheit ${ziel} gehört nicht zu diesem Objekt.`);
      }
      // Kein Rest: der ganze Betrag trifft genau eine Wohnung.
      return mitIds(einheiten, verteile(betragCent, einheiten.map((e) => (e.id === ziel ? 1 : 0))));
    }

    case 'externe_abrechnung': {
      const vorgegeben = vorgabe?.betraegeJeEinheit;
      if (!vorgegeben) {
        throw new Error('Bei externer Abrechnung müssen die Beträge je Einheit angegeben sein.');
      }
      pruefeKennungen(einheiten, vorgegeben, 'Die Beträge je Einheit');
      // Dieser Zweig ruft verteile() nicht auf und muss deshalb selbst
      // pruefen. Sonst waere er der einzige Weg, auf dem ein gebrochener
      // Centbetrag in eine Abrechnung geraten koennte (AGENTS.md Regel 1).
      for (const [id, betrag] of Object.entries(vorgegeben)) {
        pruefeGanzzahl(betrag, `Der Betrag für Einheit ${id}`);
      }
      // Hier wird bewusst keine Angabe zu jeder Wohnung verlangt, anders als
      // bei Verbrauch und Personen. Der Messdienst verteilt haeufig nicht auf
      // alle Wohnungen, und was er nicht verteilt hat, faellt sichtbar dem
      // Vermieter zu. Eine vergessene Zeile faellt ausserdem an anderer Stelle
      // auf: die Summe der Kostenzeilen ergibt dann nicht mehr den
      // Rechnungsbetrag, und offenePunkte meldet die Differenz.
      //
      // Hier wird nichts gerechnet. Der Messdienst hat verteilt, die Zahlen
      // werden uebernommen. Was zum Gesamtbetrag fehlt, bleibt beim Vermieter.
      const anteile = einheiten.map((e) => vorgegeben[e.id] ?? 0);
      const summe = anteile.reduce((a, b) => a + b, 0);
      return { anteile, rest: betragCent - summe, einheitIds: einheiten.map((e) => e.id) };
    }

    case 'verbrauch': {
      const mengen = vorgabe?.verbrauchJeEinheit;
      if (!mengen) {
        throw new Error('Bei Verteilung nach Verbrauch müssen die abgelesenen Mengen angegeben sein.');
      }
      pruefeKennungen(einheiten, mengen, 'Die abgelesenen Mengen');
      pruefeVollstaendig(
        einheiten, mengen, 'Die abgelesenen Mengen',
        'null bedeutet, dass diese Wohnung nichts verbraucht hat.',
      );
      return mitIds(einheiten, verteile(betragCent, gewichteNachSchluessel(schluessel, einheiten, vorgabe)!));
    }

    case 'personen': {
      const gewichte = vorgabe?.personengewichteJeEinheit;
      if (!gewichte) {
        throw new Error(
          'Bei Verteilung nach Personen müssen die Personengewichte angegeben sein. ' +
            'Sie stammen aus personengewichte() in zeit.ts und berücksichtigen den ' +
            'Leerstand nach ADR 0026.',
        );
      }
      pruefeKennungen(einheiten, gewichte, 'Die Personengewichte');
      pruefeVollstaendig(
        einheiten, gewichte, 'Die Personengewichte',
        'null bedeutet, dass in dieser Wohnung im ganzen Zeitraum niemand gewohnt hat.',
      );
      return mitIds(einheiten, verteile(betragCent, gewichteNachSchluessel(schluessel, einheiten, vorgabe)!));
    }
  }
}
