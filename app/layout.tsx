import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { DARSTELLUNG_SKRIPT } from "@/components/darstellung-skript";
import { Sitzungsdialog } from "@/components/sitzungsdialog";
import { Mitteilungen } from "@/components/mitteilung";
import { Feedback } from "@/components/feedback";
import { Klickspur } from "@/components/klickspur";
import "./globals.css";

/* **Eine Schrift fuer alles.**

   Bis hierhin standen hier zwei: Montserrat fuer Ueberschriften, Inter fuer
   den Rest. Montserrat ist eine geometrische Grotesk mit runden, weit
   gebauten Formen - in Versalien gesetzt, wie es die Ueberschriften taten,
   liest sie sich als Mode- oder Immobilien-Prospekt. Genau der Ton, den das
   Produkt nicht mehr haben soll.

   Inter traegt jetzt beides. Sie ist fuer Bildschirm gezeichnet, hat enge
   Laufweiten bei grossen Graden und echte Tabellenziffern - und eine
   Anwendung, in der Betraege in Spalten fluchten muessen, braucht genau
   das. Es ist auch die Schrift der Vorbilder, die der Projektinhaber am
   2026-09-21 gezeigt hat.

   Nebeneffekt: eine Schriftdatei weniger im Netz, also ein Ladeschritt
   weniger bis zum ersten Bild.

   Beide Variablen bleiben bestehen und zeigen auf dieselbe Schrift. So
   muss keine Regel in globals.css umgeschrieben werden, die heute
   `--schrift-ueberschrift` nennt, und ein spaeterer Wechsel zurueck zu
   zwei Schriften hat seine Stelle schon. */
/* `viewportFit: "cover"`: erst damit nennt `env(safe-area-inset-*)` am iPhone
   die Hoehe der Home-Leiste und die Kamera im Querformat, und die Leiste
   unten am Handy steht darueber statt darunter (ADR 0468). Zoomen bleibt
   erlaubt. */
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

const schrift = Inter({
  subsets: ["latin"],
  variable: "--schrift-text",
  display: "swap",
});

const ueberschrift = Inter({
  subsets: ["latin"],
  variable: "--schrift-ueberschrift",
  display: "swap",
});

const text = schrift;

export const metadata: Metadata = {
  title: "Tectum",
  description: "Hausverwaltung für private Vermieter.",
};

export default function Rahmen({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    /* suppressHydrationWarning, weil das Skript unten `data-darstellung` an
       <html> setzt, bevor React uebernimmt - ein Attribut, das der Server
       nicht kennt und das React sonst als Widerspruch meldet. Es gilt nur
       fuer dieses eine Element, nicht fuer den Baum darunter. */
    <html lang="de" className={`${ueberschrift.variable} ${text.variable}`} suppressHydrationWarning>
      <head>
        {/* Die Darstellung vor dem ersten Bild (ADR 0133): hell oder dunkel,
            nach Geraet oder nach der Wahl unter Einstellungen. Inline, weil
            ein Skript im React-Baum erst nach dem ersten Bild liefe. */}
        <script dangerouslySetInnerHTML={{ __html: DARSTELLUNG_SKRIPT }} />
      </head>
      <body>
        {children}
        {/* Faellt die Sitzung mitten in der Arbeit, fragt dieser Dialog nach
            dem Passwort - an Ort und Stelle, mit allen Eingaben dahinter.
            Er zeigt sich nur, wenn die stille Erneuerung nicht mehr greift.
            Issue #216. */}
        <Sitzungsdialog />
        {/* Erledigtes meldet sich oben rechts, in Anwendung und Einrichtung
            (ADR 0388). */}
        <Mitteilungen />
        {/* Unten rechts auf jeder Seite mit Anmeldung (ADR 0442, #1429). */}
        <Feedback />
        {/* Haelt fest, was im System geschieht, und zeigt nichts (ADR 0441,
            #1428). */}
        <Klickspur />
      </body>
    </html>
  );
}
