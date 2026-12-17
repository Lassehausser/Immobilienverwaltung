// Die Saetze zu den Hindernissen, die der Server nennt (lib/vertrag.ts).
//
// Gegenstueck zu hindernisse.ts, das die Hindernisse der alten Erfassungsmaske
// aus lib/rechnen.ts traegt und mit ihr wegfaellt (ADR 0060). Der Wortlaut ist
// derselbe, wo die Art dieselbe ist.
//
// Der Server schickt Befunde und keine Saetze (ADR 0049). Die Seiten fuehren
// `hindernisse` aber als Liste von Saetzen, und bis zum 2026-09-19 reichte die
// Anbindung die Befunde unuebersetzt durch: ein Objekt, wo die Seite einen
// Satz erwartet. Uebersetzt wird an der Grenze, in app/anbindung/http.ts.
//
// Vollstaendigkeit prueft der Typ, wie in hindernisse.ts: fehlt eine Art,
// meldet tsc einen Fehler.
//
// Der Server nennt ein Mietverhaeltnis und eine Wohnung mit ihrer Kennung, und
// eine Kennung ist kein Wort fuer den Vermieter. Die Saetze kommen deshalb ohne
// sie aus; welches gemeint ist, zeigt die Liste darunter auf derselben Seite.

import type { Serverhindernis } from '@/lib/vertrag';
import { kostenart } from '@/lib/katalog';
import { betragEur, datum } from '@/app/anbindung/format';

type Texte = {
  [K in Serverhindernis['art']]: (h: Extract<Serverhindernis, { art: K }>) => string;
};

const TEXTE: Texte = {
  objekt_fehlt: () => 'Dieses Objekt gibt es nicht mehr.',
  keine_wohnung: () => 'Es ist keine Einheit angelegt.',
  kein_mietverhaeltnis: () => 'In diesem Zeitraum ist kein Mietverhältnis erfasst.',
  keine_vorauszahlung: () => 'Bei einem Mietverhältnis ist keine Vorauszahlung hinterlegt.',
  /* Seit ADR 0183 nur noch, wo nach Personen verteilt wird. Der Satz sagt
     es, wie der zur Wohnflaeche darunter. Seit ADR 0288 auch, wenn sie nur
     fuer einen Teil der Mietzeit fehlt; `ab` ist der erste Tag ohne Angabe.
     Die Frage „Wie viele Personen wohnten hier ab …?“ steht darunter
     (`Personenzahlfrage` in components/hinderniswege.tsx, #666). */
  keine_personenzahl: (h) =>
    `Es wird nach Personen verteilt, und bei einem Mietverhältnis fehlt die Personenzahl ab dem ${deutschesDatum(h.ab)}.`,
  /* ADR 0338, Issue #915. PLATZHALTER vom Server-Zweig, damit der Typ
     vollstaendig bleibt: Wortlaut offen, Meldungsdurchsicht. Gefragt wird als
     eine Liste fuer alle Mietverhaeltnisse, mit Vorschlag je Zeile. */
  personenzahl_bestaetigen: (h) => h.mietverhaeltnisse.length === 1
    ? 'Stimmt die Personenzahl noch?'
    : `Stimmen die Personenzahlen der ${h.mietverhaeltnisse.length} Mietverhältnisse noch?`,
  /* ADR 0336, Issue #913. PLATZHALTER vom Server-Zweig, damit der Typ
     vollstaendig bleibt: Wortlaut offen, Meldungsdurchsicht. Der Einzug des
     Nachfolgers ist nur ein Hinweis und wird nie als Auszug vorbelegt. */
  auszug_vorlaeufig: (h) => 'Bei einem Mietverhältnis fehlt der Auszugstag.'
    + (h.einzug_nachfolger ? ` Eingezogen ist der Nachmieter am ${deutschesDatum(h.einzug_nachfolger)}.` : ''),
  // „geprüfte“ seit dem 2026-10-28: der Server zaehlt nur bestaetigte
  // Rechnungen (lib/server/abrechnung.ts, `belege`), und hochgeladene, noch
  // nicht gepruefte lasen sich mit „liegt keine Rechnung“ wie verloren
  // (Testlauf Abrechnung, Notiz 4).
  keine_rechnung: () => 'Noch keine geprüfte Rechnung in diesem Zeitraum.',
  /* ADR 0353, Issue #1044. PLATZHALTER vom Server-Zweig, damit der Typ
     vollstaendig bleibt: Wortlaut offen, Meldungsdurchsicht. Gefragt wird
     ohne Vorwahl, wie beim Anlegen (ADR 0348). */
  abrechnungsprinzip_offen: () => 'Für dieses Objekt ist nicht gewählt, was für das Abrechnungsjahr zählt.',
  beleg_ungeprueft: (h) =>
    `${h.lieferant?.trim() || 'Eine Rechnung'}: noch nicht als geprüft gespeichert. `
    + 'Bestätigen Sie sie unter Belege, oder löschen Sie sie, wenn sie nicht hierher gehört.',
  /* ADR 0253, Punkt 3: beim Abflussprinzip ist nicht bekannt, wann diese
     Rechnung bezahlt wurde. Vorlaeufiger Satz vom Server-Zweig, damit der Typ
     vollstaendig bleibt; "2 Rechnungen ohne Zahlungsangabe" zaehlt die Seite. */
  zahlungsangabe_fehlt: (h) =>
    `${h.lieferant?.trim() || 'Eine Rechnung'}: ohne Zahlungsangabe. `
    + 'Tragen Sie unter Belege ein, in welchem Abrechnungsjahr sie bezahlt wurde.',
  /* ADR 0296, Issue #748: ein Abschlag oder eine Mahnung zaehlt nie selbst,
     es zaehlt die Rechnung dazu - und die fehlt. Den Weg zeigt
     `components/hinderniswege.tsx`. */
  rechnung_fehlt: (h) =>
    `${h.lieferant?.trim() || 'Ein Lieferant'}: zu ${h.belegart === 'mahnung' ? 'dieser Mahnung' : 'diesem Abschlag'} fehlt die Rechnung, `
    + 'zu der die Kosten gehören. Laden Sie die Rechnung hoch und bestätigen Sie sie. '
    + `Trägt ${h.belegart === 'mahnung' ? 'die Mahnung' : 'der Abschlag'} die Kosten selbst, stellen Sie die Art auf „Rechnung“`
    + (h.belegart === 'mahnung' ? '; Mahnkosten gehören nie in die Kosten.' : '.'),
  /* ADR 0303, Issue #757: abgezogen wird, was gezahlt wurde. Die Frage und
     die beiden Wege stehen darunter (`GezahltFrage` in
     components/hinderniswege.tsx). */
  vorauszahlung_geleistet_offen: () => 'Für einen Mieter ist nicht eingetragen, was er an Vorauszahlungen gezahlt hat. Wurde die Vorauszahlung vollständig gezahlt?',
  /* ADR 0254: der Schluessel wird bei der Abrechnung festgelegt. Vorlaeufige
     Saetze vom Server-Zweig, damit der Typ vollstaendig bleibt; die
     gesammelte Durchsicht baut die Seite (#581). */
  kein_schluessel: (h) =>
    `${h.lieferant?.trim() || 'Eine Rechnung'}: bei ${kostenart(h.kostenart_code)?.bezeichnung ?? 'einer Kostenart'} ist nicht gewählt, wie verteilt wird.`,
  externe_ohne_betraege: (h) =>
    `${h.lieferant?.trim() || 'Eine Rechnung'}: ${kostenart(h.kostenart_code)?.bezeichnung ?? 'Eine Kostenart'} kommt vom Messdienst, `
    + 'aber die Beträge je Einheit fehlen. Wählen Sie einen anderen Schlüssel.',
  /* ADR 0289, Issue #710. Der Weg zur Eingabe steht darunter
     (components/hinderniswege.tsx). */
  verbrauch_ohne_mengen: (h) =>
    `Wasser wird nach Verbrauch verteilt, aber für ${h.einheiten.length === 1 ? 'eine Einheit fehlt' : `${h.einheiten.length} Einheiten fehlt`} `
    + 'die abgelesene Menge. Tragen Sie die Kubikmeter je Einheit ein, 0 für keinen Verbrauch.',
  schluessel_nicht_durchgesehen: (h) =>
    h.positionen.length === 1
      ? 'Ein Verteilerschlüssel stammt aus Ihrer alten Abrechnung. Sehen Sie ihn durch und bestätigen Sie ihn.'
      : `${h.positionen.length} Verteilerschlüssel stammen aus Ihrer alten Abrechnung. Sehen Sie sie durch und bestätigen Sie sie.`,
  keine_wohnflaeche: (h) =>
    h.einheiten.length === 1
      ? 'Es wird nach Wohnfläche verteilt, und bei einer Einheit fehlt die Wohnfläche.'
      : `Es wird nach Wohnfläche verteilt, und bei ${h.einheiten.length} Einheiten fehlt die Wohnfläche.`,
  /* ADR 0206, Punkt 7: der Vertrag ist ohne Pruefbildschirm uebernommen und
     noch nicht bestaetigt. Welches Mietverhaeltnis, zeigt die Liste darunter. */
  mietverhaeltnis_ungeprueft: () =>
    'Ein Mietvertrag in diesem Zeitraum ist noch nicht von Ihnen bestätigt. '
    + 'Prüfen und bestätigen Sie ihn, dann lässt sich rechnen.',
  keine_miteigentumsanteile: (h) =>
    h.einheiten.length === 1
      ? 'Es wird nach Miteigentumsanteilen verteilt, und bei einer Einheit fehlt der Miteigentumsanteil.'
      : `Es wird nach Miteigentumsanteilen verteilt, und bei ${h.einheiten.length} Einheiten fehlt der Miteigentumsanteil.`,
  /* ADR 0236: seit wann die heutige Vorauszahlung gilt, ist unbekannt, und
     es zaehlt fuer diesen Zeitraum. Seit Issue #523 mit den Betraegen und der
     Spanne des Stichtags, statt Lasses vorlaeufigem Satz. Beide Betraege
     einzeln, nicht zusammengezaehlt: die Oberflaeche rechnet nicht. Die
     Frage selbst (von/bis, antworten) stellt die Seite. */
  vorauszahlung_stichtag_offen: (h) =>
    `Bei einem Mietverhältnis ist nicht bekannt, seit wann die heutige Vorauszahlung gilt `
    + `(Betriebskosten ${betragEur(h.betriebskosten_cent)}, Heizkosten ${betragEur(h.heizkosten_cent)}). `
    + `Sie gilt frühestens ab dem ${datum(h.fruehestens)} und spätestens ab dem ${datum(h.spaetestens)}. `
    + 'Beantworten Sie die Frage dazu, dann lässt sich rechnen.',
  /* ADR 0519, Issue #1718. PLATZHALTER vom Server-Zweig, damit der Typ
     vollstaendig bleibt: der Server schickt die Frage als fertigen Satz
     (Kennung `bisheriger_betrag_frage`). Die Antworten (davor, Monatsliste)
     stellt die Seite. */
  bisheriger_betrag_offen: (h) => h.frage,
  /* ADR 0288, Issue #669 und #670. Die Saetze vom Server-Zweig passen; der
     Weg zu `vorwegabzug_ohne_zeile` steht seit #669 in hinderniswege.tsx. */
  vorwegabzug_ohne_zeile: (h) =>
    h.schluessel.length === 0
      ? `Für ${kostenart(h.kostenart_code)?.bezeichnung ?? 'eine Kostenart'} ist ein Vorwegabzug eingetragen, `
        + 'aber in diesem Zeitraum gibt es keine Rechnung dazu. Entfernen Sie den Abzug oder prüfen Sie, ob eine Rechnung fehlt.'
      : `Für ${kostenart(h.kostenart_code)?.bezeichnung ?? 'eine Kostenart'} ist ein Vorwegabzug eingetragen, `
        + 'aber so, wie sie verteilt wird, trägt sie keinen. Entfernen Sie den Abzug, oder verteilen Sie die Kostenart '
        + 'nach Fläche, Anteilen, Einheiten oder Personen.',
  /* ADR 0288, Issue #670. Die beiden Auswege stehen darunter
     (`UmlageKlaeren` in components/hinderniswege.tsx). */
  nicht_umlagefaehig_verteilt: (h) =>
    `${h.lieferant?.trim() || 'Eine Rechnung'}: ${kostenart(h.kostenart_code)?.bezeichnung ?? 'Eine Kostenart'} ist nicht umlagefähig `
    + 'und steht in der Abrechnung. Gehört die Zeile nicht hinein, stellen Sie sie auf „nicht umlagefähig“, '
    + 'sonst bestätigen Sie die Verteilung.',
  /* ADR 0433, Wortlaut seit #1599 (Nico). Ausserhalb des Schritts „Prüfen“
     mit den Kostenarten im Satz; dort stehen sie als Zeilen mit „Umlegen“
     und „Nicht umlegen“ darunter (components/hinderniswege.tsx). */
  umlage_nicht_vereinbart: (h) =>
    `${h.vereinbarung === 'keine' ? 'Der Mietvertrag vereinbart keine Umlage' : 'Nicht im Mietvertrag vereinbart'}: `
    + `${h.kostenart_codes.map((c) => kostenart(c)?.bezeichnung ?? c).join(', ')}.`,
  rechenkern: (h) => h.meldung,
};

/** 2025-01-01 als 01.01.2025. */
function deutschesDatum(tag: string): string {
  const [j, m, t] = tag.split('-');
  return `${t}.${m}.${j}`;
}

/**
 * Im Ablauf ein kurzer Satz und der Rest im Infoknopf (ADR 0474), wo der
 * Weg darunter selbst sagt, was zu tun ist. Null: der Satz von
 * `serverhindernisText` bleibt. Ausserhalb des Ablaufs (etwa in den
 * Gruenden einer abgelehnten Rechnung) steht weiter der lange Satz.
 */
export function serverhindernisKurz(h: Serverhindernis): { name: string; beleg: string; satz: string; info: string } | null {
  if (h.art === 'nicht_umlagefaehig_verteilt') {
    /* `name` steht vorn und ist der Verweis zur Rechnung; `satz` folgt. */
    return {
      name: h.lieferant?.trim() || 'Eine Rechnung',
      beleg: h.beleg,
      /* Seit #1784 (Notiz 43, Nico am 2026-11-18): das Problem in der Zeile,
         im Infoknopf welcher Knopf was tut. Nicht mehr „trotzdem auf die
         Mieter verteilt“: bei einer Zeile der eigenen Einheit stimmte das
         nicht. Betrag und Wohnung fehlen, bis der Server sie schickt. */
      satz: `: ${kostenart(h.kostenart_code)?.bezeichnung ?? 'Eine Kostenart'} ist nicht umlagefähig und steht in der Abrechnung.`,
      info: 'Gehört die Zeile nicht in die Abrechnung, wählen Sie „Nicht umlegen“. '
        + 'Ist die Verteilung so gewollt, wählen Sie „Umlegen“.',
    };
  }
  return null;
}

/** Der Satz zu einem Hindernis des Servers. */
export function serverhindernisText(h: Serverhindernis): string {
  const text = TEXTE[h.art] as (x: Serverhindernis) => string;
  return text(h);
}
