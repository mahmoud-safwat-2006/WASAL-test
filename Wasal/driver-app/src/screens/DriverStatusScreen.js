import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

const statusCopy = {
  pending: {
    title: "Application under review",
    message:
      "The Wasal team is reviewing your details. You can use the driver app after your application is approved.",
  },
  suspended: {
    title: "Driver account paused",
    message:
      "Your driver access is currently paused. Contact Wasal support for more information.",
  },
  rejected: {
    title: "Application not approved",
    message:
      "Your driver application was not approved. Contact Wasal support for more details.",
  },
};

const DriverStatusScreen = ({ status, onSignOut }) => {
  const [isSigningOut, setIsSigningOut] = useState(false);
  const isMountedRef = useRef(true);
  const copy = statusCopy[status] || statusCopy.pending;

  useEffect(() => {
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const handleSignOut = async () => {
    if (isSigningOut || !onSignOut) return;
    setIsSigningOut(true);
    try {
      await onSignOut();
    } catch (error) {
      console.error("Failed to sign out:", error);
      if (isMountedRef.current) {
        Alert.alert("Sign Out Failed", "Could not sign out. Please try again.");
      }
    } finally {
      if (isMountedRef.current) {
        setIsSigningOut(false);
      }
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <Image
          accessibilityLabel="Wasal Driver logo"
          source={require("../../assets/icon.png")}
          style={styles.logo}
        />
        <Text style={styles.title}>{copy.title}</Text>
        <Text style={styles.message}>{copy.message}</Text>
        <Pressable
          accessibilityRole="button"
          disabled={isSigningOut}
          onPress={handleSignOut}
          style={({ pressed }) => [
            styles.button,
            (pressed || isSigningOut) && styles.buttonDisabled,
          ]}
        >
          {isSigningOut ? (
            <ActivityIndicator color="white" />
          ) : (
            <Text style={styles.buttonText}>Sign out</Text>
          )}
        </Pressable>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    padding: 24,
    backgroundColor: "#f4f8f7",
  },
  card: {
    width: "100%",
    maxWidth: 480,
    alignSelf: "center",
    padding: 24,
    borderRadius: 24,
    backgroundColor: "white",
    elevation: 3,
  },
  logo: {
    width: 72,
    height: 72,
    alignSelf: "center",
    borderRadius: 18,
  },
  title: {
    marginTop: 16,
    color: "#0b847c",
    fontSize: 24,
    fontWeight: "700",
    textAlign: "center",
  },
  message: {
    marginTop: 10,
    color: "#64748b",
    lineHeight: 22,
    textAlign: "center",
  },
  button: {
    minHeight: 48,
    justifyContent: "center",
    marginTop: 24,
    borderRadius: 12,
    backgroundColor: "#0b847c",
  },
  buttonDisabled: {
    opacity: 0.65,
  },
  buttonText: {
    color: "white",
    fontWeight: "700",
    textAlign: "center",
  },
});

export default DriverStatusScreen;