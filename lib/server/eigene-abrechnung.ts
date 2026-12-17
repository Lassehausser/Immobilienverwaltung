// Aus der gelesenen Abrechnung wird ein Vorschlag, und aus der Bestaetigung
// werden Zeilen.
//
// Zwei Paare, und die Trennung ist der ganze Entwurf:
//
//   `abrechnungsvorschlag` / `uebernimmAbrechnung` — je Blatt. Was auf diesem
//   einen Blatt steht, kommt in `eigene_abrechnung` und
//   `eigene_abrechnung_position`.
//
//   `praxisvorschlag` / `uebernimmPraxis` — je Haus und Jahr. Was die Blaetter
//   zusammen ueber die Umlage sagen, kommt in `umlagepraxis`.
//
// **Warum zwei und nicht eines.** Die Praxis laesst sich erst zusammenfassen,
// wenn alle Blaetter des Hauses vorliegen — sechs Wohnungen sind sechs
// Blaetter, und die Einigkeitsregel braucht sie alle. Wer beides in einer
// Handlung erledigte, schriebe die Praxis aus dem ersten Blatt und
// ueberschriebe sie aus dem letzten.
//
// **Die tragende Zusage, aus ADR 0097 und ADR 0099:**
//
//   In `umlagepraxis` entsteht keine Zeile durch das Auslesen. Nur eine
//   Bestaetigungshandlung legt eine an, und jeder Wert kommt aus dem Rumpf der
//   Anfrage — also aus dem, was der Vermieter gesehen und bestaetigt hat.
//
// Dieselbe Linie wie `uebernimmVertrag`: der Server liest den Vorschlag beim
// Uebernehmen **nicht** noch einmal ein. Taete er es, waeren die Berichtigungen
// des Vermieters weg.
//
// **Nicht jede Uebernahme hat einen Menschen gesehen** (ADR 0206, ADR 0216).
// Ist ein Blatt durchweg klar gelesen, uebernimmt die Oberflaeche ohne Karte
// und sagt es mit `angesehen: false`. Der Server nimmt das nur an, wenn er an
// der gespeicherten Lesung selbst zum selben Schluss kommt, und vermerkt das
// Blatt dann als ungeprueft. Bestaetigt wird es mit der Umlage des Hauses
// (`uebernimmPraxis`), die seine gespeicherten Werte zeigt (`eckdaten`).
//
// Was hier ausdruecklich NICHT entsteht: eine `kostenposition`. Aus der eigenen
// Abrechnung darf nie eine werden — dieselben Betraege liegen als
// Eingangsrechnung noch einmal vor (ADR 0040, ADR 0078, ADR 0098).

import { istDokumentart } from '../beleg/feldverzeichnis.ts';
import { vergleicheVermieter, type Vermieterprofil } from '../beleg/personen.ts';
import { vergleiche, type Feldvergleich } from '../beleg/abgleich.ts';
import {
  gesetzteKostenarten, summeKlar, uebernahmezustand, unsicheresDerAbrechnung, type GeleseneAbrechnung,
} from '../lesezustand.ts';
import { fasseBlaetterZusammen, type Abrechnungsblatt, type Blattposition } from '../beleg/praxis.ts';
import { istDatum, type Befund, type GepruefteEigeneAbrechnung, type GepruefteKostenart } from '../beleg/pruefung.ts';
import type { Verankerung } from '../beleg/verankerung.ts';
import { deuteKostenart, deuteSchluessel, sammelzeile, vergleichsform } from '../beleg/zuordnung.ts';
import { KATALOG, kostenart as katalogeintrag } from '../katalog.ts';
import { grundanteilInSpanne, praxismaengel } from '../praxismaengel.ts';
import { schluesselAusDirektzuordnung, schluesselFuerPraxis, schluesselvorlagen, teilmengeAlsDirektzuordnung } from '../schluesselvorlage.ts';
import { geltendeFuer, vorlagen, type GeltendeZeile, type Herkunft } from '../umlagepraxis.ts';
import { beanstandetJeKostenart } from '../umlagepruefung.ts';
import {
  dokumentartText, UMLAGESCHLUESSEL,
  type AbrechnungBerichtigt, type AbrechnungBerichtigung, type Positionsberichtigung, type NachgetrageneZeile,
  type PraxiszeileEingang,
  type Praxisberichtigung,
  type AbrechnungPositionEingang, type Abrechnungsvorschlag,
  type AbrechnungUebernahmeeingabe, type AbrechnungUebernommen, type Blatteckdaten,
  type Fehler, type Lesesicherheit, type MaengelGefunden, type NichtKlarGelesen,
  type PraxisUebernahmeeingabe, type PraxisUebernommen, type Praxisstand,
  type Praxisvorschlag, type Umlageschluessel, type Vorschlagsposition,
  type Abrechnungszusammenfassung, type EigeneAbrechnungNachLesen,
  type Abrechnungsbefund, type DieselbeDatei, type Erkennung, type GespeicherteAbrechnung, type Rueckfragestand,
  type Wohnungserkennung, type EinheitImZeitraum, type AbrechnungArchiviert, type AbsenderZurueckgeholt,
  type Stapelgrund,
} from '../vertrag.ts';
import { satzZu } from '../meldungen.ts';
import type { GemerkterName } from '../beleg/bekannte-namen.ts';
import { HINWEISANTWORTEN, liesAntworten, mitNamensrolle, schluesselZu, type Hinweisantworten } from '../beleg/hinweisantworten.ts';
import { anschriftzeile, ladeGemerkteNamen, ladeNamenslage, mieternamen, namensabgleichAus } from './bekannte-namen.ts';
import {
  abrechnungszusammenfassung, erkenneEinheitMitNamen, findeWohnungDerAbrechnung, waehleEinheit,
  type Einheitsgrund, type Einheitszeile, type Namenszeichen, type Zusammenfassungsgrundlage,
} from '../eigene-abrechnung-zusammenfassung.ts';
import {
  mietverhaeltnisImZeitraum, trifftEinenMieter, type MietverhaeltnisMitMietern, type NameVomBlatt,
} from '../mietername.ts';
import { ladeMietverhaeltnisseMitMietern } from './mietername.ts';
import { trageKlareAenderungEin, vorauszahlungsaenderungZu } from './vorauszahlungsaenderung.ts';
import { vermerke } from './protokoll.ts';
import { fundstellen } from './blatt.ts';
import { ladeAbgeloeste } from './abgeloest.ts';
import { personenDerVertraege } from './personen-im-objekt.ts';
import { personenzahlAusAbrechnung } from './personenzahl.ts';
import { pruefeObjekt, setzeObjektDesDokuments } from './belege.ts';
import { dateilageZu, dieselbeDateiZu, ladeObjektnamen } from './dieselbe-datei.ts';
import { stationsstand } from './station.ts';
import { erkenneHaus, ladeHauskandidaten, mieterName } from './wiedererkennung.ts';
import { erkenneWohnung } from '../beleg/wiedererkennung.ts';
import { hausOhnePruefseite, type Hauserkennung, type Hauskandidat } from '../anschrift.ts';
import {
  beantworteteWerte, HAUSGRUENDE, hausklaerungAbrechnung, rueckfragenZurAbrechnung, standAus,
} from '../rueckfragen.ts';
import {
  angesehenAngabe, ersteLesungJeFeld, halteFest, juengsteLesung, ungesehenerAbgleich, vergleicheAbrechnung, zweiterAbgleich,
} from './feldabgleich.ts';
import { absage, fehler, type Angemeldet } from './supabase.ts';
import { schreibeAntworten } from './antwortspalte.ts';
import { alsVertragsvorlage, ladeBelegzusammenhang, ladeVorlagengrundlagen, zuletztJeKostenart } from './schluesselvorlage.ts';
import { abrechnungsjahrStillNachziehen } from './abrechnungsjahr.ts';
import { wohnflaechenStillNachziehen } from './wohnung-der-abrechnung.ts';
import { endeAusAbrechnung } from './vormieter.ts';
import { personenDerWohnungInDenZeilen, zeileDerPersonenDerWohnung } from '../personen-aus-abrechnung.ts';
import type { Fundstelle } from '../beleg/bloecke.ts';
import {
  anschriftDerAbrechnung, anschriftPasstZu, archivantwort, brauchtBestaetigung, einheitenImZeitraum, imArchiv,
  mitArchivvermerk, ohneArchivvermerk, type Archivantwort,
} from '../fremde-abrechnung.ts';

// --- Was der Vorschlag traegt, steht im Vertrag ------------------------------
//
// Bis zum 2026-09-20 standen die neun Typen unten in dieser Datei, und `app/**`
// durfte sie nicht importieren (ADR 0045). Die Oberflaeche fuehrte sie deshalb
// von Hand nach. Sie stehen jetzt in `lib/vertrag.ts`, den beide Seiten lesen
// duerfen, und werden von hier weitergereicht — damit bleiben die Routen und
// jeder bestehende Import unveraendert. → Issue #112, ADR 0146

export type {
  AbrechnungBerichtigt, AbrechnungBerichtigung,
  AbrechnungPositionEingang, Abrechnungsvorschlag,
  AbrechnungUebernahmeeingabe, AbrechnungUebernommen,
  PraxisUebernahmeeingabe, PraxisUebernommen, Praxisstand, Praxisvorschlag,
  PraxiszeileEingang, Vorschlagsposition,
} from '../vertrag.ts';
import { ohneGaragen } from '../garage.ts';
import { laufendesJahr } from './heute.ts';
import { rechnungenDerHaeuserNachDerAbrechnung } from './rechnung-ohne-karte.ts';

export type Abrechnungsvorschlagsantwort = Abrechnungsvorschlag | Fehler;

/**
 * Deutet eine gelesene Kostenart, ohne etwas zu entscheiden. Exportiert, damit
 * die Tests dieselbe Deutung nehmen wie Vorschlag, Uebernahme ohne Karte und
 * Pruefung ohne Blick, statt sie nachzubauen.
 */
export function deute(k: GepruefteKostenart): Vorschlagsposition {
  const kostenart = deuteKostenart(k.text);
  const schluessel = deuteSchluessel(k.schluesselText);
  // Vorangekreuzt: der eine Code, oder bei einer Sammelzeile jede erkannte
  // Kostenart (ADR 0286). Ein mehrdeutiges Wort setzt nichts.
  const sammel = kostenart.code === null ? sammelzeile(k.text) : [];
  const codes = kostenart.code !== null ? [kostenart.code] : sammel;
  // "Direktzuord." ist kein Wort der Liste (ADR 0254) und wurde deshalb bis
  // zum 2026-10-07 hier nicht gedeutet; die Zeile stand auf der Pruefseite
  // leer, obwohl die Umlage dieselbe Zeile schon deuten konnte (#784).
  // „Verteilt nach Garage“ trifft nur einen Teil der Einheiten: eine
  // Direktzuordnung, deren Anteile die Einzelblaetter tragen (#941, ADR 0357).
  const direkt = schluessel.schluessel === null && schluessel.mehrdeutig.length === 0
    ? (teilmengeAlsDirektzuordnung(k.schluesselText) ? 'direktzuordnung' : schluesselAusDirektzuordnung(codes, k.schluesselText))
    : null;
  return {
    kostenart_text: k.text,
    kostenart_code: kostenart.code,
    kostenart_mehrdeutig: kostenart.mehrdeutig,
    kostenart_codes: codes,
    kostenart_warum: kostenart.warum,
    schluessel_text: k.schluesselText,
    schluessel: schluessel.schluessel ?? direkt,
    schluessel_mehrdeutig: schluessel.mehrdeutig,
    schluessel_warum: direkt !== null ? null : schluessel.warum,
    // Ein Schluessel, den das System nicht abbilden kann (ADR 0400, Punkt 5).
    // Eine Direktzuordnung ("Direktzuordnung Garage") gilt vor ihm.
    ...(schluessel.kennung !== undefined && direkt === null ? { schluessel_kennung: schluessel.kennung } : {}),
    grundanteil_hundertstel: k.grundanteilHundertstel,
    gesamt_cent: k.gesamtCent,
    betrag_einheit_cent: k.betragEinheitCent,
    bezugsgroesse_gesamt_text: k.bezugsgroesseGesamtText,
    bezugsgroesse_einheit_text: k.bezugsgroesseEinheitText,
  };
}

/**
 * Der gelesene Kopf eines Belegs, auf die Spalten beschraenkt, die beide
 * Paare brauchen. Herausgeloest, weil Vorschlag und Uebernahme dieselbe
 * Vorpruefung fuehren und zwei Fassungen davon auseinanderliefen.
 */
async function liesGepruefte(
  angemeldet: Angemeldet,
  belegId: string,
): Promise<
  | {
    ok: true;
    kopfId: string;
    kopf: Record<string, unknown>;
    geprueft: GepruefteEigeneAbrechnung;
    /** Die Rohfassung, aus der die Rahmen gebildet werden. */
    gelesen: Record<string, unknown> | null;
    /** Die Lesung selbst und ihre Sicherheit je Feld -- fuer den Feldabgleich (ADR 0173). */
    extraktionId: string;
    verankerung: Record<string, Verankerung>;
  }
  | Fehler
> {
  const { client } = angemeldet;

  const zeile = await client.from('beleg')
    .select('id, teil_von, seitenzahl, geltende_art, objekt_id, vom_nutzer_geprueft, automatisch_uebernommen_am, hinweis_antworten, original_dateiname, zurueckgeholt_am')
    .eq('id', belegId).maybeSingle();
  if (zeile.error) return fehler('serverfehler', `Beleg nachschlagen: ${zeile.error.message}`);
  if (!zeile.data) return absage('beleg_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'dokument' });

  const b = zeile.data as unknown as Record<string, unknown>;
  const kopfId = (b.teil_von as string | null) ?? belegId;

  const kopf = kopfId === belegId ? b : await (async () => {
    const k = await client.from('beleg')
      .select('id, teil_von, seitenzahl, geltende_art, objekt_id, vom_nutzer_geprueft, automatisch_uebernommen_am, hinweis_antworten, original_dateiname, zurueckgeholt_am')
      .eq('id', kopfId).maybeSingle();
    return (k.data as unknown as Record<string, unknown> | null) ?? b;
  })();

  // Die geltende Art: bestaetigt vor gelesen (ADR 0234).
  const art = (kopf.geltende_art as string | null) ?? null;
  if (!istDokumentart(art) || art !== 'eigene_abrechnung') {
    return fehler(
      'falsche_art',
      art === null
        ? 'Dieses Dokument ist noch nicht gelesen. Daraus entsteht noch kein '
          + 'Vorschlag.'
        // Die Beschriftung und nicht der Spaltenwert: "messdienstabrechnung"
        // steht auf keinem Bildschirm des Vermieters. → Issue #114
        : `Dieses Dokument ist als ${dokumentartText(art)} eingeordnet und nicht `
          + 'als eigene Abrechnung.',
    );
  }

  const lesung = await juengsteLesung(client, kopfId);
  if (lesung !== null && 'ok' in lesung) return lesung;

  const geprueft = (lesung?.vorschlag ?? null) as GepruefteEigeneAbrechnung | null;
  if (lesung === null || geprueft === null || geprueft.form !== 'eigene_abrechnung') {
    return absage('nicht_lesbar', 'noch_nicht_gelesen', {});
  }

  return {
    ok: true,
    kopfId,
    kopf,
    geprueft,
    gelesen: lesung.gelesen,
    extraktionId: lesung.id,
    verankerung: lesung.verankerung,
  };
}

/**
 * Die Sicherheit je Schluessel der Verankerung, ohne ihre Zeichenbereiche.
 * Rein. Issue #475.
 *
 * Dieselben Schluessel wie `fundstellen` im Vorschlag, und dieselben zwei
 * Angaben, die `feld()` in vertragsvorschlag.ts einem Vertragsfeld gibt: die
 * kleinste Wortsicherheit und ob der Ausschnitt wiedergefunden wurde.
 */
export function sicherheitenAus(verankerung: Record<string, Verankerung>): Record<string, Lesesicherheit> {
  return Object.fromEntries(Object.entries(verankerung).map(([schluessel, v]) => [
    schluessel, { sicherheit: v?.minimum ?? null, verankert: v?.gefunden ?? false },
  ]));
}

/**
 * Die Rahmen, wie der Pruefbildschirm sie bekommt. Rein. ADR 0456.
 *
 * Zwei Schritte ueber die Rahmen der Suche (`fundstellen`):
 *
 * 1. Ein Kopfwert, den die Gegenrechnung verworfen hat, verliert seinen
 *    Rahmen (Punkt 5). Eine Flaeche, die in Wahrheit ein
 *    Miteigentumsanteil ist, steht als leere Zeile da, und ein Rahmen daran
 *    zeigte auf eine Zahl, die etwas anderes ist.
 * 2. Die Personen der Einheit bekommen den Rahmen ihrer Kostenzeile
 *    (`zeileDerPersonenDerWohnung`, Punkt 4). Nachgeschlagen, nicht
 *    gerechnet.
 */
export function rahmenDesVorschlags(
  stellen: Readonly<Record<string, Fundstelle>>,
  kopfwerte: Readonly<Record<string, unknown>>,
  personenzeile: number | null,
): Record<string, Fundstelle> {
  const rahmen = { ...stellen };
  for (const [schluessel, wert] of Object.entries(kopfwerte)) {
    if (wert === null || wert === undefined) delete rahmen[schluessel];
  }
  const zeile = personenzeile === null ? undefined : stellen[`kostenart.${personenzeile + 1}`];
  if (zeile !== undefined) rahmen.personen_einheit = zeile;
  return rahmen;
}

/**
 * Warum ein Blatt **nicht** ohne Karte uebernommen werden darf. Leer heisst:
 * es darf. Rein. ADR 0206, Punkt 4, fuer die eigene Abrechnung (ADR 0216,
 * seit dem 2026-10-05 ADR 0279).
 *
 * Zwei Gruende, beide an der gespeicherten Lesung:
 *
 * 1. **Es ist nicht sicher gelesen** (`unsicheresDerAbrechnung`, ADR 0279,
 *    Punkt 2): Haus, Anschrift, Zeitraum, mindestens eine Kostenart. Bis zum
 *    2026-10-05 galt hier "durchweg klar" bis in jede Zeile
 *    (`unklaresDerAbrechnung`), und die Abrechnung aus dem Testlauf vom
 *    2026-10-04 haette es nie erreicht (Issue #656). `gelesen.objekt_id` ist
 *    das Haus, das ohne Blick gelten darf: das am Blatt, oder das, das der
 *    Server selbst aus der Anschrift vorschlaegt (`hausOhneBlick`).
 * 2. **Die Anfrage weicht von der Lesung ab** -- bei Haus, Zeitraum oder einer
 *    Zeile. Wer nichts angesehen hat, hat nichts berichtigt: ein anderes Haus,
 *    ein anderer Zeitraum, eine andere Kostenart, ein anderer Schluessel oder
 *    Betrag heisst, dass doch jemand gewaehlt hat. Eine Zeile, deren Kostenart
 *    oder Schluessel offen gelesen ist, geht deshalb **leer** hinein und wird
 *    in der Umlagepraxis beantwortet (ADR 0268). Eine Wohnung auch nicht:
 *    welche das Blatt meint, weiss nur, wer das Haus kennt.
 */
export function ohneBlickAbrechnung(
  gelesen: GeleseneAbrechnung,
  eingang: AbrechnungUebernahmeeingabe,
): string[] {
  const gruende = unsicheresDerAbrechnung(gelesen);
  if (gelesen.objekt_id !== null && eingang.objekt_id !== gelesen.objekt_id) gruende.push('objekt');
  if ((eingang.einheit_id ?? null) !== null) gruende.push('einheit');
  if ((eingang.zeitraum_von !== gelesen.zeitraum_von || eingang.zeitraum_bis !== gelesen.zeitraum_bis)
    && !gruende.includes('abrechnungszeitraum')) {
    gruende.push('abrechnungszeitraum');
  }
  const zeilen = eingang.positionen ?? [];
  if (zeilen.length !== gelesen.positionen.length) gruende.push('positionen');
  gelesen.positionen.forEach((g, i) => {
    const e = zeilen[i];
    if (!e) return;
    const zeile = `kostenart.${i + 1}`;
    const codes = [...gewaehlteCodes(e)].sort();
    const nimm = (grund: string) => { if (!gruende.includes(grund)) gruende.push(grund); };
    // Was die Lesung setzt (ADR 0286), oder nichts, wo sie offen ist.
    const erwartet = [...gesetzteKostenarten(g)].sort();
    if (e.kostenart_text !== g.kostenart_text || codes.length !== erwartet.length || codes.some((c, j) => c !== erwartet[j])) {
      nimm(`${zeile}.kostenart`);
    }
    const schluessel = g.schluessel_mehrdeutig.length > 0 ? null : g.schluessel;
    if ((e.schluessel ?? null) !== schluessel) nimm(`${zeile}.schluessel`);
    if ((e.gesamt_cent ?? null) !== g.gesamt_cent || (e.betrag_einheit_cent ?? null) !== g.betrag_einheit_cent) {
      nimm(`${zeile}.betrag`);
    }
  });
  return gruende;
}

/**
 * Was auf diesem Blatt steht, zur Durchsicht. Legt nichts an.
 *
 * Idempotent und kostenlos: die Rahmen entstehen bei jedem Aufruf frisch aus
 * den Rohantworten, die ohnehin dastehen. Dieselbe Wahl wie bei
 * `vertragsvorschlag` und aus demselben Grund — eine Spalte daneben waere
 * dieselbe Auskunft an einem zweiten Ort.
 */
export async function abrechnungsvorschlag(
  angemeldet: Angemeldet,
  belegId: string,
): Promise<Abrechnungsvorschlagsantwort> {
  const gelesen = await liesGepruefte(angemeldet, belegId);
  if (!('ok' in gelesen) || !gelesen.ok) return gelesen as Fehler;
  const { kopfId, kopf, geprueft } = gelesen;

  // Die Rahmen. Derselbe Weg wie beim Vertrag: ein Zeichenvergleich ueber die
  // Rohantwort, die schon abgelegt ist.
  const stellen = await fundstellen(
    angemeldet.client, kopfId, 'eigene_abrechnung', gelesen.gelesen,
  );

  // Gesellschaft, Vor- und Familienname dazu: der Absender wird wie der
  // Vermieter im Vertrag verglichen (ADR 0312, #730).
  const profil = await angemeldet.client.from('profil')
    .select('anzeigename, gesellschaft_name, vorname, nachname').eq('id', angemeldet.benutzerId).maybeSingle();
  const profilnamen = (profil.data as Vermieterprofil | null) ?? null;

  const positionen = geprueft.kostenarten.map(deute);
  // Die Zeilen nach Personen: ihre Zahl fuer die Wohnung und deren Rahmen.
  const personenzeilen = positionen.map((p) => ({ schluessel: p.schluessel, bezugsgroesse_text: p.bezugsgroesse_einheit_text }));

  // Das Objekt zur gelesenen Anschrift, fuer die Karte (Issue #729, ADR 0294):
  // sicher, nicht sicher oder mehrere, mit Grund. Dieselbe Suche wie ohne
  // Karte (`hausOhneBlick`), nur ohne deren Grenze: vorbelegt wird auch mit
  // abweichender Postleitzahl, die dann daneben steht. Nur ohne Objekt am
  // Dokument; steht eines da, gilt es.
  const amBlatt = (kopf.objekt_id as string | null) ?? null;
  const hauskandidaten = await ladeHauskandidaten(angemeldet);
  const objektErkennung = amBlatt !== null ? null
    : objektErkennungDerKarte(amBlatt, geprueft, hauskandidaten);
  // Zu welchen Objekten die Anschrift passt, auch mit Objekt am Dokument: wer
  // ein anderes waehlt, bestaetigt es ausdruecklich (ADR 0391, #942).
  const anschrift = anschriftDerAbrechnung(geprueft);
  const passtZu = anschriftPasstZu(
    anschrift, anschrift === null || hauskandidaten === null ? null : erkenneHaus(anschrift, hauskandidaten, 'Die Abrechnung'),
  );
  // Ohne Objekt am Dokument: warum der Server keines setzt, nach derselben
  // Regel wie im Stapel und ohne Karte (ADR 0485, Punkt 4; ADR 0491). Ohne
  // lesbaren Bestand kein Grund.
  const ohneObjektGrund = amBlatt !== null || hauskandidaten === null ? null
    : await grundOhneObjekt(angemeldet, geprueft, anschrift === null ? null : erkenneHaus(anschrift, hauskandidaten, 'Die Abrechnung'));
  // Die Personen aus den Vertraegen, wenn die Abrechnung keine nennt (#731):
  // fuer das Objekt am Dokument, sonst fuer das sicher erkannte.
  const personenAusVertraegen = geprueft.gesamtPersonenHundertstel !== null ? null
    : await personenDerVertraege(
      angemeldet,
      amBlatt ?? (objektErkennung?.antwort === 'sicher' ? objektErkennung.kandidat : null),
      { von: geprueft.von, bis: geprueft.bis, einheitenGesamt: geprueft.einheitenGesamt },
    );

  // Die Wohnung, die das Blatt nennt, im Haus am Dokument oder im sicher
  // erkannten (#784). Nur ein Vorschlag fuer die Karte.
  // Seit ADR 0324 auch ueber den Namen des Mieters vom Blatt.
  const hausDerKarte = amBlatt ?? (objektErkennung?.antwort === 'sicher' ? objektErkennung.kandidat : null);
  const wohnung = hausDerKarte === null ? null
    : await wohnungDesBlattes(angemeldet, hausDerKarte, geprueft.einheitBezeichnung, geprueft);
  const einheitErkennung = wohnung?.erkennung ?? null;
  const einheitVorschlag = einheitErkennung?.antwort === 'sicher' ? einheitErkennung.kandidat : null;

  // Eine Aenderung der Vorauszahlung, die das Blatt ausspricht (ADR 0325):
  // gegen das Objekt am Dokument, und nach der Uebernahme gegen das der
  // gespeicherten Abrechnung. Nicht gegen ein nur erkanntes: bestaetigt
  // wird gegen dasselbe, und das steht erst mit der Uebernahme fest.
  const aenderung = await vorauszahlungsaenderungZu(angemeldet, kopfId, geprueft, amBlatt);
  if (aenderung !== null && 'ok' in aenderung) return aenderung;

  const abgeloest = await ladeAbgeloeste(angemeldet);
  if (!(abgeloest instanceof Map)) return abgeloest;

  const zustand = uebernahmezustand(
    kopf.vom_nutzer_geprueft === true, (kopf.automatisch_uebernommen_am as string | null) ?? null,
  );
  // Nach der Uebernahme gilt das Gespeicherte (Issue #621, ADR 0279 Punkt 7).
  const gespeichert = zustand === 'nicht_uebernommen' ? null
    : await ladeGespeicherte(angemeldet, kopfId, positionen.map((p) => p.kostenart_text));
  if (gespeichert !== null && 'ok' in gespeichert) return gespeichert;

  // Der Absender als beantwortbarer Hinweis (Issue #622, ADR 0279 Punkt 8),
  // verglichen nach derselben Regel wie der Vermieter im Vertrag (ADR 0312).
  const absenderWieProfil = absenderPasst(geprueft.absender, profilnamen);
  const antworten = liesAntworten((kopf as { hinweis_antworten?: unknown }).hinweis_antworten);
  // Seit ADR 0389 (#918, Notiz 37) mit der Liste bekannter Namen: ist der
  // Absender dort gemerkt, steht die Frage beantwortet da, in jeder
  // Abrechnung dieses Absenders, auch wenn nur die Hausverwaltung absendet.
  // Laesst sich die Liste nicht lesen, wird gefragt wie ohne sie.
  const gemerkte = await ladeGemerkteNamen(angemeldet);
  const absenderAbgleich = geprueft.absender === null ? null : namensabgleichAus({
    wortlaut: geprueft.absender,
    profil: profilnamen,
    namen: Array.isArray(gemerkte) ? gemerkte : [],
    mieter: geprueft.mieter ?? [],
    dokument: {
      datei: (kopf.original_dateiname as string | null) ?? null,
      mieter: mieternamen(geprueft.mieter ?? []),
      anschrift: anschriftzeile(geprueft.objektStrasse, geprueft.objektHausnummer, geprueft.objektPlz, geprueft.objektOrt),
      lage: geprueft.einheitBezeichnung?.trim() || null,
    },
  });
  const befunde = mitNamensrolle(mitAntwortenAbrechnung([
    ...geprueft.befunde,
    ...(absenderWieProfil === false && geprueft.absender !== null ? [absenderhinweis(geprueft.absender, profilname(profilnamen))] : []),
  ], antworten), absenderAbgleich?.eintrag ?? null);
  const absenderBefund = befunde.find((b) => b.art === 'abrechnung_anderer_absender');

  // Wer jede Einheit im Zeitraum dieses Blattes bewohnte (ADR 0391, #918
  // Notiz 42): nach der Uebernahme der gespeicherte Zeitraum, sonst der gelesene.
  const zeitraum = gespeichert !== null
    ? { von: gespeichert.nutzung_von ?? gespeichert.zeitraum_von, bis: gespeichert.nutzung_bis ?? gespeichert.zeitraum_bis }
    : { von: geprueft.nutzungVon ?? geprueft.von, bis: geprueft.nutzungBis ?? geprueft.bis };
  const imZeitraum = await einheitenDesKontosImZeitraum(angemeldet, zeitraum, geprueft.mieter ?? []);

  return {
    ok: true,
    beleg_id: kopfId,
    seitenzahl: kopf.seitenzahl === null || kopf.seitenzahl === undefined
      ? null : Number(kopf.seitenzahl),
    objekt_id: amBlatt,
    objekt_erkennung: objektErkennung,
    ohne_objekt_grund: ohneObjektGrund,
    personen_aus_vertraegen: personenAusVertraegen,
    // Dieselbe Datei als anderes Dokument im Konto, fuer den
    // Pruefbildschirm. Issue #436.
    dieselbe_datei: await dieselbeDateiZu(angemeldet.client, kopfId),
    // ADR 0271: ob eine neuere Abrechnung derselben Einheit diese abloest.
    abgeloest_durch_jahr: abgeloest.get(kopfId) ?? null,
    // ADR 0391: im Archiv, weil sie zu keinem Objekt gehoert; und zu welchen
    // Objekten die Anschrift passt, fuer die Bestaetigung eines anderen.
    im_archiv: imArchiv((kopf as { hinweis_antworten?: unknown }).hinweis_antworten),
    anschrift_passt_zu: passtZu,
    einheiten_im_zeitraum: imZeitraum,
    ist_eigene_abrechnung: geprueft.istEigeneAbrechnung,
    absender: geprueft.absender,
    absender_wie_profil: absenderWieProfil,
    absender_geklaert: absenderWieProfil === null ? (absenderAbgleich?.abgleich.ergebnis === 'bekannt' ? true : null)
      : absenderWieProfil || (absenderBefund?.antwort ?? null) !== null,
    absender_abgleich: absenderAbgleich?.abgleich ?? null,
    objekt_strasse: geprueft.objektStrasse,
    objekt_hausnummer: geprueft.objektHausnummer,
    objekt_plz: geprueft.objektPlz,
    objekt_ort: geprueft.objektOrt,
    einheit_bezeichnung: geprueft.einheitBezeichnung,
    einheit_vorschlag: einheitVorschlag,
    // Dieselbe Suche in der Form aus ADR 0294 (Issue #740).
    einheit_erkennung: einheitErkennung,
    // Woran, fuer die Messung; nicht zum Zeigen (ADR 0324, Punkt 7).
    einheit_grund: wohnung?.grund ?? null,
    vorauszahlungsaenderung: aenderung,
    zeitraum_von: geprueft.von,
    zeitraum_bis: geprueft.bis,
    // Aeltere Lesungen kennen ihn nicht (ADR 0272).
    nutzung_von: geprueft.nutzungVon ?? null,
    nutzung_bis: geprueft.nutzungBis ?? null,
    erstellt_am: geprueft.erstelltAm,
    gesamtflaeche_hundertstel: geprueft.gesamtflaecheHundertstel,
    personen_gesamt_hundertstel: geprueft.gesamtPersonenHundertstel,
    // Daneben die der Wohnung, ebenso aufs Jahr gerechnet (ADR 0335, Punkt 4).
    personen_einheit_hundertstel: personenDerWohnungInDenZeilen(personenzeilen),
    einheiten_gesamt: geprueft.einheitenGesamt,
    bezugsgroesse_einheit_hundertstel: geprueft.bezugsgroesseEinheitHundertstel,
    // Aeltere Lesungen kennen sie nicht (ADR 0300).
    miteigentumsanteile_gesamt_zehntausendstel: geprueft.miteigentumsanteileGesamtZehntausendstel ?? null,
    miteigentumsanteil_einheit_zehntausendstel: geprueft.miteigentumsanteilEinheitZehntausendstel ?? null,
    gesamtkosten_cent: geprueft.gesamtkostenCent ?? null,
    vorauszahlung_cent: geprueft.vorauszahlungCent,
    saldo_cent: geprueft.saldoCent,
    positionen,
    befunde,
    konfidenz: geprueft.konfidenz,
    fehlend: geprueft.fehlend,
    fundstellen: rahmenDesVorschlags(stellen, {
      erstellt_am: geprueft.erstelltAm,
      gesamtflaeche: geprueft.gesamtflaecheHundertstel,
      bezugsgroesse_einheit: geprueft.bezugsgroesseEinheitHundertstel,
      personen_gesamt: geprueft.gesamtPersonenHundertstel,
      einheiten_gesamt: geprueft.einheitenGesamt,
      miteigentumsanteile_gesamt: geprueft.miteigentumsanteileGesamtZehntausendstel ?? null,
      miteigentumsanteil_einheit: geprueft.miteigentumsanteilEinheitZehntausendstel ?? null,
    }, zeileDerPersonenDerWohnung(personenzeilen)),
    sicherheiten: sicherheitenAus(gelesen.verankerung),
    uebernahme: zustand,
    zusammenfassung: await zusammenfassungFuer(
      angemeldet, geprueft, sicherheitenAus(gelesen.verankerung), stellen,
      (kopf.objekt_id as string | null) ?? null, gespeichert, zustand === 'ungeprueft' && !mitRueckfragen(kopf),
    ),
    gespeichert,
  };
}

/**
 * Der Hinweis, dass der Absender vom Profil abweicht, als Frage nach
 * ADR 0256. Bezug ist der gelesene Absender in der Vergleichsform: aendert er
 * sich, gilt eine Antwort nicht mehr. Rein. Issue #622.
 */
/**
 * Ob der Absender einer eigenen Abrechnung zum Profil passt. Rein. ADR 0312.
 *
 * Dieselbe Regel wie beim Vermieter im Vertrag (`vergleicheVermieter`):
 * Reihenfolge, Bindewort, Rechtsform, ein Vertreter oder Verwalter neben einer
 * bekannten Partei und Lesefehler wie ein Buchstabe im Vornamen zaehlen nicht.
 * Bis zum 2026-10-06 stand hier ein Teilstring gegen den Anzeigenamen, und
 * ein fehlender Buchstabe loeste die Frage aus (#730). Null: nichts zu
 * vergleichen.
 */
export function absenderPasst(absender: string | null, profil: Vermieterprofil | null): boolean | null {
  if (absender === null) return null;
  return vergleicheVermieter(absender, profil)?.passt ?? null;
}

/** Der Name, unter dem das Profil auftritt: die Gesellschaft, sonst der Anzeigename. */
function profilname(p: Vermieterprofil | null): string | null {
  return p?.gesellschaft_name?.trim() || p?.anzeigename?.trim() || null;
}

/** Der Hinweis zum abweichenden Absender, mit beiden Namen (ADR 0312, #730). */
export function absenderhinweis(absender: string, imProfil: string | null = null): Befund {
  return {
    feld: 'absender',
    gewicht: 'leicht',
    art: 'abrechnung_anderer_absender',
    herkunft: 'nur_auffaellig',
    text: imProfil
      ? `Die Abrechnung nennt als Absender "${absender}", Ihr Profil "${imProfil}".`
      : `Die Abrechnung nennt als Absender "${absender}", Ihr Profil einen anderen Namen.`,
    bezug: vergleichsform(absender),
  };
}

/**
 * Haengt an jeden beantwortbaren Befund seinen Schluessel, die gespeicherte
 * Antwort und die zulaessigen Antworten (ADR 0256). Dieselbe Form wie
 * `mitAntworten` im Vertragsvorschlag; hier eigens, damit dieser Weg nicht
 * ueber das Profil den Vertragsvorschlag laedt. Rein.
 */
export function mitAntwortenAbrechnung(befunde: readonly Befund[], antworten: Hinweisantworten): Abrechnungsbefund[] {
  return befunde.map((b) => {
    const schluessel = schluesselZu(b);
    if (schluessel === null) return b;
    return {
      ...b,
      schluessel,
      antwort: antworten[schluessel] ?? null,
      antworten: HINWEISANTWORTEN[b.art as keyof typeof HINWEISANTWORTEN],
    };
  });
}

/**
 * Die gespeicherte Abrechnung eines Blattes: Kopf, Zeilen und die
 * Kostenarten je Zeile. Null: nichts gespeichert. Issue #621.
 */
async function ladeGespeicherte(
  angemeldet: Angemeldet,
  kopfId: string,
  reihenfolge: readonly string[],
): Promise<GespeicherteAbrechnung | null | Fehler> {
  const { client } = angemeldet;
  const kopf = await client.from('eigene_abrechnung')
    .select('id, objekt_id, einheit_id, zeitraum_von, zeitraum_bis, nutzung_von, nutzung_bis, versandt_am, '
      + 'gesamtflaeche_m2, personen_gesamt_hundertstel, einheiten_gesamt, bezugsgroesse_einheit_m2, '
      + 'miteigentumsanteile_gesamt, miteigentumsanteil_einheit, vorauszahlung_cent, saldo_cent')
    .eq('beleg_id', kopfId).maybeSingle();
  if (kopf.error) return fehler('serverfehler', `Gespeicherte Abrechnung lesen: ${kopf.error.message}`);
  if (!kopf.data) return null;
  const k = kopf.data as unknown as Record<string, unknown>;

  const zeilen = await client.from('eigene_abrechnung_position')
    .select('id, kostenart_id, kostenart_text, schluessel_text, schluessel, grundanteil_hundertstel, gesamt_cent, '
      + 'betrag_einheit_cent, bezugsgroesse_text, bezugsgroesse_gesamt_text, von_hand')
    .eq('eigene_abrechnung_id', String(k.id)).order('id');
  if (zeilen.error) return fehler('serverfehler', `Gespeicherte Zeilen lesen: ${zeilen.error.message}`);
  const positionen = zeilen.data as unknown as Record<string, unknown>[];

  const [zuordnungen, arten] = await Promise.all([
    client.from('eigene_abrechnung_position_kostenart')
      .select('eigene_abrechnung_position_id, kostenart_id')
      .in('eigene_abrechnung_position_id', positionen.map((p) => String(p.id))),
    client.from('kostenart').select('id, code'),
  ]);
  if (zuordnungen.error) return fehler('serverfehler', `Kostenarten der Zeilen lesen: ${zuordnungen.error.message}`);
  if (arten.error) return fehler('serverfehler', `Katalog lesen: ${arten.error.message}`);
  return gespeicherteAus(
    k, positionen,
    zuordnungen.data as { eigene_abrechnung_position_id: string; kostenart_id: string }[],
    new Map((arten.data as { id: string; code: string }[]).map((a) => [a.id, a.code])),
    reihenfolge,
  );
}

/**
 * Formt die gespeicherten Zeilen zur Antwort. Rein. Die Kostenarten einer
 * Zeile kommen aus der Zuordnung je Zeile (Migration 0063), und nur ohne sie
 * aus `kostenart_id` (ADR 0215, Punkt 8), wie in `eckdatenAus`.
 *
 * Eine Reihenfolge speichert die Tabelle nicht. Die Zeilen stehen deshalb in
 * der des Blattes (`reihenfolge`, die gelesenen Texte), gefunden ueber den
 * Text, der je Blatt eindeutig ist (`eap_je_text_einmal`); was dort nicht
 * steht, etwa ein berichtigter Text, kommt dahinter.
 */
export function gespeicherteAus(
  k: Record<string, unknown>,
  positionen: readonly Record<string, unknown>[],
  zuordnungen: readonly { eigene_abrechnung_position_id: string; kostenart_id: string }[],
  codeNach: ReadonlyMap<string, string>,
  reihenfolge: readonly string[] = [],
): GespeicherteAbrechnung {
  const stelle = (text: unknown) => {
    const i = reihenfolge.indexOf(String(text));
    return i === -1 ? reihenfolge.length : i;
  };
  const geordnet = [...positionen].sort((a, b) => stelle(a.kostenart_text) - stelle(b.kostenart_text));
  const codesJeZeile = new Map<string, string[]>();
  for (const z of zuordnungen) {
    const code = codeNach.get(z.kostenart_id);
    if (code === undefined) continue;
    codesJeZeile.set(z.eigene_abrechnung_position_id, [...(codesJeZeile.get(z.eigene_abrechnung_position_id) ?? []), code]);
  }
  return {
    eigene_abrechnung_id: String(k.id),
    objekt_id: String(k.objekt_id),
    einheit_id: (k.einheit_id as string | null) ?? null,
    zeitraum_von: String(k.zeitraum_von),
    zeitraum_bis: String(k.zeitraum_bis),
    nutzung_von: (k.nutzung_von as string | null) ?? null,
    nutzung_bis: (k.nutzung_bis as string | null) ?? null,
    versandt_am: (k.versandt_am as string | null) ?? null,
    gesamtflaeche_hundertstel: inHundertstel(k.gesamtflaeche_m2),
    personen_gesamt_hundertstel: alsZahl(k.personen_gesamt_hundertstel),
    einheiten_gesamt: alsZahl(k.einheiten_gesamt),
    bezugsgroesse_einheit_hundertstel: inHundertstel(k.bezugsgroesse_einheit_m2),
    miteigentumsanteile_gesamt_zehntausendstel: inZehntausendstel(k.miteigentumsanteile_gesamt),
    miteigentumsanteil_einheit_zehntausendstel: inZehntausendstel(k.miteigentumsanteil_einheit),
    vorauszahlung_cent: alsZahl(k.vorauszahlung_cent),
    saldo_cent: alsZahl(k.saldo_cent),
    positionen: geordnet.map((p) => {
      const alt = p.kostenart_id == null ? undefined : codeNach.get(p.kostenart_id as string);
      return {
        id: String(p.id),
        kostenart_text: String(p.kostenart_text),
        kostenart_codes: [...new Set(codesJeZeile.get(String(p.id)) ?? (alt === undefined ? [] : [alt]))].sort(),
        schluessel_text: (p.schluessel_text as string | null) ?? null,
        schluessel: (p.schluessel as Umlageschluessel | null) ?? null,
        grundanteil_hundertstel: alsZahl(p.grundanteil_hundertstel),
        gesamt_cent: alsZahl(p.gesamt_cent),
        betrag_einheit_cent: alsZahl(p.betrag_einheit_cent),
        bezugsgroesse_text: (p.bezugsgroesse_text as string | null) ?? null,
        bezugsgroesse_gesamt_text: (p.bezugsgroesse_gesamt_text as string | null) ?? null,
        von_hand: p.von_hand === true,
      };
    }),
  };
}

// --- Die Uebernahme des Blattes --------------------------------------------

export type AbrechnungUebernahmeantwort = AbrechnungUebernommen | MaengelGefunden | NichtKlarGelesen | Fehler;

/**
 * Die Maengelantwort in der Form des Hauses: ein Fehler mit der Liste daneben.
 * Wortgleich mit `alsMaengel` in uebernahme.ts — die Oberflaeche soll den Fall
 * nicht an zwei Formen erkennen muessen.
 */
function alsMaengel(gefunden: string[]): MaengelGefunden {
  return {
    ...absage('angaben_unvollstaendig', 'angaben_unvollstaendig', {}),
    code: 'angaben_unvollstaendig',
    maengel: gefunden,
  };
}

const DATUM = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Die gewaehlten Kostenarten einer Zeile, als Liste: `kostenart_codes`, wo die
 * Oberflaeche sie schickt, sonst der eine Code oder keiner. ADR 0215.
 */
export function gewaehlteCodes(p: AbrechnungPositionEingang): string[] {
  if (p.kostenart_codes != null) return p.kostenart_codes;
  return p.kostenart_code == null ? [] : [p.kostenart_code];
}

// `grundanteilInSpanne` steht seit dem 2026-10-05 in lib/praxismaengel.ts.

/**
 * Was an den bestaetigten Angaben fehlt oder nicht zusammenpasst.
 *
 * Rein, ohne Client, und alle Maengel auf einmal — dieselbe Bauart wie
 * `maengel()` in bestaetigen.ts und `uebernahmemaengel()` in uebernahme.ts.
 * Wer ein Formular ausfuellt, will nicht siebenmal hintereinander eine
 * einzelne Absage bekommen.
 */
export function abrechnungsmaengel(eingang: AbrechnungUebernahmeeingabe): string[] {
  const gefunden: string[] = [];

  if (!eingang.objekt_id) gefunden.push('Zu welchem Objekt die Abrechnung gehört, fehlt.');
  if (!DATUM.test(eingang.zeitraum_von ?? '') || !DATUM.test(eingang.zeitraum_bis ?? '')) {
    gefunden.push('Der Abrechnungszeitraum fehlt oder ist kein Zeitraum.');
  } else if (eingang.zeitraum_bis < eingang.zeitraum_von) {
    gefunden.push('Das Ende des Abrechnungszeitraums liegt vor seinem Anfang.');
  } else {
    gefunden.push(...nutzungsmaengel(
      eingang.nutzung_von ?? null, eingang.nutzung_bis ?? null, eingang.zeitraum_von, eingang.zeitraum_bis,
    ));
  }
  if (eingang.versandt_am != null && !DATUM.test(eingang.versandt_am)) {
    gefunden.push('Das Versanddatum ist kein Datum.');
  }
  // Was die Datenbank sonst als Serverfehler abwiese (#630).
  if (eingang.einheiten_gesamt != null && !(Number.isSafeInteger(eingang.einheiten_gesamt) && eingang.einheiten_gesamt > 0)) {
    gefunden.push('Die Zahl der Einheiten im Objekt ist mindestens 1.');
  }
  // In Zehntausendsteln und ganz, groesser null: die Spalte ist numeric(12,4)
  // mit derselben Bedingung (Migration 0093, ADR 0300).
  for (const [wert, was] of [
    [eingang.miteigentumsanteile_gesamt_zehntausendstel, 'Die Miteigentumsanteile des Objekts'],
    [eingang.miteigentumsanteil_einheit_zehntausendstel, 'Der Miteigentumsanteil der Einheit'],
  ] as const) {
    if (wert != null && !(Number.isSafeInteger(wert) && wert > 0 && wert < 1e12)) {
      gefunden.push(`${was} ist keine Zahl über null mit höchstens vier Nachkommastellen.`);
    }
  }
  // In Hundertsteln und ganz: die Spalte ist eine Ganzzahl.
  const personen = eingang.personen_gesamt_hundertstel;
  if (personen != null && !(Number.isSafeInteger(personen) && personen >= 0)) {
    gefunden.push('Die Zahl der Personen im Objekt ist keine Zahl ab null mit höchstens zwei Nachkommastellen.');
  }

  const zeilen = eingang.positionen ?? [];
  if (!Array.isArray(zeilen)) {
    gefunden.push('Die Kostenarten haben nicht die erwartete Form, eine Liste.');
    return gefunden;
  }

  const texte = new Set<string>();
  zeilen.forEach((p, i) => {
    const nr = `Zeile ${i + 1}`;
    if (!p.kostenart_text || p.kostenart_text.trim() === '') {
      gefunden.push(`${nr}: die Bezeichnung fehlt.`);
    } else if (texte.has(p.kostenart_text)) {
      gefunden.push(`${nr}: "${p.kostenart_text}" steht in dieser Abrechnung zweimal.`);
    } else {
      texte.add(p.kostenart_text);
    }
    if (p.schluessel != null && !UMLAGESCHLUESSEL.includes(p.schluessel)) {
      gefunden.push(`${nr}: "${p.schluessel}" ist kein bekannter Verteilerschlüssel.`);
    }
    if (!grundanteilInSpanne(p.grundanteil_hundertstel)) {
      gefunden.push(`${nr}: der Grundanteil liegt zwischen 0 und 100 Prozent.`);
    }
    // Mehrere Kostenarten je Zeile (ADR 0215). Die Liste ersetzt den einen
    // Code und steht nicht neben ihm: zwei Angaben fuer dieselbe Wahl koennten
    // einander widersprechen, und dann waere offen, welche gilt.
    if (p.kostenart_codes != null) {
      const liste: unknown = p.kostenart_codes;
      if (!Array.isArray(liste) || liste.some((c) => typeof c !== 'string' || c.trim() === '')) {
        gefunden.push(`${nr}: die Kostenarten haben nicht die erwartete Form, eine Liste.`);
      } else {
        if (p.kostenart_code != null) {
          gefunden.push(`${nr}: die Kostenart ist zweimal angegeben, einzeln und als Liste.`);
        }
        const doppelt = new Set(liste.filter((c, j) => liste.indexOf(c) !== j));
        if (doppelt.size > 0) gefunden.push(`${nr}: eine Kostenart ist zweimal gewählt.`);
      }
    }
    // Beschriftungen und keine Spaltennamen: `Fehler.meldung` verspricht
    // "Deutsch, ohne Fachbegriffe der Datenbank", und diese Saetze gehen
    // ungefiltert an den Vermieter. → Issue #114
    for (const [feld, wert] of [
      ['der Gesamtbetrag', p.gesamt_cent],
      ['der Betrag dieser Einheit', p.betrag_einheit_cent],
    ] as const) {
      if (wert != null && !Number.isSafeInteger(wert)) {
        gefunden.push(`${nr}: ${feld} ist kein Betrag in Euro.`);
      }
    }
  });

  return gefunden;
}

/**
 * Die Absage, wenn die gelesene Anschrift nicht zum gewaehlten Objekt passt
 * und die Bestaetigung fehlt; sonst null. ADR 0391, Issue #942.
 *
 * Dieselbe Regel wie `Abrechnungsvorschlag.anschrift_passt_zu`
 * (`anschriftPasstZu`). Ohne gelesene Anschrift ist keine Abweichung
 * festgestellt, und es wird nicht gefragt; ebenso, wenn das gewaehlte Objekt
 * nicht unter den eigenen steht. Lassen sich die Objekte nicht lesen, ist es
 * ein Serverfehler und keine Frage an den Vermieter.
 */
async function anschriftWeichtAb(
  angemeldet: Angemeldet,
  g: Pick<GepruefteEigeneAbrechnung, 'objektStrasse' | 'objektHausnummer' | 'objektPlz' | 'objektOrt'>,
  objektId: string,
): Promise<Fehler | null> {
  const anschrift = anschriftDerAbrechnung(g);
  if (anschrift === null) return null;
  const bestand = await ladeHauskandidaten(angemeldet);
  if (bestand === null) return fehler('serverfehler', 'Objekte für den Vergleich der Anschrift lesen.');
  // Steht das gewaehlte Objekt nicht im Bestand, gibt es nichts zu vergleichen:
  // ob es das Objekt gibt, sagt die Pruefung des Objekts, nicht diese.
  if (!bestand.some((h) => h.id === objektId)) return null;
  const passt = anschriftPasstZu(anschrift, erkenneHaus(anschrift, bestand, 'Die Abrechnung'));
  return brauchtBestaetigung(passt, objektId)
    ? absage('anschrift_weicht_ab', 'objekt_trotz_anschrift', {}, 'objekt_trotz_anschrift')
    : null;
}

/**
 * Aus dem bestaetigten Blatt werden Zeilen.
 *
 * Jeder Wert kommt aus dem Rumpf. Der Server liest den Vorschlag nicht noch
 * einmal ein: was hier ankommt, ist das Ergebnis der Pruefung, berichtigt, wo
 * der Vermieter berichtigt hat.
 *
 * **Die Praxis der Kostenarten entsteht hier nur mit Karte.** Wer die Karte
 * uebernimmt, hat die Schluessel der Zeilen gesehen; das Uebernehmen ist die
 * Handlung, die ADR 0097 verlangt (ADR 0293, ADR 0384 Punkt 4). Seit dem
 * 2026-10-16 bestaetigt der Server sie selbst im selben Aufruf, mit der
 * Jahres- und Zeilenregel aus `praxisAusUebernahme` (#1178, Punkt 4); bis dahin
 * tat es die Oberflaeche mit einem zweiten Aufruf. Ohne Karte entsteht keine
 * Zeile: dann bestaetigt der Vermieter die zusammengefasste Praxis spaeter in
 * der Umlage — siehe `uebernimmPraxis`.
 */
export async function uebernimmAbrechnung(
  angemeldet: Angemeldet,
  belegId: string,
  eingang: AbrechnungUebernahmeeingabe,
): Promise<AbrechnungUebernahmeantwort> {
  const { client } = angemeldet;

  const gelesen = await liesGepruefte(angemeldet, belegId);
  if (!('ok' in gelesen) || !gelesen.ok) return gelesen as Fehler;
  const { kopfId, kopf } = gelesen;

  if (kopf.vom_nutzer_geprueft) {
    return fehler(
      'bereits_bestaetigt',
      'Diese Abrechnung ist bereits übernommen. Nehmen Sie die Bestätigung zurück, '
        + 'bevor Sie sie erneut übernehmen.',
    );
  }
  // Die Sperre gilt fuer beide uebernommenen Zustaende (ADR 0206, Punkt 5):
  // `ea_je_beleg_einmal` hielte eine zweite Zeile ohnehin ab, aber erst nach
  // dem Kopf und mit einem Satz der Datenbank.
  if (kopf.automatisch_uebernommen_am) {
    return absage('bereits_bestaetigt', 'wartet_auf_umlage', {});
  }
  // Im Archiv, weil sie zu keinem Objekt gehoert (ADR 0391): erst
  // zurueckholen. Sonst stuende sie im Archiv und zugleich unter einem Objekt.
  if (imArchiv(kopf.hinweis_antworten)) {
    return absage('zustand_unmoeglich', 'abrechnung_im_archiv', {});
  }

  const maengel = abrechnungsmaengel(eingang);
  if (maengel.length) return alsMaengel(maengel);

  const angabe = angesehenAngabe(eingang.angesehen);
  if (!angabe.ok) return angabe;
  const angesehen = angabe.angesehen;

  // Passt die Anschrift nicht zum gewaehlten Objekt, nur mit der
  // ausdruecklichen Bestaetigung (ADR 0391, #942). Vor allem, was etwas
  // anlegt: ohne sie entsteht weder die Zeile noch die Umlagepraxis. Ohne
  // Karte nicht: dort haelt `hausOhneBlick` das Objekt an der Anschrift, und
  // eine Abweichung fuehrt in die Rueckfrage (ADR 0297), deren Antwort die
  // Bestaetigung ist.
  if (angesehen && eingang.objekt_trotz_anschrift !== true) {
    const weicht = await anschriftWeichtAb(angemeldet, gelesen.geprueft, eingang.objekt_id);
    if (weicht !== null) return weicht;
  }

  // Die Rahmen: fuer die Pruefung ohne Blick und fuer den Feldabgleich. Sie
  // entstehen aus denselben Rohantworten wie fuer den Vorschlag; der
  // Zeichenvergleich kostet nichts und ruft kein Modell.
  const stellen = await fundstellen(client, kopfId, 'eigene_abrechnung', gelesen.gelesen);

  // Ohne Blick eines Menschen nur, wenn der Server selbst zum selben Schluss
  // kommt, an der gespeicherten Lesung (ADR 0206, Punkt 4). Vor allem, was
  // etwas anlegt.
  if (!angesehen) {
    const g = gelesen.geprueft;
    // Das Haus, das ohne Blick gelten darf: das am Blatt, sonst der eigene
    // Vorschlag des Servers aus der Anschrift (ADR 0279, Punkt 2). Dieselbe
    // Regel wie nach dem Lesen; ein anderes Haus in der Anfrage ist eine Wahl.
    const haus = await hausOhneBlick(angemeldet, kopf, g);
    let unklar = [
      ...ohneBlickAbrechnung(alsGeleseneAbrechnung(g, haus.haus, sicherheitenAus(gelesen.verankerung), stellen), eingang),
      ...haus.gruende,
    ];
    // Nach den Rueckfragen (ADR 0297): sind alle beantwortet und traegt die
    // Anfrage genau die Antworten, halten die Gruende, die sie abdecken, nicht
    // mehr an. Dieselbe Doppelpruefung wie ohne Fragen: der Server kommt selbst
    // zum Schluss, an der Lesung und an den gespeicherten Antworten.
    if (unklar.length && unklar.every((grund) => VON_RUECKFRAGEN_ABGEDECKT.has(grund))) {
      const stand = await standDerAbrechnung(angemeldet, kopf, g, haus, unklar);
      if (stand.weg === 'ohne_pruefseite' && stand.rueckfragen.length > 0
        && folgtDenAntworten(eingang, g, haus.haus, stand)) {
        unklar = [];
      }
    }
    if (unklar.length) {
      return {
        ...absage('nicht_klar_gelesen', 'nicht_klar_gelesen', { gegenstand: 'abrechnung' }),
        code: 'nicht_klar_gelesen',
        unklar,
      };
    }
  }

  // Dieselbe Abrechnung schon da, als andere Datei (Durchsicht 1 zu E2):
  // ohne Wohnung greift die Pruefung unten nicht, also hier ueber Haus,
  // Zeitraum, gelesene Wohnung und Ergebnis. Ohne Karte ist nie eine Wohnung
  // gewaehlt; seit Issue #740 auch mit Karte, wenn dort keine gewaehlt ist:
  // bis dahin lief dann gar keine Pruefung, und dieselbe Abrechnung liess
  // sich als Scan und als PDF zweimal uebernehmen.
  // Mit den Werten der Anfrage, nicht der Lesung: nach einer Rueckfrage
  // (ADR 0297) kann der Zeitraum oder das Ergebnis berichtigt sein, und an
  // einem leeren oder verlesenen Zeitraum fiele ein Doppel durch.
  if ((eingang.einheit_id ?? null) === null) {
    const g = gelesen.geprueft;
    const schonDa = await gleicheAbrechnungDa(angemeldet, kopfId, eingang.objekt_id, {
      ...g,
      von: eingang.zeitraum_von, bis: eingang.zeitraum_bis,
      vorauszahlungCent: eingang.vorauszahlung_cent ?? g.vorauszahlungCent,
      saldoCent: eingang.saldo_cent ?? g.saldoCent,
    });
    if (schonDa !== null && 'ok' in schonDa) return schonDa;
    if (schonDa !== null) return fehler('ueberschneidung', abrechnungSchonDa(schonDa), 'nutzung_von');
  }

  // Was die Wortliste zu jeder Zeile vorschlaegt, neu gedeutet aus dem
  // uebernommenen Text und nicht aus dem Rumpf (ADR 0214). Es wirkt auf nichts;
  // es steht nur neben der Wahl, damit sich beide vergleichen lassen.
  const vorschlaege = eingang.positionen.map((p) => deuteKostenart(p.kostenart_text));
  const gewaehlt = eingang.positionen.map(gewaehlteCodes);

  // Die Kostenart wird ueber ihren Code nachgeschlagen: die Oberflaeche kennt
  // Codes und hat nie eine Kennung gesehen. Dasselbe Muster wie in
  // bestaetigen.ts. Vor dem Kopf, damit ein unbekannter Code abgewiesen wird,
  // bevor etwas angelegt ist. Bis zum 2026-09-28 fiel er still auf null.
  const codes = [...new Set([
    ...gewaehlt.flat(),
    ...vorschlaege.map((v) => v.code).filter((c): c is string => c != null),
  ])];
  const kennung = new Map<string, string>();
  if (codes.length) {
    const arten = await client.from('kostenart').select('id, code').in('code', codes);
    if (arten.error) return fehler('serverfehler', `Kostenarten lesen: ${arten.error.message}`);
    for (const a of arten.data as { id: string; code: string }[]) kennung.set(a.code, a.id);
  }
  const unbekannt = [...new Set(gewaehlt.flat())].filter((c) => !kennung.has(c));
  if (unbekannt.length) {
    return alsMaengel(unbekannt.map((c) => `"${c}" gibt es im Kostenartkatalog nicht.`));
  }

  // Ohne Karte traegt die Abrechnung die Wohnung, die der Server selbst
  // findet (ADR 0335, Punkt 2), seit ADR 0356 in der Reihenfolge Name des
  // Mieters, Lage, Zaehlung der Geschosse (`findeWohnungDerAbrechnung`). Die
  // Lage in der strengen Lesart, mit der auch die Abloesung ungepruefte
  // Blaetter liest (`waehleEinheitStreng`, ADR 0271): ohne Bezeichnung nie,
  // auch nicht die einzige vermietete Einheit, sonst landete die Abrechnung
  // eines Vormieters ohne Blick an einer fremden Wohnung und loeste dort etwas
  // ab (Durchsicht vom 2026-10-10). Zeigen Name und Lage auf verschiedene,
  // bleibt sie leer. Mit Karte gilt, was der Vermieter dort gewaehlt hat,
  // auch keine. Ohne Fund bleibt die Wohnung leer wie bisher.
  let einheitId = eingang.einheit_id ?? null;
  let einheitVonSelbst = false;
  if (einheitId === null && !angesehen) {
    const einheiten = await client.from('einheit')
      .select('id, bezeichnung, wird_vermietet, etage, nutzungsart').eq('objekt_id', eingang.objekt_id);
    // Eine Abrechnung gehoert nie zu einer Garage (ADR 0346); auch ihre
    // Mieter zaehlen beim Namen nicht.
    const liste = einheiten.error ? [] : einheitszeilen(ohneGaragen(einheiten.data));
    const zeichen = await namenszeichen(angemeldet, liste, {
      mieter: gelesen.geprueft.mieter,
      von: eingang.zeitraum_von, bis: eingang.zeitraum_bis,
      nutzungVon: eingang.nutzung_von ?? null, nutzungBis: eingang.nutzung_bis ?? null,
    });
    const fund = findeWohnungDerAbrechnung(liste, gelesen.geprueft.einheitBezeichnung, zeichen);
    if (fund.einheit_id !== null) {
      einheitId = fund.einheit_id;
      einheitVonSelbst = true;
    }
  }

  // Steht fuer dieselbe Einheit schon eine im Weg, sagt es der Server selbst
  // (ADR 0272, Punkt 4). Ohne gewaehlte Einheit steht hier nichts im Weg, wie
  // in der Datenbank; diesen Fall prueft `gleicheAbrechnungDa` oben.
  let nutzung = {
    objekt_id: eingang.objekt_id,
    einheit_id: einheitId,
    zeitraum_von: eingang.zeitraum_von,
    zeitraum_bis: eingang.zeitraum_bis,
    nutzung_von: eingang.nutzung_von ?? null,
    nutzung_bis: eingang.nutzung_bis ?? null,
  };
  let vorhanden = await imWeg(angemeldet, nutzung, null, false);
  // Steht der selbst erkannten Wohnung etwas im Weg, wird sie nicht
  // eingetragen: die Uebernahme geht dann wie bisher ohne Wohnung durch, statt
  // an einer Wahl zu scheitern, die der Vermieter nie getroffen hat.
  if (vorhanden !== null && !('ok' in vorhanden) && einheitVonSelbst) {
    einheitId = null;
    einheitVonSelbst = false;
    nutzung = { ...nutzung, einheit_id: null };
    vorhanden = await imWeg(angemeldet, nutzung, null, false);
  }
  if (vorhanden !== null && 'ok' in vorhanden) return vorhanden;
  if (vorhanden !== null) return fehler('ueberschneidung', abrechnungSchonDa(vorhanden), 'nutzung_von');

  const kopfzeile = await client.from('eigene_abrechnung').insert({
    benutzer_id: angemeldet.benutzerId,
    beleg_id: kopfId,
    objekt_id: eingang.objekt_id,
    einheit_id: einheitId,
    zeitraum_von: eingang.zeitraum_von,
    zeitraum_bis: eingang.zeitraum_bis,
    nutzung_von: nutzung.nutzung_von,
    nutzung_bis: nutzung.nutzung_bis,
    gesamtflaeche_m2: inQuadratmeter(eingang.gesamtflaeche_hundertstel),
    personen_gesamt_hundertstel: eingang.personen_gesamt_hundertstel ?? null,
    einheiten_gesamt: eingang.einheiten_gesamt ?? null,
    bezugsgroesse_einheit_m2: inQuadratmeter(eingang.bezugsgroesse_einheit_hundertstel),
    miteigentumsanteile_gesamt: alsAnteil(eingang.miteigentumsanteile_gesamt_zehntausendstel),
    miteigentumsanteil_einheit: alsAnteil(eingang.miteigentumsanteil_einheit_zehntausendstel),
    vorauszahlung_cent: eingang.vorauszahlung_cent ?? null,
    saldo_cent: eingang.saldo_cent ?? null,
    versandt_am: eingang.versandt_am ?? null,
  }).select('id').single();
  if (kopfzeile.error) {
    return fehler('serverfehler', `Abrechnung anlegen: ${kopfzeile.error.message}`);
  }
  const abrechnungId = (kopfzeile.data as { id: string }).id;

  // `kostenart_id` wird nicht mehr geschrieben: die Kostenarten einer Zeile
  // stehen seit Migration 0063 in `eigene_abrechnung_position_kostenart`, eine
  // oder mehrere (ADR 0215). Die Spalte bleibt als Rueckfall fuer Zeilen, die
  // vorher entstanden sind.
  const zeilen = eingang.positionen.map((p, i) => ({
    benutzer_id: angemeldet.benutzerId,
    eigene_abrechnung_id: abrechnungId,
    kostenart_text: p.kostenart_text,
    kostenart_vorschlag_id: vorschlaege[i].code == null
      ? null
      : kennung.get(vorschlaege[i].code!) ?? null,
    kostenart_vorschlag_kandidaten: vorschlaege[i].mehrdeutig,
    schluessel_text: p.schluessel_text ?? null,
    schluessel: p.schluessel ?? null,
    grundanteil_hundertstel: p.grundanteil_hundertstel ?? null,
    gesamt_cent: p.gesamt_cent ?? null,
    betrag_einheit_cent: p.betrag_einheit_cent ?? null,
    bezugsgroesse_text: p.bezugsgroesse_text ?? null,
    // Seit Migration 0046. Getrimmt und leer als null: eine leere Zeichenkette
    // saehe von einer erfassten Angabe nicht zu unterscheiden aus.
    bezugsgroesse_gesamt_text: p.bezugsgroesse_gesamt_text?.trim() || null,
  }));

  if (zeilen.length) {
    const eingefuegt = await client.from('eigene_abrechnung_position')
      .insert(zeilen).select('id, kostenart_text');
    if (eingefuegt.error) {
      // Der Kopf faellt wieder, sonst stuende eine Abrechnung ohne Zeilen da
      // und saehe aus wie eine mit null Kostenarten.
      await client.from('eigene_abrechnung').delete().eq('id', abrechnungId);
      return fehler('serverfehler', `Kostenarten anlegen: ${eingefuegt.error.message}`);
    }

    // Zugeordnet wird ueber den Text und nicht ueber die Reihenfolge der
    // Antwort: der Text ist je Blatt eindeutig (`eap_je_text_einmal`), die
    // Reihenfolge einer Mehrfacheinfuegung sichert niemand zu.
    const zeileNach = new Map((eingefuegt.data as { id: string; kostenart_text: string }[])
      .map((z) => [z.kostenart_text, z.id]));
    const zuordnungen = eingang.positionen.flatMap((p, i) => gewaehlt[i].map((code) => ({
      benutzer_id: angemeldet.benutzerId,
      eigene_abrechnung_position_id: zeileNach.get(p.kostenart_text)!,
      kostenart_id: kennung.get(code)!,
    })));
    if (zuordnungen.length) {
      const zugeordnet = await client.from('eigene_abrechnung_position_kostenart')
        .insert(zuordnungen);
      if (zugeordnet.error) {
        // Derselbe Grund wie oben: eine Abrechnung, deren Zeilen ihre
        // Kostenarten verloren haben, saehe aus wie eine ohne Zuordnung. Die
        // Zeilen fallen mit dem Kopf (on delete cascade).
        await client.from('eigene_abrechnung').delete().eq('id', abrechnungId);
        return fehler('serverfehler', `Kostenarten zuordnen: ${zugeordnet.error.message}`);
      }
    }
  }

  // Zuletzt, weil es die Aussage ist: der Vermieter hat geprueft.
  //
  // **Das Haus steht im selben Schreibvorgang dabei.** `beleg_geprueft_hat_objekt`
  // (Migration 0019) verlangt es von einem gepruefften Beleg. Bis zum
  // 2026-09-20 setzte diese Stelle allein den Haken -- dieselbe Luecke wie in
  // `uebernimmVertrag`, wo sie am 2026-09-20 an einem Datenbanktest gemessen
  // wurde. Hier steht sie ungemessen: die Uebernahme einer eigenen Abrechnung
  // laeuft ebenfalls nirgends gegen Bestand. Der Weg ist derselbe, und die
  // Bedingung kennt keinen Unterschied.
  //
  // Das Haus kommt aus dem Rumpf und steht seit dem Vorschlag fest -- anders
  // als beim Vertrag entsteht hier kein neues.
  //
  // **Ohne Blick eines Menschen steht dort nicht der Haken, sondern der
  // Vermerk** (ADR 0206, Punkt 1; ADR 0216, Punkt 3). Das Blatt gilt als
  // ungeprueft, bis der Vermieter die Umlage des Hauses bestaetigt.
  const abgehakt = await client.from('beleg')
    .update(angesehen
      ? { vom_nutzer_geprueft: true, objekt_id: eingang.objekt_id }
      : { automatisch_uebernommen_am: new Date().toISOString(), objekt_id: eingang.objekt_id })
    .eq('id', kopfId);
  if (abgehakt.error) {
    // Anlegen und Vermerk gelingen zusammen oder gar nicht (ADR 0272, Punkt
    // 6). Sonst stuende die Abrechnung ohne Vermerk da, und jeder weitere
    // Versuch scheiterte an `ea_je_beleg_einmal`. Die Positionen gehen mit
    // (on delete cascade, Migration 0039), wie bei den Zeilen oben.
    await client.from('eigene_abrechnung').delete().eq('id', abrechnungId);
    return fehler('serverfehler', `Dokument als übernommen vermerken: ${abgehakt.error.message}`);
  }

  // Zuletzt, und ohne dass ein Fehlschlag die Uebernahme kippen koennte: was
  // aus den gelesenen Feldern geworden ist (ADR 0173).
  await halteFest(angemeldet, {
    belegId: kopfId,
    extraktionId: gelesen.extraktionId,
    bogen: 'eigene_abrechnung',
    zeilen: vergleicheAbrechnung(
      { zeitraum_von: gelesen.geprueft.von, zeitraum_bis: gelesen.geprueft.bis },
      gelesen.verankerung, stellen, eingang,
    ),
    angesehen,
  });

  // Die Personenzahl der Wohnung fuer den Zeitraum, den das Blatt belegt
  // (ADR 0338, Punkt 2): still, mit oder ohne Karte, und aus dem, was eben
  // gespeichert ist. Wie der Feldabgleich darf es die Uebernahme nicht kippen, sie steht
  // schon. Ein Fehler geht auf die Serverkonsole.
  try {
    const personen = await personenzahlAusAbrechnung(angemeldet, {
      belegId: kopfId,
      objektId: eingang.objekt_id,
      einheitId,
      gelesen: gelesen.geprueft.einheitBezeichnung,
      zeitraum_von: eingang.zeitraum_von,
      zeitraum_bis: eingang.zeitraum_bis,
      nutzung_von: nutzung.nutzung_von,
      nutzung_bis: nutzung.nutzung_bis,
      positionen: eingang.positionen,
      // Die Kopfzahl der Wohnung, wie das Blatt sie nennt (ADR 0338, Punkt 2).
      personen_wohnung_hundertstel: gelesen.geprueft.personenWohnungHundertstel ?? null,
    });
    if ('ok' in personen) console.error(`Personenzahl aus Abrechnung, Dokument ${kopfId}: ${personen.meldung}`);
  } catch (ausnahme) {
    console.error(`Personenzahl aus Abrechnung, Dokument ${kopfId}:`, ausnahme);
  }

  // Zeigt die Abrechnung den Auszug eines Vormieters, dessen Ende vorlaeufig
  // ist, ersetzt er es (ADR 0336, Punkt 4). Wie oben: die Uebernahme steht.
  try {
    const ende = await endeAusAbrechnung(angemeldet, {
      belegId: kopfId, einheitId, zeitraum_von: eingang.zeitraum_von, zeitraum_bis: eingang.zeitraum_bis,
      nutzung_von: nutzung.nutzung_von, nutzung_bis: nutzung.nutzung_bis,
    });
    if ('ok' in ende) console.error(`Auszug aus Abrechnung, Dokument ${kopfId}: ${ende.meldung}`);
  } catch (ausnahme) {
    console.error(`Auszug aus Abrechnung, Dokument ${kopfId}:`, ausnahme);
  }

  // Das Abrechnungsjahr des Hauses aus seinen eigenen Abrechnungen (ADR 0335,
  // Punkt 1): still, mit oder ohne Karte, nie ueber einen Beginn von Hand.
  await abrechnungsjahrStillNachziehen(angemeldet, eingang.objekt_id, kopfId);
  // Die Flaeche der Wohnungen ohne Flaeche aus den eigenen Abrechnungen
  // (ADR 0356, Punkt 2): still, wo sie es darf, nie ueber eine vorhandene.
  await wohnflaechenStillNachziehen(angemeldet, eingang.objekt_id, `Beleg ${kopfId}`);

  // Eine klar gelesene neue Vorauszahlung gleich eintragen (ADR 0407, Punkt
  // 3), mit oder ohne Karte. Erst jetzt steht das Objekt am Server, vorher
  // waere sie eine Aufgabe (ADR 0325, Folgen). Wie oben: die Uebernahme steht,
  // und was nicht klar ist, bleibt offen in der Liste.
  try {
    const vz = await trageKlareAenderungEin(angemeldet, kopfId, gelesen.geprueft, eingang.objekt_id);
    if (vz !== null && !vz.ok) console.error(`Vorauszahlung aus Abrechnung, Dokument ${kopfId}: ${vz.meldung}`);
  } catch (ausnahme) {
    console.error(`Vorauszahlung aus Abrechnung, Dokument ${kopfId}:`, ausnahme);
  }

  // Die Praxis der Kostenarten, mit Karte (ADR 0293, ADR 0384 Punkt 4).
  // Zuletzt, und wie oben ohne die Uebernahme kippen zu koennen: scheitert
  // sie, steht die Abrechnung, und `praxis.fehler` sagt es.
  const praxis = angesehen
    ? await bestaetigePraxisDerUebernahme(angemeldet, kopfId, {
      objekt_id: eingang.objekt_id,
      einheit_id: einheitId,
      zeitraum_bis: eingang.zeitraum_bis,
      positionen: eingang.positionen,
      gelesen: gelesen.geprueft.kostenarten.length === eingang.positionen.length
        ? gelesen.geprueft.kostenarten.map((k) => deute(k).schluessel)
        : null,
      nichtMoeglich: gelesen.geprueft.kostenarten.length === eingang.positionen.length
        ? gelesen.geprueft.kostenarten.map((k) => deute(k).schluessel_kennung !== undefined)
        : null,
    })
    : undefined;

  return {
    ok: true, beleg_id: kopfId, eigene_abrechnung_id: abrechnungId, positionen: zeilen.length, angesehen,
    ...(praxis !== undefined ? { praxis } : {}),
  };
}

/**
 * Ein ungeprueft uebernommenes Blatt bestaetigen. ADR 0206, Punkt 6, fuer die
 * eigene Abrechnung.
 *
 * Gerufen aus `uebernimmPraxis`, wenn der Vermieter die Umlage des Hauses
 * bestaetigt (ADR 0216, Punkt 2), und aus `bestaetigeUebernahme` fuer ein
 * einzelnes Blatt. Der Kopf muss ungeprueft uebernommen sein; das prueft, wer
 * aufruft.
 *
 * Es entsteht nichts: der Haken am Blatt, und ein zweiter Feldabgleich mit
 * `angesehen` wahr. Gelesen und vorgeschlagen wie beim ersten, eingegeben ist
 * der Zeitraum, der jetzt an der Abrechnung steht.
 *
 * **Der Haken wird nur gesetzt, wo er noch fehlt**, und der zweite Abgleich
 * nur geschrieben, wenn diese Anfrage ihn gesetzt hat (Durchsicht von #509,
 * 2026-09-30). Zwei gleichzeitige Bestaetigungen ergaeben sonst zwei zweite
 * Abgleiche und zwei Vermerke. `umgestellt` sagt, ob es diese war; falsch
 * heisst, eine andere war schneller, und dann ist nichts geschrieben.
 */
export async function bestaetigeAbrechnung(
  angemeldet: Angemeldet,
  kopfId: string,
): Promise<{ ok: true; eigene_abrechnung_id: string; umgestellt: boolean } | Fehler> {
  const { client } = angemeldet;

  const gespeichert = await client.from('eigene_abrechnung')
    .select('id, objekt_id, zeitraum_von, zeitraum_bis').eq('beleg_id', kopfId).maybeSingle();
  if (gespeichert.error) return fehler('serverfehler', `Abrechnung lesen: ${gespeichert.error.message}`);
  if (!gespeichert.data) {
    return absage('zustand_unmoeglich', 'keine_uebernommenen_werte', {});
  }
  const ea = gespeichert.data as { id: string; objekt_id: string; zeitraum_von: string; zeitraum_bis: string };

  const erster = await ungesehenerAbgleich(client, kopfId, 'eigene_abrechnung');
  if (!erster.ok) return erster;

  const abgehakt = await client.from('beleg')
    .update({ vom_nutzer_geprueft: true, objekt_id: ea.objekt_id })
    .eq('id', kopfId).eq('vom_nutzer_geprueft', false)
    .select('id');
  if (abgehakt.error) {
    return fehler('serverfehler', `Dokument als geprüft vermerken: ${abgehakt.error.message}`);
  }
  if ((abgehakt.data ?? []).length === 0) return { ok: true, eigene_abrechnung_id: ea.id, umgestellt: false };

  // Ohne ersten Abgleich -- sein Ablegen war damals gescheitert -- wird gegen
  // die Lesung selbst verglichen, wie bei einer Uebernahme.
  let zeilen: Feldvergleich[] = [];
  let extraktionId = erster.extraktionId;
  const jetzt = vergleiche([
    { feld: 'zeitraum_von', gelesen: null, eingegeben: ea.zeitraum_von },
    { feld: 'zeitraum_bis', gelesen: null, eingegeben: ea.zeitraum_bis },
  ]);
  if (erster.zeilen.length) {
    zeilen = zweiterAbgleich(erster.zeilen, jetzt);
  } else {
    const gelesen = await liesGepruefte(angemeldet, kopfId);
    if ('ok' in gelesen && gelesen.ok) {
      const stellen = await fundstellen(client, kopfId, 'eigene_abrechnung', gelesen.gelesen);
      zeilen = vergleicheAbrechnung(
        { zeitraum_von: gelesen.geprueft.von, zeitraum_bis: gelesen.geprueft.bis },
        gelesen.verankerung, stellen,
        { objekt_id: ea.objekt_id, zeitraum_von: ea.zeitraum_von, zeitraum_bis: ea.zeitraum_bis, positionen: [] },
      );
      extraktionId = gelesen.extraktionId;
    }
  }
  await halteFest(angemeldet, {
    belegId: kopfId, extraktionId, bogen: 'eigene_abrechnung', zeilen, angesehen: true,
  });

  return { ok: true, eigene_abrechnung_id: ea.id, umgestellt: true };
}

// --- Die Berichtigung nach der Uebernahme ---------------------------------
//
// ADR 0240, Issue #529. Einzelne gespeicherte Werte eines uebernommenen
// Blattes, jederzeit, auch nach bestaetigter Umlage: aus diesen Betraegen
// rechnet nichts (Migration 0039, "Beleglage, nie Rechengrundlage"), und die
// Praxis haengt an Schluessel und Grundanteil. Kostenart und Schluessel
// berichtigt die Praxis und nicht dieser Weg.
//
// Seit ADR 0263 (Issue #570) auch Haus und Wohnung. Das Haus ist anders als
// die Betraege: an ihm haengt die bestaetigte Umlagepraxis, die aus diesem
// Blatt entstanden ist. Wechselt es, fallen deren Zeilen beim alten Haus weg,
// und `umlagepraxis_wegfall` (Migration 0082) haelt fest, dass sie da waren.

export type AbrechnungBerichtigungsantwort = AbrechnungBerichtigt | MaengelGefunden | Fehler;

/** Was gespeichert ist, in der Form, in der berichtigt wird. */
export type GespeichertesBlatt = {
  objekt_id: string;
  einheit_id: string | null;
  zeitraum_von: string;
  zeitraum_bis: string;
  nutzung_von?: string | null;
  nutzung_bis?: string | null;
  vorauszahlung_cent: number | null;
  saldo_cent: number | null;
  positionen: {
    kostenart_text: string;
    gesamt_cent: number | null;
    betrag_einheit_cent: number | null;
    /** Seit ADR 0309; fehlt es, ist es nicht gelesen worden und wird nicht verglichen. */
    kostenart_codes?: string[];
    schluessel?: Umlageschluessel | null;
    schluessel_text?: string | null;
    grundanteil_hundertstel?: number | null;
    von_hand?: boolean;
  }[];
};

const KOPFFELDER = ['vorauszahlung_cent', 'saldo_cent'] as const;
const POSITIONSFELDER = ['gesamt_cent', 'betrag_einheit_cent'] as const;
const KENNUNG = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Was eine Berichtigung am Kopf schreibt. */
type Kopfberichtigung = Partial<Pick<
  GespeichertesBlatt,
  'objekt_id' | 'einheit_id' | 'zeitraum_von' | 'zeitraum_bis' | 'nutzung_von' | 'nutzung_bis'
  | 'vorauszahlung_cent' | 'saldo_cent'
>>;

/**
 * Ob eine Berichtigung das Objekt leert und daneben noch etwas berichtigen
 * will. Rein. ADR 0391: mit dem Archiv faellt alles Gespeicherte weg.
 */
export function archivMitAngaben(eingang: AbrechnungBerichtigung): boolean {
  if (!('objekt_id' in eingang) || eingang.objekt_id !== null) return false;
  return Object.entries(eingang)
    .some(([k, w]) => k !== 'objekt_id' && k !== 'objekt_trotz_anschrift' && w !== undefined);
}

/** Das Haus, das nach der Berichtigung gilt: das genannte, sonst das gespeicherte. */
function zielobjekt(bisher: GespeichertesBlatt, eingang: AbrechnungBerichtigung): string {
  // `null` legt ins Archiv (ADR 0391) und kommt hier nicht an; ein Wert, der
  // keine Zeichenkette ist, laesst das gespeicherte Objekt stehen.
  return typeof eingang.objekt_id === 'string' && eingang.objekt_id.trim() !== ''
    ? eingang.objekt_id : bisher.objekt_id;
}

/** Der Name eines Positionsfeldes im Feldabgleich. */
export function positionsfeld(text: string, feld: (typeof POSITIONSFELDER)[number] | 'kostenart_codes' | 'schluessel'): string {
  return `position.${text}.${feld}`;
}

/**
 * Was an einer Berichtigung nicht stimmt, gemessen am gespeicherten Blatt.
 * Rein, alle Maengel auf einmal, wie `abrechnungsmaengel`.
 *
 * Der Zeitraum wird nach dem Zusammenlegen geprueft: wer nur das Ende
 * berichtigt, muss es mit dem gespeicherten Anfang vertragen.
 *
 * Haus und Wohnung nach ADR 0263, Punkt 2. `wohnungen` nennt zu der Wohnung,
 * die die Anfrage nennt, ihr Haus, so wie es unter den Zugriffsregeln des
 * Vermieters zu finden war; fehlt sie dort, gibt es sie fuer ihn nicht. Ob
 * es das Haus gibt, prueft der Aufrufer (`pruefeObjekt`), wie beim Zuordnen.
 */
export function berichtigungsmaengel(
  bisher: GespeichertesBlatt,
  eingang: AbrechnungBerichtigung,
  wohnungen: ReadonlyMap<string, string> = new Map(),
): string[] {
  const gefunden: string[] = [];

  // Haus und Wohnung zuerst: sie sind die Zuordnung, an der alles haengt.
  if ('objekt_id' in eingang) {
    const wert: unknown = eingang.objekt_id;
    if (wert === null) {
      // Seit ADR 0391 legt `null` die Abrechnung ins Archiv (#942); bis zum
      // 2026-10-16 hiess es hier „Das Objekt lässt sich nicht leeren“. Ob
      // daneben noch etwas berichtigt werden sollte, prueft
      // `berichtigeAbrechnung` vorher und sagt es mit einer Kennung.
      return gefunden;
    } else if (typeof wert !== 'string' || wert.trim() === '') {
      gefunden.push('Das Objekt hat nicht die erwartete Form.');
    }
  }
  let einheitLesbar = true;
  if ('einheit_id' in eingang) {
    const wert: unknown = eingang.einheit_id;
    if (wert !== null && (typeof wert !== 'string' || wert.trim() === '')) {
      gefunden.push('Die Einheit hat nicht die erwartete Form.');
      einheitLesbar = false;
    }
  }
  const objekt = zielobjekt(bisher, eingang);
  const wechselt = objekt !== bisher.objekt_id;
  // Wechselt das Haus, wird die Wohnung mitgenannt (Punkt 2). Eine Abrechnung,
  // die einer Wohnung galt, gilt am neuen Haus wieder einer; nur eine, die
  // keiner galt, darf ohne bleiben.
  if (wechselt && bisher.einheit_id !== null && (eingang.einheit_id ?? null) === null) {
    gefunden.push('Mit dem Objekt wechselt auch die Einheit: wählen Sie die Einheit im neuen Objekt.');
  }
  if (einheitLesbar && typeof eingang.einheit_id === 'string') {
    const haus = wohnungen.get(eingang.einheit_id);
    if (haus === undefined) {
      gefunden.push('Diese Einheit gibt es nicht.');
    } else if (haus !== objekt) {
      gefunden.push('Die Einheit gehört nicht zu diesem Objekt.');
    }
  }

  for (const feld of ['zeitraum_von', 'zeitraum_bis'] as const) {
    if (!(feld in eingang)) continue;
    const wert: unknown = eingang[feld];
    if (wert === null) {
      gefunden.push('Der Abrechnungszeitraum lässt sich nicht leeren, nur berichtigen.');
    } else if (typeof wert !== 'string' || !DATUM.test(wert)) {
      gefunden.push('Der Abrechnungszeitraum ist kein Zeitraum.');
    }
  }
  const von = typeof eingang.zeitraum_von === 'string' ? eingang.zeitraum_von : bisher.zeitraum_von;
  const bis = typeof eingang.zeitraum_bis === 'string' ? eingang.zeitraum_bis : bisher.zeitraum_bis;
  if (gefunden.length === 0 && bis < von) {
    gefunden.push('Das Ende des Abrechnungszeitraums liegt vor seinem Anfang.');
  }
  // Der Nutzungszeitraum nach dem Zusammenlegen, wie der Abrechnungszeitraum:
  // wer nur den Abrechnungszeitraum berichtigt, muss ihn mit dem gespeicherten
  // Nutzungszeitraum vertragen (ADR 0272).
  if (('nutzung_von' in eingang) !== ('nutzung_bis' in eingang)) {
    gefunden.push('Der Nutzungszeitraum wird mit Anfang und Ende berichtigt.');
  } else if (gefunden.length === 0) {
    const nimmt = 'nutzung_von' in eingang;
    gefunden.push(...nutzungsmaengel(
      nimmt ? eingang.nutzung_von : (bisher.nutzung_von ?? null),
      nimmt ? eingang.nutzung_bis : (bisher.nutzung_bis ?? null),
      von, bis,
    ));
  }

  const beschriftung = {
    vorauszahlung_cent: 'Die Vorauszahlung',
    saldo_cent: 'Die Nachzahlung oder das Guthaben',
  } as const;
  for (const feld of KOPFFELDER) {
    const wert: unknown = eingang[feld];
    if (wert != null && !Number.isSafeInteger(wert)) {
      gefunden.push(`${beschriftung[feld]} ist kein Betrag in Euro.`);
    }
  }

  if (eingang.positionen !== undefined) {
    const zeilen: unknown = eingang.positionen;
    if (!Array.isArray(zeilen)) {
      gefunden.push('Die Kostenarten haben nicht die erwartete Form, eine Liste.');
      return gefunden;
    }
    const bekannt = new Set(bisher.positionen.map((p) => p.kostenart_text));
    const genannt = new Set<string>();
    (zeilen as Positionsberichtigung[]).forEach((p, i) => {
      const nr = `Zeile ${i + 1}`;
      if (typeof p?.kostenart_text !== 'string' || !bekannt.has(p.kostenart_text)) {
        gefunden.push(`${nr}: "${String(p?.kostenart_text ?? '')}" steht nicht auf dieser Abrechnung.`);
        return;
      }
      if (genannt.has(p.kostenart_text)) {
        gefunden.push(`${nr}: "${p.kostenart_text}" ist zweimal genannt.`);
      }
      genannt.add(p.kostenart_text);
      for (const [feld, text] of [
        ['gesamt_cent', 'der Gesamtbetrag'],
        ['betrag_einheit_cent', 'der Betrag dieser Einheit'],
      ] as const) {
        const wert: unknown = p[feld];
        if (wert != null && !Number.isSafeInteger(wert)) {
          gefunden.push(`${nr}: ${text} ist kein Betrag in Euro.`);
        }
      }
      if ('kostenart_codes' in p) gefunden.push(...kostenartmaengel(nr, p.kostenart_codes, true));
      if ('schluessel' in p) gefunden.push(...schluesselmaengel(nr, p.schluessel, true));
    });
  }

  // Nachgetragene und entfernte Zeilen (ADR 0309, Punkt 3).
  const bekannteTexte = new Set(bisher.positionen.map((p) => p.kostenart_text.trim().toLowerCase()));
  if (eingang.neue_positionen !== undefined) {
    const neu: unknown = eingang.neue_positionen;
    if (!Array.isArray(neu)) {
      gefunden.push('Die nachgetragenen Zeilen haben nicht die erwartete Form, eine Liste.');
    } else {
      const genannt = new Set<string>();
      (neu as NachgetrageneZeile[]).forEach((z, i) => {
        const nr = `Nachgetragene Zeile ${i + 1}`;
        const text = typeof z?.kostenart_text === 'string' ? z.kostenart_text.trim() : '';
        if (text === '') {
          gefunden.push(`${nr}: die Bezeichnung fehlt.`);
        } else if (text.length > ZEILENTEXT_HOECHSTLAENGE) {
          gefunden.push(`${nr}: die Bezeichnung ist länger als ${ZEILENTEXT_HOECHSTLAENGE} Zeichen.`);
        } else if (bekannteTexte.has(text.toLowerCase())) {
          gefunden.push(`${nr}: „${text}“ steht schon auf dieser Abrechnung.`);
        } else if (genannt.has(text.toLowerCase())) {
          gefunden.push(`${nr}: „${text}“ ist zweimal genannt.`);
        }
        genannt.add(text.toLowerCase());
        let betraege = 0;
        for (const [feld, wort] of [
          ['gesamt_cent', 'der Gesamtbetrag'],
          ['betrag_einheit_cent', 'der Betrag dieser Einheit'],
        ] as const) {
          const wert: unknown = z?.[feld];
          if (wert == null) continue;
          if (!Number.isSafeInteger(wert)) gefunden.push(`${nr}: ${wort} ist kein Betrag in Euro.`);
          else betraege += 1;
        }
        if (betraege === 0) gefunden.push(`${nr}: es fehlt ein Betrag, der des ganzen Objekts oder der dieser Einheit.`);
        gefunden.push(...kostenartmaengel(nr, z?.kostenart_codes, false));
        gefunden.push(...schluesselmaengel(nr, z?.schluessel, false));
      });
    }
  }
  if (eingang.entfernte_positionen !== undefined) {
    const weg: unknown = eingang.entfernte_positionen;
    if (!Array.isArray(weg)) {
      gefunden.push('Die entfernten Zeilen haben nicht die erwartete Form, eine Liste.');
    } else {
      const berichtigt = new Set(Array.isArray(eingang.positionen) ? eingang.positionen.map((p) => p?.kostenart_text) : []);
      for (const text of weg as unknown[]) {
        const zeile = bisher.positionen.find((p) => p.kostenart_text === text);
        if (!zeile) gefunden.push(`"${String(text)}" steht nicht auf dieser Abrechnung.`);
        else if (zeile.von_hand !== true) gefunden.push(`„${zeile.kostenart_text}“ steht auf der Abrechnung und lässt sich nicht entfernen.`);
        else if (berichtigt.has(zeile.kostenart_text)) {
          gefunden.push(`„${zeile.kostenart_text}“ wird entfernt und zugleich berichtigt; beides zugleich geht nicht.`);
        }
      }
    }
  }

  return gefunden;
}

/** Wie lang die Bezeichnung einer nachgetragenen Zeile hoechstens sein darf. */
const ZEILENTEXT_HOECHSTLAENGE = 200;

/** Die Kostenarten einer Zeile: eine Liste aus dem Katalog, jede einmal; leer nur, wo `leerErlaubt`. Rein. */
function kostenartmaengel(nr: string, codes: unknown, leerErlaubt: boolean): string[] {
  if (!Array.isArray(codes) || codes.some((c) => typeof c !== 'string')) {
    return [`${nr}: die Kostenarten haben nicht die erwartete Form, eine Liste.`];
  }
  if (codes.length === 0) return leerErlaubt ? [] : [`${nr}: es fehlt die Kostenart.`];
  const fehler: string[] = [];
  for (const c of codes as string[]) {
    if (katalogeintrag(c) === undefined) fehler.push(`${nr}: "${c}" gibt es im Kostenartkatalog nicht.`);
  }
  if (new Set(codes).size !== codes.length) fehler.push(`${nr}: eine Kostenart ist zweimal genannt.`);
  return fehler;
}

/** Der Schluessel einer Zeile: einer aus `UMLAGESCHLUESSEL`; `null` nur, wo `leerErlaubt`. Rein. */
function schluesselmaengel(nr: string, schluessel: unknown, leerErlaubt: boolean): string[] {
  if (schluessel === null || schluessel === undefined) return leerErlaubt ? [] : [`${nr}: es fehlt der Schlüssel.`];
  return (UMLAGESCHLUESSEL as readonly unknown[]).includes(schluessel) ? [] : [`${nr}: "${String(schluessel)}" ist kein Schlüssel.`];
}

/**
 * Was sich aendert, und die Zeilen fuer den Feldabgleich. Rein.
 *
 * Nur geaenderte Felder (ADR 0240, Punkt 4): ein Feld, das die Anfrage mit
 * dem gespeicherten Wert nennt, ist nicht berichtigt und bekommt keine Zeile.
 * Vorgeschlagen ist der gespeicherte Wert, eingegeben der neue, gelesen der
 * Wert der ersten Lesung, soweit ein Abgleich ihn kennt.
 *
 * Haus und Wohnung wie jedes andere Feld (ADR 0263, Punkt 8), unter
 * `objekt_id` und `einheit_id` mit den Kennungen als Wert. Die erste Lesung
 * kennt beide nicht: das Haus waehlt der Vermieter, gelesen wird die Anschrift.
 *
 * Erwartet eine Berichtigung ohne Maengel.
 */
export function berichtigung(
  bisher: GespeichertesBlatt,
  eingang: AbrechnungBerichtigung,
  ersteLesung: ReadonlyMap<string, Pick<Feldvergleich, 'gelesen' | 'sicherheit' | 'verankert' | 'fundstelle'>>,
): {
  kopf: Kopfberichtigung;
  positionen: { kostenart_text: string; werte: Partial<Record<(typeof POSITIONSFELDER)[number], number | null>> }[];
  zeilen: Feldvergleich[];
} & Zeilenberichtigung {
  const eingaenge: Parameters<typeof vergleiche>[0][number][] = [];
  const kopf: Kopfberichtigung = {};

  const merke = (feld: string, alt: unknown, neu: unknown) => {
    const erste = ersteLesung.get(feld);
    eingaenge.push({
      feld,
      gelesen: erste?.gelesen ?? null,
      vorgeschlagen: alt,
      eingegeben: neu,
      sicherheit: erste?.sicherheit ?? null,
      verankert: erste?.verankert ?? false,
      fundstelle: erste?.fundstelle ?? null,
    });
  };

  const objekt = zielobjekt(bisher, eingang);
  if (objekt !== bisher.objekt_id) {
    kopf.objekt_id = objekt;
    merke('objekt_id', bisher.objekt_id, objekt);
  }
  if ('einheit_id' in eingang) {
    const neu = eingang.einheit_id ?? null;
    if (neu !== bisher.einheit_id) {
      kopf.einheit_id = neu;
      merke('einheit_id', bisher.einheit_id, neu);
    }
  }

  for (const feld of ['zeitraum_von', 'zeitraum_bis'] as const) {
    const neu = eingang[feld];
    if (typeof neu === 'string' && neu !== bisher[feld]) {
      kopf[feld] = neu;
      merke(feld, bisher[feld], neu);
    }
  }
  for (const feld of ['nutzung_von', 'nutzung_bis'] as const) {
    if (!(feld in eingang)) continue;
    const neu = eingang[feld] ?? null;
    if (neu !== (bisher[feld] ?? null)) {
      kopf[feld] = neu;
      merke(feld, bisher[feld] ?? null, neu);
    }
  }
  for (const feld of KOPFFELDER) {
    if (!(feld in eingang)) continue;
    const neu = eingang[feld] ?? null;
    if (neu !== bisher[feld]) {
      kopf[feld] = neu;
      merke(feld, bisher[feld], neu);
    }
  }

  const positionen: { kostenart_text: string; werte: Partial<Record<(typeof POSITIONSFELDER)[number], number | null>> }[] = [];
  for (const p of eingang.positionen ?? []) {
    const alt = bisher.positionen.find((b) => b.kostenart_text === p.kostenart_text);
    if (!alt) continue;
    const werte: Partial<Record<(typeof POSITIONSFELDER)[number], number | null>> = {};
    for (const feld of POSITIONSFELDER) {
      if (!(feld in p)) continue;
      const neu = p[feld] ?? null;
      if (neu !== alt[feld]) {
        werte[feld] = neu;
        merke(positionsfeld(p.kostenart_text, feld), alt[feld], neu);
      }
    }
    if (Object.keys(werte).length) positionen.push({ kostenart_text: p.kostenart_text, werte });
  }

  // Kostenart und Schluessel, nachgetragene und entfernte Zeilen (ADR 0309).
  const zb = zeilenberichtigung(bisher, eingang);
  for (const z of zb.zuordnungen) {
    const alt = bisher.positionen.find((b) => b.kostenart_text === z.kostenart_text)!;
    merke(positionsfeld(z.kostenart_text, 'kostenart_codes'), codesText(alt.kostenart_codes ?? []), codesText(z.codes));
  }
  for (const z of zb.schluessel) {
    const alt = bisher.positionen.find((b) => b.kostenart_text === z.kostenart_text)!;
    merke(positionsfeld(z.kostenart_text, 'schluessel'), alt.schluessel ?? null, z.schluessel);
  }
  for (const n of zb.neu) {
    for (const feld of POSITIONSFELDER) {
      if (n[feld] != null) merke(positionsfeld(n.kostenart_text, feld), null, n[feld]);
    }
    merke(positionsfeld(n.kostenart_text, 'kostenart_codes'), null, codesText(n.kostenart_codes));
    merke(positionsfeld(n.kostenart_text, 'schluessel'), null, n.schluessel);
  }
  for (const text of zb.entfernt) {
    const alt = bisher.positionen.find((b) => b.kostenart_text === text)!;
    for (const feld of POSITIONSFELDER) if (alt[feld] != null) merke(positionsfeld(text, feld), alt[feld], null);
    if ((alt.kostenart_codes ?? []).length) merke(positionsfeld(text, 'kostenart_codes'), codesText(alt.kostenart_codes!), null);
    if (alt.schluessel != null) merke(positionsfeld(text, 'schluessel'), alt.schluessel, null);
  }

  return { kopf, positionen, zeilen: vergleiche(eingaenge), ...zb };
}

/** Die Kostenarten einer Zeile im Feldabgleich: sortiert, mit Komma. Leer heisst null. */
function codesText(codes: readonly string[]): string | null {
  return codes.length ? [...codes].sort().join(',') : null;
}

/** Was eine Berichtigung an den Zeilen aendert, ausser den Betraegen. ADR 0309. */
export type Zeilenberichtigung = {
  /** Zeilen, deren Kostenarten sich aendern, mit den neuen. */
  zuordnungen: { kostenart_text: string; codes: string[] }[];
  /** Zeilen, deren Schluessel sich aendert, mit dem neuen. */
  schluessel: { kostenart_text: string; schluessel: Umlageschluessel | null }[];
  /** Nachgetragene Zeilen, mit getrimmtem Text. */
  neu: NachgetrageneZeile[];
  /** Die Texte der entfernten Zeilen. */
  entfernt: string[];
  /**
   * Die Zeilen, deren Kostenart und Schluessel jetzt fuer die Praxis gelten:
   * jede berichtigte Zeile, die danach Kostenart und Schluessel oder einen
   * ableitbaren Schluessel traegt, und jede nachgetragene.
   */
  fuerPraxis: {
    kostenart_text: string; codes: string[]; schluessel: Umlageschluessel | null; schluessel_text: string | null;
    grundanteil_hundertstel?: number | null;
  }[];
  /** Kostenarten, die eine Zeile verloren hat oder die mit einer entfernten gingen. */
  verloren: string[];
};

/**
 * Was eine Berichtigung an Kostenart, Schluessel und Zeilen aendert. Rein.
 * ADR 0309. Nur geaenderte Werte; erwartet eine Berichtigung ohne Maengel.
 */
export function zeilenberichtigung(bisher: GespeichertesBlatt, eingang: AbrechnungBerichtigung): Zeilenberichtigung {
  const zuordnungen: Zeilenberichtigung['zuordnungen'] = [];
  const schluessel: Zeilenberichtigung['schluessel'] = [];
  const fuerPraxis: Zeilenberichtigung['fuerPraxis'] = [];
  const verloren = new Set<string>();
  const gleich = (a: readonly string[], b: readonly string[]) =>
    a.length === b.length && [...a].sort().every((c, i) => c === [...b].sort()[i]);

  for (const p of eingang.positionen ?? []) {
    const alt = bisher.positionen.find((b) => b.kostenart_text === p.kostenart_text);
    if (!alt) continue;
    const altCodes = alt.kostenart_codes ?? [];
    const neueCodes = 'kostenart_codes' in p && Array.isArray(p.kostenart_codes) ? [...p.kostenart_codes] : altCodes;
    const altSchluessel = alt.schluessel ?? null;
    const neuerSchluessel = 'schluessel' in p ? p.schluessel ?? null : altSchluessel;
    const codesAnders = !gleich(altCodes, neueCodes);
    const schluesselAnders = neuerSchluessel !== altSchluessel;
    if (codesAnders) zuordnungen.push({ kostenart_text: p.kostenart_text, codes: neueCodes });
    if (schluesselAnders) schluessel.push({ kostenart_text: p.kostenart_text, schluessel: neuerSchluessel });
    for (const c of altCodes) if (!neueCodes.includes(c)) verloren.add(c);
    if ((codesAnders || schluesselAnders) && neueCodes.length > 0) {
      fuerPraxis.push({
        kostenart_text: p.kostenart_text, codes: neueCodes, schluessel: neuerSchluessel, schluessel_text: alt.schluessel_text ?? null,
        // Der Grundanteil der Zeile geht mit, wie auf der Karte; sonst setzte
        // das Upsert der Praxis ihn auf null (Durchsicht 1).
        grundanteil_hundertstel: alt.grundanteil_hundertstel ?? null,
      });
    }
  }

  const neu = (eingang.neue_positionen ?? []).map((z) => ({ ...z, kostenart_text: z.kostenart_text.trim() }));
  for (const z of neu) {
    fuerPraxis.push({ kostenart_text: z.kostenart_text, codes: [...z.kostenart_codes], schluessel: z.schluessel, schluessel_text: null });
  }
  const entfernt = [...new Set(eingang.entfernte_positionen ?? [])];
  for (const text of entfernt) {
    for (const c of bisher.positionen.find((b) => b.kostenart_text === text)?.kostenart_codes ?? []) verloren.add(c);
  }
  // Was eine andere Zeile weiter traegt, ist nicht verloren.
  const bleiben = new Set<string>();
  for (const b of bisher.positionen) {
    if (entfernt.includes(b.kostenart_text)) continue;
    const z = zuordnungen.find((x) => x.kostenart_text === b.kostenart_text);
    for (const c of z ? z.codes : b.kostenart_codes ?? []) bleiben.add(c);
  }
  for (const z of neu) for (const c of z.kostenart_codes) bleiben.add(c);
  return {
    zuordnungen, schluessel, neu, entfernt, fuerPraxis,
    verloren: [...verloren].filter((c) => !bleiben.has(c)).sort(),
  };
}

/**
 * Einzelne gespeicherte Werte eines uebernommenen Blattes berichtigen.
 * ADR 0240.
 *
 * **Bestaetigt nichts** (Punkt 3): `vom_nutzer_geprueft` und
 * `automatisch_uebernommen_am` bleiben, wie sie sind. Der Feldabgleich steht
 * mit `angesehen` wahr da -- der Vermieter hat diese eine Zahl gesehen und
 * geaendert, sonst nichts.
 *
 * Erst die Positionen, dann der Kopf: faellt der Kopf an der Bedingung
 * `ea_je_wohnung_und_nutzung_einmal` (Migration 0086), sind die Positionen
 * schon geschrieben. Deshalb wird die Kollision vorher nachgesehen und nicht der Datenbank
 * ueberlassen. Zwei gleichzeitige Berichtigungen desselben Blattes
 * ueberschreiben einander feldweise; jede steht im Abgleich.
 *
 * **Wechselt das Haus** (ADR 0263), kommen zwischen Positionen und Kopf zwei
 * Schritte: die Dateien ziehen mit allen Seiten um (Punkt 3), und beim alten
 * Haus fallen die Zeilen der Umlagepraxis weg, deren Quelle dieses Blatt ist,
 * nachdem jede in `umlagepraxis_wegfall` festgehalten ist (Punkte 4 und 5).
 * Der Kopf zuletzt, weil er sagt, welches Haus gilt: scheitert vorher ein
 * Schritt, steht er noch beim alten, und ein zweiter Versuch findet denselben
 * Wechsel und holt nach, was fehlt. Beim neuen Haus entsteht nichts (Punkt 6).
 */
export async function berichtigeAbrechnung(
  angemeldet: Angemeldet,
  belegId: string,
  eingang: AbrechnungBerichtigung,
): Promise<AbrechnungBerichtigungsantwort> {
  const { client } = angemeldet;

  const kopfbeleg = await client.from('beleg')
    .select('id, teil_von, vom_nutzer_geprueft, automatisch_uebernommen_am').eq('id', belegId).maybeSingle();
  if (kopfbeleg.error) return fehler('serverfehler', `Beleg lesen: ${kopfbeleg.error.message}`);
  if (!kopfbeleg.data) return absage('beleg_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'dokument' });
  const b = kopfbeleg.data as Record<string, unknown>;
  // Uebernommen wird am Kopf (ADR 0088); eine Folgeseite fuehrt zu ihm.
  const kopfId = (b.teil_von as string | null) ?? String(b.id);
  let zustand = uebernahmezustand(b.vom_nutzer_geprueft === true, (b.automatisch_uebernommen_am as string | null) ?? null);
  if (kopfId !== belegId) {
    const k = await client.from('beleg')
      .select('vom_nutzer_geprueft, automatisch_uebernommen_am').eq('id', kopfId).maybeSingle();
    if (k.error) return fehler('serverfehler', `Beleg lesen: ${k.error.message}`);
    const kd = (k.data ?? {}) as Record<string, unknown>;
    zustand = uebernahmezustand(kd.vom_nutzer_geprueft === true, (kd.automatisch_uebernommen_am as string | null) ?? null);
  }

  const ea = await client.from('eigene_abrechnung')
    .select('id, objekt_id, einheit_id, zeitraum_von, zeitraum_bis, nutzung_von, nutzung_bis, vorauszahlung_cent, saldo_cent')
    .eq('beleg_id', kopfId).maybeSingle();
  if (ea.error) return fehler('serverfehler', `Abrechnung lesen: ${ea.error.message}`);
  if (!ea.data) {
    return absage('zustand_unmoeglich', 'noch_nicht_uebernommen', { gegenstand: 'abrechnung' });
  }
  const k = ea.data as Record<string, unknown>;
  // Die Zeilen mit ihren Kostenarten, Schluessel und Herkunft (ADR 0309), wie
  // der Vorschlag sie nach der Uebernahme zeigt.
  const gespeichert = await ladeGespeicherte(angemeldet, kopfId, []);
  if (gespeichert !== null && 'ok' in gespeichert) return gespeichert;
  const positionszeilen = (gespeichert?.positionen ?? []) as unknown as Record<string, unknown>[];

  const bisher: GespeichertesBlatt = {
    objekt_id: String(k.objekt_id),
    einheit_id: (k.einheit_id as string | null) ?? null,
    zeitraum_von: String(k.zeitraum_von),
    zeitraum_bis: String(k.zeitraum_bis),
    nutzung_von: (k.nutzung_von as string | null) ?? null,
    nutzung_bis: (k.nutzung_bis as string | null) ?? null,
    vorauszahlung_cent: alsZahl(k.vorauszahlung_cent),
    saldo_cent: alsZahl(k.saldo_cent),
    positionen: (gespeichert?.positionen ?? []).map((p) => ({
      kostenart_text: p.kostenart_text,
      gesamt_cent: p.gesamt_cent,
      betrag_einheit_cent: p.betrag_einheit_cent,
      kostenart_codes: p.kostenart_codes,
      schluessel: p.schluessel,
      schluessel_text: p.schluessel_text,
      grundanteil_hundertstel: p.grundanteil_hundertstel,
      von_hand: p.von_hand === true,
    })),
  };

  // Die Wohnung, die die Anfrage nennt, mit ihrem Haus -- unter den
  // Zugriffsregeln des Vermieters, also nur eine eigene. Eine Kennung, die
  // keine ist, wird nicht gefragt; sie ist dann eine, die es nicht gibt.
  const wohnungen = new Map<string, string>();
  if (typeof eingang.einheit_id === 'string' && KENNUNG.test(eingang.einheit_id)) {
    const w = await client.from('einheit').select('id, objekt_id').eq('id', eingang.einheit_id).maybeSingle();
    if (w.error) return fehler('serverfehler', `Einheit lesen: ${w.error.message}`);
    if (w.data) wohnungen.set(String(w.data.id), String(w.data.objekt_id));
  }

  // Kein Objekt und daneben weitere Angaben: die gingen mit dem Archiv
  // verloren, und das nicht still (ADR 0391).
  if (archivMitAngaben(eingang)) {
    return absage('rumpf_ungueltig', 'archiv_ohne_weitere_angaben', {}, 'objekt_id');
  }
  const maengel = berichtigungsmaengel(bisher, eingang, wohnungen);
  if (maengel.length) return alsMaengel(maengel);

  // Kein Objekt: die Abrechnung gehoert zu keinem, sie geht ins Archiv
  // (ADR 0391, #942). Bis zum 2026-10-16 wies der Server das ab.
  if ('objekt_id' in eingang && eingang.objekt_id === null) {
    const archiviert = await legeAbrechnungInsArchiv(angemeldet, kopfId);
    if (!archiviert.ok) return archiviert;
    return {
      ok: true, beleg_id: kopfId, eigene_abrechnung_id: String(k.id), geaendert: ['objekt_id'],
      uebernahme: 'nicht_uebernommen', im_archiv: true, praxis_weggefallen: archiviert.praxis_weggefallen,
    };
  }

  // Ein neues Haus muss ein eigenes sein (Punkt 1), wie beim Zuordnen.
  const objekt = zielobjekt(bisher, eingang);
  const wechselt = objekt !== bisher.objekt_id;
  if (wechselt) {
    if (!KENNUNG.test(objekt)) {
      return absage('objekt_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'objekt' }, 'objekt_id');
    }
    const gibtEs = await pruefeObjekt(angemeldet, objekt);
    if (gibtEs !== null) return gibtEs;
    // Ein Objekt, zu dem die Anschrift nicht passt, nur mit Bestaetigung
    // (ADR 0391), wie beim Uebernehmen. Gegen die juengste Lesung.
    if (eingang.objekt_trotz_anschrift !== true) {
      const lesung = await juengsteLesung(client, kopfId);
      const g = lesung !== null && !('ok' in lesung) ? lesung.vorschlag as GepruefteEigeneAbrechnung | null : null;
      if (g !== null && g.form === 'eigene_abrechnung') {
        const weicht = await anschriftWeichtAb(angemeldet, g, objekt);
        if (weicht !== null) return weicht;
      }
    }
  }

  const ersteLesung = await ersteLesungJeFeld(client, kopfId, 'eigene_abrechnung');
  if (!(ersteLesung instanceof Map)) return ersteLesung;
  const was = berichtigung(bisher, eingang, ersteLesung);

  const eaId = String(k.id);
  const anDenZeilen = was.entfernt.length + was.neu.length + was.zuordnungen.length + was.schluessel.length;
  if (was.zeilen.length === 0 && anDenZeilen === 0) {
    return { ok: true, beleg_id: kopfId, eigene_abrechnung_id: eaId, geaendert: [], uebernahme: zustand };
  }
  // Die Kostenarten vor dem ersten Schreiben nachschlagen: ein Code, den die
  // Datenbank nicht kennt, soll nichts halb geschrieben zuruecklassen
  // (Durchsicht 1).
  const kennung = await kostenartKennungen(angemeldet, was);
  if (!(kennung instanceof Map)) return kennung;

  // Die Kollision vorher, siehe oben. Dasselbe Haus und dieselbe Wohnung --
  // auch "keine gewaehlt" --, derselbe Zeitraum, ein anderes Blatt, und die
  // Nutzungszeitraeume ueberschneiden sich (ADR 0272). Am neuen Haus genauso
  // wie bei einem neuen Zeitraum (ADR 0263, Punkt 9).
  const neueEinheit = was.kopf.einheit_id !== undefined ? was.kopf.einheit_id : bisher.einheit_id;
  if (
    was.kopf.zeitraum_von !== undefined || was.kopf.zeitraum_bis !== undefined
    || was.kopf.objekt_id !== undefined || was.kopf.einheit_id !== undefined
    || was.kopf.nutzung_von !== undefined || was.kopf.nutzung_bis !== undefined
  ) {
    const vorhanden = await imWeg(angemeldet, {
      objekt_id: objekt,
      einheit_id: neueEinheit ?? null,
      zeitraum_von: was.kopf.zeitraum_von ?? bisher.zeitraum_von,
      zeitraum_bis: was.kopf.zeitraum_bis ?? bisher.zeitraum_bis,
      nutzung_von: was.kopf.nutzung_von !== undefined ? was.kopf.nutzung_von : (bisher.nutzung_von ?? null),
      nutzung_bis: was.kopf.nutzung_bis !== undefined ? was.kopf.nutzung_bis : (bisher.nutzung_bis ?? null),
    }, eaId, true);
    if (vorhanden !== null && 'ok' in vorhanden) return vorhanden;
    if (vorhanden !== null) return fehler('ueberschneidung', abrechnungSchonDa(vorhanden));
  }

  for (const p of was.positionen) {
    const id = positionszeilen.find((z) => z.kostenart_text === p.kostenart_text)!.id as string;
    const geschrieben = await client.from('eigene_abrechnung_position').update(p.werte).eq('id', id);
    if (geschrieben.error) {
      return fehler('serverfehler', `Kostenart berichtigen: ${geschrieben.error.message}`);
    }
  }
  const zeilenGeschrieben = await schreibeZeilen(angemeldet, String(k.id), positionszeilen, was, kennung);
  if (zeilenGeschrieben !== null) return zeilenGeschrieben;

  let praxisWeggefallen: number | undefined;
  if (wechselt) {
    const umgezogen = await setzeObjektDesDokuments(angemeldet, kopfId, objekt);
    if (umgezogen !== null) return umgezogen;
    const weg = await lassePraxisWegfallen(angemeldet, bisher.objekt_id, objekt, kopfId);
    if (typeof weg !== 'number') return weg;
    praxisWeggefallen = weg;
  }

  if (Object.keys(was.kopf).length) {
    const geschrieben = await client.from('eigene_abrechnung').update(was.kopf).eq('id', eaId);
    if (geschrieben.error) {
      return fehler('serverfehler', `Abrechnung berichtigen: ${geschrieben.error.message}`);
    }
  }

  // Juengste Lesung fuer die Kennung am Abgleich: gegen sie stand das Blatt.
  const lesung = await juengsteLesung(client, kopfId);
  await halteFest(angemeldet, {
    belegId: kopfId,
    extraktionId: lesung && !('ok' in lesung) ? lesung.id : null,
    bogen: 'eigene_abrechnung',
    zeilen: was.zeilen,
    angesehen: true,
  });

  // Ein berichtigter Zeitraum oder ein anderes Haus kann das Abrechnungsjahr
  // aendern, am neuen Haus und am bisherigen (ADR 0335, Punkt 1).
  if (was.kopf.zeitraum_von !== undefined || was.kopf.zeitraum_bis !== undefined || wechselt) {
    await abrechnungsjahrStillNachziehen(angemeldet, objekt, kopfId);
    if (wechselt) await abrechnungsjahrStillNachziehen(angemeldet, bisher.objekt_id, kopfId);
  }
  // Die Flaeche aus der Abrechnung (ADR 0356, Punkt 2), nach jeder
  // Berichtigung: Wohnung, Zeitraum oder Flaeche koennen sich geaendert haben.
  // Am bisherigen Haus nicht: dort kommt durch den Wechsel nichts dazu.
  await wohnflaechenStillNachziehen(angemeldet, objekt, `Beleg ${kopfId}`);

  // Die Praxis der Kostenarten, die der Vermieter eben gewaehlt hat
  // (ADR 0309, Punkt 4), am Objekt und im Jahr, die nach der Berichtigung
  // gelten. Scheitert sie, steht die Berichtigung der Zeilen trotzdem.
  const zeilenBerichtigt = was.fuerPraxis.length > 0 || was.verloren.length > 0 || was.entfernt.length > 0;
  const praxis = zeilenBerichtigt
    ? await bestaetigePraxisDerZeilen(angemeldet, kopfId, {
      objekt_id: objekt, ea_id: eaId, einheit_id: neueEinheit ?? null,
      zeitraum_bis: was.kopf.zeitraum_bis ?? bisher.zeitraum_bis,
    }, was)
    : undefined;

  // Die Rechenprobe ueber alle Zeilen danach (ADR 0309, Punkt 6), wenn sich an
  // einem Betrag, einer Zeile, der Vorauszahlung oder dem Ergebnis etwas
  // geaendert hat.
  const betraegeBerichtigt = was.positionen.length > 0 || was.neu.length > 0 || was.entfernt.length > 0
    || was.kopf.vorauszahlung_cent !== undefined || was.kopf.saldo_cent !== undefined;
  let rechenprobe: boolean | null | undefined;
  if (betraegeBerichtigt) {
    const danach = await client.from('eigene_abrechnung_position').select('betrag_einheit_cent').eq('eigene_abrechnung_id', eaId);
    rechenprobe = danach.error ? null : rechenprobeDerZeilen(
      (danach.data as { betrag_einheit_cent: unknown }[]).map((z) => alsZahl(z.betrag_einheit_cent)),
      was.kopf.vorauszahlung_cent !== undefined ? was.kopf.vorauszahlung_cent : bisher.vorauszahlung_cent,
      was.kopf.saldo_cent !== undefined ? was.kopf.saldo_cent : bisher.saldo_cent,
    );
  }

  return {
    ok: true,
    beleg_id: kopfId,
    eigene_abrechnung_id: eaId,
    geaendert: was.zeilen.map((z) => z.feld),
    uebernahme: zustand,
    ...(praxisWeggefallen !== undefined ? { praxis_weggefallen: praxisWeggefallen } : {}),
    ...(praxis !== undefined ? { praxis } : {}),
    ...(rechenprobe !== undefined ? { rechenprobe } : {}),
  };
}

// --- Ins Archiv: die Abrechnung gehoert zu keinem Objekt (ADR 0391) ---------
//
// Issue #942. Eine Abrechnung eines fremden Hauses bekommt keine
// Abrechnungszeile: `eigene_abrechnung.objekt_id` bleibt Pflicht, und es gibt
// keine Migration (Lasse, 2026-10-16). Sie liegt stattdessen im Archiv, mit
// einem Vermerk am Kopf (`ARCHIVSCHLUESSEL` in `beleg.hinweis_antworten`).
//
// **Nie von selbst.** Ins Archiv kommt sie nur auf eine Antwort des
// Vermieters: „gehört zu keinem meiner Objekte“ auf der Pruefseite, die
// Berichtigung „kein Objekt“, oder -- aus der Absenderfrage (ADR 0389) -- ein
// Absender, den er als fremd kennt. Alle drei rufen `legeAbrechnungInsArchiv`.

/**
 * Legt eine eigene Abrechnung ins Archiv, weil sie zu keinem Objekt des
 * Vermieters gehoert. ADR 0391, Issue #942.
 *
 * Gleich ob uebernommen oder nicht, danach gilt:
 * - kein Objekt am Dokument, und die Dateien aller Seiten liegen wieder im
 *   Eingang (`setzeObjektDesDokuments` mit null);
 * - keine Abrechnungszeile (`eigene_abrechnung` faellt, ihre Zeilen mit);
 * - keine Umlagepraxis aus ihr: was beim bisherigen Objekt aus ihr bestaetigt
 *   war, faellt weg und steht in `umlagepraxis_wegfall`, wie beim Wechsel des
 *   Objekts (ADR 0263, Punkte 4 und 5), mit leerem neuen Objekt;
 * - weder Haken noch Vermerk der Uebernahme (sie ist nicht uebernommen);
 * - der Vermerk am Kopf, mit dem Grund (`antwort`).
 *
 * **Jeder Schritt laesst sich wiederholen**, und die Reihenfolge ist so
 * gewaehlt, dass jeder Zwischenstand bei einem Abbruch eine offene Abrechnung
 * ist: erst die Praxis, dann Haken und Vermerk der Uebernahme zurueck, dann die
 * Zeile, dann Objekt und Dateien, zuletzt der Vermerk im Archiv. Ein zweiter
 * Aufruf findet, was fehlt, und holt es nach. Seine Antwort zaehlt den Wegfall
 * eines abgebrochenen ersten mit (`praxis_weggefallen`, `war_uebernommen`);
 * `schon_im_archiv` sagt, ob der Vermerk schon stand.
 *
 * Was eine frueher uebernommene Abrechnung still nachgezogen hat --
 * Personenzahl (ADR 0338), Flaeche der Einheit (ADR 0356), ein Auszug
 * (ADR 0336), eine bestaetigte Vorauszahlung (ADR 0325) --, bleibt stehen:
 * ob das zurueckgenommen werden soll, hat niemand entschieden.
 *
 * Nicht zu verwechseln mit dem Archiv der Mieterhoehungsschreiben: dort ordnet
 * auch die Software ein (ADR 0227). Hier nie.
 */
export async function legeAbrechnungInsArchiv(
  angemeldet: Angemeldet,
  belegId: string,
  antwort: Archivantwort = 'kein_objekt',
): Promise<AbrechnungArchiviert | Fehler> {
  const { client } = angemeldet;
  const spalten = 'id, teil_von, geltende_art, objekt_id, vom_nutzer_geprueft, automatisch_uebernommen_am, hinweis_antworten';
  type Kopf = {
    id: string; teil_von: string | null; geltende_art: string | null; objekt_id: string | null;
    vom_nutzer_geprueft: boolean; automatisch_uebernommen_am: string | null; hinweis_antworten: unknown;
  };
  const zeile = await client.from('beleg').select(spalten).eq('id', belegId).maybeSingle();
  if (zeile.error) return fehler('serverfehler', `Beleg nachschlagen: ${zeile.error.message}`);
  if (!zeile.data) return absage('beleg_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'dokument' });
  let kopf = zeile.data as unknown as Kopf;
  // Ins Archiv geht das ganze Dokument, also sein Kopf (ADR 0088).
  if (kopf.teil_von !== null) {
    const k = await client.from('beleg').select(spalten).eq('id', kopf.teil_von).maybeSingle();
    if (k.error) return fehler('serverfehler', `Beleg nachschlagen: ${k.error.message}`);
    if (!k.data) return absage('beleg_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'dokument' });
    kopf = k.data as unknown as Kopf;
  }
  const kopfId = kopf.id;
  if (kopf.geltende_art !== 'eigene_abrechnung') {
    return absage('falsche_art', 'nicht_als_abrechnung_eingeordnet', {});
  }

  const ea = await client.from('eigene_abrechnung').select('id, objekt_id').eq('beleg_id', kopfId).maybeSingle();
  if (ea.error) return fehler('serverfehler', `Abrechnung lesen: ${ea.error.message}`);
  const gespeichert = (ea.data as { id: string; objekt_id: string } | null) ?? null;
  const schonImArchiv = imArchiv(kopf.hinweis_antworten);
  const altesObjekt = gespeichert?.objekt_id ?? kopf.objekt_id;

  // 1. Die Praxis aus ihr beim bisherigen Objekt, festgehalten im Wegfall.
  let weggefallen = 0;
  if (gespeichert !== null) {
    const weg = await lassePraxisWegfallen(angemeldet, gespeichert.objekt_id, null, kopfId);
    if (typeof weg !== 'number') return weg;
    weggefallen = weg;
  }
  // Was ein frueherer, abgebrochener Aufruf schon hat wegfallen lassen, zaehlt
  // mit: sonst untertriebe die Antwort des zweiten Aufrufs, was geschehen ist.
  const frueher = await client.from('umlagepraxis_wegfall').select('id')
    .eq('beleg_id', kopfId).is('neues_objekt_id', null);
  if (frueher.error) return fehler('serverfehler', `Wegfall der Umlagepraxis lesen: ${frueher.error.message}`);
  const wegfallBisher = ((frueher.data ?? []) as unknown[]).length;
  weggefallen = Math.max(weggefallen, wegfallBisher);
  const warUebernommen = gespeichert !== null || kopf.vom_nutzer_geprueft || kopf.automatisch_uebernommen_am !== null
    || wegfallBisher > 0;

  // 2. Kein Haken und kein Vermerk der Uebernahme mehr. Bricht es danach ab,
  // steht eine offene Abrechnung da.
  if (kopf.vom_nutzer_geprueft || kopf.automatisch_uebernommen_am !== null) {
    const zurueck = await client.from('beleg').update({ vom_nutzer_geprueft: false, automatisch_uebernommen_am: null }).eq('id', kopfId);
    if (zurueck.error) return fehler('serverfehler', `Übernahme zurücknehmen: ${zurueck.error.message}`);
  }

  // 3. Die Zeile, mit ihren Kostenarten (on delete cascade, Migration 0039).
  if (gespeichert !== null) {
    const entfernt = await client.from('eigene_abrechnung').delete().eq('id', gespeichert.id);
    if (entfernt.error) return fehler('serverfehler', `Gespeicherte Abrechnung entfernen: ${entfernt.error.message}`);
  }

  // 4. Kein Objekt mehr, die Dateien in den Eingang. Der Haken ist schon weg,
  // also haelt `beleg_geprueft_hat_objekt` (Migration 0019) nichts an.
  const umgezogen = await setzeObjektDesDokuments(angemeldet, kopfId, null);
  if (umgezogen !== null) return umgezogen;

  // 5. Zuletzt der Vermerk: erst jetzt liegt sie im Archiv. Nur, wo er fehlt;
  // ein zweiter Aufruf aendert sein Datum nicht.
  if (!schonImArchiv) {
    // Bedingt geschrieben (ADR 0419), auf die Spalte, wie sie jetzt steht.
    const am = new Date().toISOString();
    const vermerkt = await schreibeAntworten(angemeldet, kopfId, (spalte) => ({ spalte: mitArchivvermerk(spalte, antwort, am) }));
    if (!vermerkt.ok) return vermerkt;
  }

  // Das Abrechnungsjahr des bisherigen Objekts ohne sie (ADR 0335, Punkt 1).
  if (altesObjekt !== null && warUebernommen) await abrechnungsjahrStillNachziehen(angemeldet, altesObjekt, kopfId);

  return {
    ok: true, beleg_id: kopfId, im_archiv: true, war_uebernommen: warUebernommen, praxis_weggefallen: weggefallen,
    schon_im_archiv: schonImArchiv,
  };
}

/**
 * Legt die offenen eigenen Abrechnungen ins Archiv, deren Absender der
 * Vermieter in der Liste bekannter Namen als „jemand anderes“ gemerkt hat.
 * ADR 0389, Punkt 7; ADR 0391. Gibt zurueck, was dabei abgelegt wurde.
 *
 * Das ist die gemerkte Antwort auf die Absenderfrage: die Abrechnung geht ins
 * Archiv statt in die Pruefung. Dieselbe Regel wie im Vorschlag
 * (`absender_abgleich.nicht_meins`): nur bei gleichem Schluessel, nie bei
 * blosser Aehnlichkeit, und nicht gegen die Profildaten.
 *
 * - **Nur offene**: nicht uebernommen, nicht im Archiv. Eine uebernommene
 *   bleibt, wo sie ist; aus ihr kann eine Praxis stehen, und die nimmt nur
 *   der Vermieter selbst zurueck (Berichtigung „kein Objekt“).
 * - **Nicht, was er zurueckgeholt hat** (`zurueckgeholt_am`, ADR 0227,
 *   Punkt 10): das ordnet nichts wieder ein.
 * - **Aendert er die Rolle spaeter**, bleibt im Archiv, was dort liegt, bis er
 *   es zurueckholt: der Vermerk steht am Dokument, nicht an der Liste.
 *
 * `nurKopf`: nur dieses Dokument pruefen, nach dem Lesen. Ohne: alle offenen,
 * nach der Antwort `fremd`. Ohne einen Eintrag `fremd` in der Liste kostet es
 * eine Abfrage und liest keine Lesung.
 */
export async function legeFremdeAbrechnungenAb(
  angemeldet: Angemeldet,
  nurKopf: string | null = null,
): Promise<AbrechnungArchiviert[] | Fehler> {
  const lage = await ladeNamenslage(angemeldet);
  if (!lage.namen.some((n) => n.rolle === 'fremd')) return [];
  const { client } = angemeldet;
  let abfrage = client.from('beleg').select('id, hinweis_antworten')
    .eq('geltende_art', 'eigene_abrechnung').is('teil_von', null)
    .eq('vom_nutzer_geprueft', false).is('automatisch_uebernommen_am', null).is('zurueckgeholt_am', null);
  if (nurKopf !== null) abfrage = abfrage.eq('id', nurKopf);
  const koepfe = await abfrage;
  if (koepfe.error) return fehler('serverfehler', `Abrechnungen nachschlagen: ${koepfe.error.message}`);
  const ids = ((koepfe.data ?? []) as { id: string; hinweis_antworten: unknown }[])
    .filter((k) => !imArchiv(k.hinweis_antworten)).map((k) => String(k.id));
  if (ids.length === 0) return [];

  const lesungen = await client.from('beleg_extraktion').select('beleg_id, vorschlag, erstellt_am')
    .in('beleg_id', ids).order('erstellt_am');
  if (lesungen.error) return fehler('serverfehler', `Lesungen lesen: ${lesungen.error.message}`);
  // Aufsteigend, also gewinnt die juengste.
  const lesung = new Map<string, GepruefteEigeneAbrechnung>();
  for (const e of (lesungen.data ?? []) as { beleg_id: string; vorschlag: unknown }[]) {
    const v = e.vorschlag as GepruefteEigeneAbrechnung | null;
    if (v && v.form === 'eigene_abrechnung') lesung.set(String(e.beleg_id), v);
  }

  const abgelegt: AbrechnungArchiviert[] = [];
  for (const id of ids) {
    const g = lesung.get(id);
    if (!g || !absenderIstFremd(g, lage)) continue;
    const a = await legeAbrechnungInsArchiv(angemeldet, id, 'absender_fremd');
    if (!a.ok) return a;
    abgelegt.push(a);
  }
  return abgelegt;
}

/**
 * Die eigenen Abrechnungen, die wegen dieses Absenders im Archiv liegen.
 * ADR 0394, Punkt 2.
 *
 * Erkannt am Dokument, ohne Spalte dafuer: der Vermerk im Archiv traegt den
 * Grund `absender_fremd`, und der Absender der juengsten Lesung ist nach
 * derselben Regel wie beim Ablegen (`absenderIstFremd`) dieser Name --
 * gerechnet, als waere er „jemand anderes“, gleich welche Rolle er gerade
 * hat. Gleich, ob sie bei der ersten Antwort oder beim Rollenwechsel dorthin
 * gingen. Nicht, was aus einem anderen Grund dort liegt (`kein_objekt`).
 */
export async function abrechnungenWegenAbsender(
  angemeldet: Angemeldet,
  name: GemerkterName,
): Promise<{ id: string; hinweis_antworten: unknown }[] | Fehler> {
  const { client } = angemeldet;
  const koepfe = await client.from('beleg').select('id, hinweis_antworten')
    .eq('geltende_art', 'eigene_abrechnung').is('teil_von', null);
  if (koepfe.error) return fehler('serverfehler', `Abrechnungen nachschlagen: ${koepfe.error.message}`);
  const imArchivWegenAbsender = ((koepfe.data ?? []) as { id: string; hinweis_antworten: unknown }[])
    .filter((k) => archivantwort(k.hinweis_antworten) === 'absender_fremd');
  if (imArchivWegenAbsender.length === 0) return [];

  const lesungen = await client.from('beleg_extraktion').select('beleg_id, vorschlag, erstellt_am')
    .in('beleg_id', imArchivWegenAbsender.map((k) => String(k.id))).order('erstellt_am');
  if (lesungen.error) return fehler('serverfehler', `Lesungen lesen: ${lesungen.error.message}`);
  // Aufsteigend, also gewinnt die juengste.
  const lesung = new Map<string, GepruefteEigeneAbrechnung>();
  for (const e of (lesungen.data ?? []) as { beleg_id: string; vorschlag: unknown }[]) {
    const v = e.vorschlag as GepruefteEigeneAbrechnung | null;
    if (v && v.form === 'eigene_abrechnung') lesung.set(String(e.beleg_id), v);
  }
  const { profil } = await ladeNamenslage(angemeldet);
  const alsFremd = { profil, namen: [{ ...name, rolle: 'fremd' as const }] };
  return imArchivWegenAbsender.filter((k) => {
    const g = lesung.get(String(k.id));
    return g !== undefined && absenderIstFremd(g, alsFremd);
  });
}

/**
 * Holt die Abrechnungen zurueck, die wegen dieses Absenders im Archiv liegen,
 * nachdem der Vermieter ihm wieder eine eigene Rolle gegeben hat. ADR 0394,
 * Punkt 2; die Antwort „Zurueckholen“ auf die Frage nach dem Rollenwechsel.
 *
 * Sie stehen danach wieder da wie eine offene Abrechnung vor dem Archiv: ohne
 * Vermerk, zu pruefen und zu uebernehmen. Anders als das einzelne
 * Zurueckholen aus dem Archiv (`holeZurueck`) setzt es `zurueckgeholt_am`
 * nicht: wird der Name spaeter wieder „jemand anderes“, gehen sie mit, wie
 * jede andere offene Abrechnung dieses Absenders -- ausser einer, die der
 * Vermieter schon frueher einzeln zurueckgeholt hatte; deren Spalte bleibt,
 * wie sie ist. Das Haus kommt ueber die Anschrift wieder (ADR 0391, Punkt 5);
 * das beim Hochladen gewaehlte ist beim Ablegen weggefallen und nirgends
 * gemerkt. War eine Abrechnung beim Ablegen schon uebernommen (moeglich nur
 * ueber die erste Antwort im Fenster), kommen Uebernahme, gespeicherte Zeilen
 * und Praxis nicht mit; sie kommen mit einer neuen Uebernahme wieder, wie
 * beim einzelnen Zurueckholen.
 *
 * Wie `holeZurueck` ohne Bedingung auf den alten Stand der Spalte: zwei
 * gleichzeitige Aufrufe holen dieselben zurueck und vermerken sie zweimal.
 *
 * Nur bei einem Namen, der gerade nicht „jemand anderes“ ist. Was schon
 * zurueck ist, findet ein zweiter Aufruf nicht mehr; er holt, was fehlt.
 */
export async function holeAbrechnungenDesAbsendersZurueck(
  angemeldet: Angemeldet,
  nameId: string,
): Promise<AbsenderZurueckgeholt> {
  const namen = await ladeGemerkteNamen(angemeldet);
  if (!Array.isArray(namen)) return namen;
  const name = namen.find((n) => n.id === nameId);
  if (!name) return absage('name_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'name' });
  if (name.rolle === 'fremd') return absage('zustand_unmoeglich', 'frage_erledigt', {});

  const liste = await abrechnungenWegenAbsender(angemeldet, name);
  if (!Array.isArray(liste)) return liste;
  const zurueck: string[] = [];
  for (const k of liste) {
    // Bedingt geschrieben (ADR 0419), auf die Spalte, wie sie jetzt steht.
    const gesetzt = await schreibeAntworten(angemeldet, k.id, (spalte) => ({ spalte: ohneArchivvermerk(spalte) }));
    if (!gesetzt.ok) return gesetzt;
    if (gesetzt.gefunden) zurueck.push(String(k.id));
  }
  return { ok: true, name_id: name.id, zurueckgeholt: zurueck };
}

/**
 * Ob der Absender einer gelesenen Abrechnung laut Liste jemand anderes ist.
 * Dieselbe Regel wie `absender_abgleich.nicht_meins` im Vorschlag. Rein.
 */
export function absenderIstFremd(
  g: Pick<GepruefteEigeneAbrechnung, 'absender' | 'mieter'>,
  lage: { profil: Vermieterprofil | null; namen: Parameters<typeof namensabgleichAus>[0]['namen'] },
): boolean {
  if (g.absender === null || g.absender === undefined) return false;
  return namensabgleichAus({
    wortlaut: g.absender, profil: lage.profil, namen: lage.namen, mieter: g.mieter ?? [],
    dokument: { datei: null, mieter: [], anschrift: null, lage: null },
  }).abgleich.nicht_meins;
}

/**
 * Die Rechenprobe des Blattes an den gespeicherten Zeilen: die Betraege der
 * Wohnung zusammen, minus die Vorauszahlung, gegen das Ergebnis. Null, wenn
 * ein Betrag, die Vorauszahlung oder das Ergebnis fehlt; dieselbe Linie wie
 * `saldoprobe` beim Lesen. Rein. ADR 0309, Punkt 6.
 */
export function rechenprobeDerZeilen(
  betraege: readonly (number | null)[],
  vorauszahlungCent: number | null,
  saldoCent: number | null,
): boolean | null {
  if (betraege.length === 0 || betraege.some((b) => b === null) || vorauszahlungCent === null || saldoCent === null) return null;
  const summe = (betraege as number[]).reduce((a, b) => a + b, 0);
  return summe - vorauszahlungCent === saldoCent;
}

/**
 * Schreibt, was eine Berichtigung an den Zeilen aendert, ausser den Betraegen:
 * Schluessel, Kostenarten, nachgetragene und entfernte Zeilen. ADR 0309.
 * Null, wenn alles geschrieben ist.
 *
 * Entfernt wird zuerst, nur eine Zeile `von_hand` (die Bedingung steht auch in
 * der Abfrage, nicht nur in der Pruefung davor). Die Kostenarten einer Zeile
 * werden ganz ersetzt, und `kostenart_id` geleert: sonst kaeme ueber den
 * Rueckfall aus ADR 0215, Punkt 8 eine alte Kostenart wieder, wenn die Liste
 * leer ist.
 */
async function schreibeZeilen(
  angemeldet: Angemeldet,
  eaId: string,
  positionszeilen: readonly Record<string, unknown>[],
  was: Zeilenberichtigung,
  kennung: ReadonlyMap<string, string>,
): Promise<Fehler | null> {
  const { client } = angemeldet;
  const idVon = (text: string) => String(positionszeilen.find((z) => z.kostenart_text === text)!.id);

  if (was.entfernt.length) {
    const weg = await client.from('eigene_abrechnung_position').delete()
      .in('id', was.entfernt.map(idVon)).eq('von_hand', true);
    if (weg.error) return fehler('serverfehler', `Zeile entfernen: ${weg.error.message}`);
  }
  for (const z of was.schluessel) {
    const gesetzt = await client.from('eigene_abrechnung_position').update({ schluessel: z.schluessel }).eq('id', idVon(z.kostenart_text));
    if (gesetzt.error) return fehler('serverfehler', `Schlüssel berichtigen: ${gesetzt.error.message}`);
  }

  // Erst die neuen Kostenarten dazu, dann die alten weg, dann der Rueckfall
  // `kostenart_id` geleert: scheitert ein Schritt, traegt die Zeile eher eine
  // Kostenart zu viel als gar keine (Durchsicht 1).
  const zuordnen = async (positionId: string, neueCodes: readonly string[], alteCodes: readonly string[]) => {
    const dazu = neueCodes.filter((c) => !alteCodes.includes(c));
    if (dazu.length) {
      const neu = await client.from('eigene_abrechnung_position_kostenart').insert(dazu.map((c) => ({
        benutzer_id: angemeldet.benutzerId, eigene_abrechnung_position_id: positionId, kostenart_id: kennung.get(c)!,
      })));
      if (neu.error) return fehler('serverfehler', `Kostenarten der Zeile berichtigen: ${neu.error.message}`);
    }
    const weg = alteCodes.filter((c) => !neueCodes.includes(c)).map((c) => kennung.get(c)).filter((id): id is string => id !== undefined);
    if (weg.length) {
      const alt = await client.from('eigene_abrechnung_position_kostenart').delete()
        .eq('eigene_abrechnung_position_id', positionId).in('kostenart_id', weg);
      if (alt.error) return fehler('serverfehler', `Kostenarten der Zeile berichtigen: ${alt.error.message}`);
    }
    const leer = await client.from('eigene_abrechnung_position').update({ kostenart_id: null }).eq('id', positionId);
    return leer.error ? fehler('serverfehler', `Kostenarten der Zeile berichtigen: ${leer.error.message}`) : null;
  };
  for (const z of was.zuordnungen) {
    const alt = positionszeilen.find((p) => p.kostenart_text === z.kostenart_text)?.kostenart_codes;
    const f = await zuordnen(idVon(z.kostenart_text), z.codes, Array.isArray(alt) ? alt as string[] : []);
    if (f !== null) return f;
  }

  if (was.neu.length) {
    const eingefuegt = await client.from('eigene_abrechnung_position').insert(was.neu.map((z) => ({
      benutzer_id: angemeldet.benutzerId,
      eigene_abrechnung_id: eaId,
      kostenart_text: z.kostenart_text,
      schluessel: z.schluessel,
      gesamt_cent: z.gesamt_cent ?? null,
      betrag_einheit_cent: z.betrag_einheit_cent ?? null,
      von_hand: true,
    }))).select('id, kostenart_text');
    if (eingefuegt.error) return fehler('serverfehler', `Zeile nachtragen: ${eingefuegt.error.message}`);
    for (const z of eingefuegt.data as { id: string; kostenart_text: string }[]) {
      const f = await zuordnen(z.id, was.neu.find((n) => n.kostenart_text === z.kostenart_text)!.kostenart_codes, []);
      if (f !== null) {
        // Eine nachgetragene Zeile ohne ihre Kostenart soll nicht stehen
        // bleiben: derselbe Rumpf scheiterte sonst an ihrem eigenen Text.
        await client.from('eigene_abrechnung_position').delete()
          .in('id', (eingefuegt.data as { id: string }[]).map((x) => x.id)).eq('von_hand', true);
        return f;
      }
    }
  }
  return null;
}

/**
 * Die Kennungen der Kostenarten, die eine Berichtigung waehlt, oder ein
 * Fehler, wenn die Datenbank einen nicht kennt. Vor dem ersten Schreiben;
 * dazu die Kostenarten, die Zeilen verlieren, damit sie sich entfernen lassen.
 */
async function kostenartKennungen(angemeldet: Angemeldet, was: Zeilenberichtigung): Promise<Map<string, string> | Fehler> {
  const kennung = new Map<string, string>();
  const gewaehlt = [...new Set([...was.zuordnungen.flatMap((z) => z.codes), ...was.neu.flatMap((z) => z.kostenart_codes)])];
  if (gewaehlt.length === 0 && was.zuordnungen.length === 0) return kennung;
  const arten = await angemeldet.client.from('kostenart').select('id, code');
  if (arten.error) return fehler('serverfehler', `Kostenarten lesen: ${arten.error.message}`);
  for (const a of arten.data as { id: string; code: string }[]) kennung.set(a.code, a.id);
  const unbekannt = gewaehlt.filter((c) => !kennung.has(c));
  if (unbekannt.length) return absage('angaben_unvollstaendig', 'kostenart_unbekannt', { kostenart: unbekannt[0] });
  return kennung;
}

/** Die Begruendung der Praxiszeilen, die mit einer Berichtigung bestaetigt werden. ADR 0309, Punkt 4. */
export const BEGRUENDUNG_BERICHTIGT = 'mit der Abrechnung berichtigt';

/**
 * Die Praxiszeilen aus den berichtigten Zeilen. Rein. ADR 0309, Punkt 4.
 * Je Kostenart der Schluessel der Zeile, bei "Direktzuord." der abgeleitete
 * (`schluesselFuerPraxis`, ADR 0280); eine Direktzuordnung braucht die
 * Wohnung, dieselbe Kostenart zweimal mit anderem Schluessel gilt einmal.
 */
export function praxisAusBerichtigung(
  zeilen: Zeilenberichtigung['fuerPraxis'],
  wohnung: string | null,
  quelleBelegId: string,
): { zeilen: PraxiszeileEingang[]; ausgelassen: Praxisberichtigung['ausgelassen'] } {
  const aus: PraxiszeileEingang[] = [];
  const ausgelassen: Praxisberichtigung['ausgelassen'] = [];
  for (const z of zeilen) {
    const p = schluesselFuerPraxis({ kostenartCodes: z.codes, schluessel: z.schluessel, schluesselText: z.schluessel_text }, wohnung);
    const je = p.jeKostenart ?? (p.schluessel === null ? [] : z.codes.map((code) => ({ code, schluessel: p.schluessel!, einheitId: p.einheitId })));
    for (const j of je) {
      if (j.schluessel === 'direktzuordnung' && j.einheitId === null) {
        ausgelassen.push({ kostenart_text: z.kostenart_text, kostenart_code: j.code, grund: 'ohne_wohnung' });
        continue;
      }
      const vorher = aus.find((a) => a.kostenart_code === j.code);
      if (vorher) {
        if (vorher.schluessel !== j.schluessel || (vorher.grundanteil_hundertstel ?? null) !== (z.grundanteil_hundertstel ?? null)) ausgelassen.push({ kostenart_text: z.kostenart_text, kostenart_code: j.code, grund: 'doppelt' });
        continue;
      }
      aus.push({
        kostenart_code: j.code, schluessel: j.schluessel, grundanteil_hundertstel: z.grundanteil_hundertstel ?? null,
        herkunft: 'vermieter', quelle_beleg_id: quelleBelegId,
        begruendung: BEGRUENDUNG_BERICHTIGT, einheit_id: j.schluessel === 'direktzuordnung' ? j.einheitId : null,
      });
    }
  }
  return { zeilen: aus, ausgelassen };
}

/**
 * Bestaetigt die Praxis der Kostenarten, die eine Berichtigung gewaehlt hat,
 * und sagt, was vorher galt und welche weggenommenen bleiben. ADR 0309,
 * Punkt 4. Bestaetigt das Blatt nicht (Punkt 5): `uebernimmPraxis` ohne
 * gesehene Blaetter.
 */
async function bestaetigePraxisDerZeilen(
  angemeldet: Angemeldet,
  kopfId: string,
  blatt: { objekt_id: string; ea_id: string; einheit_id: string | null; zeitraum_bis: string },
  was: Zeilenberichtigung,
): Promise<Praxisberichtigung> {
  const jahr = Number(blatt.zeitraum_bis.slice(0, 4));
  const ergebnis: Praxisberichtigung = { objekt_id: blatt.objekt_id, jahr, bestaetigt: [], bleibt: [], ausgelassen: [], fehler: null };
  const geltend = await geltendePraxis(angemeldet, blatt.objekt_id, jahr);
  if (!Array.isArray(geltend)) return { ...ergebnis, fehler: geltend.meldung };
  const vorher = new Map(geltend.map((z) => [z.kostenartCode, z.schluessel]));
  ergebnis.bleibt = was.verloren.filter((c) => vorher.has(c));

  const wohnung = (await wohnungenDerBlaetter(angemeldet, blatt.objekt_id, [{
    id: blatt.ea_id, einheit_id: blatt.einheit_id, beleg_id: kopfId,
  }])).get(blatt.ea_id) ?? null;
  const aus = praxisAusBerichtigung(was.fuerPraxis, wohnung, kopfId);
  ergebnis.ausgelassen = aus.ausgelassen;
  if (aus.zeilen.length === 0) return ergebnis;
  const geschrieben = await uebernimmPraxis(angemeldet, blatt.objekt_id, { jahr, zeilen: aus.zeilen });
  if (!geschrieben.ok) {
    const maengel = (geschrieben as { maengel?: unknown }).maengel;
    console.error(`Praxis nach der Berichtigung, Dokument ${kopfId}: ${geschrieben.meldung}`);
    return { ...ergebnis, fehler: Array.isArray(maengel) ? maengel.join(' ') : geschrieben.meldung };
  }
  ergebnis.bestaetigt = aus.zeilen.map((z) => ({ kostenart_code: z.kostenart_code, schluessel: z.schluessel, vorher: vorher.get(z.kostenart_code) ?? null }));
  return ergebnis;
}

/**
 * Die Begruendung der Praxiszeilen, die mit dem Uebernehmen der Karte
 * bestaetigt werden (ADR 0293). Kein Text, den jemand tippt: der Vermerk der
 * Handlung. Derselbe Wortlaut, den bis zum 2026-10-16 die Oberflaeche schickte
 * (`BEGRUENDUNG_AM_BLATT`), damit ihr zweiter Aufruf dieselbe Zeile schreibt.
 */
export const BEGRUENDUNG_UEBERNOMMEN = 'in der Abrechnung geprüft';

/**
 * Die Praxiszeilen aus den Zeilen einer uebernommenen Karte. Rein. ADR 0293,
 * #1178 Punkt 4: bis zum 2026-10-16 stand diese Regel als
 * `praxisAusAbrechnung` in components/abrechnungspruefung.tsx.
 *
 * - Je Kostenart der Zeile eine Praxiszeile mit dem gewaehlten Schluessel.
 *   Eine Zeile ohne Kostenart oder ohne Schluessel traegt nichts bei; der
 *   Schluessel wird hier nicht aus dem Text gedeutet, gewaehlt ist gewaehlt.
 * - Eine Direktzuordnung braucht die Wohnung der Abrechnung (ADR 0280,
 *   Punkt 6); ohne sie bleibt die Zeile draussen (`ohne_wohnung`).
 * - Dieselbe Kostenart zweimal: **die erste gilt**. Mit anderem Schluessel oder
 *   Grundanteil wird die spaetere genannt (`doppelt`, ADR 0215); mit gleichem
 *   faellt sie still weg. Dieselbe Regel wie `praxisAusBerichtigung`.
 * - Herkunft `eigene_abrechnung`, wenn der Schluessel der ist, den das Blatt
 *   nennt (`gelesen` an derselben Stelle), sonst `vermieter`. Ohne Lesung
 *   (`gelesen` null) immer `vermieter`.
 * - Nennt das Blatt an der Zeile einen Schluessel, den das System noch nicht
 *   abbilden kann (`nichtMoeglich` an derselben Stelle, ADR 0400 Punkt 5),
 *   lernt die Praxis die Wahl nicht (`schluessel_nicht_moeglich`): sie ist
 *   ein Notbehelf und wuerde im naechsten Jahr wieder vorgeschlagen (#941).
 */
export function praxisAusUebernahme(
  positionen: readonly AbrechnungPositionEingang[],
  gelesen: readonly (Umlageschluessel | null)[] | null,
  wohnung: string | null,
  quelleBelegId: string,
  nichtMoeglich: readonly boolean[] | null = null,
): { zeilen: PraxiszeileEingang[]; ausgelassen: Praxisberichtigung['ausgelassen'] } {
  const aus: PraxiszeileEingang[] = [];
  const ausgelassen: Praxisberichtigung['ausgelassen'] = [];
  positionen.forEach((p, i) => {
    const codes = gewaehlteCodes(p);
    const schluessel = p.schluessel ?? null;
    if (codes.length === 0 || schluessel === null) return;
    if (nichtMoeglich?.[i] === true) {
      for (const code of codes) ausgelassen.push({ kostenart_text: p.kostenart_text, kostenart_code: code, grund: 'schluessel_nicht_moeglich' });
      return;
    }
    if (schluessel === 'direktzuordnung' && wohnung === null) {
      for (const code of codes) ausgelassen.push({ kostenart_text: p.kostenart_text, kostenart_code: code, grund: 'ohne_wohnung' });
      return;
    }
    for (const code of codes) {
      const vorher = aus.find((a) => a.kostenart_code === code);
      if (vorher) {
        if (vorher.schluessel !== schluessel || (vorher.grundanteil_hundertstel ?? null) !== (p.grundanteil_hundertstel ?? null)) {
          ausgelassen.push({ kostenart_text: p.kostenart_text, kostenart_code: code, grund: 'doppelt' });
        }
        continue;
      }
      aus.push({
        kostenart_code: code,
        schluessel,
        grundanteil_hundertstel: p.grundanteil_hundertstel ?? null,
        herkunft: gelesen !== null && gelesen[i] === schluessel ? 'eigene_abrechnung' : 'vermieter',
        quelle_beleg_id: quelleBelegId,
        begruendung: BEGRUENDUNG_UEBERNOMMEN,
        einheit_id: schluessel === 'direktzuordnung' ? wohnung : null,
      });
    }
  });
  return { zeilen: aus, ausgelassen };
}

/**
 * Bestaetigt die Praxis der Kostenarten einer eben mit Karte uebernommenen
 * Abrechnung, im Jahr ihres Zeitraumendes (dieselbe Jahresregel wie
 * `bestaetigePraxisDerZeilen` und `ungepruefteBlaetter`). ADR 0293, #1178
 * Punkt 4.
 *
 * Ein zweiter Aufruf mit denselben Zeilen, etwa der bisherige der Oberflaeche
 * ueber `umlagepraxisBestaetigen`, schreibt dieselben Zeilen noch einmal: das
 * Upsert in `uebernimmPraxis` haelt je Haus, Kostenart und Jahr eine Zeile,
 * und das Blatt ist mit der Karte schon geprueft. Es entsteht kein Doppel.
 *
 * Nennt keine gesehenen Blaetter: das Blatt ist mit der Karte schon geprueft.
 * Ein Fehler kippt die Uebernahme nicht; er steht in `fehler`.
 */
async function bestaetigePraxisDerUebernahme(
  angemeldet: Angemeldet,
  kopfId: string,
  blatt: {
    objekt_id: string;
    einheit_id: string | null;
    zeitraum_bis: string;
    positionen: readonly AbrechnungPositionEingang[];
    gelesen: readonly (Umlageschluessel | null)[] | null;
    /** Je Zeile, ob ihr Schluessel auf dem Blatt nicht abbildbar ist (ADR 0400). */
    nichtMoeglich?: readonly boolean[] | null;
  },
): Promise<Praxisberichtigung> {
  const jahr = Number(blatt.zeitraum_bis.slice(0, 4));
  const ergebnis: Praxisberichtigung = { objekt_id: blatt.objekt_id, jahr, bestaetigt: [], bleibt: [], ausgelassen: [], fehler: null };
  const aus = praxisAusUebernahme(blatt.positionen, blatt.gelesen, blatt.einheit_id, kopfId, blatt.nichtMoeglich ?? null);
  ergebnis.ausgelassen = aus.ausgelassen;
  if (aus.zeilen.length === 0) return ergebnis;
  try {
    const geltend = await geltendePraxis(angemeldet, blatt.objekt_id, jahr);
    if (!Array.isArray(geltend)) return { ...ergebnis, fehler: geltend.meldung };
    const vorher = new Map(geltend.map((z) => [z.kostenartCode, z.schluessel]));
    const geschrieben = await uebernimmPraxis(angemeldet, blatt.objekt_id, { jahr, zeilen: aus.zeilen });
    if (!geschrieben.ok) {
      const maengel = (geschrieben as { maengel?: unknown }).maengel;
      console.error(`Praxis nach der Übernahme, Dokument ${kopfId}: ${geschrieben.meldung}`);
      return { ...ergebnis, fehler: Array.isArray(maengel) ? maengel.join(' ') : geschrieben.meldung };
    }
    ergebnis.bestaetigt = aus.zeilen.map((z) => ({ kostenart_code: z.kostenart_code, schluessel: z.schluessel, vorher: vorher.get(z.kostenart_code) ?? null }));
    return ergebnis;
  } catch (ausnahme) {
    console.error(`Praxis nach der Übernahme, Dokument ${kopfId}:`, ausnahme);
    return { ...ergebnis, fehler: 'Die Verteilerschlüssel ließen sich nicht bestätigen.' };
  }
}

/**
 * Beim alten Haus die Zeilen der Umlagepraxis, deren Quelle dieses Blatt ist:
 * erst festhalten, dann entfernen. Gibt zurueck, wie viele es waren.
 * ADR 0263, Punkte 4 und 5.
 *
 * Nur diese Zeilen. Andere des alten Hauses bleiben, auch fuer dieselbe
 * Kostenart (Punkt 4): sie hat der Vermieter aus einem anderen Blatt oder
 * selbst bestaetigt.
 *
 * Festgehalten vor dem Entfernen. Scheitert das Entfernen, steht ein Wegfall
 * da, dessen Zeilen es noch gibt; die Pruefung sieht dann fuer jede Kostenart
 * eine Praxis und nennt ihn nicht. Andersherum ginge die Praxis spurlos
 * verloren, und genau das soll die Tabelle verhindern.
 */
async function lassePraxisWegfallen(
  angemeldet: Angemeldet,
  altesObjekt: string,
  /** Null: die Abrechnung liegt jetzt im Archiv und gehoert zu keinem Objekt (ADR 0391). */
  neuesObjekt: string | null,
  kopfId: string,
): Promise<number | Fehler> {
  const { client } = angemeldet;
  const zeilen = await client.from('umlagepraxis')
    .select('id, kostenart_id, gilt_ab_jahr, schluessel, grundanteil_hundertstel')
    .eq('objekt_id', altesObjekt).eq('quelle_beleg_id', kopfId);
  if (zeilen.error) return fehler('serverfehler', `Umlagepraxis lesen: ${zeilen.error.message}`);
  const weg = (zeilen.data ?? []) as {
    id: string; kostenart_id: string; gilt_ab_jahr: number;
    schluessel: Umlageschluessel; grundanteil_hundertstel: number | null;
  }[];
  if (weg.length === 0) return 0;

  const festgehalten = await client.from('umlagepraxis_wegfall').insert(weg.map((z) => ({
    benutzer_id: angemeldet.benutzerId,
    objekt_id: altesObjekt,
    kostenart_id: z.kostenart_id,
    gilt_ab_jahr: z.gilt_ab_jahr,
    schluessel: z.schluessel,
    grundanteil_hundertstel: z.grundanteil_hundertstel,
    beleg_id: kopfId,
    neues_objekt_id: neuesObjekt,
  })));
  if (festgehalten.error) {
    return fehler('serverfehler', `Wegfall der Umlagepraxis festhalten: ${festgehalten.error.message}`);
  }

  const entfernt = await client.from('umlagepraxis').delete().in('id', weg.map((z) => z.id));
  if (entfernt.error) return fehler('serverfehler', `Umlagepraxis entfernen: ${entfernt.error.message}`);
  return weg.length;
}

/** Hundertstel Quadratmeter in die Form, die `numeric(10,2)` erwartet. */
function inQuadratmeter(hundertstel: number | null | undefined): number | null {
  return hundertstel == null ? null : hundertstel / 100;
}

/** Zehntausendstel in die Spalte `numeric(12,4)`. ADR 0300. */
function alsAnteil(zehntausendstel: number | null | undefined): number | null {
  return zehntausendstel == null ? null : zehntausendstel / 10_000;
}

// --- Die Praxis des Hauses -------------------------------------------------

export type Praxisvorschlagsantwort = Praxisvorschlag | Fehler;

/**
 * Was die bestaetigten Blaetter eines Hauses ueber die Umlage sagen.
 *
 * Gelesen werden **nur bestaetigte** Blaetter: `eigene_abrechnung` entsteht
 * erst mit der Uebernahme. Ein noch nicht durchgesehenes Blatt hat hier nichts
 * verloren — sonst flossen ungeprueffte Lesungen in eine Mehrheit ein.
 */
export async function praxisvorschlag(
  angemeldet: Angemeldet,
  objektId: string,
  jahr: number,
): Promise<Praxisvorschlagsantwort> {
  const { client } = angemeldet;

  if (!Number.isSafeInteger(jahr) || jahr < 1900 || jahr > 2200) {
    return absage('rumpf_ungueltig', 'kein_jahr', { jahr });
  }

  const koepfe = await client.from('eigene_abrechnung')
    // Ein Literal und keine Verkettung: supabase-js liest die Spaltenliste zur
    // Uebersetzungszeit, und ein zusammengesetzter String faellt auf
    // GenericStringError. Derselbe Fall wie in abrechnung.ts.
    .select('id, beleg_id, einheit_id, zeitraum_von, zeitraum_bis, gesamtflaeche_m2, personen_gesamt_hundertstel, einheiten_gesamt, bezugsgroesse_einheit_m2, vorauszahlung_cent, saldo_cent')
    .eq('objekt_id', objektId);
  if (koepfe.error) return fehler('serverfehler', `Abrechnungen lesen: ${koepfe.error.message}`);

  // Das Jahr eines Blattes ist das seines Zeitraumendes. Ein Wirtschaftsjahr,
  // das ueber den Jahreswechsel laeuft, faellt damit in das Jahr, in dem es
  // endet — dieselbe Lesart wie bei `abrechnung.frist_ende`.
  const imJahr = (koepfe.data as Record<string, unknown>[])
    .filter((k) => String(k.zeitraum_bis ?? '').slice(0, 4) === String(jahr));

  if (imJahr.length === 0) {
    return { ok: true, objekt_id: objektId, jahr, blaetter: 0, zeilen: [], proben: [], eckdaten: [] };
  }

  const positionen = await client.from('eigene_abrechnung_position')
    .select('id, eigene_abrechnung_id, kostenart_text, kostenart_id, schluessel_text, schluessel, grundanteil_hundertstel, gesamt_cent, betrag_einheit_cent')
    .in('eigene_abrechnung_id', imJahr.map((k) => k.id as string));
  if (positionen.error) {
    return fehler('serverfehler', `Kostenarten lesen: ${positionen.error.message}`);
  }
  const positionszeilen = positionen.data as Record<string, unknown>[];

  // Die Kostenarten je Zeile, eine oder mehrere (Migration 0063, ADR 0215).
  const zuordnungen = positionszeilen.length === 0
    ? { data: [], error: null }
    : await client.from('eigene_abrechnung_position_kostenart')
      .select('eigene_abrechnung_position_id, kostenart_id')
      .in('eigene_abrechnung_position_id', positionszeilen.map((p) => p.id as string));
  if (zuordnungen.error) {
    return fehler('serverfehler', `Kostenarten lesen: ${zuordnungen.error.message}`);
  }

  const codes = await client.from('kostenart').select('id, code');
  if (codes.error) return fehler('serverfehler', `Katalog lesen: ${codes.error.message}`);
  const codeNach = new Map((codes.data as { id: string; code: string }[]).map((k) => [k.id, k.code]));

  const codesJeZeile = new Map<string, string[]>();
  for (const z of zuordnungen.data as { eigene_abrechnung_position_id: string; kostenart_id: string }[]) {
    const code = codeNach.get(z.kostenart_id);
    if (code === undefined) continue;
    const liste = codesJeZeile.get(z.eigene_abrechnung_position_id) ?? [];
    liste.push(code);
    codesJeZeile.set(z.eigene_abrechnung_position_id, liste);
  }

  // Die Wohnung jedes Blattes, fuer eine Direktzuordnung (ADR 0280, Punkt 6):
  // die zugeordnete, sonst die eine, auf die die gelesene Bezeichnung passt;
  // die einzige vermietete nur, wenn das Blatt keine Bezeichnung traegt
  // (`waehleEinheit`). Die Bezeichnung steht nur in der Lesung.
  const wohnungJeKopf = await wohnungenDerBlaetter(angemeldet, objektId, imJahr);

  const jeKopf = new Map<string, Blattposition[]>();
  for (const p of positionszeilen) {
    const liste = jeKopf.get(p.eigene_abrechnung_id as string) ?? [];
    // Der Rueckfall: eine Zeile, die zwischen dem Einspielen von 0063 und dem
    // Zusammenfuehren dieses Codes ueber den alten Weg entstand, traegt ihre
    // Kostenart nur in `kostenart_id` (ADR 0215, Punkt 8).
    const alt = p.kostenart_id == null ? undefined : codeNach.get(p.kostenart_id as string);
    const kostenartCodes = [...(codesJeZeile.get(p.id as string) ?? (alt === undefined ? [] : [alt]))]
      .sort();
    const schluesselText = (p.schluessel_text as string | null) ?? null;
    // Ohne gespeicherten Schluessel deutet die Umlage selbst: ein Kuerzel mit
    // Punkt, und "Direktzuord." als Gewohnheit des Hauses (ADR 0280, Punkte 6
    // und 7). Ein Vorschlag, bestaetigt wird er wie jeder andere (ADR 0097).
    const praxis = schluesselFuerPraxis({
      kostenartCodes, schluessel: (p.schluessel as Umlageschluessel | null) ?? null, schluesselText,
    }, wohnungJeKopf.get(p.eigene_abrechnung_id as string) ?? null);
    liste.push({
      kostenartText: String(p.kostenart_text),
      kostenartCode: kostenartCodes.length === 1 ? kostenartCodes[0] : null,
      kostenartCodes,
      schluesselText,
      schluessel: praxis.schluessel,
      einheitId: praxis.einheitId,
      ...(praxis.jeKostenart ? { jeKostenart: praxis.jeKostenart } : {}),
      grundanteilHundertstel: alsZahl(p.grundanteil_hundertstel),
      gesamtCent: alsZahl(p.gesamt_cent),
      betragEinheitCent: alsZahl(p.betrag_einheit_cent),
    });
    jeKopf.set(p.eigene_abrechnung_id as string, liste);
  }

  const blaetter: Abrechnungsblatt[] = imJahr.map((k) => ({
    belegId: String(k.beleg_id),
    einheitBezeichnung: null,
    einheitId: (k.einheit_id as string | null) ?? null,
    zeitraumVon: (k.zeitraum_von as string | null) ?? null,
    zeitraumBis: (k.zeitraum_bis as string | null) ?? null,
    gesamtflaecheHundertstel: inHundertstel(k.gesamtflaeche_m2),
    bezugsgroesseEinheitHundertstel: inHundertstel(k.bezugsgroesse_einheit_m2),
    einheitenGesamt: alsZahl(k.einheiten_gesamt),
    vorauszahlungCent: alsZahl(k.vorauszahlung_cent),
    saldoCent: alsZahl(k.saldo_cent),
    positionen: jeKopf.get(k.id as string) ?? [],
  }));

  const { zeilen, proben } = fasseBlaetterZusammen(blaetter);

  // Was von jedem Blatt gespeichert ist, und ob es noch ungeprueft ist
  // (Issue #476, ADR 0216). Der Zustand steht am Blatt, nicht an der Zeile.
  const belege = await client.from('beleg')
    .select('id, vom_nutzer_geprueft, automatisch_uebernommen_am')
    .in('id', imJahr.map((k) => String(k.beleg_id)));
  if (belege.error) return fehler('serverfehler', `Blaetter lesen: ${belege.error.message}`);
  const zustandNach = new Map((belege.data as Record<string, unknown>[]).map((b) => [
    String(b.id),
    uebernahmezustand(b.vom_nutzer_geprueft === true, (b.automatisch_uebernommen_am as string | null) ?? null),
  ]));
  const eckdaten = eckdatenAus(imJahr, positionszeilen, codesJeZeile, codeNach, zustandNach);

  const bisher = await geltendePraxis(angemeldet, objektId, jahr);
  if (!Array.isArray(bisher)) return bisher;

  const beanstandet = beanstandetJeKostenart({
    zeilen,
    bisher,
    zeitraumBis: (imJahr[0].zeitraum_bis as string | null) ?? null,
    erstelltAm: null,
    vereinbartJeKostenart: null,
  });

  return {
    ok: true,
    objekt_id: objektId,
    jahr,
    blaetter: blaetter.length,
    zeilen: vorlagen({ jahr, zeilen, bisher, beanstandet }),
    proben,
    eckdaten,
  };
}

/**
 * Je Einheit aller Objekte, wer sie im Zeitraum eines Blattes bewohnte
 * (`einheitenImZeitraum`, ADR 0391, #918 Notiz 42). Alle Objekte und nicht nur
 * das des Blattes: der Vermieter kann auf der Karte ein anderes waehlen, und
 * die Auswahl der Einheit folgt ihm. Ohne Garagen (ADR 0346). Leer, wenn die
 * Einheiten oder ihre Mieter nicht zu lesen sind: dann steht die Lage allein,
 * wie bisher, und die Karte scheitert nicht an einer Hilfe.
 */
async function einheitenDesKontosImZeitraum(
  angemeldet: Angemeldet,
  zeitraum: { von: string | null; bis: string | null },
  namen: readonly { vorname: string | null; nachname: string | null }[],
): Promise<EinheitImZeitraum[]> {
  const einheiten = await angemeldet.client.from('einheit').select('id, objekt_id, bezeichnung, nutzungsart');
  if (einheiten.error) {
    console.error(`Einheiten im Zeitraum lesen: ${einheiten.error.message}`);
    return [];
  }
  const liste = ohneGaragen(einheiten.data as { id: string; objekt_id: string; bezeichnung: string | null; nutzungsart: string | null }[]);
  const mietverhaeltnisse = await ladeMietverhaeltnisseMitMietern(angemeldet, liste.map((e) => e.id));
  if (mietverhaeltnisse === null) return [];
  return einheitenImZeitraum(liste, mietverhaeltnisse, zeitraum, namen);
}

/** Die Einheiten eines Hauses in der Form, die `waehleEinheit` braucht. Rein. */
export function einheitszeilen(daten: unknown): Einheitszeile[] {
  return ((daten ?? []) as { id: string; bezeichnung: string | null; wird_vermietet: boolean | null; etage?: string | null }[])
    .map((e) => ({ id: e.id, bezeichnung: e.bezeichnung ?? '', wird_vermietet: e.wird_vermietet === true, etage: e.etage ?? null }));
}

/**
 * Die Wohnung, die ein Blatt nennt, in einem Haus, in der Form aus ADR 0294
 * und nach derselben Regel wie `wohnungenDerBlaetter` (`waehleEinheit` nimmt
 * daraus die sichere). Null, wenn die Abfrage ausfaellt. #784, #740.
 */
async function wohnungDesBlattes(
  angemeldet: Angemeldet,
  objektId: string,
  gelesen: string | null,
  /** Seit ADR 0324: Namen und Zeitraum des Blattes, fuer den Namen des Mieters. */
  blatt: Pick<GepruefteEigeneAbrechnung, 'mieter' | 'von' | 'bis' | 'nutzungVon' | 'nutzungBis'> | null = null,
): Promise<{ erkennung: Wohnungserkennung; grund: Einheitsgrund } | null> {
  const einheiten = await angemeldet.client.from('einheit').select('id, bezeichnung, wird_vermietet, etage, nutzungsart').eq('objekt_id', objektId);
  if (einheiten.error) return null;
  // Eine Abrechnung gehoert nie zu einer Garage (ADR 0346).
  const liste = einheitszeilen(ohneGaragen(einheiten.data));
  return erkenneEinheitMitNamen(liste, gelesen, await namenszeichen(angemeldet, liste, blatt));
}

/**
 * Was der Name vom Blatt zur Wahl der Wohnung braucht (ADR 0324): die
 * gelesenen Namen, die Mietverhaeltnisse dieser Wohnungen mit ihren Mietern
 * und der Zeitraum des Blattes. Null ohne gelesenen Namen, und wenn die
 * Mieter nicht zu laden sind: dann zaehlt die Bezeichnung allein.
 */
async function namenszeichen(
  angemeldet: Angemeldet,
  einheiten: readonly Einheitszeile[],
  blatt: Pick<GepruefteEigeneAbrechnung, 'mieter' | 'von' | 'bis' | 'nutzungVon' | 'nutzungBis'> | null,
  /** Schon geladen, einmal je Haus (Durchsicht vom 2026-10-07); sonst wird hier geladen. */
  geladen?: () => Promise<MietverhaeltnisMitMietern[] | null>,
): Promise<Namenszeichen | null> {
  const namen = blatt?.mieter ?? [];
  if (namen.length === 0 || einheiten.length === 0) return null;
  const mietverhaeltnisse = geladen !== undefined ? await geladen()
    : await ladeMietverhaeltnisseMitMietern(angemeldet, einheiten.map((e) => e.id));
  if (mietverhaeltnisse === null) return null;
  return {
    namen, mietverhaeltnisse,
    zeitraum: { von: blatt?.nutzungVon ?? blatt?.von ?? null, bis: blatt?.nutzungBis ?? blatt?.bis ?? null },
  };
}

/**
 * Die Wohnung jedes Blattes eines Hauses, je `eigene_abrechnung.id`. ADR 0280,
 * Punkt 6. Faellt eine Abfrage aus, hat das Blatt keine Wohnung: dann wird die
 * Direktzuordnung nicht vorbelegt, und der Vermieter waehlt.
 */
async function wohnungenDerBlaetter(
  angemeldet: Angemeldet,
  objektId: string,
  koepfe: readonly Record<string, unknown>[],
): Promise<Map<string, string | null>> {
  const ergebnis = new Map<string, string | null>();
  const einheiten = await angemeldet.client.from('einheit').select('id, bezeichnung, wird_vermietet, etage, nutzungsart').eq('objekt_id', objektId);
  const liste = einheiten.error ? [] : einheitszeilen(ohneGaragen(einheiten.data));
  // Die Mieter des Hauses einmal, erst wenn ein Blatt einen Namen traegt.
  let mieterDesHauses: Promise<MietverhaeltnisMitMietern[] | null> | null = null;
  const geladen = () => (mieterDesHauses ??= ladeMietverhaeltnisseMitMietern(angemeldet, liste.map((e) => e.id)));
  for (const k of koepfe) {
    const gewaehlt = (k.einheit_id as string | null) ?? null;
    let gelesen: string | null = null;
    let zeichen: Namenszeichen | null = null;
    if (gewaehlt === null) {
      const lesung = await juengsteLesung(angemeldet.client, String(k.beleg_id));
      const v = lesung !== null && !('ok' in lesung) ? lesung.vorschlag as Partial<GepruefteEigeneAbrechnung> | null : null;
      gelesen = v?.einheitBezeichnung ?? null;
      // Seit ADR 0324 auch der Name des Mieters vom Blatt.
      zeichen = await namenszeichen(angemeldet, liste, v === null ? null : {
        mieter: v.mieter, von: v.von ?? null, bis: v.bis ?? null, nutzungVon: v.nutzungVon ?? null, nutzungBis: v.nutzungBis ?? null,
      }, geladen);
    }
    ergebnis.set(String(k.id), waehleEinheit(liste, gewaehlt, gelesen, zeichen)?.id ?? null);
  }
  return ergebnis;
}

/**
 * Die gespeicherten Werte je Blatt, fuer die Umlage. Rein. Issue #476.
 *
 * Aus denselben Zeilen, aus denen die Praxis abgeleitet wird -- und damit aus
 * dem, was nach der Uebernahme gespeichert ist, nicht aus der Lesung. Eine
 * Zeile ohne Eintrag in `eigene_abrechnung_position_kostenart` nimmt ihre
 * Kostenart aus der alten Spalte, wie `praxisvorschlag` (ADR 0215, Punkt 8).
 * Ein Blatt, dessen Zustand nicht zu lesen war, gilt als ungeprueft: so sagt
 * die Umlage eher zu viel als zu wenig, was ihre Bestaetigung mit abdeckt.
 */
export function eckdatenAus(
  koepfe: readonly Record<string, unknown>[],
  positionen: readonly Record<string, unknown>[],
  codesJeZeile: ReadonlyMap<string, string[]>,
  codeNach: ReadonlyMap<string, string>,
  zustandNach: ReadonlyMap<string, Blatteckdaten['uebernahme']>,
): Blatteckdaten[] {
  return koepfe.map((k) => ({
    beleg_id: String(k.beleg_id),
    eigene_abrechnung_id: String(k.id),
    einheit_id: (k.einheit_id as string | null) ?? null,
    zeitraum_von: String(k.zeitraum_von),
    zeitraum_bis: String(k.zeitraum_bis),
    vorauszahlung_cent: alsZahl(k.vorauszahlung_cent),
    saldo_cent: alsZahl(k.saldo_cent),
    uebernahme: zustandNach.get(String(k.beleg_id)) ?? 'ungeprueft',
    positionen: positionen.filter((p) => p.eigene_abrechnung_id === k.id).map((p) => {
      const alt = p.kostenart_id == null ? undefined : codeNach.get(p.kostenart_id as string);
      return {
        kostenart_text: String(p.kostenart_text),
        kostenart_codes: [...(codesJeZeile.get(p.id as string) ?? (alt === undefined ? [] : [alt]))].sort(),
        schluessel_text: (p.schluessel_text as string | null) ?? null,
        schluessel: (p.schluessel as Umlageschluessel | null) ?? null,
        grundanteil_hundertstel: alsZahl(p.grundanteil_hundertstel),
        gesamt_cent: alsZahl(p.gesamt_cent),
        betrag_einheit_cent: alsZahl(p.betrag_einheit_cent),
      };
    }),
  }));
}

/**
 * Die geltende Praxis eines Hauses fuer ein Jahr, aus der Datenbank.
 *
 * Gelesen wird **mehr als die Abrechnung braucht**: Herkunft,
 * Bestaetigungsdatum, Blatt und Begruendung stehen seit Migration 0039 in der
 * Tabelle und kamen bis zum 2026-09-20 nirgends heraus. ADR 0097 macht die
 * Vorbelegung von genau diesen Angaben abhaengig; ohne sie darf kein Feld
 * gefuellt werden. Die Abrechnung ignoriert die drei Spalten — sie kosten eine
 * Abfrage nicht mehr, und zwei Lesefunktionen nebeneinander waeren die eine,
 * die veraltet. → Issue #115, ADR 0146
 */
export async function geltendePraxis(
  angemeldet: Angemeldet,
  objektId: string,
  jahr: number,
): Promise<GeltendeZeile[] | Fehler> {
  const { client } = angemeldet;

  // Ein Literal und keine Verkettung: supabase-js liest die Spaltenliste zur
  // Uebersetzungszeit. Derselbe Fall wie oben in dieser Datei.
  const zeilen = await client.from('umlagepraxis')
    .select('kostenart_id, schluessel, gilt_ab_jahr, grundanteil_hundertstel, herkunft, quelle_beleg_id, bestaetigt_am, begruendung, einheit_id')
    .eq('objekt_id', objektId);
  if (zeilen.error) return fehler('serverfehler', `Umlagepraxis lesen: ${zeilen.error.message}`);

  const arten = await client.from('kostenart').select('id, code');
  if (arten.error) return fehler('serverfehler', `Katalog lesen: ${arten.error.message}`);
  const codeNach = new Map((arten.data as { id: string; code: string }[]).map((k) => [k.id, k.code]));

  const alle: GeltendeZeile[] = (zeilen.data as Record<string, unknown>[])
    .map((z) => ({
      kostenartCode: codeNach.get(z.kostenart_id as string) ?? '',
      schluessel: z.schluessel as Umlageschluessel,
      giltAbJahr: Number(z.gilt_ab_jahr),
      grundanteilHundertstel: alsZahl(z.grundanteil_hundertstel),
      herkunft: z.herkunft as Herkunft,
      quelleBelegId: (z.quelle_beleg_id as string | null) ?? null,
      einheitId: (z.einheit_id as string | null) ?? null,
      bestaetigtAm: String(z.bestaetigt_am),
      begruendung: String(z.begruendung ?? ''),
    }))
    .filter((z) => z.kostenartCode !== '');

  // Die Auswahlregel steht in lib/umlagepraxis.ts und nicht hier: sie ist rein
  // und dort gepruefft. Eine Abfrage mit "das groesste Jahr je Kostenart" waere
  // in SQL moeglich und an zwei Orten zu pflegen.
  return geltendeFuer(jahr, alle);
}

/**
 * Was fuer ein Haus gilt, zum Anzeigen. Der Lesezugang aus ADR 0146.
 *
 * **Warum das Jahr freiwillig ist.** "Die geltende Praxis" ist ohne Stichjahr
 * nicht beantwortbar: die Tabelle fuehrt je Kostenart mehrere Zeilen mit
 * `gilt_ab_jahr`, und welche davon gilt, haengt daran, wonach gefragt wird.
 * Fehlt die Angabe, ist das laufende Kalenderjahr gemeint — und die Antwort
 * sagt ausdruecklich, welches Jahr sie genommen hat, damit "geltend" nicht
 * geraten werden muss.
 *
 * Die Uhr steht hier und nicht in der Route: eine Durchreiche entscheidet
 * nichts (ADR 0045), und "welches Jahr ist gemeint" ist eine Entscheidung.
 *
 * Seit ADR 0254 kommen die Vorlagen je Kostenart dazu: was die Rechnungsseite
 * vorbelegt (bestaetigte Praxis, sonst die alte Abrechnung, auch ohne
 * bestaetigten Umlage-Schritt) und was sie nur anbietet (Katalog). Das Jahr
 * waehlt dabei nur die Praxis; die alte Abrechnung ist immer die juengste.
 * Mit `belegId` belegt eine Messdienstabrechnung mit Betraegen je Einheit
 * Heizung und Warmwasser mit `externe_abrechnung` vor.
 */
export async function praxisstand(
  angemeldet: Angemeldet,
  objektId: string,
  jahr?: number,
  /** Der Beleg, auf dem vorbelegt wird. Nur fuer Heizung und Warmwasser von Belang (ADR 0254, 2a). */
  belegId?: string,
): Promise<Praxisstand | Fehler> {
  const stichjahr = jahr ?? laufendesJahr();
  if (!Number.isSafeInteger(stichjahr) || stichjahr < 1900 || stichjahr > 2200) {
    return absage('rumpf_ungueltig', 'kein_jahr', { jahr }, 'jahr');
  }

  const zeilen = await geltendePraxis(angemeldet, objektId, stichjahr);
  if (!Array.isArray(zeilen)) return zeilen;

  // Was die Rechnungsseite vorbelegt und was sie nur anbietet, je Kostenart
  // des Katalogs (ADR 0254). Die bestaetigte Praxis geht vor, dann die alte
  // Abrechnung; der Katalog belegt nie vor.
  const grundlagen = await ladeVorlagengrundlagen(angemeldet, [objektId]);
  if (!(grundlagen instanceof Map)) return grundlagen;
  const beleg = belegId === undefined ? undefined : await ladeBelegzusammenhang(angemeldet, belegId, objektId);
  if (beleg !== undefined && 'ok' in beleg) return beleg;
  // Was die juengste Rechnung je Kostenart herausgenommen und gezaehlt hat
  // (ADR 0510, Punkt 4), ohne den Beleg, auf dem vorbelegt wird.
  const [frueher, arten, wohnungen] = await Promise.all([
    angemeldet.client.from('kostenposition')
      .select('beleg_id, kostenart_id, leistungszeitraum_bis, ohne_einheiten, anteile_bezeichnung')
      .eq('objekt_id', objektId).order('leistungszeitraum_bis', { ascending: false }).limit(2000),
    angemeldet.client.from('kostenart').select('id, code'),
    angemeldet.client.from('einheit').select('id').eq('objekt_id', objektId),
  ]);
  if (frueher.error) return fehler('serverfehler', `Frühere Rechnungen lesen: ${frueher.error.message}`);
  if (arten.error) return fehler('serverfehler', `Katalog lesen: ${arten.error.message}`);
  if (wohnungen.error) return fehler('serverfehler', `Einheiten lesen: ${wohnungen.error.message}`);
  const zuletzt = zuletztJeKostenart(
    frueher.data.filter((z) => z.beleg_id !== belegId),
    new Map(arten.data.map((a) => [a.id, a.code])),
    new Set(wohnungen.data.map((e) => e.id)),
  );
  const vorlagen = schluesselvorlagen(KATALOG.map((k) => k.code), grundlagen.get(objektId)!, stichjahr, beleg)
    .map(alsVertragsvorlage)
    .map((v) => ({ ...v, zuletzt: zuletzt.get(v.kostenart_code) ?? null }));

  return { ok: true, objekt_id: objektId, jahr: stichjahr, zeilen, vorlagen };
}

export type PraxisUebernahmeantwort = PraxisUebernommen | MaengelGefunden | Fehler;

// Die Pruefung der bestaetigten Praxis steht seit dem 2026-10-05 in
// lib/praxismaengel.ts, rein und ohne Serverbezug: der Nachbau in
// app/anbindung/mock.ts ruft dieselbe Funktion, statt sie nachzuschreiben.
// Hier weitergereicht, damit bestehende Aufrufer und Tests bleiben. → #657
export { praxismaengel };

/**
 * Aus der bestaetigten Zusammenfassung wird die Umlagepraxis des Hauses.
 *
 * **Das ist die Handlung, die ADR 0097 verlangt.** Vor ihr steht in
 * `umlagepraxis` keine Zeile, und nach ihr steht dort, was der Vermieter
 * gesehen und begruendet hat — nicht, was ein Modell gelesen hat.
 */
export async function uebernimmPraxis(
  angemeldet: Angemeldet,
  objektId: string,
  eingang: PraxisUebernahmeeingabe,
): Promise<PraxisUebernahmeantwort> {
  const { client } = angemeldet;

  const maengel = praxismaengel(eingang);
  if (maengel.length) return alsMaengel(maengel);

  const codes = [...new Set(eingang.zeilen.map((z) => z.kostenart_code))];
  const arten = await client.from('kostenart').select('id, code').in('code', codes);
  if (arten.error) return fehler('serverfehler', `Kostenarten lesen: ${arten.error.message}`);
  const kennung = new Map((arten.data as { id: string; code: string }[]).map((a) => [a.code, a.id]));

  const unbekannt = codes.filter((c) => !kennung.has(c));
  if (unbekannt.length) {
    return alsMaengel(unbekannt.map((c) => `"${c}" gibt es im Kostenartkatalog nicht.`));
  }

  // Eine Zeile aus einer Abrechnung nur, wenn diese Abrechnung bei diesem
  // Objekt uebernommen ist (ADR 0391, #942): aus einer fremden, einer im
  // Archiv oder einer anderen Objekts entsteht hier keine Praxis. Der
  // Vorschlag der Umlage nennt nur solche (`praxisvorschlag`).
  const quellen = [...new Set(eingang.zeilen
    .filter((z) => z.herkunft === 'eigene_abrechnung' && (z.quelle_beleg_id ?? null) !== null)
    .map((z) => z.quelle_beleg_id as string))];
  if (quellen.length) {
    const hier = await client.from('eigene_abrechnung').select('beleg_id').eq('objekt_id', objektId).in('beleg_id', quellen);
    if (hier.error) return fehler('serverfehler', `Abrechnungen lesen: ${hier.error.message}`);
    const da = new Set((hier.data as { beleg_id: string }[]).map((z) => z.beleg_id));
    if (quellen.some((q) => !da.has(q))) {
      return absage('zustand_unmoeglich', 'praxis_aus_fremder_abrechnung', {});
    }
  }

  // Die Wohnung einer Direktzuordnung gehoert zu diesem Haus (ADR 0280,
  // Punkt 6). Dass sie eine eigene ist, prueft auch die Zugriffsregel
  // (Migration 0088); das Haus nur hier, wie beim Vorwegabzug.
  const wohnungen = [...new Set(eingang.zeilen.map((z) => z.einheit_id ?? null).filter((w): w is string => w !== null))];
  if (wohnungen.length) {
    const gefunden = await client.from('einheit').select('id').eq('objekt_id', objektId).in('id', wohnungen);
    if (gefunden.error) return fehler('serverfehler', `Einheiten lesen: ${gefunden.error.message}`);
    const da = new Set((gefunden.data as { id: string }[]).map((e) => e.id));
    if (wohnungen.some((w) => !da.has(w))) {
      return alsMaengel(['Die Einheit gehört nicht zu diesem Objekt.']);
    }
  }

  // Dieselbe Kostenart mit demselben Schluessel einmal, siehe
  // `praxismaengel`. Mit verschiedenem ist sie dort schon abgewiesen.
  const einmal = eingang.zeilen.filter((z, i) =>
    eingang.zeilen.findIndex((y) => y.kostenart_code === z.kostenart_code) === i);

  const zeilen = einmal.map((z) => ({
    benutzer_id: angemeldet.benutzerId,
    objekt_id: objektId,
    kostenart_id: kennung.get(z.kostenart_code)!,
    gilt_ab_jahr: eingang.jahr,
    schluessel: z.schluessel,
    grundanteil_hundertstel: z.grundanteil_hundertstel ?? null,
    herkunft: z.herkunft,
    quelle_beleg_id: z.quelle_beleg_id ?? null,
    begruendung: z.begruendung,
    // Ausdruecklich null bei jedem anderen Schluessel: das Upsert berichtigt
    // sonst den Schluessel und liesse die alte Wohnung stehen.
    einheit_id: z.schluessel === 'direktzuordnung' ? z.einheit_id ?? null : null,
  }));

  // Ein zweiter Durchgang fuer dasselbe Jahr berichtigt, statt danebenzulegen:
  // die Bedingung (objekt_id, kostenart_id, gilt_ab_jahr) laesst nur eine
  // Zeile zu, und der Vermieter soll seine Entscheidung aendern duerfen, ohne
  // vorher etwas loeschen zu muessen. Aeltere Jahre bleiben unberuehrt — genau
  // daran haengt, dass ein Schluesselwechsel spaeter noch feststellbar ist.
  const geschrieben = await client.from('umlagepraxis')
    .upsert(zeilen, { onConflict: 'objekt_id,kostenart_id,gilt_ab_jahr' });
  if (geschrieben.error) {
    return fehler('serverfehler', `Umlagepraxis schreiben: ${geschrieben.error.message}`);
  }

  // Die Bestaetigung gilt auch fuer die Blaetter, aus denen die Praxis
  // abgeleitet ist (ADR 0216, Punkt 2): ein Blatt dieses Hauses und Jahres,
  // das ungeprueft uebernommen ist, wird geprueft. Dieselbe Auswahl wie im
  // Vorschlag -- das Jahr ist das des Zeitraumendes.
  //
  // **Aber nur, was die Anfrage als gesehen nennt** (Durchsicht von #509,
  // 2026-09-30). Bis dahin wurde jedes offene Blatt bestaetigt, auch eines,
  // das erst nach dem Oeffnen der Seite dazugekommen war und das niemand
  // gesehen hatte. Ohne `gesehene_blaetter` wird keines bestaetigt.
  //
  // Eine genannte Kennung, die hier nicht offen ist -- fremdes Haus, anderes
  // Jahr, schon geprueft, gar kein Blatt --, wird uebergangen und nicht
  // abgelehnt. Die Schnittmenge kann nur weniger bestaetigen als die Anfrage
  // nennt, nie mehr, und nie ein Blatt, das nicht genannt ist. Eine Absage
  // schuetzte vor nichts Weiterem, liesse aber die Bestaetigung der Umlage
  // scheitern, sobald ein Blatt inzwischen anderswo bestaetigt wurde; und
  // die Praxis ist oben schon geschrieben. Was bestaetigt ist, nennt die
  // Antwort in `bestaetigte_blaetter`.
  const gesehen = new Set(eingang.gesehene_blaetter ?? []);
  const offen = gesehen.size === 0 ? [] : await ungepruefteBlaetter(angemeldet, objektId, eingang.jahr);
  if (!Array.isArray(offen)) return offen;
  const bestaetigt: string[] = [];
  for (const kopfId of offen.filter((k) => gesehen.has(k))) {
    const blatt = await bestaetigeAbrechnung(angemeldet, kopfId);
    if (!blatt.ok) return blatt;
    if (blatt.umgestellt) bestaetigt.push(kopfId);
  }

  return {
    ok: true, objekt_id: objektId, jahr: eingang.jahr, zeilen: zeilen.length, bestaetigte_blaetter: bestaetigt,
  };
}

/**
 * Die Blaetter eines Hauses und Jahres, die ungeprueft uebernommen sind.
 * ADR 0216. Das Jahr ist das des Zeitraumendes, wie in `praxisvorschlag`.
 */
async function ungepruefteBlaetter(
  angemeldet: Angemeldet,
  objektId: string,
  jahr: number,
): Promise<string[] | Fehler> {
  const { client } = angemeldet;
  const koepfe = await client.from('eigene_abrechnung')
    .select('beleg_id, zeitraum_bis').eq('objekt_id', objektId);
  if (koepfe.error) return fehler('serverfehler', `Abrechnungen lesen: ${koepfe.error.message}`);
  const imJahr = (koepfe.data as { beleg_id: string; zeitraum_bis: string }[])
    .filter((k) => String(k.zeitraum_bis ?? '').slice(0, 4) === String(jahr))
    .map((k) => k.beleg_id);
  if (imJahr.length === 0) return [];

  const belege = await client.from('beleg').select('id')
    .in('id', imJahr).eq('vom_nutzer_geprueft', false).not('automatisch_uebernommen_am', 'is', null);
  if (belege.error) return fehler('serverfehler', `Blaetter lesen: ${belege.error.message}`);
  return (belege.data as { id: string }[]).map((b) => b.id);
}

function alsZahl(wert: unknown): number | null {
  if (wert === null || wert === undefined) return null;
  const zahl = Number(wert);
  return Number.isFinite(zahl) ? zahl : null;
}

function inHundertstel(wert: unknown): number | null {
  const zahl = alsZahl(wert);
  return zahl === null ? null : Math.round(zahl * 100);
}

function inZehntausendstel(wert: unknown): number | null {
  const zahl = alsZahl(wert);
  return zahl === null ? null : Math.round(zahl * 10_000);
}

// --- Nutzungszeitraum (ADR 0272) ----------------------------------------------

/**
 * Was am Nutzungszeitraum einer eigenen Abrechnung nicht stimmt. ADR 0272.
 * Rein. Beide oder keiner, echte Daten, im Abrechnungszeitraum.
 */
export function nutzungsmaengel(nutzungVon: unknown, nutzungBis: unknown, von: string, bis: string): string[] {
  const fehlt = (w: unknown) => w === null || w === undefined;
  if (fehlt(nutzungVon) && fehlt(nutzungBis)) return [];
  if (fehlt(nutzungVon) || fehlt(nutzungBis)) {
    return ['Der Nutzungszeitraum braucht Anfang und Ende, oder bleibt ganz leer.'];
  }
  if (typeof nutzungVon !== 'string' || typeof nutzungBis !== 'string'
    || !istDatum(nutzungVon) || !istDatum(nutzungBis)) {
    return ['Der Nutzungszeitraum ist kein Zeitraum.'];
  }
  if (nutzungBis < nutzungVon) return ['Das Ende des Nutzungszeitraums liegt vor seinem Anfang.'];
  if (nutzungVon < von || nutzungBis > bis) {
    return ['Der Nutzungszeitraum liegt nicht im Abrechnungszeitraum.'];
  }
  return [];
}

/** Abrechnungszeitraum und Nutzungszeitraum eines Blattes. */
export type Nutzung = {
  zeitraum_von: string;
  zeitraum_bis: string;
  nutzung_von: string | null;
  nutzung_bis: string | null;
};

/**
 * Ob zwei Abrechnungen derselben Einheit einander im Weg stehen: derselbe
 * Abrechnungszeitraum, und die Nutzungszeitraeume ueberschneiden sich. Ohne
 * Nutzungszeitraum gilt der ganze. Dieselbe Regel wie der Ausschluss
 * `ea_je_wohnung_und_nutzung_einmal` (Migration 0086). Rein. ADR 0272.
 */
export function stehenImWeg(a: Nutzung, b: Nutzung): boolean {
  if (a.zeitraum_von !== b.zeitraum_von || a.zeitraum_bis !== b.zeitraum_bis) return false;
  const aVon = a.nutzung_von ?? a.zeitraum_von;
  const aBis = a.nutzung_bis ?? a.zeitraum_bis;
  const bVon = b.nutzung_von ?? b.zeitraum_von;
  const bBis = b.nutzung_bis ?? b.zeitraum_bis;
  return aVon <= bBis && bVon <= aBis;
}

/** "01.01.2024" aus "2024-01-01". */
function tagAus(iso: string): string {
  return `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}`;
}

/**
 * Die Absage, wenn eine Abrechnung derselben Einheit schon dasteht. Sie nennt
 * die vorhandene und beide Wege (ADR 0272, Punkt 4).
 */
export function abrechnungSchonDa(vorhanden: Nutzung & { dateiname: string | null }): string {
  const zeit = vorhanden.nutzung_von && vorhanden.nutzung_bis
    ? `den Nutzungszeitraum ${tagAus(vorhanden.nutzung_von)} bis ${tagAus(vorhanden.nutzung_bis)}`
    : `den Zeitraum ${tagAus(vorhanden.zeitraum_von)} bis ${tagAus(vorhanden.zeitraum_bis)}`;
  const datei = vorhanden.dateiname ? ` („${vorhanden.dateiname}“)` : '';
  return `Für diese Einheit ist für ${zeit} schon eine Abrechnung übernommen${datei}. `
    + 'Ist diese hier eine berichtigte Fassung, nehmen Sie die Übernahme der alten zurück. '
    + 'Gehört sie zu einem anderen Mieter, tragen Sie seinen Nutzungszeitraum ein.';
}

/**
 * Die Abrechnung derselben Einheit, die der genannten im Weg steht, oder
 * null. Vorher und nicht der Datenbank ueberlassen: deren Absage kaeme als
 * Serverfehler an und naennte nichts (Issue #632).
 *
 * `ohneEinheit` sagt, ob "keine Einheit gewaehlt" als dieselbe Einheit zaehlt.
 * Die Datenbank laesst solche Blaetter frei; die Berichtigung hat sie seit
 * ADR 0263 trotzdem abgewiesen, und dabei bleibt es.
 */
async function imWeg(
  angemeldet: Angemeldet,
  neu: Nutzung & { objekt_id: string; einheit_id: string | null },
  ausser: string | null,
  ohneEinheit: boolean,
): Promise<(Nutzung & { dateiname: string | null }) | null | Fehler> {
  if (neu.einheit_id === null && !ohneEinheit) return null;
  const { client } = angemeldet;
  let frage = client.from('eigene_abrechnung')
    .select('id, beleg_id, zeitraum_von, zeitraum_bis, nutzung_von, nutzung_bis')
    .eq('objekt_id', neu.objekt_id).eq('zeitraum_von', neu.zeitraum_von).eq('zeitraum_bis', neu.zeitraum_bis);
  frage = neu.einheit_id === null ? frage.is('einheit_id', null) : frage.eq('einheit_id', neu.einheit_id);
  if (ausser !== null) frage = frage.neq('id', ausser);
  const da = await frage;
  if (da.error) return fehler('serverfehler', `Abrechnungen lesen: ${da.error.message}`);
  const treffer = (da.data as (Nutzung & { id: string; beleg_id: string })[])
    .find((z) => z.id !== ausser && stehenImWeg(z, neu));
  if (!treffer) return null;
  const datei = await client.from('beleg').select('original_dateiname').eq('id', treffer.beleg_id).maybeSingle();
  const dateiname = (datei.data as { original_dateiname?: string | null } | null)?.original_dateiname ?? null;
  return {
    zeitraum_von: treffer.zeitraum_von,
    zeitraum_bis: treffer.zeitraum_bis,
    nutzung_von: treffer.nutzung_von,
    nutzung_bis: treffer.nutzung_bis,
    dateiname,
  };
}

// --- Nach dem Lesen, ADR 0279 -------------------------------------------------
//
// Issue #656. Bis zum 2026-10-05 uebernahm nur die Pruefseite der Einrichtung
// eine klar gelesene Abrechnung ohne Karte, beim Oeffnen. Im Testlauf vom
// 2026-10-04 oeffnete sie niemand: das Lesen dauerte 55 Sekunden, und die
// Einrichtung ging weiter. Jetzt geschieht es am Server, im Anschluss an jedes
// Lesen, gleich welche Seite es angestossen hat.

/**
 * Die gelesene Anschrift des Objekts, wie `sucheHaus` sie liest. Seit
 * ADR 0391 in lib/fremde-abrechnung.ts, weil Liste und Abloesung sie auch
 * brauchen; hier weitergereicht, damit jeder bestehende Import bleibt.
 *
 * Bis zum 2026-10-05 ging sie als Text durch die Suche im freien Text einer
 * Rechnung (`vorschlagAusText`). Die Felder sind gelesen wie beim Vertrag,
 * also werden sie verglichen wie beim Vertrag (`sucheHausZumVertrag`,
 * Issue #729).
 */
export { anschriftDerAbrechnung };

/**
 * Das Objekt zur gelesenen Anschrift, wie die Pruefseite es bekommt
 * (`Abrechnungsvorschlag.objekt_erkennung`). Rein. Issue #729.
 *
 * Null heisst eines von zweien, und die Seite unterscheidet sie an
 * `objekt_id`: am Dokument steht schon ein Objekt (dann gilt es, und es gibt
 * nichts zu erkennen), oder der Bestand liess sich nicht lesen (`bestand`
 * null). Ist keine Anschrift gelesen, ist die Antwort nicht null, sondern
 * "nicht sicher" ohne Kandidat, mit dem Satz dazu.
 */
export function objektErkennungDerKarte(
  amBlatt: string | null,
  g: Pick<GepruefteEigeneAbrechnung, 'objektStrasse' | 'objektHausnummer' | 'objektPlz' | 'objektOrt'>,
  bestand: readonly Hauskandidat[] | null,
): Erkennung | null {
  if (amBlatt !== null || bestand === null) return null;
  return erkenneHaus(anschriftDerAbrechnung(g), bestand, 'Die Abrechnung');
}

// --- Das Objekt einer Abrechnung ohne Objekt (ADR 0485, Punkt 1) -------------
//
// Eine Regel fuer drei Wege: die Stapelzuordnung nach „Objekt anlegen“, das
// Objekt ohne Karte nach dem Lesen (`hausOhneKarte`) und den Grund auf der
// Pruefseite (`ohne_objekt_grund`). Lasse am 2026-11-11: „wenn es nur eine
// einheit an der addresse gibt dann brauchen wir den mieternamen nicht. Wenn
// es mehrere gibt dann muss der Mietername oder die Lage eindeutig
// uebereinstimmen“ (ADR 0491, aendert ADR 0485 Punkt 1).

/** Was die Regel vom Kandidaten braucht: seine Einheiten ohne Garagen (ADR 0346) und ihre Mietverhaeltnisse. */
export type Objektzeichen = {
  einheiten: readonly Einheitszeile[];
  mietverhaeltnisse: readonly MietverhaeltnisMitMietern[];
};

/**
 * Was die Regel von einer eigenen Abrechnung braucht. Gelesen wird mit
 * denselben Teilen wie die Karte.
 */
export type AbrechnungImStapel = {
  /**
   * Die Anschrift aus den Feldern (`anschriftDerAbrechnung`) nach der Regel
   * aus ADR 0228 (`erkenneHaus`), nie aus dem freien Text. Null, wenn keine
   * gelesen ist.
   */
  erkennung: Hauserkennung | null;
  /** Die gelesene Lage der Einheit (`einheitBezeichnung`). */
  lage: string | null;
  /** Die Mieter vom Blatt, nur zum Vergleich und nie abgelegt (ADR 0324). */
  namen: readonly NameVomBlatt[];
  /** Nutzungs- vor Abrechnungszeitraum, wie bei der Wahl der Einheit (`namenszeichen`). */
  zeitraum: { von: string | null; bis: string | null };
  /** Der Kandidat der Erkennung; leer ohne Kandidat, null, wenn er nicht zu lesen ist. */
  objekt: Objektzeichen | null;
};

/**
 * Wohin ein Dokument geht, oder warum es ohne Objekt bleibt. `grund` null ohne
 * Objekt: es liess sich nicht feststellen.
 */
export type Stapelziel = { objekt_id: string; grund: null } | { objekt_id: null; grund: Stapelgrund | null };

const ohneObjekt = (grund: Stapelgrund | null): Stapelziel => ({ objekt_id: null, grund });

const KEIN_OBJEKT: Objektzeichen = { einheiten: [], mietverhaeltnisse: [] };

/** Der Zeitraum, in dem ein Mieter vom Blatt wohnen muss: Nutzungs- vor Abrechnungszeitraum. Rein. */
export function zeitraumDerAbrechnung(
  g: Partial<Pick<GepruefteEigeneAbrechnung, 'von' | 'bis' | 'nutzungVon' | 'nutzungBis'>>,
): { von: string | null; bis: string | null } {
  return { von: g.nutzungVon ?? g.von ?? null, bis: g.nutzungBis ?? g.bis ?? null };
}

/**
 * Das Objekt einer eigenen Abrechnung ohne Objekt am Dokument (ADR 0485,
 * Punkt 1, geaendert durch ADR 0491). Rein.
 *
 * Die Anschrift aus den Feldern passt `sicher` zu genau einem Objekt und haelt
 * die Grenze ohne Pruefseite (`hausOhnePruefseite`: weder Postleitzahl noch
 * Strasse weichen ab, ein anderer Ort nur als dieselbe Stadt; wie
 * `erkanntesObjekt`, ADR 0391). Hat dieses Objekt genau eine Einheit (ohne
 * Garagen), genuegt das, solange auf der Abrechnung kein Mietername lesbar
 * ist; steht einer da, der zu keinem Mieter dort im Zeitraum passt
 * (`trifftEinenMieter`), `mieter_passt_nicht`, bei einer wie bei mehreren
 * Einheiten (ADR 0491, Lasse 2026-11-11). Hat es mehrere, muss der Mietername
 * oder die gelesene Lage eindeutig zu einer Einheit passen
 * (`erkenneEinheitMitNamen` sicher ueber den Namen oder eine nicht leere
 * Lage; die einzige vermietete Einheit allein genuegt nicht); sonst
 * `einheit_nicht_eindeutig`.
 *
 * Sonst der Grund: keine Anschrift gelesen; sie passt zu mehreren; sicher, aber
 * mit einer Abweichung, die anhaelt, `anschrift_nicht_sicher`. Passt sie nur
 * ungefaehr, sagen Name und Lage, ob das Objekt nur ungefaehr erkannt
 * (`anschrift_nicht_sicher`: ein Mieter dort traegt den Namen, oder die Lage
 * trifft eine Einheit dort) oder nicht angelegt ist (Lasse, 2026-11-10: das Nachbarhaus mit anderer Unternummer);
 * zu keinem Objekt passt sie: nicht angelegt. Laesst sich der Kandidat nicht
 * lesen, ohne Grund.
 */
export function zielDerAbrechnung(a: AbrechnungImStapel): Stapelziel {
  const e = a.erkennung;
  if (e === null) return ohneObjekt('keine_anschrift');
  if (e.antwort === 'mehrere') return ohneObjekt('mehrere_objekte');
  if (e.kandidat === null) return ohneObjekt('objekt_nicht_angelegt');
  if (a.objekt === null) return ohneObjekt(null);
  const trifft = trifftEinenMieter(a.namen, a.objekt.mietverhaeltnisse, a.zeitraum);
  // Nur ungefaehr: der Kandidat bleibt, wenn Name oder Lage zu einer Einheit dort passen (ADR 0491).
  if (e.antwort !== 'sicher') return ohneObjekt(trifft || lageTraegt(a, a.objekt) ? 'anschrift_nicht_sicher' : 'objekt_nicht_angelegt');
  if (!hausOhnePruefseite(e).darf) return ohneObjekt('anschrift_nicht_sicher');
  // Ein lesbarer Name, der zu keinem Mieter des Objekts passt, haelt an, bei einer Einheit wie bei
  // mehreren; die Rueckfrage nennt dann kein Objekt (ADR 0491).
  if (a.namen.length > 0 && !trifft) return ohneObjekt('mieter_passt_nicht');
  if (a.objekt.einheiten.length === 1) return { objekt_id: e.kandidat, grund: null };
  // Bei mehreren nur Name oder gelesene Lage, nicht die einzige vermietete Einheit (ADR 0491).
  const zeichen = a.namen.length === 0 ? null : { namen: a.namen, mietverhaeltnisse: a.objekt.mietverhaeltnisse, zeitraum: a.zeitraum };
  const { erkennung, grund } = erkenneEinheitMitNamen(a.objekt.einheiten, a.lage, zeichen);
  const eindeutig = erkennung.antwort === 'sicher' && (grund === 'name' || (grund === 'bezeichnung' && (a.lage ?? '').trim() !== ''));
  return eindeutig ? { objekt_id: e.kandidat, grund: null } : ohneObjekt('einheit_nicht_eindeutig');
}

/** Ob die gelesene Lage, nicht leer, sicher eine Einheit des Objekts trifft. Rein. */
function lageTraegt(a: Pick<AbrechnungImStapel, 'lage'>, objekt: Objektzeichen): boolean {
  return (a.lage ?? '').trim() !== '' && erkenneEinheitMitNamen(objekt.einheiten, a.lage, null).erkennung.antwort === 'sicher';
}

/**
 * Ob die Rueckfrage zum Objekt ohne Objekt am Dokument ohne Kandidaten fragt
 * (ADR 0491): das Objekt ist nicht angelegt, oder ein lesbarer Mietername passt
 * zu keinem Mieter des Kandidaten, bei einer wie bei mehreren Einheiten. Sonst hiesse ein Ja, die Abrechnung des
 * Nachbarhauses beim Reihenhaus zu uebernehmen. Passt die Anschrift und ist
 * nur die Einheit nicht eindeutig, oder passt sie nur ungefaehr und der Name
 * traegt den Kandidaten, bleibt er. Rein.
 */
export function rueckfrageOhneKandidat(grund: Stapelgrund | null): boolean {
  return grund === 'objekt_nicht_angelegt' || grund === 'mieter_passt_nicht';
}

/**
 * Eine eigene Abrechnung des Stapels, wie `zielDerAbrechnung` sie braucht.
 * Null, wenn sie keine gelesene eigene Abrechnung ist. Den Kandidaten laedt
 * `jeObjekt` einmal je Aufruf der Zuordnung, wie `wohnungenDerBlaetter` die
 * Mieter eines Hauses.
 */
export async function abrechnungImStapel(
  angemeldet: Angemeldet,
  kopfId: string,
  bestand: readonly Hauskandidat[],
  jeObjekt: Map<string, Promise<Objektzeichen | null>>,
): Promise<AbrechnungImStapel | null> {
  const gelesen = await liesGepruefte(angemeldet, kopfId);
  if (!('ok' in gelesen) || !gelesen.ok) return null;
  const g = gelesen.geprueft;
  const anschrift = anschriftDerAbrechnung(g);
  const erkennung = anschrift === null ? null : erkenneHaus(anschrift, bestand, 'Die Abrechnung');
  const kandidat = erkennung === null || erkennung.antwort === 'mehrere' ? null : erkennung.kandidat;
  let objekt: Objektzeichen | null = KEIN_OBJEKT;
  if (kandidat !== null) {
    if (!jeObjekt.has(kandidat)) jeObjekt.set(kandidat, objektzeichen(angemeldet, kandidat));
    objekt = (await jeObjekt.get(kandidat)) ?? null;
  }
  return { erkennung, lage: g.einheitBezeichnung, namen: g.mieter ?? [], zeitraum: zeitraumDerAbrechnung(g), objekt };
}

/**
 * Der Grund, aus dem eine Abrechnung ohne Objekt am Dokument keines bekommt,
 * mit Kennung und Satz aus dem Katalog, fuer die Pruefseite. Null, wenn die
 * Regel ein Objekt ergibt oder sich kein Grund feststellen laesst.
 */
async function grundOhneObjekt(
  angemeldet: Angemeldet,
  g: GepruefteEigeneAbrechnung,
  erkennung: Hauserkennung | null,
): Promise<{ kennung: Stapelgrund; satz: string } | null> {
  const kandidat = erkennung === null || erkennung.antwort === 'mehrere' ? null : erkennung.kandidat;
  const objekt = kandidat === null ? KEIN_OBJEKT : await objektzeichen(angemeldet, kandidat);
  const { grund } = zielDerAbrechnung({ erkennung, lage: g.einheitBezeichnung, namen: g.mieter ?? [], zeitraum: zeitraumDerAbrechnung(g), objekt });
  return grund === null ? null : { kennung: grund, satz: satzZu(grund, {}) };
}

/** Die Einheiten eines Objekts ohne Garagen und ihre Mietverhaeltnisse mit Mietern. Null, wenn nicht zu lesen. */
async function objektzeichen(angemeldet: Angemeldet, objektId: string): Promise<Objektzeichen | null> {
  const einheiten = await angemeldet.client.from('einheit')
    .select('id, bezeichnung, wird_vermietet, etage, nutzungsart').eq('objekt_id', objektId);
  if (einheiten.error) return null;
  const liste = einheitszeilen(ohneGaragen((einheiten.data ?? []) as { id: string; nutzungsart: string | null }[]));
  const mietverhaeltnisse = await ladeMietverhaeltnisseMitMietern(angemeldet, liste.map((e) => e.id));
  return mietverhaeltnisse === null ? null : { einheiten: liste, mietverhaeltnisse };
}

/**
 * Ob das Haus am Blatt einem anderen widerspricht, auf das die gelesene
 * Anschrift passt. Rein. Durchsicht 1 zu E2, 2026-10-05.
 *
 * Widerspruch heisst: die Erkennung nennt sicher ein anderes Haus, oder es
 * passen mehrere und das am Blatt ist nicht darunter. Ist keines sicher,
 * widerspricht nichts: die Anschrift kann am Objekt anders stehen. Seit
 * Issue #729 an der Erkennung (ADR 0294) statt am Objektvorschlag; die Faelle
 * sind dieselben.
 */
export function hausWeichtAb(amBlatt: string, erkennung: Erkennung): boolean {
  if (erkennung.antwort === 'sicher') return erkennung.kandidat !== amBlatt;
  if (erkennung.antwort === 'mehrere') return !erkennung.kandidaten.includes(amBlatt);
  return false;
}

/**
 * Das Haus, das ohne Blick gelten darf: das am Blatt, oder das, das der
 * Server selbst aus der gelesenen Anschrift erkennt. `haus` null: keines,
 * dann braucht es die Karte. Rein; den Bestand holt `hausOhneBlick`.
 *
 * Die Einrichtung legt Abrechnungen ohne Haus ab, weil die Anschrift auf
 * ihnen steht (ADR 0204). Ohne diese Erkennung kaeme dort keine Abrechnung
 * ohne Karte durch.
 *
 * - **Ohne Haus am Blatt** gilt die Grenze aus `hausOhnePruefseite`
 *   (ADR 0294, an einer Stelle mit dem Mietvertrag): sicher, und weder
 *   Postleitzahl noch Strasse weichen ab. Ohne Kandidaten legt die Abrechnung
 *   kein Objekt an und braucht die Karte; ohne lesbaren Bestand ebenso. Seit
 *   ADR 0491 dieselbe Regel wie im Stapel
 *   (`zielDerAbrechnung`): hat das Objekt mehrere Einheiten, muss der
 *   Mietername oder die Lage eindeutig zu einer passen. Ohne die Einheiten
 *   des Kandidaten (`objekt` null) keines.
 * - **Auch das Haus am Blatt wird gegen die Anschrift gehalten**: passt sie
 *   sicher auf ein anderes Haus, auf mehrere ohne dieses, oder seit ADR 0391
 *   auf gar keines, steht in `gruende` 'objekt_weicht_ab', und es gibt die
 *   Rueckfrage oder die Karte. Sonst nennte der Satz
 *   das Haus, unter dem hochgeladen wurde, als "zuverlaessig gelesen", obwohl
 *   das Blatt ein anderes meint.
 */
export function hausOhneKarte(
  amBlatt: string | null,
  g: Pick<GepruefteEigeneAbrechnung, 'objektStrasse' | 'objektHausnummer' | 'objektPlz' | 'objektOrt'>
    & Partial<Pick<GepruefteEigeneAbrechnung, 'mieter' | 'von' | 'bis' | 'nutzungVon' | 'nutzungBis' | 'einheitBezeichnung'>>,
  bestand: readonly Hauskandidat[] | null,
  /** Die Einheiten und Mietverhaeltnisse des erkannten Objekts; nur ohne Objekt am Dokument gebraucht. */
  objekt: Objektzeichen | null = null,
): { haus: string | null; gruende: string[] } {
  const anschrift = anschriftDerAbrechnung(g);
  if (anschrift === null) return { haus: amBlatt, gruende: [] };
  const erkennung = bestand === null ? null : erkenneHaus(anschrift, bestand, 'Die Abrechnung');
  if (amBlatt === null) {
    if (erkennung === null) return { haus: null, gruende: [] };
    const ziel = zielDerAbrechnung({
      erkennung, lage: g.einheitBezeichnung ?? null, namen: g.mieter ?? [], zeitraum: zeitraumDerAbrechnung(g), objekt,
    });
    return { haus: ziel.objekt_id, gruende: [] };
  }
  if (erkennung === null) return { haus: amBlatt, gruende: [] };
  // Passt die Anschrift zu gar keinem Objekt, auch nicht ungefaehr, gilt das
  // Objekt am Dokument ohne Blick ebenso wenig (ADR 0391, #942): sonst laege
  // die Abrechnung eines fremden Hauses still unter dem Objekt, bei dem sie
  // hochgeladen wurde. Dann fragt die Rueckfrage nach dem Objekt.
  const fremd = erkennung.antwort === 'nicht_sicher' && erkennung.kandidat === null;
  return { haus: amBlatt, gruende: hausWeichtAb(amBlatt, erkennung) || fremd ? ['objekt_weicht_ab'] : [] };
}

/**
 * Was `hausOhneBlick` liefert: `hausOhneKarte` und die Erkennung dazu, fuer die
 * Rueckfrage (ADR 0297). `grund`: ohne Objekt am Dokument, warum die Regel aus
 * ADR 0485 keines gibt (`zielDerAbrechnung`); die Rueckfrage bietet dann bei
 * `rueckfrageOhneKandidat` keinen Kandidaten an. Sonst null.
 */
type HausOhneBlick = { haus: string | null; gruende: string[]; erkennung: Hauserkennung | null; grund: Stapelgrund | null };

/**
 * `hausOhneKarte` mit dem Bestand aus der Datenbank, nur wenn eine Anschrift
 * gelesen ist. Dazu die Erkennung, aus der die Rueckfrage zum Objekt entsteht
 * (ADR 0297); null ohne gelesene Anschrift oder ohne lesbaren Bestand.
 */
async function hausOhneBlick(
  angemeldet: Angemeldet,
  kopf: Record<string, unknown>,
  g: GepruefteEigeneAbrechnung,
): Promise<HausOhneBlick> {
  const amBlatt = (kopf.objekt_id as string | null) ?? null;
  const anschrift = anschriftDerAbrechnung(g);
  const bestand = anschrift === null ? null : await ladeHauskandidaten(angemeldet);
  const erkennung = anschrift === null || bestand === null ? null : erkenneHaus(anschrift, bestand, 'Die Abrechnung');
  // Ohne Objekt am Dokument die Einheiten und Mieter des Kandidaten, auch des
  // nur ungefaehr erkannten, damit der Grund fuer die Rueckfrage feststeht
  // (ADR 0485, Durchsicht 2).
  const kandidat = amBlatt === null && erkennung !== null && erkennung.antwort !== 'mehrere' ? erkennung.kandidat : null;
  const objekt = kandidat === null ? null : await objektzeichen(angemeldet, kandidat);
  const grund = amBlatt === null && erkennung !== null
    ? zielDerAbrechnung({
      erkennung, lage: g.einheitBezeichnung, namen: g.mieter ?? [], zeitraum: zeitraumDerAbrechnung(g),
      objekt: kandidat === null ? KEIN_OBJEKT : objekt,
    }).grund
    : null;
  return { ...hausOhneKarte(amBlatt, g, bestand, objekt), erkennung, grund };
}

/**
 * Die Rueckfragen zu einer gelesenen, nicht uebernommenen Abrechnung, aus den
 * Gruenden, die sie anhalten. ADR 0297. Die eigenen Objekte werden nur
 * geholt, wenn nach dem Objekt gefragt wird.
 */
async function standDerAbrechnung(
  angemeldet: Angemeldet,
  kopf: Record<string, unknown>,
  g: GepruefteEigeneAbrechnung,
  haus: HausOhneBlick,
  gruende: readonly string[],
  /** Dieselbe Datei im Konto, wenn `gruende` 'dieselbe_datei' traegt: dann eine Frage (Issue #752). */
  doppel: DieselbeDatei | null = null,
): Promise<Rueckfragestand> {
  const antworten = liesAntworten((kopf as { hinweis_antworten?: unknown }).hinweis_antworten);
  const namen = gruende.some((grund) => HAUSGRUENDE.has(grund)) ? await ladeObjektnamen(angemeldet.client) : new Map();
  const haeuser = namen === null ? null : [...namen].map(([objekt_id, name]) => ({ objekt_id, name }));
  // Gilt der Kandidat nicht, fragt die Rueckfrage ohne ihn, mit dem Satz zum
  // Grund als Begruendung (ADR 0491).
  const ohneKandidat = rueckfrageOhneKandidat(haus.grund) && haus.grund !== null ? satzZu(haus.grund, {}) : null;
  const klaerung = hausklaerungAbrechnung(
    gruende, (kopf.objekt_id as string | null) ?? null, haus.erkennung, anschriftDerAbrechnung(g), haeuser, antworten,
    ohneKandidat,
  );
  return rueckfragenZurAbrechnung({
    gruende,
    haus: klaerung,
    gelesen: {
      zeitraum_von: g.von, zeitraum_bis: g.bis,
      gesamtkosten: g.gesamtkostenCent ?? null, vorauszahlung: g.vorauszahlungCent, saldo: g.saldoCent,
    },
    summeZeilenCent: g.saldoprobe?.summeCent ?? null,
    antworten,
    dieselbeDatei: doppel,
  });
}

/**
 * Das Objekt, das nach den Antworten gilt: das beantwortete, sonst das, das
 * ohne Blick gelten darf. Rein. ADR 0297.
 */
export function objektNachAntworten(stand: Pick<Rueckfragestand, 'rueckfragen'>, ohneFrage: string | null): string | null {
  const frage = stand.rueckfragen.find((f) => f.art === 'rueckfrage_haus');
  return frage?.antwort?.antwort === 'dieses' ? frage.antwort.wert : ohneFrage;
}

/**
 * Die Anfrage einer Uebernahme nach den Rueckfragen. Rein. ADR 0297.
 *
 * Wie `eingabeOhneKarte`, mit dem Objekt und den Werten aus den Antworten:
 * Zeitraum, Vorauszahlung und Ergebnis. Die Gesamtkosten stehen in keiner
 * Anfrage; sie gehen nur in die Gegenprobe und in den Satz.
 */
export function eingabeMitAntworten(
  g: GepruefteEigeneAbrechnung,
  objektId: string,
  stand: Pick<Rueckfragestand, 'rueckfragen'>,
): AbrechnungUebernahmeeingabe {
  const werte = beantworteteWerte(stand);
  const eingabe = eingabeOhneKarte(g, objektId);
  const zeitraum = werte.get('abrechnungszeitraum');
  if (zeitraum !== undefined) {
    const [von, bis] = zeitraum.split('/');
    eingabe.zeitraum_von = von;
    eingabe.zeitraum_bis = bis;
  }
  const vz = werte.get('vorauszahlung');
  if (vz !== undefined) eingabe.vorauszahlung_cent = Number(vz);
  const saldo = werte.get('saldo');
  if (saldo !== undefined) eingabe.saldo_cent = Number(saldo);
  return eingabe;
}

/**
 * Die Gruende ohne Blick, die eine Rueckfrage abdeckt. Ist jede beantwortet,
 * halten sie nicht mehr an: das Objekt, die Anschrift, der Zeitraum, die drei
 * Zahlen des Satzes und die Gegenproben, die nach den Antworten neu
 * entschieden sind (`rueckfragenZurAbrechnung`). ADR 0297.
 */
const VON_RUECKFRAGEN_ABGEDECKT: ReadonlySet<string> = new Set([
  ...HAUSGRUENDE, 'abrechnungszeitraum', 'gesamtkosten', 'vorauszahlung', 'saldo', 'rechenprobe', 'gesamtkosten_unstimmig',
]);

/**
 * Ob eine Anfrage ohne Blick genau die Antworten traegt: das beantwortete
 * Objekt, und Zeitraum, Vorauszahlung und Ergebnis, wie sie nach den
 * Antworten gelten. Rein. ADR 0297.
 */
export function folgtDenAntworten(
  eingang: AbrechnungUebernahmeeingabe,
  g: GepruefteEigeneAbrechnung,
  objektOhneFrage: string | null,
  stand: Pick<Rueckfragestand, 'rueckfragen'>,
): boolean {
  const objekt = objektNachAntworten(stand, objektOhneFrage);
  if (objekt === null || eingang.objekt_id !== objekt) return false;
  const soll = eingabeMitAntworten(g, objekt, stand);
  return eingang.zeitraum_von === soll.zeitraum_von && eingang.zeitraum_bis === soll.zeitraum_bis
    && (eingang.vorauszahlung_cent ?? null) === (soll.vorauszahlung_cent ?? null)
    && (eingang.saldo_cent ?? null) === (soll.saldo_cent ?? null);
}

/**
 * Die Anfrage einer Uebernahme ohne Karte, aus der Lesung. Rein.
 *
 * Jeder Wert ist der gelesene. Wo die Lesung Kostenart oder Schluessel offen
 * laesst, bleibt die Zeile dort leer; beantwortet wird es in der
 * Umlagepraxis (ADR 0268). Eine Wohnung waehlt sie nicht (ADR 0206).
 * Dieselbe Form, die `ohneBlickAbrechnung` als "nicht abgewichen" erkennt.
 */
export function eingabeOhneKarte(g: GepruefteEigeneAbrechnung, objektId: string): AbrechnungUebernahmeeingabe {
  return {
    angesehen: false,
    objekt_id: objektId,
    einheit_id: null,
    zeitraum_von: g.von ?? '',
    zeitraum_bis: g.bis ?? '',
    nutzung_von: g.nutzungVon ?? null,
    nutzung_bis: g.nutzungBis ?? null,
    gesamtflaeche_hundertstel: g.gesamtflaecheHundertstel,
    personen_gesamt_hundertstel: g.gesamtPersonenHundertstel,
    einheiten_gesamt: g.einheitenGesamt,
    bezugsgroesse_einheit_hundertstel: g.bezugsgroesseEinheitHundertstel,
    miteigentumsanteile_gesamt_zehntausendstel: g.miteigentumsanteileGesamtZehntausendstel ?? null,
    miteigentumsanteil_einheit_zehntausendstel: g.miteigentumsanteilEinheitZehntausendstel ?? null,
    vorauszahlung_cent: g.vorauszahlungCent,
    saldo_cent: g.saldoCent,
    versandt_am: g.erstelltAm,
    positionen: g.kostenarten.map(deute).map((p) => ({
      kostenart_text: p.kostenart_text,
      kostenart_code: null,
      kostenart_codes: [...gesetzteKostenarten(p)],
      schluessel_text: p.schluessel_text,
      schluessel: p.schluessel_mehrdeutig.length > 0 ? null : p.schluessel,
      grundanteil_hundertstel: p.grundanteil_hundertstel,
      gesamt_cent: p.gesamt_cent,
      betrag_einheit_cent: p.betrag_einheit_cent,
      bezugsgroesse_text: p.bezugsgroesse_einheit_text,
      bezugsgroesse_gesamt_text: p.bezugsgroesse_gesamt_text,
    })),
  };
}

/** Was `liesGepruefte` im Erfolgsfall liefert. */
type Gelesenes = Extract<Awaited<ReturnType<typeof liesGepruefte>>, { ok: true }>;

/** Die Lesung in der Form, an der `unsicheresDerAbrechnung` misst. */
function alsGeleseneAbrechnung(
  g: GepruefteEigeneAbrechnung,
  objektId: string | null,
  sicherheiten: Record<string, Lesesicherheit>,
  stellen: GeleseneAbrechnung['fundstellen'],
): GeleseneAbrechnung {
  return {
    objekt_id: objektId,
    objekt_strasse: g.objektStrasse,
    objekt_hausnummer: g.objektHausnummer,
    objekt_plz: g.objektPlz,
    objekt_ort: g.objektOrt,
    zeitraum_von: g.von,
    zeitraum_bis: g.bis,
    positionen: g.kostenarten.map(deute),
    sicherheiten,
    fundstellen: stellen,
    betraege: { gesamtkosten: g.gesamtkostenCent ?? null, vorauszahlung: g.vorauszahlungCent, saldo: g.saldoCent },
    ...(g.vorauszahlungTeile !== undefined ? { vorauszahlung_teile: g.vorauszahlungTeile } : {}),
    rechenprobe_stimmt: g.saldoprobe?.stimmt ?? null,
  };
}

/**
 * Die Zeiten, nach denen der Mieter gewaehlt wird: der Abrechnungszeitraum,
 * oder der Nutzungszeitraum, wo einer steht.
 */
type Zeiten = { von: string | null; bis: string | null; nutzungVon: string | null; nutzungBis: string | null };

/**
 * Haus, Wohnung und Mieter fuer die Zusammenfassung, aus dem Bestand.
 * ADR 0279, Punkt 4. Faellt eine Abfrage aus, fehlt der Baustein: die
 * Zusammenfassung darf nichts gefaehrden.
 */
async function bausteineAusBestand(
  angemeldet: Angemeldet,
  objektId: string | null,
  einheitId: string | null,
  vomBlatt: string | null,
  zeiten: Zeiten,
  /** Seit ADR 0324: die Namen vom Blatt. Sie finden die Wohnung und, bei einem Wechsel, das Mietverhaeltnis. */
  namenVomBlatt: GepruefteEigeneAbrechnung['mieter'] = [],
): Promise<{ haus: string | null; wohnung: string | null; mieter: string | null }> {
  if (objektId === null) return { haus: null, wohnung: vomBlatt, mieter: null };
  const { client } = angemeldet;

  const [namen, einheiten] = await Promise.all([
    ladeObjektnamen(client),
    client.from('einheit').select('id, bezeichnung, wird_vermietet, etage, nutzungsart').eq('objekt_id', objektId),
  ]);
  const haus = namen?.get(objektId) ?? null;
  if (einheiten.error) return { haus, wohnung: vomBlatt, mieter: null };

  const liste = einheitszeilen(ohneGaragen(einheiten.data));
  const zeichen = await namenszeichen(angemeldet, liste, {
    mieter: namenVomBlatt, von: zeiten.von, bis: zeiten.bis, nutzungVon: zeiten.nutzungVon, nutzungBis: zeiten.nutzungBis,
  });
  const einheit = waehleEinheit(liste, einheitId, vomBlatt, zeichen);
  if (einheit === null) return { haus, wohnung: vomBlatt, mieter: null };

  // Genau ein Mietverhaeltnis im Zeitraum; sind es zwei (Mieterwechsel ohne
  // Nutzungszeitraum), waehlt seit ADR 0324 der Name, wenn er eines trifft.
  const mietverhaeltnisse = zeichen?.mietverhaeltnisse ?? await ladeMietverhaeltnisseMitMietern(angemeldet, [einheit.id]);
  if (mietverhaeltnisse === null) return { haus, wohnung: einheit.bezeichnung || vomBlatt, mieter: null };
  const gewaehlt = mietverhaeltnisImZeitraum(
    mietverhaeltnisse, einheit.id,
    { von: zeiten.nutzungVon ?? zeiten.von, bis: zeiten.nutzungBis ?? zeiten.bis }, namenVomBlatt ?? [],
  );
  let mieter: string | null = null;
  if (gewaehlt !== null) {
    const rollen = await client.from('mietverhaeltnis_mieter')
      .select('mieter_id, rolle').eq('mietverhaeltnis_id', gewaehlt.id);
    const ids = rollen.error ? [] : (rollen.data as { mieter_id: string }[]).map((r) => r.mieter_id);
    const personen = ids.length === 0 ? null
      : await client.from('mieter').select('id, vorname, nachname').in('id', ids);
    if (!rollen.error && personen !== null && !personen.error) {
      const nach = new Map((personen.data as { id: string; vorname: string | null; nachname: string | null }[])
        .map((p) => [p.id, p]));
      const liste = (rollen.data as { mieter_id: string; rolle: string | null }[])
        .filter((r) => nach.has(r.mieter_id))
        .map((r) => ({ rolle: r.rolle ?? undefined, vorname: nach.get(r.mieter_id)!.vorname, nachname: nach.get(r.mieter_id)!.nachname }));
      const name = mieterName({ mieter: liste });
      mieter = name === 'ohne Namen' ? null : name;
    }
  }
  return { haus, wohnung: einheit.bezeichnung || vomBlatt, mieter };
}

/** Ob ein Betrag klar gelesen ist, nach derselben Regel wie jedes Feld. */
function betragKlar(
  schluessel: 'gesamtkosten' | 'vorauszahlung' | 'saldo',
  wert: number | null | undefined,
  sicherheiten: Record<string, Lesesicherheit>,
  stellen: GeleseneAbrechnung['fundstellen'],
  /** Die Nummern der Teile, wenn der Betrag ihre Summe ist (ADR 0400). */
  teile?: readonly number[],
): boolean {
  return summeKlar(schluessel, wert ?? null, sicherheiten, stellen, teile);
}

/**
 * Ob das Gespeicherte vom Gelesenen abweicht, also jemand berichtigt hat.
 * Rein. Issue #621, Durchsicht 1 zu E2.
 *
 * Verglichen werden die Angaben, die das Lesen liefert: Zeitraeume, Kopfzahlen,
 * Datum, und je Zeile Text, Schluesseltext und Betraege. Kostenart und
 * Schluessel einer Zeile nicht: die bleiben bei der Uebernahme ohne Karte
 * offen, wo sie offen gelesen sind, und werden in der Umlage beantwortet. Das
 * ist keine Berichtigung des Gelesenen. Ebenso eine gewaehlte Wohnung.
 *
 * Die Miteigentumsanteile (ADR 0300) ebenfalls nicht: die Karte der
 * Oberflaeche reicht sie heute nicht mit, und jede ueber sie uebernommene
 * Abrechnung stuende sonst als berichtigt da.
 */
export function abrechnungBerichtigt(gespeichert: GespeicherteAbrechnung, g: GepruefteEigeneAbrechnung): boolean {
  const kopfGleich = gespeichert.zeitraum_von === (g.von ?? '')
    && gespeichert.zeitraum_bis === (g.bis ?? '')
    && gespeichert.nutzung_von === (g.nutzungVon ?? null)
    && gespeichert.nutzung_bis === (g.nutzungBis ?? null)
    && gespeichert.vorauszahlung_cent === (g.vorauszahlungCent ?? null)
    && gespeichert.saldo_cent === (g.saldoCent ?? null)
    && gespeichert.gesamtflaeche_hundertstel === (g.gesamtflaecheHundertstel ?? null)
    && gespeichert.personen_gesamt_hundertstel === (g.gesamtPersonenHundertstel ?? null)
    && gespeichert.einheiten_gesamt === (g.einheitenGesamt ?? null)
    && gespeichert.bezugsgroesse_einheit_hundertstel === (g.bezugsgroesseEinheitHundertstel ?? null)
    && gespeichert.versandt_am === (g.erstelltAm ?? null);
  if (!kopfGleich) return true;
  if (gespeichert.positionen.length !== g.kostenarten.length) return true;
  const gelesen = new Map(g.kostenarten.map((k) => [k.text, k]));
  return gespeichert.positionen.some((p) => {
    const k = gelesen.get(p.kostenart_text);
    return k === undefined
      || (k.gesamtCent ?? null) !== p.gesamt_cent
      || (k.betragEinheitCent ?? null) !== p.betrag_einheit_cent
      || (k.schluesselText ?? null) !== p.schluessel_text;
  });
}

/**
 * Die Grundlage des Satzes. Rein. ADR 0279, Punkt 4 und 7.
 *
 * **Nach der Uebernahme gilt das Gespeicherte** (Issue #621): Zeitraum,
 * Vorauszahlung und Ergebnis kommen aus `eigene_abrechnung`, nicht aus der
 * Lesung. Ein gespeicherter Betrag, der vom gelesenen abweicht, hat der
 * Vermieter selbst eingetragen; er steht im Satz, ohne Lesesicherheit. Die
 * Gesamtkosten speichert die Abrechnung nicht; sie bleiben die gelesenen und
 * stehen nur im Satz, wenn sie zum Gespeicherten passen.
 *
 * "Alle Angaben wurden zuverlaessig gelesen" steht nur, solange ohne Karte
 * uebernommen **und** nichts berichtigt ist.
 */
export function grundlageDesSatzes(
  g: GepruefteEigeneAbrechnung,
  klarGelesen: { gesamtkosten: boolean; vorauszahlung: boolean; saldo: boolean },
  gespeichert: GespeicherteAbrechnung | null,
  ohneKarte: boolean,
  bestand: { haus: string | null; wohnung: string | null; mieter: string | null },
): Zusammenfassungsgrundlage {
  if (gespeichert === null) {
    return {
      zeitraumVon: g.von, zeitraumBis: g.bis, ...bestand,
      gesamtkostenCent: g.gesamtkostenCent ?? null,
      vorauszahlungCent: g.vorauszahlungCent,
      saldoCent: g.saldoCent,
      klar: klarGelesen,
      ohneKarte,
    };
  }
  const berichtigt = abrechnungBerichtigt(gespeichert, g);
  return {
    zeitraumVon: gespeichert.zeitraum_von,
    zeitraumBis: gespeichert.zeitraum_bis,
    ...bestand,
    gesamtkostenCent: g.gesamtkostenCent ?? null,
    vorauszahlungCent: gespeichert.vorauszahlung_cent,
    saldoCent: gespeichert.saldo_cent,
    klar: {
      gesamtkosten: klarGelesen.gesamtkosten,
      vorauszahlung: gespeichert.vorauszahlung_cent !== (g.vorauszahlungCent ?? null) || klarGelesen.vorauszahlung,
      saldo: gespeichert.saldo_cent !== (g.saldoCent ?? null) || klarGelesen.saldo,
    },
    ohneKarte: ohneKarte && !berichtigt,
  };
}

/** Die Zusammenfassung eines Blattes, mit Bausteinen aus dem Bestand. ADR 0279, Punkt 4. */
async function zusammenfassungFuer(
  angemeldet: Angemeldet,
  g: GepruefteEigeneAbrechnung,
  sicherheiten: Record<string, Lesesicherheit>,
  stellen: GeleseneAbrechnung['fundstellen'],
  objektId: string | null,
  gespeichert: GespeicherteAbrechnung | null,
  ohneKarte: boolean,
): Promise<Abrechnungszusammenfassung> {
  const zeiten: Zeiten = gespeichert === null
    ? { von: g.von, bis: g.bis, nutzungVon: g.nutzungVon ?? null, nutzungBis: g.nutzungBis ?? null }
    : { von: gespeichert.zeitraum_von, bis: gespeichert.zeitraum_bis, nutzungVon: gespeichert.nutzung_von, nutzungBis: gespeichert.nutzung_bis };
  const bestand = await bausteineAusBestand(
    angemeldet, gespeichert?.objekt_id ?? objektId, gespeichert?.einheit_id ?? null, g.einheitBezeichnung, zeiten,
    g.mieter ?? [],
  );
  return abrechnungszusammenfassung(grundlageDesSatzes(g, {
    gesamtkosten: betragKlar('gesamtkosten', g.gesamtkostenCent, sicherheiten, stellen),
    vorauszahlung: betragKlar('vorauszahlung', g.vorauszahlungCent, sicherheiten, stellen, g.vorauszahlungTeile),
    saldo: betragKlar('saldo', g.saldoCent, sicherheiten, stellen),
  }, gespeichert, ohneKarte, bestand));
}

// --- Dieselbe Abrechnung schon da -------------------------------------------

/** Was zwei Abrechnungen ohne Wohnung als dieselbe erkennen laesst. */
export type Abrechnungskennung = {
  bezeichnung: string | null;
  vorauszahlungCent: number | null;
  saldoCent: number | null;
};

/**
 * Ob zwei gelesene Bezeichnungen dieselbe Wohnung nennen, ohne Bestand. Rein.
 * Beide leer zaehlt als gleich. Sonst die eine Regel fuer die Wohnung
 * (`erkenneWohnung`, Issue #740), mit der einen Bezeichnung als einziger
 * Einheit und dem strengen Zweck `anlegen`: dieselbe Bezeichnung bis auf
 * Schreibweise, oder dieselbe Lage ("Whg. 3, 1. OG" und "Wohnung 3, 1.OG").
 * Was dort nur nicht widerspricht ("DG" und "DG rechts"), zaehlt hier nicht:
 * zwei Abrechnungen sind kein Bestand, und eine von beiden kann die andere
 * Wohnung meinen.
 */
export function dieselbeWohnungGelesen(a: string | null, b: string | null): boolean {
  const leer = (t: string | null) => vergleichsform(t ?? '') === '';
  if (leer(a) || leer(b)) return leer(a) && leer(b);
  return erkenneWohnung(
    { bezeichnung: a, etage: null }, [{ id: 'b', bezeichnung: b! }],
    { zweck: 'anlegen', wer: 'Die Abrechnung', wo: 'Auf der Abrechnung' },
  ).antwort === 'sicher';
}

/**
 * Ob zwei Blaetter desselben Hauses und Zeitraums dieselbe Abrechnung sind,
 * wenn keine Wohnung sie unterscheidet. Rein. Durchsicht 1 zu E2.
 *
 * Gleiche gelesene Wohnung (`dieselbeWohnungGelesen`, seit Issue #740 auch
 * dieselbe Lage in anderer Schreibweise; beide leer zaehlt als gleich) und
 * gleiches Ergebnis; die Vorauszahlung, wo beide eine
 * nennen, ebenfalls gleich. Eine berichtigte Fassung mit anderem Ergebnis
 * faellt hier nicht darunter; sie traegt ein anderes Ergebnis und kommt mit
 * der Karte, sobald eine Wohnung gewaehlt ist (ADR 0272, Punkt 4).
 */
export function dieselbeAbrechnung(a: Abrechnungskennung, b: Abrechnungskennung): boolean {
  if (!dieselbeWohnungGelesen(a.bezeichnung, b.bezeichnung)) return false;
  if (a.saldoCent === null || a.saldoCent !== b.saldoCent) return false;
  return a.vorauszahlungCent === null || b.vorauszahlungCent === null || a.vorauszahlungCent === b.vorauszahlungCent;
}

/**
 * Die Abrechnung, die einer Uebernahme ohne Karte im Weg steht, oder null.
 * Durchsicht 1 zu E2, 2026-10-05.
 *
 * Ohne Wohnung prueft `imWeg` nichts, und die Uebernahme ohne Karte waehlt
 * keine (ADR 0206). Gesucht wird deshalb im selben Haus und Zeitraum, mit sich
 * ueberschneidender Nutzung (`stehenImWeg`):
 *
 * - eine Abrechnung an der Wohnung, die `waehleEinheit` aus der gelesenen
 *   Bezeichnung sicher erkennt, oder eine ohne Wohnung, deren eigene
 *   gelesene Bezeichnung dieselbe Wohnung sicher erkennen laesst (Issue #740;
 *   nur, wenn beide Blaetter eine Bezeichnung tragen); oder
 * - eine, die nach `dieselbeAbrechnung` dieselbe ist: gleiche gelesene
 *   Bezeichnung und gleiches Ergebnis. So wird dieselbe Abrechnung als Scan
 *   und als PDF nicht zweimal uebernommen.
 */
async function gleicheAbrechnungDa(
  angemeldet: Angemeldet,
  kopfId: string,
  objektId: string,
  g: GepruefteEigeneAbrechnung,
): Promise<(Nutzung & { dateiname: string | null }) | null | Fehler> {
  if (!g.von || !g.bis) return null;
  const { client } = angemeldet;
  const da = await client.from('eigene_abrechnung')
    .select('id, beleg_id, einheit_id, zeitraum_von, zeitraum_bis, nutzung_von, nutzung_bis, vorauszahlung_cent, saldo_cent')
    .eq('objekt_id', objektId).eq('zeitraum_von', g.von).eq('zeitraum_bis', g.bis).neq('beleg_id', kopfId);
  if (da.error) return fehler('serverfehler', `Abrechnungen lesen: ${da.error.message}`);
  const neu: Nutzung = { zeitraum_von: g.von, zeitraum_bis: g.bis, nutzung_von: g.nutzungVon ?? null, nutzung_bis: g.nutzungBis ?? null };
  const imZeitraum = (da.data as (Nutzung & {
    id: string; beleg_id: string; einheit_id: string | null; vorauszahlung_cent: unknown; saldo_cent: unknown;
  })[]).filter((z) => stehenImWeg(z, neu));
  if (imZeitraum.length === 0) return null;

  const einheiten = await client.from('einheit').select('id, bezeichnung, wird_vermietet, etage, nutzungsart').eq('objekt_id', objektId);
  const kandidat = einheiten.error ? null : waehleEinheit(einheitszeilen(ohneGaragen(einheiten.data)), null, g.einheitBezeichnung);
  const bezeichnet = (t: string | null) => vergleichsform(t ?? '') !== '';
  const kandidatGelesen = kandidat !== null && bezeichnet(g.einheitBezeichnung);

  for (const z of imZeitraum) {
    let gleich = kandidat !== null && z.einheit_id === kandidat.id;
    if (!gleich && (kandidat === null || z.einheit_id === null)) {
      const lesung = await juengsteLesung(client, z.beleg_id);
      const v = lesung !== null && !('ok' in lesung)
        ? lesung.vorschlag as { einheitBezeichnung?: string | null } | null : null;
      // Ohne Wohnung an der vorhandenen: erkennt die eine Regel aus beiden
      // Lesungen sicher dieselbe Wohnung, steht sie im Weg wie mit Wohnung
      // (Issue #740). Als Scan und als PDF ist die Bezeichnung oft anders
      // gelesen, und dieselbe Abrechnung ging zweimal durch.
      // Nur, wenn beide Wohnungen aus einer gelesenen Bezeichnung erkannt
      // sind: ist es auf einer Seite nur die einzige vermietete (Rueckfall
      // ohne Bezeichnung), zaehlen Ergebnis und Vorauszahlung wie bisher
      // (`dieselbeAbrechnung`, Durchsicht zu #740).
      const ihre = kandidatGelesen && z.einheit_id === null && !einheiten.error && bezeichnet(v?.einheitBezeichnung ?? null)
        ? waehleEinheit(einheitszeilen(einheiten.data), null, v?.einheitBezeichnung ?? null) : null;
      gleich = (ihre !== null && ihre.id === kandidat!.id) || dieselbeAbrechnung(
        { bezeichnung: v?.einheitBezeichnung ?? null, vorauszahlungCent: alsZahl(z.vorauszahlung_cent), saldoCent: alsZahl(z.saldo_cent) },
        { bezeichnung: g.einheitBezeichnung, vorauszahlungCent: g.vorauszahlungCent, saldoCent: g.saldoCent },
      );
    }
    if (!gleich) continue;
    const datei = await client.from('beleg').select('original_dateiname').eq('id', z.beleg_id).maybeSingle();
    return {
      zeitraum_von: z.zeitraum_von,
      zeitraum_bis: z.zeitraum_bis,
      nutzung_von: z.nutzung_von,
      nutzung_bis: z.nutzung_bis,
      dateiname: (datei.data as { original_dateiname?: string | null } | null)?.original_dateiname ?? null,
    };
  }
  return null;
}

// --- Die Uebernahme nach dem Lesen -------------------------------------------

/** Ob zu einem Kopf schon eine Abrechnung gespeichert ist. Fuer zwei gleichzeitige Anstoesse. */
async function schonGespeichert(angemeldet: Angemeldet, kopfId: string): Promise<boolean> {
  const da = await angemeldet.client.from('eigene_abrechnung').select('id').eq('beleg_id', kopfId).maybeSingle();
  return !da.error && da.data !== null;
}

/**
 * Versucht, eine gelesene eigene Abrechnung ohne Karte zu uebernehmen.
 * Idempotent: ist sie schon uebernommen, geschieht nichts.
 *
 * Zurueck kommt, wie es um sie steht, und die Zusammenfassung. Was der Server
 * nicht selbst uebernimmt, nennt seine Gruende; dann zeigt die Oberflaeche die
 * Karte wie bisher.
 */
async function uebernimmNachDemLesen(
  angemeldet: Angemeldet,
  kopfId: string,
  stationOffen: boolean,
  uebernommen: AbrechnungUebernommen[],
  /**
   * Nur versuchen, ohne Zusammenfassung: fuer die anderen offenen Abrechnungen
   * der Station. Was schon ohne Rahmen nicht sicher gelesen ist, wird dann
   * gar nicht erst mit Rahmen gemessen -- die Rahmen holen die Rohantworten,
   * und mit Rahmen wird die Messung nur strenger (`zustandAusMessung` nimmt
   * das Minimum).
   */
  nurVersuchen = false,
  /** Die Station ist gelesen, aber noch nicht fertig zusammengefuegt oder nachgelesen (ADR 0278). */
  stationNichtFertig = false,
  /** Was dabei ins Archiv ging, weil der Absender als fremd gemerkt ist (ADR 0391); fuer das Protokoll. */
  archiviert?: AbrechnungArchiviert[],
): Promise<EigeneAbrechnungNachLesen | null | Fehler> {
  const gelesen = await liesGepruefte(angemeldet, kopfId);
  if (!('ok' in gelesen) || !gelesen.ok) return gelesen as Fehler;
  const { kopf, geprueft: g } = gelesen as Gelesenes;
  // Im Archiv (ADR 0391): nichts zu uebernehmen und nichts zu fragen.
  if (imArchiv(kopf.hinweis_antworten)) return null;
  // Ein Absender, den der Vermieter als „jemand anderes“ gemerkt hat, ist die
  // gemerkte Antwort: die Abrechnung geht ins Archiv statt in die Pruefung
  // (ADR 0389, Punkt 7; ADR 0391). Nur bei gleichem Schluessel, nie bei
  // blosser Aehnlichkeit, und nicht, was der Vermieter zurueckgeholt hat.
  if (kopf.vom_nutzer_geprueft !== true && (kopf.automatisch_uebernommen_am ?? null) === null) {
    const fremd = await legeFremdeAbrechnungenAb(angemeldet, kopfId);
    if (!Array.isArray(fremd)) return fremd;
    if (fremd.length > 0) {
      archiviert?.push(...fremd);
      return null;
    }
  }
  const sicherheiten = sicherheitenAus(gelesen.verankerung);

  let zustand = uebernahmezustand(
    kopf.vom_nutzer_geprueft === true, (kopf.automatisch_uebernommen_am as string | null) ?? null,
  );
  if (nurVersuchen && zustand !== 'nicht_uebernommen') return null;
  const haus: HausOhneBlick = zustand === 'nicht_uebernommen'
    ? await hausOhneBlick(angemeldet, kopf, g) : { haus: null, gruende: [], erkennung: null, grund: null };
  // Die anderen offenen Abrechnungen der Station nur, wenn sie ohne Frage
  // durchgehen koennten. Eine mit Rueckfragen wartet auf ihre Antwort; die
  // Uebernahme danach stoesst die Antwort an (ADR 0297).
  if (nurVersuchen && (haus.gruende.length > 0
    || unsicheresDerAbrechnung(alsGeleseneAbrechnung(g, haus.haus, sicherheiten, {})).length > 0)) return null;

  const stellen = await fundstellen(angemeldet.client, kopfId, 'eigene_abrechnung', gelesen.gelesen);
  const gruende: string[] = [];
  const nimm = (grund: string) => { if (!gruende.includes(grund)) gruende.push(grund); };
  let hinweis: string | null = null;
  let schonUebernommen = false;
  let stand: Rueckfragestand | null = null;
  let objektDanach: string | null = haus.haus;
  let doppel: DieselbeDatei | null = null;

  if (zustand === 'nicht_uebernommen') {
    unsicheresDerAbrechnung(alsGeleseneAbrechnung(g, haus.haus, sicherheiten, stellen)).forEach(nimm);
    haus.gruende.forEach(nimm);
    if (stationOffen) nimm(stationNichtFertig ? 'station_nicht_fertig' : 'blaetter_ungelesen');
    // Dieselbe Datei auch, wenn anderes anhaelt: ueber ein Doppel entscheidet
    // der Vermieter, und eine andere Rueckfrage darf es nicht verdecken
    // (ADR 0297). Seit Issue #752 mit einer eigenen Frage. Das zuerst
    // hochgeladene Exemplar fragt nicht: es darf ohne Klick zaehlen
    // (ADR 0365, Punkt 4).
    doppel = stationOffen ? null : await sperrendeDatei(angemeldet, kopfId);
    if (doppel !== null) nimm('dieselbe_datei');

    // Die Rueckfragen (ADR 0297): erst, wenn die Station fertig ist. Sind alle
    // beantwortet, wird mit den Antworten uebernommen wie ohne Karte.
    stand = stationOffen ? null : await standDerAbrechnung(angemeldet, kopf, g, haus, gruende, doppel);
    let eingabe: AbrechnungUebernahmeeingabe | null = null;
    if (gruende.length === 0 && haus.haus !== null) {
      eingabe = eingabeOhneKarte(g, haus.haus);
    } else if (stand !== null && stand.weg === 'ohne_pruefseite' && stand.rueckfragen.length > 0) {
      objektDanach = objektNachAntworten(stand, haus.haus);
      if (objektDanach !== null) eingabe = eingabeMitAntworten(g, objektDanach, stand);
    }

    if (eingabe !== null) {
      const ergebnis = await uebernimmAbrechnung(angemeldet, kopfId, eingabe);
      if (ergebnis.ok) {
        zustand = 'ungeprueft';
        uebernommen.push(ergebnis);
      } else if (ergebnis.code === 'bereits_bestaetigt' || await schonGespeichert(angemeldet, kopfId)) {
        // Eine zweite Anfrage war schneller (ADR 0206, Punkt 5): entweder steht
        // der Vermerk schon, oder die Zeile, und das Einfuegen dieser Anfrage
        // scheiterte an `ea_je_beleg_einmal`. Das ist kein Abweisen, sondern
        // "schon uebernommen". Wie die erste ausging, steht am Blatt; steht
        // dort noch nichts, ist sie gerade dabei, und ohne Karte war sie.
        const jetzt = await angemeldet.client.from('beleg')
          .select('vom_nutzer_geprueft, automatisch_uebernommen_am').eq('id', kopfId).maybeSingle();
        const z = jetzt.data as { vom_nutzer_geprueft?: boolean; automatisch_uebernommen_am?: string | null } | null;
        const am = uebernahmezustand(z?.vom_nutzer_geprueft === true, z?.automatisch_uebernommen_am ?? null);
        zustand = am === 'nicht_uebernommen' ? 'ungeprueft' : am;
        schonUebernommen = true;
      } else if (ergebnis.code === 'nicht_klar_gelesen') {
        // Dieselbe Pruefung wie oben, in der Uebernahme noch einmal: was sie
        // dort fand, steht hier.
        ((ergebnis as { unklar?: string[] }).unklar ?? []).forEach(nimm);
      } else if (ergebnis.code === 'ueberschneidung') {
        nimm('abrechnung_schon_da');
        hinweis = ergebnis.meldung;
      } else {
        // Was der Server sonst abweist -- eine doppelte Zeile etwa --,
        // entscheidet der Vermieter auf der Karte.
        nimm('uebernahme_abgewiesen');
      }
    }
  }
  if (nurVersuchen) return null;

  const gespeichert = zustand === 'nicht_uebernommen' ? null
    : await ladeGespeicherte(angemeldet, kopfId, g.kostenarten.map((k) => k.text));
  if (gespeichert !== null && 'ok' in gespeichert) return gespeichert;

  // Nach einer gescheiterten Uebernahme stehen neue Gruende da, etwa
  // 'abrechnung_schon_da'; sie fuehren auf die Pruefseite.
  // Kommt nach allen Antworten dennoch eine Absage, ohne dass ein neuer Grund
  // auf die Pruefseite fuehrt, ist es trotzdem die Pruefseite: sonst fragte die
  // Oberflaeche nichts und uebernaehme nichts.
  if (zustand === 'nicht_uebernommen' && stand !== null && stand.weg === 'ohne_pruefseite') {
    stand = await standDerAbrechnung(angemeldet, kopf, g, haus, gruende, doppel);
    if (stand.weg === 'ohne_pruefseite' && stand.rueckfragen.length > 0) {
      nimm('uebernahme_abgewiesen');
      stand = await standDerAbrechnung(angemeldet, kopf, g, haus, gruende, doppel);
    }
  }

  return {
    beleg_id: kopfId,
    uebernahme: zustand,
    karte_gruende: zustand === 'nicht_uebernommen' ? gruende : [],
    rueckfragen: zustand === 'nicht_uebernommen' ? stand : null,
    karte_hinweis: zustand === 'nicht_uebernommen' ? hinweis : null,
    schon_uebernommen: schonUebernommen,
    zusammenfassung: await zusammenfassungFuer(
      angemeldet, g, sicherheiten, stellen, (kopf.objekt_id as string | null) ?? objektDanach, gespeichert,
      // "Alle Angaben wurden zuverlaessig gelesen" stimmt nach Rueckfragen
      // nicht: dann hat der Vermieter Punkte beantwortet (ADR 0297).
      zustand === 'ungeprueft' && !mitRueckfragen(kopf),
    ),
  };
}

/**
 * Was nach dem Lesen eines Blattes mit eigenen Abrechnungen geschieht.
 * ADR 0279, Punkte 1, 2 und 5.
 *
 * - Solange in der Station des Blattes noch ein Blatt auf sein Lesen wartet,
 *   wird nichts uebernommen: es kann eine weitere Seite sein. Gewartet wird
 *   nur die Lesefrist lang (lib/server/ungelesen.ts).
 * - Wartet keines mehr, versucht der Server jede noch nicht uebernommene
 *   eigene Abrechnung dieser Station, nicht nur die eben gelesene. Sonst
 *   bliebe eine liegen, deren letztes Blatt vor einem anderen Dokument
 *   gelesen wurde.
 * - Zurueck kommt der Stand der Abrechnung, zu der das gelesene Blatt gehoert,
 *   oder null, wenn es keine eigene Abrechnung ist; dazu der Stand jeder
 *   Abrechnung der Station, die dieser Aufruf uebernommen hat, je Blatt einer
 *   (`alle`, die eben gelesene zuerst), und jede Uebernahme fuer das
 *   Protokoll.
 */
export async function nachDemLesen(
  angemeldet: Angemeldet,
  belegId: string,
): Promise<{
  stand: EigeneAbrechnungNachLesen | null; alle: EigeneAbrechnungNachLesen[]; uebernommen: AbrechnungUebernommen[];
  /** Was ins Archiv ging, weil der Absender als fremd gemerkt ist (ADR 0389, Punkt 7; ADR 0391). */
  archiviert: AbrechnungArchiviert[];
}> {
  const { client } = angemeldet;
  const uebernommen: AbrechnungUebernommen[] = [];
  const archiviert: AbrechnungArchiviert[] = [];
  const nichts = { stand: null, alle: [], uebernommen, archiviert };
  const zeile = await client.from('beleg').select('id, teil_von, erklaerte_art').eq('id', belegId).maybeSingle();
  if (zeile.error || !zeile.data) return nichts;
  const blatt = zeile.data as { id: string; teil_von: string | null; erklaerte_art: string | null };
  const kopfId = blatt.teil_von ?? blatt.id;
  const stufe = blatt.erklaerte_art ?? null;

  const station = await stationsstand(angemeldet, stufe, belegId);
  if (station === null) return nichts;
  const { offen: stationOffen, nichtFertig: stationNichtFertig } = station;

  // Die offenen eigenen Abrechnungen dieser Station, die juengsten zehn. Bei
  // den Belegen ohne Station sammeln sich ueber die Zeit welche an, die auf
  // ihre Karte warten; sie bei jedem Lesen alle neu zu messen, kostete mit
  // jedem Monat mehr.
  const offen = stationOffen ? { data: [], error: null } : await (stufe === null
    ? client.from('beleg').select('id').is('teil_von', null).eq('geltende_art', 'eigene_abrechnung')
      .eq('vom_nutzer_geprueft', false).is('automatisch_uebernommen_am', null).is('erklaerte_art', null)
      .order('erstellt_am', { ascending: false }).limit(10)
    : client.from('beleg').select('id').is('teil_von', null).eq('geltende_art', 'eigene_abrechnung')
      .eq('vom_nutzer_geprueft', false).is('automatisch_uebernommen_am', null).eq('erklaerte_art', stufe)
      .order('erstellt_am', { ascending: false }).limit(10));
  if (offen.error) console.error(`Nach dem Lesen, offene Abrechnungen: ${offen.error.message}`);
  const weitere = ((offen.data ?? []) as { id: string }[]).map((z) => z.id).filter((id) => id !== kopfId);

  const kopf = await client.from('beleg').select('geltende_art').eq('id', kopfId).maybeSingle();
  const istEigene = (kopf.data as { geltende_art?: string | null } | null)?.geltende_art === 'eigene_abrechnung';

  let antwort: EigeneAbrechnungNachLesen | null = null;
  if (istEigene) {
    const stand = await uebernimmNachDemLesen(angemeldet, kopfId, stationOffen, uebernommen, false, stationNichtFertig, archiviert);
    if (stand !== null && 'ok' in stand) console.error(`Nach dem Lesen, Dokument ${kopfId}: ${stand.meldung}`);
    else antwort = stand;
  }
  for (const id of weitere) {
    const stand = await uebernimmNachDemLesen(angemeldet, id, false, uebernommen, true, false, archiviert);
    if (stand !== null && 'ok' in stand) console.error(`Nach dem Lesen, Dokument ${id}: ${stand.meldung}`);
  }

  // Je Blatt eine Zeile: die eben gelesene Abrechnung, dann jede weitere, die
  // dieser Aufruf uebernommen hat. Der zweite Aufruf uebernimmt nichts mehr
  // (idempotent); er liefert nur Stand und Satz.
  const alle: EigeneAbrechnungNachLesen[] = antwort === null ? [] : [antwort];
  for (const u of uebernommen) {
    if (u.beleg_id === kopfId) continue;
    const stand = await uebernimmNachDemLesen(angemeldet, u.beleg_id, false, []);
    if (stand !== null && !('ok' in stand)) alle.push(stand);
  }
  return { stand: antwort, alle, uebernommen, archiviert };
}

/**
 * `nachDemLesen` mit Protokoll und ohne Ausnahme nach aussen. Fuer jeden
 * Weg, der liest: die Lese-Route und die Bestaetigung der Art.
 *
 * **Ein Fehler hier kippt das Lesen nicht** (Durchsicht 1 zu E2): die Lesung
 * steht, und die Karte bleibt der Weg. Die Ausnahme geht auf die
 * Serverkonsole, und die Antwort traegt keinen Stand. Vorher wurde aus einem
 * gelungenen Lesen eine Absage, und jeder weitere Anstoss warf erneut.
 *
 * Jede Uebernahme steht im Protokoll als `beleg.uebernommen`, mit `angesehen`
 * falsch: ohne Karte uebernommen, das Blatt ist ungeprueft (ADR 0206).
 */
export async function nachDemLesenVermerkt(
  angemeldet: Angemeldet,
  belegId: string,
): Promise<{ stand: EigeneAbrechnungNachLesen | null; alle: EigeneAbrechnungNachLesen[] }> {
  try {
    const { stand, alle, uebernommen, archiviert } = await nachDemLesen(angemeldet, belegId);
    for (const u of uebernommen) {
      await vermerke(angemeldet, 'beleg.uebernommen', { art: 'beleg', id: u.beleg_id }, {
        eigene_abrechnung_id: u.eigene_abrechnung_id, positionen: u.positionen, angesehen: u.angesehen ?? false,
      });
    }
    // Ins Archiv, weil der Absender als fremd gemerkt ist (ADR 0391).
    for (const a of archiviert) {
      await vermerke(angemeldet, 'beleg.archiviert', { art: 'beleg', id: a.beleg_id }, {
        grund: 'absender_fremd', war_uebernommen: a.war_uebernommen, praxis_weggefallen: a.praxis_weggefallen,
        schon_im_archiv: a.schon_im_archiv ?? false,
      });
    }
    // Die Rechnungen derselben Haeuser noch einmal ohne Klick (ADR 0525,
    // Punkt 9): die Abrechnung ist jetzt ihr Vorjahr, uebernommen oder mit
    // bekanntem Haus gelesen.
    await rechnungenNachDerAbrechnung(angemeldet, [belegId, ...uebernommen.map((u) => u.beleg_id)]);
    return { stand, alle };
  } catch (ausnahme) {
    console.error(`Nach dem Lesen, Dokument ${belegId}:`, ausnahme);
    return { stand: null, alle: [] };
  }
}

/**
 * Die Haeuser der eigenen Abrechnungen unter diesen Kennungen, und deren
 * wartende Rechnungen noch einmal durch die Uebernahme ohne Klick
 * (ADR 0525, Punkt 9). Nur Koepfe, die als eigene Abrechnung gelten und ein
 * Objekt tragen. Wirft nie.
 */
export async function rechnungenNachDerAbrechnung(angemeldet: Angemeldet, belegIds: readonly string[]): Promise<void> {
  try {
    const ids = [...new Set(belegIds)];
    if (ids.length === 0) return;
    const koepfe = await angemeldet.client.from('beleg').select('id, teil_von, objekt_id, geltende_art').in('id', ids);
    if (koepfe.error) return;
    const zeilen = (koepfe.data ?? []) as { id: string; teil_von: string | null; objekt_id: string | null; geltende_art: string | null }[];
    // Ein Blatt einer Abrechnung steht fuer seinen Kopf.
    const teilVon = zeilen.map((z) => z.teil_von).filter((t): t is string => t !== null && !ids.includes(t));
    const dazu = teilVon.length === 0 ? [] : (((await angemeldet.client.from('beleg').select('id, teil_von, objekt_id, geltende_art')
      .in('id', teilVon)).data ?? []) as typeof zeilen);
    const haeuser = [...zeilen, ...dazu].filter((z) => z.teil_von === null && z.geltende_art === 'eigene_abrechnung').map((z) => z.objekt_id);
    await rechnungenDerHaeuserNachDerAbrechnung(angemeldet, haeuser);
  } catch (ausnahme) {
    console.error('Nach der Abrechnung, Rechnungen der Haeuser:', ausnahme);
  }
}

/**
 * Die Rueckfragen zu einer eigenen Abrechnung, ohne etwas zu uebernehmen.
 * ADR 0297. Fuer die Liste der offenen Fragen und fuer die Pruefung einer
 * Antwort.
 *
 * Null, wenn sie schon uebernommen ist oder ihre Station noch nicht fertig
 * gelesen ist: dann ist nichts zu fragen. Dieselben Gruende wie nach dem Lesen
 * (`uebernimmNachDemLesen`), mit einer Ausnahme: ob die Uebernahme selbst
 * abgewiesen wuerde, sagt erst ihr Versuch.
 */
export async function abrechnungsrueckfragen(
  angemeldet: Angemeldet,
  belegId: string,
): Promise<{ beleg_id: string; stand: Rueckfragestand | null } | Fehler> {
  const gelesen = await liesGepruefte(angemeldet, belegId);
  if (!('ok' in gelesen) || !gelesen.ok) return gelesen as Fehler;
  const { kopfId, kopf, geprueft: g } = gelesen as Gelesenes;
  const zustand = uebernahmezustand(
    kopf.vom_nutzer_geprueft === true, (kopf.automatisch_uebernommen_am as string | null) ?? null,
  );
  // Im Archiv ist nichts zu fragen (ADR 0391).
  if (zustand !== 'nicht_uebernommen' || imArchiv(kopf.hinweis_antworten)) return { beleg_id: kopfId, stand: null };

  const stufe = await angemeldet.client.from('beleg').select('erklaerte_art').eq('id', kopfId).maybeSingle();
  const station = await stationsstand(
    angemeldet, (stufe.data as { erklaerte_art?: string | null } | null)?.erklaerte_art ?? null, kopfId,
  );
  if (station === null || station.offen) return { beleg_id: kopfId, stand: null };

  const haus = await hausOhneBlick(angemeldet, kopf, g);
  const stellen = await fundstellen(angemeldet.client, kopfId, 'eigene_abrechnung', gelesen.gelesen);
  const gruende = [
    ...unsicheresDerAbrechnung(alsGeleseneAbrechnung(g, haus.haus, sicherheitenAus(gelesen.verankerung), stellen)),
    ...haus.gruende,
  ];
  const doppel = await sperrendeDatei(angemeldet, kopfId);
  if (doppel !== null) gruende.push('dieselbe_datei');
  if (gruende.length === 0) return { beleg_id: kopfId, stand: standAus([], []) };
  const stand = await standDerAbrechnung(angemeldet, kopf, g, haus, gruende, doppel);
  // Alles beantwortet und doch nicht uebernommen: die Uebernahme nach der
  // letzten Antwort ist gescheitert. Dann die Pruefseite, sonst stuende das
  // Dokument ohne Frage und ohne Seite da (Durchsicht 1, 2026-10-06).
  if (stand.weg === 'ohne_pruefseite' && stand.rueckfragen.length > 0) {
    return {
      beleg_id: kopfId,
      stand: await standDerAbrechnung(angemeldet, kopf, g, haus, [...gruende, 'uebernahme_abgewiesen'], doppel),
    };
  }
  return { beleg_id: kopfId, stand };
}

/** Ob an diesem Kopf eine Rueckfrage beantwortet ist (ADR 0297). Rein. */
export function mitRueckfragen(kopf: Record<string, unknown>): boolean {
  return Object.keys(liesAntworten(kopf.hinweis_antworten)).some((k) => k.startsWith('rueckfrage_'));
}

/**
 * Dieselbe Datei, wo sie eine Uebernahme ohne Klick aufhaelt: sonst null.
 * Das zuerst hochgeladene Exemplar haelt nichts auf, solange kein anderes
 * zaehlt (ADR 0365, Punkt 4); den Hinweis traegt es trotzdem.
 */
async function sperrendeDatei(angemeldet: Angemeldet, kopfId: string): Promise<DieselbeDatei | null> {
  const lage = await dateilageZu(angemeldet.client, kopfId);
  return lage.sperrt ? lage.hinweis : null;
}
