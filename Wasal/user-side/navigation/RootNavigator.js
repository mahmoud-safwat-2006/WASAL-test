import { useState } from "react";
import { ActivityIndicator, Alert, Button, Text, View } from "react-native";
import AuthStack from "../navigation/AuthStack";
import AppStack from "../navigation/AppStack";
import { UserAuth } from "../contexts/AuthContext";

const RootNavigator = () => {
  const {
    user,
    dbUser,
    authLoading,
    profileLoading,
    profileError,
    retryProfileLoad,
    signOutUser,
  } = UserAuth();
  const [isSigningOut, setIsSigningOut] = useState(false);

  const handleSignOut = async () => {
    if (isSigningOut) return;
    setIsSigningOut(true);
    try {
      await signOutUser();
    } catch (error) {
      console.error("Failed to sign out:", error);
      Alert.alert("Sign Out Failed", "Could not sign out. Please try again.");
    } finally {
      setIsSigningOut(false);
    }
  };

  if (authLoading || (user && profileLoading)) {
    return (
      <View className="flex-1 items-center justify-center bg-white">
        <ActivityIndicator size="large" color="#22c55e" />
      </View>
    );
  }

  if (user && profileError) {
    const message =
      profileError.code === "permission-denied"
        ? "Unable to access your profile right now. Please try signing out and back in."
        : profileError.code === "unavailable" ||
          profileError.code === "deadline-exceeded"
        ? "Service is temporarily unavailable. Check your internet connection and try again."
        : "Could not load your profile. Check your connection and try again.";

    return (
      <View className="flex-1 items-center justify-center bg-white px-6">
        <Text className="mb-4 text-center text-base text-gray-700">
          {message}
        </Text>
        <Button title="Try again" onPress={retryProfileLoad} />
        <View className="mt-3">
          <Button
            title={isSigningOut ? "Signing out..." : "Sign out"}
            disabled={isSigningOut}
            onPress={handleSignOut}
          />
        </View>
      </View>
    );
  }

  if (user && dbUser?.accountStatus === "suspended") {
    return (
      <View className="flex-1 items-center justify-center bg-white px-6">
        <Text className="mb-2 text-center text-xl font-bold text-red-600">
          Account Suspended
        </Text>
        <Text className="mb-6 text-center text-base text-gray-700">
          Your account has been suspended. Please contact support for
          assistance.
        </Text>
        <Button
          title={isSigningOut ? "Signing out..." : "Sign out"}
          disabled={isSigningOut}
          onPress={handleSignOut}
        />
      </View>
    );
  }

  return user ? <AppStack /> : <AuthStack />;
};

export default RootNavigator;