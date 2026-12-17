// Wer die Abrechnung verschickt, ADR 0064.
//
// Zwei Felder werden hier **abgeleitet und nicht entgegengenommen**, weil sie
// sonst geraten werden muessten:
//
//   anzeigename      bei einer Gesellschaft deren Name, sonst Vor- und
//                    Nachname. Eine Abrechnung im Namen der falschen Partei
//                    ist formal angreifbar, und wer sich anmeldet, ist nicht
//                    zwingend, wer vermietet.
//   ist_unternehmer  wahr allein fuer Formkaufleute. Die Liste steht im
//                    Vertrag; die Begruendung in Migration 0017.
//
// Beide sind Spalten seit 0001 und bleiben es. Wer sie schickt, dessen Angabe
// wird verworfen — nicht abgewiesen: es ist keine Eingabe des Nutzers, sondern
// eine Ableitung, und eine Absage dafuer waere eine Belehrung ueber etwas, das
// die Oberflaeche gar nicht anzeigt.

import { freierMangel, mangel, type Angabe, type Mangel } from '../meldungen.ts';
import { absage, fehler, type Angemeldet } from './supabase.ts';
import { FORMKAUFLEUTE } from '../vertrag.ts';
import { ladeAbgeschlosseneStufen } from './upload.ts';
import { ladeAbgeloeste } from './abgeloest.ts';
import { lesestandDerStation } from './ungelesen.ts';
import { zahlungskontoAusZeile } from './zahlungskonto.ts';
import { kontoinhaberAbweichung } from '../ausgang/angaben.ts';
import { imArchiv } from '../fremde-abrechnung.ts';
import type {
  Einrichtungsschritt, Einrichtungsstand, Fehler, Gesellschaftsform, MaengelGefunden,
  Profil, ProfilEingang, Rechtsform, Uploadstufe,
} from '../vertrag.ts';
import { fremdeKoepfe } from './bekannte-namen.ts';

// Weitergereicht fuer die Durchreiche, siehe ADR 0045, Pruefung 3.
export type { ProfilEingang };

export type ProfilAntwort = { ok: true; profil: Profil | null } | Fehler;
export type ProfilGeschrieben = { ok: true; profil: Profil } | MaengelGefunden | Fehler;
export type Einrichtungsantwort = Einrichtungsstand | Fehler;

const RECHTSFORMEN: Rechtsform[] = ['privatperson', 'gesellschaft'];
const FORMEN: Gesellschaftsform[] = [
  'gbr', 'egbr', 'erbengemeinschaft', 'gmbh', 'gmbh_co_kg', 'ug', 'ag', 'weg', 'sonstige',
];

/** Der Name, unter dem die Abrechnung hinausgeht. */
export function anzeigename(eingang: ProfilEingang): string {
  if (eingang.rechtsform === 'gesellschaft' && eingang.gesellschaft) {
    return eingang.gesellschaft.name.trim();
  }
  return `${eingang.vorname.trim()} ${eingang.nachname.trim()}`.trim();
}

/** Formkaufmann oder nicht. Naeherung, siehe Migration 0017. */
export function istUnternehmer(eingang: ProfilEingang): boolean {
  return eingang.rechtsform === 'gesellschaft'
    && eingang.gesellschaft !== null
    && FORMKAUFLEUTE.includes(eingang.gesellschaft.form);
}

/**
 * Was an den Angaben fehlt oder nicht zusammenpasst.
 *
 * Alle Maengel auf einmal und nicht der erste, wie in `bestaetigen.ts`: wer ein
 * Formular ausfuellt, will nicht siebenmal hintereinander eine einzelne Absage.
 */
export function maengelMitKennung(eingang: ProfilEingang): Mangel[] {
  const gefunden: Mangel[] = [];
  const pflicht = (wert: unknown, angabe: Angabe, feld: string) => {
    if (typeof wert !== 'string' || wert.trim() === '') gefunden.push(mangel('angabe_fehlt', { angabe }, feld));
  };

  pflicht(eingang.vorname, 'vorname', 'vorname');
  pflicht(eingang.nachname, 'nachname', 'nachname');

  if (!RECHTSFORMEN.includes(eingang.rechtsform)) {
    gefunden.push(freierMangel('Die Rechtsform ist keine der beiden bekannten.', 'rechtsform'));
  }

  const a = eingang.rechnungsadresse;
  if (!a || typeof a !== 'object') {
    gefunden.push(mangel('angabe_fehlt', { angabe: 'rechnungsadresse' }, 'rechnungsadresse'));
  } else {
    pflicht(a.strasse, 'strasse', 'rechnungsadresse.strasse');
    pflicht(a.hausnummer, 'hausnummer', 'rechnungsadresse.hausnummer');
    pflicht(a.plz, 'plz', 'rechnungsadresse.plz');
    pflicht(a.ort, 'ort', 'rechnungsadresse.ort');
  }

  // Dieselbe Bedingung steht als Check an der Tabelle. Hier steht sie noch
  // einmal, damit die Absage einen Satz nennt und nicht eine Verletzung eines
  // Constraints, dessen Namen niemand lesen will.
  if (eingang.rechtsform === 'gesellschaft') {
    if (!eingang.gesellschaft) {
      gefunden.push(freierMangel('Zur Rechtsform Gesellschaft gehören Name und Form.', 'gesellschaft'));
    } else {
      pflicht(eingang.gesellschaft.name, 'gesellschaft_name', 'gesellschaft.name');
      if (!FORMEN.includes(eingang.gesellschaft.form)) {
        gefunden.push(freierMangel('Die Gesellschaftsform ist keine der bekannten.', 'gesellschaft.form'));
      }
    }
  } else if (eingang.gesellschaft) {
    gefunden.push(freierMangel('Eine Privatperson trägt keine Gesellschaftsangaben.', 'gesellschaft'));
  }

  return gefunden;
}

/** Die Maengel als Saetze, wie bisher. */
export function maengel(eingang: ProfilEingang): string[] {
  return maengelMitKennung(eingang).map((m) => m.satz);
}

/**
 * Eine Zeile aus `profil` in die Form des Vertrags.
 *
 * `unknown` und nicht die Zeilenform aus `lib/database.types.ts`, aus der Zeit
 * vor ADR 0194: bis zum 2026-09-23 wurde der Client ohne Schema-Typ erzeugt,
 * mit der Begruendung, dass er je Anfrage entsteht. Die trug nicht — der Typ
 * wirkt nur beim Uebersetzen, gleich wie oft der Client entsteht. Seither
 * traegt er ihn, und diese Umsetzung faellt weg, sobald die Datei ohnehin
 * angefasst wird: Datei fuer Datei, wie ADR 0194 es vorsieht.
 */
function alsProfil(roh: unknown): Profil {
  const zeile = roh as Record<string, unknown>;
  return {
    id: String(zeile.id),
    anzeigename: String(zeile.anzeigename ?? ''),
    ist_unternehmer: Boolean(zeile.ist_unternehmer),
    vorname: String(zeile.vorname ?? ''),
    nachname: String(zeile.nachname ?? ''),
    telefon: (zeile.telefon as string | null) ?? null,
    email_weitere: (zeile.email_weitere as string | null) ?? null,
    rechtsform: (zeile.rechtsform as Rechtsform) ?? 'privatperson',
    gesellschaft: zeile.gesellschaft_name
      ? {
          name: String(zeile.gesellschaft_name),
          form: zeile.gesellschaft_form as Gesellschaftsform,
          registernummer: (zeile.gesellschaft_registernummer as string | null) ?? null,
        }
      : null,
    rechnungsadresse: {
      strasse: String(zeile.rechnung_strasse ?? ''),
      hausnummer: String(zeile.rechnung_hausnummer ?? ''),
      plz: String(zeile.rechnung_plz ?? ''),
      ort: String(zeile.rechnung_ort ?? ''),
    },
    zahlungskonto: zahlungskontoAusZeile(zeile),
    // Laeuft das Standardkonto auf einen anderen Namen? Dieselbe Regel wie im
    // Brief; ein Hinweis in den Einstellungen (#1196).
    kontoinhaber_weicht_ab: kontoinhaberAbweichung(String(zeile.anzeigename ?? ''), zahlungskontoAusZeile(zeile)),
  };
}

/**
 * Ob das Profil im Sinn der Einrichtung erledigt ist: die Pflichtangaben
 * stehen, gemessen wie beim Speichern (`maengelMitKennung`), keine zweite
 * Liste. Eine Zeile nur mit `anzeigename`, wie `scripts/lege-person-an.mjs`
 * sie anlegt, zaehlt nicht (Issue #1325, V2). Rein.
 */
export function profilErledigt(zeile: unknown): boolean {
  return zeile ? maengelMitKennung(alsProfil(zeile) as ProfilEingang).length === 0 : false;
}

const SPALTEN = 'id, anzeigename, ist_unternehmer, vorname, nachname, telefon, '
  + 'email_weitere, rechtsform, gesellschaft_name, gesellschaft_form, '
  + 'gesellschaft_registernummer, rechnung_strasse, rechnung_hausnummer, '
  + 'rechnung_plz, rechnung_ort, einrichtung_abgeschlossen_am, bank_iban, bank_kontoinhaber';

/**
 * Das Profil des angemeldeten Nutzers.
 *
 * `null` heisst: die Zeile gibt es noch nicht. Das ist kein Fehler — bis zum
 * Schritt Profil der Einrichtung ist es der Normalfall.
 */
export async function ladeProfil(angemeldet: Angemeldet): Promise<ProfilAntwort> {
  const zeile = await angemeldet.client.from('profil')
    .select(SPALTEN).eq('id', angemeldet.benutzerId).maybeSingle();
  if (zeile.error) return fehler('serverfehler', `Profil lesen: ${zeile.error.message}`);
  return { ok: true, profil: zeile.data ? alsProfil(zeile.data) : null };
}

/**
 * Legt das Profil an oder aendert es.
 *
 * Die Zeile entsteht mit dem ersten Speichern. Ein Ausloeser an `auth.users`
 * waere der andere Weg gewesen — er ist in ADR 0064 verworfen, weil ein
 * Ausloeser in einem Schema entstuende, das dem Projekt nicht gehoert.
 *
 * **Erst aendern, nur ohne Zeile anlegen** (ADR 0396). Bis zum 2026-10-18
 * stand hier ein `upsert`. Seit Migration 0137 legt nur ein eingeladenes
 * Konto seine Zeile an, und ein `upsert` prueft die Regel fuers Anlegen auch
 * dann, wenn die Zeile schon steht: ein Konto mit Profil, aber ohne
 * Kennzeichnung, koennte sein Profil sonst nicht mehr aendern. Treffen zwei
 * erste Speichern zusammen, gewinnt das eine Anlegen, und das andere aendert.
 */
export async function speichereProfil(
  angemeldet: Angemeldet,
  eingang: ProfilEingang,
): Promise<ProfilGeschrieben> {
  const gefunden = maengelMitKennung(eingang);
  if (gefunden.length) {
    return {
      ...absage('angaben_unvollstaendig', 'angaben_unvollstaendig', {}),
      code: 'angaben_unvollstaendig',
      maengel: gefunden.map((m) => m.satz),
      maengel_mit_kennung: gefunden,
    };
  }

  const g = eingang.rechtsform === 'gesellschaft' ? eingang.gesellschaft : null;
  const werte = {
    anzeigename: anzeigename(eingang),
    ist_unternehmer: istUnternehmer(eingang),
    vorname: eingang.vorname.trim(),
    nachname: eingang.nachname.trim(),
    telefon: eingang.telefon,
    email_weitere: eingang.email_weitere,
    rechtsform: eingang.rechtsform,
    gesellschaft_name: g ? g.name.trim() : null,
    gesellschaft_form: g ? g.form : null,
    gesellschaft_registernummer: g ? g.registernummer : null,
    rechnung_strasse: eingang.rechnungsadresse.strasse.trim(),
    rechnung_hausnummer: eingang.rechnungsadresse.hausnummer.trim(),
    rechnung_plz: eingang.rechnungsadresse.plz.trim(),
    rechnung_ort: eingang.rechnungsadresse.ort.trim(),
  };
  const aendern = () => angemeldet.client.from('profil')
    .update(werte).eq('id', angemeldet.benutzerId).select(SPALTEN);

  const geaendert = await aendern();
  if (geaendert.error) return fehler('serverfehler', `Profil speichern: ${geaendert.error.message}`);
  if (geaendert.data.length > 0) return { ok: true, profil: alsProfil(geaendert.data[0]) };

  const angelegt = await angemeldet.client.from('profil')
    .insert({ id: angemeldet.benutzerId, ...werte }).select(SPALTEN).single();
  if (!angelegt.error) return { ok: true, profil: alsProfil(angelegt.data) };
  // Ein zweites erstes Speichern war schneller: dann steht die Zeile, und es wird geaendert.
  if (angelegt.error.code === '23505') {
    const nochmal = await aendern();
    if (!nochmal.error && nochmal.data.length > 0) return { ok: true, profil: alsProfil(nochmal.data[0]) };
  }
  // Die Regel fuers Anlegen (Migration 0137): das Konto ist nicht eingeladen.
  if (angelegt.error.code === '42501') return absage('nicht_eingeladen', 'account_nicht_freigeschaltet', {});
  return fehler('serverfehler', `Profil speichern: ${angelegt.error.message}`);
}

/**
 * Was vom Bestand her fuer den naechsten Schritt zaehlt.
 *
 * Wahrheitswerte und eine Liste statt der Zeilen selbst: die Regel darunter
 * soll ohne Datenbank pruefbar sein, und mehr als "gibt es das" braucht sie
 * nicht.
 */
export type Einrichtungsbestand = {
  abgeschlossen: boolean;
  profil: boolean;
  objekt: boolean;
  mietverhaeltnis: boolean;
  /** Ob ueberhaupt ein Blatt hochgeladen wurde. */
  belege: boolean;
  /** Welche Stationen des gefuehrten Uploads abgeschickt sind. */
  stufen: readonly Uploadstufe[];
  /**
   * Ob ein gelesener Mietvertrag daliegt, den niemand uebernommen hat.
   *
   * Eine abgeschickte Station sagt darueber nichts: sie heisst nur, dass
   * hochgeladen wurde. → ADR 0124, Issue #169
   */
  mietvertragUngeprueft: boolean;
  /** Dasselbe fuer ein gelesenes Blatt der eigenen Betriebskostenabrechnung. */
  abrechnungUngeprueft: boolean;
  /**
   * Ob fuer das juengste uebernommene Abrechnungsjahr eine Praxis bestaetigt
   * ist.
   *
   * `null` heisst: es gibt kein uebernommenes Blatt, also auch kein Jahr, nach
   * dem zu fragen waere. Das ist **nicht** dasselbe wie `false` -- unbekannt
   * ist nicht unbestaetigt, und ein geratenes Jahr waere schlechter als keins.
   *
   * Gefragt wird allein nach dem juengsten Jahr. Eine Praxis von vor drei
   * Jahren kann ueberholt sein, und etwas bestaetigen zu lassen, das nicht
   * mehr gilt, ist schlechter als nicht zu fragen. → ADR 0143
   */
  praxisBestaetigt: boolean | null;
  /**
   * Ob in der Station "Mietvertrag" noch ein Blatt gelesen wird (Issue #1325):
   * hochgeladen vor weniger als `LESEFRIST_MINUTEN` und weder gelesen noch
   * endgueltig gescheitert. Solange fuehrt die Weiche nicht zur Abrechnung,
   * deren Zuordnung an den Vertraegen haengt. Ein Blatt im Ausfall des
   * Lesedienstes ist aufgegeben und haelt nicht an (ADR 0420), jedes andere
   * hoechstens bis zur Lesefrist. Freiwillig: ohne Angabe wie bisher.
   */
  mietvertragWirdGelesen?: boolean;
};

/**
 * Ob der Vermieter den gefuehrten Upload gewaehlt hat.
 *
 * Die Wahl selbst ist nicht zu haben: sie wird in `app/einrichtung/upload`
 * geschrieben, aber an eine Adresse, die es auf dem Server nicht gibt, und
 * gelesen wird sie nirgends. Hier steht deshalb die Spur statt der Absicht —
 * wer ein Blatt hochgeladen oder eine Station abgeschickt hat, war auf diesem
 * Weg, und wer selbst eingibt, hinterlaesst keine der beiden Spuren.
 *
 * Die leere Station zaehlt mit, und das ist der Grund fuer das zweite Glied:
 * wer keine Mietvertraege hat, schickt die Station trotzdem ab (siehe
 * `useStationAbschicken`) und hat dann keinen einzigen Beleg.
 */
function imUpload(bestand: Einrichtungsbestand): boolean {
  return bestand.belege || bestand.stufen.length > 0;
}

/**
 * Der erste Schritt der Einrichtung, der noch aussteht — `null`, wenn keiner
 * mehr aussteht.
 *
 * Die Reihenfolge der Zeilen **ist** die Regel. Sie folgt dem Weg durch die
 * Oberflaeche, einschliesslich der Abzweigung in den Upload:
 *
 *     profil -> [ mietvertraege -> mietvertraege/pruefen -> objekte
 *                 -> abrechnung -> abrechnung/pruefen -> abrechnung/umlage
 *                 -> rechnungen ]
 *            -> objekt -> mietverhaeltnisse -> abschluss
 *
 * Die Klammer wird nur betreten, wer den Upload gewaehlt hat, und nur so lange
 * darin noch etwas aussteht. Eine abgeschickte Station wird uebersprungen —
 * sie ist hochgeladen und bestaetigt, und ein zweites Mal danach zu fragen
 * waere eine Ruecknahme dessen, was der Vermieter schon getan hat.
 *
 * **Die drei Pruefschritte sind keine Stationen**, und sie werden nicht
 * uebersprungen. Eine Station ist erledigt, sobald sie abgeschickt ist; ein
 * Pruefschritt erst, wenn das Hochgeladene uebernommen ist. Wer seine
 * Vertraege abschickt, beim Pruefen aufhoert und drei Tage spaeter wiederkommt,
 * wurde bis zum 2026-09-20 gebeten, ein Haus von Hand anzulegen, das aus dem
 * halb geprueften Vertrag haette entstehen sollen. → ADR 0124, Issue #169
 *
 * Dass `objekte` mitten zwischen den Stationen steht, ist kein Versehen: dort
 * entstehen die Haeuser aus den gelesenen Vertraegen, und die
 * Betriebskostenabrechnung danach haengt an einem Haus.
 *
 * Nach der letzten Station faellt die Regel durch in den gemeinsamen Teil. Das
 * ist Absicht und verhindert eine Falle: `upload/bestaetigen` steht bewusst
 * nicht in der Kette, denn ob jemand dort war, steht allein im Browser — als
 * Ziel waere es ein Schritt, den niemand je hinter sich bringen kann.
 *
 * `konto` fehlt weiterhin, weil wer bis hierher kommt angemeldet ist — genau
 * das war der Fehler vor ADR 0112. Und die Frage aus Schritt 3, ob ueberhaupt
 * hochgeladen wird, ist kein Ziel: sie ist schon beantwortet, sonst gaebe es
 * die Spur nicht, an der `imUpload` sie erkennt.
 *
 * Abgeleitet und nicht gemerkt: der erreichte Schritt bekommt keine Spalte.
 * Der Bestand kann nicht veralten, ein Merker koennte es — dieselbe
 * Begruendung wie beim Lauf-Schritt in ADR 0066.
 */
export function naechsterSchritt(bestand: Einrichtungsbestand): Einrichtungsschritt | null {
  if (bestand.abgeschlossen) return null;
  if (!bestand.profil) return 'profil';

  if (imUpload(bestand)) {
    const abgeschickt = (stufe: Uploadstufe) => bestand.stufen.includes(stufe);
    if (!abgeschickt('mietvertrag')) return 'upload/mietvertraege';
    /* Der Pruefschritt steht **hinter** seiner Station und vor dem naechsten
       Ziel: abgeschickt heisst hochgeladen, nicht uebernommen. → ADR 0124 */
    if (bestand.mietvertragUngeprueft || bestand.mietvertragWirdGelesen) return 'upload/mietvertraege/pruefen';
    if (!bestand.objekt) return 'upload/objekte';
    if (!abgeschickt('betriebskostenabrechnung')) return 'upload/abrechnung';
    if (bestand.abrechnungUngeprueft) return 'upload/abrechnung/pruefen';
    /* Erst uebernehmen, dann die Praxis bestaetigen -- und nur, wenn es ein
       uebernommenes Blatt gibt. `null` heisst: kein Jahr, nach dem zu fragen
       waere. → ADR 0143 */
    if (bestand.praxisBestaetigt === false) return 'upload/abrechnung/umlage';
    /* Hier stand bis zum 2026-09-24 `upload/rechnungen`. Den Schritt gibt es
       seit ADR 0198 nicht mehr; die Station `rechnung` bleibt, sie ist nur
       kein Ziel der Einrichtung. Issue #381. */
    /* Alle Stationen durch. Weiter im gemeinsamen Teil. */
  }

  if (!bestand.objekt) return 'objekt';
  if (!bestand.mietverhaeltnis) return 'mietverhaeltnisse';

  /* Alles da, nur die Bestaetigung fehlt. Sie ist eine Nutzerhandlung nach
     Regel 8 und wird hier nicht vorweggenommen. */
  return 'abschluss';
}

/**
 * Ob die Einrichtung ausdruecklich abgeschlossen ist — und wenn nicht, wo sie
 * weitergeht.
 *
 * Bis zum 2026-09-18 gab diese Funktion nur den Zeitpunkt zurueck, und die
 * Startseite kannte damit zwei Zustaende: fertig, oder Schritt 1. Der dritte —
 * angemeldet und mittendrin — fiel auf Schritt 1 und damit auf "Konto
 * erstellen". Wer sich anmeldete, um weiterzumachen, sah dasselbe Formular wie
 * ein Unbekannter und musste es fuer eine gescheiterte Anmeldung halten.
 * → ADR 0112
 *
 * Die Abfragen laufen nebeneinander und nicht nacheinander: es sind
 * Existenzfragen auf dem Primaerschluessel beziehungsweise `limit(1)`, und
 * hintereinander waeren es ebenso viele Wartezeiten fuer eine Weiche, die vor
 * der ersten gezeigten Seite steht. Die Zeile `profil` gibt es genau dann,
 * wenn Schritt 2 gespeichert wurde (`upsert` weiter oben).
 *
 * Seit dem 2026-09-20 kommen die drei Pruefschritte dazu. Zwei sind wieder
 * Existenzfragen; die dritte braucht ein Jahr und laeuft deshalb in zwei
 * Schritten — erst das juengste uebernommene Blatt, dann die Praxis dazu.
 * → ADR 0124, ADR 0143
 */
export async function ladeEinrichtungsstand(angemeldet: Angemeldet): Promise<Einrichtungsantwort> {
  const { client } = angemeldet;

  const [zeile, objekt, mietverhaeltnis, beleg, stufen, mvUngeprueft, abrUngeprueft, juengste, abrAutomatisch]
    = await Promise.all([
      /* Mit den Pflichtspalten: "Profil erledigt" heisst seit #1325, dass die
         Pflichtangaben stehen, nicht nur, dass es die Zeile gibt. */
      client.from('profil')
        .select(`${SPALTEN}, einrichtung_spaeter_seite, einrichtung_spaeter_am`)
        .eq('id', angemeldet.benutzerId).maybeSingle(),
      client.from('objekt').select('id').limit(1),
      client.from('mietverhaeltnis').select('id').limit(1),
      client.from('beleg').select('id').limit(1),
      ladeAbgeschlosseneStufen(angemeldet),
      /* **Nur Kopfblaetter**, und daran haengt der ganze Schritt.
         `uebernimmVertrag` und `uebernimmAbrechnung` setzen
         `vom_nutzer_geprueft` am Kopf und nicht an jeder Seite
         (uebernahme.ts, eigene-abrechnung.ts) -- eine Folgeseite eines
         zweiseitigen Vertrags traegt also weiterhin `false`, obwohl der
         Vertrag uebernommen ist. Ohne diesen Filter haelt die Einrichtung den
         Pruefschritt fuer immer offen und schickt den Vermieter bei jedem
         Wiedereinstieg dorthin zurueck, waehrend der Bildschirm daneben
         "alle uebernommen" sagt. Die Oberflaeche zaehlt aus demselben Grund
         nur Koepfe (belege.ts, `koepfe`). Gefunden am 2026-09-20 beim
         Durchsehen, nachdem #169 schon zusammengefuehrt war. */
      /* Ein frueherer Mietvertrag (ADR 0213) ist ungeprueft und bleibt es:
         er wird nie uebernommen. Mitgezaehlt hielte er den Pruefschritt fuer
         immer offen, aus demselben Grund wie die Folgeseiten oben. */
      /* Ein Vertrag eines anderen Vermieters (ADR 0389, Punkt 9) steht im
         Archiv und haelt den Schritt ebenso wenig offen; welche das sind,
         sagt die Liste bekannter Namen weiter unten. */
      client.from('beleg').select('id').is('teil_von', null)
        .eq('geltende_art', 'mietvertrag').eq('vom_nutzer_geprueft', false)
        .eq('frueherer_vertrag', false),
      /* Ein Blatt, das ohne Karte uebernommen ist, zaehlt hier nicht: es ist
         uebernommen, und bestaetigt wird es in der Umlage (ADR 0216). Es
         steht unten und haelt dort den Schritt "Umlage" offen. */
      /* Und keine im Archiv: sie gehoert zu keinem Objekt und wartet auf
         nichts (ADR 0391). */
      client.from('beleg').select('id, hinweis_antworten').is('teil_von', null)
        .eq('geltende_art', 'eigene_abrechnung').eq('vom_nutzer_geprueft', false)
        .is('automatisch_uebernommen_am', null),
      /* Das juengste uebernommene Blatt gibt das Jahr vor, nach dem gefragt
         wird. Nach `zeitraum_bis`, weil das Abrechnungsjahr an seinem Ende
         haengt -- ein Wirtschaftsjahr vom 1.7. bis 30.6. ist das des
         spaeteren Kalenderjahres. → ADR 0143 */
      client.from('eigene_abrechnung').select('objekt_id, zeitraum_bis')
        .order('zeitraum_bis', { ascending: false }).limit(1),
      /* Ein ungeprueft uebernommenes Blatt: bestaetigt wird es mit der
         Umlage seines Hauses (ADR 0216, ADR 0206). Der Wiedereinstieg fuehrt
         deshalb dorthin, auch wenn fuer das juengste Jahr schon eine Praxis
         steht. Fuer den Vertrag gilt das nicht: dessen ungepruefte Uebernahme
         haelt `mvUngeprueft` oben offen, und der Wiedereinstieg fuehrt auf den
         Pruefbildschirm (ADR 0206, Antwort 2). */
      client.from('beleg').select('id').is('teil_von', null)
        .eq('geltende_art', 'eigene_abrechnung').eq('vom_nutzer_geprueft', false)
        .not('automatisch_uebernommen_am', 'is', null),
    ]);

  if (zeile.error) return fehler('serverfehler', `Einrichtungsstand lesen: ${zeile.error.message}`);
  if (objekt.error) return fehler('serverfehler', `Objekte lesen: ${objekt.error.message}`);
  if (mietverhaeltnis.error) {
    return fehler('serverfehler', `Mietverhältnisse lesen: ${mietverhaeltnis.error.message}`);
  }
  if (beleg.error) return fehler('serverfehler', `Belege lesen: ${beleg.error.message}`);
  if (!stufen.ok) return stufen;
  if (mvUngeprueft.error) {
    return fehler('serverfehler', `Mietvertraege lesen: ${mvUngeprueft.error.message}`);
  }
  const offeneVertraege = (mvUngeprueft.data as { id: string }[]).map((z) => z.id);
  const fremdeVertraege = await fremdeKoepfe(angemeldet, offeneVertraege);
  if (!(fremdeVertraege instanceof Set)) return fremdeVertraege;
  if (abrUngeprueft.error) {
    return fehler('serverfehler', `Abrechnungsblätter lesen: ${abrUngeprueft.error.message}`);
  }
  if (juengste.error) {
    return fehler('serverfehler', `Übernommene Abrechnungen lesen: ${juengste.error.message}`);
  }
  if (abrAutomatisch.error) {
    return fehler('serverfehler', `Ungeprüfte Abrechnungsblätter lesen: ${abrAutomatisch.error.message}`);
  }

  /* **Eine abgeloeste Abrechnung haelt nichts auf** (ADR 0271, Issue #633):
     ist fuer dieselbe Einheit eine neuere uebernommen, muss sie weder auf den
     Pruefbildschirm noch in die Umlage. Bis zum 2026-10-04 hielt ein
     aelteres, ungeprueft uebernommenes Blatt den Wiedereinstieg fuer immer in
     der Umlage, wo es nicht gezeigt wird. Nachgesehen wird nur, wenn ueberhaupt
     ein Blatt offen ist. */
  const nichtImArchiv = (abrUngeprueft.data as { id: string; hinweis_antworten?: unknown }[])
    .filter((z) => !imArchiv(z.hinweis_antworten));
  const offeneBlaetter = [...nichtImArchiv, ...abrAutomatisch.data] as { id: string }[];
  const abgeloest = offeneBlaetter.length ? await ladeAbgeloeste(angemeldet) : new Map<string, number>();
  if (!(abgeloest instanceof Map)) return abgeloest;
  const zaehlt = (zeilen: readonly { id: string }[]) => zeilen.some((z) => !abgeloest.has(z.id));

  const praxisBestaetigt = await praxisStehtFuerJuengstesJahr(angemeldet, juengste.data);
  if (typeof praxisBestaetigt === 'object' && praxisBestaetigt !== null) return praxisBestaetigt;

  /* **Die Einrichtung wartet auf das Lesen** (ADR 0279, Punkt 6, Issue #656).
     Im Testlauf vom 2026-10-04 dauerte das Lesen der Abrechnung 55 Sekunden,
     und die Einrichtung ging vorher weiter: ohne gelesenes Blatt galt keines
     als offen, und uebernommen wurde nie. Den naechsten Schritt aendert das
     nicht; die Oberflaeche wartet, solange es wahr ist. Es gilt dem Lesen,
     nicht der Vollstaendigkeit (ADR 0273).
     **Mit Ausweg** (Durchsicht 1 zu E2): gewartet wird nur auf Blaetter, die
     vor weniger als `LESEFRIST_MINUTEN` hochgeladen sind. Was laenger
     ungelesen liegt oder nicht gelesen werden konnte, ist ein offener Punkt
     (`abrechnung_nicht_gelesen`), und die Einrichtung wartet nicht darauf. */
  /* Beide Stationen nebeneinander, nicht nacheinander (Pruefung zu #1325). */
  const [gemessen, vertraegeGemessen] = await Promise.all([
    lesestandDerStation(angemeldet, 'betriebskostenabrechnung'),
    lesestandDerStation(angemeldet, 'mietvertrag'),
  ]);
  // Ein Fehler dort macht nur diesen Teil unbekannt, nicht den ganzen Stand
  // (Durchsicht 2 zu E2): die Einrichtung soll an ihm nicht haengen.
  if (!('wartend' in gemessen)) console.error(`Einrichtungsstand, Lesestand: ${gemessen.meldung}`);
  const lesestand = 'wartend' in gemessen ? gemessen : null;
  /* Dasselbe Warten fuer die Vertraege (#1325): die Abrechnung erst, wenn
     alle gelesen oder endgueltig gescheitert sind. Ein Blatt im Ausfall ist
     nach dem ersten Versuch aufgegeben und wartet nicht (ADR 0420); jedes
     andere hoechstens bis zur Lesefrist. Unbekannt haelt nicht an. */
  if (!('wartend' in vertraegeGemessen)) console.error(`Einrichtungsstand, Lesestand Verträge: ${vertraegeGemessen.meldung}`);
  const vertraegeWirdGelesen = 'wartend' in vertraegeGemessen && vertraegeGemessen.wartend.length > 0;

  const abgeschlossen_am = zeile.data?.einrichtung_abgeschlossen_am ?? null;
  return {
    ok: true,
    abgeschlossen_am,
    weiter: naechsterSchritt({
      abgeschlossen: abgeschlossen_am !== null,
      /* Erledigt erst mit den Pflichtangaben, gemessen wie beim Speichern
         (`maengelMitKennung`). Eine Zeile nur mit `anzeigename`, wie das
         Skript sie anlegt, zaehlt nicht (#1325, V2). */
      profil: profilErledigt(zeile.data),
      mietvertragWirdGelesen: vertraegeWirdGelesen,
      objekt: objekt.data.length > 0,
      mietverhaeltnis: mietverhaeltnis.data.length > 0,
      belege: beleg.data.length > 0,
      stufen: stufen.abgeschlossen.map((a) => a.stufe),
      mietvertragUngeprueft: offeneVertraege.some((id) => !fremdeVertraege.has(id)),
      abrechnungUngeprueft: zaehlt(nichtImArchiv),
      praxisBestaetigt: zaehlt(abrAutomatisch.data) ? false : praxisBestaetigt,
    }),
    /* Auch, wenn der Lesestand der Abrechnung unbekannt ist (Pruefung). */
    mietvertrag_wird_gelesen: vertraegeWirdGelesen,
    ...(lesestand === null ? { abrechnung_lesestand_unbekannt: true } : {
      abrechnung_wird_gelesen: lesestand.wartend.length > 0,
      abrechnung_wartet_auf: lesestand.wartend,
      abrechnung_nicht_gelesen: [...lesestand.liegengeblieben, ...lesestand.gescheitert],
    }),
    // Wo der Vermieter weitermachen wollte (#617), solange die Einrichtung
    // laeuft.
    spaeter_weitermachen: abgeschlossen_am === null && zeile.data?.einrichtung_spaeter_seite && zeile.data.einrichtung_spaeter_am
      ? { seite: zeile.data.einrichtung_spaeter_seite, am: zeile.data.einrichtung_spaeter_am }
      : null,
  };
}

/**
 * Ob fuer das juengste uebernommene Abrechnungsjahr eine Praxis bestaetigt ist.
 *
 * `null` heisst: es gibt kein uebernommenes Blatt. Dann gibt es kein Jahr, nach
 * dem zu fragen waere, und der Schritt entfaellt — statt auf ein geratenes Jahr
 * auszuweichen.
 *
 * Gefragt wird **nur** nach dem juengsten Jahr. Eine Praxis von vor drei Jahren
 * kann ueberholt sein; den Vermieter etwas bestaetigen zu lassen, das nicht
 * mehr gilt, waere schlechter als nicht zu fragen. → ADR 0143
 *
 * Die Existenz einer Zeile **ist** die Bestaetigung: `umlagepraxis` entsteht
 * ausschliesslich durch eine Bestaetigungshandlung (Migration 0039, ADR 0097).
 * Eine einzige genuegt, weil der Bildschirm alle Kostenarten des Hauses in
 * einem Zug bestaetigt.
 */
async function praxisStehtFuerJuengstesJahr(
  angemeldet: Angemeldet,
  blaetter: Record<string, unknown>[] | null,
): Promise<boolean | null | Fehler> {
  const juengstes = blaetter?.[0];
  if (!juengstes) return null;

  const jahr = Number(String(juengstes.zeitraum_bis).slice(0, 4));
  if (!Number.isFinite(jahr)) return null;

  const praxis = await angemeldet.client.from('umlagepraxis').select('id')
    .eq('objekt_id', String(juengstes.objekt_id)).eq('gilt_ab_jahr', jahr).limit(1);
  if (praxis.error) {
    return fehler('serverfehler', `Umlagepraxis lesen: ${praxis.error.message}`);
  }
  return praxis.data.length > 0;
}

/**
 * Die Einrichtung abschliessen.
 *
 * Eine Nutzerhandlung nach Regel 8 und keine Bestaetigungsabfrage: ohne
 * `bestaetigt: true` passiert nichts. Der Server prueft das selbst und
 * verlaesst sich nicht darauf, dass die Oberflaeche einen Knopf gesperrt haelt
 * — sonst waere die Zusicherung eine Eigenschaft des Browsers.
 *
 * Ein zweiter Abschluss ueberschreibt den Zeitpunkt nicht. Wer schon
 * abgeschlossen hat, hat abgeschlossen.
 */
export async function schliesseEinrichtungAb(
  angemeldet: Angemeldet,
  bestaetigt: boolean,
): Promise<Einrichtungsantwort> {
  if (!bestaetigt) {
    return absage('rumpf_ungueltig', 'einrichtung_erst_bestaetigen', {}, 'bestaetigt');
  }

  const vorhanden = await ladeEinrichtungsstand(angemeldet);
  if (!vorhanden.ok) return vorhanden;
  if (vorhanden.abgeschlossen_am) return vorhanden;

  /* **Ein Objekt ist die einzige Untergrenze** (ADR 0273, Issue #624). Alles
     Weitere darf offen sein: was der Abrechnung fehlt, nennt die Startseite
     danach je Objekt (`ladeOffenePunkte`), und die Abrechnung haelt dort an,
     wo es fehlt. Ohne Objekt ist nichts eingerichtet, und die Startseite
     haette nichts zu zeigen. Bis zum 2026-10-04 lag die ganze Pruefung im
     Browser, und ein direkter Aufruf schloss auch ein leeres Konto ab. */
  const objekt = await angemeldet.client.from('objekt').select('id').limit(1);
  if (objekt.error) return fehler('serverfehler', `Objekte lesen: ${objekt.error.message}`);
  if (objekt.data.length === 0) {
    return absage('angaben_unvollstaendig', 'mindestens_ein_objekt', {});
  }

  const gesetzt = await angemeldet.client.from('profil')
    .update({ einrichtung_abgeschlossen_am: new Date().toISOString() })
    .eq('id', angemeldet.benutzerId)
    .select('einrichtung_abgeschlossen_am').maybeSingle();

  if (gesetzt.error) return fehler('serverfehler', `Abschluss setzen: ${gesetzt.error.message}`);
  if (!gesetzt.data) {
    return absage('rumpf_ungueltig', 'profil_fehlt', {});
  }
  /* Abgeschlossen heisst: nichts steht mehr aus. Dasselbe, was
     `ladeEinrichtungsstand` gleich darauf antworten wuerde. */
  return { ok: true, abgeschlossen_am: gesetzt.data.einrichtung_abgeschlossen_am, weiter: null };
}
