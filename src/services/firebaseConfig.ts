import AsyncStorage from '@react-native-async-storage/async-storage';
import { initializeApp } from 'firebase/app';
import { Auth, getAuth } from 'firebase/auth';
import {
  getReactNativePersistence,
  initializeAuth,
} from 'firebase/auth/react-native';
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

let authInstance: Auth;
try {
  authInstance = initializeAuth(app, {
    persistence: getReactNativePersistence(AsyncStorage),
  });
} catch {
  authInstance = getAuth(app);
}

export const auth = authInstance;
export const db = initializeFirestore(app, {
  experimentalForceLongPolling: true,
});
