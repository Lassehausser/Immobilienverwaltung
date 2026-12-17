"use client";

import { useEffect, useState } from "react";
import { Seitenkopf } from "@/components/seitenkopf";
import { Hinweis } from "@/components/schale";
import { Bereichsliste, type Bereichsgruppe } from "@/components/einstellungen";
import { DARSTELLUNG_TEXT, useDarstellungswahl } from "@/components/darstellung";
import { VollDarstellung, VollDokument, VollEuro, VollPerson, VollZuordnung } from "@/components/icons";
import { ANKER } from "@/components/tour/anker";
import {
  api,
  amServer,
  ApiFehler,
  type Bankverbindung,
  type Einstellungen,
  type Objekt,
  type Profil,
} from "@/app/anbindung";
import { anzahl } from "@/app/anbindung/format";
import { namenWert } from "@/components/bekannte-namen";
import type { BekannterName } from "@/lib/vertrag";

/* ===========================================================================
   Einstellungen: die Liste der Bereiche (ADR 0134).

   Bis zum 2026-09-19 standen hier fuenf Karten untereinander - Ihre Angaben,
   Darstellung, Bankverbindungen, Zuordnung, Abrechnung -, die erste davon ein
   Formular mit zwoelf Feldern, beim Oeffnen sofort ganz da. Der
   Projektinhaber nannte das sehr schlecht und den Massstab: Instagram und
   Apple. Dort ist die Uebersicht eine Liste, jede Zeile fuehrt in ihren
   Bereich, und die Zeile sagt, was dort gerade gilt.

   Drei Gruppen wie bei Apple: die Person, die Anwendung, die Abrechnung.
   Der Wert rechts ist kurz - ein Name, ein Wort, eine Zahl -, damit die
   Zeile eine Zeile bleibt.

   Die Bereiche liegen unter /einstellungen/<bereich>. Ein neuer Bereich ist
   eine neue Zeile hier und eine neue Seite dort, keine sechste Karte.

   Die Seite laedt, was die Zeilen sagen sollen - und jedes Laden darf
   scheitern, ohne die Liste mitzunehmen: eine Zeile ohne Wert ist immer
   noch ein Weg in den Bereich.
   =========================================================================== */

function kontoWert(p: Profil | null): string | null {
  if (!p) return null;
  return p.gesellschaft?.name?.trim() || p.anzeigename;
}

function bankWert(k: Bankverbindung[] | null): string | null {
  if (!k) return null;
  if (k.length === 0) return "Keins";
  return k.length === 1 ? "Ein Konto" : `${anzahl(k.length)} Konten`;
}

/* Die letzten vier Stellen genuegen in der Zeile; "Fehlt", weil ohne Konto
   keine Abrechnung zum Versenden entsteht (ADR 0243). */
function zahlungskontoWert(p: Profil | null): string | null {
  if (!p) return null;
  const iban = p.zahlungskonto?.iban;
  return iban ? `… ${iban.slice(-4)}` : "Fehlt";
}

function zuordnungWert(e: Einstellungen | null): string | null {
  if (!e) return null;
  return e.automatisch_zuordnen ? "Automatisch" : "Von Hand";
}

function abrechnungWert(o: Objekt[] | null): string | null {
  if (!o) return null;
  const erstes = o[0];
  if (!erstes) return null;
  return `ab ${String(erstes.wirtschaftsjahr_beginn_tag).padStart(2, "0")}.${String(erstes.wirtschaftsjahr_beginn_monat).padStart(2, "0")}.`;
}

export default function EinstellungenSeite() {
  const [profil, setProfil] = useState<Profil | null>(null);
  const [konten, setKonten] = useState<Bankverbindung[] | null>(null);
  const [einstellungen, setEinstellungen] = useState<Einstellungen | null>(null);
  const [objekte, setObjekte] = useState<Objekt[] | null>(null);
  const [namen, setNamen] = useState<BekannterName[] | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const darstellung = useDarstellungswahl();

  useEffect(() => {
    let aktiv = true;
    /* Fuenf Antworten, jede fuer eine Zeile. Scheitert eine, bleibt ihre
       Zeile ohne Wert; scheitern die ersten vier, sagt es der Hinweis. Die
       bekannten Namen zaehlen dafuer nicht mit, wie die Zeile im Nachbau
       ohne Liste. */
    Promise.all([
      api().profilLaden().catch(() => null),
      amServer("bankverbindungenAuflisten") ? api().bankverbindungenAuflisten().catch(() => null) : Promise.resolve(null),
      amServer("einstellungenLaden") ? api().einstellungenLaden().catch(() => null) : Promise.resolve(null),
      api().objekteLaden().catch(() => null),
      amServer("bekannteNamenLesen") ? api().bekannteNamenLesen().catch(() => null) : Promise.resolve(null),
    ]).then(([p, k, e, o, n]) => {
      if (!aktiv) return;
      setNamen(n);
      setProfil(p);
      setKonten(k);
      setEinstellungen(e);
      setObjekte(o);
      if (!p && !k && !e && !o) setFehler("Die Einstellungen konnten nicht geladen werden.");
    }).catch((f: unknown) => {
      if (aktiv) setFehler(f instanceof ApiFehler ? f.message : "Die Einstellungen konnten nicht geladen werden.");
    });
    return () => {
      aktiv = false;
    };
  }, []);

  const gruppen: Bereichsgruppe[] = [
    {
      titel: "Persönliche Daten",
      zeilen: [
        { href: "/einstellungen/konto", titel: "Konto", Icon: VollPerson, wert: kontoWert(profil) },
        { href: "/einstellungen/bekannte-namen", titel: "Bekannte Namen", Icon: VollPerson, wert: namenWert(namen) },
      ],
    },
    {
      titel: "Anwendung",
      zeilen: [
        { href: "/einstellungen/darstellung", titel: "Darstellung", Icon: VollDarstellung, wert: DARSTELLUNG_TEXT[darstellung] },
      ],
    },
    {
      titel: "Abrechnung",
      zeilen: [
        { href: "/einstellungen/zahlungskonto", titel: "Konto für Zahlungen", Icon: VollEuro, wert: zahlungskontoWert(profil) },
        /* Beide nur, wenn ihr Aufruf am Server haengt (ADR 0453, #705): ohne
           Route zeigten ihre Seiten nur, dass es sie noch nicht gibt. */
        ...(amServer("bankverbindungenAuflisten")
          ? [{ href: "/einstellungen/bankverbindungen", titel: "Bankverbindungen", Icon: VollEuro, wert: bankWert(konten) }]
          : []),
        ...(amServer("einstellungenLaden")
          ? [{ href: "/einstellungen/zuordnung", titel: "Zuordnung", Icon: VollZuordnung, wert: zuordnungWert(einstellungen) }]
          : []),
        { href: "/einstellungen/abrechnung", titel: "Abrechnung", Icon: VollDokument, wert: abrechnungWert(objekte) },
      ],
    },
  ];

  return (
    <>
      {/* Ohne Unterzeile seit dem 2026-09-18: sie zaehlte die Bereiche auf,
          die darunter stehen. Rueckmeldung des Projektinhabers. */}
      <div data-tour={ANKER.einstellungenKopf}>
        <Seitenkopf titel="Einstellungen" />
      </div>

      <div className="max-w-[560px]">
        {fehler ? (
          /* Ohne Titel: der Satz sagt selbst, was los ist (ADR 0307). */
          <Hinweis art="fehler" className="mt-a5">
            {fehler}
          </Hinweis>
        ) : null}

        <Bereichsliste gruppen={gruppen} className="mt-a5" />
      </div>
    </>
  );
}
