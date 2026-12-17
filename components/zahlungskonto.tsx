"use client";

import { useState } from "react";
import { ApiFehler, type Zahlungskonto } from "@/app/anbindung";
import { ibanInGruppen } from "@/lib/iban";
import { Karte } from "./schale";
import { Feld } from "./feld";
import { Knopf, Textknopf } from "./knopf";
import { Stiftknopf, Uebersichtszeile } from "./uebersicht";

/* ===========================================================================
   Das Konto fuer Zahlungen der Mieter (ADR 0243, Issue #549).

   Es steht auf jeder Abrechnung als "Bankverbindung": dorthin ueberweist der
   Mieter eine Nachzahlung. Im Profil als Standard, am Objekt abweichend.

   Auf dem Bildschirm heisst es "Konto für Zahlungen", nicht
   "Bankverbindung": unter Einstellungen > Bankverbindungen stehen die
   angebundenen Konten fuer die Umsaetze (ADR 0061), und ein Wort je Sache
   (ADR 0145).

   Die Pruefziffer prueft der Server und sagt am Feld, was nicht stimmt. Die
   Anzeige in Vierergruppen ist reine Formatierung (`ibanInGruppen`).
   =========================================================================== */

export function ZahlungskontoAbschnitt({
  titel = "Konto für Zahlungen",
  konto,
  ersatz,
  ersatzSatz,
  onSpeichern,
}: {
  titel?: string;
  /* Das hier gespeicherte Konto; null: keins. */
  konto: Zahlungskonto | null;
  /* Am Objekt: das Konto aus dem Profil, das ohne eigenes gilt. */
  ersatz?: Zahlungskonto | null;
  /* Was ohne eigenes Konto gilt, als Satz. */
  ersatzSatz?: string;
  /* Speichert und gibt zurueck, was jetzt gilt. null entfernt. */
  onSpeichern: (konto: Zahlungskonto | null) => Promise<Zahlungskonto | null>;
}) {
  const [bearbeiten, setBearbeiten] = useState(false);
  const [iban, setIban] = useState("");
  const [inhaber, setInhaber] = useState("");
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<{ feld: string | null; text: string } | null>(null);

  function oeffnen() {
    setIban(konto ? ibanInGruppen(konto.iban) : "");
    setInhaber(konto?.kontoinhaber ?? "");
    setFehler(null);
    setBearbeiten(true);
  }

  async function speichern(neu: Zahlungskonto | null) {
    setLaeuft(true);
    setFehler(null);
    try {
      await onSpeichern(neu);
      setBearbeiten(false);
    } catch (f) {
      setFehler(f instanceof ApiFehler
        ? { feld: f.feld ?? null, text: f.maengel?.length ? f.maengel.join(" ") : f.message }
        : { feld: null, text: "Das Konto konnte nicht gespeichert werden." });
    } finally {
      setLaeuft(false);
    }
  }

  return (
    <section>
      <div className="mb-a2 flex h-[28px] items-center justify-between gap-a3 px-a1">
        <h2 className="text-h3">{titel}</h2>
        {bearbeiten ? null : <Stiftknopf was={titel} onClick={oeffnen} />}
      </div>
      <Karte>
        {bearbeiten ? (
          <div className="flex flex-col gap-a4">
            <Feld
              beschriftung="IBAN"
              pflicht
              autoComplete="off"
              value={iban}
              onChange={(e) => setIban(e.target.value)}
              fehler={fehler?.feld === "iban" ? fehler.text : undefined}
              info="Dorthin überweist der Mieter eine Nachzahlung. Sie steht auf jeder Abrechnung."
            />
            <Feld
              beschriftung="Kontoinhaber"
              autoComplete="off"
              value={inhaber}
              onChange={(e) => setInhaber(e.target.value)}
              info="Nur, wenn das Konto nicht auf Sie läuft, etwa auf eine Verwaltung. Leer heißt: Sie selbst."
            />
            {fehler && fehler.feld !== "iban" ? <p className="text-klein text-red">{fehler.text}</p> : null}
            <div className="flex flex-wrap items-center justify-end gap-a3">
              {konto ? (
                <Textknopf onClick={() => speichern(null)} disabled={laeuft} className="mr-auto text-klein">
                  {ersatz !== undefined ? "Eigenes Konto entfernen" : "Konto entfernen"}
                </Textknopf>
              ) : null}
              <Knopf art="still" onClick={() => setBearbeiten(false)} disabled={laeuft}>Abbrechen</Knopf>
              <Knopf
                art="primaer"
                onClick={() => speichern({ iban: iban.trim(), kontoinhaber: inhaber.trim() || null })}
                disabled={laeuft || iban.trim() === ""}
              >
                {laeuft ? "Wird gespeichert …" : "Speichern"}
              </Knopf>
            </div>
          </div>
        ) : konto ? (
          <dl>
            <Uebersichtszeile bezeichnung="IBAN" wert={<span className="zahlen">{ibanInGruppen(konto.iban)}</span>} />
            <Uebersichtszeile bezeichnung="Kontoinhaber" wert={konto.kontoinhaber ?? "Sie selbst"} />
          </dl>
        ) : (
          <p className="text-klein text-text/70">
            {ersatzSatz ?? "Noch kein Konto eingetragen. Ohne Konto entsteht keine Abrechnung zum Versenden."}
            {ersatz ? <span className="mt-a1 block zahlen">{ibanInGruppen(ersatz.iban)}</span> : null}
          </p>
        )}
      </Karte>
    </section>
  );
}
