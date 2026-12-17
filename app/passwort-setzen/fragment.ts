/* Neben der Seite und nicht in ihr: eine Seite darf in Next ausser dem
   Standardexport nur festgelegte Namen exportieren (#699). */

/** Das Token aus dem Fragment des Links, oder null. Rein, fuer den Test. */
export function tokenAusFragment(fragment: string): string | null {
  const teile = new URLSearchParams(fragment.replace(/^#/, ""));
  if (teile.has("error") || teile.has("error_code")) return null;
  const token = teile.get("access_token");
  return token ? token : null;
}
