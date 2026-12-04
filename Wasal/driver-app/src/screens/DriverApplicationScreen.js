import { useEffect, useState } from "react";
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
import { httpsCallable } from "firebase/functions";
import { auth, functions } from "../../firebase/firebase";

const vehicleOptions = [
  { value: "motorcycle", label: "Motorcycle" },
  { value: "bicycle", label: "Bicycle" },
  { value: "car", label: "Car" },
  { value: "other", label: "Other" },
];

const DriverApplicationScreen = ({
  user,
  application,
  onBackToSignIn,
  onSignOut,
}) => {
  const [values, setValues] = useState({
    fullName: "",
    email: user?.email || "",
    password: "",
    phoneNumber: "",
    serviceArea: "",
    vehicleType: "motorcycle",
    licensePlate: "",
  });
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    setValues((current) => ({
      ...current,
      fullName: application?.fullName || current.fullName,
      email: user?.email || application?.email || current.email,
      phoneNumber: application?.phoneNumber || current.phoneNumber,
      serviceArea: application?.serviceArea || current.serviceArea,
      vehicleType: application?.vehicleType || current.vehicleType,
      licensePlate: application?.licensePlate || current.licensePlate,
    }));
  }, [application, user]);

  const updateValue = (name, value) => {
    setValues((current) => ({ ...current, [name]: value }));
    setError("");
  };

  const submitApplication = async () => {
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
    if (!user && values.password.length < 6) {
      setError("Your password must be at least 6 characters.");
      return;
    }

    setIsSubmitting(true);
    setError("");
    try {
      if (!user) {
        await createUserWithEmailAndPassword(auth, email, values.password);
      }

      const submit = httpsCallable(functions, "submitDriverApplication");
      await submit({
        fullName,
        phoneNumber,
        serviceArea,
        vehicleType: values.vehicleType,
        licensePlate,
      });
    } catch (submitError) {
      console.error("Driver application submission failed:", submitError);
      if (submitError.code === "auth/email-already-in-use") {
        setError("An account already uses this email. Sign in to continue.");
      } else if (submitError.code === "auth/invalid-email") {
        setError("Enter a valid email address.");
      } else if (submitError.code === "functions/unauthenticated") {
        setError("Your session expired. Sign in and submit the application again.");
      } else if (submitError.code === "functions/failed-precondition") {
        setError(submitError.message);
      } else if (
        submitError.code === "functions/unavailable" ||
        submitError.code === "auth/network-request-failed"
      ) {
        setError("Could not reach Wasal. Check your internet and try again.");
      } else {
        setError("Could not submit your application. Please try again.");
      }
    } finally {
      setIsSubmitting(false);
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
            onChangeText={(text) => updateValue("phoneNumber", text)}
            placeholder="Phone number"
            style={styles.input}
            value={values.phoneNumber}
          />
          <TextInput
            accessibilityLabel="Service area"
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
