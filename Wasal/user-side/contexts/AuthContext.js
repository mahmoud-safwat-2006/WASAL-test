import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut,
  onAuthStateChanged,
} from "firebase/auth";
import { auth, db } from "../firebase";
import { doc, getDoc, setDoc } from "firebase/firestore";

const UserContext = createContext(null);

export const AuthContextProvider = ({ children }) => {
  const [user, setUser] = useState(undefined);
  const [dbUser, setDbUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [profileLoading, setProfileLoading] = useState(true);
  const [profileError, setProfileError] = useState(null);
  const profileRequestId = useRef(0);

  const loadUserProfile = useCallback(async (currentUser) => {
    const requestId = ++profileRequestId.current;
    setProfileError(null);
    if (!currentUser) {
      setDbUser(null);
      setProfileLoading(false);
      return;
    }

    setDbUser(null);
    setProfileLoading(true);
    try {
      const userRef = doc(db, "user", currentUser.uid);
      const docSnap = await getDoc(userRef);
      if (requestId === profileRequestId.current) {
        setDbUser(docSnap.exists() ? docSnap.data() : null);
      }
    } catch (error) {
      if (requestId === profileRequestId.current) {
        console.error("Failed to load user profile:", error);
        setProfileError(error);
      }
    } finally {
      if (requestId === profileRequestId.current) {
        setProfileLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthLoading(false);
      loadUserProfile(currentUser);
    });

    return () => {
      profileRequestId.current += 1;
      unsubscribe();
    };
  }, [loadUserProfile]);

  const createUser = useCallback((email, password) => {
    return createUserWithEmailAndPassword(auth, email, password);
  }, []);

  const signOutUser = useCallback(() => {
    return signOut(auth);
  }, []);

  const signInUser = useCallback((email, password) => {
    return signInWithEmailAndPassword(auth, email, password);
  }, []);

  const sendPasswordReset = useCallback((email) => {
    const trimmedEmail = String(email || "").trim();
    return sendPasswordResetEmail(auth, trimmedEmail);
  }, []);

  const saveUserProfile = useCallback(
    async (profile) => {
      const activeUid = auth.currentUser?.uid || user?.uid;
      if (!activeUid) {
        throw new Error("You must be signed in to save profile details.");
      }

      await setDoc(doc(db, "user", activeUid), profile, { merge: true });

      if (auth.currentUser?.uid === activeUid) {
        profileRequestId.current += 1;
        setProfileError(null);
        setDbUser((prev) => ({
          ...(prev || {}),
          ...profile,
        }));
      }
    },
    [user?.uid]
  );

  const retryProfileLoad = useCallback(
    () => loadUserProfile(auth.currentUser || user),
    [loadUserProfile, user]
  );

  const contextValue = useMemo(
    () => ({
      createUser,
      user,
      signOutUser,
      signInUser,
      sendPasswordReset,
      saveUserProfile,
      dbUser,
      authLoading,
      profileLoading,
      profileError,
      retryProfileLoad,
    }),
    [
      authLoading,
      createUser,
      dbUser,
      profileError,
      profileLoading,
      retryProfileLoad,
      saveUserProfile,
      sendPasswordReset,
      signInUser,
      signOutUser,
      user,
    ]
  );

  return (
    <UserContext.Provider value={contextValue}>
      {children}
    </UserContext.Provider>
  );
};

export const UserAuth = () => {
  const context = useContext(UserContext);
  if (!context) {
    throw new Error("UserAuth must be used within an AuthContextProvider.");
  }
  return context;
};