// Die Finanzuebersicht aus Datenbankzeilen, und die Finanzierung eines Hauses.
// ADR 0109.
//
// **Gerechnet wird in lib/finanzen/, nicht hier.** Diese Datei liest Zeilen,
// formt sie in die Eingabeform des Rechenmoduls und reicht das Ergebnis
// durch. Welche Rechnung in welches Jahr faellt und mit welchem Betrag, sagen
// dieselben Bausteine wie in lib/server/abrechnung.ts: beim Abflussprinzip das
// Zahlungsdatum, beim Leistungsprinzip der Leistungszeitraum, nach Tagen
// geteilt (`belegImAbrechnungszeitraum`, `zeilenNachLeistung`, ADR 0290,
// ADR 0398). Nicht `zeilenDerAbrechnung`: die liesse die Heizzeile des
// Hausgelds aus, und in den Finanzen zaehlt gerade das Hausgeld (ADR 0262).
//
// Gelesen werden nur **bestaetigte** Belege (Regel 8, ADR 0052): ein Vorschlag
// ist keine Kostenzeile, auch nicht fuer eine Kennzahl.
//
// Es wird beim Lesen nichts geschrieben. Das Speichern der Finanzierung ist
// eine eigene Handlung mit eigenem Zugang und eigenem Vermerk.

import { OHNE_KOSTENART, OHNE_KOSTENART_TEXT } from '../katalog.ts';
import {
  endeDerBegonnenenMonate, rechneObjekt, sollGesamtIm, summiereBasis, kennzahlenAus, summiereMonate, summiereVerlauf,
  type Darlehenfinanz, type Finanzeingabe, type Kostenzeilefinanz, type MieteOffen, type Mietverhaeltnisfinanz, type UnterAnnahme,
} from '../finanzen/kennzahlen';
import type { Tag } from '../abrechnung/zeit.ts';
import { belegImAbrechnungszeitraum, cent, wirtschaftsjahr, zeilenNachLeistung } from './abrechnung.ts';
import { traegtKeineEigenenKosten, zugehoerigeRechnung, type Abgleichbeleg, type Abgleichzeile } from '../abschlag.ts';
import {
  abflussjahr, abflussstelle, abrechnungsjahr, alsMonat, faelltInDenZeitraum, leistungszeitraumDerZeilen, type Zahlungsangabe,
} from '../abfluss.ts';
import { fehlendeKaltmieten } from '../kaltmiete.ts';
import { unbestaetigteVertraege } from '../vertrag-unbestaetigt.ts';
import { ladeObjektbaeume } from './stammdaten.ts';
import { bezahlteMonateJe } from './mieteingang.ts';
import { absage, fehler, type Angemeldet } from './supabase.ts';
import { heute as heuteInDeutschland } from './heute.ts';
import type {
  Darlehen, Darlehenseingabe, Finanzantwort, Finanzierung, Finanzierungsantwort,
  Finanzierungseingabe, Mietbestaetigungseingabe, MieteNichtBestaetigt, Mietverhaeltnis, Objekt, Objektfinanzen,
} from '../vertrag.ts';

// Weitergereicht, damit die Durchreichen unter app/api/ sie bekommen (ADR 0045).
export type { Finanzierungseingabe, Mietbestaetigungseingabe };

/** Ein laufendes Mietverhaeltnis laeuft bis ans Ende des Zeitraums und weiter. */
const OFFEN: Tag = '9999-12-31';

type Zeile = Record<string, unknown>;

const DATUM = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Die Summe aller Haeuser unter der Annahme „seit der letzten Bestaetigung
 * alles bezahlt“ (Issue #1234): je Haus seine Werte unter der Annahme, ein
 * Haus ohne Unterschied mit seinen bestaetigten. Summiert mit denselben
 * Bausteinen wie `gesamt`. Null, wenn kein Haus einen Unterschied hat.
 */
function gesamtUnterAnnahme(objekte: readonly Objektfinanzen[]): UnterAnnahme | null {
  const ab = objekte.map((o) => o.unter_annahme?.angenommenAb ?? null).filter((t): t is string => t !== null).sort()[0];
  if (ab === undefined) return null;
  return {
    kennzahlen: kennzahlenAus(summiereBasis(objekte.map((o) => (o.unter_annahme ?? o).kennzahlen))),
    monate: summiereMonate(objekte.map((o) => (o.unter_annahme ?? o).monate)),
    angenommenAb: ab,
  };
}


// --- Zeile zu Vertragsform ----------------------------------------------------

function alsDarlehen(z: Zeile): Darlehen {
  return {
    id: String(z.id),
    bezeichnung: String(z.bezeichnung ?? ''),
    darlehenssumme_cent: cent(z.darlehenssumme_cent as number),
    auszahlung_am: String(z.auszahlung_am),
    zins_hundertstel: cent(z.zins_hundertstel as number),
    rate_monat_cent: cent(z.rate_monat_cent as number),
    restschuld_cent: cent(z.restschuld_cent as number),
    restschuld_am: String(z.restschuld_am),
    zinsbindung_bis: (z.zinsbindung_bis as string | null) ?? null,
  };
}

function alsFinanzierung(anschaffung: Zeile | undefined, darlehen: Zeile[]): Finanzierung {
  return {
    anschaffung: anschaffung
      ? {
          kaufpreis_cent: cent(anschaffung.kaufpreis_cent as number),
          nebenkosten_cent: cent(anschaffung.nebenkosten_cent as number),
          gekauft_am: (anschaffung.gekauft_am as string | null) ?? null,
        }
      : null,
    darlehen: darlehen.map(alsDarlehen),
  };
}

// --- Vertragsform zu Rechenform ----------------------------------------------

/**
 * Die Stufen eines Mietverhaeltnisses in der Form des Rechenmoduls.
 *
 * Die Kaltmiete kommt aus der Zeitreihe (Migration 0028). Traegt ein
 * Mietverhaeltnis keine Stufe, aber den alten Einzelbetrag, gilt der ab
 * Vertragsbeginn — dieselbe Lesart wie beim Speichern in stammdaten.ts. Ohne
 * beides fehlt sie (`traegtKaltmiete` in lib/kaltmiete.ts): keine Stufe, und
 * das Rechenmodul setzt `mieteBekannt` falsch, statt mit 0 zu rechnen.
 * Betriebs- und Heizkostenvorauszahlung gehen als eine Summe je Stufe hinein;
 * die Finanzen fragen nicht, wofuer vorausgezahlt wurde.
 */
function alsRechenmietverhaeltnis(mv: Mietverhaeltnis): Mietverhaeltnisfinanz {
  const stufen = (mv.kaltmieten ?? []).map((k) => ({ abTag: k.gueltig_ab, betragCent: k.betrag_cent }));
  return {
    id: mv.id,
    einheitId: mv.einheit_id,
    von: mv.beginn,
    bis: mv.ende ?? OFFEN,
    kaltmieten: stufen.length > 0
      ? stufen
      : mv.kaltmiete_cent > 0 ? [{ abTag: mv.beginn, betragCent: mv.kaltmiete_cent }] : [],
    vorauszahlungen: mv.vorauszahlungen.map((v) => ({
      abTag: v.gueltig_ab,
      betragCent: v.betriebskosten_cent + v.heizkosten_cent,
    })),
  };
}

function alsRechendarlehen(d: Darlehen): Darlehenfinanz {
  return {
    id: d.id,
    bezeichnung: d.bezeichnung,
    darlehenssummeCent: d.darlehenssumme_cent,
    auszahlungAm: d.auszahlung_am,
    zinsHundertstel: d.zins_hundertstel,
    rateMonatCent: d.rate_monat_cent,
    restschuldCent: d.restschuld_cent,
    restschuldAm: d.restschuld_am,
    zinsbindungBis: d.zinsbindung_bis,
  };
}

// --- Lesen -------------------------------------------------------------------

/**
 * Bestaetigt oder ohne Karte uebernommen: die Belege, die zaehlen, wie in der
 * Abrechnung (ADR 0315). Steht neben der Abfrage noch einmal, weil die
 * Nachbauten der Datenbank in den Tests `or` nicht auswerten.
 */
function zaehltAlsBestaetigt(b: Zeile): boolean {
  return b.vom_nutzer_geprueft === true || (b.automatisch_uebernommen_am ?? null) !== null;
}

function alsAbgleichbeleg(b: Zeile): Abgleichbeleg {
  return {
    id: String(b.id),
    geltende_art: (b.geltende_art as string | null) ?? null,
    lieferant: (b.lieferant as string | null) ?? null,
    rechnungsnummer: (b.rechnungsnummer as string | null) ?? null,
  };
}

/**
 * Der Name eines Jahres ueber alle Haeuser. Rein. ADR 0369, Punkt 5.
 *
 * Beginnt das Wirtschaftsjahr jedes Hauses am 1. Januar, heisst es "2025";
 * beginnt es bei keinem am 1. Januar, "2025/2026". Sind die Haeuser
 * verschieden, oder gibt es keines, das Jahr allein: ein Name fuer alle
 * wuerde dann fuer eines der Haeuser nicht stimmen, und die Namen je Haus
 * stehen an `objekte`.
 */
export function jahrNameUeberAlle(jahr: number, beginne: readonly { monat: number; tag: number }[]): string {
  const namen = new Set(beginne.map((b) => {
    const z = wirtschaftsjahr(b.monat, b.tag, jahr);
    return abrechnungsjahr(z.von, z.bis) ?? String(jahr);
  }));
  return namen.size === 1 ? [...namen][0] : String(jahr);
}

/**
 * Die Uebersicht eines Jahres: je Haus und als Summe.
 *
 * Alle Abfragen laufen unter den Zugriffsregeln des Angemeldeten. Ein Haus
 * ohne Kaufpreis bekommt keine Rendite, sondern null an dieser Stelle — das
 * Rechenmodul erfindet nichts, und die Oberflaeche sagt, was fehlt.
 *
 * `heute` ist der Tag, bis zu dem das Soll fuer die Abweichung zaehlt
 * (ADR 0393); die einzige Uhr dieses Weges, im Test festzuhalten.
 */
export async function ladeFinanzuebersicht(
  angemeldet: Angemeldet,
  jahr: number,
  heute: Tag = heuteInDeutschland(),
): Promise<Finanzantwort> {
  const { client } = angemeldet;

  const baeume = await ladeObjektbaeume(angemeldet);
  if (!baeume.ok) return baeume;

  const [anschaffungen, darlehen, belege, positionen, kostenarten, zahlungen] = await Promise.all([
    client.from('anschaffung').select('*'),
    client.from('darlehen').select('*').order('auszahlung_am'),
    // Bestaetigte Belege und ohne Karte uebernommene Rechnungen: die zaehlen
    // sofort, wie in der Abrechnung (ADR 0315, Folgen vom 2026-10-07; Lasse:
    // "gleich mitzaehlen"). Gefiltert wird unten noch einmal, weil die
    // Nachbauten der Datenbank in den Tests `or` nicht auswerten.
    client.from('beleg')
      .select('id, objekt_id, lieferant, rechnungsnummer, rechnungsdatum, zahlungsdatum, bezahlt_im_monat, bezahlt_im_jahr, geltende_art, vom_nutzer_geprueft, automatisch_uebernommen_am')
      .or('vom_nutzer_geprueft.eq.true,automatisch_uebernommen_am.not.is.null'),
    client.from('kostenposition')
      .select('id, beleg_id, objekt_id, kostenart_id, betrag_cent, leistungszeitraum_von, leistungszeitraum_bis, umlageschluessel'),
    client.from('kostenart').select('id, bezeichnung'),
    client.from('zahlung').select('mietverhaeltnis_id, datum, betrag_cent, art, umfang, vorauszahlung_vollstaendig, miete_vollstaendig, miete_bestaetigt_bis'),
  ]);
  if (anschaffungen.error) return fehler('serverfehler', `Anschaffung lesen: ${anschaffungen.error.message}`);
  if (darlehen.error) return fehler('serverfehler', `Darlehen lesen: ${darlehen.error.message}`);
  if (belege.error) return fehler('serverfehler', `Belege lesen: ${belege.error.message}`);
  if (positionen.error) return fehler('serverfehler', `Kostenpositionen lesen: ${positionen.error.message}`);
  if (kostenarten.error) return fehler('serverfehler', `Kostenarten lesen: ${kostenarten.error.message}`);
  if (zahlungen.error) return fehler('serverfehler', `Zahlungen lesen: ${zahlungen.error.message}`);

  // Welche Monate je Mietverhaeltnis bezahlt sind (ADR 0466, Punkt 7): aus dem
  // Fenster „Mieteingänge“ und aus den Jahresbestaetigungen, als Monate
  // gelesen. Sie treten an die Stelle der Jahresbestaetigungen.
  const mvMitZeitraum = new Map<string, { mv: Mietverhaeltnisfinanz; zeitraumZu: (bis: Tag) => { von: Tag; bis: Tag } }>();
  for (const o of baeume.objekte) {
    const zeitraumZu = (bis: Tag) => {
      const j = Number(bis.slice(0, 4));
      const z = wirtschaftsjahr(o.wirtschaftsjahr_beginn_monat, o.wirtschaftsjahr_beginn_tag, j);
      return z.bis === bis ? z : wirtschaftsjahr(o.wirtschaftsjahr_beginn_monat, o.wirtschaftsjahr_beginn_tag, j - 1);
    };
    for (const e of o.einheiten) for (const m of e.mietverhaeltnisse) mvMitZeitraum.set(m.id, { mv: alsRechenmietverhaeltnis(m), zeitraumZu });
  }
  const bezahlt = await bezahlteMonateJe(angemeldet, mvMitZeitraum);
  if (!(bezahlt instanceof Map)) return bezahlt;

  const anschaffungJeObjekt = new Map((anschaffungen.data as Zeile[]).map((a) => [String(a.objekt_id), a]));
  const darlehenJeObjekt = new Map<string, Zeile[]>();
  for (const d of darlehen.data as Zeile[]) {
    const id = String(d.objekt_id);
    darlehenJeObjekt.set(id, [...(darlehenJeObjekt.get(id) ?? []), d]);
  }
  const bezeichnungNach = new Map((kostenarten.data as Zeile[]).map((k) => [String(k.id), String(k.bezeichnung ?? 'Kostenart')]));
  // Die Blaetter, die ohne Blick uebernommen und noch nicht bestaetigt sind
  // (ADR 0206, Punkt 7). Unter ihnen die Vertraege, auf die ein
  // Mietverhaeltnis zeigt (ADR 0398, Punkt 3); die Abfrage oben liest sie mit.
  const ungepruefteBlaetter = new Set((belege.data as Zeile[])
    .filter((b) => b.vom_nutzer_geprueft !== true && (b.automatisch_uebernommen_am ?? null) !== null)
    .map((b) => String(b.id)));
  const posNachBeleg = new Map<string, Zeile[]>();
  for (const p of positionen.data as Zeile[]) {
    const id = String(p.beleg_id);
    posNachBeleg.set(id, [...(posNachBeleg.get(id) ?? []), p]);
  }

  const jahre = new Set<number>([jahr]);
  const diesesJahr = Number(heute.slice(0, 4));
  const merkeJahr = (t: string | null | undefined) => {
    if (t && DATUM.test(t)) jahre.add(Number(t.slice(0, 4)));
  };

  const objekte: Objektfinanzen[] = baeume.objekte.map((o: Objekt) => {
    const z = wirtschaftsjahr(o.wirtschaftsjahr_beginn_monat, o.wirtschaftsjahr_beginn_tag, jahr);
    const alleMvs = o.einheiten.flatMap((e) => e.mietverhaeltnisse);
    const mvIds = new Set(alleMvs.map((m) => m.id));
    for (const m of alleMvs) merkeJahr(m.beginn);

    // Welche Rechnung in dieses Jahr faellt, entscheidet das Abrechnungsprinzip.
    // Beim Abflussprinzip dieselbe Regel wie in der Abrechnung (ADR 0355,
    // lib/abfluss.ts): Zahlungsdatum, sonst der Monat, sonst das gespeicherte
    // Jahr, sonst bei Hausgeld und Messdienst der Leistungszeitraum, sonst
    // das Rechnungsdatum. Ohne jede Angabe zaehlt die Rechnung hier nicht; die
    // Abrechnung haelt dann an, die Uebersicht nicht.
    //
    // Beim Leistungsprinzip zaehlt jede Zeile mit dem Teil, der nach Tagen in
    // das Abrechnungsjahr des Hauses faellt; Hausgeld, Messdienst und Betraege
    // je Einheit ungeteilt in dem Jahr, in dem ihr Zeitraum endet (ADR 0290,
    // ADR 0398, Punkt 1). Bis zum 2026-10-18 zaehlte hier jede Zeile voll,
    // sobald eine das Jahr beruehrte: eine Versicherung von Juli bis Juni
    // stand in beiden Jahren ganz (#702, Punkt 2).
    //
    // Ist das Prinzip noch offen, ordnen die Finanzen nach dem Zahltag zu
    // (ADR 0353, Punkt 4): sie zeigen, was ein Haus gekostet hat, und halten
    // wegen einer Frage zur Betriebskostenabrechnung nicht an.
    const nachAbfluss = o.abrechnungsprinzip !== 'leistung';
    const kosten: Kostenzeilefinanz[] = [];
    // Die bestaetigten Belege dieses Hauses aus allen Jahren, und ihre Zeilen:
    // unter ihnen sucht `zugehoerigeRechnung` die Rechnung eines Abschlags,
    // wie in der Abrechnung -- beim Abflussprinzip kann die Schlussrechnung
    // erst im Folgejahr bezahlt sein.
    const belegeDesHauses = (belege.data as Zeile[]).filter((b) => String(b.objekt_id) === o.id && zaehltAlsBestaetigt(b));
    const abgleichbelege = belegeDesHauses.map(alsAbgleichbeleg);
    const abgleichzeilen: Abgleichzeile[] = belegeDesHauses.flatMap((b) => (posNachBeleg.get(String(b.id)) ?? []).map((p) => ({
      beleg_id: String(p.beleg_id),
      // Ohne Kostenart der leere Code, wie in der Abrechnung (ADR 0495, Punkt 6):
      // ein Abschlag und eine Schlussrechnung ohne Kostenart desselben
      // Lieferanten im selben Zeitraum gehoeren zusammen, an beiden Stellen gleich.
      kostenart_id: p.kostenart_id == null ? OHNE_KOSTENART : String(p.kostenart_id),
      leistungszeitraum_von: String(p.leistungszeitraum_von),
      leistungszeitraum_bis: String(p.leistungszeitraum_bis),
    })));
    // Die Messdienstabrechnung verteilt Geld, das ueber andere Belege
    // abgeflossen ist, und ist deshalb keine Ausgabe (ADR 0262, Issue #591).
    // Gemerkt wird nur, ob eine im Jahr liegt und ob ein Hausgeld daneben
    // steht: ohne Hausgeld sagt ein Hinweis, dass die Heizkosten hier fehlen.
    let messdienstImJahr = false;
    let hausgeldImJahr = false;
    for (const b of belegeDesHauses) {
      const art = (b.geltende_art as string | null) ?? null;
      const meine = (posNachBeleg.get(String(b.id)) ?? []).map((p) => ({
        // Ohne Kostenart (ADR 0495, Punkt 6): eine eigene Zeile „Ohne Kostenart“.
        kostenart_id: p.kostenart_id == null ? OHNE_KOSTENART : String(p.kostenart_id),
        betrag_cent: cent(p.betrag_cent as number),
        leistungszeitraum_von: String(p.leistungszeitraum_von),
        leistungszeitraum_bis: String(p.leistungszeitraum_bis),
        umlageschluessel: (p.umlageschluessel as string | null) ?? null,
      }));
      const angabe: Zahlungsangabe = {
        zahlungsdatum: (b.zahlungsdatum as string | null) ?? null,
        bezahltImMonat: alsMonat(b.bezahlt_im_monat),
        bezahltImJahr: (b.bezahlt_im_jahr as number | null) ?? null,
        rechnungsdatum: (b.rechnungsdatum as string | null) ?? null,
        belegart: art,
        leistungszeitraum: leistungszeitraumDerZeilen(meine),
      };
      const beginn = { monat: o.wirtschaftsjahr_beginn_monat, tag: o.wirtschaftsjahr_beginn_tag };
      const stelle = abflussstelle(angabe, beginn);
      if (stelle.art === 'tag') merkeJahr(stelle.tag);
      else if (stelle.art === 'jahr') jahre.add(stelle.jahr);
      else if (stelle.art === 'monat' || stelle.art === 'zeitraum') jahre.add(abflussjahr(angabe, beginn)!);
      const drin = nachAbfluss
        ? faelltInDenZeitraum(angabe, z) === true
        : belegImAbrechnungszeitraum('leistung', {
            zahlungsdatum: angabe.zahlungsdatum,
            bezahlt_im_jahr: angabe.bezahltImJahr,
            rechnungsdatum: angabe.rechnungsdatum,
            geltende_art: art,
          }, meine, z);
      if (!drin) continue;
      if (art === 'hausgeldabrechnung') hausgeldImJahr = true;
      if (art === 'messdienstabrechnung') {
        messdienstImJahr = true;
        continue;
      }
      // Ein Abschlag oder eine Mahnung zaehlt nur, solange die Rechnung fehlt,
      // zu der er gehoert (ADR 0398, Punkt 2, Issue #750). Liegt sie vor,
      // traegt sie den ganzen Betrag, und beide zu zaehlen hiesse, dieselbe
      // Leistung zweimal zu zaehlen. Fehlt sie, ist der bezahlte Abschlag
      // Geld, das das Konto verlassen hat; die Finanzen halten nicht an.
      if (traegtKeineEigenenKosten(art) && zugehoerigeRechnung(alsAbgleichbeleg(b), abgleichbelege, abgleichzeilen) !== null) continue;
      for (const p of nachAbfluss ? meine : zeilenNachLeistung(art, meine, z)) {
        kosten.push({
          bezeichnung: p.kostenart_id === OHNE_KOSTENART ? OHNE_KOSTENART_TEXT : bezeichnungNach.get(p.kostenart_id) ?? 'Kostenart',
          // Nach Tagen geteilt ohne verlorenen Cent, wie in der Abrechnung
          // (`zeilenNachLeistung`, ADR 0290, ADR 0398, Punkt 5).
          betragCent: cent(p.betrag_cent),
          // Ohne Schluessel (ADR 0254) ist die Zeile noch nicht verteilt:
          // weder umlagefaehig noch nicht umlagefaehig, sondern eine dritte
          // Klasse mit eigener Summe (Festlegung nach der Durchsicht, B2).
          umlagefaehig: umlagefaehigkeitFuerFinanzen(p.umlageschluessel),
        });
      }
    }

    // Eingegangen ist, was als Zahlung an einem Mietverhaeltnis dieses Hauses
    // steht — gleich, ob der Vermieter es eingetragen oder ein Kontoauszug es
    // gebracht hat. Die Kaution ist kein Einkommen und zaehlt nicht. Wogegen
    // es steht, entscheidet der Rechenkern je Mietverhaeltnis (ADR 0399,
    // Punkt 4): die bestaetigte Miete gegen Kaltmiete und Vorauszahlung, die
    // bestaetigte Vorauszahlung nur gegen die Vorauszahlung.
    //
    // Eine in den Finanzen bestaetigte Miete geht nicht mehr als Jahressumme
    // hinein, sondern als die Monate, die sie bezahlt (ADR 0466, Punkt 5).
    // Geht ein Betrag nicht in vollen Monaten auf, bleibt das Mietverhaeltnis
    // ohne Angabe.
    const monatszeilen = [...mvIds].flatMap((id) => (bezahlt.get(id) ?? []).map((m) => ({
      tag: `${m}-01`, betragCent: 0, einzeln: false, mietverhaeltnisId: id, umfang: 'monat' as const, vollstaendig: true,
    })));
    const eingaenge = (zahlungen.data as Zeile[])
      .filter((x) => mvIds.has(String(x.mietverhaeltnis_id)) && x.art !== 'kaution')
      .filter((x) => {
        merkeJahr(String(x.datum));
        return !(x.art === 'vermieter_bestaetigt' && x.umfang === 'miete');
      })
      .map((x) => {
        merkeJahr(String(x.datum));
        const bestaetigt = x.art === 'vermieter_bestaetigt';
        const miete = bestaetigt && x.umfang === 'miete';
        return {
          tag: String(x.datum),
          betragCent: cent(x.betrag_cent as number),
          /* `vermieter_bestaetigt` ist die Summe eines ganzen Zeitraums, kein
             Zahlungseingang an einem Tag. Alles andere ist einzeln. */
          einzeln: !bestaetigt,
          mietverhaeltnisId: String(x.mietverhaeltnis_id),
          ...(bestaetigt ? {
            umfang: miete ? 'miete' as const : 'vorauszahlung' as const,
            vollstaendig: miete ? x.miete_vollstaendig === true : x.vorauszahlung_vollstaendig === true,
          } : {}),
          ...(miete && typeof x.miete_bestaetigt_bis === 'string' ? { bestaetigtBis: x.miete_bestaetigt_bis } : {}),
        };
      });

    const finanzierung = alsFinanzierung(anschaffungJeObjekt.get(o.id), darlehenJeObjekt.get(o.id) ?? []);
    merkeJahr(finanzierung.anschaffung?.gekauft_am);
    for (const d of finanzierung.darlehen) merkeJahr(d.auszahlung_am);

    const eingabe: Finanzeingabe = {
      zeitraum: z,
      einheiten: o.einheiten
        .filter((e) => e.wird_vermietet)
        .map((e) => ({ id: e.id, wohnflaecheZehntel: Math.round((e.wohnflaeche_m2 ?? 0) * 10) })),
      mietverhaeltnisse: alleMvs.map(alsRechenmietverhaeltnis),
      zahlungen: [...eingaenge, ...monatszeilen],
      kosten,
      anschaffung: finanzierung.anschaffung
        ? {
            kaufpreisCent: finanzierung.anschaffung.kaufpreis_cent,
            nebenkostenCent: finanzierung.anschaffung.nebenkosten_cent,
            gekauftAm: finanzierung.anschaffung.gekauft_am,
          }
        : null,
      darlehen: finanzierung.darlehen.map(alsRechendarlehen),
      heute,
    };

    const gerechnet = rechneObjekt(eingabe);
    return {
      objekt_id: o.id,
      bezeichnung: o.bezeichnung,
      zeitraum_von: z.von,
      zeitraum_bis: z.bis,
      // "2025/2026", wenn das Wirtschaftsjahr nicht am 1. Januar beginnt (ADR 0369, Punkt 5).
      jahr_bezeichnung: abrechnungsjahr(z.von, z.bis) ?? String(jahr),
      kennzahlen: gerechnet.kennzahlen,
      monate: gerechnet.monate,
      kosten_nach_art: gerechnet.kostenNachArt,
      darlehen: gerechnet.darlehen,
      restschuldverlauf: gerechnet.restschuldverlauf,
      finanzierung,
      hinweise: messdienstImJahr && !hausgeldImJahr ? [HINWEIS_MESSDIENST] : [],
      // Welche Mietverhaeltnisse ohne Kaltmiete das Soll unvollstaendig machen,
      // damit die Oberflaeche danach fragt (ADR 0318, Punkt 6). Dieselbe
      // Lesart wie `alsRechenmietverhaeltnis` oben.
      kaltmiete_fehlt: fehlendeKaltmieten(o, z),
      // Mietverhaeltnisse aus einem unbestaetigten Vertrag: sie zaehlen oben
      // mit, und die Antwort nennt sie (ADR 0398, Punkt 3). Die Finanzen
      // halten nicht an (ADR 0353, Punkt 4); die Abrechnung schon.
      vertrag_unbestaetigt: unbestaetigteVertraege(o, z, ungepruefteBlaetter),
      // Nach welcher Miete die Finanzen dezent fragen (ADR 0399, Punkt 1).
      miete_nicht_bestaetigt: mieteNichtBestaetigt(o, gerechnet.mieteOffen),
      miete_bestaetigung_bis: gerechnet.mieteBestaetigungBis,
      // Dieselben Kennzahlen unter der Annahme „seit der letzten Bestaetigung
      // alles bezahlt“ (Issue #1234), gerechnet im Kern; null ohne Unterschied.
      unter_annahme: gerechnet.unterAnnahme,
    };
  });

  // Vom fruehesten Jahr, in dem etwas steht, bis heute — luckenlos, damit ein
  // Jahr ohne Belege nicht aus der Reihe faellt.
  const fruehestes = Math.min(...jahre, diesesJahr);
  const spaetestes = Math.max(...jahre, diesesJahr);
  const alleJahre: number[] = [];
  for (let j = fruehestes; j <= spaetestes; j++) alleJahre.push(j);

  const beginne = baeume.objekte.map((o: Objekt) => ({ monat: o.wirtschaftsjahr_beginn_monat, tag: o.wirtschaftsjahr_beginn_tag }));
  return {
    ok: true,
    jahr,
    jahre: alleJahre,
    jahr_bezeichnung: jahrNameUeberAlle(jahr, beginne),
    jahre_bezeichnungen: alleJahre.map((j) => jahrNameUeberAlle(j, beginne)),
    gesamt: kennzahlenAus(summiereBasis(objekte.map((o) => o.kennzahlen))),
    monate: summiereMonate(objekte.map((o) => o.monate)),
    gesamt_unter_annahme: gesamtUnterAnnahme(objekte),
    restschuldverlauf: summiereVerlauf(objekte.map((o) => o.restschuldverlauf)),
    objekte,
  };
}

/**
 * Der Hinweis aus ADR 0262, Punkt 3: eine Messdienstabrechnung im Jahr, aber
 * kein Hausgeld, ueber das sie bezahlt waere. Die Software setzt keinen
 * Betrag ein; sie sagt, was fehlt.
 */
export const HINWEIS_MESSDIENST =
  'Die Heizkostenabrechnung zählt in den Finanzen nicht als Ausgabe, denn sie verteilt nur Kosten. '
  + 'Die Heizkosten stehen hier, sobald die Rechnungen hochgeladen sind, über die sie bezahlt wurden, '
  + 'etwa für Brennstoff, Wartung und den Messdienst.';

/**
 * Die offenen Mietverhaeltnisse aus dem Rechenkern mit Einheit und Mieter,
 * wie `fehlendeKaltmieten` sie nennt. ADR 0399, Punkt 1.
 */
function mieteNichtBestaetigt(o: Objekt, offen: readonly MieteOffen[]): MieteNichtBestaetigt[] {
  return offen.flatMap((x) => {
    for (const e of o.einheiten) {
      const mv = e.mietverhaeltnisse.find((m) => m.id === x.mietverhaeltnisId);
      if (!mv) continue;
      const name = [mv.hauptmieter?.vorname, mv.hauptmieter?.nachname]
        .map((t) => (t ?? '').trim()).filter((t) => t !== '').join(' ');
      return [{
        mietverhaeltnis_id: mv.id,
        einheit_id: e.id,
        einheit: e.bezeichnung,
        mieter: name === '' ? null : name,
        beginn: mv.beginn,
        ende: mv.ende ?? null,
        bestaetigt_bis: x.bestaetigtBis,
        vorauszahlung_bestaetigt: x.vorauszahlungBestaetigt,
      }];
    }
    return [];
  });
}

// --- Schreiben ---------------------------------------------------------------

const GANZ = (n: unknown) => typeof n === 'number' && Number.isSafeInteger(n);

/** Was an der Eingabe fehlt, als Saetze. Alle auf einmal, wie in stammdaten.ts. */
export function finanzierungsmaengel(e: Finanzierungseingabe): string[] {
  const m: string[] = [];
  if (!e || typeof e !== 'object') return ['Erwartet werden Anschaffung und Darlehen.'];

  if (e.anschaffung !== null) {
    const a = e.anschaffung;
    if (!a || typeof a !== 'object') m.push('Die Anschaffung hat nicht die erwartete Form.');
    else {
      if (!GANZ(a.kaufpreis_cent) || a.kaufpreis_cent <= 0) m.push('Der Kaufpreis ist ein Betrag über null.');
      if (!GANZ(a.nebenkosten_cent) || a.nebenkosten_cent < 0) m.push('Die Erwerbsnebenkosten sind ein Betrag ab null.');
      if (a.gekauft_am !== null && !DATUM.test(String(a.gekauft_am))) m.push('Das Kaufdatum ist kein Datum.');
    }
  }

  if (!Array.isArray(e.darlehen)) return [...m, 'Die Darlehen sind eine Liste.'];
  e.darlehen.forEach((d: Darlehenseingabe, i) => {
    const wo = `Darlehen ${i + 1}`;
    if (!d || typeof d !== 'object') { m.push(`${wo} hat nicht die erwartete Form.`); return; }
    if (typeof d.bezeichnung !== 'string' || d.bezeichnung.trim() === '') m.push(`${wo}: Die Bezeichnung fehlt.`);
    if (!GANZ(d.darlehenssumme_cent) || d.darlehenssumme_cent <= 0) m.push(`${wo}: Die Darlehenssumme ist ein Betrag über null.`);
    if (!DATUM.test(String(d.auszahlung_am))) m.push(`${wo}: Der Auszahlungstag ist kein Datum.`);
    if (!GANZ(d.zins_hundertstel) || d.zins_hundertstel < 0 || d.zins_hundertstel > 10_000) m.push(`${wo}: Der Zinssatz liegt zwischen 0 und 100 Prozent.`);
    if (!GANZ(d.rate_monat_cent) || d.rate_monat_cent < 0) m.push(`${wo}: Die Rate ist ein Betrag ab null.`);
    if (!GANZ(d.restschuld_cent) || d.restschuld_cent < 0) m.push(`${wo}: Die Restschuld ist ein Betrag ab null.`);
    else if (GANZ(d.darlehenssumme_cent) && d.restschuld_cent > d.darlehenssumme_cent) m.push(`${wo}: Die Restschuld ist nicht höher als die Darlehenssumme.`);
    if (!DATUM.test(String(d.restschuld_am))) m.push(`${wo}: Der Stichtag der Restschuld ist kein Datum.`);
    else if (DATUM.test(String(d.auszahlung_am)) && d.restschuld_am < d.auszahlung_am) m.push(`${wo}: Der Stichtag der Restschuld liegt nicht vor der Auszahlung.`);
    if (d.zinsbindung_bis !== null && !DATUM.test(String(d.zinsbindung_bis))) m.push(`${wo}: Das Ende der Zinsbindung ist kein Datum.`);
  });
  return m;
}

/**
 * Kaufpreis und Darlehen eines Hauses ersetzen.
 *
 * Ersetzen und nicht aendern: die Liste der Darlehen kommt als Ganzes, wie die
 * Mietverhaeltnisse einer Wohnung (ersetzeMietverhaeltnisse). An einem
 * Darlehen haengt nichts, das ein Loeschen ueberleben muesste — anders als am
 * Mietverhaeltnis, und deshalb ist der einfache Weg hier der richtige.
 *
 * Keine Transaktion (PostgREST kennt keine ueber mehrere Aufrufe). Schlaegt
 * das Anlegen der Darlehen fehl, bleibt die Liste leer und die Antwort sagt es;
 * die Eingabe steht noch im Formular.
 */
export async function speichereFinanzierung(
  angemeldet: Angemeldet,
  objektId: string,
  eingabe: Finanzierungseingabe,
): Promise<Finanzierungsantwort> {
  const gefunden = finanzierungsmaengel(eingabe);
  if (gefunden.length) {
    return {
      ...absage('angaben_unvollstaendig', 'angaben_unvollstaendig', {}),
      code: 'angaben_unvollstaendig',
      maengel: gefunden,
    };
  }

  const { client, benutzerId } = angemeldet;

  const objekt = await client.from('objekt').select('id').eq('id', objektId).maybeSingle();
  if (objekt.error) return fehler('serverfehler', `Objekt lesen: ${objekt.error.message}`);
  if (!objekt.data) return absage('objekt_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'objekt' });

  if (eingabe.anschaffung === null) {
    const weg = await client.from('anschaffung').delete().eq('objekt_id', objektId);
    if (weg.error) return fehler('serverfehler', `Anschaffung loeschen: ${weg.error.message}`);
  } else {
    const zeile = {
      benutzer_id: benutzerId,
      objekt_id: objektId,
      kaufpreis_cent: eingabe.anschaffung.kaufpreis_cent,
      nebenkosten_cent: eingabe.anschaffung.nebenkosten_cent,
      gekauft_am: eingabe.anschaffung.gekauft_am,
    };
    // Erst aendern, dann anlegen — wie in pruefung.ts. Ein upsert braeuchte
    // die Bedingung on conflict (objekt_id), und die traegt PostgREST zwar,
    // aber zwei Aufrufe sind hier leichter zu lesen als eine Option.
    const geaendert = await client.from('anschaffung').update(zeile).eq('objekt_id', objektId).select('id');
    if (geaendert.error) return fehler('serverfehler', `Anschaffung ändern: ${geaendert.error.message}`);
    if (!geaendert.data?.length) {
      const angelegt = await client.from('anschaffung').insert(zeile);
      if (angelegt.error) return fehler('serverfehler', `Anschaffung anlegen: ${angelegt.error.message}`);
    }
  }

  const alt = await client.from('darlehen').delete().eq('objekt_id', objektId);
  if (alt.error) return fehler('serverfehler', `Darlehen loeschen: ${alt.error.message}`);

  if (eingabe.darlehen.length > 0) {
    const neu = await client.from('darlehen').insert(eingabe.darlehen.map((d) => ({
      benutzer_id: benutzerId,
      objekt_id: objektId,
      bezeichnung: d.bezeichnung.trim(),
      darlehenssumme_cent: d.darlehenssumme_cent,
      auszahlung_am: d.auszahlung_am,
      zins_hundertstel: d.zins_hundertstel,
      rate_monat_cent: d.rate_monat_cent,
      restschuld_cent: d.restschuld_cent,
      restschuld_am: d.restschuld_am,
      zinsbindung_bis: d.zinsbindung_bis,
    })));
    if (neu.error) return fehler('serverfehler', `Darlehen anlegen: ${neu.error.message}`);
  }

  return ladeFinanzierung(angemeldet, objektId);
}

/** Was fuer ein Haus gespeichert ist. */
export async function ladeFinanzierung(angemeldet: Angemeldet, objektId: string): Promise<Finanzierungsantwort> {
  const { client } = angemeldet;
  const [anschaffung, darlehen] = await Promise.all([
    client.from('anschaffung').select('*').eq('objekt_id', objektId).maybeSingle(),
    client.from('darlehen').select('*').eq('objekt_id', objektId).order('auszahlung_am'),
  ]);
  if (anschaffung.error) return fehler('serverfehler', `Anschaffung lesen: ${anschaffung.error.message}`);
  if (darlehen.error) return fehler('serverfehler', `Darlehen lesen: ${darlehen.error.message}`);
  return {
    ok: true,
    objekt_id: objektId,
    finanzierung: alsFinanzierung((anschaffung.data as Zeile | null) ?? undefined, darlehen.data as Zeile[]),
  };
}

/**
 * Wie eine Kostenzeile in den Finanzen zaehlt (ADR 0254, Punkt 4a). Null: noch
 * nicht verteilt, weil kein Schluessel da ist. Rein, damit die Abbildung ohne
 * Datenbank pruefbar ist.
 */
export function umlagefaehigkeitFuerFinanzen(schluessel: string | null): boolean | null {
  if (schluessel === null) return null;
  return schluessel !== 'nicht_umlagefaehig';
}

// --- Die gezahlte Miete bestaetigen (ADR 0399) --------------------------------

/**
 * Die gezahlte Miete eines Mietverhaeltnisses fuer ein Abrechnungsjahr
 * bestaetigen oder die Bestaetigung zuruecknehmen. ADR 0399, Punkte 2 und 3.
 *
 * Eine Zeile je Mietverhaeltnis und Zeitraumende mit `umfang = 'miete'`
 * (Migration 0140), neben der Vorauszahlung aus dem Schritt Kosten und ohne
 * sie anzufassen. „Vollständig gezahlt“ ist ein Vermerk: als eingegangen gilt
 * das vereinbarte Soll, auch nach einer Berichtigung; `betrag_cent` traegt nur
 * zur Auskunft das Soll beim Bestaetigen, wie bei der Vorauszahlung (ADR 0303).
 * Reichweite ist das Ende der begonnenen Monate, im laufenden Jahr also
 * „bis heute“, nach einem vergangenen sein Ende.
 *
 * Erst aendern, dann anlegen, ohne `upsert`: der eindeutige Index ist
 * partiell, wie bei `setzeZahlung` (lib/server/pruefung.ts). Eine Tabelle,
 * also kein Schreiben ueber mehrere (ADR 0397).
 *
 * Antwortet mit der Uebersicht des Jahres, damit die Oberflaeche nichts
 * nachrechnet.
 */
export async function setzeMietbestaetigung(
  angemeldet: Angemeldet,
  objektId: string,
  jahr: number,
  eingang: Mietbestaetigungseingabe,
  heute: Tag = heuteInDeutschland(),
): Promise<Finanzantwort> {
  if (!eingang || typeof eingang !== 'object'
      || typeof eingang.mietverhaeltnis_id !== 'string' || eingang.mietverhaeltnis_id === '') {
    return absage('rumpf_ungueltig', 'angaben_unvollstaendig', {}, 'mietverhaeltnis_id');
  }
  if (eingang.vollstaendig !== undefined && typeof eingang.vollstaendig !== 'boolean') {
    return absage('rumpf_ungueltig', 'angaben_unvollstaendig', {}, 'vollstaendig');
  }
  const vollstaendig = eingang.vollstaendig === true;
  const betrag = eingang.betrag_cent;
  // Entweder vollstaendig oder ein Betrag, nicht beides; ohne beides fehlt die Angabe.
  if ((vollstaendig && betrag !== undefined && betrag !== null) || (!vollstaendig && betrag === undefined)) {
    return absage('rumpf_ungueltig', 'angaben_unvollstaendig', {}, 'betrag_cent');
  }
  if (betrag !== undefined && betrag !== null && (!Number.isSafeInteger(betrag) || betrag < 0)) {
    return absage('rumpf_ungueltig', 'kein_betrag', { angabe: 'betrag_cent' }, 'betrag_cent');
  }

  const { client, benutzerId } = angemeldet;
  const objekt = await client.from('objekt')
    .select('id, wirtschaftsjahr_beginn_monat, wirtschaftsjahr_beginn_tag').eq('id', objektId).maybeSingle();
  if (objekt.error) return fehler('serverfehler', `Objekt lesen: ${objekt.error.message}`);
  if (!objekt.data) return absage('objekt_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'objekt' });
  const z = wirtschaftsjahr(objekt.data.wirtschaftsjahr_beginn_monat, objekt.data.wirtschaftsjahr_beginn_tag, jahr);

  const mv = await client.from('mietverhaeltnis')
    .select('id, einheit_id, beginn, ende').eq('id', eingang.mietverhaeltnis_id).maybeSingle();
  if (mv.error) return fehler('serverfehler', `Mietverhältnis lesen: ${mv.error.message}`);
  if (!mv.data) return absage('objekt_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'mietverhaeltnis' }, 'mietverhaeltnis_id');
  const einheit = await client.from('einheit').select('id, objekt_id').eq('id', mv.data.einheit_id).maybeSingle();
  if (einheit.error) return fehler('serverfehler', `Einheit lesen: ${einheit.error.message}`);
  if (!einheit.data || einheit.data.objekt_id !== objektId) {
    return absage('rumpf_ungueltig', 'nicht_in_diesem_objekt', { gegenstand: 'mietverhaeltnis' }, 'mietverhaeltnis_id');
  }

  // Bestaetigt wird, was begonnen hat: im laufenden Jahr bis zum Ende des
  // laufenden Monats (ADR 0393, ADR 0399 Punkt 3).
  const bis = endeDerBegonnenenMonate(z, heute);
  if (bis === null || mv.data.beginn > bis || (mv.data.ende ?? OFFEN) < z.von) {
    return absage('rumpf_ungueltig', 'nicht_im_zeitraum', { gegenstand: 'mietverhaeltnis' }, 'mietverhaeltnis_id');
  }

  if (!vollstaendig && betrag === null) {
    const weg = await client.from('zahlung').delete()
      .eq('mietverhaeltnis_id', eingang.mietverhaeltnis_id)
      .eq('art', 'vermieter_bestaetigt')
      .eq('umfang', 'miete')
      .eq('datum', z.bis);
    if (weg.error) return fehler('serverfehler', `Bestätigte Miete entfernen: ${weg.error.message}`);
    return ladeFinanzuebersicht(angemeldet, jahr, heute);
  }

  let betragCent = betrag ?? 0;
  if (vollstaendig) {
    const [kaltmieten, vorauszahlungen] = await Promise.all([
      client.from('kaltmiete_zeitraum').select('gueltig_ab, betrag_cent').eq('mietverhaeltnis_id', mv.data.id).order('gueltig_ab'),
      client.from('vorauszahlung_zeitraum').select('gueltig_ab, betriebskosten_cent, heizkosten_cent').eq('mietverhaeltnis_id', mv.data.id).order('gueltig_ab'),
    ]);
    if (kaltmieten.error) return fehler('serverfehler', `Kaltmieten lesen: ${kaltmieten.error.message}`);
    if (vorauszahlungen.error) return fehler('serverfehler', `Vorauszahlungen lesen: ${vorauszahlungen.error.message}`);
    betragCent = sollGesamtIm({
      id: mv.data.id,
      einheitId: mv.data.einheit_id,
      von: mv.data.beginn,
      bis: mv.data.ende ?? OFFEN,
      kaltmieten: kaltmieten.data.map((k) => ({ abTag: String(k.gueltig_ab), betragCent: cent(k.betrag_cent) })),
      vorauszahlungen: vorauszahlungen.data.map((v) => ({
        abTag: String(v.gueltig_ab), betragCent: cent(v.betriebskosten_cent) + cent(v.heizkosten_cent),
      })),
    }, { von: z.von, bis });
  }

  const zeile = {
    benutzer_id: benutzerId,
    mietverhaeltnis_id: eingang.mietverhaeltnis_id,
    datum: z.bis,
    betrag_cent: betragCent,
    art: 'vermieter_bestaetigt' as const,
    umfang: 'miete' as const,
    miete_vollstaendig: vollstaendig,
    miete_bestaetigt_bis: bis,
    vorauszahlung_vollstaendig: false,
    verwendungszweck: vollstaendig
      ? `Vom Vermieter bestätigt: Miete ${z.von} bis ${bis} vollständig gezahlt`
      : `Vom Vermieter bestätigte Miete ${z.von} bis ${bis}`,
  };
  const geaendert = await client.from('zahlung').update(zeile)
    .eq('mietverhaeltnis_id', eingang.mietverhaeltnis_id)
    .eq('art', 'vermieter_bestaetigt')
    .eq('umfang', 'miete')
    .eq('datum', z.bis)
    .select('id');
  if (geaendert.error) return fehler('serverfehler', `Bestätigte Miete ändern: ${geaendert.error.message}`);
  if (!geaendert.data?.length) {
    const angelegt = await client.from('zahlung').insert(zeile);
    if (angelegt.error) return fehler('serverfehler', `Bestätigte Miete eintragen: ${angelegt.error.message}`);
  }
  return ladeFinanzuebersicht(angemeldet, jahr, heute);
}
