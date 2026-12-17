// Klar gelesene Mieterhoehungsschreiben wendet die Software selbst an.
// ADR 0407, Punkt 2 (Lasse, 2026-10-20).
//
// Bis dahin wurde aus keinem Schreiben eine Stufe, ohne dass der Vermieter
// "Anwenden" drueckte (ADR 0227: "keine Miete aendert sich von selbst"). Seit
// ADR 0407 gilt fuer Schreiben, was AGENTS.md, Regel 9, fuer jedes gelesene
// Dokument sagt: klar gelesen ist fertig.
//
// Klar heisst hier, was die Belegseite schon vorauswaehlt: genau ein
// Mietverhaeltnis, zu dem Empfaenger, Anschrift und Datum passen
// (`vorauswahl`, ADR 0226), ein Stichtag ohne offene Frage, ein Betrag in
// Euro, kein Brief der Datei, dessen Anwendung unklar ist. Alles andere bleibt
// Aufgabe und steht auf dem Start.
//
// Angewendet wird nur, was noch in die Zeit reicht, die zaehlt. Ein Schreiben,
// das eine spaetere Stufe schon vor dem Stichtag aus ADR 0213 ueberholt hat,
// wird ohne Stufe erledigt; als einzelnes Schreiben stuft es die Einstufung
// ohnehin als `ueberholt` ins Archiv (lib/server/archiv.ts). Damit das gelingt,
// geht es je Datei vom juengsten Schreiben zum aeltesten: erst die neue Miete,
// dann zeigt sich, was sie ueberholt.
//
// Laeuft im Hintergrund nach dem Lesen (lib/server/lesen.ts) und nach der
// Uebernahme eines Vertrags, der ein Mietverhaeltnis anlegt, zu dem ein
// Schreiben jetzt passt. Wirft nie und kippt nichts, was davor geschah: ein
// Fehler geht auf die Serverkonsole, und das Schreiben bleibt Aufgabe.

import { stichtag as stichtagAus0213 } from '../beleg/wiedererkennung.ts';
import { ladeEinstufungen, ueberholtDurch } from './archiv.ts';
import { anpassungsvorschlag, wendeAnpassungAn, type Anpassungsvorschlag } from './mietanpassung.ts';
import { ladeObjektbaeume } from './stammdaten.ts';
import type { Angemeldet } from './supabase.ts';
import { heute } from './wiedererkennung.ts';
import type { Mietverhaeltnis } from '../vertrag.ts';

/** Hoechstens so viele Briefe je Datei; eine Datei mit mehr ist kein Normalfall. */
const BRIEFE_HOECHSTENS = 10;

/** Ob die Software diesen Vorschlag ohne Blick anwenden darf. Rein. */
export function klarGelesen(v: Anpassungsvorschlag): boolean {
  return v.vorauswahl !== null
    && v.gilt_ab !== null
    && !v.betrag_fehlt
    && (v.frage ?? null) === null
    && v.angewendet_unklar !== true;
}

/**
 * Die Reihenfolge der Dateien: das juengste Schreiben zuerst, damit ein
 * aelteres desselben Mietverhaeltnisses danach als ueberholt erkannt wird. Rein.
 */
export function reihenfolge<T extends { gilt_ab: string }>(dateien: readonly T[]): T[] {
  return [...dateien].sort((a, b) => b.gilt_ab.localeCompare(a.gilt_ab));
}

/** Wendet jedes klar gelesene, offene Schreiben an. Gibt die Koepfe zurueck, an denen etwas geschah. */
export async function wendeSchreibenSelbstAn(angemeldet: Angemeldet): Promise<string[]> {
  try {
    const liste = await ladeEinstufungen(angemeldet);
    if (!liste.ok) {
      console.error(`Schreiben selbst anwenden, Einstufung: ${liste.meldung}`);
      return [];
    }
    const offen = liste.einstufungen.filter((e) => !e.archiv && e.grund === 'aendert_miete');
    if (offen.length === 0) return [];

    const ersteVorschlaege: { beleg_id: string; gilt_ab: string }[] = [];
    for (const e of offen) {
      const v = await anpassungsvorschlag(angemeldet, e.beleg_id);
      if (!v.ok || !klarGelesen(v)) continue;
      ersteVorschlaege.push({ beleg_id: e.beleg_id, gilt_ab: v.gilt_ab! });
    }

    const grenze = stichtagAus0213(heute());
    const geschehen: string[] = [];
    for (const datei of reihenfolge(ersteVorschlaege)) {
      for (let brief = 0; brief < BRIEFE_HOECHSTENS; brief += 1) {
        const v = await anpassungsvorschlag(angemeldet, datei.beleg_id);
        if (!v.ok || !klarGelesen(v)) break;
        const mv = await mietverhaeltnis(angemeldet, v.vorauswahl!);
        if (mv === null) break;
        const angaben = ueberholtDurch(v.neu, v.gilt_ab!, mv, grenze) ? { ohne_stufe: true } : {};
        const angewendet = await wendeAnpassungAn(angemeldet, datei.beleg_id, v.vorauswahl, angaben, { ohneBlick: true });
        if (!angewendet.ok) {
          console.error(`Schreiben selbst anwenden, Dokument ${datei.beleg_id}: ${angewendet.meldung}`);
          break;
        }
        if (!geschehen.includes(datei.beleg_id)) geschehen.push(datei.beleg_id);
      }
    }
    return geschehen;
  } catch (ausnahme) {
    console.error('Schreiben selbst anwenden:', ausnahme);
    return [];
  }
}

/** Das Mietverhaeltnis mit seinen Stufen, frisch: eine eben angewendete Stufe zaehlt mit. */
async function mietverhaeltnis(angemeldet: Angemeldet, id: string): Promise<Mietverhaeltnis | null> {
  const baeume = await ladeObjektbaeume(angemeldet);
  if (!baeume.ok) return null;
  return baeume.objekte.flatMap((o) => o.einheiten.flatMap((e) => e.mietverhaeltnisse)).find((m) => m.id === id) ?? null;
}
