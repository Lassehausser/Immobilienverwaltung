// Die Liste bekannter Namen je Account. ADR 0389, Issues #910, #945, #918.
//
// **Warum es das gibt.** Ein Vertrag oder eine Abrechnung nennt einen Namen,
// der nicht zu den Profildaten passt, und die Pruefseite fragt, wer das ist.
// Bis zum 2026-10-16 lag die Antwort am Dokument (ADR 0256, ADR 0312 Punkt 6),
// und dieselbe Frage kam fuer jeden Vertrag und jede Abrechnung desselben
// Namens wieder: im Lauf vom 2026-10-08 vierzehn Profil-Speicherungen in gut
// zwei Minuten (#910), vier gleiche Absenderfragen hintereinander (#918,
// Notiz 37), und Nicos Sollwert „Hinweis einmal fuer alle Vertraege … sonst
// muss man 1000 mal bestaetigen“ (#945).
//
// Seit ADR 0389 gilt die Antwort je Name ueber alle Dokumente des Accounts,
// Vertraege wie Abrechnungen. Gemerkt wird sie in der Tabelle `bekannter_name`
// (Migration 0134), je Name eine Rolle:
//
//   bin_ich          das bin ich oder meine Gesellschaft, nur anders
//                    geschrieben; die Profildaten bleiben, wie sie sind
//   vertrete_ich     ein Vermieter, den ich vertrete; die Rolle steht am
//                    Namen des Vertretenen, in dessen Namen der Vertrag
//                    geschlossen ist. Der Vertreter („vertreten durch …“)
//                    wird erkannt, aber nie gemerkt und bekommt keine Rolle
//                    von selbst.
//   hausverwaltung   meine Hausverwaltung
//   frueherer_eigentuemer
//                    ein frueherer Eigentuemer; der Vertrag gilt weiter, und
//                    Vermieter ist heute, wer in den Profildaten steht. Seit
//                    ADR 0389 eine Antwort statt der zwei fast gleichen
//                    (#910).
//   fremd            jemand anderes; nicht mein Vertrag, nicht meine
//                    Abrechnung. Das Dokument steht im Archiv, und es
//                    entsteht nichts daraus. Ins Archiv geht nie etwas von
//                    selbst: nur auf diese Antwort, oder weil der Name schon
//                    so in der Liste steht.
//
// Der Vermieter kann einen Eintrag aendern oder entfernen
// (`/api/bekannte-namen`). Die Profildaten aendert keiner davon.
//
// Rein, ohne Abhaengigkeiten. Kein Modell entscheidet (Regel 3).

import {
  namensschluessel, vergleicheVermieter, type Vermieterlesung, type Vermieterprofil,
} from './personen.ts';

/** Die Rollen eines bekannten Namens, in der Reihenfolge der Antworten. */
export const NAMENSROLLEN = ['bin_ich', 'vertrete_ich', 'hausverwaltung', 'frueherer_eigentuemer', 'fremd'] as const;

export type Namensrolle = (typeof NAMENSROLLEN)[number];

export function istNamensrolle(wert: unknown): wert is Namensrolle {
  return typeof wert === 'string' && (NAMENSROLLEN as readonly string[]).includes(wert);
}

/** Ein Eintrag der Liste, so viel wie der Abgleich braucht. */
export type GemerkterName = {
  id: string;
  /** Der Name, wie er zuerst gelesen wurde: ohne Vertreter, ohne Anschrift. */
  name: string;
  /** `namensschluessel(name)`. */
  schluessel: string;
  rolle: Namensrolle;
  geaendert_am: string;
};

/**
 * Wie ein Name in der Liste steht: `genau` ist der Eintrag mit demselben
 * Schluessel (dieselben Namenswoerter, gleich in welcher Reihenfolge und mit
 * welchem Bindewort). Nur er gilt als bekannt, fuer jede Rolle.
 *
 * `aehnlich` ist sonst ein Eintrag, den die Regel aus ADR 0312, Punkt 2, als
 * denselben Namen erkennen wuerde (`vergleicheVermieter`, in beide
 * Richtungen): ein Lesefehler, ein Gesellschafter mehr oder weniger. Er gilt
 * nicht als bekannt, sondern nur als Vorbelegung der Frage (Durchsicht von C1,
 * Befund 1): „Hans Meier“ und „Hans Maier“, „Anna Mueller“ und „Hans und Anna
 * Mueller“, „Mueller GbR“ und „Hans Mueller“ koennen zwei Menschen sein, und
 * eine Rolle wie `fremd` legte sonst still einen fremden Vertrag ins Archiv.
 * Passen mehrere mit verschiedener Rolle, gibt es keine Vorbelegung.
 */
export function findeName(
  name: string | null | undefined,
  namen: readonly GemerkterName[],
): { genau: GemerkterName | null; aehnlich: GemerkterName | null } {
  const schluessel = namensschluessel(name);
  if (schluessel === '') return { genau: null, aehnlich: null };
  const genau = namen.find((n) => n.schluessel === schluessel) ?? null;
  if (genau) return { genau, aehnlich: null };
  const treffer = namen.filter((n) => vergleicheVermieter(name, { anzeigename: n.name })?.passt === true
    || vergleicheVermieter(n.name, { anzeigename: name })?.passt === true);
  const einig = treffer.length > 0 && treffer.every((n) => n.rolle === treffer[0].rolle);
  return { genau: null, aehnlich: einig ? treffer[0] : null };
}

/**
 * Was der Abgleich eines Namens ergibt:
 *
 * - `passt`: der Name nennt eine Partei der Profildaten (`vergleicheVermieter`).
 * - `bekannt`: er passt nicht, steht aber mit demselben Schluessel in der
 *   Liste; die Rolle sagt, wer es ist.
 * - `unterschied`: weder noch. Dann wird gefragt, mit einem aehnlichen
 *   Eintrag als Vorbelegung, wo es einen gibt.
 */
export type Abgleichergebnis = 'passt' | 'bekannt' | 'unterschied';

/**
 * Haelt einen Namen gegen die Profildaten und die Liste. ADR 0389.
 *
 * Null heisst: nichts zu vergleichen, wie bei `vergleicheVermieter` (kein
 * Name, keine Profildaten) und ohne Eintrag in der Liste. Der Eintrag geht
 * auch bei `passt` mit, damit die Oberflaeche zeigen kann, was gemerkt ist.
 */
export function gleicheNamenAb(
  name: string | null | undefined,
  profil: Vermieterprofil | null | undefined,
  namen: readonly GemerkterName[],
  lesung: Vermieterlesung | null = null,
): { ergebnis: Abgleichergebnis | null; eintrag: GemerkterName | null; aehnlich: GemerkterName | null } {
  const { genau, aehnlich } = findeName(name, namen);
  const vergleich = vergleicheVermieter(name, profil, lesung);
  if (vergleich?.passt) return { ergebnis: 'passt', eintrag: genau, aehnlich: null };
  if (genau) return { ergebnis: 'bekannt', eintrag: genau, aehnlich: null };
  return { ergebnis: vergleich === null ? null : 'unterschied', eintrag: null, aehnlich };
}
