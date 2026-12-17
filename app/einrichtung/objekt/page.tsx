"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useFeldFokus, useRueckweg } from "@/app/feld-fokus";
import { Seitenrahmen, Fusszeile } from "@/components/seitenrahmen";
import { Karte, Hinweis } from "@/components/schale";
import { Pflichthinweis } from "@/components/feld";
import { Maengelliste } from "@/components/maengelliste";
import { abgleicheLaden, naechsterSchrittNachUpload } from "@/components/upload";
import { Knopf, Verweisknopf, Textknopf } from "@/components/knopf";
import { EntfernenRueckfrage } from "@/components/entfernen-rueckfrage";
import {
  IconAufwaerts,
  IconPlus,
  IconPfeilRechts,
  IconPfeilLinks,
} from "@/components/icons";
import {
  ObjektFormular,
  neuesObjektForm,
  ausObjekt,
  neueEinheitForm,
  alsObjektaenderung,
  kennung,
  fehlendeEinrichtungspflicht,
  einrichtungspflichtFehler,
  fehlendeEinheitspflicht,
  einheitspflichtFehler,
  ersteOffeneEinheit,
  objektName,
  gleicheAnschrift,
  dubletteOffen,
  objektfehlerVomServer,
  objektstelle,
  type Einrichtungspflichtfeld,
  type Einheitspflichtfeld,
  type ObjektForm,
  type EinheitForm,
} from "@/components/objektformular";
import {
  api,
  ApiFehler,
  type Objekt,
} from "@/app/anbindung";

/* ===========================================================================
   Schritt 4: das Haus und seine Wohnungen - mehrere Objekte, mit Upload.
   Das Formular selbst ist der Baustein ObjektFormular; er steht auch auf der
   Stammdaten-Seite. Die Mietverhaeltnisse kommen im naechsten Schritt.

   KEIN Upload mehr auf dieser Seite: seit dem 2026-09-07 hat der Schritt
   "Upload" davor einen eigenen Ablauf, in dem Unterlagen je Art hochgeladen
   werden. Ein zweiter Kasten hier waere dieselbe Sache ein zweites Mal.
   Entscheidung des Projektinhabers.
   =========================================================================== */

/* Feste Schluessel fuer die erste Zeile: ein Zufallswert entstuende auf dem
   Server anders als im Browser und braeche die Uebernahme (Hydration). */
const ERSTES_OBJEKT = "objekt-1";
const ERSTE_EINHEIT = "einheit-1";

/* Die Seite liest `?feld=` und `?zurueck=` aus der Adresse
   (`app/feld-fokus.ts`). Die gibt es beim Vorab-Erzeugen nicht, und ohne
   diese Grenze bricht `next build` hier ab. Solange sie wartet, steht der
   leere Rahmen da - mit Ueberschrift und Fortschrittsleiste wie sonst. */
export default function ObjektSeite() {
  return (
    <Suspense fallback={<Seitenrahmen aktuell="objekt" titel="Objekt anlegen">{null}</Seitenrahmen>}>
      <ObjektAnlegen />
    </Suspense>
  );
}

function ObjektAnlegen() {
  const router = useRouter();

  const [objekte, setObjekte] = useState<ObjektForm[]>(() => [neuesObjektForm(ERSTES_OBJEKT)]);
  const [offen, setOffen] = useState<Record<string, boolean>>({ [ERSTES_OBJEKT]: true });
  const [einheiten, setEinheiten] = useState<Record<string, EinheitForm[]>>(
    () => ({ [ERSTES_OBJEKT]: [neueEinheitForm(ERSTE_EINHEIT)] }),
  );
  const [offeneEinheiten, setOffeneEinheiten] = useState<Set<string>>(() => new Set([ERSTE_EINHEIT]));

  /* Kommt der Nutzer aus der Lueckenliste des Abschlusses, springt der Fokus
     in das Feld, das dort genannt war. → ADR 0169 */
  const gesuchtesFeld = useFeldFokus(objekte.length > 0);
  /* Kam der Nutzer aus der Lueckenliste, geht es dorthin zurueck - und nicht
     den Rest des Ablaufs entlang. Diese Seite speichert erst beim Druck auf
     "Weiter"; ohne den Rueckweg traegt er die Angabe ein, geht zurueck und
     hat nichts gespeichert. → ADR 0174 Folgen */
  const rueckweg = useRueckweg();
  const [laeuft, setLaeuft] = useState(false);
  /* Der ApiFehler selbst und nicht nur seine Meldung: er traegt die
     Maengelliste des Servers, und die ist der Unterschied zwischen "Die
     Angaben sind nicht vollstaendig" und der Angabe, welche fehlt. */
  const [fehler, setFehler] = useState<ApiFehler | string | null>(null);
  /* Welches Haus die Absage betrifft. Getrennt vom Fehler, damit der
     ApiFehler samt Maengelliste erhalten bleibt. */
  const [fehlerHaus, setFehlerHaus] = useState<string | null>(null);
  /* Die Maengel des Servers am Feld (ADR 0334, #983): fuer welches Haus, mit
     den Schluesseln der Einheiten in der Reihenfolge, in der sie gingen. */
  const [amFeld, setAmFeld] = useState<{ objekt: string; gesendet: string[]; saetze: Record<string, string> } | null>(null);

  /* Was schon im Bestand steht, wird geladen und NICHT ueberschrieben.
     Bis zum 2026-09-07 begann diese Seite immer mit einem leeren Formular
     und ersetzte beim Speichern den ganzen Bestand. Das war harmlos, solange
     vor ihr nie ein Objekt entstand - seit der Upload in Teilschritt 3
     Haeuser anlegt, waere es Datenverlust. */
  /* Scheitert das Laden, steht kein leeres Formular da, sondern der Fehler
     und "Wiederholen" (2026-10-04). Wer sonst sein vorhandenes Haus neu
     eintraegt, legt es doppelt an oder trifft "Anschrift belegt" ohne
     Haekchen - es stand ja nicht auf der Seite. */
  const [ladefehler, setLadefehler] = useState(false);
  const [ladeversuch, setLadeversuch] = useState(0);

  useEffect(() => {
    let aktiv = true;
    api()
      .objekteLaden()
      .then((os) => {
        if (aktiv) setLadefehler(false);
        if (!aktiv || os.length === 0) return;
        const formulare = os.map(ausObjekt);
        setObjekte(formulare.map((f) => f.objekt));
        /* Kommt der Nutzer aus der Lueckenliste, steht alles offen: sonst
           liegt das gesuchte Feld in einem zugeklappten Abschnitt und der
           Sprung geht ins Leere. → ADR 0169 */
        setOffen(Object.fromEntries(formulare.map((f, i) => [f.objekt.schluessel, gesuchtesFeld !== null || i === 0])));
        setEinheiten(
          Object.fromEntries(formulare.map((f) => [f.objekt.schluessel, f.einheiten])),
        );
        setOffeneEinheiten(
          gesuchtesFeld !== null
            ? new Set(formulare.flatMap((f) => f.einheiten.map((e) => e.schluessel)))
            : new Set(),
        );
      })
      .catch((f) => {
        if (!aktiv) return;
        /* Bis zum 2026-09-14 wurde hier **jeder** Fehler verschluckt, mit der
           Begruendung "ohne Sitzung oder ohne Bestand bleibt das leere Formular
           stehen". Das ist bei einer abgelaufenen Sitzung genau der falsche
           Ausgang, und es haengt mit den doppelten Haeusern zusammen: still
           mit einem leeren Formular anzufangen heisst, ohne Kennungen
           anzufangen — und dann wird aus dem naechsten Speichern eine Kopie.

           Eine fehlende Sitzung bleibt stumm, denn dafuer ist dieser Weg
           gedacht. Alles andere kommt auf den Bildschirm. */
        if (f instanceof ApiFehler && f.code === "nicht_angemeldet") return;
        setFehler(f instanceof ApiFehler ? f : "Der Bestand liess sich nicht laden.");
        setLadefehler(true);
      });
    return () => {
      aktiv = false;
    };
    /* `gesuchtesFeld` steht beim ersten Aufbau fest - es kommt aus der Adresse
       und aendert sich auf dieser Seite nicht mehr. Als Abhaengigkeit wuerde
       es den Bestand ein zweites Mal laden.
       eslint-disable-next-line react-hooks/exhaustive-deps */
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ladeversuch]);

  function einheitUmschalten(schluessel: string) {
    setOffeneEinheiten((menge) => {
      const neu = new Set(menge);
      if (neu.has(schluessel)) neu.delete(schluessel);
      else neu.add(schluessel);
      return neu;
    });
  }

  /* --- Was der Server zurueckgibt, kommt zurueck in den Zustand -------------

     Das ist nicht Kosmetik, sondern die Haelfte des Fixes gegen die doppelten
     Haeuser. Diese Seite liest den Bestand nur beim Montieren (Effekt oben).
     Wer zweimal "Weiter" druecken kann, ohne dass die Seite neu laedt, haette
     beim zweiten Mal noch immer `id === undefined` im Formular und legte
     dasselbe Haus erneut an — genau so wurden am 2026-09-13 aus einem Haus
     vier.

     Gerufen wird es auch im Fehlerfall: sind zwei von drei Haeusern gespeichert
     und das dritte scheitert, muessen die zwei ihre Kennung behalten, sonst
     legt der naechste Versuch sie ein zweites Mal an. */
  function uebernehme(gespeichert: Map<string, Objekt>) {
    if (gespeichert.size === 0) return;
    const formulare = new Map([...gespeichert].map(([alt, o]) => [alt, ausObjekt(o)] as const));
    setObjekte((os) => os.map((o) => formulare.get(o.schluessel)?.objekt ?? o));
    setEinheiten((alle) => {
      const neu = { ...alle };
      for (const [alt, f] of formulare) {
        delete neu[alt];
        neu[f.objekt.schluessel] = f.einheiten;
      }
      return neu;
    });
    setOffen((alle) => {
      const neu = { ...alle };
      for (const [alt, f] of formulare) {
        const war = neu[alt] ?? false;
        delete neu[alt];
        neu[f.objekt.schluessel] = war;
      }
      return neu;
    });
    /* `offeneEinheiten` bleibt, wie es ist: die Wohnungen tragen jetzt andere
       Schluessel, und einer, der zu keiner Wohnung passt, klappt nichts auf.
       Genau umzuschluesseln waere Aufwand fuer einen zugeklappten Kasten. */
  }

  /* Welches Haus gerade nach einer Bestaetigung zum Entfernen fragt. Zwei
     Schritte statt eines Dialogs, wie auf der Stammdaten-Seite: einen
     Dialog-Baustein gibt es nicht, und ein Browser-Dialog passt nicht ins
     Designsystem. */
  const [wegBestaetigen, setWegBestaetigen] = useState<string | null>(null);

  /* Ein Haus wieder entfernen, mitsamt seinen Wohnungen.

     Bis zum 2026-09-14 raeumte das nur den Zustand auf, und das war richtig,
     solange die Seite beim Speichern den ganzen Bestand ersetzte. Jetzt
     speichert sie je Haus: ein nur im Zustand entferntes Haus waere beim
     naechsten Laden wieder da. `loescheObjekt` nimmt Wohnungen,
     Mietverhaeltnisse und den Belegordner mit — daher die Rueckfrage davor. */
  async function objektWeg(o: ObjektForm) {
    setWegBestaetigen(null);
    if (o.id) {
      setLaeuft(true);
      setFehler(null);
      setFehlerHaus(null);
      try {
        await api().objektLoeschen(o.id);
      } catch (f) {
        setFehler(f instanceof ApiFehler ? f.message : "Das Objekt konnte nicht entfernt werden.");
        setLaeuft(false);
        return;
      }
      setLaeuft(false);
    }
    setObjekte((os) => os.filter((x) => x.schluessel !== o.schluessel));
    setEinheiten((alle) => {
      const rest = { ...alle };
      delete rest[o.schluessel];
      return rest;
    });
    setOffen((alle) => {
      const rest = { ...alle };
      delete rest[o.schluessel];
      return rest;
    });
  }

  function aendereObjekt(schluessel: string, teil: Partial<ObjektForm>) {
    setObjekte((os) => os.map((o) => (o.schluessel === schluessel ? { ...o, ...teil } : o)));
  }
  function aendereEinheit(objektSchluessel: string, einheitSchluessel: string, teil: Partial<EinheitForm>) {
    setEinheiten((alle) => ({
      ...alle,
      [objektSchluessel]: (alle[objektSchluessel] ?? []).map((e) => (e.schluessel === einheitSchluessel ? { ...e, ...teil } : e)),
    }));
  }

  /* Verlangt wird nur der Objektname. Wohnungen sind fuer die Einrichtung
     keine Pflicht; fuer die Abrechnung braucht jedes Haus mindestens eine. */
  /* Der Knopf ist NICHT mehr gesperrt. Ein gesperrter Knopf sagt nur, dass
     etwas fehlt, nicht was - und wer ihn nicht druecken kann, erfaehrt es nie.
     Beim Druck wird geprueft, das erste offene Feld rot markiert, aufgeklappt
     und angesprungen. Muster wie in Schritt 1. */
  const [versucht, setVersucht] = useState(false);

  /* Wohin nach dem naechsten Render gesprungen wird. Eine Ref und kein
     Zustand: sie zu leeren darf kein weiteres Rendern ausloesen. Gesprungen
     wird an das erste leere Pflichtfeld, nicht pauschal an die Strasse. */
  const springziel = useRef<{
    schluessel: string;
    /* "zweites-gebaeude" ist kein Pflichtfeld, sondern das Haekchen zur
       doppelten Anschrift (ADR 0147). Gesprungen wird ueber `name`, und den
       traegt es genauso. */
    feld: Einrichtungspflichtfeld | Einheitspflichtfeld | "zweites-gebaeude";
  } | null>(null);

  /* Nach einer Absage mit Maengeln am Feld: der Cursor ins erste rote Feld. */
  const zumRoten = useRef(false);
  useEffect(() => {
    if (!zumRoten.current) return;
    zumRoten.current = false;
    const feld = document.querySelector<HTMLElement>('[aria-invalid="true"]');
    feld?.scrollIntoView({ block: "center", behavior: "smooth" });
    feld?.focus({ preventScroll: true });
  });

  useEffect(() => {
    const ziel = springziel.current;
    if (!ziel) return;
    springziel.current = null;
    const feld = document.querySelector<HTMLElement>(`[name="${ziel.feld}-${ziel.schluessel}"]`);
    if (!feld) return;
    feld.scrollIntoView({ block: "center", behavior: "smooth" });
    feld.focus({ preventScroll: true });
  });

  function fehltPflicht(o: ObjektForm): boolean {
    return fehlendeEinrichtungspflicht(o).length > 0;
  }

  async function weiter() {
    /* Ohne geladenen Bestand wuerde Speichern Kopien anlegen. */
    if (ladefehler) return;
    setVersucht(true);
    setFehler(null);
    setFehlerHaus(null);
    setAmFeld(null);

    const erstesOffen = objekte.find(fehltPflicht);
    if (erstesOffen) {
      /* Zugeklappte Haeuser aufklappen, sonst zeigt der Sprung ins Leere. */
      setOffen((x) => ({ ...x, [erstesOffen.schluessel]: true }));
      /* Der Sprung passiert im Effekt unten, nach dem naechsten Render.
         Vorher geht er ins Leere: das Feld ist noch zugeklappt, und sobald
         der Fehler dazukommt, zeichnet React die Zeile neu und ein vorher
         gesetzter Fokus waere wieder weg. */
      springziel.current = { schluessel: erstesOffen.schluessel, feld: fehlendeEinrichtungspflicht(erstesOffen)[0] };
      return;
    }

    /* Dann die Wohnungen. Erst nach dem Haus, damit der Sprung der Reihenfolge
       der Maske folgt: wer oben etwas vergessen hat, soll nicht nach unten
       geschickt werden. Die Wohnung wird dabei aufgeklappt - zugeklappt zeigt
       der Sprung ins Leere, genau wie beim Haus. */
    for (const o of objekte) {
      const offeneEinheit = ersteOffeneEinheit(einheiten[o.schluessel] ?? []);
      if (offeneEinheit) {
        setOffen((x) => ({ ...x, [o.schluessel]: true }));
        setOffeneEinheiten((menge) => new Set(menge).add(offeneEinheit.schluessel));
        springziel.current = {
          schluessel: offeneEinheit.schluessel,
          feld: fehlendeEinheitspflicht(offeneEinheit)[0],
        };
        return;
      }
    }

    /* **Jedes Haus braucht mindestens eine Einheit.** Der naechste Schritt
       verlangt sie (`haeuserVollstaendig`, components/objektformular.tsx), und
       bis zum 2026-10-04 schickte "Weiter" ein Haus ohne Einheit kommentarlos
       auf diese Seite zurueck - mit dem Knopf auf "Wird gespeichert …". Jetzt
       steht dort eine leere Einheit, und der Sprung geht in ihr erstes Feld. */
    const ohneEinheit = objekte.find((o) => (einheiten[o.schluessel] ?? []).length === 0);
    if (ohneEinheit) {
      const neu = neueEinheitForm();
      setEinheiten((alle) => ({ ...alle, [ohneEinheit.schluessel]: [neu] }));
      setOffen((x) => ({ ...x, [ohneEinheit.schluessel]: true }));
      setOffeneEinheiten((menge) => new Set(menge).add(neu.schluessel));
      setFehler(`${objektName(ohneEinheit) || "Das Objekt"} braucht mindestens eine Einheit. Bitte tragen Sie sie unten ein.`);
      springziel.current = { schluessel: neu.schluessel, feld: fehlendeEinheitspflicht(neu)[0] };
      return;
    }

    /* Zwei Gebaeude an einer Anschrift sind erlaubt, aber nur bewusst: erst
       wenn der Vermieter das Haekchen gesetzt hat, geht es weiter. Die
       Warnung steht schon oben am Haus, hier wird nur angehalten und
       hingesprungen. → ADR 0147 */
    const dublette = objekte.find((o) => dubletteOffen(o, objekte));
    if (dublette) {
      setOffen((x) => ({ ...x, [dublette.schluessel]: true }));
      springziel.current = { schluessel: dublette.schluessel, feld: "zweites-gebaeude" };
      return;
    }

    setLaeuft(true);
    const gespeichert = new Map<string, Objekt>();
    try {
      /* Je Haus ein Aufruf, nacheinander und nicht nebeneinander: so sagt eine
         Absage, welches Haus sie betrifft, und ein Fehler beim dritten laesst
         die ersten zwei gespeichert stehen statt sie zu wiederholen.

         `o.id ?? null` ist die ganze Entscheidung zwischen Anlegen und
         Aendern. `o.schluessel` waere hier falsch: bei einem neuen Haus steht
         dort eine im Browser erfundene Kennung, und ein PUT darauf faende
         nichts. */
      for (const o of objekte) {
        const gesichert = await api().objektSpeichern(
          o.id ?? null,
          alsObjektaenderung(o, einheiten[o.schluessel] ?? []),
        );
        gespeichert.set(o.schluessel, gesichert);
      }
      uebernehme(gespeichert);
      /* Der Mieterschritt faellt weg, wenn an keinem Mietverhaeltnis mehr
         etwas einzuholen ist - nach einer Vertragsuebernahme der Regelfall.
         Gefragt wird der frisch gespeicherte Bestand und nicht der im
         Browser: die Wohnungen tragen erst danach ihre Kennungen, und die
         Mietverhaeltnisse haengen daran. Ein Rueckweg aus der Lueckenliste
         geht vor - wer von dort kommt, will dorthin zurueck. → ADR 0201 */
      const stand = rueckweg ? null : await api().objekteLaden().catch(() => null);
      const ziel = rueckweg ?? naechsterSchrittNachUpload(stand, await abgleicheLaden(stand));
      /* Fuehrt der Weg auf diese Seite zurueck - etwa weil der Bestand nicht
         neu zu laden war -, bleibt der Knopf nicht auf "Wird gespeichert …"
         stehen, und ein Satz sagt, was zu tun ist (2026-10-04). Gespeichert
         ist da schon alles. */
      if (ziel === "/einrichtung/objekt") {
        setFehler(stand === null
          ? "Gespeichert. Der Stand ließ sich danach nicht laden. Bitte drücken Sie noch einmal auf „Weiter“."
          : "Gespeichert. Es fehlt noch eine Angabe an einem Objekt oder einer Einheit. Bitte prüfen Sie die Felder oben.");
        setLaeuft(false);
        return;
      }
      router.push(ziel);
    } catch (f) {
      uebernehme(gespeichert);
      /* Das erste nicht gespeicherte Haus ist das gescheiterte: geschleift wird
         in der Reihenfolge von `objekte`. */
      const gescheitert = objekte[gespeichert.size];
      const name = gescheitert ? objektName(gescheitert) : "";
      setFehlerHaus(objekte.length > 1 && name ? name : null);
      setFehler(f instanceof ApiFehler ? f : "Unerwarteter Fehler.");
      if (gescheitert) {
        const gesendet = (einheiten[gescheitert.schluessel] ?? []).map((e) => e.schluessel);
        const saetze = objektfehlerVomServer(f, gesendet);
        if (Object.keys(saetze).length > 0) {
          setAmFeld({ objekt: gescheitert.schluessel, gesendet, saetze });
          /* Haus und betroffene Einheiten aufklappen, sonst steht das Rot im
             Verborgenen. */
          setOffen((x) => ({ ...x, [gescheitert.schluessel]: true }));
          setOffeneEinheiten((menge) => new Set([...menge, ...gesendet.filter((s) => Object.keys(saetze).some((k) => k.startsWith(`${s}.`)))]));
          zumRoten.current = true;
        }
      }
      setLaeuft(false);
    }
  }

  return (
    <Seitenrahmen
      aktuell="objekt"
      titel="Objekt anlegen"
    >
      {ladefehler ? (
        <Hinweis art="fehler" titel="Ihre Objekte ließen sich nicht laden" className="mb-a4">
          Damit nichts doppelt angelegt wird, steht das Formular erst da, wenn Ihr Bestand geladen ist.
          <div className="mt-a3">
            <Knopf art="sekundaer" groesse="klein" onClick={() => { setFehler(null); setLadeversuch((n) => n + 1); }}>
              Wiederholen
            </Knopf>
          </div>
        </Hinweis>
      ) : null}
      {ladefehler ? null : objekte.map((o, oi) => {
        const istOffen = offen[o.schluessel] ?? true;
        return (
          <Karte key={o.schluessel} className="mb-a4">
            {/* Kopfzeile: Name und Entfernen, oder - waehrend der Rueckfrage -
                die Frage an derselben Stelle. Siehe components/entfernen-rueckfrage.tsx. */}
            <div className="flex min-h-[44px] items-center gap-a2">
              {objekte.length > 1 && wegBestaetigen === o.schluessel ? (
                <EntfernenRueckfrage
                  name={objektName(o) || `Objekt ${oi + 1}`}
                  gespeichert={Boolean(o.id)}
                  laeuft={laeuft}
                  onEntfernen={() => objektWeg(o)}
                  onDochNicht={() => setWegBestaetigen(null)}
                />
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setOffen((x) => ({ ...x, [o.schluessel]: !istOffen }))}
                    aria-expanded={istOffen}
                    className="flex-1 min-w-0 flex items-center justify-between gap-a3 min-h-[44px] cursor-pointer text-left rounded-[var(--radius-bedien)] uebergang-bedien hover:bg-beige-08"
                  >
                    <span className="truncate text-h3 font-[var(--font-ueberschrift)]">{objektName(o) || `Objekt ${oi + 1}`}</span>
                    <IconAufwaerts groesse={20} className={"shrink-0 text-text/60 uebergang-bedien " + (istOffen ? "" : "rotate-180")} />
                  </button>
                  {/* Entfernen gibt es erst ab dem zweiten Haus: das einzige Haus
                      zu loeschen hiesse, mit einem leeren Formular dazustehen. */}
                  {objekte.length > 1 ? (
                    <Textknopf
                      onClick={() => setWegBestaetigen(o.schluessel)}
                      className="shrink-0 text-text/60"
                    >
                      Entfernen
                    </Textknopf>
                  ) : null}
                </>
              )}
            </div>

            {istOffen ? (
              <div className="mt-a4">
                <div className="mt-a5">
                  <Pflichthinweis className="mb-a4" />
                  <ObjektFormular
                    objekt={o}
                    einheiten={einheiten[o.schluessel] ?? []}
                    offeneEinheiten={offeneEinheiten}
                    pflichtFehler={versucht ? einrichtungspflichtFehler(o) : undefined}
                    dublette={gleicheAnschrift(o, objekte)}
                    serverFehler={amFeld?.objekt === o.schluessel ? amFeld.saetze : undefined}
                    einheitFehler={
                      versucht
                        ? Object.fromEntries(
                            (einheiten[o.schluessel] ?? []).map((e) => [
                              e.schluessel,
                              einheitspflichtFehler(e),
                            ]),
                          )
                        : undefined
                    }
                    onObjekt={(teil) => aendereObjekt(o.schluessel, teil)}
                    onEinheit={(s, teil) => aendereEinheit(o.schluessel, s, teil)}
                    onEinheitHinzu={() => {
                      const hinzu = neueEinheitForm();
                      setEinheiten((alle) => ({ ...alle, [o.schluessel]: [...(alle[o.schluessel] ?? []), hinzu] }));
                      setOffeneEinheiten((menge) => new Set(menge).add(hinzu.schluessel));
                    }}
                    onEinheitWeg={(s) =>
                      setEinheiten((alle) => ({ ...alle, [o.schluessel]: (alle[o.schluessel] ?? []).filter((x) => x.schluessel !== s) }))
                    }
                    onEinheitUmschalten={einheitUmschalten}
                  />
                </div>
              </div>
            ) : null}
          </Karte>
        );
      })}

      <button
        type="button"
        onClick={() => {
          const neu = neuesObjektForm(kennung());
          setObjekte((os) => [...os, neu]);
          setOffen((x) => ({ ...x, [neu.schluessel]: true }));
          setEinheiten((alle) => ({ ...alle, [neu.schluessel]: [neueEinheitForm()] }));
        }}
        className="w-full min-h-[44px] flex items-center justify-center gap-a2 border border-dashed border-beige text-fliess cursor-pointer rounded-[var(--radius-behaelter)] py-a3 uebergang-bedien hover:bg-beige-08 hover:border-text/50 active:scale-[0.99]"
      >
        <IconPlus groesse={20} />
        Weiteres Objekt hinzufügen
      </button>

      <Maengelliste
        fehler={fehler}
        titel={fehlerHaus ? `${fehlerHaus} wurde nicht gespeichert` : undefined}
        stelle={amFeld ? (t) => objektstelle(t, amFeld.gesendet) : undefined}
        className="mt-a4"
      />

      <Fusszeile>
        <Verweisknopf href="/einrichtung/upload" art="still">
          <IconPfeilLinks groesse={20} />
          Zurück
        </Verweisknopf>
        <Knopf art="primaer" onClick={weiter} disabled={laeuft}>
          {laeuft ? "Wird gespeichert …" : rueckweg ? "Speichern und zurück zum Abschluss" : "Weiter zu Mietverhältnissen"}
          <IconPfeilRechts groesse={20} />
        </Knopf>
      </Fusszeile>
    </Seitenrahmen>
  );
}
