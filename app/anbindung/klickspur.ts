import { KLICKSPUR_GRENZEN, klickereignisOhnePasswort, type Klickereignis, type Klickpaket } from "@/lib/vertrag";

/* ===========================================================================
   Die Klickspur im Browser (ADR 0441, #1428): was ein Konto im System tut,
   gesammelt und in Paketen an den Server.

   Hier liegt nur der Kern ohne Bildschirm: die Kennung der Sitzung, der
   Puffer und das Schnueren der Pakete. Was festgehalten wird, greift
   components/klickspur.tsx ab; die Wartezeit auf den Server merkt sich die
   Anbindung selbst (app/anbindung/http.ts).

   Drei Regeln, die hier und nicht an jeder Stelle einzeln gelten:
   - **Nie aus einem Passwortfeld.** Ein Ereignis mit `feldtyp: "password"`
     oder an einem Feld, dessen Beschriftung ein Passwort nennt, verliert
     `zeichen`, `wert` und `text`, bevor es in den Puffer geht (ADR 0441,
     Punkt 3; #1548: mit „Passwort anzeigen“ ist das Feld ein Textfeld).
     Der Server tut dasselbe noch einmal (`klickereignisOhnePasswort`).
   - **Nie blockieren.** Der Puffer waechst nicht ohne Grenze; was darueber
     hinausgeht, faellt vorne weg.
   - **Eine Sitzung je Reiter.** Kennung und laufende Nummer liegen im
     `sessionStorage`, damit ein Neuladen dieselbe Sitzung fortsetzt.
   =========================================================================== */

const SITZUNG = "hausverwaltung.klickspur.sitzung";
const FOLGE = "hausverwaltung.klickspur.folge";

/* Hoechstens so viele Ereignisse warten auf das Senden. Bei einem Paket alle
   paar Sekunden reicht das fuer Minuten ohne Netz. */
const PUFFER_HOECHSTENS = KLICKSPUR_GRENZEN.ereignisseJePaket * 5;

let puffer: Klickereignis[] = [];
/* Das letzte Paket, das der Server angenommen hat: das Feedback verweist
   darauf (ADR 0442, #1429), damit die Klicks davor zu sehen sind. */
let zuletzt: { sitzung: string; folge: number } | null = null;
let sitzungOhneSpeicher: string | null = null;
let folgeOhneSpeicher = 0;

function neueKennung(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  /* Nur ohne randomUUID (alter Browser, Test): eine Kennung derselben Form. */
  return "xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx".replace(/x/g, () => Math.floor(Math.random() * 16).toString(16));
}

/* Die Kennung dieser Sitzung im Browser, fuer Pakete und die Kopfzeile
   `x-klickspur-sitzung` an jeder Anfrage. */
export function klickspurSitzung(): string {
  try {
    const da = window.sessionStorage.getItem(SITZUNG);
    if (da) return da;
    const neu = neueKennung();
    window.sessionStorage.setItem(SITZUNG, neu);
    return neu;
  } catch {
    sitzungOhneSpeicher ??= neueKennung();
    return sitzungOhneSpeicher;
  }
}

function naechsteFolge(): number {
  try {
    const n = Number(window.sessionStorage.getItem(FOLGE) ?? "0") || 0;
    window.sessionStorage.setItem(FOLGE, String(n + 1));
    return n;
  } catch {
    return folgeOhneSpeicher++;
  }
}

/* Ein Ereignis in den Puffer. Ohne Fenster (am Server) nichts. */
export function klickspurMerken(art: string, angaben: Record<string, unknown> = {}): void {
  if (typeof window === "undefined") return;
  const e = klickereignisOhnePasswort({ ...angaben, t: Date.now(), art });
  puffer.push(e);
  if (puffer.length > PUFFER_HOECHSTENS) puffer = puffer.slice(puffer.length - PUFFER_HOECHSTENS);
}

const groesse = (wert: unknown) => new TextEncoder().encode(JSON.stringify(wert)).length;

/* Nimmt alles aus dem Puffer und schnuert Pakete, jedes hoechstens
   `bytes` gross und mit hoechstens `KLICKSPUR_GRENZEN.ereignisseJePaket`
   Ereignissen. Jedes Paket bekommt die naechste laufende Nummer; geht eines
   verloren, steht am Server eine Luecke. Ein einzelnes Ereignis, das allein
   schon zu gross ist, faellt weg. */
export function paketeZiehen(bytes: number = KLICKSPUR_GRENZEN.bytesJePaket): Klickpaket[] {
  const alle = puffer;
  puffer = [];
  if (alle.length === 0) return [];
  const sitzung = klickspurSitzung();
  /* Platz fuer Kennung, Nummer und Klammern des Pakets. */
  const rahmen = groesse({ sitzung, folge: Number.MAX_SAFE_INTEGER, ereignisse: [] });
  const pakete: Klickpaket[] = [];
  let ereignisse: Klickereignis[] = [];
  let belegt = rahmen;
  for (const e of alle) {
    const g = groesse(e) + 1;
    if (rahmen + g > bytes) continue;
    if (ereignisse.length >= KLICKSPUR_GRENZEN.ereignisseJePaket || belegt + g > bytes) {
      pakete.push({ sitzung, folge: naechsteFolge(), ereignisse });
      ereignisse = [];
      belegt = rahmen;
    }
    ereignisse.push(e);
    belegt += g;
  }
  if (ereignisse.length > 0) pakete.push({ sitzung, folge: naechsteFolge(), ereignisse });
  return pakete;
}

/* Ein Paket ist angekommen. */
export function klickspurGesendet(paket: Pick<Klickpaket, "sitzung" | "folge">): void {
  if (zuletzt === null || zuletzt.sitzung !== paket.sitzung || paket.folge > zuletzt.folge) zuletzt = { sitzung: paket.sitzung, folge: paket.folge };
}

/* Sitzung und Folge des letzten angekommenen Pakets, oder null. */
export function letztesKlickpaket(): { sitzung: string; folge: number } | null {
  return zuletzt;
}

/* Nur fuer Tests: was gerade wartet, und ein leerer Anfang. */
export function klickspurPuffer(): readonly Klickereignis[] {
  return puffer;
}
export function klickspurZuruecksetzen(): void {
  puffer = [];
  zuletzt = null;
  sitzungOhneSpeicher = null;
  folgeOhneSpeicher = 0;
}
