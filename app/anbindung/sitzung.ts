// Was geschieht, wenn die Sitzung mitten in der Arbeit faellt.
//
// Die Anbindung erneuert das Token still, solange sie einen Erneuerungsschein
// hat (app/anbindung/http.ts, Issue #216). Geht auch das nicht, bleibt eine
// Frage uebrig, die nur der Vermieter beantworten kann - sein Passwort -, und
// sie muss **an Ort und Stelle** gestellt werden: der Bildschirm bleibt
// stehen, die Eingaben bleiben, und ist die Anmeldung geglueckt, laeuft
// dieselbe Anfrage weiter.
//
// Deshalb diese kleine Vermittlung. Die Anbindung darf keine Oberflaeche
// kennen - sie laeuft auch im Test und ohne React -, und die Oberflaeche soll
// nicht an jeder Stelle auf einen Sitzungsfehler prüfen. Also hinterlegt der
// Dialog hier eine Zusage, und die Anbindung fragt sie.
//
// Ist nichts hinterlegt, faellt der Fehler durch wie bisher. Das ist der
// Zustand auf Seiten ohne Dialog und im Mock.

/**
 * Was die Oberflaeche tut, wenn die Sitzung gefallen ist.
 *
 * Gibt `true` zurueck, wenn wieder eine gueltige Sitzung steht - dann wird die
 * unterbrochene Anfrage wiederholt. `false` heisst: der Vermieter hat
 * abgebrochen oder die Anmeldung ist nicht geglueckt.
 */
export type Anmeldehilfe = () => Promise<boolean>;

let hilfe: Anmeldehilfe | null = null;

/**
 * Den Dialog anmelden. Gibt die Funktion zum Abmelden zurueck, fuer das
 * Aufraeumen eines Effekts.
 *
 * Nur **eine** Hilfe zur Zeit: zwei Dialoge, die gleichzeitig nach demselben
 * Passwort fragen, waeren einer zu viel. Die zuletzt angemeldete gilt.
 */
export function setzeAnmeldehilfe(neu: Anmeldehilfe | null): () => void {
  hilfe = neu;
  return () => {
    if (hilfe === neu) hilfe = null;
  };
}

/* Ein Dialog fuer alle wartenden Anfragen. Laufen fuenf Aufrufe gleichzeitig
   in dasselbe abgelaufene Token, soll der Vermieter sein Passwort einmal
   eingeben und nicht fuenfmal. Alle warten auf dieselbe Zusage. */
let laufendeAnmeldung: Promise<boolean> | null = null;

/**
 * Nach der Anmeldung fragen und warten, bis sie beantwortet ist.
 *
 * Ohne hinterlegte Hilfe sofort `false` — der Aufrufer wirft dann seinen
 * Fehler wie bisher.
 */
export function verlangeAnmeldung(): Promise<boolean> {
  if (hilfe === null) return Promise.resolve(false);
  if (laufendeAnmeldung) return laufendeAnmeldung;
  const jetzt = hilfe;
  laufendeAnmeldung = (async () => {
    try {
      return await jetzt();
    } catch {
      return false;
    } finally {
      laufendeAnmeldung = null;
    }
  })();
  return laufendeAnmeldung;
}

/**
 * Die Adresse, unter der zuletzt angemeldet war.
 *
 * Sie wird beim Anmelden mitgeschrieben (app/anbindung/http.ts) und steht
 * hier, damit der Anmeldedialog sie vorbelegen kann: wer mitten in der Arbeit
 * gefragt wird, soll nur das Passwort tippen. Leer, wenn nichts dasteht.
 */
export const EMAIL_SCHLUESSEL = "hausverwaltung.email";

/* Ein Merker ohne Adresse (#699): beim Abmelden geht die Adresse weg, aber
   wer in diesem Browser schon angemeldet war, soll wieder auf „Anmelden“
   landen und nicht auf „Konto erstellen“ (#1042, Ablauf E1). */
const WAR_ANGEMELDET_SCHLUESSEL = "hausverwaltung.war_angemeldet";

export function warAngemeldet(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(WAR_ANGEMELDET_SCHLUESSEL) === "ja";
  } catch {
    return false;
  }
}

/** Beim Abmelden: die Adresse vergessen, den Merker setzen. */
export function adresseVergessen(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(EMAIL_SCHLUESSEL);
    window.localStorage.setItem(WAR_ANGEMELDET_SCHLUESSEL, "ja");
  } catch {
    /* Gesperrter Speicher: nichts zu vergessen. */
  }
}

export function angemeldeteEmail(): string {
  if (typeof window === "undefined") return "";
  try {
    return window.localStorage.getItem(EMAIL_SCHLUESSEL) ?? "";
  } catch {
    return "";
  }
}

/* --- Der zweite Weg: wenn die Frage nicht an Ort und Stelle zu klaeren war ---

   Die Hilfe oben deckt den Fall ab, in dem etwas zu retten ist: ein
   abgelaufenes Token, ein Bildschirm voller Eingaben, ein Passwort dazwischen.
   Sie greift aber nur, wenn ueberhaupt ein Token dasteht (`http.ts`, und das
   ist Absicht - wer nie angemeldet war, soll kein Passwortfenster sehen), und
   sie kann abgelehnt werden.

   Faellt der Fehler danach durch, blieb bis zum 2026-09-24 der Satz des
   Servers stehen: "Diese Sitzung ist abgelaufen oder es gibt keine. Melden Sie
   sich erneut an." — und in der ganzen Einrichtung gab es keinen Verweis
   dorthin. Der Projektinhaber ist an einem Tag zweimal darin gestrandet.

   Deshalb dieser zweite, kleinere Zustand. Er sagt nur: die Sitzung ist
   gefallen und niemand hat sie aufgefangen. Was daraus am Bildschirm wird,
   entscheidet die Oberflaeche (`components/anmeldeweg.tsx`). → ADR 0199

   Ein Modulspeicher und kein Kontext, aus demselben Grund wie beim Rundgang
   (`components/tour/laeuft.ts`): die Anbindung darf keine Oberflaeche kennen,
   und `useSyncExternalStore` ist React selbst und keine Zustandsverwaltung im
   Sinne von ADR 0005. */
let gefallen = false;
const hoerer = new Set<() => void>();

function melde(): void {
  for (const h of hoerer) h();
}

/** Die Sitzung ist gefallen und niemand hat sie aufgefangen. */
export function meldeSitzungGefallen(): void {
  if (gefallen) return;
  gefallen = true;
  melde();
}

/**
 * Es steht wieder eine Sitzung.
 *
 * Gerufen von jeder geglueckten Anfrage, nicht nur vom Anmelden: geht wieder
 * etwas durch, ist die Frage beantwortet - gleich, wer sie beantwortet hat.
 * Der frueh gesetzte Riegel oben haelt das billig, solange nichts gefallen
 * ist, und das ist der Normalfall.
 */
export function meldeSitzungSteht(): void {
  if (!gefallen) return;
  gefallen = false;
  melde();
}

export function sitzungGefallen(): boolean {
  return gefallen;
}

/* Auf dem Server gibt es keinen Zustand und keine Sitzung. Eine eigene
   Momentaufnahme dafuer, damit `useSyncExternalStore` beim Vorab-Erzeugen
   nicht denselben Wert wie im Browser behauptet. */
export function sitzungGefallenAufServer(): boolean {
  return false;
}

export function beiSitzungswechsel(h: () => void): () => void {
  hoerer.add(h);
  return () => {
    hoerer.delete(h);
  };
}
