"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Seitenrahmen, Fusszeile } from "@/components/seitenrahmen";
import { Karte, Hinweis } from "@/components/schale";
import { Knopf, Verweisknopf, Textknopf } from "@/components/knopf";
import { EntfernenRueckfrage } from "@/components/entfernen-rueckfrage";
import { IconPfeilRechts, IconPlus } from "@/components/icons";
import { Umgelegt, useUpload } from "@/components/upload";
import { Maengelliste } from "@/components/maengelliste";
import {
  ObjektFormular,
  neuesObjektForm,
  neueEinheitForm,
  ausObjekt,
  alsObjektaenderung,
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
import { api, ApiFehler, type Objekt } from "@/app/anbindung";

/* Teilschritt 4 von 7: die Haeuser.

   Hier bestaetigt der Nutzer seine Haeuser. Seit ADR 0094 kommen sie aus
   dem Schritt "Pruefen": ein uebernommener Vertrag legt Haus, Wohnung und
   Mietverhaeltnis an, und diese Seite laedt sie als bestehend. Wer nicht
   uebernommen hat, legt sein Haus hier von Hand an. Beides fuehrt zum selben
   Ergebnis, und ohne dieses Ergebnis kann der naechste Teilschritt nicht
   arbeiten: die Betriebskostenabrechnung wird JE HAUS hochgeladen.

   Das ist zugleich die Stelle, an der das Backend spaeter ein Objekt
   verlangt, bevor eine Datei abgelegt wird (Migration 0011: der Ablagepfad
   traegt die Objektkennung). */
export default function HaeuserBestaetigen() {
  const router = useRouter();
  /* Diese Seite ist keine Ablage. Sie braucht die Belege nur fuer den
     Hinweis auf Dateien, die woanders hingehoeren. */
  const { belege: uploadbelege } = useUpload();

  const [objekte, setObjekte] = useState<ObjektForm[]>([]);
  const [einheiten, setEinheiten] = useState<Record<string, EinheitForm[]>>({});
  const [offeneEinheiten, setOffeneEinheiten] = useState<Set<string>>(new Set());
  const [gelesen, setGelesen] = useState(false);
  const [laeuft, setLaeuft] = useState(false);
  /* Der ApiFehler selbst, nicht nur seine Meldung: er traegt die Maengelliste
     des Servers. Siehe components/maengelliste.tsx. */
  const [fehler, setFehler] = useState<ApiFehler | string | null>(null);
  const [fehlerHaus, setFehlerHaus] = useState<string | null>(null);
  /* Die Maengel des Servers am Feld (ADR 0334, #983), wie auf
     app/einrichtung/objekt/page.tsx. */
  const [amFeld, setAmFeld] = useState<{ objekt: string; gesendet: string[]; saetze: Record<string, string> } | null>(null);
  const zumRoten = useRef(false);
  useEffect(() => {
    if (!zumRoten.current) return;
    zumRoten.current = false;
    const feld = document.querySelector<HTMLElement>('[aria-invalid="true"]');
    feld?.scrollIntoView({ block: "center", behavior: "smooth" });
    feld?.focus({ preventScroll: true });
  });

  /* Scheitert das Laden, kein leeres Haus, sondern der Fehler und "Erneut
     versuchen" - wie auf der Objektseite (2026-10-04). Bis dahin stand still
     ein leeres Formular da, und wer sein vorhandenes Haus eintrug, legte es
     doppelt an. */
  const [ladefehler, setLadefehler] = useState(false);
  const [ladeversuch, setLadeversuch] = useState(0);

  useEffect(() => {
    api()
      .objekteLaden()
      .then((os) => {
        setLadefehler(false);
        if (os.length === 0) {
          const neu = neuesObjektForm();
          setObjekte([neu]);
          setEinheiten({ [neu.schluessel]: [] });
        } else {
          const formulare = os.map(ausObjekt);
          setObjekte(formulare.map((f) => f.objekt));
          setEinheiten(
            Object.fromEntries(formulare.map((f) => [f.objekt.schluessel, f.einheiten])),
          );
        }
        setGelesen(os.length > 0);
      })
      .catch(() => {
        setObjekte([]);
        setLadefehler(true);
      });
  }, [ladeversuch]);

  /* Der Knopf ist nicht mehr gesperrt, sondern prueft beim Druck - dasselbe
     Muster wie auf dem Objektschritt und in Schritt 1.

     Vorher hing er an einem `bereit`, das jede fehlende Pflichtangabe
     einschloss. Ein gesperrter Knopf sagt aber nur, DASS etwas fehlt, nicht
     WAS, und wer ihn nicht druecken kann, erfaehrt es nie. Auf dieser Seite
     wog das schwerer als anderswo: die Haeuser kommen aus gelesenen Vertraegen,
     der Vermieter hat sie nicht selbst getippt und weiss nicht, welche Angabe
     der Leseweg offengelassen hat.

     Gesperrt bleibt allein `laeuft` - ein zweiter Klick waehrend des Speicherns
     legte ein zweites Mal an. */
  const [versucht, setVersucht] = useState(false);

  /* Wohin nach dem naechsten Render gesprungen wird. Eine Ref und kein
     Zustand: sie zu leeren darf kein weiteres Rendern ausloesen. */
  const springziel = useRef<{
    schluessel: string;
    /* "zweites-gebaeude" ist das Haekchen zur doppelten Anschrift und kein
       Pflichtfeld; gesprungen wird ueber `name`. → ADR 0147 */
    feld: Einrichtungspflichtfeld | Einheitspflichtfeld | "zweites-gebaeude";
  } | null>(null);

  useEffect(() => {
    const ziel = springziel.current;
    if (!ziel) return;
    springziel.current = null;
    const feld = document.querySelector<HTMLElement>(`[name="${ziel.feld}-${ziel.schluessel}"]`);
    if (!feld) return;
    feld.scrollIntoView({ block: "center", behavior: "smooth" });
    feld.focus({ preventScroll: true });
  });

  /* Der gespeicherte Stand zurueck in den Zustand, damit ein zweiter Klick
     aendert und nicht anlegt. Hier war der Schaden groesser als auf der
     Objektseite: seit ADR 0094 haengen an den Wohnungen dieser Seite schon
     Mietverhaeltnisse aus einem uebernommenen Vertrag. Ein zweiter Durchlauf
     legte das Haus neu an, die Wohnungen ohne ihre Mieter — und die Mieter
     blieben am alten Haus haengen, das niemand mehr fand. */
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
    setGelesen(true);
  }

  /* Welches Haus gerade nach einer Bestaetigung zum Entfernen fragt. Zwei
     Schritte statt eines Dialogs, wie auf der Stammdaten-Seite. */
  const [wegBestaetigen, setWegBestaetigen] = useState<string | null>(null);

  /* Wie auf der Objektseite: ein gespeichertes Haus muss auch in der Datenbank
     weg, sonst ist es beim naechsten Laden wieder da. Hier wiegt es schwerer,
     weil an den Wohnungen dieser Seite Mietverhaeltnisse aus einem
     uebernommenen Vertrag haengen koennen — `loescheObjekt` nimmt sie mit. */
  async function objektWeg(o: ObjektForm) {
    setWegBestaetigen(null);
    if (o.id) {
      setLaeuft(true);
      setFehler(null);
      setFehlerHaus(null);
      try {
        await api().objektLoeschen(o.id);
      } catch (f) {
        setFehler(f instanceof ApiFehler ? f : "Das Objekt konnte nicht entfernt werden.");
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
  }

  async function weiter() {
    setVersucht(true);
    setFehler(null);
    setFehlerHaus(null);
    setAmFeld(null);

    if (ladefehler) return;
    /* Ohne Haus gibt es nichts zu speichern. Der naechste Teilschritt laedt
       Abrechnungen JE HAUS hoch - ohne eines stuende er vor einer leeren
       Auswahl. */
    if (objekte.length === 0) return;

    /* Erst das Haus, dann seine Wohnungen - in der Reihenfolge der Maske, damit
       der Sprung nicht nach unten schickt, wer oben etwas vergessen hat. */
    const erstesOffen = objekte.find((o) => fehlendeEinrichtungspflicht(o).length > 0);
    if (erstesOffen) {
      springziel.current = { schluessel: erstesOffen.schluessel, feld: fehlendeEinrichtungspflicht(erstesOffen)[0] };
      return;
    }
    for (const o of objekte) {
      const offeneEinheit = ersteOffeneEinheit(einheiten[o.schluessel] ?? []);
      if (offeneEinheit) {
        setOffeneEinheiten((menge) => new Set(menge).add(offeneEinheit.schluessel));
        springziel.current = {
          schluessel: offeneEinheit.schluessel,
          feld: fehlendeEinheitspflicht(offeneEinheit)[0],
        };
        return;
      }
    }

    /* Jedes Haus braucht mindestens eine Einheit - wie auf der Objektseite
       (app/einrichtung/objekt/page.tsx). Sonst schickt der naechste Schritt
       das Haus dorthin zurueck. Seit dem 2026-10-04. */
    const ohneEinheit = objekte.find((o) => (einheiten[o.schluessel] ?? []).length === 0);
    if (ohneEinheit) {
      const neu = neueEinheitForm();
      setEinheiten((alle) => ({ ...alle, [ohneEinheit.schluessel]: [neu] }));
      setOffeneEinheiten((menge) => new Set(menge).add(neu.schluessel));
      setFehler(`${objektName(ohneEinheit) || "Das Objekt"} braucht mindestens eine Einheit. Bitte tragen Sie sie unten ein.`);
      springziel.current = { schluessel: neu.schluessel, feld: fehlendeEinheitspflicht(neu)[0] };
      return;
    }

    /* Dieselbe Anschrift zweimal: erlaubt, aber nur bewusst. → ADR 0147 */
    const dublette = objekte.find((o) => dubletteOffen(o, objekte));
    if (dublette) {
      springziel.current = { schluessel: dublette.schluessel, feld: "zweites-gebaeude" };
      return;
    }

    setLaeuft(true);
    const gespeichert = new Map<string, Objekt>();
    try {
      /* Je Haus ein Aufruf. `o.id ?? null` entscheidet zwischen Anlegen und
         Aendern; `o.schluessel` waere falsch, weil er bei einem neuen Haus im
         Browser erfunden wird. */
      for (const o of objekte) {
        const gesichert = await api().objektSpeichern(
          o.id ?? null,
          alsObjektaenderung(o, einheiten[o.schluessel] ?? []),
        );
        gespeichert.set(o.schluessel, gesichert);
      }
      uebernehme(gespeichert);
      router.push("/einrichtung/upload/abrechnung");
    } catch (f) {
      uebernehme(gespeichert);
      const gescheitert = objekte[gespeichert.size];
      const name = gescheitert ? objektName(gescheitert) : "";
      setFehlerHaus(objekte.length > 1 && name ? name : null);
      setFehler(f instanceof ApiFehler ? f : "Unerwarteter Fehler.");
      if (gescheitert) {
        const gesendet = (einheiten[gescheitert.schluessel] ?? []).map((e) => e.schluessel);
        const saetze = objektfehlerVomServer(f, gesendet);
        if (Object.keys(saetze).length > 0) {
          setAmFeld({ objekt: gescheitert.schluessel, gesendet, saetze });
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
      titel="Objekte bestätigen"
    >
      <Umgelegt belege={uploadbelege} aus="stammdaten" />

      {/* Bis zum 2026-09-18 stand das hinter der erfundenen Frage "Warum steht
          hier noch kein Haus?". Ein Info-Knopf haengt an einem Feld oder an
          einer vorhandenen Ueberschrift, nicht an einer Frage, die sich die
          Seite selbst stellt. Und der Satz beschreibt die Lage, nicht einen
          Begriff: er erscheint nur, wenn wirklich kein Haus dasteht, und
          gehoert damit zu den Dingen, die offen bleiben. */}
      {ladefehler ? (
        <Hinweis art="fehler" titel="Ihre Objekte ließen sich nicht laden" className="mb-a4">
          Damit nichts doppelt angelegt wird, steht das Formular erst da, wenn Ihr Bestand geladen ist.
          <div className="mt-a3">
            <Knopf art="sekundaer" groesse="klein" onClick={() => setLadeversuch((n) => n + 1)}>
              Wiederholen
            </Knopf>
          </div>
        </Hinweis>
      ) : null}
      {!gelesen && !ladefehler ? (
        <Hinweis art="pruefen" titel="Noch kein Objekt im Bestand" className="mb-a4">
          Ein Objekt entsteht im Schritt „Prüfen“ mit „Übernehmen“ aus einem
          gelesenen Vertrag, oder hier von Hand. Die nächsten Schritte brauchen
          es.
        </Hinweis>
      ) : null}

      <Maengelliste
        fehler={fehler}
        titel={fehlerHaus ? `${fehlerHaus} wurde nicht gespeichert` : undefined}
        stelle={amFeld ? (t) => objektstelle(t, amFeld.gesendet) : undefined}
        className="mb-a4"
      />

      {objekte.map((o, i) => (
        <Karte key={o.schluessel} className="mb-a4">
          {/* Kopfzeile: Name und Entfernen, oder - waehrend der Rueckfrage -
              die Frage an derselben Stelle. Siehe components/entfernen-rueckfrage.tsx. */}
          <div className="flex min-h-[44px] items-center justify-between gap-a3">
            {objekte.length > 1 && wegBestaetigen === o.schluessel ? (
              <EntfernenRueckfrage
                name={objektName(o) || `Objekt ${i + 1}`}
                gespeichert={Boolean(o.id)}
                laeuft={laeuft}
                onEntfernen={() => objektWeg(o)}
                onDochNicht={() => setWegBestaetigen(null)}
              />
            ) : (
              <>
                <h3 className="min-w-0 truncate">{objektName(o) || `Objekt ${i + 1}`}</h3>
                {objekte.length > 1 ? (
                  <Textknopf onClick={() => setWegBestaetigen(o.schluessel)} className="shrink-0 text-text/60">
                    Entfernen
                  </Textknopf>
                ) : null}
              </>
            )}
          </div>
          <div className="mt-a4">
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
              onObjekt={(teil) =>
                setObjekte((os) => os.map((x) => (x.schluessel === o.schluessel ? { ...x, ...teil } : x)))
              }
              onEinheit={(s, teil) =>
                setEinheiten((alle) => ({
                  ...alle,
                  [o.schluessel]: (alle[o.schluessel] ?? []).map((e) =>
                    e.schluessel === s ? { ...e, ...teil } : e,
                  ),
                }))
              }
              onEinheitHinzu={() => {
                const hinzu = neueEinheitForm();
                setEinheiten((alle) => ({
                  ...alle,
                  [o.schluessel]: [...(alle[o.schluessel] ?? []), hinzu],
                }));
                setOffeneEinheiten((menge) => new Set(menge).add(hinzu.schluessel));
              }}
              onEinheitWeg={(s) =>
                setEinheiten((alle) => ({
                  ...alle,
                  [o.schluessel]: (alle[o.schluessel] ?? []).filter((e) => e.schluessel !== s),
                }))
              }
              onEinheitUmschalten={(s) =>
                setOffeneEinheiten((menge) => {
                  const neu = new Set(menge);
                  if (neu.has(s)) neu.delete(s);
                  else neu.add(s);
                  return neu;
                })
              }
            />
          </div>
        </Karte>
      ))}

      <Knopf
        art="sekundaer"
        onClick={() => {
          const neu = neuesObjektForm();
          setObjekte((os) => [...os, neu]);
          setEinheiten((alle) => ({ ...alle, [neu.schluessel]: [] }));
        }}
      >
        <IconPlus groesse={20} />
        Weiteres Objekt hinzufügen
      </Knopf>

      <Fusszeile>
        <Verweisknopf href="/einrichtung/upload/mietvertraege/pruefen" art="still">
          Zurück
        </Verweisknopf>
        <Knopf art="primaer" onClick={weiter} disabled={laeuft}>
          {laeuft ? "Wird gespeichert …" : "Weiter zur Abrechnung"}
          <IconPfeilRechts groesse={20} />
        </Knopf>
      </Fusszeile>
    </Seitenrahmen>
  );
}
