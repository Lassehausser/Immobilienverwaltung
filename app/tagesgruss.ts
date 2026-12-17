/* Wann der Wochenrueckblick (components/tagesgruss.tsx) zuletzt kam und wann der
 * Vermieter zuletzt in der Anwendung war.
 *
 * Liegt unter app/ neben tour.ts und willkommensklang.ts: Mechanik der
 * Oberflaeche. Und wie dort steht der Stand **im Browser, nicht am Server**:
 * ein Merker am Server braeuchte eine Spalte an `profil`, also eine Migration
 * in fremdem Eigentum (vgl. app/tour.ts). Der Preis: wer den Browser wechselt,
 * bekommt den Rueckblick dort in derselben Woche noch einmal, und „seit Ihrem
 * letzten Besuch" meint den letzten Besuch in diesem Browser.
 */

const SCHLUESSEL = "hausverwaltung.tagesgruss.v1";

type Stand = {
  /* Der Kalendertag (JJJJ-MM-TT, Ortszeit), an dem die Anwendung zuletzt
     geoeffnet wurde. Bis zum 2026-11-05 der Tag des letzten Grusses; seit
     ADR 0471 nur noch mitgeschrieben, damit ein alter Stand lesbar bleibt. */
  tag: string;
  /* Der Montag der Woche (JJJJ-MM-TT), in der zuletzt der Wochenrueckblick
     kam. Fehlt er (Stand von vor dem 2026-10-01), gilt die Woche als neu. */
  woche?: string;
  /* Der Zeitpunkt des letzten Besuchs (ISO), bei jedem Oeffnen fortgeschrieben. */
  besuch: string;
};

export function heuteOrtszeit(jetzt = new Date()): string {
  const j = jetzt.getFullYear();
  const m = String(jetzt.getMonth() + 1).padStart(2, "0");
  const t = String(jetzt.getDate()).padStart(2, "0");
  return `${j}-${m}-${t}`;
}

/* Der Montag der Woche, in der `jetzt` liegt - die Woche beginnt montags. */
export function wochenbeginn(jetzt = new Date()): string {
  const d = new Date(jetzt);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return heuteOrtszeit(d);
}

function lesen(): Stand | null {
  try {
    const roh = window.localStorage.getItem(SCHLUESSEL);
    if (!roh) return null;
    const s = JSON.parse(roh) as Partial<Stand>;
    if (typeof s.tag !== "string" || typeof s.besuch !== "string") return null;
    return { tag: s.tag, besuch: s.besuch, woche: typeof s.woche === "string" ? s.woche : undefined };
  } catch {
    return null;
  }
}

function schreiben(s: Stand): void {
  try {
    window.localStorage.setItem(SCHLUESSEL, JSON.stringify(s));
  } catch {
    /* Gesperrter Speicher: der Gruss kommt dann bei jedem Oeffnen. Laestig,
       aber harmlos. */
  }
}

/**
 * Beim Oeffnen der Anwendung einmal aufrufen. Sagt, ob der Wochenrueckblick
 * faellig ist und seit wann „neu" zaehlt - und schreibt den Besuch sofort
 * fort.
 *
 *   "woche"  die Woche hatte noch keinen Rueckblick: er kommt, wenn es einen
 *            Anlass gibt (#1043, ADR 0471)
 *   null     diese Woche kam er schon
 *
 * Bis zum 2026-11-05 gab es dazu "tag" fuer den kurzen Tagesgruss und
 * `tagGegruesst`; beides entfiel mit ADR 0471.
 *
 * Die Woche wird **nicht** hier gestempelt, sondern erst mit
 * `wocheGezeigt()`, wenn der Rueckblick wirklich kam (#1043, Punkt 5). Bis
 * zum 2026-10-15 stand der Stempel schon beim Oeffnen, und eine Woche ohne
 * Anlass am Montag war verbraucht, auch wenn am Dienstag eine Frist
 * dazukam.
 *
 * `seit` ist null, wenn dieser Browser die Anwendung noch nie gesehen hat.
 */
export function oeffnen(jetzt = new Date()): { art: "woche" | null; seit: string | null } {
  const alt = lesen();
  const heute = heuteOrtszeit(jetzt);
  const woche = wochenbeginn(jetzt);
  schreiben({ tag: heute, besuch: jetzt.toISOString(), woche: alt?.woche });
  return { art: alt?.woche !== woche ? "woche" : null, seit: alt?.besuch ?? null };
}

/* Der Rueckblick dieser Woche ist gezeigt worden: erst jetzt ist die Woche
   verbraucht (#1043). */
export function wocheGezeigt(jetzt = new Date()): void {
  const alt = lesen();
  schreiben({ tag: alt?.tag ?? heuteOrtszeit(jetzt), besuch: alt?.besuch ?? jetzt.toISOString(), woche: wochenbeginn(jetzt) });
}

/* Vom Willkommensbildschirm: wer gerade die Einrichtung abgeschlossen hat,
   bekommt in dieser Woche keinen Rueckblick mehr. Bis zum 2026-11-05 hiess
   das auch: heute kein Gruss. */
export function heuteGegruesst(jetzt = new Date()): void {
  schreiben({ tag: heuteOrtszeit(jetzt), besuch: jetzt.toISOString(), woche: wochenbeginn(jetzt) });
}

/* Welche Abrechnungen der Rueckblick schon als „kann erstellt werden“
   gemeldet hat: einmal je Objekt und Abrechnungsjahr (ADR 0406, Punkt 2).
   Im Browser wie der Rest; in einem anderen Browser kommt die Meldung dort
   noch einmal. */
const ERSTELLBAR = "hausverwaltung.erstellbar.v1";

export function gemeldeteErstellbare(): Set<string> {
  try {
    const roh = window.localStorage.getItem(ERSTELLBAR);
    const liste = roh ? (JSON.parse(roh) as unknown) : [];
    return new Set(Array.isArray(liste) ? liste.filter((x): x is string => typeof x === "string") : []);
  } catch {
    return new Set();
  }
}

export function erstellbareGemeldet(ids: readonly string[]): void {
  if (ids.length === 0) return;
  try {
    window.localStorage.setItem(ERSTELLBAR, JSON.stringify([...new Set([...gemeldeteErstellbare(), ...ids])]));
  } catch {
    /* Gesperrter Speicher: die Meldung kommt dann jede Woche wieder. */
  }
}

/* Beim Abmelden: die Liste gehoert dem, der angemeldet war. Wer sich danach
   am selben Browser anmeldet, bekaeme „kann erstellt werden“ sonst nie zu
   sehen, wenn die Kennungen sich decken (Durchsicht zu #1275, 2026-10-21). */
export function erstellbareVergessen(): void {
  try {
    window.localStorage.removeItem(ERSTELLBAR);
  } catch {
    /* Gesperrter Speicher: nichts zu vergessen. */
  }
}
