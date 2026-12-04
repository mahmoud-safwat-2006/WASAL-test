import { getApps, initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getFunctions } from "firebase/functions";
import {
  setPersistence,
  getAuth,
  getReactNativePersistence,
  initializeAuth,
} from "firebase/auth/react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";


const firebaseConfig = {
  apiKey: "AIzaSyAGseZ5DY9HQ3BM58RrPbRJFvxSeF3jf0E",
  authDomain: "wasal-w.firebaseapp.com",
  projectId: "wasal-w",
  storageBucket: "wasal-w.firebasestorage.app",
  messagingSenderId: "880366741333",
  appId: "1:880366741333:web:90f1810629958c0ba8b1dc",
};

export const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
export const auth = initializeAuth(app, {
  persistence: getReactNativePersistence(AsyncStorage),
});

//init database
export const db = getFirestore(app);
export const functions = getFunctions(app, "us-central1");


