"use client";

import { useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { Hinweis, Ueberschrift } from "@/components/schale";
import { Knopf, Verweisknopf } from "@/components/knopf";
import { ordnePunkte } from "@/components/hindernisbuendel";
import { Hinderniswege } from "@/components/hinderniswege";
import { angabenTitel } from "@/app/texte/pruefenseite";
import { IconHaken, IconPfeilRechts, VollHaken, VollPerson, VollBeleg, VollHaus } from "@/components/icons";
import { Umsatzliste, Umsatzzeile, zeichenFlaeche } from "@/components/umsatzliste";
import {
  api,
  ApiFehler,
  UMLAGESCHLUESSEL_TEXT,
  type ErgebnisMietverhaeltnis,
  type ErgebniszeileMietverhaeltnis,
  type Pruefung,
  type Rechenbefund,
} from "@/app/anbindung";
import { anzahl, betrag, betragEur, datum } from "@/app/anbindung/format";

/* ===========================================================================
   Schritt 3 "Bestaetigen" des Abrechnungslaufs, Iteration 4.

   Das Ergebnis je Mietverhaeltnis, in der Form, die der Rechenkern liefert
   (Rechenergebnis): je Zeile Gesamtbetrag, Anteil der Wohnung, Anteil dieses
   Mietverhaeltnisses; darunter Summe, Vorauszahlung und Ergebnis. Fuer das
   Objekt: Gesamt, nicht umlagefaehig, beim Vermieter (Leerstand, Rundung).

   Die Freigabe je Mietverhaeltnis ist der Pflichtschritt aus Regel 8 des
   Backends: "geprueft und gelesen" ist eine Nutzerhandlung, keine Abfrage.
   Erst freigegebene Ergebnisse verlassen im Abschluss das System.

   Kann nicht gerechnet werden, kommt kein halbes Ergebnis, sondern die
   Gruende - wie rechne() im Backend.

   Solange der Rechenkern nicht angebunden ist, sind die Zahlen die des
   Golden Tests (Referenzfall 1). Die Seite sagt das oben, deutlich.
   =========================================================================== */

/* Seit dem 2026-09-30 im Stil der beiden ersten Schritte (Wunsch des
   Projektinhabers: "viel cleaner"): eine Frage als Überschrift, je
   Mietverhältnis eine Zeile mit dem Ergebnis rechts und einem Knopf, der
   freigibt. Die Aufstellung je Kostenart klappt unter der Zeile auf, statt
   als Tabelle immer dazustehen. Darunter die Kosten des Hauses als Liste.

   Die Freigabe bleibt eine eigene Handlung je Mietverhältnis (Regel 8): ein
   Knopf, der umschaltet (bis zum 2026-10-13 wie „Stimmt" im Schritt Prüfen,
   das seither gestrichen ist, #1040), grün, wenn freigegeben. Gespeichert wird im Hintergrund; nur die Antwort auf den
   letzten Druck gilt, damit ein schneller zweiter Druck nicht von einer
   älteren Antwort überschrieben wird. */

const schluesselText = (s: ErgebniszeileMietverhaeltnis["schluessel"]) =>
  s === "nicht_umlagefaehig" ? "nicht umlagefähig" : UMLAGESCHLUESSEL_TEXT[s];

/* Die Aufstellung eines Mietverhältnisses: je Kostenart der Schlüssel links,
   rechts der Anteil, darunter klein Gesamt und Anteil der Einheit. Alles vom
   Server. Der Vorwegabzug für Gewerbe steht, wo er greift (ADR 0148). */
function Aufstellung({ m }: { m: ErgebnisMietverhaeltnis }) {
  return (
    <div className="mb-a2 ml-[64px] mr-a2 rounded-[16px] bg-beige-08 px-a3 py-a2">
      <ul className="divide-y divide-beige-32">
        {m.zeilen.map((z) => (
          <li key={z.kostenzeileId} className="flex items-baseline justify-between gap-a3 py-a2">
            <span className="min-w-0">
              <span className="block break-words">{z.bezeichnung}</span>
              <span className="block text-klein text-text/55">
                {schluesselText(z.schluessel)}
                {", gesamt "}
                {z.vorwegabzugCent > 0
                  ? `${betrag(z.umgelegtCent)} von ${betrag(z.betragGesamtCent)}, vorweg ${betrag(z.vorwegabzugCent)} Gewerbe`
                  : betrag(z.betragGesamtCent)}
                {`, Einheit ${betrag(z.anteilWohnungCent)}`}
              </span>
            </span>
            <span className="shrink-0 zahlen font-medium">{betrag(z.anteilCent)}</span>
          </li>
        ))}
        {m.zeilen.length === 0 ? <li className="py-a2 text-klein text-text/60">Keine Kostenzeilen.</li> : null}
      </ul>
      <dl className="mt-a1 border-t border-beige-32 pt-a2 text-klein">
        <div className="flex justify-between gap-a3 py-[2px]">
          <dt className="text-text/60">Anteil an den Kosten</dt>
          <dd className="zahlen">{betragEur(m.summeCent)}</dd>
        </div>
        <div className="flex justify-between gap-a3 py-[2px]">
          {/* Seit ADR 0303 ist `vorauszahlungCent` der abgezogene Betrag: der
              gezahlte, wenn einer eingetragen ist, sonst der vereinbarte
              (Issue #757). "davon Heizkosten" gehoert zum vereinbarten und
              steht deshalb nur dort. */}
          <dt className="text-text/60">
            {m.vorauszahlungGeleistetCent !== undefined ? "Gezahlte Vorauszahlungen" : "Vorauszahlungen"}
            {m.vorauszahlungGeleistetCent === undefined && m.vorauszahlungHeizkostenCent > 0 ? `, davon Heizkosten ${betrag(m.vorauszahlungHeizkostenCent)}` : ""}
          </dt>
          <dd className="zahlen">{betragEur(m.vorauszahlungCent)}</dd>
        </div>
      </dl>
    </div>
  );
}

function Ergebniszeile({
  m,
  freigegeben,
  onFreigeben,
}: {
  m: ErgebnisMietverhaeltnis;
  freigegeben: boolean;
  onFreigeben: (freigegeben: boolean) => void;
}) {
  const [offen, setOffen] = useState(false);
  const nachzahlung = m.ergebnisCent > 0;
  const aufstellungId = `aufstellung-${m.mietverhaeltnisId}`;
  return (
    <li>
      <div className="flex flex-wrap items-center gap-x-a3 gap-y-a2 rounded-[16px] px-a2 py-[10px] min-h-[64px] desktop:flex-nowrap">
        <span
          aria-hidden="true"
          className={"grid size-[40px] shrink-0 place-items-center rounded-full " + (freigegeben ? zeichenFlaeche.gruen : zeichenFlaeche.voll)}
        >
          {freigegeben ? <VollHaken groesse={20} /> : <VollPerson groesse={20} />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block break-words font-medium">{m.bezeichnung}</span>
          <button
            type="button"
            aria-expanded={offen}
            aria-controls={aufstellungId}
            onClick={() => setOffen((o) => !o)}
            className="inline-flex items-center gap-a1 text-klein text-text/55 uebergang-bedien hover:text-text"
          >
            {anzahl(m.zeilen.length)} Kostenarten, {anzahl(m.tage)} Tage
            <IconPfeilRechts groesse={14} className={"uebergang-bedien " + (offen ? "rotate-90" : "")} />
          </button>
        </span>
        {/* Nachzahlung oder Guthaben steht als Wort über der Zahl, nicht als
            Vorzeichen - ein Minus liest sich in einer Abrechnung falsch. */}
        <span className="shrink-0 text-right">
          <span className="block text-klein text-text/55">{nachzahlung ? "Nachzahlung" : "Guthaben"}</span>
          <span className="block zahlen font-semibold">{betragEur(Math.abs(m.ergebnisCent))}</span>
        </span>
        {/* Als Flex mit Mitte: als blosses span stand der Knopf auf der
            Grundlinie und nicht mittig neben dem Betrag (Nico, 2026-11-05). */}
        <span className="order-last flex basis-full items-center pl-[56px] desktop:order-none desktop:basis-auto desktop:shrink-0 desktop:pl-0">
          <Knopf
            key={freigegeben ? "ja" : "nein"}
            groesse="klein"
            art={freigegeben ? "still" : "sekundaer"}
            aria-pressed={freigegeben}
            aria-label={freigegeben ? `Freigegeben, ${m.bezeichnung}. Zum Zurücknehmen drücken` : `${m.bezeichnung} geprüft, freigeben`}
            className={"px-a3 text-klein" + (freigegeben ? " bg-green-08! hover:bg-green-08!" : "")}
            onClick={() => onFreigeben(!freigegeben)}
          >
            {freigegeben ? (
              <span className="inline-flex items-center gap-a1 text-green">
                <IconHaken groesse={16} />
                Freigegeben
              </span>
            ) : (
              "Freigeben"
            )}
          </Knopf>
        </span>
      </div>
      {offen ? <div id={aufstellungId}><Aufstellung m={m} /></div> : null}
    </li>
  );
}

export default function Bestaetigen() {
  const { id: roh } = useParams<{ id: string }>();
  const id = decodeURIComponent(roh);
  const [befund, setBefund] = useState<Rechenbefund | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  /* Was der Vermieter zuletzt gedrückt hat, bis der Server antwortet. */
  const [vorschau, setVorschau] = useState<Record<string, boolean>>({});
  const kette = useRef<Promise<void>>(Promise.resolve());
  const unterwegs = useRef(0);
  /* Die Pruefung, nur geladen, wenn nicht gerechnet werden kann: ihre
     Fragen stehen dann hier, eine nach der anderen. */
  const [pruefung, setPruefung] = useState<Pruefung | null>(null);
  const kannNicht = befund !== null && !befund.ok;
  useEffect(() => {
    if (!kannNicht) return;
    let aktiv = true;
    api()
      .abrechnungPruefungLaden(id)
      .then((p) => {
        if (aktiv) setPruefung(p);
      })
      .catch(() => {
        if (aktiv) setPruefung(null);
      });
    return () => {
      aktiv = false;
    };
  }, [id, kannNicht]);
  const mitWegen = pruefung !== null && pruefung.befunde.length === pruefung.hindernisse.length;
  const angaben = pruefung === null ? null : mitWegen ? ordnePunkte(pruefung.befunde, pruefung.gebuendelt ?? []).length : pruefung.hindernisse.length;

  /* Nach jeder Antwort: die Pruefung neu, und haelt nichts mehr an, gleich
     rechnen. Dann steht an derselben Stelle das Ergebnis. */
  async function nachAntwort() {
    const p = await api().abrechnungPruefungLaden(id);
    setPruefung(p);
    if (p.hindernisse.length === 0) setBefund(await api().abrechnungRechnen(id));
  }

  useEffect(() => {
    let aktiv = true;
    api()
      .abrechnungRechnen(id)
      .then((r) => {
        if (aktiv) setBefund(r);
      })
      .catch((e: unknown) => {
        if (aktiv) setFehler(e instanceof ApiFehler ? e.message : "Das Ergebnis konnte nicht geladen werden.");
      });
    return () => {
      aktiv = false;
    };
  }, [id]);

  function freigeben(mietverhaeltnisId: string, freigegeben: boolean) {
    if (!befund?.ok) return;
    /* Mit dem Abdruck der Zahlen, die hier stehen (ADR 0231) - so, wie sie
       beim Drücken dastanden. */
    const stand = befund.stand;
    setFehler(null);
    setVorschau((v) => ({ ...v, [mietverhaeltnisId]: freigegeben }));
    unterwegs.current += 1;
    kette.current = kette.current.then(async () => {
      try {
        const antwort = await api().abrechnungMietverhaeltnisFreigeben(id, mietverhaeltnisId, freigegeben, stand);
        if (unterwegs.current === 1) {
          setBefund(antwort);
          setVorschau({});
        }
      } catch (e: unknown) {
        setFehler(e instanceof ApiFehler ? e.message : "Die Freigabe konnte nicht gespeichert werden.");
        setVorschau((v) => {
          const { [mietverhaeltnisId]: _weg, ...rest } = v;
          void _weg;
          return rest;
        });
        /* Die Zahlen haben sich geändert, gesetzt ist nichts: neu rechnen und
           die neuen Zahlen zeigen. Der Haken wird nicht von selbst wiederholt -
           sonst säße er an Zahlen, die niemand gesehen hat. */
        if (e instanceof ApiFehler && e.code === "stand_geaendert") {
          const neu = await api().abrechnungRechnen(id).catch(() => null);
          if (neu) setBefund(neu);
        }
      } finally {
        unterwegs.current -= 1;
      }
    });
  }

  if (fehler && !befund) {
    return (
      <Hinweis art="fehler" titel="Ergebnis nicht geladen">
        {fehler}
      </Hinweis>
    );
  }
  if (!befund) return <p className="text-klein text-text/60">Es wird gerechnet …</p>;

  if (!befund.ok) {
    /* Seit dem 2026-11-05 kein roter Kasten mehr (Nico: „Das kann so nicht
       passieren“). Was fehlt, sind Angaben, kein Fehler: die Ueberschrift
       zaehlt sie wie im Schritt Pruefen, und darunter stehen dieselben
       Fragen, eine nach der anderen, jede mit ihrem Feld. Kein Umweg zurueck
       nach „Prüfen“: am selben Tag stand hier erst ein Knopf dorthin, und
       das hiess lesen, klicken, zurueck, wieder lesen (Nico). Nur wenn die
       Pruefung nichts zaehlt (oder nicht antwortet), stehen die Gruende des
       Servers ruhig da, mit dem Weg nach „Prüfen“. */
    const pruefen = `/abrechnungen/${encodeURIComponent(id)}/pruefen`;
    if (pruefung !== null && angaben !== null && angaben > 0) {
      return (
        <>
          <Ueberschrift titel={angabenTitel(angaben)} />
          <div className="mt-a4">
            {mitWegen ? (
              <Hinderniswege
                abrechnungId={id}
                befunde={pruefung.befunde}
                texte={pruefung.hindernisse}
                gebuendelt={pruefung.gebuendelt}
                mietverhaeltnisse={pruefung.mietverhaeltnisse}
                zeitraumBis={pruefung.zeitraum_bis}
                durchgang
                onErledigt={nachAntwort}
              />
            ) : (
              <Hinweis art="neutral" ohneZeichen>
                <ul className="list-disc pl-a4">
                  {pruefung.hindernisse.map((h) => (
                    <li key={h}>{h}</li>
                  ))}
                </ul>
              </Hinweis>
            )}
          </div>
        </>
      );
    }
    return (
      <>
        <Ueberschrift titel="Passt das Ergebnis?" />
        <Hinweis art="neutral" ohneZeichen className="mt-a4">
          <ul className="list-disc pl-a4">
            {befund.gruende.map((g) => (
              <li key={g}>{g}</li>
            ))}
          </ul>
        </Hinweis>
        <Verweisknopf href={pruefen} art="primaer" className="mt-a4">
          Angaben eintragen
        </Verweisknopf>
      </>
    );
  }

  const a = befund.abrechnung;
  const gespeichert = new Set(befund.freigegeben);
  const istFrei = (mvId: string) => vorschau[mvId] ?? gespeichert.has(mvId);

  return (
    <>
      {/* Der Nachsatz zur Vorauszahlung hängt am Info-Knopf der Überschrift
          (seit dem 2026-09-18): eine Seite stellt sich keine Fragen selbst. */}
      <Ueberschrift
        titel="Passt das Ergebnis?"
        info={
          "Das Ergebnis je Mietverhältnis. Prüfen Sie jedes und geben Sie es frei. Erst dann "
          + "verlässt es im Abschluss das System. Eine Anpassung der Vorauszahlung nach dem "
          + "Ergebnis hat eine eigene Form und eine eigene Frist; sie folgt später und entsteht "
          + "nicht aus dieser Abrechnung."
        }
      />

      {fehler ? (
        <Hinweis art="fehler" titel="Nicht gespeichert" className="mt-a4">
          {fehler}
        </Hinweis>
      ) : null}

      {/* Bleibt offen stehen, und zwar mit Absicht: das ist keine Erklärung,
          sondern eine Aussage über die Zahlen, die daneben stehen. Siehe
          designsystem.md, "Was sichtbar bleibt". */}
      {befund.beispiel ? (
        <Hinweis art="neutral" titel="Beispielrechnung" className="mt-a4">
          Der Rechenkern ist noch nicht angebunden. Die Zahlen stammen aus dem Referenzfall des
          Backends: ein real verwaltetes Objekt mit drei Einheiten, Wirtschaftsjahr{" "}
          {datum(a.zeitraum.von)} – {datum(a.zeitraum.bis)}, jeder Anteil von Hand nachgerechnet. Sie
          gehören nicht zu Ihren Objekten; die Form ist die, in der Ihre Zahlen später erscheinen.
        </Hinweis>
      ) : null}

      {/* --- Je Mietverhältnis ---------------------------------------------- */}
      <section className="mt-a6">
        <div className="mb-a2">
          <Ueberschrift
            titel="Je Mietverhältnis"
            rang={3}
            info="Rechts das Ergebnis. Ein Klick auf die graue Zeile zeigt die Aufstellung je Kostenart."
          />
        </div>
        <ul className="glas rounded-[var(--radius-behaelter)] px-a3 py-a2">
          {a.jeMietverhaeltnis.map((m) => (
            <Ergebniszeile
              key={m.mietverhaeltnisId}
              m={m}
              freigegeben={istFrei(m.mietverhaeltnisId)}
              onFreigeben={(f) => freigeben(m.mietverhaeltnisId, f)}
            />
          ))}
        </ul>
      </section>

      {/* --- Das Objekt ------------------------------------------------------- */}
      <Umsatzliste buendig titel="Kosten des Objekts" className="mt-a6">
        {/* Seit dem 2026-11-05 ohne Unterzeilen, dafuer je ein Info-Knopf
            (Nico: „wieso stehen da drei Cent, wie kommt das zustande“). Die
            Saetze erklaeren, was in der Zahl steckt; aufgeteilt nach Gruenden
            schickt sie der Server nicht, und die Seite rechnet nicht.
            `vermieterCent` enthaelt die nicht umlagefaehigen Kosten mit
            (lib/abrechnung/abrechnung.ts, `Abrechnung.vermieterCent`); deshalb
            heisst die Zeile seit demselben Tag „Tragen Sie gesamt“ statt „Beim
            Vermieter“, die wie ein zweiter Betrag neben „Nicht umlagefähig“
            aussah. Seit #1563 (2026-11-12) schickt der Server Leerstand,
            Rundung und Uebriges einzeln; die Seite zeigt sie, ohne zu
            rechnen. Fehlen sie (alter Stand), bleibt es bei der Summe. */}
        <Umsatzzeile
          zeichen={<VollBeleg groesse={20} />}
          titel="Gesamtkosten"
          info="Alle Kosten dieses Zeitraums, die in die Abrechnung eingehen. Die Mieter tragen ihren Anteil daran, den Rest tragen Sie."
          betrag={betragEur(a.gesamtCent)}
        />
        <Umsatzzeile
          zeichen={<VollHaus groesse={20} />}
          titel="Nicht umlagefähig"
          info="Kosten mit dem Schlüssel „nicht umlagefähig“. Sie gehen an keinen Mieter, Sie tragen sie ganz."
          betrag={betragEur(a.nichtUmlagefaehigCent)}
        />
        {a.leerstandCent !== undefined ? (
          <Umsatzzeile
            zeichen={<VollHaus groesse={20} />}
            titel="Leerstand"
            info="Kosten für Tage, an denen eine Einheit leer stand. Sie gehen an keinen Mieter."
            betrag={betragEur(a.leerstandCent)}
          />
        ) : null}
        {a.rundungCent !== undefined ? (
          <Umsatzzeile
            zeichen={<VollHaus groesse={20} />}
            titel="Rundung"
            info="Reste beim Runden: 100,00 € auf drei Einheiten ergeben dreimal 33,33 €, 0,01 € bleibt bei Ihnen."
            betrag={betragEur(a.rundungCent)}
          />
        ) : null}
        {a.uebrigesCent ? (
          <Umsatzzeile
            zeichen={<VollHaus groesse={20} />}
            titel="Übriges"
            info="Kosten, die laut Mietvertrag kein Mieter trägt oder die keiner Einheit zugeordnet sind, etwa ein Vorwegabzug ohne Einheit oder eine Pauschalmiete."
            betrag={betragEur(a.uebrigesCent)}
          />
        ) : null}
        <Umsatzzeile
          zeichen={<VollHaus groesse={20} />}
          titel="Tragen Sie gesamt"
          info={a.leerstandCent !== undefined
            ? "Nicht umlagefähig, Leerstand, Rundung und Übriges zusammen. Das tragen Sie selbst."
            : "Alles, was keinem Mieter zugeordnet wird: die nicht umlagefähigen Kosten darüber, Kosten für Tage, an denen eine Einheit leer stand, und Reste beim Runden: 100,00 € auf drei Einheiten ergeben dreimal 33,33 €, 0,01 € bleibt übrig."}
          betrag={betragEur(a.vermieterCent)}
        />
      </Umsatzliste>

      {/* Unter der Liste stand bis zum 2026-11-05 eine Zeile zum Stand, wie viele
          noch freizugeben sind und dass es im Abschluss weitergeht. Weg (Nico):
          sie sagte doppelt, was jede Zeile mit ihrem Freigeben schon zeigt. */}
    </>
  );
}
