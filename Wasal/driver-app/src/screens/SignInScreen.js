import { useState } from "react";
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { signInWithEmailAndPassword } from "firebase/auth";
import { auth } from "../../firebase/firebase";

const SignInScreen = ({ message, onCreateAccount, onSignOut }) => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const signIn = async () => {
    if (!email.trim() || !password) {
      setError("Enter your staff email and password.");
      return;
    }

    setIsSubmitting(true);
    setError("");
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (signInError) {
      console.error("Driver sign-in failed:", signInError);
      setError("Could not sign in. Check your credentials and try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <View style={styles.card}>
        <Image source={require("../../assets/icon.png")} style={styles.logo} />
        <Text style={styles.title}>Wasal Driver</Text>
        <Text style={styles.subtitle}>Sign in with your assigned staff account</Text>
        <TextInput
          accessibilityLabel="Email"
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          onChangeText={setEmail}
          placeholder="Email"
          style={styles.input}
          value={email}
        />
        <TextInput
          accessibilityLabel="Password"
          autoCapitalize="none"
          onChangeText={setPassword}
          placeholder="Password"
          secureTextEntry
          style={styles.input}
          value={password}
        />
        {message || error ? (
          <Text accessibilityRole="alert" style={styles.error}>
            {error || message}
          </Text>
        ) : null}
        {message ? (
          <Pressable onPress={onSignOut} style={styles.secondaryButton}>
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
          onPress={onCreateAccount}
          style={styles.secondaryButton}
        >
          <Text style={styles.secondaryButtonText}>
            Apply to become a Wasal driver
          </Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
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
