/* ===========================================================================
   Die uebernommene Rechnung fliegt zur Mitteilung oben rechts (ADR 0505,
   #1724, Notiz 17).

   Die Karte selbst ist in diesem Augenblick schon durch die naechste
   ersetzt. Es fliegt deshalb ein Abbild: eine Kopie an derselben Stelle,
   fest ueber der Seite, die in 220 ms nach oben rechts schrumpft und dabei
   ausblendet (`.fliegt-zur-mitteilung` in app/globals.css). Danach ist sie
   weg. Sie nimmt keinen Fokus und keinen Klick und wird nicht vorgelesen.

   Bei reduzierter Bewegung fliegt nichts; die Mitteilung steht trotzdem da
   (ADR 0505, Punkt 4).
   =========================================================================== */

/** Der Abstand der Mitteilung vom Rand des Fensters (`p-a4` in components/mitteilung.tsx). */
const RAND_PX = 24;

export function fliegeZurMitteilung(karte: Element | null): void {
  if (!karte || typeof window === "undefined") return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const r = karte.getBoundingClientRect();
  if (r.width === 0 || r.height === 0) return;
  /* Es fliegt, was zu sehen ist: eine lange Karte reicht oft weit ueber
     den oberen Rand hinaus. Die Huelle liegt ueber dem sichtbaren Teil, die
     Kopie darin um denselben Weg versetzt. */
  const oben = Math.max(r.top, 0);
  const hoehe = Math.min(r.bottom, window.innerHeight) - oben;
  if (hoehe <= 0) return;
  const kopie = karte.cloneNode(true) as HTMLElement;
  kopie.removeAttribute("id");
  kopie.querySelectorAll("[id]").forEach((el) => el.removeAttribute("id"));
  Object.assign(kopie.style, { position: "absolute", left: "0", top: `${r.top - oben}px`, width: `${r.width}px`, margin: "0" });
  const abbild = document.createElement("div");
  abbild.setAttribute("aria-hidden", "true");
  abbild.inert = true;
  abbild.appendChild(kopie);
  Object.assign(abbild.style, {
    position: "fixed",
    left: `${r.left}px`,
    top: `${oben}px`,
    width: `${r.width}px`,
    height: `${hoehe}px`,
    overflow: "hidden",
    pointerEvents: "none",
    zIndex: "var(--ebene-schwebend)",
  });
  /* Die rechte obere Ecke des Sichtbaren geht in die rechte obere Ecke der
     Mitteilung. */
  abbild.style.setProperty("--flug-x", `${window.innerWidth - RAND_PX - r.right}px`);
  abbild.style.setProperty("--flug-y", `${RAND_PX - oben}px`);
  abbild.classList.add("fliegt-zur-mitteilung");
  document.body.appendChild(abbild);
  const weg = () => abbild.remove();
  abbild.addEventListener("animationend", weg, { once: true });
  /* Falls das Ende der Bewegung nicht gemeldet wird (Tab im Hintergrund). */
  window.setTimeout(weg, 1000);
}
