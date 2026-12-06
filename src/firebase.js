import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyBP9vc50_RVLjzgIMD2BnZSKSZbOtQr0gc",
  authDomain: "movval-45429.firebaseapp.com",
  projectId: "movval-45429",
  storageBucket: "movval-45429.firebasestorage.app",
  messagingSenderId: "110834739620",
  appId: "1:110834739620:web:88d1d1eef989ce1426f931"
};

const app = getApps().length
  ? getApp()
  : initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
export default app;
