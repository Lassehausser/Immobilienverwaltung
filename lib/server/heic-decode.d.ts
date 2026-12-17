// heic-decode bringt keine Typen mit. Nur, was lib/server/anzeige.ts braucht:
// eine Datei, ein Bild als RGBA-Bildpunkte, und seit ADR 0298 die Abmessungen
// vor dem Auspacken.
declare module 'heic-decode' {
  type Dekodiert = {
    width: number;
    height: number;
    /** RGBA, vier Bytes je Bildpunkt, zeilenweise. */
    data: Uint8ClampedArray;
  };
  /**
   * Jedes Bild der Datei, noch nicht ausgepackt: die Abmessungen stehen fest,
   * die Bildpunkte entstehen erst mit `decode()`. Danach `dispose()`.
   */
  type Bildkopf = { width: number; height: number; decode(): Promise<Dekodiert> };
  type Bildkoepfe = Bildkopf[] & { dispose(): void };
  function decode(eingabe: { buffer: Uint8Array | ArrayBuffer }): Promise<Dekodiert>;
  namespace decode {
    function all(eingabe: { buffer: Uint8Array | ArrayBuffer }): Promise<Bildkoepfe>;
  }
  export = decode;
}
