/* Der Ton zum Tour-Film (components/tour-film.tsx), neben app/willkommensklang.ts.
 * ENTWURF, Nico 2026-10-15.
 *
 * **Erzeugt, nicht abgespielt** - keine Tondatei, keine Lizenzfrage, nichts
 * von einem fremden Server. Alles entsteht ueber die Web-Audio-Schnittstelle
 * des Browsers, mit einem erzeugten Hall.
 *
 * **Zweite Fassung** (Nico: "es benutzt immer den gleichen Ton ... klingt
 * so billig"). Die erste spielte je Verwandlung dasselbe Rauschen und fuer
 * alles andere denselben Dreiecks-Ton, dazwischen Stille. Jetzt:
 *
 *   akkord     ein Klangteppich unter dem ganzen Film. Jeder Bereich hat
 *              seinen Akkord (D-Dur: D, G, D/Fis, h-Moll, G, A, ...), die
 *              Akkorde blenden ineinander, am Schluss loest es sich auf.
 *   tropfen    ein kurzer, weicher Glaston, der leicht nach oben zieht -
 *              fuer alles, was sich einreiht oder bestaetigt wird. Die
 *              Hoehe ist ein Ton des Akkords darunter. (Bis zur dritten
 *              Fassung stand hier eine gezupfte Saite; Nico: "nimm diese
 *              Gitarre raus, das passt da nicht rein".)
 *   holz       Marimba: Grundton, vierfacher Oberton, kurzer Anschlag.
 *   glocke     ein angeschlagenes Glas mit glockenartigen Obertoenen.
 *   wusch      Luftzug; jeder anders - Richtung, Laenge, Farbe haengen an
 *              `stufe`, und nach hinten wird er heller.
 *   aufprall   weicher, tiefer Tupfer mit Papier.
 *   abtasten   heller Schimmer, der aufsteigt.
 *   tipp       ein Tastenanschlag: trockenes, helles Klacken beim
 *              Druecken, leiseres beim Loslassen. Jede Taste etwas anders,
 *              die Leertaste tiefer und doppelt, die Loeschtaste dunkler.
 *
 * Alle Tonhoehen kommen aus dem Akkord, der zum Zeitpunkt des Ereignisses
 * klingt - deshalb klingt nichts schief.
 *
 * Browser spielen Ton erst nach einem Klick auf der Seite; deshalb beginnt
 * der Film in der Vorschau mit "Abspielen".
 */

export type Akkordname = "D" | "G" | "DFis" | "h" | "A" | "Asus" | "Dmaj9";

export type Klangart = "akkord" | "tropfen" | "holz" | "glocke" | "wusch" | "aufprall" | "abtasten" | "tipp";

export type Klangereignis = {
  /* Millisekunden ab Start des Films */
  zeit: number;
  art: Klangart;
  /* tropfen, holz: der wievielte Ton der Melodiereihe des Akkords; wusch: Variante */
  stufe?: number;
  /* akkord: welcher */
  akkord?: Akkordname;
  /* akkord: wie lange er steht, in Sekunden */
  dauer?: number;
  /* tipp: welche Taste */
  taste?: "zeichen" | "leer" | "loeschen";
  /* Lautstaerke als Faktor, 1 = normal */
  laut?: number;
};

export type Filmklang = { stumm: () => void };

/* Je Akkord: die Lage des Teppichs (tief) und eine Melodiereihe (hoch). */
const AKKORDE: Record<Akkordname, { teppich: number[]; melodie: number[] }> = {
  D: { teppich: [73.42, 146.83, 220.0, 293.66, 369.99], melodie: [587.33, 739.99, 880.0, 1174.66, 1479.98] },
  G: { teppich: [98.0, 146.83, 246.94, 293.66, 392.0], melodie: [587.33, 783.99, 987.77, 1174.66, 1567.98] },
  DFis: { teppich: [92.5, 146.83, 220.0, 293.66, 440.0], melodie: [587.33, 739.99, 880.0, 1174.66, 1479.98] },
  h: { teppich: [61.74, 123.47, 185.0, 293.66, 369.99], melodie: [493.88, 587.33, 739.99, 987.77, 1174.66] },
  A: { teppich: [55.0, 110.0, 164.81, 277.18, 329.63], melodie: [554.37, 659.25, 880.0, 1108.73, 1318.51] },
  Asus: { teppich: [55.0, 110.0, 164.81, 293.66, 329.63], melodie: [587.33, 659.25, 880.0, 1174.66, 1318.51] },
  Dmaj9: { teppich: [73.42, 146.83, 220.0, 329.63, 369.99, 554.37], melodie: [659.25, 739.99, 880.0, 1108.73, 1318.51] },
};

/* Eine Buehne fuer den Ton: ein Audiokontext mit Hall und Begrenzer, auf
   dem man nach und nach spielen kann. Seit dem 2026-10-16 bestimmt der
   Vermieter das Tempo der Tour (Nico: "wie ein Videospiel") - es gibt keine
   feste Zeitleiste mehr, auf die man den ganzen Ton vorab legen koennte.

     spiele(plan)   die Ereignisse ab jetzt, `zeit` in ms ab jetzt
     akkord(name)   der Teppich wechselt weich zum neuen Akkord und haelt
                    ihn, bis der naechste kommt
     stumm()        blendet aus und gibt den Kontext frei */
export type Klangbuehne = {
  spiele: (plan: Klangereignis[]) => void;
  akkord: (name: Akkordname, laut?: number) => void;
  /* Der Teppich klingt in rund 2 s aus, dann schliesst die Buehne - fuer das
     Ende der Tour, wenn schon die Anwendung dahinter steht. */
  ausklingen: () => void;
  stumm: () => void;
  /* Spricht die Stimme der Tour, treten Musik und Geraeusche zurueck
     (`an`), danach kommen sie weich wieder (2026-10-20, Nico: "nicht zu
     laut mit der Stimme"). */
  ducken: (an: boolean) => void;
};

/* Wie weit Musik und Geraeusche unter der Stimme zurueckgehen: auf gut ein
   Drittel, rund 9 dB leiser. Bis zum 2026-10-20 ein Viertel (12 dB); Nico:
   "die Musik einen Ticken lauter im Hintergrund". Die Stimme selbst laeuft
   nicht durch diese Buehne. */
const UNTER_DER_STIMME = 0.35;
const VOLL = 0.95;

export async function starteKlang(): Promise<Klangbuehne | null> {
  const Kontext =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Kontext) return null;
  const ctx = new Kontext();
  let geschlossen = false;
  const schliessen = () => {
    if (geschlossen) return;
    geschlossen = true;
    ctx.close().catch(() => {});
  };
  try {
    await Promise.race([ctx.resume(), new Promise((r) => window.setTimeout(r, 300))]);
  } catch {
    /* unten geprueft */
  }
  if (ctx.state !== "running") {
    schliessen();
    return null;
  }

  /* Quellen -> trocken + Hall -> Begrenzer -> Lautstaerke -> Ausgang */
  const begrenzer = ctx.createDynamicsCompressor();
  begrenzer.threshold.value = -18;
  begrenzer.knee.value = 12;
  begrenzer.ratio.value = 3.5;
  begrenzer.attack.value = 0.006;
  begrenzer.release.value = 0.3;
  const summe = ctx.createGain();
  summe.gain.value = VOLL;
  begrenzer.connect(summe).connect(ctx.destination);
  const trocken = ctx.createGain();
  trocken.gain.value = 0.75;
  trocken.connect(begrenzer);
  const hall = ctx.createConvolver();
  hall.buffer = raum(ctx, 3.4);
  const hallAnteil = ctx.createGain();
  hallAnteil.gain.value = 0.55;
  hall.connect(hallAnteil).connect(begrenzer);

  const ziel = (lage: number, nass = 1) => {
    const p = ctx.createStereoPanner();
    p.pan.value = Math.max(-1, Math.min(1, lage));
    p.connect(trocken);
    const n = ctx.createGain();
    n.gain.value = nass;
    p.connect(n).connect(hall);
    return p;
  };

  /* Der Akkord, der gerade klingt: aus ihm nehmen alle Toene ihre Hoehe. */
  let jetzt: Akkordname = "D";
  let teppichStopp: ((bei: number) => void) | null = null;
  const melodieton = (stufe = 0) => {
    const reihe = AKKORDE[jetzt].melodie;
    return reihe[((stufe % reihe.length) + reihe.length) % reihe.length];
  };
  let wuschNr = 0;

  const akkord = (name: Akkordname, laut = 1) => {
    if (geschlossen) return;
    const t = ctx.currentTime + 0.05;
    teppichStopp?.(t);
    jetzt = name;
    teppichStopp = teppich(ctx, ziel(0, 1.2), t, 0, AKKORDE[name].teppich, laut, true);
  };

  const spiele = (plan: Klangereignis[]) => {
    if (geschlossen) return;
    const beginn = ctx.currentTime + 0.06;
    for (const e of plan) {
      const t = beginn + e.zeit / 1000;
      const laut = e.laut ?? 1;
      switch (e.art) {
        case "akkord":
          if (e.dauer) teppich(ctx, ziel(0, 1.2), t, e.dauer, AKKORDE[e.akkord ?? "D"].teppich, laut);
          else akkord(e.akkord ?? "D", laut);
          break;
        case "tropfen": {
          const s = e.stufe ?? 0;
          tropfen(ctx, ziel(-0.35 + (s % 5) * 0.17, 0.8), t, melodieton(s), 0.06 * laut);
          break;
        }
        case "holz": {
          const s = e.stufe ?? 0;
          holz(ctx, ziel(-0.3 + (s % 4) * 0.2, 0.6), t, melodieton(s) / 2, 0.09 * laut);
          break;
        }
        case "glocke":
          glocke(ctx, ziel(0.15, 1.1), t, melodieton(e.stufe ?? 2), 0.07 * laut);
          break;
        case "wusch":
          wusch(ctx, ziel(0, 0.7), t, wuschNr++, laut);
          break;
        case "aufprall":
          aufprall(ctx, ziel(0, 0.4), t, laut);
          break;
        case "abtasten":
          abtasten(ctx, ziel(0.1, 0.9), t, laut);
          break;
        case "tipp":
          /* Fast trocken: eine Tastatur steht vor einem, nicht in einem Saal. */
          taste(ctx, ziel((zufall(e.zeit) - 0.5) * 0.3, 0.03), t, e.zeit, e.taste ?? "zeichen", laut);
          break;
      }
    }
  };

  return {
    spiele,
    akkord,
    ausklingen: () => {
      if (geschlossen) return;
      teppichStopp?.(ctx.currentTime + 0.05);
      teppichStopp = null;
      window.setTimeout(schliessen, 3500);
    },
    stumm: () => {
      if (geschlossen) return;
      summe.gain.cancelScheduledValues(ctx.currentTime);
      summe.gain.setTargetAtTime(0, ctx.currentTime, 0.08);
      window.setTimeout(schliessen, 400);
    },
    /* Schnell hinunter (0,15 s), langsam wieder hinauf (0,6 s): so faellt
       das Zuruecktreten nicht auf, das Wiederkommen aber auch nicht. */
    ducken: (an: boolean) => {
      if (geschlossen) return;
      summe.gain.cancelScheduledValues(ctx.currentTime);
      summe.gain.setTargetAtTime(an ? VOLL * UNTER_DER_STIMME : VOLL, ctx.currentTime, an ? 0.05 : 0.2);
    },
  };
}

/* Ein fester Plan auf einer eigenen Buehne, die sich nach dem letzten Ton
   selbst schliesst - fuer das Tippen der Frage vor dem Film. */
export async function spieleFilm(plan: Klangereignis[]): Promise<Filmklang | null> {
  const buehne = await starteKlang();
  if (!buehne) return null;
  buehne.spiele(plan);
  const ende = Math.max(0, ...plan.map((e) => e.zeit + (e.dauer ?? 0) * 1000)) + 4000;
  const aus = window.setTimeout(() => buehne.stumm(), ende);
  return {
    stumm: () => {
      window.clearTimeout(aus);
      buehne.stumm();
    },
  };
}

/* Gleichbleibender Zufall je Zeitpunkt: derselbe Film klingt jedes Mal gleich. */
function zufall(n: number) {
  const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

/* --- Der Teppich ------------------------------------------------------------
   Je Ton zwei leicht verstimmte Saegezaehne und ein Sinus eine Oktave hoeher,
   im Raum verteilt, hinter einem Filter, der langsam atmet. Einblenden in
   1,2 s, ausklingen ueber das Ende hinaus - so ueberlappen die Akkorde. */
/* Mit `halten` klingt der Teppich, bis die zurueckgegebene Funktion ihn
   ausblendet: der Filter oeffnet sich wie bei einem Akkord von rund fuenf
   Sekunden und bleibt dann halb offen stehen. So klingt er wie im festen
   Film, nur so lange, wie der Vermieter im Bereich bleibt. */
function teppich(
  ctx: AudioContext,
  ausgang: AudioNode,
  t: number,
  dauer: number,
  toene: number[],
  laut: number,
  halten = false,
): (bei: number) => void {
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.Q.value = 0.6;
  filter.frequency.setValueAtTime(420, t);
  const g = ctx.createGain();
  const spitze = 0.0055 * laut;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(spitze, t + 1.2);
  if (halten) {
    filter.frequency.linearRampToValueAtTime(1100, t + 3);
    filter.frequency.linearRampToValueAtTime(820, t + 7);
    /* Hoechstens zehn Minuten; vorher kommt der naechste Akkord. */
    dauer = 600;
  } else {
    filter.frequency.linearRampToValueAtTime(1100, t + dauer * 0.6);
    filter.frequency.linearRampToValueAtTime(650, t + dauer + 1.5);
    g.gain.setValueAtTime(spitze, t + dauer);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dauer + 1.8);
  }
  filter.connect(g).connect(ausgang);
  const quellen: OscillatorNode[] = [];

  /* Langsames Schwanken der Stimmung, damit der Teppich lebt. */
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.17;
  const lfoTiefe = ctx.createGain();
  lfoTiefe.gain.value = 4;
  lfo.connect(lfoTiefe);
  lfo.start(t);
  lfo.stop(t + dauer + 2);
  quellen.push(lfo);

  toene.forEach((hz, i) => {
    const lage = (i / Math.max(1, toene.length - 1)) * 1.2 - 0.6;
    for (const verstimmt of [-6, 6]) {
      const o = ctx.createOscillator();
      o.type = "sawtooth";
      o.frequency.value = hz;
      o.detune.value = verstimmt;
      lfoTiefe.connect(o.detune);
      const p = ctx.createStereoPanner();
      p.pan.value = lage * (verstimmt < 0 ? 1 : 0.6);
      o.connect(p).connect(filter);
      o.start(t);
      o.stop(t + dauer + 2);
      quellen.push(o);
    }
    if (i >= 2) {
      const s = ctx.createOscillator();
      s.type = "sine";
      s.frequency.value = hz * 2;
      const sg = ctx.createGain();
      sg.gain.value = 0.5;
      s.connect(sg).connect(filter);
      s.start(t);
      s.stop(t + dauer + 2);
      quellen.push(s);
    }
  });
  /* Ausblenden in rund 1,8 s, dann verstummen die Quellen. */
  return (bei: number) => {
    g.gain.cancelScheduledValues(bei);
    g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), bei);
    g.gain.exponentialRampToValueAtTime(0.0001, bei + 1.8);
    for (const q of quellen) {
      try {
        q.stop(bei + 2);
      } catch {
        /* schon gestoppt */
      }
    }
  };
}

/* --- Tropfen ----------------------------------------------------------------
   Ein Sinus, der in 40 ms eine kleine Terz nach oben zieht und dann rasch
   verklingt, dazu leise die Oktave. Kurz und weich wie ein Tropfen auf Glas. */
function tropfen(ctx: AudioContext, ausgang: AudioNode, t: number, hz: number, laut: number) {
  for (const [faktor, anteil, nachklang] of [
    [1, 1, 0.32],
    [2, 0.25, 0.16],
  ] as const) {
    const o = ctx.createOscillator();
    o.type = "sine";
    o.frequency.setValueAtTime(hz * faktor * 0.84, t);
    o.frequency.exponentialRampToValueAtTime(hz * faktor, t + 0.04);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(laut * anteil, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + nachklang);
    o.connect(g).connect(ausgang);
    o.start(t);
    o.stop(t + nachklang + 0.05);
  }
}

/* --- Holz (Marimba) --------------------------------------------------------- */
function holz(ctx: AudioContext, ausgang: AudioNode, t: number, hz: number, laut: number) {
  for (const [faktor, anteil, nachklang] of [
    [1, 1, 0.9],
    [3.93, 0.35, 0.18],
    [9.2, 0.08, 0.06],
  ] as const) {
    const o = ctx.createOscillator();
    o.type = "sine";
    o.frequency.value = hz * faktor;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(laut * anteil, t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, t + nachklang);
    o.connect(g).connect(ausgang);
    o.start(t);
    o.stop(t + nachklang + 0.05);
  }
}

/* --- Glocke ------------------------------------------------------------------ */
function glocke(ctx: AudioContext, ausgang: AudioNode, t: number, hz: number, laut: number) {
  for (const [verhaeltnis, anteil, nachklang] of [
    [1, 1, 2.8],
    [2.76, 0.3, 1.4],
    [5.4, 0.12, 0.7],
    [8.93, 0.05, 0.35],
  ] as const) {
    const o = ctx.createOscillator();
    o.type = "sine";
    o.frequency.value = hz * verhaeltnis;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(laut * anteil, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + nachklang);
    o.connect(g).connect(ausgang);
    o.start(t);
    o.stop(t + nachklang + 0.1);
  }
}

/* --- Geraeusche -------------------------------------------------------------- */

function rauschen(ctx: AudioContext, dauer: number, rosa = false) {
  const puffer = ctx.createBuffer(2, Math.ceil(ctx.sampleRate * dauer), ctx.sampleRate);
  for (let k = 0; k < 2; k++) {
    const d = puffer.getChannelData(k);
    let b = 0;
    for (let i = 0; i < d.length; i++) {
      const w = Math.random() * 2 - 1;
      /* einfach gefiltert: weicher als weisses Rauschen */
      b = rosa ? 0.97 * b + 0.03 * w * 6 : w;
      d[i] = b;
    }
  }
  const q = ctx.createBufferSource();
  q.buffer = puffer;
  return q;
}

/* Jeder Luftzug anders: abwechselnd von links und von rechts, mal kurz, mal
   lang, und mit jeder Szene ein Stueck heller. */
function wusch(ctx: AudioContext, ausgang: AudioNode, t: number, nr: number, laut: number) {
  const lang = 0.7 + (nr % 3) * 0.25;
  const hell = 1 + nr * 0.08;
  const q = rauschen(ctx, lang + 0.2, true);
  const f = ctx.createBiquadFilter();
  f.type = "bandpass";
  f.Q.value = 0.9 + (nr % 2) * 0.6;
  f.frequency.setValueAtTime(220 * hell, t);
  f.frequency.exponentialRampToValueAtTime(1500 * hell, t + lang * 0.45);
  f.frequency.exponentialRampToValueAtTime(500 * hell, t + lang);
  const p = ctx.createStereoPanner();
  const von = nr % 2 === 0 ? -0.6 : 0.6;
  p.pan.setValueAtTime(von, t);
  p.pan.linearRampToValueAtTime(-von * 0.5, t + lang);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.09 * laut, t + lang * 0.4);
  g.gain.exponentialRampToValueAtTime(0.0001, t + lang);
  q.connect(f).connect(p).connect(g).connect(ausgang);
  q.start(t);
  q.stop(t + lang + 0.2);
}

function aufprall(ctx: AudioContext, ausgang: AudioNode, t: number, laut: number) {
  const o = ctx.createOscillator();
  o.type = "sine";
  o.frequency.setValueAtTime(150, t);
  o.frequency.exponentialRampToValueAtTime(55, t + 0.2);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.18 * laut, t + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
  o.connect(g).connect(ausgang);
  o.start(t);
  o.stop(t + 0.45);
  const q = rauschen(ctx, 0.18);
  const f = ctx.createBiquadFilter();
  f.type = "bandpass";
  f.frequency.value = 2600;
  f.Q.value = 0.7;
  const gp = ctx.createGain();
  gp.gain.setValueAtTime(0.03 * laut, t);
  gp.gain.exponentialRampToValueAtTime(0.0001, t + 0.15);
  q.connect(f).connect(gp).connect(ausgang);
  q.start(t);
}

function abtasten(ctx: AudioContext, ausgang: AudioNode, t: number, laut: number) {
  const q = rauschen(ctx, 2.6, true);
  const f = ctx.createBiquadFilter();
  f.type = "bandpass";
  f.Q.value = 10;
  f.frequency.setValueAtTime(1400, t);
  f.frequency.exponentialRampToValueAtTime(4800, t + 2.3);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.05 * laut, t + 0.4);
  g.gain.setValueAtTime(0.05 * laut, t + 1.9);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 2.5);
  q.connect(f).connect(g).connect(ausgang);
  q.start(t);
  q.stop(t + 2.6);
}

/* Ein Tastenanschlag, wie eine flache Tastatur klingt.

   Zweite Fassung (Nico: "nicht wie eine Tastatur, sondern wie ein dumpfes
   Klopfen"). Die erste trug einen tiefen Ton um 200 Hz und Rauschen um
   1 kHz - das klingt nach Holz. Eine Tastatur ist fast nur hoch: ein
   trockenes Klacken zwischen 2 und 8 kHz mit einem kurzen Nachschwingen
   der Plastikkappe, und kaum Raum.

     1. Druecken: Rauschstoss, oberhalb 1,8 kHz, durch zwei schmale
        Resonanzen (die Kappe), 10-14 ms
     2. Loslassen: dasselbe, leiser und heller, 60-110 ms spaeter
   Die Leertaste sitzt tiefer und klappert doppelt (der breite Buegel).
   Hoehe, Lautstaerke und Abstand streuen je Taste. */
function taste(ctx: AudioContext, ausgang: AudioNode, t: number, saat: number, art: "zeichen" | "leer" | "loeschen", laut: number) {
  const leer = art === "leer";
  /* Die Loeschtaste sitzt am Rand und klingt etwas dunkler und kuerzer. */
  const loeschen = art === "loeschen";
  const s1 = zufall(saat);
  const s2 = zufall(saat + 1.7);
  const s3 = zufall(saat + 3.1);
  const tief = leer ? 0.55 : loeschen ? 0.82 : 1;
  const staerke = (0.8 + s2 * 0.4) * laut;

  const klack = (zeit: number, pegel: number, dauer: number, hoeher: number) => {
    const q = rauschen(ctx, dauer + 0.01);
    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 1800 * tief;
    const r1 = ctx.createBiquadFilter();
    r1.type = "peaking";
    r1.frequency.value = (2600 + s1 * 900) * tief * hoeher;
    r1.Q.value = 7;
    r1.gain.value = 14;
    const r2 = ctx.createBiquadFilter();
    r2.type = "peaking";
    r2.frequency.value = (5200 + s3 * 1600) * tief * hoeher;
    r2.Q.value = 6;
    r2.gain.value = 10;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, zeit);
    g.gain.linearRampToValueAtTime(pegel, zeit + 0.0006);
    g.gain.exponentialRampToValueAtTime(pegel * 0.15, zeit + dauer * 0.35);
    g.gain.exponentialRampToValueAtTime(0.0001, zeit + dauer);
    q.connect(hp).connect(r1).connect(r2).connect(g).connect(ausgang);
    q.start(zeit);
    q.stop(zeit + dauer + 0.01);
  };

  klack(t, 0.035 * staerke, 0.012 + s2 * 0.004, 1);
  if (leer) klack(t + 0.008, 0.02 * staerke, 0.012, 0.9);
  klack(t + 0.06 + s1 * 0.05, 0.012 * staerke, 0.009, 1.15);
}

/* Ein Raum als Impulsantwort: abklingendes Rauschen je Kanal. */
function raum(ctx: BaseAudioContext, dauer: number): AudioBuffer {
  const laenge = Math.ceil(ctx.sampleRate * dauer);
  const puffer = ctx.createBuffer(2, laenge, ctx.sampleRate);
  for (let k = 0; k < 2; k++) {
    const d = puffer.getChannelData(k);
    for (let i = 0; i < laenge; i++) {
      d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / laenge, 3.2);
    }
  }
  return puffer;
}
