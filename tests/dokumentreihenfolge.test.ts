// Woran die Gruppierung haengt: an der Reihenfolge, in der die Blaetter ankommen.
//
// Anlass ist der Testlauf vom 2026-09-18. Vier Dokumente — zwei Mietvertraege,
// zwei Mietanpassungen — wurden in einem Zug hochgeladen, die Dateien dabei
// einmal von unten nach oben markiert. Das System hat daraus zwoelf Dokumente
// gemacht. ADR 0088 hatte den Fall am 2026-09-11 als offenen Punkt
// vorhergesagt; ADR 0115 entscheidet ihn.
//
// Die Zusagen dieser Datei:
//
//   1. `ordneBlaetter` nimmt **eine** Uhr fuer den ganzen Stapel, solange er
//      nicht Fotos und PDF mischt; gemischt kommen die PDF hinter die Fotos
//      (seit ADR 0278). Zwei Uhren werden nie verglichen.
//   2. In den gelockerten Arten — Mietvertrag und eigene Abrechnung — bestimmt
//      die gedruckte Seitenangabe den Platz, statt ihn nur zu bestaetigen. Ein
//      umgekehrter Stapel wird wieder ein Dokument, und zwar in der richtigen
//      Reihenfolge.
//   3. In allen uebrigen Arten bleibt es bei "im Zweifel wird getrennt". Das
//      ist ausdruecklich so entschieden und kein Versehen: eine Rechnung, deren
//      Blaetter zu Unrecht zusammenkommen, kann Betraege vermischen.

import { describe, expect, it } from 'vitest';
import { ordneBlaetter } from '@/lib/server/dokument';
import {
  gehoertDazu, kennung, seitenangabe, wohnungskennung, GELOCKERTE_ARTEN, type Offenes,
} from '@/lib/beleg/gruppierung';

// --- 1. Eine Uhr fuer den ganzen Stapel --------------------------------------

const blatt = (id: string, aufgenommen_am: string | null, erstellt_am: string) =>
  ({ id, aufgenommen_am, erstellt_am });

describe('Die Reihenfolge der Blaetter', () => {
  it('nimmt die Aufnahmezeit, wenn jedes Blatt eine traegt', () => {
    const geordnet = ordneBlaetter([
      blatt('c', '2026-08-15T10:00:20Z', '2026-09-18T12:00:00Z'),
      blatt('a', '2026-08-15T10:00:00Z', '2026-09-18T12:00:02Z'),
      blatt('b', '2026-08-15T10:00:10Z', '2026-09-18T12:00:01Z'),
    ]);
    expect(geordnet.map((z) => z.id)).toEqual(['a', 'b', 'c']);
  });

  it('nimmt fuer alle die Ablagezeit, sobald einem Blatt die Aufnahmezeit fehlt', () => {
    // Der Fall, an dem die fruehere Fassung zerbrach: ein einziges Blatt ohne
    // EXIF — ein PDF, ein Bildschirmfoto, ein umgewandeltes HEIC — wurde nach
    // seiner Ablagezeit einsortiert und damit gegen Aufnahmezeiten gehalten,
    // die Wochen aelter sind. Es landete am Ende des Stapels, gleichgueltig wo
    // der Vermieter es hingelegt hatte.
    const geordnet = ordneBlaetter([
      blatt('erst', '2026-08-15T10:00:00Z', '2026-09-18T12:00:00Z'),
      blatt('ohne-exif', null, '2026-09-18T12:00:01Z'),
      blatt('dritt', '2026-08-15T10:00:20Z', '2026-09-18T12:00:02Z'),
    ]);
    expect(geordnet.map((z) => z.id)).toEqual(['erst', 'ohne-exif', 'dritt']);
  });

  it('stellt in einem Stapel aus Fotos und PDF die PDF hinter die Fotos (ADR 0278)', () => {
    // Im Lauf vom 2026-10-04 lagen zwei PDF zwischen 17 Fotos; mit der einen
    // Uhr fuer alle lagen zwei fremde Blaetter zwischen Seite 1 und Seite 2
    // eines Vertrags. Gemischt ist ein Stapel an der Endung (zweite Durchsicht
    // vom 2026-10-05), nicht an einer fehlenden Aufnahmezeit: der Fall oben,
    // ein Foto ohne EXIF, bleibt bei der einen Uhr.
    const geordnet = ordneBlaetter([
      { ...blatt('erst', '2026-08-15T10:00:00Z', '2026-09-18T12:00:02Z'), datei_pfad: 'n/eingang/erst.heic' },
      { ...blatt('pdf', null, '2026-09-18T12:00:00Z'), datei_pfad: 'n/eingang/pdf.pdf' },
      { ...blatt('dritt', '2026-08-15T10:00:20Z', '2026-09-18T12:00:01Z'), datei_pfad: 'n/eingang/dritt.heic' },
    ]);
    expect(geordnet.map((z) => z.id)).toEqual(['erst', 'dritt', 'pdf']);
  });

  it('vergleicht Zeitpunkte und nicht Zeichenketten', () => {
    const geordnet = ordneBlaetter([
      blatt('b', null, '2026-09-18T14:00:01+02:00'),
      blatt('a', null, '2026-09-18T12:00:00Z'),
    ]);
    expect(geordnet.map((z) => z.id)).toEqual(['a', 'b']);
  });

  it('haengt ein unlesbares Datum hinten an, statt es irgendwohin zu stellen', () => {
    const geordnet = ordneBlaetter([
      blatt('kaputt', null, 'kein datum'),
      blatt('gut', null, '2026-09-18T12:00:00Z'),
    ]);
    expect(geordnet.map((z) => z.id)).toEqual(['gut', 'kaputt']);
  });

  it('ordnet auch dann noch, wenn zwei Daten unlesbar sind', () => {
    // Mit Infinity als Ersatzwert ergaebe der Vergleich zweier unlesbarer
    // Daten NaN, und ein Vergleich, der NaN liefert, ordnet ueberhaupt nicht
    // mehr — auch die lesbaren Zeilen nicht.
    const geordnet = ordneBlaetter([
      blatt('kaputt-a', null, 'kein datum'),
      blatt('gut', null, '2026-09-18T12:00:00Z'),
      blatt('kaputt-b', null, 'auch keines'),
    ]);
    expect(geordnet[0].id).toBe('gut');
    expect(geordnet.map((z) => z.id).slice(1).sort()).toEqual(['kaputt-a', 'kaputt-b']);
  });

  it('laesst einen leeren Stapel leer', () => {
    expect(ordneBlaetter([])).toEqual([]);
  });
});

// --- 2. Der Stapel, vorwaerts wie rueckwaerts --------------------------------
//
// Nachbau der Serverschleife: `lieseBeleg` ruft je Blatt `sucheAnschluss`, die
// haelt es gegen die offenen Dokumente der Station, und `gehoertDazu` urteilt.
// Ohne Datenbank und ohne Modell — die Entscheidung ist rein.

type Aufnahme = { id: string; text: string };
type Abgelegt = {
  id: string; teil_von: string | null; seite: number; seiten_erwartet: number | null; text: string;
};

function stapelDurchlaufen(stapel: Aufnahme[], art: string | null): Abgelegt[] {
  const abgelegt: Abgelegt[] = [];
  const gelockert = (GELOCKERTE_ARTEN as readonly string[]).includes(art ?? '');

  const alsKopf = (a: Aufnahme): Abgelegt => ({
    id: a.id, teil_von: null, seite: 1,
    seiten_erwartet: seitenangabe(a.text)?.von ?? null, text: a.text,
  });

  for (const aufnahme of stapel) {
    if (abgelegt.length === 0) {
      abgelegt.push(alsKopf(aufnahme));
      continue;
    }

    // Die Koepfe der offenen Dokumente, der unmittelbare Vorgaenger zuerst.
    const vorgaenger = abgelegt[abgelegt.length - 1];
    const kopfIds = [vorgaenger.teil_von ?? vorgaenger.id];
    for (let i = abgelegt.length - 1; i >= 0; i -= 1) {
      const id = abgelegt[i].teil_von ?? abgelegt[i].id;
      if (!kopfIds.includes(id)) kopfIds.push(id);
    }

    let angeschlossen = false;

    for (const kopfId of kopfIds) {
      const kopf = abgelegt.find((z) => z.id === kopfId);
      if (kopf === undefined) continue;

      const seiten = abgelegt
        .filter((z) => z.id === kopfId || z.teil_von === kopfId)
        .sort((a, b) => a.seite - b.seite);
      const texte = seiten.map((s) => s.text);

      const offenes: Offenes = {
        seiten: texte,
        seitenErwartet: kopf.seiten_erwartet,
        kennung: kennung(texte[0] ?? null),
        wohnung: wohnungskennung(texte[0] ?? null),
        art,
        gedruckt: texte.map((t) => seitenangabe(t)?.seite ?? null),
      };

      const urteil = gehoertDazu(offenes, aufnahme.text);

      if (urteil.anschluss) {
        if (urteil.vorne) {
          // Umhaengen, wie `haengeUm`: das neue Blatt und die bisherigen
          // werden nach ihrer gedruckten Seitenzahl geordnet, das erste wird
          // Kopf, der Rest haengt sich daran.
          const neu: Abgelegt = {
            id: aufnahme.id, teil_von: null, seite: 1,
            seiten_erwartet: kopf.seiten_erwartet, text: aufnahme.text,
          };
          const zusammen = [neu, ...seiten];
          const OHNE = 1000;
          const geordnet = zusammen
            .map((z, i) => ({ z, k: seitenangabe(z.text)?.seite ?? OHNE + i }))
            .sort((a, b) => a.k - b.k)
            .map((x) => x.z);

          const neuerKopf = geordnet[0];
          const erwartet = kopf.seiten_erwartet;
          for (const z of abgelegt) {
            if (z.id === neuerKopf.id) {
              z.teil_von = null; z.seite = 1; z.seiten_erwartet = erwartet;
            }
          }
          abgelegt.push(neu);
          geordnet.forEach((z, i) => {
            const zeile = abgelegt.find((x) => x.id === z.id);
            if (zeile === undefined) return;
            if (i === 0) {
              zeile.teil_von = null; zeile.seite = 1; zeile.seiten_erwartet = erwartet;
            } else {
              zeile.teil_von = neuerKopf.id; zeile.seite = i + 1; zeile.seiten_erwartet = null;
            }
          });
        } else {
          abgelegt.push({
            id: aufnahme.id, teil_von: kopfId, seite: urteil.seite ?? seiten.length + 1,
            seiten_erwartet: null, text: aufnahme.text,
          });
        }
        angeschlossen = true;
        break;
      }

      if (!gelockert) break;
    }

    if (!angeschlossen) abgelegt.push(alsKopf(aufnahme));
  }

  return abgelegt;
}

/** Wieviele Dokumente daraus geworden sind. Die Belegliste fuehrt nur Koepfe. */
const dokumente = (abgelegt: Abgelegt[]): number =>
  abgelegt.filter((z) => z.teil_von === null).length;

/** Die Blaetter eines Dokuments in der Reihenfolge, die sie bekommen haben. */
function leserichtung(abgelegt: Abgelegt[]): string[] {
  const kopf = abgelegt.find((z) => z.teil_von === null);
  if (kopf === undefined) return [];
  return abgelegt
    .filter((z) => z.id === kopf.id || z.teil_von === kopf.id)
    .sort((a, b) => a.seite - b.seite)
    .map((z) => z.id);
}

/**
 * Der Vordruck vom 2026-09-11, an dem ADR 0088 gemessen hat: Blaetter mit
 * Seitenangabe, durchlaufender Paragraphenfolge und wiederholter Fusszeile.
 */
const FUSSZEILE = 'Verlag fuer Hausbesitzer GmbH, Vordruck M-14, Stand Januar 2019';

const vordruck = (blaetter: number): Aufnahme[] =>
  Array.from({ length: blaetter }, (_, i) => ({
    id: `blatt-${i + 1}`,
    text: `# § ${i + 1} Ueberschrift des Abschnitts\n`
      + `Die Vertragsparteien vereinbaren fuer diesen Abschnitt die nachstehenden Bedingungen.\n`
      + `Seite ${i + 1} von ${blaetter}\n${FUSSZEILE}`,
  }));

describe('Ein Mietvertrag in Leserichtung', () => {
  it('wird ein Dokument', () => {
    const abgelegt = stapelDurchlaufen(vordruck(11), 'mietvertrag');
    expect(dokumente(abgelegt)).toBe(1);
    expect(abgelegt.filter((z) => z.teil_von !== null)).toHaveLength(10);
  });

  it('steht in der Reihenfolge, in der er gelesen wird', () => {
    expect(leserichtung(stapelDurchlaufen(vordruck(5), 'mietvertrag')))
      .toEqual(['blatt-1', 'blatt-2', 'blatt-3', 'blatt-4', 'blatt-5']);
  });
});

describe('Ein Mietvertrag, von unten nach oben ausgewaehlt', () => {
  // Der gemeldete Fall. Vor ADR 0115 ergab derselbe Stapel zehn Dokumente
  // statt eines.

  it('wird trotzdem ein Dokument', () => {
    const abgelegt = stapelDurchlaufen([...vordruck(11)].reverse(), 'mietvertrag');
    expect(dokumente(abgelegt)).toBe(1);
  });

  it('steht hinterher in der richtigen Reihenfolge', () => {
    // Nicht nur zusammen, sondern auch herum: die gedruckte Seitenangabe
    // bestimmt den Platz, und Seite 1 ist der Kopf — auch wenn sie zuletzt
    // angekommen ist. ADR 0115, Frage 2.
    expect(leserichtung(stapelDurchlaufen([...vordruck(5)].reverse(), 'mietvertrag')))
      .toEqual(['blatt-1', 'blatt-2', 'blatt-3', 'blatt-4', 'blatt-5']);
  });

  it('macht auch aus vier Dokumenten wieder vier', () => {
    const vier = ['A', 'B', 'C', 'D'].flatMap((name) =>
      vordruck(3).map((a) => ({ ...a, id: `${name}-${a.id}` })));
    expect(dokumente(stapelDurchlaufen(vier, 'mietvertrag'))).toBe(4);
    expect(dokumente(stapelDurchlaufen([...vier].reverse(), 'mietvertrag'))).toBe(4);
  });
});

describe('Die eigene Betriebskostenabrechnung', () => {
  it('ist ebenfalls gelockert', () => {
    const abgelegt = stapelDurchlaufen([...vordruck(6)].reverse(), 'eigene_abrechnung');
    expect(dokumente(abgelegt)).toBe(1);
  });

  it('bleibt trotzdem je Wohnung getrennt', () => {
    // Der Riegel aus ADR 0098 schlaegt jedes Merkmal, auch das gelockerte.
    // Sechs Blaetter desselben Hauses duerfen nicht zu einem Dokument werden,
    // nur weil sie dieselbe Seitenzahl ankuendigen.
    const je = (whg: string, seite: number) => ({
      id: `whg${whg}-s${seite}`,
      text: `Betriebskostenabrechnung 2023\nWohnung Nr. ${whg}\n`
        + `Heizung, Wasser, Muellabfuhr und Grundsteuer je Einheit abgerechnet.\n`
        + `Seite ${seite} von 2\n${FUSSZEILE}`,
    });
    const zwei = [je('1', 1), je('1', 2), je('2', 1), je('2', 2)];
    expect(dokumente(stapelDurchlaufen(zwei, 'eigene_abrechnung'))).toBe(2);
  });

  it('trennt, wenn dieselbe Seite zweimal kommt', () => {
    // Der Widerspruch, der an die Stelle des alten tritt: zwei Blaetter, die
    // beide Seite 2 von 3 sein wollen, sind zwei Dokumente.
    const drei = vordruck(3);
    const doppelt = [drei[0], drei[1], { ...drei[1], id: 'nochmal-zwei' }];
    const abgelegt = stapelDurchlaufen(doppelt, 'mietvertrag');
    expect(dokumente(abgelegt)).toBe(2);
  });
});

describe('Die uebrigen Arten bleiben streng', () => {
  // ADR 0115, Frage 3: gelockert wird nur fuer Mietvertrag und eigene
  // Abrechnung. Bei einer Rechnung bleibt es bei "im Zweifel wird getrennt",
  // und das ist eine Zusage und kein Rest: ein zu gross geratenes Dokument
  // kann dort Betraege vermischen, und die Abrechnung summiert ungefiltert.

  it('fuehren einen umgekehrten Stapel nicht zusammen', () => {
    const abgelegt = stapelDurchlaufen([...vordruck(11)].reverse(), 'rechnung');
    expect(dokumente(abgelegt)).toBe(10);
  });

  it('gilt auch fuer ein Blatt ohne eingeordnete Art', () => {
    const abgelegt = stapelDurchlaufen([...vordruck(11)].reverse(), null);
    expect(dokumente(abgelegt)).toBe(10);
  });

  it('lassen die Seitenangabe weiter den Widerspruch sein', () => {
    const elf = vordruck(11);
    const urteil = gehoertDazu(
      {
        seiten: [elf[10].text], seitenErwartet: 11, kennung: null, wohnung: null,
        art: 'rechnung', gedruckt: [11],
      },
      elf[9].text,
    );
    expect(urteil.anschluss).toBe(false);
    expect(urteil.trenngrund).toBe('eigener_anfang');
    expect(urteil.befund).toContain('Seite 10 von 11; erwartet war Seite 2 von 11');
  });

  it('kommen in Leserichtung weiterhin zusammen', () => {
    // Die Lockerung nimmt den strengen Arten nichts weg: ein ordentlich
    // hochgeladener Stapel wird nach wie vor ein Dokument.
    expect(dokumente(stapelDurchlaufen(vordruck(11), 'rechnung'))).toBe(1);
  });
});
