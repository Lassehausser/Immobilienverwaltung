/* Der Klang des Willkommensbildschirms (components/willkommen.tsx).
 *
 * Liegt unter app/ neben tour.ts: Mechanik der Oberflaeche, kein Baustein.
 *
 * **Erzeugt, nicht abgespielt.** Kein Tondatei-Download, keine Lizenzfrage,
 * nichts von einem fremden Server: zwei Klaenge, erzeugt ueber die
 * Web-Audio-Schnittstelle des Browsers, mit einem ebenfalls erzeugten Hall.
 *
 *   ab 0,8 s   ein warmer Akkord (D-Dur mit None), der mit dem Vorhang in
 *              1,8 s anschwillt, sich hinter einem Filter oeffnet und bis
 *              etwa 6 s wieder verklingt
 *   bei 2,6 s  ein heller Ton wie ein angeschlagenes Glas, wenn das Zeichen
 *              scharf wird - im
 *              selben Moment wie das Bild, nicht davor und nicht danach
 *
 * Leise: die Summe bleibt unter einem Fuenftel der vollen Lautstaerke.
 *
 * **Wann er nicht spielt.** Browser spielen Ton erst, wenn auf der Seite
 * schon einmal geklickt wurde. Nach „Angaben bestaetigen" ist das so - der
 * Wechsel hierher geschieht ohne neues Laden. Wer die Adresse direkt
 * aufruft, hoert nichts; das ist keine Stoerung, sondern die Regel des
 * Browsers. Und wer den Klang einmal abgeschaltet hat, hoert ihn nie wieder:
 * die Wahl steht im Browserspeicher, wie der Stand der Tour.
 */

const SCHLUESSEL = "hausverwaltung.klang.v1";

export function klangAn(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(SCHLUESSEL) !== "aus";
  } catch {
    return true;
  }
}

export function speichereKlang(an: boolean): void {
  try {
    window.localStorage.setItem(SCHLUESSEL, an ? "an" : "aus");
  } catch {
    /* gesperrter Speicher: die Wahl gilt dann nur fuer diesen Besuch */
  }
}

type Klang = {
  /* Blendet in 300 ms aus und gibt den Audiokontext frei. */
  stumm: () => void;
};

/**
 * Spielt den Klang, abgestimmt auf die Zeitleiste des Bildschirms.
 * `seitBeginn` sind die Millisekunden, die seit dem Erscheinen der Seite
 * schon vergangen sind - so bleibt der Ton am Bild, auch wenn der Browser
 * den Audiokontext erst einen Augenblick spaeter freigibt.
 * Bei reduzierter Bewegung steht das Bild sofort; dann klingt beides gleich.
 */
export async function spieleWillkommen(seitBeginn: number, sofort: boolean): Promise<Klang | null> {
  const Kontext =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Kontext) return null;

  const ctx = new Kontext();
  /* Genau einmal schliessen. Bis zum 2026-10-05 schlossen zwei Zeitgeber
     (Ausklingen und `stumm`) je fuer sich, und der zweite scheiterte mit
     "Cannot close a closed AudioContext" als unbehandelte Absage im Browser
     (#655, B7). `state` allein reicht nicht: er wird erst "closed", wenn
     das erste `close()` erledigt ist. */
  let geschlossen = false;
  const schliessen = () => {
    if (geschlossen) return;
    geschlossen = true;
    ctx.close().catch(() => {
      /* schon zu - es gibt nichts weiter zu tun */
    });
  };
  /* Ohne Klick auf der Seite bleibt `resume()` in Chrome haengen, statt
     abzulehnen - und loest sich erst beim naechsten Klick, dann mitten in
     der Seite und zur falschen Zeit. Deshalb hoechstens 300 ms warten. */
  try {
    await Promise.race([ctx.resume(), new Promise((r) => window.setTimeout(r, 300))]);
  } catch {
    /* unten geprueft */
  }
  if (ctx.state !== "running") {
    schliessen();
    return null;
  }

  const jetzt = ctx.currentTime;
  const ab = (s: number) => jetzt + Math.max(0, s - seitBeginn / 1000);

  /* --- Die Kette ----------------------------------------------------------
     Seit dem 2026-10-01 in besserer Qualitaet (Nico: "hoert sich von der
     Qualitaet nicht so gut an"). Die erste Fassung war trocken, mono und
     aus reinen Sinus- und Dreieckswellen - das klingt nach Computer. Jetzt:

       Quellen -> trocken ------------------------+
               -> Hall (Faltung, 3,2 s, stereo) --+-> Begrenzer -> Ausgang

     Der Hall ist der groesste Unterschied: er gibt dem Klang einen Raum.
     Seine Impulsantwort wird hier erzeugt (abklingendes Rauschen je Kanal),
     keine Datei. Der Begrenzer faengt Spitzen ab, damit nichts verzerrt. */
  const begrenzer = ctx.createDynamicsCompressor();
  begrenzer.threshold.value = -14;
  begrenzer.knee.value = 10;
  begrenzer.ratio.value = 4;
  begrenzer.attack.value = 0.005;
  begrenzer.release.value = 0.25;
  const summe = ctx.createGain();
  summe.gain.value = 0.9;
  begrenzer.connect(summe).connect(ctx.destination);

  const trocken = ctx.createGain();
  trocken.gain.value = 0.75;
  trocken.connect(begrenzer);

  const hall = ctx.createConvolver();
  hall.buffer = raum(ctx, 3.2);
  const hallAnteil = ctx.createGain();
  hallAnteil.gain.value = 0.55;
  hall.connect(hallAnteil).connect(begrenzer);

  /* Jede Stimme geht trocken und in den Hall, mit eigener Lage im Raum. */
  const ziel = (lage: number) => {
    const p = ctx.createStereoPanner();
    p.pan.value = lage;
    p.connect(trocken);
    p.connect(hall);
    return p;
  };

  /* --- Der Akkord -------------------------------------------------------
     D3, A3, E4, F#4: offen, ohne Terz im Bass, damit er nicht suess wird.
     Je Ton drei Stimmen - Saegezahn, leicht verstimmt und im Raum verteilt,
     hinter einem Filter, der sich oeffnet. Das ist der klassische
     Flaechenklang: breit und warm statt duenn. Ein langsames Schwanken der
     Stimmung (0,3 Hz, 3 Cent) laesst ihn leben. */
  const akkordStart = sofort ? ab(0) : ab(0.8);
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.Q.value = 0.9;
  filter.frequency.setValueAtTime(300, akkordStart);
  filter.frequency.exponentialRampToValueAtTime(1800, akkordStart + 2.2);
  filter.frequency.exponentialRampToValueAtTime(700, akkordStart + 5.5);
  const akkord = ctx.createGain();
  /* 0,012 je Stimme, zwoelf Stimmen, dazu der Hall - der Begrenzer haelt
     die Summe unter etwa einem Fuenftel der vollen Lautstaerke. */
  akkord.gain.setValueAtTime(0, akkordStart);
  akkord.gain.linearRampToValueAtTime(0.012, akkordStart + 1.8);
  akkord.gain.setValueAtTime(0.012, akkordStart + 2.6);
  akkord.gain.exponentialRampToValueAtTime(0.0001, akkordStart + 5.6);
  filter.connect(akkord);
  akkord.connect(trocken);
  akkord.connect(hall);

  const schwanken = ctx.createOscillator();
  schwanken.frequency.value = 0.3;
  const schwankTiefe = ctx.createGain();
  schwankTiefe.gain.value = 3;
  schwanken.connect(schwankTiefe);
  schwanken.start(akkordStart);
  schwanken.stop(akkordStart + 6);

  const akkordStimmen: [number, number][] = [
    [146.83, 0], [220, -0.3], [329.63, 0.3], [369.99, 0],
  ];
  for (const [hz, lage] of akkordStimmen) {
    for (const [verstimmt, versatz] of [[-7, -0.35], [0, 0], [7, 0.35]] as const) {
      const o = ctx.createOscillator();
      o.type = "sawtooth";
      o.frequency.value = hz;
      o.detune.value = verstimmt;
      schwankTiefe.connect(o.detune);
      const p = ctx.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, lage + versatz));
      o.connect(p).connect(filter);
      o.start(akkordStart);
      o.stop(akkordStart + 6);
    }
  }

  /* --- Der eine helle Ton -----------------------------------------------
     Ein angeschlagenes Glas statt eines reinen Sinus: der Grundton A5 und
     drei unharmonische Obertoene (Verhaeltnisse wie bei einer Glocke), die
     hohen klingen schneller ab als der tiefe. So klingt es nach einem
     Gegenstand und nicht nach einem Piepen. Weicher Anschlag (4 ms), leicht
     rechts der Mitte, viel Hall. */
  const tonStart = sofort ? ab(0.2) : ab(2.6);
  const glas = ziel(0.15);
  const teiltoene: [number, number, number][] = [
    /* Verhaeltnis, Lautstaerke, Nachklang in s */
    [1, 0.11, 2.8],
    [2.76, 0.03, 1.4],
    [5.4, 0.012, 0.7],
    [8.93, 0.005, 0.35],
  ];
  for (const [verhaeltnis, laut, nachklang] of teiltoene) {
    const o = ctx.createOscillator();
    o.type = "sine";
    o.frequency.value = 880 * verhaeltnis;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, tonStart);
    g.gain.linearRampToValueAtTime(laut, tonStart + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, tonStart + nachklang);
    o.connect(g).connect(glas);
    o.start(tonStart);
    o.stop(tonStart + nachklang + 0.05);
  }

  /* Hall braucht Zeit zum Ausklingen: erst danach schliessen. */
  const ende = window.setTimeout(schliessen, (Math.max(akkordStart, tonStart) - jetzt + 9.5) * 1000);

  return {
    stumm: () => {
      window.clearTimeout(ende);
      const t = ctx.currentTime;
      summe.gain.cancelScheduledValues(t);
      summe.gain.setValueAtTime(summe.gain.value, t);
      summe.gain.linearRampToValueAtTime(0, t + 0.3);
      window.setTimeout(schliessen, 400);
    },
  };
}

/* Ein Raum als Impulsantwort: je Kanal Rauschen, das exponentiell abklingt,
   die ersten 20 ms leise (der Abstand zur ersten Wand), und die hohen
   Anteile verlieren sich schneller als die tiefen - wie in einem echten
   Raum. Beide Kanaele verschieden, damit der Hall breit wird. */
function raum(ctx: BaseAudioContext, dauer: number): AudioBuffer {
  const rate = ctx.sampleRate;
  const laenge = Math.floor(rate * dauer);
  const puffer = ctx.createBuffer(2, laenge, rate);
  for (let kanal = 0; kanal < 2; kanal++) {
    const d = puffer.getChannelData(kanal);
    let tief = 0;
    for (let i = 0; i < laenge; i++) {
      const t = i / rate;
      const huelle = Math.pow(1 - i / laenge, 2.5) * Math.exp(-t * 1.6);
      const vorlauf = t < 0.02 ? t / 0.02 : 1;
      /* Ein einfacher Tiefpass, der mit der Zeit staerker wird. */
      const glaettung = Math.min(0.92, 0.3 + t * 0.25);
      tief = tief * glaettung + (Math.random() * 2 - 1) * (1 - glaettung);
      d[i] = tief * huelle * vorlauf;
    }
  }
  return puffer;
}
