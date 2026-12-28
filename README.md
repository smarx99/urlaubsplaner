# Urlaubsplaner

Handy-App (PWA) für zwei Personen: Jahreskalender mit Resttagen, Reisen, Packliste, Wunschliste.
Reines HTML/CSS/JavaScript ohne Build-Schritt. Gehostet auf GitHub Pages, Daten in Firebase (Firestore, Anmeldung mit E-Mail und Passwort).

- `js/config.js`: Firebase-Werte. Mit `firebase: null` läuft die App im Testmodus nur auf dem Gerät.
- `js/ferien.js`: Schulferien aller Bundesländer, zusammengefasst, bis Sommer 2030.
- `firestore.rules`: Zugriffsregeln. Die echten E-Mail-Adressen nur in der Firebase-Konsole eintragen, nicht hier.
- `sw.js`: Offline-Betrieb. Bei jeder Änderung `VERSION` erhöhen, sonst behalten die Handys den alten Stand.
