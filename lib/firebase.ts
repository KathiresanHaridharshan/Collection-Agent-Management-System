import { initializeApp, getApps, getApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: 'AIzaSyBW74oKWBrHHIWtFcBgVTYjAp6R_ytsu_s',
  authDomain: 'cams-339c6.firebaseapp.com',
  projectId: 'cams-339c6',
  storageBucket: 'cams-339c6.firebasestorage.app',
  messagingSenderId: '366362168543',
  appId: '1:366362168543:web:0cadb2a041b76e3b9f2d6a',
  measurementId: 'G-WWB44SJ5NL'
};

const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
const db = getFirestore(app);

export { app, db };
