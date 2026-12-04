import {
  createContext,
  useCallback,
  useContext,
  useEffect,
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

const UserContext = createContext();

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

  const createUser = (email, password) => {
    return createUserWithEmailAndPassword(auth, email, password);
  };

  const signOutUser = () => {
    return signOut(auth);
  };

  const signInUser = (email, password) => {
    return signInWithEmailAndPassword(auth, email, password);
  };

  const sendPasswordReset = (email) => {
    return sendPasswordResetEmail(auth, email.trim());
  };

  const saveUserProfile = async (profile) => {
    if (!user?.uid) {
      throw new Error("You must be signed in to save profile details.");
    }

    await setDoc(doc(db, "user", user.uid), profile, { merge: true });
    setDbUser(profile);
  };

  const retryProfileLoad = useCallback(
    () => loadUserProfile(user),
    [loadUserProfile, user]
  );

  return (
    <UserContext.Provider
      value={{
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
      }}
    >
      {children}
    </UserContext.Provider>
  );
};

export const UserAuth = () => {
  return useContext(UserContext);
};
