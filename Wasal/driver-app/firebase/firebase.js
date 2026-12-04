import { getApps, initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import {
  getReactNativePersistence,
  initializeAuth,
} from "firebase/auth/react-native";
import { getFunctions } from "firebase/functions";
import AsyncStorage from "@react-native-async-storage/async-storage";

// TODO: Replace the following with your app's Firebase project configuration
// See: https://support.google.com/firebase/answer/7015592
const firebaseConfig = {
  apiKey: "AIzaSyAGseZ5DY9HQ3BM58RrPbRJFvxSeF3jf0E",
  authDomain: "wasal-w.firebaseapp.com",
  projectId: "wasal-w",
  storageBucket: "wasal-w.firebasestorage.app",
  messagingSenderId: "880366741333",
  appId: "1:880366741333:web:90f1810629958c0ba8b1dc",
};


// Initialize Firebase
const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);

// Initialize Cloud Firestore and get a reference to the service
export const db = getFirestore(app);
export const auth = initializeAuth(app, {
  persistence: getReactNativePersistence(AsyncStorage),
});
export const functions = getFunctions(app, "us-central1");
