import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

/* ===========================================================================
   Die Regel aus docs/oberflaeche/designsystem.md, maschinell.

   "Erklaerungen stehen hinter einem Knopf, nie offen auf der Seite." Sie stand
   ab dem 2026-09-14 als Absprache da und ist zweimal gebrochen worden, beide
   Male von Code, der nach ihr entstanden ist: der Abrechnungslauf trug unter
   jeder Ueberschrift wieder eine Einleitung, und die Karte "Umlagepraxis" auf
   der Objektseite ebenso. Eine Regel ohne Pruefung haelt nur, wer sie liest.

   **Was hier geprueft wird, ist eine Form und keine Bedeutung.** Ob ein Satz
   erklaert oder einen Zustand nennt, entscheidet kein Skript. Geprueft wird
   das Muster, an dem es zweimal schiefgegangen ist: auf eine Ueberschrift
   folgt unmittelbar ein grauer Absatz. Wer das braucht, traegt es unten ein
   und schreibt dazu, warum - und genau dieser Eintrag ist der Moment, in dem
   jemand die Entscheidung trifft, statt sie zu vergessen.

   **Was hier bewusst nicht geprueft wird:** `title` an einem Element, das kein
   Knopf ist. Das war der zweite Fehler (die Positionstabelle trug ihre
   Erklaerung als Hover-Tooltip), aber `title` ist an einem `iframe` und an
   einer Ziehflaeche richtig und noetig. Eine Pruefung dafuer braeuchte eine
   Ausnahmeliste, die laenger waere als ihr Ertrag. Sie steht als Moeglichkeit
   hier und nicht als Code.
   =========================================================================== */

/** Ein grauer Absatz: die beiden Klassen, mit denen Erklaerungen gesetzt sind. */
const ERKLAEREND = /className=\{?["`][^"`]*(lesetext|text-text\/60)/;

/**
 * Wo ein Absatz unter einer Ueberschrift stehen darf, und warum.
 *
 * Der Schluessel ist Datei und Ueberschriftszeile im Wortlaut. Aendert jemand
 * die Ueberschrift, faellt der Eintrag auf - und das ist richtig so: dann ist
 * die Entscheidung neu zu treffen.
 */
const ERLAUBT: { datei: string; ueberschrift: string; grund: string }[] = [
  {
    datei: 'app/(anwendung)/finanzen/bewertungen/[id]/page.tsx',
    ueberschrift: '<h2 className="text-h3">Cashflow nach Steuern, Jahr für Jahr</h2>',
    grund: 'Daten: ab welchem Jahr etwas übrig bleibt und wie viel bis dahin zugezahlt wird (ADR 0349).',
  },
  {
    datei: 'app/(anwendung)/finanzen/bewertungen/[id]/page.tsx',
    ueberschrift: '<h2 className="text-h3">Was Ihnen gehört</h2>',
    grund: 'Daten: das Vermögen nach zehn und nach dreißig Jahren (ADR 0349).',
  },
  {
    datei: 'app/einrichtung/abschluss/page.tsx',
    ueberschrift: '<h2 className={"text-fliess font-medium" + (anschriftGrund ? "" : " truncate")}><Markiert grund={anschriftGrund}>{anschrift || objekt.bezeichnung}</Markiert></h2>',
    grund: 'Daten: die zweite Zeile der Anschrift, Postleitzahl und Ort des Hauses.',
  },
  {
    datei: 'components/umsatzliste.tsx',
    ueberschrift: '<h2 className="text-h3">{titel}</h2>',
    grund: 'Leerzustand der Hinweiskarte: was fehlt, mit der Handlung daneben.',
  },
  {
    datei: 'app/(anwendung)/objekte/page.tsx',
    ueberschrift: '<h3>Noch kein Objekt angelegt</h3>',
    grund: 'Leerzustand der Liste.',
  },
  {
    datei: 'app/(anwendung)/finanzen/page.tsx',
    ueberschrift: '<h3>Noch kein Objekt angelegt</h3>',
    grund: 'Leerzustand der Uebersicht. Nennt den Weg, nicht den Zweck der Seite.',
  },
  {
    datei: 'app/(anwendung)/finanzen/[id]/page.tsx',
    ueberschrift: '<h3 className="px-a1">Finanzierung</h3>',
    grund: 'Zustand: Kaufpreis und Zahl der Darlehen, beides aus den Daten.',
  },
  {
    datei: 'components/tour/rundgang.tsx',
    ueberschrift: '</h2>',
    grund: 'Der Rundgang ist die Erklaerung. Seine Karten tragen ihren Text offen, sonst zeigt er nichts.',
  },
];

function dateien(ordner: string, treffer: string[] = []): string[] {
  for (const eintrag of readdirSync(ordner)) {
    const pfad = join(ordner, eintrag);
    if (statSync(pfad).isDirectory()) dateien(pfad, treffer);
    else if (pfad.endsWith('.tsx')) treffer.push(pfad);
  }
  return treffer;
}

type Fund = { datei: string; zeile: number; ueberschrift: string };

/**
 * Jede Stelle, an der auf eine Ueberschrift ein grauer Absatz folgt.
 *
 * Kommentare und Leerzeilen dazwischen zaehlen nicht als Trennung: sie stehen
 * oft genau dort, wo jemand die Ausnahme begruendet hat.
 */
function grauerAbsatzAb(zeilen: string[], ab: number): boolean {
  for (let j = ab; j < Math.min(ab + 3, zeilen.length); j++) {
    const naechste = zeilen[j].trim();
    if (naechste === '' || naechste.startsWith('{/*') || naechste.startsWith('*')) continue;
    return naechste.startsWith('<p') && ERKLAEREND.test(naechste);
  }
  return false;
}

/**
 * Wo eine `<Ueberschrift …/>` endet, und wie sie heisst.
 *
 * Der Baustein kam am 2026-09-15 dazu und war fuer diese Pruefung zuerst
 * unsichtbar: er schreibt kein `</h3>` in den Quelltext. Eine Seite haette
 * danach wieder einen offenen Absatz unter eine Ueberschrift setzen koennen,
 * ohne dass es auffaellt. Gefunden am 2026-09-18 beim Umbau selbst.
 */
function ueberschriftsblock(zeilen: string[], ab: number): { ende: number; titel: string } | null {
  let titel = '';
  for (let j = ab; j < Math.min(ab + 20, zeilen.length); j++) {
    const treffer = zeilen[j].match(/titel="([^"]+)"/);
    if (treffer && !titel) titel = treffer[1];
    if (zeilen[j].trim().endsWith('/>')) return { ende: j, titel };
  }
  return null;
}

function funde(): Fund[] {
  const gefunden: Fund[] = [];
  for (const datei of [...dateien('app'), ...dateien('components')]) {
    const zeilen = readFileSync(datei, 'utf8').split('\n');
    zeilen.forEach((zeile, i) => {
      if (/<\/h[23]>/.test(zeile)) {
        if (grauerAbsatzAb(zeilen, i + 1)) {
          gefunden.push({ datei, zeile: i + 1, ueberschrift: zeile.trim() });
        }
        return;
      }
      if (!zeile.trim().startsWith('<Ueberschrift')) return;
      const block = ueberschriftsblock(zeilen, i);
      if (block && grauerAbsatzAb(zeilen, block.ende + 1)) {
        gefunden.push({ datei, zeile: i + 1, ueberschrift: `<Ueberschrift titel="${block.titel}">` });
      }
    });
  }
  return gefunden;
}

describe('Erklaerungen stehen hinter einem Knopf', () => {
  it('setzt keinen grauen Absatz unter eine Ueberschrift, der nicht eingetragen ist', () => {
    const unbekannt = funde().filter(
      (f) => !ERLAUBT.some((e) => e.datei === f.datei && e.ueberschrift === f.ueberschrift),
    );
    expect(
      unbekannt.map((f) => `${f.datei}:${f.zeile}  ${f.ueberschrift}`),
      'Ein Absatz direkt unter einer Ueberschrift. Nennt er eine Erklaerung, gehoert '
        + 'er in `info` an `Ueberschrift`, `Abschnitt`, `Feld` oder `Liste`, oder in einen '
        + '`Aufklapper`. Nennt er einen Zustand, traegt ihn in ERLAUBT ein, mit Grund.',
    ).toEqual([]);
  });

  it('fuehrt keinen Eintrag, den es nicht mehr gibt', () => {
    const alle = funde();
    const veraltet = ERLAUBT.filter(
      (e) => !alle.some((f) => f.datei === e.datei && f.ueberschrift === e.ueberschrift),
    );
    expect(
      veraltet.map((e) => `${e.datei}  ${e.ueberschrift}`),
      'Diese Ausnahme trifft auf nichts mehr zu. Eine Liste, die Erledigtes mitfuehrt, '
        + 'wird irgendwann nicht mehr gelesen.',
    ).toEqual([]);
  });

  it('begruendet jede Ausnahme', () => {
    expect(ERLAUBT.filter((e) => e.grund.trim().length < 10)).toEqual([]);
  });
});

/* ===========================================================================
   Kein erfundener Anlass, seit dem 2026-09-18.

   Ein Info-Knopf haengt an einem Feld oder an einer Ueberschrift, die ohnehin
   dasteht. Eine Frage zu erfinden, nur um eine Erklaerung unterzubringen,
   macht aus einer Arbeitsseite ein FAQ - und der Vermieter liest eine Frage,
   die er nicht gestellt hat. Rueckmeldung des Projektinhabers nach dem
   Durchgang vom 2026-09-18; damals standen neun solcher Aufklapper im Produkt.

   Der `Aufklapper` selbst bleibt als Baustein: auf der Hilfeseite ist die
   Frage echt, dort stellt sie der Nutzer.
   =========================================================================== */
const AUFKLAPPER_ERLAUBT = [
  {
    datei: 'app/(anwendung)/hilfe/page.tsx',
    grund: 'Die Hilfeseite ist die Sammlung der Fragen. Dort ist die Frage der Inhalt.',
  },
];

describe('Ein Info-Knopf braucht einen Anlass, der ohnehin dasteht', () => {
  it('erfindet ausserhalb der Hilfe keine Frage', () => {
    const treffer: string[] = [];
    for (const datei of [...dateien('app'), ...dateien('components')]) {
      if (AUFKLAPPER_ERLAUBT.some((a) => a.datei === datei)) continue;
      readFileSync(datei, 'utf8')
        .split('\n')
        .forEach((zeile, i) => {
          if (zeile.includes('<Aufklapper')) treffer.push(`${datei}:${i + 1}`);
        });
    }
    expect(
      treffer,
      'Ein Aufklapper stellt eine Frage, die sich die Seite selbst ausgedacht hat. Die '
        + 'Erklaerung gehoert als `info` an ein Feld oder an eine vorhandene Ueberschrift, '
        + 'oder sie faellt weg.',
    ).toEqual([]);
  });
});
