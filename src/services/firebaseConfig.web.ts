import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { initializeFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: "AIzaSyDIRLGlqawv6cSZROw2WTpFP6hWDDixCk8",
  authDomain: "controlfin-14dfb.firebaseapp.com",
  projectId: "controlfin-14dfb",
  storageBucket: "controlfin-14dfb.firebasestorage.app",
  messagingSenderId: "192295271683",
  appId: "1:192295271683:web:f32a50782ae4f2d5eefd36",
  measurementId: "G-C07WRLMDR9"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = initializeFirestore(app, {
  experimentalForceLongPolling: true,
});
