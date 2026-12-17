// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045,
// Pruefung 3 haelt das maschinell.
//
// Route Handler und keine Server Action: die haben ein Rumpflimit von 1 MB,
// und ein Beleg darf 25 MiB gross sein.

import { after } from 'next/server';
import { belegformular, bereinigterDateiname, listeBelege, nimmBelegAn, type Nacharbeit } from '@/lib/server/belege';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage, absage } from '@/lib/server/supabase';
import { vermerke } from '@/lib/server/protokoll';
import { nimmStapelWiederAuf, type Nacharbeit as Lesenacharbeit } from '@/lib/server/lesen';
import { hochladenBeginnt, nachDemHochladen } from '@/lib/server/vormerkung';

/**
 * Was erst nach dem Absenden der Antwort zu tun ist.
 *
 * Gebraucht wird es fuer die Anzeigefassung eines iPhone-Fotos (ADR 0138).
 * Sie dauerte am echten Material fuenf bis sieben Sekunden, und solange stand
 * der Fortschrittsbalken auf 100 Prozent, ohne dass sich etwas ruehrte; weil
 * die Oberflaeche eine Datei nach der anderen hochlaedt, war das bei zwoelf
 * Vertraegen rund eine Minute. Angenommen ist der Beleg, sobald seine Zeile
 * steht — auf die Anzeigefassung muss niemand warten.
 *
 * `after` wirft, wenn es ausserhalb einer Anfrage aufgerufen wird: in den
 * Tests, die `POST` unmittelbar aufrufen, und in Skripten. Dort wartet auch
 * niemand auf eine Antwort, und die Aufgabe laeuft sofort. Der Rueckgabewert
 * ist dann ihr Versprechen, damit der Aufrufer sie abwarten kann.
 *
 * Schneidet der Hoster die Nacharbeit ab, ist nichts verloren: die
 * Blattansicht erzeugt eine fehlende Anzeigefassung beim ersten Abruf.
 */
const nachDerAntwort: Nacharbeit = (aufgabe) => {
  try {
    after(aufgabe);
  } catch {
    return aufgabe();
  }
};

/**
 * Die Wiederaufnahme des Stapels ohne Station laeuft nach der Antwort und kann
 * lesen und zusammenfuegen; dafuer dieselbe Hoechstdauer wie die Lese-Route
 * (ADR 0362, Punkt 8).
 */
export const maxDuration = 300;

/**
 * Was nach der Antwort gelesen wird, wie in der Lese-Route: ausserhalb einer
 * Anfrage laeuft nichts (ADR 0311).
 */
const imHintergrund: Lesenacharbeit = (aufgabe) => {
  try {
    after(aufgabe);
    return true;
  } catch {
    return false;
  }
};

/** Alle Belege des Nutzers, samt Eingang. */
export async function GET(anfrage: Request): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  // Der Stapel ohne Station wird wieder aufgenommen, wenn etwas liegen
  // geblieben ist (ADR 0362, Punkt 8): die Liste ist der Abruf, den jede
  // Seite mit Dokumenten macht.
  imHintergrund(() => nimmStapelWiederAuf(angemeldet, imHintergrund));
  const ergebnis = await listeBelege(angemeldet);
  return ergebnis.ok ? Response.json(ergebnis, { status: 200 }) : antwortFehler(ergebnis, anfrage);
}

export async function POST(anfrage: Request): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  // Solange hochgeladen wird, schickt der Server keine vorgemerkte Station ab;
  // danach sieht er nach (ADR 0489, Punkt 5).
  const ende = hochladenBeginnt(angemeldet.benutzerId);
  try {
    return await nimmAn(anfrage, angemeldet);
  } finally {
    ende();
    imHintergrund(() => nachDemHochladen(angemeldet, imHintergrund));
  }
}

async function nimmAn(
  anfrage: Request,
  angemeldet: NonNullable<Awaited<ReturnType<typeof clientFuerAnfrage>>>,
): Promise<Response> {
  // Die Groesse wird geprueft, bevor der Rumpf gelesen ist (ADR 0298).
  const gelesen = await belegformular(anfrage);
  if (!gelesen.ok) return antwortFehler(gelesen, anfrage);
  const { formular } = gelesen;

  const datei = formular.get('datei');
  if (!(datei instanceof File)) {
    return antwortFehler(absage('rumpf_ungueltig', 'anfrage_ungeformt', {}, 'datei'), anfrage);
  }

  // objekt_id ist seit Migration 0019 freiwillig. Fehlt es, geht der Beleg in
  // den Eingang, und der Server schlaegt anhand der Anschrift ein Haus vor.
  const genannt = formular.get('objekt_id');
  const objektId = typeof genannt === 'string' && genannt !== '' ? genannt : null;

  // Der Teilschritt des gefuehrten Uploads. Er kam bis zum 2026-09-10 hier an
  // und fiel lautlos weg — ADR 0074 nennt das im Kontext, Issue #32 die Folge.
  // Geprueft wird er in lib/server/belege.ts und nicht hier: die Stufenliste
  // wohnt in lib/beleg/weiche.ts, und von dieser Datei aus ist sie nach
  // ADR 0045 nicht erreichbar.
  const erklaert = formular.get('art');
  const art = typeof erklaert === 'string' && erklaert !== '' ? erklaert : null;

  const ergebnis = await nimmBelegAn(angemeldet, {
    daten: new Uint8Array(await datei.arrayBuffer()),
    dateiname: bereinigterDateiname(datei.name),
    objektId,
    art,
  }, nachDerAntwort);

  if (ergebnis.ok) {
    await vermerke(angemeldet, 'beleg.hochgeladen', { art: 'beleg', id: ergebnis.beleg_id }, {
      dateiname: bereinigterDateiname(datei.name),
      groesse_bytes: datei.size,
      objekt_id: objektId,
      erklaerte_art: ergebnis.erklaerte_art,
    });
  }
  return ergebnis.ok ? Response.json(ergebnis, { status: 201 }) : antwortFehler(ergebnis, anfrage);
}
