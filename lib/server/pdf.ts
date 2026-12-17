// Aus einer Dokumentbeschreibung wird ein PDF. ADR 0244.
//
// **Der duenne Schritt.** Was im Dokument steht, entscheidet die reine
// Funktion davor (`lib/ausgang/`); hier wird nur gesetzt. Deshalb gibt es
// hier nichts zu pruefen ausser dem, was pdfmake selbst nicht prueft.
//
// **Die Schrift ist angemeldet, bevor ein Dokument entsteht.** Ohne
// angemeldete Schrift bleibt pdfmake laut Recherche ohne Fehlermeldung haengen
// (ADR 0244, Folgen). Sie liegt als Datei in `lib/server/schrift/` und wird
// einmal je Prozess gelesen und in das virtuelle Dateisystem von pdfmake
// gelegt -- so greift pdfmake auf keine Datei des Servers zu und auf keine
// Adresse im Netz: beides ist ausdruecklich verboten.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import pdfmake from 'pdfmake';
import { SCHRIFT, type Dokumentbeschreibung } from '../ausgang/betriebskostenabrechnung.ts';

let angemeldet = false;

function meldeSchriftAn(): void {
  if (angemeldet) return;
  const ordner = join(process.cwd(), 'lib', 'server', 'schrift');
  for (const datei of ['Commissioner-Regular.ttf', 'Commissioner-Bold.ttf']) {
    pdfmake.virtualfs.writeFileSync(datei, readFileSync(join(ordner, datei)));
  }
  pdfmake.setFonts({
    [SCHRIFT]: {
      normal: 'Commissioner-Regular.ttf',
      bold: 'Commissioner-Bold.ttf',
      // Kursiv kommt im Dokument nicht vor. pdfmake verlangt die Schnitte
      // trotzdem; ein Kursivsatz fiele so auf den aufrechten zurueck statt
      // auf eine fremde Schrift.
      italics: 'Commissioner-Regular.ttf',
      bolditalics: 'Commissioner-Bold.ttf',
    },
  });
  pdfmake.setUrlAccessPolicy(() => false);
  pdfmake.setLocalAccessPolicy(() => false);
  angemeldet = true;
}

/** Das PDF zu einer Beschreibung, als Bytes. */
export async function erzeugePdf(beschreibung: Dokumentbeschreibung): Promise<Buffer> {
  meldeSchriftAn();
  // pdfmake ergaenzt die Beschreibung beim Setzen um eigene Felder. Kopieren
  // laesst sie sich nicht -- Fusszeile und Linien sind Funktionen --, und
  // noetig ist es auch nicht: `abrechnungsdokument` liefert bei jedem Aufruf
  // ein neues Objekt. Wer die Beschreibung danach noch braucht, erzeugt sie
  // neu.
  return pdfmake.createPdf(beschreibung).getBuffer();
}
