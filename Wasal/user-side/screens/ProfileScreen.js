import React, { useState, useEffect } from "react";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  View,
  TextInput,
  TouchableOpacity,
  Text,
  ScrollView,
  KeyboardAvoidingView,
  Alert,
  Button,
  Platform,
} from "react-native";
import { UserAuth } from "../contexts/AuthContext";
import { useNavigation } from "@react-navigation/native";
import MapLibreGL from "@maplibre/maplibre-react-native";
import * as Location from "expo-location";
import { StatusBar } from "expo-status-bar";
import { ArrowLeftIcon } from "react-native-heroicons/solid";
import { MAP_STYLE_URL } from "../mapConfig";

const ProfileScreen = () => {
  const [location, setLocation] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const navigation = useNavigation();
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [address, setAddress] = useState("");
  const [phoneNumberError, setPhoneNumberError] = useState("");
  const [userLocation, setUserLocation] = useState({
    latitude: null,
    longitude: null,
  });
  const { user, dbUser, saveUserProfile } = UserAuth();

  useEffect(() => {
    if (dbUser) {
      setFirstName(dbUser.firstName || "");
      setLastName(dbUser.lastName || "");
      setPhoneNumber(dbUser.phoneNumber || "");
      setAddress(dbUser.address || "");
      if (dbUser.latitude != null && dbUser.longitude != null) {
        setLocation({
          latitude: dbUser.latitude,
          longitude: dbUser.longitude,
        });
      }
    }
  }, [dbUser]);

  useEffect(() => {
    getLocationPermission();
  }, []);

  const getLocationPermission = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        Alert.alert("Location permission", "Permission to access location was denied.");
        return;
      }

      const currentLocation = await Location.getCurrentPositionAsync({});
      setLocation(currentLocation.coords);
    } catch (error) {
      console.error("Failed to get current location:", error);
      Alert.alert("Location unavailable", "Your saved address can still be used.");
    }
  };

  const handleMapDrag = (feature) => {
    const [longitude, latitude] = feature.geometry.coordinates;
    setUserLocation({ latitude, longitude });
  };

  const handlePhoneNumberChange = (text) => {
    const formattedPhoneNumber = text.replace(/\D/g, "");
    const limitedPhoneNumber = formattedPhoneNumber.slice(0, 10);
    setPhoneNumber(limitedPhoneNumber);

    if (limitedPhoneNumber.length !== 10) {
      setPhoneNumberError("Phone number must be 10 digits.");
    } else {
      setPhoneNumberError("");
    }
  };

  const onSave = async () => {
    if (
      !firstName ||
      !lastName ||
      !phoneNumber ||
      !address
    ) {
      Alert.alert("Please fill all fields to update details.");
      return;
    }

    if (phoneNumber.length !== 10 || phoneNumberError) {
      Alert.alert("Invalid phone number", "Phone number must be 10 digits.");
      return;
    }

    const latitude =
      userLocation.latitude != null
        ? userLocation.latitude
        : dbUser?.latitude ?? location?.latitude;
    const longitude =
      userLocation.longitude != null
        ? userLocation.longitude
        : dbUser?.longitude ?? location?.longitude;

    if (!user?.uid || latitude == null || longitude == null) {
      Alert.alert("Location required", "Set a delivery location before saving.");
      return;
    }

    setIsSaving(true);
    try {
      await saveUserProfile({
        firstName,
        lastName,
        phoneNumber,
        address,
        latitude,
        longitude,
      });
      Alert.alert("Success!", "Your profile has been updated successfully.", [
        {
          text: "OK",
          onPress: () => navigation.goBack(),
          style: "cancel",
        },
      ]);
    } catch (error) {
      console.error("Failed to update user profile:", error);
      Alert.alert("Update failed", "Please try again.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <SafeAreaView className="bg-white flex-1">
      <StatusBar style="auto" />

      <View className="p-5 bg-white shadow-xs">
        <TouchableOpacity className="absolute top-4 left-4 bg-white p-2 rounded-full">
          <ArrowLeftIcon size={30} color="#00CCBB" />
        </TouchableOpacity>

        <View>
          <Text className="text-xl font-bold text-center">
            Update your details
          </Text>
        </View>
      </View>

      <KeyboardAvoidingView
        className="flex-1 px-4 bg-white"
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <ScrollView showsVerticalScrollIndicator={false}>
          <View className="flex items-left justify-center w-3/6 p-4  mb-4 bg-white  rounded-2xl shadow border-gray-200 mx-auto border">
            <Text className="text-base font-semibold text-gray-700">
              {dbUser?.firstName} {dbUser?.lastName}
              {"\n"}
              {dbUser?.phoneNumber}
              {"\n"}
              {dbUser?.address}
            </Text>
          </View>
          <View className="mb-4">
            <Text className="text-xl font-bold mb-2 text-black">
              First Name
            </Text>
            <TextInput
              className="bg-white border border-gray-200 text-base h-12 px-4 rounded-xl text-gray-700  focus:ring focus:ring-[#00CCBB] focus:border-[#00CCBB]"
              value={firstName}
              onChangeText={setFirstName}
            />
          </View>

          <View className="mb-4">
            <Text className="text-xl font-bold mb-2 text-black">Last Name</Text>
            <TextInput
              className="bg-white border border-gray-200 text-base h-12 px-4 rounded-xl text-gray-700  focus:ring focus:ring-[#00CCBB] focus:border-[#00CCBB]"
              value={lastName}
              onChangeText={setLastName}
            />
          </View>

          <View className="mb-4">
            <Text className="text-xl font-bold mb-2 text-black">
              Phone Number
            </Text>
            <TextInput
              className="bg-white border border-gray-200 text-base h-12 px-4 rounded-xl text-gray-700  focus:ring focus:ring-[#00CCBB] focus:border-[#00CCBB]"
              value={phoneNumber}
              onChangeText={handlePhoneNumberChange}
              keyboardType="phone-pad"
            />
            {phoneNumberError ? (
              <Text style={{ color: "red" }}>{phoneNumberError}</Text>
            ) : null}
          </View>

          <View className="mb-4">
            <Text className="text-xl font-bold mb-2 text-black">
              Street Address
            </Text>
            <TextInput
              className="bg-white border border-gray-200 text-base h-12 px-4 rounded-xl text-gray-700  focus:ring focus:ring-[#00CCBB] focus:border-[#00CCBB]"
              value={address}
              onChangeText={setAddress}
            />
          </View>

          <View className="mt-4 mb-6 rounded-2xl overflow-hidden border border-gray-300">
            {location ? (
              <MapLibreGL.MapView
                style={{ width: "100%", height: 160 }}
                styleURL={MAP_STYLE_URL}
                localizeLabels
                attributionEnabled
              >
                <MapLibreGL.Camera
                  defaultSettings={{
                    centerCoordinate: [
                      userLocation.longitude ?? location.longitude,
                      userLocation.latitude ?? location.latitude,
                    ],
                    zoomLevel: 16,
                  }}
                />
                <MapLibreGL.UserLocation visible />
                <MapLibreGL.PointAnnotation
                  id="delivery-location"
                  coordinate={[
                    userLocation.longitude ?? location.longitude,
                    userLocation.latitude ?? location.latitude,
                  ]}
                  draggable
                  onDragEnd={handleMapDrag}
                >
                  <View
                    style={{
                      width: 22,
                      height: 22,
                      borderRadius: 11,
                      backgroundColor: "#00CCBB",
                      borderColor: "white",
                      borderWidth: 3,
                    }}
                  />
                </MapLibreGL.PointAnnotation>
              </MapLibreGL.MapView>
            ) : (
              <Button
                title="Get Current Location"
                onPress={getLocationPermission}
              />
            )}
          </View>

          <TouchableOpacity
            onPress={onSave}
            disabled={isSaving}
            className="mx-auto w-10/12 my-8 items-center p-2 rounded-2xl  hover:bg-green-200 active:bg-green-400 duration-150 bg-green-300 border-l-4 border-b-4 border-green-600"
          >
            <Text className="text-center text-gray-700 font-extrabold text-xl">
              {isSaving ? "Saving..." : "Update"}
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

export default ProfileScreen;
