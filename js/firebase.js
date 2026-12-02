import { initializeApp } from
    "https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js";

import {
    getAuth,
    setPersistence,
    browserLocalPersistence,
    browserSessionPersistence
} from
    "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";

import { getFirestore } from
    "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyCtYZigz_rjabFcnp_S-kt_spAtsBM5lRM",
  authDomain: "musicweb-da64b.firebaseapp.com",
  projectId: "musicweb-da64b",
  storageBucket: "musicweb-da64b.firebasestorage.app",
  messagingSenderId: "325823948085",
  appId: "1:325823948085:web:6b895b683142bb8577187c",
  measurementId: "G-NMQRJVZYTT"
};

const app = initializeApp(firebaseConfig);

const auth = getAuth(app);
const db = getFirestore(app);

export {
    app,
    auth,
    db,
    setPersistence,
    browserLocalPersistence,
    browserSessionPersistence
};
