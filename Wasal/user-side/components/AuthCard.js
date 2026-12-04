import {
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { StatusBar } from "expo-status-bar";

const AuthCard = ({ title, subtitle, children }) => (
  <KeyboardAvoidingView
    style={styles.container}
    behavior={Platform.OS === "ios" ? "padding" : undefined}
  >
    <StatusBar style="dark" />
    <ScrollView
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.card}>
        <Image
          accessibilityLabel="Wasal logo"
          source={require("../assets/icon.png")}
          style={styles.logo}
        />
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.subtitle}>{subtitle}</Text>
        {children}
      </View>
    </ScrollView>
  </KeyboardAvoidingView>
);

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
});

export default AuthCard;
