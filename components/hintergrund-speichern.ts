import { ApiFehler, type Belegentwurf } from "@/app/anbindung";
import { SERVERFEHLER_SATZ } from "@/app/texte/serverfehler";
import type { Mangel } from "@/lib/meldungen";

/* ===========================================================================
   Speichern im Hintergrund (#1195, ADR 0404).

   Nach „Übernehmen“ kann der Vermieter die Maske verlassen, waehrend der
   Server noch prueft. Was dann scheitert, darf nicht verloren gehen:

   - **Abgelehnt** (der Server nennt Maengel oder weist ab): die Rechnung
     bleibt in der Liste „zu prüfen“. Die rote Mitteilung geht nach sechs
     Sekunden; oeffnet man die Rechnung, stehen Angaben und Maengel wieder da.
   - **Ausgeblieben** (kein Netz, Serverfehler, Anmeldung abgelaufen): ob
     gespeichert ist, weiss niemand. Die rote Mitteilung bleibt stehen, und
     die Angaben bleiben im Browser, bis ein Speichern gelingt.

   Aufgehoben wird im `sessionStorage` dieses Tabs: beim Abmelden raeumt
   `abmelden()` alles unter `hausverwaltung.` dort weg, und der Naechste am
   selben Browser sieht keine fremde Rechnung (Durchsicht #1247).
   =========================================================================== */

const SCHLUESSEL = "hausverwaltung.speichern-offen.v1";

export type OffenesSpeichern = {
  art: "abgelehnt" | "ausgeblieben";
  /* Die Angaben in der Form des Entwurfs, wie beim Absenden. */
  entwurf: Belegentwurf;
  /* Wann abgeschickt, ISO. */
  am: string;
  /* Der Satz des Servers oder der Anbindung. */
  satz: string;
  /* Bei einer Ablehnung: die Maengel mit Feld und die Saetze ohne. */
  maengel?: Mangel[];
  saetze?: string[];
  /* Bei einer Rechnung ohne Datei die Kennung, unter der sie angelegt wird
     (ADR 0383): wiederhergestellt geht dieselbe mit, und ein zweites
     Uebernehmen legt nicht doppelt an, falls das erste doch ankam. */
  kennung?: string;
};

/** Ob die Antwort ausblieb, statt dass der Server abgelehnt hat. */
export function ausgeblieben(e: unknown): boolean {
  if (!(e instanceof ApiFehler)) return true;
  if (e.code === "netz_nicht_erreichbar" || e.code === "nicht_angemeldet") return true;
  if (/^http_5\d\d$/.test(e.code)) return true;
  return e.message === SERVERFEHLER_SATZ;
}

function alle(): Record<string, OffenesSpeichern> {
  try {
    const roh = window.sessionStorage.getItem(SCHLUESSEL);
    const wert = roh ? (JSON.parse(roh) as unknown) : null;
    return wert && typeof wert === "object" ? (wert as Record<string, OffenesSpeichern>) : {};
  } catch {
    return {};
  }
}

function schreibe(wert: Record<string, OffenesSpeichern>): void {
  try {
    if (Object.keys(wert).length === 0) window.sessionStorage.removeItem(SCHLUESSEL);
    else window.sessionStorage.setItem(SCHLUESSEL, JSON.stringify(wert));
  } catch {
    /* Gesperrter Speicher: dann bleibt nur die Mitteilung. */
  }
}

/** Haelt fest, was beim Speichern einer Rechnung offen blieb. `id` ist "neu" fuer eine ohne Datei. */
export function merkeOffen(id: string, eintrag: OffenesSpeichern): void {
  /* Ohne Anmeldung nichts aufheben: kam die Antwort erst nach dem Abmelden,
     saehe der Naechste im selben Tab sonst die Angaben (Pruefung, Befund 5). */
  try {
    if (!window.localStorage.getItem("hausverwaltung.token")) return;
  } catch {
    return;
  }
  schreibe({ ...alle(), [id]: eintrag });
}

export function offenesSpeichern(id: string): OffenesSpeichern | null {
  return alle()[id] ?? null;
}

export function vergissOffen(id: string): void {
  const a = alle();
  if (!(id in a)) return;
  delete a[id];
  schreibe(a);
}

/* PLATZHALTER: Wortlaut der Meldungsdurchsicht (ADR 0334). */
export function scheiterSatz(name: string, art: OffenesSpeichern["art"]): string {
  return art === "abgelehnt"
    ? `„${name}“ wurde nicht übernommen. Die Mängel stehen an der Rechnung.`
    : `„${name}“ ist womöglich nicht gespeichert. Ihre Angaben sind noch da.`;
}

/* PLATZHALTER, wie oben. `uhr` ist die Uhrzeit des Absendens, schon formatiert. */
export function offenSatz(art: OffenesSpeichern["art"], uhr: string): string {
  return art === "abgelehnt"
    ? `Beim Übernehmen um ${uhr} hat der Server Mängel genannt. Sie stehen an den Angaben.`
    : `Ihre Angaben von ${uhr} sind noch nicht gespeichert.`;
}
