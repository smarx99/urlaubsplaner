// Hier kommen die Werte aus der Firebase-Konsole hinein (Projekteinstellungen > Meine Apps > Web-App).
// Diese Werte sind keine Passwörter. Den Zugriff regeln die Logins und firestore.rules.
// Solange firebase = null ist, läuft die App im Testmodus und speichert nur auf dem eigenen Gerät.
export const config = {
  firebase: {
    apiKey: 'AIzaSyD7xceR-pqFRK8EeFIr8UKjQfyLkt0s2Fs',
    authDomain: 'urlaubsplaner-e4e5e.firebaseapp.com',
    projectId: 'urlaubsplaner-e4e5e',
    storageBucket: 'urlaubsplaner-e4e5e.firebasestorage.app',
    messagingSenderId: '734542665547',
    appId: '1:734542665547:web:5b0e54b57ba91a29763ace',
  },
  beispiele: false,
};
