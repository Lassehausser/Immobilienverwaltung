// Die Teile von pdfmake 0.3, die `lib/server/pdf.ts` benutzt. pdfmake bringt
// keine eigenen Typen mit, und `@types/pdfmake` waere eine weitere
// Abhaengigkeit (Regel 7) fuer vier Methoden und ein Feld. ADR 0244.

declare module 'pdfmake' {
  type Schriftschnitte = { normal: string; bold: string; italics: string; bolditalics: string };
  const pdfmake: {
    setFonts(schriften: Record<string, Schriftschnitte>): void;
    setUrlAccessPolicy(erlaubt: (url: string) => boolean): void;
    setLocalAccessPolicy(erlaubt: (pfad: string) => boolean): void;
    createPdf(beschreibung: object): { getBuffer(): Promise<Buffer> };
    virtualfs: { writeFileSync(name: string, inhalt: Buffer): void; existsSync(name: string): boolean };
  };
  export = pdfmake;
}
