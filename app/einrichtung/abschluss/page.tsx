"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Seitenrahmen, Fusszeile } from "@/components/seitenrahmen";
import { Karte, Hinweis } from "@/components/schale";
import { Knopf, Verweisknopf, Textknopf } from "@/components/knopf";
import { IconDreieck, IconAufwaerts, IconPfeilRechts, IconPfeilLinks, IconHaken } from "@/components/icons";
import { Aenderungskarten, type Aenderungsziel } from "@/components/aenderungskarte";
import { abgleicheLaden } from "@/components/upload";
import { ansehen, grundAn, angesehenObjekt, angesehenEinheit, angesehenMietverhaeltnis, type Ansehen, type Stelle } from "./ansehen";
import { api, ApiFehler, type Zusammenfassung, type Objekt, type Einheit, type Mietverhaeltnis, type Feldabgleich, type Praxisstand } from "@/app/anbindung";
import { bedarfAus, ALLES, EINHEITEN_JE_SEITE, type Bedarf } from "./bedarf";
import { betragEur, datum } from "@/app/anbindung/format";
import { loescheAlleEntwuerfe } from "@/app/entwurf";
import { useSitzungGefallen } from "@/components/anmeldeweg";
import { abrechnungsjahrHerkunft, abrechnungsjahrWiderspruch } from "@/app/texte/abrechnungsjahr";
import { VORLAEUFIG } from "@/components/mietverhaeltnisse-erfassung";
import { heuteOrtszeit } from "@/app/tagesgruss";
import { einheitName } from "@/app/texte/einheitwahl";

/* ===========================================================================
   Schritt 5: der Abschluss - eine Prüfseite.

   **Was hier steht, gilt danach in jeder Abrechnung.** Deshalb sieht der
   Vermieter die Angaben, mit denen gerechnet wird, noch einmal offen und
   bestätigt sie. Gleich auf welchem Weg sie entstanden sind: gelesen aus
   einem Vertrag, oder von Hand eingetippt und nie wieder angesehen.
   → ADR 0217

   **Offen steht nur, was rechnet.** Am Code festgestellt am 2026-09-29
   (lib/server/abrechnung.ts, lib/abrechnung/): am Haus Beginn des
   Abrechnungsjahres und Abrechnungsprinzip, dazu die Anschrift für den Kopf;
   an der Einheit Wohnfläche und Miteigentumsanteil; am Mietverhältnis
   Hauptmieter, Mietbeginn und -ende, Vorauszahlung und Personenzahl. Alles
   Übrige steht unter „Weitere Angaben" und muss nicht gelesen werden.

   **Das Haus steht nicht mehr hier.** Es kam bis zum 2026-09-29 als Belohnung
   auf diese Seite und sagte „fertig", bevor geprüft war. Es steht jetzt auf
   /einrichtung/angekommen, nach der Bestätigung. → ADR 0169, ADR 0217

   **Kein Häkchen.** Der Knopf sagt, was er tut. Fehlt eine Angabe, ohne die
   keine Abrechnung entsteht, ist er trotzdem nicht gesperrt (designsystem.md:
   der primäre Knopf wird nie gesperrt; ADR 0207).

   **Abgeschlossen wird auch mit offenen Punkten.** Seit dem 2026-10-07
   (ADR 0273, Issue #624): die Einrichtung verlangt nur ein Objekt, und was
   der Abrechnung noch fehlt, sagt der Server je Objekt (`offenePunkteLesen`)
   statt `luecken()` hier im Browser. Bis dahin fuehrte der Knopf zur ersten
   Luecke und schloss erst ab, wenn keine mehr da war.

   **Und seit dem 2026-10-09 steht es hier nicht mehr** (Issue #916): die
   Einrichtung zeigt, was eingerichtet ist, und fragt nicht, was erst die
   Abrechnung braucht. Die offenen Punkte stehen auf der Startseite und im
   Lauf der Abrechnung. Die Karten zum Ergaenzen gibt es dort.

   **Mehr als zehn Einheiten: je Haus, und nur, was die eigene Abrechnung
   braucht.** Oben eine Übersicht der Häuser mit ihrem Stand, je Haus eine
   Prüfung mit dem Auffälligen zuerst und einem eigenen „Dieses Haus stimmt".
   Gezeigt wird dort nur, was die bestätigte Umlagepraxis des Hauses liest
   (`bedarf.ts`); „Weitere Angaben" entfällt. Abgeschlossen wird erst, wenn
   jedes Haus geprüft ist - vorläufig, die Frage ist in ADR 0222 offen.
   → ADR 0222
   =========================================================================== */

/* `== null` und nicht `=== null`: eine Einheit ohne Flaeche kann das Feld
   auch ganz auslassen, und dann stuerzte die Seite ab ("toFixed" von
   undefined, gesehen im Nachbau am 2026-10-09). */
function flaeche(m2: number | null | undefined): string {
  return m2 == null ? "—" : `${m2.toFixed(2).replace(".", ",")} m²`;
}
const zaehle = (n: number, eins: string, viele: string) => `${n} ${n === 1 ? eins : viele}`;

const PRINZIP = { abfluss: "Abflussprinzip: es zählt, wann bezahlt wurde", leistung: "Leistungsprinzip: es zählt, wann die Leistung erbracht wurde" };
const HEIZUNG: Record<NonNullable<Objekt["heizungsart"]>, string> = {
  zentral_gas: "Zentralheizung, Gas", zentral_oel: "Zentralheizung, Öl", fernwaerme: "Fernwärme",
  waermepumpe: "Wärmepumpe", pellets: "Pellets", dezentral_etagenheizung: "Etagenheizung", keine: "keine gemeinsame Heizung",
};
const NUTZUNG = { wohnen: "Wohnen", gewerbe: "Gewerbe", gemischt: "gemischt", garage: "Garage" };

/* Ein Wert, der einen Blick verdient (`ansehen.ts`): hinterlegt und
   unterstrichen wie mit dem Textmarker (`.markiert` in globals.css). Der
   Grund steht beim Zeigen darauf und für Vorlesehilfen als Text daneben.
   Bis zum 2026-10-01 stand er als zweite Zeile mit Dreieck in Taupe unter
   dem Wert - achtmal untereinander sah das „nach Claude aus" (Nico). */
function Markiert({ grund, children }: { grund: string | null; children: React.ReactNode }) {
  if (!grund) return <>{children}</>;
  return (
    <span className="markiert" data-grund={grund}>
      {children}
      <span className="sr-only">{`, ${grund}`}</span>
    </span>
  );
}

/* Eine Angabe: Bezeichnung links, Wert rechts, auf dem Telefon untereinander. */
function Zeile({ bezeichnung, wert, grund = null }: { bezeichnung: string; wert: React.ReactNode; grund?: string | null }) {
  return (
    <div className="flex flex-col gap-a1 py-a2 border-b border-beige-32 last:border-b-0 tablet:flex-row tablet:items-baseline tablet:justify-between tablet:gap-a4">
      <dt className="text-klein text-text/60">{bezeichnung}</dt>
      <dd className="zahlen tablet:text-right">
        <Markiert grund={grund}>{wert}</Markiert>
      </dd>
    </div>
  );
}

/* Was eine Karte zum Markieren und Ändern braucht. */
type Pruefung = {
  liste: Ansehen[];
  aendern: (z: Aenderungsziel) => void;
};
const grund = (p: Pruefung, s: Stelle) => grundAn(p.liste, s);

/* „Ändern" an einem Block. Ein Textknopf und kein Verweis: er öffnet die
   Karte auf dieser Seite, statt woandershin zu führen. */
function Aendern({ onClick, was }: { onClick: () => void; was: string }) {
  return (
    <Textknopf onClick={onClick} className="shrink-0 text-klein" aria-label={`${was} ändern`}>
      Ändern
    </Textknopf>
  );
}

/* Die zuletzt geltende Stufe - was heute vereinbart ist. */
function letzte<T extends { gueltig_ab: string }>(stufen: T[]): T | null {
  return [...stufen].sort((a, b) => (a.gueltig_ab < b.gueltig_ab ? -1 : 1)).pop() ?? null;
}
const stufen = (n: number) => (n > 1 ? ` (${n} Stufen)` : "");

function mieterName(mv: Mietverhaeltnis): string {
  return [mv.hauptmieter?.vorname, mv.hauptmieter?.nachname].map((t) => t?.trim()).filter(Boolean).join(" ");
}

/* --- Was rechnet ---------------------------------------------------------- */

function Mietverhaeltnisangaben({ mv, nummer, objektId, einheitId, p }: { mv: Mietverhaeltnis; nummer: number; objektId: string; einheitId: string; p: Pruefung }) {
  const vz = letzte(mv.vorauszahlungen);
  /* Die Vorauszahlung wird von den Kosten abgezogen. Heizkosten stehen nur
     da, wenn es welche gibt - „0,00 EUR Heizkosten" hinter jedem Vertrag mit
     Etagenheizung wäre Rauschen. */
  const vorauszahlung = vz
    ? vz.heizkosten_cent > 0
      ? `${betragEur(vz.betriebskosten_cent)} Betriebskosten, ${betragEur(vz.heizkosten_cent)} Heizkosten`
      : betragEur(vz.betriebskosten_cent)
    : "—";
  return (
    <div className="mt-a3">
      {(() => {
        const name = mieterName(mv) || `Mietverhältnis ${nummer}`;
        const namensgrund = grund(p, { art: "mietverhaeltnis", mietverhaeltnisId: mv.id, zeile: "name" });
        return (
          <div className="flex items-center justify-between gap-a3">
            <p className="text-klein font-medium min-w-0">
              <Markiert grund={namensgrund}>{name}</Markiert>
            </p>
            <Aendern was={name} onClick={() => p.aendern({ art: "mietverhaeltnis", objektId, einheitId, mietverhaeltnisId: mv.id, nummer: nummer - 1 })} />
          </div>
        );
      })()}
      <dl>
        <Zeile bezeichnung="Mietzeit" wert={`${datum(mv.beginn)} – ${mv.ende ? `${datum(mv.ende)}${mv.ende_vorlaeufig ? ` (${VORLAEUFIG})` : ""}` : "laufend"}`}
          grund={grund(p, { art: "mietverhaeltnis", mietverhaeltnisId: mv.id, zeile: "mietzeit" })} />
        <Zeile bezeichnung="Vorauszahlung je Monat" wert={`${vorauszahlung}${stufen(mv.vorauszahlungen.length)}`}
          grund={grund(p, { art: "mietverhaeltnis", mietverhaeltnisId: mv.id, zeile: "vorauszahlung" })} />
        {/* Die Personen standen hier bis zum 2026-10-12, wo nach Personen
            verteilt wird (ADR 0222). Seit ADR 0338 fragt die Einrichtung
            nicht nach ihnen; die Abrechnung fragt sie (Issue #915). */}
      </dl>
    </div>
  );
}

function Einheitangaben({ einheit, nummer, p, bedarf }: { einheit: Einheit; nummer: number; p: Pruefung; bedarf: Bedarf }) {
  const name = einheitName(einheit.bezeichnung, nummer);
  return (
    <section className="mt-a4 pt-a4 border-t border-beige-32">
      <div className="flex items-center justify-between gap-a3">
        <h3 className="text-fliess font-medium min-w-0 truncate">{name}</h3>
        <Aendern was={name} onClick={() => p.aendern({ art: "einheit", objektId: einheit.objekt_id, einheitId: einheit.id })} />
      </div>
      <dl className="mt-a2">
        {bedarf.wohnflaeche ? (
          <Zeile bezeichnung="Wohnfläche" wert={flaeche(einheit.wohnflaeche_m2)}
            grund={grund(p, { art: "einheit", einheitId: einheit.id, zeile: "wohnflaeche" })} />
        ) : null}
        {/* Nur wo vorhanden: ohne Eigentümergemeinschaft gibt es keinen
            Anteil, und ein „—" in jeder Wohnung eines Mietshauses sähe aus,
            als fehlte etwas. */}
        {bedarf.miteigentumsanteil && (einheit.miteigentumsanteil != null || bedarf !== ALLES) ? (
          <Zeile bezeichnung="Miteigentumsanteil" wert={einheit.miteigentumsanteil != null ? String(einheit.miteigentumsanteil) : "—"} />
        ) : null}
        {einheit.mietverhaeltnisse.length === 0 ? (
          <Zeile bezeichnung="Mietverhältnis" wert={einheit.wird_vermietet ? "noch keins" : "nicht vermietet"} />
        ) : null}
      </dl>
      {einheit.mietverhaeltnisse.map((mv, i) => (
        <Mietverhaeltnisangaben key={mv.id} mv={mv} nummer={i + 1} objektId={einheit.objekt_id} einheitId={einheit.id} p={p} />
      ))}
    </section>
  );
}

/* --- Was nicht rechnet, aufklappbar ---------------------------------------- */

function WeitereAngaben({ objekt }: { objekt: Objekt }) {
  const [offen, setOffen] = useState(false);
  const id = `weitere-${objekt.id}`;
  return (
    <div className="mt-a4 pt-a2 border-t border-beige-32">
      <button
        type="button"
        aria-expanded={offen}
        aria-controls={id}
        onClick={() => setOffen((o) => !o)}
        className="inline-flex items-center gap-a2 min-h-[var(--groesse-klick)] text-klein text-navy cursor-pointer rounded-[var(--radius-bedien)] uebergang-bedien hover:underline underline-offset-4"
      >
        <IconAufwaerts groesse={16} className={"shrink-0 uebergang-bedien " + (offen ? "" : "rotate-180")} />
        Weitere Angaben
      </button>
      {offen ? (
        <div id={id}>
          <dl className="mt-a2">
            <Zeile bezeichnung="Heizung" wert={objekt.heizungsart ? HEIZUNG[objekt.heizungsart] : "noch nicht angegeben"} />
            {objekt.baujahr != null ? <Zeile bezeichnung="Baujahr" wert={String(objekt.baujahr)} /> : null}
            {/* Alle drei Zustaende, wie die Uebersicht am Objekt
                (components/objekt-uebersicht.tsx): bis zur Nachpruefung zu
                #914 stand bei „nein“ und „noch offen“ keine Zeile. Eine
                Angabe und kein offener Punkt, ADR 0327, Punkt 1. */}
            <Zeile
              bezeichnung="Eigentümergemeinschaft"
              wert={objekt.ist_weg ? `ja, ${objekt.miteigentumsanteile_gesamt ?? "—"} Anteile insgesamt` : objekt.ist_weg === false ? "nein" : "noch offen"}
            />
            <Zeile
              bezeichnung="Heizkostenverteilung"
              wert={`${Math.round(objekt.verbrauchsanteil_heizung * 100)} % Verbrauch / ${Math.round((1 - objekt.verbrauchsanteil_heizung) * 100)} % Grundkosten`}
            />
            <Zeile bezeichnung="Warmwasser" wert={objekt.warmwasser_verbunden ? "aus derselben Anlage" : "getrennt"} />
          </dl>
          {objekt.einheiten.map((e, i) => {
            const name = einheitName(e.bezeichnung, i + 1);
            return (
              <div key={e.id} className="mt-a3">
                <p className="text-klein font-medium">{name}</p>
                <dl>
                  {e.zimmer != null ? <Zeile bezeichnung="Zimmer" wert={String(e.zimmer).replace(".", ",")} /> : null}
                  <Zeile bezeichnung="Nutzung" wert={NUTZUNG[e.nutzungsart]} />
                  <Zeile bezeichnung="Status" wert={e.wird_vermietet ? "vermietet" : "nicht vermietet"} />
                  {e.hat_feuerstaette ? <Zeile bezeichnung="Feuerstätte" wert="Kamin oder Ofen vorhanden" /> : null}
                  {e.mietverhaeltnisse.map((mv, j) => {
                    /* Die Kaltmiete geht in keine Betriebskostenabrechnung
                       ein und steht deshalb hier und nicht oben. `kaltmieten`
                       ist im Datenvertrag freiwillig; ohne Reihe bleibt
                       `kaltmiete_cent`, ohne beides steht nichts - eine 0
                       wäre eine Behauptung über einen Vertrag, den niemand
                       gelesen hat. → ADR 0203, ADR 0217 */
                    const km = letzte(mv.kaltmieten ?? [])?.betrag_cent ?? (mv.kaltmiete_cent || null);
                    return km !== null ? (
                      <Zeile
                        key={mv.id}
                        bezeichnung={`Kaltmiete je Monat, ${mieterName(mv) || `Mietverhältnis ${j + 1}`}`}
                        wert={`${betragEur(km)}${stufen(mv.kaltmieten?.length ?? 0)}`}
                      />
                    ) : null;
                  })}
                </dl>
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

/* --- Ein Haus --------------------------------------------------------------- */

function Objektkarte({ objekt, p, bedarf = ALLES, ohneWeitere = false }: { objekt: Objekt; p: Pruefung; bedarf?: Bedarf; ohneWeitere?: boolean }) {
  const anschrift = [objekt.strasse, objekt.hausnummer].filter((t) => t.trim() !== "").join(" ");
  const wohnort = [objekt.plz, objekt.ort].filter((t) => t.trim() !== "").join(" ");
  const beginn = `${String(objekt.wirtschaftsjahr_beginn_tag).padStart(2, "0")}.${String(objekt.wirtschaftsjahr_beginn_monat).padStart(2, "0")}.`;
  const anschriftGrund = grund(p, { art: "objekt", objektId: objekt.id, zeile: "anschrift" });
  return (
    <Karte className="mt-a4">
      <div className="flex items-start justify-between gap-a3">
        <div className="min-w-0">
          {/* Abgeschnitten wird nur ohne Markierung: `truncate` schnitte
              sonst auch den Grund ab, der beim Zeigen darunter schwebt. */}
          <h2 className={"text-fliess font-medium" + (anschriftGrund ? "" : " truncate")}><Markiert grund={anschriftGrund}>{anschrift || objekt.bezeichnung}</Markiert></h2>
          <p className="text-klein text-text/60">{wohnort || "Postleitzahl und Ort fehlen"}</p>
        </div>
        <Aendern was={anschrift || objekt.bezeichnung} onClick={() => p.aendern({ art: "objekt", objektId: objekt.id })} />
      </div>
      <dl className="mt-a3">
        <Zeile
          bezeichnung="Abrechnungsjahr beginnt am"
          wert={[beginn === "01.01." ? "01.01. (Kalenderjahr)" : beginn, abrechnungsjahrHerkunft(objekt)].filter(Boolean).join(", ")}
        />
        {/* Null heisst „noch offen“ (ADR 0353): ein Haus aus einem Vertrag
            hat keines, bis die erste Abrechnung danach fragt. */}
        <Zeile bezeichnung="Abrechnungsprinzip" wert={objekt.abrechnungsprinzip ? PRINZIP[objekt.abrechnungsprinzip] : "noch offen"} />
      </dl>

      {/* Zwei Abrechnungen mit verschiedenem Beginn (ADR 0335, Issue #919). */}
      {abrechnungsjahrWiderspruch(objekt) ? <p className="mt-a2 text-klein text-taupe">{abrechnungsjahrWiderspruch(objekt)}</p> : null}

      {objekt.einheiten.map((e, i) => <Einheitangaben key={e.id} einheit={e} nummer={i + 1} p={p} bedarf={bedarf} />)}

      {ohneWeitere ? null : <WeitereAngaben objekt={objekt} />}
    </Karte>
  );
}

/* --- Mehr als zehn Einheiten (ADR 0222) ----------------------------------- */

const ZEILENNAME: Record<Stelle["zeile"], string> = {
  anschrift: "Anschrift", wohnflaeche: "Wohnfläche", name: "Name", mietzeit: "Mietzeit",
  vorauszahlung: "Vorauszahlung",
};

/* Wo eine markierte Angabe steht, in Worten, und welcher Block sie ändert. */
function beschreibe(a: Ansehen, o: Objekt): { wo: string; ziel: Aenderungsziel } | null {
  const s = a.stelle;
  if (s.art === "objekt") return s.objektId === o.id ? { wo: "Objekt", ziel: { art: "objekt", objektId: o.id } } : null;
  for (const [ei, e] of o.einheiten.entries()) {
    const eName = einheitName(e.bezeichnung, ei + 1);
    if (s.art === "einheit" && s.einheitId === e.id) return { wo: eName, ziel: { art: "einheit", objektId: o.id, einheitId: e.id } };
    if (s.art !== "mietverhaeltnis") continue;
    const mi = e.mietverhaeltnisse.findIndex((mv) => mv.id === s.mietverhaeltnisId);
    if (mi >= 0) {
      const mv = e.mietverhaeltnisse[mi];
      return {
        wo: `${eName}, ${mieterName(mv) || `Mietverhältnis ${mi + 1}`}`,
        ziel: { art: "mietverhaeltnis", objektId: o.id, einheitId: e.id, mietverhaeltnisId: mv.id, nummer: mi },
      };
    }
  }
  return null;
}

/* Gehört eine Markierung zu diesem Haus, und braucht seine Abrechnung sie? */
function markierungGilt(a: Ansehen, o: Objekt, b: Bedarf): boolean {
  if (beschreibe(a, o) === null) return false;
  if (a.stelle.zeile === "wohnflaeche" && !b.wohnflaeche) return false;
  return true;
}

export default function EinrichtungAbschliessen() {
  const router = useRouter();
  const [daten, setDaten] = useState<Zusammenfassung | null>(null);
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  /* `useSitzungGefallen` und nicht `useSitzungSchweigt`: diese Seite gibt den
     Seitenrahmen selbst zurueck und steht damit im Baum ueber ihm - der
     Kontext des Anmeldewegs reicht nicht bis hierher. → ADR 0199 */
  const sitzungSchweigt = useSitzungGefallen();
  /* Welcher Block gerade geändert wird. Null heisst: keine Karte offen. */
  /* Ab welchem Block die Änderungskarten laufen. Null heisst: zu. */
  const [aenderungAb, setAenderungAb] = useState<number | null>(null);
  /* Die Feldabgleiche der gelesenen Verträge, nach Belegkennung. Leer, bis
     sie da sind - und ein Abruf, der scheitert, fällt heraus: dann fehlt die
     Markierung „unsicher gelesen", die Seite steht trotzdem. */
  const [abgleiche, setAbgleiche] = useState<Map<string, Feldabgleich>>(new Map());
  /* Blöcke, die in dieser Sitzung über die Karte gespeichert wurden. */
  const [angesehen, setAngesehen] = useState<Set<string>>(new Set());
  /* Blätter, die der Vermieter auf dem Prüfbildschirm übernommen hat: deren
     Werte hat er schon gesehen, „unsicher gelesen" entfällt (ansehen.ts).
     Scheitert der Abruf, bleibt die Menge leer und es wird eher zu viel
     markiert als zu wenig. */
  const [gepruefteBlaetter, setGepruefteBlaetter] = useState<Set<string>>(new Set());
  /* Mehr als zehn Einheiten (ADR 0222): die bestätigte Praxis je Haus, das
     Haus, das gerade geprüft wird, und die schon geprüften. „Geprüft" lebt
     nur in dieser Sitzung; festgehalten wird erst mit „Angaben bestätigen". */
  const [praxen, setPraxen] = useState<Map<string, Praxisstand | null>>(new Map());
  const [aktivesHaus, setAktivesHaus] = useState<string | null>(null);
  const [gepruefteHaeuser, setGepruefteHaeuser] = useState<Set<string>>(new Set());
  const [hausHinweis, setHausHinweis] = useState<string | null>(null);

  /* Zaehlt die Ladeversuche, fuer "Wiederholen" (2026-10-04). Vorher
     blieb "Angaben bestätigen" nach einem Ladefehler grau (`!daten`). */
  const [ladeversuch, setLadeversuch] = useState(0);

  useEffect(() => {
    api()
      .zusammenfassungLaden()
      .then((z) => {
        setDaten(z);
        abgleicheLaden(z.objekte).then(setAbgleiche).catch(() => { /* ohne Markierung, siehe oben */ });
        api()
          .belegeAuflisten()
          .then((b) => setGepruefteBlaetter(new Set(b.filter((x) => x.uebernahme === "geprueft").map((x) => x.id))))
          .catch(() => { /* siehe oben */ });
        /* Ein Aufruf je Haus. Scheitert er, gilt das Haus als ohne Praxis:
           dann steht alles Rechnende da (ADR 0222, Punkt 4). */
        if (z.anzahl_einheiten > EINHEITEN_JE_SEITE) {
          Promise.all(z.objekte.map((o) => api().umlagepraxisStand(o.id).then((pr) => [o.id, pr] as const).catch(() => [o.id, null] as const)))
            .then((paare) => setPraxen(new Map(paare)));
        }
      })
      .catch((f) => setFehler(f instanceof ApiFehler ? f.message : "Die Übersicht konnte nicht geladen werden."));
  }, [ladeversuch]);

  /* Eine Änderungskarte wurde verlassen, gespeichert oder nicht: der Block
     gilt als angesehen. Das Mietverhältnis über Einheit und Beginn, weil der
     Server ihm beim Speichern eine neue Kennung gibt. */
  function gesehen(z: Aenderungsziel, werte: Record<string, string>) {
    const schluessel = z.art === "objekt"
      ? angesehenObjekt(z.objektId)
      : z.art === "einheit"
        ? angesehenEinheit(z.einheitId)
        : angesehenMietverhaeltnis(z.einheitId, werte.beginn ?? "");
    setAngesehen((a) => new Set(a).add(schluessel));
  }

  /* Nach jeder gespeicherten Karte: der Stand frisch vom Server. */
  async function neuLaden() {
    const z = await api().zusammenfassungLaden();
    setDaten(z);
  }

  const heute = heuteOrtszeit();
  const liste = daten ? ansehen(daten.objekte, abgleiche, heute, angesehen, gepruefteBlaetter) : [];
  /* Alle Blöcke in der Reihenfolge der Seite: Objekt, dann je Einheit die
     Einheit und ihre Mietverhältnisse. „Ändern" startet an einem davon und
     läuft durch alle folgenden. */
  const ziele: Aenderungsziel[] = (daten?.objekte ?? []).flatMap((o) => [
    { art: "objekt" as const, objektId: o.id },
    ...o.einheiten.flatMap((e) => [
      { art: "einheit" as const, objektId: o.id, einheitId: e.id },
      ...e.mietverhaeltnisse.map((mv, i) => ({
        art: "mietverhaeltnis" as const, objektId: o.id, einheitId: e.id, mietverhaeltnisId: mv.id, nummer: i,
      })),
    ]),
  ]);
  const zielStelle = (z: Aenderungsziel) =>
    ziele.findIndex((x) =>
      x.art === z.art
      && x.objektId === z.objektId
      && (x.art === "objekt" || (z.art !== "objekt" && x.einheitId === z.einheitId))
      && (x.art !== "mietverhaeltnis" || (z.art === "mietverhaeltnis" && x.mietverhaeltnisId === z.mietverhaeltnisId)));
  const gross = (daten?.anzahl_einheiten ?? 0) > EINHEITEN_JE_SEITE;
  const bedarfVon = (o: Objekt): Bedarf => (gross ? bedarfAus(praxen.get(o.id) ?? null) : ALLES);
  const markiertIn = (o: Objekt) => liste.filter((a) => markierungGilt(a, o, bedarfVon(o)));
  const haus = gross && aktivesHaus ? daten?.objekte.find((o) => o.id === aktivesHaus) ?? null : null;
  /* Im Haus laufen die Änderungskarten nur durch dessen Blöcke. */
  const kartenZiele = haus ? ziele.filter((z) => z.objektId === haus.id) : ziele;
  /* Die Stelle eines Blocks in der Liste, durch die die Karten laufen. Die
     Ziele entstehen überall in derselben Feldfolge, deshalb reicht der
     Vergleich als Text. Nicht gefunden: vorn beginnen. */
  const kartenStelle = (z: Aenderungsziel) =>
    Math.max(0, kartenZiele.findIndex((x) => JSON.stringify(x) === JSON.stringify(z)));
  const pruefung: Pruefung = {
    liste: haus ? markiertIn(haus) : liste,
    aendern: (z) => setAenderungAb(haus ? kartenStelle(z) : Math.max(0, zielStelle(z))),
  };
  const offeneHaeuser = (daten?.objekte ?? []).filter((o) => !gepruefteHaeuser.has(o.id));

  function hausOeffnen(id: string | null) {
    setAktivesHaus(id);
    setHausHinweis(null);
    window.scrollTo({ top: 0 });
  }

  /* „Dieses Haus stimmt": abgehakt, und weiter zum nächsten offenen Haus -
     wer eines geprüft hat, will meist das nächste. Ist keines mehr offen,
     zurück zur Übersicht. */
  function hausStimmt() {
    if (!haus) return;
    const neu = new Set(gepruefteHaeuser).add(haus.id);
    setGepruefteHaeuser(neu);
    const naechstes = (daten?.objekte ?? []).find((o) => !neu.has(o.id));
    hausOeffnen(naechstes ? naechstes.id : null);
  }
  const ohneWohnung = daten?.objekte.filter((o) => o.einheiten.length === 0).length ?? 0;

  async function bestaetigen() {
    /* Offene Punkte halten nicht an (ADR 0273): sie stehen auf der
       Startseite, bis sie erledigt sind. */
    /* Vorläufig: erst, wenn jedes Haus geprüft ist (ADR 0222, Offene
       Punkte). Der Knopf ist nicht gesperrt; wer drückt, landet beim ersten
       offenen Haus. */
    if (gross && offeneHaeuser.length > 0) {
      hausOeffnen(offeneHaeuser[0].id);
      setHausHinweis(offeneHaeuser.length === 1
        ? "Noch 1 Objekt prüfen, dann lässt sich die Einrichtung abschließen."
        : `Noch ${offeneHaeuser.length} Objekte prüfen, dann lässt sich die Einrichtung abschließen.`);
      return;
    }
    setFehler(null);
    setLaeuft(true);
    try {
      await api().einrichtungAbschliessen();
      /* Die Entwuerfe haben ihren Zweck erfuellt. Sie stehen zu lassen hiesse,
         beim naechsten Betreten eines Einrichtungsschritts ein Monate altes
         Formular ueber den Bestand zu legen. */
      await loescheAlleEntwuerfe();
      router.push("/einrichtung/angekommen");
    } catch (f) {
      setFehler(f instanceof ApiFehler ? f.message : "Unerwarteter Fehler.");
      setLaeuft(false);
    }
  }

  return (
    <Seitenrahmen
      aktuell="abschluss"
      titel="Angaben prüfen"
      info={gross
        ? "Mit diesen Angaben rechnet Ihre Abrechnung. Ein Fehler hier wirkt in alle weiteren. Je Objekt steht nur, was seine Verteilung nach Ihrer bestätigten Umlage braucht."
        : "Mit diesen Angaben rechnet jede Abrechnung. Ein Fehler hier wirkt in alle weiteren. Was nicht in die Rechnung eingeht, steht unter „Weitere Angaben“."}
    >
      <p role="status" aria-live="polite" className="sr-only">
        {daten === null
          ? "Die Übersicht wird geladen."
          : "Die Angaben stehen zur Prüfung bereit."}
      </p>

      {daten === null && !fehler ? (
        <p className="text-klein text-text/60">Übersicht wird geladen …</p>
      ) : null}

      {/* Bis zum 2026-10-09 stand hier der Kasten "Noch N Angaben fehlen
          für die Abrechnung" mit allem, was der Server je Objekt meldet: im
          Lauf vom 2026-10-08 elfmal "Wurde die Vorauszahlung vollständig
          gezahlt?" und viermal "In diesem Zeitraum liegt keine Rechnung."
          Fragen, die die Einrichtung nie gestellt hatte und die erst die
          Abrechnung braucht. Lasse (Issue #916, Frage G): "das hat dort keine
          daseinsberechtigung". Was der Abrechnung fehlt, fragt sie selbst;
          kein Mietverhältnis, keine Vorauszahlung und keine Personenzahl
          stehen auf der Startseite. */}
      {/* --- Die Angaben, je Haus ------------------------------------------- */}
      {daten !== null && !gross ? (
        <>
          <p className="mt-a4 text-klein text-text/60 zahlen">
            {zaehle(daten.anzahl_objekte, "Objekt", "Objekte")},{" "}
            {zaehle(daten.anzahl_einheiten, "Einheit", "Einheiten")} und{" "}
            {zaehle(daten.anzahl_mietverhaeltnisse, "Mietverhältnis", "Mietverhältnisse")}
          </p>
          {/* Die Zahl und die Handlung, wie jeder Hinweis. Hält nicht auf:
              was nur auffällt, darf so bleiben. → ADR 0217 */}
          {liste.length > 0 ? (
            <Hinweis art="pruefen" className="mt-a4"
              titel={liste.length === 1 ? "1 Angabe ansehen" : `${liste.length} Angaben ansehen`}>
              {liste.length === 1 ? "Sie ist" : "Sie sind"} unsicher gelesen oder ungewöhnlich und unten markiert. Stimmt der Wert, lassen Sie ihn so.
            </Hinweis>
          ) : null}
          {daten.objekte.map((o) => <Objektkarte key={o.id} objekt={o} p={pruefung} />)}
        </>
      ) : null}

      {/* --- Mehr als zehn Einheiten: Übersicht der Häuser (ADR 0222) ------- */}
      {daten !== null && gross && !haus ? (
        <Karte className="mt-a4">
          <div className="flex flex-wrap items-baseline justify-between gap-a3">
            <h2 className="text-fliess font-medium">Ihre Objekte</h2>
            <p className="text-klein text-text/70 zahlen" aria-live="polite">
              {`${daten.objekte.length - offeneHaeuser.length} von ${daten.objekte.length} geprüft`}
            </p>
          </div>
          <ul className="mt-a3">
            {daten.objekte.map((o) => {
              const anschrift = [o.strasse, o.hausnummer].filter((t) => t.trim() !== "").join(" ") || o.bezeichnung;
              const zahl = markiertIn(o).length;
              const geprueft = gepruefteHaeuser.has(o.id);
              return (
                <li key={o.id} className="border-b border-beige-32 last:border-b-0">
                  <button
                    type="button"
                    onClick={() => hausOeffnen(o.id)}
                    className="w-full min-h-[var(--groesse-klick)] flex items-center justify-between gap-a3 py-a3 px-a2 text-left cursor-pointer rounded-[var(--radius-bedien)] uebergang-bedien hover:bg-[var(--glas-navy-12)] active:scale-[0.99]"
                  >
                    <span className="min-w-0">
                      <span className="block font-medium truncate">{anschrift}</span>
                      <span className="block text-klein text-text/60 zahlen">
                        {zaehle(o.einheiten.length, "Einheit", "Einheiten")}
                        {zahl > 0 && !geprueft ? <span className="text-[var(--markierung-text)]">{`, ${zahl} ansehen`}</span> : null}
                      </span>
                    </span>
                    {geprueft ? (
                      <span className="shrink-0 inline-flex items-center gap-a1 text-klein text-green">
                        <IconHaken groesse={16} className="shrink-0" />
                        geprüft
                      </span>
                    ) : (
                      <span className="shrink-0 inline-flex items-center gap-a1 text-klein text-navy">
                        Prüfen
                        <IconPfeilRechts groesse={16} />
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </Karte>
      ) : null}

      {/* --- Mehr als zehn Einheiten: ein Haus ------------------------------- */}
      {daten !== null && haus ? (
        <>
          <Textknopf onClick={() => hausOeffnen(null)} className="mt-a2 inline-flex items-center gap-a2 text-klein">
            <IconPfeilLinks groesse={16} />
            Alle Objekte
          </Textknopf>
          {hausHinweis ? <Hinweis art="pruefen" className="mt-a3" titel={hausHinweis} /> : null}
          {/* Das Auffällige zuerst, jedes mit dem Weg zum Ändern. Hält nicht
              auf: was nur auffällt, darf so bleiben. */}
          {markiertIn(haus).length > 0 ? (
            <Karte className="mt-a3">
              <h2 className="text-fliess font-medium">
                {markiertIn(haus).length === 1 ? "1 Angabe ansehen" : `${markiertIn(haus).length} Angaben ansehen`}
              </h2>
              <ul className="mt-a2">
                {markiertIn(haus).map((m, i) => {
                  const b = beschreibe(m, haus);
                  if (!b) return null;
                  return (
                    <li key={i} className="flex items-center justify-between gap-a3 py-a2 border-b border-beige-32 last:border-b-0">
                      <span className="min-w-0 text-klein">
                        <span className="font-medium">{b.wo}</span>
                        {`, ${ZEILENNAME[m.stelle.zeile]}, `}
                        <span className="text-[var(--markierung-text)]">{m.grund}</span>
                      </span>
                      <Aendern was={b.wo} onClick={() => setAenderungAb(kartenStelle(b.ziel))} />
                    </li>
                  );
                })}
              </ul>
            </Karte>
          ) : null}
          <Objektkarte objekt={haus} p={pruefung} bedarf={bedarfVon(haus)} ohneWeitere />
        </>
      ) : null}

      {ohneWohnung > 0 ? (
        <Hinweis art="pruefen" className="mt-a4" titel={`${ohneWohnung} ${ohneWohnung === 1 ? "Objekt" : "Objekte"} ohne Einheit`}>
          Für die Abrechnung braucht jedes Objekt mindestens eine Einheit, auch dann, wenn es nur aus einer besteht. Sie können sie später ergänzen.
        </Hinweis>
      ) : null}

      {/* Nicht bei gefallener Sitzung: dann steht oben im Rahmen dieselbe
          Auskunft, und zwar mit dem Weg zur Anmeldung. → ADR 0199 */}
      {fehler && !sitzungSchweigt ? (
        <p role="alert" className="mt-a4 flex items-start gap-a2 text-klein text-red">
          <IconDreieck groesse={16} className="mt-[1px] shrink-0" />
          <span>{fehler}</span>
        </p>
      ) : null}
      {fehler && !daten && !sitzungSchweigt ? (
        <div className="mt-a3">
          <Knopf art="sekundaer" groesse="klein" onClick={() => { setFehler(null); setLadeversuch((n) => n + 1); }}>
            Wiederholen
          </Knopf>
        </div>
      ) : null}

      {aenderungAb !== null && daten ? (
        <Aenderungskarten
          /* Der Schlüssel hängt am Startpunkt und nicht an der Liste: nach
             einem Speichern bekommen Mietverhältnisse neue Kennungen, die
             Liste kommt frisch herein, und der Durchgang läuft trotzdem an
             seiner Stelle weiter. */
          key={`${aktivesHaus ?? "alle"}-${aenderungAb}`}
          ziele={kartenZiele}
          beginnBei={aenderungAb}
          objekte={daten.objekte}
          angesehen={gesehen}
          neuLaden={neuLaden}
          schliessen={() => setAenderungAb(null)}
        />
      ) : null}

      <Fusszeile ohneAusgang>
        {haus ? (
          <Knopf art="still" onClick={() => hausOeffnen(null)}>Alle Objekte</Knopf>
        ) : (
          <Verweisknopf href="/einrichtung/mietverhaeltnisse" art="still">Zurück</Verweisknopf>
        )}
        {haus ? (
          <Knopf art="primaer" onClick={hausStimmt}>
            Dieses Objekt stimmt
            <IconPfeilRechts groesse={20} />
          </Knopf>
        ) : (
          <Knopf art="primaer" onClick={bestaetigen} disabled={laeuft || !daten}>
            {laeuft ? "Wird bestätigt …" : "Angaben bestätigen"}
            <IconPfeilRechts groesse={20} />
          </Knopf>
        )}
      </Fusszeile>
    </Seitenrahmen>
  );
}
