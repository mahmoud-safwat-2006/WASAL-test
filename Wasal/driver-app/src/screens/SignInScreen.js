import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { signInWithEmailAndPassword } from "firebase/auth";
import { auth } from "../../firebase/firebase";

const isValidEmail = (email) =>
  /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(email);

const SignInScreen = ({ message, onCreateAccount, onSignOut }) => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isMountedRef = useRef(true);
  const passwordInputRef = useRef(null);

  useEffect(() => {
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const signIn = async () => {
    if (isSubmitting) return;

    const trimmedEmail = email.trim();
    if (!isValidEmail(trimmedEmail) || !password) {
      setError(
        !trimmedEmail
          ? "Enter your staff email address."
          : !isValidEmail(trimmedEmail)
          ? "Enter a valid email address."
          : "Enter your password."
      );
      return;
    }

    setIsSubmitting(true);
    setError("");
    try {
      await signInWithEmailAndPassword(auth, trimmedEmail, password);
    } catch (signInError) {
      console.error("Driver sign-in failed:", signInError);
      if (!isMountedRef.current) return;

      if (
        signInError.code === "auth/invalid-credential" ||
        signInError.code === "auth/user-not-found" ||
        signInError.code === "auth/wrong-password"
      ) {
        setError("Email or password is incorrect.");
      } else if (signInError.code === "auth/user-disabled") {
        setError("This account has been disabled.");
      } else if (signInError.code === "auth/network-request-failed") {
        setError("Connection problem. Check your internet and try again.");
      } else if (signInError.code === "auth/too-many-requests") {
        setError("Too many attempts. Please wait and try again.");
      } else {
        setError("Could not sign in. Check your credentials and try again.");
      }
    } finally {
      if (isMountedRef.current) {
        setIsSubmitting(false);
      }
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.card}>
          <Image
            accessibilityLabel="Wasal Driver logo"
            source={require("../../assets/icon.png")}
            style={styles.logo}
          />
          <Text style={styles.title}>Wasal Driver</Text>
          <Text style={styles.subtitle}>
            Sign in with your assigned staff account
          </Text>

          <TextInput
            accessibilityLabel="Email"
            autoCapitalize="none"
            autoComplete="email"
            blurOnSubmit={false}
            editable={!isSubmitting}
            keyboardType="email-address"
            onChangeText={(text) => {
              setEmail(text);
              setError("");
            }}
            onSubmitEditing={() => passwordInputRef.current?.focus()}
            placeholder="Email"
            returnKeyType="next"
            style={styles.input}
            textContentType="emailAddress"
            value={email}
          />
          <TextInput
            ref={passwordInputRef}
            accessibilityLabel="Password"
            autoCapitalize="none"
            autoComplete="password"
            editable={!isSubmitting}
            onChangeText={(text) => {
              setPassword(text);
              setError("");
            }}
            onSubmitEditing={signIn}
            placeholder="Password"
            returnKeyType="go"
            secureTextEntry
            style={styles.input}
            textContentType="password"
            value={password}
          />

          {error || message ? (
            <Text accessibilityRole="alert" style={styles.error}>
              {error || message}
            </Text>
          ) : null}

          {message && onSignOut ? (
            <Pressable
              accessibilityRole="button"
              disabled={isSubmitting}
              onPress={onSignOut}
              style={styles.secondaryButton}
            >
              <Text style={styles.secondaryButtonText}>Sign out</Text>
            </Pressable>
          ) : null}

          <Pressable
            accessibilityRole="button"
            disabled={isSubmitting}
            onPress={signIn}
            style={({ pressed }) => [
              styles.button,
              (pressed || isSubmitting) && styles.buttonDisabled,
            ]}
          >
            {isSubmitting ? (
              <ActivityIndicator color="white" />
            ) : (
              <Text style={styles.buttonText}>Sign in</Text>
            )}
          </Pressable>

          <Pressable
            accessibilityRole="button"
            disabled={isSubmitting}
            onPress={onCreateAccount}
            style={styles.secondaryButton}
          >
            <Text style={styles.secondaryButtonText}>
              Apply to become a Wasal driver
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f4f8f7",
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: "center",
    padding: 24,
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
    width: 88,
    height: 88,
    alignSelf: "center",
    borderRadius: 20,
  },
  title: {
    marginTop: 16,
    color: "#0b847c",
    fontSize: 28,
    fontWeight: "700",
    textAlign: "center",
  },
  subtitle: {
    marginTop: 6,
    marginBottom: 22,
    color: "#64748b",
    textAlign: "center",
  },
  input: {
    height: 52,
    marginBottom: 14,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: "#d7e3e1",
    borderRadius: 12,
    color: "#1f2937",
  },
  error: {
    marginBottom: 12,
    color: "#b91c1c",
    lineHeight: 20,
  },
  button: {
    minHeight: 50,
    justifyContent: "center",
    marginTop: 4,
    borderRadius: 12,
    backgroundColor: "#0b847c",
  },
  buttonDisabled: {
    opacity: 0.65,
  },
  buttonText: {
    color: "white",
    fontSize: 16,
    fontWeight: "700",
    textAlign: "center",
  },
  secondaryButton: {
    padding: 12,
  },
  secondaryButtonText: {
    color: "#64748b",
    textAlign: "center",
  },
});

export default SignInScreen;