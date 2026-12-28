// Anbindung an Firebase: Anmeldung, Abgleich zwischen den Handys und Offline-Speicher.
import { zustand, SAMMLUNGEN, WEG } from './speicher.js';

export async function verbinde(cfg, { melde, angemeldet, abgemeldet, fehler, bereit }) {
  const [{ initializeApp }, A, F] = await Promise.all([
    import('../firebase/firebase-app.js'), import('../firebase/firebase-auth.js'), import('../firebase/firebase-firestore.js'),
  ]);
  const app = initializeApp(cfg);
  const auth = A.getAuth(app);
  const db = F.initializeFirestore(app, { localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }) });
  if (cfg.emulator) {
    A.connectAuthEmulator(auth, `http://${cfg.emulator}:9099`, { disableWarnings: true });
    F.connectFirestoreEmulator(db, cfg.emulator, 8080);
  }

  const verschachtelt = werte => {
    const o = {};
    for (const p in werte) {
      const k = p.split('/'), letzter = k.pop();
      let x = o;
      for (const y of k) x = x[y] ??= {};
      x[letzter] = werte[p] === WEG ? F.deleteField() : werte[p];
    }
    return o;
  };

  let stopp = [];
  A.onAuthStateChanged(auth, nutzer => {
    stopp.forEach(f => f());
    stopp = [];
    for (const s of SAMMLUNGEN) zustand[s] = {};
    if (!nutzer) return abgemeldet();
    angemeldet();
    const vomServer = new Set();
    stopp = SAMMLUNGEN.map(s => F.onSnapshot(F.collection(db, s), { includeMetadataChanges: true }, snap => {
      zustand[s] = Object.fromEntries(snap.docs.map(d => [d.id, d.data()]));
      if (!snap.metadata.fromCache && !vomServer.has(s)) {
        vomServer.add(s);
        if (vomServer.size === SAMMLUNGEN.length) bereit();
      }
      melde();
    }, fehler));
  });

  return {
    // Ohne Netz bleiben Änderungen in der Warteschlange, deshalb wird nicht auf die Antwort gewartet.
    schreibe(s, id, w) { F.setDoc(F.doc(db, s, id), verschachtelt(w), { merge: true }).catch(fehler); },
    entferne(s, id) { F.deleteDoc(F.doc(db, s, id)).catch(fehler); },
    anmelden: (mail, pw) => A.signInWithEmailAndPassword(auth, mail, pw),
    passwortVergessen: mail => A.sendPasswordResetEmail(auth, mail),
    abmelden: () => A.signOut(auth),
  };
}
