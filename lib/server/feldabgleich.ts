// Der Feldabgleich: bei jeder Uebernahme wird festgehalten, was gelesen
// wurde und was der Vermieter daraus gemacht hat.
//
// Warum es das gibt. ADR 0173. Bis heute war die Uebernahme der Schritt, an
// dem die wertvollste Auskunft ueber das Lesen verschwand: ob der Vermieter
// den gelesenen Wert stehen liess oder berichtigte. Was blieb, war das
// Ergebnis -- und dem sieht niemand mehr an, was das Modell vorher gesagt
// hatte, wie sicher es sich war und wo auf dem Blatt es den Wert gefunden
// hat.
//
// **Der Server vergleicht, nicht die Oberflaeche.** Die Oberflaeche schickt
// bei der Uebernahme ohnehin, was der Vermieter bestaetigt hat; der Server
// hat den Vorschlag, den sie dafuer bekommen hatte, und legt beides
// nebeneinander. Damit haengt der Abgleich an keinem zusaetzlichen Feld im
// Rumpf, und "was gelesen wurde" kommt aus der abgelegten Lesung und nicht
// aus dem Browser.
//
// **Der Preis dafuer steht in diesem Modul:** je Fragebogen eine Tabelle,
// welches Feld des Vorschlags in welchem Feld des Rumpfes ankommt. Die
// Oberflaeche fuehrt dieselbe Zuordnung in `eingabe()` ihrer Pruefbildschirme.
// Wer dort ein Feld dazunimmt, nimmt es hier dazu -- sonst fehlt es im
// Abgleich, und das faellt erst beim Auswerten auf. Die Tests in
// tests/feldabgleich.test.ts halten die Listen gegen die Vorschlagstypen.
//
// **Der Abgleich ist die Nebensache.** Schlaegt das Ablegen fehl, ist die
// Uebernahme trotzdem geschehen; der Fehler geht auf die Serverkonsole wie
// beim Protokoll (ADR 0068). Ein Messwert, der die Handlung kippen koennte,
// waere Fachlogik und muesste geprueft werden wie eine.
//
// Alles laeuft unter den Zugriffsregeln des angemeldeten Nutzers.

import { vergleiche, type Feldeingang, type Feldvergleich } from '../beleg/abgleich.ts';
import type { Fundstelle } from '../beleg/bloecke.ts';
import type { GepruefterBeleg } from '../beleg/pruefung.ts';
import type { Verankerung } from '../beleg/verankerung.ts';
import type { Lesebogen } from '../beleg/weiche.ts';
import type {
  AbrechnungUebernahmeeingabe, Belegvorbelegung, BestaetigungEingang, Einheit, Feldabgleich,
  Feldabgleichzeile, Fehler,
  Mietverhaeltnis, Mietverhaeltniseingabe, Objekt,
} from '../vertrag.ts';
import type { Uebernahmeeingabe } from './uebernahme.ts';
import type { Vertragsfeld, Vorschlagsmieter } from './vertragsvorschlag.ts';
import { absage, fehler, type Angemeldet, type Datenbankclient } from './supabase.ts';

export type Feldabgleichantwort = Feldabgleich | Fehler;

// --- Die juengste Lesung -----------------------------------------------------

/** Die juengste Extraktion eines Dokumentkopfes, mit allem, was der Abgleich braucht. */
export type Lesung = {
  id: string;
  vorschlag: unknown;
  verankerung: Record<string, Verankerung>;
  gelesen: Record<string, unknown> | null;
  rohantwort: unknown;
};

/**
 * Die juengste Lesung eines Dokuments, oder null, wenn es keine gibt.
 *
 * Es kann mehrere geben -- ein gescheiterter Modellaufruf legt auch eine an
 * (ADR 0051), ein zweiter Versuch legt daneben. Es zaehlt die juengste, wie
 * ueberall sonst. Herausgeloest, weil drei Uebernahmen dieselbe Abfrage
 * brauchen und die Kennung der Zeile: sie steht am Abgleich, damit spaeter
 * zu sehen ist, gegen welche Lesung verglichen wurde.
 */
export async function juengsteLesung(
  client: Datenbankclient,
  kopfId: string,
): Promise<Lesung | null | Fehler> {
  const extraktion = await client.from('beleg_extraktion')
    .select('id, vorschlag, verankerung, gelesen, rohantwort, erstellt_am')
    .eq('beleg_id', kopfId).order('erstellt_am', { ascending: false }).limit(1);
  if (extraktion.error) {
    return fehler('serverfehler', `Extraktion nachschlagen: ${extraktion.error.message}`);
  }
  const e = (extraktion.data as Record<string, unknown>[])[0] ?? null;
  if (e === null) return null;
  return {
    id: String(e.id),
    vorschlag: e.vorschlag ?? null,
    verankerung: (e.verankerung ?? {}) as Record<string, Verankerung>,
    gelesen: (e.gelesen ?? null) as Record<string, unknown> | null,
    rohantwort: e.rohantwort ?? null,
  };
}

// --- Die Zuordnungen je Fragebogen --------------------------------------------

/** Ein Feld des Vorschlags samt Sicherheit und Stelle, ohne Wert. */
function herkunft(f: Vertragsfeld | undefined): Pick<Feldeingang, 'sicherheit' | 'verankert' | 'fundstelle'> {
  return {
    sicherheit: f?.sicherheit ?? null,
    verankert: f?.verankert ?? false,
    fundstelle: f?.fundstelle ?? null,
  };
}

/** Was der Pruefbildschirm der Vertraege als Nutzung anbietet. */
const VORGELEGTE_NUTZUNG: ReadonlySet<string> = new Set(['wohnen', 'gewerbe', 'garage']);

/**
 * Welche Felder des Vertragsvorschlags in der Uebernahme ankommen, und wo.
 *
 * Dieselbe Zuordnung wie `eingabe()` in components/pruefbildschirm.tsx, von
 * der anderen Seite gelesen. Was der Bildschirm zeigt und nicht uebernimmt
 * -- Vermieter, Zahl der Mieter, Etage --, steht hier nicht: dazu gibt es
 * keine Eingabe, an der sich etwas messen liesse.
 *
 * Die Anschrift zaehlt nur, wenn ein neues Haus entsteht, die Wohnungsfelder
 * nur bei einer neuen Wohnung. Wer ein vorhandenes waehlt, hat die gelesene
 * Anschrift nicht bestaetigt, sondern uebergangen.
 *
 * **Die weiteren Mieter** (seit ADR 0223, Issue #467): steht die gelesene
 * Liste da (`mieter`, aus dem Vorschlag) **und** traegt die Uebernahme eine
 * Mieterliste (`mietverhaeltnis.mieter`), bekommt jeder Mieter nach dem
 * ersten zwei Zeilen, `mieter.2.vorname` und `mieter.2.nachname` -- die Zahl
 * ist die Stelle in der Liste des Vorschlags. Verglichen wird mit den Mietern
 * der Eingabe ausser dem Hauptmieter, in ihrer Reihenfolge. Fehlt dort einer,
 * steht er als geleert da; ergaenzt der Vermieter einen, stehen dessen Zeilen
 * als ergaenzt da.
 *
 * Schickt die Oberflaeche nur `hauptmieter` und keine Liste, entstehen fuer
 * die weiteren keine Zeilen: sie waren nicht zu sehen und gelten deshalb als
 * nicht gezeigt, nicht als geloescht. Bis zur Durchsicht vom 2026-09-29
 * standen sie dann als geleert da, und jeder Vertrag mit zwei Mietern trug im
 * Feldabgleich eine Loeschung, die niemand vorgenommen hatte -- solange die
 * Oberflaeche die Liste nicht zeigt. Null fuer die gelesene Liste heisst: sie
 * ist nicht bekannt, und es entstehen ebenfalls keine solchen Zeilen.
 */
export function vergleicheVertrag(
  felder: Record<string, Vertragsfeld>,
  eingang: Uebernahmeeingabe,
  mieter: readonly Vorschlagsmieter[] | null = null,
): Feldvergleich[] {
  const eingaenge: Feldeingang[] = [];
  const nimm = (feld: string, eingegeben: unknown, vorgeschlagen?: unknown) => {
    const f = felder[feld];
    // Ein Betrag, den der Vorschlag geleert hat (ADR 0281): gelesen ist, was
    // das Modell las, vorgelegt war das leere Feld. So bleibt der Lesefehler
    // messbar, und der Ausgang misst, was der Vermieter mit dem Vorschlag tat.
    const bereinigt = f !== undefined && f.gelesen_vor_bereinigung !== undefined;
    const e: Feldeingang = {
      feld, gelesen: bereinigt ? f.gelesen_vor_bereinigung : f?.wert ?? null, eingegeben, ...herkunft(f),
    };
    if (bereinigt) e.vorgeschlagen = f.wert;
    if (vorgeschlagen !== undefined) e.vorgeschlagen = vorgeschlagen;
    eingaenge.push(e);
  };

  const objekt = eingang.objekt ?? null;
  if ((eingang.objekt_id ?? null) === null && objekt !== null) {
    nimm('objekt_strasse', objekt.strasse);
    nimm('objekt_hausnummer', objekt.hausnummer);
    nimm('objekt_plz', objekt.plz);
    nimm('objekt_ort', objekt.ort);
  }

  const einheit = eingang.einheit ?? null;
  if ((eingang.einheit_id ?? null) === null && einheit !== null) {
    nimm('einheit_bezeichnung', einheit.bezeichnung);
    nimm('zimmer', einheit.zimmer);
    // Der Vorschlag fuehrt Hundertstel, der Rumpf Quadratmeter. Verglichen
    // wird in Hundertsteln, weil das die Form des Vorschlags ist -- und
    // Multiplikation statt Division, damit kein Bruch entsteht.
    nimm(
      'wohnflaeche_hundertstel',
      einheit.wohnflaeche_m2 == null ? null : Math.round(einheit.wohnflaeche_m2 * 100),
    );
    // Der Pruefbildschirm bietet wohnen, gewerbe und garage an und legt das
    // Gelesene vor, wenn es eins davon ist, sonst ein leeres Feld. Das ist
    // der Fall, fuer den `vorgeschlagen` neben `gelesen` steht: gelesen
    // bleibt, was das Modell sagte (etwa 'gemischt'), vorgelegt war nichts.
    // Bis zum 2026-10-21 stand hier „alles ausser gewerbe ist wohnen“, und
    // eine gelesene und so uebernommene Garage galt als berichtigt (#1284).
    const gelesen = felder.nutzungsart?.wert;
    nimm('nutzungsart', einheit.nutzungsart, typeof gelesen === 'string' && VORGELEGTE_NUTZUNG.has(gelesen) ? gelesen : null);
  }

  const mv = eingang.mietverhaeltnis ?? null;
  if (mv !== null) {
    nimm('beginn', mv.beginn);
    nimm('ende', mv.ende);
    // Fehlt die Kaltmiete, fehlt sie auch hier (ADR 0318, Punkt 6): die Reihe,
    // wenn sie dasteht, sonst der Einzelbetrag, und 0 im Einzelbetrag ist keine
    // Angabe -- aus ihm entsteht keine Stufe (`kaltmietenAus`). Bis zum
    // 2026-10-07 stand hier 0, und "nicht gelesen, nichts eingetragen" zaehlte
    // als Berichtigung auf 0. Dieselbe Lesart wie `eingegebeneBetraege`.
    nimm('kaltmiete_cent', mv.kaltmieten?.length
      ? mv.kaltmieten[0].betrag_cent ?? null
      : (mv.kaltmiete_cent ?? 0) === 0 ? null : mv.kaltmiete_cent);
    nimm('kaution_cent', mv.kaution_cent);
    // Ohne Vorauszahlungszeile hat der Vermieter beide Felder leer gelassen.
    // Mit Zeile stehen dort Zahlen, und eine davon kann 0 sein, weil der
    // Bildschirm ein leeres Feld neben einem gefuellten als 0 schickt. Das
    // wird nicht zurueckgedeutet: 0 ist, was uebernommen wurde.
    const vz = mv.vorauszahlungen?.[0] ?? null;
    nimm('vorauszahlung_betriebskosten_cent', vz === null ? null : vz.betriebskosten_cent);
    nimm('vorauszahlung_heizkosten_cent', vz === null ? null : vz.heizkosten_cent);
    const haupt = mv.mieter?.find((m) => m.rolle === 'hauptmieter') ?? mv.hauptmieter;
    nimm('mieter_vorname', haupt?.vorname ?? null);
    nimm('mieter_nachname', haupt?.nachname ?? null);
    nimm('mieter_iban', haupt?.iban ?? null);
    nimm('mieter_email', haupt?.email ?? null);
    nimm('mieter_telefon', haupt?.telefon ?? null);

    // Nur, wenn die Uebernahme eine Liste traegt: dieselbe Bedingung, unter der
    // `planeMieter` die Liste statt `hauptmieter` nimmt.
    const mitListe = (mv.mieter?.length ?? 0) > 0;
    const weitereGelesen = (mieter ?? []).slice(1);
    const weitereEingegeben = (mv.mieter ?? []).filter((m) => m !== haupt);
    const wieviele = mieter === null || !mitListe ? 0 : Math.max(weitereGelesen.length, weitereEingegeben.length);
    for (let i = 0; i < wieviele; i++) {
      const g = weitereGelesen[i];
      const e = weitereEingegeben[i];
      const stelle = { sicherheit: g?.sicherheit ?? null, verankert: g?.verankert ?? false, fundstelle: g?.fundstelle ?? null };
      eingaenge.push({ feld: `mieter.${i + 2}.vorname`, gelesen: g?.vorname ?? null, eingegeben: e?.vorname ?? null, ...stelle });
      eingaenge.push({ feld: `mieter.${i + 2}.nachname`, gelesen: g?.nachname ?? null, eingegeben: e?.nachname ?? null, ...stelle });
    }
    // Der Vorschlag fuehrt Personen ("2"), der Rumpf Hundertstel (200).
    // Verglichen wird in Hundertsteln, wieder mit Multiplikation.
    const personen = felder.personenzahl_bei_einzug;
    const gelesenHundertstel = personen?.wert == null || personen.wert === ''
      ? null : Math.round(Number(personen.wert) * 100);
    const eingegebenHundertstel = mv.personenzahlen?.[0]?.personen_hundertstel ?? null;
    eingaenge.push({
      feld: 'personenzahl_bei_einzug',
      gelesen: Number.isFinite(gelesenHundertstel) ? gelesenHundertstel : null,
      eingegeben: eingegebenHundertstel,
      ...herkunft(personen),
    });
  }

  return vergleiche(eingaenge);
}

/** Die Felder des Vertragsvorschlags, die dieser Abgleich kennt. Fuer die Tests. */
export const VERTRAGSFELDER: readonly string[] = [
  'objekt_strasse', 'objekt_hausnummer', 'objekt_plz', 'objekt_ort',
  'einheit_bezeichnung', 'zimmer', 'wohnflaeche_hundertstel', 'nutzungsart',
  'beginn', 'ende', 'kaltmiete_cent', 'kaution_cent',
  'vorauszahlung_betriebskosten_cent', 'vorauszahlung_heizkosten_cent',
  'mieter_vorname', 'mieter_nachname', 'mieter_iban', 'mieter_email', 'mieter_telefon',
  'personenzahl_bei_einzug',
];

/**
 * Welche Felder der eigenen Abrechnung in der Uebernahme ankommen.
 *
 * Wenige: der Bildschirm (components/abrechnungspruefung.tsx) laesst nur den
 * Zeitraum aendern; Flaechen, Personen und Betraege gehen unveraendert aus dem
 * Vorschlag in den Rumpf, und Haus und Wohnung werden gewaehlt, nicht
 * getippt. Ein Feld, das der Vermieter nicht aendern konnte, ist kein
 * Messpunkt -- es stuende immer auf "bestaetigt" und saehe aus wie ein
 * Urteil.
 *
 * Beide Enden des Zeitraums teilen sich eine Fundstelle und eine Sicherheit:
 * auf dem Blatt ist er eine Zeile (Issue #116).
 */
export function vergleicheAbrechnung(
  vorschlag: { zeitraum_von: string | null; zeitraum_bis: string | null },
  verankerung: Record<string, Verankerung>,
  stellen: Record<string, Fundstelle>,
  eingang: AbrechnungUebernahmeeingabe,
): Feldvergleich[] {
  const anker = verankerung.abrechnungszeitraum;
  const her = {
    sicherheit: anker?.minimum ?? null,
    verankert: anker?.gefunden ?? false,
    fundstelle: stellen.abrechnungszeitraum ?? null,
  };
  return vergleiche([
    { feld: 'zeitraum_von', gelesen: vorschlag.zeitraum_von, eingegeben: eingang.zeitraum_von, ...her },
    { feld: 'zeitraum_bis', gelesen: vorschlag.zeitraum_bis, eingegeben: eingang.zeitraum_bis, ...her },
  ]);
}

/**
 * Welche Felder einer gelesenen Rechnung in der Bestaetigung ankommen.
 *
 * Der Kopf: Lieferant, Nummer, Datum, Brutto, und Netto nur, wenn eines
 * eingegeben ist. Die Rechnungsmaske hat kein Feld fuer den Nettobetrag und
 * schickt ihn immer leer; verglichen mit dem gelesenen stand er deshalb bei
 * jeder Rechnung als `geleert` da, als haette der Vermieter ihn geloescht,
 * und verfaelschte die Messung der Schwelle (ADR 0206). Ein Feld, das der
 * Vermieter nicht aendern konnte, ist kein Messpunkt (ADR 0173, Punkt 3).
 * Entschieden von Lasse am 2026-10-07, Issue #791. Die Positionen nicht --
 * `PositionEingang` traegt keine Verbindung zur gelesenen Zeile, aus der er
 * entstand, und ohne sie waere jeder Vergleich geraten.
 *
 * Die Schluessel der Verankerung heissen wie die Befunde (`bruttobetrag`),
 * die Felder des Rumpfes wie die Spalten (`bruttobetrag_cent`). Abgelegt wird
 * unter dem Namen des Rumpfes: so hat der Vermieter das Feld gesehen.
 */
export function vergleicheRechnung(
  geprueft: GepruefterBeleg,
  verankerung: Record<string, Verankerung>,
  stellen: Record<string, Fundstelle>,
  eingang: BestaetigungEingang,
): Feldvergleich[] {
  const her = (schluessel: string) => ({
    sicherheit: verankerung[schluessel]?.minimum ?? null,
    verankert: verankerung[schluessel]?.gefunden ?? false,
    fundstelle: stellen[schluessel] ?? null,
  });
  return vergleiche([
    { feld: 'lieferant', gelesen: geprueft.lieferant, eingegeben: eingang.lieferant, ...her('lieferant') },
    { feld: 'rechnungsnummer', gelesen: geprueft.rechnungsnummer, eingegeben: eingang.rechnungsnummer, ...her('rechnungsnummer') },
    { feld: 'rechnungsdatum', gelesen: geprueft.rechnungsdatum, eingegeben: eingang.rechnungsdatum, ...her('rechnungsdatum') },
    { feld: 'bruttobetrag_cent', gelesen: geprueft.bruttobetragCent, eingegeben: eingang.bruttobetrag_cent, ...her('bruttobetrag') },
    ...(eingang.nettobetrag_cent === null || eingang.nettobetrag_cent === undefined ? [] : [
      { feld: 'nettobetrag_cent', gelesen: geprueft.nettobetragCent, eingegeben: eingang.nettobetrag_cent, ...her('nettobetrag') },
    ]),
    /* Monat und Tag der Zahlung (#1191, B12-A). Das Lesen schlaegt beide nie
       vor (lib/beleg/rechnung-schema.json), gelesen ist also null: eine
       Angabe hier ist immer vom Vermieter. Nur, wenn der Rumpf das Feld
       traegt; ein fehlendes Feld laesst das gespeicherte stehen und ist
       keine Eingabe. */
    ...(eingang.bezahlt_im_monat === undefined ? [] : [
      { feld: 'bezahlt_im_monat', gelesen: null, eingegeben: eingang.bezahlt_im_monat, sicherheit: null, verankert: false, fundstelle: null },
    ]),
    ...(eingang.zahlungsdatum === undefined ? [] : [
      { feld: 'zahlungsdatum', gelesen: null, eingegeben: eingang.zahlungsdatum, sicherheit: null, verankert: false, fundstelle: null },
    ]),
  ]);
}

/**
 * Was aus den vorbelegten Positionen einer Rechnung geworden ist. ADR 0261,
 * Punkt 8. Rein.
 *
 * Je Position zwei Felder, gezaehlt ab 1 wie die Befunde: die Kostenart
 * (gelesen ist der Wortlaut der Zeile, vorgeschlagen der Code aus der
 * Wortliste) und der Betrag (gelesen der der Zeile, vorgeschlagen der
 * vorbelegte, bei hoechstens einer Zeile also der Rechnungsbetrag).
 * Verglichen wird nach der Stelle: eine Position, die der Vermieter dazugibt,
 * ist `ergaenzt`, eine, die er entfernt, `geleert`. An einer eingeklappten
 * Zeile (ADR 0319) kommt ein drittes Feld dazu, der Schluessel.
 *
 * Ohne Vorbelegung -- keine Lesung, keine Rechnung -- gibt es nichts zu
 * vergleichen. Ob die Seite die Vorbelegung gezeigt oder ein Entwurf sie
 * verdeckt hat, weiss der Server hier nicht; vorgeschlagen heisst: das hat
 * die Lesung angeboten.
 */
export function vergleicheVorbelegung(
  vorbelegung: Belegvorbelegung | null,
  geprueft: GepruefterBeleg,
  eingang: BestaetigungEingang,
): Feldvergleich[] {
  if (vorbelegung === null) return [];
  const vor = vorbelegung.entwurf.positionen;
  const ein = eingang.positionen ?? [];
  const eingaenge: Feldeingang[] = [];
  for (let i = 0; i < Math.max(vor.length, ein.length); i++) {
    const v = vor[i] ?? null;
    const e = ein[i] ?? null;
    eingaenge.push(
      {
        feld: `position.${i + 1}.kostenart_code`,
        gelesen: vorbelegung.zeilen[i]?.wortlaut ?? null,
        vorgeschlagen: v?.kostenart_code ?? null,
        eingegeben: e?.kostenart_code ?? null,
      },
      {
        feld: `position.${i + 1}.betrag_cent`,
        gelesen: geprueft.positionen[i]?.betragCent ?? null,
        vorgeschlagen: v?.betrag_cent ?? null,
        eingegeben: e?.betrag_cent ?? null,
      },
    );
    // Der Schluessel nur dort, wo das Blatt ihn vorgeschlagen hat (ADR 0319):
    // an einer eingeklappten Zeile. Gelesen ist die Ueberschrift ihres
    // Abschnitts. So wird messbar, wie oft das Blatt recht hat.
    const zeile = vorbelegung.zeilen[i];
    if (zeile?.eingeklappt === true) {
      eingaenge.push({
        feld: `position.${i + 1}.umlageschluessel`,
        gelesen: zeile.abschnitt?.wortlaut ?? null,
        vorgeschlagen: v?.umlageschluessel ?? null,
        eingegeben: e?.umlageschluessel ?? null,
      });
    }
  }
  return vergleiche(eingaenge);
}

// --- Hat ein Mensch die Werte gesehen? ADR 0206 -------------------------------

/**
 * Ob eine fehlende Angabe `angesehen` abgewiesen wird.
 *
 * **Ja, seit dem 2026-10-10** (Issue #617), wie ADR 0206, Punkt 3 es
 * verlangt. Die Oberflaeche schickt die Angabe seither an allen drei Stellen:
 * Pruefbildschirm des Vertrags, Pruefung der eigenen Abrechnung, und die
 * Uebernahme ohne Blick in der Einrichtung (`vertragOhneBlick`); der Server
 * selbst schickt sie in `eingabeOhneKarte`.
 *
 * Bis dahin galt eine fehlende Angabe als "angesehen", weil die Oberflaeche
 * sie noch nicht schickte (ADR 0206, Folgen vom 2026-09-30 und 2026-10-10).
 */
export const ANGESEHEN_PFLICHT = true;

/**
 * Die Angabe `angesehen` aus einem Rumpf. Rein.
 *
 * Nur `true` und `false` sind Angaben; eine Zeichenkette "false" ist keine und
 * wird abgewiesen, statt gedeutet zu werden. Fehlt sie, entscheidet `pflicht`:
 * abweisen, oder -- im Uebergang -- als angesehen nehmen.
 */
export function angesehenAngabe(
  wert: unknown,
  pflicht: boolean = ANGESEHEN_PFLICHT,
): { ok: true; angesehen: boolean } | Fehler {
  if (wert === true || wert === false) return { ok: true, angesehen: wert };
  if (wert === undefined && !pflicht) return { ok: true, angesehen: true };
  return fehler(
    'rumpf_ungueltig',
    wert === undefined
      ? 'Es fehlt die Angabe, ob die Werte angesehen wurden (angesehen: true oder false).'
      : 'Die Angabe, ob die Werte angesehen wurden, ist weder wahr noch falsch.',
    'angesehen',
  );
}

/**
 * Der Abgleich bei der Bestaetigung einer ungeprueften Uebernahme. Rein.
 * ADR 0206, Punkt 6.
 *
 * Gelesen, vorgeschlagen, Sicherheit und Fundstelle sind dieselben wie beim
 * ersten Abgleich -- er hat festgehalten, was die Software vor sich hatte.
 * Eingegeben ist, was **jetzt** gilt (`jetzt`, aus dem Bestand
 * zurueckuebersetzt). Ein Feld, das es beim ersten Mal nicht gab und jetzt
 * gibt -- ein nachgetragener Mitmieter --, kommt mit seinen eigenen Werten
 * dazu. Ein Feld, das jetzt fehlt, steht leer da.
 */
export function zweiterAbgleich(
  erster: readonly Feldvergleich[],
  jetzt: readonly Feldvergleich[],
): Feldvergleich[] {
  const nachFeld = new Map(jetzt.map((z) => [z.feld, z]));
  const bekannt = new Set(erster.map((z) => z.feld));
  return vergleiche([
    ...erster.map((z): Feldeingang => ({
      feld: z.feld,
      gelesen: z.gelesen,
      vorgeschlagen: z.vorgeschlagen,
      eingegeben: nachFeld.get(z.feld)?.eingegeben ?? null,
      sicherheit: z.sicherheit,
      verankert: z.verankert,
      fundstelle: z.fundstelle,
    })),
    ...jetzt.filter((z) => !bekannt.has(z.feld)).map((z): Feldeingang => ({ ...z })),
  ]);
}

/**
 * Ein Mietverhaeltnis aus dem Bestand in der Form einer Uebernahme. Rein.
 *
 * **Die dritte Stelle der Zuordnung Vorschlagsfeld zu Rumpffeld** (ADR 0206,
 * Folgen vom 2026-09-24): die erste steht in `eingabe()` des
 * Pruefbildschirms, die zweite in `vergleicheVertrag`. Diese hier baut keine
 * eigene Zuordnung, sondern legt den Bestand so hin, dass `vergleicheVertrag`
 * ihn lesen kann -- damit bleibt es bei einer Tabelle, und
 * tests/feldabgleich.test.ts haelt sie mit.
 *
 * `wahl` sagt, ob beim ersten Mal ein neues Haus und eine neue Wohnung
 * entstanden: nur dann gehoeren Anschrift und Wohnungsfelder in den
 * Vergleich (ADR 0173, Punkt 3). Die Reihen stehen dem Beginn nach, weil
 * der Vergleich die erste Stufe liest und der Bestand keine Reihenfolge
 * zusagt.
 */
export function vertragseingangAusBestand(
  haus: Objekt,
  wohnung: Einheit,
  mv: Mietverhaeltnis,
  wahl: { objektNeu: boolean; einheitNeu: boolean },
): Uebernahmeeingabe {
  const nachBeginn = <T extends { gueltig_ab: string }>(reihe: readonly T[] | undefined): T[] =>
    [...(reihe ?? [])].sort((a, b) => (a.gueltig_ab < b.gueltig_ab ? -1 : a.gueltig_ab > b.gueltig_ab ? 1 : 0));
  const mietverhaeltnis: Mietverhaeltniseingabe = {
    ...mv,
    kaltmieten: nachBeginn(mv.kaltmieten),
    vorauszahlungen: nachBeginn(mv.vorauszahlungen),
    personenzahlen: nachBeginn(mv.personenzahlen),
  };
  return {
    objekt_id: wahl.objektNeu ? null : haus.id,
    objekt: wahl.objektNeu ? haus : null,
    einheit_id: wahl.einheitNeu ? null : wohnung.id,
    einheit: wahl.einheitNeu ? wohnung : null,
    mietverhaeltnis,
  };
}

/**
 * Der juengste Abgleich eines Dokuments, der ohne Blick eines Menschen
 * entstand: die Zeilen der automatischen Uebernahme, gegen die bestaetigt
 * wird. Leer, wenn es keinen gibt -- dann war das Ablegen damals gescheitert
 * (der Abgleich ist die Nebensache), und die Bestaetigung vergleicht gegen
 * die Lesung selbst.
 */
export async function ungesehenerAbgleich(
  client: Datenbankclient,
  kopfId: string,
  bogen: Lesebogen,
): Promise<{ ok: true; extraktionId: string | null; zeilen: Feldvergleich[] } | Fehler> {
  const gelesen = await client.from('feldabgleich')
    .select('extraktion_id, feld, gelesen, vorgeschlagen, eingegeben, ausgang, sicherheit, verankert, fundstelle, erstellt_am')
    .eq('beleg_id', kopfId).eq('bogen', bogen).eq('angesehen', false)
    .order('erstellt_am', { ascending: false });
  if (gelesen.error) return fehler('serverfehler', `Feldabgleich lesen: ${gelesen.error.message}`);
  const alle = gelesen.data as unknown as Record<string, unknown>[];
  // Eine Uebernahme schreibt ihre Zeilen in einem Zug, also mit einem
  // Zeitpunkt. Der juengste Zug ist die Uebernahme, die bestaetigt wird.
  const juengster = alle[0]?.erstellt_am;
  const zeilen = alle.filter((z) => z.erstellt_am === juengster).reverse().map((z): Feldvergleich => ({
    feld: String(z.feld),
    gelesen: (z.gelesen as string | null) ?? null,
    vorgeschlagen: (z.vorgeschlagen as string | null) ?? null,
    eingegeben: (z.eingegeben as string | null) ?? null,
    ausgang: z.ausgang as Feldvergleich['ausgang'],
    sicherheit: z.sicherheit === null || z.sicherheit === undefined ? null : Number(z.sicherheit),
    verankert: z.verankert === true,
    fundstelle: (z.fundstelle as Fundstelle | null) ?? null,
  }));
  return { ok: true, extraktionId: (alle[0]?.extraktion_id as string | null) ?? null, zeilen };
}

/**
 * Je Feld, was beim ersten Mal gelesen wurde: Wert, Sicherheit, Stelle.
 *
 * Fuer eine Berichtigung nach der Uebernahme (ADR 0240, Punkt 4). Sie hat
 * keine Lesung vor sich, nur den gespeicherten Wert; was das Modell gesagt
 * hatte, steht im aeltesten Abgleich des Feldes. Leer, wo es keinen gibt --
 * dann steht die Berichtigung ohne `gelesen` da, und das ist ehrlich.
 */
export async function ersteLesungJeFeld(
  client: Datenbankclient,
  kopfId: string,
  bogen: Lesebogen,
): Promise<Map<string, Pick<Feldvergleich, 'gelesen' | 'sicherheit' | 'verankert' | 'fundstelle'>> | Fehler> {
  const zeilen = await client.from('feldabgleich')
    .select('feld, gelesen, sicherheit, verankert, fundstelle, erstellt_am')
    .eq('beleg_id', kopfId).eq('bogen', bogen)
    .order('erstellt_am', { ascending: true });
  if (zeilen.error) return fehler('serverfehler', `Feldabgleich lesen: ${zeilen.error.message}`);
  const je = new Map<string, Pick<Feldvergleich, 'gelesen' | 'sicherheit' | 'verankert' | 'fundstelle'>>();
  for (const z of zeilen.data as unknown as Record<string, unknown>[]) {
    const feld = String(z.feld);
    if (je.has(feld)) continue;
    je.set(feld, {
      gelesen: (z.gelesen as string | null) ?? null,
      sicherheit: z.sicherheit === null || z.sicherheit === undefined ? null : Number(z.sicherheit),
      verankert: z.verankert === true,
      fundstelle: (z.fundstelle as Fundstelle | null) ?? null,
    });
  }
  return je;
}

// --- Ablegen und Lesen -------------------------------------------------------

/**
 * Legt einen Abgleich ab. Schlaegt nie fehl.
 *
 * Der Abgleich ist die Nebensache und die Uebernahme die Hauptsache: ist die
 * Uebernahme geschehen, darf ein fehlgeschlagener Messwert sie nicht mehr
 * kippen. Der Fehler geht auf die Serverkonsole, wie beim Protokoll.
 *
 * Keine Zeilen, kein Aufruf: ein Dokument, an dem nichts zu vergleichen war,
 * hinterlaesst auch keinen leeren Eintrag.
 */
export async function halteFest(
  angemeldet: Pick<Angemeldet, 'client' | 'benutzerId'>,
  abgleich: {
    /** Der Kopf des Dokuments. */
    belegId: string;
    /** Die Lesung, gegen die verglichen wurde. Null, wenn keine dastand. */
    extraktionId: string | null;
    bogen: Lesebogen;
    zeilen: readonly Feldvergleich[];
    /**
     * Ob ein Mensch die Werte gesehen hat. Ohne Vorgabe: wer ablegt, sagt es
     * (Migration 0064, ADR 0206). Falsch nur bei einer automatischen
     * Uebernahme.
     */
    angesehen: boolean;
  },
): Promise<void> {
  if (abgleich.zeilen.length === 0) return;
  try {
    const { error } = await angemeldet.client.from('feldabgleich').insert(
      abgleich.zeilen.map((z) => ({
        benutzer_id: angemeldet.benutzerId,
        beleg_id: abgleich.belegId,
        extraktion_id: abgleich.extraktionId,
        bogen: abgleich.bogen,
        angesehen: abgleich.angesehen,
        feld: z.feld,
        gelesen: z.gelesen,
        vorgeschlagen: z.vorgeschlagen,
        eingegeben: z.eingegeben,
        ausgang: z.ausgang,
        sicherheit: z.sicherheit,
        verankert: z.verankert,
        // Die Fundstelle ist ein Objekt aus Zahlen und Text; als jsonb
        // abgelegt, wie `verankerung` an der Extraktion.
        fundstelle: z.fundstelle === null ? null : JSON.parse(JSON.stringify(z.fundstelle)),
      })),
    );
    if (error) console.error(`Feldabgleich: ${abgleich.bogen} nicht abgelegt — ${error.message}`);
  } catch (f) {
    console.error(`Feldabgleich: ${abgleich.bogen} nicht abgelegt — ${f instanceof Error ? f.message : String(f)}`);
  }
}

/**
 * Die Abgleiche eines Dokuments, aelteste zuerst.
 *
 * Ist die Kennung die einer Folgeseite, wird der Kopf genommen -- das
 * Dokument ist die Einheit, an der uebernommen wurde (ADR 0088). Ein Dokument
 * ohne Abgleich antwortet mit einer leeren Liste und nicht mit einem Fehler:
 * dass nichts verglichen wurde, ist eine Auskunft.
 */
export async function feldabgleichVon(
  angemeldet: Angemeldet,
  belegId: string,
): Promise<Feldabgleichantwort> {
  const { client } = angemeldet;

  const zeile = await client.from('beleg')
    .select('id, teil_von').eq('id', belegId).maybeSingle();
  if (zeile.error) return fehler('serverfehler', `Beleg nachschlagen: ${zeile.error.message}`);
  if (!zeile.data) return absage('beleg_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'dokument' });
  const kopfId = ((zeile.data as unknown as Record<string, unknown>).teil_von as string | null)
    ?? belegId;

  const abgleiche = await client.from('feldabgleich')
    .select('id, extraktion_id, bogen, feld, gelesen, vorgeschlagen, eingegeben, ausgang, sicherheit, verankert, fundstelle, erstellt_am, angesehen')
    .eq('beleg_id', kopfId)
    .order('erstellt_am', { ascending: true });
  if (abgleiche.error) {
    return fehler('serverfehler', `Feldabgleich lesen: ${abgleiche.error.message}`);
  }

  const zeilen: Feldabgleichzeile[] = (abgleiche.data as unknown as Record<string, unknown>[])
    .map((z) => ({
      id: String(z.id),
      extraktion_id: (z.extraktion_id as string | null) ?? null,
      bogen: String(z.bogen),
      feld: String(z.feld),
      gelesen: (z.gelesen as string | null) ?? null,
      vorgeschlagen: (z.vorgeschlagen as string | null) ?? null,
      eingegeben: (z.eingegeben as string | null) ?? null,
      ausgang: z.ausgang as Feldabgleichzeile['ausgang'],
      // numeric kommt aus Postgres als Text. Eine Zahl daraus zu machen ist
      // eine Umwandlung und keine Rechnung.
      sicherheit: z.sicherheit === null || z.sicherheit === undefined ? null : Number(z.sicherheit),
      verankert: z.verankert === true,
      fundstelle: (z.fundstelle as Fundstelle | null) ?? null,
      erstellt_am: String(z.erstellt_am),
      angesehen: z.angesehen !== false,
    }));

  return { ok: true, beleg_id: kopfId, zeilen };
}
