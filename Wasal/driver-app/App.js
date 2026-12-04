import { StatusBar } from "expo-status-bar";
import { NavigationContainer } from "@react-navigation/native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import Navigation from "./src/navigation";
import { useEffect, useState } from "react";
import { ActivityIndicator } from "react-native";
import { doc, onSnapshot } from "firebase/firestore";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { auth, db } from "./firebase/firebase";
import SignInScreen from "./src/screens/SignInScreen";
import DriverApplicationScreen from "./src/screens/DriverApplicationScreen";
import DriverStatusScreen from "./src/screens/DriverStatusScreen";
import MapLibreGL from "@maplibre/maplibre-react-native";

MapLibreGL.setAccessToken(null);

export default function App() {
  const [session, setSession] = useState({
    loading: true,
    user: null,
    staff: null,
    application: null,
    error: "",
  });
  const [showRegistration, setShowRegistration] = useState(false);
  const [applicationDraft, setApplicationDraft] = useState(null);

  useEffect(() => {
    let isCancelled = false;
    let unsubscribeStaff = () => {};
    let unsubscribeApplication = () => {};

    const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
      unsubscribeStaff();
      unsubscribeApplication();

      if (!user) {
        setShowRegistration(false);
        setApplicationDraft(null);
        if (!isCancelled) {
          setSession({
            loading: false,
            user: null,
            staff: null,
            application: null,
            error: "",
          });
        }
        return;
      }

      if (!isCancelled) {
        setSession({
          loading: true,
          user,
          staff: null,
          application: null,
          error: "",
        });
      }

      let staffReady = false;
      let applicationReady = false;
      let staff = null;
      let application = null;
      let staffError = "";
      let applicationError = "";

      const publishSession = () => {
        if (isCancelled || !staffReady || !applicationReady) return;
        if (staff && staff.role !== "driver") {
          setSession({
            loading: false,
            user,
            staff: null,
            application,
            error: "This account already has a different Wasal staff role.",
          });
          return;
        }
        if (application?.status === "pending") {
          setApplicationDraft(null);
        }
        const combinedError = staff?.role === "driver"
          ? ""
          : staffError || applicationError;
        setSession({
          loading: false,
          user,
          staff,
          application,
          error: combinedError,
        });
      };

      unsubscribeStaff = onSnapshot(
        doc(db, "staff", user.uid),
        (snapshot) => {
          staff = snapshot.exists() ? snapshot.data() : null;
          staffError = "";
          staffReady = true;
          publishSession();
        },
        (snapshotError) => {
          console.error("Failed to verify driver access:", snapshotError);
          staffError =
            "Could not verify driver access. Check your connection and permissions.";
          staffReady = true;
          publishSession();
        }
      );

      unsubscribeApplication = onSnapshot(
        doc(db, "driverApplications", user.uid),
        (snapshot) => {
          application = snapshot.exists() ? snapshot.data() : null;
          applicationError = "";
          applicationReady = true;
          publishSession();
        },
        (snapshotError) => {
          console.error("Failed to load driver application:", snapshotError);
          applicationError =
            "Could not load your application. Check your connection and permissions.";
          applicationReady = true;
          publishSession();
        }
      );
    });

    return () => {
      isCancelled = true;
      unsubscribeAuth();
      unsubscribeStaff();
      unsubscribeApplication();
    };
  }, []);

  if (session.loading) {
    return (
      <GestureHandlerRootView style={{ flex: 1, justifyContent: "center" }}>
        <ActivityIndicator size="large" color="#0b847c" />
      </GestureHandlerRootView>
    );
  }

  const signOutUser = async () => {
    try {
      await signOut(auth);
    } catch (error) {
      console.error("Failed to sign out:", error);
    }
  };

  if (
    session.staff?.role === "driver" &&
    session.staff.status !== "suspended"
  ) {
    return (
      <GestureHandlerRootView style={{ flex: 1 }}>
        <NavigationContainer>
          <Navigation onSignOut={signOutUser} />
          <StatusBar style="auto" />
        </NavigationContainer>
      </GestureHandlerRootView>
    );
  }

  if (session.staff?.role === "driver") {
    return (
      <GestureHandlerRootView style={{ flex: 1 }}>
        <DriverStatusScreen status="suspended" onSignOut={signOutUser} />
      </GestureHandlerRootView>
    );
  }

  if (session.application?.status === "pending") {
    return (
      <GestureHandlerRootView style={{ flex: 1 }}>
        <DriverStatusScreen status="pending" onSignOut={signOutUser} />
      </GestureHandlerRootView>
    );
  }

  if (
    session.application?.status === "rejected" ||
    (session.user && !session.staff && !session.application && !session.error) ||
    showRegistration
  ) {
    return (
      <GestureHandlerRootView style={{ flex: 1 }}>
        <DriverApplicationScreen
          user={session.user}
          application={session.application}
          draft={applicationDraft}
          onDraftChange={setApplicationDraft}
          onBackToSignIn={() => {
            setApplicationDraft(null);
            setShowRegistration(false);
          }}
          onSignOut={signOutUser}
        />
      </GestureHandlerRootView>
    );
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SignInScreen
        message={session.error}
        onCreateAccount={() => setShowRegistration(true)}
        onSignOut={signOutUser}
      />
    </GestureHandlerRootView>
  );
}