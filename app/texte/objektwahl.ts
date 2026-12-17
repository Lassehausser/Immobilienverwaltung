import type { Objekt } from "@/app/anbindung";
import { einheitName } from "@/app/texte/einheitwahl";

/* ===========================================================================
   Wie ein Objekt in einer Auswahl heisst, wenn zwei an derselben Anschrift
   stehen.

   Seit ADR 0147 darf es Vorderhaus und Hinterhaus geben: zwei Objekte mit
   derselben Strasse, Hausnummer und Postleitzahl. In jeder Liste sahen sie
   gleich aus, und wer die Rechnung ins falsche Objekt legte, merkte es nicht
   (Issue #286). Der Server gibt der Oberflaeche keine Stellennummer mit -
   `anschrift_nr` steht nur in der Datenbank -, also unterscheidet diese
   Datei mit dem, was der Vermieter selbst kennt: seinen Einheiten.

   Verglichen wird wie in components/objektformular.tsx und am Server
   (lib/anschrift.ts): getrimmt, ohne Gross- und Kleinschreibung. Kein
   Rechnen, nur Nachsehen. → ADR 0177
   =========================================================================== */

const teil = (s: string) => s.trim().replace(/\s+/g, " ").toLowerCase();

/* Ob `stueck` in `text` steht, ohne dass davor oder dahinter ein Buchstabe
   oder eine Ziffer anschliesst. */
const enthaeltWoerter = (text: string, stueck: string) =>
  new RegExp(`(^|[^\\p{L}\\p{N}])${stueck.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}($|[^\\p{L}\\p{N}])`, "u").test(text);

/** Die Vergleichsform einer Anschrift; null, solange sie unvollstaendig ist. */
export function anschriftsschluessel(a: { strasse: string; hausnummer: string; plz: string }): string | null {
  const strasse = teil(a.strasse);
  const hausnummer = teil(a.hausnummer);
  const plz = teil(a.plz);
  if (strasse === "" || hausnummer === "" || plz === "") return null;
  return `${strasse}|${hausnummer}|${plz}`;
}

/** Strasse und Hausnummer, der Name eines Objekts ohne eigenen Namen. */
export function strasseUndNummer(o: { strasse: string; hausnummer: string }): string {
  return `${o.strasse.trim()} ${o.hausnummer.trim()}`.trim();
}

/**
 * Der Name, den der Vermieter dem Objekt selbst gegeben hat, sonst null.
 *
 * Es gibt dafuer keine eigene Spalte: `objekt.bezeichnung` traegt Strasse und
 * Hausnummer, solange niemand etwas anderes eingetragen hat. Weicht sie davon
 * ab, ist sie ein eigener Name - auch bei Objekten, die vor dem 2026-09-08
 * mit einem frei gewaehlten Namen angelegt wurden. → ADR 0177, Issue #286
 */
export function eigenerName(o: { bezeichnung: string; strasse: string; hausnummer: string }): string | null {
  const name = o.bezeichnung.trim();
  return name !== "" && teil(name) !== teil(strasseUndNummer(o)) ? name : null;
}

/**
 * Wie ein Objekt heisst: der eigene Name vor der Anschrift, sonst die
 * Anschrift. Die Anschrift bleibt immer sichtbar, damit zwei Objekte, die der
 * Vermieter gleich genannt hat, an ihr unterscheidbar bleiben. → ADR 0177
 */
export function objektTitel(o: { bezeichnung: string; strasse: string; hausnummer: string }): string {
  const name = eigenerName(o);
  const anschrift = strasseUndNummer(o);
  if (name === null) return anschrift || o.bezeichnung.trim();
  /* Steht die Anschrift schon im Namen („Musterweg 4, Hinterhaus“), kommt sie
     nicht noch einmal dahinter (Lasse, 2026-11-05). Als ganze Woerter: in
     „Haus Musterweg 40“ steht „Musterweg 4“ nur als Zeichenfolge, und der
     Titel zeigte sonst auf das falsche Haus (Nico in #1576). */
  if (anschrift && enthaeltWoerter(teil(name), teil(anschrift))) return name;
  return anschrift ? `${name}, ${anschrift}` : name;
}

/** Alle Objekte des Bestandes, die an dieser Anschrift stehen. */
export function objekteAnAnschrift(
  alle: readonly Objekt[],
  anschrift: { strasse: string; hausnummer: string; plz: string },
): Objekt[] {
  const s = anschriftsschluessel(anschrift);
  if (s === null) return [];
  return alle.filter((o) => anschriftsschluessel(o) === s);
}

/** Teilt dieses Objekt seine Anschrift mit einem anderen im Bestand? */
export function teiltAnschrift(o: Objekt, alle: readonly Objekt[]): boolean {
  const s = anschriftsschluessel(o);
  return s !== null && alle.some((x) => x.id !== o.id && anschriftsschluessel(x) === s);
}

/**
 * Der Text eines Objekts in einer Auswahl.
 *
 * Steht es allein an seiner Anschrift, genuegt sein Titel (`objektTitel`).
 * Teilt es sie, kommt dazu, woran der Vermieter es erkennt: wie viele
 * Einheiten es hat und wie die ersten heissen. Ein eigener Name, den kein
 * anderes Objekt an derselben Anschrift traegt, unterscheidet schon selbst
 * und braucht den Zusatz nicht.
 */
export function objektWahltext(o: Objekt, alle: readonly Objekt[], mitOrt = false): string {
  const ort = `${o.plz} ${o.ort}`.trim();
  const titel = objektTitel(o);
  const name = titel + (mitOrt && ort ? `, ${ort}` : "");
  if (!teiltAnschrift(o, alle)) return name;
  const andere = alle.filter((x) => x.id !== o.id && anschriftsschluessel(x) === anschriftsschluessel(o));
  if (andere.every((x) => teil(objektTitel(x)) !== teil(titel))) return name;
  const n = o.einheiten.length;
  const namen = o.einheiten
    .map((e, i) => einheitName(e.bezeichnung, i + 1))
    .slice(0, 2)
    .join(", ");
  const einheiten = n === 0 ? "noch ohne Einheit" : `${n} ${n === 1 ? "Einheit" : "Einheiten"}${namen ? `: ${namen}${n > 2 ? ", …" : ""}` : ""}`;
  return `${name} – ${einheiten}`;
}
