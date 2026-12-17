import Link from "next/link";

/* Platzhalter. Der Text ist noch nicht geschrieben und muss vor dem ersten
   echten Nutzer juristisch geprueft sein. */
export default function Seite() {
  return (
    <main className="min-h-dvh px-a4 py-a6 tablet:px-a6 tablet:py-a7">
      <div className="mx-auto w-full max-w-[680px] auftritt">
        <h1>Allgemeine Geschäftsbedingungen</h1>
        <p className="mt-a3 text-text/70 lesetext">
          Dieser Text steht noch aus.
        </p>
        <p className="mt-a5 text-klein">
          <Link
            href="/einrichtung/konto"
            className="underline-offset-4 no-underline hover:underline"
          >
            Zurück zur Einrichtung
          </Link>
        </p>
      </div>
    </main>
  );
}
