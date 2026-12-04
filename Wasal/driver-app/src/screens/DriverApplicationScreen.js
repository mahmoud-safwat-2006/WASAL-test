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
import { createUserWithEmailAndPassword } from "firebase/auth";
import { auth } from "../../firebase/firebase";

const WASAL_API_URL =
  process.env.EXPO_PUBLIC_API_URL ||
  "https://wasal-dashboard-omega.vercel.app/api/wasal";
const REQUEST_TIMEOUT_MS = 20000;

const vehicleOptions = [
  { value: "motorcycle", label: "Motorcycle" },
  { value: "bicycle", label: "Bicycle" },
  { value: "car", label: "Car" },
  { value: "other", label: "Other" },
];

const isValidEmail = (email) =>
  /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(email);

const isValidPhone = (phone) => {
  const digits = phone.replace(/\D/g, "");
  return (
    /^[+0-9][0-9\s()-]{7,23}$/.test(phone) &&
    digits.length >= 10 &&
    digits.length <= 15
  );
};

async function callWasalApi(currentUser, action, data) {
  const sendRequest = async (forceRefresh) => {
    const token = await currentUser.getIdToken(forceRefresh);
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const response = await fetch(WASAL_API_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ action, data }),
        signal: controller.signal,
      });
      const payload = await response.json().catch(() => ({}));
      return { response, payload };
    } finally {
      clearTimeout(timeoutId);
    }
  };

  let { response, payload } = await sendRequest(false);
  if (response.status === 401) {
    ({ response, payload } = await sendRequest(true));
  }

  if (!response.ok) {
    const apiError = new Error(
      payload?.error?.message || "Could not submit your application. Please try again."
    );
    apiError.code = payload?.error?.code || "functions/internal";
    throw apiError;
  }

  return payload?.data || {};
}

const DriverApplicationScreen = ({
  user,
  application,
  draft,
  onDraftChange,
  onBackToSignIn,
  onSignOut,
}) => {
  const [values, setValues] = useState({
    fullName: draft?.fullName || "",
    email: user?.email || draft?.email || "",
    password: "",
    phoneNumber: draft?.phoneNumber || "",
    serviceArea: draft?.serviceArea || "",
    vehicleType: draft?.vehicleType || "motorcycle",
    licensePlate: draft?.licensePlate || "",
  });
  const [error, setError] = useState(draft?.submitError || "");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isMountedRef = useRef(true);
  const submittingRef = useRef(false);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    setValues((current) => ({
      ...current,
      fullName: application?.fullName || draft?.fullName || current.fullName,
      email: user?.email || application?.email || draft?.email || current.email,
      phoneNumber:
        application?.phoneNumber || draft?.phoneNumber || current.phoneNumber,
      serviceArea:
        application?.serviceArea || draft?.serviceArea || current.serviceArea,
      vehicleType:
        application?.vehicleType || draft?.vehicleType || current.vehicleType,
      licensePlate:
        application?.licensePlate || draft?.licensePlate || current.licensePlate,
    }));
    if (draft?.submitError) {
      setError(draft.submitError);
    }
  }, [application, draft, user]);

  const updateValue = (name, value) => {
    setValues((current) => {
      const next = { ...current, [name]: value };
      if (typeof onDraftChange === "function" && name !== "password") {
        onDraftChange({
          fullName: next.fullName,
          email: next.email,
          phoneNumber: next.phoneNumber,
          serviceArea: next.serviceArea,
          vehicleType: next.vehicleType,
          licensePlate: next.licensePlate,
          submitError: "",
        });
      }
      return next;
    });
    setError("");
  };

  const submitApplication = async () => {
    if (submittingRef.current || isSubmitting) return;

    const fullName = values.fullName.trim();
    const email = values.email.trim();
    const phoneNumber = values.phoneNumber.trim();
    const serviceArea = values.serviceArea.trim();
    const licensePlate = values.licensePlate.trim();

    if (
      !fullName ||
      !email ||
      !phoneNumber ||
      !serviceArea ||
      !licensePlate
    ) {
      setError("Complete all required fields before submitting.");
      return;
    }
    if (!user && !isValidEmail(email)) {
      setError("Enter a valid email address.");
      return;
    }
    if (!user && values.password.length < 6) {
      setError("Your password must be at least 6 characters.");
      return;
    }
    if (fullName.length > 100) {
      setError("Full name must be at most 100 characters.");
      return;
    }
    if (!isValidPhone(phoneNumber)) {
      setError("Enter a valid phone number (10 to 15 digits).");
      return;
    }
    if (serviceArea.length > 100) {
      setError("Service area must be at most 100 characters.");
      return;
    }
    if (licensePlate.length > 24) {
      setError("Vehicle plate must be at most 24 characters.");
      return;
    }

    const draftPayload = {
      fullName,
      email,
      phoneNumber,
      serviceArea,
      vehicleType: values.vehicleType,
      licensePlate,
      submitError: "",
    };
    if (typeof onDraftChange === "function") {
      onDraftChange(draftPayload);
    }

    submittingRef.current = true;
    setIsSubmitting(true);
    setError("");
    try {
      let activeUser = user || auth.currentUser;
      if (!activeUser) {
        const credential = await createUserWithEmailAndPassword(
          auth,
          email,
          values.password
        );
        activeUser = credential?.user || auth.currentUser;
      }

      if (!activeUser) {
        const authError = new Error("Sign in and submit the application again.");
        authError.code = "functions/unauthenticated";
        throw authError;
      }

      await callWasalApi(activeUser, "submitDriverApplication", {
        fullName,
        phoneNumber,
        serviceArea,
        vehicleType: values.vehicleType,
        licensePlate,
      });

      if (typeof onDraftChange === "function") {
        onDraftChange(null);
      }
    } catch (submitError) {
      console.error("Driver application submission failed:", submitError);
      let friendlyError = "Could not submit your application. Please try again.";
      if (submitError?.name === "AbortError") {
        friendlyError = "The request timed out. Check your internet and try again.";
      } else if (submitError?.code === "auth/email-already-in-use") {
        friendlyError = "An account already uses this email. Sign in to continue.";
      } else if (submitError?.code === "auth/invalid-email") {
        friendlyError = "Enter a valid email address.";
      } else if (submitError?.code === "auth/weak-password") {
        friendlyError = "Your password must be at least 6 characters.";
      } else if (submitError?.code === "auth/too-many-requests") {
        friendlyError = "Too many attempts. Please wait and try again.";
      } else if (submitError?.code === "functions/unauthenticated") {
        friendlyError =
          "Your session expired. Sign in and submit the application again.";
      } else if (
        submitError?.code === "functions/failed-precondition" ||
        submitError?.code === "functions/invalid-argument"
      ) {
        friendlyError = submitError.message;
      } else if (
        submitError?.code === "functions/unavailable" ||
        submitError?.code === "auth/network-request-failed" ||
        submitError?.name === "TypeError"
      ) {
        friendlyError = "Could not reach Wasal. Check your internet and try again.";
      }

      if (typeof onDraftChange === "function") {
        onDraftChange({ ...draftPayload, submitError: friendlyError });
      }
      if (isMountedRef.current) {
        setError(friendlyError);
      }
    } finally {
      submittingRef.current = false;
      if (isMountedRef.current) {
        setIsSubmitting(false);
      }
    }
  };

  const isResubmission = application?.status === "rejected";

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.card}>
          <Image
            accessibilityLabel="Wasal Driver logo"
            source={require("../../assets/icon.png")}
            style={styles.logo}
          />
          <Text style={styles.title}>
            {isResubmission ? "Update your application" : "Become a Wasal driver"}
          </Text>
          <Text style={styles.subtitle}>
            Your application will be reviewed before you can accept deliveries.
          </Text>

          {isResubmission && application.reviewReason ? (
            <View style={styles.reasonBox}>
              <Text style={styles.reasonTitle}>Review feedback</Text>
              <Text style={styles.reasonText}>{application.reviewReason}</Text>
            </View>
          ) : null}

          <TextInput
            accessibilityLabel="Full name"
            autoCapitalize="words"
            maxLength={100}
            onChangeText={(text) => updateValue("fullName", text)}
            placeholder="Full name"
            style={styles.input}
            value={values.fullName}
          />
          <TextInput
            accessibilityLabel="Email"
            autoCapitalize="none"
            autoComplete="email"
            editable={!user}
            keyboardType="email-address"
            onChangeText={(text) => updateValue("email", text)}
            placeholder="Email"
            style={[styles.input, user && styles.readOnlyInput]}
            textContentType="emailAddress"
            value={values.email}
          />
          {!user ? (
            <TextInput
              accessibilityLabel="Password"
              autoCapitalize="none"
              autoComplete="new-password"
              onChangeText={(text) => updateValue("password", text)}
              placeholder="Password (at least 6 characters)"
              secureTextEntry
              style={styles.input}
              textContentType="newPassword"
              value={values.password}
            />
          ) : null}
          <TextInput
            accessibilityLabel="Phone number"
            keyboardType="phone-pad"
            maxLength={24}
            onChangeText={(text) => updateValue("phoneNumber", text)}
            placeholder="Phone number"
            style={styles.input}
            value={values.phoneNumber}
          />
          <TextInput
            accessibilityLabel="Service area"
            maxLength={100}
            onChangeText={(text) => updateValue("serviceArea", text)}
            placeholder="City or service area"
            style={styles.input}
            value={values.serviceArea}
          />
          <Text style={styles.fieldLabel}>Vehicle type</Text>
          <View style={styles.vehicleOptions}>
            {vehicleOptions.map((option) => (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{
                  selected: values.vehicleType === option.value,
                }}
                key={option.value}
                onPress={() => updateValue("vehicleType", option.value)}
                style={[
                  styles.vehicleOption,
                  values.vehicleType === option.value &&
                    styles.vehicleOptionSelected,
                ]}
              >
                <Text
                  style={[
                    styles.vehicleText,
                    values.vehicleType === option.value &&
                      styles.vehicleTextSelected,
                  ]}
                >
                  {option.label}
                </Text>
              </Pressable>
            ))}
          </View>
          <TextInput
            accessibilityLabel="Vehicle plate"
            autoCapitalize="characters"
            maxLength={24}
            onChangeText={(text) => updateValue("licensePlate", text)}
            placeholder="Vehicle plate number"
            style={styles.input}
            value={values.licensePlate}
          />

          {error ? (
            <Text accessibilityRole="alert" style={styles.error}>
              {error}
            </Text>
          ) : null}

          <Pressable
            accessibilityRole="button"
            disabled={isSubmitting}
            onPress={submitApplication}
            style={({ pressed }) => [
              styles.button,
              (pressed || isSubmitting) && styles.buttonDisabled,
            ]}
          >
            {isSubmitting ? (
              <ActivityIndicator color="white" />
            ) : (
              <Text style={styles.buttonText}>
                {isResubmission ? "Resubmit application" : "Submit application"}
              </Text>
            )}
          </Pressable>

          {user ? (
            <Pressable
              accessibilityRole="button"
              onPress={onSignOut}
              style={styles.signOutButton}
            >
              <Text style={styles.signOutText}>Sign out</Text>
            </Pressable>
          ) : (
            <Pressable
              accessibilityRole="button"
              onPress={onBackToSignIn}
              style={styles.signOutButton}
            >
              <Text style={styles.signOutText}>Back to sign in</Text>
            </Pressable>
          )}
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
  content: {
    flexGrow: 1,
    justifyContent: "center",
    padding: 24,
  },
  card: {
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
  subtitle: {
    marginTop: 8,
    marginBottom: 20,
    color: "#64748b",
    lineHeight: 20,
    textAlign: "center",
  },
  reasonBox: {
    marginBottom: 16,
    padding: 12,
    borderRadius: 12,
    backgroundColor: "#fff7ed",
  },
  reasonTitle: {
    marginBottom: 4,
    color: "#9a3412",
    fontWeight: "700",
  },
  reasonText: {
    color: "#7c2d12",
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
  readOnlyInput: {
    backgroundColor: "#f1f5f9",
  },
  fieldLabel: {
    marginBottom: 8,
    color: "#475569",
    fontWeight: "600",
  },
  vehicleOptions: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginBottom: 14,
  },
  vehicleOption: {
    marginRight: 8,
    marginBottom: 8,
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: "#d7e3e1",
    borderRadius: 20,
  },
  vehicleOptionSelected: {
    borderColor: "#0b847c",
    backgroundColor: "#e6f4f2",
  },
  vehicleText: {
    color: "#475569",
  },
  vehicleTextSelected: {
    color: "#0b847c",
    fontWeight: "700",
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
  signOutButton: {
    padding: 12,
  },
  signOutText: {
    color: "#64748b",
    textAlign: "center",
  },
});

export default DriverApplicationScreen;