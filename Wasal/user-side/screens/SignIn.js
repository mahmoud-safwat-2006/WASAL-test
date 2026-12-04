import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import AuthCard from "../components/AuthCard";
import { UserAuth } from "../contexts/AuthContext";

const isValidEmail = (email) =>
  /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(email);

const passwordResetNotice =
  "If an account exists for this email, Firebase will send a secure password-reset link. Check your inbox and spam folder.";

const SignIn = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSendingReset, setIsSendingReset] = useState(false);
  const navigation = useNavigation();
  const { signInUser, sendPasswordReset } = UserAuth();

  const signIn = async () => {
    const trimmedEmail = email.trim();
    if (!isValidEmail(trimmedEmail) || !password) {
      setError(
        !trimmedEmail
          ? "Enter your email address."
          : !isValidEmail(trimmedEmail)
            ? "Enter a valid email address."
            : "Enter your password."
      );
      return;
    }

    setIsSubmitting(true);
    setError("");
    try {
      await signInUser(trimmedEmail, password);
    } catch (signInError) {
      console.error("Customer sign-in failed:", signInError);
      if (
        signInError.code === "auth/invalid-credential" ||
        signInError.code === "auth/user-not-found" ||
        signInError.code === "auth/wrong-password"
      ) {
        setError("Email or password is incorrect.");
      } else if (signInError.code === "auth/network-request-failed") {
        setError("Connection problem. Check your internet and try again.");
      } else if (signInError.code === "auth/too-many-requests") {
        setError("Too many attempts. Please wait and try again.");
      } else {
        setError("Could not sign in. Please try again.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetPassword = async () => {
    const trimmedEmail = email.trim();
    if (!isValidEmail(trimmedEmail)) {
      setError(
        trimmedEmail
          ? "Enter a valid email address first."
          : "Enter your email address first."
      );
      return;
    }

    setIsSendingReset(true);
    setError("");
    try {
      await sendPasswordReset(trimmedEmail);
      Alert.alert("Check your email", passwordResetNotice);
    } catch (resetError) {
      console.error("Password reset request failed:", resetError);
      if (resetError.code === "auth/user-not-found") {
        Alert.alert("Check your email", passwordResetNotice);
      } else if (resetError.code === "auth/invalid-email") {
        setError("Enter a valid email address.");
      } else if (resetError.code === "auth/network-request-failed") {
        setError("Connection problem. Check your internet and try again.");
      } else if (resetError.code === "auth/too-many-requests") {
        setError("Too many requests. Please wait and try again.");
      } else {
        setError("Could not send the reset email. Please try again.");
      }
    } finally {
      setIsSendingReset(false);
    }
  };

  return (
    <AuthCard
      title="Wasal"
      subtitle="Sign in to order from your favorite places"
    >
      <TextInput
        accessibilityLabel="Email"
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        onChangeText={(text) => {
          setEmail(text);
          setError("");
        }}
        placeholder="Email"
        returnKeyType="next"
        style={styles.input}
        textContentType="emailAddress"
        value={email}
      />
      <TextInput
        accessibilityLabel="Password"
        autoCapitalize="none"
        autoComplete="password"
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

      <Pressable
        accessibilityRole="button"
        disabled={isSendingReset}
        onPress={resetPassword}
        style={styles.forgotButton}
      >
        {isSendingReset ? (
          <ActivityIndicator color="#0b847c" size="small" />
        ) : (
          <Text style={styles.forgotText}>Forgot password?</Text>
        )}
      </Pressable>

      {error ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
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

      <View style={styles.accountRow}>
        <Text style={styles.accountPrompt}>
          Don&apos;t have an account?{"\u00a0"}
          <Text
            accessibilityRole="link"
            onPress={() => navigation.navigate("SignUp")}
            style={styles.accountLink}
          >
            Sign up
          </Text>
        </Text>
      </View>
    </AuthCard>
  );
};

const styles = StyleSheet.create({
  input: {
    height: 52,
    marginBottom: 14,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: "#d7e3e1",
    borderRadius: 12,
    color: "#1f2937",
  },
  forgotButton: {
    minHeight: 32,
    alignItems: "flex-end",
    justifyContent: "center",
    marginTop: -8,
    marginBottom: 8,
  },
  forgotText: {
    color: "#0b847c",
    fontWeight: "600",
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
  accountRow: {
    marginTop: 22,
  },
  accountPrompt: {
    color: "#475569",
    fontSize: 15,
    textAlign: "center",
    writingDirection: "ltr",
  },
  accountLink: {
    color: "#0b847c",
    fontSize: 15,
    fontWeight: "700",
    textDecorationLine: "underline",
  },
});

export default SignIn;
