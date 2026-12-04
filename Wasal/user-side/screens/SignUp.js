import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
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

const SignUp = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [emailAlreadyExists, setEmailAlreadyExists] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isMountedRef = useRef(true);
  const passwordInputRef = useRef(null);
  const navigation = useNavigation();
  const { createUser } = UserAuth();

  useEffect(() => {
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const signUp = async () => {
    if (isSubmitting) return;

    const trimmedEmail = email.trim();
    if (!isValidEmail(trimmedEmail)) {
      setError(
        trimmedEmail
          ? "Enter a valid email address."
          : "Enter your email address."
      );
      return;
    }
    if (password.length < 6) {
      setError("Your password must be at least 6 characters.");
      return;
    }

    setIsSubmitting(true);
    setError("");
    setEmailAlreadyExists(false);
    try {
      await createUser(trimmedEmail, password);
    } catch (signUpError) {
      console.error("Customer sign-up failed:", signUpError);
      if (!isMountedRef.current) return;

      if (signUpError.code === "auth/email-already-in-use") {
        setError("An account already exists for this email. Sign in instead.");
        setEmailAlreadyExists(true);
      } else if (signUpError.code === "auth/invalid-email") {
        setError("Enter a valid email address.");
      } else if (signUpError.code === "auth/weak-password") {
        setError("Your password must be at least 6 characters.");
      } else if (signUpError.code === "auth/network-request-failed") {
        setError("Connection problem. Check your internet and try again.");
      } else if (signUpError.code === "auth/too-many-requests") {
        setError("Too many attempts. Please wait and try again.");
      } else {
        setError("Could not create your account. Please try again.");
      }
    } finally {
      if (isMountedRef.current) {
        setIsSubmitting(false);
      }
    }
  };

  return (
    <AuthCard
      title="Create your account"
      subtitle="Join Wasal and get your favorite food delivered"
    >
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
          setEmailAlreadyExists(false);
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
        autoComplete="new-password"
        editable={!isSubmitting}
        onChangeText={(text) => {
          setPassword(text);
          setError("");
        }}
        onSubmitEditing={signUp}
        placeholder="Password (at least 6 characters)"
        returnKeyType="go"
        secureTextEntry
        style={styles.input}
        textContentType="newPassword"
        value={password}
      />

      {error ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      ) : null}
      {emailAlreadyExists ? (
        <Pressable
          accessibilityRole="button"
          disabled={isSubmitting}
          onPress={() => navigation.navigate("SignIn")}
          style={styles.signInInstead}
        >
          <Text style={styles.accountLink}>Sign in instead</Text>
        </Pressable>
      ) : null}

      <Pressable
        accessibilityRole="button"
        disabled={isSubmitting}
        onPress={signUp}
        style={({ pressed }) => [
          styles.button,
          (pressed || isSubmitting) && styles.buttonDisabled,
        ]}
      >
        {isSubmitting ? (
          <ActivityIndicator color="white" />
        ) : (
          <Text style={styles.buttonText}>Create account</Text>
        )}
      </Pressable>

      <View style={styles.accountRow}>
        <Text style={styles.accountPrompt}>
          Already have an account?{"\u00a0"}
          <Text
            accessibilityRole="link"
            onPress={() => {
              if (!isSubmitting) navigation.navigate("SignIn");
            }}
            style={styles.accountLink}
          >
            Sign in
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
  signInInstead: {
    alignSelf: "flex-start",
    marginBottom: 12,
  },
});

export default SignUp;