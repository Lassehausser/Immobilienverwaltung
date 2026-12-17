#!/usr/bin/env node
// Messstrecke fuer die Belegextraktion. Haelt die Ausgabe des Modells gegen
// von Hand notierte Sollwerte und sagt, wie viele Felder gesessen haben.
//
// Warum es das gibt: die Anbieterwahl in ADR 0036 ist auf eine Messung
// gestuetzt, nicht auf eine Einschaetzung. Das folgt dem Muster von
// Referenzfall 1 aus docs/fachwissen/referenzfaelle.md: erst von Hand
// ausrechnen, dann die Maschine dagegenhalten. Ein Wert, der abweicht, ist ein
// Befund und keine Toleranz.
//
// Die Belege selbst und ihre Sollwerte liegen unter testdaten/messstrecke/ und
// sind nicht eingecheckt (.gitignore). Es sind echte Rechnungen aus dem eigenen
// Bestand. ADR 0016 Stufe A schliesst Vertraege ausdruecklich aus; hier laufen
// deshalb nur Rechnungen, keine Mietvertraege.
//
// Das Verfahren ist in docs/fachwissen/belege-messstrecke.md beschrieben, dort
// steht auch das Format der Sollwertdatei.
//
// Aufruf:  npm run messe:belege
//          npm run messe:belege -- --nur rechnung-03.jpg
//          npm run messe:belege -- --roh      (Antwort des Modells mit ausgeben)
//
// Zum blossen Ansehen, ohne Sollwerte und ohne Vergleich:
//          npm run messe:belege -- --lies <pfad zur datei>
//          npm run messe:belege -- --lies-alle <ordner>
//          npm run messe:belege -- --lies-alle <ordner> --erste 5
//
// Die vollstaendige Antwort des Anbieters landet immer unter <ordner>/_roh/.
// Sie kostet Geld; eine Ausgabe, die kostet, wird nicht weggeworfen.
// Das ist der erste Handgriff nach dem Eintragen des Schluessels: liest das
// Modell diesen Beleg ueberhaupt, und was sagt es, wenn nicht.

import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { basename, dirname, extname, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { Mistral } from '@mistralai/mistralai';
// Dieselbe Umwandlung, die auch die Erfassung benutzt. Node 24 liest die
// TypeScript-Datei direkt; sie hat deshalb keine Importe. Siehe ihren Kopf.
import { euroZuCent } from '../lib/geld-text.ts';
import { sortiere } from '../lib/beleg/sortierung.ts';
import { pruefe, pruefeMessdienst } from '../lib/beleg/pruefung.ts';
import { verarbeiteBeleg } from '../lib/beleg/verarbeitung.ts';
import { liesAusrichtung, drehungInGrad } from '../lib/beleg/ausrichtung.ts';
import { verankereBeleg, zusammenfassung } from '../lib/beleg/verankerung.ts';
import { SCHEMATA } from '../lib/beleg/schemata.ts';

const ORDNER = 'testdaten/messstrecke';
const SOLLWERTE = join(ORDNER, 'sollwerte.json');
// Die Fragebogen kommen seit dem 2026-09-11 aus lib/beleg/schemata.ts und
// nicht mehr aus den JSON-Dateien direkt. Der Unterschied: schemata.ts haengt
// die Synonyme aus lib/beleg/synonyme.json an die Feldbeschreibungen (ADR
// 0084). Laese dieses Skript die Dateien roh, misst es mit einem anderen
// Fragebogen, als das Produkt liest — genau der Fall, den ADR 0037 verbietet.
//
// Das zweite Ausgabeschema ist nur fuer das Abrechnungspaket eines Messdienstes:
// es traegt keinen Endbetrag, sondern Betraege je Nutzer, und passt deshalb in
// kein Rechnungsschema (ADR 0056). Das dritte ist nur fuer den Mietvertrag (ADR
// 0072), das vierte bestimmt nur die Art und liest keinen einzigen Wert (ADR
// 0073).
const SCHEMA = SCHEMATA.rechnung;
const MESSDIENST = SCHEMATA.messdienstabrechnung;
const MIETVERTRAG = SCHEMATA.mietvertrag;
const MIETANPASSUNG = SCHEMATA.mietanpassung;
const EINORDNUNG = SCHEMATA.einordnung;

/** Vom Namen, den die Weiche nennt, auf den Fragebogen. */
const FRAGEBOGEN = {
  einordnung: EINORDNUNG,
  rechnung: SCHEMA,
  messdienstabrechnung: MESSDIENST,
  mietvertrag: MIETVERTRAG,
  mietanpassung: MIETANPASSUNG,
};

// Festgenagelt, nicht 'mistral-ocr-latest'. Der Alias zeigt heute auf dieselbe
// Fassung, verschiebt sich aber still, sobald Mistral die naechste
// veroeffentlicht. ADR 0032: "Bei einem Verfahren, das ein Modell benutzt und
// dessen Version sich aendert, ist das keine Randbedingung, sondern der
// Normalfall." Eine Messung, deren Modell sich zwischen zwei Laeufen aendert,
// misst nichts. Wird die Fassung gewechselt, gehoert das mit Datum nach
// docs/fachwissen/belege-messstrecke.md.
const MODELL = 'mistral-ocr-4-1';

// Preisstand ADR 0036, in US-Cent je Seite. Nur fuer die Groessenordnung in der
// Ausgabe; die Abrechnung des Anbieters ist massgeblich.
const CENT_JE_SEITE_ANNOTIERT = 0.5;

// --- .env von Hand lesen, wie in vitest.config.ts ---------------------------
// Eine Bibliothek dafuer waere nach ADR 0005 freigabepflichtig.
function ladeEnv(datei) {
  if (!existsSync(datei)) return;
  for (const zeile of readFileSync(datei, 'utf8').split('\n')) {
    const treffer = zeile.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*)$/);
    if (!treffer) continue;
    const [, name, roh] = treffer;
    if (process.env[name] !== undefined) continue; // Umgebung schlaegt Datei
    process.env[name] = roh.trim().replace(/^["']|["']$/g, '');
  }
}
ladeEnv('.env');

// --- Vergleichshilfen --------------------------------------------------------

// Geldbetraege werden als Zeichenkette gelesen und ueber ganze Cent verglichen,
// mit euroZuCent aus lib/geld-text.ts. Bewusst nicht mit einer eigenen Fassung
// im Skript: eine schludrigere haette "89.90" als 8.990 Euro gelesen, still und
// um den Faktor hundert daneben. Genau dieser Fehler steht in tests/geld.test.ts
// als Anlass.

function gleich(feld, soll, ist) {
  if (soll === null || soll === undefined) return null; // nicht geprueft
  if (feld === 'betrag' || feld.endsWith('betrag')) {
    return euroZuCent(soll) !== null && euroZuCent(soll) === euroZuCent(ist);
  }
  if (ist === null || ist === undefined) return false;
  const norm = (s) => String(s).toLowerCase().replace(/\s+/g, ' ').trim();
  return norm(soll) === norm(ist);
}

// --- HEIC ---------------------------------------------------------------------
//
// Mistral nimmt PDF, PNG, JPEG, TIFF, BMP, GIF, WEBP und AVIF an. HEIC nicht,
// und genau das fotografiert ein iPhone standardmaessig.
//
// Hier umgewandelt mit sips, das macOS mitbringt: keine Abhaengigkeit, keine
// Freigabe. Das ist ausdruecklich eine Hilfe fuer die Messstrecke und nicht der
// Produktweg. Im Produkt wandelt der Browser vor dem Upload um, so steht es in
// ADR 0001; dafuer wird eine eigene Entscheidung faellig.
//
// Die Umwandlung legt eine Kopie daneben und laesst das Original liegen. Nach
// ADR 0032 ist der Beleg der Nachweis, und ein Nachweis wird nicht ueberschrieben.
//
// Sie richtet das Bild dabei auf. Warum, steht in lib/beleg/ausrichtung.ts.
function nachJpegWandeln(pfad) {
  const ziel = join(dirname(pfad), `${basename(pfad, extname(pfad))}.aufrecht.jpg`);
  if (existsSync(ziel)) return ziel;

  // Aufrichten, nicht nur umwandeln. Ein iPhone speichert ein Hochformatfoto
  // quer und legt die Drehung nur als EXIF-Angabe dazu. sips uebernimmt die
  // Angabe beim Umwandeln nicht, und der Leser sieht dann ein liegendes Blatt.
  //
  // Das ist bei den ersten 124 Belegen passiert: gelesen wurde quer, und die
  // Kaesten kamen im gespeicherten Rahmen zurueck, also um 90 Grad verdreht
  // gegenueber dem, was man auf dem Bildschirm sieht.
  //
  // Blind um 90 Grad zu drehen waere falsch, weil ein aufrecht gespeichertes
  // Bild dadurch schief wuerde. Gedreht wird deshalb um genau den Betrag, den
  // die EXIF-Angabe nennt.
  const grad = drehungInGrad(liesAusrichtung(readFileSync(pfad)));
  const schalter = ['-s', 'format', 'jpeg'];
  if (grad !== 0) schalter.push('-r', String(grad));

  const lauf = spawnSync('sips', [...schalter, pfad, '--out', ziel], { encoding: 'utf8' });
  if (lauf.error?.code === 'ENOENT') {
    throw new Error(
      'HEIC gefunden, aber sips ist nicht da. sips gehoert zu macOS; auf einem ' +
        'anderen System die Bilder vorher als JPEG exportieren.',
    );
  }
  if (lauf.status !== 0) {
    throw new Error(`sips konnte ${basename(pfad)} nicht umwandeln: ${(lauf.stderr || '').trim()}`);
  }
  return ziel;
}

const MIME = {
  // .xml fehlte bis zum 2026-09-05. Der Ordnerlauf hat XRechnungen damit nie
  // aufgenommen, obwohl der Leser sie beherrscht — im Musterkorpus liegen 154
  // davon. Siehe ADR 0050. alsDokument() braucht den Eintrag nicht, weil eine
  // XRechnung nie ans Modell geht; er steht hier fuer den Ordnerfilter.
  '.xml': 'application/xml',
  '.pdf': 'application/pdf', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.png': 'image/png', '.webp': 'image/webp', '.tif': 'image/tiff',
  '.tiff': 'image/tiff', '.heic': 'image/heic', '.heif': 'image/heif',
};

function alsDokument(pfad) {
  if (['.heic', '.heif'].includes(extname(pfad).toLowerCase())) {
    pfad = nachJpegWandeln(pfad);
  }
  const typ = MIME[extname(pfad).toLowerCase()];
  if (!typ) throw new Error(`Unbekannte Dateiendung: ${pfad}`);
  const daten = `data:${typ};base64,${readFileSync(pfad).toString('base64')}`;
  return typ === 'application/pdf'
    ? { type: 'document_url', documentUrl: daten }
    : { type: 'image_url', imageUrl: daten };
}

// --- Voraussetzungen ---------------------------------------------------------
// Kein stilles Ueberspringen, dieselbe Haltung wie im Isolationstest: fehlt
// etwas, sagt das Skript welches und hoert auf.
function hindernis(liesDatei) {
  if (!process.env.MISTRAL_API_KEY) {
    return 'MISTRAL_API_KEY fehlt. Schluessel unter console.mistral.ai holen und in .env eintragen (siehe .env.example, ADR 0036).';
  }
  if (liesDatei) {
    return existsSync(liesDatei) ? null : `Datei nicht gefunden: ${liesDatei}`;
  }
  if (!existsSync(SOLLWERTE)) {
    return [
      `${SOLLWERTE} fehlt.`,
      '',
      'Die Messstrecke braucht echte Belege und die von Hand notierten Sollwerte',
      'dazu. Beides liegt unter testdaten/messstrecke/ und ist nicht eingecheckt.',
      'Das Format steht in docs/fachwissen/belege-messstrecke.md.',
    ].join('\n');
  }
  return null;
}

const argumente = process.argv.slice(2);
const nur = argumente.includes('--nur') ? argumente[argumente.indexOf('--nur') + 1] : null;
const roh = argumente.includes('--roh');
const liesDatei = argumente.includes('--lies') ? argumente[argumente.indexOf('--lies') + 1] : null;
const liesOrdner = argumente.includes('--lies-alle') ? argumente[argumente.indexOf('--lies-alle') + 1] : null;
// Begrenzt den Ordnerlauf auf die ersten n Belege. Fuer den Probelauf, bevor
// ein ganzer Stapel durchgeht: ein Fehler im Schema oder im Prompt trifft dann
// fuenf Belege und nicht hundertvierundzwanzig.
const grenze = argumente.includes('--erste') ? Number(argumente[argumente.indexOf('--erste') + 1]) : null;
const nochmal = argumente.includes('--neu');

const fehlt = hindernis(liesDatei ?? liesOrdner);
if (fehlt) {
  console.error(fehlt);
  process.exit(1);
}

// Derselbe Endpunkt wie im Betrieb. Steht auch in lib/server/modell.ts als
// SERVER; diese Datei ist .mjs und kann sie nicht laden. Dass beide
// uebereinstimmen, haelt lib/server/__tests__/modell.test.ts fest — sonst
// misst die Messstrecke einen anderen Weg als den, der spaeter laeuft.
const mistralClient = new Mistral({ apiKey: process.env.MISTRAL_API_KEY, server: 'eu' });

/**
 * Wartet. Nur fuer den Abstand zwischen zwei Versuchen.
 */
const warte = (ms) => new Promise((fertig) => setTimeout(fertig, ms));

/**
 * Ruft den Anbieter und wiederholt, wenn er wegen Last abweist.
 *
 * Anlass: beim ersten vollen Lauf sind 50 von 124 Belegen an einem 503
 * gescheitert, "Service temporarily unavailable due to high load, please
 * retry". Das ist keine Aussage ueber den Beleg, sondern ueber den Andrang beim
 * Anbieter, und er sagt selbst, dass zu wiederholen ist.
 *
 * Der Abstand verdoppelt sich, damit viele gleichzeitig laufende Versuche sich
 * nicht im Gleichschritt wieder auf denselben Zeitpunkt legen. Ein Fehler, der
 * keine Ueberlastung ist, wird sofort durchgereicht: einen falschen Schluessel
 * viermal zu versuchen hilft niemandem.
 */
async function mitWiederholung(aufruf, versuche = 4) {
  for (let i = 0; ; i += 1) {
    try {
      return await aufruf();
    } catch (fehler) {
      const zustand = fehler?.statusCode ?? fehler?.status;
      const ueberlastet = zustand === 429 || zustand === 503 || (zustand >= 500 && zustand < 600);
      if (!ueberlastet || i >= versuche - 1) throw fehler;
      const abstand = 2000 * 2 ** i;
      await warte(abstand);
    }
  }
}

async function lies(pfad, schema = SCHEMA) {
  return mitWiederholung(() => mistralClient.ocr.process({
    model: MODELL,
    document: alsDokument(pfad),
    documentAnnotationFormat: {
      type: 'json_schema',
      // Das SDK nennt das Feld schemaDefinition und macht daraus beim Senden
      // schema. lib/beleg/rechnung-schema.json steht bewusst in der Drahtform,
      // weil dieselbe Datei spaeter von der Route benutzt wird; die Zuordnung
      // sitzt deshalb hier und nicht in der Datei.
      jsonSchema: { name: schema.name, strict: schema.strict, schemaDefinition: schema.schema },
    },
    // Wort statt Block, seit ADR 0042. Nur bei dieser Koernung traegt jedes
    // Wort seine Zeichenposition im Seitentext, und nur damit laesst sich einem
    // gedeuteten Feld eine Sicherheit zuordnen: die Deutung selbst gibt keine
    // her. Siehe lib/beleg/verankerung.ts.
    //
    // Achtung beim Vergleich alter Laeufe: averagePageConfidenceScore wird bei
    // dieser Koernung anders gebildet als bei 'block' (geometrisches Mittel
    // ueber Teilwoerter statt Mittel ueber Token). Die beiden Zahlen sind nicht
    // gegeneinander zu halten.
    //
    // Kein dokumentierter Aufpreis, nur eine groessere Antwort.
    confidenceScoresGranularity: 'word',
  }));
}

// --- Anzeige eines gelesenen Belegs -----------------------------------------

function zeigeBeleg(gelesen, herkunft, seiten = []) {
  console.log(`Gelesen aus: ${herkunft}\n`);
  console.log(`Lieferant:   ${gelesen.lieferant ?? '(nicht gelesen)'}`);
  console.log(`Nummer:      ${gelesen.rechnungsnummer ?? '(nicht gelesen)'}`);
  console.log(`Datum:       ${gelesen.rechnungsdatum ?? '(nicht gelesen)'}`);
  console.log(`Netto:       ${gelesen.nettobetrag ?? '(nicht gelesen)'}`);
  console.log(`Brutto:      ${gelesen.bruttobetrag ?? '(nicht gelesen)'}`);
  console.log(`USt-Satz:    ${gelesen.ust_satz ?? '(nicht gelesen)'}`);
  console.log(`\nPositionen (${(gelesen.positionen ?? []).length}):`);
  for (const [i, pos] of (gelesen.positionen ?? []).entries()) {
    console.log(`  ${i + 1}. ${pos.bezeichnung ?? '(ohne Bezeichnung)'}  ${pos.betrag ?? '(kein Betrag)'}`);
    if (pos.leistungszeitraum_von || pos.leistungszeitraum_bis) {
      console.log(`     Zeitraum ${pos.leistungszeitraum_von ?? '?'} bis ${pos.leistungszeitraum_bis ?? '?'}`);
    }
    if (pos.fundstelle) console.log(`     Fundstelle: ${pos.fundstelle}`);
  }
  if (gelesen.anmerkung) console.log(`\nAnmerkung des Modells: ${gelesen.anmerkung}`);

  // Dieselbe Gegenrechnung, die spaeter im Betrieb laeuft, damit die Messung
  // nicht etwas anderes prueft als die Anwendung.
  const geprueft = pruefe(gelesen);
  console.log(`\nGegenrechnung: Konfidenz ${geprueft.konfidenz.toFixed(2)}`);
  if (geprueft.befunde.length === 0) {
    console.log('  Nichts zu beanstanden.');
  } else {
    for (const b of geprueft.befunde) console.log(`  [${b.gewicht}] ${b.feld}: ${b.text}`);
  }

  zeigeVerankerung(gelesen, seiten);
}

/**
 * Zeigt ein Abrechnungspaket eines Messdienstes.
 *
 * Eigene Anzeige, weil es eine eigene Gegenrechnung hat: hier addieren sich
 * nicht Zeilen auf einen Endbetrag, sondern Betraege je Einheit auf die
 * Gesamtkosten je Kostenart. Genau diese Probe faengt die ausgelassene Wohnung
 * — eine fehlende Zeile bleibt sonst unbemerkt, weil jede einzelne Wohnung
 * plausibel dasteht.
 */
function zeigePaket(gelesen, seiten = []) {
  const p = pruefeMessdienst(gelesen);
  console.log(`Messdienst:  ${p.lieferant ?? '(nicht gelesen)'}`);
  console.log(`Liegenschaft: ${p.liegenschaft ?? '(nicht gelesen)'}`);
  console.log(`Zeitraum:    ${p.von ?? '?'} bis ${p.bis ?? '?'}`);
  console.log(`Verteilt auf ${p.einheiten} Einheiten, ${p.kostenarten} Kostenarten.\n`);

  for (const probe of p.proben) {
    const soll = probe.gesamtCent === null ? '(keine Gesamtkosten genannt)' : centZuText(probe.gesamtCent);
    console.log(
      `  ${probe.stimmt ? 'stimmt ' : 'ABWEICHT'}  ${probe.kostenart.padEnd(24)} ` +
        `Summe ${centZuText(probe.summeCent).padStart(12)}  gegen ${soll}`,
    );
  }

  const schluessel = gelesen.verteilerschluessel ?? [];
  if (schluessel.length) {
    console.log('\nVerteilerschluessel, wie der Messdienst sie angibt:');
    for (const v of schluessel) console.log(`  ${v.kostenart_text}: ${v.schluessel_text}`);
    console.log('  (ein Beleg fuer die geuebte Praxis, keine Vorgabe — ADR 0040)');
  }

  console.log(`\nGegenrechnung: Konfidenz ${p.konfidenz.toFixed(2)}`);
  if (p.befunde.length === 0) console.log('  Nichts zu beanstanden.');
  else for (const b of p.befunde) console.log(`  [${b.gewicht}] ${b.feld}: ${b.text}`);

  if (gelesen.anmerkung) console.log(`\nAnmerkung des Modells: ${gelesen.anmerkung}`);
  zeigeVerankerung(gelesen, seiten);
}

/** Ganze Cent als Text. Nur fuer die Ausgabe dieses Skripts. */
function centZuText(cent) {
  const neg = cent < 0;
  const a = Math.abs(cent);
  return `${neg ? '-' : ''}${Math.floor(a / 100)},${String(a % 100).padStart(2, '0')}`;
}

/**
 * Wo jedes Feld auf dem Blatt steht und wie sicher die Zeichen dort waren.
 *
 * Das ist ausdruecklich nicht dasselbe wie die Gegenrechnung darueber. Die
 * sagt, ob die Zahlen zusammenpassen; diese sagt, wie klar sie zu lesen waren.
 * Ein Beleg kann in beiden Hinsichten verschieden dastehen, und genau deshalb
 * stehen sie getrennt (ADR 0042).
 */
function zeigeVerankerung(gelesen, seiten) {
  if (!seiten || seiten.length === 0) return;
  const woerter = seiten.flatMap((s) => s.confidenceScores?.wordConfidenceScores ?? []);
  if (woerter.length === 0) {
    console.log('\nVerankerung: keine Wortwerte in der Antwort (aeltere Koernung).');
    return;
  }

  const v = verankereBeleg(gelesen, seiten);
  const z = zusammenfassung(v);
  console.log(
    `\nVerankerung: ${z.verankert}/${z.gesucht} gelesene Felder im Text wiedergefunden` +
      `${z.felder > z.gesucht ? ` (${z.felder - z.gesucht} gar nicht gelesen)` : ''}` +
      `${z.mehrdeutig ? `, ${z.mehrdeutig} mehrdeutig` : ''}` +
      `${z.schwaechste !== null ? `, schwaechstes ${z.schwaechstesFeld} bei ${z.schwaechste.toFixed(2)}` : ''}`,
  );
  for (const [feld, w] of Object.entries(v)) {
    // Ein Feld, das das Modell gar nicht gelesen hat, ist kein
    // Verankerungsfehler. Es hier zu melden waere derselbe Fehler, den die
    // Vollstaendigkeitspruefung bei einem Wartungsprotokoll gemacht hat.
    if (!w.gesucht) continue;
    if (!w.gefunden) {
      console.log(`  [!] ${feld}: gelesen, aber nicht im erkannten Text wiedergefunden.`);
      continue;
    }
    if (w.minimum !== null && w.minimum < 0.9) {
      console.log(
        `  [?] ${feld}: schwaechstes Wort ${w.minimum.toFixed(2)}` +
          `${w.treffer > 1 ? `, kommt ${w.treffer}-mal vor` : ''}`,
      );
    }
  }
}

/**
 * Legt die vollstaendige Antwort des Anbieters neben den Beleg.
 *
 * Immer, nicht nur auf Wunsch. Zwei Gruende. Erstens soll nachvollziehbar sein,
 * was das Modell tatsaechlich geliefert hat und was davon unsere eigene Deutung
 * ist; ohne die Rohfassung ist beides nicht zu trennen. Zweitens argumentiert
 * ADR 0032 genau so fuer die Belegdatei: stellt sich eine Extraktion spaeter als
 * falsch heraus, laesst sie sich ohne das Ausgangsmaterial nicht wiederholen.
 *
 * Die Dateien liegen neben den Belegen unter _roh/ und sind damit von
 * .gitignore ausgeschlossen. Sie enthalten den Inhalt der Rechnung im Klartext.
 */
function sichereRohantwort(pfad, antwort, zusatz = '') {
  const ordner = join(dirname(pfad), '_roh');
  mkdirSync(ordner, { recursive: true });
  const ziel = join(ordner, `${basename(pfad, extname(pfad))}${zusatz}.json`);
  writeFileSync(ziel, JSON.stringify(antwort, null, 2), 'utf8');
  return ziel;
}

/**
 * Was in der Antwort steckt, in einer Zeile. Damit sichtbar wird, was es gibt.
 *
 * Die Feldnamen stammen aus einer echten Antwort von mistral-ocr-4-1 und nicht
 * aus der Dokumentation: jeder Block traegt topLeftX, topLeftY, bottomRightX,
 * bottomRightY, content, type und confidenceScores. Zusammen mit dimensions je
 * Seite laesst sich damit jedes gelesene Feld auf dem Foto einrahmen.
 */
function beschreibeAntwort(antwort) {
  const seiten = antwort.pages ?? [];
  const bloecke = seiten.flatMap((s) => s.blocks ?? []);
  const mitKasten = bloecke.filter((b) => typeof b.topLeftX === 'number').length;
  const konfidenzen = bloecke
    .map((b) => b.confidenceScores?.averageContentConfidenceScore)
    .filter((w) => typeof w === 'number');
  const woerter = seiten.flatMap((s) => s.confidenceScores?.wordConfidenceScores ?? []);
  const wortwerte = woerter.map((w) => w.confidence).filter((w) => typeof w === 'number');
  const teile = [`${seiten.length} ${seiten.length === 1 ? 'Seite' : 'Seiten'}`];
  if (bloecke.length) teile.push(`${bloecke.length} Bloecke`);
  if (mitKasten) teile.push(`${mitKasten} mit Kasten`);
  if (konfidenzen.length) {
    teile.push(`Blockkonfidenz ${Math.min(...konfidenzen).toFixed(2)} bis ${Math.max(...konfidenzen).toFixed(2)}`);
  }
  if (wortwerte.length) {
    const unter = wortwerte.filter((w) => w < 0.9).length;
    teile.push(`${wortwerte.length} Woerter, schwaechstes ${Math.min(...wortwerte).toFixed(2)}, ${unter} unter 0,90`);
  }
  const arten = [...new Set(bloecke.map((b) => b.type).filter(Boolean))];
  if (arten.length) teile.push(`Arten: ${arten.join(', ')}`);
  const zeichen = seiten.reduce((s, x) => s + (x.markdown?.length ?? 0), 0);
  if (zeichen) teile.push(`${zeichen} Zeichen Rohtext`);
  return teile.join(', ');
}

/** Ruft das Modell und gibt die gelesenen Felder zurueck, oder null. */
async function frageModell(pfad, schema = SCHEMA) {
  let antwort;
  try {
    antwort = await lies(pfad, schema);
  } catch (fehler) {
    console.error(`Der Aufruf ist gescheitert: ${fehler.message}`);
    console.error(
      '\nHaeufige Gruende: Schluessel falsch oder ohne Guthaben, Datei zu gross,\n' +
        'Dateityp nicht unterstuetzt. Das ist kein Lesefehler des Modells, sondern\n' +
        'einer davor.',
    );
    return null;
  }
  const gelesen = typeof antwort.documentAnnotation === 'string'
    ? JSON.parse(antwort.documentAnnotation)
    : antwort.documentAnnotation;

  const anhang = schema === MESSDIENST ? '.messdienst'
    : schema === MIETVERTRAG ? '.mietvertrag'
    : schema === MIETANPASSUNG ? '.mietanpassung'
    : schema === EINORDNUNG ? '.einordnung'
    : '';
  const abgelegt = sichereRohantwort(pfad, antwort, anhang);
  console.log(`   Antwort des Anbieters: ${beschreibeAntwort(antwort)}`);
  console.log(`   Vollstaendig abgelegt: ${abgelegt}`);
  if (roh) console.log('\n' + JSON.stringify(antwort, null, 2) + '\n');
  // Die Rohantwort kommt mit zurueck, nicht nur die gedeuteten Felder: die
  // Wortsicherheiten haengen an ihren Seiten, und ohne sie ist keine
  // Verankerung moeglich. verarbeiteBeleg reicht sie unveraendert durch.
  return gelesen ? { rohantwort: antwort, gelesen } : null;
}

/** Die Seiten des Anbieters aus einer Rohantwort. Traeger der Wortsicherheit. */
function seitenAus(rohantwort) {
  return rohantwort?.pages ?? [];
}

/**
 * Der Modellaufruf in der Form, die verarbeiteBeleg erwartet.
 *
 * Daten und Medientyp werden hier nicht gebraucht: alsDokument() liest die
 * Datei selbst, weil es HEIC vorher ueber sips wandeln muss und dafuer einen
 * Pfad braucht. Das ist die Eigenart dieses Skripts; die Route unter app/api/
 * wird die Bytes benutzen, die sie ohnehin schon hat.
 *
 * Welcher Fragebogen gelesen wird, sagt seit ADR 0073 der Aufrufer. Bis dahin
 * war es immer das Rechnungsschema; `?? SCHEMA` haelt das Verhalten fuer den
 * Fall, dass jemand ohne Namen ruft.
 */
function modellFuer(pfad) {
  return async (_daten, _medientyp, fragebogen) => frageModell(pfad, FRAGEBOGEN[fragebogen] ?? SCHEMA);
}

// --- Ordnerlauf: alle Belege eines Ordners ansehen ---------------------------
//
// Ohne Sollwerte. Gibt je Beleg eine Zeile und die Befunde, am Ende eine
// Bilanz. Das ist der Weg, um einen Stapel Aufnahmen zum ersten Mal anzusehen:
// er sagt, wie oft die Gegenrechnung haelt, ohne dass vorher etwas von Hand
// notiert werden musste.

if (liesOrdner) {
  const dateien = readdirSync(liesOrdner)
    .filter((d) => !d.startsWith('.') && !d.includes('.umgewandelt.') && !d.includes('.aufrecht.'))
    .filter((d) => MIME[extname(d).toLowerCase()] || ['.heic', '.heif'].includes(extname(d).toLowerCase()))
    .sort()
    .slice(0, grenze ?? Infinity);

  if (dateien.length === 0) {
    console.error(`Keine lesbaren Belege in ${liesOrdner}.`);
    console.error('Erwartet werden PDF, JPEG, PNG, HEIC, WEBP, TIFF oder XML.');
    process.exit(1);
  }

  console.log(`${dateien.length} Belege in ${liesOrdner}\n`);
  const bilanz = { erechnung: 0, modell: 0, keineRechnung: 0, fehler: 0, sauber: 0, seiten: 0 };
  const anzusehen = [];

  // Je Dokumentart getrennt zaehlen, nicht nur im Ganzen.
  //
  // Anlass: am 2026-09-02 sind zwei Aenderungen in einen Lauf gefallen — das
  // umgebaute Rechnungsschema aus ADR 0042 und die neuen Dokumentarten samt
  // Messdienstschema aus ADR 0056. Im Mittel ueber alle Belege waeren sie
  // hinterher nicht auseinanderzuhalten. Getrennt nach Art sind sie es.
  const proArt = new Map();
  const merke = (art, gelesen, seiten) => {
    const e = proArt.get(art) ?? { belege: 0, gesucht: 0, verankert: 0 };
    e.belege += 1;
    if (seiten && seiten.length) {
      const z = zusammenfassung(verankereBeleg(gelesen, seiten));
      e.gesucht += z.gesucht;
      e.verankert += z.verankert;
    }
    proArt.set(art, e);
  };

  for (const name of dateien) {
    const pfad = join(liesOrdner, name);

    // Schon gelesen? Dann die gesicherte Antwort benutzen statt neu zu fragen.
    // Bei hundertvierundzwanzig Belegen darf ein Abbruch nicht bedeuten, dass
    // alles noch einmal bezahlt wird. Mit --neu wird trotzdem neu gefragt.
    const rohPfad = join(liesOrdner, '_roh', `${basename(name, extname(name))}.json`);
    if (!nochmal && existsSync(rohPfad)) {
      const antwort = JSON.parse(readFileSync(rohPfad, 'utf8'));
      const gelesenAusAblage = typeof antwort.documentAnnotation === 'string'
        ? JSON.parse(antwort.documentAnnotation)
        : antwort.documentAnnotation;
      if (gelesenAusAblage) {
        const g = pruefe(gelesenAusAblage);
        const zeilen = (gelesenAusAblage.positionen ?? []).length;
        console.log(
          `${name}  (aus der Ablage)\n   ${g.istRechnung ? `${gelesenAusAblage.lieferant ?? '(kein Lieferant)'} | ${gelesenAusAblage.bruttobetrag ?? '?'} | ${zeilen} Zeilen | Konfidenz ${g.konfidenz.toFixed(2)}` : `keine Rechnung, sondern: ${g.dokumentart}`}`,
        );
        merke(gelesenAusAblage.dokumentart ?? 'unbekannt', gelesenAusAblage, antwort.pages ?? []);
        if (g.istRechnung && g.befunde.length === 0) bilanz.sauber += 1;
        else anzusehen.push(name);
        if (g.istRechnung) bilanz.modell += 1;
        else bilanz.keineRechnung += 1;
        continue;
      }
    }

    // Die Kette steht seit dem 2026-09-05 in lib/beleg/verarbeitung.ts und
    // nicht mehr hier. Was bleibt, ist die Bilanz und die Anzeige. Siehe
    // ADR 0050.
    const v = await verarbeiteBeleg(readFileSync(pfad), name, modellFuer(pfad));

    if (v.herkunft === 'abgelehnt') {
      bilanz.fehler += 1;
      console.log(`${name}\n   abgelehnt: ${v.sortierung.grund}`);
      anzusehen.push(name);
      continue;
    }

    if (v.herkunft === 'modellfehler') {
      bilanz.fehler += 1;
      anzusehen.push(name);
      continue;
    }

    const BENENNUNG = {
      'xml': ['E-Rechnung', 'erechnung', 0],
      'xml-und-modell': ['E-Rechnung + Modell', 'erechnung', 1],
      'ohne-bildquelle': ['E-Rechnung ohne Zeilen', 'erechnung', 0],
      'modell': ['Modell', 'modell', 1],
    };
    // "aufrufe" und nicht "seiten": bilanz.seiten zaehlt Modellaufrufe, und
    // seiten heisst in diesem Skript die Seitenliste des Anbieters.
    const [herkunft, zaehler, aufrufe] = BENENNUNG[v.herkunft];
    bilanz[zaehler] += 1;
    bilanz.seiten += aufrufe;

    const gelesen = v.gelesen;
    const geprueft = v.geprueft;
    const seiten = seitenAus(v.rohantwort);

    merke(gelesen.dokumentart ?? 'unbekannt', gelesen, seiten);
    if (!geprueft.istRechnung) {
      bilanz.keineRechnung += 1;
      console.log(`${name}\n   ${geprueft.vollstaendigkeit.text}`);
      // Ein richtig erkanntes Sperrfach oder Protokoll ist kein Fall zum
      // Ansehen. Nur was unvollstaendig oder unklar ist, kommt auf die Liste.
      if (geprueft.ausgang !== 'ohne_geld' && geprueft.ausgang !== 'gesperrt') anzusehen.push(name);
      continue;
    }

    const zeilen = (gelesen.positionen ?? []).length;
    console.log(
      `${name}\n   ${herkunft} | ${gelesen.lieferant ?? '(kein Lieferant)'} | ` +
        `${gelesen.bruttobetrag ?? '?'} | ${zeilen} ${zeilen === 1 ? 'Zeile' : 'Zeilen'} | ` +
        `Konfidenz ${geprueft.konfidenz.toFixed(2)} (${geprueft.positionsbasis})`,
    );
    if (geprueft.befunde.length === 0) bilanz.sauber += 1;
    else anzusehen.push(name);
    for (const b of geprueft.befunde) console.log(`   [${b.gewicht}] ${b.text}`);

    // Nur die auffaelligen Felder, sonst wird die Liste bei 124 Belegen
    // unlesbar. Der Einzelblick steht in --lies.
    const verankert = verankereBeleg(gelesen, seiten);
    const z = zusammenfassung(verankert);
    if (z.gesucht > 0 && z.verankert < z.gesucht) {
      const fehlend = Object.entries(verankert).filter(([, w]) => !w.gefunden).map(([f]) => f);
      console.log(`   [!] nicht im Text wiedergefunden: ${fehlend.join(', ')}`);
    }
    if (z.schwaechste !== null && z.schwaechste < 0.9) {
      console.log(`   [?] schwaechstes Feld ${z.schwaechstesFeld} bei ${z.schwaechste.toFixed(2)}`);
    }
  }

  console.log('\n' + '='.repeat(70));
  console.log(`${bilanz.sauber}/${dateien.length} ohne Beanstandung.`);
  console.log(
    `Davon ${bilanz.erechnung} als E-Rechnung gelesen, ${bilanz.modell} vom Modell, ` +
      `${bilanz.keineRechnung} keine Rechnung, ${bilanz.fehler} gescheitert.`,
  );
  console.log(`Modellaufrufe: ${bilanz.seiten}, ueberschlaegig ${(bilanz.seiten * CENT_JE_SEITE_ANNOTIERT).toFixed(1)} US-Cent.`);

  if (proArt.size) {
    console.log('\nJe Dokumentart:');
    const sortiert = [...proArt].sort((a, b) => b[1].belege - a[1].belege);
    for (const [art, e] of sortiert) {
      const quote = e.gesucht ? `${((100 * e.verankert) / e.gesucht).toFixed(1)}% verankert (${e.verankert}/${e.gesucht})` : 'keine Wortwerte';
      console.log(`  ${String(e.belege).padStart(4)}x  ${art.padEnd(22)} ${quote}`);
    }
  }
  if (anzusehen.length) {
    console.log(`\nAnzusehen (${anzusehen.length}):`);
    for (const n of anzusehen) console.log('  ' + n);
  }
  console.log(
    '\nEine Konfidenz unter 1,00 heisst nicht falsch gelesen, sondern nachsehen.\n' +
      'Mit --lies <datei> einen einzelnen Beleg im Einzelnen ansehen.',
  );
  process.exit(0);
}

// --- Lesemodus: eine Datei ansehen, ohne Sollwerte und ohne Vergleich --------
//
// Beantwortet die erste Frage, die sich stellt, wenn der Schluessel neu
// eingetragen ist: liest das System diesen Beleg ueberhaupt. Es wird nichts
// bewertet und nichts gespeichert, die Ausgabe geht auf den Bildschirm.

if (liesDatei) {
  console.log(`${liesDatei}\n`);

  // Dieselbe Kette wie im Ordnerlauf, nur mit ausfuehrlicher Anzeige. Bis zum
  // 2026-09-05 stand sie hier ein zweites Mal und war bereits auseinander
  // gelaufen. Siehe ADR 0050.
  const v = await verarbeiteBeleg(readFileSync(liesDatei), liesDatei, modellFuer(liesDatei));

  if (v.herkunft === 'abgelehnt') {
    console.log(`Abgelehnt: ${v.sortierung.grund}`);
    process.exit(0);
  }

  if (v.sortierung.weg === 'e-rechnung' && v.erechnung === null) {
    console.log(
      `Das ist erkennbar eine E-Rechnung (${v.sortierung.format}), das XML war aber nicht\n` +
        'auszuwerten. Die Datei gehoert angesehen.\n',
    );
  } else if (v.erechnung) {
    const profil = v.erechnung.profil ? `, Profil ${v.erechnung.profil}` : '';
    console.log(`E-Rechnung, ${v.erechnung.format.toUpperCase()}${profil}`);
    for (const b of v.erechnung.befunde) console.log(`  [${b.gewicht}] ${b.feld}: ${b.text}`);
    console.log('');
  }

  if (v.sortierung.weg === 'e-rechnung-verschlossen') {
    console.log(`Achtung: ${v.sortierung.grund}\n`);
  }

  if (v.herkunft === 'xml') {
    // Der gute Fall: alles steht exakt da, kein Modell noetig.
    zeigeBeleg(v.gelesen, 'dem eingebetteten XML, ohne Modell');
    process.exit(0);
  }

  if (v.herkunft === 'ohne-bildquelle') {
    console.log(
      'Es gibt kein Bild, aus dem die Zeilen zu lesen waeren: diese Datei ist\n' +
        'reines XML. Die Aufteilung ist von Hand einzutragen.\n',
    );
    if (v.gelesen === null) process.exit(1);
    zeigeBeleg(v.gelesen, 'dem XML, Zeilen fehlen');
    process.exit(0);
  }

  if (v.herkunft === 'xml-und-modell') {
    console.log(
      `Die Zeilen fehlen im XML. Sie werden aus dem Bild gelesen (${MODELL}), die\n` +
        'Kopfdaten bleiben die exakten aus dem XML. Der Gesamtbetrag steht damit fest,\n' +
        'und die gelesenen Zeilen muessen sich genau darauf addieren.\n',
    );
    // Hier hat das Modell die Zeilen aus dem Bild gelesen, also gibt es
    // Seiten und damit Wortsicherheiten. Die beiden XML-Wege oben haben keine.
    zeigeBeleg(v.gelesen, 'XML und Modell zusammen', seitenAus(v.rohantwort));
    process.exit(0);
  }

  if (v.herkunft === 'modellfehler') process.exit(1);

  console.log(`Weg: Modell ${MODELL}\n`);
  const gelesen = v.gelesen;
  const seiten = seitenAus(v.rohantwort);

  console.log(`Dokumentart: ${gelesen.dokumentart}`);

  // Ein Abrechnungspaket wird ein zweites Mal gelesen, mit dem eigenen Schema.
  // Das kostet einen weiteren Aufruf und ist es wert: mit dem Rechnungsschema
  // kaeme ein Dokument heraus, das keinen Endbetrag hat und dessen Zeilen sich
  // auf nichts addieren.
  if (gelesen.dokumentart === 'messdienstabrechnung') {
    console.log(
      '\nDas ist ein Abrechnungspaket. Es wird ein zweites Mal gelesen, mit dem\n' +
        'eigenen Schema: ein Rechnungsschema fasst es nicht.\n',
    );
    const paket = await frageModell(liesDatei, MESSDIENST);
    if (paket === null) process.exit(1);
    console.log('');
    zeigePaket(paket.beleg, seitenAus(paket.rohantwort));
    process.exit(0);
  }

  if (!pruefe(gelesen).istRechnung) {
    const g = pruefe(gelesen);
    console.log(`\n${g.vollstaendigkeit.text}`);
    console.log(
      '\nAus diesem Blatt entsteht keine Kostenzeile. Genau so ist es gedacht:\n' +
        'lieber eine ehrliche Einordnung als erfundene Werte.',
    );
    if (gelesen.anmerkung) console.log(`\nAnmerkung des Modells: ${gelesen.anmerkung}`);
    process.exit(0);
  }
  console.log('');
  zeigeBeleg(gelesen, `dem Modell ${MODELL}`, seiten);
  process.exit(0);
}


// --- Vergleichslauf gegen die Sollwerte -------------------------------------

const faelle = JSON.parse(readFileSync(SOLLWERTE, 'utf8')).filter((f) => !nur || f.datei === nur);
if (faelle.length === 0) {
  console.error(nur ? `Kein Fall mit datei = ${nur}.` : 'Die Sollwertdatei ist leer.');
  process.exit(1);
}

const vorhanden = new Set(readdirSync(ORDNER));
const fehlende = faelle.map((f) => f.datei).filter((d) => !vorhanden.has(d));
if (fehlende.length) {
  console.error(`Diese Dateien stehen in sollwerte.json, liegen aber nicht in ${ORDNER}:`);
  for (const d of fehlende) console.error('  ' + d);
  process.exit(1);
}

console.log(`Messstrecke: ${faelle.length} Belege, Modell ${MODELL}.\n`);

const bilanz = { treffer: 0, geprueft: 0, seiten: 0, dauerMs: 0, fehler: 0 };
const proQuelle = {};

for (const fall of faelle) {
  const beginn = Date.now();
  let antwort;
  try {
    // Der Konfidenzwert kommt vom Anbieter je Block. Er ist nicht der Wert,
    // der spaeter in beleg.ocr_konfidenz landet: der entsteht aus der
    // Gegenrechnung, weil eine Selbstauskunft des Modells nichts Belastbares
    // sagt.
    antwort = await lies(join(ORDNER, fall.datei));
  } catch (fehler) {
    bilanz.fehler += 1;
    console.log(`${fall.datei}  [${fall.quelle}]  FEHLER: ${fehler.message}\n`);
    continue;
  }
  const dauer = Date.now() - beginn;
  bilanz.dauerMs += dauer;
  bilanz.seiten += antwort.pages?.length ?? 1;

  const ist = typeof antwort.documentAnnotation === 'string'
    ? JSON.parse(antwort.documentAnnotation)
    : antwort.documentAnnotation;

  if (roh) console.log(JSON.stringify(ist, null, 2));

  const abweichungen = [];
  let treffer = 0;
  let geprueft = 0;

  for (const feld of ['dokumentart', 'lieferant', 'rechnungsnummer', 'rechnungsdatum', 'bruttobetrag']) {
    const urteil = gleich(feld, fall.soll[feld], ist?.[feld]);
    if (urteil === null) continue;
    geprueft += 1;
    if (urteil) treffer += 1;
    else abweichungen.push(`  ${feld}: soll ${JSON.stringify(fall.soll[feld])}, ist ${JSON.stringify(ist?.[feld] ?? null)}`);
  }

  // Positionen der Reihe nach. Eine fehlende oder zusaetzliche Zeile zaehlt als
  // Abweichung und wird nicht weggemittelt: die Aufteilung eines Belegs auf
  // mehrere Kostenpositionen ist nach docs/schema-README.md der Kern.
  const sollPos = fall.soll.positionen ?? [];
  const istPos = ist?.positionen ?? [];
  geprueft += 1;
  if (sollPos.length === istPos.length) treffer += 1;
  else abweichungen.push(`  Anzahl Positionen: soll ${sollPos.length}, ist ${istPos.length}`);

  for (let i = 0; i < sollPos.length; i += 1) {
    for (const feld of ['bezeichnung', 'betrag', 'leistungszeitraum_von', 'leistungszeitraum_bis']) {
      const urteil = gleich(feld, sollPos[i][feld], istPos[i]?.[feld]);
      if (urteil === null) continue;
      geprueft += 1;
      if (urteil) treffer += 1;
      else abweichungen.push(`  Position ${i + 1} ${feld}: soll ${JSON.stringify(sollPos[i][feld])}, ist ${JSON.stringify(istPos[i]?.[feld] ?? null)}`);
    }
  }

  // Gegenrechnung, unabhaengig vom Sollwert: addieren sich die gelesenen
  // Positionen auf den gelesenen Gesamtbetrag? Genau dieses Signal soll spaeter
  // ocr_konfidenz tragen, deshalb wird hier schon gemessen, wie oft es haelt.
  const summe = istPos.reduce((s, p) => s + (euroZuCent(p.betrag) ?? 0), 0);
  const brutto = euroZuCent(ist?.bruttobetrag);
  const stimmig = brutto !== null && istPos.length > 0 && summe === brutto;

  bilanz.treffer += treffer;
  bilanz.geprueft += geprueft;
  proQuelle[fall.quelle] ??= { treffer: 0, geprueft: 0 };
  proQuelle[fall.quelle].treffer += treffer;
  proQuelle[fall.quelle].geprueft += geprueft;

  const quote = geprueft ? Math.round((treffer / geprueft) * 100) : 0;
  console.log(
    `${fall.datei}  [${fall.quelle}]  ${treffer}/${geprueft} Felder (${quote}%)  ` +
      `${dauer} ms  Gegenrechnung: ${stimmig ? 'stimmig' : 'ABWEICHEND'}`,
  );
  if (ist?.anmerkung) console.log(`  Anmerkung des Modells: ${ist.anmerkung}`);
  for (const zeile of abweichungen) console.log(zeile);
  if (abweichungen.length) console.log('');
}

// --- Bilanz ------------------------------------------------------------------

const quote = bilanz.geprueft ? (bilanz.treffer / bilanz.geprueft) * 100 : 0;
console.log('\n' + '='.repeat(70));
console.log(`Gesamt: ${bilanz.treffer}/${bilanz.geprueft} Felder (${quote.toFixed(1)} %)`);
for (const [quelle, z] of Object.entries(proQuelle).sort()) {
  console.log(`  ${quelle.padEnd(10)} ${z.treffer}/${z.geprueft} (${((z.treffer / z.geprueft) * 100).toFixed(1)} %)`);
}
if (bilanz.fehler) console.log(`  Fehlgeschlagen: ${bilanz.fehler} Belege`);
console.log(
  `Seiten: ${bilanz.seiten}, Laufzeit ${(bilanz.dauerMs / 1000).toFixed(1)} s, ` +
    `ueberschlaegig ${(bilanz.seiten * CENT_JE_SEITE_ANNOTIERT).toFixed(1)} US-Cent`,
);
console.log(
  '\nDas Ergebnis gehoert nach docs/fachwissen/belege-messstrecke.md, mit Datum.\n' +
    'Eine Abweichung ist ein Befund, keine Toleranz: entweder liest das Modell falsch,\n' +
    'oder der Sollwert stimmt nicht. Beides will angesehen werden.',
);
