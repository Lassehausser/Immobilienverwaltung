"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Bereichsseite } from "@/components/einstellungen";
import { Karte, Hinweis, Ueberschrift } from "@/components/schale";
import { Statusmarke, type Statusart } from "@/components/status";
import { Knopf } from "@/components/knopf";
import { IconPlus } from "@/components/icons";
import { amServer, api, ApiFehler, type Bankverbindung } from "@/app/anbindung";
import { datum, istHeute, uhrzeit } from "@/app/anbindung/format";

/* ===========================================================================
   Einstellungen > Bankverbindungen (ADR 0134), nach dem Spezimen: die Liste
   der Konten mit Status und letztem Abruf. Die Konten kommen aus dem Mock;
   "Bankkonto verbinden" ist gesperrt, weil die Bankanbindung im Backend
   fehlt. Der Satz zum Lesezugriff steht hinter dem Info-Knopf, weil er von
   den Konten handelt und eine Erklaerung ist, keine Lage.
   =========================================================================== */

const bankStatus: Record<Bankverbindung["status"], { art: Statusart; text: string }> = {
  verbunden: { art: "erfolg", text: "verbunden" },
  zustimmung_erneuern: { art: "pruefen", text: "Zustimmung erneuern" },
  getrennt: { art: "fehler", text: "getrennt" },
};

function abrufText(k: Bankverbindung): string {
  if (k.zustimmung_bis && k.status === "zustimmung_erneuern") {
    return `Zustimmung läuft am ${datum(k.zustimmung_bis)} ab`;
  }
  if (!k.zuletzt_abgerufen) return "Noch nicht abgerufen";
  return istHeute(k.zuletzt_abgerufen)
    ? `Zuletzt abgerufen heute, ${uhrzeit(k.zuletzt_abgerufen)} Uhr`
    : `Zuletzt abgerufen am ${datum(k.zuletzt_abgerufen)}, ${uhrzeit(k.zuletzt_abgerufen)} Uhr`;
}

export default function BankverbindungenSeite() {
  const [konten, setKonten] = useState<Bankverbindung[] | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  /* Ohne Route am Server kaemen die Konten aus dem Nachbau: Beispielkonten,
     die wie echte aussehen, oder bei echter Anmeldung die Absage "Bitte
     zuerst ein Konto anlegen". Beides ist falsch. Seit dem 2026-10-05
     (Gesamtpruefung, Issue #705) fragt die Seite deshalb nur, wenn der Server
     antwortet, und sagt sonst, dass es die Anbindung noch nicht gibt. */
  const router = useRouter();
  const gebaut = amServer("bankverbindungenAuflisten");

  /* Ohne Route am Server gibt es die Seite nicht (ADR 0453, #705): kein
     Verweis fuehrt mehr her, und wer die Adresse direkt aufruft, landet in
     den Einstellungen. Bis zum 2026-11-02 sagte sie hier, dass es sie noch
     nicht gibt. */
  useEffect(() => {
    if (!gebaut) router.replace("/einstellungen");
  }, [gebaut, router]);

  useEffect(() => {
    if (!gebaut) return;
    let aktiv = true;
    api()
      .bankverbindungenAuflisten()
      .then((k) => {
        if (aktiv) setKonten(k);
      })
      .catch((e: unknown) => {
        if (aktiv) setFehler(e instanceof ApiFehler ? e.message : "Die Bankverbindungen konnten nicht geladen werden.");
      });
    return () => {
      aktiv = false;
    };
  }, [gebaut]);

  if (!gebaut) return null;

  return (
    <Bereichsseite titel="Bankverbindungen">
      {fehler ? (
        /* Ohne Titel: der Satz sagt selbst, was los ist (ADR 0307). */
        <Hinweis art="fehler" className="mb-a4">
          {fehler}
        </Hinweis>
      ) : null}

      <Ueberschrift
        titel="Verbundene Konten"
        rang={3}
        info={
          "Geplant ist ein reiner Lesezugriff über einen lizenzierten "
          + "Open-Banking-Anbieter. Zahlungen lassen sich darüber nicht auslösen."
        }
      />
      <Karte className="mt-a3">
        {gebaut && konten === null && !fehler ? (
          <p className="text-klein text-text/60">Konten werden geladen …</p>
        ) : null}
        {konten ? (
          <ul className="divide-y divide-beige-32">
            {konten.map((k) => {
              const s = bankStatus[k.status];
              return (
                <li key={k.id} className="flex items-start justify-between gap-a3 py-a3">
                  <div className="min-w-0">
                    <p className="zahlen">
                      {k.bezeichnung}, {k.iban_maskiert}
                    </p>
                    <p className="mt-a1 text-klein text-text/60">{abrufText(k)}</p>
                  </div>
                  <Statusmarke art={s.art} className="shrink-0 mt-[3px]">
                    {s.text}
                  </Statusmarke>
                </li>
              );
            })}
            {konten.length === 0 ? (
              <li className="py-a3 text-klein text-text/60">Noch kein Bankkonto verbunden.</li>
            ) : null}
          </ul>
        ) : null}
        <Knopf art="sekundaer" disabled className="mt-a3 w-full">
          <IconPlus />
          Bankkonto verbinden
        </Knopf>
      </Karte>
    </Bereichsseite>
  );
}
