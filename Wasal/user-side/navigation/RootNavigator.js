import { ActivityIndicator, Button, Text, View } from "react-native";
import AuthStack from "../navigation/AuthStack";
import AppStack from "../navigation/AppStack";
import { UserAuth } from "../contexts/AuthContext";

const RootNavigator = () => {
  const {
    user,
    authLoading,
    profileLoading,
    profileError,
    retryProfileLoad,
    signOutUser,
  } = UserAuth();

  if (authLoading || (user && profileLoading)) {
    return (
      <View className="flex-1 items-center justify-center bg-white">
        <ActivityIndicator size="large" color="#22c55e" />
      </View>
    );
  }

  if (profileError) {
    const message =
      profileError.code === "permission-denied"
        ? "Firebase blocked access to your profile. The Firestore rules for this project may need to be updated."
        : profileError.code === "unavailable" ||
            profileError.code === "deadline-exceeded"
          ? "Firestore is unavailable. Check your internet connection and try again."
          : "Could not load your profile. Check your connection and try again.";

    return (
      <View className="flex-1 items-center justify-center bg-white">
        <Text className="mb-4 text-center text-gray-700">
          {message}
        </Text>
        <Text className="mb-4 text-center text-gray-500">
          Error code: {profileError.code || "unknown"}
        </Text>
        <Button title="Try again" onPress={retryProfileLoad} />
        <View className="mt-3">
          <Button title="Sign out" onPress={signOutUser} />
        </View>
      </View>
    );
  }

  return user ? <AppStack /> : <AuthStack />;
};

export default RootNavigator;
