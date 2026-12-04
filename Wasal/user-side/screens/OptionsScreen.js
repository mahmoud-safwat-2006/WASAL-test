import React, { useState } from "react";
import { View, Text, Pressable, TouchableOpacity, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ArrowRightIcon, ArrowLeftIcon } from "react-native-heroicons/solid";
import { useNavigation } from "@react-navigation/native";
import { useDispatch } from "react-redux";
import { UserAuth } from "../contexts/AuthContext";
import { clearBasket } from "../features/basketSlice";

const OptionsScreen = () => {
  const navigation = useNavigation();
  const dispatch = useDispatch();
  const { dbUser, signOutUser } = UserAuth();
  const [isSigningOut, setIsSigningOut] = useState(false);

  const firstName =
    typeof dbUser?.firstName === "string" && dbUser.firstName.trim()
      ? dbUser.firstName.trim()
      : "there";

  const handleSignOut = async () => {
    if (isSigningOut) return;
    setIsSigningOut(true);
    try {
      await signOutUser();
      dispatch(clearBasket());
    } catch (error) {
      console.error("Failed to sign out:", error);
      Alert.alert("Sign Out Failed", "Could not sign out. Please try again.");
    } finally {
      setIsSigningOut(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-white">
      <View className="flex-1 bg-gray-100">
        <View className="relative p-5 bg-white border-b border-gray-200 justify-center">
          <Pressable
            onPress={() => {
              if (navigation.canGoBack()) {
                navigation.goBack();
              } else {
                navigation.navigate("Home");
              }
            }}
            className="absolute top-3.5 left-4 z-10 bg-white p-2 rounded-full"
          >
            <ArrowLeftIcon size={28} color="#22c55e" />
          </Pressable>

          <Text className="text-xl font-bold text-center px-10" numberOfLines={1}>
            Hey {firstName}
          </Text>
        </View>

        <View className="flex items-center justify-center">
          <Pressable
            onPress={() => navigation.navigate("Profile")}
            className="px-4 mt-6 bg-white w-11/12 h-16 rounded-2xl flex-row justify-between items-center shadow-sm"
          >
            <Text className="font-bold text-lg">My Profile</Text>
            <ArrowRightIcon size={20} color="#00CCBB" />
          </Pressable>

          <Pressable
            onPress={() => navigation.navigate("Order Details")}
            className="px-4 mt-6 bg-white w-11/12 h-16 rounded-2xl flex-row justify-between items-center shadow-sm"
          >
            <Text className="font-bold text-lg">My Orders</Text>
            <ArrowRightIcon size={20} color="#00CCBB" />
          </Pressable>
        </View>

        <TouchableOpacity
          onPress={handleSignOut}
          disabled={isSigningOut}
          className={`mx-auto w-10/12 my-8 items-center p-3 rounded-2xl border-l-4 border-b-4 border-green-600 ${
            isSigningOut ? "bg-green-200" : "bg-green-300"
          }`}
        >
          <Text className="text-center text-gray-700 font-extrabold text-xl">
            {isSigningOut ? "Signing Out..." : "Sign Out"}
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
};

export default OptionsScreen;