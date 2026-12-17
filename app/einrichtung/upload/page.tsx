import { redirect } from "next/navigation";

/* Hier stand bis zum 2026-09-20 die Frage "hochladen oder selbst eintragen?"
   als eigene Seite. Sie ist in die erste Upload-Seite gewandert: dort steht
   die Ablageflaeche, und daneben der Ausweg "Nein, ich gebe die Daten selbst
   ein". Eine Seite, die nur fragt, was die naechste ohnehin anbietet, ist ein
   Klick ohne Inhalt - dieselbe Ueberlegung, die den Upload aus der
   Fortschrittsleiste genommen hat. → ADR 0139

   Die Adresse bleibt und leitet weiter, statt zu verschwinden: das Profil
   schickt hierher ("Weiter zu den Unterlagen"), der Server nennt sie als
   naechsten Schritt (lib/server/profil.ts), und wer sie sich gemerkt hat,
   soll nicht ins Leere laufen. */
export default function UploadStart() {
  redirect("/einrichtung/upload/mietvertraege");
}
