"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { amServer, api, ApiFehler, type Uploadart } from "@/app/anbindung";
import { fundstuecke, type Fundstueck } from "@/app/texte/fundstuecke";

/* ===========================================================================
   Das Lesen laeuft neben der Einrichtung her, nicht vor ihr.

   Bis zum 2026-09-22 hielt der Weiter-Knopf jeder Uploadstation den Vermieter
   fest: abschicken, alle Blaetter der Reihe nach lesen lassen, dann erst
   weitergehen. Bei zwoelf Vertraegen waren das Minuten vor einem drehenden
   Ring. Entscheidung des Projektinhabers vom 2026-09-22: kein Knopf wartet
   mehr auf das Lesen. → ADR 0168

   Der Lauf wohnt deshalb hier und nicht in einer Seite. `app/einrichtung/
   layout.tsx` haelt ihn, und ein Layout ueberlebt den Wechsel zwischen den
   Seiten darunter - eine Seite nicht. Wer weitergeht, nimmt den laufenden
   Lauf mit.

   **Was er nicht ueberlebt, ist das Schliessen des Reiters.** Der Lauf steht
   im Browser, nicht auf dem Server; ein geschlossenes Fenster beendet ihn
   mitten im Stapel. Was gelesen war, bleibt gelesen - der Server haelt jede
   Antwort fest -, der Rest bleibt ungelesen und wird beim naechsten
   "Weiter" nachgeholt, denn ein geglueckt gelesenes Blatt gibt der Server
   unveraendert zurueck, ohne erneut zu lesen. Belastbar wird die Zusage erst
   mit einem Auftragsstand auf dem Server. → Issue #311

   **Seit #819 liest der Server eine Station selbst** (ADR 0310, 0311): nach
   dem Abschicken bis zu vier Blaetter zugleich, auch bei geschlossenem
   Browser, mit drei Wiederholungen je Blatt. Gegen den Server stoesst diese
   Datei eine Station deshalb nur noch an und fragt danach den Lesestand ab
   (`beobachte`); das Schliessen des Fensters ist dann kein Verlust mehr. Im
   Nachbau liest niemand im Hintergrund, dort bleibt es bei der Schleife.
   Belege ohne Station (`lies`) liest der Server weiter auf Anstoss, Blatt
   fuer Blatt.
   =========================================================================== */

/* Wie oft der Lesestand abgefragt wird, solange der Server liest. */
export const ABFRAGE_MS = 2500;

/* Wie lange die Leiste bei einem Beleg ohne Station hoechstens nachfragt,
   wenn der Server weder einen naechsten Versuch noch ein Ende meldet. So lang
   wie ein Lesevermerk, bevor der Server ihn als verwaist nimmt
   (`VERWAIST_NACH_MINUTEN`, lib/beleg/lesezustand.ts, ADR 0311 Punkt 4): eine
   ganze Reihe passt hinein, und eine stehen gebliebene Abfrage endet. */
export const NACHFRAGEN_HOECHSTENS_MS = 30 * 60_000;

/**
 * Ein Dokument, das nicht gelesen werden konnte (#1035, Lasse, Frage 9).
 *
 * Bis zum 2026-10-13 ein Satz je Problem, und welches Dokument gemeint war,
 * stand nur darin, wenn ueberhaupt. Jetzt getrennt: die Leiste setzt den Satz
 * zusammen (`problemsatz`), zaehlt die Dokumente an der Kennung und streicht
 * ein Problem, wenn der Server das Dokument spaeter doch noch liest.
 */
export type Leseproblem = {
  /** Der Beleg, null wenn unbekannt. */
  belegId: string | null;
  /** Absender oder Dateiname, null wenn keiner bekannt ist. */
  dokument: string | null;
  /** Warum es nicht ging, ohne das Dokument. */
  grund: string;
  /**
   * Wann der Server es noch einmal versucht, als ISO-Zeitpunkt vom Server
   * (`naechster_versuch`, ADR 0311 Punkt 7); null, wenn er es nicht tut.
   */
  naechsterVersuch: string | null;
};

/** Der Satz eines Problems fuer die Leiste, hoechstens zwei Saetze (ADR 0334). */
export function problemsatz(p: Leseproblem, uhrzeitVon: (iso: string) => string): string {
  if (p.naechsterVersuch) {
    return `${p.dokument ?? "Ein Dokument"} ließ sich nicht lesen. Wir versuchen es um ${uhrzeitVon(p.naechsterVersuch)} Uhr noch einmal.`;
  }
  return p.dokument ? `${p.dokument}: ${p.grund}` : p.grund;
}

/** Wie viele Dokumente betroffen sind: je Kennung eines, ohne Kennung jedes Problem fuer sich. */
export function anzahlDokumente(probleme: Leseproblem[]): number {
  const ohne = probleme.filter((p) => p.belegId === null).length;
  return new Set(probleme.flatMap((p) => (p.belegId === null ? [] : [p.belegId]))).size + ohne;
}

/* Wie ein Dokument in der Leiste heisst: der Absender, sonst der Dateiname
   (#1035, Bauauftrag Punkt 2). Der Name, den der Server bildet (ADR 0113),
   waere fuer ein ungelesenes Dokument oft nur "Dokument". */
export function dokumentname(b: { lieferant: string; original_dateiname: string | null }): string | null {
  return b.lieferant.trim() || b.original_dateiname || null;
}

/* Der Zeitpunkt des naechsten Versuchs aus einer Absage des Lesens: der
   Server legt ihn in den Rumpf, wenn er im Hintergrund weiterliest
   (`naechster_versuch`, lib/server/lesen.ts). */
function naechsterAus(f: unknown): string | null {
  if (!(f instanceof ApiFehler)) return null;
  const d = f.daten as { naechster_versuch?: unknown } | null | undefined;
  return typeof d?.naechster_versuch === "string" ? d.naechster_versuch : null;
}

export type Lesestand = {
  /** Welche Station gerade gelesen wird. Null, wenn nichts laeuft. */
  stufe: Uploadart | null;
  fertig: number;
  von: number;
  /** Was auf den bisher gelesenen Blaettern stand. */
  funde: Fundstueck[];
  /** Was nicht gelesen werden konnte, je Dokument ein Eintrag. */
  probleme: Leseproblem[];
  /**
   * Was der Vermieter wissen sollte, ohne etwas tun zu muessen (Stufe 3 nach
   * ADR 0307), je Station ein Satz. Bisher nur: eine Station mit mehr als 200
   * Dateien wird nicht zu Dokumenten zusammengefuegt (`zu_gross`, ADR 0278,
   * Issue #652). Bleibt wie die Probleme stehen, bis `quittiere`.
   */
  hinweise: string[];
  /**
   * Zaehlt nach jedem fertigen Blatt eins hoch.
   *
   * Seiten, die Gelesenes zeigen, haengen sich daran und laden neu. Ein
   * Zaehler und keine Liste: die Seite weiss selbst, was sie braucht, und
   * soll nicht raten muessen, ob sich etwas fuer sie geaendert hat.
   */
  takt: number;
  /**
   * Wann der Server ein gescheitertes Blatt das naechste Mal versucht, als
   * ISO-Zeitpunkt vom Server (ADR 0311, Punkt 7). Der frueheste, wenn es
   * mehrere sind; null, wenn keines wartet. Nur gegen den Server.
   */
  naechsterVersuch: string | null;
  /**
   * Wahr, wenn der Lauf nach dem Neuladen der Seite wieder aufgenommen ist
   * und nicht gerade erst begonnen hat (Issue #311). Die Leiste meldet sich
   * dann nicht noch einmal gross in der Mitte.
   */
  wiederaufgenommen: boolean;
  /**
   * Stationen, die waehrend der Beobachtung bereit zum Pruefen wurden
   * (ADR 0326, Punkt 5). Wer dann nicht auf ihrer Warteseite steht, sieht es
   * in der Leiste mit einem Knopf dorthin. Bleibt bis `quittiere`.
   */
  bereit: Uploadart[];
};

const LEER: Lesestand = { stufe: null, fertig: 0, von: 0, funde: [], probleme: [], hinweise: [], takt: 0, naechsterVersuch: null, wiederaufgenommen: false, bereit: [] };

type Lesevorgang = Lesestand & {
  laeuft: boolean;
  /**
   * Startet das Lesen einer Station und kehrt sofort zurueck.
   *
   * Die Zusage loest sich auf, sobald die Station abgeschickt ist - erst
   * danach darf gelesen werden (ADR 0079, 0080), und erst danach darf die
   * Seite weitergehen. Das ist der eine Augenblick, den der Knopf noch
   * abwartet: er dauert einen Wimpernschlag und nicht Minuten.
   *
   * Falsch, wenn das Abschicken nicht ging. Dann bleibt die Seite stehen und
   * nennt es.
   */
  starte: (stufe: Uploadart, belegIds: string[]) => Promise<boolean>;
  /**
   * Liest Belege ohne Station, etwa Rechnungen aus `/belege/neu` (ADR 0292,
   * Issue #579). Nichts wird abgeschickt: ein Beleg ohne Station ist sofort
   * lesbar (ADR 0078). Haengt sich an einen laufenden Lauf an, wie `starte`.
   */
  lies: (belegIds: string[], art?: { pdf?: boolean; name?: string }) => void;
  /** Raeumt Funde, Probleme und bereite Stationen weg, wenn der Vermieter sie gesehen hat. */
  quittiere: () => void;
  /**
   * Nimmt eine Station aus `bereit`, auch waehrend anderswo gelesen wird:
   * wer ihre Pruefseite geoeffnet hat, braucht den Knopf dorthin nicht mehr
   * (ADR 0326, Punkt 5; Nachpruefung zu #904).
   */
  bereitGesehen: (stufe: Uploadart) => void;
  /**
   * Wahr, solange eine Warteseite steht (ADR 0326, Punkt 3). Sie zeigt
   * Zaehler, Fund und Versuch selbst; die Leiste nennt dann nur noch bereite
   * Stationen, am Rand. Zwei Zaehler mit verschiedenen Zahlen und eine
   * Leiste ueber der halben Karte waren die Folge (UI-Pruefung zu #904,
   * 2026-10-15).
   */
  aufWarteseite: boolean;
  /** Meldet eine Warteseite an; die Rueckgabe meldet sie wieder ab. */
  warteseiteSteht: () => () => void;
};

const Zusammenhang = createContext<Lesevorgang | null>(null);

/* Wie viele PDFs ohne Station zugleich gelesen werden (#1035). Eine Stelle,
   damit die Zahl nicht an zweien auseinanderlaeuft. */
export const GLEICHZEITIG_PDF = 4;

/* **Was entfernt ist, wird nicht mehr gelesen** (Issue #658, B3). Bis zum
   2026-10-05 las die Schlange auch Dokumente, die der Vermieter waehrend des
   Laufs entfernt hatte: im Testlauf vom 04.10. acht Anfragen, alle mit 404,
   und jede stand als Problem in der Leiste. Wer ein Dokument entfernt, meldet
   es hier; die Schlange ueberspringt es dann. Auf Modulebene und nicht im
   Provider, damit jeder Weg zum Entfernen es melden kann, auch ausserhalb der
   Einrichtung, wo es keinen Lauf gibt. */
const entfernt = new Set<string>();

export function entferntMelden(id: string): void {
  entfernt.add(id);
}

/* Ein zurueckgeholtes Dokument darf wieder gelesen werden (ADR 0330, #921). */
export function zurueckMelden(id: string): void {
  entfernt.delete(id);
}

export function Leseprovider({ children }: { children: React.ReactNode }) {
  const [stand, setStand] = useState<Lesestand>(LEER);
  /* Wahr, solange eine Schleife laeuft. Als Ref und nicht als Zustand: der
     zweite Aufruf soll auch dann abgewiesen werden, wenn React den neuen
     Zustand noch nicht gezeigt hat. */
  const laeuftRef = useRef(false);
  const [laeuft, setLaeuft] = useState(false);

  /* Auch `bereit`: bis zum 2026-10-15 blieb es stehen, und das Kreuz nahm
     „bereit zum Prüfen“ nicht weg (Nachpruefung zu #904). */
  const quittiere = useCallback(() => {
    setStand((s) => (s.stufe === null ? { ...s, funde: [], probleme: [], hinweise: [], bereit: [] } : s));
  }, []);
  const [warteseiten, setWarteseiten] = useState(0);
  const warteseiteSteht = useCallback(() => {
    setWarteseiten((n) => n + 1);
    return () => setWarteseiten((n) => n - 1);
  }, []);
  const bereitGesehen = useCallback((stufe: Uploadart) => {
    setStand((s) => (s.bereit.includes(stufe) ? { ...s, bereit: s.bereit.filter((st) => st !== stufe) } : s));
  }, []);

  /* **Was waehrend eines Laufs dazukommt, wird angehaengt, nicht
     weggelassen.** Bis zum 2026-10-04 kehrte ein zweiter Aufruf waehrend eines
     Laufs sofort mit "ging" zurueck: die Station wurde nicht abgeschickt und
     ihre Blaetter nicht gelesen. Wer seine Abrechnung ablegte, waehrend die
     Vertraege noch gelesen wurden, sah sie danach als "Noch nicht gelesen",
     obwohl er abgeschickt hatte, und die Umlage fand sie nicht. Jetzt geht
     die Station sofort hinaus, und ihre Blaetter stellen sich hinten an - eine
     Schleife, nacheinander, wie Issue #318 es will. */
  /* `nebeneinander`: ein PDF ohne Station, das neben anderen gelesen werden
     darf (#1035). Alles andere liest wie bisher allein. `nachfragen`: ein
     Beleg ohne Station (`lies`); scheitert er, fragt die Leiste nach. */
  const schlange = useRef<{ id: string; stufe: Uploadart; nebeneinander: boolean; name?: string; nachfragen: boolean }[]>([]);

  /* **Nachfragen, ob der Server es doch noch liest** (#1035, B9-A). Einen
     Beleg ohne Station liest der Server nach einer Absage im Hintergrund
     weiter (ADR 0311); bis zum 2026-10-13 erfuhr die Leiste davon nichts. Im
     Lauf vom 2026-10-12 war die Abrechnung des Messdienstes um 21:01 gelesen,
     die Leiste sagte weiter "nicht gelesen", und sie wurde ein zweites Mal
     hochgeladen. Jetzt fragt die Leiste die Belegliste im Takt von
     `beobachte` ab: gelesen streicht das Problem, ein naechster Versuch
     nennt die Uhrzeit, ein endgueltiger Lesefehler laesst es stehen. Kein
     neuer Serverwert: `naechster_versuch` und `lesefehler` stehen schon in
     der Liste (lib/server/belege.ts). Nur gegen den Server; im Nachbau liest
     niemand im Hintergrund. */
  /* Je Beleg: seit wann ohne Nachricht vom Server, und ob er schon einen
     weiteren Versuch angekuendigt hat. */
  const nachgefragt = useRef(new Map<string, { seit: number; wiederholt: boolean }>());
  const fragtNach = useRef(false);
  const frageNach = useCallback((id: string, wiederholt: boolean) => {
    if (!amServer("belegeAuflisten") || !amServer("belegAuslesen")) return;
    nachgefragt.current.set(id, { seit: Date.now(), wiederholt });
    if (fragtNach.current) return;
    fragtNach.current = true;
    void (async () => {
      while (nachgefragt.current.size > 0) {
        await new Promise((r) => setTimeout(r, ABFRAGE_MS));
        let alle: Awaited<ReturnType<ReturnType<typeof api>["belegeAuflisten"]>>;
        try {
          alle = await api().belegeAuflisten();
        } catch {
          /* Beim naechsten Takt noch einmal; das Problem bleibt, wie es ist. */
          continue;
        }
        const jetzt = Date.now();
        const weg: string[] = [];
        const aenderung = new Map<string, Partial<Leseproblem>>();
        for (const [id, { seit, wiederholt }] of [...nachgefragt.current]) {
          const b = alle.find((x) => x.id === id);
          /* Entfernt: kein Problem mehr, der Vermieter wollte es so. */
          if (!b || entfernt.has(id)) {
            nachgefragt.current.delete(id);
            weg.push(id);
            continue;
          }
          const dokument = dokumentname(b);
          if (b.naechster_versuch) {
            /* Der Server wartet auf den naechsten Versuch: weiter fragen. */
            nachgefragt.current.set(id, { seit: jetzt, wiederholt: true });
            aenderung.set(id, { naechsterVersuch: b.naechster_versuch, ...(dokument ? { dokument } : {}) });
          } else if (b.lesefehler || b.status === "nicht_lesbar") {
            /* Endgueltig: das Problem bleibt. Nach Wiederholungen mit dem Weg
               zu "Wiederholen" (#1035, Punkt 3) statt des ersten Grundes, der
               einen Versuch ankuendigte; nicht der Satz des Servers, der
               bittet (ADR 0334, Punkt 4). Ohne Wiederholung bleibt der Grund
               der ersten Absage stehen. */
            nachgefragt.current.delete(id);
            aenderung.set(id, {
              naechsterVersuch: null,
              ...(wiederholt ? { grund: "Auch nach mehreren Versuchen nicht lesbar. Auf der Seite des Dokuments steht „Wiederholen“." } : {}),
              ...(dokument ? { dokument } : {}),
            });
          } else if (b.status !== "abgelegt") {
            /* Gelesen. */
            nachgefragt.current.delete(id);
            weg.push(id);
          } else if (jetzt - seit > NACHFRAGEN_HOECHSTENS_MS) {
            /* Abgelegt ohne Versuch und ohne Ende: der Server liest gerade,
               oder die Reihe ist stehen geblieben. Nach einer ganzen Reihe
               wird nicht mehr gefragt; das Problem bleibt. */
            nachgefragt.current.delete(id);
          }
        }
        if (weg.length === 0 && aenderung.size === 0) continue;
        setStand((s) => ({
          ...s,
          probleme: s.probleme
            .filter((p) => p.belegId === null || !weg.includes(p.belegId))
            .map((p) => (p.belegId !== null && aenderung.has(p.belegId) ? { ...p, ...aenderung.get(p.belegId) } : p)),
          takt: weg.length > 0 ? s.takt + 1 : s.takt,
        }));
      }
      fragtNach.current = false;
    })();
  }, []);
  /* Was in diesem Lauf schon gelesen wird oder ansteht: ein zweites Weiter
     derselben Station haengt dieselben Blaetter nicht noch einmal an. Nach dem
     Lauf geleert, damit ein spaeteres Weiter Gescheitertes erneut versucht. */
  const imLauf = useRef(new Set<string>());

  /* Haengt Belege an die Schlange und startet den Lauf, wenn keiner laeuft.
     Gemeinsam fuer `starte` (mit Station) und `lies` (ohne). */
  const einreihen = useCallback((stufe: Uploadart, belegIds: string[], nebeneinander = false, name?: string, nachfragen = false) => {
    const neu = belegIds.filter((id) => !imLauf.current.has(id));
    for (const id of neu) {
      imLauf.current.add(id);
      schlange.current.push({ id, stufe, nebeneinander, name, nachfragen });
    }

    if (laeuftRef.current) {
      /* Der Lauf nimmt sie mit; die Leiste zaehlt sie dazu. */
      if (neu.length > 0) setStand((s) => ({ ...s, von: s.von + neu.length }));
      return;
    }
    if (neu.length === 0) return;

    laeuftRef.current = true;
    setLaeuft(true);
    /* Eine bereite Station bleibt bereit, wenn danach eine andere zu lesen
       beginnt (Nachpruefung zu #904). */
    setStand((alt) => ({ ...LEER, stufe, von: neu.length, bereit: alt.bereit }));

    /* Ein Blatt lesen und das Ergebnis in den Stand schreiben. */
    const liesEines = async ({ id, stufe: dieseStufe, name, nachfragen }: { id: string; stufe: Uploadart; name?: string; nachfragen: boolean }) => {
      let neue: Fundstueck[] = [];
      let problem: Leseproblem | null = null;
      setStand((s) => (s.stufe === dieseStufe ? s : { ...s, stufe: dieseStufe }));
      if (!entfernt.has(id)) {
        try {
          const antwort = await api().belegAuslesen(id);
          neue = fundstuecke(antwort.vorschlag);
        } catch (f) {
          /* Entfernt, waehrend es gelesen wurde: der Server sagt es seit
             #677 mit 404 statt 500 (B2). Das ist kein Problem, der
             Vermieter wollte es so. */
          if (!(f instanceof ApiFehler && f.code === "beleg_nicht_gefunden")) {
            /* Mit dem Dokument, wenn sein Name bekannt ist (#1035, Lasse,
               Frage 9): bis zum 2026-10-13 stand nur der Grund da, und
               welches Dokument gemeint war, sagte niemand. */
            const grund = f instanceof ApiFehler ? f.message : "Eine Datei konnte nicht gelesen werden.";
            const naechster = naechsterAus(f);
            problem = { belegId: id, dokument: name ?? null, grund, naechsterVersuch: naechster };
            if (nachfragen) frageNach(id, naechster !== null);
          }
        }
      }
      /* Ein Dokument steht hoechstens einmal da: ein neuer Versuch ersetzt
         das alte Problem, ein geglueckter streicht es. */
      setStand((s) => ({
        ...s,
        fertig: s.fertig + 1,
        funde: [...s.funde, ...neue],
        probleme: [...s.probleme.filter((p) => p.belegId !== id), ...(problem === null ? [] : [problem])],
        takt: s.takt + 1,
      }));
    };

    /* Bewusst ohne `await` vor dem Rueckgabewert: die Seite soll weitergehen,
       waehrend das hier laeuft.

       **Bis zu vier PDFs nebeneinander** (#1035, Lasse, Frage 7): acht
       Rechnungen dauerten im Lauf vom 2026-10-12 nacheinander rund sieben
       Minuten. Ein Foto oder ein Blatt mit Station liest weiter allein: es
       wartet, bis die laufenden fertig sind, und haelt die Schlange, bis es
       selbst fertig ist. */
    void (async () => {
      const laufend = new Set<Promise<void>>();
      for (let naechstes = schlange.current.shift(); naechstes; naechstes = schlange.current.shift()) {
        if (!naechstes.nebeneinander) {
          await Promise.all(laufend);
          await liesEines(naechstes);
          continue;
        }
        while (laufend.size >= GLEICHZEITIG_PDF) await Promise.race(laufend);
        const p: Promise<void> = liesEines(naechstes).finally(() => { laufend.delete(p); });
        laufend.add(p);
        /* Ist die Schlange gerade leer, auf die laufenden warten: waehrend
           sie lesen, kann noch etwas dazukommen. */
        while (schlange.current.length === 0 && laufend.size > 0) await Promise.race(laufend);
      }
      await Promise.all(laufend);
      /* Die Station faellt weg, Funde und Probleme bleiben stehen: sie sind
         das Ergebnis, und der Vermieter soll es noch sehen, wenn er erst
         spaeter hinsieht. `quittiere` raeumt sie weg. */
      setStand((s) => ({ ...s, stufe: null }));
      imLauf.current.clear();
      laeuftRef.current = false;
      setLaeuft(false);
    })();
  }, [frageNach]);

  /* **Gegen den Server: nur beobachten** (ADR 0311). Je beobachteter Station
     ihre Blaetter; die Schleife fragt den Lesestand ab, bis jede fertig ist.
     Fuer die Funde in der Leiste holt sie ein frisch gelesenes Blatt einmal
     ab - der Server gibt ein gelesenes unveraendert zurueck, ohne zu lesen. */
  const beobachtet = useRef(new Map<Uploadart, Set<string>>());
  const abgeholt = useRef(new Set<string>());
  const gemeldet = useRef(new Set<string>());
  const beobachte = useCallback((stufe: Uploadart, belegIds: string[], wiederaufgenommen = false) => {
    const schon = beobachtet.current.get(stufe) ?? new Set<string>();
    for (const id of belegIds) schon.add(id);
    beobachtet.current.set(stufe, schon);
    /* Wird diese Station (wieder) gelesen, ist sie nicht mehr bereit; wird
       sie es danach, meldet die Leiste es noch einmal. */
    gemeldet.current.delete(`bereit:${stufe}`);
    setStand((alt) => (alt.bereit.includes(stufe) ? { ...alt, bereit: alt.bereit.filter((st) => st !== stufe) } : alt));
    if (laeuftRef.current) return;
    laeuftRef.current = true;
    setLaeuft(true);
    /* Andere bereite Stationen bleiben bereit (Nachpruefung zu #904): bis
       zum 2026-10-15 loeschte ein neuer Lauf ihre Meldung. */
    setStand((alt) => ({ ...LEER, stufe, von: schon.size, wiederaufgenommen, bereit: alt.bereit.filter((st) => st !== stufe) }));

    void (async () => {
      while (beobachtet.current.size > 0) {
        try {
          const ls = await api().uploadLesestand();
          let fertig = 0;
          let von = 0;
          let laufend: Uploadart | null = null;
          let naechsterVersuch: string | null = null;
          const neueProbleme: Leseproblem[] = [];
          const neueHinweise: string[] = [];
          const neuBereit: Uploadart[] = [];
          for (const [st, ids] of [...beobachtet.current]) {
            const s = ls.stationen.find((x) => x.stufe === st);
            if (!s) {
              beobachtet.current.delete(st);
              continue;
            }
            von += s.insgesamt;
            fertig += s.insgesamt - s.offen - s.wird_gelesen - s.gescheitert;
            if (!s.fertig && laufend === null) laufend = st;
            const offen = new Set(s.offene_blaetter.map((b) => b.beleg_id));
            /* Der frueheste anstehende Versuch. Ein Vergleich zweier
               Zeitpunkte vom Server, keine Rechnung. Gleich in welchem
               Zustand das Blatt steht: bis zum 2026-10-10 galt nur
               `gescheitert`, und der Server schickt den Zeitpunkt, waehrend
               er zwischen zwei Versuchen wartet und das Blatt als
               `wird_gelesen` fuehrt. Der Satz erschien deshalb nie (Issue
               #944, Befund B-fehler-und-mieter). */
            for (const b of s.offene_blaetter) {
              if (!b.naechster_versuch) continue;
              if (naechsterVersuch === null || new Date(b.naechster_versuch) < new Date(naechsterVersuch)) naechsterVersuch = b.naechster_versuch;
            }
            for (const id of ids) {
              if (offen.has(id) || abgeholt.current.has(id) || entfernt.has(id)) continue;
              abgeholt.current.add(id);
              api().belegAuslesen(id)
                .then((a) => {
                  const neue = fundstuecke(a.vorschlag);
                  if (neue.length > 0) setStand((alt) => ({ ...alt, funde: [...alt.funde, ...neue] }));
                })
                .catch(() => { /* Ein Fund weniger in der Leiste; gelesen ist es trotzdem. */ });
            }
            for (const id of s.nicht_lesbar) {
              if (gemeldet.current.has(id)) continue;
              gemeldet.current.add(id);
              neueProbleme.push({
                belegId: id,
                dokument: null,
                grund: "Ein Dokument ließ sich auch nach mehreren Versuchen nicht lesen. Auf der Prüfseite steht es mit „Wiederholen“.",
                naechsterVersuch: null,
              });
            }
            /* Mehr als 200 Dateien: der Server fuegt diese Station nicht
               zusammen, jede Datei bleibt ein Dokument fuer sich. Kein
               Fehler, gelesen wird trotzdem. Die Grenze kennt nur der
               Server; hier steht nur seine Antwort. */
            if (s.zu_gross && !gemeldet.current.has(`zu_gross:${st}`)) {
              gemeldet.current.add(`zu_gross:${st}`);
              neueHinweise.push("Mehr als 200 Dateien: jede bleibt ein eigenes Dokument.");
            }
            if (s.fertig) {
              beobachtet.current.delete(st);
              if (!gemeldet.current.has(`bereit:${st}`)) {
                gemeldet.current.add(`bereit:${st}`);
                neuBereit.push(st);
              }
            }
          }
          /* **Mit dem Dokument, wenn sein Name bekannt ist** (#1035,
             Bauauftrag Punkt 2): der Lesestand nennt nur die Kennung, die
             Belegliste Absender und Dateiname. Einmal je Abfrage mit neuen
             Problemen gefragt; geht das nicht, bleibt der Satz ohne Namen. */
          if (neueProbleme.length > 0) {
            try {
              const alle = await api().belegeAuflisten();
              for (const p of neueProbleme) {
                const b = alle.find((x) => x.id === p.belegId);
                const dokument = b ? dokumentname(b) : null;
                if (!dokument) continue;
                p.dokument = dokument;
                p.grund = "Auch nach mehreren Versuchen nicht lesbar. Auf der Prüfseite steht es mit „Wiederholen“.";
              }
            } catch {
              /* Ohne Namen; der Satz sagt trotzdem, was gilt. */
            }
          }
          setStand((alt) => ({
            ...alt,
            stufe: laufend ?? alt.stufe,
            fertig,
            von,
            naechsterVersuch,
            probleme: neueProbleme.length ? [...alt.probleme, ...neueProbleme] : alt.probleme,
            hinweise: neueHinweise.length ? [...alt.hinweise, ...neueHinweise] : alt.hinweise,
            bereit: neuBereit.length ? [...alt.bereit, ...neuBereit] : alt.bereit,
            takt: fertig !== alt.fertig || neueProbleme.length ? alt.takt + 1 : alt.takt,
          }));
        } catch {
          /* Eine Abfrage, die scheitert, wird beim naechsten Takt wiederholt;
             gelesen wird am Server trotzdem. */
        }
        if (beobachtet.current.size > 0) await new Promise((r) => setTimeout(r, ABFRAGE_MS));
      }
      setStand((alt) => ({ ...alt, stufe: null, naechsterVersuch: null, takt: alt.takt + 1 }));
      laeuftRef.current = false;
      setLaeuft(false);
    })();
  }, []);

  /* **Nach dem Neuladen weiter beobachten** (Issue #311). Der Server liest
     eine abgeschickte Station weiter, auch wenn die Seite neu geladen oder
     das Fenster geschlossen war (ADR 0311). Bis zum 2026-10-07 wusste die
     Seite danach nichts mehr davon: die Leiste fehlte, bis die Station
     fertig war. Jetzt fragt sie beim Laden einmal den Lesestand ab und
     beobachtet jede Station weiter, an der der Server gerade liest oder einen
     Versuch wiederholen will. Nur das: ein Blatt, das bloss "offen" ist, kann
     zu einer Station gehoeren, die noch gar nicht abgeschickt ist. */
  useEffect(() => {
    if (!amServer("uploadLesestand")) return;
    let ab = false;
    api().uploadLesestand()
      .then((ls) => {
        if (ab) return;
        for (const s of ls.stationen) {
          if (s.fertig || s.wird_gelesen + s.gescheitert === 0) continue;
          /* Nie abgeschickt: dort liest niemand, und eine Leiste „wird
             gelesen“ stuende verwaist da (#904, #1150). Der Server sagt es
             seit dem 2026-10-16 mit `abgeschickt`; fehlt das Feld (Nachbau),
             bleibt es bei der Regel davor. */
          if (s.abgeschickt === false) continue;
          beobachte(s.stufe, s.offene_blaetter.map((b) => b.beleg_id), true);
        }
      })
      .catch(() => { /* Dann eben ohne Leiste; gelesen wird am Server trotzdem. */ });
    return () => { ab = true; };
  }, [beobachte]);

  const starte = useCallback(async (stufe: Uploadart, belegIds: string[]): Promise<boolean> => {
    /* Abschicken ist idempotent: auch waehrend eines Laufs, sonst bliebe die
       Station offen (ADR 0079, 0080). */
    try {
      await api().uploadStufeAbschliessen(stufe);
    } catch {
      return false;
    }
    /* Liest der Server selbst (seit #819), wird nur beobachtet. */
    if (amServer("uploadLesestand")) beobachte(stufe, belegIds);
    else einreihen(stufe, belegIds);
    return true;
  }, [einreihen, beobachte]);

  /* Fotos ohne Station lesen seit ADR 0362, Punkt 1 ebenfalls nebeneinander:
     der Anschluss beim Lesen, der das Nacheinander noetig machte, ist weg;
     zusammengefuegt wird am Server erst nach dem Lesen (#1035). */
  const lies = useCallback((belegIds: string[], art?: { pdf?: boolean; name?: string }) => einreihen("rechnung", belegIds, true, art?.name, true), [einreihen]);

  const wert = useMemo<Lesevorgang>(
    () => ({ ...stand, laeuft, starte, lies, quittiere, bereitGesehen, aufWarteseite: warteseiten > 0, warteseiteSteht }),
    [stand, laeuft, starte, lies, quittiere, bereitGesehen, warteseiten, warteseiteSteht],
  );

  /* Solange gelesen wird, fragt der Browser vor dem Schliessen oder
     Verlassen nach. Seit dem 2026-10-05 (Gesamtpruefung): der Lauf ueberlebt
     ein geschlossenes Fenster nicht (siehe oben, Issue #311), und nichts
     sagte das. Den Wortlaut der Rueckfrage legt der Browser fest. */
  useEffect(() => {
    /* Gegen den Server liest er weiter, auch bei geschlossenem Fenster
       (ADR 0311): dann keine Rueckfrage. */
    if (stand.stufe === null || amServer("uploadLesestand")) return;
    const halt = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener("beforeunload", halt);
    return () => window.removeEventListener("beforeunload", halt);
  }, [stand.stufe]);

  return <Zusammenhang.Provider value={wert}>{children}</Zusammenhang.Provider>;
}

/**
 * Der laufende Lesevorgang.
 *
 * Ausserhalb des Providers steht ein leerer Stand mit einem `starte`, das
 * nichts tut. So bleibt eine Seite ausserhalb der Einrichtung benutzbar, ohne
 * dass jeder Aufrufer auf null prueft.
 */
export function useLesevorgang(): Lesevorgang {
  const aus = useContext(Zusammenhang);
  return (
    aus ?? {
      ...LEER,
      laeuft: false,
      starte: async () => true,
      lies: () => {},
      quittiere: () => {},
      bereitGesehen: () => {},
      aufWarteseite: false,
      warteseiteSteht: () => () => {},
    }
  );
}
