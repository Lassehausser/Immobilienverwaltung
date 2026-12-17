import type { NextConfig } from "next";
import { PHASE_PRODUCTION_BUILD } from "next/constants";

// Schutz-Kopfzeilen auf jeder Antwort. ADR 0396, Issue #699 Punkt 3.
//
// Bis zum 2026-10-18 schickte keine Seite eine mit. Was sie abwehren:
//
// - `X-Content-Type-Options: nosniff`: der Browser nimmt den Typ, den der
//   Server nennt, und deutet eine Datei nicht selbst zu Skript oder Seite um.
// - `X-Frame-Options: DENY` und `frame-ancestors 'none'`: keine fremde Seite
//   bettet diese ein und legt unsichtbare Knoepfe darueber. Beides, weil
//   aeltere Browser nur das erste kennen; `frame-ancestors` steht in der
//   Inhaltsrichtlinie unten.
// - `Referrer-Policy: strict-origin-when-cross-origin`: eine fremde Adresse
//   erfaehrt hoechstens, von welcher Seite der Aufruf kam, nie den Pfad mit
//   seinen Kennungen.
// - `Strict-Transport-Security` nur in Produktion. Ueber http ignoriert der
//   Browser sie ohnehin, und unter `next dev` laeuft http. Liefe der
//   Testserver einmal unter https auf 127.0.0.1, merkte sich der Browser die
//   Adresse als nur-https, auch fuer jedes andere Projekt dort. Zuerst mit
//   einem Tag und ohne Unterdomaenen: eine falsch gesetzte Kopfzeile sperrt so
//   hoechstens einen Tag lang, und welche Unterdomaenen es gibt, steht noch
//   nicht fest (ADR 0299). Verlaengert wird, wenn die Adresse feststeht.
//
// **Die Inhaltsrichtlinie wird durchgesetzt**, seit dem 2026-10-22. Vom
// 2026-10-18 an stand sie nur zur Beobachtung (`Report-Only`), bis die Seiten
// damit durchgegangen waren (ADR 0396, Punkt 6). Am 2026-10-22 an einem
// Produktionsbuild mit dem Nachbau durchgegangen: 34 Seiten ohne einen
// Verstoss, dazu das PDF im Rahmen aus einer blob:-Adresse nachgebaut, ohne
// Verstoss (Befund M1 der Sicherheitspruefung). Eine falsche Richtlinie haelt
// die Anzeige an, und die Konsole des Browsers sagt, welche Regel gegriffen
// hat. Was sie erlaubt, und wofuer:
//
//   script-src  'self' und 'unsafe-inline': Next schreibt seine Startdaten als
//               Skript in die Seite. Unter `next dev` dazu 'unsafe-eval' fuer
//               das Neuladen beim Bearbeiten.
//   style-src   'self' und 'unsafe-inline': Tailwind und Next setzen Stile an
//               Elementen.
//   img-src     dazu data: und blob: (Vorschauen aus dem Browser) und die
//               Ablage von Supabase: die Blaetter kommen als signierte Adresse
//               von dort (lib/server/blatt.ts).
//   frame-src   blob: und die Ablage: das PDF der Abrechnung steht in einem
//               Rahmen aus einer blob:-Adresse (components/abrechnung-an-mieter.tsx).
//   connect-src 'self' und die Ablage; unter `next dev` dazu ws: fuer das
//               Neuladen. Der Browser spricht sonst nur mit diesem Server
//               (ADR 0045).
//   font-src    'self' und data:: next/font legt die Schrift selbst ab.
//   object-src 'none', base-uri 'self', form-action 'self'.

const imTest = process.env.NODE_ENV !== "production";

/** Die Adresse von Supabase, ohne Pfad. Fehlt sie, steht nichts da. */
function supabase(): string {
  try {
    return process.env.NEXT_PUBLIC_SUPABASE_URL ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).origin : "";
  } catch {
    return "";
  }
}

const betriebsart = process.env.NEXT_PUBLIC_API_MODUS ?? (imTest ? "mock" : "http");

// Ohne die Adresse von Supabase fehlt die Ablage in der Richtlinie, und
// durchgesetzt haelt sie dann jedes Blatt und jede Vorschau aus der Ablage
// an. Ein Produktionsbuild, der mit dem Server spricht, bricht deshalb ab,
// statt still ohne Bilder zu laufen. Der Nachbau braucht keine Ablage.
//
// Nur beim Bauen, nicht bei jedem Laden dieser Datei: `npx next typegen` in
// der CI laedt sie ebenfalls, ohne Adresse und mit Absicht, und brach am
// 2026-10-23 daran ab (Lasse an #1332). Die Phase allein unterscheidet die
// beiden nicht: Next ruft die Einstellung auch fuer typegen mit
// `phase-production-build` auf (node_modules/next/dist/cli/next-typegen.js).
// Deshalb zusaetzlich der Befehl: nur `next build`. Ein Kompromiss, der an
// der Kommandozeile haengt; ein Bau ueber einen anderen Befehl als
// `next build` prueft hier nicht.
function wirdGebaut(phase: string, argumente: readonly string[] = process.argv.slice(2)): boolean {
  return phase === PHASE_PRODUCTION_BUILD && argumente.includes("build");
}

function pruefeAblageFuerDenBau(phase: string): void {
  if (!wirdGebaut(phase) || betriebsart === "mock" || supabase() !== "") return;
  throw new Error(
    "NEXT_PUBLIC_SUPABASE_URL fehlt oder ist keine Adresse. Ohne sie haelt die "
      + "Inhaltsrichtlinie die Bilder aus der Ablage an (next.config.ts).",
  );
}

function inhaltsrichtlinie(): string {
  const ablage = supabase();
  const teile: Record<string, string[]> = {
    "default-src": ["'self'"],
    "script-src": ["'self'", "'unsafe-inline'", ...(imTest ? ["'unsafe-eval'"] : [])],
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": ["'self'", "data:", "blob:", ablage],
    "frame-src": ["'self'", "blob:", ablage],
    "connect-src": ["'self'", ablage, ...(imTest ? ["ws:"] : [])],
    "font-src": ["'self'", "data:"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "frame-ancestors": ["'none'"],
  };
  return Object.entries(teile)
    .map(([name, werte]) => [name, ...werte.filter((w) => w !== "")].join(" "))
    .join("; ");
}

const nextConfig: NextConfig = {
  // next dev schreibt sonst bei jedem Start einen Block in AGENTS.md, sobald
  // es einen KI-Assistenten erkennt. Die Regeldatei gehoert niemandem ausser
  // uns. Siehe ADR 0087 und Issue #24.
  agentRules: false,
  // Die Umwandlung der Anzeigefassung (ADR 0138) laeuft auf dem Server mit
  // nativen und WebAssembly-Paketen; gebuendelt braechte Turbopack sie nicht
  // zum Laufen. Sie bleiben in node_modules und werden zur Laufzeit geladen.
  // pdfmake und pdfkit (das PDF der Abrechnung, ADR 0243) lesen ihre Schriften
  // und Farbprofile ueber __dirname; gebuendelt zeigt das auf /ROOT, und das
  // Erzeugen scheitert mit ENOENT. Testlauf vom 2026-10-06, Befund B5.
  serverExternalPackages: ["sharp", "heic-decode", "libheif-js", "@hyzyla/pdfium", "pdfmake", "pdfkit"],
  // Ohne Angabe zur Betriebsart galt bis zum 2026-10-20 auch im
  // Produktionsbuild der Nachbau (app/anbindung/index.ts, `?? "mock"`). Wurde
  // sie beim Bereitstellen vergessen, lagen echte Mieternamen und
  // Kontonummern nur im localStorage, ohne Fehlermeldung. Befund M11 der
  // Sicherheitspruefung. Seitdem setzt der Produktionsbuild ohne Angabe den
  // Server; unter `next dev` bleibt es beim Nachbau. Steht hier, weil die
  // Oberflaeche NODE_ENV nicht lesen darf (ADR 0045, Pruefung 1). Wer im
  // Produktionsbuild den Nachbau will, etwa fuer eine Vorfuehrung, setzt ihn
  // ausdruecklich.
  env: {
    NEXT_PUBLIC_API_MODUS: betriebsart,
  },
  // `next build` prueft die Typen sonst ein zweites Mal. Nur der Pruefen-Lauf
  // setzt die Angabe, unmittelbar nach seinem eigenen Schritt „Typprüfung“
  // mit derselben tsconfig (.github/workflows/pruefe.yml). Der Bau fuer Fly
  // und jeder Bau von Hand pruefen weiter selbst.
  typescript: {
    ignoreBuildErrors: process.env.TYPEN_GEPRUEFT === "ja",
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Content-Security-Policy", value: inhaltsrichtlinie() },
          ...(imTest ? [] : [{ key: "Strict-Transport-Security", value: "max-age=86400" }]),
        ],
      },
    ];
  },
};

// Der Bau fuer Fly setzt `BETRIEB=ja` (Dockerfile). Dort gibt es keinen
// Nachbau, auch nicht ausdruecklich gewaehlt und nicht gemischt: ein Tester,
// dessen Angaben nur im Browser liegen, verliert sie beim Geraetewechsel und
// weiss nicht warum (ADR 0453, Punkt 1; ADR 0439, Punkt 5).
function pruefeBetriebsartFuerDenBetrieb(phase: string): void {
  if (!wirdGebaut(phase) || process.env.BETRIEB !== "ja" || betriebsart === "http") return;
  throw new Error(
    `NEXT_PUBLIC_API_MODUS ist "${betriebsart}". Im Betrieb gilt nur "http" (ADR 0453).`,
  );
}

/** Next ruft die Einstellung mit der Phase auf; geprueft wird nur beim Bauen. */
export default function einstellung(phase: string): NextConfig {
  pruefeAblageFuerDenBau(phase);
  pruefeBetriebsartFuerDenBetrieb(phase);
  return nextConfig;
}
