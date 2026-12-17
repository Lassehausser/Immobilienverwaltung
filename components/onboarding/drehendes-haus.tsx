"use client";

/* ===========================================================================
   Das Haus zum Abschluss der Einrichtung.

   Reines CSS-3D: Waende, Satteldach, Giebel, Schornstein, Boden. Keine
   Bibliothek, kein Canvas, kein WebGL - `transform-style: preserve-3d` und
   `perspective` reichen, und eine neue Abhaengigkeit waere fuer ein
   Schmuckstueck ein hoher Preis (ADR 0005).

   **Es ist Schmuck und sagt nichts.** `aria-hidden`, kein Text, keine Farbe,
   die etwas bedeutet. Was der Bildschirm mitteilt, steht daneben in Worten.

   **Die dritte Fassung, seit dem 2026-09-24.** Rueckmeldung des
   Projektinhabers zur zweiten: das Haus stand beim Oeffnen verzerrt und
   still, und die Bewegung sah schlecht aus. Drei Ursachen, drei
   Aenderungen:

   1. **Verzerrt beim Oeffnen.** Der Aufbau blendete das Haus selbst ueber
      `opacity` ein. `opacity` unter 1 an einem Element mit
      `preserve-3d` zwingt den Browser, es flach zu zeichnen - waehrend der
      ersten halben Sekunde war das Haus ein Scherenschnitt. Jetzt blendet die
      Buehne ein, die selbst nicht dreidimensional ist; das Haus bleibt
      raeumlich vom ersten Bild an.
   2. **Still.** Die Drehung begann erst nach dem Aufbau und brauchte 24
      Sekunden fuer eine Runde - auf den ersten Blick stand das Haus. Jetzt
      dreht es vom ersten Bild an, eine Runde in 18 Sekunden.
   3. **Unecht.** Jede Flaeche hatte eine feste Helligkeit, auch wenn sie sich
      vom Licht wegdrehte. Jetzt wandert das Licht mit: jede Wand wird hell,
      wenn sie nach vorn links zeigt, und dunkel, wenn sie sich abwendet
      (`haus-licht` in globals.css, je Flaeche um ihre Lage versetzt). Dazu
      schaut der Betrachter leicht von oben, damit das Dach zu sehen ist, das
      Haus ist breiter als tief.
   4. **Ohne Schatten.** Rueckmeldung am selben Tag: „die Schatten sind das,
      was es realistisch macht". Jetzt: ein dunkles Band unter der Traufe
      auf jeder Wand, Schatten unter den Dachkanten am Giebel, Laibungen an
      Tuer und Fenstern, ein Kontaktschatten unter dem Haus und ein weicher
      Schlagschatten nach hinten rechts, der stillsteht, weil das Licht
      stillsteht. Damit man ihn auf dem dunklen Grund sieht, liegt darunter
      ein heller Boden.

   **Wer Bewegung abgestellt hat, bekommt das fertige Bild**: leicht gedreht,
   mit fester Helligkeit je Flaeche. → ADR 0175
   =========================================================================== */

/* Dauer einer Runde. Steht hier und in globals.css (`--haus-runde`); das
   Licht muss genau im Takt der Drehung wandern. */
const RUNDE_S = 18;

export function DrehendesHaus({ groesse = 200 }: { groesse?: number }) {
  /* Auf drei Stellen gerundet: ohne das schreiben Server und Browser dieselbe
     Zahl verschieden lang, und React meldet einen Hydration-Mismatch. */
  const r = (n: number) => Math.round(n * 1000) / 1000;

  /* Alle Masse aus einer Zahl. Breiter als tief und flacher als breit - so
     liest es sich als Einfamilienhaus und nicht als Turm. */
  const breite = r(groesse * 0.58);
  const tiefe = r(groesse * 0.4);
  const hoehe = r(groesse * 0.3);
  const first = r(groesse * 0.2);
  const ueberstand = r(groesse * 0.05);

  /* Das Dach laeuft ueber die Wand hinaus weiter, in derselben Neigung: vom
     First bis zur Traufe `lauf` waagerecht und `fall` senkrecht. */
  const lauf = tiefe / 2 + ueberstand;
  const fall = first * (lauf / (tiefe / 2));
  const dachLaenge = r(Math.sqrt(lauf ** 2 + fall ** 2));
  const neigung = r((Math.atan2(lauf, fall) * 180) / Math.PI);

  /* Die Helligkeit einer Flaeche wandert mit ihrer Lage: eine Flaeche, die
     um `grad` gedreht steht, ist dieselbe Kurve, nur um `grad` frueher. */
  const lichtVersatz = (grad: number) => `${r(-(((grad % 360) + 360) % 360) / 360 * RUNDE_S)}s`;

  const flaeche = (
    stil: React.CSSProperties,
    grad: number,
    ruhe: number,
  ): React.CSSProperties =>
    ({
      ...stil,
      ["--licht"]: String(ruhe),
      animationDelay: lichtVersatz(grad),
    }) as React.CSSProperties;

  const wand = (grad: number, breiteWand: number, abstand: number) => ({
    width: breiteWand,
    height: hoehe,
    transform: `translate(-50%, -50%) rotateY(${grad}deg) translateZ(${r(abstand)}px)`,
  });

  const dach = (richtung: 1 | -1) => ({
    width: r(breite + 2 * ueberstand),
    height: dachLaenge,
    transform:
      `translateX(-50%) translateY(${r(-(hoehe / 2 + first))}px) `
      + (richtung === 1 ? "" : "rotateY(180deg) ")
      + `rotateX(${neigung}deg)`,
  });

  const giebel = (grad: number) => ({
    width: tiefe,
    height: first,
    transform:
      `translateX(-50%) translateY(-100%) translateY(${r(-hoehe / 2)}px) `
      + `rotateY(${grad}deg) translateZ(${r(breite / 2)}px)`,
  });

  /* Der Schornstein sitzt auf der hinteren Dachflaeche, aus der Mitte
     gerueckt: Symmetrie liest sich als Zeichnung. */
  const kaminB = r(groesse * 0.075);
  const kaminH = r(groesse * 0.2);
  const kaminX = r(breite * 0.24);
  const kaminZ = r(-tiefe * 0.16);
  const kaminY = r(-(hoehe / 2 + first * 0.62 + kaminH / 2));
  const kamin = (grad: number) => ({
    width: kaminB,
    height: kaminH,
    transform:
      `translate(-50%, -50%) translate3d(${kaminX}px, ${kaminY}px, ${kaminZ}px) `
      + `rotateY(${grad}deg) translateZ(${r(kaminB / 2)}px)`,
  });

  const fenster = (stil: React.CSSProperties, schluessel: string, klein = false) => (
    <span key={schluessel} className={"haus3d-fenster" + (klein ? " haus3d-fenster-klein" : "")} style={stil}>
      <span className="haus3d-glas" />
      {klein ? null : <span className="haus3d-bank" />}
    </span>
  );

  return (
    <div
      aria-hidden="true"
      className="haus3d-buehne"
      style={{ width: groesse, height: groesse, ["--haus-groesse"]: `${groesse}px` } as React.CSSProperties}
    >
      <div className="haus3d-kamera">
        {/* Boden und Schlagschatten stehen still: das Licht kommt immer von
            vorn links, also faellt der Schatten immer nach hinten rechts,
            gleich wie das Haus gerade steht. */}
        <div className="haus3d-boden" style={{ transform: `translate(-50%, -50%) translateY(${r(hoehe / 2 + 0.5)}px) rotateX(90deg)` }} />
        <div
          className="haus3d-schlagschatten"
          style={{
            width: r(breite * 1.5),
            height: r(breite * 0.9),
            transform:
              `translate(-50%, -50%) translateY(${r(hoehe / 2)}px) rotateX(90deg) `
              + `translate(${r(breite * 0.32)}px, ${r(-breite * 0.26)}px) rotate(24deg)`,
          }}
        />
        <div className="haus3d haus3d-bewegt">
          {/* Der Kontaktschatten direkt unter dem Haus dreht sich mit: er ist
              die Grundflaeche, auf der das Haus steht. */}
          <div
            className="haus3d-schatten"
            style={{
              width: r(breite * 1.12),
              height: r(tiefe * 1.2),
              transform: `translate(-50%, -50%) translateY(${r(hoehe / 2 - 0.5)}px) rotateX(90deg)`,
            }}
          />

          {/* Vorn: Tuer in der Mitte, zwei Fenster. */}
          <div className="haus3d-flaeche haus3d-wand" style={flaeche(wand(0, breite, tiefe / 2), 0, 1)}>
            <span className="haus3d-tuer">
              <span className="haus3d-tuerblatt" />
              <span className="haus3d-klinke" />
            </span>
            {fenster({ left: "11%", top: "22%" }, "v1")}
            {fenster({ right: "11%", top: "22%" }, "v2")}
          </div>
          <div className="haus3d-flaeche haus3d-wand" style={flaeche(wand(90, tiefe, breite / 2), 90, 0.72)}>
            {fenster({ left: "50%", top: "24%", transform: "translateX(-50%)" }, "r1")}
          </div>
          <div className="haus3d-flaeche haus3d-wand" style={flaeche(wand(180, breite, tiefe / 2), 180, 0.55)}>
            {fenster({ left: "14%", top: "22%" }, "h1")}
            {fenster({ left: "50%", top: "22%", transform: "translateX(-50%)" }, "h2")}
            {fenster({ right: "14%", top: "22%" }, "h3")}
          </div>
          <div className="haus3d-flaeche haus3d-wand" style={flaeche(wand(270, tiefe, breite / 2), 270, 0.86)}>
            {fenster({ left: "50%", top: "24%", transform: "translateX(-50%)" }, "l1")}
          </div>

          {/* Die Giebel mit einem kleinen Fenster unterm Dach. */}
          <div className="haus3d-flaeche haus3d-giebel" style={flaeche(giebel(90), 90, 0.72)}>
            {fenster({ left: "50%", bottom: "16%", transform: "translateX(-50%)" }, "g1", true)}
          </div>
          <div className="haus3d-flaeche haus3d-giebel" style={flaeche(giebel(270), 270, 0.86)}>
            {fenster({ left: "50%", bottom: "16%", transform: "translateX(-50%)" }, "g2", true)}
          </div>

          {/* Das Dach: zwei Flaechen, am First aufgehaengt. Die hintere ist
              die vordere, halb herumgedreht - so zeigt ihre Traufe nach
              hinten und ihr Muster laeuft richtig. */}
          <div className="haus3d-flaeche haus3d-dach" style={flaeche(dach(1), 0, 1)} />
          <div className="haus3d-flaeche haus3d-dach" style={flaeche(dach(-1), 180, 0.6)} />

          <div className="haus3d-flaeche haus3d-kamin" style={flaeche(kamin(0), 0, 1)} />
          <div className="haus3d-flaeche haus3d-kamin" style={flaeche(kamin(90), 90, 0.72)} />
          <div className="haus3d-flaeche haus3d-kamin" style={flaeche(kamin(180), 180, 0.55)} />
          <div className="haus3d-flaeche haus3d-kamin" style={flaeche(kamin(270), 270, 0.86)} />
          <div
            className="haus3d-kaminkopf"
            style={{
              width: r(kaminB * 1.3),
              height: r(kaminB * 1.3),
              transform:
                `translate(-50%, -50%) translate3d(${kaminX}px, ${r(kaminY - kaminH / 2)}px, ${kaminZ}px) rotateX(90deg)`,
            }}
          />
        </div>
      </div>
    </div>
  );
}
