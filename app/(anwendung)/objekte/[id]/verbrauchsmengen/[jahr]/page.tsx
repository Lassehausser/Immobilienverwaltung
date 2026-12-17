"use client";

import { useEffect, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { useNachSpeichern } from "@/app/nach-speichern";
import { rueckzielAus } from "@/app/rueckziel";
import { Seitenkopf } from "@/components/seitenkopf";
import { Hinweis, Karte } from "@/components/schale";
import { Knopf, Textverweis } from "@/components/knopf";
import { Feld, Kontrollkaestchen } from "@/components/feld";
import { IconPfeilLinks } from "@/components/icons";
import { api, ApiFehler, type Verbrauchsmengenansicht } from "@/app/anbindung";
import { datum } from "@/app/anbindung/format";
import { eingabenAus, formularAus, mengeText, zuschnitt, type Wohnungsform } from "@/components/verbrauchsmengen";

/* ===========================================================================
   Selbst abgelesene Wassermengen je Objekt und Abrechnungsjahr. ADR 0289,
   Issue #710.

   Fuer Objekte ohne Messdienst, in denen der Vermieter die Wasserzaehler
   selbst abliest: er traegt die verbrauchten Kubikmeter je Einheit ein, und
   die Abrechnung verteilt Wasser und Abwasser nach dem Schluessel
   "Verbrauch" danach. Einmal je Jahr, nicht je Rechnung.

   - **Liter, nicht Kubikmeter.** Gespeichert wird in ganzen Litern;
     umgewandelt nur mit `lib/menge.ts`, nie hier.
   - **Speichern ersetzt den ganzen Stand des Jahres** (wie beim
     Vorwegabzug, ADR 0142). Die Seite schickt deshalb immer alles, was sie
     zeigt, auch den Hauptzaehler.
   - **Mieterwechsel:** Hat eine Einheit im Jahr zwei oder mehr
     Mietverhaeltnisse, laesst sich "beim Wechsel abgelesen" ankreuzen; dann
     eine Zeile je Mieter mit seinem Zeitraum. Sonst teilt der Server die
     eine Menge nach Tagen.
   - **Kein Verbrauch ist 0**, nicht leer. Eine leere Zeile geht nicht mit,
     und dann haelt die Abrechnung an.
   =========================================================================== */

export default function Verbrauchsmengen() {
  const { id: roh, jahr: jahrRoh } = useParams<{ id: string; jahr: string }>();
  const mitRueckziel = rueckzielAus(useSearchParams()) !== null;
  const nachSpeichern = useNachSpeichern();
  const id = decodeURIComponent(roh);
  const jahr = Number(jahrRoh);
  const [ansicht, setAnsicht] = useState<Verbrauchsmengenansicht | null>(null);
  const [form, setForm] = useState<Record<string, Wohnungsform>>({});
  const [hauptzaehler, setHauptzaehler] = useState("");
  const [fehler, setFehler] = useState<string | null>(null);
  const [laeuft, setLaeuft] = useState(false);
  const [gespeichert, setGespeichert] = useState(false);

  function uebernehmen(a: Verbrauchsmengenansicht) {
    setAnsicht(a);
    setForm(formularAus(a));
    setHauptzaehler(a.hauptzaehler_liter === null ? "" : mengeText(a.hauptzaehler_liter));
  }

  useEffect(() => {
    let aktiv = true;
    api().verbrauchsmengenLaden(id, jahr)
      .then((a) => { if (aktiv) uebernehmen(a); })
      .catch((f: unknown) => { if (aktiv) setFehler(f instanceof ApiFehler ? f.message : "Die Wassermengen konnten nicht geladen werden."); });
    return () => { aktiv = false; };
  }, [id, jahr]);

  function setzeText(wohnung: string, schluessel: string, text: string) {
    setGespeichert(false);
    setForm((f) => ({ ...f, [wohnung]: { ...f[wohnung], zeilen: f[wohnung].zeilen.map((z) => (z.schluessel === schluessel ? { ...z, text } : z)) } }));
  }

  function setzeGetrennt(w: Verbrauchsmengenansicht["wohnungen"][number], getrennt: boolean) {
    if (!ansicht) return;
    setGespeichert(false);
    setForm((f) => ({
      ...f,
      [w.id]: {
        getrennt,
        zeilen: getrennt
          ? w.mietverhaeltnisse.map((mv) => ({ schluessel: `${w.id}:${mv.id}`, einheit_id: w.id, ...zuschnitt(mv, ansicht.zeitraum), text: "" }))
          : [{ schluessel: w.id, einheit_id: w.id, von: null, bis: null, text: "" }],
      },
    }));
  }

  async function speichern() {
    const { eingaben, unlesbar } = eingabenAus(form, hauptzaehler);
    if (unlesbar.length > 0) {
      setFehler(`„${unlesbar[0]}“ ist keine Menge in Kubikmetern. Beispiel: 42,5`);
      return;
    }
    setLaeuft(true);
    setFehler(null);
    try {
      uebernehmen(await api().verbrauchsmengenSpeichern(id, jahr, eingaben));
      setGespeichert(true);
      /* Nach dem Speichern zurueck in den Lauf, wo es weitergeht (ADR 0473, Nico,
         2026-11-09): dorthin, woher man kam, sonst an den erreichten
         Schritt der Abrechnung (die Adresse ohne Schritt leitet dorthin). */
      nachSpeichern(`/abrechnungen/${encodeURIComponent(`${id}:${jahr}`)}`);
    } catch (f: unknown) {
      setFehler(f instanceof ApiFehler ? (f.maengel?.length ? f.maengel.join(" ") : f.message) : "Die Wassermengen konnten nicht gespeichert werden.");
    } finally {
      setLaeuft(false);
    }
  }

  return (
    <>
      {/* Mit Rueckziel steht oben der Knopf des Rahmens (ADR 0373, #1041);
          der feste Rueckweg nur ohne, sonst stuende er doppelt. */}
      {mitRueckziel ? null : (
        <Textverweis href={`/abrechnungen/${encodeURIComponent(`${id}:${jahr}`)}/pruefen`} className="inline-flex items-center gap-a2 text-klein">
          <IconPfeilLinks groesse={16} />
          Zur Abrechnung {jahr}
        </Textverweis>
      )}
      <Seitenkopf
        titel="Wassermengen"
        unterzeile={ansicht ? `Abrechnungszeitraum ${datum(ansicht.zeitraum.von)} – ${datum(ansicht.zeitraum.bis)}` : undefined}
      />

      <div className="mt-a5 max-w-[760px]">
        {/* Kein Absatz mehr ueber der Karte seit dem 2026-11-09 (Nico: „zu
            viel text“, „die erklärung in einen Infobutton“). Die Erklaerung
            steht im Info-Knopf am Feld. */}

        {fehler ? <Hinweis art="fehler" titel="Nicht gespeichert" className="mb-a4">{fehler}</Hinweis> : null}
        {gespeichert ? (
          <Hinweis art="erfolg" titel="Gespeichert" className="mb-a4">
            Die Wassermengen sind gespeichert.{" "}
            <Textverweis href={`/abrechnungen/${encodeURIComponent(`${id}:${jahr}`)}/pruefen`}>Zur Abrechnung {jahr}</Textverweis>
          </Hinweis>
        ) : null}

        {!ansicht && !fehler ? <p className="text-klein text-text/60">Wird geladen …</p> : null}

        {ansicht ? (
          <Karte>
            {ansicht.wohnungen.length === 0 ? (
              <p className="text-klein text-text/60">Dieses Objekt hat noch keine Einheit.</p>
            ) : (
              <ul className="flex flex-col gap-a4">
                {ansicht.wohnungen.map((w) => {
                  const f = form[w.id];
                  if (!f) return null;
                  return (
                    <li key={w.id} className="border-b border-beige-32 pb-a4 last:border-b-0 last:pb-0">
                      <p className="font-medium">{w.bezeichnung}</p>
                      {w.mietverhaeltnisse.length >= 2 ? (
                        <div className="mt-a2">
                          <Kontrollkaestchen
                            beschriftung="Beim Mieterwechsel abgelesen"
                            checked={f.getrennt}
                            onChange={(e) => setzeGetrennt(w, e.target.checked)}
                          />
                          <p className="text-klein text-text/60">
                            {f.getrennt ? "Eine Menge je Mieter." : "Hier hat der Mieter gewechselt. Ohne Ablesung beim Wechsel wird die Menge nach Tagen aufgeteilt."}
                          </p>
                        </div>
                      ) : null}
                      <div className="mt-a2 grid gap-a3 tablet:grid-cols-2">
                        {f.zeilen.map((z) => (
                          <Feld
                            key={z.schluessel}
                            beschriftung={z.von ? `${datum(z.von)} – ${datum(z.bis)}` : "Verbrauch im Jahr"}
                            pflicht
                            info="Die selbst abgelesene Menge vom Wasserzähler dieser Einheit, in Kubikmetern. Danach werden Wasser und Abwasser verteilt, wenn sie nach Verbrauch umgelegt werden. Hatte die Einheit keinen Verbrauch, tragen Sie 0 ein."
                            inputMode="decimal"
                            einheit="m³"
                            value={z.text}
                            onChange={(e) => setzeText(w.id, z.schluessel, e.target.value)}
                          />
                        ))}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}

            {/* Mit Strich wie zwischen den Einheiten (Nico, 2026-11-09): ohne
                ihn las sich der Hauptzaehler wie ein Feld der letzten Einheit. */}
            <div className="mt-a4 border-t border-beige-32 pt-a4">
            <div className="max-w-[320px]">
              {/* Ohne „freiwillig“ seit dem 2026-11-09: freiwillig zeigt das
                  fehlende Sternchen, der Satz steht im Info-Knopf (Nico). */}
              <Feld
                beschriftung="Hauptzähler"
                info="Weicht die Summe der Einheiten stark davon ab, weist die Abrechnung darauf hin."
                inputMode="decimal"
                einheit="m³"
                value={hauptzaehler}
                onChange={(e) => { setHauptzaehler(e.target.value); setGespeichert(false); }}
              />
            </div>
            </div>

            <div className="mt-a5 flex flex-wrap items-center justify-end gap-a3">
              {/* Ohne den Satz zu leeren Zeilen seit dem 2026-11-09 (Nico): die
                  Sternchen zeigen, was fehlt. Leere Zeilen werden weiter nicht
                  gespeichert. */}
              <Knopf art="primaer" onClick={() => void speichern()} disabled={laeuft}>
                {laeuft ? "Wird gespeichert …" : "Speichern"}
              </Knopf>
            </div>
          </Karte>
        ) : null}
      </div>
    </>
  );
}
