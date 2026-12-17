/**
 * Welche Vermerke eine Sache mit Betrag verbraucht. Rein. ADR 0339, #927,
 * #1150, #1370.
 *
 * Zwei Wege brauchen dieselbe Regel: die Uebernahme eines Vertrags, die die
 * Vermerke aus dem Vorschlag vor dem Schreiben filtert, und seit #1370 das
 * Speichern im Schritt Mieter, das gespeicherte Vermerke der Wohnung
 * verbraucht, wenn dort eine neue Sache mit Betrag entsteht
 * (`planeVermerkverbrauch` in lib/server/stammdaten.ts).
 */
import type { Mietsacheneingabe } from './vertrag.ts';

/** Was die Regel von einem Vermerk wissen muss. */
export type Vermerkangaben = {
  art_code: string;
  nummer: string | null;
  bezeichnung: string | null;
  anzahl: number | null;
};

/**
 * Die Vermerke ohne die, aus denen der Vermieter eine Sache mit Betrag gemacht
 * hat. Rein. #927, #1150, Lasse am 2026-10-16: am Vermerk laesst sich ein
 * Betrag eintragen, und mit Betrag wird daraus bei der Uebernahme eine Sache
 * (ADR 0339: angelegt wird, was eigenes Geld kostet). Die Maske schickt die
 * Sache dann in `mietverhaeltnis.mietsachen`, mit Art, Nummer und Betrag; der
 * Vermerk dazu entfaellt, sonst stuende die Garage zweimal da.
 *
 * Jede Sache mit Betrag ueber 0 verbraucht hoechstens **einen** Vermerk
 * derselben Art (Durchsicht zu #1150, Befund 4). Traegt er eine Anzahl ueber
 * 1 („2 Stellplaetze“), sinkt sie um eins, statt dass er wegfaellt. Nennen
 * beide eine Nummer, muss sie passen, und ein solcher Vermerk geht vor; fehlt
 * sie auf einer Seite, wird genau ein Vermerk verbraucht, der erste. Bei
 * `sonstiges` zaehlt dieselbe Bezeichnung. Eine Sache ohne Betrag ueber 0
 * zaehlt nicht; sie wird selbst ein Vermerk (`planeMietsachen`).
 */
export function vermerkeOhneSachen<V extends Vermerkangaben>(
  vermerke: readonly V[],
  sachen: readonly Pick<Mietsacheneingabe, 'art_code' | 'bezeichnung' | 'nummer' | 'betraege'>[],
): V[] {
  const gleich = (a: string | null | undefined, b: string | null | undefined) =>
    (a ?? '').trim().toLowerCase() === (b ?? '').trim().toLowerCase();
  const offen: (V | null)[] = [...vermerke];
  for (const s of sachen) {
    if (!(s.betraege ?? []).some((b) => b.betrag_cent > 0)) continue;
    const passt = (v: V | null): v is V => v !== null && v.art_code === s.art_code && (v.art_code === 'sonstiges'
      ? gleich(s.bezeichnung, v.bezeichnung)
      : !v.nummer || !s.nummer || gleich(s.nummer, v.nummer));
    // Dieselbe Nummer zuerst, sonst der erste, der passt.
    let i = s.nummer ? offen.findIndex((v) => passt(v) && !!v.nummer && gleich(v.nummer, s.nummer)) : -1;
    if (i < 0) i = offen.findIndex(passt);
    if (i < 0) continue;
    const v = offen[i]!;
    offen[i] = v.anzahl !== null && v.anzahl > 1 ? { ...v, anzahl: v.anzahl - 1 } : null;
  }
  return offen.filter((v): v is V => v !== null);
}
