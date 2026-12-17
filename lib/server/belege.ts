// Ein Beleg kommt herein: ablegen, verzeichnen — und spaeter lesen.
//
// Die Reihenfolge ist die Entscheidung. **Erst in den Bucket, dann die Zeile**
// — andersherum ist die Datei verloren, sobald etwas scheitert, und der Nutzer
// hat sie unter Umstaenden nur einmal. Siehe ADR 0051.
//
// **Das Lesen ist seit ADR 0079 ein eigener Aufruf.** `nimmBelegAn` legt ab und
// fragt kein Modell; `lieseBeleg` fragt es, und zwar erst, wenn der Vermieter
// seinen Teilschritt abschickt. Wer eine Datei vorher wieder wegnimmt, hat
// nichts bezahlt.
//
// Alles laeuft unter den Zugriffsregeln des angemeldeten Nutzers. Es gibt hier
// keinen Dienstschluessel und keine Abfrage, die einen braeuchte.

import { OHNE_KOSTENART } from '../katalog.ts';
import { createHash, randomUUID } from 'node:crypto';
import { medientyp, xmlIstRechnung, xmlTraegtSeite } from '../beleg/sortierung.ts';
import { HOECHSTENS_XML_ZEICHEN } from '../beleg/erechnung.ts';
import { zeilensummen } from '../zeilensumme.ts';
import {
  ordneEin, ordneNachBestaetigung, leseMit, greifeVor, geprueftesAus, kopflieferant, kopfrechnung, pruefeNach, type Verarbeitung,
} from '../beleg/verarbeitung.ts';
import { verankereGelesenes } from '../beleg/verankerung.ts';
import { aufstellungDerLesung, engAmBlatt } from '../beleg/am-blatt.ts';
import type { GepruefteEigeneAbrechnung, RohBeleg } from '../beleg/pruefung.ts';
import { liesAufnahmezeit, liesAusrichtung } from '../beleg/ausrichtung.ts';
import { gelesenAus, seitentexteAus } from '../beleg/seiten.ts';
import { befundFehlendeSeiten, offeneGrenzfragen, ZUSAMMENGEFUEGT } from '../beleg/zusammenfuegen.ts';
import { fensterOhneStation, stapelOhneStation, type Stapelzeile } from '../beleg/stapel.ts';
import type { Lesebogen } from '../beleg/weiche.ts';
import { fuehreZusammen, angekuendigteSeiten, nummeriereNeu, VON_HAND_GELOEST } from './dokument.ts';
import { istDokumentart, VERZEICHNIS } from '../beleg/feldverzeichnis.ts';
import { bogenDerLesung, istVorauswahl, neuZuLesenMit, schemaFuer, stelleWeiche } from '../beleg/weiche.ts';
import { hinweisMehrereObjekte, ordneObjektZu, type Zuordnungsobjekt } from '../beleg/objektzuordnung.ts';
import {
  alsObjektzeile, anschriftzeile, ausgang, erkenneHaus, halteZuordnungFest, hauskandidatenAus, passendeAus,
  type Objektzeile,
} from './wiedererkennung.ts';
import { genannteObjektanschrift, hausnamen } from '../anschrift.ts';
import { doppelverdachtJeDokument, fruehereDateien } from '../doppelerfassung.ts';
import { alsDateikennzeichen, dieselbeDateiAus, dieselbeDateiZu } from './dieselbe-datei.ts';
import { alsBestandsbeleg, zaehltFuerDasDoppel } from './doppelverdacht.ts';
import { artaufruf, fassung, modellaufruf, MODELL, type Aufruf } from './modell.ts';
import { richteAufNachDemLesen } from './aufrichten.ts';
import { zaehleLesen } from './leseverbrauch.ts';
import {
  festeArtDesDokuments, festFuer, objektanschriftAus, type FesteArt, type Objektanschrift,
} from '../beleg/art.ts';
import {
  absage, ablegeStueckweise, fehler, istTagesgrenze, mitUrsache, type Angemeldet, type Datenbankclient,
} from './supabase.ts';
import { satzZu } from '../meldungen.ts';
import { holeZurueck, legeBeiseite } from './beiseite.ts';
import { beginneEntfernung, schliesseEntfernung } from './entfernung.ts';
import { ladeAbgeloeste } from './abgeloest.ts';
import { anschriftDerAbrechnung, erkanntesObjekt, imArchiv } from '../fremde-abrechnung.ts';
import {
  anzeigefassung, anzeigeordner, anzeigepfad, ANZEIGE_MEDIENTYP, bildpunkte, HOECHSTE_BILDPUNKTE, HOECHSTENS_SEITEN,
  istSeitengrenze,
} from './anzeige.ts';
import { profilFehlt, stufeAbgeschlossen } from './upload.ts';
import { inStuecken } from './stuecke.ts';
import {
  angabenFuerDenNamen, benenne, geltenderNameVonHand, nameVonHand, type Benennungseingang,
} from '../beleg/benennung.ts';
import { SCHWELLE_KLAR } from '../vertrag.ts';
import { uebernahmezustand } from '../lesezustand.ts';
import { AUSFALL_VORSPANN, lesezustand, versuchtNoch, warAusfall, type Kurzlesung } from '../beleg/lesezustand.ts';
import { SCHEMATA } from '../beleg/schemata.ts';
import { aufteilungAusLesung } from '../verbrauchsanteil-vorschlag.ts';
import { liestStimmigNull } from '../beleg/pruefung.ts';
// Die Antwort auf die Rueckfrage zur Umlagefaehigkeit, aus der Zeile gelesen (ADR 0317).
import { antwortAus } from '../klaerung.ts';
import { postenDerMessdienstabrechnung, type Messdienstposten } from '../messdienstposten.ts';
import { imMessdienstDesHauses } from './im-messdienst.ts';
import { laufenderMonat as laufenderMonatIn } from './heute.ts';
import {
  abflussjahr, alsMonat, KALENDERJAHR, leistungszeitraumDerLesung, leistungszeitraumDerZeilen, zahlungsfrage,
  type Jahresbeginn, type Zahlungsangabe,
} from '../abfluss.ts';
import type {
  AufteilungAbgebrochen, Beleg, BelegAngenommen, BelegAufgeteilt, BelegEntfernt, BelegGelesen, Belegliste,
  BelegUmbenannt,
  BelegNichtLesbar, Belegstatus, DieselbeDatei, Dokumentart, Erkennung, Fehler, ImMessdienstAnDerRechnung, Objektfall,
  Objektvorschlag,
  LohnkostenDesMessdienstes, PassendesObjekt,
  PositionAusgang,
  Umlageschluessel, Uploadstufe, Verankerung, Wiederherstellbar,
} from '../vertrag.ts';

/**
 * Was der Bucket annimmt. Steht so in Migration 0011 am Bucket-Eintrag.
 *
 * Ausgefuehrt, damit die Umkehrung daneben daraus entstehen kann: aus der
 * Endung im abgelegten Pfad wieder ein Medientyp. Zwei Listen an zwei Orten
 * laufen auseinander.
 */
export const ERLAUBT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/heic': 'heic',
  'image/heif': 'heif',
  'image/tiff': 'tiff',
  'application/pdf': 'pdf',
  'application/xml': 'xml',
  'text/xml': 'xml',
};

const TYP_JE_ENDUNG: Record<string, string> = Object.fromEntries(
  Object.entries(ERLAUBT).map(([typ, endung]) => [endung, typ]),
);

/**
 * Der Medientyp aus der Endung des abgelegten Pfades.
 *
 * **Deshalb hat `medientyp` keine Spalte.** Der Pfad traegt die Endung, die
 * `ERLAUBT` beim Ablegen dem erkannten Typ zugeordnet hat; eine Spalte waere
 * ein zweiter Ort fuer dieselbe Auskunft und koennte auseinanderlaufen —
 * dasselbe Argument wie bei `status` und `kostenbeleg`. Siehe Migration 0041.
 *
 * Null heisst: kein Pfad, keine Endung, oder eine Endung, die nicht aus dieser
 * Liste kommt. Geraten wird nichts.
 *
 * Stand hier bis zum 2026-09-18 in `blatt.ts`. Sie ist hierher gezogen, weil
 * sie nun zwei Aufrufer hat und `ERLAUBT` hier wohnt: andersherum haette
 * `belege.ts` aus `blatt.ts` importieren muessen, das schon von hier importiert.
 */
export function medientypAus(pfad: string | null): string | null {
  if (pfad === null || !pfad.includes('.')) return null;
  return TYP_JE_ENDUNG[pfad.slice(pfad.lastIndexOf('.') + 1).toLowerCase()] ?? null;
}

/** 25 MiB, wie am Bucket. Hier noch einmal, damit die Absage frueher kommt. */
const HOECHSTGROESSE = 26_214_400;

/**
 * Was ein Upload ueber die Datei hinaus mitbringt: die Grenzmarken des
 * Formulars, Dateiname, `objekt_id` und `art`. Wenige hundert Bytes; der
 * Rest ist Luft, damit eine Datei knapp unter der Grenze nicht am Rahmen
 * scheitert.
 */
const RAHMEN = 65_536;

/**
 * Die Absage fuer eine zu grosse Datei, mit der Kennung aus dem Katalog
 * (Regel 10). Ohne Groesse, wenn das Lesen abgebrochen wurde: dann steht nur
 * fest, dass sie ueber der Grenze liegt.
 */
function zuGross(bytes: number | null): Fehler {
  return absage('datei_zu_gross', 'datei_zu_gross', {
    grenze_mib: HOECHSTGROESSE / 1024 / 1024,
    groesse_mib: bytes === null ? null : bytes / 1024 / 1024,
  });
}

/**
 * Das Formular eines Uploads, gelesen erst nach der Groessenpruefung.
 * ADR 0298, Punkt 1.
 *
 * Bis zum 2026-10-06 las die Route den ganzen Rumpf mit `formData()`, und erst
 * `nimmBelegAn` verglich ihn mit den 25 MiB. Eine Datei von einem Gigabyte lag
 * also ganz im Speicher, bevor sie abgelehnt wurde (Issue #704).
 *
 * Zwei Riegel. Die angekuendigte Laenge kostet nichts und lehnt ab, bevor ein
 * Byte gelesen ist. Fehlt sie oder stimmt sie nicht, wird beim Lesen
 * mitgezaehlt und abgebrochen, sobald die Grenze ueberschritten ist.
 */
export async function belegformular(
  anfrage: Request,
): Promise<{ ok: true; formular: FormData } | Fehler> {
  const grenze = HOECHSTGROESSE + RAHMEN;
  const angekuendigt = Number(anfrage.headers.get('content-length'));
  if (Number.isFinite(angekuendigt) && angekuendigt > grenze) return zuGross(angekuendigt - RAHMEN);

  const formfehler = absage('typ_nicht_erlaubt', 'anfrage_ungeformt', {});
  if (!anfrage.body) return formfehler;

  // Auch das Lesen selbst im `try`: bricht der Absender mitten im Upload ab,
  // wirft `read()`, und das kam bisher ueber `formData()` als dieselbe Absage.
  try {
    const stuecke: Uint8Array[] = [];
    let gelesen = 0;
    const leser = anfrage.body.getReader();
    for (;;) {
      const { done, value } = await leser.read();
      if (done) break;
      gelesen += value.byteLength;
      if (gelesen > grenze) {
        await leser.cancel();
        return zuGross(null);
      }
      stuecke.push(value);
    }
    const rumpf = new Blob(stuecke as BlobPart[]);
    const art = anfrage.headers.get('content-type') ?? '';
    return { ok: true, formular: await new Response(rumpf, { headers: { 'content-type': art } }).formData() };
  } catch {
    return formfehler;
  }
}

export const BUCKET = 'belege';

export type Belegannahme = BelegAngenommen | Fehler;
export type Leseantwort = BelegGelesen | BelegNichtLesbar | Fehler;
export type Belegantwort = Belegliste | Fehler;
export type Zuordnungsantwort = { ok: true; beleg: Beleg } | Fehler;
export type Entfernt = BelegEntfernt | Fehler;

/**
 * Wer die Nacharbeit ausfuehrt, die nach der Antwort kommen darf.
 *
 * Uebergeben und nicht importiert, aus demselben Grund wie der Modellaufruf
 * in lib/beleg/verarbeitung.ts: `after` wohnt in `next/server`, und lib/
 * kennt Next nicht — die Abhaengigkeit zeigt vom Rand zum Kern und nicht
 * umgekehrt (ADR 0045). Die Route reicht es herein.
 *
 * Der Ausfall ist die alte Fassung: wird nichts uebergeben, laeuft die
 * Aufgabe sofort und wird abgewartet. Ein Test und ein Aufrufer ohne Route
 * bekommen damit dasselbe Verhalten wie vorher.
 */
export type Nacharbeit = (aufgabe: () => Promise<void>) => void | Promise<void>;

const SOFORT: Nacharbeit = (aufgabe) => aufgabe();

/**
 * Nimmt eine Belegdatei an und legt sie ab. Gelesen wird sie hier nicht.
 *
 * Der Medientyp kommt aus den ersten Bytes und nicht aus dem Kopf der Anfrage:
 * was der Browser behauptet, ist eine Angabe des Absenders.
 *
 * `art` ist der Teilschritt des gefuehrten Uploads, in dem der Vermieter die
 * Datei abgelegt hat. Die Pruefung steht hier und nicht in der Route: nach
 * ADR 0045 darf `app/api/` nur aus `lib/server/` und `next/` importieren, und
 * die Stufenliste wohnt in `lib/beleg/weiche.ts`.
 *
 * `nachher` bekommt die Anzeigefassung (ADR 0138). Sie gehoert hierher, weil
 * die Bytes hier liegen, und nicht in die Wartezeit des Vermieters.
 */
/**
 * Der Dateiname, wie er gespeichert, protokolliert und angezeigt wird: ohne
 * Steuerzeichen, ohne Leerraum an den Raendern, hoechstens 255 Zeichen, die
 * Endung bleibt erhalten. Leer wird zu "ohne-namen". Bis zum 2026-10-22 kam
 * der Name aus dem Formular ungekuerzt in Datenbank, Protokoll und Listen
 * (Befund 16 der zweiten Sicherheitspruefung).
 */
export function bereinigterDateiname(roh: string | null | undefined): string {
  const ohne = (roh ?? '').replace(/[\u0000-\u001f\u007f]/g, '').trim();
  if (ohne === '') return 'ohne-namen';
  if (ohne.length <= 255) return ohne;
  const punkt = ohne.lastIndexOf('.');
  const endung = punkt > 0 && ohne.length - punkt <= 10 ? ohne.slice(punkt) : '';
  return ohne.slice(0, 255 - endung.length) + endung;
}

export async function nimmBelegAn(
  angemeldet: Angemeldet,
  eingang: {
    daten: Uint8Array; dateiname: string;
    objektId?: string | null; art?: string | null;
    /**
     * Der Anschlussgrund von Anfang an. Nur fuer eine nachgereichte Seite
     * (ADR 0446, Punkt 11): `VON_HAND_GELOEST`, damit sie bis zum Anhaengen
     * kein Zusammenfuegen anfasst.
     */
    anschlussGrund?: string | null;
  },
  nachher: Nacharbeit = SOFORT,
): Promise<Belegannahme> {
  const { client, benutzerId } = angemeldet;
  const { daten } = eingang;
  const dateiname = bereinigterDateiname(eingang.dateiname);
  const objektId = eingang.objektId ?? null;

  // Ein unbekannter Wert wird abgewiesen und nicht uebergangen. Ein Feld
  // stillschweigend fallenzulassen ist genau der Zustand, den ADR 0074
  // beendet hat; ihn fuer ungueltige Werte zu behalten hiesse, ihn zur Haelfte
  // zu behalten.
  const rohStufe = eingang.art ?? null;
  if (rohStufe !== null && !istVorauswahl(rohStufe)) {
    return absage('rumpf_ungueltig', 'anfrage_ungeformt', {}, 'art');
  }
  const stufe: Uploadstufe | null = rohStufe;

  if (daten.byteLength === 0) {
    return absage('datei_leer', 'datei_leer', {});
  }
  if (daten.byteLength > HOECHSTGROESSE) return zuGross(daten.byteLength);

  const typ = medientyp(daten);
  const endung = typ === null ? undefined : ERLAUBT[typ];
  // `typ === null` steht hier mit im Ausstieg, obwohl `endung` daraus schon
  // folgt: nur so weiss der Uebersetzer unterhalb dieser Zeile, dass der Typ
  // gesetzt ist, und das Ablegen kommt ohne Behauptung darueber aus.
  if (typ === null || !endung) {
    return fehler(
      'typ_nicht_erlaubt',
      `${dateiname} ist kein Dateityp, den die Ablage annimmt (erkannt: ${typ ?? 'unbekannt'}). `
        + 'Erlaubt sind JPEG, PNG, WebP, HEIC, HEIF, TIFF, PDF und XML.',
    );
  }

  // Eine XML-Datei, die keine Rechnung ist, wird nicht abgelegt (Issue #1174,
  // Punkt 3; ADR 0395, Entscheidung 7). Jede Datei, die mit "<" beginnt, gilt
  // an den ersten Bytes als XML, auch ein SVG oder eine Webseite; bis zum
  // 2026-10-18 lagen sie danach im Bucket und oeffneten sich ueber die
  // signierte Adresse auf der Herkunft der Ablage, abgewiesen erst beim Lesen.
  // Gefragt wird hier, nach derselben Regel wie beim Lesen (`sortiere`), und
  // vor dem Bucket, weil die Bytes hier liegen: kein Ablegen und Entfernen.
  // Vor der Station: ein SVG im Schritt Mietvertraege ist keine Rechnung, die
  // dort nur falsch liegt.
  if (typ === 'application/xml' && (!xmlIstRechnung(daten) || xmlTraegtSeite(daten))) {
    return absage('typ_nicht_erlaubt', 'xml_keine_rechnung', { datei: dateiname }, 'datei');
  }

  // Eine XML-Rechnung hat ihre eigene, kleinere Grenze: gelesen wird sie als
  // ganzer Baum im Speicher (`HOECHSTENS_XML_ZEICHEN` in lib/beleg/erechnung.ts,
  // Befund 1 der zweiten Sicherheitspruefung vom 2026-10-22). Hier, damit eine
  // groessere gar nicht erst in der Ablage liegt und der Vermieter erfaehrt,
  // warum sie nicht gelesen wird.
  if (typ === 'application/xml' && daten.byteLength > HOECHSTENS_XML_ZEICHEN) {
    return absage('datei_zu_gross', 'datei_zu_gross', {
      grenze_mib: HOECHSTENS_XML_ZEICHEN / 1024 / 1024, groesse_mib: daten.byteLength / 1024 / 1024,
      typ: 'xml', datei: dateiname,
    }, 'datei');
  }

  // Eine XML in der Station "Mietvertraege" wird abgewiesen. XML ist hier
  // ausschliesslich ein Rechnungsformat — ZUGFeRD, Factur-X, XRechnung —, und
  // ein Mietvertrag ist keines davon. Das ist keine Vermutung ueber den
  // Inhalt, sondern eine Aussage ueber das Format: aus diesen Dateien laesst
  // sich kein Mietvertrag lesen, weil keine darin stehen kann. ADR 0081.
  //
  // Ein ZUGFeRD faellt ausdruecklich NICHT darunter: es ist ein PDF und
  // traegt sein Blatt bei sich. Es dort abzulegen ist ein Widerspruch, ueber
  // den der Vermieter entscheidet (ADR 0074), und keine Unmoeglichkeit.
  if (stufe === 'mietvertrag' && (typ === 'application/xml' || typ === 'text/xml')) {
    return fehler(
      'passt_nicht_zur_stufe',
      `${dateiname} ist eine XML-Datei. In diesem Schritt sind Mietverträge `
        + 'erwartet, und ein Mietvertrag liegt nie als XML vor — dieses Format '
        + 'tragen elektronische Rechnungen. Als Rechnung ist die Datei '
        + 'willkommen, im Schritt Rechnungen.',
      'datei',
    );
  }

  // Ein Bild wird angenommen und fuer die Anzeige verkleinert; abgelehnt wird
  // nur, was ausgepackt den Server lahmlegen kann. Gemessen am Kopf, bevor
  // irgendetwas ausgepackt ist. ADR 0298, Punkt 2.
  const punkte = await bildpunkte(daten, typ);
  if (punkte !== null && punkte > HOECHSTE_BILDPUNKTE) {
    return fehler(
      'datei_zu_gross',
      `${dateiname} hat rund ${Math.round(punkte / 1_000_000)} Megapixel. Mehr als `
        + `${HOECHSTE_BILDPUNKTE / 1_000_000} nimmt die Ablage nicht an. Scannen oder fotografieren Sie `
        + 'mit geringerer Auflösung.',
      'datei',
    );
  }

  // Gehoert das Objekt dem Nutzer? Die Abfrage laeuft unter seinen
  // Zugriffsregeln: ein fremdes Objekt liefert null Zeilen und ist damit von
  // einem nicht vorhandenen nicht zu unterscheiden. Genau so soll es sein.
  if (objektId !== null) {
    const objekt = await client.from('objekt').select('id').eq('id', objektId).maybeSingle();
    if (objekt.error) {
      return fehler('serverfehler', `Objekt nachschlagen: ${objekt.error.message}`);
    }
    if (!objekt.data) {
      return absage('objekt_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'objekt' });
    }
  }

  // Nach der Pruefung der Bildpunkte, die die Datenbank nicht fragt
  // (tests/anzeige.test.ts), vor dem Ablegen (#1154).
  const ohneProfil = await profilFehlt(angemeldet);
  if (ohneProfil !== null) return ohneProfil;

  const belegId = randomUUID();
  // Der Fingerabdruck der Datei, fuer den Hinweis auf dieselbe Datei im Konto
  // (Issue #436, Migration 0065). Ueber die Bytes, wie sie abgelegt werden.
  const sha256 = createHash('sha256').update(daten).digest('hex');
  // Der erste Abschnitt traegt die Trennung; die Storage-Regel prueft genau
  // ihn gegen auth.uid(). Siehe Migration 0011.
  //
  // Ohne Objekt geht die Datei in den Eingang. Die Regel prueft nur den ersten
  // Abschnitt, `eingang` braucht deshalb keine eigene Storage-Policy — und ein
  // Objekt kann dort nicht heissen, weil eine Kennung eine uuid ist.
  const pfad = objektId === null
    ? `${benutzerId}/eingang/${belegId}.${endung}`
    : `${benutzerId}/${objektId}/${belegId}.${endung}`;

  // In Stuecken und nicht in einem Zug: eine Anfrage ueber mehrere Megabyte
  // reisst auf einer schlechten Leitung ab, und genau das ist am 2026-09-19
  // gemessen worden. Die Begruendung samt Messwerten steht bei
  // `ablegeStueckweise` in lib/server/supabase.ts.
  const abgelegt = await ablegeStueckweise(angemeldet, {
    bucket: BUCKET, pfad, daten, typ,
  });
  if (!abgelegt.ok) {
    // Der Satz von `ablegeStueckweise` nennt Status und Abriss; er geht ins
    // Protokoll, nicht an den Vermieter (Issue #1176, Punkt 1).
    return mitUrsache(absage('ablage_gescheitert', 'datei_nicht_hochgeladen', {}, 'datei'), abgelegt.meldung);
  }

  // Ab hier liegt die Datei. Gelesen wird sie nicht — das ist `lieseBeleg`,
  // und es geschieht erst, wenn der Vermieter seinen Teilschritt abschickt.
  const beleg = await client.from('beleg').insert({
    id: belegId,
    benutzer_id: benutzerId,
    objekt_id: objektId,
    // Die Vorgabe des Vermieters, fuer Hinweis und Weg zurueck, falls die
    // Erkennung das Dokument nach dem Lesen umhaengt (ADR 0352).
    objekt_vorbelegt_id: objektId,
    erklaerte_art: stufe,
    ...(eingang.anschlussGrund ? { anschluss_grund: eingang.anschlussGrund } : {}),
    datei_pfad: pfad,
    original_dateiname: dateiname,
    // Wie gross die Datei ist. Die Zahl liegt hier ohnehin in der Hand — die
    // Schranken oben haben sie gerade zweimal gelesen —, und sie ist danach
    // nicht mehr zu bekommen, ohne die Ablage zu fragen. Bis zum 2026-09-18
    // wurde sie fallen gelassen, und die Liste zeigte "0 B". Migration 0041.
    //
    // Der Medientyp steht bewusst **nicht** daneben: er ergibt sich aus der
    // Endung in `datei_pfad`, siehe medientypAus().
    groesse_bytes: daten.byteLength,
    datei_sha256: sha256,
    // Eine Vermutung, und das Lesen berichtigt sie: ein ZUGFeRD mit Zeilen im
    // XML ist 'import'. Zwischen Ablegen und Lesen steht hier der haeufigere
    // der beiden Werte und nicht 'manuell' — von Hand ist an einer
    // hochgeladenen Datei nichts erfasst.
    erfassungsquelle: 'ocr',
    vom_nutzer_geprueft: false,
    // Wann das Foto gemacht wurde, aus EXIF. Sie gibt den Blaettern ihre
    // Reihenfolge, wenn sie nicht in der Reihenfolge der Aufnahme hochgeladen
    // wurden — und nur an dieser Reihenfolge entscheidet sich, welches Blatt
    // das Blatt davor ist. Null bei einem PDF oder einem Bild ohne Angabe;
    // dann zaehlt, wann die Datei abgelegt wurde. Siehe ADR 0088.
    //
    // Der Abstand zwischen zwei Aufnahmen wird ausdruecklich **nicht** als
    // Trennmerkmal benutzt: er hat am eigenen Bestand den Median fuenf
    // Sekunden, und zwischen "naechste Seite" und "naechstes Dokument" liegt
    // keine Luecke. Siehe ADR 0058.
    aufgenommen_am: liesAufnahmezeit(daten),
    // Wie das Bild zum Anzeigen zu drehen ist, aus EXIF. Gebraucht wird sie
    // erst viel spaeter — beim Pruefbildschirm, der die Kaesten des Anbieters
    // ueber das Bild legt: er meldet sie im **gespeicherten** Rahmen, der
    // Browser dreht beim Anzeigen. Bei 113 von 124 Aufnahmen aus dem Bestand
    // faellt das auseinander.
    //
    // Gelesen wird sie hier und nicht dort, weil hier die Bytes liegen. Dort
    // hiesse es, eine bis zu 25 MiB grosse Datei zu holen, um zwei Bytes zu
    // lesen. Derselbe TIFF-Kopf wie oben, ein Aufruf mehr. Siehe ADR 0092.
    //
    // Nicht fuer HEIC und HEIF: die tragen ihre Drehung als eigene Angabe in
    // der Datei, und jeder Decoder wendet sie an. Die EXIF-Ausrichtung dazu
    // ist dann schon erledigt, und wer sie noch einmal anwendet, dreht
    // zweimal. Die Blattansicht gleicht das fuer alte Zeilen aus
    // (giltAlsAufgerichtet in blatt.ts); hier entsteht es gar nicht erst.
    ausrichtung: typ === 'image/heic' || typ === 'image/heif' ? 1 : liesAusrichtung(daten),
  }).select('id').single();

  if (beleg.error) {
    await client.storage.from(BUCKET).remove([pfad]);
    if (istTagesgrenze(beleg.error)) {
      return absage('tagesgrenze_erreicht', 'tagesgrenze_erreicht', { was: 'dokumente' }, 'datei');
    }
    return fehler('serverfehler', `Beleg anlegen: ${beleg.error.message}`);
  }

  // Die Anzeigefassungen fuer ein Blatt, das der Pruefbildschirm als Bild
  // braucht (ADR 0187): hier, weil die Bytes hier liegen - aber nicht mehr in
  // der Wartezeit des Vermieters. Wer sie ausfuehrt, entscheidet der Aufrufer.
  await nachher(() => legeAnzeigefassungAb(angemeldet, belegId, daten, typ));

  return {
    ok: true,
    beleg_id: belegId,
    erklaerte_art: stufe,
    dieselbe_datei: await dieselbeDateiZu(client, belegId),
  };
}

/**
 * Die Anzeigefassungen erzeugen und ablegen, eine je Seite (ADR 0187).
 *
 * Scheitert das, scheitert nichts sonst: der Beleg steht, die Blattansicht
 * versucht es beim ersten Abruf noch einmal und nennt sonst das Original.
 * Deshalb wirft diese Funktion nicht - sie laeuft im Regelfall, nachdem die
 * Antwort schon draussen ist, und dort gibt es niemanden mehr, der einen
 * Fehler entgegennehmen koennte.
 */
export async function legeAnzeigefassungAb(
  angemeldet: Angemeldet,
  belegId: string,
  daten: Uint8Array,
  typ: string,
): Promise<void> {
  try {
    const anzeige = await anzeigefassung(daten, typ);
    if (anzeige === null) return;
    // Nebeneinander: bei einem neunseitigen Vertrag sind es neun Ablagen, und
    // nacheinander waere das neunmal die Umlaufzeit zur Ablage.
    await Promise.all(anzeige.map((seite, i) => angemeldet.client.storage.from(BUCKET)
      .upload(anzeigepfad(angemeldet.benutzerId, belegId, i + 1), seite, {
        contentType: ANZEIGE_MEDIENTYP, upsert: true,
      })));
  } catch {
    // Absichtlich still. Siehe oben.
  }
}

// --- Lesen -------------------------------------------------------------------

/**
 * Ob Stufe und gelesene Art einander widersprechen.
 *
 * Die Regel steht in `stelleWeiche` und wird hier nicht nachgebaut, sondern
 * gefragt. Noetig ist der Aufruf, weil der XML-Weg die Weiche nie stellt: eine
 * E-Rechnung ist eine Rechnung, das steht im XML und wird nicht geraten. Ohne
 * ihn fiele der Widerspruch auf genau diesem Weg lautlos weg.
 */
function widerspruchZurStufe(art: Dokumentart | null, stufe: Uploadstufe | null): boolean {
  if (art === null || stufe === null) return false;
  return stelleWeiche(art, stufe).widerspruch;
}

/**
 * Der Widerspruch zur Stufe, gegen die geltende Art gebildet. ADR 0234,
 * Punkt 6: hat der Vermieter eine Art bestaetigt, ist der Widerspruch
 * beantwortet — er hat ihn gesehen und entschieden —, und es steht keiner mehr
 * da. Sonst wie bisher gegen die gelesene Art.
 */
function widerspruchFuer(
  gelesen: Dokumentart | null,
  bestaetigt: Dokumentart | null,
  stufe: Uploadstufe | null,
): boolean {
  return bestaetigt === null && widerspruchZurStufe(gelesen, stufe);
}

/** Eine Art aus einer Spalte, oder null, wenn dort keine bekannte steht. */
function artAus(wert: unknown): Dokumentart | null {
  return typeof wert === 'string' && istDokumentart(wert) ? wert : null;
}

/**
 * Die Extraktionszeile schreiben.
 *
 * Sie entsteht auch bei einem gescheiterten Aufruf: ein Beleg ohne jede Spur
 * des Fehlversuchs saehe aus wie ein nie gelesener — und seit ADR 0079 ist
 * "nie gelesen" ein eigener Zustand, der etwas anderes heisst.
 *
 * Gibt die Kennung der neuen Zeile zurueck. Scheitert ein spaeterer Schritt
 * des Lesens, wird genau diese Zeile wieder entfernt (ADR 0218).
 *
 * Hat der Vermieter den Beleg entfernt, waehrend er gelesen wurde, lehnt die
 * Zugriffsregel von `beleg_extraktion` die Zeile ab: der Beleg gehoert dann
 * niemandem mehr. Das ist kein Serverfehler, sondern `beleg_nicht_gefunden`
 * (404), und es wird nicht als gescheiterte Anfrage vermerkt. Issue #658, B2:
 * im Lauf vom 2026-10-04 stand dafuer eine 500 "new row violates row-level
 * security policy for table beleg_extraktion".
 */
export async function halteFest(
  client: Angemeldet['client'],
  benutzerId: string,
  belegId: string,
  verarbeitet: Verarbeitung,
  lesefehler: string | null,
  /** Die Aufrufe beim Anbieter, die zu dieser Lesung gehoeren. ADR 0265. */
  aufrufe: readonly (Aufruf & { blatt?: string })[] = [],
): Promise<{ ok: true; id: string } | Fehler> {
  // Gleich welcher Form: seit ADR 0083 traegt `vorschlag` auch ein
  // Messdienstpaket und einen Mietvertrag. Vorher lag beides hier und kam
  // nicht weiter, und ein richtig gelesenes Paket sah in der Liste aus wie ein
  // Fehlschlag (Issue #37).
  const g = geprueftesAus(verarbeitet);
  // Fehlende Seiten nach der Seitenangabe dieser Datei, als leichter Hinweis
  // (ADR 0278). Gezeigt wird er nur, solange die Datei ein Dokument fuer sich
  // ist; haengt sie an einem Kopf, gilt dessen vereinigte Lesung.
  const luecke = befundFehlendeSeiten(seitentexteAus(verarbeitet.rohantwort), { paragraphen: g?.form === 'mietvertrag' });
  const eingefuegt = await client.from('beleg_extraktion').insert({
    benutzer_id: benutzerId,
    beleg_id: belegId,
    herkunft: verarbeitet.herkunft,
    modell: verarbeitet.rohantwort || verarbeitet.einordnungRoh ? MODELL : null,
    // Als JSON durchgereicht wie `vorschlag` darunter: die Spalte fuehrt JSON,
    // und der Umweg ueber den Text stellt sicher, dass es auch welches ist.
    rohantwort: verarbeitet.rohantwort ? JSON.parse(JSON.stringify(verarbeitet.rohantwort)) : null,
    // Was gelesen wurde, vor der Gegenrechnung. Die geprueffte Fassung fuehrt
    // nicht alles: eine Anschrift, die Lage der Wohnung oder eine IBAN stehen
    // allein hier. Seit ADR 0089 eine eigene Spalte.
    gelesen: JSON.parse(JSON.stringify(gelesenAus(verarbeitet.rohantwort))),
    vorschlag: g ? JSON.parse(JSON.stringify(g)) : null,
    befunde: g ? JSON.parse(JSON.stringify([...g.befunde, ...(luecke ? [luecke] : [])])) : null,
    konfidenz: g?.konfidenz ?? null,
    verankerung: verarbeitet.verankerung
      ? JSON.parse(JSON.stringify(verarbeitet.verankerung))
      : null,
    fehler: lesefehler,
    // Seit ADR 0265: der erste Durchgang, womit gelesen wurde, und was die
    // Aufrufe gekostet haben. Bis dahin blieb vom ersten Durchgang nur die
    // Art in `beleg.dokumentart`, und bei `nur-eingeordnet` gar keine Antwort.
    einordnung: verarbeitet.einordnung ? JSON.parse(JSON.stringify(verarbeitet.einordnung)) : null,
    einordnung_rohantwort: verarbeitet.einordnungRoh
      ? JSON.parse(JSON.stringify(verarbeitet.einordnungRoh))
      : null,
    fassung: JSON.parse(JSON.stringify(fassung())),
    aufrufe: aufrufe.length ? JSON.parse(JSON.stringify(aufrufe)) : null,
  }).select('id').single();
  if (!eingefuegt.error && eingefuegt.data) return { ok: true, id: String(eingefuegt.data.id) };
  // Erst nach dem Scheitern nachsehen, nicht davor: entfernt werden kann der
  // Beleg auch zwischen einer Pruefung und dem Schreiben.
  const noch = await client.from('beleg').select('id').eq('id', belegId).maybeSingle();
  if (!noch.error && !noch.data) {
    return absage('beleg_nicht_gefunden', 'waehrend_lesen_entfernt', {});
  }
  return fehler('serverfehler', `Extraktion festhalten: ${eingefuegt.error?.message ?? 'keine Zeile'}`);
}

/**
 * Eine Lesung wieder entfernen, die ein gescheitertes Lesen hinterlassen hat.
 *
 * Nur die eine Zeile, die dieser Aufruf selbst angelegt hat — fruehere
 * Fehlversuche bleiben stehen (ADR 0051). Gibt zurueck, ob es gelungen ist.
 */
async function entferneLesung(client: Datenbankclient, extraktionId: string): Promise<boolean> {
  const weg = await client.from('beleg_extraktion').delete().eq('id', extraktionId);
  return !weg.error;
}

/**
 * Setzt die Zeile eines Blattes auf den Stand vor dem Lesen zurueck.
 *
 * `vorher` ist die Zeile, wie `lieseBeleg` sie zu Beginn gelesen hat. Zurueck
 * geht alles, was das Fortschreiben setzt — Art, Kopffelder, Stelle im
 * Dokument. Die Pruefregeln aus Migration 0034 haelt der alte Stand ein, weil
 * er sie vorher schon eingehalten hat. Gibt zurueck, ob es gelungen ist.
 */
async function setzeZurueck(
  client: Datenbankclient,
  belegId: string,
  vorher: Record<string, unknown>,
): Promise<boolean> {
  const text = (wert: unknown): string | null => (typeof wert === 'string' ? wert : null);
  const zahl = (wert: unknown): number | null => (wert === null || wert === undefined ? null : Number(wert));
  const quelle = vorher.erfassungsquelle;
  const zurueck = await client.from('beleg').update({
    dokumentart: text(vorher.dokumentart),
    lieferant: text(vorher.lieferant),
    rechnungsnummer: text(vorher.rechnungsnummer),
    rechnungsdatum: text(vorher.rechnungsdatum),
    bruttobetrag_cent: zahl(vorher.bruttobetrag_cent),
    nettobetrag_cent: zahl(vorher.nettobetrag_cent),
    erfassungsquelle: quelle === 'manuell' || quelle === 'import' ? quelle : 'ocr',
    ocr_konfidenz: zahl(vorher.ocr_konfidenz),
    teil_von: text(vorher.teil_von),
    seite: zahl(vorher.seite),
    anschluss_grund: text(vorher.anschluss_grund),
    seitenzahl: zahl(vorher.seitenzahl),
    seiten_erwartet: zahl(vorher.seiten_erwartet),
  }).eq('id', belegId);
  return !zurueck.error;
}

/**
 * Das abgelegte Blatt lesen.
 *
 * Der zweite der beiden Schritte aus ADR 0079, und der einzige, der Geld
 * kostet. Er wird ausdruecklich angestossen, wenn der Vermieter seinen
 * Teilschritt abschickt — nie beim Ablegen einer einzelnen Datei.
 *
 * **Zweimal gerufen liest nicht zweimal.** Liegt eine geglueckte Extraktion
 * vor, kommt sie unveraendert zurueck. Nur ein gescheiterter Versuch darf
 * wiederholt werden, sonst waere ein Aussetzer beim Anbieter endgueltig.
 */
/**
 * Bildet das Ergebnis eines mehrseitigen Dokuments neu und legt es am Kopf ab.
 *
 * Aufgerufen, sobald ein Blatt angeschlossen wurde. Die Lesungen aller Seiten
 * werden vereinigt (`verschmelzeSeiten`), das Ergebnis gegengerechnet, als
 * waere es von einem Blatt gekommen, und ueber die Seiten **aller** Blaetter
 * verankert. Die Gegenrechnung kennt den Unterschied nicht und soll ihn nicht
 * kennen. Siehe ADR 0088.
 *
 * Die Zeile am Kopf traegt `herkunft: 'zusammengefuehrt'` und **keine**
 * Rohantwort: sie kommt von keinem Modellaufruf. Die Rohantworten der einzelnen
 * Blaetter bleiben daneben stehen, und aus ihnen kommt der Seitentext, an dem
 * das naechste Blatt beurteilt wird.
 *
 * `kopfId` muss der Kopf sein, den das Dokument **jetzt** hat. An einem angehaengten Blatt
 * entsteht nichts (`fuehreZusammen` gibt dann null). Scheitert das Fortschreiben
 * des Kopfes, wird die eben abgelegte Lesung wieder entfernt: eine vereinigte
 * Lesung ohne passende Kopfzeile ist der halbe Zustand aus Issue #461.
 *
 * `ohne` nennt Blaetter, die gleich darauf aus dem Dokument gehen (Aufteilen,
 * Entfernen einer Datei aus der Mitte); ihre Lesungen zaehlen nicht mehr mit.
 *
 * Traegt der Kopf eine bestaetigte Art (ADR 0234), bleibt `dokumentart`
 * stehen: gelesen wurde dann mit dem Fragebogen der bestaetigten Art, und
 * dessen Gegenprobe (`dokumentart` im Fragebogen) ist keine neue Einordnung.
 * Die gelesene Art bleibt, was die Einordnung gelesen hat, denn an ihr wird
 * gemessen.
 */
export async function bildeKopfNeu(
  client: Datenbankclient,
  benutzerId: string,
  kopfId: string,
  bogen: Lesebogen,
  ohne: ReadonlySet<string> = new Set(),
): Promise<{ ok: true; antwort: BelegGelesen } | Fehler> {
  const vorher = await client.from('beleg')
    .select('bestaetigte_art, dokumentart, vom_nutzer_geprueft, automatisch_uebernommen_am').eq('id', kopfId).maybeSingle();
  if (vorher.error) return fehler('serverfehler', `Kopf nachschlagen: ${vorher.error.message}`);
  const kopfzeile = vorher.data as {
    bestaetigte_art?: unknown; dokumentart?: unknown; vom_nutzer_geprueft?: unknown; automatisch_uebernommen_am?: unknown;
  } | null;
  // Ein uebernommener Kopf behaelt seine Angaben: sie sind uebernommen, nicht
  // gelesen. Neu gebildet wird er hier nur, wenn eine Seite nachgereicht ist
  // (ADR 0435, ADR 0446); was die Seite Neues liefert, sagt der Nachtrag, und
  // an einer Rechnung aendert es erst das Speichern (ADR 0446, Punkt 16).
  const uebernommen = kopfzeile?.vom_nutzer_geprueft === true
    || (kopfzeile?.automatisch_uebernommen_am ?? null) !== null;
  const bestaetigt = artAus(kopfzeile?.bestaetigte_art);
  const artBehalten = bestaetigt !== null;

  // Fest ist die Art (ADR 0321, Punkt 3), wenn der Vermieter sie bestaetigt
  // hat, oder wenn ein Urteil des Textmodells zu genau der Art des Kopfes an
  // seinen eigenen Lesungen steht (`einordnung.textmodell`, nicht an der
  // vereinigten). Die blosse Art des Kopfes steht nicht fest; dann sperrt der
  // Fragebogen wie bisher (Durchsicht vom 2026-10-07).
  let feste: FesteArt | null = null;
  if (bestaetigt !== null) {
    feste = { art: bestaetigt, absenderRolle: null };
  } else {
    const eigene = await client.from('beleg_extraktion').select('herkunft, einordnung, erstellt_am')
      .eq('beleg_id', kopfId).order('erstellt_am', { ascending: false });
    if (eigene.error) return fehler('serverfehler', `Lesungen des Kopfes nachschlagen: ${eigene.error.message}`);
    feste = festeArtDesDokuments(artAus(kopfzeile?.dokumentart), (eigene.data as { herkunft: string; einordnung: unknown }[])
      .filter((l) => l.herkunft !== 'zusammengefuehrt').map((l) => l.einordnung));
  }
  const fest = festFuer(feste, bogen);

  const zusammen = await fuehreZusammen(client, kopfId, ohne);
  if (zusammen === null) {
    return fehler(
      'serverfehler',
      'Die Seiten des Dokuments waren nicht zu holen, oder die Zeile ist nicht der Kopf.',
    );
  }

  // ADR 0363: bei einer Rechnung gilt nur, was im Text der Blaetter steht.
  // Vor der Pruefung, vor dem Verankern und vor dem Fortschreiben des Kopfes:
  // was hier verworfen ist, gilt nirgends als gelesen.
  const seitentexte = zusammen.seiten.map((t) => t.markdown ?? '');
  const vereinigt: Record<string, unknown> = bogen === 'rechnung'
    ? engAmBlatt(zusammen.roh as unknown as RohBeleg, seitentexte) as unknown as Record<string, unknown>
    : zusammen.roh;

  const geprueft = pruefeNach(bogen, vereinigt, fest, seitentexte);
  // Fehlende Seiten ueber alle Blaetter des Dokuments, als leichter Hinweis
  // ohne Sperre. ADR 0278, Entscheidung 9.
  const luecke = befundFehlendeSeiten(seitentexte, { paragraphen: bogen === 'mietvertrag' });
  const befunde = [...geprueft.befunde, ...(luecke ? [luecke] : [])];
  const verankert = verankereGelesenes(bogen, vereinigt, zusammen.seiten as Parameters<typeof verankereGelesenes>[2]);

  const abgelegt = await client.from('beleg_extraktion').insert({
    benutzer_id: benutzerId,
    beleg_id: kopfId,
    herkunft: 'zusammengefuehrt',
    modell: null,
    rohantwort: null,
    // Die vereinigte Rohfassung. Sie kommt von keinem Aufruf und haette ohne
    // diese Spalte keinen Ort; genau daran waere der Vertragsvorschlag eines
    // mehrseitigen Vertrags leer geblieben. ADR 0089.
    gelesen: JSON.parse(JSON.stringify(vereinigt)),
    vorschlag: JSON.parse(JSON.stringify(geprueft)),
    befunde: JSON.parse(JSON.stringify(befunde)),
    konfidenz: geprueft.konfidenz,
    verankerung: JSON.parse(JSON.stringify(verankert)),
    fehler: null,
  }).select('id').single();
  if (abgelegt.error || !abgelegt.data) {
    return fehler('serverfehler', `Vereinigte Lesung ablegen: ${abgelegt.error?.message ?? 'keine Zeile'}`);
  }

  const roh = vereinigt;
  // Steht die Art fest, gilt sie fuer die Zeile und nicht das Feld des
  // Fragebogens am Kopf (ADR 0321, Punkt 1); `unlesbar` bleibt. Bei der
  // Rechnung hat die Gegenrechnung schon entschieden (`mitFesterArt`): liegen
  // feste Art und Fragebogen ueber Kreuz, was Kosten angeht, bleibt der
  // Fragebogen, und genau diese Art steht in ihrem Ergebnis.
  const rohArt = geprueft.form === 'rechnung'
    ? geprueft.dokumentart
    : fest !== null && roh.dokumentart !== 'unlesbar' ? fest.art : roh.dokumentart ?? null;
  const art: Dokumentart | null = istDokumentart(rohArt as string | null) ? (rohArt as Dokumentart) : null;
  const alsRechnung = geprueft.form === 'rechnung' ? geprueft : null;

  const kopf = await client.from('beleg').update({
    ...(uebernommen ? {} : {
      ...(artBehalten ? {} : { dokumentart: art }),
      lieferant: (roh.lieferant as string | null) ?? null,
      rechnungsnummer: (roh.rechnungsnummer as string | null) ?? null,
      rechnungsdatum: alsDatum(roh.rechnungsdatum as string | null | undefined),
      bruttobetrag_cent: alsRechnung?.bruttobetragCent ?? null,
      nettobetrag_cent: alsRechnung?.nettobetragCent ?? null,
      ocr_konfidenz: geprueft.konfidenz,
    }),
    seitenzahl: zusammen.seitenzahl,
  }).eq('id', kopfId)
    .select('teil_von, seite, seitenzahl, seiten_erwartet, anschluss_grund, erklaerte_art, dokumentart, bestaetigte_art')
    .single();
  if (kopf.error) {
    // Bleibt sie stehen, ist die vereinigte Lesung neuer als der Kopf, zu dem
    // sie gehoert. Mehr als ein Eintrag im Protokoll des Servers geschieht dann
    // nicht (ADR 0218, Offene Punkte).
    if (!(await entferneLesung(client, String(abgelegt.data.id)))) {
      console.error(`Vereinigte Lesung nicht entfernt: ${JSON.stringify({
        kopf: kopfId, lesung: String(abgelegt.data.id),
      })}`);
    }
    return fehler('serverfehler', `Kopf fortschreiben: ${kopf.error.message}`);
  }

  const k = kopf.data as unknown as Record<string, unknown>;
  const rohStufeKopf = (k.erklaerte_art as string | null) ?? null;
  const stufeKopf = istVorauswahl(rohStufeKopf) ? rohStufeKopf : null;
  const gelesenAmKopf = artAus(k.dokumentart);
  const bestaetigtAmKopf = artAus(k.bestaetigte_art);

  return {
    ok: true,
    antwort: {
      ok: true,
      beleg_id: kopfId,
      herkunft: 'zusammengefuehrt',
      vorschlag: geprueft,
      befunde,
      konfidenz: geprueft.konfidenz,
      verankerung: verankert,
      dokumentart: gelesenAmKopf,
      bestaetigte_art: bestaetigtAmKopf,
      geltende_art: bestaetigtAmKopf ?? gelesenAmKopf,
      erklaerte_art: stufeKopf,
      widerspruch: widerspruchFuer(gelesenAmKopf, bestaetigtAmKopf, stufeKopf),
      vorschlag_objekt: null,
      objekt_erkennung: null,
      ...seitenfelder(k),
      seitenwidersprueche: zusammen.widersprueche,
    },
  };
}

/** Die Seitenfelder einer Belegzeile, wie der Vertrag sie fuehrt. ADR 0088. */
function seitenfelder(b: Record<string, unknown>): {
  teil_von: string | null; seite: number | null; seitenzahl: number | null;
  seiten_erwartet: number | null; anschluss_grund: string | null;
} {
  const zahl = (wert: unknown): number | null => (wert === null || wert === undefined ? null : Number(wert));
  return {
    teil_von: (b.teil_von as string | null) ?? null,
    seite: zahl(b.seite),
    seitenzahl: zahl(b.seitenzahl),
    seiten_erwartet: zahl(b.seiten_erwartet),
    anschluss_grund: (b.anschluss_grund as string | null) ?? null,
  };
}

/**
 * Die Antwort auf ein zweites Lesen, wenn die juengste Lesung fehlerfrei ist:
 * sie kommt unveraendert zurueck, und es wird nichts gelesen.
 *
 * `b` ist die Belegzeile, `vorhanden` die juengste Lesung. Die Art in der
 * Antwort ist dreifach wie in der Liste: gelesen, bestaetigt, geltend
 * (ADR 0234); der Widerspruch zur Stufe entsteht gegen die geltende.
 */
function schonGelesen(b: Record<string, unknown>, vorhanden: Record<string, unknown>): BelegGelesen {
  const rohStufe = (b.erklaerte_art as string | null) ?? null;
  const stufe: Uploadstufe | null = istVorauswahl(rohStufe) ? rohStufe : null;
  const gelesen = artAus(b.dokumentart);
  const bestaetigt = artAus(b.bestaetigte_art);
  return {
    ok: true,
    beleg_id: String(b.id),
    herkunft: vorhanden.herkunft as BelegGelesen['herkunft'],
    vorschlag: vorhanden.vorschlag ?? null,
    befunde: vorhanden.befunde ?? null,
    konfidenz: vorhanden.konfidenz === null || vorhanden.konfidenz === undefined
      ? null : Number(vorhanden.konfidenz),
    verankerung: (vorhanden.verankerung as BelegGelesen['verankerung']) ?? null,
    dokumentart: gelesen,
    bestaetigte_art: bestaetigt,
    geltende_art: bestaetigt ?? gelesen,
    erklaerte_art: stufe,
    widerspruch: widerspruchFuer(gelesen, bestaetigt, stufe),
    // Der Objektvorschlag entsteht am Bestand der Objekte, und der aendert
    // sich. Ein zweiter Aufruf soll ihn nicht erneut behaupten; die
    // Oberflaeche hat ihn beim ersten Mal bekommen.
    vorschlag_objekt: null,
    objekt_erkennung: null,
    ...seitenfelder(b),
    // Die Widersprueche zwischen den Seiten stehen an der vereinigten
    // Lesung und werden beim Wiederverwenden nicht erneut gebildet.
    seitenwidersprueche: [],
  };
}

export async function lieseBeleg(angemeldet: Angemeldet, belegId: string): Promise<Leseantwort> {
  const { client, benutzerId } = angemeldet;

  // Laeuft unter den Zugriffsregeln des Nutzers: ein fremder Beleg liefert
  // null Zeilen und ist von einem nicht vorhandenen nicht zu unterscheiden.
  //
  // Die Spalten ab `lieferant` stehen hier fuer den Rueckweg: scheitert ein
  // Schritt nach dem Fortschreiben, wird die Zeile auf genau diesen Stand
  // zurueckgesetzt (`setzeZurueck`, ADR 0218).
  const zeile = await client.from('beleg')
    .select('id, objekt_id, dokumentart, datei_pfad, original_dateiname, erklaerte_art, '
      + 'teil_von, seite, seitenzahl, seiten_erwartet, anschluss_grund, '
      + 'lieferant, rechnungsnummer, rechnungsdatum, bruttobetrag_cent, nettobetrag_cent, '
      + 'erfassungsquelle, ocr_konfidenz, bestaetigte_art')
    .eq('id', belegId).maybeSingle();
  if (zeile.error) return fehler('serverfehler', `Beleg nachschlagen: ${zeile.error.message}`);
  if (!zeile.data) return absage('beleg_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'dokument' });

  const b = zeile.data as unknown as Record<string, unknown>;
  const pfad = (b.datei_pfad as string | null) ?? null;
  const objektId = (b.objekt_id as string | null) ?? null;
  const rohStufe = (b.erklaerte_art as string | null) ?? null;
  const stufe: Uploadstufe | null = istVorauswahl(rohStufe) ? rohStufe : null;

  // Ohne Datei gibt es nichts zu lesen (ADR 0383): eine Rechnung ohne Datei
  // ist von Hand erfasst und schon uebernommen.
  if (pfad === null) return absage('nicht_lesbar', 'keine_datei', { gegenstand: 'dokument' });

  // Das Tor. Traegt der Beleg eine Stufe, muss deren Station abgeschickt sein
  // — gelesen wird nur, was zugesagt wurde, und die Zusage ist die Handlung
  // aus ADR 0080. Es steht hier vorn, vor dem Herunterladen und lange vor dem
  // Modell: eine Absage soll nichts gekostet haben.
  //
  // Ohne Stufe gibt es keine Station, auf die zu warten waere. Das ist der
  // Beleg, der ausserhalb des gefuehrten Uploads hereinkam.
  if (stufe !== null) {
    const stand = await stufeAbgeschlossen(angemeldet, stufe);
    if (!stand.ok) return stand;
    if (!stand.ja) {
      return fehler(
        'stufe_nicht_abgeschlossen',
        `Dieses Dokument liegt im Schritt "${stufe}", und der ist noch nicht `
          + 'abgeschickt. Gelesen wird erst danach.',
      );
    }
  }

  // Schon gelesen? Die juengste Extraktion zaehlt, wie beim Auflisten.
  const bisher = await client.from('beleg_extraktion')
    .select('herkunft, vorschlag, befunde, konfidenz, verankerung, fehler, erstellt_am')
    .eq('beleg_id', belegId).order('erstellt_am', { ascending: false });
  if (bisher.error) {
    return fehler('serverfehler', `Extraktion nachschlagen: ${bisher.error.message}`);
  }

  const lesungen = bisher.data as Record<string, unknown>[];
  const vorhanden = lesungen[0] ?? null;

  // Hat der Vermieter die Art bestaetigt, liest der Weg der geltenden Art: nur
  // der zweite Durchgang, mit dem Fragebogen der bestaetigten Art, und nur wenn
  // er ein anderer ist als der der juengsten Lesung. Die Einordnung laeuft
  // nicht noch einmal, und ein Anschluss wird nicht gesucht. ADR 0234, Punkt 4:
  // "gelesen wird beim naechsten Anstoss" -- das ist dieser.
  //
  // Denselben Weg nimmt ein Dokument, dessen juengste Lesung gescheitert ist,
  // nachdem es schon einmal fehlerfrei gelesen war. Das entsteht nur auf diesem
  // Weg -- ein fehlerfrei gelesenes Dokument wird sonst nie noch einmal gelesen
  // --, etwa wenn das Lesen nach einer Ruecknahme scheiterte. Es noch einmal
  // einzuordnen, hiesse, seine Kette aufzuloesen und einen Anschluss zu suchen,
  // den es schon hat.
  const nachEinerFehlerfreien = vorhanden !== null && vorhanden.fehler !== null
    && lesungen.some((l) => l.fehler === null);
  if (artAus(b.bestaetigte_art) !== null || nachEinerFehlerfreien) {
    return leseNachGeltenderArt(angemeldet, belegId);
  }

  if (vorhanden && vorhanden.fehler === null) return schonGelesen(b, vorhanden);

  const herunter = await client.storage.from(BUCKET).download(pfad);
  if (herunter.error || !herunter.data) {
    return mitUrsache(
      absage('ablage_gescheitert', 'datei_nicht_zu_laden', {}),
      `Die abgelegte Datei war nicht zu holen: ${herunter.error?.message ?? 'unbekannter Grund'}`,
    );
  }
  const daten = new Uint8Array(await herunter.data.arrayBuffer());

  let modellfehler: string | null = null;
  let modellzustand = 0;
  let modellzeit = false;
  const aufrufe: Aufruf[] = [];
  const modell = modellaufruf((grund, zustand, zeit) => {
    modellfehler = mitAusfallvermerk(grund, zustand);
    modellzustand = zustand;
    modellzeit = zeit;
  }, (aufruf) => aufrufe.push(aufruf));

  // Durchgang 1: was fuer ein Blatt ist das, und was steht darauf. Der Text
  // daraus ist das einzige, woran sich entscheiden laesst, ob dieses Blatt an
  // das Dokument davor gehoert. Siehe ADR 0088. Danach bestimmt das
  // Textmodell die Art aus diesem Text (ADR 0321); sein Aufruf geht mit den
  // anderen in `aufrufe`, sein Urteil steht in `einordnung.textmodell`.
  // ADR 0444: in einer Station beginnt der Fragebogen, den die Station
  // vermuten laesst, schon jetzt und nicht erst nach der Einordnung. Sein
  // Fehler zaehlt nur, wenn er genommen wird; sein Aufruf geht in jedem Fall
  // in `aufrufe`, gekennzeichnet, und ein verworfener ebenso: er ist bezahlt.
  const dateiname = (b.original_dateiname as string | null) ?? 'ohne-namen';
  let vorabfehler: [string, number, boolean] | null = null;
  const vorgezogen: Aufruf[] = [];
  const vorgriff = greifeVor(
    daten,
    dateiname,
    stufe,
    modellaufruf((grund, zustand, zeit) => { vorabfehler = [grund, zustand, zeit]; }, (aufruf) => {
      vorgezogen.push(aufruf);
      aufrufe.push(aufruf);
    }),
    (ergebnis) => {
      if (ergebnis !== null || vorabfehler === null) return;
      const [grund, zustand, zeit] = vorabfehler;
      modellfehler = mitAusfallvermerk(grund, zustand);
      modellzustand = zustand;
      modellzeit = zeit;
    },
  );

  const vorlauf = await ordneEin(
    daten,
    dateiname,
    modell,
    stufe,
    artaufruf((aufruf) => aufrufe.push(aufruf)),
  );

  if (vorlauf.fertig?.herkunft === 'abgelehnt') {
    // Frueher raeumte dieser Fall die Datei wieder weg, weil es noch keine
    // Zeile gab, die auf sie zeigte. Jetzt gibt es sie, und sie bleibt: der
    // Vermieter soll sehen, was er abgelegt hat, und es selbst wegnehmen
    // koennen. Ein stiller Abbruch liesse eine Datei zurueck, von der niemand
    // mehr weiss, dass sie da ist.
    const abgelehnt = vorlauf.fertig;
    // Gezaehlt wird, sobald die Aufrufe bezahlt sind, vor jedem Rueckweg (ADR 0397, #1175).
    await zaehleLesen(angemeldet, aufrufe);
    const grund = abgelehnt.sortierung.weg === 'abgelehnt'
      ? abgelehnt.sortierung.grund
      : 'Die Datei kommt nicht in Frage.';
    const festgehalten = await halteFest(client, benutzerId, belegId, abgelehnt, grund, aufrufe);
    if (!festgehalten.ok) return { ...festgehalten, beleg_id: belegId };
    return { ok: false, code: 'nicht_lesbar', beleg_id: belegId, meldung: grund };
  }

  // Gehoert das Blatt an ein Dokument, das schon laeuft? Dann wird es mit
  // dessen Fragebogen gelesen und nicht mit dem, den seine eigene Einordnung
  // nennen wuerde: Seite 7 eines Mietvertrags traegt nichts, was sie als
  // Mietvertrag ausweist, und endet allein als "sonstiges".
  //
  // Die eigene Einordnung geht trotzdem mit: ein Blatt, das sich selbst als
  // Mietvertrag oder Mieterhoehung zu erkennen gibt, setzt kein Dokument
  // anderer Art fort (ADR 0218).
  //
  // **Seit ADR 0362 nie mehr.** Kein Blatt sucht beim Lesen einen Anschluss,
  // auch keines ohne Station: die Blaetter werden gleichzeitig gelesen, und
  // ob das Blatt davor schon gelesen ist, waere Zufall. Wie die Blaetter zu
  // Dokumenten gehoeren, entscheidet allein das Zusammenfuegen, wenn der
  // Stapel gelesen ist; was dabei mit einem anderen Fragebogen zu lesen ist,
  // liest das Nachlesen (ADR 0278, fortgefuehrt in ADR 0362). Bis zum
  // 2026-10-14 suchte ein Blatt ohne Station hier sein Dokument
  // (`sucheAnschluss`, ADR 0088).
  const bogen = vorlauf.bogen;

  const verarbeitet = bogen === null
    ? (vorlauf.fertig as Verarbeitung)
    : await leseMit(vorlauf, bogen, vorgriff === null ? modell : vorgriff.modell(modell));
  if (vorgriff !== null) {
    await vorgriff.abgeschlossen();
    for (const a of vorgezogen) a.vorgezogen = vorgriff.genommen() ? 'genommen' : 'verworfen';
  }
  // Gezaehlt wird, sobald die Aufrufe bezahlt sind, vor jedem Rueckweg (ADR 0397, #1175).
  await zaehleLesen(angemeldet, aufrufe);


  const gelesen = verarbeitet.gelesen;
  const geprueft = verarbeitet.geprueft;
  const g = geprueftesAus(verarbeitet);

  // Die Dokumentart bekommt seit Migration 0019 eine Spalte. Sie steht nicht
  // im Vorschlag allein, weil sich ueber ein JSON-Feld nicht abfragen laesst,
  // was im Eingang liegt — und nur sechs der sechzehn Arten tragen ueberhaupt
  // Kosten. Was das Modell nicht als bekannte Art liest, bleibt null; die
  // Einordnung des ersten Durchgangs zaehlt ersatzweise.
  const rohArt = gelesen?.dokumentart ?? verarbeitet.weiche?.art ?? null;
  const art: Dokumentart | null = istDokumentart(rohArt) ? rohArt : null;

  // Von Hand abgespalten? Dann bleibt der Vermerk stehen, auch wenn das Blatt
  // jetzt neu gelesen wird: es sucht keinen Anschluss mehr (ADR 0218).
  // Ebenso der Vermerk eines zusammengefuegten Kopfes (ADR 0278).
  const vermerk = b.anschluss_grund === VON_HAND_GELOEST || b.anschluss_grund === ZUSAMMENGEFUEGT
    ? b.anschluss_grund as string : null;

  // Ab hier wird geschrieben, und die Reihenfolge ist die Entscheidung
  // (ADR 0218). Ohne Transaktion — keine Datenbankfunktion, ADR 0005 — gilt:
  // jeder Schritt, der scheitert, nimmt die vor ihm zurueck, und bricht der
  // Vorgang irgendwo ab, steht ein Zustand da, den man sieht und aus dem man
  // weiterkommt.
  //
  // 1. Die Zeile dieses Blattes, als Dokument fuer sich: Art, Kopffelder, Seite
  //    eins von vorerst einer, und was es ankuendigt — weicht die erfasste Zahl
  //    spaeter davon ab, fehlen Blaetter (ADR 0088). Bricht der Vorgang danach
  //    ab, steht ein ungelesenes Dokument da, und es wird beim naechsten Mal
  //    gelesen.
  const fortgeschrieben = await client.from('beleg').update({
    dokumentart: art,
    lieferant: kopflieferant(verarbeitet),
    rechnungsnummer: kopfrechnung(verarbeitet).rechnungsnummer,
    rechnungsdatum: alsDatum(kopfrechnung(verarbeitet).rechnungsdatum),
    // Brutto und netto kommen weiterhin nur aus einer Rechnung. Ein
    // Messdienstpaket nennt keinen Rechnungsbetrag und ein Mietvertrag erst
    // recht nicht; eine Zahl dort waere erfunden.
    bruttobetrag_cent: geprueft?.bruttobetragCent ?? null,
    nettobetrag_cent: geprueft?.nettobetragCent ?? null,
    erfassungsquelle: verarbeitet.herkunft === 'xml' ? 'import' : 'ocr',
    // Die Konfidenz dagegen kommt aus jeder Form: jede der vier Pruefungen
    // rechnet nach, was sie nachrechnen kann, und sagt es in derselben Zahl.
    ocr_konfidenz: g?.konfidenz ?? null,
    teil_von: null,
    seite: 1,
    anschluss_grund: vermerk,
    seitenzahl: 1,
    seiten_erwartet: angekuendigteSeiten(vorlauf.seitentexte),
  }).eq('id', belegId).is('teil_von', null).select('id');
  if (fortgeschrieben.error) {
    return fehler('serverfehler', `Beleg fortschreiben: ${fortgeschrieben.error.message}`);
  }
  // Waehrend des Lesens an ein Dokument zurueckgekommen: ein Blatt, das beim
  // Entfernen seines Kopfes frei wurde und nun zurueckgeholt ist (ADR 0330).
  // Dann gilt die Lesung von vorher, und diese wird nicht geschrieben.
  if (fortgeschrieben.data.length === 0) {
    return absage('zustand_unmoeglich', 'datei_wieder_im_dokument', {});
  }

  // 2. Die eigene Lesung. Danach ist das Blatt ein fertig gelesenes Dokument
  //    fuer sich — bricht der Vorgang hier ab, bleibt genau das stehen:
  //    sichtbar, mit seiner Art, nur nicht angehaengt. Das Anhaengen braucht
  //    sie: das Umhaengen ihren Text, um die gedruckte Seitenzahl zu kennen, die
  //    vereinigte Lesung ihre Werte. Bis zum 2026-09-29 kam sie nach dem
  //    Umhaengen, und das Umhaengen sortierte das neue Blatt ohne Text hinter
  //    alle anderen (Issue #461).
  const festgehalten = await halteFest(client, benutzerId, belegId, verarbeitet, modellfehler, aufrufe);
  if (!festgehalten.ok) {
    // Scheitert auch das, steht das Blatt als Dokument fuer sich ohne Lesung da
    // und wird beim naechsten Mal gelesen. Mehr als ein Eintrag im Protokoll des
    // Servers geschieht dann nicht (ADR 0218, Offene Punkte).
    if (festgehalten.code !== 'beleg_nicht_gefunden' && !(await setzeZurueck(client, belegId, b))) {
      console.error(`Lesen, Rückweg unvollständig (Zeile): ${JSON.stringify({
        beleg: belegId, schritt: 'lesung_festhalten',
      })}`);
    }
    return { ...festgehalten, beleg_id: belegId };
  }

  if (verarbeitet.herkunft === 'modellfehler') {
    // Die Absage des Lesedienstes geht ins Protokoll und ist mit `halteFest`
    // am Beleg festgehalten, aber nicht an den Vermieter: sie ist englisch,
    // nennt Schnittstelle und Schluessel und sagt ihm nicht, was er tun kann.
    // Issue #310.
    console.error(`Lesedienst, Beleg ${belegId}:`, modellfehler ?? 'unbekannter Grund');
    return lesefehlerAbsage(belegId, modellzustand, modellzeit, istSeitengrenze(modellfehler), warAusfall(modellfehler));
  }

  // Quer fotografiert? Aus den Kaesten dieser Lesung, mit den Bytes, die hier
  // ohnehin liegen (ADR 0490). Wirft nie.
  await richteAufNachDemLesen(angemeldet, belegId, daten, verarbeitet.rohantwort ?? verarbeitet.einordnungRoh ?? null);

  // Nur fuer einen Beleg ohne Objekt. Wer sein Haus schon genannt hat,
  // braucht keinen Vorschlag, und ein zweiter waere eine Rueckfrage ohne
  // Anlass. Gesucht wird in der gekennzeichneten Anschrift, wo es eine gibt
  // (ADR 0485, Punkt 7; #1365).
  const zuordnung = objektId === null
    ? await vorschlagAusText(angemeldet, suchtextBeimLesen(verarbeitet))
    : { vorschlag: null, passende: [], erkennung: null };
  // Passen mehrere Objekte, sagt ein Hinweis am Feld `objekt`, welche. Er
  // steht nur in dieser Antwort und nicht in der abgelegten Lesung: er haengt
  // am Bestand der Objekte, und der aendert sich (wie `vorschlag_objekt`).
  // Issue #86, Punkt 2.
  const mehrere = hinweisMehrereObjekte(zuordnung.passende.map((p) => p.name));

  // Der Vorschlag haengt am Bestand der Objekte und wird sonst bei jedem
  // Ansehen neu berechnet. Damit spaeter zu messen ist, ob der Vermieter ihn
  // genommen hat, steht der beim Lesen gezeigte an der Lesung (ADR 0265). Die
  // Messung ist die Nebensache: scheitert das Schreiben, bleibt die Antwort.
  if (objektId === null) {
    const vermerkt = await client.from('beleg_extraktion').update({
      objektvorschlag: JSON.parse(JSON.stringify({
        vorschlag: zuordnung.vorschlag, passende: zuordnung.passende,
      })),
    }).eq('id', festgehalten.id);
    if (vermerkt.error) console.error(`Objektvorschlag festhalten: ${vermerkt.error.message}`);
  }

  return {
    ok: true,
    beleg_id: belegId,
    herkunft: verarbeitet.herkunft,
    vorschlag: g,
    befunde: [
      ...(g?.befunde ?? []),
      ...(g ? [befundFehlendeSeiten(vorlauf.seitentexte, { paragraphen: g.form === 'mietvertrag' })].filter((x) => x !== null) : []),
      ...(mehrere ? [mehrere] : []),
    ],
    konfidenz: g?.konfidenz ?? null,
    verankerung: verarbeitet.verankerung,
    dokumentart: art,
    bestaetigte_art: null,
    geltende_art: art,
    erklaerte_art: stufe,
    widerspruch: widerspruchZurStufe(art, stufe),
    vorschlag_objekt: zuordnung.vorschlag,
    passende_objekte: mehrere ? zuordnung.passende : [],
    // Dasselbe in der Form aus ADR 0294, mit dem Kandidaten, wenn keines
    // sicher passt (Issue #729). Wie `vorschlag_objekt` nur fuer einen Beleg
    // ohne Objekt.
    objekt_erkennung: zuordnung.erkennung,
    teil_von: null,
    seite: 1,
    seitenzahl: 1,
    seiten_erwartet: angekuendigteSeiten(vorlauf.seitentexte),
    anschluss_grund: vermerk,
    // Ein Blatt fuer sich hat keine zweite Seite, der es widersprechen koennte.
    seitenwidersprueche: [],
  };
}

/**
 * Ein Dokument nach seiner geltenden Art lesen. ADR 0234, Punkt 4.
 *
 * Aufgerufen nach einer Bestaetigung und nach ihrer Ruecknahme, und von
 * `lieseBeleg` fuer jedes Dokument mit bestaetigter Art. Gelesen wird **genau
 * dann**, wenn die geltende Art einen Fragebogen hat und die juengste Lesung
 * nicht fehlerfrei mit ihm entstanden ist; bei einem Dokument aus mehreren
 * Blaettern muss sie dazu die vereinigte sein. Sonst kommt die juengste Lesung
 * unveraendert zurueck, und nichts kostet.
 *
 * - **Nur der zweite Durchgang.** Die Einordnung laeuft nicht noch einmal
 *   (`ordneNachBestaetigung`), der Aufruf geht an dieselbe Stelle wie jedes
 *   Lesen (`modellaufruf`, ADR 0036), und es gibt keinen Anschluss: die Kette
 *   bleibt, wie sie ist.
 * - **Jedes Blatt mit dem neuen Fragebogen**, ein Aufruf je Blatt, und die
 *   vereinigte Lesung wird neu gebildet (ADR 0088). Zuerst wird gelesen, dann
 *   geschrieben: scheitert ein Blatt, wird keine der neuen Lesungen abgelegt,
 *   und am Kopf steht der Fehlversuch. Das Dokument zeigt den Lesefehler wie
 *   jedes andere, die Bestaetigung bleibt stehen, und gelesen wird beim
 *   naechsten Anstoss (ADR 0234, Festlegung).
 * - **Die gelesene Art bleibt.** `dokumentart` wird nicht angefasst: an ihr
 *   wird gemessen. Die Kopffelder -- Lieferant, Nummer, Datum, Betraege,
 *   Konfidenz -- kommen aus der neuen Lesung, wie beim ersten Lesen.
 * - Die fruehere Lesung bleibt stehen (ADR 0051), die neue ist die juengste.
 *
 * Hat die geltende Art keinen Fragebogen und ist die juengste Lesung ein
 * Fehlversuch, wird ohne Modell festgehalten, dass nichts zu lesen ist
 * (`nur-eingeordnet`): sonst stuende das Dokument fuer immer als nicht
 * lesbar da, obwohl es nichts mehr zu lesen gibt.
 */
export async function leseNachGeltenderArt(angemeldet: Angemeldet, kopfId: string): Promise<Leseantwort> {
  return (await liesNachGeltenderArt(angemeldet, kopfId)).antwort;
}

/**
 * Wie `leseNachGeltenderArt`, und dazu, ob ein Modell gefragt wurde. Fuer die
 * Antwort auf die Bestaetigung, die sagt, ob neu gelesen wurde.
 */
export async function liesNachGeltenderArt(
  angemeldet: Angemeldet,
  kopfId: string,
): Promise<{ antwort: Leseantwort; gelesen: boolean }> {
  const nichtGelesen = (antwort: Leseantwort) => ({ antwort, gelesen: false });
  const gelesenMit = (antwort: Leseantwort) => ({ antwort, gelesen: true });
  const { client, benutzerId } = angemeldet;

  const zeile = await client.from('beleg')
    .select('id, objekt_id, teil_von, seite, seitenzahl, seiten_erwartet, anschluss_grund, datei_pfad, '
      + 'original_dateiname, erklaerte_art, dokumentart, bestaetigte_art, geltende_art')
    .eq('id', kopfId).maybeSingle();
  if (zeile.error) return nichtGelesen(fehler('serverfehler', `Beleg nachschlagen: ${zeile.error.message}`));
  if (!zeile.data) return nichtGelesen(absage('beleg_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'dokument' }));
  const b = zeile.data as unknown as Record<string, unknown>;
  if (b.teil_von !== null) {
    return nichtGelesen(absage('zustand_unmoeglich', 'angehaengte_seite', {}));
  }
  const rohStufe = (b.erklaerte_art as string | null) ?? null;
  const stufe: Uploadstufe | null = istVorauswahl(rohStufe) ? rohStufe : null;
  const geltend = artAus(b.geltende_art);
  const ziel = geltend === null ? null : schemaFuer(geltend);

  const [lesungen, teile] = await Promise.all([
    client.from('beleg_extraktion')
      .select('herkunft, vorschlag, befunde, konfidenz, verankerung, fehler, erstellt_am')
      .eq('beleg_id', kopfId).order('erstellt_am', { ascending: false }),
    client.from('beleg').select('id, seite, datei_pfad, original_dateiname')
      .eq('teil_von', kopfId).order('seite', { ascending: true }),
  ]);
  if (lesungen.error) return nichtGelesen(fehler('serverfehler', `Extraktion nachschlagen: ${lesungen.error.message}`));
  if (teile.error) return nichtGelesen(fehler('serverfehler', `Angehängte Dokumente lesen: ${teile.error.message}`));

  const juengste = (lesungen.data as Record<string, unknown>[])[0] ?? null;
  const mehrseitig = teile.data.length > 0;
  const fertig = juengste !== null && juengste.fehler === null && (ziel === null || (
    neuZuLesenMit(geltend, bogenDerLesung(juengste.vorschlag)) === null
    && (!mehrseitig || juengste.herkunft === 'zusammengefuehrt')
  ));
  if (fertig) return nichtGelesen(schonGelesen(b, juengste));

  // Eine Rechnung ohne Datei (ADR 0383) wird nie gelesen, auch nicht nach
  // einer bestaetigten Art. Erst hier, nach „schon gelesen“: ein Dokument mit
  // fertiger Lesung bleibt unveraendert, ob mit Datei oder ohne.
  if ((b.datei_pfad ?? null) === null) return nichtGelesen(absage('nicht_lesbar', 'keine_datei', { gegenstand: 'dokument' }));

  if (ziel === null) {
    if (juengste === null) {
      return nichtGelesen(absage('zustand_unmoeglich', 'noch_nicht_gelesen', {}));
    }
    const eingeordnet = await client.from('beleg_extraktion').insert({
      benutzer_id: benutzerId,
      beleg_id: kopfId,
      herkunft: 'nur-eingeordnet',
      modell: null,
      rohantwort: null,
      gelesen: null,
      vorschlag: null,
      befunde: null,
      konfidenz: null,
      verankerung: null,
      fehler: null,
    }).select('herkunft, vorschlag, befunde, konfidenz, verankerung, fehler').single();
    if (eingeordnet.error || !eingeordnet.data) {
      return nichtGelesen(fehler('serverfehler', `Einordnung festhalten: ${eingeordnet.error?.message ?? 'keine Zeile'}`));
    }
    return nichtGelesen(schonGelesen(b, eingeordnet.data as unknown as Record<string, unknown>));
  }

  // Erst lesen, dann schreiben. Der Kopf zuerst, dann die Blaetter in ihrer
  // Reihenfolge.
  const blaetter = [
    { id: kopfId, datei_pfad: (b.datei_pfad as string | null) ?? null, name: (b.original_dateiname as string | null) },
    ...teile.data.map((t) => ({
      id: String(t.id), datei_pfad: t.datei_pfad, name: t.original_dateiname,
    })),
  ];
  const gelesen: { id: string; verarbeitet: Verarbeitung }[] = [];
  // Jeder Aufruf mit seinem Blatt. Scheitert ein spaeteres Blatt, werden die
  // frueheren nicht geschrieben -- ihre Aufrufe waren trotzdem bezahlt, und sie
  // gehen mit der Fehllesung am Kopf ab (ADR 0265).
  const aufrufe: (Aufruf & { blatt: string })[] = [];
  for (const blatt of blaetter) {
    if (blatt.datei_pfad === null) {
      return { antwort: absage('nicht_lesbar', 'seite_ohne_datei', {}), gelesen: gelesen.length > 0 };
    }
    const herunter = await client.storage.from(BUCKET).download(blatt.datei_pfad);
    if (herunter.error || !herunter.data) {
      return {
        antwort: mitUrsache(
          absage('ablage_gescheitert', 'datei_nicht_zu_laden', {}),
          `Die abgelegte Datei war nicht zu holen: ${herunter.error?.message ?? 'unbekannter Grund'}`,
        ),
        gelesen: gelesen.length > 0,
      };
    }
    const daten = new Uint8Array(await herunter.data.arrayBuffer());

    let modellfehler: string | null = null;
    let modellzustand = 0;
    let modellzeit = false;
    const modell = modellaufruf((grund, zustand, zeit) => {
      modellfehler = mitAusfallvermerk(grund, zustand);
      modellzustand = zustand;
      modellzeit = zeit;
    }, (aufruf) => aufrufe.push({ ...aufruf, blatt: blatt.id }));
    const vorlauf = ordneNachBestaetigung(daten, blatt.name ?? 'ohne-namen', geltend as Dokumentart, stufe);
    const verarbeitet = await leseMit(vorlauf, ziel, modell);
    await zaehleLesen({ client, benutzerId }, aufrufe.filter((a) => a.blatt === blatt.id));

    // Gescheitert ist auch, was mit diesem Fragebogen gar nicht zu lesen ist:
    // eine XRechnung ohne Blatt als Mietvertrag bestaetigt.
    const ohneBogen = bogenDerLesung(geprueftesAus(verarbeitet)) !== ziel;
    if (verarbeitet.herkunft === 'modellfehler' || ohneBogen) {
      const grund = verarbeitet.herkunft === 'modellfehler'
        ? (modellfehler ?? 'unbekannter Grund')
        : 'Die Datei lässt sich mit dem Fragebogen der bestätigten Art nicht lesen.';
      const festgehalten = await halteFest(client, benutzerId, kopfId, verarbeitet, grund, aufrufe);
      if (!festgehalten.ok) return gelesenMit({ ...festgehalten, beleg_id: kopfId });
      if (verarbeitet.herkunft === 'modellfehler') {
        console.error(`Lesedienst, Beleg ${blatt.id} (bestätigte Art):`, grund);
      }
      return gelesenMit(verarbeitet.herkunft === 'modellfehler'
        ? lesefehlerAbsage(kopfId, modellzustand, modellzeit, istSeitengrenze(modellfehler), warAusfall(modellfehler))
        : { ok: false, code: 'nicht_lesbar', beleg_id: kopfId, meldung: grund });
    }
    gelesen.push({ id: blatt.id, verarbeitet });
  }

  // Die Blaetter zuerst, der Kopf zuletzt: bricht es dazwischen ab, ist die
  // juengste Lesung am Kopf noch die alte, und der naechste Anstoss liest neu.
  for (const g of [...gelesen.slice(1), gelesen[0]]) {
    const festgehalten = await halteFest(
      client, benutzerId, g.id, g.verarbeitet, null, aufrufe.filter((a) => a.blatt === g.id),
    );
    if (!festgehalten.ok) return gelesenMit({ ...festgehalten, beleg_id: kopfId });
  }

  if (mehrseitig) {
    const amKopf = await bildeKopfNeu(client, benutzerId, kopfId, ziel);
    return gelesenMit(amKopf.ok ? amKopf.antwort : { ...amKopf, beleg_id: kopfId });
  }

  const v = gelesen[0].verarbeitet;
  const g = geprueftesAus(v);
  const kopf = await client.from('beleg').update({
    lieferant: kopflieferant(v),
    rechnungsnummer: kopfrechnung(v).rechnungsnummer,
    rechnungsdatum: alsDatum(kopfrechnung(v).rechnungsdatum),
    bruttobetrag_cent: v.geprueft?.bruttobetragCent ?? null,
    nettobetrag_cent: v.geprueft?.nettobetragCent ?? null,
    erfassungsquelle: v.herkunft === 'xml' ? 'import' : 'ocr',
    ocr_konfidenz: g?.konfidenz ?? null,
  }).eq('id', kopfId);
  if (kopf.error) return gelesenMit({ ...fehler('serverfehler', `Beleg fortschreiben: ${kopf.error.message}`), beleg_id: kopfId });

  const gelesenAmKopf = artAus(b.dokumentart);
  const bestaetigt = artAus(b.bestaetigte_art);
  return gelesenMit({
    ok: true,
    beleg_id: kopfId,
    herkunft: v.herkunft,
    vorschlag: g,
    befunde: g?.befunde ?? [],
    konfidenz: g?.konfidenz ?? null,
    verankerung: v.verankerung,
    dokumentart: gelesenAmKopf,
    bestaetigte_art: bestaetigt,
    geltende_art: geltend,
    erklaerte_art: stufe,
    widerspruch: widerspruchFuer(gelesenAmKopf, bestaetigt, stufe),
    vorschlag_objekt: null,
    objekt_erkennung: null,
    ...seitenfelder(b),
    seitenwidersprueche: [],
  });
}

/**
 * Welche Ursache ein gescheitertes Lesen hat, als Kennung aus dem Katalog
 * (ADR 0334). Issue #310.
 *
 * Unterschieden wird, was dem Vermieter etwas anderes sagt: bei 429 hat der
 * Dienst gerade kein Kontingent frei, und Warten hilft (Issue #318); an der
 * Zeitgrenze hat das Lesen zu lange gedauert (ADR 0361, #1035). Alles andere
 * -- ein abgelehnter Schluessel, ein Fehler beim Anbieter -- kann er nicht
 * beheben, und der Satz sagt nur, was gilt.
 */
export function lesefehlerKennung(
  zustand: number, zeit = false, seiten = false, ausfall = false,
): 'zu_viele_seiten' | 'lesen_zu_lange' | 'lesedienst_ueberlastet' | 'lesedienst_ausgefallen' | 'lesen_gescheitert' {
  if (seiten) return 'zu_viele_seiten';
  if (ausfall || AUSFALL_ZUSTAENDE.has(zustand)) return 'lesedienst_ausgefallen';
  if (zeit) return 'lesen_zu_lange';
  if (zustand === 429) return 'lesedienst_ueberlastet';
  return 'lesen_gescheitert';
}

/**
 * Die Antworten des Anbieters, nach denen der Lesedienst ausgefallen ist
 * (ADR 0420, Issue #1321): Schluessel abgelehnt (401), Ausgabegrenze erreicht
 * oder Konto gesperrt (402), Zugriff verweigert (403). Im Testlauf vom
 * 2026-10-22 kam 36 Mal 402, und jeder Versuch kostete nur Zeit.
 */
export const AUSFALL_ZUSTAENDE: ReadonlySet<number> = new Set([401, 402, 403]);

/** Der Grund, wie ihn `modellaufruf` meldet, wenn kein Schluessel gesetzt ist (lib/server/modell.ts). */
const OHNE_SCHLUESSEL = /^MISTRAL_API_KEY ist nicht gesetzt/;

/**
 * Der Fehler, wie er an der Lesung festgehalten wird: bei einem Ausfall mit
 * `AUSFALL_VORSPANN` davor, damit das Lesen im Hintergrund, die Belegliste
 * und der Lesestand ihn spaeter wiedererkennen (ADR 0420). Sonst unveraendert.
 */
export function mitAusfallvermerk(grund: string, zustand: number): string {
  return AUSFALL_ZUSTAENDE.has(zustand) || OHNE_SCHLUESSEL.test(grund) ? `${AUSFALL_VORSPANN}${grund}` : grund;
}

/** Der Satz zur Ursache. Bis zum 2026-10-14 ein freier Satz mit „Bitte“ (#1057). */
export function lesefehlerMeldung(zustand: number, zeit = false, seiten = false, ausfall = false): string {
  return seiten ? satzZu('zu_viele_seiten', { hoechstens: HOECHSTENS_SEITEN })
    : satzZu(lesefehlerKennung(zustand, zeit, false, ausfall), {});
}

/**
 * Die Absage eines gescheiterten Lesens, mit Kennung. Voruebergehend: ein
 * neuer Versuch kann helfen, und die Oberflaeche zeigt „Wiederholen“ (#983).
 * Nicht an der Seitengrenze (ADR 0395): dasselbe PDF hat beim naechsten
 * Versuch dieselben Seiten.
 */
export function lesefehlerAbsage(
  belegId: string, zustand: number, zeit: boolean, seiten = false, ausfall = false,
): BelegNichtLesbar {
  return {
    ...(seiten
      ? absage('nicht_lesbar', 'zu_viele_seiten', { hoechstens: HOECHSTENS_SEITEN })
      : absage('nicht_lesbar', lesefehlerKennung(zustand, zeit, false, ausfall), {})),
    code: 'nicht_lesbar',
    beleg_id: belegId,
    voruebergehend: !seiten,
  };
}

/**
 * Ob ein festgehaltener Fehler eine Zeitueberschreitung war. Gelesen am Text,
 * den der Aufruf ablegt: die eigene Uhr und das SDK schreiben beide „timed
 * out“ (lib/server/modell.ts, `Zeitueberschreitung`).
 */
function warZeitueberschreitung(fehler: unknown): boolean {
  return typeof fehler === 'string' && /timed out/i.test(fehler);
}

/**
 * Der Text, in dem nach einer Anschrift gesucht wird.
 *
 * Drei Quellen, in dieser Reihenfolge: die Seiten der Anbieterantwort, das XML
 * einer E-Rechnung, und die gelesenen Kopffelder samt ihren woertlichen
 * Fundstellen. Zusammengenommen, weil je nach Weg nur eine davon gefuellt ist
 * — eine XRechnung hat kein Blatt, ein abfotografierter Bescheid kein XML.
 */
function belegtext(verarbeitet: Pick<Verarbeitung, 'rohantwort' | 'sortierung' | 'gelesen'>): string {
  const stuecke: string[] = [];

  const roh = verarbeitet.rohantwort as { pages?: { markdown?: string }[] } | null;
  for (const seite of roh?.pages ?? []) {
    if (typeof seite.markdown === 'string') stuecke.push(seite.markdown);
  }

  if (verarbeitet.sortierung.weg === 'e-rechnung') {
    stuecke.push(verarbeitet.sortierung.xml);
  }

  const gelesen = verarbeitet.gelesen as Record<string, unknown> | null;
  for (const wert of Object.values(gelesen ?? {})) {
    if (typeof wert === 'string') stuecke.push(wert);
  }

  return stuecke.join('\n');
}

/**
 * Worin der Hausvorschlag beim Lesen sucht (ADR 0485, Punkt 7; #1365): in der
 * Anschrift, die das Dokument fuer sein Objekt nennt (`genannteObjektanschrift`:
 * die Felder der Lesung, das Urteil des Textmodells, eine Beschriftung), und
 * nur ohne sie im ganzen Text. Dieselbe Regel wie `objektfrageAus` fuer die
 * Liste und die Rechnungsmaske (ADR 0352), mit denselben Werten: denen aus
 * der Rohantwort, wie sie abgelegt werden.
 *
 * Bis zum 2026-11-11 galt der ganze Text. Wohnt der Vermieter in einem
 * seiner Haeuser, steht dessen Anschrift im Briefkopf jeder Abrechnung, die
 * er selbst schreibt, und beide Abrechnungen des Laufs vom 2026-11-10 bekamen
 * dieses Haus `sicher` vorgeschlagen, obwohl die Felder ein anderes nannten.
 * Rein.
 */
export function suchtextBeimLesen(
  verarbeitet: Pick<Verarbeitung, 'rohantwort' | 'sortierung' | 'gelesen' | 'einordnung'>,
): string {
  const text = belegtext(verarbeitet);
  const gelesen = gelesenAus(verarbeitet.rohantwort) ?? (verarbeitet.gelesen as Record<string, unknown> | null);
  return genannteObjektanschrift(gelesen, text, objektanschriftAus(verarbeitet.einordnung)) ?? text;
}

/**
 * Welches Haus des Nutzers auf diesem Text steht.
 *
 * Ausgefuehrt, weil der Vertragsvorschlag dieselbe Frage stellt — nur an einen
 * anderen Text: nicht an das ganze Blatt, sondern an die Anschrift, die der
 * Vertrag selbst nennt (ADR 0092).
 */
export async function vorschlagAusText(
  angemeldet: Angemeldet,
  text: string,
): Promise<{ vorschlag: Objektvorschlag | null; passende: PassendesObjekt[]; erkennung: Erkennung | null }> {
  // `erkennung` null: es war nichts zu erkennen (kein Text) oder der Bestand
  // nicht zu lesen. Eine Hilfe, kein Grund, das Lesen scheitern zu lassen.
  const nichts = { vorschlag: null, passende: [], erkennung: null };
  if (text.trim() === '') return nichts;
  const zeilen = await ladeObjektzeilen(angemeldet);
  if (zeilen === null) return nichts;
  return erkennungAusText(text, zeilen);
}

/** Die Spalten eines Objekts, die die Erkennung und die Namen brauchen. */
const OBJEKTSPALTEN_FUER_DIE_ERKENNUNG = 'id, strasse, hausnummer, plz, ort, anschrift_nr, bezeichnung';

/** Der Bestand der Objekte fuer die Erkennung. Null, wenn er nicht zu lesen ist. */
export async function ladeObjektzeilen(angemeldet: Angemeldet): Promise<Objektzeile[] | null> {
  const objekte = await angemeldet.client.from('objekt').select(OBJEKTSPALTEN_FUER_DIE_ERKENNUNG);
  if (objekte.error || !objekte.data) return null;
  return (objekte.data as Record<string, unknown>[]).map(alsObjektzeile);
}

/**
 * Welches Haus auf diesem Text steht, gegen einen schon geladenen Bestand.
 * Rein: die Liste der Dokumente laedt die Objekte einmal und fragt hier je
 * Dokument (Issue #794), `vorschlagAusText` je Dokument einzeln.
 */
export function erkennungAusText(
  text: string,
  zeilen: readonly Objektzeile[],
): { vorschlag: Objektvorschlag | null; passende: PassendesObjekt[]; erkennung: Erkennung | null } {
  if (text.trim() === '') return { vorschlag: null, passende: [], erkennung: null };
  const fuerVergleich: Zuordnungsobjekt[] = zeilen.map((o) => ({
    id: o.id, strasse: o.strasse, hausnummer: o.hausnummer, plz: o.plz, ort: o.ort,
  }));
  // Passen mehrere, bleibt der Vorschlag leer, und die Liste sagt, welche es
  // waren (Issue #86, Punkt 2). Die Namen ueber den ganzen Bestand, wie in der
  // Liste der Dokumente.
  const zugeordnet = ordneObjektZu(text, fuerVergleich);
  return {
    vorschlag: zugeordnet.vorschlag,
    passende: passendeAus(zugeordnet.mehrere, zeilen),
    erkennung: zugeordnet.erkennung,
  };
}

// --- Zu welchem Haus ein Dokument ohne Objekt passt, Issue #794 ---------------

/** Was die Liste und die Rechnungsseite zu einem Dokument ohne Objekt sagen. */
export type Objektfrage = {
  vorschlag_objekt: Objektvorschlag | null;
  objekt_erkennung: Erkennung | null;
  passende_objekte: PassendesObjekt[];
  objekt_fall: Objektfall;
  gelesene_anschrift: string | null;
};

/**
 * Die Arten, die ihr Haus auf ihrer eigenen Seite aus den gelesenen Feldern
 * erkennen: Mietvertrag und Mieterhoehung (lib/server/vertragsvorschlag.ts,
 * lib/server/mietanpassung.ts), die eigene Abrechnung
 * (lib/server/eigene-abrechnung.ts). Aus einem Mietvertrag kann das Haus erst
 * entstehen; „passt zu keinem Haus“ waere dort beim ersten Haus falsch. Die
 * Liste rechnet fuer sie nichts, damit kein Dokument zwei Antworten bekommt.
 */
export const ERKENNEN_SELBST: ReadonlySet<string> = new Set(['mietvertrag', 'mietanpassung', 'eigene_abrechnung']);

/**
 * Ob die Liste fuer dieses Dokument fragt, zu welchem Haus es passt: ein
 * ungeprueftes Dokument ohne Objekt, das kein Blatt eines anderen ist und
 * sein Haus nicht selbst erkennt.
 */
export function fragtNachDemHaus(b: {
  objekt_id?: unknown; vom_nutzer_geprueft?: unknown; teil_von?: unknown; geltende_art?: unknown;
}): boolean {
  return (b.objekt_id ?? null) === null && !b.vom_nutzer_geprueft && (b.teil_von ?? null) === null
    && !ERKENNEN_SELBST.has(String(b.geltende_art ?? ''));
}

/** Die Antwort, wenn die Lesungen nicht zu holen waren. */
export function objektfrageUnbekannt(): Objektfrage {
  return {
    vorschlag_objekt: null, objekt_erkennung: null, passende_objekte: [], objekt_fall: 'unbekannt',
    gelesene_anschrift: null,
  };
}

/**
 * Zu welchem Haus ein Dokument passt, aus seinem Text und seinen gelesenen
 * Werten, gegen den Bestand von heute. Eine Regel fuer die Liste und das
 * Oeffnen der Rechnung: die Erkennung ist `erkennungAusText` (ADR 0294), die
 * Anschrift `genannteObjektanschrift`. Rein.
 *
 * **Eine gekennzeichnete Anschrift geht vor** (Durchsicht #794): nennt das
 * Dokument die Anschrift seines Objekts in einem Feld der Lesung, im Urteil des
 * Textmodells (`textmodell`, ADR 0322) oder hinter einer Beschriftung wie
 * „Verbrauchsstelle:“, wird nur sie erkannt. Passt sie
 * zu keinem Objekt, ist es `keines`, auch wenn irgendwo im Text, etwa in der
 * Anschrift des Empfaengers, ein eigenes Haus steht. Ohne sie gilt der ganze
 * Text wie bisher.
 *
 * **`keines` nur mit gelesener Anschrift.** Findet sich keine Anschrift, die
 * einem Objekt nahe kommt, und ist keine gekennzeichnet, ist es `unbekannt`:
 * dann ist nicht gesagt, dass das Dokument ein anderes Haus meint. Ebenso
 * ohne Text und ohne Objekt im Konto.
 *
 * Vorgeschlagen wird nur bei `sicher`. Passt die Anschrift nicht, steht hier
 * kein Objekt, auch wenn es im Konto nur eines gibt (Lasse, 2026-10-07).
 */
export function objektfrageAus(
  text: string,
  gelesen: Record<string, unknown> | null,
  zeilen: readonly Objektzeile[],
  textmodell: Objektanschrift | null = null,
): Objektfrage {
  const anschrift = genannteObjektanschrift(gelesen, text, textmodell);
  const z = erkennungAusText(anschrift ?? text, zeilen);
  const e = z.erkennung;
  const fall: Objektfall = e === null || zeilen.length === 0 ? 'unbekannt'
    : e.antwort === 'sicher' ? 'sicher'
      : e.antwort === 'mehrere' ? 'mehrere'
        : e.kandidat !== null ? 'nicht_sicher'
          : anschrift !== null ? 'keines' : 'unbekannt';
  // Eine Anschrift steht da, nur zu keinem Objekt: dann sagt der Satz, welche
  // (ADR 0511, Issue #1723). Vorher stand dort, das Dokument nenne keine.
  const erkennung = e !== null && fall === 'keines' && anschrift !== null
    ? { ...e, satz: `Die Anschrift „${anschrift}“ passt zu keinem Ihrer Objekte.` }
    : e;
  return {
    vorschlag_objekt: fall === 'sicher' ? z.vorschlag : null,
    objekt_erkennung: erkennung,
    passende_objekte: z.passende.length > 1 ? z.passende : [],
    objekt_fall: fall,
    gelesene_anschrift: anschrift,
  };
}

/** Die Felder einer Objektfrage ohne den Vorschlag, der am Beleg schon steht. */
function ohneVorschlag(f: Objektfrage): Omit<Objektfrage, 'vorschlag_objekt'> {
  return {
    objekt_erkennung: f.objekt_erkennung, passende_objekte: f.passende_objekte,
    objekt_fall: f.objekt_fall, gelesene_anschrift: f.gelesene_anschrift,
  };
}

/** Eine abgelegte Lesung, so weit die Wahl fuer den Text sie braucht. */
export type LesungZurWahl = { id: string; beleg_id: string; fehler: string | null; modell?: string | null };

/**
 * Je Blatt die eine Lesung, aus der sein Text kommt: die juengste
 * fehlerfreie mit einem Modellaufruf (`modell` gesetzt, dann liegt eine der
 * beiden Rohantworten vor). Ohne Modellaufruf entstehen nur Zeilen ohne Text:
 * die vereinigte Lesung am Kopf (ADR 0088) und die Einordnung nach einer
 * bestaetigten Art ohne Fragebogen (ADR 0234); dann zaehlt die davor.
 * `lesungen` aufsteigend nach ihrer Entstehung. Rein; eine Regel fuer das
 * Oeffnen der Rechnung (#716) und die Liste (#794).
 */
export function lesungFuerDenTextJeBlatt(lesungen: readonly LesungZurWahl[]): Map<string, string> {
  const gewaehlt = new Map<string, string>();
  for (const l of lesungen) if (l.fehler === null && (l.modell ?? null) !== null) gewaehlt.set(l.beleg_id, l.id);
  return gewaehlt;
}

/**
 * Was von einer Lesung fuer den Text gebraucht wird: ihre beiden Rohantworten,
 * dazu die Einordnung, an der das Urteil des Textmodells mit der Anschrift des
 * Hauses steht (ADR 0322).
 */
export type Textlesung = { rohantwort: unknown; einordnung_rohantwort?: unknown; einordnung?: unknown };

/** Der Text eines Dokuments, seine gelesenen Werte und die Anschrift des Textmodells. */
export type Dokumenttext = {
  text: string;
  gelesen: Record<string, unknown> | null;
  objekt_anschrift: Objektanschrift | null;
};

/**
 * Der Text eines Dokuments: die Seiten seiner Blaetter in ihrer Reihenfolge,
 * aus der je Blatt gewaehlten Lesung (`lesungFuerDenTextJeBlatt`), dazu die
 * Zeichenketten unter den gelesenen Werten am Kopf. Rein.
 *
 * - **Die Seiten** aus der Rohantwort des zweiten Durchgangs, und wo es ihn
 *   nicht gab, aus der der Einordnung (`einordnung_rohantwort`, ADR 0265):
 *   ein Sperrfach wie ein Wirtschaftsplan wird nur eingeordnet, und sein Text
 *   steht allein dort.
 * - **Die Werte** aus der Rohantwort selbst (`documentAnnotation`, daraus
 *   entsteht `gelesen`), damit eine Abfrage beides traegt.
 *
 * `gelesen` sind diese Werte selbst, fuer die Anschrift aus den Feldern.
 *
 * `objekt_anschrift` ist die Anschrift des Hauses aus dem Urteil des
 * Textmodells (ADR 0322): die des ersten Blattes in der Reihenfolge der
 * Seiten, dessen gewaehlte Lesung eine nennt. Sie steht an derselben Lesung
 * wie der Text, also ohne weitere Abfrage.
 */
export function dokumenttext(
  blaetter: readonly { id: string; seite: number | null }[],
  lesungJeBlatt: ReadonlyMap<string, Textlesung>,
  kopfId: string,
): Dokumenttext {
  const ids = [...blaetter].sort((a, b) => (a.seite ?? 1) - (b.seite ?? 1)).map((z) => z.id);
  const seiten = (l: Textlesung | undefined): string[] => {
    if (!l) return [];
    const zweiter = seitentexteAus(l.rohantwort ?? null);
    return zweiter.length > 0 ? zweiter : seitentexteAus(l.einordnung_rohantwort ?? null);
  };
  const werte = gelesenAus(lesungJeBlatt.get(kopfId)?.rohantwort ?? null);
  const stuecke = [
    ...ids.flatMap((id) => seiten(lesungJeBlatt.get(id))),
    ...Object.values(werte ?? {}).filter((w): w is string => typeof w === 'string'),
  ];
  const anschrift = ids.map((id) => objektanschriftAus(lesungJeBlatt.get(id)?.einordnung ?? null))
    .find((a) => a !== null) ?? null;
  return { text: stuecke.join('\n'), gelesen: werte, objekt_anschrift: anschrift };
}

/** Ein Datum aus dem Modell ist erst dann eines, wenn es die Form hat. */
function alsDatum(wert: string | null | undefined): string | null {
  return typeof wert === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(wert) ? wert : null;
}

// --- Auflisten ---------------------------------------------------------------

// `datei_pfad` steht hier nicht, um hinauszugehen — er traegt die Kennung des
// Nutzers und bleibt am Server. Gebraucht wird allein seine Endung, aus der
// `medientypAus()` den Medientyp bildet. Siehe Migration 0041.
const BELEGSPALTEN = 'id, objekt_id, dokumentart, erklaerte_art, original_dateiname, lieferant, '
  + 'rechnungsnummer, rechnungsdatum, zahlungsdatum, bezahlt_im_monat, bezahlt_im_jahr, bruttobetrag_cent, '
  + 'nettobetrag_cent, ocr_konfidenz, vom_nutzer_geprueft, notiz, erstellt_am, '
  + 'teil_von, seite, seitenzahl, seiten_erwartet, anschluss_grund, '
  // Nur der Zeitpunkt, nie der Inhalt: die Liste zeigt „angefangen“, den
  // Entwurf selbst holt die Rechnungsseite einzeln (ADR 0255).
  + 'entwurf_geaendert_am, '
  + 'groesse_bytes, datei_pfad, frueherer_vertrag, automatisch_uebernommen_am, datei_sha256, objekt_vorbelegt_id, mietverhaeltnis_id, '
  + 'bestaetigte_art, art_bestaetigt_am, geltende_art, name_von_hand, '
  // Ob der Server ein gescheitertes Blatt noch selbst liest (Issue #944).
  + 'lesen_seit, lesen_aufgegeben_am, '
  // Ob ein Dokument ohne Station schon etwas traegt, was der Vermieter getan
  // hat: dann wird es nicht mehr zusammengefuegt (ADR 0362).
  + 'hinweis_antworten, zurueckgeholt_am';

/**
 * Der Zustand eines Belegs.
 *
 * Abgeleitet und keine Spalte: er ergibt sich vollstaendig aus dem, was
 * ohnehin dasteht. Eine Spalte waere ein zweiter Ort fuer dieselbe Auskunft
 * und koennte auseinanderlaufen — dasselbe Argument wie bei `anzeigename`
 * gegen eine generierte Spalte, nur andersherum.
 *
 * `datei_pfad` muss in der Zeile stehen, wenn sie eine Rechnung ohne Datei
 * sein kann; fehlt die Spalte (`undefined`), gilt eine Datei als da.
 */
export function status(
  beleg: {
    objekt_id: unknown; vom_nutzer_geprueft: unknown; bestaetigte_art?: unknown; geltende_art?: unknown;
    datei_pfad?: unknown;
  },
  extraktion: { fehler?: unknown; vorschlag?: unknown } | null,
): Belegstatus {
  if (beleg.vom_nutzer_geprueft) return 'geprueft';
  // Eine Rechnung ohne Datei (ADR 0383) wird nie gelesen, und „abgelegt“
  // hiesse „wartet aufs Lesen“, fuer immer. Ungeprueft ist sie, wenn die
  // Uebernahme zurueckgenommen ist: dann steht ihr Stand im Entwurf und sie
  // ist zu pruefen wie eine gelesene Rechnung (Durchsicht vom 2026-10-16,
  // Befund 2). Nur ohne Lesung: einen Beleg ohne Datei mit Lesung legt kein
  // Weg an, und wo ein Nachbau ihn baut, gilt die Regel darunter.
  if (beleg.datei_pfad === null && !extraktion) return 'gelesen';
  // Gar keine Extraktionszeile heisst seit ADR 0079: noch nicht gelesen.
  // Vorher konnte es diesen Fall nicht geben — das Annehmen legte immer eine
  // an, auch bei einem Fehlversuch. Die Abfrage steht deshalb vor allen
  // anderen: "noch nicht gelesen" ist die Auskunft, auf die der Vermieter in
  // diesem Moment wartet, und nicht "liegt im Eingang".
  if (!extraktion) return 'abgelegt';
  // Ebenso ein Dokument, dessen bestaetigte Art einen anderen Fragebogen hat
  // als seine juengste Lesung: es ist mit dem richtigen noch nicht gelesen.
  // Das steht nur da, wenn das Lesen nach der Bestaetigung abbrach, bevor es
  // eine Lesung oder einen Fehlversuch ablegen konnte; das naechste Lesen holt
  // es nach (ADR 0234, Punkt 4).
  if (!extraktion.fehler && artAus(beleg.bestaetigte_art) !== null
    && neuZuLesenMit(artAus(beleg.geltende_art), bogenDerLesung(extraktion.vorschlag)) !== null) {
    return 'abgelegt';
  }
  if (extraktion.fehler) return 'nicht_lesbar';
  if (beleg.objekt_id === null) return 'im_eingang';
  // Kein Vorschlag heisst: gelesen, aber nichts Gedeutetes dabei. Das trifft
  // seit ADR 0083 nur noch die Blaetter, bei denen es stimmt — ein Sperrfach
  // und ein Blatt ohne Fragebogen. Ein Messdienstpaket und ein Mietvertrag
  // standen bis dahin faelschlich hier, weil ihre geprueften Formen gar nicht
  // erst abgelegt wurden (Issue #37).
  if (extraktion.vorschlag === null) return 'zuordnung_pruefen';
  return 'gelesen';
}

/**
 * Ob aus diesem Beleg eine Kostenzeile entstehen kann.
 *
 * Die gelesene Art entscheidet, sobald es eine gibt: was Kosten traegt, ja;
 * was ohne Geld ist oder im Sperrfach liegt, nein. `sonstiges` und `unlesbar`
 * behaupten nichts (ADR 0040), und ein noch nicht gelesenes Blatt sagt
 * ebenfalls nichts — in beiden Faellen zaehlt ersatzweise, was der Vermieter
 * beim Ablegen gesagt hat. Ohne Stufe, also von Hand erfasst, bleibt der
 * Beleg drin.
 *
 * **Warum das hier steht und nicht in der Oberflaeche.** Aus der eigenen
 * ausgehenden Abrechnung darf nach ADR 0040 nie eine Kostenzeile entstehen —
 * sie ist das Papier, das herauskommt, nicht eines, das hineingeht. Eine
 * Sperre, die jede Liste fuer sich nachbaut, ist irgendwann an einer Stelle
 * nicht nachgebaut, und dort faellt sie niemandem auf. Siehe ADR 0078.
 */
// Exportiert allein fuer den Waechter in tests/belegroute.test.ts: seit ADR 0098
// wird die eigene Abrechnung gelesen, und die Sperre haengt seither sichtbar an
// einer einzigen Zeile — an der Kategorie. Eine Zusage, die niemand pruefen
// kann, ist keine.
//
// **Eine bestaetigte Art gilt ohne Rueckfall** (ADR 0234, entschieden von Lasse
// am 2026-09-30). `art` ist dann die geltende Art, und `bestaetigt` sagt, dass
// der Vermieter sie gesetzt hat: traegt sie Kosten, ist es ein Kostenbeleg,
// sonst nicht -- auch `sonstiges` in der Stufe "Rechnungen". Der Rueckfall auf
// die Stufe gilt nur fuer eine Lesung, die nichts behauptet.
//
// **Ein Bescheid oder eine Rechnung ueber 0,00 Euro traegt keine Kosten**
// (ADR 0260, entschieden von Lasse am 2026-10-02): `unterlage` sagt der
// Aufrufer, nach `istNullbetragsunterlage`. Ohne die Angabe bleibt alles wie
// vorher.
export function istKostenbeleg(
  art: Dokumentart | null,
  stufe: Uploadstufe | null,
  bestaetigt = false,
  unterlage = false,
): boolean {
  if (artUngeklaert(art, stufe, bestaetigt)) return false;
  if (unterlage) return false;
  if (art !== null) {
    const kategorie = VERZEICHNIS[art].kategorie;
    if (kategorie === 'traegt_kosten') return true;
    if (kategorie !== 'unklar' || bestaetigt) return false;
  }
  return stufe === null || stufe === 'rechnung';
}

/** Die Arten, bei denen ein Betrag von 0,00 Euro das Blatt zur Unterlage macht. ADR 0260. */
export const NULLBETRAG_ARTEN: readonly Dokumentart[] = ['rechnung', 'gebuehrenbescheid'];

/**
 * Ein Bescheid oder eine Rechnung ueber 0,00 Euro: eine Unterlage und kein
 * Kostenbeleg. ADR 0260, Issue #586.
 *
 * Er belegt, dass nichts anfiel, und daraus entsteht keine Kostenzeile. Er
 * braucht deshalb keine Kostenart, keinen Schluessel und kein Zahlungsdatum,
 * und er haelt keine Abrechnung an (ADR 0122).
 *
 * **Genau null, nicht "kein Betrag".** Ein Betrag, der nicht zu lesen war
 * (`null`), bleibt eine unbekannte Zahl und haelt weiter an -- unbekannt ist
 * nicht null. Und nur bei Rechnung und Gebuehrenbescheid: eine
 * Hausgeldabrechnung oder ein Messdienstpaket ueber null waere ein Lesefehler
 * und kein Blatt ohne Kosten.
 *
 * **Vor dem Bestaetigen genuegt der gelesene Betrag nicht.** Dann muss die
 * Lesung stimmig null sein (`liestStimmigNull`: Netto, bereits Gezahltes,
 * Zahlbetrag, Positionen und Steuer ebenfalls null oder leer, kein schwerer
 * Befund). Ein als 0,00 verlesener Zahlbetrag
 * einer aufgehenden Endabrechnung bleibt so eine Rechnung, die zu pruefen ist
 * und die Abrechnung anhaelt (Durchsicht, Befund E2). Nach dem Bestaetigen
 * zaehlt der Betrag, den der Vermieter bestaetigt hat.
 */
export function istNullbetragsunterlage(
  art: Dokumentart | null,
  bruttoCent: number | null,
  stand: { geprueft: boolean; vorschlag?: unknown; gelesen?: unknown },
): boolean {
  if (art === null || !NULLBETRAG_ARTEN.includes(art) || bruttoCent !== 0) return false;
  return stand.geprueft || liestStimmigNull(stand.vorschlag, stand.gelesen ?? null);
}

/**
 * Ob die Art eines Belegs offen ist, weil Stufe und Lesung in der
 * gefaehrlichen Richtung auseinandergehen. ADR 0245.
 *
 * Im Schritt "Betriebskostenabrechnung" legt der Vermieter seine eigenen,
 * ausgehenden Abrechnungen ab. Liest die Software dort eine Art, die Kosten
 * traegt -- eine Rechnung, eine Hausgeldabrechnung, ein Messdienstpaket --,
 * ist das ein Vorschlag und kein Kostenbeleg, bis er die Art bestaetigt. Am
 * 2026-10-01 wurde eine eigene Abrechnung mit Anschreiben genau so als
 * Hausgeldabrechnung gelesen.
 *
 * Offen ist nicht vergessen: die Abrechnung haelt an einem solchen Beleg an
 * (`lib/server/abrechnung.ts`), unbekannt ist nicht null.
 */
export function artUngeklaert(art: Dokumentart | null, stufe: Uploadstufe | null, bestaetigt = false): boolean {
  return !bestaetigt && stufe === 'betriebskostenabrechnung' && art !== null
    && VERZEICHNIS[art].kategorie === 'traegt_kosten';
}

/** Eine Zeile aus `kostenposition`, auf die Spalten beschraenkt, die der Rueckweg traegt. */
export type Kostenpositionszeile = {
  id: string;
  beleg_id: string;
  kostenart_id: string;
  betrag_cent: number;
  leistungszeitraum_von: string;
  leistungszeitraum_bis: string;
  /** Null: noch nicht festgelegt, seit ADR 0254 an einer bestaetigten Rechnung zulaessig. */
  umlageschluessel: string | null;
  einheit_id: string | null;
  /**
   * Die Antwort auf die Rueckfrage zur Umlagefaehigkeit (ADR 0317), wie die
   * Spalte sie fuehrt. Freiwillig fuer Nachbauten ohne die Spalte; fehlt sie,
   * geht null hinaus.
   */
  klaerung_antwort?: string | null;
  /** Die Lohnkosten in Cent (ADR 0379, Migration 0131). Freiwillig wie oben; fehlt sie, geht null hinaus. */
  lohnkosten_cent?: number | string | null;
  /** Seit Migration 0161 (ADR 0510). Freiwillig wie oben; fehlen sie, geht leer hinaus. */
  ohne_einheiten?: string[] | null;
  anteile_bezeichnung?: string | null;
};

/**
 * Aus rohen Zeilen wird die Form, die die Oberflaeche hingeschickt hat.
 *
 * Reine Funktion, absichtlich ohne Client: was hier schiefgeht, geht an einer
 * Umformung schief und nicht an einer Abfrage, und dieser Teil laesst sich
 * ohne Uebungsdatenbank pruefen. Dasselbe Muster wie `maengel()` in
 * bestaetigen.ts.
 *
 * Vier Dinge passieren:
 *
 * 1. **`kostenart_id` wird zu `kostenart_code`.** Die Oberflaeche kennt ihren
 *    Katalog ueber Codes und hat nie eine uuid gesehen. Der Hinweg loest den
 *    Code zur Kennung auf (bestaetigen.ts), der Rueckweg loest ihn zurueck.
 * 2. **Die Betraege je Wohnung kommen dazu.** Sie stehen in
 *    `kostenposition_einheit` und nicht in der Zeile. Eine Position ohne sie
 *    traegt die leere Liste und nicht `undefined`: die Oberflaeche summiert
 *    darueber, und eine leere Liste summiert zu null, waehrend `undefined`
 *    wirft.
 * 3. **Gruppiert wird nach Beleg**, weil die Liste sie so braucht.
 * 4. **Die Antwort auf die Rueckfrage kommt mit** (ADR 0317). Bis zum
 *    2026-10-07 hatte sie keine Spalte, und die Oberflaeche setzte sie beim
 *    Laden auf leer: ein bestaetigter Beleg stand als offen da (#790).
 *
 * Eine Kostenart, die nicht mitkommt, ergibt den leeren Code. Das ist kein
 * stiller Ausfall, sondern die richtige Aussage: die Oberflaeche findet zum
 * leeren Code nichts in ihrem Katalog und meldet "Kostenart auswaehlen" —
 * und die Kostenart ist tatsaechlich nicht mehr da.
 *
 * Der Umlageschluessel kommt als `string` aus der Zeile und geht als
 * `Umlageschluessel` heraus. Die Datenbank haelt das Enum (Migration 0001),
 * und der Vertrag haelt es gegen die erzeugten Typen
 * (`SchluesselWieImSchema`); geprueft wird an diesen beiden Stellen und nicht
 * ein drittes Mal hier.
 */
export function formePositionen(
  zeilen: Kostenpositionszeile[],
  arten: Array<{ id: string; code: string }>,
  jeEinheitZeilen: Array<{
    kostenposition_id: string; einheit_id: string; betrag_cent: number;
    nutzung_von?: string | null; nutzung_bis?: string | null;
  }>,
  /** Die Anteile einer Direktzuordnung an mehreren Einheiten (ADR 0357). Freiwillig fuer Aufrufer ohne sie. */
  anteilZeilen: ReadonlyArray<{ kostenposition_id: string; einheit_id: string; anteil: number }> = [],
): Map<string, PositionAusgang[]> {
  const codeNach = new Map(arten.map((a) => [a.id, a.code]));

  const anteileJe = new Map<string, PositionAusgang['anteile_je_einheit']>();
  for (const z of anteilZeilen) {
    anteileJe.set(z.kostenposition_id, [...(anteileJe.get(z.kostenposition_id) ?? []), { einheit_id: z.einheit_id, anteil: Number(z.anteil) }]);
  }

  const jeEinheit = new Map<string, PositionAusgang['betraege_je_einheit']>();
  for (const z of jeEinheitZeilen) {
    const liste = jeEinheit.get(z.kostenposition_id) ?? [];
    liste.push({
      einheit_id: z.einheit_id, betrag_cent: Number(z.betrag_cent),
      nutzung_von: z.nutzung_von ?? null, nutzung_bis: z.nutzung_bis ?? null,
    });
    jeEinheit.set(z.kostenposition_id, liste);
  }

  const jeBeleg = new Map<string, PositionAusgang[]>();
  for (const k of zeilen) {
    const liste = jeBeleg.get(k.beleg_id) ?? [];
    liste.push({
      id: k.id,
      beleg_id: k.beleg_id,
      kostenart_code: codeNach.get(k.kostenart_id) ?? '',
      betrag_cent: Number(k.betrag_cent),
      leistungszeitraum_von: k.leistungszeitraum_von,
      leistungszeitraum_bis: k.leistungszeitraum_bis,
      umlageschluessel: (k.umlageschluessel as Umlageschluessel | null) ?? null,
      einheit_id: k.einheit_id,
      anteile_je_einheit: anteileJe.get(k.id) ?? [],
      // Was gezaehlt wird, nur neben Anteilen (ADR 0510).
      anteile_bezeichnung: anteileJe.has(k.id) ? k.anteile_bezeichnung ?? null : null,
      ohne_einheiten: [...(k.ohne_einheiten ?? [])].sort(),
      betraege_je_einheit: jeEinheit.get(k.id) ?? [],
      // Was die Bedingung der Datenbank nicht kennt, kaeme nie an; ein
      // anderer Wert ginge als null hinaus statt als Antwort (ADR 0317).
      klaerung_antwort: antwortAus(k.klaerung_antwort) ?? null,
      lohnkosten_cent: k.lohnkosten_cent == null ? null : Number(k.lohnkosten_cent),
    });
    jeBeleg.set(k.beleg_id, liste);
  }
  return jeBeleg;
}

/** Der Messdienst aus dem geprueften Paket, oder null. Issue #586. */
function messdienstAus(vorschlag: unknown): string | null {
  const v = vorschlag as { form?: unknown; lieferant?: unknown } | null;
  return v?.form === 'messdienstabrechnung' && typeof v.lieferant === 'string' && v.lieferant.trim() !== ''
    ? v.lieferant : null;
}

/**
 * Alle Belege des Nutzers, samt Eingang — **eine** Liste und nicht zwei.
 *
 * Sie ist ungefiltert und traegt je Zeile `erklaerte_art` und `kostenbeleg`.
 * Damit bedient sie beide Leser: der gefuehrte Upload sucht nach der Stufe,
 * die Rechnungsliste nimmt, was Kosten tragen kann. Eine zweite Route fuer
 * dieselbe Abfrage waere ein zweiter Ort, an dem dieselbe Regel stimmen muss.
 * Siehe ADR 0078 und Issue #32.
 *
 * Drei Abfragen statt einer geschachtelten Auswahl, aus demselben Grund wie in
 * `stammdaten.ts`: die Zugriffsregeln greifen je Tabelle, und drei flache
 * Abfragen sind leichter zu lesen als eine, deren Form sich beim naechsten
 * Feld aendert.
 *
 * Je Beleg zaehlt die **juengste** Extraktion. Es kann mehrere geben — ein
 * gescheiterter Modellaufruf legt auch eine an (ADR 0051), und ein zweiter
 * Versuch legt daneben.
 */
// --- Benennung ---------------------------------------------------------------
//
// Die Regel steht rein in `lib/beleg/benennung.ts`, seit dem 2026-09-29 auch
// die Auswahl der gelesenen Angaben (`angabenFuerDenNamen`). Hier wird nur
// geholt, was sie braucht, und entschieden, was als **sicher genug** gilt:
// `SCHWELLE_KLAR`. Diese Entscheidung gehoert hierher und nicht dorthin — sie
// haengt an der Verankerung, also an einer Eigenschaft der Extraktion, und ein
// Name soll nicht davon abhaengen, wie gut ein Blatt fotografiert war.

/**
 * Das gelesene Kassenzeichen eines Bescheids (ADR 0314), aus dem geprueften
 * Vorschlag der juengsten Lesung. Null bei jeder anderen Art -- dort ordnet
 * das Lesen ein Kassenzeichen als Rechnungsnummer ein -- und bei einer Lesung
 * von vor dem 2026-10-07.
 */
function kassenzeichenAus(vorschlag: unknown): string | null {
  const v = vorschlag as { form?: unknown; kassenzeichen?: unknown } | null | undefined;
  return v?.form === 'rechnung' && typeof v.kassenzeichen === 'string' ? v.kassenzeichen : null;
}

export async function listeBelege(angemeldet: Angemeldet): Promise<Belegantwort> {
  const { client } = angemeldet;

  // Was auf nichts anderes wartet, geht gleichzeitig hinaus: eine Rundreise
  // statt fuenf (Wunsch #449). Geprueft wird weiter in der Reihenfolge, in der
  // die Abfragen frueher nacheinander standen -- bei mehreren Fehlern kommt
  // dieselbe Meldung wie vorher.
  // Die Objekte einmal, fuer die Liste und fuer die Abloesung (ADR 0391):
  // `Promise.resolve` loest die Abfrage genau einmal aus.
  const objekteGeladen = Promise.resolve(client.from('objekt').select('id, strasse, hausnummer, plz, ort, bezeichnung, anschrift_nr, wirtschaftsjahr_beginn_monat, wirtschaftsjahr_beginn_tag, abrechnungsprinzip'));
  const [belege, extraktionen, positionen, haeuser, wohnungen, abgeloest] = await Promise.all([
    client.from('beleg').select(BELEGSPALTEN).order('erstellt_am'),
    // Nur was in die Antwort geht: `vorschlag`, `befunde` und `verankerung`
    // gehen unveraendert hinaus, `fehler` als `lesefehler` und in den Zustand,
    // `id` holt `gelesen` nach. `erstellt_am` braucht nur die Sortierung, und
    // die geht auch ohne die Spalte in der Auswahl (#449).
    // `modell` dazu fuer die Wahl der Lesung, aus der der Text eines Dokuments
    // ohne Objekt kommt (Issue #794): eine kurze Spalte.
    // `herkunft` und `erstellt_am` fuer den Lesezustand (Issue #944): ob der
    // Server ein gescheitertes Blatt noch selbst liest. Zwei kurze Spalten.
    client.from('beleg_extraktion')
      .select('id, beleg_id, vorschlag, befunde, verankerung, fehler, modell, herkunft, erstellt_am').order('erstellt_am'),
    // Die Spalten stehen einzeln da und nicht als `*`. Frueher stand hier
    // `select('*')`, und die rohe Zeile ging ungeformt an die Oberflaeche —
    // mit `kostenart_id` statt `kostenart_code` und ohne die Betraege je
    // Wohnung, die in einer anderen Tabelle liegen. Siehe Issue #67.
    //
    // Die Auswahl steht in **einer** Zeile und wird nicht zusammengesetzt, aus
    // demselben Grund wie in abrechnung.ts: supabase-js leitet den Ergebnistyp
    // aus dem Literal ab, und aus einem zusammengesetzten Ausdruck wird
    // `string`.
    client.from('kostenposition')
      .select('id, beleg_id, kostenart_id, betrag_cent, leistungszeitraum_von, leistungszeitraum_bis, umlageschluessel, einheit_id, klaerung_antwort, lohnkosten_cent, doch_umlegen_am, nicht_umlegen_am, ohne_einheiten, anteile_bezeichnung'),
    /* Die Haeuser und ihre Wohnungen — fuer die Benennung. Die Anschrift des
       zugeordneten Hauses ist die bessere Quelle als die vom Blatt gelesene: sie
       ist bestaetigt, einheitlich geschrieben und hat keine Wortsicherheit, an
       der sie scheitern koennte. Die Zahl der Wohnungen entscheidet, ob eine
       Einheitenkennung im Namen ueberhaupt etwas unterscheidet. → ADR 0113 */
    // Dazu der Beginn des Wirtschaftsjahrs: in welches Abrechnungsjahr eine
    // Rechnung beim Abflussprinzip faellt, sagt der Server (ADR 0253), und das
    // Prinzip: beim Leistungsprinzip wird nicht nach dem Monat der Zahlung
    // gefragt (ADR 0355, Punkt 8).
    // Ort und Bezeichnung fuer die Erkennung des Hauses an Dokumenten ohne
    // Objekt (Issue #794): der Bestand einmal, nicht je Dokument.
    objekteGeladen,
    client.from('einheit').select('objekt_id'),
    // Welche eigene Abrechnung eine neuere derselben Einheit abloest (ADR 0271).
    ladeAbgeloeste(angemeldet, objekteGeladen),
  ]);

  if (belege.error) return fehler('serverfehler', `Belege lesen: ${belege.error.message}`);
  if (!(abgeloest instanceof Map)) return abgeloest;
  if (extraktionen.error) {
    return fehler('serverfehler', `Extraktionen lesen: ${extraktionen.error.message}`);
  }
  if (positionen.error) {
    return fehler('serverfehler', `Kostenpositionen lesen: ${positionen.error.message}`);
  }

  // Aufsteigend sortiert, also gewinnt beim Einsetzen die zuletzt gesehene.
  const juengste = new Map<string, Record<string, unknown>>();
  const lesungenJeBeleg = new Map<string, Kurzlesung[]>();
  for (const e of extraktionen.data as Record<string, unknown>[]) {
    lesungenJeBeleg.set(String(e.beleg_id), [...(lesungenJeBeleg.get(String(e.beleg_id)) ?? []),
      { herkunft: String(e.herkunft), fehler: (e.fehler as string | null) ?? null, erstellt_am: String(e.erstellt_am) }]);
    juengste.set(String(e.beleg_id), e);
  }

  // `select` mit einer Spaltenliste gibt dem Uebersetzer eine Vereinigung, in
  // der auch ein Fehlerwert steckt. Erst nach `unknown`, wie ueberall dort, wo
  // aus einer ungetypten Zeile eine Form wird.
  const belegZeilen = belege.data as unknown as Record<string, unknown>[];
  const koepfe = belegZeilen.filter((b) => b.teil_von === null);
  // Je Blatt der Kopf seines Dokuments, fuer die offenen Fragen an den
  // Blattgrenzen (ADR 0524): eine Frage, deren Seiten schon in einem
  // Dokument stehen, zaehlt nicht mehr.
  const kopfJeBlatt = new Map(belegZeilen.map((b) => [String(b.id), String(b.teil_von ?? b.id)]));

  // Der Code statt der Kennung. Die Oberflaeche kennt ihren Katalog ueber
  // Codes und hat nie eine uuid gesehen; sie schickt beim Bestaetigen einen
  // Code hin (lib/server/bestaetigen.ts), und sie bekommt hier einen zurueck.
  //
  // Getrennt geholt und nicht ueber einen Verbund, wie in abrechnung.ts: der
  // Ergebnistyp eines Verbunds ist bei supabase-js nicht zuverlaessig
  // ableitbar.
  //
  // Ohne Eigentumsfilter. Der Systemkatalog gehoert niemandem
  // (`benutzer_id is null`), eine eigene Kostenart gehoert dem Nutzer, und
  // welche der beiden es ist, entscheidet die Zugriffsregel und nicht diese
  // Abfrage. Eine Position, deren Kostenart hier nicht zurueckkommt, traegt
  // einen leeren Code — dann meldet die Oberflaeche "Kostenart auswaehlen",
  // und das ist die richtige Aussage: die Kostenart ist tatsaechlich weg.
  // Eine Zeile ohne Kostenart (ADR 0495, Punkt 6; Migration 0160) traegt den
  // leeren Code und wird nicht nachgeschlagen; die Maske zeigt das Feld leer.
  const positionenDaten = (positionen.data ?? []).map((p) => ({ ...p, kostenart_id: p.kostenart_id ?? OHNE_KOSTENART }));
  const artIds = [...new Set(positionenDaten.map((p) => p.kostenart_id))].filter((id) => id !== OHNE_KOSTENART);

  // Die Betraege je Wohnung. Sie entstehen nur bei `externe_abrechnung` —
  // der Messdienst hat dann bereits verteilt, und hier wird nichts
  // nachgerechnet (ADR 0020).
  const positionsIds = positionenDaten.map((p) => p.id);

  /* Zu welchem Haus ein Dokument ohne Objekt passt (Issue #794): sein Text
     aus je einer Lesung jedes seiner Blaetter, gewaehlt nach derselben Regel
     wie beim Oeffnen der Rechnung (`lesungFuerDenTextJeBlatt`). Nur fuer diese
     Dokumente und nur diese eine Lesung je Blatt, nicht alle: die
     Rohantworten sind gross, und die Liste wird nach jedem Blatt und jedem
     Zuordnen neu geholt. Die Wahl kommt aus den Lesungen, die oben ohnehin
     geholt sind; geholt wird danach nur die Rohantwort. */
  const fragende = new Set(koepfe.filter(fragtNachDemHaus).map((b) => String(b.id)));
  const blaetterJeFragendem = new Map<string, { id: string; seite: number | null }[]>();
  for (const b of belegZeilen) {
    const kopf = (b.teil_von as string | null) ?? String(b.id);
    if (!fragende.has(kopf)) continue;
    blaetterJeFragendem.set(kopf, [
      ...(blaetterJeFragendem.get(kopf) ?? []),
      { id: String(b.id), seite: b.seite === null || b.seite === undefined ? null : Number(b.seite) },
    ]);
  }
  const fragendeBlaetter = new Set([...blaetterJeFragendem.values()].flat().map((x) => x.id));
  const lesungFuerDenText = lesungFuerDenTextJeBlatt(
    (extraktionen.data as unknown as LesungZurWahl[]).filter((l) => fragendeBlaetter.has(l.beleg_id)),
  );

  /* `gelesen` nur, wo der Name es braucht: an der juengsten Lesung eines
     Kopfes, der ein Mietvertrag oder eine Mietanpassung ist. Deren
     gepruefter Vorschlag fuehrt Mieter und Anschrift nicht (Issue #473).
     Eigens geholt und nicht mit allen Lesungen oben: die Spalte ist gross,
     und die Liste wird nach jedem Blatt neu geholt (#449). */
  const brauchenGelesen = koepfe
    .filter((b) => b.geltende_art === 'mietvertrag' || b.geltende_art === 'mietanpassung'
      // Eine Messdienstabrechnung, deren Lesung vor ADR 0241 entstand: ihre
      // Aufteilung nach Grund- und Verbrauchskosten steht nur in der
      // Rohfassung (Issue #586).
      || (b.geltende_art === 'messdienstabrechnung'
        && !((juengste.get(String(b.id))?.vorschlag as { verbrauchsanteile?: unknown } | null)?.verbrauchsanteile))
      // Ein ungepruefter Bescheid ueber null: ob er stimmig null ist, sagen
      // auch seine Steuerzeilen, und die stehen nur in der Rohfassung (ADR 0260).
      || (!b.vom_nutzer_geprueft && b.bruttobetrag_cent !== null && Number(b.bruttobetrag_cent) === 0
        && (b.geltende_art === 'rechnung' || b.geltende_art === 'gebuehrenbescheid')))
    .map((b) => juengste.get(String(b.id))?.id)
    .filter((id): id is string => typeof id === 'string');

  /* Die Lesungen der bestaetigten und ohne Karte uebernommenen
     Messdienstabrechnungen, fuer die Posten ihrer Aufstellung (ADR 0372,
     Punkt 6): steckt eine Kostenzeile einer Rechnung schon darin, sagt es die
     Rechnung. Nur die juengste je Kopf, wie ueberall. */
  const messdienstLesungen = koepfe
    .filter((b) => b.geltende_art === 'messdienstabrechnung'
      && (b.vom_nutzer_geprueft === true || (b.automatisch_uebernommen_am ?? null) !== null))
    .map((b) => juengste.get(String(b.id))?.id)
    .filter((id): id is string => typeof id === 'string');

  // Die zweite Welle: diese fuenf brauchen die Antworten der ersten, aber
  // keine die einer anderen. Also wieder gleichzeitig (#449). Die Kennungen
  // von Lesungen in Stuecken: nach einem grossen Upload sind es Hunderte.
  // Die Lohnkosten des Messdienstes (ADR 0403) an jeder uebernommenen
  // Messdienstabrechnung, damit die Maske sie wieder zeigt.
  const messdienstMitZeilen = koepfe
    .filter((b) => b.geltende_art === 'messdienstabrechnung'
      && (b.vom_nutzer_geprueft === true || (b.automatisch_uebernommen_am ?? null) !== null))
    .map((b) => String(b.id));
  const [arten, jeEinheitZeilen, gelesen, lesungenFuerDenText, messdienstGelesen, lohnZeilen] = await Promise.all([
    // Die Bezeichnung dazu fuer den Satz an einer Rechnung, die schon im
    // Messdienst steht (ADR 0372).
    artIds.length
      ? client.from('kostenart').select('id, code, bezeichnung').in('id', artIds)
      : { data: [] as { id: string; code: string; bezeichnung: string }[], error: null },
    positionsIds.length
      ? client.from('kostenposition_einheit')
          .select('kostenposition_id, einheit_id, betrag_cent, nutzung_von, nutzung_bis')
          .in('kostenposition_id', positionsIds)
          .order('einheit_id').order('nutzung_von', { nullsFirst: true })
      : {
        data: [] as {
          kostenposition_id: string; einheit_id: string; betrag_cent: number;
          nutzung_von: string | null; nutzung_bis: string | null;
        }[],
        error: null,
      },
    inStuecken<{ id: string; gelesen: unknown }>(
      brauchenGelesen, (stueck) => client.from('beleg_extraktion').select('id, gelesen').in('id', stueck),
    ),
    inStuecken<{ id: string } & Textlesung>(
      [...lesungFuerDenText.values()],
      // Die Einordnung dazu, damit die Anschrift des Textmodells (ADR 0322)
      // mit derselben Abfrage kommt wie der Text.
      (stueck) => client.from('beleg_extraktion').select('id, rohantwort, einordnung_rohantwort, einordnung').in('id', stueck),
    ),
    inStuecken<{ id: string; beleg_id: string; gelesen: unknown }>(
      messdienstLesungen, (stueck) => client.from('beleg_extraktion').select('id, beleg_id, gelesen').in('id', stueck),
    ),
    messdienstMitZeilen.length
      ? client.from('messdienst_lohnkosten')
        .select('beleg_id, einheit_id, reihe, bezeichnung, art, gesamt_cent, lohnkosten_cent, anteil_cent, nutzung_von, nutzung_bis')
        .in('beleg_id', messdienstMitZeilen).order('beleg_id').order('reihe')
      : { data: [] as Record<string, unknown>[], error: null },
  ]);
  if (lohnZeilen.error) return fehler('serverfehler', `Lohnkosten des Messdienstes lesen: ${lohnZeilen.error.message}`);
  const lohnJeBeleg = new Map<string, LohnkostenDesMessdienstes[]>();
  for (const r of [...((lohnZeilen.data ?? []) as Record<string, unknown>[])].sort((a, b) => Number(a.reihe) - Number(b.reihe))) {
    const id = String(r.beleg_id);
    const zahl = (w: unknown) => (w === null || w === undefined ? null : Number(w));
    lohnJeBeleg.set(id, [...(lohnJeBeleg.get(id) ?? []), {
      einheit_id: String(r.einheit_id), bezeichnung: String(r.bezeichnung),
      art: r.art === 'haushaltsnah' ? 'haushaltsnah' : 'handwerk',
      gesamt_cent: zahl(r.gesamt_cent), lohnkosten_cent: zahl(r.lohnkosten_cent), anteil_cent: Number(r.anteil_cent),
      nutzung_von: (r.nutzung_von as string | null) ?? null, nutzung_bis: (r.nutzung_bis as string | null) ?? null,
    }]);
  }

  if (arten.error) return fehler('serverfehler', `Kostenarten lesen: ${arten.error.message}`);
  if (jeEinheitZeilen.error) {
    return fehler('serverfehler', `Beträge je Einheit lesen: ${jeEinheitZeilen.error.message}`);
  }
  if (haeuser.error) return fehler('serverfehler', `Objekte lesen: ${haeuser.error.message}`);
  if (wohnungen.error) return fehler('serverfehler', `Einheiten lesen: ${wohnungen.error.message}`);
  if (gelesen.error) return fehler('serverfehler', `Gelesenes lesen: ${gelesen.error.message}`);

  // Die Anteile einer Direktzuordnung an mehreren Einheiten (ADR 0357), fuer
  // die Maske. Nur fuer Zeilen mit diesem Schluessel und ohne Einheit: nur
  // dort schreibt das Bestaetigen welche.
  const mitAnteilen = positionenDaten
    .filter((p) => p.umlageschluessel === 'direktzuordnung' && p.einheit_id === null).map((p) => p.id);
  const anteilZeilen = mitAnteilen.length === 0 ? { data: [], error: null }
    : await client.from('kostenposition_anteil').select('kostenposition_id, einheit_id, anteil')
      .in('kostenposition_id', mitAnteilen).order('einheit_id');
  if (anteilZeilen.error) return fehler('serverfehler', `Anteile je Einheit lesen: ${anteilZeilen.error.message}`);

  const jeBeleg = formePositionen(positionenDaten, arten.data!, jeEinheitZeilen.data!, anteilZeilen.data);

  /* Was an einer Rechnung schon im Messdienst steht (ADR 0372, Punkt 6), je
     Haus nach derselben Auswahl wie die Abrechnung. Antwortet die Datenbank
     bei den Lesungen nicht, steht der Hinweis nicht da und die Ursache in
     der Konsole: eine Hilfe, kein Grund, die Liste scheitern zu lassen. */
  const imMessdienst = new Map<string, ImMessdienstAnDerRechnung[]>();
  if (messdienstGelesen.error) {
    console.error(`Lesungen der Messdienstabrechnungen: ${messdienstGelesen.error.message}`);
  } else if (messdienstGelesen.data.length > 0) {
    const posten = new Map<string, Messdienstposten[]>();
    for (const l of messdienstGelesen.data) {
      const p = postenDerMessdienstabrechnung(String(l.beleg_id), l.gelesen);
      if (p.length > 0) posten.set(String(l.beleg_id), p);
    }
    const artNach = new Map(arten.data!.map((a) => [a.id, a]));
    for (const h of haeuser.data ?? []) {
      const hausId = String(h.id);
      const belegeDesHauses = koepfe
        .filter((b) => b.objekt_id === hausId
          && (b.vom_nutzer_geprueft === true || (b.automatisch_uebernommen_am ?? null) !== null))
        .map((b) => ({
          id: String(b.id),
          lieferant: (b.lieferant as string | null) ?? null,
          zahlungsdatum: (b.zahlungsdatum as string | null) ?? null,
          bezahlt_im_monat: (b.bezahlt_im_monat as string | null) ?? null,
          bezahlt_im_jahr: (b.bezahlt_im_jahr as number | null) ?? null,
          rechnungsdatum: (b.rechnungsdatum as string | null) ?? null,
          geltende_art: (b.geltende_art as string | null) ?? null,
        }));
      const ids = new Set(belegeDesHauses.map((b) => b.id));
      const postenDesHauses = new Map([...posten].filter(([id]) => ids.has(id)));
      if (postenDesHauses.size === 0) continue;
      const befund = imMessdienstDesHauses({
        prinzip: (h as { abrechnungsprinzip?: string | null }).abrechnungsprinzip ?? null,
        beginn: { monat: Number(h.wirtschaftsjahr_beginn_monat) || 1, tag: Number(h.wirtschaftsjahr_beginn_tag) || 1 },
        belege: belegeDesHauses,
        positionen: positionenDaten
          .filter((p) => ids.has(p.beleg_id))
          .map((p) => ({ ...p, doch_umlegen_am: p.doch_umlegen_am ?? null, nicht_umlegen_am: p.nicht_umlegen_am ?? null })),
        codeVon: (id) => artNach.get(id)?.code ?? '',
        bezeichnungVon: (id) => artNach.get(id)?.bezeichnung ?? null,
        posten: postenDesHauses,
      });
      for (const [belegId, liste] of befund) imMessdienst.set(belegId, liste);
    }
  }

  // Die Folgeseiten je Kopf, in ihrer Reihenfolge. Ein elfseitiger Mietvertrag
  // ist **ein** Eintrag in der Liste und nicht elf: die Folgeseiten haben keine
  // eigene Kostenzeile und keinen eigenen Pruefbedarf, und als eigene Zeilen
  // stuenden sie ewig auf "abgelegt". Siehe ADR 0088.
  const folgeseiten = new Map<string, Beleg['seiten']>();
  for (const b of belegZeilen) {
    const kopf = (b.teil_von as string | null) ?? null;
    if (kopf === null) continue;
    const liste = folgeseiten.get(kopf) ?? [];
    liste.push({
      id: String(b.id),
      seite: Number(b.seite ?? 0),
      anschluss_grund: (b.anschluss_grund as string | null) ?? null,
    });
    folgeseiten.set(kopf, liste);
  }
  for (const liste of folgeseiten.values()) liste.sort((x, y) => x.seite - y.seite);

  /* Stehen zwei Haeuser an einer Anschrift, bekommt jedes seine Stelle in den
     Namen. Ohne das tragen beide denselben, und ADR 0113 wollte mit der
     Benennung gerade unterscheidbar machen. Wo eine Anschrift nur einmal
     vorkommt, bleibt der Name wie bisher: eine Kennung, die nichts
     unterscheidet, ist Rauschen -- dieselbe Ueberlegung wie bei
     `mehrere_einheiten` weiter unten. → ADR 0147, Issue #86 */
  const anschrift = hausnamen(haeuser.data.map((h) => ({
    id: String(h.id),
    strasse: String(h.strasse ?? ''),
    hausnummer: String(h.hausnummer ?? ''),
    plz: String(h.plz ?? ''),
    anschrift_nr: h.anschrift_nr,
  })));
  const wohnungenJeHaus = new Map<string, number>();
  for (const w of wohnungen.data) {
    const haus = String(w.objekt_id);
    wohnungenJeHaus.set(haus, (wohnungenJeHaus.get(haus) ?? 0) + 1);
  }

  /* Je Dokument ohne Objekt, zu welchem Haus es passt, gegen den Bestand von
     heute (Issue #794). Antwortet die Datenbank hier nicht, ist es
     `unbekannt` und steht im Protokoll der Konsole: eine Hilfe, kein Grund,
     die Liste scheitern zu lassen. */
  const objektfragen = new Map<string, Objektfrage>();
  if (lesungenFuerDenText.error) {
    console.error(`Lesungen für die Erkennung des Objekts: ${lesungenFuerDenText.error.message}`);
    for (const kopf of fragende) objektfragen.set(kopf, objektfrageUnbekannt());
  } else if (fragende.size > 0) {
    const bestand = haeuser.data.map((h) => alsObjektzeile(h as Record<string, unknown>));
    const jeLesung = new Map(lesungenFuerDenText.data.map((z) => [z.id, z]));
    for (const [kopf, blaetter] of blaetterJeFragendem) {
      const jeBlatt = new Map<string, Textlesung>();
      for (const x of blaetter) {
        const l = jeLesung.get(lesungFuerDenText.get(x.id) ?? '');
        if (l) jeBlatt.set(x.id, l);
      }
      const { text, gelesen: werte, objekt_anschrift: textmodell } = dokumenttext(blaetter, jeBlatt, kopf);
      objektfragen.set(kopf, objektfrageAus(text, werte, bestand, textmodell));
    }
  }

  const gelesenJeLesung = new Map<string, Record<string, unknown> | null>();
  for (const z of gelesen.data) {
    gelesenJeLesung.set(String(z.id), (z.gelesen as Record<string, unknown> | null) ?? null);
  }

  /* Erst benennen, dann bauen: die Namen haengen am ganzen Stapel, weil
     Rechnungen durchnummeriert werden und ein Blatt ohne Merkmale eine
     laufende Nummer bekommt. Aus einem einzelnen Blatt heraus ist das nicht zu
     entscheiden. */
  const namen = benenne(koepfe.map((b): Benennungseingang => {
    const e = juengste.get(String(b.id)) ?? null;
    const objektId = (b.objekt_id as string | null) ?? null;
    // Benannt wird nach der geltenden Art: ein als Mietvertrag bestaetigtes
    // Blatt heisst wie ein Mietvertrag (ADR 0234).
    const dokumentart = artAus(b.geltende_art);

    const angaben = angabenFuerDenNamen(
      dokumentart,
      {
        vorschlag: (e?.vorschlag as Record<string, unknown> | null) ?? null,
        gelesen: gelesenJeLesung.get(String(e?.id)) ?? null,
        verankerung: (e?.verankerung as Record<string, Verankerung> | null) ?? null,
      },
      objektId === null ? null : anschrift.get(objektId) ?? null,
      SCHWELLE_KLAR,
    );

    return {
      id: String(b.id),
      dokumentart,
      ...angaben,
      mehrere_einheiten: objektId !== null && (wohnungenJeHaus.get(objektId) ?? 0) > 1,
    };
  }));

  /* Der Name von Hand gilt vor der Regel, ueberall (ADR 0277). Er steht am
     Kopf, und wurde seither ein anderes Blatt Kopf, an einem angehaengten:
     gesucht wird er hier, damit ihn kein Schreibweg nachziehen muss. */
  const vonHand = new Map<string, string>();
  for (const k of koepfe) {
    const id = String(k.id);
    const teile = belegZeilen.filter((b) => b.teil_von === id).map((b) => ({
      seite: b.seite === null || b.seite === undefined ? null : Number(b.seite),
      name_von_hand: (b.name_von_hand as string | null) ?? null,
    }));
    const name = geltenderNameVonHand((k.name_von_hand as string | null) ?? null, teile);
    if (name !== null) vonHand.set(id, name);
  }
  const nachRegel = namen;
  const geltendeNamen = new Map([...nachRegel.entries()].map(([id, n]) => [id, vonHand.get(id) ?? n]));

  /* Dieselbe Datei als anderes Dokument im Konto, Issue #436: im selben
     Objekt oder ohne Objekt noch einmal hochgeladen (seit ADR 0365 an jedem
     unbestaetigten Exemplar), oder in einem anderen Objekt schon
     uebernommen. Ueber alle Zeilen und nicht nur ueber die Koepfe: eine
     Folgeseite kann die Kopie sein, und das andere Dokument kann an einer
     Folgeseite haengen. Genannt wird immer der Kopf, den die Liste fuehrt. */
  const zeileJeKennung = new Map(belegZeilen.map((b) => [String(b.id), b]));
  const gleicheDateien = fruehereDateien(belegZeilen.map(alsDateikennzeichen));
  const dieselbeDatei = (kopfId: string): DieselbeDatei | null => {
    const befund = gleicheDateien.get(kopfId);
    return befund ? dieselbeDateiAus(befund, zeileJeKennung, geltendeNamen, anschrift) : null;
  };

  /* Der Doppelverdacht beim Laden, ADR 0365 (vorher 0314): dieselbe Regel
     und derselbe Bestand wie beim Bestaetigen, einmal je Dokument an jedem
     unbestaetigten, mit den anderen. Eine gleiche Datei nennt schon `dieselbe_datei`; dafuer traegt
     jedes Dokument die Fingerabdruecke aller seiner Blaetter mit. */
  const abdruckeJeKopf = new Map<string, string[]>();
  for (const b of belegZeilen) {
    const sha = (b.datei_sha256 as string | null) ?? null;
    if (sha === null) continue;
    const kopf = (b.teil_von as string | null) ?? String(b.id);
    abdruckeJeKopf.set(kopf, [...(abdruckeJeKopf.get(kopf) ?? []), sha]);
  }
  const doppelverdacht = doppelverdachtJeDokument(
    koepfe.filter(zaehltFuerDasDoppel)
      .map((b) => alsBestandsbeleg(b, abdruckeJeKopf.get(String(b.id)) ?? [])),
  );

  const beginnJeHaus = new Map<string, Jahresbeginn>(haeuser.data.map((h) => [String(h.id), {
    monat: Number(h.wirtschaftsjahr_beginn_monat) || 1,
    tag: Number(h.wirtschaftsjahr_beginn_tag) || 1,
  }]));
  const prinzipJeHaus = new Map(haeuser.data.map((h) => [
    String(h.id), ((h as { abrechnungsprinzip?: string | null }).abrechnungsprinzip ?? null),
  ]));

  const jetzt = Date.now();
  /* Der Stapel ohne Station (ADR 0362): dieselbe Regel wie beim
     Zusammenfuegen, damit die Liste nur nennt, was dort auch eingeht. */
  const imStapel = stapelOhneStation(
    // Nur Zeilen mit Datei: eine Rechnung ohne Datei liegt in keiner Station
    // und wird nicht zusammengefuegt (ADR 0383, Folgen vom 2026-10-16).
    fensterOhneStation(belegZeilen.filter((z) => (z.erklaerte_art ?? null) === null && (z.datei_pfad ?? null) !== null)) as unknown as Stapelzeile[],
    lesungenJeBeleg, jetzt,
  );
  /* Fuer die Monate zur Wahl (ADR 0355, #1191): bis zum laufenden Monat. */
  const laufenderMonat = laufenderMonatIn(new Date(jetzt));
  /* Das Objekt, zu dem die Anschrift einer eigenen Abrechnung ohne Objekt
     passt (ADR 0391, #918): der Bestand einmal, die Regel je Abrechnung. */
  const hauskandidaten = hauskandidatenAus(haeuser.data as unknown as Record<string, unknown>[]);
  const erkanntDerAbrechnung = (b: Record<string, unknown>, vorschlag: unknown): string | null => {
    if ((b.objekt_id ?? null) !== null || imArchiv(b.hinweis_antworten) || hauskandidaten.length === 0) return null;
    const g = vorschlag as Partial<GepruefteEigeneAbrechnung> | null;
    if (g?.form !== 'eigene_abrechnung') return null;
    const anschrift = anschriftDerAbrechnung({
      objektStrasse: g.objektStrasse ?? null, objektHausnummer: g.objektHausnummer ?? null,
      objektPlz: g.objektPlz ?? null, objektOrt: g.objektOrt ?? null,
    });
    return anschrift === null ? null : erkanntesObjekt(anschrift, erkenneHaus(anschrift, hauskandidaten, 'Die Abrechnung'));
  };
  const gebaut: Beleg[] = koepfe.map((b) => {
    const id = String(b.id);
    const e = juengste.get(id) ?? null;
    /* Ist die juengste Lesung gescheitert, aber der Server liest das Blatt
       gerade noch selbst, ist es nicht gescheitert, sondern wird gelesen: Zustand
       wie ungelesen, kein Lesefehler, dafuer der naechste Versuch (Issue #944,
       Punkt 6). Im Lauf vom 2026-10-08 riet die Karte eine halbe Minute lang
       zum Neuhochladen, waehrend der Server schon wiederholte. */
    const lesen = lesezustand(lesungenJeBeleg.get(id) ?? [], (b.lesen_seit as string | null) ?? null, jetzt,
      (b.lesen_aufgegeben_am as string | null) ?? null);
    const liestNoch = Boolean(e?.fehler) && versuchtNoch(lesen);
    /* Ohne Station gelesen, aber noch nicht zusammengefuegt: es wird noch
       gelesen (ADR 0362, Punkt 6). Erst wenn der Stapel gelesen ist, steht
       fest, ob es allein steht oder Seite eines anderen Dokuments ist. Was
       nicht im Stapel steht, etwa weil der Vermieter es schon angefasst hat,
       fuegt niemand mehr zusammen; es steht wie bisher da. */
    const vorDemZusammenfuegen = imStapel.has(id) && e !== undefined && e !== null && !e.fehler;
    const art = artAus(b.dokumentart);
    const bestaetigt = artAus(b.bestaetigte_art);
    const geltend = artAus(b.geltende_art);
    const rohStufe = (b.erklaerte_art as string | null) ?? null;
    const stufe: Uploadstufe | null = istVorauswahl(rohStufe) ? rohStufe : null;
    const brutto = b.bruttobetrag_cent === null || b.bruttobetrag_cent === undefined ? null : Number(b.bruttobetrag_cent);
    // Nach der geltenden Art (ADR 0234, Punkt 2): die Sperre aus ADR 0040
    // haengt an ihrer Kategorie.
    const kostenbeleg = istKostenbeleg(
      geltend, stufe, bestaetigt !== null,
      istNullbetragsunterlage(
        geltend, brutto,
        {
          geprueft: Boolean(b.vom_nutzer_geprueft), vorschlag: e?.vorschlag ?? null,
          gelesen: gelesenJeLesung.get(String(e?.id)) ?? null,
        },
      ),
    );
    /* Die eine Regel (lib/abfluss.ts, ADR 0355) mit dem Objekt des Belegs,
       sonst mit dem, fuer das er hochgeladen ist (ADR 0352). Bis zum
       2026-10-14 im Eingang nach dem Kalenderjahr, und der Schornsteinfeger
       vom 16.04.2026 stand bei einem Wirtschaftsjahr ab 01.08. unter „2026“
       (Issue #1034). Ohne beides weiter nach dem Kalenderjahr fuer
       `abflussjahr`, aber ohne Zeitraum in `zahlungsfrage`. */
    const objektDerRegel = [b.objekt_id, b.objekt_vorbelegt_id]
      .map((o) => (o === null || o === undefined ? null : String(o)))
      .find((o): o is string => o !== null && beginnJeHaus.has(o)) ?? null;
    const beginn = objektDerRegel === null ? null : beginnJeHaus.get(objektDerRegel)!;
    const zahlungsangabe: Zahlungsangabe = {
      zahlungsdatum: (b.zahlungsdatum as string | null) ?? null,
      bezahltImMonat: alsMonat(b.bezahlt_im_monat),
      bezahltImJahr: (b.bezahlt_im_jahr as number | null) ?? null,
      rechnungsdatum: (b.rechnungsdatum as string | null) ?? null,
      // Hausgeld und Messdienst: ohne Angabe der Leistungszeitraum, aus
      // den Kostenzeilen, vor dem Bestaetigen aus der Lesung (ADR 0253).
      belegart: geltend,
      leistungszeitraum: leistungszeitraumDerZeilen(jeBeleg.get(id) ?? [])
        ?? leistungszeitraumDerLesung(e?.vorschlag ?? null),
    };
    /* Gefragt wird nicht beim Leistungsprinzip (ADR 0355, Punkt 8), nicht bei
       0,00 Euro (ADR 0260) und nicht bei einem Dokument ohne Kosten. Ohne
       Objekt und bei offenem Prinzip (ADR 0353) schon. */
    const prinzip = objektDerRegel === null ? null : prinzipJeHaus.get(objektDerRegel) ?? null;
    const gefragt = kostenbeleg && prinzip !== 'leistung' && brutto !== 0;
    return {
      id,
      objekt_id: (b.objekt_id as string | null) ?? null,
      dokumentart: art,
      bestaetigte_art: bestaetigt,
      art_bestaetigt_am: bestaetigt === null ? null : (b.art_bestaetigt_am as string | null) ?? null,
      geltende_art: geltend,
      erklaerte_art: stufe,
      /* Der Name entsteht bei jeder Abfrage neu und wird nicht abgelegt. Der
         Rueckfall auf den rohen Dateinamen greift nie — `benenne` bekommt
         genau diese Kennungen — und steht da, damit ein Beleg im schlimmsten
         Fall seinen alten Namen traegt statt gar keinen. */
      name: geltendeNamen.get(id) ?? (b.original_dateiname as string | null) ?? 'Dokument',
      // Seit ADR 0277: ob der Name von Hand kommt, und der nach der Regel daneben.
      name_von_hand: vonHand.has(id),
      name_nach_regel: nachRegel.get(id) ?? (b.original_dateiname as string | null) ?? 'Dokument',
      original_dateiname: (b.original_dateiname as string | null) ?? null,
      // Null bleibt null und wird nicht zu einer Zahl. Eine Datei mit null
      // Bytes nimmt die Ablage nicht an; wer hier 0 zeigt, behauptet eine
      // Groesse, die nie gemessen wurde. Migration 0041.
      groesse_bytes: b.groesse_bytes === null || b.groesse_bytes === undefined
        ? null : Number(b.groesse_bytes),
      // Abgeleitet und keine Spalte, aus der Endung des abgelegten Pfades.
      medientyp: medientypAus((b.datei_pfad as string | null) ?? null),
      // Von Hand ohne Datei erfasst (ADR 0383). Nur `erfasseRechnungOhneDatei`
      // legt eine Zeile ohne Pfad an.
      ohne_datei: (b.datei_pfad ?? null) === null,
      // Bei einer Messdienstabrechnung, die vor dem 2026-10-02 gelesen wurde,
      // steht der Messdienst nur im geprueften Paket und nicht in der Zeile
      // (Issue #586). Seither schreibt das Lesen ihn auch dorthin.
      lieferant: (b.lieferant as string | null) ?? messdienstAus(e?.vorschlag),
      rechnungsnummer: (b.rechnungsnummer as string | null) ?? null,
      rechnungsdatum: (b.rechnungsdatum as string | null) ?? null,
      zahlungsdatum: (b.zahlungsdatum as string | null) ?? null,
      bezahlt_im_monat: zahlungsangabe.bezahltImMonat,
      bezahlt_im_jahr: (b.bezahlt_im_jahr as number | null) ?? null,
      // Nach der einen Regel (lib/abfluss.ts), mit dem Objekt oder dem vorbelegten.
      abflussjahr: abflussjahr(zahlungsangabe, beginn ?? KALENDERJAHR),
      zahlungsfrage: zahlungsfrage(zahlungsangabe, beginn, objektDerRegel, gefragt, laufenderMonat),
      bruttobetrag_cent: b.bruttobetrag_cent === null ? null : Number(b.bruttobetrag_cent),
      nettobetrag_cent: b.nettobetrag_cent === null ? null : Number(b.nettobetrag_cent),
      ocr_konfidenz: b.ocr_konfidenz === null ? null : Number(b.ocr_konfidenz),
      vom_nutzer_geprueft: Boolean(b.vom_nutzer_geprueft),
      frueherer_vertrag: Boolean(b.frueherer_vertrag),
      // ADR 0352: nach dem Lesen einem anderen Objekt zugeordnet als dem, mit
      // dem es hochgeladen wurde; das ist das alte, fuer Hinweis und Weg zurueck.
      objekt_umgehaengt_von: (b.objekt_vorbelegt_id ?? null) !== null && b.objekt_vorbelegt_id !== b.objekt_id
        ? String(b.objekt_vorbelegt_id) : null,
      // ADR 0480, Punkt 6: beim Mietverhaeltnis abgelegt.
      mietverhaeltnis_id: (b.mietverhaeltnis_id as string | null | undefined) ?? null,
      // ADR 0206: ohne Pruefbildschirm uebernommen, und ob das noch aussteht.
      automatisch_uebernommen_am: (b.automatisch_uebernommen_am as string | null) ?? null,
      uebernahme: uebernahmezustand(
        Boolean(b.vom_nutzer_geprueft), (b.automatisch_uebernommen_am as string | null) ?? null,
      ),
      abgeloest_durch_jahr: abgeloest.get(id) ?? null,
      // ADR 0391: nur an einer eigenen Abrechnung.
      ...(geltend === 'eigene_abrechnung' ? {
        erkanntes_objekt_id: erkanntDerAbrechnung(b, e?.vorschlag ?? null),
        abrechnung_im_archiv: imArchiv(b.hinweis_antworten),
      } : {}),
      ...(b.teil_von === null ? {
        grenzfragen_offen: offeneGrenzfragen(b.hinweis_antworten, (x) => kopfJeBlatt.get(x)).length,
      } : {}),
      notiz: (b.notiz as string | null) ?? null,
      entwurf_geaendert_am: (b.entwurf_geaendert_am as string | null) ?? null,
      erstellt_am: String(b.erstellt_am),
      status: liestNoch || vorDemZusammenfuegen ? 'abgelegt' : status(b as Parameters<typeof status>[0], e),
      vorschlag: e?.vorschlag ?? null,
      befunde: e?.befunde ?? null,
      verankerung: (e?.verankerung as Beleg['verankerung']) ?? null,
      // Nie der Text des Anbieters: der ist englisch und technisch (#310,
      // #782). Was am Beleg gescheitert ist, steht in `beleg_extraktion`;
      // hinaus geht nur, dass es gescheitert ist, mit dem Satz, den auch das
      // Lesen selbst zurueckgibt.
      lesefehler: e?.fehler && !liestNoch
        ? lesefehlerMeldung(0, warZeitueberschreitung(e.fehler), istSeitengrenze(e.fehler), warAusfall(e.fehler)) : null,
      // Nur ein Zeitpunkt, der noch kommt: einer in der Vergangenheit hiesse,
      // die Reihe ist stehen geblieben (Durchsicht vom 2026-10-09).
      naechster_versuch: liestNoch && lesen.naechster_versuch !== null && Date.parse(lesen.naechster_versuch) > jetzt
        ? lesen.naechster_versuch : null,
      // Ob der Server das Blatt in diesem Augenblick liest, statt auf den
      // naechsten Versuch zu warten (#1057: die Leiste zeigte waehrend eines
      // Versuchs die alte Uhrzeit).
      liest_gerade: vorDemZusammenfuegen || (lesen.zustand === 'wird_gelesen'
        && (lesen.naechster_versuch === null || Date.parse(lesen.naechster_versuch) <= jetzt)),
      // Der Objektvorschlag haengt am Bestand der Objekte, und der aendert
      // sich. Deshalb wird er bei jedem Laden neu gerechnet und nicht aus der
      // Lesung genommen, nur fuer ein ungeprueftes Dokument ohne Objekt und nur,
      // wenn es sicher erkannt ist (Issue #794). Dazu, ob und wozu es passt,
      // und die Anschrift, die es nennt.
      vorschlag_objekt: objektfragen.get(id)?.vorschlag_objekt ?? null,
      ...(objektfragen.has(id) ? ohneVorschlag(objektfragen.get(id)!) : {}),
      positionen: jeBeleg.get(id) ?? [],
      ...(lohnJeBeleg.has(id) ? { lohnkosten_messdienst: lohnJeBeleg.get(id)! } : {}),
      ...zeilensummen(jeBeleg.get(id) ?? [], b.bruttobetrag_cent === null ? null : Number(b.bruttobetrag_cent)),
      kostenbeleg,
      // ADR 0492, Punkt 10 (#1403): dieselbe Regel wie beim Bestaetigen.
      aufstellung: aufstellungDerLesung(e?.vorschlag ?? null),
      teil_von: null,
      seite: b.seite === null || b.seite === undefined ? null : Number(b.seite),
      seitenzahl: b.seitenzahl === null || b.seitenzahl === undefined ? null : Number(b.seitenzahl),
      seiten_erwartet: b.seiten_erwartet === null || b.seiten_erwartet === undefined
        ? null : Number(b.seiten_erwartet),
      seiten: folgeseiten.get(id) ?? [],
      dieselbe_datei: dieselbeDatei(id),
      doppelverdacht: doppelverdacht.get(id) ?? null,
      kassenzeichen: geltend === 'gebuehrenbescheid' ? kassenzeichenAus(e?.vorschlag) : null,
      aufteilung_grund_verbrauch: aufteilungAusLesung(
        e?.vorschlag ?? null, gelesenJeLesung.get(String(e?.id)) ?? null,
      ),
      im_messdienst: imMessdienst.get(id) ?? [],
    };
  });

  return { ok: true, belege: gebaut };
}

// --- Zuordnen ----------------------------------------------------------------

/**
 * Einen Beleg einem Haus zuordnen oder umhaengen.
 *
 * Die Datei zieht mit. Der Pfad traegt das Objekt, und die Storage-Regel
 * prueft nur den ersten Abschnitt — die Datei koennte also liegenbleiben, wo
 * sie ist. Sie zieht trotzdem, weil sonst der Pfad das eine sagt und die
 * Spalte das andere, und beim naechsten Lesen niemand weiss, welchem zu
 * glauben ist.
 *
 * Ein bestaetigter Beleg wird nicht umgehaengt: an ihm haengen
 * Kostenpositionen mit `objekt_id`, und die Abrechnung des alten Hauses hat
 * ihn vielleicht schon gesehen. Erst die Bestaetigung zuruecknehmen.
 */
/**
 * Ob das beim Lesen vorgeschlagene Objekt genommen wurde. ADR 0265.
 *
 * Fuer Belege, die aus dem Eingang einem Objekt zugeordnet werden -- in der
 * Liste oder beim Bestaetigen. Beim Mietvertrag haelt die Uebernahme dasselbe
 * selbst fest (ADR 0213). Verglichen wird mit dem Vorschlag, der beim Lesen
 * gezeigt wurde, nicht mit einem neu berechneten: der Bestand kann sich
 * seither geaendert haben, und gemessen werden soll, was der Vermieter sah.
 * Ohne Lesung mit Vorschlag gibt es nichts zu vergleichen.
 *
 * `vorbelegt` sagt die Seite (Migration 0103, Issue #794): stand das Objekt
 * schon im Feld, ist `bestaetigt` nur „vorbelegt und belassen“, nicht
 * „gesehen und genommen“. Null: nicht gemeldet.
 *
 * Die Messung ist die Nebensache: sie wirft nie und kippt die Zuordnung nicht.
 */
export async function halteObjektwahlFest(
  angemeldet: Angemeldet,
  belegId: string,
  objektId: string,
  vorbelegt: boolean | null = null,
): Promise<void> {
  try {
    const { client } = angemeldet;
    const lesung = await client.from('beleg_extraktion').select('objektvorschlag')
      .eq('beleg_id', belegId).not('objektvorschlag', 'is', null)
      .order('erstellt_am', { ascending: false }).limit(1);
    if (lesung.error) throw new Error(lesung.error.message);
    const ov = (lesung.data?.[0]?.objektvorschlag ?? null) as {
      vorschlag: { objekt_id: string; grund?: string } | null;
      passende: { id: string; name: string }[];
    } | null;
    if (ov === null) return;

    const ids = [objektId, ...(ov.vorschlag ? [ov.vorschlag.objekt_id] : [])];
    const objekte = await client.from('objekt').select('id, strasse, hausnummer, plz, ort').in('id', ids);
    if (objekte.error) throw new Error(objekte.error.message);
    const zeile = (id: string | null) => {
      const o = (objekte.data ?? []).find((x) => x.id === id);
      return o ? anschriftzeile(o) : null;
    };
    const mehrere = ov.passende.length > 1 ? `mehrere passten: ${ov.passende.map((p) => p.name).join('; ')}` : null;
    await halteZuordnungFest(angemeldet, belegId, [{
      art: 'haus',
      gelesen: null,
      vorgeschlagen: zeile(ov.vorschlag?.objekt_id ?? null),
      gewaehlt: zeile(objektId),
      eingegeben: null,
      ausgang: ausgang(ov.vorschlag?.objekt_id ?? null, objektId),
      fehler_name: null,
      endung_gelesen: null,
      endung_gesetzt: null,
      grund: ov.vorschlag?.grund ?? mehrere,
      // Nur, was gemeldet ist: ohne Meldung bleibt die Spalte bei ihrer
      // Vorgabe (null), und die Zeile entsteht auch dort, wo Migration 0103
      // noch nicht eingespielt ist.
      ...(vorbelegt === null ? {} : { vorbelegt }),
    }]);
  } catch (f) {
    console.error(`Objektwahl festhalten: ${f instanceof Error ? f.message : String(f)}`);
  }
}

export async function ordneBelegZu(
  angemeldet: Angemeldet,
  belegId: string,
  objektId: string,
  /** Ob das Objekt beim Oeffnen schon im Feld stand; nur fuer die Messung (Migration 0103). */
  vorbelegt: boolean | null = null,
): Promise<Zuordnungsantwort> {
  const { client } = angemeldet;

  const beleg = await client.from('beleg')
    .select('id, objekt_id, datei_pfad, vom_nutzer_geprueft').eq('id', belegId).maybeSingle();
  if (beleg.error) return fehler('serverfehler', `Beleg lesen: ${beleg.error.message}`);
  if (!beleg.data) return absage('beleg_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'dokument' });
  if (beleg.data.vom_nutzer_geprueft) {
    return absage('bereits_bestaetigt', 'erst_bestaetigung_zuruecknehmen', { schritt: 'zuordnen' });
  }

  const objekt = await pruefeObjekt(angemeldet, objektId);
  if (objekt !== null) return objekt;

  const gesetzt = await setzeObjekt(angemeldet, belegId, beleg.data.datei_pfad as string | null, objektId);
  if (gesetzt !== null) return gesetzt;
  if (beleg.data.objekt_id === null) await halteObjektwahlFest(angemeldet, belegId, objektId, vorbelegt);

  const alle = await listeBelege(angemeldet);
  if (!alle.ok) return alle;
  const gefunden = alle.belege.find((b) => b.id === belegId);
  if (!gefunden) return absage('beleg_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'dokument' });
  return { ok: true, beleg: gefunden };
}

/**
 * Ob es das Objekt gibt und es dem Nutzer gehoert. Null heisst ja.
 *
 * Unter den Zugriffsregeln des Nutzers: ein fremdes Objekt ist von einem
 * nicht vorhandenen nicht zu unterscheiden. Auch fuer das Bestaetigen, das
 * seit dem 2026-10-02 ein Objekt mitnehmen kann (Issue #578).
 */
export async function pruefeObjekt(angemeldet: Angemeldet, objektId: string): Promise<Fehler | null> {
  const objekt = await angemeldet.client.from('objekt').select('id').eq('id', objektId).maybeSingle();
  if (objekt.error) return fehler('serverfehler', `Objekt lesen: ${objekt.error.message}`);
  if (!objekt.data) return absage('objekt_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'objekt' }, 'objekt_id');
  return null;
}

/**
 * Setzt das Objekt eines Belegs und zieht seine Datei mit. Null heisst
 * gelungen. Geprueft wird hier nichts: das Objekt muss `pruefeObjekt`
 * bestanden haben, und der Beleg darf nicht bestaetigt sein -- ausser es ist
 * eine uebernommene eigene Abrechnung, an der keine Kostenposition haengt
 * (ADR 0263, `setzeObjektDesDokuments`).
 *
 * Eine Stelle fuer `ordneBelegZu`, fuer das Bestaetigen mit Objekt
 * (Issue #578) und fuer das Berichtigen des Hauses einer eigenen Abrechnung:
 * zwei Fassungen desselben Umzugs liefen auseinander, und die zweite haette
 * vergessen, die Datei mitzunehmen.
 */
export async function setzeObjekt(
  angemeldet: Angemeldet,
  belegId: string,
  alt: string | null,
  /** Null: ohne Objekt, die Datei geht in den Eingang wie beim Hochladen (ADR 0391). */
  objektId: string | null,
): Promise<Fehler | null> {
  const { client, benutzerId } = angemeldet;
  let neu = alt;
  if (alt) {
    const endung = alt.includes('.') ? alt.slice(alt.lastIndexOf('.') + 1) : '';
    neu = `${benutzerId}/${objektId ?? 'eingang'}/${belegId}${endung ? `.${endung}` : ''}`;
    if (neu !== alt) {
      const verschoben = await client.storage.from(BUCKET).move(alt, neu);
      if (verschoben.error) {
        return mitUrsache(
          absage('ablage_gescheitert', 'zuordnung_nicht_geaendert', {}),
          `Datei verschieben: ${verschoben.error.message}`,
        );
      }
    }
  }

  const gesetzt = await client.from('beleg')
    .update({ objekt_id: objektId, datei_pfad: neu }).eq('id', belegId);
  if (gesetzt.error) {
    // Die Datei liegt schon am neuen Ort. Zurueckschieben, damit Pfad und
    // Spalte nicht auseinanderfallen.
    if (neu && alt && neu !== alt) await client.storage.from(BUCKET).move(neu, alt);
    return fehler('serverfehler', `Zuordnung setzen: ${gesetzt.error.message}`);
  }
  return null;
}

/**
 * Setzt das Objekt eines ganzen Dokuments: den Kopf und jede angehaengte
 * Seite (ADR 0088), jede mit ihrer Datei, ueber `setzeObjekt`. Null heisst
 * gelungen. ADR 0263, Punkt 3: Pfad und Spalte sagen danach fuer jede Seite
 * dasselbe.
 *
 * **Fuer die uebernommene eigene Abrechnung**, deren Haus berichtigt wird.
 * Anders als `ordneBelegZu` nimmt es einen bestaetigten Kopf: aus einer
 * eigenen Abrechnung entsteht nie eine Kostenposition (ADR 0040, ADR 0098),
 * also haengt am alten Haus nichts, was mit der Spalte stehen muesste. Was
 * dort aus dem Blatt bestaetigt war, die Umlagepraxis, raeumt der Aufrufer
 * ab (`berichtigeAbrechnung`). Das Objekt muss `pruefeObjekt` bestanden haben.
 *
 * Die Seiten zuerst, der Kopf zuletzt. Scheitert eine Seite, steht der Kopf
 * noch beim alten Haus, und die Abrechnung, die der Aufrufer erst danach
 * umschreibt, auch: ein zweiter Versuch findet denselben Wechsel wieder und
 * zieht nach, was fehlt. Eine Seite, die schon umgezogen ist, bleibt beim
 * zweiten Mal, wo sie ist (`setzeObjekt` verschiebt nur, wenn sich der Pfad
 * aendert).
 *
 * Seit ADR 0391 auch ohne Objekt (`null`): eine eigene Abrechnung, die zu
 * keinem Objekt gehoert, geht mit allen Seiten zurueck in den Eingang.
 */
export async function setzeObjektDesDokuments(
  angemeldet: Angemeldet,
  kopfId: string,
  objektId: string | null,
): Promise<Fehler | null> {
  const { client } = angemeldet;
  const seiten = await client.from('beleg').select('id, datei_pfad').eq('teil_von', kopfId);
  if (seiten.error) return fehler('serverfehler', `Seiten lesen: ${seiten.error.message}`);
  const kopf = await client.from('beleg').select('id, datei_pfad').eq('id', kopfId).maybeSingle();
  if (kopf.error) return fehler('serverfehler', `Beleg lesen: ${kopf.error.message}`);
  if (!kopf.data) return absage('beleg_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'dokument' });

  for (const blatt of [...(seiten.data ?? []), kopf.data] as { id: string; datei_pfad: string | null }[]) {
    const gesetzt = await setzeObjekt(angemeldet, blatt.id, blatt.datei_pfad ?? null, objektId);
    if (gesetzt !== null) return gesetzt;
  }
  return null;
}

// --- Entfernen und Aufteilen -------------------------------------------------
//
// Ein Dokument aus mehreren Dateien haengt ueber `teil_von` an seinem Kopf
// (ADR 0088). Bis zum 2026-09-29 nahm das Entfernen des Kopfes alles mit, was
// daran hing — ueber die Kaskade aus Migration 0034, ohne Rueckfrage und ohne
// Vermerk, und die Dateien der angehaengten Blaetter blieben im Speicher liegen
// (Issue #462). An einem zu Unrecht angehaengten Blatt verschwand so ein
// fremder Vertrag.
//
// Seit ADR 0218 gilt: **Entfernen entfernt genau die eine Datei.** Was an ihr
// haengt, wird geloest und steht danach fuer sich. Wer ein Dokument aus
// mehreren Dateien zerlegen will, teilt es auf (`teileAuf`): je Datei
// entfernen, abspalten oder dranlassen.

/**
 * Wer einen Schritt am Dokument vermerkt. Uebergeben von der Route, die das
 * Protokoll schreibt (ADR 0068): der Vermerk steht, sobald der Schritt an
 * dieser einen Datei vollstaendig ist — auch wenn ein spaeterer scheitert.
 */
export type Dateivermerk = (belegId: string, kopfId: string) => Promise<void>;

const OHNE_VERMERK: Dateivermerk = async () => {};

/** Eine Datei eines Dokuments, wie Entfernen und Aufteilen sie lesen. */
type Dokumentdatei = { id: string; datei_pfad: string | null; vom_nutzer_geprueft: boolean };

/**
 * Macht aus einem angehaengten Blatt wieder ein eigenes Dokument.
 *
 * **Ungelesen**, solange es nicht bestaetigt ist. Ein angehaengtes Blatt wurde
 * mit dem Fragebogen seines Kopfes gelesen (ADR 0088) — eine Mieterhoehung an
 * einem Mietvertrag traegt eine Mietvertragslesung, in der fast alles leer
 * ist. Diese Lesung gehoert zu dem Dokument, fuer das sie gemacht wurde, und
 * nicht zu dem Blatt allein. Sie wird deshalb entfernt, und die Zeile steht
 * wieder wie nach dem Hochladen: keine Art, keine Kopffelder, keine Stelle in
 * einem Dokument. Beim naechsten Lesen wird das Blatt mit seinem eigenen
 * Fragebogen gelesen und neu beurteilt. Das kostet einen Modellaufruf, und es
 * ist der einzige Weg zu einer Lesung, die zu dem Blatt passt. ADR 0218.
 *
 * Ein **bestaetigtes** Blatt wird nur eigenstaendig: Lesungen, Art und Betraege
 * bleiben, wie sie bestaetigt wurden (Durchsicht zu ADR 0218, Punkt 2 — sonst
 * scheitert das Zuruecksetzen an Migration 0047, nachdem die Lesungen schon
 * weg sind).
 *
 * `vermerken` setzt `VON_HAND_GELOEST`: das Blatt wird nie wieder von selbst
 * mit einem anderen verbunden, in keiner Richtung. Nur beim Abspalten; ein
 * Blatt, das frei wird, weil sein Kopf geht, darf sich beim naechsten Lesen
 * wieder anschliessen — nur nicht an einen abgespaltenen Kopf.
 *
 * Erst die Lesung, dann die Zeile. Andersherum stuende nach einem Fehler ein
 * eigenes Dokument mit fremder Lesung da, das niemand mehr als angehaengt
 * erkennt — so aber bleibt es angehaengt, und ein zweiter Versuch findet es.
 * Die Datei und ihre Anzeigefassungen bleiben, wo sie sind.
 */
async function macheEigenstaendig(
  client: Datenbankclient,
  datei: Dokumentdatei,
  vermerken: boolean,
): Promise<Fehler | null> {
  const vermerk = vermerken ? VON_HAND_GELOEST : null;
  if (datei.vom_nutzer_geprueft) {
    const zeile = await client.from('beleg').update({
      teil_von: null, seite: 1, seitenzahl: 1, seiten_erwartet: null, anschluss_grund: vermerk,
    }).eq('id', datei.id);
    return zeile.error
      ? fehler('serverfehler', `Bestätigtes Dokument lösen: ${zeile.error.message}`)
      : null;
  }

  const lesung = await client.from('beleg_extraktion').delete().eq('beleg_id', datei.id);
  if (lesung.error) {
    return fehler('serverfehler', `Lesung des angehängten Dokuments entfernen: ${lesung.error.message}`);
  }
  const zeile = await client.from('beleg').update({
    teil_von: null,
    seite: null,
    anschluss_grund: vermerk,
    seitenzahl: null,
    seiten_erwartet: null,
    dokumentart: null,
    lieferant: null,
    rechnungsnummer: null,
    rechnungsdatum: null,
    bruttobetrag_cent: null,
    nettobetrag_cent: null,
    ocr_konfidenz: null,
    erfassungsquelle: 'ocr',
  }).eq('id', datei.id);
  if (zeile.error) {
    return fehler('serverfehler', `Angehängtes Dokument lösen: ${zeile.error.message}`);
  }
  return null;
}

/**
 * Entfernt eine Datei ganz: ihre Zeile, mit der Zeile ihre Lesungen, und dann
 * ihre Datei im Speicher und ihre Anzeigefassungen.
 *
 * **Erst die Zeile, dann die Dateien.** Scheitert die Zeile, ist nichts
 * verloren: das Dokument steht, wie es stand, mit Datei und Lesung. Scheitert
 * danach das Loeschen der Dateien, bleibt hoechstens eine verwaiste Datei, und
 * ihr Pfad steht im Protokoll des Servers. Andersherum — so bis zum 2026-09-29
 * — blieb nach einem Fehler an der Zeile ein Dokument mit Lesung und ohne
 * Datei, das sich weder anzeigen noch lesen liess (zweite Durchsicht zu
 * ADR 0218, Punkt 3). Beim Ablegen gilt die umgekehrte Reihenfolge (ADR 0051):
 * dort ist die Datei das Wertvolle, hier die Stimmigkeit.
 *
 * **Die Dateien nach der Antwort** (ADR 0330, Punkt 7). Hier geht nur die
 * Zeile; das Aufraeumen kommt unter `aufraeumen` dazu und laeuft, wenn der
 * Aufrufer es sagt. Bis zum 2026-10-09 wartete die Antwort darauf, und das
 * Entfernen dauerte 3,4 Sekunden (#921).
 *
 * Was an der Zeile haengt, muss vorher geloest sein — sonst naehme die Kaskade
 * aus Migration 0034 es mit.
 */
async function entferneDatei(
  angemeldet: Angemeldet,
  datei: Dokumentdatei,
  aufraeumen: Array<() => Promise<void>>,
): Promise<Fehler | null> {
  const geloescht = await angemeldet.client.from('beleg').delete().eq('id', datei.id);
  if (geloescht.error) return fehler('serverfehler', `Beleg loeschen: ${geloescht.error.message}`);
  aufraeumen.push(() => raeumeDateiAuf(angemeldet, datei));
  return null;
}

/**
 * Was nach dem Entfernen einer Zeile an Dateien bleibt: die Datei selbst geht
 * beiseite (ADR 0265), die Anzeigefassungen gehen (ADR 0187), sie lassen sich
 * aus ihr neu bilden.
 *
 * Wieviele Anzeigefassungen es sind, steht nirgends - ein PDF hat so viele wie
 * Seiten -, deshalb wird der Ordner gefragt statt gezaehlt. Was dabei
 * mitgeht: die einzelne `.jpg` aus der Zeit vor ADR 0187, denn die Suche geht
 * ueber die Belegkennung und nicht ueber die Endung.
 *
 * **Ist die Zeile schon wieder da, bleibt alles liegen.** Wer innerhalb einer
 * Sekunde zurueckholt, kann vor diesem Aufraeumen sein (ADR 0330). Fragt die
 * Datenbank nicht zurueck, bleibt auch alles liegen: eine Datei zu viel ist
 * besser als eine zu wenig.
 */
async function raeumeDateiAuf(angemeldet: Angemeldet, datei: Dokumentdatei): Promise<void> {
  const { client, benutzerId } = angemeldet;
  const noch = await client.from('beleg').select('id').eq('id', datei.id).maybeSingle();
  if (noch.error || noch.data) return;

  const ordner = anzeigeordner(benutzerId);
  const gefunden = await client.storage.from(BUCKET).list(ordner, { search: datei.id, limit: 200 });
  const pfade = (gefunden.data ?? []).map((e) => `${ordner}/${e.name}`);
  if (datei.datei_pfad) {
    const beiseite = await legeBeiseite(client, benutzerId, [datei.datei_pfad]);
    // Zurueckgeholt, waehrend die Datei beiseiteging: dann gleich zurueck.
    // Das Zurueckholen fand sie da noch am alten Ort und hat sie liegen
    // gelassen (Durchsicht zu ADR 0330, Punkt 1).
    const wieder = await client.from('beleg').select('id').eq('id', datei.id).maybeSingle();
    if (wieder.error || wieder.data) {
      await holeZurueck(client, benutzerId, beiseite);
      return;
    }
  }
  const weg = pfade.length > 0 ? await client.storage.from(BUCKET).remove(pfade) : { error: null };
  if (weg.error || gefunden.error) {
    console.error(`Entfernen, Dateien blieben in der Ablage: ${JSON.stringify({
      beleg: datei.id,
      pfade,
      anzeigefassungen_gefunden: !gefunden.error,
      grund: weg.error?.message ?? gefunden.error?.message ?? null,
    })}`);
  }
}

/** Das gesammelte Aufraeumen als eine Nacharbeit, oder nichts, wenn es keines gibt. */
async function raeumeNachherAuf(nacharbeit: Nacharbeit, aufraeumen: Array<() => Promise<void>>): Promise<void> {
  if (aufraeumen.length === 0) return;
  await nacharbeit(async () => {
    for (const schritt of aufraeumen) await schritt();
  });
}

/**
 * Die Kopffelder einer Zeile aus ihrer eigenen Lesung, so wie `lieseBeleg` sie
 * beim Lesen gesetzt hat: Art, Lieferant, Nummer und Datum aus dem Gelesenen,
 * Betraege nur aus einer Rechnung, die Konfidenz aus der Gegenrechnung.
 */
function kopffelderAus(lesung: Record<string, unknown>): {
  dokumentart?: Dokumentart; lieferant: string | null; rechnungsnummer: string | null;
  rechnungsdatum: string | null; bruttobetrag_cent: number | null;
  nettobetrag_cent: number | null; ocr_konfidenz: number | null;
} {
  const gelesen = (lesung.gelesen ?? null) as Record<string, unknown> | null;
  const vorschlag = (lesung.vorschlag ?? null) as
    { form?: unknown; bruttobetragCent?: number | null; nettobetragCent?: number | null } | null;
  const text = (wert: unknown): string | null => (typeof wert === 'string' ? wert : null);
  const rechnung = vorschlag?.form === 'rechnung' ? vorschlag : null;
  const art = text(gelesen?.dokumentart);
  return {
    ...(istDokumentart(art) ? { dokumentart: art } : {}),
    lieferant: text(gelesen?.lieferant),
    rechnungsnummer: text(gelesen?.rechnungsnummer),
    rechnungsdatum: alsDatum(text(gelesen?.rechnungsdatum)),
    bruttobetrag_cent: rechnung?.bruttobetragCent ?? null,
    nettobetrag_cent: rechnung?.nettobetragCent ?? null,
    ocr_konfidenz: lesung.konfidenz === null || lesung.konfidenz === undefined
      ? null : Number(lesung.konfidenz),
  };
}

/**
 * Bestimmt einen Kopf neu, bevor Blaetter aus seinem Dokument gehen.
 *
 * `ohne` nennt die Blaetter, die gleich darauf entfernt oder abgespalten
 * werden. Der Kopf wird **zuerst** und einmal aus dem gebildet, was bleibt:
 * scheitert es, ist noch nichts entfernt oder geloest, und ein zweiter Versuch
 * findet alles wie vorher (Durchsicht zu ADR 0218, Punkt 6).
 *
 * - Die bleibenden Blaetter werden lueckenlos neu nummeriert (Punkt 9).
 * - Bleiben Blaetter, entsteht die vereinigte Lesung aus ihren Lesungen neu,
 *   mit dem Fragebogen, mit dem sie zuletzt gebildet wurde. Einen Modellaufruf
 *   braucht das nicht: sie wurden alle mit dem Fragebogen dieses Kopfes gelesen.
 * - Bleibt keines, fallen die vereinigten Lesungen weg, und die eigene Lesung
 *   des Kopfes gilt wieder — fuer die Liste und fuer die Kopffelder seiner
 *   Zeile, die das Vereinigen gesetzt hatte.
 *
 * Nur fuer einen Kopf, der nicht bestaetigt ist; das pruefen die Aufrufer,
 * bevor sie irgendetwas schreiben.
 */
export async function bestimmeKopfNeu(
  client: Datenbankclient,
  benutzerId: string,
  kopfId: string,
  ohne: ReadonlySet<string>,
): Promise<Fehler | null> {
  const nummeriert = await nummeriereNeu(client, kopfId, ohne);
  if (nummeriert !== null) return fehler('serverfehler', nummeriert);

  const teile = await client.from('beleg').select('id').eq('teil_von', kopfId);
  if (teile.error) return fehler('serverfehler', `Angehängte Dokumente lesen: ${teile.error.message}`);
  const bleibend = teile.data.filter((t) => !ohne.has(String(t.id))).length;

  const lesungen = await client.from('beleg_extraktion')
    .select('id, herkunft, gelesen, vorschlag, konfidenz, erstellt_am')
    .eq('beleg_id', kopfId)
    .order('erstellt_am', { ascending: false });
  if (lesungen.error) {
    return fehler('serverfehler', `Lesungen des Kopfes nachschlagen: ${lesungen.error.message}`);
  }
  const vereinigt = lesungen.data.filter((e) => e.herkunft === 'zusammengefuehrt');

  if (bleibend > 0) {
    const form = (vereinigt[0]?.vorschlag as { form?: unknown } | null | undefined)?.form;
    const bogen = typeof form === 'string' && form !== 'einordnung' && form in SCHEMATA
      ? form as Lesebogen : null;
    if (bogen !== null) {
      const neu = await bildeKopfNeu(client, benutzerId, kopfId, bogen, ohne);
      return neu.ok ? null : neu;
    }
    const gezaehlt = await client.from('beleg').update({ seitenzahl: bleibend + 1 }).eq('id', kopfId);
    return gezaehlt.error ? fehler('serverfehler', `Kopf fortschreiben: ${gezaehlt.error.message}`) : null;
  }

  return stelleEigeneLesungHer(client, kopfId);
}

/**
 * Ein Kopf, an dem nichts mehr haengt, gilt wieder mit seiner eigenen Lesung:
 * die vereinigten Lesungen fallen weg, und die Kopffelder seiner Zeile, die das
 * Vereinigen gesetzt hatte, kommen aus der eigenen. Aus `bestimmeKopfNeu`
 * herausgezogen am 2026-10-05, weil das Zusammenfuegen dasselbe braucht
 * (ADR 0278).
 */
export async function stelleEigeneLesungHer(client: Datenbankclient, kopfId: string): Promise<Fehler | null> {
  const lesungen = await client.from('beleg_extraktion')
    .select('id, herkunft, gelesen, vorschlag, konfidenz, erstellt_am')
    .eq('beleg_id', kopfId)
    .order('erstellt_am', { ascending: false });
  if (lesungen.error) {
    return fehler('serverfehler', `Lesungen des Kopfes nachschlagen: ${lesungen.error.message}`);
  }
  if (lesungen.data.some((e) => e.herkunft === 'zusammengefuehrt')) {
    const weg = await client.from('beleg_extraktion').delete()
      .eq('beleg_id', kopfId).eq('herkunft', 'zusammengefuehrt');
    if (weg.error) return fehler('serverfehler', `Vereinigte Lesung entfernen: ${weg.error.message}`);
  }
  const eigene = lesungen.data.find((e) => e.herkunft !== 'zusammengefuehrt');
  // Traegt der Kopf eine bestaetigte Art, bleibt die gelesene stehen: seine
  // eigene Lesung ist dann mit dem Fragebogen der bestaetigten entstanden, und
  // deren Gegenprobe ist keine Einordnung (ADR 0234).
  const kopfzeile = await client.from('beleg').select('bestaetigte_art').eq('id', kopfId).maybeSingle();
  if (kopfzeile.error) return fehler('serverfehler', `Kopf nachschlagen: ${kopfzeile.error.message}`);
  const bestaetigt = artAus((kopfzeile.data as { bestaetigte_art?: unknown } | null)?.bestaetigte_art) !== null;
  const felder = eigene ? kopffelderAus(eigene as Record<string, unknown>) : {};
  if (bestaetigt) delete (felder as { dokumentart?: unknown }).dokumentart;
  const gesetzt = await client.from('beleg').update({
    ...felder,
    seitenzahl: 1,
  }).eq('id', kopfId);
  return gesetzt.error ? fehler('serverfehler', `Kopf fortschreiben: ${gesetzt.error.message}`) : null;
}

/**
 * Die Antwort des Aufteilens, und die einer Absage — vor dem ersten Schreiben
 * ein `Fehler`, danach eine `AufteilungAbgebrochen`, die sagt, was schon
 * geschehen ist.
 */
export type Aufteilantwort = BelegAufgeteilt | AufteilungAbgebrochen | Fehler;

/** Wer welchen Schritt des Aufteilens vermerkt. Siehe `Dateivermerk`. */
export type Aufteilvermerke = {
  entfernt: Dateivermerk;
  abgespalten: Dateivermerk;
  geloest: Dateivermerk;
};

/** Eine Liste von Kennungen aus dem Rumpf, oder die Absage dazu. */
function kennungen(rumpf: Record<string, unknown>, feld: 'entfernen' | 'abspalten'): string[] | Fehler {
  const roh = rumpf[feld];
  if (roh === undefined || roh === null) return [];
  if (!Array.isArray(roh) || roh.some((k) => typeof k !== 'string' || k.trim() === '')) {
    return absage('rumpf_ungueltig', 'anfrage_ungeformt', {}, feld);
  }
  return roh as string[];
}

/**
 * Ein Dokument aus mehreren Dateien aufteilen. Festlegung von Lasse vom
 * 2026-09-29, ADR 0218.
 *
 * Aufgerufen am Kopf, mit den Dateien des Dokuments, die **entfernt** werden
 * sollen, und denen, die als eigenes Dokument **abgespalten** werden. Kopf und
 * angehaengte Blaetter sind erlaubt. Was nicht genannt ist, bleibt.
 *
 * - Entfernen ist dasselbe wie `entferneBeleg` fuer diese eine Datei.
 * - Abspalten macht die Datei eigenstaendig und ungelesen, mit dem Vermerk
 *   `VON_HAND_GELOEST`: sie wird mit ihrem eigenen Fragebogen neu gelesen und
 *   nie wieder von selbst mit einem anderen verbunden, in keiner Richtung.
 * - Bleibt der Kopf, bleiben die uebrigen Blaetter an ihm. Er wird zuerst und
 *   einmal neu bestimmt — neu nummeriert, die vereinigte Lesung aus den
 *   bleibenden Lesungen neu gebildet —, dann gehen die genannten Blaetter.
 * - Geht der Kopf, gehen zuerst die genannten Blaetter, dann werden die
 *   uebrigen geloest, ohne Vermerk und ungelesen, damit sie sich beim Lesen
 *   wieder richtig zusammenfinden; zuletzt geht der Kopf.
 *
 * Die Antwort nennt, was entfernt, abgespalten und geloest wurde, und unter
 * `neu_zu_lesen` jede Datei, die jetzt ein Kopf ohne Lesung ist: die
 * Oberflaeche stoesst das Lesen fuer sie sofort an.
 *
 * Abgewiesen wird, bevor irgendetwas geschrieben ist: ein leerer Rumpf, eine
 * Kennung doppelt oder fremd, ein bestaetigter Kopf und eine bestaetigte Datei
 * unter `entfernen` — was geprueft ist, aendert sich nicht still (AGENTS.md,
 * Regel 8). **Abspalten darf man eine bestaetigte Datei**: sie wird nur
 * eigenstaendig und behaelt Lesungen, Art und Betraege. So kommt der
 * Altbestand auseinander, in dem ein bestaetigter Kopf noch zum Teil eines
 * anderen Dokuments werden konnte (zweite Durchsicht zu ADR 0218, Punkt 4).
 *
 * Scheitert ein Schritt mittendrin, bleibt geschehen, was geschehen ist: die
 * Absage nennt es unter `erledigt`, und jede Datei hat ihren Vermerk im
 * Protokoll, sobald ihr Schritt vollstaendig war.
 *
 * Was entfernt wurde, laesst sich eine Viertelstunde lang zurueckholen, auch
 * nach einem Abbruch (ADR 0330); `wiederherstellen` nennt die Kennung.
 */
export async function teileAuf(
  angemeldet: Angemeldet,
  kopfId: string,
  rumpf: Record<string, unknown>,
  vermerke: Partial<Aufteilvermerke> = {},
  nacharbeit: Nacharbeit = SOFORT,
): Promise<Aufteilantwort> {
  const { client, benutzerId } = angemeldet;

  const entfernen = kennungen(rumpf, 'entfernen');
  if (!Array.isArray(entfernen)) return entfernen;
  const abspalten = kennungen(rumpf, 'abspalten');
  if (!Array.isArray(abspalten)) return abspalten;
  const genannt = [...entfernen, ...abspalten];
  if (genannt.length === 0) {
    return absage('rumpf_ungueltig', 'anfrage_ungeformt', {});
  }
  if (new Set(genannt).size !== genannt.length) {
    return absage('rumpf_ungueltig', 'anfrage_ungeformt', {});
  }

  const kopf = await client.from('beleg')
    .select('id, teil_von, datei_pfad, vom_nutzer_geprueft').eq('id', kopfId).maybeSingle();
  if (kopf.error) return fehler('serverfehler', `Beleg lesen: ${kopf.error.message}`);
  if (!kopf.data) return absage('beleg_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'dokument' });
  if (kopf.data.teil_von !== null) {
    return absage('zustand_unmoeglich', 'angehaengte_seite', {});
  }

  const teile = await client.from('beleg')
    .select('id, seite, datei_pfad, vom_nutzer_geprueft, original_dateiname').eq('teil_von', kopfId)
    .order('seite', { ascending: true });
  if (teile.error) return fehler('serverfehler', `Angehängte Dokumente lesen: ${teile.error.message}`);

  const kopfdatei: Dokumentdatei = {
    id: kopfId, datei_pfad: kopf.data.datei_pfad, vom_nutzer_geprueft: kopf.data.vom_nutzer_geprueft,
  };
  const teildateien: Dokumentdatei[] = teile.data.map((t) => ({
    id: String(t.id), datei_pfad: t.datei_pfad, vom_nutzer_geprueft: t.vom_nutzer_geprueft,
  }));
  const imDokument = new Set([kopfId, ...teildateien.map((t) => t.id)]);
  const fremd = genannt.find((k) => !imDokument.has(k));
  if (fremd !== undefined) {
    return absage('rumpf_ungueltig', 'anfrage_ungeformt', {});
  }
  if (kopfdatei.vom_nutzer_geprueft) {
    return absage('bereits_bestaetigt', 'erst_bestaetigung_zuruecknehmen', { schritt: 'aufteilen' });
  }
  const bestaetigt = teile.data.find((t) => t.vom_nutzer_geprueft && entfernen.includes(String(t.id)));
  if (bestaetigt !== undefined) {
    const name = bestaetigt.original_dateiname ? `Die Datei „${bestaetigt.original_dateiname}“` : 'Eine der Dateien';
    return fehler(
      'bereits_bestaetigt',
      `${name} ist bestätigt und wird nicht entfernt. Spalten Sie sie ab, oder nehmen Sie zuerst `
        + 'ihre Bestätigung zurück.',
    );
  }

  const antwort: BelegAufgeteilt = {
    ok: true, entfernt: [], abgespalten: [], geloest: [], neu_zu_lesen: [], wiederherstellen: null,
  };
  const vermerkt: Aufteilvermerke = {
    entfernt: OHNE_VERMERK, abgespalten: OHNE_VERMERK, geloest: OHNE_VERMERK, ...vermerke,
  };
  const aufraeumen: Array<() => Promise<void>> = [];

  /** Eine Absage, nachdem schon geschrieben wurde: mit dem, was bis dahin geschah. */
  const abgebrochen = (f: Fehler): AufteilungAbgebrochen => {
    const erledigt = {
      entfernt: [...antwort.entfernt], abgespalten: [...antwort.abgespalten],
      geloest: [...antwort.geloest], neu_zu_lesen: [...antwort.neu_zu_lesen],
      wiederherstellen: antwort.wiederherstellen,
    };
    return { ...f, meldung: `${f.meldung} Schon erledigt: ${JSON.stringify(erledigt)}`, erledigt };
  };

  /** Eine Datei entfernen oder abspalten, je nachdem, wo sie genannt ist. */
  const behandle = async (datei: Dokumentdatei): Promise<Fehler | null> => {
    if (entfernen.includes(datei.id)) {
      const weg = await entferneDatei(angemeldet, datei, aufraeumen);
      if (weg) return weg;
      antwort.entfernt.push(datei.id);
      await vermerkt.entfernt(datei.id, kopfId);
      return null;
    }
    const los = await macheEigenstaendig(client, datei, true);
    if (los) return los;
    antwort.abgespalten.push(datei.id);
    // Ein bestaetigtes Blatt behaelt seine Lesung und ist nicht neu zu lesen.
    if (!datei.vom_nutzer_geprueft) antwort.neu_zu_lesen.push(datei.id);
    await vermerkt.abgespalten(datei.id, kopfId);
    return null;
  };

  const weg = new Set(genannt);
  const ablauf = async (): Promise<Fehler | null> => {
    if (!weg.has(kopfId)) {
      const neu = await bestimmeKopfNeu(client, benutzerId, kopfId, weg);
      if (neu) return neu;
      for (const teil of teildateien.filter((t) => weg.has(t.id))) {
        const misslungen = await behandle(teil);
        if (misslungen) return misslungen;
      }
      return null;
    }

    for (const teil of teildateien) {
      if (weg.has(teil.id)) {
        const misslungen = await behandle(teil);
        if (misslungen) return misslungen;
        continue;
      }
      const los = await macheEigenstaendig(client, teil, false);
      if (los) return los;
      antwort.geloest.push(teil.id);
      if (!teil.vom_nutzer_geprueft) antwort.neu_zu_lesen.push(teil.id);
      await vermerkt.geloest(teil.id, kopfId);
    }
    return behandle(kopfdatei);
  };

  // Nur ein Aufteilen, das entfernt, laesst sich zurueckholen; ein reines
  // Abspalten ist kein Entfernen (ADR 0330, Punkt 1).
  const offen = entfernen.length > 0 ? await beginneEntfernung(angemeldet, kopfId) : null;
  if (offen !== null && 'ok' in offen) return offen;
  let misslungen: Fehler | null;
  try {
    misslungen = await ablauf();
  } finally {
    // Auch nach einer Ausnahme: ein offenes Fenster liesse sich nie
    // zurueckholen ("noch nicht abgeschlossen").
    if (offen !== null) antwort.wiederherstellen = await schliesseEntfernung(angemeldet, offen, antwort);
  }
  await raeumeNachherAuf(nacharbeit, aufraeumen);
  return misslungen ? abgebrochen(misslungen) : antwort;
}

/**
 * Einen Beleg entfernen — genau diese eine Datei.
 *
 * Nur solange er nicht bestaetigt ist. Ein bestaetigter Beleg traegt
 * Kostenpositionen, und die koennen in einem festgehaltenen Rechenstand
 * stehen; ihn zu loeschen wuerde die Grundlage unter einem Dokument wegziehen,
 * das der Mieter hat.
 *
 * **Was an ihm haengt, wird geloest und nicht mitgeloescht** (Issue #462,
 * ADR 0218, Festlegung von Lasse vom 2026-09-29: "Der Knopf entfernt alles,
 * was in dieser Datei ist."). Jedes angehaengte Blatt wird ein eigenes,
 * ungelesenes Dokument, behaelt seine Datei, bekommt einen Vermerk und darf
 * sich beim naechsten Lesen wieder anschliessen — etwa die Folgeseiten einer
 * Fotoserie untereinander. `geloest` in der Antwort nennt sie. Wer eine ganze
 * Fotoserie loswerden will, entfernt jedes Blatt.
 *
 * Haengt die Datei selbst an einem Kopf, wird der Kopf zuerst ohne sie neu
 * bestimmt (`bestimmeKopfNeu`); an einem bestaetigten Kopf wird nichts
 * entfernt.
 *
 * **Eine Viertelstunde lang laesst es sich zurueckholen** (ADR 0330). Das
 * Fenster in `entfernung` oeffnet nach dem Pruefen und schliesst nach dem
 * letzten Schreiben; die Antwort nennt unter `wiederherstellen` die Kennung.
 * Datei und Anzeigefassungen raeumt `nacharbeit` nach der Antwort auf.
 */
export async function entferneBeleg(
  angemeldet: Angemeldet,
  belegId: string,
  vermerkeLoesung: Dateivermerk = OHNE_VERMERK,
  nacharbeit: Nacharbeit = SOFORT,
): Promise<Entfernt> {
  const { client, benutzerId } = angemeldet;

  const beleg = await client.from('beleg')
    .select('id, datei_pfad, vom_nutzer_geprueft, teil_von').eq('id', belegId).maybeSingle();
  if (beleg.error) return fehler('serverfehler', `Beleg lesen: ${beleg.error.message}`);
  if (!beleg.data) return absage('beleg_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'dokument' });
  if (beleg.data.vom_nutzer_geprueft) {
    return absage('bereits_bestaetigt', 'erst_bestaetigung_zuruecknehmen', { schritt: 'entfernen' });
  }
  const datei: Dokumentdatei = {
    id: belegId, datei_pfad: beleg.data.datei_pfad, vom_nutzer_geprueft: false,
  };
  const aufraeumen: Array<() => Promise<void>> = [];

  // Alles, was entschieden werden muss, wird gelesen, bevor irgendetwas
  // geschrieben wird (Durchsicht zu ADR 0218, Punkt 2).
  const kopfId = beleg.data.teil_von;
  if (kopfId !== null) {
    const kopf = await client.from('beleg').select('id, vom_nutzer_geprueft').eq('id', kopfId).maybeSingle();
    if (kopf.error) return fehler('serverfehler', `Beleg lesen: ${kopf.error.message}`);
    if (kopf.data?.vom_nutzer_geprueft) {
      return fehler(
        'bereits_bestaetigt',
        'Das Dokument, zu dem diese Datei gehört, ist bestätigt. Nehmen Sie die '
          + 'Bestätigung zurück, bevor Sie etwas daraus entfernen.',
      );
    }
    const offen = await beginneEntfernung(angemeldet, kopfId);
    if ('ok' in offen) return offen;
    let weg: Fehler | null = fehler('serverfehler', 'Entfernen abgebrochen.');
    let wiederherstellen: Wiederherstellbar | null = null;
    try {
      const neu = await bestimmeKopfNeu(client, benutzerId, kopfId, new Set([belegId]));
      weg = neu ?? await entferneDatei(angemeldet, datei, aufraeumen);
    } finally {
      wiederherstellen = await schliesseEntfernung(angemeldet, offen, {
        entfernt: weg ? [] : [belegId], geloest: [], abgespalten: [],
      });
    }
    if (weg) return weg;
    await raeumeNachherAuf(nacharbeit, aufraeumen);
    return { ok: true, geloest: [], wiederherstellen };
  }

  // Das Fenster oeffnet, waehrend die angehaengten Blaetter gelesen werden:
  // beides braucht nur die Kennung, und das Lesen entscheidet nichts mehr.
  const [teile, offen] = await Promise.all([
    client.from('beleg').select('id, seite, datei_pfad, vom_nutzer_geprueft')
      .eq('teil_von', belegId).order('seite', { ascending: true }),
    beginneEntfernung(angemeldet, belegId),
  ]);
  if ('ok' in offen) return offen;
  const geloest: string[] = [];
  const schliesse = (entfernt: string[]) => schliesseEntfernung(angemeldet, offen, {
    entfernt, geloest, abgespalten: [],
  });
  if (teile.error) {
    await schliesse([]);
    return fehler('serverfehler', `Angehängte Dokumente lesen: ${teile.error.message}`);
  }

  // Zuerst loesen, was daran haengt. Scheitert eines, bricht das Entfernen ab,
  // bevor etwas geloescht ist; was schon geloest ist, bleibt es und ist
  // vermerkt, und ein zweiter Versuch findet nur noch den Rest.
  let weg: Fehler | null = fehler('serverfehler', 'Entfernen abgebrochen.');
  let geschlossen = false;
  let wiederherstellen: Wiederherstellbar | null = null;
  try {
    for (const teil of teile.data) {
      const teilId = String(teil.id);
      const misslungen = await macheEigenstaendig(client, {
        id: teilId, datei_pfad: teil.datei_pfad, vom_nutzer_geprueft: teil.vom_nutzer_geprueft,
      }, false);
      if (misslungen) {
        geschlossen = true;
        await schliesse([]);
        return misslungen;
      }
      geloest.push(teilId);
      await vermerkeLoesung(teilId, belegId);
    }
    weg = await entferneDatei(angemeldet, datei, aufraeumen);
  } finally {
    if (!geschlossen) wiederherstellen = await schliesse(weg ? [] : [belegId]);
  }
  if (weg) return weg;
  await raeumeNachherAuf(nacharbeit, aufraeumen);
  return { ok: true, geloest, wiederherstellen };
}

// --- Umbenennen. ADR 0277 --------------------------------------------------------

export type Umbenennantwort = BelegUmbenannt | Fehler;

/**
 * Gibt einem Dokument einen Namen von Hand oder setzt ihn zurueck. ADR 0277.
 *
 * Nur am Kopf: der Name gehoert dem Dokument. Gesetzt wird er am Kopf, und an
 * den angehaengten Blaettern desselben Dokuments wird er geleert — sonst
 * koennte dort ein aelterer Name aus der Zeit stehen, als eines von ihnen Kopf
 * war, und nach dem naechsten Kopfwechsel wieder gelten. Zurueckgesetzt wird
 * ueberall im Dokument. Erst die Blaetter, dann der Kopf: bricht es dazwischen
 * ab, gilt am Kopf noch der alte Name, und ein zweiter Aufruf findet alles,
 * wie es war.
 *
 * Auch an einem bestaetigten Dokument: der Name ist keine Angabe aus dem
 * Blatt (ADR 0277, Begruendung). Die Antwort traegt die drei Namensangaben,
 * wie die Liste sie bildet.
 */
export async function benenneVonHand(
  angemeldet: Angemeldet,
  belegId: string,
  rumpf: unknown,
): Promise<Umbenennantwort> {
  const { client } = angemeldet;
  // Ohne das Feld `name` ist es keine Eingabe, auch kein Zuruecksetzen: ein
  // kaputter Rumpf soll keinen Namen still loeschen.
  if (rumpf === null || typeof rumpf !== 'object' || !('name' in rumpf)) {
    return absage('rumpf_ungueltig', 'anfrage_ungeformt', {}, 'name');
  }
  const eingabe = nameVonHand((rumpf as { name?: unknown }).name);
  if (!eingabe.ok) return fehler('rumpf_ungueltig', eingabe.meldung, 'name');

  const zeile = await client.from('beleg').select('id, teil_von').eq('id', belegId).maybeSingle();
  if (zeile.error) return fehler('serverfehler', `Beleg nachschlagen: ${zeile.error.message}`);
  if (!zeile.data) return absage('beleg_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'dokument' });
  if (zeile.data.teil_von !== null) {
    return absage('zustand_unmoeglich', 'angehaengte_seite', {});
  }

  const teile = await client.from('beleg').update({ name_von_hand: null }).eq('teil_von', belegId);
  if (teile.error) return fehler('serverfehler', `Namen der angehängten Dateien leeren: ${teile.error.message}`);
  const kopf = await client.from('beleg').update({ name_von_hand: eingabe.name }).eq('id', belegId);
  if (kopf.error) return fehler('serverfehler', `Namen setzen: ${kopf.error.message}`);

  const liste = await listeBelege(angemeldet);
  if (!liste.ok) return liste;
  const beleg = liste.belege.find((b) => b.id === belegId);
  if (!beleg) return fehler('serverfehler', 'Das umbenannte Dokument steht nicht in der Liste.');
  return {
    ok: true,
    beleg_id: belegId,
    name: beleg.name,
    name_von_hand: beleg.name_von_hand === true,
    name_nach_regel: beleg.name_nach_regel ?? beleg.name,
  };
}
