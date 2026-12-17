/* Die Seite, auf der „Später weitermachen“ gedrueckt wurde, wie der Server
   sie merkt (#617, #1150): nur, wenn sie in die Einrichtung fuehrt und nicht
   auf „Später“ selbst. Fuer die Startweiche und die Seite „Später“. */
export function spaeterSeite(stand: { spaeter_weitermachen?: { seite: string } | null }): string | null {
  const seite = stand.spaeter_weitermachen?.seite ?? "";
  return seite.startsWith("/einrichtung/") && seite !== "/einrichtung/spaeter" ? seite : null;
}
