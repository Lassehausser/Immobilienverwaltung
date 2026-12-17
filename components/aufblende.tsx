"use client";

import { useEffect, useState } from "react";

/* Nach der Tour geht der Bildschirm ins Schwarz, und die Zentrale blendet aus
   dem Schwarz auf (Nico, 2026-10-16: "einmal den Bildschirm schwarz und dann
   wieder hell, damit der Übergang smoother ist"). Die Tour merkt sich das in
   der Sitzung, bevor sie wechselt; der Rahmen der Anwendung liest es einmal
   und vergisst es wieder. Ohne Merker erscheint nichts. */
const MERKER = "aufblende";

export function merkeAufblende() {
  try {
    window.sessionStorage.setItem(MERKER, "1");
  } catch {
    /* Ohne Speicher kommt die Zentrale eben ohne Aufblende. */
  }
}

function gemerkt() {
  if (typeof window === "undefined") return false;
  try {
    return window.sessionStorage.getItem(MERKER) === "1";
  } catch {
    return false;
  }
}

export function Aufblende() {
  const [an] = useState(gemerkt);

  useEffect(() => {
    try {
      window.sessionStorage.removeItem(MERKER);
    } catch {
      /* nichts zu vergessen */
    }
  }, []);

  if (!an) return null;
  return <div aria-hidden="true" className="zentrale-aufblende pointer-events-none fixed inset-0 z-[70] bg-black" />;
}
