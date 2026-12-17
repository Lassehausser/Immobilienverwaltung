"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Abschnitt, Hinweis } from "./schale";
import { Knopf, Textknopf, Textverweis } from "./knopf";
import { Klarzeile } from "./klarzeile";
import { Feld, Liste } from "./feld";
import { markeFuer } from "./schluesselmarke";
import { SCHLUESSELAUSWAHL, schluesselText } from "./abrechnungspruefung";
import { mitRueckziel } from "@/app/rueckziel";
import { api, ApiFehler, type Abrechnungsposition, type ErgebnisMietverhaeltnis, type Umlageschluessel } from "@/app/anbindung";
import { anzahl, betrag, betragEur, centAus } from "@/app/anbindung/format";
import { ibanInGruppen } from "@/lib/iban";

/* ===========================================================================
   Eine erzeugte Abrechnung an einen Mieter berichtigen, im Aufbau des
   Pruefbildschirms der eigenen Abrechnung (Nico, 2026-11-05: „genau so wie
   der Pruefbildschirm“): links das PDF, rechts jede Angabe als Zeile mit
   Haken und Stift. Bis dahin rechnete „Neu erstellen“ bzw. „Berichtigte
   Abrechnung erstellen“ nur aus denselben Angaben neu, und heraus kam
   dasselbe PDF.

   Berichtigt wird an der Quelle, nie im Dokument: der Schluessel an der
   Kostenposition, die gezahlte Vorauszahlung am Zahlungsstand, Betrag und
   Mietverhaeltnis auf ihrer eigenen Seite (mit Rueckweg hierher). Die
   Zeilen kommen fertig vom Server (`ErgebnisMietverhaeltnis.zeilen`); hier
   wird nichts gerechnet, nur `centAus` liest eine Eingabe.

   Nach jeder Aenderung rechnet die Seite neu (`onGeaendert`), damit
   „Berichtigte Abrechnung erstellen“ mit dem neuen Stand erzeugt.
   =========================================================================== */

export function AbrechnungBerichtigen({
  abrechnungId,
  objektId,
  m,
  positionen,
  pdfUrl,
  absender,
  erstellenText,
  erstellenGesperrt,
  onErstellen,
  onGeaendert,
  onSchliessen,
}: {
  abrechnungId: string;
  objektId: string | null;
  m: ErgebnisMietverhaeltnis;
  /* Die Positionen der Abrechnung, fuer Rechnung und Gruppe einer Zeile. */
  positionen: Abrechnungsposition[];
  pdfUrl: string;
  absender: string | null;
  erstellenText: string;
  erstellenGesperrt: boolean;
  onErstellen: () => void;
  onGeaendert: () => Promise<void>;
  onSchliessen: () => void;
}) {
  const router = useRouter();
  const hier = usePathname();
  const [offen, setOffen] = useState<string | null>(null);
  const [speichert, setSpeichert] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  const [vorauszahlung, setVorauszahlung] = useState("");
  /* Das Bankkonto, das im Brief steht: das eigene des Hauses, sonst das aus
     den Profildaten (ADR 0243, wie `geltendesZahlungskonto` am Server).
     `amHaus` sagt, wohin der Stift fuehrt. */
  const [konto, setKonto] = useState<{ iban: string; amHaus: boolean } | null>(null);
  useEffect(() => {
    let aktiv = true;
    /* Scheitert das Laden der Objekte, steht kein Bankkonto da statt des aus
       den Profildaten: das waere vielleicht nicht das im Brief (Nico,
       2026-11-10). */
    Promise.all([
      objektId ? api().objekteLaden().catch(() => null) : Promise.resolve([]),
      api().profilLaden().catch(() => null),
    ]).then(([objekte, profil]) => {
      if (!aktiv) return;
      if (objekte === null) {
        setKonto(null);
        return;
      }
      const haus = objekte.find((o) => o.id === objektId)?.zahlungskonto ?? null;
      if (haus) setKonto({ iban: haus.iban, amHaus: true });
      else if (profil?.zahlungskonto) setKonto({ iban: profil.zahlungskonto.iban, amHaus: false });
      else setKonto(null);
    });
    return () => { aktiv = false; };
  }, [objektId]);

  const zu = (href: string) => router.push(mitRueckziel(href, hier));

  async function speichern(tun: () => Promise<unknown>) {
    setSpeichert(true);
    setFehler(null);
    try {
      await tun();
      setOffen(null);
      await onGeaendert();
    } catch (e: unknown) {
      setFehler(e instanceof ApiFehler ? e.message : "Die Änderung ließ sich nicht speichern.");
    } finally {
      setSpeichert(false);
    }
  }

  function schluesselSetzen(p: Abrechnungsposition, wert: string) {
    if (!wert || wert === p.umlageschluessel) return;
    /* Eine Gruppe steht im Brief als eine Zeile, und ihr Schluessel gilt fuer
       alle ihre Positionen, wie im Schritt Kosten (#1196). */
    const ids = p.gruppe?.ids ?? [p.id];
    void speichern(async () => {
      for (const id of ids) {
        await api().abrechnungPositionAendern(abrechnungId, id, { umlageschluessel: wert as Umlageschluessel });
      }
    });
  }

  function vorauszahlungSpeichern() {
    const cent = centAus(vorauszahlung);
    if (cent === null) {
      setFehler(`„${vorauszahlung}“ ist kein Betrag. Beispiel: 1.800,00`);
      return;
    }
    void speichern(() => api().abrechnungZahlungSetzen(abrechnungId, m.mietverhaeltnisId, { ist_cent: cent }));
  }

  return (
    <div className="pruefraster grid gap-a5 tablet:grid-cols-[minmax(0,7fr)_minmax(0,6fr)]">
      <div className="tablet:sticky tablet:top-a4 self-start">
        <iframe
          src={`${pdfUrl}#toolbar=0`}
          title={`Abrechnung für ${m.bezeichnung}`}
          className="h-[80vh] w-full rounded-[12px] border border-beige-32 bg-grund"
        />
      </div>

      <div className="flex flex-col gap-a4">
        <Hinweis art="neutral" titel="Welche Angabe stimmt nicht?">
          {fehler ? <span className="text-red">{fehler}</span> : null}
        </Hinweis>

        <Abschnitt titel="Kosten">
          <ul className="border-t border-beige-32">
            {m.zeilen.map((z) => {
              const p = positionen.find((x) => x.id === z.kostenzeileId) ?? null;
              /* Eine Zeile im Brief kann mehrere Rechnungen tragen: der Kern
                 fasst dieselbe Kostenart vor dem Verteilen zusammen (ADR 0371,
                 `zusammengefasstAus`). Zu aendern ist dann jede einzeln. */
              const rechnungen = (z.zusammengefasstAus ?? [z.kostenzeileId])
                .map((id) => positionen.find((x) => x.id === id))
                .filter((x): x is Abrechnungsposition => Boolean(x));
              const schluessel = `kosten-${z.kostenzeileId}`;
              return (
                <li key={z.kostenzeileId} className="border-b border-beige-32 py-a3">
                  {offen === schluessel && p ? (
                    <div className="flex flex-col gap-a2">
                      <p className="text-klein font-medium">{z.bezeichnung}</p>
                      <Liste
                        beschriftung="Verteilerschlüssel"
                        name={schluessel}
                        moeglichkeiten={SCHLUESSELAUSWAHL}
                        value={p.umlageschluessel ?? ""}
                        anzeige={markeFuer(p.umlageschluessel)}
                        disabled={speichert}
                        onChange={(e) => schluesselSetzen(p, e.target.value)}
                      />
                      {rechnungen.length > 1 ? (
                        <div className="flex flex-col gap-a1 text-klein">
                          <span className="text-text/60">Betrag an der Rechnung ändern</span>
                          {rechnungen.map((r) => (
                            <Textverweis key={r.id} href={`/belege/${encodeURIComponent(r.beleg_id)}`} rueckziel="hier">
                              {r.lieferant} · {betragEur(r.betrag_cent)}
                            </Textverweis>
                          ))}
                        </div>
                      ) : null}
                      <span className="flex flex-wrap items-center gap-a3 text-klein">
                        {rechnungen.length > 1 ? null : (
                          <Textverweis href={`/belege/${encodeURIComponent(p.beleg_id)}`} rueckziel="hier">
                            Betrag an der Rechnung ändern
                          </Textverweis>
                        )}
                        <Textknopf onClick={() => setOffen(null)} kompakt className="text-klein">Fertig</Textknopf>
                      </span>
                    </div>
                  ) : (
                    <Klarzeile
                      beschriftung={z.bezeichnung}
                      wert={`${betragEur(z.umgelegtCent)} · ${schluesselText(z.schluessel)}`}
                      unterzeile={`Anteil ${betragEur(z.anteilCent)}`}
                      bestaetigt
                      onBearbeiten={p ? () => setOffen(schluessel) : undefined}
                    />
                  )}
                </li>
              );
            })}
          </ul>
        </Abschnitt>

        <Abschnitt titel="Mieter">
          <ul className="border-t border-beige-32">
            <li className="border-b border-beige-32 py-a3">
              <Klarzeile
                beschriftung="Mietverhältnis"
                wert={m.bezeichnung}
                unterzeile={`${anzahl(m.tage)} Tage im Abrechnungszeitraum`}
                bestaetigt
                onBearbeiten={objektId
                  ? () => zu(`/objekte/${encodeURIComponent(objektId)}/mietverhaeltnisse?mv=${encodeURIComponent(m.mietverhaeltnisId)}`)
                  : undefined}
              />
            </li>
            <li className="border-b border-beige-32 py-a3">
              {offen === "vorauszahlung" ? (
                <div className="flex flex-wrap items-end gap-a3">
                  <Feld
                    beschriftung="Gezahlte Vorauszahlungen"
                    inputMode="decimal"
                    value={vorauszahlung}
                    onChange={(e) => setVorauszahlung(e.target.value)}
                    disabled={speichert}
                  />
                  <Knopf art="sekundaer" groesse="klein" onClick={vorauszahlungSpeichern} disabled={speichert}>
                    {speichert ? "Wird gespeichert …" : "Speichern"}
                  </Knopf>
                  <Textknopf onClick={() => setOffen(null)} kompakt className="text-klein">Abbrechen</Textknopf>
                </div>
              ) : (
                <Klarzeile
                  beschriftung="Vorauszahlungen"
                  wert={betragEur(m.vorauszahlungCent)}
                  bestaetigt
                  onBearbeiten={() => {
                    setVorauszahlung(betrag(m.vorauszahlungCent));
                    setOffen("vorauszahlung");
                  }}
                />
              )}
            </li>
          </ul>
        </Abschnitt>

        <Abschnitt titel="Sie">
          <ul className="border-t border-beige-32">
            <li className="border-b border-beige-32 py-a3">
              <Klarzeile beschriftung="Absender" wert={absender} bestaetigt onBearbeiten={() => zu("/einstellungen/konto")} />
            </li>
            <li className="border-b border-beige-32 py-a3">
              <Klarzeile
                beschriftung="Bankkonto"
                wert={konto ? ibanInGruppen(konto.iban) : null}
                bestaetigt
                onBearbeiten={() => zu(konto?.amHaus && objektId
                  ? `/objekte/${encodeURIComponent(objektId)}`
                  : "/einstellungen/zahlungskonto")}
              />
            </li>
          </ul>
        </Abschnitt>

        <div className="flex flex-wrap items-center justify-end gap-a3">
          <Textknopf onClick={onSchliessen} kompakt className="text-klein">Schließen</Textknopf>
          <Knopf art="primaer" groesse="klein" onClick={onErstellen} disabled={erstellenGesperrt || speichert}>
            {erstellenText}
          </Knopf>
        </div>
      </div>
    </div>
  );
}
