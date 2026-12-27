// src/lib/firebase.js
import { initializeApp, getApps } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyALAc7pEt5kqw1aA3eDw2Ai9CYzguZ7AcU",
  authDomain: "elchalo-muebles.firebaseapp.com",
  projectId: "elchalo-muebles",
  storageBucket: "elchalo-muebles.firebasestorage.app",
  messagingSenderId: "982414650724",
  appId: "1:982414650724:web:ac7030cbd6c8e63f4b9e71"
};

// Evitamos que Next.js inicialice Firebase dos veces al recargar
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];

export const auth = getAuth(app);
export const db = getFirestore(app);
