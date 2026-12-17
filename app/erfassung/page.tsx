import './erfassung.css';
import Erfassung from '../erfassung';

export default function Erfassungsseite() {
  /* Auch die alte Erfassungsmaske tritt auf. Sie folgt sonst nicht dem
     Designsystem und haengt an ihrer eigenen erfassung.css - der Auftritt ist
     die eine Bewegung, die sie mit dem Rest teilt. → ADR 0116 */
  return (
    <main className="auftritt">
      <h1>Nebenkostenabrechnung, Erfassung</h1>
      <Erfassung />
    </main>
  );
}
